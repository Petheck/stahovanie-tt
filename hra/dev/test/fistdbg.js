const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1, w: 640, h: 360 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 120000 });
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; for (let i = 0; i < 30; i++) { g.frame(1 / 60); g.input.endFrame(); }
    const it = g.vm2.items.fist; const out = [];
    it.traverse((o) => { if (o.isMesh) { const p = new (window.__dbg.THREE.Vector3)(); o.getWorldPosition(p); g.camera.worldToLocal(p); out.push([o.material.type, o.geometry.type, o.material.color.getHexString(), p.toArray().map((v) => v.toFixed(2)).join(',')]); } });
    return { fov: g.camera.fov, near: g.camera.near, root: g.vm2.root.position.toArray().map((v) => v.toFixed(2)), scale: g.vm2.root.scale.x, meshes: out.slice(0, 12) };
  });
  console.log(JSON.stringify(r));
  await browser.close();
})();
