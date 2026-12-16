// =====================================================================
//  3D DETAILY FASÁD (okolo hráča): parapety a nadpražia okien (presne podľa okien v shaderi), rímsy, sokel – vrhajú tiene
// =====================================================================
class FacadeDetail {
  constructor(city, group) {
    this.city = city; this.cap = 60000; this.R = 100; this.last = new THREE.Vector2(1e9, 1e9);
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    mat.onBeforeCompile = sh => {
      sh.uniforms.uAge=streetUniforms.uAge;
      sh.vertexShader = 'varying vec3 vTrim;\n'+sh.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
        vTrim=(instanceMatrix*vec4(position,1.)).xyz;`);
      sh.fragmentShader = 'varying vec3 vTrim; uniform sampler2D uAge;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        vec2 face=vec2(dot(vTrim.xz,vec2(.81,.69)),vTrim.y);
        vec3 wear=texture2D(uAge,face/3.16).rgb;
        float wetBase=1.-smoothstep(.0,.91,vTrim.y+wear.r*.47);
        diffuseColor.rgb*=(.58+.58*wear.r)*(1.-wetBase*.69-.3*wear.b);
        totalEmissiveRadiance+=diffuseColor.rgb*.02;`);
    };
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, this.cap);
    this.mesh.count = 0; this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    group.add(this.mesh);
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(); this.c = new THREE.Color();
  }
  box(x, y, z, sx, sy, sz, ang, col) {
    if (this.n >= this.cap) return;
    this.m4.compose(this.p.set(x, y, z), this.q.setFromAxisAngle(UP, ang), this.s.set(sx, sy, sz));
    this.mesh.setMatrixAt(this.n, this.m4); this.mesh.setColorAt(this.n, this.c.setHex(col)); this.n++;
  }
  building(i) {
    const C = this.city, cls = C.cls[i];
    if (cls === 3 || cls === 4 || C.state[i] !== 0) return;
    const h = C.bh[i], kind = B_KIND[cls] ?? 0, rings = C.rings(i); if (!rings.length) return;
    const doors = C.doorOf.get(i);
    const trim = cls === 0 ? 0xf0ece2 : 0xe2ded6, dark = 0x8d8a84;
    rings.forEach((R, ri) => {
      const m = R.length / 2;
      let a2 = 0; for (let k = 0; k < m; k++) { const k2 = (k + 1) % m; a2 += R[k * 2] * R[k2 * 2 + 1] - R[k2 * 2] * R[k * 2 + 1]; }
      const sgn = (ri === 0 ? 1 : -1) * (a2 > 0 ? 1 : -1);
      for (let k = 0; k < m; k++) {
        const k2 = (k + 1) % m, x1 = R[k * 2], z1 = R[k * 2 + 1], x2 = R[k2 * 2], z2 = R[k2 * 2 + 1];
        const L = Math.hypot(x2 - x1, z2 - z1); if (L < 1.8) continue;
        const ux = (x2 - x1) / L, uz = (z2 - z1) / L, nx = uz * sgn, nz = -ux * sgn, ang = Math.atan2(-uz, ux);
        const at = (u, off) => [x1 + ux * u + nx * off, z1 + uz * u + nz * off];
        // rímsa pod strechou a sokel
        if (h > 4.5 && (cls === 0 || cls === 1 || cls === 6 || cls === 2 || cls === 5)) { const [cx, cz] = at(L / 2, 0.13); this.box(cx, h - 0.16, cz, L + 0.26, 0.24, 0.26, ang, trim); }
        if (cls === 0 || cls === 1 || cls === 6) { const [cx, cz] = at(L / 2, 0.025); this.box(cx, 0.28, cz, L, 0.56, 0.05, ang, dark); }
        if (kind > 1.5) continue;
        // Prízemné markízy, zvody a technické jednotky v rovnakom instancovanom modeli.
        const detail=(u,off,y,w,h,d,color)=>{
          const [x,z]=at(u,off);this.box(x,y,z,w,h,d,ang,color);
        };
        if(ri===0 && L>5 && h>3.5){
          detail(.24,.09,h/2,.085,h,.105,0x69717a);
          if(kind===1){
            const cloth=[0x224c52,0x802d35,0x224373,0x875531][(i+k)%4];
            for(let u=2.3;u<=L-2;u+=4.5){
              detail(u,.5,3.16,4.12,.115,1,cloth);
              detail(u,.98,3.015,4.12,.22,.07,cloth);
              detail(u,1.02,3.095,4.12,.035,.02,0xffe6bc);
            }
          }
        }
        // okná – rovnaké rozloženie ako v shaderi budov
        const door = ri === 0 && doors ? doors.get(k) : null;
        const nearDoor = (u) => { if (!door) return false; const dd = door.sp > 0 ? ((u - door.u0 + door.sp * 0.5) % door.sp + door.sp) % door.sp - door.sp * 0.5 : u - door.u0; return Math.abs(dd) < 1.7; };
        const cell = 3.0, n = Math.max(1, Math.floor(L / cell)), cw = L / n, hw = Math.min(0.6, cw * 0.3);
        for (let fl = 0; (fl + 1) * 3 <= h + 0.35; fl++) {
          if (kind === 1 && fl === 0) continue; // výklady v prízemí obchodu bez parapetu
          if (kind === 0 && fl === 0 && h < 1) continue;
          for (let ci = 0; ci < n; ci++) {
            const u = (ci + 0.5) * cw; if (fl === 0 && nearDoor(u)) continue;
            if(ri===0 && fl>0 && kind===0 && h>=7 && n>=3){
              const y=fl*3+.16;
              if((ci+i+k)%4===0){
                detail(u,.485,y,2.4,.15,1,trim);
                detail(u,.93,y+.55,2.34,.83,.07,0x445667);
                detail(u,.945,y+1.01,2.39,.068,.095,0x232e36);
                for(const sign of [-1,1])detail(u+sign*1.155,.47,y+.54,.062,.92,.975,0x47535d);
              }else if((ci*7+i+fl)%9===0){
                detail(u+.72,.19,y+.39,.74,.45,.37,0xcac7b7);
                detail(u+.81,.39,y+.4,.39,.33,.04,0x55595c);
                for(let l=0;l<3;l++)detail(u+.81,.419,y+.32+l*.082,.394,.021,.022,trim);
              }
            }
            const [sx, sz] = at(u, 0.07); this.box(sx, fl * 3 + 0.86, sz, hw * 2 + 0.22, 0.07, 0.16, ang, trim);
            const [lx, lz] = at(u, 0.03); this.box(lx, fl * 3 + 2.45, lz, hw * 2 + 0.16, 0.12, 0.07, ang, trim);
          }
        }
      }
    });
  }
  update() {
    if (this.enabled === false) { this.mesh.count = 0; return; }
    const cp = game.camera.position; if (cp.y > 80) { this.mesh.visible = false; return; }
    this.mesh.visible = true;
    const ax = game.world.absX(cp.x), az = game.world.absZ(cp.z);
    if (Math.hypot(ax - this.last.x, az - this.last.y) < 25 && !this.dirty) return;
    this.last.set(ax, az); this.dirty = false; this.n = 0;
    const list = []; this.city.near(ax, az, this.R, (i) => { const d = this.city.dist2D(i, ax, az); if (d < this.R) list.push([d, i]); });
    list.sort((a, b) => a[0] - b[0]);
    for (const [, i] of list) { if (this.n >= this.cap - 400) break; this.building(i); }
    this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
