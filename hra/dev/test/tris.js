const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; const S = window.__dbg.PDATA.spawn;
    const out = {};
    const measure = (label, cx, cy, cz, tx, tz) => {
      g.camera.position.set(g.world.localX(cx), cy, g.world.localZ(cz)); g.camera.lookAt(g.world.localX(tx), 0, g.world.localZ(tz)); g.camera.updateMatrixWorld(); g.camera.updateProjectionMatrix();
      g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0);
      const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(g.camera.projectionMatrix, g.camera.matrixWorldInverse));
      const cat = (list) => { let t = 0; for (const m of list) { if (!m.visible) continue; const bs = (m.isInstancedMesh ? m.boundingSphere : m.geometry.boundingSphere).clone(); bs.center.add(g.base.group.position); if (!fr.intersectsSphere(bs)) continue; const geo = m.geometry, tri = (geo.index ? geo.index.count : geo.attributes.position.count) / 3; t += tri * (m.isInstancedMesh ? m.count : 1); } return Math.round(t / 1000) + 'k'; };
      out[label] = { bld: cat(g.city.tiles), trees: cat(g.plots.treeTiles), bush: cat(g.plots.bushTiles), lamps: cat(g.city.lampTiles), fences: cat(g.plots.tiles) };
    };
    const THREE = window.__dbg.THREE;
    measure('street', S[0] + 10, 1.7, S[1] + 8, S[0] + 60, S[1] + 40);
    measure('air', S[0] + 360, 110, S[1] + 260, S[0] + 200, S[1] + 100);
    return out;
  });
  console.log(JSON.stringify(r));
  await browser.close();
})();
