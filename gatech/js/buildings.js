// Every building on one mesh, drawn by the clock: each vertex knows the
// years its building stood (aLife), so moving the date only changes a
// uniform. A building rises through the year before its completion (bare
// frame and floor slabs, then the finished facade), glows briefly when new,
// and sinks away in the months before it is demolished.
//
// Facades are drawn in the shader on plain extruded footprints, by style:
// windows by storey and bay fitted to each wall, trim, plinth and parapet,
// brick texture close up, glass that reflects the sky; flat roofs (gravel,
// membrane, green or solar), and hipped, gabled or pyramid roofs.
import * as THREE from 'three';
import { TEX } from '../../shared/engine/materials.js';

export const LOOKS = ['oldbrick', 'brick', 'buff', 'concrete', 'modern', 'glass', 'house', 'deck', 'shed'];
const KIND = { wall: 0, flat: 1, pitched: 2, under: 3, green: 4, solar: 5 };

// ------------------------------------------------------------ geometry --
class Buf {
  constructor() { this.pos = []; this.nrm = []; this.wall = []; this.life = []; this.look = []; }
  get count() { return this.pos.length / 3; }
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

// a triangle facing `out` (or up when out is null)
function tri(B, a, b, c, wa, wb, wc, life, look, out) {
  let n = norm(cross(sub(b, a), sub(c, a)));
  if (out ? n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 : n[1] < 0) { [b, c] = [c, b]; [wb, wc] = [wc, wb]; n = n.map((x) => -x); }
  for (const [p, w] of [[a, wa], [b, wb], [c, wc]]) {
    B.pos.push(p[0], p[1], p[2]); B.nrm.push(n[0], n[1], n[2]);
    B.wall.push(w[0], w[1], w[2], w[3]); B.life.push(...life); B.look.push(...look);
  }
}

function ringOrientation(r) { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return Math.sign(a) || 1; }

// walls round one ring, in runs of edges that turn gently (so curved walls
// get windows along their whole length)
function walls(B, ring, hole, y0, y1, base, life, look) {
  const n = ring.length;
  const o = ringOrientation(ring) * (hole ? -1 : 1);
  // break the ring where it turns sharply
  const turn = (i) => {
    const a = ring[(i - 1 + n) % n], b = ring[i], c = ring[(i + 1) % n];
    const d1 = Math.atan2(b[1] - a[1], b[0] - a[0]), d2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
    return Math.abs(Math.atan2(Math.sin(d2 - d1), Math.cos(d2 - d1)));
  };
  let start = 0;
  for (let i = 0; i < n; i++) if (turn(i) > 0.5) { start = i; break; }
  const runs = [];
  let cur = null;
  for (let k = 0; k < n; k++) {
    const i = (start + k) % n;
    if (!cur || turn(i) > 0.5) { cur = []; runs.push(cur); }
    cur.push(i);
  }
  for (const run of runs) {
    let len = 0;
    const segs = run.map((i) => { const a = ring[i], b = ring[(i + 1) % n]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const s = { a, b, u0: len, u1: len + l }; len += l; return s; });
    for (const s of segs) {
      if (s.u1 - s.u0 < 0.05) continue;
      const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1];
      const out = [dz * o, 0, -dx * o];
      const A0 = [s.a[0], y0, s.a[1]], B0 = [s.b[0], y0, s.b[1]], B1 = [s.b[0], y1, s.b[1]], A1 = [s.a[0], y1, s.a[1]];
      const w = (u, y) => [u, y - base, len, KIND.wall];
      tri(B, A0, B0, B1, w(s.u0, y0), w(s.u1, y0), w(s.u1, y1), life, look, out);
      tri(B, A0, B1, A1, w(s.u0, y0), w(s.u1, y1), w(s.u0, y1), life, look, out);
    }
  }
}

function flatCap(B, poly, y, kind, life, look, down = false) {
  const contour = poly[0].map(([x, z]) => new THREE.Vector2(x, z));
  const holes = poly.slice(1).map((h) => h.map(([x, z]) => new THREE.Vector2(x, z)));
  let idx;
  try { idx = THREE.ShapeUtils.triangulateShape(contour, holes); } catch (e) { return; }
  const pts = [...contour, ...holes.flat()];
  const out = down ? [0, -1, 0] : [0, 1, 0];
  for (const [a, b, c] of idx) {
    const P = (i) => [pts[i].x, y, pts[i].y];
    const W = (i) => [pts[i].x, pts[i].y, 0, kind];
    tri(B, P(a), P(b), P(c), W(a), W(b), W(c), life, look, out);
  }
}

// minimum-area rectangle round a ring: centre, unit long axis, half sizes
export function obb(ring) {
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.5) continue;
    const ex = (b[0] - a[0]) / l, ez = (b[1] - a[1]) / l;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, z] of ring) { const u = x * ex + z * ez, v = -x * ez + z * ex; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const area = (u1 - u0) * (v1 - v0);
    if (!best || area < best.area) best = { area, ex, ez, u: (u0 + u1) / 2, v: (v0 + v1) / 2, hu: (u1 - u0) / 2, hv: (v1 - v0) / 2 };
  }
  let { ex, ez, hu, hv } = best;
  // the centre, from the axes it was measured on
  const cx = best.u * best.ex - best.v * best.ez, cz = best.u * best.ez + best.v * best.ex;
  // the long axis first
  if (hv > hu) { [hu, hv] = [hv, hu]; [ex, ez] = [-ez, ex]; }
  return { cx, cz, ex, ez, L: hu, W: hv };
}

// a pitched roof over a ring: every eave edge rises to the ridge
function pitchedRoof(B, ring, y, kind, base, life, look, rise, style) {
  const O = obb(ring);
  const { cx, cz, ex, ez, L, W } = O;
  let r0, r1;
  if (kind === 'pyramid') r0 = r1 = 0;
  else if (kind === 'gable') { r0 = -L; r1 = L; }
  else { r0 = -Math.max(0, L - W); r1 = -r0; }
  const top = y + rise;
  const ridge = (p) => { const t = Math.max(r0, Math.min(r1, (p[0] - cx) * ex + (p[1] - cz) * ez)); return [cx + ex * t, top, cz + ez * t]; };
  const C = [cx, y + rise * 0.3, cz];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const A = [a[0], y, a[1]], Bp = [b[0], y, b[1]], Ra = ridge(a), Rb = ridge(b);
    const faces = [[A, Bp, Rb]];
    if (Math.hypot(Ra[0] - Rb[0], Ra[2] - Rb[2]) > 0.05) faces.push([A, Rb, Ra]);
    for (const [p, q, r] of faces) {
      const m = [(p[0] + q[0] + r[0]) / 3, (p[1] + q[1] + r[1]) / 3, (p[2] + q[2] + r[2]) / 3];
      const n = norm(cross(sub(q, p), sub(r, p)));
      const steepWall = Math.abs(n[1]) < 0.3;
      const out = sub(m, C);
      // gable ends are wall; slopes are roof
      const w = (P) => steepWall ? [(P[0] - a[0]) * (b[0] - a[0]) / Math.max(0.01, Math.hypot(b[0] - a[0], b[1] - a[1])) + (P[2] - a[1]) * (b[1] - a[1]) / Math.max(0.01, Math.hypot(b[0] - a[0], b[1] - a[1])), P[1] - base, Math.hypot(b[0] - a[0], b[1] - a[1]), KIND.wall]
        : [P[0], P[2], P[1] - y, KIND.pitched];
      tri(B, p, q, r, w(p), w(q), w(r), life, look, out);
    }
  }
}

// one building record into the buffers
function addRecord(B, r, idx) {
  const life = [r.built, r.gone, r.base, r.base + r.h];
  const seed = ((Math.sin(idx * 12.9898 + r.cx * 0.0137) * 43758.5453) % 1 + 1) % 1;
  const look = [LOOKS.indexOf(r.look), seed, r.storey, idx];
  const y0 = r.minH > 0 ? r.base + r.minH : r.base - 2.5;
  const y1 = r.base + r.h;
  const holes = r.polys.some((p) => p.length > 1);
  for (const poly of r.polys) {
    poly.forEach((ring, k) => walls(B, ring, k > 0, y0, y1, r.base, life, look));
    if (r.minH > 0) flatCap(B, poly, y0, KIND.under, life, look, true);
    const pitched = ['hip', 'gable', 'pyramid'].includes(r.roof) && !holes && poly[0].length <= 60;
    if (pitched) {
      const O = obb(poly[0]);
      let rise = r.roof === 'pyramid' ? (r.tower ? 9 : Math.min(O.W * 1.1, 9)) : Math.min(O.W * (r.look === 'house' ? 0.62 : 0.5), r.look === 'house' ? 4.2 : r.num === '35' ? 4.5 : 6);
      flatCap(B, poly, y1, KIND.flat, life, look);           // the ceiling, in case the roof leaves gaps
      pitchedRoof(B, poly[0], y1 + 0.02, r.roof, r.base, [life[0], life[1], life[2], y1 + rise], look, rise, r.look);
    } else {
      flatCap(B, poly, y1, r.roof === 'green' ? KIND.green : r.roof === 'solar' ? KIND.solar : KIND.flat, life, look);
    }
  }
  // the Shop's tower, the twin of the Academic Building's (1888–1892)
  if (r.spire) {
    const O = obb(r.polys[0][0]);
    const sx = O.cx + O.ex * (O.L - 4), sz = O.cz + O.ez * (O.L - 4);
    const ring = [[-3.6, -3.6], [3.6, -3.6], [3.6, 3.6], [-3.6, 3.6]].map(([u, v]) => [sx + u * O.ex - v * O.ez, sz + u * O.ez + v * O.ex]);
    const top = r.base + 25;
    walls(B, ring, false, r.base - 1, top, r.base, life, look);
    pitchedRoof(B, ring, top, 'pyramid', r.base, [life[0], life[1], life[2], top + 8], look, 8, r.look);
  }
  // Neely's reactor hall
  if (r.reactor) {
    const n = 28, R = 9.5, ring = [];
    for (let i = 0; i < n; i++) ring.push([r.cx + 14 + R * Math.cos((i / n) * 6.283), r.cz - 4 + R * Math.sin((i / n) * 6.283)]);
    const top = r.base + 19;
    walls(B, ring, false, r.base - 1, top, r.base, life, look);
    flatCap(B, [ring], top, KIND.flat, life, look);
  }
}

export function buildBuildings(records) {
  const B = new Buf();
  const ranges = [];
  records.forEach((r, i) => {
    if (r.hidden) return;
    const s = B.count;
    addRecord(B, r, i);
    ranges.push({ start: s / 3, end: B.count / 3, rec: i });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(B.nrm, 3));
  g.setAttribute('aWall', new THREE.Float32BufferAttribute(B.wall, 4));
  g.setAttribute('aLife', new THREE.Float32BufferAttribute(B.life, 4));
  g.setAttribute('aLook', new THREE.Float32BufferAttribute(B.look, 4));
  g.computeBoundingSphere();
  const mat = buildingMaterial();
  const mesh = new THREE.Mesh(g, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.customDepthMaterial = depthMaterial();
  mesh.frustumCulled = false;
  mesh.name = 'buildings';
  // triangle -> record, for picking
  const triRec = new Int32Array(B.count / 3);
  for (const rg of ranges) triRec.fill(rg.rec, rg.start, rg.end);
  return { mesh, triRec };
}

// ------------------------------------------------------------ material --
export const BUILD = { uYear: { value: 2026 }, uSel: { value: -1 }, uDim: { value: 0 } };

const GROW = /* glsl */`
  float gk = clamp((uYear - (aLife.x - 0.85)) / 0.85, 0.0, 1.0);
  gk = min(gk, clamp((aLife.y - uYear) / 0.3, 0.0, 1.0));
  vK = gk;
  if (gk <= 0.0) transformed.y = aLife.z - 60.0;
  else transformed.y = aLife.z + (transformed.y - aLife.z) * gk;
`;

function depthMaterial() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uYear = BUILD.uYear;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aLife; uniform float uYear; varying float vK;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + GROW);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vK;')
      .replace('void main() {', 'void main() {\n if (vK <= 0.0) discard;');
  };
  m.customProgramCacheKey = () => 'gt-bld-depth';
  return m;
}

const FRAG = /* glsl */`
  vec3 S2L(vec3 c) { return pow(c, vec3(2.2)); }
  float h11(float n) { return fract(sin(n) * 43758.5453); }
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  // window mask on a wall: x metres along (len long), y metres up, storey st;
  // bay width, window share of the bay, sill and head as shares of the storey
  float winMask(float x, float len, float y, float H, float st, float bay, float ww, float s0, float s1, out vec2 cell, out float fade) {
    float nb = max(1.0, floor(len / bay + 0.5));
    float u = x / len * nb;
    float bx = fract(u) - 0.5;
    float fl = floor(y / st), fy = fract(y / st);
    cell = vec2(floor(u), fl);
    fade = smoothstep(0.3, 0.75, max(fwidth(u), fwidth(y / st)));
    float m = step(abs(bx), ww * 0.5) * step(s0, fy) * step(fy, s1);
    m *= step(0.7, y) * step(y, H - 0.9) * step(1.6, len);
    m *= step(0.45, x) * step(x, len - 0.45);
    return mix(m, ww * (s1 - s0) * step(1.6, len) * step(0.7, y) * step(y, H - 0.9), fade);
  }
`;

function buildingMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0.0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, BUILD, { tBrick: { value: TEX.brick }, uNoise: { value: TEX.noise } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aWall; attribute vec4 aLife; attribute vec4 aLook;
        uniform float uYear;
        varying vec4 vWall; varying vec4 vLook; varying float vK; varying float vNew; varying float vH; varying vec3 vWP;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${GROW}
        vWall = aWall; vLook = aLook; vH = aLife.w - aLife.z;
        vNew = (1.0 - clamp((uYear - aLife.x) / 1.0, 0.0, 1.0)) * step(0.999, gk);`)
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D tBrick, uNoise; uniform float uSel, uYear, uDim;
        varying vec4 vWall; varying vec4 vLook; varying float vK; varying float vNew; varying float vH; varying vec3 vWP;
        float gGlass = 0.0; float gRough = 0.86; vec3 gEmis = vec3(0.0);
        ${FRAG}`)
      .replace('void main() {', 'void main() {\n  if (vK <= 0.0) discard;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          int st = int(vLook.x + 0.5);
          float seed = vLook.y, storey = vLook.z;
          float kind = vWall.w;
          float x = vWall.x, y = vWall.y, len = vWall.z;
          float H = vH;
          vec3 col = vec3(0.7);
          vec3 wallC, trimC, glassC = S2L(vec3(0.16, 0.2, 0.23));
          float bay = 3.0, ww = 0.42, s0 = 0.28, s1 = 0.82, brickTex = 0.0, ribbon = 0.0, mull = 0.0;
          if (st == 0) { wallC = S2L(mix(vec3(0.50, 0.22, 0.15), vec3(0.60, 0.30, 0.20), seed)); trimC = S2L(vec3(0.86, 0.83, 0.76)); bay = 3.1; ww = 0.4; s0 = 0.22; s1 = 0.8; brickTex = 1.0; }
          else if (st == 1) { wallC = S2L(mix(vec3(0.58, 0.29, 0.19), vec3(0.68, 0.39, 0.27), seed)); trimC = S2L(vec3(0.84, 0.81, 0.74)); bay = 3.0; ww = 0.46; s0 = 0.27; s1 = 0.8; brickTex = 1.0; }
          else if (st == 2) { wallC = S2L(mix(vec3(0.72, 0.6, 0.45), vec3(0.8, 0.69, 0.54), seed)); trimC = S2L(vec3(0.82, 0.8, 0.76)); bay = 1.6; ww = 0.9; s0 = 0.36; s1 = 0.82; ribbon = 1.0; brickTex = 0.7; }
          else if (st == 3) { wallC = S2L(mix(vec3(0.64, 0.63, 0.6), vec3(0.75, 0.73, 0.69), seed)); trimC = wallC * 1.1; bay = 1.7; ww = 0.62; s0 = 0.3; s1 = 0.86; }
          else if (st == 4) { wallC = S2L(seed < 0.45 ? mix(vec3(0.55, 0.32, 0.24), vec3(0.62, 0.38, 0.28), seed * 2.0) : mix(vec3(0.78, 0.77, 0.74), vec3(0.86, 0.85, 0.82), seed)); trimC = S2L(vec3(0.55, 0.57, 0.6)); bay = 2.4; ww = 0.7; s0 = 0.16; s1 = 0.9; brickTex = step(seed, 0.45); }
          else if (st == 5) { wallC = S2L(vec3(0.58, 0.6, 0.62)); trimC = S2L(vec3(0.62, 0.64, 0.66)); glassC = S2L(mix(vec3(0.17, 0.26, 0.31), vec3(0.26, 0.33, 0.37), seed)); bay = 1.5; ww = 0.9; s0 = 0.14; s1 = 0.97; mull = 1.0; }
          else if (st == 6) {
            float k = floor(seed * 6.0);
            vec3 c = k < 1.0 ? vec3(0.9, 0.89, 0.85) : k < 2.0 ? vec3(0.83, 0.78, 0.68) : k < 3.0 ? vec3(0.68, 0.7, 0.7) : k < 4.0 ? vec3(0.6, 0.32, 0.23) : k < 5.0 ? vec3(0.88, 0.84, 0.7) : vec3(0.74, 0.8, 0.82);
            wallC = S2L(c); trimC = S2L(vec3(0.93, 0.92, 0.9)); bay = 3.6; ww = 0.32; s0 = 0.3; s1 = 0.78; brickTex = step(3.0, k) * step(k, 3.5);
          }
          else if (st == 7) { wallC = S2L(vec3(0.68, 0.67, 0.64)); trimC = wallC; bay = 8.5; ww = 0.93; s0 = 0.3; s1 = 0.9; glassC = S2L(vec3(0.06, 0.06, 0.07)); }
          else { wallC = S2L(mix(vec3(0.7, 0.69, 0.66), vec3(0.62, 0.58, 0.52), seed)); trimC = wallC * 0.9; bay = 6.0; ww = 0.25; s0 = 0.55; s1 = 0.8; }

          if (kind < 0.5) {
            // ------------------------------------------------ walls
            vec2 cell; float fade;
            float w = winMask(x, len, y, H, storey, bay, ww, s0, s1, cell, fade);
            if (ribbon > 0.5) {
              float mu = fract(x / 1.6);
              w *= mix(1.0 - step(0.94, mu) * 0.8, 1.0, fade);
            }
            if (mull > 0.5) {
              float mu = fract(x / bay), fy = fract(y / storey);
              float frame = max(step(0.95, mu), step(fy, 0.14) * 1.0);
              w = mix(w * (1.0 - frame), w, fade);
            }
            // brick close up
            float bt = 1.0;
            if (brickTex > 0.0) {
              vec3 b = texture2D(tBrick, vec2(x, y) / 1.8).rgb;
              float l = dot(b, vec3(0.33));
              float f2 = 1.0 - smoothstep(0.02, 0.12, fwidth(x));
              bt = mix(1.0, mix(0.78, 1.2, l * 1.4), f2 * brickTex);
            }
            vec4 nz = texture2D(uNoise, vec2(x * 0.03 + seed * 7.0, y * 0.05));
            vec3 wc = wallC * bt * mix(0.9, 1.08, nz.r);
            // plinth, parapet, string courses on the old buildings
            float plinth = step(y, 0.6);
            float para = step(H - 0.75, y);
            float course = st == 0 ? step(fract(y / storey), 0.06) * step(0.6, y) : 0.0;
            col = mix(wc, trimC, max(para, course) * 0.85);
            col = mix(col, wc * 0.72, plinth);
            // window: glass, with a little variety from blinds and lights
            float var = h21(cell + seed * 31.0);
            vec3 g = glassC * mix(0.75, 1.35, var);
            col = mix(col, g, w);
            gGlass = w * (st == 7 ? 0.0 : 1.0);
            // grime toward the ground, sun-bleaching on top
            col *= mix(0.86, 1.0, smoothstep(0.0, 6.0, y));
          } else if (kind < 1.5 || kind > 3.5) {
            // ------------------------------------------------ flat roofs
            vec4 nz = texture2D(uNoise, vWall.xy / 23.0);
            vec4 nz2 = texture2D(uNoise, vWall.xy / 4.0);
            vec3 r = (st == 3 || st == 4 || st == 5) ? mix(vec3(0.62), vec3(0.78), nz.g) : (st == 7 ? vec3(0.52, 0.51, 0.5) : mix(vec3(0.33, 0.32, 0.31), vec3(0.44, 0.43, 0.41), nz.g));
            if (kind > 3.5 && kind < 4.5) r = mix(vec3(0.17, 0.27, 0.1), vec3(0.3, 0.38, 0.16), nz2.r);
            if (kind > 4.5) {
              vec2 q = fract(vWall.xy / vec2(1.7, 1.05));
              float gap = max(step(0.95, q.x), step(0.93, q.y));
              r = mix(vec3(0.05, 0.08, 0.14), vec3(0.7), gap);
              gGlass = (1.0 - gap) * 0.7;
            }
            col = r * mix(0.9, 1.08, nz2.g);
            gRough = 0.92;
          } else if (kind < 2.5) {
            // ------------------------------------------------ pitched roofs: slate or shingles
            vec4 nz = texture2D(uNoise, vWall.xy / 9.0);
            float rows = step(0.85, fract(vWall.z / 0.32));
            vec3 r = st == 6 ? mix(vec3(0.2, 0.19, 0.18), vec3(0.34, 0.25, 0.2), seed) : mix(vec3(0.2, 0.21, 0.23), vec3(0.27, 0.28, 0.3), nz.r);
            r *= 1.0 - rows * 0.25 * (1.0 - smoothstep(0.05, 0.2, fwidth(vWall.z / 0.32)));
            col = r * mix(0.85, 1.1, nz.g);
            gRough = 0.7;
          } else {
            col = vec3(0.12);
          }
          // under construction: the bare frame and floor slabs
          if (vK < 0.999) {
            float slab = step(fract(y / storey), 0.14);
            vec3 frame = mix(vec3(0.32, 0.31, 0.3), vec3(0.62, 0.6, 0.56), slab);
            col = mix(frame, col, smoothstep(0.75, 0.98, vK));
            gGlass *= smoothstep(0.85, 1.0, vK);
            gEmis += vec3(0.9, 0.55, 0.2) * 0.25 * step(H * 0.97 - 0.6, y);
          }
          // selected, and newly finished
          if (abs(vLook.w - uSel) < 0.5) { col = mix(col, vec3(1.0, 0.85, 0.5), 0.1); gEmis += vec3(0.2, 0.13, 0.04); }
          gEmis += vec3(1.0, 0.7, 0.35) * vNew * 0.14;
          col = mix(col, vec3(dot(col, vec3(0.33))), uDim);
          diffuseColor.rgb = col;
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(gRough, 0.06, gGlass);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(0.0, 0.5, gGlass);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += gEmis;`);
  };
  m.customProgramCacheKey = () => 'gt-buildings-1';
  return m;
}
