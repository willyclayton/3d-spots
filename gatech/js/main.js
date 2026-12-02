// Georgia Tech, year by year: the campus from the charter of 1885 to today.
// The scene and the site hooks for the shared app shell
// (shared/app/shell.js), the year clock, picking buildings and walking
// among them.
import * as THREE from 'three';
import { SpotApp } from '../../shared/app/shell.js';
import { loadTextures } from '../../shared/engine/materials.js';
import { SITE, HEIGHTMAP, YEAR1 } from './data/site.js';
import { GROUPS, makePlaces, placeFor } from './data/places.js';
import { Blueprint } from './blueprint.js';
import { buildCatalog, inPolys, standing } from './catalog.js';
import { Terrain, LAND } from './ground.js';
import { Grass } from './grass.js';
import { buildFurniture } from './furniture.js';
import { habsFor } from './data/habs.js';
import { trackDock } from './layout.js';
import { Scooter } from './scooter.js';
import { StreetView } from './streetview.js';
import { buildClouds } from './clouds.js';
import { Directions } from './directions.js';
import { buildBuildings, buildSkirts, BUILD, obb } from './buildings.js';
import { buildRoads, streetIndex } from './roads.js';
import { StreetNames } from './streetnames.js';
import { TechYears } from './years.js';
import { Yearbook } from './yearbook.js';
import { buildPeople, buildTraffic, MOVE } from './people.js';
import { buildCars, buildLamps } from './cars.js';
import { buildLandmarks, CROWD } from './landmarks.js';
import { buildTrees } from './trees.js';
import { YearClock } from './clock.js';
import { gtTour, stadiumTour, unstagger, frameRecords } from './tour.js';

const CONFIG = {
  id: 'gatech', name: 'Atlanta',
  site: { lat: SITE.lat, lon: SITE.lon, utcOffset: SITE.utcOffset, timeZone: SITE.timeZone },
  atmosphere: { groundY: -40, scaleHeight: 260, sunGlow: 0.45 },
  bounds: { x0: -2100, x1: 1800, z0: -2300, z1: 2800 },
  fly: { margin: 500, yMax: 1800, style: 'block', lock: false },   // creative-mode flight; drag to look (the mouse is never captured)
  maxDistance: 4600,
  hour: 15.2,
  fogDensity: 0.00023,
  views: {
    default: [[300, 300, 360], [-170, 0, -300]],
    hill: [[105, 48, 175], [0, 14, 4]],
    green: [[-70, 75, -30], [-250, 0, -260]],
    stadium: [[430, 95, 150], [180, 6, 5]],
    techsq: [[300, 150, -120], [570, 25, -430]],
    west: [[-560, 230, -300], [-920, 0, -700]],
    aerial: [[-120, 1650, 520], [-160, 0, -360]],
    // from the top of Tech Tower, looking at the skylines (then move the year)
    midtown: [[25, 62, 25], [720, 75, -1000]],
    downtown: [[25, 62, 35], [520, 60, 1700]],
    portrait: [[560, 820, 900], [-170, 0, -330]],
  },
  places: [], groups: GROUPS,
  eras: { today: { short: 'Today', long: 'Today' }, built: { short: 'Today', long: 'Today' } },
  walkFallback: [-40, 60],
  walkHint: { mouse: 'Drag to look round · click the ground to walk there · click a building for its story · W A S D to move · Esc for the map',
    touch: 'Drag to look · tap the ground to walk there · joystick to move · Buzz to go back' },
  reserved: ['yearBar', 'viewChips'],
  // touch: drag the ground with one finger, pinch, twist and tilt with two (shared/engine/touchmap.js)
  touchMap: true,
  welcome: false,
  toggles: { city: true, gameday: false, gt: false },
};

class GaTech extends SpotApp {
  constructor() {
    super(CONFIG);
    // sharp on high-density screens: the scene is light enough for the full pixel ratio
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.quality === 'low' ? 1.25 : this.quality === 'medium' ? 2 : 2.5));
  }

  async build(progress) {
    const { scene, renderer, quality } = this;
    progress(0.05, 'Laying the red brick');
    const mgr = new THREE.LoadingManager();
    const leafTex = new THREE.TextureLoader(mgr).loadAsync('textures/leaves.png').then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
    // (each data file with its content hash, from tools/stamp.py: a changed one is fetched afresh)
    const ver = (u) => (window.__dataV?.[u] ? `${u}?v=${window.__dataV[u]}` : u);
    const opt = (u) => fetch(ver(u)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const [osm, topo, survey, aerial, lidar, roofs, wiki, photos, canopy, hist, inventory, factbook, sanborn, commons, openverse] = await Promise.all([
      fetch(ver('data/osm.json')).then((r) => r.json()),
      opt('data/topo.json'), opt('data/atlsurvey.json'), opt('data/aerial.json'), opt('data/lidar.json'), opt('data/roofs.json'), opt('data/wiki.json'), opt('data/photos.json'), opt('data/canopy.json'), opt('data/histphotos.json'), opt('data/inventory.json'), opt('data/factbook.json'), opt('data/sanborn.json'),
      opt('data/commons.json'), opt('data/openverse.json'),
      loadTextures({ grass: ['grass_albedo.jpg', 'grass_normal.jpg'], soil: ['soil_albedo.jpg', 'soil_normal.jpg'], cobble: ['cobble_albedo.jpg', 'cobble_normal.jpg'], asphalt: ['asphalt_albedo.jpg', null], brick: ['brick_albedo.jpg', 'brick_normal.jpg'] }, mgr, renderer, '../colosseum/textures/'),
    ]);
    // Georgia Tech's own: American brick, Southern lawn, road asphalt, sidewalk concrete
    await loadTextures({ gtbrick: ['brick_albedo.jpg', 'brick_normal.jpg'], lawn: ['lawn_albedo.jpg', 'lawn_normal.jpg'], road: ['road_albedo.jpg', null], concrete: ['concrete_albedo.jpg', null] }, mgr, renderer, 'textures/');
    progress(0.2, 'Surveying the Hill'); await this.nextFrame();
    const terrain = new Terrain();
    await terrain.load(HEIGHTMAP.url);
    this.terrain = terrain;

    progress(0.3, 'Dating 6,000 buildings'); await this.nextFrame();
    // Grant Field lies level in a bowl cut into the slope (the ground here falls ~8 m west to east):
    // level the pitch and the stands' footprint before anything is placed on the ground
    const pitch = osm.areas.find((ar) => ar.name && /Grant Field/.test(ar.name));
    // (from 1913, the students' first stand: before it the hillside, and the houses there stood on it)
    if (pitch) terrain.addFlat(obb(pitch.p[0].map(([x, z]) => [x / osm.scale, z / osm.scale])), 34, 42, 26, 1913);
    const records = buildCatalog(osm, terrain, topo, { survey: survey || {}, aerial, lidar, roofs, wiki: wiki || {}, inventory, factbook, sanborn });
    this.records = records;
    // photographs from the Wikipedia articles about the buildings (tools/gen_photos.py)
    // (as with the historical ones below: a photograph from before the building's recorded year is
    // of the site before, e.g. the Georgia Dome on the Mercedes-Benz Stadium's card, and is left
    // off, unless it shows this building as designed or going up)
    for (const r of records) {
      const ph = (photos?.[r.id] || []).filter((p) => p[4] == null || r.undated || p[4] >= r.built - 1 || /construction|rendering|model of|proposed/i.test(p[5] || ''));
      if (ph.length) r.photos = ph;
    }
    // and every other openly licensed photograph of it: Wikimedia Commons (tools/gen_commons.py) and
    // Flickr and Commons through Openverse (tools/gen_openverse.py), each with its author and licence;
    // the same Commons file reached two ways is shown once (keyed by its file name)
    const fileKey = (p) => { const m = /\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/?]+)/.exec(p[0] || ''); return m ? decodeURIComponent(m[1]) : p[1]; };
    for (const r of records) {
      const more = [...(commons?.[r.id] || []), ...(openverse?.[r.id] || [])]
        .filter((p) => p[4] == null || r.undated || p[4] >= r.built - 1);
      if (!more.length) continue;
      const seen = new Set((r.photos || []).map(fileKey));
      const add = more.filter((p) => { const k = fileKey(p); return !seen.has(k) && seen.add(k); });
      r.photos = [...(r.photos || []), ...add].sort((a, b) => (a[4] ?? 9999) - (b[4] ?? 9999));
    }
    // historical photographs (tools/gen_histphotos.py) first, oldest first, then today's
    for (const r of records) {
      // (a photograph dated well before the building's recorded year shows something else, an
      // earlier building most likely: left off, unless its caption says it is the construction or
      // the building before a rebuilding)
      const h = (hist?.[r.id] || []).filter((p) => p[4] == null || r.undated || p[4] >= r.built - 1 || /construction|before it was rebuilt|rendering/i.test(p[5] || ''));
      if (!h.length) continue;
      const seen = new Set(h.map((p) => p[1]));
      r.photos = [...h, ...(r.photos || []).filter((p) => !seen.has(p[1]))];
    }
    // and from the Historic American Buildings Survey, for Techwood and Clark Howell Homes
    for (const r of records) { const h = habsFor(r); if (h) r.photos = h; }
    this.index = this.makeIndex(records);
    const nearYear = (x, z, r = 30) => this.nearYear(x, z, r);

    progress(0.38, 'Seeding Tech Green'); await this.nextFrame();
    terrain.paint(osm, quality, nearYear);
    const t = terrain.build(quality);
    const gmat = terrain.material();
    const ground = new THREE.Mesh(t.geometry, gmat); ground.receiveShadow = true; ground.name = 'terrain';
    const skirt = new THREE.Mesh(t.skirt, gmat); skirt.name = 'terrain-skirt';
    scene.add(ground, skirt);
    const pit = terrain.pitPatch();
    if (pit) { const m = new THREE.Mesh(pit, terrain.material(true)); m.receiveShadow = true; m.name = 'terrain-hillside'; scene.add(m); }

    progress(0.45, 'Raising the buildings'); await this.nextFrame();
    const { mesh, triRec } = buildBuildings(records, terrain);
    scene.add(mesh);
    this.bmesh = mesh; this.triRec = triRec;
    scene.add(buildSkirts(records, terrain));

    progress(0.58, 'Paving North Avenue'); await this.nextFrame();
    // the streets of the Sanborn maps since gone, and today's streets kept back where they cross a
    // house of those maps until it was gone
    const sbUntil = (x, z) => { let g = 0; for (const q of this.recordsAt(x, z)) if (q.sanborn && q.gone > g) g = q.gone; return g; };
    this.roads = buildRoads(osm, terrain, nearYear, { streets: sanborn?.streets || [], until: sbUntil });
    scene.add(this.roads);
    // the street names along the streets (map views)
    this.streetNames = new StreetNames(this, this.roads.userData.names, terrain);
    delete this.roads.userData.names;

    progress(0.65, 'Building Grant Field'); await this.nextFrame();
    const lm = buildLandmarks({ terrain, osm, records, ground: terrain, lidar });
    scene.add(lm.group);
    this.landmarks = lm;

    progress(0.78, 'Planting the oaks'); await this.nextFrame();
    // the streets as drawn, old ones too: no trunk or lamp post stands in one
    const streets = streetIndex(osm, { streets: sanborn?.streets || [] });
    this.trees = buildTrees({ osm, terrain, quality, canopy, streets, blocked: (x, z) => this.anyFootprint(x, z), leafTex: await leafTex });
    scene.add(this.trees);
    this.cars = buildCars({ osm, terrain, quality, blocked: (x, z) => this.anyFootprint(x, z), nearYear });
    scene.add(this.cars);
    this.lampPosts = buildLamps({ osm, terrain, streets, blocked: (x, z) => this.anyFootprint(x, z), nearYear });
    scene.add(this.lampPosts);
    // people on the walks, dressed for their years, and traffic on the main streets (moved on the GPU)
    scene.add(buildPeople({ osm, terrain, quality, nearYear, records }));
    scene.add(buildTraffic({ osm, terrain, quality, until: sbUntil }));
    // benches, bins, bicycle racks, fountains where they are mapped
    scene.add(buildFurniture({ osm, terrain, nearYear }));
    // grass blades round the viewer at street level
    this.grass = new Grass({ terrain, land: terrain.land1, walks: terrain.land3, landFrame: new THREE.Vector3(LAND.x0, LAND.z0, LAND.size), quality });
    scene.add(this.grass.mesh);
    // fair-weather clouds
    this.clouds = buildClouds();
    scene.add(this.clouds.mesh);

    // places
    const S = osm.scale;
    const green = osm.areas.find((a) => a.name === 'Tech Green');
    const gc = green ? green.p[0].reduce((s, [x, z]) => [s[0] + x / S / green.p[0].length, s[1] + z / S / green.p[0].length], [0, 0]) : [-236, -226];
    const places = makePlaces(records, terrain, { field: terrain.field, campanile: [-315.8, -185.6], techgreen: gc });
    this.places = this.cfg.places = places;
    // walking directions between buildings
    this.osm = osm;
    this.directions = new Directions(this);
    // the stadium's card: its own tour, stand by stand
    const st = places.find((p) => p.id === 'stadium');
    this.tourCleanup = () => unstagger(this);
    // a tour starts from the map: out of street view, a ride or a walk, the route put away
    this.tourPrepare = () => {
      this.scooter?.stop();
      if (document.body.classList.contains('street-view')) this.streetView?.exit();
      if (this.state.mode !== 'orbit') this.setMode('orbit');
      this.directions?.clear();
      document.getElementById('dirPanel')?.classList.add('hidden');
      if (this.blueprint?.active) this.toggleBlueprint?.(false);
    };
    trackDock();
    this.startStadiumTour = () => { this.ui.hideInfo(); this.tour.start(0, stadiumTour(this)); };
    this.startFullTour = () => { this.ui.hideInfo(); this.tour.start(0, gtTour(this, this.tourHelpers())); };
    // game day: the stands full (also in the More menu)
    const gameDay = { label: 'Game day: fill the stands', run: () => { const c = document.querySelector('[data-toggle="gameday"]'); if (c) { c.checked = !c.checked; c.dispatchEvent(new Event('change')); } else this.applyToggle('gameday', !CROWD.uCrowd.value); } };
    if (st) st.actions = [{ label: 'Its history, stand by stand', run: () => this.startStadiumTour() }, gameDay];
    const rc = places.find((p) => p.id === 'russchandler');
    if (rc) rc.actions = [...(rc.actions || []), gameDay];
    this.cfg.shortNames = { 'r3178630': 'Price Gilbert', stadium: 'Grant Field' };
    Object.assign(this, { ground, skirt, osm });
    this.section = null;

    // the clock
    this.time = 0;
    this.clock = new YearClock({ records, onYear: (y) => this.onYear(y) });
    // (not during a tour, whose card tells the story)
    this.clock.onNote = (t) => { if (!this.tour?.active) this.ui.toast?.(t, 6500, 'wide'); };
    this.BUILD = BUILD;   // (the buildings' uniforms, for tests)
    const p = this.params;
    const start = p.has('year') ? parseFloat(p.get('year')) : p.has('tour') || p.has('place') ? YEAR1 : 1885;
    this.clock.set(start);
    if (p.has('play') || !(p.has('year') || p.has('place') || p.has('tour') || p.has('still'))) this.wantPlay = true;
    // the camera turns slowly round the campus while the clock plays, until the visitor takes over
    this.follow = !p.has('view');
    this.clock.onPlay = () => { this.follow = true; };
    const takeOver = () => { this.follow = false; this.markView(null); };
    for (const ev of ['pointerdown', 'wheel']) renderer.domElement.addEventListener(ev, takeOver, { passive: true });
    addEventListener('keydown', (e) => { if (/^(Key[WASDQE]|Arrow)/.test(e.code) && !/INPUT|SELECT|TEXTAREA/.test(e.target?.tagName || '')) takeOver(); });
    this.bindViews();
    document.getElementById('toolbar')?.addEventListener('click', () => this.closePlacesSheet(), true);
    this.bindPicking();
    this.bindAim();

    this.osm = osm;
    this.blueprint = new Blueprint(this);
    // leaving the plan for walking or flying
    const setMode0 = this.setMode.bind(this);
    // Street View is the walk mode: the Street View button (or V) stands you where the map is
    // looking, as a press on Buzz does, and Explore (or Esc) takes you back to that map view
    this.setMode = (m, o) => {
      this.closePlacesSheet();
      if (m !== 'orbit' && this.blueprint.active) this.toggleBlueprint(false);
      if (this.streetView && !this._svBusy && m !== this.state.mode && (m === 'walk' || this.state.mode === 'walk') && m !== 'fly') {
        this._svBusy = true;
        try { if (m === 'walk') this.streetView.dropAtCentre(); else this.streetView.exit(); } finally { this._svBusy = false; }
        this.ui?.syncMode?.(this.state.mode);
        return;
      }
      return setMode0(m, o);
    };
    // a second press on Street View goes back to the map
    document.querySelector('#modeSeg [data-v="walk"]')?.addEventListener('click', (e) => {
      if (this.state.mode !== 'walk') return;
      e.stopImmediatePropagation();
      this.setMode('orbit');
    }, true);
    // reverse the wheel (a setting, remembered)
    const rw = document.getElementById('reverseWheel');
    if (rw) {
      rw.checked = !!this.reverseWheel;
      rw.addEventListener('change', () => {
        this.reverseWheel = this.flyer.reverseWheel = rw.checked;
        try { localStorage.setItem('reverse-wheel', rw.checked ? '1' : '0'); } catch (e) { /* private mode */ }
      });
    }
    if (p.get('view') === 'blueprint') this.toggleBlueprint(true);
    // the GT switch, as the visitor left it (or ?gt=1)
    let gt0 = p.get('gt') === '1';
    try { gt0 = gt0 || localStorage.getItem('gatech-gt') === '1'; } catch (e) { /* private mode */ }
    if (gt0) this.setGT(true);
    document.getElementById('gtBtn')?.addEventListener('click', () => this.setGT(!this.gtOn));
    addEventListener('keydown', (e) => { if (e.code === 'KeyK' && !e.metaKey && !e.ctrlKey && !/INPUT|SELECT|TEXTAREA/.test(e.target?.tagName || '')) this.setGT(!this.gtOn); });
    // "Your Tech years": the class year, the dorm, a link to share (?class=1996&dorm=<id>)
    this.years = new TechYears(this);
    // the Yearbook: pictures of the year shown (the year bar's book button, or Y)
    this.yearbook = new Yearbook(this);
    if (p.has('class')) {
      this.wantPlay = false;
      if (p.get('dorm')) this.years.dorm = p.get('dorm');
      this.years.$('yrsIn').value = p.get('class');
      this.years.el.classList.remove('hidden'); document.body.classList.add('years-open');
      this.years.go(parseInt(p.get('class'), 10), { fly: false });
    }
    // the first hint, once per visitor: the campus of your own years; then (another visit) flying
    const ytip = document.getElementById('yearsTip');
    let yseen = false, seen = false;
    try { yseen = localStorage.getItem('gatech-yearstip') === '1'; seen = localStorage.getItem('gatech-flytip') === '1'; } catch (e) { /* private mode */ }
    const quiet = p.has('still') || p.has('tour') || p.has('class') || p.has('place');
    if (ytip && !yseen && !quiet) {
      const ydone = () => { ytip.classList.add('hidden'); try { localStorage.setItem('gatech-yearstip', '1'); } catch (e) { /* ignore */ } };
      setTimeout(() => ytip.classList.remove('hidden'), 2500);
      ytip.addEventListener('click', () => { ydone(); this.years.open(); });
      document.getElementById('yearsBtn')?.addEventListener('click', ydone);
      setTimeout(ydone, 25000);
      seen = true;              // (one hint a visit)
    }
    // a hint, once per visitor: flying is the easiest way to explore
    const tip = document.getElementById('flyTip');
    if (tip && !seen && !p.has('still') && !p.has('tour') && !p.has('class')) {
      setTimeout(() => tip.classList.remove('hidden'), 2500);
      const done = () => { tip.classList.add('hidden'); try { localStorage.setItem('gatech-flytip', '1'); } catch (e) { /* ignore */ } };
      tip.addEventListener('click', () => { done(); this.setMode('fly'); });
      addEventListener('keydown', (e) => { if (e.code === 'KeyG') done(); });
      setTimeout(done, 25000);
    }
    progress(0.95, 'Sounding the whistle'); await this.nextFrame();
  }

  // ------------------------------------------------- footprints by place --
  makeIndex(records) {
    const cell = 30, map = new Map();
    records.forEach((r, i) => {
      if (r.hidden && !r.partOf) { /* the outline of a building drawn by its parts still blocks */ }
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const p of r.polys) for (const [x, z] of p[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      r.bb = [x0, x1, z0, z1];
      for (let cx = Math.floor(x0 / cell); cx <= Math.floor(x1 / cell); cx++) for (let cz = Math.floor(z0 / cell); cz <= Math.floor(z1 / cell); cz++) {
        const k = cx * 65536 + cz;
        if (!map.has(k)) map.set(k, []);
        map.get(k).push(i);
      }
    });
    return { cell, map };
  }
  recordsAt(x, z) {
    const { cell, map } = this.index;
    const list = map.get(Math.floor(x / cell) * 65536 + Math.floor(z / cell));
    if (!list) return [];
    const out = [];
    for (const i of list) { const r = this.records[i]; if (x > r.bb[0] && x < r.bb[1] && z > r.bb[2] && z < r.bb[3] && inPolys(r.polys, x, z)) out.push(r); }
    return out;
  }
  // (the Sanborn maps' houses of 1899-1955 do not keep today's cars and lamps off the streets)
  anyFootprint(x, z) { return this.recordsAt(x, z).some((r) => !r.sanborn); }
  // the first year a dated building stands within r metres (today if none):
  // walks and car parks, whose own dates are unknown, come with the buildings they serve
  nearYear(x, z, r = 30) {
    const { cell, map } = this.index;
    let best = YEAR1;
    for (let cx = Math.floor((x - r) / cell); cx <= Math.floor((x + r) / cell); cx++) for (let cz = Math.floor((z - r) / cell); cz <= Math.floor((z + r) / cell); cz++) {
      const list = map.get(cx * 65536 + cz);
      if (!list) continue;
      for (const i of list) {
        const q = this.records[i];
        if ((q.undated && !q.seenBy) || q.built >= best || q.techwood || q.clarkhowell) continue;
        const dx = Math.max(q.bb[0] - x, 0, x - q.bb[1]), dz = Math.max(q.bb[2] - z, 0, z - q.bb[3]);
        if (dx * dx + dz * dz <= r * r) best = q.built;
      }
    }
    return best;
  }
  // the building standing at (x, z) now (the tallest, if parts overlap)
  standingAt(x, z, y = this.clock?.year ?? YEAR1) {
    let best = null;
    for (const r of this.recordsAt(x, z)) if (standing(r, y) && (!this.cityHidden || r.campus) && (!best || r.h > best.h)) best = r;
    return best;
  }

  onYear(year) {
    this.landmarks?.update(year);
    this.yearbook?.follow(year);
    if (this.blueprint?.active) this.blueprint.draw();
    // labels follow the clock
  }

  // ------------------------------------------------------------ walking --
  configureWorld(world) {
    world.blockedAt = (x, z) => {
      const r = this.standingAt(x, z);
      return !!r && r.minH < 2.2;
    };
    world.maxDrop = Infinity;
  }
  walkDefault() {
    const pos = new THREE.Vector3(-40, 0, 75);
    return { pos, yaw: Math.atan2(-(8 - pos.x), -(18 - pos.z)), hint: 'Walk the campus; Places has every building' };
  }
  keepOutOfStone(p, margin = 1.5) {
    const r = this.standingAt(p.x, p.z);
    if (r && p.y < r.base + r.h + margin) p.y = r.base + r.h + margin;
  }
  solidAt(pt) {
    const r = this.standingAt(pt.x, pt.z);
    return !!r && pt.y < r.base + r.h && pt.y > r.base + r.minH;
  }

  // a place shows its building: if it is not standing in the year on the clock, go to a year it was
  selectPlace(id, opts = {}) {
    if (id === 'my-dorm') { const r = this.years?.dormRec(); if (r) this.years.showRec(r.id); return Promise.resolve(); }
    const p = this.placeById(id);
    if (p && p.year !== undefined && this.clock && !opts.keepYear) {
      const y = this.clock.year;
      const gone = p.gone ?? 99999;
      if (!(y >= p.year && y < gone)) { this.clock.pause(); this.clock.set(Math.min(p.year, YEAR1), { quiet: true }); }
    }
    this.follow = false; this.markView(null);
    return super.selectPlace(id, opts);
  }
  labelVisible(p) {
    if (p.prio > 2 && this.state.selected !== p.id) return false;
    if (p.year === undefined) return true;
    const y = this.clock.year;
    return y >= p.year - 0.3 && y < (p.gone ?? 99999);
  }

  // ------------------------------------------------------ clicking a building --
  bindPicking() {
    const dom = this.renderer.domElement;
    const ray = new THREE.Raycaster();
    let down = null;
    dom.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    // a card opened on lifting the finger slides in under it, and the browser's click that
    // follows the tap would land on the card (on a photograph, say): that click is dropped
    let swallow = 0;
    document.addEventListener('click', (e) => {
      if (performance.now() - swallow < 600 && e.target !== dom) { e.stopPropagation(); e.preventDefault(); }
      swallow = 0;
    }, true);
    const r0 = new THREE.Vector2();
    const pickAt = (x, y) => {
      const r = dom.getBoundingClientRect();
      ray.setFromCamera(r0.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), this.camera);
      const hits = ray.intersectObject(this.bmesh, false);
      const gHit = ray.intersectObject(this.ground, false)[0];
      const yr = this.clock.year;
      for (const h of hits) {
        if (gHit && h.distance > gHit.distance + 2) break;
        const c = this.records[this.triRec[h.faceIndex]];
        if (c && standing(c, yr) && (!this.cityHidden || c.campus)) return c;
      }
      return null;
    };
    dom.addEventListener('pointerup', (e) => {
      if (!down || this.state.mode === 'walk' || document.pointerLockElement) return;
      const d = down; down = null;
      // a finger wobbles more than a mouse, and is wider: a looser tap, and a building just
      // beside the point counts (the nearest of a ring of points round it)
      const touch = e.pointerType === 'touch';
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > (touch ? 12 : 6) || performance.now() - d.t > (touch ? 600 : 450)) return;
      let rec = pickAt(e.clientX, e.clientY);
      if (!rec && touch) {
        for (const R of [10, 20]) {
          for (let k = 0; k < 8 && !rec; k++) rec = pickAt(e.clientX + Math.cos(k * Math.PI / 4) * R, e.clientY + Math.sin(k * Math.PI / 4) * R);
          if (rec) break;
        }
      }
      if (!rec) return;
      const host = rec.partOf ? this.records.find((q) => q.id === rec.partOf) : rec;
      if (touch) swallow = performance.now();
      this.showRecord(host);
    });
  }
  // walking or flying: name the building under the crosshair; click, Enter or a tap opens it
  bindAim() {
    this.aimRay = new THREE.Raycaster();
    this.aimRec = null; this.aimT = 0;
    const tag = document.getElementById('aimTag');
    if (!tag) return;
    this.aimTag = tag;
    const open = () => {
      if (!this.aimRec) return;
      if (document.pointerLockElement) document.exitPointerLock?.();
      this.showRecord(this.aimRec);
    };
    tag.addEventListener('click', (e) => { e.stopPropagation(); open(); });
    addEventListener('keydown', (e) => {
      if (this.state.mode === 'orbit' || /INPUT|SELECT|TEXTAREA/.test(e.target?.tagName || '')) return;
      if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); open(); }
    });
    // with the mouse captured, a click opens the building in the crosshair
    this.renderer.domElement.addEventListener('mousedown', (e) => {
      if (this.state.mode !== 'orbit' && document.pointerLockElement === this.renderer.domElement && e.button === 0 && this.aimRec) open();
    });
  }
  updateAim(dt) {
    const tag = this.aimTag;
    if (!tag) return;
    if (this.state.mode === 'orbit') { if (this.aimRec) { this.aimRec = null; tag.classList.add('hidden'); } return; }
    this.aimT -= dt;
    if (this.aimT > 0) return;
    this.aimT = 0.12;
    const ray = this.aimRay;
    ray.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    ray.far = this.state.mode === 'walk' ? 260 : 900;
    const hits = ray.intersectObject(this.bmesh, false);
    const gHit = ray.intersectObject(this.ground, false)[0];
    const y = this.clock.year;
    let rec = null;
    for (const h of hits) {
      if (gHit && h.distance > gHit.distance + 2) break;
      const c = this.records[this.triRec[h.faceIndex]];
      if (c && standing(c, y) && (!this.cityHidden || c.campus)) { rec = c.partOf ? this.records.find((q) => q.id === c.partOf) || c : c; break; }
    }
    if (rec === this.aimRec) return;
    this.aimRec = rec;
    if (!rec) { tag.classList.add('hidden'); return; }
    const p = placeFor(rec, this.terrain);
    tag.querySelector('b').textContent = p.name;
    const built = p.facts.find((f) => f[0] === 'Built');
    tag.querySelector('.yr').textContent = built ? (rec.undated ? '' : built[1]) : '';
    const touch = matchMedia('(pointer: coarse)').matches;
    tag.querySelector('.how').textContent = touch ? 'tap for more' : document.pointerLockElement ? 'click or Enter for more' : 'Enter for more';
    tag.classList.remove('hidden');
  }

  showRecord(rec) {
    const idx = this.records.indexOf(rec);
    BUILD.uSel.value = idx;
    // highlight the parts too
    const known = this.places.find((p) => p.rec === rec.id || p.id === rec.id);
    const p = known || placeFor(rec, this.terrain);
    if (!known) { p.id = rec.id; }
    // every building's card: directions to it on foot
    const dir = { label: 'Directions here', run: () => this.directions?.to(p.name) };
    p.actions = [...(p.actions || []).filter((a) => a.label !== dir.label), dir];
    this.state.selected = p.id;
    this.labels.select(p.id);
    this.ui.showInfo(p);
    if (this.blueprint?.active) this.blueprint.draw();
  }

  // on a phone the places list is a sheet over most of the screen: it goes away when the visitor
  // turns to anything else (a toolbar button, a mode, the tour)
  closePlacesSheet() {
    if (innerWidth > 860) return;
    const el = document.getElementById('places');
    if (!el?.classList.contains('open')) return;
    el.classList.remove('open');
    document.getElementById('placesBtn')?.setAttribute('aria-expanded', 'false');
  }

  // ------------------------------------------------------- one-tap views --
  bindViews() {
    const bar = document.getElementById('viewChips');
    if (!bar) return;
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-view]');
      if (!b) return;
      const v = b.dataset.view;
      if (v === 'blueprint') { this.toggleBlueprint(!this.blueprint.active); return; }
      if (v === 'gt') { this.setGT(!this.gtOn); return; }
      if (this.blueprint.active) this.toggleBlueprint(false);
      if (this.tour.active) this.tour.stop?.();
      if (this.state.mode !== 'orbit') this.setMode('orbit');
      this.ui.hideInfo();
      this.follow = v === 'default';
      this.markView(v);
      this.flyToView(v);
      if (v === 'midtown' || v === 'downtown') this.ui.toast?.(`From the top of Tech Tower toward ${v === 'midtown' ? 'Midtown' : 'Downtown'}: move the year to watch the skyline change`);
    });
  }
  markView(v) { for (const b of document.querySelectorAll('#viewChips button')) if (b.dataset.view !== 'blueprint') b.classList.toggle('on', b.dataset.view === v); }
  toggleBlueprint(on) {
    if (on && this.state.mode !== 'orbit') this.setMode('orbit');
    this.blueprint.setActive(on);
    document.querySelector('#viewChips .bp-chip')?.classList.toggle('on', on);
    if (on) this.ui.toast?.('Blueprint: drag to move, scroll or pinch to zoom, click a building');
  }
  // the Overview is the campus of the year shown, framed (the Hill in the 1880s, the whole
  // campus today), seen from the direction of the configured overview
  campusFrame() {
    const y = this.clock.year;
    let recs = this.records.filter((r) => r.campus && !r.partOf && !r.hidden && !r.techwood && !r.clarkhowell && !r.schematic && standing(r, y));
    if (!recs.length) recs = this.records.filter((r) => r.num === '35');
    // the campus's core: a few far-flung buildings (a house across town) are left out of the frame
    if (recs.length > 8) {
      const xs = recs.map((r) => r.cx).sort((a, b) => a - b), zs = recs.map((r) => r.cz).sort((a, b) => a - b);
      const mx = xs[xs.length >> 1], mz = zs[zs.length >> 1];
      const ds = recs.map((r) => Math.hypot(r.cx - mx, r.cz - mz)).sort((a, b) => a - b);
      const lim = Math.max(300, ds[Math.floor(ds.length * 0.8)] * 1.1);   // (the core: the overview should show buildings, not fog)
      recs = recs.filter((r) => Math.hypot(r.cx - mx, r.cz - mz) <= lim);
    }
    const [p, t] = this.cfg.views.default;
    // (closer and steeper than a frame round every building: from 30 degrees and the whole
    // circle, half the screen was sky and haze and the campus a patch in the middle)
    const f = frameRecords(this, recs, { az: Math.atan2(p[0] - t[0], p[2] - t[2]), elev: 0.62, minR: 130, pad: 10 });
    if (f) f.pos.lerp(f.target, 0.35);
    return f;
  }
  // the page opens on the campus of its year (unless a view, place, tour or walk was asked for)
  startView(params) {
    if (['place', 'tour', 'walk'].some((k) => params.has(k))) return;
    // a shared link with a dorm: start over it
    const d = params.has('dorm') && this.years?.dormRec();
    if (d) {
      const g = this.terrain.heightAt(d.cx, d.cz), k = Math.max(90, Math.sqrt(d.area) * 3.2);
      this.camera.position.set(d.cx + k * 0.55, g + k * 0.6, d.cz + k * 0.8); this.controls.target.set(d.cx, g + d.h * 0.4, d.cz); this.controls.update();
      return;
    }
    const f = this.campusFrame();
    if (!f) return;
    this.camera.position.copy(f.pos); this.controls.target.copy(f.target); this.controls.update();
  }
  flyToView(name) {
    if (name === 'default') { const f = this.campusFrame(); if (f) return this.flyTo(f.pos, f.target); }
    return super.flyToView(name);
  }
  flyHome() {
    this.follow = true; this.markView('default');
    if (this.state.mode !== 'orbit') this.setMode('orbit');
    this.ui.hideInfo();
    return this.flyToView('default');
  }
  pickables() { return [this.ground]; }

  applyToggle(name, on) {
    if (name === 'gameday') CROWD.uCrowd.value = on ? 1 : 0;
    if (name === 'gt') this.setGT(on);
    if (name === 'city') {
      this.cityHidden = !on;
      BUILD.uDim.value = 0;
      this.setCityVisible(on);
    }
  }
  // Georgia Tech's buildings marked: gold roofs, the city greyed, a key; remembered
  setGT(on) {
    this.gtOn = on;
    BUILD.uGT.value = on ? 1 : 0;
    document.body.classList.toggle('gt-on', on);
    document.querySelector('#viewChips .gt-chip')?.classList.toggle('on', on);
    document.querySelector('#viewChips .gt-chip')?.setAttribute('aria-pressed', on);
    const tb = document.getElementById('gtBtn'); if (tb) { tb.classList.toggle('on', on); tb.setAttribute('aria-pressed', on); }
    const c = document.querySelector('[data-toggle="gt"]'); if (c) c.checked = on;
    this.state.toggles.gt = on;
    try { localStorage.setItem('gatech-gt', on ? '1' : '0'); } catch (e) { /* private mode */ }
    if (this.blueprint?.active) this.blueprint.draw();
  }
  setCityVisible(on) {
    // off-campus buildings: pushed out of their years (in the per-building texture)
    const { recData, recTex } = this.bmesh.userData;
    if (!this._builtOrig) this._builtOrig = this.records.map((r, i) => recData[i * 16]);
    this.records.forEach((r, i) => {
      const host = r.partOf ? this.records.find((q) => q.id === r.partOf) || r : r;
      if (!host.campus) recData[i * 16] = on ? this._builtOrig[i] : 99990;
    });
    recTex.needsUpdate = true;
  }

  onFrame(dt) {
    MOVE.uTime.value += dt;
    this.streetNames?.update(dt);
    if (this.years && !this.years.label) this.years.ensureLabel();
    this.time += dt;
    this.updateAim(dt);
    this.grass?.update(this.camera, !this.blueprint?.active);
    this.clouds?.update(dt, this.camera, this.sky.sunDir);
    // Buzz and street view (once the walker exists)
    if (!this.streetView && this.walk) this.streetView = new StreetView(this);
    this.streetView?.update(dt);
    if (!this.scooter && this.streetView && this.directions) this.scooter = new Scooter(this);
    this.scooter?.update(dt);
    this.directions?.update(dt);
    if (this.wantPlay && this.time > 1.0 && !this.tour.active) {
      this.wantPlay = false; this.clock.play();
      // (a first visit opens on the empty hillside of 1885: say what is happening)
      this.ui.toast?.('Georgia Tech from its charter in 1885 to today. Drag the year or press pause to stop at any year.', 7000, 'wide');
    }
    this.clock.update(dt);
    if (this.state.selected === null && BUILD.uSel.value !== -1) BUILD.uSel.value = -1;
    // lights come on in the windows at dusk
    const sunY = this.sky.sunDir?.y ?? 0.5;
    BUILD.uNight.value = THREE.MathUtils.clamp((0.1 - sunY) / 0.16, 0, 1);
    // the pencil building's crown is lit yellow-orange at night
    if (this.landmarks.crownMat) this.landmarks.crownMat.emissiveIntensity = 0.08 + 1.5 * BUILD.uNight.value;
    // the crowns lit at night
    for (const m of this.landmarks.litMats || []) m.emissiveIntensity = 0.9 * BUILD.uNight.value;
    if (this.landmarks.signs) {
      const alt = this.sky.sunDir?.y ?? 0.5;
      const lit = this.clock.year >= 1932 ? THREE.MathUtils.clamp(1 - alt * 4, 0.15, 1.6) : 0.1;
      this.landmarks.signs.emissiveIntensity = lit;
    }
    // in the tour, the camera turns slowly round what is being built
    if (this.tourOrbit && this.tour.active && this.state.mode === 'orbit' && !this.fly && this.tour.index >= 0) {
      const t = this.controls.target, cam = this.camera.position;
      const off = cam.clone().sub(t).applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * this.tourOrbit.rate);
      cam.copy(t).add(off);
    }
    // while the clock plays, the camera turns slowly round the campus, and eases out (or in) to
    // keep the campus of the year in view as it grows
    if (this.follow && this.clock.playing && this.state.mode === 'orbit' && !this.fly && !this.tour.active) {
      const t = this.controls.target, cam = this.camera.position;
      this._frameT = (this._frameT || 0) - dt;
      if (this._frameT <= 0) { this._frameT = 1; this._frame = this.campusFrame(); }
      const off = cam.clone().sub(t).applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.035);
      const f = this._frame;
      if (f) {
        const k = 1 - Math.exp(-dt * 0.5);
        t.lerp(f.target, k);
        off.setLength(THREE.MathUtils.lerp(off.length(), f.pos.distanceTo(f.target), k));
      }
      cam.copy(t).add(off);
    }
  }

  // the Tour button's first choice (and T, and the welcome screen): the highlights; the full tour
  // goes era by era (startFullTour)
  tourStops(h) { return gtTour(this, h, { quick: true }); }
}

new GaTech().start();
