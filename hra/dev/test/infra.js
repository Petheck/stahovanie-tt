const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 60000 });
  const info = await page.evaluate(() => { const g = window.__game; return { ms: g.infraMs, counts: g.infra.counts, signs: g.infra.signCount, signals: g.signals.ctrl.length, heads: g.signals.heads.length, bus: g.infra.busStops.slice(0, 3) }; });
  console.log(JSON.stringify(info));
  const shot = async (name, fn) => { await page.evaluate(fn); await page.evaluate(() => { const g = window.__game; document.getElementById('hud').classList.add('hidden'); g.render(); }); await page.screenshot({ path: OUT + name + '.png' }); };
  const cam = (tx, ty, tz, dx, dy, dz) => `(() => { const g = window.__game; g.testMode = true; g.camera.position.set(g.world.localX(${tx + dx}), ${ty + dy}, g.world.localZ(${tz + dz})); g.focusPos.copy(g.camera.position); for (let i = 0; i < 3; i++) { g.frame(1/60); g.input.endFrame(); } g.camera.position.set(g.world.localX(${tx + dx}), ${ty + dy}, g.world.localZ(${tz + dz})); g.camera.lookAt(g.world.localX(${tx}), ${ty}, g.world.localZ(${tz})); g.camera.fov = 60; g.camera.updateProjectionMatrix(); g.world.update(g.camera.position, g.camera.position, 0.016); g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.infra.visT = 0; g.infra.update(0); })()`;
  const b = info.bus[0];
  await shot('i_bus', cam(b[0], 1.2, b[1], -Math.sin(b[2]) * 9 + 3, 2, -Math.cos(b[2]) * 9 + 3));
  const sp = await page.evaluate(() => { const g = window.__game, d = window.__dbg.PDATA.pl; return [d[0] / 2, d[1] / 2]; });
  // centrum – tabule obchodov (Winterova)
  const W = await page.evaluate(() => { const L = window.__game.city.lines.find((l) => l.name === 'Winterova'); return [L.pts[0], L.pts[1], L.pts[2], L.pts[3]]; });
  await shot('i_center', cam(W[0], 3, W[1], (W[2] - W[0]) * 2 + 6, 3, (W[3] - W[1]) * 2 + 6));
  const sg = await page.evaluate(() => { const g = window.__game, m = g.base.group.children.find((o) => o.material === g.infra.signMat); const p = m.geometry.attributes.position, n = m.geometry.attributes.normal; const i = 18 * 7; return [p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getZ(i)]; });
  await shot('i_sign', cam(sg[0], sg[1], sg[2], sg[3] * 14 + 3, -1.2, sg[4] * 14 + 3));
  const pole = await page.evaluate(() => { const d = window.__dbg.PDATA.ip; for (let i = 0; i < d.length; i += 4) if (d[i] === 12) return [d[i + 1] / 2, d[i + 2] / 2]; });
  await shot('i_power', cam(pole[0], 6, pole[1], 25, 5, 18));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
