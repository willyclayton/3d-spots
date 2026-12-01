// run every stop of a tour; check the buildings each adds are on screen; screenshot each
const { chromium } = require('playwright');
const fs = require('fs'), pathm = require('path');
const ROOT = require('path').resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg' };
(async () => {
  // which: main (the highlights) | full | stadium
  const which = process.argv[2] || 'main', out = process.argv[3] || 'tour';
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
  const n = await page.evaluate(async (which) => {
    const a = window.__app;
    if (which === 'stadium') { const m = await import('/gatech/js/tour.js'); a.tour.start(0, m.stadiumTour(a)); }
    else if (which === 'full') { const m = await import('/gatech/js/tour.js'); a.tour.start(0, m.gtTour(a, a.tourHelpers())); }
    else a.tour.start(0);
    return a.tour.stops.length;
  }, which);
  for (let i = 0; i < n; i++) {
    // the tour's own flow (the card, the parts of each stop), driving the clock and frames
    const r = await page.evaluate(async ({ i, which }) => {
      const a = window.__app, T = a.tour;
      a.tourFrames = [];
      const y0 = a.clock.year;           // where the last stop ended
      if (i === 0 || !T.active) T.start(i, which !== 'main' ? T.stops : null); else T.next();
      let lo = a.clock.year;
      const t0 = performance.now();
      await new Promise((res) => setTimeout(res, 50));
      lo = Math.min(lo, a.clock.year);
      while ((T.waiting || a.clock.anim) && performance.now() - t0 < 120000) {
        a.clock.update(0.1); a.onFrame(0.016); lo = Math.min(lo, a.clock.year);
        await new Promise((res) => setTimeout(res, 15));
      }
      a.onFrame(0.016); a.step();
      return { back: i > 0 && lo < y0 - 0.01 ? `WENT BACK from ${y0.toFixed(1)} to ${lo.toFixed(1)}` : '', title: T.stops[T.index].title, card: document.getElementById('tourTitle').textContent, text: document.getElementById('tourText').textContent.slice(0, 120), year: Math.round(a.clock.year * 10) / 10, parts: a.tourFrames };
    }, { i, which });
    console.log(JSON.stringify(r));
    await page.screenshot({ path: `${out}_${String(i).padStart(2, '0')}.png`, timeout: 180000 });
  }
  console.log(logs.slice(0, 5).join('\n') || 'no errors');
  await browser.close();
})();
