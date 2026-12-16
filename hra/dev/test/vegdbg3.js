const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 120000 });
  const r = await page.evaluate(() => {
    const g = window.__game, T = window.__dbg.THREE; g.testMode = true; const S = window.__dbg.PDATA.spawn, V = g.plots.veg;
    g.camera.position.set(g.world.localX(S[0] + 2), 1.7, g.world.localZ(S[1] + 2)); g.camera.lookAt(g.world.localX(S[0] - 16), 4, g.world.localZ(S[1] - 2)); g.camera.updateMatrixWorld();
    V.last.set(1e9, 1e9); V.update();
    const h = V.hi.get('spruce0');
    const sc = new T.Scene(); sc.add(new T.AmbientLight(0xffffff, 2));
    const out = {};
    const count = () => { const rt = new T.WebGLRenderTarget(320, 180); g.renderer.setRenderTarget(rt); g.renderer.setClearColor(0, 0); g.renderer.clear(); g.renderer.render(sc, g.camera); const px = new Uint8Array(320 * 180 * 4); g.renderer.readRenderTargetPixels(rt, 0, 0, 320, 180, px); g.renderer.setRenderTarget(null); let n = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 0) n++; return n; };
    const par = h.leaves.parent; const grp = new T.Group(); grp.position.copy(par.position); sc.add(grp);
    // samotné listy s pôvodným materiálom
    const L = new T.InstancedMesh(h.leaves.geometry, h.leaves.material, h.leaves.count); L.instanceMatrix = h.leaves.instanceMatrix; L.count = h.leaves.count; L.frustumCulled = false; grp.add(L);
    out.leafHi = count();
    L.material = window.__game.plots.veg.M.leafBush; out.leafBush = count();
    L.material = new T.MeshBasicMaterial({ color: 0xff0000, side: T.DoubleSide }); out.basic = count();
    L.material = new T.MeshBasicMaterial({ map: h.leaves.material.map, alphaTest: 0.45, side: T.DoubleSide }); out.basicMap = count();
    const B = new T.InstancedMesh(h.bark.geometry, h.bark.material, h.bark.count); B.instanceMatrix = h.bark.instanceMatrix; B.frustumCulled = false; grp.remove(L); grp.add(B); out.bark = count();
    out.leafColorAttr = !!h.leaves.geometry.attributes.color; out.instColor = !!h.leaves.instanceColor; out.samebuf = h.leaves.instanceColor === h.bark.instanceColor;
    return out;
  });
  console.log(JSON.stringify(r)); console.log('ERR', errors.join('\n').slice(0, 2000));
  await browser.close();
})();
