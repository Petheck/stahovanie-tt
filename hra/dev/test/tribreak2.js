const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1, w: 800, h: 450 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 240000 });
  console.log(await page.evaluate(() => {
    const g = window.__game, S = window.__dbg.PDATA.spawn, THREE = window.__dbg.THREE; g.testMode = true;
    const c = g.camera, x = S[0] + 300, z = S[1] - 200; c.position.set(g.world.localX(x), 2.2, g.world.localZ(z)); c.lookAt(g.world.localX(x + 40), 1.5, g.world.localZ(z + 25)); c.updateMatrixWorld();
    for (let i = 0; i < 3; i++) { g.world.update(c.position, c.position, 0.016); g.focusPos.copy(c.position); g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.infra.visT = 0; g.infra.update(0); g.cityGrass.update(); g.plots.veg.update(); g.lifeT = 0; g.lifeTick(0.3); }
    g.scene.updateMatrixWorld();
    const tag = new Map(); const T = (arr, n) => { for (const o of arr || []) { tag.set(o, n); if (o.userData && o.userData.ao) tag.set(o.userData.ao, n + '.ao'); } };
    T(g.city.tiles, 'bld'); T(g.city.roadTiles, 'road'); T(g.city.treeTiles, 'treeImp'); T(g.city.lampTiles, 'lamp'); T(g.infra.tiles, 'infra'); T(g.plots.veg && g.plots.veg.tiles, 'veg');
    if (g.plots.veg && g.plots.veg.hi) for (const h of g.plots.veg.hi.values()) { tag.set(h.bark, 'treeHi'); tag.set(h.leaves, 'treeHi'); }
    if (g.cityGrass) { tag.set(g.cityGrass.mesh, 'grass'); tag.set(g.cityGrass.pmesh, 'plants'); tag.set(g.cityGrass.fmesh, 'grassFar'); }
    if (g.plots.meshes) T(g.plots.meshes, 'plots');
    if (g.terrain) T(g.terrain.tiles, 'terr');
    const deep = (root, n) => { if (!root) return; root.traverse((o) => { if (!tag.has(o)) tag.set(o, n); }); };
    if (g.facade && g.facade.group) deep(g.facade.group, 'facade'); if (g.facade && g.facade.meshes) T(g.facade.meshes, 'facade');
    if (g.playBorder && g.playBorder.mesh) tag.set(g.playBorder.mesh, 'border');
    if (g.bridges && g.bridges.group) deep(g.bridges.group, 'bridges');
    if (g.signs && g.signs.group) deep(g.signs.group, 'signs');
    if (g.plots.group) deep(g.plots.group, 'plotsG');
    if (g.base.static) deep(g.base.static, 'base');
    for (const k of Object.keys(g)) { const v = g[k]; if (v && v.group && v.group.isObject3D && !['base', 'plots', 'facade', 'bridges', 'signs', 'city'].includes(k)) deep(v.group, 'g.' + k); }
    for (const k of Object.keys(g.city)) { const v = g.city[k]; if (Array.isArray(v) && v.length && v[0] && v[0].isObject3D && !['tiles', 'roadTiles', 'treeTiles', 'lampTiles'].includes(k)) T(v, 'city.' + k); }
    for (const k of Object.keys(g.plots)) { const v = g.plots[k]; if (Array.isArray(v) && v.length && v[0] && v[0].isObject3D) T(v, 'plots.' + k); }
    const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    const agg = {}; const cp = c.position;
    g.scene.traverseVisible((o) => {
      if (!(o.isMesh)) return; const geo = o.geometry; if (!geo) return;
      const base = geo.index ? geo.index.count / 3 : (geo.attributes.position ? geo.attributes.position.count / 3 : 0);
      const inst = o.isInstancedMesh ? o.count : (geo.isInstancedBufferGeometry ? geo.instanceCount : 1);
      const tris = base * (inst === Infinity ? 0 : inst);
      let s = (o.isInstancedMesh && o.boundingSphere) ? o.boundingSphere.clone().applyMatrix4(o.matrixWorld) : (geo.boundingSphere ? geo.boundingSphere.clone().applyMatrix4(o.matrixWorld) : null);
      const inF = !o.frustumCulled || !s || fr.intersectsSphere(s); if (!inF) return;
      let t = tag.get(o); if (!t) { let p = o.parent; while (p && !tag.get(p)) p = p.parent; t = p ? tag.get(p) : null; }
      if (!t) t = 'other:' + (o.material && o.material.type) + (o.parent && o.parent !== g.scene ? '' : '@scene');
      const d = s ? Math.max(0, s.center.distanceTo(cp) - s.radius) : 0, band = d < 150 ? '<150' : d < 500 ? '<500' : d < 1000 ? '<1000' : '>1000';
      const k = t + ' ' + band; agg[k] = agg[k] || [0, 0, 0]; agg[k][0] += tris; agg[k][1]++; if (o.castShadow) agg[k][2] += tris;
    });
    return JSON.stringify({ fogFar: g.scene.fog && g.scene.fog.far, fogNear: g.scene.fog && g.scene.fog.near, rows: Object.entries(agg).sort((a, b) => b[1][0] - a[1][0]).slice(0, 30).map(([k, v]) => k + ' tris=' + v[0] + ' n=' + v[1] + ' cast=' + v[2]) }, null, 1);
  }));
  await browser.close();
})();
