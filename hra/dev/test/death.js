const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  await page.evaluate(() => { const g = window.__game; g.testMode = true; g.skipHud = true; g.wanted.disabled = true; g.player.damage(1000, null); });
  for (let k = 0; k < 8; k++) {
    const r = await page.evaluate(() => { const g = window.__game; const t0 = performance.now(); for (let i = 0; i < 40; i++) { g.frame(1 / 60); g.input.endFrame(); }
      return `t=${g.time.toFixed(1)} ms=${((performance.now() - t0) / 40).toFixed(1)} dead=${g.player.dead} deathT=${g.deathT.toFixed(1)} chars=${g.characters.length} civ=${g.civilians.length} sold=${g.soldiers.length} veh=${g.vehicles.length} bodies=${g.physics.bodies.length} heap=${(performance.memory.usedJSHeapSize / 1e6).toFixed(0)} parts=${g.effects.fire.n + g.effects.smoke.n} proj=${g.projectiles.list.length}`; });
    console.log(r);
  }
  console.log(errors.slice(0, 3).join('\n'));
  await browser.close();
})();
