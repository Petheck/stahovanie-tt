// presné rozdelenie volaní kreslenia (hlavný prechod / tiene) podľa systému
const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1, w: 800, h: 450 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 240000 });
  console.log(await page.evaluate(() => {
    const g = window.__game, S = window.__dbg.PDATA.spawn; g.testMode = true;
    const c = g.camera, x = S[0] + 300, z = S[1] - 200; c.position.set(g.world.localX(x), 2.2, g.world.localZ(z)); c.lookAt(g.world.localX(x + 40), 1.5, g.world.localZ(z + 25)); c.updateMatrixWorld();
    for (let i = 0; i < 3; i++) { g.world.update(c.position, c.position, 0.016); g.focusPos.copy(c.position); g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.infra.visT = 0; g.infra.update(0); g.cityGrass.update(); g.plots.veg.update(); g.lifeT = 0; g.lifeTick(0.3); }
    const tag = new Map(); const T = (arr, n) => { for (const o of arr || []) { tag.set(o, n); if (o.userData && o.userData.ao) tag.set(o.userData.ao, n + '.ao'); } };
    T(g.city.tiles, 'bld'); T(g.city.roadTiles, 'road'); T(g.city.treeTiles, 'treeImp'); T(g.city.lampTiles, 'lamp'); T(g.infra.tiles, 'infra'); if (g.terrain) T(g.terrain.tiles, 'terr');
    for (const k of Object.keys(g.plots)) { const v = g.plots[k]; if (Array.isArray(v) && v.length && v[0] && v[0].isObject3D) T(v, 'plots.' + k); }
    if (g.plots.veg) for (const k of Object.keys(g.plots.veg)) { const v = g.plots.veg[k]; if (Array.isArray(v) && v.length && v[0] && v[0].isObject3D) T(v, 'veg.' + k); }
    if (g.plots.veg && g.plots.veg.hi) for (const h of g.plots.veg.hi.values()) { tag.set(h.bark, 'treeHi'); tag.set(h.leaves, 'treeHi'); }
    for (const t of g.nightTiles || []) { if (t.pools) tag.set(t.pools, 'night.pools'); if (t.glow) tag.set(t.glow, 'night.glow'); }
    for (const v of g.vehicles) v.root.traverse((o) => tag.set(o, 'vehicle'));
    for (const ch of g.characters) if (ch.root || ch.mesh || ch.group) (ch.root || ch.mesh || ch.group).traverse((o) => tag.set(o, 'char'));
    const R = g.renderer, cnt = {}; let pass = 'main';
    const sm = R.shadowMap, _sr = sm.render.bind(sm); sm.render = function (...a) { const p = pass; pass = 'shadow'; try { return _sr(...a); } finally { pass = p; } };
    const _rbd = R.renderBufferDirect.bind(R);
    R.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
      let t = tag.get(object); if (!t) { let p = object.parent; while (p && !tag.get(p)) p = p.parent; t = p ? tag.get(p) : (object.parent === g.scene ? 'scene:' + object.type : 'base:' + object.type + ':' + (material && material.type)); }
      if (t === 'infra') t += ':' + (object.userData.kind || '?');
      const k = pass + ' ' + t; cnt[k] = (cnt[k] || 0) + 1; return _rbd(camera, scene, geometry, material, object, group);
    };
    if (g._perf) g._perf.cullT = 0; g.render();
    R.renderBufferDirect = _rbd; sm.render = _sr;
    const tot = { main: 0, shadow: 0 }; for (const k in cnt) tot[k.split(' ')[0]] += cnt[k];
    return JSON.stringify({ tot, rows: Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, v]) => k + ': ' + v) }, null, 1);
  }));
  await browser.close();
})();
