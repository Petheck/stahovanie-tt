const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open({ w: 1280, h: 720 });
  await page.click('#start'); await page.waitForTimeout(300);
  await page.evaluate(() => { const g = window.__game; g.testMode = true; g.wanted.disabled = true; g.god = true; document.getElementById('hud').classList.add('hidden'); for (let i = 0; i < 30; i++) { g.frame(1 / 60); g.input.endFrame(); } });
  const look = async (name, fn) => { await page.evaluate(fn); await page.evaluate(() => window.__game.render()); await page.screenshot({ path: OUT + name + '.png' }); };
  const cam = (tx, ty, tz, dx, dy, dz) => `(() => { const g = window.__game; g.camera.position.set(g.world.localX(${tx + dx}), ${ty + dy}, g.world.localZ(${tz + dz})); g.camera.lookAt(g.world.localX(${tx}), ${ty}, g.world.localZ(${tz})); g.camera.fov = 50; g.camera.near = 0.3; g.camera.updateProjectionMatrix(); g.world.update(g.camera.position, g.camera.position, 0.016); })()`;
  await look('m_jet', cam(-60, 1.8, -105, 9, 3, 9));
  await look('m_tank', cam(-562, 1.4, 114, 8, 3, -7));
  await look('m_heli', cam(370, 2, -85, 13, 4, -12));
  await look('m_station', cam(80, 4, 3680, -30, 10, 55));
  console.log(errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
