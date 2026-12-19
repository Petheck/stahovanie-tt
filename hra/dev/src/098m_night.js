// =====================================================================
//  PIEŠČANY V NOCI – hra je vždy v temnej noci: lampy, svetlá áut, žiariace okná a reklamy, bloom
// =====================================================================
const NIGHT_H = 23.5;
{
  const _setTime = Game.prototype.setTime;
  Game.prototype.setTime = function (h, silent) {
    _setTime.call(this, NIGHT_H, silent);
    // temnejšia atmosféra: menej rozptýleného svetla, svetelné zdroje vyniknú
    const w = this.world;
    w.hemi.intensity = 0.9; w.hemi.color.setHex(0x627089); w.hemi.groundColor.setHex(0x413b32); w.sun.intensity = .32 * (1 - this.wx.cloud * .7);
    this.renderer.toneMappingExposure = 1.12;
    if (w.clouds) w.clouds.visible = false;
    if (this.bloomPass) { this.bloomPass.strength = 0.42; this.bloomPass.radius = 0.55; this.bloomPass.threshold = 1.2; }
  };
  Game.prototype.setNight = function (on, silent) { this.setTime(NIGHT_H, true); this.night = true; };
  Game.prototype.setTimeRaw = function (h) { _setTime.call(this, h, true); }; // len pre testy (denné porovnávacie zábery)
  const _wt = Game.prototype.weatherTick;
  Game.prototype.weatherTick = function (dt) { this.timeFlow = false; return _wt.call(this, dt); };
}
Game.prototype.ensureLights = function () {
  if (this._lightsReady) return;
  if (this.lampLights) { for (const l of this.lampLights) { this.scene.remove(l); if (l.target) this.scene.remove(l.target); if (l.shadow && l.shadow.map) l.shadow.map.dispose(); } }
  this._lightsReady = true;
  this.lampLights = [];
  // najbližšie lampy: reflektor nadol bez tieňovej mapy
  for (let i = 0; i < BALANCED.spotLights; i++) {
    const l = new THREE.SpotLight(0xffb066, 0, 46, 1.05, 0.65, 1.25);
    l.userData.spot = true; this.scene.add(l); this.scene.add(l.target); this.lampLights.push(l);
  }
  for (let i = 0; i < BALANCED.pointLights; i++) { const l = new THREE.PointLight(0xffb468, 0, 30, 1.3); this.scene.add(l); this.lampLights.push(l); }
  if (!this.flash) { this.flash = new THREE.SpotLight(0xfff2dc, 0, 48, 0.42, 0.55, 1.1); this.scene.add(this.flash); this.scene.add(this.flash.target); }
  if (!this.headL) {
    this.headL = new THREE.SpotLight(0xfff0d0, 0, 80, 0.6, 0.5, 1.1);
    this.scene.add(this.headL); this.scene.add(this.headL.target);
    this.tailL = new THREE.PointLight(0xff2a1a, 0, 9, 1.6); this.scene.add(this.tailL);
  }
};
// priradenie svetiel k najbližším lampám (prepíše pôvodnú logiku – viac svetiel, tieňové reflektory)
Game.prototype.lifeTick = function (dt) {
  if (!this.nightTiles) return;
  this.ensureLights();
  const cam = this.camera.position, gx0 = this.base.group.position.x, gz0 = this.base.group.position.z;
  if (this.stars) { this.stars.position.copy(cam); this.stars.visible = this.wx.cloud < .8; this.stars.material.opacity = .34 * (1 - this.wx.cloud); }
  if (this.flash) {
    const on = this.flashOn && !this.player.inVehicle && !this.player.dead;
    this.flash.intensity = on ? 75 : 0;
    if (on) { const f = this.camera.getWorldDirection(_v1); this.flash.position.copy(cam).addScaledVector(f, 0.4); this.flash.position.y -= 0.25; this.flash.target.position.copy(cam).addScaledVector(f, 12); }
  }
  // svetlomety a zadné svetlá auta hráča
  if (this.headL) {
    const v = this.player.inVehicle, on = v && (v.type === 'car' || v.type === 'tank') && !v.destroyed;
    this.headL.intensity = on ? 190 : 0; this.tailL.intensity = on ? (v.lightState && v.lightState.brake ? 9 : 2.5) : 0;
    if (on) {
      const f = v.forward(_v1), bp = v.renderPos;
      this.headL.position.set(bp.x + f.x * 2.4, bp.y + 0.55, bp.z + f.z * 2.4); this.headL.target.position.set(bp.x + f.x * 26, bp.y - 1.4, bp.z + f.z * 26);
      this.tailL.position.set(bp.x - f.x * 2.8, bp.y + 0.4, bp.z - f.z * 2.8);
    }
  }
  this.lifeT = (this.lifeT || 0) - dt;
  if (this.lifeT > 0) return;
  this.lifeT = 0.3; this.lifeVis = true;
  const N = this.lampLights.length, M = N + 16, best = this.nearLamps ||= [];
  best.length=0;
  const ax = cam.x - gx0, az = cam.z - gz0;
  for (const t of this.nightTiles) {
    const bs = t.pools && t.pools.boundingSphere;
    let near = true;
    if (bs) { const dx = bs.center.x - ax, dz = bs.center.z - az; near = dx * dx + dz * dz < (900 + bs.radius) ** 2; }
    if (t.pools) { t.pools.visible = near; }
    if (t.glow) t.glow.visible = near && t.tile.visible;
    if (!near) continue;
    const h = t.heads;
    for (let i = 0; i < h.length; i += 2) {
      const dx = h[i] - ax, dz = h[i + 1] - az, d2 = dx * dx + dz * dz;
      if (d2 > 160 * 160) continue;
      if (best.length===M && d2>=best[M-1].distance) continue;
      // Úroveň terénu, farba aj intenzita patria konkrétnej lampe.
      // Pred výberom vždy čítame živé heads vrátane zhodených lámp.
      const cache=t.lampData ||= [];
      const x=h[i],z=h[i+1],slot=i/2;
      let lamp=cache[slot];
      if(!lamp || lamp.x!==x || lamp.z!==z || lamp.height!==t.y){
        const zone=Math.sin(Math.floor(x/81)*73.15+Math.floor(z/88)*21.6);
        const ground=TERR.hObj(x,z), tall=t.y>10;
        lamp=cache[slot]={x,z,height:t.y,ground,tall,distance:0,
          power:tall?.24:.87+.2*Math.sin(x*.62+z*1.3),
          color:tall?0xffedd6:zone>.5?0xd8eaff:zone<.05?0xffa04e:0xffd2a0,
          halo:[x,t.y-.25+ground,z,zone>.5?0xbcd6ff:zone<.05?0xff9a3e:0xffc98a,tall?7:4.2]};
      }
      lamp.distance=d2;
      let at=Math.min(best.length,M-1);
      while(at>0 && best[at-1].distance>d2){best[at]=best[at-1];at--;}
      best[at]=lamp;
    }
  }
  const centre=this.city?.centre;
  if(centre && ax>-4200 && ax<-3380 && az>300 && az<1560){
    for(const light of centre.lights){
      const [x,height,z,id]=light, d2=(x-ax)**2+(z-az)**2;
      if(d2>=3025 || this.city.state[id] || (best.length===M && d2>=best[M-1].distance))continue;
      const ground=TERR.hObj(x,z);
      const lamp=light.lamp ||= {x,z,height,ground,color:0xffd2a0,tall:false,
        power:id===CENTRE.arcade ? .092 : id===CENTRE.mall ? .205 : id===CENTRE.cinema ? .36 : .072,halo:[x,height-.25+ground,z,0xffc98a,1.25]};
      lamp.distance=d2;
      let at=Math.min(best.length,M-1);
      while(at>0 && best[at-1].distance>d2){best[at]=best[at-1];at--;}
      best[at]=lamp;
    }
  }
  for(let i=0;i<N;i++){
    const l=this.lampLights[i], b=best[i];
    if(!b){l.intensity=0;continue;}
    l.color.setHex(b.color);
    l.position.set(b.x+gx0,b.height-.3+b.ground,b.z+gz0);
    if(l.userData.spot){
      l.intensity=b.tall?420:140; l.distance=b.tall?70:40;
      l.target.position.set(l.position.x,b.ground,l.position.z);
    }else{l.intensity=b.tall?260:80; l.distance=b.tall?55:30;}
    l.intensity*=b.power;
  }
  if(this.facade?.halos){
    const halos=this.nearHalos ||= [];
    halos.length=Math.min(32,best.length);
    for(let i=0;i<halos.length;i++)halos[i]=best[i].halo;
    this.facade.halos.set(halos);
  }
  // ďalšie lampy svietia na fasády v shaderi (098p_facade.js: FAC_U), bez tieňov
  if (typeof FAC_U !== 'undefined') {
    const P = FAC_U.uLampP.value, Cc = FAC_U.uLampC.value;
    for (let k = 0; k < 16; k++) {
      const b = best[N + k];
      if (!b) { P[k].set(0, -999, 0, 0); continue; }
      Cc[k].setHex(b.color);
      P[k].set(b.x,b.height-.3+b.ground,b.z,(b.tall?330:115)*b.power);
    }
  }
};
// ---------------------------------------------------------------- svetlá áut (všetky autá v premávke + auto hráča)
const CARL = {};
function carLightMats() {
  if (CARL.head) return CARL;
  CARL.head = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.0, 2.6), toneMapped: false });
  CARL.rev = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.4, 2.3), toneMapped: false });
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const c = cv.getContext('2d');
  // kužeľ svetla na vozovke (jasný pri aute, slabne do diaľky a do strán)
  const img = c.createImageData(128, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) {
    const v = y / 255, u = (x - 63.5) / 63.5, w = 0.25 + 0.75 * v, side = Math.max(0, 1 - Math.abs(u) / w);
    const a = Math.pow(side, 1.6) * Math.pow(1 - v, 1.3) * Math.min(1, v * 6 + 0.3);
    const k = (y * 128 + x) * 4; img.data[k] = 255; img.data[k + 1] = 236; img.data[k + 2] = 200; img.data[k + 3] = Math.round(a * 255);
  }
  c.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  CARL.beam = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 });
  const cv2 = document.createElement('canvas'); cv2.width = cv2.height = 64; const c2 = cv2.getContext('2d');
  const gr = c2.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,40,30,1)'); gr.addColorStop(1, 'rgba(255,20,10,0)'); c2.fillStyle = gr; c2.fillRect(0, 0, 64, 64);
  CARL.redTex = new THREE.CanvasTexture(cv2);
  return CARL;
}
function carLightRig(car) {
  const M = carLightMats(), root = car.root;
  // Rozmery sú v priestore karosérie, nezávisia od natočenia kolies.
  const sedan = car.variant === 'sedan';
  const bb = new THREE.Box3();
  if (!sedan) (car.chassisGroup || root).traverse(ch => {
    if (!ch.geometry) return;
    if (!ch.geometry.boundingBox) ch.geometry.computeBoundingBox();
    ch.updateMatrix();
    bb.union(ch.geometry.boundingBox.clone().applyMatrix4(ch.matrix));
  });
  if (!sedan && bb.isEmpty()) return null;
  const spec=car.spec;
  const front=spec?-spec.length/2:sedan?-2.30:bb.min.z, rear=spec?spec.length/2:sedan?2.30:bb.max.z;
  const y0=spec?-spec.base:sedan?-.716:bb.min.y, hw=spec?spec.width*.46:sedan?.826:(bb.max.x-bb.min.x)/2;
  const ly=spec?y0+spec.height*.46:sedan?.102:y0+.85, ty=spec?y0+spec.height*.56:sedan?.145:y0+.9;
  const rig = new THREE.Group(); root.add(rig);
  const q = CARL.quad ||= new THREE.PlaneGeometry(1, 1);
  q.userData.shared = true;
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(q, M.head); h.scale.set(0.37, sedan ? .041 : .1, 1); h.position.set(s * hw * 0.66, ly, front - 0.03); h.rotation.y = Math.PI; rig.add(h);
  }
  const tailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.05, 0.03), toneMapped: false });
  for (const s of [-1, 1]) { const t = new THREE.Mesh(q, tailMat); t.scale.set(0.37, sedan ? .041 : .1, 1); t.position.set(s * hw * 0.7, ty, rear + 0.03); rig.add(t); }
  const signals=[];
  if(sedan) for(const side of [-1,1]) {
    const strip=new THREE.Mesh(q,tailMat);
    strip.scale.set(.045,.078,1); strip.position.set(side*hw*.9,ty-.038,rear+.032); rig.add(strip);
    for(const dir of [-1,1]){
      const light=new THREE.Mesh(q,CARL.amber ||= new THREE.MeshBasicMaterial({color:new THREE.Color(4,1.3,.01),toneMapped:false}));
      light.scale.set(.152,.036,1); light.position.set(side*hw*.755,(dir<0?ly:ty)-.06,dir*(rear+.037));
      light.rotation.y=dir<0?Math.PI:0; light.visible=false;
      rig.add(light); signals.push(light);
    }
  }
  tailMat.userData.own=true;
  const revs = [];
  for (const s of [-1, 1]) { const r = new THREE.Mesh(q, M.rev); r.scale.set(0.11, 0.04, 1); r.position.set(s * hw * 0.51, ty-.065, rear + 0.035); r.visible = false; rig.add(r); revs.push(r); }
  const beam = new THREE.Mesh(q, M.beam); beam.rotation.x = -Math.PI / 2; beam.scale.set(4.2, 15, 1); beam.position.set(0, y0 + 0.05, front - 7.6); rig.add(beam);
  const glowMat = new THREE.MeshBasicMaterial({ map: M.redTex, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 });
  const glow = new THREE.Mesh(q, glowMat); glow.rotation.x = -Math.PI / 2; glow.scale.set(2.4, 1.6, 1); glow.position.set(0, y0 + 0.05, rear + 0.8); rig.add(glow);
  rig.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
  glowMat.userData.own=true;
  return { rig, signals, tailMat, revs, glowMat, beam };
}
{
  const _cu = Car.prototype.update;
  Car.prototype.update = function (dt, alpha) {
    _cu.call(this, dt, alpha);
    // Priprav svetlá skôr, než sa zobrazí výzva na nastúpenie.
    if (!this.driver && !this.lightRig) {
      if (!this.spec || game.player.inVehicle || this.renderPos.distanceToSquared(game.player.body.position)>144) return;
    }
    if (this.lightRig === undefined) this.lightRig = carLightRig(this);
    const L = this.lightRig; if (!L) return;
    const on = !!this.driver && !this.destroyed;
    L.rig.visible = on;
    if (!on) return;
    const c = this.ctrl, b = this.body;
    _v1.set(0, 0, -1).applyQuaternion(b.quaternion);
    const vf = _v1.x * b.velocity.x + _v1.y * b.velocity.y + _v1.z * b.velocity.z;
    for(const light of L.signals) light.visible = Math.floor(game.time*2.7)%2===0 &&
      (this.signal ? this.signal*light.position.x>0 : c.steer*light.position.x>.23);
    const rev = this.gear < 0 && c.throttle < -0.05;
    const brake = (!rev && c.throttle < -0.05 && vf > 0.3) || !!c.handbrake || (this.ai && this.ai.braking);
    this.lightState ||= {};
    this.lightState.brake = brake;
    this.lightState.rev = rev;
    const k = brake ? 3.4 : 0.9;
    L.tailMat.color.setRGB(k, k * 0.05, k * 0.03);
    L.glowMat.opacity = brake ? 0.2 : 0.07;
    for (const r of L.revs) r.visible = rev;
  };
}
// ovládacie prvky času dňa sa už nepoužívajú (vždy noc)
Game.prototype.initNight = function () {
  for (const id of ['setNight', 'setTime', 'setTimeFlow']) { const el = document.getElementById(id); if (el && el.closest('.row')) el.closest('.row').style.display = 'none'; }
  this.timeFlow = false; this.settings.timeFlow = false;
  this.setTime(NIGHT_H, true); this.night = true;
};
// predpríprava pred štartom: shadery, nahratie geometrie a textúr, prvý obraz -> po štarte bez sekania
Game.prototype.warmup = async function (prog) {
  await prog(91, 'Príprava shaderov');
  const p = this.player.body.position, yaw = this.cameraRig.yaw || 0;
  this.camera.position.set(p.x, p.y + 0.7, p.z);
  this.camera.lookAt(p.x - Math.sin(yaw) * 10, p.y + 0.5, p.z - Math.cos(yaw) * 10);
  this.focusPos.copy(this.camera.position);
  try {
    this.world.update(this.camera.position, this.camera.position, 0.016);
    if (this.city) { this.city.visT = 0; this.city.update(0); }
    if (this.plots) { this.plots.visT = 0; this.plots.update(0); if (this.plots.veg) this.plots.veg.update(); }
    if (this.facade) this.facade.update();
    if (this.cityGrass) this.cityGrass.update();
    if (this.infra) { this.infra.visT = 0; this.infra.update(0); }
    this.lifeT = 0; this.lifeTick(0.3);
    // obrubníky, štrk pri nich, kolízie, značky a autobusy MHD vzniknú už pri načítaní (inak až v 1. snímke po štarte → sekanie)
    if (this.streetTick) this.streetTick(1 / 60);
    // Po úplnej príprave štartu rozložiť polsekundové kontroly sektorov.
    this.city.visT=.5;
    this.plots.visT=.125;
    this.infra.visT=.25;
    this.signs.visT=.375;
  } catch (e) { console.warn('warmup', e); }
  this.initPerf();
  await prog(93,'Vozidlá, svetlá a postavy');
  if (CITY_AI) this.prebuildCivilians(12);
  await this.prepareDrive(prog);
  this.ready=true;
  await prog(100,'Pripravené');
};

// Prvý priechod s rovnakým osvetlením a postprocesom ako počas jazdy.
// Malé pomocné modely za úvodnou obrazovkou zaručia nahratie dát do GPU
// aj pre autá, ktoré pri štarte stoja mimo zorného poľa.
Game.prototype.prepareDrive=async function(prog){
  const samples=new THREE.Group(), peopleSamples=[];
  samples.position.copy(this.camera.position).addScaledVector(this.camera.getWorldDirection(new THREE.Vector3()),-3);
  samples.scale.setScalar(.012);
  const reference=this.vehicles.find(v=>v.spec);
  if(reference){
    // Prvá sadzba číslic a kreslenie stupnice prebehnú pod úvodom.
    const {ctx,overlay}=this.hud;
    drawSpeedo(ctx,reference,overlay.width,overlay.height);
    ctx.clearRect(0,0,overlay.width,overlay.height);
    for(const spec of FLEET){
      for(const lod of [0,1]){
        for(const {type,geo} of fleetParts(spec.id,lod)){
          const mat=type==='paint'?reference.paint:type==='glass'?fleetGlass:fleetTrim;
          samples.add(new THREE.Mesh(geo,mat));
        }
      }
    }
    reference.lightRig ||= carLightRig(reference);
    if(reference.lightRig){
      reference.lightRig.rig.visible=false;
      const lights=reference.lightRig.rig.clone();
      lights.traverse(o=>o.visible=true);
      samples.add(lights);
    }
  }
  for(let id=0;id<people.length;id++){
    const person=humanMesh(id);
    person.castShadow=false;
    peopleSamples.push(person);samples.add(person);
  }
  this.preparingDrive=true;
  samples.traverse(o=>o.frustumCulled=false);
  this.scene.add(samples);
  try{
    await prog(95,'Príprava nočných odrazov');
    this.render();
    await prog(97,'Dokončujem grafiku');
    // Počkať bez blokovania formulára aj na asynchrónne príkazy grafiky.
    const gl=this.renderer.getContext();
    if(gl.fenceSync){
      const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
      if(sync){
        gl.flush();
        const until=performance.now()+30000;
        while(performance.now()<until && gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED)
          await new Promise(resolve=>setTimeout(resolve,32));
        gl.deleteSync(sync);
      }
    }
  } finally{
    this.preparingDrive=false;
    this.scene.remove(samples);
    for(const person of peopleSamples)person.skeleton.dispose();
  }
};
