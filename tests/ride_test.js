const { chromium } = require('playwright');
const fs = require('fs'), pathm = require('path');
const ROOT = require('path').resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 850 } });
  await page.route('http://localhost:8123/**', (route) => {
    const u = new URL(route.request().url()); let f = pathm.join(ROOT, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html';
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'nf' });
    route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[pathm.extname(f)] || 'application/octet-stream' } });
  });
  const logs = []; page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await page.goto('http://localhost:8123/gatech/?still=2&year=2026', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__stillDone || window.__error, null, { timeout: 200000 });
  await page.evaluate(() => { const a = window.__app; a.onFrame(0.016); });
  await page.click('#tourBtn');
  await page.screenshot({ path: 'ride_menu.png', timeout: 180000 });
  await page.click('#tourMenu button[data-t="ride"]');
  const caps = [];
  for (let k = 0; k < 6; k++) {
    const c = await page.evaluate(() => { const a = window.__app; const out = []; for (let i = 0; i < 60; i++) { a.walk.update(0.05); a.onFrame(0.05); if (a.scooter.cap.classList.contains('on')) out.push(a.scooter.cap.textContent); } return [...new Set(out)]; });
    caps.push(...c);
  }
  const st = await page.evaluate(() => { const a = window.__app; return [a.state.mode, a.scooter.active, a.walk.feet.x.toFixed(0), a.walk.feet.z.toFixed(0), a.walk.eye, a.walk.auto ? a.walk.auto.i + '/' + a.walk.auto.pts.length : 'none']; });
  console.log('state', st);
  console.log('captions', [...new Set(caps)].join(' | '));
  await page.evaluate(() => { const a = window.__app; a.walk.pitch = -0.35; a.walk.apply(); a.onFrame(0.016); a.step(); });
  await page.screenshot({ path: 'ride_down.png', timeout: 180000 });
  await page.evaluate(() => { const a = window.__app; a.walk.pitch = -0.13; a.walk.apply(); a.onFrame(0.016); a.step(); });
  await page.screenshot({ path: 'ride_fwd.png', timeout: 180000 });
  console.log(logs.join('\n') || 'no errors');
  await browser.close();
})();
