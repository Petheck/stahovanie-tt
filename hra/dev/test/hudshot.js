// HUD: minimapa s trasou, značka cieľa, koleso zbraní – ENV: LABEL, VW/VH
const { open } = require('./run.js');
const path = require('path');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  const L = process.env.LABEL || 'hud', OUT = path.join(__dirname, '../out');
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start');
  await page.waitForFunction(() => window.__game && window.__game.started, null, { timeout: 300000 });
  const step = (n) => page.evaluate(async (n) => { const g = window.__game; for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); if (i % 10 === 9) await new Promise((r) => setTimeout(r, 0)); } g.render(); }, n);
  await page.evaluate(() => { const g = window.__game; g.loop = () => {}; const r = g.city.nearestRoad(-3300, 420, 7, 1, 200); window.__wp = [r.x, r.z]; g.setWaypoint(r.x, r.z, 'Test'); });
  await step(60);
  await page.screenshot({ path: path.join(OUT, 'hud_' + L + '_mapa.png') });
  // pohľad na značku cieľa z 25 m
  await page.evaluate(() => { const g = window.__game, pl = g.player; const [wx, wz] = window.__wp; let bx = wx + 30, bz = wz + 8; for (const [ox, oz] of [[30, 8], [-30, 8], [30, -8], [-30, -8], [8, 30], [-8, 30], [8, -30], [-8, -30]]) { let hit = false; g.city.near(wx + ox, wz + oz, 4, (i) => { if (g.city.dist2D(i, wx + ox, wz + oz) < 1.5) hit = true; }); if (!hit) { bx = wx + ox; bz = wz + oz; break; } } pl.body.position.set(g.world.localX(bx), 1.2, g.world.localZ(bz)); pl.body.velocity.set(0, 0, 0); g.cameraRig.yaw = Math.atan2(bx - wx, bz - wz); g.cameraRig.pitch = 0.02; });
  await step(60);
  await page.screenshot({ path: path.join(OUT, 'hud_' + L + '_ciel.png') });
  // koleso: podržaný Tab a pohyb myši doprava hore
  await page.evaluate(() => { const g = window.__game, inp = g.input; inp.keys ? inp.keys.add('Tab') : 0; const d = inp.down.bind(inp); inp.down = (k) => k === 'Tab' || d(k); });
  for (let i = 0; i < 20; i++) await page.evaluate(() => { const g = window.__game; g.input.dx += 6; g.input.dy -= 4; g.frame(1 / 60); g.input.endFrame && 0; g.render(); g.hud.update && g.hud.update(1 / 60); });
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(OUT, 'hud_' + L + '_koleso.png') });
  // menu pauzy a mobil
  await page.evaluate(() => { const g = window.__game; g.input.down = () => false; if (g.wheel) g.wheel.open = false; g.frame(1 / 60); g.render(); g.paused = true; document.getElementById('pause').classList.remove('hidden'); });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT, 'hud_' + L + '_menu.png') });
  await page.evaluate(() => document.querySelector('.pmTabs button[data-tab="ovladanie"]').click()); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT, 'hud_' + L + '_menu2.png') });
  await page.evaluate(() => { const g = window.__game; document.getElementById('pause').classList.add('hidden'); g.paused = false; g.phone.open(); });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, 'hud_' + L + '_mobil.png') });
  await page.evaluate(() => window.__game.phone.choose('places')); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT, 'hud_' + L + '_mobil2.png') });
  console.log('ok', L, errors.filter((e) => !/GPU stall|KHR|willReadFrequently|readback/.test(e)).slice(0, 5).join('\n'));
  await browser.close();
})();
