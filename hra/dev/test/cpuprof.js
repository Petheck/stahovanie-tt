// CPU profil (CDP) počas jazdy: najdrahšie funkcie podľa vlastného času
// ENV: FRAMES (300), WARM (300 snímok pred meraním), SPEED (25)
const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1, w: 800, h: 450 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 240000 });
  const SPEED = +process.env.SPEED || 25, FRAMES = +process.env.FRAMES || 300, WARM = +process.env.WARM || 300;
  await page.evaluate(([SPEED]) => {
    const g = window.__game; g.testMode = true;
    const S = window.__dbg.PDATA.spawn, city = g.city;
    const far = [[1600, 300], [600, -1700], [-1500, -600]];
    let pts = [], cx = S[0], cz = S[1];
    for (const [dx, dz] of far) { const r0 = city.nearestRoad(S[0] + dx, S[1] + dz, 5, 1, 900); if (!r0) continue; const seg = g.nav.route(cx, cz, r0.x, r0.z); if (!seg) continue; for (let k = 0; k < seg.length; k += 2) pts.push(seg[k], seg[k + 1]); cx = r0.x; cz = r0.z; }
    const P = [pts[0], pts[1]]; for (let k = 2; k < pts.length; k += 2) if (Math.hypot(pts[k] - P[P.length - 2], pts[k + 1] - P[P.length - 1]) > 2) P.push(pts[k], pts[k + 1]);
    const cum = [0]; for (let k = 2; k < P.length; k += 2) cum.push(cum[cum.length - 1] + Math.hypot(P[k] - P[k - 2], P[k + 1] - P[k - 1]));
    window.__route = { P, cum, s: 0 };
    const v = g.vehicles.find((x) => x.type === 'car' && x.variant === 'sedan' && !x.traffic && !x.parked); g.enterVehicle(v); window.__drv = v;
    window.__drive = (n) => {
      const R = window.__route, out = [];
      const pos = (s) => { const P = R.P, cum = R.cum; let i = 0; while (i < cum.length - 2 && cum[i + 1] < s) i++; const t = (s - cum[i]) / Math.max(1e-6, cum[i + 1] - cum[i]); const x1 = P[i * 2], z1 = P[i * 2 + 1], x2 = P[i * 2 + 2], z2 = P[i * 2 + 3]; return [x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, Math.atan2(x2 - x1, z2 - z1)]; };
      for (let k = 0; k < n; k++) {
        R.s = (R.s + SPEED / 60) % R.cum[R.cum.length - 1];
        const [x, z, h] = pos(R.s), b = v.body;
        b.position.x = g.world.localX(x); b.position.z = g.world.localZ(z); if (b.position.y < 0.5 || b.position.y > 30) b.position.y = 0.9;
        b.quaternion.setFromEuler(0, h + Math.PI, 0); b.velocity.set(Math.sin(h) * SPEED, b.velocity.y, Math.cos(h) * SPEED); b.angularVelocity.set(0, 0, 0);
        const t0 = performance.now(); g.frame(1 / 60); out.push(performance.now() - t0); g.input.endFrame();
      }
      out.sort((a, b) => a - b); return { med: out[out.length >> 1].toFixed(2), max: out[out.length - 1].toFixed(1), veh: g.vehicles.length, chr: g.characters.length, bodies: g.physics.bodies.length };
    };
  }, [SPEED]);
  for (let w = 0; w < WARM; w += 150) console.log('warm', JSON.stringify(await page.evaluate((n) => window.__drive(n), Math.min(150, WARM - w))));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start');
  for (let f = 0; f < FRAMES; f += 100) console.log('prof', JSON.stringify(await page.evaluate((n) => window.__drive(n), Math.min(100, FRAMES - f))));
  const { profile } = await cdp.send('Profiler.stop');
  // vlastný čas podľa funkcie
  const byId = new Map(); for (const n of profile.nodes) byId.set(n.id, n);
  const self = new Map(), dt = profile.timeDeltas, samples = profile.samples; const cnt = new Map();
  for (let i = 0; i < samples.length; i++) cnt.set(samples[i], (cnt.get(samples[i]) || 0) + (dt[i] || 0));
  let total = 0;
  for (const [id, t] of cnt) { const n = byId.get(id); const cf = n.callFrame; const key = (cf.functionName || '(anon)') + ' @' + (cf.url ? cf.url.split('/').pop().slice(0, 30) : '') + ':' + cf.lineNumber; self.set(key, (self.get(key) || 0) + t); total += t; }
  const top = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 45);
  console.log('TOTAL ms', (total / 1000).toFixed(0));
  for (const [k, t] of top) console.log((t / 1000).toFixed(1).padStart(8), (100 * t / total).toFixed(1).padStart(5) + '%', k);
  // inkluzívny čas pre vybrané funkcie (cez strom)
  const children = new Map(); for (const n of profile.nodes) children.set(n.id, n.children || []);
  const incl = new Map();
  const walk = (id) => { const n = byId.get(id); let t = cnt.get(id) || 0; for (const c of children.get(id)) t += walk(c); const key = n.callFrame.functionName; if (key) incl.set(key, (incl.get(key) || 0) + t); return t; };
  walk(profile.nodes[0].id);
  const want = ['step', 'internalStep', 'collisionPairs', 'getContacts', 'solve', 'updateVehicle', 'castRay', 'raycastClosest', 'intersectWorld', 'aabbQuery', 'frame', 'render', 'fixedUpdate', 'update', 'think', 'physTick', 'maskTick', 'narrowphase', 'sortList', 'intersectionTest', 'emitContactEvents', 'updateAABB'];
  console.log('INCLUSIVE:', want.filter((k) => incl.has(k)).map((k) => k + ' ' + (incl.get(k) / 1000).toFixed(0) + 'ms').join(' | '));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR') && !e.includes('404')).join('\n').slice(0, 600));
  await browser.close();
})();
