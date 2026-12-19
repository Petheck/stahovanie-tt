// Stíhačka: vybratie strmhlavého letu nízko nad zemou. Nastaví klesanie, potom plné potiahnutie
// (šípka ↓) s plným plynom a meria, koľko výšky ešte stratí a kedy začne stúpať.
// Spustenie z hra/dev: node test/jet-pullup.js   (VW=800 VH=450)
const { open } = require('./run');
(async () => {
  const { browser, page, errors } = await open({ w: 640, h: 360 });
  try {
    page.setDefaultTimeout(180000);
    await page.evaluate(() => { window.__game.testMode = true; });
    await page.fill('#nick', 'Pilot'); await page.click('#startbtn');
    await page.waitForFunction(() => window.__game.started);
    const res = await page.evaluate(() => {
      const g = window.__game; g.testMode = true; g.wanted.disabled = true; g.skipHud = true;
      const v = g.vehicles.find((a) => a.type === 'jet'), b = v.body;
      g.enterVehicle(v);
      const out = [];
      for (const [V, gam, thr] of [[120, -10, .8], [120, -20, .8], [100, -15, .6], [85, -10, .5], [124, -30, 1]]) {
        const y0 = 300, r = gam * Math.PI / 180;
        b.position.set(g.world.localX(-1190), y0, g.world.localZ(180));
        b.quaternion.setFromEuler(r, -Math.PI / 2, 0, 'YXZ');
        b.velocity.set(V * Math.cos(r), V * Math.sin(r), 0);
        b.angularVelocity.setZero(); b.aabbNeedsUpdate = true; b.wakeUp();
        v.gearDown = false; v.gearPos = 0; v.throttle = thr; v.thrust = thr <= .9 ? 80000 * thr / .9 : 80000; v.bankAssist = false; v.alphaTrim = 0; v.aInt = 0;
        for (const s of v.gear) s.contact = false;
        g.kbPitch = g.kbRoll = 0; v.syncPrev();
        let minY = y0, tMin = 0, tClimb = null, maxG = 0;
        for (let i = 0; i < 240; i++) {
          g.input.keys.add('ArrowDown'); g.input.keys.add('KeyW');
          g.frame(1 / 60); g.input.endFrame();
          const y = b.position.y; if (y < minY) { minY = y; tMin = i / 60; }
          if (tClimb === null && b.velocity.y > 0) tClimb = i / 60;
          maxG = Math.max(maxG, v.gLoad);
        }
        g.input.keys.clear();
        out.push({ V, gam, thr, strata: +(y0 - minY).toFixed(1), tMin: +tMin.toFixed(2), tClimb, vEnd: Math.round(b.velocity.length() * 3.6), vy: +b.velocity.y.toFixed(1), maxG: +maxG.toFixed(1), pad: v.stalled, zniceny: !!v.destroyed });
      }
      g.exitVehicle(true);
      return out;
    });
    for (const r of res) console.log(JSON.stringify(r));
    const bad = errors.filter((e) => /pageerror/i.test(e)); if (bad.length) console.log(bad.join('\n'));
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
