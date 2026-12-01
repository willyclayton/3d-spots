// Trees where the 2018 lidar survey found them, as tall and as wide as measured
// (else, without the survey: the mapped trees, the lawns and woods planted at
// today's density, and street trees). Atlanta's oaks and maples, loblolly pines
// and small flowering trees; each crown is leaf-cluster cards round a trunk
// and branches in a few lobes (several shapes of each), lit as a soft ball so it reads as
// foliage, not a blob.
//
// No trunk stands in a street: a crown measured over one is a street tree,
// moved to the verge. When each came in is an illustration, not a record: the
// trees of today's woods (many crowns together) stand from the start, as the
// woods along the creeks did; lone trees in yards came in 1898-1965, street
// trees 1905-1960, each growing for fifteen years.
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../shared/engine/util.js';
import { TEX } from '../../shared/engine/materials.js';
import { BUILD } from './buildings.js';
import { inRing } from './catalog.js';
import { inCore } from './ground.js';

// A tree as one geometry with two groups (bark, leaves). The crown is a few lobes (an oak's
// irregular dome; a pine's tiers), each fed by a branch from the trunk. Leaf cards face mostly
// outward from their lobe (cards seen edge-on read as slivers) and carry normals pointing out
// from the crown's centre with a darkening toward its inside (vertex colour), which is what
// makes a crown read as round. Each species has several variants (seed), so no two neighbours
// share a silhouette.
function treeGeometry({ trunkH, trunkR, crown, cards, cardSize, branches, seed, flat = 1, kind = 'broad' }) {
  const rnd = mulberry32(seed);
  const bark = [];
  // the trunk: tapering, flared at the root, leaning a little
  const lean = (rnd() - 0.5) * 0.08;
  const t = new THREE.CylinderGeometry(trunkR * 0.55, trunkR, trunkH, 7, 3, true); t.translate(0, trunkH / 2, 0);
  const tp = t.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const y = tp.getY(i);
    if (y < 0.6) { const f = 1 + (0.6 - y) * 0.55; tp.setX(i, tp.getX(i) * f); tp.setZ(i, tp.getZ(i) * f); }
    tp.setX(i, tp.getX(i) + y * lean);
  }
  bark.push(t);
  const top = new THREE.Vector3(trunkH * lean, trunkH * 0.92, 0);
  // a limb from a to b (a tapered cylinder)
  const up = new THREE.Vector3(0, 1, 0), qq = new THREE.Quaternion();
  const limb = (a, b, r0, r1) => {
    const d = new THREE.Vector3().subVectors(b, a), L = d.length();
    if (L < 0.1) return;
    const g = new THREE.CylinderGeometry(r1, r0, L, 5, 1, true); g.translate(0, L / 2, 0);
    g.applyQuaternion(qq.setFromUnitVectors(up, d.normalize())); g.translate(a.x, a.y, a.z);
    bark.push(g);
  };
  // the lobes
  const C0 = new THREE.Vector3(top.x, crown.y, 0);
  const lobes = [];
  if (kind === 'pine') {
    // tiers, wide at the foot of the crown and narrowing to the tip
    const n = 4;
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      lobes.push({ c: new THREE.Vector3(top.x + (rnd() - 0.5) * 0.4, crown.y - crown.h * 0.75 + f * crown.h * 1.45, (rnd() - 0.5) * 0.4), r: crown.r * (1.05 - f * 0.65), h: crown.h * 0.38 });
    }
    // the trunk goes on up through the crown
    limb(new THREE.Vector3(top.x, trunkH * 0.9, 0), new THREE.Vector3(top.x, crown.y + crown.h * 0.8, 0), trunkR * 0.55, trunkR * 0.12);
  } else {
    lobes.push({ c: C0.clone().add(new THREE.Vector3(0, crown.h * 0.1, 0)), r: crown.r * 0.68, h: crown.h * 0.72 });
    const n = 3 + Math.floor(rnd() * 3);
    const a0 = rnd() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.9, d = crown.r * (0.38 + rnd() * 0.22);
      const r = crown.r * (0.42 + rnd() * 0.18);
      const c = new THREE.Vector3(C0.x + Math.cos(a) * d, crown.y - crown.h * (0.32 - rnd() * 0.42), Math.sin(a) * d);
      lobes.push({ c, r, h: Math.min(r * 0.85, crown.h * 0.6) });
    }
  }
  // limbs into the lobes (and a few more), from the top of the trunk
  for (const L of lobes.slice(kind === 'pine' ? 0 : 1)) {
    const end = L.c.clone().lerp(top, 0.3);
    if (kind === 'pine') { const st = new THREE.Vector3(top.x, Math.min(L.c.y, crown.y), 0); end.set(L.c.x + (rnd() - 0.5) * L.r, L.c.y - L.h * 0.3, L.c.z + (rnd() - 0.5) * L.r); limb(st, end, trunkR * 0.16, trunkR * 0.06); continue; }
    limb(top.clone().setY(top.y - rnd() * trunkH * 0.15), end, trunkR * 0.38, trunkR * 0.14);
  }
  for (let i = 0; i < branches; i++) {
    const a = rnd() * Math.PI * 2, L = crown.r * (0.5 + rnd() * 0.3);
    const st = new THREE.Vector3(top.x, trunkH * (0.7 + rnd() * 0.25), 0);
    limb(st, st.clone().add(new THREE.Vector3(Math.cos(a) * L, L * (0.5 + rnd() * 0.4), Math.sin(a) * L)), trunkR * 0.22, trunkR * 0.08);
  }
  const vol = lobes.map((L) => L.r * L.r * L.h), tot = vol.reduce((p, q) => p + q, 0);
  const pos = [], nrm = [], uv = [], colr = [];
  const q = new THREE.Quaternion(), v = new THREE.Vector3(), n = new THREE.Vector3(), o = new THREE.Vector3(), z = new THREE.Vector3(0, 0, 1);
  const spin = new THREE.Quaternion();
  const corners = [[-0.5, -0.5, 0, 0], [0.5, -0.5, 1, 0], [0.5, 0.5, 1, 1], [-0.5, 0.5, 0, 1]];
  for (let i = 0; i < cards; i++) {
    // a lobe by its size, and a point in it, denser toward the surface
    let k = 0, w = rnd() * tot; while (k < lobes.length - 1 && (w -= vol[k]) > 0) k++;
    const L = lobes[k];
    let p;
    do { p = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1); } while (p.lengthSq() > 1);
    p.normalize().multiplyScalar(Math.pow(rnd(), 0.35));
    const depth = p.length();
    o.copy(p).normalize();
    p.set(p.x * L.r, p.y * L.h * (p.y < 0 ? flat : 1), p.z * L.r).add(L.c);
    // the card faces out from its lobe, tilted at random up to about 50 degrees, spun in its plane
    o.x += (rnd() - 0.5) * 1.6; o.y += (rnd() - 0.5) * 1.6; o.z += (rnd() - 0.5) * 1.6; o.normalize();
    q.setFromUnitVectors(z, o); spin.setFromAxisAngle(z, rnd() * Math.PI * 2); q.multiply(spin);
    const s = cardSize * (0.75 + rnd() * 0.5);
    // shade: the inside of the crown and its underside darker
    const under = THREE.MathUtils.clamp((p.y - (crown.y - crown.h)) / (crown.h * 2), 0, 1);
    const shade = (0.6 + 0.4 * depth) * (0.82 + 0.18 * under);
    const tri = [0, 1, 2, 0, 2, 3];
    for (const kk of tri) {
      const [x, y, u, ww] = corners[kk];
      v.set(x * s, y * s, 0).applyQuaternion(q).add(p);
      n.copy(v).sub(C0).multiplyScalar(0.6).add(o.clone().multiplyScalar(0.4 * crown.r)); n.y *= 0.85; n.normalize();
      pos.push(v.x, v.y, v.z); nrm.push(n.x, n.y, n.z); uv.push(u, ww); colr.push(shade, shade, shade);
    }
  }
  const leaves = new THREE.BufferGeometry();
  leaves.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  leaves.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  leaves.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  leaves.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  const barkG = BufferGeometryUtils.mergeGeometries(bark.map((g) => (g.index ? g.toNonIndexed() : g)));
  const cnt = barkG.attributes.position.count;
  barkG.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(cnt * 3).fill(1), 3));
  return BufferGeometryUtils.mergeGeometries([barkG, leaves], true);
}

const SPECIES = {
  oak: { trunkH: 5.5, trunkR: 0.32, crown: { y: 9.5, r: 5.2, h: 4.4 }, cards: 72, cardSize: 2.9, branches: 3, flat: 0.7, tint: [0.22, 0.32, 0.62] },
  pine: { kind: 'pine', trunkH: 12, trunkR: 0.3, crown: { y: 15.5, r: 3.0, h: 3.8 }, cards: 52, cardSize: 2.3, branches: 0, flat: 0.5, tint: [0.25, 0.4, 0.42] },
  small: { trunkH: 2.8, trunkR: 0.16, crown: { y: 5.0, r: 2.6, h: 2.0 }, cards: 34, cardSize: 1.8, branches: 2, flat: 0.8, tint: [0.2, 0.38, 0.6] },
};

// the top of each species' tree as drawn (for fitting measured trees)
const TOP = Object.fromEntries(Object.entries(SPECIES).map(([k, s]) => [k, s.crown.y + s.crown.h]));

export function buildTrees({ osm, terrain, blocked, quality, leafTex, canopy = null, streets = null }) {
  const S = osm.scale, rnd = mulberry32(1888);
  const pts = [];
  const okAt = (x, z) => !blocked(x, z);
  // the streets, to keep trunks off them: a crown the survey measured over a street is a street
  // tree on the verge, so its trunk goes to the verge (half the street's width and a metre more)
  // (the streets as roads.js draws them, lanes and all: streetIndex)
  const offRoad = (x, z) => {
    let moved = false;
    for (let it = 0; it < 3; it++) {
      const hit = streets?.hit(x, z, 0.9);
      if (!hit) return [x, z, moved];
      x = hit.px + hit.nx * (hit.w + 1.2); z = hit.pz + hit.nz * (hit.w + 1.2); moved = true;
    }
    return null;
  };
  if (canopy?.t?.length) {
    // the trees the 2018 lidar survey found, where they stand, as tall and as wide as measured:
    // tall narrow crowns are pines, short ones the small flowering trees. A budget by quality
    // keeps the biggest crowns (the rest of a dense wood reads the same from above).
    const u = canopy.unit || 0.5, t = canopy.t;
    const list = [];
    for (let i = 0; i < t.length; i += 4) list.push([t[i] * u, t[i + 1] * u, t[i + 2] * u, t[i + 3] * u]);
    const budget = quality === 'low' ? 9000 : quality === 'medium' ? 16000 : 26000;
    list.sort((a, b) => b[3] * b[3] * b[2] - a[3] * a[3] * a[2]);
    // when each came in (an illustration, not a record): a tree in a wood (many crowns round it)
    // stands from the start, as the woods along the creeks did; a lone tree in a yard or by a
    // street was planted as the campus and the streets were built, 1900-1965
    const keep = list.slice(0, budget), C = 25, cells = new Map();
    for (const [x, z] of keep) { const k = Math.floor(x / C) * 100003 + Math.floor(z / C); cells.set(k, (cells.get(k) || 0) + 1); }
    const around = (x, z) => { let n = 0; const cx = Math.floor(x / C), cz = Math.floor(z / C); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) n += cells.get((cx + i) * 100003 + cz + j) || 0; return n; };
    for (const [x0, z0, h, r] of keep) {
      const o = offRoad(x0, z0);
      if (!o) continue;
      const [x, z, street] = o;
      if (!okAt(x, z)) continue;
      const sp = h >= 16 && r / h < 0.2 ? 'pine' : h < 8 ? 'small' : 'oak';
      const sv = h / TOP[sp], sh = Math.min(Math.max(r / SPECIES[sp].crown.r, sv * 0.55), sv * 1.8);
      const n = around(x0, z0), q = rnd();
      let yr = street ? 1905 + q * 55 : n >= 14 ? (q < 0.8 ? 1860 : 1885 + q * 30) : n >= 6 ? 1880 + Math.pow(q, 0.9) * 55 : 1898 + q * 67;
      // not in a street of the old maps while it was there
      yr = Math.max(yr, streets?.oldGone(x, z, 1.5) || 0);
      pts.push([x, z, 1, sp, sh, sv, yr]);
    }
  } else {
  for (const [x, z] of osm.trees) pts.push([x / S, z / S, 1, null]);
  // lawns and woods
  const dens = { grass: 1 / 380, wood: 1 / 70, shrub: 1 / 160 };
  for (const a of osm.areas) {
    const d = dens[a.c];
    if (!d) continue;
    const ring = a.p[0].map(([x, z]) => [x / S, z / S]);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const n = Math.round((x1 - x0) * (z1 - z0) * d * (quality === 'low' ? 0.5 : 1));
    for (let i = 0; i < n; i++) {
      const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0);
      if (inRing(ring, x, z) && okAt(x, z)) pts.push([x, z, a.c === 'wood' ? 1.1 : 1, a.c === 'wood' ? (rnd() < 0.45 ? 'pine' : 'oak') : null]);
    }
  }
  // street trees along the campus and neighbourhood streets
  const W = { residential: 4.3, tertiary: 5.3, secondary: 6.3, unclassified: 3.8, living_street: 3.2 };
  for (const r of osm.roads) {
    const w = W[r.c];
    if (!w || r.bridge || r.tunnel) continue;
    const p = r.p.map(([x, z]) => [x / S, z / S]);
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 4) continue;
      const nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let s = 6 + rnd() * 6; s < L; s += 11 + rnd() * 8) {
        for (const side of [-1, 1]) {
          if (rnd() < (inCore(ax, az) ? 0.35 : 0.6)) continue;
          const off = w + 2.6 + rnd() * 1.5;
          const x = ax + ((bx - ax) * s) / L + nx * off * side, z = az + ((bz - az) * s) / L + nz * off * side;
          if (okAt(x, z)) pts.push([x, z, 0.9, rnd() < 0.2 ? 'small' : 'oak']);
        }
      }
    }
  }

  }
  // one instanced mesh per species
  const lowQ = quality === 'low', medQ = quality === 'medium';
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true, roughness: 0.85 });
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x5b4a3b, roughness: 0.95, vertexColors: true });
  const patch = (m, bark = false) => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uYear = BUILD.uYear;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aYear; uniform float uYear;' + (bark ? ' varying vec2 vBark; attribute vec2 aBuv;' : ''))
        .replace('#include <color_vertex>', bark ? '#include <color_vertex>\n  vColor = vec3(1.0); vBark = aBuv;' : '#include <color_vertex>')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float tk = clamp((uYear - aYear) / 15.0, 0.0, 1.0);
          transformed *= tk < 0.01 ? 0.0 : 0.35 + 0.65 * tk;`);
      // bark: grey-brown, furrowed up the trunk
      if (bark) {
      sh.uniforms.uNoiseB = { value: TEX.noise };
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vBark; uniform sampler2D uNoiseB;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          { vec4 nb = texture2D(uNoiseB, vec2(vBark.x * 3.0, vBark.y * 0.35)); vec4 nf = texture2D(uNoiseB, vec2(vBark.x * 9.0, vBark.y * 1.2) + 0.3);
            float furrow = smoothstep(0.35, 0.65, nf.r);
            diffuseColor.rgb = mix(vec3(0.11, 0.095, 0.08), vec3(0.25, 0.22, 0.19), furrow) * mix(0.8, 1.15, nb.g); }`);
      }
    };
    m.customProgramCacheKey = () => 'gt-tree3-' + (m.isMeshDepthMaterial ? 'd' : m.map ? 'leaf' : 'bark');
  };
  patch(leafMat); patch(barkMat, true);
  const meshes = [];
  // several shapes of each species (fewer on low quality): a tree takes one at random
  const VAR = lowQ ? 2 : 4;
  const bySpecies = {};
  for (const p of pts) {
    const sp = p[3] || (rnd() < 0.18 ? 'pine' : rnd() < 0.12 ? 'small' : 'oak');
    const key = sp + ':' + Math.floor(rnd() * VAR);
    (bySpecies[key] = bySpecies[key] || []).push(p);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  for (const [key, list] of Object.entries(bySpecies)) {
    if (!list.length) continue;
    const [name, vi] = key.split(':');
    const spec = SPECIES[name];
    const geo = treeGeometry({ ...spec, cards: Math.round(spec.cards * (lowQ ? 0.45 : medQ ? 0.72 : 1)), cardSize: spec.cardSize * (lowQ ? 1.35 : medQ ? 1.12 : 1), seed: name.length * 97 + +vi * 7919 });
    geo.setAttribute('aBuv', geo.attributes.uv);
    const im = new THREE.InstancedMesh(geo, [barkMat, leafMat], list.length);
    const year = new Float32Array(list.length);
    list.forEach(([x, z, k, , mh, mv, yr], i) => {
      const s = (0.72 + rnd() * 0.5) * k;
      q.setFromAxisAngle(up, rnd() * 6.28);
      // a measured tree at its measured size; else a usual one
      if (mv) sv.set(mh, mv, mh); else sv.set(s, s * (0.85 + rnd() * 0.3), s);
      m4.compose(new THREE.Vector3(x, terrain.heightAt(x, z) - 0.15, z), q, sv);
      im.setMatrixAt(i, m4);
      const [h0, sat, l0] = spec.tint;
      im.setColorAt(i, col.setHSL(h0 + rnd() * 0.06, sat + rnd() * 0.15, l0 + rnd() * 0.3));
      year[i] = yr ?? 1885 + Math.pow(rnd(), 0.8) * 75;
    });
    im.geometry.setAttribute('aYear', new THREE.InstancedBufferAttribute(year, 1));
    im.castShadow = true; im.receiveShadow = true;
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafTex, alphaTest: 0.5, side: THREE.DoubleSide });
    patch(dm);
    im.customDepthMaterial = dm;
    im.frustumCulled = false;
    im.name = 'trees-' + name + '-' + vi;
    meshes.push(im);
  }
  const group = new THREE.Group(); group.name = 'trees';
  group.add(...meshes);
  return group;
}
