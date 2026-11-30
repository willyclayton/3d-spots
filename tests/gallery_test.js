// A card's photographs on a phone: a tap opens them full screen at that photograph, a swipe goes
// to the next, nothing opens another page, the close button closes. Also the desktop arrows.
const { chromium, devices } = require('playwright');
const fs = require('fs'), pathm = require('path');
const ROOT = require('path').resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.txt': 'text/plain' };
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  await page.route('http://localhost:8123/**', (route) => {
    const u = new URL(route.request().url()); let f = pathm.join(ROOT, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html';
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'nf' });
    route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[pathm.extname(f)] || 'application/octet-stream' } });
  });
  let popups = 0; ctx.on('page', () => popups++);
  const logs = []; page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await page.goto('http://localhost:8123/gatech/?still=2&year=1950', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__stillDone || window.__error, null, { timeout: 300000 });
  const url0 = page.url();
  const out = [], ok = (n, p, i) => out.push(`${p ? 'PASS' : 'FAIL'} ${n}${i ? ' (' + i + ')' : ''}`);
  await page.evaluate(async () => { await window.__app.selectPlace('techwood', { instant: true }); });
  await page.waitForTimeout(800);
  const n = await page.$$eval('#infoPhotos figure', (f) => f.length);
  await page.tap('#infoPhotos figure:nth-child(2) .ph-open');
  await page.waitForTimeout(500);
  const count1 = await page.textContent('.lb-count');
  ok('a tap opens the photographs full screen at that one', await page.evaluate(() => document.getElementById('lightbox').classList.contains('on')) && count1 === `2 / ${n}`, count1);
  const box = await page.evaluate(() => { const r = document.querySelector('.lb-track').getBoundingClientRect(); return [r.width, r.height]; });
  ok('full screen', box[0] >= 389 && box[1] >= 660, box.join(' x '));
  // swipe left with a finger
  const cdp = await ctx.newCDPSession(page);
  const t = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y })) });
  await t('touchStart', [[320, 400]]);
  for (let k = 1; k <= 10; k++) { await t('touchMove', [[320 - k * 25, 400]]); await page.waitForTimeout(16); }
  await t('touchEnd', []);
  await page.waitForTimeout(900);
  const count2 = await page.textContent('.lb-count');
  ok('a swipe goes to the next photograph', count2 === `3 / ${n}`, count2);
  await page.screenshot({ path: 'gallery_phone.png', timeout: 180000 });
  // a tap on the photograph itself does not leave the page or close the viewer
  const urlBefore = page.url();     // (opening a place puts it in the address; the tap must not change it)
  await page.tap('.lb-slide:nth-child(3) img'); await page.waitForTimeout(400);
  ok('a tap on a photograph stays here', page.url() === urlBefore && popups === 0 && await page.evaluate(() => document.getElementById('lightbox').classList.contains('on')));
  ok('no links out in the viewer', await page.$$eval('#lightbox a', (a) => a.length) === 0);
  await page.tap('.lb-close'); await page.waitForTimeout(300);
  ok('the close button closes it', await page.evaluate(() => !document.getElementById('lightbox').classList.contains('on')));
  console.log(out.join('\n'));
  console.log(logs.join('\n') || 'no errors');
  await browser.close();
})();
