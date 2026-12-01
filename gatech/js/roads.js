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
import { BUILD, freeAfterUpload } from './buildings.js';
import { inCore } from './ground.js';

// class: [width m, code, major (centre line), lift m]
// codes: 0 street, 1 motorway, 2 walk, 3 crosswalk, 4 steps, 5 service
const CLS = {
  motorway: [23, 1, 0, 0.07], motorway_link: [8, 1, 0, 0.07], trunk: [15, 0, 1, 0.07], trunk_link: [7, 0, 0, 0.07],
  primary: [14, 0, 1, 0.07], primary_link: [7, 0, 0, 0.07], secondary: [12.5, 0, 1, 0.07], secondary_link: [6, 0, 0, 0.07],
  tertiary: [10.5, 0, 1, 0.065], tertiary_link: [6, 0, 0, 0.065], residential: [8.5, 0, 0, 0.06], unclassified: [7.5, 0, 0, 0.06],
  living_street: [6, 0, 0, 0.06], service: [5, 5, 0, 0.055], pedestrian: [6, 2, 0, 0.085],
  footway: [2.6, 2, 0, 0.12], path: [2.0, 2, 0, 0.1], cycleway: [2.8, 2, 0, 0.12], steps: [2.8, 4, 0, 0.13], track: [3, 5, 0, 0.055],
};
// what a walk is made of (OSM surface; untagged walks are concrete)
const SURF = { concrete: 0, pavers: 1, brick: 2, asphalt: 3, gravel: 4, dirt: 5, wood: 6, grass: 5, metal: 0, rubber: 3 };

// nearYear(x, z): the first year a dated building stands near a point; walks
// (their own dates are not recorded) appear with the buildings they serve.
// old: the streets of the Sanborn maps since gone ({ streets: [{ p: [[x, z]], w, gone }] }) and
// until(x, z): the year a demolished building standing on a point of today's streets was gone
// (the street was not there while it stood)
export function buildRoads(osm, terrain, nearYear = () => 0, old = {}) {
  const S = osm.scale;
  const until = old.until || (() => 0);
  const roads = osm.roads.concat((old.streets || []).map((o) => ({
    c: o.w <= 5 ? 'service' : o.w >= 12 ? 'tertiary' : 'residential', name: o.name, gone: o.gone,
    p: o.p.map(([x, z]) => [x * S, z * S]),
  })));
  // nodes shared by two or more ways are junctions: paint stops short of them
  const key = (p) => p[0] * 100003 + p[1];
  const count = new Map();
  for (const r of roads) {
    if (!CLS[r.c] || r.tunnel) continue;
    for (const p of r.p) count.set(key(p), (count.get(key(p)) || 0) + 1);
  }
  const pos = [], uvs = [], rd = [], yr = [], gn = [], idx = [];
  // the named streets, for their name tags (streetnames.js): points, and the year each point's
  // street is there, as drawn here
  const names = [];
  const kPos = [], kYr = [], kIdx = [];          // kerbs
  const ePos = [], eYr = [], eIdx = [];   // the edges of the walks: the slab's side, down into the lawn
  for (const r of roads) {
    const c = CLS[r.c];
    if (!c || r.tunnel) continue;
    let [w, code, major, lift] = c;
    if (r.fw === 'crossing') { code = 3; w = 3.2; lift = 0.11; }
    if (r.lanes && code === 0) w = Math.max(w * 0.7, Math.min(w * 1.7, r.lanes * 3.4 + 1.2));
    const isWalk = (code === 2 || code === 4) && r.fw !== 'sidewalk';
    // a walk's mapped width where given (the wide walks of Tech Green)
    if ((code === 2 || code === 4) && r.w > 0.8 && r.w < 15) w = r.w;
    // walks carry their surface where the streets carry their lanes
    const lanes = code === 2 || code === 4 ? (SURF[r.s] ?? 0) : r.lanes || (code === 1 ? 4 : major ? 2 : 2);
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
    if (r.name && (code === 0 || code === 1)) {
      const yOf = (x, z) => {
        let y0 = westCampus(x, z) && !['primary', 'secondary', 'trunk'].includes(r.c) && r.name !== 'Hemphill Avenue Northwest' ? 1966 : 0;
        if (!r.gone) y0 = Math.max(y0, until(x, z));
        return code === 1 ? Math.max(y0, 1951) : y0;
      };
      names.push({ name: r.name, major: !!major || code === 1, gone: r.gone || 99999, p: pts, y: pts.map(([x, z]) => yOf(x, z)) });
    }
    // distance along, and to the nearest junction
    const s = [0];
    for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const js = s.filter((_, i) => J[i]);
    const base = pos.length / 3;
    let prevE = -1;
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
      let y0 = isWalk || code === 5 ? nearYear(P[i][0], P[i][1]) : (code === 0 || code === 5) && westCampus(P[i][0], P[i][1]) && !['primary', 'secondary', 'trunk'].includes(r.c) && r.name !== 'Hemphill Avenue Northwest' ? 1966 : 0;
      if (!r.gone && (code === 0 || code === 5)) y0 = Math.max(y0, until(P[i][0], P[i][1]));
      // kerbs along the streets: a 15 cm face and an 18 cm top
      if (code === 0 && !r.bridge && !r.gone) {
        const kb = kPos.length / 3;
        for (const side of [-1, 1]) {
          for (const [o, dy] of [[0, 0], [0, 0.15], [0.18, 0.15]]) {
            const x = P[i][0] + nx * side * (w / 2 + o) * k, z = P[i][1] + nz * side * (w / 2 + o) * k;
            kPos.push(x, terrain.heightAt(x, z) + lift + dy, z);
            kYr.push(y0);
          }
        }
        if (i > 0) for (const base6 of [0, 3]) for (const q of [0, 1]) {
          const a = kb + base6 + q, b = a + 1, a0 = a - 6, b0 = b - 6;
          kIdx.push(a0, a, b0, b0, a, b);
        }
      }
      // a walk is a slab: its sides show above the grass (a sharp edge and a line of shadow)
      // (only on and round the campus, where people walk; elsewhere they are too far to see)
      if ((code === 2 || code === 4) && !r.bridge && r.fw !== 'crossing' && inCore(P[i][0], P[i][1])) {
        const eb = ePos.length / 3;
        for (const side of [-1, 1]) {
          const x = P[i][0] + nx * side * (w / 2) * k, z = P[i][1] + nz * side * (w / 2) * k;
          const g = terrain.heightAt(x, z);
          ePos.push(x, g + lift, z, x, g - 0.08, z);
          eYr.push(y0, y0);
        }
        if (prevE >= 0) for (const o of [0, 2]) { const a = eb + o, a0 = prevE + o; eIdx.push(a0, a, a0 + 1, a0 + 1, a, a + 1); }
        prevE = eb;
      } else prevE = -1;
      for (const side of [-1, 1]) {
        const x = P[i][0] + nx * side * (w / 2) * k, z = P[i][1] + nz * side * (w / 2) * k;
        pos.push(x, terrain.heightAt(x, z) + lift, z);
        uvs.push(s[i], side * w / 2);
        rd.push(w, code + major * 10, dj, lanes);
        yr.push(y0); gn.push(r.gone || 99999);
      }
      if (i > 0) { const v = base + i * 2; idx.push(v - 2, v, v - 1, v - 1, v, v + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('aRd', new THREE.Float32BufferAttribute(rd, 4));
  g.setAttribute('aYr', new THREE.Float32BufferAttribute(yr, 1));
  g.setAttribute('aGone', new THREE.Float32BufferAttribute(gn, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  const nrm = g.attributes.normal;
  for (let i = 0; i < nrm.count; i++) if (nrm.getY(i) < 0) nrm.setXYZ(i, -nrm.getX(i), -nrm.getY(i), -nrm.getZ(i));
  for (const k in g.attributes) freeAfterUpload(g.attributes[k], g);
  freeAfterUpload(g.index);
  const mesh = new THREE.Mesh(g, roadMaterial());
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.name = 'roads';
  // the kerbs, from the 1920s (dirt streets had none)
  const kg = new THREE.BufferGeometry();
  kg.setAttribute('position', new THREE.Float32BufferAttribute(kPos, 3));
  kg.setAttribute('aYr', new THREE.Float32BufferAttribute(kYr, 1));
  kg.setIndex(kIdx);
  kg.computeVertexNormals();
  for (const k in kg.attributes) freeAfterUpload(kg.attributes[k], kg);
  freeAfterUpload(kg.index);
  const km = new THREE.MeshStandardMaterial({ color: 0xb4afa6, roughness: 0.9, side: THREE.DoubleSide });
  km.onBeforeCompile = (sh) => {
    sh.uniforms.uYear = BUILD.uYear;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uYear; attribute float aYr;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  if (uYear < 1922.0 || uYear < aYr - 0.5) transformed.y -= 0.3;');
  };
  km.customProgramCacheKey = () => 'gt-kerb';
  const kerbs = new THREE.Mesh(kg, km);
  kerbs.receiveShadow = true; kerbs.castShadow = false; kerbs.frustumCulled = false; kerbs.name = 'kerbs';
  mesh.add(kerbs);
  // the walks' edges, with their walks' dates
  const eg = new THREE.BufferGeometry();
  eg.setAttribute('position', new THREE.Float32BufferAttribute(ePos, 3));
  eg.setAttribute('aYr', new THREE.Float32BufferAttribute(eYr, 1));
  eg.setIndex(eIdx);
  eg.computeVertexNormals();
  for (const k in eg.attributes) freeAfterUpload(eg.attributes[k], eg);
  freeAfterUpload(eg.index);
  const em = new THREE.MeshStandardMaterial({ color: 0x9c978e, roughness: 0.95, side: THREE.DoubleSide });
  em.onBeforeCompile = (sh) => {
    sh.uniforms.uYear = BUILD.uYear;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uYear; attribute float aYr;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  if (uYear < aYr - 0.5 || uYear < 1925.0) transformed.y -= 0.5;');
  };
  em.customProgramCacheKey = () => 'gt-walkedge';
  const edges = new THREE.Mesh(eg, em);
  edges.receiveShadow = true; edges.frustumCulled = false; edges.name = 'walk-edges';
  mesh.add(edges);
  mesh.userData.names = names;
  return mesh;
}

// The streets as drawn (the same classes, widths and lanes as buildRoads), for keeping trunks and
// lamp posts off them: hit(x, z, margin) is the nearest street the point is on (within its half
// width and the margin), with the point on its centre line and the way out; oldGone(x, z) is the
// last year a street of the Sanborn maps, since gone, covered the point (0 if none), so a tree or
// a lamp there comes in after it.
export function streetIndex(osm, old = {}) {
  const S = osm.scale, G = 40, cells = [new Map(), new Map()];
  const add = (k, a, b, hw, gone) => {
    const m = cells[k];
    const x0 = Math.floor((Math.min(a[0], b[0]) - hw - 3) / G), x1 = Math.floor((Math.max(a[0], b[0]) + hw + 3) / G);
    const z0 = Math.floor((Math.min(a[1], b[1]) - hw - 3) / G), z1 = Math.floor((Math.max(a[1], b[1]) + hw + 3) / G);
    for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
      const c = gx * 100003 + gz; if (!m.has(c)) m.set(c, []); m.get(c).push([a, b, hw, gone]);
    }
  };
  for (const r of osm.roads) {
    const c = CLS[r.c];
    if (!c || r.tunnel || r.bridge || r.fw === 'crossing') continue;
    let [w, code] = c;
    if (code !== 0 && code !== 1 && code !== 5) continue;
    if (r.lanes && code === 0) w = Math.max(w * 0.7, Math.min(w * 1.7, r.lanes * 3.4 + 1.2));
    for (let i = 0; i < r.p.length - 1; i++) add(0, [r.p[i][0] / S, r.p[i][1] / S], [r.p[i + 1][0] / S, r.p[i + 1][1] / S], w / 2, 0);
  }
  for (const o of old.streets || []) for (let i = 0; i < o.p.length - 1; i++) add(1, o.p[i], o.p[i + 1], (o.w || 8) / 2, o.gone || 0);
  const near = (k, x, z, margin, each) => {
    for (const [a, b, hw, gone] of cells[k].get(Math.floor(x / G) * 100003 + Math.floor(z / G)) || []) {
      const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
      const px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(x - px, z - pz);
      if (d < hw + margin) each({ px, pz, d, w: hw, gone, nx: d > 0.01 ? (x - px) / d : -dz / Math.sqrt(L2), nz: d > 0.01 ? (z - pz) / d : dx / Math.sqrt(L2) });
    }
  };
  return {
    hit(x, z, margin = 0) { let h = null; near(0, x, z, margin, (q) => { if (!h || q.d - q.w < h.d - h.w) h = q; }); return h; },
    oldGone(x, z, margin = 0.5) { let g = 0; near(1, x, z, margin, (q) => { g = Math.max(g, q.gone); }); return g; },
  };
}

// while Buzz is carried over the map, the walks and streets light up (uHi)
export const ROADU = { uHi: { value: 0 } };

function roadMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uYear: BUILD.uYear, uHi: ROADU.uHi, tRoad: { value: TEX.road }, tConc: { value: TEX.concrete }, uNoise: { value: TEX.noise } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aRd; attribute float aYr, aGone; varying vec4 vRd; varying vec2 vRUv; varying vec3 vRW; varying float vYr, vGone;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvRd = aRd; vRUv = uv; vYr = aYr; vGone = aGone;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvRW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uYear, uHi; uniform sampler2D tRoad, tConc, uNoise;
        varying vec4 vRd; varying vec2 vRUv; varying vec3 vRW; varying float vYr, vGone;
        vec3 S2Lr(vec3 c) { return pow(c, vec3(2.2)); }
        // an antialiased band: 1 where |x - c| < half
        float band(float x, float c, float hh) { float d = abs(x - c) - hh; float w = fwidth(x) * 0.75; return 1.0 - smoothstep(-w, w, d); }
        float h21b(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          float w = vRd.x, code = mod(vRd.y, 10.0), major = step(9.5, vRd.y), dj = vRd.z, lanes = vRd.w;
          float u = vRUv.x, v = vRUv.y, hw = w * 0.5;
          vec2 wp = vRW.xz;
          vec4 nz = texture2D(uNoise, wp / 60.0);
          if (code > 0.5 && code < 1.5 && uYear < 1951.0) discard;          // no Connector yet
          if (uYear < vYr - 0.5) discard;                                    // a walk to buildings not yet built
          if (uYear >= vGone) discard;                                       // a street of the Sanborn maps, gone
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
            // ------------------------------------------ walks, by what they are made of
            float surf = lanes;
            float near = 1.0 - smoothstep(0.02, 0.08, fwidth(u));
            // concrete: slabs about 1.5 m long, a joint down the middle of wide walks, a tooled
            // border, each slab a little different, broom finish, weathering
            float slabL = hw > 1.6 ? 1.8 : 1.5;
            float su = u / slabL;
            float jx = band(fract(su) * slabL, 0.0, 0.012) + band(fract(su) * slabL, slabL, 0.012);
            float jl = step(3.2, w) * band(v, 0.0, 0.012);
            float slab = h21b(vec2(floor(su), floor(v / max(hw, 0.1) + 2.0)));
            vec3 cc = S2Lr(vec3(0.74, 0.72, 0.68)) * mix(0.9, 1.07, slab) * mix(0.93, 1.05, nz.g);
            cc *= mix(1.0, 0.94 + 0.12 * texture2D(uNoise, wp * 1.7).r, near);                   // broom finish
            cc = mix(cc, cc * 1.08, smoothstep(hw - 0.1, hw - 0.04, abs(v)) * near);             // tooled border
            cc *= 1.0 - smoothstep(0.55, 0.9, texture2D(uNoise, wp / 9.0 + 0.3).b) * 0.16;          // stains
            cc *= 1.0 - max(jx, jl) * 0.45 * near;
            col = cc;
            if (surf > 0.5 && surf < 2.5) {
              // brick pavers in running bond (red clay brick; concrete pavers buff-grey)
              vec2 q = vec2(u, v) / vec2(0.2, 0.1);
              q.x += step(1.0, mod(floor(q.y), 2.0)) * 0.5;
              vec2 f = fract(q), id = floor(q);
              float joint = 1.0 - (smoothstep(0.0, 0.06, f.x) * smoothstep(1.0, 0.94, f.x) * smoothstep(0.0, 0.1, f.y) * smoothstep(1.0, 0.9, f.y));
              float hb = h21b(id);
              vec3 brick = surf > 1.5 ? S2Lr(mix(vec3(0.55, 0.27, 0.2), vec3(0.66, 0.36, 0.26), hb)) : S2Lr(mix(vec3(0.62, 0.55, 0.47), vec3(0.72, 0.66, 0.58), hb));
              float pnear = 1.0 - smoothstep(0.04, 0.14, max(fwidth(q.x), fwidth(q.y)) * 0.2);
              col = mix(mix(brick, S2Lr(vec3(0.55, 0.52, 0.48)), 0.15), mix(brick, S2Lr(vec3(0.5, 0.48, 0.45)), joint * 0.8), pnear);
              col *= mix(0.92, 1.06, nz.g);
            } else if (surf > 2.5 && surf < 3.5) {
              col = asph * 0.95;
            } else if (surf > 3.5 && surf < 4.5) {
              col = S2Lr(vec3(0.6, 0.55, 0.47)) * mix(0.8, 1.15, texture2D(uNoise, wp * 2.3).r);
            } else if (surf > 4.5 && surf < 5.5) {
              col = mix(dirt, S2Lr(vec3(0.5, 0.42, 0.33)), 0.5) * mix(0.85, 1.1, texture2D(uNoise, wp * 0.9).g);
            } else if (surf > 5.5) {
              float bd = band(fract(v / 0.15) * 0.15, 0.0, 0.006);
              col = S2Lr(vec3(0.5, 0.38, 0.27)) * (1.0 - bd * 0.5 * near) * mix(0.85, 1.1, h21b(vec2(floor(v / 0.15), 3.0)));
            }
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
          // carrying Buzz: the walks glow blue, the streets a little
          col = mix(col, vec3(0.08, 0.45, 1.0), uHi * (code > 1.5 && code < 4.5 ? 0.85 : 0.35));
          diffuseColor.rgb = col;
          totalEmissiveRadiance += vec3(0.02, 0.18, 0.5) * uHi * (code > 1.5 && code < 4.5 ? 1.0 : 0.3);
        }`);
  };
  m.customProgramCacheKey = () => 'gt-roads-3';
  return m;
}
