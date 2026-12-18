// najdrahšie objekty podľa trojuholníkov v hlavnom prechode, v tieňoch a v odrazoch
const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.evaluate(() => { const g = window.__game; g.loop = () => {}; g.settings.autoQ = false; });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start');
  await page.waitForFunction(() => window.__game.started, null, { timeout: 60000 });
  const pos = process.env.POS ? JSON.parse(process.env.POS) : null;
  const r = await page.evaluate(async (pos) => {
    const g = window.__game, R = g.renderer;
    if (pos) { const pl = g.player; pl.body.position.set(g.world.localX(pos[0]), 1.2, g.world.localZ(pos[1])); pl.body.velocity.set(0, 0, 0); if (pos[2] !== undefined) g.cameraRig.yaw = pos[2]; }
    for (let i = 0; i < 90; i++) { g.frame(1 / 60); g.input.endFrame(); }
    let pass = 'main'; const acc = {};
    const name = (o) => { let n = o.name || ''; let p = o.parent, d = 0; while (!n && p && d < 4) { n = p.name ? p.name + '>' : ''; p = p.parent; d++; } return (n || o.type) + '|' + (Array.isArray(o.material) ? o.material.map((m) => m.type).join('+') : o.material ? o.material.type : '?'); };
    const rbd = R.renderBufferDirect;
    R.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
      const idx = geometry.index, pc = geometry.attributes.position ? geometry.attributes.position.count : 0;
      let cnt = idx ? idx.count : pc; if (group) cnt = Math.min(cnt, group.count); if (geometry.drawRange && geometry.drawRange.count !== Infinity) cnt = Math.min(cnt, geometry.drawRange.count);
      let inst = object.isInstancedMesh ? object.count : (geometry.isInstancedBufferGeometry ? geometry.instanceCount : 1);
      const tris = object.isMesh ? cnt / 3 * inst : 0;
      const k = pass + ' ' + name(object); const a = acc[k] || (acc[k] = { calls: 0, tris: 0 }); a.calls++; a.tris += tris;
      return rbd.apply(this, arguments);
    };
    const sm = R.shadowMap, smr = sm.render; sm.render = function () { const p0 = pass; pass = 'shadow'; try { return smr.apply(this, arguments); } finally { pass = p0; } };
    const rr = R.render; R.render = function (scene, camera) { const p0 = pass; pass = camera === g.camera ? 'main' : camera.isOrthographicCamera ? 'post' : 'refl'; try { return rr.apply(this, arguments); } finally { pass = p0; } };
    for (let f = 0; f < 2; f++) { g.frame(1 / 60); g.input.endFrame(); g.render(); }
    return Object.entries(acc).map(([k, v]) => [k, v.calls / 2, Math.round(v.tris / 2000)]).sort((a, b) => b[2] - a[2]);
  }, pos);
  const by = {}; for (const [k, c, t] of r) { const p = k.split(' ')[0]; by[p] = by[p] || [0, 0]; by[p][0] += c; by[p][1] += t; }
  console.log('SPOLU', JSON.stringify(by));
  for (const x of r.slice(0, 60)) console.log(String(x[2]).padStart(6) + 'k', String(x[1]).padStart(5), x[0]);
  await browser.close();
})();
