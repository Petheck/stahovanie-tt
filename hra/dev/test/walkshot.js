const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open({ dpr: 1, w: +process.env.VW || 800, h: +process.env.VH || 450 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  await page.evaluate(([m, h]) => { window.__MODE = m; window.__HIDE = h; }, [process.env.MODE || '', process.env.HIDE || '']);
  const info = await page.evaluate(() => {
    const g = window.__game, city = g.city, S = window.__dbg.PDATA.spawn; g.testMode = true;
    let best = null, bd = 1e18, nAuto = 0, nWalk = 0;
    city.lines.forEach((L, li) => { if (L.flags & 1) nWalk++; if (!L.autoWalk) return; nAuto++; if (!L.trim || (L.flags & 4) || L.cls > 5) return; const p = L.pts; let len = 0, mx = 0; for (let q = 0; q < p.length - 2; q += 2) { const l = Math.hypot(p[q + 2] - p[q], p[q + 3] - p[q + 1]); if (l > mx) mx = l; len += l; } const d = Math.hypot(p[0] - S[0], p[1] - S[1]); if (d < 1500 && mx > 40 && -mx < bd) { bd = -mx; best = li; } });
    if (window.__MODE === 'fw') { // ulica s chodníkom + súbežná cestička 0–3 m od okraja
      const RC = window.__dbg.ROAD_CLS; best = null; bd = 1e18;
      for (const F of city.lines) { if (F.cls !== 9) continue; const q = F.pts; for (let j = 0; j < q.length - 2; j += 2) { const mx = (q[j] + q[j + 2]) / 2, mz = (q[j + 1] + q[j + 3]) / 2, ll = Math.hypot(q[j + 2] - q[j], q[j + 3] - q[j + 1]); if (ll < 30) continue; const dS = Math.hypot(mx - S[0], mz - S[1]); if (dS > 1200 || dS > bd) continue; const r = city.nearestRoad(mx, mz, 6, 2, 15); if (!r) continue; const R = city.lines[r.li]; if (!(R.flags & 1) || (R.flags & 2)) continue; const gap = r.d - RC[R.cls].w / 2 - 1.25; if (gap > -1 && gap < 1.2) { bd = dS; best = r.li; window.__fp = [mx, mz]; } } }
    }
    const L = city.lines[best], p = L.pts; let k = 0, mx = 0; for (let q = 0; q < p.length - 2; q += 2) { const l = Math.hypot(p[q + 2] - p[q], p[q + 3] - p[q + 1]); const fp = window.__fp; const sc = fp ? -Math.hypot((p[q] + p[q + 2]) / 2 - fp[0], (p[q + 1] + p[q + 3]) / 2 - fp[1]) : l; if (sc > mx || k === 0 && q === 0) { mx = sc; k = q; } } const x10 = p[k], z10 = p[k + 1], x2 = p[k + 2], z2 = p[k + 3], l = Math.hypot(x2 - x10, z2 - z10), ux = (x2 - x10) / l, uz = (z2 - z10) / l, x1 = window.__fp ? x10 + ux * Math.max(0, ((window.__fp[0] - x10) * ux + (window.__fp[1] - z10) * uz) - 8) : x10 + ux * l * 0.3, z1 = window.__fp ? z10 + uz * Math.max(0, ((window.__fp[0] - x10) * ux + (window.__fp[1] - z10) * uz) - 8) : z10 + uz * l * 0.3;
    return { flags: L.flags, nAuto, nWalk, li: best, cls: L.cls, name: L.name, x: x1, z: z1, ux, uz, hw: window.__dbg.ROAD_CLS[L.cls].w / 2 };
  });
  console.log(JSON.stringify(info));
  const { x, z, ux, uz, hw } = info;
  const cams = [
    ['walk_side', x - ux * 6 - uz * (hw + 1.2), 1.7, z - uz * 6 + ux * (hw + 1.2), x + ux * 14 - uz * (hw - 1), 0.2, z + uz * 14 + ux * (hw - 1)],
    ['walk_high', x - ux * 14 + uz * 6, 9, z - uz * 14 - ux * 6, x + ux * 10, 0, z + uz * 10],
  ];
  for (const day of [true]) for (const [n, px, py, pz, tx, ty, tz] of cams) {
    await page.evaluate(([px, py, pz, tx, ty, tz, day]) => {
      const g = window.__game, c = g.camera; c.position.set(g.world.localX(px), py, g.world.localZ(pz)); c.lookAt(g.world.localX(tx), ty, g.world.localZ(tz)); c.updateMatrixWorld();
      for (let i = 0; i < 3; i++) { g.world.update(c.position, c.position, 0.016); g.focusPos.copy(c.position); g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.infra.visT = 0; g.infra.update(0); if (g.cityGrass) g.cityGrass.update(); g.plots.veg.update(); g.lifeT = 0; g.lifeTick(0.3); }
      if (day) { g.world.hemi.intensity = 3.0; g.world.hemi.color.set(0xffffff); g.world.hemi.groundColor.set(0x888888); }
      if (window.__HIDE === 'grass' && g.cityGrass) { g.cityGrass.mesh.visible = g.cityGrass.pmesh.visible = g.cityGrass.fmesh.visible = false; }
      if (window.__HIDE === 'ground') g.world.ground.visible = false;
      if (window.__HIDE === 'terr' && g.terrain) for (const t of g.terrain.tiles) t.visible = false;
      if (window.__HIDE === 'green') g.base.group.traverse((o) => { if (o.material === g.city.mats.green) o.visible = false; });
      if (g.vm2) g.vm2.root.visible = false; document.getElementById('hud').classList.add('hidden'); g.render();
    }, [px, py, pz, tx, ty, tz, day]);
    await page.screenshot({ path: OUT + n + (process.env.MODE || '') + (process.env.HIDE || '') + (day ? '_day' : '') + '.jpg', type: 'jpeg', quality: 88 });
  }
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR') && !e.includes('404')).join('\n').slice(0, 800));
  await browser.close();
})();
