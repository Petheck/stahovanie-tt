const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  console.log(await page.evaluate(() => {
    const g = window.__game, T = window.__dbg.TERR, W = g.physics, V3 = W.gravity.constructor, rr = [];
    for (const [x, z] of [[-3900, 1676], [-3900, 1700], [-3800, 1650], [-3000, 500], [-3600, 1820]]) {
      const R = new window.__dbg.RaycastResult();
      W.raycastClosest(new V3(g.world.localX(x), 50, g.world.localZ(z)), new V3(g.world.localX(x), -50, g.world.localZ(z)), { collisionFilterMask: 1 }, R);
      rr.push([x, z, R.hasHit, R.hasHit && +R.hitPointWorld.y.toFixed(2), R.body && R.body.userData && (R.body.userData.terrain ? 'terr' : R.body.userData.kind), +T.h(x, z).toFixed(2)]);
    }
    return JSON.stringify({ rr, stats: T.stats, org: [g.world.origin.x, g.world.origin.y] });
  }));
  await browser.close();
})();
