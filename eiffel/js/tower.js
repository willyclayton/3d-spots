// The tower as a list of members, in the tower frame (see profile.js). Each
// member is a straight bar from a to b:
//   w, d     its section: width (in the plane of its face) and depth
//   n        the normal of the face it lies in (its depth direction); the
//            width runs across the bar in that face
//   kind     'lattice' (an open riveted lattice girder), 'solid' (plate,
//            deck), 'glass', 'plaster', 'roof', 'wood'
//   t        the day it was fixed (days from 26 January 1887)
// The structure: four pillars of four corner columns each, braced on every
// face and tied by belts; the first-floor girders, platform and the four
// decorative arches; the second floor; the shaft above it; the third floor,
// the campanile, the lantern and the flagpole; the 1889 lift guides, the
// central lift's guides and the spiral staircase.
import { DIM, dayAtHeight, dayOf } from './data/site.js';
import { W, P, I, C, BELTS, PILLARS } from './profile.js';

const UP = [0, 1, 0];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (v) => Math.hypot(v[0], v[1], v[2]);
const norm = (v) => { const l = len(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function buildTower() {
  const M = [];
  const add = (a, b, w, d, n, t, kind = 'lattice', mat = 'iron', group = 'tower') => {
    if (len(sub(b, a)) < 0.05) return;
    M.push({ a, b, w, d, n: norm(n), t, kind, mat, group });
  };
  const day = (h) => dayAtHeight(h);

  // The bracing of one face between two columns ea(h) and eb(h), from h0 to
  // h1: the face is divided into bays across (about 6 m wide) and, in tall
  // panels, two tiers, each crossed by a pair of lattice diagonals, with
  // posts between the bays, a light belt between the tiers and the main
  // belt at the top.
  function bracedFace(ea, eb, h0, h1, n, c, t) {
    const w = len(sub(eb(h0), ea(h0)));
    const nl = Math.max(1, Math.round(w / 6.2)), nv = h1 - h0 > 5.5 ? 2 : 1;
    const pt = (u, v) => { const h = h0 + (h1 - h0) * v; return lerp3(ea(h), eb(h), u); };
    const dw = Math.max(0.26, 0.32 * c);
    for (let j = 0; j < nv; j++) {
      const v0 = j / nv, v1 = (j + 1) / nv;
      for (let i = 0; i < nl; i++) {
        const u0 = i / nl, u1 = (i + 1) / nl;
        add(pt(u0, v0), pt(u1, v1), dw, 0.22, n, t + 3 + j);
        add(pt(u1, v0), pt(u0, v1), dw, 0.22, n, t + 3 + j);
      }
      if (j < nv - 1) add(pt(0, v1), pt(1, v1), 0.6 * dw + 0.12, 0.2, n, t + 2);
    }
    for (let i = 1; i < nl; i++) add(pt(i / nl, 0), pt(i / nl, 1), 0.55 * dw + 0.1, 0.2, n, t + 2);
    add(pt(0, 1), pt(1, 1), 0.45 * c + 0.3, 0.3, n, t + 1);
  }

  // ---------------------------------------------------------- the pillars
  // a pillar's four columns at height h: outer O, side A (on the x-face), side
  // B (on the z-face), inner C
  const col = (p, which, h) => {
    const w = W(h), i = I(h);
    const x = which === 'O' || which === 'A' ? w : i;
    const z = which === 'O' || which === 'B' ? w : i;
    return [p.sx * x, h, p.sz * z];
  };
  const faces = (p) => [
    ['O', 'A', [p.sx, 0, 0]], ['O', 'B', [0, 0, p.sz]],
    ['A', 'C', [0, 0, -p.sz]], ['B', 'C', [-p.sx, 0, 0]],
  ];
  for (const p of PILLARS) {
    for (let k = 0; k < BELTS.length - 1; k++) {
      const h0 = BELTS[k], h1 = BELTS[k + 1], hm = (h0 + h1) / 2;
      const c = C(hm), t = day(h0 + 0.75 * (h1 - h0));
      for (const which of ['O', 'A', 'B', 'C']) add(col(p, which, h0), col(p, which, h1), c, c, [p.sx, 0, 0], t);
      for (const [a, b, n] of faces(p)) {
        bracedFace((h) => col(p, a, h), (h) => col(p, b, h), h0, h1, n, c, t);
      }
      // plan bracing across the pillar every other level
      if (k % 2 === 1) add(col(p, 'O', h1), col(p, 'C', h1), 0.35, 0.25, UP, t + 4);
      // the iron shoes on the masonry
      if (k === 0) for (const which of ['O', 'A', 'B', 'C']) { const q = col(p, which, 0); add([q[0], -0.2, q[2]], [q[0], 0.9, q[2]], 2.8, 2.8, [1, 0, 0], dayOf(1887, 7, 1), 'solid', 'cast'); }
    }
  }

  // -------------------------------------- the four faces of the upper shaft
  // above the second floor, the legs are braced together on every face
  const sides = [
    { n: [1, 0, 0], at: (h, s) => [W(h), h, s * I(h)] },
    { n: [-1, 0, 0], at: (h, s) => [-W(h), h, s * I(h)] },
    { n: [0, 0, 1], at: (h, s) => [s * I(h), h, W(h)] },
    { n: [0, 0, -1], at: (h, s) => [s * I(h), h, -W(h)] },
  ];
  for (const sd of sides) {
    for (let k = 0; k < BELTS.length - 1; k++) {
      const h0 = BELTS[k], h1 = BELTS[k + 1];
      if (h0 < DIM.floor2 - 0.1) continue;
      const t = day(h1) + 3, c = C((h0 + h1) / 2);
      bracedFace((h) => sd.at(h, -1), (h) => sd.at(h, 1), h0, h1, sd.n, c * 1.2, t);
    }
  }

  // --------------------------------------------------- the first floor
  {
    const y0 = 50.6, y1 = DIM.floor1, ym = (y0 + y1) / 2, gh = y1 - y0;
    const wo = W(ym), wi = I(ym);
    const tJ = dayOf(1887, 12, 7);
    for (const sd of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = [sd[0], 0, sd[1]];
      const along = [sd[1], 0, sd[0]];
      const at = (off, s, y) => [sd[0] * off + along[0] * s, y, sd[1] * off + along[2] * s];
      // the great outer girder, from pillar to pillar, and the inner one round the opening
      add(at(wo, -wo, ym), at(wo, wo, ym), gh, 1.1, n, tJ);
      add(at(wi, -wi, ym), at(wi, wi, ym), gh, 0.9, n, tJ + 18);
      // cross girders between them
      for (let s = -wi + 3; s < wi - 1; s += 6) add(at(wi, s, y1 - 1.5), at(wo, s, y1 - 1.5), 3.0, 0.5, along, tJ + 30);
      // the deck, the cornice and the 1889 railing
      add(at((wo + wi) / 2, -wo - 0.6, y1 - 0.15), at((wo + wi) / 2, wo + 0.6, y1 - 0.15), wo - wi + 1.4, 0.3, UP, dayOf(1888, 2, 15), 'solid', 'deck');
      add(at(wo + 0.6, -wo - 0.6, y0 - 0.3), at(wo + 0.6, wo + 0.6, y0 - 0.3), 0.8, 1.1, n, dayOf(1888, 3, 10), 'solid', 'iron');
      add(at(wo + 0.6, -wo - 0.6, y1 + 0.55), at(wo + 0.6, wo + 0.6, y1 + 0.55), 1.1, 0.12, n, dayOf(1889, 3, 20));
      // the decorative arch under the girder, springing from the pillars
      const ys = 15.5, yc = y0 - 0.4;
      const zs = I(ys) - 0.6;
      const pts = [], ss = [];
      for (let i = 0; i <= 28; i++) {
        const th = (i / 28) * Math.PI;
        const y = ys + (yc - ys) * Math.sin(th), s = zs * Math.cos(th);
        pts.push(at(W(y) - 0.3, s, y)); ss.push(s);
      }
      const tA = dayOf(1888, 6, 20);
      for (let i = 0; i < pts.length - 1; i++) add(pts[i], pts[i + 1], 1.5, 0.7, n, tA + i * 0.3);
      // hangers from the arch up to the girder
      for (let i = 3; i < pts.length - 3; i += 2) add(pts[i], at(wo, ss[i], y0), 0.35, 0.25, n, tA + 12);
      // 1889: a restaurant pavilion on each side of the first floor
      const tP = dayOf(1889, 1, 10);
      const pd = Math.min(10, wo - wi - 3), px = wi + 1.5 + pd / 2;
      add(at(px, -21, y1 + 3.2), at(px, 21, y1 + 3.2), pd, 6.0, UP, tP, 'solid', 'plaster');
      add(at(px - pd / 4, -21.5, y1 + 7.0), at(px - pd / 4, 21.5, y1 + 7.0), pd / 2 + 0.9, 0.25, [-sd[0], 1.4, -sd[1]], tP + 25, 'solid', 'roof');
      add(at(px + pd / 4, -21.5, y1 + 7.0), at(px + pd / 4, 21.5, y1 + 7.0), pd / 2 + 0.9, 0.25, [sd[0], 1.4, sd[1]], tP + 25, 'solid', 'roof');
    }
  }

  // --------------------------------------------------- the second floor
  {
    const y0 = 112.3, y1 = DIM.floor2, ym = (y0 + y1) / 2, gh = y1 - y0;
    const wo = W(ym), wi = I(ym);
    const t2 = dayOf(1888, 8, 1);
    for (const sd of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = [sd[0], 0, sd[1]];
      const along = [sd[1], 0, sd[0]];
      const at = (off, s, y) => [sd[0] * off + along[0] * s, y, sd[1] * off + along[2] * s];
      add(at(wo, -wo, ym), at(wo, wo, ym), gh, 0.9, n, t2);
      add(at(wi, -wi, ym), at(wi, wi, ym), gh, 0.7, n, t2 + 6);
      for (let s = -wi + 2; s < wi - 1; s += 4.5) add(at(wi, s, y1 - 1), at(wo, s, y1 - 1), 2.0, 0.4, along, t2 + 10);
      add(at((wo + wi) / 2, -wo - 0.5, y1 - 0.12), at((wo + wi) / 2, wo + 0.5, y1 - 0.12), wo - wi + 1.2, 0.25, UP, dayOf(1888, 8, 14), 'solid', 'deck');
      add(at(wo + 0.5, -wo - 0.5, y1 + 0.55), at(wo + 0.5, wo + 0.5, y1 + 0.55), 1.1, 0.12, n, dayOf(1889, 3, 20));
    }
  }

  // ------------------------------------- the central lift and the stair
  {
    const h0 = DIM.floor2, h1 = DIM.floor3;
    // the guides of the Edoux lift, in two stages with a change at the landing
    for (let h = h0; h < h1 - 0.1; h += 8) {
      const hb = Math.min(h1, h + 8), t = day(hb) + 6;
      for (const x of [-1.6, 1.6]) add([x, h, -1.2], [x, hb, -1.2], 0.7, 0.45, [1, 0, 0], t);
    }
    // the intermediate landing
    const LH = 5.2;
    add([-LH / 2, DIM.landing - 0.15, 0], [LH / 2, DIM.landing - 0.15, 0], LH, 0.3, UP, day(DIM.landing) + 5, 'solid', 'deck');
    // ties from the landing to the shaft faces
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) add([x * LH / 2, DIM.landing - 0.4, z * LH / 2], [x * I(DIM.landing), DIM.landing - 0.4, z * I(DIM.landing)], 0.6, 0.3, UP, day(DIM.landing) + 5);
    // the spiral staircase round its newel, to the third floor (1889)
    const cx = 0, cz = 2.4, r = 1.15, pitch = 3.2;
    const turns = (h1 - h0) / pitch, steps = Math.round(turns * 10);
    let prev = null;
    for (let i = 0; i <= steps; i++) {
      const a = (i / 10) * Math.PI * 2, y = h0 + (i / steps) * (h1 - h0);
      const pt = [cx + r * Math.cos(a), y, cz + r * Math.sin(a)];
      if (prev) add(prev, pt, 0.85, 0.12, [-Math.cos(a), 0.3, -Math.sin(a)], day(y) + 10, 'lattice');
      prev = pt;
    }
    for (let h = h0; h < h1; h += 10) add([cx, h, cz], [cx, Math.min(h1, h + 10), cz], 0.22, 0.22, [1, 0, 0], day(h + 10) + 10, 'solid', 'iron');
  }

  // ------------------- the lift guides of 1889 in the pillars (and the cranes' tracks)
  for (const p of PILLARS) {
    const top = p.id === 'north' || p.id === 'south' ? DIM.floor2 : DIM.floor1;
    const mid = (h) => { const m = (W(h) + I(h)) / 2; return [p.sx * m, h, p.sz * m]; };
    const across = [p.sx, 0, -p.sz];
    for (let k = 0; k < BELTS.length - 1 && BELTS[k] < top - 0.1; k++) {
      const h0 = BELTS[k], h1 = Math.min(top, BELTS[k + 1]);
      for (const e of [-0.9, 0.9]) {
        const a = mid(h0), b = mid(h1), o = norm(across);
        add([a[0] + o[0] * e, a[1], a[2] + o[2] * e], [b[0] + o[0] * e, b[1], b[2] + o[2] * e], 0.7, 0.4, [p.sx, 0, p.sz], day(h1) + 1);
      }
    }
  }

  // ------------------------------------------- the third floor and the top
  {
    const y = DIM.floor3, wo = DIM.floor3Side / 2, t3 = dayOf(1889, 3, 6);
    for (const sd of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = [sd[0], 0, sd[1]], along = [sd[1], 0, sd[0]];
      const at = (off, s, yy) => [sd[0] * off + along[0] * s, yy, sd[1] * off + along[2] * s];
      add(at(wo, -wo, y - 0.9), at(wo, wo, y - 0.9), 1.8, 0.6, n, t3);
      // the glazed room, 16.5 m square, and its roof terrace
      const room = 8.25, rh = 2.9;
      add(at(room, -room, y + rh / 2), at(room, room, y + rh / 2), rh, 0.12, n, t3 + 12, 'glass', 'glass');
      for (let s = -room; s <= room + 0.01; s += 1.65) add(at(room + 0.08, s, y), at(room + 0.08, s, y + rh), 0.12, 0.12, n, t3 + 10, 'solid', 'iron');
      add(at(wo + 0.4, -wo - 0.4, y + rh + 0.6), at(wo + 0.4, wo + 0.4, y + rh + 0.6), 1.0, 0.12, n, t3 + 18);
    }
    add([-wo, y - 0.12, 0], [wo, y - 0.12, 0], DIM.floor3Side, 0.25, UP, t3 + 2, 'solid', 'deck');
    add([-wo - 0.4, y + 2.95, 0], [wo + 0.4, y + 2.95, 0], DIM.floor3Side + 0.8, 0.3, UP, t3 + 14, 'solid', 'deck');
    // the campanile: four lattice ribs from the corners of the terrace to the lantern
    const yb = y + 3.1, yl = DIM.lantern, rl = 2.4, tc = dayOf(1889, 3, 18);
    const ribs = [];
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const p0 = [sx * (wo - 0.6), yb, sz * (wo - 0.6)], p2 = [sx * rl, yl, sz * rl], p1 = [sx * (wo - 1.2), yl - 1.5, sz * (wo - 1.2)];
      const rib = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10, q = lerp3(lerp3(p0, p1, t), lerp3(p1, p2, t), t);
        rib.push(q);
      }
      for (let i = 0; i < 10; i++) add(rib[i], rib[i + 1], 0.9, 0.4, [sz, 0, -sx], tc + i * 0.4);
      ribs.push(rib);
    }
    for (const i of [3, 6, 9]) for (let r = 0; r < 4; r++) {
      const order = [0, 1, 3, 2];
      add(ribs[order[r]][i], ribs[order[(r + 1) % 4]][i], 0.4, 0.2, UP, tc + 5);
    }
    // the lantern: platform, glazed drum, dome, and the flagpole
    const tl = dayOf(1889, 3, 25);
    add([-rl - 0.4, yl, 0], [rl + 0.4, yl, 0], 2 * rl + 0.8, 0.3, UP, tl, 'solid', 'deck');
    const R = 1.8, segs = 10;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0 = [R * Math.cos(a0), yl + 3.2, R * Math.sin(a0)], p1 = [R * Math.cos(a1), yl + 3.2, R * Math.sin(a1)];
      add(p0, p1, 5.6, 0.08, [Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)], tl + 2, 'glass', 'glass');
      add([R * Math.cos(a0), yl + 0.3, R * Math.sin(a0)], [R * Math.cos(a0), yl + 6.1, R * Math.sin(a0)], 0.14, 0.14, [1, 0, 0], tl + 1, 'solid', 'iron');
      add([R * Math.cos(a0), yl + 6.1, R * Math.sin(a0)], [0, DIM.top, 0], 0.18, 0.12, [Math.cos(a0), 0, Math.sin(a0)], tl + 3, 'solid', 'iron');
    }
    add([0, DIM.top - 0.2, 0], [0, DIM.flag, 0], 0.2, 0.2, [1, 0, 0], dayOf(1889, 3, 30), 'solid', 'iron');
  }

  // relative amount of iron in each member, for the running count of parts
  let total = 0;
  for (const m of M) { m.iron = m.mat === 'iron' || m.mat === 'cast' || m.mat === 'deck' ? len(sub(m.b, m.a)) * (m.w + m.d) * (m.kind === 'lattice' ? 0.35 : 1) : 0; total += m.iron; }
  for (const m of M) m.iron /= total || 1;
  return M;
}
