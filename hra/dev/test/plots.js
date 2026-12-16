const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const g = window.__game, P = g.plots; g.testMode = true; g.skipHud = true;
    const step = (n) => { for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } };
    const out = { ms: g.plotsMs, plots: P.plotCount, secs: P.n, gates: P.gates.length, trees: P.treeCount, bushes: P.bushCount };
    // brána: postav hráča k najbližšej bráne a otvor ju
    const p = g.player, ax = g.world.absX(p.body.position.x), az = g.world.absZ(p.body.position.z);
    let gt = null, bd = 1e9; for (const q of P.gates) { if (q.door) continue; const d = Math.hypot(q.x - ax, q.z - az); if (d < bd) { bd = d; gt = q; } }
    out.gateDist = Math.round(bd);
    const mx = gt.x + gt.ux * gt.w / 2 - gt.nx * 2, mz = gt.z + gt.uz * gt.w / 2 - gt.nz * 2;
    p.body.position.set(g.world.localX(mx), 1, g.world.localZ(mz)); p.syncPrev(); step(30);
    out.live = P.live.size; out.near = !!P.nearestGate(mx, mz);
    // prejsť zatvorenou bránou nejde
    const walk = (n) => { for (let i = 0; i < n; i++) { p.body.velocity.x = gt.nx * 3; p.body.velocity.z = gt.nz * 3; step(1); } };
    walk(90); const inside0 = (g.world.absX(p.body.position.x) - mx) * gt.nx + (g.world.absZ(p.body.position.z) - mz) * gt.nz;
    p.body.position.set(g.world.localX(mx), 1, g.world.localZ(mz)); p.syncPrev(); step(5);
    P.toggleGate(gt); step(80);
    out.open = gt.open;
    walk(90); const inside1 = (g.world.absX(p.body.position.x) - mx) * gt.nx + (g.world.absZ(p.body.position.z) - mz) * gt.nz;
    out.passClosed = inside0.toFixed(1); out.passOpen = inside1.toFixed(1);
    out.gate = { x: gt.x, z: gt.z, nx: gt.nx, nz: gt.nz };
    return out;
  });
  console.log(JSON.stringify(r));
  const g0 = r.gate;
  const shot = async (name, fn) => { await page.evaluate(fn); await page.evaluate(() => { const g = window.__game; document.getElementById('hud').classList.add('hidden'); g.render(); }); await page.screenshot({ path: OUT + name + '.png' }); };
  const cam = (tx, ty, tz, dx, dy, dz) => `(() => { const g = window.__game; for (let i = 0; i < 5; i++) { g.frame(1/60); g.input.endFrame(); } g.camera.position.set(g.world.localX(${tx + dx}), ${ty + dy}, g.world.localZ(${tz + dz})); g.camera.lookAt(g.world.localX(${tx}), ${ty}, g.world.localZ(${tz})); g.camera.fov = 60; g.camera.near = 0.3; g.camera.updateProjectionMatrix(); g.world.update(g.camera.position, g.camera.position, 0.016); g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); })()`;
  await shot('p_gate', cam(g0.x, 1, g0.z, -g0.nx * 12 + 4, 5, -g0.nz * 12 + 4));
  await shot('p_gate_air', cam(g0.x, 0, g0.z, -g0.nx * 50 + 30, 45, -g0.nz * 50 + 30));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
