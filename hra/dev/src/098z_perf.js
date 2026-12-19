// =====================================================================
//  VÝKON VYKRESĽOVANIA: kontaktné tiene a orezávanie,
//  vzdialené vozidlá a statické objekty za hmlou sa nekreslia
// =====================================================================
Game.prototype.initPerf = function () {
  if (this._perf) return; const P = this._perf = { n: 0, cullT: 0 };
  P.batches=batchStreetTiles(this);
  const heavy = P.heavy = [], seen = new Set();
  const add = (arr) => { for (const o of arr || []) if (o && o.isObject3D && !seen.has(o)) { seen.add(o); heavy.push(o); } };
  const C = this.city, PL = this.plots;
  if (C) { add(C.tiles); add(C.treeTiles); add(C.lampTiles); add(C.roadTiles); }
  if (this.infra) add(this.infra.tiles);
  if (PL) { for (const k of Object.keys(PL)) { const v = PL[k]; if (Array.isArray(v) && v.length && v[0] && v[0].isObject3D) add(v); } if (PL.veg) add(PL.veg.tiles); }
  if (this.terrain) add(this.terrain.tiles);
  // statické objekty mimo spravovaných zoznamov (letisko, mosty…) – skryť za hmlou
  for(const {batch} of P.batches)heavy.push(batch);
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
  // Po presune hráča medzi mestom a letiskom obnov viditeľnosť už v prvej snímke.
  const cam = this.camera.position, gx = this.base.group.position.x, gz = this.base.group.position.z;
  const x = cam.x - gx, z = cam.z - gz;
  if (--P.cullT > 0 && P.vehicle === this.player.inVehicle &&
      Math.abs(x-P.lastX)<40 && Math.abs(z-P.lastZ)<40) return;
  P.lastX=x; P.lastZ=z;
  P.vehicle = this.player.inVehicle;
  P.cullT = 6;
  const fogFar = this.scene.fog ? this.scene.fog.far : 6000, air = cam.y > 60;
  // statické objekty za hmlou
  for (const f of P.far) {
    const dx = f.c.x + gx - cam.x, dz = f.c.z + gz - cam.z, far = Math.sqrt(dx * dx + dz * dz) - f.r > fogFar + 100;
    if (far && f.o.visible) { f.o.visible = false; f.hid = true; } else if (!far && f.hid) { f.o.visible = true; f.hid = false; }
  }
  // vozidlá: ďaleko sa nekreslia (na zemi ~700 m, zo vzduchu po hmlu)
  const lim = air ? fogFar : Math.min(fogFar, 750), lim2 = lim * lim, pv = this.player.inVehicle;
  for (const v of this.vehicles) {
    if (!v.root) continue;
    if (v === pv) { if (v._fcHid) { v.root.visible = true; v._fcHid = false; } continue; } // vozidlo hráča skryté ešte z diaľky (teleport, respawn)
    const p = v.body.position, d2 = (p.x - cam.x) ** 2 + (p.z - cam.z) ** 2, far = d2 > lim2;
    if (v.paint && !far){
      // Projekčná veľkosť auta v pixeloch, hysterézia pri hranici LOD.
      const scale=this.camera.projectionMatrix.elements[5]*this.renderer.domElement.height/1450;
      const detailed=v.spec ? BALANCED.vehicle*clamp(scale*v.spec.length/4.5,.85,1.8) : 72;
      const limit=(v.farModel?.visible?detailed:detailed+8);
      // Pri malom priemere kolesa vynechaj drážky a skrutky. Rozdielne
      // prahy zabránia prepínaniu detailov pri parkovaní na hranici.
      const tyreLimit=v.spec?scale*v.spec.radius*(v.compactRims?32:38):0;
      setOrionDetail(v,v.destroyed || d2<limit*limit,d2>tyreLimit*tyreLimit);
    }
    if (far && v.root.visible) { v.root.visible = false; v._fcHid = true; } else if (!far && v._fcHid) { v.root.visible = true; v._fcHid = false; }
  }
};
{
  const _r = Game.prototype.render, hid = [];
  // InstancedMesh s počtom 0 (prázdne dlaždice, nepoužité skupiny) by aj tak stál prípravu kreslenia → dočasne skryť
  const scanInst = (P, root, deep) => { const f = (o) => { if (o.isInstancedMesh && !P.instSet.has(o)) { P.instSet.add(o); P.inst.push(o); } }; if (deep) root.traverse(f); else for (const o of root.children) f(o); };
  Game.prototype.render = function () {
    // Výber inštancií sa musí dokončiť pred skrytím prázdnych dávok.
    this.perfCull();
    this.plots.veg.cullDetail(this.camera);
    this.shadowTick();
    const P = this._perf;
    if (P) {
      if (!P.inst) { P.inst = []; P.instSet = new Set(); scanInst(P, this.scene, true); P.instT = 0; }
      else if (++P.instT > 600) {
        P.instT = 0;
        // Pri zväčšení dávok stromov sa staré meshe odpoja a uvoľnia.
        P.inst = P.inst.filter(m => {
          if (m.parent) return true;
          P.instSet.delete(m);
          return false;
        });
        scanInst(P, this.scene, false);
        if (this.base) scanInst(P, this.base.group, false);
      }
      hid.length = 0;
      // Frustum v súradniciach mapy. Ponechaj rezervu pre DEM vo vertex shaderi.
      const frustum=P.frustum ||= new THREE.Frustum(), pv=P.pv ||= new THREE.Matrix4();
      const clip=P.clip ||= new THREE.Matrix4(), box=P.box ||= new THREE.Box3();
      this.camera.updateMatrixWorld();
      pv.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse);
      this.base.group.updateWorldMatrix(true,false);
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(pv,this.base.group.matrixWorld));
      const reject=m=>{
        if(!m.visible || (!m.userData.batched && m.parent!==this.base.group) || !m.geometry.boundingBox)return;
        box.copy(m.geometry.boundingBox).expandByScalar(2);
        if(!m.userData.rk){box.min.y-=80; box.max.y+=600;}
        if(!frustum.intersectsBox(box)){ m.visible=false; hid.push(m); }
      };
      for(const m of this.city.roadTiles)reject(m);
      for(const m of this.city.tiles)reject(m);
      for(const {batch,tiles} of P.batches){
        let any=false;
        for(let i=0;i<tiles.length;i++){
          const show=tiles[i].visible;
          const part=tiles[i].userData.batched;
          if(part.visible!==show){
            for(let j=part.start;j<part.end;j++)batch.setVisibleAt(j,show);
            part.visible=show;
          }
          any ||= show;
        }
        batch.visible=any;
      }
      if(this.square?.visible){
        this.square.updateWorldMatrix(false,false);
        frustum.setFromProjectionMatrix(clip.multiplyMatrices(pv,this.square.matrixWorld));
        cullSquareShrubs(this.square,frustum);
      }
      for (let i = 0; i < P.inst.length; i++) { const m = P.inst[i]; if (m.count === 0 && m.visible) { m.visible = false; hid.push(m); } }
    }
    try {
      return _r.call(this);
    } finally { for (let i = 0; i < hid.length; i++) hid[i].visible = true; }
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
      const half = L.apron || rc.w / 2 + (L.baySides ? 4.12 : (L.flags & 1) && L.cls <= 6 ? 2.65 : 0.1), p = L.pts;
      c.lineWidth = half * 2 * k; c.beginPath(); c.moveTo(X(p[0]), Z(p[1])); for (let q = 2; q < p.length; q += 2) c.lineTo(X(p[q]), Z(p[q + 1])); c.stroke();
      if (++n % 80 === 0) yield;
    }
    yield;
    for(const w of city.centre.fronts.get(CENTRE.mall).values()){
      if(![0,33,34].includes(w.k))continue;
      const [x,,z]=frontPoint(w,0,0,2.6),[u,,v]=frontPoint(w,w.len,0,2.6);
      c.lineWidth=5.3*k;c.beginPath();c.moveTo(X(x),Z(z));c.lineTo(X(u),Z(v));c.stroke();
    }
    const arcade=city.centre?.arcade;
    if(arcade){
      const [x,,z]=frontPoint(arcade,0,0,2),[u,,v]=frontPoint(arcade,arcade.len,0,2);
      c.lineWidth=4.2*k;c.beginPath();c.moveTo(X(x),Z(z));c.lineTo(X(u),Z(v));c.stroke();
    }
    const cinema=city.centre?.cinema;
    if(cinema){
      const [x,,z]=frontPoint(cinema,13.18,0,0),[u,,v]=frontPoint(cinema,13.18,0,11.76);
      c.lineWidth=8.5*k;c.lineCap='butt';c.beginPath();c.moveTo(X(x),Z(z));c.lineTo(X(u),Z(v));c.stroke();
      c.lineCap='round';
    }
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
    // Maska sa aj pri plynulej jazde kreslí priamo do ctx2. Dokresli
    // vydláždené plochy tu, aby ich ďalší krok neprepísal starým plátnom.
    c.fillStyle='#000';
    const R=city.gapFill;
    if(R)for(let i=0;i<R.length;i+=4){
      if(R[i+2]<x0||R[i]>x0+S||R[i+3]<z0||R[i+1]>z0+S)continue;
      c.fillRect(X(R[i]),Z(R[i+1]),(R[i+2]-R[i])*k,(R[i+3]-R[i+1])*k);
    }
    const zones=game.station?.noGrass;
    if(zones)for(const poly of zones){
      c.beginPath();
      for(const [x,z] of poly)c.lineTo(X(x),Z(z));
      c.closePath();c.fill();
    }
    this.maskAirport(c,X,Z,k);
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
    if (this.job) {
      const t0=performance.now(), budget=clamp(game.detailDeadline-t0,.25,1);
      do { if (this.job.next().done) { this.job=null; break; } } while (performance.now()-t0<budget);
    }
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
    this.paint=new THREE.MeshStandardMaterial({color:pc[0],metalness:Math.min(.62,pc[1]),roughness:.31,envMap:cityReflection(),envMapIntensity:1.17});
    this.paint.userData.own=true;
    if(!plates.has(index)) plates.set(index,orionPlate(index));
    for(const part of tpl.parts){
      const mat=part.role==='paint'?this.paint:part.role==='plate'?plates.get(index):part.mat;
      const mesh=new THREE.Mesh(part.geo,mat);
      mesh.castShadow=part.cast; mesh.receiveShadow=part.receive;
      g.add(mesh);
    }
    this.gun = null;
    this.addWheels();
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
function setOrionDetail(car,near,compact=false){
  if(car.spec && near && !!car.compactRims!==compact){
    const rims=compact?car.spec.compactRims:car.spec.rims;
    for(let i=0;i<4;i++)car.wheelMeshes[i].children[0].geometry=rims[i];
    car.compactRims=compact;
  }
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

// Statické nepriehľadné dlaždice bez lokálnej transformácie. Pôvodný
// výber podľa vzdialenosti ostáva na dlaždici, GPU dostane jednu dávku
// na sektor a materiál. Bez WEBGL_multi_draw ostanú samostatné meshe.
function batchStreetTiles(game){
  const batches=[];
  if(!game.renderer.extensions.has('WEBGL_multi_draw'))return batches;
  const group=game.base.group, groups=new Map();
  for(const tile of [...game.city.roadTiles,...game.plots.tiles]){
    const g=tile.geometry,mat=tile.material;
    if(tile.parent!==group||tile.isInstancedMesh||g.index||mat.transparent||g.groups.length||
       !g.attributes.position.array||!g.boundingSphere||tile.position.lengthSq()||
       tile.rotation.x||tile.rotation.y||tile.rotation.z)continue;
    const c=g.boundingSphere.center;
    const key=[mat.id,tile.layers.mask,tile.renderOrder,tile.castShadow,tile.receiveShadow,
      Math.floor(c.x/2048),Math.floor(c.z/2048),...Object.keys(g.attributes)].join('/');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(tile);
  }
  for(const tiles of groups.values()){
    if(tiles.length<3)continue;
    const first=tiles[0], size=tiles.reduce((sum,t)=>sum+t.geometry.attributes.position.count,0);
    // Zachovaj pôvodné vzdialenosti aj hranice sektorov. Jemnejšie
    // delenie slúži iba frustumu Three.js vo vnútri jednej dávky.
    const parts=[];
    for(const tile of tiles){
      const geo=tile.geometry;
      if(!geo.boundingBox)geo.computeBoundingBox();
      const start=parts.length;
      if(geo.attributes.position.count>1800 && geo.boundingSphere.radius>100){
        for(const sub of splitGeoTiles(geo,128))parts.push(sub);
      }else parts.push(geo);
      tile.userData.batched={start,end:parts.length,visible:true};
    }
    const batch=new THREE.BatchedMesh(parts.length,size,0,first.material);
    batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;
    batch.layers.mask=first.layers.mask;batch.renderOrder=first.renderOrder;
    batch.sortObjects=false;
    for(const geo of parts)batch.addGeometry(geo);
    for(const tile of tiles){
      group.remove(tile);
      for(const attr of Object.values(tile.geometry.attributes))attr.array=null;
    }
    batch.computeBoundingSphere();
    freeAfterUpload(batch.geometry);
    group.add(batch);
    batches.push({batch,tiles});
  }
  return batches;
}
