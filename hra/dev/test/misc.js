const util = require('util'); util.inspect.defaultOptions.breakLength = Infinity;
const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.skipHud = true; g.wanted.disabled = true; g.god = true;
    window.T = { g, step(n, keys = []) { for (const k of keys) g.input.keys.add(k); for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } for (const k of keys) g.input.keys.delete(k); }, hit(k) { g.input.hits.add(k); g.frame(1 / 60); g.input.endFrame(); } };
    window.hdg = (v) => { const f = v.forward(new v.renderPos.constructor()); return Math.atan2(f.x, -f.z) * 57.3; };
  });
  const E = (fn, ...a) => page.evaluate(fn, ...a);
  console.log('nose wheel E', await E(() => {
    const g = T.g, J = g.vehicles.filter((x) => x.type === 'jet')[1];
    g.player.body.position.set(J.body.position.x + 3, 1, J.body.position.z); g.enterVehicle(J); T.step(10);
    J.throttle = 0.35; T.step(180);
    const h0 = hdg(J); T.step(120, ['KeyE']); const h1 = hdg(J);
    const r = { v: J.body.velocity.length().toFixed(1), dHdgE: (h1 - h0).toFixed(1) };
    T.step(120, ['KeyQ']); r.dHdgQ = (hdg(J) - h1).toFixed(1);
    J.throttle = 0; T.step(200, ['Space']); r.stopV = J.body.velocity.length().toFixed(2);
    T.hit('KeyF'); T.step(10);
    return r;
  }));
  console.log('tank ballistics + props', await E(() => {
    const g = T.g, V = g.vehicles.filter((x) => x.type === 'tank')[0]; // v garáži, smer sever
    // presuň tank na voľnú plochu pred sudy (sudy na x=-520..-517, z=118..119)
    V.body.position.set(g.world.localX(-519), 0.9, g.world.localZ(175)); V.body.quaternion.set(0, 0, 0, 1); V.syncPrev();
    g.player.body.position.set(V.body.position.x + 3, 1, V.body.position.z); g.enterVehicle(V); T.step(60);
    // mierenie na sudy (56 m pred tankom)
    const barrels = g.props.filter((p) => p.def.type === 'barrel' && Math.abs(p.def.ax + 518.8) < 2);
    const b0 = barrels.map((p) => p.body.position.clone());
    g.cameraRig.yaw = 0; g.cameraRig.pitch = -0.08; T.step(200);
    g.input.locked = true; g.input.mouse[0] = true; T.step(1); g.input.mouse[0] = false; g.input.locked = false;
    const traj = []; let maxY = 0;
    for (let i = 0; i < 120; i++) { T.step(1); const s = g.projectiles.list.find((p) => p.kind === 'shell'); if (s) { traj.push(s.pos.y.toFixed(1)); maxY = Math.max(maxY, s.pos.y); } }
    const moved = barrels.map((p, i) => p.body.position.distanceTo(b0[i]).toFixed(1));
    T.step(60);
    const r = { traj: traj.slice(0, 6).join(','), barrelsMoved: moved.join(','), tankRecoilV: V.body.velocity.length().toFixed(2) };
    // vysoká elevácia – oblúk
    g.cameraRig.pitch = 0.3; T.step(240);
    g.input.locked = true; g.input.mouse[0] = true; T.step(1); g.input.mouse[0] = false; g.input.locked = false;
    const t2 = []; let n = 0;
    for (let i = 0; i < 600; i++) { T.step(1); const s = g.projectiles.list.find((p) => p.kind === 'shell'); if (!s) break; if (i % 30 === 0) t2.push(s.pos.y.toFixed(0)); n++; }
    r.arc = t2.join(','); r.flightS = (n / 60).toFixed(1); r.elev = (V.gunPitch * 57.3).toFixed(1);
    T.hit('KeyF'); T.step(10);
    return r;
  }));
  console.log('origin shift in flight', await E(() => {
    const g = T.g, J = g.vehicles.filter((x) => x.type === 'jet')[2];
    g.player.body.position.set(J.body.position.x + 3, 1, J.body.position.z); g.enterVehicle(J); T.step(5);
    const b = J.body; b.position.set(1900, 800, 0); b.quaternion.setFromEuler(0, -Math.PI / 2, 0); b.velocity.set(200, 0, 0); J.lastVel.set(200, 0, 0); J.gearDown = false; J.gearPos = 0; J.throttle = 0.6; J.thrust = 40000; J.syncPrev();
    const o0 = g.world.origin.x; const abs0 = g.world.absX(b.position.x);
    const log = [];
    for (let i = 0; i < 120; i++) { T.step(1); }
    const abs1 = g.world.absX(b.position.x);
    return { originBefore: o0, originAfter: g.world.origin.x, localX: b.position.x.toFixed(1), absTravel: (abs1 - abs0).toFixed(1), v: b.velocity.length().toFixed(1), hp: J.health, base: g.base.group.position.x.toFixed(0) };
  }));
  console.log('eject + parachute', await E(() => {
    const g = T.g, p = g.player; T.hit('KeyF'); T.step(2);
    const r = { inVeh: !!p.inVehicle, y0: p.body.position.y.toFixed(0), vy0: p.body.velocity.y.toFixed(1) };
    T.step(120);
    r.vyFree = p.body.velocity.y.toFixed(1);
    g.input.hits.add('Space'); T.step(1);
    r.chute = p.chuteOpen;
    T.step(240); r.vyChute = p.body.velocity.y.toFixed(1);
    window.__r = r; return r;
  }));
  for (let k = 0; k < 60; k++) { const done = await E(() => { const g = T.g, p = g.player; for (let i = 0; i < 8 && p.body.position.y > 1.2; i++) T.step(30, ['KeyW']); return p.body.position.y <= 1.2; }); if (done) break; }
  console.log('landed', await E(() => { const g = T.g, p = g.player, r = {};
    r.landed = p.body.position.y.toFixed(2); r.chuteAfter = p.chuteOpen; r.hp = p.health.toFixed(0);
    return r;
  }));
  console.log('death + respawn', await E(() => {
    const g = T.g, p = g.player; g.god = false; g.wanted.disabled = false; g.wanted.setLevel(3);
    p.damage(1000, null); T.step(60);
    const r = { dead: p.dead, deadScreen: !document.getElementById('dead').classList.contains('hidden') };
    T.step(300);
    r.afterDead = p.dead; r.stars = g.wanted.stars; r.posAbs = [g.world.absX(p.body.position.x).toFixed(0), g.world.absZ(p.body.position.z).toFixed(0)]; r.hp = p.health; r.units = g.wanted.units.length;
    return r;
  }));
  console.log('fall onto base & walls', await E(() => {
    const g = T.g, p = g.player; g.god = true; g.wanted.disabled = true;
    // chôdza proti stene hangáru 3 (zatvorený) – nesmie prejsť
    p.body.position.set(g.world.localX(-100), 1, g.world.localZ(-55)); p.body.velocity.setZero(); p.syncPrev();
    g.cameraRig.yaw = Math.PI; // pozerá na juh → W ide na juh (do hangáru)
    T.step(600, ['KeyW', 'ShiftLeft']);
    const zIn = g.world.absZ(p.body.position.z);
    // bok vrát
    p.body.position.set(g.world.localX(-100 + 25.5), 1, g.world.localZ(-55)); p.syncPrev(); T.step(400, ['KeyW']);
    const zSide = g.world.absZ(p.body.position.z);
    return { stoppedAtZ: zIn.toFixed(2), sideZ: zSide.toFixed(2), y: p.body.position.y.toFixed(2) };
  }));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
