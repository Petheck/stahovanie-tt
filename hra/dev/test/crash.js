// nárazy: lampa padne, kôš odletí, prasklina na budove, preliačiny oboch áut
const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open({ dpr: 1, w: +process.env.VW || 800, h: +process.env.VH || 450 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  const shot = async (name, cam) => {
    await page.evaluate((cam) => {
      const g = window.__game, c = g.camera; const [px, py, pz, tx, ty, tz] = cam; c.position.set(g.world.localX(px), py, g.world.localZ(pz)); c.lookAt(g.world.localX(tx), ty, g.world.localZ(tz)); c.updateMatrixWorld();
      g.world.update(c.position, c.position, 0.016); g.focusPos.copy(c.position);
      g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.infra.visT = 0; g.infra.update(0); if (g.cityGrass) g.cityGrass.update(); g.plots.veg.update(); g.lifeT = 0; g.lifeTick(0.3);
      if (window.__DAY) { g.world.hemi.intensity = 3.0; g.world.hemi.color.set(0xffffff); g.world.hemi.groundColor.set(0x888888); }
      if (g.vm2) g.vm2.root.visible = false; document.getElementById('hud').classList.add('hidden'); g.render();
    }, cam);
    await page.screenshot({ path: OUT + name + '.jpg', type: 'jpeg', quality: 88 });
  };
  // 1) lampa
  const r1 = await page.evaluate(() => {
    const g = window.__game, C = g.colliders, L = C.L; g.testMode = true; window.__step = (n) => { for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } };
    const S = window.__dbg.PDATA.spawn; let best = -1, bd = 1e18;
    for (let i = 0; i < C.n; i++) { if (C.src[i * 3] !== 2) continue; const lx = L[i * 7], lz = L[i * 7 + 1]; const d = (lx - S[0]) ** 2 + (lz - S[1]) ** 2; if (d < bd && !g.city.occupied(lx - 14, lz, 2.5) && !g.city.occupied(lx - 7, lz, 2.5) && !g.city.occupied(lx + 6, lz, 2.5)) { bd = d; best = i; } }
    const lx = L[best * 7], lz = L[best * 7 + 1];
    const car = g.vehicles.find((v) => v.type === 'car' && v.variant === 'sedan' && !v.traffic && !v.parked); window.__car = car;
    g.enterVehicle(car);
    car.body.position.set(g.world.localX(lx - 18), 0.9, g.world.localZ(lz)); car.body.quaternion.setFromEuler(0, -Math.PI / 2, 0); car.body.velocity.set(0, 0, 0); car.body.angularVelocity.set(0, 0, 0); window.__step(30);
    car.body.velocity.set(14, 0, 0); // ~50 km/h na lampu
    const out = { lamp: [lx.toFixed(1), lz.toFixed(1)] };
    for (let t = 0; t < 90; t++) { window.__step(1); if (C.dead[best] && !out.tBreak) { out.tBreak = t; out.vAfter = (car.body.velocity.length() * 3.6).toFixed(0); } }
    out.dead = C.dead[best]; out.fallen = g.crash.fallen.length; out.fallenA = g.crash.fallen.length ? g.crash.fallen[0].a.toFixed(2) : null; out.dents = car.dents || 0; out.scratches = (car.scratches || []).length;
    out.carX = (g.world.absX(car.body.position.x) - lx).toFixed(1); out.kmh = (car.body.velocity.length() * 3.6).toFixed(0);
    window.__lamp = [lx, lz];
    return out;
  });
  console.log('lamp', JSON.stringify(r1));
  await page.evaluate(() => { window.__car.body.velocity.set(0, 0, 0); window.__step(120); });
  { const [lx, lz] = await page.evaluate(() => window.__lamp); await shot('crash_lamp', [lx - 6, 3.2, lz + 9, lx + 2, 0.8, lz]); }
  // detail auta
  const cp = await page.evaluate(() => { const g = window.__game, b = window.__car.body; return [g.world.absX(b.position.x), b.position.y, g.world.absZ(b.position.z)]; });
  await shot('crash_car', [cp[0] + 4.2, 1.9, cp[2] + 2.2, cp[0], 0.5, cp[2]]);
  // 2) kôš / lavička
  const r2 = await page.evaluate(() => {
    const g = window.__game, C = g.colliders, L = C.L, car = window.__car, S = window.__dbg.PDATA.spawn; let best = -1, bd = 1e18;
    for (let i = 0; i < C.n; i++) { if (C.src[i * 3] !== 1) continue; const k = C.kinds[C.src[i * 3 + 1]]; if (k !== 'bin' && k !== 'bench') continue; const x = L[i * 7], z = L[i * 7 + 1]; const d = (x - S[0]) ** 2 + (z - S[1]) ** 2; if (d < bd && !g.city.occupied(x - 14, z, 2.5) && !g.city.occupied(x - 7, z, 2.5)) { bd = d; best = i; } }
    if (best < 0) return { none: true };
    const x = L[best * 7], z = L[best * 7 + 1];
    car.body.position.set(g.world.localX(x - 16), 0.9, g.world.localZ(z)); car.body.quaternion.setFromEuler(0, -Math.PI / 2, 0); car.body.velocity.set(0, 0, 0); car.body.angularVelocity.set(0, 0, 0); window.__step(30);
    car.body.velocity.set(10, 0, 0);
    for (let t = 0; t < 120; t++) window.__step(1);
    const d = g.crash.debris[0] || null;
    return { kind: C.kinds[C.src[best * 3 + 1]], dead: C.dead[best], debris: g.crash.debris.length, rest: (g.crash.rest || []).length, flew: d ? Math.hypot(g.world.absX(d.b.position.x) - x, g.world.absZ(d.b.position.z) - z).toFixed(1) : null, kmh: (car.body.velocity.length() * 3.6).toFixed(0), at: [x, z] };
  });
  console.log('prop', JSON.stringify(r2));
  // 3) budova
  const r3 = await page.evaluate(() => {
    const g = window.__game, car = window.__car, city = g.city, S = window.__dbg.PDATA.spawn;
    // stena budovy: lúč z voľného miesta pri lampe v 16 smeroch
    const THREE = window.__dbg.THREE; const lp = window.__lamp; let pick = null, dir = null;
    for (let k = 0; k < 16 && !pick; k++) {
      const a = k / 16 * Math.PI * 2, ux = Math.cos(a), uz = Math.sin(a), o = [lp[0] - 12, lp[1]];
      const A = new THREE.Vector3(g.world.localX(o[0]), 1.0, g.world.localZ(o[1])), B = A.clone().add(new THREE.Vector3(ux * 70, 0, uz * 70));
      const h = city.ray(A, B); if (!h) continue; const d = (h.t !== undefined ? h.t : h.dist / 70) * 70;
      if (d < 24 || d > 68) continue; let free = true; for (let s2 = 2; s2 < d - 1.5; s2 += 1) if (city.occupied(o[0] + ux * s2, o[1] + uz * s2, 1.3)) { free = false; break; }
      if (free) { const S2 = g.plots.secs, ex = o[0] + ux * d, ez = o[1] + uz * d; const cr = (ax, az, bx, bz, cx, cz, dx, dz) => { const d1 = (bx - ax) * (cz - az) - (bz - az) * (cx - ax), d2 = (bx - ax) * (dz - az) - (bz - az) * (dx - ax), d3 = (dx - cx) * (az - cz) - (dz - cz) * (ax - cx), d4 = (dx - cx) * (bz - cz) - (dz - cz) * (bx - cx); return d1 * d2 < 0 && d3 * d4 < 0; };
        for (let q = 0; q < S2.x1.length && free; q++) { if (Math.abs(S2.x1[q] - o[0]) > 90 || Math.abs(S2.z1[q] - o[1]) > 90) continue; for (const sg of [-1.1, 0, 1.1]) if (cr(o[0] - uz * sg, o[1] + ux * sg, ex - uz * sg, ez + ux * sg, S2.x1[q], S2.z1[q], S2.x2[q], S2.z2[q])) { free = false; break; } } }
      if (free) { pick = [o[0] + ux * d, o[1] + uz * d]; dir = [ux, uz]; }
    }
    if (!pick) return { none: true };
    const dents0 = car.dents || 0, cr0 = g.crash.cracks.length, hp0 = car.health;
    car.body.position.set(g.world.localX(pick[0] - dir[0] * 20), 0.9, g.world.localZ(pick[1] - dir[1] * 20)); car.body.quaternion.setFromEuler(0, Math.atan2(-dir[0], -dir[1]), 0); car.body.velocity.set(0, 0, 0); car.body.angularVelocity.set(0, 0, 0); window.__step(30);
    car.body.velocity.set(dir[0] * 19, 0, dir[1] * 19); // ~70 km/h
    for (let t = 0; t < 120; t++) window.__step(1);
    window.__wall = [pick[0] - dir[0] * 0.5, pick[1] - dir[1] * 0.5, dir[0], dir[1]];
    return { last: car.lastHit, wall: pick.map((v) => v.toFixed(1)), cracks: g.crash.cracks.length - cr0, dents: (car.dents || 0) - dents0, hpLost: (hp0 - car.health).toFixed(0), destroyed: car.destroyed };
  });
  console.log('building', JSON.stringify(r3));
  if (r3.wall) { const w = await page.evaluate(() => window.__wall); await shot('crash_wall', [w[0] - w[2] * 8 - w[3] * 4, 2.4, w[1] - w[3] * 8 + w[2] * 4, w[0], 1.2, w[1]]); }
  // 4) auto do auta
  const r4 = await page.evaluate(() => {
    const g = window.__game, car = window.__car, other = g.vehicles.find((v) => v.type === 'car' && v.variant === 'sedan' && v !== car && !v.destroyed && v.traffic);
    if (!other) return { none: true };
    const w = window.__lamp, x = w[0] + 2, z = w[1];
    other.traffic = null; other.body.position.set(g.world.localX(x), 0.9, g.world.localZ(z)); other.body.quaternion.setFromEuler(0, 0, 0); other.body.velocity.set(0, 0, 0); other.body.angularVelocity.set(0, 0, 0); other.parked = true;
    car.body.position.set(g.world.localX(x - 20), 0.9, g.world.localZ(z)); car.body.quaternion.setFromEuler(0, -Math.PI / 2, 0); car.body.velocity.set(0, 0, 0); car.body.angularVelocity.set(0, 0, 0); window.__step(20);
    const d0 = car.dents || 0, o0 = other.dents || 0; car.body.velocity.set(17, 0, 0);
    for (let t = 0; t < 90; t++) window.__step(1);
    window.__oth = other;
    return { myDents: (car.dents || 0) - d0, otherDents: (other.dents || 0) - o0, otherKmh: (other.body.velocity.length() * 3.6).toFixed(0) };
  });
  console.log('car2car', JSON.stringify(r4));
  const op = await page.evaluate(() => { const g = window.__game, b = window.__oth ? window.__oth.body : window.__car.body; return [g.world.absX(b.position.x), b.position.y, g.world.absZ(b.position.z)]; });
  await shot('crash_car2', [op[0] - 4.5, 1.8, op[2] + 3.0, op[0], 0.5, op[2]]);
  // denné detaily: zadok zasiahnutého auta a predok auta hráča (autá od seba odsunuté)
  const dd = await page.evaluate(() => { const g = window.__game, a = window.__car.body, b = window.__oth.body; window.__DAY = true; a.position.z += 7; a.velocity.set(0, 0, 0); b.velocity.set(0, 0, 0); window.__step(2);
    const P = (x) => [g.world.absX(x.position.x), x.position.y, g.world.absZ(x.position.z)]; return [P(a), P(b), window.__car.dents, window.__oth.dents, (window.__car.scratches || []).length]; });
  console.log('detail', JSON.stringify(dd.slice(2)));
  const [pa, pb] = dd;
  await shot('crash_day_other', [pb[0] - 4.2, 1.6, pb[2] - 2.6, pb[0] - 1.0, 0.6, pb[2]]);
  await shot('crash_day_mine', [pa[0] + 4.6, 1.6, pa[2] + 2.4, pa[0] + 1.0, 0.6, pa[2]]);
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR') && !e.includes('404')).join('\n').slice(0, 1500));
  await browser.close();
})();
