const assert = require('node:assert/strict');
const { open } = require('./run');

(async () => {
  const { browser, page, errors } = await open({ w: 800, h: 600 });
  try {
    page.setDefaultTimeout(180000);
    await page.waitForFunction(() => window.__game?.loadedUI);
    await page.evaluate(() => { window.__game.testMode = true; });
    await page.click('#startbtn');
    const result = await page.evaluate(() => {
      const g = window.__game, player = g.player, pos = player.body.position;
      const start = pos.clone(), distances = [];
      for (let i = 0; i < 101; ++i) {
        pos.copy(start);
        player.die(null);
        pos.x += 60;
        g.focusPos.copy(pos);
        if (i === 100) g.city.occupied = () => true;
        g.respawnPlayer();
        if (player.dead || !Number.isFinite(pos.y)) throw Error('Neplatný respawn');
        distances.push(Math.hypot(pos.x - start.x, pos.z - start.z));
      }
      const blocked = distances.pop();
      return { max: Math.max(...distances), unique: new Set(distances).size, blocked };
    });
    console.log(result);
    assert(result.max <= 25 && result.unique > 1 && result.blocked < 1e-6);
    assert.deepEqual(errors.filter(e => e.startsWith('pageerror')), []);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
