const { open } = require('./run.js');
const OUT = '/home/user/stahovanie-tt/hra/foto/';
(async () => {
  const { browser, page, errors } = await open({ dpr: 2 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 90000 });
  await page.evaluate(() => { const g = window.__game; g.testMode = true; g.setWeather('clear', true, true); g.setTime(13, true); });
  const step = (n) => page.evaluate((n) => { const g = window.__game; for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } }, n);
  // kamera na pozíciu (abs), pohľad na cieľ
  const cam = async (name, px, py, pz, tx, ty, tz, opt = {}) => {
    await page.evaluate(([px, py, pz, tx, ty, tz, opt]) => {
      const g = window.__game;
      if (opt.time !== undefined) g.setTime(opt.time, true);
      if (opt.weather) { g.setWeather(opt.weather, true, true); g.wx.wet = opt.wet ?? g.wx.wet; }
      if (!opt.keepPlayer) { const p = g.player; p.body.position.set(g.world.localX(tx), 1, g.world.localZ(tz)); p.syncPrev(); }
      for (let i = 0; i < 30; i++) { g.frame(1 / 60); g.input.endFrame(); }
      g.setTime(g.timeH, true);
      g.camera.position.set(g.world.localX(px), py, g.world.localZ(pz)); g.camera.lookAt(g.world.localX(tx), ty, g.world.localZ(tz));
      g.camera.fov = opt.fov || 60; g.camera.near = 0.2; g.camera.updateProjectionMatrix();
      g.world.update(g.camera.position, g.camera.position, 0.016); g.focusPos.copy(g.camera.position);
      g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.infra.visT = 0; g.infra.update(0);
      g.cityGrass.last.set(1e9, 1e9); g.cityGrass.update(); g.lifeT = 0; g.lifeTick(0.016); g.weatherTick(0.016);
      document.getElementById('hud').classList.toggle('hidden', !opt.hud); g.render();
    }, [px, py, pz, tx, ty, tz, opt]);
    await page.screenshot({ path: OUT + name + '.jpg', type: 'jpeg', quality: 88 });
  };
  const D = await page.evaluate(() => {
    const g = window.__game, P = window.__dbg.PDATA, S = P.spawn;
    const sign = g.base.group.children.find((o) => o.material === g.infra.signMat), sp = sign.geometry.attributes.position, sn = sign.geometry.attributes.normal;
    const signs = [7, 40, 120].map((k) => [sp.getX(k * 6), sp.getY(k * 6), sp.getZ(k * 6), sn.getX(k * 6), sn.getZ(k * 6)]);
    const bus = g.infra.busStops.find((b) => b[3]) || g.infra.busStops[0];
    const ip = P.ip; let pole = null; for (let i = 0; i < ip.length; i += 4) if (ip[i] === 13) { pole = [ip[i + 1] / 2, ip[i + 2] / 2]; break; }
    const sig = g.signals.heads[0] ? [g.signals.heads[0].x, g.signals.heads[0].z, g.signals.heads[0].ap.ux, g.signals.heads[0].ap.uz] : null;
    return { S, signs, bus, pole, sig, K: P.poi['Kolonádový most'], gym: P.gym };
  });
  const [sx, sz] = D.S;
  // 1 štart pred gymnáziom (s HUD)
  await page.evaluate(() => { const g = window.__game; g.player.body.position.set(g.world.localX(window.__dbg.PDATA.spawn[0]), 1, g.world.localZ(window.__dbg.PDATA.spawn[1])); g.player.syncPrev(); g.cameraRig.yaw = window.__dbg.PDATA.spawn[2]; g.cameraRig.pitch = -0.05; g.testMode = false; for (let i = 0; i < 60; i++) { g.frame(1 / 60); g.input.endFrame(); } g.render(); });
  await page.screenshot({ path: OUT + '01_start_gymnazium.jpg', type: 'jpeg', quality: 88 });
  await page.evaluate(() => { window.__game.testMode = true; });
  await cam('02_ulica_poludnie', sx + 26, 3.2, sz - 30, sx - 20, 4, sz + 30);
  await cam('03_rodinne_domy_ploty', -3590 + 16, 5, 905 + 8, -3590, 1.5, 905);
  for (let k = 0; k < D.signs.length; k++) { const s = D.signs[k]; await cam(`04_obchod_tabula_${k + 1}`, s[0] + s[3] * 13 + 4, 2.4, s[2] + s[4] * 13 + 4, s[0], 2.2, s[2]); }
  { const b = D.bus; await cam('05_zastavka_mhd', b[0] - Math.sin(b[2]) * 10 + 3, 2, b[1] - Math.cos(b[2]) * 10 + 3, b[0], 1.2, b[1]); }
  await cam('06_panelaky_balkony', sx + 12, 2.2, sz + 8, sx + 60, 6, sz + 40);
  await cam('07_mesto_zhora', sx + 360, 160, sz + 260, sx + 100, 0, sz + 60, { fov: 55 });
  await cam('08_centrum_zhora', sx + 600, 420, sz + 500, sx + 150, 0, sz + 150, { fov: 55 });
  await cam('09_zapad_slnka', sx + 26, 3.2, sz - 30, sx - 20, 4, sz + 30, { time: 20.1 });
  await cam('10_noc_lampy', sx + 26, 3.2, sz - 30, sx - 20, 4, sz + 30, { time: 22.5 });
  await cam('11_dazd_den', sx + 26, 3.2, sz - 30, sx - 20, 4, sz + 30, { time: 15, weather: 'rain', wet: 1 });
  await cam('12_dazd_noc', sx + 26, 3.2, sz - 30, sx - 20, 4, sz + 30, { time: 22.5 });
  await cam('13_hmla_rano', sx + 26, 3.2, sz - 30, sx - 20, 4, sz + 30, { time: 7.5, weather: 'fog', wet: 0.3 });
  await page.evaluate(() => { const g = window.__game; g.setWeather('clear', true, true); g.wx.wet = 0; });
  if (D.pole) await cam('14_vedenie_vn', D.pole[0] + 60, 8, D.pole[1] + 45, D.pole[0], 14, D.pole[1], { time: 17.5 });
  await cam('15_rieka_vah_most', D.K[0] - 260, 120, D.K[1] + 200, D.K[0], 0, D.K[1], { time: 13 });
  await cam('16_zakladna_letisko', 300, 160, 600, -100, 0, -150);
  await cam('17_hangare_stihacky', -60, 12, 60, -180, 4, -40);
  if (D.sig) await cam('18_semafor_krizovatka', D.sig[0] - D.sig[2] * 30 + 6, 4, D.sig[1] - D.sig[3] * 30 + 6, D.sig[0], 2.5, D.sig[1]);
  await cam('19_noc_zhora', sx + 360, 160, sz + 260, sx + 100, 0, sz + 60, { time: 23, fov: 55 });
  // 20 prvá osoba so sekerou pri plote
  await page.evaluate(() => { const g = window.__game; g.setTime(13, true); const p = g.player; p.body.position.set(g.world.localX(-3590 + 4), 1, g.world.localZ(905 + 3)); p.syncPrev(); g.fpView = true; p.wi = 2; g.cameraRig.yaw = Math.atan2(4, 3); g.cameraRig.pitch = -0.1; g.testMode = false; for (let i = 0; i < 60; i++) { g.frame(1 / 60); g.input.endFrame(); } g.render(); });
  await page.screenshot({ path: OUT + '20_prva_osoba_sekera.jpg', type: 'jpeg', quality: 88 });
  // 21 mapa s navigáciou
  await page.evaluate(() => { const g = window.__game; g.fpView = false; g.setWeather('clear', true, true); g.setWaypoint(-150, 120, 'Základňa'); g.toggleMap(true); g.bigmap.s = 0.13; g.bigmap.cx = -1900; g.bigmap.cz = 600; g.bigmap.draw(); });
  await page.screenshot({ path: OUT + '21_mapa_navigacia.jpg', type: 'jpeg', quality: 88 });
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
