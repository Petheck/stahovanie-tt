// Denný záber s ohniskom mobilu (na porovnanie s fotkou používateľa): CAMS='[[meno,x,y,z,cielx,ciely,cielz,hfov]]'
// hfov = vodorovné zorné pole v stupňoch (fotka na výšku z mobilu ~50°). Výstup out/foto/<meno>.jpg
const { open } = require('./run.js');
const path = require('path'), fs = require('fs');
(async () => {
  const W = +process.env.VW || 600, H = +process.env.VH || 800;
  const { browser, page, errors } = await open({ w: W, h: H, dpr: 1 });
  const OUT = path.join(__dirname, '../out/foto'); fs.mkdirSync(OUT, { recursive: true });
  page.setDefaultTimeout(600000);
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start');
  await page.waitForFunction(() => window.__game && window.__game.started, null, { timeout: 300000 });
  await page.evaluate((night) => { window.__night = night; const g = window.__game; g.loop = () => {}; g.testMode = true; g.god = true; if (!night) g.setTimeRaw(13.5); }, !!process.env.NIGHT);
  for (const [name, x, y, z, tx, ty, tz, hfov] of JSON.parse(process.env.CAMS)) {
    await page.evaluate(async ([x, y, z, tx, ty, tz, hfov]) => {
      const g = window.__game, pl = g.player;
      pl.body.position.set(g.world.localX(x), window.__dbg.TERR.hObj(x, z) + 1.0, g.world.localZ(z)); pl.body.velocity.set(0, 0, 0);
      g.cameraRig.yaw = Math.atan2(-(tx - x), -(tz - z)); g.cameraRig.pitch = 0;
      for (let i = 0; i < 90; i++) { g.frame(1 / 60); g.input.endFrame(); if (i % 10 === 9) await new Promise((r) => setTimeout(r, 0)); }
      const c = g.camera; c.position.set(g.world.localX(x), y, g.world.localZ(z)); c.lookAt(g.world.localX(tx), ty, g.world.localZ(tz));
      c.fov = 2 * Math.atan(Math.tan(hfov * Math.PI / 360) / c.aspect) * 180 / Math.PI; c.updateProjectionMatrix(); c.updateMatrixWorld();
      g.fpView = false; if (g.player.model?.root) g.player.model.root.visible = false;
      if (!window.__night) g.setTimeRaw(13.5);
      g.render();
    }, [x, y, z, tx, ty, tz, hfov]);
    await page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 88 });
    console.log('ok', name, await page.evaluate(() => JSON.stringify(window.__game.city.v01Stats || null)));
  }
  const bad = errors.filter((e) => /pageerror|shader|ERROR/i.test(e));
  console.log(bad.length ? bad.slice(0, 5).join('\n') : 'bez chýb');
  await browser.close();
})().catch((e) => { console.error(e); process.exitCode = 1; });
