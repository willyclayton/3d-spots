// The toolbar fits the window at every width (guidebook 6.22): no sideways scrolling, every
// button inside it, and the time of day under More where the toolbar leaves it out.
// usage (from a scratch folder): node toolbar_test.js
const { chromium } = require('playwright');
const fs = require('fs'), pathm = require('path');
const ROOT = pathm.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 850 } });
  await page.route('http://localhost:8123/**', (route) => {
    const u = new URL(route.request().url()); let f = pathm.join(ROOT, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html';
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'nf' });
    route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[pathm.extname(f)] || 'application/octet-stream' } });
  });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  // (after loading: Directions joins the toolbar then)
  await page.goto('http://localhost:8123/gatech/?still=2', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => window.__stillDone || window.__error, null, { timeout: 300000 });
  const bad = [];
  for (const w of [1920, 1440, 1280, 1240, 1239, 1200, 1100, 1024, 1020, 1019, 1000, 900, 861, 860, 800, 761, 700, 390]) {
    await page.setViewportSize({ width: w, height: 850 });
    await page.waitForTimeout(150);
    const r = await page.evaluate(() => {
      const T = document.getElementById('toolbar'), t = T.getBoundingClientRect();
      const out = [...T.children].filter((e) => e.offsetParent && e.getBoundingClientRect().width > 2)
        .filter((e) => { const b = e.getBoundingClientRect(); return b.left < t.left - 0.5 || b.right > t.right + 0.5; }).map((e) => e.id || e.className);
      const sunOn = !!document.querySelector('#toolbar .sun')?.offsetParent;
      const row = document.querySelector('#settings .sun-row');
      const s = document.getElementById('settings'); const was = s.classList.contains('hidden'); s.classList.remove('hidden');
      const rowOn = !!row?.offsetParent; if (was) s.classList.add('hidden');
      return { over: T.scrollWidth - T.clientWidth, out, wide: t.right > innerWidth || t.left < 0, sunOn, rowOn };
    });
    const fail = [];
    if (r.over > 0) fail.push(`scrolls ${r.over}px`);
    if (r.out.length) fail.push('outside: ' + r.out.join(', '));
    if (r.wide) fail.push('wider than the window');
    if (!r.sunOn && !r.rowOn) fail.push('no time of day anywhere');
    if (r.sunOn && r.rowOn) fail.push('time of day twice');
    console.log(w, fail.length ? 'FAIL ' + fail.join('; ') : 'ok', r.sunOn ? '(time in toolbar)' : '(time under More)');
    if (fail.length) bad.push(w);
  }
  console.log(bad.length ? 'FAIL at ' + bad.join(', ') : 'all fit', errs.length ? 'errors: ' + errs.join('; ') : '');
  await browser.close();
  process.exit(bad.length || errs.length ? 1 : 0);
})();
