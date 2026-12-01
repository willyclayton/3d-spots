// The year clock and its dock: a year from the charter (1885) to today that
// drives everything on the map. Play, pause, three speeds, a slider with
// the milestones on it, a year you can type, one year back or on, the
// school's name and what was built or torn down that year.
import { YEAR0, YEAR1, MILESTONES, schoolName } from './data/site.js';
import { BUILD } from './buildings.js';

const $ = (id) => document.getElementById(id);

export class YearClock {
  constructor({ records, onYear }) {
    this.year = YEAR1; this.playing = false; this.speed = 2.2; this.onYear = onYear; this.onPlay = null;
    this.anim = null;
    this.records = records;
    // campus buildings by the year they went up or came down
    this.events = new Map();
    const seen = new Set();
    for (const r of records) {
      // only buildings whose years are on record (estimates are not news)
      if (!r.campus || r.partOf || !r.name || r.undated) continue;
      const key = r.name + r.built;
      if (r.techwood) continue;
      if (!seen.has(key)) { seen.add(key); this.ev(r.built).built.push(r.name); }
      if (r.gone < 9999) this.ev(r.gone).gone.push(r.name);
    }
    this.ev(1936).built.push('Techwood Homes'); this.ev(1996).gone.push('Techwood Homes');
    this.ev(1941).built.push('Clark Howell Homes');
    this.waves = waves(records);
    this.onNote = null;   // (text) => show a passing note
    this.undatedCount = records.filter((r) => r.undated && !r.partOf && !r.hidden).length;
    this.undatedLate = (Y) => records.filter((r) => r.undated && !r.partOf && !r.hidden && r.built > Y).length;
    this.bindUI();
  }
  ev(y) { if (!this.events.has(y)) this.events.set(y, { built: [], gone: [] }); return this.events.get(y); }

  // campus buildings standing in a year
  count(y = this.year) {
    let n = 0;
    for (const r of this.records) if (r.campus && !r.partOf && !r.techwood && y >= r.built && y < r.gone) n++;
    return n;
  }

  // quiet: the site moved the clock itself (a class year, a place): no note on the sources' waves
  set(year, { stop = true, quiet = false } = {}) {
    if (stop) this.anim = null;
    this.year = Math.max(YEAR0, Math.min(YEAR1 + 0.999, year));
    BUILD.uYear.value = this.year;
    this.onYear?.(this.year);
    this._quiet = quiet;
    this.render();
    this._quiet = false;
  }
  play() { if (this.year >= YEAR1) this.set(YEAR0); this.playing = true; this.anim = null; this.render(); this.onPlay?.(); }
  pause() { this.playing = false; this.anim = null; this.render(); }
  toggle() { this.playing ? this.pause() : this.play(); }
  // run the clock to `year` over `secs` seconds (the guided tour)
  animateTo(year, secs) { this.playing = false; this.anim = { from: this.year, to: year, t: 0, secs: Math.max(0.01, secs) }; this.render(); }
  step(d) { this.playing = false; this.set(Math.round(this.year) + d); }

  update(dt) {
    if (this.anim) {
      const a = this.anim;
      a.t = Math.min(1, a.t + dt / a.secs);
      const e = a.t * a.t * (3 - 2 * a.t);
      this.set(a.from + (a.to - a.from) * e, { stop: false });
      if (a.t >= 1) this.anim = null;
      return;
    }
    if (!this.playing) return;
    this.set(this.year + dt * this.speed, { stop: false });
    if (this.year >= YEAR1) { this.set(YEAR1); this.pause(); }
  }

  // ---------------------------------------------------------------- UI
  bindUI() {
    const sl = $('ybSlider');
    if (!sl) return;
    sl.min = YEAR0; sl.max = YEAR1;
    sl.addEventListener('input', () => { this.playing = false; this.set(parseFloat(sl.value)); });
    $('ybPlay').addEventListener('click', () => this.toggle());
    $('ybPrev').addEventListener('click', () => this.step(-1));
    $('ybNext').addEventListener('click', () => this.step(1));
    const speeds = [[2.2, '1×', 'normal'], [7, '3×', 'fast'], [0.7, '⅓×', 'slow']];
    let si = 0;
    $('ybSpeed').addEventListener('click', (e) => {
      si = (si + 1) % speeds.length;
      const [v, t, n] = speeds[si];
      this.speed = v; e.currentTarget.textContent = t; e.currentTarget.setAttribute('aria-label', `Speed: ${n}`);
    });
    // type a year
    const yr = $('ybYear'), inp = $('ybInput');
    const open = () => { yr.classList.add('hidden'); inp.classList.remove('hidden'); inp.value = Math.floor(this.year); inp.focus(); inp.select(); };
    const close = (apply) => {
      if (apply) { const v = parseInt(inp.value, 10); if (v >= YEAR0 && v <= YEAR1) { this.playing = false; this.set(v); } }
      inp.classList.add('hidden'); yr.classList.remove('hidden');
    };
    yr.addEventListener('click', open);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') close(true); if (e.key === 'Escape') close(false); e.stopPropagation(); });
    inp.addEventListener('blur', () => close(true));
    const marks = $('ybMarks');
    for (const m of MILESTONES) {
      const b = document.createElement('button');
      b.className = 'yb-mark'; b.style.left = `${((m.y - YEAR0) / (YEAR1 - YEAR0)) * 100}%`;
      b.title = `${m.y}: ${m.label}`;
      b.setAttribute('aria-label', b.title);
      b.addEventListener('click', () => { this.playing = false; this.set(m.y); });
      marks.appendChild(b);
    }
    // decade ticks
    const ticks = $('ybTicks');
    for (let y = 1890; y <= 2020; y += 10) {
      const t = document.createElement('span');
      t.className = 'yb-tick' + (y % 50 === 0 ? ' major' : '');
      t.style.left = `${((y - YEAR0) / (YEAR1 - YEAR0)) * 100}%`;
      if (y % 50 === 0 || y === 1900 || y === 1950 || y === 2000) t.dataset.y = y;
      ticks.appendChild(t);
    }
    addEventListener('keydown', (e) => {
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.code === 'KeyP' || (e.code === 'Space' && !document.body.classList.contains('walking') && !document.body.classList.contains('flying'))) { e.preventDefault(); this.toggle(); }
      if (e.code === 'BracketRight' || e.code === 'Period') this.step(1);
      if (e.code === 'BracketLeft' || e.code === 'Comma') this.step(-1);
    });
  }

  // Crossing a year in which one source brings in a great many buildings at once (the
  // county's first aerial photograph, a year of OpenStreetMap tracing, a neighbourhood drawn
  // as a whole) says so, so the jump is not read as a building boom (or, going back, a
  // clearance). The biggest batch crossed wins.
  noteWave(from, to) {
    if (!this.onNote || from === to) return;
    const fwd = to > from, lo = Math.min(from, to), hi = Math.max(from, to);
    let best = null;
    for (const w of this.waves) if (w.y > lo && w.y <= hi && (!best || w.n > best.n)) best = w;
    if (best) this.onNote(waveText(best, fwd));
  }

  render() {
    if (!$('ybSlider')) return;
    const y = this.year;
    if (document.activeElement !== $('ybSlider')) $('ybSlider').value = y;
    $('ybPlay').textContent = this.playing || this.anim ? '❚❚' : '▶';
    $('ybPlay').setAttribute('aria-label', this.playing ? 'Pause' : 'Play');
    const Y = Math.floor(y + 1e-6);
    if (Y === this._last) return;
    if (this._last !== undefined && !this._quiet) this.noteWave(this._last, Y);
    this._last = Y;
    $('ybYear').textContent = Y;
    $('ybName').textContent = schoolName(Y);
    const n = this.count(Y);
    $('ybCount').textContent = `${n} building${n === 1 ? '' : 's'}`;
    const ev = this.events.get(Y);
    const parts = [];
    if (ev?.built.length) parts.push('New: ' + ev.built.slice(0, 3).join(', ') + (ev.built.length > 3 ? ` +${ev.built.length - 3}` : ''));
    if (ev?.gone.length) parts.push('Gone: ' + ev.gone.join(', '));
    let cur = null;
    for (const m of MILESTONES) if (m.y === Y) cur = m;
    const hiddenN = Y < YEAR1 ? this.undatedLate(Y) : 0;
    const note = hiddenN ? `${hiddenN.toLocaleString('en-US')} more buildings appear later, when they were first recorded (their own dates are not known)` : '';
    $('ybNews').textContent = cur ? cur.label + (parts.length ? ' · ' + parts.join(' · ') : '') : parts.length ? parts.join(' · ') : note;
    $('ybNews').title = cur ? cur.text : '';
    $('ybNews').classList.toggle('yb-note', !cur && !parts.length && !!note);   // (the long note: phones leave it out)
    document.querySelectorAll('.yb-mark').forEach((b, i) => b.classList.toggle('past', MILESTONES[i].y <= Y));
  }
}

// ------------------------------------------------------------ waves --
// Batches of at least WAVE_MIN buildings that appear in one year only because that is when one
// source first records them (the undated ones), and neighbourhoods drawn as a whole.
const WAVE_MIN = 100;
const AERIAL = 'Fulton County aerial photographs', OSMFIRST = 'first mapped in OpenStreetMap', TOPO = 'USGS topographic maps';
function waves(records) {
  const m = new Map();
  for (const r of records) {
    if (r.partOf || r.hidden) continue;
    const key = r.schematic ? 'schematic' : r.nbhd ? 'nbhd:' + r.nbhd : r.undated ? 'src:' + (r.src || '') : null;
    if (!key) continue;
    const y = Math.floor(r.built), k = y + '|' + key;
    if (!m.has(k)) m.set(k, { y, key, src: r.src || '', n: 0 });
    m.get(k).n++;
  }
  const out = [...m.values()].filter((w) => w.n >= WAVE_MIN);
  const firstAerial = Math.min(...[...m.values()].filter((w) => w.src === AERIAL && w.key.startsWith('src:')).map((w) => w.y));
  for (const w of out) w.firstAerial = w.y === firstAerial;
  return out.sort((a, b) => a.y - b.y);
}
function waveText(w, fwd) {
  const n = w.n.toLocaleString('en-US'), Y = w.y;
  if (w.key === 'schematic') return fwd
    ? `${Y}: the West Hemphill neighbourhood appears as a whole (${n} houses, drawn schematically: its street plan and the houses’ dates are not recorded)`
    : `Before ${Y}: the schematic West Hemphill neighbourhood (${n} houses) leaves the map`;
  if (w.key === 'nbhd:homepark') return fwd
    ? `${Y}: Home Park’s ${n} houses appear together. The neighbourhood was built up from 1901; no house’s own date is recorded`
    : `Before ${Y}: Home Park’s ${n} houses leave the map. The neighbourhood was built up from 1901, but no house’s own date is recorded`;
  if (w.src === AERIAL && w.firstAerial) return fwd
    ? `${Y}: ${n} buildings appear at once. Not a building boom: the county’s first aerial photograph, of ${Y}, is the earliest record of them, and many are older`
    : `Before ${Y}: ${n} buildings disappear. Not a clearance: the county’s first aerial photograph, of ${Y}, is the earliest record of them, and many are older`;
  if (w.src === AERIAL) return fwd
    ? `${Y}: ${n} buildings first seen on the county’s aerial photograph of ${Y}`
    : `Before ${Y}: ${n} buildings first seen on the county’s aerial photograph of ${Y} leave the map`;
  if (w.src === OSMFIRST) return fwd
    ? `${Y}: ${n} buildings appear at once. Not a building boom: they were first traced in OpenStreetMap in ${Y}, the earliest record found, and many are older`
    : `Before ${Y}: ${n} buildings disappear. Not a clearance: their earliest record is OpenStreetMap, traced in ${Y}, and many are older`;
  if (w.src === TOPO) return fwd
    ? `${Y}: ${n} buildings first seen on the USGS map of ${Y}`
    : `Before ${Y}: ${n} buildings first seen on the USGS map of ${Y} leave the map`;
  const sb = /^Sanborn fire-insurance map of (\d{4})/.exec(w.src);
  if (sb) return fwd
    ? `${Y}: ${n} buildings first recorded on the Sanborn fire-insurance map of ${sb[1]} appear; when each was built is not recorded`
    : `Before ${Y}: ${n} buildings first recorded on the Sanborn fire-insurance map of ${sb[1]} leave the map`;
  if (!w.src) return fwd
    ? `${Y}: ${n} buildings appear that are on today’s map only, with no dated record`
    : `${n} buildings on today’s map only, with no dated record, leave it`;
  return fwd
    ? `${Y}: ${n} buildings appear at once, dated only by their first record (${w.src})`
    : `Before ${Y}: ${n} buildings dated only by their first record (${w.src}) leave the map`;
}
