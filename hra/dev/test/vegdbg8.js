const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 120000 });
  const r = await page.evaluate(() => {
    const g = window.__game, T = window.__dbg.THREE; g.testMode = true; const S = window.__dbg.PDATA.spawn, CG = g.cityGrass, V = g.plots.veg;
    g.player.body.position.set(g.world.localX(S[0] + 150), 1, g.world.localZ(S[1] + 150)); g.player.syncPrev();
    for (let i = 0; i < 20; i++) { g.frame(1 / 60); g.input.endFrame(); }
    g.camera.position.set(g.world.localX(S[0] + 2), 1.7, g.world.localZ(S[1] + 2)); g.camera.lookAt(g.world.localX(S[0] - 16), 4, g.world.localZ(S[1] - 2));
    g.camera.fov = 60; g.camera.updateProjectionMatrix(); g.focusPos.copy(g.camera.position);
    V.last.set(1e9, 1e9); V.update(); g.plots.visT = 0; g.plots.update(0); CG.update();
    const log = {};
    CG.mesh.onBeforeRender = (rr, sc, cam, geo, mat) => { log.calls = (log.calls || 0) + 1; log.u = { C0: CG.U.uC0.value.toArray(), O: CG.U.uOrigin.value.toArray(), cam: window.__dbg.VEG_UNI.uCam.value.toArray().map((v) => +v.toFixed(1)), camPos: cam.position.toArray().map((v) => +v.toFixed(1)), vis: CG.mesh.visible, layers: CG.mesh.layers.mask, inScene: CG.mesh.parent === g.scene }; };
    const rt = new T.WebGLRenderTarget(320, 180); const buf1 = new Uint8Array(320 * 180 * 4), buf2 = new Uint8Array(320 * 180 * 4);
    g.renderer.setRenderTarget(rt); g.renderer.render(g.scene, g.camera); g.renderer.readRenderTargetPixels(rt, 0, 0, 320, 180, buf1);
    CG.mesh.visible = false; g.renderer.render(g.scene, g.camera); g.renderer.readRenderTargetPixels(rt, 0, 0, 320, 180, buf2); CG.mesh.visible = true; g.renderer.setRenderTarget(null);
    let diff = 0; for (let i = 0; i < buf1.length; i += 4) if (Math.abs(buf1[i] - buf2[i]) + Math.abs(buf1[i + 1] - buf2[i + 1]) > 20) diff++;
    log.diff = diff; log.prog = g.renderer.info.programs.length;
    document.getElementById('hud').classList.add('hidden'); g.render();
    return log;
  });
  await page.screenshot({ path: require('path').join(__dirname, '../out') + '/d7.jpg', type: 'jpeg', quality: 85 });
  console.log(JSON.stringify(r)); console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n').slice(0, 1500));
  await browser.close();
})();
