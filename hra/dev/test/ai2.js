const util = require('util'); util.inspect.defaultOptions.breakLength = Infinity;
const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.skipHud = true; g.god = true;
    window.T = { g, step(n, keys = []) { for (const k of keys) g.input.keys.add(k); for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } for (const k of keys) g.input.keys.delete(k); } };
  });
  const E = (fn, ...a) => page.evaluate(fn, ...a);
  // výstrel na základni → hľadanosť
  console.log('shot near guards', await E(() => {
    const g = T.g; const p = g.player;
    p.body.position.set(g.world.localX(0), 1, g.world.localZ(470)); p.syncPrev(); T.step(30);
    g.input.locked = true; g.input.mouse[0] = true; T.step(20); g.input.mouse[0] = false; g.input.locked = false;
    T.step(60);
    return { stars: g.wanted.stars, heat: g.wanted.heat, soldierStates: g.soldiers.map((s) => s.state[0]).join('') };
  }));
  console.log('player shoots soldier', await E(() => {
    const g = T.g; const s = g.soldiers.find((x) => !x.dead);
    s.damage(999, g.player); T.step(10);
    return { stars: g.wanted.stars, heat: g.wanted.heat };
  }));
  await E(() => { const g = T.g; g.god = true; const p = g.player; if (p.dead) g.respawnPlayer(); g.wanted.setLevel(5); p.body.position.set(p.body.position.x + 20000, 1, p.body.position.z); p.syncPrev(); g.wanted.lastSeen = -100; });
  const st = [];
  for (let k = 0; k < 20; k++) st.push(await E(() => { const g = T.g; for (let i = 0; i < 600; i++) { g.frame(1 / 60); g.input.endFrame(); } return g.wanted.stars + (g.wanted.seen ? 's' : ''); }));
  console.log('decay far away', st.join(','), await E(() => T.g.wanted.units.length));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
