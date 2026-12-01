// Blueprint mode: the campus and the city round it as a plan, on the same clock.
//
// A 2D canvas over the 3D view: every footprint standing in the year on the
// dock (outlines from OpenStreetMap, the lost buildings in their recorded
// outlines), the streets of that year, parks and water, names, a grid, a scale
// bar and the year in a title block. Drag to pan, wheel or pinch to zoom; click
// a building for its card. North is up (the world's z axis points south).
import { standing } from './catalog.js';

const WALK = new Set(['footway', 'path', 'cycleway', 'steps', 'pedestrian', 'track']);
const WIDTH = { motorway: 22, motorway_link: 8, trunk: 16, trunk_link: 7, primary: 14, primary_link: 7, secondary: 12, secondary_link: 6,
  tertiary: 10, tertiary_link: 6, residential: 8, unclassified: 7, living_street: 6, service: 4.5, pedestrian: 4, footway: 1.8, path: 1.5,
  cycleway: 1.8, steps: 1.8, track: 2.5 };
const NAMED = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified']);
// the streets of West Campus came with it (the old neighbourhood's grid is gone): as roads.js
const westCampus = (x, z) => x < -575 && x > -1215 && z < 120 && z > -980 && !(x > -815 && z < -640 && (z + 640) / -340 > (x + 575) / -240);

const C = {
  bg0: '#0b3560', bg1: '#082a4d', grid: 'rgba(160, 205, 255, 0.07)', grid2: 'rgba(160, 205, 255, 0.14)',
  road: '#2f6296', walk: '#1c4a78', park: 'rgba(120, 200, 170, 0.10)', water: 'rgba(110, 190, 255, 0.28)',
  fill: 'rgba(215, 235, 255, 0.10)', fillCampus: 'rgba(255, 255, 255, 0.20)', line: 'rgba(225, 240, 255, 0.85)', lineCity: 'rgba(190, 220, 255, 0.55)',
  lost: 'rgba(255, 190, 150, 0.85)', fresh: '#f2d27a', sel: '#ffd76a', text: 'rgba(235, 245, 255, 0.92)', textDim: 'rgba(200, 225, 255, 0.6)',
};

export class Blueprint {
  constructor(app) {
    this.app = app;
    this.active = false;
    const cv = document.createElement('canvas');
    cv.id = 'blueprint';
    cv.className = 'blueprint hidden';
    cv.setAttribute('aria-label', 'Plan of the campus in the year shown');
    document.body.appendChild(cv);
    this.cv = cv; this.ctx = cv.getContext('2d');
    this.view = { cx: -150, cz: -330, s: 0.55 };           // centre (m) and pixels per metre
    this.prepare();
    this.bind();
    addEventListener('resize', () => { if (this.active) this.draw(); });
  }

  // ---------------------------------------------------------------- data --
  prepare() {
    const app = this.app, S = app.osm.scale;
    this.recs = app.records.filter((r) => !r.partOf && !r.schematic).map((r) => {
      const path = new Path2D();
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const poly of r.polys) for (const ring of poly) {
        ring.forEach(([x, z], i) => { if (i) path.lineTo(x, z); else path.moveTo(x, z); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
        path.closePath();
      }
      return { r, path, bb: [x0, x1, z0, z1] };
    });
    // the West Hemphill houses are drawn too (schematic), so the plan matches the 3D view
    this.schem = app.records.filter((r) => r.schematic).map((r) => {
      const path = new Path2D(); for (const ring of r.polys[0]) { ring.forEach(([x, z], i) => (i ? path.lineTo(x, z) : path.moveTo(x, z))); path.closePath(); }
      return { r, path };
    });
    // streets, with the year each appears, as in roads.js
    this.roads = [];
    for (const rd of app.osm.roads) {
      if (rd.tunnel || !WIDTH[rd.c]) continue;
      const pts = rd.p.map(([x, z]) => [x / S, z / S]);
      const mid = pts[Math.floor(pts.length / 2)];
      const walk = WALK.has(rd.c) || rd.c === 'service';
      let y0 = 0;
      if (walk) y0 = app.nearYear ? app.nearYear(mid[0], mid[1]) : 0;
      else if (rd.c === 'motorway' || rd.c === 'motorway_link') y0 = 1951;
      else if (westCampus(mid[0], mid[1]) && !['primary', 'secondary', 'trunk'].includes(rd.c) && rd.name !== 'Hemphill Avenue Northwest') y0 = 1966;
      const path = new Path2D(); pts.forEach(([x, z], i) => (i ? path.lineTo(x, z) : path.moveTo(x, z)));
      this.roads.push({ path, w: WIDTH[rd.c], walk, y0, name: NAMED.has(rd.c) ? rd.name : '', pts });
    }
    // parks and water
    this.areas = [];
    for (const a of app.osm.areas) {
      const kind = a.c === 'water' ? 'water' : ['park', 'grass', 'pitch', 'wood', 'garden'].includes(a.c) ? 'park' : null;
      if (!kind) continue;
      const path = new Path2D();
      const rings = Array.isArray(a.p[0][0]) ? a.p : [a.p];
      for (const ring of rings) { ring.forEach(([x, z], i) => (i ? path.lineTo(x / S, z / S) : path.moveTo(x / S, z / S))); path.closePath(); }
      this.areas.push({ path, kind });
    }
    // a coarse grid of footprints for clicks
    this.cell = 60; this.grid = new Map();
    for (const it of this.recs) {
      const [x0, x1, z0, z1] = it.bb;
      for (let i = Math.floor(x0 / this.cell); i <= Math.floor(x1 / this.cell); i++)
        for (let j = Math.floor(z0 / this.cell); j <= Math.floor(z1 / this.cell); j++) {
          const k = i + ',' + j; if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(it);
        }
    }
  }

  // -------------------------------------------------------------- toggle --
  setActive(on) {
    this.active = on;
    this.cv.classList.toggle('hidden', !on);
    document.body.classList.toggle('blueprint-on', on);
    if (on) {
      // start over the part of the map the camera was looking at
      const t = this.app.controls?.target;
      if (t && Number.isFinite(t.x)) { this.view.cx = t.x; this.view.cz = t.z; }
      this.draw();
    }
  }

  // ------------------------------------------------------------- drawing --
  toScreen(x, z) { const v = this.view; return [(x - v.cx) * v.s + this.W / 2, (z - v.cz) * v.s + this.H / 2]; }
  toWorld(px, py) { const v = this.view; return [(px - this.W / 2) / v.s + v.cx, (py - this.H / 2) / v.s + v.cz]; }

  draw() {
    if (!this.active) return;
    const cv = this.cv, dpr = Math.min(devicePixelRatio || 1, 2);
    const W = innerWidth, H = innerHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    this.W = W; this.H = H;
    const ctx = this.ctx, v = this.view, year = this.app.clock.year;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = ctx.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
    g.addColorStop(0, C.bg0); g.addColorStop(1, C.bg1);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // the grid: 50 m and 250 m (or 100 m and 500 m when far out)
    const [wx0, wz0] = this.toWorld(0, 0), [wx1, wz1] = this.toWorld(W, H);
    const minor = v.s > 0.35 ? 50 : 100, major = minor * 5;
    for (const [step, col] of [[minor, C.grid], [major, C.grid2]]) {
      ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.beginPath();
      for (let x = Math.ceil(wx0 / step) * step; x < wx1; x += step) { const [px] = this.toScreen(x, 0); ctx.moveTo(Math.round(px) + 0.5, 0); ctx.lineTo(Math.round(px) + 0.5, H); }
      for (let z = Math.ceil(wz0 / step) * step; z < wz1; z += step) { const [, py] = this.toScreen(0, z); ctx.moveTo(0, Math.round(py) + 0.5); ctx.lineTo(W, Math.round(py) + 0.5); }
      ctx.stroke();
    }
    // the world in metres
    ctx.save();
    ctx.translate(W / 2, H / 2); ctx.scale(v.s, v.s); ctx.translate(-v.cx, -v.cz);
    const px = 1 / v.s;
    for (const a of this.areas) { ctx.fillStyle = a.kind === 'water' ? C.water : C.park; ctx.fill(a.path); }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const rd of this.roads) {
      if (year < rd.y0) continue;
      ctx.strokeStyle = rd.walk ? C.walk : C.road;
      ctx.lineWidth = Math.max(rd.w, (rd.walk ? 0.7 : 1.1) * px);
      ctx.stroke(rd.path);
    }
    // the neighbourhood west of Hemphill (schematic) while it stood
    ctx.lineWidth = 0.8 * px;
    for (const it of this.schem) if (standing(it.r, year)) { ctx.fillStyle = C.fill; ctx.fill(it.path); ctx.strokeStyle = C.lineCity; ctx.stroke(it.path); }
    // the buildings of the year
    const sel = this.app.state.selected;
    const inView = (bb) => bb[1] > wx0 - 50 && bb[0] < wx1 + 50 && bb[3] > wz0 - 50 && bb[2] < wz1 + 50;
    const live = [];
    for (const it of this.recs) {
      const r = it.r;
      if (!standing(r, year) || !inView(it.bb) || (this.app.cityHidden && !r.campus)) continue;
      live.push(it);
      ctx.fillStyle = r.campus ? (this.app.gtOn && !r.sanborn ? 'rgba(217, 189, 92, 0.55)' : C.fillCampus) : C.fill;
      ctx.fill(it.path, 'evenodd');
      const fresh = !r.undated && year - r.built < 1 && year >= r.built;
      ctx.strokeStyle = r.id === sel ? C.sel : fresh ? C.fresh : r.lost ? C.lost : r.campus ? C.line : C.lineCity;
      ctx.lineWidth = (r.id === sel ? 2.4 : r.campus ? 1.15 : 0.8) * px;
      if (r.lost) ctx.setLineDash([4 * px, 3 * px]);
      ctx.stroke(it.path);
      if (r.lost) ctx.setLineDash([]);
    }
    ctx.restore();
    // street names along the larger streets, when close enough to read
    if (v.s > 0.9) {
      ctx.font = '500 10.5px ui-monospace, SFMono-Regular, Menlo, monospace'; ctx.fillStyle = C.textDim; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const done = new Set();
      for (const rd of this.roads) {
        if (!rd.name || year < rd.y0 || done.has(rd.name)) continue;
        const p = rd.pts; if (p.length < 2) continue;
        const i = Math.floor((p.length - 1) / 2), a = p[i], b = p[i + 1];
        const [ax, ay] = this.toScreen(a[0], a[1]), [bx, by] = this.toScreen(b[0], b[1]);
        const mx = (ax + bx) / 2, my = (ay + by) / 2;
        if (mx < 0 || my < 0 || mx > W || my > H || Math.hypot(bx - ax, by - ay) < 40) continue;
        let ang = Math.atan2(by - ay, bx - ax); if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
        ctx.save(); ctx.translate(mx, my); ctx.rotate(ang); ctx.fillText(rd.name.replace(/ (Northwest|Northeast|Southwest|Southeast)$/, '').toUpperCase(), 0, -7); ctx.restore();
        done.add(rd.name);
      }
    }
    // names of the buildings, larger ones first, none overlapping
    const taken = [];
    const free = (x0, y0, x1, y1) => !taken.some((t) => x0 < t[2] && x1 > t[0] && y0 < t[3] && y1 > t[1]);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    live.sort((a, b) => (b.r.campus - a.r.campus) || b.r.area - a.r.area);
    for (const it of live) {
      const r = it.r;
      const name = r.name || '';
      if (!name || /^(yes|Building)$/.test(name)) continue;
      const pixArea = r.area * v.s * v.s;
      if (pixArea < (r.campus ? 700 : 2200)) continue;
      const [x, y] = this.toScreen(r.cx, r.cz);
      ctx.font = `${r.campus ? 600 : 500} ${r.campus ? 11.5 : 10.5}px system-ui, sans-serif`;
      const w = ctx.measureText(name).width;
      if (x < -w || x > W + w || y < 0 || y > H) continue;
      const box = [x - w / 2 - 3, y - 8, x + w / 2 + 3, y + 8];
      if (!free(...box)) continue;
      taken.push(box);
      ctx.fillStyle = r.lost ? C.lost : r.campus ? C.text : C.textDim;
      ctx.fillText(name, x, y);
    }
    this.titleBlock(ctx, W, H, year, live.length);
  }

  // a title block, a scale bar and a north arrow, as on a drawing
  titleBlock(ctx, W, H, year, n) {
    const v = this.view;
    const narrow = W < 640;
    const bx = narrow ? 10 : 14, by = narrow ? 112 : 118;
    ctx.save();
    ctx.strokeStyle = 'rgba(225, 240, 255, 0.7)'; ctx.fillStyle = 'rgba(8, 36, 66, 0.82)'; ctx.lineWidth = 1;
    const bw = narrow ? 170 : 220, bh = narrow ? 62 : 74;
    ctx.fillRect(bx, by, bw, bh); ctx.strokeRect(bx + 0.5, by + 0.5, bw, bh);
    ctx.fillStyle = C.text; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = `700 ${narrow ? 26 : 32}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillText(String(Math.floor(year)), bx + 10, by + (narrow ? 32 : 38));
    ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace'; ctx.fillStyle = C.textDim;
    ctx.fillText('GEORGIA TECH · PLAN', bx + 10, by + bh - 22);
    ctx.fillText(`${n.toLocaleString()} BUILDINGS IN VIEW`, bx + 10, by + bh - 9);
    // scale bar: a round length about 120 px long
    const target = 120 / v.s, steps = [10, 20, 50, 100, 200, 250, 500, 1000, 2000];
    const len = steps.find((s) => s >= target * 0.6) || 1000, L = len * v.s;
    const sx = W - L - (narrow ? 16 : 28), sy = H - (narrow ? 172 : 150);
    ctx.strokeStyle = C.text; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + L, sy); ctx.moveTo(sx, sy - 5); ctx.lineTo(sx, sy + 5); ctx.moveTo(sx + L, sy - 5); ctx.lineTo(sx + L, sy + 5); ctx.stroke();
    ctx.fillStyle = C.text; ctx.textAlign = 'center'; ctx.font = '600 11px ui-monospace, Menlo, monospace';
    ctx.fillText(len >= 1000 ? `${len / 1000} km` : `${len} m`, sx + L / 2, sy - 8);
    // north
    const nx = W - (narrow ? 30 : 44), ny = sy - 46;
    ctx.beginPath(); ctx.moveTo(nx, ny - 16); ctx.lineTo(nx + 7, ny + 8); ctx.lineTo(nx, ny + 3); ctx.lineTo(nx - 7, ny + 8); ctx.closePath(); ctx.fill();
    ctx.fillText('N', nx, ny - 22);
    ctx.restore();
  }

  // ----------------------------------------------------------- interaction --
  bind() {
    const cv = this.cv, pts = new Map();
    let moved = 0, last = null, pinch = null;
    const redraw = () => { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); }); };
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; last = [e.clientX, e.clientY];
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: this.view.s }; } });
    cv.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2 && pinch) {
        const [a, b] = [...pts.values()];
        this.zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (pinch.s * Math.hypot(a[0] - b[0], a[1] - b[1])) / pinch.d / this.view.s);
        moved += 10; redraw(); return;
      }
      const dx = e.clientX - last[0], dy = e.clientY - last[1]; last = [e.clientX, e.clientY];
      moved += Math.abs(dx) + Math.abs(dy);
      this.view.cx -= dx / this.view.s; this.view.cz -= dy / this.view.s; redraw();
    });
    const up = (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId); if (pts.size < 2) pinch = null;
      if (moved < 6 && pts.size === 0) this.click(e.clientX, e.clientY);
      if (pts.size === 1) last = [...pts.values()][0];
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); pinch = null; });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015)); redraw(); }, { passive: false });
    addEventListener('keydown', (e) => {
      if (!this.active || /INPUT|SELECT|TEXTAREA/.test(e.target?.tagName || '')) return;
      const k = 60 / this.view.s;
      if (e.code === 'ArrowLeft') this.view.cx -= k; else if (e.code === 'ArrowRight') this.view.cx += k;
      else if (e.code === 'ArrowUp') this.view.cz -= k; else if (e.code === 'ArrowDown') this.view.cz += k;
      else if (e.key === '+' || e.key === '=') this.view.s *= 1.25; else if (e.key === '-') this.view.s /= 1.25;
      else return;
      e.preventDefault(); redraw();
    });
  }
  zoomAt(px, py, f) {
    const [wx, wz] = this.toWorld(px, py);
    this.view.s = Math.min(12, Math.max(0.08, this.view.s * f));
    const [nx, nz] = this.toWorld(px, py);
    this.view.cx += wx - nx; this.view.cz += wz - nz;
  }
  click(px, py) {
    const [x, z] = this.toWorld(px, py), year = this.app.clock.year;
    const list = this.grid.get(Math.floor(x / this.cell) + ',' + Math.floor(z / this.cell)) || [];
    // isPointInPath applies the current transform to the path: test in world units, untransformed
    const ctx = this.ctx; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    const hits = list.filter((it) => standing(it.r, year) && (!this.app.cityHidden || it.r.campus) && ctx.isPointInPath(it.path, x, z, 'evenodd'));
    ctx.restore();
    if (!hits.length) { this.app.ui?.hideInfo?.(); this.app.state.selected = null; this.draw(); return; }
    hits.sort((a, b) => a.r.area - b.r.area);
    this.app.showRecord(hits[0].r);
    this.draw();
  }
}
