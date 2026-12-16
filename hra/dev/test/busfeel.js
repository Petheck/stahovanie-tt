const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  console.log(await page.evaluate(() => {
    const g = window.__game; g.testMode = true; const step = (n) => { for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } };
    const bus = new window.__dbg.Car(-760, -307, -Math.PI / 2, false, 'bus', 2); g.vehicles.push(bus);
    g.enterVehicle(bus); step(60);
    const kmh = () => bus.body.velocity.length() * 3.6, press = (c, on) => on ? g.input.keys.add(c) : g.input.keys.delete(c);
    press('KeyW', true); let t = 0, t30 = 0; while (kmh() < 50 && t < 40) { step(1); t += 1 / 60; if (!t30 && kmh() >= 30) t30 = t; } const t50 = t;
    let mx = 0; for (let i = 0; i < 20 * 60; i++) { step(1); mx = Math.max(mx, kmh()); } press('KeyW', false);
    const v0 = kmh(), p0 = bus.body.position.clone(); press('KeyS', true); let tb = 0; while (kmh() > 1 && tb < 20) { step(1); tb += 1 / 60; } press('KeyS', false);
    return JSON.stringify({ t0to30: t30.toFixed(1), t0to50: t50.toFixed(1), topAfter20s: mx.toFixed(0), brakeFrom: v0.toFixed(0), brakeDist: bus.body.position.distanceTo(p0).toFixed(1), brakeT: tb.toFixed(1), gear: bus.gear, flipped: bus.isFlipped() });
  }));
  await browser.close();
})();
