const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  console.log(await page.evaluate(() => {
    const g = window.__game, out = {};
    g.base.group.traverse((o) => { if (!o.isMesh || !o.geometry) return; const n = o.geometry.attributes.position ? o.geometry.attributes.position.count : 0; let k = (o.material && (o.material.name || o.material.type)); for (const mk in g.city.mats) if (g.city.mats[mk] === o.material) k = 'city.' + mk; + (o.isInstancedMesh ? '[I' + o.count + ']' : ''); out[k] = (out[k] || 0) + n; });
    const arr = Object.entries(out).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => k + ': ' + (v / 1e6).toFixed(2) + 'M verts');
    return arr.join('\n') + '\nwalkSegs ' + g.city.walkSegs.length + ' signs ' + g.signs.list.length;
  }));
  await browser.close();
})();
