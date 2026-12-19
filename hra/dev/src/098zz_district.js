// =====================================================================
//  VERZIA 01 – mimo hrateľnej oblasti (PLAY_BORDER, inDistrict) len to podstatné.
//  Hráč sa tam pešo ani autom nedostane, mesto vidí len z lietadla či vrtuľníka:
//  budovy = jednoduchý hranol s plochou strechou (blízko hranice aj s oknami),
//  zostávajú cesty, koľaje, mosty, voda, zeleň a elektrické vedenia.
//  Preč sú stromy, záhrady a ploty, lampy, mobiliár, značky, tabule obchodov,
//  výklady a doplnky centra a zaparkované autá. Zdrojové geodáta sa nemenia.
// =====================================================================
const DISTRICT_OUT = (x, z) => !inDistrict(x, z);
const DISTRICT_KEEP_INF = new Set([INF.POLE, INF.TOWER]); // elektrické vedenie (stĺpy, stožiare)
// inštancie mimo oblasti preč (prepíše matice, zníži count); vráti počet ponechaných
function districtCompact(im, keepIdx, keepFn = (x, z) => !DISTRICT_OUT(x, z)) {
  const m4 = new THREE.Matrix4(), keep = [];
  for (let c = 0; c < im.count; c++) { im.getMatrixAt(c, m4); const e = m4.elements; if (keepFn(e[12], e[14])) keep.push(c); }
  if (keep.length === im.count) return keep.length;
  keep.forEach((c, k) => { if (c !== k) { im.getMatrixAt(c, m4); im.setMatrixAt(k, m4); if (im.instanceColor) { const col = new THREE.Color(); im.getColorAt(c, col); im.setColorAt(k, col); } } });
  if (keepIdx) keepIdx(keep);
  im.count = keep.length; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  if (keep.length) im.computeBoundingSphere();
  return keep.length;
}
// štart: chodník na A. Hlinku oproti autobusovej stanici, pohľad na pergolu s nápisom AS PIEŠČANY (podľa záberu hráča)
// (098_border.js ostáva nedotknutý – mení sa len obsah poľa DISTRICT_SPAWN; kamera = DISTRICT_SPAWN[2] + 1,28)
{ const x = -3418.64, z = -151.09, fx = 0.16405, fz = -0.98645; DISTRICT_SPAWN[0] = x; DISTRICT_SPAWN[1] = z; DISTRICT_SPAWN[2] = Math.atan2(-fx, -fz) - 1.28; }
// ---------------------------------------------------------------- vozovka: najhoršia cesta pre bod
// vráti { d (od osi), hw, fx, fz (päta na osi), li } pre vozovku (cls 1–7, koľaje), do ktorej bod najviac zasahuje, alebo null
function roadUnder(city, x, z) {
  let best = null, bestIn = 1e9; const seen = new Set();
  for (const ox of [-100, 0, 100]) for (const oz of [-100, 0, 100]) for (const li of city.rgrid.get(city.key(x + ox, z + oz, 100)) || []) {
    if (seen.has(li)) continue; seen.add(li);
    const L = city.lines[li], c = ROAD_CLS[L.cls]; if (!c || !((L.cls >= 1 && L.cls <= 7) || L.cls === 20)) continue;
    const p = L.pts, hw = c.w / 2;
    for (let k = 0; k + 3 < p.length; k += 2) {
      const x1 = p[k], z1 = p[k + 1], dx = p[k + 2] - x1, dz = p[k + 3] - z1, l2 = dx * dx + dz * dz || 1;
      let t = ((x - x1) * dx + (z - z1) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const fx = x1 + dx * t, fz = z1 + dz * t, d = Math.hypot(x - fx, z - fz), inside = d - hw;
      if (inside < bestIn) { bestIn = inside; best = { d, hw, fx, fz, li, walk: (L.flags & 1) && L.cls >= 2 && L.cls <= 6, sx: dx, sz: dz }; }
    }
  }
  return best;
}
// stromy pri cestách: kmeň mimo vozovky aj chodníka, ihličnany (vetvy nízko) celou korunou mimo vozovky,
// listnáče prečnievajú nad cestu najviac ~2,5 m; pri ceste nie hustejšie ako jeden strom na ~5 m
function clearRoadTrees(city, lists) {
  const t0 = performance.now(), WALK = 2.6, st = { near: 0, crown: 0, dense: 0 }, G = 6, kept = new Map(), gk = (x, z) => Math.floor(x / G) * 100003 + Math.floor(z / G);
  for (const a of lists) { let w = 0;
    for (let j = 0; j < a.length; j += 4) { const x = a[j], z = a[j + 1], sp = a[j + 2], sc = a[j + 3]; let ok = true;
      const r = inDistrict(x, z) ? roadUnder(city, x, z) : null;
      if (r && r.d < r.hw + 12) {
        const V = VEG_SPECIES[sp], cr = ((V && V.o.cr) || 3) * (sc || 1), con = sp === 'spruce' || sp === 'pine', side = r.walk ? WALK : 0;
        if (r.d < r.hw + side + (r.walk ? 0.6 : 1.3) || city.roadSpace.blocked(x,z,.8)) { ok = false; st.near++; }
        else if (r.d < r.hw + (con ? side * 0.5 + cr * 0.9 + 0.3 : cr - 2.5)) { ok = false; st.crown++; }
        else if (r.d < r.hw + side + 7) { // hustota pri ceste
          for (let ox = -1; ox <= 1 && ok; ox++) for (let oz = -1; oz <= 1 && ok; oz++) for (const q of kept.get(gk(x + ox * G, z + oz * G)) || []) if ((q[0] - x) ** 2 + (q[1] - z) ** 2 < 25) { ok = false; st.dense++; break; }
          if (ok) { const k = gk(x, z); let b = kept.get(k); if (!b) kept.set(k, b = []); b.push([x, z]); }
        }
      }
      if (ok) for (let l = 0; l < 4; l++) a[w++] = a[j + l]; }
    a.length = w; }
  st.ms = Math.round(performance.now() - t0);
  return st;
}
// dopravné značky nesmú stáť na vozovke: presun na okraj / chodník, inak odstrániť
function fixRoadSigns(S, city) {
  const zero = new THREE.Matrix4().makeScale(0, 0, 0); let moved = 0, hidden = 0;
  const hide = (s) => { s.st = 2; s.hidden = true; s.pole[0].setMatrixAt(s.pole[1], zero); s.pole[0].instanceMatrix.needsUpdate = true; for (const [im, c] of s.pm) { im.setMatrixAt(c, zero); im.instanceMatrix.needsUpdate = true; } };
  const onRoad = (x, z, pad) => { const r = roadUnder(city, x, z); return r && (r.d < r.hw + pad || city.roadSpace.blocked(x,z,pad)) ? r : null; };
  for (const s of S.list) {
    const r = onRoad(s.x, s.z, 0.45); if (!r) continue;
    let nx = s.x - r.fx, nz = s.z - r.fz, l = Math.hypot(nx, nz);
    if (l < 0.05) { const sl = Math.hypot(r.sx, r.sz) || 1; nx = -r.sz / sl; nz = r.sx / sl; l = 1; }
    nx /= l; nz /= l;
    let ok = false;
    for (const sg of [1, -1]) {
      const off = r.hw + (r.walk ? 1.25 : 0.75), x = r.fx + nx * sg * off, z = r.fz + nz * sg * off;
      if (!onRoad(x, z, 0.4) && !city.occupied(x, z, 0.3)) { s.x = x; s.z = z; ok = true; break; }
    }
    if (ok) { S.setMat(s, null); moved++; continue; }
    hide(s); hidden++;
  }
  // tá istá značka dvakrát tesne vedľa seba (dva blízke priechody, posunutá značka) → jedna
  let dup = 0; const ang = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  for (let i = 0; i < S.list.length; i++) { const a = S.list[i]; if (a.hidden) continue; const ta = a.plates[0][0], two = a.plates.length > 1;
    for (let j = i + 1; j < S.list.length; j++) { const b = S.list[j]; if (b.hidden || b.plates[0][0] !== ta || (a.x - b.x) ** 2 + (a.z - b.z) ** 2 > 16) continue;
      const dr = ang(a.rot - b.rot); if (!(two ? dr < 0.6 || dr > Math.PI - 0.6 : dr < 0.6)) continue;
      hide(b); dup++; } }
  S.list = S.list.filter((s) => !s.hidden);
  S.grid = new Map(); for (const s of S.list) { const gk = Math.floor(s.x / S.G) * 100003 + Math.floor(s.z / S.G); let a = S.grid.get(gk); if (!a) S.grid.set(gk, a = []); a.push(s); }
  for (const im of S.tiles) im.computeBoundingSphere();
  return { moved, hidden, dup, total: S.list.length };
}
{
  // ---------------------------------------------------------------- budovy mimo oblasti: len hlavný tvar
  // Dom v pozadí môže byť pár metrov od hráča na okrajovej ulici.
  // Okná pridá existujúci shader, bez novej geometrie či rozšírenia mapy.
  function backdropFacade(x, z, radius) {
    for (let i=0, j=PLAY_BORDER.length-1; i<PLAY_BORDER.length; j=i++) {
      const [a,b]=PLAY_BORDER[j], [u,v]=PLAY_BORDER[i], dx=u-a, dz=v-b;
      const t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz || 1),0,1);
      if ((x-a-t*dx)**2 + (z-b-t*dz)**2 <= radius*radius) return true;
    }
    return false;
  }
  City.prototype.buildSimple = function (G, i) {
    const rings = this.rings(i); if (!rings.length || rings[0].length < 6) return;
    const cls = this.cls[i], list = B_FACADE[cls] || B_FACADE[0];
    const fcol = this._fc && this._fc[i] ? soften(this._fc[i]) : list[Math.floor(hash01(i, 1) * list.length)];
    const rcol = this._rc && this._rc[i] ? soften(this._rc[i], 0.25) : (this.roof[i] ? B_ROOF_P[Math.floor(hash01(i, 2) * B_ROOF_P.length)] : B_ROOF_F[Math.floor(hash01(i, 2) * B_ROOF_F.length)]);
    if (this.fcolA) this.fcolA[i] = fcol;
    const radius = BALANCED.detail + Math.hypot(this.bw[i],this.bd[i]) / 2;
    const kind = backdropFacade(this.bx[i],this.bz[i],radius) ? (B_KIND[cls] ?? 0) : K_PLAIN;
    const R = rings[0], m = R.length / 2, top = this.bh[i] + this.rh[i] * 0.45;
    G.acc = 0; G.bm = 0; G.d0 = -1; G.ds = 0; G.wl = 0; G.wh = top;
    let a2 = 0; for (let k = 0; k < m; k++) { const k2 = (k + 1) % m; a2 += R[k * 2] * R[k2 * 2 + 1] - R[k2 * 2] * R[k * 2 + 1]; }
    const sg = a2 > 0 ? 1 : -1; let u = 0;
    for (let k = 0; k < m; k++) {
      const k2 = (k + 1) % m, x1 = R[k * 2], z1 = R[k * 2 + 1], x2 = R[k2 * 2], z2 = R[k2 * 2 + 1], L = Math.hypot(x2 - x1, z2 - z1); if (L < 0.05) continue;
      G.face([[x1, 0, z1, u], [x2, 0, z2, u + L], [x2, top, z2, u + L], [x1, top, z1, u]], [(z2 - z1) * sg, 0, -(x2 - x1) * sg], fcol, kind, i);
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
    // Manuálne osadená plocha AS, vrátane nástupíšť a parkoviska.
    const B=stnFrame(STN_DEF.B);
    for(const a of [city.vegItems,trees,bushes,beds]){
      if(!a)continue;
      let write=0;
      for(let j=0;j<a.length;j+=4){
        if(Math.abs(a[j]-B.o[0])<65 && Math.abs(a[j+1]-B.o[1])<65){
          const [s,d]=B.L(a[j],a[j+1]);
          if((s>-24&&s<48&&d>31&&d<50)||(s>-3&&s<49&&d>13&&d<26))continue;
        }
        for(let l=0;l<4;l++)a[write++]=a[j+l];
      }
      a.length=write;
    }
    const planting=mulberry(441);
    for(const [s,d,w,h] of STN_DEF.beds){
      for(let dx=.25;dx<w;dx+=.47){
        const [x,z]=B.W(s-w/2+dx,d+(planting()-.5)*.4);
        bushes.push(x,z,'bush',h*(1.03+planting()*.34));
      }
    }
    for(const s of [8.52,12.27,26.24]){
      const [x,z]=B.W(s,s>20?39.85:42.45);
      trees.push(x,z,'maple',s>20?.53:.36);
    }
    if (city.vegItems) r.roadTrees = clearRoadTrees(city, [city.vegItems, trees]);
    return r;
  };
  // ---------------------------------------------------------------- dopravné značky len vnútri
  const _is = Game.prototype.initStreet;
  Game.prototype.initStreet = function () {
    const c = this.city, occ = c.occupied;
    c.occupied = function (x, z, r) { return DISTRICT_OUT(x, z) || occ.call(this, x, z, r); };
    try { return _is.call(this); } finally { c.occupied = occ; if (this.signs) this.districtStats && (this.districtStats.signs = fixRoadSigns(this.signs, c)); }
  };
  // ---------------------------------------------------------------- pred mestskými systémami: dáta bodov, lampy, stromy, parkovanie
  const _it = Game.prototype.initTown;
  Game.prototype.initTown = function (prog) {
    const city = this.base.city, st = (this.districtStats = {});
    // body infraštruktúry (lavičky, zastávky, koše, značky, fontány…) a podniky – ponechať len elektrické vedenie
    const ip = PDATA.ip, keep = [];
    const ONROAD_DROP = new Set([INF.BENCH, INF.BIN, INF.RECYCLE, INF.POST, INF.INFO, INF.VENDING, INF.BIKE, INF.CHARGE, INF.HYDRANT, INF.ART, INF.BOLLARD]); // mobiliár ani stĺpiky nikdy nie na vozovke (ani v parkovacom pruhu)
    for (let i = 0; i < ip.length; i += 4) {
      const t = ip[i], x = ip[i + 1] / 2, z = ip[i + 2] / 2;
      if (!DISTRICT_KEEP_INF.has(t) && DISTRICT_OUT(x, z)) continue;
      if (ONROAD_DROP.has(t)) { const r = roadUnder(city, x, z); if (r && r.d < r.hw + (t === INF.BOLLARD ? 0.35 : 0.1)) continue;
        if(t!==INF.RECYCLE && city.roadSpace.blocked(x,z,t===INF.BENCH||t===INF.BIKE?1.2:.65))continue; }
      keep.push(ip[i], ip[i + 1], ip[i + 2], ip[i + 3]);
    }
    st.ip = [ip.length / 4, keep.length / 4]; PDATA.ip = ip instanceof Int16Array ? new Int16Array(keep) : keep;
    const pl = PDATA.pl; if (pl) { const k2 = []; for (let i = 0; i < pl.length; i += 4) if (!DISTRICT_OUT(pl[i] / 2, pl[i + 1] / 2)) k2.push(pl[i], pl[i + 1], pl[i + 2], pl[i + 3]); st.pl = [pl.length / 4, k2.length / 4]; PDATA.pl = pl instanceof Int16Array ? new Int16Array(k2) : k2; }
    // pouličné lampy (inštancie + body svetla v rovnakom poradí)
    let l0 = 0, l1 = 0;
    city.lampTiles = (city.lampTiles || []).filter((im) => {
      l0 += im.count; const heads = im.userData.heads;
      const n = districtCompact(im, (keepI) => { const h = []; for (const c of keepI) h.push(heads[c * 2], heads[c * 2 + 1]); im.userData.heads = h; }, (x, z) => { if (DISTRICT_OUT(x, z)) return false; const r = roadUnder(city, x, z); return !(r && r.d < r.hw + 0.2) && !city.roadSpace.blocked(x,z,.25); });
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
// podklad vozoviek (098s_roads.js, mats.under) dostane rovnaké PBR textúry ako vozovka
{
  const _ap = Game.prototype.applyPBR;
  Game.prototype.applyPBR = function (T) {
    const r = _ap.call(this, T); const M = this.city && this.city.mats, a = M && M.road, b = M && M.under;
    for (const [a, b] of [[M && M.road, M && M.under], [M && M.walk, M && M.walkFill]]) if (a && b) { for (const k of ['map', 'normalMap', 'roughnessMap', 'aoMap', 'envMap']) b[k] = a[k]; b.color.copy(a.color); if (a.normalScale) b.normalScale.copy(a.normalScale); b.roughness = a.roughness; b.needsUpdate = true; }
    return r;
  };
}
