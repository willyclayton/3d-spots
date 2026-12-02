// Street names along the streets, as on a road map: white on a dark halo, turned to run with
// the street (never upside down), only where the street runs straight for the length of the
// name at the current zoom, never over each other or the panels, and only the streets there in
// the year on the clock (roads.js hands over each named street with the years it draws it in).
// A renamed street carries its former name before a recorded renaming, and no name before today
// where the renaming's year is not recorded (data/streets.js). Today's streets whose names the
// Sanborn sheets of 1911 do not write go unnamed before 1950 (a stop-gap: the streets themselves
// are today's in every year).
// Hidden while walking (the street view has its own sense of place), in the plan view (it
// writes its own) and with the labels switched off.
import * as THREE from 'three';
import { YEAR1 } from './data/site.js';
import { renamed, onSanborn, UNNAMED_UNTIL } from './data/streets.js';

const ABBR = [[/ Northwest$/, ' NW'], [/ Northeast$/, ' NE'], [/ Southwest$/, ' SW'], [/ Southeast$/, ' SE'],
  [/\bStreet\b/, 'St'], [/\bAvenue\b/, 'Ave'], [/\bDrive\b/, 'Dr'], [/\bBoulevard\b/, 'Blvd'], [/\bRoad\b/, 'Rd'],
  [/\bPlace\b/, 'Pl'], [/\bCourt\b/, 'Ct'], [/\bParkway\b/, 'Pkwy'], [/\bLane\b/, 'Ln'], [/\bCircle\b/, 'Cir'], [/\bTerrace\b/, 'Ter'],
  [/\bExpressway\b/, 'Expy'], [/\bFreeway\b/, 'Fwy']];
export const shortName = (n) => ABBR.reduce((s, [a, b]) => s.replace(a, b), n);

const SPACING = 260;     // metres between two tags of the same street
const MAXD = 2200;       // metres: side streets' tags no further away than this; main streets' MAXD_MAJOR
const MAXD_MAJOR = 4000;
const FONT = (major) => `${major ? 650 : 600} ${major ? 13 : 12}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;

export class StreetNames {
  constructor(app, names, terrain) {
    this.app = app;
    this.root = document.createElement('div');
    this.root.id = 'streetNames';
    this.root.setAttribute('aria-hidden', 'true');
    const lbl = document.getElementById('labels');
    lbl.parentNode.insertBefore(this.root, lbl);
    this.anchors = this.place(names, terrain);
    this.pool = [];
    this._v = new THREE.Vector3(); this._w = new THREE.Vector3();
    this._t = 0;
  }

  // tags along each street: every SPACING metres, on a straight stretch, no closer than that to
  // another tag of the same name
  place(names, terrain) {
    const ctx = document.createElement('canvas').getContext('2d');
    const width = new Map();
    const out = [];
    const byName = new Map();
    // longer ways first: their tags take the places
    const ways = chain(names).map((w) => {
      const s = [0];
      for (let i = 1; i < w.p.length; i++) s.push(s[i - 1] + Math.hypot(w.p[i][0] - w.p[i - 1][0], w.p[i][1] - w.p[i - 1][1]));
      return { ...w, s, len: s[s.length - 1] };
    }).filter((w) => w.len > 30).sort((a, b) => b.len - a.len);
    const at = (w, d) => {
      let i = 1;
      while (i < w.s.length - 1 && w.s[i] < d) i++;
      const t = (d - w.s[i - 1]) / Math.max(1e-6, w.s[i] - w.s[i - 1]);
      const a = w.p[i - 1], b = w.p[i];
      return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx: b[0] - a[0], dz: b[1] - a[1], i };
    };
    for (const w of ways) {
      const text = shortName(w.name);
      const key = text + (w.gone < 99999 ? '@' + w.gone : '');
      if (!byName.has(key)) byName.set(key, []);
      const mine = byName.get(key);
      const step = Math.min(SPACING, w.len);
      for (let d = Math.min(w.len / 2, SPACING / 2); d < w.len; d += step) {
        const c = at(w, d);
        if (mine.some((m) => Math.hypot(m.x - c.x, m.z - c.z) < SPACING * 0.7)) continue;
        // how far the street runs straight (within 12°) either side, up to 300 m
        const l0 = Math.hypot(c.dx, c.dz) || 1, ux = c.dx / l0, uz = c.dz / l0;
        let run = 0;
        for (const sg of [-1, 1]) {
          let r = 0;
          for (let k = 6; k <= 300; k += 6) {
            const dd = d + sg * k;
            if (dd < 0 || dd > w.len) break;
            const q = at(w, dd), lq = Math.hypot(q.dx, q.dz) || 1;
            if (Math.abs(ux * q.dz / lq - uz * q.dx / lq) > 0.21) break;
            r = k;
          }
          run += r;
        }
        if (run < 24) continue;
        // the year the street is there here: the later of its two ends' years
        let y0 = Math.max(w.y[c.i - 1], w.y[c.i]);
        // today's streets whose name no source here gives for the early years: unnamed until
        // UNNAMED_UNTIL (the Sanborn streets since gone, and the names the sheets write, keep theirs)
        if (w.gone >= 99999 && !onSanborn(w.name)) y0 = Math.max(y0, UNNAMED_UNTIL);
        const tw = (t) => { if (!width.has(t + w.major)) { ctx.font = FONT(w.major); width.set(t + w.major, ctx.measureText(t).width + 6); } return width.get(t + w.major); };
        const rn = renamed(w.name);
        const old = rn?.since && rn.was ? shortName(rn.was + rn.quarter) : null;
        const a = { k: out.length, x: c.x, z: c.z, y: terrain.heightAt(c.x, c.z) + 0.4, ux, uz, run, text, major: w.major, y0, gone: w.gone, tw: tw(text),
          ren: rn ? { since: rn.since || null, old, oldTw: old ? tw(old) : 0 } : null };
        mine.push(a); out.push(a);
      }
    }
    return out;
  }

  hideAll() { for (const e of this.pool) if (e.style.display !== 'none') e.style.display = 'none'; }

  update(dt) {
    const app = this.app, cam = app.camera;
    const body = document.body.classList;
    // (none while the tour plays: the camera is always moving then, and the names are not what
    // it shows; they come back as soon as the visitor takes over)
    const touring = app.tour?.active && app.tour.playing;
    if (!app.state.labels || touring || body.contains('walking') || body.contains('blueprint-on') || app.state.mode === 'walk') { this.hideAll(); this._lastP = null; this.cur = []; return; }
    this._t += dt;
    const moved = !this._lastP || this._lastP.distanceToSquared(cam.position) > 0.01 || this._lastQ.angleTo(cam.quaternion) > 1e-4 || this._lastY !== app.clock.year;
    if (!moved) return;
    // the names shown follow the streets every frame; which names to show is worked out again
    // four times a second (it measures the panels and sorts every tag), so they do not jump
    if (this._lastP && this._t < 0.25) { this.follow(); return; }
    this._t = 0;
    this._lastP = (this._lastP || new THREE.Vector3()).copy(cam.position);
    this._lastQ = (this._lastQ || new THREE.Quaternion()).copy(cam.quaternion);
    this._lastY = app.clock.year;
    cam.updateMatrixWorld();
    const W = app.container.clientWidth, H = app.container.clientHeight;
    const year = app.clock.year;
    // keep clear of the panels: the labels' list, and the year bar, the views and the header
    const reserved = (app.labels?.reserved?.() || []).slice();
    for (const id of ['yearBar', 'toolbar', 'viewChips', 'homeBtn', 'compass', 'placesBtn', 'toast', 'buzzBtn', 'miniMap']) {
      const el = document.getElementById(id);
      if (!el || el.classList.contains('hidden')) continue;
      const r = el.getBoundingClientRect();        // (offsetParent is null for fixed panels: use the size)
      if (r.width && r.height) reserved.push({ left: r.left - 4, right: r.right + 4, top: r.top - 4, bottom: r.bottom + 4 });
    }
    // (and the header with the site's name, and whatever sheet or card is open: on a phone a
    // street name sat on the title)
    for (const el of document.querySelectorAll('.topbar .brand, .topbar h1, #places.open, #info:not(.hidden), #settings:not(.hidden), #years:not(.hidden), .tour-menu:not(.hidden)')) {
      const r = el.getBoundingClientRect();
      if (r.width && r.height) reserved.push({ left: r.left - 4, right: r.right + 4, top: r.top - 4, bottom: r.bottom + 4 });
    }
    const lab = [...document.querySelectorAll('#labels .lbl.on')].map((e) => e.getBoundingClientRect());
    const max = W < 600 ? 9 : W < 1100 ? 16 : 24;
    const v = this._v, w = this._w;
    const cand = [];
    const st = this.stats = { year: 0, far: 0, off: 0, long: 0, endOn: 0, cand: 0, edge: 0, ui: 0, clash: 0 };
    for (const a of this.anchors) {
      if (year < a.y0 || year >= a.gone) { st.year++; continue; }
      // the name in that year: a renamed street's former name, or none where that is not recorded
      let text = a.text, tw = a.tw;
      if (a.ren && (a.ren.since ? year < a.ren.since : year < YEAR1)) {
        if (!a.ren.old) { st.year++; continue; }
        text = a.ren.old; tw = a.ren.oldTw;
      }
      const dx = a.x - cam.position.x, dz = a.z - cam.position.z, dy = a.y - cam.position.y;
      const d = Math.hypot(dx, dy, dz);
      if (d > (a.major ? MAXD_MAJOR : MAXD) || d < 15) { st.far++; continue; }
      v.set(a.x, a.y, a.z).project(cam);
      if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) { st.off++; continue; }
      w.set(a.x + a.ux * 10, a.y, a.z + a.uz * 10).project(cam);
      const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
      const ex = (w.x * 0.5 + 0.5) * W, ey = (-w.y * 0.5 + 0.5) * H;
      const ppm = Math.hypot(ex - sx, ey - sy) / 10;            // pixels per metre along the street
      if (ppm <= 0 || tw / ppm > a.run) { st.long++; continue; }    // the name would run off the street
      if (ppm * 10 < 4) { st.endOn++; continue; }                     // seen end-on
      let ang = Math.atan2(ey - sy, ex - sx);
      if (ang > Math.PI / 2) ang -= Math.PI; else if (ang < -Math.PI / 2) ang += Math.PI;
      cand.push({ a, text, tw, sx, sy, ang, d, score: d * (a.major ? 0.6 : 1) });
    }
    cand.sort((p, q) => p.score - q.score);
    st.cand = cand.length;
    const shown = [];
    const hit = (r1, r2) => sat(r1, r2);
    for (const c of cand) {
      if (shown.length >= max) break;
      const hw = c.tw / 2 + 4, hh = 9;
      const rect = { cx: c.sx, cy: c.sy, hw, hh, ca: Math.cos(c.ang), sa: Math.sin(c.ang) };
      const ex = Math.abs(rect.ca) * hw + Math.abs(rect.sa) * hh, ey = Math.abs(rect.sa) * hw + Math.abs(rect.ca) * hh;
      const box = { left: c.sx - ex, right: c.sx + ex, top: c.sy - ey, bottom: c.sy + ey };
      if (box.left < 4 || box.right > W - 4 || box.top < 4 || box.bottom > H - 4) { st.edge++; continue; }
      const over = (r) => !(box.right < r.left || box.left > r.right || box.bottom < r.top || box.top > r.bottom);
      if (reserved.some(over) || lab.some(over)) { st.ui++; continue; }
      // the same street's tags well apart on the screen, and nothing over anything
      if (shown.some((s) => hit(s.rect, rect) || (s.c.text === c.text && Math.hypot(s.c.sx - c.sx, s.c.sy - c.sy) < 320))) { st.clash++; continue; }
      shown.push({ c, rect });
    }
    // draw: reuse the pool
    while (this.pool.length < shown.length) {
      const e = document.createElement('div'); e.className = 'sn'; this.root.appendChild(e); this.pool.push(e);
    }
    // (a name already shown keeps its element, so it does not fade in again)
    const prev = new Map(this.pool.map((e) => [e.textContent + '|' + e.dataset.k, e]));
    const used = new Set(), order = [];
    for (const s of shown) {
      const e = prev.get(s.c.text + '|' + s.c.a.k);
      if (e && e.style.display !== 'none' && !used.has(e)) { used.add(e); order.push([s, e]); } else order.push([s, null]);
    }
    const free = this.pool.filter((e) => !used.has(e));
    for (const o of order) if (!o[1]) { o[1] = free.shift(); o[1].style.display = 'none'; }
    for (const e of free) if (e.style.display !== 'none') e.style.display = 'none';
    this.cur = [];
    for (const [s, e] of order) {
      const { c } = s;
      if (e.textContent !== c.text) e.textContent = c.text;
      e.dataset.k = c.a.k;
      e.classList.toggle('major', c.a.major);
      e.style.display = '';
      e.style.transform = `translate(${c.sx.toFixed(1)}px, ${c.sy.toFixed(1)}px) translate(-50%, -50%) rotate(${c.ang.toFixed(3)}rad)`;
      this.cur.push({ a: c.a, e });
    }
    this.shown = shown.map((s) => s.c.text);
  }

  // between the choices, the names shown stay on their streets as the camera moves
  follow() {
    const app = this.app, cam = app.camera, v = this._v, w = this._w;
    this._lastP.copy(cam.position); this._lastQ.copy(cam.quaternion);
    cam.updateMatrixWorld();
    const W = app.container.clientWidth, H = app.container.clientHeight;
    for (const { a, e } of this.cur || []) {
      v.set(a.x, a.y, a.z).project(cam);
      w.set(a.x + a.ux * 10, a.y, a.z + a.uz * 10).project(cam);
      if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) { if (e.style.display !== 'none') e.style.display = 'none'; continue; }
      const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
      let ang = Math.atan2((-w.y * 0.5 + 0.5) * H - sy, (w.x * 0.5 + 0.5) * W - sx);
      if (ang > Math.PI / 2) ang -= Math.PI; else if (ang < -Math.PI / 2) ang += Math.PI;
      e.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -50%) rotate(${ang.toFixed(3)}rad)`;
    }
  }
}

// do two turned rectangles overlap (separating axes)?
function sat(a, b) {
  for (const r of [a, b]) {
    for (const [ux, uy] of [[r.ca, r.sa], [-r.sa, r.ca]]) {
      const proj = (q) => {
        const c = q.cx * ux + q.cy * uy;
        const e = Math.abs((q.ca * ux + q.sa * uy) * q.hw) + Math.abs((-q.sa * ux + q.ca * uy) * q.hh);
        return [c - e, c + e];
      };
      const [a0, a1] = proj(a), [b0, b1] = proj(b);
      if (a1 < b0 || b1 < a0) return false;
    }
  }
  return true;
}

// OpenStreetMap cuts a street into a way per block or so: join the ways of one name end to end
// (reversing where needed), so a tag can measure how far the street runs straight
function chain(names) {
  const groups = new Map();
  for (const w of names) {
    const k = w.name + '|' + w.gone + '|' + w.major;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push({ ...w, p: w.p.slice(), y: w.y.slice() });
  }
  const key = (q) => Math.round(q[0] * 2) + ',' + Math.round(q[1] * 2);
  const out = [];
  for (const ws of groups.values()) {
    const left = new Set(ws);
    while (left.size) {
      const cur = left.values().next().value; left.delete(cur);
      let grew = true;
      while (grew) {
        grew = false;
        for (const o of left) {
          const cs = key(cur.p[0]), ce = key(cur.p[cur.p.length - 1]), os = key(o.p[0]), oe = key(o.p[o.p.length - 1]);
          let p = null, y = null;
          if (ce === os) { p = cur.p.concat(o.p.slice(1)); y = cur.y.concat(o.y.slice(1)); }
          else if (ce === oe) { p = cur.p.concat(o.p.slice(0, -1).reverse()); y = cur.y.concat(o.y.slice(0, -1).reverse()); }
          else if (cs === oe) { p = o.p.concat(cur.p.slice(1)); y = o.y.concat(cur.y.slice(1)); }
          else if (cs === os) { p = o.p.slice().reverse().concat(cur.p.slice(1)); y = o.y.slice().reverse().concat(cur.y.slice(1)); }
          if (p) { cur.p = p; cur.y = y; left.delete(o); grew = true; }
        }
      }
      out.push(cur);
    }
  }
  return out;
}
