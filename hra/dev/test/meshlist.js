const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  console.log(await page.evaluate(() => {
    const g = window.__game, cnt = {};
    const nm = (o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material; let k = (o.isInstancedMesh ? 'I:' : o.isMesh ? 'M:' : o.type + ':') + (m ? m.type : '-'); for (const mk in g.city.mats) if (g.city.mats[mk] === m) k += ':city.' + mk; if (o.userData.ao) k += ':bldTile'; return k; };
    g.base.group.traverse((o) => { if (!(o.isMesh || o.isPoints || o.isLine)) return; const k = nm(o); cnt[k] = (cnt[k] || 0) + 1; });
    return Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([k, v]) => v + ' ' + k).join('\n');
  }));
  await browser.close();
})();
