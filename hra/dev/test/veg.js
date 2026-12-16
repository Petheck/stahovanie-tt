const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 120000 });
  await page.evaluate(() => { const g = window.__game; g.testMode = true; g.setWeather('clear', true, true); g.setTime(11, true); });
  const cam = async (name, px, py, pz, tx, ty, tz, opt = {}) => {
    const info = await page.evaluate(([px, py, pz, tx, ty, tz, opt]) => {
      const g = window.__game;
      g.player.body.position.set(g.world.localX(px + 150), 1, g.world.localZ(pz + 150)); g.player.syncPrev();
      for (let i = 0; i < 20; i++) { g.frame(1 / 60); g.input.endFrame(); }
      g.camera.position.set(g.world.localX(px), py, g.world.localZ(pz)); g.camera.lookAt(g.world.localX(tx), ty, g.world.localZ(tz));
      g.camera.fov = opt.fov || 60; g.camera.near = 0.1; g.camera.updateProjectionMatrix();
      g.world.update(g.camera.position, g.camera.position, 0.016); g.focusPos.copy(g.camera.position);
      g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.infra.visT = 0; g.infra.update(0);
      g.cityGrass.update(); g.plots.veg.update(); g.lifeT = 0; g.lifeTick(0.016); g.weatherTick(0.016);
      document.getElementById('hud').classList.toggle('hidden', true);
      g.renderer.info.reset(); g.renderer.info.autoReset = false; const t0 = performance.now(); g.render(); const ms = performance.now() - t0;
      const inf = { tris: g.renderer.info.render.triangles, calls: g.renderer.info.render.calls, ms: Math.round(ms) }; g.renderer.info.autoReset = true; return inf;
    }, [px, py, pz, tx, ty, tz, opt]);
    await page.screenshot({ path: OUT + name + '.jpg', type: 'jpeg', quality: 85 });
    console.log(name, JSON.stringify(info));
  };
  const D = await page.evaluate(() => {
    const g = window.__game, P = window.__dbg.PDATA, it = g.plots.veg.items, S = P.spawn;
    // najbližší listnatý a ihličnatý strom k spawnu a park s mnohými stromami
    let dec = null, con = null, bd = 1e9, bc = 1e9;
    for (let i = 0; i < it.length; i += 4) { const d = Math.hypot(it[i] - S[0], it[i + 1] - S[1]); if (['round', 'lime', 'maple'].includes(it[i + 2]) && d < bd) { bd = d; dec = [it[i], it[i + 1], it[i + 2]]; } if (it[i + 2] === 'spruce' && d < bc) { bc = d; con = [it[i], it[i + 1]]; } }
    const hiN = [...g.plots.veg.hi.values()].reduce((a, h) => a + h.bark.count, 0);
    return { S, dec, con, n: it.length / 4, hiN, imp: Object.keys(g.plots.veg.imp.info), grassN: g.cityGrass.N, NP: g.cityGrass.NP, stats: g.plots.plantStats, bushes: g.plots.bushes.length / 4, beds: g.plots.beds.length / 4, plotsMs: g.plotsMs };
  });
  console.log(JSON.stringify(D));
  const PK = await page.evaluate(() => { const P = window.__dbg.PDATA; let best = null, ba = 0; P.green.forEach((r, i) => { if (P.gcls[i] !== 1) return; const R = r[0]; let a = 0; for (let k = 0; k < R.length; k += 2) { const k2 = (k + 2) % R.length; a += R[k] * R[k2 + 1] - R[k2] * R[k + 1]; } a = Math.abs(a) / 2; if (a > ba) { ba = a; let x = 0, z = 0; for (let k = 0; k < R.length; k += 2) { x += R[k]; z += R[k + 1]; } best = [x / (R.length / 2), z / (R.length / 2), a]; } }); return best; });
  console.log('park', JSON.stringify(PK));
  const S = D.S, [dx, dz] = D.dec, [cx, cz] = D.con;
  await cam('01_spawn', S[0] + 2, 1.7, S[1] + 2, S[0] - 60, 3, S[1] - 40);
  await cam('02_tree_close', dx + 9, 1.7, dz + 7, dx, 4, dz);
  await cam('03_grass_low', S[0] + 2, 0.6, S[1] + 2, S[0] - 20, 0.2, S[1] - 14);
  await cam('04_spruce', cx + 8, 1.8, cz + 8, cx, 4.5, cz);
  await cam('05_aerial', S[0] + 120, 70, S[1] + 120, S[0], 0, S[1]);
  await cam('06_mid', S[0] + 60, 18, S[1] + 60, S[0] - 80, 2, S[1] - 80);
  await cam('07_park', PK[0] + 25, 1.7, PK[1] + 25, PK[0], 2, PK[1]);
  await cam('08_park_air', PK[0] + 70, 35, PK[1] + 70, PK[0], 0, PK[1]);
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n').slice(0, 3000));
  await browser.close();
})();
