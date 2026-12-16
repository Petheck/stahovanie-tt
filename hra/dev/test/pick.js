const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  console.log(await page.evaluate(() => {
    const g = window.__game, T = window.__dbg.THREE; g.testMode = true; for (let i = 0; i < 10; i++) { g.frame(1 / 60); g.input.endFrame(); }
    const c = g.camera; c.position.set(g.world.localX(-4150), 14, g.world.localZ(1480)); c.lookAt(g.world.localX(-4230), -4, g.world.localZ(1640)); c.updateMatrixWorld();
    g.world.update(c.position, c.position, 0.016); g.focusPos.copy(c.position); g.render();
    const out = [], v = new T.Vector3();
    g.scene.traverse((o) => {
      if (!o.visible) return; { let p = o; while (p) { if (p === c) return; p = p.parent; } }
      const check = (wx, wy, wz, tag) => { v.set(wx, wy, wz).project(c); if (v.z > 1 || v.z < -1) return; const px = (v.x + 1) * 640, py = (1 - v.y) * 360; if (Math.abs(px - 357) < 30 && Math.abs(py - 318) < 30) out.push(tag + ' ' + (o.name || o.type) + ':' + (o.material && o.material.type) + ' col=' + (o.material && o.material.color && o.material.color.getHexString()) + ' em=' + (o.material && o.material.emissive && o.material.emissive.getHexString()) + ' tm=' + (o.material && o.material.toneMapped) + ' d=' + c.position.distanceTo(new T.Vector3(wx, wy, wz)).toFixed(0)); };
      if (o.isInstancedMesh) { const m = new T.Matrix4(), q = new T.Vector3(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); q.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld); check(q.x, q.y, q.z, 'I' + i); } }
      else if (o.isMesh || o.isSprite || o.isPoints) { const q = new T.Vector3().setFromMatrixPosition(o.matrixWorld); if (o.geometry && !o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const bs = o.geometry && o.geometry.boundingSphere; if (bs) { const w = bs.center.clone().applyMatrix4(o.matrixWorld); check(w.x, w.y, w.z, 'M'); } }
    });
    return out.join('\n');
  }));
  await browser.close();
})();
