const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { execSync } = require('child_process');
const NM = path.join(__dirname, '../node_modules');
const rss = () => execSync("ps -eo rss,args | grep chrome-headless | grep -v grep | awk '{s+=$1} END {print int(s/1024)}'").toString().trim() + 'MB';
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc', '--enable-precise-memory-info'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.route('https://cdn.jsdelivr.net/npm/**', (route) => { const u = new URL(route.request().url()); let p = u.pathname.replace('/npm/', '').replace(/^three@[^/]+/, 'three').replace(/^cannon-es@[^/]+/, 'cannon-es'); route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(NM, p)) }); });
  await page.goto('file:///home/user/stahovanie-tt/hra/index.html');
  await page.waitForFunction(() => window.__game);
  await page.click('#start'); await page.waitForTimeout(300);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const heap = async () => { const m = await cdp.send('Performance.getMetrics'); const h = m.metrics.find((x) => x.name === 'JSHeapUsedSize').value; const t = m.metrics.find((x) => x.name === 'JSHeapTotalSize').value; return (h / 1e6).toFixed(0) + '/' + (t / 1e6).toFixed(0) + 'MB'; };
  await page.evaluate(() => { const g = window.__game; g.testMode = true; g.god = true; g.wanted.disabled = true; });
  console.log('start', rss(), await heap());
  const mode = process.argv[2];
  for (let k = 0; k < 6; k++) {
    await page.evaluate((mode) => {
      const g = window.__game;
      for (let i = 0; i < 1200; i++) {
        if (mode === 'frameonly') { g.physics.step(1 / 60); continue; }
        if (mode === 'empty') { continue; }
        if (mode === 'wanted' && i === 0) { g.wanted.disabled = false; if (g.wanted.stars < 5) g.wanted.setLevel(5); }
        if (mode === 'wanted') g.wanted.lastSeen = g.time;
        g.frame(1 / 60); g.input.endFrame();
      }
      if (window.gc) window.gc();
    }, mode);
    console.log(mode, k, rss(), await heap());
  }
  await browser.close();
})();
