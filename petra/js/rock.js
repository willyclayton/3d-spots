// Petra's sandstone: rose-red, pink, white, ochre and maroon, laid down in
// bands that the wind and water have cut across, so the colour follows
// warped horizontal strata. One shader for the cliffs, the carved façades,
// the chambers and the steep ground; the valley floors are sand and gravel.
import * as THREE from 'three';
import { TEX } from '../../shared/engine/materials.js';

// world-space colour of the rock at p (needs uNoise)
const STRATA = /* glsl */`
  vec3 petraStrata(vec3 p, float swirl) {
    vec4 n1 = texture2D(uNoise, p.xz / 420.0);
    vec4 n2 = texture2D(uNoise, p.xz / 38.0 + p.y / 61.0);
    vec4 n3 = texture2D(uNoise, vec2(p.x + p.z, p.y) / 9.0);
    float t = p.y * 0.5 + 22.0 * (n1.r - 0.5) + (5.0 + 10.0 * swirl) * (n2.g - 0.5) + 1.2 * (n3.b - 0.5);
    float k = fract(t / 13.0) * 6.0;
    float i = floor(k), f = smoothstep(0.2, 0.8, fract(k));
    vec3 pal0 = vec3(0.60, 0.31, 0.23), pal1 = vec3(0.72, 0.45, 0.35), pal2 = vec3(0.47, 0.23, 0.18),
         pal3 = vec3(0.72, 0.55, 0.43), pal4 = vec3(0.68, 0.45, 0.27), pal5 = vec3(0.42, 0.22, 0.21);
    vec3 a = i < 0.5 ? pal0 : i < 1.5 ? pal1 : i < 2.5 ? pal2 : i < 3.5 ? pal3 : i < 4.5 ? pal4 : pal5;
    vec3 b = i < 0.5 ? pal1 : i < 1.5 ? pal2 : i < 2.5 ? pal3 : i < 3.5 ? pal4 : i < 4.5 ? pal5 : pal0;
    vec3 c = mix(a, b, f);
    // fine laminations within the bands
    float lam = p.y * 5.3 + 3.0 * n3.r + 8.0 * n2.b;
    c *= 1.0 + 0.07 * sin(lam) * (1.0 - smoothstep(0.25, 0.9, fwidth(lam)));
    // the bands show strongly only in places (the "silk" rock); elsewhere the rock is a warm rose-brown
    vec3 rose = vec3(0.62, 0.34, 0.25) * (0.9 + 0.2 * n1.b);
    float show = clamp(0.18 + 0.55 * swirl + 0.6 * (n1.g - 0.5), 0.08, 0.95);
    show *= 1.0 - 0.5 * smoothstep(0.3, 1.2, fwidth(t / 13.0) * 6.0);           // calmer in the distance
    return mix(rose, c, show);
  }`;

// desert varnish (needs uNoise)
const VARNISH = /* glsl */`
  // desert varnish: dark streaks running down steep faces
  float petraVarnish(vec3 p, vec3 n) {
    float steep = smoothstep(0.55, 0.9, 1.0 - abs(n.y));
    vec2 q = abs(n.x) > abs(n.z) ? vec2(p.z, p.y) : vec2(p.x, p.y);
    float s = texture2D(uNoise, vec2(q.x / 9.0, q.y / 70.0)).g * 0.65 + texture2D(uNoise, vec2(q.x / 3.1, q.y / 31.0)).b * 0.35;
    return steep * smoothstep(0.44, 0.74, s);
  }`;

// triplanar detail: albedo luminance and a normal perturbation
const TRIPLANAR = /* glsl */`
  vec3 triW(vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); return w / (w.x + w.y + w.z); }
  float triLum(sampler2D t, vec3 p, vec3 w, float sc) {
    float a = dot(texture2D(t, p.zy / sc).rgb, vec3(0.33)), b = dot(texture2D(t, p.xz / sc).rgb, vec3(0.33)), c = dot(texture2D(t, p.xy / sc).rgb, vec3(0.33));
    return a * w.x + b * w.y + c * w.z;
  }
  vec3 triNormal(sampler2D t, vec3 p, vec3 n, vec3 w, float sc, float k) {
    vec3 tx = texture2D(t, p.zy / sc).xyz * 2.0 - 1.0, ty = texture2D(t, p.xz / sc).xyz * 2.0 - 1.0, tz = texture2D(t, p.xy / sc).xyz * 2.0 - 1.0;
    vec3 nx = vec3(0.0, tx.y, tx.x) * sign(n.x), ny = vec3(ty.x, 0.0, ty.y) * sign(n.y), nz = vec3(tz.x, tz.y, 0.0) * sign(n.z);
    return normalize(n + k * (nx * w.x + ny * w.y + nz * w.z));
  }`;

const VERT = (sh) => sh.vertexShader
  .replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWNrm; varying float vRocky; varying float vAO;\n#ifdef USE_ROCKY\nattribute float aRocky;\n#endif\n#ifdef USE_AO\nattribute float aAO;\n#endif')
  .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_ROCKY\nvRocky = aRocky;\n#else\nvRocky = 0.0;\n#endif\n#ifdef USE_AO\nvAO = aAO;\n#else\nvAO = 1.0;\n#endif')
  .replace('#include <fog_vertex>', `#include <fog_vertex>
    #ifdef USE_INSTANCING
      vWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
      vWNrm = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
    #else
      vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
      vWNrm = normalize(mat3(modelMatrix) * objectNormal);
    #endif`);

// the doorways cut through the rock walls (see Voids.door): discard there
export const DOORS = { uDoorA: { value: [] }, uDoorB: { value: [] }, uDoorN: { value: 0 } };
const MAX_DOORS = 24;
export function setDoors(doors) {
  const A = [], B = [];
  for (let i = 0; i < MAX_DOORS; i++) {
    const d = doors[i];
    A.push(d ? new THREE.Vector4(d.cx, d.base, d.cz, d.width / 2) : new THREE.Vector4());
    B.push(d ? new THREE.Vector4(d.nx, d.nz, d.height, d.depth) : new THREE.Vector4());
  }
  DOORS.uDoorA.value = A; DOORS.uDoorB.value = B; DOORS.uDoorN.value = Math.min(doors.length, MAX_DOORS);
}
const DOOR_TEST = /* glsl */`
  for (int i = 0; i < ${MAX_DOORS}; i++) {
    if (i >= uDoorN) break;
    vec4 A = uDoorA[i], B = uDoorB[i];
    vec3 d = vWPos - A.xyz;
    float u = abs(d.x * -B.y + d.z * B.x), w = d.x * B.x + d.z * B.y;
    if (u < A.w && d.y > 0.0 && d.y < B.z && w < 0.4 && w > -B.w) discard;
  }`;

// The cliffs, façades and chambers. `swirl` makes the bands wilder (the
// colours of the Royal Tombs and the Siq), `doors` cuts the doorways.
export function rockMaterial({ swirl = 0.5, tint = 0xffffff, doors = false, side = THREE.FrontSide, roughness = 0.92, ao = false, high = true } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: tint, roughness, metalness: 0, side });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uNoise: { value: TEX.noise }, tRock: { value: TEX.rock }, tRockN: { value: TEX.rockN }, uSwirl: { value: swirl } }, doors ? DOORS : {});
    sh.vertexShader = VERT(sh);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos; varying vec3 vWNrm; varying float vAO;
        uniform sampler2D uNoise, tRock, tRockN; uniform float uSwirl;
        ${doors ? `uniform vec4 uDoorA[${MAX_DOORS}]; uniform vec4 uDoorB[${MAX_DOORS}]; uniform int uDoorN;` : ''}
        ${STRATA}
        ${VARNISH}
        ${TRIPLANAR}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        ${doors ? DOOR_TEST : ''}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 wn = normalize(vWNrm);
        vec3 tw = triW(wn);
        ${high ? 'float lum = triLum(tRock, vWPos, tw, 2.3) * 0.35 + triLum(tRock, vWPos, tw, 6.0) * 0.4 + triLum(tRock, vWPos, tw, 23.0) * 0.25;' : 'float lum = triLum(tRock, vWPos, tw, 3.0) * 0.6 + triLum(tRock, vWPos, tw, 17.0) * 0.4;'}
        diffuseColor.rgb *= petraStrata(vWPos, uSwirl) * (0.45 + 0.95 * lum) * 1.15;
        diffuseColor.rgb *= 1.0 - 0.5 * petraVarnish(vWPos, wn);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 wn2 = normalize(vWNrm);
          if (!gl_FrontFacing) wn2 = -wn2;
          vec3 pn = triNormal(tRockN, vWPos, wn2, triW(wn2), 2.4, 0.8);
          ${high ? 'pn = triNormal(tRockN, vWPos + 7.0, pn, triW(wn2), 8.5, 0.9);' : ''}
          normal = normalize((viewMatrix * vec4(pn, 0.0)).xyz);
        }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        // light bounced between sunlit sandstone walls: warm, and never black
        reflectedLight.indirectDiffuse *= mix(vec3(1.25, 0.82, 0.62), vec3(1.0), vAO) * (0.5 + 0.5 * vAO);
        reflectedLight.indirectSpecular *= 0.4 + 0.6 * vAO;
        reflectedLight.directDiffuse *= 0.9 + 0.1 * vAO;`);
  };
  if (ao) m.defines = { ...(m.defines || {}), USE_AO: '' };
  m.customProgramCacheKey = () => `petra-rock-${swirl}-${doors}-${side}-${ao}-${high}`;
  return m;
}

export function rockDepthMaterial() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, DOORS);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWPos;\nuniform vec4 uDoorA[${MAX_DOORS}]; uniform vec4 uDoorB[${MAX_DOORS}]; uniform int uDoorN;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${DOOR_TEST}`);
  };
  m.customProgramCacheKey = () => 'petra-rock-depth';
  return m;
}

// The ground: sand and gravel where it is level, rock where it is steep or
// high; the void mask cuts it away over the Siq, the plazas and the forecourts.
const MAX_REGIONS = 24;
export function groundMaterial({ mask = null, cut = true, paths = null } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0 });
  const rects = mask ? mask.rects : [];
  const W = [], U = [];
  for (let i = 0; i < MAX_REGIONS; i++) { W.push(rects[i]?.world || new THREE.Vector4(1, 1, 0, 0)); U.push(rects[i]?.uv || new THREE.Vector4()); }
  const uniforms = {
    uNoise: { value: TEX.noise }, tRock: { value: TEX.rock }, tRockN: { value: TEX.rockN }, tSand: { value: TEX.sand }, tSandN: { value: TEX.sandN },
    tGravel: { value: TEX.gravel }, tGravelN: { value: TEX.gravelN },
    uMask: { value: mask ? mask.tex : null }, uRectW: { value: W }, uRectU: { value: U }, uRectN: { value: Math.min(rects.length, MAX_REGIONS) },
    uPaths: { value: paths },
  };
  m.userData.uniforms = uniforms;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = VERT(sh);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos; varying vec3 vWNrm; varying float vRocky; varying float vAO;
        uniform sampler2D uNoise, tRock, tRockN, tSand, tSandN, tGravel, tGravelN, uMask;
        uniform vec4 uRectW[${MAX_REGIONS}]; uniform vec4 uRectU[${MAX_REGIONS}]; uniform int uRectN;
        float gRockW = 0.0, gPathW = 0.0;
        ${STRATA}
        ${VARNISH}
        ${TRIPLANAR}
        float voidDist(vec2 p) {
          for (int i = 0; i < ${MAX_REGIONS}; i++) {
            if (i >= uRectN) break;
            vec4 r = uRectW[i];
            if (p.x >= r.x && p.y >= r.y && p.x <= r.z && p.y <= r.w) {
              vec2 t = (p - r.xy) / (r.zw - r.xy);
              vec4 u = uRectU[i];
              float v = texture2D(uMask, mix(u.xy, u.zw, t)).r * 255.0;
              return (v - 128.0) / 16.0;
            }
          }
          return 99.0;
        }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        ${cut ? 'if (voidDist(vWPos.xz) < 0.6) discard;' : ''}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 wn = normalize(vWNrm);
          vec3 tw = triW(wn);
          vec2 wp = vWPos.xz;
          vec4 nz = texture2D(uNoise, wp / 190.0), nz2 = texture2D(uNoise, wp / 23.0 + 0.37);
          float slope = 1.0 - wn.y;
          gRockW = max(smoothstep(0.1, 0.26, slope + (nz.r - 0.5) * 0.22), smoothstep(0.35, 0.75, vRocky + (nz2.r - 0.5) * 0.3));
          vec3 grav = mix(texture2D(tGravel, wp / 3.0).rgb, texture2D(tGravel, wp / 13.0).rgb, 0.4);
          vec3 sand = mix(grav, texture2D(tSand, wp / 9.0).rgb, smoothstep(0.5, 0.75, nz2.g) * 0.5) * vec3(1.12, 0.86, 0.74);
          float lum = triLum(tRock, vWPos, tw, 7.0) * 0.6 + triLum(tRock, vWPos, tw, 29.0) * 0.4;
          vec3 rock = petraStrata(vWPos, 0.0) * (0.55 + 0.75 * lum) * 1.15;
          // the sand picks up the rock's colour
          sand *= mix(vec3(1.0), petraStrata(vWPos + vec3(0.0, 3.0, 0.0), 0.2) * 1.6, 0.35);
          rock *= 1.0 - 0.48 * petraVarnish(vWPos, wn);
          diffuseColor.rgb *= mix(sand, rock, gRockW) * mix(0.9, 1.08, nz.g);
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 wn2 = normalize(vWNrm);
          vec3 tw2 = triW(wn2);
          vec3 pr = triNormal(tRockN, vWPos, wn2, tw2, 7.0, 0.8);
          vec3 ps = normalize(wn2 + vec3(texture2D(tSandN, vWPos.xz / 4.0).x * 2.0 - 1.0, 0.0, texture2D(tSandN, vWPos.xz / 4.0).y * 2.0 - 1.0) * 0.35);
          normal = normalize((viewMatrix * vec4(normalize(mix(ps, pr, gRockW)), 0.0)).xyz);
        }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        // light bounced between sunlit sandstone walls: warm, and never black
        reflectedLight.indirectDiffuse *= mix(vec3(1.25, 0.82, 0.62), vec3(1.0), vAO) * (0.5 + 0.5 * vAO);
        reflectedLight.indirectSpecular *= 0.4 + 0.6 * vAO;
        reflectedLight.directDiffuse *= 0.9 + 0.1 * vAO;`);
  };
  m.defines = { ...(m.defines || {}), USE_ROCKY: '', USE_AO: '' };
  m.customProgramCacheKey = () => `petra-ground-${cut}`;
  return m;
}

// shadows from the ground also have the holes
export function groundDepthMaterial(ground) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, ground.userData.uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos;
        uniform sampler2D uMask; uniform vec4 uRectW[${MAX_REGIONS}]; uniform vec4 uRectU[${MAX_REGIONS}]; uniform int uRectN;
        float voidDist(vec2 p) {
          for (int i = 0; i < ${MAX_REGIONS}; i++) {
            if (i >= uRectN) break;
            vec4 r = uRectW[i];
            if (p.x >= r.x && p.y >= r.y && p.x <= r.z && p.y <= r.w) {
              vec2 t = (p - r.xy) / (r.zw - r.xy);
              vec4 u = uRectU[i];
              return (texture2D(uMask, mix(u.xy, u.zw, t)).r * 255.0 - 128.0) / 16.0;
            }
          }
          return 99.0;
        }`)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (voidDist(vWPos.xz) < 0.6) discard;');
  };
  m.customProgramCacheKey = () => 'petra-ground-depth';
  return m;
}
