// Multiplayer: druhý hráč drží zbraň či predmet, ktorý má práve v ruke.
// Strelné zbrane: ruky do mierenia (jednoduchá IK s dvoma kĺbmi), zbraň v dlani, pri výstrele spätný ráz.
// Nôž, baterka, vodka: predmet v pravej dlani pri bežnej chôdzi.
{
  const V3 = THREE.Vector3;
  // rozmery kostry z humanMesh (098zz_people.js) – pozície kĺbov v pokoji (priestor siete, postava hľadí na -Z)
  const SHOULDER_Y = 1.486, SHOULDER_X = 0.19, UPPER = 0.2974, FORE = 0.36; // FORE = od lakťa do stredu dlane
  const U0 = new V3(0.158, -0.252, 0).normalize(), F0 = new V3(0.469, -0.883, 0).normalize();
  const props = {};
  function prop(key) {
    if (props[key] === undefined) {
      let o = null;
      try {
        if (key === 'pistol' || key === 'rifle') o = HANDS.firearm(key === 'rifle').gun;
        else if (key === 'knife') { o = new THREE.Group(); const k = ITEMS.knife({ step: 1.13 }); k.rotation.set(0, -Math.PI / 2, 0); k.position.z = -0.06; o.add(k); }
        else if (key === 'torch') { o = new THREE.Group(); const t = ITEMS.torch(); t.rotation.set(-Math.PI / 2, 0, 0); o.add(t); }
        else if (key === 'vodka') { o = new THREE.Group(); const b = ITEMS.vodka(); b.position.y = -0.13; o.add(b); }
      } catch (e) { console.warn('model predmetu', key, e); o = null; }
      if (o) o.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      props[key] = o;
    }
    return props[key] ? props[key].clone() : null;
  }
  const _s = new V3(), _e = new V3(), _t = new V3(), _d = new V3(), _p = new V3(), _q = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _m = new V3();
  // dvojkĺbová IK: rameno s, cieľ t, pomocný smer lakťa pole → kosti ramena a predlaktia
  function reach(bones, up, fore, side, t, pole) {
    _s.set(side * SHOULDER_X, SHOULDER_Y, 0);
    _d.subVectors(t, _s); let dist = _d.length(); _d.divideScalar(dist || 1);
    dist = Math.min(dist, UPPER + FORE - 0.002);
    const ca = (UPPER * UPPER + dist * dist - FORE * FORE) / (2 * UPPER * dist), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
    _p.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
    _e.copy(_s).addScaledVector(_d, UPPER * ca).addScaledVector(_p, UPPER * sa);
    const hand = _t.copy(_s).addScaledVector(_d, dist);
    _m.set(side * U0.x, U0.y, U0.z);
    bones[up].quaternion.setFromUnitVectors(_m, _p.subVectors(_e, _s).normalize());
    _qi.copy(bones[up].quaternion).invert();
    _m.set(side * F0.x, F0.y, F0.z);
    bones[fore].quaternion.setFromUnitVectors(_m, _p.subVectors(hand, _e).normalize().applyQuaternion(_qi));
  }
  const POLE_R = new V3(0.75, -0.65, 0.1), POLE_L = new V3(-0.75, -0.65, 0.1), POLE_STAB = new V3(0.8, -0.5, 0.3);
  const STAB = { rest: new V3(0.26, 0.95, -0.05), wind: new V3(0.3, 1.2, 0.12), hit: new V3(0.28, 1.3, -0.6) };
  const AIM = {
    // pravá dlaň (pažba pri ramene), ľavá dlaň pod predpažbím
    rifle: { r: new V3(0.1, 1.31, -0.22), l: new V3(0.09, 1.326, -0.52) },
    // obojručný úchop pištole s natiahnutými rukami
    pistol: { r: new V3(0.05, 1.37, -0.48), l: new V3(0.025, 1.35, -0.46) }
  };
  const _update = RemotePlayer.prototype.update;
  RemotePlayer.prototype.update = function (dt) {
    _update.call(this, dt);
    const m = this.model, skin = m.skin;
    const falling=this.fallen>game.time&&!this.dead&&!this.veh;
    if(falling){
      m.root.rotation.x=1.48*Math.min(1,(this.fallen-game.time)/.45);
      m.root.position.y+=.23;
    }
    // chôdza nastavuje predlaktiu len os X – po mierení vráť ostatné osi, inak by ruka ostala vykrútená
    if (skin && !AIM[this.weapon]) { const b = skin.skeleton.bones; for (const i of [4, 8]) { b[i].rotation.y = 0; b[i].rotation.z = 0; } }
    // bodnutie nožom: nápräh, výpad dopredu a späť (rovnaké časovanie ako úder päsťou)
    let stab = 0;
    if (skin && this.weapon === 'knife' && !this.dead && !this.veh && this.strike > 0) {
      const b = skin.skeleton.bones, { wind, hit, twist } = HANDS.beat(1 - this.strike);
      _t.copy(STAB.rest).lerp(STAB.wind, wind).addScaledVector(_d.subVectors(STAB.hit, STAB.rest), hit);
      reach(b, 7, 8, 1, _t, POLE_STAB);
      b[10].rotation.y = 0.3 * twist; b[0].rotation.y = 0.12 * twist;
      stab = hit;
      this.strike = Math.max(0, this.strike - dt / 0.56);
    }
    const key = this.weapon, show = !falling && this.cycle==null && !!skin && m.root.visible && !this.dead && !this.veh && ['pistol', 'rifle', 'knife', 'torch', 'vodka'].includes(key);
    if (this.heldKey !== (show ? key : null)) {
      if (this.held) { m.root.remove(this.held); this.held = null; }
      this.heldKey = show ? key : null;
      if (show) { this.held = prop(key); if (this.held) m.root.add(this.held); }
    }
    if(skin)skin.skeleton.bones[9].rotation.x=0;
    if (!show || !this.held) return;
    if(key==='torch'){
      if(!this.lens){
        this.lens=new THREE.Mesh(new THREE.SphereGeometry(.024,6,5),new THREE.MeshBasicMaterial({color:0xfffada}));
        this.lens.position.z=-.16;
      }
      if(this.lens.parent!==this.held)this.held.add(this.lens);
      this.lens.visible=!!this.light;
    }
    const b = skin.skeleton.bones;
    this.kick = Math.max(0, (this.kick || 0) - dt * 9);
    const aim = AIM[key];
    if (aim) {
      reach(b, 7, 8, 1, aim.r, POLE_R);
      reach(b, 3, 4, -1, aim.l, POLE_L);
      // zbraň v pravej dlani, hlaveň dopredu; pri výstrele krátky ráz dozadu a nahor
      this.held.position.copy(aim.r); this.held.position.y += skin.position.y; this.held.position.z += this.kick * 0.05;
      // Sklon hrudníka aj predmetu okolo toho istého bodu na páse.
      const pitch=this.pitch=smooth(this.pitch||0,this.aimPitch||0,16,dt);
      b[10].rotation.x=pitch;
      this.held.position.y-=.99+skin.position.y;
      this.held.position.applyAxisAngle(_m.set(1,0,0),pitch);
      this.held.position.y+=.99+skin.position.y;
      this.held.rotation.set(pitch+this.kick*.14,0,0);
    } else {
      // predmet v pravej dlani podľa aktuálnej polohy predlaktia
      m.root.updateMatrixWorld(true);
      _t.set(F0.x * FORE, F0.y * FORE, F0.z * FORE).applyMatrix4(b[8].matrixWorld);
      m.root.worldToLocal(_t);
      this.held.position.copy(_t);
      this.held.rotation.set(key === 'vodka' ? 0 : -0.25 * (1 - stab), 0, 0);
    }
  };
  const _dispose = RemotePlayer.prototype.dispose;
  RemotePlayer.prototype.dispose = function () { if(this.lens){this.lens.geometry.dispose();this.lens.material.dispose();} if (this.held) { this.model.root.remove(this.held); this.held = null; } _dispose.call(this); };
}

// Výstrel iného hráča: nájdi strelca, daj zbrani ráz, záblesk presuň k ústiu hlavne a na okamih rozsvieť okolie.
const MP_MUZZLE = { rifle: new THREE.Vector3(0, 0.069, -0.72), pistol: new THREE.Vector3(0, 0.074, -0.16) };
const _mpAt = new THREE.Vector3();
function mpShotFx(g, origin, dir, w, shooter) {
  if (w !== 'rifle' && w !== 'pistol') return null;
  const W = g.world;
  if (!shooter) {
    const ax = W.absX(origin.x), az = W.absZ(origin.z);
    let best = 3.5;
    for (const r of MP.peers.values()) {
      if (r.dead || r.veh || r.weapon !== w) continue;
      const d = Math.hypot(r.pos.x - ax, r.pos.y - origin.y + 0.6, r.pos.z - az);
      if (d < best) { best = d; shooter = r; }
    }
  }
  let at = null;
  if (shooter) {
    shooter.kick = 1;
    if (shooter.held && shooter.heldKey === w) {
      shooter.model.root.updateMatrixWorld(true);
      at = _mpAt.copy(MP_MUZZLE[w]).applyMatrix4(shooter.held.matrixWorld);
    }
  }
  const L = at || origin;
  // svetlo hlavne (existuje stále – nič sa neprekompiluje); dosah ~14 m okolo strelca
  if (g.muzzleL && L.distanceTo(g.camera.position) < 160) { g.muzzleL.position.copy(L).addScaledVector(dir, 0.3); g.muzzleL.intensity = w === 'rifle' ? 45 : 35; g.muzzleT = 0.06; }
  return at;
}
