// The Eiffel Tower, built before your eyes: the scene and the site hooks for
// the shared app shell (shared/app/shell.js), and the build clock.
import * as THREE from 'three';
import { SpotApp } from '../../shared/app/shell.js';
import { loadTextures } from '../../shared/engine/materials.js';
import { SITE, DIM, dayOf, END } from './data/site.js';
import { PLACES, GROUPS } from './data/places.js';
import { TOWER_ROT, W, I, PILLARS } from './profile.js';
import { buildTower } from './tower.js';
import { buildBars } from './lattice.js';
import { buildWorks } from './works.js';
import { Terrain, toTower, toWorldT, RIVER } from './terrain.js';
import { buildCity } from './city.js';
import { BuildClock } from './timeline.js';
import { eiffelTour } from './tour.js';

const _d = new THREE.Vector3(), _off = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const V = (a, y, b) => { const [x, z] = toWorldT(a, b); return [x, y, z]; };

const CONFIG = {
  id: 'eiffel', name: 'Paris',
  site: { lat: SITE.lat, lon: SITE.lon, utcOffset: SITE.utcOffset, timeZone: SITE.timeZone },
  atmosphere: { groundY: -2, scaleHeight: 320 },
  bounds: { x0: -1500, x1: 1500, z0: -1500, z1: 1500 },
  fly: { margin: 600, yMax: 1600 },
  maxDistance: 3200,
  hour: 15.2,
  views: {
    default: [V(-420, 105, 470), V(0, 128, 0)],             // from the Champ de Mars side
    site: [V(-190, 62, 230), V(0, 8, 0)],                    // close on the work site (day 0)
    trocadero: [V(640, 95, 60), V(0, 130, 0)],
    base: [V(-95, 9, 70), V(0, 40, 0)],
    top: [V(-62, 302, 52), V(0, 289, 0)],
    floor1: [V(-104, 74, 58), V(0, 58, 0)],
    below: [V(-40, 2.5, 31), V(0, 62, 0)],
    aerial: [V(-520, 820, 760), V(-170, 0, 0)],
    portrait: [V(-470, 210, 560), V(0, 120, 0)],
  },
  places: PLACES, groups: GROUPS,
  eras: { today: { short: 'Today', long: 'Construction' }, built: { short: '1889', long: '1889' } },
  walkFallback: [0, 0],
  reserved: ['buildBar', 'viewChips'],
  welcome: false,                 // straight into the build: it plays by itself
  fogDensity: 0.00032,
};

class Eiffel extends SpotApp {
  constructor() { super(CONFIG); }

  async build(progress) {
    const { scene, renderer, quality } = this;
    progress(0.05, 'Loading textures');
    const mgr = new THREE.LoadingManager();
    await Promise.all([
      loadTextures({ soil: ['soil_albedo.jpg', 'soil_normal.jpg'], grass: ['grass_albedo.jpg', 'grass_normal.jpg'], cobble: ['cobble_albedo.jpg', 'cobble_normal.jpg'], asphalt: ['asphalt_albedo.jpg', null] }, mgr, renderer, '../colosseum/textures/'),
      loadTextures({ water: [null, 'water_normal.jpg'] }, mgr, renderer, '../giza/textures/'),
    ]);
    progress(0.2, 'Laying out the Champ de Mars'); await this.nextFrame();
    const terrain = new Terrain();
    const t = terrain.build(quality);
    const tmat = terrain.material();
    const ground = new THREE.Mesh(t.geometry, tmat); ground.receiveShadow = true; ground.name = 'terrain';
    const skirt = new THREE.Mesh(t.skirt, tmat); skirt.name = 'terrain-skirt';
    scene.add(ground, skirt);

    progress(0.35, 'Drawing 18,038 parts'); await this.nextFrame();
    const members = buildTower();
    const tower = new THREE.Group(); tower.name = 'tower'; tower.rotation.y = TOWER_ROT;
    for (const m of buildBars(members)) tower.add(m);
    scene.add(tower);

    progress(0.6, 'Setting up the work site'); await this.nextFrame();
    const works = buildWorks();
    tower.add(works.group);

    progress(0.75, 'Building Paris round it'); await this.nextFrame();
    const city = buildCity(terrain, quality);
    city.group.rotation.y = TOWER_ROT;
    scene.add(city.group);

    Object.assign(this, { terrain, ground, skirt, tower, works, city, members });
    this.section = null;
    this.time = 0;
    this.clock = new BuildClock({ members, onDay: (d) => this.onDay(d) });
    const p = this.params;
    const start = p.has('day') ? parseFloat(p.get('day')) : p.has('date') ? (() => { const [y, m, d] = p.get('date').split('-').map(Number); return dayOf(y, m, d); })() : p.has('tour') || p.has('place') ? END : 0;
    this.clock.set(start);
    if (p.has('play') || !(p.has('day') || p.has('date') || p.has('place') || p.has('tour') || p.has('still'))) this.wantPlay = true;
    // starting from the beginning: look at the work site, and pull back as the tower rises
    if (start < 150 && !p.has('view')) { const [cp, ct] = CONFIG.views.site; this.startView = { cp, ct }; }
    // the camera follows the build while it plays, until the visitor takes over;
    // pressing play (or Overview, or Home) hands it back
    this.follow = !p.has('view');
    this.clock.onPlay = () => { this.follow = true; };
    const takeOver = () => { this.follow = false; this.markView(null); };
    for (const ev of ['pointerdown', 'wheel']) renderer.domElement.addEventListener(ev, takeOver, { passive: true });
    addEventListener('keydown', (e) => { if (/^(Key[WASDQE]|Arrow)/.test(e.code) && !/INPUT|SELECT|TEXTAREA/.test(e.target?.tagName || '')) takeOver(); });
    // look up from below the arches, as well as down
    this.controls.maxPolarAngle = THREE.MathUtils.degToRad(150);
    this.bindViews();
    progress(0.95, 'Raising the flag'); await this.nextFrame();
  }

  onDay(day) {
    if (!this.works) return;
    this.works.update(day, this.time);
    this.city.update(day);
    this.terrain.uniforms.uPitOn.value = day > 1 && day < dayOf(1887, 6, 28) ? 1 : 0;
    this.terrain.uniforms.uSite.value = THREE.MathUtils.clamp(1 - (day - dayOf(1889, 3, 1)) / 60, 0.25, 1);
  }

  // ------------------------------------------------------------ walking --
  // the ground, but not through the columns' feet; the floors once they exist
  configureWorld(world) {
    const day = () => this.clock.day;
    const cols = [];
    for (const p of PILLARS) for (const [x, z] of [[W(0), W(0)], [W(0), I(0)], [I(0), W(0)], [I(0), I(0)]]) cols.push([p.sx * x, p.sz * z]);
    world.blockedAt = (x, z) => {
      const [a, b] = toTower(x, z);
      if (a > RIVER.a0 - 0.4 && a < RIVER.a1 + 0.4 && Math.abs(b) > 7.5) return true;     // the river (the bridge is open)
      for (const [cx, cz] of cols) if (Math.abs(a - cx) < 1.8 && Math.abs(b - cz) < 1.8) return true;
      return false;
    };
    const floor = (id, y, wo, wi, from) => ({
      id, inside: null, x0: -400, x1: 400, z0: -400, z1: 400, base: 0,
      range: (x, z) => {
        if (day() < from) return null;
        const [a, b] = toTower(x, z);
        const m = Math.max(Math.abs(a), Math.abs(b));
        return m < wo - 0.4 && m > wi + 0.4 ? [y, Infinity] : null;
      },
    });
    world.setVolumes([
      floor('floor1', DIM.floor1, W(54), I(54), dayOf(1888, 3, 1)),
      floor('floor2', DIM.floor2, W(114), I(114), dayOf(1888, 8, 20)),
      floor('floor3', DIM.floor3 + 3.1, DIM.floor3Side / 2, 0, dayOf(1889, 3, 25)),
    ]);
    world.maxDrop = 1.2;
  }

  walkDefault() {
    const [x, , z] = V(-150, 0, 40);
    const pos = new THREE.Vector3(x, 0, z);
    const [tx, , tz] = V(0, 0, 0);
    return { pos, yaw: Math.atan2(-(tx - x), -(tz - z)), hint: 'Walk under the tower; Places has the platforms' };
  }

  // a place can be about a stage of the work: show the tower as it was then
  selectPlace(id, opts = {}) {
    const p = this.placeById(id);
    if (p && p.day !== undefined && this.clock && !opts.keepDay) { this.clock.pause(); this.clock.set(p.day); }
    this.follow = false; this.markView(null);
    return super.selectPlace(id, opts);
  }

  // ------------------------------------------------------- one-tap views --
  bindViews() {
    const bar = document.getElementById('viewChips');
    if (!bar) return;
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-view]');
      if (!b) return;
      const v = b.dataset.view;
      if (this.tour.active) this.tour.stop?.();
      if (this.state.mode !== 'orbit') this.setMode('orbit');
      this.ui.hideInfo();
      this.follow = v === 'default';
      this.markView(v);
      this.flyToView(v);
    });
  }
  markView(v) {
    for (const b of document.querySelectorAll('#viewChips button')) b.classList.toggle('on', b.dataset.view === v);
  }
  flyHome() { this.follow = true; this.markView('default'); return super.flyHome(); }

  pickables() { return [this.ground, ...this.tower.children.filter((m) => m.isMesh)]; }

  onFrame(dt) {
    this.time += dt;
    if (this.wantPlay && this.time > 1.2 && !this.tour.active) { this.wantPlay = false; this.clock.play(); }
    this.clock.update(dt);
    this.works.update(this.clock.day, this.time);          // cranes swing, the flag flies
    // while the clock plays, the view rises with the tower, backs off to keep
    // it all in frame and turns slowly round it
    if (this.startView) {
      const { cp, ct } = this.startView; this.startView = null;
      this.controls.target.set(...ct);
      this.camera.position.set(...cp).sub(this.controls.target).multiplyScalar(this.fitScale()).add(this.controls.target);
      this.controls.update();
    }
    if (this.follow && this.clock.playing && this.state.mode === 'orbit' && !this.fly && !this.tour.active) {
      const h = this.clock.height();
      const t = this.controls.target, cam = this.camera.position, k = Math.min(1, dt * 0.7);
      _d.set(-t.x, THREE.MathUtils.clamp(h * 0.45, 8, 135) - t.y, -t.z).multiplyScalar(k);
      t.add(_d); cam.add(_d);
      const off = _off.subVectors(cam, t).applyAxisAngle(_up, dt * 0.05);
      const d = off.length(), want = THREE.MathUtils.clamp(170 + h * 1.6, 200, 680) * this.fitScale();
      if (d > 1) cam.copy(t).addScaledVector(off.normalize(), d + (want - d) * k);
    }
  }

  tourStops(h) { return eiffelTour(this, h); }
}

new Eiffel().start();
