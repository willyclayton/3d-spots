// Load a page in still mode, run a snippet in it, render one frame and screenshot.
// usage: node probe.js <url-path> <out.png> "<js to run>" [w h]
const { chromium } = require('playwright');
const fs = require('fs'), pathm = require('path');
const ROOT = require('path').resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
async function serve(page) {
  await page.route('http://localhost:8123/**', (route) => {
    const u = new URL(route.request().url());
    let f = pathm.join(ROOT, decodeURIComponent(u.pathname));
    if (f.endsWith('/')) f += 'index.html';
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'not found' });
    route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[pathm.extname(f)] || 'application/octet-stream' } });
  });
}
(async () => {
  const [,, path, out, code = '', w = '1400', h = '850'] = process.argv;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: +w, height: +h } });
  await serve(page);
  const logs = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'log') logs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await page.goto('http://localhost:8123/' + path, { waitUntil: 'load' });
  try { await page.waitForFunction(() => window.__stillDone || window.__error, null, { timeout: 200000 }); } catch (e) { logs.push('timeout'); }
  if (code) {
    const r = await page.evaluate(async (c) => { const app = window.__app; const f = new Function('app', 'THREE', 'return (async () => {' + c + '})()'); const v = await f(app, null); app.step(); return v; }, code);
    if (r !== undefined) console.log('result:', typeof r === 'string' ? r : JSON.stringify(r));
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: out, timeout: 120000 });
  console.log(logs.filter((l) => !/GPU stall|toNonIndexed/.test(l)).slice(0, 30).join('\n'));
  await browser.close();
})();
