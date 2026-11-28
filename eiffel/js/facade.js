// Facades and mansard roofs drawn in the shader, so that a plain box reads
// as a Paris apartment building: shopfronts on the ground floor, rows of
// tall windows fitted to the wall's length, wrought-iron balconies on the
// second and fifth floors, a cornice; above it a zinc mansard with dormers.
// Sizes are in metres whatever the box's scale (taken from the instance
// matrix), and the pattern fades to its average in the distance.
import * as THREE from 'three';

// x: metres along the wall (0..w), y: metres up (0..H)
// p: (bay, ground floor height, storey height, window width / bay)
// returns (window, balcony, cornice, shopfront)
const FACADE_FN = /* glsl */`
  vec4 facadeMask(float x, float w, float y, float H, vec4 p) {
    float nb = max(1.0, floor(w / p.x + 0.5));
    float u = x / w * nb;
    float bx = fract(u) - 0.5;
    float ax = fwidth(u), ay = fwidth(y / p.z);
    float fade = smoothstep(0.22, 0.55, max(ax, ay));
    float shop = 0.0, win = 0.0, balc = 0.0;
    if (y < p.y) {
      float fy = y / p.y;
      shop = step(abs(bx), 0.36) * step(fy, 0.78) * step(0.02, fy);
    } else {
      float s = (y - p.y) / p.z, fl = floor(s), fy = fract(s);
      float top = step(H - 0.9, y);
      win = step(abs(bx), p.w * 0.5) * step(0.2, fy) * step(fy, 0.88) * (1.0 - top);
      balc = (fl < 0.5 || abs(fl - 3.0) < 0.5) ? step(0.13, fy) * step(fy, 0.21) : 0.0;
    }
    float corn = step(H - 0.8, y);
    win = mix(win, p.w * 0.6, fade);
    shop = mix(shop, 0.6, fade * step(y, p.y));
    balc = mix(balc, 0.0, fade);
    // keep the corners solid stone
    float edge = step(min(x, w - x), 0.6);
    return vec4(win, balc, corn, shop) * (1.0 - edge * vec4(1.0, 0.0, 0.0, 1.0));
  }`;

// the box's size in metres: from the instance matrix, or the mesh's own scale
const SCALE = /* glsl */`
  #ifdef USE_INSTANCING
    vec3 fSc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  #else
    vec3 fSc = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
  #endif`;

// Walls on the unit box (x, z from -0.5 to 0.5, y from 0 to 1), sized by
// the instance (or mesh) scale. bay, ground, storey in metres; win is the
// window's share of a bay.
export function facadeMaterial({ color = 0xffffff, bay = 3.4, ground = 4.4, storey = 3.0, win = 0.4, glass = 0x171b20, shop = 0x2a2018 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.88, metalness: 0.0 });
  const g = new THREE.Color(glass), s = new THREE.Color(shop);
  const v3 = (c) => `vec3(${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)})`;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFacade = { value: new THREE.Vector4(bay, ground, storey, win) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vFac; varying float vFacH;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          ${SCALE}
          vec3 an = abs(objectNormal);
          vec3 p = (position + vec3(0.5, 0.0, 0.5)) * fSc;
          if (an.x > 0.5) vFac = vec4(p.z, fSc.z, p.y, 0.0);
          else if (an.z > 0.5) vFac = vec4(p.x, fSc.x, p.y, 0.0);
          else vFac = vec4(0.0, 1.0, p.y, 1.0);
          vFacH = fSc.y;
        }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec4 uFacade; varying vec4 vFac; varying float vFacH; float gWin = 0.0;
        ${FACADE_FN}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        if (vFac.w < 0.5) {
          vec4 F = facadeMask(vFac.x, vFac.y, vFac.z, vFacH, uFacade);
          vec3 c = diffuseColor.rgb;
          c *= 1.0 + F.z * 0.1;
          c = mix(c, ${v3(g)}, F.x);
          c = mix(c, ${v3(s)}, F.w);
          c = mix(c, vec3(0.05, 0.05, 0.05), F.y * 0.8);
          c *= mix(0.82, 1.0, smoothstep(0.0, 5.0, vFac.z));
          diffuseColor.rgb = c;
          gWin = F.x + F.w * 0.5;
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.15, gWin);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.55, gWin);`);
  };
  m.customProgramCacheKey = () => `facade-${bay}-${ground}-${storey}-${win}-${glass}-${shop}`;
  return m;
}

// the unit box for facades: y from 0 to 1
export function unitBox() {
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.translate(0, 0.5, 0);
  return g;
}

// A mansard: a unit roof on a footprint of 1 x 1 and 1 high, whose two
// slopes are set back by fixed distances in metres (aInset) whatever the
// instance's size: steep (about 70°) to the break, then a gentle top.
export function mansardGeometry() {
  const pos = [], ins = [];
  const rings = [[0, 0], [0.72, 1.5], [1, 3.4]];
  const corners = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  const V = (c, r) => ({ p: new THREE.Vector3(corners[c][0], rings[r][0], corners[c][1]), i: rings[r][1] });
  // a triangle wound to face `out`
  const tri = (a, b, c, out) => {
    const n = b.p.clone().sub(a.p).cross(c.p.clone().sub(a.p));
    const vs = n.dot(out) >= 0 ? [a, b, c] : [a, c, b];
    for (const v of vs) { pos.push(v.p.x, v.p.y, v.p.z); ins.push(v.i); }
  };
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
    const n = (c + 1) % 4;
    const out = new THREE.Vector3(corners[c][0] + corners[n][0], 0, corners[c][1] + corners[n][1]);
    const a = V(c, r), b = V(n, r), cc = V(n, r + 1), d = V(c, r + 1);
    tri(a, b, cc, out); tri(a, cc, d, out);
  }
  const up = new THREE.Vector3(0, 1, 0);
  tri(V(0, 2), V(1, 2), V(2, 2), up); tri(V(0, 2), V(2, 2), V(3, 2), up);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aInset', new THREE.Float32BufferAttribute(ins, 1));
  g.computeVertexNormals();
  return g;
}

export function mansardMaterial({ color = 0xffffff } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.66, metalness: 0.15, flatShading: true });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aInset; varying vec3 vRoof;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          ${SCALE}
          float ix = min(aInset / fSc.x, 0.47), iz = min(aInset / fSc.z, 0.47);
          transformed.x = sign(position.x) * (0.5 - ix);
          transformed.z = sign(position.z) * (0.5 - iz);
          // which way the face looks decides the coordinate along it
          vec3 an = abs(objectNormal);
          float along = an.x > an.z ? (transformed.z + 0.5) * fSc.z : (transformed.x + 0.5) * fSc.x;
          float len = an.x > an.z ? fSc.z : fSc.x;
          vRoof = vec3(along, position.y, an.y > 0.9 ? -len : len);
        }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRoof;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          float len = abs(vRoof.z);
          float nb = max(1.0, floor(len / 3.4 + 0.5));
          float u = vRoof.x / len * nb, bx = fract(u) - 0.5;
          float fade = smoothstep(0.2, 0.5, fwidth(u));
          float low = step(vRoof.y, 0.72) * step(0.0, vRoof.z);
          float dorm = step(abs(bx), 0.2) * step(0.12, vRoof.y) * step(vRoof.y, 0.66);
          float pane = step(abs(bx), 0.12) * step(0.18, vRoof.y) * step(vRoof.y, 0.55);
          dorm = mix(dorm, 0.25, fade) * low; pane = mix(pane, 0.12, fade) * low;
          float seam = mix(step(0.82, fract(vRoof.x / 0.55)) * 0.06, 0.0, smoothstep(0.3, 0.8, fwidth(vRoof.x / 0.55)));
          vec3 c = diffuseColor.rgb * (1.0 - seam) * (vRoof.z < 0.0 ? 0.72 : 1.0);
          c = mix(c, vec3(0.72, 0.70, 0.66), dorm);
          c = mix(c, vec3(0.08, 0.09, 0.11), pane);
          diffuseColor.rgb = c;
        }`);
  };
  m.customProgramCacheKey = () => 'mansard';
  return m;
}
