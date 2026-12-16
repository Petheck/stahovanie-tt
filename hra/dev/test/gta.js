const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.god = true; g.skipHud = true; const { THREE, Missile } = window.__dbg;
    const step = (n, keys = []) => { for (const k of keys) g.input.keys.add(k); for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } for (const k of keys) g.input.keys.delete(k); };
    const out = {}, p = g.player;
    step(30);
    // navigácia na základňu
    let t0 = performance.now(); g.setWaypoint(-150, 120, 'Základňa'); out.routeMs = (performance.now() - t0).toFixed(1);
    const R = g.route; let len = 0; for (let k = 0; k < R.length - 2; k += 2) len += Math.hypot(R[k + 2] - R[k], R[k + 3] - R[k + 1]);
    const ax = g.world.absX(p.body.position.x), az = g.world.absZ(p.body.position.z);
    out.route = { pts: R.length / 2, len: Math.round(len), straight: Math.round(Math.hypot(ax + 150, az - 120)), end: [Math.round(R[R.length - 2]), Math.round(R[R.length - 1])] };
    let maxJump = 0; for (let k = 2; k < R.length - 2; k += 2) maxJump = Math.max(maxJump, Math.hypot(R[k + 2] - R[k], R[k + 3] - R[k + 1]));
    out.route.maxSegment = Math.round(maxJump);
    out.navinfo = document.getElementById('navinfo').textContent;
    // zaparkované autá
    step(400);
    out.parked = g.parkedMgr.list.length; out.traffic = g.trafficMgr.list.length; out.civ = g.civilians.length;
    const pc = g.parkedMgr.list[0];
    if (pc) {
      p.body.position.set(pc.body.position.x + 2.5, 1, pc.body.position.z); p.syncPrev(); step(5);
      out.nearestIsParked = g.nearestVehicle() === pc;
      g.enterVehicle(pc); step(10); out.stoleParked = p.inVehicle === pc && pc.stolen === true;
      step(120, ['KeyW']); out.parkedDriveKmh = Math.round(pc.speed * 3.6);
      g.exitVehicle(); step(10);
    }
    // únos auta z premávky
    const tr = g.trafficMgr.list.filter((t) => !t.dead)[0];
    if (tr) {
      const car = tr.v, civ0 = g.civilians.length;
      p.body.position.set(car.body.position.x + 2.5, 1, car.body.position.z); p.syncPrev(); step(3);
      g.enterVehicle(car); step(20);
      out.carjack = { inCar: p.inVehicle === car, trafficCleared: !car.traffic, driverFled: g.civilians.length > civ0 };
      g.exitVehicle(); step(5);
    }
    // zničenie budovy raketou
    const bx = g.world.absX(p.body.position.x), bz = g.world.absZ(p.body.position.z);
    let bi = -1, bd = 1e9; for (let i = 0; i < g.city.n; i++) { if (g.city.bh[i] < 9) continue; const d = Math.hypot(g.city.bx[i] - bx, g.city.bz[i] - bz); if (d < bd && d > 60) { bd = d; bi = i; } }
    const T = new THREE.Vector3(g.world.localX(g.city.bx[bi]), g.city.bh[bi] * 0.5, g.world.localZ(g.city.bz[bi]));
    let shots = 0;
    while (g.city.state[bi] === 0 && shots < 10) { const from = T.clone().add(new THREE.Vector3(200, 120, 60)); g.projectiles.missiles.push(new Missile(from, T.clone().sub(from).normalize().multiplyScalar(250), null, 'player', p, null)); step(80); shots++; }
    step(200);
    out.destroy = { shots, state: g.city.state[bi], tex: Array.from(g.city.stateData.slice(bi * 4, bi * 4 + 3)), collapsed: Array.from(g.city.state).filter((s) => s > 0).length };
    g.resetMap(); step(5);
    out.afterReset = { collapsed: Array.from(g.city.state).filter((s) => s > 0).length, tex: Array.from(g.city.stateData.slice(bi * 4, bi * 4 + 3)), parked: g.parkedMgr.list.length };
    t0 = performance.now(); step(300); out.msPerFrame = ((performance.now() - t0) / 300).toFixed(2);
    g.skipHud = false;
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  // veľká mapa
  await page.evaluate(() => { const g = window.__game; g.testMode = false; g.setWaypoint(-150, 120, 'Základňa'); g.toggleMap(true); g.bigmap.s = 0.12; g.bigmap.cx = -1800; g.bigmap.cz = 600; g.bigmap.draw(); });
  await page.screenshot({ path: OUT + 'g_map.png' });
  await page.evaluate(() => { const g = window.__game; g.bigmap.s = 1.2; g.bigmap.center(); g.bigmap.draw(); });
  await page.screenshot({ path: OUT + 'g_map2.png' });
  await page.evaluate(() => { const g = window.__game; g.toggleMap(false); g.testMode = true; document.getElementById('pause').classList.add('hidden'); g.paused = false; for (let i = 0; i < 10; i++) { g.frame(1 / 60); g.input.endFrame(); } g.render(); });
  await page.screenshot({ path: OUT + 'g_hud.png' });
  const shot = async (name, fn) => { await page.evaluate(fn); await page.evaluate(() => { const g = window.__game; document.getElementById('hud').classList.add('hidden'); g.render(); }); await page.screenshot({ path: OUT + name + '.png' }); };
  const cam = (tx, ty, tz, dx, dy, dz) => `(() => { const g = window.__game; for (let i = 0; i < 5; i++) { g.frame(1/60); g.input.endFrame(); } g.camera.position.set(g.world.localX(${tx + dx}), ${ty + dy}, g.world.localZ(${tz + dz})); g.camera.lookAt(g.world.localX(${tx}), ${ty}, g.world.localZ(${tz})); g.camera.fov = 60; g.camera.near = 0.3; g.camera.updateProjectionMatrix(); g.world.update(g.camera.position, g.camera.position, 0.016); g.city.visT = 0; g.city.update(0); })()`;
  const S = await page.evaluate(() => window.__dbg.PDATA.spawn);
  await shot('g_street', cam(S[0] + 40, 4, S[1] + 30, -30, 3, -40));
  await shot('g_houses', cam(S[0] - 600, 0, S[1] - 300, 80, 60, 90));
  await shot('g_center', cam(S[0], 0, S[1], 250, 160, 200));
  await shot('g_aerial', cam(S[0] + 300, 0, S[1] + 300, 900, 700, 900));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
