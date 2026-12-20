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
        if (key === 'pistol' || key === 'rifle') {
          const parts=HANDS.firearm(key==='rifle');
          parts.mag.name='magazine';parts.slide.name='slide';o=parts.gun;
        }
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
  const handR=new V3(),handL=new V3(),gripQ=new THREE.Quaternion();
  const gripAngles=new THREE.Euler(),waist=new V3(0,.99,0);
  function firearmPose(r,skin,b,aim,dt){
    const m=r.motion,rifle=r.weapon==='rifle',u=m.action;
    const tilt=poseStep(u,0,.22)-poseStep(u,.73,1);
    const reachMag=poseStep(u,.06,.19)-poseStep(u,.78,.94);
    const release=poseStep(u,.15,.37)-poseStep(u,.56,.76);
    const lift=poseStep(u,.28,.46)-poseStep(u,.52,.73);
    // Po výstrele od pása nechaj hlaveň krátko v smere streľby.
    m.ready=Math.max(0,(m.ready||0)-dt/.38);
    const kick=r.kick,low=(1-m.aim)*.20*(1-poseStep(m.ready,0,.7))+.68*(m.draw||0)+.16*m.air;
    r.pitch=smooth(r.pitch||0,r.aimPitch||0,16,dt);
    const torso=clamp(r.pitch*.7+b[10].rotation.x,-.94,.83);
    b[10].rotation.x=torso;
    b[9].rotation.x=clamp(r.pitch-torso,-.53,.44);
    // Obe ruky sledujú rovnakú zbraň vrátane kopnutia a dráhy zásobníka.
    handR.copy(aim.r);
    handR.y+=.083*m.aim-.18*low-.1*tilt;
    handR.z+=kick*.05+tilt*.08;
    gripQ.setFromEuler(gripAngles.set(r.pitch-torso-low+kick*.14+tilt*.22,.20*tilt,-.49*tilt));
    const mag=r.magazine.position;
    mag.set(-.056*lift,-.21*release,.05*lift);
    r.slide.position.z=.029*kick;
    handL.subVectors(aim.l,aim.r);
    _p.set(-.02,rifle?-.072:-.052,rifle?-.123:.008).add(mag);
    handL.lerp(_p,reachMag).applyQuaternion(gripQ).add(handR);
    reach(b,7,8,1,handR,POLE_R);
    reach(b,3,4,-1,handL,POLE_L);
    r.held.position.copy(handR).sub(waist).applyQuaternion(b[10].quaternion).add(waist).add(skin.position);
    r.held.quaternion.copy(b[10].quaternion).multiply(gripQ);
  }
  const _update = RemotePlayer.prototype.update;
  RemotePlayer.prototype.update = function (dt) {
    _update.call(this, dt);
    const m = this.model, skin = m.skin;
    const falling=this.fallen>game.time&&!this.dead&&!this.veh;
    if(falling){
      m.root.rotation.x=1.48*Math.min(1,(this.fallen-game.time)/.45);
      m.root.position.y+=.23;
    }
    const free=!this.veh&&!this.dead&&!this.transfer&&!falling&&this.cycle==null&&!(this.motionInput?.[3]&4);
    // bodnutie nožom: nápräh, výpad dopredu a späť (rovnaké časovanie ako úder päsťou)
    let stab = 0;
    if (free && skin && this.weapon === 'knife' && this.strike > 0) {
      const b = skin.skeleton.bones, { wind, hit, twist } = HANDS.beat(1 - this.strike);
      _t.copy(STAB.rest).lerp(STAB.wind, wind).addScaledVector(_d.subVectors(STAB.hit, STAB.rest), hit);
      reach(b, 7, 8, 1, _t, POLE_STAB);
      b[10].rotation.y = 0.3 * twist; b[0].rotation.y = 0.12 * twist;
      stab = hit;
      this.strike = Math.max(0, this.strike - dt / 0.56);
    }
    const key = this.weapon, show = free && !!skin && m.root.visible && ['pistol', 'rifle', 'knife', 'torch', 'vodka'].includes(key);
    if (this.heldKey !== (show ? key : null)) {
      if (this.held) { m.root.remove(this.held); this.held = null; }
      this.magazine=this.slide=null;
      this.heldKey = show ? key : null;
      if (show) { this.held = prop(key); if (this.held) {
        m.root.add(this.held);
        this.magazine=this.held.getObjectByName('magazine');
        this.slide=this.held.getObjectByName('slide');
      } }
    }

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
      firearmPose(this,skin,b,aim,dt);
    } else {
      const t=this.motion.action*1.9;
      const drink=key==='vodka'?poseStep(t,.15,.73)-poseStep(t,1.25,1.85):0;
      if(drink>0){
        b[9].rotation.x+=.28*drink;
        _t.set(.22,1.03,-.24).lerp(_p.set(.025,1.62,-.235),drink);
        reach(b,7,8,1,_t,POLE_R);
      }else if(key==='torch'){
        _t.set(.22,1.26,-.46);
        reach(b,7,8,1,_t,POLE_R);
        b[10].rotation.x=this.aimPitch*.65;
        b[9].rotation.x=this.aimPitch*.35;
      }
      // predmet v pravej dlani podľa aktuálnej polohy predlaktia
      m.root.updateMatrixWorld(true);
      _t.set(F0.x * FORE, F0.y * FORE, F0.z * FORE).applyMatrix4(b[8].matrixWorld);
      m.root.worldToLocal(_t);
      this.held.position.copy(_t);
      this.held.rotation.set(key==='vodka'?1.65*drink:key==='torch'?this.aimPitch:-.25*(1-stab), 0, 0);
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
    if(shooter.motion)shooter.motion.ready=1;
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
