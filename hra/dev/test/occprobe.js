// sonda: čo sa kreslí z ulice (kategórie, volania, trojuholníky) v 8 bodoch × 4 smeroch okolo centra
// ENV: VW/VH, HTML, OUTJSON (uloží detail), OCC=0 vypne skrývanie zakrytých (ak existuje)
const { open } = require('./run.js');
const fs = require('fs'), path = require('path');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  if (process.env.TIMECAT) await page.evaluate(() => { window.__TC = 1; });
  if (process.env.DENSE) await page.evaluate((d) => { window.__DENSE = +d; }, process.env.DENSE);
  if (process.env.CX) await page.evaluate(([x, z]) => { window.__CX = +x; window.__CZ = +z; }, [process.env.CX, process.env.CZ]);
  if (process.env.VEGSPLIT) await page.evaluate(() => { window.__VEGSPLIT = 1; });
  if (process.env.LOWRES) await page.evaluate(() => { window.__LOWRES = 1; });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start');
  await page.waitForFunction(() => window.__game && window.__game.started, null, { timeout: 200000 });
  const res = await page.evaluate(async (occEnv) => {
    window.__TIMECAT = !!window.__TC;
    const g = window.__game; g.testMode = true; g.loop = () => {};
    if (window.__LOWRES) { g.applyResolution = function () { this.renderer.setPixelRatio(1); }; g.applyResolution(); g.onResize(); }
    if (occEnv === '0' && g.occ) g.occ.enabled = false;
    const R = g.renderer;
    // kategórie podľa známych zoznamov
    const cat = new Map();
    const tag = (arr, name) => { for (const o of arr || []) if (o && o.isObject3D) o.traverse((m) => { if (!cat.has(m)) cat.set(m, name); }); };
    const C = g.city, PL = g.plots;
    tag(C.tiles, 'budovy'); tag(C.tiles.map((t) => t.userData.ao).filter(Boolean), 'budovyAO'); tag(C.treeTiles, 'stromyMesto'); tag(C.lampTiles, 'lampy'); tag(C.roadTiles, 'cesty');
    if (g.infra) tag(g.infra.tiles, 'infra');
    if (PL) { for (const k of Object.keys(PL)) { const v = PL[k]; if (Array.isArray(v) && v.length && v[0] && v[0].isObject3D) tag(v, 'plots.' + k); } if (PL.veg) tag([PL.veg.group || PL.veg.mesh].filter(Boolean), 'veg'); }
    if (g.facade && g.facade.mesh) tag([g.facade.mesh], 'fasady');
    tag((g.vehicles || []).map((v) => v.root), 'vozidla');
    tag((g.nightTiles || []).flatMap((t) => [t.pools, t.glow]).filter(Boolean), 'nocSvetla');
    const top = (o) => { let p = o; while (p.parent && p.parent !== g.scene && p.parent !== g.base.group) p = p.parent; return p; };
    const drawn = [];
    const hook = function () { drawn.push(this); };
    g.scene.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) { o.__ob = o.onBeforeRender; o.onBeforeRender = hook; } });
    const triOf = (o) => { const ge = o.geometry; if (!ge) return 0; const n = ge.index ? ge.index.count : (ge.attributes.position ? ge.attributes.position.count : 0); const c = Math.min(n, ge.drawRange.count) / 3; return Math.round(c * (o.isInstancedMesh ? o.count : 1)); };
    // body: náhodné body bez budovy do 7 m v okruhu 700 m od centra
    let s = 99; const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
    const cx0 = window.__CX || -3648, cz0 = window.__CZ || 1186, pts = [], RR = window.__DENSE ? 450 : 700;
    for (let t = 0; t < 4000 && pts.length < 8; t++) {
      const x = cx0 + (rnd() * 2 - 1) * RR, z = cz0 + (rnd() * 2 - 1) * RR;
      let ok = true, nb = 0; C.near(x, z, 60, (i) => { const d = C.dist2D(i, x, z); if (d < 6) ok = false; if (d < 60) nb++; });
      if (ok && nb >= +(window.__DENSE || 6)) pts.push([x, z]);
    }
    const views = [], sum = {}; const _sp = new window.__dbg.THREE.Sphere();
    const pb = g.player.body;
    for (const [x, z] of pts) {
      pb.position.set(g.world.localX(x), 1.2, g.world.localZ(z)); pb.velocity.set(0, 0, 0);
      for (let i = 0; i < 4; i++) { g.frame(1 / 60); g.input.endFrame(); }
      for (let k = 0; k < 4; k++) {
        g.cameraRig.yaw = k * Math.PI / 2; g.cameraRig.pitch = 0;
        for (let i = 0; i < 3; i++) { g.frame(1 / 60); g.input.endFrame(); }
        g.city.visT = 0; g.plots.visT = 0; if (g.infra) g.infra.visT = 0;
        g.frame(1 / 60); g.input.endFrame();
        drawn.length = 0; R.info.reset(); const a = performance.now(); g.render(); const js = performance.now() - a;
        const by = {};
        for (const o of drawn) { let c = cat.get(o) || ('?' + (top(o).name || top(o).type)); if (c === 'veg' && window.__VEGSPLIT) c = 'veg:' + (o.name || (o.material && (o.material.name || o.material.type)) || '') + (o.frustumCulled ? '' : '!'); const e = by[c] || (by[c] = [0, 0]); e[0]++; e[1] += triOf(o);
          const ge = o.geometry; let sp = o.isInstancedMesh ? o.boundingSphere : ge && ge.boundingSphere; if (sp && sp.radius >= 0 && o.frustumCulled !== false) { _sp.copy(sp).applyMatrix4(o.matrixWorld); const dn = _sp.center.distanceTo(g.camera.position) - _sp.radius; const band = dn > 600 ? 'far600' : dn > 400 ? 'far400' : dn > 250 ? 'far250' : 'near'; const e2 = by['@' + band] || (by['@' + band] = [0, 0]); e2[0]++; e2[1] += triOf(o); } }
        for (const c in by) { const e = sum[c] || (sum[c] = [0, 0]); e[0] += by[c][0]; e[1] += by[c][1]; }
        let tc = null;
        if (window.__TIMECAT && k === 0 && views.length < 16) {
          const gl = R.getContext(), tm = () => { let best = 1e9; for (let r = 0; r < 2; r++) { gl.finish(); const a = performance.now(); g.render(); gl.finish(); best = Math.min(best, performance.now() - a); } return best; };
          tc = { all: Math.round(tm()) };
          const groups = {}; for (const [o, c] of cat) { if (!o.isMesh && !o.isPoints) continue; const cc = c === 'budovy' ? (o.geometry.boundingSphere && Math.hypot(o.geometry.boundingSphere.center.x + g.base.group.position.x - g.camera.position.x, o.geometry.boundingSphere.center.z + g.base.group.position.z - g.camera.position.z) > 400 ? 'budovyFar' : 'budovyNear') : c; (groups[cc] || (groups[cc] = [])).push(o); }
          for (const c in groups) { const L = groups[c].filter((o) => o.visible); if (!L.length) continue; L.forEach((o) => o.visible = false); tc[c] = Math.round(tc.all - tm()); L.forEach((o) => o.visible = true); }
          const pp = g.composer; if (pp) { const sv = g.settings.post; g.settings.post = false; tc.noPost = Math.round(tc.all - tm()); g.settings.post = sv; }
        }
        views.push({ tc, x: Math.round(x), z: Math.round(z), k, calls: R.info.render.calls, tris: R.info.render.triangles, js: +js.toFixed(1), occ: g.occ ? Object.assign({}, g.occ.stat) : null, by });
      }
    }
    const n = views.length;
    for (const c in sum) sum[c] = [+(sum[c][0] / n).toFixed(1), Math.round(sum[c][1] / n)];
    const avg = (f) => +(views.reduce((a, v) => a + f(v), 0) / n).toFixed(1);
    return { pts, n, calls: avg((v) => v.calls), tris: Math.round(avg((v) => v.tris)), js: avg((v) => v.js), sum, views };
  }, process.env.OCC || '');
  const sorted = Object.entries(res.sum).sort((a, b) => b[1][1] - a[1][1]);
  const tcs = res.views.filter((v) => v.tc).map((v) => v.tc); if (tcs.length) { const keys = new Set(tcs.flatMap(Object.keys)); for (const k of keys) console.log('T', k.padEnd(16), Math.round(tcs.reduce((a, v) => a + (v[k] || 0), 0) / tcs.length)); }
  console.log('views', res.n, 'avg calls', res.calls, 'tris', res.tris, 'renderJS', res.js);
  for (const [c, [k, t]] of sorted) console.log(c.padEnd(28), String(k).padStart(7), String(t).padStart(10));
  if (process.env.OUTJSON) fs.writeFileSync(process.env.OUTJSON, JSON.stringify(res));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR') && !e.includes('willReadFrequently')).join('\n').slice(0, 800));
  await browser.close();
})();
