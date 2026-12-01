// Street life on the clock: parked cars of their era (tall black sedans of
// the 1920s–40s, long two-tone cars of the 1950s–70s, today's cars), in the
// surface lots and along the kerbs, and lamp posts along the walks (cast-iron
// globes before the 1960s, modern post lanterns after). Each appears with the
// dated buildings near it (nearYear), like the walks and lots.
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../shared/engine/util.js';
import { BUILD, obb } from './buildings.js';
import { inRing } from './catalog.js';
import { inCore } from './ground.js';

// vertex colour 1 = paint (instance colour), 0.04 = black, 0.55 = chrome, 0.08 = glass
function partsGeometry(parts) {
  const out = parts.map(([g, c]) => {
    g = g.index ? g.toNonIndexed() : g;
    const n = g.attributes.position.count;
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(c), 3));
    return g;
  });
  return BufferGeometryUtils.mergeGeometries(out);
}
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const wheel = (r, w, x, z) => new THREE.CylinderGeometry(r, r, w, 14).rotateX(Math.PI / 2).translate(x, r, z);

// a horse and buggy (horse at the front, +x): before the motor car took the streets
function buggy() {
  const leg = (x, z) => box(0.13, 1.0, 0.13, x, 0.5, z);
  const neck = new THREE.BoxGeometry(0.62, 0.32, 0.3).rotateZ(0.85).translate(3.0, 1.62, 0);
  const shaft = (z) => box(2.3, 0.05, 0.05, 1.55, 0.95, z);
  return partsGeometry([
    [box(1.55, 0.62, 0.58, 2.15, 1.32, 0), 1],                                            // horse: barrel
    [leg(1.55, 0.18), 1], [leg(1.55, -0.18), 1], [leg(2.75, 0.18), 1], [leg(2.75, -0.18), 1],
    [neck, 1], [box(0.55, 0.22, 0.24, 3.38, 1.92, 0).rotateZ(-0.1), 1],                     // neck, head
    [box(0.1, 0.55, 0.1, 1.35, 1.2, 0).rotateZ(-0.5), 0.04],                                // tail
    [shaft(0.45), 0.04], [shaft(-0.45), 0.04],
    [box(1.2, 0.42, 1.1, -0.15, 1.0, 0), 0.04], [box(0.9, 0.08, 1.05, -0.3, 1.32, 0), 0.04], // body, seat
    [box(0.75, 0.62, 1.12, -0.55, 1.7, 0), 0.04],                                           // folding top
    [wheel(0.7, 0.06, -0.45, 0.65), 0.04], [wheel(0.7, 0.06, -0.45, -0.65), 0.04],
    [wheel(0.5, 0.06, 0.55, 0.62), 0.04], [wheel(0.5, 0.06, 0.55, -0.62), 0.04],
  ]);
}

export const MODELS = {
  buggy,
  // a 1920s–40s sedan: narrow, tall, running boards, big wheels
  old: () => partsGeometry([
    [box(2.0, 0.75, 1.5, 0.15, 1.05, 0), 1], [box(1.3, 0.7, 1.0, 1.55, 0.9, 0), 1],           // body, bonnet
    [box(1.75, 0.75, 1.42, -0.05, 1.78, 0), 1], [box(1.6, 0.5, 1.46, -0.05, 1.75, 0), 0.08],  // cabin, windows
    [box(3.6, 0.06, 1.9, 0, 0.55, 0), 0.04],                                                  // running boards
    [box(0.1, 0.55, 0.9, 2.22, 0.95, 0), 0.55],                                               // radiator
    [wheel(0.38, 0.18, 1.35, 0.78), 0.04], [wheel(0.38, 0.18, 1.35, -0.78), 0.04], [wheel(0.38, 0.18, -1.2, 0.78), 0.04], [wheel(0.38, 0.18, -1.2, -0.78), 0.04],
  ]),
  // a 1950s–70s car: long, low, wide, chrome bumpers, a thin roof
  mid: () => partsGeometry([
    [box(5.3, 0.62, 1.98, 0, 0.62, 0), 1], [box(2.3, 0.5, 1.8, -0.3, 1.18, 0), 1], [box(2.36, 0.4, 1.82, -0.3, 1.13, 0), 0.08],
    [box(0.12, 0.2, 2.0, 2.68, 0.45, 0), 0.55], [box(0.12, 0.2, 2.0, -2.68, 0.45, 0), 0.55],
    [box(0.75, 0.5, 2.02, 1.7, 0.33, 0), 0.04], [box(0.75, 0.5, 2.02, -1.75, 0.33, 0), 0.04],
  ]),
  // today's car: a side profile extruded and rounded (bonnet, windscreen, roof, boot), the cabin's
  // glass under a painted roof and pillars, wheels with hubs, lamps front and back
  now: () => {
    const ext = (pts, depth, bevel = 0) => {
      const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
      return new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, -depth / 2);
    };
    const body = ext([[-2.22, 0.34], [2.22, 0.34], [2.3, 0.6], [2.12, 0.8], [0.95, 0.94], [-1.62, 0.99], [-2.2, 0.93], [-2.3, 0.62]], 1.62, 0.07);
    const cabin = ext([[0.92, 0.95], [0.26, 1.38], [-0.98, 1.4], [-1.62, 0.99]], 1.48);
    const roof = ext([[0.3, 1.36], [0.24, 1.42], [-0.98, 1.44], [-1.05, 1.38]], 1.52, 0.03);
    const pillar = (x0, x1, y1) => ext([[x0, 0.96], [x1, y1], [x1 - 0.07, y1], [x0 - 0.07, 0.96]], 1.51);
    const tyre = (x, z) => new THREE.CylinderGeometry(0.33, 0.33, 0.22, 16).rotateX(Math.PI / 2).translate(x, 0.33, z);
    const hub = (x, z) => new THREE.CylinderGeometry(0.19, 0.19, 0.02, 12).rotateX(Math.PI / 2).translate(x, 0.33, z);
    return partsGeometry([
      [body, 1], [cabin, 0.08], [roof, 1],
      [pillar(-0.3, -0.3, 1.41), 1], [pillar(-1.5, -1.0, 1.39), 1],                       // B and C pillars
      [tyre(1.42, 0.8), 0.04], [tyre(1.42, -0.8), 0.04], [tyre(-1.42, 0.8), 0.04], [tyre(-1.42, -0.8), 0.04],
      [hub(1.42, 0.915), 0.55], [hub(1.42, -0.915), 0.55], [hub(-1.42, 0.915), 0.55], [hub(-1.42, -0.915), 0.55],
      [box(0.06, 0.12, 0.34, 2.3, 0.7, 0.58), 0.95], [box(0.06, 0.12, 0.34, 2.3, 0.7, -0.58), 0.95],   // headlamps
      [box(0.06, 0.1, 0.36, -2.33, 0.78, 0.58), 0.3], [box(0.06, 0.1, 0.36, -2.33, 0.78, -0.58), 0.3], // tail lamps
      [box(0.08, 0.16, 1.5, 2.33, 0.42, 0), 0.04], [box(0.08, 0.16, 1.5, -2.35, 0.42, 0), 0.04],      // bumpers' black strips
    ]);
  },
};
export const ERAS = [
  // horse-drawn, fewer: bays, chestnuts, greys and blacks (the paint colour is the horse's)
  { model: 'buggy', from: 1885, to: 1917, share: 0.35, palette: [[0.32, 0.18, 0.1, 40], [0.45, 0.24, 0.1, 25], [0.08, 0.06, 0.05, 15], [0.62, 0.6, 0.56, 10], [0.2, 0.12, 0.08, 10]] },
  { model: 'old', from: 1915, to: 1950, palette: [[0.04, 0.04, 0.05, 60], [0.1, 0.16, 0.1, 10], [0.2, 0.08, 0.07, 10], [0.12, 0.13, 0.2, 10], [0.3, 0.28, 0.24, 6]] },
  { model: 'mid', from: 1950, to: 1985, palette: [[0.45, 0.72, 0.7, 10], [0.9, 0.87, 0.76, 14], [0.66, 0.1, 0.1, 12], [0.06, 0.06, 0.07, 14], [0.95, 0.95, 0.93, 12], [0.25, 0.35, 0.6, 12], [0.5, 0.55, 0.35, 8], [0.75, 0.55, 0.2, 8], [0.55, 0.56, 0.58, 10]] },
  { model: 'now', from: 1985, to: 99999, palette: [[0.92, 0.92, 0.92, 26], [0.08, 0.08, 0.09, 22], [0.62, 0.63, 0.65, 18], [0.36, 0.37, 0.39, 14], [0.55, 0.08, 0.07, 7], [0.1, 0.2, 0.42, 8], [0.3, 0.42, 0.55, 3], [0.82, 0.78, 0.66, 2]] },
];

function eraMaterial(from, to, extra = '') {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.5 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uYear = BUILD.uYear; sh.uniforms.uNight = BUILD.uNight;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uYear; attribute float aYear;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n  if (uYear < max(aYear, ${from.toFixed(1)}) || uYear >= ${to.toFixed(1)}) transformed *= 0.0;`);
    if (extra) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + extra);
  };
  m.customProgramCacheKey = () => `gt-era-${from}-${to}-${extra.length}`;
  return m;
}

export function buildCars({ osm, terrain, blocked, quality, nearYear = () => 1955 }) {
  const S = osm.scale, rnd = mulberry32(1955);
  // fewer cars than a real campus has: they got in the way of walking round it
  const fill = quality === 'low' ? 0.15 : quality === 'medium' ? 0.22 : 0.28;
  const spots = [];        // [x, z, yaw, firstYear]
  // the surface lots: rows of stalls fitted to each lot
  for (const a of osm.areas) {
    if (a.c !== 'parking') continue;
    const ring = a.p[0].map(([x, z]) => [x / S, z / S]);
    if (ring.length < 3) continue;
    const O = obb(ring);
    if (O.W < 4) continue;
    const lotYear = Math.max(1945, nearYear(O.cx, O.cz, 60));
    for (let v = -O.W + 3; v < O.W - 2.6; v += 18.5) {
      for (const dv of [0, 5.6]) {
        const vv = v + dv;
        if (vv > O.W - 2.6) continue;
        for (let u = -O.L + 1.6; u < O.L - 1.4; u += 2.75) {
          if (rnd() > fill) continue;
          const cx = O.cx + O.ex * u - O.ez * vv, cz = O.cz + O.ez * u + O.ex * vv;
          const corners = [[-1.2, -2.6], [1.2, -2.6], [1.2, 2.6], [-1.2, 2.6]].map(([p, q]) => [cx + O.ex * p - O.ez * q, cz + O.ez * p + O.ex * q]);
          if (!corners.every(([x, z]) => inRing(ring, x, z)) || blocked(cx, cz)) continue;
          if (!inCore(cx, cz) && rnd() > 0.3) continue;      // thinner away from the campus
          spots.push([cx, cz, Math.atan2(-O.ex, -O.ez) + (dv ? Math.PI : 0) + (rnd() - 0.5) * 0.08, lotYear]);
        }
      }
    }
  }
  // along the kerbs of the neighbourhood and campus streets
  const KERB = { residential: 4.25, tertiary: 5.25, unclassified: 3.75, secondary: 6.25 };
  for (const r of osm.roads) {
    const hw = KERB[r.c];
    if (!hw || r.bridge || r.tunnel) continue;
    const p = r.p.map(([x, z]) => [x / S, z / S]);
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 20) continue;
      const dx = (bx - ax) / L, dz = (bz - az) / L;
      for (let s = 9; s < L - 9; s += 7.5) {
        for (const side of [-1, 1]) {
          if (rnd() > fill * 0.45) continue;
          const off = hw - 1.15;
          const x = ax + dx * s - dz * off * side, z = az + dz * s + dx * off * side;
          if (blocked(x, z)) continue;
          if (!inCore(x, z) && rnd() > 0.3) continue;
          spots.push([x, z, Math.atan2(-dz, dx) + (side > 0 ? Math.PI : 0), nearYear(x, z, 50)]);
        }
      }
    }
  }
  const group = new THREE.Group(); group.name = 'cars';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3(), col = new THREE.Color();
  for (const era of ERAS) {
    const geo = MODELS[era.model]();
    const im = new THREE.InstancedMesh(geo, eraMaterial(era.from, era.to), spots.length);
    const years = new Float32Array(spots.length);
    const total = era.palette.reduce((s, c) => s + c[3], 0);
    spots.forEach(([x, z, yaw, y0], i) => {
      years[i] = y0;
      q.setFromAxisAngle(up, yaw + (rnd() - 0.5) * 0.04);
      const s = era.share && rnd() > era.share ? 0 : 0.95 + rnd() * 0.1;
      m4.compose(new THREE.Vector3(x, terrain.heightAt(x, z) + 0.05, z), q, sc.set(s, s ? 1 : 0, s));
      im.setMatrixAt(i, m4);
      let r = rnd() * total, c = era.palette[0];
      for (const p of era.palette) { if ((r -= p[3]) <= 0) { c = p; break; } }
      im.setColorAt(i, col.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace));
    });
    im.geometry.setAttribute('aYear', new THREE.InstancedBufferAttribute(years, 1));
    im.castShadow = quality !== 'low'; im.receiveShadow = true;
    im.frustumCulled = false;
    group.add(im);
  }
  return group;
}

// Lamp posts along the walks: cast-iron posts with a globe until the
// mid-1960s, then lantern posts; lit at dusk.
export function buildLamps({ osm, terrain, blocked, nearYear = () => 1900, streets = null }) {
  const S = osm.scale, rnd = mulberry32(1910);
  const pts = [];
  for (const r of osm.roads) {
    if (!['footway', 'path', 'pedestrian'].includes(r.c) || r.fw === 'crossing' || r.tunnel) continue;
    const p = r.p.map(([x, z]) => [x / S, z / S]);
    let next = 12 + rnd() * 10;          // distance along the walk to the next lamp
    let walked = 0;
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      while (next <= walked + L) {
        const t = (next - walked) / L, nx = -(bz - az) / L, nz = (bx - ax) / L;
        // beside the walk, on the side away from any street (a sidewalk's street side is the
        // roadway); none where both sides are street
        const mx = ax + (bx - ax) * t, mz = az + (bz - az) * t;
        let x = mx + nx * 1.6, z = mz + nz * 1.6;
        if (streets?.hit(x, z, 0.6)) { x = mx - nx * 1.6; z = mz - nz * 1.6; }
        if (!streets?.hit(x, z, 0.6) && !blocked(x, z) && (inCore(x, z) || rnd() < 0.25)) {
          pts.push([x, z, Math.max(1905, nearYear(x, z, 40), streets?.oldGone(x, z, 1) || 0)]);
        }
        next += 28;
      }
      walked += L;
    }
  }
  const glow = 'totalEmissiveRadiance += vec3(1.0, 0.82, 0.55) * 2.2 * uNight * step(0.9, vColor.r);';
  const make = (parts, from, to) => {
    const geo = partsGeometry(parts);
    const mat = eraMaterial(from, to, glow);
    mat.metalness = 0.35; mat.roughness = 0.5;
    const im = new THREE.InstancedMesh(geo, mat, pts.length);
    const years = new Float32Array(pts.length);
    const m4 = new THREE.Matrix4();
    pts.forEach(([x, z, y0], i) => { years[i] = y0; im.setMatrixAt(i, m4.makeTranslation(x, terrain.heightAt(x, z), z)); });
    im.geometry.setAttribute('aYear', new THREE.InstancedBufferAttribute(years, 1));
    im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false;
    return im;
  };
  const cyl = (r0, r1, h, y) => new THREE.CylinderGeometry(r0, r1, h, 8).translate(0, y + h / 2, 0);
  const group = new THREE.Group(); group.name = 'lamps';
  // vertex colour > 0.9 glows (the globe, the lantern); the rest is painted iron
  group.add(make([[cyl(0.16, 0.24, 0.5, 0), 0.12], [cyl(0.06, 0.08, 3.1, 0.5), 0.12], [new THREE.SphereGeometry(0.26, 12, 8).translate(0, 3.85, 0), 1]], 1905, 1966));
  group.add(make([[cyl(0.12, 0.18, 0.4, 0), 0.12], [cyl(0.055, 0.055, 3.4, 0.4), 0.12], [cyl(0.22, 0.12, 0.45, 3.8), 1], [new THREE.ConeGeometry(0.3, 0.3, 8).translate(0, 4.4, 0), 0.12]], 1966, 99999));
  return group;
}
