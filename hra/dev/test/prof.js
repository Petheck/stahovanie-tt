// profil výkonu: auto ide automaticky po trase naprieč mestom, meria sa čas každej snímky a jej častí
// ENV: SPEED (m/s, predvolene 25), FRAMES (predvolene 2400), RENDER_EVERY (predvolene 6), OUTJSON
const { open } = require('./run.js');
const fs = require('fs'), path = require('path');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1, w: +process.env.VW || 800, h: +process.env.VH || 450 });
  const tLoad0 = Date.now();
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 240000 });
  const SPEED = +process.env.SPEED || 25, FRAMES = +process.env.FRAMES || 2400, RE = process.env.RENDER_EVERY !== undefined ? +process.env.RENDER_EVERY : 30;
  const setup = await page.evaluate(([SPEED]) => {
    const g = window.__game; g.testMode = true; g.skipHud = false;
    const acc = {}; window.__acc = acc;
    const wrap = (obj, name, label) => { if (!obj || typeof obj[name] !== 'function' || obj[name].__w) return; const f = obj[name]; const w = function () { const t = performance.now(); try { return f.apply(this, arguments); } finally { acc[label] = (acc[label] || 0) + performance.now() - t; } }; w.__w = 1; obj[name] = w; };
    wrap(g.physics, 'step', 'physics');
    wrap(g, 'render', 'render');
    for (const n of ['lifeTick', 'plotsTick', 'fpsTick', 'navTick', 'weatherTick', 'streetTick', 'terrTick', 'shadowTick', 'enforceBorder', 'nearestVehicle', 'fillPlayerCtrl', 'mpTick']) wrap(g, n, n);
    const W = (o, n, l) => wrap(o, n, l);
    W(g.civMgr, 'update', 'civ'); W(g.trafficMgr, 'update', 'traffic'); W(g.parkedMgr, 'update', 'parked'); W(g.signals, 'update', 'signals');
    W(g.city, 'update', 'city'); W(g.world, 'update', 'world'); W(g.base, 'update', 'base'); W(g.cameraRig, 'update', 'camera'); W(g.effects, 'update', 'effects'); W(g.hud, 'update', 'hud'); W(g.minimap, 'draw', 'minimap');
    W(g.cityGrass, 'update', 'grass'); W(g.cityGrass, 'drawMask', 'grassMask'); W(g.plots, 'update', 'plots'); W(g.plots && g.plots.veg, 'update', 'veg'); W(g.infra, 'update', 'infra'); W(g.signs, 'update', 'signs');
    W(g.colliders, 'update', 'colliders'); W(g.kerbs, 'update', 'kerbs'); W(g.busLine, 'update', 'bus'); W(g.crash, 'update', 'crash'); W(g.wanted, 'update', 'wanted'); W(g.projectiles, 'update', 'proj');
    W(g.playBorder, 'update', 'border'); W(g.facade, 'update', 'facade'); W(g.audio, 'setListener', 'audio');
    // triedy cez prototypy existujúcich inštancií
    const car = g.vehicles.find((v) => v.type === 'car');
    const cp = Object.getPrototypeOf(car); W(cp, 'update', 'veh.update'); W(cp, 'fixedUpdate', 'veh.fixed');
    const vp = Object.getPrototypeOf(cp); W(vp, 'update', 'veh.update0');
    if (g.civilians[0]) { const chp = Object.getPrototypeOf(g.civilians[0]); W(chp, 'fixedUpdate', 'civ.fixed'); W(chp, 'animate', 'chr.animate'); W(chp, 'think', 'civ.think'); }
    if (g.player) { const pp = Object.getPrototypeOf(g.player); W(pp, 'fixedUpdate', 'player.fixed'); }
    if (g.terrain) { /* TERR je globálny modul – cez __dbg */ const T = window.__dbg.TERR; W(T, 'physTick', 'terr.phys'); W(T, 'maskTick', 'terr.mask'); }
    if (g.city.physTick) W(g.city, 'physTick', 'city.phys');
    // trasa: zo štartu cez 4 vzdialené body (najbližšie hlavné cesty)
    const S = window.__dbg.PDATA.spawn, city = g.city;
    const far = [[1600, 300], [600, -1700], [-1500, -600], [-900, 1400], [0, 0]];
    let pts = [], cx = S[0], cz = S[1];
    for (const [dx, dz] of far) {
      const r0 = city.nearestRoad(S[0] + dx, S[1] + dz, 5, 1, 900); if (!r0) continue;
      const seg = g.nav.route(cx, cz, r0.x, r0.z); if (!seg) continue;
      for (let k = 0; k < seg.length; k += 2) pts.push(seg[k], seg[k + 1]);
      cx = r0.x; cz = r0.z;
    }
    // vyhladenie: vynechať body bližšie ako 2 m
    const P = [pts[0], pts[1]]; for (let k = 2; k < pts.length; k += 2) if (Math.hypot(pts[k] - P[P.length - 2], pts[k + 1] - P[P.length - 1]) > 2) P.push(pts[k], pts[k + 1]);
    const cum = [0]; for (let k = 2; k < P.length; k += 2) cum.push(cum[cum.length - 1] + Math.hypot(P[k] - P[k - 2], P[k + 1] - P[k - 1]));
    window.__route = { P, cum, s: 0 };
    const v = g.vehicles.find((x) => x.type === 'car' && x.variant === 'sedan' && !x.traffic && !x.parked) || car;
    g.enterVehicle(v); window.__drv = v;
    return { len: cum[cum.length - 1].toFixed(0), n: P.length / 2, bodies: g.physics.bodies.length };
  }, [SPEED]);
  console.log('route', JSON.stringify(setup));
  const all = [];
  const CH = 150;
  for (let f0 = 0; f0 < FRAMES; f0 += CH) {
    const res = await page.evaluate(([n, SPEED, RE, f0]) => {
      const g = window.__game, R = window.__route, v = window.__drv, acc = window.__acc, out = [];
      const pos = (s) => { const P = R.P, cum = R.cum; let i = 0; while (i < cum.length - 2 && cum[i + 1] < s) i++; const t = (s - cum[i]) / Math.max(1e-6, cum[i + 1] - cum[i]); const x1 = P[i * 2], z1 = P[i * 2 + 1], x2 = P[i * 2 + 2], z2 = P[i * 2 + 3]; return [x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, Math.atan2(x2 - x1, z2 - z1)]; };
      for (let k = 0; k < n; k++) {
        for (const key in acc) acc[key] = 0;
        R.s = (R.s + SPEED / 60) % R.cum[R.cum.length - 1];
        const [x, z, h] = pos(R.s), b = v.body;
        b.position.x = g.world.localX(x); b.position.z = g.world.localZ(z); if (b.position.y < 0.5 || b.position.y > 30) b.position.y = 0.9;
        b.quaternion.setFromEuler(0, h + Math.PI, 0); b.velocity.set(Math.sin(h) * SPEED, b.velocity.y, Math.cos(h) * SPEED); b.angularVelocity.set(0, 0, 0);
        const m0 = performance.memory ? performance.memory.usedJSHeapSize : 0;
        const t0 = performance.now(); g.frame(1 / 60); const t1 = performance.now();
        let tr = 0; if (RE > 0 && (f0 + k) % RE === 0) { g.render(); tr = performance.now() - t1; }
        g.input.endFrame();
        const m1 = performance.memory ? performance.memory.usedJSHeapSize : 0;
        window.__tot = window.__tot || {}; for (const key in acc) window.__tot[key] = (window.__tot[key] || 0) + acc[key];
        const top = Object.entries(acc).filter((e) => e[1] > 0.05).sort((a, b) => b[1] - a[1]).slice(0, 8).map((e) => e[0] + ':' + e[1].toFixed(2));
        out.push({ f: f0 + k, t: +(t1 - t0).toFixed(2), r: +tr.toFixed(1), ph: +(acc.physics || 0).toFixed(2), gc: m1 < m0 - 2e6 ? +((m0 - m1) / 1e6).toFixed(1) : 0, top: top.join(' ') });
      }
      const T = window.__tot; window.__tot = {}; const avg = Object.entries(T).sort((a, b) => b[1] - a[1]).slice(0, 14).map((e) => e[0] + ':' + (e[1] / n).toFixed(2)).join(' ');
      return { avg, out, bodies: g.physics.bodies.length, calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles, heap: performance.memory ? (performance.memory.usedJSHeapSize / 1e6).toFixed(0) : 0, pos: [g.world.absX(v.body.position.x).toFixed(0), g.world.absZ(v.body.position.z).toFixed(0)], veh: g.vehicles.length, chr: g.characters.length };
    }, [Math.min(CH, FRAMES - f0), SPEED, RE, f0]);
    all.push(...res.out);
    const ts = res.out.map((o) => o.t).sort((a, b) => a - b);
    console.log(`f${f0} pos ${res.pos} bodies ${res.bodies} veh ${res.veh} chr ${res.chr} calls ${res.calls} tris ${res.tris} heap ${res.heap}MB  med ${ts[ts.length >> 1]} p95 ${ts[Math.floor(ts.length * 0.95)]} max ${ts[ts.length - 1]}`);
    console.log('   avg: ' + res.avg);
    const sp = res.out.filter((o) => o.t > Math.max(ts[ts.length >> 1] * 2.2, ts[ts.length >> 1] + 6)).sort((a, b) => b.t - a.t).slice(0, 4); for (const o of sp) console.log('   spike f' + o.f + ' ' + o.t + 'ms ph ' + o.ph + (o.gc ? ' GC' + o.gc : '') + ' | ' + o.top);
  }
  // súhrn
  const ts = all.map((o) => o.t).sort((a, b) => a - b), ph = all.map((o) => o.ph).sort((a, b) => a - b);
  const q = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
  console.log('FRAME update ms: mean', (ts.reduce((a, b) => a + b, 0) / ts.length).toFixed(2), 'p50', q(ts, 0.5), 'p95', q(ts, 0.95), 'p99', q(ts, 0.99), 'max', ts[ts.length - 1]);
  console.log('PHYSICS ms: p50', q(ph, 0.5), 'p95', q(ph, 0.95), 'max', ph[ph.length - 1]);
  const rs = all.filter((o) => o.r > 0).map((o) => o.r).sort((a, b) => a - b); console.log('RENDER(swiftshader) ms: p50', q(rs, 0.5), 'max', rs[rs.length - 1]);
  // priemer po subsystémoch
  const sum = {}; for (const o of all) for (const e of o.top.split(' ')) { if (!e) continue; const [k, v] = e.split(':'); sum[k] = (sum[k] || 0) + +v; }
  console.log('AVG per frame (top8 sampled):', Object.entries(sum).sort((a, b) => b[1] - a[1]).slice(0, 18).map((e) => e[0] + ':' + (e[1] / all.length).toFixed(2)).join(' '));
  const med = q(ts, 0.5), spikes = all.filter((o) => o.t > Math.max(med * 2.2, med + 6)).sort((a, b) => b.t - a.t);
  console.log('SPIKES (' + spikes.length + '):'); for (const s of spikes.slice(0, 25)) console.log('  f' + s.f, s.t + 'ms', 'ph ' + s.ph, s.gc ? 'GC' + s.gc + 'MB' : '', '|', s.top);
  const gcs = all.filter((o) => o.gc > 0); console.log('GC drops:', gcs.length, 'freed MB total', gcs.reduce((a, b) => a + b.gc, 0).toFixed(0));
  if (process.env.OUTJSON) fs.writeFileSync(process.env.OUTJSON, JSON.stringify(all));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR') && !e.includes('404')).join('\n').slice(0, 1200));
  await browser.close();
})();
