// porovnávacie snímky (pred/po optimalizácii): štart, ulica s autami, Prior – ENV: LABEL, HTML (iná zostava hry)
const { open } = require('./run.js');
const path = require('path');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  const L = process.env.LABEL || 'run', OUT = path.join(__dirname, '../out');
  await page.addInitScript(() => {});
  await page.evaluate(() => { const g = window.__game; g.loop = () => {}; g.settings.autoQ = false; });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start');
  await page.waitForFunction(() => window.__game.started, null, { timeout: 60000 });
  const settle = (cv) => page.evaluate(async (cv) => {
    const g = window.__game;
    if (cv) { const pl = g.player; pl.body.position.set(g.world.localX(cv[0]), 1.2, g.world.localZ(cv[2])); pl.body.velocity.set(0, 0, 0); g.cameraRig.yaw = Math.atan2(-(cv[3] - cv[0]), -(cv[5] - cv[2])); }
    for (let i = 0; i < 90; i++) { g.frame(1 / 60); g.input.endFrame(); if (i % 10 === 9) await new Promise((r) => setTimeout(r, 0)); }
    for (let i = 0; i < 3; i++) { g.frame(1 / 60); g.input.endFrame(); g.render(); await new Promise((r) => setTimeout(r, 0)); }
  }, cv);
  await settle(null);
  await page.screenshot({ path: path.join(OUT, 'shot_' + L + '_start.png') });
  // ulica s autami: najbližšie zaparkované auto pri štarte, pohľad zboku zo 7 m
  const cv = await page.evaluate(() => {
    const g = window.__game, p = g.player.body.position, W = g.world;
    const cars = g.vehicles.filter((v) => v.type === 'car' && v.parked && v.root).sort((a, b) => a.body.position.distanceTo(p) - b.body.position.distanceTo(p));
    const v = cars[0]; if (!v) return null; const q = v.body.position, ax = W.absX(q.x), az = W.absZ(q.z);
    return [ax + 7, 1.7, az + 3, ax, 0.8, az];
  });
  if (cv) { await settle(cv); await page.screenshot({ path: path.join(OUT, 'shot_' + L + '_auta.png') }); }
  const ang = 0.0349;
  await settle([-3400 - 48 * Math.cos(ang) - 38 * Math.sin(ang), 1.7, 528 + 48 * Math.sin(ang) - 38 * Math.cos(ang), -3400 - 18 * Math.cos(ang) + 6 * Math.sin(ang), 5.5, 528 + 18 * Math.sin(ang) + 6 * Math.cos(ang)]);
  await page.screenshot({ path: path.join(OUT, 'shot_' + L + '_prior.png') });
  console.log('ok', L, errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR') && !e.includes('willReadFrequently')).slice(0, 5).join('\n'));
  await browser.close();
})();
