const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  const info = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; for (let i = 0; i < 30; i++) { g.frame(1 / 60); g.input.endFrame(); }
    { const T = window.__dbg.THREE, L = g.busLine, pts = []; for (let k = 0; k < L.n; k++) pts.push(new T.Vector3(L.P[k * 2], 0.5, L.P[k * 2 + 1])); const ln = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: 0xff00ff })); g.base.group.add(ln); const bus = L.buses[0].v; window.__busInfo = [g.world.absX(bus.body.position.x), g.world.absZ(bus.body.position.z), g.world.absX(bus.renderPos.x), g.world.absZ(bus.renderPos.z)]; }
    const L = g.busLine, st = L.stops[0], a = L.at(st.s, [0, 0]);
    const r = g.city.nearestRoad(a[0], a[1], 9, 1, 60); const Ln = r && g.city.lines[r.li];
    return { bus: window.__busInfo.map((v) => v.toFixed(1)), stop: st.name, pos: a.map((v) => v.toFixed(1)), shelter: st.shelter.slice(0, 2).map((v) => v.toFixed(1)), road: r && { cls: Ln.cls, name: Ln.name, flags: Ln.flags, d: Math.hypot(r.x - a[0], r.z - a[1]).toFixed(1), trim: Ln.trim, len: Ln.len && Ln.len.toFixed(0) } };
  });
  console.log(JSON.stringify(info));
  const [x, z] = info.pos.map(Number);
  for (const [nm, px, py, pz] of [['spot_top', x + 0.01, 90, z + 0.01], ['spot_side', x + 20, 14, z + 20]]) {
    await page.evaluate(([px, py, pz, x, z]) => { const g = window.__game, c = g.camera; c.position.set(g.world.localX(px), py, g.world.localZ(pz)); c.lookAt(g.world.localX(x), 0, g.world.localZ(z)); c.updateMatrixWorld(); g.world.update(c.position, c.position, 0.016); g.focusPos.copy(c.position); g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.infra.visT = 0; g.infra.update(0); g.cityGrass.update(); g.plots.veg.update(); g.lifeT = 0; g.lifeTick(0.3); g.world.hemi.intensity = 3; g.world.hemi.color.set(0xffffff); g.vm2 && (g.vm2.root.visible = false); document.getElementById('hud').classList.add('hidden'); g.render(); }, [px, py, pz, x, z]);
    await page.screenshot({ path: OUT + nm + '.jpg', type: 'jpeg', quality: 85 });
  }
  await browser.close();
})();
