const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.god = true;
    const step = (n, keys = []) => { for (const k of keys) g.input.keys.add(k); for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } for (const k of keys) g.input.keys.delete(k); };
    const p = g.player, HZ = 1500, out = {};
    p.body.position.set(g.world.localX(-1950 + 12), 1, g.world.localZ(HZ + 12)); p.syncPrev();
    const civPos = () => g.civilians.map((c) => c.body.position.clone());
    const c0 = civPos(); const tr = g.trafficMgr.list.map((t) => t.v.body.position.clone());
    const t0 = performance.now(); step(600); out.msPerFrame = ((performance.now() - t0) / 600).toFixed(2);
    const moved = g.civilians.filter((c, i) => c0[i] && c.body.position.distanceTo(c0[i]) > 2).length;
    out.civ = g.civilians.length; out.civMoved = moved;
    out.traffic = g.trafficMgr.list.length;
    out.trafficMoved = g.trafficMgr.list.filter((t, i) => tr[i] && t.v.body.position.distanceTo(tr[i]) > 20).length;
    out.trafficFlipped = g.trafficMgr.list.filter((t) => t.v.isFlipped()).length;
    out.trafficSpeeds = g.trafficMgr.list.map((t) => (t.v.speed * 3.6).toFixed(0)).join(',');
    out.trafficDamaged = g.trafficMgr.list.filter((t) => t.v.health < t.v.maxHealth).length;
    // streľba do chodca
    const near = g.civilians.filter((c) => !c.dead && !c.frozen).sort((a, b) => a.body.position.distanceTo(p.body.position) - b.body.position.distanceTo(p.body.position))[0];
    near.damage(100, p); step(30);
    out.civDead = near.dead; out.fleeing = g.civilians.filter((c) => c.state === 'flee').length; out.stars = g.wanted.stars;
    // ukradnutie auta z premávky
    const car = g.trafficMgr.list.filter((t) => !t.dead).sort((a, b) => a.v.body.position.distanceTo(p.body.position) - b.v.body.position.distanceTo(p.body.position))[0].v;
    const civBefore = g.civilians.length;
    p.body.position.set(car.body.position.x + 2, 1, car.body.position.z); p.syncPrev();
    g.enterVehicle(car); step(30);
    out.jacked = p.inVehicle === car && !car.traffic; out.driverOut = g.civilians.length - civBefore;
    step(120, ['KeyW']); out.jackedSpeed = (car.speed * 3.6).toFixed(0);
    g.exitVehicle(); step(5);
    return out;
  });
  console.log(JSON.stringify(r));
  const shot = async (name, fn) => { await page.evaluate(fn); await page.evaluate(() => { const g = window.__game; document.getElementById('hud').classList.add('hidden'); g.render(); }); await page.screenshot({ path: OUT + name + '.png' }); };
  const cam = (tx, ty, tz, dx, dy, dz) => `(() => { const g = window.__game; for (let i = 0; i < 30; i++) { g.frame(1/60); g.input.endFrame(); } g.camera.position.set(g.world.localX(${tx + dx}), ${ty + dy}, g.world.localZ(${tz + dz})); g.camera.lookAt(g.world.localX(${tx}), ${ty}, g.world.localZ(${tz})); g.camera.fov = 60; g.camera.near = 0.3; g.camera.updateProjectionMatrix(); g.world.update(g.camera.position, g.camera.position, 0.016); })()`;
  await shot('t_street', cam(-1950, 3, 1500, 40, 6, 18));
  await shot('t_square', cam(-2100, 4, 1420, 25, 14, 60));
  await shot('t_aerial', cam(-1900, 0, 1500, 500, 300, 350));
  await shot('t_tunnel', cam(6000, 6, 1500, -80, 12, 30));
  await shot('t_exit', cam(-40, 2, 1450, -60, 25, 80));
  await shot('t_base_air', cam(0, 0, 400, 300, 900, 1600));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
