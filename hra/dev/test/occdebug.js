// ladenie skrývania zakrytých: snímka + mapa hĺbky z budov (out/occ_dbg_*.png)
const { open } = require('./run.js');
const path = require('path'), OUT = path.join(__dirname, '../out');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start');
  await page.waitForFunction(() => window.__game && window.__game.started, null, { timeout: 200000 });
  const pts = JSON.parse(process.env.PTS || '[[-3510,1149,0],[-4103,1416,1]]');
  for (let n = 0; n < pts.length; n++) {
    const [x, z, k] = pts[n];
    const info = await page.evaluate(([x, z, k]) => {
      const g = window.__game; g.testMode = true; g.loop = () => {};
      g.player.body.position.set(g.world.localX(x), 1.2, g.world.localZ(z));
      g.cameraRig.yaw = k * Math.PI / 2; g.cameraRig.pitch = 0;
      for (let i = 0; i < 6; i++) { g.frame(1 / 60); g.input.endFrame(); }
      g.render();
      const O = g.occ; O.begin(); const st = Object.assign({}, O.stat); const b = O.buf; O.end();
      const c = document.createElement('canvas'); c.width = 160; c.height = 90; const x2 = c.getContext('2d'), im = x2.createImageData(160, 90);
      for (let i = 0; i < b.length; i++) { const v = isFinite(b[i]) ? Math.max(0, 255 - b[i]) : 0; im.data[i * 4] = v; im.data[i * 4 + 1] = isFinite(b[i]) ? v : 0; im.data[i * 4 + 2] = isFinite(b[i]) ? v : 80; im.data[i * 4 + 3] = 255; }
      x2.putImageData(im, 0, 0);
      const fin = Array.from(b).filter(isFinite).length;
      return { st, cov: +(fin / b.length).toFixed(2), url: c.toDataURL(), cam: [g.camera.position.x, g.camera.position.y, g.camera.position.z], near: g.camera.near };
    }, [x, z, k]);
    require('fs').writeFileSync(OUT + '/occ_dbg_' + n + '.png', Buffer.from(info.url.split(',')[1], 'base64'));
    await page.screenshot({ path: OUT + '/occ_dbg_' + n + '_view.jpg', type: 'jpeg', quality: 70 });
    delete info.url; console.log(n, JSON.stringify(info));
  }
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR') && !e.includes('willReadFrequently')).join('\n').slice(0, 800));
  await browser.close();
})();
