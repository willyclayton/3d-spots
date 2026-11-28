// Paris round the tower, c. 1889, in the tower frame (a towards the
// Trocadéro, b across), as simple massing:
//   - the Seine between its quay walls, and the Pont d'Iéna (1814: five
//     arches, 14 m wide) on the tower's axis;
//   - the Palais du Trocadéro of 1878 on its hill: the rotunda, its two
//     towers and the two curved wings;
//   - the buildings of the 1889 Exposition on the Champ de Mars, rising on
//     their own schedule: the Galerie des Machines, the central dome, the
//     palaces of Fine Arts and of Liberal Arts;
//   - city blocks with mansard roofs along the avenues and across the river;
//   - plane trees along the quays and the avenues.
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../shared/engine/util.js';
import { TEX } from '../../shared/engine/materials.js';
import { dayOf } from './data/site.js';
import { RIVER, TROCA } from './terrain.js';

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
    const iron = mat.ironGrey(), gl = mat.glass(), wall = mat.wall(), sl = mat.slate(), gold = mat.gold();
    // the Galerie des Machines: 420 m by 115 m, 43 m high, three-hinged arches
    const prof = new THREE.Shape();
    const half = 57.5, H = 43.5;
    prof.moveTo(-half, 0);
    for (let k = 0; k <= 24; k++) { const t = k / 24, x = -half + 2 * half * t; const y = H * Math.pow(Math.sin(Math.PI * t), 0.55); prof.lineTo(x, y); }
    prof.lineTo(half, 0); prof.lineTo(-half, 0);
    const gm = new THREE.Mesh(new THREE.ExtrudeGeometry(prof, { depth: 420, bevelEnabled: false, curveSegments: 4 }), gl);
    gm.geometry.translate(0, 0, -210);
    gm.rotation.y = Math.PI / 2; gm.position.set(-815, 0, 0);
    add(gm, dayOf(1888, 6, 1), dayOf(1889, 2, 1));
    // the central dome, and the two palaces with their domes
    add(boxAt(46, 22, 46, -600, 0, 0, wall), dayOf(1888, 5, 1), dayOf(1889, 1, 15));
    const cd = new THREE.Mesh(new THREE.SphereGeometry(21, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), gold); cd.scale.y = 1.6; cd.position.set(-600, 22, 0);
    add(cd, dayOf(1888, 9, 1), dayOf(1889, 2, 20));
    for (const b of [-165, 165]) {
      add(boxAt(300, 18, 60, -405, 0, b, wall), dayOf(1888, 4, 15), dayOf(1889, 1, 10));
      add(boxAt(300, 2, 62, -405, 18, b, sl), dayOf(1888, 6, 15), dayOf(1889, 1, 30));
      const d = new THREE.Mesh(new THREE.SphereGeometry(14, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), sl); d.scale.y = 1.7; d.position.set(-405, 20, b);
      add(d, dayOf(1888, 9, 1), dayOf(1889, 2, 20));
    }
  }

  // ---------------------------------------------------- city blocks
  {
    const n = quality === 'low' ? 0.55 : 1;
    const blocks = [];
    const area = (a0, a1, b0, b1) => {
      for (let a = a0; a < a1; a += 62) for (let b = b0; b < b1; b += 48) {
        if (rnd() > n) continue;
        blocks.push([a + 31 + (rnd() - 0.5) * 4, b + 24, 46 + rnd() * 8, 34 + rnd() * 6, 16 + rnd() * 7]);
      }
    };
    area(-1100, 70, 275, 900); area(-1100, 70, -900, -275);              // along the Champ de Mars
    area(-60, 60, 160, 275); area(-60, 60, -275, -160);                   // towards the quay
    area(285, 1300, 270, 1100); area(285, 1300, -1100, -270);            // Passy and Chaillot
    area(TROCA.a + 70, 1400, -260, 260);
    const body = new THREE.BoxGeometry(1, 1, 1); body.translate(0, 0.5, 0);
    const roof = new THREE.CylinderGeometry(0.62, 0.72, 1, 4, 1); roof.rotateY(Math.PI / 4); roof.translate(0, 0.5, 0);
    const imB = new THREE.InstancedMesh(body, mat.wall(), blocks.length), imR = new THREE.InstancedMesh(roof, mat.slate(), blocks.length);
    const m4 = new THREE.Matrix4(), c = new THREE.Color();
    blocks.forEach(([a, b, w, d, h], i) => {
      const y = terrain.heightT(a, b, false);
      m4.makeScale(w, h, d).setPosition(a, y, b); imB.setMatrixAt(i, m4);
      m4.makeScale(w, 5, d).setPosition(a, y + h, b); imR.setMatrixAt(i, m4);
      c.setHSL(0.1, 0.18, 0.78 + rnd() * 0.1); imB.setColorAt(i, c);
    });
    for (const im of [imB, imR]) { im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); group.add(im); }
  }

  // ------------------------------------------------------- plane trees
  {
    const pts = [];
    const row = (a0, a1, b0, b1, step) => { const L = Math.hypot(a1 - a0, b1 - b0), n = Math.floor(L / step); for (let i = 0; i <= n; i++) pts.push([a0 + ((a1 - a0) * i) / n, b0 + ((b1 - b0) * i) / n]); };
    for (const a of [98, 104, 256, 264]) for (const sgn of [-1, 1]) row(a, a, sgn * 20, sgn * 1400, 9);
    for (const b of [-252, -268, 252, 268]) row(-1050, 60, b, b, 9);
    for (const b of [-24, 24]) row(-990, -170, b, b, 10);
    for (let k = 0; k < 140; k++) { const a = 300 + rnd() * 330, b = (rnd() - 0.5) * 440; if (Math.abs(b) > 18) pts.push([a, b]); }
    const trunk = new THREE.CylinderGeometry(0.25, 0.35, 5, 6); trunk.translate(0, 2.5, 0);
    const crown = new THREE.IcosahedronGeometry(1, 1); crown.scale(4.2, 4.8, 4.2); crown.translate(0, 8.5, 0);
    const tree = BufferGeometryUtils.mergeGeometries([trunk.toNonIndexed(), crown.index ? crown.toNonIndexed() : crown], true);
    const imT = new THREE.InstancedMesh(tree, [new THREE.MeshStandardMaterial({ color: 0x6b5a46, roughness: 0.9 }), new THREE.MeshStandardMaterial({ color: 0x4e6234, roughness: 0.95 })], pts.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3();
    pts.forEach(([a, b], i) => {
      const k = 0.8 + rnd() * 0.45;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6);
      m4.compose(new THREE.Vector3(a, terrain.heightT(a, b, false), b), q, sv.set(k, k, k));
      imT.setMatrixAt(i, m4);
    });
    imT.castShadow = imT.receiveShadow = true; imT.computeBoundingSphere();
    group.add(imT);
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
