// =====================================================================
//  HRANICA HRATEĽNEJ MAPY – červená stena viditeľná zblízka; pešo ani autom sa nedá prejsť, lietadlá áno
// =====================================================================
class PlayBorder {
  constructor(group) {
    const P = PLAY_BORDER, n = P.length;
    this.n = n; this.x = new Float64Array(n); this.z = new Float64Array(n);
    for (let i = 0; i < n; i++) { this.x[i] = P[i][0]; this.z[i] = P[i][1]; }
    let a2 = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; a2 += this.x[i] * this.z[j] - this.x[j] * this.z[i]; }
    this.sg = a2 > 0 ? 1 : -1; // orientácia -> vonkajšia normála
    const pos = [], uv = [], idx = []; let u = 0; const H = 7;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, L = Math.hypot(this.x[j] - this.x[i], this.z[j] - this.z[i]), b = pos.length / 3;
      const yb = (x, z) => (typeof TERR !== 'undefined' ? Math.min(-1, TERR.h(x, z) - 0.6) : -1);
      pos.push(this.x[i], yb(this.x[i], this.z[i]), this.z[i], this.x[j], yb(this.x[j], this.z[j]), this.z[j], this.x[j], H, this.z[j], this.x[i], H, this.z[i]);
      uv.push(u, 0, u + L, 0, u + L, 1, u, 1); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); u += L;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere();
    this.U = { uP: { value: new THREE.Vector3(1e9, 0, 1e9) }, uT: CITY_UNI.uTime };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.U, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      vertexShader: 'varying vec3 vW; varying vec2 vUv; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform vec3 uP; uniform float uT; varying vec3 vW; varying vec2 vUv;
        void main() {
          float d = distance(vW.xz, uP.xz);
          float a = smoothstep(75.0, 12.0, d);
          if (a < 0.01) discard;
          float v = clamp(vUv.y, 0.0, 1.0);
          float body = mix(0.55, 0.0, v);                                   // hore sa stráca
          float stripe = smoothstep(0.12, 0.0, abs(fract((vUv.x + vUv.y * 7.0) * 0.25 - uT * 0.15) - 0.5) - 0.38);
          float edge = smoothstep(0.05, 0.0, abs(v - 0.02));
          float al = a * (body + stripe * 0.22 * (1.0 - v) + edge * 0.6);
          gl_FragColor = vec4(1.0, 0.13, 0.08, al);
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
    group.add(this.mesh);
    this.msgT = 0;
  }
  inside(ax, az) {
    let ins = false;
    for (let i = 0, j = this.n - 1; i < this.n; j = i++) {
      const xi = this.x[i], zi = this.z[i], xj = this.x[j], zj = this.z[j];
      if (((zi > az) !== (zj > az)) && ax < (xj - xi) * (az - zi) / (zj - zi) + xi) ins = !ins;
    }
    return ins;
  }
  // najbližší bod hranice a vonkajšia normála
  nearest(ax, az) {
    let bd = 1e18, bx = 0, bz = 0, nx = 0, nz = 0;
    for (let i = 0; i < this.n; i++) {
      const j = (i + 1) % this.n, x1 = this.x[i], z1 = this.z[i], dx = this.x[j] - x1, dz = this.z[j] - z1, l2 = dx * dx + dz * dz || 1;
      const t = clamp(((ax - x1) * dx + (az - z1) * dz) / l2, 0, 1), px = x1 + dx * t, pz = z1 + dz * t, d = (px - ax) ** 2 + (pz - az) ** 2;
      if (d < bd) { bd = d; bx = px; bz = pz; const L = Math.sqrt(l2); nx = this.sg * dz / L; nz = -this.sg * dx / L; }
    }
    return { x: bx, z: bz, nx, nz, d: Math.sqrt(bd) };
  }
  update(dt) {
    const g = game, p = g.player; this.msgT -= dt;
    this.U.uP.value.copy(g.camera.position);
    if (!p || p.dead) return;
    let body;
    if (p.inVehicle) { const v = p.inVehicle; if (v.type === 'jet' || v.type === 'heli' || v.type === 'attack') return; body = v.body; }
    else { body = p.body; if (body.position.y > 4) return; } // padák / pád z výšky – až po dopade
    const ax = g.world.absX(body.position.x), az = g.world.absZ(body.position.z);
    if (this.inside(ax, az)) return;
    const q = this.nearest(ax, az);
    body.position.x = g.world.localX(q.x - q.nx * 0.8); body.position.z = g.world.localZ(q.z - q.nz * 0.8);
    const vn = body.velocity.x * q.nx + body.velocity.z * q.nz;
    if (vn > 0) { body.velocity.x -= q.nx * vn * 1.4; body.velocity.z -= q.nz * vn * 1.4; }
    if (this.msgT <= 0) { g.hud.message('Hranica mesta – ďalej sa dá len letecky', 2); this.msgT = 3; }
  }
}
