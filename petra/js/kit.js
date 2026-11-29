// A kit for carving classical façades into the rock: the Nabataean
// adaptation of Hellenistic architecture (Alexandrian baroque): columns,
// half and quarter columns, pilasters, entablatures, pediments whole and
// broken, the tholos (a round kiosk under a conical roof) with its urn, door
// frames, crow-step crowns. Geometry is made in a façade's own frame (x
// across, to the right as you face it; y up; z out of the rock) and merged.
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

export class Carver {
  constructor() { this.parts = []; this.m = new THREE.Matrix4(); }
  // add a geometry (in façade coordinates)
  add(g) {
    g.deleteAttribute('uv');
    const n = g.index ? g.toNonIndexed() : g;
    if (!n.attributes.normal) n.computeVertexNormals();
    this.parts.push(n);
    return this;
  }
  box(x0, x1, y0, y1, z0, z1) {
    if (x1 - x0 < 1e-3 || y1 - y0 < 1e-3 || z1 - z0 < 1e-3) return this;
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return this.add(g);
  }
  // a turned profile [[r, y], ...] about (x, z); arc: 1 full, 0.5 half (facing +z)...
  lathe(x, z, prof, arc = 1, seg = 18) {
    const pts = prof.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.001), y));
    const len = arc * Math.PI * 2;
    // three.js lathes about y starting at +z when phiStart = 0: centre the arc on +z
    const g = new THREE.LatheGeometry(pts, Math.max(6, Math.round(seg * arc)), -len / 2, len);
    g.translate(x, 0, z);
    return this.add(g);
  }
  // a column: base, shaft with a little entasis, capital. engaged: 1 free,
  // 0.5 half column, 0.25 quarter
  column(x, z, y0, h, r, { cap = 'corinthian', engaged = 1, seg = 16 } = {}) {
    const capH = cap === 'corinthian' ? r * 2.3 : cap === 'nabataean' ? r * 1.4 : r * 0.9;
    const baseH = r * 0.7, sh = h - capH - baseH;
    if (engaged === 1) this.box(x - r * 1.35, x + r * 1.35, y0, y0 + baseH * 0.45, z - r * 1.35, z + r * 1.35);
    else this.box(x - r * 1.35, x + r * 1.35, y0, y0 + baseH * 0.45, z - 0.05, z + r * 1.35);
    const prof = [[r * 1.25, y0 + baseH * 0.45], [r * 1.22, y0 + baseH * 0.7], [r * 1.05, y0 + baseH * 0.8], [r * 1.12, y0 + baseH], [r, y0 + baseH]];
    for (let i = 1; i <= 6; i++) { const t = i / 6; prof.push([r * (1 - 0.12 * t * t), y0 + baseH + sh * t]); }
    const yc = y0 + baseH + sh;
    if (cap === 'corinthian') prof.push([r * 0.92, yc + capH * 0.05], [r * 1.05, yc + capH * 0.35], [r * 1.3, yc + capH * 0.7], [r * 1.5, yc + capH * 0.82], [0.01, yc + capH * 0.82]);
    else if (cap === 'nabataean') prof.push([r * 0.95, yc + capH * 0.1], [r * 1.4, yc + capH * 0.75], [0.01, yc + capH * 0.75]);
    else prof.push([r * 1.05, yc + capH * 0.2], [r * 1.25, yc + capH * 0.6], [0.01, yc + capH * 0.6]);
    this.lathe(x, z, prof, engaged, seg);
    // the abacus (square slab on top)
    const a = cap === 'corinthian' ? r * 1.65 : r * 1.5, top = y0 + h;
    const ab = engaged === 1 ? [z - a, z + a] : [z - 0.05, z + a];
    this.box(x - a, x + a, top - (h - (yc + capH * (cap === 'corinthian' ? 0.82 : cap === 'nabataean' ? 0.75 : 0.6) - y0)), top, ab[0], ab[1]);
    // Nabataean "horned" capitals: the four corners rise
    if (cap === 'nabataean') for (const sx of [-1, 1]) this.box(x + sx * a - (sx > 0 ? r * 0.4 : 0), x + sx * a + (sx < 0 ? r * 0.4 : 0), top - r * 0.9, top, ab[0], ab[1]);
    return this;
  }
  pilaster(x, z, y0, h, w, d = 0.35) {
    this.box(x - w / 2 - 0.08, x + w / 2 + 0.08, y0, y0 + 0.35, z, z + d + 0.08);
    this.box(x - w / 2, x + w / 2, y0, y0 + h, z, z + d);
    this.box(x - w / 2 - 0.12, x + w / 2 + 0.12, y0 + h - w * 0.5, y0 + h, z, z + d + 0.12);
    return this;
  }
  // an entablature: architrave, frieze, cornice (projecting)
  entablature(x0, x1, y, h, z0, z1, proj = 0.45) {
    this.box(x0, x1, y, y + h * 0.33, z0, z1);
    this.box(x0 - 0.05, x1 + 0.05, y + h * 0.33, y + h * 0.66, z0, z1 - 0.06);
    this.box(x0 - proj * 0.5, x1 + proj * 0.5, y + h * 0.66, y + h * 0.82, z0, z1 + proj * 0.5);
    this.box(x0 - proj, x1 + proj, y + h * 0.82, y + h, z0, z1 + proj);
    return this;
  }
  // a triangular pediment over x0..x1 from y, rising h; z0..z1 deep
  pediment(x0, x1, y, h, z0, z1, { left = true, right = true } = {}) {
    const xm = (x0 + x1) / 2;
    const pts = [];
    if (left && right) pts.push([x0, y], [x1, y], [xm, y + h]);
    else if (left) pts.push([x0, y], [xm, y], [xm, y + h]);
    else pts.push([xm, y], [x1, y], [xm, y + h]);
    const sh = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: z1 - z0, bevelEnabled: false });
    g.translate(0, 0, z0);
    this.add(g);
    // raking cornices
    const slope = Math.atan2(h, (x1 - x0) / 2), len = Math.hypot(h, (x1 - x0) / 2) + 0.6;
    for (const sd of [-1, 1]) {
      if ((sd < 0 && !left) || (sd > 0 && !right)) continue;
      const c = new THREE.BoxGeometry(len, 0.45, z1 - z0 + 0.6);
      c.rotateZ(-sd * slope);
      c.translate(xm + sd * (x1 - x0) / 4, y + h / 2 + 0.2, (z0 + z1) / 2 + 0.3);
      this.add(c);
    }
    return this;
  }
  // a round kiosk: drum, columns round the front, entablature, conical roof,
  // capital and urn on top
  tholos(x, z, y, { r, colH, cols = 6, entH = 1.4, roofH = 3.5, urnH = 3.5, colR = 0.42, cap = 'corinthian' }) {
    this.lathe(x, z, [[r * 0.82, y], [r * 0.82, y + colH]], 1, 28);                    // drum (the cella)
    for (let i = 0; i < cols; i++) {
      const a = -Math.PI / 2 + (Math.PI * (i + 0.5)) / cols;                             // round the front half
      this.column(x + Math.sin(a) * r, z + Math.cos(a) * r, y, colH, colR, { cap });
    }
    const ye = y + colH;
    this.lathe(x, z, [[r + 0.3, ye], [r + 0.3, ye + entH * 0.6], [r + 0.7, ye + entH * 0.75], [r + 0.75, ye + entH], [0.01, ye + entH]], 1, 28);
    this.lathe(x, z, [[r + 0.5, ye + entH], [r * 0.3, ye + entH + roofH * 0.85], [0.6, ye + entH + roofH], [0.01, ye + entH + roofH]], 1, 24);
    const yt = ye + entH + roofH;
    this.urn(x, z, yt, urnH);
    return this;
  }
  urn(x, z, y, h) {
    const w = h * 0.36;
    return this.lathe(x, z, [[w * 0.9, y], [w * 0.9, y + h * 0.12], [w * 0.55, y + h * 0.18], [w * 0.62, y + h * 0.3], [w, y + h * 0.55], [w * 0.75, y + h * 0.78], [w * 0.4, y + h * 0.86], [w * 0.55, y + h * 0.92], [w * 0.2, y + h], [0.01, y + h]], 1, 16);
  }
  // a door frame (the opening itself is cut through the rock: Voids.door)
  doorFrame(x, y, w, h, z, { pediment = false, arch = false } = {}) {
    const f = 0.55;
    this.box(x - w / 2 - f, x - w / 2, y, y + h, z, z + 0.25);
    this.box(x + w / 2, x + w / 2 + f, y, y + h, z, z + 0.25);
    this.box(x - w / 2 - f - 0.2, x + w / 2 + f + 0.2, y + h, y + h + 0.6, z, z + 0.4);
    if (pediment) this.pediment(x - w / 2 - f - 0.3, x + w / 2 + f + 0.3, y + h + 0.6, w * 0.35, z, z + 0.45);
    if (arch) this.lathe(x, z, [[w / 2 + f, y + h + 0.6], [w / 2 + f, y + h + 0.61]], 0.5, 16);
    return this;
  }
  // crow-step crown: n rows of steps rising to the middle of each merlon
  crowsteps(x0, x1, y, z0, z1, { step = 0.9, rows = 2, merlons = 2 } = {}) {
    const w = (x1 - x0) / merlons;
    for (let m = 0; m < merlons; m++) {
      const a = x0 + m * w;
      for (let r = 0; r < rows + 1; r++) {
        const inset = (w / 2) * (r / (rows + 1)) * 0.9;
        this.box(a + inset, a + w - inset, y + r * step, y + (r + 1) * step, z0, z1);
      }
    }
    return this;
  }
  // merge everything and place it: centre of the base of the back plane at
  // (cx, y, cz), facing (nx, nz)
  build(cx, y, cz, nx, nz) {
    if (!this.parts.length) return null;
    const g = BufferGeometryUtils.mergeGeometries(this.parts, false);
    this.m.makeBasis(new THREE.Vector3(nz, 0, -nx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz)).setPosition(cx, y, cz);
    g.applyMatrix4(this.m);
    g.computeBoundingSphere();
    return g;
  }
}

// façade coordinates -> world
export function toWorld(F, x, y, z) {
  return [F.cx + x * F.nz + z * F.nx, F.base + y, F.cz - x * F.nx + z * F.nz];
}
