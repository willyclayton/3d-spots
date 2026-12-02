// The building catalogue: every footprint in the map data with the years it
// stood, plus the lost buildings and Techwood Homes, ready to be drawn.
//
// A record: { id, name, num, campus, built, gone, approx, polys (rings of
// [x, z]), minH, h (above the base), levels, storey, look, roof, base
// (ground level), cx, cz, area, note, arch, src }.
//
// topo (data/topo.json, from tools/gen_topo.py) is what the USGS topographic
// maps of 1954–1983 show: which of today's buildings each edition draws
// (`seen`) and the outlines of buildings since demolished (`lost`).
import { BY_NUM, BY_NAME, LOST, LOST72, TECHWOOD } from './data/history.js';
import { PLAN, PLAN_SRC } from './data/gtplan.js';
import { TOWERS } from './data/towers.js';
import { TECHWOOD_PLAN, TECHWOOD_GRID } from './data/techwood.js';
import { CLARK_HOWELL_PLAN } from './data/clarkhowell.js';

const BY_ID = {
  // the "pencil building": the occupied shaft ends in a flat roof; landmarks.js adds the gilded
  // lattice pyramid and the 27 m gold-leaf obelisk above it (312 m in all). The roof height is
  // estimated from the total less the crown, as the article gives no figure for it.
  w39449840: { y: 1992, h: 239, lv: 55, roof: 'flat', look: 'granite', crown: 'pencil', nm: 'Bank of America Plaza',
    note: 'Called the pencil building: 312 m to the tip of its spire, the tallest building in Georgia. Completed in 1992 as NationsBank Plaza in only 14 months, to designs by Kevin Roche John Dinkeloo and Associates: a dark tower set at 45 degrees to the street grid, its occupied floors ending in a flat roof under an open lattice pyramid of steel and a 27 m obelisk covered in gold leaf, lit orange at night.',
    src: 'Bank of America Plaza (Atlanta), Wikipedia' },
  // drawn as stands by landmarks.js (BALLPARKS): the outline is the grandstand of 2002
  r3156682: { y: 2002, h: 11, look: 'concrete', nm: 'Russ Chandler Stadium', hide: true, note: 'Georgia Tech’s baseball stadium, on Rose Bowl Field (1930). Rebuilt in brick in 2002 (the aluminium grandstand of 1985 before it); renovated with Champions Hall in 2020 and renamed Mac Nease Baseball Park at Russ Chandler Stadium.', src: 'Russ Chandler Stadium, Wikipedia' },
  r4578450: { y: 1939, lv: 2, look: 'brick', nm: 'Hinman Research Building', note: 'Built in 1939, paid for in part by the Works Progress Administration; designed by Paul M. Heffernan; enlarged in 1951.', src: 'Living New Deal; GT Campus Historic Preservation Plan, 2009' },
  r4578449: { y: 1955, lv: 2, look: 'buff', nm: 'Rich Computer Center', note: 'The Rich Electronic Computer Center, dedicated in 1955 as a wing of the Hinman building; the first of its kind in the South.', src: 'Georgia Tech Archives; GTRI history' },
};
export const FOREVER = 99999;
// buildings with no confirmed year appear from today
export const TODAY = 2026;
// Home Park, north of Tenth Street between Hemphill Avenue and Atlantic Drive
const HOME_PARK = { x0: -1060, x1: -265, z0: -1360, z1: -990 };
const inRect = (R, x, z) => x > R.x0 && x < R.x1 && z > R.z0 && z < R.z1;

export function ringArea(r) { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return a / 2; }
export function inRing(r, x, z) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i], [xj, zj] = r[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
export function inPolys(polys, x, z) {
  for (const p of polys) if (inRing(p[0], x, z) && !p.slice(1).some((h) => inRing(h, x, z))) return true;
  return false;
}
function centroid(r) {
  let x = 0, z = 0, A = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const f = r[j][0] * r[i][1] - r[i][0] * r[j][1];
    x += (r[j][0] + r[i][0]) * f; z += (r[j][1] + r[i][1]) * f; A += f;
  }
  if (Math.abs(A) < 1e-6) return [r[0][0], r[0][1]];
  return [x / (3 * A), z / (3 * A)];
}
const rectRing = (cx, cz, w, d, rotDeg) => {
  const a = (rotDeg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([u, v]) => [cx + u * c + v * s, cz - u * s + v * c]);
};
const circleRing = (cx, cz, r, n = 40) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i / n) * Math.PI * 2), cz + r * Math.sin((i / n) * Math.PI * 2)]);

// facade style when the history table gives none
function guessLook(b, year, campus) {
  const t = b.type || 'yes', lv = b.levels ?? 0;
  if (/parking|garage|carport/.test(t)) return 'deck';
  if (/house|detached|semidetached|bungalow|cabin|terrace/.test(t)) return 'house';
  if (/shed|industrial|warehouse|service|hut|roof|kiosk|transportation|train_station|guardhouse|storage/.test(t)) return 'shed';
  if (!campus && lv && lv <= 2 && b.area < 260 && /residential|yes|apartments/.test(t)) return 'house';
  if (lv >= 10 || (b.h ?? 0) > 38) return 'glass';
  if (year < 1920) return 'oldbrick';
  if (year < 1950) return 'brick';
  if (year < 1978) return campus ? 'buff' : 'concrete';
  if (year < 2000) return 'brick';
  return lv >= 6 ? 'glass' : 'modern';
}

const STOREY = { oldbrick: 4.3, brick: 3.8, buff: 3.8, concrete: 4.0, modern: 4.0, glass: 4.0, brickglass: 4.0, house: 3.1, deck: 3.0, shed: 4.5, granite: 4.35 };

// more: { survey (data/atlsurvey.json: the City of Atlanta's survey of historic buildings,
// id -> [year, name, address]), aerial (data/aerial.json: the first of Fulton County's aerial
// photographs, 2000-2022, that shows each building) }
export function buildCatalog(osm, terrain, topo = null, more = {}) {
  const S = osm.scale;
  const survey = more.survey || {};
  const aerial = { ...(more.aerial?.seen || {}) };
  const traced = more.aerial?.extra || [];
  for (const e of traced) aerial[e.id] = e.seen;
  // the 2018 lidar survey: each building's measured roof heights, roof levels and pitched roofs
  const LID = more.lidar?.b || {};
  const LID_YEAR = more.lidar?.year || 2018;
  // roof colours on the county's 2022 aerial photograph
  const ROOFC = more.roofs?.c || {};
  // years from Wikipedia articles about the buildings (completed or opened)
  const WIKI = more.wiki || {};
  const hex = (h) => [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
  const mapSeen = topo?.seen || {};
  const mapLost = topo?.lost || [];
  // the Sanborn fire-insurance maps of 1899 and 1911 (tools/gen_sanborn.py): buildings of today
  // they draw (standing by then) and the buildings since demolished
  const SB = more.sanborn || {}, SBSEEN = SB.seen || {};
  const EDS = topo?.editions || [];
  const conv = (polys) => polys.map((p) => p.map((r) => r.map(([x, z]) => [x / S, z / S])));
  const out = [];

  // parts belong to the building whose outline holds their centre
  // the inventory (tools/gen_inventory.py): outlines with no building under them dropped,
  // official names, and buildings the 2018 lidar shows standing
  const INV = more.inventory || {};
  const DROP = new Set(INV.drop || []), LIDAR18 = new Set(INV.lidar2018 || []), OFFICIAL = INV.names || {};
  const blds = osm.buildings.filter((b) => !DROP.has(b.id)).map((b) => ({ ...b, polys: conv(b.polys) }));
  for (const b of blds) {
    const o = b.polys[0][0];
    b.area = b.polys.reduce((s, p) => s + Math.abs(ringArea(p[0])), 0);
    [b.cx, b.cz] = centroid(o);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of o) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    b.bb = [x0, x1, z0, z1];
    b.partsOf = [];
  }
  const loose = [];
  for (const p of osm.parts) {
    const polys = conv(p.polys);
    const [cx, cz] = centroid(polys[0][0]);
    const host = blds.filter((b) => cx > b.bb[0] && cx < b.bb[1] && cz > b.bb[2] && cz < b.bb[3] && inPolys(b.polys, cx, cz))
      .sort((a, c) => a.area - c.area)[0];
    const q = { ...p, polys, cx, cz, area: Math.abs(ringArea(polys[0][0])) };
    if (host) host.partsOf.push(q); else loose.push(q);
  }

  const histOf0 = (b) => {
    if (BY_ID[b.id]) return BY_ID[b.id];
    // a tower a source describes: its source dates it only when it gives the year
    if (TOWERS[b.id]) { const T = TOWERS[b.id]; return { ...T, src: T.y ? T.src : undefined, about: T.src }; }
    if (b.name && BY_NAME[b.name]) return BY_NAME[b.name];
    if (b.num && BY_NUM[b.num]) return BY_NUM[b.num];
    return null;
  };
  // the campus preservation plan's completion date and architect, by building number, over
  // the history table's (it is Georgia Tech's own record of its buildings)
  // the Georgia Tech Fact Books (tools/gen_factbook.py): the year of a building that has none from
  // the history table or the plan, by its number (the Office of Capital Planning's own list)
  const FB = more.factbook?.b || {};
  const FBE = more.factbook?.editions || [];
  const FB_SRC = `Georgia Tech Fact Books${FBE.length ? ` (${FBE[0]}–${FBE[FBE.length - 1]})` : ''}: the Institute’s list of its buildings`;
  const fbOf = (num) => FB[(String(num).split(/[;,]/)[0].trim().replace(/^0+(?=.)/, '')).toUpperCase()];
  const histOf = (b) => {
    const H = histOf0(b), P = b.num && !BY_ID[b.id] ? PLAN[b.num] : null;
    if (!P) {
      const F = b.num && !H?.y && !BY_ID[b.id] ? fbOf(b.num) : null;
      return F ? { ...(H || {}), y: F[0], yt: '', src: FB_SRC } : H;
    }
    return { ...(H || {}), y: P.y, yt: '', src: PLAN_SRC, arch: H?.arch || P.arch, nm: H?.nm || P.nm };
  };

  // the ground along the walls (every 3 m): a building on a slope stands at the top of it,
  // buried at most 0.6 m, and its walls go down to the lowest ground, where the lower floors
  // come out of the hill (as campus buildings on Atlanta's slopes do), never sunk into it
  // (a building gone before a platform was cut stood on the hillside as it was)
  const groundOf = (polys, year = Infinity) => {
    let lo = Infinity, hi = -Infinity;
    for (const p of polys) {
      const r = p[0];
      for (let i = 0; i < r.length; i++) {
        const [ax, az] = r[i], [bx, bz] = r[(i + 1) % r.length];
        const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 3));
        for (let k = 0; k < n; k++) {
          const h = terrain.heightAt(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, false, year);
          lo = Math.min(lo, h); hi = Math.max(hi, h);
        }
      }
    }
    return { base: Math.max(lo, hi - 0.6), low: lo };
  };

  const push = (b, H, polys, extra = {}) => {
    const campus = !!(b.num || H?.campus || extra.campus);
    // a year only from a source: the history table or the map data; otherwise undated
    const WK = !H?.y && !b.year ? WIKI[b.id] : null;
    const SV = !H?.y && !b.year && !WK ? survey[b.id] : null;
    const year = H?.y ?? b.year ?? WK?.[0] ?? SV?.[0] ?? null;
    const undated = year === null;
    // no recorded date: shown from the first map that draws it, the USGS maps of 1954–1983 or
    // OpenStreetMap (it stood by then), else only today
    let seenBy = undated && b.seen && b.seen < TODAY ? b.seen : null;
    // how we know: OpenStreetMap ('osm'; 'gt' for Georgia Tech's own building data, imported in
    // 2009), a record that it stood by a year ('record', H.by), the USGS maps ('usgs')
    let seenHow = seenBy ? (b.num && seenBy === 2009 ? 'gt' : 'osm') : '';
    if (undated && H?.by && (!seenBy || H.by < seenBy)) { seenBy = H.by; seenHow = 'record'; }
    const AY = undated ? aerial[b.id] : null;       // [first photograph showing it, the one before it]
    if (AY && (!seenBy || AY[0] < seenBy)) { seenBy = AY[0]; seenHow = 'aerial'; }
    const sbBy = undated ? SBSEEN[b.id] : null;     // on a Sanborn map (1899, 1911)
    if (sbBy && (!seenBy || sbBy < seenBy)) { seenBy = sbBy; seenHow = 'sanborn'; }
    const ms = undated ? mapSeen[b.id] : null;      // [first edition showing it, last edition clearly without it]
    const mapBy = ms && (!seenBy || ms[0] < seenBy) ? ms[0] : null;
    if (mapBy) { seenBy = mapBy; seenHow = 'usgs'; }
    if (undated && LIDAR18.has(b.id) && (!seenBy || seenBy > 2018)) { seenBy = 2018; seenHow = 'lidar'; }
    const built = undated ? (seenBy || TODAY) : year;
    const approx = false;
    const look = H?.look || guessLook(b, undated ? (mapBy ? mapBy - 10 : campus ? 1990 : 2000) : built, campus);
    // Georgia Tech's newer buildings are red brick with large windows, not glass boxes
    const look2 = campus && look === 'brick' && !undated && built >= 1985 ? 'brickglass' : look;
    // b.hl: the top of the roof measured by USGS lidar, where OSM gives no height or levels
    const lv = H?.lv ?? b.levels ?? (b.h ? Math.max(1, Math.round(b.h / 3.5)) : b.hl ? Math.max(1, Math.round((b.hl - (look === 'house' ? 2.5 : 0.8)) / (STOREY[look] || 3.6))) : campus ? 3 : look === 'house' ? 2 : 2);
    const storey = H?.storey ?? (STOREY[look] || 3.6);
    const roofTag = b.roof;
    let roof = H?.roof || (roofTag && /gabled|hipped|pyramidal|half-hipped|gambrel|mansard/.test(roofTag) ? (roofTag === 'gabled' ? 'gable' : 'hip') : null);
    if (!roof && look === 'house') roof = (b.cx * 7 + b.cz * 13) % 2 > 1 ? 'gable' : 'hip';
    const pitchedRoof = roof && roof !== 'flat';
    const h = H?.h ?? b.h ?? (b.hl && !H?.lv ? Math.max(2.8, b.hl - (pitchedRoof ? (look === 'house' ? 2.5 : 3.2) : 0.8)) : lv * storey + (look === 'deck' ? 0.8 : 1.2));
    // Home Park's houses: the neighbourhood was built up from 1901 for Atlantic Steel's workers
    // (houses of the 1910s–20s); single houses there have no recorded dates of their own
    let nbhd = '';
    if (!campus && undated && look === 'house' && inRect(HOME_PARK, b.cx, b.cz)) { nbhd = 'homepark'; }
    out.push({
      id: b.id, name: H?.nm || b.short || b.name || SV?.[1] || OFFICIAL[b.id] || '', fullName: b.name || SV?.[1] || OFFICIAL[b.id] || '', address: SV?.[2] || '', num: b.num || '', campus,
      built: nbhd ? 1925 : built, gone: H?.g ?? FOREVER, approx, undated, seenBy: nbhd ? 1925 : seenBy, nbhd, yt: H?.yt || '',
      mapBy: nbhd ? null : mapBy, mapAfter: mapBy && !nbhd ? ms[1] : 0, seenHow: nbhd ? '' : seenHow,
      airAfter: seenHow === 'aerial' ? AY[1] : 0,
      src: (seenHow === 'sanborn' && !H?.y ? `Sanborn fire-insurance map of ${seenBy} (Library of Congress)` : mapBy && !H?.y ? 'USGS topographic maps' : H?.src) || (H?.y && WIKI[b.id]?.[0] === H.y ? `Wikipedia: ${WIKI[b.id][1]}` : '')
        || (H?.y && campus ? 'Georgia Tech’s histories (the National Register nomination of 1978, the preservation plans, the Archives, Georgia Tech News)' : '') || (WK ? `Wikipedia: ${WK[1]}` : SV ? 'City of Atlanta survey of historic buildings (2005–2006)' : b.year && !H?.y ? 'OpenStreetMap (start date)' : nbhd ? '' : seenHow === 'aerial' ? 'Fulton County aerial photographs' : seenHow === 'lidar' ? 'USGS lidar survey (2018)' : seenHow === 'gt' ? 'Georgia Tech’s building data (in OpenStreetMap, 2009)' : seenBy ? 'first mapped in OpenStreetMap' : ''), polys, minH: b.minH ?? (b.minLevel ? b.minLevel * storey : 0), h,
      levels: lv, storey, look: look2, roof: roof || 'flat', note: H?.note || '', arch: H?.arch || '', from: 'osm', type: b.type, crown: H?.crown || '',
      cx: b.cx, cz: b.cz, area: b.area, base: 0, ...extra,
      // measured by lidar, unless the history table gives this building's height or shape itself
      lid: LID[b.id] && !H?.h && !H?.roof ? LID[b.id] : null,
      roofC: ROOFC[b.id] && !H?.crown ? hex(ROOFC[b.id]) : null,
      pyr: H?.pyr || null, wallC: H?.wall ? hex(H.wall) : null, glassC: H?.glass ? hex(H.glass) : null, domeC: H?.domeC ? hex(H.domeC) : null, about: H?.about || '',
    });
    return out[out.length - 1];
  };

  for (const b of blds) {
    // the stadium's stands are drawn by landmarks.js, stand by stand
    if (b.type === 'grandstand' && b.cx > 60 && b.cx < 280 && b.cz > -140 && b.cz < 140) continue;
    const H = histOf(b);
    // where lidar measured the building, its measured roofs are drawn rather than the parts
    // mapped by hand (often storeys only, or one height for a whole tower), unless a source
    // keeps the parts (a dome lidar cannot trace)
    // (the same test as for `lid` below: a building whose height or roof the table gives keeps its parts)
    if (b.partsOf.length && LID[b.id] && !H?.h && !H?.roof && !H?.parts) b.partsOf = [];
    if (b.partsOf.length) {
      // draw the parts, with the building's dates; the outline is hidden by them
      const rec = push(b, H, b.polys, { hidden: true });
      // its parts give its shape: no lidar roofs on top of them
      rec.lid = null;
      for (const p of b.partsOf) {
        if (p.part === 'dome') { rec.domePart = { cx: p.cx, cz: p.cz, r: Math.sqrt(p.area / Math.PI) }; continue; }
        const lv = p.levels ?? (p.h ? Math.round(p.h / 3.6) : rec.levels);
        const ph = p.h ?? (p.levels !== undefined ? Math.max(0.6, p.levels * rec.storey + (p.levels ? 1 : 0)) : rec.h);
        const isTower = p.part === 'tower';
        out.push({ ...rec, id: p.id, partOf: rec.id, hidden: false, lid: null, polys: p.polys, h: isTower && rec.num === '35' ? 34 : ph, minH: p.minH ?? (p.minLevel ? p.minLevel * rec.storey : 0),
          levels: isTower && rec.num === '35' ? 7 : lv, roof: isTower ? 'pyramid' : (p.roof === 'gabled' ? 'gable' : p.roof === 'dome' ? 'dome' : p.roof && /hipped|pyramidal/.test(p.roof) ? 'hip' : 'flat'),
          cx: p.cx, cz: p.cz, area: p.area, tower: isTower && rec.num === '35' });
      }
      // parts that leave the outline mostly bare: draw the outline too
      const cover = b.partsOf.filter((p) => p.part !== 'dome').reduce((s, p) => s + p.area, 0);
      if (cover < b.area * 0.6) rec.hidden = false;
    } else push(b, H, b.polys, H?.hide ? { hidden: true } : {});
  }
  for (const p of loose) {
    if (p.part === 'roof' || p.part === 'stairs') continue;
    push({ ...p, type: p.type || 'yes' }, null, p.polys);
  }
  // buildings OpenStreetMap lacks: outlines Microsoft's model traced from aerial imagery (via
  // Overture Maps) that stand plainly on Fulton County's photographs
  for (const e of traced) {
    if (DROP.has(e.id)) continue;            // (the inventory: no building under it in the 2018 lidar)
    const ring = e.ring.map(([x, z]) => [x, z]);
    const [cx, cz] = centroid(ring);
    push({ id: e.id, type: 'yes', h: e.h && e.h > 2.5 ? e.h : undefined, cx, cz, area: Math.abs(ringArea(ring)) },
      { note: 'Not in OpenStreetMap: its outline was traced from aerial imagery by Microsoft’s building model (published by Overture Maps), and it stands on Fulton County’s aerial photographs.' }, [[ring]]);
  }

  // buildings demolished since about 2000: outlines Microsoft's model traced that stand on the
  // county's photographs for a run of years and then no longer
  for (const g of more.aerial?.gone || []) {
    const ring = g.ring.map(([x, z]) => [x, z]);
    const [cx, cz] = centroid(ring);
    const lv = g.h && g.h > 2.5 ? Math.max(1, Math.round(g.h / 3.8)) : 2;
    out.push({
      id: 'air-' + g.id, name: 'Building', fullName: '', num: '', campus: false, built: g.first, gone: g.goneBy, approx: false, undated: true,
      seenBy: g.first, seenHow: 'aerial', airAfter: g.before || 0, goneText: `between ${g.last} and ${g.goneBy} (aerial photographs)`, yt: '',
      src: 'Fulton County aerial photographs', polys: [[ring]], minH: 0, h: g.h && g.h > 2.5 ? g.h : lv * 3.8 + 1.2, levels: lv, storey: 3.8,
      look: 'brick', roof: 'flat', note: `A building on Fulton County’s aerial photographs from ${g.first} to ${g.last}, gone by ${g.goneBy}; its outline was traced from aerial imagery by Microsoft’s building model (published by Overture Maps). Its name and the years it was built and pulled down are not recorded here.`,
      arch: '', from: 'aerial', lost: true, maplost: true, cx, cz, area: Math.abs(ringArea(ring)), base: 0,
    });
  }

  // the lost buildings: the outline from the USGS maps where they show it
  const usedMap = new Set();
  for (const L of LOST) {
    let ring;
    const M = L.map && mapLost.find((m) => m.kind === L.map);
    const F = !M && L.fp && out.find((r) => r.id === L.fp);
    if (F) {
      ring = F.polys[0][0].map(([x, z]) => [x, z]);
      L.at = centroid(ring);
    } else if (M) {
      ring = M.ring.map(([x, z]) => [x, z]);
      usedMap.add(M.id);
      L.at = centroid(ring);
    } else if (L.round) {
      // the dome it was rebuilt round, if the map has it (the nearest dome, not any dome)
      const m = out.find((r) => r.domePart && Math.hypot(r.domePart.cx - L.at[0], r.domePart.cz - L.at[1]) < 150);
      const [cx, cz] = m ? [m.domePart.cx, m.domePart.cz] : L.at;
      ring = circleRing(cx, cz, L.round, 48);
      L.at = [cx, cz];
    } else ring = rectRing(L.at[0], L.at[1], L.w, L.d, L.rot || 0);
    const look = L.look;
    const storey = STOREY[look] || 3.8;
    const lv = L.lv ?? Math.max(1, Math.round((L.h || 8) / storey));
    out.push({
      id: 'lost-' + L.id, name: L.nm, fullName: L.nm, num: '', campus: true, built: L.y, gone: L.g, goneText: L.gt || '', approx: false, yt: L.yt || '', polys: [[ring]], minH: 0,
      h: L.h ?? lv * storey + 1.2, levels: lv, storey, look, roof: M && M.ring.length > 4 ? 'flat' : L.roof || 'flat', note: L.note + (M ? ' (Its outline is from the USGS topographic maps.)' : ''), arch: '', from: 'lost', lost: true,
      cx: L.at[0], cz: L.at[1], area: Math.abs(ringArea(ring)), base: 0, spire: !!L.spire, reactor: !!L.reactor, dome: !!L.dome,
    });
  }

  // houses on the campus map of 1972 that stand no longer (LOST72): shown from 1972, when they
  // stood, until the year they were gone by
  for (const L of LOST72) {
    const ring = L.ring.map(([x, z]) => [x, z]);
    if (ringArea(ring) < 0) ring.reverse();      // wound as OpenStreetMap's outlines (the eaves go outward)
    const [cx, cz] = centroid(ring);
    out.push({
      id: 'map72-' + L.id, name: 'House', fullName: '', num: '', campus: false, built: 1972, gone: L.g, approx: false, undated: true,
      seenBy: 1972, seenHow: 'record', goneText: L.gt, yt: '',
      src: 'Georgia Tech campus map of 1972 (Georgia Tech Archives, Campus Map Collection VAC355); Fulton County aerial photograph of 2000',
      // (a courtyard is a hole in the outline, wound the other way)
      polys: [L.hole ? [ring, ringArea(L.hole) > 0 ? L.hole.slice().reverse() : L.hole] : [ring]], minH: 0,
      h: 2 * STOREY.house + 1.2, levels: 2, storey: STOREY.house, look: 'house', roof: L.roof || 'hip', note: L.note,
      arch: '', from: 'map72', lost: true, maplost: true, cx, cz, area: Math.abs(ringArea(ring)), base: 0,
    });
  }

  // buildings the USGS maps draw that stand no longer, their names not recorded here: shown from
  // the first map that draws them until the first that leaves them off, or until a later
  // building rose on their ground; the revised maps (1968–1983) did not always take demolished
  // buildings off, so one still on the 1983 map is shown until then
  const campusRecs = out.filter((r) => r.campus && !r.lost);
  for (const M of mapLost) {
    if (usedMap.has(M.id) || (M.kind && M.kind !== 'church')) continue;
    const eds = M.editions, last = eds[eds.length - 1], sbFirst = SBSEEN['map-' + M.id], first = sbFirst && sbFirst < eds[0] ? sbFirst : eds[0];
    const next = EDS[EDS.indexOf(last) + 1];
    // gone: by the next map that leaves it off; else before the building that rose on its
    // ground; else (still on the last map) after the last map
    const offMap = M.goneBy || next || 0;
    const cleared = M.cleared ? M.cleared[2] - 1 : 0;
    const gone = offMap && cleared ? Math.min(offMap, cleared) : offMap || cleared || last + 1;
    if (gone <= first) continue;
    const goneText = offMap && (!cleared || offMap <= cleared) ? `by ${offMap} (not on that map)` : cleared ? `before ${M.cleared[2]}` : `not recorded (on the maps until ${last})`;
    const ring = M.ring.map(([x, z]) => [x, z]);
    const [cx, cz] = centroid(ring);
    const church = M.kind === 'church';
    const campus = !church && campusRecs.some((r) => Math.abs(r.cx - cx) < 160 && Math.abs(r.cz - cz) < 160);
    const list = eds.length > 2 ? `maps of ${eds[0]}–${last}` : eds.length === 2 ? `maps of ${eds.join(' and ')}` : `map of ${eds[0]}`;
    const note = (church ? `A church (marked with a cross on the USGS topographic ${list}).` : `A building on the USGS topographic ${list}, gone today.`)
      + (M.cleared ? ` ${M.cleared[1] || 'A later building'} (${M.cleared[2]}) stands on its ground.` : '')
      + ` Its name, height and the years it was built and pulled down are not recorded here: it appears from the first map that draws it, in the outline the map gives`
      + (!offMap && !cleared ? ', until the last; the revised maps did not always take demolished buildings off, so it may have gone sooner.' : '.')
      + (sbFirst && sbFirst < eds[0] ? ` It is also on the Sanborn fire-insurance map of ${sbFirst}, and appears from then.` : '');
    out.push({
      id: 'map-' + M.id, name: church ? 'Church' : 'Building', fullName: '', num: '', campus, built: first, gone, approx: false, undated: true,
      seenBy: first, mapBy: first, mapAfter: sbFirst && sbFirst < eds[0] ? 0 : M.before || 0, goneText, yt: '', src: sbFirst && sbFirst < eds[0] ? `Sanborn fire-insurance map of ${sbFirst}; USGS topographic maps` : 'USGS topographic maps', polys: [[ring]], minH: 0,
      h: church ? 12 : 2 * 3.8 + 1.2, levels: church ? 1 : 2, storey: church ? 9 : 3.8, look: church ? 'oldbrick' : 'brick',
      roof: church && ring.length === 4 ? 'gable' : 'flat', note, arch: '', from: 'map', lost: true, maplost: true,
      cx, cz, area: Math.abs(ringArea(ring)), base: 0,
    });
  }

  // Buildings on the Sanborn fire-insurance maps of 1899 and 1911 since demolished: the frame
  // houses round the campus, the campus's own early buildings. Shown from the first map that
  // draws them until the first evidence they were gone (a building recorded on their ground, a
  // housing project's cleared site, a map without them); without any, until the last evidence
  // they stood (a later map that draws them, or the 1954 USGS map's tint over their blocks)
  {
    const MAT = { frame: 'frame', brick: 'brick', fireproof: 'fireproof (concrete or steel)', stone: 'stone' };
    for (const L of SB.lost || []) {
      const ring = L.ring.map(([x, z]) => [x, z]);
      if (ringArea(ring) < 0) ring.reverse();      // wound as OpenStreetMap's outlines (the eaves go outward)
      const [cx, cz] = centroid(ring);
      const area = Math.abs(ringArea(ring));
      const first = L.eds[0], lastMap = L.eds[L.eds.length - 1];
      const lastSeen = Math.max(lastMap, ...(L.usgs || []), ...(L.tint || []));
      // (with no recorded end: whole through the last year of evidence; the renderer takes a
      // building down in the months before its end)
      const gone = L.gone || lastSeen + 1.4;
      if (gone <= first) continue;
      const named = L.goneWhy && !/^(not on|its site)/.test(L.goneWhy);
      const successor = named ? (/^[wr]\d+$|^map-|^air-/.test(L.goneWhy) ? 'a later building' : L.goneWhy) : '';
      const goneText = !L.gone ? `not recorded (last seen ${lastSeen > lastMap ? `on the USGS map of ${lastSeen}` : `on the Sanborn map of ${lastMap}`})`
        : named ? `before ${L.gone} (${successor} stands on its ground)` : /^its site/.test(L.goneWhy) ? `by ${L.gone}: ${L.goneWhy}` : `by ${L.gone} (${L.goneWhy})`;
      const house = L.mat === 'frame' && area < 260;
      const lv = L.mat === 'frame' ? (area < 125 ? 1 : 2) : area < 120 ? 1 : 2;
      const eds = L.eds.length > 1 ? `maps of ${L.eds.join(' and ')}` : `map of ${first}`;
      // Georgia Tech's own: on the campus block between Cherry and Fowler Streets, North Avenue and
      // Third Street (the houses round it were the neighbours')
      const campus = cx > -62 && cx < 95 && cz > -140 && cz < 143 && area >= 40;   // (not the privies and sheds)
      const note = `A ${MAT[L.mat]} building on the Sanborn fire-insurance ${eds} (Library of Congress), drawn in the outline the map gives.`
        + (L.usgs?.length ? ` The USGS topographic map of ${L.usgs[L.usgs.length - 1]} still draws a building in its place.` : '')
        + (L.tint?.length && !L.usgs?.length ? ` The USGS map of 1954 still shows its blocks built up (it does not draw single houses there).` : '')
        + ` Its name, use and the years it was built and pulled down are not recorded here: it appears from ${first}`
        + (!L.gone ? `, and is shown until ${lastSeen}, the last evidence that it stood; it may have gone sooner.`
          : named ? `, until ${successor} rose on its ground; it may have gone sooner.` : '.');
      out.push({
        id: L.id, name: campus ? 'Georgia Tech building' : house ? 'House' : 'Building', fullName: '', num: '', campus, built: first, gone, approx: false, undated: true,
        seenBy: first, seenHow: 'sanborn', mapBy: null, mapAfter: 0, goneText, yt: '', src: `Sanborn fire-insurance ${eds} (Library of Congress)`,
        polys: [[ring]], minH: 0, h: lv * (house ? 3.1 : 3.8) + (house ? 0.4 : 1.2), levels: lv, storey: house ? 3.1 : 3.8,
        look: house ? 'house' : 'oldbrick', roof: house || (L.mat === 'frame' && area < 400) ? ((cx * 7 + cz * 13) % 2 > 1 ? 'gable' : 'hip') : 'flat',
        note, arch: '', from: 'sanborn', lost: true, maplost: true, sanborn: true, cx, cz, area, base: 0,
        // frame houses: painted clapboard (white, cream, grey, buff), not the house style's brick
        wallC: L.mat === 'frame' ? hex(['e6e1d4', 'efe6cf', 'cfcbc2', 'dccfa8', 'e9e4da'][Math.abs(Math.round(cx * 3 + cz * 7)) % 5]) : null,
      });
    }
  }

  // Techwood Homes, from the architects' site plan of 1934 (tools/gen_techwood.py):
  // three-storey apartment blocks, two-storey row houses, the Georgia Tech
  // dormitory, the store and the garages, stepped round their courts
  {
    const T = TECHWOOD;
    const KIND = {
      apts: { levels: 3, storey: 2.75, look: 'brick30s', what: 'A three-storey apartment building' },
      dorm: { levels: 3, storey: 2.75, look: 'brick30s', what: 'The Georgia Tech dormitory of Techwood Homes (159 rooms on the plan’s schedule), run by the housing authority for the Institute' },
      rows: { levels: 2, storey: 2.75, look: 'brick30s', what: 'Two-storey row houses (the plan’s Type B, of five and six rooms)' },
      store: { levels: 1, storey: 4.2, look: 'brickglass', what: 'The store and administration building: six shops and eight offices on the plan, with the office and clinic' },
      garage: { levels: 1, storey: 2.7, look: 'brick30s', what: 'A row of garages (189 of the homes had one)' },
    };
    // the first blocks cleared, after the HABS survey of 1993, for the Olympic Village
    const north = new Set([111, 101, 102]);
    TECHWOOD_PLAN.forEach((b, k) => {
      const K = KIND[b.kind];
      let ring = b.ring.map(([x, z]) => [x, z]);
      if (ringArea(ring) > 0) ring.reverse();
      const [cx, cz] = centroid(ring);
      const h = K.levels * K.storey + (b.kind === 'garage' ? 0.3 : 0.6);
      const name = b.habs && b.kind !== 'garage' ? `Techwood Homes, ${b.habs}` : 'Techwood Homes';
      const n = north.has(b.group);
      out.push({
        id: 'techwood-' + k, name, fullName: name, num: '', campus: false, built: T.y, gone: n ? T.gNorth : T.g, approx: false, yt: '1935–1936',
        goneText: n ? 'after the survey of 1993 (HABS), for the Olympic Village' : 'in 1996, before the Olympics',
        polys: [[ring]], minH: 0, h, levels: K.levels, storey: K.storey, look: K.look, roof: 'flat', from: 'techwood', techwood: true, period: true, habs: b.habs,
        plant: b.stacks.map(([x, z]) => ({ x, z, w: 0.9, d: 0.6, a: TECHWOOD_GRID, top: h + 1.0, look: 'chimney' })),
        src: 'Burge and Stevens, site plan of Techwood Homes, November 1934 (HABS GA-2257, Library of Congress)',
        note: `${K.what}${b.addr ? ', at ' + b.addr : ''}, group ${b.group} of Techwood Homes, the first federally funded public housing in the United States: dedicated by President Franklin Roosevelt at Grant Field on 29 November 1935 and finished on 15 August 1936, for white families only until 1968. Drawn from the architects’ site plan of November 1934, recorded by the Historic American Buildings Survey (GA-2257) before demolition; the blocks as built may differ in detail. Centennial Place stands on the site.`,
        cx, cz, area: Math.abs(ringArea(ring)), base: 0,
      });
    });
  }

  // Clark Howell Homes (1941), west of Techwood across Lovejoy Street: long
  // two-storey rows under gabled roofs, from the architects' site plan of 1939
  // (tools/gen_clarkhowell.py)
  CLARK_HOWELL_PLAN.forEach((q, k) => {
    const ring = q.map(([x, z]) => [x, z]);
    if (ringArea(ring) > 0) ring.reverse();
    const [cx, cz] = centroid(ring);
    out.push({
      id: 'clarkhowell-' + k, name: 'Clark Howell Homes', fullName: 'Clark Howell Homes', num: '', campus: false, built: 1941, gone: 1996, approx: false, yt: '1940–1941',
      goneText: 'for Centennial Place in the 1990s (the year is not recorded here)',
      polys: [[ring]], minH: 0, h: 2 * 2.8 + 0.3, levels: 2, storey: 2.8, look: 'brick30s', roof: 'gable', rise: 2.3, from: 'clarkhowell', clarkhowell: true, period: true,
      // light brick under clay-tile roofs (HABS photograph GA-2309-3)
      wallC: hex('b08a70'), roofC: hex('93583f'),
      src: 'Hentz, Adler and Shutze, site plan of Clark Howell Homes, May 1939 (HABS GA-2309, Library of Congress)',
      note: 'A row of homes in Clark Howell Homes, public housing of 630 units beside Techwood Homes, in a less institutional style (architect A. Ten Eyck Brown): opened to the public about July 1940 (HABS photograph) and built in 1941 (Wikipedia); for white families only until 1968. Drawn from the architects’ site plan of May 1939, recorded by the Historic American Buildings Survey (GA-2309); the rows as built may differ in detail. Centennial Place stands on the site.',
      cx, cz, area: Math.abs(ringArea(ring)), base: 0,
    });
  });

  // The neighbourhood west of Hemphill Avenue: homes, churches and schools between Tenth Street,
  // Hemphill, North Avenue and Marietta Street, cleared by Georgia Tech's urban renewal projects
  // (R-85, R-111) of the 1960s for West Campus (the first new halls opened in 1969). Drawn
  // schematically: rows of one- and two-storey houses on lots; its street plan and the houses'
  // dates are not recorded here (shown from 1905 to 1965).
  {
    const poly = [[-575, 120], [-575, -640], [-815, -980], [-1215, -980], [-1215, 120]];
    const rnd = (() => { let a = 1965; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
    const earlier = out.filter((r) => (!r.undated || r.mapBy) && r.built < 1966);
    const clash = (x, z) => earlier.some((r) => Math.abs(r.cx - x) < 80 && Math.abs(r.cz - z) < 80 && inPolys(r.polys, x, z));
    let k = 0;
    for (let z = 100; z > -975; z -= 46) {
      for (const side of [-1, 1]) {
        const zz = z + side * 12;
        for (let x = -1205 + rnd() * 6; x < -585; x += 15 + rnd() * 5) {
          if (!inRing(poly, x, zz) || rnd() < 0.12 || clash(x, zz)) continue;
          const w = 8 + rnd() * 3, d = 10 + rnd() * 4, two = rnd() < 0.25;
          const ring = rectRing(x, zz + side * (d / 2 - 2), w, d, 0);
          out.push({
            id: 'hemphill-' + k++, name: 'West Hemphill neighbourhood', fullName: 'West Hemphill neighbourhood', num: '', campus: false,
            built: 1905, gone: 1965, approx: false, undated: false, yt: 'schematic: shown 1905–1965', polys: [[ring]], minH: 0,
            h: two ? 6.6 : 3.4, levels: two ? 2 : 1, storey: 3.1, look: 'house', roof: rnd() < 0.6 ? 'gable' : 'hip', from: 'schematic', schematic: true,
            note: 'A multi-racial, working-class neighbourhood of homes, churches and schools between Tenth Street, Hemphill Avenue, North Avenue and Marietta Street, cleared by Georgia Tech’s urban renewal projects of the 1960s (more than doubling the campus); West Campus stands here now. The houses here are drawn schematically: the old street plan and their dates are not recorded in this map.',
            cx: x, cz: zz, area: w * d, base: 0,
          });
        }
      }
    }
  }

  // An old house (the Sanborn maps', the schematic West Hemphill's) never stands inside another
  // building. Where one already stands on its ground in the house's first year, the house is a
  // misfit of the maps (a campus building drawn twice, a house fitted a few metres off) and is
  // left out; where one goes up later, the house is gone before that building's work begins.
  const drop = oldHousesClear(out);
  if (drop.size) for (let i = out.length - 1; i >= 0; i--) if (drop.has(out[i])) out.splice(i, 1);

  // a footprint that a later one replaced on the same ground: keep the
  // lost building out of the way of its successor's dates
  for (const r of out) Object.assign(r, groundOf(r.polys, r.gone));
  // parts sit on their building's base
  const byId = new Map(out.map((r) => [r.id, r]));
  for (const r of out) if (r.partOf) { const h = byId.get(r.partOf); r.base = h.base; r.low = Math.min(r.low, h.low); }
  applyLidar(out, LID_YEAR);
  // 191 Peachtree's two crowns stand within its height (234.7 m to the roof): the towers under
  // them stop short by the crowns' height
  for (const r of out) {
    if (r.crown !== 'twin' || r.partOf) continue;
    const towers = out.filter((q) => q.partOf === r.id && q.area < r.area * 0.3 && q.area > 200).sort((a, b) => b.h - a.h).slice(0, 2);
    for (const q of towers) { q.h -= 13; q.crownBase = true; }
  }
  return out;
}

// Heights and roof shapes measured by the USGS lidar survey (data/lidar.json, made by
// tools/gen_lidar.py): a roof at one height (t); a pitched roof (r: shape, eaves, ridge); or a
// roof at several levels (z: an outline and height for each, drawn as parts rising from the
// lowest), and the rooftop plant (m). Heights are above the building's base. Buildings
// finished after the survey keep the heights the map gives.
function applyLidar(out, surveyYear) {
  const n = out.length;
  for (let i = 0; i < n; i++) {
    const r = out[i], L = r.lid;
    delete r.lid;
    // (an undated building first seen after the survey is newer than it too)
    if (!L || r.hidden || (r.undated ? r.seenBy && r.seenBy > surveyYear : r.built > surveyYear)) continue;
    const house = r.look === 'house';
    // under a full canopy the survey's highest returns over a small house are often the trees:
    // a house or small building measured far taller than its storeys allow keeps the map's height
    const top = (L.t ?? (L.r ? L.r[2] : Math.max(...(L.z || [[0, 0]]).map((z) => z[3] ?? z[1])))) / 10;
    if ((house || r.area < 260) && top > Math.max(12.5, (r.levels || 2) * 3.6 + 5)) continue;
    r.lidar = true;
    if (L.m) r.plant = L.m.map(([x, z, w, d, a, t]) => ({ x: x / 10, z: z / 10, w: w / 10, d: d / 10, a: a / 1000, top: t / 10 }));
    if (L.r) {
      r.roof = L.r[0]; r.h = Math.max(2.4, L.r[1] / 10); r.rise = Math.max(0.8, (L.r[2] - L.r[1]) / 10);
    } else if (L.t !== undefined) {
      const t = L.t / 10;
      // no clear pitch measured: a pitched roof from the map keeps its shape, its eaves set
      // below the measured mean height of the roof
      if (r.roof !== 'flat') r.h = Math.max(2.4, t - (house ? 1.6 : 2.4));
      else r.h = Math.max(2.4, t);
    } else if (L.z) {
      const zs = L.z.map((z) => {
        const ring = [];
        for (let k = 0; k < z[0].length; k += 2) ring.push([z[0][k] / 10, z[0][k + 1] / 10]);
        return { ring, top: z[1] / 10, shape: z[2] || null, ridge: z[3] ? z[3] / 10 : null };
      }).filter((z) => z.ring.length >= 3);
      if (!zs.length) continue;
      // a pyramid read off the returns by hand: the highest roof is its base
      if (r.pyr) { const zt = zs.reduce((a, z) => (z.top > a.top ? z : a)); zt.top = r.pyr[0]; zt.shape = 'hip'; zt.ridge = r.pyr[1]; }
      // the whole outline up to the lowest roof; the higher roofs as parts on top of it
      const low = Math.max(2.4, Math.min(...zs.map((z) => z.top)));
      r.h = low; r.roof = 'flat';
      r.zoneTop = Math.max(...zs.map((z) => z.ridge ?? z.top));
      zs.forEach((z, k) => {
        if (!z.shape && z.top - low < 0.6) return;
        const [cx, cz] = centroid(z.ring);
        out.push({ ...r, id: r.id + '~' + k, partOf: r.id, zone: true, polys: [[z.ring]], minH: low, h: Math.max(low, z.top),
          roof: z.shape || 'flat', rise: z.shape ? Math.max(0.8, z.ridge - z.top) : undefined, plant: null, cx, cz, area: Math.abs(ringArea(z.ring)), hidden: false, tower: false, spire: false });
      });
    }
    r.levels = r.levels || Math.max(1, Math.round(r.h / r.storey));
  }
}

// is a record standing in `year` (fractional years: under construction in the year before)
export const standing = (r, year) => year >= r.built && year < r.gone;

// the old houses that overlap another building: those to leave out (returned), and the ends of
// those a later building replaced (set here). Overlap: at least 30% of the house's points (a 1 m
// grid, at most about 300 points) inside the other's outline, in a year both stand.
function oldHousesClear(out) {
  const C = 60, cells = new Map();
  const box = (ring) => ring.reduce((b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)], [1e9, 1e9, -1e9, -1e9]);
  for (const o of out) {
    if (o.partOf || o.hidden || o.sanborn || o.schematic || !o.polys?.length) continue;
    const b = box(o.polys[0][0]);
    o._box = b;
    for (let i = Math.floor(b[0] / C); i <= Math.floor(b[2] / C); i++) for (let j = Math.floor(b[1] / C); j <= Math.floor(b[3] / C); j++) {
      const k = i + ',' + j; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(o);
    }
  }
  const drop = new Set();
  for (const h of out) {
    if (!(h.sanborn || h.schematic) || h.partOf || h.hidden) continue;
    const ring = h.polys[0][0], b = box(ring);
    const step = Math.max(1, Math.sqrt(((b[2] - b[0]) * (b[3] - b[1])) / 300));
    const pts = [];
    for (let x = b[0] + step / 2; x < b[2]; x += step) for (let z = b[1] + step / 2; z < b[3]; z += step) if (inRing(ring, x, z)) pts.push([x, z]);
    if (!pts.length) continue;
    const seen = new Set();
    let end = h.gone, by = null;
    for (let i = Math.floor(b[0] / C); i <= Math.floor(b[2] / C); i++) for (let j = Math.floor(b[1] / C); j <= Math.floor(b[3] / C); j++) {
      for (const o of cells.get(i + ',' + j) || []) {
        if (seen.has(o)) continue; seen.add(o);
        const ob = o._box;
        if (ob[2] < b[0] || ob[0] > b[2] || ob[3] < b[1] || ob[1] > b[3]) continue;
        if (o.gone <= h.built || o.built - 0.85 >= h.gone) continue;          // never both standing
        let n = 0; for (const [x, z] of pts) if (inPolys(o.polys, x, z)) n++;
        if (n < pts.length * 0.3) continue;
        // (a schematic house is placed by pattern, not evidence: one in a real building's way goes)
        if (o.built - 0.85 <= h.built || h.schematic) { drop.add(h); break; }
        if (o.built - 0.85 < end) { end = o.built - 0.85; by = o; }
      }
      if (drop.has(h)) break;
    }
    if (drop.has(h) || !by) continue;
    h.gone = end;
    const what = by.name && !/^(Building|House)$/.test(by.name) ? by.name : 'another building';
    h.goneText = `by ${Math.floor(by.built)}, when ${what} went up on its ground`;
    if (h.note) h.note = h.note.replace(/, and is shown until [^.]*\.|, until [^.]*\.|\.$/, '') + `, until ${what} went up on its ground (${Math.floor(by.built)}); it may have gone sooner.`;
  }
  for (const o of out) delete o._box;
  return drop;
}
