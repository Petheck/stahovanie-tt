const { open } = require('./run.js');
const fs = require('fs');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 120000 });
  const url = await page.evaluate(() => {
    const D = window.__dbg.VEGT.dbgRaster, S = window.__dbg.PDATA.spawn, g = window.__game;
    const cx = (S[0] - D.x0) / D.RES, cz = (S[1] - D.z0) / D.RES, half = 40;
    const out = document.createElement('canvas'); out.width = out.height = 320; const c = out.getContext('2d'); c.imageSmoothingEnabled = false;
    c.drawImage(D.cv, cx - half, cz - half, half * 2, half * 2, 0, 0, 320, 320);
    // stromy a kríky ako body
    const it = g.plots.veg.items, b = g.plots.bushes, k = 320 / (half * 2 * D.RES);
    c.fillStyle = 'rgba(0,160,0,0.9)'; for (let i = 0; i < it.length; i += 4) { const x = (it[i] - S[0]) * k + 160, z = (it[i + 1] - S[1]) * k + 160; if (x > 0 && x < 320 && z > 0 && z < 320) c.fillRect(x - 2, z - 2, 4, 4); }
    c.fillStyle = 'rgba(220,120,0,0.9)'; for (let i = 0; i < b.length; i += 4) { const x = (b[i] - S[0]) * k + 160, z = (b[i + 1] - S[1]) * k + 160; if (x > 0 && x < 320 && z > 0 && z < 320) c.fillRect(x - 1, z - 1, 2, 2); }
    c.fillStyle = 'red'; c.fillRect(158, 158, 4, 4);
    return out.toDataURL('image/png');
  });
  fs.writeFileSync(require('path').join(__dirname, '../out') + '/raster.png', Buffer.from(url.split(',')[1], 'base64'));
  await browser.close();
})();
