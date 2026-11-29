// Streets, walks, steps and crosswalks as real geometry laid on the ground,
// so their edges stay sharp however close the camera comes: asphalt with
// gutters, double yellow centre lines and white edge lines on the main
// streets, dashed lane lines where there are several lanes, zebra
// crosswalks, broom-finished sidewalks with their joints, and steps.
//
// The clock: the streets are dirt until the 1910s and paved by about 1930;
// paint appears after 1950; the walks are gravel before the 1920s; the
// Downtown Connector arrives in 1951 (the first sections near North Avenue
// opened 1950–1952).
import * as THREE from 'three';
import { TEX } from '../../shared/engine/materials.js';
import { BUILD } from './buildings.js';

// class: [width m, code, major (centre line), lift m]
// codes: 0 street, 1 motorway, 2 walk, 3 crosswalk, 4 steps, 5 service
const CLS = {
  motorway: [23, 1, 0, 0.07], motorway_link: [8, 1, 0, 0.07], trunk: [15, 0, 1, 0.07], trunk_link: [7, 0, 0, 0.07],
  primary: [14, 0, 1, 0.07], primary_link: [7, 0, 0, 0.07], secondary: [12.5, 0, 1, 0.07], secondary_link: [6, 0, 0, 0.07],
  tertiary: [10.5, 0, 1, 0.065], tertiary_link: [6, 0, 0, 0.065], residential: [8.5, 0, 0, 0.06], unclassified: [7.5, 0, 0, 0.06],
  living_street: [6, 0, 0, 0.06], service: [5, 5, 0, 0.055], pedestrian: [6, 2, 0, 0.085],
  footway: [2.4, 2, 0, 0.09], path: [2.0, 2, 0, 0.09], cycleway: [2.8, 2, 0, 0.09], steps: [2.8, 4, 0, 0.1], track: [3, 5, 0, 0.055],
};

// nearYear(x, z): the first year a dated building stands near a point; walks
// (their own dates are not recorded) appear with the buildings they serve.
export function buildRoads(osm, terrain, nearYear = () => 0) {
  const S = osm.scale;
  // nodes shared by two or more ways are junctions: paint stops short of them
  const key = (p) => p[0] * 100003 + p[1];
  const count = new Map();
  for (const r of osm.roads) {
    if (!CLS[r.c] || r.tunnel) continue;
    for (const p of r.p) count.set(key(p), (count.get(key(p)) || 0) + 1);
  }
  const pos = [], uvs = [], rd = [], yr = [], idx = [];
  const kPos = [], kIdx = [];          // kerbs
  for (const r of osm.roads) {
    const c = CLS[r.c];
    if (!c || r.tunnel) continue;
    let [w, code, major, lift] = c;
    if (r.fw === 'crossing') { code = 3; w = 3.2; lift = 0.11; }
    if (r.lanes && code === 0) w = Math.max(w * 0.7, Math.min(w * 1.7, r.lanes * 3.4 + 1.2));
    const lanes = r.lanes || (code === 1 ? 4 : major ? 2 : 2);
    const isWalk = (code === 2 || code === 4) && r.fw !== 'sidewalk';
    // the streets of West Campus came with it (the old neighbourhood's grid is gone)
    const westCampus = (x, z) => x < -575 && x > -1215 && z < 120 && z > -980 && !(x > -815 && z < -640 && (z + 640) / -340 > (x + 575) / -240);
    const pts = r.p.map(([x, z]) => [x / S, z / S]);
    // subdivide so the ribbon follows the ground
    const P = [], J = [];
    for (let i = 0; i < pts.length; i++) {
      const isJ = (count.get(key(r.p[i])) || 0) > 1 || i === 0 || i === pts.length - 1;
      if (i > 0) {
        const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
        const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 3));
        for (let k = 1; k < n; k++) { P.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]); J.push(false); }
      }
      P.push(pts[i]); J.push(isJ);
    }
    if (P.length < 2) continue;
    // distance along, and to the nearest junction
    const s = [0];
    for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const js = s.filter((_, i) => J[i]);
    const base = pos.length / 3;
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1];
      const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      // miter: average the two segment normals, limited
      let nx = -dz, nz = dx, k = 1;
      if (i > 0 && i < P.length - 1) {
        const d1x = P[i][0] - P[i - 1][0], d1z = P[i][1] - P[i - 1][1], l1 = Math.hypot(d1x, d1z) || 1;
        const m = (-d1z / l1) * nx + (d1x / l1) * nz;
        k = 1 / Math.max(0.5, m);
      }
      const dj = Math.min(...js.map((x) => Math.abs(x - s[i])));
      const y0 = isWalk || code === 5 ? nearYear(P[i][0], P[i][1]) : (code === 0 || code === 5) && westCampus(P[i][0], P[i][1]) && !['primary', 'secondary', 'trunk'].includes(r.c) && r.name !== 'Hemphill Avenue Northwest' ? 1966 : 0;
      // kerbs along the streets: a 15 cm face and an 18 cm top
      if (code === 0 && !r.bridge) {
        const kb = kPos.length / 3;
        for (const side of [-1, 1]) {
          for (const [o, dy] of [[0, 0], [0, 0.15], [0.18, 0.15]]) {
            const x = P[i][0] + nx * side * (w / 2 + o) * k, z = P[i][1] + nz * side * (w / 2 + o) * k;
            kPos.push(x, terrain.heightAt(x, z) + lift + dy, z);
          }
        }
        if (i > 0) for (const base6 of [0, 3]) for (const q of [0, 1]) {
          const a = kb + base6 + q, b = a + 1, a0 = a - 6, b0 = b - 6;
          kIdx.push(a0, a, b0, b0, a, b);
        }
      }
      for (const side of [-1, 1]) {
        const x = P[i][0] + nx * side * (w / 2) * k, z = P[i][1] + nz * side * (w / 2) * k;
        pos.push(x, terrain.heightAt(x, z) + lift, z);
        uvs.push(s[i], side * w / 2);
        rd.push(w, code + major * 10, dj, lanes);
        yr.push(y0);
      }
      if (i > 0) { const v = base + i * 2; idx.push(v - 2, v, v - 1, v - 1, v, v + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('aRd', new THREE.Float32BufferAttribute(rd, 4));
  g.setAttribute('aYr', new THREE.Float32BufferAttribute(yr, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  const nrm = g.attributes.normal;
  for (let i = 0; i < nrm.count; i++) if (nrm.getY(i) < 0) nrm.setXYZ(i, -nrm.getX(i), -nrm.getY(i), -nrm.getZ(i));
  const mesh = new THREE.Mesh(g, roadMaterial());
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.name = 'roads';
  // the kerbs, from the 1920s (dirt streets had none)
  const kg = new THREE.BufferGeometry();
  kg.setAttribute('position', new THREE.Float32BufferAttribute(kPos, 3));
  kg.setIndex(kIdx);
  kg.computeVertexNormals();
  const km = new THREE.MeshStandardMaterial({ color: 0xb4afa6, roughness: 0.9, side: THREE.DoubleSide });
  km.onBeforeCompile = (sh) => {
    sh.uniforms.uYear = BUILD.uYear;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uYear;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  if (uYear < 1922.0) transformed.y -= 0.3;');
  };
  km.customProgramCacheKey = () => 'gt-kerb';
  const kerbs = new THREE.Mesh(kg, km);
  kerbs.receiveShadow = true; kerbs.castShadow = false; kerbs.frustumCulled = false; kerbs.name = 'kerbs';
  mesh.add(kerbs);
  return mesh;
}

function roadMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uYear: BUILD.uYear, tRoad: { value: TEX.road }, tConc: { value: TEX.concrete }, uNoise: { value: TEX.noise } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aRd; attribute float aYr; varying vec4 vRd; varying vec2 vRUv; varying vec3 vRW; varying float vYr;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvRd = aRd; vRUv = uv; vYr = aYr;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvRW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uYear; uniform sampler2D tRoad, tConc, uNoise;
        varying vec4 vRd; varying vec2 vRUv; varying vec3 vRW; varying float vYr;
        vec3 S2Lr(vec3 c) { return pow(c, vec3(2.2)); }
        // an antialiased band: 1 where |x - c| < half
        float band(float x, float c, float hh) { float d = abs(x - c) - hh; float w = fwidth(x) * 0.75; return 1.0 - smoothstep(-w, w, d); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          float w = vRd.x, code = mod(vRd.y, 10.0), major = step(9.5, vRd.y), dj = vRd.z, lanes = vRd.w;
          float u = vRUv.x, v = vRUv.y, hw = w * 0.5;
          vec2 wp = vRW.xz;
          vec4 nz = texture2D(uNoise, wp / 60.0);
          if (code > 0.5 && code < 1.5 && uYear < 1951.0) discard;          // no Connector yet
          if (uYear < vYr - 0.5) discard;                                    // a walk to buildings not yet built
          float paved = smoothstep(1912.0, 1930.0, uYear);
          float paint = smoothstep(1948.0, 1955.0, uYear) * (1.0 - smoothstep(0.35, 0.7, fwidth(v) * 4.0));
          vec3 asph = texture2D(tRoad, wp / 4.0).rgb * mix(0.9, 1.15, nz.r);
          vec3 conc = texture2D(tConc, wp / 2.0).rgb;
          vec3 dirt = S2Lr(vec3(0.62, 0.47, 0.36)) * mix(0.85, 1.1, nz.g);
          vec3 col;
          if (code < 0.5 || (code > 0.5 && code < 1.5) || (code > 4.5)) {
            // ------------------------------------------ streets
            col = mix(dirt, asph, paved);
            // gutter and curb at the edges
            float gut = smoothstep(hw - 0.55, hw - 0.45, abs(v)) * step(code, 4.5) * paved;
            col = mix(col, conc * 0.85, gut);
            float m = 0.0;
            vec3 pc = vec3(0.92);
            float away = smoothstep(5.0, 8.0, dj);
            if (code < 4.5) {
              // white edge lines on the main streets and the motorway
              float edge = (major + step(0.5, code)) * band(abs(v), hw - 0.85, 0.07);
              // double yellow centre line
              float yl = major * (band(v, 0.13, 0.055) + band(v, -0.13, 0.055));
              // dashed lane lines
              float per = max(1.0, floor(lanes / 2.0 + 0.01));
              float lw = (hw - 0.6) / per, dash = step(fract(u / 12.0), 0.25);
              float ln = 0.0;
              for (int k = 1; k < 4; k++) { if (float(k) < per) ln += band(abs(v), lw * float(k), 0.06) * dash; }
              if (code > 0.5 && code < 1.5) ln += band(abs(v), 0.0, 0.06) * dash * 0.0;
              col = mix(col, S2Lr(vec3(0.93, 0.92, 0.88)), clamp(edge + ln, 0.0, 1.0) * paint * away * 0.9);
              col = mix(col, S2Lr(vec3(0.95, 0.75, 0.2)), clamp(yl, 0.0, 1.0) * paint * away * 0.9);
            }
          } else if (code < 2.5) {
            // ------------------------------------------ walks: concrete with joints, gravel early on
            float j = band(fract(u / 1.6) * 1.6, 0.0, 0.025) + band(fract(u / 1.6) * 1.6, 1.6, 0.025);
            col = conc * (1.0 - j * 0.35 * (1.0 - smoothstep(0.02, 0.08, fwidth(u))));
            col *= 1.0 - smoothstep(hw - 0.12, hw, abs(v)) * 0.15;
            col = mix(mix(dirt, S2Lr(vec3(0.66, 0.62, 0.55)), 0.5), col, smoothstep(1915.0, 1935.0, uYear));
          } else if (code < 3.5) {
            // ------------------------------------------ crosswalks: white bars across the street
            col = mix(dirt, asph, paved);
            float bar = step(fract(u / 1.2), 0.5) * step(abs(v), hw - 0.2) * (1.0 - smoothstep(0.4, 0.8, fwidth(u) * 3.0));
            col = mix(col, S2Lr(vec3(0.92, 0.92, 0.9)), bar * smoothstep(1955.0, 1962.0, uYear) * 0.9);
          } else {
            // ------------------------------------------ steps: treads and nosings
            float t = fract(u / 0.32);
            col = conc * (0.85 + 0.25 * smoothstep(0.0, 0.85, t));
          }
          diffuseColor.rgb = col;
        }`);
  };
  m.customProgramCacheKey = () => 'gt-roads';
  return m;
}
