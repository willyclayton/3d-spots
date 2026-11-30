// drag Buzz onto the map, check street view, click the ground, then Esc back
const { chromium } = require('playwright');
const fs = require('fs'), pathm = require('path');
const ROOT = require('path').resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg' };
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 850 } });
  await page.route('http://localhost:8123/**', (route) => {
    const u = new URL(route.request().url()); let f = pathm.join(ROOT, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html';
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'nf' });
    route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[pathm.extname(f)] || 'application/octet-stream' } });
  });
  const logs = []; page.on('pageerror', (e) => logs.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) logs.push(m.text()); });
  await page.goto('http://localhost:8123/gatech/?still=2&view=green', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__stillDone || window.__error, null, { timeout: 200000 });
  await page.evaluate(() => { const a = window.__app; a.controls.target.set(-200, 0, -230); a.camera.position.set(-60, 160, 30); a.controls.update(); a.step(); });
  const b = await page.$('#buzzBtn'); const bb = await b.boundingBox();
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(bb.x + (700 - bb.x) * i / 8, bb.y + (430 - bb.y) * i / 8);
  await page.evaluate(() => window.__app.step());
  await page.screenshot({ path: process.argv[2] + '_drag.png' });
  await page.mouse.up();
  await page.evaluate(() => { const a = window.__app; a.onFrame(0.05); a.step(); });
  const st = await page.evaluate(() => { const a = window.__app; return [a.state.mode, a.walk.feet.x.toFixed(1), a.walk.feet.z.toFixed(1), document.body.className]; });
  console.log('after drop', JSON.stringify(st));

  await page.screenshot({ path: process.argv[2] + '_sv.png' });
  // click the ground ahead
  await page.mouse.click(700, 640);
  await page.evaluate(() => { const a = window.__app; for (let i = 0; i < 80; i++) a.walk.update(0.05); a.onFrame(0.05); a.step(); });
  const st2 = await page.evaluate(() => { const a = window.__app; return [a.walk.feet.x.toFixed(1), a.walk.feet.z.toFixed(1)]; });
  console.log('after click-walk', JSON.stringify(st2));
  await page.screenshot({ path: process.argv[2] + '_walked.png' });
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__app.step());
  console.log('after esc', await page.evaluate(() => window.__app.state.mode));
  console.log(logs.slice(0, 10).join('\n') || 'no errors');
  await browser.close();
})();
