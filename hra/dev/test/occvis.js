// kontrola skrývania zakrytých: rovnaký pohľad so skrývaním a bez neho → rozdiel pixelov (out/occvis_*.png pri rozdiele)
const { open } = require('./run.js');
const fs = require('fs'), path = require('path'), OUT = path.join(__dirname, '../out');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start');
  await page.waitForFunction(() => window.__game && window.__game.started, null, { timeout: 200000 });
  const pts = JSON.parse(process.env.PTS || '[[-4032,1161],[-3559,1162],[-3592,901],[-3547,762],[-3907,818],[-3715,922],[-3873,1295],[-3501,1083]]');
  await page.evaluate(() => { const g = window.__game; g.testMode = true; g.loop = () => {}; });
  const shot = async () => (await page.screenshot({ type: 'png' }));
  const { PNG } = (() => { try { return require('pngjs'); } catch (e) { return {}; } })();
  let worst = 0, n = 0;
  for (const [x, z] of pts) for (let k = 0; k < 4; k++) {
    const st = await page.evaluate(([x, z, k]) => {
      const g = window.__game; g.player.body.position.set(g.world.localX(x), 1.2, g.world.localZ(z)); g.player.body.velocity.set(0, 0, 0);
      g.cameraRig.yaw = k * Math.PI / 2; g.cameraRig.pitch = 0;
      for (let i = 0; i < 5; i++) { g.frame(1 / 60); g.input.endFrame(); }
      g.occ.enabled = true; g.render(); return Object.assign({}, g.occ.stat);
    }, [x, z, k]);
    const a = await shot();
    await page.evaluate((sanity) => { const g = window.__game; g.occ.enabled = false; const hid = []; if (sanity) for (const t of g.city.tiles) if (t.visible) { t.visible = false; hid.push(t); } g.render(); hid.forEach((t) => t.visible = true); g.occ.enabled = true; }, !!process.env.SANITY);
    const b = await shot();
    fs.writeFileSync(OUT + '/occvis_a.png', a); fs.writeFileSync(OUT + '/occvis_b.png', b);
    const r = require('child_process').execSync(`python3 -c "
from PIL import Image, ImageChops
a=Image.open('${OUT}/occvis_a.png').convert('RGB'); b=Image.open('${OUT}/occvis_b.png').convert('RGB')
d=ImageChops.difference(a,b).convert('L'); h=d.point(lambda v:255 if v>24 else 0); n=sum(1 for v in h.getdata() if v)
print(n)
if n>40:
  c=Image.new('RGB',(a.width*2,a.height)); c.paste(a,(0,0)); c.paste(b,(a.width,0)); c.save('${OUT}/occvis_${x}_${z}_${k}.jpg')
"`).toString().trim();
    worst = Math.max(worst, +r); n++;
    console.log(x, z, k, 'culled', st.culled, 'trees', st.trees, 'diffpx', r);
  }
  console.log('views', n, 'worst diff px', worst);
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR') && !e.includes('willReadFrequently')).join('\n').slice(0, 800));
  await browser.close();
})();
