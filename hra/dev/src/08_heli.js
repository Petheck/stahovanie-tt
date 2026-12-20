
// =====================================================================
//  VRTUĽNÍKY – transportný tandem „BYVOL“ (navijak) a útočný „OSA“
// =====================================================================
const HELI_CFG = {
  heli: { mass: 15000, twr: 1.75, rotorR: 7.6, groundH: 2.05, maxPitch: 32 * DEG, maxRoll: 42 * DEG, yawRate: 1.25, drag: [26, 55, 6.5], hp: 700, rockets: 38 },
  attack: { mass: 6200, twr: 1.85, rotorR: 6.6, groundH: 1.55, maxPitch: 36 * DEG, maxRoll: 55 * DEG, yawRate: 1.8, drag: [12, 30, 2.8], hp: 480, rockets: 24 },
};
const WINCH = { max: 22, minLoaded: 4, limit: 2800, speed: 4 };
const _hq = new THREE.Quaternion(), _hqi = new THREE.Quaternion();

class Helicopter extends Aircraft {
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
    if (variant === 'heli') this.buildMagnet();
  }
  buildMagnet() {
    this.cableLine = new THREE.Mesh(new THREE.CylinderGeometry(.032,.032,1,8), MAT.metalDark);
    this.hookMesh = new THREE.Group();
    // Oceľové jadro, ochranný plášť, kontaktná plocha a skriňa kladky.
    const add = (geo,mat,y) => {
      const m = new THREE.Mesh(geo,mat); m.position.y=y; this.hookMesh.add(m); return m;
    };
    add(new THREE.CylinderGeometry(.52,.46,.085,32),MAT.metal,.046);
    add(new THREE.CylinderGeometry(.51,.52,.19,32),MAT.yellow,.175);
    add(new THREE.CylinderGeometry(.28,.53,.14,32),MAT.metalDark,.335);
    add(new THREE.CylinderGeometry(.086,.145,.27,12),MAT.metal,.54);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      const stripe=add(new THREE.BoxGeometry(.091,.19,.026),MAT.rubber,.175);
      stripe.position.x=.514*Math.sin(a); stripe.position.z=.514*Math.cos(a);
      stripe.rotation.set(0,a,-.31,'YXZ');
      const bolt=add(new THREE.CylinderGeometry(.033,.033,.052,6),MAT.metal,.311);
      bolt.position.x=.467*Math.sin(a); bolt.position.z=.467*Math.cos(a);
    }
    mergeChildrenByMaterial(this.hookMesh);
    this.indicator=add(new THREE.TorusGeometry(.305,.031,6,24).rotateX(Math.PI/2),MAT.lightRed,.40);
    this.cableLine.visible=this.hookMesh.visible=false;
    game.scene.add(this.cableLine,this.hookMesh);
    this.winchTarget=0; this.tension=0; this.winchAxis=0;
  }
  buildAttack() {
    const R = this.root, C = MAT.enemyGrey;
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = R) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; parent.add(m); return m; };
    const prof = [];
    for (const [r, z] of [[0.05, -4.3], [0.5, -3.8], [0.85, -2.4], [0.95, -0.5], [0.85, 1.5], [0.4, 3.0], [0.28, 7.6]]) prof.push(new THREE.Vector2(r, z));
    const fus = new THREE.LatheGeometry(prof, 20); fus.rotateX(Math.PI / 2); fus.scale(0.85, 1.05, 1);
    add(fus, C, 0, 0, 0);
    add(new THREE.SphereGeometry(0.55, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.9, 0.8, 1.6), MAT.canopy, 0, 0.6, -2.6);
    add(new THREE.SphereGeometry(0.5, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.9, 0.8, 1.4), MAT.canopy, 0, 0.85, -1.0);
    add(new THREE.BoxGeometry(1.1, 0.8, 2.2), C, 0, 1.0, 0.2);
    for (const s of [-1, 1]) { add(new THREE.BoxGeometry(1.7, 0.12, 0.9), C, s * 1.5, -0.1, 0); add(new THREE.CylinderGeometry(0.25, 0.25, 1.6, 8).rotateX(Math.PI / 2), MAT.olive, s * 2.0, -0.35, 0); }
    add(new THREE.BoxGeometry(0.12, 1.4, 1.0), C, 0, 1.0, 7.4);
    for (const [x, z] of [[-1.1, -1.8], [1.1, -1.8], [-1.1, 1.2], [1.1, 1.2]]) add(new THREE.BoxGeometry(0.1, 0.7, 0.1), MAT.metalDark, x, -1.0, z);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.1, 0.1, 3.8), MAT.metalDark, s * 1.1, -1.35, -0.3);
    // OSA: gondoly motorov s tepelnými štítmi, vystuženie lyžín a kryty optiky.
    for(const s of [-1,1]){
      add(sideProfile([[-1.42,.27],[-1.23,.84],[.75,1.01],[1.84,.64],[1.33,.25]],.54,.06),MAT.camoGrey,s*.76,0,0);
      add(cylZ(.26,.26,.26,16),MAT.metalDark,s*.77,.61,-1.32);
      add(cylZ(.21,.21,.03,16),MAT.intake,s*.77,.61,-1.47);
      add(cylZ(.24,.275,.84,16),MAT.nozzle,s*.77,.68,1.67,-.1);
      add(cylZ(.187,.187,.035,16),MAT.intake,s*.77,.72,2.1);
      for(let j=0;j<7;j++) add(new THREE.BoxGeometry(.03,.24,.046),MAT.intake,s*1.04,.6,-.84+j*.122,-.31);
      for(const z of [-1.77,1.22]) add(new THREE.CylinderGeometry(.065,.065,.93,8),MAT.metal,s*.85,-.95,z,0,0,s*.57);
      add(planform([[0,0],[s*1.36,.41],[s*1.36,.97],[0,.85]],.07),C,0,.53,5.08);
      add(new THREE.SphereGeometry(.067,8,6),s<0?MAT.lightRed:MAT.lightGreen,s*2.34,-.03,-.35);
      add(new THREE.BoxGeometry(.065,.07,2.92),MAT.metalDark,s*.51,.6,-2);
      add(new THREE.CylinderGeometry(.037,.037,1.12,6),MAT.metalDark,s*.38,1.08,-1.65,.3,0,-s*.3);
    }
    add(new THREE.SphereGeometry(.29,14,10),MAT.metalDark,0,-.17,-3.99);
    add(cylZ(.139,.139,.11,14),MAT.canopy,0,-.16,-4.24);
    add(new THREE.SphereGeometry(.073,8,6),MAT.lightRed,0,1.75,7.44);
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
    const pilot = alive && this.driver === game.player;
    const rise = c.thrUp || (pilot && c.pitch < 0 && !c.thrDown);
    this.engineOn = alive && !!this.driver;
    if (this.engineOn) this.rpm = Math.min(1, this.rpm + dt / 4.0);
    else this.rpm = Math.max(0, this.rpm - dt / 9);
    if (this.driver && alive) {
      if (c.collective !== null) this.collective = c.collective;
      else if (rise) this.collective = Math.min(1,this.collective + dt*.55);
      else if (c.thrDown) this.collective = Math.max(0,this.collective - dt*.55);
    } else this.collective = approach(this.collective,0,dt*.3);
    _hq.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
    _hqi.copy(_hq).invert();
    // výška nad terénom
    _v1.set(b.position.x, b.position.y, b.position.z); _v2.set(b.position.x, b.position.y - 600, b.position.z);
    const gh = physRay(_v1, _v2, MASK_WORLD | CG.VEHICLE | CG.PROP, b, this.cargo ? this.cargo.body : null);
    this.radarAlt = gh ? Math.max(0, gh.dist - cfg.groundH) : 600;
    this.vs = b.velocity.y;
    // ťah rotora
    const W = cfg.mass * GRAVITY;
    // Motor nevyrobí prídavný ťah len preto, že pilot zavesil náklad.
    const cargoW = this.cargo ? Math.min(this.tension, this.cargo.body.mass * GRAVITY) : 0;
    const rho = 1.225 * Math.exp(-Math.max(0, b.position.y) / 8500);
    const Tmax = cfg.twr * W * (rho / 1.225);
    const vB = _v3.set(b.velocity.x, b.velocity.y, b.velocity.z).applyQuaternion(_hqi);
    const ground = clamp(1 - this.radarAlt / (cfg.rotorR * 1.3), 0, 1);
    const translation = clamp((Math.hypot(vB.x,vB.z)-4) / 13,0,1);
    const ge = 1 + .18 * ground * (1-translation) + .09 * translation;
    // prítok vzduchu podľa skutočnej zvislej rýchlosti (osi vrtuľníka pri sklone a rýchlom lete ukazovali „stúpanie“ a ťah klesal)
    const inflow = clamp(1 - 0.028 * b.velocity.y, 0.55, 1.25);
    const rpm2 = this.rpm * this.rpm;
    // Stabilizátor zvislej rýchlosti. Pilot má pri práci s lanom jemnejší rozsah,
    // blízko terénu klesá s menšou rýchlosťou. Mení iba nastavenie listov.
    const lifting = this.winch !== 'stowed' && this.winch !== 'retracting';
    const upright = _v1.set(0,1,0).applyQuaternion(_hq).y;
    const taxi = pilot && !rise && !lifting && this.radarAlt < .2 && this.vs < .6 && upright > .95;
    b.material = taxi ? game.pmat.rolling : game.pmat.vehicle;
    if (taxi) this.collective = approach(this.collective, 0, dt * 2);
    else if (pilot && rpm2 > .85) {
      const tilt = Math.max(.45, upright);
      const vTarget = rise ? (lifting ? 3 : 8) : c.thrDown || c.pitch > 0 ? -Math.min(lifting ? 2.2 : 5,1.15+.37*this.radarAlt) : 0;
      const desired = W + cargoW + cfg.mass*clamp((vTarget-this.vs)*(this.boost ? 2.6 : 1.62),-6.8,this.boost ? 9 : 5.5); // pri zrýchlení drží výšku pevnejšie
      this.collective = approach(this.collective,clamp(desired/(Tmax*rpm2*ge*inflow*tilt),0,1),dt*3.2); // svižná odozva na ↓/↑
    }
    const T = this.collective * Tmax * rpm2 * ge * inflow;
    this.thrustN = T;
    // odpor trupu (v súradniciach vrtuľníka)
    const F = _v4.set(
      -0.5 * rho * cfg.drag[0] * Math.abs(vB.x) * vB.x - vB.x * cfg.mass * 0.05,
      T - 0.5 * rho * cfg.drag[1] * Math.abs(vB.y) * vB.y - vB.y * cfg.mass * 0.03,
      -0.5 * rho * cfg.drag[2] * Math.abs(vB.z) * vB.z - vB.z * cfg.mass * 0.03);
    // Pojazd podvozka má obmedzený ťah, pozdĺžnu brzdu a bočné vedenie.
    if (taxi) {
      const goal = c.brake ? 0 : -c.throttle * (c.throttle > 0 ? 10 : 4);
      const limit = c.brake || goal * vB.z < 0 ? 6 : goal ? 3 : 1.4;
      F.z += cfg.mass * clamp((goal - vB.z) * 2, -limit, limit);
      F.x -= cfg.mass * clamp(vB.x * 5, -6, 6);
    } else if (pilot && this.radarAlt > .5) {
      // stabilita: bez ←/→ sa bočný posun tlmí priamo (nie len nakláňaním – to sa rozkývalo), bez ↑/↓ aj pozdĺžny
      if (!c.roll) F.x -= cfg.mass * clamp(vB.x * 1.4, -9, 9);
      if (!c.throttle) F.z -= cfg.mass * clamp(vB.z * .45, -4, 4);
    }
    F.applyQuaternion(_hq);
    // W + ↑ / S + ↓: plné zrýchlenie – prídavný ťah vodorovne v smere trupu, slabne do ~220 km/h (netlačí stroj k zemi)
    if (pilot && this.boost && c.throttle && this.radarAlt > .5) {
      const hf = _v1.set(0, 0, -1).applyQuaternion(_hq); hf.y = 0; const hl = hf.length();
      if (hl > .1) { const sp = Math.hypot(b.velocity.x, b.velocity.z), k = cfg.mass * 4 * clamp(1 - sp / 62, 0, 1) * Math.sign(c.throttle) / hl; F.x += hf.x * k; F.z += hf.z * k; }
    }
    b.applyForce(_cF.set(F.x, F.y, F.z));
    // postoj – cyklika + stabilizátor
    const f = _v1.set(0, 0, -1).applyQuaternion(_hq), r = _v2.set(1, 0, 0).applyQuaternion(_hq);
    const pitch = Math.asin(clamp(f.y, -1, 1)), roll = Math.asin(clamp(-r.y, -1, 1));
    // Pri odlepení od zeme pridávame náklon postupne, aby chvost nezachytil dráhu.
    const clearance = pilot ? clamp((this.radarAlt - .2) / 1.8, 0, 1) : 1;
    // W/S = let dopredu/dozadu (len kým držíš), ↑/↓ = iba stúpanie/klesanie bez náklonu nosa
    const drive = pilot && !c.brake ? c.throttle * (this.boost ? 1 : .7) : 0;
    const steer = pilot && !c.brake ? c.steer * .4 : 0;
    const cp = this.engineOn ? clearance * clamp(pilot ? drive : c.pitch + drive, -1, 1) : 0;
    const cr = this.engineOn ? clearance * clamp(c.roll + steer, -1, 1) : 0;
    // hráč: ←/→ len náklon a let bokom (bez dotáčania), otáčanie iba A/D; AI piloti ako predtým
    const turn = taxi ? c.steer * clamp(-vB.z / 6, -1, 1) * .68 : pilot ? 0 : .55 * c.steer + .7 * c.roll * clearance;
    const cy = this.engineOn ? clamp(c.yaw + (pilot && !c.brake ? turn : 0), -1, 1) : 0;
    // Pri presnom vznášaní cyklika brzdí bočný drift miernym protináklonom.
    // Bez W/S a ←/→ cyklika sama zabrzdí pohyb a vrtuľník visí na mieste (nič sa nedeje, kým nedržíš kláves).
    const hold = pilot && !taxi;
    // samobrzdenie po pustení (až ~22° protináklon); pri práci s lanom a brzde R jemnejšie ako predtým
    // dorovnávanie náklonom je mierne (pri silnom zosilnení sa stroj kýval zo strany na stranu), zvyšok brzdí priamy odpor vyššie
    const hk = lifting || c.brake ? .089 : .1, hm = lifting || c.brake ? .24 : .3, hx = lifting || c.brake ? .089 : .022, hxm = lifting || c.brake ? .24 : .12;
    const pT = hold && !cp ? clamp(-hk*vB.z,-hm,hm) : -cp * (this.boost ? lerp(Math.min(cfg.maxPitch * 1.35, 40 * DEG), cfg.maxPitch * .9, clamp((Math.hypot(b.velocity.x, b.velocity.z) - 35) / 27, 0, 1)) : cfg.maxPitch); // pri zrýchlení plný sklon, pri ~220 km/h bežný
    const rT = hold && !cr ? clamp(-hx*vB.x,-hxm,hxm) : cr * cfg.maxRoll;
    const kp = Math.abs(cp) > 0.05 ? 4.4 : 3.6, kr = Math.abs(cr) > 0.05 ? 4.8 : 4.0; // svižnejšia cyklika, rýchle ustálenie
    const pitchRateT = kp * (pT - pitch), rollRateT = kr * (rT - roll), yawRateT = -cy * cfg.yawRate;
    const wB = _v5.set(b.angularVelocity.x, b.angularVelocity.y, b.angularVelocity.z).applyQuaternion(_hqi);
    const auth = taxi ? 1 : rpm2 * (this.radarAlt < 0.3 && this.collective < 0.4 ? 0.15 : 1);
    const K = 7.5;
    wB.x += auth * K * (pitchRateT - wB.x) * dt;
    wB.z += auth * K * (-rollRateT - wB.z) * dt;
    // stabilita v smere letu pri rýchlosti
    const V = vB.length();
    const beta = V > 5 ? Math.atan2(vB.x, -vB.z) : 0;
    // natáčanie po smere letu: pri veľkej rýchlosti obmedzené, inak stroj rozkýva
    const wv = V > 15 && -vB.z > 0 ? clamp(-0.006 * V * beta, -.45, .45) : 0;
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
    this.tension = 0;
    if (this.winch === 'stowed') {
      this.hook.copy(A); tv(b.velocity,this.hookVel); this.cableLen = 0; return;
    }
    if (!this.driver && this.winch !== 'retracting') this.release();
    if (this.winch === 'retracting') {
      this.cableLen = Math.max(0,this.cableLen - dt*6);
      if (this.cableLen <= .05) { this.winch = 'stowed'; this.cableLen = 0; return; }
    } else {
      const rate = this.cargo ? 2.2 : WINCH.speed;
      if (this.winchAxis) {
        this.winchTarget = clamp(this.cableLen + this.winchAxis * dt * rate, this.cargo ? WINCH.minLoaded : 1, WINCH.max);
      }
      this.cableLen = approach(this.cableLen,this.winchTarget,dt*rate);
    }
    if (this.winch === 'hooked' && this.cargo) {
      const cb = this.cargo.body;
      if (this.cargo.destroyed || !cb.world) { this.release(); return; }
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
        // Po prekročení prídržnej sily sa magnet odtrhne, napr. pri zachytení o strechu.
        if (Fm > WINCH.limit * GRAVITY * 3.2) {
          this.release(); game.hud.message('Preťaženie · magnet sa odpojil', 2); return;
        }
        this.tension = Fm = Math.max(0,Fm);
        _cF.set(d.x * Fm, d.y * Fm, d.z * Fm);
        b.applyForce(_cF, _cr.set(A.x - b.position.x, A.y - b.position.y, A.z - b.position.z));
        _cF.negate(_cF);
        cb.applyForce(_cF, _cr.set(B.x - cb.position.x, B.y - cb.position.y, B.z - cb.position.z));
      }
      return;
    }
    // Kyvadlo vo svetových súradniciach. Odoberie sa iba radiálna rýchlosť
    // voči pohybujúcemu sa závesu, priečny výkyv zostáva zachovaný.
    this.hookVel.y -= GRAVITY * dt;
    this.hookVel.multiplyScalar(Math.exp(-.32*dt));
    this.hook.addScaledVector(this.hookVel,dt);
    const d = _v4.subVectors(this.hook,A);
    const dist = d.length();
    if (dist > this.cableLen) {
      d.divideScalar(dist);
      this.hook.copy(A).addScaledVector(d,this.cableLen);
      const vr = this.hookVel.dot(d) - d.dot(b.velocity);
      if (vr > 0) this.hookVel.addScaledVector(d,-vr);
    }
    // Pri dotyku so zemou sa bubon zastaví, lano neprejde strechou.
    const floor = physRay(A,_v2.copy(this.hook).addScaledVector(UP,-.12),MASK_WORLD,b);
    if (floor && floor.dist > .05) {
      this.hook.copy(floor.point).addScaledVector(floor.normal,.055);
      this.hookVel.multiplyScalar(.45);
      this.cableLen = Math.min(this.cableLen,A.distanceTo(this.hook));
    }
    if (this.winch !== 'lowering' || this.cableLen < 2) return;
    const car = this.nearestCargo(2.35);
    if (!car || _v5.copy(this.hookVel).sub(car.body.velocity).length() > 8) return;
    const roof = car.hookPoint(_v3);
    if (roof.distanceTo(A)>WINCH.max+.3 || roof.y>A.y-1.6) return;
    if (!physRay(A,roof,MASK_WORLD,b)) this.attach(car);
  }
  canLift(v) {
    return v.type === 'car' && !v.driver && !v.destroyed && !v.carriedBy &&
      !v.isBus && v.body.mass > 0 && v.body.mass <= WINCH.limit && !!v.body.world;
  }
  nearestCargo(range) {
    let best=null, dist=range*range;
    for(const v of game.vehicles){
      if(!this.canLift(v)) continue;
      const d = v.hookPoint(_v5).distanceToSquared(this.hook);
      if (d<dist) { best=v; dist=d; }
    }
    return best;
  }
  attach(v) {
    if (this.cargo || !this.canLift(v)) return;
    this.cargo = v; v.carriedBy = this; this.winch = 'hooked';
    if (v.parked) v.stolen=true;
    v.body.wakeUp();
    const A = _v1.copy(this.winchAttach).applyQuaternion(this.body.quaternion).add(this.body.position);
    v.hookPoint(this.hook);
    this.cableLen = clamp(this.hook.distanceTo(A),WINCH.minLoaded,WINCH.max);
    this.winchTarget = Math.min(9,this.cableLen);
    if (this.driver === game.player && !game.wanted.thefts.has(v)) {
      game.wanted.thefts.add(v); game.wanted.addHeat(40,1);
    }
    game.hud.message(`Zavesené: ${v.name} (${(v.body.mass / 1000).toFixed(1)} t)`, 2);
    game.audio.ui(500, 0.15, 'square', 0.1); game.audio.impact(this.hook, true);
  }
  release() {
    if (this.cargo) {
      this.cargo.hookPoint(this.hook); tv(this.cargo.body.velocity,this.hookVel);
      this.cargo.carriedBy = null; game.hud.message('Náklad uvoľnený', 1.5); }
    this.cargo = null; this.tension = 0; this.winch = 'retracting';
  }
  handleInput(inp) {
    if (inp.hit('KeyV')) this.camMode = this.camMode === 'chase' ? 'cockpit' : 'chase';
    if (inp.hit('KeyX')) this.flareQueue += 4;
    if (this.variant === 'heli') {
      if (inp.hit('KeyT')) this.toggleWinch();
      if (inp.hit('KeyB')) this.camMode = this.camMode === 'cargo' ? 'chase' : 'cargo';
      this.winchAxis = inp.axis('KeyK','KeyJ');
    }
  }
  toggleWinch() {
    if (this.winch === 'stowed' || this.winch === 'retracting') { this.winch = 'lowering'; this.winchTarget=WINCH.max;
      game.hud.message('Magnet zapnutý · B pohľad pod trup · J / K lano', 2); }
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
    if (this.hookMesh) {
      const visible = this.cableLen > .12 && !this.destroyed;
      this.hookMesh.visible = this.cableLine.visible = visible;
      if (visible) {
        const A = _v1.copy(this.winchAttach).applyQuaternion(this.renderQuat).add(this.renderPos);
        const H = this.cargo ? this.cargo.hookPoint(_v2,true) : _v2.copy(this.hook);
        this.hookMesh.position.copy(H);
        if(this.cargo) this.hookMesh.quaternion.copy(this.cargo.renderQuat);
        else this.hookMesh.quaternion.setFromUnitVectors(UP,_v3.subVectors(A,H).normalize());
        this.indicator.material = this.cargo ? MAT.lightGreen : this.winch==='lowering' ? MAT.lightBlue : MAT.lightRed;
        const top = _v4.set(0,.51,0).applyQuaternion(this.hookMesh.quaternion).add(H);
        const axis = _v3.subVectors(A,top);
        this.cableLine.position.lerpVectors(A,top,.5);
        this.cableLine.scale.y = axis.length();
        this.cableLine.quaternion.setFromUnitVectors(UP,axis.normalize());
      }
    }
    if (this.destroyed) { if (this.cargo) this.release(); return; }
    // prach pod rotormi
    if (this.rpm > 0.4 && this.radarAlt < 26 && this.body.position.y < 40) {
      const s = (1 - this.radarAlt / 26) * this.rpm * (0.4 + this.collective);
      game.effects.dust(_v1.set(this.renderPos.x, 0, this.renderPos.z), this.cfg.rotorR * 1.6, s * 2.2, dt);
    }
    const c = this.ctrl;
    this.updateMissiles(dt);
    this.rocketCooldown -= dt; this.gunCooldown -= dt; this.flareTimer -= dt;
    if (this.driver && this.driver!==game.player && c.fire && this.rocketCooldown <= 0 && this.rockets > 0) this.fireRockets();
    if (this.driver && c.fire2 && this.gunCooldown <= 0) this.fireChin();
    if (this.driver && c.hasAim) {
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
      const p = _v1.copy(pod).applyQuaternion(this.renderQuat).add(this.renderPos);
      const dir = _v2.set(0, -0.035, -1).normalize().applyQuaternion(this.renderQuat);
      if (this.ai && this.ctrl.hasAim) dir.copy(this.ctrl.aimPoint).sub(p).normalize();
      applySpread(dir, (this.ai ? this.ai.spread * 0.5 : 0.6) * DEG);
      game.projectiles.spawn('rocket', p, dir.multiplyScalar(230).add(tv(this.body.velocity, _v3)), { damage: 200, radius: 7, impulse: 14000, size: 0.9, team: this.team, owner: this.driver, ownerBody: this.body, grav: 0.12, life: 7, tracer: false });
      game.effects.flash(p, _v4.set(0, 0, -1).applyQuaternion(this.renderQuat), 1);
      game.audio.launch(p, 0.9, 0.7);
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
    let s = `<div class="vname">${this.name}</div>`;
    s += `Výška: <b>${Math.round(this.radarAlt)} m</b> &nbsp; Stúpanie: <b>${this.vs >= 0 ? '+' : ''}${this.vs.toFixed(1)} m/s</b>`;
    s += `<br>Rotor: <span class="gauge"><i style="width:${this.rpm * 100}%;background:${this.rpm < 0.98 ? '#ff8a3a' : '#6fdc5c'}"></i></span> ${Math.round(this.rpm * 100)} %${this.rpm < 0.98 && this.engineOn ? ' <span class="warn">ROZBEH</span>' : ''}`;
    s += `<br>Kolektív: <span class="gauge"><i style="width:${this.collective * 100}%"></i></span> ${Math.round(this.collective * 100)} %`;
    if (this.variant === 'heli') {
      const st = {stowed:'vypnutý',lowering:'hľadám auto',retracting:'navíjam',hooked:'pripojené'}[this.winch];
      s += `<br>Magnet [T] · <b>${st}</b> · B kamera`;
      if (this.winch !== 'stowed') s += `<br>Lano [J/K] · ${this.cableLen.toFixed(1)} m · ${(this.tension/1000).toFixed(1)} kN`;
      if (this.cargo) s += `<br>Náklad: <b>${this.cargo.name}</b> · ${(this.cargo.body.mass/1000).toFixed(1)} t`;
      else if(this.winch==='lowering'){
        const car = this.nearestCargo(32);
        if (car) s += `<br>${car.name} · magnet od strechy ${car.hookPoint(_v3).distanceTo(this.hook).toFixed(1)} m`;
      }
    }
    s += `<br>${this.weaponLabel} ∞ &nbsp; Rušičky: ${this.flares}`;
    return s;
  }
  onRespawn() {
    this.resetLock();this.missileCooldown=0;
    if (this.cargo) this.release();
    this.camMode='chase'; this.winchAxis=0; this.winchTarget=0; this.tension=0;
    this.rpm = 0; this.collective = 0; this.rockets = this.cfg.rockets; this.flares = 30; this.winch = 'stowed'; this.cargo = null; this.cableLen = 0; }
  rearm() { this.rockets = this.cfg.rockets; this.flares = 30; }
  onDestroyed() { if (this.cargo) this.release(); }
  removeExtra() { if (!this.cableLine) return; game.scene.remove(this.cableLine); game.scene.remove(this.hookMesh); disposeObject(this.cableLine); disposeObject(this.hookMesh); if (this.cargo) this.release(); }
  onShift(dx, dz) { this.hook.x += dx; this.hook.z += dz; }
}
