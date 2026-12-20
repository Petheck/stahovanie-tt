// Samostatný server je voliteľný. Statická stránka neotvára žiadny socket.
const CITY_HOST = window.cityAccount;
function cityConnect(g,status){
  let delay=1500, retry, active, stopped=false;
  function connect(){
    const socket=active=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/room?n='+encodeURIComponent(MP.nick));
    // Server drží posledný stav. Po zmene ho ešte raz zopakuj pre
    // prípad, že prvá správa prišla v 45 ms ochrannom intervale.
    let last='', repeated=false, sent=0;
    const ids=new Set();
    const transport={async presence(s){
      if(socket.readyState!==1||socket.bufferedAmount>=16384)return;
      const data=JSON.stringify({n:s.n,look:s.look,w:s.w,punch:s.punch,p:s.p,y:s.y,s:s.s,dd:s.dd,hp:s.hp,v:s.v,o:s.o,pi:s.pi,light:s.light,tilt:s.tilt,drift:s.drift,anim:s.anim});
      const now=performance.now();
      if(last===data&&repeated&&now-sent<1000)return;
      socket.send(data);
      repeated=last===data;
      last=data;sent=now;
    },sport(sport){if(socket.readyState===1)socket.send(JSON.stringify({sport}));},seat(seat){
      if(socket.readyState!==WebSocket.OPEN)return false;
      socket.send(JSON.stringify({seat}));
      return true;
    },ord(ord){
      if(socket.readyState===1)socket.send(JSON.stringify({ord}));
    },shot(shot){
      if(socket.readyState===WebSocket.OPEN)socket.send(JSON.stringify({shot}));
    },strike(h){
      if(socket.readyState===WebSocket.OPEN)socket.send(JSON.stringify({strike:h}));
    },chat(t){
      if(socket.readyState!==WebSocket.OPEN || socket.bufferedAmount>=16384)return false;
      socket.send(JSON.stringify({chat:t}));
      return true;
    },vc(o){
      // hlasový chat: pozvánky a signalizácia WebRTC (098zz_voice.js)
      if(socket.readyState===WebSocket.OPEN)socket.send(JSON.stringify({vc:o}));
    }};
    socket.onmessage=({data})=>{
      if(stopped)return;
      const msg=JSON.parse(data);
      if(msg.sport)return g.rides?.receive(msg.sport);
      if(msg.vc){if(typeof voiceMessage==='function')voiceMessage(msg.vc);return;}
      if(g.started&&msg.seat)return seatMessage(g,msg.seat);
      if(g.started&&mpCombatMessage(g,msg))return;
      if(msg.chat){
        const mine=msg.chat.id===MP.me;
        if(mine && CHAT.pending===msg.chat.t){
          clearTimeout(CHAT.timer);
          CHAT.pending=null;
          CHAT.readyAt=performance.now()+700;
        }
        if(g.started)chatAdd(msg.chat.n,msg.chat.t,mine);
        return;
      }
      // Počas pauzy sa neposielajú polohy, ale spojenie stále žije.
      if(msg.ping && socket.readyState===WebSocket.OPEN)socket.send('pong');
      if(msg.id){MP.me=msg.id;if(msg.n)MP.nick=MP_SAFE(msg.n);MP.room=transport;delay=1500;status('online');return;}
      if(!g.started||!Array.isArray(msg.players))return;
      const peers=[],left=[];
      ids.clear();
      for(const player of msg.players){
        if(player.peer===MP.me)continue;
        peers.push(player);ids.add(player.peer);
      }
      for(const peer of MP.peers.keys())if(!ids.has(peer))left.push({peer});
      g.mpPeers({peers,left});
    };
    socket.onclose=()=>{
      if(stopped)return;
      chatUnconfirmed();g.rides?.reset();remoteRounds.clear();
      if(typeof voiceReset==='function')voiceReset();
      MP.room=null; MP.me=null;
      g.boarding=null;
      if(g.player.inVehicle?.seated)g.exitVehicle(false);
      g.mpPeers({peers:[],left:[...MP.peers.keys()].map(peer=>({peer}))});
      status('offline');
      retry=setTimeout(connect,delay); delay=Math.min(delay*2,30000);
    };
  }
  connect();
  return () => {
    if(stopped)return;
    stopped=true;
    clearTimeout(retry);
    MP.room=null; MP.me=null;
    active.close(1000,'leave');
  };
}
// =====================================================================
//  MULTIPLAYER – všetci, kto majú hru práve otvorenú (capability `room`, len presence):
//  prezývka bez ukladania, hráči na mape, avatary s menom, PvP streľba, zabitia
// =====================================================================
const MP = { room: null, status: 'offline', nick: '', me: null, peers: new Map(), seq: 0, hits: [], hitId: 0, processed: new Set(), kills: 0, deaths: 0, sendT: 0, shot: null, kb: null, seed: Math.floor(Math.random() * 1e9), deadPrev: false };
const mpText = (s) => String(s || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '');
const MP_SAFE = (s) => mpText(s).slice(0, 16);
function mpSeeded(seed, fn) { const r = Math.random, m = mulberry32(seed); Math.random = m; try { return fn(); } finally { Math.random = r; } }
Game.prototype.initMultiplayer = function () {
  MP.nick=MP_SAFE(document.getElementById('nick').value).trim()||'Hráč'+randInt(1000,9999);
  // zoznam hráčov online
  const list = document.createElement('div'); list.id = 'mplist'; list.className = 'shadowtxt'; document.getElementById('hud').appendChild(list); this.mpList = list;
  this.mpProxies = new Map();
  const setStat = (t) => { MP.status = t; const el = document.getElementById('mpstat'); if (el) el.textContent = t === 'online' ? 'Multiplayer: pripojený – hráči v meste sa uvidia na mape' : t === 'offline' ? 'Režim pre jedného hráča' : 'Multiplayer: pripájam…'; };
  setStat('connecting');
  const disconnect=CITY_HOST ? cityConnect(this,setStat) : () => MP.room?.leave?.();
  let left=false;
  const leave=()=>{
    if(left)return;
    left=true;
    disconnect();
  };
  document.getElementById('btnLeave').onclick=()=>{
    try { leave(); } finally { location.reload(); }
  };
  window.addEventListener('pagehide',leave);
  // Po návrate z cache prehliadača neobnovuj odpojenú hernú reláciu.
  window.addEventListener('pageshow',e=>{if(e.persisted && left)location.reload();});
  if(CITY_HOST)return;
  (async () => {
    try {
      if (!window.claude || !window.claude.use) { setStat('offline'); return; }
      const room = await window.claude.use('room');
      if (!room) { setStat('offline'); return; }
      if(left){room.leave?.();return;}
      MP.room = room; setStat('online');
      room.onPeers((ch) => this.mpPeers(ch), () => setStat('offline'));
      room.onConnection((c) => { if (MP.room) setStat(c ? 'online' : 'connecting'); }, () => setStat('offline'));
    } catch (e) { setStat('offline'); }
  })();
};
// ---------------------------------------------------------------- odosielanie stavu (presence ~15×/s)
Game.prototype.mpSend = function (dt) {
  if (!MP.room || !this.started || this.player.inVehicle?.passenger) return;
  MP.sendT -= dt; if (MP.sendT > 0) return; MP.sendT = 0.066;
  const p = this.player, v = p.inVehicle, src = v ? v.renderPos : p.renderPos, R = (x) => Math.round(x * 100) / 100;
  const st = { n: MP.nick, look:selectedLook, punch:['fist','knife'].includes(p.weapon.key)?this.vm2.side*this.vm2.swing:0, o: MP.seed, p: [R(this.world.absX(src.x)), R(src.y), R(this.world.absZ(src.z))], y: R(v ? Math.atan2(-v.forward(_v1).x, -v.forward(_v1).z) : this.cameraRig.yaw), pi: R(this.cameraRig.pitch),
    s: R(v ? v.speed : Math.hypot(p.body.velocity.x, p.body.velocity.z)), w: p.weapon.key, hp: Math.round(p.health), dd: p.dead ? 1 : 0, k: MP.kills, d: MP.deaths, kb: MP.kb, hit: MP.hits.slice(-10), sh: MP.shot };
  if(gRideActive(this)){st.y=R(this.rides.yaw);st.tilt=R(this.rides.angle);st.w='fist';st.punch=0;}
  else if(!v && !p.dead)st.anim=bodyPacket(p,this.itemAnim);
  if(st.w==='torch')st.light=this.flashOn;
  if(v?.type==='car')st.drift=this.rides?.points||0;
  if (v) { const q = v.renderQuat; st.v = { t: v.type, r: v.variant || '', m:v.spec?.id, c: v.paintIdx || 0, q: [R(q.x), R(q.y), R(q.z), R(q.w)] }; } else st.v = null;
  if(v?.seated){st.v.key=carKey(v);st.v.health=v.health;}
  if(v?.type==='tank')st.v.aim=[R(v.turretYaw),R(v.gunPitch)];
  if(v){st.v.condition=R(v.health/v.maxHealth);st.v.ride=v.mpRide;st.v.vel=[R(v.body.velocity.x),R(v.body.velocity.y),R(v.body.velocity.z)];}
  if (v && (v.type==='jet' || v.type==='heli' || v.type==='attack')) {
    if(v.type==='jet'&&v.seated){
      st.v.weapon=v.weaponIndex;st.v.reload=R(v.missileCooldown);st.v.locked=v.locked;
      if(v.occupants===2){
        const w=v.body.angularVelocity;
        st.v.spin=[R(w.x),R(w.y),R(w.z)];
        st.v.flaps=R(v.flaps);st.v.flares=v.flares;
      }
    }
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
// Jedno auto má rovnaký kľúč aj pri inom poradí streamovania parkovacích miest.
const occupiedCars=new Set();
function bayKey(x,z){return Math.round(x*100)+':'+Math.round(z*100);}
function carKey(v){return v.sharedKey||bayKey(v.spawn.ax,v.spawn.az);}
function remoteCar(g,near){
  if(!MP.room?.seat)return null;
  const p=g.player.body.position,W=g.world;
  // Pri dverách obsadeného auta uprednostni spolujazdu pred susedným státím.
  let dist=near?Math.max(2.4,p.distanceTo(near.body.position)):7.5,best=null;
  for(const r of MP.peers.values()){
    if(r.passenger||r.dead||!r.veh?.key||!['car','jet'].includes(r.veh.t))continue;
    const d=Math.hypot(W.absX(p.x)-r.target.x,p.y-r.target.y,W.absZ(p.z)-r.target.z);
    if(d<dist&&d<(r.veh.t==='jet'?7.5:4.2)){dist=d;best=r;}
  }
  return best;
}
function requestSeat(g,local,remote){
  if(g.boarding)return;
  const key=remote?remote.veh.key:carKey(local);
  const req={key,action:'join'};
  if(!remote){
    const b=local.body,q=b.quaternion;
    req.pose={p:[g.world.absX(b.position.x),b.position.y,g.world.absZ(b.position.z)],
      v:{t:local.type,gear:local.gearPos,power:local.throttle,r:local.variant,c:local.paintIdx,m:local.spec?.id,q:[q.x,q.y,q.z,q.w],ride:(MP.ride|0)+1}};
  }
  g.mpSend(1);
  if(MP.room.seat(req))g.boarding={key,local,type:local?.type||remote.veh.t};
}
function placeCar(g,v,pose,dt){
  const [x,y,z]=pose.p, W=g.world,b=v.body;
  const t=dt?1-Math.exp(-18*dt):1;
  b.position.x+=(W.localX(x)-b.position.x)*t;
  b.position.y+=(y-b.position.y)*t;
  b.position.z+=(W.localZ(z)-b.position.z)*t;
  v.renderQuat.slerp(_q1.fromArray(pose.v.q).normalize(),t);
  b.quaternion.copy(v.renderQuat);
  b.velocity.set(...(pose.v.velocity||[0,0,0]));
  if(Number.isFinite(pose.v.health))v.health=pose.v.health;
  b.aabbNeedsUpdate=true;
  v.syncPrev();v.interpolate(1);
  if(v.type==='jet'){
    v.throttle=pose.v.power??0;
    v.gearPos=pose.v.gear??1;v.gearDown=v.gearPos>.5;
    v.airborne=b.position.y>3;
    v.lastVel.copy(b.velocity);
    if(pose.v.spin)b.angularVelocity.set(...pose.v.spin);
    v.flaps=v.flapsTarget=pose.v.flaps??v.flaps;
    v.flares=pose.v.flares??v.flares;
    v.missileCooldown=pose.v.reload||0;
    v.locked=!!pose.v.locked&&v.guided;
    for(const mesh of v.gearMeshes)mesh.visible=v.gearPos>.02;
    for(const f of v.flames)f.visible=v.throttle>.9;
  }else v.updateWheels();
}
function sharedCar(g,key,pose){
  const [x,z]=key.split(':').map(n=>Number(n)/100);
  const jet=pose.v.t==='jet';
  const v=jet?new Jet(x,z,0):new Car(x,z,0,false,pose.v.r,pose.v.c,pose.v.m);
  v.sharedKey=key;
  if(!jet){v.stolen=true;v.parked=true;}
  placeCar(g,v,pose);
  return v;
}
function addSharedVehicle(g,v){
  g.vehicles.push(v);
  if(v.type==='car')g.parkedMgr.list.push(v);
}
// Smer streľby je os stíhačky. Stav spúšte obnovujeme iba počas držania.
function gunnerInput(g,v){
  const inp=g.input;
  if(inp.scrollSteps)v.selectWeapon(inp.scrollSteps);
  const fire=inp.down('Space')||inp.hit('Space'), now=performance.now();
  if(fire!==v.sentFire||v.sentWeapon!==v.weaponIndex||(fire&&now>=v.nextGun)){
    MP.room?.seat?.({action:'gun',key:carKey(v),weapon:v.weaponIndex,fire});
    v.sentFire=fire;v.sentWeapon=v.weaponIndex;v.nextGun=now+100;
  }
}
function releaseSeat(g,v){
  if(!v.seated)return;
  MP.room?.seat?.({action:'leave',destroyed:v.destroyed});
  v.seated=false;
  if(v.passenger)v.remove();
  v.occupants=0;v.gunUntil=v.gunTapUntil=0;
}
function seatMessage(g,seat){
  const p=g.player,req=g.boarding;
  if(seat.gun){
    const jet=p.inVehicle;
    if(jet?.type!=='jet'||jet.passenger||jet.occupants!==2||carKey(jet)!==seat.key)return;
    if(jet.weaponIndex!==seat.weapon)jet.selectWeapon(seat.weapon-jet.weaponIndex);
    // Zachovaj krátke stlačenie aj pri prijatí oboch správ v jedinej snímke.
    if(seat.fire&&!(jet.gunUntil>performance.now()))jet.gunTapUntil=performance.now()+350;
    jet.gunUntil=seat.fire?performance.now()+350:0;
    return;
  }
  if(!seat.park&&!seat.wreck)g.boarding=null;
  if(seat.reason){
    g.hud.message(seat.reason==='full'?(req?.type==='jet'?'Stíhačka je plná (2/2)':'Auto je plné (5/5)'):'Nastúpenie nie je možné. Príď bližšie.',2);
    return;
  }
  if(seat.park){
    if(!g.vehicles.some(v=>v.type===seat.pose.v.t&&carKey(v)===seat.key)){
      const car=sharedCar(g,seat.key,seat.pose);
      if(car.type==='car')car.ctrl.handbrake=true;
      addSharedVehicle(g,car);
    }
    return;
  }
  let v=p.inVehicle;
  if(seat.wreck){
    if(v?.passenger&&carKey(v)===seat.key){
      const pos=v.renderPos.clone();
      g.exitVehicle(true);p.die(null);
      g.effects.explosion(pos,1,true);g.audio.explosion(pos,1);
    }
    return;
  }
  if(!v){
    if(!req)return;
    if(p.dead||req.key!==seat.key||g.overlay){
      MP.room.seat({action:'leave'});return;
    }
    if(seat.index===0&&req.local&&g.vehicles.includes(req.local))v=req.local;
    else{
      if(req.local&&g.vehicles.includes(req.local))req.local.remove();
      v=sharedCar(g,seat.key,seat.pose);
      if(seat.index===0)addSharedVehicle(g,v);
      else if(v.type==='jet')g.physics.removeBody(v.body);
      else v.vehicle.removeFromWorld(g.physics);
    }
    v.seated=true;
    v.passenger=seat.index!==0;
    g.enterVehicle(v);
    if(v.passenger){
      v.driver=null;
      const driver=MP.peers.get(seat.driver);
      if(driver?.vehicle)driver.vehicle.visible=false;
    }
  }
  if(!v.seated||carKey(v)!==seat.key)return;
  if(seat.index===0&&v.passenger){
    placeCar(g,v,seat.pose);
    if(v.type==='jet'){
      v.body.updateInertiaWorld(true);
      g.physics.addBody(v.body);
    }
    else v.vehicle.addToWorld(g.physics);
    addSharedVehicle(g,v);
    v.passenger=false;v.driver=p;v.body.wakeUp();
  }
  v.driverPeer=seat.driver;
  v.occupants=seat.count;
  MP.sendT=0;
  if(v.type==='jet'){
    v.ctrl.fire=v.ctrl.fire2=false;v.gunUntil=v.gunTapUntil=0;
    v.weaponIndex=seat.pose.v.weapon??v.weaponIndex;
    v.resetLock();
    const role=seat.index?'Strelec · Koliesko a medzerník':seat.count===2?'Pilot · Strieľa druhý hráč':'Pilot · Let aj streľba';
    g.hud.message(role+' · '+seat.count+'/2',3);
  }else g.hud.message((seat.index?'Spolujazdec':'Vodič')+' · '+seat.count+'/5',2);
}
function followDriver(g,v,dt){
  const driver=MP.peers.get(v.driverPeer);
  if(driver?.veh?.key===carKey(v)){
    placeCar(g,v,{p:driver.target.toArray(),v:driver.veh},dt);
    g.player.body.position.copy(v.body.position);
  }
}
Game.prototype.mpPeers = function (ch) {
  occupiedCars.clear();
  for (const pe of ch.peers) if (pe.isMe && pe.sameTab) MP.me = pe.peer;
  for (const pe of ch.left) { const r = MP.peers.get(pe.peer); if (r) { if (MP.listed) chatAdd(null, r.nick + ' odišiel z mesta'); r.dispose(); MP.peers.delete(pe.peer); } }
  for (const pe of ch.peers) {
    if (pe.isMe || pe.kind !== 'viewer') continue;
    const pr = pe.presence || {}; if (!pr.p || !Array.isArray(pr.p)) continue;
    let r = MP.peers.get(pe.peer); if (!r) { r = new RemotePlayer(pe.peer, pr); MP.peers.set(pe.peer, r); if (MP.listed) chatAdd(null, r.nick + ' prišiel do mesta'); }
    if(pr.v?.key){
      occupiedCars.add(pr.v.key);
      if(!pr.passenger&&(pr.v.key!==r.veh?.key||r.passenger)){
        const copy=this.vehicles.find(v=>v.type===pr.v.t&&!v.driver&&!v.carriedBy&&carKey(v)===pr.v.key);
        if(copy)copy.remove();
      }
    }
    r.passenger=pr.passenger;
    r.apply(pr);
  }
  if (ch.peers.length || ch.left.length) MP.listed = true;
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
  get destroyed(){return this.dead||!this.veh||this.passenger||MP.peers.get(this.peer)!==this;}
  getAimPos(out){return out.set(game.world.localX(this.pos.x),this.pos.y,game.world.localZ(this.pos.z));}
  drawLabel() {
    const c = this.labelCv.getContext('2d'); c.clearRect(0, 0, 256, 64);
    c.font = 'bold 30px Segoe UI, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(this.nick, 128, 30); c.fillStyle = this.dead ? '#ff6a5a' : '#7fe3ff'; c.fillText(this.nick, 128, 30);
    this.label.material.map.needsUpdate = true;
  }
  apply(pr) {
    dress(this.model,validLook(pr.look));
    const punch=Number.isFinite(pr.punch)?clamp(pr.punch,-1,1):0;
    // Rovnaká opakovaná sieťová snímka nesmie spustiť úder druhýkrát.
    if(punch!==this.lastPunch){this.strike=Math.abs(punch);this.strikeSide=Math.sign(punch);this.lastPunch=punch;}
    receiveMotion(this,pr);
    this.cycle=pr.cycle;this.tilt=pr.tilt||0;this.aimPitch=pr.pi||0;this.light=pr.light;this.drift=pr.drift||0;
    const nick = MP_SAFE(pr.n) || 'Hráč'; if (nick !== this.nick) { this.nick = nick; this.drawLabel(); }
    this.target.set(+pr.p[0] || 0, +pr.p[1] || 0, +pr.p[2] || 0); this.tyaw = +pr.y || 0; this.speed = +pr.s || 0; this.weapon = pr.w; this.hp = +pr.hp || 0; this.k = +pr.k || 0;
    if (this.first || this.target.distanceToSquared(this.pos)>60*60) { this.pos.copy(this.target); this.yaw = this.tyaw; this.first = false; }
    const dead = !!pr.dd; if (dead !== this.dead) { this.dead = dead; this.drawLabel(); }
    // zabil ma? / zabil som ho?
    const d = +pr.d || 0;
    if (d > this.deaths) { if (this.seenDeaths && pr.kb === MP.me && MP.me) { MP.kills++; game.hud.message(`Zabil si hráča <b>${escHtml(this.nick)}</b>`, 2.5); game.audio.ui(880, 0.1, 'triangle', 0.1); } this.deaths = d; }
    this.seenDeaths=true;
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
        game.effects.flash(mpShotFx(game, f, dir, pr.sh.w, this) || f, dir, 0.5); game.audio.shot(f, pr.sh.w === 'rifle' ? 'rifle' : 'pistol');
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
    if(this.passenger||this.veh?.key&&game.player.inVehicle?.seated&&this.veh.key===carKey(game.player.inVehicle)){
      m.root.visible=false;this.label.visible=false;
      vehiclePose(this,dt);
      if(this.vehicle)this.vehicle.visible=false;
      return;
    }
    m.root.visible = !inVeh;
    if (!inVeh) {
      m.root.position.set(lx,this.pos.y-.9,lz);
      m.root.rotation.set(0,this.yaw,0,'YXZ');
      remotePose(this,dt);
    }
    vehiclePose(this,dt);
    // vozidlo – len vizuálna kópia
    if (inVeh && this.veh.t === 'car') {
      if (!this.vehicle || this.vehicleKey !== this.veh.r + this.veh.c + ':' + this.veh.m) { this.disposeVehicle(); this.vehicle = mpProxyCar(this.veh.r === 'sedan' ? 'sedan' : 'jeep', this.veh.c | 0, this.veh.m); this.vehicleKey = this.veh.r + this.veh.c + ':' + this.veh.m; }
      const q = this.veh.q; this.vehicle.position.set(lx, this.pos.y, lz); if (Array.isArray(q)) this.vehicle.quaternion.fromArray(q).normalize();
      this.vehicle.visible = true;
    } else if(inVeh && this.veh.t==='tank'){
      if(this.vehicleKey!=='tank'){
        this.disposeVehicle();
        if(!MP_CARS.has('tank')){
          const model=Object.create(Tank.prototype);
          model.root=new THREE.Group();
          model.buildModel();model.turret.name='mpTurret';model.gunG.name='mpGun';MP_CARS.set('tank',model.root);
        }
        this.vehicle=MP_CARS.get('tank').clone();
        game.scene.add(this.vehicle);this.vehicleKey='tank';
        this.turret=this.vehicle.getObjectByName('mpTurret');this.gun=this.vehicle.getObjectByName('mpGun');
      }
      this.vehicle.visible=true;this.vehicle.position.set(lx,this.pos.y,lz);
      this.vehicle.quaternion.fromArray(this.veh.q).normalize();
      if(this.veh.aim){
        this.turret.rotation.y=smoothAngle(this.turret.rotation.y,this.veh.aim[0],16,dt);
        this.gun.rotation.x=smooth(this.gun.rotation.x,this.veh.aim[1],16,dt);
      }
    } else if (inVeh && ['heli','attack','jet'].includes(this.veh.t)) {
      if (this.vehicleKey !== this.veh.t) {
        this.disposeVehicle();
        this.air = new RemoteAircraft(this.veh.t);
        this.vehicle = this.air.root;
        this.vehicleKey = this.veh.t;
      }
      this.vehicle.visible=true;
      this.air.update(this.veh,dt,lx,this.pos.y,lz);
    } else if (this.air) this.disposeVehicle();
    else if (this.vehicle) this.vehicle.visible = false;
    if(inVeh&&this.veh.condition<.35&&game.camera.position.distanceToSquared(this.vehicle.position)<800**2)
      game.effects.burn(_v1.set(lx,this.pos.y+1,lz),this.veh.condition<.15?2:.6,dt);
    this.label.position.set(lx, this.pos.y + (this.air ? 5 : inVeh ? 2.6 : 1.05), lz);
    const dc = game.camera.position.distanceTo(this.label.position); this.label.visible = dc < 220; const k = clamp(dc / 18, 0.6, 3.2); this.label.scale.set(2.2 * k, 0.55 * k, 1);
  }
  disposeVehicle() {
    if (this.air) { this.air.dispose(); this.air = null; }
    if (this.vehicle) game.scene.remove(this.vehicle);
    this.vehicle = null; this.vehicleKey = null;
  }
  dispose() { this.model.skin?.skeleton.dispose(); game.scene.remove(this.model.root); game.scene.remove(this.label);
    this.label.material.map.dispose();
    this.label.material.dispose();
    this.disposeVehicle(); }
  // Najprv lacný test vzdialenosti. Presný prienik overíme na animovanej
  // geometrii hráča alebo v lokálnom priestore otočenej karosérie.
  rayHit(ray,maxD) {
    if(this.dead||this.passenger)return null;
    const c=mpCenter.set(game.world.localX(this.pos.x),this.pos.y,game.world.localZ(this.pos.z));
    const radius=this.air?14.5:this.veh?9:1.45;
    if(ray.distanceSqToPoint(c)>radius*radius || c.distanceToSquared(ray.origin)>(maxD+radius)**2)return null;
    if(!this.veh){
      const mesh=this.model.skin;
      if(!mesh)return null;
      this.model.root.updateMatrixWorld(true);
      mpCast.ray.copy(ray);mpCast.far=maxD;
      mpIntersections.length=0;
      mesh.raycast(mpCast,mpIntersections);
      let nearest=null;
      for(const h of mpIntersections)if(!nearest||h.distance<nearest.distance)nearest=h;
      return nearest?.distance??null;
    }
    if(this.air&&this.vehicleKey===this.veh.t)return this.air.rayHit(ray,maxD);
    const hull=mpHull(this.veh);
    if(!hull)return null;
    mpInverse.fromArray(this.veh.q).normalize().invert();
    mpLocalRay.origin.subVectors(ray.origin,c).applyQuaternion(mpInverse);
    mpLocalRay.direction.copy(ray.direction).applyQuaternion(mpInverse);
    let best=null;
    for(const [x,y,z,dy,dz] of hull.boxes){
      mpBox.min.set(-x,dy-y,dz-z);mpBox.max.set(x,dy+y,dz+z);
      if(!mpLocalRay.intersectBox(mpBox,mpPoint))continue;
      const t=mpPoint.distanceTo(mpLocalRay.origin);
      if(t<=maxD&&(best===null||t<best))best=t;
    }
    return best;
  }
}
const mpCast=new THREE.Raycaster(),mpIntersections=[],mpRay=new THREE.Ray(),mpLocalRay=new THREE.Ray();
const mpCenter=new THREE.Vector3(),mpPoint=new THREE.Vector3(),mpBox=new THREE.Box3(),mpInverse=new THREE.Quaternion();
function mpIntersection(from,to,limit){
  if(!MP.room||!MP.peers.size)return null;
  mpRay.origin.copy(from);mpRay.direction.subVectors(to,from);
  let nearest=Math.min(limit,mpRay.direction.length()),target=null;
  mpRay.direction.normalize();
  for(const remote of MP.peers.values()){
    const t=remote.rayHit(mpRay,nearest);
    if(t!==null&&t<nearest){nearest=t;target=remote;}
  }
  if(!target)return null;
  return {target,point:mpRay.at(nearest,new THREE.Vector3())};
}
function mpTrace(from,to,limit,weapon,id){
  const intersection=mpIntersection(from,to,limit);
  if(!intersection)return null;
  const {target,point}=intersection;
  if(!weapon)return point; // iba zameranie v tretej osobe
  if(MP.room.strike){
    MP.room.strike({id,to:target.peer,w:weapon,veh:!!target.veh,ride:target.veh?.ride,
      at:[game.world.absX(point.x),point.y,game.world.absZ(point.z)]});
  }else{
    const w=game.player.weapons.find(w=>w.key===weapon);
    if(w)MP.hits.push({i:++MP.hitId,to:target.peer,d:w.damage,veh:target.veh?1:0});
    if(MP.hits.length>12)MP.hits.shift();
  }
  return point;
}

function mpCombatMessage(g,msg){
  const p=g.player,v=p.inVehicle;
  if(msg.ord){remoteEvent(g,msg.ord);}
  else if(msg.gunfire){
    const shot=msg.gunfire,[x,y,z]=shot.origin;
    const origin=new THREE.Vector3(g.world.localX(x),y,g.world.localZ(z));
    const dir=new THREE.Vector3(...shot.dir);
    g.effects.flash(mpShotFx(g,origin,dir,shot.w,MP.peers.get(shot.from))||origin,dir,.5);
    g.audio.shot(origin,shot.w);
    remoteEvent(g,{...shot,at:shot.origin,kind:'bullet',vel:dir.multiplyScalar(850).toArray(),g:2.946,silent:true});
  }else if(msg.confirmed){
    g.hud.hitMarker();
    if(msg.head)g.audio.ui(1500,.05,'square',.06);
  }else if(msg.wound){
    const h=msg.wound;
    if(!p.dead&&h.veh===!!v&&(!v||h.ride===v.mpRide)){
      if(v)v.damage(h.damage,null,'pvp');else p.damage(h.damage,null);
      if(p.dead){
        MP.kb=h.from;
        g.hud.message('Zabil ťa <b>'+escHtml(MP.peers.get(h.from)?.nick||'hráč')+'</b>',3);
      }
      MP.sendT=0;
    }
  }else if(msg.impact){
    const h=msg.impact;
    if(v&&!v.destroyed&&v.mpRide===h.ride){
      if(h.blast){v.health=0;v.explode();}
      else{
        const b=v.body,[x,y,z]=h.n,u=b.velocity;
        const dv=Math.max(0,h.speed-x*u.x-y*u.y-z*u.z);
        u.x+=x*dv;u.y+=y*dv;u.z+=z*dv;
        b.position.x+=x*h.shift;b.position.y+=y*h.shift;b.position.z+=z*h.shift;
        b.aabbNeedsUpdate=true;b.wakeUp();
        if(dv>2)g.audio.impact(v.renderPos,true);
      }
      MP.sendT=0;
    }
  }else if(msg.blast){
    for(const [x,y,z] of msg.blast){
      const at=new THREE.Vector3(g.world.localX(x),y,g.world.localZ(z));
      g.effects.explosion(at,1,true);g.audio.explosion(at,1);
    }
  }else return false;
  return true;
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
    if(car.spec || car.motorSpec)carLightRig(car).rig.visible=true;
    else car.wheelMeshes.forEach((w, i) => w.position.set(i % 2 ? 0.86 : -0.86, variant === 'sedan' ? -0.45 : -0.6, i < 2 ? -1.32 : 1.32));
    MP_CARS.set(key, car.root);
  }
  const g = MP_CARS.get(key).clone(); game.scene.add(g); return g;
}
// ---------------------------------------------------------------- moje výstrely: zásah iných hráčov
{
  const contact=Player.prototype.meleeContact;
  Player.prototype.meleeContact=function(w){
    if(MP.room&&MP.peers.size){
      const o=game.camera.position,d=game.camera.getWorldDirection(new THREE.Vector3());
      const end=o.clone().addScaledVector(d,1.8);
      const wall=physRay(o,end,MASK_SHOT,this.body);
      if(mpTrace(o,end,wall?.dist??1.8,w.key))return;
    }
    contact.call(this,w);
  };
}
// ---------------------------------------------------------------- každý snímok
Game.prototype.mpTick = function (dt) {
  const p = this.player;
  if (p.dead && !MP.deadPrev) { MP.deaths++; if (!MP.kb) MP.kb = null; MP.sendT = 0; } // smrť pošli ostatným hneď
  if (!p.dead && MP.deadPrev) MP.kb = null;
  MP.deadPrev = p.dead;
  resetFootBudget();
  for (const [, r] of MP.peers) r.update(dt);
  this.rides?.tick(dt);
  this.mpSend(dt);
  // zoznam hráčov vľavo hore pod vysvetlivkami: ty + 9 najbližších, zvyšok na mape (M)
  this.mpListT = (this.mpListT || 0) - dt;
  if (this.mpListT <= 0 && this.mpList) { this.mpListT = 0.5; mpDrawList(this); }
};
const MP_LIST_MAX = 10;
function mpDist(r) { const fp = game.focusPos, t = r.target || r.pos; return Math.hypot(t.x - game.world.absX(fp.x), t.z - game.world.absZ(fp.z)); }
function mpDistTxt(d) { return d >= 1000 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(d) + ' m'; }
function mpDrawList(g) {
  const el = g.mpList, hud = document.getElementById('hud');
  el.hidden = !MP.room;
  if (el.hidden) { hud.style.setProperty('--mpH', '0px'); return; }
  const hint = document.getElementById('hint');
  if (hint && hint.offsetHeight) el.style.setProperty('--mpTop', (hint.offsetTop + hint.offsetHeight + 8) + 'px');
  el.textContent = '';
  const add = (cls, ...txt) => { const d = document.createElement('div'); d.className = cls; for (const t of txt) { const s = document.createElement('span'); s.textContent = t; d.appendChild(s); } el.appendChild(d); return d; };
  add('h', `ONLINE · ${MP.peers.size + 1}`);
  add('r me', MP.nick || 'Ty', driftLabel(g.rides?.points,MP.kills));
  const others = [...MP.peers.values()].sort((a, b) => mpDist(a) - mpDist(b));
  for (const r of others.slice(0, MP_LIST_MAX - 1)) add('r', r.nick, driftLabel(r.drift,r.k));
  if (others.length > MP_LIST_MAX - 1) add('more', `+${others.length - MP_LIST_MAX + 1} ďalších · M mapa`);
  hud.style.setProperty('--mpH', (el.offsetTop + el.offsetHeight - 52) + 'px');
}
// hráči na minimape a veľkej mape
{
  const _mm = Minimap.prototype.draw;
  Minimap.prototype.draw = function () {
    _mm.call(this);
    if (!MP.peers.size) return;
    const g = this.ctx, R = 100, z = this.zoom, fp = game.focusPos, ax = game.world.absX(fp.x), az = game.world.absZ(fp.z);
    const cf = game.camera.getWorldDirection(_v1), yaw = Math.atan2(-cf.x, -cf.z), c = Math.cos(yaw), s = Math.sin(yaw);
    g.save();
    for (const [, r] of MP.peers) {
      const dx = r.pos.x - ax, dz = r.pos.z - az; let x = (dx * c - dz * s) * z, y = (dx * s + dz * c) * z; const d = Math.max(Math.abs(x), Math.abs(y));
      if (d > R - 7) { x *= (R - 7) / d; y *= (R - 7) / d; }
      g.fillStyle = r.dead ? '#888' : '#36d1ff'; g.strokeStyle = '#000'; g.lineWidth = 1.5; g.beginPath(); g.arc(R + x, R + y, 4.5, 0, Math.PI * 2); g.fill(); g.stroke();
      g.font = 'bold 10px Segoe UI, sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(r.nick, R + x, R + y - 7); g.fillStyle = '#bff2ff'; g.fillText(r.nick, R + x, R + y - 7);
    }
    g.restore();
  };
  const _bm = BigMap.prototype.draw;
  const where = (r) => r.target || r.pos;  // pri otvorenej mape hra stojí, poloha zo siete je aktuálnejšia
  BigMap.prototype.draw = function () {
    const r = this.follow && (this.follow === 'me' ? null : MP.peers.get(this.follow));
    if (this.follow === 'me') this.center(); else if (r) { this.cx = where(r).x; this.cz = where(r).z; } else this.follow = null;
    _bm.call(this);
    if (!MP.peers.size) return;
    const g = this.g;
    for (const [id, r] of MP.peers) {
      const [px, py] = this.toScreen(where(r).x, where(r).z), sel = this.follow === id;
      if (sel) { g.strokeStyle = '#defe58'; g.lineWidth = 3; g.beginPath(); g.arc(px, py, 14, 0, Math.PI * 2); g.stroke(); }
      g.fillStyle = r.dead ? '#888' : '#36d1ff'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc(px, py, sel ? 9 : 7, 0, Math.PI * 2); g.fill(); g.stroke();
      g.font = 'bold 14px Segoe UI, sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(r.nick, px, py - 12 - (sel ? 6 : 0)); g.fillStyle = sel ? '#defe58' : '#dff7ff'; g.fillText(r.nick, px, py - 12 - (sel ? 6 : 0));
    }
  };
  // zoznam všetkých hráčov vpravo na veľkej mape; klik priblíži mapu na hráča a sleduje ho
  function panel(map) {
    let el = document.getElementById('mapPlayers');
    if (!el) {
      el = document.createElement('aside'); el.id = 'mapPlayers';
      el.innerHTML = '<header><small>MULTIPLAYER</small><span></span></header><div class="list" role="list"></div>';
      map.el.appendChild(el);
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        map.follow = map.follow === b.dataset.peer ? null : b.dataset.peer;
        if (map.follow) map.s = Math.max(map.s, 1.6);
        map.draw(); panel(map);
      });
      map.cv.addEventListener('mousedown', () => { if (map.follow) { map.follow = null; panel(map); } });
    }
    el.hidden = !MP.room;
    if (el.hidden) return;
    el.querySelector('header span').textContent = `HRÁČI ONLINE · ${MP.peers.size + 1}`;
    const list = el.querySelector('.list'), rows = [['me', (MP.nick || 'Ty') + ' (ty)', 'ty', false]];
    for (const r of [...MP.peers.values()].sort((a, b) => mpDist(a) - mpDist(b))) rows.push([r.peer, r.nick, mpDistTxt(mpDist(r)), r.dead]);
    const key = rows.map((r) => r.join('|')).join(';') + map.follow;
    if (list.dataset.key === key) return;
    list.dataset.key = key; list.textContent = '';
    for (const [id, name, info, dead] of rows) {
      const b = document.createElement('button'); b.dataset.peer = id; b.className = (id === 'me' ? 'me' : '') + (dead ? ' dead' : '');
      b.setAttribute('aria-pressed', String(map.follow === id));
      const n = document.createElement('span'); n.textContent = name; const d = document.createElement('span'); d.textContent = info;
      b.append(n, d); list.appendChild(b);
    }
  }
  const _toggle = Game.prototype.toggleMap;
  Game.prototype.toggleMap = function (on) {
    _toggle.call(this, on);
    if (this.mapOpen) { this.bigmap.follow = null; panel(this.bigmap); }
  };
  setInterval(() => { if (game?.mapOpen && game.bigmap && !game.bigmap.drag) { if (MP.peers.size || game.bigmap.follow) game.bigmap.draw(); panel(game.bigmap); } }, 250);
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
      this.gear = jetGear();
      Jet.prototype.buildModel.call(this,false);
    } else {
      this.addRotor = Helicopter.prototype.addRotor;
      if (type==='heli') {
        Helicopter.prototype.buildTransport.call(this);
        Helicopter.prototype.buildMagnet.call(this);
      } else Helicopter.prototype.buildAttack.call(this);
    }
    // Vynechaj optické efekty, najmä celý priehľadný disk rotora.
    // Samotné lopatky a podvozok sa pohybujú spolu s vizuálnym modelom.
    this.effects=new Set([...(this.flames||[]),...this.rotors.map(r=>r.disc)]);
    game.scene.add(this.root);
  }
  rayHit(ray,maxD){
    this.root.updateMatrixWorld(true);
    mpCast.ray.copy(ray);mpCast.far=maxD;
    mpIntersections.length=0;
    this.root.traverseVisible(o=>{
      if(!o.isMesh||this.effects.has(o))return;
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
      o.raycast(mpCast,mpIntersections);
    });
    let nearest=null;
    for(const hit of mpIntersections)if(nearest===null||hit.distance<nearest)nearest=hit.distance;
    return nearest;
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

// =====================================================================
//  CHAT vľavo nad minimapou (ako v Minecrafte): C otvorí písanie, Enter alebo ➤ odošle,
//  Esc zavrie. Hra beží ďalej, nič sa nepozastaví. Zavretý chat ukazuje len správy z posledných 10 s,
//  otvorený celú históriu (posúvanie kolieskom).
// =====================================================================
const CHAT = { open: false, max: 120, fade: 10000, readyAt: 0, pending: null };
function chatEls() {
  if (!CHAT.el) { CHAT.el = document.getElementById('chat'); CHAT.log = CHAT.el.querySelector('.log'); CHAT.form = CHAT.el.querySelector('form'); CHAT.input = document.getElementById('chatIn'); CHAT.tip = CHAT.el.querySelector('.tip'); }
  return CHAT;
}
function chatAdd(name, text, mine) {
  const C = chatEls(), atBottom = C.log.scrollHeight - C.log.scrollTop - C.log.clientHeight < 30;
  const d = document.createElement('div'); d.dataset.t = performance.now();
  if (name == null) { d.className = 'sys'; d.textContent = String(text); }
  else { if (mine) d.className = 'mine'; const b = document.createElement('b'); b.textContent = MP_SAFE(name) || 'Hráč'; d.append(b, String(text).slice(0, 160)); }
  C.log.appendChild(d);
  while (C.log.children.length > CHAT.max) C.log.firstChild.remove();
  if (!CHAT.open || atBottom) C.log.scrollTop = C.log.scrollHeight;
}
function chatOpen(g) {
  const C = chatEls(); if (CHAT.open) return;
  CHAT.open = true; g.overlay = 'chat';
  C.el.classList.add('open'); C.form.hidden = C.tip.hidden = false;
  g.input.keys.clear(); g.input.mouse.fill(false); g.input.endFrame();
  if (g.input.locked) document.exitPointerLock(); // kurzor kvôli ikonke odoslania; hra beží ďalej
  chatHint(); C.input.focus(); C.log.scrollTop = C.log.scrollHeight;
}
function chatClose(g, relock) {
  const C = chatEls(); if (!CHAT.open) return;
  CHAT.open = false; if (g.overlay === 'chat') g.overlay = null;
  C.input.value = ''; C.el.classList.remove('open'); C.form.hidden = C.tip.hidden = true; C.input.blur();
  chatFade(); C.log.scrollTop = C.log.scrollHeight;
  if (relock && navigator.userActivation?.isActive !== false) g.input.lock();
  setTimeout(() => { if (g.started && !g.input.locked && !g.paused && !g.overlay) g.hud.message('Klikni myšou a môžeš sa znova rozhliadať', 2.5); }, 250);
}
function chatHint(warning) {
  const C = chatEls();
  C.tip.classList.toggle('warn', !!warning);
  C.tip.textContent = warning || C.instructions;
}
function chatUnconfirmed() {
  const C = CHAT;
  if (!C.pending) return;
  clearTimeout(C.timer);
  // Po výpadku nič neposielaj automaticky. Server už mohol správu prijať.
  if (!C.input.value) C.input.value = C.pending;
  C.pending = null;
  chatAdd(null, 'Server nepotvrdil odoslanie správy. Skontroluj históriu chatu.');
}
function chatSend(g) {
  const C = chatEls();
  if (!C.open) return;
  const t = mpText(C.input.value).trim().slice(0, C.input.maxLength).replace(/[\uD800-\uDBFF]$/, '');
  if (!t) { C.input.focus(); return; }
  if (CITY_HOST) {
    // Limit servera rátaj od potvrdenia, aby ani pri kolísaní latencie
    // druhá správa neprišla príliš skoro a nezmizla bez upozornenia.
    if (C.pending || performance.now() < C.readyAt) {
      chatHint('Počkaj chvíľu a znova stlač Enter.');
      C.input.focus();
      return;
    }
    if (!MP.me || !MP.room?.chat(t)) {
      chatHint('Čakám na spojenie. Správa zostala rozpísaná, skús ju odoslať znova.');
      C.input.focus();
      return;
    }
    C.pending = t;
    C.timer = setTimeout(chatUnconfirmed, 8000);
  } else {
    chatAdd(MP.nick || 'Ty', t, true);
    if (!C.soloNote) { C.soloNote = true; chatAdd(null, 'Hráš bez chatového servera. Správy vidíš len ty.'); }
  }
  chatClose(g, true);
}
function chatFade() {
  const now = performance.now();
  for (const d of chatEls().log.children) d.classList.toggle('old', now - d.dataset.t > CHAT.fade);
}
window.addEventListener('city-enter', () => {
  const g = game, C = chatEls();
  C.instructions = C.tip.textContent;
  C.form.addEventListener('submit', (e) => { e.preventDefault(); chatSend(g); });
  C.input.addEventListener('input', () => { if (C.tip.classList.contains('warn')) chatHint(); });
  // Klik na históriu alebo plátno nemá odobrať klávesnicu rozpracovanej správe.
  window.addEventListener('mousedown', (e) => {
    if (C.open && e.target !== C.input) { e.preventDefault(); C.input.focus(); }
  }, true);
  window.addEventListener('keydown', (e) => {
    if (C.open) {
      e.stopImmediatePropagation();
      if (e.isComposing) return;
      if (e.code === 'Escape') { e.preventDefault(); chatClose(g, false); }
      else if (e.code === 'Tab') {
        e.preventDefault();
        (e.target === C.input ? C.form.querySelector('button') : C.input).focus();
      }
      return;
    }
    if (e.code !== 'KeyC' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!g.started || g.paused || g.overlay || g.mapOpen) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    e.preventDefault(); e.stopImmediatePropagation(); chatOpen(g);
  }, true);
  setInterval(() => { if (!CHAT.open) chatFade(); }, 1000);
}, { once: true });
