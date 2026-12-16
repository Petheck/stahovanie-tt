const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  await page.evaluate(() => {
    window.__alloc = new Map(); window.__allocOn = false;
    for (const T of ['Float32Array', 'Uint16Array', 'Uint32Array', 'Int32Array', 'Float64Array', 'Uint8Array', 'Int16Array', 'Int8Array', 'Uint8ClampedArray', 'ArrayBuffer']) {
      const Orig = window[T];
      const W = function (...a) { const o = Reflect.construct(Orig, a, new.target || W); if (window.__allocOn) { const b = o.byteLength; const st = (new Error().stack || '').split('\n').slice(2, 6).map((l) => l.trim().replace(/\(.*index\.html:/, '(').replace(/^at /, '')).join(' < '); const e = window.__alloc.get(st) || [0, 0]; e[0] += b; e[1]++; window.__alloc.set(st, e); } return o; };
      W.prototype = Orig.prototype; Object.setPrototypeOf(W, Orig); window[T] = W;
    }
  });
  console.log(await page.evaluate(() => { const g = window.__game; g.testMode = true; window.__allocOn = true; for (let t = 0; t < 120; t++) { g.frame(1 / 60); g.input.endFrame(); } window.__allocOn = false;
    return [...window.__alloc.entries()].sort((x, y) => y[1][0] - x[1][0]).slice(0, 10).map(([k, v]) => (v[0] / 1e6).toFixed(1) + 'MB x' + v[1] + '  ' + k.slice(0, 300)).join('\n'); }));
  await browser.close();
})();
