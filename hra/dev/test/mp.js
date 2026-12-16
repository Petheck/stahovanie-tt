const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const NM = path.join(__dirname, '../node_modules');
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('https://cdn.jsdelivr.net/npm/**', (route) => { const u = new URL(route.request().url()); let p = u.pathname.replace('/npm/', '').replace(/^three@[^/]+/, 'three').replace(/^cannon-es@[^/]+/, 'cannon-es'); route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(NM, p)) }); });
  await page.addInitScript(() => {
    window.__allowFileTex = true;
    // falošná miestnosť (room capability) pre test
    window.__mp = { last: null, handler: null };
    const room = { presence: async (st) => { window.__mp.last = st; }, onPeers: (fn) => { window.__mp.handler = fn; return () => {}; }, onConnection: (fn) => { setTimeout(() => fn(true), 0); return () => {}; } };
    window.claude = { use: async (n) => (n === 'room' ? room : null) };
  });
  await page.goto('file:///home/user/stahovanie-tt/hra/index.html');
  await page.waitForFunction(() => window.__game, null, { timeout: 240000 });
  await page.fill('#nick', 'Testovač');
  await page.click('#startbtn');
  const r = await page.evaluate(() => {
    const g = window.__game, T = window.__dbg.THREE; g.testMode = true; const step = (n) => { for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } };
    step(30);
    const p = g.player, cam = g.camera, f = cam.getWorldDirection(new T.Vector3());
    const ax = g.world.absX(p.body.position.x + f.x * 8), az = g.world.absZ(p.body.position.z + f.z * 8);
    const mk = (hit) => ({ peers: [{ peer: 'me1', isMe: true, sameTab: true, kind: 'viewer', presence: {} }, { peer: 'p2', isMe: false, sameTab: false, kind: 'viewer', presence: { n: 'Fero', o: 5, p: [ax, p.body.position.y, az], y: 0, s: 0, w: 'pistol', hp: 100, dd: 0, k: 0, d: 0, hit, sh: null } }], joined: [], left: [], updated: [] });
    window.__mp.handler(mk([]));
    step(10);
    const out = { status: (document.getElementById('mpstat') || {}).textContent, nick: window.__mp.last && window.__mp.last.n, peers: g.mpList.textContent };
    // Fero ma trafí za 40
    const hp0 = p.health; window.__mp.handler(mk([{ i: 1, to: 'me1', d: 40 }])); out.hpDrop = hp0 - p.health;
    window.__mp.handler(mk([{ i: 1, to: 'me1', d: 40 }])); out.hpDropOnce = hp0 - p.health; // ten istý zásah sa neaplikuje dvakrát
    // ja strelím na Fera (pištoľ, mierenie na hrudník)
    p.wi = 1; const W = p.weapon; W.cooldown = 0; W.ammo = 15;
    g.cameraRig.pitch = -0.05; step(2);
    const c2 = g.camera.position, tgt = new T.Vector3(g.world.localX(ax), p.body.position.y + 0.3, g.world.localZ(az));
    const dir = tgt.clone().sub(c2); g.cameraRig.yaw = Math.atan2(-dir.x, -dir.z); g.cameraRig.pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z)); step(2);
    p.fire(); step(5);
    out.myHits = JSON.stringify((window.__mp.last || {}).hit); out.shot = !!(window.__mp.last || {}).sh;
    // obrázok
    document.getElementById('hud').classList.remove('hidden'); g.hud.update(1 / 60); g.render();
    return out;
  });
  console.log(JSON.stringify(r));
  await page.screenshot({ path: require('path').join(__dirname, '../out') + '/mp.jpg', type: 'jpeg', quality: 82 });
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n').slice(0, 1200));
  await browser.close();
})();
