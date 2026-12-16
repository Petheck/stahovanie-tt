const { open } = require('./run.js');
const { execSync } = require('child_process');
const rss = () => execSync("ps -eo rss,args | grep -i chrom | grep -v grep | awk '/type=renderer/ {s+=$1} END {print int(s/1024)}'").toString().trim();
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  const DIS = (process.env.DIS || '').split(',');
  await page.evaluate((DIS) => { const g = window.__game, L = g.busLine;
    if (DIS.includes('busupd')) L.update = () => {};
    if (DIS.includes('nobus')) { for (const b of L.buses) b.v.remove(); L.buses = []; L.update = () => {}; }
    if (DIS.includes('signs')) g.signs.update = () => {};
    if (DIS.includes('kerbs')) g.kerbs.update = () => {};
    if (DIS.includes('traffic')) g.trafficMgr.target = 0; if (DIS.includes('civ')) g.civMgr.target = 0; if (DIS.includes('parked')) g.parkedMgr.target = 0;
    if (DIS.includes('render')) window.__norender = true;
    window.__s0 = L.buses.length ? L.buses[0].s : L.stops[0].s;
  }, DIS);
  const out = [];
  for (let i = 0; i < 4; i++) {
    await page.evaluate(() => { const g = window.__game, L = g.busLine; g.testMode = true;
      for (let t = 0; t < 300; t++) {
        if (t % 30 === 0) { const s = L.buses.length ? L.buses[0].s : window.__s0; const a = L.at(s - 25, [0, 0]); g.player.body.position.set(g.world.localX(a[0]), 1.0, g.world.localZ(a[1])); g.player.body.velocity.set(0, 0, 0); }
        g.frame(1 / 60); g.input.endFrame(); if (t % 20 === 0 && !window.__norender) g.render();
      } return g.renderer.info.memory.geometries + 'g/' + g.renderer.info.memory.textures + 't/' + g.vehicles.length + 'v/' + g.civilians.length + 'c'; }).then((x) => out.push(x + ':' + rss()));
  }
  console.log((process.env.DIS || 'all') + ': R ' + out.join(' → '));
  await browser.close();
})();
