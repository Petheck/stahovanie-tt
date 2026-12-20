
// =====================================================================
//  KAMERA – cez rameno, chase s otáčaním myšou, kokpit
// =====================================================================
class CameraRig {
  constructor() {
    this.yaw = GATE_RY; this.pitch = -0.12; this.kickV = 0;
    this.fov = 70; this.curDist = 3.5;
    this.smoothQ = new THREE.Quaternion();
    this.flYaw = 0; this.flPitch = 0;
    this.lastMouseT = -10;
    this.pos = new THREE.Vector3();
    this.aimPoint = new THREE.Vector3();
    this.mode = 'foot';
  }
  kick(a) { this.kickV += a; }
  update(dt) {
    const g = game, cam = g.camera, inp = g.input, p = g.player;
    const sens = 0.0022 * g.settings.sens;
    const v = p.inVehicle;
    const mouseDX = inp.dx * sens, mouseDY = inp.dy * sens;
    let mouseToCam = true;
    if (v && v.type === 'jet' && v.camMode==='cockpit' && g.settings.mouseFlight && !inp.btn(1)) mouseToCam = false;
    if (mouseToCam && (Math.abs(inp.dx) + Math.abs(inp.dy) > 0)) this.lastMouseT = g.time;
    // spätný ráz
    const kick = this.kickV; this.kickV = 0;
    let targetFov = 70;
    if (!v) {
      this.mode = 'foot';
      if(gRideActive(g) && !mouseDX && g.time-this.lastMouseT>.8)
        this.yaw=smoothAngle(this.yaw,g.rides.yaw,5,dt);
      this.yaw -= mouseDX; this.pitch = clamp(this.pitch - mouseDY + kick, g.fpView && p.weapon?.key==='fist' ? -1.48 : -1.25, 1.1);
      p.camYaw = this.yaw;
      const aiming = p.aiming && !p.dead;
      targetFov = aiming ? 50 : 70;
      const pivot = _v1.copy(p.renderPos); pivot.y += 0.62;
      if (p.dead) pivot.y -= 0.6;
      const f = _v2.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
      const right = _v3.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const dist = aiming ? 1.6 : (p.chuteOpen ? 9 : 3.6);
      const sh = aiming ? 0.62 : 0.55;
      const want = _v4.copy(pivot).addScaledVector(right, sh).addScaledVector(f, -dist); want.y += aiming ? 0.06 : 0.18;
      const shoulder = _v5.copy(pivot).addScaledVector(right, sh * 0.5);
      const hit = physRay(shoulder, want, MASK_WORLD | CG.VEHICLE, null);
      if (hit) { const L = shoulder.distanceTo(want); const t = L > 0.01 ? clamp((hit.dist - 0.3) / L, 0, 1) : 0; want.lerpVectors(shoulder, _v4.copy(want), t); }
      if (want.y < 0.25) want.y = 0.25;
      if (game.fpView && !p.dead) { want.copy(p.renderPos).addScaledVector(f, 0.12); want.y = p.renderPos.y + 0.72; targetFov = aiming ? 55 : 75; }
      cam.position.copy(want);
      cam.up.set(0, 1, 0);
      cam.lookAt(_v4.copy(want).add(f));
      cam.near = 0.1;
    } else if (v.type === 'heli' && v.camMode === 'cargo') {
      // Stabilizovaná kamera na spodku trupu. Vrch záberu vždy ukazuje smer nosa.
      this.mode = 'cargo';
      cam.position.set(.66,-1.51,0).applyQuaternion(v.renderQuat).add(v.renderPos);
      const dir = v.forward(_v1); dir.y = 0;
      cam.up.copy(dir.normalize());
      cam.lookAt(_v2.copy(cam.position).addScaledVector(UP,-1));
      cam.near = .06; targetFov = 77;
    } else if (v.type === 'jet' && v.camMode === 'chase') {
      this.mode = 'air';
      this.smoothQ.slerp(v.renderQuat, 1 - Math.exp(-5 * dt));
      if(inp.btnHit(1)){
        this.flYaw=this.flPitch=0;
      }else{
        this.flYaw=(this.flYaw-mouseDX)%(Math.PI*2);
        this.flPitch=clamp(this.flPitch-mouseDY,-1.23,1.23);
      }
      const off = _v1.set(0, 3.6, 17.5).applyEuler(_e1.set(this.flPitch, this.flYaw, 0, 'YXZ')).applyQuaternion(this.smoothQ);
      cam.position.copy(v.renderPos).add(off);
      if (cam.position.y < 0.6) cam.position.y = 0.6;
      cam.up.set(0, 1, 0).applyQuaternion(this.smoothQ);
      cam.lookAt(_v2.set(0,1.4,-10).applyEuler(_e1.set(this.flPitch,this.flYaw,0,'YXZ')).applyQuaternion(this.smoothQ).add(v.renderPos));
      targetFov = 72 + clamp((v.speed - 150) / 200, 0, 1) * 8;
      cam.near = 0.5;
    } else if ((v.type === 'jet' || v.type === 'heli' || v.type === 'attack') && v.camMode === 'cockpit') {
      this.mode = 'cockpit';
      this.updateFreelook(dt, mouseToCam, mouseDX, mouseDY);
      const seat = v.type === 'jet' ? _v1.set(0, 1.12, -3.9) : _v1.copy(v.seatOffset);
      cam.position.copy(seat.applyQuaternion(v.renderQuat).add(v.renderPos));
      cam.quaternion.copy(v.renderQuat).multiply(_q1.setFromEuler(_e1.set(this.flPitch, this.flYaw, 0, 'YXZ')));
      cam.up.set(0, 1, 0).applyQuaternion(v.renderQuat);
      targetFov = 75; cam.near = 0.1;
    } else if (v.type === 'tank' && !v.destroyed && inp.btn(2)) {
      // periskop / zameriavací ďalekohľad: priblíženie 5×, mierenie myšou úmerne priblíženiu
      this.mode = 'scope';
      const z = this.fov / 70;
      this.yaw -= mouseDX * z; this.pitch = clamp(this.pitch - mouseDY * z + kick * 0.3, -0.35, 0.45);
      const sight = _v2.set(0.62, 1.3, -1.1); v.turret.localToWorld(sight);
      const f = _v3.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
      cam.position.copy(sight); cam.up.set(0, 1, 0); cam.lookAt(_v5.copy(sight).add(f));
      targetFov = 14; cam.near = 0.6;
    } else {
      // pozemné vozidlá a vrtuľníky – orbit okolo vozidla
      this.mode = 'chase';
      this.yaw -= mouseDX; this.pitch = clamp(this.pitch - mouseDY + kick, -1.1, 0.75);
      const fv = v.forward(_v1); const vyaw = Math.atan2(-fv.x, -fv.z);
      const recenter = v.type === 'car' ? (g.time - this.lastMouseT > 1.6 && v.speed > 4 && !v.ctrl.fire) : (v.type !== 'tank' && g.time - this.lastMouseT > 2.2 && v.speed > 6);
      if (recenter) { this.yaw = smoothAngle(this.yaw, vyaw, 2.2, dt); this.pitch = smooth(this.pitch, -0.2, 1.5, dt); }
      const cfg = v.isBus ? [12.5, 4.0] : v.paint ? [5.65+clamp(v.speed/45,0,1),1.48] : { car: [7.5, 2.2], tank: [11, 3.4], heli: [24, 6], attack: [16, 4] }[v.type] || [10, 3];
      const pivot = _v2.copy(v.renderPos); pivot.y += cfg[1];
      const f = _v3.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
      const want = _v4.copy(pivot).addScaledVector(f, -cfg[0]);
      const hit = physRay(pivot, want, MASK_WORLD, v.body);
      if (hit) { const t = clamp((hit.dist - 0.4) / cfg[0], 0.1, 1); want.lerpVectors(pivot, _v4.copy(want), t); }
      if (want.y < 0.4) want.y = 0.4;
      cam.position.copy(want);
      cam.up.set(0, 1, 0);
      cam.lookAt(_v5.copy(want).add(f));
      targetFov = 70 + clamp(v.speed / 40, 0, 1) * 8;
      cam.near = 0.3;
    }
    // trasenie kamery
    const tr = g.effects.trauma;
    if (tr > 0.01) {
      const s = tr * tr;
      cam.rotateX((Math.random() - 0.5) * s * 0.06); cam.rotateY((Math.random() - 0.5) * s * 0.06); cam.rotateZ((Math.random() - 0.5) * s * 0.04);
    }
    this.fov = smooth(this.fov, targetFov, 10, dt);
    if (Math.abs(cam.fov - this.fov) > 0.01 || cam.userData.near !== cam.near) { cam.fov = this.fov; cam.userData.near = cam.near; cam.updateProjectionMatrix(); g.effects.setScale(g.renderer.domElement.height, cam.fov); }
    cam.updateMatrixWorld();
    // bod mierenia (stred obrazovky) pre zbrane vozidiel
    if (v?.spec && !v.gun) return; // civilné auto nemá zbraň ani využitie pre 1,5 km lúč
    const fwd = cam.getWorldDirection(_v1);
    const from = cam.position;
    const to = _v2.copy(from).addScaledVector(fwd, 1500);
    const hit = physRay(from, to, MASK_SHOT, v ? v.body : null, v && v.cargo ? v.cargo.body : null);
    if (hit && hit.dist > 2) this.aimPoint.copy(hit.point); else this.aimPoint.copy(to);
  }
  get scope() { return this.mode === 'scope'; }
  updateFreelook(dt, active, dx, dy) {
    if (active) { this.flYaw = clamp(this.flYaw - dx, -2.6, 2.6); this.flPitch = clamp(this.flPitch - dy, -1.2, 1.2); }
    else { this.flYaw = smooth(this.flYaw, 0, 4, dt); this.flPitch = smooth(this.flPitch, 0, 4, dt); }
    if (active && game.time - this.lastMouseT > 2.5) { this.flYaw = smooth(this.flYaw, 0, 2, dt); this.flPitch = smooth(this.flPitch, 0, 2, dt); }
  }
  onEnterVehicle(v) {
    this.smoothQ.copy(v.renderQuat); this.flYaw = 0; this.flPitch = 0;
    const f = v.forward(_v1); this.yaw = Math.atan2(-f.x, -f.z); this.pitch = -0.18;
  }
}

// =====================================================================
//  HUD
// =====================================================================
class HUD {
  constructor() {
    const $ = (id) => document.getElementById(id);
    this.el = { hud: $('hud'), cross: $('crosshair'), stars: $('stars'), hp: $('hpbar').firstElementChild, ar: $('arbar').firstElementChild,
      wname: document.querySelector('#weapon .name'), wammo: document.querySelector('#weapon .ammo'), weapon: $('weapon'), prompt: $('prompt'), msg: $('msg'),
      zone: $('zone'), veh: $('vehpanel'), vehhp: $('vehhp'), fps: $('fps'), dmg: $('damage') };
    this.conditionBar=this.el.vehhp.querySelector('i');
    this.starSpans = [...this.el.stars.children];
    this.promptHtml = ''; this.msgT = 0; this.hitT = 0; this.lastHealth = 100;
    this.overlay = document.getElementById('overlay');
    this.ctx = this.overlay.getContext('2d');
    this.cache = {};
    this.resize();
  }
  resize() { this.overlay.width = window.innerWidth; this.overlay.height = window.innerHeight; }
  prompt(html) { this.promptHtml = html; }
  message(t, dur = 2) { this.el.msg.innerHTML = t; this.el.msg.style.opacity = 1; this.msgT = dur; }
  hitMarker() { this.hitT = 0.12; }
  set(key, el, prop, val) { if (this.cache[key] !== val) { this.cache[key] = val; el[prop] = val; } }
  update(dt) {
    const g = game, p = g.player, v = p.inVehicle;
    this.set('hp', this.el.hp.style, 'width', `${p.health}%`);
    this.set('ar', this.el.ar.style, 'width', `${p.armor}%`);
    if (p.health < this.lastHealth - 0.5) { this.el.dmg.style.boxShadow = `inset 0 0 160px rgba(200,0,0,${clamp((this.lastHealth - p.health) / 25, 0.25, 0.8)})`; this.dmgT = 0.3; }
    this.lastHealth = p.health;
    if (this.dmgT > 0) { this.dmgT -= dt; if (this.dmgT <= 0) this.el.dmg.style.boxShadow = p.health < 30 ? 'inset 0 0 160px rgba(200,0,0,0.35)' : 'inset 0 0 160px rgba(200,0,0,0)'; }
    // hviezdičky
    const w = g.wanted;
    for (let i = 0; i < 5; i++) this.set('st' + i, this.starSpans[i], 'className', i < w.stars ? 'on' : '');
    this.set('blink', this.el.stars, 'className', w.stars > 0 && game.time - w.lastSeen > 2 ? 'shadowtxt blink' : 'shadowtxt');
    // prompt
    this.set('prompt', this.el.prompt, 'innerHTML', this.promptHtml);
    this.set('promptVis', this.el.prompt, 'className', this.promptHtml ? 'shadowtxt' : 'shadowtxt hidden');
    this.promptHtml = '';
    if (this.msgT > 0) { this.msgT -= dt; if (this.msgT <= 0) this.el.msg.style.opacity = 0; }
    this.set('zone', this.el.zone, 'className', g.playerInRestricted && !p.dead ? 'shadowtxt' : 'shadowtxt hidden');
    // zbraň / vozidlo
    const showCross=!gRideActive(g)&&!p.dead&&!v&&!g.wheel?.open&&!p.chuteOpen&&['rifle','pistol'].includes(p.weapon.key);
    this.set('cross',this.el.cross.style,'display',showCross?'block':'none');
    this.hitT -= dt;
    this.set('crossHit', this.el.cross, 'className', this.hitT > 0 ? 'hit' : '');
    if (!v) {
      this.set('wvis', this.el.weapon.style, 'display', gRideActive(g)?'none':'block');
      const wp = p.weapon;
      this.set('wname', this.el.wname, 'textContent', wp.name + (wp.reloading > 0 ? ' – NABÍJAM' : ''));
      if (!wp.item && !wp.melee) this.set('wammo', this.el.wammo, 'innerHTML', '∞');
      this.set('vehvis', this.el.veh, 'className', 'shadowtxt hidden');
      this.set('vehhpvis', this.el.vehhp, 'className', 'shadowtxt hidden');
    } else {
      this.set('wvis', this.el.weapon.style, 'display', 'none');
      const groundVehicle = v.type === 'car' || v.type === 'tank';
      // vrtuľníky: bez panelu údajov (rýchlosť ukáže tachometer), extra funkcie sú v návode dole v strede
      const noPanel = groundVehicle || v.type === 'heli' || v.type === 'attack';
      this.set('vehvis', this.el.veh, 'className', noPanel ? 'shadowtxt hidden' : 'shadowtxt');
      if (!noPanel) {
        this.vehT = (this.vehT || 0) - dt;
        if (this.vehT <= 0 || this.infoVehicle !== v) {
          this.infoVehicle=v;
          this.vehT=.1;
          this.set('vehInfo', this.el.veh, 'innerHTML', v.hudInfo());
        }
      }
      this.set('vehhpvis', this.el.vehhp, 'className', 'shadowtxt');
      const hp = v.health / v.maxHealth;
      if (this.condition !== hp) {
        this.condition=hp;
        this.conditionBar.style.width=hp*100+'%';
        this.conditionBar.style.background=hp>.5?'#6fdc5c':hp>.2?'#f5c542':'#ff4a3a';
      }
    }
    this.drawOverlay(dt);
  }
  project(pos, out) {
    const pv = this._pv || (this._pv = new THREE.Vector3());
    pv.copy(pos).project(game.camera);
    if (pv.z > 1 || pv.z < -1) return null;
    out.x = (pv.x * 0.5 + 0.5) * this.overlay.width; out.y = (-pv.y * 0.5 + 0.5) * this.overlay.height;
    return out;
  }
  drawOverlay(dt) {
    const ctx = this.ctx, W = this.overlay.width, H = this.overlay.height;
    ctx.clearRect(0, 0, W, H);
    const p = game.player, v = p.inVehicle;
    let lockState = 0;
    // varovanie pred strelou
    let incoming = !!MP.incoming;
    for (const m of game.projectiles.missiles) if (m.target && (m.target === v || m.target === p) && !m.dead) incoming = true;
    if (v && !v.destroyed) {
      if (v.type === 'jet') lockState = this.drawJetHUD(ctx, v, W, H);
      else if (v.type === 'tank') { if (game.cameraRig.scope) this.drawTankScope(ctx, v, W, H); else this.drawTankHUD(ctx, v); }
      else if (v.type === 'heli' || v.type === 'attack') {
        this.drawHeliHUD(ctx,v,W,H);
        if(v.weaponIndex!==0 && !v.hasGuidance){
          const point={};
          if(this.project(v.sightPoint(_v3),point)){
            ctx.strokeStyle='#7dff9a';ctx.strokeRect(point.x-6,point.y-6,12,12);
          }
        }
        lockState=this.drawLock(ctx,v);
      }
      if(v.weapons&&!(v.type==='tank'&&game.cameraRig.scope)){
        // po prepnutí na 1 s obyčajný text pri zameriavači, pri nabíjaní čas pod ním (v periskope má vlastný údaj)
        const shown=game.time-(v.weaponShownAt??-9), wait=v.reloadLeft;
        ctx.save();ctx.textAlign='center';ctx.shadowColor='rgba(0,0,0,.8)';ctx.shadowOffsetX=1;ctx.shadowOffsetY=1;ctx.shadowBlur=0;
        if(shown>=0&&shown<1){
          ctx.globalAlpha=Math.min(1,(1-shown)*4);ctx.font='16px Segoe UI, Arial, sans-serif';ctx.fillStyle='#fff';
          ctx.fillText(v.weaponLabel,W/2,H/2+46);ctx.globalAlpha=1;
        }
        if(wait>0){ctx.font='13px Segoe UI, Arial, sans-serif';ctx.fillStyle='rgba(255,255,255,.75)';ctx.fillText('nabíjam '+(Math.ceil(wait*10)/10).toFixed(1)+' s',W/2,H/2+66);}
        ctx.restore();
      }
    }
    if (incoming) {
      lockState = 3;
      if (Math.floor(game.time * 4) % 2 === 0) { ctx.fillStyle = '#ff3b2f'; ctx.font = 'bold 28px Segoe UI, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('⚠ RAKETA! [X] RUŠIČKY ⚠', W / 2, H * 0.3); }
    }
    game.audio.setLockTone(lockState, dt);
  }
  // periskop tanku: tmavý okraj okolo priezoru, jemný kríž, stupnica vzdialenosti, diaľkomer
  drawTankScope(ctx, t, W, H) {
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.47, rig = game.cameraRig;
    ctx.save();
    ctx.fillStyle = '#050607'; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(cx, cy, R, 0, Math.PI * 2, true); ctx.fill();
    const vg = ctx.createRadialGradient(cx, cy, R * 0.72, cx, cy, R); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.85)');
    ctx.fillStyle = vg; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    // pixely na radián pri aktuálnom FOV
    const k = (H / 2) / Math.tan(game.camera.fov * DEG / 2), mil = k / 1000;
    const ink = 'rgba(12,14,12,0.92)', glow = 'rgba(235,240,230,0.55)';
    const line = (x1, y1, x2, y2, w) => { ctx.lineWidth = w + 2; ctx.strokeStyle = glow; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.lineWidth = w; ctx.strokeStyle = ink; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
    // vodorovná čiara s medzerou a značky po 5 mil
    line(cx - R * 0.9, cy, cx - 14, cy, 1.6); line(cx + 14, cy, cx + R * 0.9, cy, 1.6);
    for (let m = 5; m * mil < R * 0.85; m += 5) { const h = m % 10 === 0 ? 9 : 5; line(cx - m * mil, cy - h, cx - m * mil, cy, 1.2); line(cx + m * mil, cy - h, cx + m * mil, cy, 1.2); }
    // stredová krokva
    line(cx - 9, cy + 9, cx, cy, 1.6); line(cx, cy, cx + 9, cy + 9, 1.6);
    line(cx, cy + 16, cx, cy + R * 0.9, 1.4);
    // stupnica vzdialenosti: pokles granátu bez korekcie pre 400–2000 m (stovky metrov)
    ctx.font = '12px Consolas, monospace'; ctx.textAlign = 'left';
    for (const r of [400, 800, 1200, 1600, 2000]) {
      const drop = Math.asin(Math.min(1, GRAVITY * r / (TANK_SHELL_SPEED * TANK_SHELL_SPEED))) / 2, y = cy + Math.tan(drop) * k;
      if (y > cy + R * 0.85) break;
      line(cx - 7, y, cx + 7, y, 1.2); ctx.fillStyle = glow; ctx.fillText(String(r / 100), cx + 11, y + 4); ctx.fillStyle = ink; ctx.fillText(String(r / 100), cx + 10, y + 3);
    }
    // diaľkomer a stav nabitia
    const dist = rig.aimPoint.distanceTo(game.camera.position), ready = t.weaponIndex !== 1 || t.reload <= 0;
    ctx.font = 'bold 15px Consolas, monospace'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(cx - 62, cy + R * 0.62 - 15, 124, 42);
    ctx.fillStyle = '#e8ede4'; ctx.fillText(`${Math.round(dist)} m`, cx, cy + R * 0.62 + 2);
    ctx.font = '12px Consolas, monospace'; ctx.fillStyle = ready ? '#9fe8a8' : '#ffcd70';
    ctx.fillText(t.weaponIndex === 1 ? (ready ? 'KANÓN PRIPRAVENÝ' : 'NABÍJAM ' + Math.max(0, t.reload).toFixed(1) + ' s') : 'GUĽOMET', cx, cy + R * 0.62 + 20);
    // kam práve mieri hlaveň (kým sa veža dotáča)
    const o = {};
    if (t.weaponIndex === 1 && t.hasImpact && this.project(t.impact, o) && Math.hypot(o.x - cx, o.y - cy) > 8 && Math.hypot(o.x - cx, o.y - cy) < R) { ctx.strokeStyle = '#ffcd70'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(o.x, o.y, 6, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }
  drawTankHUD(ctx, t) {
    const o = {};
    if (t.weaponIndex===1 && t.hasImpact && this.project(t.impact, o)) {
      ctx.strokeStyle = t.reload <= 0 ? '#7dff9a' : '#ffcc55'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(o.x, o.y, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(o.x - 16, o.y); ctx.lineTo(o.x - 5, o.y); ctx.moveTo(o.x + 5, o.y); ctx.lineTo(o.x + 16, o.y); ctx.moveTo(o.x, o.y + 5); ctx.lineTo(o.x, o.y + 16); ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle; ctx.font = '13px Segoe UI, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(`${Math.round(t.impact.distanceTo(t.renderPos))} m`, o.x + 14, o.y - 8);
      // oblúk nabíjania
      const rl = clamp(1 - t.reload / 3, 0, 1);
      ctx.beginPath(); ctx.arc(o.x, o.y, 22, -Math.PI / 2, -Math.PI / 2 + rl * Math.PI * 2); ctx.stroke();
    }
    // smer hlavne
    const mp = t.muzzle.getWorldPosition(_v1);
    const far = _v2.set(0, 0, -1).applyQuaternion(t.muzzle.getWorldQuaternion(_q1)).multiplyScalar(300).add(mp);
    if (this.project(far, o)) { ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.strokeRect(o.x - 5, o.y - 5, 10, 10); }
  }
  drawHeliHUD(ctx, h, W, H) {
    // krátky návod k funkciám navyše, obyčajný text dole v strede (údaje o lete netreba – rýchlosť ukáže tachometer)
    const parts = [];
    if (h.variant === 'heli') {
      const st = {stowed:'vypnutý',lowering:'hľadá auto',retracting:'navíja',hooked:'drží'}[h.winch];
      parts.push(`T magnet: ${st}`);
      if (h.winch !== 'stowed') parts.push('J/K lano');
      parts.push('B kamera pod trupom');
      if (h.cargo) parts.push(`náklad: ${h.cargo.name}`);
    }
    parts.push(`X rušičky (${h.flares})`);
    ctx.save(); ctx.font = '14px Segoe UI, Arial, sans-serif'; ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowOffsetX = 1; ctx.shadowOffsetY = 1; ctx.fillStyle = 'rgba(255,255,255,.88)';
    ctx.fillText(parts.join('   ·   '), W / 2, H - 66); ctx.restore();
    if (h.camMode === 'cargo') {
      ctx.save();
      ctx.fillStyle = '#d7faee'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
      ctx.fillText('BYVOL   /   KAMERA POD TRUPOM   ↑', W/2, 46);
      ctx.strokeStyle = '#d7faee'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(W/2,H/2,16,0,Math.PI*2); ctx.stroke();
      ctx.restore();
    }
    if (h.hookMesh && h.hookMesh.visible) {
      const target = !h.cargo && h.winch==='lowering' && h.nearestCargo(32);
      const roof = {};
      if (target && this.project(target.hookPoint(_v3,true),roof)) {
        ctx.strokeStyle = '#73eaff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(roof.x,roof.y,17,0,Math.PI*2); ctx.stroke();
      }
      const o = {};
      if (this.project(h.hookMesh.position, o)) { ctx.strokeStyle = h.cargo ? '#7dff9a' : '#ffcc55'; ctx.lineWidth = 2; ctx.strokeRect(o.x - 10, o.y - 10, 20, 20); }
    }
    if (h.cockpitHint !== false && h.camMode === 'cockpit') { ctx.strokeStyle = 'rgba(125,255,154,0.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(W / 2, H / 2, 6, 0, Math.PI * 2); ctx.stroke(); }
  }
  drawJetHUD(ctx, j, W, H) {
    const col = '#7dff9a';
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.6; ctx.font = '14px Consolas, monospace';
    const cam = game.camera;
    const q = j.renderQuat;
    const fwd = _v1.set(0, 0, -1).applyQuaternion(q);
    const o = {};
    // os lietadla
    const nose = j.sightPoint(_v2);
    let bx = W / 2, by = H / 2;
    if (this.project(nose, o)) {
      bx = o.x; by = o.y;
      ctx.beginPath(); ctx.moveTo(bx - 22, by); ctx.lineTo(bx - 10, by); ctx.lineTo(bx - 5, by + 7); ctx.lineTo(bx, by); ctx.lineTo(bx + 5, by + 7); ctx.lineTo(bx + 10, by); ctx.lineTo(bx + 22, by); ctx.stroke();
    }
    // vektor letu
    const vel = tv(j.body.velocity, _v3);
    if (vel.length() > 5) {
      const fp = _v4.copy(j.renderPos).addScaledVector(vel.normalize(), 2000);
      if (this.project(fp, o)) {
        ctx.beginPath(); ctx.arc(o.x, o.y, 7, 0, Math.PI * 2); ctx.moveTo(o.x - 7, o.y); ctx.lineTo(o.x - 17, o.y); ctx.moveTo(o.x + 7, o.y); ctx.lineTo(o.x + 17, o.y); ctx.moveTo(o.x, o.y - 7); ctx.lineTo(o.x, o.y - 13); ctx.stroke();
      }
    }
    // rebríček sklonu
    const fh = _v3.copy(fwd); fh.y = 0;
    if (fh.lengthSq() < 1e-4) fh.set(0, 0, -1).applyQuaternion(q).setY(0);
    fh.normalize();
    const rh = _v4.set(-fh.z, 0, fh.x);
    const cp = cam.position;
    ctx.save();
    ctx.beginPath(); ctx.rect(W / 2 - 260, H / 2 - 230, 520, 460); ctx.clip();
    for (let deg = -80; deg <= 80; deg += 10) {
      const th = deg * DEG;
      const dir = _v5.copy(fh).multiplyScalar(Math.cos(th)); dir.y = Math.sin(th);
      const c0 = dir.clone().multiplyScalar(1000).add(cp);
      const half = deg === 0 ? 260 : 90;
      const pA = c0.clone().addScaledVector(rh, half), pB = c0.clone().addScaledVector(rh, -half);
      const a = {}, b = {};
      if (!this.project(pA, a) || !this.project(pB, b)) continue;
      ctx.setLineDash(deg < 0 ? [8, 6] : []);
      ctx.beginPath();
      if (deg === 0) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
      else {
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        ctx.moveTo(a.x, a.y); ctx.lineTo(lerp(a.x, mx, 0.6), lerp(a.y, my, 0.6));
        ctx.moveTo(b.x, b.y); ctx.lineTo(lerp(b.x, mx, 0.6), lerp(b.y, my, 0.6));
        ctx.fillText(String(deg), b.x + 6, b.y + 5);
      }
      ctx.stroke();
    }
    ctx.restore(); ctx.setLineDash([]);
    // údaje
    const alt = Math.round(j.body.position.y);
    const vs = j.body.velocity.y;
    ctx.textAlign = 'left'; ctx.font = 'bold 20px Consolas, monospace';
    ctx.strokeRect(W / 2 + 230, H / 2 - 16, 100, 30); ctx.fillText(String(alt), W / 2 + 238, H / 2 + 7);
    ctx.font = '13px Consolas, monospace'; ctx.fillText('m', W / 2 + 238, H / 2 + 32); ctx.fillText(`VS ${vs >= 0 ? '+' : ''}${vs.toFixed(0)} m/s`, W / 2 + 238, H / 2 + 48);
    ctx.textAlign = 'left'; ctx.font = '15px Consolas, monospace';
    const lx = W / 2 - 330, ly = H / 2 + 110;
    ctx.fillText(`G   ${j.gLoad.toFixed(1)}`, lx, ly);
    ctx.fillText(`α   ${(j.alpha / DEG).toFixed(1)}°`, lx, ly + 20);
    ctx.fillText(`PLYN ${Math.round(j.throttle * 100)}%${j.throttle > 0.9 ? ' PS' : ''}`, lx, ly + 40);
    ctx.fillText(`POD ${j.gearPos > 0.98 ? 'VON' : j.gearPos < 0.02 ? 'ZAS' : '...'}  KL ${Math.round(j.flaps * 100)}%`, lx, ly + 60);
    ctx.textAlign = 'right';
    const rx = W / 2 + 330;
    if(j.occupants===2)ctx.fillText(j.passenger?(j.locked?'STRELEC · ZAMERANÉ':'STRELEC'):'PILOT · LET',rx,ly);
    ctx.fillText(j.weaponLabel.toUpperCase()+' ∞',rx,ly+20); ctx.fillText(`RUŠIČKY ${j.flares}`, rx, ly + 40);
    // kurz
    const hdg = ((Math.atan2(fwd.x, -fwd.z) / DEG) + 360) % 360;
    ctx.textAlign = 'center'; ctx.font = 'bold 16px Consolas, monospace';
    ctx.strokeRect(W / 2 - 30, H / 2 - 250, 60, 24); ctx.fillText(String(Math.round(hdg)).padStart(3, '0'), W / 2, H / 2 - 232);
    ctx.font = '12px Consolas, monospace';
    for (let d = -30; d <= 30; d += 10) {
      const hv = Math.round((hdg + d) / 10) * 10; const off = (hv - hdg) * 6;
      if (Math.abs(off) > 190) continue;
      ctx.beginPath(); ctx.moveTo(W / 2 + off, H / 2 - 222); ctx.lineTo(W / 2 + off, H / 2 - 214); ctx.stroke();
      ctx.fillText(String(((hv % 360) + 360) % 360 / 10 | 0), W / 2 + off, H / 2 - 200);
    }
    // knipel (myš)
    if (j.camMode==='cockpit' && game.settings.mouseFlight) {
      const sx = W / 2 + j.stick.r * 60, sy = H / 2 + 150 - j.stick.p * 60;
      ctx.strokeStyle = 'rgba(125,255,154,0.35)'; ctx.strokeRect(W / 2 - 60, H / 2 + 90, 120, 120);
      ctx.beginPath(); ctx.arc(sx, sy, 5, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = col;
    }
    // varovania
    ctx.textAlign = 'center'; ctx.font = 'bold 26px Segoe UI, sans-serif';
    const blink = Math.floor(game.time * 3) % 2 === 0;
    let warnY = H / 2 + 95;
    if (j.stalled && j.airborne && blink) { ctx.fillStyle = '#ff3b2f'; ctx.fillText('PÁD – STALL', W / 2, warnY); warnY += 32; game.audio.ui(380, 0.05, 'square', 0.03); }
    const agl = j.body.position.y;
    if (j.airborne && agl < 150 && (vs < -4 || (j.gearPos < 0.5 && agl < 60)) && blink) { ctx.fillStyle = '#ffb02f'; ctx.fillText('NÍZKA VÝŠKA', W / 2, warnY); }
    ctx.fillStyle = col;
    return this.drawLock(ctx,j);
  }
  drawLock(ctx,j){
    const o={},col='#7dff9a';
    ctx.textAlign='center';
    let state = 0;
    if (j.guided && j.lockTarget && !j.lockTarget.destroyed) {
      const tp = j.lockTarget.getAimPos(_v5);
      if (this.project(tp, o)) {
        const d = tp.distanceTo(j.renderPos);
        if (j.locked) {
          state = 2; ctx.strokeStyle = '#ff4a3a'; ctx.lineWidth = 2.5;
          ctx.strokeRect(o.x - 18, o.y - 18, 36, 36); ctx.beginPath(); ctx.arc(o.x, o.y, 26, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#ff4a3a'; ctx.font = 'bold 15px Consolas, monospace'; ctx.fillText('ZAMERANÉ', o.x, o.y - 32);
        } else {
          state = 1; const s = 40 - clamp(j.lockTime / 1.5, 0, 1) * 22;
          ctx.strokeStyle = col; ctx.setLineDash([5, 4]); ctx.strokeRect(o.x - s, o.y - s, s * 2, s * 2); ctx.setLineDash([]);
        }
        ctx.font = '12px Consolas, monospace'; ctx.fillStyle = ctx.strokeStyle; ctx.fillText(`${(d / 1000).toFixed(1)} km`, o.x, o.y + 38);
      }
    }
    return state;
  }
}

// =====================================================================
//  MINIMAPA
// =====================================================================
// farby minimapy (nočná paleta hry)
const MM_COL = { bg: '#1c2127', out: '#07090b', green: '#1f2b20', water: '#24506e', bld: '#363d46', foot: '#4a525c', minor: '#8d959f', major: '#d4d9de', rail: '#4c4640', border: '#9fe8ff', route: '#2fe0c8' };
class Minimap {
  constructor(base) {
    this.cv = document.getElementById('minimap');
    this.ctx = this.cv.getContext('2d');
    // predkreslená mapa základne (1 px = 1 m)
    const m = 120;
    this.ox = BASE.minX - m; this.oz = BASE.minZ - m;
    const c = document.createElement('canvas');
    c.width = BASE.maxX - BASE.minX + m * 2; c.height = BASE.maxZ - BASE.minZ + m * 2;
    const g = c.getContext('2d');
    g.translate(-this.ox, -this.oz);
    const colors = this.colors = { truck: '#55603a', runway: '#5d5f60', taxi: '#4a4c4e', apron: '#8e8c86', road: '#4b4c4f', yard: '#55565a', building: '#c9b98f', hangar: '#9aa3a8', container: '#b0623f', tower: '#d6c48c', tank: '#e8e6e0', wall: '#a8956a', helipad: '#3d4044', aircraft: '#d8dce2' };
    g.fillStyle = 'rgba(70,90,50,0.35)'; g.fillRect(BASE.minX, BASE.minZ, BASE.maxX - BASE.minX, BASE.maxZ - BASE.minZ);
    const order = ['yard', 'apron', 'road', 'taxi', 'runway', 'helipad', 'wall', 'container', 'truck', 'tank', 'tower', 'building', 'hangar', 'aircraft'];
    this.outer = base.outerShapes || [];
    for (const type of order) for (const s of base.mapShapes) {
      if (s.type !== type) continue;
      g.save(); g.translate(s.x, s.z); g.rotate(-s.rot);
      g.fillStyle = colors[type];
      if (type === 'tank') { g.beginPath(); g.arc(0, 0, s.sx / 2, 0, Math.PI * 2); g.fill(); }
      else g.fillRect(-s.sx / 2, -s.sz / 2, s.sx, Math.max(s.sz, 1.5));
      if (type === 'helipad') { g.fillStyle = '#fff'; g.font = 'bold 18px Arial'; g.textAlign = 'center'; g.fillText('H', 0, 7); }
      g.restore();
    }
    // stredová čiara dráhy
    g.strokeStyle = '#ddd'; g.lineWidth = 1.5; g.setLineDash([20, 15]); g.beginPath(); g.moveTo(RUNWAY.x0, RUNWAY.z); g.lineTo(RUNWAY.x1, RUNWAY.z); g.stroke(); g.setLineDash([]);
    g.strokeStyle = '#d8d8d0'; g.lineWidth = 3; g.strokeRect(BASE.minX, BASE.minZ, BASE.maxX - BASE.minX, BASE.maxZ - BASE.minZ);
    g.fillStyle = '#2a2'; g.fillRect(GATE_W.x - 3, GATE_W.z - 10, 6, 20);
    this.baseImg = c;
    this.zoom = 1;
  }
  draw() {
    const g = this.ctx, S = 200, R = 100;
    const p = game.player, v = p.inVehicle;
    const fp = game.focusPos;
    const ax = game.world.absX(fp.x), az = game.world.absZ(fp.z);
    const sp = v ? v.speed : Math.hypot(p.body.velocity.x, p.body.velocity.z);
    let target = clamp(1.3 / (1 + sp / 18), 0.07, 1.3);
    if (v && (v.type === 'jet')) target = Math.min(target, 0.12);
    if (v && (v.type === 'heli' || v.type === 'attack')) target = Math.min(target, 0.35);
    this.zoom = lerp(this.zoom, target, 0.05);
    const z = this.zoom;
    const cf = game.camera.getWorldDirection(_v1);
    const yaw = Math.atan2(-cf.x, -cf.z);
    const k2 = this.cv.width / S; g.setTransform(k2, 0, 0, k2, 0, 0); // ostrá mapa na väčšom plátne (súradnice ostávajú 200 × 200)
    g.save();
    g.clearRect(0, 0, S, S);
    g.fillStyle = MM_COL.bg; g.fillRect(0, 0, S, S);
    g.translate(R, R); g.rotate(yaw); g.scale(z, z); g.translate(-ax, -az);
    // mriežka 500 m pre orientáciu
    const span = R / z * 1.5;
    g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 1 / z;
    const gx0 = Math.floor((ax - span) / 500) * 500, gz0 = Math.floor((az - span) / 500) * 500;
    g.beginPath();
    for (let x = gx0; x < ax + span; x += 500) { g.moveTo(x, az - span); g.lineTo(x, az + span); }
    for (let zz = gz0; zz < az + span; zz += 500) { g.moveTo(ax - span, zz); g.lineTo(ax + span, zz); }
    g.stroke();
    // prístupová cesta von zo základne
    if(this.borderPath){
      g.fillStyle=MM_COL.out;g.fillRect(ax-span,az-span,2*span,2*span);
      g.clip(this.borderPath);
      g.fillStyle=MM_COL.bg;g.fillRect(ax-span,az-span,2*span,2*span);
    }
    this.drawCity && this.drawCity(g, ax, az, span, z);
    this.drawRoute && this.drawRoute(g, z);
    for (const s of this.outer) {
      if (Math.abs(s.x - ax) > span + s.sx + s.sz || Math.abs(s.z - az) > span + s.sx + s.sz) continue;
      g.save(); g.translate(s.x, s.z); g.rotate(-s.rot); g.fillStyle = this.colors[s.type] || '#888'; g.fillRect(-s.sx / 2, -s.sz / 2, s.sx, s.sz); g.restore();
    }
    g.drawImage(this.baseImg, this.ox, this.oz);
    // vozidlá
    for (const veh of game.vehicles) {
      if (veh === v) continue;
      const vx = game.world.absX(veh.renderPos.x), vz = game.world.absZ(veh.renderPos.z);
      if ((vx-ax)**2 + (vz-az)**2 > (110/z)**2) continue;
      const f = veh.forward(_v2);
      g.save(); g.translate(vx, vz); g.rotate(Math.atan2(f.x, -f.z));
      const sc = 1 / z;
      g.fillStyle = veh.destroyed ? '#333' : veh.ai ? '#ff3b2f' : '#e8e2b0';
      const s = veh.ai ? 6 : 4.5;
      g.beginPath(); g.moveTo(0, -s * sc); g.lineTo(s * 0.7 * sc, s * 0.8 * sc); g.lineTo(-s * 0.7 * sc, s * 0.8 * sc); g.closePath(); g.fill();
      g.restore();
    }
    // nepriatelia
    g.fillStyle = '#d8d8d0';
    for (const c of game.civilians) { if (c.dead || c.frozen) continue; g.beginPath(); g.arc(game.world.absX(c.renderPos.x), game.world.absZ(c.renderPos.z), 1.8 / z, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#ff3b2f';
    for (const s of game.soldiers) {
      if (s.dead) continue;
      const sx = game.world.absX(s.renderPos.x), sz = game.world.absZ(s.renderPos.z);
      g.beginPath(); g.arc(sx, sz, 2.6 / z, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    // AI jednotky mimo dosahu – na okraji
    g.save(); g.translate(R, R);
    for (const u of game.wanted.units) {
      if (u.v.destroyed) continue;
      const dx = (game.world.absX(u.v.renderPos.x) - ax), dz = (game.world.absZ(u.v.renderPos.z) - az);
      const c = Math.cos(yaw), s = Math.sin(yaw);
      let x = (dx * c - dz * s) * z, y = (dx * s + dz * c) * z;
      const d = Math.max(Math.abs(x), Math.abs(y));
      if (d > R - 8) { x *= (R - 8) / d; y *= (R - 8) / d; g.fillStyle = '#ff3b2f'; g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); }
    }
    // cieľ navigácie (na okraji, ak je ďaleko)
    if (game.waypoint) {
      const dx = game.waypoint.x - ax, dz = game.waypoint.z - az, c = Math.cos(yaw), s = Math.sin(yaw);
      let x = (dx * c - dz * s) * z, y = (dx * s + dz * c) * z; const d = Math.max(Math.abs(x), Math.abs(y) * 1.15);
      if (d > R - 10) { x *= (R - 10) / d; y *= (R - 10) / d; }
      // značka cieľa: kosoštvorec s vlajočkou (vlastný symbol)
      g.save(); g.translate(x, y); g.fillStyle = MM_COL.route; g.strokeStyle = '#0b1214'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(0, -7); g.lineTo(6, 0); g.lineTo(0, 7); g.lineTo(-6, 0); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#0b1214'; g.fillRect(-1, -3.5, 1.4, 6); g.beginPath(); g.moveTo(0.4, -3.5); g.lineTo(3.4, -2.2); g.lineTo(0.4, -0.9); g.fill(); g.restore();
    }
    // hráč – šípka
    const pf = v ? v.forward(_v2) : _v2.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
    const pyaw = Math.atan2(-pf.x, -pf.z);
    g.rotate(yaw - pyaw);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(0, 3, 9, 9, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f4f7fa'; g.strokeStyle = '#0b1214'; g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = MM_COL.route; g.beginPath(); g.moveTo(0, -6); g.lineTo(3.2, 3.6); g.lineTo(0, 1.6); g.closePath(); g.fill();
    g.restore();
    // značka severu (S) vypnutá na želanie
  }
}

// =====================================================================
//  DYNAMICKÉ REKVIZITY (sudy, debny)
// =====================================================================
class Prop {
  constructor(def) {
    this.def = def;
    this.mesh = new THREE.Mesh(def.geo, def.mat); this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    game.scene.add(this.mesh);
    const isB = def.type === 'barrel';
    const b = new CANNON.Body({ mass: isB ? 60 : 90, material: game.pmat.prop, collisionFilterGroup: CG.PROP, collisionFilterMask: MASK_ALL, allowSleep: true, sleepSpeedLimit: 0.2, sleepTimeLimit: 1 });
    b.addShape(isB ? new CANNON.Cylinder(0.32, 0.32, 0.95, 10) : new CANNON.Box(new CANNON.Vec3(0.55, 0.55, 0.55)));
    b.position.set(game.world.localX(def.ax), isB ? 0.48 : 0.56, game.world.localZ(def.az));
    b.linearDamping = 0.05; b.angularDamping = 0.1;
    b.userData = { kind: 'prop', entity: this };
    game.physics.addBody(b);
    this.body = b;
    this.explosive = !!def.explosive;
    this.health = 40;
    this.prevPos = new THREE.Vector3().copy(b.position); this.prevQuat = new THREE.Quaternion();
    this.sync(1);
  }
  damage(a) {
    if (!this.explosive || this.health <= 0) return;
    this.health -= a;
    if (this.health <= 0) {
      const p = tv(this.body.position, new THREE.Vector3());
      this.body.position.y = -50; this.mesh.visible = false; this.body.sleep();
      secondaryRound(p,true);
      setTimeout(() => game.explode(p, { radius: 7, damage: 160, impulse: 9000, team: 'neutral', size: 0.9 }), 60);
      this.respawnAt = game.time + 90;
    }
  }
  syncPrev() { const p = this.body.position, q = this.body.quaternion; this.prevPos.set(p.x, p.y, p.z); this.prevQuat.set(q.x, q.y, q.z, q.w); }
  sync(alpha) {
    const p = this.body.position, q = this.body.quaternion;
    this.mesh.position.set(lerp(this.prevPos.x, p.x, alpha), lerp(this.prevPos.y, p.y, alpha), lerp(this.prevPos.z, p.z, alpha));
    this.mesh.quaternion.copy(this.prevQuat).slerp(_q1.set(q.x, q.y, q.z, q.w), alpha);
    if (this.respawnAt && game.time > this.respawnAt) this.reset();
  }
  reset() {
    this.respawnAt = 0; this.health = 40; this.mesh.visible = true;
    const b = this.body;
    b.position.set(game.world.localX(this.def.ax), this.def.type === 'barrel' ? 0.48 : 0.56, game.world.localZ(this.def.az));
    b.quaternion.set(0, 0, 0, 1); b.velocity.setZero(); b.angularVelocity.setZero(); b.wakeUp();
    this.syncPrev();
  }
  shift(dx, dz) { this.prevPos.x += dx; this.prevPos.z += dz; }
}

// =====================================================================
//  HRA – inicializácia, slučka, vstupy, menu
// =====================================================================
class Game {
  constructor() { game = this; }
  // postupné načítanie s percentami (prehliadač medzi krokmi prekreslí ukazovateľ)
  async boot(prog) {
    game = this;
    this.settings = new Settings();
    this.canvas = document.getElementById('game');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: !!this.settings.msaa, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.88;
    this.renderer.shadowMap.enabled = false;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyResolution();
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 9000);
    this.setupPost();
    this.time = 0; this.started = false; this.paused = false; this.overlay = null;
    this.god = false;
    // fyzika
    const w = new CANNON.World({ solver: new ContactSolver(), gravity: new CANNON.Vec3(0, -GRAVITY, 0) });
    w.broadphase = new HashBroadphase(w); // mriežka 8 m (097z_perf.js) namiesto SAP – páry aj lúče len v okolí
    installMovingStep(w);
    w.collisionMatrix = new FastCollisionMatrix(); w.collisionMatrixPrevious = new FastCollisionMatrix();
    w.allowSleep = true;
    w.solver.iterations = 8;
    w.defaultContactMaterial.friction = 0.35;
    w.defaultContactMaterial.restitution = 0.05;
    w.defaultContactMaterial.contactEquationStiffness = 5e7;
    w.defaultContactMaterial.contactEquationRelaxation = 3;
    this.physics = w;
    this.pmat = { rolling: new CANNON.Material('rolling'), ground: new CANNON.Material('ground'), static: new CANNON.Material('static'), char: new CANNON.Material('char'), vehicle: new CANNON.Material('vehicle'), prop: new CANNON.Material('prop') };
    const cm = (a, b, f, r) => w.addContactMaterial(new CANNON.ContactMaterial(this.pmat[a], this.pmat[b], { friction: f, restitution: r, contactEquationStiffness: 5e7, contactEquationRelaxation: 3 }));
    cm('char', 'ground', 0, 0); cm('char', 'static', 0, 0); cm('char', 'vehicle', 0.05, 0); cm('char', 'prop', 0.1, 0); cm('char', 'char', 0, 0);
    // Pozdĺžne aj bočné trenie podvozka riadi vrtuľník, nezávisle od počtu kontaktov.
    cm('rolling', 'ground', 0, 0); cm('rolling', 'static', 0, 0);
    cm('vehicle', 'ground', 0.55, 0.02); cm('vehicle', 'static', 0.25, 0.05); cm('vehicle', 'vehicle', 0.3, 0.05); cm('vehicle', 'prop', 0.3, 0.1);
    cm('prop', 'ground', 0.5, 0.15); cm('prop', 'static', 0.4, 0.1); cm('prop', 'prop', 0.4, 0.1);
    this.input = new Input(this.canvas);
    this.audio = new AudioManager();
    this.characters = []; this.vehicles = []; this.soldiers = []; this.ais = []; this.props = [];
    this.focusPos = new THREE.Vector3();
    buildMaterials();
    buildMaterials2();
    await prog(12, 'Svet a obloha');
    this.world = new World(this.scene, this.physics);
    await prog(14, 'Letisko a základňa');
    if (typeof City !== 'undefined') City.deferBuild = true; // mesto sa stavia po krokoch (plynulé percentá)
    this.base = new Base(this.scene, this.physics);
    if (this.base.city && this.base.city.buildAsync) { City.deferBuild = false; await this.base.city.buildAsync(prog, 16, 50); }
    await prog(50, 'Vozidlá a postavy');
    this.effects = new Effects(this.scene);
    this.projectiles = new Projectiles();
    this.wanted = new WantedSystem();
    const SP = DISTRICT_SPAWN;
    this.player = new Player(SP[0], SP[1]);
    this.cameraRig = new CameraRig();
    this.cameraRig.yaw = SP[2] + 1.28;
    for (const s of this.base.spawns) this.vehicles.push(this.makeVehicle(s.type, s.x, s.z, s.rot, true));
    for (const d of this.base.props) this.props.push(new Prop(d));
    this.spawnSoldiers();
    this.hud = new HUD();
    this.minimap = new Minimap(this.base);
    await this.initTown(prog);
    this.acc = 0; this.last = performance.now(); this.fpsT = 0; this.fpsN = 0; this.fps = 60;
    this.playerInRestricted = false;
    this.deathT = 0;
    this.kbPitch = 0; this.kbRoll = 0;
    this.setupUI();
    window.addEventListener('resize', () => this.onResize());
    this.onResize();
    this.focusPos.copy(this.player.body.position);
    // usadenie vozidiel na podvozkoch pred štartom
    for (let i = 0; i < 90; i++) { for (const v of this.vehicles) v.fixedUpdate(FIXED_DT); this.physics.step(FIXED_DT); }
    for (const v of this.vehicles) { v.syncPrev(); v.interpolate(1); if (v.updateWheels) v.updateWheels(); }
    for (const c of this.characters) c.syncPrev();
    for (const pr of this.props) { pr.syncPrev(); pr.sync(1); }
    this.nextFrame=this.loop.bind(this);
    requestAnimationFrame(this.nextFrame);
  }
  makeVehicle(type, ax, az, rot, respawnable) {
    if (type === 'car') return new Car(ax, az, rot, respawnable);
    if (type === 'tank') return new Tank(ax, az, rot, respawnable);
    if (type === 'sedan') return streetCar(ax,az,rot,true,respawnable);
    if (type === 'jet') return new Jet(ax, az, rot, respawnable);
    if (type === 'attack') return new Helicopter(ax, az, rot, respawnable, 'attack');
    return new Helicopter(ax, az, rot, respawnable, 'heli');
  }
  spawnSoldiers() {
    if (!CITY_AI) return;
    for (const s of this.soldiers) s.removeFromWorld();
    this.soldiers.length = 0;
    for (const p of this.base.patrols) for (let i = 0; i < p.n; i++) this.soldiers.push(new Soldier(p, i));
  }
  applyResolution() {
    // Rozlíšenie scény je nezávislé od FPS a veľkosti prvkov HUD.
    // Pri otočení displeja ostane na kratšej strane aspoň 1080 pixelov.
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    const scale = Math.max(devicePixelRatio || 1, 1080 / Math.min(w,h));
    const limit = this.renderer.capabilities.maxTextureSize;
    this.renderer.setDrawingBufferSize(w, h, Math.min(limit / Math.max(w,h), scale + 1e-9));
  }
  onResize() {
    this.applyResolution();
    this.camera.aspect = this.canvas.width / this.canvas.height;
    this.camera.updateProjectionMatrix();
    this.effects.setScale(this.renderer.domElement.height, this.camera.fov);
    if (this.composer) this.composer.setSize(this.canvas.width, this.canvas.height);
    if (this.fxaa) this.fxaa.uniforms.resolution.value.set(1 / this.canvas.width, 1 / this.canvas.height);
    this.hud.resize();
  }
  // --------------------------------------------------------- UI a menu
  setupUI() {
    const $ = (id) => document.getElementById(id);
    const s = this.settings;
    const start = $('start');
    start.addEventListener('click', (e) => {
      // do hry sa vstupuje až po načítaní, tlačidlom „VSTÚPIŤ DO HRY“ (alebo Enter v prezývke)
      if (this.started || !this.ready || !this.loadedUI || !(e.target && e.target.closest && e.target.closest('#startbtn'))) return;
      this.rides=new CityRides(this);
      this.initMultiplayer();
      this.phone = new CityPhone(this);
      this.phone.resume();
      window.dispatchEvent(new Event('city-enter'));
      this.audio.init(s.volume);
      this.audio.setVolume(s.volume);
      this.input.lock();
      start.classList.add('hidden');
      $('hud').classList.remove('hidden');
      this.started = true;
      this.hud.message('Vitaj v Pieščanoch · <b>P</b> Otvoriť mobil', 5);
    });
    // nastavenia
    const sens = $('setSens'), inv = $('setInv'), mf = $('setMouseFly');
    sens.value = s.sens; inv.checked = s.invertY; mf.checked = s.mouseFlight;
    sens.oninput = () => { s.sens = parseFloat(sens.value); s.save(); };
    inv.onchange = () => { s.invertY = inv.checked; s.save(); };
    mf.onchange = () => { s.mouseFlight = mf.checked; s.save(); };
    this.audio.effectsVolume = s.effectsVolume;
    for (const [id, key] of [['setVol','volume'], ['setEffects','effectsVolume'], ['setVoice','voiceVolume']]) {
      const input = $(id), label = $(id + 'Value');
      const display = () => { label.value = Math.round(s[key] * 100) + ' %'; };
      input.value = s[key];
      display();
      input.oninput = () => {
        s[key] = input.valueAsNumber;
        display();
        this.audio.effectsVolume = s.effectsVolume;
        this.audio.setVolume(this.paused ? 0 : s.volume);
        for (const peer of VC.peers.values()) vcMix(peer);
        s.save();
      };
    }
    $('testSound').onclick = () => {
      // Pauza stíši herný mix. Ukážka ide priamo do kompresora.
      const level = s.volume * s.effectsVolume;
      if (level && this.audio.ctx) this.audio.ui(520, .32, 'sine', .24 * level, this.audio.comp);
    };
    const nc = $('setNight'); nc.checked = !!s.night; nc.onchange = () => this.setNight(nc.checked);
    const st = $('setTime'); st.value = String(s.timeH ?? 13); st.oninput = () => this.setTime(parseFloat(st.value), true);
    const tf = $('setTimeFlow'); tf.checked = !!s.timeFlow; tf.onchange = () => { this.timeFlow = s.timeFlow = tf.checked; s.save(); };
    const sw = $('setWeather'); sw.value = s.weather || 'clear'; sw.onchange = () => this.setWeather(sw.value);
    $('btnReset').onclick = () => { this.resetMap(); };
    $('btnResume').onclick = () => { this.input.lock(); };
    $('btnHelp').onclick = () => { this.showHelp(true); };
    $('btnHelpClose').onclick = () => { this.showHelp(false); };
    $('btnFull').onclick = () => {
      const el = document.documentElement;
      const p = el.requestFullscreen ? el.requestFullscreen() : null;
      const after = () => { if (navigator.keyboard && navigator.keyboard.lock) navigator.keyboard.lock().catch(() => {}); this.input.lock(); };
      if (p && p.then) p.then(after).catch(after); else after();
    };
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.canvas;
      if (locked && this.overlay === 'chat') { document.exitPointerLock(); return; }
      if (locked && this.overlay === 'debug' && performance.now() < (this.noLockUntil || 0)) { document.exitPointerLock(); return; }
      if (locked) { $('pause').classList.add('hidden'); this.paused = false; if (this.overlay === 'help') this.showHelp(false, true); this.audio.setVolume(this.settings.volume); }
      else if (this.started && !this.overlay) { this.paused = true; $('pause').classList.remove('hidden'); this.audio.setVolume(0); }
    });
    this.canvas.addEventListener('click', () => { if (this.started && !this.input.locked && !this.paused && this.overlay !== 'chat') this.input.lock(); });
    // klávesy, keď je hra pozastavená (pointer lock uvoľnený)
    window.addEventListener('keydown', (e) => {
      if (!this.started || (this.input.locked && !this.paused)) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return; // písanie v chate
      if (e.code === 'KeyH') { e.preventDefault(); this.showHelp(this.overlay !== 'help'); }
      if (e.code === 'F9') { e.preventDefault(); this.resetMap(); }
      if (e.code === 'KeyM' && (this.overlay === 'map' || !this.overlay)) { e.preventDefault(); this.toggleMap(); }
      if (e.code === 'Escape' && this.overlay === 'map') this.toggleMap(false);
      if (e.code === 'Escape' && this.overlay === 'help') this.showHelp(false);
    });
  }
  showHelp(on, keepLock) {
    const el = document.getElementById('help');
    if (on) {
      if (this.overlay === 'debug') this.toggleDebug(true);
      this.overlay = 'help'; el.classList.remove('hidden'); document.getElementById('pause').classList.add('hidden'); this.paused = true; this.audio.setVolume(0); if (this.input.locked) document.exitPointerLock();
    } else { el.classList.add('hidden'); this.overlay = null; if (!keepLock) this.afterOverlayClosed(); }
  }
  // po zatvorení panelu: ak sa myš nepodarí zamknúť, ukáž menu pauzy (hra nikdy neostane „zamrznutá“ bez menu)
  afterOverlayClosed() {
    if (this.input.locked) { this.paused = false; document.getElementById('pause').classList.add('hidden'); this.audio.setVolume(this.settings.volume); return; }
    this.paused = true; this.audio.setVolume(0);
    document.getElementById('pause').classList.remove('hidden');
    this.input.lock();
  }
  toggleDebug(silent) {
    const el = document.getElementById('debug');
    const on = el.classList.contains('hidden') && !silent;
    el.classList.toggle('hidden', !on);
    document.getElementById('fps').classList.toggle('hidden', !on);
    this.debugOpen = on;
    if (on) {
      // debug beží aj s uvoľnenou myšou (aby sa dalo klikať), hra pokračuje
      if (this.overlay === 'help') { document.getElementById('help').classList.add('hidden'); }
      this.overlay = 'debug'; this.paused = false; this.audio.setVolume(this.settings.volume);
      this.noLockUntil = performance.now() + 1500; // oneskorený starší požiadavok na zámok myši sa zruší
      document.getElementById('pause').classList.add('hidden');
      if (this.input.locked) document.exitPointerLock();
    } else if (!silent) { this.overlay = null; this.afterOverlayClosed(); }
    else this.overlay = null;
  }
  debugSpawn(type) {
    const f = this.camera.getWorldDirection(_v1); f.y = 0; f.normalize();
    const dist = type === 'jet' ? 22 : type === 'heli' ? 20 : 12;
    const p = _v2.copy(this.focusPos).addScaledVector(f, dist);
    const rot = Math.atan2(-f.x, -f.z);
    const v = this.makeVehicle(type, this.world.absX(p.x), this.world.absZ(p.z), rot, false);
    this.vehicles.push(v);
    this.hud.message(`Vytvorené: ${v.name}`, 1.5);
  }
  debugTeleport(where) {
    const p = this.player;
    const v = p.inVehicle;
    const setPos = (x, y, z) => {
      const b = v ? v.body : p.body;
      b.position.set(x, y, z); b.velocity.setZero(); b.angularVelocity.setZero();
      if (v) { v.syncPrev(); } else p.syncPrev();
    };
    if (where === 'runway') setPos(this.world.localX(RUNWAY.x0 + 80), 1.5, this.world.localZ(RUNWAY.z + 30));
    else if (where === 'gate') setPos(this.world.localX(GATE_ABS.x), 1.5, this.world.localZ(GATE_ABS.z));
    else if (where === 'town') { const c = DISTRICT_SPAWN; setPos(this.world.localX(c[0]), 1.5, this.world.localZ(c[1])); }
    else if (where === 'far') { const b = v ? v.body : p.body; setPos(b.position.x + 5000, b.position.y + 1, b.position.z); }
    else if (where === 'air') {
      const b = v ? v.body : p.body;
      setPos(b.position.x, 600, b.position.z);
      if (v && v.type === 'jet') { const f = _v1.set(0, 0, -1).applyQuaternion(v.bodyQuat(_q1)); f.y = 0; f.normalize().multiplyScalar(160); b.velocity.set(f.x, 0, f.z); v.lastVel.copy(f); v.gearDown = false; v.gearPos = 0; v.throttle = 0.75; v.thrust = AIR.thrustDry * 0.8; v.body.quaternion.setFromEuler(0, Math.atan2(-f.x, -f.z), 0); v.syncPrev(); }
      if (v && (v.type === 'heli' || v.type === 'attack')) { v.rpm = 1; v.collective = 0.58; }
    }
  }
  // --------------------------------------------------------- vozidlá
  nearestVehicle() {
    const pp = this.player.body.position;
    let best = null, bd = Infinity;
    const reach = { car: 4.2, tank: 5.8, jet: 7.5, heli: 8.5, attack: 6.5 };
    for (const v of this.vehicles) {
      if (v.destroyed || (v.driver && !v.traffic) || v.carriedBy) continue;
      const d = pp.distanceTo(v.body.position);
      if (d < (v.isBus ? 7.6 : reach[v.type]) && d < bd) { bd = d; best = v; }
    }
    return best;
  }
  enterVehicle(v) {
    if(v.type==='car')v.camMode='chase';
    v.mpRide=MP.ride=(MP.ride|0)+1;
    const p = this.player;
    if (v.traffic) v.traffic.detach();
    if (v===this.phone?.personal && this.waypoint?.label==='Moje auto'){
      this.clearWaypoint();
      if(this.phone.job)this.phone.navigate();
    }
    if(v.paint){setOrionDetail(v,true);v.root.visible=true;v._fcHid=false;}
    if (v.parked) v.stolen = true;
    p.inVehicle = v; v.driver = p;
    this.physics.removeBody(p.body);
    p.setVisible(false); p.setChute(false);
    v.body.wakeUp();
    v.ctrl.collective = null;
    this.kbPitch = this.kbRoll = 0;
    if (v.stick) v.stick.p = v.stick.r = 0;
    if(v.resetLock)v.resetLock();
    if (v.type === 'jet' && v.airborne === false) v.throttle = 0;
    this.cameraRig.onEnterVehicle(v);
    if (CITY_AI) this.wanted.onVehicleEntered(v);
    this.audio.ui(300, 0.08, 'square', 0.06);
    if (v.type === 'heli' || v.type === 'attack') { if (v.rpm < 0.5) this.hud.message('Motor sa roztáča…', 3); }
  }
  exitVehicle(forced) {
    const p = this.player, v = p.inVehicle;
    if (!v) return;
    if (v.type === 'heli') {
      if (v.cargo || v.winch==='lowering') v.release();
      v.camMode = 'chase';
    }
    if(v.dash){v.dash.panel.visible=false;v.camMode='chase';}
    const pos = v.exitPosition(_v3);
    v.driver = null;
    Object.assign(v.ctrl, makeCtrl(), { handbrake: true });
    p.inVehicle = null;
    p.body.position.set(pos.x, pos.y, pos.z);
    p.body.velocity.copy(v.body.velocity);
    if (!forced && v.body.position.y < 5 && v.speed < 3) p.body.velocity.setZero();
    this.physics.addBody(p.body);
    p.syncPrev(); p.renderPos.copy(pos);
    p.setVisible(true);
    releaseSeat(this,v);
    this.cameraRig.yaw = Math.atan2(-v.forward(_v1).x, -v.forward(_v1).z);
  }
  // spojité ovládanie vozidla hráčom
  fillPlayerCtrl(dt) {
    const p = this.player, v = p.inVehicle, inp = this.input;
    if (!v||v.passenger) return;
    const c = v.ctrl;
    c.hasAim = true; c.aimPoint.copy(this.cameraRig.aimPoint);
    if(v.weapons){
      const crew=v.type==='jet'&&v.occupants===2;
      if(!crew&&inp.scrollSteps)v.selectWeapon(inp.scrollSteps);
      // hit zachytí aj krátke stlačenie medzi dvoma snímkami.
      // Tank strieľa aj ľavým tlačidlom; pravé (podržané) je periskop, nie streľba.
      const trigger=crew ? Math.max(v.gunTapUntil,v.gunUntil)>performance.now()
        : inp.down('Space') || inp.hit('Space') || (v.type==='tank' && (inp.btn(0) || inp.btnHit(0)));
      if(crew)v.gunTapUntil=0;
      c.fire=trigger && v.weaponIndex!==0;
      c.fire2=trigger && v.weaponIndex===0;
      c.brake=c.handbrake=inp.down('KeyR');
    }else{
      c.fire=inp.btn(0);c.fire2=inp.btn(2);
      c.brake=c.handbrake=inp.down('Space');
    }
    c.thrUp = inp.shift; c.thrDown = inp.ctrl;
    c.collective = null;
    c.throttle = inp.axis('KeyS', 'KeyW'); c.steer = inp.axis('KeyA', 'KeyD');
    if (v.type === 'car' || v.type === 'tank') return;
    const kp = inp.axis('ArrowDown', 'ArrowUp'), kr = inp.axis('ArrowLeft', 'ArrowRight');
    c.yaw = inp.axis('KeyQ', 'KeyE');
    if (v.type === 'jet') {
      this.kbPitch = approach(this.kbPitch, -kp, dt * (kp ? 7 : 8));
      this.kbRoll = approach(this.kbRoll, kr, dt * (kr ? 4 : 6));
      const st = v.stick;
      if (v.camMode==='cockpit' && this.settings.mouseFlight && !inp.btn(1)) {
        const k = 0.0035 * this.settings.sens;
        st.p = clamp(st.p + inp.dy * k * (this.settings.invertY ? 1 : -1), -1, 1);
        st.r = clamp(st.r + inp.dx * k, -1, 1);
      }
      st.p *= Math.exp(-dt * 0.9); st.r *= Math.exp(-dt * 2.2);
      if (kp) st.p = 0;
      if (kr || c.steer) st.r = 0;
      c.pitch = clamp(this.kbPitch + st.p, -1, 1);
      c.bank = this.kbRoll;
      c.roll = clamp(c.bank + st.r, -1, 1);
    } else {
      // vrtuľníky: W/S len výška, A/D otáčanie okolo osi, ↑/↓ sklon vpred/vzad (let), ←/→ náklon do strany (let bokom)
      // W + ↑ = plné zrýchlenie dopredu, S + ↓ = dozadu (vtedy W/S nemení výšku)
      const fwdBoost = inp.down('KeyW') && kp > 0, backBoost = inp.down('KeyS') && kp < 0;
      v.boost = fwdBoost || backBoost;
      c.thrUp = (inp.down('KeyW') && !fwdBoost) || inp.shift; c.thrDown = (inp.down('KeyS') && !backBoost) || inp.ctrl;
      c.throttle = kp; c.roll = kr; c.pitch = 0;
      // na zemi A/D riadi pojazd (podľa rýchlosti), vo vzduchu otáča okolo osi
      const ad = inp.axis('KeyA', 'KeyD'), onGround = v.radarAlt !== undefined && v.radarAlt < .3;
      c.steer = onGround ? ad : 0; c.yaw = clamp((onGround ? 0 : ad) + inp.axis('KeyQ', 'KeyE'), -1, 1);
    }
  }
  // --------------------------------------------------------- výbuch
  explode(pos0, o) {
    const pos = pos0.clone();
    const size = o.size || 1, R = o.radius || 6;
    this.effects.explosion(pos, size, pos.y < 5);
    if (this.city) this.city.explode(pos, R, o.damage || 0);
    this.audio.explosion(pos, size);
    for (const v of this.vehicles) {
      if (v === o.ignore) continue;
      const vp = v.body.position;
      const d = Math.max(0, Math.hypot(vp.x - pos.x, vp.y - pos.y, vp.z - pos.z) - (v.type === 'tank' ? 3 : v.type === 'jet' ? 3.5 : v.type === 'heli' ? 4 : 1.8));
      if (!v.destroyed) {
        let dmg = 0;
        if (v === o.direct) dmg += o.damage;
        else if (d < R) dmg += o.damage * 0.75 * (1 - d / R);
        if (dmg > 0) v.damage(dmg, o.owner, o.team === 'enemy' && v.ai ? 'enemy' : 'neutral');
      }
      const R2 = R * 1.6;
      if (o.impulse && d < R2) {
        const J = Math.min(o.impulse * (1 - d / R2), v.body.mass * 14);
        _v1.set(vp.x - pos.x, vp.y - pos.y + 1.5, vp.z - pos.z).normalize();
        v.body.wakeUp();
        v.body.applyImpulse(_c1.set(_v1.x * J, _v1.y * J, _v1.z * J), _c2.set(rand(-0.5, 0.5), rand(0, 0.5), rand(-0.5, 0.5)));
      }
    }
    if (this.civilians) Civilian.scareAll(pos, 120 * size, pos);
    for (let i = this.characters.length - 1; i >= 0; i--) {
      const c = this.characters[i];
      if (c.inVehicle) continue;
      const cp = c.body.position;
      const d = Math.hypot(cp.x - pos.x, cp.y - pos.y, cp.z - pos.z);
      if (d < R * 1.3) {
        if (!c.dead && !(o.team === 'enemy' && c.team === 'enemy')) c.damage((c === o.direct ? o.damage : 0) + Math.max(0, o.damage * 0.9 * (1 - d / R)), o.owner);
        const k = (1 - d / (R * 1.3)) * 14;
        c.body.velocity.x += (cp.x - pos.x) / (d + 0.1) * k; c.body.velocity.y += k * 0.7; c.body.velocity.z += (cp.z - pos.z) / (d + 0.1) * k;
      }
    }
    for (const p of this.props) {
      const bp = p.body.position;
      const d = Math.hypot(bp.x - pos.x, bp.y - pos.y, bp.z - pos.z);
      if (d < R * 1.8 && bp.y > -10) {
        const J = Math.min((o.impulse || 5000) * 0.15 * (1 - d / (R * 1.8)), p.body.mass * 22);
        _v1.set(bp.x - pos.x, bp.y - pos.y + 1.2, bp.z - pos.z).normalize();
        p.body.wakeUp();
        p.body.applyImpulse(_c1.set(_v1.x * J, _v1.y * J, _v1.z * J), _c2.set(rand(-0.2, 0.2), rand(-0.2, 0.2), rand(-0.2, 0.2)));
        if (d < R) p.damage(o.damage);
      }
    }
  }
  // --------------------------------------------------------- floating origin
  shiftOrigin(dx, dz) {
    for (const b of this.physics.bodies) {
      if (b === this.world.groundBody) continue;
      b.position.x += dx; b.position.z += dz;
      b.previousPosition.x += dx; b.previousPosition.z += dz;
      b.interpolatedPosition.x += dx; b.interpolatedPosition.z += dz;
      b.aabbNeedsUpdate = true;
    }
    if (this.player.inVehicle) { this.player.body.position.x += dx; this.player.body.position.z += dz; }
    const passenger=this.player.inVehicle;
    if(passenger?.passenger){
      passenger.body.position.x+=dx;passenger.body.position.z+=dz;
      passenger.shift(dx,dz);
    }
    this.world.onShift(dx, dz);
    this.base.onShift(dx, dz);
    if (this.city) this.city.onShift();
    if (this.plots) this.plots.onShift();
    if (this.cityGrass) this.cityGrass.onShift();
    this.effects.shift(dx, dz);
    this.projectiles.shift(dx, dz);
    for (const c of this.characters) { c.shift(dx, dz); if (c.lastSeen) { c.lastSeen.x += dx; c.lastSeen.z += dz; c.alertPos.x += dx; c.alertPos.z += dz; } if (c.fleeFrom) { c.fleeFrom.x += dx; c.fleeFrom.z += dz; } }
    if (this.player.inVehicle) { /* hráč je už posunutý vyššie */ }
    for (const v of this.vehicles) v.shift(dx, dz);
    for (const p of this.props) p.shift(dx, dz);
    this.camera.position.x += dx; this.camera.position.z += dz;
    this.cameraRig.aimPoint.x += dx; this.cameraRig.aimPoint.z += dz;
    this.focusPos.x += dx; this.focusPos.z += dz;
    this.wanted.lastKnown.x += dx; this.wanted.lastKnown.z += dz;
  }
  // --------------------------------------------------------- hlavná slučka
  loop(now) {
    requestAnimationFrame(this.nextFrame);
    let dt = (now - this.last) / 1000; this.last = now;
    if (!(dt > 0)) dt = 0.016;
    dt = Math.min(dt, 0.1);
    this.fpsT += dt; this.fpsN++;
    if (this.fpsT > 0.5) { this.fps = this.fpsN / this.fpsT; this.fpsT = 0; this.fpsN = 0; }
    // Úvod je nepriehľadný. Scénu pod ním už pripravila warmup().
    if (!this.started) return;
    if (this.testMode) return;
    if (this.paused) { this.render(); this.input.endFrame(); return; }
    this.frame(dt);
    this.render();
    this.input.endFrame();
  }
  // jedna snímka hernej logiky (bez vykreslenia) – používa ju aj testovací režim
  frame(dt) {
    // Mäkký limit iba na vizuálne úlohy. Zvyšok času nechávame pre
    // pevné kroky, aktualizáciu kamery a odoslanie snímky.
    this.detailDeadline=performance.now()+2.5;
    this.time += dt;
    const inp = this.input;
    const p = this.player;
    // --- globálne klávesy
    if (inp.hit('KeyH') && inp.locked) this.showHelp(true);
    if (inp.hit('F9')) this.resetMap();
    if (inp.hit('KeyM') && inp.locked) this.toggleMap(true);
    if (inp.hit('KeyN') && !p.dead) this.setGod(!this.god);
    if (inp.hit('KeyL')&&this.player.weapon.key==='torch') this.toggleFlashlight();
    // --- nastupovanie / vystupovanie
    if (!p.dead) {
      if (p.inVehicle) {
        if (inp.hit('KeyF')) this.exitVehicle(false);
        else if(!p.inVehicle.passenger) {
          const v = p.inVehicle;
          if (v.handleInput) v.handleInput(inp);
          if ((v.type === 'car' || v.type === 'tank') && v.flipTimer > 3) { this.hud.prompt('<b>[R]</b> Postaviť vozidlo'); if (inp.hit('KeyR')) v.unflip(); }
        }
      } else if (!this.rides?.interact()) {
        const nv = this.nearestVehicle();
        const remote=remoteCar(this,nv);
        if(remote){
          this.hud.prompt(remote.veh.t==='jet'?'<b>[F]</b> Nastúpiť ako strelec':'<b>[F]</b> Nastúpiť ako spolujazdec');
          if(inp.hit('KeyF'))requestSeat(this,null,remote);
        }else if (nv) {
          this.hud.prompt(nv.isBus && nv.traffic ? '<b>[F]</b> Uniesť autobus (vodič a cestujúci utečú)' : nv.traffic ? '<b>[F]</b> Ukradnúť auto (vyhodiť vodiča)' : nv.parked && !nv.stolen ? '<b>[F]</b> Nastúpiť ako vodič' : `<b>[F]</b> Nastúpiť – ${nv.name}`);
          if(inp.hit('KeyF')&&!this.boarding){
            if(MP.room?.seat&&(nv.type==='jet'||nv.type==='car'&&!nv.isBus))requestSeat(this,nv,null);
            else this.enterVehicle(nv);
          }
        }
      }
    }
    if(p.inVehicle?.passenger){
      followDriver(this,p.inVehicle,dt);
      if(p.inVehicle.type==='jet')gunnerInput(this,p.inVehicle);
    }
    else this.fillPlayerCtrl(dt);
    // --- AI rozhodovanie
    for (const s of this.soldiers) s.think(dt);
    if (CITY_AI) { this.civMgr.update(dt); this.trafficMgr.update(dt); }
    this.parkedMgr.update(dt);
    this.navTick(dt);
    this.phone.tick(dt);
    this.weatherTick(dt);
    this.lifeTick(dt);
    this.plotsTick(dt);
    this.fpsTick(dt);
    if (this.signals) this.signals.update(dt);
    for (let i = this.ais.length - 1; i >= 0; i--) { const a = this.ais[i]; if (a.dead || a.v.destroyed || !this.vehicles.includes(a.v)) { this.ais.splice(i, 1); continue; } a.update(dt); }
    // --- fyzika: pevný krok s akumulátorom
    this.acc += dt;
    let steps = 0;
    while (this.acc >= FIXED_DT && steps < MAX_SUBSTEPS) {
      for (const c of this.characters) c.syncPrev();
      for (const v of this.vehicles) v.syncPrev();
      for (const pr of this.props) pr.syncPrev();
      p.fixedUpdate(FIXED_DT);
      for (const s of this.soldiers) s.fixedUpdate(FIXED_DT);
      for (const c of this.civilians) c.fixedUpdate(FIXED_DT);
      for (const v of this.vehicles) { if (v.driver && !v.destroyed) v.body.wakeUp(); v.fixedUpdate(FIXED_DT); }
      this.physics.step(FIXED_DT);
      if (p.inVehicle) p.body.position.copy(p.inVehicle.body.position);
      this.acc -= FIXED_DT; steps++;
    }
    if (steps >= MAX_SUBSTEPS) this.acc = 0;
    const alpha = this.acc / FIXED_DT;
    // --- aktualizácie entít
    if(!gRideActive(this)&&!(this.rides?.fallen>this.time))p.update(dt);
    for (let i = this.vehicles.length - 1; i >= 0; i--) this.vehicles[i].update(dt, alpha);
    for (const c of this.characters) c.animate(dt, alpha);
    for (const pr of this.props) pr.sync(alpha);
    // mŕtvi vojaci – upratanie a návrat hliadok
    for (let i = this.soldiers.length - 1; i >= 0; i--) {
      const s = this.soldiers[i];
      if (s.police && ((s.dead && this.time - s.deadTime > 30) || (this.wanted.stars === 0 && s.body.position.distanceTo(this.focusPos) > 250))) { s.removeFromWorld(); this.soldiers.splice(i, 1); continue; }
      if (s.dead && this.time - s.deadTime > 45) {
        s.removeFromWorld(); this.soldiers.splice(i, 1);
        this.pendingSoldiers = this.pendingSoldiers || [];
        this.pendingSoldiers.push({ patrol: s.patrol, slot: s.slot, t: this.time + 60 });
      }
    }
    if (this.pendingSoldiers && this.pendingSoldiers.length && this.wanted.stars === 0) {
      for (let i = this.pendingSoldiers.length - 1; i >= 0; i--) {
        const ps = this.pendingSoldiers[i];
        const sp = ps.patrol.pts[ps.slot % ps.patrol.pts.length];
        const d = Math.hypot(this.world.absX(this.focusPos.x) - sp[0], this.world.absZ(this.focusPos.z) - sp[1]);
        if (this.time > ps.t && d > 180) { this.soldiers.push(new Soldier(ps.patrol, ps.slot)); this.pendingSoldiers.splice(i, 1); }
      }
    }
    // --- ohnisko (hráč / vozidlo) a floating origin
    const fv = p.inVehicle;
    this.focusPos.copy(fv ? fv.renderPos : p.renderPos);
    if (Math.abs(this.focusPos.x) > ORIGIN_SHIFT_DIST || Math.abs(this.focusPos.z) > ORIGIN_SHIFT_DIST) {
      this.shiftOrigin(-Math.round(this.focusPos.x), -Math.round(this.focusPos.z));
    }
    this.playerInRestricted = this.wanted.inBase((fv || p).body.position);
    // --- kamera, svet, efekty
    this.rides?.draw(dt);
    this.cameraRig.update(dt);
    this.world.update(this.focusPos, this.camera.position, dt);
    this.base.update(dt, this.time);
    if (this.city) { this.city.update(dt); this.enforceBorder(dt); }
    this.effects.beginTracers();
    this.projectiles.update(dt);
    this.effects.endTracers();
    this.effects.update(dt);
    if (CITY_AI) this.wanted.update(dt);
    // --- smrť a respawn
    if (p.dead) {
      this.deathT += dt;
      if (this.deathT > 0.15) document.getElementById('dead').classList.remove('hidden');
      if (this.deathT > 3) this.respawnPlayer();
    }
    // --- zvuk
    this.audio.setListener(this.camera.position, this.camera.quaternion);
    this.audio.setWind(fv ? fv.speed : Math.hypot(p.body.velocity.x, p.body.velocity.y, p.body.velocity.z));
    // --- HUD
    if (!this.skipHud) { // skipHud len pre automatické testy (dlhé cykly bez vykresľovania)
      this.hud.update(dt);
      this.minimapT = (this.minimapT || 0) - dt;
      if (this.minimapT <= 0) { this.minimapT = 1 / 15; this.minimap.draw(); }
    }
    if (this.debugOpen) this.updateDebugInfo();
  }
  respawnPlayer() {
    this.deathT = 0;
    document.getElementById('dead').classList.add('hidden');
    this.wanted.reset();
    this.projectiles.clear();
    this.pendingSoldiers = [];
    this.spawnSoldiers();
    if (this.player.inVehicle) this.exitVehicle(true);
    // Telo sa môže počas čakania na návrat ešte posunúť.
    const fp = this.focusPos;
    const [x, z] = this.player.deathSpot || [this.world.absX(fp.x), this.world.absZ(fp.z)];
    const sp = respawnSpot(this, x, z);
    if (sp) { this.player.respawn(...sp); this.cameraRig.yaw = Math.random() * Math.PI * 2; }
    else { const SP = DISTRICT_SPAWN; this.player.respawn(SP[0] + rand(-2, 2), SP[1] + rand(-2, 2)); this.cameraRig.yaw = SP[2] + 1.28; }
    this.cameraRig.pitch = -0.1;
  }
  updateDebugInfo() {
    this.dbgT = (this.dbgT || 0) - 1;
    if (this.dbgT > 0) return;
    this.dbgT = 15;
    const info = this.renderer.info;
    const fp = this.focusPos;
    const txt = `FPS: ${this.fps.toFixed(0)}\nDraw calls: ${info.render.calls}  Trojuholníky: ${(info.render.triangles / 1000).toFixed(0)}k\nTelesá: ${this.physics.bodies.length}  Vozidlá: ${this.vehicles.length}  Vojaci: ${this.soldiers.length}\nČastice: ${this.effects.fire.n + this.effects.smoke.n}  Projektily: ${this.projectiles.list.length}  Strely: ${this.projectiles.missiles.length}\nPoloha (abs): ${this.world.absX(fp.x).toFixed(0)}, ${fp.y.toFixed(0)}, ${this.world.absZ(fp.z).toFixed(0)}\nGPS: ${typeof gameToGPS === 'function' ? gpsText(this.world.absX(fp.x), this.world.absZ(fp.z)) : ''}\nPočiatok: ${this.world.origin.x.toFixed(0)}, ${this.world.origin.y.toFixed(0)}\nHľadanosť: ${this.wanted.stars}★ (teplo ${this.wanted.heat.toFixed(0)})  AI jednotky: ${this.wanted.units.length}`;
    document.getElementById('dbgInfo').textContent = txt;
    document.getElementById('fps').textContent = `${this.fps.toFixed(0)} FPS`;
  }
}

