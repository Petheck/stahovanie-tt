
// =====================================================================
//  AI – vojaci (stavový automat), vodiči a piloti (PID), systém hľadanosti
// =====================================================================
function playerTarget() {
  const p = game.player;
  if (!p || p.dead) return null;
  return p.inVehicle || p;
}
function targetPos(t, out) {
  if (t.isVehicle) return t.getAimPos(out);
  return out.set(t.body.position.x, t.body.position.y + 0.3, t.body.position.z);
}
function hasLOS(from, to, ignore, ignore2) {
  const hit = physRay(from, to, MASK_WORLD, ignore, ignore2);
  return !hit || hit.dist > from.distanceTo(to) - 1.5;
}
class PID {
  constructor(kp, ki, kd, imax = 1) { this.kp = kp; this.ki = ki; this.kd = kd; this.imax = imax; this.i = 0; this.prev = null; }
  update(err, dt) {
    this.i = clamp(this.i + err * dt, -this.imax, this.imax);
    const d = this.prev === null ? 0 : (err - this.prev) / dt;
    this.prev = err;
    return this.kp * err + this.ki * this.i + this.kd * d;
  }
}

// ---------------------------------------------------------------- vojak
class Soldier extends Character {
  constructor(patrol, slot) {
    const pts = patrol.pts;
    const start = pts[slot % pts.length];
    super(true, start[0] + rand(-2, 2), start[1] + rand(-2, 2));
    this.patrol = patrol; this.slot = slot;
    this.wp = (slot + 1) % pts.length; this.waitT = rand(0, 3);
    this.health = this.maxHealth = 80;
    this.state = 'patrol'; this.stateT = 0;
    this.seen = false; this.seeT = 0; this.lostT = 0;
    this.lastSeen = new THREE.Vector3(); this.alertPos = new THREE.Vector3();
    this.thinkT = rand(0, 0.2);
    this.fireT = rand(0.5, 1.5); this.burst = 0; this.strafe = rand(-1, 1);
    this.desired = new THREE.Vector3();
    this.yaw = rand(0, 6.28);
  }
  hear(pos, radius) {
    if (this.dead) return;
    const d = this.body.position.distanceTo(pos);
    if (d < radius && (this.state === 'patrol' || this.state === 'search')) { this.state = 'suspicious'; this.stateT = 0; this.alertPos.copy(pos); }
  }
  onDamaged(amount, source) {
    if (source === game.player || (source && source.driver === game.player)) {
      this.state = 'attack'; this.stateT = 0; this.lostT = 0;
      if (game.player && !game.player.dead) this.lastSeen.copy(tv(game.player.body.position, _v1));
      game.wanted.addHeat(10, 1);
    }
  }
  onDeath(source) {
    const byPlayer = source === game.player || (source && (source.driver === game.player || source === game.player.inVehicle));
    if (byPlayer) game.wanted.onSoldierKilled(this);
    game.audio.ui(140, 0.25, 'sawtooth', 0.04);
  }
  perceive() {
    const t = playerTarget();
    this.seen = false;
    if (!t) return;
    const tp = targetPos(t, _v1);
    const p = this.body.position;
    const eye = _v2.set(p.x, p.y + 0.7, p.z);
    const d = eye.distanceTo(tp);
    const stars = game.wanted.stars;
    const range = stars > 0 ? 190 : 95;
    if (d > range) return;
    const dx = tp.x - p.x, dz = tp.z - p.z;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const cos = (dx * fx + dz * fz) / Math.max(0.1, Math.hypot(dx, dz));
    const fov = this.state === 'attack' || this.state === 'search' ? -0.2 : 0.42;
    if (cos < fov && d > 10) return;
    if (!hasLOS(eye, tp, t.isVehicle ? t.body : null)) return;
    this.seen = true;
    this.lastSeen.copy(tp);
  }
  think(dt) {
    if (this.dead) return;
    this.stateT += dt;
    this.thinkT -= dt;
    if (this.thinkT <= 0) {
      this.thinkT = 0.2;
      this.perceive();
      if (this.seen) game.wanted.reportSeen(this);
    }
    const w = game.wanted;
    const t = playerTarget();
    if (w.stars > 0 && this.seen && this.state !== 'attack') { this.state = 'attack'; this.stateT = 0; }
    const p = this.body.position;
    this.desired.set(0, 0, 0);
    this.aiming = false;
    switch (this.state) {
      case 'patrol': {
        const pts = this.patrol.pts;
        const wpa = pts[this.wp];
        const tx = game.world.localX(wpa[0]), tz = game.world.localZ(wpa[1]);
        const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
        if (d < 1.2 || pts.length === 1) {
          this.waitT -= dt;
          if (this.waitT <= 0) { this.wp = (this.wp + 1) % pts.length; this.waitT = rand(1.5, 4); }
          else if (Math.random() < dt * 0.5) this.yaw += rand(-1, 1);
        } else {
          this.desired.set(dx / d * 1.6, 0, dz / d * 1.6);
          this.yaw = smoothAngle(this.yaw, Math.atan2(-dx, -dz), 5, dt);
        }
        break;
      }
      case 'suspicious': {
        const dx = this.alertPos.x - p.x, dz = this.alertPos.z - p.z, d = Math.hypot(dx, dz);
        if (d > 4) { this.desired.set(dx / d * 3.2, 0, dz / d * 3.2); this.yaw = smoothAngle(this.yaw, Math.atan2(-dx, -dz), 6, dt); }
        else if (Math.random() < dt) this.yaw += rand(-1.5, 1.5);
        if (this.stateT > 14) { this.state = 'patrol'; this.stateT = 0; }
        break;
      }
      case 'attack': {
        if (!t || w.stars === 0) { this.state = 'search'; this.stateT = 0; break; }
        const tp = targetPos(t, _v3);
        const dx = tp.x - p.x, dz = tp.z - p.z, d = Math.max(0.05, Math.hypot(dx, dz));
        this.yaw = smoothAngle(this.yaw, Math.atan2(-dx, -dz), 8, dt);
        this.aiming = true;
        this.aimPitch = Math.atan2(tp.y - (p.y + 0.5), d);
        if (this.seen) {
          this.lostT = 0;
          // pohyb: priblížiť sa / držať odstup / úkroky
          const nx = dx / d, nz = dz / d;
          let fwd = d > 55 ? 3.4 : d < 14 ? -2.2 : 0;
          if (Math.random() < dt * 0.3) this.strafe = rand(-1, 1);
          this.desired.set(nx * fwd - nz * this.strafe * 1.6, 0, nz * fwd + nx * this.strafe * 1.6);
          // streľba v dávkach
          this.fireT -= dt;
          // Pri samotnom vstupe hliadka sleduje narušiteľa a hlási jeho polohu.
          const warning = game.playerInRestricted && w.stars === 1 && w.heat <= 30;
          if (!warning && this.fireT <= 0 && d < 170) {
            if (this.burst <= 0) this.burst = randInt(3, 6);
            this.shoot(t, tp, d);
            this.burst--;
            this.fireT = this.burst > 0 ? 0.13 : rand(0.7, 1.6);
          }
        } else {
          this.lostT += dt;
          const dx2 = this.lastSeen.x - p.x, dz2 = this.lastSeen.z - p.z, d2 = Math.hypot(dx2, dz2);
          if (d2 > 3) this.desired.set(dx2 / d2 * 3.6, 0, dz2 / d2 * 3.6);
          if (this.lostT > 4) { this.state = 'search'; this.stateT = 0; }
        }
        break;
      }
      case 'search': {
        const dx = this.lastSeen.x - p.x, dz = this.lastSeen.z - p.z, d = Math.hypot(dx, dz);
        if (d > 3 && this.stateT < 12) { this.desired.set(dx / d * 2.8, 0, dz / d * 2.8); this.yaw = smoothAngle(this.yaw, Math.atan2(-dx, -dz), 5, dt); }
        else if (Math.random() < dt * 0.8) this.yaw += rand(-1.2, 1.2);
        if (this.stateT > 18) { this.state = 'patrol'; this.stateT = 0; }
        break;
      }
    }
  }
  shoot(t, tp, d) {
    const muzzle = this.model.muzzle.getWorldPosition(new THREE.Vector3());
    const tv2 = t.isVehicle ? tv(t.body.velocity, _v4) : tv(t.body.velocity, _v4);
    const aim = _v5.copy(tp).addScaledVector(tv2, d / 700 * 0.5);
    const dir = aim.sub(muzzle).normalize();
    const spread = 2.2 + d * 0.025 + tv2.length() * 0.18;
    applySpread(dir, spread * DEG);
    game.projectiles.spawn('bullet', muzzle, dir.multiplyScalar(700), { damage: 9, team: 'enemy', owner: this, ownerChar: this, tracer: Math.random() < 0.35, thick: 0.035 });
    game.effects.flash(muzzle, null, 0.45);
    game.audio.shot(muzzle, 'rifle');
  }
  fixedUpdate(dt) { if (!this.dead) this.move(dt, this.desired, false); else this.move(dt, _v1.set(0, 0, 0), false); }
}

// ---------------------------------------------------------------- AI vodič / pilot
class AIDriver {
  constructor(vehicle) {
    this.v = vehicle; vehicle.ai = this; vehicle.driver = this;
    this.isAI = true; this.dead = false;
    this.spread = { car: 1.8, tank: 2.2, jet: 0.6, attack: 1.4, heli: 2 }[vehicle.type];
    this.retreat = false;
    this.losT = 0; this.los = false; this.losTimer = rand(0, 0.3);
    this.stuckT = 0; this.reverseT = 0; this.burstT = 0; this.burstOn = false;
    this.mode = 'attack'; this.modeT = 0;
    this.orbit = rand(0, Math.PI * 2);
    this.altPID = new PID(0.08, 0.02, 0.0, 3);
    this.missileT = rand(4, 8); this.rocketT = rand(2, 4);
    this.spawnTime = game.time;
  }
  onDamaged() {}
  onVehicleDestroyed() { this.dead = true; }
  update(dt) {
    const v = this.v;
    if (v.destroyed) return;
    const pt = playerTarget();
    const c = v.ctrl;
    c.fire = false; c.fire2 = false; c.hasAim = false;
    const myPos = tv(v.body.position, _v1);
    // skutočná poloha hráča – len na overenie, či ho jednotka vidí
    const realTp = pt ? targetPos(pt, _v2) : null;
    const realDist = realTp ? myPos.distanceTo(realTp) : 1e9;
    this.losTimer -= dt;
    if (this.losTimer <= 0 && pt) {
      this.losTimer = 0.25;
      const airT = pt.isVehicle && (pt.type === 'jet' || pt.type === 'heli' || pt.type === 'attack') && pt.body.position.y > 20;
      const range = v.type === 'jet' ? (airT ? 2600 : 1300) : v.type === 'attack' ? 1000 : 700;
      const from = _v3.copy(myPos); from.y += v.type === 'tank' ? 2.4 : 1.5;
      this.los = realDist < range && hasLOS(from, realTp, v.body, pt.isVehicle ? pt.body : null);
      if (this.los) game.wanted.reportSeen(this);
    }
    // hráča vidno (niekto ho vidí) → mieri priamo; inak ide na posledné známe miesto
    const known = pt && game.time - game.wanted.lastSeen < 2.5;
    const t = known ? pt : null;
    const tp = known ? realTp : _v2.copy(game.wanted.lastKnown);
    const dist = myPos.distanceTo(tp);
    if (v.type === 'car' || v.type === 'tank') this.ground(dt, t, tp, dist);
    else if (v.type === 'jet') this.jet(dt, t, tp, dist);
    else this.heli(dt, t, tp, dist);
  }
  // ---- pozemné vozidlá
  ground(dt, t, tp, dist) {
    const v = this.v, c = v.ctrl;
    const q = v.bodyQuat(_q1);
    const fwd = _v3.set(0, 0, -1).applyQuaternion(q); fwd.y = 0; fwd.normalize();
    const p = v.body.position;
    let tx = tp.x - p.x, tz = tp.z - p.z;
    if (this.retreat) { tx = -tx; tz = -tz; }
    const dl = Math.hypot(tx, tz) || 1;
    const rightDot = (tx * -fwd.z + tz * fwd.x) / dl, fwdDot = (tx * fwd.x + tz * fwd.z) / dl;
    let angle = Math.atan2(rightDot, fwdDot);
    const want = v.type === 'tank' ? 130 : 30;
    let thr = 0, steer = clamp(angle * 1.6, -1, 1);
    const sp = v.body.velocity.length();
    if (this.retreat || dist > want) {
      thr = v.type === 'tank' ? 1 : (dist > 90 ? 1 : 0.6);
      if (Math.abs(angle) > 1.2 && v.type === 'car') thr *= 0.5;
      if (v.type === 'tank' && Math.abs(angle) > 0.5) thr = 0.15;
    } else if (v.type === 'car') {
      // krúženie okolo cieľa
      angle = wrapAngle(angle - Math.PI / 2 * Math.sign(angle || 1));
      steer = clamp(angle * 1.2, -1, 1); thr = 0.45;
    } else {
      // tank zastane a natočí korbu k cieľu
      thr = 0; steer = Math.abs(angle) > 0.4 ? clamp(angle * 2, -1, 1) : 0;
    }
    // vyhýbanie prekážkam
    const front = _v4.copy(fwd).multiplyScalar(v.type === 'tank' ? 4.6 : 2.4).add(tv(p, _v5)); front.y = 1;
    const probe = (ang, len) => {
      const d = _v5.copy(fwd).applyAxisAngle(UP, ang).multiplyScalar(len).add(front);
      const h = physRay(front, d, MASK_WORLD | CG.VEHICLE, v.body); return h ? h.dist : len;
    };
    if (thr > 0.1) {
      const dc = probe(0, 16), dlft = probe(0.35, 14), drt = probe(-0.35, 14);
      if (dc < 15) { steer = dlft > drt ? -1 : 1; thr *= dc < 6 ? 0.3 : 0.7; }
      if (dc < 3.5 && sp < 2) this.reverseT = 1.8;
    }
    if (thr > 0.4 && sp < 0.8) this.stuckT += dt; else this.stuckT = Math.max(0, this.stuckT - dt);
    if (this.stuckT > 2.5) { this.reverseT = 2.2; this.stuckT = 0; }
    if (this.reverseT > 0) { this.reverseT -= dt; thr = -0.8; steer = -steer; }
    c.throttle = thr; c.steer = steer; c.handbrake = false; c.brake = false;
    if (v.flipTimer > 3) { v.unflip(); v.flipTimer = 0; }
    // streľba
    if (t && !this.retreat) {
      c.hasAim = true;
      if (v.type === 'car') {
        c.aimPoint.copy(tp).addScaledVector(tv(t.body.velocity, _v4), dist / 820);
        this.burstT -= dt;
        if (this.burstT <= 0) { this.burstOn = !this.burstOn; this.burstT = this.burstOn ? rand(0.6, 1.4) : rand(0.8, 2); }
        c.fire = this.los && dist < 280 && this.burstOn;
      } else {
        // balistická elevácia
        const mp = v.muzzle.getWorldPosition(_v4);
        const dx = Math.hypot(tp.x - mp.x, tp.z - mp.z), dy = tp.y - mp.y;
        const s = TANK_SHELL_SPEED, g = GRAVITY;
        const disc = s ** 4 - g * (g * dx * dx + 2 * dy * s * s);
        const th = disc > 0 ? Math.atan((s * s - Math.sqrt(disc)) / (g * dx)) : 0.35;
        c.aimPoint.set(tp.x, mp.y + Math.tan(th) * dx, tp.z);
        // presnosť mierenia veže
        const gunDir = _v5.set(0, 0, -1).applyQuaternion(v.muzzle.getWorldQuaternion(_q2));
        const want2 = _v3.set(tp.x - mp.x, Math.tan(th) * dx, tp.z - mp.z).normalize();
        const aligned = gunDir.dot(want2) > Math.cos(1.8 * DEG);
        c.fire = this.los && aligned && dist < 900;
        this.burstT -= dt;
        if (this.burstT <= 0) { this.burstOn = !this.burstOn; this.burstT = this.burstOn ? rand(0.5, 1) : rand(1.5, 3); }
        c.fire2 = this.los && dist < 300 && this.burstOn;
      }
    }
  }
  // ---- útočný vrtuľník
  heli(dt, t, tp, dist) {
    const v = this.v, c = v.ctrl, b = v.body;
    v.engineOn = true;
    const p = b.position;
    this.orbit += dt * 0.12;
    let goal;
    if (!this.retreat) {
      const R = t ? 230 : 120;
      goal = _v3.set(tp.x + Math.cos(this.orbit) * R, 0, tp.z + Math.sin(this.orbit) * R);
    } else goal = _v3.set(p.x + (p.x - tp.x), 0, p.z + (p.z - tp.z));
    const altT = Math.max(45, tp.y + 35) + (this.retreat ? 60 : 0);
    // požadovaná horizontálna rýchlosť
    const dvx = clamp((goal.x - p.x) * 0.12, -38, 38), dvz = clamp((goal.z - p.z) * 0.12, -38, 38);
    const q = v.bodyQuat(_q1);
    const fwd = _v4.set(0, 0, -1).applyQuaternion(q); fwd.y = 0; fwd.normalize();
    const right = _v5.set(-fwd.z, 0, fwd.x);
    const ex = dvx - b.velocity.x, ez = dvz - b.velocity.z;
    c.pitch = clamp((ex * fwd.x + ez * fwd.z) * 0.07, -1, 1);
    c.roll = clamp((ex * right.x + ez * right.z) * 0.07, -1, 1);
    // výška
    const alt = p.y;
    const vsT = clamp((altT - alt) * 0.35, -6, 7);
    const hover = 1 / v.cfg.twr / Math.max(0.8, Math.cos(Math.abs(c.pitch) * v.cfg.maxPitch));
    c.collective = clamp(hover + this.altPID.update(vsT - b.velocity.y, dt), 0.15, 1);
    if (v.radarAlt < 12 && b.velocity.y < 0) c.collective = Math.max(c.collective, hover + 0.25);
    // natočenie k cieľu
    const tx = tp.x - p.x, tz = tp.z - p.z, tl = Math.hypot(tx, tz) || 1;
    const ang = Math.atan2((tx * right.x + tz * right.z) / tl, (tx * fwd.x + tz * fwd.z) / tl);
    c.yaw = clamp(ang * 1.5, -1, 1);
    if (t && !this.retreat) {
      c.hasAim = true; c.aimPoint.copy(tp);
      this.burstT -= dt;
      if (this.burstT <= 0) { this.burstOn = !this.burstOn; this.burstT = this.burstOn ? rand(0.8, 1.6) : rand(1, 2.2); }
      c.fire2 = this.los && dist < 650 && Math.abs(ang) < 0.7 && this.burstOn;
      this.rocketT -= dt;
      if (this.rocketT <= 0 && this.los && dist < 750 && Math.abs(ang) < 0.12) { c.fire = true; this.rocketT = rand(3, 6); }
    }
  }
  // ---- stíhačka
  jet(dt, t, tp, dist) {
    const v = this.v, c = v.ctrl, b = v.body;
    const p = tv(b.position, _v3);
    const vel = tv(b.velocity, _v4);
    const V = vel.length();
    const q = v.bodyQuat(_q1);
    const fwd = _v5.set(0, 0, -1).applyQuaternion(q);
    this.modeT += dt;
    let D = new THREE.Vector3();
    const airTarget = t && t.isVehicle && (t.type === 'jet' || t.type === 'heli' || t.type === 'attack') && t.body.position.y > 20;
    if (this.retreat) D.copy(fwd).setY(0).normalize().add(_v1.set(0, 0.15, 0));
    else if (this.mode === 'extend') {
      D.subVectors(p, tp).setY(0).normalize().add(_v1.set(0, 0.25, 0));
      if (this.modeT > 7 || dist > 2600) { this.mode = 'attack'; this.modeT = 0; }
    } else {
      // vedenie s predstihom
      const tvel = t ? tv(t.body.velocity, _v1) : _v1.set(0, 0, 0);
      const lead = dist / (V + 700);
      D.copy(tp).addScaledVector(tvel, lead).sub(p);
      if (!airTarget) {
        // nálet na pozemný cieľ – priblíženie vo výške, potom strmhlav
        if (dist > 2200) D.y = (650 - p.y);
      }
      D.normalize();
      if (dist < 380 || (!airTarget && p.y < 260 && dist < 900)) { this.mode = 'extend'; this.modeT = 0; }
    }
    // bezpečná výška
    const alt = p.y;
    if (alt < 300 || alt + vel.y * 6 < 240) {
      D.copy(fwd).setY(0).normalize(); D.y = 0.9; D.normalize();
      if (this.mode !== 'extend') { this.mode = 'extend'; this.modeT = 3; }
    }
    // riadenie: náklon tak, aby bol cieľ „nad hlavou“, potom ťah
    const qi = _q2.copy(q).invert();
    const dB = D.clone().applyQuaternion(qi);
    const rollErr = Math.atan2(dB.x, Math.max(0.05, dB.y + 0.2));
    const pitchErr = Math.atan2(dB.y, -dB.z);
    const wB = tv(b.angularVelocity, _v1).applyQuaternion(qi);
    const offAxis = Math.acos(clamp(-dB.z, -1, 1));
    c.roll = clamp(rollErr * 1.8 + wB.z * 0.35, -1, 1) * (offAxis > 0.05 ? 1 : 0.3);
    c.pitch = clamp(pitchErr * 3.5, -0.3, 1) * (Math.abs(rollErr) < 1.1 ? 1 : 0.25);
    c.yaw = clamp(dB.x * 2, -1, 1) * 0.3;
    c.collective = V < 170 ? 1 : V > 260 ? 0.7 : 0.88;
    c.brake = false;
    v.gearDown = false;
    // zbrane
    if (t && !this.retreat && this.mode === 'attack') {
      const to = _v1.subVectors(tp, p).normalize();
      const ang = Math.acos(clamp(to.dot(fwd), -1, 1));
      c.fire = this.los && dist < 1100 && ang < 4 * DEG;
      this.missileT -= dt;
      if (airTarget && this.missileT <= 0 && this.los && dist < 3200 && ang < 20 * DEG && v.missiles > 0) {
        this.missileT = rand(7, 11);
        v.lockTarget = t; v.locked = true;
        v.launchMissile();
      }
    }
  }
}

// =====================================================================
//  SYSTÉM HĽADANOSTI (5 hviezdičiek) a vlny nepriateľov
// =====================================================================
const HEAT_LEVELS = [0, 1, 120, 260, 450, 700];
class WantedSystem {
  constructor() {
    this.heat = 0; this.stars = 0; this.lastSeen = -100; this.decayT = 0; this.disabled = !CITY_AI;
    this.lastKnown = new THREE.Vector3();
    this.spawnT = 0; this.units = []; this.thefts = new WeakSet();
  }
  get seen() { return game.time - this.lastSeen < 1.2; }
  reportSeen() { this.lastSeen = game.time; this.lastKnown.copy(game.focusPos); }
  addHeat(h, minStars = 0) {
    if (!CITY_AI || this.disabled || (game.player && game.player.dead)) return;
    const before = this.stars;
    this.heat = Math.max(this.heat + h, HEAT_LEVELS[minStars]);
    this.heat = Math.min(this.heat, 900);
    this.updateStars();
    if (this.stars > before) { this.reportSeen(); game.audio.ui(520, 0.12, 'square', 0.08); setTimeout(() => game.audio.ui(700, 0.12, 'square', 0.08), 130); }
  }
  updateStars() { let s = 0; for (let i = 1; i <= 5; i++) if (this.heat >= HEAT_LEVELS[i]) s = i; this.stars = s; }
  setLevel(n) { if (!CITY_AI) return; this.heat = HEAT_LEVELS[n]; this.updateStars(); this.reportSeen(); }
  reset() { this.thefts = new WeakSet(); this.decayT = 0; this.heat = 0; this.stars = 0; this.lastSeen = -100; for (const u of this.units) if (!u.v.destroyed) u.v.remove(); this.units.length = 0; }
  inBase(pos) {
    const ax = game.world.absX(pos.x), az = game.world.absZ(pos.z);
    return inBaseAbs(ax, az) && pos.y <= BASE_CEILING;
  }
  onPlayerShot(pos) {
    // výstrel počuť do ~130 m
    let heard = false;
    for (const s of game.soldiers) {
      if (s.dead) continue;
      const d = s.body.position.distanceTo(pos);
      if (d < 130) { heard = true; s.hear(pos, 130); }
    }
    if (game.civilians) Civilian.scareAll(pos, 90, pos);
    if (this.inBase(pos)) this.addHeat(5, 1);
    else if (heard) this.addHeat(this.stars === 0 ? 1 : 0.6, 1);
  }
  onSoldierKilled() { this.addHeat(45, 1); }
  onVehicleDestroyed(v) {
    if (v.lastHitBy !== game.player) return;
    if (v.ai) this.addHeat(95, 1);
    else if (v.respawnable) this.addHeat(60, 1);
  }
  onBaseVehicleAttacked() { this.addHeat(2, 1); }
  onVehicleEntered(v) {
    if (!v.respawnable || !this.inBase(v.body.position) || this.thefts.has(v)) return;
    if (['jet', 'heli', 'attack', 'tank'].includes(v.type)) {
      this.thefts.add(v);
      this.addHeat(90, 1);
      game.hud.message('Poplach · odcudzenie vojenskej techniky', 2);
      return;
    }
    // krádež – len ak to niekto vidí
    let witness = false;
    const p = v.body.position;
    for (const s of game.soldiers) {
      if (s.dead) continue;
      const d = s.body.position.distanceTo(p);
      if (d < 110) {
        const eye = _v1.set(s.body.position.x, s.body.position.y + 0.7, s.body.position.z);
        if (hasLOS(eye, _v2.set(p.x, p.y + 1, p.z), v.body)) { witness = true; break; }
      }
    }
    if (witness) { this.thefts.add(v); this.addHeat(40, 1); game.hud.message('Krádež vozidla! Stráže ťa videli.', 2.5); }
  }
  update(dt) {
    if (this.disabled) { if (this.stars > 0) this.reset(); return; }
    // Prekročenie plota spustí výjazd aj bez svedka. Pobyt nepripočítava ďalšie body.
    const inside = game.playerInRestricted && !game.player.dead;
    if (inside && !this.stars) {
      this.policeT = 0;
      this.addHeat(30, 1);
      game.hud.message('Vojenský priestor · privolaná polícia', 3);
    }
    if (this.stars > (inside ? 1 : 0) && !this.seen) {
      this.decayT += dt;
      if (this.decayT > 20 + this.stars * 5) {
        this.stars--; this.heat = inside && this.stars === 1 ? 30 : HEAT_LEVELS[this.stars]; this.decayT = 0;
        if (!this.stars) this.thefts = new WeakSet();
        game.hud.message(this.stars ? 'Hľadanosť klesá…' : 'Stratili ťa z dohľadu.', 2);
      }
    } else this.decayT = 0;
    // vlny jednotiek
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      if (u.v.destroyed) { if (game.time - u.v.wreckTime > 1) this.units.splice(i, 1); continue; }
      const kind = u.kind || u.v.type, need = this.required(kind);
      const count = this.units.filter((x) => (x.kind || x.v.type) === kind && !x.v.destroyed && !x.ai.retreat).length;
      if (count > need) u.ai.retreat = true;
      if (need > 0 && u.ai.retreat && count < need) u.ai.retreat = false;
      const d = game.focusPos.distanceTo(tv(u.v.body.position, _v1));
      const far = u.v.type === 'jet' ? 7000 : u.v.type === 'attack' ? 2500 : 1300;
      if (d > far || (u.ai.retreat && d > far * 0.55)) { u.v.remove(); this.units.splice(i, 1); }
    }
    this.spawnT -= dt;
    if (this.spawnT <= 0 && game.player && !game.player.dead) {
      this.spawnT = 2.5;
      for (const type of ['car', 'tank', 'attack', 'jet']) {
        const need = this.required(type);
        const have = this.units.filter((x) => (x.kind || x.v.type) === type && !x.v.destroyed && !x.ai.retreat).length;
        if (have < need) { this.spawnUnit(type); break; }
      }
    }
  }
  required(type) {
    const s = this.stars;
    if (type === 'car') return s >= 2 ? 2 : 0;
    if (type === 'tank') return s >= 3 ? 1 : 0;
    if (type === 'attack') return s >= 4 ? 1 : 0;
    if (type === 'jet') return s >= 5 ? 2 : 0;
    return 0;
  }
  spawnUnit(type) {
    // jednotky prichádzajú k poslednému známemu miestu hráča
    const fp = this.seen ? game.focusPos : this.lastKnown;
    let v = null;
    if (type === 'car' || type === 'tank') {
      for (let k = 0; k < 14; k++) {
        const a = rand(0, Math.PI * 2), d = rand(320, 460);
        const x = fp.x + Math.cos(a) * d, z = fp.z + Math.sin(a) * d;
        // nesmie stáť v budove
        const hit = physRay(_v1.set(x, 30, z), _v2.set(x, 0.3, z), CG.STATIC | CG.VEHICLE);
        const hit2 = physRay(_v1.set(x + 4, 30, z + 4), _v2.set(x + 4, 0.3, z + 4), CG.STATIC | CG.VEHICLE);
        if (hit || hit2) continue;
        if (game.city && game.city.occupied(game.world.absX(x), game.world.absZ(z), 6)) continue;
        const rot = Math.atan2(-(fp.x - x), -(fp.z - z));
        const ax = game.world.absX(x), az = game.world.absZ(z);
        v = type === 'car' ? new Car(ax, az, rot, false) : new Tank(ax, az, rot, false);
        break;
      }
    } else if (type === 'attack') {
      const a = rand(0, Math.PI * 2), d = 1100;
      const x = fp.x + Math.cos(a) * d, z = fp.z + Math.sin(a) * d;
      v = new Helicopter(game.world.absX(x), game.world.absZ(z), Math.atan2(-(fp.x - x), -(fp.z - z)), false, 'attack');
      v.body.position.y = 140; v.rpm = 1; v.collective = 0.55; v.syncPrev();
    } else if (type === 'jet') {
      const a = rand(0, Math.PI * 2), d = 3800;
      const x = fp.x + Math.cos(a) * d, z = fp.z + Math.sin(a) * d;
      const rot = Math.atan2(-(fp.x - x), -(fp.z - z));
      v = new Jet(game.world.absX(x), game.world.absZ(z), rot, false, true);
      v.body.position.y = 900;
      const f = _v1.set(0, 0, -1).applyQuaternion(v.bodyQuat(_q1)).multiplyScalar(230);
      v.body.velocity.set(f.x, f.y, f.z);
      v.lastVel.copy(f);
      v.gearDown = false; v.gearPos = 0; v.throttle = 0.85; v.thrust = AIR.thrustDry * 0.9;
      v.syncPrev();
    }
    if (!v) return;
    game.vehicles.push(v);
    const ai = new AIDriver(v);
    this.units.push({ v, ai });
    game.ais.push(ai);
  }
}
