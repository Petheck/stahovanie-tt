// test OD Prior: hráč stojí na podlahách, prejde dverami dnu, vyvezie sa eskalátorom hore aj dole, dvere sa otvárajú, výkon
const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start');
  await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true;
    const ang = .0349, c = Math.cos(ang), n = Math.sin(ang);
    const W = (s, t) => [-3400 - s * c + t * n, 528 + s * n + t * c];
    const pl = g.player, B = pl.body, out = { ms: g.prior && g.prior.ms, bodies: g.prior && g.prior.bodies.length, bays: g.city.bays.filter((b) => b.prior).length };
    const tp = (s, t, y) => { const [x, z] = W(s, t); B.position.set(g.world.localX(x), y, g.world.localZ(z)); B.velocity.set(0, 0, 0); pl.prevPos.copy(B.position); };
    const step = (k) => { for (let i = 0; i < k; i++) { g.frame(1 / 60); g.input.endFrame(); } };
    const L = () => { const x = g.world.absX(B.position.x), z = g.world.absZ(B.position.z), dx = x + 3400, dz = z - 528; return [+(-dx * c + dz * n).toFixed(2), +(dx * n + dz * c).toFixed(2), +B.position.y.toFixed(2), pl.grounded ? 'g' : 'air', (pl.groundBody && pl.groundBody.userData && pl.groundBody.userData.esc) || 0].join(' '); };
    // smer chôdze (s, t) -> uhol kamery
    const face = (ds, dt) => { const dx = -ds * c + dt * n, dz = ds * n + dt * c; g.cameraRig.yaw = Math.atan2(-dx, -dz); };
    const walk = (ds, dt, k) => { g.input.keys.add('KeyW'); for (let i = 0; i < k; i++) { face(ds, dt); g.frame(1 / 60); g.input.endFrame(); } g.input.keys.delete('KeyW'); step(10); };
    step(30);
    tp(15, 17.5, 1.3); step(90); out.gf = L();
    tp(40, 20, 6.2); step(90); out.f1 = L();
    tp(52, 45, 6.2); step(90); out.f1hall = L();
    // eskalátor hore: stoj na spodnej doske, posuň sa na pás
    tp(40.7, 32.4, 1.2); step(30); walk(0, 1, 40); out.upOn = L(); step(60 * 8); out.upMid = L(); step(60 * 12); out.upEnd = L();
    // eskalátor dole
    tp(42.5, 42.6, 6.0); step(30); walk(0, -1, 40); out.dnOn = L(); step(60 * 8); out.dnMid = L(); step(60 * 9); out.dnEnd = L();
    // zvonka severnými dverami dnu a chodbou na juh
    tp(-5, 17.5, 1.0); step(30);
    const d0 = g.prior.U.uDoor.value[1];
    walk(1, 0, 90); out.door1 = [d0, +g.prior.U.uDoor.value[1].toFixed(2)].join('>'); out.inNorth = L();
    walk(1, 0, 240); out.corridor = L();
    // na západ cez zádverie von
    tp(34.6, 21, 1.2); step(20); walk(0, -1, 260); out.westOut = L();
    // výkon: pohľady
    const cam = g.camera, info = g.renderer.info; info.autoReset = false;
    const shot = (s, t, y, s2, t2, y2) => { const [x, z] = W(s, t), [x2, z2] = W(s2, t2); cam.position.set(g.world.localX(x), y, g.world.localZ(z)); cam.lookAt(g.world.localX(x2), y2, g.world.localZ(z2)); cam.updateMatrixWorld(); g.lifeT = 0; g.lifeTick(.3); g.render(); info.reset(); g.render(); return info.render.calls + ' / ' + Math.round(info.render.triangles / 1000) + 'k'; };
    out.perfOut = shot(48, -38, 1.7, 18, 6, 5.5);
    out.perfIn = shot(8, 17.6, 1.65, 30, 17.6, 1.3);
    out.perf1F = shot(42.5, 47, 6.55, 42, 20, 6.3);
    const ms = g.prior.meshes; out.meshes = Object.keys(ms).map((k) => k + ':' + Math.round(ms[k].geometry.attributes.position.count / 1000) + 'k').join(' ');
    out.civ = g.civilians.length + ' (1F ' + g.civilians.filter((q) => q.prior1F).length + ')';
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR') && !e.includes('willReadFrequently')).join('\n').slice(0, 1500));
  await browser.close();
})();
