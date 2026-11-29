// The guided tours: the campus in order of its history, and Grant Field stand
// by stand. Each stop takes a span of years: the camera first flies to frame
// every campus building that went up in those years (close in when there is
// only one), then the clock runs through them while the camera turns slowly,
// so each building is seen going up, floor by floor.
import * as THREE from 'three';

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

// a sentence naming what went up (the biggest first), from the data itself
function named(recs, max = 5) {
  const seen = new Set(), out = [];
  for (const r of [...recs].sort((a, b) => b.area * (b.h || 1) - a.area * (a.h || 1))) {
    if (!r.name || r.name === 'Building' || seen.has(r.name)) continue;
    seen.add(r.name); out.push(`${r.name} (${r.yt || r.built})`);
    if (out.length >= max) break;
  }
  return out.join(', ');
}

export function gtTour(app, { view }) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // a span of years: frame what it added, then run the clock through it
  const span = (from, to, { test, az, secs = 8, minR, area, orbit = 0.035 } = {}) => async () => {
    if (app.state.mode !== 'orbit') app.setMode('orbit');
    app.ui.hideInfo();
    app.tourOrbit = null;
    app.clock.pause(); app.clock.set(from);
    const recs = area ? app.records.filter((r) => !r.partOf && !r.hidden && r.cx > area[0] && r.cx < area[1] && r.cz > area[2] && r.cz < area[3] && (r.built <= to)) : builtIn(app, from, to, test);
    const f = frameRecords(app, recs.length ? recs : app.records.filter((r) => r.campus && !r.partOf && r.built <= to), { az, minR });
    if (f) await app.flyTo(f.pos, f.target, 1800);
    app.tourOrbit = { rate: orbit };
    app.clock.animateTo(to, secs);
  };
  const g = app.terrain.field || { cx: 177, cz: 14 };
  const isTechwood = (r) => r.techwood;
  const tx = (from, to, lead, test) => {
    const r = builtIn(app, from, to, test);
    const n = named(r);
    return (lead ? lead + ' ' : '') + (n ? `New: ${n}.` : '');
  };

  return [
    { title: 'North Avenue, 1885', dur: 7,
      run: async () => { app.tourOrbit = null; app.clock.pause(); app.clock.set(1885); await app.flyTo(V(230, 140, 300), V(-10, 0, -20)); },
      text: '13 October 1885: Georgia charters a technical school on the edge of Atlanta, on land at the end of North Avenue.' },
    { title: 'The school opens, 1888', dur: 9, run: span(1885, 1888.9, { secs: 6, minR: 40 }),
      text: 'October 1888: the Academic Building (Tech Tower) and the Shop, with twin towers.' },
    { title: 'The Shop burns, 1892', dur: 7, run: span(1891.5, 1892.5, { secs: 4, area: [-110, 40, -70, 40] }),
      text: 'Fire takes the Shop and its spire; it is rebuilt the same year.' },
    { title: 'The Hill fills in, 1893–1912', dur: 13, run: span(1892.5, 1912, { secs: 10 }),
      text: tx(1892.5, 1912, 'Dormitories, the textile school and the Carnegie library round the Academic Building.') },
    { title: 'Grant Field, 1913–1925', dur: 12, run: span(1912, 1925, { secs: 9, area: [g.cx - 110, g.cx + 110, g.cz - 130, g.cz + 130] }),
      text: 'Students build the first stands in 1913; the east stands follow in 1924 and the south stands in 1925, when it holds 30,000.' },
    { title: 'Growing east, 1913–1939', dur: 13, run: span(1912, 1939, { secs: 10 }),
      text: tx(1912, 1939, 'The campus spreads over the hill east and north.') },
    { title: 'Techwood Homes, 1936', dur: 9, run: span(1935, 1936.5, { secs: 4, test: isTechwood }),
      text: 'The first public housing in America opens beside the campus (dedicated by President Roosevelt at Grant Field in 1935). The blocks here are schematic.' },
    { title: 'After the war, 1940–1955', dur: 13, run: span(1939, 1955, { secs: 10 }),
      text: tx(1939, 1955, 'Veterans pour in; women are admitted in 1952.') },
    { title: 'The modern campus, 1956–1972', dur: 14, run: span(1955, 1972, { secs: 11 }),
      text: tx(1955, 1972, 'The Coliseum’s dome, the Student Center, and West Campus beyond.') },
    { title: 'Research and the 1970s–80s, 1973–1990', dur: 13, run: span(1972, 1990, { secs: 10 }),
      text: tx(1972, 1990, '') || 'Research buildings and the residence halls of the 1970s and 80s.' },
    { title: 'The Olympic Village, 1991–1996', dur: 13, run: span(1990, 1996.9, { secs: 9 }),
      text: tx(1990, 1996.9, 'The athletes’ village of the 1996 Games.') },
    { title: 'Tech Green and Tech Square, 1997–2005', dur: 13, run: span(1996.9, 2005, { secs: 9 }),
      text: tx(1996.9, 2005, 'Hightower comes down for Tech Green; Technology Square opens across the Connector.') },
    { title: 'The 2000s to today, 2006–2026', dur: 13, run: span(2005, 2026, { secs: 10 }),
      text: tx(2005, 2026, '') || 'The newest buildings.' },
    { title: 'Today', dur: 8, run: async () => { app.tourOrbit = null; app.clock.animateTo(2026, 3); await view('default')(); },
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
      // a seat in the west stands, about ten metres above the field, looking across it
      const y = app.terrain.heightAt(g.cx, g.cz);
      await app.flyTo(V(g.cx - 58, y + 11, g.cz + 4), V(g.cx + 10, y + 1, g.cz), 2200);
    }, text: 'The view from a seat in the west stands. Drag to look round; move the year to see the stands change round you.' },
  ];
}
