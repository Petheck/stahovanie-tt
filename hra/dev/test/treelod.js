// porovnanie: hranica detailných stromov R (predvolene 120 m) vs. menšia (RS, napr. 85) → out/treelod_*.jpg, rozdiel pixelov
const { open } = require('./run.js');
const fs = require('fs'), path = require('path'), OUT = path.join(__dirname, '../out');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start');
  await page.waitForFunction(() => window.__game && window.__game.started, null, { timeout: 200000 });
  await page.evaluate(() => { const g = window.__game; g.testMode = true; g.loop = () => {}; g.applyResolution = function () { this.renderer.setPixelRatio(1); }; g.onResize(); });
  const RS = +(process.env.RS || 85);
  const pts = JSON.parse(process.env.PTS || '[[-3544,2000,0],[-3544,2000,2],[-3600,1500,1],[-3648,1186,3],[-3324,1600,0],[-3900,1300,1]]');
  let tot = 0;
  for (const [x, z, k] of pts) {
    const tris = [];
    const setR = async (R, n) => tris.push(await page.evaluate(([x, z, k, R, n]) => {
      const g = window.__game, V = g.plots.veg; V.R = R; V.last.set(1e9, 1e9);
      g.player.body.position.set(g.world.localX(x), 1.2, g.world.localZ(z)); g.player.body.velocity.set(0, 0, 0);
      g.cameraRig.yaw = k * Math.PI / 2; g.cameraRig.pitch = 0.05;
      for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); if (i % 10 === 9) g.render(); }
      g.render(); let t = 0; for (const h of V.hi.values()) t += (h.bark.count || 0); return t;
    }, [x, z, k, R, n]));
    await setR(120, 60);
    await setR(RS, 8); fs.writeFileSync(OUT + '/treelod_' + RS + '.png', await page.screenshot({ type: 'png' }));
    await setR(120, 8); fs.writeFileSync(OUT + '/treelod_120.png', await page.screenshot({ type: 'png' }));
    const noise = '-';
    const r = require('child_process').execSync(`python3 -W ignore -c "
from PIL import Image, ImageChops
a=Image.open('${OUT}/treelod_120.png').convert('RGB'); b=Image.open('${OUT}/treelod_${RS}.png').convert('RGB')
d=ImageChops.difference(a,b).convert('L'); h=d.point(lambda v:255 if v>24 else 0); n=sum(1 for v in h.getdata() if v)
c=Image.new('RGB',(a.width,a.height*2)); c.paste(a,(0,0)); c.paste(b,(0,a.height)); c.save('${OUT}/treelod_${x}_${z}_${k}.jpg', quality=85)
print(n)
"`).toString().trim();
    tot += +r; console.log(x, z, k, 'stromy detail', tris.join(' / '), 'diffpx', r, 'šum', noise);
  }
  console.log('spolu diffpx', tot);
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR') && !e.includes('willReadFrequently')).join('\n').slice(0, 800));
  await browser.close();
})();
