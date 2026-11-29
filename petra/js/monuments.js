// The monuments: façades carved with the kit (kit.js) at the places laid
// out in layout.js, the chambers behind their doorways (with walkable
// volumes), the theatre's seats, the High Place, and the built city
// (city.js) that differs between the eras.
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { Carver } from './kit.js';
import { rockMaterial, rockDepthMaterial } from './rock.js';
import { buildCity } from './city.js';

const DARK = () => new THREE.MeshStandardMaterial({ color: 0x0d0907, roughness: 1 });

// ---------------------------------------------------------- façades -----
function treasury(c) {
  // the stylobate: three steps
  c.box(-12.65, 12.65, 0, 0.3, 0, 7.5).box(-12.65, 12.65, 0.3, 0.6, 0, 7.1).box(-12.65, 12.65, 0.6, 0.9, 0, 6.7);
  // the portico: six Corinthian columns, antae against the rock
  for (const x of [-11.0, -6.9, -2.6, 2.6, 6.9, 11.0]) c.column(x, 5.7, 0.9, 12.5, 0.58);
  for (const x of [-12.2, -4.6, 4.6, 12.2]) c.pilaster(x, 0, 0.9, 12.5, 1.0, 0.45);
  c.doorFrame(0, 2.1, 3.4, 7.2, 0);
  for (const x of [-9.15, 9.15]) c.doorFrame(x, 0.9, 2.0, 4.6, 0, { pediment: true });
  // the Dioscuri with their horses, in the side bays (low relief)
  for (const sx of [-1, 1]) { c.box(sx * 9.15 - 1.4, sx * 9.15 + 1.4, 6.8, 11.6, 0, 0.35); c.box(sx * 9.15 - 0.4, sx * 9.15 + 0.4, 11.6, 12.6, 0, 0.3); }
  c.entablature(-12.65, 12.65, 13.4, 2.2, 0, 6.5);
  c.box(-12.65, 12.65, 13.0, 13.4, 0, 6.3);                                     // portico ceiling
  c.pediment(-7.7, 7.7, 15.6, 3.2, 0, 6.6);
  // the upper storey: the tholos between two pavilions with broken pediments
  c.box(-12.65, 12.65, 15.6, 19.2, 0, 2.9);
  c.tholos(0, 3.0, 19.2, { r: 3.4, colH: 9.2, cols: 4, entH: 1.4, roofH: 3.6, urnH: 4.0, colR: 0.44 });
  for (const sx of [-1, 1]) {
    for (const x of [7.2, 11.9]) c.column(sx * x, 2.3, 19.2, 9.2, 0.45);
    c.entablature(sx > 0 ? 6.3 : -12.65, sx > 0 ? 12.65 : -6.3, 28.4, 1.4, 0, 3.0);
    c.pediment(sx > 0 ? 0.0 : -12.65, sx > 0 ? 12.65 : 0.0, 29.8, 2.8, 0, 3.0, sx > 0 ? { left: false } : { right: false });
    c.urn(sx * 12.2, 1.6, 29.8, 1.6);
    // figures between the columns (eroded): standing reliefs
    for (const x of [9.55]) c.box(sx * x - 0.9, sx * x + 0.9, 20.2, 26.8, 0, 0.45);
  }
}

function monastery(c) {
  c.box(-23.5, 23.5, 0, 1.2, 0, 1.6);
  for (const x of [-22.6, -17.2, -10.4, -3.6, 3.6, 10.4, 17.2, 22.6]) c.column(x, 0, 1.2, 17.5, 0.95, { cap: 'nabataean', engaged: Math.abs(x) > 22 ? 0.25 : 0.5 });
  c.doorFrame(0, 1.2, 4.6, 8, 0, { pediment: true });
  for (const x of [-13.8, 13.8]) { c.box(x - 2, x + 2, 4, 4.3, 0, 0.6); c.doorFrame(x, 4.3, 2.6, 6.2, 0, { arch: true }); }
  c.entablature(-23.5, 23.5, 18.7, 2.9, 0, 1.3, 0.6);
  c.box(-23.5, 23.5, 21.6, 23.2, 0, 1.2);
  c.tholos(0, 2.4, 23.2, { r: 4.7, colH: 10.5, cols: 4, entH: 1.8, roofH: 4.2, urnH: 6.4, colR: 0.7, cap: 'nabataean' });
  for (const sx of [-1, 1]) {
    for (const x of [9.2, 16.2]) c.column(sx * x, 0, 23.2, 10.5, 0.8, { cap: 'nabataean', engaged: 0.5 });
    c.entablature(sx > 0 ? 8.4 : -17.2, sx > 0 ? 17.2 : -8.4, 33.7, 1.8, 0, 1.2, 0.5);
    c.pediment(sx > 0 ? -0.4 : -17.2, sx > 0 ? 17.2 : 0.4, 35.5, 3.6, 0, 1.4, sx > 0 ? { left: false } : { right: false });
    for (const x of [19.2, 22.9]) c.column(sx * x, 0, 23.2, 10.5, 0.75, { cap: 'nabataean', engaged: 0.5 });
    c.entablature(sx > 0 ? 18.4 : -23.5, sx > 0 ? 23.5 : -18.4, 33.7, 1.8, 0, 1.2, 0.5);
    c.pediment(sx > 0 ? 18.4 : -28.6, sx > 0 ? 28.6 : -18.4, 35.5, 2.2, 0, 1.4, sx > 0 ? { right: false } : { left: false });
  }
}

function urnTomb(c) {
  for (const x of [-8.0, -2.9, 2.9, 8.0]) c.column(x, 0, 0.6, 14, 0.85, { cap: 'nabataean', engaged: Math.abs(x) > 7 ? 0.25 : 0.5 });
  c.doorFrame(0, 0.6, 3.2, 6.4, 0, { pediment: true });
  c.entablature(-8.6, 8.6, 14.6, 2.2, 0, 1.1, 0.5);
  for (const x of [-8.0, -2.9, 2.9, 8.0]) c.pilaster(x, 0, 16.8, 4.4, 1.1, 0.4);
  c.entablature(-8.6, 8.6, 21.2, 0.9, 0, 0.9, 0.4);
  c.pediment(-8.6, 8.6, 22.1, 3.0, 0, 1.3);
  c.urn(0, 0.8, 25.1, 1.9);
}

function silkTomb(c) {
  for (const x of [-4.8, -1.9, 1.9, 4.8]) c.pilaster(x, 0, 0.4, 10, 0.9, 0.35);
  c.doorFrame(0, 0.4, 1.9, 3.8, 0, { pediment: true });
  c.entablature(-5.25, 5.25, 10.4, 1.4, 0, 0.7, 0.35);
  c.box(-5.0, 5.0, 11.8, 14.0, 0, 0.5);
  for (const x of [-4.4, -1.5, 1.5, 4.4]) c.pilaster(x, 0.5, 11.8, 2.2, 0.6, 0.25);
  c.crowsteps(-5.0, 5.0, 14.0, 0, 0.5, { step: 0.75, rows: 2, merlons: 4 });
}

function corinthianTomb(c) {
  for (const x of [-13.4, -10.2, -6.6, -2.4, 2.4, 6.6, 10.2, 13.4]) c.column(x, 0, 0.8, 10.4, 0.6, { engaged: 0.5 });
  c.doorFrame(0, 0.8, 2.6, 5.6, 0, { pediment: true });
  for (const x of [-7.6, 7.6]) c.doorFrame(x, 0.8, 1.6, 3.6, 0);
  c.entablature(-13.8, 13.8, 11.2, 1.8, 0, 1.0, 0.5);
  c.box(-13.8, 13.8, 13.0, 14.0, 0, 0.9);
  c.tholos(0, 1.4, 14.0, { r: 2.6, colH: 6.0, cols: 4, entH: 1.0, roofH: 2.6, urnH: 2.6, colR: 0.36 });
  for (const sx of [-1, 1]) {
    for (const x of [5.0, 9.4, 13.2]) c.column(sx * x, 0, 14.0, 6.0, 0.4, { engaged: 0.5 });
    c.entablature(sx > 0 ? 4.4 : -13.8, sx > 0 ? 13.8 : -4.4, 20.0, 1.0, 0, 0.8, 0.4);
    c.pediment(sx > 0 ? -4.6 : -13.8, sx > 0 ? 13.8 : 4.6, 21.0, 2.0, 0, 0.9, sx > 0 ? { left: false } : { right: false });
  }
}

function palaceTomb(c) {
  for (const x of [-24, -21, -17.6, -11.5, -8, -2.6, 2.6, 8, 11.5, 17.6, 21, 24]) c.column(x, 0, 0.8, 13.5, 0.72, { cap: 'nabataean', engaged: Math.abs(x) > 23.5 ? 0.25 : 0.5 });
  [-14.6, -5, 5, 14.6].forEach((x, i) => c.doorFrame(x, 0.8, 2.4, 5.2, 0, i === 0 || i === 3 ? { arch: true } : { pediment: true }));
  c.entablature(-24.5, 24.5, 14.3, 2.0, 0, 1.0, 0.5);
  for (let i = 0; i < 18; i++) c.column(-23.4 + i * 2.75, 0, 16.3, 9, 0.5, { cap: 'nabataean', engaged: 0.5 });
  c.entablature(-24.5, 24.5, 25.3, 1.7, 0, 0.9, 0.45);
  for (let i = 0; i < 18; i++) c.pilaster(-23.4 + i * 2.75, 0, 27.0, 14.5, 0.9, 0.35);
  c.entablature(-24.5, 24.5, 41.5, 2.4, 0, 0.8, 0.45);
}

function obeliskTomb(c) {
  // below: the Bab as-Siq Triclinium; above: the Obelisk Tomb
  for (const x of [-7.4, -3.6, 3.6, 7.4]) c.pilaster(x, 0, 0.3, 6.4, 0.8, 0.35);
  c.doorFrame(0, 0.3, 2.2, 4.2, 0);
  c.entablature(-8.0, 8.0, 6.7, 1.1, 0, 0.7, 0.35);
  for (const x of [-5.6, 5.6]) c.pilaster(x, 0, 7.8, 3.4, 0.6, 0.3);
  c.pediment(-8.0, -1.0, 11.2, 1.6, 0, 0.8, { right: false });
  c.pediment(1.0, 8.0, 11.2, 1.6, 0, 0.8, { left: false });
  c.box(-7.6, 7.6, 12.8, 13.4, 0, 0.6);
  c.doorFrame(0, 13.6, 1.6, 3.2, 0);
  for (const x of [-6.2, -3.4, 3.4, 6.2]) {
    c.box(x - 0.75, x + 0.75, 13.4, 14.0, 0.2, 1.7);
    c.lathe(x, 0.95, [[0.65, 14.0], [0.12, 21.2], [0.01, 21.3]], 1, 4);
  }
}

function crowstepTomb(c, F) {
  const w = F.width, h = F.height, v = F.variant;
  const body = h * (v % 3 === 0 ? 0.62 : 0.72);
  c.box(-w / 2, w / 2, 0, 0.3, 0, 0.5);
  for (const x of [-w / 2 + 0.45, w / 2 - 0.45]) c.pilaster(x, 0, 0.3, body - 0.3, 0.8, 0.3);
  c.doorFrame(0, 0.3, 1.4, 2.8, 0, { pediment: v % 2 === 0 });
  c.entablature(-w / 2, w / 2, body, h * 0.08, 0, 0.5, 0.3);
  const y = body + h * 0.08;
  if (v % 3 === 1) {
    // "double cornice": a second cornice with a frieze of short pilasters
    for (let x = -w / 2 + 0.6; x <= w / 2 - 0.5; x += w / 4) c.pilaster(x, 0.4, y, h * 0.1, 0.4, 0.2);
    c.entablature(-w / 2, w / 2, y + h * 0.1, h * 0.06, 0, 0.45, 0.25);
  } else {
    c.crowsteps(-w / 2 + 0.2, w / 2 - 0.2, y, 0, 0.5, { step: (h - y) / 3, rows: v % 2 ? 1 : 2, merlons: 2 });
  }
}

const BUILDERS = { treasury, monastery, urn: urnTomb, silk: silkTomb, corinthian: corinthianTomb, palace: palaceTomb, obelisk: obeliskTomb };

// ------------------------------------------------------- chambers -------
// a room behind a façade, cut into the rock: an inward-facing box (seen from
// inside; the doorways are holes cut by the rock shader), the doorway's
// reveals, alcoves; and the volumes one walks in
function chamber(F, R, volumes, parts) {
  const { cx, cz, nx, nz, base } = F;
  const toW = (u, w) => [cx + u * nz + w * nx, cz - u * nx + w * nz];
  const x0 = R.x - R.w / 2, x1 = R.x + R.w / 2;
  const box = (a0, a1, y0, y1, w0, w1) => {
    const g = new THREE.BoxGeometry(a1 - a0, y1 - y0, w1 - w0);
    g.translate((a0 + a1) / 2, (y0 + y1) / 2, (w0 + w1) / 2);
    parts.push(g);
  };
  box(x0, x1, R.y0, R.y1, -R.d1, -R.d0);
  // the volume
  const vol = (id, a0, a1, w0, w1, y0, y1) => {
    const corners = [toW(a0, w0), toW(a1, w0), toW(a0, w1), toW(a1, w1)];
    volumes.push({
      id, inside: F.id, base,
      x0: Math.min(...corners.map((p) => p[0])), x1: Math.max(...corners.map((p) => p[0])),
      z0: Math.min(...corners.map((p) => p[1])), z1: Math.max(...corners.map((p) => p[1])),
      range: (x, z) => {
        const dx = x - cx, dz = z - cz, u = dx * nz - dz * nx, w = dx * nx + dz * nz;
        return u > a0 && u < a1 && w > w0 && w < w1 ? [y0, y1] : null;
      },
    });
  };
  vol(R.id, x0 + 0.3, x1 - 0.3, -R.d1 + 0.3, -R.d0 + 0.05, R.y0, R.y1);
  return { box, vol };
}

export function buildMonuments(L, terrain, quality) {
  const group = new THREE.Group(); group.name = 'monuments';
  const volumes = [], pickables = [];
  const stone = rockMaterial({ high: quality === 'high', swirl: 0.35, doors: true });
  const inner = rockMaterial({ high: quality === 'high', swirl: 1.0, doors: true, side: THREE.BackSide });
  const depth = rockDepthMaterial();
  const add = (geo, mat, name) => { if (!geo) return null; const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; m.name = name; if (mat === stone) m.customDepthMaterial = depth; group.add(m); pickables.push(m); return m; };

  // the façades
  const carved = [];
  for (const [id, F] of Object.entries(L.facades)) {
    const b = BUILDERS[id];
    if (!b) continue;
    const c = new Carver(); b(c, F);
    carved.push(c.build(F.cx, F.base, F.cz, F.nx, F.nz));
  }
  for (const F of L.street) { const c = new Carver(); crowstepTomb(c, F); carved.push(c.build(F.cx, F.base, F.cz, F.nx, F.nz)); }
  add(BufferGeometryUtils.mergeGeometries(carved.filter(Boolean), false), stone, 'facades');

  // the Urn Tomb's terrace: two storeys of vaults under its courtyard, and the stair
  {
    const F = L.facades.urn;
    const c = new Carver();
    const front = 3 + 17, y0 = -terrainDrop(terrain, F, front + 4);
    c.box(-10.5, 10.5, y0, 0, 3, front);
    for (let k = 0; k < 5; k++) {
      const x = -8.4 + k * 4.2;
      for (const [a, b] of [[y0 + 0.5, y0 + 4.2], [y0 + 4.8, -0.6]]) c.box(x - 1.3, x + 1.3, a, b - 0.6, front - 0.02, front + 0.02);
      c.lathe(x, front, [[1.3, 0], [1.31, 0.01]], 0.5, 8);
    }
    for (let k = 0; k < 6; k++) c.box(-10.5 + k * 4.2 - 0.5, -10.5 + k * 4.2 + 0.5, y0, 0, front, front + 0.6);
    // side porticoes on the courtyard
    for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) c.column(sx * 9.6, 5 + k * 3.4, 0, 5.2, 0.38, { cap: 'doric' });
    // the stair up the north side
    const steps = Math.ceil(-y0 / 0.3);
    for (let k = 0; k < steps; k++) c.box(10.5, 13.5, y0 + k * 0.3 - 0.3, y0 + (k + 1) * 0.3, front - k * 0.42 - 0.42, front - k * 0.42);
    add(c.build(F.cx, F.base, F.cz, F.nx, F.nz), stone, 'urn-terrace');
    // the stair, walkable
    const s0 = front - steps * 0.42;
    volumes.push(stairVolume(F, 10.6, 13.4, s0, front, 0, y0));
    L.urnStair = { F, x: 12, front, y0, s0 };
  }

  // the chambers, the doorways' reveals, steps up to high sills
  {
    const out = [];
    for (const R of L.chambers) {
      const parts = [];
      const { box, vol } = chamber(R.F, R, volumes, parts);
      const d = R.door;
      vol(`${R.id}-door`, d.x - d.w / 2 + 0.25, d.x + d.w / 2 - 0.25, -R.d0 - 0.4, 0.6, d.y, d.y + d.h);
      if (R.alcoves) box(R.x - 2.0, R.x + 2.0, R.y0 + 1.2, R.y0 + 5.0, -R.d1 - 3.2, -R.d1);
      if (R.niche) { box(R.x - 2.2, R.x + 2.2, R.y0 + 0.9, R.y0 + 6.4, -R.d1 - 2.4, -R.d1); }
      const c = new Carver();
      for (const g of parts) c.add(g);
      c.add(reveal(d.x, d.y - 0.02, d.w + 0.06, d.h + 0.05, R.d0));
      out.push(c.build(R.F.cx, R.F.base, R.F.cz, R.F.nx, R.F.nz));
      // a step up to a high sill (not the Treasury's hall: it has its own)
      const ground = R.F.id === 'treasury' ? 0.9 : 0;
      if (d.y - ground > 0.85 && d.y - ground < 3 && R.id !== 'treasury-hall') {
        const st = new Carver(); st.box(d.x - d.w / 2 - 0.3, d.x + d.w / 2 + 0.3, ground - 0.2, (ground + d.y) / 2, 0, 0.9);
        add(st.build(R.F.cx, R.F.base, R.F.cz, R.F.nx, R.F.nz), stone, `${R.id}-step`);
        volumes.push(stepVolume(R.F, d.x - d.w / 2 - 0.3, d.x + d.w / 2 + 0.3, -0.05, 0.9, (ground + d.y) / 2));
      }
    }
    add(BufferGeometryUtils.mergeGeometries(out.filter(Boolean), false), inner, 'chambers');
  }
  // the Treasury: steps up to the hall's doorway
  {
    const F = L.facades.treasury;
    const c = new Carver();
    c.box(-2.6, 2.6, 0.9, 1.5, 0, 1.4).box(-2.2, 2.2, 1.5, 2.1, 0, 0.7);
    add(c.build(F.cx, F.base, F.cz, F.nx, F.nz), stone, 'treasury-steps');
    volumes.push(stepVolume(F, -2.5, 2.5, 0.7, 1.4, 1.5), stepVolume(F, -2.1, 2.1, -0.3, 0.7, 2.1));
  }

  // the theatre and the High Place
  const th = theatre(L.theatre);
  add(th.geo, rockMaterial({ high: quality === 'high', swirl: 0.3, side: THREE.DoubleSide }), 'theatre');
  const hp = highPlace(L.facades.highplace);
  add(hp, stone, 'highplace');

  // the built city: differs between the eras
  const city = buildCity(L, terrain, quality, { stone: rockMaterial({ high: quality === 'high', swirl: 0.15, tint: 0xf0e2d0 }), ashlar: rockMaterial({ high: quality === 'high', swirl: 0.05, tint: 0xf6e4d2 }), plaster: new THREE.MeshStandardMaterial({ color: 0xd9b99c, roughness: 0.85 }), dark: DARK() });
  group.add(city.group);
  volumes.push(...city.volumes);

  return { group, volumes, obstacles: city.obstacles, pickables, setEra: (e) => city.setEra(e) };
}

// the four sides of a doorway cut through rock `d` thick (seen from inside it)
function reveal(x, y, w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d + 0.02, 1, 1, 1);
  g.translate(x, y + h / 2, -d / 2);
  // keep the sides, drop the two ends (indices of the +z and -z faces)
  const idx = Array.from(g.index.array);
  g.setIndex(idx.slice(0, 24));
  g.clearGroups();
  return g.toNonIndexed();
}

function terrainDrop(terrain, F, w) {
  const x = F.cx + F.nx * w, z = F.cz + F.nz * w;
  return Math.max(1.5, F.base - terrain.natural(x, z));
}

// a straight stair in façade coordinates: across a0..a1, from w0 (top, y = yTop) to w1 (bottom, y = yBot)
function stairVolume(F, a0, a1, wTop, wBot, yTop, yBot) {
  const { cx, cz, nx, nz, base } = F;
  const pts = [[a0, wTop], [a1, wTop], [a0, wBot], [a1, wBot]].map(([u, w]) => [cx + u * nz + w * nx, cz - u * nx + w * nz]);
  return {
    id: `${F.id}-stair`, inside: null, base,
    x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])), z0: Math.min(...pts.map((p) => p[1])), z1: Math.max(...pts.map((p) => p[1])),
    range: (x, z) => {
      const dx = x - cx, dz = z - cz, u = dx * nz - dz * nx, w = dx * nx + dz * nz;
      if (u < a0 || u > a1 || w < wTop - 0.2 || w > wBot + 0.4) return null;
      const t = THREE.MathUtils.clamp((w - wTop) / (wBot - wTop), 0, 1);
      return [yTop + (yBot - yTop) * t, Infinity];
    },
  };
}
function stepVolume(F, a0, a1, w0, w1, y) {
  const { cx, cz, nx, nz, base } = F;
  const pts = [[a0, w0], [a1, w0], [a0, w1], [a1, w1]].map(([u, w]) => [cx + u * nz + w * nx, cz - u * nx + w * nz]);
  return {
    id: `${F.id}-step-${y}`, inside: null, base,
    x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])), z0: Math.min(...pts.map((p) => p[1])), z1: Math.max(...pts.map((p) => p[1])),
    range: (x, z) => { const dx = x - cx, dz = z - cz, u = dx * nz - dz * nx, w = dx * nx + dz * nz; return u > a0 && u < a1 && w > w0 && w < w1 ? [y, Infinity] : null; },
  };
}

// the theatre: 45 rows in three bands cut round the orchestra, the stairways
// between the wedges, the podium wall
function theatre(T) {
  const parts = [];
  const seg = 56;
  const ux = T.az, uz = -T.ax;                                 // across, and the axis into the hill
  let r = T.r0, y = T.y + 0.9;
  const ring = (ra, rb, ya, yb) => {
    // an annular slab from radius ra to rb, top at yb, down to ya, over the half circle facing the stage
    const pos = [];
    for (let i = 0; i < seg; i++) {
      const t0 = -Math.PI / 2 + (Math.PI * i) / seg, t1 = -Math.PI / 2 + (Math.PI * (i + 1)) / seg;
      const P = (t, rr, yy) => [T.cx + (Math.sin(t) * ux + Math.cos(t) * T.ax) * rr, yy, T.cz + (Math.sin(t) * uz + Math.cos(t) * T.az) * rr];
      const a = P(t0, ra, yb), b = P(t1, ra, yb), c = P(t1, rb, yb), d = P(t0, rb, yb), e = P(t0, ra, ya), f = P(t1, ra, ya);
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);              // tread
      pos.push(...e, ...f, ...b, ...e, ...b, ...a);              // riser
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    parts.push(g);
  };
  ring(T.r0 - 0.4, T.r0 + 0.01, T.y, T.y + 0.9);                // podium wall round the orchestra
  for (let b = 0; b < 3; b++) {
    for (let k = 0; k < T.rows[b]; k++) { ring(r, r + T.rowD, y, y + T.rowH); r += T.rowD; y += T.rowH; }
    if (b < 2) { ring(r, r + T.gap, y, y + T.rowH); r += T.gap; y += T.rowH * 1.5; }
  }
  // fill under the seats down to the orchestra floor
  ring(T.r0, r, T.y - 0.5, T.y + 0.9);
  // the orchestra floor
  const og = new THREE.CircleGeometry(T.r0, 32); og.rotateX(-Math.PI / 2); og.translate(T.cx, T.y + 0.02, T.cz);
  parts.push(og.toNonIndexed());
  for (const p of parts) p.deleteAttribute?.('uv');
  return { geo: BufferGeometryUtils.mergeGeometries(parts.map((g) => { if (g.attributes.uv) g.deleteAttribute('uv'); return g; }), false) };
}

// the High Place of Sacrifice: a sunken court with a raised table in it,
// the altar to the west with its steps, a drain basin
function highPlace(P) {
  const c = new Carver();
  c.box(-2.5, 2.5, -0.4, 0.15, -1.2, 1.2);                          // the raised table (mensa)
  c.box(-9.5, -6.5, -0.4, 1.0, -3.0, 3.0);                          // the altar
  c.box(-6.5, -5.5, -0.4, 0.5, -1.0, 1.0);                          // its steps
  c.box(-9.8, -9.2, -0.4, 1.6, -1.0, 1.0);
  return c.build(P.cx, P.base, P.cz, 0, 1);
}
