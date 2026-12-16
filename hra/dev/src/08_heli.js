
// =====================================================================
//  VRTUĽNÍKY – transportný tandem „BYVOL“ (navijak) a útočný „OSA“
// =====================================================================
const HELI_CFG = {
  heli: { mass: 15000, twr: 1.75, rotorR: 7.6, groundH: 2.05, maxPitch: 22 * DEG, maxRoll: 24 * DEG, yawRate: 0.75, drag: [26, 55, 16], hp: 700, rockets: 38 },
  attack: { mass: 6200, twr: 1.85, rotorR: 6.6, groundH: 1.55, maxPitch: 24 * DEG, maxRoll: 30 * DEG, yawRate: 1.1, drag: [12, 30, 6.5], hp: 480, rockets: 24 },
};
const _hq = new THREE.Quaternion(), _hqi = new THREE.Quaternion();

class Helicopter extends Vehicle {
  constructor(ax, az, rot, respawnable = true, variant = 'heli') {
    super(variant, ax, az, rot, respawnable);
    this.variant = variant;
    const cfg = this.cfg = HELI_CFG[variant];
    this.maxHealth = cfg.hp; this.health = this.maxHealth;
    this.crashThreshold = 6.5; this.crashFactor = 22;
    this.soundKind = 'rotor'; this.explodeSize = 2;
    this.hookY = 1.4; this.aimOffsetY = 0;
    this.rpm = 0; this.collective = 0; this.engineOn = false;
    this.rotorAngle = 0;
    this.rockets = cfg.rockets; this.rocketCooldown = 0; this.rocketSide = 1;
    this.gunCooldown = 0; this.flares = 30; this.flareQueue = 0; this.flareTimer = 0;
    this.radarAlt = 0; this.vs = 0;
    this.camMode = 'chase';
    // navijak
    this.winch = 'stowed'; this.cableLen = 0; this.cargo = null;
    this.hook = new THREE.Vector3(); this.hookVel = new THREE.Vector3();
    this.exitOffsets = variant === 'heli'
      ? [new THREE.Vector3(0, -1.4, 9.5), new THREE.Vector3(-3.2, -1.4, -3), new THREE.Vector3(3.2, -1.4, -3), new THREE.Vector3(0, 4, 0)]
      : [new THREE.Vector3(-3, -1.0, -1), new THREE.Vector3(3, -1.0, -1), new THREE.Vector3(0, 3, 0)];
    this.rotors = [];
    if (variant === 'heli') this.buildTransport(); else this.buildAttack();
    const body = new CANNON.Body({ mass: cfg.mass, material: game.pmat.vehicle, collisionFilterGroup: CG.VEHICLE, collisionFilterMask: MASK_ALL });
    if (variant === 'heli') {
      body.addShape(new CANNON.Box(new CANNON.Vec3(1.35, 1.35, 7.2)), new CANNON.Vec3(0, 0.1, 0));
      body.addShape(new CANNON.Box(new CANNON.Vec3(0.8, 1.0, 1.3)), new CANNON.Vec3(0, 1.7, 5.4));
      for (const [x, z] of [[-1.5, -4.2], [1.5, -4.2], [-1.6, 3.6], [1.6, 3.6]]) body.addShape(new CANNON.Box(new CANNON.Vec3(0.25, 0.25, 0.35)), new CANNON.Vec3(x, -1.8, z));
      body.position.y = 2.1;
    } else {
      body.addShape(new CANNON.Box(new CANNON.Vec3(0.7, 0.9, 3.4)), new CANNON.Vec3(0, 0.1, -0.6));
      body.addShape(new CANNON.Box(new CANNON.Vec3(0.25, 0.4, 2.8)), new CANNON.Vec3(0, 0.5, 5.2));
      for (const [x, z] of [[-1.1, -1.8], [1.1, -1.8], [-1.1, 1.2], [1.1, 1.2]]) body.addShape(new CANNON.Box(new CANNON.Vec3(0.15, 0.2, 0.5)), new CANNON.Vec3(x, -1.35, z));
      body.position.y = 1.6;
    }
    body.angularDamping = 0.05; body.linearDamping = 0.0;
    this.defaultAngDamp = 0.05; this.defaultLinDamp = 0;
    this.initBody(body);
    const m = cfg.mass;
    body.inertia.set(m * (variant === 'heli' ? 12 : 5), m * (variant === 'heli' ? 12 : 5.5), m * (variant === 'heli' ? 3 : 1.5));
    body.updateMassProperties = () => {};
    body.invInertia.set(1 / body.inertia.x, 1 / body.inertia.y, 1 / body.inertia.z);
    body.updateInertiaWorld(true);
    // lano navijaka
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6), 3));
    this.cableLine = new THREE.Line(lg, MAT.cable); this.cableLine.frustumCulled = false; this.cableLine.visible = false;
    game.scene.add(this.cableLine);
    this.hookMesh = new THREE.Group();
    const hm = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.25, 10), MAT.yellow); hm.castShadow = true; this.hookMesh.add(hm);
    const hm2 = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.06, 5, 10, Math.PI * 1.4), MAT.metalDark); hm2.position.y = -0.35; this.hookMesh.add(hm2);
    this.hookMesh.visible = false; game.scene.add(this.hookMesh);
  }
  buildAttack() {
    const R = this.root, C = MAT.enemyGrey;
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = R) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; parent.add(m); return m; };
    const prof = [];
    for (const [r, z] of [[0.05, -4.3], [0.5, -3.8], [0.85, -2.4], [0.95, -0.5], [0.85, 1.5], [0.4, 3.0], [0.28, 7.6]]) prof.push(new THREE.Vector2(r, z));
    const fus = new THREE.LatheGeometry(prof, 8); fus.rotateX(Math.PI / 2); fus.scale(0.85, 1.05, 1);
    add(fus, C, 0, 0, 0);
    add(new THREE.SphereGeometry(0.55, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.9, 0.8, 1.6), MAT.canopy, 0, 0.6, -2.6);
    add(new THREE.SphereGeometry(0.5, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.9, 0.8, 1.4), MAT.canopy, 0, 0.85, -1.0);
    add(new THREE.BoxGeometry(1.1, 0.8, 2.2), C, 0, 1.0, 0.2);
    for (const s of [-1, 1]) { add(new THREE.BoxGeometry(1.7, 0.12, 0.9), C, s * 1.5, -0.1, 0); add(new THREE.CylinderGeometry(0.25, 0.25, 1.6, 8).rotateX(Math.PI / 2), MAT.olive, s * 2.0, -0.35, 0); }
    add(new THREE.BoxGeometry(0.12, 1.4, 1.0), C, 0, 1.0, 7.4);
    for (const [x, z] of [[-1.1, -1.8], [1.1, -1.8], [-1.1, 1.2], [1.1, 1.2]]) add(new THREE.BoxGeometry(0.1, 0.7, 0.1), MAT.metalDark, x, -1.0, z);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.1, 0.1, 3.8), MAT.metalDark, s * 1.1, -1.35, -0.3);
    // kanón pod nosom
    this.chin = new THREE.Group(); this.chin.position.set(0, -0.75, -3.0); R.add(this.chin);
    add(new THREE.SphereGeometry(0.28, 8, 6), MAT.metalDark, 0, 0, 0, 0, 0, 0, this.chin);
    add(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6).rotateX(Math.PI / 2), MAT.gun, 0, -0.05, -0.75, 0, 0, 0, this.chin);
    this.chinMuzzle = new THREE.Object3D(); this.chinMuzzle.position.set(0, -0.05, -1.45); this.chin.add(this.chinMuzzle);
    this.chinYaw = 0; this.chinPitch = 0;
    this.addRotor(0, 1.65, 0.2, 1, 6.6, 4);
    // chvostový rotor
    const tr = new THREE.Group(); tr.position.set(0.25, 1.1, 7.6); R.add(tr);
    for (let i = 0; i < 2; i++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.2, 0.22), MAT.metalDark); bl.rotation.x = i * Math.PI / 2; tr.add(bl); }
    this.tailRotor = tr;
    this.winchAttach = new THREE.Vector3(0, -1.0, 0);
    this.rocketPods = [new THREE.Vector3(-2.0, -0.35, -0.9), new THREE.Vector3(2.0, -0.35, -0.9)];
    this.seatOffset = new THREE.Vector3(0, 0.95, -2.6);
    mergeChildrenByMaterial(R); mergeChildrenByMaterial(this.chin);
    for (const r of this.rotors) mergeChildrenByMaterial(r.spin);
  }
  fixedUpdate(dt) {
    const b = this.body, c = this.ctrl, cfg = this.cfg;
    const alive = !this.destroyed;
    this.engineOn = alive && !!this.driver;
    if (this.engineOn) this.rpm = Math.min(1, this.rpm + dt / 4.0);
    else this.rpm = Math.max(0, this.rpm - dt / 9);
    if (this.driver && alive) {
      if (c.collective !== null) this.collective = clamp(c.collective, 0, 1);
      else { if (c.thrUp) this.collective = Math.min(1, this.collective + dt * 0.42); if (c.thrDown) this.collective = Math.max(0, this.collective - dt * 0.42); }
    } else this.collective = approach(this.collective, 0, dt * 0.3);
    _hq.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
    _hqi.copy(_hq).invert();
    // výška nad terénom
    _v1.set(b.position.x, b.position.y, b.position.z); _v2.set(b.position.x, b.position.y - 80, b.position.z);
    const gh = physRay(_v1, _v2, MASK_WORLD | CG.VEHICLE | CG.PROP, b, this.cargo ? this.cargo.body : null);
    this.radarAlt = gh ? Math.max(0, gh.dist - cfg.groundH) : 80;
    this.vs = b.velocity.y;
    // ťah rotora
    const W = cfg.mass * GRAVITY;
    const cargoW = this.cargo ? this.cargo.body.mass * GRAVITY : 0;
    const Tmax = cfg.twr * W + 0.96 * cargoW;
    const vB = _v3.set(b.velocity.x, b.velocity.y, b.velocity.z).applyQuaternion(_hqi);
    const ge = 1 + 0.2 * clamp(1 - this.radarAlt / (cfg.rotorR * 1.3), 0, 1);
    const inflow = clamp(1 - 0.028 * vB.y, 0.55, 1.25);
    const rpm2 = this.rpm * this.rpm;
    // asistent kolektívu: po pustení Shift/C drží vrtuľník výšku (vertikálna rýchlosť → 0)
    if (this.driver && !this.destroyed && c.collective === null) {
      if (c.thrUp || c.thrDown) this.colIdle = 0; else this.colIdle = (this.colIdle || 0) + dt;
      if (this.colIdle > 0.35 && this.radarAlt > 1.2 && rpm2 > 0.9) {
        const tilt = Math.max(0.5, _v1.set(0, 1, 0).applyQuaternion(_hq).y);
        const hoverCol = (W + cargoW) / (Tmax * rpm2 * ge * inflow * tilt);
        this.collective = approach(this.collective, clamp(hoverCol - 0.035 * b.velocity.y, 0, 1), dt * 0.5);
      }
    }
    const T = this.collective * Tmax * rpm2 * ge * inflow;
    this.thrustN = T;
    // odpor trupu (v súradniciach vrtuľníka)
    const rho = 1.225 * Math.exp(-Math.max(0, b.position.y) / 8500);
    const F = _v4.set(
      -0.5 * rho * cfg.drag[0] * Math.abs(vB.x) * vB.x - vB.x * cfg.mass * 0.05,
      T - 0.5 * rho * cfg.drag[1] * Math.abs(vB.y) * vB.y - vB.y * cfg.mass * 0.03,
      -0.5 * rho * cfg.drag[2] * Math.abs(vB.z) * vB.z - vB.z * cfg.mass * 0.03);
    F.applyQuaternion(_hq);
    b.applyForce(_cF.set(F.x, F.y, F.z));
    // postoj – cyklika + stabilizátor
    const f = _v1.set(0, 0, -1).applyQuaternion(_hq), r = _v2.set(1, 0, 0).applyQuaternion(_hq);
    const pitch = Math.asin(clamp(f.y, -1, 1)), roll = Math.asin(clamp(-r.y, -1, 1));
    const cp = alive && this.driver ? clamp(c.pitch, -1, 1) : 0, cr = alive && this.driver ? clamp(c.roll, -1, 1) : 0, cy = alive && this.driver ? clamp(c.yaw, -1, 1) : 0;
    const pT = -cp * cfg.maxPitch, rT = cr * cfg.maxRoll;
    const kp = Math.abs(cp) > 0.05 ? 2.6 : 1.5, kr = Math.abs(cr) > 0.05 ? 2.8 : 1.6;
    const pitchRateT = kp * (pT - pitch), rollRateT = kr * (rT - roll), yawRateT = -cy * cfg.yawRate;
    const wB = _v5.set(b.angularVelocity.x, b.angularVelocity.y, b.angularVelocity.z).applyQuaternion(_hqi);
    const auth = rpm2 * (this.radarAlt < 0.3 && this.collective < 0.4 ? 0.15 : 1);
    const K = 4.5;
    wB.x += auth * K * (pitchRateT - wB.x) * dt;
    wB.z += auth * K * (-rollRateT - wB.z) * dt;
    // stabilita v smere letu pri rýchlosti
    const V = vB.length();
    const beta = V > 5 ? Math.atan2(vB.x, -vB.z) : 0;
    const wv = V > 15 && -vB.z > 0 ? -0.012 * V * beta : 0;
    wB.y += auth * K * (yawRateT + wv - wB.y) * dt;
    const wW = wB.applyQuaternion(_hq);
    b.angularVelocity.set(wW.x, wW.y, wW.z);
    this.updateWinch(dt);
    this.antiTunnel(dt, this.variant === 'heli' ? 7.5 : 5);
  }
  updateWinch(dt) {
    if (this.variant !== 'heli') return;
    const b = this.body;
    const A = _v1.copy(this.winchAttach).applyQuaternion(_hq).add(tv(b.position, _v2));
    if (this.winch === 'stowed') { this.hook.copy(A); this.hookVel.set(0, 0, 0); this.cableLen = 0; return; }
    if (this.winch === 'lowering') this.cableLen = Math.min(15, this.cableLen + dt * 4);
    else if (this.winch === 'retracting') { this.cableLen = Math.max(0, this.cableLen - dt * 5); if (this.cableLen <= 0.05) { this.winch = 'stowed'; return; } }
    else if (this.winch === 'hooked' && this.cableLen > 9) this.cableLen = Math.max(9, this.cableLen - dt * 1.5);
    if (this.winch === 'hooked' && this.cargo) {
      const cb = this.cargo.body;
      if (this.cargo.destroyed && game.time - this.cargo.wreckTime > 5) { this.release(); return; }
      cb.wakeUp();
      const B = this.cargo.hookPoint(_v3);
      const d = _v4.subVectors(B, A);
      const dist = d.length();
      this.hook.copy(B);
      if (dist > this.cableLen && dist > 0.01) {
        d.divideScalar(dist);
        // relatívna rýchlosť bodov
        _cw.set(A.x, A.y, A.z); b.getVelocityAtWorldPoint(_cw, _cpv);
        const va = _v5.set(_cpv.x, _cpv.y, _cpv.z);
        _cw.set(B.x, B.y, B.z); cb.getVelocityAtWorldPoint(_cw, _cpv);
        const relV = (_cpv.x - va.x) * d.x + (_cpv.y - va.y) * d.y + (_cpv.z - va.z) * d.z;
        const mr = b.mass * cb.mass / (b.mass + cb.mass);
        const w = 11;
        let Fm = mr * w * w * (dist - this.cableLen) + 2 * 0.55 * mr * w * relV;
        Fm = clamp(Fm, 0, cb.mass * GRAVITY * 5);
        _cF.set(d.x * Fm, d.y * Fm, d.z * Fm);
        b.applyForce(_cF, _cr.set(A.x - b.position.x, A.y - b.position.y, A.z - b.position.z));
        _cF.negate(_cF);
        cb.applyForce(_cF, _cr.set(B.x - cb.position.x, B.y - cb.position.y, B.z - cb.position.z));
      }
      return;
    }
    // voľne visiaci hák (kyvadlo)
    this.hookVel.y -= GRAVITY * dt;
    this.hookVel.multiplyScalar(1 - 0.4 * dt);
    this.hook.addScaledVector(this.hookVel, dt);
    const d = _v4.subVectors(this.hook, A);
    const dist = d.length();
    if (dist > this.cableLen) {
      d.divideScalar(dist);
      this.hook.copy(A).addScaledVector(d, this.cableLen);
      const vr = this.hookVel.dot(d);
      if (vr > 0) this.hookVel.addScaledVector(d, -vr);
      // hák nesie aj rýchlosť vrtuľníka
      this.hookVel.lerp(_v5.set(b.velocity.x, b.velocity.y, b.velocity.z), 0.02);
    }
    if (this.hook.y < 0.3) { this.hook.y = 0.3; this.hookVel.y = 0; this.hookVel.multiplyScalar(0.8); }
    // magnet – zachytenie vozidla
    if (this.winch === 'lowering' && this.cableLen > 2) {
      for (const v of game.vehicles) {
        if (v === this || v.destroyed || v.carriedBy) continue;
        const hp = v.hookPoint(_v5);
        if (hp.distanceTo(this.hook) < 3.6) { this.attach(v); break; }
      }
    }
  }
  attach(v) {
    this.cargo = v; v.carriedBy = this; this.winch = 'hooked';
    const A = _v1.copy(this.winchAttach).applyQuaternion(_hq).add(tv(this.body.position, _v2));
    this.cableLen = Math.max(4, v.hookPoint(_v3).distanceTo(A));
    game.hud.message(`Zavesené: ${v.name} (${(v.body.mass / 1000).toFixed(1)} t)`, 2);
    game.audio.ui(500, 0.15, 'square', 0.1); game.audio.impact(this.hook, true);
  }
  release() {
    if (this.cargo) { this.cargo.carriedBy = null; game.hud.message('Náklad uvoľnený', 1.5); }
    this.cargo = null; this.winch = 'retracting';
  }
  handleInput(inp) {
    if (inp.hit('KeyV')) this.camMode = this.camMode === 'chase' ? 'cockpit' : 'chase';
    if (inp.hit('KeyX')) this.flareQueue += 4;
    if (this.variant === 'heli' && inp.hit('KeyT')) this.toggleWinch();
  }
  toggleWinch() {
    if (this.winch === 'stowed' || this.winch === 'retracting') { this.winch = 'lowering'; game.hud.message('Navijak: spúšťam hák', 1.2); }
    else if (this.winch === 'hooked') this.release();
    else { this.winch = 'retracting'; game.hud.message('Navijak: navíjam', 1.2); }
  }
  update(dt, alpha) {
    this.interpolate(alpha);
    this.commonUpdate(dt);
    // rotory
    this.rotorAngle += this.rpm * dt * 26;
    for (const r of this.rotors) {
      r.spin.rotation.y = this.rotorAngle * r.dir;
      r.disc.material.opacity = clamp((this.rpm - 0.35) * 0.4, 0, 0.22);
    }
    if (this.tailRotor) this.tailRotor.rotation.x = this.rotorAngle * 4;
    // lano a hák
    const showCable = this.variant === 'heli' && this.winch !== 'stowed' && !this.destroyed;
    this.cableLine.visible = showCable; this.hookMesh.visible = showCable;
    if (showCable) {
      const A = _v1.copy(this.winchAttach).applyQuaternion(this.renderQuat).add(this.renderPos);
      const H = this.cargo ? this.cargo.hookPoint(_v2).add(_v3.subVectors(this.cargo.renderPos, tv(this.cargo.body.position, _v4))) : _v2.copy(this.hook);
      const pa = this.cableLine.geometry.attributes.position;
      pa.setXYZ(0, A.x, A.y, A.z); pa.setXYZ(1, H.x, H.y + 0.45, H.z); pa.needsUpdate = true;
      this.hookMesh.position.copy(H).add(_v4.set(0, 0.45, 0));
    }
    if (this.destroyed) { if (this.cargo) this.release(); return; }
    // prach pod rotormi
    if (this.rpm > 0.4 && this.radarAlt < 26 && this.body.position.y < 40) {
      const s = (1 - this.radarAlt / 26) * this.rpm * (0.4 + this.collective);
      game.effects.dust(_v1.set(this.renderPos.x, 0, this.renderPos.z), this.cfg.rotorR * 1.6, s * 2.2, dt);
    }
    const c = this.ctrl;
    this.rocketCooldown -= dt; this.gunCooldown -= dt; this.flareTimer -= dt;
    if (this.driver && c.fire && this.rocketCooldown <= 0 && this.rockets > 0) this.fireRockets();
    if (this.variant === 'attack' && this.driver && c.fire2 && this.gunCooldown <= 0) this.fireChin();
    if (this.variant === 'attack' && this.driver && c.hasAim) {
      const inv = _q1.copy(this.renderQuat).invert();
      const d = _v2.subVectors(c.aimPoint, this.chin.getWorldPosition(_v1)).applyQuaternion(inv);
      this.chinYaw = smoothAngle(this.chinYaw, clamp(Math.atan2(-d.x, -d.z), -1.4, 1.4), 6, dt);
      this.chinPitch = smooth(this.chinPitch, clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -1.0, 0.2), 6, dt);
      this.chin.rotation.set(this.chinPitch, this.chinYaw, 0, 'YXZ');
    }
    if (this.flareQueue > 0 && this.flareTimer <= 0 && this.flares > 0) {
      this.flareQueue--; this.flares--; this.flareTimer = 0.15;
      const p = _v1.set(rand(-1, 1), -0.8, 2).applyQuaternion(this.renderQuat).add(this.renderPos);
      game.projectiles.dropFlare(p, _v2.set(rand(-15, 15), -4, rand(-15, 15)).add(tv(this.body.velocity, _v3)), this.team);
    }
    this.updateEngineSound(this.rpm, this.collective, 0);
  }
  fireRockets() {
    this.rocketCooldown = 0.32;
    for (const pod of this.rocketPods) {
      if (this.rockets <= 0) break;
      this.rockets--;
      const p = _v1.copy(pod).applyQuaternion(this.renderQuat).add(this.renderPos);
      const dir = _v2.set(0, -0.035, -1).normalize().applyQuaternion(this.renderQuat);
      if (this.ai && this.ctrl.hasAim) dir.copy(this.ctrl.aimPoint).sub(p).normalize();
      applySpread(dir, (this.ai ? this.ai.spread * 0.5 : 0.6) * DEG);
      game.projectiles.spawn('rocket', p, dir.multiplyScalar(230).add(tv(this.body.velocity, _v3)), { damage: 200, radius: 7, impulse: 14000, size: 0.9, team: this.team, owner: this.driver, ownerBody: this.body, grav: 0.12, life: 7, tracer: false });
      game.effects.flash(p, _v4.set(0, 0, -1).applyQuaternion(this.renderQuat), 1);
      game.audio.whoosh(p, 0.9, 0.7);
    }
    if (this.driver === game.player) game.wanted.onPlayerShot(this.renderPos);
  }
  fireChin() {
    this.gunCooldown = 0.08;
    const mp = this.chinMuzzle.getWorldPosition(new THREE.Vector3());
    const dir = _v2.set(0, 0, -1).applyQuaternion(this.chinMuzzle.getWorldQuaternion(_q2));
    applySpread(dir, (this.ai ? this.ai.spread : 0.5) * DEG);
    game.projectiles.spawn('bullet', mp, dir.multiplyScalar(900).add(tv(this.body.velocity, _v3)), { damage: 30, team: this.team, owner: this.driver, ownerBody: this.body, tracer: true, thick: 0.08 });
    game.effects.flash(mp, null, 0.7);
    game.audio.shot(mp, 'heavy');
    if (this.driver === game.player) game.wanted.onPlayerShot(mp);
  }
  hudInfo() {
    const kmh = Math.round(this.body.velocity.length() * 3.6);
    let s = `<div class="vname">${this.name}</div>`;
    s += `Výška: <b>${Math.round(this.radarAlt)} m</b> &nbsp; Stúpanie: <b>${this.vs >= 0 ? '+' : ''}${this.vs.toFixed(1)} m/s</b>`;
    s += `<br>Rýchlosť: <b>${kmh} km/h</b>`;
    s += `<br>Rotor: <span class="gauge"><i style="width:${this.rpm * 100}%;background:${this.rpm < 0.98 ? '#ff8a3a' : '#6fdc5c'}"></i></span> ${Math.round(this.rpm * 100)} %${this.rpm < 0.98 && this.engineOn ? ' <span class="warn">ROZBEH</span>' : ''}`;
    s += `<br>Kolektív: <span class="gauge"><i style="width:${this.collective * 100}%"></i></span> ${Math.round(this.collective * 100)} %`;
    if (this.variant === 'heli') {
      const st = { stowed: 'NAVINUTÝ', lowering: `SPUSTENÝ (${this.cableLen.toFixed(0)} m)`, retracting: 'NAVÍJA SA', hooked: 'NÁKLAD ZAVESENÝ' }[this.winch];
      s += `<br>Navijak [T]: <b>${st}</b>`;
      if (this.cargo) s += `<br>Náklad: <b>${this.cargo.name}</b> – ${(this.cargo.body.mass / 1000).toFixed(1)} t`;
    }
    s += `<br>Rakety: ${this.rockets} &nbsp; Rušičky: ${this.flares}`;
    return s;
  }
  onRespawn() { this.rpm = 0; this.collective = 0; this.rockets = this.cfg.rockets; this.flares = 30; this.winch = 'stowed'; this.cargo = null; this.cableLen = 0; }
  rearm() { this.rockets = this.cfg.rockets; this.flares = 30; }
  onDestroyed() { if (this.cargo) this.release(); }
  removeExtra() { game.scene.remove(this.cableLine); game.scene.remove(this.hookMesh); disposeObject(this.cableLine); disposeObject(this.hookMesh); if (this.cargo) this.release(); }
  onShift(dx, dz) { this.hook.x += dx; this.hook.z += dz; }
}
