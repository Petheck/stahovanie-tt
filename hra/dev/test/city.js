const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.god = true; g.skipHud = true; const { PDATA, THREE, Missile } = window.__dbg;
    const step = (n, keys = []) => { for (const k of keys) g.input.keys.add(k); for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } for (const k of keys) g.input.keys.delete(k); };
    const p = g.player, out = {};
    out.nb = g.city.n; out.lines = g.city.lines.length;
    const W = g.city.lines.find((L) => L.name === 'Winterova'); const C = [W.pts[0], W.pts[1]];
    p.body.position.set(g.world.localX(C[0]), 3, g.world.localZ(C[1])); p.syncPrev();
    step(30);
    out.origin = [g.world.origin.x, g.world.origin.y];
    out.street = document.getElementById('street').textContent;
    const t0 = performance.now(); step(600); out.msPerFrame = ((performance.now() - t0) / 600).toFixed(2);
    out.civ = g.civilians.length; out.traffic = g.trafficMgr.list.length;
    out.trafficSpeeds = g.trafficMgr.list.map((t) => (t.v.speed * 3.6).toFixed(0)).join(',');
    out.trafficFlipped = g.trafficMgr.list.filter((t) => t.v.isFlipped()).length;
    out.street2 = document.getElementById('street').textContent;
    out.poolAssigned = g.city.assigned.size;
    // raketa do budovy (strela z výšky na najbližšiu vyššiu budovu)
    const ax = g.world.absX(p.body.position.x), az = g.world.absZ(p.body.position.z);
    let bi = -1, bd = 1e9;
    for (let i = 0; i < g.city.n; i++) { if (g.city.bh[i] < 12) continue; const d = Math.hypot(g.city.bx[i] - ax, g.city.bz[i] - az); if (d < bd && d > 60) { bd = d; bi = i; } }
    out.target = { bi, h: g.city.bh[bi], hp: g.city.hp[bi], d: bd.toFixed(0) };
    const T = new THREE.Vector3(g.world.localX(g.city.bx[bi]), g.city.bh[bi] * 0.5, g.world.localZ(g.city.bz[bi]));
    let shots = 0;
    while (g.city.state[bi] === 0 && shots < 20) {
      const from = T.clone().add(new THREE.Vector3(250, 150, 80));
      const dir = T.clone().sub(from).normalize();
      const m = new Missile(from, dir.multiplyScalar(250), null, 'player', p, null);
      g.projectiles.missiles.push(m);
      step(90); shots++;
    }
    out.shots = shots; out.state = g.city.state[bi]; out.hpAfter = g.city.hp[bi];
    step(200);
    out.stateLater = g.city.state[bi]; out.curH = g.city.curH[bi].toFixed(2);
    out.destroyed = Array.from(g.city.state).filter((s) => s > 0).length;
    out.damaged = Array.from(g.city.hp).filter((h, i) => h < g.city.maxHp[i]).length;
    // ďaleký zásah mimo fyzikálnych telies (analytický raycast)
    let far = -1;
    for (let i = 0; i < g.city.n; i++) { const d = Math.hypot(g.city.bx[i] - ax, g.city.bz[i] - az); if (d > 700 && d < 900 && g.city.bh[i] > 8 && !g.city.assigned.has(i)) { far = i; break; } }
    const FT = new THREE.Vector3(g.world.localX(g.city.bx[far]), 4, g.world.localZ(g.city.bz[far]));
    const hr = window.__dbg.physRay(FT.clone().add(new THREE.Vector3(0, 60, 0)), FT.clone().add(new THREE.Vector3(0, -2, 0)), window.__dbg.CG.STATIC);
    out.farRay = hr ? { kind: hr.body.userData.kind, y: hr.point.y.toFixed(1), h: g.city.bh[far] } : null;
    g.resetMap(); step(10);
    out.afterReset = { destroyed: Array.from(g.city.state).filter((s) => s > 0).length, damaged: Array.from(g.city.hp).filter((h, i) => h < g.city.maxHp[i]).length, chunks: g.city.chunks.length };
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  const shot = async (name, fn) => { await page.evaluate(fn); await page.evaluate(() => { const g = window.__game; document.getElementById('hud').classList.add('hidden'); g.render(); }); await page.screenshot({ path: OUT + name + '.png' }); };
  const cam = (tx, ty, tz, dx, dy, dz) => `(() => { const g = window.__game; for (let i = 0; i < 5; i++) { g.frame(1/60); g.input.endFrame(); } g.camera.position.set(g.world.localX(${tx + dx}), ${ty + dy}, g.world.localZ(${tz + dz})); g.camera.lookAt(g.world.localX(${tx}), ${ty}, g.world.localZ(${tz})); g.camera.fov = 60; g.camera.near = 0.3; g.camera.far = 9000; g.camera.updateProjectionMatrix(); g.world.update(g.camera.position, g.camera.position, 0.016); g.cameraRig.mode = 'air'; g.city.visT = 0; g.city.update(0); })()`;
  const C = await page.evaluate(() => { const W = window.__game.city.lines.find((L) => L.name === 'Winterova'); return [W.pts[0], W.pts[1]]; });
  const K = await page.evaluate(() => window.__dbg.PDATA.poi['Kolonádový most']);
  await shot('p_center', cam(C[0], 5, C[1], 60, 30, 90));
  await shot('p_bridge', cam(K[0], 0, K[1], -250, 160, 220));
  await shot('p_aerial', cam(C[0] + 600, 0, C[1], 1400, 1600, 1500));
  await shot('p_base', cam(0, 0, 0, 200, 700, 1400));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
