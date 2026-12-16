const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  const r = await page.evaluate(() => {
    const g = window.__game, c = g.city; let out = 0, inn = 0, up = 0, down = 0;
    const m = c.tiles[5].geometry, P = m.attributes.position, N = m.attributes.normal, D = m.attributes.bdat, C = m.attributes.bcol;
    for (let k = 0; k < P.count; k++) {
      const i = D.getX(k), ny = N.getY(k);
      if (Math.abs(ny) > 0.5) { if (ny > 0) up++; else down++; continue; }
      if (Math.round(C.getW(k) * 255 / 40) === 3) continue;
      const dx = P.getX(k) - c.bx[i], dz = P.getZ(k) - c.bz[i];
      if (dx * N.getX(k) + dz * N.getZ(k) > 0) out++; else inn++;
    }
    // poradie vrcholov vs normála
    const I = m.index; let agree = 0, dis = 0;
    for (let t = 0; t < Math.min(I.count, 30000); t += 3) {
      const a = I.getX(t), b = I.getX(t + 1), cc = I.getX(t + 2);
      const ax = P.getX(a), ay = P.getY(a), az = P.getZ(a);
      const ux = P.getX(b) - ax, uy = P.getY(b) - ay, uz = P.getZ(b) - az, vx = P.getX(cc) - ax, vy = P.getY(cc) - ay, vz = P.getZ(cc) - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const d = nx * N.getX(a) + ny * N.getY(a) + nz * N.getZ(a);
      if (d > 0) agree++; else if (d < 0) dis++;
    }
    return { out, inn, up, down, agree, dis, sun: g.world.sun.position.clone().sub(g.world.sun.target.position).normalize() };
  });
  console.log(JSON.stringify(r));
  await browser.close();
})();
