// =====================================================================
//  POŠKODENIE: autá (dym → požiar → výbuch, preliačiny), vodič zasiahnutý strelou, úlomky z fasád,
//  lámanie stromov pri náraze, hľadanosť za mestské zločiny
// =====================================================================
{
  const _dmg = Vehicle.prototype.damage;
  Vehicle.prototype.damage = function (amount, source, team) {
    const byPlayer = source === game.player || team === 'player';
    // guľky z ručných zbraní auto nezničia hneď: najprv dymí, potom horí a až potom vybuchne
    if (this.type === 'car' && byPlayer && amount <= 40) amount *= 0.32;
    // zásah do kabíny: vodič môže zomrieť – auto zastaví alebo naopak „zasekne plyn“
    if (this.type === 'car' && byPlayer && amount > 0 && this.traffic && !this.traffic.dead && Math.random() < 0.18) killCarDriver(this);
    return _dmg.call(this, amount, source, team);
  };
  const _exp = Vehicle.prototype.explode;
  Vehicle.prototype.explode = function () {
    if (this.type !== 'car') return _exp.call(this);
    // realistickejší (menší) výbuch auta + dlho horiaci vrak
    const ge = game.explode, ee = game.effects.explosion;
    game.explode = (p, o) => ge.call(game, p, Object.assign({}, o, { radius: 7, damage: 90, impulse: 9000, size: 0.85 }));
    let n = 0; game.effects.explosion = function (p, s, g) { if (n++ < 1) ee.call(this, p, s * 0.7, g); };
    try { _exp.call(this); } finally { game.explode = ge; game.effects.explosion = ee; }
    this.wreckFire = 25;
  };
  const _vu = Vehicle.prototype.commonUpdate;
  Vehicle.prototype.commonUpdate = function (dt) {
    _vu.call(this, dt);
    if (this.wreckFire > 0) { this.wreckFire -= dt; const p = this.body.position; game.effects.burn(_v1.set(p.x, p.y + 0.6, p.z), this.wreckFire > 10 ? 1.4 : 0.5, dt); }
  };
  // preliačiny pri náraze – deformácia karosérie v mieste kontaktu
  const _oc = Vehicle.prototype._onCollide;
  Vehicle.prototype._onCollide = function (e) {
    const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
    if (this.type === 'car' && v > 4 && !this.destroyed) {
      const c = e.contact, r = c.bi === this.body ? c.ri : c.rj;
      const q = this.body.quaternion, inv = new CANNON.Quaternion(-q.x, -q.y, -q.z, q.w), loc = inv.vmult(r);
      this.dentQ = this.dentQ || []; if (this.dentQ.length < 4) this.dentQ.push([loc.x, loc.y, loc.z, v]);
      // strom: pri rýchlosti nad ~35 km/h sa zlomí
      const other = e.body; if (other && other.userData && other.userData.kind === 'tree' && v > 9.5 && game.plots && game.plots.veg) game.plots.veg.breakTree(other.userData.treeIdx, this.body.velocity);
    }
    return _oc.call(this, e);
  };
  const _cu = Car.prototype.update;
  Car.prototype.update = function (dt, alpha) {
    _cu.call(this, dt, alpha);
    if (this.dentQ && this.dentQ.length) { const d = this.dentQ.shift(); carDent(this, d[0], d[1], d[2], d[3]); }
    if (this.deadDriver) deadDriverTick(this, dt);
  };
}
function carDent(car, lx, ly, lz, v) {
  const depth = Math.min(0.22, (v - 4) * 0.02), R = 0.55 + Math.min(0.5, v * 0.03);
  if (depth <= 0.005) return;
  const P = new THREE.Vector3(lx, ly, lz), lp = new THREE.Vector3(), dir = new THREE.Vector3();
  car.root.children.forEach((m) => {
    if (!m.isMesh || !m.geometry || car.wheelMeshes && car.wheelMeshes.includes(m) || (car.lightRig && m === car.lightRig.rig)) return;
    const g = m.geometry, pos = g.attributes.position; if (!pos) return;
    const inv = new THREE.Matrix4().copy(m.matrix).invert(); lp.copy(P).applyMatrix4(inv);
    let changed = false;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), d = Math.hypot(x - lp.x, y - lp.y, z - lp.z);
      if (d > R) continue;
      dir.set(-lp.x, 0, -lp.z); if (dir.lengthSq() < 1e-4) dir.set(0, -1, 0); dir.normalize();
      const k = depth * (1 - d / R) * (1 - d / R) * (0.75 + 0.5 * Math.sin(i * 12.9898));
      pos.setXYZ(i, x + dir.x * k, y + dir.y * k - k * 0.2, z + dir.z * k); changed = true;
    }
    if (changed) { pos.needsUpdate = true; g.computeVertexNormals(); }
  });
}
// zasiahnutý vodič: 50 % auto zastaví, 50 % „zasekne plyn“ a narazí
function killCarDriver(car) {
  const ai = car.traffic; if (!ai || ai.dead) return;
  ai.dead = true; car.traffic = null; car.deadDriver = { mode: Math.random() < 0.5 ? 'stop' : 'floor', steer: (Math.random() - 0.5) * 0.5, t: 0 };
  car.driver = car.deadDriver; // mŕtvy vodič drží ovládanie
  game.hud.message('Vodič je zasiahnutý', 1.4);
  if (game.wanted) game.wanted.addHeat(15, 1);
}
function deadDriverTick(car, dt) {
  const D = car.deadDriver, c = car.ctrl; D.t += dt;
  if (car.destroyed || game.player.inVehicle === car) { car.deadDriver = null; return; }
  if (D.mode === 'stop') { c.throttle = 0; c.steer = 0; c.handbrake = D.t > 0.8; }
  else { c.throttle = 1; c.steer = D.steer + Math.sin(D.t * 0.7) * 0.15; c.handbrake = false; }
}
// úlomky omietky pri zásahu steny
{
  const _imp = Effects.prototype.impact;
  Effects.prototype.impact = function (pos, normal, kind = 'dirt') {
    _imp.call(this, pos, normal, kind);
    if (kind === 'concrete') { const n = 2 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) this.addDebris(pos, 0.015 + Math.random() * 0.02); }
  };
}
// hľadanosť: zničenie civilného auta = 1 hviezda; vojenský vrtuľník už od 3 hviezd
{
  const _ovd = WantedSystem.prototype.onVehicleDestroyed;
  WantedSystem.prototype.onVehicleDestroyed = function (v) {
    _ovd.call(this, v);
    if (v.lastHitBy === game.player && !v.ai && !v.respawnable) this.addHeat(25, 1);
  };
  const _req = WantedSystem.prototype.required;
  WantedSystem.prototype.required = function (type) {
    const s = this.stars;
    if (type === 'attack') return s >= 3 ? 1 : 0;
    if (type === 'tank') return s >= 4 ? 1 : 0;
    return _req.call(this, type);
  };
}
// ---------------------------------------------------------------- stromy: kolízie okolo hráča + lámanie
{
  VegTrees.prototype.initPhysics = function () {
    this.broken = new Set(); this.bodies = []; this.loIdx = new Map(); this.pT = 0;
    for (const im of this.tiles) if (im.userData.idx) im.userData.idx.forEach((i, c) => this.loIdx.set(i, [im, c]));
    for (let k = 0; k < 48; k++) {
      const b = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, collisionFilterGroup: CG.STATIC, collisionFilterMask: MASK_ALL });
      b.addShape(new CANNON.Cylinder(0.3, 0.38, 4, 8)); b.position.set(0, -500, 0); b.userData = { kind: 'tree', treeIdx: -1 };
      game.physics.addBody(b); this.bodies.push(b);
    }
  };
  VegTrees.prototype.physTick = function () {
    if (!this.bodies) this.initPhysics();
    const p = game.player, src = p.inVehicle ? p.inVehicle.body.position : p.body.position;
    const ax = game.world.absX(src.x), az = game.world.absZ(src.z);
    if (this.pLast && Math.hypot(ax - this.pLast[0], az - this.pLast[1]) < 8) return;
    this.pLast = [ax, az];
    const it = this.items, cand = [];
    const g0x = Math.floor((ax - 60) / this.G), g1x = Math.floor((ax + 60) / this.G), g0z = Math.floor((az - 60) / this.G), g1z = Math.floor((az + 60) / this.G);
    for (let gx = g0x; gx <= g1x; gx++) for (let gz = g0z; gz <= g1z; gz++) { const a = this.grid.get((gx + 1000) * 10000 + gz + 1000); if (!a) continue; for (const i of a) { if (this.broken.has(i)) continue; const d = (it[i] - ax) ** 2 + (it[i + 1] - az) ** 2; if (d < 3600) cand.push([d, i]); } }
    cand.sort((a, b) => a[0] - b[0]);
    this.bodies.forEach((b, k) => {
      const c = cand[k];
      if (b.userData.treeIdx === (c ? c[1] : -1)) return;
      if (!c) { b.position.set(0, -500, 0); b.userData.treeIdx = -1; }
      else { const i = c[1], sc = it[i + 3]; b.position.set(game.world.localX(it[i]), 2 + TERR.hObj(it[i], it[i + 1]), game.world.localZ(it[i + 1])); b.userData.treeIdx = i; void sc; }
      b.aabbNeedsUpdate = true;
    });
  };
  VegTrees.prototype.breakTree = function (i, vel) {
    if (i < 0 || this.broken.has(i)) return;
    this.broken.add(i);
    const it = this.items, sp = it[i + 2], sc = it[i + 3];
    // skryť strom (impostor aj detailný)
    const lo = this.loIdx.get(i); if (lo) { lo[0].setMatrixAt(lo[1], new THREE.Matrix4().makeScale(0, 0, 0)); lo[0].instanceMatrix.needsUpdate = true; }
    this.last.set(1e9, 1e9);
    for (const b of this.bodies) if (b.userData.treeIdx === i) { b.position.set(0, -500, 0); b.userData.treeIdx = -1; b.aabbNeedsUpdate = true; }
    // padajúci strom (rovnaký model) – zvalí sa v smere nárazu
    const geo = this.geos[sp] && this.geos[sp][(i >> 2) % this.geos[sp].length]; if (!geo) return;
    const grp = new THREE.Group(); grp.add(new THREE.Mesh(geo.bark, this.fallBark || (this.fallBark = new THREE.MeshLambertMaterial({ map: VEGT.bark, vertexColors: true }))));
    grp.add(new THREE.Mesh(geo.leaves, this.fallLeaf || (this.fallLeaf = new THREE.MeshLambertMaterial({ map: VEGT.foliage, vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide }))));
    grp.traverse((o) => { o.castShadow = true; });
    grp.position.set(it[i], 0.3 + TERR.hObj(it[i], it[i + 1]), it[i + 1]); grp.scale.setScalar(sc); this.group.add(grp);
    const dir = new THREE.Vector3(vel.x, 0, vel.z); if (dir.lengthSq() < 0.01) dir.set(1, 0, 0); dir.normalize();
    const axis = new THREE.Vector3(dir.z, 0, -dir.x);
    (this.falling = this.falling || []).push({ grp, axis, t: 0 });
    game.audio.impact(new THREE.Vector3(game.world.localX(it[i]), 1, game.world.localZ(it[i + 1])), false);
    if (game.effects) for (let k = 0; k < 6; k++) game.effects.addDebris(new THREE.Vector3(game.world.localX(it[i]), 1, game.world.localZ(it[i + 1])), 0.06);
  };
  VegTrees.prototype.fallTick = function (dt) {
    if (!this.falling) return;
    for (let k = this.falling.length - 1; k >= 0; k--) {
      const f = this.falling[k]; f.t += dt;
      const a = Math.min(Math.PI / 2 - 0.08, 0.5 * 2.2 * f.t * f.t);
      f.grp.quaternion.setFromAxisAngle(f.axis, a);
      if (f.t > 60) { this.group.remove(f.grp); this.falling.splice(k, 1); }
    }
  };
  // hi pool: zlomené stromy vynechať
  const _upd = VegTrees.prototype.update;
  VegTrees.prototype.update = function () {
    if (this.broken && this.broken.size) { const it = this.items; if (!this._brokenSkip) { this._brokenSkip = true; } for (const i of this.broken) if (it[i + 3] > 0) { this._sc = this._sc || new Map(); this._sc.set(i, it[i + 3]); it[i + 3] = 0; } }
    _upd.call(this);
    this.physTick(); this.fallTick(1 / 60);
  };
}
