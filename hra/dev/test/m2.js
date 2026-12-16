const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 90000 });
  await page.evaluate(() => { const g = window.__game; g.testMode = true; g.setWeather('clear', true, true); g.setTime(13, true); });
  const cam = async (name, px, py, pz, tx, ty, tz, opt = {}) => {
    await page.evaluate(([px, py, pz, tx, ty, tz, opt]) => {
      const g = window.__game;
      if (opt.time !== undefined) g.setTime(opt.time, true);
      if (opt.weather) { g.setWeather(opt.weather, true, true); }
      const p = g.player; p.body.position.set(g.world.localX(tx), 1, g.world.localZ(tz)); p.syncPrev();
      for (let i = 0; i < 30; i++) { g.frame(1 / 60); g.input.endFrame(); }
      g.setTime(g.timeH, true);
      g.camera.position.set(g.world.localX(px), py, g.world.localZ(pz)); g.camera.lookAt(g.world.localX(tx), ty, g.world.localZ(tz));
      g.camera.fov = opt.fov || 60; g.camera.near = 0.2; g.camera.updateProjectionMatrix();
      g.world.update(g.camera.position, g.camera.position, 0.016); g.focusPos.copy(g.camera.position);
      g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.infra.visT = 0; g.infra.update(0);
      g.cityGrass.last.set(1e9, 1e9); g.cityGrass.update(); g.lifeT = 0; g.lifeTick(0.016); g.weatherTick(0.016);
      document.getElementById('hud').classList.toggle('hidden', true); g.render();
    }, [px, py, pz, tx, ty, tz, opt]);
    await page.screenshot({ path: OUT + name + '.jpg', type: 'jpeg', quality: 85 });
  };
  const D = await page.evaluate(() => {
    const g = window.__game, C = g.city, P = window.__dbg.PDATA, cen = P.poi['Centrum'];
    const tw = [...C.tower.entries()].map(([i, t]) => ({ i, small: t.small, style: t.style, top: t.top, x: C.bx[i], z: C.bz[i], d: Math.hypot(C.bx[i] - cen[0], C.bz[i] - cen[1]) })).sort((a, b) => a.d - b.d);
    let tall = -1; for (let i = 0; i < C.n; i++) if (C.grp[i] >= 0 && (tall < 0 || C.bh[i] > C.bh[tall])) tall = i;
    const S = P.spawn; let pan = -1, pd = 1e9;
    for (let i = 0; i < C.n; i++) if (C.cls[i] === 1 && C.bh[i] > 14 && C.roof[i] === 0) { const d = Math.hypot(C.bx[i] - S[0], C.bz[i] - S[1]); if (d < pd) { pd = d; pan = i; } }
    const grpN = new Set([...C.grp].filter((x) => x >= 0)).size;
    return { tw, nT: C.tower.size, nSmall: tw.filter((t) => t.small).length, tall: [C.bx[tall], C.bz[tall], C.bh[tall]], pan: [C.bx[pan], C.bz[pan], C.bh[pan]], grpN, rects: C.rects.length / 4, rH: C.rH.length };
  });
  console.log(JSON.stringify({ ...D, tw: D.tw.slice(0, 6) }));
  const S = await page.evaluate(() => window.__dbg.PDATA.spawn);
  await cam('fog', S[0] + 2, 1.7, S[1] + 2, S[0] - 60, 4, S[1] - 40, { weather: 'fog', time: 8 });
  await cam('fog_noon', S[0] + 2, 1.7, S[1] + 2, S[0] - 60, 4, S[1] - 40, { weather: 'fog', time: 12 });
  await page.evaluate(() => window.__game.setWeather('clear', true, true));
  let k = 0;
  for (const t of D.tw.filter((t) => !t.small).slice(0, 3)) await cam('tower' + k++, t.x + 45, 18, t.z + 35, t.x, t.top * 0.6, t.z);
  const sm = D.tw.find((t) => t.small); if (sm) await cam('chapel', sm.x + 18, 6, sm.z + 14, sm.x, 3, sm.z);
  await cam('parts_tall', D.tall[0] + 90, 45, D.tall[1] + 70, D.tall[0], D.tall[2] * 0.5, D.tall[1]);
  await cam('panel_roof', D.pan[0] + 30, D.pan[2] + 25, D.pan[1] + 30, D.pan[0], D.pan[2], D.pan[1]);
  // kolízia s vežou: lúč cez vežu nad loďou
  const hit = await page.evaluate(() => {
    const g = window.__game, C = g.city, THREE = window.__dbg.THREE; const [i, t] = [...C.tower.entries()].find(([i, t]) => !t.small);
    const c = Math.cos(C.ba[i]), s = Math.sin(C.ba[i]); const x = C.bx[i] + t.lx * c - t.lz * s, z = C.bz[i] + t.lx * s + t.lz * c, y = C.colH[i] + 3;
    const a = new THREE.Vector3(g.world.localX(x - 30), y, g.world.localZ(z)), b = new THREE.Vector3(g.world.localX(x + 30), y, g.world.localZ(z));
    const r = C.ray(a, b); return r ? { bidx: r.bidx, i, dist: r.dist.toFixed(1), y } : null;
  });
  console.log('towerRay', JSON.stringify(hit));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
