const util = require('util'); util.inspect.defaultOptions.breakLength = Infinity;
const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.wanted.disabled = true;
    g.settings.mouseFlight = true;
    window.T = { g, step(n, keys = []) { for (const k of keys) g.input.keys.add(k); for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } for (const k of keys) g.input.keys.delete(k); } };
    window.J = g.vehicles.filter((x) => x.type === 'jet')[3];
    g.player.body.position.set(J.body.position.x + 3, 1, J.body.position.z); g.enterVehicle(J); T.step(10);
    window.setup = (alt, speed, pitchDeg = 0, hdg = -Math.PI / 2) => {
      if (J.destroyed) J.respawn(); J.health = J.maxHealth;
      const b = J.body;
      b.quaternion.setFromEuler(pitchDeg / 57.3, hdg, 0, 'YXZ');
      const f = J.forward(new J.renderPos.constructor()); J.renderQuat.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w); const ff = new J.renderPos.constructor(0, 0, -1).applyQuaternion(J.renderQuat);
      b.position.set(b.position.x, alt, b.position.z); b.velocity.set(ff.x * speed, ff.y * speed, ff.z * speed); b.angularVelocity.set(0, 0, 0);
      J.lastVel.set(ff.x * speed, ff.y * speed, ff.z * speed); J.gearDown = alt < 5; J.gearPos = alt < 5 ? 1 : 0; J.flaps = 0; J.flapsTarget = 0; J.throttle = 0.7; J.thrust = 50000; J.syncPrev(); J.stick.p = 0; J.stick.r = 0;
    };
    window.info = () => { const b = J.body; const f = new J.renderPos.constructor(0, 0, -1).applyQuaternion(J.bodyQuat()); return { alt: +b.position.y.toFixed(1), v: +b.velocity.length().toFixed(1), vy: +b.velocity.y.toFixed(1), pitch: +(Math.asin(f.y) * 57.3).toFixed(1), aoa: +(J.alpha * 57.3).toFixed(1), G: +J.gLoad.toFixed(1), stall: J.stalled, hp: Math.round(J.health), dest: J.destroyed }; };
    window.wB = () => new J.renderPos.constructor(J.body.angularVelocity.x, J.body.angularVelocity.y, J.body.angularVelocity.z).applyQuaternion(J.bodyQuat().invert());
  });
  const E = (fn, ...a) => page.evaluate(fn, ...a);
  console.log('hard landing (8 m/s)', await E(() => {
    const g = T.g, b = J.body;
    setup(6, 75, 3);
    b.velocity.y = -8; J.lastVel.y = -8; J.gearDown = true; J.gearPos = 1; J.throttle = 0;
    const log = [];
    const oe = J.explode.bind(J); J.explode = () => { log.push('EXPLODE hp=' + J.health + ' ' + new Error().stack.split('\n').slice(1, 6).join(' | ')); oe(); log.push('after explode v=' + J.body.velocity.length().toFixed(1) + ' w=' + J.body.angularVelocity.length().toFixed(1)); };
    const od = J.damage.bind(J); J.damage = (a, s, t) => { log.push('DMG ' + a.toFixed(0) + ' ' + new Error().stack.split('\n').slice(2, 4).join(' | ')); od(a, s, t); };
    for (let i = 0; i < 60; i++) { T.step(1); const w = J.body.angularVelocity; log.push([i, J.body.position.y.toFixed(2), J.body.velocity.y.toFixed(1), w.length().toFixed(1), J.destroyed ? 'D' : '', J.gear.map((g) => g.comp.toFixed(2)).join(',')].join(' ')); if (Math.abs(J.body.position.y) > 1000) break; }
    return log.join('\n');
  }));
  console.log('belly landing', await E(() => {
    const b = J.body; setup(4, 75, 2); b.velocity.y = -2; J.gearDown = false; J.gearPos = 0; J.throttle = 0; T.step(120); return info();
  }));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
