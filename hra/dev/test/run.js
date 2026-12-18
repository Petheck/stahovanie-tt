// spustenie hry v headless Chromiu – CDN presmerované na lokálne node_modules
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const NM = process.env.GAME_MODULES || path.join(__dirname, '../node_modules');
const HTML = process.env.HTML || path.join(__dirname, '../../index.html');
async function open(opts = {}) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: opts.w || +process.env.VW || 1280, height: opts.h || +process.env.VH || 720 }, deviceScaleFactor: opts.dpr || 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + e.stack));
  await page.route('https://cdn.jsdelivr.net/npm/**', (route) => {
    const u = new URL(route.request().url());
    let p = u.pathname.replace('/npm/', '');
    p = p.replace(/^three@[^/]+/, 'three').replace(/^cannon-es@[^/]+/, 'cannon-es');
    const file = path.join(NM, p);
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'nf ' + file });
    route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(file) });
  });
  await page.addInitScript(() => { window.__allowFileTex = true; });
  if (process.env.INIT) await page.addInitScript(process.env.INIT);
  if (opts.before) await opts.before(page);
  await page.goto(process.env.GAME_URL || 'file://' + HTML);
  await page.waitForFunction(() => window.__game || document.getElementById('loadtxt').textContent, null, { timeout: 480000 });
  // počkať na koniec načítavacej obrazovky (percentá dobehnú na 100 %, objaví sa VSTÚPIŤ DO HRY) – okrem testu samotnej obrazovky
  if (!opts.noWait) await page.waitForFunction(() => !window.__game || window.__game.loadedUI || document.getElementById('loadtxt').textContent, null, { timeout: 480000 }).catch(() => {});
  return { browser, page, errors };
}
module.exports = { open };
if (require.main === module) {
  (async () => {
    const { browser, page, errors } = await open();
    const t0 = Date.now();
    const ok = await page.evaluate(() => !!window.__game);
    console.log('game created:', ok, 'load text:', await page.evaluate(() => document.getElementById('loadtxt').textContent));
    await page.screenshot({ path: require('path').join(__dirname, '../out') + '/start.png' });
    await page.click('#start');
    await page.waitForTimeout(3000);
    await page.screenshot({ path: require('path').join(__dirname, '../out') + '/game.png' });
    const info = await page.evaluate(() => { const g = window.__game; return { fps: g.fps, calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles, bodies: g.physics.bodies.length, pos: g.player.body.position, t: g.time }; });
    console.log(JSON.stringify(info));
    console.log('ERRORS:\n' + errors.join('\n'));
    await browser.close();
  })();
}
