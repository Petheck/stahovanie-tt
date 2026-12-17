// =====================================================================
//  OD PRIOR – interiér: prízemie a poschodie (priechodné), eskalátory,
//  výklady obchodov s tovarom, vianočná výzdoba. Obchody sú za sklom.
// =====================================================================
function priorInterior(P) {
  const K = P.K, rng = mulberry32(1712);
  const F0 = PRIOR.F0, C0 = PRIOR.C0, F1 = PRIOR.F1, C1 = PRIOR.C1;
  const fy = (fl) => fl ? F1 : F0, cy = (fl) => fl ? C1 : C0;
  const WALL = 0xe8e6e1, TZ = 0xb39a86, TZ1 = 0xc8c4bf, CEIL = 0xefefeb, ST = 0xc3c7cb, WOOD = 0xb98957;
  const I = (...a) => K.box('int:in', ...a), M = (...a) => K.box('imet:in', ...a), L = (...a) => K.box('lit:in', ...a);
  // podlaha / podhľad (len horná / spodná plocha)
  const floor = (t0, t1, s0, s1, fl, col, pat) => I(t0, t1, fy(fl) - .1, fy(fl), s0, s1, col, pat, 1 | 2 | 4 | 16 | 32);
  const ceil = (t0, t1, s0, s1, fl, col = CEIL) => I(t0, t1, cy(fl), cy(fl) + .1, s0, s1, col, 12, 1 | 2 | 8 | 16 | 32);
  // stena od podlahy po podhľad s kolíziou
  const W = (t0, t1, s0, s1, fl, col = WALL, pat = 0, y0 = null, y1 = null) => {
    const a = y0 ?? fy(fl), b = y1 ?? cy(fl);
    I(t0, t1, a, b, s0, s1, col, pat, 4 | 8); K.col(t0, t1, a, b, s0, s1);
  };
  // sklenená výkladná stena s rámami a kolíziou (os s = at alebo t = at)
  const G = (axis, at, u0, u1, fl, y0 = .02, y1 = 2.9, frame = 0xb7bcc1, step = 1.5, solid = true) => {
    const b = fy(fl) + y0, e = fy(fl) + y1;
    if (axis === 's') {
      K.quad('glass:in', [u0, b, at], [u1, b, at], [u1, e, at], [u0, e, at], 0xffffff);
      M(u0, u1, b - .02, b + .08, at - .05, at + .05, frame, 17, 4); M(u0, u1, e - .02, e + .06, at - .05, at + .05, frame, 17, 4);
      const n = Math.max(1, Math.round((u1 - u0) / step)); for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n; M(u - .03, u + .03, b, e, at - .05, at + .05, frame, 17, 4); }
      if (solid) K.col(u0, u1, b, e, at - .06, at + .06);
    } else {
      K.quad('glass:in', [at, b, u1], [at, b, u0], [at, e, u0], [at, e, u1], 0xffffff);
      M(at - .05, at + .05, b - .02, b + .08, u0, u1, frame, 17, 4); M(at - .05, at + .05, e - .02, e + .06, u0, u1, frame, 17, 4);
      const n = Math.max(1, Math.round((u1 - u0) / step)); for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n; M(at - .05, at + .05, b, e, u - .03, u + .03, frame, 17, 4); }
      if (solid) K.col(at - .06, at + .06, b, e, u0, u1);
    }
  };
  const sign = (name, axis, at, u0, u1, y0, y1, dir, lit = false, k = 1) => K.sign(lit ? 'lit:in' : 'int:in', name, axis, at, u0, u1, y0, y1, dir, lit ? [k, k, k] : 0xffffff);
  // regál s tovarom (obojstranný), pozdĺž osi t alebo s
  const gondola = (axis, a0, a1, b, fl, h, spr, col = 0xe3e4e5, w = .9) => {
    const y = fy(fl);
    if (axis === 't') {
      I(a0, a1, y, y + h, b - w / 2, b + w / 2, col, 0, 4); K.col(a0, a1, y, y + h, b - w / 2, b + w / 2);
      for (let u = a0; u < a1 - .2; u += 2.5) { const u1 = Math.min(a1, u + 2.5); sign(spr, 's', b - w / 2 - .005, u + .05, u1 - .05, y + .15, y + h - .1, -1); sign(spr, 's', b + w / 2 + .005, u + .05, u1 - .05, y + .15, y + h - .1, 1); }
    } else {
      I(b - w / 2, b + w / 2, y, y + h, a0, a1, col, 0, 4); K.col(b - w / 2, b + w / 2, y, y + h, a0, a1);
      for (let u = a0; u < a1 - .2; u += 2.5) { const u1 = Math.min(a1, u + 2.5); sign(spr, 't', b - w / 2 - .005, u + .05, u1 - .05, y + .15, y + h - .1, -1); sign(spr, 't', b + w / 2 + .005, u + .05, u1 - .05, y + .15, y + h - .1, 1); }
    }
  };
  // ================================================================ PRÍZEMIE – podlahy, podhľady, svetlá
  const gfPublic = [[13.6, 26.5, 3.1, 7.0], [14.5, 20.5, 7.0, 30.5], [15, 24, 30.5, 44], [9.1, 15, 32.5, 41], [24, 46, 37.5, 44], [27, 29, 44, 50], [26, 30.5, 50, 53]];
  floor(13.6, 26.5, 3.1, 7.0, 0, 0xd9c8ab, 13);
  for (const r of gfPublic.slice(1)) if (r[0] !== 9.1) floor(r[0], r[1], r[2], r[3], 0, TZ, 14);
  floor(11.3, 15, 32.5, 41, 0, TZ, 14); floor(9.1, 11.3, 32.5, 36.2, 0, TZ, 14); floor(9.1, 11.3, 36.2, 40.8, 0, 0xdccab0, 13); floor(9.1, 11.3, 40.8, 41, 0, TZ, 14);
  for (const [t0, t1, s0, s1] of gfPublic) {
    if (t0 === 24) { ceil(24, 34, 37.5, 44, 0); ceil(34, 46, 37.5, 39.4, 0); ceil(41.31, 46, 39.4, 44, 0); ceil(34, 41.31, 43.8, 44, 0); }
    else ceil(t0, t1, s0, s1, 0);
  }
  P.lights(0, 13.6, 26.5, 3.1, 7.0); P.lights(0, 14.5, 20.5, 7, 30.5); P.lights(0, 15, 24, 30.5, 44); P.lights(0, 9.1, 15, 32.5, 41, .9);
  P.lights(0, 24, 34, 37.5, 44); P.lights(0, 34, 46, 37.5, 39.4); P.lights(0, 41.31, 46, 39.4, 44, .8);
  P.lights(0, 27, 29, 44, 50); P.lights(0, 26, 30.5, 50, 53, .8);
  // podhľadový pás medzi chodbou a halou, vyústenia vzduchotechniky
  I(14.5, 20.5, 2.95, C0, 20.5, 21.4, 0xebebe7, 0, 4 | 8);
  I(14.5, 20.5, 2.95, 2.96, 20.5, 21.4, 0xe2e2de, 0, 8);
  for (const [t, s] of [[17.5, 9.2], [16.2, 26.5], [19.5, 34.2], [12.2, 34.6], [12.2, 39.0], [28.5, 40.5], [16.8, 4.8], [23.4, 4.8], [44.5, 38.4]]) {
    K.geo('imet:in', new THREE.CylinderGeometry(.3, .3, .03, 20).translate(t, C0 - .016, s), 0xe4e5e3, 17);
    for (let r = .08; r < .3; r += .07) K.geo('int:in', new THREE.TorusGeometry(r, .008, 4, 20).rotateX(Math.PI / 2).translate(t, C0 - .035, s), 0xbfc1c0);
  }
  // ---------------------------------------------------------------- severná vstupná hala (s 2.8–7)
  W(13.3, 13.6, 3.1, 7.0, 0, WALL); W(13.6, 14.5, 6.85, 7.0, 0, WALL);
  W(26.5, 26.8, 3.1, 7.0, 0, WALL); W(20.5, 26.5, 7.0, 7.3, 0, WALL);
  I(13.6, 26.5, 2.95, C0, 2.8, 3.1, 0xe9e9e5, 0, 4);
  I(9.1, 13.6, F0, C0, 3.1, 3.12, WALL, 0, 4);
  sign('notice', 't', 13.62, 4.0, 4.6, 1.3, 2.0, 1); sign('kids', 't', 13.62, 5.0, 5.7, 1.2, 1.9, 1);
  sign('citylight2', 't', 26.48, 4.0, 5.1, .9, 2.5, -1);
  // smerová tabuľa nad vchodom
  I(15.2, 19.8, 2.42, 2.92, 6.52, 6.6, 0x23306b, 0, 0);
  sign('nav', 's', 6.51, 15.25, 19.75, 2.45, 2.89, -1); sign('nav', 's', 6.61, 15.25, 19.75, 2.45, 2.89, 1);
  for (const t of [15.6, 19.4]) M(t - .01, t + .01, 2.92, C0, 6.55, 6.57, 0x9a9da0, 17, 4);
  // rohož a vozíky Lidla
  I(16.0, 19.0, F0, F0 + .012, 3.15, 6.6, 0x2b2d2e, 16, 4);
  const cart = (t, s, ang, n = 1) => {
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group(), o = i * .28;
      const parts = [];
      const bx = (w, h, d, x, y, z, col, mat = 'imet:in', pat = 8) => parts.push([new THREE.BoxGeometry(w, h, d).translate(x, y, z), col, mat, pat]);
      bx(.55, .5, .02, 0, .78, -.42 + o, 0x1d4fa8); bx(.55, .45, .02, 0, .76, .42 + o, 0x1d4fa8);
      bx(.02, .48, .84, -.27, .77, o, 0x1d4fa8); bx(.02, .48, .84, .27, .77, o, 0x1d4fa8); bx(.53, .02, .82, 0, .53, o, 0x1d4fa8);
      bx(.6, .04, .05, 0, 1.04, .5 + o, 0x2b2b2b, 'imet:in', 0); bx(.5, .03, .95, 0, .14, o, 0xb4b8bb, 'imet:in', 17);
      for (const [x, z] of [[-.22, -.35], [.22, -.35], [-.22, .4], [.22, .4]]) parts.push([new THREE.CylinderGeometry(.055, .055, .035, 10).rotateZ(Math.PI / 2).translate(x, .06, z + o), 0x1b1b1b, 'imet:in', 0]);
      for (const [geo, col, mat, pat] of parts) { geo.rotateY(ang).translate(t, F0, s); K.geo(mat, geo, col, pat); }
    }
    const c = Math.abs(Math.cos(ang)), sn = Math.abs(Math.sin(ang)), len = .95 + (n - 1) * .28;
    K.col(t - (c * .3 + sn * len / 2), t + (c * .3 + sn * len / 2), F0, F0 + 1.05, s - (sn * .3 + c * len / 2), s + (sn * .3 + c * len / 2));
  };
  cart(22.4, 4.2, 0, 5); cart(23.4, 4.2, 0, 5); cart(24.4, 4.2, 0, 4); cart(25.6, 4.6, Math.PI / 2, 1);
  // ---------------------------------------------------------------- západný pás: trafika, pekáreň, zatvorený stánok, stena s plagátmi
  W(9.1, 9.5, 7.0, 30.5, 0, WALL);
  // TABAK·PRESS
  floor(9.5, 14.5, 7.5, 12.0, 0, 0x8f8f8c, 13); ceil(9.5, 14.5, 7.5, 12.0, 0); P.lights(0, 9.5, 14.5, 7.5, 12, .8);
  W(9.5, 14.5, 7.3, 7.5, 0, 0xd9dbdc); W(9.5, 14.5, 12.0, 12.3, 0, WALL);
  I(14.25, 14.65, F0, C0, 7.35, 7.75, 0xc8cbcd, 0, 4); K.col(14.25, 14.65, F0, C0, 7.35, 7.75);
  I(14.3, 14.55, 2.55, C0, 7.5, 12.0, 0xe1e3e5, 0, 4);
  sign('tabak', 't', 14.56, 7.8, 11.8, 2.6, 3.05, 1);
  I(13.5, 14.3, F0, 1.05, 8.6, 11.2, 0xb4874f, 11, 4); I(13.45, 14.35, 1.05, 1.1, 8.55, 11.25, 0xc4a06d, 0, 0); K.col(13.4, 14.4, F0, 1.1, 7.5, 12.0);
  sign('press', 't', 14.31, 8.7, 11.1, .2, 1.0, 1);
  for (const s of [8.2, 10.4]) sign('press', 's', s, 9.6, 12.9, .3, 2.4, 1);
  sign('press', 't', 9.52, 7.6, 11.9, .4, 2.4, 1);
  sign('shelf_food', 't', 9.53, 7.7, 11.8, 1.3, 2.4, 1);
  // pekáreň: sklenené pulty, drevená stena
  floor(9.5, 14.5, 12.3, 19.5, 0, 0x9b9a97, 13); ceil(9.5, 14.5, 12.3, 19.5, 0); P.lights(0, 9.5, 14.5, 12.3, 19.5, .9);
  I(9.5, 9.55, F0, C0, 12.3, 19.5, WOOD, 11, 4);
  W(9.5, 14.5, 19.5, 19.8, 0, WALL);
  for (let s = 12.6; s < 19.2; s += 2.25) {
    const s1 = Math.min(19.3, s + 2.15);
    I(13.4, 14.45, F0, .85, s, s1, 0xf2f2f0, 0, 4);
    I(13.45, 14.4, .85, .87, s, s1, 0xe9e5dc, 0, 0);
    sign('bakery', 't', 14.0, s + .05, s1 - .05, .88, 1.2, 1);
    K.quad('glass:in', [14.44, .87, s1], [14.44, .87, s], [14.2, 1.32, s], [14.2, 1.32, s1], 0xffffff);
    M(13.45, 14.25, 1.31, 1.34, s, s1, 0xd4d7da, 17, 0);
    L(13.5, 14.3, 1.27, 1.3, s + .1, s1 - .1, [1.6, 1.5, 1.3], 0, 0);
  }
  K.col(13.4, 14.5, F0, 1.34, 12.3, 19.5);
  I(9.55, 10.2, F0, 2.2, 12.6, 19.2, 0xc99f6b, 0, 4); sign('bakery', 't', 10.21, 12.7, 19.1, .9, 2.1, 1);
  I(9.55, 9.6, 2.2, 2.9, 12.4, 19.4, 0x8b5a36, 11, 4);
  for (const s of [13.3, 15.8, 18.4]) K.cyl('lit:in', 12.0, C0 - .55, C0, s, .015, [1, 1, 1], 4);
  for (const s of [13.3, 15.8, 18.4]) K.geo('lit:in', new THREE.CylinderGeometry(.09, .16, .18, 14, 1, true).translate(12.0, C0 - .64, s), [2.0, 1.6, 1.0]);
  sign('christmas', 't', 14.47, 13.0, 15.6, 2.5, 2.95, 1);
  // zatvorený stánok s napoly zdvihnutou mrežou
  floor(9.5, 14.5, 19.8, 23.5, 0, 0x8b8a88, 13); ceil(9.5, 14.5, 19.8, 23.5, 0);
  W(9.5, 14.5, 23.5, 23.8, 0, WALL);
  I(13.6, 14.4, F0, 1.0, 20.0, 23.3, 0xd8d6d0, 0, 4); K.col(13.6, 14.5, F0, 1.0, 19.8, 23.5);
  M(14.38, 14.42, 1.55, 3.0, 19.85, 23.45, 0xb9bdc0, 8, 0); M(14.3, 14.5, 3.0, 3.2, 19.8, 23.5, 0xa9adb0, 17, 4);
  K.col(14.35, 14.45, 1.0, C0, 19.8, 23.5);
  sign('notice', 't', 13.62, 20.6, 21.4, 1.2, 1.9, 1); sign('kids', 't', 9.52, 20.4, 22.6, 1.0, 2.3, 1);
  // stena s plagátmi, hasiaci prístroj, služobné dvere
  W(14.2, 14.5, 23.8, 30.5, 0, WALL);
  sign('kids', 't', 14.51, 24.4, 25.3, 1.2, 2.0, 1); sign('kids', 't', 14.51, 25.5, 26.3, 1.25, 2.05, 1); sign('notice', 't', 14.51, 26.6, 27.2, 1.3, 2.05, 1);
  I(14.5, 14.72, .95, 1.75, 28.0, 28.6, 0xc4222b, 0, 0);
  M(14.5, 14.53, F0, 2.15, 29.0, 30.0, 0xd5d8da, 17, 4);
  K.cyl('int:in', 14.85, F0, .85, 25.8, .22, 0x6d7276, 12);
  // ---------------------------------------------------------------- Lidl: sklenená stena, pokladne, regály
  G('t', 20.5, 7.0, 25.4, 0, .02, 3.18, 0xb7bcc1, 1.45);
  G('t', 20.5, 25.4, 29.6, 0, 1.0, 3.18, 0xb7bcc1, 2.1, false);
  K.col(20.44, 20.56, F0, C0, 25.4, 29.6);
  W(20.5, 20.8, 29.6, 30.5, 0, WALL); W(20.5, 24.0, 30.5, 30.8, 0, WALL); W(24.0, 24.3, 30.8, 37.5, 0, WALL);
  I(24.3, 58, F0, C0, 37.5, 37.8, WALL, 0, 4);
  floor(20.5, 57.85, 7.0, 30.5, 0, 0xcfcfca, 13); floor(24.3, 57.85, 30.5, 37.5, 0, 0xcfcfca, 13); floor(26.8, 57.85, 3.1, 7.0, 0, 0xcfcfca, 13);
  ceil(20.5, 57.85, 7.0, 30.5, 0); ceil(24.3, 57.85, 30.5, 37.5, 0); ceil(26.8, 57.85, 3.1, 7.0, 0);
  P.lights(0, 20.5, 57.85, 7.0, 37.5, .95); P.lights(0, 26.8, 57.85, 3.1, 7, .95);
  I(26.8, 57.85, F0, C0, 3.1, 3.12, WALL, 0, 4); I(57.83, 57.85, F0, C0, 3.1, 37.5, WALL, 0, 4);
  // pokladne
  for (let k = 0; k < 4; k++) {
    const s = 8.4 + k * 3.6;
    I(21.6, 25.0, F0, .88, s, s + .85, 0xdfe0de, 0, 4); I(21.6, 24.0, .88, .9, s + .1, s + .75, 0x202224, 0, 0);
    I(24.2, 24.9, .88, 1.35, s + .15, s + .7, 0x2b2d30, 0, 4);
    L(24.25, 24.27, .98, 1.28, s + .2, s + .65, [.5, .7, 1.0], 0, 0);
    I(22.0, 23.2, F0, 1.6, s + 1.35, s + 1.95, 0xf0f0ee, 0, 4); sign('lidl_poster', 't', 21.99, s + 1.4, s + 1.9, .8, 1.55, -1);
    K.cyl('imet:in', 24.6, .9, 2.4, s + .45, .025, ST, 6); L(24.4, 24.8, 2.4, 2.65, s + .3, s + .6, [.3, .55, 1.6], 0, 0);
  }
  // vstupné bránky a reklamné tabule za sklom
  for (const s of [26.0, 27.4, 28.8]) { M(20.6, 21.7, F0, 1.0, s - .04, s + .04, ST, 17, 4); K.quad('glass:in', [21.7, .3, s], [20.6, .3, s], [20.6, 1.0, s], [21.7, 1.0, s], 0xffffff); }
  for (const s of [10.0, 18.5]) { I(21.0, 21.06, 2.15, 2.95, s, s + 3.6, 0xffffff, 0, 4); sign('lidl_banner', 't', 20.99, s, s + 3.6, 2.15, 2.95, -1); }
  for (let k = 0; k < 7; k++) gondola('t', 28.0, 46.0, 9.0 + k * 3.4, 0, 1.85, 'shelf_food');
  for (let k = 0; k < 3; k++) gondola('s', 9.0, 34.0, 49.5 + k * 2.8, 0, 1.6, 'shelf_food', 0xe3e4e5, 1.0);
  I(55.8, 57.83, F0, 2.3, 4.0, 36.5, 0xeef0f1, 0, 4);
  for (let s = 4.2; s < 36.3; s += 2.5) { sign('shelf_food', 't', 55.79, s, s + 2.4, .3, 2.0, -1); L(55.6, 55.78, 2.05, 2.12, s, s + 2.4, [1.6, 1.7, 1.9], 0, 0); }
  // ---------------------------------------------------------------- hala s vianočným stromčekom a výstupmi
  priorTree(K, 22.4, 36.2, 0, 2.9);
  for (const [t, s, y, c] of [[17.5, 33, 2.55, 0], [21, 39, 2.45, 1], [18.5, 41.5, 2.6, 0], [16.5, 37.5, 2.35, 1], [29.5, 40, 2.5, 0], [36, 38.6, 2.6, 1], [44, 38.5, 2.45, 0], [17.5, 12.0, 2.5, 1], [18.5, 25.5, 2.5, 0]]) priorStar(K, t, s, y, C0, c);
  W(14.5, 15.0, 30.5, 30.8, 0, WALL); W(14.7, 15.0, 30.8, 32.5, 0, WALL);
  // vnútorné posuvné dvere západného vstupu (č. 3) a stena okolo
  W(14.7, 15.0, 32.5, 34.6, 0, 0xdedcd6); W(14.7, 15.0, 37.4, 41.0, 0, 0xdedcd6);
  I(14.7, 15.0, 2.62, C0, 34.6, 37.4, 0xdedcd6, 0, 4); K.col(14.7, 15.0, 2.62, C0, 34.6, 37.4);
  for (const [a, b, ds] of [[34.6, 36.02, -1], [35.98, 37.4, 1]]) {
    const D = [0, ds, 3];
    K.quad('glass:in', [14.85, .14, a], [14.85, .14, b], [14.85, 2.56, b], [14.85, 2.56, a], 0xffffff, 0, null, D);
    for (const [u0, u1, y0, y1] of [[a, a + .08, F0, 2.6], [b - .08, b, F0, 2.6], [a, b, F0, .22], [a, b, 2.52, 2.6]]) K.box('imet:in', 14.81, 14.89, y0, y1, u0, u1, 0xb9bdc1, 17, 4, D);
    I(14.83, 14.87, .95, 1.9, a + .25, b - .25, 0xf3f3f1, 0, 0, D);
  }
  for (const t of [14.6, 15.1]) { I(t - .12, t + .12, 2.66, 2.92, 34.4, 37.6, 0xf1f1ef, 0, 0); I(t - .1, t + .1, 2.65, 2.66, 34.5, 37.5, 0x8c9094, 0, 0); }
  L(15.12, 15.16, 2.95, 3.18, 35.5, 36.3, [1.4, 1.4, 1.4], 0, 0); sign('exit', 't', 15.17, 35.5, 36.3, 2.95, 3.18, 1, true, 1.6);
  sign('vychod', 't', 14.68, 35.1, 36.9, 2.84, 3.12, -1);
  // ---------------------------------------------------------------- západné zádverie: dlažba, SLSP, stojan, drevený obklad
  W(9.1, 14.7, 32.3, 32.5, 0, 0xdedcd6); W(9.1, 9.6, 41.0, 41.3, 0, 0xdedcd6); W(12.8, 15.0, 41.0, 41.3, 0, 0xdedcd6);
  I(9.1, 9.12, F0, C0, 29.2, 33.2, 0xdedcd6, 0, 4); I(9.1, 9.12, 2.75, C0, 33.2, 40.6, 0xdedcd6, 0, 4);
  I(9.1, 9.14, F0, 2.75, 36.0, 36.4, 0xdedcd6, 0, 4); I(9.1, 9.14, F0, 2.75, 40.6, 41.0, 0xdedcd6, 0, 4);
  I(14.68, 14.7, F0, C0, 37.5, 41.0, WOOD, 11, 4);
  I(10.35, 10.85, F0, C0, 35.95, 36.45, 0xf0efea, 0, 4); K.col(10.35, 10.85, F0, C0, 35.95, 36.45);
  I(12.6, 13.4, F0, 1.85, 32.55, 33.3, 0x2f6fd0, 0, 4); K.col(12.6, 13.4, F0, 1.85, 32.5, 33.3); sign('slsp', 's', 33.31, 12.65, 13.35, 1.0, 1.75, 1);
  L(12.75, 13.25, 1.05, 1.4, 33.3, 33.32, [.5, .8, 1.2], 0, 0);
  I(9.5, 9.9, F0, 1.6, 39.3, 40.3, 0x2f5fb0, 0, 4); K.col(9.4, 10.0, F0, 1.6, 39.3, 40.3);
  for (let y = .3; y < 1.5; y += .32) I(9.9, 10.15, y, y + .02, 39.35, 40.25, 0x2f5fb0, 0, 0);
  sign('priorbar', 't', 10.5, 38.0, 38.6, F0, 1.0, -1); I(10.5, 10.55, F0, 1.0, 38.0, 38.6, 0x2a2a2a, 0, 4);
  I(9.15, 11.1, F0, F0 + .012, 33.4, 35.9, 0x26282a, 16, 4); I(11.4, 14.4, F0, F0 + .012, 34.9, 37.1, 0x26282a, 16, 4);
  for (const t of [9.4, 9.7]) { I(t - .12, t + .12, 2.66, 2.92, 33.0, 36.2, 0xf1f1ef, 0, 0); }
  K.geo('int:in', new THREE.CylinderGeometry(.18, .2, .5, 12).translate(12.0, F0 + .25, 40.6), 0x6b4a33); K.geo('int:in', new THREE.SphereGeometry(.45, 10, 8).scale(1, 1.2, 1).translate(12.0, 1.0, 40.6), 0x2f5a2c);
  // výťah – dvere na prízemí
  W(9.6, 12.8, 41.0, 44.0, 0, 0xcfd2d4, 0);
  M(10.4, 12.0, F0, 2.25, 40.96, 41.0, 0xc4c8cb, 17, 4); M(11.19, 11.21, F0, 2.25, 40.95, 40.96, 0x6f7377, 0, 4);
  sign('vytah', 's', 40.97, 10.6, 11.8, 2.45, 2.75, -1);
  I(12.95, 13.25, .9, 1.4, 40.9, 40.98, 0xb5b9bc, 17, 0);
  W(14.7, 15.0, 41.3, 44.0, 0, WALL);
  // ---------------------------------------------------------------- juh haly: drogéria, drevený stĺp, pasáž, Dr. Max
  I(21.75, 22.25, F0, C0, 43.25, 43.75, WOOD, 11, 4); K.col(21.75, 22.25, F0, C0, 43.25, 43.75);
  G('s', 44.0, 15.0, 17.0, 0, .02, 2.9); G('s', 44.0, 19.5, 27.0, 0, .02, 2.9);
  G('s', 44.0, 17.0, 19.5, 0, .02, 2.9, 0xb7bcc1, 1.25);
  I(15.0, 27.0, 2.9, C0, 43.95, 44.05, 0xf4f4f2, 0, 4);
  for (let t = 15.2; t < 26.8; t += 2.0) sign('teal_film', 's', 43.94, t, t + 1.9, .95, 1.55, -1);
  M(15.0, 27.0, F0, .75, 43.9, 43.95, 0x8d9296, 8, 4);
  sign('drogeria', 's', 43.93, 18.2, 21.4, 2.93, 3.25, -1);
  floor(15.0, 27.0, 44.0, 58.0, 0, 0xefefec, 13); ceil(15.0, 27.0, 44.0, 58.0, 0); P.lights(0, 15.0, 27.0, 44.0, 58.0, .95);
  for (let k = 0; k < 4; k++) gondola('s', 46.5, 56.0, 16.8 + k * 2.6, 0, 1.7, 'shelf_drug', 0xf2f2f2);
  I(15.0, 27.0, F0, C0, 57.9, 58.0, WALL, 0, 4); for (let t = 15.2; t < 26.5; t += 2.5) sign('shelf_drug', 's', 57.89, t, t + 2.4, .2, 2.1, -1);
  I(14.9, 15.0, F0, C0, 44.0, 58.0, WALL, 0, 4); I(27.0, 27.1, F0, C0, 44.0, 58.0, WALL, 0, 4);
  // pasáž k bielemu priestoru s napoly otvorenou roletou
  W(26.7, 27.0, 44.0, 50.0, 0, WALL); W(29.0, 29.3, 44.0, 50.0, 0, WALL);
  W(25.7, 26.0, 50.0, 53.3, 0, 0xf1f1ef); W(30.5, 30.8, 50.0, 53.3, 0, 0xf1f1ef);
  W(26.0, 27.0, 49.9, 50.0, 0, 0xf1f1ef, 0); W(29.0, 30.5, 49.9, 50.0, 0, 0xf1f1ef, 0);
  I(26.0, 30.5, 1.35, C0, 53.0, 53.3, 0xf1f1ef, 0, 4); K.col(26.0, 30.5, F0, C0, 53.0, 53.3);
  M(26.6, 29.9, 1.35, 2.35, 52.92, 52.98, 0xbfc3c6, 9, 4); M(26.5, 30.0, 2.35, 2.6, 52.85, 53.0, 0xaeb2b5, 0, 4);
  I(26.6, 29.9, F0, 1.35, 53.2, 53.25, 0x141516, 0, 4);
  sign('notice', 's', 52.99, 25.8, 26.4, 1.4, 2.1, -1);
  // Dr. Max
  G('s', 44.0, 29.0, 33.0, 0, .02, 2.9, 0xb7bcc1, 1.0); G('s', 44.0, 33.0, 44.0, 0, .75, 2.9, 0xb7bcc1, 1.8);
  M(33.0, 44.0, F0, .75, 43.9, 43.95, 0x8d9296, 8, 4); K.col(33.0, 44.0, F0, .8, 43.9, 44.05);
  I(29.0, 44.0, 2.9, C0, 43.95, 44.05, 0xf4f4f2, 0, 4);
  sign('drmax', 's', 43.93, 34.0, 37.2, 2.93, 3.25, -1);
  for (const [a, b] of [[30.2, 30.32], [29.95, 30.57]]) L(a, b, a < 30 ? 1.9 : 1.69, a < 30 ? 2.27 : 2.47, 43.86, 43.9, [.25, 1.9, .45], 0, 0);
  floor(29.0, 44.0, 44.0, 54.0, 0, 0xf1f1ef, 13); ceil(29.0, 44.0, 44.0, 54.0, 0); P.lights(0, 29.0, 44.0, 44.0, 54.0);
  for (const t of [34.5, 37.0, 39.5]) { I(t - .03, t + .03, .8, 2.5, 44.25, 44.3, 0x222, 0, 0); L(t - .55, t + .55, 1.0, 2.6, 44.22, 44.25, [1.1, 1.1, 1.1], 0, 0); sign('drmax_screen', 's', 44.21, t - .55, t + .55, 1.0, 2.6, -1, true, 1.25); }
  I(29.3, 43.7, F0, 2.4, 53.4, 54.0, 0xf6f6f4, 0, 4); for (let t = 29.5; t < 43.3; t += 2.5) sign('shelf_pharma', 's', 53.39, t, t + 2.4, .3, 2.3, -1);
  I(32.0, 39.0, F0, 1.05, 49.8, 50.6, 0xf3f3f1, 0, 4); I(31.95, 39.05, 1.05, 1.09, 49.75, 50.65, 0x5ab14a, 0, 0);
  for (let k = 0; k < 3; k++) gondola('s', 45.5, 48.8, 31.0 + k * 3.5, 0, 1.6, 'shelf_pharma', 0xf6f6f4);
  I(28.9, 29.0, F0, C0, 44.0, 54.0, WALL, 0, 4); I(44.0, 44.1, F0, C0, 44.0, 54.0, WALL, 0, 4);
  // ---------------------------------------------------------------- chodba k eskalátorom: drevený obklad, WC, koniec chodby
  I(24.3, 46.0, F0, C0, 37.5, 37.52, WOOD, 11, 4); K.col(24.3, 46.0, F0, C0, 37.4, 37.5);
  M(29.6, 30.6, F0, 2.15, 37.52, 37.55, 0xd8dadc, 17, 4); sign('wc', 's', 37.56, 29.8, 30.4, 2.3, 2.6, 1);
  W(46.0, 46.3, 37.5, 44.0, 0, WALL); W(44.0, 46.3, 44.0, 44.2, 0, WALL); M(45.98, 46.0, F0, 2.15, 38.0, 39.0, 0xc9ccce, 17, 4);
  sign('kniha_aboard', 's', 38.0, 25.4, 26.0, F0, 1.1, 1); I(25.4, 26.0, F0, 1.1, 37.9, 37.98, 0x2a2a2a, 0, 4);
  L(45.98, 46.0, 2.6, 2.85, 40.6, 41.6, [1.4, 1.4, 1.4], 0, 0); sign('exit', 't', 45.97, 40.6, 41.6, 2.6, 2.85, -1, true, 1.6);
  // ================================================================ ESKALÁTORY a svetlík do poschodia
  priorEscalator(P, 39.95, 41.5, 1);
  priorEscalator(P, 41.7, 43.25, -1);
  // pod eskalátormi uzavretý priestor: bočné trojuholníky pod konštrukciou, schodovité kolízie hlboko pod pásom
  {
    const k = Math.tan(Math.PI / 6), t0 = 33.0 + 1.05 / k, t1 = 41.31, y1 = F1 - 1.05, E = 0xe6e6e2;
    for (const [s, d] of [[39.93, -1], [43.27, 1]]) {
      const T = [[t0, F0, s], [t1, F0, s], [t1, y1, s]], R = [[t1, F0, s], [43.6, F0, s], [43.6, C0, s], [t1, C0, s]];
      if (d > 0) { K.quad('int:in', T[0], T[1], T[2], T[2], E); K.quad('int:in', R[0], R[1], R[2], R[3], E); }
      else { K.quad('int:in', T[1], T[0], T[2], T[2], E); K.quad('int:in', R[1], R[0], R[3], R[2], E); }
    }
    I(43.58, 43.6, F0, C0, 39.93, 43.27, E, 0, 4);
    for (let t = t0; t < 43.6; t += 1) K.col(t, Math.min(t + 1, 43.6), F0, Math.min(C0, F0 + (t + 1 - t0) * k), 39.95, 43.25);
  }
  // hrana stropu okolo svetlíka
  I(34.0, 41.31, C0, F1, 39.25, 39.4, 0xe3e3df, 0, 0); I(34.0, 41.31, C0, F1, 43.8, 43.95, 0xe3e3df, 0, 0);
  I(33.85, 34.0, C0, F1, 39.25, 43.95, 0xe3e3df, 0, 0); I(41.31, 41.45, C0, 4.2, 39.4, 43.8, 0xe3e3df, 0, 0);
  // ================================================================ POSCHODIE
  floor(12.8, 34.0, 37.5, 47.0, 1, TZ1, 15);
  floor(34.0, 52.0, 34.0, 39.4, 1, TZ1, 15); floor(34.0, 52.0, 43.8, 50.0, 1, TZ1, 15); floor(41.31, 52.0, 39.4, 43.8, 1, TZ1, 15);
  ceil(12.8, 34.0, 37.5, 47.0, 1); ceil(34.0, 52.0, 34.0, 50.0, 1);
  P.lights(1, 12.8, 34.0, 37.5, 47.0); P.lights(1, 34.0, 52.0, 34.0, 50.0);
  for (const [t, s, y, c] of [[20, 42, 6.9, 0], [26, 39.5, 7.2, 1], [31, 45, 6.8, 0], [37.5, 41.6, 6.0, 1], [39, 37, 6.7, 0], [44, 45.5, 6.9, 1], [48.5, 38.5, 7.1, 0], [36, 47.5, 7.2, 1], [15.5, 39, 7.0, 1]]) priorStar(K, t, s, y, C1, c);
  priorTree(K, 47.6, 47.0, F1, 3.1);
  // zábradlie svetlíka (sklo, nerezové madlo)
  const rail = (axis, at, u0, u1) => {
    const y = F1, top = F1 + 1.05;
    if (axis === 's') { K.quad('glass:in', [u0, y + .08, at], [u1, y + .08, at], [u1, top - .06, at], [u0, top - .06, at], 0xffffff); M(u0, u1, top - .06, top, at - .04, at + .04, ST, 17, 0); M(u0, u1, y, y + .08, at - .03, at + .03, ST, 17, 4); K.col(u0, u1, y, top, at - .05, at + .05); for (let u = u0; u <= u1 + .01; u += (u1 - u0) / Math.max(1, Math.round((u1 - u0) / 1.2))) M(u - .02, u + .02, y, top, at - .03, at + .03, ST, 17, 4); }
    else { K.quad('glass:in', [at, y + .08, u1], [at, y + .08, u0], [at, top - .06, u0], [at, top - .06, u1], 0xffffff); M(at - .04, at + .04, top - .06, top, u0, u1, ST, 17, 0); M(at - .03, at + .03, y, y + .08, u0, u1, ST, 17, 4); K.col(at - .05, at + .05, y, top, u0, u1); for (let u = u0; u <= u1 + .01; u += (u1 - u0) / Math.max(1, Math.round((u1 - u0) / 1.2))) M(at - .03, at + .03, y, top, u - .02, u + .02, ST, 17, 4); }
  };
  rail('s', 39.4, 34.0, 41.31); rail('s', 43.8, 34.0, 41.31); rail('t', 34.0, 39.4, 43.8);
  rail('s', 39.42, 41.31, 41.9); rail('s', 43.78, 41.31, 41.9);
  // pás s nápismi nad eskalátormi (pri pohľade z prízemia)
  I(34.05, 34.15, F1 + 2.1, F1 + 2.6, 39.6, 43.6, 0xf7f7f8, 0, 0); sign('band1f', 't', 34.16, 39.6, 43.6, F1 + 2.1, F1 + 2.6, 1);
  // stojan s letákmi a reklamné áčko
  I(44.0, 44.45, F1, F1 + 1.5, 38.4, 39.0, 0x6cae3c, 0, 4); K.col(44.0, 44.45, F1, F1 + 1.5, 38.4, 39.0); I(44.45, 44.6, F1 + .4, F1 + 1.4, 38.45, 38.95, 0x58912f, 0, 0);
  sign('kniha_aboard', 's', 49.2, 39.5, 40.1, F1, F1 + 1.1, -1); I(39.5, 40.1, F1, F1 + 1.1, 49.21, 49.28, 0x2a2a2a, 0, 4);
  // ---------------------------------------------------------------- sever poschodia: PLANEO, Robel, banery PRIOR, prenájom, tehlová roleta
  floor(13.0, 26.0, 30.0, 37.5, 1, 0xdad6cf, 13); ceil(13.0, 26.0, 30.0, 37.5, 1); P.lights(1, 13.0, 26.0, 30.0, 37.5, .9);
  G('s', 37.5, 13.0, 15.4, 1, .02, 2.75); G('s', 37.5, 17.0, 20.0, 1, .02, 2.75); G('s', 37.5, 15.4, 17.0, 1, .02, 2.75, 0xb7bcc1, 1.6);
  G('s', 37.5, 20.0, 26.0, 1, .02, 2.75);
  I(13.0, 26.0, F1 + 2.75, C1, 37.45, 37.55, 0xf4f4f2, 0, 4);
  sign('planeo', 's', 37.56, 14.6, 18.4, F1 + 2.8, F1 + 3.3, 1, true, 1.2); sign('robel', 's', 37.56, 21.2, 24.8, F1 + 2.8, F1 + 3.3, 1, true, 1.2);
  W(19.95, 20.05, 30.0, 37.4, 1, WALL); I(13.0, 26.0, F1, C1, 30.0, 30.1, WALL, 0, 4);
  for (let k = 0; k < 2; k++) gondola('s', 31.5, 36.0, 15.0 + k * 2.6, 1, 1.5, 'shelf_tedi', 0xeeeeee);
  for (let t = 20.3; t < 25.6; t += 2.5) sign('shelf_shoes', 's', 30.11, t, t + 2.4, F1 + .2, F1 + 2.2, 1);
  gondola('s', 31.6, 36.0, 23.0, 1, 1.3, 'shelf_shoes', 0x3a3a3a);
  W(26.0, 34.0, 37.4, 37.5, 1, 0x1e2a5c); W(33.9, 34.0, 34.0, 37.5, 1, 0x1e2a5c);
  for (let t = 26.1; t < 33.8; t += 2.6) sign('prior_banner', 's', 37.51, t, t + 2.5, F1 + .2, F1 + 3.0, 1);
  W(34.0, 52.0, 33.9, 34.0, 1, 0x1e2a5c);
  for (let t = 34.1; t < 39.9; t += 2.9) sign('prior_banner', 's', 34.01, t, t + 2.8, F1 + .2, F1 + 3.0, 1);
  I(40.0, 46.0, F1, C1, 34.01, 34.03, 0xe8ecef, 0, 4); sign('prenajom', 's', 34.04, 41.5, 44.5, F1 + 1.1, F1 + 2.6, 1);
  for (const t of [40.0, 43.0, 46.0]) M(t - .03, t + .03, F1, C1, 34.0, 34.08, 0xb7bcc1, 17, 4);
  M(46.0, 52.0, F1, F1 + 2.9, 34.01, 34.05, 0xb4705c, 19, 4); M(46.0, 52.0, F1 + 2.9, F1 + 3.2, 34.0, 34.12, 0xa9adb1, 17, 4);
  // ---------------------------------------------------------------- TEDi (priechodný predný priestor)
  floor(52.0, 57.85, 30.0, 50.0, 1, 0xdcdcd8, 13); ceil(52.0, 57.85, 30.0, 50.0, 1); P.lights(1, 52.0, 57.85, 30.0, 50.0);
  G('t', 52.0, 34.0, 39.0, 1, .02, 2.75); G('t', 52.0, 43.0, 50.0, 1, .02, 2.75);
  I(51.95, 52.05, F1 + 2.75, C1, 34.0, 50.0, 0xf4f4f2, 0, 4);
  I(51.75, 51.95, F1 + 2.8, F1 + 3.35, 39.4, 42.6, 0x1d4f9f, 0, 0); sign('tedi', 't', 51.74, 40.25, 41.75, F1 + 2.8, F1 + 3.35, -1, true, 1.5);
  for (const s of [35.0, 45.5]) sign('window_poster', 't', 51.94, s, s + 1.3, F1 + .5, F1 + 2.4, -1);
  I(52.0, 57.85, F1, C1, 33.9, 34.0, WALL, 0, 4); K.col(52.0, 57.85, F1, C1, 33.9, 34.0); I(52.0, 57.85, F1, C1, 50.0, 50.1, WALL, 0, 4); K.col(52.0, 57.85, F1, C1, 50.0, 50.1);
  I(57.75, 57.85, F1, C1, 30.0, 50.0, WALL, 0, 4); K.col(57.75, 57.85, F1, C1, 34.0, 50.0);
  for (let s = 34.2; s < 49.6; s += 2.5) sign('shelf_tedi', 't', 57.74, s, s + 2.4, F1 + .2, F1 + 2.3, -1);
  gondola('t', 53.6, 56.6, 36.0, 1, 1.5, 'shelf_tedi'); gondola('t', 53.6, 56.6, 46.5, 1, 1.5, 'shelf_tedi'); gondola('t', 54.6, 56.6, 41.0, 1, 1.4, 'shelf_tedi');
  I(52.6, 53.4, F1, F1 + 1.0, 43.4, 45.4, 0xf0f0ee, 0, 4); K.col(52.6, 53.4, F1, F1 + 1.0, 43.4, 45.4); I(52.65, 53.35, F1 + 1.0, F1 + 1.4, 44.6, 45.2, 0x2b2d30, 0, 4);
  for (const s of [39.2, 42.8]) { M(52.2, 52.35, F1, F1 + 1.5, s - .1, s + .1, 0xd9dcdf, 17, 4); K.col(52.2, 52.35, F1, F1 + 1.5, s - .1, s + .1); }
  sign('erika', 't', 51.94, 44.2, 46.2, F1 + 2.8, F1 + 3.3, -1);
  // ---------------------------------------------------------------- juh poschodia: sinsay (matné sklo s kresbami), ERIKA, prázdna jednotka
  floor(14.0, 34.0, 47.0, 58.0, 1, 0xcbb89d, 13); ceil(14.0, 34.0, 47.0, 58.0, 1); P.lights(1, 14.0, 34.0, 47.0, 58.0);
  I(14.0, 28.0, F1 + .02, F1 + 2.75, 46.98, 47.04, 0xeef1f3, 0, 4); K.col(14.0, 28.0, F1, F1 + 2.75, 46.95, 47.07);
  for (let t = 14.1; t < 27.6; t += 2.8) sign('sinsay_decal', 's', 46.97, t, t + 2.7, F1 + .1, F1 + 2.7, -1);
  for (const t of [14.0, 16.8, 19.6, 22.4, 25.2, 28.0]) M(t - .03, t + .03, F1, F1 + 2.8, 46.92, 47.06, 0xb7bcc1, 17, 4);
  G('s', 47.0, 28.0, 32.0, 1, .02, 2.75, 0xb7bcc1, 1.0); G('s', 47.0, 32.0, 34.0, 1, .02, 2.75);
  I(14.0, 34.0, F1 + 2.75, C1, 46.95, 47.05, 0xf4f4f2, 0, 4);
  sign('sinsay_logo', 's', 46.93, 28.4, 31.6, F1 + 2.85, F1 + 3.3, -1, true, 1.6);
  sign('vypredaj', 's', 46.96, 32.3, 33.7, F1 + 1.2, F1 + 1.8, -1);
  W(12.8, 14.0, 46.9, 47.0, 1, WALL);
  for (let k = 0; k < 3; k++) { const t = 22 + k * 4; M(t - 1.2, t + 1.2, F1 + 1.55, F1 + 1.58, 51.0, 51.03, ST, 17, 0); sign('clothes', 's', 50.98, t - 1.2, t + 1.2, F1 + .3, F1 + 1.55, -1); sign('clothes', 's', 51.05, t - 1.2, t + 1.2, F1 + .3, F1 + 1.55, 1); }
  for (const t of [29.0, 31.2]) { K.cyl('int:in', t, F1, F1 + .05, 48.6, .18, 0xdddddd, 12); K.geo('int:in', new THREE.CapsuleGeometry(.17, .9, 4, 10).translate(t, F1 + 1.25, 48.6), 0xe7e2dc); K.geo('int:in', new THREE.SphereGeometry(.11, 10, 8).translate(t, F1 + 1.86, 48.6), 0xe7e2dc); }
  I(14.0, 34.0, F1, C1, 57.9, 58.0, WALL, 0, 4); for (let t = 14.2; t < 33.5; t += 2.5) sign('clothes', 's', 57.89, t, t + 2.4, F1 + .3, F1 + 2.2, -1);
  W(33.9, 34.0, 47.0, 50.0, 1, WALL);
  floor(34.0, 52.0, 50.0, 56.0, 1, 0xd6d3cd, 13); ceil(34.0, 52.0, 50.0, 56.0, 1); P.lights(1, 40.0, 48.0, 50.0, 56.0, .9);
  M(34.0, 40.0, F1, F1 + 2.9, 50.0, 50.05, 0xb8bcbf, 9, 4); M(34.0, 40.0, F1 + 2.9, C1, 49.98, 50.1, 0xe9e9e6, 0, 4); K.col(34.0, 40.0, F1, C1, 49.95, 50.1);
  G('s', 50.0, 40.0, 48.0, 1, .02, 2.75); I(40.0, 48.0, F1 + 2.75, C1, 49.95, 50.05, 0xf4f4f2, 0, 4);
  sign('erika', 's', 49.94, 42.5, 45.5, F1 + 2.8, F1 + 3.3, -1, true, 1.2);
  W(48.0, 52.0, 50.0, 50.1, 1, WALL); sign('citylight', 's', 49.99, 49.0, 50.2, F1 + .6, F1 + 2.4, -1);
  I(40.0, 48.0, F1, C1, 55.9, 56.0, WALL, 0, 4); for (let t = 40.2; t < 47.6; t += 2.5) sign('shelf_tedi', 's', 55.89, t, t + 2.4, F1 + .2, F1 + 2.2, -1);
  gondola('t', 41.0, 47.0, 53.0, 1, 1.5, 'shelf_tedi');
  // ---------------------------------------------------------------- západný koniec poschodia: výťah, VIVAX
  W(12.5, 12.8, 37.5, 41.0, 1, WALL, 0, F1 + 2.75, C1); G('t', 12.8, 37.6, 41.0, 1, .02, 2.75);
  floor(9.6, 12.8, 37.5, 41.0, 1, 0xcfcfcf, 13); ceil(9.6, 12.8, 37.5, 41.0, 1); P.lights(1, 9.6, 12.8, 37.5, 41.0, .8);
  for (const s of [38.0, 39.6]) { I(9.62, 9.7, F1 + 1.2, F1 + 2.0, s, s + 1.3, 0x111214, 0, 4); L(9.7, 9.71, F1 + 1.25, F1 + 1.95, s + .05, s + 1.25, [.5, .65, 1.0], 0, 0); }
  sign('vivax', 't', 12.9, 37.7, 40.9, F1 + 2.8, F1 + 3.3, 1);
  W(9.6, 12.8, 41.0, 44.0, 1, 0xcfd2d4);
  M(12.8, 12.84, F1, F1 + 2.25, 41.7, 43.3, 0xc4c8cb, 17, 4); M(12.84, 12.85, F1, F1 + 2.25, 42.49, 42.51, 0x6f7377, 0, 4);
  sign('vytah', 't', 12.86, 41.9, 43.1, F1 + 2.45, F1 + 2.75, 1);
  W(12.5, 12.8, 44.0, 47.0, 1, WALL);
  // ---------------------------------------------------------------- klenotnícky ostrovček KLENOTY IMPRESS
  {
    const t0 = 25.5, t1 = 31.0, s0 = 41.5, s1 = 45.5, y = F1;
    for (const [a, b, c, d] of [[t0, t1, s0, s0 + .6], [t0, t1, s1 - .6, s1], [t0, t0 + .6, s0, s1], [t1 - .6, t1, s0, s1]]) {
      I(a, b, y, y + .95, c, d, 0xc49a63, 11, 4); M(a, b, y + .95, y + .98, c, d, 0xdcd3c5, 17, 0);
      K.quad('glass:in', [a, y + 1.25, d], [b, y + 1.25, d], [b, y + 1.25, c], [a, y + 1.25, c], 0xffffff);
      L(a + .05, b - .05, y + .985, y + .99, c + .05, d - .05, [1.2, 1.1, .9], 0, 0);
      K.quad('int:in', [a + .05, y + .992, d - .05], [b - .05, y + .992, d - .05], [b - .05, y + .992, c + .05], [a + .05, y + .992, c + .05], 0xffffff, 0, 'jewel');
    }
    K.col(t0, t1, y, y + 1.25, s0, s1);
    K.geo('glass:in', new THREE.CylinderGeometry(.55, .55, 1.6, 6, 1, true).translate((t0 + t1) / 2, y + 1.0, (s0 + s1) / 2), 0xffffff);
    K.geo('int:in', new THREE.CylinderGeometry(.6, .6, .2, 6).translate((t0 + t1) / 2, y + 1.9, (s0 + s1) / 2), 0xc49a63);
    for (let k = 0; k < 4; k++) K.geo('lit:in', new THREE.CylinderGeometry(.42, .42, .02, 6).translate((t0 + t1) / 2, y + .35 + k * .4, (s0 + s1) / 2), [1.5, 1.35, 1.0]);
    I((t0 + t1) / 2 - 1.6, (t0 + t1) / 2 + 1.6, y + 2.6, y + 2.95, (s0 + s1) / 2 - .04, (s0 + s1) / 2 + .04, 0x1b1712, 0, 0);
    sign('klenoty', 's', (s0 + s1) / 2 - .045, (t0 + t1) / 2 - 1.55, (t0 + t1) / 2 + 1.55, y + 2.62, y + 2.93, -1, true, 1.3);
    sign('klenoty', 's', (s0 + s1) / 2 + .045, (t0 + t1) / 2 - 1.55, (t0 + t1) / 2 + 1.55, y + 2.62, y + 2.93, 1, true, 1.3);
    for (const t of [(t0 + t1) / 2 - 1.4, (t0 + t1) / 2 + 1.4]) M(t - .01, t + .01, y + 2.95, C1, (s0 + s1) / 2 - .01, (s0 + s1) / 2 + .01, 0x888, 17, 4);
  }
  // východ poschodia: núdzový východ nad TEDi a nad výťahom
  L(51.9, 51.92, F1 + 3.05, F1 + 3.3, 36.0, 37.0, [1.4, 1.4, 1.4], 0, 0); sign('exit', 't', 51.89, 36.0, 37.0, F1 + 3.05, F1 + 3.3, -1, true, 1.6);
  // fyzika: podlahy, strop prízemia/podlaha poschodia (bez svetlíka), strop poschodia
  K.col(8.8, 58.15, -.3, F0, 2.8, 64.6);
  K.col(8.8, 58.15, C0, F1, 2.8, 39.4); K.col(8.8, 58.15, C0, F1, 43.8, 64.6);
  K.col(8.8, 34.0, C0, F1, 39.4, 43.8); K.col(41.31, 58.15, C0, F1, 39.4, 43.8);
  K.col(8.8, 58.15, C1, 9.4, 2.8, 64.6);
}
// eskalátor stúpajúci na východ (t 33 → 41.31), dir 1 = hore, -1 = dole
function priorEscalator(P, s0, s1, dir) {
  const K = P.K, F0 = PRIOR.F0, F1 = PRIOR.F1, tF = 31.8, tA = 33.0, tB = 41.31, tT = 43.6, k = Math.tan(Math.PI / 6);
  const yAt = (t) => t <= tA ? F0 : t >= tB ? F1 : F0 + (t - tA) * k;
  const b0 = s0 + .28, b1 = s1 - .28, ST = 0xc6cacd;
  // schody (ryhované stupne)
  const n = Math.round((tB - tA) / .4), w = (tB - tA) / n;
  for (let i = 0; i < n; i++) {
    const a = tA + i * w, y = F0 + (i + 1) * w * k;
    K.box('imet:in', a, a + w, y - w * k - .02, y, b0, b1, 0x6d7174, 18, 4 | 16 | 32);
    K.box('imet:in', a + w - .03, a + w, y - .005, y + .002, b0, b1, 0xd6b21e, 0, 4 | 16 | 32);
  }
  // hrebeňové dosky a kryty strojovne
  for (const [a, b, y] of [[tF, tA, F0], [tB, tT, F1]]) { K.box('imet:in', a, b, y, y + .012, b0 - .02, b1 + .02, 0xb9bdc0, 17, 4); K.box('imet:in', dir > 0 === (y === F0) ? b - .04 : a, dir > 0 === (y === F0) ? b : a + .04, y, y + .016, b0, b1, 0xd6b21e, 0, 4); }
  // bočné opláštenie (nerez), sokle, sklo, gumové madlo
  const side = (s, out) => {
    const lo = (t) => Math.max(F0, yAt(t) - 1.05);
    const pts = [tF - .4, tA, tB, tT + .3];
    for (let i = 0; i < 3; i++) {
      const a = pts[i], b = pts[i + 1], ya = yAt(Math.max(a, tF)) + .15, yb = yAt(Math.min(b, tT)) + .15, la = i === 0 ? F0 : lo(a), lb = lo(b);
      const q = [[a, la, s], [b, lb, s], [b, yb, s], [a, ya, s]];
      if (out < 0) K.quad('imet:in', q[1], q[0], q[3], q[2], ST, 17); else K.quad('imet:in', q[0], q[1], q[2], q[3], ST, 17);
    }
  };
  side(s0, -1); side(s1, 1);
  for (const s of [s0, s1]) {
    const inner = s === s0 ? s0 + .2 : s1 - .2;
    // šikmé sklo a madlo
    const gp = [[tF - .2, F0], [tA, F0], [tB, F1], [tT + .1, F1]];
    for (let i = 0; i < 3; i++) {
      const [a, ya] = gp[i], [b, yb] = gp[i + 1];
      K.quad('glass:in', [a, ya + .17, inner], [b, yb + .17, inner], [b, yb + .92, inner], [a, ya + .92, inner], 0xffffff);
      K.rod('met:in', [a, ya + .95, inner], [b, yb + .95, inner], .045, 0x141414, 8, 0);
      K.box('imet:in', Math.min(a, b), Math.max(a, b), Math.min(ya, yb) + .05, Math.min(ya, yb) + .17, inner - .04, inner + .04, 0xb5b9bc, 17, 0);
    }
    for (const [t, y] of [[tF - .2, F0], [tT + .1, F1]]) K.geo('met:in', new THREE.TorusGeometry(.42, .045, 6, 12, Math.PI).rotateZ(t < tA ? Math.PI / 2 : -Math.PI / 2).translate(t, y + .53, inner), 0x141414, 0);
    // nálepky TEDi na skle a reklamný pás na opláštení
    for (const t of [35.0, 38.5]) { const y = yAt(t); K.quad('int:in', [t - .35, y + .35, inner + (s === s0 ? -.01 : .01)], [t + .35, y + .35 + .7 * k, inner + (s === s0 ? -.01 : .01)], [t + .35, y + 1.05 + .7 * k, inner + (s === s0 ? -.01 : .01)], [t - .35, y + 1.05, inner + (s === s0 ? -.01 : .01)], 0xffffff, 0, 'tedi_round', null, s !== s0); }
    const o = s === s0 ? -.006 : .006, ya = yAt(34.0), yb = yAt(40.5);
    if (s === s0 ? dir > 0 : dir < 0) {
      const q = [[34.0, ya - .5, s + o], [40.5, yb - .5, s + o], [40.5, yb + .05, s + o], [34.0, ya + .05, s + o]];
      if (s === s0) K.quad('int:in', q[1], q[0], q[3], q[2], 0xffffff, 0, 'stairs_ad'); else K.quad('int:in', q[0], q[1], q[2], q[3], 0xffffff, 0, 'stairs_ad');
    }
  }
  // fyzika: rampa (stredy stupňov) a šikmé bočnice
  K.ramp('t', tA, tB, b0 - .05, b1 + .05, F0 + .004, F1 + .004, .3, dir);
  for (const s of [s0 + .1, s1 - .1]) K.ramp('t', tA - .4, tB + .4, s - .1, s + .1, F0 + 1.0 - .4 * k, F1 + 1.0 + .4 * k, 1.25);
  K.col(tF - .45, tA, F0, F0 + 1.0, s0, s0 + .2); K.col(tF - .45, tA, F0, F0 + 1.0, s1 - .2, s1);
  K.col(tB, tT + .3, F1, F1 + 1.0, s0, s0 + .2); K.col(tB, tT + .3, F1, F1 + 1.0, s1 - .2, s1);
  P.escapes = P.escapes || []; P.escapes.push({ s0: b0, s1: b1, dir });
}
// vianočný stromček so žiarovkami a guľami
function priorTree(K, t, s, y0, h) {
  const rng = mulberry32(Math.round(t * 100 + s));
  K.geo('int:in', new THREE.CylinderGeometry(.42, .5, .35, 12).translate(t, y0 + .175, s), 0x7c1d22);
  K.geo('int:in', new THREE.CylinderGeometry(.07, .09, .5, 8).translate(t, y0 + .5, s), 0x4b3424);
  for (let i = 0; i < 6; i++) {
    const a = i / 6, r = (1 - a) * h * .36 + .15, hh = h * .3, y = y0 + .45 + a * h * .74;
    K.geo('int:in', new THREE.ConeGeometry(r, hh, 14).translate(t, y + hh / 2, s), pC(0x1f4a2a, .85 + rng() * .3), 0);
  }
  for (let i = 0; i < 70; i++) {
    const a = rng(), ang = rng() * Math.PI * 2, y = y0 + .5 + a * h * .86, r = ((1 - (a * .86 + .05)) * h * .36 + .1) * .92;
    if (i % 3) K.geo('lit:in', new THREE.SphereGeometry(.025, 5, 4).translate(t + Math.cos(ang) * r, y, s + Math.sin(ang) * r), [2.4, 2.0, 1.2]);
    else K.geo('imet:in', new THREE.SphereGeometry(.06, 8, 6).translate(t + Math.cos(ang) * r, y, s + Math.sin(ang) * r), [0xd9dde2, 0x2b4fa8, 0xf2f2f2][i % 3 === 0 ? (i / 3) % 3 : 0], 17);
  }
  K.geo('lit:in', new THREE.OctahedronGeometry(.13).translate(t, y0 + h + .12, s), [2.4, 2.1, 1.1]);
  K.col(t - .55, t + .55, y0, y0 + h, s - .55, s + .55);
}
// závesná 3D hviezda (strieborná alebo tmavomodrá) na lanku
function priorStar(K, t, s, y, ceilY, c) {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? .13 : .34; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: .04, bevelEnabled: true, bevelThickness: .07, bevelSize: .02, bevelSegments: 1 });
  g.translate(0, 0, -.02).rotateY((t * 7.3 + s) % 3).translate(t, y, s);
  K.geo('imet:in', g, c ? 0x24264f : 0xd5d9dd, 17);
  K.rod('imet:in', [t, y + .34, s], [t, ceilY, s], .004, 0xcccccc, 3, 0);
}
