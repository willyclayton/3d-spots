// Trees: the ones on the map, plus the lawns, woods and streets of today
// planted at the density they have now. Atlanta's canopy grew with the
// campus, so each tree comes in over the first decades (a tree's year is a
// spread between 1885 and 1960, not a record) and grows for fifteen years.
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../shared/engine/util.js';
import { BUILD } from './buildings.js';
import { inRing } from './catalog.js';

export function buildTrees({ osm, terrain, blocked, quality }) {
  const S = osm.scale, rnd = mulberry32(1888);
  const pts = [];
  const okAt = (x, z) => !blocked(x, z);
  for (const [x, z] of osm.trees) pts.push([x / S, z / S, 1]);
  // lawns and woods
  const dens = { grass: 1 / 420, wood: 1 / 55, shrub: 1 / 160 };
  for (const a of osm.areas) {
    const d = dens[a.c];
    if (!d) continue;
    const ring = a.p[0].map(([x, z]) => [x / S, z / S]);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const n = Math.round((x1 - x0) * (z1 - z0) * d * (quality === 'low' ? 0.5 : 1));
    for (let i = 0; i < n; i++) {
      const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0);
      if (inRing(ring, x, z) && okAt(x, z)) pts.push([x, z, a.c === 'wood' ? 1.15 : 1]);
    }
  }
  // street trees along the campus and neighbourhood streets
  const W = { residential: 4.3, tertiary: 5.3, secondary: 6.3, unclassified: 3.8, living_street: 3.2 };
  for (const r of osm.roads) {
    const w = W[r.c];
    if (!w || r.bridge || r.tunnel) continue;
    const p = r.p.map(([x, z]) => [x / S, z / S]);
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 4) continue;
      const nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let s = 6 + rnd() * 6; s < L; s += 11 + rnd() * 8) {
        for (const side of [-1, 1]) {
          if (rnd() < 0.35) continue;
          const off = w + 2.6 + rnd() * 1.5;
          const x = ax + ((bx - ax) * s) / L + nx * off * side, z = az + ((bz - az) * s) / L + nz * off * side;
          if (okAt(x, z)) pts.push([x, z, 0.95]);
        }
      }
    }
  }

  // one tree: trunk and a crown of three lumps
  const trunk = new THREE.CylinderGeometry(0.22, 0.38, 5.5, 6); trunk.translate(0, 2.75, 0);
  const lump = (r, x, y, z) => { const g = new THREE.IcosahedronGeometry(r, quality === 'high' ? 2 : 1); g.translate(x, y, z); return g; };
  const crown = BufferGeometryUtils.mergeGeometries([lump(3.6, 0, 8.6, 0), lump(2.7, 1.9, 7.4, 0.8), lump(2.6, -1.6, 7.7, -1.2)].map((g) => g.toNonIndexed()));
  crown.scale(1, 0.92, 1);
  const tree = BufferGeometryUtils.mergeGeometries([trunk.toNonIndexed(), crown], true);
  const year = new Float32Array(pts.length);
  const mats = [new THREE.MeshStandardMaterial({ color: 0x5e4a38, roughness: 0.95 }), new THREE.MeshStandardMaterial({ color: 0x5f7a3c, roughness: 0.92 })];
  const patch = (m) => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uYear = BUILD.uYear;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aYear; uniform float uYear;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float tk = clamp((uYear - aYear) / 15.0, 0.0, 1.0);
          transformed *= tk < 0.01 ? 0.0 : 0.35 + 0.65 * tk;`);
    };
    m.customProgramCacheKey = () => 'gt-tree' + (m.isMeshDepthMaterial ? 'd' : m.color.getHexString());
  };
  mats.forEach(patch);
  const im = new THREE.InstancedMesh(tree, mats, pts.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  pts.forEach(([x, z, k], i) => {
    const s = (0.75 + rnd() * 0.55) * k;
    q.setFromAxisAngle(up, rnd() * 6.28);
    m4.compose(new THREE.Vector3(x, terrain.heightAt(x, z) - 0.2, z), q, sv.set(s, s * (0.85 + rnd() * 0.3), s));
    im.setMatrixAt(i, m4);
    im.setColorAt(i, col.setHSL(0.2 + rnd() * 0.08, 0.28 + rnd() * 0.2, 0.62 + rnd() * 0.38));
    year[i] = 1885 + Math.pow(rnd(), 0.8) * 75;
  });
  im.geometry.setAttribute('aYear', new THREE.InstancedBufferAttribute(year, 1));
  im.castShadow = true; im.receiveShadow = true;
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); patch(dm);
  im.customDepthMaterial = dm;
  im.computeBoundingSphere();
  im.frustumCulled = false;
  im.name = 'trees';
  return im;
}
