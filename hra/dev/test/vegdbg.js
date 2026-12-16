const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 120000 });
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; const S = window.__dbg.PDATA.spawn, V = g.plots.veg, it = V.items;
    const near = []; for (let i = 0; i < it.length; i += 4) { const d = Math.hypot(it[i] - S[0], it[i + 1] - S[1]); if (d < 40) near.push([it[i + 2], Math.round(d), Math.round(it[i] - S[0]), Math.round(it[i + 1] - S[1])]); }
    const out = { near };
    for (const off of [0, 150]) {
      g.player.body.position.set(g.world.localX(S[0] + off), 1, g.world.localZ(S[1] + off)); g.player.syncPrev();
      for (let i = 0; i < 20; i++) { g.frame(1 / 60); g.input.endFrame(); }
      g.camera.position.set(g.world.localX(S[0] + 2), 1.7, g.world.localZ(S[1] + 2));
      V.update();
      out['off' + off] = { hi: [...V.hi.entries()].map(([k, h]) => k + ':' + h.bark.count).join(' '), R: V.R, uHiR: VEG_UNI_dbg(), last: [Math.round(V.last.x), Math.round(V.last.y)], origin: [g.world.origin.x, g.world.origin.y], grp: [g.base.group.position.x, g.base.group.position.z] };
    }
    function VEG_UNI_dbg() { try { return g.plots.veg.loMat.userData; } catch (e) { return null; } }
    return out;
  });
  console.log(JSON.stringify(r));
  await browser.close();
})();
