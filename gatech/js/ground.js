// The ground: the elevation model (tools/gen_terrain.py gatech) under a
// land-cover map painted from the map data (streets by class, paths and
// steps, lawns, parking, pitches and courts, the track, water), read by the
// ground shader with grass, asphalt, paver and soil textures.
//
// The clock changes the ground too: before about 1925 the streets are dirt,
// parking lots are yards until the 1940s, and the Downtown Connector only
// cuts through after the mid-1950s.
import * as THREE from 'three';
import { HeightField, gridLines, gridGeometry, skirtGeometry } from '../../shared/engine/heightfield.js';
import { TEX } from '../../shared/engine/materials.js';
import { HEIGHTMAP, SITE } from './data/site.js';
import { BUILD } from './buildings.js';
import { obb } from './buildings.js';

// the painted area
// the mapped area (OpenStreetMap's buildings and streets): the campus and the city round it,
// Midtown, Downtown to Five Points and the Capitol, Atlantic Station, Home Park, English Avenue
export const MAPPED = { x0: -2100, x1: 1800, z0: -2300, z1: 2800 };
// the land-cover maps cover it (square)
export const LAND = { x0: -2100, z0: -2300, size: 5100 };
// the campus and the streets round it, where street life is drawn in full (outside it, thinner)
export const CORE = { x0: -1450, x1: 1050, z0: -1450, z1: 650 };
export const inCore = (x, z) => x > CORE.x0 && x < CORE.x1 && z > CORE.z0 && z < CORE.z1;
const ROADW = {
  motorway: 23, motorway_link: 8, trunk: 15, trunk_link: 7, primary: 14, primary_link: 7, secondary: 12.5, secondary_link: 6,
  tertiary: 10.5, tertiary_link: 6, residential: 8.5, unclassified: 7.5, living_street: 6, service: 5, pedestrian: 6,
  footway: 2.6, path: 2.0, cycleway: 2.8, steps: 2.8, track: 3,
};
const ORDER = ['footway', 'path', 'cycleway', 'steps', 'pedestrian', 'track', 'service', 'living_street', 'unclassified', 'residential', 'tertiary_link', 'tertiary', 'secondary_link', 'secondary', 'primary_link', 'primary', 'trunk_link', 'trunk', 'motorway_link', 'motorway'];

export class Terrain {
  constructor() {
    this.hf = new HeightField({ cx: HEIGHTMAP.cx, cz: HEIGHTMAP.cz, size: HEIGHTMAP.size, baseASL: SITE.baseASL, enc: HEIGHTMAP.enc });
    // level platforms cut into the slope (the stadium bowl): { cx, cz, ex, ez, L, W, h, blend }
    this.flats = [];
  }
  async load(url) { await this.hf.load(url); return this; }
  // (year: the ground of that year; a platform cut later is not there yet)
  heightAt(x, z, _unused, year = Infinity) {
    let h = this.hf.at(x, z);
    for (const f of this.flats) {
      if (year < f.from) continue;
      const dx = x - f.cx, dz = z - f.cz;
      const u = Math.abs(dx * f.ex + dz * f.ez) - f.L, v = Math.abs(-dx * f.ez + dz * f.ex) - f.W;
      const d = Math.hypot(Math.max(u, 0), Math.max(v, 0));
      if (d >= f.blend) continue;
      const t = d / f.blend, w = 1 - t * t * (3 - 2 * t);
      h += (f.h - h) * w;
    }
    return h;
  }
  // level the ground round a rectangle (centre, axis, half sizes) at the height of its centre
  // from the year it was cut (before it, the hillside as it was)
  addFlat(O, padL, padW, blend, from = -Infinity) {
    const h = this.hf.at(O.cx, O.cz);
    this.flats.push({ cx: O.cx, cz: O.cz, ex: O.ex, ez: O.ez, L: O.L + padL, W: O.W + padW, h, blend, from });
  }
  // the hillside before a platform was cut: a patch of ground over it, drawn only before that year
  // (the main ground leaves the same rectangle out then: see the material's uPit)
  pitPatch() {
    const f = this.flats.find((q) => q.from > -Infinity);
    if (!f) return null;
    const hl = f.L + f.blend + 8, hw = f.W + f.blend + 8, step = 4;
    const ext = [Math.abs(f.ex) * hl + Math.abs(f.ez) * hw, Math.abs(f.ez) * hl + Math.abs(f.ex) * hw];   // (L runs along (ex, ez))
    const line = (c, e) => { const a = []; for (let v = c - e; v < c + e + step; v += step) a.push(v); return a; };
    return gridGeometry(line(f.cx, ext[0]), line(f.cz, ext[1]), (x, z) => this.hf.at(x, z));
  }

  build(quality = 'high') {
    const fine = quality === 'low' ? 12 : quality === 'medium' ? 10 : 8;    // the elevation model is 8 m
    const xs = gridLines(-2900, 2600, MAPPED.x0, MAPPED.x1, fine);
    const zs = gridLines(-2500, 3000, MAPPED.z0, MAPPED.z1, fine);
    const h = (x, z) => this.heightAt(x, z);
    const geometry = gridGeometry(xs, zs, h);
    const skirt = skirtGeometry(xs, zs, h, { center: [-150, 250], yFar: () => -160 });
    return { geometry, skirt };
  }

  // the land-cover maps: (road, lawn, paving) and (water, track, freeway)
  paint(osm, quality = 'high', nearYear = () => 1945) {
    // (three of these maps: 4096 px only on 'high' (desktops); phones crash with the memory)
    const N = quality === 'high' ? 4096 : 2048;
    const k = N / LAND.size, S = osm.scale;
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); return [c, g]; };
    const [c1, g1] = mk(), [c2, g2] = mk(), [c3, g3] = mk();
    const P = ([x, z]) => [(x / S - LAND.x0) * k, (z / S - LAND.z0) * k];
    const fillPoly = (g, poly, style) => {
      g.fillStyle = style; g.beginPath();
      for (const ring of poly) { ring.forEach((p, i) => { const [u, v] = P(p); if (i) g.lineTo(u, v); else g.moveTo(u, v); }); g.closePath(); }
      g.fill('evenodd');
    };
    const A = { grass: [g1, '#00ff00'], wood: [g1, '#00ff00'], shrub: [g1, '#00ff00'], pitch: [g1, '#00ff00'], turf: [g1, '#00ff00'], parking: [g1, '#960000'],
      plaza: [g1, '#0000ff'], court: [g1, '#0000ff'], pool: [g2, '#ff0000'], water: [g2, '#ff0000'], track: [g2, '#00ff00'] };
    // (swimming pools are also marked in land3 blue, so they can wait for their era)
    for (const c of ['grass', 'wood', 'shrub', 'parking', 'plaza', 'pitch', 'turf', 'court', 'track', 'water', 'pool']) {
      for (const a of osm.areas) if (a.c === c) {
        const [g, s] = A[c]; fillPoly(g, a.p, s);
        if (c === 'pool') { g3.globalCompositeOperation = 'lighter'; fillPoly(g3, a.p, '#0000ff'); g3.globalCompositeOperation = 'source-over'; }
        if (c === 'parking') {
          // when the lot is paved: with the first dated building near it (not before 1945)
          const ring = a.p[0]; let cx = 0, cz = 0; for (const [x, z] of ring) { cx += x / S / ring.length; cz += z / S / ring.length; }
          const y = Math.max(1945, nearYear(cx, cz, 60));
          const v = Math.round(Math.min(1, (y - 1880) / 150) * 255);
          fillPoly(g3, a.p, `rgb(${v},0,0)`);
        }
      }
    }
    // football field markings
    const field = osm.areas.find((a) => a.name && /Grant Field/.test(a.name));
    if (field) {
      const ring = field.p[0].map(([x, z]) => [x / S, z / S]);
      const O = obb(ring);
      // (its lines are painted on the field itself, landmarks.js: this map is metres to the pixel)
      this.field = O;
    }
    // the streets themselves are geometry (roads.js); the map keeps a soft
    // verge under them, and the freeway's footprint (red clay before 1951)
    g1.lineCap = g2.lineCap = 'round'; g1.lineJoin = g2.lineJoin = 'round';
    for (const cls of ORDER) {
      const w = ROADW[cls];
      if (['footway', 'path', 'cycleway', 'steps', 'pedestrian', 'track'].includes(cls)) continue;
      for (const r of osm.roads) {
        if (r.c !== cls || r.tunnel) continue;
        const g = cls.startsWith('motorway') ? g2 : g1;
        g.strokeStyle = cls.startsWith('motorway') ? '#0000ff' : '#ff0000';
        g.lineWidth = Math.max(1, (w + 1.5) * k);
        g.beginPath();
        r.p.forEach((p, i) => { const [u, v] = P(p); if (i) g.lineTo(u, v); else g.moveTo(u, v); });
        g.stroke();
      }
    }
    // the walks (land3 green): where the lawn's blades stop, and the worn edge beside them
    g3.globalCompositeOperation = 'lighter';
    g3.lineCap = 'round'; g3.lineJoin = 'round'; g3.strokeStyle = '#00ff00';
    for (const r of osm.roads) {
      if (!['footway', 'path', 'cycleway', 'steps', 'pedestrian', 'track', 'service'].includes(r.c) || r.tunnel) continue;
      const w = r.w > 0.8 && r.w < 15 ? r.w : ROADW[r.c];
      g3.lineWidth = Math.max(1, (w + 0.4) * k);
      g3.beginPath();
      r.p.forEach((p, i) => { const [u, v] = P(p); if (i) g3.lineTo(u, v); else g3.moveTo(u, v); });
      g3.stroke();
    }
    g3.globalCompositeOperation = 'source-over';
    const tex = (c) => { const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
    this.land1 = tex(c1); this.land2 = tex(c2); this.land3 = tex(c3);
    return { land1: this.land1, land2: this.land2 };
  }

  // patch: the material of the hillside patch (pitPatch) rather than of the main ground
  material(patch = false) {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96 });
    const f = this.flats.find((q) => q.from > -Infinity);
    const U = {
      uNoise: { value: TEX.noise }, tLand1: { value: this.land1 }, tLand2: { value: this.land2 }, tLand3: { value: this.land3 }, tLeaf: { value: this.leafTex || null },
      uLand: { value: new THREE.Vector3(LAND.x0, LAND.z0, LAND.size) }, uYear: BUILD.uYear,
      tGrass: { value: TEX.lawn || TEX.grass }, tGrassN: { value: TEX.lawnN || TEX.grassN }, tSoil: { value: TEX.soil }, tSoilN: { value: TEX.soilN },
      tCob: { value: TEX.cobble }, tCobN: { value: TEX.cobbleN }, tAsph: { value: TEX.asphalt },
      uPit: { value: new THREE.Vector4(f?.cx ?? 0, f?.cz ?? 0, f?.ex ?? 1, f?.ez ?? 0) },
      uPitS: { value: new THREE.Vector4(f ? f.L + f.blend : 0, f ? f.W + f.blend : 0, f ? f.from : -1e9, patch ? 1 : 0) },
    };
    this.uniforms = U;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNrm;')
        .replace('#include <fog_vertex>', '#include <fog_vertex>\nvWPos = (modelMatrix * vec4(transformed,1.0)).xyz;\nvWNrm = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vWPos; varying vec3 vWNrm;
          uniform sampler2D uNoise, tLand1, tLand2, tLand3, tLeaf, tGrass, tGrassN, tSoil, tSoilN, tCob, tCobN, tAsph;
          uniform vec3 uLand; uniform float uYear; uniform vec4 uPit, uPitS;
          float wGrass, wRoad, wPave, wSoil;`)
        .replace('void main() {', `void main() {
          vec2 pd = vWPos.xz - uPit.xy;
          bool inPit = uYear < uPitS.z && abs(dot(pd, uPit.zw)) < uPitS.x && abs(pd.y * uPit.z - pd.x * uPit.w) < uPitS.y;
          if (inPit != (uPitS.w > 0.5)) discard;`)
        .replace('#include <map_fragment>', ALBEDO)
        .replace('#include <normal_fragment_maps>', NORMAL);
    };
    m.customProgramCacheKey = () => 'gt-ground-5';
    return m;
  }
}

const ALBEDO = /* glsl */`
  vec2 wp = vWPos.xz;
  vec2 luv = (wp - uLand.xy) / uLand.z;
  vec4 L1 = texture2D(tLand1, luv), L2 = texture2D(tLand2, luv);
  float inside = step(0.0, luv.x) * step(luv.x, 1.0) * step(0.0, luv.y) * step(luv.y, 1.0);
  L1 *= inside; L2 *= inside;
  vec4 nz = texture2D(uNoise, wp / 300.0), nz2 = texture2D(uNoise, wp / 41.0 + 0.37), nz3 = texture2D(uNoise, wp / 7.0);
  vec3 grass = mix(texture2D(tGrass, wp / 3.0).rgb, texture2D(tGrass, wp / 11.0).rgb, 0.35) * vec3(0.95, 1.0, 0.9) * 1.05;
  vec3 soil = mix(texture2D(tSoil, wp / 3.0).rgb, texture2D(tSoil, wp / 12.0).rgb, 0.4) * vec3(1.08, 0.86, 0.72);   // Georgia red clay
  vec3 asph = texture2D(tAsph, wp / 6.0).rgb * 1.45 * mix(0.85, 1.08, nz2.r);
  vec3 pave = mix(texture2D(tCob, wp / 1.6).rgb * 1.7, vec3(0.72, 0.7, 0.66), 0.55);
  // the year decides what the streets and lots are made of
  float paved = smoothstep(1912.0, 1932.0, uYear);
  float lotYear = 1880.0 + texture2D(tLand3, luv).r * 150.0;
  float lots = step(lotYear, uYear);
  float fwy = L2.b * step(1951.0, uYear);
  float road = smoothstep(0.78, 0.95, L1.r);
  float park = smoothstep(0.3, 0.5, L1.r) * (1.0 - road);
  wRoad = max(max(road * paved, park * lots), fwy);
  wGrass = L1.g;
  // walks and plazas: few at first, most of today's network after the war
  wPave = L1.b * mix(0.12, 1.0, smoothstep(1900.0, 1965.0, uYear));
  // yards and verges between everything: grass, worn to red clay in patches (more in the early years)
  float bare = mix(0.5, 0.12, smoothstep(1890.0, 1950.0, uYear));
  vec3 yard = mix(grass * mix(0.78, 0.95, nz3.r), soil, smoothstep(0.55, 0.85, nz2.g + bare * 0.5) * 0.75);
  vec3 dirt = mix(soil * 0.95, vec3(0.62, 0.5, 0.4), 0.35);
  vec3 col = yard;
  // lawns: greener and drier patches (Atlanta's lawns are rarely even), a little darker by the walks
  vec4 nzl = texture2D(uNoise, wp / 17.0 + 0.61);
  vec3 lawn = grass * mix(0.85, 1.05, nz.g);
  lawn = mix(lawn, lawn * vec3(1.12, 1.04, 0.72), smoothstep(0.55, 0.8, nzl.r) * 0.55);        // drier, yellower
  lawn = mix(lawn, lawn * vec3(0.82, 0.95, 0.8), smoothstep(0.5, 0.75, nzl.g) * 0.45);          // lusher, darker
  float walkNear = texture2D(tLand3, luv).g;
  lawn *= 1.0 - smoothstep(0.05, 0.4, walkNear) * 0.12;
  yard = mix(yard, lawn, 0.6);
  col = yard;
  col = mix(col, lawn, wGrass);
  col = mix(col, dirt, road * (1.0 - paved));
  col = mix(col, grass * 0.9, park * (1.0 - lots));
  col = mix(col, asph * vec3(0.93, 0.93, 0.96), wRoad);
  col = mix(col, pave, wPave);
  // before the city reached here (the 1880s–1910s): pasture and old fields, not mown lawn
  float past = 1.0 - smoothstep(1898.0, 1930.0, uYear);
  vec4 nzp = texture2D(uNoise, wp / 61.0 + 0.37);
  // (a Georgia pasture in summer: green, tufted, yellower where it is dry; red clay where trodden)
  vec3 pasture = mix(vec3(0.33, 0.4, 0.17), vec3(0.22, 0.31, 0.12), smoothstep(0.3, 0.7, nzp.r)) * mix(0.88, 1.08, nzp.g);
  pasture = mix(pasture, vec3(0.42, 0.42, 0.2), smoothstep(0.6, 0.8, nzp.a) * 0.4);                 // drier
  pasture = mix(pasture, vec3(0.5, 0.36, 0.24), smoothstep(0.72, 0.86, nzp.b) * 0.5);               // bare, trodden clay
  col = mix(col, pasture, past * (1.0 - wRoad) * (1.0 - wPave) * (1.0 - road));
  // the running track's red surface from the 1960s; swimming pools from 1950; ponds and the
  // reservoirs always (their shapes and years are not recorded here: today's)
  col = mix(col, vec3(0.55, 0.22, 0.17), L2.g * smoothstep(1958.0, 1966.0, uYear));
  float poolL = texture2D(tLand3, luv).b;
  col = mix(col, vec3(0.07, 0.17, 0.2), L2.r * (1.0 - poolL * (1.0 - step(1950.0, uYear))));
  // beyond the mapped area: Atlanta's tree canopy over the neighbourhoods, roofs showing through
  vec2 dd = max(vec2(${(MAPPED.x0 + 30).toFixed(1)}, ${(MAPPED.z0 + 30).toFixed(1)}) - wp, wp - vec2(${(MAPPED.x1 - 30).toFixed(1)}, ${(MAPPED.z1 - 30).toFixed(1)}));
  float beyond = smoothstep(-60.0, 40.0, max(dd.x, dd.y));
  vec4 nzc = texture2D(uNoise, wp / 90.0), nzd = texture2D(uNoise, wp / 23.0 + 0.5);
  // seen from above, a forest of crowns: clumps of light and shade at tree scale, darker gaps
  vec4 nzt = texture2D(uNoise, wp / 14.0), nzs = texture2D(uNoise, wp / 5.5 + 0.21);
  float crowns = smoothstep(0.35, 0.75, nzt.r * 0.6 + nzs.g * 0.55);
  vec3 canopy = mix(vec3(0.07, 0.1, 0.05), vec3(0.2, 0.27, 0.11), crowns) * mix(0.75, 1.2, nzc.g);
  canopy = mix(canopy, vec3(0.26, 0.27, 0.14), smoothstep(0.62, 0.8, nzc.b) * 0.5);                 // pines and lawns
  canopy = mix(canopy, vec3(0.46, 0.45, 0.43), smoothstep(0.66, 0.72, nzd.g) * 0.6);                 // roofs through the trees
  col = mix(col, canopy, beyond);
  wGrass = mix(wGrass, 0.0, beyond); wRoad = mix(wRoad, 0.0, beyond); wPave = mix(wPave, 0.0, beyond);
  col *= mix(0.9, 1.06, nz.b) * 1.12;
  wSoil = (1.0 - max(max(wGrass, wRoad), wPave));
  diffuseColor.rgb *= col;
`;
const NORMAL = /* glsl */`
  {
    vec2 wp2 = vWPos.xz;
    vec3 nG = texture2D(tGrassN, wp2 / 3.0).xyz * 2.0 - 1.0;
    vec3 nS = texture2D(tSoilN, wp2 / 3.0).xyz * 2.0 - 1.0;
    vec3 nC = texture2D(tCobN, wp2 / 1.6).xyz * 2.0 - 1.0;
    vec3 tn = mix(nS, nG, clamp(wGrass + (1.0 - wSoil) * 0.0, 0.0, 1.0));
    tn = mix(tn, nC * 0.5, wPave);
    tn = mix(tn, vec3(0.0, 0.0, 1.0), wRoad * 0.85);
    vec3 Nw = normalize(normalize(vWNrm) + vec3(tn.x, 0.0, -tn.y) * 0.55);
    normal = normalize((viewMatrix * vec4(Nw, 0.0)).xyz);
  }
`;
