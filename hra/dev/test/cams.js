// snímky z ľubovoľných kamier: CAMS='[["meno",px,py,pz,tx,ty,tz],...]' DAY=1
const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  await page.evaluate(([h, fr, cs]) => { window.__HIDEB = !!h; window.__FR = +fr || 20; window.__HIDECS = !!cs; }, [process.env.HIDEB || '', process.env.FR || '', process.env.HIDECS || '']);
  console.log(await page.evaluate(() => { const g = window.__game; g.testMode = true; for (let i = 0; i < (window.__FR || 20); i++) { g.frame(1 / 60); g.input.endFrame(); } return JSON.stringify({ br: g.bridges && [g.bridges.spans.length, g.bridges.bodies.length, g.bridgeMs], drop: g.terrDropInfo, terrMs: g.terrMs, tiles: g.terrain && g.terrain.tiles.length, h: window.__dbg.TERR ? [window.__dbg.TERR.h(-3800, 1600)].map((v) => v.toFixed(2)) : 0 }); }));
  const cams = JSON.parse(process.env.CAMS);
  for (const [name, px, py, pz, tx, ty, tz] of cams) {
    await page.evaluate(([px, py, pz, tx, ty, tz, day]) => {
      const g = window.__game, c = g.camera; c.position.set(g.world.localX(px), py, g.world.localZ(pz)); c.lookAt(g.world.localX(tx), ty, g.world.localZ(tz)); c.updateProjectionMatrix(); c.updateMatrixWorld();
      g.world.update(c.position, c.position, 0.016); g.focusPos.copy(c.position);
      g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.infra.visT = 0; g.infra.update(0); if (g.signs) { g.signs.visT = 0; g.signs.update(0); } if (g.cityGrass) g.cityGrass.update(); g.plots.veg.update(); g.lifeT = 0; g.lifeTick(0.3); g.terrVisT = 0; if (g.terrTick) g.terrTick(); 
      if (day) { g.world.hemi.intensity = 3.0; g.world.hemi.color.set(0xffffff); g.world.hemi.groundColor.set(0x888888); }
      if (window.__HIDEB && g.playBorder) g.playBorder.mesh.visible = false; if (window.__HIDECS && g.contactShadows) { g.contactShadows.veh.visible = false; g.contactShadows.chr.visible = false; } if (g.vm2) g.vm2.root.visible = false; document.getElementById('hud').classList.add('hidden'); g.render();
    }, [px, py, pz, tx, ty, tz, !!process.env.DAY]);
    await page.screenshot({ path: OUT + name + '.jpg', type: 'jpeg', quality: 85 });
  }
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR')).join('\n').slice(0, 1500));
  await browser.close();
})();
