// Where everything is carved: the voids (rockcut.js), the rock massifs and
// level forecourts (terrain.js), the façades and their doorways, the
// chambers behind them. Positions follow site.js; façades on hillsides are
// pushed back into the slope of the elevation model until they meet rock.
import { PATHS } from './data/site.js';
import { Voids, fbm3 } from './rockcut.js';
import { corridorLift, domeLift, forecourtFlat } from './terrain.js';
import { smoothstep, clamp } from '../../shared/engine/util.js';

const norm = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };

// path helpers
export function pathLength(pts) { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; }
export function pathAt(pts, s) {
  for (let i = 1; i < pts.length; i++) {
    const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (s <= L || i === pts.length - 1) {
      const t = clamp(s / L, 0, 1);
      const [tx, tz] = norm(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      return { x: pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, z: pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t, tx, tz };
    }
    s -= L;
  }
  return null;
}

// The façades: dimensions in metres (width, height to the top of the urn),
// from published surveys where known, else estimated from photographs.
export const FACADE_SPECS = {
  treasury: { width: 25.3, height: 39.1 },
  monastery: { width: 47, height: 48.3 },
  urn: { width: 17, height: 26 },
  silk: { width: 10.5, height: 18 },
  corinthian: { width: 27.5, height: 26.5 },
  palace: { width: 49, height: 46 },
  obelisk: { width: 16, height: 23 },
};

export function layoutPetra(terrain) {
  const V = new Voids();
  const lifts = terrain.lifts, flats = terrain.flats;
  const facades = {}, chambers = [];

  // snap a façade back into the hillside: from (x, z), facing (nx, nz), move
  // into the slope until the ground stands `rise` metres above the ground in front
  const snap = (x, z, nx, nz, { rise = 9, front = 20 } = {}) => {
    const base = terrain.natural(x + nx * front, z + nz * front);
    for (let t = -40; t < 120; t += 1) {
      const qx = x - nx * t, qz = z - nz * t;
      if (terrain.natural(qx, qz) > base + rise) return { cx: qx + nx * 2, cz: qz + nz * 2, base };
    }
    return { cx: x, cz: z, base };
  };
  // a façade carved into a cliff: a niche the façade stands in, a forecourt
  // in front, rock raised behind and around, doors, chambers
  const carve = (id, F, { niche = 4, court = 8, courtW = null, doors = [], rooms = [], floor = null, liftOpts, flatBlend = 12 } = {}) => {
    const S = FACADE_SPECS[id] || {};
    Object.assign(F, { id, width: F.width ?? S.width, height: F.height ?? S.height });
    const fl = floor ?? F.base;
    const { cx, cz, nx, nz, width } = F;
    V.box(cx + nx * niche / 2, cz + nz * niche / 2, nx, nz, width + 0.8, niche + 0.4, fl, `${id}-niche`);
    if (court > 0) V.box(cx + nx * (niche + court / 2), cz + nz * (niche + court / 2), nx, nz, courtW ?? width + 14, court + 0.4, fl, `${id}-court`);
    V.facade({ cx, cz, nx, nz, width: F.width, base: F.base, height: F.height });
    lifts.push(domeLift(F, { niche, ...liftOpts }));
    flats.push(forecourtFlat({ cx: cx + nx * niche, cz: cz + nz * niche, nx, nz, width: (courtW ?? width + 14) + 4, depth: court + (flatBlend > 3 ? 6 : 0), h: fl, blend: flatBlend }));
    // every doorway leads somewhere: a small room unless one is given
    const all = rooms.slice();
    for (const d of doors) if (!all.some((r) => Math.abs(r.x - d.x) < 0.01)) all.push({ id: `${id}-room-${all.length}`, x: d.x, w: d.w + 2.6, d0: 1.2, d1: 5.4, y0: d.y, y1: d.y + d.h + 0.8 });
    const at = (u, w) => [cx + nz * u + nx * w, cz - nx * u + nz * w];
    for (const r of all) {
      r.door = doors.find((d) => Math.abs(d.x - r.x) < 0.01);
      const d = r.door;
      const [px, pz] = at(d.x, 0);
      V.door({ cx: px, cz: pz, nx, nz, width: d.w, base: F.base + d.y, height: d.h, depth: r.d0 + 0.45 });
      // openings to alcoves in the back wall
      if (r.alcoves || r.niche) {
        const [qx, qz] = at(r.x, -r.d1);
        V.door({ cx: qx, cz: qz, nx, nz, width: r.niche ? 4.4 : 4.0, base: F.base + r.y0 + (r.niche ? 0.9 : 1.2), height: r.niche ? 5.5 : 3.8, depth: 0.5 });
      }
      chambers.push({ F, ...r, inside: id });
    }
    facades[id] = F;
    return F;
  };

  // ------------------------------------------------- the Siq ------------
  const siq = PATHS.siq;
  const Ls = pathLength(siq);
  const yE = terrain.natural(siq[0][0], siq[0][1]);
  const n1 = (s) => 0.5 + 0.5 * fbm3(s / 55, 0.3, 1.7, 3);
  const siqHw = (s) => Math.max(1.55 + 3.6 * n1(s) * n1(s + 400), 7 * (1 - smoothstep(10, 60, s)), 5.5 * smoothstep(Ls - 40, Ls - 5, s));
  const siqFloor = (s) => yE * (1 - s / Ls);
  const siqP = V.corridor(siq, { hw: siqHw, floor: siqFloor, id: 'siq', grooves: true });
  lifts.push(corridorLift(siqP, (s) => 18 + 62 * smoothstep(20, 260, s) - 22 * smoothstep(Ls - 260, Ls, s) + 14 * fbm3(s / 120, 4.1, 0.2, 2), { shoulder: 10, fall: 0.65 }));
  V.grooveAt = (x, z) => siqP.f(x, z) < 1.2;

  // ------------------------------------- the Treasury and its plaza ------
  const e = siq.length - 1;
  const [dx, dz] = norm(siq[e][0] - siq[e - 3][0], siq[e][1] - siq[e - 3][1]);      // the Siq's last stretch
  const nT = [-dx, -dz];                                                              // the Treasury faces back up it
  const TX = siq[e][0] + dx * 23, TZ = siq[e][1] + dz * 23;
  const treasury = carve('treasury', { cx: TX, cz: TZ, nx: nT[0], nz: nT[1], base: 0 }, {
    niche: 7.6, court: 0,
    doors: [{ x: 0, y: 2.1, w: 3.4, h: 7.2, depth: 2.2 }, { x: -9.15, y: 0.9, w: 2.0, h: 4.6 }, { x: 9.15, y: 0.9, w: 2.0, h: 4.6 }],
    rooms: [
      { id: 'treasury-hall', x: 0, w: 12.3, d0: 2.0, d1: 14.4, y0: 2.1, y1: 10.6, alcoves: true },
      { id: 'treasury-left', x: -9.15, w: 4.8, d0: 1.2, d1: 6.2, y0: 0.9, y1: 6.0 },
      { id: 'treasury-right', x: 9.15, w: 4.8, d0: 1.2, d1: 6.2, y0: 0.9, y1: 6.0 },
    ],
    liftOpts: { over: 22, side: 40, back: 110 },
  });
  // the niche floor is the stylobate, three steps up
  V.prims[V.prims.length - 1].floor = () => 0.9;
  // the plaza in front, open to the Siq (east) and the Outer Siq (north)
  V.box(TX + nT[0] * 21, TZ + nT[1] * 21, nT[0], nT[1], 36, 27, 0, 'plaza');

  // -------------------------------------------------- the Outer Siq -----
  const outer = PATHS.outer;
  const Lo = 300;
  const endO = pathAt(outer, Lo);
  const yO = terrain.natural(endO.x, endO.z);
  const outerP = V.corridor([[TX + nT[0] * 18 - dz * 6, TZ + nT[1] * 18 + dx * 6], ...outer.filter((p, i) => i > 0 && pathLength(outer.slice(0, i + 1)) < Lo), [endO.x, endO.z]], {
    hw: (s) => 7 + 5 * smoothstep(0, 150, s) + 8 * smoothstep(170, 300, s),
    floor: (s) => yO * smoothstep(0, Lo, s),
    id: 'outer',
  });
  lifts.push(corridorLift(outerP, (s) => 48 - 14 * smoothstep(0, 200, s) - 26 * smoothstep(180, 300, s), { shoulder: 6, fall: 0.8 }));

  // ---------------------------------------------- the Royal Tombs -------
  const [wx, wz] = norm(-0.97, 0.24);                // facing west-south-west, across the valley
  const royal = (id, x, z, o = {}) => { const s = snap(x, z, wx, wz, { rise: o.rise ?? 12 }); return carve(id, { cx: s.cx, cz: s.cz, nx: wx, nz: wz, base: s.base + (o.raise ?? 0) }, o); };
  royal('urn', -356, -696, { raise: 9, niche: 3, court: 17, courtW: 21, flatBlend: 1, doors: [{ x: 0, y: 0.6, w: 3.2, h: 6.4 }], rooms: [{ id: 'urn-hall', x: 0, w: 18.7, d0: 1.6, d1: 21.6, y0: 0.6, y1: 9.5 }] });
  royal('silk', -350, -748, { niche: 1.2, court: 8, doors: [{ x: 0, y: 0.4, w: 1.9, h: 3.8 }], rooms: [{ id: 'silk-room', x: 0, w: 6, d0: 1.2, d1: 7.5, y0: 0.4, y1: 4.8 }] });
  royal('corinthian', -342, -792, { niche: 2.2, court: 10, doors: [{ x: 0, y: 0.8, w: 2.6, h: 5.6 }, { x: -7.6, y: 0.8, w: 1.6, h: 3.6 }, { x: 7.6, y: 0.8, w: 1.6, h: 3.6 }], rooms: [{ id: 'corinthian-room', x: 0, w: 10, d0: 1.3, d1: 11, y0: 0.8, y1: 6.5 }] });
  royal('palace', -334, -846, { niche: 2.4, court: 16, doors: [-14.6, -5, 5, 14.6].map((x) => ({ x, y: 0.8, w: 2.4, h: 5.2 })), rooms: [{ id: 'palace-room', x: -5, w: 7, d0: 1.3, d1: 8.5, y0: 0.8, y1: 5.8 }, { id: 'palace-room2', x: 5, w: 7, d0: 1.3, d1: 8.5, y0: 0.8, y1: 5.8 }] });

  // ------------------------------------------- the Street of Façades ----
  const street = [];
  for (let k = 0; k < 11; k++) {
    const p = pathAt(outer, 300 + k * 15);
    // tombs on the south-west side, facing the path
    let [px, pz] = [p.tz, -p.tx];
    if (px * -1 + pz * 1 < 0) { px = -px; pz = -pz; }
    const s = snap(p.x + px * 14, p.z + pz * 14, -px, -pz, { rise: 7, front: 10 });
    const w = 6.5 + ((k * 7) % 5) * 1.6, h = 8 + ((k * 5) % 6) * 1.6;
    const F = carve(`facades-${k}`, { cx: s.cx, cz: s.cz, nx: -px, nz: -pz, base: s.base, width: w, height: h }, { niche: 0.8, court: 4, courtW: w + 6, doors: [{ x: 0, y: 0.3, w: 1.4, h: 2.8 }], rooms: [{ id: `facades-${k}-room`, x: 0, w: 4, d0: 1, d1: 5, y0: 0.3, y1: 3.6 }], liftOpts: { over: 7, side: 12, back: 45 } });
    F.kind = 'crowstep'; F.variant = k;
    street.push(F);
  }

  // ------------------------------------------------- the theatre --------
  const TC = [-322, -420];
  const [ax, az] = norm(-0.72, 0.69);                 // into the hill, to the south-west
  const theatre = { cx: TC[0], cz: TC[1], ax, az, y: terrain.natural(TC[0] - ax * 20, TC[1] - az * 20), r0: 11.5, rows: [14, 15, 16], rowD: 0.74, rowH: 0.42, gap: 1.6 };
  theatre.r1 = theatre.r0 + 45 * theatre.rowD + 2 * theatre.gap;
  // the cavea floor: the step a point stands on
  theatre.seatY = (r) => {
    if (r < theatre.r0) return theatre.y;
    let rr = r - theatre.r0, k = 0, y = theatre.y + 0.9;                           // the podium wall round the orchestra
    for (let b = 0; b < 3; b++) {
      const n = theatre.rows[b];
      if (rr < n * theatre.rowD) return y + Math.floor(rr / theatre.rowD) * theatre.rowH + theatre.rowH;
      rr -= n * theatre.rowD; y += n * theatre.rowH; k += n;
      if (b < 2) { if (rr < theatre.gap) return y + theatre.rowH; rr -= theatre.gap; y += theatre.rowH * 1.5; }
    }
    return y;
  };
  {
    const poly = [];
    const ux = az, uz = -ax;                                                        // across the stage
    for (let i = 0; i <= 16; i++) { const t = -Math.PI / 2 + (Math.PI * i) / 16; poly.push([TC[0] + (Math.sin(t) * ux + Math.cos(t) * ax) * (theatre.r1 + 1), TC[1] + (Math.sin(t) * uz + Math.cos(t) * az) * (theatre.r1 + 1)]); }
    poly.push([TC[0] - ax * 14 + ux * 36, TC[1] - az * 14 + uz * 36], [TC[0] - ax * 14 - ux * 36, TC[1] - az * 14 - uz * 36]);
    const prim = V.polygon(poly, (x, z) => {
      const r = Math.hypot(x - TC[0], z - TC[1]), front = (x - TC[0]) * ax + (z - TC[1]) * az;
      return front < 0 ? theatre.y : theatre.seatY(r);
    }, 'theatre');
    // the seats and the orchestra have their own geometry; the stage area in front gets the floor
    prim.noFloorAt = (x, z) => (x - TC[0]) * ax + (z - TC[1]) * az > -1 && Math.hypot(x - TC[0], z - TC[1]) > 0;
    lifts.push(domeLift({ cx: TC[0], cz: TC[1], nx: -ax, nz: -az, width: 2 * theatre.r1, base: theatre.y, height: 24 }, { niche: 0, over: 4, side: 24, back: theatre.r1 + 50 }));
    flats.push(forecourtFlat({ cx: TC[0], cz: TC[1], nx: -ax, nz: -az, width: 80, depth: 30, h: theatre.y, blend: 20 }));
  }

  // ------------------------------------------------- the Monastery ------
  {
    const s = snap(-1883, -1785, -1, 0.1, { rise: 14, front: 30 });
    const [mx, mz] = norm(-1, 0.1);
    carve('monastery', { cx: s.cx, cz: s.cz, nx: mx, nz: mz, base: s.base }, { niche: 3.5, court: 10, courtW: 62, doors: [{ x: 0, y: 1.2, w: 4.6, h: 8 }], rooms: [{ id: 'monastery-hall', x: 0, w: 11.5, d0: 1.8, d1: 11.8, y0: 1.2, y1: 10.5, niche: true }], liftOpts: { over: 16, side: 55, back: 130 } });
  }

  // ------------------------------------- Bab as-Siq: the Obelisk Tomb -----
  {
    const p = pathAt(PATHS.bab, pathLength(PATHS.bab) - 330);
    const s = snap(p.x - p.tz * -18, p.z + p.tx * -18, 0, -1, { rise: 8, front: 14 });
    const [ox, oz] = norm(p.x - s.cx, p.z - s.cz);
    carve('obelisk', { cx: s.cx, cz: s.cz, nx: ox, nz: oz, base: s.base }, { niche: 2, court: 8, doors: [{ x: 0, y: 7.2, w: 1.6, h: 3.2 }, { x: 0, y: 0.3, w: 2.2, h: 4.2 }], rooms: [{ id: 'triclinium', x: 0, w: 7, d0: 1.2, d1: 8, y0: 0.3, y1: 5.2 }] });
  }

  // --------------------------------------- the High Place of Sacrifice ----
  {
    const cx = -528, cz = -33, y = terrain.natural(cx, cz) + 1.5;
    V.box(cx, cz, 0, 1, 15, 7, y - 0.4, 'highplace');
    flats.push(forecourtFlat({ cx, cz: cz - 12, nx: 0, nz: 1, width: 40, depth: 26, h: y, blend: 10 }));
    facades.highplace = { cx, cz, base: y };
  }

  return { siqMid: pathAt(siq, Ls * 0.55), voids: V, regions: mergeRegions(V.prims), facades, chambers, theatre, street, plaza: { cx: TX + nT[0] * 21, cz: TZ + nT[1] * 21 } };
}

// regions for the rock: the voids' bounds, merged where they overlap
function mergeRegions(prims) {
  let R = prims.map((p) => ({ x0: Math.floor(p.x0), x1: Math.ceil(p.x1), z0: Math.floor(p.z0), z1: Math.ceil(p.z1), ids: [p.id] }));
  for (let changed = true; changed;) {
    changed = false;
    outer: for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
      const a = R[i], b = R[j];
      if (a.x0 <= b.x1 && b.x0 <= a.x1 && a.z0 <= b.z1 && b.z0 <= a.z1) {
        R[i] = { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), z0: Math.min(a.z0, b.z0), z1: Math.max(a.z1, b.z1), ids: [...a.ids, ...b.ids] };
        R.splice(j, 1); changed = true; break outer;
      }
    }
  }
  return R.map((r) => ({ ...r, id: r.ids[0] }));
}
