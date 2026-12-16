const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 120000 });
  const step = (n, keys = [], mouse = null) => page.evaluate(([n, keys, mouse]) => { const g = window.__game; g.testMode = true; for (const k of keys) g.input.keys.add(k); if (mouse) { g.input.mouse[mouse[0]] = mouse[1]; } for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } for (const k of keys) g.input.keys.delete(k); g.hud.update(1 / 60); g.render(); }, [n, keys, mouse]);
  const shot = (name) => page.screenshot({ path: OUT + name + '.jpg', type: 'jpeg', quality: 82 });
  const info = await page.evaluate(() => { const g = window.__game, p = g.player; return { wi: p.wi, key: p.weapon.key, fp: g.fpView, items: p.weapons.map((w) => w.key).join(',') }; });
  console.log(JSON.stringify(info));
  await step(30);
  await page.evaluate(() => { const g = window.__game; g.player.wi = 1; g.cameraRig.pitch = -0.05; });
  await step(20); await shot('g1_pistol');
  await step(20, [], [2, true]); await shot('g2_ads'); await step(1, [], [2, false]);
  // koleso: držať Tab + pohyb myši doprava dole
  await page.evaluate(() => { const g = window.__game; g.input.keys.add('Tab'); for (let i = 0; i < 10; i++) { g.input.dx = 12; g.input.dy = 6; g.frame(1 / 60); g.input.endFrame(); } g.hud.update(1 / 60); g.render(); });
  await shot('g3_wheel');
  const sel = await page.evaluate(() => { const g = window.__game; g.input.keys.delete('Tab'); g.frame(1 / 60); g.input.endFrame(); return { sel: g.wheel.sel, key: g.player.weapon.key }; });
  console.log('wheel', JSON.stringify(sel));
  // vodka: 3 dúšky
  await page.evaluate(() => { const g = window.__game; g.player.wi = g.player.weapons.findIndex((w) => w.key === 'vodka'); });
  for (let k = 0; k < 3; k++) { await step(5); await page.evaluate(() => { const g = window.__game; g.input.mouseHits[0] = true; g.input.mouse[0] = true; }); await step(1); await page.evaluate(() => { window.__game.input.mouse[0] = false; }); if (k === 0) { await step(50); await shot('g4_drinking'); await step(70); } else await step(120); }
  await step(30); await shot('g5_drunk');
  const dr = await page.evaluate(() => ({ drunk: window.__game.drunk.toFixed(2), sips: window.__game.vodka.sips, filter: window.__game.canvas.style.filter }));
  console.log('drunk', JSON.stringify(dr));
  // auto
  await page.evaluate(() => { const g = window.__game; g.drunk = 0; const car = g.vehicles.find((v) => v.type === 'car' && v.variant === 'sedan' && !v.traffic); g.enterVehicle(car); car.body.position.set(g.world.localX(-700), 1, g.world.localZ(-307)); car.body.quaternion.setFromEuler(0, -Math.PI / 2, 0); });
  await step(240, ['KeyW']); await step(20, ['KeyS']); await shot('g6_car');
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR_parallel')).join('\n').slice(0, 1500));
  await browser.close();
})();
