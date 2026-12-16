const { open } = require('./run.js');
const fs = require('fs');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 120000 });
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; const S = window.__dbg.PDATA.spawn, CG = g.cityGrass;
    for (let i = 0; i < 5; i++) { g.frame(1 / 60); g.input.endFrame(); }
    g.camera.position.set(g.world.localX(S[0] + 2), 1.7, g.world.localZ(S[1] + 2)); g.camera.lookAt(g.world.localX(S[0] - 16), 1, g.world.localZ(S[1] - 2)); g.camera.updateProjectionMatrix();
    CG.last.set(1e9, 1e9); CG.update();
    const u = CG.U;
    const w = window.__dbg.PDATA.water; const kinds = w.map((r) => r.length + ':' + r[0].length).slice(0, 12);
    return { png: CG.cv.toDataURL('image/png'), vis: CG.mesh.visible, N: CG.N, uC0: u.uC0.value.toArray(), uOrigin: u.uOrigin.value.toArray(), uMaskC: u.uMaskC.value.toArray(), cell: u.uCell.value, R: u.uR.value, inst: CG.mesh.geometry.instanceCount, wind: 0, waterN: w.length, kinds };
  });
  fs.writeFileSync(OUT + 'mask.png', Buffer.from(r.png.split(',')[1], 'base64')); delete r.png;
  console.log(JSON.stringify(r));
  await browser.close();
})();
