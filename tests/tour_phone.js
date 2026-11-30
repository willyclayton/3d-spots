// Start the history tour while walking a route in street view, at a phone's width (node tour_phone.js [width]):
// the tour must return to the map, put the route away, and keep its card, the year bar and the
// toolbar on the screen (320 px is about an iPhone with its text at 120%).
const { chromium, devices } = require('playwright');
const fs = require('fs'), pathm = require('path');
const ROOT = require('path').resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
(async () => {
  const browser = await chromium.launch();
  const W = +(process.argv[2] || 390);
  const page = await browser.newPage({ ...devices['iPhone 13'], viewport: { width: W, height: Math.round(W * 2.1) } });
  await page.route('http://localhost:8123/**', (route) => {
    const u = new URL(route.request().url()); let f = pathm.join(ROOT, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html';
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'nf' });
    route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[pathm.extname(f)] || 'application/octet-stream' } });
  });
  const logs = []; page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await page.goto('http://localhost:8123/gatech/?still=2&year=1885', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__stillDone || window.__error, null, { timeout: 300000 });
  const frame = () => page.evaluate(() => { const a = window.__app; a.onFrame(0.016); a.step(); });
  await frame();
  // walk a route, as the visitor had
  await page.tap('#dirBtn'); await page.fill('#dirFrom', 'Tech Tower'); await page.fill('#dirTo', 'Grant Field');
  await page.tap('#dirGo');
  await page.evaluate(() => { const a = window.__app; for (let i = 0; i < 40; i++) { a.walk.update(0.05); a.onFrame(0.05); } });
  await frame();
  console.log('before tour:', await page.evaluate(() => [window.__app.state.mode, !!window.__app.route, document.body.className]));
  await page.tap('#tourBtn'); await page.waitForTimeout(300);
  await page.tap('#tourMenu button[data-t="history"]');
  await page.evaluate(async () => { const a = window.__app; for (let i = 0; i < 60; i++) { a.clock.update(0.1); a.onFrame(0.016); await new Promise((r) => setTimeout(r, 20)); } a.step(); });
  await page.waitForTimeout(600);
  console.log('in tour:', await page.evaluate(() => { const a = window.__app; const off = ['tour', 'yearBar', 'toolbar', 'viewChips'].map((id) => { const r = document.getElementById(id).getBoundingClientRect(); return `${id} ${Math.round(r.left)}..${Math.round(r.right)}${r.left < 0 || r.right > innerWidth + 0.5 ? ' OFF' : ''}`; }); return [a.state.mode, 'route:' + !!a.route, 'camY ' + Math.round(a.camera.position.y), ...off, 'w ' + innerWidth]; }));
  await page.screenshot({ path: 'tour_phone_' + W + '.png', timeout: 180000 });
  console.log(logs.join('\n') || 'no errors');
  await browser.close();
})();
