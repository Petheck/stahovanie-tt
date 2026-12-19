const util = require('util'); util.inspect.defaultOptions.breakLength = Infinity;
const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  await page.evaluate(()=>{window.__game.testMode=true;});
  await page.fill('#nick','Pilot'); await page.click('#startbtn');
  await page.waitForFunction(()=>window.__game.started);
  await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.wanted.disabled = true;
    // Dlhé aerodynamické skúšky presahujú obrys V01. Pristátie a skúšky
    // v airfield.js a flight-controls.js používajú normálnu hranicu mapy.
    g.playBorder.update = () => {};
    g.skipHud = true;
    g.settings.mouseFlight = true;
    window.T = { g, step(n, keys = []) { for (const k of keys) g.input.keys.add(k); for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } for (const k of keys) g.input.keys.delete(k); } };
    window.J = g.vehicles.filter((x) => x.type === 'jet')[3];
    g.player.body.position.set(J.body.position.x + 3, 1, J.body.position.z); g.enterVehicle(J); T.step(10);
    window.setup = (alt, speed, pitchDeg = 0, hdg = -Math.PI / 2) => {
      if (J.destroyed) J.respawn(); J.health = J.maxHealth;
      const b = J.body;
      b.quaternion.setFromEuler(pitchDeg / 57.3, hdg, 0, 'YXZ');
      const f = J.forward(new J.renderPos.constructor()); J.renderQuat.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w); const ff = new J.renderPos.constructor(0, 0, -1).applyQuaternion(J.renderQuat);
      b.position.set(g.world.localX(-1260), alt, g.world.localZ(180)); b.velocity.set(ff.x * speed, ff.y * speed, ff.z * speed); b.angularVelocity.set(0, 0, 0);
      J.lastVel.set(ff.x * speed, ff.y * speed, ff.z * speed); J.gearDown = alt < 5; J.gearPos = alt < 5 ? 1 : 0; J.flaps = 0; J.flapsTarget = 0; J.throttle = 0.7; J.thrust = 50000; J.syncPrev(); J.stick.p = 0; J.stick.r = 0;
    };
    window.info = () => { const b = J.body; const f = new J.renderPos.constructor(0, 0, -1).applyQuaternion(J.bodyQuat()); return { alt: +b.position.y.toFixed(1), v: +b.velocity.length().toFixed(1), vy: +b.velocity.y.toFixed(1), pitch: +(Math.asin(f.y) * 57.3).toFixed(1), aoa: +(J.alpha * 57.3).toFixed(1), G: +J.gLoad.toFixed(1), stall: J.stalled, hp: Math.round(J.health), dest: J.destroyed }; };
    window.wB = () => new J.renderPos.constructor(J.body.angularVelocity.x, J.body.angularVelocity.y, J.body.angularVelocity.z).applyQuaternion(J.bodyQuat().invert());
  });
  const E = (fn, ...a) => page.evaluate(fn, ...a);
  console.log('loop', await E(() => {
    setup(1500, 220); J.throttle = 1;
    let rot = 0, maxG = 0, t = 0, minAlt = 1e9;
    for (let i = 0; i < 2400 && rot < 360; i++) { J.stick.p = 1; T.step(1); t++; rot += wB().x / 60 * 57.3; maxG = Math.max(maxG, J.gLoad); minAlt = Math.min(minAlt, J.body.position.y); }
    return { rot: rot.toFixed(0), t: (t / 60).toFixed(1), maxG: maxG.toFixed(1), minAlt: minAlt.toFixed(0), ...info() };
  }));
  console.log('roll', await E(() => {
    setup(1500, 200); J.throttle = 0.8;
    let rot = 0, t = 0;
    for (let i = 0; i < 600 && Math.abs(rot) < 360; i++) { J.stick.r = 1; T.step(1); t++; rot += -wB().z / 60 * 57.3; }
    T.step(90);
    return { rot: rot.toFixed(0), t: (t / 60).toFixed(2), ...info() };
  }));
  console.log('roll slow 90m/s', await E(() => {
    setup(1500, 90); let rot = 0, t = 0;
    for (let i = 0; i < 600 && Math.abs(rot) < 360; i++) { J.stick.r = 1; T.step(1); t++; rot += -wB().z / 60 * 57.3; }
    return { rot: rot.toFixed(0), t: (t / 60).toFixed(2) };
  }));
  console.log('stall', await E(() => {
    setup(1500, 120); J.throttle = 0;
    let st = false, at = null, out = [];
    for (let i = 0; i < 1200; i++) { J.stick.p = 1; T.step(1); if (J.stalled && J.airborne && !st) { st = true; at = info(); } if (i % 60 === 0) out.push([info().v, info().aoa, info().stall ? 'S' : '-'].join('/')); if (st && i > 300) break; }
    const r = { stalled: st, at, samples: out.join(' ') };
    // zotavenie: pustiť knipel, plný plyn
    for (let i = 0; i < 600; i++) { J.stick.p = 0; J.throttle = 1; T.step(1); }
    r.recovered = info();
    return r;
  }));
  console.log('level trim 150', await E(() => { setup(1000, 150); J.throttle = 0.55; T.step(600); return info(); }));
  console.log('landing', await E(() => {
    delete T.g.playBorder.update;
    const g = T.g, b = J.body;
    setup(22, 74, -2.0, -Math.PI / 2);
    b.position.x = g.world.localX(-1310 - 120); b.position.z = g.world.localZ(180); J.syncPrev();
    J.gearDown = true; J.gearPos = 1; J.flapsTarget = 1; J.flaps = 1; J.throttle = 0.4; J.thrust = 28000;
    let touch = null; const log = []; let maxDmg = 0;
    for (let i = 0; i < 3600; i++) {
      const vy = b.velocity.y, h = b.position.y - 1.8;
      const target = h > 6 ? -2.8 : -1.0;
      const contact = J.gear.some((gg) => gg.contact);
      if (contact && !touch) { touch = { vy: vy.toFixed(2), v: b.velocity.length().toFixed(1), x: g.world.absX(b.position.x).toFixed(0) }; }
      if (!touch) { J.stick.p = Math.max(-1, Math.min(1, J.stick.p * 0 + 0.25 * (target - vy) + 0.05)); J.throttle = Math.max(0.1, Math.min(0.9, 0.4 + 0.05 * (72 - b.velocity.length()))); T.step(1); }
      else { J.stick.p = 0; J.throttle = 0; T.step(1, ['Space']); }
      if (i % 120 === 0) log.push([h.toFixed(1), vy.toFixed(1), b.velocity.length().toFixed(0), (J.alpha * 57.3).toFixed(0)].join('/'));
      if (touch && b.velocity.length() < 0.3) break;
    }
    return { touch, end: info(), endX: g.world.absX(b.position.x).toFixed(0), log: log.join(' ') };
  }));
  console.log('hard landing (8 m/s)', await E(() => {
    const g = T.g, b = J.body;
    setup(6, 75, 3);
    b.velocity.y = -8; J.lastVel.y = -8; J.gearDown = true; J.gearPos = 1; J.throttle = 0;
    T.step(120); return info();
  }));
  console.log('belly landing', await E(() => {
    const b = J.body; setup(4, 75, 2); b.velocity.y = -2; J.gearDown = false; J.gearPos = 0; J.throttle = 0; T.step(120); return info();
  }));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
