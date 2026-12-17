// rýchla fotka nového autobusu MHD (bez dlhých testov)
const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click('#startbtn', { timeout: 120000 }); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 300000 });
  await page.waitForTimeout(1500);
  for (const [name, off, boost] of [['autobus_noc', [6.5, 1.9, -11], 0], ['autobus_predok', [5.5, 1.6, -11.5], 1], ['autobus_bok', [11, 2.0, 1.5], 1]]) {
    await page.evaluate(([off, boost]) => {
      const g = window.__game; g.testMode = true; const M = g.mhd, T = window.__dbg.THREE, b = M.pool[0], st = M.byName.get('Aupark')[0];
      if (b.sleeping) { const R = M.lines[0].route, s = R.stops[3].s, a = R.at(s, [0, 0]), d = R.dir(s, [0, 0]); M.wake(b, a[0], a[1], Math.atan2(-d[0], -d[1])); b.setBusSign(1, 'Poliklinika'); b.doorWant = false; }
      if (!window.__h0) window.__h0 = [g.world.hemi.intensity, g.world.sun ? g.world.sun.intensity : 0]; g.world.hemi.intensity = boost ? 5 : window.__h0[0]; g.world.sun && (g.world.sun.intensity = boost ? 2.5 : window.__h0[1]); g.frame(1 / 60); g.input.endFrame(); g.frame(1 / 60); g.input.endFrame();
      const c = g.camera, v = b, q = v.renderQuat; c.position.copy(v.renderPos).add(new T.Vector3(...off).applyQuaternion(q)); c.lookAt(v.renderPos.x, v.renderPos.y + 0.4, v.renderPos.z); c.updateMatrixWorld();
      g.world.update(c.position, c.position, 0.016); g.city.visT = 0; g.city.update(0); g.infra.visT = 0; g.infra.update(0); document.getElementById('hud').classList.add('hidden'); g.vm2 && (g.vm2.root.visible = false); g.render();
    }, [off, boost]);
    await page.screenshot({ path: OUT + name + '.jpg', type: 'jpeg', quality: 88 });
  }
  console.log('MHD', await page.evaluate(() => { const M = window.__game.mhd; return M.lines.length + ' liniek, ' + M.vbuses.length + ' autobusov, max medzera ' + Math.round(M.worstGap) + ' s'; })); console.log('ERR', errors.filter((e) => e.includes('pageerror')).join('\n').slice(0, 800));
  await browser.close();
})();
