// =====================================================================
//  SKRÝVANIE ZAKRYTÝCH OBJEKTOV (occlusion culling na CPU)
//  Každú snímku sa budovy okolo kamery (zjednodušené kvádre z kolíznych
//  obdĺžnikov, mierne zmenšené) nakreslia do malej mapy hĺbky 160×90.
//  Objekt, ktorého celý obal leží za nimi, sa v tejto snímke nekreslí.
//  Rovnaký test robia detailné stromy po jednom (VegTrees.cullDetail).
//  Konzervatívne: mapa sa po nakreslení o 1 pixel „zúži“ (max 3×3),
//  objekty blízko kamery, pohyblivé, kostrové a so stencilom sa netestujú.
// =====================================================================
const OCC_W = 160, OCC_H = 90;
class OccCuller {
  constructor(g) {
    this.g = g; this.enabled = true; this.R = 220;
    this.buf = new Float32Array(OCC_W * OCC_H); this.tmp = new Float32Array(OCC_W * OCC_H);
    this.vp = new Float32Array(16); this.view = new Float32Array(16);
    this.cands = []; this.candT = 0; this.hid = []; this.ready = false;
    this.stat = { occluders: 0, tested: 0, culled: 0, trees: 0, ms: 0 };
    // pracovné polia (bez alokácií počas hry)
    this.px = new Float32Array(8); this.py = new Float32Array(8); this.pw = new Float32Array(8);
    this.cx = new Float32Array(12); this.cy = new Float32Array(12); this.cw = new Float32Array(12);
    this.qx = new Float32Array(12); this.qy = new Float32Array(12); this.qw = new Float32Array(12);
    this.near = 0.5; this.lowPitch = true; this.prior = -1;
    // pracovné čísla (stred kvádra, výšky, kamera, počiatok) v poli → zápis počas hry bez alokácie
    // 0 ox, 1 oz, 2 y0, 3 y1, 4–6 kamera, 7–8 kamera (absolútne), 9–10 posun počiatku, 11–12 smer pohľadu
    this.s = new Float64Array(13);
    this.xs = new Float32Array(4); this.zs = new Float32Array(4); this.gpos = new THREE.Vector3(1e9, 0, 0);
    // ox/oz sú od začiatku čísla s desatinnou čiarkou → zápis počas hry bez alokácie
    this._v = new THREE.Vector3(); this._box = new THREE.Box3();
  }
  // ------------------------------------------------ zoznam testovaných objektov (statické veci sveta)
  collect() {
    const g = this.g, out = [], skip = new Set();
    for (const v of g.vehicles || []) if (v.root) skip.add(v.root);
    for (const c of g.characters || []) if (c.mesh) skip.add(c.mesh);
    const ok = (o) => {
      if (!(o.isMesh || o.isPoints || o.isLine) || !o.frustumCulled || o.isSkinnedMesh) return false;
      const mt = o.material;
      if (Array.isArray(mt)) { for (const m of mt) if (!m || m.stencilWrite || m.depthTest === false) return false; }
      else if (!mt || mt.stencilWrite || mt.depthTest === false) return false;
      if (o.renderOrder) return false;
      const ge = o.geometry; if (!ge) return false;
      if (o.isInstancedMesh) { if (!o.boundingBox && !o.boundingSphere) { if (ge.boundingSphere || (ge.attributes.position && ge.attributes.position.array)) o.computeBoundingSphere(); } return !!(o.boundingBox || o.boundingSphere); }
      if (!ge.boundingBox && ge.attributes.position && ge.attributes.position.array) ge.computeBoundingBox();
      return !!(ge.boundingBox || ge.boundingSphere);
    };
    const walk = (o) => {
      if (o.isCamera || skip.has(o) || o.userData.noOcc) return;
      if (ok(o)) out.push(o);
      for (const c of o.children) walk(c);
    };
    for (const c of g.scene.children) walk(c);
    this.cands = out;
  }
  // ------------------------------------------------ mapa hĺbky z budov
  setup(cam) {
    cam.updateMatrixWorld();
    const V = this.view, P = this.vp, e = cam.matrixWorldInverse.elements, p = cam.projectionMatrix.elements;
    for (let i = 0; i < 16; i++) V[i] = e[i];
    // P·V (stĺpcovo, ako three.js)
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let s = 0; for (let k = 0; k < 4; k++) s += p[k * 4 + r] * V[c * 4 + k]; P[c * 4 + r] = s;
    }
  }
  // polygón (body v cx/cy/cw, n bodov) orezať rovinou w >= near a vyplniť
  fillPoly(n) {
    const near = this.near, cx = this.cx, cy = this.cy, cw = this.cw, qx = this.qx, qy = this.qy, qw = this.qw;
    let m = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ai = cw[i] >= near, bj = cw[j] >= near;
      if (ai) { qx[m] = cx[i]; qy[m] = cy[i]; qw[m] = cw[i]; m++; }
      if (ai !== bj) { const t = (near - cw[i]) / (cw[j] - cw[i]); qx[m] = cx[i] + (cx[j] - cx[i]) * t; qy[m] = cy[i] + (cy[j] - cy[i]) * t; qw[m] = near; m++; }
    }
    if (m < 3) return;
    // na obrazovku (pixely, y dole) a 1/w
    for (let i = 0; i < m; i++) { const iw = 1 / qw[i]; qx[i] = (qx[i] * iw * 0.5 + 0.5) * OCC_W; qy[i] = (0.5 - qy[i] * iw * 0.5) * OCC_H; qw[i] = iw; }
    for (let i = 1; i < m - 1; i++) this.tri(0, i, i + 1);
  }
  // trojuholník z bodov qx/qy/qw (indexy → bez prenosu čísel s desatinnou čiarkou cez argumenty)
  tri(a, b, c) {
    const qx = this.qx, qy = this.qy, qw = this.qw;
    let x0 = qx[a], y0 = qy[a], w0 = qw[a], x1 = qx[b], y1 = qy[b], w1 = qw[b], x2 = qx[c], y2 = qy[c], w2 = qw[c];
    let area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(area) < 1e-6) return;
    if (area < 0) { let t = x1; x1 = x2; x2 = t; t = y1; y1 = y2; y2 = t; t = w1; w1 = w2; w2 = t; area = -area; }
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2))), maxX = Math.min(OCC_W - 1, Math.ceil(Math.max(x0, x1, x2)));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2))), maxY = Math.min(OCC_H - 1, Math.ceil(Math.max(y0, y1, y2)));
    if (minX > maxX || minY > maxY) return;
    const ia = 1 / area, buf = this.buf;
    for (let y = minY; y <= maxY; y++) {
      const py = y + 0.5;
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5;
        const e0 = (x2 - x1) * (py - y1) - (y2 - y1) * (px - x1);
        if (e0 < 0) continue;
        const e1 = (x0 - x2) * (py - y2) - (y0 - y2) * (px - x2);
        if (e1 < 0) continue;
        const e2 = (x1 - x0) * (py - y0) - (y1 - y0) * (px - x0);
        if (e2 < 0) continue;
        const w = 1 / ((e0 * w0 + e1 * w1 + e2 * w2) * ia), k = y * OCC_W + x;
        if (w < buf[k]) buf[k] = w;
      }
    }
  }
  clip(i, x, y, z) { const P = this.vp; this.cx[i] = P[0] * x + P[4] * y + P[8] * z + P[12]; this.cy[i] = P[1] * x + P[5] * y + P[9] * z + P[13]; this.cw[i] = P[3] * x + P[7] * y + P[11] * z + P[15]; }
  // kváder budovy: rohy v this.xs/zs (miestne súradnice), výška this.s[2]..y1; kreslia sa len steny otočené ku kamere
  // (vstupy cez polia objektu, nie argumenty → čísla sa pri volaní nebalia do nových objektov)
  boxOcc() {
    const xs = this.xs, zs = this.zs, y0 = this.s[2], y1 = this.s[3], camX = this.s[4], camZ = this.s[6];
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) & 3, ax = xs[k], az = zs[k], bx = xs[j], bz = zs[j];
      // vonkajšia normála steny (rohy idú proti smeru hodín alebo v smere – rozhodne stred)
      const nx = bz - az, nz = -(bx - ax);
      const mx = (ax + bx) * 0.5 - this.s[0], mz = (az + bz) * 0.5 - this.s[1];
      const out = nx * mx + nz * mz > 0 ? 1 : -1;
      if ((nx * (camX - ax) + nz * (camZ - az)) * out <= 0) continue;
      this.clip(0, ax, y0, az); this.clip(1, bx, y0, bz); this.clip(2, bx, y1, bz); this.clip(3, ax, y1, az);
      this.fillPoly(4);
    }
    if (this.s[5] > y1) { for (let k = 0; k < 4; k++) this.clip(k, xs[k], y1, zs[k]); this.fillPoly(4); }
  }
  // jedna budova i ako zakrývač (počet kvádrov)
  occBuilding(i) {
    const C = this.g.city, R4 = C.rects, sh = 0.4, xs = this.xs, zs = this.zs;
    const cnt = C.rCnt[i]; if (!cnt || i === this.prior || (C.heroSkip && C.heroSkip.has(i))) return 0;
    const dx = C.bx[i] - this.s[7], dz = C.bz[i] - this.s[8], rad = Math.hypot(C.bw[i], C.bd[i]) * 0.5;
    const d = Math.hypot(dx, dz);
    if (d > this.R + rad) return 0;
    if ((dx * this.s[11] + dz * this.s[12]) < -rad - 2 && this.lowPitch) return 0; // za kamerou
    const ratio = Math.min(1, C.curH[i] / (C.colH[i] || 1)), base = C.baseY[i], c = Math.cos(C.ba[i]), s = Math.sin(C.ba[i]);
    const bx = C.bx[i] + this.s[9], bz = C.bz[i] + this.s[10];
    let n = 0;
    for (let r = C.rOff[i], re = r + cnt; r < re; r++) {
      const top = base + C.bh[i] * ratio * Math.min(1, C.rH[r]) - 0.4;
      if (top < base + 2.5) continue;
      const lx = R4[r * 4], lz = R4[r * 4 + 1], hw = R4[r * 4 + 2] - sh, hd = R4[r * 4 + 3] - sh;
      if (hw < 0.6 || hd < 0.6) continue;
      // malý alebo vzdialený kváder (pod ~3 % šírky záberu) nič podstatné nezakryje
      const size = Math.max(hw, hd, (top - base) * 0.5), dd = d - rad; if (dd > 30 && size < dd * 0.035) continue;
      for (let k = 0; k < 4; k++) { const qx = lx + (k === 0 || k === 3 ? -hw : hw), qz = lz + (k < 2 ? -hd : hd); xs[k] = bx + qx * c - qz * s; zs[k] = bz + qx * s + qz * c; }
      // stred obdĺžnika: podľa neho sa určí vonkajšia strana steny
      this.s[0] = (xs[0] + xs[2]) * 0.5; this.s[1] = (zs[0] + zs[2]) * 0.5;
      this.s[2] = base + 0.3; this.s[3] = top;
      this.boxOcc(); n++;
    }
    return n;
  }
  build(cam) {
    const g = this.g, C = g.city, buf = this.buf;
    buf.fill(Infinity);
    this.setup(cam);
    this.near = Math.max(cam.near, 0.3);
    if (!C || !C.rects) return 0;
    const W = g.world, cp = cam.position;
    this.s[7] = W.absX(cp.x); this.s[8] = W.absZ(cp.z); this.s[4] = cp.x; this.s[5] = cp.y; this.s[6] = cp.z;
    this.s[9] = W.localX(0); this.s[10] = W.localZ(0);
    this.prior = typeof PRIOR !== 'undefined' ? PRIOR.id : -1;
    // smer pohľadu (len budovy pred kamerou alebo blízko)
    const fx = -this.view[2], fz = -this.view[10], fl = Math.hypot(fx, fz) || 1;
    this.s[11] = fx / fl; this.s[12] = fz / fl; this.lowPitch = Math.abs(this.view[6]) < 0.9;
    // budovy z mriežky mesta (ako City.near, bez uzáveru)
    let n = 0; const r = this.R, cell = C.cell, ax = this.s[7], az = this.s[8], st = ++C.stampN;
    const x0 = Math.floor((ax - r) / cell), x1 = Math.floor((ax + r) / cell), z0 = Math.floor((az - r) / cell), z1 = Math.floor((az + r) / cell);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const a = C.grid.get((x + 2000) * 5000 + (z + 2000)); if (!a) continue;
      for (let k = 0; k < a.length; k++) { const i = a[k]; if (C.stamp[i] === st) continue; C.stamp[i] = st; n += this.occBuilding(i); }
    }
    // zúženie o 1 px: max 3×3 (oddeliteľne)
    const t = this.tmp;
    for (let y = 0; y < OCC_H; y++) { const o = y * OCC_W; for (let x = 0; x < OCC_W; x++) { let m = buf[o + x]; if (x > 0 && buf[o + x - 1] > m) m = buf[o + x - 1]; if (x < OCC_W - 1 && buf[o + x + 1] > m) m = buf[o + x + 1]; t[o + x] = m; } }
    for (let y = 0; y < OCC_H; y++) for (let x = 0; x < OCC_W; x++) { const k = y * OCC_W + x; let m = t[k]; if (y > 0 && t[k - OCC_W] > m) m = t[k - OCC_W]; if (y < OCC_H - 1 && t[k + OCC_W] > m) m = t[k + OCC_W]; buf[k] = m; }
    return n;
  }
  // ------------------------------------------------ test: kváder (8 rohov vo svete) je celý za budovami?
  hiddenCorners(n) {
    const px = this.px, py = this.py, pw = this.pw, near = this.near + 0.5;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, zmin = 1e9;
    for (let i = 0; i < n; i++) {
      const w = pw[i]; if (w < near) return false;
      const sx = (px[i] / w * 0.5 + 0.5) * OCC_W, sy = (0.5 - py[i] / w * 0.5) * OCC_H;
      if (sx < x0) x0 = sx; if (sx > x1) x1 = sx; if (sy < y0) y0 = sy; if (sy > y1) y1 = sy; if (w < zmin) zmin = w;
    }
    if (x1 < 0 || y1 < 0 || x0 > OCC_W || y0 > OCC_H) return false; // mimo záberu – rozhodne three.js
    const X0 = Math.max(0, Math.floor(x0) - 1), X1 = Math.min(OCC_W - 1, Math.ceil(x1)), Y0 = Math.max(0, Math.floor(y0) - 1), Y1 = Math.min(OCC_H - 1, Math.ceil(y1));
    const buf = this.buf;
    for (let y = Y0; y <= Y1; y++) { const o = y * OCC_W; for (let x = X0; x <= X1; x++) if (!(buf[o + x] < zmin)) return false; }
    return true;
  }
  corner(i, x, y, z) { const P = this.vp; this.px[i] = P[0] * x + P[4] * y + P[8] * z + P[12]; this.py[i] = P[1] * x + P[5] * y + P[9] * z + P[13]; this.pw[i] = P[3] * x + P[7] * y + P[11] * z + P[15]; }
  hidesBox(b, m) {
    const e = m.elements, mn = b.min, mx = b.max;
    for (let i = 0; i < 8; i++) {
      const x = i & 1 ? mx.x : mn.x, y = i & 2 ? mx.y : mn.y, z = i & 4 ? mx.z : mn.z;
      this.corner(i, e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
    }
    return this.hiddenCorners(8);
  }
  // guľa vo svetových súradniciach (pre stromy)
  hidesSphere(sp) {
    if (!this.ready) return false;
    const c = sp.center, r = sp.radius;
    for (let i = 0; i < 8; i++) this.corner(i, c.x + (i & 1 ? r : -r), c.y + (i & 2 ? r : -r), c.z + (i & 4 ? r : -r));
    return this.hiddenCorners(8);
  }
  hidesObj(o) {
    if (o.isInstancedMesh && !o.boundingBox) {
      const s = o.boundingSphere; if (!s) return false; const e = o.matrixWorld.elements, c = s.center;
      const sc = Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]));
      const x = e[0] * c.x + e[4] * c.y + e[8] * c.z + e[12], y = e[1] * c.x + e[5] * c.y + e[9] * c.z + e[13], z = e[2] * c.x + e[6] * c.y + e[10] * c.z + e[14], r = s.radius * sc;
      for (let i = 0; i < 8; i++) this.corner(i, x + (i & 1 ? r : -r), y + (i & 2 ? r : -r), z + (i & 4 ? r : -r));
      return this.hiddenCorners(8);
    }
    const b = o.isInstancedMesh ? o.boundingBox : o.geometry.boundingBox;
    if (b) return !b.isEmpty() && this.hidesBox(b, o.matrixWorld);
    const s = o.geometry.boundingSphere; if (!s) return false;
    this._box.min.copy(s.center).subScalar(s.radius); this._box.max.copy(s.center).addScalar(s.radius);
    return this.hidesBox(this._box, o.matrixWorld);
  }
  // ------------------------------------------------ pred vykreslením: mapa + skrytie zakrytých
  begin() {
    const g = this.g, st = this.stat; this.ready = false; this.hid.length = 0;
    if (!this.enabled || !g.started || !g.city) { st.occluders = st.culled = st.tested = 0; return; }
    const cam = g.camera, t0 = performance.now();
    // vysoko nad mestom (lietadlo) budovy takmer nič nezakrývajú
    if (cam.position.y > 70) { st.occluders = st.culled = st.tested = 0; st.ms = 0; return; }
    if (--this.candT <= 0 || !this.cands.length) { this.collect(); this.candT = 240; }
    // posun počiatku: skryté objekty si svetovú maticu neprepočítali → raz celú scénu
    const gp = g.base.group.position;
    if (!this.gpos.equals(gp)) { this.gpos.copy(gp); g.scene.updateMatrixWorld(true); }
    st.occluders = this.build(cam); this.ready = true; st.msBuild = +(performance.now() - t0).toFixed(2);
    let culled = 0, nv = 0; const L = this.cands, hid = this.hid;
    for (let i = 0; i < L.length; i++) { const o = L[i]; if (!o.visible || !o.parent) continue; nv++; if (this.hidesObj(o)) { o.visible = false; hid.push(o); culled++; } }
    st.tested = nv; st.cands = L.length; st.culled = culled; st.ms = +(performance.now() - t0).toFixed(2);
  }
  end() { const h = this.hid; for (let i = 0; i < h.length; i++) h[i].visible = true; h.length = 0; }
}
{
  const _r = Game.prototype.render;
  Game.prototype.render = function () {
    const O = this.occ || (this.occ = new OccCuller(this));
    O.stat.trees = 0;
    O.begin();
    try { return _r.call(this); } finally { O.end(); O.ready = false; }
  };
}
// =====================================================================
//  PRÍPRAVA SHADEROV AJ PRE SKRYTÉ OBJEKTY (pri načítaní)
//  three.js pri compile() prechádza len viditeľné objekty – to, čo je pri štarte
//  ďaleko (stanica, iné štvrte, ich materiály), sa prekladalo až počas jazdy (~13
//  programov = zásek). Keď je načítanie hotové (úvodná obrazovka s menom), dočasne sa
//  zobrazí všetko okrem svetiel (počet svetiel je súčasťou shadera) a preloží sa v rovnakom
//  variante ako hra. Čaká sa aj na textúry povrchov (pbrState), aby sa shadery prekladali
//  s finálnymi materiálmi a nebrzdili samotné načítanie.
// =====================================================================
Game.prototype.precompileHidden = async function () {
  const R = this.renderer, scene = this.scene, shown = [], withLight = new Set();
  scene.traverse((o) => { if (o.isLight) for (let p = o; p; p = p.parent) withLight.add(p); });
  scene.traverse((o) => { if (!o.visible && !withLight.has(o)) { o.visible = true; shown.push(o); } });
  const post = !!(this.composer && this.settings.post), rt = post ? new THREE.WebGLRenderTarget(4, 4) : null, old = R.getRenderTarget();
  const n0 = R.info.programs.length;
  // Pozadie po načítaní. compileAsync v Three r160 kontroluje aj zrušené
  // materiály (výmena auta počas kompilácie). Stačí odoslať rovnaké programy
  // cez compile, na výsledok už žiadny krok načítavania nečaká.
  try { R.setRenderTarget(rt); R.compile(scene, this.camera); }
  finally { R.setRenderTarget(old); for (const o of shown) o.visible = false; }
  if (rt) rt.dispose();
  (window.__loadMarks || (window.__loadMarks = [])).push([Math.round(performance.now()), 'skryté objekty: +' + (R.info.programs.length - n0) + ' shaderov']);
};
{
  const _pd = Game.prototype.prepareDrive;
  if (_pd) Game.prototype.prepareDrive = async function (prog) {
    const r = await _pd.call(this, prog);
    const wait = () => {
      if (this._precompiled) return;
      // až po načítaní (úvodná obrazovka) a po dokončení textúr povrchov (pbrState ok/chyba)
      if ((!this.loadedUI && !this.started) || !this.pbrState || this.pbrState === 'loading') { setTimeout(wait, 120); return; }
      this._precompiled = true;
      this.precompileHidden().catch((e) => console.warn('precompile', e));
    };
    setTimeout(wait, 0);
    return r;
  };
}
