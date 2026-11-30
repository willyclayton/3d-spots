// load the page in still mode, report load time, triangle count, errors
const { chromium } = require('playwright');
const fs = require('fs'), pathm = require('path');
const ROOT = require('path').resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
(async () => {
  const browser = await chromium.launch({ args: ['--js-flags=--expose-gc'] });
  const page = await browser.newPage({ ...require('playwright').devices['iPhone 13'] });
  await page.route('http://localhost:8123/**', (route) => {
    const u = new URL(route.request().url()); let f = pathm.join(ROOT, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html';
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'nf' });
    route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[pathm.extname(f)] || 'application/octet-stream' } });
  });
  const logs = []; page.on('pageerror', (e) => logs.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text()); });
  const t0 = Date.now();
  await page.goto('http://localhost:8123/gatech/?still=2', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 300000 });
  const t1 = Date.now();
  const mem = await page.evaluate(() => { window.gc && gc(); gc && gc(); return 1; }).then(() => page.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) + ' MB JS heap after GC' : '')); console.log(mem);
  const info = await page.evaluate(() => { const a = window.__app; let tri = 0, objs = 0; const by = {}; a.scene.traverse((o) => { if (o.isMesh && o.geometry) { objs++; const g = o.geometry; const n = g.index ? g.index.count / 3 : g.attributes.position.count / 3; const t = n * (o.isInstancedMesh ? o.count : 1); tri += t; const k = (o.name || o.parent?.name || "?") + (o.isInstancedMesh ? "[i" + o.count + "]" : ""); by[k] = (by[k] || 0) + Math.round(t); } }); return { by, tri: Math.round(tri), objs, recs: a.records.length, bt: a.bmesh.geometry.attributes.position.count / 3 }; });
  console.log('ready in', (t1 - t0) / 1000, 's', JSON.stringify(info));
  console.log(logs.slice(0, 10).join('\n') || 'no errors');
  await browser.close();
})();
