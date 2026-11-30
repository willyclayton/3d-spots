// A page that is an old copy reloads itself once (tools/stamp.py's version check); a current one does not.
const { chromium, devices } = require('playwright');
const fs = require('fs'), pathm = require('path');
const ROOT = require('path').resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.txt': 'text/plain' };
(async () => {
  for (const stale of [false, true]) {
    const browser = await chromium.launch();
    const page = await browser.newPage({ ...devices['iPhone 13'] });
    await page.route('http://localhost:8123/**', (route) => {
      const u = new URL(route.request().url()); let f = pathm.join(ROOT, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html';
      if (stale && f.endsWith('version.txt')) return route.fulfill({ status: 200, body: 'newer000000\n', headers: { 'content-type': 'text/plain' } });
      if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'nf' });
      route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[pathm.extname(f)] || 'application/octet-stream' } });
    });
    let navs = 0; page.on('framenavigated', (f) => { if (f === page.mainFrame()) navs++; });
    await page.goto('http://localhost:8123/gatech/?still=1', { waitUntil: 'load' });
    await page.waitForTimeout(4000);
    const mark = await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('stamp-reload')));
    console.log(stale ? 'server has a newer version:' : 'page is current:', navs, 'navigation(s)', JSON.stringify(mark), stale ? (navs === 2 && mark.length === 1 ? 'OK (reloaded once)' : 'WRONG') : (navs === 1 && !mark.length ? 'OK' : 'WRONG'));
    await browser.close();
  }
})();
