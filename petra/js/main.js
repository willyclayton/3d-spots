// Petra: the rose-red city of the Nabataeans, carved out of the sandstone of
// the Wadi Musa. The scene and the site hooks for the shared app shell.
import * as THREE from 'three';
import { SpotApp } from '../../shared/app/shell.js';
import { loadTextures, TEX } from '../../shared/engine/materials.js';
import { SITE, HEIGHTMAP } from './data/site.js';
import { PLACES, GROUPS, resolvePlaces } from './data/places.js';
import { Terrain } from './terrain.js';
import { layoutPetra } from './layout.js';
import { buildRock } from './rockcut.js';
import { rockMaterial, rockDepthMaterial, groundMaterial, groundDepthMaterial, setDoors } from './rock.js';
import { buildMonuments } from './monuments.js';
import { petraTour } from './tour.js';
import { buildPlants } from './plants.js';

const CONFIG = {
  id: 'petra', name: 'Petra',
  site: { lat: SITE.lat, lon: SITE.lon, utcOffset: SITE.utcOffset, timeZone: SITE.timeZone },
  atmosphere: { groundY: -60, scaleHeight: 420 },
  bounds: { x0: -2300, x1: 2300, z0: -2300, z1: 600 },
  fly: { margin: 500, yMax: 1400 },
  maxDistance: 3000,
  hour: 9.6,
  fogDensity: 0.00012,
  views: {
    default: [[640, 330, 420], [-260, 0, -330]],
    treasury: [[46, 9, 8], [0, 18, -4]],
    siq: [[420, 40, 40], [250, 10, 20]],
    monastery: [[-1990, 175, -1700], [-1883, 165, -1790]],
    royal: [[-560, 40, -700], [-350, 20, -760]],
    aerial: [[700, 1300, 900], [-500, 0, -600]],
    portrait: [[760, 420, 560], [-260, 0, -330]],
  },
  places: PLACES, groups: GROUPS,
  eras: { today: { short: 'Today', long: 'Petra today' }, built: { short: '100 CE', long: 'Petra around 100 CE' } },
  walkFallback: [30, 0],
  reserved: ['viewChips'],
  welcome: false,
  noFitViews: ['treasury'],
};

class Petra extends SpotApp {
  constructor() { super(CONFIG); }

  async build(progress) {
    const { scene, renderer, quality } = this;
    progress(0.05, 'Loading textures');
    const mgr = new THREE.LoadingManager();
    await loadTextures({ rock: ['rock_albedo.jpg', 'rock_normal.jpg'], sand: ['sand_albedo.jpg', 'sand_normal.jpg'], gravel: ['gravel_albedo.jpg', 'gravel_normal.jpg'] }, mgr, renderer, '../giza/textures/');
    progress(0.15, 'Reading the ground'); await this.nextFrame();
    const terrain = new Terrain();
    await terrain.load(HEIGHTMAP.url);
    this.terrain = terrain;

    progress(0.25, 'Cutting the Siq'); await this.nextFrame();
    const L = layoutPetra(terrain);
    const rockMat = rockMaterial({ swirl: 0.8, doors: true, ao: true, high: quality === 'high' });
    const floorMat = groundMaterial({ cut: false });
    const rock = buildRock(L.voids, L.regions, terrain, { rockMat, floorMat, quality });
    terrain.voids = L.voids; terrain.grids = rock.grids;
    setDoors(L.voids.doors);
    for (const m of rock.group.children) if (m.material === rockMat) m.customDepthMaterial = rockDepthMaterial();
    scene.add(rock.group);

    progress(0.45, 'Laying the ground'); await this.nextFrame();
    const t = terrain.build(quality);
    const gmat = groundMaterial({ mask: rock.mask, cut: true });
    const ground = new THREE.Mesh(t.geometry, gmat); ground.receiveShadow = true; ground.castShadow = true; ground.name = 'terrain';
    ground.customDepthMaterial = groundDepthMaterial(gmat);
    const skirt = new THREE.Mesh(t.skirt, gmat); skirt.name = 'terrain-skirt';
    scene.add(ground, skirt);

    progress(0.65, 'Carving the façades'); await this.nextFrame();
    const mon = buildMonuments(L, terrain, quality);
    scene.add(mon.group);

    progress(0.85, 'Planting the wadis'); await this.nextFrame();
    const obs = mon.obstacles;
    scene.add(buildPlants(terrain, quality, (x, z) => obs.some((o) => x > o.x0 - 4 && x < o.x1 + 4 && z > o.z0 - 4 && z < o.z1 + 4) || Math.hypot(x + 830, z + 770) < 140));

    Object.assign(this, { layout: L, rock, ground, skirt, monuments: mon });
    resolvePlaces(L, terrain);
    this.fitViews(L, terrain);
    progress(0.95, 'Opening the Siq'); await this.nextFrame();
    this.bindViews();
  }

  // views that depend on where the façades were fitted
  fitViews(L, terrain) {
    const v = CONFIG.views;
    const T = L.facades.treasury, M = L.facades.monastery, U = L.facades.urn;
    const out = (F, w, y, u = 0) => [F.cx + F.nx * w + F.nz * u, F.base + y, F.cz + F.nz * w - F.nx * u];
    v.treasury = [out(T, 34, 3.5, 1.5), out(T, 0, 20)];
    v.monastery = [out(M, 110, 30, 30), out(M, 0, 24)];
    v.royal = [out(U, 230, 45, -120), out(L.facades.corinthian, 0, 14)];
    const m = L.siqMid;
    v.siq = [[m.x + 90, terrain.heightAt(m.x, m.z) + 140, m.z + 160], [m.x, terrain.heightAt(m.x, m.z) + 20, m.z]];
  }

  structName(id) { return PLACES.find((p) => p.anchor === id)?.name || ''; }

  // ------------------------------------------------------------ walking --
  configureWorld(world) {
    world.setVolumes(this.monuments.volumes);
    world.obstacles = this.monuments.obstacles;
    world.maxDrop = 2.5;
  }
  walkDefault() {
    const p = this.layout.plaza;
    const pos = new THREE.Vector3(p.cx + 8, 0, p.cz);
    const f = this.layout.facades.treasury;
    return { pos, yaw: Math.atan2(-(f.cx - pos.x), -(f.cz - pos.z)) };
  }
  interiorDepth(inside) { return inside ? 0.85 : 0; }
  keepOutOfStone(p, margin = 1.2) { this.terrain?.keepOut?.(p, Math.min(margin, 2)); }
  applyEra(era) { this.monuments.setEra(era); }
  pickables() { return [this.ground, ...this.rock.group.children, ...this.monuments.pickables]; }

  // ------------------------------------------------------- one-tap views --
  bindViews() {
    const bar = document.getElementById('viewChips');
    if (!bar) return;
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-view]');
      if (!b) return;
      if (this.tour.active) this.tour.stop();
      if (this.state.mode !== 'orbit') this.setMode('orbit');
      this.ui.hideInfo();
      for (const x of bar.querySelectorAll('button')) x.classList.toggle('on', x === b);
      this.flyToView(b.dataset.view);
    });
    this.renderer.domElement.addEventListener('pointerdown', () => { for (const x of bar.querySelectorAll('button')) x.classList.remove('on'); }, { passive: true });
  }

  tourStops(h) { return petraTour(this, h); }
}

new Petra().start();
