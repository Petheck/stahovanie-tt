// =====================================================================
//  HRATEĽNOSŤ: vždy prvá osoba (v aute tretia), koleso predmetov (Tab), päste, baterka, vodka, snack,
//  realistickejšia streľba, opitosť, nový HUD (rýchlomer)
// =====================================================================
const ITEM_ORDER = ['pistol', 'rifle', 'axe', 'cutter', 'snack', 'vodka', 'torch', 'fist']; // poradie v kolese (od vrchu v smere hodín)
Game.prototype.initGameplay = function () {
  const p = this.player;
  // nové predmety (indexy 0..3 zostávajú: puška, pištoľ, sekera, nožnice)
  p.weapons.push(
    new Weapon({ name: 'PÄSTE', key: 'fist', mag: 1, reserve: 0, interval: 0.42, damage: 14, spread: 0, aimSpread: 0, reloadTime: 0, auto: false, melee: 'fist', recoil: 0 }),
    new Weapon({ name: 'BATERKA', key: 'torch', mag: 1, reserve: 0, interval: 0.3, damage: 0, spread: 0, aimSpread: 0, reloadTime: 0, auto: false, item: 'torch', recoil: 0 }),
    new Weapon({ name: 'VODKA', key: 'vodka', mag: 1, reserve: 0, interval: 0.3, damage: 0, spread: 0, aimSpread: 0, reloadTime: 0, auto: false, item: 'vodka', recoil: 0 }),
    new Weapon({ name: 'SNACK', key: 'snack', mag: 1, reserve: 0, interval: 0.3, damage: 0, spread: 0, aimSpread: 0, reloadTime: 0, auto: false, item: 'snack', recoil: 0 }),
  );
  p.weapons[0].key = 'rifle'; p.weapons[1].key = 'pistol'; p.weapons[2].key = 'axe'; p.weapons[3].key = 'cutter';
  // pištoľ: 15 nábojov, citeľnejší spätný ráz
  Object.assign(p.weapons[1], { name: 'PIŠTOĽ P-9', mag: 15, recoil: 0.035, spread: 2.2, aimSpread: 0.45 }); p.weapons[1].ammo = 15;
  p.weapons[0].recoil = 0.018;
  p.wi = 4; // na začiatku voľná ruka
  this.vodka = { sips: 0 }; this.snacks = 5; this.drunk = 0; this.itemAnim = null;
  this.fpView = true;
  this.wheel = { open: false, sel: -1, vx: 0, vy: 0 };
  window.addEventListener('keydown', (e) => { if (e.code === 'Tab') e.preventDefault(); });
  this.buildViewmodels();
  // záblesk z hlavne osvetlí okolie (svetlo existuje stále – bez prekompilovania shaderov)
  this.muzzleL = new THREE.PointLight(0xffc27a, 0, 14, 1.8); this.scene.add(this.muzzleL);
  // CSS rozmazanie pri opitosti
  this.canvas.style.transition = 'filter .25s';
};
// ---------------------------------------------------------------- modely v rukách (prvá osoba)
Game.prototype.buildViewmodels = function () {
  const std = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.65, metalness: 0.1, emissive: new THREE.Color(c).multiplyScalar(0.22) }, o || {}));
  const M = {
    /* kožené rukavice */ skin: std(0x18181a, { roughness: 0.42, metalness: 0.15 }), sleeve: std(0x1b1d22, { roughness: 0.9 }), cuff: std(0x2a2c31, { roughness: 0.9 }),
    gun: std(0x1c1d1f, { metalness: 0.6, roughness: 0.38 }), gunL: std(0x34373b, { metalness: 0.55, roughness: 0.45 }), grip: std(0x101112, { roughness: 0.85 }),
    wood: std(0x6e4b2c), steel: std(0xb9bec4, { metalness: 0.85, roughness: 0.28 }), red: std(0xa8211b),
    glass: new THREE.MeshStandardMaterial({ color: 0xdfeef0, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.35, emissive: 0x111618 }),
    liquid: new THREE.MeshStandardMaterial({ color: 0xeef4f6, roughness: 0.1, transparent: true, opacity: 0.5, emissive: 0x16191b }),
    label: std(0xb3121a), cap: std(0xd0c9b8, { metalness: 0.5 }), wrap: std(0xc8221e), wrapG: std(0xe2b23c, { metalness: 0.6, roughness: 0.3 }),
    lens: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.9, 2.4), toneMapped: false }), torch: std(0x2b2f35, { metalness: 0.6, roughness: 0.4 }),
  };
  const add = (g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = false; o.receiveShadow = false; g.add(o); return o; };
  // ruka: rukáv + predlaktie + dlaň s prstami (zovretá okolo rukoväte)
  const arm = (g, x, y, z, ry = 0, rx = 0, fist = true) => {
    const a = new THREE.Group(); a.position.set(x, y, z); a.rotation.set(rx, ry, 0); g.add(a);
    add(a, new THREE.CylinderGeometry(0.052, 0.062, 0.42, 12).rotateX(Math.PI / 2), M.sleeve, 0, -0.01, 0.27);
    add(a, new THREE.CylinderGeometry(0.047, 0.049, 0.05, 12).rotateX(Math.PI / 2), M.cuff, 0, -0.01, 0.06);
    add(a, new THREE.CylinderGeometry(0.036, 0.042, 0.08, 10).rotateX(Math.PI / 2), M.skin, 0, -0.012, 0.02);
    add(a, rbox(0.082, 0.062, 0.095, 0.024), M.skin, 0, -0.012, -0.05);
    if (fist) for (let k = 0; k < 4; k++) add(a, new THREE.CylinderGeometry(0.0115, 0.0115, 0.05, 6).rotateZ(Math.PI / 2), M.skin, 0.004, -0.04, -0.082 + k * 0.021);
    add(a, new THREE.CylinderGeometry(0.012, 0.013, 0.055, 6).rotateX(Math.PI / 2 - 0.4), M.skin, -0.045, 0.004, -0.06);
    return a;
  };
  const root = new THREE.Group(); root.scale.setScalar(0.78); this.camera.add(root);
  const I = {};
  // pištoľ – obojručný úchop ako v GTA
  { const g = new THREE.Group(), gun = new THREE.Group(); g.add(gun);
    add(gun, rbox(0.032, 0.034, 0.19, 0.008), M.gun, 0, 0.032, -0.07);            // záver
    for (let k = 0; k < 6; k++) add(gun, new THREE.BoxGeometry(0.034, 0.02, 0.004), M.gunL, 0, 0.036, -0.0 + k * 0.007); // drážky
    add(gun, rbox(0.028, 0.022, 0.17, 0.006), M.gunL, 0, 0.008, -0.065);           // rám
    add(gun, rbox(0.03, 0.1, 0.045, 0.008), M.grip, 0, -0.045, 0.0, 0.22);           // rukoväť
    add(gun, new THREE.TorusGeometry(0.018, 0.004, 5, 10, Math.PI), M.gunL, 0, -0.008, -0.032, 0, Math.PI / 2, Math.PI);
    add(gun, new THREE.BoxGeometry(0.006, 0.008, 0.006), M.steel, 0, 0.053, -0.155); add(gun, new THREE.BoxGeometry(0.014, 0.008, 0.006), M.steel, 0, 0.053, 0.015);
    add(gun, new THREE.CylinderGeometry(0.006, 0.006, 0.012, 8).rotateX(Math.PI / 2), M.steel, 0, 0.025, -0.162);
    const mz = new THREE.Object3D(); mz.position.set(0, 0.025, -0.175); gun.add(mz);
    arm(g, 0.012, -0.055, 0.04, 0.05, 0.05); arm(g, -0.035, -0.075, 0.07, 0.42, 0.1, true);
    g.userData = { gun, muzzle: mz, hip: [0.15, -0.16, -0.36], ads: [0, -0.072, -0.29] }; I.pistol = g; }
  // puška
  { const g = new THREE.Group(), gun = new THREE.Group(); g.add(gun);
    add(gun, rbox(0.05, 0.07, 0.36, 0.01), M.gun, 0, 0.02, -0.12); add(gun, rbox(0.045, 0.045, 0.24, 0.01), M.gunL, 0, 0.015, -0.4);
    add(gun, new THREE.CylinderGeometry(0.011, 0.011, 0.28, 8).rotateX(Math.PI / 2), M.gun, 0, 0.02, -0.62);
    add(gun, rbox(0.035, 0.13, 0.06, 0.01), M.gun, 0, -0.07, -0.18, 0.2); add(gun, rbox(0.03, 0.1, 0.04, 0.01), M.grip, 0, -0.06, -0.02, 0.3);
    add(gun, rbox(0.04, 0.07, 0.24, 0.01), M.gunL, 0, -0.0, 0.17); add(gun, new THREE.BoxGeometry(0.022, 0.03, 0.08), M.gun, 0, 0.07, -0.08);
    const mz = new THREE.Object3D(); mz.position.set(0, 0.02, -0.77); gun.add(mz);
    arm(g, 0.0, -0.06, 0.02, 0.05); arm(g, -0.03, -0.035, -0.34, 0.55, 0.15, true);
    g.userData = { gun, muzzle: mz, hip: [0.14, -0.165, -0.34], ads: [0, -0.082, -0.25] }; I.rifle = g; }
  // päste – boxerský postoj
  { const g = new THREE.Group(); const R = arm(g, 0.14, -0.18, -0.3, 0.12, 0.35); const L = arm(g, -0.15, -0.19, -0.28, -0.12, 0.35);
    // Nočné svetlo len na voľných rukách. Ostatné predmety zdieľajú pôvodné materiály.
    const gloves=new Map();
    g.traverse(o=>{
      if(!o.isMesh)return;
      if(!gloves.has(o.material)){
        const m=o.material.clone();
        m.color.setHex(o.material===M.skin?0x595353:o.material===M.cuff?0x777779:0x495366);
        m.emissive.copy(m.color).multiplyScalar(.21);gloves.set(o.material,m);
      }
      o.material=gloves.get(o.material);
    });
    g.userData = { R, L, hip: [0, 0, 0] }; I.fist = g; }
  // baterka
  { const g = new THREE.Group(), t = new THREE.Group(); g.add(t);
    add(t, new THREE.CylinderGeometry(0.019, 0.021, 0.16, 12).rotateX(Math.PI / 2), M.torch, 0, 0.005, -0.08); add(t, new THREE.CylinderGeometry(0.028, 0.022, 0.05, 12).rotateX(Math.PI / 2), M.torch, 0, 0.005, -0.17);
    add(t, new THREE.CircleGeometry(0.025, 14), M.lens, 0, 0.005, -0.196, Math.PI); arm(g, 0, -0.04, 0.0, 0.05);
    g.userData = { hip: [0.16, -0.16, -0.34] }; I.torch = g; }
  // vodka (fľaša so stavom tekutiny)
  { const g = new THREE.Group(), b = new THREE.Group(); g.add(b);
    add(b, new THREE.CylinderGeometry(0.036, 0.036, 0.2, 16), M.glass, 0, 0.06, -0.06); add(b, new THREE.CylinderGeometry(0.014, 0.034, 0.07, 14), M.glass, 0, 0.195, -0.06);
    add(b, new THREE.CylinderGeometry(0.015, 0.015, 0.025, 12), M.cap, 0, 0.24, -0.06); add(b, new THREE.CylinderGeometry(0.0365, 0.0365, 0.08, 16, 1, true), M.label, 0, 0.06, -0.06);
    const liq = add(b, new THREE.CylinderGeometry(0.032, 0.032, 0.19, 14).translate(0, 0.095, 0), M.liquid, 0, -0.035, -0.06);
    arm(g, 0, -0.06, 0.04, 0.05, -0.1);
    g.userData = { b, liq, hip: [0.19, -0.27, -0.4] }; I.vodka = g; }
  // snack – čokoládová tyčinka v obale
  { const g = new THREE.Group(), s = new THREE.Group(); g.add(s);
    add(s, rbox(0.03, 0.02, 0.13, 0.006), M.wrap, 0, 0.02, -0.09); add(s, new THREE.BoxGeometry(0.031, 0.021, 0.02), M.wrapG, 0, 0.02, -0.1);
    arm(g, 0, -0.05, 0.02, 0.05, 0.1);
    g.userData = { s, hip: [0.15, -0.18, -0.36] }; I.snack = g; }
  // sekera a nožnice
  { const g = new THREE.Group(), a = new THREE.Group(); g.add(a);
    add(a, new THREE.CylinderGeometry(0.016, 0.02, 0.6, 8), M.wood, 0, 0.18, -0.06, 0.3); add(a, rbox(0.022, 0.1, 0.16, 0.01), M.steel, 0, 0.45, -0.2, 0.3);
    arm(g, 0, -0.06, 0.04, 0.05); g.userData = { a, hip: [0.16, -0.22, -0.36] }; I.axe = g; }
  { const g = new THREE.Group(), c = new THREE.Group(); g.add(c);
    add(c, rbox(0.024, 0.028, 0.34, 0.008), M.red, -0.026, 0, -0.05, 0, -0.08); add(c, rbox(0.024, 0.028, 0.34, 0.008), M.red, 0.026, 0, -0.05, 0, 0.08);
    const jL = add(c, new THREE.BoxGeometry(0.018, 0.024, 0.12), M.steel, -0.014, 0.02, -0.29, 0, 0.12), jR = add(c, new THREE.BoxGeometry(0.018, 0.024, 0.12), M.steel, 0.014, 0.02, -0.29, 0, -0.12);
    arm(g, 0.03, -0.04, 0.08, 0.1); arm(g, -0.05, -0.045, 0.1, -0.1);
    g.userData = { c, jaws: [jL, jR], hip: [0.12, -0.2, -0.32] }; I.cutter = g; }
  for (const k in I) { I[k].visible = false; root.add(I[k]); I[k].traverse((o) => { if (o.isMesh) { o.frustumCulled = false; } }); }
  this.vm2 = { root, items: I, bob: 0, kick: 0, swing: 0, side: 1, sway: new THREE.Vector2(), lastKey: null, equipT: 0 };
};
// ---------------------------------------------------------------- použitie predmetov
Game.prototype.useItem = function (w) {
  const p = this.player;
  if (this.itemAnim) return;
  if (w.item === 'torch') { this.flashOn = !this.flashOn; this.audio.click(); return; }
  if (w.item === 'vodka') { this.itemAnim = { kind: 'vodka', t: 0, dur: 1.9 }; this.audio.ui(300, 0.08, 'sine', 0.05); return; }
  if (w.item === 'snack') {
    if (this.snacks <= 0) { this.hud.message('Snacky došli', 1.2); return; }
    if (p.health >= 100) { this.hud.message('Nie si hladný – zdravie je plné', 1.2); return; }
    this.itemAnim = { kind: 'snack', t: 0, dur: 1.3 }; return;
  }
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
  if (a.kind === 'snack' && !a.done && a.t > 0.9) { a.done = true; p.health = Math.min(100, p.health + 40); this.snacks--; this.audio.ui(520, 0.06, 'triangle', 0.08); this.hud.message('+40 zdravie', 1.0); }
  if (a.t >= a.dur || p.inVehicle || p.dead) this.itemAnim = null;
};
// päste
(function () {
  const melee = Player.prototype.meleeAttack;
  Player.prototype.meleeAttack = function () {
    const w = this.weapon, g = game;
    if (w.melee !== 'fist') return melee.call(this);
    w.cooldown = w.interval; this.lastShotTime = g.time; g.vm2.swing = 1; g.vm2.side = -g.vm2.side;
    const f = g.camera.getWorldDirection(_v1).clone(), eye = g.camera.position.clone(), to = eye.clone().addScaledVector(f, 1.7);
    g.audio.whoosh(eye, 0.2, 0.7);
    const ch = segCharacterHit(eye, to, 'player', this);
    if (ch) {
      ch.char.damage(w.damage, this, 'player'); g.audio.impact(ch.point, false); g.hud.hitMarker();
      if (ch.char.body) { ch.char.body.velocity.x += f.x * 3; ch.char.body.velocity.z += f.z * 3; }
      if (ch.char.civ) g.wanted.onPlayerShot(eye);
    }
  };
  const fire = Player.prototype.fire;
  Player.prototype.fire = function () { const w = this.weapon; if (w.item) { w.cooldown = w.interval; return game.useItem(w); } return fire.call(this); };
  // realistickejšia streľba: rozptyl podľa pohybu, horizontálny ráz, záblesk osvetlí okolie
  const pf = Player.prototype.fire;
  Player.prototype.fire = function () {
    const w = this.weapon;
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
  else if (key === 'axe') { ctx.beginPath(); ctx.moveTo(-14, 16); ctx.lineTo(10, -12); ctx.stroke(); P([4, -18, 18, -6, 14, 0, 2, -12]); }
  else if (key === 'cutter') { ctx.beginPath(); ctx.moveTo(-16, 14); ctx.lineTo(6, -6); ctx.moveTo(-10, 18); ctx.lineTo(8, -2); ctx.stroke(); P([4, -8, 16, -18, 12, -4]); }
  else if (key === 'snack') { P([-16, -6, 16, -6, 18, -9, 18, 9, 16, 6, -16, 6, -18, 9, -18, -9]); }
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
    if (key === 'snack') { ctx.font = `600 ${Math.round(R / 13)}px Segoe UI, sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = sel ? '#15171b' : '#aab0b8'; ctx.fillText(`× ${this.snacks}`, ix, iy + R * 0.16); }
  }
  // stred: názov vybraného
  ctx.beginPath(); ctx.arc(cx, cy, r0 - 6, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,11,14,0.85)'; ctx.fill();
  const key = ITEM_ORDER[w.sel], wp = p.weapons.find((q) => q.key === key);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = `800 ${Math.round(r0 / 4.2)}px Segoe UI, sans-serif`; ctx.fillText(wp ? wp.name : '', cx, cy + 4);
  ctx.font = `500 ${Math.round(r0 / 7)}px Segoe UI, sans-serif`; ctx.fillStyle = '#9aa0a8';
  const sub = { pistol: 'poloautomatická, 15 nábojov', rifle: 'automatická puška', axe: 'rozbije drevené ploty', cutter: 'prestrihne pletivo', snack: '+40 zdravie', vodka: 'nekonečná fľaša', torch: 'svetlo (L)', fist: 'voľná ruka' }[key] || '';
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
    const keys = { Digit1: 'rifle', Digit2: 'pistol', Digit3: 'axe', Digit4: 'cutter', Digit5: 'fist', Digit6: 'torch', Digit7: 'vodka', Digit8: 'snack' };
    for (const k in keys) if (inp.hit(k)) { const idx = p.weapons.findIndex((w) => w.key === keys[k]); if (idx >= 0) { p.wi = idx; this.vm2.equipT = 0.35; this.audio.click(); } }
    const w = p.weapon;
    if ((w.melee === 'axe' || w.melee === 'cutter') && this.plots) {
      this.pickT = (this.pickT || 0) - dt;
      if (this.pickT <= 0) { this.pickT = 0.15; const f = this.camera.getWorldDirection(_v1), eye = _v2.copy(this.camera.position), to = _v3.copy(eye).addScaledVector(f, 2.5); const fi = this.plots.pick(eye, to); this.toolHint = fi >= 0 ? this.plots.secs.t[fi] : -1; }
      const t = this.toolHint;
      if (t === F_WIRE && w.melee === 'cutter') this.hud.prompt('<b>[Ľavé tlačidlo]</b> Prestrihnúť pletivo');
      else if ((t === F_WOOD || t === F_HEDGE) && w.melee === 'axe') this.hud.prompt('<b>[Ľavé tlačidlo]</b> Rozbiť ' + F_NAMES[t]);
    }
    if (w.item === 'vodka' && !this.itemAnim) this.hud.prompt('<b>[Ľavé tlačidlo]</b> Napiť sa');
    if (w.item === 'snack' && !this.itemAnim) this.hud.prompt(`<b>[Ľavé tlačidlo]</b> Zjesť snack (${this.snacks})`);
    // baterka v ruke = svieti
    if (w.item === 'torch' && this.vm2.lastKey !== 'torch') this.flashOn = true;
    if (w.item !== 'torch' && this.vm2.lastKey === 'torch') this.flashOn = false;
  }
  // postava je v prvej osobe skrytá, v aute ju nevidno
  p.model.root.visible = false;
  if (this.vm && this.vm.root) this.vm.root.visible = false;
  if (this.tool3) { this.tool3.axe.visible = false; this.tool3.cutter.visible = false; }
  const fp = !v && !p.dead, V = this.vm2, w = p.weapon, key = w.key;
  V.root.visible = fp;
  freeStep(this,V,p,dt,fp&&key==='fist');
  for (const k in V.items) V.items[k].visible = fp && k === key;
  if (this.muzzleT > 0) { this.muzzleT -= dt; if (this.muzzleT <= 0 && this.muzzleL) this.muzzleL.intensity = 0; }
  if (fp) {
    const it = V.items[key], ud = it.userData, sp = Math.hypot(p.body.velocity.x, p.body.velocity.z);
    V.bob += dt * sp * 1.7; V.kick = Math.max(0, V.kick - dt * 8); V.swing = Math.max(0, V.swing - dt * (key === 'axe' ? 2.4 : 3.2)); V.equipT = Math.max(0, V.equipT - dt);
    // oneskorenie modelu za pohybom myši
    V.sway.x = smooth(V.sway.x, clamp(-inp.dx * 0.0009, -0.04, 0.04), 8, dt); V.sway.y = smooth(V.sway.y, clamp(inp.dy * 0.0009, -0.04, 0.04), 8, dt);
    const aim = p.aiming && (key === 'pistol' || key === 'rifle') && w.reloading <= 0;
    const base = aim ? ud.ads : ud.hip;
    const bx = Math.sin(V.bob) * 0.01 * (aim ? 0.3 : 1), by = Math.abs(Math.cos(V.bob)) * 0.009 * (aim ? 0.3 : 1);
    const eq = V.equipT / 0.35;
    V.root.position.set(base[0] + bx + V.sway.x, base[1] + by - eq * 0.25 - V.sway.y, base[2] + V.kick * 0.045);
    V.root.rotation.set(V.kick * (key === 'rifle' ? 0.06 : 0.16) + eq * -0.4, V.sway.x * 2, 0);
    if (ud.gun) { ud.gun.position.z = V.kick * 0.02; if (w.reloading > 0) { const r = Math.sin(clamp(1 - w.reloading / w.reloadTime, 0, 1) * Math.PI); V.root.rotation.x -= r * 0.7; V.root.position.y -= r * 0.08; V.root.rotation.z = r * 0.3; } }
    if (key === 'fist') { const s = Math.sin(V.swing * Math.PI); const a = V.side > 0 ? ud.R : ud.L, b2 = V.side > 0 ? ud.L : ud.R; a.position.z = -0.3 - s * 0.22; a.position.x = (V.side > 0 ? 0.14 : -0.15) - V.side * s * 0.08; b2.position.z = -0.28; b2.position.x = V.side > 0 ? -0.15 : 0.14; }
    if(key==='fist') swingHands(V,ud);
    if (key === 'axe') { const s = Math.sin(V.swing * Math.PI); ud.a.rotation.set(-s * 1.3, 0, s * 0.3); ud.a.position.set(-s * 0.08, -s * 0.05, -s * 0.12); }
    if (key === 'cutter') { const s = Math.sin(V.swing * Math.PI); ud.jaws[0].rotation.y = 0.12 - s * 0.12; ud.jaws[1].rotation.y = -0.12 + s * 0.12; }
    const A = this.itemAnim;
    if (key === 'vodka') {
      ud.liq.scale.y = Math.max(0.02, 1 - this.vodka.sips * 0.25 - (A && A.kind === 'vodka' ? clamp((A.t - 0.5) / 0.7, 0, 1) * 0.25 : 0));
      if (A && A.kind === 'vodka') { const u = A.t < 0.45 ? A.t / 0.45 : A.t > 1.45 ? 1 - (A.t - 1.45) / 0.45 : 1, e = u * u * (3 - 2 * u); V.root.position.set(0.19 - e * 0.17, -0.27 + e * 0.15, -0.4 + e * 0.22); V.root.rotation.set(e * 1.55, 0, e * 0.25); }
    }
    if (key === 'snack') {
      ud.s.scale.z = this.snacks > 0 ? 1 : 0.4;
      if (A && A.kind === 'snack') { const u = A.t < 0.35 ? A.t / 0.35 : A.t > 0.95 ? 1 - (A.t - 0.95) / 0.35 : 1, e = u * u * (3 - 2 * u); V.root.position.set(0.15 - e * 0.13, -0.18 + e * 0.1, -0.36 + e * 0.2); V.root.rotation.set(e * 0.6, 0, 0); V.root.position.y += Math.sin(A.t * 30) * 0.004 * e; }
    }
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
  Player.prototype.respawn = function (ax, az) { _rs.call(this, ax, az); if (game.vodka) { game.snacks = 5; game.drunk = 0; game.itemAnim = null; } };
  const _cu = CameraRig.prototype.update;
  CameraRig.prototype.update = function (dt) {
    _cu.call(this, dt);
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
    // pri aute a tanku rýchlomer namiesto textového panelu
    if (v && (v.type === 'car' || v.type === 'tank')) this.set('vehvis', this.el.veh, 'className', 'shadowtxt hidden');
    if (!v) {
      const w = p.weapon;
      if (w.item || w.melee === 'fist') {
        const t = w.item === 'vodka' ? `<small>fľaša ${'▮'.repeat(4 - g.vodka.sips)}${'▯'.repeat(g.vodka.sips)}</small>` : w.item === 'snack' ? `× ${g.snacks}` : w.item === 'torch' ? `<small>${g.flashOn ? 'svieti' : 'vypnutá'}</small>` : '';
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
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R + 8, 0, Math.PI * 2); ctx.fillStyle = 'rgba(8,9,12,0.72)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.stroke();
  // otáčky – vnútorný oblúk
  const rpm = clamp((v.rpm || 900) / 6500, 0, 1);
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.74, a0, a1); ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 5; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.74, a0, a0 + (a1 - a0) * rpm); ctx.strokeStyle = rpm > 0.85 ? '#ff4a3a' : '#ff9a3c'; ctx.stroke();
  // stupnica
  for (let s = 0; s <= max; s += max / 12) {
    const a = a0 + (a1 - a0) * s / max, big = Math.round(s / (max / 12)) % 2 === 0;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.lineTo(cx + Math.cos(a) * (R - (big ? 11 : 6)), cy + Math.sin(a) * (R - (big ? 11 : 6)));
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = big ? 2 : 1; ctx.stroke();
    if (big) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = `600 ${Math.round(R / 8.5)}px Segoe UI, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(Math.round(s)), cx + Math.cos(a) * (R - 22), cy + Math.sin(a) * (R - 22)); }
  }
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
