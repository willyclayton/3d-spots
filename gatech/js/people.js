// People and traffic on the clock, moved on the GPU (no per-frame work on the CPU and little memory):
//  - walkers on the campus walks, dressed for their era: suits in greys and browns, shirt and tie,
//    fedoras and boaters to 1945; slacks, shirts
//    and (from 1952, when women were admitted) skirts to 1969; jeans, T-shirts and backpacks
//    after; more of them as enrolment grows; only on walks that exist then (nearYear);
//  - moving traffic on the main streets: buggies, 1920s sedans, 1950s cars, today's; the Downtown
//    Connector from 1952.
// Each instance carries its segment (a, b), its ground heights, its speed and phase, and its years;
// the vertex shader places it: walkers go to and fro, vehicles drive on and start again.
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../shared/engine/util.js';
import { BUILD } from './buildings.js';
import { inCore } from './ground.js';
import { MODELS, ERAS } from './cars.js';

export const MOVE = { uTime: { value: 0 } };

// ------------------------------------------------------------------ the figure
// parts: 0 body, 1 left leg, 2 right leg, 3 left arm, 4 right arm; colour slots: 0 top, 1 bottom,
// 2 skin, 3 shoes, 4 bag, 5 shirt front, 6 tie, 7 hat, 8 hair (5-8 vary by walker in the shader)
function figure({ hat = false, dress = false, bag = false, tie = false }) {
  const parts = [];
  const add = (g, part, slot) => {
    g = g.index ? g.toNonIndexed() : g;
    const n = g.attributes.position.count;
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(n).fill(part), 1));
    g.setAttribute('aSlot', new THREE.Float32BufferAttribute(new Float32Array(n).fill(slot), 1));
    parts.push(g);
  };
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  if (dress) {
    add(new THREE.CylinderGeometry(0.17, 0.33, 0.78, 8).translate(0, 0.52, 0), 0, 1);
    add(box(0.1, 0.14, 0.12, 0.08, 0.07, 0.02), 1, 3); add(box(0.1, 0.14, 0.12, -0.08, 0.07, 0.02), 2, 3);
  } else {
    add(box(0.15, 0.84, 0.17, 0.095, 0.42, 0), 1, 1); add(box(0.15, 0.84, 0.17, -0.095, 0.42, 0), 2, 1);
    add(box(0.15, 0.08, 0.24, 0.095, 0.04, 0.04), 1, 3); add(box(0.15, 0.08, 0.24, -0.095, 0.04, 0.04), 2, 3);
  }
  add(box(0.4, 0.6, 0.23, 0, 1.15, 0), 0, 0);                               // torso
  if (tie) {                                                                 // shirt front and tie (the figure faces +z)
    add(box(0.14, 0.27, 0.012, 0, 1.31, 0.118), 0, 5);
    add(box(0.045, 0.25, 0.012, 0, 1.29, 0.126), 0, 6);
  } else if (!dress) add(box(0.16, 0.05, 0.012, 0, 1.43, 0.118), 0, 5);     // a collar
  add(box(0.1, 0.58, 0.12, 0.26, 1.13, 0), 3, 0); add(box(0.1, 0.58, 0.12, -0.26, 1.13, 0), 4, 0);
  add(box(0.08, 0.1, 0.1, 0.26, 0.8, 0), 3, 2); add(box(0.08, 0.1, 0.1, -0.26, 0.8, 0), 4, 2);  // hands
  add(box(0.09, 0.07, 0.09, 0, 1.48, 0), 0, 2);                             // neck
  add(new THREE.IcosahedronGeometry(0.118, 1).scale(0.92, 1.08, 1).translate(0, 1.6, 0), 0, 2);   // head
  add(new THREE.IcosahedronGeometry(0.124, 1).scale(0.94, 0.62, 1.02).translate(0, 1.665, -0.012), 0, 8);   // hair
  if (hat) {                                                                 // a fedora or a boater: brim and a low crown
    add(new THREE.CylinderGeometry(0.17, 0.17, 0.014, 12).translate(0, 1.695, 0), 0, 7);
    add(new THREE.CylinderGeometry(0.105, 0.115, 0.085, 12).translate(0, 1.745, 0), 0, 7);
  }
  if (bag) add(box(0.32, 0.4, 0.14, 0, 1.15, -0.19), 0, 4);
  return BufferGeometryUtils.mergeGeometries(parts);
}

// the styles: [years, figure, share, palettes]. Before the war: suits of grey, brown, tan and
// navy (black was for evening and funerals), a shirt and tie, a fedora or a straw boater; some
// bareheaded, some in shirt-sleeves or a sweater
const C = (h) => new THREE.Color(h);
// (lighter than the cloth looks: in linear light and shade a mid grey reads as black)
const SUITS = ['#7a828e', '#94826c', '#aaa395', '#76849a', '#b9ab8c', '#5f6f86', '#9a8f80', '#c8bea6', '#86827a', '#8c6f55'];
const STYLES = [
  { from: 1888, to: 1946, fig: { hat: true, tie: true }, n: 250, suit: 0.7, tops: SUITS, bottoms: SUITS },
  { from: 1888, to: 1946, fig: { tie: true }, n: 100, suit: 0.7, tops: SUITS, bottoms: SUITS },
  { from: 1888, to: 1946, fig: {}, n: 90, tops: ['#ece8dc', '#d8d2c2', '#c9b994', '#9aa3ad', '#e6e0cf', '#7a2f35', '#3b4a63'], bottoms: ['#4a4338', '#5b5a55', '#6b5d4a', '#3c3d42', '#8a8170'] },
  { from: 1946, to: 1970, fig: {}, n: 380, tops: ['#f2f0ea', '#d9dfe8', '#8a9bb0', '#6b5d4a', '#2f3440', '#c9c2a9'], bottoms: ['#8a8170', '#5a5850', '#3c3d42', '#b7a98a', '#2c2f38'] },
  { from: 1946, to: 1970, fig: { tie: true }, n: 140, tops: ['#f2f0ea', '#d9dfe8', '#e8e2d0', '#c9d8e8'], bottoms: ['#8a8170', '#5a5850', '#3c3d42', '#b7a98a', '#2c2f38'] },
  { from: 1952, to: 1970, fig: { dress: true }, n: 130, tops: ['#f2f0ea', '#e8d3d6', '#c9d8e8', '#f0e2b6'], bottoms: ['#7a2f35', '#2f4b6e', '#5d6a3a', '#3c3c44', '#a5733f'] },
  { from: 1970, to: 99999, fig: { bag: true }, n: 1100, tops: ['#b3a369', '#003057', '#ffffff', '#c8102e', '#6a6f78', '#2a2b30', '#5b8fb0', '#e8e2d0', '#8fa66b', '#d98f3e'], bottoms: ['#33445c', '#2b3a52', '#1f2026', '#6b6f75', '#c9b994', '#3d4a5e'] },
  { from: 1970, to: 99999, fig: {}, n: 650, tops: ['#b3a369', '#003057', '#ffffff', '#c8102e', '#e0b8c8', '#2a2b30', '#5b8fb0', '#e8e2d0'], bottoms: ['#33445c', '#2b3a52', '#1f2026', '#c9b994', '#50565e'] },
];
const SKIN = ['#e8c4a6', '#d9a982', '#b98563', '#8d5b3e', '#6a412b', '#f1d3bd'];

// the place, heading and stride of an instance (shared by walkers and vehicles)
const PLACE = /* glsl */`
  float L = max(0.5, length(aSeg.zw - aSeg.xy));
  float u = fract(uTime * aMove.z / L + aMove.w);
  float dir = 1.0;
  if (aKind > 0.5) { if (u > 0.5) { u = 1.0 - u; dir = -1.0; } u *= 2.0; }   // walkers: to and fro
  vec2 d2 = normalize(aSeg.zw - aSeg.xy) * dir;
  vec2 side = vec2(-d2.y, d2.x);
  vec2 p2 = mix(aSeg.xy, aSeg.zw, u) + side * aOff;
  float gy = mix(aMove.x, aMove.y, u);
  float yaw = atan(-d2.y, d2.x);
  float cy = cos(yaw), sy = sin(yaw);
  bool hide = uYear < aYr.x || uYear >= aYr.y;
`;

function moverMaterial(kind, body) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: kind === 'walk' ? 0.85 : 0.35, metalness: kind === 'walk' ? 0 : 0.45, vertexColors: kind !== 'walk' });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uYear: BUILD.uYear, uTime: MOVE.uTime });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uYear, uTime;
        attribute vec4 aSeg, aMove; attribute vec2 aYr; attribute float aOff, aKind;
        ${kind === 'walk' ? 'attribute float aPart, aSlot; attribute vec3 aTop, aBot, aSkin; varying vec3 vPC;' : 'attribute vec3 aPaint; varying vec3 vPaint;'}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        ${PLACE}
        ${kind === 'walk' ? 'objectNormal = vec3(objectNormal.z, objectNormal.y, -objectNormal.x);' : ''}
        objectNormal = vec3(objectNormal.x * cy + objectNormal.z * sy, objectNormal.y, -objectNormal.x * sy + objectNormal.z * cy);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${body}
        transformed = vec3(transformed.x * cy + transformed.z * sy, transformed.y, -transformed.x * sy + transformed.z * cy);
        transformed += vec3(p2.x, gy, p2.y);
        if (hide) transformed = vec3(0.0, -9999.0, 0.0);`);
    if (kind === 'walk') {
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPC;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vPC;');
    } else {
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPaint;')
        .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb = vColor.r > 0.99 ? vPaint : vColor.rgb;');
    }
  };
  m.customProgramCacheKey = () => 'gt-mover-' + kind;
  return m;
}

// walkers' bodies: legs and arms swing about the hip and shoulder with the stride; the figure is
// built facing +z: turn it to face +x (the shader's heading)
const WALK_BODY = /* glsl */`
  float ph = uTime * aMove.z * 2.6 + aMove.w * 40.0;
  float sw = sin(ph) * 0.45;
  if (aPart > 0.5 && aPart < 2.5) { float a = (aPart < 1.5 ? sw : -sw); float y0 = 0.86; vec2 q = vec2(transformed.z, transformed.y - y0); transformed.z = q.x * cos(a) - q.y * sin(a); transformed.y = y0 + q.x * sin(a) + q.y * cos(a); }
  if (aPart > 2.5) { float a = (aPart < 3.5 ? -sw : sw) * 0.8; float y0 = 1.4; vec2 q = vec2(transformed.z, transformed.y - y0); transformed.z = q.x * cos(a) - q.y * sin(a); transformed.y = y0 + q.x * sin(a) + q.y * cos(a); }
  transformed.y += abs(cos(ph)) * 0.03;
  transformed = vec3(transformed.z, transformed.y, -transformed.x);
  // (shirt, tie, hat and hair vary by walker: a hash of the walker's phase; linear colours)
  float h1 = fract(aMove.w * 91.7), h2 = fract(aMove.w * 53.3), h3 = fract(aMove.w * 17.1);
  vec3 tie = h1 < 0.33 ? vec3(0.30, 0.03, 0.04) : h1 < 0.66 ? vec3(0.04, 0.07, 0.20) : vec3(0.42, 0.30, 0.09);
  vec3 hat = h2 < 0.35 ? vec3(0.58, 0.45, 0.22) : h2 < 0.6 ? vec3(0.20, 0.20, 0.21) : h2 < 0.85 ? vec3(0.14, 0.08, 0.045) : vec3(0.05, 0.05, 0.055);
  vec3 hair = h3 < 0.4 ? vec3(0.045, 0.028, 0.016) : h3 < 0.65 ? vec3(0.012, 0.011, 0.01) : h3 < 0.85 ? vec3(0.16, 0.09, 0.04) : vec3(0.42, 0.30, 0.13);
  vec3 shirt = h2 < 0.8 ? vec3(0.78, 0.78, 0.76) : vec3(0.55, 0.63, 0.74);
  vPC = aSlot < 0.5 ? aTop : aSlot < 1.5 ? aBot : aSlot < 2.5 ? aSkin : aSlot < 3.5 ? vec3(0.05, 0.04, 0.035)
      : aSlot < 4.5 ? aBot * 0.6 : aSlot < 5.5 ? shirt : aSlot < 6.5 ? tie : aSlot < 7.5 ? hat : hair;
`;

function instanced(geo, n, mat) {
  const g = new THREE.InstancedBufferGeometry().copy(geo);
  g.instanceCount = n;
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true;
  return mesh;
}

function attrs(g, n, list) {
  for (const [name, size] of list) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(n * size), size));
}

// ------------------------------------------------------------------ walkers
export function buildPeople({ osm, terrain, quality, nearYear = () => 1900, records = [] }) {
  const S = osm.scale, rnd = mulberry32(1888);
  const scale = quality === 'low' ? 0.45 : quality === 'medium' ? 0.75 : 1;
  // the campus walks, in pieces of at most 40 m
  const segs = [];
  for (const r of osm.roads) {
    if (!['footway', 'path', 'pedestrian', 'steps'].includes(r.c) || r.tunnel || r.fw === 'crossing') continue;
    const p = r.p.map(([x, z]) => [x / S, z / S]);
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 6 || !inCore((ax + bx) / 2, (az + bz) / 2)) continue;
      const k = Math.ceil(L / 40);
      for (let j = 0; j < k; j++) {
        const t0 = j / k, t1 = (j + 1) / k;
        const a = [ax + (bx - ax) * t0, az + (bz - az) * t0], b = [ax + (bx - ax) * t1, az + (bz - az) * t1];
        segs.push([a, b, nearYear((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 40)]);
      }
    }
  }
  const group = new THREE.Group(); group.name = 'people';
  // the campus's buildings with their years: each walker goes about one standing in their year
  const campus = records.filter((r) => r.campus && !r.partOf && !r.hidden && !r.undated && r.built < 9000 && r.area > 150);
  if (!segs.length || !campus.length) return group;
  const CELL = 40, grid = new Map();
  segs.forEach((q, k) => {
    const cx = Math.floor((q[0][0] + q[1][0]) / 2 / CELL), cz = Math.floor((q[0][1] + q[1][1]) / 2 / CELL);
    const key = cx * 65536 + cz; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(k);
  });
  const near = (x, z, year) => {
    const out = [];
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const k of grid.get((Math.floor(x / CELL) + i) * 65536 + Math.floor(z / CELL) + j) || []) {
      const q = segs[k];
      if (q[2] <= year && Math.hypot((q[0][0] + q[1][0]) / 2 - x, (q[0][1] + q[1][1]) / 2 - z) < 70) out.push(q);
    }
    return out;
  };
  for (const st of STYLES) {
    const n = Math.round(st.n * scale);
    const geo = figure(st.fig);
    const mesh = instanced(geo, n, moverMaterial('walk', WALK_BODY));
    const g = mesh.geometry;
    attrs(g, n, [['aSeg', 4], ['aMove', 4], ['aYr', 2], ['aOff', 1], ['aKind', 1], ['aTop', 3], ['aBot', 3], ['aSkin', 3]]);
    const A = (k) => g.attributes[k].array;
    for (let i = 0; i < n; i++) {
      // more of them as the school grows: each appears from a year in its era, weighted early
      // for the later eras (enrolment rose most after the war and again from the 1990s)
      const grow = st.from + Math.pow(rnd(), 1.6) * Math.min(60, (Math.min(st.to, 2026) - st.from)) * 0.8;
      // a building standing then, and a walk near it that exists then (else along its front)
      const pool = campus.filter((r) => r.built <= grow && r.gone > grow);
      const r = pool.length ? pool[Math.floor(rnd() * pool.length)] : campus[Math.floor(rnd() * campus.length)];
      const cand = near(r.cx, r.cz, grow);
      let a, b;
      if (cand.length) [a, b] = cand[Math.floor(rnd() * cand.length)];
      else {
        const d = Math.sqrt(r.area) / 2 + 6, ang = rnd() * Math.PI * 2, ca = Math.cos(ang), sa = Math.sin(ang);
        const ox = r.cx + ca * d, oz = r.cz + sa * d;
        a = [ox - sa * 12, oz + ca * 12]; b = [ox + sa * 12, oz - ca * 12];
      }
      A('aSeg').set([a[0], a[1], b[0], b[1]], i * 4);
      A('aMove').set([terrain.heightAt(a[0], a[1]) + 0.12, terrain.heightAt(b[0], b[1]) + 0.12, 1.1 + rnd() * 0.5, rnd()], i * 4);
      A('aYr').set([Math.max(st.from, grow), st.to], i * 2);
      A('aOff')[i] = (rnd() - 0.5) * 1.2;
      A('aKind')[i] = 1;
      const pick = (list) => C(list[Math.floor(rnd() * list.length)]).convertSRGBToLinear();
      const top = pick(st.tops), bot = st.suit && rnd() < st.suit ? top : pick(st.bottoms);   // (a suit: jacket and trousers alike)
      A('aTop').set([top.r, top.g, top.b], i * 3); A('aBot').set([bot.r, bot.g, bot.b], i * 3);
      const sk = pick(SKIN); A('aSkin').set([sk.r, sk.g, sk.b], i * 3);
    }
    group.add(mesh);
  }
  return group;
}

// ------------------------------------------------------------------ traffic
const LANE = { motorway: 6.5, trunk: 4.2, primary: 3.6, secondary: 3.2, tertiary: 2.8 };
export function buildTraffic({ osm, terrain, quality, until = () => 0 }) {
  const S = osm.scale, rnd = mulberry32(1913);
  const per = quality === 'low' ? 260 : quality === 'medium' ? 170 : 120;   // m of street per vehicle
  const segs = [];
  for (const r of osm.roads) {
    const lane = LANE[r.c];
    if (!lane || r.tunnel || r.bridge && r.c !== 'motorway') continue;
    const p = r.p.map(([x, z]) => [x / S, z / S]);
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 25) continue;
      // a street through houses of the Sanborn maps came after them
      const y0 = Math.max(until(ax, az), until(bx, bz), until((ax + bx) / 2, (az + bz) / 2), r.c === 'motorway' ? 1952 : 0);
      segs.push({ a: [ax, az], b: [bx, bz], L, lane, y0, motor: r.c === 'motorway', oneway: !!r.oneway });
    }
  }
  const total = segs.reduce((s, q) => s + q.L, 0);
  const n = Math.round(total / per);
  const group = new THREE.Group(); group.name = 'traffic';
  if (!n) return group;
  // pick segments by length
  const cum = []; let acc = 0; for (const q of segs) { acc += q.L; cum.push(acc); }
  const pickSeg = () => { const t = rnd() * acc; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < t) lo = m + 1; else hi = m; } return segs[lo]; };
  const chosen = Array.from({ length: n }, () => ({ s: pickSeg(), fwd: rnd() < 0.5, ph: rnd(), r: rnd() }));
  for (const era of ERAS) {
    const geo = MODELS[era.model]();
    const mesh = instanced(geo, n, moverMaterial('car-' + era.model, 'vPaint = aPaint;'));
    const g = mesh.geometry;
    attrs(g, n, [['aSeg', 4], ['aMove', 4], ['aYr', 2], ['aOff', 1], ['aKind', 1], ['aPaint', 3]]);
    const A = (k) => g.attributes[k].array;
    const totalW = era.palette.reduce((s, c) => s + c[3], 0);
    chosen.forEach(({ s, fwd, ph, r }, i) => {
      const [a, b] = fwd || s.oneway ? [s.a, s.b] : [s.b, s.a];
      A('aSeg').set([a[0], a[1], b[0], b[1]], i * 4);
      const v = era.model === 'buggy' ? 3 : s.motor ? 22 : era.model === 'old' ? 9 : 11;
      A('aMove').set([terrain.heightAt(a[0], a[1]) + 0.08, terrain.heightAt(b[0], b[1]) + 0.08, v * (0.85 + r * 0.3), ph], i * 4);
      // the buggies were fewer than the cars that followed; not on the motorway
      const off = (era.share && r > era.share) || (s.motor && era.model === 'buggy');
      A('aYr').set(off ? [99999, 0] : [Math.max(era.from, s.y0), era.to], i * 2);
      A('aOff')[i] = -s.lane * (s.oneway ? (r < 0.5 ? 0.4 : 1.1) : 1);
      let t = rnd() * totalW, c = era.palette[0];
      for (const p of era.palette) { if ((t -= p[3]) <= 0) { c = p; break; } }
      const col = new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
      A('aPaint').set([col.r, col.g, col.b], i * 3);
    });
    group.add(mesh);
  }
  return group;
}
