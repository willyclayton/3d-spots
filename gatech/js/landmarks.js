// The landmarks the footprints alone cannot draw, each on the clock:
//   - Grant Field: the pitch and the stands as they were added round it,
//     from the students' first stand of 1913 to the north upper deck of 2003;
//   - Tech Tower's TECH signs (1922), lit at dusk;
//   - the Coliseum's dome, 1956, kept when it became McCamish Pavilion;
//   - the Kessler Campanile and its fountain, 1996;
//   - the Holland plant's chimney.
import * as THREE from 'three';
import { STADIUM } from './data/history.js';
import { obb } from './buildings.js';

const seatsMaterial = () => {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aRow; varying vec2 vRow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRow = aRow;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRow;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          // treads in rows (seats: grey aluminium with gold sections), risers in concrete
          vec3 c;
          if (vRow.y > 0.5) {
            float r = fract(vRow.x);
            float sect = step(0.5, fract(vRow.x / 18.0 + 0.25));
            vec3 seat = mix(vec3(0.62, 0.63, 0.64), vec3(0.72, 0.6, 0.32), sect * 0.0);
            c = mix(seat, vec3(0.42, 0.42, 0.41), step(0.7, r));
            c *= 1.0 - (1.0 - smoothstep(0.02, 0.2, fwidth(vRow.x))) * step(0.9, r) * 0.3;
          } else c = vec3(0.66, 0.65, 0.62);
          diffuseColor.rgb *= pow(c, vec3(2.2)) * 1.6;
        }`);
  };
  m.customProgramCacheKey = () => 'gt-seats';
  return m;
};

// a raked stand along a straight edge: profile in (out, up) extruded along
function stand(len, rows, { tread = 0.86, riser = 0.42, y0 = 0, out0 = 0, back = 2.0 } = {}) {
  const pos = [], row = [], idx = [];
  const P = [];
  // profile points from the front, stepped
  let o = out0, y = y0;
  P.push([o, y0 - 2, 0]);
  P.push([o, y + 1.1, 0]);
  for (let i = 0; i < rows; i++) { P.push([o, y + 1.1 + riser, 0]); y += riser; P.push([o + tread, y + 1.1, i + 1]); o += tread; }
  P.push([o + back, y + 1.1, -1]);
  P.push([o + back, y0 - 2, -1]);
  // extrude: top surface (steps) and the back wall
  const L = len / 2;
  for (let i = 0; i < P.length - 1; i++) {
    const [o1, y1, r1] = P[i], [o2, y2, r2] = P[i + 1];
    const base = pos.length / 3;
    const isTread = Math.abs(y1 - y2) < 1e-3 && r2 > 0;
    for (const [oo, yy] of [[o1, y1], [o2, y2]]) for (const s of [-L, L]) { pos.push(s, yy, oo); row.push(isTread ? (r2 - 1) + (oo - o1) / tread : 0, isTread ? 1 : 0); }
    idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }
  // the two ends
  const shape = new THREE.Shape(P.map(([oo, yy]) => new THREE.Vector2(oo, yy)));
  const tris = THREE.ShapeUtils.triangulateShape(P.map(([oo, yy]) => new THREE.Vector2(oo, yy)), []);
  for (const s of [-L, L]) {
    const base = pos.length / 3;
    for (const [oo, yy] of P) { pos.push(s, yy, oo); row.push(0, 0); }
    for (const [a, b, c] of tris) idx.push(base + a, base + (s < 0 ? b : c), base + (s < 0 ? c : b));
  }
  void shape;
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aRow', new THREE.Float32BufferAttribute(row, 2));
  g.setIndex(idx);
  g = g.toNonIndexed();
  g.computeVertexNormals();
  return { geo: g, top: y + 1.1, depth: o + back - out0 };
}

export function buildLandmarks({ terrain, osm, records, ground }) {
  const group = new THREE.Group(); group.name = 'landmarks';
  const timed = [];
  let signsMat = null;
  const add = (obj, from, to = 99999, grow = 0.85) => { obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); if (!obj.parent) group.add(obj); timed.push({ obj, from, to, grow, sy: obj.scale.y }); return obj; };
  const concrete = new THREE.MeshStandardMaterial({ color: 0xa9a59c, roughness: 0.9 });

  // ------------------------------------------------------------ Grant Field
  const F = ground.field;
  if (F) {
    const gy = terrain.heightAt(F.cx, F.cz) - 0.3;
    const yaw = Math.atan2(-F.ez, F.ex);            // the field's long axis
    const frame = new THREE.Group(); frame.position.set(F.cx, gy, F.cz); frame.rotation.y = yaw;
    group.add(frame);
    const seats = seatsMaterial();
    const halfL = 60, halfW = 24.4 + 5.5;          // touchline to the front row
    // the four sides: holder angle, outward direction in the world, end or side
    const cand = [
      { a: 0, d: [F.ex, F.ez], end: true }, { a: Math.PI, d: [-F.ex, -F.ez], end: true },
      { a: -Math.PI / 2, d: [-F.ez, F.ex], end: false }, { a: Math.PI / 2, d: [F.ez, -F.ex], end: false },
    ];
    const ends = cand.filter((c) => c.end).sort((p, q) => p.d[1] - q.d[1]);     // north first
    const sides = cand.filter((c) => !c.end).sort((p, q) => p.d[0] - q.d[0]);   // west first
    const spec = {
      N: { ...ends[0], len: 64, out: halfL + 8 }, S: { ...ends[1], len: 64, out: halfL + 8 },
      W: { ...sides[0], len: 118, out: halfW }, E: { ...sides[1], len: 118, out: halfW },
    };
    const lower = {};
    for (const s of STADIUM.stands) {
      const upper = s.side.length > 1, side = s.side[0];
      const sp = spec[side];
      const lw = lower[side];
      const o = upper && lw ? { y0: lw.top + 4.5, out0: sp.out + lw.depth * 0.55, riser: 0.55, tread: 0.82 } : { y0: 0, out0: sp.out };
      const st = stand(sp.len, s.rows, o);
      if (!upper) lower[side] = st;
      const m = new THREE.Mesh(st.geo, seats);
      m.rotation.y = Math.PI / 2;                 // the stand's outward axis to the holder's +x
      const holder = new THREE.Group(); holder.rotation.y = sp.a; holder.add(m);
      const pivot = new THREE.Group(); pivot.add(holder);
      frame.add(pivot);
      add(pivot, s.y, 99999);
      // a press box on top of the west upper deck
      if (s.side === 'W2') {
        const pb = new THREE.Mesh(new THREE.BoxGeometry(9, 8, 72), new THREE.MeshStandardMaterial({ color: 0x8f949a, roughness: 0.35, metalness: 0.3 }));
        pb.position.set(o.out0 + st.depth - 5, st.top + 4, 0);
        const ph = new THREE.Group(); ph.rotation.y = sp.a; ph.add(pb);
        const pg = new THREE.Group(); pg.add(ph); frame.add(pg); add(pg, s.y, 99999);
      }
    }
    // light towers from the 1960s
    for (const [u, v] of [[-50, -44], [50, -44], [-50, 44], [50, 44]]) {
      const t = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.7, 42, 8), concrete); pole.position.y = 21;
      const bank = new THREE.Mesh(new THREE.BoxGeometry(6, 3.5, 1), new THREE.MeshStandardMaterial({ color: 0xcfd6dd, roughness: 0.4, metalness: 0.5, emissive: 0x444444 }));
      bank.position.set(0, 42, 0); bank.lookAt(new THREE.Vector3(-u, 0, -v));
      t.add(pole, bank); t.position.set(v * 1.25, 0, u * 1.0);
      frame.add(t); add(t, 1965, 99999);
    }
  }

  // --------------------------------------------- Tech Tower: the TECH signs
  const towerRec = records.find((r) => r.tower);
  if (towerRec) {
    const ring = towerRec.polys[0][0];
    const O = obb(ring);
    const cx = O.cx, cz = O.cz, base = towerRec.base;
    const side = Math.max(O.L, O.W);
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 512;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, 128, 512);
    g.font = 'bold 116px Georgia, "Times New Roman", serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    'TECH'.split('').forEach((ch, i) => {
      g.lineWidth = 10; g.strokeStyle = '#3a2a0c'; g.strokeText(ch, 64, 64 + i * 128);
      g.fillStyle = '#f6d36b'; g.fillText(ch, 64, 64 + i * 128);
    });
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.3, emissive: 0xffd36a, emissiveMap: t, emissiveIntensity: 0.25, roughness: 0.4, metalness: 0.3 });
    const signs = new THREE.Group();
    const letterH = 2.15;
    for (let k = 0; k < 4; k++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(letterH * 0.95, letterH * 4), mat);
      const a = Math.atan2(O.ez, O.ex) * -1 + (k * Math.PI) / 2;
      const nx = Math.cos(a), nz = -Math.sin(a);
      // faces: along the OBB axes
      const ox = [O.ex, -O.ez, -O.ex, O.ez][k], oz = [O.ez, O.ex, -O.ez, -O.ex][k];
      const half = (k % 2 === 0 ? O.L : O.W) + 0.12;
      p.position.set(cx + ox * half, base + 27.8, cz + oz * half);
      p.lookAt(cx + ox * (half + 5), base + 27.8, cz + oz * (half + 5));
      void nx; void nz; void side;
      signs.add(p);
    }
    add(signs, 1922, 99999, 0.3);
    signsMat = mat;
  }

  // --------------------------------------------------- the Coliseum's dome
  const lostCol = records.find((r) => r.id === 'lost-coliseum');
  if (lostCol) {
    const cx = lostCol.cx, cz = lostCol.cz, R = 41;
    const base = lostCol.base;
    const rise = 11;
    // spherical cap of radius rc through the rim
    const rc = (R * R + rise * rise) / (2 * rise);
    const theta = Math.asin(R / rc);
    const geo = new THREE.SphereGeometry(rc, 64, 16, 0, Math.PI * 2, 0, theta);
    geo.translate(0, -(rc - rise), 0);
    const dm = new THREE.MeshStandardMaterial({ color: 0xc9ccce, roughness: 0.45, metalness: 0.55 });
    dm.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          { float a = atan(vLP.z, vLP.x) / 6.2831853 * 32.0; float rib = smoothstep(0.42, 0.5, abs(fract(a) - 0.5));
            float ring = step(0.9, fract(length(vLP.xz) / 6.0));
            diffuseColor.rgb *= mix(1.0, 0.62, max(rib, ring * 0.6)); }`);
    };
    const dome = new THREE.Mesh(geo, dm);
    const H = lostCol.h;
    dome.position.set(cx, base + H, cz);
    add(dome, 1956, 99999);
  }

  // ---------------------------------------------------- the Kessler Campanile
  {
    const cx = -315.8, cz = -185.6;
    const y = terrain.heightAt(cx, cz);
    const steel = new THREE.MeshStandardMaterial({ color: 0xe3e6e8, roughness: 0.22, metalness: 0.9 });
    // a tapering blade of stainless steel, about 24 m high
    const s = new THREE.Shape();
    s.moveTo(-1.6, 0); s.lineTo(1.6, 0); s.lineTo(0.15, 24.5); s.lineTo(-0.05, 24.5); s.lineTo(-1.6, 0);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: false });
    geo.translate(0, 0, -0.6);
    const c = new THREE.Mesh(geo, steel);
    c.position.set(cx, y, cz); c.rotation.y = 0.5;
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(7, 7.2, 0.6, 40), new THREE.MeshStandardMaterial({ color: 0x3f5d66, roughness: 0.15, metalness: 0.3 }));
    basin.position.set(cx + 6, y + 0.2, cz - 4);
    const g = new THREE.Group(); g.add(c, basin);
    add(g, 1996, 99999);
  }

  // ------------------------------------------------ the Holland plant's chimney
  {
    const cx = 3.9, cz = -61.3, y = terrain.heightAt(cx, cz);
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.3, 38, 16), new THREE.MeshStandardMaterial({ color: 0x8a4a35, roughness: 0.9 }));
    ch.position.set(cx, y + 19, cz);
    add(ch, 1927, 99999);
  }

  function update(year) {
    for (const t of timed) {
      const k = THREE.MathUtils.clamp((year - (t.from - t.grow)) / t.grow, 0, 1) * (year < t.to ? 1 : 0);
      t.obj.visible = k > 0.001;
      t.obj.scale.y = Math.max(0.001, k) * t.sy;
    }
  }
  return { group, update, signs: signsMat };
}
