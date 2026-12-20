
// =====================================================================
//  POSTAVY – low-poly vojak, kapsulová fyzika, procedurálna animácia
// =====================================================================
// atlas: ľavá polovica maskáč, pravá biela (farbí sa vertex farbou)
function soldierMaterial(enemy) {
  const key = enemy ? 'soldierE' : 'soldierP';
  if (MAT[key]) return MAT[key];
  const src = (enemy ? TEX.camoTan : TEX.camoGreen).image;
  const tex = canvasTex(256, (g, s) => { g.drawImage(src, 0, 0, s / 2, s); g.fillStyle = '#fff'; g.fillRect(s / 2, 0, s / 2, s); }, { repeat: false });
  MAT[key] = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, flatShading: true, roughness: 0.85 });
  return MAT[key];
}
function buildSoldierModel(enemy) {
  const COL = { uni: null, skin: 0xc89878, helm: enemy ? 0x6b5a3a : 0x3f4a2c, vest: enemy ? 0x343b25 : 0x55603a, boots: 0x2a2520, gun: 0x222324, wood: 0x7a5a38, black: 0x1c1c1c };
  const root = new THREE.Group();
  const parts = new Map();
  const col = new THREE.Color();
  // mk(geo, farba|null=maskáč, x,y,z, rodič) – geometria sa zlúči do jedného meshu na rodiča
  const mk = (geo, c, x, y, z, parent) => {
    parent = parent || root;
    let g = geo.index ? geo.toNonIndexed() : geo;
    g.translate(x, y, z);
    const n = g.attributes.position.count;
    const uv = g.attributes.uv, colors = new Float32Array(n * 3);
    if (c === null) { col.setRGB(1, 1, 1); for (let i = 0; i < n; i++) uv.setXY(i, (uv.getX(i) % 1) * 0.5, uv.getY(i)); }
    else { col.setHex(c); for (let i = 0; i < n; i++) uv.setXY(i, 0.75, 0.5); }
    for (let i = 0; i < n; i++) { colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    if (!parts.has(parent)) parts.set(parent, []);
    parts.get(parent).push(g);
    return g;
  };
  const uni = null, helm = COL.helm;
  const MAT_SKIN = COL.skin, MAT_BOOTS = COL.boots, MAT_GUN = COL.gun, MAT_WOOD = COL.wood, MAT_BLACK = COL.black;
  const hips = new THREE.Group(); hips.position.y = 0.95; root.add(hips);
  const upper = new THREE.Group(); hips.add(upper);
  mk(new THREE.BoxGeometry(0.46, 0.22, 0.26), uni, 0, 0.02, 0, hips);
  mk(new THREE.BoxGeometry(0.48, 0.55, 0.27), uni, 0, 0.36, 0, upper);
  mk(new THREE.BoxGeometry(0.52, 0.42, 0.33), COL.vest, 0, 0.38, 0, upper); // vesta
  mk(new THREE.BoxGeometry(0.16, 0.1, 0.18), MAT_SKIN, 0, 0.67, 0, upper); // krk
  const head = new THREE.Group(); head.position.set(0, 0.8, 0); upper.add(head);
  mk(new THREE.BoxGeometry(0.22, 0.24, 0.24), MAT_SKIN, 0, 0, 0, head);
  const hg = new THREE.SphereGeometry(0.17, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2); hg.scale(1.05, 1.0, 1.15);
  mk(hg, helm, 0, 0.04, 0, head);
  mk(new THREE.BoxGeometry(0.3, 0.03, 0.34), helm, 0, 0.045, 0, head);
  mk(new THREE.BoxGeometry(0.2, 0.05, 0.02), MAT_BLACK, 0, 0.03, -0.125, head); // okuliare
  mk(new THREE.BoxGeometry(0.05, 0.06, 0.04), MAT_SKIN, 0, -0.03, -0.13, head); // nos
  mk(new THREE.BoxGeometry(0.12, 0.02, 0.02), 0x6b3f30, 0, -0.08, -0.122, head); // ústa
  mk(new THREE.BoxGeometry(0.36, 0.44, 0.2), COL.vest, 0, 0.42, 0.25, upper); // batoh
  mk(new THREE.CylinderGeometry(0.08, 0.08, 0.38, 8).rotateZ(Math.PI / 2), COL.helm, 0, 0.68, 0.25, upper); // karimatka
  mk(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 4), MAT_BLACK, 0.13, 0.85, 0.3, upper); // anténa vysielačky
  for (const x of [-0.16, 0, 0.16]) mk(new THREE.BoxGeometry(0.12, 0.14, 0.07), COL.helm, x, 0.27, -0.19, upper); // sumky
  mk(new THREE.BoxGeometry(0.5, 0.06, 0.29), MAT_BLACK, 0, 0.1, 0, upper); // opasok
  const limb = (x, y, len, w, mat, parent, foot) => {
    const g = new THREE.Group(); g.position.set(x, y, 0); parent.add(g);
    mk(new THREE.BoxGeometry(w, len, w), mat, 0, -len / 2, 0, g);
    if (foot) { mk(new THREE.BoxGeometry(w + 0.03, 0.11, w + 0.14), MAT_BOOTS, 0, -len + 0.03, -0.05, g); mk(new THREE.BoxGeometry(w + 0.02, 0.14, 0.05), MAT_BLACK, 0, -len * 0.52, -w / 2 - 0.01, g); }
    else { mk(new THREE.BoxGeometry(w * 0.95, 0.13, w * 0.95), 0x2d2a22, 0, -len - 0.04, 0, g); mk(new THREE.BoxGeometry(w + 0.02, 0.1, w + 0.02), COL.vest, 0, -0.08, 0, g); }
    return g;
  };
  const legL = limb(-0.13, 0, 0.9, 0.18, uni, hips, true);
  const legR = limb(0.13, 0, 0.9, 0.18, uni, hips, true);
  const armL = limb(-0.31, 0.6, 0.56, 0.13, uni, upper, false);
  const armR = limb(0.31, 0.6, 0.56, 0.13, uni, upper, false);
  // zbraň
  const gun = new THREE.Group(); gun.position.set(0.12, 0.42, -0.32); upper.add(gun);
  mk(new THREE.BoxGeometry(0.07, 0.12, 0.7), MAT_GUN, 0, 0, 0, gun);
  mk(new THREE.BoxGeometry(0.05, 0.05, 0.35), MAT_GUN, 0, 0.02, -0.5, gun);
  mk(new THREE.BoxGeometry(0.06, 0.18, 0.08), MAT_GUN, 0, -0.12, -0.05, gun);
  mk(new THREE.BoxGeometry(0.07, 0.1, 0.25), MAT_WOOD, 0, -0.03, 0.42, gun);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.02, -0.7); gun.add(muzzle);
  // zlúčenie – jeden mesh na každú pohyblivú časť
  const smat = soldierMaterial(enemy);
  for (const [parent, list] of parts) {
    const m = new THREE.Mesh(list.length === 1 ? list[0] : mergeGeometries(list, false), smat);
    m.castShadow = true; parent.add(m);
  }
  // padák
  const chute = new THREE.Group();
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(3.4, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2.6), MAT.chute);
  canopy.scale.set(1, 0.5, 0.8); canopy.position.y = 5.2; canopy.castShadow = true;
  chute.add(canopy);
  const lp = [];
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; lp.push(0, 1.5, 0, Math.cos(a) * 2.9, 5.6, Math.sin(a) * 2.3); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  chute.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x333333 })));
  chute.visible = false; root.add(chute);
  return { root, hips, upper, head, legL, legR, armL, armR, gun, muzzle, chute };
}

class Character {
  constructor(enemy, ax, az, opts) {
    this.team = enemy ? 'enemy' : 'player';
    this.enemy = enemy;
    this.maxHealth = 100; this.health = 100; this.armor = 0;
    this.dead = false; this.deadTime = 0;
    this.yaw = 0; this.animPhase = 0; this.aimPitch = 0; this.aiming = false;
    this.grounded = false; this.groundBody = null; this.groundY = 0;
    this.inVehicle = null;
    this.lastVy = 0; this.lastDamageTime = -100;
    this.chuteOpen = false;
    this.model = opts && opts.civ ? buildCivilianModel() : buildSoldierModel(enemy);
    if(enemy) dress(this.model,neighbourhoodLook(ax,az));
    game.scene.add(this.model.root);
    const b = new CANNON.Body({ mass: 80, material: game.pmat.char, fixedRotation: true, linearDamping: 0.0, allowSleep: false,
      collisionFilterGroup: enemy ? CG.NPC : CG.PLAYER, collisionFilterMask: CG.GROUND | CG.STATIC | CG.VEHICLE | CG.PROP | CG.NPC | CG.PLAYER });
    b.addShape(new CANNON.Sphere(0.32), new CANNON.Vec3(0, -0.58, 0));
    b.addShape(new CANNON.Sphere(0.32), new CANNON.Vec3(0, 0, 0));
    b.addShape(new CANNON.Sphere(0.3), new CANNON.Vec3(0, 0.6, 0));
    b.position.set(game.world.localX(ax), 0.91, game.world.localZ(az));
    b.userData = { kind: 'char', entity: this };
    game.physics.addBody(b);
    this.body = b;
    this.prevPos = new THREE.Vector3().copy(b.position);
    this.renderPos = new THREE.Vector3().copy(b.position);
    b.addEventListener('collide', (e) => this._onCollide(e));
    game.characters.push(this);
  }
  hittable() { return !this.inVehicle; }
  getAimPos(out) { return out.set(this.body.position.x, this.body.position.y + 0.3, this.body.position.z); }
  get feetY() { return this.body.position.y - 0.9; }
  _onCollide(e) {
    const other = e.body;
    if (!other || this.dead || this.inVehicle) return;
    const ent = other.userData && other.userData.entity;
    if (ent && ent.isVehicle) {
      const ov = other.velocity, mv = this.body.velocity;
      const rel = Math.hypot(ov.x - mv.x, ov.y - mv.y, ov.z - mv.z);
      if (rel > 5) {
        // poškodenie sa uplatní po kroku fyziky
        this.pendingHit = { dmg: (rel - 5) * 9, src: ent.driver === game.player ? game.player : ent };
        this.body.velocity.set(other.velocity.x, Math.max(other.velocity.y, 3), other.velocity.z);
      }
    }
  }
  checkGround() {
    const p = this.body.position;
    _v1.set(p.x, p.y, p.z); _v2.set(p.x, p.y - 1.08, p.z);
    const hit = physRay(_v1, _v2, CG.GROUND | CG.STATIC | CG.VEHICLE | CG.PROP, this.body);
    this.grounded = !!hit && this.body.velocity.y < 3.5;
    this.groundBody = hit ? hit.body : null;
    this.groundY = hit ? hit.point.y : -1e9;
  }
  // desired: horizontálna rýchlosť (THREE.Vector3), jump bool
  move(dt, desired, jump) {
    const v = this.body.velocity;
    const wasGrounded = this.grounded;
    this.checkGround();
    if (!wasGrounded && this.grounded && this.lastVy < -11) this.damage((-this.lastVy - 11) * 9, null, null, true);
    let tx = desired.x, tz = desired.z;
    if (this.grounded && this.groundBody && this.groundBody.mass > 0) { tx += this.groundBody.velocity.x; tz += this.groundBody.velocity.z; }
    const acc = this.grounded ? 45 : (this.chuteOpen ? 8 : 5);
    const dvx = tx - v.x, dvz = tz - v.z;
    const dl = Math.hypot(dvx, dvz), maxd = acc * dt;
    if (dl > maxd) { v.x += dvx / dl * maxd; v.z += dvz / dl * maxd; } else { v.x = tx; v.z = tz; }
    if (this.grounded) {
      // drž postavu pri zemi, žiadne kĺzanie
      const pen = (this.groundY + 0.9) - this.body.position.y;
      if (pen > 0.02) this.body.position.y += Math.min(pen, 0.25);
      if (v.y < 0 && !(this.groundBody && this.groundBody.mass > 0)) v.y = Math.max(v.y, -1);
      if (jump) { v.y = 5.4; this.grounded = false; }
    }
    if (this.chuteOpen) {
      v.y = Math.max(v.y, -5.2);
      if (this.grounded) this.setChute(false);
    }
    this.lastVy = v.y;
  }
  setChute(on) {
    this.chuteOpen = on;
    this.model.chute.visible = on;
    if (on) game.audio.whoosh(this.renderPos, 0.8, 0.6);
  }
  damage(amount, source, dirVel, fall) {
    if (this.dead || amount <= 0) return;
    if (this === game.player && game.god) return;
    if (this.armor > 0 && !fall) {
      const absorbed = Math.min(this.armor, amount * 0.65);
      this.armor -= absorbed; amount -= absorbed;
    }
    this.health -= amount;
    this.lastDamageTime = game.time;
    this.lastAttacker = source;
    if (this.onDamaged) this.onDamaged(amount, source);
    if (this.health <= 0) { this.health = 0; this.die(source, dirVel); }
  }
  die(source) {
    if (this.dead) return;
    this.dead = true; this.deadTime = game.time;
    if (this === game.player) {
      const pos = this.body.position;
      this.deathSpot = [game.world.absX(pos.x), game.world.absZ(pos.z)];
    }
    this.setChute(false);
    this.body.collisionFilterGroup = 0; this.body.collisionFilterMask = CG.GROUND | CG.STATIC;
    if (this.onDeath) this.onDeath(source);
  }
  syncPrev() {
    this.prevPos.copy(this.body.position);
    if (this.pendingHit) { const h = this.pendingHit; this.pendingHit = null; this.damage(h.dmg, h.src, null); }
  }
  animate(dt, alpha) {
    const p = this.body.position;
    this.renderPos.set(lerp(this.prevPos.x, p.x, alpha), lerp(this.prevPos.y, p.y, alpha), lerp(this.prevPos.z, p.z, alpha));
    const m = this.model;
    // vzdialení vojaci – nevykresľovať a neanimovať
    const far = this.renderPos.distanceToSquared(game.camera.position) > 380 * 380;
    if (this !== game.player) { m.root.visible = !far; if (far) return; }
    m.root.position.set(this.renderPos.x, this.renderPos.y - 0.9, this.renderPos.z);
    m.root.rotation.y = this.yaw;
    if (this.dead) {
      const t = clamp((game.time - this.deadTime) / 0.6, 0, 1);
      m.root.rotation.x = -t * Math.PI / 2 * 0.98;
      m.root.position.y = this.renderPos.y - 0.9 + t * 0.15;
      m.armL.rotation.x = -t * 2.5; m.armR.rotation.x = -t * 2.8;
      return;
    }
    m.root.rotation.x = 0;
    const v = this.body.velocity;
    const sp = Math.hypot(v.x, v.z);
    if (this.grounded) this.animPhase += dt * (sp * 2.1 + 0.001);
    if(m.skin) stridePose(m.skin,this.animPhase,sp);
    const amp = clamp(sp / 6, 0, 1) * 0.85;
    const s = Math.sin(this.animPhase);
    if (this.grounded) {
      m.legL.rotation.x = s * amp; m.legR.rotation.x = -s * amp;
      m.hips.position.y = 0.95 - Math.abs(Math.cos(this.animPhase)) * 0.05 * amp;
    } else {
      m.legL.rotation.x = this.chuteOpen ? 0.1 : -0.5; m.legR.rotation.x = this.chuteOpen ? -0.1 : 0.3;
    }
    // trup sa nakláňa pri behu, hlava a zbraň sledujú mierenie
    m.upper.rotation.x = -clamp(sp / 8, 0, 1) * 0.12;
    const ap = this.aiming ? this.aimPitch : this.aimPitch * 0.5;
    if (this.chuteOpen) {
      m.armL.rotation.set(Math.PI * 0.95, 0, -0.3); m.armR.rotation.set(Math.PI * 0.95, 0, 0.3);
      m.gun.visible = false;
    } else {
      m.gun.visible = true;
      if (this.aiming) {
        m.armR.rotation.set(-Math.PI / 2 + ap, 0, 0.05); m.armL.rotation.set(-Math.PI / 2 + ap + 0.12, 0, -0.55);
        m.gun.position.set(0.1, 0.52, -0.3); m.gun.rotation.set(ap, 0, 0);
      } else {
        m.armR.rotation.set(-0.5 + s * amp * 0.15, 0, 0.1); m.armL.rotation.set(-0.95 - s * amp * 0.1, 0, -0.5);
        m.gun.position.set(0.12, 0.36, -0.3); m.gun.rotation.set(-0.15 + ap * 0.3, 0.1, 0);
      }
    }
    m.head.rotation.x = clamp(ap, -0.6, 0.6) * 0.6;
  }
  setVisible(v) { this.model.root.visible = v; }
  removeFromWorld() {
    game.physics.removeBody(this.body);
    game.scene.remove(this.model.root);
    this.model.skin?.skeleton.dispose();
    disposeObject(this.model.root);
    const i = game.characters.indexOf(this); if (i >= 0) game.characters.splice(i, 1);
  }
  shift(dx, dz) {
    // telo posúva Game.shiftOrigin spolu s ostatnými telesami
    this.prevPos.x += dx; this.prevPos.z += dz;
    this.renderPos.x += dx; this.renderPos.z += dz;
  }
}

// =====================================================================
//  ZBRANE PEŠO
// =====================================================================
class Weapon {
  constructor(o) { Object.assign(this, o); this.ammo = o.mag; this.cooldown = 0; this.reloading = 0; this.bloom = 0; }
  canFire() { return this.cooldown <= 0 && this.reloading <= 0 && this.ammo > 0; }
  update(dt) {
    this.cooldown -= dt;
    this.bloom = Math.max(0, this.bloom - dt * 3);
    if (this.reloading > 0) {
      this.reloading -= dt;
      if (this.reloading <= 0) { const need = this.mag - this.ammo; const take = Math.min(need, this.reserve); this.ammo += take; this.reserve -= take; game.audio.click(); }
    }
  }
  reload() {
    // Nekonečné náboje udržiavajú zásobník plný. R stále prehrá výmenu
    // zásobníka, pri plnom zásobníku update() odoberie z rezervy nulu.
    if (this.reloading > 0 || !this.reloadTime || this.reserve <= 0) return;
    this.reloading = this.reloadTime; game.audio.ui(400, 0.05, 'square', 0.06);
  }
}

class Player extends Character {
  constructor(ax, az) {
    super(false, ax, az);
    this.armor = 50;
    this.weapons = [
      new Weapon({ name: 'PUŠKA VK-7', mag: 30, reserve: 210, interval: 0.1, damage: 28, spread: 1.4, aimSpread: 0.35, reloadTime: 2.1, auto: true, sound: 'rifle', recoil: 0.012 }),
      new Weapon({ name: 'PIŠTOĽ P-9', mag: 12, reserve: 72, interval: 0.16, damage: 34, spread: 1.6, aimSpread: 0.6, reloadTime: 1.4, auto: false, sound: 'pistol', recoil: 0.02 }),
    ];
    this.wi = 0;
    this.camYaw = 0; this.camPitch = -0.1;
    this.recoilKick = 0;
    this.lastShotTime = -100;
  }
  get weapon() { return this.weapons[this.wi]; }
  respawn(ax, az, floorY = 0) {
    this.deathSpot = null;
    this.dead = false; this.health = 100; this.armor = 50;
    this.weapons[0].ammo = 30; this.weapons[0].reserve = 210; this.weapons[1].ammo = this.weapons[1].mag; this.weapons[1].reserve = 72;
    this.weapons.forEach((w) => { w.reloading = 0; w.cooldown = 0; });
    this.body.collisionFilterGroup = CG.PLAYER; this.body.collisionFilterMask = CG.GROUND | CG.STATIC | CG.VEHICLE | CG.PROP | CG.NPC;
    this.body.position.set(game.world.localX(ax), floorY + 0.95, game.world.localZ(az));
    this.body.velocity.set(0, 0, 0);
    this.prevPos.copy(this.body.position);
    this.setChute(false);
    this.inVehicle = null; this.setVisible(true);
    this.camYaw = 0; this.yaw = 0;
  }
  fixedUpdate(dt) {
    if (this.inVehicle) return;
    if(game.rides?.fallen>game.time&&!this.dead)return this.move(dt,_v3.set(0,0,0),false);
    if(gRideActive(game)&&!this.dead)return game.rides.fixed(dt);
    const inp = game.input;
    const dir = _v3.set(0, 0, 0);
    if (!this.dead) {
      const fx = -Math.sin(this.camYaw), fz = -Math.cos(this.camYaw);
      const f = inp.axis('KeyS', 'KeyW'), r = inp.axis('KeyA', 'KeyD');
      dir.set(fx * f + -fz * r, 0, fz * f + fx * r);
      if (dir.lengthSq() > 0) dir.normalize();
      const sprint = inp.shift && !this.aiming && f > 0;
      let speed = this.aiming ? 2.6 : sprint ? 7.6 : 4.4;
      if (this.chuteOpen) speed = 6;
      dir.multiplyScalar(speed);
    }
    this.move(dt, dir, !this.dead && inp.down('Space') && this.grounded);
  }
  update(dt) {
    if (this.inVehicle || this.dead) return;
    const inp = game.input;
    // výber zbrane
    if (inp.hit('KeyR')) this.weapon.reload();
    for (const w of this.weapons) w.update(dt);
    this.aiming = inp.btn(2)&&!this.weapon.item;
    this.aimPitch = game.cameraRig.pitch;
    // padák
    if (!this.grounded && !this.chuteOpen && this.body.velocity.y < -7) {
      const h = this.body.position.y - 0.9 - Math.max(0, this.probeGround());
      if (h > 12) {
        game.hud.prompt('<b>[Space]</b> Otvoriť padák');
        if (inp.hit('Space')) this.setChute(true);
      }
    }
    // natočenie postavy
    const v = this.body.velocity;
    const sp = Math.hypot(v.x, v.z);
    const shooting = inp.btn(0) || game.time - this.lastShotTime < 0.6;
    if (this.aiming || shooting) this.yaw = smoothAngle(this.yaw, this.camYaw, 18, dt);
    else if (sp > 0.6) this.yaw = smoothAngle(this.yaw, Math.atan2(-v.x, -v.z), 10, dt);
    // streľba
    const w = this.weapon;
    const trig = w.auto ? inp.btn(0) : inp.btnHit(0);
    if (trig && !this.chuteOpen) {
      if (w.canFire()) this.fire();
      else if (w.ammo <= 0 && w.reloading <= 0 && inp.btnHit(0)) { if (w.reserve > 0) w.reload(); else game.audio.ui(200, 0.05, 'square', 0.05); }
    }
    // zbieranie ochrany z padlých nepriateľov
    for (const c of game.characters) {
      if (c.dead && c.enemy && !c.civ && !c.looted && c.body.position.distanceTo(this.body.position) < 2.2) {
        c.looted = true; this.armor = Math.min(100, this.armor + 10);
        game.hud.message('+10 vesta', 1.5); game.audio.ui(880, 0.08, 'triangle', 0.1);
      }
    }
    // pomalá regenerácia zdravia
    if (game.time - this.lastDamageTime > 7 && this.health < 100) this.health = Math.min(100, this.health + dt * 4);
  }
  probeGround() {
    const p = this.body.position;
    const hit = physRay(_v1.set(p.x, p.y - 0.95, p.z), _v2.set(p.x, p.y - 400, p.z), MASK_WORLD | CG.VEHICLE);
    return hit ? hit.point.y : 0;
  }
  fire() {
    const w = this.weapon;
    w.cooldown = w.interval;
    this.lastShotTime = game.time;
    const cam = game.camera;
    // cieľový bod = to, na čo mieri stred obrazovky
    const fwd = cam.getWorldDirection(_v1);
    const from = _v2.copy(cam.position);
    const to = _v3.copy(from).addScaledVector(fwd, 900);
    const hit = physRay(from, to, MASK_SHOT, null);
    const ch = segCharacterHit(from, to, 'player', this);
    let target = hit ? hit.point.clone() : to.clone();
    if (ch && (!hit || ch.point.distanceTo(from) < hit.dist)) target = ch.point.clone();
    target = mpTrace(from,target,400) || target;
    const muzzle = this.model.muzzle.getWorldPosition(new THREE.Vector3());
    // ak je bod za postavou (veľmi blízko), mier rovno od kamery
    const dir = target.sub(muzzle);
    if (dir.dot(fwd) < 0.5) dir.copy(fwd); dir.normalize();
    const spread = (this.aiming ? w.aimSpread : w.spread) + w.bloom;
    applySpread(dir, spread * DEG);
    w.bloom = Math.min(2.5, w.bloom + 0.35);
    game.projectiles.spawn('bullet', muzzle, dir.multiplyScalar(850), { damage: w.damage, team: 'player', owner: this, ownerChar: this, tracer: Math.random() < 0.5, thick: 0.04 });
    game.effects.flash(muzzle, _v4.copy(fwd), 0.5);
    game.audio.shot(muzzle, w.sound);
    game.cameraRig.kick(w.recoil * (this.aiming ? 0.6 : 1));
    game.wanted.onPlayerShot(muzzle);
  }
}

function smoothAngle(cur, target, rate, dt) {
  const d = wrapAngle(target - cur);
  return cur + d * (1 - Math.exp(-rate * dt));
}
const _sp1 = new THREE.Vector3(), _sp2 = new THREE.Vector3();
function applySpread(dir, angle) {
  if (angle <= 0) return dir;
  // náhodný rozptyl v kuželi
  const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * angle;
  const perp1 = _sp1.set(0, 1, 0).cross(dir); if (perp1.lengthSq() < 1e-4) perp1.set(1, 0, 0); perp1.normalize();
  const perp2 = _sp2.crossVectors(dir, perp1);
  dir.addScaledVector(perp1, Math.cos(a) * Math.tan(r)).addScaledVector(perp2, Math.sin(a) * Math.tan(r)).normalize();
  return dir;
}
