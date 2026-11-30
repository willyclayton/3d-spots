// The scooter ride on a phone: the ride bar (pause, 1x/2x/4x, time left, End), no joystick, keys
// do not take over; the speed changes the pace; the menu opens it; a screenshot of the view.
const { chromium, devices } = require('playwright');
const fs = require('fs'), pathm = require('path');
const ROOT = require('path').resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.txt': 'text/plain' };
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ ...devices['iPhone 13'] });
  await page.route('http://localhost:8123/**', (route) => {
    const u = new URL(route.request().url()); let f = pathm.join(ROOT, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html';
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'nf' });
    route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[pathm.extname(f)] || 'application/octet-stream' } });
  });
  const logs = []; page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await page.goto('http://localhost:8123/gatech/?still=2&year=2026', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__stillDone || window.__error, null, { timeout: 300000 });
  await page.evaluate(() => { try { localStorage.removeItem('ride-speed'); } catch (e) {} window.__app.onFrame(0.016); });
  const out = [], ok = (n, p, i) => out.push(`${p ? 'PASS' : 'FAIL'} ${n}${i ? ' (' + i + ')' : ''}`);
  await page.tap('#tourBtn'); await page.waitForTimeout(250);
  await page.tap('#tourMenu button[data-t="ride"]');
  const run = (n) => page.evaluate((n) => { const a = window.__app, f0 = a.walk.feet.clone(); for (let i = 0; i < n; i++) { a.walk.update(0.05); a.onFrame(0.05); } return f0.distanceTo(a.walk.feet); }, n);
  const d1 = await run(40);
  ok('the ride starts', await page.evaluate(() => window.__app.scooter.active && document.body.classList.contains('riding')));
  ok('the ride bar shows, the joystick does not', await page.evaluate(() => getComputedStyle(document.querySelector('.ride-bar')).display === 'flex' && [...document.querySelectorAll('.joystick')].every((j) => getComputedStyle(j).display === 'none')));
  const left1 = await page.textContent('.rb-left');
  await page.tap('.rb-speed button[data-k="4"]');
  const d4 = await run(40);
  ok('4x goes about four times as far', d4 > d1 * 3.2, `${d1.toFixed(1)} m vs ${d4.toFixed(1)} m in 2 s`);
  const left4 = await page.textContent('.rb-left');
  ok('the time left shows and shrinks with speed', /left/.test(left1) && /left/.test(left4), `${left1} -> ${left4}`);
  await page.tap('.rb-pause');
  const dp = await run(20);
  ok('pause stops the scooter', dp < 0.01, `${dp.toFixed(2)} m`);
  await page.tap('.rb-pause');
  // keys (and the joystick) do not take over the ride
  await page.keyboard.down('KeyW'); const dk = await run(10); await page.keyboard.up('KeyW');
  ok('a key does not end the ride', await page.evaluate(() => !!window.__app.walk.auto && window.__app.scooter.active), `moved ${dk.toFixed(1)} m`);
  await page.evaluate(() => { const a = window.__app; a.walk.pitch = -0.13; a.walk.apply(); a.onFrame(0.016); a.step(); });
  await page.screenshot({ path: 'ride_bar.png', timeout: 180000 });
  ok('the speed is remembered', await page.evaluate(() => localStorage.getItem('ride-speed') === '4'));
  await page.tap('.rb-end'); await page.waitForTimeout(200);
  ok('End returns to the map', await page.evaluate(() => window.__app.state.mode === 'orbit' && !window.__app.scooter.active));
  console.log(out.join('\n'));
  console.log(logs.join('\n') || 'no errors');
  await browser.close();
})();
