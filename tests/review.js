// visit random campus spots in several eras: from the air and at eye level
const { chromium } = require('playwright');
const fs = require('fs'), pathm = require('path');
const ROOT = require('path').resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
(async () => {
  const seed = +(process.argv[2] || 1), out = process.argv[3] || 'rv';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1100, height: 680 } });
  await page.route('http://localhost:8123/**', (route) => {
    const u = new URL(route.request().url()); let f = pathm.join(ROOT, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html';
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'nf' });
    route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[pathm.extname(f)] || 'application/octet-stream' } });
  });
  const logs = []; page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await page.goto('http://localhost:8123/gatech/?still=2&year=2026', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__stillDone || window.__error, null, { timeout: 200000 });
  const years = [1895, 1920, 1945, 1965, 1985, 2005, 2026];
  for (let i = 0; i < years.length; i++) {
    for (const mode of ['air', 'eye']) {
      const info = await page.evaluate(async ({ y, mode, seed, i }) => {
        const a = window.__app;
        let s = seed * 9301 + i * 49297 + (mode === 'eye' ? 7 : 0);
        const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
        a.clock.pause(); a.clock.set(y);
        const recs = a.records.filter((r) => r.campus && !r.partOf && !r.hidden && r.name && r.built <= y && r.gone > y && !r.undated);
        const r = recs[Math.floor(rnd() * recs.length)];
        const az = rnd() * Math.PI * 2;
        if (mode === 'air') {
          if (a.state.mode !== 'orbit') a.setMode('orbit');
          const g = a.terrain.heightAt(r.cx, r.cz);
          a.camera.position.set(r.cx + Math.sin(az) * 130, g + 85, r.cz + Math.cos(az) * 130);
          a.controls.target.set(r.cx, g + 8, r.cz); a.controls.update();
        } else {
          const d = Math.sqrt(r.area) / 2 + 26;
          const sp = a.streetView.standAt(r.cx + Math.sin(az) * d, r.cz + Math.cos(az) * d) || { x: r.cx + Math.sin(az) * d, z: r.cz + Math.cos(az) * d };
          const p = a.camera.position.clone().set(sp.x, 0, sp.z);
          const face = Math.atan2(r.cx - sp.x, r.cz - sp.z);      // toward the building
          a.walkFrom(p, -((face + Math.PI) * 180) / Math.PI); a.walk.pitch = 0.1; a.walk.apply();
        }
        for (let k = 0; k < 3; k++) a.onFrame(0.016);
        a.step();
        return `${y} ${mode} ${r.name} (${r.built}) at ${Math.round(r.cx)},${Math.round(r.cz)}`;
      }, { y: years[i], mode, seed, i });
      await page.waitForTimeout(200);
      const f = `${out}_${years[i]}_${mode}.png`;
      await page.screenshot({ path: f, timeout: 180000 });
      console.log(f, info);
    }
  }
  console.log(logs.join('\n') || 'no errors');
  await browser.close();
})();
