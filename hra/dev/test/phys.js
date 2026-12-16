const util = require('util'); util.inspect.defaultOptions.breakLength = Infinity; util.inspect.defaultOptions.depth = 4;
const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start');
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.paused = false;
    window.T = {
      g,
      step(n, keys = []) { for (const k of keys) g.input.keys.add(k); for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } for (const k of keys) g.input.keys.delete(k); },
      hit(k) { g.input.hits.add(k); g.frame(1 / 60); g.input.endFrame(); },
      veh(type, idx = 0) { return g.vehicles.filter((v) => v.type === type)[idx]; },
      enter(v) { const b = v.body.position; g.player.body.position.set(b.x + 2, 1, b.z); g.enterVehicle(v); },
      info(v) { const b = v.body; const q = b.quaternion; const up = new (g.player.body.position.constructor)(0, 1, 0); q.vmult(up, up); const f = new (g.player.body.position.constructor)(0, 0, -1); q.vmult(f, f); return { x: +b.position.x.toFixed(1), y: +b.position.y.toFixed(2), z: +b.position.z.toFixed(1), v: +b.velocity.length().toFixed(1), upY: +up.y.toFixed(2), hdg: +(Math.atan2(f.x, -f.z) * 57.3).toFixed(0), pitch: +(Math.asin(f.y) * 57.3).toFixed(1), hp: Math.round(v.health), dest: v.destroyed }; },
    };
    g.wanted.disabled = true; g.god = true;
  });
  const E = (fn, ...a) => page.evaluate(fn, ...a);
  // ---------------- DŽÍP
  console.log('--- DŽÍP');
  console.log(await E(() => { const v = T.veh('car', 0); T.enter(v); T.step(30); return T.info(v); }));
  console.log('W 4s', await E(() => { const v = T.veh('car', 0); T.step(240, ['KeyW']); return [T.info(v), v.gear, Math.round(v.rpm)]; }));
  console.log('W+D 2s', await E(() => { const v = T.veh('car', 0); T.step(120, ['KeyW', 'KeyD']); return T.info(v); }));
  console.log('S 3s brake', await E(() => { const v = T.veh('car', 0); T.step(180, ['KeyS']); return [T.info(v), v.gear]; }));
  console.log('S 2s reverse', await E(() => { const v = T.veh('car', 0); T.step(120, ['KeyS']); return [T.info(v), v.gear]; }));
  // prevrátenie: vonku na rovine, vysoká rýchlosť + prudká zákruta
  console.log('rollover', await E(() => {
    const g = T.g, v = T.veh('car', 0);
    v.body.position.set(v.body.position.x + 1500, 1.2, v.body.position.z + 1500); v.body.quaternion.setFromEuler(0, 0, 0); v.body.velocity.set(0, 0, -36); v.body.angularVelocity.set(0, 0, 0); v.syncPrev();
    T.step(20, ['KeyW']);
    const res = []; let minUp = 1;
    for (let i = 0; i < 12; i++) { T.step(15, ['KeyW', 'KeyD']); const inf = T.info(v); minUp = Math.min(minUp, inf.upY); }
    return { minUp, after: T.info(v), flipT: v.flipTimer };
  }));
  console.log('handbrake drift', await E(() => {
    const v = T.veh('car', 0);
    v.unflip(); v.body.velocity.set(0, 0, -25); v.body.quaternion.setFromEuler(0, 0, 0); v.syncPrev(); T.step(10, ['KeyW']);
    const h0 = T.info(v).hdg; T.step(40, ['KeyD', 'Space']); const i = T.info(v);
    const b = v.body; const f = new (b.velocity.constructor)(0, 0, -1); b.quaternion.vmult(f, f);
    const slip = Math.acos(Math.max(-1, Math.min(1, f.dot(b.velocity) / Math.max(0.1, b.velocity.length())))) * 57.3;
    return { dHdg: i.hdg - h0, slipDeg: slip.toFixed(0), v: i.v };
  }));
  await E(() => { T.hit('KeyF'); T.step(30); });
  // ---------------- TANK
  console.log('--- TANK');
  console.log(await E(() => { const v = T.veh('tank', 1); T.enter(v); T.step(30); return T.info(v); }));
  console.log('W 6s', await E(() => { const v = T.veh('tank', 1); T.step(360, ['KeyW']); return T.info(v); }));
  console.log('S 2s', await E(() => { const v = T.veh('tank', 1); T.step(120, ['KeyS']); return T.info(v); }));
  console.log('stop 3s', await E(() => { const v = T.veh('tank', 1); T.step(180); return T.info(v); }));
  console.log('A 4s (na mieste)', await E(() => { const v = T.veh('tank', 1); const a = T.info(v); T.step(240, ['KeyA']); const b = T.info(v); return [a, b]; }));
  console.log('turret', await E(() => { const v = T.veh('tank', 1); const g = T.g; g.cameraRig.yaw += 1.5; T.step(60); const y1 = v.turretYaw; T.step(60); return [y1 * 57.3, v.turretYaw * 57.3]; }));
  console.log('fire', await E(() => {
    const v = T.veh('tank', 1); const g = T.g;
    // rozmiestni sudy pred tankom
    T.step(200);
    g.input.mouse[0] = true; g.input.locked = true;
    T.step(1); g.input.mouse[0] = false; g.input.locked = false;
    const out = [['afterFire', g.projectiles.list.length, v.reload.toFixed(2), v.gunPitch * 57.3, g.cameraRig.aimPoint.distanceTo(v.renderPos)]]; let n = 0;
    for (let i = 0; i < 60; i++) { T.step(5); const pr = g.projectiles.list.filter((p) => p.kind === 'shell')[0]; if (pr) out.push([+pr.pos.y.toFixed(1), +pr.vel.y.toFixed(1)]); }
    return { traj: out.slice(0, 10), impactPred: v.hasImpact, reload: v.reload.toFixed(1) };
  }));
  await E(() => { T.hit('KeyF'); T.step(30); });
  console.log('ERRORS:', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
