const util = require('util'); util.inspect.defaultOptions.breakLength = Infinity;
const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.wanted.disabled = true; g.god = true;
    window.T = { g, step(n, keys = []) { for (const k of keys) g.input.keys.add(k); for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } for (const k of keys) g.input.keys.delete(k); } };
    const v = g.vehicles.find((x) => x.type === 'car'); window.CAR = v;
    v.body.position.set(3000, 1.2, 3000); v.syncPrev(); g.player.body.position.set(3002, 1, 3000); g.enterVehicle(v); T.step(30);
  });
  const params = JSON.parse(process.argv[2] || '[[2.0,1.9,0.4,10]]');
  for (const [gf, gr, ri, sk] of params) {
    const res = [];
    for (const sp of [14, 20, 26, 32]) {
      const r = await page.evaluate(([gf, gr, ri, sk, sp]) => {
        const v = CAR; v.gripF = gf; v.gripR = gr; v.rollBase = ri; v.rollSlope = sk;
        v.body.position.set(3000, 0.85, 3000); v.body.quaternion.set(0, 0, 0, 1); v.body.velocity.set(0, 0, -sp); v.body.angularVelocity.set(0, 0, 0); v.syncPrev();
        T.step(30, ['KeyW']);
        let minUp = 1, maxLat = 0;
        const sp0 = v.body.velocity.length();
        for (let i = 0; i < 18; i++) { T.step(10, ['KeyD', 'KeyW']); const q = v.body.quaternion; const up = q.vmult(new v.body.position.constructor(0, 1, 0)); minUp = Math.min(minUp, up.y); const f = v.forward(new v.renderPos.constructor()); maxLat = Math.atan2(f.x, -f.z) * 57.3; }
        return { hd: maxLat.toFixed(0), v0: +sp0.toFixed(1), minUp: +minUp.toFixed(2), vEnd: +v.body.velocity.length().toFixed(1) };
      }, [gf, gr, ri, sk, sp]);
      res.push(sp + ':' + (r.minUp < 0.3 ? 'FLIP' : 'ok(' + r.minUp + ')') + ' v0=' + r.v0 + ' hd=' + r.hd);
    }
    // ručná brzda
    const hb = await page.evaluate(() => {
      const v = CAR; v.body.position.set(3000, 0.85, 3000); v.body.quaternion.set(0, 0, 0, 1); v.body.velocity.set(0, 0, -20); v.body.angularVelocity.set(0, 0, 0); v.syncPrev();
      T.step(20, ['KeyW']);
      const f0 = v.forward(new v.renderPos.constructor()); const h0 = Math.atan2(f0.x, -f0.z);
      T.step(60, ['KeyD', 'Space']);
      const f = v.forward(new v.renderPos.constructor()); const h1 = Math.atan2(f.x, -f.z);
      const b = v.body; const vv = b.velocity; const sl = Math.acos((f.x * vv.x + f.z * vv.z) / Math.max(0.1, Math.hypot(vv.x, vv.z))) * 57.3;
      return { dHdg: +((h1 - h0) * 57.3).toFixed(0), slip: +sl.toFixed(0), v: +vv.length().toFixed(1) };
    });
    console.log(JSON.stringify([gf, gr, ri, sk]), res.join('  '), 'HB:', JSON.stringify(hb));
  }
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
