// Spoločná geometria podvozka, ráfikov a pneumatík. Súradnice sú v metroch,
// os X smeruje doprava, -Z dopredu. Jedna dávka s farbami vrcholov na koleso.
class MotorGeometry {
  constructor() {
    this.p=[]; this.n=[]; this.c=[]; this.i=[];
    this.tint=new THREE.Color();
  }
  add(g,color) {
    const k=this.p.length/3, a=g.attributes;
    this.tint.setHex(color);
    for(let i=0;i<a.position.count;i++) {
      this.p.push(a.position.getX(i),a.position.getY(i),a.position.getZ(i));
      this.n.push(a.normal.getX(i),a.normal.getY(i),a.normal.getZ(i));
      this.tint.toArray(this.c,this.c.length);
    }
    for(const j of g.index.array)this.i.push(k+j);
  }
  box(x,y,z,w,h,d,color,angle=0) {
    this.add(new THREE.BoxGeometry(w,h,d).rotateX(angle).translate(x,y,z),color);
  }
  pipe(a,b,r,color,sides=10) {
    const v=new THREE.Vector3(...a),d=new THREE.Vector3(...b).sub(v);
    const tube=new THREE.CylinderGeometry(r,r,d.length(),sides);
    tube.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));
    tube.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
    this.add(tube,color);
  }
  finish(base) {
    if(base){
      const offset=this.p.length/3;
      for(const v of base.attributes.position.array)this.p.push(v);
      for(const v of base.attributes.normal.array)this.n.push(v);
      for(const v of base.attributes.color.array)this.c.push(v);
      for(const j of base.index.array)this.i.push(offset+j);
    }
    const geo=new THREE.BufferGeometry();
    for(const [name,data] of [['position',this.p],['normal',this.n],['color',this.c]])
      geo.setAttribute(name,new THREE.Float32BufferAttribute(data,3));
    geo.setIndex(this.i);
    geo.computeBoundingSphere();
    geo.userData.shared=true;
    return geo;
  }
}

// Polovičná šírka behúňa, pomer disku, ramená, rozvidlenie a povrch.
const MOTOR_RIMS = [
  [.126,.745,5,true,0xbec5ce], [.117,.74,5,true,0x939ca7],
  [.14,.715,5,true,0x686f7b], [.13,.715,5,false,0xb5b9c3],
  [.124,.75,12,false,0xa0a5ad], [.134,.72,6,false,0x727987],
  [.113,.76,5,true,0xb1b5b9], [.135,.68,7,true,0x939aa4],
  [.113,.71,5,false,0xb6b9bf], [.115,.71,10,false,0x999fa9],
  [.162,.54,6,false,0x64695e]
];
function motorWheel(id,r,side,back,compact=false) {
  const [width,ratio,arms,fork,alloy]=MOTOR_RIMS[id];
  const w=width+(back && [0,3,5,6].includes(id)?.012:0), rim=r*ratio;
  const g=new MotorGeometry(), tire=0x202126, steel=0x555962;
  // Uzavretý prierez aj zo strany nápravy. Drážky tvoria prstence v behúni.
  function lathe(profile,color) {
    const points=profile.map(([x,y])=>new THREE.Vector2(y,x));
    g.add(new THREE.LatheGeometry(points,compact?20:36).rotateZ(-Math.PI/2),color);
  }
  const tread=[[-w*.92,rim*.985],[-w,rim+.03],[-w*.98,r-.026],[-w*.90,r-.007],[-w*.79,r]];
  if(!compact)for(const s of [-.48,0,.48])tread.push([w*s-.006,r],[w*s-.004,r-.007],[w*s+.004,r-.007],[w*s+.006,r]);
  tread.push([w*.79,r],[w*.90,r-.007],[w*.98,r-.026],[w,rim+.03],[w*.92,rim*.985],tread[0]);
  lathe(tread,tire);
  lathe([[-w*.94,rim],[-w*.9,rim-.019],[w*.91,rim-.019],[w*.93,rim]],0x303239);
  lathe([[w*.86,rim+.004],[w*.98,rim+.003],[w*.98,rim-.007],[w*.88,rim-.019]],alloy);
  const disc=(x,rad,depth,col,n=32)=>g.add(new THREE.CylinderGeometry(rad,rad,depth,n).rotateZ(Math.PI/2).translate(x,0,0),col);
  if(compact){
    disc(-w*.22,rim*.84,.03,steel,16);
    disc(w*.28,.062,w,0x67696e,10);
  }else{
    disc(-w*.26,rim*.82,.023,steel);
    disc(-w*.17,rim*.47,.017,0x33363e);
    disc(-.016,.071,w*1.6,0x36383e,20);
    disc(w*.65,.063,.028,alloy,20);
    disc(w*.81,.032,.009,0x242931,16);
    disc(w*.86,.019,.005,alloy,12);
    for(let i=0;i<5;i++){
      const a=2*Math.PI*i/5;
      g.add(new THREE.CylinderGeometry(.008,.008,.01,6).rotateZ(Math.PI/2).translate(w*.8,.047,0).rotateX(a),0x282932);
    }
  }
  // Spád od náboja k lemu a skosený svetlý okraj každého lúča.
  for(let j=0;j<arms;j++)for(const branch of (fork?[-1,1]:[0])){
    const angle=j*2*Math.PI/arms;
    const thickness=fork?.021:arms>8?.019:.042;
    const length=rim-.053, twist=branch*.18+(id===8?.21:0);
    const spoke=new THREE.BoxGeometry(.032,length,thickness);
    const p=spoke.attributes.position;
    for(let k=0;k<p.count;k++){
      const end=p.getY(k)>0?1:0;
      p.setXYZ(k,p.getX(k)+w*(.61+.23*end),p.getY(k)+length*.5+.054,
        p.getZ(k)*(end?1:1.28)+twist*length*end);
    }
    spoke.computeVertexNormals();
    g.add(spoke.rotateX(angle),alloy);
  }
  const geom=g.finish();
  if(side<0){
    geom.rotateY(Math.PI);
  }
  return geom;
}

function motorFloor(spec,baseGeo) {
  const g=new MotorGeometry(),{wheels,length,id}=spec;
  const f=wheels[1][1],b=wheels[3][1], axle=(f+b)/2;
  const h=[.165,.188,.245,.176,.173,.178,.14,.275,.211,.24,.43][id];
  const half=Math.min(wheels[1][0],wheels[3][0]);
  const dark=0x24272b,cover=0x404349,metal=0x64676b,pipe=0x77736b;
  // Stredový kryt a samostatné prahy medzi výrezmi blatníkov.
  const span=length-.65, inner=half-.175;
  g.box(0,h+.098,0,inner*2,.18,span,dark);
  if(id===10)g.box(0,h+.26,axle,1.1,.28,span,dark);
  const gap=b-f-wheels[1][2]-wheels[3][2]-.16;
  for(const side of [-1,1]){
    g.box(side*(half-.065),h+.102,axle,.284,.174,gap,dark);
    g.box(side*(half+.023),h+.028,axle,.058,.046,gap,cover);
    g.box(side*.32,h+.003,axle,.365,.035,gap,cover);
    for(const z of [f,b]){
      const r=wheels[z===f?1:3][2]+.055;
      // Výplň podbehu a vnútorná stena za kolesom.
      const depth=.26;
      g.add(new THREE.CylinderGeometry(r,r,depth,20,1,true,0,Math.PI)
        .rotateZ(Math.PI/2).translate(side*(half-.065),r-.055,z),0x15181c);
      g.box(side*(inner-.02),h+.215,z,.052,.42,r*2,dark);
      g.pipe([0,h+.109,z],[side*(half-.058),r-.055,z],.05,metal);
      for(const dz of [-1,1])
        g.pipe([side*.31,h+.034,z+.25*dz],[side*(half-.09),r-.114,z],.032,cover);
    }
    for(let j=0;j<5;j++)g.box(side*.31,h-.016,axle+(j-2)*gap/5,.30,.012,.024,dark);
    for(const dir of [-1,1]){
      const z=dir<0?f:b, edge=length*.5-.43;
      const sz=edge-Math.abs(z)-wheels[dir<0?1:3][2]-.08;
      if(sz>0)g.box(side*(half-.135),h+.1,dir*(edge-sz*.5),.14,.11,sz,dark);
    }
  }
  for(const z of [f,b]){
    g.box(0,h+.01,z,inner*1.83,.083,.46,cover);
    g.box(0,h,z,.29,.12,.32,metal);
    for(const dz of [-.29,.29])g.box(0,h+.002,z+dz,inner*1.92,.048,.075,0x42464b);
  }
  // Tepelný štít, vedenie a koncový tlmič. Všetko končí vnútri obrysu nárazníka.
  g.box(0,h+.006,axle,.26,.034,gap,metal);
  g.pipe([0,h-.024,f+.25],[0,h-.024,b-.35],.036,pipe);
  g.pipe([0,h-.024,b-.35],[.27,h-.024,b+.17],.036,pipe);
  g.box(.18,h-.008,b+.295,.52,.085,.29,metal);
  if(id<MOTOR_GRILLES.length){
    // Štyri koncovky C7. Pôvodný export má plné chrómové plochy.
    if(id===3)for(const x of [-.176,-.060,.060,.176]){
      const z=length*.5-(Math.abs(x)>.1?.05:.04);
      g.add(new THREE.CylinderGeometry(.056,.056,.046,24).rotateX(Math.PI/2).translate(x,.345,z-.023),0x929599);
      g.add(new THREE.CircleGeometry(.047,24).translate(x,.345,z+.001),0x0c0e10);
    }
    if(id===4)g.box(0,.84,length*.5-.12,.556,.045,.045,0x44484e);
    motorGrille(g,spec,MOTOR_GRILLES[id]);
    // Bočné nasávanie v nárazníkoch 718 a Range Rovera.
    for(const side of [-1,1]){
      if(id===0)motorGrille(g,spec,[[30,13,27,29],[46,14,24,26]],side*63,8);
      if(id===7)motorGrille(g,spec,[[44,9,23,21],[65,11,24,22]],side*73,6);
    }
    motorPlates(g,spec);
  }
  motorLenses(spec,g);
  return g.finish(baseGeo);
}

// Profily svietidiel zmerané na jednotlivých karosériách v cm. Vnútorný
// a vonkajší okraj, výšky stredu, hrúbka, prehnutie v troch bodoch a sklon.
const MOTOR_LENSES = [
  [[49,75,63,69,11,31,41,52,1.55], [47,80,74,78,10,16,25,48,.65]],
  [[49,86,69,74,9,13,23,42,.88],   [35,80,84,84.5,8,7,10.5,27,-.26]],
  [[50,89,90,94,10,15,29,53,.86],  [38,85,110,106,10,11,18,33,.52]],
  [[56,81,62,76,10,21,35,55,1.45],  [33,76,85,86,9,4,9,17,.5]],
  [[56,86,67,73,12,11,20,40,.95],  [55,82,78,85,15,13,20,33,.52]],
  [[55,84,64,73,9,21,36,47,1.24],  [40,79,84,84,15,10,16,24,.42]],
  [[50,84,55,61,7,21,33,56,1.42],  [42,81,68,71,8,10,15,30,.4]],
  [[49,85,98,100,12,18,24,44,.91], [59,79,107,108,18,9,15,28,.28]],
  [[46,83,66,71,10,12,22,43,.66],  [38,79,87,88,10,12,17,30,-.46]],
  [[34,79,81,81,11,-2.3,-2.3,-2.3,0],[34,79,85,85,11,-3,-3,-3,0]],
  [[50,70,128,128,19,-5,-5,-5,0],[55,69,141,141,8,-5,-5,-5,0]]
];

// Éra a typ svetiel sa líšia. Mriežka kopíruje zakrivenie čela aj pri pohľade zboku.
// Tmavá optika je v spoločnej geometrii auta, zapnuté diódy iba na riadenom aute.
function motorLenses(spec,housing) {
  const {id,length}=spec;
  const layers={head:new MotorGeometry(),tail:new MotorGeometry(),reverse:new MotorGeometry(),
    left:new MotorGeometry(),right:new MotorGeometry()};
  for(const side of [-1,1])for(const rear of [0,1]){
    const [x0,x1,y0,y1,height,d0,dm,d1,slope]=MOTOR_LENSES[id][rear];
    const dir=rear?1:-1, signal=side<0?layers.left:layers.right;
    const round=!rear && (id===0 || id===10);
    const roundTail=rear && id===5;
    const optic=rear?layers.tail:layers.head;
    function patch(batch,col,u0,u1,v0,v1,depth,oval=false){
      const p=[],ix=[],N=oval?24:16;
      for(let j=0;j<=N;j++){
        const t=j/N;
        const u=u0+t*(u1-u0);
        const taper=oval?Math.sqrt(Math.max(.001,1-(2*t-1)**2)):
          Math.min(1,.48+8*t,.48+8*(1-t));
        for(const v of [v0,v1]){
          const dy=((v0+v1)*.5+(v-(v0+v1)*.5)*taper)*height;
          const inset=d0*(1-u)+d1*u+4*u*(1-u)*(dm-(d0+d1)*.5)+dy*slope;
          p.push(side*(x0+(x1-x0)*u)/100,(y0+(y1-y0)*u+dy)/100,dir*(length*.5+(depth-inset)/100));
        }
        const k=j*2;
        if(j)ix.push(k-2,k,k+1,k-2,k+1,k-1);
      }
      // Zapusti obvod krytu do karosérie, aby bočný pohľad neodhalil medzeru.
      if(depth===0){
        const edge=[],count=p.length/3;
        for(let j=0;j<count;j+=2)edge.push(j);
        for(let j=count-1;j>0;j-=2)edge.push(j);
        for(let j=0;j<count;j++)p.push(p[3*j],p[3*j+1],p[3*j+2]-dir*.05);
        for(let j=0;j<count;j++){
          const a=edge[j],b=edge[(j+1)%count];
          ix.push(a,a+count,b,b,a+count,b+count);
        }
      }
      const m=new THREE.BufferGeometry();
      m.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
      m.setIndex(ix);m.computeVertexNormals();
      batch.add(m,col);
    }
    const led=(u0,u1,v0,v1,oval=false)=>{
      patch(housing,rear?0xac111d:0x9ca8b7,u0,u1,v0,v1,.32,oval);
      patch(optic,0xffffff,u0,u1,v0,v1,.57,oval);
    };
    if(roundTail){
      for(const mid of [.21,.76]){
        patch(housing,0x33131a,mid-.21,mid+.21,-.54,.54,0,true);
        led(mid-.184,mid+.184,-.464,.464,true);
        patch(housing,0x4a1419,mid-.111,mid+.111,-.28,.28,.8,true);
      }
    }else{
      patch(housing,rear?0x590914:0x1b2532,0,1,-.5,.5,0,round);
      if(rear){
        led(.045,.94,.13,.34);
        led(id===7?.13:.26,.944,-.29,-.15);
        led(.85,.946,-.25,.25);
        if(id===4 || id===7)led(.23,.72,-.06,.046);
      }else if(id===0){
        for(const u of [.3,.7])for(const v of [-.18,.18])
          led(u-.087,u+.087,v-.108,v+.108,true);
      }else if(id===10){
        led(.14,.86,-.36,.36,true);
      }else if(id===3 || id===5){
        led(.12,.89,-.30,-.18);
        led(.24,.50,-.11,.29,true);
        led(.58,.75,-.10,.18,true);
      }else if(id===1 || id===2 || id===6){
        led(.055,.91,.235,.35);
        for(let j=0;j<5;j++)led(.12+j*.132,.221+j*.132,-.13,.09);
        led(.79,.90,-.27,.25);
      }else{
        led(.103,.87,.23,.365);
        for(const u of [.32,.61])led(u-.10,u+.10,-.27,.14,true);
        led(.81,.928,-.09,.32);
      }
    }
    patch(signal,0xffffff,.69,.92,-.406,-.267,.94);
    if(rear)patch(layers.reverse,0xffffff,.057,.287,-.314,-.106,1);
  }
  spec.lenses={};
  for(const key in layers)spec.lenses[key]=layers[key].finish();
}

function motorRig(car,spec) {
  const M=carLightMats(),rig=new THREE.Group(),optics=spec.lenses;
  const tailMat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,color:0xdf1020,toneMapped:false});
  tailMat.userData.own=true;
  const lamp=(geo,mat,visible)=>{
    const mesh=new THREE.Mesh(geo,mat);
    mesh.visible=visible;
    rig.add(mesh);
    return mesh;
  };
  lamp(optics.head,M.head,true);
  lamp(optics.tail,tailMat,true);
  const revs=[lamp(optics.reverse,M.rev,false)];
  const signals=[lamp(optics.left,M.amber,false),lamp(optics.right,M.amber,false)];
  rig.position.y=-spec.base;
  rig.visible=false;
  car.root.add(rig);
  return {rig,signals,tailMat,revs};
}

// Vlastné auto z telefónu a džíp používajú starší lokálny počiatok karosérie.
const motorChassisCache=new Map();
function legacyMotor(car){
  const jeep=car.variant==='jeep',id=jeep?10:9;
  if(!motorChassisCache.has(id)){
    const r=car.wheelR;
    const spec={id,length:jeep?4.4:4.6,base:jeep?.81:.716,
      wheels:[[-.86,-1.32,r],[.86,-1.32,r],[-.86,1.32,r],[.86,1.32,r]]};
    spec.floor=motorFloor(spec);
    spec.rims=[motorWheel(id,r,-1,false),motorWheel(id,r,1,false)];
    motorChassisCache.set(id,spec);
  }
  return motorChassisCache.get(id);
}
function motorTrim(){
  return fleetTrim ||= new THREE.MeshStandardMaterial({envMap:cityReflection(),side:THREE.DoubleSide,
    vertexColors:true,metalness:.36,roughness:.45,envMapIntensity:.85});
}

// Maska vypĺňa prázdny priestor medzi nárazníkom a kapotou. Každý riadok
// opisuje výšku, polšírku a hĺbku od prednej hrany v strede a na kraji (cm).
const MOTOR_GRILLES=[
  [[21,31,16,20],[34,28,14,18]],
  [[23,40,4,7],[56,56,2,9],[72,41,5,11]],
  [[38,45,2,6],[76,54,1,10],[89,43,5,11]],
  [[31,38,1,11],[43,46,1,12],[47,41,3,12]],
  [[44,34,-1,1],[68,47,3,8],[79,44,7,12]],
  [[23,48,5,9],[42,50,5,10],[63,34,4,9]],
  [[18,34,1,3],[43,41,1,8],[51,33,5,9]],
  [[87,44,10,14],[103,45,17,21]],
  [[53,31,2,5],[68,41,3,9],[71,38,5,10]]
];
function motorGrille(g,s,profile,offset=0,slope=0){
  const chrome=s.id===4;
  for(let i=1;i<profile.length;i++){
    const [y0,w0,c0,e0]=profile[i-1],[y1,w1,c1,e1]=profile[i];
    const rows=Math.max(2,Math.round((y1-y0)/(chrome?7:4)));
    function band(lo,hi,inset,color){
      const p=[],ix=[];
      for(let j=0;j<=12;j++){
        const u=(j-6)/6;
        for(const t of [lo,hi]){
          const mid=c0+(c1-c0)*t,edge=e0+(e1-e0)*t;
          p.push((offset+u*(w0+(w1-w0)*t))/100,(y0+(y1-y0)*t)/100,
            -s.length*.5+(mid+(edge-mid)*u*u+Math.sign(offset)*slope*u-inset)/100);
        }
        const k=2*j;
        if(j)ix.push(k-2,k+1,k,k-2,k-1,k+1);
      }
      const m=new THREE.BufferGeometry();
      m.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
      m.setIndex(ix);m.computeVertexNormals();
      g.add(m,color);
    }
    band(0,1,0,0x101217);
    for(let j=0;j<rows;j++)band((j+.15)/rows,(j+.36)/rows,.38,chrome?0xb7bdc2:0x41444a);
  }
}

// Obe tabuľky zdieľajú materiál a geometriu pre daný model, iba v blízkom LOD.
const MOTOR_PLATES=[
  [44,4,54,4],[46,0,73,8],[57,0,88,5],[40,0,54,0],[39,-1,79,8],
  [41,3,59,3],[33,-.5,53,6],[63,-.5,104,9],[44,-1,73,6]
];
function motorPlates(g,s){
  const p=[],uv=[],ix=[];
  const data=MOTOR_PLATES[s.id];
  for(let i=0;i<2;i++){
    const dir=i?1:-1,y=data[2*i]/100,z=dir*(s.length*.5-data[2*i+1]/100);
    g.box(0,y,z-dir*.033,.537,.123,.062,0x191c20);
    const n=p.length/3;
    for(const dy of [-1,1])for(const dx of [-1,1]){
      p.push(dx*dir*.26,y+dy*.055,z);
      uv.push(dx>0?1:0,dy>0?1:0);
    }
    ix.push(n,n+1,n+2,n+1,n+3,n+2);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(ix);
  geo.userData.shared=true;
  const mat=orionPlate(s.id);
  mat.color.setHex(0x90979e);
  s.plates=new THREE.Mesh(geo,mat);
}
