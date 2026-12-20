
// =====================================================================
//  STÍHAČKA „SOKOL“ – vlastný aerodynamický model
// =====================================================================
const AIR = {
  mass: 12000, S: 46, CL0: 0.12, CLa: 4.6, alphaStall: 30 * DEG, CD0: 0.024, K: 0.12,
  CDgear: 0.022, CDflaps: 0.035, CLflaps: 0.32, CYb: 1.6,
  thrustDry: 105000, thrustAB: 210000, pullG: 3.2, vMax: 448 / 3.6, qRef: 0.5 * 1.225 * 150 * 150,
};
const _jq = new THREE.Quaternion(), _jqi = new THREE.Quaternion();
const _jv = new THREE.Vector3(), _jF = new THREE.Vector3(), _jw = new THREE.Vector3();
const _cw = new CANNON.Vec3(), _cr = new CANNON.Vec3(), _cpv = new CANNON.Vec3(), _cF = new CANNON.Vec3();
const _jgF = new CANNON.Vec3(), _jgR = new CANNON.Vec3(), _jgU = new CANNON.Vec3(), _jgFw = new CANNON.Vec3(), _jgRt = new CANNON.Vec3();

class Aircraft extends Vehicle {
  constructor(...args){
    super(...args);
    this.weapons=AIR_WEAPONS;
    this.missileCooldown=0;
    this.missileSide=1;
    this.resetLock();
  }
  get guided(){return this.weaponIndex===1;}
  get hasGuidance(){return this.guided && this.locked && !!this.lockTarget && !this.lockTarget.destroyed;}
  resetLock(){this.lockTarget=null;this.lockTime=0;this.locked=false;}
  updateMissiles(dt){
    this.missileCooldown=Math.max(0,this.missileCooldown-dt);
    if(this.driver!==game.player)return;
    if(this.guided)this.updateLock(dt);
    if(this.ctrl.fire)this.launchMissile();
  }
  launchMissile() {
    if(this.missileCooldown>0)return;
    if(this.driver===game.player && this.weaponIndex===0)return;
    this.missileCooldown=2;
    this.missileSide=-this.missileSide;
    const p=(this.rocketPods?_v1.copy(this.rocketPods[this.missileSide>0?1:0]):
      _v1.set(this.missileSide*3.6,-.5,1.2)).applyQuaternion(this.renderQuat).add(this.renderPos);
    if(this.driver===game.player && !this.hasGuidance){
      // Rovnaký bod ako značka osi v leteckom HUD. Pohľad kamery je nezávislý.
      const velocity=this.sightPoint(_v2).sub(p).setLength(520);
      game.projectiles.spawn('rocket',p,velocity,{damage:200,radius:7,impulse:14000,size:.9,
        team:this.team,owner:this.driver,ownerBody:this.body,grav:0,life:7,tracer:false});
      game.audio.launch(p,1.6,1);
      if(this.driver===game.player)game.wanted.onPlayerShot(p);
      return;
    }
    const v = _v2.set(0, -3, -25).applyQuaternion(this.renderQuat).add(tv(this.body.velocity, _v3));
    const target = this.locked && this.lockTarget ? this.lockTarget : null;
    game.projectiles.fireMissile(p, v, target, this.team, this.driver, this.body);
    if (this.driver === game.player) game.wanted.onPlayerShot(p);
  }
  // zameriavanie cieľa v kuželi pred lietadlom
  sightPoint(out){return out.set(0,0,-2000).applyQuaternion(this.renderQuat).add(this.renderPos);}
  updateLock(dt) {
    const fwd = _v1.set(0, 0, -1).applyQuaternion(this.renderQuat);
    let best = null, bestA = 22 * DEG;
    for (const v of game.vehicles) {
      if (v === this || v === this.cargo || v.destroyed) continue;
      const tp = v.getAimPos(_v2).sub(this.renderPos);
      const d = tp.length();
      if (d < 150 || d > 4500) continue;
      const a = Math.acos(clamp(tp.dot(fwd) / d, -1, 1));
      // preferuj nepriateľov
      const ang = v.ai ? a * 0.6 : a;
      if (ang < bestA) { bestA = ang; best = v; }
    }
    // Živé lietadlá majú prednosť pred odstavenými strojmi na letisku.
    let rank=Infinity;
    for(const remote of MP.peers.values()){
      if(remote.destroyed)continue;
      const tp=remote.getAimPos(_v2).sub(this.renderPos),d=tp.length();
      if(d<40||d>4500)continue;
      const a=Math.acos(clamp(tp.dot(fwd)/d,-1,1));
      if(a>22*DEG)continue;
      const score=a+(['jet','heli','attack'].includes(remote.veh.t)?0:1)-(remote===this.lockTarget ? .03 : 0);
      if(score>=rank)continue;
      const hit=physRay(this.renderPos,remote.getAimPos(_v3),MASK_SHOT,this.body);
      if(hit&&hit.dist<d-4)continue;
      rank=score;best=remote;
    }
    if (best !== this.lockTarget) { this.lockTarget = best; this.lockTime = 0; this.locked = false; }
    if (best) {
      this.lockTime += dt;
      if (!this.locked && this.lockTime > 1.5) { this.locked = true; }
    }
  }
}

function jetGear(){
  return [
      { x: 0, z: -4.6, attach: -0.4, len: 1.6, k: 85000, c: 16000, mu: 0.85, nose: true, comp: 0, contact: false, prevComp: 0 },
      { x: -1.7, z: 0.9, attach: -0.4, len: 1.6, k: 230000, c: 42000, mu: 0.9, nose: false, comp: 0, contact: false, prevComp: 0 },
      { x: 1.7, z: 0.9, attach: -0.4, len: 1.6, k: 230000, c: 42000, mu: 0.9, nose: false, comp: 0, contact: false, prevComp: 0 },
  ];
}

class Jet extends Aircraft {
  constructor(ax, az, rot, respawnable = true, enemy = false) {
    super('jet', ax, az, rot, respawnable);
    this.enemyModel = enemy;
    this.maxHealth = 380; this.health = this.maxHealth;
    this.crashThreshold = 4; this.crashFactor = 40;
    this.soundKind = 'jet'; this.explodeSize = 2;
    this.hookY = 1.4; this.aimOffsetY = 0;
    this.exitOffsets = [new THREE.Vector3(-4.0, -0.5, -2.0), new THREE.Vector3(4.0, -0.5, -2.0), new THREE.Vector3(0, 3.0, -2.5)];
    this.throttle = 0; this.thrust = 0; this.gearDown = true; this.gearPos = 1; this.flaps = 0; this.flapsTarget = 0;
    this.alpha = 0; this.beta = 0; this.gLoad = 1; this.alphaTrim = 0; this.stalled = false;
    this.lastVel = new THREE.Vector3(); this.airborne = false;
    this.gunCooldown = 0; this.ammo = 600; this.missiles = 6; this.flares = 40; this.flareQueue = 0; this.flareTimer = 0;
    this.tracerPhase=false;
    this.camMode = 'chase';
    this.stick = { p: 0, r: 0 };
    this.bankAssist = this.pedal = false; this.aileron = 0;
    this.gear = jetGear();
    this.buildModel(enemy);
    const body = new CANNON.Body({ mass: AIR.mass, material: game.pmat.vehicle, collisionFilterGroup: CG.VEHICLE, collisionFilterMask: MASK_ALL });
    body.addShape(new CANNON.Box(new CANNON.Vec3(0.85, 0.72, 5.6)), new CANNON.Vec3(0, 0, -1.6));
    body.addShape(new CANNON.Box(new CANNON.Vec3(0.6, 0.4, 1.9)), new CANNON.Vec3(0, 0.3, 5.6));
    body.addShape(new CANNON.Box(new CANNON.Vec3(5.3, 0.12, 1.7)), new CANNON.Vec3(0, -0.1, 1.2));
    body.addShape(new CANNON.Box(new CANNON.Vec3(0.08, 1.2, 1.1)), new CANNON.Vec3(0, 1.6, 5.8));
    body.position.y = 1.85;
    body.angularDamping = 0; body.linearDamping = 0;
    this.defaultAngDamp = 0; this.defaultLinDamp = 0;
    // zotrvačnosť – realistickejšie rozloženie (dlhý trup)
    this.initBody(body);
    body.inertia.set(AIR.mass * 8, AIR.mass * 9.5, AIR.mass * 1.6);
    body.updateMassProperties = () => {}; // necháme ručne nastavenú
    body.invInertia.set(1 / body.inertia.x, 1 / body.inertia.y, 1 / body.inertia.z);
    body.updateInertiaWorld(true);
  }
  fixedUpdate(dt) {
    const b = this.body, c = this.ctrl;
    const dead = this.destroyed;
    const onGround = this.gear.some(g => g.contact);
    // Pomalé rolovanie z hangára. Regulátor riadi iba ťah, žiadny posun polohy.
    const pilot = !dead && this.driver === game.player;
    const drive = pilot ? c.throttle : 0;
    if (!onGround || drive || c.thrUp || c.thrDown || c.brake || !this.driver) this.taxi = false;
    // plyn
    if (!dead && this.driver) {
      if (this.taxi) this.throttle = clamp(.045 + .103 * (7.5 - this.speed), 0, .34);
      else if (drive > 0) this.throttle = Math.min(1, this.throttle + dt * .65);
      else if (drive < 0) this.throttle = onGround ? 0 : Math.max(0, this.throttle - dt);
      else if (onGround && this.pedal && !c.thrUp) this.throttle = approach(this.throttle, 0, dt * 1.6);
      else if (c.collective !== null) this.throttle = c.collective;
      else { if (c.thrUp) this.throttle = Math.min(1, this.throttle + dt * 0.55); if (c.thrDown) this.throttle = Math.max(0, this.throttle - dt * 0.55); }
    }
    // Po pustení W na dráhe motor prejde na voľnobeh. Vo vzduchu drží nastavený ťah.
    if (drive) this.pedal = true;
    else if (c.thrUp || this.taxi || !pilot) this.pedal = false;
    if (onGround && c.brake && pilot) this.throttle = 0;
    const thrTarget = dead || !this.driver ? 0 : this.throttle;
    const tgt = thrTarget <= 0.9 ? AIR.thrustDry * thrTarget / 0.9 : AIR.thrustDry + (AIR.thrustAB - AIR.thrustDry) * (thrTarget - 0.9) / 0.1;
    const idle = onGround && (c.brake || (this.pedal && drive <= 0));
    // na zemi pôvodný ťah a nábeh (rolovanie, brzdenie a cúvanie ako predtým), vo vzduchu silnejší motor
    const tgtA = onGround ? tgt * 80000 / AIR.thrustDry : tgt;
    this.thrust = approach(this.thrust, tgtA, dt * (tgtA > this.thrust ? (onGround ? 45000 : 120000) : idle ? 220000 : 60000));
    this.flaps = approach(this.flaps, this.flapsTarget, dt * 0.4);
    this.gearPos = approach(this.gearPos, this.gearDown ? 1 : 0, dt * 0.4);
    _jq.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
    _jqi.copy(_jq).invert();
    const vB = _jv.set(b.velocity.x, b.velocity.y, b.velocity.z).applyQuaternion(_jqi);
    const V = vB.length();
    const alt = b.position.y;
    const rho = 1.225 * Math.exp(-Math.max(0, alt) / 8500);
    const qd = 0.5 * rho * V * V;
    let alpha = 0, beta = 0;
    if (V > 2 && (!onGround || vB.z < 0)) { alpha = Math.atan2(-vB.y, -vB.z); beta = Math.asin(clamp(vB.x / V, -1, 1)); }
    this.alpha = alpha; this.beta = beta;
    // súčiniteľ vztlaku s pádom
    const aStall = AIR.alphaStall - this.flaps * 2 * DEG;
    const clFl = AIR.CLflaps * this.flaps;
    let CL;
    const aNegStall = -20 * DEG;
    if (alpha > aStall) {
      const CLs = AIR.CL0 + clFl + AIR.CLa * aStall;
      const over = alpha - aStall;
      CL = over < 14 * DEG ? CLs * (1 - 0.5 * over / (14 * DEG)) : Math.max(0.15, CLs * 0.5 * Math.cos(over - 14 * DEG) * 1.1 * Math.sin(2 * alpha) / Math.sin(2 * (aStall + 14 * DEG)));
      this.stalled = true;
    } else if (alpha < aNegStall) {
      const CLs = AIR.CL0 + clFl + AIR.CLa * aNegStall;
      CL = CLs * (1 - 0.5 * clamp((aNegStall - alpha) / (14 * DEG), 0, 1.4));
      this.stalled = true;
    } else { CL = AIR.CL0 + clFl + AIR.CLa * alpha; this.stalled = false; }
    const mach = V / 340;
    // Vplyv blízkosti dráhy na indukovaný odpor (výška krídla / rozpätie).
    const hSpan = 16 * Math.max(.25,alt) / 10.6;
    const groundEffect = hSpan*hSpan / (1 + hSpan*hSpan);
    let CD = AIR.CD0 + groundEffect * AIR.K * CL * CL + AIR.CDgear * this.gearPos + AIR.CDflaps * this.flaps;
    if (this.stalled) CD += 0.9 * Math.sin(Math.abs(alpha)) ** 2;
    if (mach > 0.85) CD += 0.12 * (mach - 0.85) * (mach - 0.85) * 10;
    if (dead) CD += 0.15;
    // brzdiace klapky pri brzdení na zemi
    if (c.brake && onGround) CD += 0.09;
    // brzdenie na zemi (S alebo R): krídlo prestane niesť (kolesá tlačia plnou váhou) a pridá sa aerodynamická brzda
    if (onGround && pilot && (c.brake || drive < 0)) { CL *= 0.15; CD += 0.3; }
    if (pilot && !onGround && (c.brake || drive < 0)) CD += .058; // aerodynamická brzda
    // sily v súradniciach lietadla
    _jF.set(0, 0, 0);
    if (V > 2) {
      const d = _v1.copy(vB).divideScalar(V);
      const Ldir = _v2.set(1, 0, 0).cross(d);
      if (Ldir.lengthSq() > 1e-6) { Ldir.normalize(); _jF.addScaledVector(Ldir, qd * AIR.S * CL); }
      _jF.addScaledVector(d, -qd * AIR.S * CD);
      _jF.x += -qd * AIR.S * AIR.CYb * 0.25 * beta;
    }
    // obmedzovač rýchlosti 448 km/h: ťah sa pred limitom stiahne, nad limitom brzdí silný odpor (aj v strmhlavom lete)
    const vOver = V - AIR.vMax;
    _jF.z -= this.thrust * clamp(-vOver / 14, 0, 1);
    if (vOver > 0 && V > 1) _jF.addScaledVector(_v1.copy(vB).divideScalar(V), -AIR.mass * Math.min(30, vOver * 3));
    // Arkádové vybratie: pri potiahnutí (↓) pomôže navyše až ~3 g kolmo na smer letu, bez odporu,
    // aby lietadlo nízko nad zemou rýchlo prestalo klesať a „chytilo“ stúpanie.
    const pull = this.airborne && !dead && pilot ? clamp(c.pitch, 0, 1) : 0;
    if (pull > 0 && V > 20) {
      const Lp = _v2.set(1, 0, 0).cross(_v1.copy(vB).divideScalar(V));
      if (Lp.lengthSq() > 1e-6) _jF.addScaledVector(Lp.normalize(), AIR.mass * GRAVITY * AIR.pullG * pull * clamp((V - 20) / 50, 0, 1));
    }
    const Fw = _jF.applyQuaternion(_jq);
    b.applyForce(_cF.set(Fw.x, Fw.y, Fw.z));
    // preťaženie (merané akcelerometrom)
    const accel = _jw.set(b.velocity.x - this.lastVel.x, b.velocity.y - this.lastVel.y, b.velocity.z - this.lastVel.z).divideScalar(dt);
    accel.y += GRAVITY;
    const upW = _v3.set(0, 1, 0).applyQuaternion(_jq);
    this.gLoad = smooth(this.gLoad, accel.dot(upW) / GRAVITY, 6, dt);
    this.lastVel.set(b.velocity.x, b.velocity.y, b.velocity.z);
    // --- momenty: riadiace plochy úmerné dynamickému tlaku ---
    const qn = qd / AIR.qRef;
    const eff = Math.min(qn, 2.6);
    const sq = Math.sqrt(eff);
    // Arkádová ovládateľnosť: kormidlá majú aj pri nízkej rýchlosti aspoň ~45 % účinku (inak pri 80 m/s len ~28 %).
    const effC = this.airborne ? clamp(qn, .45, 2.6) : eff, sqC = Math.sqrt(effC);
    const wB = _v4.set(b.angularVelocity.x, b.angularVelocity.y, b.angularVelocity.z).applyQuaternion(_jqi);
    // Klávesy držia cieľový náklon, myš naďalej ovláda krídelká priamo.
    const turn = pilot && !onGround ? c.steer : 0;
    // Šípky ←/→ = plynulý obrat okolo pozdĺžnej osi (aj 360°), A/D = koordinovaná zákruta s držaním výšky.
    if (onGround || !pilot || c.bank || Math.abs(c.roll) > .025) this.bankAssist = false;
    else if (turn) this.bankAssist = true;
    const pitchIn = dead ? 0.3 : clamp(c.pitch, -1, 1);
    let rollIn = dead ? .4 : onGround ? 0 : c.roll;
    let load = 1;
    if (this.bankAssist) {
      const bank = Math.atan2(-2 * (_jq.x*_jq.y + _jq.w*_jq.z), upW.y);
      const target = clamp(35 * turn, -35, 35) * DEG; // A/D: mierna koordinovaná zákruta
      rollIn = clamp((target - bank) * .9 + .3 * wB.z, -.45, .45);
      // V zatáčke časť vztlaku mení smer letu. Zvyšok má udržať výšku.
      load = 1 / Math.max(.3, Math.cos(bank)) + clamp(-b.velocity.y / 20, -.3, .8); // drží výšku v zákrute
    }
    this.aileron = rollIn;
    const yawIn = dead ? 0 : clamp(c.yaw + .2 * turn, -1, 1);
    // automatické vyváženie na 1G a obmedzovač preťaženia (FCS)
    const W = AIR.mass * GRAVITY;
    this.airborne = !onGround && alt > 3;
    let trimT = 0;
    if (qd > 200 && this.airborne) trimT = clamp((load * W / (qd * AIR.S) - AIR.CL0 - clFl) / AIR.CLa, -2 * DEG, 16 * DEG);
    this.alphaTrim = approach(this.alphaTrim, trimT, dt * 10 * DEG);
    const aG = qd > 50 ? clamp((9 * W / (qd * AIR.S) - AIR.CL0 - clFl) / AIR.CLa, 6 * DEG, 27 * DEG) : 27 * DEG;
    const aGn = qd > 50 ? clamp(-(3 * W / (qd * AIR.S) + AIR.CL0) / AIR.CLa, -12 * DEG, -2 * DEG) : -12 * DEG;
    // Obmedzovač uhla nábehu: plné potiahnutie drží lietadlo tesne pod pádom, k pádu dôjde len pri naozaj malej rýchlosti.
    const aMax = AIR.alphaStall - this.flaps * 2 * DEG - 5 * DEG;
    const aCmd = Math.min(aMax, pitchIn >= 0 ? this.alphaTrim + pitchIn * (Math.min(aG, aMax) - this.alphaTrim) : this.alphaTrim + (-pitchIn) * (aGn - this.alphaTrim));
    // pri zemi: výškovka mení postoj priamo (rotácia pri vzlete)
    this.aInt = this.airborne && !dead ? clamp((this.aInt || 0) + (aCmd - alpha) * dt * 3, -.15, .15) : 0; // bez trvalej odchýlky v zákrute
    let wxDot = effC * 60 * (aCmd - alpha + this.aInt) - sqC * 11.5 * wB.x; // svižná výškovka (↑/↓)
    if (onGround) wxDot = Math.max(eff, .3) * 7 * pitchIn - 2.5 * wB.x * Math.max(sq, .55);
    // krídelká
    // krídelká ako riadenie uhlovej rýchlosti: plná výchylka ~240°/s
    let wzDot = this.airborne ? Math.min(1, effC * 1.6) * 10 * (-rollIn * 4.2 - wB.z) : -eff * 13 * rollIn - sq * 4.2 * wB.z;
    if (this.stalled && this.airborne) wzDot += (Math.random() - 0.5) * 2 * Math.min(1, V / 40);
    // smerovka + stabilita v smere (weathervane)
    let wyDot = -effC * 5 * yawIn - eff * 7 * beta - sqC * 2.4 * wB.y;
    if (onGround) wyDot = -eff * 3.2 * yawIn - (sq * 1.5 + (yawIn ? .2 : 2.8)) * wB.y;
    wB.x += wxDot * dt; wB.y += wyDot * dt; wB.z += wzDot * dt;
    // na zemi nech prevládne podvozok (bez náklonu)
    const wW = wB.applyQuaternion(_jq);
    b.angularVelocity.set(wW.x, wW.y, wW.z);
    // --- podvozok ---
    this.updateGear(dt, drive);
    // ochrana proti tunelovaniu pri vysokej rýchlosti
    const sp = b.velocity.length();
    if (sp > 40) {
      _v1.set(b.position.x, b.position.y, b.position.z);
      _v2.copy(_v1).addScaledVector(_v3.set(b.velocity.x, b.velocity.y, b.velocity.z), dt * 1.5);
      const hit = physRay(_v1, _v2, MASK_WORLD | CG.VEHICLE, b);
      if (hit && !(hit.body.userData && hit.body.userData.kind === 'ground' && this.gearPos > 0.95 && Math.abs(b.velocity.y) < 9 && _v3.set(0, 1, 0).applyQuaternion(_jq).y > 0.55)) {
        if (!this.destroyed) { this.damage(sp * 10, null, 'neutral'); }
      }
    }
  }
  updateGear(dt, drive) {
    const b = this.body, c = this.ctrl;
    const q = b.quaternion;
    const up = _jgU.set(0, 1, 0); q.vmult(up, up);
    const fwd = _jgFw.set(0, 0, -1); q.vmult(fwd, fwd);
    const right = _jgRt.set(1, 0, 0); q.vmult(right, right);
    const usable = this.gearPos > 0.95 && !this.destroyed;
    let hardHit = 0;
    const sp = Math.max(0.1, b.velocity.length());
    for (const g of this.gear) {
      g.contact = false;
      if (!usable) { g.comp = 0; continue; }
      _cr.set(g.x, g.attach, g.z); q.vmult(_cr, _cw); _cw.vadd(b.position, _cw);
      _v1.set(_cw.x, _cw.y, _cw.z);
      _v2.set(_cw.x - up.x * g.len, _cw.y - up.y * g.len, _cw.z - up.z * g.len);
      const hit = physRay(_v1, _v2, MASK_WORLD | CG.VEHICLE | CG.PROP, b);
      if (!hit) { g.comp = 0; g.prevComp = 0; continue; }
      g.contact = true;
      const comp = g.len - hit.dist;
      _cr.set(_cw.x - b.position.x, _cw.y - b.position.y, _cw.z - b.position.z);
      b.getVelocityAtWorldPoint(_cw, _cpv);
      // Náraz a tlmenie závisia od približovania k povrchu. Pri zdvihnutom
      // nose by os trupu započítala do nárazu aj rýchlosť pozdĺž dráhy.
      const vUp = _cpv.dot(hit.normal);
      // tvrdé pristátie
      if (g.prevComp === 0 && vUp < -7 && !this.destroyed) hardHit = Math.max(hardHit, -vUp); // tolerantnejšie dosadnutie (predtým 4,2 m/s)
      let fs = g.k * comp - g.c * vUp;
      if (comp > 0.75) fs += (comp - 0.75) * g.k * 6;
      if (fs < 0) fs = 0;
      g.comp = comp; g.prevComp = comp;
      // kolesá: valivý odpor, brzdy, bočné trenie, riadenie predného kolesa
      let wf = fwd, wr = right;
      const fwdN = _jgF.set(fwd.x, fwd.y, fwd.z), rightN = _jgR.set(right.x, right.y, right.z);
      if (g.nose) {
        const steer = clamp(c.yaw + c.steer, -1, 1) * .50 / (1 + (sp / 15) ** 2);
        this.noseSteer = steer;
        const cs = Math.cos(steer), sn = Math.sin(steer);
        fwdN.set(fwd.x * cs + right.x * sn, fwd.y * cs + right.y * sn, fwd.z * cs + right.z * sn);
        rightN.set(right.x * cs - fwd.x * sn, right.y * cs - fwd.y * sn, right.z * cs - fwd.z * sn);
      }
      wf = fwdN; wr = rightN;
      const vf = _cpv.dot(wf), vl = _cpv.dot(wr);
      const mShare = b.mass * (g.nose ? 0.15 : 0.425);
      // Asistované cúvanie pôsobí iba cez zaťažené hlavné kolesá.
      const reverse = !g.nose && drive < 0 && !c.brake && vf <= .25;
      const braking = !g.nose && (c.brake || !this.driver || drive * vf < -.25);
      const mu = braking ? clamp(1.85 - .036 * Math.abs(vf), 1.25, 1.6) : this.pedal && !drive ? .07 : .025; // brzdy kolies (dráha o 40 % kratšia, predtým 0,78)
      const fl = reverse ? clamp((-5 - vf) * mShare * 1.8, -.3 * fs, .3 * fs)
                         : clamp(-vf * mShare / dt * .5, -mu * fs, mu * fs);
      let fa = -vl * mShare / dt * 0.5;
      // Trecia elipsa: pri brzdení ostáva menej priľnavosti na zatáčanie.
      const lateral = g.mu * fs * Math.sqrt(Math.max(0, 1 - (fl / Math.max(1, g.mu * fs)) ** 2));
      fa = clamp(fa,-lateral,lateral);
      _cF.set(up.x * fs + wf.x * fl + wr.x * fa, up.y * fs + wf.y * fl + wr.y * fa, up.z * fs + wf.z * fl + wr.z * fa);
      b.applyForce(_cF, _cr);
    }
    // tvrdé pristátie – vyhodnotené až po výpočte síl
    if (hardHit > 0) {
      this.damage(hardHit > 14 ? 9999 : (hardHit - 7) * 45, null, 'neutral');
      game.effects.shakeAt(this.renderPos, 0.3);
    }
  }
  update(dt, alpha) {
    this.interpolate(alpha);
    this.commonUpdate(dt);
    for (const {s,flap,aileron,tail} of this.controls) {
      flap.rotation.x = .52 * this.flaps;
      aileron.rotation.x = approach(aileron.rotation.x,-s*.34*this.aileron,dt*2);
      tail.rotation.x = approach(tail.rotation.x,-.32*this.ctrl.pitch,dt*1.65);
    }
    // podvozok – animácia
    for (let i = 0; i < this.gear.length; i++) {
      const g = this.gear[i], m = this.gearMeshes[i];
      m.visible = this.gearPos > 0.02;
      if (g.nose) m.rotation.y = g.contact ? -(this.noseSteer || 0) : 0;
      m.rotation.x = (1 - this.gearPos) * (g.nose ? 1.5 : -1.5);
      const ext = g.contact ? clamp(g.len - g.comp - 0.35, 0.3, 1.3) : g.len - 0.35;
      m.userData.wheel.position.y = -ext + 0.05; m.userData.strut.scale.y = ext; m.userData.strut.position.y = -ext / 2;
      if (g.contact) m.userData.wheel.rotation.x -= this.body.velocity.length() * dt / 0.36;
    }
    // plameň
    const ab = clamp((this.thrust - AIR.thrustDry) / (AIR.thrustAB - AIR.thrustDry), 0, 1);
    for (let i = 0; i < this.flames.length; i++) {
      const f = this.flames[i];
      if (i % 2 === 0) { f.material.opacity = ab * rand(0.6, 0.85); f.scale.set(1, 1, ab * rand(0.85, 1.15) + 0.001); f.visible = ab > 0.02; }
      else f.material.opacity = Math.max(ab, clamp(this.thrust / AIR.thrustDry, 0, 1) * 0.25) * 0.9;
    }
    if (this.destroyed) return;
    // kondenzačné stopy z koncov krídel
    const V = this.body.velocity.length();
    if ((this.gLoad > 4.5 || (Math.abs(this.alpha) > 13 * DEG && V > 90)) && this.airborne) {
      const k = clamp((this.gLoad - 4.5) / 3, 0.2, 1);
      for (const s of [-1, 1]) {
        const p = _v1.set(s * 5.8, -0.05, 2.3).applyQuaternion(this.renderQuat).add(this.renderPos);
        game.effects.smoke.emit(p.x, p.y, p.z, 0, 0, 0, rand(0.6, 1.2), 0.35, 1.2, 0.95, 0.96, 1, 0.6 * k, 0, 0);
      }
    }
    // dym z motora pri plnom ťahu nízko
    // zbrane a ovládanie (len hráč – AI nastavuje priamo ctrl)
    const c = this.ctrl;
    this.gunCooldown -= dt; this.updateMissiles(dt); this.flareTimer -= dt;
    if (this.driver && (this.driver===game.player ? c.fire2 : c.fire) && this.gunCooldown <= 0) {
      const cannon=!!this.ai;
      this.gunCooldown = cannon?1/18:1/25;
      this.tracerPhase=!this.tracerPhase;
      const mp = this.gunMuzzle.getWorldPosition(new THREE.Vector3());
      const dir = _v2.set(0, 0.008, -1).normalize().applyQuaternion(this.renderQuat);
      applySpread(dir, (this.ai ? this.ai.spread : 0.25) * DEG);
      const vel = dir.multiplyScalar(1050).add(tv(this.body.velocity, _v4));
      game.projectiles.spawn('bullet', mp, vel, { damage: cannon?34:18, team: this.team, owner: this.driver, ownerBody: this.body, tracer: this.tracerPhase, thick: cannon ? .09 : .055, grav: 0.2, life: 2.2 });
      game.effects.flash(mp, _v4.set(0, 0, -1).applyQuaternion(this.renderQuat), 0.9);
      game.audio.shot(mp, cannon?'heavy':'rifle');
      if (this.driver === game.player) game.wanted.onPlayerShot(mp);
    }
    if (this.flareQueue > 0 && this.flareTimer <= 0 && this.flares > 0) {
      this.flareQueue--; this.flares--; this.flareTimer = 0.12;
      const p = _v1.set(0, -0.6, 5).applyQuaternion(this.renderQuat).add(this.renderPos);
      const v = _v2.set(rand(-1, 1) * 18, -10, 12).applyQuaternion(this.renderQuat).add(tv(this.body.velocity, _v3).multiplyScalar(0.9));
      game.projectiles.dropFlare(p, v, this.team);
    }
    this.updateEngineSound(clamp(this.thrust / AIR.thrustDry, 0, 1) * 0.8 + 0.2, this.throttle, ab);
  }
  // ovládanie viazané na udalosti (hráč)
  handleInput(inp) {
    if (inp.hit('KeyB') && this.gear.some(g=>g.contact) && this.speed<13) {
      this.taxi = !this.taxi;
      this.throttle = 0;
    }
    if (inp.hit('KeyG')) {
      if (this.gearDown && this.gear.some((g) => g.contact)) game.hud.message('Podvozok nemožno zasunúť na zemi', 1.5);
      else { this.gearDown = !this.gearDown; game.hud.message(this.gearDown ? 'Podvozok VYSUNUTÝ' : 'Podvozok ZASUNUTÝ', 1.2); game.audio.ui(320, 0.2, 'sawtooth', 0.05); }
    }
    if (inp.hit('KeyZ')) { this.flapsTarget = this.flapsTarget > 0.5 ? 0 : 1; game.hud.message(this.flapsTarget ? 'Klapky VYSUNUTÉ' : 'Klapky ZASUNUTÉ', 1.2); }
    if (inp.hit('KeyX')) this.flareQueue += 4;
    if (inp.hit('KeyV')) {
      this.camMode=this.camMode==='chase'?'cockpit':'chase';
      this.stick.p=this.stick.r=0;
      game.cameraRig.flPitch=game.cameraRig.flYaw=0;
    }
  }
  hudInfo() {
    let s = `<div class="vname">${this.name}</div>`;
    s += `Plyn: <span class="gauge"><i style="width:${this.throttle * 100}%;background:${this.throttle > 0.9 ? '#ff8a3a' : '#f5c542'}"></i></span> ${Math.round(this.throttle * 100)} %${this.throttle > 0.9 ? ' <b style="color:#ff8a3a">PS</b>' : ''}`;
    s += `<br>Podvozok: <b>${this.gearPos > 0.98 ? 'VON' : this.gearPos < 0.02 ? 'ZASUNUTÝ' : 'POHYB'}</b> &nbsp; Klapky: <b>${Math.round(this.flaps * 100)} %</b>`;
    s += `<br>${this.weaponLabel} ∞ &nbsp; Rušičky: ${this.flares}`;
    if (this.gear.some(g => g.contact)) {
      const z = game.world.absZ(this.body.position.z);
      if (Math.abs(z-RUNWAY.z)<RUNWAY.w/2 && game.world.absX(this.body.position.x)>=RUNWAY.x0 && game.world.absX(this.body.position.x)<=RUNWAY.x1) {
        const vr = Math.ceil(3.6 * Math.sqrt(2*AIR.mass*GRAVITY / (1.225*AIR.S*(AIR.CL0+AIR.CLa*11*DEG+AIR.CLflaps*this.flaps))) * 1.1);
        s += `<br>Vzlet · Z klapky · ${this.speed*3.6 >= vr ? '<b>↓ ZDVIHNI NOS</b>' : 'rotácia pri '+vr+' km/h'}`;
      } else if (this.speed<13) s += this.taxi ? '<br><b>ROLOVANIE</b> · A / D smer · R brzda' : '<br>W / S · vpred / vzad · A / D · smer · B · rolovanie';
      if (this.ctrl.brake) s += '<br><span class="warn">BRZDY</span>';
      else if (this.ctrl.throttle < 0) s += this.forward(_v1).dot(this.body.velocity) > .25 ? '<br>BRZDY' : '<br>CÚVANIE';
    } else if (this.ctrl.brake || this.ctrl.throttle < 0) s += '<br>VZDUŠNÁ BRZDA';
    s += `<br><small>V – ${this.camMode === 'chase' ? 'kokpit' : 'vonkajšia kamera'}</small>`;
    return s;
  }
  onRespawn() {
    this.bankAssist = this.pedal = false; this.aileron = 0;
    this.taxi = false; this.noseSteer = 0; this.alphaTrim = 0;
    this.throttle = 0; this.thrust = 0; this.gearDown = true; this.gearPos = 1; this.flaps = 0; this.flapsTarget = 0;
    this.ammo = 600; this.missiles = 6; this.flares = 40; this.resetLock(); this.missileCooldown=0;
    for (const m of this.pylonMeshes) m.visible = true;
    this.lastVel.set(0, 0, 0);
  }
  rearm() { this.ammo = 600; this.missiles = 6; this.flares = 40; for (const m of this.pylonMeshes) m.visible = true; }
}
