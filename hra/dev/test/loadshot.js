const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const NM = path.join(__dirname, '../node_modules');
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.route('https://cdn.jsdelivr.net/npm/**', (route) => { const u = new URL(route.request().url()); let p = u.pathname.replace('/npm/', '').replace(/^three@[^/]+/, 'three').replace(/^cannon-es@[^/]+/, 'cannon-es'); route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(NM, p)) }); });
  await page.addInitScript(() => { window.__allowFileTex = true; });
  await page.goto('file:///home/user/stahovanie-tt/hra/index.html');
  const seen = [];
  for (let i = 0; i < 120; i++) { await page.waitForTimeout(1000); const t = await page.evaluate(() => (document.getElementById('loadpct') || {}).textContent + ' ' + (document.getElementById('loadlbl') || {}).textContent); if (seen[seen.length - 1] !== t) seen.push(t); if (i === 6) await page.screenshot({ path: require('path').join(__dirname, '../out') + '/loading.jpg', type: 'jpeg', quality: 80 }); if (await page.evaluate(() => !!window.__game)) break; }
  await page.screenshot({ path: require('path').join(__dirname, '../out') + '/loaded.jpg', type: 'jpeg', quality: 80 });
  console.log(seen.join(' | '));
  await browser.close();
})();
