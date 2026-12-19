// =====================================================================
//  OD PRIOR – parkovisko podľa obslužných ciest mapy (asfalt mesta so
//  záplatami a prasklinami, ošúchané čiary, ostrovčeky s lampami, kolmé
//  státia), chodníky a spevnené plochy okolo budovy, drobný mobiliár
// =====================================================================
function priorLot(P) {
  const K = P.K, g = P.g, city = g.city, rng = mulberry32(5512), L = PRIOR.lot, A = L.A;
  const AY = .062, SW = .11, CONC = 0xaaa69d, PAVE = 0xc9c5bb, BRICK = 0x9c8076, yaw = PRIOR.ang - Math.PI / 2;
  // ---------------------------------------------------------------- asfalt: materiál mestských ciest (atribúty rd = naprieč, pozdĺž, polovica šírky)
  const pos = [], uv = [], rd = [], wr = [], ix = [];
  const asph = (t0, t1, s0, s1, axis = null, c = 0, seed = .42) => {
    const b = pos.length / 3;
    for (const [t, s] of [[t0, s1], [t1, s1], [t1, s0], [t0, s0]]) {
      pos.push(t, AY, s); uv.push(t / 8, s / 8);
      // pruhy: dve vyjazdené koľaje 1,56 m od osi, bez okrajov a poklopov; plochy státí: rovný asfalt
      if (axis === 't') rd.push((s - c) * .5, t, 2.39); else if (axis === 's') rd.push((t - c) * .5, s, 2.39); else rd.push(1.6, t, 3);
      wr.push(seed, 0);
    }
    ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  // okružné cesty, pruhy, južná cesta s vjazdom zo Žilinskej (pokračuje k rampe na juhu budovy)
  asph(-83.2, -77.2, 28.6, 91.3, 's', L.TW, .4);
  asph(-16.3, -10.3, 28.6, 91.3, 's', L.TE, .4);
  for (let k = 0; k < 4; k++) asph(-77.2, -16.3, A[k] - 3, A[k] + 3, 't', A[k], .4);
  asph(-98, 64, 91.3, 97.9, 't', A[4], .37);
  // dvojité rady státí s otvormi pre trávnaté ostrovčeky na koncoch
  for (let k = 0; k < 4; k++) {
    const s0 = A[k] + 3, s1 = A[k + 1] - 3, i0 = A[k] + 3.5, i1 = A[k + 1] - 3.5, sd = .45 + k * .02;
    asph(-77.2, -16.3, s0, i0, null, 0, sd); asph(-77.2, -16.3, i1, s1, null, 0, sd);
    asph(-77.2, -76.7, i0, i1, null, 0, sd); asph(-74.6, -18.9, i0, i1, null, 0, sd); asph(-16.8, -16.3, i0, i1, null, 0, sd);
  }
  // kolmé státia pri budove, plochy pred severným čelom, pozdĺž východného čela a pri rampe
  asph(-10.3, -5.3, 41.5, 87.6, null, 0, .47);
  asph(9.1, 64, -6.3, 2.8, null, 0, .5); asph(-.3, 9.1, -6.3, 0, null, 0, .5); asph(-6, -.3, -6.3, -5.2, null, 0, .5);
  asph(58.15, 64, 2.8, 64.6, null, 0, .44); asph(60.7, 64, 64.6, 77.9, null, 0, .44); asph(29.5, 64, 77.9, 91.3, null, 0, .44);
  {
    const geo = new THREE.BufferGeometry(), nrm = pos.map((_, i) => i % 3 === 1 ? 1 : 0);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('rd', new THREE.Float32BufferAttribute(rd, 3));
    geo.setAttribute('wear', new THREE.Float32BufferAttribute(wr, 2));
    geo.setIndex(ix); geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, city.mats.road); m.name = 'Prior parkovisko';
    m.receiveShadow = true; m.renderOrder = 1; P.root.add(m); P.lotMesh = m;
  }
  // ---------------------------------------------------------------- chodníky, námestíčko pri vchode, obrubníky
  const top = (t0, t1, s0, s1, col = PAVE, pat = 5, y = SW) => K.box('ext', t0, t1, y - .1, y, s0, s1, col, pat, 1 | 2 | 4 | 16 | 32);
  const curb = (t0, t1, s0, s1, h = .14) => K.box('ext', t0, t1, 0, h, s0, s1, CONC, 2, 4);
  top(-10.3, -.3, 26.6, 32); top(-10.3, 8.8, 32, 41.5); top(4.9, 8.8, 29.2, 32);
  top(-5.3, 8.8, 41.5, 74.7); top(-5.3, 6.8, 74.7, 87.6); top(-10.3, 29.5, 87.6, 91.3);
  top(-6, -.3, -5.2, 26.6, 0xbdb9af, 4); top(-85.2, -10.3, 26.6, 28.6, 0xbdb9af, 4); top(-85.2, -83.2, 28.6, 91.3, 0xbdb9af, 4);
  top(64, 66.5, -6.3, 91.3, BRICK, 5);
  curb(-85.2, -10.3, 28.45, 28.6); curb(-85.2, -10.3, 26.45, 26.6, .13); curb(-83.35, -83.2, 28.6, 91.3); curb(-85.35, -85.2, 26.45, 91.3, .13);
  curb(-10.3, -10.15, 28.6, 41.5); curb(-10.3, -10.15, 87.6, 91.15); curb(-5.3, -5.15, 41.5, 87.6);
  curb(-10.3, -5.3, 41.35, 41.5); curb(-10.3, -5.3, 87.6, 87.75); curb(-10.3, 29.5, 91.15, 91.3);
  curb(64, 64.15, -6.3, 91.3); curb(-6.15, -6, -5.2, 26.45, .13);
  // ostrovčeky: obrubník okolo trávy, lampa v strede
  for (const [s0, s1, t0, t1] of PRIOR.islands()) {
    curb(t0 - .15, t1 + .15, s0 - .15, s0); curb(t0 - .15, t1 + .15, s1, s1 + .15);
    curb(t0 - .15, t0, s0, s1); curb(t1, t1 + .15, s0, s1);
  }
  // ---------------------------------------------------------------- vodorovné značenie (ošúchané biele čiary)
  const line = (t0, t1, s0, s1) => K.box('mark', t0, t1, AY, AY + .004, s0, s1, 0xffffff, 0, 1 | 2 | 4 | 16 | 32);
  for (let k = 0; k < 4; k++) {
    const mid = (A[k] + A[k + 1]) / 2;
    for (let i = 0; i <= L.n; i++) { const t = L.slot0 + i * 2.5 + (rng() - .5) * .05; line(t - .06, t + .06, A[k] + 3.1, A[k + 1] - 3.1); }
    line(L.slot0, L.slot0 + L.n * 2.5, mid - .06, mid + .06);
  }
  for (let i = 0; i <= 18; i++) { const s = 41.75 + i * 2.5; line(-10.2, -5.45, s - .06, s + .06); }
  // priechod pre chodcov cez okružnú cestu k západnému vchodu
  for (let i = 0; i < 6; i++) { const t = -15.9 + i; line(t - .25, t + .25, 31.6, 34.6); }
  // dve miesta pre imobilných pri vchode (modrá plocha)
  for (const s of [41.75, 44.25]) K.box('ext', -10.15, -5.5, AY + .004, AY + .005, s + .12, s + 2.38, 0x2f5fb8, 0, 1 | 2 | 4 | 16 | 32);
  // šípky smeru jazdy v pruhoch
  for (let k = 1; k < 4; k++) for (const [t, d] of [[-60, 1], [-33, -1]]) {
    const s = A[k] + d * 1.5, tip = t + d * 2.2;
    line(Math.min(t, t + d * 1.6), Math.max(t, t + d * 1.6), s - .08, s + .08);
    K.quad('mark', [t + d * 1.5, AY + .004, s - .45 * d], [t + d * 1.5, AY + .004, s + .45 * d], [tip, AY + .004, s], [tip, AY + .004, s], 0xffffff);
  }
  // ---------------------------------------------------------------- státia pre zaparkované autá
  const bay = (t, s, rot) => {
    const [x, z] = PRIOR.world(s + (rng() - .5) * .12, t + (rng() - .5) * .12);
    city.bays.push({ x, z, rot: rot + (rng() < .18 ? Math.PI : 0) + (rng() - .5) * .04, cross: true, taken: rng() < .5, paint: Math.floor(rng() * 20), prior: true });
  };
  for (let k = 0; k < 4; k++) for (let i = 0; i < L.n; i++) {
    const t = L.slot0 + (i + .5) * 2.5, mid = (A[k] + A[k + 1]) / 2;
    bay(t, (A[k] + 3 + mid) / 2, yaw + Math.PI); bay(t, (mid + A[k + 1] - 3) / 2, yaw);
  }
  for (let i = 0; i < 18; i++) bay(-7.8, 43 + i * 2.5, yaw + Math.PI / 2);
  // ---------------------------------------------------------------- lampy (stožiar, výložníky, LED svietidlá) – svetlá dodá nočný systém
  const heads = [];
  const lamp = (t, s, arms, h = 8) => {
    K.cyl('ext', t, 0, .45, s, .2, 0x9d9a93, 10, 2, .17);
    K.cyl('met', t, .45, h, s, .085, 0x9aa0a4, 10, 17, .055);
    for (const [dt, ds] of arms) {
      const ht = t + dt * 1.15, hs = s + ds * 1.15;
      K.rod('met', [t, h - .18, s], [t + dt * .85, h - .02, s + ds * .85], .03, 0x9aa0a4, 6);
      const a0 = .7, a1 = 1.45, w = .15;
      const bt0 = t + dt * a0 - Math.abs(ds) * w, bt1 = t + dt * a1 + Math.abs(ds) * w, bs0 = s + ds * a0 - Math.abs(dt) * w, bs1 = s + ds * a1 + Math.abs(dt) * w;
      K.box('met', Math.min(bt0, bt1), Math.max(bt0, bt1), h - .1, h, Math.min(bs0, bs1), Math.max(bs0, bs1), 0x3b3e41, 0, 0);
      const it0 = Math.min(bt0, bt1) + .04, it1 = Math.max(bt0, bt1) - .04, is0 = Math.min(bs0, bs1) + .04, is1 = Math.max(bs0, bs1) - .04;
      K.quad('lit', [it0, h - .102, is1], [it0, h - .102, is0], [it1, h - .102, is0], [it1, h - .102, is1], [2.6, 2.5, 2.3]);
      heads.push(...PRIOR.world(hs, ht));
    }
    K.col(t - .13, t + .13, 0, h, s - .13, s + .13);
  };
  for (const [s0, s1, t0, t1] of PRIOR.islands()) lamp((t0 + t1) / 2, (s0 + s1) / 2, [[0, 1], [0, -1]]);
  for (const s of [53, 69, 84]) lamp(-4.5, s, [[-1, 0]]);
  lamp(-47, 27.6, [[0, 1]]); lamp(-84.2, 61, [[1, 0]]); lamp(-84.2, 36, [[1, 0]]);
  g.nightTiles.push({ heads, y: 7.95 });
  // svetlá pod striežkou západného vchodu a nad severným vchodom
  g.nightTiles.push({ heads: [...PRIOR.world(34.5, 6.6), ...PRIOR.world(1.3, 17.5)], y: 3.55 });
  // ---------------------------------------------------------------- mobiliár: stojany na bicykle, bicykle, koše, reklamné stojany, smetie
  const rack = (t, s, n, axis) => {
    for (let i = 0; i < n; i++) {
      const u = i * .8, a = axis === 't' ? [t + u, s] : [t, s + u];
      const p0 = axis === 't' ? [a[0], 0, a[1] - .35] : [a[0] - .35, 0, a[1]], p1 = axis === 't' ? [a[0], 0, a[1] + .35] : [a[0] + .35, 0, a[1]];
      K.rod('met', [p0[0], .1, p0[2]], [p0[0], .75, p0[2]], .024, 0xa9adb0, 6); K.rod('met', [p1[0], .1, p1[2]], [p1[0], .75, p1[2]], .024, 0xa9adb0, 6);
      K.rod('met', [p0[0], .75, p0[2]], [p1[0], .75, p1[2]], .024, 0xa9adb0, 6);
    }
  };
  rack(3.0, 37.8, 4, 's'); rack(23.2, -.9, 3, 't');
  priorBike(K, 3.0, 39.0, .04, 0x2c2d33, SW); priorBike(K, 22.4, 2.2, Math.PI + .08, 0x1c1c1e, AY, -.14);
  priorBike(K, -.85, 27.6, Math.PI / 2, 0x8a1f1f, SW, -.12);
  const bin = (t, s) => { K.cyl('ext', t, .11, .95, s, .29, 0x6b4a30, 14, 11); K.cyl('met', t, .95, 1.02, s, .32, 0x2a2b2d, 14, 0); K.col(t - .3, t + .3, 0, 1, s - .3, s + .3); };
  bin(20.6, 1.85); bin(-1.0, 33.0); bin(-4.6, 45.3); bin(-84.4, 45.2); bin(-10.8, 27.9);
  const stand = (t, s, along, spr) => {
    const [a, b] = along === 't' ? [[t - .6, t + .6], [s - .05, s + .05]] : [[s - .6, s + .6], [t - .05, t + .05]];
    if (along === 't') { K.box('met', a[0], a[1], .35, 2.25, b[0], b[1], 0x2b2c2e, 17, 4); K.sign('lit', spr, 's', b[0] - .005, a[0] + .06, a[1] - .06, .41, 2.19, -1, [1.15, 1.15, 1.15]); K.sign('lit', spr, 's', b[1] + .005, a[0] + .06, a[1] - .06, .41, 2.19, 1, [1.15, 1.15, 1.15]); K.col(a[0], a[1], 0, 2.25, b[0], b[1]); }
    else { K.box('met', b[0], b[1], .35, 2.25, a[0], a[1], 0x2b2c2e, 17, 4); K.sign('lit', spr, 't', b[0] - .005, a[0] + .06, a[1] - .06, .41, 2.19, -1, [1.15, 1.15, 1.15]); K.sign('lit', spr, 't', b[1] + .005, a[0] + .06, a[1] - .06, .41, 2.19, 1, [1.15, 1.15, 1.15]); K.col(b[0], b[1], 0, 2.25, a[0], a[1]); }
    for (const u of [-.45, .45]) along === 't' ? K.box('met', t + u - .04, t + u + .04, 0, .36, s - .25, s + .25, 0x2b2c2e, 0, 4) : K.box('met', t - .25, t + .25, 0, .36, s + u - .04, s + u + .04, 0x2b2c2e, 0, 4);
  };
  stand(14.3, 1.4, 't', 'citylight2'); stand(-1.6, 30.4, 's', 'citylight');
  // papieriky a ohorky na zemi pri vchodoch (nedokonalosti)
  for (let i = 0; i < 46; i++) {
    const north = i < 24, t = north ? 10 + rng() * 22 : -6 + rng() * 14, s = north ? -4.5 + rng() * 6.5 : 29 + rng() * 14;
    const y = north ? AY + .004 : SW + .004, w = .04 + rng() * .14, d = .03 + rng() * .09, a = rng() * Math.PI;
    K.geo('ext', new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).rotateY(a).translate(t, y, s), rng() < .75 ? 0xe9e6dd : 0xb9a98c, 0);
  }
  // ---------------------------------------------------------------- trasy chodcov (pridajú sa až po kontrole parkovania – pri budove by ich odfiltroval jej obrys)
  const W = (s0, t0, s1, t1) => [...PRIOR.world(s0, t0), ...PRIOR.world(s1, t1)];
  P.walks = [
    W(27.6, -84, 27.6, -11), W(28, -84.2, 90, -84.2), W(29, -3, 88, -3), W(-5, -3.2, 26, -3.2),
    W(-2, -5, -2, 57), W(-5, 65.2, 90, 65.2), W(89.5, -8, 89.5, 28), W(33.1, -22, 33.1, -4),
    W(A[1], -75, A[1], -18), W(A[2], -75, A[2], -18), W(A[3], -75, A[3], -18)
  ];
}
// bicykel opretý o stojan (ang = smer bicykla v rovine t, s; lean = náklon)
function priorBike(K, t, s, ang, col, ground, lean = 0) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  // Zdvihni celý rám o rozdiel medzi osou kolesa a spodkom nakloneného plášťa.
  const lift = ground + .33 * Math.cos(lean) + .022 - .34;
  const P = (u, y, w = 0) => { const ww = w + y * lean; return [t + ca * u - sa * ww, y + lift, s + sa * u + ca * ww]; };
  for (const u of [-.53, .53]) {
    const c = P(u, .34);
    K.geo('met', new THREE.TorusGeometry(.33, .022, 5, 20).rotateX(lean).rotateY(-ang).translate(c[0], c[1], c[2]), 0x141414, 0);
    K.geo('met', new THREE.TorusGeometry(.3, .006, 3, 16).rotateX(lean).rotateY(-ang).translate(c[0], c[1], c[2]), 0x9a9ea2, 17);
  }
  const rh = P(-.53, .34), bb = P(0, .3), seat = P(-.14, .86), head = P(.4, .9), fh = P(.53, .34);
  for (const [a, b] of [[rh, bb], [rh, seat], [bb, seat], [seat, head], [bb, head], [head, fh]]) K.rod('met', a, b, .018, col, 5, 0);
  K.rod('met', P(.38, 1.02, -.26), P(.38, 1.02, .26), .014, 0x2a2a2a, 5, 0); K.rod('met', head, P(.38, 1.02), .016, col, 5, 0);
  K.rod('met', P(-.16, .9), P(-.16, .95), .016, 0x222222, 5, 0); K.geo('met', new THREE.BoxGeometry(.24, .05, .1).rotateY(-ang).translate(...P(-.16, .97)), 0x151515, 0);
}
