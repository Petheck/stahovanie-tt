const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.god = true; g.wanted.disabled = true;
    const p = g.player; p.body.position.set(g.world.localX(-1950), 1, g.world.localZ(1300)); p.syncPrev();
    const still = new Map();
    for (let s = 0; s < 40; s++) { for (let i = 0; i < 60; i++) { g.frame(1 / 60); g.input.endFrame(); }
      for (const t of g.trafficMgr.list) { if (t.dead) continue; still.set(t, t.v.speed < 0.5 ? (still.get(t) || 0) + 1 : 0); } }
    const out = [];
    for (const [t, n] of still) if (n > 6) {
      const v = t.v, b = v.body, q = v.bodyQuat(); const f = new p.renderPos.constructor(0, 0, -1).applyQuaternion(q);
      const from = f.clone().multiplyScalar(2.7).add(b.position); from.y = 0.6; const to = f.clone().multiplyScalar(5).add(from);
      const { physRay, CG } = window.__dbg; const h = physRay(from, to, CG.VEHICLE | CG.PLAYER | CG.NPC | CG.PROP, b);
      out.push({ route: t.route.pts.length, i: t.i, x: g.world.absX(b.position.x).toFixed(0), z: g.world.absZ(b.position.z).toFixed(0), hdg: (Math.atan2(f.x, -f.z) * 57).toFixed(0), thr: v.ctrl.throttle.toFixed(2), hb: v.ctrl.handbrake, hit: h ? (h.body.userData.kind + ':' + (h.body.userData.entity && h.body.userData.entity.variant)) : null, still: n });
    }
    return out;
  });
  console.log(JSON.stringify(r, null, 0));
  await browser.close();
})();
