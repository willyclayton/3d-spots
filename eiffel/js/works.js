// The construction site, 1887–1889, all keyed to the build clock:
//   - the foundation pits; on the Seine side, iron caissons sunk with
//     compressed air (with their air-lock shafts); the sixteen masonry
//     blocks, one under each corner column;
//   - the twelve timber scaffolds 30 m high under the leaning pillars, and
//     the four 45 m scaffolds under the first-floor girders;
//   - the creeper cranes climbing the lift tracks in each pillar, then the
//     central lift's guides in the shaft;
//   - stockpiles of prefabricated parts that run down as the tower rises,
//     the site sheds, riveting gangs at the work front, and on 31 March
//     1889 the flag.
import * as THREE from 'three';
import { DIM, dayOf, heightAtDay } from './data/site.js';
import { W, I, P, PILLARS } from './profile.js';
import { buildBars } from './lattice.js';
import { mulberry32 } from '../../shared/engine/util.js';

const T0 = 0, DUG = dayOf(1887, 2, 20), FOUND = dayOf(1887, 6, 30);
const UP = [0, 1, 0];

export function buildWorks() {
  const group = new THREE.Group();
  group.name = 'works';
  const members = [];
  const add = (a, b, w, d, n, t, r, mat = 'wood') => members.push({ a, b, w, d, n, t, r, kind: 'solid', mat });
  const rnd = mulberry32(1887);

  // -------------------------------------------------------- foundations
  const pits = [], caissons = [], blocks = [];
  const stone = new THREE.MeshStandardMaterial({ color: 0xc2b8a6, roughness: 0.92 });
  const soil = new THREE.MeshStandardMaterial({ color: 0x7d6a52, roughness: 1, side: THREE.DoubleSide });
  const iron = new THREE.MeshStandardMaterial({ color: 0x4a4846, roughness: 0.55, metalness: 0.5 });
  for (const p of PILLARS) {
    const seine = p.sx > 0;                      // the north and west pillars stand nearest the river
    const depth = seine ? 12 : 7;
    const x0 = I(0) - 5, x1 = W(0) + 5, cx = p.sx * (x0 + x1) / 2, cz = p.sz * (x0 + x1) / 2, s = x1 - x0;
    // the pit: four earth walls and a floor
    const pit = new THREE.Group();
    const wall = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, depth, d), soil); m.position.set(x, -depth / 2, z); m.receiveShadow = true; pit.add(m); };
    wall(s, 0.4, cx, cz - s / 2); wall(s, 0.4, cx, cz + s / 2); wall(0.4, s, cx - s / 2, cz); wall(0.4, s, cx + s / 2, cz);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(s, 0.3, s), soil); fl.position.set(cx, -depth, cz); fl.receiveShadow = true; pit.add(fl);
    pit.userData = { from: T0 + 2, to: FOUND - 2, depth };
    group.add(pit); pits.push({ pit, x: cx, z: cz, half: s / 2 });
    // under each corner column: a caisson (Seine side) and a masonry block
    for (const [ox, oz] of [[1, 1], [1, 0], [0, 1], [0, 0]]) {
      const x = p.sx * (ox ? W(0) : I(0)), z = p.sz * (oz ? W(0) : I(0));
      if (seine) {
        const c = new THREE.Group();
        const box = new THREE.Mesh(new THREE.BoxGeometry(7.5, 3, 7.5), iron); box.position.y = -1.5; box.castShadow = true; c.add(box);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 9, 10), iron); shaft.position.y = 4.5; shaft.castShadow = true; c.add(shaft);
        const lock = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 2.2, 12), iron); lock.position.y = 9.6; lock.castShadow = true; c.add(lock);
        c.position.set(x, 0, z);
        c.userData = { from: dayOf(1887, 3, 1) + rnd() * 6, sunk: dayOf(1887, 4, 25) + rnd() * 10, to: dayOf(1887, 5, 20), depth };
        group.add(c); caissons.push(c);
      }
      const b = new THREE.Mesh(new THREE.BoxGeometry(7.5, depth, 7.5), stone);
      b.geometry.translate(0, depth / 2, 0);
      b.position.set(x, -depth, z); b.castShadow = b.receiveShadow = true;
      b.userData = { from: seine ? dayOf(1887, 5, 10) : dayOf(1887, 3, 20), to: FOUND - 5 + rnd() * 4, depth };
      group.add(b); blocks.push(b);
    }
  }

  // ---------------------------------------------------------- scaffolds
  // a timber trestle: four posts, ties every 3 m, crossed braces, a deck
  const trestle = (x, z, half, top, t0, t1, r) => {
    const posts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * half, z + b * half]);
    const lifts = Math.max(2, Math.round(top / 3));
    for (let i = 0; i < lifts; i++) {
      const y0 = (top * i) / lifts, y1 = (top * (i + 1)) / lifts, t = t0 + ((t1 - t0) * i) / lifts;
      for (let k = 0; k < 4; k++) {
        const [ax, az] = posts[k], [bx, bz] = posts[(k + 1) % 4];
        const n = [bz - az, 0, ax - bx];
        add([ax, y0, az], [ax, y1, az], 0.32, 0.32, [1, 0, 0], t, r);
        add([ax, y1, az], [bx, y1, bz], 0.25, 0.18, n, t + 0.5, r);
        add([ax, y0, az], [bx, y1, bz], 0.2, 0.12, n, t + 0.8, r);
      }
    }
    add([x - half - 0.5, top, z], [x + half + 0.5, top, z], 2 * half + 1, 0.25, UP, t1, r);
  };
  const s30 = dayOf(1887, 8, 15), s30done = dayOf(1887, 9, 5), s30off = dayOf(1888, 4, 20);
  const yS = 27;
  for (const p of PILLARS) {
    for (const [cxW, czW] of [[false, false], [true, false], [false, true]]) {
      const x = p.sx * (cxW ? W(yS) : I(yS)), z = p.sz * (czW ? W(yS) : I(yS));
      trestle(x, z, 2.6, yS - C2(yS), s30 + rnd() * 8, s30done + rnd() * 6, s30off + rnd() * 8);
    }
  }
  const s45 = dayOf(1887, 10, 10), s45done = dayOf(1887, 11, 10), s45off = dayOf(1888, 5, 1);
  for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const off = W(54);
    trestle(sx * off, sz * off, 4.5, 50.4, s45 + rnd() * 6, s45done + rnd() * 6, s45off + rnd() * 6);
  }

  // --------------------------------- stockpiles of parts and timber, sheds
  const stockEnd = dayOf(1889, 3, 25);
  for (let i = 0; i < 260; i++) {
    const ang = rnd() * Math.PI * 2, r = 70 + rnd() * 26;
    const x = Math.cos(ang) * r, z = Math.sin(ang) * r;
    if (Math.abs(x) < 72 && Math.abs(z) < 72) continue;
    const L = 3 + rnd() * 6, y = 0.3 + (i % 3) * 0.45, a = rnd() * Math.PI;
    members.push({ a: [x, y, z], b: [x + Math.cos(a) * L, y, z + Math.sin(a) * L], w: 0.45, d: 0.4, n: UP, t: dayOf(1887, 6, 20) + rnd() * 20, r: dayOf(1887, 7, 1) + (i / 260) * (stockEnd - dayOf(1887, 7, 1)), kind: 'solid', mat: 'stock' });
  }
  // the site sheds: drawing office, stores, forge, canteen (Champ de Mars side)
  const shedEnd = dayOf(1889, 4, 20);
  for (const [x, z, w, d] of [[-95, -60, 24, 9], [-95, 55, 30, 10], [-120, 0, 18, 8], [-82, -100, 14, 7]]) {
    members.push({ a: [x, 2.2, z - d / 2], b: [x, 2.2, z + d / 2], w, d: 4.4, n: UP, t: 6, r: shedEnd, kind: 'solid', mat: 'shed' });
    members.push({ a: [x, 4.9, z - d / 2 - 0.4], b: [x, 4.9, z + d / 2 + 0.4], w: w + 1, d: 0.25, n: [0, 1, 0.25], t: 8, r: shedEnd, kind: 'solid', mat: 'roof' });
  }
  const bars = buildBars(members);
  for (const b of bars) group.add(b);

  // ------------------------------------------------------- creeper cranes
  const cranes = [];
  const craneMat = new THREE.MeshStandardMaterial({ color: 0x3e3b38, roughness: 0.6, metalness: 0.4 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6e5338, roughness: 0.85 });
  const makeCrane = () => {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(3, 1.2, 3), woodMat); base.position.y = 0.6; g.add(base);
    const engine = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 1.6), craneMat); engine.position.set(-0.6, 2.0, 0); g.add(engine);
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 2.2, 8), craneMat); stack.position.set(-0.9, 3.8, 0.4); g.add(stack);
    const slew = new THREE.Group(); slew.position.y = 1.2; g.add(slew);
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.35, 6, 0.35), craneMat); mast.position.y = 3; slew.add(mast);
    const jib = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 11), craneMat); jib.position.set(0, 5.6, 5.2); jib.rotation.x = -0.32; slew.add(jib);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 10.6), craneMat); tie.position.set(0, 7.0, 4.9); tie.rotation.x = -0.12; slew.add(tie);
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1, 0.04), craneMat); slew.add(line);
    const load = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 4), new THREE.MeshStandardMaterial({ color: 0x9c3b28, roughness: 0.7 })); slew.add(load);
    for (const m of [base, engine, stack, mast, jib, tie, load]) m.castShadow = true;
    g.userData = { slew, line, load };
    g.visible = false;
    group.add(g);
    return g;
  };
  for (let i = 0; i < 4; i++) cranes.push(makeCrane());
  for (let i = 0; i < 2; i++) cranes.push(makeCrane());

  // ------------------------------------------------------- riveting gangs
  const gangGeo = new THREE.BoxGeometry(0.42, 1.7, 0.3);
  gangGeo.translate(0, 0.85, 0);
  const gangs = new THREE.InstancedMesh(gangGeo, new THREE.MeshStandardMaterial({ color: 0x3a3836, roughness: 0.9 }), 48);
  gangs.castShadow = true;
  group.add(gangs);

  // --------------------------------------------------------------- flag
  const flagGeo = new THREE.PlaneGeometry(5.4, 3.6, 18, 6);
  flagGeo.translate(2.7, 0, 0);
  const cols = [];
  const pos = flagGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); const c = x < 1.8 ? [0.0, 0.14, 0.58] : x < 3.6 ? [0.95, 0.95, 0.95] : [0.85, 0.08, 0.14]; cols.push(...c); }
  flagGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }));
  flag.position.set(0.12, DIM.flag - 2.0, 0);
  flag.visible = false; flag.castShadow = true;
  group.add(flag);
  const flagBase = Float32Array.from(pos.array);

  // ------------------------------------------------------------- update
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  function update(day, time) {
    for (const { pit } of pits) pit.visible = day >= pit.userData.from && day < pit.userData.to;
    for (const c of caissons) {
      const u = c.userData;
      c.visible = day >= u.from && day < u.to;
      const k = THREE.MathUtils.clamp((day - u.from) / (u.sunk - u.from), 0, 1);
      c.position.y = -k * (u.depth - 3);
    }
    for (const b of blocks) {
      const u = b.userData;
      b.visible = day >= u.from;
      b.scale.y = THREE.MathUtils.clamp((day - u.from) / (u.to - u.from), 0.02, 1);
    }
    // the build front
    const h = heightAtDay(day);
    const working = day >= dayOf(1887, 7, 1) && day < dayOf(1889, 3, 31);
    cranes.forEach((cr, i) => {
      let on = false;
      if (i < 4 && working && h < DIM.floor2 + 1) {
        const p = PILLARS[i], hh = Math.max(0, h - 5), mid = (W(hh) + I(hh)) / 2;
        cr.position.set(p.sx * mid, hh, p.sz * mid);
        cr.rotation.y = Math.atan2(-p.sx, -p.sz);
        on = true;
      } else if (i >= 4 && working && h >= DIM.floor2) {
        const hh = Math.max(DIM.floor2, h - 4);
        cr.position.set(i === 4 ? 2.6 : -2.6, hh, i === 4 ? 1.5 : -1.5);
        cr.rotation.y = i === 4 ? 0 : Math.PI;
        on = true;
      }
      cr.visible = on;
      if (on) {
        const { slew, line, load } = cr.userData;
        slew.rotation.y = Math.sin(time * 0.25 + i * 1.7) * 0.9;
        const drop = 2 + 6 * (0.5 + 0.5 * Math.sin(time * 0.4 + i));
        line.position.set(0, 7.3 - drop / 2, 10.3); line.scale.y = drop;
        load.position.set(0, 7.3 - drop - 0.3, 10.3);
      }
    });
    let k = 0;
    if (working && h > 0.5) {
      const spots = [];
      if (h < DIM.floor2 + 0.5) {
        for (const p of PILLARS) {
          const hh = h - 0.2, w = W(hh), i = I(hh);
          for (const [x, z] of [[w, w], [w, i], [i, w], [i, i], [w, (w + i) / 2], [(w + i) / 2, i]]) spots.push([p.sx * x, hh, p.sz * z]);
        }
      } else {
        const hh = h - 0.2, w = W(hh), i = I(hh);
        for (const [x, z] of [[w, w], [w, -w], [-w, w], [-w, -w], [w, 0], [-w, 0], [0, w], [0, -w], [i, i], [-i, -i]]) spots.push([x, hh, z]);
      }
      for (const [x, y, z] of spots) {
        if (k >= gangs.count) break;
        const j = Math.sin(k * 12.9898) * 0.6;
        q.setFromAxisAngle(UPv, k * 1.3 + time * 0.05);
        m4.compose(v.set(x + j, y, z - j), q, one);
        gangs.setMatrixAt(k++, m4);
      }
    }
    for (; k < gangs.count; k++) { m4.makeScale(0, 0, 0); gangs.setMatrixAt(k, m4); }
    gangs.instanceMatrix.needsUpdate = true;
    // the flag, flying from 31 March 1889
    flag.visible = day >= dayOf(1889, 3, 31);
    if (flag.visible) {
      for (let i = 0; i < pos.count; i++) {
        const x = flagBase[i * 3], y = flagBase[i * 3 + 1];
        pos.setXYZ(i, x, y - x * 0.04, Math.sin(x * 1.4 - time * 5) * 0.28 * (x / 5.4) + Math.sin(y * 2 + time * 3) * 0.05 * (x / 5.4));
      }
      pos.needsUpdate = true;
      flagGeo.computeVertexNormals();
    }
  }
  return { group, update, bars };
}
const UPv = new THREE.Vector3(0, 1, 0);
// section of a column at h (a little under the column for the scaffold's deck)
function C2(h) { return Math.min(1.5, P(h) * 0.08 + 0.6); }
