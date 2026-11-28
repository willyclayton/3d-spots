// The tower's shape as functions of height h (metres):
//   W(h)  half-width of the tower on the axes of the outer corner columns
//   P(h)  side of each pillar (corner column group), so the inner columns
//         stand at W - P from the centre line
//   C(h)  section of a single column (a box lattice girder)
// Smooth monotone curves through measured points: the base (124.9 m), the
// first floor (70.69 m), the third (18.65 m); the second floor and the
// pillar sections are estimates from drawings and photographs.
import { DIM } from './data/site.js';

// monotone cubic interpolation (Fritsch–Carlson)
function monotone(xs, ys) {
  const n = xs.length, d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0] + m[0] * (x - xs[0]);
    if (x >= xs[n - 1]) return ys[n - 1] + m[n - 1] * (x - xs[n - 1]);
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

export const W = monotone(
  [0, 28, DIM.floor1, 86, DIM.floor2, DIM.landing, DIM.floor3, 284],
  [DIM.base / 2, 47.6, DIM.floor1Side / 2, 26.8, DIM.floor2Side / 2, 13.0, DIM.floor3Side / 2, 8.7],
);
export const P = monotone(
  [0, DIM.floor1, DIM.floor2, DIM.landing, DIM.floor3],
  [DIM.pillar, 15.0, 9.2, 5.6, 3.2],
);
export const C = monotone([0, DIM.floor1, DIM.floor2, DIM.floor3], [3.1, 2.0, 1.35, 0.7]);
export const I = (h) => W(h) - P(h);

// panel levels (the horizontal belts that tie each pillar's columns)
const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
export const BELTS = [
  ...span(0, 50.6, 8),                            // ground to the underside of the first floor
  ...span(DIM.floor1, 112.3, 8).slice(0),          // first floor to the underside of the second
  ...span(DIM.floor2, DIM.landing, 10).slice(0),   // second floor to the intermediate landing
  ...span(DIM.landing, DIM.floor3, 10).slice(1),   // landing to the third floor
].filter((h, i, a) => i === 0 || h - a[i - 1] > 0.5);

// The tower frame: +x points along the axis towards the Trocadéro (bearing
// 308°), +z towards bearing 38°. The group carrying the tower is turned by
// TOWER_ROT about the vertical so that this frame lands on the map.
export const TOWER_ROT = Math.PI - (38 * Math.PI) / 180;
// the corner signs of the four pillars in that frame, and their names
// (the corner (+, +) faces bearing 353°, hence north)
export const PILLARS = [
  { id: 'north', sx: 1, sz: 1 },
  { id: 'west', sx: 1, sz: -1 },
  { id: 'east', sx: -1, sz: 1 },
  { id: 'south', sx: -1, sz: -1 },
];
// tower frame (x, z) -> world (x, z)
export function towerToWorld(x, z) {
  const c = Math.cos(TOWER_ROT), s = Math.sin(TOWER_ROT);
  return [x * c + z * s, -x * s + z * c];
}
