// Hra cez Cloudflare Worker (lokálne `wrangler dev`): prezývka a postava ešte počas načítavania, štart, spojenie s miestnosťou
// a druhý hráč (testovací klient cez WebSocket) viditeľný v hre. GAME_URL = adresa wrangler dev.
const { open } = require('./run.js');
const assert = require('node:assert/strict');
const { WebSocket } = require('../../worker/node_modules/ws');
(async () => {
  const url = process.env.GAME_URL || 'http://127.0.0.1:18789/';
  const { browser, page, errors } = await open({ w: 640, h: 360, noWait: true });
  let other;
  try {
    page.setDefaultTimeout(600000);
    assert.equal(await page.$('#pass'), null, 'heslo sa už nežiada');
    await page.fill('#nick', 'tester_cf');
    await page.waitForFunction(() => !document.querySelector('#casting footer button').disabled);
    await page.click('#casting footer button:last-child');
    assert.equal(await page.evaluate(() => window.__game?.loadedUI || false), false, 'úvod mal byť ešte pred koncom načítania');
    await page.waitForFunction(() => !document.getElementById('startbtn').disabled, null, { timeout: 480000 });
    await page.click('#startbtn');
    await page.waitForFunction(() => window.__game?.started);
    const pos = await page.evaluate(() => { const g = window.__game, p = g.player.body.position; return [g.world.absX(p.x), p.y, g.world.absZ(p.z)]; });
    // druhý hráč pri ňom
    const origin = new URL(url).origin;
    other = new WebSocket(origin.replace('http', 'ws') + '/room?n=tester_cf', { origin });
    const hello = JSON.parse(await new Promise((r) => other.once('message', r)));
    assert.equal(hello.n, 'tester_cf2', 'obsadená prezývka dostane číslo');
    const send = () => other.send(JSON.stringify({ n: 'Druhy', look: 3, w: 'fist', p: [pos[0] + 3, pos[1], pos[2] + 2], y: 0, s: 0, hp: 100 }));
    other.on('message', (d) => { if (JSON.parse(d).ping) other.send('pong'); });
    const iv = globalThis.__iv = setInterval(send, 100); send();
    let seen = 0;
    for (let i = 0; i < 40 && !seen; i++) { await page.waitForTimeout(500); seen = await page.evaluate(() => window.__dbg.MP.peers.size); }
    // chat: C otvorí písanie, hra beží, Enter odošle (druhý hráč dostane správu), odpoveď sa zobrazí, Esc zavrie
    const heard = new Promise((r) => other.on('message', (d) => { const m = JSON.parse(d); if (m.chat) r(m.chat); }));
    await page.keyboard.press('KeyC');
    await page.waitForFunction(() => document.activeElement?.id === 'chatIn');
    await page.keyboard.type('Ahoj z mapy hh');
    const chatState = await page.evaluate(() => ({ paused: window.__game.paused, overlay: window.__game.overlay, map: !!window.__game.mapOpen, help: !document.getElementById('help').classList.contains('hidden'), value: document.getElementById('chatIn').value }));
    assert.deepEqual(chatState, { paused: false, overlay: 'chat', map: false, help: false, value: 'Ahoj z mapy hh' });
    await page.keyboard.press('Enter');
    const got = await heard; assert.equal(got.t, 'Ahoj z mapy hh'); assert.equal(got.n, 'tester_cf');
    other.send(JSON.stringify({ chat: 'Čau, vidím ťa' }));
    await page.waitForFunction(() => /Čau, vidím ťa/.test(document.querySelector('#chat .log').textContent));
    assert.equal(await page.evaluate(() => window.__game.overlay), null);
    await page.keyboard.press('KeyC'); await page.waitForFunction(() => document.getElementById('chat').classList.contains('open'));
    await page.screenshot({ path: require('path').join(__dirname, '../out/cloudflare-chat.png') });
    await page.keyboard.press('Escape');
    const closed = await page.evaluate(() => ({ open: document.getElementById('chat').classList.contains('open'), paused: window.__game.paused, overlay: window.__game.overlay, pause: !document.getElementById('pause').classList.contains('hidden') }));
    assert.deepEqual(closed, { open: false, paused: false, overlay: null, pause: false });
    const info = await page.evaluate(() => ({ nick: window.__dbg.MP.nick, started: window.__game.started, me: !!window.__dbg.MP.me, other: [...window.__dbg.MP.peers.values()][0]?.nick }));
    console.log(JSON.stringify({ info, peers: seen }));
    assert.equal(info.nick, 'tester_cf'); assert.equal(info.other, 'tester_cf2');
    assert.ok(seen >= 1, 'druhý hráč nie je v hre');
    await page.screenshot({ path: require('path').join(__dirname, '../out/cloudflare-play.png') });
    const bad = errors.filter((e) => /pageerror|shader error/i.test(e));
    assert.equal(bad.length, 0, bad.join('\n'));
    clearInterval(iv);
    console.log('OK');
  } finally { clearInterval(globalThis.__iv); other?.close(); await browser.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
