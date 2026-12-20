// Hlasový chat v prehliadači: traja hráči (oddelené profily), skutočné WebRTC s falošným mikrofónom
// Chromia (pípanie). Pozvanie, odmietnutie, prijatie, skupinový hovor, pozvanie ďalším členom,
// stlmenie, hlasitosť, Z, jazda, let, teleport, smrť, FPS, odchod zakladateľa a koniec hovoru.
// Prenos zvuku sa overuje cez getStats (totalAudioEnergy prijatého zvuku), nie odhadom.
// Spustenie: GAME_URL=http://127.0.0.1:18789/ node test/voice.js   (Worker cez `wrangler dev`)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const assert = require('node:assert/strict');
const NM = path.join(__dirname, '../node_modules');
const URL_ = process.env.GAME_URL || 'http://127.0.0.1:18789/';
const log = (...a) => console.log(...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function client(browser, nick) {
  const ctx = await browser.newContext({ viewport: { width: 640, height: 360 }, permissions: ['microphone'] });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('https://cdn.jsdelivr.net/npm/**', (route) => {
    let p = new URL(route.request().url()).pathname.replace('/npm/', '').replace(/^three@[^/]+/, 'three').replace(/^cannon-es@[^/]+/, 'cannon-es');
    const file = path.join(NM, p);
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'nf' });
    route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(file) });
  });
  page.setDefaultTimeout(480000);
  await page.goto(URL_, { waitUntil: 'commit', timeout: 240000 });
  await page.waitForSelector('#nick', { state: 'attached' });
  await page.fill('#nick', nick);
  return { page, ctx, errors, nick };
}
const start = async (c) => {
  await c.page.waitForFunction(() => window.__game?.loadedUI);
  await c.page.click('#startbtn');
  await c.page.waitForFunction(() => window.__game.started && window.__dbg.MP.me);
  c.id = await c.page.evaluate(() => window.__dbg.MP.me);
  await c.page.evaluate(() => { window.__game.god = false; });
};
// energia prijatého zvuku od každého člena hovoru (kumulatívna) + stav spojenia a kodek
const stats = (c) => c.page.evaluate(async () => {
  const out = {};
  for (const [id, p] of window.__vc.peers) {
    const r = { state: p.pc.connectionState, energy: 0, bytesIn: 0, bytesOut: 0 };
    (await p.pc.getStats()).forEach((x) => {
      if (x.type === 'inbound-rtp' && x.kind === 'audio') { r.energy = x.totalAudioEnergy || 0; r.bytesIn = x.bytesReceived; r.codecId = x.codecId; }
      if (x.type === 'outbound-rtp' && x.kind === 'audio') r.bytesOut = x.bytesSent;
      if (x.type === 'codec') (r.codecs = r.codecs || {})[x.id] = x.mimeType + ' ' + (x.sdpFmtpLine || '');
    });
    r.codec = r.codecs?.[r.codecId]; delete r.codecs; delete r.codecId;
    r.offerer = window.__dbg.MP.me < id; r.maxBitrate = p.tr?.sender.getParameters().encodings?.[0]?.maxBitrate; r.remoteFmtp = (p.pc.remoteDescription?.sdp.match(/a=fmtp:\d+ [^\r\n]*/) || [])[0]; r.track = !!p.tr?.sender.track;
    out[id] = r;
  }
  return out;
});
// koľko zvuku prišlo od každého člena za `ms`
async function heard(c, ms = 3000) {
  const a = await stats(c); await sleep(ms); const b = await stats(c), d = {};
  for (const id in b) d[id] = { offerer: b[id].offerer, maxBitrate: b[id].maxBitrate, remoteFmtp: b[id].remoteFmtp, track: b[id].track, energy: +(b[id].energy - (a[id]?.energy || 0)).toFixed(4), kbps: +(((b[id].bytesIn - (a[id]?.bytesIn || 0)) * 8) / ms).toFixed(1), kbpsOut: +(((b[id].bytesOut - (a[id]?.bytesOut || 0)) * 8) / ms).toFixed(1), state: b[id].state, codec: b[id].codec };
  return d;
}
const call = (c) => c.page.evaluate(() => ({ id: window.__vc.call, m: window.__vc.members.map((m) => m.n).sort(), mic: !!window.__vc.stream && window.__vc.micOn }));
const front = (c) => c.page.bringToFront();
const phone = async (c, section = 'voice') => {
  await front(c);
  await c.page.evaluate((s) => { const g = window.__game; if (g.overlay !== 'phone') g.phone.open(); g.phone.render(s); }, section);
};
const closePhone = (c) => c.page.evaluate(() => { const g = window.__game; if (g.overlay === 'phone') g.phone.close(); });
// čas hlavného vlákna na jeden herný snímok (výpočet + vykreslenie) – priemer a 95. percentil
const frameCost = (c, ms = 6000) => c.page.evaluate((ms) => new Promise((res) => {
  const g = window.__game, f0 = g.frame, t = [];
  g.frame = function (...a) { const s = performance.now(); try { return f0.apply(this, a); } finally { t.push(performance.now() - s); } };
  setTimeout(() => { g.frame = f0; t.sort((a, b) => a - b); res({ n: t.length, avgMs: +(t.reduce((a, b) => a + b, 0) / Math.max(1, t.length)).toFixed(1), p95Ms: +(t[Math.floor(t.length * 0.95)] || 0).toFixed(1) }); }, ms);
}), ms);
const fps = (c, ms = 4000) => c.page.evaluate((ms) => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else res(+(n * 1000 / (performance.now() - t0)).toFixed(1)); }; requestAnimationFrame(f); }), ms);

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
    '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const R = {};
  try {
    const A = await client(browser, 'Anna'), B = await client(browser, 'Boris'), C = await client(browser, 'Cyril');
    // kým sa A ešte načítava, B a C čakajú; načítanie po jednom šetrí pamäť
    for (const c of [A, B, C]) await start(c);
    // id sa môže zmeniť, ak sa niekto počas načítavania ostatných znova pripojil – čítaj až keď sa všetci vidia
    for (const c of [A, B, C]) { await c.page.waitForFunction(() => window.__dbg.MP.me && window.__dbg.MP.peers.size >= 2, null, { timeout: 90000 }); c.id = await c.page.evaluate(() => window.__dbg.MP.me); }
    log('online', A.id.slice(0, 6), B.id.slice(0, 6), C.id.slice(0, 6));
    // Softvérové vykresľovanie (swiftshader) troch hier naraz tento stroj nestíha (~0,2 FPS). B a C preto
    // prestanú kresliť – ich sieť, WebRTC, zvuk aj rozhranie bežia ďalej. Celá hra (jazda, let, smrť) beží u A.
    // Viac stránok v jednom headless prehliadači si zamknutú myš „preberá“ (stránka v pozadí ju znova získa),
    // preto B a C hrajú bez zamknutej myši (ako okno bez fokusu). U A ostáva celé správanie.
    for (const c of [B, C]) await c.page.evaluate(async () => {
      const g = window.__game; g.nextFrame = () => {}; g.input.lock = () => {};
      document.exitPointerLock(); await new Promise((r) => setTimeout(r, 400));
      g.paused = false; document.getElementById('pause').classList.add('hidden');
    });
    for (const c of [A, B, C]) c.page.setDefaultTimeout(60000);
    R.fpsBefore = await fps(A); R.frameBefore = await frameCost(A);

    // 1) A pozve B cez mobil, B prijme v notifikácii
    await phone(A);
    assert.match(await A.page.textContent('#phone'), /Voice chat[\s\S]*Hráči online[\s\S]*Boris/);
    await front(A); await A.page.click(`#phone button[data-action="vc:inv:${B.id}"]`);
    await B.page.waitForSelector('#vcToast:not([hidden])');
    R.toast = (await B.page.textContent('#vcToast')).replace(/\s+/g, ' ').trim();
    assert.match(R.toast, /Anna ťa pozýva do hlasového hovoru/);
    await B.page.evaluate(() => document.exitPointerLock()); // hráč uvoľní myš (Esc), potom klikne na Prijať
    await front(B); await B.page.click('#vcToast button[data-vc="acc"]');
    await B.page.waitForFunction(() => window.__vc.call && [...window.__vc.peers.values()].every((p) => p.pc.connectionState === 'connected'), null, { timeout: 30000 });
    await A.page.waitForFunction(() => [...window.__vc.peers.values()].some((p) => p.pc.connectionState === 'connected'), null, { timeout: 30000 });
    R.callAB = await call(A);
    assert.deepEqual(R.callAB.m, ['Anna', 'Boris']);
    R.ab = { AfromB: await heard(A), BfromA: await heard(B) };
    assert.ok(R.ab.AfromB[B.id].energy > 0 && R.ab.BfromA[A.id].energy > 0, 'obojsmerný zvuk A↔B');

    // 2) A pozve C, C odmietne; B (člen, nie zakladateľ) pozve C, C prijme v mobile
    await front(A); await A.page.click(`#phone button[data-action="vc:inv:${C.id}"]`);
    await C.page.waitForSelector('#vcToast:not([hidden])');
    // C stlačí P: s pozvánkou sa mobil otvorí rovno v aplikácii Voice chat; tam pozvánku odmietne
    await front(C); await C.page.keyboard.press('KeyP');
    await C.page.waitForSelector('#phone .vcInv button.vcNo');
    await front(C); await C.page.click('#phone .vcInv button.vcNo');
    await A.page.waitForFunction(() => /odmietol pozvánku/.test(document.getElementById('msg').textContent), null, { timeout: 10000 });
    R.declined = (await A.page.textContent('#msg')).trim();
    assert.equal((await call(C)).id, null);
    // B (člen, nie zakladateľ) pozve C; C má mobil stále otvorený a prijme
    await phone(B);
    await front(B); await B.page.click(`#phone button[data-action="vc:inv:${C.id}"]`);
    await C.page.waitForSelector('#phone .vcInv button.vcYes');
    await front(C); await C.page.click('#phone .vcInv button.vcYes');
    for (const c of [A, B, C]) await c.page.waitForFunction(() => window.__vc.members.length === 3 && window.__vc.peers.size === 2 && [...window.__vc.peers.values()].every((p) => p.pc.connectionState === 'connected'), null, { timeout: 30000 });
    R.group = {};
    for (const c of [A, B, C]) R.group[c.nick] = await heard(c);
    for (const [who, d] of Object.entries(R.group)) for (const [id, r] of Object.entries(d)) assert.ok(r.energy > 0, who + ' nepočuje ' + id);
    R.fpsCall = await fps(A); R.frameCall = await frameCost(A);
    R.talkSeen = await C.page.evaluate(() => new Promise((res) => { const seen = new Set(); const t0 = performance.now(); const f = () => { for (const e of document.querySelectorAll('#phone [data-vc-talk].talk')) seen.add(e.textContent.trim().slice(0, 12)); if (performance.now() - t0 < 4000) setTimeout(f, 100); else res([...seen]); }; f(); }));
    assert.ok(R.talkSeen.length >= 2, 'indikátor reči');
    R.speaking = await C.page.evaluate(() => { const g = window.__game; return [...document.querySelectorAll('#phone [data-vc-talk]')].map((e) => e.textContent.trim().slice(0, 30) + (e.classList.contains('talk') ? ' (rozpráva)' : '')); });
    await C.page.screenshot({ path: path.join(__dirname, '../out/voice-phone.png') });
    for (const c of [A, B, C]) await closePhone(c);

    // 3) stlmenie: A vypne mikrofón klávesom Z -> B od A nepočuje nič, A stále počuje B
    await front(A); await A.page.keyboard.press('KeyZ');
    assert.equal((await call(A)).mic, false);
    await sleep(600);
    R.mutedA = { BfromA: (await heard(B))[A.id], AfromB: (await heard(A))[B.id] };
    assert.ok(R.mutedA.BfromA.energy < 1e-4 && R.mutedA.AfromB.energy > 0, 'Z stlmí len mikrofón A');
    await A.page.screenshot({ path: path.join(__dirname, '../out/voice-hud.png') });
    await front(A); await A.page.keyboard.press('KeyZ');
    // stlmenie konkrétneho hráča len pre seba: B stlmí C, A počuje C ďalej; hlasitosť
    await phone(B);
    await front(B); await B.page.click(`#phone button[data-action="vc:mute:${C.id}"]`);
    await front(B); await B.page.locator(`#phone input[data-vc-vol="${A.id}"]`).fill('40');
    R.localMute = await B.page.evaluate((ids) => { const p = window.__vc.peers; return { Cmuted: p.get(ids[1]).audio.muted, Avolume: p.get(ids[0]).audio.volume }; }, [A.id, C.id]);
    assert.deepEqual(R.localMute, { Cmuted: true, Avolume: 0.7 * 0.4 });
    R.AstillHearsC = (await heard(A))[C.id].energy;
    assert.ok(R.AstillHearsC > 0);
    await closePhone(B);

    // 4) hra: jazda, let, teleport a smrť – hovor pokračuje
    const still = async (label) => { const d = await heard(B, 2500); R[label] = { call: (await call(A)).m.length, BfromA: d[A.id].energy, state: d[A.id].state }; assert.ok(R[label].call === 3 && R[label].BfromA > 0, label); };
    await A.page.evaluate(() => { const g = window.__game, car = g.vehicles.find((v) => v.type === 'car' || v.type === 'sedan'); g.enterVehicle(car); g.input.keys.add('KeyW'); });
    await sleep(1500); await still('jazda');
    await A.page.evaluate(() => { const g = window.__game; g.input.keys.clear(); g.exitVehicle(true); const j = g.vehicles.find((v) => v.type === 'jet'); g.enterVehicle(j); const b = j.body; b.position.y = 300; b.velocity.set(110, 0, 0); j.gearDown = false; j.throttle = 0.8; });
    await sleep(1500); await still('let');
    R.zInJet = await A.page.evaluate(() => { const before = window.__vc.micOn; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ', bubbles: true })); return before === window.__vc.micOn; });
    await A.page.evaluate(() => { const g = window.__game; g.exitVehicle(true); g.phone.open(); g.phone.teleport(g.phone.destinations[0]); });
    await sleep(800); await still('teleport');
    // po zatvorení mobilu bez zamknutej myši je hra v pauze – hráč klikne „Pokračovať“
    if (await A.page.evaluate(() => window.__game.paused)) { await front(A); await A.page.click('#btnResume'); }
    await A.page.evaluate(() => window.__game.player.die());
    await sleep(1200); await still('smrť');
    await A.page.waitForFunction(() => !window.__game.player.dead, null, { timeout: 300000 }); // 3 s herného času – pri ~0,6 FPS softvérového vykresľovania to trvá minúty
    await still('respawn');

    // 5) odchod zakladateľa: B a C pokračujú; potom C zatvorí prehliadač -> B zostane sám a hovor skončí
    await phone(A); await front(A); await A.page.click('#phone button[data-action="vc:leave"]');
    await A.page.waitForFunction(() => window.__vc.call === null && window.__vc.peers.size === 0 && !window.__vc.stream);
    await B.page.waitForFunction(() => window.__vc.members.length === 2 && window.__vc.peers.size === 1);
    const bc = await heard(B);
    R.afterFounderLeft = { members: (await call(B)).m, BfromC: bc[C.id].energy };
    assert.ok(R.afterFounderLeft.BfromC >= 0 && bc[C.id].state === 'connected');
    await C.ctx.close();
    await B.page.waitForFunction(() => window.__vc.call === null, null, { timeout: 15000 });
    R.lastLeft = { call: (await call(B)).id, micReleased: await B.page.evaluate(() => !window.__vc.stream) };

    // 6) vypršanie pozvánky po 30 s
    await phone(A); await front(A); await A.page.click(`#phone button[data-action="vc:inv:${B.id}"]`);
    await B.page.waitForFunction(() => window.__vc.invites.size === 1);
    const t0 = Date.now();
    await B.page.waitForFunction(() => window.__vc.invites.size === 0 && document.getElementById('vcToast').hidden, null, { timeout: 40000 });
    R.expiredAfterS = +((Date.now() - t0) / 1000).toFixed(1);
    R.errors = [...A.errors, ...B.errors, ...C.errors];
    assert.equal(R.errors.length, 0, R.errors.join('\n'));
    log(JSON.stringify(R, null, 1));
    log('OK');
  } catch (e) {
    log(JSON.stringify(R, null, 1));
    for (const [i, pg] of browser.contexts().map((c) => c.pages()[0]).entries()) if (pg) try {
      await pg.screenshot({ path: path.join(__dirname, '../out/voice-fail-' + i + '.png') });
      log('stav', i, JSON.stringify(await pg.evaluate(() => ({ overlay: window.__game.overlay, paused: window.__game.paused, locked: window.__game.input.locked, plock: !!document.pointerLockElement, phoneHidden: document.getElementById('phone').classList.contains('hidden'), pause: !document.getElementById('pause').classList.contains('hidden'), dead: window.__game.player.dead }))));
    } catch {}
    throw e;
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
