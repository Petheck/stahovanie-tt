// =====================================================================
//  MOSTY: nosná doska s nábehmi pri pilieroch, masívne piliere až do koryta,
//  betónové zábradlie (rímsa), lampy; fyzika mostovky a zábradlia
//  (rieka je pod úrovňou mesta – most stojí v úrovni ulíc)
// =====================================================================
class Bridges {
  constructor(city, group) {
    this.group = group; this.bodies = []; this.spans = []; this.canopy = [];
    const pos = [], nrm = [], col = [], uv = [];
    const lampP = [];
    const quad = (a, b, c, d, n, sh = 1) => { // a,b,c,d = [x,y,z]; n = [nx,ny,nz]
      for (const q of [a, b, c, a, c, d]) { pos.push(q[0], q[1], q[2]); nrm.push(n[0], n[1], n[2]); col.push(sh, sh, sh); uv.push((q[0] + q[2]) / 6, q[1] / 6); }
    };
    const boxAt = (cx, cy, cz, sx, sy, sz, ang, sh = 1) => { // os x = naprieč, z = pozdĺž
      const c = Math.cos(ang), s = Math.sin(ang);
      const P = (lx, ly, lz) => [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c];
      const hx = sx / 2, hy = sy / 2, hz = sz / 2;
      const v = [P(-hx, -hy, -hz), P(hx, -hy, -hz), P(hx, hy, -hz), P(-hx, hy, -hz), P(-hx, -hy, hz), P(hx, -hy, hz), P(hx, hy, hz), P(-hx, hy, hz)];
      const N = (lx, ly, lz) => [lx * c + lz * s, ly, -lx * s + lz * c];
      quad(v[0], v[3], v[2], v[1], N(0, 0, -1), sh); quad(v[4], v[5], v[6], v[7], N(0, 0, 1), sh);
      quad(v[0], v[4], v[7], v[3], N(-1, 0, 0), sh); quad(v[1], v[2], v[6], v[5], N(1, 0, 0), sh);
      quad(v[3], v[7], v[6], v[2], N(0, 1, 0), sh); quad(v[0], v[1], v[5], v[4], N(0, -1, 0), sh * 0.7);
    };
    const cyl = (cx, y0, y1, cz, r, sh = 1, seg = 12) => {
      for (let k = 0; k < seg; k++) {
        const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1), cm = Math.cos((a0 + a1) / 2), sm = Math.sin((a0 + a1) / 2);
        quad([cx + c0 * r, y0, cz + s0 * r], [cx + c0 * r, y1, cz + s0 * r], [cx + c1 * r, y1, cz + s1 * r], [cx + c1 * r, y0, cz + s1 * r], [cm, 0, sm], sh);
      }
    };
    for (const L of city.lines) {
      if (!(L.flags & 2)) continue;
      const c = ROAD_CLS[L.cls]; if (!c || c.m === 'water' || c.m === 'zebra') continue;
      const big = L.cls <= 7, foot = !big, isKraj = /Krajinsk/.test(L.name);
      const p = L.pts, n = p.length / 2; if (n < 2) continue;
      // prevzorkovanie po 2 m
      const S = [];
      for (let k = 0; k < n - 1; k++) {
        const x1 = p[k * 2], z1 = p[k * 2 + 1], x2 = p[k * 2 + 2], z2 = p[k * 2 + 3], l = Math.hypot(x2 - x1, z2 - z1), m = Math.max(1, Math.ceil(l / 2));
        for (let j = 0; j < m; j++) { const f = j / m; S.push([x1 + (x2 - x1) * f, z1 + (z2 - z1) * f, (x2 - x1) / (l || 1), (z2 - z1) / (l || 1)]); }
      }
      S.push([p[n * 2 - 2], p[n * 2 - 1], S[S.length - 1][2], S[S.length - 1][3]]);
      const hw = c.w / 2 + (big ? 0.5 : 0.25);
      if (/Kolonádový most/i.test(L.name) && L.cls === 8) this.colonnade(L, hw);
      // úseky nad zníženým terénom (+ ukotvenie 4 m do brehu)
      const low = S.map((q) => TERR.h(q[0], q[1]) < -0.4);
      for (let k = 0; k < S.length; k++) if (low[k]) { for (let j = Math.max(0, k - 2); j <= Math.min(S.length - 1, k + 2); j++) low[j] = low[j] || 2; }
      let k0 = 0;
      while (k0 < S.length) {
        if (!low[k0]) { k0++; continue; }
        let k1 = k0; while (k1 + 1 < S.length && low[k1 + 1]) k1++;
        if (k1 - k0 >= 2) this.span(S.slice(k0, k1 + 1), hw, big, isKraj, quad, boxAt, cyl, lampP, c);
        k0 = k1 + 1;
      }
    }
    if (pos.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.computeBoundingSphere(); freeAfterUpload(geo);
      const mat = new THREE.MeshLambertMaterial({ color: 0xb4afa4, map: CITY_TEX.plaster, vertexColors: true });
      const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; m.userData.noDrape = true; group.add(m); this.mesh = m;
    }
    // lampy na moste
    if (lampP.length) {
      const pole = new THREE.CylinderGeometry(0.07, 0.11, 7.5, 8).translate(0, 3.75, 0);
      const arm = new THREE.BoxGeometry(0.08, 0.08, 1.4).translate(0, 7.4, -0.6);
      const head = new THREE.CylinderGeometry(0.28, 0.2, 0.22, 10).translate(0, 7.3, -1.25);
      const pm = new THREE.InstancedMesh(mergeGeometries([pole, arm]), new THREE.MeshLambertMaterial({ color: 0x3c4046 }), lampP.length / 4);
      const hm = new THREE.InstancedMesh(head, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.7, 1.1), toneMapped: false }), lampP.length / 4);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(1, 1, 1), pv = new THREE.Vector3();
      for (let i = 0; i < lampP.length; i += 4) { m4.compose(pv.set(lampP[i], lampP[i + 1], lampP[i + 2]), q.setFromAxisAngle(UP, lampP[i + 3]), sv); pm.setMatrixAt(i / 4, m4); hm.setMatrixAt(i / 4, m4); }
      for (const im of [pm, hm]) { im.computeBoundingSphere(); im.userData.noDrape = true; group.add(im); }
      pm.castShadow = true;
      this.lamps = lampP;
    }
  }
  span(S, hw, big, isKraj, quad, boxAt, cyl, lampP, c) {
    const n = S.length, T0 = big ? (isKraj ? 1.5 : 1.1) : 0.45, yTop = -0.01;
    // smerové normály (vľavo)
    const N = S.map((q, k) => { const a = S[Math.max(0, k - 1)], b = S[Math.min(n - 1, k + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; });
    // dĺžky a piliere
    const sAcc = [0]; for (let k = 1; k < n; k++) sAcc.push(sAcc[k - 1] + Math.hypot(S[k][0] - S[k - 1][0], S[k][1] - S[k - 1][1]));
    const len = sAcc[n - 1], spanL = big ? (isKraj ? 34 : 28) : 22, np = Math.max(0, Math.round(len / spanL) - 1);
    const piers = []; for (let i = 1; i <= np; i++) piers.push(len * i / (np + 1));
    const thick = (s) => { let d = Infinity; for (const ps of piers) d = Math.min(d, Math.abs(s - ps)); d = Math.min(d, s, len - s); return T0 + (big ? 0.9 : 0.2) * Math.max(0, 1 - d / 9) ** 2; };
    // doska: spodok, bočné čelá, rímsa
    for (let k = 0; k < n - 1; k++) {
      const A = S[k], B = S[k + 1], na = N[k], nb = N[k + 1], ta = thick(sAcc[k]), tb = thick(sAcc[k + 1]);
      for (const sg of [1, -1]) {
        const ax = A[0] + na[0] * hw * sg, az = A[1] + na[1] * hw * sg, bx = B[0] + nb[0] * hw * sg, bz = B[1] + nb[1] * hw * sg;
        const nn = [na[0] * sg, 0, na[1] * sg];
        const fa = [ax, yTop, az], fb = [bx, yTop, bz], ga = [ax, yTop - ta, az], gb = [bx, yTop - tb, bz];
        if (sg > 0) quad(ga, gb, fb, fa, nn, 0.95); else quad(ga, fa, fb, gb, nn, 0.95);
        // rímsa (vysunutý okraj) a parapet
        if (big) {
          const ox = na[0] * sg * 0.25, oz = na[1] * sg * 0.25, ox2 = nb[0] * sg * 0.25, oz2 = nb[1] * sg * 0.25;
          const ph = isKraj ? 1.05 : 0.95;
          const p0 = [ax, yTop, az], p1 = [bx, yTop, bz], q0 = [ax + ox, yTop, az + oz], q1 = [bx + ox2, yTop, bz + oz2];
          const r0 = [ax, yTop + ph, az], r1 = [bx, yTop + ph, bz], s0 = [ax + ox, yTop + ph, az + oz], s1 = [bx + ox2, yTop + ph, bz + oz2];
          if (sg > 0) { quad(q0, q1, s1, s0, nn, 1.05); quad(r0, r1, p1, p0, [-nn[0], 0, -nn[2]], 0.9); } else { quad(q0, s0, s1, q1, nn, 1.05); quad(r0, p0, p1, r1, [-nn[0], 0, -nn[2]], 0.9); }
          quad(r0, s0, s1, r1, [0, 1, 0], 1.1);
          // spodná rímsa
          const c0 = [ax + ox * 1.6, yTop - 0.35, az + oz * 1.6], c1 = [bx + ox2 * 1.6, yTop - 0.35, bz + oz2 * 1.6], d0 = [ax + ox * 1.6, yTop + 0.05, az + oz * 1.6], d1 = [bx + ox2 * 1.6, yTop + 0.05, bz + oz2 * 1.6];
          if (sg > 0) quad(c0, c1, d1, d0, nn, 1.1); else quad(c0, d0, d1, c1, nn, 1.1);
        }
      }
      const l0 = [A[0] + na[0] * hw, yTop - ta, A[1] + na[1] * hw], r0 = [A[0] - na[0] * hw, yTop - ta, A[1] - na[1] * hw], l1 = [B[0] + nb[0] * hw, yTop - tb, B[1] + nb[1] * hw], r1 = [B[0] - nb[0] * hw, yTop - tb, B[1] - nb[1] * hw];
      quad(l0, r0, r1, l1, [0, -1, 0], 0.6);
    }
    // piliere
    const at = (s) => { let k = 0; while (k < n - 2 && sAcc[k + 1] < s) k++; const f = (s - sAcc[k]) / Math.max(0.01, sAcc[k + 1] - sAcc[k]); return [S[k][0] + (S[k + 1][0] - S[k][0]) * f, S[k][1] + (S[k + 1][1] - S[k][1]) * f, N[k]]; };
    for (const ps of piers) {
      const [x, z, nn] = at(ps), gy = TERR.h(x, z); if (gy > -1) continue;
      const ang = Math.atan2(-nn[1], nn[0]), top = yTop - thick(ps), bot = gy - 2.0;
      if (big) {
        const wd = hw * 2 * 0.82, th = isKraj ? 2.2 : 1.6;
        boxAt(x, (top + bot) / 2, z, wd, top - bot, th, ang, 0.92);
        // zaoblené čelá (proti prúdu)
        for (const sg of [1, -1]) cyl(x + nn[0] * wd / 2 * sg, bot, top, z + nn[1] * wd / 2 * sg, th / 2, 0.92);
        // hlavica piliera
        boxAt(x, top - 0.25, z, wd + 0.8, 0.5, th + 0.6, ang, 1.0);
      } else {
        for (const sg of [1, -1]) cyl(x + nn[0] * hw * 0.55 * sg, bot, top, z + nn[1] * hw * 0.55 * sg, 0.3, 0.92, 10);
        boxAt(x, top - 0.2, z, hw * 2, 0.4, 0.8, ang, 1.0);
      }
    }
    // lampy (veľké mosty, každých ~26 m striedavo)
    if (big) for (let s = 8, i = 0; s < len - 4; s += 26, i++) {
      const [x, z, nn] = at(s), sg = i % 2 ? 1 : -1;
      lampP.push(x + nn[0] * (hw - 0.2) * sg, yTop + (isKraj ? 1.05 : 0.95), z + nn[1] * (hw - 0.2) * sg, Math.atan2(nn[0] * sg, nn[1] * sg));
    }
    // fyzika: mostovka (horná plocha v úrovni cesty) a zábradlie
    for (let k = 0; k < n - 1; k += 6) {
      const k2 = Math.min(n - 1, k + 6), A = S[k], B = S[k2], cx = (A[0] + B[0]) / 2, cz = (A[1] + B[1]) / 2, dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz); if (l < 0.5) continue;
      const ang = Math.atan2(dx, dz), nx = -dz / l, nz = dx / l;
      this.spans.push({ cx, cz, l, ang, hw, nx, nz, rail: big ? 1.0 : 1.0 });
    }
  }
  // Vlastná interpretácia kolonády. Poloha, šírka a smer sú z existujúcej línie.
  colonnade(line,hw) {
    const p=line.pts, root=new THREE.Group();
    const stone=new THREE.MeshStandardMaterial({color:0xe9dcc1,roughness:.72,emissive:0x261d15});
    const edge=new THREE.MeshStandardMaterial({color:0x365456,metalness:.48,roughness:.4});
    const glow=new THREE.MeshBasicMaterial({color:new THREE.Color(2.2,1.42,.65),toneMapped:false});
    const panes=new THREE.MeshStandardMaterial({color:0x81b3c5,transparent:true,opacity:.22,
      depthWrite:false,envMap:cityReflection(),roughness:.14,metalness:.55,side:THREE.DoubleSide});
    for(let i=2;i<p.length;i+=2){
      const dx=p[i]-p[i-2],dz=p[i+1]-p[i-1],len=Math.hypot(dx,dz);
      if(len<5) continue;
      const ang=Math.atan2(dx,dz), count=Math.ceil(len/5.6), bay=len/count;
      const box=(mat,x,y,z,w,h,d)=>mkMesh(new THREE.BoxGeometry(w,h,d),mat,root,
        p[i-2]+(x*dz+z*dx)/len,y,p[i-1]+(z*dz-x*dx)/len,0,ang);
      box(stone,0,3.98,len/2,hw*2+.6,.32,len);
      box(edge,0,4.19,len/2,hw*2+.71,.105,len+.08);
      for(const s of [-1,1]){
        box(stone,s*(hw-.22),3.58,len/2,.38,.54,len);
        box(edge,s*(hw-.22),1.06,len/2,.16,.095,len);
        box(glow,s*(hw-.445),3.45,len/2,.034,.05,len);
      }
      for(let j=0;j<=count;j++) {
        const z=j*bay;
        for(const s of [-1,1]){
          const x=s*(hw-.22);
          box(stone,x,1.71,z,.325,3.42,.38);
          box(edge,x,.51,z,.395,1.02,.46);
          box(stone,x,3.28,z,.51,.28,.84);
          if(j<count && s===1){
            box(panes,x,2.2,z+bay/2,.022,2.2,bay-.38);
            for(let k=1;k<4;k++)box(edge,x,2.2,z+bay*k/4,.05,2.25,.04);
          }
        }
        box(stone,0,3.69,z,hw*2-.5,.29,.26);
        if(j<count)box(glow,0,3.79,z+bay/2,.48,.07,1.32);
      }
      this.canopy.push({x:p[i-2],z:p[i-1],ang,len,hw,count});
    }
    mergeChildrenByMaterial(root);
    for(const m of root.children) m.userData.noDrape=true;
    this.group.add(root);
  }
  canopyBodies(){
    for(const {x,z,ang,len,hw,count} of this.canopy){
      const b=new CANNON.Body({mass:0,material:game.pmat.ground,collisionFilterGroup:CG.STATIC,collisionFilterMask:MASK_ALL});
      const box=(x,y,z,w,h,d)=>b.addShape(new CANNON.Box(new CANNON.Vec3(w/2,h/2,d/2)),new CANNON.Vec3(x,y,z));
      box(0,3.91,len/2,hw*2+.6,.59,len);
      box(hw-.22,1.7,len/2,.24,3.4,len);
      for(let i=0;i<=count;i++)box(.22-hw,1.7,len*i/count,.34,3.4,.4);
      b.position.set(game.world.localX(x),0,game.world.localZ(z));
      b.quaternion.setFromAxisAngle(new CANNON.Vec3(0,1,0),ang);
      b.userData={kind:'ground',bridge:true};
      game.physics.addBody(b);this.bodies.push(b);
    }
  }
  initPhysics() {
    this.canopyBodies();
    // jedno teleso na úsek (~12 m): mostovka + dve steny zábradlia
    for (const sp of this.spans) {
      const b = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: game.pmat.ground, collisionFilterGroup: CG.STATIC, collisionFilterMask: MASK_ALL });
      b.addShape(new CANNON.Box(new CANNON.Vec3(sp.hw + 0.3, 0.6, sp.l / 2 + 0.15)), new CANNON.Vec3(0, -0.6, 0));
      for (const sg of [1, -1]) b.addShape(new CANNON.Box(new CANNON.Vec3(0.12, 0.5, sp.l / 2 + 0.15)), new CANNON.Vec3((sp.hw + 0.12) * sg, 0.5, 0));
      b.position.set(game.world.localX(sp.cx), 0, game.world.localZ(sp.cz)); b.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), sp.ang); b.userData = { kind: 'ground', bridge: true };
      game.physics.addBody(b); this.bodies.push(b);
    }
  }
}
Game.prototype.initBridges = function () {
  if (!TERR.ready) return;
  const t0 = performance.now();
  this.bridges = new Bridges(this.city, this.base.group);
  this.bridges.initPhysics();
  this.bridgeMs = Math.round(performance.now() - t0);
};
