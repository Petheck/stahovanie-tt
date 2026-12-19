// výpis obsahu hrateľnej oblasti V01 (mimo letiska): budovy, ulice, podniky, mobiliár
const { open } = require('./run.js');
const fs = require('fs');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start');
  await page.waitForFunction(() => window.__game && window.__game.started, null, { timeout: 200000 });
  const r = await page.evaluate(() => {
    const { inDistrict, INF, facStyle, PDATA } = window.__dbg; const g = window.__game, C = g.city, IN = (x, z) => inDistrict(x, z) && x < -825;
    const bcls = {}, bh = [], blds = [];
    for (let i = 0; i < C.bx.length; i++) if (IN(C.bx[i], C.bz[i])) { bcls[C.cls[i]] = (bcls[C.cls[i]] || 0) + 1; blds.push([i, Math.round(C.bx[i]), Math.round(C.bz[i]), C.cls[i], +C.bh[i].toFixed(1), Math.round(C.bw[i]), Math.round(C.bd[i]), facStyle(C, i).type]); }
    const streets = {};
    for (const L of C.lines) { let n = 0, len = 0; const p = L.pts; for (let k = 0; k + 3 < p.length; k += 2) if (IN(p[k], p[k + 1])) { n++; len += Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]); } if (n) { const key = (L.name || '-') + '|' + L.cls; streets[key] = (streets[key] || 0) + Math.round(len); } }
    const inv = {}; for (const k in INF) inv[INF[k]] = k;
    const ip = PDATA.ip, infra = {}, infraNamed = [];
    for (let i = 0; i < ip.length; i += 4) { const x = ip[i + 1] / 2, z = ip[i + 2] / 2; if (!IN(x, z)) continue; const t = inv[ip[i]] || ip[i]; infra[t] = (infra[t] || 0) + 1; const nm = PDATA.inames[ip[i + 3]]; if (nm) infraNamed.push([t, nm, Math.round(x), Math.round(z)]); }
    const pl = PDATA.pl, pois = [];
    for (let i = 0; i < pl.length; i += 4) { const x = pl[i] / 2, z = pl[i + 1] / 2; if (IN(x, z)) pois.push([pl[i + 2], PDATA.inames[pl[i + 3]], Math.round(x), Math.round(z)]); }
    let trees = 0; const t = C.treePts || null;
    const poiNamed = Object.entries(PDATA.poi || {}).filter(([k, v]) => IN(v[0], v[1])).map(([k, v]) => [k, Math.round(v[0]), Math.round(v[1])]);
    return { nB: blds.length, bcls, streets, infra, infraNamed, pois, poiNamed, blds };
  });
  fs.writeFileSync(process.env.OUT || '/tmp/claude-0/s/840979016993/scratchpad/area.json', JSON.stringify(r));
  console.log(JSON.stringify({ nB: r.nB, bcls: r.bcls, infra: r.infra, nPois: r.pois.length }), 'ERR', errors.join('|').slice(0, 300));
  await browser.close();
})();
