// =====================================================================
//  MHD: mestský autobus jazdí pravidelne po linke cez skutočné zastávky,
//  zastavuje, otvára dvere; dá sa uniesť – vodič aj cestujúci utečú
// =====================================================================
Car.prototype.buildBus = function (g, A) {
  const y0 = -0.85, own = (m) => { m.userData.own = true; return m; };
  const white = own(new THREE.MeshStandardMaterial({ color: 0xe9ece8, metalness: 0.25, roughness: 0.42 }));
  const teal = own(new THREE.MeshStandardMaterial({ color: 0x0d7c8a, metalness: 0.3, roughness: 0.4 }));
  const yel = own(new THREE.MeshStandardMaterial({ color: 0xf2b705, metalness: 0.2, roughness: 0.5 }));
  const glass = own(new THREE.MeshStandardMaterial({ color: 0x223038, metalness: 0.6, roughness: 0.08, transparent: true, opacity: 0.38, depthWrite: false }));
  const inner = own(new THREE.MeshBasicMaterial({ color: 0x8f7d5a, side: THREE.BackSide }));
  const doorGlass = own(new THREE.MeshStandardMaterial({ color: 0x1a2329, metalness: 0.55, roughness: 0.12, emissive: 0x5a4c34, emissiveIntensity: 0.5 }));
  const dark = MAT.metalDark, rub = MAT.rubber;
  const led = (txt) => own(new THREE.MeshBasicMaterial({ map: textTex(256, 32, (c, w, h) => { c.fillStyle = '#120c04'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffae2a'; c.font = 'bold 22px monospace'; c.textAlign = 'center'; c.fillText(txt, w / 2, 24); }), toneMapped: false }));
  // spodná časť karosérie, pás okien, strecha
  A(rbox(2.55, 0.98, 11.9, 0.08), white, 0, y0 + 0.82, 0);
  A(new THREE.BoxGeometry(2.57, 0.16, 11.92), teal, 0, y0 + 1.12, 0);
  A(new THREE.BoxGeometry(2.5, 1.32, 11.7), glass, 0, y0 + 1.95, 0);
  A(new THREE.BoxGeometry(2.36, 1.5, 11.5), inner, 0, y0 + 1.92, 0); // osvetlený interiér (vnútorné steny)
  for (let z = -4.4; z <= 5.2; z += 0.9) for (const x of [-0.72, 0.72]) A(new THREE.BoxGeometry(0.44, 0.08, 0.42), MAT.metalDark, x, y0 + 1.42, z); // sedadlá
  A(rbox(2.55, 0.4, 11.9, 0.1), white, 0, y0 + 2.78, 0);
  A(new THREE.BoxGeometry(1.7, 0.26, 3.2), white, 0, y0 + 3.08, 0.8); // klimatizácia
  A(new THREE.BoxGeometry(1.5, 0.2, 1.6), white, 0, y0 + 3.05, 4.6);
  // stĺpiky okien
  for (const s of [-1, 1]) for (let z = -5.4; z <= 5.6; z += 1.55) A(new THREE.BoxGeometry(0.06, 1.32, 0.1), white, s * 1.255, y0 + 1.95, z);
  // čelo: sklo, LED panel s linkou, svetlá, nárazník
  A(new THREE.BoxGeometry(2.3, 1.55, 0.04), MAT.glassDark || glass, 0, y0 + 1.85, -5.96);
  A(new THREE.BoxGeometry(2.0, 0.26, 0.03), led('11  KÚPELE'), 0, y0 + 2.75, -5.97);
  A(new THREE.BoxGeometry(2.56, 0.34, 0.2), dark, 0, y0 + 0.45, -5.95);
  for (const s of [-1, 1]) { A(new THREE.BoxGeometry(0.34, 0.14, 0.05), MAT.lightWhite, s * 0.95, y0 + 0.78, -5.97); A(new THREE.BoxGeometry(0.05, 0.05, 0.5), dark, s * 1.3, y0 + 2.4, -5.75); A(new THREE.BoxGeometry(0.06, 0.32, 0.18), dark, s * 1.52, y0 + 2.2, -5.55); }
  // zadok: motorový priestor, LED, svetlá
  A(new THREE.BoxGeometry(2.0, 0.7, 0.03), dark, 0, y0 + 0.95, 5.96);
  A(new THREE.BoxGeometry(1.3, 0.22, 0.03), led('11'), 0, y0 + 2.75, 5.97);
  for (const s of [-1, 1]) A(new THREE.BoxGeometry(0.22, 0.5, 0.05), MAT.lightRed, s * 1.08, y0 + 0.95, 5.97);
  A(new THREE.BoxGeometry(2.56, 0.3, 0.2), dark, 0, y0 + 0.42, 5.95);
  // bočný LED panel + podbehy kolies
  A(new THREE.BoxGeometry(0.03, 0.22, 1.6), led('11 KÚPELE'), 1.28, y0 + 2.75, -3.4);
  for (const z of [-3.55, 2.45]) for (const s of [-1, 1]) A(new THREE.BoxGeometry(0.06, 0.62, 1.35), dark, s * 1.27, y0 + 0.6, z);
  A(new THREE.BoxGeometry(0.02, 0.35, 0.9), yel, -1.28, y0 + 0.75, 4.6); // reklamná plocha
  // dvere (pravá strana): pohyblivé krídla
  this.busDoors = [];
  for (const z of [-4.95, -0.5, 4.3]) for (const k of [-1, 1]) {
    const d = new THREE.Group(); d.position.set(1.27, y0 + 1.42, z + k * 0.3); g.add(d);
    const m1 = mkMesh(new THREE.BoxGeometry(0.05, 2.1, 0.58), doorGlass, d, 0, 0, 0); m1.userData.dyn = true;
    const m2 = mkMesh(new THREE.BoxGeometry(0.06, 2.12, 0.06), dark, d, 0, 0, k * 0.28); m2.userData.dyn = true;
    d.userData.dyn = true; d.userData.base = d.position.clone(); d.userData.k = k;
    this.busDoors.push(d);
  }
  // cestujúci a vodič (siluety za oknami)
  const pax = new THREE.Group(); g.add(pax); this.paxGroup = pax;
  const skin = [0xe0b48f, 0xc99872, 0x8d5a3b, 0xf0c9a5], cloth = [0x2b3a55, 0x6b2b2b, 0x2f4a33, 0x555555, 0x7a6a4a, 0x1d1d22, 0x9a8a7a];
  const head = new THREE.SphereGeometry(0.11, 8, 6), torso = new THREE.BoxGeometry(0.42, 0.55, 0.28);
  const seats = [[-0.7, -5.0]];
  for (let z = -3.0; z <= 5.0; z += 0.9) for (const x of [-0.72, 0.72]) seats.push([x, z]);
  seats.forEach(([x, z], i) => {
    if (i > 0 && hash01(i, this.paintIdx + 7) < 0.45) return;
    const mc = new THREE.MeshLambertMaterial({ color: cloth[(i * 3 + this.paintIdx) % cloth.length] }), mh = new THREE.MeshLambertMaterial({ color: skin[(i + this.paintIdx) % skin.length] });
    const t = mkMesh(torso, mc, pax, x, y0 + 1.72, z); t.userData.dyn = true; const h = mkMesh(head, mh, pax, x, y0 + 2.12, z); h.userData.dyn = true;
  });
  this.paxCount = Math.max(1, pax.children.length / 2 - 1);
  mergeChildrenByMaterial(g);
  this.gun = null;
  this.addWheels(MAT.metal);
  // svetlá: vlastná súprava podľa rozmerov autobusu
  const M = carLightMats(), rig = new THREE.Group(); this.root.add(rig);
  const q = new THREE.PlaneGeometry(1, 1);
  for (const s of [-1, 1]) { const h = new THREE.Mesh(q, M.head); h.scale.set(0.36, 0.12, 1); h.position.set(s * 0.95, y0 + 0.78, -6.0); h.rotation.y = Math.PI; rig.add(h); }
  const tailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.05, 0.03), toneMapped: false });
  for (const s of [-1, 1]) { const t = new THREE.Mesh(q, tailMat); t.scale.set(0.2, 0.46, 1); t.position.set(s * 1.08, y0 + 0.95, 6.0); rig.add(t); }
  const revs = []; for (const s of [-1, 1]) { const r = new THREE.Mesh(q, M.rev); r.scale.set(0.12, 0.1, 1); r.position.set(s * 0.8, y0 + 0.7, 6.0); r.visible = false; rig.add(r); revs.push(r); }
  const beam = new THREE.Mesh(q, M.beam); beam.rotation.x = -Math.PI / 2; beam.scale.set(4.6, 16, 1); beam.position.set(0, y0 + 0.05, -14.2); rig.add(beam);
  const glowMat = new THREE.MeshBasicMaterial({ map: M.redTex, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 });
  const glow = new THREE.Mesh(q, glowMat); glow.rotation.x = -Math.PI / 2; glow.scale.set(2.8, 1.8, 1); glow.position.set(0, y0 + 0.05, 6.9); rig.add(glow);
  rig.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
  this.lightRig = { rig, signals: [], tailMat, revs, glowMat, beam };
  this.doorOpen = 0;
};
// dvere: 0 = zatvorené, 1 = otvorené (vysunuté a odsunuté)
Car.prototype.busDoorsTick = function (dt) {
  if (!this.busDoors) return;
  const want = this.doorWant ? 1 : 0; this.doorOpen = approach(this.doorOpen, want, dt * 1.6);
  const o = this.doorOpen;
  for (const d of this.busDoors) { const b = d.userData.base; d.position.set(b.x + Math.min(o * 2, 1) * 0.1, b.y, b.z + d.userData.k * Math.max(0, o * 2 - 1) * 0.52); }
};

// ---------------------------------------------------------------- vodič autobusu (sleduje trasu linky)
class BusDriver {
  constructor(bus, line, s) {
    this.v = bus; this.line = line; this.s = s; this.dead = false; this.isTraffic = true; this.stuck = 0;
    this.dwell = 0; this.nextStop = line.nextStopAfter(s); this.net = game.trafficMgr.net;
    bus.driver = this; bus.traffic = this; bus.ctrl.collective = null; bus.body.allowSleep = false;
  }
  detach() {
    const v = this.v; this.dead = true; v.traffic = null; v.doorWant = true;
    if (v.driver === this) v.driver = null;
    const from = tv(v.body.position, new THREE.Vector3()), q = v.bodyQuat(_q1);
    // vodič + cestujúci vybehnú dverami a utekajú
    const doors = [-4.95, -0.5, 4.3], n = v.paxCount || 0;
    for (let i = 0; i <= n; i++) {
      const z = doors[i === 0 ? 0 : i % 3], p = _v1.set(2.0 + (i % 2) * 0.5, 0, z + rand(-0.4, 0.4)).applyQuaternion(q).add(tv(v.body.position, _v2));
      const ax = game.world.absX(p.x), az = game.world.absZ(p.z);
      const c = new Civilian([ax, az, ax + 1, az], 0); c.scare(from, rand(12, 18)); c.dodge = 0;
    }
    if (v.paxGroup) v.paxGroup.visible = false;
    v.paxCount = 0;
    Civilian.scareAll(from, 30, from);
    game.wanted.addHeat(20, 1);
    game.hud.message('Autobus unesený – cestujúci utekajú!', 3);
    this.line.onLost(this);
  }
  update(dt) {
    const v = this.v, c = v.ctrl;
    if (v.destroyed || v.traffic !== this) { if (!this.dead) { this.dead = true; this.line.onLost(this); } return; }
    v.busDoorsTick(dt);
    const L = this.line, b = v.body, p = b.position;
    const ax = game.world.absX(p.x), az = game.world.absZ(p.z);
    // poloha na trase (hľadanie v okne)
    this.s = L.project(ax, az, this.s);
    const q = v.bodyQuat(_q1), fwd = _v3.set(0, 0, -1).applyQuaternion(q); fwd.y = 0; fwd.normalize();
    const sp = b.velocity.length(), vf = b.velocity.x * fwd.x + b.velocity.z * fwd.z;
    const look = L.at(this.s + 7 + sp * 0.6, _bp1), tx = game.world.localX(look[0]) - p.x, tz = game.world.localZ(look[1]) - p.z;
    const ang = Math.atan2(tx * -fwd.z + tz * fwd.x, tx * fwd.x + tz * fwd.z);
    // zastávka
    let dStop = L.dist(this.s, this.nextStop.s);
    if (this.dwell > 0) {
      this.dwell -= dt; v.doorWant = this.dwell > 1.2;
      c.throttle = vf > 0.5 ? -1 : 0; c.handbrake = true; c.steer = 0;
      if (this.dwell <= 0) { this.nextStop = L.nextStopAfter(this.nextStop.s + 1); v.doorWant = false; this.depart = 1.2; }
      return;
    }
    if (this.depart > 0) { this.depart -= dt; c.throttle = 0; c.handbrake = true; return; }
    let target = 11.5;
    // zákruta vpredu
    const curv = L.turn(this.s + 4, this.s + 20 + sp);
    target = Math.min(target, 3.2 + 9 * Math.max(0, 1 - curv / 1.1));
    if (Math.abs(ang) > 0.4) target = Math.min(target, 4);
    // brzdenie k zastávke (~1,1 m/s²)
    const passed = dStop > L.total - 8;
    if (dStop < 70) target = Math.min(target, dStop < 1.2 ? 0 : Math.sqrt(2 * 1.0 * (dStop - 1.2)));
    if ((dStop < 3 || passed) && sp < 1.5) { this.dwell = rand(7, 11); L.arrive(this, this.nextStop); return; }
    if (passed) target = 0;
    if (!passed && dStop > L.total - 40) this.nextStop = L.nextStopAfter(this.s);
    // prekážky (rovnaký skener ako ostatná doprava)
    const obs = TrafficDriver.prototype.scan.call(this, fwd, tx / (Math.hypot(tx, tz) || 1), tz / (Math.hypot(tx, tz) || 1), p, sp, dt);
    if (obs < Infinity) target = Math.min(target, obs < 9 ? 0 : (obs - 9) * 0.6);
    if (target < 0.3) { c.throttle = vf > 0.8 ? -1 : 0; c.handbrake = vf <= 0.8; }
    else { c.throttle = clamp((target - vf) * (target < vf ? 0.6 : 0.3), -1, 1); if (c.throttle < 0 && vf < 1.0) c.throttle = 0; c.handbrake = false; }
    c.steer = clamp(ang * 2.4, -1, 1); c.fire = false; c.hasAim = false;
    this.dbg = { target: +target.toFixed(1), obs: obs === Infinity ? -1 : +obs.toFixed(1), ang: +ang.toFixed(2), dStop: +dStop.toFixed(0), thr: +c.throttle.toFixed(2), who: this.blockedBy ? (this.blockedBy.name || this.blockedBy.type || 'char') : '' };
    this.stuck = sp < 0.4 && !this.blockedBy ? this.stuck + dt : 0;
  }
}
const _bp1 = [0, 0];

// ---------------------------------------------------------------- linka: trasa cez zastávky (slučka)
class BusLine {
  constructor() {
    const city = game.city, stops = ((game.infra && game.infra.busStops) || []).filter((s) => !game.playBorder || game.playBorder.inside(s[0], s[1]));
    this.ok = false; this.buses = []; this.respawnT = 0;
    if (stops.length < 3) return;
    const S = PDATA.spawn || [0, 0];
    // každá zastávka: bod na vozovke + povinný smer jazdy (prístrešok vpravo)
    const nav = game.nav, cand = [];
    for (const sh of stops) {
      const r = city.nearestRoad(sh[0], sh[1], 7, 1, 40); if (!r || nav.ends[r.li * 2] < 0) continue;
      const p = city.lines[r.li].pts, k = r.seg * 2, dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1];
      const right = (sh[0] - r.x) * -dz + (sh[1] - r.z) * dx > 0; // prístrešok vpravo pri jazde ku koncu 1
      cand.push({ li: r.li, seg: r.seg, t: r.t, x: r.x, z: r.z, exit: right ? 1 : 0, entry: right ? 0 : 1, sh, name: sh[3] || 'Zastávka' });
    }
    if (cand.length < 3) { this.why = 'cand'; return; }
    // Dijkstra z uzla (bez okamžitého návratu po čiare ban)
    const N = nav.nx.length;
    const endDir = (li, end) => { const p = city.lines[li].pts, n = p.length / 2, k0 = end ? n - 1 : 0, k1 = end ? n - 2 : 1; const dx = p[k1 * 2] - p[k0 * 2], dz = p[k1 * 2 + 1] - p[k0 * 2 + 1], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
    const dijk = (src, ban, maxC) => {
      const dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), prevL = new Int32Array(N).fill(-1), heap = new Heap();
      dist[src] = 0; prevL[src] = ban; heap.push(0, src);
      while (heap.size) {
        const u = heap.pop(); const du = dist[u]; if (du > maxC) break;
        const A = nav.adj[u];
        const pl = prevL[u]; let ix = 0, iz = 0; if (pl >= 0) { const d = endDir(pl, nav.ends[pl * 2] === u ? 0 : 1); ix = -d[0]; iz = -d[1]; }
        for (let i = 0; i < A.length; i += 3) { const v = A[i], li = A[i + 1]; if (li === pl) continue;
          if (pl >= 0) { const o = endDir(li, nav.ends[li * 2] === u ? 0 : 1); if (ix * o[0] + iz * o[1] < -0.5) continue; }
          const nd = du + A[i + 2]; if (nd < dist[v]) { dist[v] = nd; prev[v] = u; prevL[v] = li; heap.push(nd, v); } }
      }
      return { dist, prev, prevL };
    };
    const linePts = (li, from) => { const p = city.lines[li].pts, n = p.length / 2, out = []; if (nav.ends[li * 2] === from) for (let k = 0; k < n; k++) out.push(p[k * 2], p[k * 2 + 1]); else for (let k = n - 1; k >= 0; k--) out.push(p[k * 2], p[k * 2 + 1]); return out; };
    // úsek A → B (vráti body alebo null)
    const leg = (A, B, D) => {
      if (A.li === B.li && A.exit === B.exit && (A.exit ? B.seg + B.t > A.seg + A.t + 0.01 : B.seg + B.t < A.seg + A.t - 0.01)) {
        const p = city.lines[A.li].pts, out = [A.x, A.z];
        if (A.exit) for (let k = A.seg + 1; k <= B.seg; k++) out.push(p[k * 2], p[k * 2 + 1]); else for (let k = A.seg; k > B.seg; k--) out.push(p[k * 2], p[k * 2 + 1]);
        out.push(B.x, B.z); return { pts: out, cost: 0 };
      }
      const src = nav.ends[A.li * 2 + A.exit], dst = nav.ends[B.li * 2 + B.entry];
      D = D || dijk(src, A.li, 3000);
      if (!(D.dist[dst] < Infinity) || D.prevL[dst] === B.li) return null;
      const chain = []; for (let v = dst; v !== src; v = D.prev[v]) { if (v < 0) return null; chain.push([D.prev[v], D.prevL[v]]); }
      chain.reverse();
      const out = nav.partial(A.li, A.seg, A.t, A.exit).pts.slice();
      for (const [u, li] of chain) { const q = linePts(li, u); for (let k = 2; k < q.length; k += 2) out.push(q[k], q[k + 1]); }
      const e = nav.partial(B.li, B.seg, B.t, B.entry).pts, eb = []; for (let k = e.length - 2; k >= 0; k -= 2) eb.push(e[k], e[k + 1]);
      for (let k = 2; k < eb.length; k += 2) out.push(eb[k], eb[k + 1]);
      return { pts: out, cost: D.dist[dst] };
    };
    // poradie zastávok: od najbližšej k štartu, ďalej vždy dostupná zastávka 250–750 m, ktorá vedie „ďalej“
    const S0 = PDATA.spawn || [0, 0];
    let cur = cand.reduce((a, b) => (Math.hypot(a.x - S0[0], a.z - S0[1]) < Math.hypot(b.x - S0[0], b.z - S0[1]) ? a : b));
    const seq = [cur], used = new Set([cur.name + cur.li]), legs = [];
    for (let k = 0; k < 9; k++) {
      const D = dijk(nav.ends[cur.li * 2 + cur.exit], cur.li, 3000);
      let best = null, bs = -1e9, bl = null;
      for (const c of cand) {
        if (used.has(c.name + c.li) || c.name === cur.name) continue;
        const d = Math.hypot(c.x - cur.x, c.z - cur.z); if (d < 220 || d > 800) continue;
        const l = leg(cur, c, D); if (!l) continue;
        const len = l.pts.reduce((acc, v, i, a) => (i >= 2 && i % 2 === 0 ? acc + Math.hypot(a[i] - a[i - 2], a[i + 1] - a[i - 1]) : acc), 0);
        if (len > d * 2.2) continue;
        const back = Math.hypot(c.x - seq[0].x, c.z - seq[0].z);
        const sc = -Math.abs(d - 450) * 0.5 - (len - d) * 0.8 + (k >= 4 ? -back * 0.6 : back * 0.15);
        if (sc > bs) { bs = sc; best = c; bl = l; }
      }
      if (!best) break;
      seq.push(best); legs.push(bl); used.add(best.name + best.li); cur = best;
    }
    // uzavretie slučky (ak nejde, ubrať posledné zastávky)
    let close = null;
    while (seq.length >= 3) { close = leg(seq[seq.length - 1], seq[0]); if (close) break; seq.pop(); legs.pop(); }
    if (!close || seq.length < 3) { this.why = 'close ' + seq.length; return; }
    legs.push(close);
    const P = [];
    for (const l of legs) for (let k = 0; k < l.pts.length; k += 2) { if (P.length && Math.hypot(P[P.length - 2] - l.pts[k], P[P.length - 1] - l.pts[k + 1]) < 0.5) continue; P.push(l.pts[k], l.pts[k + 1]); }
    if (Math.hypot(P[0] - P[P.length - 2], P[1] - P[P.length - 1]) < 0.5) P.length -= 2;
    for (let k = 2; k < P.length - 2; k += 2) { const ax = P[k] - P[k - 2], az = P[k + 1] - P[k - 1], bx = P[k + 2] - P[k], bz = P[k + 3] - P[k + 1], la = Math.hypot(ax, az), lb = Math.hypot(bx, bz); if (la > 0.5 && lb > 0.5 && (ax * bx + az * bz) / (la * lb) < -0.7) { this.uturns = (this.uturns || 0) + 1; (this.uturnAt = this.uturnAt || []).push([Math.round(P[k]), Math.round(P[k + 1]), +la.toFixed(1), +lb.toFixed(1)]); } }
    const rp = seq.map((c) => [c.x, c.z, c.sh]);
    // jazdný pruh vpravo (posun osi trasy)
    const n = P.length / 2, Q = new Float32Array(n * 2);
    for (let k = 0; k < n; k++) {
      const a = (k - 1 + n) % n, c = (k + 1) % n;
      let dx = P[c * 2] - P[a * 2], dz = P[c * 2 + 1] - P[a * 2 + 1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const rx = dz, rz = -dx; // vľavo od smeru jazdy; vpravo = (-dz, dx) → posun doprava = odčítať ľavú normálu
      Q[k * 2] = P[k * 2] - rx * 1.8; Q[k * 2 + 1] = P[k * 2 + 1] - rz * 1.8;
    }
    // vyhladenie (odstráni ostré zuby po posune)
    for (let it = 0; it < 2; it++) for (let k = 0; k < n; k++) { const a = (k - 1 + n) % n, c = (k + 1) % n; Q[k * 2] = (Q[a * 2] + Q[k * 2] * 2 + Q[c * 2]) / 4; Q[k * 2 + 1] = (Q[a * 2 + 1] + Q[k * 2 + 1] * 2 + Q[c * 2 + 1]) / 4; }
    // zhustenie na ~4 m a dĺžky
    const D = [];
    for (let k = 0; k < n; k++) {
      const c = (k + 1) % n, x1 = Q[k * 2], z1 = Q[k * 2 + 1], x2 = Q[c * 2], z2 = Q[c * 2 + 1], l = Math.hypot(x2 - x1, z2 - z1), m = Math.max(1, Math.ceil(l / 4));
      for (let j = 0; j < m; j++) D.push(x1 + (x2 - x1) * j / m, z1 + (z2 - z1) * j / m);
    }
    this.P = new Float32Array(D); this.n = D.length / 2;
    this.S = new Float32Array(this.n + 1); for (let k = 0; k < this.n; k++) { const c = (k + 1) % this.n; this.S[k + 1] = this.S[k] + Math.hypot(this.P[c * 2] - this.P[k * 2], this.P[c * 2 + 1] - this.P[k * 2 + 1]); }
    this.total = this.S[this.n];
    // zastávky na trase (najbližší bod)
    this.stops = rp.map((r) => { let bi = 0, bd = 1e18; for (let k = 0; k < this.n; k++) { const d = (this.P[k * 2] - r[0]) ** 2 + (this.P[k * 2 + 1] - r[1]) ** 2; if (d < bd) { bd = d; bi = k; } } return { s: this.S[bi], name: r[2][3] || 'Zastávka', shelter: r[2] }; }).sort((a, b) => a.s - b.s);
    this.ok = this.total > 300;
    this.grid = new Map(); this.G = 40;
    for (let k = 0; k < this.n; k++) { const key = Math.floor(this.P[k * 2] / this.G) * 100003 + Math.floor(this.P[k * 2 + 1] / this.G); let a = this.grid.get(key); if (!a) this.grid.set(key, a = []); a.push(k); }
  }
  wrap(s) { return ((s % this.total) + this.total) % this.total; }
  dist(s0, s1) { return this.wrap(s1 - s0); }
  at(s, out) { s = this.wrap(s); let lo = 0, hi = this.n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (this.S[m] <= s) lo = m; else hi = m - 1; } const k = lo, c = (k + 1) % this.n, f = (s - this.S[k]) / Math.max(0.01, this.S[k + 1] - this.S[k]); out[0] = this.P[k * 2] + (this.P[c * 2] - this.P[k * 2]) * f; out[1] = this.P[k * 2 + 1] + (this.P[c * 2 + 1] - this.P[k * 2 + 1]) * f; return out; }
  dir(s, out) { const a = this.at(s - 2, [0, 0]), b = this.at(s + 2, [0, 0]); const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; out[0] = dx / l; out[1] = dz / l; return out; }
  // celková zmena smeru medzi s0 a s1 (rad)
  turn(s0, s1) { let t = 0; const a = [0, 0], b = [0, 0]; this.dir(s0, a); for (let s = s0 + 4; s <= s1; s += 4) { this.dir(s, b); t += Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])); a[0] = b[0]; a[1] = b[1]; } return t; }
  // priemet bodu na trasu v okolí s
  project(x, z, s) {
    let best = s, bd = 1e18;
    for (let ds = -8; ds <= 30; ds += 1) { const q = this.at(s + ds, _bp2), d = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (d < bd) { bd = d; best = s + ds; } }
    if (bd > 900) { // ďaleko od trasy – globálne hľadanie
      for (let k = 0; k < this.n; k++) { const d = (this.P[k * 2] - x) ** 2 + (this.P[k * 2 + 1] - z) ** 2; if (d < bd) { bd = d; best = this.S[k]; } }
    }
    return this.wrap(best);
  }
  nextStopAfter(s) { s = this.wrap(s); for (const st of this.stops) if (st.s > s + 0.5) return st; return this.stops[0]; }
  arrive(drv, st) {
    // pri hráčovi: vystúpia 1–2 cestujúci a idú na chodník
    const v = drv.v, d = v.body.position.distanceTo(game.focusPos);
    if (d < 140 && game.civilians.length < 60) {
      const q = v.bodyQuat(_q1), k = randInt(1, 2);
      for (let i = 0; i < k; i++) {
        const p = _v1.set(2.1, 0, [-4.95, -0.5, 4.3][randInt(0, 2)]).applyQuaternion(q).add(tv(v.body.position, _v2));
        const ax = game.world.absX(p.x), az = game.world.absZ(p.z), sh = st.shelter;
        const c = new Civilian([ax, az, sh[0] + rand(-3, 3), sh[1] + rand(-3, 3)], 0); c.target = 1; c.waitT = 0;
      }
    }
    this.lastStop = st.name;
  }
  spawnBus(s) {
    const a = this.at(s, [0, 0]), dr = this.dir(s, [0, 0]);
    const bus = new Car(a[0], a[1], Math.atan2(-dr[0], -dr[1]), false, 'bus', this.buses.length + 3);
    game.vehicles.push(bus);
    const drv = new BusDriver(bus, this, s); this.buses.push(drv);
    return drv;
  }
  onLost(drv) { this.buses = this.buses.filter((b) => b !== drv); this.respawnT = 45; }
  update(dt) {
    if (!this.ok) return;
    for (const b of this.buses) b.update(dt);
    // zaseknutý autobus ďaleko od hráča → presun na ďalšiu zastávku
    for (const b of this.buses) if (b.stuck > 25 && b.v.body.position.distanceTo(game.focusPos) > 160) {
      const st = b.nextStop, a = this.at(st.s - 30, [0, 0]), dr = this.dir(st.s - 30, [0, 0]);
      b.v.body.position.set(game.world.localX(a[0]), 1.0, game.world.localZ(a[1])); b.v.body.quaternion.setFromEuler(0, Math.atan2(-dr[0], -dr[1]), 0); b.v.body.velocity.set(0, 0, 0); b.v.body.angularVelocity.set(0, 0, 0); b.v.syncPrev(); b.s = this.wrap(st.s - 30); b.stuck = 0;
    }
    if (this.buses.length < 2) {
      this.respawnT -= dt;
      if (this.respawnT <= 0) {
        // nový autobus na zastávke ďaleko od hráča
        const fx = game.world.absX(game.focusPos.x), fz = game.world.absZ(game.focusPos.z);
        let best = null, bd = -1; for (const st of this.stops) { const a = this.at(st.s - 25, [0, 0]), d = Math.hypot(a[0] - fx, a[1] - fz); if (d > bd) { bd = d; best = st; } }
        if (best && bd > 220) this.spawnBus(this.wrap(best.s - 25));
        this.respawnT = 20;
      }
    }
  }
}
const _bp2 = [0, 0];
Game.prototype.initBus = function () {
  this.busLine = new BusLine();
  if (this.busLine.ok) { this.busLine.spawnBus(this.busLine.wrap(this.busLine.stops[0].s - 40)); this.busLine.spawnBus(this.busLine.wrap(this.busLine.stops[Math.floor(this.busLine.stops.length / 2)].s - 40)); }
};
