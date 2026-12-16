const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { execSync } = require('child_process');
const NM = path.join(__dirname, '../node_modules');
const rss = () => execSync("ps -eo rss,args | grep chrome-headless | grep -v grep | awk '{s+=$1} END {print int(s/1024)}'").toString().trim() + 'MB';
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('https://cdn.jsdelivr.net/npm/**', (route) => { const u = new URL(route.request().url()); let p = u.pathname.replace('/npm/', '').replace(/^three@[^/]+/, 'three').replace(/^cannon-es@[^/]+/, 'cannon-es'); route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(NM, p)) }); });
  await page.goto('file:///home/user/stahovanie-tt/hra/index.html');
  await page.waitForFunction(() => window.__game);
  await page.click('#start'); await page.waitForTimeout(300);
  const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable');
  const heap = async () => { const m = await cdp.send('Performance.getMetrics'); return (m.metrics.find((x) => x.name === 'JSHeapUsedSize').value / 1e6).toFixed(0) + '/' + (m.metrics.find((x) => x.name === 'JSHeapTotalSize').value / 1e6).toFixed(0) + 'MB'; };
  if (process.argv[2] === 'noaudio') await page.evaluate(() => { const g = window.__game; g.audio.ctx.close(); g.audio.ctx = null; });
  await page.evaluate(() => { const g = window.__game; g.testMode = true; g.god = true; const p = g.player; p.body.position.set(g.world.localX(200), 1, g.world.localZ(650)); p.syncPrev(); g.wanted.disabled = true; p.body.position.set(g.world.localX(-1950), 1, g.world.localZ(1512)); p.syncPrev(); });
  let maxMs = 0;
  for (let m = 0; m < parseInt(process.argv[3] || '20'); m++) {
    const r = await page.evaluate(() => {
      const g = window.__game, p = g.player; let mx = 0; const t0 = performance.now();
      for (let s = 0; s < 30; s++) {
        for (let i = 0; i < 60; i++) { const a = performance.now(); g.frame(1 / 60); g.input.endFrame(); mx = Math.max(mx, performance.now() - a); g.wanted.lastSeen = g.time; if (g.wanted.stars < 5) g.wanted.disabled = true; p.body.position.set(g.world.localX(-1950), 1, g.world.localZ(1512)); p.syncPrev(); }
        if (s % 3 === 0) g.explode(new p.renderPos.constructor(p.body.position.x + Math.random() * 60 - 30, 1, p.body.position.z - 40), { radius: 8, damage: 200, impulse: 30000, team: 'player', owner: p, size: 1.4 });
        if (false) for (const u of g.wanted.units) if (!u.v.destroyed && Math.random() < 0.4) u.v.damage(99999, p, 'player');
      }
      g.renderer.render(g.scene, g.camera); if (window.gc) window.gc();
      const mi = g.renderer.info.memory;
      return { line: `t=${g.time.toFixed(0)}s veh=${g.vehicles.length} civ=${g.civilians.length} chars=${g.characters.length} bodies=${g.physics.bodies.length} geo=${mi.geometries} tex=${mi.textures} parts=${g.effects.fire.n + g.effects.smoke.n} debris=${g.effects.debrisData.length} avgMs=${((performance.now() - t0) / 1800).toFixed(2)}`, mx };
    });
    maxMs = Math.max(maxMs, r.mx);
    await page.waitForTimeout(400); // priestor pre GC ako v reálnom prehliadači
    console.log(r.line, 'rss=' + rss(), 'heap=' + await heap());
  }
  console.log('maxFrameMs', maxMs.toFixed(1), 'errors:', errors.slice(0, 5).join(' | '));
  await browser.close();
})();
