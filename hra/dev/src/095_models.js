
// =====================================================================
//  PODROBNÉ 3D MODELY VOZIDIEL (nahrádzajú pôvodné jednoduché modely)
// =====================================================================
function mkMesh(geo, mat, parent, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}
function scaleUV(g, s) {
  const uv = g.attributes.uv;
  if (uv) for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * s, uv.getY(i) * s);
  return g;
}
// bočný profil [z, y] vytiahnutý do šírky (os X), so zaoblenými hranami
function sideProfile(pts, width, bevel = 0.05) {
  const sh = new THREE.Shape();
  pts.forEach(([z, y], i) => (i ? sh.lineTo(-z, y) : sh.moveTo(-z, y)));
  const d = Math.max(0.01, width - bevel * 2);
  const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -d / 2);
  g.rotateY(Math.PI / 2);
  return scaleUV(g, 0.3);
}
// pôdorys [x, z] s hrúbkou (krídla, plochy)
function planform(pts, thick) {
  const sh = new THREE.Shape();
  pts.forEach(([x, z], i) => (i ? sh.lineTo(x, z) : sh.moveTo(x, z)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false });
  g.rotateX(Math.PI / 2); g.translate(0, thick / 2, 0);
  return scaleUV(g, 0.3);
}
// zaoblený kváder
function rbox(w, h, d, r) {
  r = Math.min(r, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002);
  const sh = new THREE.Shape(); const x = w / 2 - r, y = h / 2 - r;
  sh.moveTo(-x, -y); sh.lineTo(x, -y); sh.lineTo(x, y); sh.lineTo(-x, y); sh.lineTo(-x, -y);
  const g = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2 });
  g.translate(0, 0, -(d - 2 * r) / 2);
  return scaleUV(g, 0.3);
}
// rotačné teleso [polomer, z] – os Z, prvý bod je vpredu (−Z)
function lathe(pts, seg = 16, sy = 1) {
  const g = new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg);
  g.rotateX(Math.PI / 2); g.scale(1, sy, 1);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.5, uv.getY(i) * 4);
  return g;
}
const cylX = (r, len, seg = 12) => new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2);
const cylZ = (r1, r2, len, seg = 12) => new THREE.CylinderGeometry(r1, r2, len, seg).rotateX(Math.PI / 2);
// koleso s dezénom, diskom a skrutkami; dva materiály v jednej geometrii
function detailedWheel(r, w, hubMat) {
  const rub = [new THREE.CylinderGeometry(r * 0.96, r * 0.96, w, 20).toNonIndexed()];
  for (let i = 0; i < 20; i++) {
    const a = i / 20 * Math.PI * 2;
    const b = new THREE.BoxGeometry(0.07, w * 0.92, 0.05).toNonIndexed();
    b.rotateY(-a); b.translate(Math.cos(a) * r * 0.97, 0, Math.sin(a) * r * 0.97); rub.push(b);
  }
  const hub = [new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.03, 10).toNonIndexed(), new THREE.CylinderGeometry(r * 0.2, r * 0.2, w + 0.09, 8).toNonIndexed()];
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const l = new THREE.CylinderGeometry(0.025, 0.025, w + 0.07, 5).toNonIndexed(); l.translate(Math.cos(a) * r * 0.33, 0, Math.sin(a) * r * 0.33); hub.push(l); }
  const g = mergeGeometries([mergeGeometries(rub), mergeGeometries(hub)], true);
  g.rotateZ(Math.PI / 2);
  return { geo: g, mats: [MAT.rubber, hubMat] };
}
// textúra s textom (nápisy, značky)
function textTex(w, h, draw) { return canvasTex(w, (g, s, hh) => draw(g, s, hh), { repeat: false, h }); }
function decalMat(tex) { return new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, depthWrite: false }); }

// ---------------------------------------------------------------- džíp a civilné auto
Car.prototype.buildModel = function () {
  const R = this.root;
  const g = new THREE.Group(); R.add(g); this.chassisGroup = g;
  const A = (geo, mat, x, y, z, rx, ry, rz) => mkMesh(geo, mat, g, x, y, z, rx, ry, rz);
  if (this.variant === 'sedan') return this.buildSedan(g, A);
  if (this.variant === 'bus') return this.buildBus(g, A);
  const C = MAT.camoGreen;
  // karoséria (vanička + kapota)
  A(sideProfile([[-2.15, -0.02], [-2.2, 0.45], [-2.05, 0.62], [-0.75, 0.76], [-0.62, 0.84], [2.12, 0.9], [2.2, 0.72], [2.2, -0.02]], 1.5, 0.05), C);
  // blatníky nad kolesami
  for (const z of [-1.32, 1.32]) for (const s of [-1, 1]) {
    const sh = new THREE.Shape(); sh.moveTo(0.66, 0); sh.absarc(0, 0, 0.66, 0, Math.PI, false); sh.lineTo(-0.55, 0); sh.absarc(0, 0, 0.55, Math.PI, 0, true);
    const fg = new THREE.ExtrudeGeometry(sh, { depth: 0.42, bevelEnabled: false, curveSegments: 10 }); fg.translate(0, 0, -0.21); fg.rotateY(Math.PI / 2); scaleUV(fg, 0.3);
    A(fg, C, s * 0.88, -0.32, z);
  }
  for (const s of [-1, 1]) A(new THREE.BoxGeometry(0.26, 0.05, 1.5), MAT.metalDark, s * 0.86, 0.02, 0); // nášľapy
  // maska, mriežka, svetlá, nárazník, navijak
  A(new THREE.BoxGeometry(1.15, 0.42, 0.06), MAT.metalDark, 0, 0.44, -2.21);
  for (let i = 0; i < 7; i++) A(new THREE.BoxGeometry(0.06, 0.4, 0.05), C, -0.42 + i * 0.14, 0.44, -2.24);
  for (const s of [-1, 1]) {
    A(cylZ(0.12, 0.12, 0.09, 14), MAT.metal, s * 0.6, 0.47, -2.2);
    A(new THREE.CircleGeometry(0.095, 14), MAT.lightWhite, s * 0.6, 0.47, -2.252, 0, Math.PI, 0);
    A(new THREE.BoxGeometry(0.14, 0.08, 0.04), MAT.lightRed, s * 0.62, 0.6, 2.23);
    A(new THREE.BoxGeometry(0.05, 0.05, 0.25), MAT.metalDark, s * 0.95, 0.95, -0.55); // držiak zrkadla
    A(new THREE.BoxGeometry(0.06, 0.16, 0.2), MAT.metalDark, s * 1.04, 1.02, -0.5);
  }
  A(new THREE.BoxGeometry(1.95, 0.17, 0.2), MAT.metalDark, 0, 0.12, -2.3);
  A(cylX(0.1, 0.55), MAT.metal, 0, 0.13, -2.4);
  for (const s of [-1, 1]) A(new THREE.TorusGeometry(0.06, 0.02, 5, 8), MAT.metalDark, s * 0.75, 0.05, -2.42, Math.PI / 2, 0, 0);
  // kapota: rebro a žalúzie
  A(new THREE.BoxGeometry(0.12, 0.04, 1.3), C, 0, 0.82, -1.4, -0.06);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) A(new THREE.BoxGeometry(0.03, 0.12, 0.18), MAT.metalDark, s * 0.76, 0.58, -1.8 + i * 0.22);
  // čelné sklo s rámom
  const ws = new THREE.Group(); ws.position.set(0, 0.88, -0.6); ws.rotation.x = -0.28; g.add(ws);
  mkMesh(new THREE.BoxGeometry(1.45, 0.62, 0.025), MAT.canopy, ws, 0, 0.33, 0);
  mkMesh(new THREE.BoxGeometry(1.55, 0.06, 0.06), C, ws, 0, 0.66, 0); mkMesh(new THREE.BoxGeometry(1.55, 0.06, 0.06), C, ws, 0, 0.02, 0);
  for (const s of [-1, 1]) mkMesh(new THREE.BoxGeometry(0.06, 0.66, 0.06), C, ws, s * 0.75, 0.33, 0);
  mergeChildrenByMaterial(ws);
  // interiér
  A(new THREE.BoxGeometry(1.4, 0.18, 0.3), MAT.metalDark, 0, 0.9, -0.42);
  A(new THREE.TorusGeometry(0.17, 0.025, 6, 14), MAT.rubber, -0.42, 1.02, -0.22, -0.9);
  for (const s of [-1, 1]) { A(rbox(0.5, 0.14, 0.5, 0.05), MAT.oliveDark, s * 0.42, 0.9, 0.1); A(rbox(0.5, 0.55, 0.12, 0.05), MAT.oliveDark, s * 0.42, 1.18, 0.36, 0.12); }
  A(rbox(1.3, 0.14, 0.5, 0.05), MAT.oliveDark, 0, 0.92, 1.35);
  // ochranný rám (dva oblúky + pozdĺžne tyče)
  for (const z of [0.5, 1.9]) {
    for (const s of [-1, 1]) A(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 6), MAT.metalDark, s * 0.78, 1.37, z);
    A(cylX(0.035, 1.56, 6), MAT.metalDark, 0, 1.84, z);
  }
  for (const s of [-1, 1]) A(cylZ(0.03, 0.03, 1.4, 6), MAT.metalDark, s * 0.78, 1.84, 1.2);
  // zadná časť: rezerva, kanistre, anténa
  A(new THREE.CylinderGeometry(0.42, 0.42, 0.26, 16).rotateX(Math.PI / 2), MAT.rubber, 0, 0.7, 2.33);
  A(new THREE.CylinderGeometry(0.2, 0.2, 0.28, 8).rotateX(Math.PI / 2), MAT.olive, 0, 0.7, 2.34);
  for (const s of [-1, 1]) { A(rbox(0.16, 0.46, 0.32, 0.03), MAT.olive, s * 0.6, 1.15, 2.05); A(new THREE.BoxGeometry(0.04, 0.06, 0.16), MAT.metalDark, s * 0.6, 1.42, 2.05); }
  A(new THREE.CylinderGeometry(0.008, 0.012, 2.0, 4), MAT.metalDark, -0.72, 1.9, 2.1);
  // guľomet na lafete
  this.gun = new THREE.Group(); this.gun.position.set(0, 1.95, 0.55); g.add(this.gun);
  A(new THREE.TorusGeometry(0.45, 0.05, 6, 18), MAT.metalDark, 0, 1.88, 0.55, Math.PI / 2);
  mkMesh(new THREE.CylinderGeometry(0.06, 0.08, 0.32, 8), MAT.gun, this.gun, 0, 0.1, 0);
  this.gunPitchG = new THREE.Group(); this.gunPitchG.position.y = 0.26; this.gun.add(this.gunPitchG);
  const P = this.gunPitchG;
  mkMesh(new THREE.BoxGeometry(0.16, 0.2, 0.75), MAT.gun, P, 0, 0, -0.05);
  mkMesh(cylZ(0.055, 0.055, 0.7, 10), MAT.gun, P, 0, 0.02, -0.75);
  mkMesh(cylZ(0.035, 0.035, 0.5, 8), MAT.gun, P, 0, 0.02, -1.2);
  mkMesh(cylZ(0.05, 0.05, 0.12, 8), MAT.gun, P, 0, 0.02, -1.42);
  mkMesh(new THREE.BoxGeometry(0.18, 0.16, 0.26), MAT.olive, P, 0.18, -0.05, -0.05);
  mkMesh(new THREE.BoxGeometry(0.75, 0.5, 0.04), MAT.olive, P, 0, 0.1, -0.45);
  for (const s of [-1, 1]) mkMesh(new THREE.BoxGeometry(0.03, 0.12, 0.03), MAT.gun, P, s * 0.07, -0.02, 0.36);
  this.gunMuzzle = new THREE.Object3D(); this.gunMuzzle.position.set(0, 0.02, -1.5); P.add(this.gunMuzzle);
  mergeChildrenByMaterial(g); mergeChildrenByMaterial(P);
  this.addWheels(MAT.olive);
};
let alloyWheel;
function orionWheel(){
  if(alloyWheel) return alloyWheel;
  const rubber=[cylX(.351,.218,32).toNonIndexed()], alloy=[];
  for(const side of [-1,1]){
    const x=side*.116;
    rubber.push(new THREE.TorusGeometry(.298,.055,7,32).rotateY(Math.PI/2).translate(side*.069,0,0).toNonIndexed());
    alloy.push(new THREE.TorusGeometry(.235,.013,6,32).rotateY(Math.PI/2).translate(x,0,0).toNonIndexed());
    for(let i=0;i<10;i++)alloy.push(new THREE.BoxGeometry(.024,.20,.027).translate(x,.137,0).rotateX(i*Math.PI/5).toNonIndexed());
    alloy.push(cylX(.062,.04,16).translate(x,0,0).toNonIndexed());
  }
  const geo=mergeGeometries([mergeGeometries(rubber),mergeGeometries(alloy)],true);
  geo.userData.shared=true;
  const silver=new THREE.MeshStandardMaterial({color:0xb0bcc7,metalness:.78,roughness:.27,envMap:cityReflection(),envMapIntensity:1.55});
  alloyWheel={geo,mats:[MAT.rubber,silver]};
  return alloyWheel;
}
Car.prototype.addWheels = function (hubMat) {
  const w = this.variant === 'sedan' ? orionWheel() : detailedWheel(this.wheelR, .36, hubMat);
  this.wheelMeshes = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(w.geo, w.mats); m.castShadow = true;
    this.root.add(m); this.wheelMeshes.push(m);
  }
};
// farby áut približne podľa početnosti: biela, strieborná, sivá, čierna, modrá, červená…
const CAR_PAINTS = [
  [0xe9eae6, 0.1, 0.34], [0xb8bcc0, 0.75, 0.3], [0x6f7377, 0.7, 0.32], [0x141517, 0.6, 0.26], [0xe9eae6, 0.1, 0.34],
  [0x1c2c4f, 0.65, 0.3], [0xb8bcc0, 0.75, 0.3], [0x9c1a18, 0.45, 0.3], [0x6f7377, 0.7, 0.32], [0x141517, 0.6, 0.26],
  [0xe2e2dc, 0.15, 0.36], [0x2f5a9a, 0.6, 0.3], [0x4a4d50, 0.7, 0.3], [0x5a1418, 0.6, 0.3], [0xe9eae6, 0.1, 0.34],
  [0x2c3e2f, 0.6, 0.32], [0x9da3a8, 0.75, 0.3], [0xc2b28f, 0.5, 0.35], [0x141517, 0.6, 0.26], [0x8a8f94, 0.7, 0.3],
];
// Jedna spoločná panoráma pre lak, sklo a mokré povrchy. Nevyžaduje šesť
// dodatočných renderov mesta v každom snímku.
let nightPanorama;
function cityReflection() {
  if (nightPanorama) return nightPanorama;
  const rand = mulberry32(715);
  nightPanorama = textTex(1024, 256, (c,w,h) => {
    const grad=c.createLinearGradient(0,0,0,h);
    for(const [p,col] of [[0,'#2a416b'],[.41,'#8caacf'],[.5,'#ffdea4'],[.57,'#393c46'],[1,'#14151a']]) grad.addColorStop(p,col);
    c.fillStyle=grad; c.fillRect(0,0,w,h);
    for(let i=0;i<w;i+=32) {
      const y=76+Math.floor(rand()*52);
      c.fillStyle='#182137'; c.fillRect(i,y,32,132-y);
      for(let j=y+4;j<128;j+=6) for(let x=i+2;x<i+30;x+=6) if(rand()<.38) {
        c.fillStyle=rand()<.7?'#ffcd85':'#b8daff'; c.fillRect(x,j,3,3);
      }
      if(i%128===0){c.fillStyle='#fff4d8'; c.fillRect(i,72,19,4); c.fillRect(i+8,78,2,52);}
    }
  });
  nightPanorama.mapping=THREE.EquirectangularReflectionMapping;
  return nightPanorama;
}

// Plynulé priečne rezy nad prednou a zadnou nápravou. Oblúky sú v sieti
// karosérie, takže sa pri náraze deformujú spolu s blatníkom.
function orionShell(estate) {
  const pos=[], idx=[], cols=19;
  for(let i=0;i<=92;i++) {
    const z=(i-46)*.05, end=Math.max(0,Math.abs(z)-1.96)/.34;
    const arch=Math.sqrt(Math.max(0,.445**2-(Math.abs(z)-1.32)**2));
    const w=.897+.043*arch/.445-.106*end**2, y=.30+.036*Math.tanh(z*2)-.102*end**2;
    const bottom=arch>0 ? -.38+arch : -.49;
    const half=[[.68,-.46],[.735,bottom],[w-.035,bottom],[w,bottom+.044],
      [w,.11],[w-.012,y-.055],[w-.04,y-.015],[w-.1,y],[.55,y+.022]];
    const row=[...half.map(([x,h])=>[-x,h]),[0,y+.038],...half.reverse()];
    for(const [x,h] of row) pos.push(x,h,z);
    if(i) for(let j=0;j<cols;j++){
      // Pod kabínou ostáva dutina pre prístroje a volant.
      if(z>-.87 && z<(estate?2.06:1.75) && j>=7 && j<=10)continue;
      const a=(i-1)*cols+j,b=(i-1)*cols+(j+1)%cols;
      idx.push(a,a+cols,b,b,a+cols,b+cols);
    }
  }
  for(let j=1;j<cols-1;j++){
    const k=92*cols;
    idx.push(0,j,j+1,k,k+j+1,k+j);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setIndex(idx); geo.computeVertexNormals(); return geo;
}

function orionPlate(index) {
  const plate=new THREE.MeshBasicMaterial({map:textTex(256,56,(c,w,h)=>{
    c.fillStyle='#ccd2d7'; c.fillRect(0,0,w,h); c.fillStyle='#224da3'; c.fillRect(0,0,25,h);
    c.fillStyle='white'; c.font='bold 14px Arial'; c.fillText('SK',2,43);
    c.fillStyle='#14151a'; c.font='bold 43px Arial'; c.textAlign='center';
    c.fillText('PN '+(120+index*37)+' AT',139,44);
  })});
  return plate;
}
Car.prototype.buildSedan = function (g, A) {
  const pc=CAR_PAINTS[this.paintIdx % CAR_PAINTS.length], estate=this.paintIdx%3===0;
  this.name=estate?'ORION TOUR':'ORION GT';
  const finish=(color,metalness,roughness,intensity)=> {
    const mat=new THREE.MeshStandardMaterial({color,metalness,roughness,envMap:cityReflection(),envMapIntensity:intensity});
    mat.userData.own=true; return mat;
  };
  const paint=this.paint=finish(pc[0],pc[1],.21,1.55);
  const glass=finish(0x101c2a,.76,.105,.76), trim=finish(0x20232b,.4,.32,.6);
  const chrome=finish(0xbfc6ce,.84,.19,1.45);
  const box=(mat,x,y,z,w,h,d,r=.01)=>A(rbox(w,h,d,r),mat,x,y,z);
  const line=(mat,a,b,r=.016)=>{
    const u=new THREE.Vector3(...a),v=new THREE.Vector3(...b),mid=u.clone().lerp(v,.5);
    const m=A(new THREE.CylinderGeometry(r,r,u.distanceTo(v),7),mat,mid.x,mid.y,mid.z);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.sub(u).normalize());
  };
  A(orionShell(estate),paint);
  const back=estate?1.77:1.04,end=estate?2.16:1.91;
  // Zúžená presklená kabína so samostatnými stĺpikmi
  const cabin=new THREE.BufferGeometry();
  const corners=[[-.811,.273,-1],[.811,.273,-1],[.814,.33,end],[-.814,.33,end],
    [-.666,.742,-.19],[.666,.742,-.19],[.677,.75,back],[-.677,.75,back]];
  cabin.setAttribute('position',new THREE.Float32BufferAttribute(corners.flat(),3));
  cabin.setIndex([0,4,5,0,5,1, 1,5,6,1,6,2, 2,6,7,2,7,3, 3,7,4,3,4,0]);
  const panes=cabin.toNonIndexed(); panes.computeVertexNormals(); A(panes,glass);
  box(paint,0,.752,(back-.19)/2,1.394,.074,back+.27,.034);
  for(const s of [-1,1]){
    const i=s<0?0:1;
    line(paint,corners[i],corners[i+4],.044);
    line(paint,corners[3-i],corners[7-i],estate?.066:.079);
    line(trim,[s*.828,.314,.44],[s*.68,.75,.44],.043);
    line(chrome,[s*.831,.298,-.98],[s*.834,.346,end],.014);
    line(paint,[s*.668,.751,-.21],[s*.684,.756,back],.033);
    if(estate) {
      line(trim,[s*.825,.331,1.39],[s*.68,.75,1.36],.033);
      box(chrome,s*.57,.806,.84,.045,.045,1.77,.018);
    }
    line(trim,[s*.81,.32,-.69],[s*1.01,.372,-.73],.036);
    box(paint,s*1.017,.405,-.718,.208,.105,.15,.046);
    box(chrome,s*1.017,.408,-.641,.153,.068,.015,.006);
    box(trim,s*.887,-.442,0,.068,.09,1.77,.03);
    for(const z of [.23,1.22]) box(chrome,s*(z>1?.935:.895),.172,z,.035,.037,.157);
    line(trim,[s*.897,-.39,.443],[s*.899,.114,.443],.006);
    line(trim,[s*.899,.114,.443],[s*.86,.305,.443],.006);
    box(trim,s*.565,.129,2.302,.484,.133,.052,.022);
    box(trim,s*.563,.096,-2.299,.47,.128,.045,.02);
    box(MAT.lightRed,s*.585,-.264,2.316,.24,.029,.016,.005);
    A(cylZ(.063,.065,.185),chrome,s*.623,-.393,2.277);
    A(cylZ(.05,.05,.01),trim,s*.623,-.393,2.373);
  }
  box(trim,0,-.36,2.27,1.58,.173,.12,.05);
  box(trim,0,-.207,-2.29,1.55,.179,.104,.046);
  box(trim,0,.085,-2.305,.684,.206,.055,.022);
  for(let i=-5;i<=5;i++) box(chrome,i*.055,.085,-2.335,.011,.158,.014,.003);
  box(chrome,0,.115,2.313,.62,.019,.02,.007);
  box(paint,0,estate?.776:.274,estate?1.84:2.177,1.466,.053,.155,.022);
  const plate=orionPlate(this.paintIdx);
  for(const s of [-1,1]) A(new THREE.PlaneGeometry(.536,.12),plate,0,-.068,s*2.351,0,s===1?0:Math.PI);
  mergeChildrenByMaterial(g);
  this.gun=null;
  this.addWheels(MAT.metal);
};


// ---------------------------------------------------------------- tank
Tank.prototype.buildModel = function () {
  const R = this.root, C = MAT.camoGreen;
  const A = (geo, mat, x, y, z, rx, ry, rz, p = R) => mkMesh(geo, mat, p, x, y, z, rx, ry, rz);
  // korba so šikmým čelným pancierom
  A(sideProfile([[-4.45, 0.15], [-3.2, 0.78], [3.7, 0.82], [4.2, 0.55], [4.05, -0.22], [-4.05, -0.22]], 2.4, 0.06), C);
  A(new THREE.BoxGeometry(3.75, 0.07, 8.3), C, 0, 0.82, 0); // blatníky
  // bočné zásterky po paneloch
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) A(new THREE.BoxGeometry(0.06, 0.62, 1.62), C, s * 1.87, 0.45, -3.25 + i * 1.65, 0, 0, s * 0.03 * ((i % 2) - 0.5));
  for (const s of [-1, 1]) A(new THREE.BoxGeometry(0.62, 0.5, 0.06), MAT.rubber, s * 1.52, 0.4, -4.2, 0.4); // predné lapače
  // pásy (posúvaná textúra)
  this.trackMats = [MAT.trackL.clone(), MAT.trackR.clone()];
  this.trackMats[0].map = TEX.track.clone(); this.trackMats[1].map = TEX.track.clone();
  for (const m of this.trackMats) { m.map.needsUpdate = true; m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; m.userData.own = true; m.userData.ownMap = true; }
  this.wheels = [];
  for (const s of [-1, 1]) {
    const tg = new THREE.BoxGeometry(0.62, 1.02, 8.4);
    const uv = tg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i) * 8);
    A(tg, this.trackMats[s < 0 ? 0 : 1], s * 1.52, -0.34, 0);
    for (let i = 0; i < 7; i++) this.wheels.push({ x: s * 1.53, y: -0.44, z: -3.3 + i * 1.1, side: s, r: 0.42 });
    for (const z of [-4.0, 4.0]) this.wheels.push({ x: s * 1.53, y: -0.08, z, side: s, r: 0.38 });
  }
  // čelo: náhradné články pásu, svetlá, háky
  for (let i = 0; i < 5; i++) A(new THREE.BoxGeometry(0.42, 0.06, 0.2), MAT.metalDark, -1.0 + i * 0.5, 0.5, -3.85, -0.5);
  for (const s of [-1, 1]) {
    A(new THREE.BoxGeometry(0.22, 0.16, 0.16), MAT.metalDark, s * 1.25, 0.86, -3.5);
    A(new THREE.CircleGeometry(0.06, 10), MAT.lightWhite, s * 1.25, 0.86, -3.582, 0, Math.PI, 0);
    A(new THREE.TorusGeometry(0.1, 0.035, 5, 8), MAT.metalDark, s * 0.9, 0.05, -4.25, 0, 0, 0);
  }
  // motorový priestor: mriežky, výfuk, sudy, debny
  for (const s of [-1, 1]) {
    A(new THREE.BoxGeometry(1.0, 0.04, 1.7), MAT.metalDark, s * 0.6, 0.84, 2.6);
    for (let i = 0; i < 7; i++) A(new THREE.BoxGeometry(0.95, 0.05, 0.06), C, s * 0.6, 0.87, 1.85 + i * 0.25);
    A(new THREE.CylinderGeometry(0.3, 0.3, 0.95, 12).rotateZ(Math.PI / 2), MAT.olive, s * 0.7, 1.12, 4.12);
    A(rbox(0.5, 0.35, 1.3, 0.04), MAT.olive, s * 1.62, 1.0, 1.6);
  }
  A(new THREE.BoxGeometry(0.9, 0.25, 0.35), MAT.metalDark, 1.2, 0.6, 4.15);
  // veža
  this.turret = new THREE.Group(); this.turret.position.set(0, 0.85, 0.3); R.add(this.turret);
  const T = this.turret;
  const ts = new THREE.Shape();
  ts.moveTo(-1.3, 1.8); ts.lineTo(1.3, 1.8); ts.lineTo(1.62, 0.5); ts.lineTo(1.25, -1.6); ts.lineTo(0.6, -2.0); ts.lineTo(-0.6, -2.0); ts.lineTo(-1.25, -1.6); ts.lineTo(-1.62, 0.5); ts.lineTo(-1.3, 1.8);
  const tgeo = new THREE.ExtrudeGeometry(ts, { depth: 0.62, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2 });
  tgeo.rotateX(Math.PI / 2); tgeo.translate(0, 0.8, 0); scaleUV(tgeo, 0.25);
  A(tgeo, C, 0, 0, 0, 0, 0, 0, T);
  // veliteľská kupola s periskopmi a guľometom
  A(new THREE.CylinderGeometry(0.42, 0.45, 0.32, 14), C, 0.55, 0.98, 0.55, 0, 0, 0, T);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; A(new THREE.BoxGeometry(0.14, 0.1, 0.06), MAT.glassDark, 0.55 + Math.sin(a) * 0.42, 1.05, 0.55 + Math.cos(a) * 0.42, 0, a, 0, T); }
  A(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 14), C, 0.62, 1.17, 0.62, 0.15, 0, 0, T);
  A(new THREE.BoxGeometry(0.1, 0.12, 0.5), MAT.gun, 0.3, 1.3, 0.3, 0, 0, 0, T);
  A(cylZ(0.025, 0.025, 0.7, 6), MAT.gun, 0.3, 1.32, -0.2, 0, 0, 0, T);
  A(new THREE.CylinderGeometry(0.32, 0.32, 0.07, 12), C, -0.62, 0.92, 0.35, 0, 0, 0, T); // poklop nabíjača
  // zameriavač, dymové granátomety, anténa, košík
  A(rbox(0.36, 0.32, 0.55, 0.05), C, -0.78, 0.98, -0.9, 0, 0, 0, T);
  A(new THREE.BoxGeometry(0.28, 0.2, 0.03), MAT.glassDark, -0.78, 1.0, -1.18, 0, 0, 0, T);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) A(new THREE.CylinderGeometry(0.06, 0.06, 0.32, 8), MAT.olive, s * (1.25 + i * 0.05), 0.72, -1.2 + i * 0.14, -0.9, 0, s * 0.5, T);
  for (const s of [-1, 1]) A(new THREE.CylinderGeometry(0.012, 0.018, 2.4, 5), MAT.metalDark, s * 0.95, 2.0, 1.75, 0, 0, 0, T);
  for (const x of [-1.2, 1.2]) A(new THREE.BoxGeometry(0.04, 0.45, 0.6), MAT.metalDark, x, 0.75, 2.15, 0, 0, 0, T);
  A(new THREE.BoxGeometry(2.4, 0.04, 0.6), MAT.metalDark, 0, 0.53, 2.15, 0, 0, 0, T);
  A(rbox(0.8, 0.35, 0.45, 0.06), MAT.sandbag, -0.5, 0.75, 2.15, 0, 0.1, 0, T);
  A(rbox(0.7, 0.3, 0.4, 0.04), MAT.olive, 0.55, 0.72, 2.15, 0, 0, 0, T);
  // kanón: plášť, hlaveň s termálnym obalom, ejektor, úsťová brzda
  this.gunG = new THREE.Group(); this.gunG.position.set(0, 0.45, -1.85); T.add(this.gunG);
  const G = this.gunG;
  A(rbox(1.0, 0.7, 0.55, 0.1), C, 0, 0, 0.05, 0, 0, 0, G);
  A(cylZ(0.12, 0.15, 5.1, 14), MAT.olive, 0, 0, -2.8, 0, 0, 0, G);
  for (const z of [-1.4, -3.0, -4.3]) A(cylZ(0.17, 0.17, 0.1, 14), MAT.oliveDark, 0, 0, z, 0, 0, 0, G);
  A(cylZ(0.21, 0.21, 0.75, 14), MAT.olive, 0, 0, -2.2, 0, 0, 0, G);
  A(cylZ(0.17, 0.17, 0.32, 12), MAT.metalDark, 0, 0, -5.28, 0, 0, 0, G);
  A(new THREE.BoxGeometry(0.08, 0.06, 0.14), MAT.metalDark, 0, 0.16, -5.1, 0, 0, 0, G);
  this.muzzle = new THREE.Object3D(); this.muzzle.position.set(0, 0, -5.5); G.add(this.muzzle);
  this.coax = new THREE.Object3D(); this.coax.position.set(0.45, 0.05, -0.8); G.add(this.coax);
  A(cylZ(0.035, 0.035, 0.6, 6), MAT.gun, 0.45, 0.05, -0.55, 0, 0, 0, G);
  mergeChildrenByMaterial(R); mergeChildrenByMaterial(T); mergeChildrenByMaterial(G);
  if (!Tank.wheelGeo) {
    const parts = [new THREE.CylinderGeometry(0.42, 0.42, 0.62, 18).toNonIndexed(), new THREE.CylinderGeometry(0.33, 0.33, 0.68, 14).toNonIndexed(), new THREE.CylinderGeometry(0.13, 0.13, 0.74, 8).toNonIndexed()];
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; const h = new THREE.CylinderGeometry(0.055, 0.055, 0.7, 6).toNonIndexed(); h.translate(Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22); parts.push(h); }
    Tank.wheelGeo = mergeGeometries(parts); Tank.wheelGeo.rotateZ(Math.PI / 2); Tank.wheelGeo.userData.shared = true;
  }
  this.wheelMesh = new THREE.InstancedMesh(Tank.wheelGeo, MAT.oliveDark, this.wheels.length);
  this.wheelMesh.castShadow = true; this.wheelMesh.frustumCulled = false;
  R.add(this.wheelMesh);
  this.wheelAngL = 0; this.wheelAngR = 0;
  this.updateWheelInstances();
};

// ---------------------------------------------------------------- stíhačka
Jet.prototype.buildModel = function (enemy) {
  const R = this.root;
  const C = enemy ? MAT.enemyGrey : MAT.camoGrey;
  const A = (geo, mat, x, y, z, rx, ry, rz, p = R) => mkMesh(geo, mat, p, x, y, z, rx, ry, rz);
  // trup + radóm
  A(lathe([[0.001, -8.0], [0.14, -7.7], [0.36, -7.0], [0.56, -6.1]], 18, 0.85), MAT.radome);
  A(lathe([[0.56, -6.1], [0.74, -4.8], [0.86, -3.4], [0.95, -1.5], [1.0, 0.5], [0.98, 3.0], [0.88, 5.2], [0.74, 6.8], [0.68, 7.4]], 18, 0.85), C);
  // chrbát za kabínou
  A(sideProfile([[-2.7, 0.35], [-2.0, 0.78], [4.6, 0.82], [6.4, 0.5], [6.4, 0.3], [-2.7, 0.3]], 0.95, 0.12), C);
  // kabína: rám, sklo, pilot
  const can = new THREE.SphereGeometry(0.62, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2); can.scale(0.92, 0.82, 2.5);
  A(can, MAT.canopy, 0, 0.5, -3.75);
  A(new THREE.TorusGeometry(0.56, 0.04, 6, 14, Math.PI), MAT.metalDark, 0, 0.5, -3.1, 0, 0, 0);
  for (const s of [-1, 1]) A(new THREE.BoxGeometry(0.05, 0.06, 3.0), MAT.metalDark, s * 0.55, 0.5, -3.7);
  A(new THREE.SphereGeometry(0.17, 10, 8), MAT.pilotHelmet, 0, 0.8, -3.75);
  A(new THREE.SphereGeometry(0.178, 10, 6, -Math.PI / 2 - 0.9, 1.8, 1.0, 0.9), MAT.visor, 0, 0.8, -3.76);
  A(new THREE.BoxGeometry(0.5, 0.25, 0.3), MAT.metalDark, 0, 0.55, -4.6); // HUD panel
  // nasávania s deliacou doskou
  for (const s of [-1, 1]) {
    A(sideProfile([[-3.1, -0.7], [-2.9, 0.22], [1.2, 0.3], [3.6, 0.05], [3.6, -0.72]], 0.72, 0.06), C, s * 1.05, 0, 0);
    A(new THREE.BoxGeometry(0.6, 0.85, 0.05), MAT.intake, s * 1.05, -0.24, -3.08);
    A(new THREE.BoxGeometry(0.05, 0.9, 1.0), C, s * 0.72, -0.24, -2.75);
  }
  // Samostatné závesy krídeliek, klapiek a plávajúcich výškoviek.
  this.controls = [];
  // krídla s nábehovým predĺžením, klapky, koncové lišty
  for (const s of [-1, 1]) {
    A(planform([[s * 0.75, -4.6], [s * 1.3, -2.1], [s * 2.0, -0.9], [s * 5.6, 2.1], [s * 5.6, 2.67], [s * 1.2, 3.09]], 0.14), C, 0, -0.08, 0);
    const flap = A(planform([[0,0],[s*1.95,0],[s*1.95,.42],[0,.49]],.098),C,s*1.41,-.09,3.09,0,s*.094);
    const aileron = A(planform([[0,0],[s*2.08,0],[s*2.08,.32],[0,.42]],.08),C,s*3.43,-.09,2.9,0,s*.094);
    flap.userData.dyn = aileron.userData.dyn = true;
    this.controls.push({s,flap,aileron});
    for (let k=0;k<4;k++) A(new THREE.BoxGeometry(.065,.065,.22),MAT.metalDark,s*(1.46+k*1.27),-.078,3.06-.12*k);
    A(new THREE.BoxGeometry(0.1, 0.12, 1.4), C, s * 5.62, -0.08, 2.5);
    // podvesníky
    for (const x of [3.0, 4.2]) A(new THREE.BoxGeometry(0.1, 0.22, 1.0), MAT.metalDark, s * x, -0.25, 1.5 + (x - 3) * 0.4);
  }
  // dvojité šikmé smerovky, výškovky, brušné kýly
  for (const s of [-1, 1]) {
    const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(2.8, 0); fin.lineTo(3.1, 2.7); fin.lineTo(2.0, 2.7); fin.lineTo(0, 0);
    const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.1, bevelEnabled: false }); fg.rotateY(-Math.PI / 2); scaleUV(fg, 0.3);
    A(fg, C, s * 0.62, 0.45, 4.3, 0, 0, -s * 0.3);
    const tail = A(planform([[0,-1.1],[s*2.5,.15],[s*2.5,.95],[0,.95]],.08),C,s*.7,-.08,6.4);
    tail.userData.dyn = true;
    this.controls.find(c=>c.s===s).tail = tail;
    A(new THREE.BoxGeometry(0.06, 0.55, 1.1), C, s * 0.62, -0.85, 5.6, 0, 0, s * 0.35);
  }
  // dýzy s lamelami
  for (const s of [-0.45, 0.45]) {
    A(cylZ(0.46, 0.5, 0.5, 16), MAT.nozzle, s, -0.05, 7.4);
    A(new THREE.CylinderGeometry(0.42, 0.5, 0.7, 16, 1, true).rotateX(-Math.PI / 2), MAT.nozzle, s, -0.05, 7.95);
    A(new THREE.CircleGeometry(.4, 20), MAT.intake, s, -.05, 7.6);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      A(new THREE.BoxGeometry(.045,.018,.55),MAT.metalDark,s+Math.sin(a)*.467,-.05+Math.cos(a)*.467,7.94,-.11,0,-a);
    }
  }
  // označenia
  const rTex = textTex(128, 128, (c, w) => {
    c.clearRect(0, 0, w, w);
    const col = enemy ? ['#3a3a3a', '#d8d8d0', '#9a2a1e'] : ['#2f4f2f', '#e8e8e0', '#c9a227'];
    c.fillStyle = col[0]; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill();
    c.fillStyle = col[1]; c.beginPath(); c.arc(64, 64, 46, 0, 7); c.fill();
    c.fillStyle = col[2]; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 16 : 38; c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } c.fill();
  });
  const rMat = decalMat(rTex);
  for (const s of [-1, 1]) {
    A(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), rMat, s * 3.9, 0.0, 1.9);
    A(new THREE.PlaneGeometry(0.62, 0.62), rMat, s * 1.445, -0.2, 1.0, 0, s * Math.PI / 2, 0);
  }
  const num = 10 + Math.floor(Math.random() * 80);
  const nMat = decalMat(textTex(128, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = enemy ? '#d8d8d0' : '#1c2418'; c.font = 'bold 52px Arial'; c.textAlign = 'center'; c.fillText(String(num), w / 2, 52); }));
  nMat.userData.own = true; nMat.userData.ownMap = true;
  for (const s of [-1, 1]) A(new THREE.PlaneGeometry(0.8, 0.4), nMat, s * 0.668, 0.0, -5.4, 0, s * Math.PI / 2, 0);
  rMat.userData.own = true; rMat.userData.ownMap = true;
  // svetlá a dvere podvozku
  A(new THREE.SphereGeometry(0.07, 6, 4), MAT.lightRed, -5.66, -0.06, 2.0);
  A(new THREE.SphereGeometry(0.07, 6, 4), MAT.lightGreen, 5.66, -0.06, 2.0);
  A(new THREE.SphereGeometry(0.06, 6, 4), MAT.lightWhite, 0, 0.35, 7.6);
  A(new THREE.SphereGeometry(0.09, 6, 4), MAT.lightWhite, 0, -0.75, -4.2);
  A(new THREE.BoxGeometry(0.12, 0.05, 0.5), MAT.intake, -0.62, 0.32, -5.1); // otvor kanóna
  // plameň prídavného spaľovania
  this.flames = [];
  const flameGeo = new THREE.ConeGeometry(0.38, 3.4, 12, 1, true); flameGeo.rotateX(Math.PI / 2); flameGeo.translate(0, 0, 1.7);
  for (const s of [-0.45, 0.45]) {
    const f = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9a40).multiplyScalar(3), transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false }));
    f.material.userData.own = true; f.position.set(s, -0.05, 8.1); f.userData.dyn = true; R.add(f); this.flames.push(f);
    const core = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9ab8ff).multiplyScalar(3), transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false }));
    core.material.userData.own = true; core.scale.set(0.55, 0.55, 0.5); f.add(core); this.flames.push(core);
  }
  // podvozok
  this.gearMeshes = [];
  for (const gr of this.gear) {
    const gg = new THREE.Group(); gg.position.set(gr.x, gr.attach, gr.z); R.add(gg);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.0, 6), MAT.metal); strut.position.y = -0.5; gg.add(strut);
    const ww = detailedWheel(gr.nose ? 0.28 : 0.36, gr.nose ? 0.2 : 0.28, MAT.metal);
    const wheel = new THREE.Mesh(ww.geo, ww.mats); wheel.position.y = -1.0; wheel.castShadow = true; gg.add(wheel);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.8, gr.nose ? 0.7 : 1.0), C); door.position.set(gr.x > 0 ? 0.25 : -0.25, -0.4, 0); gg.add(door);
    gg.userData = { wheel, strut };
    this.gearMeshes.push(gg);
  }
  this.gunMuzzle = new THREE.Object3D(); this.gunMuzzle.position.set(-0.7, 0.3, -5.4); R.add(this.gunMuzzle);
  // strely pod krídlami (InstancedMesh, odpálené sa skryjú)
  if (!Jet.missileGeo) {
    const parts = [cylZ(0.1, 0.1, 2.5, 8).toNonIndexed(), new THREE.ConeGeometry(0.1, 0.4, 8).rotateX(-Math.PI / 2).translate(0, 0, -1.45).toNonIndexed()];
    for (const r of [0, Math.PI / 2]) { const f = new THREE.BoxGeometry(0.55, 0.02, 0.3).toNonIndexed(); f.rotateZ(r); f.translate(0, 0, 1.05); parts.push(f); const f2 = new THREE.BoxGeometry(0.4, 0.02, 0.2).toNonIndexed(); f2.rotateZ(r); f2.translate(0, 0, -0.8); parts.push(f2); }
    Jet.missileGeo = mergeGeometries(parts); Jet.missileGeo.userData.shared = true;
  }
  const slots = [[-3.0, -0.48, 1.5], [3.0, -0.48, 1.5], [-4.2, -0.48, 1.98], [4.2, -0.48, 1.98], [-5.72, -0.08, 2.1], [5.72, -0.08, 2.1]];
  this.missileMesh = new THREE.InstancedMesh(Jet.missileGeo, MAT.missile, slots.length);
  this.missileMesh.userData.dyn = true; this.missileMesh.castShadow = true; this.missileMesh.frustumCulled = false;
  R.add(this.missileMesh);
  const mm = this.missileMesh;
  const setSlot = (i, vis) => { _m1.compose(_v1.set(...slots[i]), _q1.identity(), _v2.setScalar(vis ? 1 : 0.0001)); mm.setMatrixAt(i, _m1); mm.instanceMatrix.needsUpdate = true; };
  // poradie odpaľovania: najprv koncové, potom vnútorné (index = počet zostávajúcich striel)
  const order = [0, 1, 2, 3, 4, 5];
  this.pylonMeshes = order.map((i) => { let v = true; setSlot(i, true); return { get visible() { return v; }, set visible(x) { v = x; setSlot(i, x); } }; });
  mergeChildrenByMaterial(R);
};

// ---------------------------------------------------------------- transportný vrtuľník (tandem)
Helicopter.prototype.buildTransport = function () {
  const R = this.root, C = MAT.camoHeli;
  const A = (geo, mat, x, y, z, rx, ry, rz, p = R) => mkMesh(geo, mat, p, x, y, z, rx, ry, rz);
  // prierez trupu so zaoblenou strechou
  const cs = new THREE.Shape();
  cs.moveTo(-1.1, -1.25); cs.lineTo(1.1, -1.25); cs.quadraticCurveTo(1.38, -1.25, 1.38, -0.95); cs.lineTo(1.38, 0.75);
  cs.quadraticCurveTo(1.38, 1.38, 0.75, 1.4); cs.lineTo(-0.75, 1.4); cs.quadraticCurveTo(-1.38, 1.38, -1.38, 0.75); cs.lineTo(-1.38, -0.95); cs.quadraticCurveTo(-1.38, -1.25, -1.1, -1.25);
  const fg = new THREE.ExtrudeGeometry(cs, { depth: 11.2, bevelEnabled: false, curveSegments: 6 }); fg.translate(0, 0, -5.6); scaleUV(fg, 0.25);
  A(fg, C, 0, 0, 0);
  // nos s kokpitom
  const nose = new THREE.SphereGeometry(1.36, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2); nose.rotateX(-Math.PI / 2); nose.scale(1, 0.98, 1.15); scaleUV(nose, 2);
  A(nose, C, 0, 0.07, -5.6);
  // zakrivené presklenie kokpitu (časť gule nad nosom)
  const glz = new THREE.SphereGeometry(1.385, 18, 8, 0.3, Math.PI - 0.6, 0.18, 0.95); glz.rotateX(-Math.PI / 2); glz.scale(1, 0.98, 1.15);
  A(glz, MAT.glassDark, 0, 0.07, -5.6);
  const chin = new THREE.SphereGeometry(1.385, 12, 6, Math.PI + 0.9, Math.PI - 1.8, 0.3, 0.5); chin.rotateX(-Math.PI / 2); chin.scale(1, 0.98, 1.15);
  A(chin, MAT.glassDark, 0, 0.07, -5.6);
  A(new THREE.CylinderGeometry(0.16, 0.12, 0.2, 10), MAT.metalDark, 0, -1.25, -5.8); // svetlomet
  A(new THREE.CircleGeometry(0.11, 10).rotateX(Math.PI / 2), MAT.lightWhite, 0, -1.36, -5.8);
  // zadná časť s rampou a vysoký zadný pylón
  A(sideProfile([[5.55, -1.25], [7.2, 0.15], [7.2, 1.38], [5.55, 1.4]], 2.62, 0.12), C);
  A(sideProfile([[3.6, 1.3], [4.3, 3.55], [6.5, 3.6], [7.25, 1.3]], 1.45, 0.12), C);
  A(new THREE.BoxGeometry(2.4, 0.04, 1.6), MAT.metalDark, 0, -0.6, 6.3, -0.7); // spoj rampy
  // predný pylón
  A(rbox(1.35, 0.9, 2.5, 0.3), C, 0, 1.75, -5.0);
  A(new THREE.CylinderGeometry(0.18, 0.22, 0.6, 10), MAT.metalDark, 0, 2.35, -5.0);
  A(new THREE.CylinderGeometry(0.18, 0.22, 0.5, 10), MAT.metalDark, 0, 3.75, 5.3);
  // motorové gondoly
  for (const s of [-1, 1]) {
    A(new THREE.CapsuleGeometry(0.46, 2.6, 4, 12).rotateX(Math.PI / 2), C, s * 1.2, 2.35, 4.4);
    A(new THREE.CircleGeometry(0.36, 12), MAT.intake, s * 1.2, 2.35, 2.62, 0, Math.PI, 0);
    A(cylZ(0.3, 0.34, 0.5, 12), MAT.nozzle, s * 1.2, 2.35, 6.2);
    A(new THREE.BoxGeometry(0.5, 0.15, 1.2), C, s * 0.9, 2.0, 4.4, 0, 0, s * 0.3);
  }
  // bočné nádrže, okná, dvere
  for (const s of [-1, 1]) {
    A(new THREE.CapsuleGeometry(0.42, 4.8, 4, 12).rotateX(Math.PI / 2), C, s * 1.52, -0.85, -0.4);
    for (let i = 0; i < 6; i++) A(cylX(0.2, 0.05, 14), MAT.glassDark, s * 1.385, 0.45, -3.9 + i * 1.45);
  }
  A(new THREE.BoxGeometry(0.04, 1.55, 0.95), MAT.metalDark, 1.385, 0.1, -4.6);
  // podvozok (dvojkolesá)
  for (const [x, z] of [[-1.25, -4.2], [1.25, -4.2], [-1.6, 3.6], [1.6, 3.6]]) {
    A(new THREE.CylinderGeometry(0.07, 0.07, 0.75, 6), MAT.metalDark, x * 0.92, -1.3, z);
    for (const o of [-0.12, 0.12]) A(cylX(0.4, 0.2, 16), MAT.rubber, x + o * Math.sign(x), -1.65, z);
    A(cylX(0.18, 0.46, 8), MAT.metal, x, -1.65, z);
  }
  // raketnice na podvesníkoch
  for (const s of [-1, 1]) {
    A(new THREE.BoxGeometry(0.5, 0.12, 1.0), MAT.metalDark, s * 1.82, -0.55, -1.6);
    A(cylZ(0.3, 0.3, 1.7, 12), MAT.olive, s * 2.1, -0.75, -1.6);
    A(new THREE.CircleGeometry(0.28, 12), MAT.intake, s * 2.1, -0.75, -2.46, 0, Math.PI, 0);
  }
  // antény a maják
  A(new THREE.BoxGeometry(0.05, 0.4, 0.3), MAT.metalDark, 0, 1.6, -2.0, -0.3);
  A(new THREE.BoxGeometry(0.05, 0.3, 0.25), MAT.metalDark, 0, 1.55, 2.0, -0.3);
  A(new THREE.SphereGeometry(0.1, 8, 6), MAT.lightRed, 0, 3.67, 6.4);
  for (const s of [-1, 1]) A(new THREE.SphereGeometry(0.08, 6, 4), s < 0 ? MAT.lightRed : MAT.lightGreen, s * 1.95, -0.85, -0.6);
  // označenie
  const hMat = decalMat(textTex(256, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#1c2418'; c.font = 'bold 44px Arial'; c.textAlign = 'center'; c.fillText('ARMÁDA · 07', w / 2, 46); }));
  for (const s of [-1, 1]) A(new THREE.PlaneGeometry(2.4, 0.6), hMat, s * 1.386, -0.55, 2.5, 0, s * Math.PI / 2, 0);
  // rotory
  this.addRotor(0, 2.65, -5.0, 1, 7.6, 3);
  this.addRotor(0, 3.95, 5.3, -1, 7.6, 3);
  // Rám, bubon a dvojica vodiacich valčekov navijaka pod podlahou.
  A(new THREE.BoxGeometry(1.05,.14,.83),MAT.metalDark,0,-1.30,0);
  A(cylX(.17,.61,20), MAT.metal,0,-1.45,0);
  for(const s of [-1,1]) {
    A(cylX(.21,.08,16),MAT.yellow,s*.34,-1.45,0);
    A(cylX(.052,.51,12),MAT.metalDark,0,-1.63,s*.092);
  }
  this.winchAttach = new THREE.Vector3(0, -1.65, 0);
  this.rocketPods = [new THREE.Vector3(-2.1, -0.75, -2.5), new THREE.Vector3(2.1, -0.75, -2.5)];
  this.seatOffset = new THREE.Vector3(0, 0.9, -6.3);
  mergeChildrenByMaterial(R);
  for (const r of this.rotors) mergeChildrenByMaterial(r.spin);
};
Helicopter.prototype.addRotor = function (x, y, z, dir, radius, blades) {
  const g = new THREE.Group(); g.position.set(x, y, z); this.root.add(g);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.45, 10), MAT.metalDark); hub.castShadow = true; g.add(hub);
  const spin = new THREE.Group(); g.add(spin);
  mkMesh(new THREE.CylinderGeometry(0.22, 0.22, 0.25, 8), MAT.metal, spin, 0, 0.3, 0);
  for (let i = 0; i < blades; i++) {
    const a = i / blades * Math.PI * 2;
    const cx = Math.sin(a), cz = Math.cos(a);
    // úchyt, list s miernym zošikmením, žltá špička
    mkMesh(new THREE.BoxGeometry(0.22, 0.14, 0.7), MAT.metalDark, spin, cx * 0.55, 0.05, cz * 0.55, 0, a, 0);
    mkMesh(new THREE.BoxGeometry(0.55, 0.05, radius - 1.2), MAT.rubber, spin, cx * (radius / 2 + 0.35), -0.02, cz * (radius / 2 + 0.35), 0, a, 0);
    mkMesh(new THREE.BoxGeometry(0.56, 0.055, 0.4), MAT.yellow, spin, cx * (radius - 0.05), -0.05, cz * (radius - 0.05), 0, a, 0);
  }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 40).rotateX(-Math.PI / 2), MAT.rotorBlur.clone());
  disc.material.opacity = 0; disc.material.userData.own = true; g.add(disc);
  this.rotors.push({ spin, disc, dir });
};

// Prístrojová doska sa vytvorí len pre auto, v ktorom sa vodič prepne do kabíny.
Car.prototype.dashboard=function(){
  if(this.dash)return this.dash;
  const panel=new THREE.Group(), wheel=new THREE.Group();
  this.root.add(panel);panel.add(wheel);
  const dark=new THREE.MeshStandardMaterial({color:0x161b22,emissive:0x11151c,roughness:.7});
  const rim=new THREE.MeshStandardMaterial({color:0x596572,metalness:.63,envMap:cityReflection(),roughness:.28});
  const led=new THREE.MeshBasicMaterial({color:0x61dfd5});
  for(const mat of [dark,rim,led])mat.userData.own=true;
  mkMesh(rbox(1.59,.18,.39,.044),dark,panel,0,.298,-.735);
  mkMesh(rbox(1.47,.009,.014,.003),led,panel,0,.323,-.536);
  mkMesh(rbox(.43,.136,.075,.026),dark,panel,-.338,.386,-.652);
  for(const x of [-.429,-.25]){
    mkMesh(new THREE.TorusGeometry(.046,.002,5,32),led,panel,x,.395,-.612);
    for(let i=0;i<9;i++){
      const a=i*Math.PI/6-Math.PI/6;
      mkMesh(new THREE.BoxGeometry(.002,.007,.002),led,panel,x+.037*Math.cos(a),.395+.037*Math.sin(a),-.611,0,0,a-Math.PI/2);
    }
  }
  mkMesh(rbox(1.48,.29,.12,.028),dark,panel,0,.125,-.537);
  for(const s of [-1,1]){
    mkMesh(rbox(.114,.32,1.81,.033),dark,panel,s*.735,.154,.18);
    mkMesh(rbox(.071,.018,1.33,.005),rim,panel,s*.677,.261,.23);
  }
  mkMesh(rbox(.303,.176,.059,.022),rim,panel,.1,.337,-.515);
  mkMesh(rbox(.28,.155,.018,.006),dark,panel,.1,.337,-.48);
  for(let i=0;i<5;i++)mkMesh(new THREE.BoxGeometry(.012,.035+.022*i,.006),led,panel,.017+i*.029,.298+.011*i,-.468);
  mergeChildrenByMaterial(panel,false);
  const needle=mkMesh(new THREE.BoxGeometry(.003,.035,.002).translate(0,.017,0),MAT.lightRed,panel,-.429,.395,-.609);
  const rpm=mkMesh(needle.geometry,MAT.lightRed,panel,-.25,.395,-.609);
  wheel.position.set(-.34,.321,-.386); wheel.rotation.x=-.19;
  mkMesh(new THREE.TorusGeometry(.156,.017,8,36),dark,wheel);
  mkMesh(rbox(.114,.077,.046,.017),dark,wheel,0,0,.011);
  for(let i=0;i<3;i++)mkMesh(new THREE.BoxGeometry(.024,.131,.017).translate(0,-.091,0),rim,wheel,0,0,0,0,0,[0,1.37,-1.37][i]);
  mkMesh(new THREE.TorusGeometry(.026,.004,5,16),rim,wheel,0,0,.037);
  mergeChildrenByMaterial(wheel,false);
  panel.traverse(o=>{if(o.isMesh)o.userData.origMat=o.material;});
  return this.dash={panel,wheel,needle,rpm};
};
