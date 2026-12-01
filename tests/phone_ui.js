// the new controls at phone size (iPhone 13): the tour menu, directions with their steps,
// a card's photographs full size, and the scooter ride
const { chromium, devices } = require('playwright');
const fs = require('fs'), pathm = require('path');
const ROOT = require('path').resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ ...devices['iPhone 13'] });
  await page.route('http://localhost:8123/**', (route) => {
    const u = new URL(route.request().url()); let f = pathm.join(ROOT, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html';
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'nf' });
    route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[pathm.extname(f)] || 'application/octet-stream' } });
  });
  const logs = []; page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await page.goto('http://localhost:8123/gatech/?still=2&year=1950', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__stillDone || window.__error, null, { timeout: 300000 });
  const frame = () => page.evaluate(() => { const a = window.__app; a.onFrame(0.016); a.step(); });
  await frame();
  await page.screenshot({ path: 'ph_0_home.png', timeout: 180000 });
  // the views at the top answer a tap (each chip, scrolled into view first)
  const chips = await page.$$eval('#viewChips button', (bs) => bs.map((b) => b.dataset.view));
  const bad = [];
  for (const v of chips.slice(1, 6)) {
    const el = await page.$(`#viewChips button[data-view="${v}"]`);
    await el.scrollIntoViewIfNeeded();
    const box = await el.boundingBox();
    const top = await page.evaluate(({ x, y }) => { const e = document.elementFromPoint(x, y); return e && (e.closest('#viewChips button')?.dataset.view || e.id || e.className); }, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
    if (top !== v) bad.push(v + ' covered by ' + top);
    await el.tap(); await page.waitForTimeout(150);
    // the GT chip is a switch (gold roofs), not a view: it turns on, and off again
    if (v === 'gt') {
      const pressed = await page.$eval('#viewChips .gt-chip', (b) => b.getAttribute('aria-pressed'));
      if (pressed !== 'true') bad.push('gt switch did not turn on');
      await el.tap(); await page.waitForTimeout(150);
      continue;
    }
    const on = await page.$eval('#viewChips button[data-view]:not(.gt-chip).on', (b) => b.dataset.view).catch(() => null);
    if (on !== v && v !== 'blueprint') bad.push(v + ' tap -> ' + on);
  }
  console.log('chips:', bad.length ? bad.join('; ') : 'all tappable');
  await page.tap('#viewChips button[data-view="default"]').catch(() => {});
  await page.tap('#tourBtn'); await page.waitForTimeout(300);
  await page.screenshot({ path: 'ph_1_menu.png', timeout: 180000 });
  await page.tap('#tourBtn'); await page.waitForTimeout(200);
  await page.evaluate(() => document.getElementById('tourMenu').classList.add('hidden'));
  await page.tap('#dirBtn');
  await page.fill('#dirFrom', 'Tech Tower'); await page.fill('#dirTo', 'Price Gilbert');
  await page.tap('#dirShow');
  await page.evaluate(async () => { const a = window.__app; for (let i = 0; i < 60; i++) { a.onFrame(0.05); await new Promise((r) => setTimeout(r, 25)); } a.step(); });
  await page.screenshot({ path: 'ph_2_dir.png', timeout: 180000 });
  await page.tap('#dirClose');
  await page.evaluate(async () => { await window.__app.selectPlace('techwood', { instant: true }); });
  await page.waitForTimeout(1500); await frame();
  await page.screenshot({ path: 'ph_3_card.png', timeout: 180000 });
  await page.tap('#infoPhotos figure .ph-open');
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'ph_4_photo.png', timeout: 180000 });
  await page.tap('.lb-close');
  await page.evaluate(() => { const a = window.__app; a.ui.hideInfo(); a.scooter.loop(); for (let i = 0; i < 80; i++) { a.walk.update(0.05); a.onFrame(0.05); } a.step(); });
  await page.screenshot({ path: 'ph_5_ride.png', timeout: 180000 });
  const ov = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth ? 'horizontal overflow ' + document.documentElement.scrollWidth : 'no overflow');
  console.log(ov);
  console.log(logs.join('\n') || 'no errors');
  await browser.close();
})();
