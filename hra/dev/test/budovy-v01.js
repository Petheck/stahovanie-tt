// Zábery budov vo V01 z pevných miest (pred/po úprave) + draw cally a trojuholníky.
// LABEL=pred|po, ONLY=meno1,meno2, DAY=1 (denné svetlo len na kontrolu geometrie), VW/VH.
// Miesta: budovy-v01.json [meno, x, z, cieľ x, cieľ z, popis]; kamera vo výške očí chodca.
const { open } = require('./run.js');
// rovnaké náhodné rozloženie (autá, chodci, zaparkované vozidlá) v oboch verziách
process.env.INIT = (process.env.INIT || '') + ';let seed=12345;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);';
process.env.FIXED_PARKING = process.env.FIXED_PARKING || '1';
const path = require('path'), fs = require('fs');
(async () => {
  const W = +process.env.VW || 800, H = +process.env.VH || 450;
  const { browser, page, errors } = await open({ w: W, h: H, dpr: 1 });
  const L = process.env.LABEL || 'run', OUT = path.join(__dirname, '../out/budovy');
  fs.mkdirSync(OUT, { recursive: true });
  const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
  const spots = JSON.parse(fs.readFileSync(path.join(__dirname, 'budovy-v01.json'), 'utf8')).filter((s) => !ONLY || ONLY.includes(s[0]));
  page.setDefaultTimeout(600000);
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start');
  await page.waitForFunction(() => window.__game && window.__game.started, null, { timeout: 300000 });
  await page.evaluate((day) => { const g = window.__game; g.loop = () => {}; g.testMode = true; g.god = true; if (day) g.setTimeRaw(13.5); }, !!process.env.DAY);
  const stats = {};
  for (const s of spots) {
    const r = await page.evaluate(async (s) => {
      const g = window.__game, pl = g.player, [, x, z, tx, tz] = s;
      pl.body.position.set(g.world.localX(x), window.__dbg.TERR.hObj(x, z) + 1.0, g.world.localZ(z)); pl.body.velocity.set(0, 0, 0);
      g.cameraRig.yaw = Math.atan2(-(tx - x), -(tz - z)); g.cameraRig.pitch = s[6] ?? 0.02;
      for (let i = 0; i < 90; i++) { g.frame(1 / 60); g.input.endFrame(); if (i % 10 === 9) await new Promise((r) => setTimeout(r, 0)); }
      for (let i = 0; i < 3; i++) { g.frame(1 / 60); g.input.endFrame(); await new Promise((r) => setTimeout(r, 0)); }
      const info = g.renderer.info; info.autoReset = false; info.reset(); g.render();
      const out = { calls: info.render.calls, tris: info.render.triangles, geo: info.memory.geometries, tex: info.memory.textures };
      info.autoReset = true;
      return out;
    }, s);
    stats[s[0]] = r;
    await page.screenshot({ path: path.join(OUT, L + '_' + s[0] + '.jpg'), type: 'jpeg', quality: 88 });
    console.log(s[0], JSON.stringify(r));
  }
  fs.writeFileSync(path.join(OUT, L + '_stats.json'), JSON.stringify(stats, null, 1));
  const bad = errors.filter((e) => /pageerror|shader|ERROR/i.test(e));
  console.log(bad.length ? 'CHYBY:\n' + bad.slice(0, 8).join('\n') : 'bez chýb');
  await browser.close();
})().catch((e) => { console.error(e); process.exitCode = 1; });
