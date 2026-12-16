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
  console.log('5 stars, 60 s simulation', await E(() => {
    const g = T.g; const p = g.player;
    p.body.position.set(g.world.localX(300), 1, g.world.localZ(700)); p.syncPrev();
    g.wanted.setLevel(5);
    const log = []; let minJetAlt = 1e9, minHeliAlt = 1e9; const t0 = performance.now(); let frames = 0;
    for (let s = 0; s < 60; s++) {
      for (let i = 0; i < 60; i++) { g.frame(1 / 60); g.input.endFrame(); frames++; g.wanted.lastSeen = g.time; }
      for (const u of g.wanted.units) { if (u.v.destroyed) continue; if (u.v.type === 'jet') minJetAlt = Math.min(minJetAlt, u.v.body.position.y); if (u.v.type === 'attack') minHeliAlt = Math.min(minHeliAlt, u.v.body.position.y); }
      if (s % 10 === 9) log.push(s + 1 + 's: ' + g.wanted.units.map((u) => u.v.type[0] + (u.v.destroyed ? 'X' : '') + Math.round(u.v.body.position.distanceTo(p.body.position))).join(',') + ' hp=' + p.health.toFixed(0) + ' proj=' + g.projectiles.list.length + ' parts=' + (g.effects.fire.n + g.effects.smoke.n));
    }
    const ms = (performance.now() - t0) / frames;
    return { log, minJetAlt: minJetAlt.toFixed(0), minHeliAlt: minHeliAlt.toFixed(0), msPerFrame: ms.toFixed(2), playerDead: p.dead };
  }));
  console.log('no god: damage taken over 30s at 3 stars', await E(() => {
    const g = T.g; g.god = false; const p = g.player; p.health = 100; p.armor = 50;
    p.body.position.set(g.world.localX(150), 1, g.world.localZ(150)); p.syncPrev();
    g.wanted.setLevel(3); const hp = [];
    for (let s = 0; s < 30; s++) { for (let i = 0; i < 60; i++) { g.frame(1 / 60); g.input.endFrame(); } hp.push(Math.round(p.health) + '/' + Math.round(p.armor)); if (p.dead) break; }
    return { hp: hp.join(' '), dead: p.dead };
  }));
  console.log('decay far away', await E(() => {
    const g = T.g; g.god = true; const p = g.player;
    if (p.dead) { g.respawnPlayer(); }
    g.wanted.setLevel(5);
    p.body.position.set(p.body.position.x + 20000, 1, p.body.position.z); p.syncPrev(); g.wanted.lastSeen = -100;
    const st = [];
    for (let s = 0; s < 200; s++) { for (let i = 0; i < 60; i++) { g.frame(1 / 60); g.input.endFrame(); } if (s % 10 === 9) st.push(g.wanted.stars + (g.wanted.seen ? 's' : '')); }
    return { stars: st.join(','), units: g.wanted.units.length, origin: g.world.origin.x };
  }));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
