const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.skipHud = true; g.god = true;
    const step = (n) => { for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } };
    const S = g.signals, out = { ctrl: S.ctrl.length, heads: S.heads.length };
    // premávka pri semafore: nájdi auto, ktoré stojí na červenú
    step(900);
    let waitingAtRed = 0, ranRed = 0;
    for (let t = 0; t < 40; t++) {
      step(30);
      for (const td of g.trafficMgr.list) {
        if (td.dead) continue;
        const sig = S.at(td.li, td.dir > 0 ? 1 : 0); if (!sig) continue;
        const p = td.v.body.position, dN = Math.hypot(g.world.absX(p.x) - sig.x, g.world.absZ(p.z) - sig.z);
        if (sig.state === 'r' && dN > 10.5 && dN < 16 && td.v.speed < 0.5) waitingAtRed++;
        if (sig.state === 'r' && dN > 10.5 && dN < 13 && td.v.speed > 6) ranRed++;
      }
    }
    out.waitingAtRedSamples = waitingAtRed; out.ranRedSamples = ranRed;
    out.policePatrols = g.trafficMgr.list.filter((t) => t.v.police).length;
    // hľadanosť 2 v meste → polícia
    g.wanted.setLevel(2); g.wanted.lastSeen = g.time; g.wanted.lastKnown.copy(g.focusPos);
    const log = [];
    for (let t = 0; t < 30; t++) {
      step(60);
      const pol = g.wanted.units.filter((u) => u.kind === 'police');
      const d = pol.map((u) => Math.round(u.v.body.position.distanceTo(g.focusPos)));
      log.push(`${t}s:${d.join('/')}|off${g.soldiers.filter((s) => s.police && !s.dead).length}|st${g.wanted.stars}`);
    }
    out.log = log.join(' ');
    out.militaryCars = g.wanted.units.filter((u) => !u.kind && u.v.type === 'car').length;
    out.hp = g.player.health;
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
