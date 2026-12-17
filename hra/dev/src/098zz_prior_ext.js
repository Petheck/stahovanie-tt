// =====================================================================
//  OD PRIOR – exteriér: čelá, piliere s hlavicami, červené pásy, 3D písmená,
//  reklamy na streche, strieška vchodu, bankomaty, vonkajšie schodisko, strecha
// =====================================================================
// 3D písmená PRIOR (tučné geometrické písmo); dir 's' = čelo s = at (pohľad na juh), 't' = čelo t = at (pohľad na východ)
function priorLetters(K, key, text, start, y0, at, h, depth, col, axis) {
  const w = .21 * h, shapes = [];
  let u = 0;
  for (const ch of text) {
    const S = new THREE.Shape(), x = u;
    if (ch === 'P' || ch === 'R') {
      const r = .3 * h, cx = x + .36 * h, cy = h - r;
      S.moveTo(x, 0); S.lineTo(x + w, 0); S.lineTo(x + w, cy - r); S.lineTo(cx, cy - r);
      S.absarc(cx, cy, r, -Math.PI / 2, Math.PI / 2, false); S.lineTo(x, h); S.lineTo(x, 0);
      const H = new THREE.Path(); H.moveTo(x + w, cy - r + w); H.lineTo(cx, cy - r + w); H.absarc(cx, cy, r - w, -Math.PI / 2, Math.PI / 2, false); H.lineTo(x + w, h - w); H.lineTo(x + w, cy - r + w);
      S.holes.push(H); shapes.push(S);
      if (ch === 'R') { const L = new THREE.Shape(); L.moveTo(x + .3 * h, cy - r + .02 * h); L.lineTo(x + .52 * h, cy - r + .02 * h); L.lineTo(x + .74 * h, 0); L.lineTo(x + .5 * h, 0); L.lineTo(x + .3 * h, cy - r + .02 * h); shapes.push(L); }
      u += (ch === 'R' ? .76 : .68) * h;
    } else if (ch === 'I') {
      S.moveTo(x, 0); S.lineTo(x + w, 0); S.lineTo(x + w, h); S.lineTo(x, h); S.lineTo(x, 0); shapes.push(S); u += w;
    } else if (ch === 'O') {
      const rx = .46 * h, ry = .5 * h; S.absellipse(x + rx, ry, rx, ry, 0, Math.PI * 2, false);
      const H = new THREE.Path(); H.absellipse(x + rx, ry, rx - w * 1.05, ry - w * .95, 0, Math.PI * 2, true); S.holes.push(H); shapes.push(S); u += 2 * rx;
    }
    u += .13 * h;
  }
  const g = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: false, curveSegments: 14 });
  if (axis === 's') g.rotateY(Math.PI).translate(start, y0, at);
  else g.rotateY(-Math.PI / 2).translate(at, y0, start);
  K.geo(key, g, col, -1);
}
function priorExterior(P) {
  const K = P.K, rng = mulberry32(2412);
  const GREY = 0xc8cbcf, DARK = 0x4d5055, RED = 0xe0401f, BROWN = 0x7e2f27, BLUE = 0x2f62b8, ALU = 0x9ba1a7, CONC = 0xb3afa8;
  const H = 10.3, ROOF = 9.7;
  const B = (...a) => K.box('ext', ...a), M = (...a) => K.box('met', ...a);
  // ---------------------------------------------------------------- pilier s odstupňovanými hlavicami (na čele s alebo t)
  const pier = (axis, at, dir, u, w = 1, top = H + .3) => {
    const d = .5 * dir;
    const bx = (u0, u1, y0, y1, e) => axis === 's' ? B(u0, u1, y0, y1, at, at + d * e, DARK, 0, 4 | (dir < 0 ? 32 : 16)) : B(at, at + d * e, y0, y1, u0, u1, DARK, 0, 4 | (dir < 0 ? 2 : 1));
    bx(u - w / 2, u + w / 2, 0, top, 1);
    axis === 's' ? K.col(u - w / 2, u + w / 2, 0, top, Math.min(at, at + d), Math.max(at, at + d)) : K.col(Math.min(at, at + d), Math.max(at, at + d), 0, top, u - w / 2, u + w / 2);
    for (const [y0, y1, e, ww] of [[4.25, 5.0, 1.8, 1.4], [6.85, 7.8, 1.7, 1.3], [9.15, top + .02, 2, 1.5]]) bx(u - ww / 2, u + ww / 2, y0, y1, e);
    for (const [y0, y1] of [[4.25, 5.0], [6.85, 7.8]]) axis === 's' ? B(u - .72, u + .72, y0 - .04, y0, at, at + d * 1.86, 0x3c3f43, 0, 4 | (dir < 0 ? 32 : 16)) : B(at, at + d * 1.86, y0 - .04, y0, u - .72, u + .72, 0x3c3f43, 0, 4 | (dir < 0 ? 2 : 1));
  };
  // okno (nepriehľadné sklo s rámom) na čele
  const win = (axis, at, dir, u0, u1, y0, y1, glass = 0x2d2824, frame = 0xd9dcdf, lit = 0) => {
    const o = .02 * dir, f = .06;
    if (axis === 's') {
      if (lit) K.quad('lit', ...(dir < 0 ? [[u1, y0, at + o], [u0, y0, at + o], [u0, y1, at + o], [u1, y1, at + o]] : [[u0, y0, at + o], [u1, y0, at + o], [u1, y1, at + o], [u0, y1, at + o]]), lit);
      else M(u0, u1, y0, y1, at, at + o, glass, 0, 4 | (dir < 0 ? 32 : 16));
      for (const [a, b, c, d2] of [[u0 - f, u0, y0 - f, y1 + f], [u1, u1 + f, y0 - f, y1 + f], [u0, u1, y0 - f, y0], [u0, u1, y1, y1 + f]]) B(a, b, c, d2, at, at + o * 3, frame, 0, 4 | (dir < 0 ? 32 : 16));
      B(u0 - .1, u1 + .1, y0 - .1, y0 - .04, at, at + dir * .14, 0x9c9ea1, 0, 4 | (dir < 0 ? 32 : 16));
    } else {
      if (lit) K.quad('lit', ...(dir < 0 ? [[at + o, y0, u0], [at + o, y0, u1], [at + o, y1, u1], [at + o, y1, u0]] : [[at + o, y0, u1], [at + o, y0, u0], [at + o, y1, u0], [at + o, y1, u1]]), lit);
      else M(at, at + o, y0, y1, u0, u1, glass, 0, 4 | (dir < 0 ? 2 : 1));
      for (const [a, b, c, d2] of [[u0 - f, u0, y0 - f, y1 + f], [u1, u1 + f, y0 - f, y1 + f], [u0, u1, y0 - f, y0], [u0, u1, y1, y1 + f]]) B(at, at + o * 3, c, d2, a, b, frame, 0, 4 | (dir < 0 ? 2 : 1));
      B(at, at + dir * .14, y0 - .1, y0 - .04, u0 - .1, u1 + .1, 0x9c9ea1, 0, 4 | (dir < 0 ? 2 : 1));
    }
  };
  // vonkajší múr s kolíziou; vnútorná strana sa nekreslí (interiér má vlastné obklady)
  const wallS = (s, t0, t1, y0, y1, col, pat, dir) => { K.box('ext', t0, t1, y0, y1, dir < 0 ? s : s - .3, dir < 0 ? s + .3 : s, col, pat, 4 | (dir < 0 ? 32 : 16)); K.col(t0, t1, y0, y1, dir < 0 ? s : s - .3, dir < 0 ? s + .3 : s); };
  const wallT = (t, s0, s1, y0, y1, col, pat, dir) => { K.box('ext', dir < 0 ? t : t - .3, dir < 0 ? t + .3 : t, y0, y1, s0, s1, col, pat, 4 | (dir < 0 ? 2 : 1)); K.col(dir < 0 ? t : t - .3, dir < 0 ? t + .3 : t, y0, y1, s0, s1); };

  // ================================================================ SEVERNÉ ČELO (s = 2.8), vchod z A. Hlinku
  wallS(2.8, 9.1, 12.4, 0, 3.4, DARK, 0, -1);
  wallS(2.8, 13.6, 26.5, 2.95, 3.4, DARK, 0, -1);
  wallS(2.8, 26.5, 28.5, 0, 3.4, DARK, 0, -1);
  wallS(2.8, 9.1, 28.5, 3.4, 5.6, RED, 0, -1);
  B(9.1, 28.5, 3.4, 3.48, 2.66, 2.8, 0xb8361d, 0, 4 | 32); B(9.1, 28.5, 5.52, 5.6, 2.66, 2.8, 0xb8361d, 0, 4 | 32);
  B(9.1, 28.5, 3.48, 5.52, 2.68, 2.8, RED, 0, 1 | 2 | 4 | 8 | 32);
  wallS(2.8, 9.1, 28.5, 5.6, H, 0xc5c8cc, 0, -1);
  for (let t = 10.3; t < 28.5; t += 1.2) B(t - .006, t + .006, 5.6, H - .05, 2.795, 2.8, 0xa7abb0, 0, 4 | 32 | 1 | 2);
  priorLetters(K, 'lit', 'PRIOR', 23.2, 6.85, 2.78, 1.6, .14, [.28, .5, 1.45], 's');
  pier('s', 2.8, -1, 13.0, 1.2);
  // presklenie vchodu: rámy, dvere, nadsvetlík s nápismi
  const gl = (t0, t1, y0, y1, door = null) => K.quad('glass', [t1, y0, 2.86], [t0, y0, 2.86], [t0, y1, 2.86], [t1, y1, 2.86], 0xffffff, 0, null, door);
  for (const [a, b] of [[13.6, 16.3], [18.7, 21.5], [21.5, 26.5]]) { gl(a, b, .06, 2.32); K.col(a, b, 0, 2.95, 2.8, 3.0); }
  gl(13.6, 26.5, 2.4, 2.95);
  for (const t of [13.6, 14.95, 16.3, 18.7, 20.1, 21.5, 23.0, 24.5, 26.45]) M(t - .05, t + .05, 0, 2.95, 2.76, 2.92, BLUE, 0, 4);
  M(13.6, 26.5, 2.32, 2.4, 2.76, 2.92, BLUE, 0, 4); M(13.6, 26.5, 0, .06, 2.76, 2.92, BLUE, 0, 4);
  K.sign('lit', 'sinsay_small', 's', 2.75, 16.4, 17.45, 2.47, 2.88, -1, [1.3, 1.3, 1.3]);
  K.sign('lit', 'prior_small', 's', 2.75, 17.55, 18.6, 2.47, 2.88, -1, [1.3, 1.3, 1.3]);
  K.sign('ext', 'tedi_round', 's', 2.84, 19.0, 19.9, .9, 1.8, -1);
  K.sign('ext', 'window_poster', 's', 2.84, 14.0, 14.9, .35, 1.7, -1);
  K.sign('ext', 'notice', 's', 2.84, 19.95, 20.4, 1.2, 1.75, -1);
  // automatické posuvné dvere (dvere č. 1)
  for (const [a, b, dx] of [[16.3, 17.52, -1], [17.48, 18.7, 1]]) {
    const D = [dx, 0, 1];
    K.quad('glass', [b, .04, 2.97], [a, .04, 2.97], [a, 2.3, 2.97], [b, 2.3, 2.97], 0xffffff, 0, null, D);
    for (const [u0, u1, y0, y1] of [[a, a + .07, 0, 2.32], [b - .07, b, 0, 2.32], [a, b, 0, .1], [a, b, 2.24, 2.32]]) K.box('met', u0, u1, y0, y1, 2.93, 3.01, BLUE, 0, 4, D);
  }
  M(16.2, 18.8, 2.32, 2.55, 2.95, 3.12, 0x8d9399, 0, 4);
  K.vblock.push([16.2, 18.8, 0, 2.3, 2.5, 3.2]);
  // tmavá stena s bankomatom Tatra banky
  M(27.0, 27.95, .75, 2.0, 2.68, 2.8, 0x2a2c30, 0, 4 | 32);
  K.quad('lit', [27.78, 1.32, 2.67], [27.17, 1.32, 2.67], [27.17, 1.78, 2.67], [27.78, 1.78, 2.67], [.45, .75, 1.1]);
  M(27.12, 27.83, 1.05, 1.12, 2.5, 2.68, 0x56595e, 0, 4);
  K.sign('lit', 'tatra', 's', 2.66, 26.95, 28.0, 2.15, 2.65, -1, [1.2, 1.2, 1.2]);
  // východná časť severného čela: lamely, piliere, výklady s modrými rámami
  wallS(2.8, 28.5, 58.15, 3.6, H, GREY, 1, -1);
  wallS(2.8, 28.5, 58.15, 0, .45, 0x9fa3a7, 0, -1);
  wallS(2.8, 28.5, 58.15, 3.2, 3.6, 0xb6babe, 0, -1);
  for (const [a, b] of [[28.5, 29.0], [34.0, 35.0], [42.0, 43.0], [50.0, 51.0]]) wallS(2.8, a, b, .45, 3.2, DARK, 0, -1);
  for (const [a, b] of [[29.0, 34.0], [35.0, 42.0], [43.0, 50.0], [51.0, 57.6]]) {
    K.col(a, b, .45, 3.2, 2.8, 3.1);
    for (let t = a, k = 0; t < b - .1; t += (b - a) / Math.round((b - a) / 1.7), k++) {
      const t2 = Math.min(b, t + (b - a) / Math.round((b - a) / 1.7));
      M(t, t2, .45, 3.2, 2.86, 2.9, rng() < .3 ? 0x3a3936 : 0x26282b, 0, 4 | 32);
      M(t - .04, t + .04, .45, 3.2, 2.78, 2.86, BLUE, 0, 4);
    }
    M(a, b, 2.55, 2.62, 2.76, 2.86, BLUE, 0, 4);
  }
  K.sign('ext', 'graffiti1', 's', 2.75, 36.0, 38.2, .7, 1.8, -1);
  K.sign('ext', 'vypredaj', 's', 2.84, 44.0, 45.4, 1.2, 1.7, -1);
  for (const t of [34.5, 42.5, 50.5]) pier('s', 2.8, -1, t);
  // ================================================================ SV roh a VÝCHODNÉ ČELO (t = 58.15)
  B(57.65, 58.75, 0, H + .3, 2.3, 3.3, DARK, 0, 4);
  for (const [y0, y1, e] of [[4.25, 5.0, .45], [6.85, 7.8, .4], [9.15, H + .32, .5]]) B(57.65 - e * .2, 58.75 + e, y0, y1, 2.3 - e, 3.3 + e * .2, DARK, 0, 4);
  wallT(58.15, 3.3, 64.6, 3.6, ROOF, GREY, 1, 1);
  wallT(58.15, 3.3, 64.6, 0, .45, 0x9fa3a7, 0, 1);
  wallT(58.15, 3.3, 64.6, 3.2, 3.6, 0xb6babe, 0, 1);
  // prízemie: hnedé výklady, biele panely, grafity
  const bays = [[3.6, 8.6], [9.8, 14.8], [16.0, 21.0], [22.2, 27.2], [28.4, 33.4], [34.6, 39.6], [40.8, 45.8], [55.0, 60.0]];
  let last = 3.3;
  for (const [a, b] of bays) {
    if (a > last) wallT(58.15, last, a, .45, 3.2, 0xdfe1e2, 0, 1);
    K.col(57.85, 58.15, .45, 3.2, a, b);
    win('t', 58.15, 1, a + .1, b - .1, .5, 3.1, rng() < .5 ? 0x3b2f27 : 0x2f2a25, 0x8e9398);
    last = b;
  }
  wallT(58.15, last, 64.6, .45, 3.2, 0xdfe1e2, 0, 1);
  K.sign('ext', 'graffiti0', 't', 58.215, 22.4, 25.2, .9, 2.4, 1);
  K.sign('ext', 'graffiti2', 't', 58.215, 28.6, 31.0, .7, 2.0, 1);
  B(58.15, 58.2, .5, 2.9, 22.25, 27.15, 0xf2f2f0, 0, 4 | 1);
  B(58.15, 58.2, .5, 2.9, 28.45, 33.35, 0xf2f2f0, 0, 4 | 1);
  // klimatizačné jednotky
  for (const s of [17.2, 18.4]) { B(58.15, 58.5, 3.7, 4.42, s, s + .95, 0xe3e4e2, 0, 4); K.geo('met', new THREE.CylinderGeometry(.24, .24, .03, 14).rotateZ(Math.PI / 2).translate(58.51, 4.06, s + .45), 0x3a3c3e); }
  // červenohnedé zvislé pásy s parapetom a okná poschodia
  for (const s of [9.5, 15.0, 27.6, 33.0, 39.8, 44.6]) {
    B(58.15, 58.19, 4.6, 8.8, s - .35, s + .35, BROWN, 0, 4 | 1);
    B(58.15, 58.42, 4.3, 4.6, s - .5, s + .5, 0x9b9da0, 0, 1);
  }
  win('t', 58.15, 1, 19.6, 20.9, 5.0, 6.9, 0x3c4248, 0xe9eaeb);
  win('t', 58.15, 1, 21.2, 22.5, 5.0, 6.9, 0x3c4248, 0xe9eaeb);
  win('t', 58.15, 1, 24.0, 25.3, 5.0, 6.9, 0, 0xe9eaeb, [1.5, .95, .45]);
  win('t', 58.15, 1, 35.5, 36.8, 5.0, 6.9, 0x3c4248, 0xe9eaeb);
  // ================================================================ VONKAJŠIE SCHODISKO (východ), 4 ramená až na strechu
  priorStairs(P);
  // ================================================================ JV krídlo (3 podlažia), tehlová schodisková veža
  wallS(64.6, 58.15, 60.7, 0, H, GREY, 1, -1);
  wallT(60.7, 64.6, 77.9, 0, H, 0xcdd0d3, 1, 1);
  B(60.7, 62.3, 0, 11.4, 66.0, 69.2, 0x8a4b3b, 3, 4); K.col(60.7, 62.3, 0, 11.4, 66.0, 69.2);
  B(60.6, 62.4, 11.4, 11.55, 65.9, 69.3, 0x6f6f6d, 0, 4);
  win('t', 62.3, 1, 67.0, 68.2, 1.6, 2.6, 0x2c2a28, 0xb9bcbe); win('t', 62.3, 1, 67.0, 68.2, 5.6, 6.6, 0x2c2a28, 0xb9bcbe); win('t', 62.3, 1, 67.0, 68.2, 8.8, 9.8, 0x2c2a28, 0xb9bcbe);
  for (const y of [1.0, 4.2, 7.4]) for (const [a, b] of [[70.0, 72.6], [73.0, 75.6]]) win('t', 60.7, 1, a, b, y, y + 1.45, 0x30343a, 0xe5e6e7, rng() < .15 ? [1.3, .9, .5] : 0);
  for (const s of [70.6, 76.4]) { B(60.7, 60.74, 3.2, 8.6, s - .3, s + .3, BROWN, 0, 4 | 1); }
  // ================================================================ JUŽNÉ ČELO (s = 77.9) s rampou zásobovania
  wallS(77.9, 29.5, 60.7, 4.4, H, 0xcdd0d3, 1, 1);
  wallS(77.9, 29.5, 39.6, 0, 4.4, 0xcdd0d3, 1, 1);
  wallS(77.9, 45.2, 60.7, 0, 4.4, 0xcdd0d3, 1, 1);
  B(39.6, 45.2, 0, 4.2, 77.85, 77.9, 0x9fa4a8, 9, 4); K.col(39.6, 45.2, 0, 4.4, 77.6, 77.9);
  B(39.4, 45.4, 4.2, 4.4, 77.9, 78.05, 0x5f6265, 0, 4);
  B(38.6, 46.2, 0, 1.1, 77.9, 80.6, CONC, 2, 4); K.col(38.6, 46.2, 0, 1.1, 77.9, 80.6);
  for (const t of [38.3, 46.5]) { K.cyl('ext', t, 0, 1.05, 80.4, .1, 0xe1b51e, 10); K.col(t - .1, t + .1, 0, 1.05, 80.3, 80.5); }
  B(38.2, 46.6, 4.4, 4.65, 77.9, 80.9, 0x6b6e71, 0, 0);
  for (const y of [1.0, 4.4, 7.4]) for (let t = 31; t < 60; t += 3.4) { if (y < 4.6 && t > 37.5 && t < 47.5) continue; win('s', 77.9, 1, t, t + 2.4, y + (y > 4 ? .2 : 0), y + 1.45, 0x30343a, 0xe5e6e7, rng() < .08 ? [1.2, .85, .5] : 0); }
  // ================================================================ JZ prístavba (s 77.9–87.6, t 6.8–29.5)
  wallT(29.5, 77.9, 87.6, 0, H, 0xcdd0d3, 1, 1);
  wallS(87.6, 6.8, 29.5, 0, H, 0xcdd0d3, 1, 1);
  wallT(6.8, 74.7, 87.6, 0, H, 0xcdd0d3, 1, -1);
  wallS(74.7, 6.8, 8.8, 0, H, 0xcdd0d3, 1, -1);
  for (const y of [1.0, 4.4, 7.4]) {
    for (let t = 8.5; t < 28; t += 3.3) win('s', 87.6, 1, t, t + 2.3, y, y + 1.45, 0x30343a, 0xe5e6e7, rng() < .1 ? [1.25, .9, .5] : 0);
    for (let s = 76.2; s < 86.5; s += 3.4) win('t', 6.8, -1, s, s + 2.3, y, y + 1.45, 0x30343a, 0xe5e6e7);
  }
  M(29.5, 29.56, 0, 2.2, 80.0, 81.1, 0x5a5e62, 0, 4 | 1);
  B(29.5, 30.6, 2.25, 2.4, 79.8, 81.3, 0x77797b, 0, 0);
  // ================================================================ ZÁPADNÉ ČELO (t = 8.8)
  // vstupný blok: tmavosivý, červený pás s vianočnými cencúľmi, modrá oblúková strieška
  wallT(8.8, 29.2, 32.0, 0, 8.0, DARK, 0, -1);
  wallT(8.8, 36.0, 41.0, 2.75, 8.0, DARK, 0, -1);
  wallT(8.8, 32.0, 36.0, 2.75, 8.0, DARK, 0, -1);
  wallT(8.8, 36.0, 36.4, 0, 2.75, DARK, 0, -1);
  wallT(8.8, 40.6, 41.0, 0, 2.75, DARK, 0, -1);
  B(8.68, 8.8, 7.42, 8.0, 29.1, 41.0, RED, 0, 4 | 2); B(8.62, 8.8, 7.94, 8.04, 29.0, 41.05, 0xa8301a, 0, 2);
  wallT(9.6, 29.2, 41.0, 8.0, H, GREY, 1, -1);
  B(8.8, 9.6, 7.96, 8.02, 29.2, 41.0, 0x5d6064, 0, 4);
  // horný pás okien s nálepkami
  K.col(8.8, 9.1, 4.8, 6.7, 30.4, 40.6);
  win('t', 8.8, -1, 30.6, 40.4, 4.95, 6.65, 0xd9dde0, 0xf1f2f3);
  for (const s of [33.0, 35.6, 38.0]) B(8.76, 8.8, 4.95, 6.65, s - .04, s + .04, 0xf1f2f3, 0, 4 | 2);
  K.sign('ext', 'vivax', 't', 8.75, 30.9, 32.8, 5.1, 5.6, -1);
  // presklenie prízemia: bočné dvere, posuvné dvere (č. 2), výklady
  const glT = (s0, s1, y0, y1, at = 8.74, door = null) => K.quad('glass', [at, y0, s0], [at, y0, s1], [at, y1, s1], [at, y1, s0], 0xffffff, 0, null, door);
  glT(32.05, 33.15, .06, 2.7); glT(36.4, 40.6, .35, 2.7);
  for (const s of [32.0, 33.15, 36.0, 36.4, 38.5, 40.6]) M(8.7, 8.86, 0, 2.75, s - .045, s + .045, ALU, 0, 4);
  M(8.7, 8.86, 2.7, 2.78, 32.0, 40.6, ALU, 0, 4); M(8.7, 8.86, .3, .36, 36.4, 40.6, ALU, 0, 4);
  K.col(8.7, 9.0, 0, 2.75, 31.95, 33.2); K.col(8.7, 9.0, 0, 2.75, 36.0, 40.65);
  M(8.72, 8.78, 1.0, 1.1, 32.95, 33.05, 0xd0d3d6, 0, 4);
  for (const [a, b, ds] of [[33.2, 34.62, -1], [34.58, 36.0, 1]]) {
    const D = [0, ds, 2];
    glT(a, b, .04, 2.66, 8.66, D);
    for (const [u0, u1, y0, y1] of [[a, a + .07, 0, 2.7], [b - .07, b, 0, 2.7], [a, b, 0, .1], [a, b, 2.6, 2.7]]) K.box('met', 8.62, 8.7, y0, y1, u0, u1, ALU, 0, 4, D);
  }
  K.vblock.push([8.0, 9.4, 0, 2.6, 33.1, 36.1]);
  K.sign('ext', 'tedi_round', 't', 8.7, 38.6, 39.5, 1.7, 2.55, -1);
  K.sign('ext', 'sinsay_small', 't', 8.7, 36.7, 38.3, 2.05, 2.45, -1);
  K.sign('ext', 'lidl_poster', 't', 8.7, 39.7, 40.45, .5, 1.6, -1);
  K.sign('ext', 'priorbar', 't', 8.7, 36.6, 37.3, .45, 1.5, -1);
  K.sign('ext', 'window_poster', 't', 8.7, 32.25, 32.95, .6, 1.7, -1);
  // oblúková strieška (modrý plech, biely podhľad) s nápisom PRIOR a svetlami
  {
    const prof = [], N = 12;
    for (let i = 0; i <= N; i++) { const a = i / N; prof.push([8.8 - 2.25 * a, 3.42 + .42 * Math.sin(a * Math.PI * .82) - .5 * a * a]); }
    for (let i = 0; i < N; i++) {
      const [t0, y0] = prof[i], [t1, y1] = prof[i + 1];
      K.quad('met', [t0, y0, 31.7], [t0, y0, 37.3], [t1, y1, 37.3], [t1, y1, 31.7], 0x2d6db5);
      K.quad('ext', [t1, y1 - .06, 31.7], [t1, y1 - .06, 37.3], [t0, y0 - .06, 37.3], [t0, y0 - .06, 31.7], 0xe9ebec);
    }
    for (const s of [31.7, 37.3]) for (let i = 0; i < N; i++) {
      const [t0, y0] = prof[i], [t1, y1] = prof[i + 1];
      const q = s < 34 ? [[t1, y1 - .08, s], [t0, y0 - .08, s], [t0, y0, s], [t1, y1, s]] : [[t0, y0 - .08, s], [t1, y1 - .08, s], [t1, y1, s], [t0, y0, s]];
      K.quad('met', ...q, 0x2d6db5);
    }
    const [te, ye] = prof[N]; M(te - .05, te + .02, ye - .22, ye, 31.7, 37.3, 0x2a63a8, 0, 0);
    K.sign('lit', 'prior_box', 't', 8.72, 33.3, 35.9, 2.82, 3.28, -1, [1.25, 1.25, 1.25]);
    for (const s of [32.6, 36.4]) K.quad('lit', [7.55, 3.25, s - .12], [7.55, 3.25, s + .12], [7.31, 3.25, s + .12], [7.31, 3.25, s - .12], [2.2, 2.1, 1.9]);
  }
  // lekáreň: zelený kríž (dvojstranná tabuľa) a modrá tabuľka banky
  M(7.95, 8.8, 4.0, 4.08, 40.85, 40.95, 0x55595d, 0, 0);
  for (const [a, b, c, d] of [[7.55, 7.85, 3.55, 4.55], [7.2, 8.2, 3.9, 4.2]]) K.box('lit', a, b, c, d, 40.86, 40.94, [.25, 1.7, .4], 0, 0);
  K.sign('ext', 'slsp', 't', 8.74, 40.65, 41.15, 3.0, 3.32, -1);
  // hlavná západná stena: svetlosivá, písmená PRIOR na atike, výklenok, AlzaBox
  wallT(8.8, 41.0, 74.7, 0, H, 0xc9ccd0, 0, -1);
  for (let s = 42.2; s < 74.7; s += 1.2) B(8.795, 8.8, .4, H - .05, s - .006, s + .006, 0xa9adb1, 0, 4 | 2 | 16 | 32);
  priorLetters(K, 'lit', 'PRIOR', 43.6, 8.7, 8.78, 1.05, .12, [.28, .5, 1.45], 't');
  B(8.5, 8.8, .6, 9.9, 52.9, 53.6, 0x393b3e, 0, 4 | 2); B(8.35, 8.8, 9.6, 9.75, 52.95, 53.55, 0xe5e5e5, 0, 0);
  {
    const a0 = 44.0, a1 = 47.6;
    B(8.05, 8.8, 0, 2.05, a0, a1, 0xd5d8db, 0, 4); K.col(8.05, 8.8, 0, 2.05, a0, a1);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) B(8.04, 8.05, .15 + j * .44, .55 + j * .44, a0 + .1 + i * .58, a0 + .62 + i * .58, rng() < .5 ? 0xc4c8cc : 0xbcc0c5, 0, 4 | 2);
    K.sign('ext', 'alzabox', 't', 8.03, a0 + .35, a1 - .35, 2.08, 2.5, -1);
    B(7.95, 8.8, 2.05, 2.12, a0 - .05, a1 + .05, 0x2b3d63, 0, 0);
    K.quad('lit', [8.035, 1.1, 46.1], [8.035, 1.1, 46.6], [8.035, 1.45, 46.6], [8.035, 1.45, 46.1], [.6, .8, 1.1]);
  }
  K.cyl('ext', 8.25, 0, .95, 48.4, .3, 0x8f9498, 14, 0, .32); K.col(7.95, 8.55, 0, .95, 48.1, 48.7);
  for (const s of [58.5, 64.5, 70.0]) win('t', 8.8, -1, s, s + 1.6, 5.5, 6.7, 0x30343a, 0xe1e2e3);
  M(8.74, 8.8, 0, 2.2, 61.0, 62.1, 0x5c6064, 0, 4 | 2);
  // ================================================================ SEVERNÝ BLOK (t -0.3…9.1, s 0…32) a prístavok 365
  wallT(-.3, 2.8, 32.0, 0, 8.7, DARK, 0, -1);
  B(-.42, -.3, 8.6, 9.4, 2.7, 32.1, 0xd23c28, 0, 4 | 2); B(-.46, -.3, 9.36, 9.46, 2.65, 32.1, 0xa53021, 0, 2);
  wallT(-.3, 2.8, 32.0, 8.7, 9.4, DARK, 0, -1);
  wallS(32.0, -.3, 4.9, 0, 9.4, DARK, 0, 1);
  wallT(4.9, 29.2, 32.0, 0, 9.4, DARK, 0, 1);
  wallS(29.2, 4.9, 8.8, 0, 9.4, DARK, 0, 1);
  B(-.3, 4.9, 8.6, 9.4, 32.0, 32.12, 0xd23c28, 0, 4 | 16); B(4.9, 8.8, 8.6, 9.4, 29.2, 29.32, 0xd23c28, 0, 4 | 16);
  wallS(2.8, -.3, 9.1, 4.7, 9.4, DARK, 0, -1);
  B(-.3, 9.1, 8.6, 9.4, 2.68, 2.8, 0xd23c28, 0, 4 | 32);
  // pole 3D dlaždíc (zaoblené štvorce) na západnej stene
  B(-.36, -.3, .85, 7.75, 14.4, 29.6, 0x55595e, 0, 4 | 2);
  for (let i = 0; i < 23; i++) for (let j = 0; j < 10; j++) {
    const s = 14.62 + i * .64, y = 1.0 + j * .67, v = .94 + rng() * .1;
    K.box('ext', -.43, -.36, y, y + .6, s, s + .58, pC(0x5a5e63, v), 0, 4 | 2);
    B(-.45, -.43, y + .04, y + .56, s + .04, s + .54, pC(0x5c6065, v), 0, 4 | 2);
  }
  win('t', -.3, -1, 3.4, 6.6, 6.3, 7.8, 0xd6dadd, 0xeceeef); win('t', -.3, -1, 8.2, 11.4, 6.3, 7.8, 0x353a40, 0xeceeef);
  M(-.36, -.3, 0, 2.15, 6.4, 7.5, 0x56595d, 0, 4 | 2);
  // vianočné cencúle pod červenými pásmi
  const icicles = (axis, at, u0, u1, y) => {
    for (let u = u0; u < u1; u += .16) {
      const l = .12 + rng() * .32;
      if (axis === 't') K.box('lit', at - .02, at, y - l, y, u, u + .025, [1.8, 1.75, 1.6], 0, 12);
      else K.box('lit', u, u + .025, y - l, y, at - .02, at, [1.8, 1.75, 1.6], 0, 12);
    }
  };
  icicles('t', -.43, 3.0, 32.0, 8.6); icicles('t', 8.66, 29.3, 40.9, 7.42);
  // reklamy na streche: oceľový rám a tri svetelné boxy otočené na parkovisko
  for (const [s, name] of [[17.6, 'tedi'], [21.6, 'sinsay'], [25.6, 'lidl']]) {
    K.box('ext', .3, .72, 9.55, 12.15, s - 1.32, s + 1.32, 0x2b2d30, 0, 4);
    K.sign('lit', name, 't', .28, s - 1.25, s + 1.25, 9.62, 12.08, -1, [1.45, 1.45, 1.45]);
    for (const ds of [-.9, .9]) { M(.75, .85, 9.0, 12.0, s + ds - .05, s + ds + .05, 0x4a4d50, 0, 4); K.rod('met', [.8, 9.0, s + ds], [2.6, 9.0, s + ds - .2], .04, 0x4a4d50); K.rod('met', [.8, 11.6, s + ds], [2.6, 9.0, s + ds], .035, 0x4a4d50); }
  }
  M(.75, .85, 10.8, 10.9, 16.0, 27.2, 0x4a4d50, 0, 0);
  // prístavok 365: tmavý, červený pás, zelená tabuľa, bankomat, presklené dvere
  B(-.3, 9.1, 0, 4.7, 0, 2.8, 0x4a4d52, 0, 4 | 32); K.col(-.3, 9.1, 0, 4.7, 0, 2.8);
  B(-.32, 9.12, 4.4, 4.72, -.04, 2.8, 0xc93a26, 0, 4 | 32);
  B(-.32, 9.12, 4.72, 4.8, -.06, 2.8, 0x6a6d70, 0, 4);
  K.sign('lit', 'b365', 's', -.03, 3.7, 5.5, 3.05, 4.05, -1, [1.25, 1.25, 1.25]);
  M(6.3, 7.45, .75, 2.05, -.03, 0, 0x2b2d31, 0, 4 | 32);
  K.quad('lit', [7.25, 1.35, -.035], [6.5, 1.35, -.035], [6.5, 1.85, -.035], [7.25, 1.85, -.035], [.45, .9, .6]);
  K.sign('lit', 'b365', 's', -.035, 6.55, 7.2, 2.1, 2.42, -1, [1.1, 1.1, 1.1]);
  K.quad('glass', [2.4, .05, -.02], [1.0, .05, -.02], [1.0, 2.3, -.02], [2.4, 2.3, -.02], 0xffffff);
  K.quad('lit', [2.35, .1, .05], [1.05, .1, .05], [1.05, 2.25, .05], [2.35, 2.25, .05], [.55, .55, .5]);
  for (const t of [.97, 1.7, 2.43]) M(t - .04, t + .04, 0, 2.35, -.06, .02, 0x8d9399, 0, 4);
  M(.97, 2.43, 2.3, 2.38, -.06, .02, 0x8d9399, 0, 4);
  // ================================================================ STRECHY a atiky
  const roof = (t0, t1, s0, s1, y) => { B(t0, t1, y - .3, y, s0, s1, 0x5d6064, 6, 4 | 1 | 2 | 16 | 32); K.col(t0, t1, y - .3, y, s0, s1); };
  roof(9.1, 58.15, 2.8, 64.6, ROOF); roof(9.1, 60.7, 64.6, 77.9, ROOF); roof(6.8, 29.5, 77.9, 87.6, ROOF); roof(8.8, 9.1, 29.2, 74.7, ROOF);
  roof(-.3, 4.9, 2.8, 32.0, 8.9); roof(4.9, 9.1, 2.8, 29.2, 8.9); roof(-.3, 9.1, 0, 2.8, 4.7);
  wallT(9.1, 2.8, 29.2, 8.9, H, GREY, 1, -1);
  const parS = (s, t0, t1, top = H) => { B(t0, t1, ROOF, top, s - .15, s + .15, 0xb9bcc0, 0, 4); B(t0, t1, top, top + .06, s - .2, s + .2, 0x8e9295, 0, 4); K.col(t0, t1, ROOF, top, s - .15, s + .15); };
  const parT = (t, s0, s1, top = H) => { B(t - .15, t + .15, ROOF, top, s0, s1, 0xb9bcc0, 0, 4); B(t - .2, t + .2, top, top + .06, s0, s1, 0x8e9295, 0, 4); K.col(t - .15, t + .15, ROOF, top, s0, s1); };
  parS(2.95, 9.1, 58.0); parT(57.95, 3.1, 46.8); parT(57.95, 49.2, 64.4); parS(64.75, 58.1, 60.6); parT(60.55, 64.9, 77.7);
  parS(77.75, 29.5, 60.5); parT(29.65, 77.9, 87.4); parS(87.45, 6.9, 29.5); parT(6.95, 74.9, 87.4); parT(8.95, 41, 74.7);
  // vybavenie strechy: strojovňa výťahu, klimatizácie, svetlík, výlez
  B(9.6, 12.8, ROOF, 11.7, 41.0, 44.0, 0xbfc2c5, 0, 4); K.col(9.6, 12.8, ROOF, 11.7, 41.0, 44.0); B(9.5, 12.9, 11.7, 11.82, 40.9, 44.1, 0x77797c, 0, 4);
  for (const [t, s] of [[20, 12], [24, 12], [36, 20], [44, 30], [30, 52], [48, 58], [18, 70]]) {
    B(t, t + 2.2, ROOF, ROOF + 1.15, s, s + 1.1, 0xdadcdd, 0, 4); K.col(t, t + 2.2, ROOF, ROOF + 1.15, s, s + 1.1);
    K.geo('met', new THREE.CylinderGeometry(.36, .36, .04, 16).translate(t + .6, ROOF + 1.17, s + .55), 0x3a3c3e);
    K.geo('met', new THREE.CylinderGeometry(.36, .36, .04, 16).translate(t + 1.6, ROOF + 1.17, s + .55), 0x3a3c3e);
  }
  B(33.6, 44.0, ROOF, ROOF + .55, 39.2, 44.0, 0xa9adb1, 0, 4); K.col(33.6, 44.0, ROOF, ROOF + .55, 39.2, 44.0);
  for (let t = 34.2; t < 43.6; t += 1.3) K.quad('met', [t, ROOF + .56, 43.6], [t + 1.1, ROOF + .56, 43.6], [t + 1.1, ROOF + 1.1, 41.6], [t, ROOF + 1.1, 41.6], 0x8fa6b4);
  for (const [t, s] of [[52, 8], [26, 40], [50, 70]]) { K.cyl('met', t, ROOF, ROOF + .9, s, .18, 0xaeb2b6, 10); }
  // zvody a odkvapy na fasádach
  for (const s of [3.6, 31.0, 63.9]) { K.cyl('met', 58.32, 0, ROOF + .1, s, .055, 0x8f9499, 8); K.col(58.2, 58.45, 0, 3, s - .1, s + .1); }
  for (const t of [29.2, 57.4]) K.cyl('met', t, 0, ROOF + .1, 2.63, .055, 0x8f9499, 8);
}
// vonkajšie betónové schodisko pri východnom čele (s 46–56, t 58.15–62.9)
function priorStairs(P) {
  const K = P.K, CO = 0xcfccc4, RAIL = 0x8a8e91;
  const tA = [58.45, 60.45], tB = [60.85, 62.85];
  const flights = [[tB, 49.0, 53.6, 0, 2.45], [tA, 53.6, 49.0, 2.45, 4.9], [tB, 49.0, 53.6, 4.9, 7.35], [tA, 53.6, 49.0, 7.35, 9.8]];
  for (const [[t0, t1], sA, sB, yA, yB] of flights) {
    const n = 14, dir = sB > sA ? 1 : -1, run = Math.abs(sB - sA), tr = run / n, rs = (yB - yA) / n;
    for (let i = 0; i < n; i++) {
      const s0 = sA + dir * i * tr, s1 = s0 + dir * tr, y1 = yA + (i + 1) * rs;
      K.box('ext', t0, t1, y1 - rs - .02, y1, s0, s1, pC(CO, .93 + .1 * (i % 2)), 2, 4);
    }
    // spodná doska ramena (šikmá)
    const th = .22;
    K.quad('ext', [t1, yA - th, sA], [t0, yA - th, sA], [t0, yB - th, sB], [t1, yB - th, sB], 0xb9b6ae, 2, null, null);
    K.quad('ext', [t0, yA - th, sA], [t1, yA - th, sA], [t1, yB - th, sB], [t0, yB - th, sB], 0xb9b6ae, 2);
    const sLo = Math.min(sA, sB), sHi = Math.max(sA, sB), yLo = dir > 0 ? yA : yB, yHi = dir > 0 ? yB : yA;
    K.ramp('s', sLo, sHi, t0, t1, (dir > 0 ? yA : yB) - rs / 2, (dir > 0 ? yB : yA) - rs / 2, .3);
    // plné betónové zábradlie na vonkajšej strane, rúrkové pri stene
    const outer = t1 > 61.5;
    if (outer) {
      const g = new THREE.BufferGeometry(), y0a = yLo - .25, y0b = yHi - .25, ta = t1 - .02, tb = t1 + .16;
      const V = [[ta, y0a, sLo], [tb, y0a, sLo], [tb, y0b, sHi], [ta, y0b, sHi], [ta, yLo + 1.05, sLo], [tb, yLo + 1.05, sLo], [tb, yHi + 1.05, sHi], [ta, yHi + 1.05, sHi]];
      const F = [[1, 2, 6, 5], [3, 0, 4, 7], [4, 5, 6, 7], [0, 3, 2, 1], [0, 1, 5, 4], [2, 3, 7, 6]];
      for (const f of F) K.quad('ext', V[f[0]], V[f[1]], V[f[2]], V[f[3]], 0xdedbd3, 2);
      K.col(t1 - .02, t1 + .16, yLo, yHi + 1.05, sLo, sHi);
    } else {
      for (const k of [0, 1]) K.rod('met', [t0 + .08, yLo + .95 - k * .45, sLo], [t0 + .08, yHi + .95 - k * .45, sHi], .025, RAIL);
    }
  }
  // podesty: L1, L3 na juhu (s 53.6–55.6), L2 a horná na severe (s 46.8–49.0)
  for (const [s0, s1, y] of [[53.6, 55.6, 2.45], [46.8, 49.0, 4.9], [53.6, 55.6, 7.35], [46.8, 49.0, 9.8]]) {
    K.box('ext', 58.15, 62.85, y - .25, y, s0, s1, 0xc9c6be, 2, 0); K.col(58.15, 62.85, y - .25, y, s0, s1);
    const se = s0 > 50 ? s1 : s0;
    for (const k of [0, 1]) K.rod('met', [58.3, y + 1.0 - k * .5, se], [62.85, y + 1.0 - k * .5, se], .028, RAIL);
    for (let t = 58.6; t < 62.9; t += 1.05) K.rod('met', [t, y, se], [t, y + 1.0, se], .022, RAIL);
    K.rod('met', [62.85, y + 1.0, s0], [62.85, y + 1.0, s1], .028, RAIL);
    K.col(62.75, 62.95, y, y + 1.05, s0, s1); K.col(58.15, 62.95, y, y + 1.05, se - .08, se + .08);
  }
  // nosná stena medzi ramenami a masívny pilier s grafitmi
  K.box('ext', 60.45, 60.85, 0, 10.6, 49.0, 53.6, 0xd6d3cb, 2, 4); K.col(60.45, 60.85, 0, 10.6, 49.0, 53.6);
  K.box('ext', 61.0, 63.35, 0, 8.4, 45.6, 46.5, 0xd9d6ce, 2, 4); K.col(61.0, 63.35, 0, 8.4, 45.6, 46.5);
  K.box('ext', 58.15, 63.35, 7.9, 8.4, 45.6, 46.8, 0xd9d6ce, 2, 4);
  K.sign('ext', 'graffiti0', 't', 63.37, 45.62, 46.48, 1.2, 3.6, 1);
  K.sign('ext', 'graffiti1', 's', 45.58, 61.1, 63.25, 1.0, 3.2, -1);
  K.sign('ext', 'graffiti2', 't', 63.03, 49.2, 53.4, .9, 2.6, 1);
  K.sign('ext', 'graffiti0', 't', 63.03, 49.6, 53.2, 5.6, 7.0, 1);
  for (const [s, y] of [[54.6, 2.45], [47.9, 4.9], [54.6, 7.35]]) { K.box('met', 58.12, 58.2, y, y + 2.1, s - .5, s + .5, 0x5b5f63, 0, 4 | 1); }
  // otvor v atike pre výstup na strechu
  K.col(57.8, 58.15, 9.7, 9.8, 46.8, 49.2);
}
