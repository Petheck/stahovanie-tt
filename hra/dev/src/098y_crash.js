// =====================================================================
//  NÁRAZY: deformácia auta v mieste nárazu podľa rýchlosti (škrabance → preliačiny → pokrčená
//  karoséria), lámanie lámp a stĺpov, odhodenie lavičiek/košov/stojanov, hydrant strieka vodu,
//  praskliny a úlomky na budovách, iskry pri šúchaní o zvodidlá a steny
// =====================================================================
// správanie zrazených objektov: fall = zlomí sa a padne, knock = odletí (dynamické teleso), rigid = pevný
const CRASH_PROPS = {
  lamp: { t: 'fall', v: 5.0, keep: 0.8 }, pole: { t: 'fall', v: 9.5, keep: 0.6 }, info: { t: 'fall', v: 3.5, keep: 0.9 },
  charge: { t: 'fall', v: 6, keep: 0.8 }, post: { t: 'knock', v: 3.5, m: 45, keep: 0.92 },
  bin: { t: 'knock', v: 2.2, m: 12, keep: 0.96 }, bench: { t: 'knock', v: 3.5, m: 45, keep: 0.9 }, bike: { t: 'knock', v: 3, m: 25, keep: 0.94 },
  hydrant: { t: 'knock', v: 4.5, m: 60, keep: 0.85, water: true }, vending: { t: 'knock', v: 6.5, m: 220, keep: 0.7 },
  recycle: { t: 'knock', v: 6, m: 300, keep: 0.65 }, art: { t: 'knock', v: 8, m: 150, keep: 0.75 }, bollard: { t: 'fall', v: 13, keep: 0.5 },
};
// textúry škrabancov a prasklín (procedurálne)
const CRASHT = {};
function crashTex() {
  if (CRASHT.scratch) return CRASHT;
  const mk = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  CRASHT.scratch = mk(256, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      const y = h * (0.25 + Math.random() * 0.5), x0 = Math.random() * w * 0.3, x1 = w * (0.6 + Math.random() * 0.4), sl = (Math.random() - 0.5) * 14;
      g.strokeStyle = `rgba(${200 + Math.random() * 55 | 0},${200 + Math.random() * 55 | 0},${205 + Math.random() * 50 | 0},${0.25 + Math.random() * 0.6})`;
      g.lineWidth = 0.6 + Math.random() * 1.6; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y + sl); g.stroke();
    }
    // odretý lak (tmavší podklad) uprostred
    const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * 0.45); gr.addColorStop(0, 'rgba(60,60,62,0.55)'); gr.addColorStop(1, 'rgba(60,60,62,0)');
    g.globalCompositeOperation = 'destination-over'; g.fillStyle = gr; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
  });
  CRASHT.crack = mk(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const gr = g.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w * 0.48); gr.addColorStop(0, 'rgba(40,36,32,0.85)'); gr.addColorStop(0.35, 'rgba(70,64,58,0.45)'); gr.addColorStop(1, 'rgba(90,84,78,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(20,18,16,0.9)';
    const branch = (x, y, a, len, wdt, d) => { if (d > 4 || len < 6) return; let cx = x, cy = y; g.lineWidth = wdt; g.beginPath(); g.moveTo(cx, cy); const n = 4 + (Math.random() * 4 | 0); for (let k = 0; k < n; k++) { a += (Math.random() - 0.5) * 0.9; cx += Math.cos(a) * len / n; cy += Math.sin(a) * len / n; g.lineTo(cx, cy); if (Math.random() < 0.3) { g.stroke(); branch(cx, cy, a + (Math.random() - 0.5) * 1.6, len * 0.55, wdt * 0.6, d + 1); g.beginPath(); g.moveTo(cx, cy); } } g.stroke(); };
    for (let i = 0; i < 9; i++) branch(w / 2, h / 2, Math.random() * 6.28, 70 + Math.random() * 50, 2.6, 0);
  });
  CRASHT.scratchMat = new THREE.MeshStandardMaterial({ map: CRASHT.scratch, transparent: true, depthWrite: false, metalness: 0.6, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  CRASHT.crackMat = new THREE.MeshStandardMaterial({ map: CRASHT.crack, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  CRASHT.plane = new THREE.PlaneGeometry(1, 1);
  return CRASHT;
}
// ---------------------------------------------------------------- deformácia karosérie
function carMeshes(car) {
  const out = [];
  (car.chassisGroup || car.root).traverse((m) => {
    if (!m.isMesh || !m.geometry || m.userData.decal || (car.wheelMeshes && car.wheelMeshes.includes(m)) || (car.lightRig && m === car.lightRig.rig)) return;
    let p = m; while (p && p !== car.root) { if (car.wheelMeshes && car.wheelMeshes.includes(p)) return; p = p.parent; }
    out.push(m);
  });
  return out;
}
// lx,ly,lz = bod nárazu v súradniciach auta, nx,ny,nz = smer do auta, v = rýchlosť nárazu (m/s)
function carDent2(car, lx, ly, lz, v, nx = null, ny = 0, nz = 0) {
  // 4–8 m/s: preliačina pár cm; 15 m/s (54 km/h): ~25 cm; 25+ m/s: pokrčená predná/zadná časť až ~55 cm
  const depth = Math.min(0.55, Math.max(0, (v - 3.2) * 0.021) + Math.max(0, v - 14) * 0.012), R = 0.5 + Math.min(1.1, v * 0.045);
  if (depth <= 0.006) return;
  if (nx === null) { nx = -lx; nz = -lz; ny = 0; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; }
  const P = new THREE.Vector3(lx, ly, lz), N = new THREE.Vector3(nx, ny * 0.4, nz).normalize(), lp = new THREE.Vector3(), ln = new THREE.Vector3();
  car.root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(car.root.matrixWorld).invert(), rel = new THREE.Matrix4(), inv = new THREE.Matrix4(), nm = new THREE.Matrix3();
  for (const m of carMeshes(car)) {
    if (!m.userData.ownGeo) { m.geometry = m.geometry.clone(); m.userData.ownGeo = true; }
    const g = m.geometry, pos = g.attributes.position; if (!pos) continue;
    rel.multiplyMatrices(rootInv, m.matrixWorld); inv.copy(rel).invert(); lp.copy(P).applyMatrix4(inv);
    nm.setFromMatrix4(inv); ln.copy(N).applyMatrix3(nm).normalize();
    let changed = false;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), d = Math.hypot(x - lp.x, y - lp.y, z - lp.z);
      if (d > R) continue;
      const f = 1 - d / R, k = depth * f * f * (0.7 + 0.6 * Math.abs(Math.sin(i * 12.9898 + v)));
      pos.setXYZ(i, x + ln.x * k, y + ln.y * k - k * 0.12, z + ln.z * k); changed = true;
    }
    if (changed) { pos.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); }
  }
  car.dents = (car.dents || 0) + 1;
}
// škrabanec (odretý lak) v mieste kontaktu
function carScratch(car, lx, ly, lz, nx, ny, nz, size) {
  const T = crashTex(); car.scratches = car.scratches || [];
  if (car.scratches.length >= 10) { const o = car.scratches.shift(); o.parent && o.parent.remove(o); }
  const m = new THREE.Mesh(T.plane, T.scratchMat); m.userData.decal = true;
  m.scale.set(size * (1.3 + Math.random() * 0.8), size * (0.35 + Math.random() * 0.25), 1);
  m.position.set(lx - nx * 0.015, ly, lz - nz * 0.015);
  m.lookAt(m.position.x - nx, m.position.y - ny * 0.3, m.position.z - nz); m.rotateZ((Math.random() - 0.5) * 0.5);
  car.root.add(m); car.scratches.push(m);
}
// ---------------------------------------------------------------- zrazené objekty
class CrashWorld {
  constructor() {
    this.fallen = []; this.debris = []; this.cracks = []; this.queue = []; this.water = [];
    this.lampLookup = null; this.infraLookup = null;
  }
  infraInst(kind, i) {
    if (!this.infraLookup) { this.infraLookup = new Map(); for (const im of game.infra.tiles) { const k = im.userData.kind, idx = im.userData.idx; if (!idx) continue; idx.forEach((ii, c) => this.infraLookup.set(k + ':' + ii, [im, c])); } }
    return this.infraLookup.get(kind + ':' + i);
  }
  hide(im, c) { const m4 = new THREE.Matrix4(); im.getMatrixAt(c, m4); const keep = m4.clone(); m4.makeScale(0, 0, 0); im.setMatrixAt(c, m4); im.instanceMatrix.needsUpdate = true; return keep; }
  // volané z kolízie vozidla s objektom (ešte pred riešením kontaktu – rýchlosť je pred nárazom)
  hit(ci, veh, v, contact) {
    const C = game.colliders; if (!C || C.dead[ci]) return;
    const st = C.src[ci * 3], sa = C.src[ci * 3 + 1], sb = C.src[ci * 3 + 2];
    const kind = st === 2 ? 'lamp' : st === 1 ? C.kinds[sa] : null;
    const P = kind && CRASH_PROPS[kind];
    // ľahké zvozidlá (bus má veľkú hmotnosť – zlomí aj pomalšie)
    const mass = veh.body.mass || 1200, eff = v * Math.min(1.6, Math.sqrt(mass / 1300));
    if (!P || eff < P.v) {
      if (v > 4) this.sparks(contact, veh, v);
      return;
    }
    // označiť všetky kvádre toho istého objektu ako zničené
    for (let k = Math.max(0, ci - 6); k < Math.min(C.n, ci + 7); k++) if (C.src[k * 3] === st && C.src[k * 3 + 1] === sa && C.src[k * 3 + 2] === sb) C.dead[k] = 1;
    const vel = veh.body.velocity;
    this.queue.push({ kind, st, sa, sb, ci, P, vx: vel.x, vy: vel.y, vz: vel.z, veh, v });
  }
  sparks(contact, veh, v) {
    if (!contact || (veh._spT || 0) > game.time) return; veh._spT = game.time + 0.12;
    const p = _v1.set(contact.bi.position.x + contact.ri.x, contact.bi.position.y + contact.ri.y, contact.bi.position.z + contact.ri.z);
    game.effects.impact(p, _v2.set(-contact.ni.x, -contact.ni.y, -contact.ni.z), 'metal');
  }
  // spracovanie mimo kroku fyziky (telesá sa nesmú pridávať/odoberať počas kroku)
  update(dt) {
    const C = game.colliders;
    while (this.queue.length) {
      const q = this.queue.shift();
      // telesá zásobníka priradené tomuto objektu vypnúť hneď
      if (C) for (const b of C.pool) if (b.userData.on && b.userData.ci >= 0 && C.dead[b.userData.ci]) { game.physics.removeBody(b); b.userData.on = false; b.userData.ci = -1; }
      if (C) C.last = [1e9, 1e9];
      // auto pri zlomení objektu stratí len časť rýchlosti (kontakt ho na okamih zastavil)
      const vb = q.veh.body; if (!q.veh.destroyed) { vb.velocity.set(q.vx * q.P.keep, q.vy * 0.5 + vb.velocity.y * 0.5, q.vz * q.P.keep); }
      const x = C.L[q.ci * 7], z = C.L[q.ci * 7 + 1];
      if (q.st === 2) this.breakLamp(q.sa, q.sb, q);
      else this.breakInfra(q.kind, q.sb, q, x, z);
      game.audio.impact(_v1.set(game.world.localX(x), 1, game.world.localZ(z)), true);
      if (game.wanted && q.veh === game.player.inVehicle) game.wanted.addHeat && game.wanted.addHeat(2, 0);
    }
    this.tickFallen(dt); this.tickDebris(dt); this.tickWater(dt);
  }
  breakLamp(ti, c, q) {
    const im = game.city.lampTiles[ti]; if (!im) return;
    const m4 = this.hide(im, c);
    // svetlo, svetelná škvrna a žiara lampy zhasnú
    for (const t of game.nightTiles || []) if (t.tile === im) { if (t.heads) { t.heads[c * 2] = 1e9; t.heads[c * 2 + 1] = 1e9; } if (t.pools) { t.pools.setMatrixAt(c, new THREE.Matrix4().makeScale(0, 0, 0)); t.pools.instanceMatrix.needsUpdate = true; } }
    const mesh = new THREE.Mesh(im.geometry, im.material); mesh.castShadow = true; mesh.receiveShadow = true;
    m4.decompose(mesh.position, mesh.quaternion, mesh.scale);
    this.addFalling(mesh, q, 6.5);
    // iskry a sklo z hlavy lampy
    const bp = _v3.set(game.world.localX(mesh.position.x), mesh.position.y + 0.6, game.world.localZ(mesh.position.z));
    game.effects.impact(bp, null, 'metal');
  }
  breakInfra(kind, i, q, x, z) {
    const inst = this.infraInst(kind, i); if (!inst) return;
    const [im, c] = inst, m4 = this.hide(im, c);
    const mesh = new THREE.Mesh(im.geometry, im.material); mesh.castShadow = true; mesh.receiveShadow = true;
    m4.decompose(mesh.position, mesh.quaternion, mesh.scale);
    if (q.P.t === 'fall') { this.addFalling(mesh, q, kind === 'pole' ? 9 : 2.2); return; }
    // odletí: dynamické teleso v tvare kolízneho kvádra
    const C = game.colliders, L = C.L, ci = q.ci * 7, hx = L[ci + 3], hy = L[ci + 4], hz = L[ci + 5];
    const b = new CANNON.Body({ mass: q.P.m, material: game.pmat.prop, collisionFilterGroup: CG.PROP, collisionFilterMask: MASK_ALL, allowSleep: true, sleepSpeedLimit: 0.25, sleepTimeLimit: 1.2 });
    b.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz)));
    b.position.set(game.world.localX(L[ci]), L[ci + 6] + 0.05, game.world.localZ(L[ci + 1])); b.quaternion.setFromAxisAngle(_pcUp, L[ci + 2]);
    const sp = Math.hypot(q.vx, q.vz), k = Math.min(1.25, 0.75 + 30 / (q.P.m + 20));
    b.velocity.set(q.vx * k + (Math.random() - 0.5) * 1.5, Math.min(6, 1.2 + sp * 0.18), q.vz * k + (Math.random() - 0.5) * 1.5);
    b.angularVelocity.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 6);
    b.linearDamping = 0.08; b.angularDamping = 0.25; b.userData = { kind: 'debrisProp' };
    game.physics.addBody(b);
    // mesh: pôvod modelu je pri zemi, stred kvádra o hy vyššie (posun v rámci objektu)
    const holder = new THREE.Group(); mesh.position.set(0, -hy, 0); mesh.quaternion.identity(); holder.add(mesh); game.base.group.add(holder);
    if (this.debris.length >= 24) this.freeze(this.debris.shift());
    this.debris.push({ b, holder, t: 0 });
    if (q.P.water) this.water.push({ x, z, y: L[ci + 6] - hy, t: 0 });
    for (let k2 = 0; k2 < 3; k2++) game.effects.addDebris(_v1.set(b.position.x, b.position.y, b.position.z), 0.03);
  }
  addFalling(mesh, q, height) {
    game.base.group.add(mesh);
    const dir = new THREE.Vector3(q.vx, 0, q.vz); if (dir.lengthSq() < 0.01) dir.set(1, 0, 0); dir.normalize();
    const axis = new THREE.Vector3(dir.z, 0, -dir.x), q0 = mesh.quaternion.clone();
    // pád: rýchlejší pri väčšej rýchlosti; zastaví sa ležiac na zemi
    if (this.fallen.length >= 30) { const o = this.fallen.shift(); o.mesh.parent && o.mesh.parent.remove(o.mesh); }
    this.fallen.push({ mesh, axis, q0, t: 0, w0: Math.min(2.5, q.v * 0.12), a: 0, wv: Math.min(2.5, q.v * 0.12), h: height, done: false });
  }
  tickFallen(dt) {
    for (const f of this.fallen) {
      if (f.done) continue;
      f.t += dt;
      // tuhý stĺp otáčajúci sa okolo päty: zrýchlenie gravitácie ~ (3g/2L)·sin(a)
      f.wv += (1.5 * 9.81 / Math.max(1, f.h)) * Math.sin(Math.max(0.05, f.a)) * dt; f.a += f.wv * dt;
      const lim = Math.PI / 2 - 0.06;
      if (f.a >= lim) { f.a = lim; if (f.wv > 1.2) { f.wv *= -0.22; } else { f.wv = 0; f.done = true; } }
      f.mesh.quaternion.setFromAxisAngle(f.axis, f.a).multiply(f.q0);
      if (f.done) { const p = _v1.set(game.world.localX(f.mesh.position.x) + f.axis.z * -f.h * 0.9, 0.3, game.world.localZ(f.mesh.position.z) + f.axis.x * f.h * 0.9); game.effects.impact(p, null, 'concrete'); game.audio.impact(p, true); }
    }
  }
  tickDebris(dt) {
    for (let k = this.debris.length - 1; k >= 0; k--) {
      const d = this.debris[k]; d.t += dt; const b = d.b;
      d.holder.position.set(game.world.absX(b.position.x), b.position.y, game.world.absZ(b.position.z));
      d.holder.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      if ((b.sleepState === CANNON.Body.SLEEPING && d.t > 2) || d.t > 25 || b.position.y < -30) { this.freeze(d); this.debris.splice(k, 1); }
    }
  }
  freeze(d) { game.physics.removeBody(d.b); this.restN = (this.restN || 0) + 1; (this.rest = this.rest || []).push(d.holder); if (this.rest.length > 60) { const o = this.rest.shift(); o.parent && o.parent.remove(o); } }
  tickWater(dt) {
    for (let k = this.water.length - 1; k >= 0; k--) {
      const w = this.water[k]; w.t += dt; if (w.t > 40) { this.water.splice(k, 1); continue; }
      const x = game.world.localX(w.x), z = game.world.localZ(w.z), n = 3;
      for (let i = 0; i < n; i++) game.effects.smoke.emit(x, w.y + 0.4, z, rand(-0.6, 0.6), rand(6.5, 8.5) * (1 - w.t / 60), rand(-0.6, 0.6), rand(1.0, 1.5), 0.08, 0.35, 0.72, 0.8, 0.88, 0.55, 0.3, 9.8);
    }
  }
  // prasklina + úlomky na budove / múre
  crack(wx, wy, wz, nx, ny, nz, v) {
    const T = crashTex();
    if (this.cracks.length >= 40) { const o = this.cracks.shift(); o.parent && o.parent.remove(o); }
    const m = new THREE.Mesh(T.plane, T.crackMat), s = Math.min(3.2, 0.8 + v * 0.11);
    m.scale.set(s, s, 1); m.position.set(game.world.absX(wx) + nx * 0.03, wy, game.world.absZ(wz) + nz * 0.03);
    m.lookAt(m.position.x + nx, m.position.y + ny * 0.2, m.position.z + nz); m.rotateZ(Math.random() * 6.28);
    game.base.group.add(m); this.cracks.push(m);
    const p = _v1.set(wx, wy, wz), n = Math.min(14, 2 + (v - 7) * 0.9 | 0);
    for (let i = 0; i < n; i++) game.effects.addDebris(p, 0.02 + Math.random() * 0.03);
    game.effects.impact(p, _v2.set(nx, ny, nz), 'concrete');
  }
}
// ---------------------------------------------------------------- napojenie na kolízie vozidiel
{
  const _oc = Vehicle.prototype._onCollide;
  Vehicle.prototype._onCollide = function (e) {
    const c = e.contact, other = e.body, me = this.body;
    if (this.type === 'car' && !this.destroyed && c && other) {
      const vn = Math.abs(c.getImpactVelocityAlongNormal());
      // relatívna rýchlosť (šúchanie po zvodidle / stene)
      const ov = other.velocity || _cZero, rvx = me.velocity.x - ov.x, rvy = me.velocity.y - ov.y, rvz = me.velocity.z - ov.z;
      const n = c.ni, sgn = c.bi === me ? 1 : -1, nnx = n.x * sgn, nny = n.y * sgn, nnz = n.z * sgn; // smer od auta k objektu
      const vt = Math.sqrt(Math.max(0, rvx * rvx + rvy * rvy + rvz * rvz - vn * vn));
      const ud = other.userData || {}, ground = ud.kind === 'ground' || other === game.world.groundBody || (other.type === CANNON.Body.STATIC && nny < -0.7 && !ud.kind);
      if (!ground && nny > -0.7) {
        if (vn > 3) this.lastHit = [ud.kind || other.type, +vn.toFixed(1)];
        // zrazený objekt (lampa, lavička…)
        if (ud.kind === 'prop' && ud.ci >= 0 && game.crash) game.crash.hit(ud.ci, this, vn, c);
        // bod a normála v súradniciach auta
        const r = c.bi === me ? c.ri : c.rj, q = me.quaternion, inv = _cQ.set(-q.x, -q.y, -q.z, q.w), loc = inv.vmult(r, _cV1), ln = inv.vmult(_cV2.set(-nnx, -nny, -nnz), _cV3);
        this.crashQ = this.crashQ || [];
        const soft = ud.kind === 'kerb' && vn < 5; // obrubník pri bežnej jazde nič neodrie
        if (!soft && (vn > 1.4 || vt > 4) && this.crashQ.length < 6 && (this._scT || 0) < game.time) {
          this._scT = game.time + 0.18;
          this.crashQ.push([loc.x, loc.y, loc.z, ln.x, ln.y, ln.z, vn, vt, ud.kind === 'char' ? 1 : 0]);
          if (vt > 6 && vn < 4 && game.crash) game.crash.sparks(c, this, vt);
        }
        // budova: prasklina na fasáde pri tvrdom náraze
        if (ud.kind === 'building' && vn > 7.5 && game.crash && (this._crT || 0) < game.time) {
          this._crT = game.time + 0.4;
          const wx = me.position.x + r.x, wy = me.position.y + r.y, wz = me.position.z + r.z;
          game.crash.crack(wx, Math.max(0.6, wy + 0.2), wz, -nnx, 0, -nnz, vn);
        }
      }
    }
    return _oc.call(this, e);
  };
  const _cu = Car.prototype.update;
  Car.prototype.update = function (dt, alpha) {
    // pôvodné preliačiny (098q) nahrádza presnejšia deformácia nižšie
    this.dentQ = null;
    _cu.call(this, dt, alpha);
    if (this.crashQ && this.crashQ.length) {
      const d = this.crashQ.shift(), [lx, ly, lz, nx, ny, nz, vn, vt, isChar] = d;
      if (vn > (isChar ? 8 : 3.4)) carDent2(this, lx, ly, lz, vn, nx, ny, nz);
      if (!isChar && (vn > 1.4 || vt > 4)) carScratch(this, lx, ly, lz, -nx, -ny, -nz, Math.min(1.4, 0.45 + (vn + vt * 0.5) * 0.05));
    }
  };
}
const _cZero = new CANNON.Vec3(), _cQ = new CANNON.Quaternion(), _cV1 = new CANNON.Vec3(), _cV2 = new CANNON.Vec3(), _cV3 = new CANNON.Vec3();
Game.prototype.initCrash = function () { this.crash = new CrashWorld(); };
{
  const _st = Game.prototype.streetTick;
  Game.prototype.streetTick = function (dt) { _st.call(this, dt); if (this.crash) this.crash.update(dt || 1 / 60); };
}
