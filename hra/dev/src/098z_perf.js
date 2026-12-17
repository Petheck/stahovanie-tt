// =====================================================================
//  VÝKON VYKRESĽOVANIA: tiene lámp len od áut, ľudí a blízkych stromov (striedavo po snímkach),
//  vzdialené vozidlá a statické objekty za hmlou sa nekreslia
// =====================================================================
Game.prototype.initPerf = function () {
  if (this._perf) return; const P = this._perf = { n: 0, cullT: 0 };
  const R = this.renderer, sm = R.shadowMap, _r = sm.render.bind(sm);
  // objekty, ktoré nevrhajú tieň do reflektorov lámp (budovy, dlaždice stromov a kríkov, mobiliár, ploty)
  const heavy = P.heavy = [];
  const add = (arr) => { for (const o of arr || []) if (o && o.isObject3D) heavy.push(o); };
  const C = this.city, PL = this.plots;
  if (C) { add(C.tiles); add(C.treeTiles); add(C.lampTiles); add(C.roadTiles); }
  if (this.infra) add(this.infra.tiles);
  if (PL) { for (const k of Object.keys(PL)) { const v = PL[k]; if (Array.isArray(v) && v.length && v[0] && v[0].isObject3D) add(v); } if (PL.veg) add(PL.veg.tiles); }
  if (this.terrain) add(this.terrain.tiles);
  P.heavyOn = heavy.map((o) => o.castShadow);
  sm.render = (lights, scene, camera) => {
    P.n++;
    const dir = [], spot = [];
    for (const l of lights) (l.isDirectionalLight ? dir : spot).push(l);
    if (dir.length) _r(dir, scene, camera);
    if (!spot.length) return;
    // striedanie: každá lampa sa prepočíta každú 2. snímku (hneď, ak sa presunula)
    for (let k = 0; k < spot.length; k++) {
      const l = spot[k], sh = l.shadow; sh.autoUpdate = false;
      const p = l.getWorldPosition(_v1), lp = sh._lp || (sh._lp = new THREE.Vector3(1e9, 0, 0));
      if (lp.distanceToSquared(p) > 0.04 || ((k + P.n) & 1) === 0) { sh.needsUpdate = true; lp.copy(p); }
    }
    for (let i = 0; i < heavy.length; i++) { const o = heavy[i]; P.heavyOn[i] = o.castShadow; o.castShadow = false; }
    try { _r(spot, scene, camera); } finally { for (let i = 0; i < heavy.length; i++) heavy[i].castShadow = P.heavyOn[i]; }
  };
  // statické objekty mimo spravovaných zoznamov (letisko, mosty…) – skryť za hmlou
  const managed = new Set(heavy); for (const t of this.nightTiles || []) { if (t.pools) managed.add(t.pools); if (t.glow) managed.add(t.glow); }
  if (this.playBorder && this.playBorder.mesh) managed.add(this.playBorder.mesh);
  if (this.facade && this.facade.mesh) managed.add(this.facade.mesh); // detaily fasád sa menia podľa polohy hráča
  P.far = [];
  for (const o of this.base.group.children) {
    if (managed.has(o) || o.userData.far !== undefined || !(o.isMesh || o.isLine || o.isPoints || o.isGroup)) continue;
    // guľa z už vypočítaných obalov (polia geometrie môžu byť po nahratí do GPU uvoľnené)
    const b = new THREE.Box3(); let ok = true;
    o.updateWorldMatrix(true, true);
    o.traverse((m) => {
      if (!(m.isMesh || m.isLine || m.isPoints)) return;
      let sp = null;
      if (m.isInstancedMesh) { if (!m.boundingSphere && m.geometry.boundingSphere) m.computeBoundingSphere(); sp = m.boundingSphere; }
      else { sp = m.geometry.boundingSphere; if (!sp) { const a = m.geometry.attributes.position; if (a && a.array) { m.geometry.computeBoundingSphere(); sp = m.geometry.boundingSphere; } } }
      if (!sp || !(sp.radius >= 0)) { ok = false; return; }
      const c = sp.center.clone().applyMatrix4(m.matrixWorld), r = sp.radius * m.matrixWorld.getMaxScaleOnAxis();
      b.expandByPoint(_v2.set(c.x - r, c.y - r, c.z - r)); b.expandByPoint(_v2.set(c.x + r, c.y + r, c.z + r));
    });
    if (!ok || b.isEmpty() || !isFinite(b.min.x + b.max.x)) continue;
    const s = b.getBoundingSphere(new THREE.Sphere()); if (s.radius > 2500) continue;
    // stred v absolútnych súradniciach (skupina sa posúva s počiatkom)
    s.center.x -= this.base.group.position.x; s.center.z -= this.base.group.position.z;
    P.far.push({ o, c: s.center, r: s.radius, hid: false });
  }
};
Game.prototype.perfCull = function () {
  const P = this._perf; if (!P) return;
  P.cullT = (P.cullT || 0) - 1; if (P.cullT > 0) return; P.cullT = 15;
  const cam = this.camera.position, gx = this.base.group.position.x, gz = this.base.group.position.z;
  const fogFar = this.scene.fog ? this.scene.fog.far : 6000, air = cam.y > 60;
  // statické objekty za hmlou
  for (const f of P.far) {
    const dx = f.c.x + gx - cam.x, dz = f.c.z + gz - cam.z, far = Math.sqrt(dx * dx + dz * dz) - f.r > fogFar + 100;
    if (far && f.o.visible) { f.o.visible = false; f.hid = true; } else if (!far && f.hid) { f.o.visible = true; f.hid = false; }
  }
  // vozidlá: ďaleko sa nekreslia (na zemi ~700 m, zo vzduchu po hmlu)
  const lim = air ? fogFar : Math.min(fogFar, 750), lim2 = lim * lim, pv = this.player.inVehicle;
  for (const v of this.vehicles) {
    if (!v.root || v === pv) continue;
    const p = v.body.position, d2 = (p.x - cam.x) ** 2 + (p.z - cam.z) ** 2, far = d2 > lim2;
    if (v.paint && !far) setOrionDetail(v,v.destroyed || d2 < (v.farModel?.visible ? 72*72 : 87*87));
    if (far && v.root.visible) { v.root.visible = false; v._fcHid = true; } else if (!far && v._fcHid) { v.root.visible = true; v._fcHid = false; }
  }
};
{
  const _r = Game.prototype.render;
  Game.prototype.render = function () {
    this.perfCull();
    this.puddleView();
    return _r.call(this);
  };
}
// ---------------------------------------------------------------- maska trávy: kreslenie po krokoch (≤ ~1 ms na snímku)
{
  const CGr = CityGrass.prototype, _upd = CGr.update, _sq = CGr.setQuality;
  CGr.setQuality = function (...a) {
    const r = _sq.apply(this, a);
    const RF = this.UF ? this.UF.uR.value : 0, R = this.UF ? this.UF.uRin.value : this.U.uR.value;
    this.maskS = Math.max(192, Math.ceil((RF || R * 1.45) * 2 + 64)); this.U.uMaskS.value = this.maskS; this.last.set(1e9, 1e9); this.job = null;
    return r;
  };
  CGr.maskJob = function* (ax, az) {
    // kreslí sa rovno do plátna textúry – do GPU sa nahrá až po dokončení (needsUpdate na konci)
    const c = this.ctx2, W = 384, S = this.maskS || 192, k = W / S, x0 = ax - S / 2, z0 = az - S / 2, city = this.city;
    const X = (x) => (x - x0) * k, Z = (z) => (z - z0) * k;
    const path = (rings) => { c.beginPath(); for (const R of rings) { c.moveTo(X(R[0]), Z(R[1])); for (let q = 2; q < R.length; q += 2) c.lineTo(X(R[q]), Z(R[q + 1])); c.closePath(); } };
    c.fillStyle = 'rgb(255,0,0)'; c.fillRect(0, 0, W, W);
    const GC = PDATA.gcls || []; let n = 0;
    for (let gi = 0; gi < PDATA.green.length; gi++) {
      const bb = this.gb[gi]; if (bb[1] < x0 || bb[0] > x0 + S || bb[3] < z0 || bb[2] > z0 + S) continue;
      const cl = GC[gi] || 0;
      const col = cl === 1 || cl === 2 || cl === 3 || cl === 6 || cl === 7 ? 'rgb(255,255,0)' : cl === 5 || cl === 10 ? 'rgb(255,0,255)' : cl === 8 || cl === 9 ? 'rgb(255,110,140)' : null;
      if (!col) continue;
      c.fillStyle = col; path(PDATA.green[gi]); c.fill('evenodd');
      if (++n % 30 === 0) yield;
    }
    yield;
    c.fillStyle = '#000'; c.strokeStyle = '#000'; c.lineCap = 'round'; c.lineJoin = 'round';
    const seen = new Set(), R2 = Math.ceil(S / 200) * 100; n = 0;
    for (let ox = -R2; ox <= R2; ox += 100) for (let oz = -R2; oz <= R2; oz += 100) for (const li of city.rgrid.get(city.key(ax + ox, az + oz, 100)) || []) {
      if (seen.has(li)) continue; seen.add(li);
      const L = city.lines[li], rc = ROAD_CLS[L.cls]; if (!rc) continue;
      const half = rc.w / 2 + (L.baySides ? 4.12 : (L.flags & 1) && L.cls <= 6 ? 2.65 : 0.1), p = L.pts;
      c.lineWidth = half * 2 * k; c.beginPath(); c.moveTo(X(p[0]), Z(p[1])); for (let q = 2; q < p.length; q += 2) c.lineTo(X(p[q]), Z(p[q + 1])); c.stroke();
      if (++n % 80 === 0) yield;
    }
    yield;
    c.lineWidth = 0.8 * k; const bl = []; city.near(ax, az, S * 0.75, (i) => bl.push(i)); n = 0;
    for (const i of bl) {
      if (city.state[i] === 2) continue; const R = city.rings(i)[0]; if (!R) continue;
      c.beginPath(); c.moveTo(X(R[0]), Z(R[1])); for (let q = 2; q < R.length; q += 2) c.lineTo(X(R[q]), Z(R[q + 1])); c.closePath(); c.fill(); c.stroke();
      if (++n % 100 === 0) yield;
    }
    yield;
    n = 0;
    for (let wi = 0; wi < PDATA.water.length; wi++) {
      const bb = this.wb[wi]; if (bb[1] < x0 || bb[0] > x0 + S || bb[3] < z0 || bb[2] > z0 + S) continue;
      path(PDATA.water[wi]); c.fill('evenodd'); c.lineWidth = 1.2 * k; c.stroke();
      if (++n % 10 === 0) yield;
    }
    if(Math.abs(ax+3631)<S && Math.abs(az-987)<S){
      c.save();c.translate(X(-3631),Z(987));c.scale(k,k);c.rotate(-SNP.angle);
      for(const r of [[-3.8,-4.4,8,9],[-23,-42,50,9],[-22,34,48,7],[31,-43,12,76],[-22,-54,65,8],[-24,-29,50,5],[-24,24,51,6],[-24,-25,5,50],[21,-25,5,50]])c.fillRect(...r);
      c.restore();
    }
    if (Math.abs(ax - PRIOR.ox) < S + 120 && Math.abs(az - PRIOR.oz) < S + 120) priorGrassMask(c, X, Z, k);
    c.fillRect(X(-700), Z(-420), 1400 * k, 840 * k);
    yield;
    this.maskTex.needsUpdate = true; this.U.uMaskC.value.set(ax, az);
  };
  CGr.drawMask = function (ax, az) { const j = this.maskJob(ax, az); while (!j.next().done); this.job = null; };
  CGr.update = function () {
    const cp = game.camera.position, ax = game.world.absX(cp.x), az = game.world.absZ(cp.z);
    const lx = this.last.x, lz = this.last.y, d = Math.hypot(ax - lx, az - lz);
    this.last.set(ax, az); _upd.call(this); this.last.set(lx, lz); // pôvodné prekreslenie naraz sa nespustí
    if (this.enabled === false || cp.y > 60) return;
    if (lx > 1e8 || d > 150) { this.job = null; this.drawMask(ax, az); this.last.set(ax, az); return; } // štart, teleport
    if (this.job) { const t0 = performance.now(); do { if (this.job.next().done) { this.job = null; break; } } while (performance.now() - t0 < 1.0); }
    else if (d > 16) { this.last.set(ax, az); this.job = this.maskJob(ax, az); }
  };
}
// ---------------------------------------------------------------- autá zo šablóny (karoséria a kolesá sa zdieľajú)
{
  const _dw = detailedWheel, wcache = new Map();
  detailedWheel = function (r, w, hubMat) { const k = r + '|' + w + '|' + hubMat.uuid; let v = wcache.get(k); if (!v) { v = _dw(r, w, hubMat); v.geo.userData.shared = true; wcache.set(k, v); } return v; };
  const templates=new Map(), plates=new Map();
  const build=Car.prototype.buildSedan;
  Car.prototype.buildSedan=function(g,A){
    const estate=this.paintIdx%3===0, index=this.paintIdx%20;
    if(!templates.has(estate)){
      build.call(this,g,A);
      const parts=[];
      for(const m of g.children){
        m.geometry.userData.shared=true;
        const role=m.material===this.paint?'paint':m.material.map?'plate':'shared';
        if(role==='plate') plates.set(index,m.material);
        if(role==='shared') m.material.userData.own=false;
        parts.push({geo:m.geometry,mat:m.material,role,cast:m.castShadow,receive:m.receiveShadow});
      }
      templates.set(estate,{parts,name:this.name});
      return;
    }
    const tpl=templates.get(estate), pc=CAR_PAINTS[index];
    this.name=tpl.name;
    this.paint=new THREE.MeshStandardMaterial({color:pc[0],metalness:pc[1],roughness:.21,envMap:cityReflection(),envMapIntensity:1.55});
    this.paint.userData.own=true;
    if(!plates.has(index)) plates.set(index,orionPlate(index));
    for(const part of tpl.parts){
      const mat=part.role==='paint'?this.paint:part.role==='plate'?plates.get(index):part.mat;
      const mesh=new THREE.Mesh(part.geo,mat);
      mesh.castShadow=part.cast; mesh.receiveShadow=part.receive;
      g.add(mesh);
    }
    this.gun = null;
    this.addWheels(MAT.metal);
  };
}
// ---------------------------------------------------------------- postavy: pripravené modely sa recyklujú (žiadne stavanie pri chôdzi mestom)
{
  const pool = [], _bcm = buildCivilianModel;
  buildCivilianModel = function () { return pool.length ? pool.pop() : _bcm(); };
  Game.prototype.prebuildCivilians = function (n) { for (let i = pool.length; i < n; i++) pool.push(_bcm()); };
  const _rfw = Character.prototype.removeFromWorld;
  Character.prototype.removeFromWorld = function () {
    if (this.civ && !this.dead && pool.length < 60 && this.model && this.model.root) {
      game.physics.removeBody(this.body); game.scene.remove(this.model.root);
      const i = game.characters.indexOf(this); if (i >= 0) game.characters.splice(i, 1);
      this.model.root.visible = true; pool.push(this.model); this._recycled = true; return;
    }
    return _rfw.call(this);
  };
}
// najviac jeden nový chodec / auto za snímku (rozloženie práce)
for (const M of [CivilianManager, TrafficManager, ParkedManager]) {
  const _s = M.prototype.spawn;
  M.prototype.spawn = function () { if (game._spawnT === game.time) return; game._spawnT = game.time; return _s.call(this); };
}
// ---------------------------------------------------------------- predpríprava pri načítaní: všetky shadery, geometria a textúry naraz
Game.prototype.prewarm = function () {
  const R = this.renderer, scene = this.scene, saved = [], fc = [];
  const extra = new THREE.Group(); scene.add(extra);
  try {
    // materiály, ktoré vznikajú až počas hry (škrabance, praskliny, padajúce stromy, brány)
    const T = crashTex(), pl = new THREE.PlaneGeometry(1, 1);
    for (const m of [T.scratchMat, T.crackMat]) { const x = new THREE.Mesh(pl, m); x.position.copy(this.camera.position); extra.add(x); }
    const V = this.plots && this.plots.veg;
    if (V) { const fb = V.fallBark || (V.fallBark = new THREE.MeshLambertMaterial({ map: VEGT.bark, vertexColors: true })); const fl = V.fallLeaf || (V.fallLeaf = new THREE.MeshLambertMaterial({ map: VEGT.foliage, vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide })); for (const m of [fb, fl]) { const x = new THREE.Mesh(pl, m); x.castShadow = true; extra.add(x); } }
    let gate = null; if (this.plots && this.plots.gates) { gate = this.plots.gates.find((g) => !g.live && !g.broken); if (gate) this.plots.loadGate(gate); }
    scene.traverse((o) => { if (!o.visible) { saved.push(o); o.visible = true; } if ((o.isMesh || o.isPoints || o.isLine) && o.frustumCulled) { fc.push(o); o.frustumCulled = false; } });
    // tieň mesiaca dočasne cez celé mesto → pripravia sa aj tieňové shadery všetkých druhov objektov
    const sun = this.world.sun, sc = sun && sun.castShadow ? sun.shadow.camera : null, ext = sc ? [sc.left, sc.right, sc.top, sc.bottom, sc.far] : null;
    if (sc) { sc.left = sc.bottom = -7000; sc.right = sc.top = 7000; sc.far = Math.max(sc.far, 9000); sc.updateProjectionMatrix(); }
    const rt = new THREE.WebGLRenderTarget(64, 64);
    R.setRenderTarget(rt); R.render(scene, this.camera); R.setRenderTarget(null); rt.dispose();
    if (sc) { [sc.left, sc.right, sc.top, sc.bottom, sc.far] = ext; sc.updateProjectionMatrix(); }
    if (gate) this.plots.unloadGate(gate);
  } catch (e) { console.warn('prewarm', e); }
  for (const o of saved) o.visible = false; for (const o of fc) o.frustumCulled = true;
  scene.remove(extra);
  scene.traverse((o) => { if (o.isLight && o.shadow) o.shadow.needsUpdate = true; });
};
// ---------------------------------------------------------------- dynamické rozlíšenie: drží ~60 FPS (pri poklese zníži rozlíšenie, pri rezerve zvýši)
Game.prototype.applyResolution = function () {
  const pr = Math.min(window.devicePixelRatio || 1, 1.5) * this.settings.res * (this.drs || 1);
  this.renderer.setPixelRatio(clamp(pr, 0.4, 2));
};
{
  const _loop = Game.prototype.loop;
  Game.prototype.loop = function (now) {
    const D = this._drs || (this._drs = { last: now, ema: 16.7, t: 0, bad: 0, good: 0, cool: 0, ceil: 1 });
    const dt = Math.min(100, now - D.last); D.last = now;
    if (this.started && !this.paused && !this.testMode && this.settings.autoQ !== false && document.visibilityState !== 'hidden') {
      D.ema = D.ema * 0.92 + dt * 0.08; D.t += dt; D.cool -= dt;
      if (D.t > 500) {
        D.t = 0;
        const drs = this.drs || 1;
        if (D.ema > 18.4) { D.bad++; D.good = 0; } else if (D.ema < 17.2) { D.good++; D.bad = 0; } else { D.bad = 0; D.good = 0; }
        if (D.cool <= 0 && D.bad >= 3 && drs > 0.62) { if (D.upAt && performance.now() - D.upAt < 6000) D.ceil = Math.max(0.6, drs - 0.1); this.drs = Math.max(0.6, +(drs - 0.1).toFixed(2)); this.applyResolution(); this.onResize(); D.bad = 0; D.cool = 3000; }
        else if (D.cool <= 0 && D.good >= 24 && drs < D.ceil - 0.01) { this.drs = Math.min(D.ceil, +(drs + 0.1).toFixed(2)); this.applyResolution(); this.onResize(); D.good = 0; D.cool = 3000; D.upAt = performance.now(); }
      }
    }
    return _loop.call(this, now);
  };
}
// ---------------------------------------------------------------- základňa: vlajky sa animujú len nablízku (inak každú snímku prepočet + nahrávanie do GPU)
{
  const _bu = Base.prototype.update;
  Base.prototype.update = function (dt, t) {
    const fl = this.flags; if (!fl || !fl.length) return _bu.call(this, dt, t);
    const cam = game.camera.position, keep = [];
    for (const f of fl) { const p = f.mesh.getWorldPosition(_v1); if ((p.x - cam.x) ** 2 + (p.z - cam.z) ** 2 < 350 * 350) keep.push(f); }
    this.flags = keep;
    try { return _bu.call(this, dt, t); } finally { this.flags = fl; }
  };
}
// ---------------------------------------------------------------- dekorácie krajiny mimo mesta: kúsky vnútri hranice sa preskočia celé
World.prototype._chunkInside = function (ix, iz) {
  const c = this._ciCache || (this._ciCache = new Map()), k = ix * 100003 + iz; let v = c.get(k);
  if (v === undefined) { const C = this.chunkSize, f = (x, z) => this._isBaseArea(x, z); v = f(ix * C, iz * C) && f((ix + 1) * C, iz * C) && f(ix * C, (iz + 1) * C) && f((ix + 1) * C, (iz + 1) * C) && f((ix + 0.5) * C, (iz + 0.5) * C); c.set(k, v); }
  return v;
};
// posun počiatku súradníc: mriežka fyziky sa neprestavuje
{
  const _so = Game.prototype.shiftOrigin;
  Game.prototype.shiftOrigin = function (dx, dz) { const bp = this.physics.broadphase; if (bp && bp.onShift) bp.onShift(dx, dz, () => _so.call(this, dx, dz)); else _so.call(this, dx, dz); };
}

// Za 87 m prepneme na spoločnú siluetu s dvoma materiálmi.
// Hysterézia bráni prepínaniu detailov pri jazde okolo hranice.
const orionFarShapes = new Map();
function setOrionDetail(car,near){
  if(!near && !car.farModel){
    const tour=car.paintIdx%3===0;
    if(!orionFarShapes.has(tour)){
      const steel=new THREE.BoxGeometry(1.81,.764,4.59).translate(0,-.106,0);
      const dark=[sideProfile([[-1,.27],[-.2,.77],[tour?1.77:1,.77],[tour?2.16:1.9,.27]],1.52)];
      for(const x of [-.86,.86])for(const z of [-1.32,1.32])dark.push(cylX(.36,.25,8).translate(x,-.35,z).toNonIndexed());
      const shape=mergeGeometries([steel.toNonIndexed(),mergeGeometries(dark)],true);
      shape.userData.shared=true;orionFarShapes.set(tour,shape);
    }
    car.farModel=new THREE.Mesh(orionFarShapes.get(tour),[car.paint,MAT.glassDark]);
    car.farModel.userData.origMat=car.farModel.material;
    car.root.add(car.farModel);
  }
  if(car.farModel)car.farModel.visible=!near;
  car.chassisGroup.visible=near;
  for(const w of car.wheelMeshes)w.visible=near;
}
