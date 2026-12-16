const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(2000);
  const r = await page.evaluate(() => {
    const g = window.__game; let verts = 0, bytes = 0;
    g.scene.traverse((o) => { if (o.geometry) { for (const k in o.geometry.attributes) { const a = o.geometry.attributes[k]; bytes += a.array ? a.array.byteLength : 0; } } });
    const by = (list) => { let b = 0; for (const m of list) { const gg = m.geometry; for (const k in gg.attributes) b += gg.attributes[k].array ? gg.attributes[k].array.byteLength : 0; } return (b / 1e6).toFixed(1); };
    return { heapMB: (performance.memory.usedJSHeapSize / 1e6).toFixed(0), geoMB: (bytes / 1e6).toFixed(0), buildingsMB: by(g.city.tiles), fencesMB: by(g.plots.tiles), info: g.renderer.info.memory };
  });
  console.log(JSON.stringify(r));
  const pid = browser.process && browser.process() ? browser.process().pid : null;
  await browser.close();
})();
