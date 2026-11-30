// Map gestures on a phone, with real multi-touch (DevTools touch input): one-finger drag keeps
// the ground under the finger, a flick glides, pinch zooms at the fingers, twist turns, two
// fingers up or down tilt, a tap on a building opens its card, a two-finger tap zooms out.
const { chromium, devices } = require('playwright');
const fs = require('fs'), pathm = require('path');
const ROOT = require('path').resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ ...devices['iPhone 13'] });
  await page.route('http://localhost:8123/**', (route) => {
    const u = new URL(route.request().url()); let f = pathm.join(ROOT, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html';
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'nf' });
    route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[pathm.extname(f)] || 'application/octet-stream' } });
  });
  const logs = []; page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await page.goto('http://localhost:8123/gatech/?still=2&year=2026', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__stillDone || window.__error, null, { timeout: 300000 });
  const cdp = await page.context().newCDPSession(page);
  const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1, radiusX: 6, radiusY: 6, force: 1 })) });
  // a gesture: from one set of points to another in n steps, dt ms apart
  const gesture = async (from, to, n = 12, dt = 16, lift = true) => {
    await touch('touchStart', from);
    for (let k = 1; k <= n; k++) { await touch('touchMove', from.map(([x, y], i) => [x + (to[i][0] - x) * k / n, y + (to[i][1] - y) * k / n])); await page.waitForTimeout(dt); }
    if (lift) await touch('touchEnd', []);
  };
  const state = () => page.evaluate(() => { const a = window.__app, c = a.camera.position, t = a.controls.target; const off = c.clone().sub(t); return { dist: off.length(), az: Math.atan2(off.x, off.z), pol: Math.acos(off.y / off.length()), t: [t.x, t.z] }; });
  const groundAt = (x, y) => page.evaluate(([x, y]) => { const g = window.__app.touchMap.ground(x, y); return g ? [g.x, g.z] : null; }, [x, y]);
  const near = (p, q, tol) => p && q && Math.hypot(p[0] - q[0], p[1] - q[1]) < tol;
  const out = [];
  const ok = (name, pass, info) => out.push(`${pass ? 'PASS' : 'FAIL'} ${name}${info ? ' (' + info + ')' : ''}`);
  await page.evaluate(() => { const a = window.__app; a.controls.enableDamping = false; });

  // 1 one finger drags the ground
  let g0 = await groundAt(195, 420);
  await gesture([[195, 420]], [[195, 300]], 12, 30);
  let g1 = await groundAt(195, 300);
  ok('one-finger drag keeps the ground under the finger', near(g0, g1, 3), `${g0.map(Math.round)} -> ${g1 && g1.map(Math.round)}`);

  // 2 a flick glides on
  let s0 = await state();
  await gesture([[195, 500]], [[195, 380]], 5, 10);
  const a0 = await state();
  await page.evaluate(() => { const a = window.__app; for (let i = 0; i < 30; i++) a.touchMap.update(1 / 60); });
  const a1 = await state();
  ok('a flick glides after the finger lifts', Math.hypot(a1.t[0] - a0.t[0], a1.t[1] - a0.t[1]) > 1, `${Math.hypot(a1.t[0] - a0.t[0], a1.t[1] - a0.t[1]).toFixed(1)} m`);

  // 3 pinch out zooms in at the fingers
  s0 = await state(); g0 = await groundAt(195, 420);
  await gesture([[145, 420], [245, 420]], [[95, 420], [295, 420]]);
  let s1 = await state(); g1 = await groundAt(195, 420);
  ok('pinch out zooms in by the spread', Math.abs(s1.dist / s0.dist - 0.5) < 0.06, `${s0.dist.toFixed(0)} -> ${s1.dist.toFixed(0)} m`);
  ok('pinch keeps the spot between the fingers', near(g0, g1, 3));

  // 4 twist turns the map with the fingers
  s0 = await state(); g0 = await groundAt(195, 420);
  const R = 70, A = (deg) => deg * Math.PI / 180;
  await gesture([[195 - R, 420], [195 + R, 420]], [[195 - R * Math.cos(A(30)), 420 - R * Math.sin(A(30))], [195 + R * Math.cos(A(30)), 420 + R * Math.sin(A(30))]]);
  s1 = await state(); g1 = await groundAt(195, 420);
  const dAz = Math.atan2(Math.sin(s1.az - s0.az), Math.cos(s1.az - s0.az)) * 180 / Math.PI;
  ok('twist turns the view by the twist', Math.abs(Math.abs(dAz) - 30) < 4, `${dAz.toFixed(1)} deg`);
  ok('twist keeps the spot between the fingers', near(g0, g1, 4));

  // 5 two fingers up tilt toward the horizon
  s0 = await state();
  await gesture([[145, 500], [245, 500]], [[145, 400], [245, 400]]);
  s1 = await state();
  ok('two fingers up tilt the view', s1.pol - s0.pol > 0.2, `${(s0.pol * 57.3).toFixed(0)} -> ${(s1.pol * 57.3).toFixed(0)} deg from straight down`);

  // 6 a tap on Tech Tower opens its card
  await page.evaluate(async () => { const a = window.__app; await a.flyTo(a.camera.position.clone().set(120, 90, 170), a.camera.position.clone().set(8, 10, 18)); a.controls.update(); a.step(); });
  const tt = await page.evaluate(() => { const a = window.__app, r = a.records.find((q) => q.num === '35'); const v = a.camera.position.clone().set(r.cx, r.base + 9, r.cz).project(a.camera); const b = a.renderer.domElement.getBoundingClientRect(); return [b.left + (v.x + 1) / 2 * b.width, b.top + (1 - v.y) / 2 * b.height]; });
  await touch('touchStart', [tt]); await page.waitForTimeout(60); await touch('touchEnd', []);
  await page.waitForTimeout(500);
  const card = await page.evaluate(() => !document.getElementById('info').classList.contains('hidden') && document.getElementById('infoTitle').textContent);
  ok('a tap on a building opens its card', !!card, card || 'no card');
  ok('...and nothing under the card opens by the same tap', await page.evaluate(() => !document.getElementById('lightbox')?.classList.contains('on')));
  await page.evaluate(() => window.__app.ui.hideInfo());

  // 7 a two-finger tap zooms out
  s0 = await state();
  await touch('touchStart', [[150, 400], [240, 400]]); await page.waitForTimeout(80); await touch('touchEnd', []);
  await page.waitForTimeout(900);
  await page.evaluate(() => { const a = window.__app; for (let i = 0; i < 80 && a.fly; i++) a.stepFly(performance.now() + 2000); });
  s1 = await state();
  ok('a two-finger tap zooms out', s1.dist > s0.dist * 1.4, `${s0.dist.toFixed(0)} -> ${s1.dist.toFixed(0)} m`);

  console.log(out.join('\n'));
  console.log(logs.join('\n') || 'no errors');
  await browser.close();
})();
