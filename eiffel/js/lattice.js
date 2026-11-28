// Draws the tower's members as instanced bars, one mesh per material.
//
// Each bar is the unit beam (along +y from 0 to 1, section ±0.5) placed by
// its instance matrix: width across in the plane of its face, depth along
// the face's normal. A lattice bar is drawn with a procedural riveted
// lattice (flanges, crossed diagonals, rivets) whose cells keep their real
// size, square to the face; faces too narrow for a lattice are solid. In
// the distance the lattice fades to its average coverage (alpha to
// coverage), so it reads as the fine mesh it is instead of flickering.
//
// The build: each instance carries the day it was fixed (and, for scaffolds
// and other temporary works, the day it was taken away). Bars not yet fixed
// are collapsed; a bar being fixed grows from its start to its end in about
// a day and glows like freshly driven rivets for a few days after.
import * as THREE from 'three';
import { PAINT, dayOf } from './data/site.js';

let LATTICE = null;
function latticeTexture() {
  if (LATTICE) return LATTICE;
  const N = 128, cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, N, N);
  g.fillStyle = '#fff'; g.strokeStyle = '#fff';
  const fl = 15;
  g.fillRect(0, 0, N, fl); g.fillRect(0, N - fl, N, fl);          // flanges (angle irons) along the bar
  g.fillRect(0, 0, 7, N);                                          // a batten at each cell
  g.lineWidth = 10; g.lineCap = 'butt';
  g.beginPath(); g.moveTo(0, fl * 0.5); g.lineTo(N, N - fl * 0.5); g.moveTo(0, N - fl * 0.5); g.lineTo(N, fl * 0.5); g.stroke();
  // rivets, slightly darker
  g.fillStyle = 'rgba(200,200,200,1)';
  for (let x = 6; x < N; x += 14) for (const y of [fl * 0.5, N - fl * 0.5]) { g.beginPath(); g.arc(x, y, 2.2, 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  LATTICE = t;
  return t;
}

// the unit beam: four sides with uv (u along, v across) and a flag saying
// whether the side spans the bar's width (0) or its depth (1); end caps
function unitBeam() {
  const pos = [], nor = [], uv = [], face = [];
  const quad = (a, b, c, d, n, f) => {
    for (const [p, t] of [[a, [0, 0]], [b, [1, 0]], [c, [1, 1]], [a, [0, 0]], [c, [1, 1]], [d, [0, 1]]]) { pos.push(...p); nor.push(...n); uv.push(...t); face.push(f); }
  };
  const h = 0.5;
  // u runs along y; the quad corners are (y0, across0), (y1, across0), (y1, across1), (y0, across1)
  quad([-h, 0, h], [-h, 1, h], [h, 1, h], [h, 0, h], [0, 0, 1], 0);     // +z side spans x (width)
  quad([h, 0, -h], [h, 1, -h], [-h, 1, -h], [-h, 0, -h], [0, 0, -1], 0);
  quad([h, 0, h], [h, 1, h], [h, 1, -h], [h, 0, -h], [1, 0, 0], 1);     // +x side spans z (depth)
  quad([-h, 0, -h], [-h, 1, -h], [-h, 1, h], [-h, 0, h], [-1, 0, 0], 1);
  quad([-h, 1, -h], [h, 1, -h], [h, 1, h], [-h, 1, h], [0, 1, 0], 2);   // caps (always solid)
  quad([-h, 0, -h], [-h, 0, h], [h, 0, h], [h, 0, -h], [0, -1, 0], 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 1));
  return g;
}

export const BUILD = { uDay: { value: 0 }, uPaint: { value: 0 }, uLat: { value: null } };

const VERT_PARS = `
  attribute float aBuild; attribute float aRemove; attribute vec3 aDims; attribute float aFace;
  uniform float uDay;
  varying vec2 vLat; varying float vSolid; varying float vFresh; varying vec3 vPl;`;
const VERT_BUILD = `
  {
    float age = uDay - aBuild;
    float grow = clamp(age / 0.8, 0.0, 1.0);
    if (age < 0.0 || uDay > aRemove) transformed = vec3(0.0);
    else transformed.y *= grow;
    vFresh = 1.0 - smoothstep(0.0, 5.0, age);
    float fw = aFace < 0.5 ? aDims.y : aDims.z;
    float n = max(1.0, floor(fw / 1.15 + 0.5));
    vLat = vec2(uv.x * aDims.x / (fw / n), uv.y * n);
    vSolid = (aFace > 1.5 || fw < 0.45) ? 1.0 : 0.0;
    vPl = vec3(uv.x * aDims.x, uv.y * fw, aFace);
  }`;
const FRAG_PARS = `
  uniform sampler2D uLat; uniform float uPaint;
  varying vec2 vLat; varying float vSolid; varying float vFresh; varying vec3 vPl;`;
// the restaurant pavilions: tall windows along their long sides
const FRAG_WINDOWS = `
  if (vPl.z > 0.5 && vPl.z < 1.5) {
    float u = vPl.x / 3.5, bx = fract(u) - 0.5;
    float win = step(abs(bx), 0.3) * step(abs(vPl.y - 3.0), 1.9);
    win = mix(win, 0.42, smoothstep(0.25, 0.6, fwidth(u)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.11, 0.12, 0.14), win);
    diffuseColor.rgb *= 1.0 - 0.25 * step(2.7, abs(vPl.y - 3.0));
  }`;
const FRAG_ALPHA = `
  {
    float a = texture2D(uLat, vLat).a;
    float fw = max(fwidth(vLat.x), fwidth(vLat.y));
    a = mix(a, 0.52, smoothstep(0.12, 0.55, fw));
    diffuseColor.a = mix(a, 1.0, vSolid);
  }`;

function patchMaterial(m, { lattice, paint, glow = 0.55, windows = false }) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, BUILD);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_BUILD}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        ${lattice ? FRAG_ALPHA : ''}
        ${windows ? FRAG_WINDOWS : ''}
        ${paint ? `diffuseColor.rgb *= mix(vec3(${hex(PAINT.workshop)}), vec3(${hex(PAINT.final)}), uPaint);` : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.42, 0.12) * vFresh * vFresh * ${glow.toFixed(2)};`);
  };
  m.customProgramCacheKey = () => `eiffel-${lattice}-${paint}-${glow}-${windows}`;
  return m;
}
const hex = (h) => { const c = new THREE.Color(h); return `${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}`; };

// a shadow-casting depth material with the same build and lattice
function depthMaterial(lattice) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, BUILD);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_BUILD}`);
    if (lattice) {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          if (vSolid < 0.5 && texture2D(uLat, vLat).a < 0.5) discard;`);
    }
  };
  m.customProgramCacheKey = () => `eiffel-depth-${lattice}`;
  return m;
}

const MATS = {
  'lattice/iron': () => patchMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68, metalness: 0.15, alphaToCoverage: true, side: THREE.DoubleSide }), { lattice: true, paint: true }),
  'solid/iron': () => patchMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.2 }), { lattice: false, paint: true }),
  'solid/cast': () => patchMaterial(new THREE.MeshStandardMaterial({ color: 0x55504c, roughness: 0.5, metalness: 0.5 }), { lattice: false, paint: false }),
  'solid/deck': () => patchMaterial(new THREE.MeshStandardMaterial({ color: 0x6b5d50, roughness: 0.85, metalness: 0.05 }), { lattice: false, paint: false, glow: 0.2 }),
  'solid/plaster': () => patchMaterial(new THREE.MeshStandardMaterial({ color: 0xe7dcc4, roughness: 0.85 }), { lattice: false, paint: false, windows: true }),
  'solid/roof': () => patchMaterial(new THREE.MeshStandardMaterial({ color: 0x5d6168, roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide }), { lattice: false, paint: false }),
  'glass/glass': () => patchMaterial(new THREE.MeshStandardMaterial({ color: 0xb9d4e0, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }), { lattice: false, paint: false }),
  'solid/wood': () => patchMaterial(new THREE.MeshStandardMaterial({ color: 0x9a7a54, roughness: 0.9 }), { lattice: false, paint: false, glow: 0 }),
  'solid/stone': () => patchMaterial(new THREE.MeshStandardMaterial({ color: 0xbdb3a2, roughness: 0.92 }), { lattice: false, paint: false, glow: 0 }),
  'solid/shed': () => patchMaterial(new THREE.MeshStandardMaterial({ color: 0x8a7458, roughness: 0.9 }), { lattice: false, paint: false, glow: 0 }),
  'solid/stock': () => patchMaterial(new THREE.MeshStandardMaterial({ color: 0x8e4030, roughness: 0.7, metalness: 0.2 }), { lattice: false, paint: false, glow: 0 }),
};

// Build instanced meshes for a list of members (see tower.js), grouped by
// kind/material. Returns the meshes.
export function buildBars(members, { castShadow = true } = {}) {
  BUILD.uLat.value = latticeTexture();
  const geo = unitBeam();
  const groups = new Map();
  for (const m of members) {
    const k = `${m.kind}/${m.mat}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(m);
  }
  const out = [];
  const mtx = new THREE.Matrix4();
  const A = new THREE.Vector3(), Bv = new THREE.Vector3(), Y = new THREE.Vector3(), N = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3();
  for (const [k, list] of groups) {
    const make = MATS[k] || MATS['solid/iron'];
    const g = geo.clone();
    const n = list.length;
    const aBuild = new Float32Array(n), aRemove = new Float32Array(n), aDims = new Float32Array(n * 3);
    const mesh = new THREE.InstancedMesh(g, make(), n);
    list.forEach((m, i) => {
      A.set(...m.a); Bv.set(...m.b);
      Y.subVectors(Bv, A);
      const L = Y.length();
      const yh = Y.clone().divideScalar(L);
      N.set(...m.n);
      N.addScaledVector(yh, -N.dot(yh));
      if (N.lengthSq() < 1e-6) { N.set(1, 0, 0).addScaledVector(yh, -yh.x); if (N.lengthSq() < 1e-6) N.set(0, 0, 1); }
      N.normalize();
      X.crossVectors(yh, N).multiplyScalar(m.w);
      Z.copy(N).multiplyScalar(m.d);
      mtx.makeBasis(X, Y, Z).setPosition(A);
      mesh.setMatrixAt(i, mtx);
      aBuild[i] = m.t; aRemove[i] = m.r ?? 1e6;
      aDims[i * 3] = L; aDims[i * 3 + 1] = m.w; aDims[i * 3 + 2] = m.d;
    });
    g.setAttribute('aBuild', new THREE.InstancedBufferAttribute(aBuild, 1));
    g.setAttribute('aRemove', new THREE.InstancedBufferAttribute(aRemove, 1));
    g.setAttribute('aDims', new THREE.InstancedBufferAttribute(aDims, 3));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.castShadow = castShadow && k !== 'glass/glass';
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = depthMaterial(k === 'lattice/iron');
    mesh.frustumCulled = false;
    mesh.name = k;
    mesh.userData.members = list;
    out.push(mesh);
  }
  return out;
}

// the paint: Venetian red from the workshop, the final reddish-brown coat
// applied in March 1889
export function paintAt(day) { return THREE.MathUtils.smoothstep(day, dayOf(1889, 2, 20), dayOf(1889, 3, 28)); }
