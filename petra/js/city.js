// The built city in the valley, which is what the centuries took: around 100
// CE (`built`) the Colonnaded Street with its shops and porticoes, the
// Temenos Gate, Qasr al-Bint roofed and pedimented, the Great Temple, the
// Nymphaeum, the pool and garden, the stage building of the theatre, the
// arch over the entrance of the Siq, and houses across the valley; today
// (`today`) the paving, the re-erected columns, the standing walls, stumps.
import * as THREE from 'three';
import { Carver } from './kit.js';
import { PATHS } from './data/site.js';
import { mulberry32, smoothstep } from '../../shared/engine/util.js';

export function buildCity(L, terrain, quality, mats) {
  const group = new THREE.Group(); group.name = 'city';
  const built = new THREE.Group(); built.name = 'built';
  const today = new THREE.Group(); today.name = 'today';
  group.add(built, today);
  const volumes = [], obstacles = [];
  const rnd = mulberry32(106);
  const ground = (x, z) => terrain.natural(x, z);
  // a Carver placed at (x, z) facing (nx, nz), on the ground there
  const at = (x, z, nx, nz, y = ground(x, z)) => ({ c: new Carver(), x, z, nx, nz, y });
  const put = (P, mat, grp, name) => {
    const g = P.c.build(P.x, P.y, P.z, P.nx, P.nz);
    if (!g) return;
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.name = name; grp.add(m);
  };
  const block = (x0, z0, x1, z1) => obstacles.push({ x0, x1, z0, z1 });

  // ----------------------------------------- the Colonnaded Street -------
  const E = [-640, -772], G = [-950, -800];
  const len = Math.hypot(G[0] - E[0], G[1] - E[1]);
  const [sx, sz] = [(G[0] - E[0]) / len, (G[1] - E[1]) / len];       // along the street, westwards
  const [px, pz] = [-sz, sx];                                          // across
  const mid = [(E[0] + G[0]) / 2, (E[1] + G[1]) / 2];
  const sy = ground(...mid);
  {
    // paving (both eras): the street and the raised walks either side
    const both = at(mid[0], mid[1], px, pz, sy);
    both.c.box(-len / 2, len / 2, -0.4, 0.05, -3.2, 3.2);
    for (const s of [-1, 1]) both.c.box(-len / 2, len / 2, -0.4, 0.45, s > 0 ? 3.2 : -9.5, s > 0 ? 9.5 : -3.2);
    put(both, mats.stone, group, 'street-paving');
    // around 100 CE: colonnades, porticoes, shops
    const b = at(mid[0], mid[1], px, pz, sy);
    const n = Math.floor(len / 3.4);
    for (const s of [-1, 1]) {
      for (let i = 0; i <= n; i++) b.c.column(-len / 2 + i * (len / n), s * 4.0, 0.45, 6.6, 0.33, { cap: 'corinthian', seg: 10 });
      b.c.entablature(-len / 2 - 0.4, len / 2 + 0.4, 7.05, 0.9, s > 0 ? 3.5 : -4.5, s > 0 ? 4.5 : -3.5, 0.2);
      b.c.box(-len / 2, len / 2, 7.95, 8.25, s > 0 ? 3.6 : -9.9, s > 0 ? 9.9 : -3.6);          // portico roof
      // shops behind the porticoes, with their doors
      b.c.box(-len / 2, len / 2, 0.45, 7.95, s > 0 ? 9.5 : -14.5, s > 0 ? 14.5 : -9.5);
      for (let i = 0; i < Math.floor(len / 6); i++) b.c.box(-len / 2 + 1.5 + i * 6, -len / 2 + 4.0 + i * 6, 0.45, 3.4, s > 0 ? 9.46 : -9.54, s > 0 ? 9.54 : -9.46);
    }
    put(b, mats.stone, built, 'colonnades');
    // today: stumps all along, a run of columns re-erected on the south side
    const t = at(mid[0], mid[1], px, pz, sy);
    for (const s of [-1, 1]) for (let i = 0; i <= n; i++) {
      const up = s > 0 && i > n * 0.35 && i < n * 0.62;
      t.c.column(-len / 2 + i * (len / n), s * 4.0, 0.45, up ? 6.6 : 0.5 + rnd() * 1.6, 0.33, { cap: up ? 'corinthian' : 'none', seg: 10 });
    }
    put(t, mats.stone, today, 'street-ruins');
    for (const s of [-1, 1]) {
      const c = [mid[0] + px * s * 12, mid[1] + pz * s * 12];
      block(Math.min(c[0] - sx * len / 2, c[0] + sx * len / 2) - 2.5, Math.min(c[1] - sz * len / 2, c[1] + sz * len / 2) - 2.5, Math.max(c[0] - sx * len / 2, c[0] + sx * len / 2) + 2.5, Math.max(c[1] - sz * len / 2, c[1] + sz * len / 2) + 2.5);
    }
  }

  // ------------------------------------------------ the Temenos Gate -----
  {
    const P = [G[0] + sx * 4, G[1] + sz * 4];
    for (const [grp, h] of [[built, 15.5], [today, 11]]) {
      const g = at(P[0], P[1], sx, sz, sy);
      // three arches: piers between the openings
      for (const [a, b] of [[-8, -5.2], [-3.1, -2.4], [2.4, 3.1], [5.2, 8]]) g.c.box(a, b, 0, Math.min(h, 11.5), -2.2, 2.2);
      g.c.box(-5.2, -3.1, 6.2, Math.min(h, 11.5), -2.2, 2.2).box(3.1, 5.2, 6.2, Math.min(h, 11.5), -2.2, 2.2).box(-2.4, 2.4, 8.4, Math.min(h, 11.5), -2.2, 2.2);
      for (const x of [-6.6, 6.6, -2.75, 2.75]) g.c.column(x, 2.5, 0, Math.min(h, 10.5) - 0.5, 0.45, { engaged: 0.5 });
      if (h > 12) { g.c.entablature(-8.4, 8.4, 11.5, 1.8, -2.4, 2.4, 0.5); g.c.box(-8.4, 8.4, 13.3, 15.5, -2.2, 2.2); }
      put(g, mats.stone, grp, 'temenos-gate');
    }
  }

  // ------------------------------------------- Qasr al-Bint (temple) -----
  {
    const Q = [-1047, -797], qy = ground(...Q);
    const [nx, nz] = [0, -1];                       // facing north, onto its temenos
    // the altar before it, and the temenos paving (both eras)
    const a = at(Q[0], Q[1] - 34, nx, nz, qy);
    a.c.box(-6.5, 6.5, -0.3, 3.0, -6, 6);
    a.c.box(-30, 70, -0.5, 0.06, -6, 30);
    put(a, mats.stone, group, 'altar');
    for (const [grp, full] of [[built, true], [today, false]]) {
      const c = at(Q[0], Q[1] + 16, nx, nz, qy);
      // podium, front stair
      c.c.box(-16, 16, 0, 3.2, 0, 32);
      for (let k = 0; k < 8; k++) c.c.box(-6.5, 6.5, k * 0.4, (k + 1) * 0.4, 32 + (8 - k) * 0.45 - 0.45, 32 + (8 - k) * 0.45);
      // the cella walls and the portico in antis
      const H = full ? 23 : 21.5;
      c.c.box(-16, 16, 3.2, H - 4, 0, 1.6).box(-16, -14.4, 3.2, H - 4, 0, 24).box(14.4, 16, 3.2, H - 4, 0, 24);
      c.c.box(-16, 16, 3.2, H - 4, 22.4, 24).box(-16, -12, 3.2, H - 4, 24, 31.5).box(12, 16, 3.2, H - 4, 24, 31.5);
      if (full) {
        for (const x of [-7.8, -2.6, 2.6, 7.8]) c.c.column(x, 30.4, 3.2, 12.8, 0.85, { cap: 'nabataean' });
        c.c.entablature(-16, 16, 16.0, 3.0, 0, 31.6, 0.6);
        // the gabled roof and its pediment over the front
        const roof = new THREE.Shape([new THREE.Vector2(-16.6, 19), new THREE.Vector2(16.6, 19), new THREE.Vector2(0, 25.2)]);
        const rg = new THREE.ExtrudeGeometry(roof, { depth: 32.4, bevelEnabled: false }); rg.translate(0, 0, -0.2); c.c.add(rg);
      } else {
        for (const x of [-7.8, -2.6, 2.6, 7.8]) c.c.column(x, 30.4, 3.2, 1.2 + rnd() * 1.5, 0.85, { cap: 'none' });
        c.c.box(-16, 16, H - 4, H - 2.5, 0, 1.6);
      }
      put(c, full ? mats.plaster : mats.stone, grp, 'qasr-al-bint');
    }
    block(Q[0] - 16.5, Q[1] - 16.5, Q[0] + 16.5, Q[1] + 16.5);
  }

  // ---------------------------------------------- the Great Temple -------
  {
    const T = [-807, -690], ty = ground(-807, -770);
    const [nx, nz] = [0, -1];
    for (const [grp, full] of [[built, true], [today, false]]) {
      const c = at(T[0], T[1], nx, nz, ty);
      // lower temenos (towards the street) with its colonnades, stairs up, upper temenos
      c.c.box(-28, 28, -0.4, 0.1, 30, 78);
      for (const s of [-1, 1]) for (let i = 0; i < 12; i++) {
        const z = 34 + i * 3.6;
        if (full || rnd() < 0.25) c.c.column(s * 23, z, 0.1, full ? 7.5 : 1 + rnd() * 5, 0.42, { cap: full ? 'corinthian' : 'none', seg: 10 });
      }
      for (let k = 0; k < 16; k++) c.c.box(-10, 10, 0.1 + k * 0.45, 0.1 + (k + 1) * 0.45, 26 - k * 0.5, 30 - k * 0.5);
      c.c.box(-28, 28, 0, 7.2, -36, 22.5);                                  // the upper terrace
      // the temple: tetrastyle in antis, with side colonnades
      const top = 7.2;
      const H = full ? 19 : 5;
      c.c.box(-14, 14, top, top + 1.2, -28, 14);
      c.c.box(-14, -12.6, top + 1.2, top + H, -28, 6).box(12.6, 14, top + 1.2, top + H, -28, 6).box(-14, 14, top + 1.2, top + H, -28, -26.6);
      for (const x of [-9, -3, 3, 9]) if (full || x === -3 || x === 9) c.c.column(x, 11, top + 1.2, full ? 15 : 12 + rnd() * 2, 0.75, { cap: full ? 'corinthian' : 'none' });
      if (full) {
        c.c.entablature(-14, 14, top + 16.2, 2.6, -28, 12, 0.5);
        const roof = new THREE.Shape([new THREE.Vector2(-14.6, top + 18.8), new THREE.Vector2(14.6, top + 18.8), new THREE.Vector2(0, top + 24)]);
        const rg = new THREE.ExtrudeGeometry(roof, { depth: 41, bevelEnabled: false }); rg.translate(0, 0, -28.4); c.c.add(rg);
      }
      put(c, full ? mats.plaster : mats.stone, grp, 'great-temple');
    }
    block(T[0] - 14.5, T[1] - 14.5, T[0] + 14.5, T[1] + 28.5);
  }

  // --------------------------------------- Nymphaeum, pool and garden ----
  {
    const N = [E[0] - px * 13 + sx * 6, E[1] - pz * 13 + sz * 6];
    const c = at(N[0], N[1], -px, -pz, sy);
    c.c.box(-6, 6, 0, 1.2, -1, 4);
    const ex = new THREE.CylinderGeometry(6, 6, 9, 20, 1, true, -Math.PI / 2, Math.PI); ex.translate(0, 5.7, 0); c.c.add(ex);
    for (const x of [-4.5, -1.5, 1.5, 4.5]) c.c.column(x, 3.4, 1.2, 7, 0.32, { seg: 10 });
    put(c, mats.plaster, built, 'nymphaeum');
    // the pool, south of the street, east of the Great Temple
    const P = [-740, -715], py = ground(-740, -760) + 4;
    const p = at(P[0], P[1], 0, -1, py);
    p.c.box(-24, 24, -2.8, 0, -14, 14);
    p.c.box(-4, 4, 0, 4.6, -3.5, 3.5);                                      // the island pavilion
    for (const [x, z] of [[-3.5, -3], [3.5, -3], [-3.5, 3], [3.5, 3]]) p.c.column(x, z, 4.6, 3.6, 0.25, { seg: 8 });
    p.c.box(-4.4, 4.4, 8.2, 8.7, -3.9, 3.9);
    put(p, mats.stone, built, 'pool');
    const water = new THREE.Mesh(new THREE.PlaneGeometry(46, 26), new THREE.MeshStandardMaterial({ color: 0x3d5d63, roughness: 0.08, metalness: 0.4 }));
    water.rotation.x = -Math.PI / 2; water.position.set(P[0], py - 0.5, P[1]); water.name = 'pool-water';
    built.add(water);
  }

  // -------------------------------------- the theatre's stage building ---
  {
    const T = L.theatre;
    const ux = T.az, uz = -T.ax;
    const S = [T.cx - T.ax * 9, T.cz - T.az * 9];
    for (const [grp, full] of [[built, true], [today, false]]) {
      const c = at(S[0], S[1], T.ax, T.az, T.y);
      c.c.box(-22, 22, 0, 1.3, -2, 5.5);                                    // the stage (pulpitum)
      c.c.box(-24, 24, 0, full ? 16 : 1.8, -7, -2);                         // the stage building
      if (full) {
        for (let i = 0; i < 12; i++) c.c.column(-19.5 + i * 3.55, -1.4, 1.3, 7, 0.36, { seg: 10 });
        c.c.entablature(-22, 22, 8.3, 1, -2.1, -0.6, 0.3);
        for (let i = 0; i < 12; i++) c.c.column(-19.5 + i * 3.55, -1.6, 9.3, 5.5, 0.3, { seg: 10 });
        c.c.entablature(-22, 22, 14.8, 1.2, -2.3, -0.8, 0.3);
        for (const x of [-11, 0, 11]) c.c.doorFrame(x, 1.3, x ? 2.2 : 3.4, x ? 4 : 5, -2.0);
      }
      put(c, full ? mats.plaster : mats.stone, grp, 'scaenae-frons');
      void ux; void uz;
    }
  }

  // -------------------------------- the arch over the entrance to the Siq --
  {
    const siq = PATHS.siq;
    const [ax, az] = siq[1], [bx, bz] = siq[0];
    const l = Math.hypot(ax - bx, az - bz), [tx, tz] = [(ax - bx) / l, (az - bz) / l];
    const A = [bx + tx * 32, bz + tz * 32];
    const y = terrain.heightAt(A[0], A[1]);
    for (const [grp, full] of [[built, true], [today, false]]) {
      const c = at(A[0], A[1], tx, tz, y);
      c.c.box(-8, -4.6, 0, full ? 10 : 3.5, -1.5, 1.5).box(4.6, 8, 0, full ? 10 : 3.5, -1.5, 1.5);
      if (full) {
        for (const x of [-6.3, 6.3]) c.c.doorFrame(x, 3, 1.4, 3.4, 1.5);
        c.c.box(-8, 8, 10, 13, -1.5, 1.5);
        c.c.entablature(-8.4, 8.4, 13, 1.6, -1.7, 1.7, 0.4);
        c.c.lathe(0, 0, [[4.6, 10], [4.6, 10.01]], 0.5, 12);
      }
      put(c, mats.stone, grp, 'siq-arch');
    }
  }

  // --------------------------------------------- houses, around 100 CE ---
  {
    const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
    const list = [];
    const avoid = [[mid, 30, len / 2 + 20], [[-1047, -797], 0, 70], [[-807, -700], 0, 60], [[L.theatre.cx, L.theatre.cz], 0, 75], [[-740, -715], 0, 35]];
    const n = quality === 'low' ? 160 : 360;
    for (let k = 0; k < n * 8 && list.length < n; k++) {
      // clustered round the centre, thinning out up the slopes
      const a = rnd() * Math.PI * 2, r = 60 + Math.pow(rnd(), 0.8) * 380;
      const x = -830 + Math.cos(a) * r * 1.2, z = -770 + Math.sin(a) * r * 0.75;
      if (avoid.some(([c, , r]) => Math.hypot(x - c[0], z - c[1]) < r)) continue;
      const h0 = ground(x, z), sl = Math.abs(ground(x + 6, z) - h0) + Math.abs(ground(x, z + 6) - h0);
      if (sl > 2.2 || terrain.paths.dist(x, z) < 7 || h0 > ground(-807, -770) + 45) continue;
      const w = 6 + rnd() * 9, d = 6 + rnd() * 8, h = 3.5 + rnd() * 3.5;
      list.push([x, h0 - 0.6, z, w, h, d, sx]);
    }
    const im = new THREE.InstancedMesh(geo, mats.ashlar, list.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    list.forEach(([x, y, z, w, h, d], i) => {
      q.setFromAxisAngle(up, Math.atan2(sz, sx) + (rnd() < 0.5 ? 0 : Math.PI / 2) + (rnd() - 0.5) * 0.15);
      im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(w, h, d)));
      im.setColorAt(i, col.setHSL(0.06 + rnd() * 0.03, 0.2 + rnd() * 0.2, 0.72 + rnd() * 0.15));
    });
    im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); im.name = 'houses';
    built.add(im);
    // today: their footings among the rubble
    const ruins = new THREE.InstancedMesh(geo, mats.stone, list.length);
    list.forEach(([x, y, z, w, h, d], i) => { ruins.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, Math.atan2(sz, sx)), new THREE.Vector3(w, 0.9 + rnd() * 0.8, d))); });
    ruins.receiveShadow = true; ruins.computeBoundingSphere(); ruins.name = 'house-ruins';
    today.add(ruins);
    void smoothstep;
  }

  const setEra = (e) => { built.visible = e === 'built'; today.visible = e !== 'built'; };
  setEra('today');
  return { group, volumes, obstacles, setEra };
}
