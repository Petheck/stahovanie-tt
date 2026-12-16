const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; const { PDATA } = window.__dbg; const out = {};
    const tm = (label) => { const t = performance.now(); g.render(); g.renderer.getContext().finish(); out[label] = (performance.now() - t).toFixed(0) + 'ms calls=' + g.renderer.info.render.calls + ' tris=' + (g.renderer.info.render.triangles / 1000).toFixed(0) + 'k'; };
    tm('gate');
    const C = PDATA.poi['Centrum'], p = g.player;
    p.body.position.set(g.world.localX(C[0]), 3, g.world.localZ(C[1])); p.syncPrev();
    for (let i = 0; i < 60; i++) { g.frame(1 / 60); g.input.endFrame(); }
    tm('center'); tm('center2');
    out.street = document.getElementById('street').textContent;
    g.camera.position.set(g.world.localX(C[0] + 1400), 1600, g.world.localZ(C[1] + 1500)); g.camera.lookAt(g.world.localX(C[0] + 600), 0, g.world.localZ(C[1]));
    g.cameraRig.mode = 'air'; g.city.visT = 0; g.city.update(0);
    tm('aerial');
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
