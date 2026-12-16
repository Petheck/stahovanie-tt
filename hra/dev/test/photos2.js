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
  const b = D.bus, V = [b[0] - Math.sin(b[2]) * 10 + 3, 2, b[1] - Math.cos(b[2]) * 10 + 3, b[0], 1.2, b[1]];
  await cam('11_dazd_den', ...V, { time: 15, weather: 'rain', wet: 1 });
  await cam('13_hmla_rano', ...V, { time: 7.5, weather: 'fog', wet: 0.4 });
  await cam('22_dazd_noc_ulica', ...V, { time: 22.3, weather: 'rain', wet: 1 });
  await cam('23_zapad_slnka_ulica', ...V, { time: 20.1, weather: 'clear', wet: 0 });
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
