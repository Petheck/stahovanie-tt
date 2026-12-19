// Hra cez Cloudflare Worker (lokálne `wrangler dev`): prihlásenie v úvode, štart, spojenie s miestnosťou
// a druhý hráč (testovací klient cez WebSocket) viditeľný v hre. GAME_URL = adresa wrangler dev.
const { open } = require('./run.js');
const assert = require('node:assert/strict');
const { WebSocket } = require('../../worker/node_modules/ws');
(async () => {
  const url = process.env.GAME_URL || 'http://127.0.0.1:18789/';
  const { browser, page, errors } = await open({ w: 640, h: 360 });
  let other;
  try {
    page.setDefaultTimeout(600000);
    await page.fill('#nick', 'tester_cf');
    await page.fill('#pass', 'test-play-2026');
    await page.click('#enter');
    await page.waitForFunction(() => window.cityAccount?.user === 'tester_cf');
    await page.waitForFunction(() => !document.getElementById('startbtn').disabled, null, { timeout: 480000 });
    await page.click('#startbtn');
    await page.waitForFunction(() => window.__game?.started);
    const pos = await page.evaluate(() => { const g = window.__game, p = g.player.body.position; return [g.world.absX(p.x), p.y, g.world.absZ(p.z)]; });
    // druhý hráč pri ňom
    const origin = new URL(url).origin;
    other = new WebSocket(origin.replace('http', 'ws') + '/room', { origin });
    await new Promise((r) => other.once('message', r));
    const send = () => other.send(JSON.stringify({ n: 'Druhy', look: 3, w: 'fist', p: [pos[0] + 3, pos[1], pos[2] + 2], y: 0, s: 0, hp: 100 }));
    const iv = setInterval(send, 100); send();
    let seen = 0;
    for (let i = 0; i < 40 && !seen; i++) { await page.waitForTimeout(500); seen = await page.evaluate(() => window.__dbg.MP.peers.size); }
    clearInterval(iv);
    const info = await page.evaluate(() => ({ user: window.cityAccount.user, started: window.__game.started, me: !!window.__dbg.MP.me, nick: [...window.__dbg.MP.peers.values()][0]?.nick }));
    console.log(JSON.stringify({ info, peers: seen }));
    assert.equal(info.user, 'tester_cf');
    assert.ok(seen >= 1, 'druhý hráč nie je v hre');
    await page.screenshot({ path: require('path').join(__dirname, '../out/cloudflare-play.png') });
    const bad = errors.filter((e) => /pageerror|shader error/i.test(e));
    assert.equal(bad.length, 0, bad.join('\n'));
    console.log('OK');
  } finally { other?.close(); await browser.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
