// Spusti proti lokálnemu serveru hry s GAME_URL=http://127.0.0.1:8398/
const assert = require('node:assert/strict');
const { open } = require('./run');
const WebSocket = require('../../server/node_modules/ws');
const { setTimeout: sleep } = require('node:timers/promises');

(async () => {
  const url = new URL(process.env.GAME_URL);
  const { browser, page, errors } = await open({ w: 960, h: 720 });
  const observer = new WebSocket(url.origin.replace(/^http/, 'ws') + '/room', { origin: url.origin });
  let names = [];
  observer.on('message', data => {
    const msg = JSON.parse(data);
    if (msg.ping) observer.send('pong');
    if (msg.players) names = msg.players.map(p => p.presence.n);
  });
  async function check(online) {
    for (let i=0; i<(online ? 900 : 100) && names.includes('TestLeave') !== online; i++) await sleep(50);
    assert.equal(names.includes('TestLeave'), online, JSON.stringify({ online, names, errors: errors.slice(-2) }));
  }
  try {
    page.setDefaultTimeout(180000);
    for (const action of ['menu', 'tab']) {
      await page.waitForFunction(() => window.__game?.loadedUI);
      // SwiftShader môže blokovať spracovanie vstupov, stav odošleme cez herné API.
      await page.evaluate(() => { window.__game.testMode = true; });
      await page.fill('#nick', 'TestLeave');
      await page.click('#startbtn');
      await page.waitForFunction(() => window.__game.started);
      await page.evaluate(() => { window.sendTimer = setInterval(() => window.__game.mpSend(1), 100); });
      await check(true);
      await page.evaluate(() => clearInterval(window.sendTimer));
      if (action === 'menu') {
        if (await page.evaluate(() => !!document.pointerLockElement)) await page.evaluate(() => document.exitPointerLock());
        else await page.keyboard.press('Escape');
        await page.waitForSelector('#btnLeave');
        await sleep(1000);
        await check(true);
        await Promise.all([page.waitForNavigation({waitUntil:'commit'}), page.click('#btnLeave')]);
      } else await page.close();
      await check(false);
      console.log(action, 'OK');
    }
    assert.deepEqual(errors.filter(e => e.startsWith('pageerror')), []);
  } finally { observer.close(); await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
