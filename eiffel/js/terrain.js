// The ground round the tower, as a function (no elevation tiles: the
// city's rooftops swamp them, and the shape is simple). In the tower frame
// (x towards the Trocadéro, z across): the Champ de Mars is level; the quay
// drops by vertical walls to the Seine, about 7 m below; across the river
// the Trocadéro hill climbs some 27 m to the palace. The foundation pits are
// cut out of the ground while they are open.
import * as THREE from 'three';
import { fbm2, smoothstep, clamp, lerp } from '../../shared/engine/util.js';
import { gridLines, gridGeometry, skirtGeometry } from '../../shared/engine/heightfield.js';
import { TEX } from '../../shared/engine/materials.js';
import { TOWER_ROT, W, I } from './profile.js';

export const RIVER = { a0: 112, a1: 248, water: -7.2, bed: -10.5 };
export const TROCA = { a: 700, top: 27 };

// world <-> tower frame
const CR = Math.cos(TOWER_ROT), SR = Math.sin(TOWER_ROT);
export const toTower = (x, z) => [x * CR - z * SR, x * SR + z * CR];
export const toWorldT = (a, b) => [a * CR + b * SR, -a * SR + b * CR];

export class Terrain {
  // height in the tower frame
  heightT(a, b, detail = true) {
    let h = 0;
    if (a > RIVER.a0 && a < RIVER.a1) {
      // the river between its quay walls
      const e = Math.min(a - RIVER.a0, RIVER.a1 - a);
      h = lerp(0.2, RIVER.bed, smoothstep(0, 3, e));
    } else if (a >= RIVER.a1) {
      // the right bank: the quay, then the gardens up the Trocadéro hill
      const t = clamp((a - 270) / (TROCA.a - 60 - 270), 0, 1);
      h = 0.6 + TROCA.top * smoothstep(0, 1, t) * 0.97 + (a > TROCA.a - 60 ? TROCA.top * 0.03 : 0);
      h += Math.max(0, Math.abs(b) - 260) * 0.012 * t;
    } else {
      // the left bank: the Champ de Mars, falling very gently to the quay
      h = a > 60 ? lerp(0, 0.25, clamp((a - 60) / 50, 0, 1)) : 0;
    }
    if (detail && !(a > RIVER.a0 && a < RIVER.a1)) h += (fbm2(a * 0.05, b * 0.05, 2, 3) - 0.5) * 0.12;
    return h;
  }

  heightAt(x, z, detail = true) { const [a, b] = toTower(x, z); return this.heightT(a, b, detail); }

  build(quality = 'high') {
    const fine = quality === 'low' ? 5 : quality === 'medium' ? 3.5 : 2.5;
    const xs = gridLines(-2600, 2600, -260, 300, fine);
    const zs = gridLines(-2600, 2600, -260, 260, fine);
    // the grid is laid out in the tower frame; positions go to the world
    const g = gridGeometry(xs, zs, (a, b) => this.heightT(a, b));
    const sg = skirtGeometry(xs, zs, (a, b) => this.heightT(a, b), { center: [0, 0], yFar: () => 2 });
    for (const geo of [g, sg]) {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const [x, z] = toWorldT(p.getX(i), p.getZ(i)); p.setX(i, x); p.setZ(i, z); }
      geo.computeVertexNormals(); geo.computeBoundingSphere();
    }
    const nrm = sg.attributes.normal; for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0);
    return { geometry: g, skirt: sg };
  }

  material() {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
    const pits = [];
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x0 = I(0) - 5, x1 = W(0) + 5;
      pits.push(new THREE.Vector4(sx * (x0 + x1) / 2, sz * (x0 + x1) / 2, (x1 - x0) / 2, (x1 - x0) / 2));
    }
    const U = {
      uNoise: { value: TEX.noise }, uPitOn: { value: 0 }, uPits: { value: pits }, uSite: { value: 1 },
      uRot: { value: new THREE.Vector2(CR, SR) },
      tSoil: { value: TEX.soil }, tSoilN: { value: TEX.soilN }, tGrass: { value: TEX.grass }, tGrassN: { value: TEX.grassN },
      tCob: { value: TEX.cobble }, tCobN: { value: TEX.cobbleN }, tAsph: { value: TEX.asphalt },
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
          uniform sampler2D uNoise, tSoil, tSoilN, tGrass, tGrassN, tCob, tCobN, tAsph;
          uniform float uPitOn, uSite; uniform vec4 uPits[4]; uniform vec2 uRot;
          float grassW, roadW, cobW;`)
        .replace('#include <map_fragment>', ALBEDO)
        .replace('#include <normal_fragment_maps>', NORMAL);
    };
    m.customProgramCacheKey = () => 'eiffel-terrain';
    return m;
  }
}

// ground cover, in the tower frame (a, b): the work site round the tower
// (bare earth, fading as the gardens of 1889 are laid), lawns and gravel on
// the Champ de Mars, cobbled quays and avenues, the Trocadéro gardens
const ALBEDO = /* glsl */`
  vec2 wp = vWPos.xz;
  vec2 tp = vec2(uRot.x * wp.x - uRot.y * wp.y, uRot.y * wp.x + uRot.x * wp.y);
  if (uPitOn > 0.5) for (int i = 0; i < 4; i++) { vec2 d = abs(tp - uPits[i].xy); if (d.x < uPits[i].z && d.y < uPits[i].w) discard; }
  vec4 nz = texture2D(uNoise, wp / 260.0), nz2 = texture2D(uNoise, wp / 37.0 + 0.3);
  vec3 soil = mix(texture2D(tSoil, wp / 3.0).rgb, texture2D(tSoil, wp / 11.0).rgb, 0.4);
  vec3 grass = mix(texture2D(tGrass, wp / 4.0).rgb, texture2D(tGrass, wp / 13.0).rgb, 0.5);
  vec3 cob = texture2D(tCob, wp / 1.92).rgb * 1.5;
  vec3 asph = texture2D(tAsph, wp / 5.0).rgb * 1.7;
  float a = tp.x, b = tp.y;
  // lawns: Champ de Mars parterres (between the paths), Trocadéro gardens
  float lawnCM = step(a, -150.0) * step(-980.0, a) * step(abs(b), 150.0) * step(18.0, abs(b)) * step(0.6, fract((-a) / 70.0) + 0.45);
  float lawnTr = step(285.0, a) * step(a, 640.0) * step(abs(b), 240.0) * step(14.0, abs(b));
  grassW = max(lawnCM, lawnTr) * mix(0.8, 1.0, nz2.g);
  // streets: the quays, the avenues either side of the Champ de Mars, the bridge approaches
  float quayL = step(88.0, a) * step(a, 112.0), quayR = step(248.0, a) * step(a, 272.0);
  float aves = step(240.0, abs(b)) * step(abs(b), 262.0) * step(a, 80.0);
  roadW = max(quayL, max(quayR, aves));
  cobW = step(abs(b), 9.0) * step(250.0, a) * step(a, 690.0);
  // the work site, bare earth trodden by carts
  float site = smoothstep(150.0, 110.0, length(tp)) * uSite;
  // the city round about: paved and macadam streets
  float champ = step(-1012.0, a) * step(a, 96.0) * step(abs(b), 240.0);
  float troca = step(278.0, a) * step(a, 795.0) * step(abs(b), 285.0);
  float cityW = (1.0 - max(champ, troca)) * (1.0 - step(84.0, a) * step(a, 278.0));
  vec3 street = mix(asph * vec3(0.93, 0.93, 0.95), cob * 0.8, 0.3 + 0.3 * nz.r);
  vec3 col = mix(mix(soil * 1.05, vec3(0.6, 0.57, 0.52), 0.4), grass, grassW);
  col = mix(col, street, cityW);
  // 1889: lawns and winding paths laid out round the foot of the tower
  float gardenW = step(-150.0, a) * step(a, 84.0) * step(70.0, abs(b)) * step(abs(b), 236.0)
    * smoothstep(0.47, 0.53, texture2D(uNoise, tp / 90.0).r + 0.12) * clamp((1.0 - uSite) / 0.7, 0.0, 1.0);
  grassW = max(grassW, gardenW);
  col = mix(col, grass, gardenW);
  col = mix(col, asph, roadW * 0.9);
  col = mix(col, cob, cobW);
  col = mix(col, soil * vec3(0.95, 0.88, 0.8), site * (1.0 - roadW));
  col *= mix(0.92, 1.06, nz.g) * 1.2;
  diffuseColor.rgb *= col;
`;
const NORMAL = /* glsl */`
  {
    vec2 wp2 = vWPos.xz;
    vec3 nS = texture2D(tSoilN, wp2 / 3.0).xyz * 2.0 - 1.0;
    vec3 nG = texture2D(tGrassN, wp2 / 4.0).xyz * 2.0 - 1.0;
    vec3 nC = texture2D(tCobN, wp2 / 1.92).xyz * 2.0 - 1.0;
    vec3 tn = mix(mix(nS, nG, grassW), nC, cobW);
    tn = mix(tn, vec3(0.0, 0.0, 1.0), roadW * 0.8);
    vec3 Nw = normalize(normalize(vWNrm) + vec3(tn.x, 0.0, -tn.y) * 0.7);
    normal = normalize((viewMatrix * vec4(Nw, 0.0)).xyz);
  }
`;
