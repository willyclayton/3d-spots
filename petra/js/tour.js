// The guided tour, much of it on foot: into the Siq, out of it to the
// Treasury, into its hall; the theatre and the Royal Tombs; the city around
// 100 CE; up to the Monastery and the High Place.
import * as THREE from 'three';
import { PATHS } from './data/site.js';
import { pathAt, pathLength } from './layout.js';

export function petraTour(app, { place, view, walkPath }) {
  const L = app.layout;
  const P = (x, z) => new THREE.Vector3(x, 0, z);
  const head = (dx, dz) => (-Math.atan2(-dx, -dz) * 180) / Math.PI;
  const siq = PATHS.siq, Ls = pathLength(siq);
  const along = (s0, s1, step = 12) => { const out = []; for (let s = s0; s <= s1; s += step) { const p = pathAt(siq, s); out.push(P(p.x, p.z)); } return out; };
  const siqStart = (s) => { const p = pathAt(siq, s); return [P(p.x, p.z), head(p.tx, p.tz)]; };
  // façade coordinates (across, out) -> world point
  const FP = (F, u, w) => P(F.cx + u * F.nz + w * F.nx, F.cz - u * F.nx + w * F.nz);
  const T = L.facades.treasury, U = L.facades.urn;
  const [s0, y0] = siqStart(20), [s1, y1] = siqStart(Ls - 260);

  return [
    { title: 'Petra', dur: 9, run: async () => { app.setTime(9.6); await view('default', { era: 'today' })(); },
      text: 'The Nabataeans’ capital, cut into the sandstone of the Wadi Musa.' },
    { title: 'Bab as-Siq', dur: 9, run: place('obelisk'),
      text: 'On the way in: the Obelisk Tomb above a banqueting hall for the dead.' },
    { title: 'Into the Siq', dur: 0, run: walkPath(s0, y0, along(20, 190), { speed: 3.2, flyIn: true }),
      text: 'A crack 1.2 km long, 3 to 12 m wide; the walls close in overhead.' },
    { title: 'The last bend', dur: 0, run: walkPath(s1, y1, [...along(Ls - 260, Ls - 8, 10), FP(T, 0, 20)], { speed: 3.2 }),
      text: 'Water channels cut along the walls brought the city its water.' },
    { title: 'Al-Khazneh', dur: 11, run: place('treasury'),
      text: 'Two storeys of columns, 39 m high, carved from the top down.' },
    { title: 'Inside', dur: 0, run: walkPath(FP(T, 0, 18), head(-T.nx, -T.nz), [FP(T, 0, 8), FP(T, 0, 1.2), FP(T, 0, -2.4), FP(T, 0, -9)], { speed: 1.6, flyIn: true }),
      text: 'Behind the portico, one bare hall 12 m square with three alcoves.' },
    { title: 'Street of Façades', dur: 9, run: place('facades'),
      text: 'Older tombs with crow-step crowns line the Outer Siq.' },
    { title: 'The theatre', dur: 10, run: place('theatre'),
      text: '45 rows cut from the rock, slicing through older tombs.' },
    { title: 'The Royal Tombs', dur: 10, run: async () => { app.setTime(15.6); await view('royal')(); },
      text: 'Urn, Silk, Corinthian and Palace tombs along the cliff of al-Khubtha.' },
    { title: 'Up to the Urn Tomb', dur: 0, run: walkPath(FP(U, L.urnStair.x, L.urnStair.s0 - 6), head(-U.nx, -U.nz), [FP(U, L.urnStair.x, L.urnStair.s0 + 1), FP(U, L.urnStair.x, L.urnStair.front - 1), FP(U, 3, 14), FP(U, 0, 4), FP(U, 0, -6)], { speed: 1.8, flyIn: true }),
      text: 'Up the stair to the terrace and into the hall: the rock’s colours inside.' },
    { title: 'The city, 100 CE', dur: 11, run: async () => { app.setEra('built'); await place('street')(); },
      text: 'The Colonnaded Street with its shops, as Rome took over in 106 CE.' },
    { title: 'Great Temple', dur: 9, run: place('greattemple'),
      text: 'A colonnaded court, a stair, and a temple with columns 15 m high.' },
    { title: 'Qasr al-Bint', dur: 9, run: place('qasr'),
      text: 'The main temple, at the end of its sacred precinct.' },
    { title: 'Ad Deir', dur: 12, run: async () => { app.setEra('today'); await place('monastery')(); },
      text: 'Up some 800 steps: 47 m wide, its urn alone about 9 m.' },
    { title: 'The High Place', dur: 9, run: place('highplace'),
      text: 'An altar cut on a summit, over the whole valley.' },
    { title: 'Your turn', dur: 0, run: async () => { app.setTime(9.6); await view('default', { era: 'today' })(); },
      text: 'Pick a view, a place, or walk the Siq yourself.' },
  ];
}
