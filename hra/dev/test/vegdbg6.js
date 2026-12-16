const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 120000 });
  const r = await page.evaluate(() => {
    const g = window.__game, T = window.__dbg.THREE; g.testMode = true; const S = window.__dbg.PDATA.spawn, CG = g.cityGrass;
    for (let i = 0; i < 5; i++) { g.frame(1 / 60); g.input.endFrame(); }
    g.camera.position.set(g.world.localX(S[0] + 2), 1.7, g.world.localZ(S[1] + 2)); g.camera.lookAt(g.world.localX(S[0] - 16), 1, g.world.localZ(S[1] - 2)); g.camera.updateMatrixWorld(); g.camera.updateProjectionMatrix();
    CG.last.set(1e9, 1e9); CG.update();
    const c = CG.ctx, px = (dx, dz) => c.getImageData(Math.round(192 + dx * 2), Math.round(192 + dz * 2), 1, 1).data[0];
    const samples = []; for (let d = 0; d <= 40; d += 5) samples.push(px(-d * 0.99, -d * 0.12));
    // vykresli len trávu
    const sc = new T.Scene(); sc.add(new T.AmbientLight(0xffffff, 2)); const m = new T.Mesh(CG.mesh.geometry, CG.mesh.material); m.frustumCulled = false; sc.add(m);
    const rt = new T.WebGLRenderTarget(320, 180); g.renderer.setRenderTarget(rt); g.renderer.setClearColor(0, 0); g.renderer.clear(); g.renderer.render(sc, g.camera);
    const buf = new Uint8Array(320 * 180 * 4); g.renderer.readRenderTargetPixels(rt, 0, 0, 320, 180, buf); g.renderer.setRenderTarget(null);
    let n = 0; for (let i = 3; i < buf.length; i += 4) if (buf[i] > 0) n++;
    // rovnako s maskou = 1 všade
    c.fillStyle = '#fff'; c.fillRect(0, 0, 384, 384); CG.maskTex.needsUpdate = true;
    g.renderer.setRenderTarget(rt); g.renderer.clear(); g.renderer.render(sc, g.camera); g.renderer.readRenderTargetPixels(rt, 0, 0, 320, 180, buf); g.renderer.setRenderTarget(null);
    let n2 = 0; for (let i = 3; i < buf.length; i += 4) if (buf[i] > 0) n2++;
    return { samples, grassPx: n, grassPxNoMask: n2, mapOK: !!CG.mat.map && !!CG.mat.map.image, mapW: CG.mat.map.image && CG.mat.map.image.width };
  });
  console.log(JSON.stringify(r)); console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n').slice(0, 1500));
  await browser.close();
})();
