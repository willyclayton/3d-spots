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
  const logs = []; page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await page.goto('http://localhost:8123/gatech/?still=2&year=2026', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__stillDone || window.__error, null, { timeout: 200000 });
  await page.click('#dirBtn');
  await page.fill('#dirFrom', process.argv[2] || 'Matheson');
  await page.fill('#dirTo', process.argv[3] || 'MRDC');
  await page.click('#dirShow');
  await page.evaluate(async () => { const a = window.__app; for (let i = 0; i < 80; i++) { a.onFrame(0.05); await new Promise((r) => setTimeout(r, 30)); } a.step(); });
  console.log('out:', await page.evaluate(() => [...document.querySelectorAll('#dirOut b, #dirOut li')].map((e) => e.textContent).join('\n')));
  await page.screenshot({ path: 'dir_route.png', timeout: 180000 });
  await page.click('#dirGo');
  await page.evaluate(() => { const a = window.__app; for (let i = 0; i < 60; i++) a.walk.update(0.05); a.onFrame(0.05); a.step(); });
  console.log('walking at', await page.evaluate(() => { const a = window.__app; return [a.state.mode, a.walk.feet.x.toFixed(0), a.walk.feet.z.toFixed(0)]; }));
  await page.screenshot({ path: 'dir_walk.png', timeout: 180000 });
  console.log(logs.join('\n') || 'no errors');
  await browser.close();
})();
