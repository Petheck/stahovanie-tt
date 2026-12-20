
// =====================================================================
//  VOZIDLÁ – spoločný základ
// =====================================================================
const VEH_NAMES = { car: 'RYS 4×4', tank: 'MEDVEĎ TK-50', jet: 'SOKOL F-27', heli: 'BYVOL CH-2', attack: 'OSA AH-8' };

function makeCtrl() {
  return { throttle: 0, steer: 0, brake: false, handbrake: false, fire: false, fire2: false, aimPoint: new THREE.Vector3(), hasAim: false,
    pitch: 0, roll: 0, bank: 0, yaw: 0, thrUp: false, thrDown: false, collective: null, freelook: false };
}

// Doplnkové spomalenie v ťažisku [m/s²] pri plnom kontakte.
const CAR_BRAKE_ASSIST = 11.9, BUS_BRAKE_ASSIST = 6.5 * .8;
const ROAD_GRIP_GAIN = 1.5; // zachovaj pôvodný rozsah pri ručnej brzde
// priľnavosť pneumatík áut (všetky kolesá) – +35 % pre ostrejšie zatáčanie
const CAR_GRIP = 1.35;
const AIR_WEAPONS=['Guľomet','Riadené strely','Neriadené strely'];
const TANK_WEAPONS=['Guľomet','Kanón'];

class Vehicle {
  selectWeapon(steps){
    const n=this.weapons.length;
    this.weaponIndex=((this.weaponIndex+steps)%n+n)%n;
    if(this.resetLock)this.resetLock();
    this.weaponShownAt=game.time; // názov zbrane sa na 1 s ukáže pri zameriavači
    game.audio.click();
  }
  get weaponLabel(){return this.weapons[this.weaponIndex];}
  get reloadLeft(){return this.weaponIndex===0?0:Math.max(0,this.type==='tank'?this.reload:this.missileCooldown);}

  constructor(type, ax, az, rot, respawnable) {
    this.type = type; this.name = VEH_NAMES[type];
    this.isVehicle = true;
    this.spawn = { ax, az, rot };
    this.respawnable = respawnable;
    this.destroyed = false; this.wreckTime = 0; this.burnTimer = 0;
    this.driver = null; this.ai = null;
    this.ctrl = makeCtrl();
    this.weapons=type==='tank'?TANK_WEAPONS:null;
    this.weaponIndex=0;
    this.prevPos = new THREE.Vector3(); this.prevQuat = new THREE.Quaternion();
    this.renderPos = new THREE.Vector3(); this.renderQuat = new THREE.Quaternion();
    this.root = new THREE.Group();
    game.scene.add(this.root);
    this.engineVoice = null;
    this.lastHitBy = null;
    this.camMode = 'chase';
    this.flipTimer = 0;
    this.collideCooldown = 0;
    this.impactSpeed = 0;
    this.impactSource = null;
  }
  get team() { return this.driver === game.player ? 'player' : this.ai ? 'enemy' : 'neutral'; }
  // po vytvorení tela (podtrieda) – spoločné nastavenie
  initBody(body) {
    this.body = body;
    body.userData = { kind: 'vehicle', entity: this };
    body.position.set(game.world.localX(this.spawn.ax), body.position.y, game.world.localZ(this.spawn.az));
    body.quaternion.setFromEuler(0, this.spawn.rot, 0);
    body.allowSleep = true; body.sleepSpeedLimit = 0.15; body.sleepTimeLimit = 2;
    this.spawnY = body.position.y;
    game.physics.addBody(body);
    this.syncPrev();
    body.addEventListener('collide', (e) => this._onCollide(e));
    // pôvodné materiály kvôli vraku
    this.root.traverse((o) => { if (o.isMesh) o.userData.origMat = o.material; });
  }
  // volá sa počas kroku fyziky – odozvu na náraz spracujeme po kroku
  _onCollide(e) {
    if (this.destroyed) return;
    const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
    if (this.type === 'car') {
      if (v > 1 && e.contact.ni && Math.abs(e.contact.ni.y) < .75) {
        // Stabilizácia nárazníka nesmie zastaviť prevrátenie po tvrdom bočnom náraze.
        this.body.vectorToLocalFrame(e.contact.ni, _c1);
        if (v < 20 || Math.abs(_c1.z) >= Math.abs(_c1.x)) this.vehicle.settleTime = .35;
      }
      if (game.crash?.hit(e.body?.userData?.ci, this, v)) return;
    }
    if (this.collideCooldown > 0) return;
    if (v > this.crashThreshold) {
      this.collideCooldown = 0.25;
      if (v > this.impactSpeed) {
        this.impactSpeed = v;
        if (this.type !== 'car') this.impactSource = e.body?.userData?.entity;
      }
    }
  }
  getAimPos(out) { return out.set(this.body.position.x, this.body.position.y + (this.aimOffsetY || 0.5), this.body.position.z); }
  get speed() { return this.body.velocity.length(); }
  forward(out = new THREE.Vector3()) { return out.set(0, 0, -1).applyQuaternion(this.renderQuat); }
  bodyQuat(out = new THREE.Quaternion()) { const q = this.body.quaternion; return out.set(q.x, q.y, q.z, q.w); }
  syncPrev() { const p = this.body.position, q = this.body.quaternion; this.prevPos.set(p.x, p.y, p.z); this.prevQuat.set(q.x, q.y, q.z, q.w); }
  interpolate(alpha) {
    const p = this.body.position, q = this.body.quaternion;
    this.renderPos.set(lerp(this.prevPos.x, p.x, alpha), lerp(this.prevPos.y, p.y, alpha), lerp(this.prevPos.z, p.z, alpha));
    _q2.set(q.x, q.y, q.z, q.w);
    this.renderQuat.copy(this.prevQuat).slerp(_q2, alpha);
    this.root.position.copy(this.renderPos);
    this.root.quaternion.copy(this.renderQuat);
  }
  damage(amount, source, team) {
    if (this.destroyed || amount <= 0) return;
    if (this.driver === game.player && game.god) return;
    if (team && team !== 'neutral' && team === this.team) return;
    this.health -= amount;
    this.body.wakeUp();
    if (source === game.player || team === 'player') this.lastHitBy = game.player;
    if (this.ai && this.ai.onDamaged) this.ai.onDamaged(source, team);
    if (team === 'player' && this.respawnable && !this.ai && this.driver !== game.player) game.wanted.onBaseVehicleAttacked(this);
    if (this.health <= 0) { this.health = 0; this.explode(); }
    else if (this.health < this.maxHealth * 0.15 && this.burnTimer <= 0) this.burnTimer = 5 + Math.random() * 2;
  }
  explode() {
    if (this.destroyed) return;
    wreckRound(this);
    this.destroyed = true; this.wreckTime = game.time;
    const p = this.body.position;
    _v1.set(p.x, p.y + 0.5, p.z);
    game.explode(_v1, { radius: 11, damage: 120, impulse: 18000, team: 'neutral', owner: this, size: this.explodeSize || 1.6, ignore: this });
    for (let i = 0; i < 3; i++) game.effects.explosion(_v2.set(p.x + rand(-2, 2), p.y + rand(0, 2), p.z + rand(-2, 2)), 0.8, false);
    // vrak – čierny materiál
    this.root.traverse((o) => {
      if (!o.isMesh) return;
      if (o.material.transparent) o.visible = false; else o.material = MAT.wreck;
    });
    this.body.applyImpulse(_c1.set(rand(-0.15, 0.15), 0.9, rand(-0.15, 0.15)).scale(this.body.mass * 7, _c1), _c2.set(rand(-1, 1), 0, rand(-1, 1)));
    this.body.angularDamping = 0.3; this.body.linearDamping = 0.05;
    if (this.onDestroyed) this.onDestroyed();
    if (this.engineVoice) { game.audio.stopEngine(this.engineVoice); this.engineVoice = null; }
    const drv = this.driver;
    if (drv === game.player) { game.exitVehicle(true); game.player.die(this.lastHitBy); }
    if (this.ai) { this.ai.onVehicleDestroyed(); }
    game.wanted.onVehicleDestroyed(this);
  }
  respawn() {
    if (this.carriedBy) this.carriedBy.release();
    if (game.wanted) game.wanted.thefts.delete(this);
    this.destroyed = false; this.health = this.maxHealth; this.burnTimer = 0; this.lastHitBy = null;
    this.root.traverse((o) => { if (o.isMesh) { o.material = o.userData.origMat || o.material; o.visible = true; } });
    const b = this.body;
    b.position.set(game.world.localX(this.spawn.ax), this.spawnY, game.world.localZ(this.spawn.az));
    b.quaternion.setFromEuler(0, this.spawn.rot, 0);
    b.velocity.setZero(); b.angularVelocity.setZero();
    b.angularDamping = this.defaultAngDamp ?? 0.01; b.linearDamping = this.defaultLinDamp ?? 0.01;
    b.wakeUp();
    this.syncPrev();
    if (this.onRespawn) this.onRespawn();
  }
  remove() {
    if (this.carriedBy) this.carriedBy.release();
    game.physics.removeBody(this.body);
    game.scene.remove(this.root);
    disposeObject(this.root);
    if (this.engineVoice) { game.audio.stopEngine(this.engineVoice); this.engineVoice = null; }
    if (this.removeExtra) this.removeExtra();
    const i = game.vehicles.indexOf(this); if (i >= 0) game.vehicles.splice(i, 1);
  }
  commonUpdate(dt) {
    this.collideCooldown -= dt;
    if (this.impactSpeed) {
      const v = this.impactSpeed, src = this.impactSource;
      this.impactSpeed = 0;
      this.impactSource = null;
      if (!this.destroyed) {
        if (this.type !== 'car') this.damage(Math.pow(v - this.crashThreshold, 1.5) * this.crashFactor, src, 'neutral');
        game.audio.crash(this.renderPos, v / this.crashThreshold);
        if (this.type !== 'car' && v > this.crashThreshold * 2) game.effects.shakeAt(this.renderPos, 0.3);
      }
    }
    const p = this.renderPos;
    if (this.destroyed) {
      const age = game.time - this.wreckTime;
      if (age < 25) game.effects.burn(_v1.set(p.x, p.y + 1, p.z), age < 10 ? 2 : 0.8, dt);
      if (age > 60) { if (this.respawnable) this.respawn(); else this.remove(); }
      return;
    }
    const hp = this.health / this.maxHealth;
    if (hp < 0.35) game.effects.burn(_v1.set(p.x, p.y + (this.smokeY || 1), p.z), hp < 0.15 ? 2 : 0.6, dt);
    if (this.burnTimer > 0) {
      this.burnTimer -= dt;
      if (this.burnTimer <= 0) this.explode();
    }
  }
  updateEngineSound(rpm, load, extra = 0) {
    const pos = this.renderPos;
    const near = pos.distanceTo(game.camera.position) < (this.type === 'jet' ? 3000 : 1100);
    const running = !this.destroyed && (this.driver || this.engineRunning);
    if (near && running && game.audio.ctx) {
      if (!this.engineVoice) this.engineVoice = game.audio.createEngine(this.soundKind);
      game.audio.updateEngine(this.engineVoice, pos, rpm, load, extra, this.driver === game.player ? 1 : 0.8);
    } else if (this.engineVoice) { game.audio.stopEngine(this.engineVoice); this.engineVoice = null; }
  }
  // výstup – miesto vedľa vozidla
  exitPosition(out) {
    const q = this.bodyQuat(_q1);
    for (const off of this.exitOffsets) {
      _v1.copy(off).applyQuaternion(q).add(tv(this.body.position, _v2));
      _v1.y = Math.max(_v1.y, 1.0);
      if (this.body.position.y < 8) _v1.y = Math.max(1.0, Math.min(_v1.y, this.body.position.y + 1));
      // kontrola steny
      const hit = physRay(tv(this.body.position, _v3).add(_v4.set(0, 0.5, 0)), _v1, MASK_WORLD | CG.VEHICLE, this.body);
      if (!hit) return out.copy(_v1);
    }
    return out.set(this.body.position.x, this.body.position.y + 3, this.body.position.z);
  }
  // ochrana proti tunelovaniu rýchlych vozidiel cez tenké steny (raycast po smere rýchlosti)
  antiTunnel(dt, extent) {
    const b = this.body, v = b.velocity;
    const sp = v.length();
    if (sp < 22 || this.destroyed) return;
    _v1.set(b.position.x, b.position.y, b.position.z);
    _v2.set(v.x, v.y, v.z).multiplyScalar(1 / sp);
    _v3.copy(_v1).addScaledVector(_v2, sp * dt * 1.3 + extent);
    const hit = physRay(_v1, _v3, CG.STATIC, b);
    if (!hit) return;
    const n = hit.normal;
    const vn = v.x * n.x + v.y * n.y + v.z * n.z;
    if (vn < 0 && hit.dist < sp * dt * 1.3 + extent * 0.6) {
      v.x -= n.x * vn * 1.2; v.y -= n.y * vn * 1.2; v.z -= n.z * vn * 1.2;
      if (-vn > this.crashThreshold) { this.impactSpeed = -vn; this.impactSource = null; }
    }
  }
  isFlipped() {
    const q = this.body.quaternion;
    _c1.set(0, 1, 0); q.vmult(_c1, _c1);
    return _c1.y < 0.35;
  }
  unflip() {
    const q = this.bodyQuat(_q1);
    const f = _v1.set(0, 0, -1).applyQuaternion(q); f.y = 0;
    const yaw = Math.atan2(-f.x, -f.z);
    this.body.quaternion.setFromEuler(0, yaw, 0);
    this.body.position.y += 1.5;
    this.body.velocity.setZero(); this.body.angularVelocity.setZero();
    this.syncPrev();
  }
  shift(dx, dz) {
    this.prevPos.x += dx; this.prevPos.z += dz; this.renderPos.x += dx; this.renderPos.z += dz;
    if (this.onShift) this.onShift(dx, dz);
  }
  // Bod uchytenia sa otáča spolu s karosériou, aj pri výkyvoch pod lanom.
  hookPoint(out,render=false) {
    const q = render ? this.renderQuat : this.body.quaternion;
    return out.set(0,this.hookY || 1,0).applyQuaternion(q).add(render ? this.renderPos : this.body.position);
  }
}

function cylWheel(r, w, mat) {
  const g = new THREE.CylinderGeometry(r, r, w, 14); g.rotateZ(Math.PI / 2);
  const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
}

// =====================================================================
//  DŽÍP „RYS“ – RaycastVehicle, prevodovka, guľomet na streche
// =====================================================================
// Cannon vyrieši kontakty pred preStep a až potom integruje polohu.
// Pri údere do boku alebo nárazníka potlač iba odskok a preklápanie.
// Otáčanie okolo zvislej osi a pohyb v rovine ostávajú na fyzike.
const bumperFrom = new CANNON.Vec3(), bumperTo = new CANNON.Vec3();
const bumperHit = new CANNON.RaycastResult();
const bumperFilter = {collisionFilterMask: CG.STATIC, skipBackfaces: true};
class RoadVehicle extends CANNON.RaycastVehicle {
  castRay(wheel) {
    const depth = super.castRay(wheel), hit = wheel.raycastResult;
    if (!hit.body || hit.hitNormalWorld.y >= .5) return depth;
    // Naklonený lúč môže zasiahnuť zvislý bok obrubníka. Na takej ploche
    // by Cannon použil až 10× silu pružiny a preniesol bočné trenie nahor.
    // Rovnaký stav ako pri lúči bez opory. Kontakt karosérie ostáva aktívny.
    wheel.isInContact = false;
    hit.reset();
    wheel.suspensionLength = wheel.suspensionRestLength;
    wheel.suspensionRelativeVelocity = 0;
    wheel.clippedInvContactDotSuspension = 1;
    wheel.directionWorld.scale(-1, hit.hitNormalWorld);
    return -1;
  }
  // Pri rýchlosti 45 m/s prejde auto za krok 75 cm. Ak už predok prenikol
  // hlbšie než je výška prekážky, Cannon ho môže vytlačiť nahor namiesto späť.
  // Obmedz iba posun kolmo do steny na vzdialenosť po skutočný kontakt.
  sweepBumper(dt, forwardSpeed) {
    if (Math.abs(forwardSpeed) < 8) return;
    const b = this.chassisBody, v = b.velocity, half = b.shapes[0].halfExtents;
    const nose = forwardSpeed > 0 ? -half.z : half.z;
    const y = b.shapeOffsets[0].y - half.y + .12;
    let fraction = 1, nx = 0, nz = 0, obstacle = null;
    for (let i=-1; i<=1; i++) {
      bumperFrom.set(i*(half.x-.03), y, nose);
      b.pointToWorldFrame(bumperFrom, bumperFrom);
      bumperTo.set(bumperFrom.x+v.x*dt, bumperFrom.y+v.y*dt, bumperFrom.z+v.z*dt);
      if (!this.world.raycastClosest(bumperFrom,bumperTo,bumperFilter,bumperHit)) continue;
      const n = bumperHit.hitNormalWorld;
      if (Math.abs(n.y) > .35 || bumperHit.body.userData?.kind === 'kerb') continue;
      const t = bumperHit.distance / (v.length()*dt);
      if (t < fraction) { fraction=t; nx=n.x; nz=n.z; obstacle=bumperHit.body; }
    }
    const closing = -(nx*v.x+nz*v.z);
    const excess = closing*(1-fraction) - .025/dt;
    if (excess <= 0) return;
    if (game.crash?.hit(obstacle.userData?.ci,b.userData.entity,closing)) return;
    const correction = excess / (nx*nx+nz*nz);
    v.x += nx*correction;
    v.z += nz*correction;
    this.settleTime = .35;
  }
  settleTime = 0;
  updateVehicle(dt) {
    super.updateVehicle(dt);
    if (this.settleTime <= 0) return;
    this.settleTime -= dt;
    const b = this.chassisBody, q = b.quaternion, w = b.angularVelocity;
    if (q.x*q.x + q.z*q.z > .1 || b.userData.entity.destroyed || b.userData.entity.carriedBy) return;
    b.velocity.y = Math.min(b.velocity.y, .35);
    w.x = clamp(w.x, -.38, .38);
    w.z = clamp(w.z, -.38, .38);
  }
}

class Car extends Vehicle {
  constructor(ax, az, rot, respawnable = true, variant = 'jeep', paintIdx = 0, model = -1) {
    super('car', ax, az, rot, respawnable);
    this.variant = variant; this.paintIdx = paintIdx;
    const sedan = variant === 'sedan', bus = variant === 'bus';
    if (sedan) this.name = 'ORION GT';
    if (bus) { this.name = 'AUTOBUS MHD'; this.isBus = true; }
    this.maxHealth = bus ? 900 : sedan ? 220 : 320; this.health = this.maxHealth;
    this.crashThreshold = 9; this.crashFactor = 3.5;
    this.soundKind = 'car';
    this.hookY = 1.6; this.aimOffsetY = 0.6; this.smokeY = 0.9;
    this.exitOffsets = [new THREE.Vector3(-2.2, 0, -0.2), new THREE.Vector3(2.2, 0, -0.2), new THREE.Vector3(0, 0, 3.6), new THREE.Vector3(0, 2.5, 0)];
    this.gear = 1; this.rpm = 900; this.steerVal = 0;
    this.gears = [3.4, 2.15, 1.5, 1.12, 0.86];
    this.finalDrive = sedan ? 3.5 : 3.9; this.wheelR = sedan ? 0.36 : 0.46;
    if (sedan) { this.gears = [3.2, 2.1, 1.45, 1.08, 0.82]; this.hookY = 0.9; this.aimOffsetY = 0.2; this.smokeY = 0.5; }
    if (bus) { this.gears = [3.4, 2.0, 1.35, 1.0, 0.75]; this.finalDrive = 12.4; this.wheelR = 0.5; this.hookY = 3.2; this.aimOffsetY = 1.2; this.smokeY = 1.6; this.crashThreshold = 12;
      this.exitOffsets = [new THREE.Vector3(2.3, 0, -4.9), new THREE.Vector3(-2.3, 0, -4.9), new THREE.Vector3(0, 0, 7.4), new THREE.Vector3(0, 3.6, 0)]; }
    this.gripF = 1.6 * CAR_GRIP; this.gripR = 1.5 * CAR_GRIP; this.drifting = false; this.rollBase = 0.25; this.steerK = 10;
    // realistické jazdné vlastnosti: osobné auto ~10 s na 100 km/h, max ~180 km/h; džíp pomalší
    this.torqueK = bus ? 0.52 : sedan ? 0.4 : 0.42; this.cdA = bus ? 4.6 : sedan ? 0.72 : 1.15; this.brakeHold = 0; this.rearGrip = this.gripR;
    this.gunYaw = 0; this.gunPitch = 0; this.gunCooldown = 0;
    const spec = this.spec = sedan ? FLEET[model] : null;
    if (spec) buildFleetCar(this,spec);
    else this.buildModel();
    if(this.motorSpec){
      const pan=new THREE.Mesh(this.motorSpec.floor,motorTrim());
      pan.position.y=-this.motorSpec.base;
      this.chassisGroup.add(pan);
    }
    const body = new CANNON.Body({ mass: spec ? spec.mass : bus ? 11000 : sedan ? 1350 : 1800, material: game.pmat.vehicle, collisionFilterGroup: CG.VEHICLE, collisionFilterMask: MASK_ALL });
    if (bus) {
      body.addShape(new CANNON.Box(new CANNON.Vec3(1.21, 1.3, 4.8)), new CANNON.Vec3(0, 0.75, 0));
      body.position.y = 1.0;
    } else if (spec) {
      const {width,height,length,base} = spec;
      const belt = height*.64;
      body.addShape(new CANNON.Box(new CANNON.Vec3(width*.445,(belt-.13)/2,length/2)), new CANNON.Vec3(0,(belt+.13)/2-base,0));
      body.addShape(new CANNON.Box(new CANNON.Vec3(width*.36,(height-belt)/2,length*.235)), new CANNON.Vec3(0,(height+belt)/2-base,.24));
      body.position.y = base+.12;
    } else if (sedan) {
      body.addShape(new CANNON.Box(new CANNON.Vec3(0.88, 0.4, 2.3)), new CANNON.Vec3(0, -0.12, 0));
      body.addShape(new CANNON.Box(new CANNON.Vec3(0.78, 0.22, 1.0)), new CANNON.Vec3(0, 0.52, 0.3));
      body.position.y = 0.85;
    } else {
      body.addShape(new CANNON.Box(new CANNON.Vec3(0.95, 0.42, 2.15)), new CANNON.Vec3(0, 0.25, 0));
      body.addShape(new CANNON.Box(new CANNON.Vec3(0.85, 0.35, 0.9)), new CANNON.Vec3(0, 0.95, 0.35));
      body.position.y = 1.05;
    }
    body.angularDamping = 0.05; body.linearDamping = 0.01;
    this.defaultAngDamp = 0.05;
    this.initBody(body);
    // Filter tvarov sa týka iba kontaktov karosérie. Lúče kolies
    // naďalej vidia hornú plochu chodníkov aj nástupíšť.
    for (const shape of body.shapes) shape.collisionFilterGroup = CG.VEHICLE;
    const veh = new RoadVehicle({ chassisBody: body, indexRightAxis: 0, indexUpAxis: 1, indexForwardAxis: 2 });
    veh.updateWheelTransform=wheelTransform;
    body.getVelocityAtWorldPoint=velocityAtPoint;
    // Rameno bočnej sily závisí od výšky auta. Rýchlosť už vstupuje
    // do sily pneumatík, ďalšie zväčšenie ramena odľahčovalo vnútorné kolesá.
    const wo = { radius: this.wheelR, directionLocal: new CANNON.Vec3(0, -1, 0), suspensionStiffness: 34, suspensionRestLength: 0.42,
      frictionSlip: 2.6, dampingRelaxation: 2.4, dampingCompression: 4.4, maxSuspensionForce: 200000, rollInfluence: this.rollBase / (CAR_GRIP * (bus ? 1 : ROAD_GRIP_GAIN)), // klopný moment ako pred zvýšením priľnavosti
      axleLocal: new CANNON.Vec3(-1, 0, 0), chassisConnectionPointLocal: new CANNON.Vec3(), maxSuspensionTravel: 0.32,
      customSlidingRotationalSpeed: -30, useCustomSlidingRotationalSpeed: true };
    for (const [x, z, radius] of (spec ? spec.wheels : bus ? [[-1.0, -2.7], [1.0, -2.7], [-1.0, 2.75], [1.0, 2.75]] : [[-0.86, -1.32], [0.86, -1.32], [-0.86, 1.32], [0.86, 1.32]])) {
      if (spec) wo.radius = radius;
      wo.chassisConnectionPointLocal = new CANNON.Vec3(x, 0, z);
      veh.addWheel(Object.assign({}, wo));
    }
    veh.addToWorld(game.physics);
    this.vehicle = veh;
  }
  fixedUpdate(dt) {
    if (this.parked && !this.driver && this.body.sleepState === CANNON.Body.SLEEPING) return;
    const c = this.ctrl, veh = this.vehicle;
    if (this.destroyed) { for (let i = 0; i < 4; i++) { veh.applyEngineForce(0, i); veh.setBrake(30, i); } return; }
    const b = this.body;
    const q = b.quaternion;
    _c1.set(0, 0, -1); q.vmult(_c1, _c1);
    const vf = _c1.dot(b.velocity); // rýchlosť vpred
    const absV = Math.abs(vf);
    // prevodovka (automat) + spiatočka
    let force = 0, brake = 0;
    const thr = this.driver ? c.throttle : 0;
    let braking = false;
    if (thr > 0.05) {
      if (this.gear < 0 && vf < -0.8) braking = true; else { if (this.gear < 0) this.gear = 1; }
    } else if (thr < -0.05) {
      if (vf > 1.0) braking = true; else this.gear = -1;
    }
    this.brakeHold = braking ? Math.min(1, this.brakeHold + dt / (this.isBus ? .25 : .13)) : 0;
    if (braking) brake = (12 + 42 * this.brakeHold) * this.body.mass / 1350 * (this.isBus ? 0.62 : 1);
    const ratio = this.gear < 0 ? 3.0 : this.gears[this.gear - 1];
    const wheelRpm = absV / this.wheelR * 60 / (2 * Math.PI);
    let rpm = Math.max(850, wheelRpm * ratio * this.finalDrive);
    if (this.gear > 0) {
      if (rpm > 5600 && this.gear < 5) this.gear++;
      else if (rpm < 2400 && this.gear > 1) this.gear--;
    }
    rpm = Math.max(850, wheelRpm * (this.gear < 0 ? 3.0 : this.gears[this.gear - 1]) * this.finalDrive);
    const torque = 460 * this.torqueK * (0.7 + 0.5 * Math.sin(Math.PI * clamp(rpm / 6500, 0, 1))) * (rpm > 6300 ? 0.2 : 1);
    if (brake === 0 && Math.abs(thr) > 0.05) {
      const dir = this.gear < 0 ? -1 : 1;
      force = Math.abs(thr) * torque * (this.gear < 0 ? 3.0 : this.gears[this.gear - 1]) * this.finalDrive / this.wheelR * 0.88 * dir;
    }
    this.rpm = smooth(this.rpm, rpm + (Math.abs(thr) > 0.05 && absV < 3 ? 1500 * Math.abs(thr) : 0), 8, dt);
    this.load = Math.abs(thr);
    // aerodynamický odpor a valivý odpor
    const v = b.velocity, sp = v.length();
    if (sp > 0.5) { const k = 0.5 * 1.2 * this.cdA * sp + 0.015 * b.mass * GRAVITY / sp; b.applyForce(_c2.set(-v.x * k, -v.y * k * 0.2, -v.z * k)); }
    // Uhol meriame aj bez ručnej, aby sa dala zachytiť strata smeru po brzdení.
    const road = !!this.driver && !this.isBus;
    const hb = !!(c.handbrake && this.driver);
    let slip = 0;
    if (road && vf > 4) {
      b.vectorToLocalFrame(v, _c2);
      slip = Math.atan2(_c2.x, vf);
    }
    const angle = Math.abs(slip);
    this.driftSlip = slip;
    this.drifting = road && vf > 4 && (hb || (this.drifting && angle > .035));
    const slide = clamp((angle - .04) / .28, 0, 1);
    const counter = !hb && slip * c.steer > .045 && (this.drifting || c.steer*b.angularVelocity.y > 0);
    const normal = .58 / (1 + absV / this.steerK);
    // Pri vyššej rýchlosti obmedz rejd, pri kontre nechaj priestor na zachytenie zadku.
    let limit = normal;
    if (road && !hb) {
      // Do 90 km/h +24 %, od 126 km/h +12 %, mechanický doraz 39°.
      // Pri brzdení nechaj pneumatikám väčšiu rezervu na spomalenie.
      const gain = braking ? 1.08 : 1.24 - .12 * clamp((absV - 25) / 10, 0, 1);
      const speedLimit = (braking ? 32 : 46 + this.steerK) / (absV * absV + 85);
      limit = Math.min(.68, gain * Math.min(normal, speedLimit));
    }
    const maxSteer = counter ? clamp(angle + c.steer*b.angularVelocity.y*.12, .04, .58) : limit;
    const steerRate = counter ? 4 : Math.abs(c.steer) > .01 ? 2.2 : 3.5;
    this.steerVal = approach(this.steerVal, -c.steer * maxSteer, dt * steerRate);
    veh.setSteeringValue(this.steerVal, 0); veh.setSteeringValue(this.steerVal, 1);
    // pohon 4×4 (35/65)
    // cannon: kladná sila tlačí vozidlo v smere -Z pri našej orientácii osí → znamienko
    const spec = this.spec;
    if (spec && braking) brake = spec.mass * spec.stop * dt * (.35 + .65*this.brakeHold) / 4;
    const F = spec && force ? Math.abs(thr)*fleetForce(spec,absV,this.gear<0) : force;
    const fr = spec ? spec.front : this.isBus ? 0 : 0.35;
    veh.applyEngineForce(F * fr / 2, 0); veh.applyEngineForce(F * fr / 2, 1);
    veh.applyEngineForce(F * (1 - fr) / 2, 2); veh.applyEngineForce(F * (1 - fr) / 2, 3);
    // Brzdenie motorom po pustení plynu v oboch smeroch. Cannon očakáva
    // maximálny impulz na koleso a aplikuje ho iba pri kontakte s vozovkou.
    if (this.driver && !this.isBus && !hb && Math.abs(thr) <= .05) {
      const decel = .49 + .015 * Math.min(absV, 35);
      brake = b.mass * Math.min(absV, decel * dt) / 4;
    }
    // Zjednodušené ABS: Cannon hlási podiel dostupného trenia v minulom kroku.
    // Pri sklze uber impulz danému kolesu, aby ostala rezerva na bočné vedenie.
    for (let i = 0; i < 4; i++) {
      const w = veh.wheelInfos[i];
      veh.setBrake(braking && road ? brake * .65 * clamp(w.skidInfo, .15, 1) : brake, i);
    }
    if (!this.driver) for (let i = 0; i < 4; i++) veh.setBrake(18, i);
    if (hb) { veh.setBrake(14, 2); veh.setBrake(14, 3); veh.applyEngineForce(0, 2); veh.applyEngineForce(0, 3); }
    const grip = road && !hb ? ROAD_GRIP_GAIN : 1;
    const frontGrip = this.gripF * grip * (1 - .46*slide);
    veh.wheelInfos[0].frictionSlip = veh.wheelInfos[1].frictionSlip = frontGrip;
    const handGrip = (this.drifting ? .8 + .5*slide : .95) * CAR_GRIP;
    const targetGrip = hb ? handGrip : this.gripR * grip;
    // Po uvoľnení ručnej pridávanie plynu s kontrou urýchli návrat záberu.
    const recovery = 2.5 + (counter ? 4*Math.max(thr, 0) : 0);
    this.rearGrip = approach(this.rearGrip, targetGrip, dt * (hb ? 15 : recovery));
    veh.wheelInfos[2].frictionSlip = veh.wheelInfos[3].frictionSlip = this.rearGrip;
    if (braking && absV > .3 && this.isBus) {
      const p0 = tv(b.position, _v1), onGround = physRay(p0, _v2.set(p0.x, p0.y - 1.6, p0.z), MASK_WORLD, b) ? 1 : 0;
      const a = Math.min(BUS_BRAKE_ASSIST * this.brakeHold * onGround, absV / dt * .5);
      b.vectorToWorldFrame(_c3.set(0, 0, 1), _c3);
      b.applyForce(_c3.scale(b.mass * a * Math.sign(vf), _c3));
    } else if (braking && road && veh.numWheelsOnGround) {
      // Sila v ťažisku proti pohybu, bez klopného momentu a bez brzdenia vo vzduchu.
      const support = veh.numWheelsOnGround / 4;
      const a = Math.min(CAR_BRAKE_ASSIST * this.brakeHold * support, absV / dt * .5);
      const f = -b.mass * a / Math.max(.3, Math.hypot(v.x, v.z));
      b.applyForce(_c3.set(v.x * f, 0, v.z * f));
    }
    // prevrátenie
    if (this.isFlipped() && sp < 4) this.flipTimer += dt; else this.flipTimer = 0;
    veh.sweepBumper(dt, vf);
  }
  update(dt, alpha) {
    // Po uspatí dokonči poslednú polohu. Pri presune počiatku alebo
    // zmene transformácie je nutné obnoviť aj spiaci model.
    const resting = this.parked && !this.driver && this.body.sleepState === CANNON.Body.SLEEPING;
    if (!resting || !this.wheelsResting || !this.renderPos.equals(this.body.position) ||
        this.renderQuat.x!==this.body.quaternion.x || this.renderQuat.y!==this.body.quaternion.y ||
        this.renderQuat.z!==this.body.quaternion.z || this.renderQuat.w!==this.body.quaternion.w || !this.root.position.equals(this.renderPos) ||
        !this.root.quaternion.equals(this.renderQuat)) this.interpolate(alpha);
    if (!resting || !this.wheelsResting) this.updateWheels();
    this.wheelsResting = resting;
    this.commonUpdate(dt);
    if (this.destroyed) return;
    // guľomet – mieri kamerou (civilné auto guľomet nemá)
    const c = this.ctrl;
    if (!this.gun && !this.driver && !this.engineVoice && !this.engineRunning) return;
    if (!this.gun) { this.updateEngineSound(clamp((this.rpm - 800) / 5600, 0, 1), this.load || 0); return; }
    if (this.driver && c.hasAim) {
      const inv = _q1.copy(this.renderQuat).invert();
      const gp = this.gun.getWorldPosition(_v1);
      const d = _v2.subVectors(c.aimPoint, gp).applyQuaternion(inv);
      const ty = Math.atan2(-d.x, -d.z), tp = Math.atan2(d.y, Math.hypot(d.x, d.z));
      this.gunYaw = smoothAngle(this.gunYaw, ty, 14, dt);
      this.gunPitch = smooth(this.gunPitch, clamp(tp, -0.35, 0.75), 14, dt);
    }
    this.gun.rotation.y = this.gunYaw; this.gunPitchG.rotation.x = this.gunPitch;
    this.gunCooldown -= dt;
    if (this.driver && c.fire && this.gunCooldown <= 0) {
      this.gunCooldown = 0.075;
      const mp = this.gunMuzzle.getWorldPosition(new THREE.Vector3());
      const dir = _v3.set(0, 0, -1).applyQuaternion(this.gunMuzzle.getWorldQuaternion(_q2));
      if (c.hasAim && this.driver === game.player) { _v4.subVectors(c.aimPoint, mp); if (_v4.dot(dir) > 0.9 * _v4.length()) dir.copy(_v4.normalize()); }
      applySpread(dir, (this.ai ? this.ai.spread : 0.5) * DEG);
      const vel = dir.multiplyScalar(820).add(tv(this.body.velocity, _v4));
      game.projectiles.spawn('bullet', mp, vel, { damage: 30, team: this.team, owner: this.driver, ownerBody: this.body, tracer: true, thick: 0.07 });
      game.effects.flash(mp, _v4.set(0, 0, -1).applyQuaternion(this.gunMuzzle.getWorldQuaternion(_q2)), 0.8);
      game.audio.shot(mp, 'mg');
      if (this.driver === game.player) { game.cameraRig.kick(0.004); game.wanted.onPlayerShot(mp); }
    }
    this.updateEngineSound(clamp((this.rpm - 800) / 5600, 0, 1), this.load || 0);
  }
  // kolesá: svetová transformácia z RaycastVehicle → lokálna voči podvozku (interpolovaný koreň)
  updateWheels() {
    const veh = this.vehicle;
    const b = this.body;
    const inv = _q1.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w).invert();
    for (let i = 0; i < 4; i++) {
      veh.updateWheelTransform(i);
      const t = veh.wheelInfos[i].worldTransform;
      const w = this.wheelMeshes[i];
      w.position.set(t.position.x - b.position.x, t.position.y - b.position.y, t.position.z - b.position.z).applyQuaternion(inv);
      // Pri prevrátení nechaj koleso v dosahu ramena aj bez kontaktu lúča.
      if(this.spec || this.motorSpec){
        const rest=(this.spec || this.motorSpec).base-veh.wheelInfos[i].radius;
        w.position.y=clamp(w.position.y,-rest-.09,-rest+.085);
      }
      w.quaternion.set(t.quaternion.x, t.quaternion.y, t.quaternion.z, t.quaternion.w).premultiply(inv);
    }
  }
  hudInfo() {
    const kmh = Math.round(Math.abs(this.body.velocity.length()) * 3.6);
    const g = this.gear < 0 ? 'R' : Math.abs(this.ctrl.throttle) < 0.05 && this.speed < 0.5 ? 'N' : this.gear;
    let s = `<div class="vname">${this.name}</div><div style="font-size:30px;font-weight:700">${kmh} <small style="font-size:15px">km/h</small></div>`;
    s += `Prevod: <b>${g}</b> &nbsp; Otáčky: <span class="gauge"><i style="width:${clamp(this.rpm / 6200, 0, 1) * 100}%"></i></span>`;
    if (this.ctrl.handbrake) s += '<br><span class="warn">RUČNÁ BRZDA</span>';
    return s;
  }
  onRespawn() { this.gear = 1; this.flipTimer = 0; }
  removeExtra() { this.vehicle.removeFromWorld(game.physics); }
}

// =====================================================================
//  TANK „MEDVEĎ“ – vlastný pásový model so šmykovým riadením
// =====================================================================
class Tank extends Vehicle {
  constructor(ax, az, rot, respawnable = true) {
    super('tank', ax, az, rot, respawnable);
    this.maxHealth = 1500; this.health = this.maxHealth;
    this.crashThreshold = 12; this.crashFactor = 6;
    this.soundKind = 'tank'; this.explodeSize = 2.2;
    this.hookY = 2.7; this.aimOffsetY = 1.2; this.smokeY = 1.8;
    this.exitOffsets = [new THREE.Vector3(-3.0, 0.5, 0), new THREE.Vector3(3.0, 0.5, 0), new THREE.Vector3(0, 0.5, 5.6), new THREE.Vector3(0, 3.3, 0)];
    this.turretYaw = 0; this.gunPitch = 0;
    this.reload = 0; this.coaxCooldown = 0;
    this.trackL = 0; this.trackR = 0; // cieľové rýchlosti pásov (s rampou)
    this.holdF = 0; this.holdL = 0; // statické držanie na svahu
    this.trackSpeedL = 0; this.trackSpeedR = 0; this.trackOffL = 0; this.trackOffR = 0;
    this.rays = [];
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) this.rays.push({ x: s * 1.45, z: -3.1 + i * 1.24, side: s, comp: 0, contact: false });
    this.buildModel();
    const body = new CANNON.Body({ mass: 50000, material: game.pmat.vehicle, collisionFilterGroup: CG.VEHICLE, collisionFilterMask: MASK_ALL });
    body.addShape(new CANNON.Box(new CANNON.Vec3(1.8, 0.55, 4.0)), new CANNON.Vec3(0, 0.2, 0));
    body.addShape(new CANNON.Box(new CANNON.Vec3(1.3, 0.42, 1.7)), new CANNON.Vec3(0, 1.17, 0.3));
    body.position.y = 0.85;
    body.angularDamping = 0.2; body.linearDamping = 0.02;
    this.defaultAngDamp = 0.2; this.defaultLinDamp = 0.02;
    this.initBody(body);
    this.impact = new THREE.Vector3(); this.hasImpact = false; this.impactTimer = 0;
  }
  updateWheelInstances() {
    const m = _m1, q = _q1, s = _v1, p = _v2;
    this.wheels.forEach((w, i) => {
      q.setFromAxisAngle(_v3.set(1, 0, 0), w.side < 0 ? this.wheelAngL : this.wheelAngR);
      m.compose(p.set(w.x, w.y, w.z), q, s.setScalar(w.r / 0.42));
      this.wheelMesh.setMatrixAt(i, m);
    });
    this.wheelMesh.instanceMatrix.needsUpdate = true;
  }
  fixedUpdate(dt) {
    const b = this.body, c = this.ctrl;
    const q = b.quaternion;
    const mShare = b.mass / 12;
    const powered = this.driver && !this.destroyed && !c.brake;
    const thr = powered ? clamp(c.throttle, -1, 1) : 0;
    const st = powered ? clamp(c.steer, -1, 1) * (thr < 0 ? -1 : 1) : 0;
    // Rozdiel otáčok pásov vznikne hneď, aj pri rozjazde na plný plyn.
    // Tank: rozjazd ~3,4 m/s² (na 30 km/h ~2,5 s), max. ~65 km/h, bez plynu brzdí prevodovka ~5,5 m/s², brzda (R) 7 m/s².
    const mean = (this.trackL + this.trackR) * .5;
    const target = thr * (thr >= 0 ? 18 : 6);
    const rate = !powered ? 7 : !thr ? 5.5 : mean * thr < 0 ? 6 : 3.4;
    const drive = approach(mean, target, dt * rate);
    // Rozdiel pásov obmedzený tak, aby bočné zrýchlenie v oblúku neprekročilo ~4 m/s² (pásy ho udržia bez šmyku).
    const turn = st * Math.min(1.45, 9 / Math.max(0.1, Math.abs(drive))); // na mieste ~57°/s, v jazde ostrejší oblúk (bočné zrýchlenie ~6 m/s²)
    const diff0 = (this.trackL - this.trackR) * .5, diff = approach(diff0, turn, dt * (Math.abs(turn) < Math.abs(diff0) ? 14 : 8));
    this.trackL = drive + diff;
    this.trackR = drive - diff;
    const up = _tkU.set(0, 1, 0); q.vmult(up, up);
    const fwd = _tkFw.set(0, 0, -1); q.vmult(fwd, fwd);
    const right = _tkRt.set(1, 0, 0); q.vmult(right, right);
    let contacts = 0;
    const rest = 0.95;
    // Statické držanie (stojaci tank na svahu): integrál posunu pozdĺž aj naprieč pásov, pri jazde sa vynuluje.
    const vNow = b.velocity, vfB = vNow.dot(fwd), vlB = vNow.dot(right);
    const holding = Math.abs(drive) < 0.05 && Math.abs(diff) < 0.05 && Math.abs(vfB) < 1.2;
    if (holding) { this.holdF = (this.holdF || 0) + vfB * dt; this.holdL = (this.holdL || 0) + vlB * dt; } else { this.holdF = 0; this.holdL = 0; }
    const wp = _tkW, rel = _tkR, pv = _tkV, F = _tkF;
    for (const r of this.rays) {
      const lp = _tkL.set(r.x, 0, r.z);
      q.vmult(lp, wp); wp.vadd(b.position, wp);
      _v1.set(wp.x, wp.y, wp.z);
      _v2.set(wp.x - up.x * rest, wp.y - up.y * rest, wp.z - up.z * rest);
      const hit = physRay(_v1, _v2, MASK_WORLD | CG.VEHICLE | CG.PROP, b);
      r.contact = !!hit;
      if (!hit) { r.comp = 0; continue; }
      contacts++;
      const comp = rest - hit.dist;
      rel.set(wp.x - b.position.x, wp.y - b.position.y, wp.z - b.position.z);
      b.getVelocityAtWorldPoint(wp, pv);
      const vUp = pv.dot(up);
      // pružina + tlmič
      const k = 520000, cdamp = 60000;
      let fs = k * comp - cdamp * vUp;
      if (fs < 0) fs = 0;
      r.comp = comp;
      const N = fs;
      // trakcia pásov
      const vf = pv.dot(fwd);
      const target = r.side < 0 ? this.trackL : this.trackR;
      const brake = this.driver ? 0 : 1;
      let fl = (brake ? -vf : (target - vf)) * mShare * 14 - this.holdF * mShare * 30;
      fl = clamp(fl, -1.0 * N, 1.0 * N);
      // Pás sa do strany nešmýka: tuhé bočné vedenie, trenie ~0,9 (predtým 0,42 → kĺzanie ako na ľade).
      // bočná rýchlosť ťažiska (nie bodu pásu) → brzdí šmyk do strany, ale nebráni otáčaniu, ktoré riadia pásy
      let fa = -vlB * mShare * 24 - this.holdL * mShare * 30;
      fa = clamp(fa, -0.9 * N, 0.9 * N);
      F.set(up.x * fs + fwd.x * fl + right.x * fa, up.y * fs + fwd.y * fl + right.y * fa, up.z * fs + fwd.z * fl + right.z * fa);
      b.applyForce(F, rel);
    }
    this.contacts = contacts;
    // bez zatáčania pásy bežia rovnako a trenie otočenie hneď zastaví (inak po pustení A/D dotáča)
    if (!st && contacts >= 6) { const av = b.angularVelocity, wy = av.dot(up), k = wy * (1 - Math.exp(-dt * 9)); av.x -= up.x * k; av.y -= up.y * k; av.z -= up.z * k; }
    // odpor vzduchu a valenie
    const v = b.velocity;
    b.applyForce(_c4.set(-v.x * 300, 0, -v.z * 300));
    this.trackSpeedL = 0; this.trackSpeedR = 0;
    {
      const vf = v.dot(fwd);
      const w = b.angularVelocity.dot(up);
      this.trackSpeedL = vf - w * 1.45; this.trackSpeedR = vf + w * 1.45;
    }
    if (this.isFlipped() && this.speed < 3) this.flipTimer += dt; else this.flipTimer = 0;
  }
  update(dt, alpha) {
    this.interpolate(alpha);
    // animácia pásov a kolies
    this.trackOffL -= this.trackSpeedL * dt / 1.06; this.trackOffR -= this.trackSpeedR * dt / 1.06;
    this.trackMats[0].map.offset.y = this.trackOffL; this.trackMats[1].map.offset.y = this.trackOffR;
    this.wheelAngL -= this.trackSpeedL * dt / 0.42; this.wheelAngR -= this.trackSpeedR * dt / 0.42;
    if (!this.destroyed && this.renderPos.distanceToSquared(game.camera.position) < 250 * 250) this.updateWheelInstances();
    this.commonUpdate(dt);
    if (this.destroyed) return;
    const c = this.ctrl;
    // veža a hlaveň – obmedzená rýchlosť otáčania
    if (this.driver && c.hasAim) {
      const inv = _q1.copy(this.renderQuat).invert();
      const tp = this.turret.getWorldPosition(_v1); tp.y += 0.45;
      // balistika: elevácia, pri ktorej granát (185 m/s, gravitácia) dopadne presne do bodu mierenia
      const mz = this.muzzle.getWorldPosition(_v4), d = _v2.subVectors(c.aimPoint, mz), xh = Math.hypot(d.x, d.z);
      if (xh > 1) {
        const V2 = TANK_SHELL_SPEED * TANK_SHELL_SPEED, disc = V2 * V2 - GRAVITY * (GRAVITY * xh * xh + 2 * d.y * V2);
        const th = disc > 0 ? Math.atan((V2 - Math.sqrt(disc)) / (GRAVITY * xh)) : Math.PI / 4;
        d.set(d.x / xh * Math.cos(th), Math.sin(th), d.z / xh * Math.cos(th));
      }
      d.applyQuaternion(inv);
      const ty = Math.atan2(-d.x, -d.z);
      const dy = wrapAngle(ty - this.turretYaw);
      this.turretYaw = wrapAngle(this.turretYaw + clamp(dy, -42 * DEG * dt, 42 * DEG * dt)); // veža 42°/s
      // elevácia v rámci veže
      const dl = d.applyAxisAngle(UP, -this.turretYaw);
      const tpch = clamp(Math.atan2(dl.y, -dl.z), -8 * DEG, 20 * DEG);
      this.gunPitch = approach(this.gunPitch, tpch, 22 * DEG * dt);
    }
    this.turret.rotation.y = this.turretYaw;
    this.gunG.rotation.x = this.gunPitch;
    this.reload -= dt; this.coaxCooldown -= dt;
    if (this.driver && c.fire && this.reload <= 0) this.fireMain();
    if (this.driver && c.fire2 && this.coaxCooldown <= 0) {
      this.coaxCooldown = 0.09;
      const mp = this.coax.getWorldPosition(new THREE.Vector3());
      const dir = _v3.set(0, 0, -1).applyQuaternion(this.coax.getWorldQuaternion(_q2));
      applySpread(dir, (this.ai ? this.ai.spread : 0.4) * DEG);
      game.projectiles.spawn('bullet', mp, dir.multiplyScalar(820), { damage: 24, team: this.team, owner: this.driver, ownerBody: this.body, tracer: true, thick: 0.06 });
      game.effects.flash(mp, null, 0.5);
      game.audio.shot(mp, 'mg');
      if (this.driver === game.player) game.wanted.onPlayerShot(mp);
    }
    // predpoveď bodu dopadu (len pre hráča)
    if (this.driver === game.player) {
      this.impactTimer -= dt;
      if (this.impactTimer <= 0) { this.impactTimer = 0.05; this.predictImpact(); }
    }
    this.updateEngineSound(clamp(0.25 + Math.max(Math.abs(this.trackL), Math.abs(this.trackR)) / 15 * 0.75, 0, 1), Math.abs(c.throttle) + Math.abs(c.steer) * 0.5, Math.max(Math.abs(this.trackSpeedL), Math.abs(this.trackSpeedR)));
  }
  fireMain() {
    this.reload = 3;
    const mp = this.muzzle.getWorldPosition(new THREE.Vector3());
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.muzzle.getWorldQuaternion(_q2));
    const shotDir = dir.clone();
    if (this.ai) applySpread(shotDir, this.ai.spread * 0.35 * DEG);
    game.projectiles.spawn('shell', mp, shotDir.clone().multiplyScalar(TANK_SHELL_SPEED), { damage: 420, radius: 8, impulse: 45000, size: 1.4, team: this.team, owner: this.driver, ownerBody: this.body, grav: 1, life: 14, tracer: true });
    game.effects.flash(mp, dir, 4);
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * Math.PI * 2;
      _v1.set(Math.cos(a), Math.sin(a), 0).applyQuaternion(this.muzzle.getWorldQuaternion(_q2)).multiplyScalar(4).addScaledVector(dir, 6);
      game.effects.smoke.emit(mp.x, mp.y, mp.z, _v1.x, _v1.y, _v1.z, rand(1.5, 3), 0.6, 3.5, 0.75, 0.73, 0.7, 0.6, 2.2, -0.3);
    }
    for (let i = 0; i < 8; i++) game.effects.fire.emit(mp.x, mp.y, mp.z, dir.x * 25 + rand(-3, 3), dir.y * 25 + rand(-3, 3), dir.z * 25 + rand(-3, 3), 0.15, 1.5, 0.5, 1, 0.7, 0.3, 1, 4);
    // prach okolo tanku
    const p = this.renderPos;
    for (let i = 0; i < 20; i++) { const a = rand(0, 6.28); game.effects.smoke.emit(p.x + Math.cos(a) * 3, 0.4, p.z + Math.sin(a) * 4, Math.cos(a) * 6, 0.6, Math.sin(a) * 6, 1.6, 1, 3.5, 0.6, 0.55, 0.45, 0.4, 2, 0); }
    // spätný ráz
    _c1.set(-dir.x, -dir.y * 0.2, -dir.z).scale(21000, _c1);
    const tw = this.turret.getWorldPosition(_v4);
    this.body.applyImpulse(_c1, _c2.set(tw.x - this.body.position.x, tw.y + 0.6 - this.body.position.y, tw.z - this.body.position.z));
    game.effects.lightFlash(mp, 600, 0.15);
    game.audio.shot(mp, 'cannon');
    if (this.driver === game.player) { game.effects.shake(0.45); game.cameraRig.kick(0.02); game.wanted.onPlayerShot(mp); }
  }
  predictImpact() {
    const mp = this.muzzle.getWorldPosition(_v1);
    const dir = _v2.set(0, 0, -1).applyQuaternion(this.muzzle.getWorldQuaternion(_q2));
    const p = mp.clone(), v = dir.multiplyScalar(TANK_SHELL_SPEED).clone();
    const prev = new THREE.Vector3();
    const step = 0.12;
    this.hasImpact = false;
    for (let t = 0; t < 14; t += step) {
      prev.copy(p);
      v.y -= GRAVITY * step;
      p.addScaledVector(v, step);
      if (p.y < 0) {
        const k = prev.y / (prev.y - p.y);
        p.lerpVectors(prev, p, k); p.y = 0.05;
      }
      const hit = physRay(prev, p, MASK_SHOT, this.body);
      if (hit) { this.impact.copy(hit.point); this.hasImpact = true; return; }
      if (p.y <= 0.05) { this.impact.copy(p); this.hasImpact = true; return; }
    }
  }
  hudInfo() {
    const kmh = Math.round(this.speed * 3.6);
    const rl = clamp(1 - this.reload / 3, 0, 1);
    let s = `<div class="vname">${this.name}</div><div style="font-size:30px;font-weight:700">${kmh} <small style="font-size:15px">km/h</small></div>`;
    s += `Kanón ∞ <span class="gauge"><i style="width:${rl * 100}%;background:${rl >= 1 ? '#6fdc5c' : '#f5c542'}"></i></span> ${rl >= 1 ? '<b>PRIPRAVENÝ</b>' : 'nabíja…'}`;
    s += `<br>Veža: ${Math.round(((-this.turretYaw / DEG) % 360 + 360) % 360)}° &nbsp; Elevácia: ${(this.gunPitch / DEG).toFixed(1)}°`;
    return s;
  }
  onRespawn() { this.turretYaw = 0; this.gunPitch = 0; this.trackL = this.trackR = 0; this.holdF = this.holdL = 0; }
}
const TANK_SHELL_SPEED = 185;
const _tkW = new CANNON.Vec3(), _tkR = new CANNON.Vec3(), _tkV = new CANNON.Vec3(), _tkF = new CANNON.Vec3();
const _tkU = new CANNON.Vec3(), _tkFw = new CANNON.Vec3(), _tkRt = new CANNON.Vec3(), _tkL = new CANNON.Vec3();
