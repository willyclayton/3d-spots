// Paris round the tower, c. 1889, in the tower frame (a towards the
// Trocadéro, b across), as simple massing:
//   - the Seine between its quay walls, and the Pont d'Iéna (1814: five
//     arches, 14 m wide) on the tower's axis;
//   - the Palais du Trocadéro of 1878 on its hill: the rotunda, its two
//     towers and the two curved wings;
//   - the buildings of the 1889 Exposition on the Champ de Mars, rising on
//     their own schedule: the Galerie des Machines, the central dome, the
//     palaces of Fine Arts and of Liberal Arts;
//   - the city: perimeter blocks of stone apartment buildings (shopfronts,
//     rows of windows, balconies, zinc mansards with dormers, chimney
//     stacks) round courtyards, on three street grids;
//   - the École Militaire closing the Champ de Mars;
//   - plane trees along the quays and the avenues.
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../shared/engine/util.js';
import { TEX } from '../../shared/engine/materials.js';
import { dayOf } from './data/site.js';
import { RIVER, TROCA } from './terrain.js';
import { facadeMaterial, mansardMaterial, mansardGeometry, unitBox } from './facade.js';

const mat = {
  stone: () => new THREE.MeshStandardMaterial({ color: 0xd8cdb8, roughness: 0.9 }),
  wall: () => new THREE.MeshStandardMaterial({ color: 0xe2d6c0, roughness: 0.9 }),
  slate: () => new THREE.MeshStandardMaterial({ color: 0x5d636c, roughness: 0.6, metalness: 0.2 }),
  glass: () => new THREE.MeshStandardMaterial({ color: 0x9fb4bd, roughness: 0.2, metalness: 0.5 }),
  ironGrey: () => new THREE.MeshStandardMaterial({ color: 0x6b6f74, roughness: 0.55, metalness: 0.4 }),
  gold: () => new THREE.MeshStandardMaterial({ color: 0xc9a04a, roughness: 0.35, metalness: 0.8 }),
};

export function buildCity(terrain, quality = 'high') {
  const group = new THREE.Group();
  group.name = 'city';
  const rnd = mulberry32(1889);
  const timed = [];
  const add = (mesh, from = null, to = null) => { mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); if (from !== null) timed.push({ mesh, from, to }); return mesh; };
  // a box standing on (a, y, b), so that scaling it in y raises it from the ground
  const boxAt = (w, h, d, a, y, b, m, ry = 0) => { const geo = new THREE.BoxGeometry(w, h, d); geo.translate(0, h / 2, 0); const g = new THREE.Mesh(geo, m); g.position.set(a, y, b); g.rotation.y = ry; return g; };

  // ----------------------------------------------------------- the Seine
  {
    const water = new THREE.Mesh(new THREE.PlaneGeometry(RIVER.a1 - RIVER.a0, 5200, 1, 1), new THREE.MeshStandardMaterial({ color: 0x45584f, roughness: 0.18, metalness: 0.35, normalMap: TEX.waterN || null }));
    water.rotation.x = -Math.PI / 2;
    water.position.set((RIVER.a0 + RIVER.a1) / 2, RIVER.water, 0);
    if (water.material.normalMap) { water.material.normalMap.repeat.set(6, 200); water.material.normalScale.set(0.4, 0.4); }
    water.receiveShadow = true; water.name = 'seine';
    group.add(water);
    const st = mat.stone();
    for (const a of [RIVER.a0, RIVER.a1]) {
      add(boxAt(1.6, 11.2, 5200, a, RIVER.bed - 0.4, 0, st));
      add(boxAt(0.7, 1.0, 5200, a + (a === RIVER.a0 ? -0.4 : 0.4), 0.3, 0, st));            // parapet
    }
  }

  // ------------------------------------------------------ the Pont d'Iéna
  {
    const len = RIVER.a1 - RIVER.a0 + 6, span = len / 5;
    const s = new THREE.Shape();
    const y0 = RIVER.bed, y1 = 1.4;
    s.moveTo(0, y0); s.lineTo(len, y0); s.lineTo(len, y1); s.lineTo(0, y1); s.lineTo(0, y0);
    for (let i = 0; i < 5; i++) {
      const c = span * (i + 0.5), half = span / 2 - 2.0, rise = 5.5, spring = -3.6;
      const h = new THREE.Path();
      h.moveTo(c - half, y0 + 0.01);
      h.lineTo(c - half, spring);
      for (let k = 1; k < 16; k++) { const t = k / 16, x = c - half + 2 * half * t; h.lineTo(x, spring + rise * Math.sin(Math.PI * t) * 0.92 + (1 - Math.sin(Math.PI * t)) * 0); }
      h.lineTo(c + half, spring); h.lineTo(c + half, y0 + 0.01); h.lineTo(c - half, y0 + 0.01);
      s.holes.push(h);
    }
    const geo = new THREE.ExtrudeGeometry(s, { depth: 14, bevelEnabled: false });
    geo.translate(RIVER.a0 - 3, 0, -7);
    add(new THREE.Mesh(geo, mat.stone()));
    for (const b of [-7.2, 7.2]) add(boxAt(len, 1.0, 0.5, (RIVER.a0 + RIVER.a1) / 2, 1.4, b, mat.stone()));
  }

  // ------------------------------------------- the Palais du Trocadéro (1878)
  {
    const st = mat.stone(), sl = mat.slate();
    const A = TROCA.a, Y = TROCA.top;
    const rot = new THREE.Mesh(new THREE.CylinderGeometry(31, 31, 30, 40), st); rot.position.set(A, Y + 15, 0); add(rot);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(27, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), sl); dome.position.set(A, Y + 30, 0); dome.scale.y = 0.6; add(dome);
    for (const b of [-34, 34]) {
      add(boxAt(10, 66, 10, A + 12, Y, b, st));
      add(boxAt(12, 4, 12, A + 12, Y + 66, b, st));
      const cap = new THREE.Mesh(new THREE.ConeGeometry(6.5, 14, 4), sl); cap.position.set(A + 12, Y + 77, b); cap.rotation.y = Math.PI / 4; add(cap);
    }
    // the wings: galleries on an arc embracing the gardens
    const cx = 520, R = 182;
    for (const side of [-1, 1]) {
      for (let k = 0; k < 18; k++) {
        const th = (22 + k * 3.7) * (Math.PI / 180);
        const a = cx + R * Math.cos(th), b = side * R * Math.sin(th);
        const y = terrain.heightT(a, b, false);
        const m = boxAt(12, 13, 13.5, a, y - 1, b, st, -side * th + Math.PI / 2);
        add(m);
        const roof = boxAt(12.5, 1.6, 14, a, y + 12, b, sl, -side * th + Math.PI / 2); add(roof);
      }
      add(boxAt(18, 16, 18, cx + R * Math.cos((22 + 18 * 3.7) * Math.PI / 180), terrain.heightT(cx + R * Math.cos(1.6), side * R * Math.sin(1.6), false) - 1, side * R * Math.sin((22 + 18 * 3.7) * Math.PI / 180), st));
    }
  }

  // -------------------------------- the 1889 Exposition on the Champ de Mars
  {
    const gold = mat.gold();
    // the Galerie des Machines: 420 m by 115 m, 43 m high, three-hinged arches
    const prof = new THREE.Shape();
    const half = 57.5, H = 43.5;
    prof.moveTo(-half, 0);
    for (let k = 0; k <= 24; k++) { const t = k / 24, x = -half + 2 * half * t; const y = H * Math.pow(Math.sin(Math.PI * t), 0.55); prof.lineTo(x, y); }
    prof.lineTo(half, 0); prof.lineTo(-half, 0);
    const gm = new THREE.Mesh(new THREE.ExtrudeGeometry(prof, { depth: 420, bevelEnabled: false, curveSegments: 4 }), galerieMaterial());
    gm.geometry.translate(0, 0, -210);
    // across the far end of the Champ de Mars, in front of the École Militaire
    gm.position.set(-925, 0, 0);
    add(gm, dayOf(1888, 6, 1), dayOf(1889, 2, 1));
    // the central dome, and the palaces of the Fine and Liberal Arts with their
    // domes: iron frames dressed in terracotta and glazed brick
    const expo = facadeMaterial({ color: 0xe6d6bb, bay: 9, ground: 0.01, storey: 8.6, win: 0.6, glass: 0x26313a });
    const fbox = (w, h, d, a, y, b, m) => { const g = new THREE.Mesh(unitBox(), m); g.scale.set(w, h, d); g.position.set(a, y, b); return g; };
    add(fbox(46, 22, 46, -600, 0, 0, expo), dayOf(1888, 5, 1), dayOf(1889, 1, 15));
    const cd = new THREE.Mesh(new THREE.SphereGeometry(21, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), gold); cd.scale.y = 1.6; cd.position.set(-600, 22, 0);
    add(cd, dayOf(1888, 9, 1), dayOf(1889, 2, 20));
    const tile = new THREE.MeshStandardMaterial({ color: 0x3f6f8c, roughness: 0.35, metalness: 0.3 });
    const glazed = galerieMaterial(); glazed.map = glazed.map.clone(); glazed.map.repeat.set(1 / 3, 1 / 3); glazed.map.needsUpdate = true;
    for (const b of [-165, 165]) {
      add(fbox(300, 18, 60, -405, 0, b, expo), dayOf(1888, 4, 15), dayOf(1889, 1, 10));
      add(boxAt(300, 1.6, 62, -405, 18, b, glazed), dayOf(1888, 6, 15), dayOf(1889, 1, 30));
      const d = new THREE.Mesh(new THREE.SphereGeometry(14, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), tile); d.scale.y = 1.7; d.position.set(-405, 19.5, b);
      add(d, dayOf(1888, 9, 1), dayOf(1889, 2, 20));
      // the drum under the dome
      add(new THREE.Mesh(new THREE.CylinderGeometry(14.5, 14.5, 6, 24).translate(0, 3, 0), expo).translateX(-405).translateZ(b).translateY(16), dayOf(1888, 8, 1), dayOf(1889, 1, 20));
    }
  }

  // ------------------------------------------- the École Militaire (1773)
  {
    const st = facadeMaterial({ color: 0xd9ccb3, bay: 4.4, ground: 5.5, storey: 5.2, win: 0.42, glass: 0x1d2126, shop: 0x6d6556 });
    const roof = mansardMaterial();
    const A = -1205;
    const part = (w, h, d, a, b) => {
      const y = terrain.heightT(a, b, false);
      const m = new THREE.Mesh(unitBox(), st); m.scale.set(d, h, w); m.position.set(a, y, b); add(m);
      const r = new THREE.Mesh(mansardGeometry(), roof); r.scale.set(d + 0.6, 6, w + 0.6); r.position.set(a, y + h, b); r.material.color?.setHex(0x7b8591); add(r);
    };
    part(380, 16.5, 34, A, 0);                    // the long front onto the Champ de Mars
    part(46, 21, 40, A + 4, 0);                   // the central pavilion
    for (const b of [-175, 175]) part(30, 18, 120, A - 50, b);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(11, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat.slate());
    dome.scale.y = 1.25; dome.position.set(A + 4, 27, 0); add(dome);
  }

  // ---------------------------------------------------- city blocks
  const blocks = buildBlocks(terrain, quality, rnd);
  group.add(blocks);

  // ------------------------------------------------------- plane trees
  {
    const pts = [];
    const row = (a0, a1, b0, b1, step) => { const L = Math.hypot(a1 - a0, b1 - b0), n = Math.floor(L / step); for (let i = 0; i <= n; i++) pts.push([a0 + ((a1 - a0) * i) / n, b0 + ((b1 - b0) * i) / n]); };
    for (const a of [98, 104, 256, 264]) for (const sgn of [-1, 1]) row(a, a, sgn * 20, sgn * 1400, 9);
    for (const b of [-252, -268, 252, 268]) row(-1050, 60, b, b, 9);
    for (const b of [-24, 24]) row(-990, -170, b, b, 10);
    for (let k = 0; k < 140; k++) { const a = 300 + rnd() * 330, b = (rnd() - 0.5) * 440; if (Math.abs(b) > 18) pts.push([a, b]); }
    pts.push(...blocks.userData.trees);                                     // in the courtyards
    // the gardens laid out round the foot of the tower in the spring of 1889
    const garden = [];
    for (let k = 0; k < 110; k++) { const a = -140 + rnd() * 222, b = (rnd() < 0.5 ? -1 : 1) * (78 + rnd() * 150); garden.push([a, b]); }
    const trunk = new THREE.CylinderGeometry(0.25, 0.35, 5, 6); trunk.translate(0, 2.5, 0);
    const crown = new THREE.IcosahedronGeometry(1, quality === 'high' ? 2 : 1); crown.scale(4.2, 4.8, 4.2); crown.translate(0, 8.5, 0);
    const tree = BufferGeometryUtils.mergeGeometries([trunk.toNonIndexed(), crown.index ? crown.toNonIndexed() : crown], true);
    const tmats = [new THREE.MeshStandardMaterial({ color: 0x6b5a46, roughness: 0.9 }), new THREE.MeshStandardMaterial({ color: 0x627a44, roughness: 0.95 })];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), col = new THREE.Color();
    const plant = (list) => {
      const im = new THREE.InstancedMesh(tree, tmats, list.length);
      list.forEach(([a, b], i) => {
        const k = 0.8 + rnd() * 0.45;
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6);
        m4.compose(new THREE.Vector3(a, terrain.heightT(a, b, false), b), q, sv.set(k, k, k));
        im.setMatrixAt(i, m4);
        im.setColorAt(i, col.setHSL(0.22 + rnd() * 0.06, 0.25 + rnd() * 0.2, 0.75 + rnd() * 0.3));
      });
      im.castShadow = im.receiveShadow = true; im.computeBoundingSphere();
      return im;
    };
    group.add(plant(pts));
    add(plant(garden), dayOf(1889, 4, 21), dayOf(1889, 5, 8));
  }

  // the Exposition rises with the clock (each building grows from the ground)
  function update(day) {
    for (const { mesh, from, to } of timed) {
      const k = THREE.MathUtils.clamp((day - from) / (to - from), 0, 1);
      mesh.visible = k > 0.01;
      mesh.scale.y = Math.max(0.01, k) * (mesh.userData.sy ?? (mesh.userData.sy = mesh.scale.y));
    }
  }
  for (const t of timed) t.mesh.userData.sy = t.mesh.scale.y;
  return { group, update };
}

// ------------------------------------------------------------ the city --
// Streets at irregular spacings on three grids (the left bank square to the
// Champ de Mars, the right bank turned either side of the Trocadéro). Near
// the tower each block is a ring of separate buildings round a courtyard;
// further off a block is one mass with its roof.
function buildBlocks(terrain, quality, rnd) {
  const group = new THREE.Group(); group.name = 'blocks';
  const NEAR = quality === 'low' ? 520 : quality === 'medium' ? 760 : 950;
  const FAR = quality === 'low' ? 1500 : 2450;
  const open = (a, b) => {
    if (a > -1012 && a < 96 && Math.abs(b) < 268) return false;            // the Champ de Mars and its avenues
    if (a > 84 && a < 278) return false;                                     // the quays and the river
    if (a >= 278 && a < 795 && Math.abs(b) < 285) return false;              // the Trocadéro, its gardens and wings
    if (a < -1000 && a > -1340 && Math.abs(b) < 268) return false;           // the École Militaire
    if (a > -60 && a < 96 && Math.abs(b) < 300) return false;               // the bridgehead
    return Math.hypot(a, b * 0.9) < FAR;
  };
  // street lines at random spacings, with the odd boulevard
  const lines = (from, to, lo, hi) => {
    const out = []; let x = from;
    while (x < to) { const st = rnd() < 0.12 ? 26 : 11 + rnd() * 6; out.push([x, x + st]); x += st + lo + rnd() * (hi - lo); }
    return out;
  };
  const walls = [], roofs = [], chims = [], trees = [];
  const block = (ca, cb, w, d, th, inside) => {
    const c = Math.cos(th), s = Math.sin(th);
    const T = (u, v) => [ca + u * c - v * s, cb + u * s + v * c];
    for (const [u, v] of [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2], [0, 0]]) { const [a, b] = T(u, v); if (!open(a, b) || !inside(a, b)) return; }
    const r = Math.hypot(ca, cb);
    const ground = (u, v, len, dep, rot) => {
      let y = Infinity;
      for (const [du, dv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const [a, b] = T(u + du * (rot ? dep : len) / 2, v + dv * (rot ? len : dep) / 2);
        y = Math.min(y, terrain.heightT(a, b, false));
      }
      return y;
    };
    // one building: walls len x dep (along u unless rot), its mansard and a chimney stack
    const bld = (u, v, len, dep, rot, floors) => {
      const [a, b] = T(u, v);
      const y = ground(u, v, len, dep, rot) - 0.3;
      const H = 4.4 + floors * 3.0 + 0.6;
      const ang = -(th + (rot ? Math.PI / 2 : 0));
      const rh = 4.6 + rnd() * 1.2;
      walls.push([a, y, b, len, H, dep, ang]);
      roofs.push([a, y + H, b, len + 0.4, rh, dep + 0.4, ang]);
      // a chimney stack on one party wall, across the building
      if (r < NEAR * 0.8 && quality !== 'low' && len < 40) {
        const lx = (len / 2 - 0.4) * (rnd() < 0.5 ? -1 : 1);
        chims.push([a + lx * Math.cos(ang), y + H, b - lx * Math.sin(ang), 0.8, rh + 1.5, dep * 0.45, ang]);
      }
    };
    if (Math.min(w, d) < 34 || r > FAR * 0.8) {
      bld(0, 0, w, d, false, rnd() < 0.7 ? 5 : 4);
      return;
    }
    // a ring of buildings round a courtyard (in the distance, a wing is one building)
    const D = 12 + rnd() * 3, far = r > NEAR;
    const run = (u0, v0, len, dep, rot) => {
      if (far) { if (rot) bld(u0, v0, len, dep, true, 5); else bld(u0, v0, len, dep, false, 5); return; }
      let x = -len / 2;
      while (x < len / 2 - 1) {
        let seg = 13 + rnd() * 12;
        if (len / 2 - (x + seg) < 9) seg = len / 2 - x;
        const mid = x + seg / 2;
        const fl = rnd() < 0.68 ? 5 : rnd() < 0.6 ? 4 : 6;
        if (rot) bld(u0, v0 + mid, seg, dep, true, fl); else bld(u0 + mid, v0, seg, dep, false, fl);
        x += seg;
      }
    };
    if (!far && rnd() < 0.45) for (let k = 0, n = 1 + Math.floor(rnd() * 3); k < n; k++) trees.push(T((rnd() - 0.5) * (w - 2 * D - 6), (rnd() - 0.5) * (d - 2 * D - 6)));
    run(0, -d / 2 + D / 2, w, D, false);
    run(0, d / 2 - D / 2, w, D, false);
    run(-w / 2 + D / 2, 0, d - 2 * D, D, true);
    run(w / 2 - D / 2, 0, d - 2 * D, D, true);
  };
  const grid = (a0, a1, b0, b1, th, pa = [62, 110], pb = [54, 92]) => {
    // lines in the grid's own (u, v) frame, centred on the tower
    const R = Math.max(Math.abs(a0), Math.abs(a1), Math.abs(b0), Math.abs(b1)) * 1.5;
    const us = lines(-R, R, ...pa), vs = lines(-R, R, ...pb);
    const c = Math.cos(th), s = Math.sin(th);
    for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < vs.length - 1; j++) {
      const u0 = us[i][1], u1 = us[i + 1][0], v0 = vs[j][1], v1 = vs[j + 1][0];
      const u = (u0 + u1) / 2, v = (v0 + v1) / 2;
      const a = u * c - v * s, b = u * s + v * c;
      block(a, b, u1 - u0, v1 - v0, th, (x, y) => x >= a0 && x <= a1 && y >= b0 && y <= b1);
    }
  };
  grid(-2600, 84, -2600, 2600, 0);                         // the left bank
  grid(278, 2600, 6, 2600, 0.42);                          // Passy
  grid(278, 2600, -2600, -6, -0.33);                       // Chaillot

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pv = new THREE.Vector3(), sv = new THREE.Vector3(), col = new THREE.Color();
  const inst = (geo, mat, list, colour) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach(([x, y, z, sx, sy, sz, ang], i) => {
      q.setFromAxisAngle(up, ang);
      im.setMatrixAt(i, m4.compose(pv.set(x, y, z), q, sv.set(sx, sy, sz)));
      if (colour) im.setColorAt(i, colour(col));
    });
    im.castShadow = im.receiveShadow = true;
    im.computeBoundingSphere();
    group.add(im);
    return im;
  };
  // pale limestone, a little warmer or greyer from building to building
  inst(unitBox(), facadeMaterial(), walls, (c) => c.setHSL(0.1 + rnd() * 0.025, 0.16 + rnd() * 0.12, 0.6 + rnd() * 0.1));
  // zinc, a few in darker slate
  inst(mansardGeometry(), mansardMaterial(), roofs, (c) => (rnd() < 0.22 ? c.setHSL(0.6, 0.1, 0.22 + rnd() * 0.05) : c.setHSL(0.57 + rnd() * 0.04, 0.08, 0.34 + rnd() * 0.08)));
  // chimney stacks: rendered plaster and brick
  if (chims.length) inst(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), chims, (c) => c.setHSL(0.06 + rnd() * 0.04, 0.25 + rnd() * 0.2, 0.5 + rnd() * 0.15));
  group.userData.counts = { walls: walls.length, chimneys: chims.length, trees: trees.length };
  group.userData.trees = trees;
  return group;
}

// the Galerie des Machines: glazing between iron arches every 21 m
function galerieMaterial() {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = '#b9c6cc'; g.fillRect(0, 0, 64, 256);
  g.fillStyle = '#d2dade'; g.fillRect(0, 0, 64, 128);
  g.fillStyle = '#4a4e52';
  g.fillRect(0, 0, 64, 9);                                       // the arch
  for (let k = 1; k < 7; k++) g.fillRect(0, Math.round((k * 256) / 7), 64, 2);   // purlins
  g.fillRect(0, 0, 3, 256);                                      // glazing bars
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 3, 1 / 21); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.25, metalness: 0.45 });
}
