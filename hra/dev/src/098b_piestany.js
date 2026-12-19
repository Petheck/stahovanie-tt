// ---------------------------------------------------------------- Piešťany – stavba a napojenie
Base.prototype.buildPiestany = function () {
  this.city = new City(this);
};
// procedurálne kríky/balvany len mimo hraníc mapy
World.prototype._isBaseArea = function (ax, az) {
  const B = PDATA.border; let inside = true;
  for (let k = 0; k < 4; k++) {
    const [x1, z1] = B[k], [x2, z2] = B[(k + 1) % 4];
    if (((x2 - x1) * (az - z1) - (z2 - z1) * (ax - x1)) * this._bOrient < 0) { inside = false; break; }
  }
  return inside || (ax > BASE.minX - 40 && ax < BASE.maxX + 40 && az > BASE.minZ - 40 && az < BASE.maxZ + 40);
};
World.prototype._isForest = function () { return false; };
(function () { // orientácia hranice (kvôli testu vnútra)
  const B = PDATA.border; const cx = (B[0][0] + B[2][0]) / 2, cz = (B[0][1] + B[2][1]) / 2;
  World.prototype._bOrient = Math.sign((B[1][0] - B[0][0]) * (cz - B[0][1]) - (B[1][1] - B[0][1]) * (cx - B[0][0])) || 1;
})();
// ---------------------------------------------------------------- obyvatelia
function buildCivilianModel() {
  // realistické proporcie (~1,72 m), zaoblené tvary, rôzne oblečenie
  const female = Math.random() < 0.48;
  const tops = [0x1d1f24, 0x2b3a55, 0x6b1f22, 0x3c4a3a, 0xd8d6cf, 0x4a3b55, 0x7a5a3a, 0x24486b, 0x8c8f93, 0x111214, 0xb84a2e, 0x2f5f6e];
  const pants = [0x23324e, 0x2c3e5e, 0x1a1a1c, 0x3a3a3a, 0x6b5a3a, 0x4d5560, 0x2a2420];
  const skins = [0xe8bf9c, 0xdcaa86, 0xc8926e, 0xa8714f, 0x7c5034, 0xf0cfb2];
  const hairs = [0x2a1d12, 0x4a2e18, 0x7a5a32, 0xb08a4a, 0x111111, 0x6d6d6d, 0x8a3a1c];
  const shoes = [0x161616, 0xe8e8e8, 0x4a3524, 0x22242a];
  const top = tops[randInt(0, tops.length - 1)], pant = pants[randInt(0, pants.length - 1)], skin = skins[randInt(0, skins.length - 1)], hair = hairs[randInt(0, hairs.length - 1)], shoe = shoes[randInt(0, 3)];
  const sleeveShort = Math.random() < 0.3, hood = !female && Math.random() < 0.25, bald = !female && Math.random() < 0.12, longHair = female && Math.random() < 0.75;
  const root = new THREE.Group(); const parts = new Map(); const col = new THREE.Color();
  const mk = (geo, c, x, y, z, parent, rx = 0, sx = 1, sy = 1, sz = 1) => {
    let g = geo.index ? geo.toNonIndexed() : geo; g.scale(sx, sy, sz); if (rx) g.rotateX(rx); g.translate(x, y, z);
    const n = g.attributes.position.count, uv = g.attributes.uv, arr = new Float32Array(n * 3); col.setHex(c);
    for (let i = 0; i < n; i++) { uv.setXY(i, 0.75, 0.5); arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
    if (!parts.has(parent)) parts.set(parent, []); parts.get(parent).push(g);
  };
  const sw = female ? 0.86 : 1; // šírka ramien
  const hips = new THREE.Group(); hips.position.y = 0.95; root.add(hips);
  const upper = new THREE.Group(); hips.add(upper);
  // panva a trup (eliptický, zúžený k pásu)
  mk(new THREE.CylinderGeometry(0.17 * (female ? 1.05 : 1), 0.16, 0.2, 14), pant, 0, 0.0, 0, hips, 0, 1, 1, 0.62);
  mk(new THREE.CylinderGeometry(0.205 * sw, 0.165, 0.52, 14), top, 0, 0.29, 0, upper, 0, 1, 1, 0.6);
  mk(new THREE.SphereGeometry(0.205 * sw, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), top, 0, 0.54, 0, upper, 0, 1, 0.45, 0.6); // ramená
  if (female) mk(new THREE.SphereGeometry(0.07, 10, 8), top, 0, 0.38, -0.075, upper, 0, 1.7, 0.75, 0.8);
  if (hood) mk(new THREE.TorusGeometry(0.1, 0.045, 6, 12), top, 0, 0.6, 0.05, upper, Math.PI / 2.4);
  mk(new THREE.CylinderGeometry(0.05, 0.055, 0.1, 10), skin, 0, 0.62, 0, upper);
  // hlava
  const head = new THREE.Group(); head.position.set(0, 0.73, 0); upper.add(head);
  mk(new THREE.SphereGeometry(0.1, 16, 12), skin, 0, 0, 0, head, 0, 0.92, 1.18, 1.02);
  mk(new THREE.SphereGeometry(0.06, 10, 8), skin, 0, -0.055, -0.03, head, 0, 1.15, 0.8, 1.0); // čeľusť
  mk(new THREE.SphereGeometry(0.018, 6, 5), skin, 0, -0.01, -0.105, head, 0, 0.9, 1.2, 1.2); // nos
  for (const s of [-1, 1]) {
    mk(new THREE.SphereGeometry(0.013, 6, 5), 0x1b1512, s * 0.036, 0.02, -0.092, head);
    mk(new THREE.BoxGeometry(0.03, 0.007, 0.008), hair, s * 0.037, 0.042, -0.095, head);
    mk(new THREE.SphereGeometry(0.022, 6, 5), skin, s * 0.093, 0.0, 0.0, head, 0, 0.5, 1.1, 0.8); // uši
  }
  mk(new THREE.BoxGeometry(0.035, 0.008, 0.01), 0x8a4a40, 0, -0.06, -0.097, head);
  if (!bald) mk(new THREE.SphereGeometry(0.106, 14, 8, 0, Math.PI * 2, 0, Math.PI / 1.9), hair, 0, 0.022, 0.006, head, 0, 0.95, 1.12, 1.05);
  if (longHair) mk(new THREE.CylinderGeometry(0.09, 0.075, 0.24, 10, 1, true), hair, 0, -0.07, 0.035, head, 0, 1.05, 1, 0.85);
  // končatiny – zaoblené, nadlaktie v rukáve, predlaktie (krátky rukáv = koža), dlaň
  const arm = (x) => {
    const g = new THREE.Group(); g.position.set(x * sw, 0.52, 0); upper.add(g);
    mk(new THREE.CapsuleGeometry(0.047, 0.24, 4, 10), top, 0, -0.15, 0, g);
    const elbow=g.elbow=new THREE.Group(); elbow.position.y=-.292; g.add(elbow);
    mk(new THREE.CapsuleGeometry(0.04, 0.24, 4, 10), sleeveShort ? skin : top, 0, -.128, 0, elbow);
    mk(new THREE.SphereGeometry(0.042, 8, 6), skin, 0, -.308, -0.005, elbow, 0, 0.75, 1.25, 0.95);
    return g;
  };
  const leg = (x) => {
    const g = new THREE.Group(); g.position.set(x, 0, 0); hips.add(g);
    mk(new THREE.CapsuleGeometry(0.072, 0.38, 4, 10), pant, 0, -0.23, 0, g);
    const knee=g.knee=new THREE.Group();knee.position.y=-.45;g.add(knee);
    mk(new THREE.CapsuleGeometry(0.056, 0.38, 4, 10), pant, 0, -.2, 0, knee);
    mk(new THREE.CapsuleGeometry(0.05, 0.14, 4, 8), shoe, 0, -.485, -0.05, knee, Math.PI / 2, 1.05, 1, 0.75);
    return g;
  };
  const legL = leg(-0.095), legR = leg(0.095);
  const armL = arm(-0.215), armR = arm(0.215);
  const gun = new THREE.Group(); upper.add(gun);
  const muzzle = new THREE.Object3D(); gun.add(muzzle);
  const chute = new THREE.Group(); chute.visible = false; root.add(chute);
  const smat = soldierMaterial(false);
  for (const [parent, list] of parts) { const m = new THREE.Mesh(list.length === 1 ? list[0] : mergeGeometries(list, false), smat); m.castShadow = true; parent.add(m); }
  root.scale.setScalar(0.97);
  return { root, hips, upper, head, legL, legR, armL, armR, gun, muzzle, chute };
}
class Civilian extends Character {
  constructor(line, t) {
    const ax = lerp(line[0], line[2], t), az = lerp(line[1], line[3], t);
    super(true, ax, az, { civ: true });
    this.civ = true; this.team = 'civ'; this.line = line;
    this.health = this.maxHealth = 60;
    this.state = 'walk'; this.target = Math.random(); this.waitT = rand(0, 4); this.panicT = 0;
    this.speed = rand(1.05, 1.55); this.desired = new THREE.Vector3(); this.fleeFrom = new THREE.Vector3();
    this.frozen = false;
    game.civilians.push(this);
  }
  scare(pos, time = rand(9, 15)) {
    if (this.dead) return;
    this.state = 'flee'; this.panicT = time; this.fleeFrom.copy(pos);
    this.speed = rand(5.2, 6.4);
  }
  onDamaged(a, src) {
    const p = src && src.body ? tv(src.body.position, _v1) : (src && src.renderPos) || this.body.position;
    Civilian.scareAll(tv(this.body.position, _v2), 45, p);
  }
  onDeath(src) {
    const byPlayer = src === game.player || (src && (src.driver === game.player || src === game.player.inVehicle));
    if (byPlayer) game.wanted.addHeat(15, 1);
    Civilian.scareAll(tv(this.body.position, _v1), 70, this.body.position);
  }
  static scareAll(pos, radius, from) {
    const f = new THREE.Vector3(from.x, from.y, from.z);
    for (const c of game.civilians) if (!c.dead && c.body.position.distanceTo(pos) < radius) c.scare(f);
  }
  think(dt) {
    if (this.dead) return;
    const p = this.body.position, fp = game.focusPos;
    this.frozen = (p.x - fp.x) ** 2 + (p.z - fp.z) ** 2 > 450 * 450;
    this.desired.set(0, 0, 0);
    if (this.frozen) return;
    if (this.dodge > 0) { this.dodge -= dt; this.desired.set(this.dodgeX, 0, this.dodgeZ); this.yaw = smoothAngle(this.yaw, Math.atan2(-this.dodgeX, -this.dodgeZ), 10, dt); return; }
    if (this.state === 'flee') {
      let dx = p.x - this.fleeFrom.x, dz = p.z - this.fleeFrom.z; const d = Math.hypot(dx, dz) || 1;
      dx /= d; dz /= d;
      this.desired.set(dx * this.speed, 0, dz * this.speed);
      this.yaw = smoothAngle(this.yaw, Math.atan2(-dx, -dz), 8, dt);
      this.panicT -= dt;
      if (this.panicT <= 0) { this.state = 'walk'; this.speed = rand(1.05, 1.55); this.target = this.crossing ? Math.round(Math.random()) : Math.random(); }
      return;
    }
    // chôdza po chodníku medzi náhodnými bodmi
    const L = this.line;
    const tx = game.world.localX(lerp(L[0], L[2], this.target)), tz = game.world.localZ(lerp(L[1], L[3], this.target));
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d < 1.2) {
      this.waitT -= dt;
      if (this.waitT <= 0) {
        if (this.crossing) {
          // pred vstupom na priechod sa pozri, či nejde rýchle auto
          const danger = game.vehicles.some((v) => !v.destroyed && v.speed > 9 && v.body.position.distanceTo(p) < 22);
          if (danger) { this.waitT = 0.6; return; }
          this.target = this.target < 0.5 ? 1 : 0; this.waitT = rand(2, 8);
        } else if(this.solo){this.target=this.target<.5?1:0;this.waitT=rand(.4,2.4);}
        else { this.target = Math.random(); this.waitT = rand(1, 7); }
      }
      return;
    }
    const pace=this.speed*(1+.26*(game.wx?.rain||0));
    this.desired.set(dx / d * pace, 0, dz / d * pace);
    this.yaw = smoothAngle(this.yaw, Math.atan2(-dx, -dz), 6, dt);
  }
  fixedUpdate(dt) { if (this.frozen && !this.dead) return; this.move(dt, this.desired, false); }
  animate(dt, alpha) {
    super.animate(dt, alpha);
    if (this.dead || !this.model.root.visible) return;
    const m = this.model, v = this.body.velocity;
    const amp = clamp(Math.hypot(v.x, v.z) / 5, 0, 1) * 0.9, s = Math.sin(this.animPhase);
    m.armL.rotation.set(-s * amp, 0, -0.06); m.armR.rotation.set(s * amp, 0, 0.06);
    const stride=Math.cos(this.animPhase), run=this.state==='flee';
    const bend=Math.min(1,amp*2.7)*(run?1.18:.57);
    m.legL.knee.rotation.x=-bend*Math.max(0,stride);
    m.legR.knee.rotation.x=-bend*Math.max(0,-stride);
    const idle=amp<.05 && !run, phase=game.time+this.body.id*.728;
    m.head.rotation.y=idle?Math.sin(phase*1.18)*(this.crossing ? .91 : .38):.09*s;
    m.armL.elbow.rotation.x=run?1.22:.17+amp*.35;
    m.armR.elbow.rotation.x=idle && !this.crossing && Math.sin(phase*.67)>.65 ? 1.65 : m.armL.elbow.rotation.x;
    if (this.state === 'flee') { m.armL.rotation.x -= 0.4; m.armR.rotation.x -= 0.4; }
  }
}

// ---------------------------------------------------------------- chodci okolo hráča
class CivilianManager {
  constructor() { this.t = 0; this.target = 37; }
  walk(route,t){
    const c=new Civilian(route,t);
    c.solo=true;c.target=t<.5?1:0;c.waitT=rand(.3,2);
  }
  spawn() {
    const city = game.city, fp = game.focusPos, ax = game.world.absX(fp.x), az = game.world.absZ(fp.z);
    if(Math.random()<.48){
      const routes=city.walkRoutes.filter(r=>{
        const d=Math.hypot((r[0]+r[2])*.5-ax,(r[1]+r[3])*.5-az);
        return d>26&&d<140&&!game.civilians.some(c=>c.line===r);
      });
      if(routes.length)return this.walk(routes[randInt(0,routes.length-1)],rand(.1,.9));
    }
    for (let tries = 0; tries < 8; tries++) {
      const a = rand(0, 6.28), d = rand(35, 200), px = ax + Math.cos(a) * d, pz = az + Math.sin(a) * d;
      const lines = city.rgrid.get(city.key(px, pz, 100)); if (!lines) continue;
      const cand = Math.random() < 0.3 ? lines.filter((li) => city.lines[li].cls === 12) : lines;
      if (!cand.length) continue;
      const li = cand[randInt(0, cand.length - 1)], L = city.lines[li];
      if (![5, 6, 8, 9, 12].includes(L.cls)) continue;
      const p = L.pts, k = randInt(0, p.length / 2 - 2) * 2;
      let x1 = p[k], z1 = p[k + 1], x2 = p[k + 2], z2 = p[k + 3];
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (L.cls === 12) { // priechod pre chodcov – predĺž na chodníky na oboch stranách
        if (len < 2) continue;
        const ux = (x2 - x1) / len, uz = (z2 - z1) / len; x1 -= ux * 2.5; z1 -= uz * 2.5; x2 += ux * 2.5; z2 += uz * 2.5;
        const t0 = Math.random() < 0.5 ? 0 : 1, c = new Civilian([x1, z1, x2, z2], t0); c.crossing = true; c.target = t0; c.waitT = rand(0, 3);
        return;
      }
      if (len < 8) continue;
      if (L.cls === 5 || L.cls === 6) { const s = Math.random() < 0.5 ? -1 : 1, o = (ROAD_CLS[L.cls].w/2+1.35)*s;
        if(!(L.flags&1)||(L.baySides&(s===1?1:2)))continue; const nx = -(z2 - z1) / len * o, nz = (x2 - x1) / len * o; x1 += nx; z1 += nz; x2 += nx; z2 += nz; }
      if (city.occupied(x1, z1, 0.5) || city.occupied(x2, z2, 0.5)) continue;
      new Civilian([x1, z1, x2, z2], Math.random());
      return;
    }
  }
  update(dt) {
    for (const c of game.civilians) c.think(dt);
    this.react(dt);
    this.t -= dt; if (this.t > 0) return; this.t = 0.4;
    const fp = game.focusPos;
    for (let i = game.civilians.length - 1; i >= 0; i--) {
      const c = game.civilians[i], d = c.body.position.distanceTo(fp);
      if ((c.dead && game.time - c.deadTime > 30) || d > 420) { c.removeFromWorld(); game.civilians.splice(i, 1); }
    }
    if (game.civilians.length < this.target && !(game.player.inVehicle && game.player.inVehicle.speed > 40)) this.spawn();
  }
  // reakcie chodcov: uskočia pred rútiacim sa autom, utekajú, keď na nich hráč mieri
  react(dt) {
    this.rt = (this.rt || 0) - dt; if (this.rt > 0) return; this.rt = 0.1;
    const movers = game.vehicles.filter((v) => !v.destroyed && v.speed > 4 && (v.type === 'car' || v.type === 'tank'));
    const pl = game.player, aimDir = pl.aiming && !pl.inVehicle ? game.camera.getWorldDirection(_v3) : null;
    for (const c of game.civilians) {
      if (c.dead || c.frozen) continue;
      const cp = c.body.position;
      for (const v of movers) {
        const vp = v.body.position, f = v.forward(_v4), rx = cp.x - vp.x, rz = cp.z - vp.z;
        const along = rx * f.x + rz * f.z, lat = rx * f.z - rz * f.x;
        if (along > 0 && along < 4 + v.speed * 1.3 && Math.abs(lat) < 2.6) {
          // uskoč nabok od dráhy auta
          const side = lat >= 0 ? 1 : -1; c.dodge = 0.7; c.dodgeX = f.z * side * 6.5; c.dodgeZ = -f.x * side * 6.5;
          if (c.state !== 'flee') c.scare(tv(vp, new THREE.Vector3()), rand(3, 5));
          if (Math.random() < 0.05) game.audio.ui(rand(700, 900), 0.12, 'sine', 0.03);
          break;
        }
      }
      if (aimDir && c.state !== 'flee') {
        const pp = pl.body.position, rx = cp.x - pp.x, rz = cp.z - pp.z, d = Math.hypot(rx, rz);
        if (d < 30 && d > 0.5 && (rx * aimDir.x + rz * aimDir.z) / d > 0.96) c.scare(tv(pp, new THREE.Vector3()), rand(8, 12));
      }
    }
  }
}

// ---------------------------------------------------------------- premávka po skutočných cestách
class RoadNet {
  constructor(city) {
    this.city = city; this.nodes = new Map();
    city.lines.forEach((L, li) => {
      if (!(L.cls >= 1 && L.cls <= 7)) return;
      const p = L.pts, n = p.length / 2;
      for (const end of [0, 1]) {
        const j = end ? n - 1 : 0, k = Math.round(p[j * 2]) + ',' + Math.round(p[j * 2 + 1]);
        let a = this.nodes.get(k); if (!a) this.nodes.set(k, a = []); a.push({ li, end });
      }
    });
  }
  at(li, end) { const p = this.city.lines[li].pts, n = p.length / 2, j = end ? n - 1 : 0; return this.nodes.get(Math.round(p[j * 2]) + ',' + Math.round(p[j * 2 + 1])) || []; }
}
class TrafficDriver {
  constructor(car, net, li, dir, k) {
    this.v = car; this.net = net; this.li = li; this.dir = dir; this.k = k; this.dead = false; this.isTraffic = true; this.stuck = 0;
    car.driver = this; car.traffic = this; car.ctrl.collective = null; car.body.allowSleep = false;
  }
  detach() {
    const v = this.v; this.dead = true; v.traffic = null;
    if (v.driver === this) v.driver = null;
    const p = v.exitPosition(new THREE.Vector3());
    const ax = game.world.absX(p.x), az = game.world.absZ(p.z);
    const c = new Civilian([ax, az, ax + 1, az], 0); c.scare(tv(v.body.position, new THREE.Vector3()), 14);
  }
  point(j, out) {
    const L = this.net.city.lines[this.li], p = L.pts, n = p.length / 2;
    const jp = clamp(j - this.dir, 0, n - 1);
    const x = p[j * 2], z = p[j * 2 + 1], dx = x - p[jp * 2], dz = z - p[jp * 2 + 1], l = Math.hypot(dx, dz) || 1;
    const off = Math.min(5, ROAD_CLS[L.cls].w*.25);
    return out.set(game.world.localX(x - dz / l * off), 0, game.world.localZ(z + dx / l * off));
  }
  update(dt) {
    const v = this.v, c = v.ctrl;
    if (v.destroyed || v.traffic !== this) { this.dead = true; return; }
    const b = v.body, p = b.position, L = this.net.city.lines[this.li], n = L.pts.length / 2;
    if (this.k < 0 || this.k >= n) { // koniec úseku → ďalšia cesta z uzla
      const end = this.dir > 0 ? 1 : 0;
      const opts = this.net.at(this.li, end).filter((o) => o.li !== this.li);
      if (opts.length) { const o = opts[randInt(0, opts.length - 1)]; this.li = o.li; this.dir = o.end === 0 ? 1 : -1; const m = this.net.city.lines[o.li].pts.length / 2; this.k = this.dir > 0 ? Math.min(1, m - 1) : Math.max(0, m - 2); }
      else { this.dir = -this.dir; this.k = this.dir > 0 ? 1 : n - 2; }
      return;
    }
    const tp = this.point(this.k, _v1);
    const dx = tp.x - p.x, dz = tp.z - p.z, dist = Math.hypot(dx, dz);
    if (dist < 6) { this.k += this.dir; return; }
    const q = v.bodyQuat(_q1);
    const fwd = _v3.set(0, 0, -1).applyQuaternion(q); fwd.y = 0; fwd.normalize();
    const ang = Math.atan2(dx * -fwd.z + dz * fwd.x, dx * fwd.x + dz * fwd.z);
    const wet=game.wx?.wet||0;
    let target = (ROAD_CLS[L.cls] || ROAD_CLS[5]).drive * (this.panic ? 1.4 : 1-.22*wet);
    if (Math.abs(ang) > 0.45) target = Math.min(target, 5);
    if (dist < 25) { const nk = this.k + this.dir; if (nk < 0 || nk >= n) target = Math.min(target, 7); }
    const sp = b.velocity.length();
    // prekážky: chodci, hráč, iné autá (predikcia pohybu, prednosť sprava)
    const obs = this.scan(fwd, dx / (dist || 1), dz / (dist || 1), p, sp, dt);
    if (obs < Infinity) target = Math.min(target, obs < 7 ? 0 : (obs - 7) * 0.7);
    // statické prekážky (sudy, trosky) krátkym lúčom
    const from = _v4.copy(fwd).multiplyScalar(2.7).add(tv(p, _v5)); from.y = 0.6;
    const to = _v5.copy(fwd).multiplyScalar(4 + sp * 0.8).add(from);
    if (physRay(from, to, CG.PROP, b)) target = 0;
    const vf = b.velocity.x * fwd.x + b.velocity.z * fwd.z;
    if (target === 0) { c.throttle = vf > 1 ? -1 : 0; c.handbrake = vf <= 1; }
    else { c.throttle = clamp((target - vf) * 0.35, -1, 1); if (c.throttle < 0 && vf < 1.5) c.throttle = 0; c.handbrake = false; }
    c.steer = clamp(ang * 2.2, -1, 1); c.fire = false; c.hasAim = false;
    this.stuck = sp < 0.5 && !this.blockedBy ? this.stuck + dt : 0;
    if (v.lastHitBy === game.player) this.panic = true;
  }
  // najbližšia prekážka v jazdnom koridore (vzdialenosť vpred), inak Infinity
  scan(fwd, tx, tz, p, sp, dt) {
    let dirx = fwd.x + tx, dirz = fwd.z + tz; const dl = Math.hypot(dirx, dirz) || 1; dirx /= dl; dirz /= dl;
    const rx = -dirz, rz = dirx; // vpravo
    const look = 9 + sp * 1.3 + sp * sp / 9;
    const mvx = this.v.body.velocity.x, mvz = this.v.body.velocity.z;
    let best = Infinity, who = null; const me = this.v;
    const test = (ox, oz, vx, vz, halfW, isVeh, ent) => {
      const rxp = ox - p.x, rzp = oz - p.z;
      if (rxp * rxp + rzp * rzp > (look + 12) ** 2) return;
      const f = rxp * dirx + rzp * dirz, l = rxp * rx + rzp * rz;
      let hit = f > 0.5 && f < look && Math.abs(l) < halfW;
      // predikcia o 1.2 s (vzájomný pohyb)
      const T = 1.2, fx = rxp + (vx - mvx) * T, fz = rzp + (vz - mvz) * T;
      const f2 = fx * dirx + fz * dirz, l2 = fx * rx + fz * rz;
      if (!hit && f2 > 0 && f2 < look && Math.abs(l2) < halfW + 0.4 && (vx * vx + vz * vz) > 0.5) {
        if (isVeh) {
          // auto z ľavej strany dáva prednosť mne (pravidlo pravej ruky); sprava/spredu dávam prednosť ja
          if (l > 2.5 || Math.abs(l) <= 2.5) hit = true;
        } else hit = true;
      }
      if (hit && f < best) { best = Math.max(0, f); who = ent; }
    };
    // postavy (hráč pešo, chodci, vojaci)
    const pl = game.player;
    if (!pl.inVehicle && !pl.dead) test(pl.body.position.x, pl.body.position.z, pl.body.velocity.x, pl.body.velocity.z, 1.9, false, pl);
    for (const c of game.civilians) if (!c.dead && !c.frozen && !(c.mhdIgnore && me.isBus && !c.boarding)) test(c.body.position.x, c.body.position.z, c.body.velocity.x, c.body.velocity.z, 1.8, false, c);
    for (const s of game.soldiers) if (!s.dead) test(s.body.position.x, s.body.position.z, s.body.velocity.x, s.body.velocity.z, 1.8, false, s);
    // vozidlá (po čakaní > 5 s sa na chvíľu „prepchá“, aby nevznikol zámok)
    if (this.creepT > 0) this.creepT -= dt;
    else for (const o of game.vehicles) {
      if (o === me || o.destroyed) continue;
      const ob = o.body.position;
      test(ob.x, ob.z, o.body.velocity.x, o.body.velocity.z, o.type === 'tank' ? 2.6 : o.speed < 0.5 ? 1.9 : 2.1, true, o);
      if (o.isBus && !o.sleeping) { const of = o.forward(_scanF); for (const k of [-3.6, 3.6]) test(ob.x + of.x * k, ob.z + of.z * k, o.body.velocity.x, o.body.velocity.z, 1.9, true, o); } // dlhý autobus: predok a zadok
    }
    this.blockedBy = best < Infinity ? who : null;
    if (who && who.isVehicle && sp < 0.6) { this.waitVeh = (this.waitVeh || 0) + dt; if (this.waitVeh > 5 && !(who === game.player.inVehicle)) { this.creepT = 2.2; this.waitVeh = 0; } } else this.waitVeh = 0;
    // klaksón, keď hráč (pešo alebo autom) zavadzia
    const playerBlocks = who && (who === pl || who === pl.inVehicle);
    this.hornWait = playerBlocks && sp < 1.5 ? (this.hornWait || 0) + dt : 0;
    this.hornT = (this.hornT || 0) - dt;
    if (this.hornWait > 1.4 && this.hornT <= 0) { this.hornT = rand(2.5, 4.5); game.audio.horn(tv(this.v.body.position, new THREE.Vector3()), rand(0.25, 0.6)); }
    return best;
  }
}
class TrafficManager {
  constructor() { this.list = []; this.t = 0; this.target = 8; this.net = new RoadNet(game.city); }
  spawn() {
    const city = game.city, fp = game.focusPos, ax = game.world.absX(fp.x), az = game.world.absZ(fp.z);
    for (let tries = 0; tries < 10; tries++) {
      const a = rand(0, 6.28), d = rand(76, 325), px = ax + Math.cos(a) * d, pz = az + Math.sin(a) * d;
      const lines = city.rgrid.get(city.key(px, pz, 100)); if (!lines) continue;
      const li = lines[randInt(0, lines.length - 1)], L = city.lines[li];
      if (!(L.cls >= 1 && L.cls <= 6)) continue;
      const n = L.pts.length / 2; if (n < 2) continue;
      const j = randInt(0, n - 2), dir = Math.random() < 0.5 ? 1 : -1;
      const x1 = L.pts[j * 2], z1 = L.pts[j * 2 + 1], x2 = L.pts[j * 2 + 2], z2 = L.pts[j * 2 + 3];
      const sx = dir > 0 ? x1 : x2, sz = dir > 0 ? z1 : z2, hx = dir > 0 ? x2 - x1 : x1 - x2, hz = dir > 0 ? z2 - z1 : z1 - z2;
      if (Math.hypot(hx, hz) < 4) continue;
      if (Math.hypot(sx - ax, sz - az) < 70) continue;
      if (this.list.some((t) => !t.dead && Math.hypot(game.world.absX(t.v.body.position.x) - sx, game.world.absZ(t.v.body.position.z) - sz) < 30)) continue;
      const offset=ROAD_CLS[L.cls].w*.25/Math.hypot(hx,hz);
      const args = [sx-hz*offset, sz+hx*offset, Math.atan2(-hx, -hz)];
      const car = Math.random()<.12 ? makePolice(new Car(...args,false,'sedan',0)) : streetCar(...args);
      game.vehicles.push(car);
      this.list.push(new TrafficDriver(car, this.net, li, dir, dir > 0 ? j + 1 : j));
      return;
    }
  }
  update(dt) {
    for (const td of this.list) if (!td.dead) td.update(dt);
    this.t -= dt; if (this.t > 0) return; this.t = this.list.length<5 ? .55 : 1.5;
    const fp = game.focusPos;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const td = this.list[i];
      if (td.dead) { this.list.splice(i, 1); continue; }
      if (td.v.body.position.distanceTo(fp) > 850 || td.stuck > 20) { td.v.remove(); td.dead = true; this.list.splice(i, 1); }
    }
    if (this.list.length < this.target) this.spawn();
  }
}

// ---------------------------------------------------------------- napojenie do hry
Game.prototype.initTown = async function (prog) {
  prog = prog || (async () => {});
  this.city = this.base.city;
  this.civilians = [];
  this.civMgr = CITY_AI && new CivilianManager();
  this.trafficMgr = CITY_AI && new TrafficManager();
  this.parkedMgr = new ParkedManager();
  await prog(54, 'Navigácia a mapa');
  this.nav = new Nav(this.city);
  this.minimap.buildCity(this.city);
  this.bigmap = new BigMap(this.minimap);
  this.initLife();
  this.initWeather();
  this.initNight();
  this.initPolice();
  await prog(60, 'Stromy, tráva a výsadba');
  const t0 = performance.now(); this.initPlots(); this.plotsMs = Math.round(performance.now() - t0);
  await prog(78, 'Pouličné vybavenie');
  this.initInfra();
  this.initTerrain();
  this.initBalanced();
  await prog(79,'Mosty a ulice');
  this.initBridges();
  await this.initStreet();
  if (CITY_AI) { await prog(80,'Mestská doprava'); this.initBus(); }
  this.terrainDrop();
  this.initColliders();
  await prog(81,'Námestie SNP');
  buildSquare(this);
  await prog(82,'Obchodný dom Prior');
  buildPrior(this);
  checkParking(this);
  if (CITY_AI) this.city.walkRoutes.push(...this.prior.walks, ...this.prior.walksIn); // trasy pri a v OD Prior (obrys budovy by ich odfiltroval)
  this.parkedMgr.fill(DISTRICT_SPAWN[0],DISTRICT_SPAWN[1],16);
  if (CITY_AI) for(const [route,t] of this.city.squareWalks) this.civMgr.walk(route,t);
  this.initShadows();
  if (this.initCrash) this.initCrash();
  this.initGameplay();
  await prog(84, 'Okolie hráča');
  this.loadPBR();
};
Game.prototype.enforceBorder = function (dt) {
  const v = this.player.inVehicle, b = v ? v.body : this.player.body;
  const n = _v1, d = this.city.outside(this.world.absX(b.position.x), this.world.absZ(b.position.z), n);
  if (d > -120) this.hud.prompt(d > 0 ? '<b>Hranica mapy</b> – ďalej sa nedá' : 'Blížiš sa k hranici mapy');
  if (d > 0) {
    b.position.x -= n.x * (d + 0.5); b.position.z -= n.z * (d + 0.5);
    const vn = b.velocity.x * n.x + b.velocity.z * n.z;
    if (vn > 0) { b.velocity.x -= n.x * vn * 1.3; b.velocity.z -= n.z * vn * 1.3; }
  }
  this.streetT = (this.streetT || 0) - dt;
  if (this.streetT <= 0) {
    this.streetT = 0.5;
    const ax = this.world.absX(this.focusPos.x), az = this.world.absZ(this.focusPos.z);
    const inBase = ax > BASE.minX && ax < BASE.maxX && az > BASE.minZ && az < BASE.maxZ;
    const name = inBase ? AIRFIELD_NAME : this.city.streetAt(ax, az);
    const el = document.getElementById('street');
    if (el && el.textContent !== name) el.textContent = name;
  }
};
Game.prototype.resetMap = function () {
  const p = this.player;
  if (p.inVehicle) this.exitVehicle(true);
  this.wanted.reset();
  this.city.reset();
  if (this.plots) this.plots.reset();
  if (this.signs) this.signs.reset();
  this.crash?.reset();
  for (const v of this.vehicles.slice()) { if (v.respawnable) { if (v.carriedBy && v.carriedBy.release) v.carriedBy.release(); v.respawn(); } else v.remove(); }
  if (CITY_AI) this.trafficMgr.list.length = 0;
  for (const c of this.civilians) c.removeFromWorld();
  this.civilians.length = 0;
  this.projectiles.clear();
  this.effects.fire.clear(); this.effects.smoke.clear(); this.effects.debrisData.length = 0;
  for (const pr of this.props) pr.reset();
  this.pendingSoldiers = [];
  this.spawnSoldiers();
  if (p.dead) this.respawnPlayer();
  this.hud.message('Mapa bola obnovená do pôvodného stavu', 2.5);
};
// minimapa – mesto po dlaždiciach (Path2D)
Minimap.prototype.buildCity = function (city) {
  const T = 500, tiles = new Map();
  const tile = (x, z) => { const k = Math.floor(x / T) + ',' + Math.floor(z / T); let t = tiles.get(k); if (!t) tiles.set(k, t = { major: new Path2D(), minor: new Path2D(), foot: new Path2D(), rail: new Path2D(), water: new Path2D(), bld: new Path2D(), x: Math.floor(x / T) * T, z: Math.floor(z / T) * T }); return t; };
  for (const L of city.lines) {
    if (L.cls === 12) continue;
    const p = L.pts, key = L.cls <= 4 ? 'major' : L.cls <= 7 ? 'minor' : L.cls === 20 ? 'rail' : L.cls >= 30 ? 'water' : 'foot';
    for (let k = 0; k < p.length - 2; k += 2) { const t = tile(p[k], p[k + 1]); t[key].moveTo(p[k], p[k + 1]); t[key].lineTo(p[k + 2], p[k + 3]); }
  }
  for (let i = 0; i < city.n; i++) {
    const t = tile(city.bx[i], city.bz[i]);
    for (const R of city.rings(i)) { t.bld.moveTo(R[0], R[1]); for (let k = 2; k < R.length; k += 2) t.bld.lineTo(R[k], R[k + 1]); t.bld.closePath(); }
  }
  const poly = (list) => { const P = new Path2D(); for (const rings of list) for (const r of rings) { P.moveTo(r[0], r[1]); for (let i = 2; i < r.length; i += 2) P.lineTo(r[i], r[i + 1]); P.closePath(); } return P; };
  this.mapDetail = -1; this.cityTiles = [...tiles.values()]; this.tileSize = T;
  this.waterPath = poly(PDATA.water); this.greenPath = poly(PDATA.green);
  const B = PLAY_BORDER; this.borderPath = new Path2D(); this.borderPath.moveTo(B[0][0], B[0][1]); for (let k = 1; k < B.length; k++) this.borderPath.lineTo(B[k][0], B[k][1]); this.borderPath.closePath();
};
// Statická vrstva s rezervou na posun. Šípky, hráči a navigácia zostávajú živé.
Minimap.prototype.drawCity = function (g, ax, az, span, z) {
  const size=320, layer=this.mapLayer ||= document.createElement('canvas');
  const detail=z>.5?2:z>.3?1:0;
  if (this.mapDetail!==detail || Math.abs(z/this.mapZoom-1)>.1 ||
      Math.max(Math.abs(ax-this.mapX),Math.abs(az-this.mapZ))*this.mapZoom>42) {
    if(layer.width!==size*2) layer.width=layer.height=size*2;
    const ctx=layer.getContext('2d');
    ctx.resetTransform();
    ctx.clearRect(0,0,layer.width,layer.height);
    ctx.translate(size,size);
    ctx.scale(2*z,2*z);
    ctx.translate(-ax,-az);
    this.paintCity(ctx,ax,az,size/(2*z),z);
    this.mapX=ax; this.mapZ=az; this.mapZoom=z; this.mapDetail=detail;
  }
  const side=size/this.mapZoom;
  g.drawImage(layer,this.mapX-side/2,this.mapZ-side/2,side,side);
};
Minimap.prototype.paintCity = function (g, ax, az, span, z) {
  if (!this.cityTiles) return;
  g.fillStyle = MM_COL.green; g.fill(this.greenPath, 'evenodd');
  g.fillStyle = MM_COL.water; g.fill(this.waterPath, 'evenodd');
  const T = this.tileSize, vis = this.cityTiles.filter((t) => t.x + T > ax - span && t.x < ax + span && t.z + T > az - span && t.z < az + span);
  g.lineCap = 'round';
  if (z > 0.3) { g.fillStyle = MM_COL.bld; for (const t of vis) g.fill(t.bld, 'evenodd'); }
  const lw = (m, px) => Math.max(m, px / z);
  g.strokeStyle = MM_COL.rail; g.lineWidth = lw(3, 1); for (const t of vis) g.stroke(t.rail);
  g.strokeStyle = MM_COL.water; g.lineWidth = lw(3, 1); for (const t of vis) g.stroke(t.water);
  if (z > 0.5) { g.strokeStyle = MM_COL.foot; g.lineWidth = lw(2, 0.8); for (const t of vis) g.stroke(t.foot); }
  g.strokeStyle = MM_COL.minor; g.lineWidth = lw(6, 1.5); for (const t of vis) g.stroke(t.minor);
  g.strokeStyle = MM_COL.major; g.lineWidth = lw(10, 2.5); for (const t of vis) g.stroke(t.major);
  g.strokeStyle = MM_COL.border; g.lineWidth = lw(2, 1); g.stroke(this.borderPath);
};
// ---------------------------------------------------------------- zaparkované autá (dajú sa ukradnúť)
class ParkedManager {
  constructor() { this.list = []; this.t = 0; this.target = 32; }
  spawn() {
    const p=game.player.body.position;
    this.fill(game.world.absX(p.x),game.world.absZ(p.z),1);
  }
  fill(x,z,limit){
    // Po dokončení námestia a Prioru sú súradnice miest nemenné.
    // Index obsahuje odkazy, takže obsadenosť ostáva aktuálna.
    const size=160;
    if(!this.sectors){
      this.sectors=new Map();
      for(const slot of game.city.bays){
        const key=Math.floor(slot.x/size)*100003+Math.floor(slot.z/size);
        if(!this.sectors.has(key))this.sectors.set(key,[]);
        this.sectors.get(key).push(slot);
      }
    }
    const choices=this.choices ||= [];
    choices.length=0;
    const sx=Math.floor(x/size), sz=Math.floor(z/size);
    for(let i=sx-1;i<=sx+1;i++)for(let j=sz-1;j<=sz+1;j++){
      const slots=this.sectors.get(i*100003+j);
      if(!slots)continue;
      for(const slot of slots){
        if(!slot.taken||slot.used||slot.blocked||occupiedCars.has(bayKey(slot.x,slot.z)))continue;
        const d=(slot.x-x)**2+(slot.z-z)**2;
        if(d<155**2&&d>7**2)choices.push({slot,d});
      }
    }
    choices.sort((a,b)=>a.d-b.d);
    for(const {slot} of choices){
      const X=game.world.localX(slot.x), Z=game.world.localZ(slot.z);
      if(game.vehicles.some(v=>Math.hypot(v.body.position.x-X,v.body.position.z-Z)<(v.isBus?8:slot.cross?2.45:5.25)))continue;
      if(game.civilians.some(c=>Math.hypot(c.body.position.x-X,c.body.position.z-Z)<2.6))continue;
      const car=streetCar(slot.x,slot.z,slot.rot,true);
      car.parked=true;car.ctrl.handbrake=true;car.bay=slot;slot.used=true;
      game.vehicles.push(car);this.list.push(car);
      if(--limit<=0)break;
    }
  }
  update(dt) {
    this.t -= dt; if (this.t > 0) return; this.t = 0.5;
    const fp = game.focusPos;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const v = this.list[i];
      if (!game.vehicles.includes(v)) { if(v.bay)v.bay.used=false; this.list.splice(i, 1); continue; }
      if (v === game.player.inVehicle || v.carriedBy) continue;
      if (v.body.position.distanceTo(fp) > 215) { if(v.bay)v.bay.used=false; v.remove(); this.list.splice(i, 1); }
    }
    if (this.list.length < this.target && !(game.player.inVehicle && game.player.inVehicle.speed > 30)) this.spawn();
  }
  clear() {
    for(const v of this.list){
      if(v.bay)v.bay.used=false;
      if(game.vehicles.includes(v))v.remove();
    }
    this.list.length=0;
  }
}

// ---------------------------------------------------------------- navigácia (graf ulíc, A*)
const _scanF = new THREE.Vector3();
class Heap {
  constructor() { this.k = []; this.v = []; }
  push(key, val) { const k = this.k, v = this.v; let i = k.length; k.push(key); v.push(val); while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; } k[i] = key; v[i] = val; }
  pop() {
    const k = this.k, v = this.v, top = v[0], lk = k.pop(), lv = v.pop(), n = k.length;
    if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && k[c + 1] < k[c]) c++; if (k[c] >= lk) break; k[i] = k[c]; v[i] = v[c]; i = c; } k[i] = lk; v[i] = lv; }
    return top;
  }
  get size() { return this.k.length; }
}
class Nav {
  constructor(city) {
    this.city = city; this.id = new Map(); this.nx = []; this.nz = []; this.adj = []; this.len = new Float32Array(city.lines.length);
    const node = (x, z) => { const k = Math.round(x) + ',' + Math.round(z); let i = this.id.get(k); if (i === undefined) { i = this.nx.length; this.id.set(k, i); this.nx.push(x); this.nz.push(z); this.adj.push([]); } return i; };
    this.ends = new Int32Array(city.lines.length * 2).fill(-1);
    city.lines.forEach((L, li) => {
      if (!(L.cls >= 1 && L.cls <= 7)) return;
      const p = L.pts, n = p.length / 2; let len = 0;
      for (let k = 0; k < n - 1; k++) len += Math.hypot(p[k * 2 + 2] - p[k * 2], p[k * 2 + 3] - p[k * 2 + 1]);
      // Dlhé úseky môžu viesť cez zatvorenú časť aj pri oboch koncoch v oblasti.
      for(let k=0;k<p.length;k+=2){
        if(!inDistrict(p[k],p[k+1]))return;
        if(k>0 && !inDistrict((p[k]+p[k-2])/2,(p[k+1]+p[k-1])/2))return;
      }
      this.len[li] = len;
      const a = node(p[0], p[1]), b = node(p[n * 2 - 2], p[n * 2 - 1]);
      this.ends[li * 2] = a; this.ends[li * 2 + 1] = b;
      const cost = len * (L.cls <= 3 ? 0.8 : L.cls === 7 ? 1.6 : 1); // radšej hlavné cesty
      this.adj[a].push(b, li, cost); this.adj[b].push(a, li, cost);
    });
  }
  // body úseku čiary od bodu (seg, t) ku koncu (end = 0 začiatok, 1 koniec)
  partial(li, seg, t, end) {
    const p = this.city.lines[li].pts, n = p.length / 2, out = [];
    const x = p[seg * 2] + (p[seg * 2 + 2] - p[seg * 2]) * t, z = p[seg * 2 + 1] + (p[seg * 2 + 3] - p[seg * 2 + 1]) * t;
    out.push(x, z);
    if (end) for (let k = seg + 1; k < n; k++) out.push(p[k * 2], p[k * 2 + 1]);
    else for (let k = seg; k >= 0; k--) out.push(p[k * 2], p[k * 2 + 1]);
    let d = 0; for (let k = 0; k < out.length - 2; k += 2) d += Math.hypot(out[k + 2] - out[k], out[k + 3] - out[k + 1]);
    return { pts: out, d };
  }
  route(ax, az, tx, tz) {
    const S = this.city.nearestRoad(ax, az, 7, 1, 500), T = this.city.nearestRoad(tx, tz, 7, 1, 800);
    if (!S || !T) return null;
    const out = [ax, az];
    if (S.li === T.li) {
      const p = this.city.lines[S.li].pts, fwd = S.seg + S.t <= T.seg + T.t;
      out.push(S.x, S.z);
      if (fwd) for (let k = S.seg + 1; k <= T.seg; k++) out.push(p[k * 2], p[k * 2 + 1]);
      else for (let k = S.seg; k > T.seg; k--) out.push(p[k * 2], p[k * 2 + 1]);
      out.push(T.x, T.z, tx, tz); return out;
    }
    const N = this.nx.length, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), prevL = new Int32Array(N).fill(-1);
    const sP = [this.partial(S.li, S.seg, S.t, 0), this.partial(S.li, S.seg, S.t, 1)];
    const tP = [this.partial(T.li, T.seg, T.t, 0), this.partial(T.li, T.seg, T.t, 1)];
    const goal = new Map([[this.ends[T.li * 2], 0], [this.ends[T.li * 2 + 1], 1]]);
    const h = (i) => Math.hypot(this.nx[i] - tx, this.nz[i] - tz) * 0.8;
    const heap = new Heap();
    for (const e of [0, 1]) { const nd = this.ends[S.li * 2 + e]; if (nd < 0) continue; if (sP[e].d < dist[nd]) { dist[nd] = sP[e].d; prev[nd] = -2 - e; heap.push(sP[e].d + h(nd), nd); } }
    let bestEnd = -1, bestCost = Infinity, guard = 0;
    while (heap.size && guard++ < 200000) {
      const u = heap.pop();
      if (dist[u] + h(u) >= bestCost) break;
      if (goal.has(u)) { const c = dist[u] + tP[goal.get(u)].d; if (c < bestCost) { bestCost = c; bestEnd = u; } }
      const A = this.adj[u];
      for (let k = 0; k < A.length; k += 3) {
        const v = A[k], nd = dist[u] + A[k + 2];
        if (nd < dist[v]) { dist[v] = nd; prev[v] = u; prevL[v] = A[k + 1]; heap.push(nd + h(v), v); }
      }
    }
    if (bestEnd < 0) return null;
    // rekonštrukcia
    const chain = []; let u = bestEnd;
    while (prev[u] >= 0) { chain.push([prevL[u], prev[u], u]); u = prev[u]; }
    const se = -2 - prev[u];
    const sp = sP[se].pts; for (let k = 0; k < sp.length; k += 2) out.push(sp[k], sp[k + 1]);
    for (let c = chain.length - 1; c >= 0; c--) {
      const [li, from] = chain[c], p = this.city.lines[li].pts, n = p.length / 2;
      const fwd = this.ends[li * 2] === from;
      if (fwd) for (let k = 1; k < n; k++) out.push(p[k * 2], p[k * 2 + 1]);
      else for (let k = n - 2; k >= 0; k--) out.push(p[k * 2], p[k * 2 + 1]);
    }
    const ge = tP[goal.get(bestEnd)].pts; for (let k = ge.length - 2; k >= 0; k -= 2) out.push(ge[k], ge[k + 1]);
    out.push(tx, tz);
    return out;
  }
}
const inBaseAbs = (x, z) => x > BASE.minX && x < BASE.maxX && z > BASE.minZ && z < BASE.maxZ;
// trasa cez bránu základne (vnútorné cesty nie sú v mestských dátach)
function baseLeg(x, z) {
  return airfieldRoute(x,z,GATE_W.x,GATE_W.z);
}
Game.prototype.setWaypoint = function (x, z, label) {
  if(!inDistrict(x,z))return;
  this.waypoint = { x, z, label: label || '' }; this.routeT = 0; this.route = null;
  if (!this.wpBeam) {
    this.wpBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 160, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffc83c, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.scene.add(this.wpBeam);
  }
  this.wpBeam.visible = true;
  this.updateRoute(true);
  this.hud.message('Cieľ nastavený' + (label ? ': ' + label : '') + ' – sleduj trasu na minimape', 2.5);
};
Game.prototype.clearWaypoint = function () { this.waypoint = null; this.route = null; if (this.wpBeam) this.wpBeam.visible = false; const el = document.getElementById('navinfo'); if (el) el.textContent = ''; };
Game.prototype.updateRoute = function (force) {
  const w = this.waypoint; if (!w) return;
  const fp = this.focusPos, ax = this.world.absX(fp.x), az = this.world.absZ(fp.z);
  const dW = Math.hypot(w.x - ax, w.z - az);
  const el = document.getElementById('navinfo');
  if (dW < (w.label === 'Moje auto' ? 3.5 : 25)) { this.clearWaypoint(); this.hud.message('<b>Cieľ dosiahnutý</b>', 2.5); this.audio.ui(880, 0.12, 'triangle', 0.1); return; }
  if (el) el.textContent = 'Cieľ' + (w.label ? ' – ' + w.label : '') + ': ' + (dW > 1000 ? (dW / 1000).toFixed(1) + ' km' : Math.round(dW) + ' m');
  const v = this.player.inVehicle, air = v && (v.type === 'jet' || ((v.type === 'heli' || v.type === 'attack') && fp.y > 15));
  if (air) { this.route = [ax, az, w.x, w.z]; return; }
  // odchýlka od trasy
  if (!force && this.route) {
    const r = this.route; let md = 1e9;
    for (let k = 0; k < Math.min(r.length - 2, 120); k += 2) {
      const x1 = r[k], z1 = r[k + 1], dx = r[k + 2] - x1, dz = r[k + 3] - z1, l2 = dx * dx + dz * dz || 1;
      const t = clamp(((ax - x1) * dx + (az - z1) * dz) / l2, 0, 1); md = Math.min(md, Math.hypot(x1 + dx * t - ax, z1 + dz * t - az));
      if (md < 30) break;
    }
    if (md < 30) {
      // odstrihni prejdenú časť
      let cut = 0; for (let k = 0; k < Math.min(r.length - 2, 60); k += 2) if (Math.hypot(r[k] - ax, r[k + 1] - az) < 25) cut = k;
      if (cut > 0) { r.splice(0, cut); r[0] = ax; r[1] = az; }
      return;
    }
  }
  const sIn = inBaseAbs(ax, az), tIn = inBaseAbs(w.x, w.z), gO = gateXY(0, 20);
  let r;
  if (sIn && tIn) r = airfieldRoute(ax, az, w.x, w.z);
  else {
    const sx = sIn ? gO[0] : ax, sz = sIn ? gO[1] : az, tx = tIn ? gO[0] : w.x, tz = tIn ? gO[1] : w.z;
    const mid = this.nav.route(sx, sz, tx, tz) || [sx, sz, tx, tz];
    r = [];
    if (sIn) r.push(...baseLeg(ax, az));
    r.push(...mid);
    if (tIn) { const b = baseLeg(w.x, w.z), rev = []; for (let k = b.length - 2; k >= 0; k -= 2) rev.push(b[k], b[k + 1]); r.push(...rev); }
  }
  this.route = r;
};
Game.prototype.navTick = function (dt) {
  if (!this.waypoint) return;
  this.routeT = (this.routeT || 0) - dt;
  if (this.routeT <= 0) { this.routeT = 1; this.updateRoute(false); }
  if (this.wpBeam && this.waypoint) this.wpBeam.position.set(this.world.localX(this.waypoint.x), 80, this.world.localZ(this.waypoint.z));
};
// trasa na minimape (volá sa v súradniciach mapy)
Minimap.prototype.drawRoute = function (g, z) {
  const r = game.route; if (!r || r.length < 4) return;
  g.lineJoin = 'round'; g.lineCap = 'round';
  if (this.routeRef!==r || this.routeLength!==r.length) {
    this.routeRef=r; this.routeLength=r.length;
    this.routePath=new Path2D();
    this.routePath.moveTo(r[0],r[1]);
    for (let k=2;k<r.length;k+=2) this.routePath.lineTo(r[k],r[k+1]);
  }
  g.strokeStyle = 'rgba(47,224,200,0.22)'; g.lineWidth = 13 / z; g.stroke(this.routePath); // žiara
  g.strokeStyle = 'rgba(5,10,12,0.75)'; g.lineWidth = 8 / z; g.stroke(this.routePath);
  g.strokeStyle = MM_COL.route; g.lineWidth = 5 / z; g.stroke(this.routePath);
};

// ---------------------------------------------------------------- veľká mapa (M) – výber cieľa
class BigMap {
  constructor(mm) {
    this.mm = mm; this.el = document.getElementById('bigmap'); this.cv = document.getElementById('bigmapCv'); this.g = this.cv.getContext('2d');
    this.s = 0.25; this.cx = 0; this.cz = 0; this.drag = null;
    const cv = this.cv;
    cv.addEventListener('mousedown', (e) => { this.drag = { x: e.clientX, y: e.clientY, cx: this.cx, cz: this.cz, moved: false }; });
    window.addEventListener('mousemove', (e) => {
      if(game.mapOpen && !this.drag && e.target===cv)
        cv.style.cursor=inDistrict(...this.toWorld(e.clientX,e.clientY))?'crosshair':'not-allowed';
      if (!this.drag || !game.mapOpen) return;
      const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) this.drag.moved = true;
      this.cz = this.drag.cz - dx / this.s; this.cx = this.drag.cx + dy / this.s; this.draw();
    });
    window.addEventListener('mouseup', (e) => {
      if (!this.drag || !game.mapOpen) { this.drag = null; return; }
      const moved = this.drag.moved; this.drag = null;
      if (!moved && e.target === cv && e.button === 0) { const [x, z] = this.toWorld(e.clientX, e.clientY); if(!inDistrict(x,z))return; game.setWaypoint(x, z, game.city.streetAt(x, z) || (inBaseAbs(x, z) ? 'Základňa' : '')); this.draw(); }
    });
    cv.addEventListener('contextmenu', (e) => { e.preventDefault(); game.clearWaypoint(); this.draw(); });
    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      const [x0, z0] = this.toWorld(e.clientX, e.clientY);
      this.s = clamp(this.s * (e.deltaY < 0 ? 1.2 : 1 / 1.2), this.fitScale, 4);
      const [x1, z1] = this.toWorld(e.clientX, e.clientY);
      this.cx += x0 - x1; this.cz += z0 - z1; this.draw();
    }, { passive: false });
    document.getElementById('mapClose').onclick = () => game.toggleMap(false);
    document.getElementById('mapBase').onclick = () => { game.setWaypoint(FIELD_GOALS.jet.x,FIELD_GOALS.jet.z,AIRFIELD_NAME+' · stíhačky'); this.draw(); };
    this.destinations=this.el.querySelectorAll('[data-field]');
    for(const button of this.destinations)button.onclick=()=>{
      const p=FIELD_GOALS[button.dataset.field];
      game.setWaypoint(p.x,p.z,p.label);
      this.draw();
    };
    const xs=PLAY_BORDER.map(p=>p[0]),zs=PLAY_BORDER.map(p=>p[1]);
    this.bounds={x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)};
    document.getElementById('mapStation').onclick = () => {game.setWaypoint(-3481,-170,'Železničná stanica');this.draw();};
    document.getElementById('mapOverview').onclick = () => this.overview();
    document.getElementById('mapClear').onclick = () => { game.clearWaypoint(); this.draw(); };
    document.getElementById('mapMe').onclick = () => { this.s=Math.max(this.s,.85);this.center(); this.draw(); };
    window.addEventListener('resize', () => { if (game.mapOpen) this.overview(); });
  }
  overview(){
    const w=this.cv.clientWidth,h=this.cv.clientHeight;
    const {x0,x1,z0,z1}=this.bounds;
    const top=w<=850?this.el.querySelector('.mapTools').offsetHeight+24:56;
    this.fitScale=Math.max(.035,Math.min((h-top-56)/(x1-x0),(w-90)/(z1-z0)));
    this.s=this.fitScale;this.cx=(x0+x1)/2+(top-56)/(2*this.s);this.cz=(z0+z1)/2;this.drag=null;
    this.draw();
  }
  // sever (skutočný) hore: herné +x je sever, +z východ
  toWorld(px, py) { const r = this.cv.getBoundingClientRect(); return [this.cx - (py - r.top - r.height / 2) / this.s, this.cz + (px - r.left - r.width / 2) / this.s]; }
  toScreen(x, z) { return [this.cv.width / 2 + (z - this.cz) * this.s, this.cv.height / 2 - (x - this.cx) * this.s]; }
  center() { const fp = game.focusPos; this.cx = game.world.absX(fp.x); this.cz = game.world.absZ(fp.z); }
  draw() {
    const cv = this.cv, W = cv.width = cv.clientWidth, H = cv.height = cv.clientHeight, g = this.g, s = this.s, mm = this.mm;
    g.setTransform(1, 0, 0, 1, 0, 0);
    const {x0,x1,z0,z1}=this.bounds;
    this.cx=clamp(this.cx,x0,x1);this.cz=clamp(this.cz,z0,z1);
    for(const button of this.destinations){
      const p=FIELD_GOALS[button.dataset.field];
      button.setAttribute('aria-pressed',String(game.waypoint?.x===p.x && game.waypoint.z===p.z));
    }
    document.getElementById('mapClear').disabled=!game.waypoint;
    g.fillStyle='#000';g.fillRect(0,0,W,H);
    g.save();
    g.setTransform(0,-s,s,0,W/2-s*this.cz,H/2+s*this.cx);
    const path=mm.borderPath, lw=px=>px/s;
    g.lineJoin='round';g.lineCap='round';
    // Studený svetlý okraj sa stráca do čiernej. Dáta za hranicou sa nekreslia.
    g.save();
    g.fillStyle='#171c21';
    for(const radius of [34,15,6]){
      g.shadowColor='rgba(169,213,233,.78)';g.shadowBlur=radius;g.fill(path);
    }
    g.restore();
    g.clip(path);
    g.fillStyle='#1b1d1f';g.fill(path);
    g.fillStyle='#20272a';g.fill(mm.greenPath,'evenodd');
    g.fillStyle='#44555d';g.fill(mm.waterPath,'evenodd');
    const T=mm.tileSize,span=Math.max(W,H)/s;
    const vis=mm.cityTiles.filter(t=>t.x+T>this.cx-span&&t.x<this.cx+span&&t.z+T>this.cz-span&&t.z<this.cz+span);
    g.fillStyle=s>.45?'#42464a':'#303337';
    for(const t of vis)g.fill(t.bld,'evenodd');
    const lines=(key,col,width,min)=>{
      g.strokeStyle=col;g.lineWidth=Math.max(width,lw(min));
      for(const t of vis)g.stroke(t[key]);
    };
    lines('rail','#62676b',1.45,.52);
    lines('water','#52616b',2,.6);
    lines('foot','#52565a',1.2,.42);
    lines('minor','#a9adb1',4,.88);
    lines('major','#e1e4e6',7,1.56);
    // Použi presné tvary základne bez zelenej podkladovej vrstvy radaru.
    for(const r of game.base.mapShapes){
      if(r.type==='fence'){
        g.strokeStyle='#6b737a';g.lineWidth=lw(.9);
        g.strokeRect(r.x-r.sx/2,r.z-r.sz/2,r.sx,r.sz);continue;
      }
      g.save();g.translate(r.x,r.z);g.rotate(-r.rot);
      g.fillStyle=({road:'#a1a6a9',runway:'#a9afb3',taxi:'#80878b',apron:'#565d61',hangar:'#7f888c',helipad:'#303337',aircraft:'#b1b8bf'})[r.type]||'#484d51';
      g.fillRect(-r.sx/2,-r.sz/2,r.sx,r.sz);g.restore();
    }
    g.strokeStyle='#22272c';g.lineWidth=Math.max(2,lw(.9));g.setLineDash([26,19]);
    g.beginPath();g.moveTo(RUNWAY.x0,RUNWAY.z);g.lineTo(RUNWAY.x1,RUNWAY.z);g.stroke();g.setLineDash([]);

    g.strokeStyle='#d5e1e6';g.lineWidth=lw(1.7);g.stroke(path);
    // trasa
    const r = game.route;
    if (r && r.length >= 4) {
      g.beginPath(); g.moveTo(r[0], r[1]); for (let k = 2; k < r.length; k += 2) g.lineTo(r[k], r[k + 1]);
      g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = lw(9); g.stroke();
      g.strokeStyle = '#c45cff'; g.lineWidth = lw(5.5); g.stroke();
    }
    g.restore();
    const label=(x,z,name,side=1)=>{
      const [px,py]=this.toScreen(x,z);
      g.font='600 12px Arial';g.textAlign=side>0?'left':'right';
      g.strokeStyle='#000';g.lineWidth=3;g.fillStyle='#e2e8eb';
      g.beginPath();g.arc(px,py,3,0,Math.PI*2);g.stroke();g.fill();
      g.strokeText(name,px+side*9,py+4);g.fillText(name,px+side*9,py+4);
    };
    label(-610,180,AIRFIELD_NAME);
    if(s>.54){
      // Označenia zostanú čitateľné aj pri otočení súradníc sveta na sever.
      g.save();g.textAlign='center';g.textBaseline='middle';
      g.font='bold '+clamp(13*s,9,16)+'px Arial';
      for(const [x,z] of PADS){
        const [u,v]=this.toScreen(x,z);
        g.strokeStyle='#c9d0d5';g.lineWidth=1;
        g.beginPath();g.arc(u,v,11.5*s,0,Math.PI*2);g.stroke();
        g.fillStyle='#e5edf1';g.fillText('H',u,v);
      }
      g.fillStyle='#131b22';
      for(const [i,[x,z]] of FLIGHT_LINE.entries())g.fillText('A'+(i+1),...this.toScreen(x,z));
      for(const [i,[x,z]] of SERVICE_LINE.entries())g.fillText('B'+(i+1),...this.toScreen(x,z));
      g.restore();
      label(ARMOUR[0][0],73,FIELD_GOALS.tanks.label,-1);
      label(PADS[1][0],16,FIELD_GOALS.heli.label,-1);
      label(FLIGHT_LINE[0][0],308,FIELD_GOALS.jet.label);
      label(...FREIGHT,FIELD_GOALS.cargo.label);
    }
    label(-3406,-220,'STANICA',-1);
    if(s>.4){
      label(GATE_W.x,GATE_W.z,'Vrátnica',-1);
      label(-3124,165,'Mojmírova');label(-2105,379,'Jánošíkova');
      label(-2476,612,'Kláštorská');label(-2881,485,'Žilinská cesta');
    }
    // cieľ
    const w = game.waypoint;
    if (w) {
      const [px, py] = this.toScreen(w.x, w.z);
      g.fillStyle = '#c45cff'; g.strokeStyle = '#fff'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(px, py); g.lineTo(px - 9, py - 16); g.arc(px, py - 18, 9, Math.PI * 0.85, Math.PI * 2.15); g.closePath(); g.fill(); g.stroke();
    }
    // hráč
    const fp = game.focusPos, [qx, qy] = this.toScreen(game.world.absX(fp.x), game.world.absZ(fp.z));
    const p = game.player, v = p.inVehicle, pf = v ? v.forward(_v2) : _v2.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
    g.save(); g.translate(qx, qy); g.rotate(Math.atan2(pf.z, pf.x));
    g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 9); g.lineTo(0, 4); g.lineTo(-8, 9); g.closePath(); g.fill(); g.stroke();
    g.restore();
    g.font='bold 14px Arial';g.fillStyle='#e5edf1';g.textAlign='center';
    g.fillText('S',W-37,34);g.beginPath();g.moveTo(W-37,41);
    g.lineTo(W-44,65);g.lineTo(W-37,59);g.lineTo(W-30,65);g.fill();
    if(w){
      g.textAlign='right';g.font='600 14px Arial';g.fillStyle='#debaff';
      g.fillText((w.label||'Cieľ')+'  ·  '+Math.round(Math.hypot(w.x-game.world.absX(fp.x),w.z-game.world.absZ(fp.z)))+' m',W-20,H-48);
    }
    // mierka
    const m=[1000,500,200,100,50,25,10].find(d=>d*s<132)||10;
    g.fillStyle = '#fff'; g.fillRect(20, H - 30, m * s, 4); g.font = '12px Arial'; g.textAlign = 'left'; g.fillText(m >= 1000 ? m / 1000 + ' km' : m + ' m', 20, H - 36);
  }
}
Game.prototype.toggleMap = function (on) {
  if (on === undefined) on = !this.mapOpen;
  const el = document.getElementById('bigmap');
  if (on) {
    if (this.overlay === 'help') this.showHelp(false, true);
    if (this.debugOpen) this.toggleDebug(true);
    this.mapOpen = true; this.overlay = 'map'; el.classList.remove('hidden');
    document.getElementById('pause').classList.add('hidden');
    this.paused = true; this.audio.setVolume(0);
    if (this.input.locked) document.exitPointerLock();
    this.bigmap.overview();
  } else {
    this.mapOpen = false; el.classList.add('hidden'); this.overlay = null;
    this.afterOverlayClosed();
  }
};

// ---------------------------------------------------------------- GPS: herné súradnice → zemepisná šírka/dĺžka (WGS-84)
function gameToGPS(ax, az) {
  const G = PDATA.geo; const n = -(az - G.shift - G.zoff), c = Math.cos(G.phi), s = Math.sin(G.phi);
  const E = ax * c + n * s, N = -ax * s + n * c;
  return [G.lat0 + N / G.ky, G.lon0 + E / G.kx];
}
function gpsText(ax, az) { const [la, lo] = gameToGPS(ax, az); return `${la.toFixed(5)}° N, ${lo.toFixed(5)}° E`; }
