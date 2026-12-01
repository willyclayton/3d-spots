// "Your Tech years": a visitor gives their class year and sees the campus of their senior year,
// what went up and came down while they were there, and what is new or gone since; marks their
// dorm; and shares a link (?class=1996&dorm=<id>) or a picture of their campus.
// Only buildings with recorded years are listed (an undated building is not news).
import * as THREE from 'three';
import { YEAR0, YEAR1 } from './data/site.js';

const DORM = /\b(hall|dormitory|dorm|apartments|house|houses|towers|residence|residences|village|commons|suites)\b/i;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class TechYears {
  constructor(app) {
    this.app = app;
    this.year = null;
    this.dorm = null;
    this.el = document.getElementById('years');
    this.$ = (id) => this.el.querySelector('#' + id);
    this.$('yrsClose').addEventListener('click', () => this.close());
    this.$('yrsForm').addEventListener('submit', (e) => { e.preventDefault(); this.go(parseInt(this.$('yrsIn').value, 10)); });
    this.$('yrsDorm').addEventListener('change', (e) => this.setDorm(e.target.value || null, true));
    this.$('yrsLink').addEventListener('click', () => this.shareLink());
    this.$('yrsImg').addEventListener('click', () => this.shareImage());
    this.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-rec]');
      if (b) this.showRec(b.dataset.rec);
    });
    for (const id of ['yearsBtn', 'yearsBtn2']) document.getElementById(id)?.addEventListener('click', () => this.open());
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem('gatech-years') || 'null'); } catch (e) { /* private mode */ }
    if (saved?.year) { this.$('yrsIn').value = saved.year; this.dorm = saved.dorm || null; }
  }

  // the dorm's marker (the label layer is made after the scene: added on the first frame)
  ensureLabel() {
    const app = this.app;
    if (this.label || !app.labels) return;
    this.label = app.labels.add({
      id: 'my-dorm', text: 'Your dorm', short: 'Your dorm', kind: 'feature', prio: 1, maxDist: 9000,
      getPos: (out) => { const r = this.dormRec(); return r ? out.set(r.cx, app.terrain.heightAt(r.cx, r.cz) + r.h + 6, r.cz) : out.set(0, -999, 0); },
      occlusion: () => false,
      visible: () => { const r = this.dormRec(); const y = app.clock.year; return !!r && y >= r.built && y < r.gone; },
    });
    this.label.el.classList.add('my-dorm');
  }

  dormRec() { return this.dorm ? this.app.records.find((r) => r.id === this.dorm) : null; }

  open() {
    this.app.ui.hideInfo?.();
    this.el.classList.remove('hidden');
    document.body.classList.add('years-open');
    if (!this.year && this.$('yrsIn').value) this.go(parseInt(this.$('yrsIn').value, 10));
    else setTimeout(() => this.$('yrsIn').focus({ preventScroll: true }), 50);
  }

  close() { this.el.classList.add('hidden'); document.body.classList.remove('years-open'); }

  // the campus's own buildings with recorded years, one per name
  campus() {
    const seen = new Set(), out = [];
    for (const r of this.app.records) {
      if (!r.campus || r.partOf || r.undated || !r.name || r.techwood || r.clarkhowell || r.hidden) continue;
      const k = r.name + '|' + r.built;
      if (seen.has(k)) continue;
      seen.add(k); out.push(r);
    }
    return out;
  }

  go(y, { fly = true } = {}) {
    if (!(y >= YEAR0 + 4 && y <= YEAR1 + 4)) { this.$('yrsErr').textContent = `A class year from ${YEAR0 + 4} to ${YEAR1 + 4}`; return; }
    this.$('yrsErr').textContent = '';
    this.year = y;
    const a = y - 4, app = this.app;
    const C = this.campus();
    const byYear = (k) => (p, q) => p[k] - q[k] || p.name.localeCompare(q.name);
    const up = C.filter((r) => r.built > a && r.built <= y).sort(byYear('built'));
    const down = C.filter((r) => r.gone > a && r.gone <= y).sort(byYear('gone'));
    const since = C.filter((r) => r.built > y && r.built <= YEAR1).sort(byYear('built'));
    const gone = C.filter((r) => r.gone > y && r.gone <= YEAR1).sort(byYear('gone'));
    const stood = C.filter((r) => r.built <= y - 2 && r.gone > y - 2).length;
    this.stats = { up: up.length, down: down.length, since: since.length, gone: gone.length, stood };
    const item = (r, k) => `<li><button type="button" data-rec="${esc(r.id)}">${esc(r.name)}</button><span>${Math.floor(r[k])}</span></li>`;
    const group = (title, list, k, open) => list.length
      ? `<details${open ? ' open' : ''}><summary>${title} <b>${list.length}</b></summary><ul>${list.map((r) => item(r, k)).join('')}</ul></details>` : '';
    const future = y > YEAR1;
    const small = matchMedia('(max-width: 760px)').matches;     // (a phone: the lists folded, the campus in view)
    this.$('yrsLead').textContent = future ? `The campus as it is now, ${YEAR1}: your class graduates in ${y}.` : `The campus of ${a}–${y}: ${stood} Georgia Tech buildings with recorded years stood in ${y - 2}.`;
    this.$('yrsOut').innerHTML = ''
      + group(`Went up while you were here (${a}–${y})`, up, 'built', !small)
      + group('Came down while you were here', down, 'gone', !small)
      + (future ? '' : group(`New since ${y}`, since, 'built', false) + group(`Gone since ${y}`, gone, 'gone', false))
      + (!up.length && !down.length ? '<p class="hint">No building with a recorded year went up or came down in those four years.</p>' : '');
    // the dorms of those years: halls and houses standing at some time in them
    const dorms = this.app.records.filter((r) => r.campus && !r.partOf && !r.hidden && r.name && DORM.test(r.name) && !/dining|building|president/i.test(r.name)
      && r.built <= Math.min(y, YEAR1) && r.gone > a)
      .filter((r, i, all) => all.findIndex((q) => q.name === r.name) === i)
      .sort((p, q) => p.name.localeCompare(q.name));
    const sel = this.$('yrsDorm');
    sel.innerHTML = '<option value="">Mark your dorm…</option>' + dorms.map((r) => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('');
    if (this.dorm && dorms.some((r) => r.id === this.dorm)) sel.value = this.dorm; else this.dorm = null;
    this.$('yrsShare').classList.remove('hidden');
    this.save();
    // the campus of the senior year
    app.tour?.active && app.tour.stop();
    app.tourPrepare?.();
    app.clock.pause();
    app.clock.set(Math.min(y - 0.5, YEAR1), { quiet: true });
    app.follow = false;
    if (fly) this.dormRec() ? this.flyToDorm() : app.flyToView('default');
  }

  setDorm(id, fly) {
    this.dorm = id;
    this.save();
    if (id && fly) this.flyToDorm();
  }

  flyToDorm() {
    const r = this.dormRec();
    if (!r) return;
    const app = this.app, g = app.terrain.heightAt(r.cx, r.cz);
    const d = Math.max(90, Math.sqrt(r.area) * 3.2);
    app.flyTo(new THREE.Vector3(r.cx + d * 0.55, g + d * 0.6, r.cz + d * 0.8), new THREE.Vector3(r.cx, g + r.h * 0.4, r.cz));
  }

  showRec(id) {
    const r = this.app.records.find((q) => q.id === id);
    if (!r) return;
    const y = this.app.clock.year;
    if (!(y >= r.built && y < r.gone)) { this.app.clock.pause(); this.app.clock.set(Math.min(Math.floor(r.built) + 0.5, YEAR1), { quiet: true }); }
    this.close();
    this.app.showRecord(r);
    const g = this.app.terrain.heightAt(r.cx, r.cz), d = Math.max(80, Math.sqrt(r.area) * 3);
    this.app.flyTo(new THREE.Vector3(r.cx + d * 0.6, g + d * 0.55, r.cz + d * 0.75), new THREE.Vector3(r.cx, g + r.h * 0.4, r.cz));
  }

  save() { try { localStorage.setItem('gatech-years', JSON.stringify({ year: this.year, dorm: this.dorm })); } catch (e) { /* private mode */ } }

  url() {
    const u = new URL(location.href);
    u.search = '';
    u.searchParams.set('class', this.year);
    if (this.dorm) u.searchParams.set('dorm', this.dorm);
    return u.toString();
  }

  async shareLink() {
    const url = this.url(), title = `Georgia Tech, Class of ${this.year}`;
    try {
      if (navigator.share) { await navigator.share({ title, text: `${title}: the campus of my years, in 3D.`, url }); return; }
    } catch (e) { if (e?.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); this.app.ui.toast?.('Link copied'); } catch (e) { prompt('Copy this link', url); }
  }

  // a picture of the view as it is, with the class year on it (1080 x 1350)
  async shareImage() {
    const app = this.app, W = 1080, H = 1350;
    app.renderer.render(app.scene, app.camera);
    const src = app.renderer.domElement;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    const k = Math.max(W / src.width, H / src.height), sw = W / k, sh = H / k;
    x.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, W, H);
    // the dorm, pinned where it is on the picture
    const dorm0 = this.dormRec();
    if (dorm0 && app.clock.year >= dorm0.built && app.clock.year < dorm0.gone) {
      const v = new THREE.Vector3(dorm0.cx, app.terrain.heightAt(dorm0.cx, dorm0.cz) + dorm0.h + 2, dorm0.cz).project(app.camera);
      const px = ((v.x * 0.5 + 0.5) * src.width - (src.width - sw) / 2) * k, py = ((-v.y * 0.5 + 0.5) * src.height - (src.height - sh) / 2) * k;
      if (v.z < 1 && px > 40 && px < W - 40 && py > 80 && py < H * 0.68) {
        const fnt = getComputedStyle(document.body).fontFamily || 'sans-serif';
        x.font = `650 30px ${fnt}`;
        const t = dorm0.name, tw = x.measureText(t).width;
        x.fillStyle = '#b3a369'; x.strokeStyle = '#b3a369'; x.lineWidth = 4;
        x.beginPath(); x.moveTo(px, py); x.lineTo(px, py - 46); x.stroke();
        x.beginPath(); x.arc(px, py, 8, 0, Math.PI * 2); x.fill();
        const bx = Math.max(16, Math.min(W - tw - 40, px - tw / 2 - 12));
        x.beginPath(); x.roundRect ? x.roundRect(bx, py - 96, tw + 24, 48, 12) : x.rect(bx, py - 96, tw + 24, 48); x.fill();
        x.fillStyle = '#111'; x.fillText(t, bx + 12, py - 61);
      }
    }
    const gr = x.createLinearGradient(0, H * 0.55, 0, H);
    gr.addColorStop(0, 'rgba(0,28,56,0)'); gr.addColorStop(0.45, 'rgba(0,28,56,0.78)'); gr.addColorStop(1, 'rgba(0,28,56,0.95)');
    x.fillStyle = gr; x.fillRect(0, H * 0.55, W, H * 0.45);
    const font = getComputedStyle(document.body).fontFamily || 'sans-serif';
    x.fillStyle = '#b3a369'; x.font = `600 40px ${font}`; x.fillText('Georgia Tech', 64, H - 300);
    x.fillStyle = '#fff'; x.font = `700 96px ${font}`; x.fillText(`Class of ${this.year}`, 60, H - 196);
    const s = this.stats || {};
    x.font = `400 34px ${font}`; x.fillStyle = 'rgba(255,255,255,0.92)';
    const line = this.year > YEAR1 ? `The campus today, ${YEAR1}`
      : `${this.year - 4}–${this.year}: ${s.up || 0} building${s.up === 1 ? '' : 's'} went up, ${s.down || 0} came down. Since: ${s.since || 0} new.`;
    x.fillText(line, 64, H - 128);
    const dorm = this.dormRec();
    if (dorm) { x.fillStyle = '#b3a369'; x.fillText(`Home: ${dorm.name}`, 64, H - 80); }
    x.fillStyle = 'rgba(255,255,255,0.6)'; x.font = `400 26px ${font}`; x.fillText(location.host + location.pathname, 64, H - 34);
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.9));
    const file = new File([blob], `georgia-tech-class-of-${this.year}.jpg`, { type: 'image/jpeg' });
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: `Georgia Tech, Class of ${this.year}`, url: this.url() }); return; }
    } catch (e) { if (e?.name === 'AbortError') return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
}
