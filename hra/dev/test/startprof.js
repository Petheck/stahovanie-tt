// CPU profil štartu hry (klik VSTÚPIŤ + prvé snímky) a nástupu do auta (+ 3 snímky) – najdrahšie funkcie
const { open } = require('./run.js');
const path = require('path');
const agg = (profile) => {
  const nodes = new Map(); for (const n of profile.nodes) nodes.set(n.id, n);
  const parent = new Map(); for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const key = (n) => (n.callFrame.functionName || '(anon)') + ' @' + (n.callFrame.url ? path.basename(n.callFrame.url) : '') + ':' + (n.callFrame.lineNumber + 1);
  const self = new Map(), incl = new Map(); let tot = 0;
  for (let i = 0; i < profile.samples.length; i++) {
    const id = profile.samples[i], d = (profile.timeDeltas[i] || 0) / 1000; tot += d;
    const n = nodes.get(id); self.set(key(n), (self.get(key(n)) || 0) + d);
    const seen = new Set(); let c = id; while (c !== undefined) { const k = key(nodes.get(c)); if (!seen.has(k)) { seen.add(k); incl.set(k, (incl.get(k) || 0) + d); } c = parent.get(c); }
  }
  const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => v.toFixed(1).padStart(7) + ' ms  ' + k);
  return { tot: tot.toFixed(0), self: top(self, 22), incl: top(incl, 40) };
};
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.evaluate(() => { const g = window.__game; g.loop = () => {}; g.settings.autoQ = false; });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 100 });
  // --- štart
  await cdp.send('Profiler.start');
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start');
  await page.waitForFunction(() => window.__game.started, null, { timeout: 60000 });
  const st = await page.evaluate(() => { const g = window.__game, R = g.renderer, out = []; for (let f = 0; f < 3; f++) { const a = performance.now(); g.frame(1 / 60); g.input.endFrame(); const b = performance.now(); g.render(); const c = performance.now(); out.push([+(b - a).toFixed(1), +(c - b).toFixed(1), R.info.programs.length]); } return out; });
  let { profile } = await cdp.send('Profiler.stop');
  const A = agg(profile);
  console.log('ŠTART snímky [logika ms, render ms, programy]', JSON.stringify(st), 'profil spolu', A.tot, 'ms');
  console.log(' SELF'); for (const l of A.self) console.log('  ' + l);
  console.log(' INCL'); for (const l of A.incl) console.log('  ' + l);
  // pár sekúnd hry
  await page.evaluate(() => { const g = window.__game; for (let i = 0; i < 120; i++) { g.frame(1 / 60); g.input.endFrame(); } });
  // --- nástup do auta (najbližšie auto z flotily)
  await page.evaluate(() => {
    const g = window.__game, p = g.player.body.position;
    const cars = g.vehicles.filter((v) => v.type === 'car' && !v.destroyed && v.root && v.spec).sort((a, b) => a.body.position.distanceTo(p) - b.body.position.distanceTo(p));
    const v = cars[0]; window.__ev = v; const q = v.body.position; p.set(q.x + 2.5, q.y + 0.5, q.z); g.player.body.velocity.set(0, 0, 0);
    for (let i = 0; i < 30; i++) { g.frame(1 / 60); g.input.endFrame(); }
  });
  await cdp.send('Profiler.start');
  const en = await page.evaluate(() => { const g = window.__game, R = g.renderer, out = []; const a0 = performance.now(); g.enterVehicle(window.__ev); out.push(['enter', +(performance.now() - a0).toFixed(1)]); for (let f = 0; f < 3; f++) { const a = performance.now(); g.frame(1 / 60); g.input.endFrame(); const b = performance.now(); g.render(); const c = performance.now(); out.push([+(b - a).toFixed(1), +(c - b).toFixed(1), R.info.programs.length, R.info.render.calls]); } return { out, name: window.__ev.name || window.__ev.spec && window.__ev.spec.name }; });
  ({ profile } = await cdp.send('Profiler.stop'));
  const B = agg(profile);
  console.log('NÁSTUP', JSON.stringify(en), 'profil spolu', B.tot, 'ms');
  console.log(' SELF'); for (const l of B.self) console.log('  ' + l);
  console.log(' INCL'); for (const l of B.incl) console.log('  ' + l);
  await browser.close();
})();
