// The years when one source brings in many buildings at once (the county's first aerial
// photograph in 2000, a year of OpenStreetMap tracing, a neighbourhood drawn as a whole) put up
// a passing note, forward and back, that fits the screen and leaves the year bar and the
// toolbar uncovered; it goes after a few seconds. Desktop and iPhone 13.
// usage (from a scratch folder): node wave_test.js
const { chromium, devices } = require('playwright');
const fs = require('fs'), pathm = require('path');
const ROOT = pathm.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const overlap = (a, b) => a && b && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function run(browser, name, ctx) {
  const page = await browser.newPage(ctx);
  await page.route('http://localhost:8123/**', (route) => {
    const u = new URL(route.request().url()); let f = pathm.join(ROOT, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html';
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'nf' });
    route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[pathm.extname(f)] || 'application/octet-stream' } });
  });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://localhost:8123/gatech/?still=2&year=1999', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => window.__stillDone || window.__error, null, { timeout: 300000 });
  const bad = [];
  const waves = await page.evaluate(() => window.__app.clock.waves.map((w) => `${w.y} ${w.key} ${w.n}`));
  console.log(name, 'waves:', waves.join(' · '));
  const check = async (label, from, to, want, shot) => {
    await page.evaluate(([a, b]) => { const c = window.__app.clock; c.set(a); c.set(b); }, [from, to]);
    const t = await page.$eval('#toast', (e) => ({ on: e.classList.contains('on'), text: e.textContent }));
    if (!t.on || !t.text.includes(want)) bad.push(`${label}: "${t.text}" (on=${t.on})`);
    await page.waitForTimeout(400);
    const box = await page.$eval('#toast', (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
    const vw = page.viewportSize().width;
    if (box.x < 0 || box.x + box.width > vw) bad.push(`${label}: off screen ${JSON.stringify(box)}`);
    for (const sel of ['.yearbar', '#toolbar']) {
      const b = await page.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }).catch(() => null);
      if (overlap(box, b)) bad.push(`${label}: covers ${sel}`);
    }
    if (shot) { await page.evaluate(() => window.__app.step()); await page.screenshot({ path: shot, timeout: 150000 }); }
    console.log(' ', label, '→', t.text);
  };
  await check('1999→2000', 1999, 2000, 'first aerial photograph', `wave_${name}_2000.png`);
  await check('2000→1999', 2000, 1999, 'Before 2000');
  await check('2013→2014', 2013, 2014, 'OpenStreetMap');
  await check('1924→1925', 1924, 1925, 'Home Park');
  await check('2026→1950 (biggest crossed)', 2026, 1950, 'Before 2014');
  // an ordinary year says nothing new
  await page.evaluate(() => { const c = window.__app.clock; document.getElementById('toast').className = ''; c.set(1960); c.set(1961); });
  if (await page.$eval('#toast', (e) => e.classList.contains('on'))) bad.push('1960→1961 put up a note');
  // it goes away by itself
  await page.evaluate(() => { const c = window.__app.clock; c.set(1999); c.set(2000); });
  await page.waitForTimeout(7200);
  if (await page.$eval('#toast', (e) => e.classList.contains('on'))) bad.push('note still up after 7 s');
  console.log(name, bad.length ? 'FAIL: ' + bad.join('; ') : 'ok', errs.length ? 'errors: ' + errs.join('; ') : '');
  await page.close();
  return !bad.length && !errs.length;
}

(async () => {
  const browser = await chromium.launch();
  const a = await run(browser, 'desktop', { viewport: { width: 1400, height: 850 } });
  const b = await run(browser, 'phone', { ...devices['iPhone 13'] });
  await browser.close();
  process.exit(a && b ? 0 : 1);
})();
