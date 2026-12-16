const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  const secs = parseInt(process.argv[2] || '200', 10);
  const r = await page.evaluate((secs) => {
    const g = window.__game; g.testMode = true; g.god = true;
    const p = g.player;
    p.body.position.set(g.world.localX(200), 1, g.world.localZ(650)); p.syncPrev();
    g.wanted.setLevel(5);
    const log = []; let err = null; const t0 = performance.now(); let frames = 0; let maxMs = 0;
    try {
      for (let s = 0; s < secs; s++) {
        for (let i = 0; i < 60; i++) { const a = performance.now(); g.frame(1 / 60); g.input.endFrame(); maxMs = Math.max(maxMs, performance.now() - a); frames++; g.wanted.lastSeen = g.time; if (g.wanted.stars < 5) g.wanted.setLevel(5); }
        const bad = [];
        const chk = (n, v) => { if (!isFinite(v.x) || !isFinite(v.y) || !isFinite(v.z)) bad.push(n); };
        chk('cam', g.camera.position); chk('player', p.body.position); chk('focus', g.focusPos);
        for (const v of g.vehicles) { chk(v.type + (v.ai ? 'AI' : ''), v.body.position); chk(v.type + 'vel', v.body.velocity); }
        for (const c of g.characters) chk('char', c.body.position);
        if (bad.length) { log.push('NaN @' + s + ': ' + bad.join(',')); break; }
        // hráč občas strieľa / hádže výbuchy
        if (s % 3 === 0) g.explode(new p.renderPos.constructor(p.body.position.x + Math.random() * 60 - 30, 1, p.body.position.z - 40), { radius: 8, damage: 200, impulse: 30000, team: 'player', owner: p, size: 1.4 });
        if (s % 60 === 59) { g.renderer.render(g.scene, g.camera); } if (s % 60 === 59) log.push(`${s + 1}s units=${g.wanted.units.length} veh=${g.vehicles.length} bodies=${g.physics.bodies.length} parts=${g.effects.fire.n + g.effects.smoke.n} debris=${g.effects.debrisData.length} proj=${g.projectiles.list.length} miss=${g.projectiles.missiles.length} chars=${g.characters.length} scene=${g.scene.children.length} heap=${performance.memory ? (performance.memory.usedJSHeapSize / 1e6).toFixed(0) : '?'}MB geo=${g.renderer.info.memory.geometries} tex=${g.renderer.info.memory.textures}`);
      }
    } catch (e) { err = e.message + '\n' + e.stack; }
    return { log, err, msAvg: ((performance.now() - t0) / frames).toFixed(2), maxMs: maxMs.toFixed(1), heap: performance.memory ? (performance.memory.usedJSHeapSize / 1e6).toFixed(0) + 'MB' : '?' };
  }, secs);
  console.log(r.log.join('\n')); console.log('ERR:', r.err); console.log('ms/frame', r.msAvg, 'max', r.maxMs, 'heap', r.heap);
  console.log('console:', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
