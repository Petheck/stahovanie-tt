const { open } = require('./run.js');
const { execSync } = require('child_process');
const rss = () => { try { return execSync("ps -eo rss,args | grep -i chrom | grep -v grep | awk '{t=\"x\"; if ($0 ~ /type=renderer/) t=\"R\"; else if ($0 ~ /type=gpu/) t=\"G\"; else if ($0 ~ /type=utility/) t=\"U\"; else t=\"B\"; printf \"%s:%d \", t, $1/1024}'").toString().trim(); } catch (e) { return '?'; } };
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  const R = +(process.env.RENDER || 0);
  const cdp = await page.context().newCDPSession(page);
  const DIS = (process.env.DIS || '').split(',');
  await page.evaluate(() => {
    window.__alloc = new Map();
    for (const T of ['Float32Array', 'Uint16Array', 'Uint32Array', 'Int32Array', 'Float64Array', 'Uint8Array', 'ArrayBuffer']) {
      const Orig = window[T];
      const W = function (...a) { const o = Reflect.construct(Orig, a, new.target || W); const b = o.byteLength; if (b > 2e5) { const st = (new Error().stack || '').split('\n').slice(2, 5).map((l) => l.trim().replace(/https?:[^ )]*\//, '')).join(' | '); const e = window.__alloc.get(st) || [0, 0]; e[0] += b; e[1]++; window.__alloc.set(st, e); } return o; };
      W.prototype = Orig.prototype; Object.setPrototypeOf(W, Orig); window[T] = W;
    }
  });
  await page.evaluate((DIS) => { const g = window.__game; window.__w = { s: g.busLine.buses[0].s };
    if (DIS.includes('kerbs')) g.kerbs = null; if (DIS.includes('signs')) g.signs = null; if (DIS.includes('bus')) { for (const b of g.busLine.buses) b.v.remove(); g.busLine = null; }
    if (DIS.includes('facade')) g.facade = null; if (DIS.includes('traffic')) g.trafficMgr.target = 0; if (DIS.includes('civ')) g.civMgr.target = 0; if (DIS.includes('parked')) g.parkedMgr.target = 0;
    if (DIS.includes('veg')) { g.plots.veg.update = () => {}; } if (DIS.includes('grass')) g.cityGrass = null; }, DIS);
  for (let i = 0; i < +(process.env.IT || 5); i++) {
    let r;
    for (let sub = 0; sub < 10; sub++) r = await page.evaluate((R) => {
      const g = window.__game, L = window.__L || (window.__L = g.busLine); g.testMode = true;
      for (let t = 0; t < 60; t++) {
        if (t % 30 === 0) { window.__w.s += 5; const a = L.at(window.__w.s, [0, 0]); g.player.body.position.set(g.world.localX(a[0]), 1.0, g.world.localZ(a[1])); g.player.body.velocity.set(0, 0, 0); }
        g.frame(1 / 60); g.input.endFrame();
        if (R && t % R === 0) g.render();
      }
      const info = g.renderer.info.memory;
      return `s=${window.__w.s} heap=${Math.round(performance.memory.usedJSHeapSize / 1e6)}MB geo=${info.geometries} tex=${info.textures} bodies=${g.physics.bodies.length} civ=${g.civilians.length} veh=${g.vehicles.length} scene=${g.scene.children.length}`;
    }, R);
    const hu = await cdp.send('Runtime.getHeapUsage');
    console.log(await page.evaluate(() => { const a = [...window.__alloc.entries()].sort((x, y) => y[1][0] - x[1][0]).slice(0, 6).map(([k, v]) => Math.round(v[0] / 1e6) + 'MB x' + v[1] + ' ' + k.slice(0, 260)); window.__alloc.clear(); return a.join('\n'); }));
    console.log('errs', errors.length, errors.slice(-2).map((e) => e.slice(0, 200)).join(' || '));
    console.log(i, r, 'jsUsed', Math.round(hu.usedSize / 1e6) + 'MB', 'rss', rss());
  }
  await browser.close();
})();
