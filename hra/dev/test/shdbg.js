const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1, w: 800, h: 450 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  console.log(await page.evaluate(() => {
    const g = window.__game; g.testMode = true; for (let i = 0; i < 300; i++) { g.frame(1 / 60); g.input.endFrame(); }
    g.render(); const CS = g.contactShadows, T = window.__dbg.THREE, m = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3(), out = [];
    for (const [nm, im] of [['veh', CS.veh], ['chr', CS.chr]]) for (let i = 0; i < Math.min(im.count, 6); i++) { im.getMatrixAt(i, m); m.decompose(p, q, s); out.push(nm + i + ' p=' + [p.x, p.y, p.z].map((v) => v.toFixed(1)) + ' s=' + [s.x, s.z].map((v) => v.toFixed(1)) + ' op=' + im.userData.op.array[i].toFixed(2)); }
    out.push('cam ' + [g.camera.position.x, g.camera.position.y, g.camera.position.z].map((v) => v.toFixed(1)));
    out.push('chars ' + g.characters.slice(0, 4).map((c) => [c.renderPos.x, c.renderPos.y, c.renderPos.z].map((v) => v.toFixed(1)).join(',')).join(' | '));
    return out.join('\n');
  }));
  await browser.close();
})();
