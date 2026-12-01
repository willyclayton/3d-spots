// Every building on one mesh, drawn by the clock: each vertex knows its
// building (aRec), whose years, base, style and colours are in a small
// texture, so moving the date only changes a uniform. A building goes up
// floor by floor through the year before its completion (bare frame and
// floor slabs, then the finished facade), glows briefly when new, and comes
// down floor by floor in the months before it is demolished.
//
// Memory: the mesh has ~4 million vertices, so a vertex carries only what
// differs within a building (position, wall coordinates, ground, the top of
// its part, a style override): 11 floats, built in typed arrays. (With 27
// floats per vertex in plain arrays the build took ~1 GB and phones crashed.)
//
// Facades are drawn in the shader on plain extruded footprints, by style:
// windows by storey and bay fitted to each wall, trim, plinth and parapet,
// brick texture close up, glass that reflects the sky; flat roofs (gravel,
// membrane, green or solar), and hipped, gabled or pyramid roofs.
import * as THREE from 'three';
import { TEX } from '../../shared/engine/materials.js';

export const LOOKS = ['oldbrick', 'brick', 'buff', 'concrete', 'modern', 'glass', 'house', 'deck', 'shed', 'mech', 'brickglass', 'granite', 'brick30s', 'chimney'];
const KIND = { wall: 0, door: 0.25, flat: 1, pitched: 2, under: 3, green: 4, solar: 5 };

// ------------------------------------------------------------ geometry --
class Buf {
  // ground(x, z): the ground under each vertex, for the facade (plinth, doors, lower floors)
  constructor(ground = null) {
    this.cap = 1 << 18; this.n = 0;
    this.pos = new Float32Array(this.cap * 3); this.wall = new Float32Array(this.cap * 4);
    this.gnd = new Float32Array(this.cap); this.misc = new Float32Array(this.cap * 2);
    this.ground = ground; this.look = null;
  }
  grow() {
    const c = this.cap * 2, g = (a, k) => { const b = new Float32Array(c * k); b.set(a); return b; };
    this.pos = g(this.pos, 3); this.wall = g(this.wall, 4); this.gnd = g(this.gnd, 1); this.misc = g(this.misc, 2); this.cap = c;
  }
  get count() { return this.n; }
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

// a triangle facing `out` (or up when out is null)
function tri(B, a, b, c, wa, wb, wc, life, look, out) {
  let n = norm(cross(sub(b, a), sub(c, a)));
  if (out ? n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 : n[1] < 0) { [b, c] = [c, b]; [wb, wc] = [wc, wb]; n = n.map((x) => -x); }
  // (the style is the building's, except for its rooftop plant)
  const over = look === B.look ? -1 : look[0];
  for (const [p, w] of [[a, wa], [b, wb], [c, wc]]) {
    if (B.n >= B.cap) B.grow();
    const i = B.n++;
    B.pos[i * 3] = p[0]; B.pos[i * 3 + 1] = p[1]; B.pos[i * 3 + 2] = p[2];
    B.gnd[i] = B.ground && w[3] < 0.5 ? B.ground(p[0], p[2]) : -1e4;
    B.wall[i * 4] = w[0]; B.wall[i * 4 + 1] = w[1]; B.wall[i * 4 + 2] = w[2]; B.wall[i * 4 + 3] = w[3];
    B.misc[i * 2] = life[3]; B.misc[i * 2 + 1] = over;
  }
}

// a ring pushed outward by d metres (mitred, limited at sharp corners)
function offsetRing(ring, d) {
  const n = ring.length, o = ringOrientation(ring);
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = ring[(i - 1 + n) % n], b = ring[i], c = ring[(i + 1) % n];
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, l2 = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
    const n1 = [((b[1] - a[1]) / l1) * o, (-(b[0] - a[0]) / l1) * o], n2 = [((c[1] - b[1]) / l2) * o, (-(c[0] - b[0]) / l2) * o];
    let mx = n1[0] + n2[0], mz = n1[1] + n2[1];
    const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const k = 1 / Math.max(0.5, mx * n1[0] + mz * n1[1]);
    out.push([b[0] + mx * d * k, b[1] + mz * d * k]);
  }
  return out;
}

// a band between two rings at the same height (soffits, cornice tops): fan of quads
function bandFlat(B, inner, outer, y, kind, life, look, wallV) {
  const n = inner.length, up = kind === KIND.under ? [0, -1, 0] : [0, 1, 0];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const A = [inner[i][0], y, inner[i][1]], Bq = [inner[j][0], y, inner[j][1]], C = [outer[j][0], y, outer[j][1]], D = [outer[i][0], y, outer[i][1]];
    const w = (P) => [P[0], wallV ?? P[2], 1, kind];
    tri(B, A, Bq, C, w(A), w(Bq), w(C), life, look, up);
    tri(B, A, C, D, w(A), w(C), w(D), life, look, up);
  }
}

function inRingB(r, x, z) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i], [xj, zj] = r[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

function ringOrientation(r) { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return Math.sign(a) || 1; }

// walls round one ring, in runs of edges that turn gently (so curved walls
// get windows along their whole length)
function walls(B, ring, hole, y0, y1, base, life, look, door = false) {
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
  // the longest run of an outer wall has the entrance
  let longest = -1, best = 0;
  if (!hole && door) runs.forEach((run, ri) => { let L = 0; for (const i of run) { const a = ring[i], b = ring[(i + 1) % n]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); } if (L > best) { best = L; longest = ri; } });
  runs.forEach((run, ri) => {
    const kindW = ri === longest ? KIND.door : KIND.wall;
    let len = 0;
    const segs = run.map((i) => { const a = ring[i], b = ring[(i + 1) % n]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const s = { a, b, u0: len, u1: len + l }; len += l; return s; });
    for (const s of segs) {
      if (s.u1 - s.u0 < 0.05) continue;
      const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1];
      const out = [dz * o, 0, -dx * o];
      const w = (u, y) => [u, y - base, len, kindW];
      const pieces = B.ground ? Math.max(1, Math.ceil((s.u1 - s.u0) / 8)) : 1;
      for (let k = 0; k < pieces; k++) {
        const t0 = k / pieces, t1 = (k + 1) / pieces;
        const a = [s.a[0] + dx * t0, s.a[1] + dz * t0], b = [s.a[0] + dx * t1, s.a[1] + dz * t1];
        const u0 = s.u0 + (s.u1 - s.u0) * t0, u1 = s.u0 + (s.u1 - s.u0) * t1;
        const A0 = [a[0], y0, a[1]], B0 = [b[0], y0, b[1]], B1 = [b[0], y1, b[1]], A1 = [a[0], y1, a[1]];
        tri(B, A0, B0, B1, w(u0, y0), w(u1, y0), w(u1, y1), life, look, out);
        tri(B, A0, B1, A1, w(u0, y0), w(u1, y1), w(u0, y1), life, look, out);
      }
    }
  });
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

// a dome over a ring: rings drawn in toward the centre, rising on a quarter circle
function domeRoof(B, ring, y, rise, life, look) {
  const [cx, cz] = ring.reduce((a, p) => [a[0] + p[0] / ring.length, a[1] + p[1] / ring.length], [0, 0]);
  const N = 7;
  const at = (p, k) => { const t = (k / N) * Math.PI / 2, s = Math.cos(t); return [cx + (p[0] - cx) * s, y + rise * Math.sin(t), cz + (p[1] - cz) * s]; };
  const w = (P) => [P[0], P[2], P[1] - y, KIND.pitched];
  for (let k = 0; k < N; k++) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const A0 = at(a, k), B0 = at(b, k), A1 = at(a, k + 1), B1 = at(b, k + 1);
      const mid = [(A0[0] + B0[0]) / 2 - cx, 0.3, (A0[2] + B0[2]) / 2 - cz];
      tri(B, A0, B0, B1, w(A0), w(B0), w(B1), life, look, mid);
      if (k < N - 1) tri(B, A0, B1, A1, w(A0), w(B1), w(A1), life, look, mid);
    }
  }
}

// one building record into the buffers
function addRecord(B, r, idx, look) {
  const life = [r.undated ? -r.built : r.built, r.gone, r.base, r.base + r.h];
  const seed = look[1], selIdx = look[3];
  B.look = look;
  // walls down to below the lowest ground under them
  const y0 = r.minH > 0 ? r.base + r.minH : Math.min(r.base, r.low ?? r.base) - 1.5;
  const y1 = r.base + r.h;
  const holes = r.polys.some((p) => p.length > 1);
  for (const poly of r.polys) {
    const domeRise = r.roof === 'dome' && !holes ? (() => { const O = obb(poly[0]); return Math.min(Math.max(O.L, O.W) * 0.55, r.h * 0.5); })() : 0;
    poly.forEach((ring, k) => walls(B, ring, k > 0, y0, y1 - domeRise, r.base, life, look, k === 0 && !r.minH && r.look !== 'deck' && r.look !== 'mech' && r.area > 40));
    if (r.minH > 0 && !r.zone) flatCap(B, poly, y0, KIND.under, life, look, true);
    if (domeRise) {
      // the walls stop where the dome springs; the record's height is the top of the dome
      const lifeD = [life[0], life[1], life[2], y1];
      domeRoof(B, poly[0], y1 - domeRise, domeRise, lifeD, look);
      continue;
    }
    const pitched = ['hip', 'gable', 'pyramid'].includes(r.roof) && !holes && poly[0].length <= 60;
    const corniced = ['oldbrick', 'brick', 'buff', 'brickglass', 'concrete', 'brick30s'].includes(r.look) && r.area > 80 && !holes && poly[0].length <= 80;
    if (pitched) {
      const O = obb(poly[0]);
      // the rise measured by lidar, else a usual pitch for the span
      let rise = r.rise ? Math.min(r.rise, O.W * 2.2) : r.roof === 'pyramid' ? (r.tower ? 9 : Math.min(O.W * 1.1, 9)) : Math.min(O.W * (r.look === 'house' ? 0.62 : 0.5), r.look === 'house' ? 4.2 : r.num === '35' ? 4.5 : 6);
      flatCap(B, poly, y1, KIND.flat, life, look);           // the ceiling, in case the roof leaves gaps
      // the roof overhangs the walls (eaves), with a soffit under it
      const eave = r.tower ? 0.35 : r.look === 'house' ? 0.45 : 0.6;
      const ringE = offsetRing(poly[0], eave);
      bandFlat(B, poly[0], ringE, y1 - 0.02, KIND.under, life, look);
      pitchedRoof(B, ringE, y1 + 0.02, r.roof, r.base, [life[0], life[1], life[2], y1 + rise], look, rise, r.look);
    } else {
      flatCap(B, poly, y1, r.roof === 'green' ? KIND.green : r.roof === 'solar' ? KIND.solar : KIND.flat, life, look);
      // a projecting cornice at the roof line: a lit face, a shadowed underside
      if (corniced) {
        const proj = r.look === 'oldbrick' ? 0.42 : r.look === 'concrete' ? 0.5 : 0.3;
        const ringC = offsetRing(poly[0], proj);
        const c0 = y1 - (r.look === 'oldbrick' ? 0.55 : 0.35), c1 = y1 + 0.12;
        const lifeC = [life[0], life[1], life[2], y1];
        for (let i = 0; i < ringC.length; i++) {
          const a = ringC[i], b = ringC[(i + 1) % ringC.length];
          const A0 = [a[0], c0, a[1]], B0 = [b[0], c0, b[1]], B1 = [b[0], c1, b[1]], A1 = [a[0], c1, a[1]];
          const out = [(b[1] - a[1]) * ringOrientation(poly[0]), 0, -(b[0] - a[0]) * ringOrientation(poly[0])];
          const w = () => [0, r.h, 1, KIND.wall];
          tri(B, A0, B0, B1, w(), w(), w(), lifeC, look, out);
          tri(B, A0, B1, A1, w(), w(), w(), lifeC, look, out);
        }
        bandFlat(B, poly[0], ringC, c0, KIND.under, lifeC, look);
        bandFlat(B, poly[0], ringC, c1, KIND.wall, lifeC, look, r.h);
      }
      // a parapet round the roof: the outer wall carried up, faced inside too
      if (r.look !== 'house' && r.area > 60) {
        const para = r.look === 'deck' ? 1.1 : 0.9;
        const lifeP = [life[0], life[1], life[2], y1 + para];
        poly.forEach((ring, k) => { walls(B, ring, k > 0, y1, y1 + para, r.base, lifeP, look); walls(B, ring, k === 0, y1, y1 + para, r.base, lifeP, look); });
      }
    }
  }
  // rooftop plant measured by lidar: air handlers, stair and lift overruns, where they stand
  if (r.plant) {
    const lookM = [LOOKS.indexOf('mech'), seed, 3, selIdx];
    for (const p of r.plant) {
      const lookP = p.look ? [LOOKS.indexOf(p.look), seed, 3, selIdx] : lookM;
      const c = Math.cos(p.a), s = Math.sin(p.a);
      const box = [[-p.w / 2, -p.d / 2], [p.w / 2, -p.d / 2], [p.w / 2, p.d / 2], [-p.w / 2, p.d / 2]].map(([u, v]) => [p.x + u * c - v * s, p.z + u * s + v * c]);
      const top = r.base + Math.min(p.top, r.h + 8), bot = Math.min(y1, top) - 0.3;
      if (top - bot < 0.5) continue;
      const lifeM = [life[0], life[1], life[2], top];
      walls(B, box, false, bot, top, bot, lifeM, lookP);
      flatCap(B, [box], top, KIND.flat, lifeM, lookP);
    }
  }
  // rooftop plant on the bigger flat roofs: air handlers, a stair or lift overrun
  const flatRoof = !['hip', 'gable', 'pyramid'].includes(r.roof) && r.look !== 'house' && r.look !== 'deck' && r.roof !== 'green' && r.roof !== 'solar';
  if (flatRoof && r.area > 300 && !r.partOf && !r.lidar && !r.period) {
    const ring = r.polys[0][0], O = obb(ring);
    let rs = Math.abs(Math.sin(idx * 78.233) * 43758.5453) % 1;
    const rnd = () => (rs = (rs * 9301 + 0.49297) % 1);
    let n = Math.min(6, 1 + Math.floor(r.area / 700));
    const lookM = [LOOKS.indexOf('mech'), seed, 3, idx];
    for (let k = 0; k < n * 3 && k < 18; k++) {
      const w = 2.5 + rnd() * (k === 0 ? 6 : 3.5), d = 2 + rnd() * 3, h = k === 0 && r.levels >= 4 ? 3.2 : 1.4 + rnd() * 1.4;
      const u = (rnd() * 2 - 1) * Math.max(0, O.L - w / 2 - 2.5), v = (rnd() * 2 - 1) * Math.max(0, O.W - d / 2 - 2.5);
      const cx = O.cx + O.ex * u - O.ez * v, cz = O.cz + O.ez * u + O.ex * v;
      const box = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => [cx + a * O.ex - b * O.ez, cz + a * O.ez + b * O.ex]);
      if (!box.every(([x, z]) => inRingB(ring, x, z))) continue;
      const lifeM = [life[0], life[1], life[2], y1 + h];
      walls(B, box, false, y1, y1 + h, y1, lifeM, lookM);
      flatCap(B, [box], y1 + h, KIND.flat, lifeM, lookM);
      if (--n <= 0) break;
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

export function buildBuildings(records, terrain = null) {
  const B = new Buf(terrain ? (x, z) => terrain.heightAt(x, z) : null);
  const ranges = [];
  const idxOf = new Map(records.map((r, i) => [r.id, i]));
  // each building's whole height (its parts included), for going up floor by floor together
  const total = new Float32Array(records.length);
  records.forEach((r, i) => {
    const hi = r.partOf ? idxOf.get(r.partOf) ?? i : i;
    total[hi] = Math.max(total[hi], r.h + (r.rise || 0), (r.minH || 0) + 0.5);
  });
  // per building: [built, gone, base, whole height] [style, seed, storey, highlight index] [roof colour] [wall colour]
  const W = 1024, rows = Math.ceil((records.length * 4) / W);
  const data = new Float32Array(W * rows * 4);
  records.forEach((r, i) => {
    const hi = r.partOf ? idxOf.get(r.partOf) ?? i : i;
    // a building's parts share its colouring (seed) and its highlight when selected
    const seed = ((Math.sin(hi * 12.9898 + records[hi].cx * 0.0137) * 43758.5453) % 1 + 1) % 1;
    const look = [LOOKS.indexOf(r.look), seed, r.storey, hi];
    const o = i * 16;
    data.set([r.undated ? -r.built : r.built, r.gone, r.base, total[hi] || r.h], o);
    data.set(look, o + 4);
    // the roof's colour on the county's latest aerial photograph, where measured
    const rc = r.roof === 'dome' && r.domeC ? r.domeC : r.roofC;
    // (alpha: 1 = a measured roof colour, + 2 = Georgia Tech's, for the GT switch)
    const gtF = records[hi]?.campus && !records[hi]?.sanborn ? 2 : 0;
    data.set(rc ? [rc[0], rc[1], rc[2], 1 + gtF] : [0, 0, 0, gtF], o + 8);
    // the facade's material where a source describes it (w = 1), or the tint of its glass (w = 2)
    if (r.wallC) data.set([...r.wallC, 1], o + 12); else if (r.glassC) data.set([...r.glassC, 2], o + 12);
    if (r.hidden) return;
    const s = B.count;
    addRecord(B, r, i, look);
    ranges.push({ start: s, end: B.count, rec: i });
  });
  const n = B.count;
  const recA = new Float32Array(n);
  for (const rg of ranges) recA.fill(rg.rec, rg.start, rg.end);
  const g = new THREE.BufferGeometry();
  // (the positions stay in memory for picking: a copy of their exact size, not a view that
  // would keep the whole doubled buffer alive)
  g.setAttribute('position', new THREE.BufferAttribute(B.pos.slice(0, n * 3), 3));
  B.pos = null;
  g.setAttribute('aWall', new THREE.BufferAttribute(B.wall.subarray(0, n * 4), 4));
  g.setAttribute('aGround', new THREE.BufferAttribute(B.gnd.subarray(0, n), 1));
  g.setAttribute('aMisc', new THREE.BufferAttribute(B.misc.subarray(0, n * 2), 2));
  g.setAttribute('aRec', new THREE.BufferAttribute(recA, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1e5);
  // once on the graphics card, the browser need not keep its own copy (positions stay, for picking)
  for (const k of ['aWall', 'aGround', 'aMisc', 'aRec']) freeAfterUpload(g.attributes[k]);
  const tex = new THREE.DataTexture(data, W, rows, THREE.RGBAFormat, THREE.FloatType);
  tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.needsUpdate = true;
  REC.tRec.value = tex;
  const mat = buildingMaterial();
  const mesh = new THREE.Mesh(g, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.customDepthMaterial = depthMaterial();
  mesh.frustumCulled = false;
  mesh.name = 'buildings';
  mesh.userData.recData = data; mesh.userData.recTex = tex;
  // triangle -> record, for picking
  const triRec = new Int32Array(n / 3);
  for (const rg of ranges) triRec.fill(rg.rec, rg.start / 3, rg.end / 3);
  return { mesh, triRec };
}

// drop an attribute's array once it is uploaded (it is never read again on the CPU)
// (give its geometry a bounding sphere first: the renderer asks for one when sorting)
export function freeAfterUpload(attr, geo = null) {
  if (geo && !geo.boundingSphere) geo.computeBoundingSphere();
  if (attr) attr.onUpload(function () { this.array = null; });
}

// ------------------------------------------------------------ material --
export { REC };
// uGT: Georgia Tech's buildings marked (gold roofs, the rest greyed), 0..1
export const BUILD = { uYear: { value: 2026 }, uSel: { value: -1 }, uDim: { value: 0 }, uNight: { value: 0 }, uGT: { value: 0 }, uWeather: { value: 1 } };   // (uWeather: how much the years show on the walls and roofs, 0–1)

// the per-building texture, and reading it in a vertex shader
const REC = { tRec: { value: null }, uGrowT: { value: 0.85 } };   // (uGrowT: how long a building takes to go up, in years)
const REC_GLSL = /* glsl */`
  attribute float aRec; attribute vec2 aMisc;
  uniform highp sampler2D tRec; uniform float uGrowT;
  vec4 recT(int k) { int i = int(aRec + 0.5) * 4 + k; return texelFetch(tRec, ivec2(i % 1024, i / 1024), 0); }
`;
// L.x < 0: no confirmed date, shown from |x| at once (no construction). A building goes up
// floor by floor in the year before it is finished (vLevel: the height reached) and comes down
// floor by floor in the months before it is pulled down; out of its years it is out of sight.
const GROW = /* glsl */`
  vec4 L = recT(0), K = recT(1);
  float gb = abs(L.x), gd = L.x < 0.0 ? 0.0005 : uGrowT;
  // (an undated building is whole from its year: a step, as float precision at ~2000 is 1e-4)
  float gk = L.x < 0.0 ? step(gb - 0.01, uYear) : clamp((uYear - (gb - gd)) / gd, 0.0, 1.0);
  float gs = clamp((L.y - uYear) / 0.35, 0.0, 1.0);
  float vis = min(gk, gs);
  vK = gk;
  float total = max(1.0, L.w), nF = max(1.0, ceil(total / max(2.8, K.z)));
  vLevel = vis >= 0.999 ? 1e6 : L.z + ceil(vis * nF - 0.001) / nF * total + 0.05;
  if (vis <= 0.0) transformed.y = L.z - 60.0;
`;

function depthMaterial() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, REC, { uYear: BUILD.uYear });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uYear; varying float vK; varying float vLevel; varying float vWY;\n' + REC_GLSL)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + GROW + '\n vWY = (modelMatrix * vec4(transformed, 1.0)).y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vK; varying float vLevel; varying float vWY;')
      .replace('void main() {', 'void main() {\n if (vK <= 0.0 || vWY > vLevel) discard;');
  };
  m.customProgramCacheKey = () => 'gt-bld-depth-3';
  return m;
}

const FRAG = /* glsl */`
  vec3 S2L(vec3 c) { return pow(c, vec3(2.2)); }
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

// Facade parameters by style (index into LOOKS):
//   wall colours (two, by the building's seed), trim, glass, bay width (m),
//   window width (share of the bay), sill and head (share of the storey),
//   frame width (m), and flags: brick texture, ribbon windows, curtain wall,
//   double-hung sashes, stone sills and lintels, quoins.
const STYLE = /* glsl */`
  vec3 wallA, wallB, trimC, frameC, glassC;
  float bay, ww, s0, s1, fw, brickT, ribbon, curtain, sash, stoneSill, quoin, groundShop, band;
  void styleOf(int st) {
    glassC = vec3(0.14, 0.18, 0.21); frameC = vec3(0.9, 0.9, 0.88); fw = 0.07;
    ribbon = 0.0; curtain = 0.0; sash = 0.0; stoneSill = 0.0; quoin = 0.0; brickT = 0.0; groundShop = 0.0; band = 0.0;
    if (st == 0) { wallA = vec3(0.50, 0.22, 0.15); wallB = vec3(0.60, 0.30, 0.20); trimC = vec3(0.82, 0.80, 0.74); bay = 3.1; ww = 0.4; s0 = 0.2; s1 = 0.8; brickT = 1.0; sash = 1.0; stoneSill = 1.0; quoin = 1.0; }
    else if (st == 1) { wallA = vec3(0.56, 0.28, 0.19); wallB = vec3(0.68, 0.40, 0.28); trimC = vec3(0.84, 0.81, 0.74); bay = 3.0; ww = 0.46; s0 = 0.26; s1 = 0.8; brickT = 1.0; sash = 1.0; stoneSill = 1.0; }
    else if (st == 2) { wallA = vec3(0.70, 0.58, 0.43); wallB = vec3(0.80, 0.69, 0.54); trimC = vec3(0.82, 0.80, 0.76); frameC = vec3(0.55, 0.57, 0.58); bay = 1.6; ww = 0.92; s0 = 0.36; s1 = 0.84; ribbon = 1.0; brickT = 0.7; fw = 0.05; }
    else if (st == 3) { wallA = vec3(0.62, 0.61, 0.58); wallB = vec3(0.74, 0.72, 0.68); trimC = vec3(0.78, 0.76, 0.72); frameC = vec3(0.32, 0.33, 0.34); bay = 1.7; ww = 0.62; s0 = 0.3; s1 = 0.86; fw = 0.05; }
    else if (st == 4) { wallA = vec3(0.58, 0.34, 0.25); wallB = vec3(0.84, 0.83, 0.80); trimC = vec3(0.55, 0.57, 0.6); frameC = vec3(0.22, 0.23, 0.25); bay = 2.4; ww = 0.7; s0 = 0.16; s1 = 0.9; fw = 0.06; groundShop = 1.0; }
    else if (st == 5) { wallA = vec3(0.56, 0.58, 0.6); wallB = vec3(0.62, 0.64, 0.66); trimC = vec3(0.62, 0.64, 0.66); frameC = vec3(0.5, 0.52, 0.55); glassC = vec3(0.16, 0.24, 0.29); bay = 1.5; ww = 1.0; s0 = 0.0; s1 = 1.0; curtain = 1.0; fw = 0.05; groundShop = 1.0; }
    else if (st == 6) { wallA = vec3(0.9, 0.89, 0.85); wallB = vec3(0.6, 0.32, 0.23); trimC = vec3(0.94, 0.93, 0.9); bay = 3.6; ww = 0.3; s0 = 0.28; s1 = 0.78; sash = 1.0; fw = 0.08; }
    else if (st == 7) { wallA = vec3(0.68, 0.67, 0.64); wallB = vec3(0.72, 0.71, 0.68); trimC = wallA; glassC = vec3(0.05, 0.05, 0.06); frameC = wallA; bay = 8.5; ww = 0.94; s0 = 0.32; s1 = 0.9; fw = 0.0; }
    else if (st == 8) { wallA = vec3(0.70, 0.69, 0.66); wallB = vec3(0.60, 0.57, 0.52); trimC = wallA * 0.9; frameC = vec3(0.4); bay = 6.0; ww = 0.25; s0 = 0.55; s1 = 0.8; }
    else if (st == 9) { wallA = vec3(0.62, 0.63, 0.64); wallB = vec3(0.7, 0.71, 0.72); trimC = wallA; bay = 100.0; ww = 0.0; s0 = 0.0; s1 = 0.0; }
    // dark granite towers: narrow piers between strips of dark glass, the vertical lines of a
    // skyscraper of the 1980s–90s (Bank of America Plaza)
    else if (st == 11) { wallA = vec3(0.23, 0.15, 0.13); wallB = vec3(0.29, 0.19, 0.16); trimC = vec3(0.33, 0.22, 0.19); frameC = vec3(0.12, 0.1, 0.1); glassC = vec3(0.05, 0.06, 0.08); bay = 1.55; ww = 0.56; s0 = 0.03; s1 = 0.97; fw = 0.03; groundShop = 1.0; }
    // brick of the 1930s (Techwood Homes): metal six-over-six sashes, stone sills, a stone band at the third-floor sills
    else if (st == 12) { wallA = vec3(0.53, 0.26, 0.18); wallB = vec3(0.62, 0.33, 0.23); trimC = vec3(0.86, 0.84, 0.78); bay = 2.6; ww = 0.38; s0 = 0.25; s1 = 0.8; brickT = 1.0; sash = 1.0; stoneSill = 1.0; band = 1.0; }
    // a brick chimney stack: no windows
    else if (st == 13) { wallA = vec3(0.5, 0.24, 0.17); wallB = vec3(0.56, 0.28, 0.19); trimC = vec3(0.7, 0.68, 0.64); bay = 100.0; ww = 0.0; s0 = 0.0; s1 = 0.0; brickT = 1.0; }
    else { wallA = vec3(0.55, 0.27, 0.18); wallB = vec3(0.66, 0.36, 0.25); trimC = vec3(0.86, 0.84, 0.78); frameC = vec3(0.2, 0.21, 0.22); bay = 3.6; ww = 0.62; s0 = 0.1; s1 = 0.92; brickT = 1.0; stoneSill = 1.0; groundShop = 1.0; fw = 0.06; }
  }
`;

function buildingMaterial() {
  // flat faces: normals from the screen derivatives (no normal attribute); both sides drawn, so
  // a building going up shows its floor slab where it is cut off (the inside of its walls)
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0.0, flatShading: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, BUILD, REC, { tBrick: { value: TEX.gtbrick || TEX.brick }, tBrickN: { value: TEX.gtbrickN || TEX.brickN || null }, tConc: { value: TEX.concrete || null }, uNoise: { value: TEX.noise } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aWall; attribute float aGround;
        uniform float uYear;
        ${REC_GLSL}
        varying vec4 vWall; varying vec4 vLook; varying float vK; varying float vNew; varying float vH; varying vec3 vWPos; varying float vGround; varying vec4 vTint; varying vec4 vWallC; varying float vLevel; varying float vAge;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${GROW}
        bool plant = aMisc.y >= 0.0;
        vWall = aWall; vLook = vec4(plant ? aMisc.y : K.x, K.y, plant ? 3.0 : K.z, K.w);
        vH = aMisc.x - L.z; vGround = aGround;
        vTint = plant ? vec4(0.0) : recT(2); vWallC = plant ? vec4(0.0) : recT(3);
        vNew = L.x < 0.0 ? 0.0 : (1.0 - clamp((uYear - L.x) / 1.0, 0.0, 1.0)) * step(0.999, gk);
        // years of weather: from completion; an undated building is older than its first record,
        // so it starts part-weathered (a look, not a date: nothing on the card comes from it)
        vAge = max(uYear - abs(L.x), 0.0) + (L.x < 0.0 ? 12.0 : 0.0);
        vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D tBrick, tBrickN, tConc, uNoise; uniform float uSel, uYear, uDim, uNight, uGT, uWeather;
        varying vec4 vWall; varying vec4 vLook; varying float vK; varying float vNew; varying float vH; varying vec3 vWPos; varying float vGround; varying vec4 vTint; varying vec4 vWallC; varying float vLevel; varying float vAge;
        float gGlass = 0.0; float gRough = 0.86; vec3 gEmis = vec3(0.0);
        float gBump = 0.0; vec2 gBUV = vec2(0.0);
        ${FRAG}
        ${STYLE}`)
      .replace('void main() {', 'void main() {\n  if (vK <= 0.0 || vWPos.y > vLevel) discard;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          int st = int(vLook.x + 0.5);
          styleOf(st);
          float seed = vLook.y, storey = vLook.z;
          float kind = vWall.w;
          float x = vWall.x, y = vWall.y, len = vWall.z;
          float H = vH;
          vec3 col = vec3(0.7);
          vec3 ws = mix(wallA, wallB, seed);
          if (st == 4) ws = seed < 0.45 ? wallA * mix(1.0, 1.12, seed * 2.0) : wallB * mix(0.94, 1.0, seed);
          if (st == 6) ws = seed < 0.2 ? wallB : mix(wallA, vec3(0.83, 0.78, 0.68), fract(seed * 3.7));
          // the material a source gives: its colour, with a little variation between buildings
          if (vWallC.a > 0.5 && vWallC.a < 1.5) { ws = vWallC.rgb * mix(0.97, 1.03, seed); trimC = min(ws * 1.12, vec3(1.0)); }
          // curtain walls: the glass a source gives, else one of the usual tints (blue-grey,
          // green-grey, neutral or bronze-grey), so the towers are not all alike
          if (vWallC.a > 1.5) glassC = vWallC.rgb;
          else if (st == 5) {
            float gs = fract(seed * 7.13);
            glassC = gs < 0.4 ? vec3(0.16, 0.24, 0.29) : gs < 0.65 ? vec3(0.17, 0.26, 0.25) : gs < 0.88 ? vec3(0.2, 0.21, 0.23) : vec3(0.24, 0.21, 0.19);
            frameC = gs < 0.65 ? vec3(0.5, 0.52, 0.55) : vec3(0.62, 0.63, 0.64);
          }
          vec3 wallC = S2L(ws);
          if (st == 4 && seed < 0.45) brickT = 1.0;
          vec3 trim = S2L(trimC), frame = S2L(frameC), glass = S2L(glassC);
          if (kind < 0.5) {
            // ------------------------------------------------ walls
            float nb = max(1.0, floor(len / bay + 0.5));
            float bayW = len / nb;
            float u = x / bayW;
            float lx = (fract(u) - 0.5) * bayW;                 // metres from the bay's centre
            float fl = floor(y / storey), fy = fract(y / storey);
            float gy = vWPos.y - vGround;                         // metres above the ground here
            float above = vWPos.y - y - vGround;                  // the ground floor's height above the ground here
            float shop = groundShop * step(abs(fl), 0.5);
            float a0 = mix(s0, 0.06, shop), a1 = mix(s1, 0.92, shop);
            float winW = (curtain > 0.5 ? bayW : ww * bayW), winH = (a1 - a0) * storey;
            float ly = (fy - a0) * storey;                        // metres above the sill
            float fade = smoothstep(0.25, 0.7, max(fwidth(u), fwidth(y / storey)));
            float ok = step(0.7, gy) * step(y, H - 0.9) * step(1.6, len) * step(0.45, x) * step(x, len - 0.45) * step(0.01, ww);
            // antialiased edges: everything is measured in metres and smoothed over a pixel
            float ax = max(fwidth(lx), 1e-4), ay = max(fwidth(ly), 1e-4);
            float inX = 1.0 - smoothstep(winW * 0.5 - ax, winW * 0.5 + ax, abs(lx));
            float inY = smoothstep(-ay, ay, ly) * (1.0 - smoothstep(winH - ay, winH + ay, ly));
            float inside = inX * inY * ok;
            float inner = (1.0 - smoothstep(winW * 0.5 - fw - ax, winW * 0.5 - fw + ax, abs(lx))) * smoothstep(fw - ay, fw + ay, ly) * (1.0 - smoothstep(winH - fw - ay, winH - fw + ay, ly));
            float fr = inside * (1.0 - inner) * step(0.001, fw);
            float bar = 0.0;
            if (sash > 0.5) bar = 1.0 - smoothstep(0.035 - ay, 0.035 + ay, abs(ly - winH * 0.52));
            if (ribbon > 0.5) { float d = abs(fract(x / 1.6) - 0.5) * 1.6; bar = smoothstep(0.75 - ax, 0.75 + ax, d); }
            if (curtain > 0.5) {
              float vx = smoothstep(bayW * 0.5 - 0.05 - ax, bayW * 0.5 - 0.05 + ax, abs(lx));
              float hy = 1.0 - smoothstep(0.12 * storey - ay, 0.12 * storey + ay, fy * storey);
              bar = max(vx, hy);
            }
            bar *= inside;
            // thin lines vanish into the average at a distance instead of shimmering
            float thin = 1.0 - smoothstep(0.02, 0.06, max(ax, ay));
            fr *= thin; bar *= mix(1.0, thin, step(curtain, 0.5));
            vec2 cell = vec2(floor(u), fl);
            float var = h21(cell + seed * 31.0);
            // glass: dark and reflective; blinds in some
            vec3 g = glass * mix(0.55, 0.9, var);
            g = mix(g, S2L(vec3(0.62, 0.7, 0.76)), clamp(ly / max(winH, 0.1), 0.0, 1.0) * 0.18);
            float blind = step(0.78, var) * step(winH * (0.55 + var * 0.3), ly);
            g = mix(g, S2L(vec3(0.78, 0.74, 0.66)) * 0.8, blind * 0.85 * (1.0 - curtain));
            // reveal: the top and one side of the opening in shadow
            float reveal = smoothstep(winH - 0.3, winH, ly) * 0.55 + smoothstep(winW * 0.5 - 0.15, winW * 0.5, lx) * 0.25;
            g *= 1.0 - reveal * (1.0 - curtain);
            // dust in the bottom of the panes, more on old windows
            g = mix(g, S2L(vec3(0.42, 0.4, 0.36)), (1.0 - smoothstep(0.0, 0.35, ly)) * 0.3 * smoothstep(0.0, 40.0, vAge) * uWeather * (1.0 - curtain));
            // the room behind the glass (interior mapping): a box a bay or two wide, a storey
            // high and 4.5 m deep (7 m behind curtain walls), seen in perspective through the pane
            vec3 room = vec3(0.0);
            if (fade < 0.99 && st != 7 && st != 9) {
              vec3 Nw = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
              if (dot(Nw, cameraPosition - vWPos) < 0.0) Nw = -Nw;
              vec3 Th = normalize(vec3(-Nw.z, 0.0, Nw.x) + vec3(1e-5));
              float sg = dot(Th, dFdx(vWPos)) * dFdx(x) + dot(Th, dFdy(vWPos)) * dFdy(x);
              vec3 T = sg < 0.0 ? -Th : Th;
              vec3 V = normalize(vWPos - cameraPosition);
              vec3 d = vec3(dot(V, T), V.y, max(-dot(V, Nw), 0.03));
              float rw = max(bayW * 0.5, 1.9), D = curtain > 0.5 ? 7.0 : 4.5, ceilH = storey - 0.3;
              vec3 p0 = vec3(lx, fy * storey, 0.0);
              float tx = abs(d.x) > 1e-4 ? ((d.x > 0.0 ? rw : -rw) - p0.x) / d.x : 1e5;
              float ty = d.y > 1e-4 ? (ceilH - p0.y) / d.y : d.y < -1e-4 ? -p0.y / d.y : 1e5;
              float tz = D / d.z;
              float t = min(tx, min(ty, tz));
              vec3 hp = p0 + d * t;
              vec3 wallIn = S2L(mix(vec3(0.8, 0.76, 0.68), vec3(0.72, 0.76, 0.8), step(0.6, var)));
              vec3 rc;
              if (t == tz) rc = wallIn * mix(0.55, 1.0, step(0.9, hp.y)) * mix(1.0, 0.75, step(0.5, fract(hp.x * 0.37 + var)) * step(hp.y, 2.0) * step(0.9, hp.y) * 0.0);
              else if (t == tx) rc = wallIn * 0.8;
              else if (d.y < 0.0) rc = S2L(var > 0.5 ? vec3(0.42, 0.3, 0.2) : vec3(0.33, 0.35, 0.4)) * 0.8;
              else {
                vec2 pq = vec2(hp.x / 1.2 + 0.2, hp.z / 1.8);
                float panel = step(fract(pq.x), 0.32) * step(fract(pq.y), 0.4);
                // ceiling lights finer than a pixel (seen edge-on) blend to their average
                vec2 pw = fwidth(pq);
                panel = mix(panel, 0.128, max(smoothstep(0.12, 0.45, max(pw.x, pw.y)), smoothstep(8.0, 14.0, t)));
                rc = S2L(vec3(0.86, 0.86, 0.84)) * (1.0 + panel * 2.5 * step(var, 0.55));
              }
              // daylight from the window falls off into the room; at night some rooms are lit
              float daylight = mix(1.0, 0.25, clamp(hp.z / D, 0.0, 1.0));
              float litN = step(var, 0.38 + 0.2 * seed) * uNight;
              room = rc * (0.16 * daylight * (1.0 - uNight) + 0.9 * litN);
              room *= (0.25 + 0.75 * d.z) * (1.0 - blind) * (1.0 - reveal * 0.6);
            }
            // the wall: brick close up, weathering, sills and lintels, quoins, plinth, coping
            float bt = 1.0;
            float near = 1.0 - smoothstep(0.015, 0.09, fwidth(x));
            // weathering: none when new, most of it in the first forty years; some buildings
            // (by seed) weather faster than others
            float wx = smoothstep(0.0, 40.0, vAge) * mix(0.55, 1.0, fract(seed * 5.3)) * uWeather;
            vec3 bTint = vec3(1.0);
            if (brickT > 0.0) {
              vec2 buv = vec2(x / 1.704, y / 0.804);
              vec3 b = texture2D(tBrick, buv).rgb;
              float l = dot(b, vec3(0.3, 0.55, 0.15));
              bt = mix(1.0, l * 2.6, near * brickT);
              // each brick a little different: darker headers, a few burnt or pale ones
              float crs = floor(y / 0.067);
              float bid = h21(vec2(floor(x / 0.213 + 0.5 * mod(crs, 2.0)), crs) + seed * 17.0);
              bTint = mix(vec3(1.0), mix(vec3(0.86, 0.84, 0.86), vec3(1.1, 1.04, 0.98), bid) * (bid > 0.93 ? 0.78 : 1.0), near * brickT);
              gBump = near * brickT * 0.85; gBUV = buv;
            }
            vec4 nz = texture2D(uNoise, vec2(x * 0.03 + seed * 7.0, y * 0.05));
            vec3 wc = wallC * bt * bTint * mix(0.9, 1.08, nz.r);
            // concrete: the board-formed or precast surface close up, and the form-tie holes
            if (st == 3 || st == 7) {
              float cl = dot(texture2D(tConc, vec2(x, y) / 2.0).rgb, vec3(0.33));
              float tie = (1.0 - smoothstep(0.025, 0.04, length(vec2(fract(x / 0.61) - 0.5, fract(y / 0.61) - 0.5) * 0.61))) * (st == 3 ? 1.0 : 0.0);
              wc *= mix(1.0, cl * 1.9, near * 0.8) * (1.0 - tie * 0.45 * near);
            }
            // a house's lap siding: a shadow line under each board
            if (st == 6 && (seed >= 0.2)) {
              float ab = max(fwidth(y / 0.2), 1e-4);
              float lap = 1.0 - smoothstep(0.0, 0.12 + ab, fract(y / 0.2));
              wc *= 1.0 - 0.22 * lap * (1.0 - smoothstep(0.2, 0.6, ab));
              wc *= mix(1.0, 0.9, wx * nz.g);     // the paint chalks and fades
            }
            if (st == 3) wc *= 1.0 - 0.18 * (step(0.97, fract(y / storey)) + step(0.985, fract(x / 3.0))) * (1.0 - fade);   // panel joints
            if (st == 8) wc *= 1.0 - 0.12 * step(0.8, fract(x / 0.9)) * (1.0 - fade);                                        // ribbed metal
            float sill = stoneSill * ok * step(abs(lx), winW * 0.5 + 0.1) * step(-0.14, ly) * step(ly, 0.0);
            float lintel = stoneSill * ok * step(abs(lx), winW * 0.5 + 0.14) * step(winH, ly) * step(ly, winH + 0.24);
            float qn = quoin * (step(x, 0.5) + step(len - 0.5, x)) * step(0.55, fract(y / 0.62)) * step(0.6, y) * 0.55;
            float plinth = step(gy, 0.7);
            float coping = step(H - 0.35, y);
            float course = max(quoin * step(fract(y / storey), 0.028) * step(abs(fl - 1.0), 0.1),          // one band over the ground floor
              band * step(fract(y / storey) - 0.2, 0.06) * step(0.19, fract(y / storey)) * step(abs(fl - 2.0), 0.1)) * step(0.7, y);   // or at the third-floor sills
            col = wc;
            vec3 stone = mix(trim, wc, 0.25);
            col = mix(col, stone, max(max(sill * 0.85, lintel * 0.7), max(qn, max(coping, course * 0.8))));
            col = mix(col, wc * 0.7, plinth);
            // grime toward the ground
            col *= mix(0.84, 1.0, smoothstep(0.0, 5.0, gy));
            // --- weather. Rain runs off the sills and the coping and streaks the wall below
            // them; water rises from the ground (damp, splash); soot and stains in broad
            // patches. All of it grows with the years.
            if (wx > 0.01 && curtain < 0.5) {
              // (the noise sits mostly between 0.3 and 0.7: stretch it before thresholds)
              vec4 sk = clamp((texture2D(uNoise, vec2(x / 2.6 + seed * 3.0, y / 38.0)) - 0.5) * 3.0 + 0.5, 0.0, 1.0);   // long thin streaks
              float under = -ly;                                                    // metres below the sill
              float col1 = (1.0 - smoothstep(winW * 0.5, winW * 0.5 + 0.15, abs(lx))) * ok * step(0.01, ww) * step(0.0, under);
              float sillRun = col1 * (1.0 - smoothstep(0.0, mix(0.5, 1.8, sk.r), under)) * mix(0.3, 1.0, sk.b);
              float topRun = (1.0 - smoothstep(0.0, mix(1.2, 5.0, sk.g), H - y)) * mix(0.15, 1.0, sk.a) * step(y, H - 0.35);
              float streak = clamp(sillRun + topRun * 0.85, 0.0, 1.0) * wx * (1.0 - fade * 0.5);
              col *= 1.0 - streak * 0.6;                            // (albedo is linear: 0.6 reads as about a third darker)
              // damp at the foot: a ragged band up to a metre, darker and a little green
              float dh = 0.3 + 0.9 * clamp((texture2D(uNoise, vec2(x / 6.0 + seed, 0.37)).g - 0.5) * 2.5 + 0.5, 0.0, 1.0);
              float damp = (1.0 - smoothstep(dh - 0.25, dh + 0.05, gy)) * wx;
              col = mix(col, col * vec3(0.48, 0.53, 0.42), damp * 0.8);
              // broad stains (soot, run-off) and the overall darkening of an old wall
              float bz = clamp((texture2D(uNoise, vec2(x / 37.0 + seed * 9.0, y / 23.0)).r - 0.5) * 2.5 + 0.5, 0.0, 1.0);
              col *= mix(1.0, mix(0.58, 1.05, bz) * 0.86, wx);
            }
            // put the window in
            vec3 win = mix(g, frame, max(fr, bar));
            float cover = ww * (a1 - a0) * ok;
            vec3 avgWin = mix(glass * 1.05, frame, 0.18);
            col = mix(col, win, inside * (1.0 - fade));
            col = mix(col, mix(col, avgWin, cover), fade);
            gGlass = inside * (1.0 - max(fr, bar)) * (1.0 - blind) * (1.0 - fade) + cover * fade * 0.8;
            if (st == 7) gGlass = 0.0;
            // the room shows through the glass; far away, lit windows at night become an average glow
            float pane = inside * (1.0 - max(fr, bar));
            float lit = step(var, 0.38 + 0.2 * seed) * uNight * (st == 7 ? 0.25 : 1.0);
            gEmis += room * pane * (1.0 - fade) * S2L(vec3(1.0, 0.92, 0.8));
            gEmis += S2L(vec3(1.0, 0.76, 0.5)) * 0.9 * lit * cover * 0.55 * fade;
            // the entrance: a door in the middle bay of the main wall, on the ground floor
            if (kind > 0.2) {
              float mid = floor(nb * 0.5);
              float dw = st == 6 ? 1.0 : min(bayW * 0.8, 2.0), dh = st == 6 ? 2.1 : 2.6;
              // only where the ground floor meets the ground (not over a lower floor out of the slope)
              float isBay = step(abs(floor(u) - mid), 0.1) * step(abs(fl), 0.5) * step(3.0, len) * step(above, 0.9);
              float dx2 = max(fwidth(lx), 1e-4), dy2 = max(fwidth(y), 1e-4);
              float dm = isBay * (1.0 - smoothstep(dw * 0.5 - dx2, dw * 0.5 + dx2, abs(lx))) * (1.0 - smoothstep(dh - dy2, dh + dy2, y)) * step(0.05, y);
              float dfr = dm * (1.0 - (1.0 - smoothstep(dw * 0.5 - 0.1 - dx2, dw * 0.5 - 0.1 + dx2, abs(lx))) * (1.0 - smoothstep(dh - 0.1 - dy2, dh - 0.1 + dy2, y)));
              float glassDoor = (st == 4 || st == 5 || st == 10 || st == 3) ? 1.0 : 0.0;
              vec3 leaf = glassDoor > 0.5 ? glass * 0.7 : S2L(vec3(0.24, 0.14, 0.08));
              float transom = (1.0 - glassDoor) * step(dh - 0.6, y);
              leaf = mix(leaf, glass, transom);
              float split = (1.0 - smoothstep(0.02, 0.04, abs(lx))) * step(dw, 1.5) * 0.0 + (1.0 - smoothstep(0.02, 0.04, abs(lx))) * step(1.5, dw);
              vec3 doorCol = mix(leaf, frame * (glassDoor > 0.5 ? 1.0 : 0.6), max(dfr, split * dm));
              col = mix(col, doorCol, dm * (1.0 - fade));
              gGlass = mix(gGlass, glassDoor * (1.0 - dfr) * 0.8, dm);
              // the door's surround in stone on the older buildings
              float sur = isBay * (1.0 - glassDoor) * step(abs(lx), dw * 0.5 + 0.25) * step(y, dh + 0.3) * (1.0 - dm);
              col = mix(col, trim, sur * stoneSill * (1.0 - fade));
            }
          } else if (kind < 1.5 || kind > 3.5) {
            // ------------------------------------------------ flat roofs: membrane, gravel, green or solar
            vec4 nz = texture2D(uNoise, vWall.xy / 23.0);
            vec4 nz2 = texture2D(uNoise, vWall.xy / 4.0);
            bool light = (st == 3 || st == 4 || st == 5 || st == 9);
            vec3 r = light ? mix(vec3(0.6), vec3(0.76), nz.g) : (st == 7 ? vec3(0.5, 0.49, 0.48) : mix(vec3(0.32, 0.31, 0.3), vec3(0.44, 0.43, 0.41), nz.g));
            float seam = (1.0 - smoothstep(0.03, 0.15, fwidth(vWall.x / 1.5))) * step(0.96, fract(vWall.x / 1.5));
            r *= 1.0 - seam * 0.12 * (light ? 1.0 : 0.0);
            if (kind > 3.5 && kind < 4.5) r = mix(vec3(0.17, 0.27, 0.1), vec3(0.3, 0.38, 0.16), nz2.r);
            if (kind > 4.5) {
              vec2 q = fract(vWall.xy / vec2(1.7, 1.05));
              float gap = max(step(0.95, q.x), step(0.93, q.y));
              r = mix(vec3(0.05, 0.08, 0.14), vec3(0.7), gap);
              gGlass = (1.0 - gap) * 0.7;
            }
            // the colour measured on the aerial photograph, with the same membrane/gravel grain
            if (mod(vTint.a, 2.0) > 0.5 && kind < 3.5) r = S2L(vTint.rgb) * 0.92 * mix(0.94, 1.06, nz.g) * (1.0 - seam * 0.1);
            col = r * mix(0.9, 1.08, nz2.g);
            // ponding: dark rings where water stands, and the membrane browns with the years
            if (kind < 3.5) {
              float wr = smoothstep(0.0, 30.0, vAge) * uWeather;
              vec2 pz = clamp((nz.ba - 0.5) * 3.0 + 0.5, 0.0, 1.0);
              float pond = smoothstep(0.55, 0.7, pz.x) * (1.0 - smoothstep(0.8, 0.95, pz.x));
              col *= 1.0 - wr * (0.3 * pond + 0.14 * smoothstep(0.4, 0.9, pz.y));
              col = mix(col, col * vec3(1.05, 0.98, 0.88), wr * 0.5);
            }
            gRough = 0.92;
          } else if (kind < 2.5) {
            // ------------------------------------------------ pitched roofs: slate or shingles
            vec4 nz = texture2D(uNoise, vWall.xy / 9.0);
            float rows = step(0.85, fract(vWall.z / 0.3));
            vec3 r = st == 6 ? mix(vec3(0.2, 0.19, 0.18), vec3(0.34, 0.25, 0.2), seed) : mix(vec3(0.2, 0.21, 0.23), vec3(0.27, 0.28, 0.3), nz.r);
            if (mod(vTint.a, 2.0) > 0.5) r = S2L(vTint.rgb) * 0.85 * mix(0.9, 1.1, nz.r);
            r *= 1.0 - rows * 0.28 * (1.0 - smoothstep(0.05, 0.2, fwidth(vWall.z / 0.3)));
            col = r * mix(0.85, 1.1, nz.g);
            // the black streaks of algae on Southern shingle roofs, running down the slope, and
            // moss along the eaves; slate and metal stay cleaner
            float wr = smoothstep(5.0, 35.0, vAge) * mix(0.4, 1.0, fract(seed * 3.1)) * uWeather;
            vec3 Nr = cross(dFdx(vWPos), dFdy(vWPos));
            vec2 dn = normalize(Nr.xz + vec2(1e-5));
            float across = dot(vWall.xy, vec2(-dn.y, dn.x));                 // along the eaves
            float alg = smoothstep(0.35, 0.85, clamp((texture2D(uNoise, vec2(across / 3.0 + seed * 5.0, vWall.z / 30.0)).b - 0.5) * 3.0 + 0.5, 0.0, 1.0));
            col *= 1.0 - wr * alg * (st == 6 ? 0.45 : 0.22);
            col = mix(col, col * vec3(0.8, 0.95, 0.6), wr * (1.0 - smoothstep(0.0, 1.2, vWall.z)) * 0.5);
            gRough = 0.72;
          } else {
            col = vec3(0.12);
          }
          // under construction: the bare frame and floor slabs
          if (vK < 0.999) {
            float slab = step(fract(y / storey), 0.14);
            vec3 frm = mix(vec3(0.32, 0.31, 0.3), vec3(0.62, 0.6, 0.56), slab);
            col = mix(frm, col, smoothstep(0.75, 0.98, vK));
            gGlass *= smoothstep(0.85, 1.0, vK);
            gEmis += vec3(0.9, 0.55, 0.2) * 0.25 * step(H * 0.97 - 0.6, y);
          }
          // selected, and newly finished
          if (abs(vLook.w - uSel) < 0.5) { col = mix(col, vec3(1.0, 0.85, 0.5), 0.1); gEmis += vec3(0.2, 0.13, 0.04); }
          gEmis += vec3(1.0, 0.7, 0.35) * vNew * 0.14;
          col = mix(col, vec3(dot(col, vec3(0.33))), uDim);
          // the GT switch: Georgia Tech's roofs in old gold, its walls warmed; everyone else's pale grey
          if (uGT > 0.0) {
            if (vTint.a > 1.5) {
              if (kind > 0.5 && kind < 2.5) col = mix(col, S2L(vec3(0.86, 0.74, 0.36)), 0.9 * uGT);
              else col = mix(col, col * vec3(1.12, 1.0, 0.78), 0.6 * uGT);
              gEmis += S2L(vec3(0.86, 0.74, 0.36)) * 0.05 * uGT;
            } else {
              col = mix(col, vec3(dot(col, vec3(0.3, 0.55, 0.15))) * 0.8 + 0.1, 0.85 * uGT);
              gGlass *= 1.0 - 0.7 * uGT;
            }
          }
          // a building going up, seen over its top: the floor slab where the work has reached
          if (!gl_FrontFacing) { col = vec3(0.36, 0.35, 0.33) * mix(0.9, 1.05, texture2D(uNoise, vWPos.xz / 7.0).r); gGlass = 0.0; gEmis = vec3(0.0); }
          diffuseColor.rgb = col;
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          // brick relief close up: the mortar joints set back (the normal map, on a frame from
          // the screen derivatives, taken outside the branch so they are defined)
          vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
          vec2 st0 = dFdx(gBUV), st1 = dFdy(gBUV);
          if (gBump > 0.01 && gl_FrontFacing) {
            vec3 nm = texture2D(tBrickN, gBUV).xyz * 2.0 - 1.0;
            nm.xy *= 0.9;
            vec3 N = normal;
            vec3 q1p = cross(q1, N), q0p = cross(N, q0);
            vec3 T = q1p * st0.x + q0p * st1.x, B = q1p * st0.y + q0p * st1.y;
            float det = max(dot(T, T), dot(B, B));
            float sc = det == 0.0 ? 0.0 : inversesqrt(det);
            normal = normalize(mix(N, normalize(T * (nm.x * sc) + B * (nm.y * sc) + N * nm.z), gBump));
          }
        }
        if (!gl_FrontFacing) normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(gRough, 0.05, gGlass);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(0.0, 0.55, gGlass);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += gEmis;`);
  };
  m.customProgramCacheKey = () => 'gt-buildings-8';
  return m;
}

// ---------------------------------------------------- contact shading --
// A soft dark band on the ground round each building's foot, on the
// building's own dates (the ground does not know which buildings stand).
export function buildSkirts(records, terrain) {
  const pos = [], life = [], alpha = [];
  const W = 2.6;
  for (const r of records) {
    if (r.hidden || r.minH > 0.5 || r.look === 'deck' && r.minH > 0) continue;
    const L = [r.undated ? -r.built : r.built, r.gone, r.base, r.base + r.h];
    for (const poly of r.polys) {
      const ring = poly[0];
      const o = ringOrientation(ring);
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 0.3) continue;
        const nx = ((b[1] - a[1]) / len) * o, nz = (-(b[0] - a[0]) / len) * o;
        const steps = Math.max(1, Math.ceil(len / 6));
        for (let k = 0; k < steps; k++) {
          const t0 = k / steps, t1 = (k + 1) / steps;
          const p0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], p1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
          const q0 = [p0[0] + nx * W, p0[1] + nz * W], q1 = [p1[0] + nx * W, p1[1] + nz * W];
          const Y = (p) => terrain.heightAt(p[0], p[1]) + 0.05;
          const v = [[p0, 1], [p1, 1], [q1, 0], [p0, 1], [q1, 0], [q0, 0]];
          for (const [p, al] of v) { pos.push(p[0], Y(p), p[1]); life.push(...L); alpha.push(al); }
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aLife', new THREE.Float32BufferAttribute(life, 4));
  g.setAttribute('aA', new THREE.Float32BufferAttribute(alpha, 1));
  const m = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uYear = BUILD.uYear;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aLife; attribute float aA; uniform float uYear; varying float vK; varying float vA;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  float gb = abs(aLife.x), gd = aLife.x < 0.0 ? 0.0005 : 0.85;\n  float gk = aLife.x < 0.0 ? step(gb - 0.01, uYear) : clamp((uYear - (gb - gd)) / gd, 0.0, 1.0);\n  gk = min(gk, clamp((aLife.y - uYear) / 0.3, 0.0, 1.0));\n  vK = gk; vA = aA;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vK; varying float vA;')
      .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\n  diffuseColor.a = 0.42 * vA * vA * vK;');
  };
  m.customProgramCacheKey = () => 'gt-skirt';
  const mesh = new THREE.Mesh(g, m);
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  mesh.name = 'contact-shadows';
  return mesh;
}
