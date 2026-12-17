// =====================================================================
//  OD PRIOR – život budovy: interiér sa kreslí len nablízku, posuvné dvere
//  sa otvárajú pred ľuďmi, eskalátory vezú hráča, vo vnútri svieti
//  chladné biele svetlo panelov (svetlá nočného systému sa presunú k nim)
//  a na poschodí sa prechádzajú nakupujúci
// =====================================================================
const _pIn = new THREE.Color(0xe9edf2), _pInG = new THREE.Color(0x9a948a), _pV = new THREE.Vector3();
function priorLife(P) {
  const g = P.g, U = P.U, root = P.root, F1 = PRIOR.F1, sA = Math.sin(PRIOR.ang), cA = Math.cos(PRIOR.ang);
  // dvere: 1 sever, 2 západ (vonkajšie), 3 západ (vnútorné)
  const doors = [[2.8, 17.5, .1], [34.6, 8.8, .1], [36.0, 14.85, .1]].map(([s, t, y]) => ({ p: PRIOR.world(s, t), y }));
  const W = (s0, t0, s1, t1) => [...PRIOR.world(s0, t0), ...PRIOR.world(s1, t1)];
  const upper = [W(39.5, 13.5, 39.5, 33), W(36.6, 34.5, 36.6, 51), W(45.5, 34.5, 45.5, 51), W(41.5, 43.8, 41.5, 54)];
  P.walksIn = [W(-3, 17.5, 42, 17.5), W(38.6, 18, 38.6, 45), W(34.6, -8, 34.6, 11.6), W(36.0, 11.6, 36.0, 21)];
  const C = PRIOR.world(44, 30), shoppers = [];
  let inF = 0, spawnT = 1, hb = null, hl = -1, bb = null, bl = -1;
  P.state = { inside: false, floor: 0 };
  const update = g.lifeTick;
  g.lifeTick = function (dt) {
    update.call(this, dt);
    const cam = this.camera.position, ax = this.world.absX(cam.x), az = this.world.absZ(cam.z);
    const dC = Math.hypot(ax - C[0], az - C[1]);
    P.inner.visible = dC < 120;
    if (dC > 260) return;
    _pV.copy(cam); root.worldToLocal(_pV); U.uCamL.value.copy(_pV);
    const [cs, ct] = PRIOR.local(ax, az), inside = PRIOR.inside(cs, ct) && cam.y < 9.6 && cam.y > -1;
    P.state.inside = inside; P.state.floor = cam.y > 4.6 ? 1 : 0;
    // ---- posuvné dvere: otvoria sa, keď je niekto do 3 m
    const pl = this.player, pp = pl && !pl.inVehicle && !pl.dead ? pl.body.position : null;
    for (let k = 0; k < 3; k++) {
      const d = doors[k], dx = this.world.localX(d.p[0]), dz = this.world.localZ(d.p[1]);
      let want = pp && (pp.x - dx) ** 2 + (pp.z - dz) ** 2 < 9.5 && pp.y < 3.5 ? 1 : 0;
      if (!want) for (const c of this.civilians) { if (c.dead || c.frozen) continue; const q = c.body.position; if ((q.x - dx) ** 2 + (q.z - dz) ** 2 < 9 && q.y < 3.5) { want = 1; break; } }
      const v = U.uDoor.value[k + 1]; U.uDoor.value[k + 1] = want ? Math.min(1, v + dt * 1.7) : Math.max(0, v - dt * 1.1);
    }
    // ---- eskalátory: hráč stojaci na rampe eskalátora sa vezie 0,5 m/s
    if (pp && pl.grounded && pl.groundBody && pl.groundBody.userData && pl.groundBody.userData.esc) {
      const e = pl.groundBody.userData.esc * .55 * Math.min(dt, .05); // ~0,43 m/s vodorovne po odrátaní trenia
      pl.body.position.x += e * sA; pl.body.position.z += e * cA;
    }
    // ---- vozidlá narážajú do zábran pri dverách (skupina 64)
    for (const v of this.vehicles) if (v.body) v.body.collisionFilterMask |= 64;
    // ---- svetlo vo vnútri: rozptýlené svetlo a svetlá nočného systému pri paneloch nad hráčom
    inF += ((inside ? 1 : 0) - inF) * Math.min(1, dt * 2.5);
    const H = this.world.hemi;
    if (inF > .002 || hb) {
      if (!hb || H.intensity !== hl) hb = [H.intensity, H.color.getHex(), H.groundColor.getHex()];
      H.intensity = hb[0] + (1.0 - hb[0]) * inF; H.color.setHex(hb[1]).lerp(_pIn, inF); H.groundColor.setHex(hb[2]).lerp(_pInG, inF);
      hl = H.intensity;
      if (inF <= .002) { H.intensity = hb[0]; H.color.setHex(hb[1]); H.groundColor.setHex(hb[2]); hb = null; }
    }
    // vo vnútri slabší bloom: desiatky LED panelov by inak zahalili celý obraz do bieleho oparu
    const BP = this.bloomPass;
    if (BP && (inF > .002 || bb)) {
      if (!bb || BP.strength !== bl) bb = [BP.strength, BP.threshold];
      BP.strength = bb[0] + (.2 - bb[0]) * inF; BP.threshold = bb[1] + (1.65 - bb[1]) * inF; bl = BP.strength;
      if (inF <= .002) { BP.strength = bb[0]; BP.threshold = bb[1]; bb = null; }
    }
    if (inF > .02 && this.lampLights) {
      const fl = P.state.floor, list = P.panels[fl], best = [];
      for (const p of list) { const d = (p[0] - ct) ** 2 + (p[1] - cs) ** 2; if (best.length < 4 || d < best[3][0]) { best.push([d, p]); best.sort((a, b) => a[0] - b[0]); if (best.length > 4) best.pop(); } }
      const gx0 = this.base.group.position.x, gz0 = this.base.group.position.z, y = (fl ? PRIOR.C1 : PRIOR.C0) - .06;
      let i = 0;
      for (const l of this.lampLights) {
        const b = best[i]; if (!b) break;
        const [x, z] = PRIOR.world(b[1][1], b[1][0]);
        l.position.set(x + gx0, y, z + gz0); l.color.setHex(0xf2f5ff);
        if (l.userData.spot) { l.intensity = 9 * inF; l.distance = 12; l.target.position.set(x + gx0, y - 3, z + gz0); }
        else { l.intensity = 4 * inF; l.distance = 9; }
        if (++i >= 4) break;
      }
    }
    // ---- nakupujúci na poschodí (mestské trasy chodcov sú len na zemi)
    if (!CITY_AI) return;
    for (let i = shoppers.length - 1; i >= 0; i--) if (!this.civilians.includes(shoppers[i])) shoppers.splice(i, 1);
    spawnT -= dt;
    if (spawnT <= 0) {
      spawnT = 1.3;
      if (dC < 75 && shoppers.length < 5 && this.civilians.length < 60) {
        const r = upper[Math.floor(Math.random() * upper.length)], t = .1 + Math.random() * .8;
        const c = new Civilian(r, t); c.solo = true; c.target = t < .5 ? 1 : 0; c.waitT = .3 + Math.random() * 2;
        c.body.position.y = c.prevPos.y = c.renderPos.y = F1 + .93; c.body.velocity.set(0, 0, 0); c.prior1F = true;
        shoppers.push(c);
      }
    }
  };
}
