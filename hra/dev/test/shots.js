const { open } = require('./run.js');
const HIGHWAY_Z_T = 3720;
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.wanted.disabled = true; g.god = true;
    window.T = { g, step(n, keys = []) { for (const k of keys) g.input.keys.add(k); for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } for (const k of keys) g.input.keys.delete(k); },
      render() { g.render(); g.hud.update(0.016); g.minimap.draw(); } };
  });
  const shot = async (name, fn) => { await page.evaluate(fn); await page.evaluate(() => T.render()); await page.screenshot({ path: OUT + name + '.png' }); };
  await shot('s1_hangars', () => { const g = T.g, p = g.player; p.body.position.set(g.world.localX(-180), 1, g.world.localZ(-70)); p.syncPrev(); g.cameraRig.yaw = Math.PI; g.cameraRig.pitch = 0.05; T.step(40); });
  await shot('s2_jeep', () => { const g = T.g, p = g.player; const v = g.vehicles.find((x) => x.type === 'car'); p.body.position.set(v.body.position.x + 2, 1, v.body.position.z); g.enterVehicle(v); T.step(10); T.step(120, ['KeyW']); });
  await shot('s3_tank', () => { const g = T.g; g.exitVehicle(); T.step(5); const p = g.player; const v = g.vehicles.filter((x) => x.type === 'tank')[1]; p.body.position.set(v.body.position.x + 2, 1, v.body.position.z); g.enterVehicle(v); g.cameraRig.pitch = -0.05; T.step(60); });
  await shot('s4_tank_fire', () => { const g = T.g; g.input.locked = true; g.input.mouse[0] = true; T.step(1); g.input.mouse[0] = false; g.input.locked = false; T.step(8); });
  await shot('s5_heli', () => { const g = T.g; g.exitVehicle(); T.step(5); const p = g.player; const v = g.vehicles.find((x) => x.type === 'heli'); p.body.position.set(v.body.position.x + 4, 1, v.body.position.z); g.enterVehicle(v); T.step(300, ['ShiftLeft']); T.step(30); });
  await shot('s6_jet', () => { const g = T.g; g.exitVehicle(); T.step(5); const p = g.player; const v = g.vehicles.filter((x) => x.type === 'jet')[3]; p.body.position.set(v.body.position.x + 3, 1, v.body.position.z); g.enterVehicle(v); T.step(700, ['ShiftLeft']); T.step(80, ['ShiftLeft', 'KeyS']); T.step(60, ['ShiftLeft']); });
  await shot('s7_jet_cockpit', () => { const g = T.g; g.input.hits.add('KeyV'); T.step(1); T.step(30, ['KeyD']); });
  await shot('s8_explosion', () => { const g = T.g; g.input.hits.add('KeyV'); T.step(1); g.exitVehicle(); T.step(2); const p = g.player; p.body.position.set(g.world.localX(-520), 1, g.world.localZ(140)); p.body.velocity.setZero(); p.syncPrev(); g.cameraRig.yaw = 0; g.cameraRig.pitch = 0.05; T.step(30); const pos = new p.renderPos.constructor(p.body.position.x, 1, p.body.position.z - 25); g.explode(pos, { radius: 8, damage: 300, impulse: 40000, size: 1.5, team: 'player', owner: p }); T.step(12); });
  await page.evaluate(() => { window.HIGHWAY_Z_T = 3720; });
  await shot('s9_station', () => { const g = T.g, p = g.player; if (p.inVehicle) g.exitVehicle(); p.body.position.set(g.world.localX(20), 1, g.world.localZ(HIGHWAY_Z_T + 25)); p.body.velocity.setZero(); p.syncPrev(); g.cameraRig.yaw = 0.35; g.cameraRig.pitch = 0.08; T.step(40); });
  await shot('s10_sedan', () => { const g = T.g, p = g.player; const v = g.vehicles.find((x) => x.variant === 'sedan'); p.body.position.set(v.body.position.x + 2, 1, v.body.position.z); g.enterVehicle(v); T.step(10); g.cameraRig.yaw += 2.4; g.cameraRig.pitch = -0.05; T.step(30); });
  await shot('s11_camp', () => { const g = T.g, p = g.player; g.exitVehicle(); T.step(3); p.body.position.set(g.world.localX(395), 1, g.world.localZ(372)); p.body.velocity.setZero(); p.syncPrev(); g.cameraRig.yaw = 0; g.cameraRig.pitch = 0.1; T.step(40); });
  await shot('s12_trees', () => { const g = T.g, p = g.player; p.body.position.set(g.world.localX(1300), 1, g.world.localZ(900)); p.body.velocity.setZero(); p.syncPrev(); g.cameraRig.yaw = 2.2; g.cameraRig.pitch = 0.05; T.step(40); });
  console.log(errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
