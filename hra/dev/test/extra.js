const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.wanted.disabled = true; g.god = true;
    const step = (n, keys = []) => { for (const k of keys) g.input.keys.add(k); for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } for (const k of keys) g.input.keys.delete(k); };
    const out = {};
    const s = g.vehicles.find((v) => v.variant === 'sedan');
    g.player.body.position.set(s.body.position.x + 2, 1, s.body.position.z); g.enterVehicle(s); step(20);
    const z0 = s.body.position.z; step(240, ['KeyW']);
    out.sedan = { v: (s.body.velocity.length() * 3.6).toFixed(0) + ' km/h', moved: (z0 - s.body.position.z).toFixed(0), up: s.isFlipped() ? 'flipped' : 'ok', gear: s.gear };
    g.input.hits.add('KeyF'); step(5);
    // strely stíhačky
    const J = g.vehicles.filter((v) => v.type === 'jet')[2];
    g.player.body.position.set(J.body.position.x + 3, 1, J.body.position.z); g.enterVehicle(J); step(5);
    const vis = () => J.pylonMeshes.map((m) => m.visible ? 1 : 0).join('');
    out.before = vis();
    for (let i = 0; i < 3; i++) { J.missileCooldown = 0; J.launchMissile(); step(5); }
    out.after3 = vis(); out.missilesInAir = g.projectiles.missiles.length;
    J.rearm(); out.rearm = vis();
    g.input.hits.add('KeyF'); step(5);
    // tank zničiť a obnoviť (materiály, dispose)
    const T = g.vehicles.find((v) => v.type === 'tank'); T.damage(99999, null, 'neutral'); step(10);
    out.tankDestroyed = T.destroyed; g.time += 61; step(5); out.tankRespawned = !T.destroyed;
    out.calls = g.renderer.info.render.calls;
    g.render(); 
    return out;
  });
  console.log(JSON.stringify(r));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
