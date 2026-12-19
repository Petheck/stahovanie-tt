// =====================================================================
//  VERZIA 01 – mimo hrateľnej oblasti (PLAY_BORDER, inDistrict) len to podstatné.
//  Hráč sa tam pešo ani autom nedostane, mesto vidí len z lietadla či vrtuľníka:
//  budovy = jednoduchý hranol s plochou strechou (bez okien, detailov, veží),
//  zostávajú cesty, koľaje, mosty, voda, zeleň a elektrické vedenia.
//  Preč sú stromy, záhrady a ploty, lampy, mobiliár, značky, tabule obchodov,
//  výklady a doplnky centra a zaparkované autá. Zdrojové geodáta sa nemenia.
// =====================================================================
const DISTRICT_OUT = (x, z) => !inDistrict(x, z);
const DISTRICT_KEEP_INF = new Set([INF.POLE, INF.TOWER]); // elektrické vedenie (stĺpy, stožiare)
// inštancie mimo oblasti preč (prepíše matice, zníži count); vráti počet ponechaných
function districtCompact(im, keepIdx) {
  const m4 = new THREE.Matrix4(), keep = [];
  for (let c = 0; c < im.count; c++) { im.getMatrixAt(c, m4); const e = m4.elements; if (!DISTRICT_OUT(e[12], e[14])) keep.push(c); }
  if (keep.length === im.count) return keep.length;
  keep.forEach((c, k) => { if (c !== k) { im.getMatrixAt(c, m4); im.setMatrixAt(k, m4); if (im.instanceColor) { const col = new THREE.Color(); im.getColorAt(c, col); im.setColorAt(k, col); } } });
  if (keepIdx) keepIdx(keep);
  im.count = keep.length; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  if (keep.length) im.computeBoundingSphere();
  return keep.length;
}
// štart na autobusovej stanici: južný koniec nástupišťa pod prístreškom, pohľad pozdĺž stanovíšť (sever)
// (098_border.js ostáva nedotknutý – mení sa len obsah poľa DISTRICT_SPAWN)
{ const B = STN_DEF.B, s = 1.0, d = 1.0, u = B.u; DISTRICT_SPAWN[0] = B.o[0] + s * u[0] - d * u[1]; DISTRICT_SPAWN[1] = B.o[1] + s * u[1] + d * u[0]; DISTRICT_SPAWN[2] = Math.atan2(-u[0], -u[1]) - 1.28; }
{
  // ---------------------------------------------------------------- budovy mimo oblasti: len hlavný tvar
  City.prototype.buildSimple = function (G, i) {
    const rings = this.rings(i); if (!rings.length || rings[0].length < 6) return;
    const cls = this.cls[i], list = B_FACADE[cls] || B_FACADE[0];
    const fcol = this._fc && this._fc[i] ? soften(this._fc[i]) : list[Math.floor(hash01(i, 1) * list.length)];
    const rcol = this._rc && this._rc[i] ? soften(this._rc[i], 0.25) : (this.roof[i] ? B_ROOF_P[Math.floor(hash01(i, 2) * B_ROOF_P.length)] : B_ROOF_F[Math.floor(hash01(i, 2) * B_ROOF_F.length)]);
    if (this.fcolA) this.fcolA[i] = fcol;
    const R = rings[0], m = R.length / 2, top = this.bh[i] + this.rh[i] * 0.45;
    G.acc = 0; G.bm = 0; G.d0 = -1; G.ds = 0; G.wl = 0; G.wh = top;
    let a2 = 0; for (let k = 0; k < m; k++) { const k2 = (k + 1) % m; a2 += R[k * 2] * R[k2 * 2 + 1] - R[k2 * 2] * R[k * 2 + 1]; }
    const sg = a2 > 0 ? 1 : -1; let u = 0;
    for (let k = 0; k < m; k++) {
      const k2 = (k + 1) % m, x1 = R[k * 2], z1 = R[k * 2 + 1], x2 = R[k2 * 2], z2 = R[k2 * 2 + 1], L = Math.hypot(x2 - x1, z2 - z1); if (L < 0.05) continue;
      G.face([[x1, 0, z1, u], [x2, 0, z2, u + L], [x2, top, z2, u + L], [x1, top, z1, u]], [(z2 - z1) * sg, 0, -(x2 - x1) * sg], fcol, K_PLAIN, i);
      u += L;
    }
    const pts = []; for (let k = 0; k < m; k++) pts.push(new THREE.Vector2(R[k * 2], R[k * 2 + 1]));
    const tris = THREE.ShapeUtils.triangulateShape(pts, []);
    for (const [a, b, c] of tris) {
      const A = pts[a], B = pts[b], C = pts[c], ny = (B.y - A.y) * (C.x - A.x) - (B.x - A.x) * (C.y - A.y);
      const v0 = G.v(A.x, top, A.y, 0, 1, 0, rcol, K_ROOF, i, 0), v1 = G.v(B.x, top, B.y, 0, 1, 0, rcol, K_ROOF, i, 0), v2 = G.v(C.x, top, C.y, 0, 1, 0, rcol, K_ROOF, i, 0);
      if (ny > 0) G.idx.push(v0, v1, v2); else G.idx.push(v0, v2, v1);
    }
  };
  const _b1 = City.prototype.buildOne;
  City.prototype.buildOne = function (G, i) {
    if (!this.outD) { this.outD = new Uint8Array(this.n); for (let k = 0; k < this.n; k++) this.outD[k] = DISTRICT_OUT(this.bx[k], this.bz[k]) ? 1 : 0; }
    if (this.outD[i] && !(this.heroSkip && this.heroSkip.has(i))) return this.buildSimple(G, i);
    return _b1.call(this, G, i);
  };
  // 3D stavebnica fasád len vnútri oblasti
  const _fb = FacadeDetail.prototype.building;
  FacadeDetail.prototype.building = function (i) { const c = this.city; if (c.outD && c.outD[i]) return false; return _fb.call(this, i); };
  // doplnky centra (Aupark, Teplická, Winterova) – mimo verzie 01
  auparkIsland = () => {};
  centreTerraces = () => {};
  centreWindows = (infra) => { infra.centreMat = { emissiveIntensity: 0 }; };
  // ---------------------------------------------------------------- záhrady, ploty, kry a kvety len vnútri
  const _pb = Plots.prototype.build;
  Plots.prototype.build = function () {
    const city = this.city, il = PDATA.il, keepCls = [];
    if (city.outD) for (let i = 0; i < city.n; i++) if (city.outD[i] && city.cls[i] === 0) { keepCls.push(i); city.cls[i] = 99; }
    if (il) { // ploty a múry z dát (typ 3, 4) mimo oblasti vynechať
      const out = []; for (let i = 0; i < il.length;) { const t = il[i], n = il[i + 1], seg = Array.from(il.subarray ? il.subarray(i, i + 2 + n * 2) : il.slice(i, i + 2 + n * 2)); i += 2 + n * 2;
        if ((t === 3 || t === 4) && DISTRICT_OUT(seg[2] / 2, seg[3] / 2)) continue; out.push(...seg); }
      PDATA.il = il instanceof Int16Array ? new Int16Array(out) : out;
    }
    try { return _pb.call(this); } finally {
      for (const i of keepCls) city.cls[i] = 0; PDATA.il = il;
      for (const k of ['trees', 'bushes', 'flowers']) { const a = this[k]; if (!a) continue; let w = 0; for (let j = 0; j < a.length; j += 4) { if (DISTRICT_OUT(a[j], a[j + 1])) continue; for (let l = 0; l < 4; l++) a[w++] = a[j + l]; } a.length = w; }
    }
  };
  // výsadba (aleje, parky, kríky, záhony) – spracuje aj stromy pri uliciach pridané pred ňou
  const _vp = vegPlanting;
  vegPlanting = function (city, trees, bushes, beds) {
    const r = _vp(city, trees, bushes, beds);
    for (const a of [trees, bushes, beds]) { let w = 0; for (let j = 0; j < a.length; j += 4) { if (DISTRICT_OUT(a[j], a[j + 1])) continue; for (let l = 0; l < 4; l++) a[w++] = a[j + l]; } a.length = w; }
    return r;
  };
  // ---------------------------------------------------------------- dopravné značky len vnútri
  const _is = Game.prototype.initStreet;
  Game.prototype.initStreet = function () {
    const c = this.city, occ = c.occupied;
    c.occupied = function (x, z, r) { return DISTRICT_OUT(x, z) || occ.call(this, x, z, r); };
    try { return _is.call(this); } finally { c.occupied = occ; }
  };
  // ---------------------------------------------------------------- pred mestskými systémami: dáta bodov, lampy, stromy, parkovanie
  const _it = Game.prototype.initTown;
  Game.prototype.initTown = function (prog) {
    const city = this.base.city, st = (this.districtStats = {});
    // body infraštruktúry (lavičky, zastávky, koše, značky, fontány…) a podniky – ponechať len elektrické vedenie
    const ip = PDATA.ip, keep = [];
    for (let i = 0; i < ip.length; i += 4) if (DISTRICT_KEEP_INF.has(ip[i]) || !DISTRICT_OUT(ip[i + 1] / 2, ip[i + 2] / 2)) keep.push(ip[i], ip[i + 1], ip[i + 2], ip[i + 3]);
    st.ip = [ip.length / 4, keep.length / 4]; PDATA.ip = ip instanceof Int16Array ? new Int16Array(keep) : keep;
    const pl = PDATA.pl; if (pl) { const k2 = []; for (let i = 0; i < pl.length; i += 4) if (!DISTRICT_OUT(pl[i] / 2, pl[i + 1] / 2)) k2.push(pl[i], pl[i + 1], pl[i + 2], pl[i + 3]); st.pl = [pl.length / 4, k2.length / 4]; PDATA.pl = pl instanceof Int16Array ? new Int16Array(k2) : k2; }
    // pouličné lampy (inštancie + body svetla v rovnakom poradí)
    let l0 = 0, l1 = 0;
    city.lampTiles = (city.lampTiles || []).filter((im) => {
      l0 += im.count; const heads = im.userData.heads;
      const n = districtCompact(im, (keepI) => { const h = []; for (const c of keepI) h.push(heads[c * 2], heads[c * 2 + 1]); im.userData.heads = h; });
      l1 += n; if (!n) { if (im.parent) im.parent.remove(im); return false; } return true;
    });
    st.lamps = [l0, l1];
    // stromy z mapy a pri domoch
    if (city.vegItems) { const a = city.vegItems, n0 = a.length / 4; let w = 0; for (let j = 0; j < a.length; j += 4) { if (DISTRICT_OUT(a[j], a[j + 1])) continue; for (let l = 0; l < 4; l++) a[w++] = a[j + l]; } a.length = w; st.trees = [n0, w / 4]; }
    if (city.centre && city.centre.saplings) city.centre.saplings = city.centre.saplings.filter(([x, z]) => !DISTRICT_OUT(x, z));
    // parkovacie miesta mimo oblasti sa nepoužijú (žiadne autá)
    let nb = 0; for (const s of city.bays || []) if (DISTRICT_OUT(s.x, s.z)) { s.blocked = true; nb++; } st.bays = nb;
    return _it.call(this, prog);
  };
}
