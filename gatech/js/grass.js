// Grass blades round the viewer at street level: clumps of crossed cards
// with a blade texture, on a grid that follows the camera, kept only where
// the land-cover map says lawn (not on walks, streets, plazas or water). Far
// away the lawn is the ground's own texture; within ~35 m these give it depth.
import * as THREE from 'three';
import { BUILD } from './buildings.js';
import { TEX } from '../../shared/engine/materials.js';

// a card of grass blades, drawn once on a canvas (alpha)
function bladeTexture() {
  const W = 256, H = 256;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 140; i++) {
    const x = rnd() * W, h = H * (0.35 + rnd() * 0.65), lean = (rnd() - 0.5) * 50, wB = 2.2 + rnd() * 3.2;
    const shade = 0.55 + rnd() * 0.45;
    const r = Math.round(70 * shade + rnd() * 30), gg = Math.round(120 * shade + rnd() * 40), b = Math.round(40 * shade);
    g.fillStyle = `rgb(${r},${gg},${b})`;
    g.beginPath();
    g.moveTo(x - wB, H);
    g.quadraticCurveTo(x + lean * 0.3, H - h * 0.6, x + lean, H - h);
    g.quadraticCurveTo(x + lean * 0.3 + wB * 0.3, H - h * 0.6, x + wB, H);
    g.closePath(); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  return t;
}

export class Grass {
  // terrain: heightAt; land: the ground's land-cover texture (r road, g grass, b paving) and its frame
  constructor({ terrain, land, walks, landFrame, quality = 'high' }) {
    this.terrain = terrain;
    this.R = quality === 'low' ? 14 : quality === 'medium' ? 20 : 26;     // radius (m)
    this.step = quality === 'low' ? 0.55 : 0.42;                          // spacing (m)
    const n = Math.ceil((this.R * 2) / this.step);
    this.n = n;
    // one clump of mown lawn: three cards crossed at 60 degrees, 0.45 m wide, 0.11 m tall
    const geo = new THREE.BufferGeometry();
    const pos = [], uv = [], nrm = [];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI, cx = Math.cos(a) * 0.24, cz = Math.sin(a) * 0.24;
      const H = 0.11;
      const quad = [[-cx, 0, -cz, 0, 0], [cx, 0, cz, 1, 0], [cx, H, cz, 1, 1], [-cx, 0, -cz, 0, 0], [cx, H, cz, 1, 1], [-cx, H, -cz, 0, 1]];
      for (const [x, y, z, u, v] of quad) { pos.push(x, y, z); uv.push(u, v); nrm.push(0, 1, 0); }
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    const count = n * n;
    this.offs = new Float32Array(count * 4);         // x, y, z, seed
    const ig = new THREE.InstancedBufferGeometry().copy(geo);
    ig.instanceCount = count;
    this.attr = new THREE.InstancedBufferAttribute(this.offs, 4);
    this.attr.setUsage(THREE.DynamicDrawUsage);
    ig.setAttribute('aOff', this.attr);
    const mat = new THREE.MeshStandardMaterial({ map: bladeTexture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 });
    const U = { tLand: { value: land }, tWalk: { value: walks }, uNoiseG: { value: TEX.noise }, uLand: { value: landFrame }, uCam: { value: new THREE.Vector3() }, uR: { value: this.R }, uYear: BUILD.uYear };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec4 aOff; uniform sampler2D tLand, tWalk, uNoiseG; uniform vec3 uLand; uniform vec3 uCam; uniform float uR, uYear; varying float vShade; varying vec3 vTintG;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec2 luv = (aOff.xz - uLand.xy) / uLand.z;
          vec4 L = texture2D(tLand, luv), W = texture2D(tWalk, luv);
          // lawn and yards: not on streets, lots, plazas or walks
          float lawn = (1.0 - smoothstep(0.15, 0.4, L.r)) * (1.0 - smoothstep(0.15, 0.4, L.b)) * (1.0 - smoothstep(0.08, 0.3, W.g)) * step(luv.x, 1.0) * step(0.0, luv.x) * step(luv.y, 1.0) * step(0.0, luv.y);
          float d = length(aOff.xz - uCam.xz);
          float k = lawn * (1.0 - smoothstep(uR * 0.6, uR, d)) * step(1925.0, uYear);
          float s = (0.8 + aOff.w * 0.4) * k;
          float a = aOff.w * 6.2831;
          mat2 rot = mat2(cos(a), -sin(a), sin(a), cos(a));
          transformed.xz = rot * transformed.xz;
          transformed *= vec3(s, s * (0.8 + fract(aOff.w * 7.3) * 0.5), s);
          transformed += aOff.xyz;
          vShade = 0.65 + 0.35 * uv.y;
          // the lawn's own patchiness (greener and drier patches), as the ground beneath has
          vec4 nzl = texture2D(uNoiseG, aOff.xz / 17.0 + 0.61);
          vTintG = mix(vec3(1.0), vec3(1.12, 1.04, 0.72), smoothstep(0.55, 0.8, nzl.r) * 0.55) * mix(vec3(1.0), vec3(0.82, 0.95, 0.8), smoothstep(0.5, 0.75, nzl.g) * 0.45);`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  objectNormal = vec3(0.0, 1.0, 0.0);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vShade; varying vec3 vTintG;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb = vec3(0.16, 0.25, 0.07) * vShade * vTintG * (0.7 + 0.6 * dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)) / 0.35);');
    };
    mat.customProgramCacheKey = () => 'gt-grass';
    this.U = U;
    this.mesh = new THREE.Mesh(ig, mat);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.name = 'grass';
    this.cell = [NaN, NaN];
  }

  // follow the camera (re-lay the grid when it moves a cell); hide when high up
  update(camera, on = true) {
    const p = camera.position;
    const g = this.terrain.heightAt(p.x, p.z);
    const visible = on && p.y - g < 40;
    this.mesh.visible = visible;
    if (!visible) return;
    this.U.uCam.value.copy(p);
    const cx = Math.round(p.x / this.step), cz = Math.round(p.z / this.step);
    if (cx === this.cell[0] && cz === this.cell[1]) return;
    this.cell = [cx, cz];
    const n = this.n, h = Math.floor(n / 2), o = this.offs;
    let i = 0;
    for (let a = 0; a < n; a++) {
      for (let b = 0; b < n; b++) {
        const gx = cx + a - h, gz = cz + b - h;
        // a fixed jitter per grid point, so the clumps stay put as the grid moves
        const r1 = Math.abs(Math.sin(gx * 12.9898 + gz * 78.233) * 43758.5453) % 1;
        const r2 = Math.abs(Math.sin(gx * 39.346 + gz * 11.135) * 24634.6345) % 1;
        const x = (gx + r1 - 0.5) * this.step, z = (gz + r2 - 0.5) * this.step;
        o[i++] = x; o[i++] = this.terrain.heightAt(x, z) - 0.02; o[i++] = z; o[i++] = (r1 * 7.13 + r2) % 1;
      }
    }
    this.attr.needsUpdate = true;
  }
}
