// Fair-weather cumulus over Atlanta: a wide layer of cloud 1.8 km up, drawn
// from layered noise, lit from the sun's side, drifting slowly east; it fades
// toward the horizon so it never shows an edge, and greys at dusk.
import * as THREE from 'three';
import { TEX } from '../../shared/engine/materials.js';

export function buildClouds() {
  const U = { tNoise: { value: TEX.noise }, uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(0.3, 0.8, 0.2) }, uDay: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      varying vec3 vW;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tNoise; uniform float uTime, uDay; uniform vec3 uCam, uSun;
      varying vec3 vW;
      // smooth value noise (the shared noise texture is too fine-grained for clouds)
      float hh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p) {
        float a = 0.0, w = 0.5;
        for (int i = 0; i < 5; i++) { a += w * vn(p); p = p * 2.03 + 17.31; w *= 0.5; }
        return a;
      }
      void main() {
        vec2 p = (vW.xz + vec2(uTime * 6.0, uTime * 1.5)) / 900.0;
        float n = fbm(p);
        float d = fbm(p + uSun.xz * 0.08);                 // toward the sun: brighter tops
        float cover = smoothstep(0.52, 0.72, n);
        float dist = length(vW.xz - uCam.xz);
        float fade = 1.0 - smoothstep(5000.0, 11000.0, dist);
        // seen from near or above the layer they would be a smear over the map
        float a = cover * fade * 0.92 * (1.0 - smoothstep(700.0, 1300.0, uCam.y));
        if (a < 0.01) discard;
        float lit = clamp(0.7 + (n - d) * 4.0 + 0.2 * uSun.y, 0.4, 1.08);
        vec3 col = mix(vec3(0.66, 0.7, 0.78), vec3(1.0, 0.99, 0.97), lit);
        col *= mix(vec3(0.38, 0.32, 0.36), vec3(1.0), uDay);   // dusk and night
        col = mix(col, vec3(0.78, 0.82, 0.88), smoothstep(3000.0, 10000.0, dist) * 0.6);  // haze
        gl_FragColor = vec4(col, a);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(24000, 24000, 1, 1).rotateX(-Math.PI / 2), mat);
  mesh.name = 'clouds';
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return {
    mesh,
    update(dt, camera, sunDir) {
      U.uTime.value += dt;
      U.uCam.value.copy(camera.position);
      mesh.position.set(camera.position.x, 1800, camera.position.z);
      if (sunDir) { U.uSun.value.copy(sunDir); U.uDay.value = THREE.MathUtils.clamp((sunDir.y + 0.08) / 0.3, 0, 1); }
    },
  };
}
