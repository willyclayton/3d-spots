// Directions on foot, the way you would walk between classes: pick where you
// start and where you are going (a building, a field, a lawn), the route is
// worked out on the campus walks and street sidewalks, drawn on the ground,
// and you can take it in street view at a brisk pace, looking round as you go.
import * as THREE from 'three';
import { standing } from './catalog.js';

// what a person walks on, and how much they prefer it (walks over sidewalks by streets)
const WALKABLE = { footway: 1, path: 1, pedestrian: 1, steps: 1.15, cycleway: 1.05, track: 1.2, living_street: 1.1, service: 1.15,
  residential: 1.2, unclassified: 1.2, tertiary: 1.25, tertiary_link: 1.25, secondary: 1.3, secondary_link: 1.3, primary: 1.35, primary_link: 1.35 };
const WALK_SPEED = 1.35;      // m/s, an ordinary walk between classes
// what to call a way with no name
const UNNAMED = { footway: 'the campus walk', path: 'the path', pedestrian: 'the plaza', steps: 'the steps', cycleway: 'the bike path', track: 'the track', service: 'the service drive' };
const short = (n) => n.replace(/ Northwest$/, ' NW').replace(/ Northeast$/, ' NE').replace(/ Southwest$/, ' SW').replace(/ Southeast$/, ' SE');
const COMPASS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];

class Heap {
  constructor() { this.a = []; }
  push(k, v) { const a = this.a; a.push([k, v]); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } }
    return top;
  }
  get size() { return this.a.length; }
}

export class Directions {
  constructor(app) {
    this.app = app;
    this.buildGraph();
    this.buildUI();
    this.line = null;
  }

  // ---------------------------------------------------------------- graph --
  buildGraph() {
    const S = this.app.osm.scale;
    const id = new Map(), X = [], Z = [], adj = [], names = [], nameId = new Map();
    const node = (p) => {
      const k = p[0] * 100003 + p[1];
      let i = id.get(k);
      if (i === undefined) { i = X.length; id.set(k, i); X.push(p[0] / S); Z.push(p[1] / S); adj.push([]); }
      return i;
    };
    for (const r of this.app.osm.roads) {
      const f = WALKABLE[r.c];
      if (!f) continue;
      const label = r.name ? short(r.name) : (UNNAMED[r.c] || 'the sidewalk');
      let ni = nameId.get(label);
      if (ni === undefined) { ni = names.length; nameId.set(label, ni); names.push(label); }
      for (let k = 0; k < r.p.length - 1; k++) {
        const a = node(r.p[k]), b = node(r.p[k + 1]);
        const L = Math.hypot(X[a] - X[b], Z[a] - Z[b]);
        adj[a].push(b, L * f, ni); adj[b].push(a, L * f, ni);
      }
    }
    this.X = X; this.Z = Z; this.adj = adj; this.names = names;
    // a grid of nodes, to find the nearest
    this.G = 30; this.grid = new Map();
    for (let i = 0; i < X.length; i++) {
      const k = `${Math.floor(X[i] / this.G)},${Math.floor(Z[i] / this.G)}`;
      if (!this.grid.has(k)) this.grid.set(k, []);
      this.grid.get(k).push(i);
    }
  }
  nearest(x, z) {
    const gx = Math.floor(x / this.G), gz = Math.floor(z / this.G);
    let best = -1, bd = Infinity;
    for (let r = 0; r < 8 && best < 0; r++) {
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        for (const n of this.grid.get(`${gx + i},${gz + j}`) || []) {
          const d = Math.hypot(this.X[n] - x, this.Z[n] - z);
          if (d < bd) { bd = d; best = n; }
        }
      }
      if (best >= 0 && bd < (r + 1) * this.G) break;
    }
    return best;
  }
  // the shortest walk (A*) from one spot to another: [[x, z], ...] and its length
  route(a, b) {
    const s = this.nearest(a.x, a.z), t = this.nearest(b.x, b.z);
    if (s < 0 || t < 0) return null;
    const { X, Z, adj } = this, n = X.length;
    const g = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), via = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    const h = (i) => Math.hypot(X[i] - X[t], Z[i] - Z[t]);
    const q = new Heap();
    g[s] = 0; q.push(h(s), s);
    while (q.size) {
      const [, u] = q.pop();
      if (done[u]) continue;
      done[u] = 1;
      if (u === t) break;
      const e = adj[u];
      for (let k = 0; k < e.length; k += 3) {
        const v = e[k], w = g[u] + e[k + 1];
        if (w < g[v]) { g[v] = w; from[v] = u; via[v] = e[k + 2]; q.push(w + h(v), v); }
      }
    }
    if (!done[t]) return null;
    const pts = [], way = [];
    for (let u = t; u >= 0; u = from[u]) { pts.push([X[u], Z[u]]); way.push(via[u]); }
    pts.reverse(); way.reverse();   // (from the walk nearest the door, to the walk nearest the door)
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return { pts, len, steps: this.steps(pts, way, [a.name, b.name]) };
  }
  // turn by turn: the ways walked, split where the walk turns, with the
  // buildings passed on the way (campus walks mostly have no names)
  steps(pts, way, ends = []) {
    // ~12 m pieces, so a kink in a walk is not taken for a turn
    const ch = [];
    let s0 = 0, L = 0;
    for (let i = 1; i < pts.length; i++) {
      L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const nm = this.names[way[i]] || 'the walk', next = i + 1 < pts.length ? this.names[way[i + 1]] || 'the walk' : null;
      if (L >= 12 || next !== nm || i === pts.length - 1) {
        const dx = pts[i][0] - pts[s0][0], dz = pts[i][1] - pts[s0][1], d = Math.hypot(dx, dz) || 1;
        ch.push({ name: nm, len: L, dir: [dx / d, dz / d], a: pts[s0], b: pts[i] });
        s0 = i; L = 0;
      }
    }
    const ang = (a, b) => Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]) * 180 / Math.PI;   // < 0: left (x east, z south)
    const legs = [];
    for (const c of ch) {
      const l = legs[legs.length - 1];
      if (l && l.name === c.name && Math.abs(ang(l.end, c.dir)) < 50) { l.len += c.len; l.end = c.dir; l.pts.push(c.b); }
      else legs.push({ name: c.name, len: c.len, start: c.dir, end: c.dir, pts: [c.a, c.b] });
    }
    // a few metres of something else between two stretches of one way: fold it in
    for (let i = legs.length - 2; i >= 1; i--) {
      if (legs[i].len < 30 && legs[i - 1].name === legs[i + 1].name && Math.abs(ang(legs[i - 1].end, legs[i + 1].start)) < 50) {
        legs[i - 1].len += legs[i].len + legs[i + 1].len; legs[i - 1].end = legs[i + 1].end; legs[i - 1].pts.push(...legs[i].pts, ...legs[i + 1].pts); legs.splice(i, 2);
      } else if (legs[i].len < 32) { legs[i - 1].len += legs[i].len; legs[i - 1].end = legs[i].end; legs[i - 1].pts.push(...legs[i].pts); legs.splice(i, 1); }
    }
    if (legs.length > 1 && legs[0].len < 40) { legs[1].len += legs[0].len; legs[1].start = legs[0].start; legs[1].pts.unshift(...legs[0].pts); legs.shift(); }
    // the last few short turns up to the door are one step
    let tail = 0, k = legs.length;
    while (k > 1 && legs[k - 1].len < 90 && tail + legs[k - 1].len < 220) { tail += legs[k - 1].len; k--; }
    const last = legs.length - k > 1 ? tail : 0;
    if (last) legs.length = k;
    // landmarks: named buildings beside the way
    // (with a name a visitor can read: not the Greek letters of a chapter house)
    const marks = (this.dest || this.destinations()).filter((d) => d.rec && d.rec.campus && !ends.includes(d.name) && /[A-Za-z]{3}/.test(d.name));
    const passed = new Set();
    const past = (leg) => {
      const out = [];
      for (const [x, z] of leg.pts) {
        // the biggest building close by
        let best = null, bd = 0;
        for (const d of marks) {
          const r = Math.sqrt(d.area) / 2 + 22, dd = Math.hypot(d.x - x, d.z - z);
          const sc = Math.sqrt(d.area) / (dd + 10);
          if (dd < r && sc > bd && !passed.has(d.name)) { bd = sc; best = d; }
        }
        if (best) { passed.add(best.name); out.push(best.name); }
      }
      return out.slice(0, 2);
    };
    const m = (L) => (L >= 1000 ? (L / 1000).toFixed(1) + ' km' : (Math.round(L / 10) * 10 || Math.round(L)) + ' m');
    const out = legs.map((l, i) => {
      const p = past(l), by = p.length ? `, past ${p.join(' and ')}` : '';
      if (!i) return `Head ${COMPASS[Math.round(((Math.atan2(l.start[0], -l.start[1]) * 180 / Math.PI + 360) % 360) / 45) % 8]} on ${l.name}${by} · ${m(l.len)}`;
      const t = ang(legs[i - 1].end, l.start), same = l.name === legs[i - 1].name;
      const turn = Math.abs(t) < 28 ? 'Continue onto' : Math.abs(t) > 150 ? 'Turn back onto' : Math.abs(t) < 60 ? `Bear ${t < 0 ? 'left' : 'right'}${same ? ', staying on' : ' onto'}` : `Turn ${t < 0 ? 'left' : 'right'}${same ? ', staying on' : ' onto'}`;
      return `${turn} ${l.name}${by} · ${m(l.len)}`;
    });
    if (last) out.push(`Then follow the walks to the door · ${m(last)}`);
    return out;
  }

  // -------------------------------------------------------- destinations --
  // buildings standing this year with names, and the named fields and lawns
  destinations() {
    const app = this.app, y = app.clock.year, S = app.osm.scale, out = new Map();
    for (const r of app.records) {
      if (r.partOf || r.hidden || !r.name || r.name === 'Building' || r.name === 'Church' || !standing(r, y)) continue;
      if (!r.campus && r.area < 400) continue;
      const k = r.name;
      if (!out.has(k) || r.area > out.get(k).area) out.set(k, { name: k, x: r.cx, z: r.cz, area: r.area, rec: r });
    }
    for (const a of app.osm.areas) {
      if (!a.name || !/field|bowl|lawn|green|quad|park|plaza/i.test(a.name)) continue;
      const ring = a.p[0]; let cx = 0, cz = 0;
      for (const [x, z] of ring) { cx += x / S / ring.length; cz += z / S / ring.length; }
      if (!out.has(a.name)) out.set(a.name, { name: a.name, x: cx, z: cz, area: 1 });
    }
    return [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
  }
  find(text) {
    const t = (text || '').trim().toLowerCase();
    if (!t) return null;
    const list = this.dest || this.destinations();
    return list.find((d) => d.name.toLowerCase() === t) || list.find((d) => d.name.toLowerCase().startsWith(t)) || list.find((d) => d.name.toLowerCase().includes(t)) || null;
  }

  // ------------------------------------------------------------------- UI --
  buildUI() {
    // in the toolbar, after the ways of moving
    const b = document.createElement('button');
    b.className = 'tool dir-btn'; b.id = 'dirBtn'; b.type = 'button'; b.title = 'Walking directions between buildings';
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.7 11.3 12.7 2.3a1 1 0 0 0-1.4 0l-9 9a1 1 0 0 0 0 1.4l9 9a1 1 0 0 0 1.4 0l9-9a1 1 0 0 0 0-1.4zM14 14.5V12h-4v3H8v-4a1 1 0 0 1 1-1h5V7.5l3.5 3.5-3.5 3.5z"/></svg><span><i class="lbl-lg">Directions</i><i class="lbl-sm">Route</i></span>';
    // the toolbar reads in the order a visitor uses it: Tour, Your years, Explore, Fly, Street
    // View, then Directions
    const tb = document.getElementById('modeSeg') || document.getElementById('tourBtn');
    if (tb) tb.after(b); else document.body.appendChild(b);
    const p = document.createElement('div');
    p.id = 'dirPanel'; p.className = 'panel dir-panel hidden'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Walking directions');
    p.innerHTML = `
      <div class="dir-head"><h3>Walking directions</h3><button class="icon-btn" id="dirClose" aria-label="Close">×</button></div>
      <label class="dir-row"><span class="dir-dot a"></span><input id="dirFrom" list="dirList" placeholder="From: a building or field" autocomplete="off"></label>
      <button class="dir-swap" id="dirSwap" type="button" title="Swap" aria-label="Swap start and end">⇅</button>
      <label class="dir-row"><span class="dir-dot b"></span><input id="dirTo" list="dirList" placeholder="To: a building or field" autocomplete="off"></label>
      <datalist id="dirList"></datalist>
      <div class="dir-out" id="dirOut"></div>
      <div class="dir-acts"><button class="btn" id="dirShow" type="button">Show route</button><button class="btn" id="dirRide" type="button" title="Ride it on a scooter, quickly">Ride ▸</button><button class="btn primary" id="dirGo" type="button">Walk it ▸</button></div>`;
    document.body.appendChild(p);
    this.panel = p;
    const $ = (i) => document.getElementById(i);
    const fill = () => {
      this.dest = this.destinations();
      $('dirList').innerHTML = this.dest.map((d) => `<option value="${d.name.replace(/"/g, '&quot;')}">`).join('');
    };
    b.addEventListener('click', () => { const on = p.classList.toggle('hidden'); if (!on) { fill(); setTimeout(() => $('dirFrom').focus(), 50); } });
    $('dirClose').addEventListener('click', () => { p.classList.add('hidden'); });
    $('dirSwap').addEventListener('click', () => { const a = $('dirFrom').value; $('dirFrom').value = $('dirTo').value; $('dirTo').value = a; });
    const plan = () => {
      const a = this.find($('dirFrom').value), c = this.find($('dirTo').value);
      if (!a || !c) {
        // a building of another year? say when it stood
        const t = ((!a ? $('dirFrom') : $('dirTo')).value || '').trim().toLowerCase(), y = Math.floor(this.app.clock.year);
        const other = t && this.app.records.find((r) => !r.partOf && r.name && !r.undated && r.name.toLowerCase().includes(t));
        $('dirOut').textContent = other ? `${other.name} is not standing in ${y} (${other.gone < 9999 ? `${other.built}–${other.gone}` : `from ${other.built}`}). Change the year, or choose another.`
          : !a ? 'Choose where you start (type a building or field).' : 'Choose where you are going.';
        return null;
      }
      $('dirFrom').value = a.name; $('dirTo').value = c.name;
      const r = this.route(a, c);
      if (!r) { $('dirOut').textContent = 'No route found on the walks.'; return null; }
      const min = Math.max(1, Math.round(r.len / WALK_SPEED / 60));
      const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
      $('dirOut').innerHTML = `<b>${min} min</b> on foot · ${r.len >= 1000 ? (r.len / 1000).toFixed(1) + ' km' : Math.round(r.len) + ' m'}`
        + `<ol class="dir-steps">${r.steps.map((t) => `<li>${esc(t)}</li>`).join('')}<li class="end">Arrive at ${esc(c.name)}</li></ol>`;
      this.show(r);
      return r;
    };
    $('dirShow').addEventListener('click', () => { const r = plan(); if (r) this.frame(r); });
    $('dirGo').addEventListener('click', () => { const r = plan(); if (r) { p.classList.add('hidden'); this.walk(r); } });
    $('dirRide').addEventListener('click', () => { const r = plan(); if (r && this.app.scooter) { p.classList.add('hidden'); this.app.scooter.ride(r); } });
    for (const i of ['dirFrom', 'dirTo']) $(i).addEventListener('keydown', (e) => { if (e.key === 'Enter') { const r = plan(); if (r) this.frame(r); } });
    // from a building's card
    this.to = (name) => { fill(); p.classList.remove('hidden'); $('dirTo').value = name; setTimeout(() => $('dirFrom').focus(), 50); };
  }

  // the route on the ground: a ribbon of moving chevrons
  show(r) {
    const app = this.app;
    if (this.line) { app.scene.remove(this.line); this.line.geometry.dispose(); }
    const pos = [], uv = [], idx = [];
    let s = 0;
    const P = [];
    for (let i = 0; i < r.pts.length; i++) {
      const [x, z] = r.pts[i];
      if (i) {
        const [px, pz] = r.pts[i - 1], L = Math.hypot(x - px, z - pz), n = Math.max(1, Math.ceil(L / 4));
        for (let k = 1; k < n; k++) P.push([px + ((x - px) * k) / n, pz + ((z - pz) * k) / n]);
      }
      P.push([x, z]);
    }
    // each point twice (one per side) with the sideways direction: the shader
    // sets the width from the distance to the camera, so the line reads from the
    // air and is a modest strip of dots underfoot
    const side = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      if (i) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      const y = app.terrain.heightAt(P[i][0], P[i][1]) + 0.25;
      for (const k of [-1, 1]) { pos.push(P[i][0], y, P[i][1]); uv.push(s, k); side.push(-dz * k, dx * k); }
      if (i) { const v = i * 2; idx.push(v - 2, v, v - 1, v - 1, v, v + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 2));
    g.setIndex(idx);
    this.U = { uTime: { value: 0 } };
    // Google-Maps-style walking dots: blue with a white rim, drifting along the way
    const m = new THREE.ShaderMaterial({
      uniforms: this.U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec2 aSide; varying vec2 vUv; varying float vW;
        void main() {
          vec3 p = position;
          float d = distance((modelMatrix * vec4(p, 1.0)).xyz, cameraPosition);
          vW = clamp(d * 0.006, 0.16, 9.0);     // (small underfoot, readable from the air)
          p.xz += aSide * vW;
          p.y += min(d * 0.002, 2.0);
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `uniform float uTime; varying vec2 vUv; varying float vW;
        void main() {
          float gap = 2.6;
          float u = (fract(vUv.x / (vW * gap) - uTime * 0.35) - 0.5) * gap;
          float r = length(vec2(u, vUv.y));
          float aa = fwidth(r) + 0.02;
          float dotA = 1.0 - smoothstep(0.92 - aa, 0.92, r);
          float core = 1.0 - smoothstep(0.66 - aa, 0.66, r);
          vec3 c = mix(vec3(1.0), vec3(0.1, 0.45, 0.98), core);
          // a faint band joins the dots so the way reads at a glance
          float band = (1.0 - smoothstep(0.35, 0.45, abs(vUv.y))) * 0.35;
          float a = max(dotA, band);
          if (a < 0.02) discard;
          gl_FragColor = vec4(mix(vec3(0.1, 0.45, 0.98), c, step(band, dotA)), a);
        }`,
    });
    this.line = new THREE.Mesh(g, m);
    this.line.renderOrder = 3; this.line.frustumCulled = false; this.line.name = 'route';
    app.scene.add(this.line);
    app.route = r;
  }
  clear() {
    if (this.line) { this.app.scene.remove(this.line); this.line.geometry.dispose(); this.line = null; }
    this.app.route = null;
  }
  // the whole route in view, from above
  frame(r) {
    const app = this.app;
    if (app.state.mode !== 'orbit') app.setMode('orbit');
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of r.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, R = Math.max(80, Math.hypot(x1 - x0, z1 - z0) / 2 + 40);
    const g = app.terrain.heightAt(cx, cz), d = R / Math.sin(THREE.MathUtils.degToRad(app.camera.fov) * 0.36);
    const pos = new THREE.Vector3(cx + d * 0.35, g + d * 0.85, cz + d * 0.4), tgt = new THREE.Vector3(cx, g, cz);
    // the panel covers the left of a wide screen: put the route in the space to its right
    const pw = this.panel && !this.panel.classList.contains('hidden') && innerWidth > 760 ? this.panel.offsetWidth + 16 : 0;
    if (pw) {
      const D = pos.distanceTo(tgt), w = 2 * D * Math.tan(THREE.MathUtils.degToRad(app.camera.fov) / 2) * app.camera.aspect;
      const right = new THREE.Vector3().subVectors(tgt, pos).cross(new THREE.Vector3(0, 1, 0)).normalize();
      const sh = right.multiplyScalar(-(pw / 2 / innerWidth) * w);
      pos.add(sh); tgt.add(sh);
    }
    app.flyTo(pos, tgt);
  }
  // take the route on foot, briskly (about six times walking pace), free to look round
  walk(r) {
    const app = this.app, [x, z] = r.pts[0];
    app.streetView?.enter(x, z);
    const pts = r.pts.slice(1).map(([px, pz]) => new THREE.Vector3(px, app.terrain.heightAt(px, pz), pz));
    // face the way the route goes
    const [nx, nz] = r.pts[Math.min(2, r.pts.length - 1)];
    app.walk.yaw = Math.atan2(-(nx - x), -(nz - z)); app.walk.apply();
    app.walk.autoWalk(pts, { speed: 8 }).then((done) => { if (done) { app.ui.toast?.('You have arrived'); this.clear(); } });
    app.ui.toast?.('Walking the route · drag to look round · any key or the joystick takes over');
  }
  update(dt) { if (this.U) this.U.uTime.value += dt; }
}
