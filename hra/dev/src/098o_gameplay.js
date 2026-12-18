// =====================================================================
// Prvá osoba, koleso a predmety v rukách.
const ITEM_ORDER=['pistol','rifle','knife','vodka','torch','fist'];
Game.prototype.initGameplay = function () {
  const p = this.player;
  if(!this.camera.parent)this.scene.add(this.camera);
  p.weapons.push(
    new Weapon({ name: 'PÄSTE', key: 'fist', mag: 1, reserve: 0, interval: 0.42, damage: 14, spread: 0, aimSpread: 0, reloadTime: 0, auto: false, melee: 'fist', recoil: 0 }),
    new Weapon({ name: 'BATERKA', key: 'torch', mag: 1, reserve: 0, interval: 0.3, damage: 0, spread: 0, aimSpread: 0, reloadTime: 0, auto: false, item: 'torch', recoil: 0 }),
    new Weapon({ name: 'VODKA', key: 'vodka', mag: 1, reserve: 0, interval: 0.3, damage: 0, spread: 0, aimSpread: 0, reloadTime: 0, auto: false, item: 'vodka', recoil: 0 }),
    new Weapon({ name:'NÔŽ', key:'knife', mag:1,reserve:0,interval:.56,damage:34,reloadTime:0,auto:false,melee:'knife',recoil:0 }),
  );
  Object.assign(p.weapons[0],{key:'rifle',name:'AK',recoil:.012});
  Object.assign(p.weapons[1],{key:'pistol',mag:15,ammo:15,recoil:.021,spread:2.2,aimSpread:.45});
  p.wi=2;
  this.vodka={sips:0};this.drunk=0;this.itemAnim=null;
  this.fpView = true;
  this.wheel = { open: false, sel: -1, vx: 0, vy: 0 };
  window.addEventListener('keydown', (e) => { if (this.started && e.code === 'Tab') e.preventDefault(); });
  this.buildViewmodels();
  // záblesk z hlavne osvetlí okolie (svetlo existuje stále – bez prekompilovania shaderov)
  this.muzzleL = new THREE.PointLight(0xffc27a, 0, 14, 1.8); this.scene.add(this.muzzleL);
  // CSS rozmazanie pri opitosti
  this.canvas.style.transition = 'filter .25s';
};
// ---------------------------------------------------------------- modely v rukách (prvá osoba)
Game.prototype.buildViewmodels = function () {
  const root=new THREE.Group();
  this.camera.add(root);
  this.vm2={root,items:{},bob:0,kick:0,swing:0,side:-1,aim:0,switchT:0,
    sway:new THREE.Vector2(),lastKey:null,equipT:0};
  HANDS.equip(this.vm2,selectedLook);
};
// ---------------------------------------------------------------- použitie predmetov
Game.prototype.useItem = function (w) {
  const p = this.player;
  if (this.itemAnim) return;
  if (w.item === 'torch') { this.flashOn = !this.flashOn; this.vm2.switchT=1; this.audio.click(); return; }
  if (w.item === 'vodka') { this.itemAnim = { kind: 'vodka', t: 0, dur: 1.9 }; this.audio.ui(300, 0.08, 'sine', 0.05); return; }
};
Game.prototype.itemTick = function (dt) {
  const a = this.itemAnim; if (!a) return;
  a.t += dt;
  const p = this.player;
  if (a.kind === 'vodka' && !a.done && a.t > 1.2) {
    a.done = true; this.drunk = Math.min(1.6, this.drunk + 0.3); this.vodka.sips++;
    for (let i = 0; i < 3; i++) setTimeout(() => this.audio.ui(140 + Math.random() * 30, 0.07, 'sine', 0.06), i * 170);
    if (this.vodka.sips >= 4) { this.vodka.sips = 0; this.hud.message('Fľaša je prázdna… a znova plná 🍾', 1.6); }
  }
  if (a.t >= a.dur || p.inVehicle || p.dead) this.itemAnim = null;
};
// päste
(function () {
  Player.prototype.meleeAttack = function () {
    const w=this.weapon,g=game;
    w.cooldown = w.interval; this.lastShotTime = g.time; g.vm2.swing = 1; g.vm2.side=w.key==='knife'?1:-g.vm2.side;
    g.vm2.contact=w;
  };
  Player.prototype.meleeContact=function(w){
    const g=game;
    const f = g.camera.getWorldDirection(_v1).clone(), eye = g.camera.position.clone(), to = eye.clone().addScaledVector(f, 1.8);
    g.audio.whoosh(eye, 0.2, 0.7);
    const ch = segCharacterHit(eye, to, 'player', this);
    const obstacle=physRay(eye,to,MASK_WORLD,this.body);
    if (ch&&(!obstacle||obstacle.dist>=eye.distanceTo(ch.point))) {
      ch.char.damage(w.damage, this, 'player'); g.audio.impact(ch.point, false); g.hud.hitMarker();
      if (ch.char.body) { ch.char.body.velocity.x += f.x * 3; ch.char.body.velocity.z += f.z * 3; }
      if (ch.char.civ) g.wanted.onPlayerShot(eye);
    }
  };
  const fire = Player.prototype.fire;
  Player.prototype.fire = function () { const w = this.weapon; if(w.melee)return this.meleeAttack(); if (w.item) { w.cooldown = w.interval; return game.useItem(w); } return fire.call(this); };
  // realistickejšia streľba: rozptyl podľa pohybu, horizontálny ráz, záblesk osvetlí okolie
  const pf = Player.prototype.fire;
  Player.prototype.fire = function () {
    const w = this.weapon;
    if(game.wheel.open)return;
    if (w.item || w.melee) return pf.call(this);
    const v = this.body.velocity, sp = Math.hypot(v.x, v.z), s0 = w.spread, a0 = w.aimSpread;
    const k = 1 + sp / 4 + (this.grounded ? 0 : 1.5) + game.drunk * 0.8;
    w.spread = s0 * k; w.aimSpread = a0 * k;
    pf.call(this);
    w.spread = s0; w.aimSpread = a0;
    game.cameraRig.yaw += (Math.random() - 0.5) * w.recoil * 0.6;
    game.vm2.kick = 1;
    if (game.muzzleL) { const m = game.camera.position; game.muzzleL.position.copy(m).addScaledVector(game.camera.getWorldDirection(_v1), 0.8); game.muzzleL.intensity = 40; game.muzzleT = 0.05; }
  };
})();
// ---------------------------------------------------------------- koleso predmetov (Tab) – ako v GTA
Game.prototype.wheelTick = function () {
  const W = this.wheel, inp = this.input, p = this.player;
  const can = !p.inVehicle && !p.dead && this.started;
  if (can && inp.down('Tab')) {
    if (!W.open) { W.open = true; W.vx = 0; W.vy = 0; W.sel = ITEM_ORDER.indexOf(p.weapon.key); this.audio.ui(700, 0.04, 'sine', 0.05); }
    W.vx += inp.dx; W.vy += inp.dy; const L = Math.hypot(W.vx, W.vy);
    if (L > 140) { W.vx *= 140 / L; W.vy *= 140 / L; }
    if (L > 30) { let a = Math.atan2(W.vx, -W.vy); if (a < 0) a += Math.PI * 2; const s = Math.round(a / (Math.PI * 2 / ITEM_ORDER.length)) % ITEM_ORDER.length; if (s !== W.sel) { W.sel = s; this.audio.ui(1100, 0.02, 'sine', 0.04); } }
    inp.dx = 0; inp.dy = 0; // kamera sa pri výbere nehýbe
  } else if (W.open) {
    W.open = false;
    const key = ITEM_ORDER[W.sel], idx = p.weapons.findIndex((w) => w.key === key);
    if (idx >= 0 && idx !== p.wi) { p.wi = idx; this.vm2.equipT = 0.35; this.audio.click(); }
  }
};
{
  const _frame = Game.prototype.frame;
  Game.prototype.frame = function (dt) { if (this.wheel && this.wheel.open) dt *= 0.3; return _frame.call(this, dt); };
}
// ikony predmetov (vlastné siluety)
function drawItemIcon(ctx, key, x, y, s, col) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const P = (pts) => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fill(); };
  if (key === 'pistol') { P([-18, -8, 16, -8, 16, -1, -4, -1, -2, 3, -6, 3, -8, 0, -9, 13, -17, 13, -14, 0, -18, -1]); }
  else if (key === 'rifle') { P([-30, -4, 22, -4, 22, -7, 30, -7, 30, -3, 22, -1, 6, -1, 6, 8, 1, 8, 0, 2, -6, 2, -6, 6, -10, 9, -12, 2, -20, 4, -30, 6]); }
  else if (key==='knife') { P([-24,9,-7,-3,-9,-7,-5,-9,-3,-5,25,-15,16,-5,0,1,2,5,-2,7,-4,4,-21,14]); }
  else if (key === 'vodka') { P([-6, -6, -4, -12, -4, -18, 4, -18, 4, -12, 6, -6, 7, 18, -7, 18]); }
  else if (key === 'torch') { P([-18, -5, 6, -5, 14, -9, 14, 9, 6, 5, -18, 5]); ctx.globalAlpha = 0.5; P([16, -9, 28, -15, 28, 15, 16, 9]); }
  else if (key === 'fist') { ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-11, 4, 22, 12); ctx.globalCompositeOperation = 'destination-out'; ctx.lineWidth = 1.6; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 6, -10); ctx.lineTo(i * 6, 0); ctx.stroke(); } }
  ctx.restore();
}
Game.prototype.drawWheel = function (ctx, W, H) {
  const w = this.wheel, p = this.player, n = ITEM_ORDER.length, cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.3, r0 = R * 0.42;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < n; i++) {
    const a0 = (i - 0.5) / n * Math.PI * 2 - Math.PI / 2 + 0.025, a1 = (i + 0.5) / n * Math.PI * 2 - Math.PI / 2 - 0.025, sel = i === w.sel;
    ctx.beginPath(); ctx.arc(cx, cy, sel ? R * 1.05 : R, a0, a1); ctx.arc(cx, cy, r0, a1, a0, true); ctx.closePath();
    ctx.fillStyle = sel ? 'rgba(255,255,255,0.9)' : 'rgba(18,20,24,0.78)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.5; ctx.stroke();
    const am = (a0 + a1) / 2, ix = cx + Math.cos(am) * (R + r0) / 2, iy = cy + Math.sin(am) * (R + r0) / 2;
    const key = ITEM_ORDER[i], wp = p.weapons.find((q) => q.key === key);
    drawItemIcon(ctx, key, ix, iy - 4, R / 150, sel ? '#15171b' : '#e9ecef');
    if (wp && !wp.melee && !wp.item) { ctx.font = `600 ${Math.round(R / 13)}px Segoe UI, sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = sel ? '#15171b' : '#aab0b8'; ctx.fillText(`${wp.ammo} / ${wp.reserve}`, ix, iy + R * 0.16); }
  }
  // stred: názov vybraného
  ctx.beginPath(); ctx.arc(cx, cy, r0 - 6, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,11,14,0.85)'; ctx.fill();
  const key = ITEM_ORDER[w.sel], wp = p.weapons.find((q) => q.key === key);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = `800 ${Math.round(r0 / 4.2)}px Segoe UI, sans-serif`; ctx.fillText(wp ? wp.name : '', cx, cy + 4);
  ctx.font = `500 ${Math.round(r0 / 7)}px Segoe UI, sans-serif`; ctx.fillStyle = '#9aa0a8';
  const sub={pistol:'pištoľ',rifle:'automatická puška',knife:'nôž',vodka:'napiť sa',torch:'svetlo (L)',fist:'voľné ruky'}[key]||'';
  ctx.fillText(sub, cx, cy + r0 / 3.2);
  ctx.restore();
};
// ---------------------------------------------------------------- každý snímok: prvá osoba, modely v rukách, opitosť
Game.prototype.fpsTick = function (dt) {
  if (!this.vm2) return;
  const p = this.player, inp = this.input, v = p.inVehicle;
  inp.hits.delete('KeyV'); // pohľad je pešo vždy z prvej osoby
  this.fpView = !v;
  this.wheelTick();
  this.itemTick(dt);
  if (!v && !p.dead) {
    const keys={Digit1:'rifle',Digit2:'pistol',Digit3:'knife',Digit5:'fist',Digit6:'torch',Digit7:'vodka'};
    for(const k in keys)if(inp.hit(k)&&keys[k]!==p.weapon.key){
      p.wi=p.weapons.findIndex(w=>w.key===keys[k]);this.audio.click();
    }
    const w=p.weapon;
    if (w.item === 'vodka' && !this.itemAnim) this.hud.prompt('<b>[Ľavé tlačidlo]</b> Napiť sa');
    // baterka v ruke = svieti
    if (w.item === 'torch' && this.vm2.lastKey !== 'torch') this.flashOn = true;
    if (w.item !== 'torch' && this.vm2.lastKey === 'torch') this.flashOn = false;
  }
  // postava je v prvej osobe skrytá, v aute ju nevidno
  p.model.root.visible = false;
  const fp=!v&&!p.dead,V=this.vm2,w=p.weapon,key=w.key;
  HANDS.equip(V,selectedLook);
  if(V.lastKey!==key||!fp){
    V.contact=null;V.swing=V.aim=V.kick=V.switchT=0;
    V.equipT=.35;this.itemAnim=null;
  }
  freeStep(this,V,p,dt,fp&&key==='fist');
  V.root.visible=fp;
  for(const k in V.items)V.items[k].visible=fp&&k===key;
  if(this.muzzleT>0){this.muzzleT-=dt;if(this.muzzleT<=0)this.muzzleL.intensity=0;}
  if(fp){
    const sp=Math.hypot(p.body.velocity.x,p.body.velocity.z);
    V.bob+=dt*sp*1.7;V.kick=Math.max(0,V.kick-dt*7);
    V.swing=Math.max(0,V.swing-dt/w.interval);V.switchT=Math.max(0,V.switchT-dt*6);
    if(V.contact===w&&V.swing<=.52){
      V.contact=null;p.meleeContact(w);
    }
    V.equipT=Math.max(0,V.equipT-dt);
    V.sway.x=smooth(V.sway.x,clamp(-inp.dx*.0009,-.04,.04),8,dt);
    V.sway.y=smooth(V.sway.y,clamp(inp.dy*.0009,-.04,.04),8,dt);
    HANDS.animate(this,V,key,dt,sp);
  }
  V.lastKey = key;
  // opitosť – pomaly vyprcháva
  this.drunk = Math.max(0, this.drunk - dt * 0.012);
  const blur = this.drunk > 0.06 ? (this.drunk * 1.6).toFixed(1) : '0';
  if (blur !== this._blur) { this._blur = blur; this.canvas.style.filter = blur === '0' ? '' : `blur(${blur}px) saturate(${(1 + this.drunk * 0.35).toFixed(2)})`; }
};
// kamera: opitosť (kývanie), v aute tretia osoba
{
  const _rs = Player.prototype.respawn;
  Player.prototype.respawn = function (ax, az) { _rs.call(this, ax, az); if (game.vodka) { game.drunk = 0; game.itemAnim = null; } };
  const _cu = CameraRig.prototype.update;
  CameraRig.prototype.update = function (dt) {
    _cu.call(this, dt);
    const V=game.vm2;
    if(V?.swing>0&&!game.player.inVehicle&&!game.player.dead){
      const {twist,hit}=HANDS.beat(1-V.swing);
      const c=game.camera;
      c.translateX(-V.side*twist*.026);c.translateZ(-hit*.073);
      c.rotateZ(-V.side*.039*twist);c.rotateX(-hit*.018);c.updateMatrixWorld();
    }
    const d = game.drunk || 0;
    if (d > 0.02) {
      const t = game.time, cam = game.camera;
      cam.rotateZ(Math.sin(t * 0.83) * 0.07 * d); cam.rotateX(Math.sin(t * 1.27 + 1) * 0.025 * d); cam.rotateY(Math.sin(t * 0.61 + 2) * 0.035 * d);
      cam.updateMatrixWorld();
    }
  };
  const _pf = Player.prototype.fixedUpdate;
  Player.prototype.fixedUpdate = function (dt) {
    _pf.call(this, dt);
    const d = game.drunk || 0;
    if (d > 0.05 && !this.inVehicle && !this.dead) { const t = game.time, a = this.camYaw + Math.PI / 2, s = Math.sin(t * 0.9) * d * 1.3; this.body.velocity.x += -Math.sin(a) * s * dt * 6; this.body.velocity.z += -Math.cos(a) * s * dt * 6; }
  };
}
// ---------------------------------------------------------------- HUD: koleso, hviezdičky opitosti, rýchlomer
{
  const _dro = HUD.prototype.drawOverlay;
  HUD.prototype.drawOverlay = function (dt) {
    _dro.call(this, dt);
    const g = game, ctx = this.ctx, W = this.overlay.width, H = this.overlay.height, p = g.player, v = p.inVehicle;
    if (v && (v.type === 'car' || v.type === 'tank') && !v.destroyed) drawSpeedo(ctx, v, W, H);
    if (g.drunk > 0.45 && !v) {
      const n = 5, t = g.time;
      for (let i = 0; i < n; i++) {
        const a = t * 1.8 + i / n * Math.PI * 2, x = W / 2 + Math.cos(a) * W * 0.07, y = H * 0.33 + Math.sin(a) * H * 0.025;
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * 3 + i); ctx.fillStyle = `rgba(255,214,80,${clamp((g.drunk - 0.45) * 1.5, 0, 0.9)})`;
        ctx.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 6 : 14, b = k / 10 * Math.PI * 2; ctx.lineTo(Math.cos(b) * r, Math.sin(b) * r); } ctx.closePath(); ctx.fill(); ctx.restore();
      }
    }
    if (g.wheel && g.wheel.open) g.drawWheel(ctx, W, H);
  };
  const _hu = HUD.prototype.update;
  HUD.prototype.update = function (dt) {
    _hu.call(this, dt);
    const g = game, p = g.player, v = p.inVehicle;
    if (!v) {
      const w = p.weapon;
      if (w.item || w.melee) {
        const t = w.item === 'vodka' ? `<small>fľaša ${'▮'.repeat(4 - g.vodka.sips)}${'▯'.repeat(g.vodka.sips)}</small>` : w.item === 'torch' ? `<small>${g.flashOn ? 'svieti' : 'vypnutá'}</small>` : '';
        this.set('wammo', this.el.wammo, 'innerHTML', t);
      }
      if (!this.icoCv) { this.icoCv = document.createElement('canvas'); this.icoCv.width = 120; this.icoCv.height = 60; this.icoCv.className = 'wico'; this.el.weapon.prepend(this.icoCv); }
      if (this.icoKey !== w.key) { this.icoKey = w.key; const c = this.icoCv.getContext('2d'); c.clearRect(0, 0, 120, 60); drawItemIcon(c, w.key, 60, 30, 1.5, '#f2f2f2'); }
    }
  };
}
function drawSpeedo(ctx, v, W, H) {
  const R = Math.min(W, H) * 0.1, cx = W - R - 34, cy = H - R - 30, kmh = Math.abs(v.body.velocity.length()) * 3.6, max = v.type === 'tank' ? 80 : 240;
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, ang = a0 + (a1 - a0) * clamp(kmh / max, 0, 1);
  // Stupnica a pozadie sa menia iba pri zmene rozmerov alebo typu vozidla.
  const pad=Math.ceil(R+12);
  const hud=game.hud;
  if (hud.dialRadius!==R || hud.dialMax!==max) {
    hud.dialRadius=R; hud.dialMax=max;
    const cv=hud.dial ||= document.createElement('canvas');
    cv.width=cv.height=2*pad;
    const ctx=cv.getContext('2d'), cx=pad, cy=pad;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R + 8, 0, Math.PI * 2); ctx.fillStyle = 'rgba(8,9,12,0.72)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.74, a0, a1); ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 5; ctx.stroke();
    // stupnica
    for (let s = 0; s <= max; s += max / 12) {
      const a = a0 + (a1 - a0) * s / max, big = Math.round(s / (max / 12)) % 2 === 0;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.lineTo(cx + Math.cos(a) * (R - (big ? 11 : 6)), cy + Math.sin(a) * (R - (big ? 11 : 6)));
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = big ? 2 : 1; ctx.stroke();
      if (big) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = `600 ${Math.round(R / 8.5)}px Segoe UI, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(Math.round(s)), cx + Math.cos(a) * (R - 22), cy + Math.sin(a) * (R - 22)); }
    }
    ctx.restore();
  }
  ctx.save();
  ctx.drawImage(hud.dial,cx-pad,cy-pad);
  ctx.lineWidth=5;
  // otáčky – vnútorný oblúk
  const rpm = clamp((v.rpm || 900) / 6500, 0, 1);
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.74, a0, a0 + (a1 - a0) * rpm); ctx.strokeStyle = rpm > 0.85 ? '#ff4a3a' : '#ff9a3c'; ctx.stroke();
  // ručička
  ctx.beginPath(); ctx.moveTo(cx - Math.cos(ang) * 10, cy - Math.sin(ang) * 10); ctx.lineTo(cx + Math.cos(ang) * (R - 4), cy + Math.sin(ang) * (R - 4));
  ctx.strokeStyle = '#ff3b2f'; ctx.lineWidth = 3; ctx.shadowColor = '#ff3b2f'; ctx.shadowBlur = 8; ctx.stroke(); ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fillStyle = '#ddd'; ctx.fill();
  // digitálne
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.font = `800 ${Math.round(R / 3)}px Segoe UI, sans-serif`; ctx.fillText(String(Math.round(kmh)), cx, cy + R * 0.48);
  ctx.font = `600 ${Math.round(R / 9)}px Segoe UI, sans-serif`; ctx.fillStyle = '#9aa0a8'; ctx.fillText('km/h', cx, cy + R * 0.64);
  const gear = v.gear === undefined ? '' : v.gear < 0 ? 'R' : Math.abs(v.ctrl.throttle) < 0.05 && v.speed < 0.5 ? 'N' : String(v.gear);
  if (gear) { ctx.font = `800 ${Math.round(R / 5)}px Segoe UI, sans-serif`; ctx.fillStyle = gear === 'R' ? '#ff9a3c' : '#fff'; ctx.fillText(gear, cx, cy - R * 0.22); }
  if (v.ctrl.handbrake) { ctx.font = `800 ${Math.round(R / 8)}px Segoe UI, sans-serif`; ctx.fillStyle = '#ff4a3a'; ctx.fillText('(P)', cx + R * 0.45, cy - R * 0.22); }
  // stav vozidla
  const hp = clamp(v.health / v.maxHealth, 0, 1);
  ctx.beginPath(); ctx.arc(cx, cy, R + 8, Math.PI * 0.8, Math.PI * 0.8 + Math.PI * 1.4 * hp); ctx.strokeStyle = hp > 0.5 ? '#6fdc5c' : hp > 0.25 ? '#f5c542' : '#ff4a3a'; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
}
