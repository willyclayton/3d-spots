// The ground of Petra from the elevation model (tools/gen_terrain.py petra),
// shaped to read as sandstone at close range:
//   - rounded domes and stepped ledges on the rocky slopes (noise and
//     terracing, kept off the paths);
//   - the rock massifs the Siq and the façades are cut into, raised where the
//     30 m data has blurred them (`lifts`);
//   - inside a carved void (rockcut.js) the walking height is its floor.
// heightMesh(x, z) is the rock surface (drawn, with the voids cut away in the
// shader); heightAt(x, z) is where one stands.
import * as THREE from 'three';
import { HeightField, gridLines, gridGeometry, skirtGeometry } from '../../shared/engine/heightfield.js';
import { fbm2, smoothstep, clamp } from '../../shared/engine/util.js';
import { HEIGHTMAP, SITE, PATHS } from './data/site.js';
import { sampleGrid } from './rockcut.js';

// distance to the nearest walking route (a coarse hash of the segments)
class PathIndex {
  constructor(paths, cell = 40) {
    this.cell = cell; this.map = new Map();
    for (const pts of paths) for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const seg = [ax, az, bx, bz];
      for (let cx = Math.floor((Math.min(ax, bx) - 30) / cell); cx <= Math.floor((Math.max(ax, bx) + 30) / cell); cx++)
        for (let cz = Math.floor((Math.min(az, bz) - 30) / cell); cz <= Math.floor((Math.max(az, bz) + 30) / cell); cz++) {
          const k = cx * 100003 + cz;
          if (!this.map.has(k)) this.map.set(k, []);
          this.map.get(k).push(seg);
        }
    }
  }
  dist(x, z) {
    const segs = this.map.get(Math.floor(x / this.cell) * 100003 + Math.floor(z / this.cell));
    if (!segs) return 99;
    let best = 99;
    for (const [ax, az, bx, bz] of segs) {
      const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / L2, 0, 1);
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
    return best;
  }
}

export class Terrain {
  constructor() {
    this.hf = new HeightField({ cx: HEIGHTMAP.cx, cz: HEIGHTMAP.cz, size: HEIGHTMAP.size, baseASL: SITE.baseASL, enc: HEIGHTMAP.enc });
    this.paths = new PathIndex(Object.values(PATHS));
    this.lifts = [];          // (x, z, h) -> raised height or -Infinity
    this.flats = [];          // (x, z, h) -> { h, w } a level to blend towards (forecourts, the theatre's bowl)
    this.voids = null; this.grids = [];
  }
  async load(url) { await this.hf.load(url); this.floorField(); return this; }

  // the valley floor round about: the lowest ground within ~120 m (a min
  // filter on the model, then smoothed); rock stands above it
  floorField() {
    const { res: n, data } = this.hf, r = 15;
    const tmp = new Float32Array(n * n), out = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let m = Infinity; for (let k = Math.max(0, i - r); k <= Math.min(n - 1, i + r); k++) m = Math.min(m, data[j * n + k]); tmp[j * n + i] = m; }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { let m = Infinity; for (let k = Math.max(0, j - r); k <= Math.min(n - 1, j + r); k++) m = Math.min(m, tmp[k * n + i]); out[j * n + i] = m; }
    this.floorHF = new HeightField({ cx: this.hf.cx, cz: this.hf.cz, size: this.hf.size });
    this.floorHF.data = out; this.floorHF.res = n;
  }
  rockiness(x, z, h) { return smoothstep(8, 26, h - this.floorHF.at(x, z) - 6); }

  dem(x, z) { return this.hf.at(x, z); }

  // rock surface before lifts: the model plus domes and ledges away from paths
  natural(x, z) {
    const h = this.hf.at(x, z);
    const e = 10;
    const sl = Math.hypot(this.hf.at(x + e, z) - this.hf.at(x - e, z), this.hf.at(x, z + e) - this.hf.at(x, z - e)) / (2 * e);
    const pd = this.paths.dist(x, z);
    const keep = smoothstep(10, 40, pd);                         // walking routes stay as they are
    const rocky = smoothstep(0.1, 0.32, sl) * keep;
    if (rocky < 0.01) return h + (fbm2(x / 40, z / 40, 3, 5) - 0.5) * 1.2 * keep;
    // rounded domes (billows) and finer roughness
    const b = 1 - Math.abs(fbm2(x / 70, z / 70, 3, 11) * 2 - 1);
    let r = h + rocky * (9 * (b - 0.5) + 3 * (fbm2(x / 17, z / 17, 3, 23) - 0.5));
    // ledges: step the slope into near-vertical risers and sloping treads
    const S = 8 + 7 * fbm2(x / 260, z / 260, 2, 31), q = r / S, k = Math.floor(q), f = q - k;
    const stepped = (k + smoothstep(0.5, 0.9, f)) * S;
    r += (stepped - r) * 0.4 * rocky;
    return r;
  }

  heightMesh(x, z) {
    let h = this.natural(x, z);
    for (const L of this.lifts) { const v = L(x, z, h); if (v > h) h = v; }
    for (const F of this.flats) { const v = F(x, z, h); if (v) h = h + (v.h - h) * v.w; }
    return h;
  }

  // where one stands: the floor of a void, else the rock surface. For the
  // camera (detail = false) the floor reaches a little into the rock round
  // a void: there the camera is pushed back sideways (keepOut) rather than
  // thrown up on to the cliff top
  heightAt(x, z, detail = true) {
    const f = this.voidDist(x, z);
    if (f !== null && f < (detail === false ? 9 : -0.25)) return this.voids.floor(x, z);
    return this.heightMesh(x, z);
  }
  voidDist(x, z) {
    for (const G of this.grids) {
      if (x < G.x0 || z < G.z0 || x > G.x0 + (G.nx - 1) * G.res || z > G.z0 + (G.nz - 1) * G.res) continue;
      return sampleGrid(G, x, z);
    }
    return null;
  }
  // a camera inside the rock near a void slides back into it
  keepOut(p, margin = 1.2) {
    const f = this.voidDist(p.x, p.z);
    if (f === null || f < -margin || f > 9) return;
    if (p.y > this.heightMesh(p.x, p.z) + 0.5) return;               // above the rim: in the open
    const e = 0.7;
    let gx = (this.voidDist(p.x + e, p.z) ?? f) - (this.voidDist(p.x - e, p.z) ?? f);
    let gz = (this.voidDist(p.x, p.z + e) ?? f) - (this.voidDist(p.x, p.z - e) ?? f);
    const l = Math.hypot(gx, gz) || 1; gx /= l; gz /= l;
    const push = f + margin;
    p.x -= gx * push; p.z -= gz * push;
  }

  build(quality = 'high') {
    const fine = quality === 'low' ? 12 : quality === 'medium' ? 8 : 6;
    const xs = gridLines(-3070, 3070, -2150, 1900, fine);
    const zs = gridLines(-3670, 2470, -2000, 400, fine);
    const g = gridGeometry(xs, zs, (x, z) => this.heightMesh(x, z));
    const sg = skirtGeometry(xs, zs, (x, z) => this.heightMesh(x, z), { center: [0, -600], yFar: () => 150 });
    const n = sg.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
    for (const geo of [g, sg]) {
      const p = geo.attributes.position, a = new Float32Array(p.count), o = new Float32Array(p.count).fill(1);
      for (let i = 0; i < p.count; i++) a[i] = this.rockiness(p.getX(i), p.getZ(i), p.getY(i));
      geo.setAttribute('aRocky', new THREE.BufferAttribute(a, 1));
      geo.setAttribute('aAO', new THREE.BufferAttribute(o, 1));
    }
    // hollows and the feet of slopes see less sky: compare each point with
    // the ground two grid steps round it
    {
      const nx = xs.length, nz = zs.length, P = g.attributes.position.array, o = g.attributes.aAO.array;
      const Y = (i, j) => P[(Math.min(nz - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))) * 3 + 1];
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const h = Y(i, j), avg = (Y(i - 2, j) + Y(i + 2, j) + Y(i, j - 2) + Y(i, j + 2)) / 4;
        o[j * nx + i] = Math.min(1, Math.max(0.5, 1 - 0.03 * Math.max(0, avg - h) + 0.01 * Math.max(0, h - avg)));
      }
    }
    return { geometry: g, skirt: sg };
  }
}

// a massif raised round a corridor: at least floor(s) + depth(s) near it,
// falling away with distance from its edge
export function corridorLift(prim, depth, { shoulder = 8, fall = 0.7 } = {}) {
  return (x, z) => {
    if (x < prim.x0 - 60 || x > prim.x1 + 60 || z < prim.z0 - 60 || z > prim.z1 + 60) return -Infinity;
    const [d, s] = prim.near(x, z);
    if (d === Infinity) return -Infinity;
    const e = d - prim.hw(s);
    return prim.floorS(s) + depth(s) - fall * Math.max(0, e - shoulder);
  };
}

// rock behind a cliff face cut for a façade: a rounded dome, its top `over`
// metres above the façade, falling away to the sides and back
export function domeLift({ cx, cz, nx, nz, width, base, height }, { niche = 0, over = 20, side = 45, back = 120 } = {}) {
  const Ru = width / 2 + side, H = height + over;
  return (x, z) => {
    const dx = x - cx, dz = z - cz;
    const u = dx * nz - dz * nx, dep = niche - (dx * nx + dz * nz);
    if (dep < -1.5 || dep > back || Math.abs(u) > Ru) return -Infinity;
    const q = (u / Ru) ** 2;
    // the cliff climbs on back into the mountain (the model takes over where
    // it is higher), and falls away to the sides
    const n = fbm2(x / 31, z / 31, 3, 7) - 0.5;
    const sideF = Math.pow(1 - q, 0.55), backF = 1 - smoothstep(back * 0.7, back, dep);
    return base + (H + 0.32 * Math.max(0, dep)) * sideF * backF + n * 9 * Math.min(1, q * 3 + Math.max(0, dep) / 40);
  };
}

// rock behind a façade: up to its top and more, across its width and beyond
export function facadeLift({ cx, cz, nx, nz, width, base, height }, { over = 7, side = 18, back = 70 } = {}) {
  return (x, z) => {
    const dx = x - cx, dz = z - cz;
    const u = Math.abs(dx * -nz + dz * nx), w = -(dx * nx + dz * nz);         // w: depth into the rock
    if (w < -3 || w > back || u > width / 2 + side + 40) return -Infinity;
    return base + height + over - 0.55 * Math.max(0, u - width / 2 - side * 0.4) - 0.3 * Math.max(0, w - 15) - (w < 0 ? 0 : 0);
  };
}

// level the ground towards h within a rectangle in front of a façade
export function forecourtFlat({ cx, cz, nx, nz, width, depth, h, blend = 10 }) {
  return (x, z) => {
    const dx = x - cx, dz = z - cz;
    const u = Math.abs(dx * -nz + dz * nx), w = dx * nx + dz * nz;
    if (w < -2 || w > depth + blend || u > width / 2 + blend) return null;
    const k = (1 - smoothstep(width / 2, width / 2 + blend, u)) * (1 - smoothstep(depth, depth + blend, w));
    return k > 0 ? { h, w: k } : null;
  };
}
