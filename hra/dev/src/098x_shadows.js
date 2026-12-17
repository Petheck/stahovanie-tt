// =====================================================================
//  TIENE: kontaktné tiene pod autami, autobusmi, tankami, lietadlami a ľuďmi
//  spoločné dávky aj pre vzdialených hráčov bez lokálnej fyziky
// =====================================================================
class ContactShadows {
  constructor(scene) {
    const mk = (round) => canvasTex(128, (g, s) => {
      g.clearRect(0, 0, s, s);
      if (round) { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); return; }
      // zaoblený obdĺžnik s mäkkým okrajom (auto)
      for (let i = 0; i < 18; i++) { const t = i / 18, m = 4 + t * 30; g.fillStyle = `rgba(0,0,0,${0.06 + t * 0.05})`; g.beginPath(); g.roundRect ? g.roundRect(m, m * 0.6, s - 2 * m, s - 1.2 * m, 30 - t * 18) : g.rect(m, m * 0.6, s - 2 * m, s - 1.2 * m); g.fill(); }
    }, { repeat: false });
    const mat = (tex) => {
      const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, fog: true });
      m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aOp; varying float vOp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp = aOp;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOp;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= vOp;'); };
      return m;
    };
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const mkIM = (tex, cap) => { const g = geo.clone(); const op = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); g.setAttribute('aOp', op); const im = new THREE.InstancedMesh(g, mat(tex), cap); im.frustumCulled = false; im.renderOrder = 3; im.count = 0; scene.add(im); im.userData.op = op; return im; };
    this.veh = mkIM(mk(false), 160); this.chr = mkIM(mk(true), 220);
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.e = new THREE.Euler();
  }
  // rozmery vozidla (zo zostavy modelu, raz)
  dims(v) {
    if (v._csd) return v._csd;
    // pôdorys z fyzikálnych tvarov (svetelné kužele a pod. by rozmer skreslili)
    let hx = 0.9, hz = 2.2, ylo = -0.5;
    if (v.body && v.body.shapes.length) { hx = 0; hz = 0; ylo = 1e9; v.body.shapes.forEach((sh, k) => { const o = v.body.shapeOffsets[k], e = sh.halfExtents || { x: sh.radius || 1, y: sh.radius || 1, z: sh.radius || 1 }; hx = Math.max(hx, Math.abs(o.x) + e.x); hz = Math.max(hz, Math.abs(o.z) + e.z); ylo = Math.min(ylo, o.y - e.y); }); }
    if (v.vehicle) ylo = Math.min(ylo, -(v.vehicle.wheelInfos[0].suspensionRestLength + v.vehicle.wheelInfos[0].radius));
    return (v._csd = [hx * 2 * 1.45, hz * 2 * 1.22, ylo]);
  }
  update() {
    const cam = game.camera.position, R2 = 160 * 160;
    let n = 0; const V = this.veh, op = V.userData.op.array;
    for (const v of game.vehicles) {
      if (n >= 160 || !v.root || !v.root.visible || v.carriedBy) continue;
      const rp = v.renderPos; if ((rp.x - cam.x) ** 2 + (rp.z - cam.z) ** 2 > R2) continue;
      const [w, l, y0] = this.dims(v);
      // zem pod vozidlom: kolesá v kontakte, inak terén
      let gy = null;
      if (v.vehicle) { let s = 0, c = 0; for (const wi of v.vehicle.wheelInfos) if (wi.isInContact) { s += wi.raycastResult.hitPointWorld.y; c++; } if (c) gy = s / c; }
      if (gy === null) gy = (typeof TERR !== 'undefined' ? TERR.hObj(game.world.absX(rp.x), game.world.absZ(rp.z)) : 0) + (v.body && v.body.position.y < 5 && v.type !== 'jet' && v.type !== 'heli' && v.type !== 'attack' ? 0 : 0);
      const hgt = rp.y + y0 - gy; if (hgt > 25) continue;
      const fade = clamp(1 - hgt / 25, 0, 1) * (v.destroyed ? 0.9 : 1);
      this.e.setFromQuaternion(v.renderQuat, 'YXZ'); this.q.setFromAxisAngle(UP, this.e.y);
      const grow = 1 + Math.max(0, hgt) * 0.08;
      this.m4.compose(this.v.set(rp.x, gy + 0.05, rp.z), this.q, this.s.set(w * grow, 1, l * grow));
      V.setMatrixAt(n, this.m4); op[n] = (v.type === 'jet' || v.type === 'heli' || v.type === 'attack' ? 0.6 : 0.95) * fade; n++;
    }
    // Sieťové modely nie sú medzi fyzikálnymi vozidlami a postavami.
    for (const peer of MP.peers.values()) {
      if (n>=160 || peer.veh?.t!=='car' || !peer.vehicle?.visible) continue;
      const p=peer.vehicle.position;
      if ((p.x-cam.x)**2+(p.z-cam.z)**2>R2) continue;
      const spec=FLEET[peer.veh.m];
      const ground=TERR.hObj(peer.pos.x,peer.pos.z);
      const height=p.y-(spec?.base ?? .7)-ground;
      if(height>8)continue;
      this.e.setFromQuaternion(peer.vehicle.quaternion,'YXZ');
      this.m4.compose(this.v.set(p.x,ground+.05,p.z),this.q.setFromAxisAngle(UP,this.e.y),
        this.s.set((spec?.width||2)*1.45,1,(spec?.length||4.6)*1.22));
      V.setMatrixAt(n,this.m4);
      op[n++]=.95*clamp(1-height/8,0,1);
    }
    V.count = n; V.instanceMatrix.needsUpdate = true; V.userData.op.needsUpdate = true;
    let m = 0; const C = this.chr, opc = C.userData.op.array;
    const pl = game.player;
    for (const c of game.characters) {
      if (m >= 220 || c.dead || c.inVehicle || !c.model || !c.model.root.visible) continue;
      if (c === pl && game.fpView) continue;
      const p = c.renderPos || c.body.position; if ((p.x - cam.x) ** 2 + (p.z - cam.z) ** 2 > 90 * 90) continue;
      const feet = p.y - 0.9, gy = c.grounded ? feet : (typeof TERR !== 'undefined' ? TERR.hObj(game.world.absX(p.x), game.world.absZ(p.z)) : 0);
      const hgt = feet - gy; if (hgt > 6) continue;
      this.m4.compose(this.v.set(p.x, gy + 0.045, p.z), this.q.identity(), this.s.set(1.0, 1, 1.0));
      C.setMatrixAt(m, this.m4); opc[m] = 0.7 * clamp(1 - hgt / 6, 0, 1); m++;
    }
    for (const peer of MP.peers.values()) {
      if (m>=220 || peer.dead || peer.veh) continue;
      const p=peer.model.root.position;
      if ((p.x-cam.x)**2+(p.z-cam.z)**2>90*90) continue;
      const ground=TERR.hObj(peer.pos.x,peer.pos.z);
      if (p.y-ground>6) continue;
      this.m4.compose(this.v.set(p.x,ground+.045,p.z),this.q.identity(),this.s.set(1,1,1));
      C.setMatrixAt(m,this.m4);
      opc[m++]=.7*clamp(1-(p.y-ground)/6,0,1);
    }
    C.count = m; C.instanceMatrix.needsUpdate = true; C.userData.op.needsUpdate = true;
  }
}
// silnejší mesačný svit (zreteľné tiene áut, stromov, budov) a menej rozptýleného svetla
{
  const _st = Game.prototype.setTime;
  Game.prototype.setTime = function (h, silent) { _st.call(this, h, silent); const w = this.world; w.hemi.intensity = 0.44; w.sun.intensity = 0.62; w.sun.color.set(0xb8c8ff); };
}
NIGHT_LIGHTS.medium = [5, 2]; NIGHT_LIGHTS.high = [7, 4]; NIGHT_LIGHTS.ultra = [9, 6];
if (typeof PROFILES !== 'undefined' && PROFILES.ultra) PROFILES.ultra.ao = true;
Game.prototype.initShadows = function () { this.contactShadows = new ContactShadows(this.scene); };
Game.prototype.shadowTick = function () { if (this.contactShadows) this.contactShadows.update(); };
{ const _r = Game.prototype.render; Game.prototype.render = function () { this.shadowTick(); return _r.call(this); }; }
