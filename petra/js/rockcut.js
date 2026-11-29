// Rock-cut space. Petra is carved, not built: the Siq is a crack in the
// sandstone, the façades are cut back into cliffs, the theatre is scooped
// out of a hillside. So the open spaces are described as voids, in plan, by
// signed distance (negative inside): winding corridors, polygons, boxes.
// From them, for each region of the map:
//   - the walls: the void's outline (marching squares on a 1 m grid),
//     extruded from the floor up to the terrain above, worn by noise (never
//     into the walkway near the ground), flat where a façade is carved;
//   - the floor;
//   - a mask that cuts the terrain mesh away over the void (atlas texture);
//   - heights for walking: the void's floor inside it.
import * as THREE from 'three';
import { clamp, smoothstep } from '../../shared/engine/util.js';

// ------------------------------------------------------------ 3D noise --
function hash3(x, y, z) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function vnoise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (i, j, k) => hash3(xi + i, yi + j, zi + k);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1;
}
export function fbm3(x, y, z, oct = 3) {
  let a = 0, s = 1, n = 0;
  for (let i = 0; i < oct; i++) { a += s * vnoise3(x, y, z); n += s; s *= 0.5; x *= 2.03; y *= 2.03; z *= 2.03; }
  return a / n;
}

// ------------------------------------------------------- the voids ------
export class Voids {
  constructor() { this.prims = []; this.facades = []; this.doors = []; }

  // a winding corridor along pts; hw(s) half-width, floor(s) height, s in metres
  corridor(pts, { hw, floor, id, grooves = false }) {
    const seg = [];
    let s = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      seg.push({ ax, az, bx, bz, L, s0: s });
      s += L;
    }
    let hwMax = 0;
    for (let t = 0; t <= s; t += 2) hwMax = Math.max(hwMax, hw(t));
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    const pad = hwMax + 14;
    const p = {
      id, kind: 'corridor', seg, length: s, hw, floorS: floor, grooves,
      x0: Math.min(...xs) - pad, x1: Math.max(...xs) + pad, z0: Math.min(...zs) - pad, z1: Math.max(...zs) + pad,
      // nearest point on the line: [distance, s]
      near(x, z) {
        let best = Infinity, bs = 0;
        for (const g of seg) {
          if (x < Math.min(g.ax, g.bx) - pad || x > Math.max(g.ax, g.bx) + pad || z < Math.min(g.az, g.bz) - pad || z > Math.max(g.az, g.bz) + pad) continue;
          const dx = g.bx - g.ax, dz = g.bz - g.az;
          const t = clamp(((x - g.ax) * dx + (z - g.az) * dz) / (g.L * g.L), 0, 1);
          const d = Math.hypot(x - g.ax - dx * t, z - g.az - dz * t);
          if (d < best) { best = d; bs = g.s0 + t * g.L; }
        }
        return [best, bs];
      },
      f(x, z) { const [d, ss] = this.near(x, z); return d === Infinity ? 99 : d - hw(ss); },
      floor(x, z) { const [, ss] = this.near(x, z); return floor(ss); },
    };
    this.prims.push(p);
    return p;
  }

  // a convex polygon (any winding) with a level floor
  polygon(poly, floorY, id) {
    const xs = poly.map((q) => q[0]), zs = poly.map((q) => q[1]);
    const n = poly.length;
    // signed area -> orientation
    let A = 0; for (let i = 0; i < n; i++) { const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % n]; A += ax * bz - bx * az; }
    const sg = Math.sign(A);
    const p = {
      id, kind: 'polygon', poly,
      x0: Math.min(...xs) - 14, x1: Math.max(...xs) + 14, z0: Math.min(...zs) - 14, z1: Math.max(...zs) + 14,
      f(x, z) {
        let m = -Infinity;
        for (let i = 0; i < n; i++) {
          const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % n];
          const L = Math.hypot(bx - ax, bz - az);
          // outward normal for this orientation
          const nx = sg * (bz - az) / L, nz = -sg * (bx - ax) / L;
          m = Math.max(m, (x - ax) * nx + (z - az) * nz);
        }
        return m;
      },
      floor: typeof floorY === 'function' ? floorY : () => floorY,
    };
    this.prims.push(p);
    return p;
  }

  // an oriented box: centre, facing direction (nx, nz) (from the rock into the
  // open), width across it, depth along it
  box(cx, cz, nx, nz, width, depth, floorY, id) {
    const ux = -nz, uz = nx, a = width / 2, b = depth / 2;
    const r = Math.hypot(a, b) + 14;
    const p = {
      id, kind: 'box', cx, cz, nx, nz,
      x0: cx - r, x1: cx + r, z0: cz - r, z1: cz + r,
      f(x, z) {
        const dx = x - cx, dz = z - cz;
        const qu = Math.abs(dx * ux + dz * uz) - a, qn = Math.abs(dx * nx + dz * nz) - b;
        return Math.max(qu, qn);
      },
      floor: typeof floorY === 'function' ? floorY : () => floorY,
    };
    this.prims.push(p);
    return p;
  }

  // a façade carved in a wall: walls stay flat (no wear) across it, up to its top
  facade({ cx, cz, nx, nz, width, base, height }) { this.facades.push({ cx, cz, nx, nz, width, base, height }); }
  // a doorway through the rock (the wall is cut away there): centre of the
  // sill, facing, width, height, depth of the cut
  door({ cx, cz, nx, nz, width, base, height, depth = 1.5 }) { this.doors.push({ cx, cz, nx, nz, width, base, height, depth }); }

  f(x, z) {
    let m = 99;
    for (const p of this.prims) if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1) m = Math.min(m, p.f(x, z));
    return m;
  }
  // the primitive the point is deepest inside
  deepest(x, z) {
    let m = Infinity, best = null;
    for (const p of this.prims) {
      if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue;
      const v = p.f(x, z);
      if (v < m) { m = v; best = p; }
    }
    return best;
  }
  // the floor of the primitive the point is deepest inside
  floor(x, z) {
    let m = Infinity, fl = 0;
    for (const p of this.prims) {
      if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue;
      const v = p.f(x, z);
      if (v < m) { m = v; fl = p.floor(x, z); }
    }
    return fl;
  }
  facadeAt(x, z, y) {
    for (const F of this.facades) {
      const dx = x - F.cx, dz = z - F.cz;
      const u = Math.abs(dx * -F.nz + dz * F.nx), w = Math.abs(dx * F.nx + dz * F.nz);
      if (u < F.width / 2 + 0.6 && w < 2.5 && y < F.base + F.height + 0.5) return 1;
    }
    return 0;
  }
}

// --------------------------------------------------------- the regions --
// Sample the voids on a grid over each region, then build its walls and
// floor. `terrain.heightMesh(x, z)` is the rock surface above.
export function buildRock(voids, regions, terrain, { res = 1, rockMat, floorMat, quality = 'high' }) {
  const group = new THREE.Group(); group.name = 'rockcut';
  const grids = [];
  for (const R of regions) {
    const nx = Math.ceil((R.x1 - R.x0) / res) + 1, nz = Math.ceil((R.z1 - R.z0) / res) + 1;
    const F = new Float32Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) F[j * nx + i] = voids.f(R.x0 + i * res, R.z0 + j * res);
    const G = { ...R, nx, nz, res, F };
    grids.push(G);
    const walls = buildWalls(G, voids, terrain, quality);
    if (walls) { const m = new THREE.Mesh(walls, rockMat); m.castShadow = m.receiveShadow = true; m.name = `walls-${R.id}`; group.add(m); }
    const floor = buildFloor(G, voids, terrain);
    if (floor) { const m = new THREE.Mesh(floor, floorMat); m.receiveShadow = true; m.name = `floor-${R.id}`; group.add(m); }
  }
  return { group, grids, mask: buildMask(grids) };
}

// the distance field at (x, z) from a region grid (bilinear), or null outside
export function sampleGrid(G, x, z) {
  const fx = (x - G.x0) / G.res, fz = (z - G.z0) / G.res;
  if (fx < 0 || fz < 0 || fx > G.nx - 1.001 || fz > G.nz - 1.001) return null;
  const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j, k = j * G.nx + i, F = G.F;
  return (F[k] * (1 - tx) + F[k + 1] * tx) * (1 - tz) + (F[k + G.nx] * (1 - tx) + F[k + G.nx + 1] * tx) * tz;
}

// marching squares: closed loops of the f = 0 outline
function contours(G) {
  const { nx, nz, F, x0, z0, res } = G;
  const ex = (i, j) => { const a = F[j * nx + i], b = F[j * nx + i + 1]; const t = a / (a - b); return [x0 + (i + t) * res, z0 + j * res]; };
  const ez = (i, j) => { const a = F[j * nx + i], b = F[(j + 1) * nx + i]; const t = a / (a - b); return [x0 + i * res, z0 + (j + t) * res]; };
  const pt = new Map(), adj = new Map();
  const key = (type, i, j) => (j * nx + i) * 2 + type;
  const link = (a, b) => { (adj.get(a) || adj.set(a, []).get(a)).push(b); (adj.get(b) || adj.set(b, []).get(b)).push(a); };
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = F[j * nx + i] < 0, b = F[j * nx + i + 1] < 0, c = F[(j + 1) * nx + i + 1] < 0, d = F[(j + 1) * nx + i] < 0;
    const code = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0);
    if (code === 0 || code === 15) continue;
    const top = key(0, i, j), bot = key(0, i, j + 1), lef = key(1, i, j), rig = key(1, i + 1, j);
    const P = (k) => { if (!pt.has(k)) { const type = k % 2, cell = (k - type) / 2, ci = cell % nx, cj = (cell - ci) / nx; pt.set(k, type === 0 ? ex(ci, cj) : ez(ci, cj)); } return k; };
    const S = [[], [lef, top], [top, rig], [lef, rig], [rig, bot], null, [top, bot], [lef, bot], [bot, lef], [top, bot], null, [rig, bot], [lef, rig], [top, rig], [lef, top], []][code];
    if (code === 5) { link(P(lef), P(top)); link(P(rig), P(bot)); continue; }
    if (code === 10) { link(P(top), P(rig)); link(P(bot), P(lef)); continue; }
    if (S && S.length) link(P(S[0]), P(S[1]));
  }
  const seen = new Set(), loops = [];
  for (const start of adj.keys()) {
    if (seen.has(start)) continue;
    const loop = [start]; seen.add(start);
    let prev = null, cur = start;
    for (;;) {
      const nb = (adj.get(cur) || []).filter((k) => k !== prev && (!seen.has(k) || (k === start && loop.length > 2)));
      if (!nb.length) break;
      const nxt = nb[0];
      if (nxt === start) break;
      seen.add(nxt); loop.push(nxt); prev = cur; cur = nxt;
    }
    if (loop.length > 6) loops.push(loop.map((k) => pt.get(k)));
  }
  return loops;
}

function resampleLoop(pts, ds) {
  const n = pts.length, L = [0];
  for (let i = 1; i <= n; i++) { const a = pts[i - 1], b = pts[i % n]; L.push(L[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const total = L[n], m = Math.max(8, Math.round(total / ds)), out = [];
  let j = 0;
  for (let k = 0; k < m; k++) {
    const s = (total * k) / m;
    while (L[j + 1] < s) j++;
    const a = pts[j], b = pts[(j + 1) % n], t = (s - L[j]) / Math.max(1e-6, L[j + 1] - L[j]);
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

// heights of the rows of a wall column, in metres above the floor (the first
// rows pick out the water channel cut along the Siq)
const LOW_ROWS = [-0.7, 0, 0.35, 0.55, 0.6, 0.95, 1.0, 1.4, 2.0, 2.8];
const HIGH_ROWS = 13;

function buildWalls(G, voids, terrain, quality) {
  const loops = contours(G);
  if (!loops.length) return null;
  const pos = [], idx = [], ao = [];
  const ds = quality === 'low' ? 2.2 : 1.3;
  const grad = (x, z) => {
    const e = 0.6;
    const gx = (sampleGrid(G, x + e, z) ?? 99) - (sampleGrid(G, x - e, z) ?? 99), gz = (sampleGrid(G, x, z + e) ?? 99) - (sampleGrid(G, x, z - e) ?? 99);
    const l = Math.hypot(gx, gz) || 1;
    return [gx / l, gz / l];
  };
  for (const raw of loops) {
    const pts = resampleLoop(raw, ds);
    const n = pts.length;
    const base = pos.length / 3;
    let rows = 0;
    for (let c = 0; c < n; c++) {
      const [x, z] = pts[c];
      const [gx, gz] = grad(x, z);                        // into the rock
      const fl = voids.floor(x - gx * 0.8, z - gz * 0.8);
      const top = Math.max(fl + 0.05, terrain.heightMesh(x + gx * 2.5, z + gz * 2.5));
      // room across the void (for overhead bulges): march to the far wall
      let across = 30;
      for (let t = 1; t < 30; t += 1) { const v = sampleGrid(G, x - gx * t, z - gz * t); if (v === null || v > 0) { across = t; break; } }
      const H = top - fl;
      const ys = LOW_ROWS.filter((h) => h < H).map((h) => fl + h);
      const h0 = ys.length ? ys[ys.length - 1] - fl : 0;
      for (let r = 1; r <= HIGH_ROWS; r++) ys.push(fl + h0 + (H - h0) * Math.pow(r / HIGH_ROWS, 1.5));
      while (ys.length < LOW_ROWS.length + HIGH_ROWS) ys.push(top);
      rows = ys.length;
      for (let r = 0; r < rows; r++) {
        const y = ys[r], h = y - fl;
        let d = 0;
        if (H > 0.4) {
          const amp = Math.min(2.2, 0.25 + h * 0.06) * (1 - voids.facadeAt(x, z, y));
          d = amp * fbm3(x / 7.5, y / 5.5, z / 7.5, 3) + 0.8 * amp * fbm3(x / 2.2, y / 1.6, z / 2.2, 2) * 0.35;
          // big leans and bulges on tall walls
          if (h > 3) d += (1 - voids.facadeAt(x, z, y)) * Math.min(h - 3, 40) * 0.11 * fbm3(x / 38, y / 26, z / 38, 2);
          if (h < 2.6) d = Math.abs(d) * 0.5;                                // worn back near the ground, never into the path
          else d = Math.max(d, -0.33 * across + 0.2);                          // overhangs, but never closing the gap
          if (h > 0.5 && h < 1.0 && voids.grooveAt?.(x, z)) d += 0.32 * smoothstep(0.5, 0.6, h) * (1 - smoothstep(0.95, 1.0, h));
        }
        pos.push(x + gx * d, y, z + gz * d);
        // how much sky this point sees, between the walls: dark low in a narrow gorge
        const open = Math.atan2(across, Math.max(0.1, H - h)) / (Math.PI / 2);
        ao.push(0.25 + 0.75 * Math.pow(open, 0.7));
      }
      // the lip: over the edge of the cut in the terrain
      pos.push(x + gx * 3.2, top + 0.04, z + gz * 3.2);
      ao.push(1);
    }
    const R = rows + 1;
    // wind the quads to face the void: test the first one
    const p = (c, r) => (base + c * R + r) * 3;
    const a = p(0, 2), b = p(1, 2), cc = p(0, 3);
    const e1 = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]], e2 = [pos[cc] - pos[a], pos[cc + 1] - pos[a + 1], pos[cc + 2] - pos[a + 2]];
    const nrm = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const [gx, gz] = grad(pts[0][0], pts[0][1]);
    const flip = nrm[0] * gx + nrm[2] * gz > 0;               // the face should look away from the rock
    for (let c = 0; c < n; c++) {
      const c2 = (c + 1) % n;
      for (let r = 0; r < R - 1; r++) {
        const i00 = base + c * R + r, i10 = base + c2 * R + r, i01 = i00 + 1, i11 = i10 + 1;
        if (flip) idx.push(i00, i01, i10, i10, i01, i11); else idx.push(i00, i10, i01, i10, i11, i01);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aAO', new THREE.Float32BufferAttribute(ao, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// the floor: grid cells inside (or just outside) the void
function buildFloor(G, voids, terrain) {
  const { nx, nz, F, x0, z0, res } = G;
  const step = 2;                                 // cells of 2 m
  const pos = [], idx = [], ids = new Map(), ao = [];
  const vid = (i, j) => {
    const k = j * nx + i;
    if (ids.has(k)) return ids.get(k);
    const x = x0 + i * res, z = z0 + j * res;
    ids.set(k, pos.length / 3);
    const fl = voids.floor(x, z);
    pos.push(x, fl, z);
    // sky seen from the floor: the gap's width against the height of its walls
    const H = Math.max(0.1, terrain.heightMesh(x, z) - fl), w = Math.max(0, -F[k]) * 2 + 1;
    ao.push(0.28 + 0.72 * Math.pow(Math.atan2(w, H) / (Math.PI / 2), 0.7));
    return ids.get(k);
  };
  for (let j = 0; j + step < nz; j += step) for (let i = 0; i + step < nx; i += step) {
    const m = Math.min(F[j * nx + i], F[j * nx + i + step], F[(j + step) * nx + i], F[(j + step) * nx + i + step]);
    if (m > 1.2) continue;
    { const cxm = x0 + (i + step / 2) * res, czm = z0 + (j + step / 2) * res, p = voids.deepest(cxm, czm); if (p && (p.noFloorAt ? p.noFloorAt(cxm, czm) : p.noFloor)) continue; }
    const a = vid(i, j), b = vid(i + step, j), c = vid(i, j + step), d = vid(i + step, j + step);
    idx.push(a, c, b, b, c, d);
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aAO', new THREE.Float32BufferAttribute(ao, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// all region grids packed into one texture (shelf packing): the terrain
// shader looks up the distance and discards the ground over the void
function buildMask(grids) {
  const W = 2048;
  let x = 0, y = 0, rowH = 0;
  const place = [];
  for (const G of grids) {
    if (x + G.nx > W) { x = 0; y += rowH + 1; rowH = 0; }
    place.push([x, y]); x += G.nx + 1; rowH = Math.max(rowH, G.nz);
  }
  const H = THREE.MathUtils.ceilPowerOfTwo(y + rowH + 1);
  const data = new Uint8Array(W * H).fill(255);
  grids.forEach((G, k) => {
    const [ox, oy] = place[k];
    for (let j = 0; j < G.nz; j++) for (let i = 0; i < G.nx; i++) data[(oy + j) * W + ox + i] = clamp(Math.round(G.F[j * G.nx + i] * 16 + 128), 0, 255);
  });
  const tex = new THREE.DataTexture(data, W, H, THREE.RedFormat, THREE.UnsignedByteType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  // per region: world rect and texel rect
  const rects = grids.map((G, k) => ({
    world: new THREE.Vector4(G.x0, G.z0, G.x0 + (G.nx - 1) * G.res, G.z0 + (G.nz - 1) * G.res),
    uv: new THREE.Vector4((place[k][0] + 0.5) / W, (place[k][1] + 0.5) / H, (place[k][0] + G.nx - 0.5) / W, (place[k][1] + G.nz - 0.5) / H),
  }));
  return { tex, rects };
}
