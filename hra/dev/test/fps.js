const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const g = window.__game, P = g.plots; g.testMode = true; g.god = true;
    const step = (n) => { for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } };
    const out = {}, p = g.player;
    // nájdi pletivo blízko
    const ax = g.world.absX(p.body.position.x), az = g.world.absZ(p.body.position.z), S = P.secs;
    let wi = -1, bd = 1e9; for (let i = 0; i < P.n; i++) { if (S.t[i] !== 0) continue; const d = Math.hypot(S.x1[i] - ax, S.z1[i] - az); if (d < bd) { bd = d; wi = i; } }
    const mx = (S.x1[wi] + S.x2[wi]) / 2, mz = (S.z1[wi] + S.z2[wi]) / 2, L = Math.hypot(S.x2[wi] - S.x1[wi], S.z2[wi] - S.z1[wi]);
    const nx = -(S.z2[wi] - S.z1[wi]) / L, nz = (S.x2[wi] - S.x1[wi]) / L;
    p.body.position.set(g.world.localX(mx + nx * 1.6), 1, g.world.localZ(mz + nz * 1.6)); p.body.velocity.set(0, 0, 0); p.syncPrev();
    g.cameraRig.yaw = Math.atan2(nx, nz); g.cameraRig.pitch = -0.15; g.fpView = true;
    step(20);
    out.fp = g.fpView; out.modelHidden = !p.model.root.visible;
    // sekera na pletivo – nejde
    p.wi = 2; step(2); p.meleeAttack(); step(5); out.axeOnWire = P.secAlive(wi);
    // nožnice – prestrihne
    p.wi = 3; step(50); p.meleeAttack(); step(5); out.cutWire = !P.secAlive(wi);
    // prejsť dierou
    for (let i = 0; i < 90; i++) { p.body.velocity.x = -nx * 3; p.body.velocity.z = -nz * 3; step(1); }
    const side = (g.world.absX(p.body.position.x) - mx) * nx + (g.world.absZ(p.body.position.z) - mz) * nz;
    out.passedHole = side < -0.5;
    // drevený plot – 2 údery sekerou
    let wd = -1; bd = 1e9; for (let i = 0; i < P.n; i++) { if (S.t[i] !== 1) continue; const d = Math.hypot(S.x1[i] - mx, S.z1[i] - mz); if (d < bd) { bd = d; wd = i; } }
    const wx = (S.x1[wd] + S.x2[wd]) / 2, wz = (S.z1[wd] + S.z2[wd]) / 2, L2 = Math.hypot(S.x2[wd] - S.x1[wd], S.z2[wd] - S.z1[wd]);
    const nx2 = -(S.z2[wd] - S.z1[wd]) / L2, nz2 = (S.x2[wd] - S.x1[wd]) / L2;
    p.body.position.set(g.world.localX(wx + nx2 * 1.5), 1, g.world.localZ(wz + nz2 * 1.5)); p.syncPrev(); g.cameraRig.yaw = Math.atan2(nx2, nz2); step(30);
    p.wi = 2; step(2); p.meleeAttack(); step(60); p.meleeAttack(); step(5); out.woodBroken = !P.secAlive(wd);
    // sekera na civila
    const c = g.civilians.find((q) => !q.dead);
    if (c) { const cp = c.body.position; p.body.position.set(cp.x + 1.2, 1, cp.z); p.syncPrev(); g.cameraRig.yaw = Math.atan2(1, 0); g.cameraRig.pitch = -0.2; step(3); const h0 = c.health; p.meleeAttack(); step(3); out.axeCiv = h0 - c.health; }
    p.wi = 1; step(5);
    return out;
  });
  console.log(JSON.stringify(r));
  await page.evaluate(() => { const g = window.__game; g.flashOn = true; g.setNight(true, true); for (let i = 0; i < 10; i++) { g.frame(1 / 60); g.input.endFrame(); } g.lifeT = 0; g.lifeTick(0.016); g.render(); });
  await page.screenshot({ path: OUT + 'fps_pistol.png' });
  await page.evaluate(() => { const g = window.__game; g.player.wi = 2; g.setNight(false, true); for (let i = 0; i < 10; i++) { g.frame(1 / 60); g.input.endFrame(); } g.render(); });
  await page.screenshot({ path: OUT + 'fps_axe.png' });
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
