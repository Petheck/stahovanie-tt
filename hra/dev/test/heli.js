const util = require('util'); util.inspect.defaultOptions.breakLength = Infinity;
const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.wanted.disabled = true;
    window.T = { g, step(n, keys = []) { for (const k of keys) g.input.keys.add(k); for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } for (const k of keys) g.input.keys.delete(k); }, hit(k) { g.input.hits.add(k); g.frame(1 / 60); g.input.endFrame(); } };
    window.H = g.vehicles.filter((x) => x.type === 'heli')[0];
    g.player.body.position.set(H.body.position.x + 4, 1, H.body.position.z); g.enterVehicle(H);
    window.info = () => { const b = H.body; const f = new H.renderPos.constructor(0, 0, -1).applyQuaternion(H.bodyQuat()); const r = new H.renderPos.constructor(1, 0, 0).applyQuaternion(H.bodyQuat()); return { y: +b.position.y.toFixed(1), ralt: +H.radarAlt.toFixed(1), vy: +b.velocity.y.toFixed(2), vh: +Math.hypot(b.velocity.x, b.velocity.z).toFixed(1), pitch: +(Math.asin(f.y) * 57.3).toFixed(1), roll: +(Math.asin(-r.y) * 57.3).toFixed(1), hdg: +(Math.atan2(f.x, -f.z) * 57.3).toFixed(0), rpm: +H.rpm.toFixed(2), col: +H.collective.toFixed(2), hp: Math.round(H.health) }; };
    // jednoduchý držiak výšky pre test (simuluje hráča s Shift/Ctrl)
    window.holdAlt = (alt, n, extra = []) => { for (let i = 0; i < n; i++) { const e = alt - H.body.position.y; const vy = H.body.velocity.y; const want = Math.max(-3, Math.min(3, e * 0.5)); const k = [...extra]; if (want - vy > 0.3) k.push('ShiftLeft'); else if (want - vy < -0.3) k.push('KeyC'); T.step(1, k); } };
  });
  const E = (fn, ...a) => page.evaluate(fn, ...a);
  console.log('spool 2s', await E(() => { T.step(120, ['ShiftLeft']); return info(); }));
  console.log('spool 4.5s', await E(() => { T.step(150, ['ShiftLeft']); return info(); }));
  console.log('climb', await E(() => { T.step(120, ['ShiftLeft']); return info(); }));
  console.log('hold 40m', await E(() => { holdAlt(40, 900); return info(); }));
  console.log('hover hands-off 5s', await E(() => { T.step(120); const p0 = H.body.position.clone(); T.step(300); const p1 = H.body.position; return { drift: +Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(1), ...info() }; }));
  console.log('forward W 6s', await E(() => { holdAlt(45, 360, ['KeyW']); return info(); }));
  console.log('release 4s', await E(() => { holdAlt(45, 240); return info(); }));
  console.log('right D 3s', await E(() => { holdAlt(45, 180, ['KeyD']); return info(); }));
  console.log('back S 3s', await E(() => { holdAlt(45, 180, ['KeyS']); return info(); }));
  console.log('yaw E 3s', await E(() => { const h0 = info().hdg; holdAlt(45, 180, ['KeyE']); return { dh: info().hdg - h0, ...info() }; }));
  console.log('settle', await E(() => { holdAlt(45, 300); return info(); }));
  // --- náklad: džíp
  for (const type of ['car', 'tank']) {
    console.log('--- lift', type, await E((type) => {
      const g = T.g;
      const V = g.vehicles.find((x) => x.type === type && !x.destroyed);
      const hp = H.body.position;
      V.body.position.set(hp.x, V.body.position.y + 0.3, hp.z); V.body.quaternion.set(0, 0, 0, 1); V.body.velocity.setZero(); V.body.angularVelocity.setZero(); V.body.wakeUp(); V.syncPrev();
      // nad vozidlo a zastaviť (v teste priamo)
      H.body.position.set(hp.x, V.body.position.y + 14, hp.z); H.body.velocity.setZero(); H.body.angularVelocity.setZero(); H.body.quaternion.set(0, 0, 0, 1); H.syncPrev();
      T.step(30);
      T.hit('KeyT');
      let t = 0;
      while (!H.cargo && t < 900) { H.body.velocity.x *= 0.9; H.body.velocity.z *= 0.9; T.step(1); t++; }
      const attached = !!H.cargo; const tAtt = (t / 60).toFixed(1);
      // stúpanie
      const y0 = V.body.position.y; let maxVy = 0;
      for (let i = 0; i < 600; i++) { T.step(1, ['ShiftLeft']); maxVy = Math.max(maxVy, H.body.velocity.y); }
      const climbAvg = (H.body.position.y - (y0 + 13)) / 10;
      const lifted = V.body.position.y - y0;
      const r = { attached, tAtt, cargoY: V.body.position.y.toFixed(1), lifted: lifted.toFixed(1), maxClimb: maxVy.toFixed(1), climbAvg: climbAvg.toFixed(1), heli: info() };
      // let vpred s nákladom
      holdAlt(H.body.position.y, 240, ['KeyW']);
      r.fwd = info(); r.cargoSwing = Math.hypot(V.body.position.x - H.body.position.x, V.body.position.z - H.body.position.z).toFixed(1);
      holdAlt(H.body.position.y, 300);
      // uvoľnenie
      T.hit('KeyT'); const yRel = V.body.position.y; T.step(120);
      r.released = { winch: H.winch, cargoYafter: V.body.position.y.toFixed(1), from: yRel.toFixed(1), cargoHp: Math.round(V.health) };
      holdAlt(40, 300);
      return r;
    }, type));
  }
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
