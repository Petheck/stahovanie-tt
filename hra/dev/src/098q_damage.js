// Zásahy zbraní, vodiči a kolízie so stromami.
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
  if (CITY_AI) {
    const updateCar = Car.prototype.update;
    Car.prototype.update = function(dt, alpha) {
      updateCar.call(this, dt, alpha);
      if (this.deadDriver) deadDriverTick(this, dt);
    };
  }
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
// ---------------------------------------------------------------- stromy: kolízie okolo hráča
{
  VegTrees.prototype.initPhysics = function () {
    this.nearby = new NearbyBodies(); this.bodies = []; this.loIdx = new Map(); this.pT = 0;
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
    this.nearby.clear();
    const it=this.items, cand=this.nearby.rows;
    const g0x = Math.floor((ax - 60) / this.G), g1x = Math.floor((ax + 60) / this.G), g0z = Math.floor((az - 60) / this.G), g1z = Math.floor((az + 60) / this.G);
    for (let gx = g0x; gx <= g1x; gx++) for (let gz = g0z; gz <= g1z; gz++) { const a = this.grid.get((gx + 1000) * 10000 + gz + 1000); if (!a) continue; for (const i of a) { const d = (it[i] - ax) ** 2 + (it[i + 1] - az) ** 2; if (d < 3600) this.nearby.add(d,i); } }
    cand.sort(NearbyBodies.compare);
    this.bodies.forEach((b, k) => {
      const c = cand[k];
      if (b.userData.treeIdx === (c ? c[1] : -1)) return;
      if (!c) { b.position.set(0, -500, 0); b.userData.treeIdx = -1; }
      else { const i = c[1], sc = it[i + 3]; b.position.set(game.world.localX(it[i]), 2 + TERR.hObj(it[i], it[i + 1]), game.world.localZ(it[i + 1])); b.userData.treeIdx = i; void sc; }
      b.aabbNeedsUpdate = true;
    });
  };
  const updateTrees = VegTrees.prototype.update;
  VegTrees.prototype.update = function () {
    updateTrees.call(this);
    this.physTick();
  };
}
