// =====================================================================
//  Mestský midibus MHD – procedurálny model podľa fotiek zo stanice (tyrkysový, 9,6 m).
//  Karoséria = jedna hladká plocha z vodorovných rezov (zaoblené rohy, sklonené čelo, oblá strecha),
//  potlač (lak, čierny pás okien, biely oblúk, oranžová linka, strieborný „úsmev“) je textúra
//  vypočítaná priamo z tvaru → bez švov. Okná, čelné sklo a dvere sú skutočné otvory so sklom,
//  za nimi osvetlený interiér (sedadlá, madlá, stropné svetlá, vodič).
//  Súradnice: x vpravo, y hore (zem y = 0), predok v −z. Bez log a nápisov prevádzkovateľa.
// =====================================================================
const CITYBUS = (() => {
  const L = 9.6, HL = L / 2, W = 2.42, HW = W / 2, Y0 = 0.17, YT = 3.0, RR = 0.24, RCF = 0.4, RCR = 0.28, FB = 0.04; // FB = vydutie čela v pôdoryse
  const WR = 0.49, WZ = [-2.7, 2.75], RA = 0.61; // kolesá a podbehy
  const WIN0 = 1.47, WIN1 = 2.76, WS1 = 2.88; // pás okien, horný okraj čelného skla
  const DOORS = [{ z0: -4.22, z1: -3.08, y0: 0.33, y1: 2.8, front: true }, { z0: 0.4, z1: 1.6, y0: 0.36, y1: 2.78 }];
  const PANES_R = [[-2.98, -1.98], [-1.9, -0.76], [-0.68, 0.32], [1.68, 2.9], [2.98, 4.38]];
  const PANES_L = [[-4.22, -3.02], [-2.94, -1.78], [-1.7, -0.5], [-0.42, 0.8], [0.88, 2.12], [2.2, 3.4], [3.48, 4.38]];
  const HOPPER = [1, 3]; // indexy okien s vyklápacou hornou časťou (pravá strana), vľavo 2, 4
  const COL = { teal: [18, 156, 191], white: [236, 236, 234], orange: [240, 150, 30], black: [14, 15, 18], silver: [214, 217, 224], dark: [40, 44, 48], grille: [22, 24, 26], seam: [12, 120, 150] };
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // ---------------------------------------------------------------- tvar
  const inset = (y) => { const a = YT - RR; return y <= a ? 0 : RR - Math.sqrt(Math.max(0, RR * RR - (y - a) ** 2)); };
  const insetB = (y) => { const r = 0.05, a = Y0 + r; return y >= a ? 0 : r - Math.sqrt(Math.max(0, r * r - (a - y) ** 2)); };
  // predná stena: zastrčený spodok, vydutý nárazník, mierne sklonené čelné sklo, štítok strechy
  const zFront = (y) => {
    let z = -HL;
    if (y < 0.36) z += 0.1 * (1 - (y - Y0) / (0.36 - Y0)) ** 2;
    if (y > 1.12) z += 0.018 * sm(1.12, 1.4, y);
    if (y > WIN0) z += 0.075 * Math.pow(Math.min(1, (y - WIN0) / (WS1 - WIN0)), 1.25);
    return z;
  };
  const zRear = (y) => HL - (y < 0.34 ? 0.07 * (1 - (y - Y0) / (0.34 - Y0)) ** 2 : 0) - 0.035 * sm(1.6, 2.9, y);
  const hwAt = (y) => HW - 0.035 * sm(WIN0 - 0.1, YT, y);
  // jeden vodorovný rez: zaoblený obdĺžnik; pevná štruktúra bodov (rovnaké indexy vo všetkých rezoch)
  const ZS = (() => { // body bočnice (z) – hrany okien, dverí, podbehov, pruhov
    const s = new Set();
    const add = (v) => s.add(Math.round(v * 1000) / 1000);
    for (let z = -4.24; z <= 4.42; z += 0.3) add(z);
    for (const p of [...PANES_R, ...PANES_L]) { add(p[0]); add(p[1]); }
    for (const d of DOORS) { add(d.z0); add(d.z1); }
    for (const w of WZ) for (let z = w - RA - 0.045; z <= w + RA + 0.045; z += 0.045) add(z);
    return [...s].filter((z) => z > -4.25 && z < 4.43).sort((a, b) => a - b);
  })();
  const YS = (() => { // výšky rezov
    const s = new Set(), add = (v) => s.add(Math.round(v * 1000) / 1000);
    for (let y = Y0; y <= YT - RR; y += 0.15) add(y);
    for (let y = 0.4; y <= 1.16; y += 0.035) add(y); // kryty svetiel, podbehy
    for (const y of [Y0 + 0.01, Y0 + 0.025, Y0 + 0.05, 0.33, 0.36, 0.73, 0.765, 1.12, 1.405, 1.42, WIN0, WIN1, WS1, 2.42, 2.45, 2.55, 2.72, 1.75, 2.0]) add(y);
    for (const d of DOORS) { add(d.y0); add(d.y1); }
    for (let k = 1; k <= 9; k++) add(YT - RR + RR * Math.sin(k / 9 * Math.PI / 2));
    return [...s].filter((y) => y >= Y0 && y <= YT).sort((a, b) => a - b);
  })();
  const NFR = 26, NC = 16, NRE = 14; // body: predná stena, roh, zadná stena
  function ring(y, out) {
    const ins = Math.max(inset(y), insetB(y)), hw = hwAt(y) - ins, zf = zFront(y) + ins, zr = zRear(y) - ins;
    const rf = Math.max(0.04, RCF - ins), rr = Math.max(0.04, RCR - ins);
    const P = out || []; P.length = 0;
    const push = (x, z, nx, nz, seg, t) => P.push({ x, z, nx, nz, seg, t });
    // 0: predná stena (x od −(hw−rf) po +(hw−rf)), hustejšie pri okrajoch
    for (let i = 0; i < NFR; i++) { const u = i / NFR, q = 0.5 - 0.5 * Math.cos(u * Math.PI), x = -(hw - rf) + q * 2 * (hw - rf), e = x / (hw - rf); push(x, zf + FB * e * e, 0.15 * e, -1, 0, u); }
    // 1: pravý predný roh
    for (let i = 0; i < NC; i++) { const a = -Math.PI / 2 + (i / NC) * Math.PI / 2; push(hw - rf + Math.cos(a) * rf, zf + FB + rf + Math.sin(a) * rf, Math.cos(a), Math.sin(a), 1, i / NC); }
    // 2: pravý bok (z vpred → vzad)
    const z0 = zf + FB + rf, z1 = zr - rr; push(hw, z0, 1, 0, 2, z0);
    for (const z of ZS) push(hw, z, 1, 0, 2, z);
    // 3: pravý zadný roh
    for (let i = 0; i < NC; i++) { const a = (i / NC) * Math.PI / 2; push(hw - rr + Math.cos(a) * rr, zr - rr + Math.sin(a) * rr, Math.cos(a), Math.sin(a), 3, i / NC); }
    // 4: zadná stena
    for (let i = 0; i < NRE; i++) { const u = i / NRE; push(hw - rr - u * 2 * (hw - rr), zr, 0, 1, 4, u); }
    // 5: ľavý zadný roh
    for (let i = 0; i < NC; i++) { const a = Math.PI / 2 + (i / NC) * Math.PI / 2; push(-(hw - rr) + Math.cos(a) * rr, zr - rr + Math.sin(a) * rr, Math.cos(a), Math.sin(a), 5, i / NC); }
    // 6: ľavý bok (vzad → vpred)
    push(-hw, z1, -1, 0, 6, z1);
    for (let k = ZS.length - 1; k >= 0; k--) push(-hw, ZS[k], -1, 0, 6, ZS[k]);
    // 7: ľavý predný roh
    for (let i = 0; i < NC; i++) { const a = Math.PI + (i / NC) * Math.PI / 2; push(-(hw - rf) + Math.cos(a) * rf, zf + FB + rf + Math.sin(a) * rf, Math.cos(a), Math.sin(a), 7, i / NC); }
    return P;
  }
  // počet bodov v reze sa nesmie meniť (bočnica má pevný zoznam z) – kontrola v build()
  // ---------------------------------------------------------------- potlač (farba podľa polohy na povrchu)
  // vráti index farby; s = oblúková poloha (m) od stredu čela (+ vpravo), side = ±1 pre boky
  const archIn = (z, y, r = RA) => WZ.some((w) => (z - w) ** 2 + (y - WR) ** 2 < r * r);
  const swooshAt = (z, y) => { // biely šikmý oblúk za prednou nápravou (od podbehu cez pás okien po strechu) – vracia pokrytie 0..1
    if (y < 0.9 || y > YT - 0.1) return 0;
    const c = -2.36 + (y - 1.05) * 0.3 - 0.16 * (1 - sm(0.95, 1.65, y)), w = 0.13 + 0.1 * (1 - sm(1.0, 1.6, y)) + 0.08 * (1 - sm(0.9, 1.15, y));
    return Math.min(1, Math.max(0, 0.5 + (w - Math.abs(z - c)) / 0.008));
  };
  const PX = 0.008, cov = (d) => Math.min(1, Math.max(0, 0.5 + d / PX));
  const mix = (A, Bc, t) => t <= 0 ? A : t >= 1 ? Bc : [[A[0][0] + (Bc[0][0] - A[0][0]) * t, A[0][1] + (Bc[0][1] - A[0][1]) * t, A[0][2] + (Bc[0][2] - A[0][2]) * t], A[1] + (Bc[1] - A[1]) * t, A[2] + (Bc[2] - A[2]) * t];
  function paint(P, y) {
    // P: bod rezu so segmentom; vráti [farba, drsnosť, kovovosť]
    const seg = P.seg, x = P.x, z = P.z, ax = Math.abs(x);
    const side = seg === 2 || seg === 6, sgn = seg === 2 || seg === 1 || seg === 3 ? 1 : -1;
    const front = seg === 0 || seg === 1 || seg === 7, rear = seg === 3 || seg === 4 || seg === 5;
    const T = COL.teal;
    if (y < Y0 + 0.045) return [COL.dark, 0.7, 0];
    if (front) {
      const ang = seg === 0 ? 0 : seg === 1 ? P.t * 90 : 90 - P.t * 90; // 0 = smerom dopredu
      const xn = seg === 0 ? ax / (hwAt(y) - RCF) : 1; // 0 stred, 1 začiatok rohu
      if (y >= WS1) return [T, 0.32, 0];
      // čelné sklo (otvor) a čierny lem / A-stĺpik
      if (y >= WIN0 - 0.02) return [COL.black, 0.12, 0];
      const k = Math.min(1, xn + ang / 120);
      const yb = 1.135 - 0.06 * Math.pow(k, 3), ys = 0.965 - 0.016 * (1 - Math.min(1, xn * 4)) - 0.1 * Math.pow(k, 2.5);
      const yc = 0.62 + 0.06 * Math.min(1, xn + ang / 90) ** 2;
      let c = [T, 0.32, 0];
      if (Math.abs(y - yc) < 0.012 && ang < 80) c = mix(c, [COL.seam, 0.5, 0], 1 - Math.abs(y - yc) / 0.012); // ryha nárazníka
      const pd = podDist(P, y);
      if (pd > -PX) { c = mix(c, [COL.silver, 0.3, 0.55], cov(pd)); const pr = podDist(P, y, -0.1); if (pr > -PX) c = mix(c, [[150, 154, 162], 0.3, 0.6], cov(pr)); }
      if (ang < 75) c = mix(c, [COL.silver, 0.3, 0.55], cov(y - ys));
      c = mix(c, [COL.black, 0.12, 0], cov(y - yb));
      return c;
    }
    if (rear) {
      const ang = seg === 4 ? 0 : seg === 3 ? 90 - P.t * 90 : P.t * 90; // 0 = dozadu
      if (y < 0.36) return [COL.dark, 0.55, 0]; // čierny zadný nárazník (aj na rohoch)
      if (seg === 4 && y > 1.72 && y < 2.75) return [COL.black, 0.12, 0]; // zadné okno + lem
      if (seg === 4 && y > 0.5 && y < 1.12 && ax < 0.82) { // mriežka motora
        const k = ((y - 0.5) / 0.04) % 1; return k < 0.45 ? [COL.grille, 0.8, 0.1] : [COL.dark, 0.6, 0.1];
      }
      if (ang < 85 && y > WIN0 && y < WIN1 && seg !== 4) return [COL.black, 0.12, 0];
      return [T, 0.32, 0];
    }
    // boky
    if (side) {
      if (y >= WIN0 - 0.02 && y <= WIN1 + 0.02) return [COL.black, 0.12, 0]; // pás okien, stĺpiky, rámy
      const sw = swooshAt(z, y); if (sw > 0) return mix([COL.teal, 0.32, 0], [COL.white, 0.35, 0], sw);
      if (archIn(z, y, RA + 0.035)) return [COL.dark, 0.5, 0]; // lem podbehu
      if (y > 0.73 && y < 0.765 && z > (sgn > 0 ? -3.15 : -4.35) && z < 4.5) return [COL.orange, 0.4, 0];
      if (y > 1.4 && y < 1.418) return [COL.seam, 0.4, 0]; // ryha pod oknami
      // revízne dvierka (tenké škáry)
      for (const [a, b, c, d] of [[-1.62, -0.55, 0.3, 0.95], [3.4, 4.32, 0.3, 1.2]]) {
        const e = 0.006; if (z > a - e && z < b + e && y > c - e && y < d + e && (Math.abs(z - a) < e || Math.abs(z - b) < e || Math.abs(y - c) < e || Math.abs(y - d) < e)) return [COL.seam, 0.4, 0];
      }
      if (z > 3.5 && z < 4.25 && y > 0.45 && y < 1.1 && ((y - 0.45) / 0.05) % 1 < 0.4 && !archIn(z, y, RA + 0.1)) return [COL.grille, 0.8, 0.1]; // vetranie motora
      return [T, 0.32, 0];
    }
    return [T, 0.32, 0];
  }
  // kryt svetiel: „slza“ – guľatá vonkajšia časť pri rohu, chvost smerom do stredu a nadol
  // poloha na ploche: s = oblúková dĺžka od stredu čela po bode (meria sa v reze), y
  function podDist(P, y, grow = 0) { // > 0 vnútri (m)
    if (y < 0.35 || y > 1.2) return -1;
    const s = P.s; if (s === undefined) return -1;
    const S = Math.abs(s), cx = P.sCorner + 0.05, cy = 0.81, tx = P.sCorner - 0.56, ty = 0.72;
    const dx = tx - cx, dy = ty - cy, L2 = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((S - cx) * dx + (y - cy) * dy) / L2));
    const px = cx + dx * t, py = cy + dy * t, r = 0.235 * (1 - t) + 0.04 * t + grow, d = Math.hypot(S - px, (y - py) * 1.15);
    return r - d;
  }
  function podIn(P, y, grow = 0) { const d = podDist(P, y, grow); if (d <= 0) return 0; const r = 0.235 + grow; return Math.min(1, d / r); }
  // oblúková dĺžka v reze od stredu čela (pre kryt svetiel)
  function annotate(Pr) {
    let s = 0; const n = Pr.length, i0 = Math.floor(NFR / 2);
    // od stredu čela doprava
    Pr[i0].s = (Pr[i0].x >= 0 ? 1 : -1) * Math.abs(Pr[i0].x);
    for (let i = i0 + 1; i < n; i++) { s = Pr[i - 1].s + Math.hypot(Pr[i].x - Pr[i - 1].x, Pr[i].z - Pr[i - 1].z); Pr[i].s = s; if (Pr[i].seg === 3) break; }
    for (let i = i0 - 1; i >= 0; i--) Pr[i].s = Pr[i + 1].s - Math.hypot(Pr[i].x - Pr[i + 1].x, Pr[i].z - Pr[i + 1].z);
    for (let i = n - 1; i > NFR; i--) { if (Pr[i].seg !== 7 && Pr[i].seg !== 6) break; const nx = (i + 1) % n; Pr[i].s = Pr[nx].s - Math.hypot(Pr[i].x - Pr[nx].x, Pr[i].z - Pr[nx].z); }
    // začiatok rohu (oblúková dĺžka)
    let sc = 0; for (const p of Pr) if (p.seg === 1) { sc = p.s; break; }
    for (const p of Pr) p.sCorner = sc;
  }
  // ---------------------------------------------------------------- stavba (raz; geometrie a materiály sa zdieľajú)
  let SH = null;
  function build() {
    const t0 = performance.now();
    const rings = YS.map((y) => { const r = ring(y, []); annotate(r); return r; });
    const N = rings[0].length; for (const r of rings) if (r.length !== N) throw new Error('citybus: rez ' + r.length + ' ≠ ' + N);
    // obvodová dĺžka každého rezu (u = podiel)
    const per = rings.map((r) => { const c = [0]; for (let i = 1; i <= N; i++) { const a = r[i - 1], b = r[i % N]; c.push(c[i - 1] + Math.hypot(b.x - a.x, b.z - a.z)); } return c; });
    // vrcholy + vyvýšenie strieborných častí (úsmev a kryty svetiel)
    const nY = rings.length, pos = new Float32Array(nY * (N + 1) * 3), uv = new Float32Array(nY * (N + 1) * 2);
    const meta = [];
    for (let j = 0; j < nY; j++) {
      const y = YS[j], r = rings[j], c = per[j];
      for (let i = 0; i <= N; i++) {
        const p = r[i % N], k = j * (N + 1) + i;
        let x = p.x, z = p.z, yy = y;
        // podbehy: body pri okraji kruhu presnúť na kružnicu
        if (p.seg === 2 || p.seg === 6) for (const w of WZ) { const dz = p.z - w, dy = y - WR, d = Math.hypot(dz, dy); if (d < RA + 0.022 && d > RA - 0.022 && y < WR + RA) { z = w + dz / d * RA; yy = WR + dy / d * RA; } }
        // strieborné časti čela vystúpia von (lišta 1 cm, kryt svetiel až 3,5 cm)
        let bump = 0;
        if (p.seg === 0 || p.seg === 1 || p.seg === 7) { const pod = podIn(p, y, 0.03); if (pod > 0) bump = 0.028 * sm(0, 1, pod); }
        x += p.nx * bump; z += p.nz * bump;
        pos[k * 3] = x; pos[k * 3 + 1] = yy; pos[k * 3 + 2] = z;
        uv[k * 2] = c[i] / c[N]; uv[k * 2 + 1] = (y - Y0) / (YT - Y0);
        meta.push(p);
      }
    }
    // trojuholníky: karoséria / sklo (okná, čelné, zadné) / vynechané (dvere, podbehy)
    const shellIdx = [], glassIdx = [], wsIdx = [];
    const classify = (p, y) => {
      const z = p.z, side = p.seg === 2 || p.seg === 6, right = p.seg === 2;
      if (side) {
        if (archIn(z, y)) return 'arch';
        if (right) for (const d of DOORS) if (z > d.z0 && z < d.z1 && y > d.y0 && y < d.y1) return 'door';
        if (y > WIN0 && y < WIN1) for (const [a, b] of (right ? PANES_R : PANES_L)) if (z > a && z < b) return 'glass';
        return 'shell';
      }
      if (p.seg === 0 || p.seg === 1 || p.seg === 7) { const ang = p.seg === 0 ? 0 : p.seg === 1 ? (p.t + 0.5 / NC) * 90 : 90 - (p.t + 0.5 / NC) * 90; if (y > WIN0 && y < WS1 && ang < 62) return 'ws'; return 'shell'; }
      if (p.seg === 4 && y > 1.76 && y < 2.71 && Math.abs(p.x) < HW - RCR - 0.1) return 'glass';
      return 'shell';
    };
    for (let j = 0; j < nY - 1; j++) for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
      const pm = meta[a], pn = meta[b], ym = (YS[j] + YS[j + 1]) / 2;
      const mid = { seg: pm.seg, t: pm.t, x: (pm.x + pn.x) / 2, z: (pm.z + pn.z) / 2, s: pm.s, sCorner: pm.sCorner };
      if (pm.seg !== pn.seg && pm.seg === 2) mid.seg = 2;
      const k = classify(mid, ym);
      if (k === 'door' || k === 'arch') continue;
      const tgt = k === 'glass' ? glassIdx : k === 'ws' ? wsIdx : shellIdx;
      tgt.push(a, c, b, b, c, d);
    }
    // strecha a dno (rovné uzávery)
    const top = nY - 1, capT = [], capB = [];
    const ctr = (j) => { let x = 0, z = 0; for (let i = 0; i < N; i++) { x += pos[(j * (N + 1) + i) * 3]; z += pos[(j * (N + 1) + i) * 3 + 2]; } return [x / N, z / N]; };
    const mkCap = (j, up) => { const c = ctr(j), base = pos.length / 3; return { c, j, up }; };
    const shellGeo = new THREE.BufferGeometry();
    // pridať stredy uzáverov
    const extraPos = [], extraUv = [];
    const tC = ctr(top), bC = ctr(0), nV = pos.length / 3;
    extraPos.push(tC[0], YS[top], tC[1], bC[0], YS[0], bC[1]); extraUv.push(0.5, 0.999, 0.5, 0.001);
    for (let i = 0; i < N; i++) { shellIdx.push(nV, top * (N + 1) + i + 1, top * (N + 1) + i); shellIdx.push(nV + 1, i, i + 1); }
    const P2 = new Float32Array(pos.length + 6); P2.set(pos); P2.set(extraPos, pos.length);
    const U2 = new Float32Array(uv.length + 4); U2.set(uv); U2.set(extraUv, uv.length);
    shellGeo.setAttribute('position', new THREE.BufferAttribute(P2, 3)); shellGeo.setAttribute('uv', new THREE.BufferAttribute(U2, 2));
    { const all = new THREE.BufferGeometry(); all.setAttribute('position', new THREE.BufferAttribute(P2, 3)); all.setIndex([...shellIdx, ...glassIdx, ...wsIdx]); all.computeVertexNormals(); shellGeo.setAttribute('normal', all.attributes.normal); }
    shellGeo.setIndex(shellIdx);
    // sklo: tie isté vrcholy (plynulo zarovnané s karosériou)
    const glassGeo = new THREE.BufferGeometry(); glassGeo.setAttribute('position', shellGeo.attributes.position); glassGeo.setAttribute('normal', shellGeo.attributes.normal); glassGeo.setIndex(glassIdx);
    const wsGeo = new THREE.BufferGeometry(); wsGeo.setAttribute('position', shellGeo.attributes.position); wsGeo.setAttribute('normal', shellGeo.attributes.normal); wsGeo.setIndex(wsIdx);
    // ---------------------------------------------------------------- textúra potlače (farba + drsnosť/kovovosť)
    const TW = 3072, TH = 384, cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
    const cv2 = document.createElement('canvas'); cv2.width = TW; cv2.height = TH;
    const g1 = cv.getContext('2d'), g2 = cv2.getContext('2d'), img = g1.createImageData(TW, TH), orm = g2.createImageData(TW, TH);
    const tmp = [], SCR = {};
    for (let row = 0; row < TH; row++) {
      const v = 1 - (row + 0.5) / TH, y = Y0 + v * (YT - Y0);
      // jemný rez pre presné maľovanie
      const r = ring(y, tmp); annotate(r); const n = r.length; const cum = [0];
      for (let i = 1; i <= n; i++) { const a = r[i - 1], b = r[i % n]; cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.z - a.z)); }
      const tot = cum[n]; let i = 0;
      for (let col = 0; col < TW; col++) {
        const s = (col + 0.5) / TW * tot; while (i < n - 1 && cum[i + 1] < s) i++;
        const a = r[i], b = r[(i + 1) % n], f = (s - cum[i]) / Math.max(1e-6, cum[i + 1] - cum[i]);
        const p = SCR; p.seg = f < 0.5 || b.seg === a.seg ? a.seg : b.seg; p.t = a.t + ((b.seg === a.seg ? b.t : a.t) - a.t) * f; p.x = a.x + (b.x - a.x) * f; p.z = a.z + (b.z - a.z) * f; p.s = a.s === undefined || b.s === undefined ? undefined : a.s + (b.s - a.s) * f; p.sCorner = a.sCorner;
        if (a.seg === 2 && b.seg === 2 || a.seg === 6 && b.seg === 6) p.t = p.z;
        const [c, ro, me] = paint(p, y), k = (row * TW + col) * 4;
        img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2]; img.data[k + 3] = 255;
        orm.data[k] = 255; orm.data[k + 1] = ro * 255; orm.data[k + 2] = me * 255; orm.data[k + 3] = 255;
      }
    }
    g1.putImageData(img, 0, 0); g2.putImageData(orm, 0, 0);
    // jemná špina pri spodku (tmavší prechod) – na farbe
    const gr = g1.createLinearGradient(0, TH * 0.93, 0, TH); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(10,12,12,0.35)'); g1.fillStyle = gr; g1.fillRect(0, TH * 0.9, TW, TH * 0.1);
    const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const ormT = new THREE.CanvasTexture(cv2); ormT.anisotropy = 8;
    // ---------------------------------------------------------------- materiály
    const M = {
      paint: new THREE.MeshPhysicalMaterial({ map, roughnessMap: ormT, metalnessMap: ormT, roughness: 1, metalness: 1, clearcoat: 0.55, clearcoatRoughness: 0.18, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.22 }), // jemné vysvietenie laku (v noci je autobus vidno)
      glass: new THREE.MeshPhysicalMaterial({ color: 0x06090b, roughness: 0.04, metalness: 0.0, transparent: true, opacity: 0.86, depthWrite: false, reflectivity: 0.7, envMapIntensity: 1.4 }),
      ws: new THREE.MeshPhysicalMaterial({ color: 0x070b0d, roughness: 0.03, metalness: 0.0, transparent: true, opacity: 0.7, depthWrite: false, reflectivity: 0.7, envMapIntensity: 1.4 }),
      black: new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.42, metalness: 0.2 }),
      rubber: new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.92, side: THREE.DoubleSide }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xd8dce2, roughness: 0.16, metalness: 1 }),
      steel: new THREE.MeshStandardMaterial({ color: 0xb4b9bf, roughness: 0.35, metalness: 0.85 }),
      lens: new THREE.MeshStandardMaterial({ color: 0x9aa6ae, roughness: 0.05, metalness: 0.6, emissive: 0xfff3d6, emissiveIntensity: 3.2 }), // svietiace reflektory
      amber: new THREE.MeshStandardMaterial({ color: 0xff9a1e, roughness: 0.3, emissive: 0xff8a10, emissiveIntensity: 1.6 }),
      red: new THREE.MeshStandardMaterial({ color: 0xb3120c, roughness: 0.3, emissive: 0xff1a10, emissiveIntensity: 1.4 }),
      white: new THREE.MeshStandardMaterial({ color: 0xf0f0ee, roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0.8 }),
      teal: new THREE.MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 0.55, clearcoatRoughness: 0.18 }),
      liner: new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.95, side: THREE.BackSide }),
      seat: new THREE.MeshLambertMaterial({ color: 0x24406e }),
      pole: new THREE.MeshLambertMaterial({ color: 0xb8961c }),
      floor: new THREE.MeshLambertMaterial({ color: 0x55585c }),
      dash: new THREE.MeshLambertMaterial({ color: 0x1b1c1f }),
      dashDark: new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.5, metalness: 0.3 }),
    };
    M.teal.color.set(`rgb(${COL.teal.join(',')})`); M.teal.color.convertSRGBToLinear && 0;
    // interiér: osvetlené steny/strop (svieti v noci, bez vplyvu svetiel scény)
    const icv = document.createElement('canvas'); icv.width = 64; icv.height = 256; const ig = icv.getContext('2d');
    const igr = ig.createLinearGradient(0, 0, 0, 256); igr.addColorStop(0, '#f6efe0'); igr.addColorStop(0.06, '#e8e0d0'); igr.addColorStop(0.1, '#9a958c'); igr.addColorStop(0.55, '#7a766f'); igr.addColorStop(0.6, '#4c4a46'); igr.addColorStop(1, '#2e2d2b');
    ig.fillStyle = igr; ig.fillRect(0, 0, 64, 256);
    const itex = new THREE.CanvasTexture(icv); itex.colorSpace = THREE.SRGBColorSpace;
    M.inner = new THREE.MeshBasicMaterial({ map: itex, side: THREE.BackSide });
    // ---------------------------------------------------------------- statické doplnky (zlúčené podľa materiálu)
    const parts = new Map(); const add = (geo, mat, m4) => { if (m4) geo.applyMatrix4(m4); const g2 = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g2.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g2.deleteAttribute(k); if (!g2.attributes.uv) g2.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g2.attributes.position.count * 2), 2)); (parts.get(mat) || parts.set(mat, []).get(mat)).push(g2); };
    const mtx = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    // poloha bodu na povrchu podľa oblúkovej dĺžky s od stredu čela (pre svetlá na rohoch)
    const surfAt = (y, sArc) => { const r = ring(y, []); annotate(r); let best = r[0], bd = 1e9; for (const p of r) { if (p.seg !== 0 && p.seg !== 1 && p.seg !== 7) continue; const d = Math.abs(p.s - sArc); if (d < bd) { bd = d; best = p; } } return best; };
    // svetlá v kryte: dve okrúhle (vonkajšie väčšie hore, vnútorné menšie nižšie)
    const lampSpots = [];
    { const r0 = ring(0.79, []); annotate(r0); const sc = r0.find((p) => p.seg === 1).s;
      for (const sg of [1, -1]) for (const [ds, yy, rad] of [[0.04, 0.85, 0.072], [-0.2, 0.75, 0.06]]) {
        const p = surfAt(yy, sg * (sc + ds)), nx = p.nx, nz = p.nz, yaw = Math.atan2(nx, nz);
        const out = 0.026;
        const cx = p.x + nx * out, cz = p.z + nz * out;
        lampSpots.push({ x: cx, y: yy, z: cz, nx, nz, rad });
        const tor = new THREE.TorusGeometry(rad, 0.008, 8, 28); add(tor, M.chrome, mtx(cx, yy, cz, 0, yaw, 0));
        const cup = new THREE.CircleGeometry(rad * 1.35, 28); add(cup, M.dashDark, mtx(cx - nx * 0.012, yy, cz - nz * 0.012, 0, yaw, 0));
        const lens = new THREE.SphereGeometry(rad * 0.82, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2); add(lens, M.lens, mtx(cx - nx * 0.006, yy, cz - nz * 0.006, Math.PI / 2, yaw, 0, 1, 0.35, 1));
      } }
    // hmlovky dole na rohoch, ešpézetka, zadné svetlá
    for (const sg of [1, -1]) {
      const p = surfAt(0.31, sg * 1.02), yaw = Math.atan2(p.nx, p.nz);
      add(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 18), M.chrome, mtx(p.x, 0.31, p.z, Math.PI / 2, yaw, 0, 1, 1, 1));
      add(new THREE.CircleGeometry(0.036, 18), M.lens, mtx(p.x + p.nx * 0.016, 0.31, p.z + p.nz * 0.016, 0, yaw, 0));
    }
    // zadné svetlá: zvislé skupiny na zadných rohoch (červená, oranžová, biela cúvacia)
    for (const sg of [1, -1]) {
      const x = sg * (HW - 0.1), z = zRear(0.8) + 0.004;
      add(B(0.16, 0.42, 0.03), M.red, mtx(x, 1.02, z)); add(B(0.16, 0.12, 0.03), M.amber, mtx(x, 0.74, z)); add(B(0.16, 0.1, 0.03), M.white, mtx(x, 0.61, z));
      add(B(0.14, 0.05, 0.02), M.red, mtx(sg * (HW - 0.2), 2.79, zRear(2.79) + 0.006)); // obrysové hore
      add(B(0.14, 0.05, 0.02), M.white, mtx(sg * (HW - 0.18), WS1 + 0.05, zFront(WS1 + 0.05) - 0.004)); // obrysové vpredu
    }
    // bočné obrysové svetlá (oranžové) a odrazky
    for (const sg of [1, -1]) for (const z of [-3.05, -0.4, 2.1, 4.25]) add(B(0.01, 0.04, 0.09), M.amber, mtx(sg * (HW + 0.004), 0.42, z));
    add(B(0.012, 0.05, 0.11), M.amber, mtx(HW + 0.004, 1.17, -3.0)); { const c = new THREE.CircleGeometry(0.028, 16); add(c, M.red, mtx(HW + 0.006, 1.17, -2.82, 0, Math.PI / 2, 0)); }
    // podbehy: čierna vložka (polvalec dovnútra)
    for (const sg of [1, -1]) for (const w of WZ) { const cyl = new THREE.CylinderGeometry(RA, RA, 0.42, 30, 1, true, -0.6, Math.PI + 1.2); add(cyl, M.liner, mtx(sg * (HW - 0.21), WR, w, 0, 0, Math.PI / 2)); }
    // vyklápacie horné časti okien (čierna priečka)
    for (const [list, sg, idx] of [[PANES_R, 1, [1, 3]], [PANES_L, -1, [2, 4]]]) for (const k of idx) { const [a, b] = list[k]; add(B(0.012, 0.035, b - a), M.black, mtx(sg * (hwAt(2.42) + 0.004), 2.42, (a + b) / 2)); }
    // stierače (zaparkované dole na skle)
    for (const [x0, x1] of [[-1.0, -0.08], [0.06, 0.98]]) { const y = WIN0 + 0.07, z = zFront(y) - 0.02; add(B(x1 - x0, 0.018, 0.018), M.black, mtx((x0 + x1) / 2, y, z, 0, 0, x0 < 0 ? 0.03 : -0.02)); add(B(0.05, 0.05, 0.03), M.black, mtx(x0 < 0 ? x1 - 0.02 : x0 + 0.02, y - 0.04, z + 0.005)); }
    // spätné zrkadlá – „rožky“: plochý držiak s pozdĺžnym otvorom zo strechy nad dverami dopredu a nadol, veľká hlava
    for (const sg of [1, -1]) {
      const pts = [[sg * (HW - 0.02), 2.92, -4.12], [sg * (HW + 0.08), 2.98, -4.55], [sg * (HW + 0.16), 2.98, -4.92], [sg * (HW + 0.22), 2.86, -5.06], [sg * (HW + 0.25), 2.7, -5.08]].map((p) => new THREE.Vector3(...p));
      const cur = new THREE.CatmullRomCurve3(pts);
      for (const dy of [0.04, -0.04]) { const tg = new THREE.TubeGeometry(cur, 28, 0.024, 8); tg.translate(0, dy, 0); add(tg, M.black); }
      for (const t of [0.03, 0.36, 0.7, 0.95]) { const p = cur.getPointAt(t); add(B(0.05, 0.11, 0.05), M.black, mtx(p.x, p.y, p.z)); }
      const head = new THREE.CapsuleGeometry(0.13, 0.34, 8, 16); add(head, M.black, mtx(sg * (HW + 0.25), 2.36, -5.08, 0, sg * 0.25, 0, 1, 1, 0.48));
      add(B(0.21, 0.44, 0.01), M.chrome, mtx(sg * (HW + 0.25) - sg * 0.015, 2.36, -5.08 + 0.064, 0, sg * 0.25, 0));
    }
    // klimatizácia na streche (v farbe karosérie)
    { const ac = new THREE.CapsuleGeometry(0.11, 2.2, 6, 16); ac.rotateX(Math.PI / 2); add(ac, M.teal, mtx(0, YT + 0.04, -0.5, 0, 0, 0, 7.5, 1, 1)); }
    // tabuľka s evidenčným číslom vpredu a vzadu (fiktívne)
    const pcv = document.createElement('canvas'); pcv.width = 256; pcv.height = 56; { const c = pcv.getContext('2d'); c.fillStyle = '#f5f5f2'; c.fillRect(0, 0, 256, 56); c.fillStyle = '#1f3c88'; c.fillRect(0, 0, 22, 56); c.fillStyle = '#fff'; c.font = 'bold 13px sans-serif'; c.fillText('SK', 3, 48); c.fillStyle = '#111'; c.font = 'bold 40px sans-serif'; c.textAlign = 'center'; c.fillText('PN 742MH', 140, 43); c.strokeStyle = '#111'; c.lineWidth = 3; c.strokeRect(1.5, 1.5, 253, 53); }
    const ptex = new THREE.CanvasTexture(pcv); ptex.colorSpace = THREE.SRGBColorSpace; M.plate = new THREE.MeshBasicMaterial({ map: ptex });
    { const pg = new THREE.PlaneGeometry(0.52, 0.114); pg.rotateY(Math.PI); add(pg.clone(), M.plate, mtx(0, 0.33, zFront(0.33) - 0.012)); add(new THREE.PlaneGeometry(0.52, 0.114), M.plate, mtx(0, 0.45, zRear(0.45) + 0.01)); }
    // ---------------------------------------------------------------- interiér
    const IZ0 = -4.5, IZ1 = 4.55, IH0 = 0.36, IH1 = 2.86;
    add(new THREE.BoxGeometry(W - 0.16, IH1 - IH0, IZ1 - IZ0), M.inner, mtx(0, (IH0 + IH1) / 2, (IZ0 + IZ1) / 2));
    add(B(W - 0.12, 0.04, IZ1 - IZ0), M.floor, mtx(0, IH0 + 0.02, (IZ0 + IZ1) / 2));
    add(B(W - 0.12, 0.2, 3.1), M.floor, mtx(0, 0.56, 3.0)); // vyvýšená zadná časť
    // sedadlá (dvojice vľavo, jednotky vpravo okrem dverí), opierky
    const seatsZ = [];
    for (let z = -2.9; z < 4.2; z += 0.78) {
      for (const x of [-0.82, -0.38]) seatsZ.push([x, z]);
      if (!(z > 0.15 && z < 1.85) && z > -3.0) seatsZ.push([0.82, z]);
    }
    for (const [x, z] of seatsZ) { const fy = z > 1.45 ? 0.66 : 0.38; add(B(0.42, 0.1, 0.42), M.seat, mtx(x, fy + 0.42, z)); add(B(0.42, 0.55, 0.08), M.seat, mtx(x, fy + 0.72, z + 0.21, -0.12, 0, 0)); }
    // madlá: žlté zvislé tyče a vodorovné pod stropom
    for (const [x, z] of [[0.55, -3.3], [-0.15, -2.2], [0.15, -0.6], [0.55, 0.25], [0.55, 1.75], [-0.15, 1.2], [-0.15, 2.9]]) add(new THREE.CylinderGeometry(0.018, 0.018, IH1 - IH0 - 0.05, 8), M.pole, mtx(x, (IH0 + IH1) / 2, z));
    for (const x of [-0.5, 0.5]) { const c = new THREE.CylinderGeometry(0.016, 0.016, IZ1 - IZ0 - 1.2, 8); c.rotateX(Math.PI / 2); add(c, M.pole, mtx(x, IH1 - 0.22, 0.2)); }
    // stanovište vodiča vľavo vpredu: palubná doska, sedadlo, volant
    add(B(2.0, 0.34, 0.42), M.dash, mtx(-0.1, 1.08, -4.42)); add(B(0.5, 0.55, 0.5), M.seat, mtx(-0.62, 0.82, -3.75));
    { const sw = new THREE.TorusGeometry(0.2, 0.022, 8, 24); add(sw, M.dash, mtx(-0.62, 1.3, -4.08, -1.0, 0, 0)); }
    for (const d of DOORS) {
      for (const [a, b, c2, e] of [[d.z0 - 0.02, d.z0 + 0.02, d.y0, d.y1], [d.z1 - 0.02, d.z1 + 0.02, d.y0, d.y1], [d.z0, d.z1, d.y1 - 0.02, d.y1 + 0.03]]) add(B(0.08, e - c2, b - a), M.black, mtx(HW - 0.04, (c2 + e) / 2, (a + b) / 2));
      add(B(0.5, 0.04, d.z1 - d.z0), M.floor, mtx(HW - 0.25, d.y0 - 0.02, (d.z0 + d.z1) / 2));
    }
    const merged = [];
    for (const [mat, list] of parts) { const g = mergeGeometries(list, false); g.computeBoundingSphere(); g.userData.shared = true; merged.push([g, mat]); }
    shellGeo.userData.shared = glassGeo.userData.shared = wsGeo.userData.shared = true;
    // ---------------------------------------------------------------- dvere: krídla s textúrou (rám, sklo, šošovkový pruh na predných)
    const leafTex = (w, h, front, rearLeaf) => {
      const px = 128, ph = Math.round(px * h / w), c = document.createElement('canvas'); c.width = px; c.height = ph; const g = c.getContext('2d');
      g.fillStyle = 'rgba(10,14,17,0.55)'; g.fillRect(0, 0, px, ph); // sklo
      g.strokeStyle = '#0b0c0e'; g.lineWidth = 9; g.strokeRect(4.5, 4.5, px - 9, ph - 9); // rám
      if (front) {
        const yb = ph * (1 - (1.3 - 0.33) / (2.8 - 0.33)), yt = ph * (1 - (1.02 - 0.33) / (2.8 - 0.33));
        g.fillStyle = '#0b0c0e'; g.fillRect(0, yb, px, yt - yb);
        // tyrkysová „šošovka“ cez obe krídla (začína pri zadnom ráme, končí špicom v prednom krídle)
        g.fillStyle = `rgb(${COL.teal.join(',')})`; g.beginPath();
        const my = (yb + yt) / 2, hh = (yt - yb) * 0.42;
        if (rearLeaf) { g.moveTo(px * 0.04, my - hh * 0.75); g.quadraticCurveTo(px * 0.5, my - hh * 1.05, px, my - hh * 0.95); g.lineTo(px, my + hh * 0.95); g.quadraticCurveTo(px * 0.5, my + hh * 1.05, px * 0.04, my + hh * 0.75); g.closePath(); g.fill(); g.fillStyle = '#050506'; g.fillRect(px * 0.18, my - hh * 0.3, px * 0.14, hh * 0.6); }
        else { g.moveTo(0, my - hh * 0.95); g.quadraticCurveTo(px * 0.45, my - hh * 0.8, px * 0.78, my); g.quadraticCurveTo(px * 0.45, my + hh * 0.8, 0, my + hh * 0.95); g.closePath(); g.fill();
          g.fillStyle = '#ffffff'; g.beginPath(); g.arc(px * 0.27, my, hh * 0.6, 0, Math.PI * 2); g.fill(); g.fillStyle = '#1a6fc4'; g.beginPath(); g.arc(px * 0.27, my, hh * 0.5, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff'; g.fillRect(px * 0.255, my - hh * 0.3, px * 0.03, hh * 0.6); }
      } else if (rearLeaf) { g.fillStyle = '#1a6fc4'; g.beginPath(); g.arc(px * 0.5, ph * 0.42, px * 0.09, 0, Math.PI * 2); g.fill(); }
      // gumové tesnenie v strede
      g.fillStyle = '#060607'; g.fillRect(rearLeaf ? px - 5 : 0, 0, 5, ph);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    };
    const doorMats = DOORS.map((d) => [true, false].map((rearLeaf) => new THREE.MeshStandardMaterial({ map: leafTex((d.z1 - d.z0) / 2, d.y1 - d.y0, !!d.front, rearLeaf), transparent: true, roughness: 0.08, metalness: 0.3, depthWrite: false })));
    // krídlo dverí: vonkajšia stena s textúrou + ostatných 5 stien čiernych v jednej skupine (2 kreslenia namiesto 6)
    const doorGeos = DOORS.map((d) => { const g = new THREE.BoxGeometry(0.03, d.y1 - d.y0, (d.z1 - d.z0) / 2 - 0.006); g.clearGroups(); g.addGroup(0, 6, 0); g.addGroup(6, 30, 1); g.userData.shared = true; return g; });
    // ---------------------------------------------------------------- koleso: pneumatika + oceľový disk s otvormi, náboj, matice
    const wheel = (() => {
      const r = WR, w = 0.3, tire = [], rim = [], dark = [];
      const prof = []; const n = 14; // profil pneumatiky (zaoblený)
      for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI; prof.push(new THREE.Vector2(r - 0.13 + 0.13 * Math.cos(a) * 1.0 + 0.0, w / 2 * Math.sin(a))); }
      const lat = new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(p.x, p.y)), 40); tire.push(lat);
      const inner = new THREE.CylinderGeometry(r - 0.13, r - 0.13, w * 0.92, 40, 1, true); tire.push(inner);
      // disk: plocha s 10 otvormi (tmavé kruhy), lem
      for (const s of [1, -1]) {
        const disc = new THREE.CylinderGeometry(r - 0.135, r - 0.135, 0.02, 40); disc.translate(0, s * (w / 2 - 0.05), 0); rim.push(disc);
        const ringG = new THREE.TorusGeometry(r - 0.15, 0.018, 8, 40); ringG.rotateX(Math.PI / 2); ringG.translate(0, s * (w / 2 - 0.035), 0); rim.push(ringG);
        for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, h = new THREE.CircleGeometry(0.03, 12); h.rotateX(-s * Math.PI / 2); h.translate(Math.cos(a) * 0.235, s * (w / 2 - 0.038), Math.sin(a) * 0.235); dark.push(h); }
        const hub = new THREE.CylinderGeometry(0.11, 0.13, 0.06, 24); hub.translate(0, s * (w / 2 - 0.02), 0); rim.push(hub);
        for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + 0.3, nut = new THREE.CylinderGeometry(0.014, 0.014, 0.03, 6); nut.translate(Math.cos(a) * 0.15, s * (w / 2 + 0.005), Math.sin(a) * 0.15); rim.push(nut); }
      }
      const toNI = (l) => mergeGeometries(l.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; }), false);
      const geo = mergeGeometries([toNI(tire), toNI(rim), toNI(dark)], true); geo.rotateZ(Math.PI / 2); geo.userData.shared = true;
      return { geo, mats: [M.rubber, M.steel, M.black] };
    })();
    SH = { shellGeo, glassGeo, wsGeo, merged, M, doorMats, doorGeos, wheel, lampSpots, seats: seatsZ.map(([x, z]) => [x, z, z > 1.45 ? 0.66 : 0.38]), ms: Math.round(performance.now() - t0), tris: (shellIdx.length + glassIdx.length + wsIdx.length) / 3 };
    return SH;
  }
  // ---------------------------------------------------------------- jedna inštancia (zdieľané geometrie, vlastné LED a dvere)
  function instance() {
    const S = SH || build(), grp = new THREE.Group();
    const mk = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; grp.add(o); return o; };
    mk(S.shellGeo, S.M.paint); const gl = mk(S.glassGeo, S.M.glass, false); gl.renderOrder = 2; const ws = mk(S.wsGeo, S.M.ws, false); ws.renderOrder = 2;
    for (const [g, m] of S.merged) mk(g, m, m !== S.M.inner && m !== S.M.liner);
    // LED tabule: predná (za čelným sklom hore), zadná (za zadným oknom), bočná (za prvým oknom vpravo)
    const leds = [];
    const led = (w, h, x, y, z, ry) => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 32; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false }); m.userData.own = m.userData.ownMap = true; const g = new THREE.PlaneGeometry(w, h); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = ry; grp.add(o); leds.push({ cv, t, mesh: o }); return o; };
    const yF = 2.68; led(1.7, 0.21, 0, yF, zFront(yF) + 0.07, Math.PI); // čelo (otočené dopredu)
    led(1.1, 0.19, 0, 2.6, zRear(2.6) - 0.06, 0);
    led(1.0, 0.16, HW - 0.07, 2.58, -2.6, Math.PI / 2);
    // dvere (krídla): predné a stredné, pravá strana
    const doors = [];
    DOORS.forEach((d, di) => {
      const hw = (d.z1 - d.z0) / 2;
      [-1, 1].forEach((k, li) => {
        const zc = (d.z0 + d.z1) / 2 + k * hw / 2, piv = new THREE.Group(); piv.position.set(HW - 0.005, (d.y0 + d.y1) / 2, zc); grp.add(piv);
        // k = −1 predné krídlo (smerom k čelu), +1 zadné
        const m = new THREE.Mesh(S.doorGeos[di], [S.doorMats[di][k > 0 ? 0 : 1], S.M.black]); m.castShadow = true; piv.add(m);
        m.userData.dyn = true; piv.userData.dyn = true; piv.userData.base = piv.position.clone(); piv.userData.k = k; piv.userData.w = hw;
        doors.push(piv);
      });
    });
    // cestujúci (siluety) – sediaci pri oknách
    const pax = new THREE.Group(); grp.add(pax);
    return { group: grp, leds, doors, pax, seats: S.seats, lampSpots: S.lampSpots, doorZ: [(DOORS[0].z0 + DOORS[0].z1) / 2, (DOORS[1].z0 + DOORS[1].z1) / 2], wheel: S.wheel, dims: { L, W, H: YT, WR, WZ } };
  }
  // jas interiéru (1 = rozsvietený v noci, 0.3 = cez deň zhasnutý)
  const setInterior = (v) => { const S = SH || build(); S.M.inner.color.setScalar(v); S.M.glass.opacity = v > 0.6 ? 0.5 : 0.88; S.M.ws.opacity = v > 0.6 ? 0.42 : 0.72; };
  return { instance, setInterior, build: () => SH || build(), get shared() { return SH; }, dims: { L, W, YT, WR, WZ, HW, HL } };
})();
