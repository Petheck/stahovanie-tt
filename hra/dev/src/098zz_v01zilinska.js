// =====================================================================
//  VERZIA 01 · Žilinská cesta podľa záberov Street View od používateľa
//  (19 záberov od križovatky s A. Hlinku po letisko, 5/2025 – 8/2026).
//
//  Zábery slúžia len ako predloha, do hry sa nevkladajú. Polohy a pôdorysy
//  budov sú z mapových dát a nemenia sa. Za behu sa opravujú zjavne chybné
//  údaje (výška, druh budovy), ktoré zábery vyvracajú, a dopĺňajú sa farby,
//  strechy, tabule podnikov a objekty pri ceste. Pri každej položke je zdroj
//  (č. záberu) a či ide o overený údaj, alebo odhad polohy či rozmeru.
// =====================================================================
const ZIL = {
  // [index, x, z, úprava, zdroj]  (úpravy spracuje 098zz_v01budovy.js)
  fix: [
    // križovatka s A. Hlinku (záber 1, 2)
    [6632, -3314, 382, { fc: 0xc2e2cb, rc: 0x9aa39c, noAwn: true }, 'Kocka – mätovozelená, výklady bez markíz, záber 1, 2'],
    [6625, -3338, 484, { fc: 0xe0a989 }, 'vežiak bližšie ku križovatke – lososovo-béžový s bielymi balkónmi, záber 1'],
    [6626, -3286, 511, { fc: 0xbcd9b4 }, 'vežiak ďalej – svetlozelený, záber 1'],
    [6631, -3256, 366, { fc: 0xe4a48c }, 'štvorpodlažná bytovka, lososová, záber 3'],
    [6633, -3209, 366, { fc: 0xe4a48c }, 'štvorpodlažná bytovka, lososová, záber 3'],
    // Billa, Emaila (záber 3, 4, 6)
    [6629, -3204, 482, { cls: 4, fc: 0xd9dbdc, rc: 0x8d9195 }, 'Billa – svetlosivý plášť bez okien, vstup pod prístreškom, záber 3, 4'],
    [6782, -3002, 461, { fc: 0xeeede8, rc: 0xb9bdc0, hip: true, slope: 0.22, noAwn: true }, 'Emaila – biela, plochá sivá strecha, červený pás, záber 6'],
    // Aquacentrum a okolie Kláštorskej (záber 7 – 10)
    [8443, -2514, 599, { fc: 0xf2f1ec, rc: 0xb23a2b, roofAfter: 2 }, 'Aquacentrum – biela, červená valbová strecha zo škridly, záber 7, 8'],
    [8623, -2541, 549, { fc: 0xe8eaeb, rc: 0x2c5ea6, hip: true, slope: 0.18 }, 'Inštalatérske centrum – biela hala, modrá plechová strecha, záber 7, 8'],
    [8425, -2438, 630, { cls: 2, h: 4.6, fc: 0x9fb1c2, rc: 0x6c4b3b, hip: true, slope: 0.32, noAwn: true }, 'Versi / COOP / Z-Box – prízemná modrosivá budova s hnedou krytinou (v dátach 19 m bytovka), záber 9, 10'],
    [8426, -2460, 654, { fc: 0xd8b7c5, rc: 0x45474b, roof: 2 }, 'Kozmetika – ružová, tmavá valba (priradenie pravdepodobné), záber 9'],
    [8427, -2454, 672, { fc: 0xf1f0ea, rc: 0xb8492e }, 'biely dom s oranžovou škridlou (priradenie pravdepodobné), záber 10'],
    // cintorín (záber 11, 12)
    [8291, -2178, 700, { cls: 3, h: 5.5, fc: 0xecebe6 }, 'budova v areáli cintorína (v dátach 16 m bytovka, na záberoch nie je) – výška odhad'],
    // Pod Párovcami (záber 14)
    [3626, -2071, 716, { fc: 0xd4ad64, rc: 0x47494c }, 'okrový dom pri ceste, tmavá krytina, záber 14'],
    [3627, -2057, 712, { fc: 0xb6b9ba, rc: 0x3f4144, h: 3.8 }, 'Hostinec – sivý prízemný s tmavou valbou (v dátach 6,5 m), záber 14'],
    [3624, -2032, 711, { fc: 0xd8987f }, 'lososová poschodová budova, záber 14'],
    [3663, -1985, 753, { fc: 0xe8dcbf }, 'krémová bytovka so zelenými sklenými balkónmi, záber 14'],
    // GARCO, TiLES, hala pri múzeu (záber 15, 16)
    [3623, -2000, 708, { cls: 2, h: 7.5, fc: 0x8e9397, rc: 0x5d6064, noAwn: true }, 'predajňa dverí a podláh (v dátach 16 m bytovka), dve podlažia, záber 15'],
    [3682, -1970, 686, { fc: 0xc65b33, roof: 0 }, 'TiLES – oranžovočervená, rovná strecha, záber 15'],
    [3681, -1924, 682, { fc: 0xd6cfc0 }, 'béžovosivá štvorpodlažná bytovka s anténami, záber 15'],
    [3679, -1854, 669, { cls: 4, h: 9.0, fc: 0xd7d9da, rc: 0x9ea3a6, hip: true, slope: 0.12 }, 'dlhá sivá hala (v dátach 37 m bytovka), záber 16'],
  ],
  // tabule podnikov z dát nahradené vlastnými (podľa názvu bodu)
  hideSigns: ['Billa supermarket', 'Emaila', 'Versi beauty lounge', 'GARGO krbové štúdio', 'Kúpeľnové štúdio | TiLES', 'nákupné stredisko Kocka', 'Kocka'],
};
for (const f of ZIL.fix) V01_BUDOVY.fix.push(f);

// ---------------------------------------------------------------- tabule (atlas textúr)
// druh: [text, šírka m, výška m, pozadie, písmo, farba písma, svieti]
const ZIL_SIGNS = {
  kocka: ['KOCKA', 4.4, 1.05, '#cfe7d5', 'bold 150px Arial', '#1d6a38', true],
  billa: ['BILLA', 4.6, 1.15, '#ffd500', 'italic 900 170px Arial', '#e2001a', true],
  billaS: ['BILLA', 1.7, 0.95, '#ffd500', 'italic 900 150px Arial', '#e2001a', true],
  lidl: ['LIDL', 1.5, 1.5, '#0050aa', 'italic 900 120px Arial', '#0050aa', true],
  emaila: ['EMAILA     FARBY · LAKY · FASÁDY', 21, 0.78, '#c8102e', 'bold 120px Arial', '#ffffff', true],
  aqua: ['AQUACENTRUM', 5.2, 0.9, '#ffffff', 'italic 900 140px Arial', '#1f4fa8', true],
  ak: ['AK ČERPADLÁ', 2.6, 0.55, '#ffffff', 'bold 110px Arial', '#1f4fa8', false],
  instal: ['INŠTALATÉRSKE CENTRUM', 7.6, 0.62, '#f4f5f6', 'bold 120px Arial', '#1f4fa8', true],
  aquaLogo: ['AQUA centrum', 3.4, 1.0, '#f4f5f6', 'italic 900 130px Arial', '#1f4fa8', false],
  kozmetika: ['KOZMETIKA', 3.6, 0.55, '#3b3c3e', 'bold 110px Georgia', '#f2f2f2', true],
  versi: ['versi', 5.0, 1.9, '#d9caa1', '300 260px Georgia', '#4a3427', false],
  hostinec: ['HOSTINEC', 3.2, 0.5, '#f1f1ef', 'bold 120px Arial', '#c22a2f', true],
  dvere: ['DVERE · PODLAHY · TAPETY · TERASY', 12, 0.62, '#8e9397', 'bold 110px Arial', '#26282a', false],
  tiles: ['TILES', 4.2, 2.8, '#1d1e20', 'bold 220px Arial', '#f4f4f4', true],
  garco: ['GARCO interiérové štúdio', 6.2, 0.95, '#151617', 'bold 120px Arial', '#f1f1f1', false],
};
function zilSignAtlas() {
  if (zilSignAtlas.a) return zilSignAtlas.a;
  const W = 2048, cv = document.createElement('canvas'); cv.width = W; cv.height = 2048;
  const g = cv.getContext('2d'), uv = {};
  let x = 0, y = 0, rowH = 0;
  for (const [k, [txt, w, h, bg, font, fg]] of Object.entries(ZIL_SIGNS)) {
    const pw = Math.min(W, Math.round(w * 96)), ph = Math.max(48, Math.round(h * 160));
    if (x + pw > W) { x = 0; y += rowH + 4; rowH = 0; }
    g.fillStyle = bg; g.fillRect(x, y, pw, ph);
    if (k === 'lidl') { // modrý štvorec, žltý kruh, červený okraj kruhu, modrý nápis
      g.fillStyle = '#ffe500'; g.beginPath(); g.arc(x + pw / 2, y + ph / 2, ph * 0.4, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#e60a14'; g.lineWidth = ph * 0.035; g.stroke();
    }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = font; const m = /(\d+)px/.exec(font); let size = m ? +m[1] : 100;
    g.font = fs; while ((g.measureText(txt).width > pw * 0.9 || size > ph * 0.82) && size > 12) { size -= 4; fs = font.replace(/\d+px/, size + 'px'); g.font = fs; }
    g.fillText(txt, x + pw / 2, y + ph / 2 + size * 0.04);
    uv[k] = [x / W, 1 - (y + ph) / 2048, (x + pw) / W, 1 - y / 2048];
    x += pw + 4; rowH = Math.max(rowH, ph);
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return (zilSignAtlas.a = { tex, uv });
}

// ---------------------------------------------------------------- objekty pri ceste
class V01Zilinska {
  constructor(game) {
    this.g = game; this.colls = []; this.lamps = []; // lamps: rozhranie SBuild (stĺpy tu nie sú)
    const C = game.city, T = stnTextures(), A = zilSignAtlas();
    const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.9, metalness: 0 }, o));
    const refl = typeof cityReflection === 'function' ? cityReflection() : null;
    this.M = {
      plaster: std({ map: CITY_TEX.plaster || null, roughness: 0.95 }),
      concrete: std({ map: T.concrete, roughness: 0.92 }),
      metal: std({ roughness: 0.45, metalness: 0.55 }),
      paint: std({ roughness: 0.55 }),
      glass: std({ color: 0x1a2128, roughness: 0.08, metalness: 0.5, envMap: refl, envMapIntensity: 0.9 }),
      poly: new THREE.MeshStandardMaterial({ color: 0xe8eef0, roughness: 0.25, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }),
      shop: new THREE.MeshStandardMaterial({ color: 0x2a2620, emissive: 0xffe2a0, emissiveIntensity: 0.55, roughness: 0.2, vertexColors: true }),
      ground: new Set(),
    };
    this.signMat = new THREE.MeshStandardMaterial({ map: A.tex, roughness: 0.5, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    this.signLit = new THREE.MeshStandardMaterial({ map: A.tex, emissiveMap: A.tex, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    this.sg = { lit: [[], [], []], dim: [[], [], []] }; // pozície, uv, normály
    this.zl = C.lines.filter((L) => L.name === 'Žilinská cesta' && L.cls === 2);
    this.F = stnFrame({ o: [-2700, 600], u: [1, 0] });
    const b = new SBuild(this, this.F);
    this.buildings(b, C);
    this.cemetery(b);
    this.memorial(b);
    this.groups = [b.finish(game.base.group, 'zilinska')];
    this.finishSigns(game.base.group);
  }
  // najbližší bod Žilinskej (absolútne súradnice) a smer cesty
  road(x, z) {
    let best = { d: 1e9 };
    for (const L of this.zl) { const p = L.pts; for (let k = 0; k + 3 < p.length; k += 2) {
      const ax = p[k], az = p[k + 1], dx = p[k + 2] - ax, dz = p[k + 3] - az, l2 = dx * dx + dz * dz || 1, t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1);
      const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz), l = Math.sqrt(l2);
      if (d < best.d) best = { d, x: px, z: pz, ux: dx / l, uz: dz / l };
    } }
    return best;
  }
  // stena budovy otočená k bodu (napr. k ceste): {x1,z1,x2,z2,L,ux,uz,nx,nz}
  wallToward(C, i, tx, tz, minL = 3) {
    const R = C.rings(i)[0], m = R.length / 2; let best = null, bs = -1e9;
    let a2 = 0; for (let k = 0; k < m; k++) { const k2 = (k + 1) % m; a2 += R[k * 2] * R[k2 * 2 + 1] - R[k2 * 2] * R[k * 2 + 1]; }
    const sg = a2 > 0 ? 1 : -1;
    for (let k = 0; k < m; k++) {
      const k2 = (k + 1) % m, x1 = R[k * 2], z1 = R[k * 2 + 1], x2 = R[k2 * 2], z2 = R[k2 * 2 + 1], L = Math.hypot(x2 - x1, z2 - z1); if (L < minL) continue;
      const nx = (z2 - z1) / L * sg, nz = -(x2 - x1) / L * sg, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, dl = Math.hypot(tx - mx, tz - mz) || 1;
      const sc = ((tx - mx) * nx + (tz - mz) * nz) / dl + L * 0.002;
      if (sc > bs) { bs = sc; best = { x1, z1, x2, z2, L, ux: (x2 - x1) / L, uz: (z2 - z1) / L, nx, nz, k }; }
    }
    return best;
  }
  // tabuľa na stene: u = podiel dĺžky steny, y = výška stredu
  signOnWall(w, key, u, y, off = 0.07, scale = 1) {
    const [, sw, sh, , , , lit] = ZIL_SIGNS[key], cx = w.x1 + w.ux * w.L * u + w.nx * off, cz = w.z1 + w.uz * w.L * u + w.nz * off;
    this.sign(key, cx, y, cz, w.ux, w.uz, w.nx, w.nz, sw * scale, sh * scale, lit);
  }
  // obdĺžnik tabule v absolútnych súradniciach: (ux, uz) smer zľava doprava pri pohľade spredu, (nx, nz) normála
  sign(key, cx, cy, cz, ux, uz, nx, nz, sw, sh, lit) {
    const [u0, v0, u1, v1] = zilSignAtlas().uv[key], S = lit ? this.sg.lit : this.sg.dim;
    // pri pohľade spredu (proti normále) je smer zľava doprava (nz, −nx)
    if (ux * nz - uz * nx < 0) { ux = -ux; uz = -uz; }
    const hx = ux * sw / 2, hz = uz * sw / 2, h2 = sh / 2;
    const P = [[cx - hx, cy - h2, cz - hz], [cx + hx, cy - h2, cz + hz], [cx + hx, cy + h2, cz + hz], [cx - hx, cy + h2, cz - hz]];
    const base = S[0].length / 3;
    for (const p of P) S[0].push(p[0], p[1], p[2]);
    S[1].push(u0, v0, u1, v0, u1, v1, u0, v1);
    for (let k = 0; k < 4; k++) S[2].push(nx, 0, nz);
    (S.idx ||= []).push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  finishSigns(parent) {
    for (const [S, mat] of [[this.sg.lit, this.signLit], [this.sg.dim, this.signMat]]) {
      if (!S[0].length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(S[0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(S[1], 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(S[2], 3));
      g.setIndex(S.idx); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.name = 'zilinska-tabule'; m.layers.enable(28); parent.add(m);
    }
  }
  L(x, z) { return this.F.L(x, z); }
  // ------------------------------------------------ budovy: prístrešky, pylóny, tabule
  buildings(b, C) {
    const at = (i, x, z) => i < C.n && Math.abs(C.bx[i] - x) < 3 && Math.abs(C.bz[i] - z) < 3;
    const roadW = (i) => { const r = this.road(C.bx[i], C.bz[i]); return this.wallToward(C, i, r.x, r.z); };
    // Kocka: vyššia kocka nad nárožím ku križovatke s nápismi KOCKA (záber 1, 2; rozmer kocky odhad)
    if (at(6632, -3314, 382)) {
      const h = C.bh[6632], x0 = -3336, x1 = -3320, z0 = 384, z1 = 400;
      const [a, c] = this.L(x0, z0), [e, f] = this.L(x1, z1);
      b.box(this.M.plaster, a, h - 0.2, c, e, h + 3.6, f, 0xcfe7d5, 2.4);
      b.box(this.M.metal, a - 0.05, h + 3.6, c - 0.05, e + 0.05, h + 3.75, f + 0.05, 0xb7c1ba, 0);
      this.sign('kocka', (x0 + x1) / 2, h + 2.1, z1 + 0.06, 1, 0, 0, 1, 4.4, 1.05, true);   // k Žilinskej (východ)
      this.sign('kocka', x0 - 0.06, h + 2.1, (z0 + z1) / 2, 0, 1, -1, 0, 4.4, 1.05, true);   // k ulici A. Hlinku (juh)
      const w = roadW(6632); if (w) this.signOnWall(w, 'kocka', 0.3, 3.2, 0.08, 0.8);
    }
    // Lidl: pylón na rohu križovatky (záber 1; poloha odhad)
    this.pylon(b, -3398, 451, 5.2, 'lidl', 1.5, 1.5, 0x6d7174);
    // Billa: bronzový prístrešok nad vstupom v JZ rohu, presklenie, nápisy, pylón pri ceste (záber 3, 4)
    if (at(6629, -3204, 482)) {
      const xs = -3231, zw = 469, ex = -3214;
      const [a, c] = this.L(xs - 3.8, zw - 4.6), [e, f] = this.L(ex, zw + 0.2);
      b.box(this.M.paint, a, 3.15, c, e, 4.45, f, 0x8b6a4f, 0);
      const [a2, c2] = this.L(xs - 3.8, zw), [e2, f2] = this.L(xs + 0.2, zw + 9);
      b.box(this.M.paint, a2, 3.15, c2, e2, 4.45, f2, 0x8b6a4f, 0);
      for (const [px, pz] of [[xs - 3.5, zw - 4.3], [ex - 0.3, zw - 4.3], [xs - 3.5, zw + 8.6]]) { const [p, q] = this.L(px, pz); b.box(this.M.metal, p - 0.1, 0, q - 0.1, p + 0.1, 3.15, q + 0.1, 0x3b3d40, 0); }
      // presklený vstup so žltým interiérom
      const [g0, h0] = this.L(xs + 0.3, zw - 0.06), [g1, h1] = this.L(ex - 0.5, zw - 0.02);
      b.box(this.M.shop, g0, 0.05, h0, g1, 3.05, h1, 0xffffff, 0);
      this.sign('billa', (xs + ex) / 2 - 1.5, 3.8, zw - 4.66, 1, 0, 0, -1, 4.6, 1.15, true);
      this.sign('billa', xs - 3.86, 3.8, zw + 3, 0, 1, -1, 0, 4.0, 1.0, true);
      // dva tmavé reklamné panely na dlhej stene k ceste
      for (const xm of [-3200, -3186]) { const [p, q] = this.L(xm - 4, zw - 0.06), [r, s] = this.L(xm + 4, zw - 0.01); b.box(this.M.paint, p, 0.9, q, r, 3.2, s, 0x3d4043, 0); }
      this.pylon(b, -3240, 456, 6.0, 'billaS', 1.7, 0.95, 0x8b8f92);
      // kontajnery pri chodníku (záber 3): 2 zelené, 3 sivé so zelenými vekami
      for (let k = 0; k < 5; k++) { const [p, q] = this.L(-3262 + k * 1.6, 457.5), green = k < 2; b.box(this.M.paint, p - 0.7, 0, q - 0.55, p + 0.7, 1.35, q + 0.55, green ? 0x3f6b3d : 0x9aa0a3, 0); b.box(this.M.paint, p - 0.72, 1.35, q - 0.6, p + 0.72, 1.5, q + 0.6, 0x3f6b3d, 0); }
    }
    // Emaila: červený pás s nápisom, dve oblúkové strechy nad vstupmi, pletivový plot (záber 6)
    if (at(6782, -3002, 461)) {
      const w = roadW(6782);
      if (w) {
        // rámec steny: x pozdĺž steny, z dovnútra; pri ľavotočivej báze začať z druhého konca
        let sx = w.x1, sz = w.z1, ux = w.ux, uz = w.uz;
        if (uz * w.nx - ux * w.nz < 0) { sx = w.x2; sz = w.z2; ux = -ux; uz = -uz; }
        const [lx, lz] = this.L(sx, sz);
        b.pushM(new THREE.Matrix4().makeBasis(new THREE.Vector3(ux, 0, uz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-w.nx, 0, -w.nz)).setPosition(lx, 0, lz));
        b.box(this.M.paint, -0.1, 3.05, -0.12, w.L + 0.1, 3.95, 0.02, 0xc8102e, 0);
        for (const uc of [w.L * 0.36, w.L * 0.6]) {
          b.box(this.M.shop, uc - 2.4, 0.05, -0.04, uc + 2.4, 2.7, 0.0, 0xffffff, 0);
          // oblúková priesvitná strieška (polovica valca nad vstupom, vystupuje 2,5 m)
          const arch = new THREE.CylinderGeometry(1.25, 1.25, 4.8, 14, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.55, 1).translate(uc, 2.85, -1.25);
          b.add(this.M.poly, arch, 0xffffff, 0);
          for (const ue of [uc - 2.4, uc + 2.4]) b.box(this.M.metal, ue - 0.04, 0, -2.45, ue + 0.04, 2.85, -2.37, 0x6f7275, 0);
        }
        b.pop();
        this.signOnWall(w, 'emaila', 0.5, 3.5, 0.15);
      }
    }
    // Aquacentrum: modrý pylón s nápisom (záber 7, 8; poloha odhad), tabuľa Inštalatérskeho centra
    if (at(8443, -2514, 599)) {
      const w = roadW(8443); if (w) this.signOnWall(w, 'ak', 0.75, 2.3, 0.08);
      const r = this.road(-2511, 581); const px = r.x + (-2511 - r.x) * 0.55, pz = r.z + (581 - r.z) * 0.55;
      const [p, q] = this.L(px, pz);
      b.box(this.M.paint, p - 0.35, 0, q - 0.2, p + 0.35, 6.6, q + 0.2, 0x1f4fa8, 0);
      this.pylonFaces('aqua', px, 6.2, pz, r.ux, r.uz, 5.2, 0.9, true);
    }
    if (at(8623, -2541, 549)) {
      const w = roadW(8623);
      if (w) { this.signOnWall(w, 'instal', 0.55, 3.2, 0.08); this.signOnWall(w, 'aquaLogo', 0.15, 3.1, 0.08); }
    }
    // Versi (záber 10), Kozmetika so strieškou (záber 9), Hostinec (záber 14), TiLES / GARCO (záber 15)
    if (at(8425, -2438, 630)) { const w = roadW(8425); if (w) this.signOnWall(w, 'versi', 0.35, 2.55, 0.08); }
    if (at(8426, -2460, 654)) {
      const w = roadW(8426);
      if (w) { this.signOnWall(w, 'kozmetika', 0.5, 2.85, 0.95); const cx = w.x1 + w.ux * w.L * 0.5, cz = w.z1 + w.uz * w.L * 0.5; const [p, q] = this.L(cx + w.nx * 0.45, cz + w.nz * 0.45);
        b.push(p, 2.55, q, Math.atan2(-w.uz, w.ux)); b.box(this.M.paint, -2.0, 0, -0.45, 2.0, 0.6, 0.45, 0x3b3c3e, 0); b.pop(); }
    }
    if (at(3627, -2057, 712)) { const w = roadW(3627); if (w) this.signOnWall(w, 'hostinec', 0.5, 2.65, 0.08); }
    if (at(3623, -2000, 708)) { const w = roadW(3623); if (w) this.signOnWall(w, 'dvere', 0.55, 6.1, 0.08); }
    if (at(3682, -1970, 686)) { const w = roadW(3682); if (w) this.signOnWall(w, 'tiles', 0.5, 3.6, 0.08); }
    if (at(3623, -2000, 708)) { // nízky múrik s plachtou GARCO pred predajňou (poloha odhad)
      const r = this.road(-1992, 712), px = r.x + (-1992 - r.x) / (r.d || 1) * 7.5, pz = r.z + (712 - r.z) / (r.d || 1) * 7.5;
      const [p, q] = this.L(px, pz); b.push(p, 0, q, Math.atan2(-r.uz, r.ux)); b.box(this.M.concrete, -3.3, 0, -0.15, 3.3, 1.25, 0.15, 0xb4b2ac, 1.5); b.pop();
      const nx = (px - r.x) / (r.d || 1), nz = (pz - r.z) / (r.d || 1);
      this.sign('garco', px - nx * 0.17, 0.75, pz - nz * 0.17, r.ux, r.uz, -nx, -nz, 6.2, 0.95, false);
    }
  }
  pylonFaces(key, x, y, z, ux, uz, sw, sh, lit) {
    // dve strany tabule kolmo na cestu (čitateľné z oboch smerov jazdy)
    this.sign(key, x + ux * 0.21, y, z + uz * 0.21, -uz, ux, ux, uz, sw, sh, lit);
    this.sign(key, x - ux * 0.21, y, z - uz * 0.21, uz, -ux, -ux, -uz, sw, sh, lit);
  }
  // pylón: stĺp a obojstranná tabuľa otočená naprieč cestou
  pylon(b, x, z, H, key, sw, sh, col) {
    const r = this.road(x, z), [p, q] = this.L(x, z);
    b.box(this.M.metal, p - 0.12, 0, q - 0.12, p + 0.12, H - sh / 2, q + 0.12, col, 0);
    b.push(p, H, q, Math.atan2(-r.uz, r.ux) + Math.PI / 2); b.box(this.M.paint, -sw / 2 - 0.05, -sh / 2 - 0.05, -0.2, sw / 2 + 0.05, sh / 2 + 0.05, 0.2, col, 0); b.pop();
    this.pylonFaces(key, x, H, z, r.ux, r.uz, sw, sh, true);
  }
  // ------------------------------------------------ cintorín: biely múr so sivou krycou doskou, brána s piliermi a lampášmi (záber 11, 12)
  cemetery(b) {
    const front = [[-2274, 728.6], [-2193, 729.4], [-2189, 714], [-2136, 705]], gateX = -2248, gw = 3.6;
    for (let k = 0; k + 1 < front.length; k++) {
      const [ax, az] = front[k], [bx, bz] = front[k + 1];
      const segs = (k === 0) ? [[ax, az, gateX - gw / 2 - 0.55, az + (gateX - gw / 2 - 0.55 - ax) / (bx - ax) * (bz - az)], [gateX + gw / 2 + 0.55, az + (gateX + gw / 2 + 0.55 - ax) / (bx - ax) * (bz - az), bx, bz]] : [[ax, az, bx, bz]];
      for (const [sx, sz, ex, ez] of segs) {
        const [p0, q0] = this.L(sx, sz), [p1, q1] = this.L(ex, ez), L = Math.hypot(p1 - p0, q1 - q0); if (L < 0.2) continue;
        b.push(p0, 0, q0, Math.atan2(-(q1 - q0), p1 - p0));
        b.box(this.M.plaster, 0, 0, -0.17, L, 1.95, 0.17, 0xeeede8, 2.4);
        b.box(this.M.concrete, -0.04, 1.95, -0.24, L + 0.04, 2.07, 0.24, 0x9c9a94, 1.5);
        b.box(this.M.plaster, 0, 0, -0.2, L, 0.32, 0.2, 0xb9b6ae, 2.4);
        b.coll(0, 0, -0.2, L, 2.1, 0.2);
        b.pop();
      }
    }
    // brána: dva piliere so strieškou, lampáše, tabuľky, čierne kované krídla
    const gz = 728.6 + (gateX - -2274) / (-2193 - -2274) * 0.8;
    for (const sg of [-1, 1]) {
      const [p, q] = this.L(gateX + sg * (gw / 2 + 0.55), gz);
      b.box(this.M.plaster, p - 0.55, 0, q - 0.55, p + 0.55, 2.75, q + 0.55, 0xeceae3, 2.4);
      b.box(this.M.concrete, p - 0.68, 2.75, q - 0.68, p + 0.68, 2.95, q + 0.68, 0xa19e97, 1.5);
      b.add(this.M.concrete, new THREE.ConeGeometry(0.66, 0.45, 4, 1).rotateY(Math.PI / 4).translate(p, 3.17, q), 0xa19e97, 1.5);
      b.box(this.M.metal, p - 0.15, 1.95, q + 0.56, p + 0.15, 2.35, q + 0.76, 0x1d1e20, 0);   // lampáš na čele
      b.box(this.M.paint, p - 0.3, 1.0, q + 0.555, p + 0.3, 1.45, q + 0.57, 0x4b4a46, 0);     // pamätná tabuľka
      b.coll(p - 0.55, 0, q - 0.55, p + 0.55, 2.9, q + 0.55);
    }
    for (const sg of [-1, 1]) { // krídla brány (zvislé prúty)
      for (let k = 0; k < 9; k++) { const x = gateX + sg * (0.1 + k * 0.2); const [p, q] = this.L(x, gz); b.box(this.M.metal, p - 0.015, 0.05, q - 0.015, p + 0.015, 1.95, q + 0.015, 0x18191b, 0); }
      const [pa, qa] = this.L(gateX + sg * 0.05, gz), [pb, qb] = this.L(gateX + sg * (gw / 2), gz);
      b.box(this.M.metal, Math.min(pa, pb), 1.85, qa - 0.02, Math.max(pa, pb), 1.92, qb + 0.02, 0x18191b, 0);
      b.box(this.M.metal, Math.min(pa, pb), 0.15, qa - 0.02, Math.max(pa, pb), 0.21, qb + 0.02, 0x18191b, 0);
    }
  }
  // ------------------------------------------------ pamätník s krížom, stožiare, čierny plot (záber 17; poloha v parčíku z dát, rozmer odhad)
  memorial(b) {
    const x = -1792, z = 723, [p, q] = this.L(x, z);
    b.box(this.M.concrete, p - 3.2, 0, q - 2.6, p + 3.2, 0.12, q + 2.6, 0xcfc9bd, 1.5);         // štrková plocha
    b.box(this.M.concrete, p - 1.3, 0.12, q - 0.7, p + 1.3, 0.55, q + 0.7, 0xb4b0a6, 1.5);       // podstavec
    b.box(this.M.concrete, p - 0.85, 0.55, q - 0.45, p + 0.85, 4.6, q + 0.45, 0xd8d4c9, 1.5);    // pylón
    // vystupujúci kríž na čele k ceste (−z)
    b.box(this.M.concrete, p - 0.14, 1.6, q - 0.52, p + 0.14, 4.1, q - 0.45, 0xbdb8ac, 0);
    b.box(this.M.concrete, p - 0.62, 3.25, q - 0.52, p + 0.62, 3.53, q - 0.45, 0xbdb8ac, 0);
    b.coll(p - 0.85, 0, q - 0.45, p + 0.85, 4.6, q + 0.45);
    for (let k = 0; k < 3; k++) { const fp = p + 5 + k * 2.2, fq = q + 4.5; b.cyl(this.M.metal, fp, 0, fq, 0.06, 9.5, 0xd5d7d8, 8, 0.045); }
    // čierny plot z panelov pozdĺž cesty
    const r0 = this.road(-1830, 712), r1 = this.road(-1712, 712);
    const off = 7.0, A0 = [r0.x, r0.z + off], A1 = [r1.x, r1.z + off];
    const [a0, c0] = this.L(A0[0], A0[1]), [a1, c1] = this.L(A1[0], A1[1]), L = Math.hypot(a1 - a0, c1 - c0), n = Math.round(L / 2.5);
    b.push(a0, 0, c0, Math.atan2(-(c1 - c0), a1 - a0));
    for (let k = 0; k <= n; k++) b.box(this.M.metal, k * L / n - 0.04, 0, -0.04, k * L / n + 0.04, 1.45, 0.04, 0x1b1c1e, 0);
    for (let k = 0; k < n * 10; k++) { const u = (k + 0.5) * L / (n * 10); b.box(this.M.metal, u - 0.012, 0.1, -0.012, u + 0.012, 1.35, 0.012, 0x1b1c1e, 0); }
    b.box(this.M.metal, 0, 1.3, -0.03, L, 1.38, 0.03, 0x1b1c1e, 0); b.box(this.M.metal, 0, 0.12, -0.03, L, 0.2, 0.03, 0x1b1c1e, 0);
    b.pop();
  }
  roadAt(x) { // bod Žilinskej s danou súradnicou x (cesta tu vedie zhruba na sever)
    for (const L of this.zl) { const p = L.pts; for (let k = 0; k + 3 < p.length; k += 2) {
      const ax = p[k], az = p[k + 1], bx = p[k + 2], bz = p[k + 3]; if ((x - ax) * (x - bx) > 0 || Math.abs(bx - ax) < 1e-3) continue;
      const t = (x - ax) / (bx - ax); return { x, z: az + (bz - az) * t };
    } }
    return null;
  }
}
// ---------------------------------------------------------------- ploty z mapových dát: typ podľa záberov
// [x0, x1, z0, z1, typ] – celá línia plotu musí ležať v obdĺžniku
const ZIL_FENCES = [
  [-1905, -1800, 605, 708, 7, 'betónový panelový plot pred halou, záber 16'],
  [-1915, -1820, 712, 766, 7, 'betónový plot oproti hale, záber 16'],
  [-1810, -1530, 590, 702, 7, 'betónový plot pozdĺž múzea a parkoviska letiska, záber 17, 18'],
  [-3076, -2954, 442, 474, 0, 'pletivo pred Emailou, záber 6'],
];
// betónový plot s grafitmi pri zastávke pred odbočkou Pod Párovcami (záber 14) – v dátach chýba, poloha odhad
function v01ExtraFences() { return [[7, [-2088, 739.3, -2069, 737.9, -2050, 736.5]]]; }
function v01FenceType(pts, t) {
  if (t !== 3) return -1;
  for (const [x0, x1, z0, z1, ft] of ZIL_FENCES) {
    let ok = true; for (let k = 0; k < pts.length && ok; k += 2) ok = pts[k] >= x0 && pts[k] <= x1 && pts[k + 1] >= z0 && pts[k + 1] <= z1;
    if (ok) return ft;
  }
  return -1;
}
// ---------------------------------------------------------------- napojenie
{
  const _ss = Infra.prototype.buildShopSigns;
  Infra.prototype.buildShopSigns = function () {
    // tabule z dát pre podniky, ktoré majú vlastnú tabuľu podľa záberov, sa nevešajú
    const d = PDATA.pl, names = PDATA.inames, A = this.city.centre && this.city.centre.assigned, added = [];
    if (d && A) for (let i = 0; i < d.length; i += 4) { const nm = names[d[i + 3]], x = d[i] / 2, z = d[i + 1] / 2; if (ZIL.hideSigns.includes(nm) && V01.inArea(x, z) && !A.has(i)) { A.add(i); added.push(i); } }
    try { return _ss.call(this); } finally { for (const i of added) A.delete(i); }
  };
  const _ic = Game.prototype.initColliders;
  Game.prototype.initColliders = function () {
    try { this.v01Zil = new V01Zilinska(this); } catch (e) { console.warn('Žilinská', e); this.v01Zil = null; }
    const r = _ic.call(this);
    const Z = this.v01Zil;
    if (Z && Z.colls.length) {
      for (const [x, z, yaw, hx, hy, hz, y] of Z.colls) {
        if (hx < 0.01 || hy < 0.01 || hz < 0.01) continue;
        const bd = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: this.pmat.static, collisionFilterGroup: CG.STATIC, collisionFilterMask: MASK_ALL });
        bd.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz)));
        bd.position.set(this.world.localX(x), y, this.world.localZ(z));
        bd.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), yaw);
        bd.userData = { kind: 'station', static: true };
        this.physics.addBody(bd);
      }
    }
    return r;
  };
}
