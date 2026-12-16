const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 60000 }); await page.waitForTimeout(500);
  console.log('pbr', await page.evaluate(() => window.__game.pbrState));
  const shot = async (name, fn) => { await page.evaluate(fn); await page.evaluate(() => { const g = window.__game; document.getElementById('hud').classList.add('hidden'); g.render(); }); await page.screenshot({ path: OUT + name + '.png' }); };
  const cam = (tx, ty, tz, dx, dy, dz) => `(() => { const g = window.__game; g.testMode = true; g.camera.position.set(g.world.localX(${tx + dx}), ${ty + dy}, g.world.localZ(${tz + dz})); for (let i = 0; i < 3; i++) { g.frame(1/60); g.input.endFrame(); } g.camera.position.set(g.world.localX(${tx + dx}), ${ty + dy}, g.world.localZ(${tz + dz})); g.camera.lookAt(g.world.localX(${tx}), ${ty}, g.world.localZ(${tz})); g.camera.fov = 60; g.camera.near = 0.3; g.camera.updateProjectionMatrix(); g.world.update(g.camera.position, g.camera.position, 0.016); g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.focusPos.copy(g.camera.position); g.focusPos.y = 1; g.cityGrass.last.set(1e9,1e9); g.cityGrass.update(); })()`;
  const S = await page.evaluate(() => window.__dbg.PDATA.spawn);
  await shot('l_street', cam(S[0] + 40, 4, S[1] + 30, -30, 3, -40));
  await shot('l_gate', cam(-3547, 1, 905, 15.5, 5, 7.4));
  await shot('l_road', cam(S[0], 0, S[1], 12, 2.2, 8));
  await shot('l_air', cam(S[0] + 200, 0, S[1] + 100, 160, 110, 160));
  const info = await page.evaluate(() => { const g = window.__game; const r = g.renderer.info.render; return { tris: r.triangles, calls: r.calls, doors: g.city.doorOf.size, grass: g.cityGrass.mesh.count }; });
  console.log(JSON.stringify(info));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
