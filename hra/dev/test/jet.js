const util = require('util'); util.inspect.defaultOptions.breakLength = Infinity;
const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  await page.evaluate(()=>{window.__game.testMode=true;});
  await page.fill('#nick','Pilot'); await page.click('#startbtn');
  await page.waitForFunction(()=>window.__game.started);
  await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.wanted.disabled = true; g.god = false;
    // Dlhé aerodynamické skúšky presahujú obrys V01. Pristátie a skúšky
    // v airfield.js a flight-controls.js používajú normálnu hranicu mapy.
    g.playBorder.update = () => {};
    g.skipHud = true;
    g.settings.mouseFlight = false;
    window.T = { g, step(n, keys = []) { for (const k of keys) g.input.keys.add(k); for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } for (const k of keys) g.input.keys.delete(k); },
      hit(k) { g.input.hits.add(k); g.frame(1 / 60); g.input.endFrame(); } };
    const jets = g.vehicles.filter((x) => x.type === 'jet'); window.J = jets[3];
    J.body.position.set(g.world.localX(-1260),1.8,g.world.localZ(180));
    J.body.quaternion.setFromEuler(0,-Math.PI/2,0);
    J.body.aabbNeedsUpdate=true; J.syncPrev();
    g.enterVehicle(J); T.step(30);
    // Každý manéver začína s vodorovným letom, aj keď posledný skončil v klesaní.
    window.level = speed => {
      const b=J.body;
      b.position.set(g.world.localX(-1260),1500,g.world.localZ(180));
      b.quaternion.setFromEuler(0,-Math.PI/2,0);
      b.velocity.set(speed,0,0); b.angularVelocity.setZero(); b.aabbNeedsUpdate=true;
      J.lastVel.set(speed,0,0); J.stick.p=J.stick.r=g.kbPitch=g.kbRoll=J.alphaTrim=0;
      J.syncPrev();
    };
    window.info = () => { const b = J.body; const f = J.forward(new J.renderPos.constructor()); return { x: +b.position.x.toFixed(0), alt: +b.position.y.toFixed(1), v: +b.velocity.length().toFixed(1), vy: +b.velocity.y.toFixed(1), pitch: +(Math.asin(f.y) * 57.3).toFixed(1), aoa: +(J.alpha * 57.3).toFixed(1), G: +J.gLoad.toFixed(1), stall: J.stalled, air: J.airborne, hp: Math.round(J.health), dest: J.destroyed, thr: J.throttle.toFixed(2) }; };
  });
  const E = (fn, ...a) => page.evaluate(fn, ...a);
  console.log('start', await E(() => info()));
  console.log('takeoff', await E(() => {
    const x0 = J.body.position.x; let d75 = null, t = 0;
    for (let i = 0; i < 1500; i++) { T.step(1, ['ShiftLeft']); t++; if (!d75 && J.body.velocity.length() >= 75) { d75 = J.body.position.x - x0; break; } }
    const r = { d75: d75 && d75.toFixed(0), t: (t / 60).toFixed(1), ...info() };
    return r;
  }));
  console.log('rotate', await E(() => { const out = []; for (let i = 0; i < 6; i++) { T.step(20, ['ShiftLeft', 'ArrowDown']); out.push(info()); } return out.map((o) => [o.alt, o.v, o.pitch, o.aoa, o.air].join('/')); }));
  console.log('climb', await E(() => { T.hit('KeyG'); for (let i = 0; i < 10; i++) T.step(60, ['ShiftLeft']); return info(); }));
  console.log('gear', await E(() => [J.gearDown, J.gearPos.toFixed(2)]));
  // vodorovný let, 200 m/s
  console.log('cruise', await E(() => { for (let i = 0; i < 600; i++) { const f = J.forward(new J.renderPos.constructor()); const k = []; if (f.y > 0.02) k.push('ArrowUp'); if (f.y < -0.02) k.push('ArrowDown'); if (J.body.velocity.length() < 200) k.push('ShiftLeft'); else k.push('KeyC'); T.step(1, k); } return info(); }));
  console.log('loop', await E(() => {
    level(220);
    let rot = 0, maxG = 0, minAlt = 1e9, maxAlt = 0;
    const qi = new J.renderQuat.constructor();
    for (let i = 0; i < 1800 && rot < 360; i++) { T.step(1, ['ArrowDown', 'ShiftLeft']); const w = new J.renderPos.constructor(J.body.angularVelocity.x, J.body.angularVelocity.y, J.body.angularVelocity.z).applyQuaternion(qi.copy(J.bodyQuat()).invert()); rot += w.x / 60 * 57.3; maxG = Math.max(maxG, J.gLoad); minAlt = Math.min(minAlt, J.body.position.y); maxAlt = Math.max(maxAlt, J.body.position.y); }
    return { rot: rot.toFixed(0), maxG: maxG.toFixed(1), minAlt: minAlt.toFixed(0), maxAlt: maxAlt.toFixed(0), ...info() };
  }));
  console.log('roll', await E(() => {
    level(200);
    let rot = 0, t = 0; const qi = new J.renderQuat.constructor();
    for (let i = 0; i < 600 && Math.abs(rot) < 360; i++) { J.stick.r = 1; T.step(1); t++; const w = new J.renderPos.constructor(J.body.angularVelocity.x, J.body.angularVelocity.y, J.body.angularVelocity.z).applyQuaternion(qi.copy(J.bodyQuat()).invert()); rot += -w.z / 60 * 57.3; }
    T.step(60);
    return { rot: rot.toFixed(0), t: (t / 60).toFixed(2), ...info() };
  }));
  console.log('stall', await E(() => {
    level(120);
    J.throttle = 0; let st = false, out = [];
    for (let i = 0; i < 1200; i++) { T.step(1, ['ArrowDown', 'KeyC']); if (J.stalled && J.airborne) { st = true; } if (i % 120 === 0) out.push([info().v, info().aoa, info().stall].join('/')); if (st && i > 200) break; }
    const r = { stalled: st, ...info(), samples: out.join(' ') };
    // zotavenie
    for (let i = 0; i < 400; i++) T.step(1, ['ArrowUp', 'ShiftLeft']);
    r.recovered = info();
    return r;
  }));
  console.log('landing', await E(() => {
    level(72);
    delete T.g.playBorder.update;
    const g = T.g, b = J.body;
    // nastavenie priblíženia na dráhu 09
    const x = g.world.localX(-1310 + 120), z = g.world.localZ(180);
    b.position.set(x, 30, z); b.quaternion.setFromEuler(0.07, -Math.PI / 2, 0, 'YXZ');
    b.velocity.set(72, -2.5, 0); b.angularVelocity.set(0, 0, 0); J.lastVel.set(72, -2.5, 0);
    J.gearDown = true; J.gearPos = 1; J.flapsTarget = 1; J.flaps = 1; J.throttle = 0.45; J.thrust = 30000; J.syncPrev();
    let touch = null, maxVy = 0; const log = [];
    for (let i = 0; i < 2400; i++) {
      const vy = b.velocity.y;
      const target = b.position.y > 6 ? -2.5 : -1.0;
      const k = [];
      const e = target - vy;
      if (e > 0.3) k.push('ArrowDown'); else if (e < -0.3) k.push('ArrowUp');
      const contact = J.gear.some((gg) => gg.contact);
      if (contact && !touch) { touch = { vy: vy.toFixed(2), v: b.velocity.length().toFixed(1), x: (g.world.absX(b.position.x)).toFixed(0) }; J.throttle = 0; }
      if (touch) { k.length = 0; k.push('Space', 'KeyC'); }
      if (!touch && b.velocity.length() < 68) k.push('ShiftLeft');
      T.step(1, k);
      if (i % 200 === 0) log.push([b.position.y.toFixed(1), vy.toFixed(1), b.velocity.length().toFixed(0)].join('/'));
      if (touch && b.velocity.length() < 0.5) break;
    }
    return { touch, end: info(), endX: g.world.absX(b.position.x).toFixed(0), log: log.join(' ') };
  }));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
