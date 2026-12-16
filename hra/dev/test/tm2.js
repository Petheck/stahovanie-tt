const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { execSync } = require('child_process');
const NM = path.join(__dirname, '../node_modules');
const rss = () => execSync("ps -eo rss,args | grep chrome-headless | grep -v grep | awk '{s+=$1} END {print int(s/1024)}'").toString().trim() + 'MB';
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc'] });
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  await page.route('https://cdn.jsdelivr.net/npm/**', (route) => { const u = new URL(route.request().url()); let p = u.pathname.replace('/npm/', '').replace(/^three@[^/]+/, 'three').replace(/^cannon-es@[^/]+/, 'cannon-es'); route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(NM, p)) }); });
  await page.goto('file:///home/user/stahovanie-tt/hra/index.html');
  await page.waitForFunction(() => window.__game);
  await page.click('#start'); await page.waitForTimeout(300);
  const mode = process.argv[2];
  await page.evaluate((mode) => { const g = window.__game; g.testMode = true; g.god = true; g.wanted.disabled = true; const p = g.player;
    if (mode !== 'base') { p.body.position.set(g.world.localX(-1950), 1, g.world.localZ(1512)); p.syncPrev(); }
    if (mode === 'nociv') { for (const c of g.civilians) c.removeFromWorld(); g.civilians.length = 0; g.civMgr.target = 0; }
    if (mode === 'notraffic') { for (const t of g.trafficMgr.list) t.v.remove(); g.trafficMgr.list.length = 0; g.trafficMgr.routes.forEach((r) => r.count = 0); }
  }, mode);
  if (process.argv[3]) await page.evaluate(() => { window.BOOM = true; });
  if (process.argv[4]) await page.evaluate(() => { window.TP = true; });
  console.log(mode, 'start', rss());
  for (let k = 0; k < 6; k++) {
    await page.evaluate(() => { const g = window.__game; for (let i = 0; i < 300; i++) { if (window.TP) { g.player.body.position.set(g.world.localX(-1950), 1, g.world.localZ(1512)); g.player.syncPrev(); } if (window.BOOM && i % 60 === 0) { const p = g.player.body.position; g.explode(new g.player.renderPos.constructor(p.x + Math.random() * 60 - 30, 1, p.z - 20), { radius: 8, damage: 200, impulse: 30000, team: 'player', owner: g.player, size: 1.4 }); } g.frame(1 / 60); g.input.endFrame(); } if (window.gc) window.gc(); });
    console.log(mode, k, rss());
  }
  await browser.close();
})();
