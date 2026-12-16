// štatistika vykresľovania na typických miestach: draw calls, trojuholníky, tieňové prechody, programy
const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1, w: 800, h: 450 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 240000 });
  console.log(await page.evaluate(() => {
    const g = window.__game, S = window.__dbg.PDATA.spawn, out = []; g.testMode = true;
    const R = g.renderer; R.info.autoReset = false;
    // počítadlo prechodov tieňov
    let shadowCalls = 0; const sm = R.shadowMap, _r = sm.render.bind(sm); sm.render = function (lights, scene, camera) { const c0 = R.info.render.calls; const r = _r(lights, scene, camera); shadowCalls += R.info.render.calls - c0; return r; };
    const spots = [['start', S[0], S[1]], ['centrum', S[0] + 300, S[1] - 200], ['sidlisko', S[0] + 900, S[1] + 200], ['breh', -3930, 1640]];
    for (const [n, x, z] of spots) {
      const c = g.camera; c.position.set(g.world.localX(x), 2.2, g.world.localZ(z)); c.lookAt(g.world.localX(x + 40), 1.5, g.world.localZ(z + 25)); c.updateMatrixWorld();
      for (let i = 0; i < 3; i++) { g.world.update(c.position, c.position, 0.016); g.focusPos.copy(c.position); g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.infra.visT = 0; g.infra.update(0); g.cityGrass.update(); g.plots.veg.update(); g.lifeT = 0; g.lifeTick(0.3); }
      R.info.reset(); shadowCalls = 0;
      const t0 = performance.now(); if (g._perf) g._perf.cullT = 0; g.render(); const t1 = performance.now();
      let vis = 0; g.scene.traverseVisible(() => vis++);
      out.push({ n, calls: R.info.render.calls, shadowCalls, tris: R.info.render.triangles, ms: (t1 - t0).toFixed(1), visObj: vis, programs: R.info.programs.length, tex: R.info.memory.textures, geos: R.info.memory.geometries });
    }
    const lights = []; g.scene.traverse((o) => { if (o.isLight) lights.push(o.type + (o.castShadow ? '*' : '') + (o.intensity > 0 ? '' : '(0)')); });
    return JSON.stringify({ out, lights: lights.join(' '), profile: g.settings.profile, post: g.settings.post, shadows: g.settings.shadows, pr: R.getPixelRatio() }, null, 1);
  }));
  await browser.close();
})();
