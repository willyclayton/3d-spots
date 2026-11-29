// Plants: juniper and low shrubs scattered on the gentler ground, oleander
// and tamarisk in the valley floors and along the Wadi Musa. Kept off the
// paths and out of the carved spaces.
import * as THREE from 'three';
import { mulberry32, fbm2 } from '../../shared/engine/util.js';

export function buildPlants(terrain, quality, avoid = () => false) {
  const rnd = mulberry32(31);
  const n = quality === 'low' ? 700 : quality === 'medium' ? 1500 : 2400;
  const shrubs = [], trees = [];
  for (let k = 0; k < n * 10 && shrubs.length + trees.length < n; k++) {
    const x = -2100 + rnd() * 4300, z = -2050 + rnd() * 2450;
    // patchy: more where the noise says, and on the valley floors
    if (fbm2(x / 140, z / 140, 3, 3) < 0.42 + rnd() * 0.2) continue;
    const f = terrain.voidDist(x, z);
    if (f !== null && f < 3) continue;
    if (terrain.paths.dist(x, z) < 3 || avoid(x, z)) continue;
    const h = terrain.heightMesh(x, z);
    const sl = Math.hypot(terrain.heightMesh(x + 3, z) - h, terrain.heightMesh(x, z + 3) - h) / 3;
    if (sl > 0.45) continue;
    const rock = terrain.rockiness(x, z, h);
    if (rock > 0.85 && rnd() < 0.8) continue;
    const valley = 1 - rock;
    if (valley > 0.7 && rnd() < 0.25) trees.push([x, h, z, 2.6 + rnd() * 2.2]);
    else shrubs.push([x, h, z, 0.5 + rnd() * (valley > 0.5 ? 1.4 : 0.9)]);
  }
  const group = new THREE.Group(); group.name = 'plants';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  // shrubs: a squashed, lumpy blob
  {
    const g = new THREE.IcosahedronGeometry(1, quality === 'high' ? 1 : 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.35 * Math.abs(Math.sin(p.getX(i) * 5.1 + p.getZ(i) * 3.7)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.62 + 0.45, p.getZ(i) * k); }
    g.computeVertexNormals();
    const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), shrubs.length);
    shrubs.forEach(([x, y, z, s], i) => {
      q.setFromAxisAngle(up, rnd() * 6.28);
      im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y - 0.15, z), q, new THREE.Vector3(s * (0.9 + rnd() * 0.4), s, s * (0.9 + rnd() * 0.4))));
      im.setColorAt(i, col.setHSL(0.2 + rnd() * 0.07, 0.22 + rnd() * 0.18, 0.2 + rnd() * 0.1));
    });
    im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); im.name = 'shrubs';
    group.add(im);
  }
  // trees: a short trunk and a broad crown
  {
    const trunk = new THREE.CylinderGeometry(0.12, 0.2, 1.6, 5); trunk.translate(0, 0.8, 0);
    const crown = new THREE.IcosahedronGeometry(1, 1); crown.scale(1.2, 0.8, 1.2); crown.translate(0, 2.1, 0);
    for (const g of [trunk, crown]) { g.deleteAttribute('uv'); }
    const tc = new THREE.Color(0x5c4632), cc = new THREE.Color(0x3f5226);
    const paint = (g, c) => { const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
    const geo = mergeTwo(paint(trunk, tc), paint(crown, cc));
    const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, vertexColors: true }), trees.length);
    trees.forEach(([x, y, z, s], i) => {
      q.setFromAxisAngle(up, rnd() * 6.28);
      im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y - 0.1, z), q, new THREE.Vector3(s, s * (0.8 + rnd() * 0.4), s)));
      im.setColorAt(i, col.setHSL(0.18 + rnd() * 0.08, 0.2 + rnd() * 0.2, 0.7 + rnd() * 0.3));
    });
    im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); im.name = 'trees';
    group.add(im);
  }
  return group;
}

function mergeTwo(a, b) {
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) {
    const A = a.attributes[k].array, B = b.attributes[k].array, out = new Float32Array(A.length + B.length);
    out.set(A); out.set(B, A.length);
    g.setAttribute(k, new THREE.BufferAttribute(out, 3));
  }
  return g;
}
