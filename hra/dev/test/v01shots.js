// zábery z rovnakých miest oblasti V01 (pred/po úprave) – ENV: LABEL, ONLY (zoznam mien oddelených čiarkou), HTML
// ulice: bod v strede najdlhšieho úseku vnútri oblasti, na okraji vozovky, pohľad pozdĺž ulice
const { open } = require('./run.js');
const path = require('path'), fs = require('fs');
const STREETS = ['Staničná', 'Mojmírova', 'Kláštorská', 'Jánošíkova', 'Žilinská cesta', 'A. Hlinku', 'Sasinkova', 'Dubová', 'Topoľová', 'Vodárenská', 'Sadová', 'Detvianska', 'Orviský kút', 'Agátová', 'Lipová'];
const SPOTS = [ // meno, x, z, cieľ x, z
  ['start', null], ['autobusy', -3360, -170, -3400, -205], ['stanica', -3470, -215, -3500, -255], ['kocka', -3360, 420, -3339, 380],
  ['billa', -3240, 440, -3220, 472], ['lidl', -3470, 420, -3496, 439], ['kostol', -2600, 330, -2575, 358], ['cintorin', -2185, 735, -2166, 767],
  ['skola', -3060, -40, -3085, 0],
];
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  const L = process.env.LABEL || 'run', OUT = path.join(__dirname, '../out'), ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start');
  await page.waitForFunction(() => window.__game && window.__game.started, null, { timeout: 200000 });
  await page.evaluate(() => { const g = window.__game; g.loop = () => {}; g.testMode = true; });
  const SF = path.join(OUT, 'v01_spots.json');
  const spots = fs.existsSync(SF) ? JSON.parse(fs.readFileSync(SF, 'utf8')) : await page.evaluate((names) => {
    const { inDistrict, ROAD_CLS } = window.__dbg, C = window.__game.city, out = [];
    if (!inDistrict) return [];
    for (const nm of names) {
      let best = null;
      for (const L of C.lines) { if (L.name !== nm || !ROAD_CLS[L.cls] || L.cls > 7) continue; const p = L.pts;
        for (let k = 0; k + 3 < p.length; k += 2) { const len = Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]), mx = (p[k] + p[k + 2]) / 2, mz = (p[k + 1] + p[k + 3]) / 2;
          if (len > 25 && inDistrict(mx, mz) && mx < -825 && (!best || len > best.len)) best = { len, x0: p[k], z0: p[k + 1], x1: p[k + 2], z1: p[k + 3], w: ROAD_CLS[L.cls].w }; } }
      if (!best) continue;
      const dx = (best.x1 - best.x0) / best.len, dz = (best.z1 - best.z0) / best.len, off = best.w / 2 + 1.2, t = Math.min(best.len * 0.25, 30);
      const x = best.x0 + dx * t - dz * off, z = best.z0 + dz * t + dx * off;
      out.push([nm.replace(/[^a-zA-Z]/g, '').toLowerCase(), x, z, x + dx * 40, z + dz * 40]);
    }
    return out;
  }, STREETS);
  if (!fs.existsSync(SF) && spots.length) fs.writeFileSync(SF, JSON.stringify(spots));
  const junc = process.env.JUNC ? await page.evaluate((n) => { const g = window.__game; if (!g.v01) return []; const P = g.v01.poles, out = []; for (let i = 0; i < P.length && out.length < n; i += Math.max(1, Math.floor(P.length / n))) { const p = P[i], dx = p[0] - p[3], dz = p[2] - p[4], l = Math.hypot(dx, dz) || 1; out.push(['kriz' + out.length + '_' + p[5].replace(/[^a-zA-Z]/g, ''), p[0] - dx / l * 4.5, p[2] - dz / l * 4.5, p[0], p[2]]); } return out; }, +process.env.JUNC) : [];
  if (process.env.JUNC) console.log('v01', await page.evaluate(() => { const v = window.__game.v01; return v ? JSON.stringify({ j: v.junctions, p: v.plates, n: v.names, d: v.drives, b: v.bins, m: v.mails, hm: v.homeMeshes, atm: v.atms }) : 'none'; }));
  const sheds = process.env.SHED ? await page.evaluate((want) => {
    const C = window.__game.city, out = [], kinds = want.split(',');
    for (const [i, gk] of C.garOf) {
      const kd = gk >= 0 ? 'gar' : gk <= -1000 ? 'dielna' : 'kolna'; if (!kinds.includes(kd) || out.some((o) => o[0].startsWith(kd)) || !(C.bx[i] < -825 && window.__dbg.inDistrict(C.bx[i], C.bz[i]))) continue;
      const k = gk >= 0 ? gk : (-gk - 1) % 1000, R = C.rings(i)[0], m = R.length / 2, k2 = (k + 1) % m;
      const x1 = R[k * 2], z1 = R[k * 2 + 1], x2 = R[k2 * 2], z2 = R[k2 * 2 + 1], l = Math.hypot(x2 - x1, z2 - z1), mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      let nx = (z2 - z1) / l, nz = -(x2 - x1) / l; if (C.dist2D(i, mx + nx * 0.5, mz + nz * 0.5) < 0.2 || window.__dbg.inDistrict && false) { nx = -nx; nz = -nz; }
      if (Math.hypot(C.bx[i] - mx - nx, C.bz[i] - mz - nz) < Math.hypot(C.bx[i] - mx, C.bz[i] - mz)) { nx = -nx; nz = -nz; }
      const cx = mx + nx * 5, cz = mz + nz * 5; let blocked = false; C.near(cx, cz, 4, (j) => { if (C.dist2D(j, cx, cz) < 0.6) blocked = true; }); if (blocked) continue;
      out.push([kd + i, cx, cz, mx, mz]);
    }
    return out;
  }, process.env.SHED) : [];
  const gates = process.env.GATE ? await page.evaluate((n) => {
    const g = window.__game, out = [], IN = (x, z) => x < -825 && window.__dbg.inDistrict(x, z);
    for (const q of g.plots.gates) { if (q.leaves !== 1) continue; const mx = q.x + q.ux * q.w / 2, mz = q.z + q.uz * q.w / 2; if (!IN(mx, mz)) continue;
      if (out.length >= n) break; if (out.some((o) => Math.hypot(o[3] - mx, o[4] - mz) < 300)) continue;
      out.push(['brana' + out.length, mx - q.nx * 6 - q.ux * 2, mz - q.nz * 6 - q.uz * 2, mx - q.ux * 1.5, mz - q.uz * 1.5]); }
    return out;
  }, +process.env.GATE) : [];
  const all = SPOTS.concat(spots).concat(process.env.EXTRA ? JSON.parse(process.env.EXTRA) : []).concat(junc).concat(sheds).concat(gates).filter((s) => !ONLY || ONLY.includes(s[0]) || s[0].startsWith('kriz') || /^(gar|kolna|dielna|brana)\d/.test(s[0]));
  for (const s of all) {
    await page.evaluate(async (s) => {
      const g = window.__game;
      if (s[1] != null) { const pl = g.player; pl.body.position.set(g.world.localX(s[1]), 1.2, g.world.localZ(s[2])); pl.body.velocity.set(0, 0, 0); g.cameraRig.yaw = Math.atan2(-(s[3] - s[1]), -(s[4] - s[2])); g.cameraRig.pitch = -0.05; }
      for (let i = 0; i < 90; i++) { g.frame(1 / 60); g.input.endFrame(); if (i % 10 === 9) await new Promise((r) => setTimeout(r, 0)); }
      for (let i = 0; i < 3; i++) { g.frame(1 / 60); g.input.endFrame(); g.render(); await new Promise((r) => setTimeout(r, 0)); }
    }, s);
    await page.screenshot({ path: path.join(OUT, 'v01_' + L + '_' + s[0] + '.png') });
  }
  fs.writeFileSync(path.join(OUT, 'v01_last_spots.json'), JSON.stringify(all));
  console.log('ok', L, all.map((s) => s[0] + (s[1] != null ? '@' + Math.round(s[1]) + ',' + Math.round(s[2]) : '')).join(' '));
  console.log('ERR', errors.filter((e) => !/GPU stall|KHR|willReadFrequently|readback/.test(e)).slice(0, 5).join('\n'));
  await browser.close();
})();
