
// =====================================================================
//  EFEKTY – pooly častíc, ohnivé gule, tlakové vlny, trosky, stopovky
// =====================================================================
class ParticleSystem {
  constructor(scene, cap, additive) {
    this.cap = cap; this.n = 0;
    this.pos = new Float32Array(cap * 3);
    this.col = new Float32Array(cap * 4);
    this.size = new Float32Array(cap);
    this.vel = new Float32Array(cap * 3);
    this.life = new Float32Array(cap);
    this.maxLife = new Float32Array(cap);
    this.s0 = new Float32Array(cap); this.s1 = new Float32Array(cap);
    this.a0 = new Float32Array(cap);
    this.drag = new Float32Array(cap); this.grav = new Float32Array(cap);
    this.c0 = new Float32Array(cap * 3); this.c1 = new Float32Array(cap * 3);
    const geo = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage);
    this.aSize = new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.aPos); geo.setAttribute('pcolor', this.aCol); geo.setAttribute('psize', this.aSize);
    geo.setDrawRange(0, 0);
    this.uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uScale: { value: 800 } }]);
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `attribute vec4 pcolor; attribute float psize; uniform float uScale; varying vec4 vCol;
        #include <fog_pars_vertex>
        void main(){ vCol = pcolor; vec4 mvPosition = modelViewMatrix * vec4(position,1.0);
          gl_PointSize = clamp(psize * uScale / max(0.5, -mvPosition.z), 1.0, 900.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `varying vec4 vCol;
        #include <fog_pars_fragment>
        void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard;
          float a = vCol.a * ${additive ? 'pow(1.0 - r, 1.6)' : 'smoothstep(1.0, 0.25, r)'};
          gl_FragColor = vec4(vCol.rgb * ${additive ? '2.4' : '1.0'}, a);
          ${additive ? '#ifdef USE_FOG\n gl_FragColor.a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);\n#endif' : '#include <fog_fragment>'}
        }`,
      transparent: true, depthWrite: false, fog: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 5 : 4;
    scene.add(this.points);
  }
  emit(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, drag = 0, grav = 0, r1 = r, g1 = g, b1 = b) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    const i3 = i * 3;
    this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z;
    this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    this.life[i] = 0; this.maxLife[i] = life;
    this.s0[i] = s0; this.s1[i] = s1; this.a0[i] = a;
    this.drag[i] = drag; this.grav[i] = grav;
    this.c0[i3] = r; this.c0[i3 + 1] = g; this.c0[i3 + 2] = b;
    this.c1[i3] = r1; this.c1[i3 + 1] = g1; this.c1[i3 + 2] = b1;
    this.size[i] = s0;
    this.col[i * 4] = r; this.col[i * 4 + 1] = g; this.col[i * 4 + 2] = b; this.col[i * 4 + 3] = a;
  }
  _copy(from, to) {
    const f3 = from * 3, t3 = to * 3;
    for (let k = 0; k < 3; k++) {
      this.pos[t3 + k] = this.pos[f3 + k]; this.vel[t3 + k] = this.vel[f3 + k];
      this.c0[t3 + k] = this.c0[f3 + k]; this.c1[t3 + k] = this.c1[f3 + k];
    }
    for (let k = 0; k < 4; k++) this.col[to * 4 + k] = this.col[from * 4 + k];
    this.life[to] = this.life[from]; this.maxLife[to] = this.maxLife[from];
    this.s0[to] = this.s0[from]; this.s1[to] = this.s1[from]; this.a0[to] = this.a0[from];
    this.drag[to] = this.drag[from]; this.grav[to] = this.grav[from]; this.size[to] = this.size[from];
  }
  update(dt) {
    let i = 0;
    while (i < this.n) {
      this.life[i] += dt;
      if (this.life[i] >= this.maxLife[i]) { this.n--; if (i !== this.n) this._copy(this.n, i); continue; }
      const t = this.life[i] / this.maxLife[i];
      const i3 = i * 3;
      const dr = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i3] *= dr; this.vel[i3 + 1] = this.vel[i3 + 1] * dr - this.grav[i] * dt; this.vel[i3 + 2] *= dr;
      this.pos[i3] += this.vel[i3] * dt; this.pos[i3 + 1] += this.vel[i3 + 1] * dt; this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      if (this.pos[i3 + 1] < 0.05) { this.pos[i3 + 1] = 0.05; this.vel[i3 + 1] = Math.abs(this.vel[i3 + 1]) * 0.3; }
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * Math.sqrt(t);
      const i4 = i * 4;
      this.col[i4] = this.c0[i3] + (this.c1[i3] - this.c0[i3]) * t;
      this.col[i4 + 1] = this.c0[i3 + 1] + (this.c1[i3 + 1] - this.c0[i3 + 1]) * t;
      this.col[i4 + 2] = this.c0[i3 + 2] + (this.c1[i3 + 2] - this.c0[i3 + 2]) * t;
      this.col[i4 + 3] = this.a0[i] * (t < 0.1 ? t / 0.1 : 1 - (t - 0.1) / 0.9);
      i++;
    }
    const g = this.points.geometry;
    g.setDrawRange(0, this.n);
    this.aPos.needsUpdate = true; this.aCol.needsUpdate = true; this.aSize.needsUpdate = true;
    // aktualizuj len použitú časť bufferu
    this.aPos.clearUpdateRanges(); this.aPos.addUpdateRange(0, this.n * 3);
    this.aCol.clearUpdateRanges(); this.aCol.addUpdateRange(0, this.n * 4);
    this.aSize.clearUpdateRanges(); this.aSize.addUpdateRange(0, this.n);
  }
  shift(dx, dz) { for (let i = 0; i < this.n; i++) { this.pos[i * 3] += dx; this.pos[i * 3 + 2] += dz; } }
  clear() { this.n = 0; }
}

class Effects {
  constructor(scene) {
    this.scene = scene;
    this.fire = new ParticleSystem(scene, 2500, true);
    this.smoke = new ParticleSystem(scene, 2500, false);
    this.trauma = 0;
    // ohnivé gule
    this.balls = [];
    const ballGeo = new THREE.IcosahedronGeometry(1, 2);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(ballGeo, new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: true }));
      m.visible = false; m.renderOrder = 6; scene.add(m);
      this.balls.push({ mesh: m, t: 0, life: 0, size: 1, active: false });
    }
    // tlakové vlny
    this.rings = [];
    const ringGeo = new THREE.RingGeometry(0.85, 1, 48); ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xfff0d0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      m.visible = false; scene.add(m);
      this.rings.push({ mesh: m, t: 0, life: 0, size: 1, active: false });
    }
    // trosky
    this.debrisCap = 260;
    this.debris = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.9, flatShading: true }), this.debrisCap);
    this.debris.count = 0; this.debris.frustumCulled = false; this.debris.castShadow = true;
    scene.add(this.debris);
    this.debrisData = [];
    // záblesky z hlavne
    this.flashes = [];
    const fg = new THREE.PlaneGeometry(1, 1);
    const fgeo = mergeGeometries([fg.clone().toNonIndexed(), fg.clone().rotateY(Math.PI / 2).toNonIndexed(), fg.clone().rotateX(Math.PI / 2).toNonIndexed()]);
    const ftex = canvasTex(64, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(255,255,220,1)'); gr.addColorStop(0.3, 'rgba(255,190,80,0.9)'); gr.addColorStop(1, 'rgba(255,120,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); }, { repeat: false });
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(fgeo, new THREE.MeshBasicMaterial({ map: ftex, color: new THREE.Color(3, 2.7, 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.visible = false; scene.add(m);
      this.flashes.push({ mesh: m, t: 0, active: false });
    }
    // svetelné záblesky
    this.lights = [];
    for (let i = 0; i < 1; i++) {
      const l = new THREE.PointLight(0xffa050, 0, 60, 1.6);
      scene.add(l); this.lights.push({ light: l, t: 0, life: 0, power: 0 });
    }
    // stopovky
    this.tracerCap = 500;
    const tgeo = new THREE.BoxGeometry(1, 1, 1); tgeo.translate(0, 0, 0.5);
    this.tracers = new THREE.InstancedMesh(tgeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd27a).multiplyScalar(4), fog: true }), this.tracerCap);
    this.tracers.count = 0; this.tracers.frustumCulled = false;
    scene.add(this.tracers);
    this.tracerIdx = 0;
  }
  setScale(h, fov) {
    const sc = h / (2 * Math.tan(fov * DEG / 2));
    this.fire.uniforms.uScale.value = sc; this.smoke.uniforms.uScale.value = sc;
  }
  shake(amount) { this.trauma = Math.min(1.2, this.trauma + amount); }
  shakeAt(pos, power) {
    const d = pos.distanceTo(game.camera.position);
    this.shake(power * clamp(1 - d / (140 * Math.sqrt(power + 0.2)), 0, 1));
  }
  flash(pos, dir, size = 1) {
    const f = this.flashes.find((x) => !x.active) || this.flashes[0];
    f.active = true; f.t = 0;
    f.mesh.visible = true; f.mesh.position.copy(pos);
    f.mesh.scale.setScalar(size * rand(0.8, 1.2));
    if (dir) f.mesh.quaternion.setFromUnitVectors(_v1.set(0, 0, 1), dir); else f.mesh.quaternion.identity();
    f.mesh.rotateZ(rand(0, 6));
    for (let i = 0; i < 2; i++) this.smoke.emit(pos.x, pos.y, pos.z, (dir ? dir.x * 3 : 0) + rand(-0.5, 0.5), rand(0.2, 1), (dir ? dir.z * 3 : 0) + rand(-0.5, 0.5), rand(0.4, 0.8), 0.2 * size, 1.2 * size, 0.7, 0.7, 0.68, 0.25, 1.5, -0.4);
  }
  lightFlash(pos, power, life = 0.25) {
    let l = this.lights[0];
    for (const x of this.lights) if (x.t >= x.life) { l = x; break; }
    l.light.position.copy(pos); l.t = 0; l.life = life; l.power = power;
  }
  impact(pos, normal, kind = 'dirt') {
    const nx = normal ? normal.x : 0, ny = normal ? normal.y : 1, nz = normal ? normal.z : 0;
    if (kind === 'metal') {
      for (let i = 0; i < 6; i++) this.fire.emit(pos.x, pos.y, pos.z, nx * 6 + rand(-5, 5), ny * 6 + rand(-2, 6), nz * 6 + rand(-5, 5), rand(0.15, 0.35), 0.08, 0.03, 1, 0.8, 0.4, 1, 1, 9.8);
      this.smoke.emit(pos.x, pos.y, pos.z, nx, ny + 0.5, nz, 0.6, 0.3, 1.2, 0.5, 0.5, 0.5, 0.35, 1, -0.3);
    } else if (kind === 'flesh') {
      for (let i = 0; i < 5; i++) this.smoke.emit(pos.x, pos.y, pos.z, rand(-1.5, 1.5), rand(0, 2), rand(-1.5, 1.5), rand(0.3, 0.5), 0.12, 0.3, 0.55, 0.05, 0.04, 0.9, 2, 6);
    } else {
      const c = kind === 'concrete' ? [0.7, 0.68, 0.64] : [0.48, 0.42, 0.3];
      for (let i = 0; i < 3; i++) this.smoke.emit(pos.x, pos.y, pos.z, nx * 2 + rand(-1, 1), ny * 2 + rand(0, 2), nz * 2 + rand(-1, 1), rand(0.5, 1.0), 0.2, rand(0.8, 1.6), c[0], c[1], c[2], 0.6, 2, 1);
      for (let i = 0; i < 4; i++) this.smoke.emit(pos.x, pos.y, pos.z, nx * 4 + rand(-3, 3), ny * 5 + rand(1, 5), nz * 4 + rand(-3, 3), rand(0.4, 0.7), 0.07, 0.05, c[0] * 0.6, c[1] * 0.6, c[2] * 0.6, 1, 0.5, 12);
    }
  }
  explosion(pos, size = 1, onGround = true) {
    // ohnivá guľa
    const b = this.balls.find((x) => !x.active) || this.balls[0];
    b.active = true; b.t = 0; b.life = 0.55 + size * 0.25; b.size = 4.5 * size;
    b.mesh.position.copy(pos); b.mesh.visible = true;
    // oheň
    const nFire = Math.floor(26 * Math.min(size, 2.5));
    for (let i = 0; i < nFire; i++) {
      const a = rand(0, Math.PI * 2), e = rand(-0.2, 1), sp = rand(3, 13) * size;
      this.fire.emit(pos.x, pos.y, pos.z, Math.cos(a) * sp * (1 - Math.abs(e) * 0.5), e * sp + 2, Math.sin(a) * sp * (1 - Math.abs(e) * 0.5), rand(0.4, 1.0), 1.5 * size, 4.5 * size, 1, 0.75, 0.35, 0.9, 2.5, -2, 0.9, 0.25, 0.05);
    }
    // iskry
    for (let i = 0; i < 24 * Math.min(size, 2); i++) {
      const sp = rand(12, 35) * Math.sqrt(size);
      _v1.set(rand(-1, 1), rand(0.1, 1), rand(-1, 1)).normalize().multiplyScalar(sp);
      this.fire.emit(pos.x, pos.y, pos.z, _v1.x, _v1.y, _v1.z, rand(0.5, 1.4), 0.25, 0.1, 1, 0.85, 0.5, 1, 0.6, 9.8);
    }
    // dym
    const nSmoke = Math.floor(22 * Math.min(size, 2.5));
    for (let i = 0; i < nSmoke; i++) {
      const sp = rand(1, 6) * size;
      _v1.set(rand(-1, 1), rand(0, 1.2), rand(-1, 1)).normalize().multiplyScalar(sp);
      const g = rand(0.12, 0.25);
      this.smoke.emit(pos.x + rand(-1, 1) * size, pos.y + rand(0, 1) * size, pos.z + rand(-1, 1) * size, _v1.x, _v1.y + 2, _v1.z, rand(2.5, 5.5), 2 * size, rand(7, 12) * size, g, g, g * 0.95, 0.75, 0.7, -0.6, 0.35, 0.34, 0.33);
    }
    if (onGround) {
      // prach po zemi
      for (let i = 0; i < 16 * size; i++) {
        const a = rand(0, Math.PI * 2), sp = rand(8, 18) * size;
        this.smoke.emit(pos.x, Math.max(0.3, pos.y - 0.5), pos.z, Math.cos(a) * sp, rand(0.3, 1.5), Math.sin(a) * sp, rand(1.5, 3), 1.5 * size, 5 * size, 0.55, 0.5, 0.42, 0.55, 2.2, 0);
      }
      // tlaková vlna
      const r = this.rings.find((x) => !x.active) || this.rings[0];
      r.active = true; r.t = 0; r.life = 0.5; r.size = 22 * size;
      r.mesh.position.set(pos.x, Math.max(0.15, pos.y - 0.8), pos.z); r.mesh.visible = true;
    }
    // trosky
    const nDeb = Math.floor(8 + 10 * Math.min(size, 2));
    for (let i = 0; i < nDeb; i++) this.addDebris(pos, size);
    this.lightFlash(pos, 900 * size, 0.35 + 0.1 * size);
    this.shakeAt(pos, 0.7 * size);
  }
  addDebris(pos, size = 1) {
    if (this.debrisData.length >= this.debrisCap) this.debrisData.shift();
    const sp = rand(6, 22) * Math.sqrt(size);
    _v1.set(rand(-1, 1), rand(0.3, 1.3), rand(-1, 1)).normalize().multiplyScalar(sp);
    this.debrisData.push({ p: pos.clone(), v: _v1.clone(), r: new THREE.Euler(rand(0, 6), rand(0, 6), 0), w: new THREE.Vector3(rand(-8, 8), rand(-8, 8), rand(-8, 8)), s: new THREE.Vector3(rand(0.15, 0.7), rand(0.1, 0.4), rand(0.15, 0.9)).multiplyScalar(Math.sqrt(size)), life: 0, max: rand(6, 10), smoke: Math.random() < 0.35 });
  }
  burn(pos, intensity, dt, wind = true) {
    // dym a oheň z poškodeného vozidla – intensity 0..1 dym, >1 aj oheň
    const rate = intensity * 30 * dt;
    let n = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const g = intensity > 1 ? rand(0.08, 0.16) : rand(0.3, 0.45);
      this.smoke.emit(pos.x + rand(-0.5, 0.5), pos.y + rand(0, 0.5), pos.z + rand(-0.5, 0.5), rand(-0.5, 0.5) + (wind ? 1.2 : 0), rand(2, 4), rand(-0.5, 0.5) + (wind ? 0.5 : 0), rand(2.5, 4.5), 0.8, 4.5, g, g, g, 0.55, 0.3, -0.5);
      if (intensity > 1) this.fire.emit(pos.x + rand(-0.7, 0.7), pos.y + rand(-0.2, 0.4), pos.z + rand(-0.7, 0.7), rand(-0.3, 0.3), rand(1.5, 3.5), rand(-0.3, 0.3), rand(0.35, 0.7), 1.0, 0.3, 1, 0.6, 0.2, 0.9, 0.5, -1, 0.9, 0.25, 0.05);
    }
  }
  dust(pos, radius, strength, dt) {
    // prach pod rotormi
    const n = Math.floor(strength * 40 * dt + Math.random());
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), r = rand(0.3, 1) * radius;
      const x = pos.x + Math.cos(a) * r, z = pos.z + Math.sin(a) * r;
      this.smoke.emit(x, 0.4, z, Math.cos(a) * rand(8, 16), rand(0.5, 2.5), Math.sin(a) * rand(8, 16), rand(1, 2.2), 1.2, 4.5, 0.62, 0.56, 0.45, 0.35 * Math.min(1, strength), 1.4, 0);
    }
  }
  tracer(i, pos, vel, len, thick) {
    // vykreslenie jednej stopovky (volá sa každú snímku pre aktívne náboje)
    if (this.tracers.count >= this.tracerCap) return;
    const sp = vel.length();
    if (sp < 1) return;
    _v1.copy(vel).divideScalar(sp);
    _q1.setFromUnitVectors(_v2.set(0, 0, -1), _v1);
    _m1.compose(pos, _q1, _v3.set(thick, thick, Math.min(len, sp * 0.03)));
    this.tracers.setMatrixAt(this.tracers.count++, _m1);
  }
  update(dt) {
    this.fire.update(dt); this.smoke.update(dt);
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    for (const b of this.balls) {
      if (!b.active) continue;
      b.t += dt; const t = b.t / b.life;
      if (t >= 1) { b.active = false; b.mesh.visible = false; continue; }
      b.mesh.scale.setScalar(b.size * (0.3 + 0.9 * Math.sqrt(t)));
      b.mesh.material.opacity = (1 - t) * 0.95;
      b.mesh.material.color.setRGB(3.5, (0.75 - t * 0.45) * 3.5, (0.35 - t * 0.3) * 3.5);
    }
    for (const r of this.rings) {
      if (!r.active) continue;
      r.t += dt; const t = r.t / r.life;
      if (t >= 1) { r.active = false; r.mesh.visible = false; continue; }
      r.mesh.scale.setScalar(1 + r.size * t);
      r.mesh.material.opacity = (1 - t) * 0.55;
    }
    for (const f of this.flashes) {
      if (!f.active) continue;
      f.t += dt;
      if (f.t > 0.05) { f.active = false; f.mesh.visible = false; }
    }
    for (const l of this.lights) {
      l.t += dt;
      l.light.intensity = l.t < l.life ? l.power * (1 - l.t / l.life) : 0;
    }
    // trosky
    let k = 0;
    for (let i = this.debrisData.length - 1; i >= 0; i--) {
      const d = this.debrisData[i];
      d.life += dt;
      if (d.life > d.max) { this.debrisData.splice(i, 1); continue; }
      if (d.p.y > d.s.y * 0.5 || d.v.y > 0.1) {
        d.v.y -= GRAVITY * dt;
        d.p.addScaledVector(d.v, dt);
        d.r.x += d.w.x * dt; d.r.y += d.w.y * dt; d.r.z += d.w.z * dt;
        if (d.smoke && d.life < 3 && Math.random() < 0.5) this.smoke.emit(d.p.x, d.p.y, d.p.z, 0, 0.5, 0, 1.2, 0.3, 1.5, 0.2, 0.2, 0.2, 0.5, 0.5, -0.3);
        if (d.p.y < d.s.y * 0.5) { d.p.y = d.s.y * 0.5; d.v.y *= -0.3; d.v.x *= 0.5; d.v.z *= 0.5; d.w.multiplyScalar(0.5); if (Math.abs(d.v.y) < 1.5) d.v.y = 0; }
      }
    }
    for (const d of this.debrisData) {
      const sc = d.life > d.max - 1 ? (d.max - d.life) : 1;
      _m1.compose(d.p, _q1.setFromEuler(d.r), _v1.copy(d.s).multiplyScalar(sc));
      this.debris.setMatrixAt(k++, _m1);
    }
    this.debris.count = k;
    this.debris.instanceMatrix.needsUpdate = true;
  }
  beginTracers() { this.tracers.count = 0; }
  endTracers() { this.tracers.instanceMatrix.needsUpdate = true; }
  shift(dx, dz) {
    this.fire.shift(dx, dz); this.smoke.shift(dx, dz);
    for (const b of this.balls) { b.mesh.position.x += dx; b.mesh.position.z += dz; }
    for (const r of this.rings) { r.mesh.position.x += dx; r.mesh.position.z += dz; }
    for (const d of this.debrisData) { d.p.x += dx; d.p.z += dz; }
    for (const l of this.lights) { l.light.position.x += dx; l.light.position.z += dz; }
  }
}

// =====================================================================
//  PROJEKTILY – guľky (raycast medzi snímkami), granáty tanku, rakety, strely, rušičky
// =====================================================================
const _rayRes = new CANNON.RaycastResult();
const _rayFrom = new CANNON.Vec3(), _rayTo = new CANNON.Vec3();

// raycast do fyzikálneho sveta, s možnosťou ignorovať teleso (vlastné vozidlo)
function physRay(from, to, mask = MASK_SHOT, ignore = null, ignore2 = null) {
  _rayFrom.set(from.x, from.y, from.z); _rayTo.set(to.x, to.y, to.z);
  _rayRes.reset();
  let o1, o2;
  if (ignore) { o1 = ignore.collisionResponse; ignore.collisionResponse = false; }
  if (ignore2) { o2 = ignore2.collisionResponse; ignore2.collisionResponse = false; }
  const TB = typeof TERR !== 'undefined' && TERR.bodies; if (TB) { for (const b of TB) b.collisionResponse = false; if (TERR.plane) TERR.plane.collisionResponse = false; }
  _rayOpt.collisionFilterMask = mask; game.physics.raycastClosest(_rayFrom, _rayTo, _rayOpt, _rayRes);
  if (TB) { for (const b of TB) b.collisionResponse = true; if (TERR.plane) TERR.plane.collisionResponse = true; }
  if (ignore) ignore.collisionResponse = o1;
  if (ignore2) ignore2.collisionResponse = o2;
  // terén (výškové pole) analyticky
  if (TB && (mask & CG.GROUND) && !window.__noTerrRay) {
    const th = TERR.ray(from, to);
    if (th && (!_rayRes.hasHit || th.dist < _rayRes.distance - 0.02)) {
      _rayRes.reset(); _rayRes.hasHit = true; _rayRes.distance = th.dist; _rayRes.body = game.world.groundBody;
      _rayRes.hitPointWorld.set(th.x, th.y, th.z); _rayRes.hitNormalWorld.set(th.nx, th.ny, th.nz);
    }
  }
  // budovy mesta (analyticky, aj mimo dosahu fyzikálnych telies)
  if ((mask & CG.STATIC) && game.city) {
    const ch = game.city.ray(from, to);
    if (ch && (!_rayRes.hasHit || ch.dist < _rayRes.distance - 0.05)) {
      _hitOut.point.copy(ch.point); _hitOut.normal.copy(ch.normal);
      const fb = game.city.fakeBody; fb.position.set(ch.point.x, ch.point.y, ch.point.z); fb.userData.bidx = ch.bidx;
      _hitOut.body = fb; _hitOut.dist = ch.dist;
      return _hitOut;
    }
  }
  if (!_rayRes.hasHit) return null;
  // zdieľaný výsledok (bez alokácií) – volajúci si ho musí skopírovať, ak ho potrebuje neskôr
  tv(_rayRes.hitPointWorld, _hitOut.point); tv(_rayRes.hitNormalWorld, _hitOut.normal);
  _hitOut.body = _rayRes.body; _hitOut.dist = _rayRes.distance;
  return _hitOut;
}
const _hitOut = { point: new THREE.Vector3(), normal: new THREE.Vector3(), body: null, dist: 0 };
// nastavenia lúča: jeden objekt s pevným tvarom (cannon doň zapisuje mode/from/to/result)
const _rayOpt = { collisionFilterMask: -1, collisionFilterGroup: -1, skipBackfaces: true, checkCollisionResponse: true, mode: 1, from: null, to: null, result: null, callback: () => {} };

// najbližší zásah postavy úsečkou (vertikálna kapsula)
function segCharacterHit(a, b, team, ignoreChar) {
  let best = null, bestT = Infinity;
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const segLen2 = dx * dx + dy * dy + dz * dz;
  for (const c of game.characters) {
    if (c === ignoreChar || c.dead || !c.hittable()) continue;
    if (team && c.team === team) continue;
    const p = c.body.position;
    // rýchle odmietnutie
    const cx = p.x - a.x, cz = p.z - a.z;
    let t = segLen2 > 0 ? (cx * dx + (p.y - a.y) * dy + cz * dz) / segLen2 : 0;
    t = clamp(t, 0, 1);
    const qx = a.x + dx * t - p.x, qz = a.z + dz * t - p.z;
    if (qx * qx + qz * qz > 0.6 * 0.6) continue;
    const qy = a.y + dy * t;
    const footY = p.y - 0.9, headY = p.y + 0.95;
    if (qy < footY - 0.1 || qy > headY + 0.1) continue;
    // presnejšie: 2D vzdialenosť priamky od osi
    if (qx * qx + qz * qz > 0.42 * 0.42) continue;
    if (t < bestT) { bestT = t; best = { char: c, t, point: new THREE.Vector3(a.x + dx * t, qy, a.z + dz * t), head: qy > p.y + 0.55 }; }
  }
  return best;
}

class Projectiles {
  constructor() {
    this.list = [];
    this.pool = [];
    this.missiles = [];
    this.flares = [];
  }
  _get() {
    const p = this.pool.pop() || { pos: new THREE.Vector3(), prev: new THREE.Vector3(), vel: new THREE.Vector3() };
    return p;
  }
  // kind: 'bullet' | 'shell' | 'rocket'
  spawn(kind, pos, vel, opts) {
    const p = this._get();
    p.kind = kind; p.pos.copy(pos); p.prev.copy(pos); p.vel.copy(vel);
    p.life = opts.life || (kind === 'bullet' ? 2.5 : 8);
    p.damage = opts.damage || 20;
    p.team = opts.team || 'neutral';
    p.owner = opts.owner || null;
    p.ownerBody = opts.ownerBody || null;
    p.ownerChar = opts.ownerChar || null;
    p.mpWeapon = kind==='bullet' && p.ownerChar===game.player ? game.player.weapon.key : null;
    if(p.mpWeapon && MP.room?.shot){
      p.mpId=++MP.seq;
      MP.room.shot({id:p.mpId,w:p.mpWeapon,dir:vel.clone().normalize().toArray(),
        origin:[game.world.absX(pos.x),pos.y,game.world.absZ(pos.z)]});
    }
    p.tracer = opts.tracer !== undefined ? opts.tracer : true;
    p.grav = opts.grav !== undefined ? opts.grav : (kind === 'bullet' ? 0.3 : 1);
    p.radius = opts.radius || 0; p.impulse = opts.impulse || 0; p.size = opts.size || 1;
    p.thick = opts.thick || 0.06;
    p.age = 0;
    p.net=p.owner===game.player&&p.ownerBody?startRound(kind,p.pos,p.vel):null;
    this.list.push(p);
    return p;
  }
  fireMissile(pos, vel, target, team, owner, ownerBody) {
    const m = new Missile(pos, vel, target, team, owner, ownerBody);
    if(owner===game.player)m.net=startRound('missile',m.pos,m.vel,target);
    m.targetRide=target?.veh?.ride;
    this.missiles.push(m);
    game.audio.launch(pos, 1.6, 1);
    return m;
  }
  dropFlare(pos, vel, team, remote=false) {
    if(!remote&&team===game.player.inVehicle?.team)startRound('flare',pos,vel);
    if (this.flares.length > 40) this.flares.shift();
    this.flares.push({ pos: pos.clone(), vel: vel.clone(), life: 0, max: 4.5, team, isFlare: true, dead: false });
  }
  update(dt) {
    const eff = game.effects;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.age += dt;
      p.prev.copy(p.pos);
      p.vel.y -= GRAVITY * p.grav * dt;
      if (p.kind === 'rocket') {
        p.vel.multiplyScalar(1 - 0.02 * dt);
        if (Math.random() < 0.9) eff.smoke.emit(p.pos.x, p.pos.y, p.pos.z, rand(-0.4, 0.4), rand(-0.2, 0.6), rand(-0.4, 0.4), rand(1.2, 2.2), 0.35, 2.2, 0.75, 0.74, 0.72, 0.5, 0.8, -0.2);
        eff.fire.emit(p.pos.x, p.pos.y, p.pos.z, 0, 0, 0, 0.06, 0.7, 0.2, 1, 0.7, 0.3, 1);
      } else if (p.kind === 'shell' && p.age < 0.5) {
        eff.smoke.emit(p.pos.x, p.pos.y, p.pos.z, 0, 0.3, 0, 0.8, 0.3, 1.2, 0.7, 0.7, 0.7, 0.3, 1, -0.2);
      }
      p.pos.addScaledVector(p.vel, dt);
      p.life -= dt;
      // kolízia – fyzikálny svet + postavy
      const hit = physRay(p.prev, p.pos, MASK_SHOT, p.ownerBody);
      const ch = segCharacterHit(p.prev, p.pos, p.team === 'neutral' ? null : p.team, p.ownerChar);
      let done = false;
      // Použi skutočný úsek dráhy po rozptyle a gravitácii. Kryt zastaví strelu.
      const contact=p.net&&mpIntersection(p.prev,p.pos,Math.min(hit?.dist??Infinity,ch?ch.point.distanceTo(p.prev):Infinity));
      if(contact){
        endRound(p,contact.point,contact.target);
        if(p.kind==='bullet')eff.impact(contact.point,null,'metal');
        else game.explode(contact.point,{radius:p.radius,damage:p.damage,impulse:p.impulse,team:p.team,owner:p.owner,size:p.size});
        done=true;
      } else if (p.mpWeapon && mpTrace(p.prev,p.pos,Math.min(hit?.dist??Infinity,ch?ch.point.distanceTo(p.prev):Infinity),p.mpWeapon,p.mpId)) {
        done = true;
      } else if (ch && (!hit || ch.point.distanceTo(p.prev) < hit.dist)) {
        endRound(p,ch.point);this._hitChar(p, ch); done = true;
      } else if (hit) {
        endRound(p,hit.point);this._hitBody(p, hit); done = true;
      }
      if (!done && p.life <= 0) {
        if(p.kind!=='bullet'||p.net)endRound(p,p.pos);
        if (p.kind !== 'bullet') game.explode(p.pos, { radius: p.radius, damage: p.damage * 0.6, impulse: p.impulse, team: p.team, owner: p.owner, size: p.size });
        done = true;
      }
      if (done) { this.list[i] = this.list[this.list.length - 1]; this.list.pop(); this.pool.push(p); continue; }
      if (p.tracer) eff.tracer(i, p.pos, p.vel, p.kind === 'bullet' ? 9 : 4, p.kind === 'bullet' ? p.thick : 0.25);
    }
    drawRemoteRounds(dt);
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.update(dt);
      if (m.dead) { this.missiles[i] = this.missiles[this.missiles.length - 1]; this.missiles.pop(); }
    }
    for (let i = this.flares.length - 1; i >= 0; i--) {
      const f = this.flares[i];
      f.life += dt;
      f.vel.y -= 6 * dt; f.vel.multiplyScalar(1 - 1.2 * dt);
      f.pos.addScaledVector(f.vel, dt);
      if (f.pos.y < 0.3) { f.pos.y = 0.3; f.vel.set(0, 0, 0); }
      eff.fire.emit(f.pos.x, f.pos.y, f.pos.z, 0, 0, 0, 0.12, 2.6, 1.2, 1, 0.95, 0.8, 1);
      if (Math.random() < 0.7) eff.smoke.emit(f.pos.x, f.pos.y, f.pos.z, rand(-0.3, 0.3), rand(0, 0.5), rand(-0.3, 0.3), 1.8, 0.4, 2.4, 0.85, 0.85, 0.85, 0.4, 0.6, -0.1);
      if (f.life > f.max) { f.dead = true; this.flares.splice(i, 1); }
    }
  }
  _hitChar(p, ch) {
    if (p.kind === 'bullet') {
      ch.char.damage(p.damage * (ch.head ? 2.2 : 1), p.owner, p.vel);
      game.effects.impact(ch.point, null, 'flesh');
      if (p.team === 'player') game.hud.hitMarker();
    } else {
      game.explode(ch.point, { radius: p.radius, damage: p.damage, impulse: p.impulse, team: p.team, owner: p.owner, size: p.size, direct: ch.char });
    }
  }
  _hitBody(p, hit0) {
    // kópia zdieľaného výsledku raycastu (poškodenie môže spustiť ďalšie raycasty)
    const hit = { point: hit0.point.clone(), normal: hit0.normal.clone(), body: hit0.body, dist: hit0.dist };
    const ent = hit.body.userData && hit.body.userData.entity;
    if (p.kind === 'bullet') {
      if (ent && ent.damage) {
        ent.damage(p.damage, p.owner, p.team);
        if (p.team === 'player' && ent.isVehicle && !ent.destroyed) game.hud.hitMarker();
        if (hit.body.mass > 0) { _c1.set(p.vel.x, p.vel.y, p.vel.z); _c1.scale(0.012 * p.damage / Math.max(1, _c1.length()) * 10, _c1); _c2.set(hit.point.x - hit.body.position.x, hit.point.y - hit.body.position.y, hit.point.z - hit.body.position.z); hit.body.applyImpulse(_c1, _c2); }
      }
      const kind = hit.body.userData && hit.body.userData.kind;
      game.effects.impact(hit.point, hit.normal, ent && ent.isVehicle ? 'metal' : kind === 'ground' ? 'dirt' : kind === 'prop' ? 'metal' : 'concrete');
      game.audio.impact(hit.point, ent && ent.isVehicle);
    } else {
      _v1.copy(hit.point).addScaledVector(hit.normal, 0.3);
      game.explode(_v1, { radius: p.radius, damage: p.damage, impulse: p.impulse, team: p.team, owner: p.owner, size: p.size, direct: ent });
    }
  }
  shift(dx, dz) {
    for (const p of this.list) { p.pos.x += dx; p.pos.z += dz; p.prev.x += dx; p.prev.z += dz; }
    for (const m of this.missiles) { m.pos.x += dx; m.pos.z += dz; }
    for (const f of this.flares) { f.pos.x += dx; f.pos.z += dz; }
  }
  clear() {
    for (const p of this.list) this.pool.push(p);
    this.list.length = 0;
    for (const m of this.missiles) m.remove();
    remoteRounds.clear();
    this.missiles.length = 0; this.flares.length = 0;
  }
}

// riadená strela s proporcionálnou navigáciou
class Missile {
  constructor(pos, vel, target, team, owner, ownerBody) {
    this.pos = pos.clone(); this.vel = vel.clone(); this.target = target;
    this.team = team; this.owner = owner; this.ownerBody = ownerBody;
    this.age = 0; this.dead = false; this.motor = 3.2; this.checkedFlares = new Set();
    this.flareTimer = 0;
    if (!Missile.proto) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.6, 6), MAT.white); body.rotation.x = Math.PI / 2;
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.35, 6), MAT.metalDark); nose.rotation.x = -Math.PI / 2; nose.position.z = -1.45;
      const fins = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.02, 0.3), MAT.metalDark); fins.position.z = 1.1;
      const fins2 = fins.clone(); fins2.rotation.z = Math.PI / 2;
      g.add(body, nose, fins, fins2);
      Missile.proto = g;
    }
    this.mesh = Missile.proto.clone();
    this.mesh.position.copy(this.pos);
    game.scene.add(this.mesh);
    this.prev = this.pos.clone();
  }
  targetPos(out) {
    const t = this.target;
    if (!t) return null;
    if (t.isFlare) return out.copy(t.pos);
    if (t.getAimPos) return t.getAimPos(out);
    return null;
  }
  targetVel(out) {
    const t = this.target;
    if (!t) return out.set(0, 0, 0);
    if (t.isFlare) return out.copy(t.vel);
    if(t.veh?.velocity)return out.fromArray(t.veh.velocity);
    if (t.body) return tv(t.body.velocity, out);
    return out.set(0, 0, 0);
  }
  update(dt) {
    this.age += dt;
    this.prev.copy(this.pos);
    const speed = this.vel.length();
    const dir = _v4.copy(this.vel).divideScalar(Math.max(speed, 1));
    // cieľ zničený / mŕtvy
    if (this.target && (this.target.dead || this.target.destroyed || (this.target.peer&&this.target.veh?.ride!==this.targetRide))) this.target = null;
    const tp = this.targetPos(_v1);
    if (tp && this.age > 0.25) {
      const r = _v2.subVectors(tp, this.pos);
      const dist = Math.max(0.01, r.length());
      // hľadač: stráca cieľ mimo 55° kužeľa
      if(dist<9){
        const cover=physRay(this.pos,tp,MASK_SHOT,this.ownerBody);
        if(cover){this.pos.copy(cover.point);this.target=null;}
        // Približovací zapaľovač kontrolujeme ešte pred pohybom strely.
        this.age-=dt;
        this.detonate();return;
      }
      if (r.dot(dir) / dist < Math.cos(55 * DEG)) { this.target = null; }
      else {
        const vr = this.targetVel(_v3).sub(this.vel);
        const omega = _v5.copy(r).cross(vr).divideScalar(dist * dist);
        const vc = -r.dot(vr) / dist;
        const u = r.divideScalar(dist);
        const acc = omega.cross(u).multiplyScalar(4 * Math.max(vc, 50));
        acc.y += GRAVITY;
        // pri veľkej blízkosti dorovnanie na priame mierenie
        const maxA = (speed > 150 ? 32 : 14) * GRAVITY;
        if (acc.length() > maxA) acc.setLength(maxA);
        this.vel.addScaledVector(acc, dt);

        // tepelné rušičky
        this.flareTimer -= dt;
        if (this.flareTimer <= 0 && !this.target.isFlare) {
          this.flareTimer = 0.15;
          for (const f of game.projectiles.flares) {
            if (this.checkedFlares.has(f) || f.team === this.team) continue;
            this.checkedFlares.add(f);
            const fr = _v3.subVectors(f.pos, this.pos); const fd = fr.length();
            if (fd < 1800 && fr.dot(dir) / fd > Math.cos(35 * DEG) && Math.random() < 0.45) { this.target = f; break; }
          }
        }
      }
    }
    // motor
    if (this.age < this.motor) this.vel.addScaledVector(dir, 260 * dt);
    else this.vel.multiplyScalar(1 - 0.12 * dt);
    this.vel.y -= GRAVITY * dt;
    if (this.vel.length() > 820) this.vel.setLength(820);
    this.pos.addScaledVector(this.vel, dt);
    // stopa
    const eff = game.effects;
    if (this.age < this.motor) {
      eff.fire.emit(this.pos.x, this.pos.y, this.pos.z, 0, 0, 0, 0.08, 1.1, 0.4, 1, 0.8, 0.4, 1);
      for (let k = 0; k < 2; k++) {
        const t = k / 2;
        eff.smoke.emit(lerp(this.prev.x, this.pos.x, t), lerp(this.prev.y, this.pos.y, t), lerp(this.prev.z, this.pos.z, t), rand(-0.3, 0.3), rand(-0.1, 0.4), rand(-0.3, 0.3), rand(2.5, 4), 0.5, 3.2, 0.88, 0.88, 0.86, 0.55, 0.5, -0.15);
      }
    }
    // zásah
    const hit = physRay(this.prev, this.pos, MASK_SHOT, this.age < 0.6 ? this.ownerBody : null);
    const contact=this.net&&mpIntersection(this.prev,this.pos,hit?.dist??Infinity);
    if(contact||hit){
      const point=contact?contact.point:hit.point;
      this.age-=dt*this.pos.distanceTo(point)/Math.max(.0001,this.pos.distanceTo(this.prev));
    }
    if(contact){this.pos.copy(contact.point);this.detonate(contact.target);return;}
    if (hit) { this.pos.copy(hit.point); this.target=null; this.detonate(hit.body.userData && hit.body.userData.entity); return; }
    if (this.age > 14) { this.detonate(); return; }
    guideRound(this);
    this.mesh.position.copy(this.pos);
    this.mesh.quaternion.setFromUnitVectors(_v1.set(0, 0, -1), _v2.copy(this.vel).normalize());
  }
  detonate(direct) {
    if (this.dead) return;
    endRound(this,this.pos,direct||this.target);
    game.explode(this.pos, { radius: 12, damage: 420, impulse: 25000, team: this.team, owner: this.owner, size: 1.3, direct: direct || (this.target && !this.target.isFlare && this.pos.distanceTo(this.targetPos(_v3) || this.pos) < 12 ? this.target : null) });
    this.remove();
  }
  remove() { this.dead = true; game.scene.remove(this.mesh); }
}
