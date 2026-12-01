// Ride a scooter: along a set of walking directions, or round the campus on a
// loop past its landmarks. Quick (about 25 km/h) but the view is free: drag to
// look round, and it turns back to the road ahead after a moment. The scooter
// (deck, stem and handlebar) stays pointing the way it rolls; as you pass a
// named building its name and year come up, with the side it is on.
import * as THREE from 'three';
import { standing } from './catalog.js';

const SPEED = 7;          // m/s
const EYE = 1.85;         // standing on the deck

// the loop: Tech Tower, the Hill, Tech Green, the library, Clough Commons,
// Klaus, the Student Center, Bobby Dodd Stadium, and back
const LOOP = ['Tech Tower', 'Tech Green', 'Price Gilbert Library', 'Clough Commons', 'Klaus Advanced Computing Building', 'Student Center', 'Bill Moore Student Success Center', 'Tech Tower'];

function scooterMesh() {
  const g = new THREE.Group(); g.name = 'scooter';
  const dark = new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.6, metalness: 0.3 });
  const alu = new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.35, metalness: 0.7 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xb3a369, roughness: 0.4, metalness: 0.4 });
  // (the rider stands at the back of the deck, under the camera: the scooter reaches forward
  // from there, its bar where a rider sees it at the foot of the view)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.05, 0.62), dark); deck.position.set(0, 0.12, -0.42);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.015, 0.54), gold); trim.position.set(0, 0.15, -0.42);
  const wheel = (z) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 20).rotateZ(Math.PI / 2), dark); w.position.set(0, 0.1, z); return w; };
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.08, 10), alu);
  stem.position.set(0, 0.68, -0.8); stem.rotation.x = 0.06;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.52, 10).rotateZ(Math.PI / 2), alu); bar.position.set(0, 1.22, -0.83);
  const grip = (x) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.11, 10).rotateZ(Math.PI / 2), dark); m.position.set(x, 1.22, -0.83); return m; };
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.014, 0.055), new THREE.MeshStandardMaterial({ color: 0x0b2a4a, emissive: 0x16466f, emissiveIntensity: 0.6 }));
  screen.position.set(0, 1.245, -0.82); screen.rotation.x = 0.5;
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4d6, emissiveIntensity: 1 }));
  lamp.position.set(0, 1.05, -0.87);
  g.add(deck, trim, wheel(-0.12), wheel(-0.8), stem, bar, grip(-0.26), grip(0.26), screen, lamp);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  return g;
}

// round the corners of a route (two passes of Chaikin), then even steps of about 1.5 m
function smooth(pts) {
  let p = pts.map(([x, z]) => [x, z]);
  for (let k = 0; k < 2; k++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1];
      q.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]);
    }
    q.push(p[p.length - 1]); p = q;
  }
  const out = [p[0]];
  let carry = 0;
  for (let i = 1; i < p.length; i++) {
    const [ax, az] = p[i - 1], [bx, bz] = p[i], L = Math.hypot(bx - ax, bz - az);
    let t = 1.5 - carry;
    while (t < L) { out.push([ax + ((bx - ax) * t) / L, az + ((bz - az) * t) / L]); t += 1.5; }
    carry = L - (t - 1.5);
  }
  out.push(p[p.length - 1]);
  return out;
}

export class Scooter {
  constructor(app) {
    this.app = app;
    this.mesh = scooterMesh(); this.mesh.visible = false;
    app.scene.add(this.mesh);
    this.heading = 0; this.active = false;
    this.cap = document.createElement('div'); this.cap.className = 'ride-cap'; this.cap.setAttribute('aria-live', 'polite');
    document.body.appendChild(this.cap);
    // the ride's controls: pause, how fast (remembered), the time left, and the way out. No
    // steering: the scooter follows the route; the view is free (drag to look round)
    try { this.k = +(localStorage.getItem('ride-speed') || 1) || 1; } catch (e) { this.k = 1; }
    const bar = this.bar = document.createElement('div');
    bar.className = 'ride-bar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Ride');
    bar.innerHTML = `<button class="rb-pause" type="button" aria-label="Pause the ride">❚❚</button>
      <div class="rb-speed" role="radiogroup" aria-label="Speed">${[1, 2, 4].map((k) => `<button type="button" role="radio" data-k="${k}">${k}×</button>`).join('')}</div>
      <span class="rb-left" aria-live="off"></span>
      <button class="rb-end" type="button">End</button>`;
    document.body.appendChild(bar);
    const sync = () => bar.querySelectorAll('.rb-speed button').forEach((b) => { const on = +b.dataset.k === this.k; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    sync();
    bar.querySelector('.rb-speed').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      this.k = +b.dataset.k; sync();
      try { localStorage.setItem('ride-speed', String(this.k)); } catch (err) { /* private mode */ }
      if (app.walk.auto) app.walk.auto.speed = SPEED * this.k;
    });
    bar.querySelector('.rb-pause').addEventListener('click', (e) => {
      const W = app.walk; W.paused = !W.paused;
      e.currentTarget.textContent = W.paused ? '▶' : '❚❚';
      e.currentTarget.setAttribute('aria-label', W.paused ? 'Go on' : 'Pause the ride');
    });
    bar.querySelector('.rb-end').addEventListener('click', () => { this.stop(); app.streetView?.exit(); });
    this.buildMenu();
  }

  // the Tour button offers the tours: the highlights, the full history, the scooter loop, Bobby Dodd
  buildMenu() {
    const app = this.app, btn = document.getElementById('tourBtn');
    if (!btn) return;
    const fresh = btn.cloneNode(true); btn.replaceWith(fresh);      // (drop the default handler)
    const m = document.createElement('div'); m.id = 'tourMenu'; m.className = 'panel tour-menu hidden'; m.setAttribute('role', 'menu');
    m.innerHTML = `
      <button role="menuitem" data-t="history"><b>Quick tour: the highlights</b><span>Tech Tower to Tech Square, about a minute and a half</span></button>
      <button role="menuitem" data-t="full"><b>Full history tour</b><span>Era by era, 1885 to today, about three minutes</span></button>
      <button role="menuitem" data-t="ride"><b>Ride a scooter</b><span>A quick loop past the landmarks; drag to look round</span></button>
      <button role="menuitem" data-t="stadium"><b>Bobby Dodd Stadium</b><span>Grant Field, stand by stand</span></button>`;
    document.body.appendChild(m);
    const close = () => m.classList.add('hidden');
    fresh.addEventListener('click', (e) => {
      e.stopPropagation();
      if (app.tour.active) { app.tour.stop(); return; }
      if (this.active) { this.stop(); return; }
      const r = fresh.getBoundingClientRect();
      m.style.left = Math.max(8, Math.min(innerWidth - 300, r.left)) + 'px';
      // (above the year bar, which nothing may cover)
      const yb = document.getElementById('yearBar')?.getBoundingClientRect();
      m.style.bottom = (innerHeight - Math.min(r.top, yb && yb.height ? yb.top : r.top) + 10) + 'px';
      m.classList.toggle('hidden');
    });
    addEventListener('pointerdown', (e) => { if (!m.contains(e.target) && e.target !== fresh) close(); });
    m.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      close();
      if (b.dataset.t === 'history') app.tour.start();
      else if (b.dataset.t === 'full') app.startFullTour?.();
      else if (b.dataset.t === 'stadium') app.startStadiumTour?.();
      else this.loop();
    });
  }

  // the campus loop, worked out on the walks from the landmarks' doors
  loop() {
    const D = this.app.directions;
    if (!D) return;
    D.dest = D.destinations();
    const stops = LOOP.map((n) => D.find(n)).filter(Boolean);
    let pts = [];
    for (let i = 0; i < stops.length - 1; i++) {
      const r = D.route(stops[i], stops[i + 1]);
      if (r) pts = pts.concat(pts.length ? r.pts.slice(1) : r.pts);
    }
    if (pts.length < 2) { this.app.ui.toast?.('No route for the ride this year'); return; }
    this.ride({ pts }, 'Riding round campus · drag to look round · choose the speed below');
  }

  // ride a route ({ pts: [[x, z], ...] })
  ride(route, hint = 'Riding · drag to look round · choose the speed below') {
    const app = this.app, W = app.walk;
    if (!W || !app.streetView) return;
    const P = smooth(route.pts);
    const [x, z] = P[0];
    app.streetView.enter(x, z);
    W.eye = EYE; W.eyeCur = EYE; W.ride = true; W.ridePitch = -0.13;
    // a wider view on wheels: the bar in sight, and the sense of speed
    this.fov = app.camera.fov; app.camera.fov = 68; app.camera.updateProjectionMatrix();
    const [nx, nz] = P[Math.min(4, P.length - 1)];
    W.yaw = Math.atan2(-(nx - x), -(nz - z)); W.apply();
    this.heading = W.yaw; this.last = W.feet.clone();
    this.active = true; this.mesh.visible = true; this.seen = new Set();
    document.body.classList.add('riding');
    const pts = P.slice(1).map(([px, pz]) => new THREE.Vector3(px, app.terrain.heightAt(px, pz), pz));
    // the distance left from each point to the end (for the time left)
    this.rest = new Float32Array(pts.length + 1);
    for (let i = pts.length - 2; i >= 0; i--) this.rest[i] = this.rest[i + 1] + Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
    this.pts = pts;
    W.paused = false;
    const pb = this.bar.querySelector('.rb-pause'); pb.textContent = '❚❚'; pb.setAttribute('aria-label', 'Pause the ride');
    W.autoWalk(pts, { speed: SPEED * this.k }).then((done) => { this.stop(); if (done) { app.ui.toast?.('End of the ride'); app.directions?.clear(); } });
    app.ui.toast?.(hint);
  }

  stop() {
    if (!this.active) return;
    const W = this.app.walk;
    this.active = false; this.mesh.visible = false;
    W.eye = 1.62; W.ride = false; W.ridePitch = 0; W.paused = false;
    if (this.fov) { this.app.camera.fov = this.fov; this.app.camera.updateProjectionMatrix(); this.fov = 0; }
    if (W.auto) W.cancelAuto(false);
    this.cap.classList.remove('on');
    document.body.classList.remove('riding');
  }

  update(dt) {
    if (!this.active) return;
    const app = this.app, W = app.walk;
    if (app.state.mode !== 'walk') { this.stop(); return; }
    // the scooter under the rider, turned the way it rolls
    const f = W.feet, dx = f.x - this.last.x, dz = f.z - this.last.z;
    if (dx * dx + dz * dz > 1e-4) {
      const want = Math.atan2(-dx, -dz);
      let d = want - this.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.heading += d * Math.min(1, dt * 6);
    }
    this.last.copy(f);
    // the time left, at this speed
    if (W.auto && this.pts) {
      const i = Math.min(W.auto.i, this.pts.length - 1), p = this.pts[i];
      const left = (Math.hypot(p.x - f.x, p.z - f.z) + this.rest[i]) / (SPEED * this.k);
      const t = Math.max(0, Math.round(left));
      const txt = W.paused ? 'Paused' : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} left`;
      if (txt !== this.leftTxt) { this.leftTxt = txt; this.bar.querySelector('.rb-left').textContent = txt; }
    }
    this.mesh.position.set(f.x, (W.viewY ?? f.y), f.z);
    this.mesh.rotation.y = this.heading;
    // the buildings going by: name, year, and which side
    this.capT = (this.capT || 0) - dt;
    if (this.capT <= 0) {
      this.capT = 0.4;
      const y = app.clock.year, fx = -Math.sin(this.heading), fz = -Math.cos(this.heading);
      let best = null, bd = Infinity;
      for (const r of app.records) {
        if (!r.campus || r.partOf || !r.name || r.name === 'Building' || this.seen.has(r.name) || !standing(r, y)) continue;
        const ex = r.cx - f.x, ez = r.cz - f.z, d = Math.hypot(ex, ez);
        const reach = Math.sqrt(r.area) / 2 + 18;
        if (d > reach || d > 70) continue;
        // alongside or just ahead, not behind
        if ((ex * fx + ez * fz) / (d || 1) < -0.2) continue;
        if (d - reach < bd) { bd = d - reach; best = { r, side: fx * ez - fz * ex > 0 ? 'right' : 'left' }; }
      }
      if (best) {
        this.seen.add(best.r.name);
        const yr = best.r.undated ? '' : ` · ${best.r.yt || best.r.built}`;
        this.cap.innerHTML = `<span class="side">On your ${best.side}</span><b></b><span class="yr"></span>`;
        this.cap.querySelector('b').textContent = best.r.name;
        this.cap.querySelector('.yr').textContent = yr;
        this.cap.classList.add('on');
        clearTimeout(this.capHide); this.capHide = setTimeout(() => this.cap.classList.remove('on'), 3200);
      }
    }
  }
}
