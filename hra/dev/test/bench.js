// benchmark záťaže a sekania (headless SwiftShader je na meranie celej snímky príliš pomalý, preto sa meria
// to, čo sa prenáša na skutočný počítač): čas logiky na snímku, čas prípravy vykreslenia (JS), volania kreslenia
// a trojuholníky v pevných pohľadoch, kompilácie shaderov a nahrávanie pri nástupe do áut, čas načítania.
// Výsledok: out/bench_<LABEL>.json  ENV: LABEL, VW/VH (800×450)
const { open } = require('./run.js');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '../out');
const log = (...a) => console.log(...a);
(async () => {
  const T0 = Date.now();
  const { browser, page, errors } = await open({ dpr: 1 });
  const tLoad = Date.now() - T0;
  const client = await page.context().newCDPSession(page);
  const heap = async () => { const r = await client.send('Runtime.getHeapUsage'); return Math.round(r.usedSize / 1e6); };
  const res = { tLoad, heapLoad: await heap() };
  log('tLoad', tLoad, 'heap', res.heapLoad);
  await page.evaluate(() => {
    const g = window.__game; g.loop = () => {}; g.settings.autoQ = false;
    let s = 123456789; Math.random = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
    const R = g.renderer, gl = R.getContext(); R.info.autoReset = false;
    const ch = new MessageChannel(), yieldTask = () => new Promise((r) => { ch.port1.onmessage = () => r(); ch.port2.postMessage(0); });
    window.__B = {
      // len logika (bez vykreslenia); hook pred snímkou
      async logic(n, hook) { const out = []; for (let i = 0; i < n; i++) { if (i % 10 === 0) await yieldTask(); if (hook) hook(i); const m0 = performance.memory.usedJSHeapSize, a = performance.now(); g.frame(1 / 60); const b = performance.now(); g.input.endFrame(); out.push([+(b - a).toFixed(2), m0 - performance.memory.usedJSHeapSize > 4e6 ? 1 : 0]); } return out; },
      // jedna celá snímka: logika + príprava vykreslenia (JS) + dokončenie v GPU
      async full() { await yieldTask(); const a = performance.now(); g.frame(1 / 60); const b = performance.now(); R.info.reset(); g.render(); const c = performance.now(); gl.finish(); const d = performance.now(); g.input.endFrame(); return { logic: +(b - a).toFixed(1), js: +(c - b).toFixed(1), gpu: Math.round(d - c), calls: R.info.render.calls, tris: R.info.render.triangles }; },
      st() { const i = R.info; return { prog: i.programs ? i.programs.length : 0, geo: i.memory.geometries, tex: i.memory.textures }; },
    };
  });
  const T1 = Date.now();
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start');
  await page.waitForFunction(() => window.__game.started, null, { timeout: 60000 });
  res.tEnter = Date.now() - T1;
  const stat = (f) => {
    const t = f.map((x) => x[0]).sort((a, b) => a - b), q = (p) => t[Math.min(t.length - 1, Math.floor(t.length * p))], med = q(0.5);
    return { n: t.length, avg: +(t.reduce((s, x) => s + x, 0) / t.length).toFixed(2), p50: med, p95: q(0.95), p99: q(0.99), max: t[t.length - 1], hitches: t.filter((x) => x > Math.max(2.5 * med, med + 8)).length, gc: f.filter((x) => x[1]).length };
  };
  // 1) štart: prvé snímky (prvá celá snímka po vstupe, potom logika 120 snímok)
  res.start = await page.evaluate(async () => { const B = window.__B, s0 = B.st(); const f0 = await B.full(); const f = await B.logic(120); const f1 = await B.full(); return { f0, f1, f, s0, s1: B.st() }; });
  log('start', JSON.stringify(res.start.f0), JSON.stringify(res.start.f1), JSON.stringify(stat(res.start.f)), 'prog+' + (res.start.s1.prog - res.start.s0.prog));
  // 2) chôdza 240 snímok
  res.walk = await page.evaluate(async () => { const g = window.__game, B = window.__B; g.input.keys.add('KeyW'); const f = await B.logic(240); const f1 = await B.full(); g.input.keys.delete('KeyW'); return { f, f1 }; });
  log('walk', JSON.stringify(stat(res.walk.f)), JSON.stringify(res.walk.f1));
  // 3) nástup do 3 rôznych modelov áut
  const picks = await page.evaluate(() => {
    const g = window.__game, p = g.player.body.position, seen = new Set(), out = [];
    const cand = g.vehicles.filter((v) => v.type === 'car' && !v.destroyed && !v.driver && !v.isBus).map((v) => [v, v.body.position.distanceTo(p)]).sort((a, b) => a[1] - b[1]);
    for (const [v, d] of cand) { const k = v.spec ? v.spec.id : v.variant; if (seen.has(k) || d > 400) continue; seen.add(k); out.push(g.vehicles.indexOf(v)); if (out.length >= 3) break; }
    return out;
  });
  res.enter = [];
  for (const vi of picks) {
    const e = await page.evaluate(async (vi) => {
      const g = window.__game, B = window.__B, v = g.vehicles[vi], pl = g.player;
      const q = v.body.position, f = v.forward(new window.__dbg.THREE.Vector3());
      pl.body.position.set(q.x - f.z * 2.5, q.y + 0.4, q.z + f.x * 2.5); pl.body.velocity.set(0, 0, 0);
      await B.logic(30); await B.full();
      const s0 = B.st(), t0 = performance.now(); g.enterVehicle(v); const tE = performance.now() - t0;
      const fr = [await B.full(), await B.full(), await B.full()];
      const s1 = B.st();
      g.input.keys.add('KeyW'); const f2 = await B.logic(60); g.input.keys.delete('KeyW');
      g.exitVehicle(true); await B.logic(20);
      return { name: v.name + (v.spec ? '#' + v.spec.id : ''), tE: +tE.toFixed(2), fr, drive: f2, prog: s1.prog - s0.prog, geo: s1.geo - s0.geo, tex: s1.tex - s0.tex };
    }, vi);
    res.enter.push(e);
    log('enter', e.name, 'call', e.tE, 'frames', JSON.stringify(e.fr), 'prog+' + e.prog, 'geo+' + e.geo, 'tex+' + e.tex, 'drive', JSON.stringify(stat(e.drive)));
  }
  // 4) jazda mestom 25 m/s po trase, 600 snímok logiky (každá 100. aj vykreslená)
  await page.evaluate(() => {
    const g = window.__game, city = g.city, S = window.__dbg.PDATA.spawn;
    const far = [[1600, 300], [600, -1700]];
    let pts = [], cx = S[0], cz = S[1];
    for (const [dx, dz] of far) { const r0 = city.nearestRoad(S[0] + dx, S[1] + dz, 5, 1, 900); if (!r0) continue; const seg = g.nav.route(cx, cz, r0.x, r0.z); if (!seg) continue; for (let k = 0; k < seg.length; k += 2) pts.push(seg[k], seg[k + 1]); cx = r0.x; cz = r0.z; }
    const P = [pts[0], pts[1]]; for (let k = 2; k < pts.length; k += 2) if (Math.hypot(pts[k] - P[P.length - 2], pts[k + 1] - P[P.length - 1]) > 2) P.push(pts[k], pts[k + 1]);
    const cum = [0]; for (let k = 2; k < P.length; k += 2) cum.push(cum[cum.length - 1] + Math.hypot(P[k] - P[k - 2], P[k + 1] - P[k - 1]));
    const pos = (s) => { let i = 0; while (i < cum.length - 2 && cum[i + 1] < s) i++; const t = (s - cum[i]) / Math.max(1e-6, cum[i + 1] - cum[i]); const x1 = P[i * 2], z1 = P[i * 2 + 1], x2 = P[i * 2 + 2], z2 = P[i * 2 + 3]; return [x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, Math.atan2(x2 - x1, z2 - z1)]; };
    const v = g.vehicles.find((x) => x.type === 'car' && !x.destroyed && !x.driver && !x.isBus);
    if (g.player.inVehicle) g.exitVehicle(true);
    g.enterVehicle(v); let s = 0; const SP = 25;
    window.__hook = () => { s = (s + SP / 60) % cum[cum.length - 1]; const [x, z, h] = pos(s), b = v.body; b.position.x = g.world.localX(x); b.position.z = g.world.localZ(z); if (b.position.y < 0.5 || b.position.y > 30) b.position.y = 0.9; b.quaternion.setFromEuler(0, h + Math.PI, 0); b.velocity.set(Math.sin(h) * SP, b.velocity.y, Math.cos(h) * SP); b.angularVelocity.set(0, 0, 0); };
  });
  res.drive = { f: [], r: [] };
  for (let k = 0; k < 6; k++) {
    const r = await page.evaluate(async () => { const B = window.__B; const f = await B.logic(99, window.__hook); window.__hook(); const fr = await B.full(); return { f, fr }; });
    res.drive.f.push(...r.f); res.drive.r.push(r.fr);
  }
  log('drive', JSON.stringify(stat(res.drive.f)), JSON.stringify(res.drive.r.map((x) => [x.js, x.calls, Math.round(x.tris / 1000) + 'k'])));
  // 5) pevné pohľady: čas prípravy vykreslenia (JS), volania, trojuholníky
  const ang = 0.0349;
  const views = [['ulica', null], ['prior', [-3400 - 48 * Math.cos(ang) - 38 * Math.sin(ang), 1.7, 528 + 48 * Math.sin(ang) - 38 * Math.cos(ang), -3400 - 18 * Math.cos(ang) + 6 * Math.sin(ang), 5.5, 528 + 18 * Math.sin(ang) + 6 * Math.cos(ang)]]];
  res.views = [];
  for (const [name, cv] of views) {
    const r = await page.evaluate(async (cv) => {
      const g = window.__game, B = window.__B, R = g.renderer, gl = R.getContext();
      if (g.player.inVehicle) g.exitVehicle(true); window.__hook = null;
      if (cv) { const pl = g.player; pl.body.position.set(g.world.localX(cv[0]), 1.2, g.world.localZ(cv[2])); pl.body.velocity.set(0, 0, 0); g.cameraRig.yaw = Math.atan2(-(cv[3] - cv[0]), -(cv[5] - cv[2])); }
      await B.logic(60);
      const out = [];
      for (let i = 0; i < 3; i++) { await new Promise((r) => setTimeout(r, 0)); R.info.reset(); const a = performance.now(); g.render(); const b = performance.now(); gl.finish(); out.push({ js: +(b - a).toFixed(1), calls: R.info.render.calls, tris: R.info.render.triangles }); }
      return out;
    }, cv);
    res.views.push({ name, r });
    log('view', name, JSON.stringify(r));
  }
  res.heapEnd = await heap();
  res.errors = errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR') && !e.includes('willReadFrequently')).slice(0, 10);
  const sum = {
    label: process.env.LABEL || 'run', tLoad, tEnter: res.tEnter, heapLoad: res.heapLoad, heapEnd: res.heapEnd,
    startFirst: res.start.f0, start: stat(res.start.f), startProg: res.start.s1.prog - res.start.s0.prog, walk: stat(res.walk.f), walkFull: res.walk.f1,
    enter: res.enter.map((e) => ({ name: e.name, call: e.tE, first: e.fr[0], second: e.fr[1], prog: e.prog, geo: e.geo, tex: e.tex, drive: stat(e.drive) })),
    drive: stat(res.drive.f), driveRender: res.drive.r, views: res.views,
  };
  fs.writeFileSync(path.join(OUT, 'bench_' + sum.label + '.json'), JSON.stringify(sum));
  log('ERR', res.errors.join('\n').slice(0, 1000));
  await browser.close();
})();
