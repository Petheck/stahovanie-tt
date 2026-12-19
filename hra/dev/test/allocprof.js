// alokácie („smeti“ v pamäti) počas chôdze a jazdy: vzorkovací profiler haldy vrátane objektov, ktoré už GC upratal
// výpis: bajty na snímku spolu a 25 najväčších miest v kóde. ENV: FRAMES (240), OUTJSON
const { open } = require('./run.js');
const fs = require('fs');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  const client = await page.context().newCDPSession(page);
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start');
  await page.waitForFunction(() => window.__game && window.__game.started, null, { timeout: 200000 });
  const N = +process.env.FRAMES || 240;
  await page.evaluate(() => {
    const g = window.__game; g.loop = () => {}; g.settings.autoQ = false;
    g.applyResolution = function () { this.renderer.setPixelRatio(1); }; g.onResize();
    let s = 123456789; Math.random = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
    const ch = new MessageChannel(); window.__yield = () => new Promise((r) => { ch.port1.onmessage = () => r(); ch.port2.postMessage(0); });
    window.__run = async (n, hook) => { for (let i = 0; i < n; i++) { if (i % 5 === 0) await window.__yield(); if (hook) hook(i); g.frame(1 / 60); g.render(); g.input.endFrame(); } };
    // trasa jazdy (ako bench.js)
    const city = g.city, S = window.__dbg.PDATA.spawn, far = [[1600, 300], [600, -1700]];
    let pts = [], cx = S[0], cz = S[1];
    for (const [dx, dz] of far) { const r0 = city.nearestRoad(S[0] + dx, S[1] + dz, 5, 1, 900); if (!r0) continue; const seg = g.nav.route(cx, cz, r0.x, r0.z); if (!seg) continue; for (let k = 0; k < seg.length; k += 2) pts.push(seg[k], seg[k + 1]); cx = r0.x; cz = r0.z; }
    const P = [pts[0], pts[1]]; for (let k = 2; k < pts.length; k += 2) if (Math.hypot(pts[k] - P[P.length - 2], pts[k + 1] - P[P.length - 1]) > 2) P.push(pts[k], pts[k + 1]);
    const cum = [0]; for (let k = 2; k < P.length; k += 2) cum.push(cum[cum.length - 1] + Math.hypot(P[k] - P[k - 2], P[k + 1] - P[k - 1]));
    window.__pos = (s) => { let i = 0; while (i < cum.length - 2 && cum[i + 1] < s) i++; const t = (s - cum[i]) / Math.max(1e-6, cum[i + 1] - cum[i]); const x1 = P[i * 2], z1 = P[i * 2 + 1], x2 = P[i * 2 + 2], z2 = P[i * 2 + 3]; return [x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, Math.atan2(x2 - x1, z2 - z1)]; };
    window.__len = cum[cum.length - 1];
  });
  const prof = async (name, setup, hookSrc) => {
    await page.evaluate(setup);
    await page.evaluate(async (h) => { await window.__run(30, h ? eval(h) : null); }, hookSrc); // zahriatie
    const pr0 = await page.evaluate(() => window.__game.renderer.info.programs.length);
    await client.send('HeapProfiler.enable');
    await client.send('HeapProfiler.collectGarbage');
    await client.send('HeapProfiler.startSampling', { samplingInterval: 2048, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    const t0 = Date.now();
    await page.evaluate(async ([n, h]) => { await window.__run(n, h ? eval(h) : null); }, [N, hookSrc]);
    const { profile } = await client.send('HeapProfiler.stopSampling');
    const pr1 = await page.evaluate(() => window.__game.renderer.info.programs.length);
    const by = new Map(); let total = 0;
    const walk = (node) => { const f = node.callFrame, k = (f.functionName || '(anon)') + ' @' + (f.url.split('/').pop() || '') + ':' + (f.lineNumber + 1); if (node.selfSize) { by.set(k, (by.get(k) || 0) + node.selfSize); total += node.selfSize; } for (const c of node.children) walk(c); };
    walk(profile.head);
    if (process.env.TRACE) { const tr = new Map(); const w2 = (node, path) => { const f = node.callFrame, nm = f.functionName || '(anon)'; const p2 = path.concat(nm + ':' + (f.lineNumber + 1)); if (nm === process.env.TRACE && node.selfSize) { const k = p2.slice(-7).join(' < '); tr.set(k, (tr.get(k) || 0) + node.selfSize); } for (const c of node.children) w2(c, p2); }; w2(profile.head, []); for (const [k, v] of [...tr.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)) console.log('  TRACE', (v / N / 1024).toFixed(1), 'kB', k); }
    const top = [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25);
    console.log(`== ${name}: ${N} snímok, ${(total / N / 1024).toFixed(1)} kB/snímku (${((Date.now() - t0) / 1000).toFixed(0)} s), nové shadery počas merania: ${pr1 - pr0}`);
    for (const [k, v] of top) console.log(String((v / N / 1024).toFixed(1)).padStart(8), 'kB', k);
    return { perFrame: total / N, top };
  };
  const out = {};
  out.walk = await prof('chôdza', () => { window.__game.input.keys.add('KeyW'); }, null);
  out.drive = await prof('jazda', () => {
    const g = window.__game; g.input.keys.delete('KeyW');
    const v = g.vehicles.find((x) => x.type === 'car' && !x.destroyed && !x.driver && !x.isBus); g.enterVehicle(v); window.__veh = v; window.__s = 0;
  }, `(() => { const g = window.__game, v = window.__veh; return () => { window.__s = (window.__s + 25 / 60) % window.__len; const [x, z, h] = window.__pos(window.__s), b = v.body; b.position.x = g.world.localX(x); b.position.z = g.world.localZ(z); if (b.position.y < 0.5 || b.position.y > 30) b.position.y = 0.9; b.quaternion.setFromEuler(0, h + Math.PI, 0); b.velocity.set(Math.sin(h) * 25, 0, Math.cos(h) * 25); }; })()`);
  if (process.env.OUTJSON) fs.writeFileSync(process.env.OUTJSON, JSON.stringify(out));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR') && !e.includes('willReadFrequently')).join('\n').slice(0, 800));
  await browser.close();
})();
