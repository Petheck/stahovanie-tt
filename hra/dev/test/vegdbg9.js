const { open } = require('./run.js');
const fs = require('fs');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 120000 });
  const r = await page.evaluate(() => {
    const g = window.__game, T = window.__dbg.THREE; g.testMode = true; const S = window.__dbg.PDATA.spawn, CG = g.cityGrass;
    for (let i = 0; i < 5; i++) { g.frame(1 / 60); g.input.endFrame(); }
    g.camera.position.set(g.world.localX(S[0] + 2), 1.7, g.world.localZ(S[1] + 2)); g.camera.updateMatrixWorld();
    CG.last.set(1e9, 1e9); CG.update();
    const sc = new T.Scene(); sc.add(new T.AmbientLight(0xffffff, 3));
    const pg = new T.PlaneGeometry(0.45, 0.45).rotateX(-Math.PI / 2).translate(0, 0.1, 0); const dg = new T.InstancedBufferGeometry(); dg.index = pg.index; for (const k of ['position', 'normal', 'uv']) dg.setAttribute(k, pg.attributes[k]); dg.setAttribute('aG', CG.mesh.geometry.attributes.aG); dg.instanceCount = CG.mesh.geometry.instanceCount;
    const dm = CG.mesh.material.clone(); dm.onBeforeCompile = CG.mesh.material.onBeforeCompile; dm.customProgramCacheKey = () => 'dbgGrass'; dm.map = null; dm.alphaTest = 0; dm.color.set(0xffffff);
    const m = new T.Mesh(dg, dm); m.frustumCulled = false; sc.add(m);
    const cx = g.camera.position.x, cz = g.camera.position.z, Hs = 42;
    const cam = new T.OrthographicCamera(-Hs, Hs, Hs, -Hs, 0.1, 100); cam.position.set(cx, 50, cz); cam.up.set(0, 0, -1); cam.lookAt(cx, 0, cz); cam.updateMatrixWorld();
    // up = -z => obrazovka hore = menšie z (rovnako ako riadok 0 v maske)
    const W = 168, rt = new T.WebGLRenderTarget(W, W); g.renderer.setRenderTarget(rt); g.renderer.setClearColor(0x000000, 1); g.renderer.clear(); g.renderer.render(sc, cam);
    const buf = new Uint8Array(W * W * 4); g.renderer.readRenderTargetPixels(rt, 0, 0, W, W, buf); g.renderer.setRenderTarget(null);
    const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = W; const c = cv.getContext('2d'); const id = c.createImageData(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const s = ((W - 1 - y) * W + x) * 4, d = (y * W + x) * 4; id.data[d] = buf[s]; id.data[d + 1] = buf[s + 1]; id.data[d + 2] = buf[s + 2]; id.data[d + 3] = 255; }
    c.putImageData(id, 0, 0);
    c.drawImage(CG.cv, 192 - 84, 192 - 84, 168, 168, W, 0, W, W);
    return cv.toDataURL('image/png');
  });
  fs.writeFileSync(require('path').join(__dirname, '../out') + '/top.png', Buffer.from(r.split(',')[1], 'base64'));
  await browser.close();
})();
