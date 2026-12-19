// Hlasový chat: prijatie pozvánky klávesom U a odmietnutie klávesom O (aj v mobile), nie pri písaní v chate.
// Server aj WebSocket sú nahradené zachytávaním správ – sieť a WebRTC overuje test/voice.js.
// Spustenie z hra/dev: node test/voice-keys.js
const { open } = require('./run');
const assert = require('node:assert/strict');
process.env.INIT = "window.WebSocket=class{constructor(){this.readyState=0;}send(){}close(){}};new MutationObserver((m,o)=>{if(document.head){const e=document.createElement('meta');e.name='city-room';e.content=encodeURIComponent(JSON.stringify({room:1}));document.head.appendChild(e);o.disconnect();}}).observe(document,{childList:true,subtree:true})";
(async () => {
  const { browser, page, errors } = await open({ w: 800, h: 450 });
  try {
    page.setDefaultTimeout(240000);
    await page.fill('#nick', 'Klavesy'); await page.click('#startbtn');
    await page.waitForFunction(() => window.__game?.started);
    await page.evaluate(() => { const MP = window.__dbg.MP; window.__sent = []; MP.room = { vc: (o) => window.__sent.push(o), presence: () => Promise.resolve(), chat: () => true }; MP.me = 'me'; });
    const invite = (id, n) => page.evaluate(([id, n]) => window.__voiceMessage({ a: 'invite', id, from: 'x' + id, n, exp: 30000 }), [id, n]);
    const sent = () => page.evaluate(() => window.__sent.splice(0));
    const R = {};
    // počas hry
    await invite('i1', 'Anna');
    R.toast = (await page.textContent('#vcToast')).replace(/\s+/g, ' ').trim();
    assert.match(R.toast, /U prijať · O odmietnuť/);
    await page.keyboard.press('KeyU');
    assert.deepEqual(await sent(), [{ a: 'accept', id: 'i1' }]);
    assert.equal(await page.evaluate(() => document.getElementById('vcToast').hidden), true);
    await invite('i2', 'Boris');
    await page.keyboard.press('KeyO');
    assert.deepEqual(await sent(), [{ a: 'decline', id: 'i2' }]);
    // v otvorenom mobile (aplikácia Voice chat)
    await invite('i3', 'Cyril');
    await page.evaluate(() => window.__game.phone.open());
    R.phone = (await page.textContent('#phone .vcInv')).replace(/\s+/g, ' ').trim();
    await page.keyboard.press('KeyU');
    assert.deepEqual(await sent(), [{ a: 'accept', id: 'i3' }]);
    await page.evaluate(() => window.__game.phone.close());
    // pri písaní v chate sa u/o len napíšu
    await page.evaluate(() => { const g = window.__game; g.paused = false; document.getElementById('pause').classList.add('hidden'); });
    await invite('i4', 'Dana');
    await page.keyboard.press('KeyC');
    await page.waitForFunction(() => document.activeElement?.id === 'chatIn');
    await page.keyboard.type('uo');
    R.chat = await page.inputValue('#chatIn');
    assert.equal(R.chat, 'uo'); assert.deepEqual(await sent(), []);
    await page.keyboard.press('Escape');
    // bez pozvánky U/O nerobia nič
    await page.keyboard.press('KeyO'); await page.keyboard.press('KeyO');
    assert.deepEqual(await sent(), [{ a: 'decline', id: 'i4' }]);
    R.hint = await page.textContent('#hint');
    const bad = errors.filter((e) => /pageerror/.test(e)); assert.equal(bad.length, 0, bad.join('\n'));
    console.log(JSON.stringify(R, null, 1)); console.log('OK');
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
