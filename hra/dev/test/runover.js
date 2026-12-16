const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.wanted.disabled = true;
    const step = (n, keys = []) => { for (const k of keys) g.input.keys.add(k); for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } for (const k of keys) g.input.keys.delete(k); };
    // džíp prejde vojaka
    const v = g.vehicles.find((x) => x.type === 'car'); const s = g.soldiers[0];
    v.body.position.set(3000, 0.9, 3000); v.body.quaternion.set(0, 0, 0, 1); v.syncPrev();
    s.body.position.set(3000, 0.95, 2960); s.think = () => { s.desired.set(0, 0, 0); }; s.syncPrev();
    g.player.body.position.set(3002, 1, 3000); g.enterVehicle(v); step(5);
    v.body.velocity.set(0, 0, -20); step(150, ['KeyW']);
    return { soldierHp: s.health.toFixed(0), dead: s.dead, carHp: Math.round(v.health) };
  });
  console.log(r, errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
