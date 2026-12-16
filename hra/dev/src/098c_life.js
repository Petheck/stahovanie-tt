
// =====================================================================
//  DEŇ A NOC – nočná obloha, hviezdy, osvetlené okná, lampy (svetelné
//  kužele na zemi + najbližšie lampy ako skutočné svetlá), svetlomety, baterka
// =====================================================================
Game.prototype.initLife = function () {
  const T = cityTextures(), g = this.base.group;
  // svetelné škvrny pod lampami (aditívne, bez tieňov – lacné)
  this.poolMat = new THREE.MeshBasicMaterial({ map: T.pool, color: 0xffa858, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.5, 1.5) });
  const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const glowGeo = new THREE.BoxGeometry(0.28, 0.06, 0.5).translate(0, 6.24, 1.45);
  this.nightTiles = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const addPools = (heads, size, y, tile) => {
    const n = heads.length / 2; if (!n) return null;
    const pm = new THREE.InstancedMesh(poolGeo, this.poolMat, n);
    for (let i = 0; i < n; i++) { m4.compose(p.set(heads[i * 2], 0.075, heads[i * 2 + 1]), q.identity(), s.set(size, 1, size)); pm.setMatrixAt(i, m4); }
    pm.computeBoundingSphere(); pm.visible = false; pm.renderOrder = 2; g.add(pm);
    return pm;
  };
  for (const im of this.city.lampTiles) {
    const pools = addPools(im.userData.heads, 17, 0.075, im);
    const glow = new THREE.InstancedMesh(glowGeo, glowMat, im.count); glow.instanceMatrix = im.instanceMatrix; glow.boundingSphere = im.boundingSphere; glow.visible = false; g.add(glow);
    this.nightTiles.push({ tile: im, pools, glow, heads: im.userData.heads, y: 6.2 });
  }
  // stĺpy osvetlenia na základni
  if (this.base.lampSpots) {
    const heads = []; for (const sp of this.base.lampSpots) heads.push(sp[0], sp[1]);
    const pools = addPools(heads, 36, 0.08, null);
    this.nightTiles.push({ tile: null, pools, glow: null, heads, y: 13.4 });
  }
  // hviezdy
  const sp = []; for (let i = 0; i < 850; i++) { const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u); const y = Math.abs(u); sp.push(Math.cos(a) * r * 4000, y * 4000 + 100, Math.sin(a) * r * 4000); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xdfe6ff, size: 1, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85, depthWrite: false }));
  this.stars.visible = false; this.stars.frustumCulled = false; this.stars.renderOrder = -9; this.scene.add(this.stars);
  this.night = false;
};
// svetlá vytvorené raz (zmena počtu svetiel = jednorazová rekompilácia shaderov)
Game.prototype.ensureLights = function () {
  if (this.lampLights) return;
  this.lampLights = [];
  for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffb468, 0, 30, 1.3); this.scene.add(l); this.lampLights.push(l); }
  this.flash = new THREE.SpotLight(0xfff2dc, 0, 48, 0.42, 0.55, 1.1); this.scene.add(this.flash); this.scene.add(this.flash.target);
  this.headL = new THREE.SpotLight(0xfff0d0, 0, 75, 0.55, 0.5, 1.1); this.scene.add(this.headL); this.scene.add(this.headL.target);
};
Game.prototype.setNight = function (on, silent) {
  const w = this.world;
  if (!this._day) this._day = { top: SKY_TOP.clone(), hor: SKY_HORIZON.clone(), bot: SKY_BOTTOM.clone(), hemi: w.hemi.intensity, hemiC: w.hemi.color.clone(), hemiG: w.hemi.groundColor.clone(), sun: w.sun.intensity, sunC: w.sun.color.clone(), exp: this.renderer.toneMappingExposure, env: this.scene.environment, cloud: w.clouds ? w.clouds.material.color.clone() : null };
  const d = this._day;
  this.night = on; this.settings.night = on; this.settings.save();
  this.ensureLights();
  if (on) {
    SKY_TOP.set(0x040915); SKY_HORIZON.set(0x18223a); SKY_BOTTOM.set(0x0a0d14);
    w.hemi.intensity = 1.25; w.hemi.color.set(0x506392); w.hemi.groundColor.set(0x221f1c);
    w.sun.intensity = 0.42; w.sun.color.set(0x98aef0);
    this.renderer.toneMappingExposure = 1.05; this.scene.environment = null;
    if (w.clouds) w.clouds.material.color.set(0x283040);
  } else {
    SKY_TOP.copy(d.top); SKY_HORIZON.copy(d.hor); SKY_BOTTOM.copy(d.bot);
    w.hemi.intensity = d.hemi; w.hemi.color.copy(d.hemiC); w.hemi.groundColor.copy(d.hemiG);
    w.sun.intensity = d.sun; w.sun.color.copy(d.sunC);
    this.renderer.toneMappingExposure = d.exp; this.scene.environment = d.env;
    if (w.clouds && d.cloud) w.clouds.material.color.copy(d.cloud);
    for (const l of this.lampLights) l.intensity = 0;
    this.headL.intensity = 0;
  }
  this.scene.fog.color.copy(SKY_HORIZON); if (this.scene.background && this.scene.background.isColor) this.scene.background.copy(SKY_HORIZON);
  CITY_UNI.uNight.value = on ? 1 : 0;
  this.stars.visible = on;
  this.lifeT = 0;
  const cb = document.getElementById('setNight'); if (cb) cb.checked = on;
  if (!silent) this.hud.message(on ? 'Noc – mesto osvetľujú lampy · <b>L</b> baterka' : 'Deň', 2);
};
Game.prototype.toggleFlashlight = function () {
  this.ensureLights();
  this.flashOn = !this.flashOn;
  this.audio.click();
};
Game.prototype.lifeTick = function (dt) {
  if (!this.nightTiles) return;
  const cam = this.camera.position, gx0 = this.base.group.position.x, gz0 = this.base.group.position.z;
  if (this.stars) this.stars.position.copy(cam);
  // baterka – z kamery smerom pohľadu
  if (this.flash) {
    const on = this.flashOn && !this.player.inVehicle && !this.player.dead;
    this.flash.intensity = on ? (this.night ? 70 : 40) : 0;
    if (on) {
      const f = this.camera.getWorldDirection(_v1);
      this.flash.position.copy(cam).addScaledVector(f, 0.4); this.flash.position.y -= 0.25;
      this.flash.target.position.copy(cam).addScaledVector(f, 12);
    }
  }
  // svetlomety vozidla hráča v noci
  if (this.headL) {
    const v = this.player.inVehicle, on = this.night && v && (v.type === 'car' || v.type === 'tank') && !v.destroyed;
    this.headL.intensity = on ? 160 : 0;
    if (on) { const f = v.forward(_v1), bp = v.renderPos; this.headL.position.set(bp.x + f.x * 2.3, bp.y + 0.6, bp.z + f.z * 2.3); this.headL.target.position.set(bp.x + f.x * 25, bp.y - 1.5, bp.z + f.z * 25); }
  }
  if (!this.night) {
    if (this.lifeVis) { for (const t of this.nightTiles) { if (t.pools) t.pools.visible = false; if (t.glow) t.glow.visible = false; } this.lifeVis = false; }
    return;
  }
  this.lifeT = (this.lifeT || 0) - dt;
  if (this.lifeT > 0) return;
  this.lifeT = 0.35; this.lifeVis = true;
  // viditeľnosť škvŕn/žiaroviek podľa vzdialenosti + 4 najbližšie lampy ako skutočné svetlá
  const best = [];
  const ax = cam.x - gx0, az = cam.z - gz0;
  for (const t of this.nightTiles) {
    const bs = t.pools && t.pools.boundingSphere;
    let near = true;
    if (bs) { const dx = bs.center.x - ax, dz = bs.center.z - az; near = dx * dx + dz * dz < (900 + bs.radius) ** 2; }
    if (t.pools) t.pools.visible = near;
    if (t.glow) t.glow.visible = near && t.tile.visible;
    if (!near) continue;
    const h = t.heads;
    for (let i = 0; i < h.length; i += 2) {
      const dx = h[i] - ax, dz = h[i + 1] - az, d2 = dx * dx + dz * dz;
      if (d2 > 140 * 140) continue;
      if (best.length < 4) { best.push([d2, h[i], h[i + 1], t.y]); best.sort((a, b) => a[0] - b[0]); }
      else if (d2 < best[3][0]) { best[3] = [d2, h[i], h[i + 1], t.y]; best.sort((a, b) => a[0] - b[0]); }
    }
  }
  this.lampLights.forEach((l, i) => {
    const b = best[i];
    if (!b) { l.intensity = 0; return; }
    l.intensity = b[3] > 10 ? 260 : 75; l.distance = b[3] > 10 ? 55 : 28;
    l.position.set(b[1] + gx0, b[3] - 0.3, b[2] + gz0);
  });
};
