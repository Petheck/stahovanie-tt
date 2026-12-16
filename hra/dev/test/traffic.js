const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.skipHud = true; const { THREE } = window.__dbg;
    const step = (n) => { for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } };
    const out = { blockTests: [] }, p = g.player;
    step(600);
    out.traffic = g.trafficMgr.list.length; out.civ = g.civilians.length; out.crossers = g.civilians.filter((c) => c.crossing).length;
    // 1) hráč stojí v jazdnom pruhu pred idúcim autom
    let hits = 0;
    for (const td of g.trafficMgr.list.filter((t) => !t.dead).slice(0, 4)) {
      const v = td.v; let w = 0; while (v.speed < 6 && w++ < 300) step(1);
      const f = v.forward(new THREE.Vector3()), vp = v.body.position;
      const sp0 = v.speed;
      p.body.position.set(vp.x + f.x * 28, 1, vp.z + f.z * 28); p.body.velocity.set(0, 0, 0); p.syncPrev();
      const hp0 = p.health; let minD = 99;
      for (let i = 0; i < 360; i++) { step(1); minD = Math.min(minD, Math.hypot(v.body.position.x - p.body.position.x, v.body.position.z - p.body.position.z)); }
      if (p.health < hp0 || p.dead) hits++;
      out.blockTests.push({ v0: (sp0 * 3.6).toFixed(0), minDist: minD.toFixed(1), endKmh: (v.speed * 3.6).toFixed(0), hornWait: (td.hornWait || 0).toFixed(1), hp: p.health });
      if (p.dead) { g.respawnPlayer(); step(10); }
    }
    out.playerHits = hits;
    // 2) dlhá jazda: zrážky áut navzájom a s chodcami
    p.body.position.set(p.body.position.x, 1, p.body.position.z + 200); p.syncPrev();
    let carHits = 0, civDeaths0 = g.civilians.filter((c) => c.dead).length;
    const hp = new Map(); for (const t of g.trafficMgr.list) hp.set(t.v, t.v.health);
    step(1800);
    for (const t of g.trafficMgr.list) if (hp.has(t.v) && t.v.health < hp.get(t.v) - 1) carHits++;
    out.carDamaged = carHits; out.civDeaths = g.civilians.filter((c) => c.dead).length - civDeaths0;
    out.trafficNow = g.trafficMgr.list.length; out.stuck = g.trafficMgr.list.filter((t) => t.stuck > 8).length;
    out.speeds = g.trafficMgr.list.map((t) => Math.round(t.v.speed * 3.6)).join(',');
    out.crossersNow = g.civilians.filter((c) => c.crossing && !c.dead).length;
    // 3) uskakovanie: hráč v aute rúti na chodca
    const civ = g.civilians.find((c) => !c.dead && !c.frozen);
    if (civ) {
      const car = g.trafficMgr.list[0] ? g.trafficMgr.list[0].v : null;
      if (car) {
        g.trafficMgr.list[0].detach(); const cp = civ.body.position;
        car.body.position.set(cp.x - 30, 1, cp.z); car.body.quaternion.setFromEuler(0, -Math.PI / 2, 0); car.body.velocity.set(14, 0, 0); car.body.angularVelocity.set(0, 0, 0);
        p.body.position.set(cp.x - 30, 1, cp.z + 3); p.syncPrev(); g.enterVehicle(car);
        const c0 = cp.clone(); let dodged = false;
        for (let i = 0; i < 120; i++) { g.input.keys.add('KeyW'); step(1); if (civ.dodge > 0) dodged = true; }
        g.input.keys.delete('KeyW');
        out.dodge = { dodged, alive: !civ.dead, moved: civ.body.position.distanceTo(c0).toFixed(1) };
        g.exitVehicle(true);
      }
    }
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
