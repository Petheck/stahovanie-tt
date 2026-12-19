// =====================================================================
//  HRANICA HRATEĽNEJ MAPY – červená stena viditeľná zblízka; platí pre všetky spôsoby pohybu
// =====================================================================
class PlayBorder {
  constructor(group) {
    const P = PLAY_BORDER, n = P.length;
    this.n = n; this.x = new Float64Array(n); this.z = new Float64Array(n);
    for (let i = 0; i < n; i++) { this.x[i] = P[i][0]; this.z[i] = P[i][1]; }
    let a2 = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; a2 += this.x[i] * this.z[j] - this.x[j] * this.z[i]; }
    this.sg = a2 > 0 ? 1 : -1; // orientácia -> vonkajšia normála
    const pos = [], uv = [], idx = []; let u = 0; const H = 9;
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
          float a = 1.0-smoothstep(3., 25., d);
          if (a < 0.01) discard;
          float v = clamp(vUv.y, 0.0, 1.0);
          float body = 0.24*(1.-smoothstep(.15,.7,v));                                   // hore sa stráca
          float stripe = 1.-smoothstep(.025,.055,abs(fract((vUv.x + vUv.y * 7.)*.28-uT*.035)-.5));
          float edge = 1.-smoothstep(.004,.016,abs(v-.13));
          float al = a * (body + stripe * 0.14 * (1.0 - v) + edge * 0.6);
          gl_FragColor = vec4(1.0, 0.13, 0.08, al);
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
    group.add(this.mesh);
    this.msgT = 0;
    this.edge = {};
  }
  inside(ax, az) { return inDistrict(ax,az); }
  // najbližší bod hranice a vonkajšia normála
  nearest(ax, az) {
    let bd = 1e18, bx = 0, bz = 0, nx = 0, nz = 0;
    for (let i = 0; i < this.n; i++) {
      const j = (i + 1) % this.n, x1 = this.x[i], z1 = this.z[i], dx = this.x[j] - x1, dz = this.z[j] - z1, l2 = dx * dx + dz * dz || 1;
      const t = clamp(((ax - x1) * dx + (az - z1) * dz) / l2, 0, 1), px = x1 + dx * t, pz = z1 + dz * t, d = (px - ax) ** 2 + (pz - az) ** 2;
      if (d < bd) { bd = d; bx = px; bz = pz; const L = Math.sqrt(l2); nx = this.sg * dz / L; nz = -this.sg * dx / L; }
    }
    const q=this.edge;
    q.x=bx;q.z=bz;q.nx=nx;q.nz=nz;q.d=Math.sqrt(bd);
    return q;
  }
  update(dt) {
    const g = game, p = g.player; this.msgT -= dt;
    if(!p || p.dead)return;
    const body=(p.inVehicle || p).body, pos=body.position;
    const ax=g.world.absX(pos.x), az=g.world.absZ(pos.z);
    const q=this.nearest(ax,az);
    this.mesh.visible=q.d<26;
    if(this.mesh.visible){
      this.U.uP.value.copy(pos);
      this.mesh.position.y=Math.max(0,pos.y-2);
    }
    const inside=this.inside(ax,az);
    // Lietadlá a vrtuľníky smú preletieť za hranicu. Po 15 s ich hra vráti
    // kolmo od úseku steny, cez ktorý vyleteli, späť do mapy.
    const v=p.inVehicle;
    if(v && !v.destroyed && PlayBorder.AIR.has(v.type)){
      this.airOut(v,inside,ax,az,q,dt);
      return;
    }
    this.out=null;
    if(inside && q.d>5)return;
    // Nechaj rezervu pre karosériu, aby predok auta neprešiel za stenu.
    const clearance=p.inVehicle ? Math.min(4,(p.inVehicle.spec?.length || 5)*.51) : .38;
    if(!inside || q.d<clearance){
      // Pri rohu môže kolmica na jednu hranu končiť za druhou hranou.
      let x=q.x-q.nx*clearance,z=q.z-q.nz*clearance;
      if(!this.inside(x,z)){
        for(let i=0;i<16;i++){
          x=q.x+clearance*Math.cos(i*Math.PI/8);z=q.z+clearance*Math.sin(i*Math.PI/8);
          if(this.inside(x,z))break;
        }
      }
      pos.x=g.world.localX(x);pos.z=g.world.localZ(z);
      body.aabbNeedsUpdate=true;
      const vn=body.velocity.x*q.nx+body.velocity.z*q.nz;
      if(vn>0){body.velocity.x-=q.nx*vn;body.velocity.z-=q.nz*vn;}
    }
    if(this.msgT<=0){
      g.hud.message('Hranica mapy · Táto časť mesta je zatiaľ uzavretá',2);
      this.msgT=5;
    }
  }
  airOut(v,inside,ax,az,q,dt){
    const g=game;
    if(inside){
      if(this.out){this.out=null;g.hud.message('Späť v hernej mape',1.5);}
      this.lastEdge={x:q.x,z:q.z,nx:q.nx,nz:q.nz};
      return;
    }
    // úsek steny, cez ktorý lietadlo vyletelo (posledný najbližší bod zvnútra)
    if(!this.out){
      const e=this.lastEdge && Math.hypot(this.lastEdge.x-ax,this.lastEdge.z-az)<q.d+250 ? this.lastEdge : {x:q.x,z:q.z,nx:q.nx,nz:q.nz};
      this.out={t:PlayBorder.AIR_TIME,edge:{...e},shown:-1};
    }
    const o=this.out;
    o.t-=dt;
    const left=Math.max(0,Math.ceil(o.t));
    if(left!==o.shown && o.t>0){
      o.shown=left;
      g.hud.message(`Mimo hernej mapy · Návrat do hernej mapy o <b>${left}</b> ${left===1?'sekundu':left<5?'sekundy':'sekúnd'}`,1.2);
    }
    if(o.t>0)return;
    this.returnAircraft(v,o.edge,ax,az);
    this.out=null;
  }
  // Presun kolmo od steny dovnútra mapy, otočenie nosom do mapy so zachovaním rýchlosti, výšky nad zemou, klesania aj náklonu.
  returnAircraft(v,e,ax,az){
    const g=game,b=v.body,margin=PlayBorder.AIR_MARGIN;
    let x=e.x-e.nx*margin,z=e.z-e.nz*margin;
    if(!this.inside(x,z)){
      for(let k=1;k<=24 && !this.inside(x,z);k++){const a=k*Math.PI/12;x=e.x+margin*Math.cos(a);z=e.z+margin*Math.sin(a);}
      if(!this.inside(x,z)){x=DISTRICT_SPAWN[0];z=DISTRICT_SPAWN[1];}
    }
    const above=b.position.y-TERR.hObj(ax,az);
    const y=TERR.hObj(x,z)+(above<3?Math.max(above,.5):Math.max(above,40));
    // otočenie okolo zvislej osi: vodorovný smer nosa -> do mapy (-normála)
    const f=_v1.set(0,0,-1).applyQuaternion(_q1.set(b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w));
    const turn=Math.atan2(-e.nx,-e.nz)-Math.atan2(f.x,f.z);
    _q2.setFromAxisAngle(UP,turn).multiply(_q1).normalize();
    b.quaternion.set(_q2.x,_q2.y,_q2.z,_q2.w);
    const vel=_v1.set(b.velocity.x,b.velocity.y,b.velocity.z).applyAxisAngle(UP,turn);
    b.velocity.set(vel.x,vel.y,vel.z);
    b.position.set(g.world.localX(x),y,g.world.localZ(z));
    b.aabbNeedsUpdate=true;
    v.syncPrev();
    g.hud.message('Vrátenie do hernej mapy',2);
  }
}
PlayBorder.AIR=new Set(['jet','heli','attack']);
PlayBorder.AIR_TIME=15;
PlayBorder.AIR_MARGIN=80;
