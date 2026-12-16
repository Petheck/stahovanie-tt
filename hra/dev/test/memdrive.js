const { open } = require('./run.js');
const { execSync } = require('child_process');
const rss = () => execSync("ps -eo rss,args | grep -i chrom | grep -v grep | awk '/type=renderer/ {s+=$1} END {print int(s/1024)}'").toString().trim();
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  const cdp = await page.context().newCDPSession(page);
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  await page.evaluate(() => { const g = window.__game; g.testMode = true; g.trafficMgr.target = 16; const car = g.vehicles.find((v) => v.type === 'car' && v.variant === 'sedan' && !v.traffic && !v.parked); g.enterVehicle(car); car.body.position.set(g.world.localX(-3000), 1, g.world.localZ(500)); car.body.quaternion.setFromEuler(0, Math.PI / 2, 0); window.__car = car; });
  const out = [];
  for (let i = 0; i < 8; i++) {
    const r = await page.evaluate(() => { const g = window.__game, car = window.__car; for (let t = 0; t < 180; t++) { car.body.velocity.set(-14, car.body.velocity.y, 0); car.body.angularVelocity.set(0, 0, 0); car.body.quaternion.setFromEuler(0, Math.PI / 2, 0); g.frame(1 / 60); g.input.endFrame(); } return g.world.absX(car.body.position.x).toFixed(0) + ' v' + g.vehicles.length + ' b' + g.physics.bodies.length; });
    out.push(r + ' R' + rss() + ' js' + Math.round((await cdp.send('Runtime.getHeapUsage')).usedSize / 1e6));
  }
  console.log((process.env.INIT || 'default') + '\n' + out.join('\n'));
  await browser.close();
})();
