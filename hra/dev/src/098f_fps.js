
// =====================================================================
//  POHĽAD Z PRVEJ OSOBY (V) + NÁRADIE: sekera (3), nožnice na pletivo (4),
//  baterka (L), pištoľ (2), puška (1) – modely v ruke
// =====================================================================
Game.prototype.initFPS = function () {
  const p = this.player;
  p.weapons.push(
    new Weapon({ name: 'SEKERA', mag: 1, reserve: 0, interval: 0.75, damage: 55, spread: 0, aimSpread: 0, reloadTime: 0, auto: false, melee: 'axe', recoil: 0 }),
    new Weapon({ name: 'NOŽNICE NA PLETIVO', mag: 1, reserve: 0, interval: 0.55, damage: 0, spread: 0, aimSpread: 0, reloadTime: 0, auto: false, melee: 'cutter', recoil: 0 }),
  );
  this.fpView = false; this.fenceHits = new Map();
  if (!this.camera.parent) this.scene.add(this.camera);
  // ---- modely v ruke (kreslené navrchu)
  const mat = (c, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.6, metalness: 0.3, depthTest: false, depthWrite: false }, extra || {}));
  const M = { gun: mat(0x232527), wood: mat(0x7a5634, { metalness: 0 }), steel: mat(0xb8bec4, { metalness: 0.8, roughness: 0.3 }), red: mat(0xb0221c, { metalness: 0 }), glove: mat(0x2b2a26, { metalness: 0 }), lens: new THREE.MeshBasicMaterial({ color: 0xfff6d8, depthTest: false, depthWrite: false }), torch: mat(0x2e3238) };
  const part = (g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.renderOrder = 1000; g.add(o); return o; };
  const vm = new THREE.Group(); vm.scale.setScalar(0.55); this.camera.add(vm);
  const items = {};
  // puška
  items.rifle = new THREE.Group(); part(items.rifle, new THREE.BoxGeometry(0.06, 0.08, 0.62), M.gun, 0, 0, -0.1); part(items.rifle, new THREE.BoxGeometry(0.045, 0.16, 0.07), M.gun, 0, -0.1, 0.02); part(items.rifle, new THREE.CylinderGeometry(0.013, 0.013, 0.32, 8), M.gun, 0, 0.015, -0.55, Math.PI / 2); part(items.rifle, new THREE.BoxGeometry(0.05, 0.13, 0.05), M.gun, 0, -0.09, -0.2); part(items.rifle, new THREE.BoxGeometry(0.09, 0.09, 0.1), M.glove, 0, -0.08, 0.06);
  // pištoľ
  items.pistol = new THREE.Group(); part(items.pistol, new THREE.BoxGeometry(0.04, 0.05, 0.2), M.gun, 0, 0.02, -0.06); part(items.pistol, new THREE.BoxGeometry(0.035, 0.11, 0.05), M.gun, 0, -0.05, 0.02, 0.25); part(items.pistol, new THREE.BoxGeometry(0.08, 0.08, 0.09), M.glove, 0, -0.07, 0.05);
  // sekera
  items.axe = new THREE.Group(); part(items.axe, new THREE.CylinderGeometry(0.018, 0.022, 0.55, 8), M.wood, 0, 0.1, -0.05, 0.25); part(items.axe, new THREE.BoxGeometry(0.03, 0.1, 0.16), M.steel, 0, 0.36, -0.16, 0.25); part(items.axe, new THREE.BoxGeometry(0.09, 0.09, 0.09), M.glove, 0, -0.13, 0.03);
  // nožnice na pletivo
  items.cutter = new THREE.Group();
  const jawL = part(items.cutter, new THREE.BoxGeometry(0.02, 0.025, 0.12), M.steel, -0.015, 0.02, -0.28, 0, 0.12); const jawR = part(items.cutter, new THREE.BoxGeometry(0.02, 0.025, 0.12), M.steel, 0.015, 0.02, -0.28, 0, -0.12);
  part(items.cutter, new THREE.BoxGeometry(0.025, 0.03, 0.34), M.red, -0.03, 0, -0.04, 0, -0.08); part(items.cutter, new THREE.BoxGeometry(0.025, 0.03, 0.34), M.red, 0.03, 0, -0.04, 0, 0.08); part(items.cutter, new THREE.BoxGeometry(0.1, 0.08, 0.1), M.glove, 0, -0.04, 0.1);
  items.cutter.userData.jaws = [jawL, jawR];
  for (const k in items) { items[k].visible = false; vm.add(items[k]); }
  // baterka v ľavej ruke
  const torch = new THREE.Group(); part(torch, new THREE.CylinderGeometry(0.022, 0.026, 0.2, 10), M.torch, 0, 0, 0, Math.PI / 2); part(torch, new THREE.CircleGeometry(0.022, 10), M.lens, 0, 0, -0.101, Math.PI); part(torch, new THREE.BoxGeometry(0.08, 0.08, 0.08), M.glove, 0, -0.03, 0.08);
  torch.position.set(-0.5, 0.0, 0.05); torch.visible = false; vm.add(torch);
  this.vm = { root: vm, items, torch, bob: 0, kick: 0, swing: 0 };
  // nástroj v ruke postavy (pohľad z tretej osoby)
  const tp = new THREE.Group(); const hand = p.model.armR; hand.add(tp);
  const axe3 = new THREE.Group(); axe3.add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.6, 6), new THREE.MeshStandardMaterial({ color: 0x7a5634 }))); const ah = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.18), new THREE.MeshStandardMaterial({ color: 0xaab0b5, metalness: 0.7, roughness: 0.35 })); ah.position.set(0, 0.26, -0.08); axe3.add(ah);
  axe3.position.set(0, -0.6, -0.05); axe3.rotation.x = Math.PI / 2; tp.add(axe3);
  const cut3 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.45), new THREE.MeshStandardMaterial({ color: 0xb0221c })); cut3.position.set(0, -0.62, -0.15); tp.add(cut3);
  this.tool3 = { axe: axe3, cutter: cut3 };
  axe3.visible = cut3.visible = false;
};
// útok sekerou / strih nožnicami
Player.prototype.meleeAttack = function () {
  const w = this.weapon, g = game;
  w.cooldown = w.interval; this.lastShotTime = g.time; g.vm.swing = 1;
  const f = g.camera.getWorldDirection(_v1).clone();
  const eye = new THREE.Vector3(this.body.position.x, this.body.position.y + 0.7, this.body.position.z);
  const to = eye.clone().addScaledVector(f, 2.5);
  if (w.melee === 'axe') g.audio.whoosh(eye, 0.3, 0.5); else { g.audio.ui(2600, 0.04, 'square', 0.05); setTimeout(() => g.audio.ui(1900, 0.05, 'square', 0.05), 70); }
  const P = g.plots;
  // postavy
  if (w.melee === 'axe') {
    const ch = segCharacterHit(eye, to, 'player', this);
    if (ch) { ch.char.damage(w.damage, this, 'player'); g.audio.impact(ch.point, false); g.effects.impact(ch.point, f.clone().negate(), 'dirt'); g.hud.hitMarker(); g.wanted.onPlayerShot(eye); return; }
  }
  // plot / brána
  const fi = P ? P.pick(eye, to) : -1;
  let gate = null;
  if (fi < 0 && P) { const hp = to.clone().lerp(eye, 0.3); gate = P.nearestGate(g.world.absX(hp.x), g.world.absZ(hp.z), 2.2); }
  if (fi >= 0 || gate) {
    const t = gate ? gate.type : P.secs.t[fi], id = gate ? gate.id0 : fi;
    if (w.melee === 'cutter') {
      if (t === F_WIRE) { P.breakSec(id, 'cut'); g.hud.message('Pletivo prestrihnuté', 1.2); }
      else g.hud.message(`Nožnicami sa dá prestrihnúť len pletivo (toto je ${F_NAMES[t]})`, 1.8);
    } else {
      if (t === F_WOOD || t === F_HEDGE || t === F_GATE_WOOD) {
        const n = (g.fenceHits.get(id) || 0) + 1; g.fenceHits.set(id, n);
        const c = P.secs; g.audio.impact(new THREE.Vector3(g.world.localX(c.x1[id]), 0.8, g.world.localZ(c.z1[id])), false);
        if (n >= 2) { P.breakSec(id, 'axe'); g.fenceHits.delete(id); }
      } else g.hud.message(`Sekerou nerozbiješ ${F_NAMES[t]}${t === F_WIRE ? ' – použi nožnice (4)' : ''}`, 1.8);
    }
    return;
  }
  if (w.melee !== 'axe') return;
  // vozidlá, sudy, steny
  const hit = physRay(eye, to, MASK_SHOT, null);
  if (hit) {
    const ent = hit.body.userData && hit.body.userData.entity, pt = hit.point.clone(), nr = hit.normal.clone();
    if (ent && ent.damage) ent.damage(18, this, 'player');
    g.effects.impact(pt, nr, ent && ent.isVehicle ? 'metal' : 'concrete');
    g.audio.impact(pt, !!(ent && ent.isVehicle));
  }
};
(function () {
  const fire = Player.prototype.fire;
  Player.prototype.fire = function () { if (this.weapon.melee) return this.meleeAttack(); return fire.call(this); };
})();
Game.prototype.fpsTick = function (dt) {
  if (!this.vm) return;
  const p = this.player, inp = this.input, v = p.inVehicle;
  if (!v && !p.dead) {
    if (inp.hit('Digit3')) { p.wi = 2; this.audio.click(); }
    if (inp.hit('Digit4')) { p.wi = 3; this.audio.click(); }
    if (inp.hit('KeyV')) { this.fpView = !this.fpView; this.hud.message(this.fpView ? 'Pohľad z prvej osoby (V)' : 'Pohľad z tretej osoby (V)', 1.2); }
    // nápoveda pri náradí
    const w = p.weapon;
    if (w.melee && this.plots) {
      this.pickT = (this.pickT || 0) - dt;
      if (this.pickT <= 0) {
        this.pickT = 0.15;
        const f = this.camera.getWorldDirection(_v1), eye = _v2.set(p.body.position.x, p.body.position.y + 0.7, p.body.position.z), to = _v3.copy(eye).addScaledVector(f, 2.5);
        const fi = this.plots.pick(eye, to); this.toolHint = fi >= 0 ? this.plots.secs.t[fi] : -1;
      }
      const t = this.toolHint;
      if (t === F_WIRE && w.melee === 'cutter') this.hud.prompt('<b>[Ľavé tlačidlo]</b> Prestrihnúť pletivo');
      else if ((t === F_WOOD || t === F_HEDGE) && w.melee === 'axe') this.hud.prompt('<b>[Ľavé tlačidlo]</b> Rozbiť ' + F_NAMES[t]);
    }
  }
  const fp = this.fpView && !v && !p.dead;
  p.model.root.visible = !v && !fp;
  // model v ruke
  const vm = this.vm, w = p.weapon, kind = w.melee || (p.wi === 0 ? 'rifle' : 'pistol');
  vm.root.visible = fp;
  for (const k in vm.items) vm.items[k].visible = fp && k === kind;
  vm.torch.visible = fp && this.flashOn;
  if (fp) {
    const sp = Math.hypot(p.body.velocity.x, p.body.velocity.z);
    vm.bob += dt * sp * 1.6;
    vm.swing = Math.max(0, vm.swing - dt * (w.melee === 'axe' ? 2.4 : 4));
    if (!w.melee && this.time - p.lastShotTime < 0.05) vm.kick = 1;
    vm.kick = Math.max(0, vm.kick - dt * 9);
    const aim = p.aiming && !w.melee;
    vm.root.position.set(aim ? 0.0 : 0.17 + Math.sin(vm.bob) * 0.008, (aim ? -0.09 : -0.15) + Math.abs(Math.cos(vm.bob)) * 0.008, -0.36 + vm.kick * 0.03);
    vm.root.rotation.set(vm.kick * 0.1, 0, 0);
    const it = vm.items[kind];
    if (kind === 'axe') { const s = Math.sin(vm.swing * Math.PI); it.rotation.set(-s * 1.4, 0, s * 0.3); it.position.set(-s * 0.1, -s * 0.05, -s * 0.1); }
    else if (kind === 'cutter') { const s = Math.sin(vm.swing * Math.PI); const [a, b] = it.userData.jaws; a.rotation.y = 0.12 - s * 0.12; b.rotation.y = -0.12 + s * 0.12; it.position.z = -s * 0.08; }
  }
  // tretia osoba: nástroj v ruke namiesto zbrane
  if (this.tool3) {
    this.tool3.axe.visible = !fp && w.melee === 'axe'; this.tool3.cutter.visible = !fp && w.melee === 'cutter';
    if (p.model.gun) p.model.gun.visible = !w.melee;
  }
};
