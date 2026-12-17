
// =====================================================================
//  SEMAFORY NA KRIŽOVATKÁCH + POLÍCIA (hliadky v premávke, zásah pri hľadanosti)
// =====================================================================
// skutočné polohy svetelných signalizácií z mapových dát
let _realSig = null;
function realSignals() { if (_realSig) return _realSig; _realSig = []; const d = PDATA.ip; if (d instanceof Int16Array) for (let i = 0; i < d.length; i += 4) if (d[i] === 6) _realSig.push([d[i + 1] / 2, d[i + 2] / 2]); return _realSig; }
class Signals {
  constructor(net, group) {
    this.ctrl = []; this.map = new Map();
    const city = net.city;
    // kandidáti: uzly, kde sa stretávajú aspoň 3 cesty a aspoň 2 hlavné (do triedy 4)
    const cands = [];
    for (const [k, arr] of net.nodes) {
      if (arr.length < 3) continue;
      const major = arr.filter((o) => city.lines[o.li].cls <= 4).length;
      if (major < 2) continue;
      const [x, z] = k.split(',').map(Number);
      if (realSignals().length && !realSignals().some((p) => Math.hypot(p[0] - x, p[1] - z) < 40)) continue;
      cands.push({ x, z, arr });
    }
    // zhluky blízkych uzlov (rozdelené križovatky) → jeden ovládač
    const used = new Set();
    for (const c of cands) {
      if (used.has(c)) continue;
      const ctl = { x: c.x, z: c.z, app: [], off: Math.random() * 32, state: [] };
      for (const d of cands) if (!used.has(d) && Math.hypot(d.x - c.x, d.z - c.z) < 28) { used.add(d); for (const o of d.arr) ctl.app.push({ li: o.li, end: o.end, x: d.x, z: d.z }); }
      // smer príjazdu a skupina (os)
      let a0 = null;
      for (const ap of ctl.app) {
        const p = city.lines[ap.li].pts, n = p.length / 2, j = ap.end ? n - 1 : 0, j2 = ap.end ? n - 2 : 1;
        const dx = p[j * 2] - p[j2 * 2], dz = p[j * 2 + 1] - p[j2 * 2 + 1], L = Math.hypot(dx, dz) || 1;
        ap.ux = dx / L; ap.uz = dz / L; ap.hw = ROAD_CLS[city.lines[ap.li].cls].w / 2;
        const ang = Math.atan2(ap.uz, ap.ux);
        if (a0 === null) a0 = ang;
        let df = Math.abs(((ang - a0) % Math.PI + Math.PI) % Math.PI); df = Math.min(df, Math.PI - df);
        ap.grp = df < Math.PI / 4 ? 0 : 1;
        ap.ctl = ctl;
        this.map.set(ap.li + ':' + ap.end, ap);
      }
      if (!ctl.app.some((a) => a.grp === 1)) { for (const ap of ctl.app) this.map.delete(ap.li + ':' + ap.end); continue; }
      this.ctrl.push(ctl);
    }
    // vizuál
    const heads = [];
    for (const ctl of this.ctrl) for (const ap of ctl.app) {
      if (city.lines[ap.li].cls > 6) continue;
      const rx = -ap.uz, rz = ap.ux;
      const px = ap.x - ap.ux * 9 + rx * (ap.hw + 1.1), pz = ap.z - ap.uz * 9 + rz * (ap.hw + 1.1);
      if (city.occupied(px, pz, 0.5)) continue;
      ap.head = heads.length; heads.push({ x: px, z: pz, yaw: Math.atan2(-ap.ux, -ap.uz), ap });
    }
    this.heads = heads;
    const n = heads.length;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    const pole = mergeGeometries([colorize(new THREE.CylinderGeometry(0.07, 0.09, 3.6, 6).translate(0, 1.8, 0), 0x3a3d40), colorize(new THREE.BoxGeometry(0.34, 1.0, 0.26).translate(0, 3.05, 0), 0x1d1f21), colorize(new THREE.BoxGeometry(0.42, 1.1, 0.04).translate(0, 3.05, -0.14), 0x111213)]);
    this.poleMesh = new THREE.InstancedMesh(pole, city.mats.veg, Math.max(1, n));
    const lampGeo = new THREE.CircleGeometry(0.1, 10);
    this.lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.lamps = [0, 1, 2].map(() => new THREE.InstancedMesh(lampGeo, this.lampMat, Math.max(1, n)));
    heads.forEach((h, i) => {
      q.setFromAxisAngle(UP, h.yaw);
      m4.compose(p.set(h.x, 0, h.z), q, s); this.poleMesh.setMatrixAt(i, m4);
      [3.36, 3.05, 2.74].forEach((y, k) => { const off = new THREE.Vector3(0, y, 0.135).applyQuaternion(q); m4.compose(p.set(h.x + off.x, off.y, h.z + off.z), q, s); this.lamps[k].setMatrixAt(i, m4); this.lamps[k].setColorAt(i, new THREE.Color(0.05, 0.05, 0.05)); });
    });
    this.poleMesh.count = n; this.poleMesh.castShadow = true; this.poleMesh.computeBoundingSphere(); group.add(this.poleMesh);
    for (const l of this.lamps) { l.count = n; l.computeBoundingSphere(); group.add(l); }
    // stopčiary
    const sp = [];
    for (const h of heads) {
      const ap = h.ap, rx = -ap.uz, rz = ap.ux, cx = ap.x - ap.ux * 10.5, cz = ap.z - ap.uz * 10.5;
      const q4 = [[cx - ap.ux * 0.2, cz - ap.uz * 0.2], [cx + ap.ux * 0.2, cz + ap.uz * 0.2], [cx + ap.ux * 0.2 + rx * ap.hw, cz + ap.uz * 0.2 + rz * ap.hw], [cx - ap.ux * 0.2 + rx * ap.hw, cz - ap.uz * 0.2 + rz * ap.hw]];
      const y = 0.056;
      for (const j of [0, 1, 2, 0, 2, 3]) sp.push(q4[j][0], y, q4[j][1]);
      // šípka v jazdnom pruhu pred stopčiarou
      const lc = ap.hw / 2, ax0 = ap.x - ap.ux * 17 + rx * lc, az0 = ap.z - ap.uz * 17 + rz * lc;
      const P = (a, b) => [ax0 + ap.ux * a + rx * b, az0 + ap.uz * a + rz * b];
      const arrow = [[P(0, -0.09), P(2.4, -0.09), P(2.4, 0.09)], [P(0, -0.09), P(2.4, 0.09), P(0, 0.09)], [P(2.4, -0.42), P(3.6, 0), P(2.4, 0.42)]];
      for (const t of arrow) for (const v of t) sp.push(v[0], y, v[1]);
    }
    if (sp.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(sp.length).map((v, i) => (i % 3 === 1 ? 1 : 0)), 3)); group.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xf0f0ea, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }))); }
    this.t = 0;
  }
  // stav skupiny: cyklus 32 s – skupina 0 zelená 0–12, oranžová 12–15, červená všade 15–16; skupina 1 posunutá o 16 s
  stateOf(ctl, grp) {
    const t = ((game.time + ctl.off) % 32) - grp * 16, tt = (t + 32) % 32;
    return tt < 12 ? 'g' : tt < 15 ? 'y' : 'r';
  }
  at(li, end) { const ap = this.map.get(li + ':' + end); if (!ap) return null; return { state: this.stateOf(ap.ctl, ap.grp), x: ap.x, z: ap.z }; }
  update(dt) {
    this.t -= dt; if (this.t > 0) return; this.t = 0.25;
    const C = [[2.6, 0.12, 0.08], [2.6, 1.5, 0.08], [0.15, 2.4, 0.7]], OFF = [0.06, 0.05, 0.04];
    const col = new THREE.Color();
    this.heads.forEach((h, i) => {
      const st = this.stateOf(h.ap.ctl, h.ap.grp), on = st === 'r' ? 0 : st === 'y' ? 1 : 2;
      for (let k = 0; k < 3; k++) { if (k === on) col.setRGB(C[k][0], C[k][1], C[k][2]); else col.setRGB(OFF[k], OFF[k], OFF[k]); this.lamps[k].setColorAt(i, col); }
    });
    for (const l of this.lamps) if (l.instanceColor) l.instanceColor.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- policajné auto
function makePolice(car) {
  car.police = true; car.name = 'Policajné auto';
  const tex = textTex(512, 32, (c, w, h) => { c.fillStyle = '#16388f'; c.fillRect(0, 0, w, h); c.fillStyle = '#d8e83a'; c.fillRect(0, 0, w, 3); c.fillRect(0, h - 3, w, 3); c.fillStyle = '#fff'; c.font = 'bold 22px Arial'; c.textAlign = 'center'; c.fillText('POLÍCIA', w * 0.3, 24); c.fillText('POLÍCIA', w * 0.75, 24); });
  const dm = decalMat(tex); dm.userData.own = true; dm.userData.ownMap = true;
  for (const sg of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 0.24), dm); m.position.set(sg * 0.896, 0.02, 0.05); m.rotation.y = sg * Math.PI / 2; car.root.add(m); }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.26), MAT.metalDark); bar.position.set(0, 0.83, 0.62); car.root.add(bar);
  car.sirenMats = [];
  for (const sg of [-1, 1]) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x0c1a40 }); mat.userData.own = true;
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.22), mat); l.position.set(sg * 0.3, 0.9, 0.62); car.root.add(l); car.sirenMats.push(mat);
  }
  car.sirenOn = false; car.sirenT = 0;
  return car;
}
AudioManager.prototype.siren = function (pos, up) {
  if (!this.ctx || this.voices > 40) return;
  const sp = this.spatial(pos, 20, 700); if (!sp || sp.gain < 0.01) return;
  const ctx = this.ctx, t = ctx.currentTime, dur = 0.62;
  const ch = this._chain(sp, dur + 0.05);
  const o = ch.add(ctx.createOscillator()); o.type = 'sawtooth';
  o.frequency.setValueAtTime(up ? 640 : 980, t); o.frequency.linearRampToValueAtTime(up ? 980 : 640, t + dur);
  const lp = ch.add(ctx.createBiquadFilter()); lp.type = 'lowpass'; lp.frequency.value = 2200;
  const g = ch.add(ctx.createGain()); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.04); g.gain.setValueAtTime(0.16, t + dur - 0.05); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.connect(lp); lp.connect(g); g.connect(ch.input); o.start(t); o.stop(t + dur + 0.02);
};
function policeFx(car, dt) {
  if (!car.sirenMats) return;
  if (!car.sirenOn || car.destroyed) { car.sirenMats[0].color.setHex(0x0c1a40); car.sirenMats[1].color.setHex(0x0c1a40); return; }
  car.sirenT += dt;
  const ph = Math.floor(car.sirenT * 6) % 2;
  car.sirenMats[0].color.setRGB(ph ? 0.05 : 0.3, ph ? 0.1 : 0.6, ph ? 0.3 : 4.0);
  car.sirenMats[1].color.setRGB(ph ? 0.3 : 0.05, ph ? 0.6 : 0.1, ph ? 4.0 : 0.3);
  car.wailT = (car.wailT || 0) - dt;
  if (car.wailT <= 0) { car.wailT = 0.62; car.wailUp = !car.wailUp; game.audio.siren(tv(car.body.position, new THREE.Vector3()), car.wailUp); }
}
// ---------------------------------------------------------------- policajný vodič (navigácia po uliciach k hráčovi)
class PoliceDriver {
  constructor(car) {
    this.v = car; car.driver = this; car.ai = this; this.isAI = true; this.dead = false; this.retreat = false;
    this.route = null; this.k = 0; this.routeT = 0; this.losT = 0; this.los = false; this.deployed = false; this.stuck = 0; this.revT = 0;
    car.sirenOn = true; car.ctrl.collective = null; car.body.allowSleep = false;
  }
  onDamaged() {}
  onVehicleDestroyed() { this.dead = true; }
  update(dt) {
    const v = this.v, c = v.ctrl; if (v.destroyed) { this.dead = true; return; }
    policeFx(v, dt);
    const p = v.body.position, pl = game.player, tgt = pl.inVehicle ? pl.inVehicle.body.position : pl.body.position;
    const ax = game.world.absX(p.x), az = game.world.absZ(p.z), tx = game.world.absX(tgt.x), tz = game.world.absZ(tgt.z);
    const dist = Math.hypot(tx - ax, tz - az);
    // videnie hráča
    this.losT -= dt;
    if (this.losT <= 0) { this.losT = 0.3; this.los = !pl.dead && dist < 160 && hasLOS(_v1.set(p.x, p.y + 1.3, p.z), _v2.set(tgt.x, tgt.y + 0.8, tgt.z), v.body, pl.inVehicle ? pl.inVehicle.body : null); if (this.los) game.wanted.reportSeen(this); }
    if (this.retreat) { c.throttle = 0; c.handbrake = true; return; }
    // trasa po uliciach
    this.routeT -= dt;
    if (this.routeT <= 0 || !this.route) {
      this.routeT = 3;
      const known = game.time - game.wanted.lastSeen < 6;
      const gx = known ? tx : game.world.absX(game.wanted.lastKnown.x), gz = known ? tz : game.world.absZ(game.wanted.lastKnown.z);
      // Mestská sieť neobsahuje rolovacie dráhy ani služobné cesty.
      if (inBaseAbs(ax, az) && inBaseAbs(gx, gz)) this.route = airfieldRoute(ax, az, gx, gz);
      else if (inBaseAbs(ax, az)) this.route = baseLeg(ax, az).concat(gx, gz);
      else this.route = game.nav.route(ax, az, gx, gz) || [ax, az, gx, gz];
      this.k = 2;
    }
    let wx, wz;
    if ((dist < 35 && this.los) || !this.route) { wx = tx; wz = tz; }
    else {
      const r = this.route;
      while (this.k < r.length - 2 && Math.hypot(r[this.k] - ax, r[this.k + 1] - az) < 9) this.k += 2;
      wx = r[this.k]; wz = r[this.k + 1];
    }
    const fwd = v.forward(_v3), dx = wx - ax, dz = wz - az, dd = Math.hypot(dx, dz) || 1;
    const ang = Math.atan2(dx * -fwd.z + dz * fwd.x, dx * fwd.x + dz * fwd.z);
    let target = dd < 15 ? 10 : 22;
    if (Math.abs(ang) > 0.6) target = 8;
    // príjazd k hráčovi: zastaviť a vysadiť policajtov
    if (dist < 16 && this.los) target = 0;
    const vf = v.body.velocity.x * fwd.x + v.body.velocity.z * fwd.z;
    if (this.revT > 0) { this.revT -= dt; c.throttle = -0.8; c.steer = -clamp(ang * 2, -1, 1); c.handbrake = false; return; }
    if (target === 0) { c.throttle = vf > 1 ? -1 : 0; c.handbrake = vf <= 1; }
    else { c.throttle = clamp((target - vf) * 0.4, -1, 1); c.handbrake = false; }
    c.steer = clamp(ang * 2.2, -1, 1); c.fire = false; c.hasAim = false;
    const sp = v.speed;
    this.stuck = sp < 0.6 && target > 0 ? this.stuck + dt : 0;
    if (this.stuck > 2.5) { this.revT = 1.6; this.stuck = 0; this.routeT = 0; }
    if (v.flipTimer > 3) { v.unflip(); v.flipTimer = 0; }
    if (!this.deployed && dist < 22 && sp < 2 && this.los) this.deploy();
  }
  deploy() {
    this.deployed = true;
    const v = this.v, f = v.forward(_v3);
    for (const sg of [-1, 1]) {
      const ex = v.body.position.x - f.z * sg * 2.0, ez = v.body.position.z + f.x * sg * 2.0;
      const ax = game.world.absX(ex), az = game.world.absZ(ez);
      const patrol = { n: 1, pts: [[ax, az], [ax + 0.5, az]] };
      const s = new Soldier(patrol, 0); s.police = true; s.health = s.maxHealth = 70;
      makeOfficer(s);
      s.state = 'attack'; s.lastSeen.copy(game.focusPos); s.alertPos.copy(game.focusPos);
      game.soldiers.push(s);
    }
  }
}
function makeOfficer(s) {
  if (!MAT.police) {
    const tex = canvasTex(256, (g, sz) => { g.fillStyle = '#1d2b47'; g.fillRect(0, 0, sz / 2, sz); for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; g.fillRect(Math.random() * sz / 2, Math.random() * sz, 2, 2); } g.fillStyle = '#fff'; g.fillRect(sz / 2, 0, sz / 2, sz); }, { repeat: false });
    MAT.police = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, flatShading: true, roughness: 0.8 });
  }
  s.model.root.traverse((o) => { if (o.isMesh && o.material === soldierMaterial(true)) o.material = MAT.police; });
}
// ---------------------------------------------------------------- napojenie
Game.prototype.initPolice = function () {
  this.signals = new Signals(this.trafficMgr.net, this.base.group);
};
// semafory v premávke
(function () {
  const up = TrafficDriver.prototype.update;
  TrafficDriver.prototype.update = function (dt) {
    up.call(this, dt);
    const v = this.v; if (this.dead || v.traffic !== this) return;
    if (v.police) policeFx(v, dt);
    const sig = game.signals && game.signals.at(this.li, this.dir > 0 ? 1 : 0);
    if (!sig || sig.state === 'g') return;
    const p = v.body.position, dN = Math.hypot(game.world.absX(p.x) - sig.x, game.world.absZ(p.z) - sig.z);
    if (dN < 10.5 || (sig.state === 'y' && dN < 18)) return; // už za čiarou / nestihne zastaviť
    const c = v.ctrl, fwd = v.forward(_v3), vf = v.body.velocity.x * fwd.x + v.body.velocity.z * fwd.z;
    const target = Math.max(0, (dN - 12.5) * 0.55);
    if (target < 0.5) { c.throttle = vf > 0.8 ? -1 : 0; c.handbrake = vf <= 0.8; this.stuck = 0; }
    else if (vf > target) { c.throttle = -clamp((vf - target) * 0.4, 0, 1); }
  };
})();
// hliadky polície medzi bežnou premávkou
(function () {
  const sp = TrafficManager.prototype.spawn;
  TrafficManager.prototype.spawn = function () {
    const n0 = this.list.length; sp.call(this);
    if (this.list.length > n0 && Math.random() < 0.12) { const td = this.list[this.list.length - 1]; if (!td.v.police) makePolice(td.v); }
  };
  const upd = TrafficManager.prototype.update;
  TrafficManager.prototype.update = function (dt) {
    upd.call(this, dt);
    // policajná hliadka zbadá hľadaného hráča → zásah
    if (game.wanted.stars > 0) for (const td of this.list) {
      if (td.dead || !td.v.police || td.v.traffic !== td) continue;
      if (td.v.body.position.distanceTo(game.focusPos) < 180) {
        td.dead = true; td.v.traffic = null; td.v.driver = null;
        const ai = new PoliceDriver(td.v); game.wanted.units.push({ v: td.v, ai, kind: 'police' }); game.ais.push(ai);
      }
    }
  };
})();
// hľadanosť: v meste najprv polícia, armáda až pri vyššej úrovni
(function () {
  const W = WantedSystem.prototype;
  const inCity = () => { const ax = game.world.absX(game.focusPos.x), az = game.world.absZ(game.focusPos.z); return !(ax > BASE.minX - 250 && ax < BASE.maxX + 250 && az > BASE.minZ - 250 && az < BASE.maxZ + 250); };
  const req = W.required;
  W.required = function (type) {
    const s = this.stars;
    if (type === 'police') return s >= 1 ? Math.min(3, s + (s >= 2 ? 1 : 0)) : 0;
    if (type === 'car' && inCity()) return s >= 3 ? 2 : 0;
    return req.call(this, type);
  };
  const spawnU = W.spawnUnit;
  W.spawnUnit = function (type) {
    if (type !== 'police') return spawnU.call(this, type);
    const city = game.city, fp = game.focusPos, ax = game.world.absX(fp.x), az = game.world.absZ(fp.z);
    if (inBaseAbs(ax, az)) {
      // Vyber priechodný nástupný bod na ceste, nikdy priamo na vzletovej dráhe.
      const posts = [[-692,330], [INNER_X,225], [INNER_X,75], [-564,60], [-410,60], [-235,60],
        [-64,60], [103,60], [265,60], [430,60], [560,157], [560,240], [-315,-73], [-32,-72],
        [115,-100], [182,-74], [395,-92], [-645,-135], [-455,-160], [540,-160], [-93,451]];
      posts.sort((p,q) => Math.hypot(ax-p[0],az-p[1]) - Math.hypot(ax-q[0],az-q[1]));
      for (const [x,z] of posts) {
        if (Math.hypot(ax-x,az-z) < 105) continue;
        const lx = game.world.localX(x), lz = game.world.localZ(z);
        if (game.vehicles.some(v => Math.hypot(v.body.position.x-lx, v.body.position.z-lz) < 8)) continue;
        if (physRay(_v1.set(lx,22,lz), _v2.set(lx,0.2,lz), CG.STATIC | CG.VEHICLE)) continue;
        const route = airfieldRoute(x,z,ax,az);
        return this.dispatchPolice(x,z,route[2],route[3]);
      }
    }
    if (!city) return;
    for (let k = 0; k < 12; k++) {
      const a = rand(0, 6.28), d = rand(220, 380);
      const r = city.nearestRoad(ax + Math.cos(a) * d, az + Math.sin(a) * d, 6, 1, 80); if (!r) continue;
      if (Math.hypot(r.x - ax, r.z - az) < 150 || city.occupied(r.x, r.z, 3)) continue;
      this.dispatchPolice(r.x, r.z, ax, az);
      game.hud.message('Polícia je na ceste!', 2);
      return;
    }
  };
  W.dispatchPolice = function (x,z,tx,tz) {
    const car = makePolice(new Car(x, z, Math.atan2(x-tx, z-tz), false, 'sedan', 0));
    game.vehicles.push(car);
    const ai = new PoliceDriver(car);
    this.units.push({ v: car, ai, kind: 'police' });
    game.ais.push(ai);
  };
  // jednotky počítať podľa druhu (polícia je tiež „auto“)
  const upd = W.update;
  W.update = function (dt) {
    upd.call(this, dt);
    // spawn polície (pôvodná slučka pozná len vojenské typy)
    this.policeT = (this.policeT || 0) - dt;
    if (this.policeT <= 0 && !this.disabled && game.player && !game.player.dead) {
      this.policeT = 3;
      const need = this.required('police');
      const have = this.units.filter((x) => x.kind === 'police' && !x.v.destroyed && !x.ai.retreat).length;
      if (have < need) this.spawnUnit('police');
    }
  };
  // streľba v blízkosti polície → hľadanosť
  const shot = W.onPlayerShot;
  W.onPlayerShot = function (pos) {
    shot.call(this, pos);
    const near = game.vehicles.some((v) => v.police && !v.destroyed && v.body.position.distanceTo(pos) < 90) || game.soldiers.some((s) => s.police && !s.dead && s.body.position.distanceTo(pos) < 90);
    if (near && this.stars < 1) { this.addHeat(30, 1); game.hud.message('Polícia počula streľbu!', 2); }
  };
})();
