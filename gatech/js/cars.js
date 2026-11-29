// Parked cars in the surface lots, in rows of stalls fitted to each lot,
// from the 1950s on (when the lots are paved). One low-poly car, instanced,
// in the colours cars come in (mostly white, black, silver and grey).
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../shared/engine/util.js';
import { BUILD, obb } from './buildings.js';
import { inRing } from './catalog.js';

function carGeometry() {
  const parts = [];
  const add = (g, dark) => {
    g = g.toNonIndexed();
    const n = g.attributes.position.count;
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(dark ? 0.04 : 1), 3));
    parts.push(g);
  };
  // body: a lower box and a tapered cabin, wheels, windows
  const body = new THREE.BoxGeometry(4.5, 0.72, 1.8); body.translate(0, 0.62, 0);
  add(body, false);
  const cab = new THREE.CylinderGeometry(0.88, 1.18, 0.58, 4, 1, true); cab.rotateY(Math.PI / 4); cab.scale(1.45, 1, 0.98); cab.translate(-0.25, 1.27, 0);
  add(cab, false);
  const glass = new THREE.CylinderGeometry(0.9, 1.2, 0.42, 4, 1); glass.rotateY(Math.PI / 4); glass.scale(1.47, 1, 1.0); glass.translate(-0.25, 1.25, 0);
  add(glass, true);
  // wheels: one dark block per axle, enough at this size
  for (const x of [1.4, -1.45]) { const w = new THREE.BoxGeometry(0.66, 0.6, 1.86); w.translate(x, 0.3, 0); add(w, true); }
  return BufferGeometryUtils.mergeGeometries(parts);
}

const PALETTE = [[0.92, 0.92, 0.92, 26], [0.08, 0.08, 0.09, 22], [0.62, 0.63, 0.65, 18], [0.36, 0.37, 0.39, 14], [0.55, 0.08, 0.07, 7], [0.1, 0.2, 0.42, 8], [0.3, 0.42, 0.55, 3], [0.82, 0.78, 0.66, 2]];

export function buildCars({ osm, terrain, blocked, quality, nearYear = () => 1955 }) {
  const S = osm.scale, rnd = mulberry32(1955);
  const fill = quality === 'low' ? 0.3 : quality === 'medium' ? 0.5 : 0.62;
  const spots = [];
  for (const a of osm.areas) {
    if (a.c !== 'parking') continue;
    const ring = a.p[0].map(([x, z]) => [x / S, z / S]);
    if (ring.length < 3) continue;
    const O = obb(ring);
    if (O.W < 4) continue;
    const lotYear = Math.max(1955, nearYear(O.cx, O.cz, 60));
    // rows across the short side: stall, stall, aisle
    const period = 18.5;
    for (let v = -O.W + 3; v < O.W - 2.6; v += period) {
      for (const dv of [0, 5.6]) {
        const vv = v + dv;
        if (vv > O.W - 2.6) continue;
        for (let u = -O.L + 1.6; u < O.L - 1.4; u += 2.75) {
          if (rnd() > fill) continue;
          const cx = O.cx + O.ex * u - O.ez * vv, cz = O.cz + O.ez * u + O.ex * vv;
          const corners = [[-1.2, -2.6], [1.2, -2.6], [1.2, 2.6], [-1.2, 2.6]].map(([p, q]) => [cx + O.ex * p - O.ez * q, cz + O.ez * p + O.ex * q]);
          if (!corners.every(([x, z]) => inRing(ring, x, z))) continue;
          if (blocked(cx, cz)) continue;
          // the car's long axis across the row; nose to the aisle
          const yaw = Math.atan2(-O.ex, -O.ez) + (dv ? Math.PI : 0) + (rnd() - 0.5) * 0.08;
          spots.push([cx, cz, yaw, lotYear]);
        }
      }
    }
  }
  const geo = carGeometry();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.55 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uYear = BUILD.uYear;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uYear; attribute float aYear;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  if (uYear < aYear) transformed *= 0.0;');
  };
  mat.customProgramCacheKey = () => 'gt-cars';
  const im = new THREE.InstancedMesh(geo, mat, spots.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  const total = PALETTE.reduce((s, c) => s + c[3], 0);
  const years = new Float32Array(spots.length);
  spots.forEach(([x, z, yaw, y0], i) => {
    years[i] = y0;
    q.setFromAxisAngle(up, yaw);
    const s = 0.94 + rnd() * 0.12;
    m4.compose(new THREE.Vector3(x, terrain.heightAt(x, z) + 0.05, z), q, one.set(s, 1, s));
    im.setMatrixAt(i, m4);
    let r = rnd() * total, c = PALETTE[0];
    for (const p of PALETTE) { if ((r -= p[3]) <= 0) { c = p; break; } }
    im.setColorAt(i, col.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace));
  });
  im.geometry.setAttribute('aYear', new THREE.InstancedBufferAttribute(years, 1));
  im.castShadow = quality === 'high'; im.receiveShadow = true;
  im.frustumCulled = false;
  im.name = 'cars';
  return im;
}
