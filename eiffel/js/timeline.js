// The build clock and its dock: a date from 26 January 1887 to 15 May 1889
// that drives everything keyed to the construction (the tower's members,
// the site works, the Exposition buildings, the paint). Play, pause, three
// speeds, a slider with the milestones marked on it, the height reached and
// the stage of the work.
import { MILESTONES, END, FACTS, dateText, dateShort, dayOf } from './data/site.js';
import { BUILD, paintAt } from './lattice.js';

const $ = (id) => document.getElementById(id);

export class BuildClock {
  constructor({ members, onDay }) {
    this.day = 0; this.playing = false; this.speed = 10; this.onDay = onDay; this.onPlay = null;
    this.anim = null;
    // running totals by date: the highest point fixed, the share of the iron in place
    const ms = members.filter((m) => m.group === 'tower').slice().sort((p, q) => p.t - q.t);
    this.tDays = new Float32Array(ms.length); this.tTop = new Float32Array(ms.length); this.tIron = new Float32Array(ms.length);
    let top = 0, iron = 0;
    ms.forEach((m, i) => { top = Math.max(top, m.a[1], m.b[1]); iron += m.iron || 0; this.tDays[i] = m.t; this.tTop[i] = top; this.tIron[i] = iron; });
    this.bindUI();
  }

  // members fixed by day d: index of the last one
  idx(d) { let lo = 0, hi = this.tDays.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (this.tDays[m] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return r; }
  height(d = this.day) { const i = this.idx(d); return i < 0 ? 0 : this.tTop[i]; }
  parts(d = this.day) { const i = this.idx(d); return i < 0 ? 0 : Math.round(this.tIron[i] * FACTS.parts); }

  set(day, { stop = true } = {}) {
    if (stop) { this.anim = null; }
    this.day = Math.max(0, Math.min(END, day));
    BUILD.uDay.value = this.day;
    BUILD.uPaint.value = paintAt(this.day);
    this.onDay?.(this.day);
    this.render();
  }
  play() { if (this.day >= END - 0.5) this.set(0); this.playing = true; this.anim = null; this.render(); this.onPlay?.(); }
  pause() { this.playing = false; this.anim = null; this.render(); }
  toggle() { this.playing ? this.pause() : this.play(); }
  // run the clock to `day` over `secs` seconds (the guided tour)
  animateTo(day, secs) { this.playing = false; this.anim = { from: this.day, to: day, t: 0, secs: Math.max(0.01, secs) }; this.render(); }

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
    this.set(this.day + dt * this.speed, { stop: false });
    if (this.day >= END) this.pause();
  }

  // ---------------------------------------------------------------- UI
  bindUI() {
    const sl = $('bbSlider');
    if (!sl) return;
    sl.max = END;
    sl.addEventListener('input', () => { this.playing = false; this.set(parseFloat(sl.value)); });
    $('bbPlay').addEventListener('click', () => this.toggle());
    const speeds = [[10, '1×', 'normal'], [30, '3×', 'fast'], [3.5, '⅓×', 'slow']];
    let si = 0;
    $('bbSpeed').addEventListener('click', (e) => {
      si = (si + 1) % speeds.length;
      const [v, t, n] = speeds[si];
      this.speed = v; e.currentTarget.textContent = t; e.currentTarget.setAttribute('aria-label', `Speed: ${n}`);
    });
    const marks = $('bbMarks');
    for (const m of MILESTONES) {
      const b = document.createElement('button');
      b.className = 'bb-mark'; b.style.left = `${(m.day / END) * 100}%`;
      b.title = `${dateText(m.day)}${m.approx ? ' (about)' : ''}: ${m.label}`;
      b.setAttribute('aria-label', b.title);
      b.addEventListener('click', () => { this.playing = false; this.set(m.day); });
      marks.appendChild(b);
    }
    addEventListener('keydown', (e) => {
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.code === 'KeyP' || (e.code === 'Space' && !document.body.classList.contains('walking'))) { e.preventDefault(); this.toggle(); }
      if (e.code === 'BracketRight') this.set(this.day + 7);
      if (e.code === 'BracketLeft') this.set(this.day - 7);
    });
  }

  render() {
    if (!$('bbSlider')) return;
    const d = this.day;
    if (!this._drag) $('bbSlider').value = d;
    $('bbPlay').textContent = this.playing || this.anim ? '❚❚' : '▶';
    $('bbPlay').setAttribute('aria-label', this.playing ? 'Pause' : 'Play');
    const key = Math.floor(d);
    if (key === this._last) return;
    this._last = key;
    $('bbDate').textContent = dateShort(d);
    $('bbDate').title = dateText(d);
    const h = this.height(d);
    $('bbHeight').textContent = `${Math.round(h)} m`;
    $('bbStats').title = `${this.parts(d).toLocaleString('en-GB')} of ${FACTS.parts.toLocaleString('en-GB')} parts in place`;
    let cur = MILESTONES[0];
    for (const m of MILESTONES) if (m.day <= d + 0.5) cur = m;
    $('bbLabel').textContent = cur.label;
    $('bbLabel').title = cur.text;
    document.querySelectorAll('.bb-mark').forEach((b, i) => b.classList.toggle('past', MILESTONES[i].day <= d + 0.5));
  }
}
export const OPEN_DAY = dayOf(1889, 5, 15);
