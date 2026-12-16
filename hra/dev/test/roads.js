const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 }); if (process.env.MAXC) await page.addInitScript((m) => { window.__MAXC = m; }, process.env.MAXC); const PRE = process.env.PRE || '';
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  const info = await page.evaluate(() => { const g = window.__game; g.testMode = true; for (let i = 0; i < 60; i++) { g.frame(1 / 60); g.input.endFrame(); } return { junctions: g.city.junctions, corners: g.city.walkCorners }; });
  console.log(JSON.stringify(info));
  const cam = async (name, px, py, pz, tx, ty, tz) => { const DAYV = !!process.env.DAY;
    await page.evaluate(([px, py, pz, tx, ty, tz, DAY]) => {
      const g = window.__game; g.camera.position.set(g.world.localX(px), py, g.world.localZ(pz)); g.camera.lookAt(g.world.localX(tx), ty, g.world.localZ(tz)); g.camera.updateProjectionMatrix();
      g.world.update(g.camera.position, g.camera.position, 0.016); g.focusPos.copy(g.camera.position);
      g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.infra.visT = 0; g.infra.update(0); g.cityGrass.update(); g.plots.veg.update(); g.lifeT = 0; g.lifeTick(0.3);
      g.vm2.root.visible = false; if (DAY) { g.world.hemi.intensity = 3.2; g.world.hemi.color.set(0xffffff); g.world.hemi.groundColor.set(0x888888); } document.getElementById('hud').classList.add('hidden'); g.render();
    }, [px, py, pz, tx, ty, tz, DAYV]);
    await page.screenshot({ path: OUT + name + '.jpg', type: 'jpeg', quality: 85 });
  };
  // križovatky v okolí spawnu (stupeň >= 3, cesty)
  const J = await page.evaluate(([NJ, MAXC]) => { const g = window.__game, C = g.city, S = window.__dbg.PDATA.spawn; const cnt = new Map(); for (const L of C.lines) { if (L.cls < 2 || L.cls > MAXC) continue; const p = L.pts, n = p.length / 2; for (const j of [0, n - 1]) { const k = Math.round(p[j * 2]) + ',' + Math.round(p[j * 2 + 1]); cnt.set(k, (cnt.get(k) || 0) + 1); } } const out = []; for (const [k, c] of cnt) if (c >= 3) { const [x, z] = k.split(',').map(Number); out.push([Math.hypot(x - S[0], z - S[1]), x, z]); } out.sort((a, b) => a[0] - b[0]); return out.slice(0, NJ); }, [+(process.env.NJ || 4), +(process.env.MAXC || 6)]);
  for (let i = 0; i < J.length; i++) { const [, x, z] = J[i]; await cam(PRE + 'r' + i, x + 22, 16, z + 18, x, 0, z); await cam(PRE + 't' + i, x + 0.01, 55, z + 0.01, x, 0, z); }
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR')).join('\n').slice(0, 1000));
  await browser.close();
})();
