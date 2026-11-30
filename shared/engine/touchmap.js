// Map gestures for touch screens, as in a maps app (instead of OrbitControls'
// one finger to orbit, which on a phone makes the map hard to move about):
//   - one finger drags the ground: the spot under the finger stays under it,
//     and a flick glides on and slows;
//   - two fingers pinch to zoom where they are, twist to turn the map, and
//     move it along with them; dragged up or down together they tilt it;
//   - a two-finger tap zooms out (a double tap, handled by the shell, zooms in).
// Taps are left to the page (picking a building, a label): only movement is
// taken. The mouse keeps OrbitControls. Used in map (orbit) mode only.
import * as THREE from 'three';

const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const ray = new THREE.Raycaster();
const v2 = new THREE.Vector2(), hit = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

export class TouchMap {
  constructor(app) {
    this.app = app;
    const dom = this.dom = app.renderer.domElement;
    this.pts = new Map();          // pointerId -> { x, y }
    this.vel = new THREE.Vector3(); // glide after a flick (m/s, on the ground)
    this.g = null;                 // the gesture in progress
    this.moved = 0;
    // touches reach this before OrbitControls (a capturing listener on the parent runs first):
    // in map mode they are ours, and the controls ignore them
    dom.parentElement.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' || e.target !== dom || app.state.mode !== 'orbit') return;
      app.controls.enabled = false;
    }, true);
    dom.addEventListener('pointerdown', (e) => this.down(e));
    dom.addEventListener('pointermove', (e) => this.move(e));
    dom.addEventListener('pointerup', (e) => this.up(e));
    dom.addEventListener('pointercancel', (e) => this.up(e));
    // a mouse gets the controls back
    // (in map mode only: walking and flying keep the controls off)
    dom.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && app.state.mode === 'orbit') app.controls.enabled = true; }, true);
    // the first time on a touch screen: how to move about (once; remembered in this browser)
    if (matchMedia('(pointer: coarse)').matches) {
      let seen = false;
      try { seen = localStorage.getItem('touchmap-hint') === '1'; localStorage.setItem('touchmap-hint', '1'); } catch (e) { /* private mode */ }
      if (!seen) setTimeout(() => app.ui?.toast?.('Drag to move · pinch to zoom · twist to turn · two fingers up to tilt', 6000), 1500);
    }
  }
  get on() { return this.app.state.mode === 'orbit' && !this.app.state.section; }

  // the ground (a level plane at the height of what is looked at) under a point of the screen
  ground(x, y, out = hit) {
    const { camera, controls } = this.app;
    // (several finger moves come between frames: the camera's matrix must be current)
    camera.updateMatrixWorld();
    const r = this.dom.getBoundingClientRect();
    v2.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v2, camera);
    plane.constant = -controls.target.y;
    if (!ray.ray.intersectPlane(plane, out)) return null;
    // near the horizon a finger's spot is kilometres off: not a usable grip
    const far = camera.position.distanceTo(controls.target) * 8 + 300;
    return out.distanceTo(camera.position) > far ? null : out;
  }
  shift(d) { const { camera, controls } = this.app; camera.position.add(d); controls.target.add(d); }

  down(e) {
    if (e.pointerType !== 'touch' || !this.on) return;
    this.dom.setPointerCapture?.(e.pointerId);
    this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.vel.set(0, 0, 0);
    this.app.cancelFly?.();
    this.start(e.timeStamp);
  }
  // (re)start the gesture from the fingers now down
  start(t) {
    const P = [...this.pts.values()];
    this.moved = 0;
    if (P.length === 1) {
      const g = this.ground(P[0].x, P[0].y);
      this.g = { n: 1, grip: g ? g.clone() : null, last: { x: P[0].x, y: P[0].y }, t, track: [] };
    } else if (P.length >= 2) {
      const [a, b] = P;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const g = this.ground(mx, my);
      this.g = { n: 2, grip: g ? g.clone() : null, mid: { x: mx, y: my }, mid0: { x: mx, y: my }, d: Math.hypot(b.x - a.x, b.y - a.y), d0: Math.hypot(b.x - a.x, b.y - a.y),
        ang: Math.atan2(b.y - a.y, b.x - a.x), ang0: Math.atan2(b.y - a.y, b.x - a.x), mode: null, t0: t, travel: 0 };
    }
  }
  move(e) {
    if (e.pointerType !== 'touch' || !this.pts.has(e.pointerId) || !this.on || !this.g) return;
    this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const { camera, controls } = this.app;
    const P = [...this.pts.values()], g = this.g;
    if (g.n === 1 && P.length === 1) {
      const p = P[0];
      this.moved += Math.hypot(p.x - g.last.x, p.y - g.last.y);
      if (this.moved < 6) return;            // (a tap, not a drag, so far)
      this.app.tour?.userInterrupt?.();
      const now = this.ground(p.x, p.y, new THREE.Vector3());
      if (g.grip && now) {
        const d = g.grip.clone().sub(now); d.y = 0;
        this.shift(d);
        g.track.push({ t: e.timeStamp, d });
      } else {
        // no grip (looking at the horizon): move by the screen, scaled to the distance
        const dist = camera.position.distanceTo(controls.target);
        const k = (2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / this.dom.clientHeight;
        const fwd = controls.target.clone().sub(camera.position).setY(0).normalize(), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
        const d = right.multiplyScalar(-(p.x - g.last.x) * k).addScaledVector(fwd, (p.y - g.last.y) * k * 1.5);
        this.shift(d);
        g.track.push({ t: e.timeStamp, d });
      }
      g.last = { x: p.x, y: p.y };
      while (g.track.length && e.timeStamp - g.track[0].t > 120) g.track.shift();
      return;
    }
    if (g.n === 2 && P.length >= 2) {
      const [a, b] = P;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, d = Math.hypot(b.x - a.x, b.y - a.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
      g.travel += Math.hypot(mx - g.mid.x, my - g.mid.y) + Math.abs(d - g.d);
      // what kind of gesture: both fingers up or down together is a tilt; else zoom, turn and move
      if (!g.mode) {
        const dx = mx - g.mid0.x, dy = my - g.mid0.y, dd = Math.abs(d - g.d0), da = Math.abs(Math.atan2(Math.sin(ang - g.ang0), Math.cos(ang - g.ang0)));
        if (Math.hypot(dx, dy) + dd + da * 60 < 10) return;     // (not yet a gesture: keep the change for when it is)
        const level = Math.abs(a.y - b.y) < Math.abs(a.x - b.x) * 1.2;      // fingers side by side
        g.mode = Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx) * 2 && dd < g.d0 * 0.08 && da < 0.12 && level ? 'tilt' : 'map';
        this.app.tour?.userInterrupt?.();
      }
      if (g.mode === 'tilt') {
        const off = camera.position.clone().sub(controls.target), s = new THREE.Spherical().setFromVector3(off);
        s.phi = THREE.MathUtils.clamp(s.phi - (my - g.mid.y) * 0.006, 0.08, controls.maxPolarAngle);
        camera.position.setFromSpherical(s).add(controls.target);
      } else {
        const piv = g.grip || controls.target.clone();
        // pinch: closer or farther, toward the fingers
        let k = g.d / Math.max(20, d);
        const dist = camera.position.distanceTo(controls.target);
        k = THREE.MathUtils.clamp(k, controls.minDistance / dist, controls.maxDistance / dist);
        camera.position.sub(piv).multiplyScalar(k).add(piv);
        controls.target.sub(piv).multiplyScalar(k).add(piv);
        // twist: the map turns with the fingers
        const da = Math.atan2(Math.sin(ang - g.ang), Math.cos(ang - g.ang));
        camera.position.sub(piv).applyAxisAngle(up, da).add(piv);
        controls.target.sub(piv).applyAxisAngle(up, da).add(piv);
        camera.lookAt(controls.target);         // (aim before finding the ground under the fingers)
        // and moves with them: the grip back under the fingers' midpoint
        if (g.grip) {
          const now = this.ground(mx, my, new THREE.Vector3());
          if (now) { const s = g.grip.clone().sub(now); s.y = 0; this.shift(s); }
        }
      }
      camera.lookAt(controls.target);
      g.mid = { x: mx, y: my }; g.d = d; g.ang = ang;
    }
  }
  up(e) {
    if (e.pointerType !== 'touch' || !this.pts.has(e.pointerId)) return;
    const g = this.g;
    // a flick: glide on
    if (g?.n === 1 && this.pts.size === 1 && g.track.length > 1 && e.timeStamp - g.track[g.track.length - 1].t < 60) {
      const span = Math.max(16, g.track[g.track.length - 1].t - g.track[0].t);
      const sum = g.track.reduce((s, q) => s.add(q.d), new THREE.Vector3());
      this.vel.copy(sum).multiplyScalar(1000 / span);
      const vmax = this.app.camera.position.distanceTo(this.app.controls.target) * 2.2;   // (a glide of at most 0.4 of the view's distance)
      if (this.vel.length() > vmax) this.vel.setLength(vmax);
    }
    // a quick two-finger tap: zoom out round the middle of the fingers
    if (g?.n === 2 && this.pts.size === 2 && !g.mode && g.travel < 12 && e.timeStamp - g.t0 < 300) this.zoomOut();
    this.pts.delete(e.pointerId);
    this.dom.releasePointerCapture?.(e.pointerId);
    // one finger lifted of two: carry on with the other as a drag
    if (this.pts.size) this.start(e.timeStamp); else this.g = null;
  }
  zoomOut() {
    const { camera, controls } = this.app;
    const off = camera.position.clone().sub(controls.target);
    const len = Math.min(off.length() * 1.8, controls.maxDistance);
    this.app.flyTo(controls.target.clone().add(off.setLength(len)), controls.target.clone(), 500);
  }
  // every frame: the glide after a flick
  update(dt) {
    if (this.vel.lengthSq() < 0.25 || this.pts.size || !this.on) { if (!this.pts.size) this.vel.set(0, 0, 0); return; }
    this.shift(this.vel.clone().multiplyScalar(dt));
    this.vel.multiplyScalar(Math.exp(-dt * 5.5));
  }
}
