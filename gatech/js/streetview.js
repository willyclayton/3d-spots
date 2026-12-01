// Street view, the Google Maps way: Buzz waits in the corner; drag him onto
// the campus (the walks light up while you carry him) and you are standing
// there at eye level. In street view: drag to look round, click the ground to
// walk there, click a building to read about it; a little map shows where you
// are; Esc or Buzz's button takes you back to the map where you were.
import * as THREE from 'three';
import { standing } from './catalog.js';
import { ROADU } from './roads.js';

// Buzz: a cheerful yellow jacket (an original drawing, not the university's mark)
export const BUZZ_SVG = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <ellipse cx="44" cy="40" rx="11" ry="7.5" transform="rotate(28 44 40)" fill="#f2b81f" stroke="#111" stroke-width="1.6"/>
  <path d="M38 33.5l4.6 13M43.5 35.5l3.8 11.5M49 38.5l2 7" stroke="#111" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M53.5 45.5l5 5" stroke="#111" stroke-width="2" stroke-linecap="round"/>
  <ellipse cx="38" cy="20" rx="9" ry="5" transform="rotate(-25 38 20)" fill="#e8f2ff" fill-opacity=".9" stroke="#7d8da3" stroke-width="1"/>
  <ellipse cx="44" cy="24" rx="7" ry="4" transform="rotate(-5 44 24)" fill="#e8f2ff" fill-opacity=".85" stroke="#7d8da3" stroke-width="1"/>
  <path d="M27 30c-1 8 0 14 2 20" stroke="#111" stroke-width="5" stroke-linecap="round"/>
  <path d="M33 31c2 7 2 13 1 19" stroke="#111" stroke-width="5" stroke-linecap="round"/>
  <ellipse cx="28" cy="53" rx="5" ry="2.6" fill="#111"/><ellipse cx="36" cy="53" rx="5" ry="2.6" fill="#111"/>
  <path d="M24 53h7M32 53h7" stroke="#fff" stroke-width="1"/>
  <rect x="22" y="22" width="16" height="12" rx="5" fill="#111"/>
  <path d="M23 25c-5 3-7 7-7 11M37 25c4 2 6 5 7 8" stroke="#f2b81f" stroke-width="4.2" stroke-linecap="round"/>
  <circle cx="15.5" cy="37" r="2.6" fill="#fff" stroke="#111" stroke-width="1"/><circle cx="44" cy="34" r="2.6" fill="#fff" stroke="#111" stroke-width="1"/>
  <circle cx="29" cy="13" r="10.5" fill="#f2b81f" stroke="#111" stroke-width="1.6"/>
  <circle cx="24.5" cy="12" r="4.2" fill="#2b2b2b"/><circle cx="33.5" cy="12" r="4.2" fill="#2b2b2b"/>
  <circle cx="23.5" cy="11" r="1.3" fill="#fff"/><circle cx="32.5" cy="11" r="1.3" fill="#fff"/>
  <path d="M25.5 18.5q3.5 2.4 7 0" stroke="#111" stroke-width="1.3" fill="none" stroke-linecap="round"/>
  <path d="M25 3.5Q22 -1 18 1M33 3.5Q36 -1 40 1" stroke="#111" stroke-width="1.4" fill="none" stroke-linecap="round"/>
</svg>`;

export class StreetView {
  constructor(app) {
    this.app = app;
    this.ray = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    // the target under the pointer: a ring on the ground (green where you can stand)
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.85, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x7fd3ff, transparent: true, opacity: 0.85, depthWrite: false }));
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.55, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x7fd3ff, transparent: true, opacity: 0.25, depthWrite: false }));
    this.cursor = new THREE.Group(); this.cursor.add(ring, dot); this.cursor.visible = false; this.cursor.renderOrder = 5;
    this.cursorMats = [ring.material, dot.material];
    app.scene.add(this.cursor);
    this.buildUI();
    this.bindWalk();
    this.minimap = new MiniMap(app);
  }

  // ------------------------------------------------------------- Buzz --
  buildUI() {
    const b = document.createElement('button');
    b.id = 'buzzBtn'; b.className = 'buzz-btn'; b.type = 'button';
    b.title = 'Drag Buzz onto the campus to stand there (street view)';
    b.setAttribute('aria-label', 'Street view: drag Buzz onto the map, or press to stand where you are looking');
    b.innerHTML = BUZZ_SVG + '<span class="buzz-x" aria-hidden="true">×</span><span class="buzz-label">Street view</span>';
    document.body.appendChild(b);
    this.btn = b;
    const ghost = document.createElement('div');
    ghost.className = 'buzz-ghost hidden'; ghost.innerHTML = BUZZ_SVG;
    document.body.appendChild(ghost);
    this.ghost = ghost;
    let drag = null;
    b.addEventListener('pointerdown', (e) => {
      this.downMode = this.app.state.mode;
      if (this.app.state.mode === 'walk') return;                // the button leaves street view
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    });
    b.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      if (!drag.moved) this.startDrag();
      drag.moved = true;
      this.dragMove(e.clientX, e.clientY);
    });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const was = drag; drag = null;
      if (was.moved) this.drop(e.clientX, e.clientY);
      else this.app.state.mode === 'walk' ? null : this.dropAtCentre();
    };
    b.addEventListener('pointerup', end);
    b.addEventListener('pointercancel', (e) => { if (drag) { drag = null; this.endDrag(); } });
    // (only a press that began in street view leaves it: the click that ends a drop does not)
    b.addEventListener('click', () => { if (this.app.state.mode === 'walk' && this.downMode === 'walk') this.exit(); });
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.app.state.mode === 'walk' && !document.pointerLockElement) this.exit();
    });
  }

  startDrag() {
    document.body.classList.add('buzz-dragging');
    this.ghost.classList.remove('hidden');
    ROADU.uHi.value = 1;           // the walks light up, as the streets with imagery do on a map
  }
  endDrag() {
    document.body.classList.remove('buzz-dragging');
    this.ghost.classList.add('hidden');
    this.cursor.visible = false;
    ROADU.uHi.value = 0;
  }
  dragMove(x, y) {
    this.ghost.style.transform = `translate(${x - 26}px, ${y - 58}px) rotate(${Math.sin(performance.now() / 160) * 6}deg)`;
    const t = this.pick(x, y);
    this.showCursor(t);
  }

  // the spot under a screen point: on the ground, outside the buildings standing this year
  pick(cx, cy) {
    const app = this.app, el = app.renderer.domElement, r = el.getBoundingClientRect();
    if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return null;
    this.ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, app.camera);
    this.ray.far = 5000;
    const g = this.ray.intersectObject(app.ground, false)[0];
    const hits = this.ray.intersectObject(app.bmesh, false);
    const y = app.clock.year;
    let bhit = null;
    for (const h of hits) {
      if (g && h.distance > g.distance + 1) break;
      const c = app.records[app.triRec[h.faceIndex]];
      if (c && standing(c, y)) { bhit = { rec: c.partOf ? app.records.find((q) => q.id === c.partOf) || c : c, point: h.point }; break; }
    }
    const p = bhit ? bhit.point : g?.point;
    if (!p) return null;
    const spot = this.standAt(p.x, p.z);
    return spot ? { ...spot, rec: bhit?.rec || null, raw: p } : null;
  }
  // the nearest place a person can stand (dropped on a roof: the pavement outside)
  standAt(x, z) {
    const app = this.app;
    for (let r = 0; r <= 40; r += 2) {
      const n = r ? Math.max(8, Math.round(r * 1.6)) : 1;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        const py = app.terrain.heightAt(px, pz);
        if (app.world.fits(px, pz, py)) return { x: px, y: py, z: pz, moved: r > 0 };
      }
    }
    return null;
  }
  showCursor(t, ok = true) {
    if (!t) { this.cursor.visible = false; return; }
    this.cursor.visible = true;
    this.cursor.position.set(t.x, t.y + 0.15, t.z);
    const col = ok ? (t.moved ? 0xffd166 : 0x7fd3ff) : 0xff6b6b;
    for (const m of this.cursorMats) m.color.setHex(col);
    // a bigger ring further away, so it stays visible from above
    const d = this.app.camera.position.distanceTo(this.cursor.position);
    this.cursor.scale.setScalar(Math.max(1, d / 60));
  }

  drop(cx, cy) {
    const t = this.pick(cx, cy);
    this.endDrag();
    if (!t) { this.app.ui.toast?.('Drop Buzz on the campus to stand there'); return; }
    this.enter(t.x, t.z);
  }
  dropAtCentre() {
    this.app.camera.updateMatrixWorld();      // (the view may have moved since the last frame)
    const r = this.app.renderer.domElement.getBoundingClientRect();
    const t = this.pick(r.left + r.width / 2, r.top + r.height / 2);
    if (t) this.enter(t.x, t.z);
    else this.app.ui.toast?.('Drag Buzz onto the campus to stand there');
  }

  enter(x, z) {
    const app = this.app;
    // remember the map view to come back to
    if (app.state.mode !== 'walk') this.saved = { cam: app.camera.position.clone(), target: app.controls.target.clone() };
    // face the way the map was looking
    const fwd = new THREE.Vector3().subVectors(app.controls.target, app.camera.position).setY(0);
    const yawDeg = fwd.lengthSq() > 1e-6 ? THREE.MathUtils.radToDeg(Math.atan2(-fwd.x, -fwd.z)) : 0;
    app.ui.hideInfo?.();
    if (app.blueprint?.active) app.toggleBlueprint(false);
    app._svBusy = true;           // (the site's setMode would send a walk back here)
    try { app.walkFrom(new THREE.Vector3(x, 0, z), -yawDeg); } finally { app._svBusy = false; }
    app.walk.pitch = 0.02; app.walk.apply();
    document.body.classList.add('street-view');
    app.ui.toast?.(matchMedia('(pointer: coarse)').matches
      ? 'Street view: drag to look round · tap the ground to walk there · tap a building to read about it · Buzz to go back'
      : 'Street view: drag to look round · click the ground to walk there · click a building to read about it · Esc to go back');
  }

  exit() {
    const app = this.app;
    const feet = app.walk.feet.clone();
    app._svBusy = true;
    try { app.setMode('orbit'); } finally { app._svBusy = false; }
    document.body.classList.remove('street-view');
    this.cursor.visible = false;
    // back to the map, over the spot you were standing on
    if (this.saved) {
      const off = this.saved.cam.clone().sub(this.saved.target);
      app.controls.target.copy(feet);
      app.camera.position.copy(feet).add(off.setLength(Math.min(off.length(), 420)));
      app.controls.update();
    }
  }

  // ------------------------------------------------- moving in street view --
  bindWalk() {
    const app = this.app, el = app.renderer.domElement;
    app.walk.lockOnClick = false;              // drag to look; a click walks you there
    let down = null;
    el.addEventListener('pointerdown', (e) => { if (app.state.mode === 'walk' && e.button === 0) down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    el.addEventListener('pointerup', (e) => {
      if (!down || app.state.mode !== 'walk') { down = null; return; }
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t;
      down = null;
      if (moved > 6 || dt > 600) return;        // that was a look round
      const t = this.pick(e.clientX, e.clientY);
      if (!t) return;
      if (t.rec && !t.moved) { app.showRecord(t.rec); return; }
      if (t.rec) { app.showRecord(t.rec); return; }
      this.goTo(t);
    });
    el.addEventListener('pointermove', (e) => {
      if (app.state.mode !== 'walk' || e.pointerType === 'touch' || document.pointerLockElement) { if (app.state.mode !== 'walk' && !document.body.classList.contains('buzz-dragging')) this.cursor.visible = false; return; }
      const t = this.pick(e.clientX, e.clientY);
      this.showCursor(t && !t.rec ? t : null);
      el.style.cursor = t?.rec ? 'pointer' : '';
    });
    el.addEventListener('pointerleave', () => { if (app.state.mode === 'walk') this.cursor.visible = false; });
    // (double-click to fly closer is the shell's own)
  }
  // glide to a spot on the ground (a quick walk, turning to face where you go)
  goTo(t) {
    const app = this.app, f = app.walk.feet;
    const d = Math.hypot(t.x - f.x, t.z - f.z);
    if (d < 0.8) return;
    app.walk.autoWalk([new THREE.Vector3(t.x, t.y, t.z)], { speed: Math.min(14, Math.max(4, d / 1.6)) });
  }

  update(dt) {
    const app = this.app;
    const sv = app.state.mode === 'walk';
    if (this.btn) this.btn.classList.toggle('exit', sv);
    if (this.btn) this.btn.title = sv ? 'Back to the map (Esc)' : 'Drag Buzz onto the campus to stand there (street view)';
    if (!sv && document.body.classList.contains('street-view')) document.body.classList.remove('street-view');
    if (sv && !document.body.classList.contains('street-view')) document.body.classList.add('street-view');
    this.minimap.update(dt, sv);
  }
}

// A small map in the corner while in street view: the buildings standing this
// year round you, the walks and streets, you and the way you face. Click it
// to go to that spot.
class MiniMap {
  constructor(app) {
    this.app = app;
    const c = document.createElement('canvas');
    c.id = 'miniMap'; c.className = 'mini-map hidden';
    c.title = 'Click to go there';
    document.body.appendChild(c);
    this.cv = c;
    this.t = 0;
    this.R = 110;                // metres from the centre to the edge
    c.addEventListener('click', (e) => {
      const r = c.getBoundingClientRect();
      const u = (e.clientX - r.left) / r.width - 0.5, v = (e.clientY - r.top) / r.height - 0.5;
      const yaw = app.walk.yaw, f = app.walk.feet;
      // map up is the way you face
      const dx = u * 2 * this.R, dz = v * 2 * this.R;
      const c0 = Math.cos(yaw), s0 = Math.sin(yaw);
      const x = f.x + dx * c0 + dz * s0, z = f.z - dx * s0 + dz * c0;
      const sv = app.streetView, t = sv.standAt(x, z);
      if (t) sv.goTo(t);
    });
  }
  update(dt, on) {
    this.cv.classList.toggle('hidden', !on);
    if (!on) return;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.08;
    const app = this.app, bp = app.blueprint;
    if (!bp?.recs) return;
    const c = this.cv, dpr = Math.min(2, devicePixelRatio || 1);
    const W = c.clientWidth, H = c.clientHeight;
    if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const g = c.getContext('2d');
    const f = app.walk.feet, yaw = app.walk.yaw, year = app.clock.year;
    const k = (W / 2) / this.R;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.save();
    g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 1, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#dfe6d3'; g.fillRect(0, 0, W, H);
    // the world turned so that the way you face is up
    g.translate(W / 2, H / 2); g.scale(k, k); g.rotate(yaw); g.translate(-f.x, -f.z);
    const R2 = this.R * 1.5;
    for (const a of bp.areas) { g.fillStyle = a.kind === 'water' ? '#a9cbe0' : '#c4d7ac'; g.fill(a.path); }
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const rd of bp.roads) {
      if (rd.y0 && year < rd.y0) continue;
      const p = rd.pts[0];
      if (Math.abs(p[0] - f.x) > R2 + 400 || Math.abs(p[1] - f.z) > R2 + 400) continue;
      g.strokeStyle = rd.walk ? '#ffffff' : '#9aa1a8'; g.lineWidth = rd.walk ? Math.max(rd.w, 2.2) : rd.w;
      g.stroke(rd.path);
    }
    for (const it of bp.recs) {
      const [x0, x1, z0, z1] = it.bb;
      if (x1 < f.x - R2 || x0 > f.x + R2 || z1 < f.z - R2 || z0 > f.z + R2) continue;
      if (!standing(it.r, year)) continue;
      g.fillStyle = it.r.campus ? '#b98b5c' : '#a7a29a';
      g.fill(it.path);
    }
    // the route being walked
    if (app.route) {
      g.strokeStyle = 'rgba(30,120,230,0.9)'; g.lineWidth = 4 / k; g.setLineDash([]);
      g.beginPath(); app.route.pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke();
    }
    g.restore();
    // you, facing up
    g.fillStyle = 'rgba(30,120,230,0.22)';
    g.beginPath(); g.moveTo(W / 2, H / 2); g.arc(W / 2, H / 2, W * 0.3, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); g.closePath(); g.fill();
    g.fillStyle = '#1e78e6'; g.strokeStyle = '#fff'; g.lineWidth = 2;
    g.beginPath(); g.arc(W / 2, H / 2, 6, 0, Math.PI * 2); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 1, 0, Math.PI * 2); g.stroke();
    // north
    g.save(); g.translate(W / 2, H / 2); g.rotate(yaw);
    g.fillStyle = '#c0392b'; g.font = 'bold 11px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('N', 0, -(W / 2 - 11));
    g.restore();
  }
}
