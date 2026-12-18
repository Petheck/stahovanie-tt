// profil načítania: časy fáz načítavacej obrazovky + CPU profil (najdrahšie funkcie) až po „VSTÚPIŤ DO HRY“
// ENV: LABEL (výstup out/load_<LABEL>.json)
const { open } = require('./run.js');
const fs = require('fs'), path = require('path');
(async () => {
  let client;
  const T0 = Date.now();
  const { browser, page, errors } = await open({ dpr: 1, before: async (page) => {
    await page.addInitScript(() => {
      window.__lp = []; let last = '';
      const poll = () => { const el = document.getElementById('loadlbl'); const t = el ? el.textContent : ''; if (t !== last) { last = t; window.__lp.push([Math.round(performance.now()), t]); } };
      setInterval(poll, 10);
    });
    client = await page.context().newCDPSession(page);
    await client.send('Profiler.enable'); await client.send('Profiler.setSamplingInterval', { interval: 400 }); await client.send('Profiler.start');
  } });
  const tLoad = Date.now() - T0;
  const { profile } = await client.send('Profiler.stop');
  const lp = await page.evaluate(() => window.__lp);
  const marks = await page.evaluate(() => window.__loadMarks || []);
  const nav = await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return n ? { dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), resp: Math.round(n.responseEnd) } : null; });
  // agregácia: vlastný čas podľa funkcie + celkový čas (vrátane volaných)
  const nodes = new Map(); for (const n of profile.nodes) nodes.set(n.id, n);
  const dt = new Map(); let tot = 0;
  for (let i = 0; i < profile.samples.length; i++) { const id = profile.samples[i], d = (profile.timeDeltas[i] || 0) / 1000; dt.set(id, (dt.get(id) || 0) + d); tot += d; }
  const parent = new Map(); for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const key = (n) => (n.callFrame.functionName || '(anon)') + ' @' + (n.callFrame.url ? path.basename(n.callFrame.url) : '') + ':' + (n.callFrame.lineNumber + 1);
  const self = new Map(), incl = new Map();
  for (const [id, d] of dt) {
    const n = nodes.get(id); self.set(key(n), (self.get(key(n)) || 0) + d);
    const seen = new Set(); let c = id; while (c !== undefined) { const k = key(nodes.get(c)); if (!seen.has(k)) { seen.add(k); incl.set(k, (incl.get(k) || 0) + d); } c = parent.get(c); }
  }
  const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => [k, Math.round(v)]);
  const phases = lp.map((x, i) => [x[1], x[0], (lp[i + 1] ? lp[i + 1][0] : null) - x[0]]);
  const steps = marks.map((m, i) => [m[1], m[0], marks[i + 1] ? marks[i + 1][0] - m[0] : null]);
  const out = { label: process.env.LABEL || 'run', tLoad, nav, totalProfiled: Math.round(tot), steps, phases, self: top(self, 45), incl: top(incl, 60) };
  fs.writeFileSync(path.join(__dirname, '../out/load_' + out.label + '.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify({ tLoad, nav }, null, 0)); console.log('KROKY'); for (const x of steps) console.log('  ' + String(x[2]).padStart(7) + ' ms  @' + x[1] + '  ' + x[0]);
  console.log('SELF'); for (const [k, v] of out.self.slice(0, 30)) console.log('  ' + v + ' ms  ' + k);
  console.log('INCL'); for (const [k, v] of out.incl.slice(0, 45)) console.log('  ' + v + ' ms  ' + k);
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR') && !e.includes('willReadFrequently')).join('\n').slice(0, 800));
  await browser.close();
})();
