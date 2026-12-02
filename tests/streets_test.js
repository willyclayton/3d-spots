// Street names along the streets (streetnames.js): today's names today; in 1950 no renamed
// street under today's name (Bobby Dodd Way, Ferst Drive, Ted Turner Drive) and the old streets of
// the Sanborn maps by their own names; in 1900 only the names the Sanborn sheets write; never over the year bar, the toolbar or each other; gone
// while walking. Desktop and iPhone 13; a screenshot of each.
// usage (from a scratch folder): node streets_test.js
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
  await page.goto('http://localhost:8123/gatech/?still=2&year=2026', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => window.__stillDone || window.__error, null, { timeout: 300000 });
  const bad = [];
  const at = async (year) => page.evaluate(async (y) => {
    const app = window.__app; app.clock.set(y);
    await app.flyToView('techtower');
    // a phone's view backs off further: come in to 700 m, as a reader would to find a street
    const c = app.controls, d = app.camera.position.distanceTo(c.target);
    if (innerWidth < 600 && d > 700) { app.camera.position.lerp(c.target, 1 - 700 / d); c.update(); }
    app.streetNames._lastP = null; app.streetNames.update(1); app.step();
    const box = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; };
    return { shown: app.streetNames.shown, boxes: [...document.querySelectorAll('#streetNames .sn')].filter((e) => e.style.display !== 'none').map(box),
      ui: ['yearBar', 'toolbar'].map((id) => document.getElementById(id)).filter(Boolean).map(box) };
  }, year);
  const now = await at(2026);
  console.log(name, '2026:', now.shown.join(', '));
  if (now.shown.length < (name === 'phone' ? 2 : 6)) bad.push('few names in 2026');
  const then = await at(1950);
  await page.screenshot({ path: `streets_${name}_1950.png`, timeout: 150000 });
  console.log(name, '1950:', then.shown.join(', '));
  for (const n of ['Bobby Dodd', 'Ferst', 'Ted Turner']) if (then.shown.some((s) => s.includes(n))) bad.push(`${n} in 1950`);
  // 1900: only names the Sanborn sheets write (no Tech Parkway on the open field)
  const early = await at(1900);
  console.log(name, '1900:', early.shown.join(', '));
  for (const n of ['Tech Pkwy', '10th St', 'Techwood']) if (early.shown.some((s) => s.includes(n))) bad.push(`${n} in 1900`);
  const back = await at(2026);
  await page.screenshot({ path: `streets_${name}_2026.png`, timeout: 150000 });
  for (const r of [now, then, back]) for (const b of r.boxes) for (const u of r.ui) if (overlap(b, u)) bad.push('a name over the year bar or toolbar');
  // walking: none
  const walking = await page.evaluate(async () => {
    const app = window.__app; app.walkFrom(app.camera.position.clone().set(-40, 0, 75), 0); app.walk.apply(); app.onFrame(0.1); app.step();
    return [...document.querySelectorAll('#streetNames .sn')].filter((e) => e.offsetParent !== null).length;
  });
  if (walking) bad.push(`${walking} names while walking`);
  console.log(name, bad.length ? 'FAIL: ' + [...new Set(bad)].join('; ') : 'ok', errs.length ? 'errors: ' + errs.join('; ') : '');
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
