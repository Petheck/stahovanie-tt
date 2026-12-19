// =====================================================================
//  VÝKON FYZIKY: mriežková broadphase (páry aj dopyty lúčov len v okolí), kolízna matica bez N²,
//  uspávanie áut bez vodiča (nevolajú sa lúče kolies), telesá „zaparkované“ pod mapou sa neriešia
// =====================================================================
// kolízna matica cannon-es (ArrayCollisionMatrix) má N²/2 položiek: pri ~1600 telesách nuluje
// 1,3 milióna čísel každý krok a pri každom pridaní telesa ju alokuje nanovo → množina dvojíc
class FastCollisionMatrix {
  constructor() { this.s = new Set(); }
  get(bi, bj) { let i = bi.id, j = bj.id; if (j > i) { const t = j; j = i; i = t; } return this.s.has(i * 4194304 + j); }
  set(bi, bj, v) { let i = bi.id, j = bj.id; if (j > i) { const t = j; j = i; i = t; } const k = i * 4194304 + j; if (v) this.s.add(k); else this.s.delete(k); }
  reset() { this.s.clear(); }
  setNumObjects() {}
}
const HB_DIRTY = [];
// príznak „AABB treba prepočítať“ na statickom telese = presun telesa → zaradiť do mriežky nanovo
Object.defineProperty(CANNON.Body.prototype, 'aabbNeedsUpdate', {
  configurable: true,
  get() { return this._anu; },
  set(v) { this._anu = v; if (v) { const h = this._hb; if (h && h.s && !h.d) { h.d = true; HB_DIRTY.push(this); } } },
});
class HashBroadphase extends CANNON.Broadphase {
  constructor(world) {
    super();
    this.useBoundingBoxes = true;
    this.iC = 1 / 8; // bunka 8 m (os x/z)
    this.cells = new Map(); this.big = []; this.dyn = []; this.all = []; this.pend = []; this.q = 0;
    this.ox = 0; this.oz = 0; // posun počiatku (bunky sú v absolútnych súradniciach → posun ich nemení)
    this._add = (e) => this.add(e.body); this._rem = (e) => this.rem(e.body);
    if (world) this.setWorld(world);
  }
  setWorld(world) {
    if (this.world) { this.world.removeEventListener('addBody', this._add); this.world.removeEventListener('removeBody', this._rem); }
    this.world = world; for (const b of world.bodies) this.add(b);
    world.addEventListener('addBody', this._add); world.addEventListener('removeBody', this._rem);
  }
  add(b) {
    if (b._hb) return;
    b._hb = { s: false, d: false, keys: [], big: false, q: 0, i: this.all.length };
    this.all.push(b); this.pend.push(b);
  }
  rem(b) {
    const h = b._hb; if (!h) return;
    this.unlink(b);
    const a = this.all, last = a[a.length - 1]; a[h.i] = last; last._hb.i = h.i; a.pop();
    let k = this.dyn.indexOf(b); if (k >= 0) this.dyn.splice(k, 1);
    k = this.pend.indexOf(b); if (k >= 0) this.pend.splice(k, 1);
    b._hb = null;
  }
  unlink(b) {
    const h = b._hb;
    for (const key of h.keys) { const c = this.cells.get(key); if (!c) continue; const i = c.indexOf(b); if (i >= 0) { c[i] = c[c.length - 1]; c.pop(); } if (!c.length) this.cells.delete(key); }
    h.keys.length = 0;
    if (h.big) { const i = this.big.indexOf(b); if (i >= 0) this.big.splice(i, 1); h.big = false; }
  }
  link(b) {
    const h = b._hb, a = b.aabb, lo = a.lowerBound, up = a.upperBound;
    this.unlink(b);
    if (up.y < -60) return; // zaparkované pod mapou (zásobníky telies) – nerieši sa
    const C = this.iC;
    if (!(up.x - lo.x < 96 && up.z - lo.z < 96)) { h.big = true; this.big.push(b); return; } // rovina, veľké telesá
    const ox = this.ox, oz = this.oz, x0 = Math.floor((lo.x - ox) * C), x1 = Math.floor((up.x - ox) * C), z0 = Math.floor((lo.z - oz) * C), z1 = Math.floor((up.z - oz) * C);
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
      const key = (ix + 262144) * 524288 + (iz + 262144); let c = this.cells.get(key); if (!c) this.cells.set(key, c = []); c.push(b); h.keys.push(key);
    }
  }
  flushDirty() {
    while (HB_DIRTY.length) { const b = HB_DIRTY.pop(), h = b._hb; if (!h) continue; h.d = false; if (!h.s) continue; b.updateAABB(); this.link(b); }
  }
  sync() {
    this.flushDirty();
    const all = this.all, dyn = this.dyn; dyn.length = 0; this.pend.length = 0;
    for (let i = 0; i < all.length; i++) {
      const b = all[i], h = b._hb;
      if (b.type === CANNON.Body.STATIC) {
        if (!h.s) { h.s = true; b.updateAABB(); this.link(b); }
      } else {
        if (h.s) { this.unlink(b); h.s = false; }
        if (b._anu) b.updateAABB();
        dyn.push(b);
      }
    }
    dyn.sort((a, b) => a.aabb.lowerBound.x - b.aabb.lowerBound.x);
  }
  collisionPairs(world, p1, p2) {
    this.sync();
    const dyn = this.dyn, C = this.iC, SLEEP = CANNON.Body.SLEEPING, cells = this.cells, big = this.big;
    for (let n = 0; n < dyn.length; n++) {
      const d = dyn[n]; if (d.sleepState === SLEEP) continue; // spiace teleso so statickým sa nerieši
      const a = d.aabb, lo = a.lowerBound, up = a.upperBound, q = ++this.q, ox = this.ox, oz = this.oz;
      const x0 = Math.floor((lo.x - ox) * C), x1 = Math.floor((up.x - ox) * C), z0 = Math.floor((lo.z - oz) * C), z1 = Math.floor((up.z - oz) * C);
      if ((x1 - x0 + 1) * (z1 - z0 + 1) > 900) { for (const s of this.all) if (s._hb.s && (s._hb.keys.length || s._hb.big) && s._hb.q !== q) { s._hb.q = q; this.test(d, s, p1, p2); } continue; }
      for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
        const c = cells.get((ix + 262144) * 524288 + (iz + 262144)); if (!c) continue;
        for (let k = 0; k < c.length; k++) { const s = c[k], h = s._hb; if (h.q === q) continue; h.q = q; this.test(d, s, p1, p2); }
      }
      for (let k = 0; k < big.length; k++) this.test(d, big[k], p1, p2);
    }
    // dynamické navzájom: zametanie po osi x
    for (let i = 0; i < dyn.length; i++) {
      const bi = dyn[i], ux = bi.aabb.upperBound.x;
      for (let j = i + 1; j < dyn.length; j++) { const bj = dyn[j]; if (bj.aabb.lowerBound.x > ux) break; this.test(bi, bj, p1, p2); }
    }
  }
  test(a, b, p1, p2) {
    if ((a.collisionFilterGroup & b.collisionFilterMask) === 0 || (b.collisionFilterGroup & a.collisionFilterMask) === 0) return;
    const SL = CANNON.Body.SLEEPING, ST = CANNON.Body.STATIC;
    if (((a.type & ST) !== 0 || a.sleepState === SL) && ((b.type & ST) !== 0 || b.sleepState === SL)) return;
    const A = a.aabb, B = b.aabb;
    if (A.lowerBound.x > B.upperBound.x || A.upperBound.x < B.lowerBound.x || A.lowerBound.z > B.upperBound.z || A.upperBound.z < B.lowerBound.z || A.lowerBound.y > B.upperBound.y || A.upperBound.y < B.lowerBound.y) return;
    p1.push(a); p2.push(b);
  }
  // posun počiatku: telesá sa posunú o (dx, dz) → obaly statických telies sa len posunú, bunky ostávajú
  onShift(dx, dz, run) {
    this.flushDirty(); run();
    this.ox += dx; this.oz += dz;
    while (HB_DIRTY.length) { const b = HB_DIRTY.pop(), h = b._hb; if (!h) continue; h.d = false; if (!h.s) continue; const a = b.aabb; a.lowerBound.x += dx; a.upperBound.x += dx; a.lowerBound.z += dz; a.upperBound.z += dz; b._anu = false; }
  }
  aabbQuery(world, aabb, result) {
    if (result === undefined) result = [];
    this.flushDirty();
    const C = this.iC, lo = aabb.lowerBound, up = aabb.upperBound, q = ++this.q, ox = this.ox, oz = this.oz;
    // test prekrytia bez uzáveru (closure) – volá sa pre každý lúč a každý dotaz
    const ov = this._ov || (this._ov = (b) => { const B = b.aabb, lo = this._qlo, up = this._qup; return !(lo.x > B.upperBound.x || up.x < B.lowerBound.x || lo.z > B.upperBound.z || up.z < B.lowerBound.z || lo.y > B.upperBound.y || up.y < B.lowerBound.y); });
    this._qlo = lo; this._qup = up;
    const x0 = Math.floor((lo.x - ox) * C), x1 = Math.floor((up.x - ox) * C), z0 = Math.floor((lo.z - oz) * C), z1 = Math.floor((up.z - oz) * C);
    if (!isFinite(x0 + x1 + z0 + z1) || (x1 - x0 + 1) * (z1 - z0 + 1) > 900) {
      for (const b of this.all) { if (b._anu) b.updateAABB(); if (ov(b)) result.push(b); }
      return result;
    }
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
      const c = this.cells.get((ix + 262144) * 524288 + (iz + 262144)); if (!c) continue;
      for (let k = 0; k < c.length; k++) { const s = c[k], h = s._hb; if (h.q === q) continue; h.q = q; if (ov(s)) result.push(s); }
    }
    for (const b of this.big) if (ov(b)) result.push(b);
    for (const b of this.dyn) { if (b._anu) b.updateAABB(); if (ov(b)) result.push(b); }
    for (const b of this.pend) { if (b._hb.q === q) continue; b._hb.q = q; if (b._anu) b.updateAABB(); if (ov(b)) result.push(b); }
    return result;
  }
}
// autá bez vodiča: po ustálení zaspia a kým spia, nepočítajú sa lúče kolies ani pruženie
// (náraz, výbuch, strela alebo nastúpenie ich zobudí)
{
  const RV = CANNON.RaycastVehicle.prototype, _uv = RV.updateVehicle;
  RV.updateVehicle = function (dt) {
    const b = this.chassisBody;
    if (b.sleepState === CANNON.Body.SLEEPING) return;
    _uv.call(this, dt);
    const ent = b.userData && b.userData.entity;
    if (!ent || ent.driver || ent.carriedBy || ent.isBus) { this._idle = 0; return; }
    const v2 = b.velocity.lengthSquared() + b.angularVelocity.lengthSquared() * 4;
    let ground = true; for (const w of this.wheelInfos) if (!w.isInContact) { ground = false; break; }
    if (v2 < 0.03 && ground) { this._idle = (this._idle || 0) + dt; if (this._idle > 0.8) { b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0); b.sleep(); this._idle = 0; } } else this._idle = 0;
  };
}
// ---------------------------------------------------------------- vykresľovanie
// geometria celého mesta v jednom objekte sa kreslí celá aj mimo záberu → rozdelenie trojuholníkov
// do dlaždíc podľa ťažiska (každá dlaždica sa orezáva a skrýva podľa vzdialenosti zvlášť)
function splitGeoTiles(geo, T = 512) {
  if (geo.index) geo = geo.toNonIndexed();
  const P = geo.attributes.position.array, nTri = P.length / 9, keys = new Map();
  for (let t = 0; t < nTri; t++) {
    const o = t * 9, cx = (P[o] + P[o + 3] + P[o + 6]) / 3, cz = (P[o + 2] + P[o + 5] + P[o + 8]) / 3;
    const k = Math.floor(cx / T) * 100003 + Math.floor(cz / T); let a = keys.get(k); if (!a) keys.set(k, a = []); a.push(t);
  }
  const out = [];
  for (const [, tris] of keys) {
    const g = new THREE.BufferGeometry();
    for (const name in geo.attributes) {
      const A = geo.attributes[name], is = A.itemSize, src = A.array, per = 3 * is, dst = new src.constructor(tris.length * per);
      let w = 0; for (const t of tris) { const o = t * per; for (let k = 0; k < per; k++) dst[w++] = src[o + k]; }
      g.setAttribute(name, new THREE.BufferAttribute(dst, is, A.normalized));
    }
    g.computeBoundingBox(); g.computeBoundingSphere(); out.push(g);
  }
  return out;
}
// neviditeľné objekty (~90 % z 18 000) sa nemusia každú snímku prepočítavať (matica sa dopočíta, keď sa zobrazia)
{
  const O = THREE.Object3D.prototype;
  O.updateMatrixWorld = function (force) {
    if (this.visible === false && this.parent !== null) { if (force) this.matrixWorldNeedsUpdate = true; return; }
    if (this.matrixAutoUpdate) this.updateMatrix();
    if (this.matrixWorldNeedsUpdate || force) {
      if (this.parent === null) this.matrixWorld.copy(this.matrix); else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
      this.matrixWorldNeedsUpdate = false; force = true;
    }
    const ch = this.children;
    for (let i = 0, l = ch.length; i < l; i++) { const c = ch[i]; if (c.matrixWorldAutoUpdate === true || force === true) c.updateMatrixWorld(force); }
  };
}

// GSSolver v cannon-es používa world.bodies na inicializáciu a zápis
// rýchlostí. Iba telesá v rovniciach môžu dostať impulz. Poradie rovníc,
// tolerancia, počet iterácií aj pevný krok ostávajú rovnaké.
class ContactSolver extends CANNON.GSSolver {
  constructor() {
    super();
    this.view = {bodies:[]};
    this.stamp = Symbol('solverStep');
    this.stepId = 0;
  }
  solve(dt) {
    const list=this.view.bodies, tick=++this.stepId, key=this.stamp;
    list.length=0;
    for (let i=0; i<this.equations.length; i++) {
      const eq=this.equations[i], {bi,bj}=eq;
      // Cannon 0.20 nastaví pri tvorbe kontaktu medze trenia v N (μ·m·g),
      // GSSolver ich použije na impulz. Pri škrtnutí podvozka o zem by
      // jediný bod ubrzdil až 5,4 m/s za krok a preklopil auto cez hranu.
      if (eq instanceof CANNON.FrictionEquation &&
          ((bi.material?.name==='ground' && bj.userData?.entity?.type==='car') ||
           (bj.material?.name==='ground' && bi.userData?.entity?.type==='car'))) {
        eq.minForce *= dt;
        eq.maxForce *= dt;
      }
      if (bi[key]!==tick) { bi[key]=tick; list.push(bi); }
      if (bj[key]!==tick) { bj[key]=tick; list.push(bj); }
    }
    return super.solve(dt,this.view);
  }
}

// Opakovane použiteľné záznamy pre najbližšie kolízne telesá.
class NearbyBodies {
  constructor() { this.pool=[]; this.rows=[]; this.want=new Set(); }
  clear() { this.rows.length=0; }
  add(d,i) {
    const n=this.rows.length;
    const row=this.pool[n] ||= [0,0];
    row[0]=d; row[1]=i;
    this.rows.push(row);
  }
  select(limit) {
    this.rows.sort(NearbyBodies.compare);
    this.want.clear();
    for(let i=0;i<Math.min(limit,this.rows.length);i++) this.want.add(this.rows[i][1]);
    return this.want;
  }
  static compare(a,b) { return a[0]-b[0]; }
}

// Cannon 0.20: iba integrácia, gravitácia, tlmenie, čistenie síl a spánok
// potrebujú zoznam pohyblivých telies. Mriežka, kontakty aj verejný svet
// naďalej vidia všetky telesá. Nezamieňame world.bodies ani počas udalostí.
function installMovingStep(world) {
  const view=Object.create(world), moving=view.bodies=[];
  const step=world.internalStep;
  for(const key of ['dt','stepnumber','hasActiveBodies']){
    Object.defineProperty(view,key,{get:()=>world[key],set:v=>{world[key]=v;}});
  }
  for(const method of ['collisionMatrixTick','emitContactEvents','dispatchEvent'])
    view[method]=world[method].bind(world);
  world.internalStep=function(dt){
    const bodies=this.bodies;
    let n=0;
    for(let i=0;i<bodies.length;i++){
      const body=bodies[i];
      if(body.type!==CANNON.Body.STATIC)moving[n++]=body;
    }
    moving.length=n;
    step.call(view,dt);
  };
}

// Zásobníky statických boxov, poradie vrcholov podľa cannon-es 0.20.
// Pri zmene rozmerov zostanú osi, normály aj jednotkové hrany rovnaké.
function refitStaticBox(box) {
  const {x,y,z}=box.halfExtents, hull=box.convexPolyhedronRepresentation;
  const v=hull.vertices;
  v[0].set(-x,-y,-z); v[1].set(x,-y,-z); v[2].set(x,y,-z); v[3].set(-x,y,-z);
  v[4].set(-x,-y,z); v[5].set(x,-y,z); v[6].set(x,y,z); v[7].set(-x,y,z);
  hull.material=box.material;
  hull.worldVerticesNeedsUpdate=hull.worldFaceNormalsNeedsUpdate=true;
  box.updateBoundingSphereRadius();
  hull.boundingSphereRadius=box.boundingSphereRadius;
}

// Rovnaké poradie rotácií ako RaycastVehicle v cannon-es 0.20.
// Medzivýsledky sú lokálne pre vlákno, medzi výpočtami nie sú callbacky.
const wheelUp=new CANNON.Vec3(),wheelAxis=new CANNON.Vec3();
const wheelSteer=new CANNON.Quaternion(),wheelSpin=new CANNON.Quaternion();
function wheelTransform(index){
  const wheel=this.wheelInfos[index];
  this.updateWheelTransformWorld(wheel);
  wheel.directionLocal.scale(-1,wheelUp);
  wheelAxis.copy(wheel.axleLocal);
  wheelAxis.normalize();
  wheelSteer.setFromAxisAngle(wheelUp,wheel.steering);
  wheelSpin.setFromAxisAngle(wheelAxis,wheel.rotation);
  const {position,quaternion}=wheel.worldTransform;
  this.chassisBody.quaternion.mult(wheelSteer,quaternion);
  quaternion.mult(wheelSpin,quaternion);
  quaternion.normalize();
  wheel.directionWorld.scale(wheel.suspensionLength,position);
  position.vadd(wheel.chassisConnectionPointWorld,position);
}
const leverArm=new CANNON.Vec3();
function velocityAtPoint(point,out){
  point.vsub(this.position,leverArm);
  this.angularVelocity.cross(leverArm,out);
  this.velocity.vadd(out,out);
  return out;
}
