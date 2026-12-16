const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  console.log(await page.evaluate(() => {
    const g = window.__game; g.testMode = true; for (let i = 0; i < 10; i++) { g.frame(1 / 60); g.input.endFrame(); }
    const c = g.camera; c.position.set(g.world.localX(-4150), 14, g.world.localZ(1480)); c.lookAt(g.world.localX(-4230), -4, g.world.localZ(1640)); c.updateMatrixWorld();
    g.world.update(c.position, c.position, 0.016); g.focusPos.copy(c.position); g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.infra.visT = 0; g.infra.update(0); g.lifeT = 0; g.lifeTick(0.3); g.terrVisT = 0; g.terrTick();
    if (g.vm2) g.vm2.root.visible = false;
    const cv = document.createElement('canvas'); cv.width = 60; cv.height = 60; const cx = cv.getContext('2d');
    const gl = g.renderer.domElement, W = gl.width / 1280;
    const meas = () => { g.render(); cx.drawImage(gl, 327 * W, 288 * W, 60 * W, 60 * W, 0, 0, 60, 60); const d = cx.getImageData(0, 0, 60, 60).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / (60 * 60 * 3); };
    let cand = g.base.group.children.filter((o) => o.visible); const base = meas(); const log = ['base ' + base.toFixed(1) + ' n=' + cand.length];
    while (cand.length > 1) {
      const half = cand.slice(0, cand.length >> 1), rest = cand.slice(cand.length >> 1);
      for (const o of half) o.visible = false; const v = meas(); for (const o of half) o.visible = true;
      log.push(cand.length + ':' + v.toFixed(1));
      cand = v < base * 0.6 ? half : rest;
    }
    const o = cand[0]; o.visible = false; const v = meas(); o.visible = true;
    const m = o.material;
    log.push('FOUND ' + o.type + ' ' + (m && m.type) + ' col=' + (m && m.color && m.color.getHexString()) + ' em=' + (m && m.emissive && m.emissive.getHexString()) + ' ei=' + (m && m.emissiveIntensity) + ' tm=' + (m && m.toneMapped) + ' blend=' + (m && m.blending) + ' inst=' + (o.isInstancedMesh ? o.count : '-') + ' verts=' + (o.geometry && o.geometry.attributes.position.count) + ' bs=' + (o.geometry && o.geometry.boundingSphere && o.geometry.boundingSphere.radius.toFixed(0)) + ' without=' + v.toFixed(1) + ' far=' + o.userData.far + ' name=' + o.name + ' keys=' + Object.keys(o.userData).join(',') + ' isAO=' + g.city.tiles.some((t) => t.userData.ao === o) + ' border=' + !!(g.playBorder && (g.playBorder.mesh === o || g.playBorder.wall === o)) + ' grass=' + !!(g.cityGrass && (g.cityGrass.mesh === o)) + ' uniforms=' + Object.keys(m.uniforms || {}).join(',') + ' transp=' + m.transparent + ' depthTest=' + m.depthTest);
    return log.join('\n');
  }));
  await browser.close();
})();
