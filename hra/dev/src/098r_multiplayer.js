// Samostatný server je voliteľný. Statická stránka neotvára žiadny socket.
const CITY_HOST = JSON.parse(decodeURIComponent(document.querySelector('meta[name="city-room"]')?.content||'null'));
function cityConnect(g,status){
  const box=document.querySelector('#start .nickbox');
  if(box){
    const link=document.createElement('a');
    link.style.cssText='font-size:13px;color:#99efd6;text-decoration:underline;cursor:pointer';
    if(CITY_HOST.user){
      document.getElementById('nick').value=CITY_HOST.user;
      link.textContent=CITY_HOST.user+' · Odhlásiť sa';link.href='#';
      link.onclick=async e=>{e.preventDefault();const r=await fetch('/logout',{method:'POST'});if(r.ok)location.reload();};
    }else{link.href='/ucet';link.textContent='Prihlásiť sa alebo vytvoriť účet';}
    box.append(link);
  }
  let delay=1500;
  function connect(){
    const socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/room');
    const transport={async presence(s){
      if(socket.readyState===1&&socket.bufferedAmount<16384)socket.send(JSON.stringify({n:s.n,look:s.look,w:s.w,punch:s.punch,p:s.p,y:s.y,s:s.s,dd:s.dd,hp:s.hp,v:s.v,o:s.o}));
    }};
    socket.onmessage=({data})=>{
      const msg=JSON.parse(data);
      if(msg.id){MP.me=msg.id;MP.room=transport;delay=1500;status('online');return;}
      if(!g.started)return;
      const peers=msg.players.filter(p=>p.peer!==MP.me);
      const ids=new Set(peers.map(p=>p.peer));
      const left=[...MP.peers.keys()].filter(id=>!ids.has(id)).map(peer=>({peer}));
      g.mpPeers({peers,left});
    };
    socket.onclose=()=>{
      MP.room=null; MP.me=null;
      g.mpPeers({peers:[],left:[...MP.peers.keys()].map(peer=>({peer}))});
      status('offline');
      setTimeout(connect,delay); delay=Math.min(delay*2,30000);
    };
  }
  connect();
}
// =====================================================================
//  MULTIPLAYER – všetci, kto majú hru práve otvorenú (capability `room`, len presence):
//  prezývka bez ukladania, hráči na mape, avatary s menom, PvP streľba, zabitia
// =====================================================================
const MP = { room: null, status: 'offline', nick: '', me: null, peers: new Map(), seq: 0, hits: [], hitId: 0, processed: new Set(), kills: 0, deaths: 0, sendT: 0, shot: null, kb: null, seed: Math.floor(Math.random() * 1e9), deadPrev: false };
const MP_SAFE = (s) => String(s || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').slice(0, 16);
function mpSeeded(seed, fn) { const r = Math.random, m = mulberry32(seed); Math.random = m; try { return fn(); } finally { Math.random = r; } }
Game.prototype.initMultiplayer = function () {
  // prihlásenie: prezývka na úvodnej obrazovke (nič sa neukladá)
  const inner = document.querySelector('#start .inner'), btn = document.getElementById('startbtn');
  if (inner && btn && !document.getElementById('nick')) {
    const box = document.createElement('div'); box.className = 'nickbox';
    box.innerHTML = '<input id="nick" maxlength="16" placeholder="Tvoja prezývka" autocomplete="off" spellcheck="false"><div id="mpstat">Multiplayer: pripájam…</div>';
    inner.insertBefore(box, btn);
    const inp = box.querySelector('#nick');
    for (const ev of ['click', 'mousedown', 'keydown']) inp.addEventListener(ev, (e) => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Enter') document.getElementById('startbtn').click(); });
  }
  document.getElementById('start').addEventListener('click', () => {
    if (!this.ready) return;
    const v = MP_SAFE((document.getElementById('nick') || {}).value).trim();
    MP.nick = v || 'Hráč' + Math.floor(1000 + Math.random() * 9000);
  }, true);
  // zoznam hráčov online
  const list = document.createElement('div'); list.id = 'mplist'; list.className = 'shadowtxt'; document.getElementById('hud').appendChild(list); this.mpList = list;
  this.mpProxies = new Map();
  const setStat = (t) => { MP.status = t; const el = document.getElementById('mpstat'); if (el) el.textContent = t === 'online' ? 'Multiplayer: pripojený – hráči v meste sa uvidia na mape' : t === 'offline' ? 'Režim pre jedného hráča' : 'Multiplayer: pripájam…'; };
  setStat('connecting');
  if(CITY_HOST){cityConnect(this,setStat);return;}
  (async () => {
    try {
      if (!window.claude || !window.claude.use) { setStat('offline'); return; }
      const room = await window.claude.use('room');
      if (!room) { setStat('offline'); return; }
      MP.room = room; setStat('online');
      room.onPeers((ch) => this.mpPeers(ch), () => setStat('offline'));
      room.onConnection((c) => { if (MP.room) setStat(c ? 'online' : 'connecting'); }, () => setStat('offline'));
    } catch (e) { setStat('offline'); }
  })();
};
// ---------------------------------------------------------------- odosielanie stavu (presence ~15×/s)
Game.prototype.mpSend = function (dt) {
  if (!MP.room || !this.started) return;
  MP.sendT -= dt; if (MP.sendT > 0) return; MP.sendT = 0.066;
  const p = this.player, v = p.inVehicle, src = v ? v.renderPos : p.renderPos, R = (x) => Math.round(x * 100) / 100;
  const st = { n: MP.nick, look:selectedLook, punch:p.weapon.key==='fist'?this.vm2.side*this.vm2.swing:0, o: MP.seed, p: [R(this.world.absX(src.x)), R(src.y), R(this.world.absZ(src.z))], y: R(v ? Math.atan2(-v.forward(_v1).x, -v.forward(_v1).z) : this.cameraRig.yaw), pi: R(this.cameraRig.pitch),
    s: R(v ? v.speed : Math.hypot(p.body.velocity.x, p.body.velocity.z)), w: p.weapon.key, hp: Math.round(p.health), dd: p.dead ? 1 : 0, k: MP.kills, d: MP.deaths, kb: MP.kb, hit: MP.hits.slice(-10), sh: MP.shot };
  if (v) { const q = v.renderQuat; st.v = { t: v.type, r: v.variant || '', m:v.spec?.id, c: v.paintIdx || 0, q: [R(q.x), R(q.y), R(q.z), R(q.w)] }; } else st.v = null;
  if (v && (v.type==='jet' || v.type==='heli' || v.type==='attack')) {
    st.v.power = R(v.type==='jet' ? v.throttle : v.rpm);
    st.v.gear = R(v.gearPos ?? 1);
    // Poloha konca lana relatívne k trupu, nezávislá od posunov sveta u hráčov.
    if (v.hookMesh?.visible) {
      st.v.hook = _v1.subVectors(v.hookMesh.position,v.renderPos).toArray().map(R);
      if (v.cargo) {
        const c = v.cargo;
        st.v.load = {r:c.variant,m:c.spec?.id,c:c.paintIdx,q:c.renderQuat.toArray().map(R)};
      }
    }
  }
  MP.room.presence(st).catch(() => {});
};
// ---------------------------------------------------------------- príjem
Game.prototype.mpPeers = function (ch) {
  for (const pe of ch.peers) if (pe.isMe && pe.sameTab) MP.me = pe.peer;
  for (const pe of ch.left) { const r = MP.peers.get(pe.peer); if (r) { r.dispose(); MP.peers.delete(pe.peer); } }
  for (const pe of ch.peers) {
    if (pe.isMe || pe.kind !== 'viewer') continue;
    const pr = pe.presence || {}; if (!pr.p || !Array.isArray(pr.p)) continue;
    let r = MP.peers.get(pe.peer); if (!r) { r = new RemotePlayer(pe.peer, pr); MP.peers.set(pe.peer, r); }
    r.apply(pr);
  }
};
class RemotePlayer {
  constructor(peer, pr) {
    this.peer = peer; this.nick = MP_SAFE(pr.n) || 'Hráč'; this.pos = new THREE.Vector3(); this.target = new THREE.Vector3(); this.yaw = 0; this.tyaw = 0; this.phase = 0; this.speed = 0;
    this.model = mpSeeded((pr.o | 0) || 7, () => buildCivilianModel());
    this.model.root.traverse((o) => { o.castShadow = true; });
    game.scene.add(this.model.root);
    // menovka nad hlavou
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; this.labelCv = cv;
    this.label = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false, transparent: true, toneMapped: false }));
    this.label.scale.set(2.2, 0.55, 1); this.label.renderOrder = 999; game.scene.add(this.label); this.drawLabel();
    this.first = true; this.lastShot = -1; this.dead = false; this.deaths = 0; this.vehicle = null;
  }
  drawLabel() {
    const c = this.labelCv.getContext('2d'); c.clearRect(0, 0, 256, 64);
    c.font = 'bold 30px Segoe UI, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(this.nick, 128, 30); c.fillStyle = this.dead ? '#ff6a5a' : '#7fe3ff'; c.fillText(this.nick, 128, 30);
    this.label.material.map.needsUpdate = true;
  }
  apply(pr) {
    dress(this.model,validLook(pr.look));
    const punch=Number.isFinite(pr.punch)?clamp(pr.punch,-1,1):0;
    this.strike=Math.abs(punch);this.strikeSide=Math.sign(punch);
    const nick = MP_SAFE(pr.n) || 'Hráč'; if (nick !== this.nick) { this.nick = nick; this.drawLabel(); }
    this.target.set(+pr.p[0] || 0, +pr.p[1] || 0, +pr.p[2] || 0); this.tyaw = +pr.y || 0; this.speed = +pr.s || 0; this.weapon = pr.w; this.hp = +pr.hp || 0; this.k = +pr.k || 0;
    if (this.first) { this.pos.copy(this.target); this.yaw = this.tyaw; this.first = false; }
    const dead = !!pr.dd; if (dead !== this.dead) { this.dead = dead; this.drawLabel(); }
    // zabil ma? / zabil som ho?
    const d = +pr.d || 0;
    if (d > this.deaths) { if (pr.kb === MP.me && MP.me) { MP.kills++; game.hud.message(`Zabil si hráča <b>${escHtml(this.nick)}</b>`, 2.5); game.audio.ui(880, 0.1, 'triangle', 0.1); } this.deaths = d; }
    // vozidlo
    const v = pr.v && typeof pr.v === 'object' ? pr.v : null; this.veh = v;
    // zásahy, ktoré tento hráč spôsobil mne
    if (Array.isArray(pr.hit) && MP.me) for (const h of pr.hit) {
      if (!h || h.to !== MP.me) continue; const key = this.peer + ':' + (h.i | 0); if (MP.processed.has(key)) continue; MP.processed.add(key);
      const pl = game.player, dmg = clamp(+h.d || 0, 0, 120);
      if (pl.dead || dmg <= 0) continue;
      if (h.veh && pl.inVehicle) pl.inVehicle.damage(dmg, null, 'pvp'); else { pl.damage(dmg, null); }
      if (pl.dead && !MP.deadPrev) { MP.kb = this.peer; game.hud.message(`Zabil ťa <b>${escHtml(this.nick)}</b>`, 3); }
    }
    // výstrel – stopa strely, záblesk, zvuk
    if (pr.sh && typeof pr.sh === 'object' && (pr.sh.q | 0) !== this.lastShot && Array.isArray(pr.sh.f) && Array.isArray(pr.sh.t)) {
      const first = this.lastShot < 0; this.lastShot = pr.sh.q | 0;
      if (!first) {
        const W = game.world, f = new THREE.Vector3(W.localX(+pr.sh.f[0]), +pr.sh.f[1], W.localZ(+pr.sh.f[2])), t = new THREE.Vector3(W.localX(+pr.sh.t[0]), +pr.sh.t[1], W.localZ(+pr.sh.t[2]));
        const dir = t.clone().sub(f).normalize();
        game.effects.flash(f, dir, 0.5); game.audio.shot(f, pr.sh.w === 'rifle' ? 'rifle' : 'pistol');
        if (pr.sh.w !== 'fist') game.projectiles.spawn('bullet', f.clone().addScaledVector(dir, 0.6), dir.multiplyScalar(850), { damage: 0, team: 'pvp', owner: null, tracer: true, thick: 0.04 });
      }
    }
  }
  update(dt) {
    const W = game.world, m = this.model;
    this.pos.lerp(this.target, 1 - Math.exp(-12 * dt));
    this.yaw = smoothAngle(this.yaw, this.tyaw, 12, dt);
    const lx = W.localX(this.pos.x), lz = W.localZ(this.pos.z);
    const inVeh = !!this.veh;
    m.root.visible = !inVeh;
    if (!inVeh) {
      m.root.position.set(lx, this.pos.y - 0.95, lz); m.root.rotation.set(this.dead ? -Math.PI / 2 : 0, this.yaw, 0);
      if (this.dead) m.root.position.y = this.pos.y - 0.75;
      this.phase += dt * this.speed * 2.1; const amp = clamp(this.speed / 4, 0, 1), s = Math.sin(this.phase);
      stridePose(m.skin,this.phase,this.dead?0:this.speed);
      if(!this.dead&&this.weapon==='fist'&&this.strike>0){
        strikePose(m.skin,this.strikeSide,1-this.strike);
        this.strike=Math.max(0,this.strike-dt/.42);
      }
      m.legL.rotation.x = s * 0.6 * amp; m.legR.rotation.x = -s * 0.6 * amp;
      const armed = this.weapon === 'pistol' || this.weapon === 'rifle';
      if (armed) { m.armR.rotation.set(-1.35, 0, 0.1); m.armL.rotation.set(-1.25, 0, -0.45); } else { m.armL.rotation.set(-s * 0.5 * amp, 0, 0); m.armR.rotation.set(s * 0.5 * amp, 0, 0); }
    }
    // vozidlo – len vizuálna kópia
    if (inVeh && this.veh.t === 'car') {
      if (!this.vehicle || this.vehicleKey !== this.veh.r + this.veh.c + ':' + this.veh.m) { this.disposeVehicle(); this.vehicle = mpProxyCar(this.veh.r === 'sedan' ? 'sedan' : 'jeep', this.veh.c | 0, this.veh.m); this.vehicleKey = this.veh.r + this.veh.c + ':' + this.veh.m; }
      const q = this.veh.q; this.vehicle.position.set(lx, this.pos.y, lz); if (Array.isArray(q)) this.vehicle.quaternion.set(+q[0] || 0, +q[1] || 0, +q[2] || 0, +q[3] || 1).normalize();
      this.vehicle.visible = true;
    } else if (inVeh && ['heli','attack','jet'].includes(this.veh.t)) {
      if (this.vehicleKey !== this.veh.t) {
        this.disposeVehicle();
        this.air = new RemoteAircraft(this.veh.t);
        this.vehicle = this.air.root;
        this.vehicleKey = this.veh.t;
      }
      this.air.update(this.veh,dt,lx,this.pos.y,lz);
    } else if (this.air) this.disposeVehicle();
    else if (this.vehicle) this.vehicle.visible = false;
    this.label.position.set(lx, this.pos.y + (this.air ? 5 : inVeh ? 2.6 : 1.05), lz);
    const dc = game.camera.position.distanceTo(this.label.position); this.label.visible = dc < 220; const k = clamp(dc / 18, 0.6, 3.2); this.label.scale.set(2.2 * k, 0.55 * k, 1);
  }
  disposeVehicle() {
    if (this.air) { this.air.dispose(); this.air = null; }
    if (this.vehicle) game.scene.remove(this.vehicle);
    this.vehicle = null; this.vehicleKey = null;
  }
  dispose() { this.model.skin?.skeleton.dispose(); game.scene.remove(this.model.root); game.scene.remove(this.label); this.disposeVehicle(); }
  // zásah lúčom (kapsula postavy / guľa auta) – vráti vzdialenosť a či do hlavy
  rayHit(o, d, maxD) {
    if (this.dead) return null;
    const W = game.world, c = new THREE.Vector3(W.localX(this.pos.x), this.pos.y, W.localZ(this.pos.z));
    if (this.veh) { const oc = c.clone().sub(o), t = oc.dot(d); if (t < 0 || t > maxD) return null; const dist = oc.addScaledVector(d, -t).length(); return dist < 2.2 ? { t, head: false, veh: true } : null; }
    const a = new THREE.Vector3(c.x, c.y - 0.75, c.z), b = new THREE.Vector3(c.x, c.y + 0.65, c.z);
    // najbližšie body dvoch úsečiek
    const u = d, v = b.clone().sub(a), w0 = o.clone().sub(a), A = 1, B = u.dot(v), C = v.dot(v), D = u.dot(w0), E = v.dot(w0), den = A * C - B * B;
    let sc = den > 1e-6 ? (B * E - C * D) / den : 0, tc = den > 1e-6 ? (A * E - B * D) / den : 0;
    sc = clamp(sc, 0, maxD); tc = clamp(tc, 0, 1);
    const pc = o.clone().addScaledVector(u, sc), qc = a.clone().addScaledVector(v, tc);
    if (pc.distanceTo(qc) > 0.34) return null;
    return { t: sc, head: tc > 0.86, veh: false };
  }
}
function escHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
const MP_CARS = new Map();
function mpProxyCar(variant, paint, model = -1) {
  // vizuálny model auta (bez fyziky) – postavený raz, potom klonovaný
  const key = variant + paint + ':' + model;
  if (!MP_CARS.has(key)) {
    const car = new Car(0, -20000, 0, false, variant, paint, model);
    game.physics.removeBody(car.body); if (car.vehicle) car.vehicle.removeFromWorld(game.physics);
    car.root.parent && car.root.parent.remove(car.root);
    if (!car.spec) car.wheelMeshes.forEach((w, i) => w.position.set(i % 2 ? 0.86 : -0.86, variant === 'sedan' ? -0.45 : -0.6, i < 2 ? -1.32 : 1.32));
    MP_CARS.set(key, car.root);
  }
  const g = MP_CARS.get(key).clone(); game.scene.add(g); return g;
}
// ---------------------------------------------------------------- moje výstrely: zásah iných hráčov
{
  const _fire = Player.prototype.fire;
  const contact=Player.prototype.meleeContact;
  Player.prototype.meleeContact=function(w){
    contact.call(this,w);reportHit(w);
  };
  Player.prototype.fire = function () {
    if(game.wheel.open)return;
    const w=this.weapon;
    _fire.call(this);
    if(!w.item&&!w.melee)reportHit(w);
  };
  function reportHit(w){
    if (!MP.room) return;
    const g = game, cam = g.camera, o = cam.position.clone(), d = cam.getWorldDirection(new THREE.Vector3());
    const range = w.melee ? 1.8 : 400;
    let best = null;
    for (const [, r] of MP.peers) { const h = r.rayHit(o, d, range); if (h && (!best || h.t < best.h.t)) best = { r, h }; }
    let end = o.clone().addScaledVector(d, best ? best.h.t : range);
    if (best) {
      const block = physRay(o, end, MASK_WORLD, g.player.inVehicle ? g.player.inVehicle.body : null);
      if (block && block.dist < best.h.t - 0.3) { best = null; end = block.point.clone(); }
    }
    if (!w.melee) MP.shot = { q: ++MP.seq, w: w.key, f: [g.world.absX(o.x), Math.round(o.y * 100) / 100, g.world.absZ(o.z)].map((x) => Math.round(x * 100) / 100), t: [g.world.absX(end.x), Math.round(end.y * 100) / 100, g.world.absZ(end.z)].map((x) => Math.round(x * 100) / 100) };
    if (best) {
      const dmg = Math.round(w.damage * (best.h.head ? 2.5 : 1));
      MP.hits.push({ i: ++MP.hitId, to: best.r.peer, d: dmg, veh: best.h.veh ? 1 : 0 }); if (MP.hits.length > 12) MP.hits.shift();
      g.hud.hitMarker(); if (best.h.head) g.audio.ui(1500, 0.05, 'square', 0.06);
    }
  };
}
// ---------------------------------------------------------------- každý snímok
Game.prototype.mpTick = function (dt) {
  const p = this.player;
  if (p.dead && !MP.deadPrev) { MP.deaths++; if (!MP.kb) MP.kb = null; }
  if (!p.dead && MP.deadPrev) MP.kb = null;
  MP.deadPrev = p.dead;
  for (const [, r] of MP.peers) r.update(dt);
  this.mpSend(dt);
  // zoznam hráčov
  this.mpListT = (this.mpListT || 0) - dt;
  if (this.mpListT <= 0 && this.mpList) {
    this.mpListT = 0.5;
    const el = this.mpList; el.textContent = '';
    el.hidden = !MP.room; if (el.hidden) return;
    const head = document.createElement('div'); head.className = 'h'; head.textContent = MP.room ? `ONLINE · ${MP.peers.size + 1}` : 'OFFLINE · hráš sám'; el.appendChild(head);
    const row = (name, k, me) => { const d = document.createElement('div'); d.className = me ? 'me' : ''; d.textContent = `${name}  ${k}☠`; el.appendChild(d); };
    if (MP.nick) row(MP.nick, MP.kills, true);
    for (const [, r] of MP.peers) row(r.nick, r.k || 0, false);
  }
};
// hráči na minimape a veľkej mape
{
  const _mm = Minimap.prototype.draw;
  Minimap.prototype.draw = function () {
    _mm.call(this);
    if (!MP.peers.size) return;
    const g = this.ctx, R = 100, z = this.zoom, fp = game.focusPos, ax = game.world.absX(fp.x), az = game.world.absZ(fp.z);
    const cf = game.camera.getWorldDirection(_v1), yaw = Math.atan2(-cf.x, -cf.z), c = Math.cos(yaw), s = Math.sin(yaw);
    g.save(); g.beginPath(); g.arc(R, R, R, 0, Math.PI * 2); g.clip();
    for (const [, r] of MP.peers) {
      const dx = r.pos.x - ax, dz = r.pos.z - az; let x = (dx * c - dz * s) * z, y = (dx * s + dz * c) * z; const d = Math.hypot(x, y);
      if (d > R - 7) { x *= (R - 7) / d; y *= (R - 7) / d; }
      g.fillStyle = r.dead ? '#888' : '#36d1ff'; g.strokeStyle = '#000'; g.lineWidth = 1.5; g.beginPath(); g.arc(R + x, R + y, 4.5, 0, Math.PI * 2); g.fill(); g.stroke();
      g.font = 'bold 10px Segoe UI, sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(r.nick, R + x, R + y - 7); g.fillStyle = '#bff2ff'; g.fillText(r.nick, R + x, R + y - 7);
    }
    g.restore();
  };
  const _bm = BigMap.prototype.draw;
  BigMap.prototype.draw = function () {
    _bm.call(this);
    if (!MP.peers.size) return;
    const g = this.g;
    for (const [, r] of MP.peers) {
      const [px, py] = this.toScreen(r.pos.x, r.pos.z);
      g.fillStyle = r.dead ? '#888' : '#36d1ff'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc(px, py, 7, 0, Math.PI * 2); g.fill(); g.stroke();
      g.font = 'bold 14px Segoe UI, sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(r.nick, px, py - 12); g.fillStyle = '#dff7ff'; g.fillText(r.nick, px, py - 12);
    }
  };
}

// Vzdialený pilot má rovnaký model bez druhého fyzikálneho telesa.
// Jeho náklad je len vizuálna kópia a neprenáša sily medzi klientmi.
class RemoteAircraft {
  constructor(type) {
    this.root = new THREE.Group();
    this.rotors = [];
    this.rotation = new THREE.Quaternion();
    this.end = new THREE.Vector3();
    if (type==='jet') {
      this.gear = game.vehicles.find(v=>v.type==='jet').gear;
      Jet.prototype.buildModel.call(this,false);
    } else {
      this.addRotor = Helicopter.prototype.addRotor;
      if (type==='heli') {
        Helicopter.prototype.buildTransport.call(this);
        Helicopter.prototype.buildMagnet.call(this);
      } else Helicopter.prototype.buildAttack.call(this);
    }
    game.scene.add(this.root);
  }
  update(v,dt,x,y,z) {
    this.root.position.set(x,y,z);
    this.rotation.fromArray(v.q).normalize();
    this.root.quaternion.slerp(this.rotation,1-Math.exp(-16*dt));
    if (this.gearMeshes) {
      for (const m of this.gearMeshes) { m.visible=v.gear>.02; m.rotation.x=(1-v.gear)*1.5; }
      for (const f of this.flames) f.visible=v.power>.9;
      return;
    }
    for (const r of this.rotors) {
      r.spin.rotation.y += v.power * dt * 26 * r.dir;
      r.disc.material.opacity = clamp((v.power-.35)*.4,0,.22);
    }
    if (this.tailRotor) this.tailRotor.rotation.x+=v.power*dt*104;
    if (!this.hookMesh) return;
    const show = Array.isArray(v.hook);
    if (!v.load || !show) this.drop();
    if (show) {
      const t = this.hookMesh.visible ? 1-Math.exp(-14*dt) : 1;
      this.end.lerp(_v1.fromArray(v.hook),t);
      const H = this.hookMesh.position.copy(this.root.position).add(this.end);
      const A = _v1.copy(this.winchAttach).applyQuaternion(this.root.quaternion).add(this.root.position);
      const d = _v2.subVectors(A,H);
      this.cableLine.position.lerpVectors(A,H,.5);
      this.cableLine.scale.y = d.length();
      this.cableLine.quaternion.setFromUnitVectors(UP,d.normalize());
      this.indicator.material = v.load ? MAT.lightGreen : MAT.lightBlue;
      if (v.load) {
        const key=v.load.r+v.load.c+':'+v.load.m;
        if (key!==this.carKey) {
          this.drop();
          this.car=mpProxyCar(v.load.r,v.load.c,v.load.m);
          this.carKey=key;
        }
        this.car.quaternion.fromArray(v.load.q).normalize();
        this.car.position.set(0,v.load.r==='sedan'?-.9:-1.6,0).applyQuaternion(this.car.quaternion).add(H);
        this.hookMesh.quaternion.copy(this.car.quaternion);
      } else this.hookMesh.quaternion.copy(this.cableLine.quaternion);
    }
    this.hookMesh.visible = this.cableLine.visible = show;
  }
  drop() {
    if (this.car) game.scene.remove(this.car);
    this.car=null; this.carKey=null;
  }
  dispose() {
    this.drop();
    for (const o of [this.hookMesh,this.cableLine,this.root]) if (o) {
      game.scene.remove(o);
      disposeObject(o);
    }
  }
}
