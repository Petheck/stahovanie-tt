const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; const out = {};
    const step = (n) => { for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } };
    out.signs = g.signs.list.length; out.signCounts = g.signs.counts; out.walkSegs = g.city.walkSegs.length / 9; out.streetMs = g.streetMs;
    // rovná ulica s chodníkom blízko spawnu
    const S = window.__dbg.PDATA.spawn; let best = null;
    for (const L of g.city.lines) {
      if (L.cls !== 5 || !(L.flags & 1) || L.pts.length !== 4) continue;
      const p = L.pts, len = Math.hypot(p[2] - p[0], p[3] - p[1]); if (len < 50) continue;
      const mx = (p[0] + p[2]) / 2, mz = (p[1] + p[3]) / 2, d = Math.hypot(mx - S[0], mz - S[1]);
      const ux = (p[2] - p[0]) / len, uz = (p[3] - p[1]) / len, nx = -uz, nz = ux;
      if (g.city.occupied(mx + nx * 8, mz + nz * 8, 1.5) || g.city.occupied(mx + nx * 3.5, mz + nz * 3.5, 1)) continue;
      if (!best || d < best.d) best = { d, mx, mz, ux, uz, nx, nz, hw: 3.5 };
    }
    out.street = best && [best.mx.toFixed(0), best.mz.toFixed(0)];
    const press = (code, on) => { if (on) g.input.keys.add(code); else g.input.keys.delete(code); };
    // 1) auto cez obrubník kolmo
    const car = g.vehicles.find((v) => v.type === 'car' && v.variant === 'sedan' && !v.traffic && !v.parked);
    g.enterVehicle(car);
    const B = best, yaw = Math.atan2(-B.nx, -B.nz); // auto ide v smere -z lokálne
    car.body.position.set(g.world.localX(B.mx - B.nx * 2.5), 0.9, g.world.localZ(B.mz - B.nz * 2.5));
    car.body.quaternion.setFromEuler(0, yaw, 0); car.body.velocity.set(0, 0, 0); car.body.angularVelocity.set(0, 0, 0); car.gear = 1;
    step(60);
    const yRoad = car.body.position.y; const trace = [];
    press('KeyW', true);
    for (let i = 0; i < 150; i++) {
      step(1);
      const ax = g.world.absX(car.body.position.x) - B.mx, az = g.world.absZ(car.body.position.z) - B.mz, off = ax * B.nx + az * B.nz;
      if (i % 6 === 0) trace.push(off.toFixed(1) + ':' + (car.body.position.y - yRoad).toFixed(3));
      if (off > B.hw + 1.4) { press('KeyW', false); press('KeyS', true); }
      if (off > B.hw + 1.4 && Math.hypot(car.body.velocity.x, car.body.velocity.z) < 0.3) break;
    }
    press('KeyW', false); press('KeyS', false); step(40);
    out.carOnWalkDy = (car.body.position.y - yRoad).toFixed(3); out.carTrace = trace.join(' ');
    out.kerbBodies = g.kerbs.count;
    g.exitVehicle(false); step(10);
    // 2) hráč pešo vystúpi na chodník
    const pl = g.player;
    car.body.position.set(g.world.localX(B.mx + B.ux * 30), 0.9, g.world.localZ(B.mz + B.uz * 30)); step(5);
    pl.body.position.set(g.world.localX(B.mx - B.nx * 1), 0.95, g.world.localZ(B.mz - B.nz * 1)); pl.body.velocity.set(0, 0, 0);
    g.cameraRig.yaw = Math.atan2(-B.nx, -B.nz); step(30);
    const f0 = pl.feetY; press('KeyW', true); let fmax = f0;
    for (let i = 0; i < 90; i++) { step(1); fmax = Math.max(fmax, pl.feetY); }
    press('KeyW', false); step(20);
    const pax = g.world.absX(pl.body.position.x) - B.mx, paz = g.world.absZ(pl.body.position.z) - B.mz;
    out.walk = { feetRoad: f0.toFixed(3), feetWalk: pl.feetY.toFixed(3), off: (pax * B.nx + paz * B.nz).toFixed(1) };
    // 3) zrazenie značky
    // cesta auta k značke bez lámp/objektov (tie majú vlastné kolízie)
    const CL = g.colliders.L, pathFree = (s) => { const dx = Math.sin(s.rot), dz = Math.cos(s.rot); for (let i = 0; i < g.colliders.n; i++) { const rx = CL[i * 7] - s.x, rz = CL[i * 7 + 1] - s.z; if (rx * rx + rz * rz > 400) continue; const t = rx * dx + rz * dz, q = Math.abs(rx * dz - rz * dx); if (t > 0.8 && t < 16 && q < 2.2) return false; } return true; };
    let sg = null, sd = 1e9; for (const s of g.signs.list) { if (s.plates[0][0] !== 'give' && s.plates[0][0] !== 'main') continue; const d = Math.hypot(s.x - S[0], s.z - S[1]); if (d < sd && !g.city.occupied(s.x - 12 * Math.sin(s.rot), s.z - 12 * Math.cos(s.rot), 1.2) && pathFree(s)) { sd = d; sg = s; } }
    g.enterVehicle(car);
    // auto 14 m pred značkou, smerom na ňu (z cesty)
    const dirx = Math.sin(sg.rot), dirz = Math.cos(sg.rot); // značka hľadí v smere +rot → auto prichádza zo smeru +rot
    const sx = sg.x + dirx * 14, sz = sg.z + dirz * 14;
    car.body.position.set(g.world.localX(sx), 0.9, g.world.localZ(sz)); car.body.quaternion.setFromEuler(0, Math.atan2(dirx, dirz), 0); car.body.velocity.set(0, 0, 0); car.body.angularVelocity.set(0, 0, 0); car.gear = 1; step(20);
    // nasmerovať presne na značku
    const lx = g.world.localX(sg.x) - car.body.position.x, lz = g.world.localZ(sg.z) - car.body.position.z; car.body.quaternion.setFromEuler(0, Math.atan2(-lx, -lz), 0); step(2);
    press('KeyW', true); let t = 0; while (!sg.st && t < 6) { step(1); t += 1 / 60; } press('KeyW', false);
    out.signHit = { type: sg.plates[0][0], st: sg.st, t: t.toFixed(2), kmh: (Math.hypot(car.body.velocity.x, car.body.velocity.z) * 3.6).toFixed(0) };
    press('KeyS', true); step(90); press('KeyS', false); step(60);
    out.signAfter = { st: sg.st, a: (sg.a || 0).toFixed(2), knocked: g.signs.knocked };
    window.__sg = sg;
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  // snímka zvalenej značky
  await page.evaluate(() => { const g = window.__game, s = window.__sg; g.exitVehicle(false); const c = g.camera; c.position.set(g.world.localX(s.x + 5), 2.4, g.world.localZ(s.z + 5)); c.lookAt(g.world.localX(s.x), 0.3, g.world.localZ(s.z)); g.world.hemi.intensity = 3; g.vm2 && (g.vm2.root.visible = false); document.getElementById('hud').classList.add('hidden'); g.render(); });
  await page.screenshot({ path: OUT + 'sign_down.jpg', type: 'jpeg', quality: 85 });
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR')).join('\n').slice(0, 1500));
  await browser.close();
})();
