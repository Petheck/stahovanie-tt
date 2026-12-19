const assert = require('node:assert/strict');
const { open } = require('./run');

(async () => {
  const { browser, page, errors } = await open({ w: 960, h: 720 });
  try {
    page.setDefaultTimeout(180000);
    await page.waitForFunction(() => window.__game?.loadedUI);
    await page.evaluate(() => { window.__game.testMode = true; });
    await page.click('#startbtn');
    await page.waitForFunction(() => window.__game.started);
    const click = action => page.click('#phone [data-action="' + action + '"]');
    for (const [i, label] of ['Prior', 'Hlavná stanica', 'Vojenská základňa'].entries()) {
      await page.evaluate(i => {
        const g = window.__game;
        g.player.health = 73;
        if (i === 1) g.enterVehicle(g.vehicles.find(v => v.type === 'car'));
        g.player.lastVy = -40;
      }, i);
      await page.keyboard.press('p');
      await click('teleport');
      if (!i) {
        await click('home');
        await click('teleport');
      }
      await page.getByRole('button', { name: label }).click();
      const state = await page.evaluate(i => {
        const g = window.__game, p = g.player, [x, z] = g.phone.destinations[i].pos;
        const arrivalHealth = p.health;
        for (let k = 0; k < 60; k++) { g.frame(1/60); g.input.endFrame(); }
        const b = p.body.position;
        return { arrivalHealth, drift: Math.hypot(g.world.absX(b.x)-x, g.world.absZ(b.z)-z),
          y: b.y, grounded: p.grounded, health: p.health, onFoot: !p.inVehicle, overlay: g.overlay };
      }, i);
      console.log(label, state);
      assert(state.drift < 0.5 && state.grounded && state.onFoot && !state.overlay && state.arrivalHealth === 73 && state.health >= 73);
    }
    assert.deepEqual(errors.filter(e => e.startsWith('pageerror')), []);
  } finally {
    console.log(errors.filter(e => e.startsWith('pageerror')).slice(0, 3));
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
