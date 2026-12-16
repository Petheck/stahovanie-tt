const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.wanted.disabled = true;
    const step = (n) => { for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } };
    const jets = g.vehicles.filter((x) => x.type === 'jet');
    const out = [];
    // A: bez hráča
    const A = jets[1]; A.explode(); step(30); out.push('A no player: ' + A.body.velocity.length().toFixed(1) + ' y=' + A.body.position.y.toFixed(1));
    // B: s hráčom
    const B = jets[3]; g.player.body.position.set(B.body.position.x + 3, 1, B.body.position.z); g.enterVehicle(B); step(10);
    B.body.velocity.set(75, -2, 0); B.lastVel.set(75,-2,0); step(1);
    B.explode(); out.push('B pl pos ' + JSON.stringify(g.player.body.position) + ' jet ' + JSON.stringify(B.body.position));
    for (let i = 0; i < 8; i++) { step(1); out.push('B ' + i + ': v=' + B.body.velocity.length().toFixed(1) + ' w=' + B.body.angularVelocity.length().toFixed(1) + ' plv=' + g.player.body.velocity.length().toFixed(1) + ' sleep=' + B.body.sleepState + ' inv=' + JSON.stringify(B.body.invInertia) + ' m=' + B.body.invMass); }
    return out.join('\n');
  });
  console.log(r);
  await browser.close();
})();
