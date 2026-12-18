// rozpis tieňových prechodov po svetlách (mesiac, lampy, reflektory) + najdrahšie objekty, diely fasád, Námestie SNP
// ENV: POS „x,z,yaw“ (voliteľne – inak miesto štartu)
const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.evaluate(() => { const g = window.__game; g.loop = () => {}; g.settings.autoQ = false; });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start');
  await page.waitForFunction(() => window.__game.started, null, { timeout: 60000 });
  const r = await page.evaluate(async (POS) => {
    const g = window.__game, R = g.renderer, info = R.info; info.autoReset = false;
    if (POS) { const [x, z, yaw] = POS.split(',').map(Number); g.player.body.position.x = g.world.relX ? g.world.relX(x) : x; g.player.body.position.z = g.world.relZ ? g.world.relZ(z) : z; if (g.cameraRig) g.cameraRig.yaw = yaw; }
    for (let i = 0; i < 60; i++) { g.frame(1 / 60); g.input.endFrame(); }
    const lights = []; g.scene.traverse((o) => { if (o.isLight && o.shadow && o.castShadow) lights.push(o); });
    const camName = new Map(); for (const l of lights) camName.set(l.shadow.camera, (l.isDirectionalLight ? 'MESIAC' : l.name || (l === g.headL ? 'headL' : 'spot')) + (l.intensity ? '' : '(0)') + ' map' + l.shadow.mapSize.x);
    const agg = new Map(), objs = new Map(), cat = new Map();
    const own = new Map();
    for (const v of g.vehicles) if (v.root) v.root.traverse((o) => own.set(o, 'auto:' + (v.spec ? 'fleet' : v.variant || v.type)));
    for (const c of g.characters) if (c.model && c.model.root) c.model.root.traverse((o) => own.set(o, 'postava'));
    const tag = (arr, n) => { for (const o of arr || []) if (o) o.traverse((x) => own.set(x, n)); };
    tag(g.city.tiles, 'mesto-budovy'); tag(g.city.treeTiles, 'mesto-stromy'); tag(g.city.lampTiles, 'mesto-lampy'); tag(g.city.roadTiles, 'mesto-cesty');
    if (g.infra) tag(g.infra.tiles, 'infra'); if (g.terrain) tag(g.terrain.tiles, 'teren');
    if (g.plots) { for (const k of Object.keys(g.plots)) { const v = g.plots[k]; if (Array.isArray(v) && v.length && v[0] && v[0].isObject3D) tag(v, 'plots.' + k); } if (g.plots.veg) tag(g.plots.veg.tiles, 'veg'); }
    if (g.facade) tag([g.facade.mesh], 'fasady');
    g.scene.traverse((o) => { if (o.name === 'Námestie SNP') tag([o], 'namestie'); if (/^Prior/.test(o.name)) tag([o], 'prior'); });
    const passOf = (camera) => camera === g.camera ? 'main' : camName.get(camera) ? camName.get(camera).split(' ')[0] : camera.isPerspectiveCamera ? 'refl' : null;
    const rbd = R.renderBufferDirect;
    R.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
      const pn = passOf(camera); if (pn) { const idx = geometry.index, cnt = group ? group.count : idx ? idx.count : geometry.attributes.position.count; const tris = cnt / 3 * (object.isInstancedMesh ? object.count : 1); let o = object, c = own.get(o); while (!c && o.parent) { o = o.parent; c = own.get(o); } let top = object; while (top.parent && top.parent !== g.scene && top.parent !== g.base.group) top = top.parent; const sig = c || ('iné:' + (top.name || top.type) + '#' + (top.parent === g.scene ? 's' : 'b') + (top.parent ? top.parent.children.indexOf(top) : -1) + '/' + object.type + (object.isInstancedMesh ? '(' + object.count + ')' : '') + '/' + (geometry.type || '') + '/' + material.type); const k = pn + ' | ' + sig; const a = cat.get(k) || { calls: 0, tris: 0 }; a.calls++; a.tris += tris; cat.set(k, a); }
      const n = camName.get(camera); if (n) {
        const idx = geometry.index, cnt = group ? group.count : idx ? idx.count : geometry.attributes.position.count;
        const inst = object.isInstancedMesh ? object.count : 1, tris = (Math.min(cnt, Infinity) / 3) * inst;
        const a = agg.get(n) || { calls: 0, tris: 0 }; a.calls++; a.tris += tris; agg.set(n, a);
        let nm = object.name || ''; let p = object.parent; while (p && !nm) { nm = p.name ? p.name + '>' : ''; p = p.parent; }
        const k = n.split(' ')[0] + ' | ' + (nm || object.type) + ' | ' + material.type; const o = objs.get(k) || { calls: 0, tris: 0 }; o.calls++; o.tris += tris; objs.set(k, o);
      }
      return rbd.apply(this, arguments);
    };
    for (let f = 0; f < 4; f++) { g.frame(1 / 60); g.input.endFrame(); g.render(); }
    R.renderBufferDirect = rbd;
    const per = [...agg.entries()].map(([k, v]) => [k, v.calls / 4, Math.round(v.tris / 4000)]);
    const top = [...objs.entries()].sort((a, b) => b[1].tris - a[1].tris).slice(0, 40).map(([k, v]) => [k, v.calls / 4, Math.round(v.tris / 4000)]);
    // diely fasád
    const fk = []; const F = g.facade; if (F && F.sets) { const S = F.sets[F.cur || 0] || F.sets[0]; for (const s of F.sets) for (const [k, v] of Object.entries(s)) { if (!v.m || !v.m.visible || !v.m.count) continue; const geo = v.m.geometry, t = (geo.index ? geo.index.count : geo.attributes.position.count) / 3; fk.push([k, v.m.count, t, Math.round((v.m.count * t) / 1000), v.m.castShadow]); } }
    fk.sort((a, b) => b[3] - a[3]);
    // Námestie SNP
    const sq = []; let root = null; g.scene.traverse((o) => { if (o.name === 'Námestie SNP') root = o; });
    if (root) root.traverse((o) => { if (!o.isMesh) return; const geo = o.geometry, t = (geo.index ? geo.index.count : geo.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); sq.push([o.name || o.parent.name || '?', o.material.type || 'multi', Math.round(t / 1000), o.castShadow, o.isInstancedMesh ? o.count : 0]); });
    sq.sort((a, b) => b[2] - a[2]);
    const cats = [...cat.entries()].sort((a, b) => b[1].calls - a[1].calls).slice(0, 90).map(([k, v]) => [k, v.calls / 4, Math.round(v.tris / 4000)]);
    return { cats, per, top, fk, sq: sq.slice(0, 25), sqN: sq.length, lights: lights.map((l) => [camName.get(l.shadow.camera), l.shadow.camera.far, l.angle, l.distance]) };
  }, process.env.POS || '');
  console.log('SVETLÁ', JSON.stringify(r.lights));
  console.log('PO SVETLÁCH (calls, ktri / snímku)'); for (const x of r.per) console.log('  ', JSON.stringify(x));
  console.log('KATEGÓRIE (calls, ktri / snímku)'); for (const x of r.cats) console.log('  ', JSON.stringify(x));
  console.log('TOP OBJEKTY'); for (const x of r.top) console.log('  ', JSON.stringify(x));
  console.log('FASÁDY [diel, počet, tri/kus, ktri, tieň]'); for (const x of r.fk) console.log('  ', JSON.stringify(x));
  console.log('NÁMESTIE SNP (' + r.sqN + ' sietí)'); for (const x of r.sq) console.log('  ', JSON.stringify(x));
  await browser.close();
})();
