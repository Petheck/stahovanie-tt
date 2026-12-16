const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 120000 });
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; const out = {};
    for (const variant of ['sedan', 'jeep']) {
      const car = g.vehicles.find((v) => v.type === 'car' && (variant === 'sedan' ? v.variant === 'sedan' : v.variant !== 'sedan') && !v.traffic && !v.parked);
      g.enterVehicle(car);
      car.body.position.set(g.world.localX(-700), 1.0, g.world.localZ(-307)); car.body.quaternion.setFromEuler(0, -Math.PI / 2, 0); car.body.velocity.set(0, 0, 0); car.body.angularVelocity.set(0, 0, 0);
      for (let i = 0; i < 30; i++) { g.frame(1 / 60); g.input.endFrame(); }
      const kmh = () => { const v = car.body.velocity; return Math.hypot(v.x, v.z) * 3.6; };
      const press = (code, on) => { if (on) g.input.keys.add(code); else g.input.keys.delete(code); };
      const place = () => { car.body.position.set(g.world.localX(-750), 1.0, g.world.localZ(-307)); car.body.quaternion.setFromEuler(0, -Math.PI / 2, 0); car.body.velocity.set(0, 0, 0); car.body.angularVelocity.set(0, 0, 0); car.gear = 1; for (let i = 0; i < 20; i++) { g.frame(1 / 60); g.input.endFrame(); } };
      place();
      let t = 0; press('KeyW', true);
      while (kmh() < 100 && t < 30) { g.frame(1 / 60); g.input.endFrame(); t += 1 / 60; }
      press('KeyW', false); const t100 = t.toFixed(1);
      const p0 = car.body.position.clone(); press('KeyS', true); let tb = 0;
      while (kmh() > 1 && tb < 15) { g.frame(1 / 60); g.input.endFrame(); tb += 1 / 60; }
      press('KeyS', false); const bd = car.body.position.distanceTo(p0).toFixed(1);
      place(); press('KeyW', true); let mx = 0; for (let i = 0; i < 28 * 60; i++) { g.frame(1 / 60); g.input.endFrame(); mx = Math.max(mx, kmh()); } press('KeyW', false);
      // ručná brzda v zákrute pri ~60 km/h
      place(); press('KeyW', true); let tt = 0; while (kmh() < 60 && tt < 20) { g.frame(1 / 60); g.input.endFrame(); tt += 1 / 60; } press('KeyW', false);
      const yaw0 = Math.atan2(-((new (window.__dbg.THREE.Vector3)(0, 0, -1)).applyQuaternion(car.body.quaternion)).x, 1);
      press('KeyA', true); press('Space', true); let slip = 0; for (let i = 0; i < 70; i++) { g.frame(1 / 60); g.input.endFrame(); const v = car.body.velocity, f = new (window.__dbg.THREE.Vector3)(0, 0, -1).applyQuaternion(car.body.quaternion); const sp = Math.hypot(v.x, v.z); if (sp > 1) slip = Math.max(slip, Math.acos(Math.max(-1, Math.min(1, (f.x * v.x + f.z * v.z) / sp))) * 57.3); }
      press('KeyA', false); press('Space', false); const after = kmh().toFixed(0);
      out[variant] = { t0to100: t100, brake100: bd + ' m / ' + tb.toFixed(1) + ' s', top28s: mx.toFixed(0), hbSlipDeg: slip.toFixed(0), hbSpeedAfter: after, flipped: car.isFlipped() };
      g.exitVehicle(false);
    }
    return out;
  });
  console.log(JSON.stringify(r));
  await browser.close();
})();
