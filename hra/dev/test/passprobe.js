// rozpis jednej snímky po prechodoch: tiene (mesiac / reflektory), odrazy v mlákach, hlavný prechod, post-processing
const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.evaluate(() => { const g = window.__game; g.loop = () => {}; g.settings.autoQ = false; });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start');
  await page.waitForFunction(() => window.__game.started, null, { timeout: 60000 });
  const r = await page.evaluate(async () => {
    const g = window.__game, R = g.renderer, info = R.info; info.autoReset = false;
    for (let i = 0; i < 60; i++) { g.frame(1 / 60); g.input.endFrame(); }
    const log = [];
    const sm = R.shadowMap, smr = sm.render;
    sm.render = function (lights, scene, camera) { const c0 = info.render.calls, t0 = info.render.triangles, a = performance.now(); const r = smr.call(this, lights, scene, camera); log.push({ k: 'shadow', lights: lights.map((l) => (l.isDirectionalLight ? 'D' : l.isSpotLight ? 'S' : 'P') + (l.shadow && (l.shadow.autoUpdate || l.shadow.needsUpdate) ? '*' : '') + (l.intensity ? '' : '0')).join(''), calls: info.render.calls - c0, tris: info.render.triangles - t0, ms: +(performance.now() - a).toFixed(1) }); return r; };
    const rr = R.render;
    R.render = function (scene, camera) { const c0 = info.render.calls, t0 = info.render.triangles, a = performance.now(), n0 = log.length; const r = rr.call(this, scene, camera); const sh = log.slice(n0).filter((x) => x.k === 'shadow').reduce((s, x) => [s[0] + x.calls, s[1] + x.tris], [0, 0]); log.push({ k: camera === g.camera ? 'main' : camera.isOrthographicCamera ? 'post' : 'other:' + (camera.layers.mask === (1 << 28) ? 'refl' : camera.layers.mask), calls: info.render.calls - c0 - sh[0], tris: info.render.triangles - t0 - sh[1], ms: +(performance.now() - a).toFixed(1) }); return r; };
    const out = [];
    for (let f = 0; f < 4; f++) {
      log.length = 0; info.reset(); g.frame(1 / 60); g.input.endFrame(); const a = performance.now(); g.render(); const ms = performance.now() - a;
      const agg = {}; for (const x of log) { const k = x.k === 'shadow' ? 'shadow[' + x.lights + ']' : x.k; agg[k] = agg[k] || { n: 0, calls: 0, tris: 0, ms: 0 }; agg[k].n++; agg[k].calls += x.calls; agg[k].tris += x.tris; agg[k].ms += x.ms; }
      out.push({ total: info.render.calls, tris: info.render.triangles, ms: +ms.toFixed(1), agg });
    }
    // čo je vo vrstve odrazov a koľko objektov vrhá tieň
    let l28 = 0, cast = 0, vis = 0; g.scene.traverse((o) => { if (!o.visible) return; if (o.isMesh || o.isInstancedMesh) { vis++; if (o.layers.isEnabled(28)) l28++; if (o.castShadow) cast++; } });
    return { out, l28, cast, vis, profile: g.settings.profile, shadows: g.settings.shadows, lamps: g.lampLights.length, spots: g.lampLights.filter((l) => l.isSpotLight).length };
  });
  console.log(JSON.stringify({ profile: r.profile, shadows: r.shadows, lamps: r.lamps, spots: r.spots, l28: r.l28, cast: r.cast, vis: r.vis }));
  for (const f of r.out) { console.log('FRAME', f.total, Math.round(f.tris / 1000) + 'k', f.ms + 'ms'); for (const [k, v] of Object.entries(f.agg)) console.log('   ', k.padEnd(28), 'n' + v.n, 'calls', v.calls, 'tris', Math.round(v.tris / 1000) + 'k', v.ms.toFixed(1) + 'ms'); }
  await browser.close();
})();
