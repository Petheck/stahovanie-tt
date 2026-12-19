// =====================================================================
//  VERZIA 01 · budovy vernejšie skutočným Pieščanom (len vnútri V01)
//
//  1) Krížové valbové strechy rodinných domov v tvare L, T a U.
//     Export mapových dát povolil šikmú strechu iba nad obdĺžnikom, takže
//     takmer každý členitý dom mal rovnú strechu. Pôdorys sa rozloží na
//     maximálne obdĺžniky a nad každý sa postaví valba s rovnakým sklonom.
//     Ich spojenie dá presné úžľabia ako skutočná krížová valba.
//     ODHAD podľa typológie: dvojpodlažné „kocky“ ostávajú časťou ploché.
//  2) Výnimky podľa fotiek používateľa (V01_BUDOVY): farba fasády, krytina,
//     tvar strechy. Pri každom zázname je zdroj.
//  3) Stará elektráreň (budovy 9670 a 9671): tehlový model s oblúkovými
//     oknami. Tehla a oblúkové okno sú na fotke 11, polohu potvrdzujú body
//     „Stará Elektráreň“ a „Elektrárňa Piešťany“ v dátach. Rytmus okien,
//     strecha a dvere sú odhad.
//  Mapové dáta, polohy, pôdorysy ani výšky sa nemenia.
// =====================================================================
const V01_BUDOVY = {
  // [index, x, z (kontrola polohy), úprava, zdroj]
  fix: [
    [9668, -3500, -116, { fc: 0xe8dfc9, rc: 0x5b3a2c }, 'foto 11: krémový prízemný dom, tmavohnedá škridla'],
    [9667, -3498, -106, { fc: 0xf1efe9, rc: 0x5b3a2c }, 'foto 11: biela prízemná budova pred tehlovou elektrárňou'],
    [9696, -3499, -150, { fc: 0xf2f2ef, rc: 0x3c3f43, hip: true }, 'foto 11: biely dom, sivá valbová strecha, garážová brána'],
    [9695, -3507, -132, { fc: 0xe6dbc3, rc: 0x4b4640, hip: true }, 'foto 11: krémová poschodová budova za prízemnými domami, tmavá strecha'],
  ],
  // ručne modelované budovy (generická geometria sa nekreslí, kolízie z pôdorysu ostávajú)
  hero: [[9670, -3508, -98], [9671, -3506, -86]],
  slope: 0.72,      // sklon valby (≈ 36°)
  maxRise: 4.2,     // najvyššia výška strechy nad odkvapom
};
const V01B_DBG = { roofs: 0, flatKocky: 0, skipped: 0 };

// ---------------------------------------------------------------- 1) rozklad pôdorysu na maximálne obdĺžniky
// Vráti obdĺžniky v lokálnom rámci budovy [cx, cz, hw, hd] alebo null, ak tvar nie je pravouhlý.
function v01RoofRects(C, i, loose = false) {
  const rings = C.rings(i); if (rings.length !== 1) return null;
  const R = rings[0], m = R.length / 2; if (m < (loose ? 4 : 5)) return null;
  const c = Math.cos(C.ba[i]), s = Math.sin(C.ba[i]), w = C.bw[i], d = C.bd[i];
  // hrany musia byť približne rovnobežné s osami budovy (do 12°)
  for (let k = 0; k < m; k++) {
    const k2 = (k + 1) % m, dx = R[k2 * 2] - R[k * 2], dz = R[k2 * 2 + 1] - R[k * 2 + 1], L = Math.hypot(dx, dz); if (L < 0.6) continue;
    const lx = Math.abs(dx * c + dz * s) / L, lz = Math.abs(-dx * s + dz * c) / L;
    if (Math.min(lx, lz) > (loose ? (L < 7 ? 1 : 0.5) : 0.21)) return null;
  }
  const cs = 0.4, nx = Math.min(80, Math.ceil(w / cs)), nz = Math.min(80, Math.ceil(d / cs)), sx = w / nx, sz = d / nz;
  const F = new Uint8Array(nx * nz); let occ = 0;
  for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) {
    const lx = -w / 2 + (ix + 0.5) * sx, lz = -d / 2 + (iz + 0.5) * sz;
    if (C.inRing(R, C.bx[i] + lx * c - lz * s, C.bz[i] + lx * s + lz * c)) { F[ix * nz + iz] = 1; occ++; }
  }
  if (!occ) return null;
  const full = (x0, x1, z0, z1) => { if (x0 < 0 || z0 < 0 || x1 >= nx || z1 >= nz) return false; for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) if (!F[a * nz + b]) return false; return true; };
  // hladné pokrytie a potom rozšírenie každého kusa na maximálny obdĺžnik
  const used = new Uint8Array(nx * nz), cand = [];
  for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) {
    if (!F[ix * nz + iz] || used[ix * nz + iz]) continue;
    let ez = iz; while (ez + 1 < nz && F[ix * nz + ez + 1] && !used[ix * nz + ez + 1]) ez++;
    let ex = ix; while (full(ex + 1, ex + 1, iz, ez)) ex++;
    for (let a = ix; a <= ex; a++) for (let b = iz; b <= ez; b++) used[a * nz + b] = 1;
    let r = [ix, ex, iz, ez], grow = true;
    while (grow) {
      grow = false;
      if (full(r[0] - 1, r[0] - 1, r[2], r[3])) { r[0]--; grow = true; }
      if (full(r[1] + 1, r[1] + 1, r[2], r[3])) { r[1]++; grow = true; }
      if (full(r[0], r[1], r[2] - 1, r[2] - 1)) { r[2]--; grow = true; }
      if (full(r[0], r[1], r[3] + 1, r[3] + 1)) { r[3]++; grow = true; }
    }
    if (!cand.some((q) => q[0] <= r[0] && q[1] >= r[1] && q[2] <= r[2] && q[3] >= r[3])) cand.push(r);
  }
  const area = (r) => (r[1] - r[0] + 1) * (r[3] - r[2] + 1);
  let rects = cand.filter((r, k) => !cand.some((q, j) => j !== k && q[0] <= r[0] && q[1] >= r[1] && q[2] <= r[2] && q[3] >= r[3] && area(q) > area(r)));
  // úzke prúžky pri šikmých hranách (pod 2,6 m) zakryje presah susednej strechy
  rects = rects.filter((r) => Math.min((r[1] - r[0] + 1) * sx, (r[3] - r[2] + 1) * sz) >= 2.6).sort((a, b) => area(b) - area(a)).slice(0, loose ? 6 : 4);
  if (!rects.length) return null;
  const cov = new Uint8Array(nx * nz); let cv = 0;
  for (const r of rects) for (let a = r[0]; a <= r[1]; a++) for (let b = r[2]; b <= r[3]; b++) if (!cov[a * nz + b]) { cov[a * nz + b] = 1; cv++; }
  if (cv < occ * (loose ? 0.75 : 0.88)) return null;
  return rects.map((r) => [-w / 2 + (r[0] + r[1] + 1) / 2 * sx, -d / 2 + (r[2] + r[3] + 1) / 2 * sz, (r[1] - r[0] + 1) * sx / 2, (r[3] - r[2] + 1) * sz / 2]);
}

// valba nad každým obdĺžnikom, rovnaký sklon → úžľabia vzniknú prienikom
function v01DrawRoofs(C, G, i, rects, rcol, fcol, slope) {
  const h = C.bh[i], c = Math.cos(C.ba[i]), s = Math.sin(C.ba[i]), ov = 0.35, y0 = h - 0.15;
  const P = (lx, lz, y, u) => [C.bx[i] + lx * c - lz * s, y, C.bz[i] + lx * s + lz * c, u];
  let k = slope || V01_BUDOVY.slope;
  for (const r of rects) k = Math.min(k, V01_BUDOVY.maxRise / (Math.min(r[2], r[3]) + ov));
  const inOther = (lx, lz, self) => rects.some((r, j) => j !== self && Math.abs(lx - r[0]) < r[2] - 0.05 && Math.abs(lz - r[1]) < r[3] - 0.05);
  const gc = hash01(i, 70) < 0.6 ? 0x8f9396 : 0x5b4031, soffit = new THREE.Color(fcol).multiplyScalar(0.62).getHex();
  rects.forEach(([cx, cz, hw, hd], j) => {
    const alongX = hw >= hd, A = (alongX ? hw : hd) + ov, B = (alongX ? hd : hw) + ov, rise = k * B, top = y0 + rise, rl = A - B;
    // a = pozdĺž hrebeňa, b = naprieč (lokálny rámec obdĺžnika → rámec budovy)
    const Q = (a, b, y, u) => alongX ? P(cx + a, cz + b, y, u) : P(cx + b, cz + a, y, u);
    for (const sg of [-1, 1]) {
      G.face([Q(-A, sg * B, y0, -A), Q(A, sg * B, y0, A), Q(rl, 0, top, rl), Q(-rl, 0, top, -rl)], [0, 1, 0], rcol, K_ROOF, i);
      G.face([Q(sg * A, -B, y0, -B), Q(sg * A, B, y0, B), Q(sg * rl, 0, top, 0)], [0, 1, 0], rcol, K_ROOF, i);
    }
    // podhľad presahu a žľaby len na vonkajších odkvapoch (nie pod susednou strechou)
    const edges = [[0, 1], [0, -1], [1, 0], [-1, 0]];
    G.fine = true;
    for (const [ea, eb] of edges) {
      const len = ea ? 2 * B : 2 * A, ma = ea * (A - ov - 0.4), mb = eb * (B - ov - 0.4);
      const [lx, lz] = alongX ? [cx + ma, cz + mb] : [cx + mb, cz + ma];
      if (inOther(lx, lz, j)) continue;
      const wa = ea * (A - ov), wb = eb * (B - ov), oa = ea * A, ob = eb * B;
      const p1 = ea ? [wa, -B] : [-A, wb], p2 = ea ? [wa, B] : [A, wb], p3 = ea ? [oa, B] : [A, ob], p4 = ea ? [oa, -B] : [-A, ob];
      G.face([Q(p1[0], p1[1], y0 - 0.02), Q(p2[0], p2[1], y0 - 0.02), Q(p3[0], p3[1], y0 - 0.02), Q(p4[0], p4[1], y0 - 0.02)], [0, -1, 0], soffit, K_PLAIN, i);
      const gq = Q(ea * (A + 0.05), eb * (B + 0.05), 0, 0), gLen = ea ? 2 * B : 2 * A;
      const gsx = (alongX ? !ea : !!ea) ? gLen : 0.13, gsz = (alongX ? !ea : !!ea) ? 0.13 : gLen;
      G.box(gq[0], gq[2], gsx, 0.11, gsz, y0 - 0.12, c, s, gc, i);
      void len;
    }
    G.fine = false;
  });
  // komín na najväčšom krídle (tehla, krycia doska)
  if (C.cls[i] === 0 && hash01(i, 7) < 0.7) {
    const [cx, cz, hw, hd] = rects[0], alongX = hw >= hd, a = (hash01(i, 8) - 0.5) * (alongX ? hw : hd), b = (hash01(i, 6) < 0.5 ? -1 : 1) * Math.min(hw, hd) * 0.3;
    const [lx, lz] = alongX ? [cx + a, cz + b] : [cx + b, cz + a], q = P(lx, lz, 0, 0), rise = k * (Math.min(hw, hd) + 0.35);
    G.box(q[0], q[2], 0.56, rise + 0.8, 0.56, h, c, s, 0x8a4a3a, i);
    G.box(q[0], q[2], 0.7, 0.07, 0.7, h + rise + 0.8, c, s, 0x8b8a86, i);
  }
}

// ---------------------------------------------------------------- 3) Stará elektráreň
function v01BrickTexture() {
  if (v01BrickTexture.t) return v01BrickTexture.t;
  // vlastná procedurálna textúra: 2 × 2 m, tehla 29 × 6,5 cm, škára 1 cm, väzba na polovicu
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'), rnd = mulberry(9670), px = S / 2.0;
  g.fillStyle = '#9a948a'; g.fillRect(0, 0, S, S);
  const ch = 0.075 * px, bw = 0.30 * px, jt = Math.max(1.5, 0.01 * px);
  for (let row = 0, y = 0; y < S; row++, y += ch) {
    for (let x = (row % 2 ? -bw / 2 : 0); x < S; x += bw) {
      const t = rnd(), r = 128 + t * 40 + rnd() * 14, gg = 52 + t * 22 + rnd() * 10, b = 38 + t * 16;
      g.fillStyle = `rgb(${r | 0},${gg | 0},${b | 0})`;
      g.fillRect(x + jt / 2, y + jt / 2, bw - jt, ch - jt);
      if (rnd() < 0.18) { g.fillStyle = 'rgba(30,18,12,0.22)'; g.fillRect(x + jt / 2, y + jt / 2, bw - jt, (ch - jt) * 0.45); }
    }
  }
  // jemná špina a výkvety
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '40,30,25' : '200,195,185'},${0.05 + rnd() * 0.07})`; g.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 5, 2 + rnd() * 5); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  // výšková mapa: škáry zapustené
  const cb = document.createElement('canvas'); cb.width = cb.height = S; const gb = cb.getContext('2d');
  gb.fillStyle = '#202020'; gb.fillRect(0, 0, S, S);
  for (let row = 0, y = 0; y < S; row++, y += ch) for (let x = (row % 2 ? -bw / 2 : 0); x < S; x += bw) { gb.fillStyle = '#d8d8d8'; gb.fillRect(x + jt / 2, y + jt / 2, bw - jt, ch - jt); }
  const tb = new THREE.CanvasTexture(cb); tb.wrapS = tb.wrapT = THREE.RepeatWrapping;
  return (v01BrickTexture.t = { map: t, bump: tb });
}
class V01PowerPlant {
  constructor(game) {
    this.g = game; this.colls = []; this.lamps = [];
    const T = stnTextures(), BT = v01BrickTexture();
    const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.9, metalness: 0 }, o));
    this.M = {
      brick: std({ map: BT.map, bumpMap: BT.bump, bumpScale: 1.4, roughness: 0.92 }),
      stone: std({ map: CITY_TEX.plaster || null, roughness: 0.85 }),
      metal: std({ roughness: 0.45, metalness: 0.55 }),
      paint: std({ roughness: 0.6 }),
      lattice: std({ map: T.lattice, roughness: 0.18, metalness: 0.3, envMap: typeof cityReflection === 'function' ? cityReflection() : null, envMapIntensity: 0.4 }),
      lit: new THREE.MeshStandardMaterial({ map: T.lattice, color: 0x2a2620, emissive: 0xffc27a, emissiveMap: T.lattice, emissiveIntensity: 0.7, roughness: 0.2, vertexColors: true }),
      roof: std({ roughness: 0.75, metalness: 0.15 }),
      ground: new Set(),
    };
    const C = game.city, parent = game.base.group, list = V01_BUDOVY.hero.map(([i]) => i).filter((i) => C.v01Hero && C.v01Hero.has(i));
    this.groups = [];
    if (!list.length) return;
    // jeden rámec a jedna zostava pre celý areál → jedna sada volaní kreslenia (po materiáloch)
    const i0 = list[0], F = stnFrame({ o: [C.bx[i0], C.bz[i0]], u: [Math.cos(C.ba[i0]), Math.sin(C.ba[i0])] });
    const b = new SBuild(this, F);
    for (const i of list) this.building(b, C, i, F);
    this.groups.push(b.finish(parent, 'stara-elektraren'));
  }
  // stena s oblúkovými otvormi; vnútro je vľavo od smeru steny (a → b), vonkajšia líca v z = 0
  wall(b, ax, az, bx, bz, y0, y1, th, holes) {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), X = new THREE.Vector3(dx / L, 0, dz / L), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(-dz / L, 0, dx / L);
    const sh = new THREE.Shape([new THREE.Vector2(0, y0), new THREE.Vector2(L, y0), new THREE.Vector2(L, y1), new THREE.Vector2(0, y1)]);
    for (const hl of holes) sh.holes.push(this.archPath(hl));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false, curveSegments: 10 });
    b.pushM(new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(ax, 0, az));
    b.add(this.M.brick, geo, 0xffffff, 2.0);
    for (const hl of holes) this.window(b, hl);
    b.pop();
  }
  // otvor: [u0, u1, y0, yArc, rise]; rise = výška oblúka (polkruh: rise = šírka / 2)
  archPath([u0, u1, y0, ys, rise]) {
    const p = new THREE.Path(), w = u1 - u0, uc = (u0 + u1) / 2;
    p.moveTo(u0, y0); p.lineTo(u1, y0); p.lineTo(u1, ys);
    if (rise >= w / 2 - 1e-3) p.absarc(uc, ys, w / 2, 0, Math.PI, false);
    else { const r = (w * w / 4 + rise * rise) / (2 * rise), a = Math.asin((w / 2) / r); p.absarc(uc, ys + rise - r, r, Math.PI / 2 - a, Math.PI / 2 + a, false); }
    p.lineTo(u0, y0);
    return p;
  }
  window(b, hl) {
    const [u0, u1, y0, ys, rise, lit] = hl, w = u1 - u0;
    const sh = new THREE.Shape(this.archPath(hl).getPoints(12));
    const g = new THREE.ShapeGeometry(sh);
    // sklo 14 cm za lícom, mriežka oceľových priečok; zrkadlenie v z otočí líce von (−z)
    g.scale(1, 1, -1); g.translate(0, 0, 0.14);
    b.add(lit ? this.M.lit : this.M.lattice, g, lit ? 0xffffff : 0x5f6266, [1 / 0.62, 1 / 0.62]);
    // kamenný parapet a klenák nad oblúkom
    b.box(this.M.stone, u0 - 0.08, y0 - 0.12, -0.08, u1 + 0.08, y0, 0.16, 0xd9d2c2, 1.5);
    b.box(this.M.stone, (u0 + u1) / 2 - 0.13, ys + rise - 0.06, -0.03, (u0 + u1) / 2 + 0.13, ys + rise + 0.24, 0.12, 0xd9d2c2, 1.5);
    void w;
  }
  building(b, C, i, F) {
    const R = C.rings(i)[0], m = R.length / 2, h = C.bh[i], tall = h >= 9, th = 0.45;
    const pts = []; for (let k = 0; k < m; k++) pts.push(F.L(R[k * 2], R[k * 2 + 1]));
    let a2 = 0; for (let k = 0; k < m; k++) { const [x1, z1] = pts[k], [x2, z2] = pts[(k + 1) % m]; a2 += x1 * z2 - x2 * z1; }
    // smer obchádzania tak, aby vnútro bolo vľavo od smeru steny (Z = (-dz, dx))
    const order = a2 > 0 ? pts.slice().reverse() : pts;
    const road = C.nearestRoad(C.bx[i], C.bz[i], 7, 1, 80);
    const [rx, rz] = road ? F.L(road.x, road.z) : [0, 1e3];
    let doorK = -1, bestD = -1e9;
    for (let k = 0; k < m; k++) {
      const [x1, z1] = order[k], [x2, z2] = order[(k + 1) % m], L = Math.hypot(x2 - x1, z2 - z1); if (L < 4) continue;
      const nx = (z2 - z1) / L, nz = -(x2 - x1) / L, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      const facing = ((rx - mx) * nx + (rz - mz) * nz) / (Math.hypot(rx - mx, rz - mz) || 1) + L * 0.004;
      if (facing > bestD) { bestD = facing; doorK = k; }
    }
    for (let k = 0; k < m; k++) {
      const [x1, z1] = order[k], [x2, z2] = order[(k + 1) % m], L = Math.hypot(x2 - x1, z2 - z1); if (L < 0.3) continue;
      const holes = [];
      if (L >= 3.2) {
        const n = Math.max(1, Math.floor((L - 1.0) / (tall ? 3.3 : 3.0))), sp = L / n;
        for (let q = 0; q < n; q++) {
          const uc = (q + 0.5) * sp, lit = hash01(i * 31 + k, q) < 0.22;
          if (k === doorK && q === Math.floor(n / 2)) { holes.push([uc - 0.95, uc + 0.95, 0.02, 2.6, 0.95, true]); continue; }
          if (tall) holes.push([uc - 0.8, uc + 0.8, 1.3, 6.1, 0.8, lit]);
          else { holes.push([uc - 0.68, uc + 0.68, 0.95, 2.55, 0.28, lit]); if (h >= 6) holes.push([uc - 0.68, uc + 0.68, 3.95, 5.55, 0.28, lit && hash01(i, q + 5) < 0.5]); }
        }
      }
      this.wall(b, x1, z1, x2, z2, 0, h, th, holes);
      // sokel, rímsa z tehly a krycia doska atiky
      const dx = (x2 - x1) / L, dz = (z2 - z1) / L, nx = dz, nz = -dx, ang = Math.atan2(-dz, dx);
      b.push((x1 + x2) / 2, 0, (z1 + z2) / 2, ang);
      b.box(this.M.stone, -L / 2, 0, -0.06, L / 2, 0.55, 0.05, 0x8f8a80, 1.5);
      b.box(this.M.brick, -L / 2 - 0.12, h - 1.0, -0.14, L / 2 + 0.12, h - 0.72, 0.05, 0xffffff, 2.0);
      b.box(this.M.brick, -L / 2 - 0.06, h - 1.3, -0.08, L / 2 + 0.06, h - 1.12, 0.05, 0xffffff, 2.0);
      b.box(this.M.stone, -L / 2 - 0.05, h, -0.06, L / 2 + 0.05, h + 0.09, th + 0.06, 0xb9b4aa, 1.5);
      b.pop();
      void nx; void nz;
      // dvere v oblúkovom portáli (drevené, dvojkrídlové) a svietidlo nad nimi
      if (k === doorK && L >= 3.2) {
        const n = Math.max(1, Math.floor((L - 1.0) / (tall ? 3.3 : 3.0))), uc = (Math.floor(n / 2) + 0.5) * L / n;
        const X = new THREE.Vector3(dx, 0, dz), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(-dz, 0, dx);
        b.pushM(new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(x1, 0, z1));
        b.box(this.M.paint, uc - 0.9, 0.02, 0.2, uc + 0.9, 2.55, 0.26, 0x3b2a1e, 0);
        b.box(this.M.metal, uc - 0.02, 0.02, 0.16, uc + 0.02, 2.55, 0.2, 0x1e1e1e, 0);
        b.box(this.M.metal, uc - 0.25, 3.55, -0.32, uc + 0.25, 3.62, 0.0, 0x2a2b2d, 0);
        b.lamp(uc, 3.5, -0.3, 1);
        b.pop();
      }
    }
    // plochá strecha s atikou (odhad – na fotke nie je vidieť)
    const flat = order.map(([x, z]) => [x, z]);
    b.flat(this.M.roof, flat, h - 0.25, 0x55524d, 2.0);
  }
}
// ---------------------------------------------------------------- napojenie na mesto
{
  const at = (C, i, x, z) => i < C.n && Math.abs(C.bx[i] - x) < 3 && Math.abs(C.bz[i] - z) < 3;
  const _fix = City.prototype.fixRoofs;
  City.prototype.fixRoofs = function () {
    this.v01Fix = new Map(); this.v01Hero = new Set();
    const restyle = [];
    for (const [i, x, z, o] of V01_BUDOVY.fix) {
      if (!at(this, i, x, z)) continue;
      if (this._fc && o.fc) { this._fc[i] = o.fc; (this.fcRaw ||= new Map()).set(i, o.fc); }
      if (this._rc && o.rc) { this._rc[i] = o.rc; (this.rcRaw ||= new Map()).set(i, o.rc); }
      // oprava chybných údajov (výška, druh budovy, tvar strechy) – len za behu, súbory dát sa nemenia
      if (o.cls !== undefined) this.cls[i] = o.cls;
      if (o.h) this.bh[i] = o.h;
      if (o.roof !== undefined) { this.roof[i] = o.roof; if (!o.roof) this.rh[i] = 0; }
      if (o.cls !== undefined || o.h) restyle.push(i);
      this.v01Fix.set(i, o);
    }
    const r = _fix.call(this);
    for (const [i, , , o] of V01_BUDOVY.fix) if (this.v01Fix.get(i) === o && o.roofAfter) {
      // valba podľa fotky aj pri susedovi (fixRoofs by z nej spravil sedlo so štítom)
      this.roof[i] = o.roofAfter; this.rax[i] = 0; this.att[i] = 0;
      this.rh[i] = Math.min(6.5, Math.min(this.bw[i], this.bd[i]) * (o.roofAfter === 1 ? 0.42 : 0.36));
    }
    for (const [i, , , o] of V01_BUDOVY.fix) if (this.v01Fix.get(i) === o && (o.h || o.roof !== undefined || o.roofAfter)) {
      this.colH[i] = this.curH[i] = this.bh[i] + this.rh[i] * 0.5;
      this.maxHp[i] = this.hp[i] = clamp(Math.sqrt(this.bw[i] * this.bd[i] * this.colH[i]) * 9, 120, 1600);
    }
    // štýl fasády (typ, vek, šambrána) pre shader podľa opraveného druhu a výšky
    if (restyle.length && this.styleData) {
      const TY = { A: 1, B: 2, C: 3, D: 4, F: 5, G: 6 };
      for (const i of restyle) { this._facSt && this._facSt.delete(i); const st = facStyle(this, i); this.styleData[i * 4] = TY[st.type] || 6; this.styleData[i * 4 + 1] = Math.round(st.age * 255); this.styleData[i * 4 + 2] = st.trim; this.styleData[i * 4 + 3] = st.insulated ? 255 : 0; }
      this.styleTex.needsUpdate = true;
    }
    for (const [i, x, z] of V01_BUDOVY.hero) if (at(this, i, x, z)) { this.v01Hero.add(i); this.maxHp[i] = this.hp[i] = 1e9; }
    return r;
  };
  const _br = City.prototype.buildRects;
  City.prototype.buildRects = function () {
    const r = _br.call(this);
    this.v01Roofs = new Map();
    for (let i = 0; i < this.n; i++) {
      const fix = this.v01Fix.get(i);
      if ((!fix?.hip && (this.cls[i] !== 0 || this.bh[i] > 7.6)) || fix?.roof === 0 || this.roof[i] !== 0 || i === PRIOR.id || this.v01Hero.has(i) || (this.heroSkip && this.heroSkip.has(i))) continue;
      if (!V01.inArea(this.bx[i], this.bz[i]) || this.tower.has(i)) continue;
      const A = this.polyArea(this.rings(i));
      if (A < 35 || (A > 450 && !fix?.hip)) continue;
      const rects = v01RoofRects(this, i, !!fix?.hip);
      if (!rects || (rects.length < 2 && !fix?.hip)) { V01B_DBG.skipped++; if (fix?.hip) (V01B_DBG.hipFail ||= []).push(i); continue; }
      // dvojpodlažné „kocky“ (70. roky) ostávajú časťou s rovnou strechou
      if (!fix?.hip && hash01(i, 901) > (this.bh[i] < 5 ? 0.85 : 0.5)) { V01B_DBG.flatKocky++; continue; }
      // dom prilepený k rovnako vysokému susedovi (radová zástavba) necháme bez presahov
      const R = this.rings(i)[0], m = R.length / 2; let party = false;
      for (let k = 0; k < m && !party; k++) {
        const k2 = (k + 1) % m, x1 = R[k * 2], z1 = R[k * 2 + 1], x2 = R[k2 * 2], z2 = R[k2 * 2 + 1], L = Math.hypot(x2 - x1, z2 - z1); if (L < 1) continue;
        const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, ox = (z2 - z1) / L * 0.45, oz = -(x2 - x1) / L * 0.45;
        for (const sg of [1, -1]) { const px = mx + ox * sg, pz = mz + oz * sg; if (this.inRing(R, px, pz)) continue;
          this.near(px, pz, 4, (j) => { if (j !== i && this.bh[j] >= this.bh[i] - 0.3 && this.dist2D(j, px, pz) < 0.25) party = true; }); }
      }
      if (party && !fix?.hip) { V01B_DBG.skipped++; continue; }
      this.v01Roofs.set(i, rects); V01B_DBG.roofs++;
    }
    this.v01Stats = V01B_DBG;
    return r;
  };
  const _bb = City.prototype.buildBody;
  City.prototype.buildBody = function (G, i) {
    _bb.call(this, G, i);
    const rects = this.v01Roofs && this.v01Roofs.get(i); if (!rects) return;
    const rcol = this.rcRaw?.get(i) ?? (this._rc && this._rc[i] ? soften(this._rc[i], 0.25) : B_ROOF_P[Math.floor(hash01(i, 2) * B_ROOF_P.length)]);
    v01DrawRoofs(this, G, i, rects, rcol, this.fcolA ? this.fcolA[i] : 0xdddddd, this.v01Fix.get(i)?.slope);
  };
  const _b1 = City.prototype.buildOne;
  City.prototype.buildOne = function (G, i) { if (this.v01Hero && this.v01Hero.has(i)) return; return _b1.call(this, G, i); };
  const _fb = FacadeDetail.prototype.building;
  FacadeDetail.prototype.building = function (i) { const c = this.city; if (c.v01Hero && c.v01Hero.has(i)) return false; return _fb.call(this, i); };
  const _ic = Game.prototype.initColliders;
  Game.prototype.initColliders = function () {
    try { this.v01Plant = new V01PowerPlant(this); } catch (e) { console.warn('elektráreň', e); this.v01Plant = null; }
    const r = _ic.call(this);
    // svetlo nad vchodom → svetelná mriežka lámp (zostaví sa pri prvom lifeTick)
    if (this.v01Plant && this.v01Plant.lamps.length && this.nightTiles) {
      const heads = []; for (const l of this.v01Plant.lamps) heads.push(l[0], l[1]);
      this.nightTiles.push({ tile: null, pools: null, glow: null, heads: new Float32Array(heads), y: 3.4, station: true });
    }
    return r;
  };
}
