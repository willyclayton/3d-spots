// The guided tours: the campus in order of its history, and Grant Field stand
// by stand. Each stop takes a span of years: the camera first flies to frame
// every campus building that went up in those years (close in when there is
// only one), then the clock runs through them while the camera turns slowly,
// so each building is seen going up, floor by floor.
import * as THREE from 'three';
import { REC } from './buildings.js';

// the camera that frames a set of footprints (with the buildings' heights)
export function frameRecords(app, recs, { az = null, elev = 0.62, minR = 28, pad = 14 } = {}) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, top = 0;
  for (const r of recs) {
    for (const [x, z] of r.polys[0][0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    top = Math.max(top, r.h + (r.rise || 0));
  }
  if (!isFinite(x0)) return null;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const R = Math.max(minR, Math.hypot(x1 - x0, z1 - z0) / 2 + pad, top * 0.8);
  const cam = app.camera;
  // the year bar and the toolbar cover the bottom of the screen: fit in what is left
  const vfov = THREE.MathUtils.degToRad(cam.fov) * 0.72;
  const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * cam.aspect) * 0.9;
  const d = R / Math.sin(Math.min(vfov, hfov) / 2);
  const g = app.terrain.heightAt(cx, cz);
  const t = app.controls.target, p = cam.position;
  const a = az ?? Math.atan2(p.x - t.x, p.z - t.z);
  const target = new THREE.Vector3(cx, g + top * 0.25, cz);
  const pos = new THREE.Vector3(cx + Math.sin(a) * Math.cos(elev) * d, g + Math.sin(elev) * d + top * 0.25, cz + Math.cos(a) * Math.cos(elev) * d);
  return { pos, target, R };
}

// the buildings a span of years added (by default Georgia Tech's own)
const builtIn = (app, from, to, test = (r) => r.campus) => app.records.filter((r) =>
  !r.partOf && !r.hidden && !r.schematic && !r.undated && r.built > from && r.built <= to && test(r));

// A span's buildings as "places": the buildings of one year in one part of the campus (a year
// that built in far-apart places, like the Olympic Village of 1996, makes several, up to four).
const box = (c, r) => ({ x0: Math.min(c.x0, r.cx), x1: Math.max(c.x1, r.cx), z0: Math.min(c.z0, r.cz), z1: Math.max(c.z1, r.cz) });
const diag = (b) => Math.hypot(b.x1 - b.x0, b.z1 - b.z0);
function places(recs, maxD) {
  const byYear = new Map();
  for (const r of recs) { if (!byYear.has(r.built)) byYear.set(r.built, []); byYear.get(r.built).push(r); }
  const out = [];
  for (const [year, rs] of [...byYear].sort((p, q) => p[0] - q[0])) {
    const cl = [];
    for (const r of rs.sort((p, q) => q.area - p.area)) {
      const c = cl.find((c) => diag(box(c, r)) <= maxD);
      if (c) { Object.assign(c, box(c, r)); c.recs.push(r); } else cl.push({ recs: [r], x0: r.cx, x1: r.cx, z0: r.cz, z1: r.cz });
    }
    while (cl.length > 4) {      // the smallest joins the nearest
      cl.sort((p, q) => p.recs.length - q.recs.length);
      const c = cl.shift(), cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2;
      const d = cl.reduce((b, o) => (Math.hypot((o.x0 + o.x1) / 2 - cx, (o.z0 + o.z1) / 2 - cz) < Math.hypot((b.x0 + b.x1) / 2 - cx, (b.z0 + b.z1) / 2 - cz) ? o : b));
      for (const r of c.recs) { Object.assign(d, box(d, r)); d.recs.push(r); }
    }
    cl.sort((p, q) => q.recs.length - p.recs.length).forEach((c, k) => out.push({ ...c, year, k, n: cl.length }));
  }
  return out;
}
// The tour goes part by part: consecutive places that fit in one view (about 500 m across), as
// few parts as that allows (up to seven; wider if not). Places of the same year go up one after
// another within that year (shift: the fraction of the year), so that each is watched.
export function chunks(recs, { start = 500, most = 7 } = {}) {
  let parts = [];
  for (let maxD = start; maxD < 2400; maxD *= 1.25) {
    parts = [];
    let cur = null;
    for (const u of places(recs, maxD)) {
      u.shift = u.n > 1 ? (u.k * 0.8) / u.n : 0;
      if (cur) {
        const b = { x0: Math.min(cur.x0, u.x0), x1: Math.max(cur.x1, u.x1), z0: Math.min(cur.z0, u.z0), z1: Math.max(cur.z1, u.z1) };
        if (diag(b) <= maxD) { Object.assign(cur, b); cur.recs.push(...u.recs); cur.units.push(u); cur.to = u.year + u.shift; continue; }
      }
      cur = { recs: [...u.recs], units: [u], x0: u.x0, x1: u.x1, z0: u.z0, z1: u.z1, to: u.year + u.shift };
      parts.push(cur);
    }
    if (parts.length <= most) break;
  }
  return parts;
}

// The tour stays on the main campus: a building far from the heart of the campus of the year
// (more than 650 m from the middle of what stands) is flown to only if it went up with others
// round it (three or more within 300 m in the same stop). A lone far one still goes up, out of
// shot, and the card still names it; the camera does not cross the campus and back for it.
function mainCampus(app, recs, to) {
  const stand = app.records.filter((r) => r.campus && !r.partOf && !r.hidden && !r.undated && r.built <= to && !(r.gone <= to));
  if (stand.length < 4) return recs;
  const med = (a) => { const b = a.slice().sort((p, q) => p - q); return b[b.length >> 1]; };
  const mx = med(stand.map((r) => r.cx)), mz = med(stand.map((r) => r.cz));
  const keep = recs.filter((r) => Math.hypot(r.cx - mx, r.cz - mz) <= 650
    || recs.filter((o) => Math.hypot(o.cx - r.cx, o.cz - r.cz) <= 300).length >= 3);
  return keep.length ? keep : recs;
}

// for the length of a stop: shift the buildings of staggered places within their year (in the
// per-building texture the shader reads; the cards and the year shown are not touched), and
// shorten the time a building takes to go up so the places do not overlap
function stagger(app, parts) {
  unstagger(app);
  const { recData, recTex } = app.bmesh.userData;
  const at = app._recAt || (app._recAt = new Map(app.records.map((r, i) => [r.id, i])));
  const kids = app._recKids || (app._recKids = app.records.reduce((m, r) => { if (r.partOf) (m[r.partOf] = m[r.partOf] || []).push(r.id); return m; }, {}));
  const saved = [];
  let most = 1;
  for (const P of parts) {
    for (const u of P.units) {
      if (!u.shift) continue;
      most = Math.max(most, u.n);
      for (const r of u.recs) {
        for (const id of [r.id, ...(kids[r.id] || [])]) {
          const i = at.get(id); if (i === undefined || recData[i * 16] < 0) continue;
          saved.push([i, recData[i * 16]]); recData[i * 16] += u.shift;
        }
      }
    }
  }
  if (!saved.length) return;
  app._staggered = saved;
  REC.uGrowT.value = Math.min(0.85, 0.8 / most);
  recTex.needsUpdate = true;
}
export function unstagger(app) {
  REC.uGrowT.value = 0.85;
  if (!app._staggered) return;
  const { recData, recTex } = app.bmesh.userData;
  for (const [i, v] of app._staggered) recData[i * 16] = v;
  app._staggered = null;
  recTex.needsUpdate = true;
}

// a sentence naming what went up (the biggest first), from the data itself
function named(recs, max = 5) {
  const seen = new Set(), out = [];
  for (const r of [...recs].sort((a, b) => b.area * (b.h || 1) - a.area * (a.h || 1))) {
    // (a name a visitor can read: not a chapter's Greek letters alone)
    if (!r.name || r.name === 'Building' || seen.has(r.name) || !/[A-Za-z]{3}/.test(r.name)) continue;
    const y = String(r.yt || r.built);
    seen.add(r.name); out.push(r.name.includes(y) ? r.name : `${r.name} (${y})`);
    if (out.length >= max) break;
  }
  return out.join(', ');
}

export function gtTour(app, { view }, { quick = false } = {}) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // a span of years: frame what it added, then run the clock through it. Where the span built
  // in more than one part of the campus, it goes part by part, in the order they went up: each
  // part is framed before its years run, so nothing goes up out of sight
  const span = (from, to, { test, az, secs = 8, minR, area, orbit = 0.035, lead = '', extra = [], pick = null, most = 3 } = {}) => async () => {
    if (app.state.mode !== 'orbit') app.setMode('orbit');
    app.ui.hideInfo();
    app.tourOrbit = null;
    unstagger(app);
    // the clock only goes back if the visitor went back (Back, or a later year): a stop starts
    // where the one before it ended, so nothing built in the last stop disappears
    app.clock.pause();
    if (app.clock.year > to + 0.01 || app.clock.year < from) app.clock.set(from);
    const T = app.tour, me = T.index, list = T.stops;
    const gone = () => !T.active || T.index !== me || T.stops !== list;
    const until = (f) => new Promise((res) => { const t = setInterval(() => { if (f() || gone()) { clearInterval(t); res(); } }, 80); });
    const say = (t) => { const e = document.getElementById('tourText'); if (e && t) e.textContent = t; };
    if (area) {
      const recs = app.records.filter((r) => !r.partOf && !r.hidden && r.cx > area[0] && r.cx < area[1] && r.cz > area[2] && r.cz < area[3] && r.built <= to);
      const f = frameRecords(app, recs, { az, minR });
      if (f) await app.flyTo(f.pos, f.target, 1800);
      if (gone()) return;
      app.tourOrbit = { rate: orbit };
      app.clock.animateTo(to, secs);
      return;
    }
    unstagger(app);
    const recs = [...builtIn(app, from, to, test), ...extra.filter((r) => r.built > from && r.built <= to)];
    // the highlights tour: one steady view of the landmarks the stop is about, while the clock
    // runs through all of its years
    if (pick) {
      const hl = [...app.records.filter((r) => !r.partOf && !r.hidden && r.built <= to && !(r.gone <= from) && pick(r)), ...extra.filter((r) => pick(r))];
      const f = frameRecords(app, hl.length ? hl : recs, { az, minR });
      if (f) await app.flyTo(f.pos, f.target, 2400);
      if (gone()) return;
      if (lead) say(lead);
      app.tourOrbit = { rate: orbit };
      app.clock.animateTo(to, secs);
      if (app.tourFrames) {
        const v = new THREE.Vector3(); let on = 0; const off = [];
        for (const r of hl) { v.set(r.cx, r.base + r.h / 2, r.cz).project(app.camera); if (v.z < 1 && Math.abs(v.x) < 0.98 && v.y > -0.5 && v.y < 0.92) on++; else off.push(r.name); }
        app.tourFrames.push({ stop: list[me]?.title, part: 1, of: 1, n: hl.length, on, off: off.slice(0, 4) });
      }
      return;
    }
    // fewer, wider views: what is far off on its own is not flown to (mainCampus)
    const shown = mainCampus(app, recs, to);
    const parts = shown.length ? chunks(shown, { start: 800, most }) : [];
    stagger(app, parts);
    if (!parts.length) {
      const f = frameRecords(app, app.records.filter((r) => r.campus && !r.partOf && r.built <= to), { az, minR });
      if (f) await app.flyTo(f.pos, f.target, 1800);
      if (!gone()) { app.tourOrbit = { rate: orbit }; app.clock.animateTo(to, secs); }
      return;
    }
    for (let k = 0; k < parts.length; k++) {
      const P = parts[k], last = k === parts.length - 1;
      app.tourOrbit = null;
      const f = frameRecords(app, P.recs, { az, minR });
      if (f) await app.flyTo(f.pos, f.target, k ? 2200 : 2400);
      if (gone()) return;
      // (the last view also names what went up out of shot)
      const n = named(last ? [...P.recs, ...recs.filter((r) => !shown.includes(r))] : P.recs, 4);
      say((lead ? lead + ' ' : '') + (n ? (parts.length > 1 ? 'Here: ' : 'New: ') + n + '.' : ''));
      app.tourOrbit = { rate: orbit };
      // time for this part's share of the span: more buildings, a little longer
      const t = Math.min(secs, Math.max(3, secs * Math.sqrt(P.recs.length / shown.length)));
      app.clock.animateTo(last ? Math.max(to, P.to + 0.02) : P.to + 0.02, t);
      if (app.tourFrames) {          // (for tests: is all of this part on screen?)
        const v = new THREE.Vector3(); let on = 0; const off = [];
        for (const r of P.recs) { v.set(r.cx, r.base + r.h / 2, r.cz).project(app.camera); if (v.z < 1 && Math.abs(v.x) < 0.98 && v.y > -0.5 && v.y < 0.92) on++; else off.push(r.name); }
        app.tourFrames.push({ stop: list[me]?.title, part: k + 1, of: parts.length, n: P.recs.length, on, off: off.slice(0, 4) });
      }
      if (last) return;
      await until(() => !app.clock.anim);
      if (gone()) return;
      await new Promise((r) => setTimeout(r, 900));
    }
  };
  const g = app.terrain.field || { cx: 177, cz: 14 };
  // Grant Field's stands are not buildings in the catalog: stand-ins, so the stop frames them
  const ring = [[g.cx - 70, g.cz - 95], [g.cx + 70, g.cz - 95], [g.cx + 70, g.cz + 95], [g.cx - 70, g.cz + 95]];
  const stands = [[1913, 'Grant Field, the west stands'], [1924, 'Grant Field, the east stands'], [1925, 'Grant Field, the south stands']]
    .map(([y, name]) => ({ id: 'stands-' + y, name, built: y, yt: String(y), cx: g.cx, cz: g.cz, area: 140 * 190, h: 12, base: app.terrain.heightAt(g.cx, g.cz), polys: [[ring]] }));
  const campusOrTechwood = (r) => r.campus || r.techwood;

  // The highlights: a stop per landmark the campus is known by, one steady view each, the
  // clock running on through the years between (about a minute and a half)
  const is = (...names) => (r) => names.some((n) => (n instanceof RegExp ? n.test(r.name || '') : r.name === n));
  if (quick) return [
    { title: '1885: a school at the end of North Avenue', dur: 6,
      run: async () => { app.tourOrbit = null; app.clock.pause(); app.clock.set(1885); unstagger(app); await app.flyTo(V(230, 140, 300), V(-10, 0, -20), 2400); },
      text: '13 October 1885: Georgia charters a technical school on the edge of Atlanta. The Georgia School of Technology opens in 1888.' },
    { title: 'Tech Tower, 1888', dur: 7, run: span(1885, 1888.9, { secs: 5, minR: 45, pick: is('Tech Tower', /^The Shop/) }),
      text: 'The Academic Building, Tech Tower to everyone since, and the Shop beside it: the whole school in 1888.' },
    { title: 'The Hill, 1889–1912', dur: 7, run: span(1888.9, 1912, { secs: 7, minR: 90, pick: is('Tech Tower', 'A. French Building', 'Swann Building', 'Lyman Hall', 'Carnegie Building') }),
      text: 'The Hill fills in round Tech Tower: the French textile building (1898), Swann dormitory (1900), the Carnegie library and Lyman Hall (1906).' },
    { title: 'Grant Field, 1913–1925', dur: 7, run: span(1912, 1925, { secs: 6, extra: stands, pick: (r) => /^stands-/.test(r.id) }),
      text: 'Students build Grant Field’s first stands in 1913; by 1925 it is a horseshoe holding 30,000. It is still where Tech plays.' },
    { title: 'Techwood Homes, 1936', dur: 7, run: span(1925, 1939, { secs: 6, test: campusOrTechwood, pick: (r) => r.techwood }),
      text: 'Techwood Homes opens beside the campus: the first federally funded public housing in the United States, dedicated by President Roosevelt in 1935.' },
    { title: 'The library and the Coliseum, 1953–1956', dur: 7, run: span(1939, 1956.9, { secs: 7, pick: is('Price Gilbert Library', 'Alexander Memorial Coliseum') }),
      text: 'After the war: the Price Gilbert Library (1953) and the Coliseum’s dome (1956). Women are admitted from 1952.' },
    { title: 'The modern campus, 1957–1972', dur: 7, run: span(1956.9, 1972, { secs: 7, pick: is('Skiles Building', 'Van Leer Building', 'Bunger-Henry Building', 'Howey Physics Building', 'Crosland Tower', 'Student Center', 'Weber SST I', 'Weber SST III') }),
      text: 'Concrete and glass for science and engineering: Skiles, Van Leer, Howey Physics, Crosland Tower and the Student Center (1970).' },
    { title: 'The Olympic Village, 1996', dur: 7, run: span(1972, 1996.9, { secs: 7, pick: is('North Avenue Apartments', 'Bill Moore Student Success Center') }),
      text: 'The campus houses the athletes of the 1996 Summer Olympics; the North Avenue Apartments, built as their village, become dormitories.' },
    { title: 'Technology Square, 2003', dur: 7, run: span(1996.9, 2005, { secs: 6, pick: is('Scheller College of Business', 'Technology Square Parking Deck', /^Technology Square/, /Global Learning/, /Georgia Tech Hotel/) }),
      text: 'Tech crosses the Downtown Connector: Technology Square, with the business school, opens on Fifth Street in 2003.' },
    { title: 'Clough Commons and today', dur: 7, run: span(2005, 2026, { secs: 6, minR: 120, pick: is('Clough Commons', 'Price Gilbert Library', 'Crosland Tower', /Kendeda/) }),
      text: 'Clough Commons (2011) and the renewed library at the heart of the campus; the Kendeda Building, one of the greenest buildings in the South, follows in 2019.' },
    { title: 'Georgia Tech today', dur: 0, run: async () => { app.tourOrbit = null; unstagger(app); app.clock.animateTo(2026, 2); await view('default')(); },
      text: 'That was the quick tour. The full tour (Tour menu) goes era by era. Or drag the year, press Street View, or click any building for its story.' },
  ];

  // each stop starts where the one before it ended: the clock never runs back
  return [
    { title: 'North Avenue, 1885', dur: 7,
      run: async () => { app.tourOrbit = null; app.clock.pause(); app.clock.set(1885); await app.flyTo(V(230, 140, 300), V(-10, 0, -20)); },
      text: '13 October 1885: Georgia charters a technical school on the edge of Atlanta, on land at the end of North Avenue.' },
    { title: 'The school opens, 1888', dur: 9, run: span(1885, 1888.9, { secs: 6, minR: 40 }),
      text: 'October 1888: the Academic Building (Tech Tower) and the Shop, with twin towers.' },
    { title: 'The Shop burns, 1892', dur: 7, run: span(1888.9, 1892.5, { secs: 4, area: [-110, 40, -70, 40] }),
      text: 'Fire takes the Shop and its spire; it is rebuilt the same year.' },
    { title: 'The Hill fills in, 1893–1912', dur: 9, run: span(1892.5, 1912, { secs: 10, lead: 'Dormitories, the textile school and the Carnegie library round the Academic Building.' }),
      text: 'Dormitories, the textile school and the Carnegie library round the Academic Building.' },
    { title: 'Grant Field and the east, 1913–1925', dur: 9,
      run: span(1912, 1925, { secs: 9, extra: stands, lead: 'Students build Grant Field’s first stands in 1913; the east stands follow in 1924 and the south stands in 1925, when it holds 30,000.' }),
      text: 'Students build Grant Field’s first stands in 1913; the east stands follow in 1924 and the south stands in 1925, when it holds 30,000.' },
    { title: 'Between the wars, 1926–1935', dur: 9, run: span(1925, 1935.5, { secs: 9, lead: 'The campus spreads over the hill east and north.' }),
      text: 'The campus spreads over the hill east and north.' },
    { title: 'Techwood Homes and the New Deal, 1936–1939', dur: 9,
      run: span(1935.5, 1939, { secs: 8, test: campusOrTechwood, lead: 'Techwood Homes, the first federally funded public housing in the United States, opens beside the campus (dedicated by President Roosevelt at Grant Field in 1935); New Deal money builds on the campus.' }),
      text: 'Techwood Homes, the first federally funded public housing in the United States, opens beside the campus (dedicated by President Roosevelt at Grant Field in 1935); New Deal money builds on the campus.' },
    { title: 'After the war, 1940–1955', dur: 9, run: span(1939, 1955, { secs: 10, lead: 'Veterans pour in; women are admitted in 1952.' }),
      text: 'Veterans pour in; women are admitted in 1952.' },
    { title: 'The modern campus, 1956–1972', dur: 9, run: span(1955, 1972, { secs: 11, lead: 'The Coliseum’s dome, the Student Center, and West Campus beyond.' }),
      text: 'The Coliseum’s dome, the Student Center, and West Campus beyond.' },
    { title: 'Research and the 1970s–80s, 1973–1990', dur: 9, run: span(1972, 1990, { secs: 10 }),
      text: 'Research buildings of the 1970s and 80s.' },
    { title: 'The Olympic Village, 1991–1996', dur: 9, run: span(1990, 1996.9, { secs: 9, lead: 'The athletes’ village of the 1996 Games.' }),
      text: 'The athletes’ village of the 1996 Games.' },
    { title: 'Tech Green and Tech Square, 1997–2005', dur: 9, run: span(1996.9, 2005, { secs: 9, lead: 'Hightower comes down for Tech Green; Technology Square opens across the Connector.' }),
      text: 'Hightower comes down for Tech Green; Technology Square opens across the Connector.' },
    { title: 'The 2000s to today, 2006–2026', dur: 9, run: span(2005, 2026, { secs: 10 }),
      text: 'The newest buildings.' },
    { title: 'Today', dur: 8, run: async () => { app.tourOrbit = null; unstagger(app); app.clock.animateTo(2026, 3); await view('default')(); },
      text: 'The campus today: about 400 acres in the middle of Atlanta. Drag Buzz onto it to stand there.' },
    { title: 'Your turn', dur: 0, run: async () => { app.tourOrbit = null; app.clock.pause(); },
      text: 'Drag the year, type one, press play, click any building, or drag Buzz onto the campus.' },
  ];
}

// Grant Field / Bobby Dodd Stadium, stand by stand (see STADIUM in data/history.js)
export function stadiumTour(app) {
  const g = app.terrain.field || { cx: 177, cz: 14 };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // a ring of views round the field
  const at = (az, d = 260, h = 120) => ({ pos: V(g.cx + Math.sin(az) * d, h, g.cz + Math.cos(az) * d), target: V(g.cx, 2, g.cz) });
  const step = (year, secs, cam) => async () => {
    if (app.state.mode !== 'orbit') app.setMode('orbit');
    app.ui.hideInfo(); app.tourOrbit = null;
    await app.flyTo(cam.pos, cam.target, 1600);
    app.tourOrbit = { rate: 0.03 };
    app.clock.animateTo(year, secs);
  };
  return [
    { title: 'Before the stands, 1912', dur: 6, run: async () => { app.tourOrbit = null; app.clock.pause(); app.clock.set(1912); const c = at(-2.2, 240, 110); await app.flyTo(c.pos, c.target, 1600); },
      text: 'A field on the slope east of the Hill, where the school had played since the 1890s.' },
    { title: 'The west stands, 1913', dur: 8, run: step(1913.2, 4, at(1.2, 230, 90)),
      text: 'John W. Grant pays for concrete stands on the west side; students help build them. The field is named for his son, Hugh Inman Grant.' },
    { title: 'East and south, 1924–1925', dur: 9, run: step(1925.2, 5, at(-0.6, 260, 110)),
      text: 'East stands finished in 1924, south stands in 1925: a horseshoe holding 30,000.' },
    { title: 'Steel north stands, 1958', dur: 8, run: step(1958.3, 5, at(-2.6, 270, 120)),
      text: 'Steel stands close the north end in 1958.' },
    { title: 'Upper decks, 1962 and 1967', dur: 9, run: step(1967.5, 6, at(1.9, 280, 140)),
      text: 'An upper deck on the east side in 1962, and on the west side in 1967 (some sources say 1968), with a press box.' },
    { title: 'The south end opens, 1985–1988', dur: 8, run: step(1988.5, 5, at(0.2, 260, 110)),
      text: 'The south stands come down in 1985; the Wardlaw Center is finished at the south end in 1988.' },
    { title: 'Knowles, the Heisman gym and the north end, 1992–1996', dur: 9, run: step(1996.6, 6, at(-2.8, 270, 125)),
      text: 'Knowles Dormitory (1897) is demolished in 1992 and the Bill Moore Student Success Center (1996) built on its site on the west side; the north stands are cleared in 1995 with the Heisman Gymnasium.' },
    { title: 'Two decks at the north end, 2003', dur: 9, run: step(2003.6, 5, at(-2.4, 250, 115)),
      text: 'The north end is rebuilt with two decks in 2003, and seats are added at the south end in front of the Wardlaw Center.' },
    { title: 'Bobby Dodd Stadium today', dur: 8, run: step(2026, 4, at(0.9, 230, 95)),
      text: 'The stadium as the 2018 lidar survey measured it: Hyundai Field at Bobby Dodd Stadium, the oldest stadium in the top division of college football.' },
    { title: 'From the stands', dur: 0, run: async () => {
      app.tourOrbit = null; app.clock.pause();
      // a seat in the west stands, about twenty rows up (on the rake the 2018 survey measured:
      // 50 m from the middle of the field, 10 m above it), looking across
      const y = app.terrain.heightAt(g.cx, g.cz);
      await app.flyTo(V(g.cx - 50, y + 10.8, g.cz + 4), V(g.cx + 10, y + 1, g.cz), 2200);
    }, text: 'The view from a seat in the west stands. Drag to look round; move the year to see the stands change round you.' },
  ];
}
