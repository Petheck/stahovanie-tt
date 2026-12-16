// odhad pamäte geometrie (GPU) podľa skupín + počet objektov
const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1, w: 800, h: 450 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 240000 });
  console.log(await page.evaluate(() => {
    const g = window.__game, seen = new Set(), by = {}; let tot = 0, nObj = 0, nMesh = 0, nVis = 0;
    const bytesOf = (geo, obj) => { let b = 0; for (const k in geo.attributes) { const a = geo.attributes[k]; const n = a.count * a.itemSize * (a.array ? a.array.BYTES_PER_ELEMENT : (k === 'position' ? 4 : 2)); b += n; } if (geo.index) b += geo.index.count * (geo.index.array ? geo.index.array.BYTES_PER_ELEMENT : 4); if (obj.isInstancedMesh) b += obj.count * 64; return b; };
    const label = (o) => { let p = o, path = []; while (p && p !== g.scene) { if (p.name) path.push(p.name); p = p.parent; } return o.material && o.material.type ? (o.isInstancedMesh ? 'I:' : 'M:') + (o.material.name || o.material.type) : 'other'; };
    g.scene.traverse((o) => { nObj++; if (!(o.isMesh || o.isLine || o.isPoints)) return; nMesh++; if (o.visible) nVis++; const geo = o.geometry; if (!geo) return; const key = geo.uuid + (o.isInstancedMesh ? o.uuid : ''); if (seen.has(key)) return; seen.add(key); const b = bytesOf(geo, o); tot += b; const L = label(o); by[L] = by[L] || [0, 0]; by[L][0] += b; by[L][1]++; });
    const top = Object.entries(by).sort((a, b) => b[1][0] - a[1][0]).slice(0, 18).map(([k, v]) => k + ' ' + (v[0] / 1e6).toFixed(1) + 'MB/' + v[1]);
    const mem = g.renderer.info.memory;
    return JSON.stringify({ totalMB: (tot / 1e6).toFixed(0), nObj, nMesh, nVis, glGeos: mem.geometries, glTex: mem.textures, top }, null, 1);
  }));
  await browser.close();
})();
