// MHD: cestovný poriadok (medzera ≤ 240 s na každej zastávke), 3D autobusy pri hráčovi,
// nástup/výstup, parkovanie na stojisku so správnym číslom, fotky
const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click('#startbtn', { timeout: 120000 }); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 300000 });
  const fails = [];
  // 1) poriadok a virtuálna simulácia 30 min
  const A = JSON.parse(await page.evaluate(() => {
    const M = window.__game.mhd; if (!M || !M.ok) return JSON.stringify({ err: 'mhd nie je' });
    const arr = new Map(), last = new Map();
    for (let t = 0; t <= 1800; t += 1) for (const vb of M.vbuses) {
      const vs = M.vstate(vb, t), R = vb.line.route, st = R.stops[vs.i], k = vb.id;
      const was = last.get(k); last.set(k, vs.dwell ? vs.i : -1);
      if (vs.dwell && was !== vs.i && !st.bay) { const a = arr.get(st.key) || []; a.push(t); arr.set(st.key, a); }
    }
    let worst = 0, worstAt = '', served = 0; const per = [];
    for (const [k, a] of arr) { served++; let g = 0; for (let i = 1; i < a.length; i++) if (a[i - 1] > 300) g = Math.max(g, a[i] - a[i - 1]); if (g > worst) { worst = g; worstAt = k; } per.push([k.split('|')[0], g]); }
    const all = new Set(); for (const L of M.lines) for (const s of L.route.stops) if (!s.bay) all.add(s.key);
    return JSON.stringify({ table: M.table(), lines: M.lines.map((L) => ({ num: L.num, H: L.Hd, N: L.N, C: Math.round(L.C), len: Math.round(L.route.total), stops: L.route.stops.map((s) => s.bay ? 'AS-' + s.bay : s.name) })), buses: M.vbuses.length, shelters: all.size, served, worst, worstAt, bays: M.station.bays.map((b) => b.num), missing: M.missing, log: M.log, build: Math.round(M.buildTime), signs: M.signItems, per: per.sort((a, b) => b[1] - a[1]).slice(0, 8) });
  }));
  if (A.err) { console.log(A.err); process.exit(1); }
  console.log(A.table); console.log('zastávok (prístreškov):', A.shelters, 'obslúžených v simulácii:', A.served, 'najväčšia medzera:', A.worst, 's pri', A.worstAt, '| stojiská:', A.bays.join(','), '| stavba', A.build, 'ms | tabúľ', A.signs);
  console.log('najhoršie medzery:', JSON.stringify(A.per)); if (A.log.length) console.log('log:', A.log.join('; '));
  for (const L of A.lines) console.log('  ' + L.num + ': ' + L.stops.join(' → '));
  if (A.worst > 240) fails.push('medzera ' + A.worst + ' s');
  if (A.served < A.shelters) fails.push('neobslúžené zastávky ' + (A.shelters - A.served));
  if (A.bays.length < 11) fails.push('stojísk len ' + A.bays.length);

  // 2) hráč pri zastávke v centre: reálne kroky hry, 3D autobusy, nástup/výstup
  const sim = (name, sec) => page.evaluate(([name, sec]) => {
    const g = window.__game, M = g.mhd; g.testMode = true;
    const st = M.byName.get(name)[0], hp = g.player.body.position;
    const put = () => { hp.set(g.world.localX(st.sh[0] + Math.sin(st.sh[2]) * 4), hp.y, g.world.localZ(st.sh[1] + Math.cos(st.sh[2]) * 4)); g.player.body.velocity.set(0, 0, 0); };
    put(); const n0 = M.stat.physStops.length, b0 = M.stat.boardedPhys || 0; let maxAct = 0, stuck = 0, coll = 0, offRoad = 0;
    for (let f = 0; f < sec * 60; f++) {
      if (f % 120 === 0) put();
      g.frame(1 / 60); g.input.endFrame(); maxAct = Math.max(maxAct, M.active.length);
      if (f % 60 === 0) for (const d of M.active) {
        if (d.stuck > 30) stuck++;
        for (const e of M.active) if (e !== d && e.v.body.position.distanceTo(d.v.body.position) < 9 && e.v.forward(new window.__dbg.THREE.Vector3()).dot(d.v.forward(new window.__dbg.THREE.Vector3())) > 0.5) coll++;
        const p = d.v.body.position, q = d.line.at(d.s, [0, 0]); { const od = Math.hypot(g.world.absX(p.x) - q[0], g.world.absZ(p.z) - q[1]); if (od > 8) { offRoad++; if (offRoad < 6) (window.__off = window.__off || []).push(d.vb.line.num + '#' + d.vb.j + ' s' + Math.round(d.s) + ' od' + od.toFixed(1) + ' v' + d.v.body.velocity.length().toFixed(1) + ' np' + (d.noProg || 0).toFixed(0) + ' rev' + (d.rev > 0 ? 1 : 0) + ' @' + Math.round(g.world.absX(p.x)) + ',' + Math.round(g.world.absZ(p.z))); } }
      }
    }
    const stops = M.stat.physStops.slice(n0);
    return JSON.stringify({ off: window.__off || [], stops, boarded: (M.stat.boardedPhys || 0) - b0, maxAct, stuck, coll, offRoad, civ: g.civilians.length, pool: M.pool.length });
  }, [name, sec]);
  for (const [nm, sec] of [['Aupark', 300], ['Prednádražie', 240]]) {
    const R = JSON.parse(await sim(nm, sec));
    const here = R.stops.filter((s) => s.name === nm);
    console.log('pri zastávke ' + nm + ' (' + sec + ' s): zastavení ' + R.stops.length + ' (tu ' + here.length + '), nastúpilo (3D) ' + R.boarded + ', max 3D autobusov ' + R.maxAct + ', zaseknuté ' + R.stuck + ', blízko seba ' + R.coll + ', mimo trasy ' + R.offRoad);
    if (R.off.length) console.log('   mimo trasy: ' + R.off.join(' | '));
    console.log('   ' + R.stops.map((s) => s.line + ':' + s.name + ' out' + s.out + '/in' + s.inn + ' mešká' + s.late + 's').join(' | '));
    const times = here.map((s) => s.t); let g = 0; for (let i = 1; i < times.length; i++) g = Math.max(g, times[i] - times[i - 1]);
    console.log('   príchody na ' + nm + ': ' + times.join(', ') + ' s  (najväčšia medzera ' + g + ' s)');
    if (!here.length) fails.push('žiadny autobus na ' + nm);
    if (g > 255) fails.push(nm + ' medzera ' + g);
    if (R.stops.some((s) => s.out < 1)) fails.push(nm + ': zastavenie bez výstupu');
    if (R.stops.some((s) => s.inn < 1)) fails.push(nm + ': zastavenie bez nástupu');
    if (R.stuck) fails.push(nm + ': zaseknutý autobus');
    if (R.offRoad > 2) fails.push(nm + ': autobus mimo trasy');
  }
  // fotka: autobus na zastávke pri nástupe/výstupe
  const shot = async (file, fn) => { await page.evaluate(fn); await page.screenshot({ path: OUT + file, type: 'jpeg', quality: 85 }); };
  const prep = `g.world.update(g.camera.position, g.camera.position, 0.016); g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.infra.visT = 0; g.infra.update(0); g.signs.visT = 0; g.signs.update(0); g.cityGrass && g.cityGrass.update(); g.plots.veg && g.plots.veg.update(); g.lifeT = 0; g.lifeTick && g.lifeTick(0.3); g.world.hemi.intensity = 2.2; document.getElementById('hud').classList.add('hidden'); g.vm2 && (g.vm2.root.visible = false); g.render();`;
  const caught = await page.evaluate(() => {
    const g = window.__game, M = g.mhd;
    for (let f = 0; f < 60 * 240; f++) { g.frame(1 / 60); g.input.endFrame(); const d = M.active.find((x) => x.stop && !x.stop.st.bay && x.v.doorOpen > 0.9 && (x.stop.inn.length || x.stop.out.length)); if (d) { window.__shotBus = d; return d.vb.line.num + ' ' + d.stop.st.name; } }
    return '';
  });
  console.log('fotka nástupu:', caught || 'nezachytená');
  if (caught) await shot('mhd_zastavka.jpg', `(() => { const g = window.__game, d = window.__shotBus, v = d.v, q = v.renderQuat, c = g.camera, T = window.__dbg.THREE; const off = new T.Vector3(13, 4.5, -9).applyQuaternion(q); c.position.copy(v.renderPos).add(off); c.lookAt(v.renderPos.x, v.renderPos.y + 0.5, v.renderPos.z); c.updateMatrixWorld(); ${prep} })()`);
  // 3) stanica: hráč pri stojiskách, autobus zaparkuje na stojisku so svojím číslom
  const S = JSON.parse(await page.evaluate(() => {
    const g = window.__game, M = g.mhd, hp = g.player.body.position, cx = M.station.x, cz = M.station.z;
    const put = () => { hp.set(g.world.localX(cx), hp.y, g.world.localZ(cz)); g.player.body.velocity.set(0, 0, 0); };
    put(); const parks = [];
    for (let f = 0; f < 60 * 300 && parks.length < 4; f++) {
      if (f % 120 === 0) put();
      g.frame(1 / 60); g.input.endFrame();
      for (const d of M.active) if (d.stop && d.stop.st.bay && !d.logged && g.time - 0 >= 0 && d.v.body.velocity.length() < 0.3) {
        d.logged = true; const bay = M.station.bays.find((b) => b.num === d.stop.st.bay), p = d.v.body.position;
        const R = d.line, a = R.at(d.stop.st.s, [0, 0]), err = Math.hypot(g.world.absX(p.x) - a[0], g.world.absZ(p.z) - a[1]);
        const fw = d.v.forward(new window.__dbg.THREE.Vector3()), dr = R.dir(d.stop.st.s, [0, 0]), angErr = Math.acos(Math.max(-1, Math.min(1, fw.x * dr[0] + fw.z * dr[1]))) * 57.3;
        parks.push({ line: d.vb.line.num, bay: d.stop.st.bay, ok: d.vb.line.num === bay.num, err: +err.toFixed(1), ang: +angErr.toFixed(0), sign: d.v.busLeds[0].txt });
        window.__bayBus = d;
      }
    }
    return JSON.stringify({ parks });
  }));
  console.log('stanica:', JSON.stringify(S.parks));
  if (!S.parks.length) fails.push('žiadny autobus nezaparkoval na stanici');
  for (const p of S.parks) { if (!p.ok) fails.push('zlé stojisko ' + JSON.stringify(p)); if (p.err > 6 || p.ang > 25) fails.push('nepresné parkovanie ' + JSON.stringify(p)); }
  if (S.parks.length) await shot('mhd_stanica.jpg', `(() => { const g = window.__game, d = window.__bayBus, v = d.v, c = g.camera, T = window.__dbg.THREE; const q = v.renderQuat; const off = new T.Vector3(16, 9, 14).applyQuaternion(q); c.position.copy(v.renderPos).add(off); c.lookAt(v.renderPos.x, v.renderPos.y, v.renderPos.z); c.updateMatrixWorld(); ${prep} })()`);
  // 4) mapa liniek z vrchu
  await page.evaluate(() => {
    const g = window.__game, M = g.mhd, T = window.__dbg.THREE, grp = new T.Group(); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    M.lines.forEach((L, li) => { const R = L.route, pts = []; const o = (li - 5) * 4; for (let k = 0; k < R.n; k += 2) { const x = R.P[k * 2], z = R.P[k * 2 + 1]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); pts.push(new T.Vector3(g.world.localX(x) + o, 60, g.world.localZ(z) + o)); }
      const geo = new T.BufferGeometry().setFromPoints(pts); grp.add(new T.Line(geo, new T.LineBasicMaterial({ color: L.color, linewidth: 3 }))); });
    for (const b of M.station.bays) { const m = new T.Mesh(new T.SphereGeometry(18, 8, 6), new T.MeshBasicMaterial({ color: 0x000000 })); m.position.set(g.world.localX(b.x), 61, g.world.localZ(b.z)); grp.add(m); }
    g.scene.add(grp); const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, s = Math.max(x1 - x0, z1 - z0) * 0.55;
    const cam = new T.OrthographicCamera(-s * 16 / 9, s * 16 / 9, s, -s, 1, 5000); cam.position.set(g.world.localX(cx), 2000, g.world.localZ(cz)); cam.up.set(1, 0, 0); cam.lookAt(g.world.localX(cx), 0, g.world.localZ(cz)); cam.updateMatrixWorld();
    g.world.hemi.intensity = 3; document.getElementById('hud').classList.add('hidden'); g.renderer.render(g.scene, cam);
  });
  await page.screenshot({ path: OUT + 'mhd_mapa.jpg', type: 'jpeg', quality: 85 });
  const err = errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR') && !e.includes('ReadPixels'));
  console.log('ERR', err.join('\n').slice(0, 1500));
  if (err.some((e) => e.includes('pageerror'))) fails.push('chyby stránky');
  console.log(fails.length ? 'ZLYHANIA: ' + fails.join(' | ') : 'MHD TEST OK');
  await browser.close();
  process.exit(fails.length ? 1 : 0);
})();
