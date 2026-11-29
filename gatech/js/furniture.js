// Street furniture where OpenStreetMap maps it: benches (wood slats on black
// iron), litter bins, bicycle racks, fountains, drinking fountains and
// flagpoles. Benches and racks turn to the nearest walk; each piece appears
// with the dated buildings near it.
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { BUILD } from './buildings.js';

const S2L = (c) => Math.pow(c, 2.2);
function partsRGB(parts) {
  return BufferGeometryUtils.mergeGeometries(parts.map(([g, rgb]) => {
    g = g.index ? g.toNonIndexed() : g;
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = S2L(rgb[0]); col[i * 3 + 1] = S2L(rgb[1]); col[i * 3 + 2] = S2L(rgb[2]); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  }));
}
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const IRON = [0.09, 0.09, 0.1], WOOD = [0.52, 0.36, 0.22], STEEL = [0.62, 0.63, 0.64], STONE = [0.72, 0.7, 0.66], WATER = [0.22, 0.38, 0.45];

// a park bench, 1.8 m, facing +z
function bench() {
  const p = [];
  for (let i = 0; i < 4; i++) p.push([box(1.8, 0.035, 0.09, 0, 0.45, -0.18 + i * 0.12), WOOD]);           // seat
  for (let i = 0; i < 3; i++) p.push([box(1.8, 0.09, 0.03, 0, 0.6 + i * 0.13, -0.28).rotateX(-0.12), WOOD]);  // back
  for (const x of [-0.75, 0.75]) {
    p.push([box(0.05, 0.45, 0.05, x, 0.225, 0.15), IRON], [box(0.05, 0.85, 0.05, x, 0.425, -0.27), IRON]);
    p.push([box(0.05, 0.04, 0.5, x, 0.43, -0.04), IRON], [box(0.05, 0.04, 0.4, x, 0.66, 0.0), IRON]);            // arm
  }
  return partsRGB(p);
}
function bin() {
  return partsRGB([[new THREE.CylinderGeometry(0.3, 0.27, 0.95, 12).translate(0, 0.475, 0), IRON], [new THREE.CylinderGeometry(0.33, 0.33, 0.08, 12).translate(0, 0.99, 0), IRON]]);
}
// a row of inverted-U racks, along x
function bikes() {
  const p = [];
  for (let i = 0; i < 4; i++) {
    const x = -1.35 + i * 0.9;
    p.push([box(0.05, 0.85, 0.05, x, 0.425, -0.35), STEEL], [box(0.05, 0.85, 0.05, x, 0.425, 0.35), STEEL], [box(0.05, 0.05, 0.75, x, 0.85, 0), STEEL]);
  }
  return partsRGB(p);
}
function fountain() {
  const ring = new THREE.TorusGeometry(2.6, 0.22, 6, 32).rotateX(Math.PI / 2).translate(0, 0.35, 0);
  const water = new THREE.CircleGeometry(2.55, 32).rotateX(-Math.PI / 2).translate(0, 0.3, 0);
  const jet = new THREE.ConeGeometry(0.25, 1.4, 8).translate(0, 1.0, 0);
  return partsRGB([[ring, STONE], [water, WATER], [jet, [0.85, 0.9, 0.93]]]);
}
function drink() { return partsRGB([[new THREE.CylinderGeometry(0.16, 0.2, 0.9, 10).translate(0, 0.45, 0), STEEL], [box(0.35, 0.08, 0.3, 0, 0.92, 0), STEEL]]); }
function flag() { return partsRGB([[new THREE.CylinderGeometry(0.05, 0.08, 10, 8).translate(0, 5, 0), [0.85, 0.85, 0.85]], [new THREE.SphereGeometry(0.1, 8, 6).translate(0, 10.05, 0), [0.8, 0.65, 0.25]]]); }

export function buildFurniture({ osm, terrain, nearYear = () => 1960 }) {
  const S = osm.scale;
  const items = osm.furn || [];
  // the walks' segments on a grid, to turn a bench to the nearest walk
  const G = 20, grid = new Map();
  for (const r of osm.roads) {
    if (!['footway', 'path', 'pedestrian', 'cycleway', 'service', 'residential'].includes(r.c)) continue;
    for (let i = 0; i < r.p.length - 1; i++) {
      const a = [r.p[i][0] / S, r.p[i][1] / S], b = [r.p[i + 1][0] / S, r.p[i + 1][1] / S];
      const k = `${Math.floor((a[0] + b[0]) / 2 / G)},${Math.floor((a[1] + b[1]) / 2 / G)}`;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push([a, b]);
    }
  }
  const nearest = (x, z) => {
    let best = null, bd = 12;
    const gx = Math.floor(x / G), gz = Math.floor(z / G);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b] of grid.get(`${gx + i},${gz + j}`) || []) {
      const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
      const px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(x - px, z - pz);
      if (d < bd) { bd = d; best = { px, pz, dx, dz, d }; }
    }
    return best;
  };
  const KINDS = { bench: bench(), bin: bin(), bike: bikes(), fountain: fountain(), water: drink(), flag: flag() };
  const group = new THREE.Group(); group.name = 'furniture';
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.25 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uYear = BUILD.uYear;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uYear; attribute float aYear;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  if (uYear < aYear) transformed *= 0.0;');
  };
  mat.customProgramCacheKey = () => 'gt-furniture';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  for (const [kind, geo] of Object.entries(KINDS)) {
    const list = items.filter((f) => f[2] === kind);
    if (!list.length) continue;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    const years = new Float32Array(list.length);
    list.forEach(([X, Z], i) => {
      const x = X / S, z = Z / S;
      const n = nearest(x, z);
      // racks and bins along the walk; a bench faces it (its front is +z, its length x)
      let yaw = 0;
      if (n) yaw = kind === 'bench' && n.d > 0.3 ? Math.atan2(n.px - x, n.pz - z) : Math.atan2(-n.dz, n.dx);
      q.setFromAxisAngle(up, yaw);
      m4.compose(new THREE.Vector3(x, terrain.heightAt(x, z) + (kind === 'fountain' ? -0.1 : 0.02), z), q, one);
      im.setMatrixAt(i, m4);
      years[i] = Math.max(1925, nearYear(x, z, 40));
    });
    im.geometry.setAttribute('aYear', new THREE.InstancedBufferAttribute(years, 1));
    im.castShadow = kind !== 'fountain'; im.receiveShadow = true; im.frustumCulled = false;
    im.name = 'furniture-' + kind;
    group.add(im);
  }
  return group;
}
