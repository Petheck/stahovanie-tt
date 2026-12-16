const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const NM = path.join(__dirname, '../node_modules');
const OUT = '/home/user/stahovanie-tt/hra/foto/';
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route('https://cdn.jsdelivr.net/npm/**', (route) => { const u = new URL(route.request().url()); let p = u.pathname.replace('/npm/', '').replace(/^three@[^/]+/, 'three').replace(/^cannon-es@[^/]+/, 'cannon-es'); route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(NM, p)) }); });
  await page.addInitScript(() => {
    window.__allowFileTex = true; window.__mp = { last: null, handler: null };
    const room = { presence: async (st) => { window.__mp.last = st; }, onPeers: (fn) => { window.__mp.handler = fn; return () => {}; }, onConnection: (fn) => { setTimeout(() => fn(true), 0); return () => {}; } };
    window.claude = { use: async (n) => (n === 'room' ? room : null) };
  });
  await page.goto('file:///home/user/stahovanie-tt/hra/index.html');
  await page.waitForFunction(() => window.__game, null, { timeout: 300000 });
  await page.fill('#nick', 'Legenda');
  await page.screenshot({ path: OUT + '01_uvodna_obrazovka.jpg', type: 'jpeg', quality: 86 });
  await page.click('#startbtn');
  await page.evaluate(() => { const g = window.__game; g.testMode = true; for (let i = 0; i < 400; i++) { g.frame(1 / 60); g.input.endFrame(); } });
  const shot = (n) => page.screenshot({ path: OUT + n + '.jpg', type: 'jpeg', quality: 86 });
  // kamera mimo hráča (bez HUD) alebo z očí hráča (s HUD)
  const cam = (px, py, pz, tx, ty, tz, hud) => page.evaluate(([px, py, pz, tx, ty, tz, hud]) => {
    const g = window.__game; for (let i = 0; i < 8; i++) { g.frame(1 / 60); g.input.endFrame(); }
    g.camera.position.set(g.world.localX(px), py, g.world.localZ(pz)); g.camera.lookAt(g.world.localX(tx), ty, g.world.localZ(tz)); g.camera.fov = 70; g.camera.updateProjectionMatrix();
    g.world.update(g.camera.position, g.camera.position, 0.016); g.focusPos.copy(g.camera.position);
    g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.infra.visT = 0; g.infra.update(0); g.cityGrass.update(); g.plots.veg.update(); g.facade.update(); g.lifeT = 0; g.lifeTick(0.3);
    g.vm2.root.visible = !!hud; document.getElementById('hud').classList.toggle('hidden', !hud); if (hud) g.hud.update(1 / 60); g.render();
  }, [px, py, pz, tx, ty, tz, hud]);
  const D = await page.evaluate(() => { const P = window.__dbg.PDATA; return { S: P.spawn, K: P.poi['Kúpeľný ostrov'], C: P.poi['Centrum'], M: P.poi['Kolonádový most'] }; });
  const S = D.S, K = D.K, C = D.C, M = D.M;
  await cam(S[0] + 2, 1.7, S[1] + 2, S[0] - 60, 4, S[1] - 40, false); await shot('02_namestie_v_noci');
  await cam(C[0] + 30, 2.0, C[1] - 20, C[0] - 40, 5, C[1] + 30, false); await shot('03_centrum_ulica');
  await cam(C[0] + 400, 220, C[1] - 300, C[0], 0, C[1], false); await shot('04_pieščany_z_vtacej_perspektivy');
  await cam(K[0] - 60, 30, K[1] - 60, K[0] + 40, 0, K[1] + 40, false); await shot('05_kupelny_ostrov_park');
  await cam(M[0] - 50, 8, M[1] - 30, M[0] + 30, 3, M[1] + 20, false); await shot('06_kolonadovy_most_vah');
  await cam(K[0] + 10, 1.7, K[1] + 10, K[0] + 60, 4, K[1] + 40, false); await shot('07_park_tma_lampy');
  // auto v premávke zblízka
  const car = await page.evaluate(() => { const g = window.__game; const v = g.vehicles.find((x) => x.traffic && !x.destroyed); return v ? [g.world.absX(v.body.position.x), g.world.absZ(v.body.position.z), v.forward(new (window.__dbg.THREE.Vector3)()).toArray()] : null; });
  if (car) { await cam(car[0] + car[2][0] * 14 + 3, 1.4, car[1] + car[2][2] * 14 + 3, car[0], 0.8, car[1], false); await shot('08_auto_svetla_v_noci'); }
  // FPS: pištoľ, mierenie, koleso, vodka, snack, druhý hráč
  await page.evaluate(() => { const g = window.__game, p = g.player; p.wi = 1; g.cameraRig.pitch = -0.04; for (let i = 0; i < 30; i++) { g.frame(1 / 60); g.input.endFrame(); } g.hud.update(1 / 60); document.getElementById('hud').classList.remove('hidden'); g.vm2.root.visible = true; g.render(); });
  await shot('09_prva_osoba_pistol');
  await page.evaluate(() => { const g = window.__game; g.input.keys.add('Tab'); for (let i = 0; i < 10; i++) { g.input.dx = 10; g.input.dy = -8; g.frame(1 / 60); g.input.endFrame(); } g.hud.update(1 / 60); g.render(); });
  await shot('10_koleso_predmetov_tab');
  await page.evaluate(() => { const g = window.__game, p = g.player; g.input.keys.delete('Tab'); g.frame(1 / 60); g.input.endFrame(); p.wi = p.weapons.findIndex((w) => w.key === 'vodka'); g.drunk = 1.1; for (let i = 0; i < 20; i++) { g.frame(1 / 60); g.input.endFrame(); } g.hud.update(1 / 60); g.render(); });
  await shot('11_vodka_opitost');
  await page.evaluate(() => { const g = window.__game, T = window.__dbg.THREE, p = g.player; g.drunk = 0; g.canvas.style.filter = ''; g._blur = '0'; p.wi = 1;
    const f = g.camera.getWorldDirection(new T.Vector3()); const ax = g.world.absX(p.body.position.x + f.x * 7), az = g.world.absZ(p.body.position.z + f.z * 7);
    window.__mp.handler({ peers: [{ peer: 'me', isMe: true, sameTab: true, kind: 'viewer', presence: {} }, { peer: 'x2', isMe: false, kind: 'viewer', presence: { n: 'Kráľ_Váhu', o: 11, p: [ax, p.body.position.y, az], y: Math.atan2(f.x, f.z), s: 0, w: 'pistol', hp: 100, dd: 0, k: 3, d: 1, hit: [] } }], joined: [], left: [], updated: [] });
    g.flashOn = true; for (let i = 0; i < 40; i++) { g.frame(1 / 60); g.input.endFrame(); } g.hud.update(1 / 60); g.render(); });
  await shot('12_multiplayer_druhy_hrac');
  // auto: rýchlomer, svetlá
  await page.evaluate(() => { const g = window.__game; g.flashOn = false; const c = g.vehicles.find((v) => v.type === 'car' && v.variant === 'sedan' && !v.traffic && !v.parked && !v.destroyed); g.enterVehicle(c);
    const S = window.__dbg.PDATA.spawn; for (let i = 0; i < 20; i++) { g.frame(1 / 60); g.input.endFrame(); } g.input.keys.add('KeyW'); for (let i = 0; i < 200; i++) { g.frame(1 / 60); g.input.endFrame(); } g.input.keys.delete('KeyW'); g.input.keys.add('KeyS'); for (let i = 0; i < 12; i++) { g.frame(1 / 60); g.input.endFrame(); } g.hud.update(1 / 60); g.render(); g.input.keys.delete('KeyS'); });
  await shot('13_auto_rychlomer_brzdenie');
  await page.evaluate(() => { const g = window.__game; g.exitVehicle(false); for (let i = 0; i < 10; i++) { g.frame(1 / 60); g.input.endFrame(); } g.toggleMap && g.toggleMap(true); g.bigmap && g.bigmap.draw && g.bigmap.draw(); });
  await page.waitForTimeout(500); await shot('14_mapa_hranica_hraci');
  console.log('ERR', errors.join('\n').slice(0, 1000));
  await browser.close();
})();
