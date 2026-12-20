// Poradie zodpovedá FLEET_DATA a ID v multiplayeri. Referenčné verzie,
// približné kg, 0–100 s, km/h, predný podiel pohonu, brzdy m/s², grip, riadenie, CdA.
// Brzdy na mokrej vozovke vrátane nábehu pedála dávajú približne 22–23 m zo 100 km/h s brzdovým asistentom.
const FLEET = [
  ['Porsche Cayman GT4', 1340,4.4,295,0,9.9,1.90,11.4,.69],
  ['Audi A7 55 TFSI', 1815,5.3,250,.4,9.6,1.64,9.7,.62],
  ['Audi RS Q8', 2315,3.8,250,.4,9.7,1.69,9.3,.96],
  ['Corvette C7 Stingray', 1539,4.2,290,0,9.8,1.85,11,.68],
  ['Mercedes-AMG S 63 4MATIC+', 2070,3.5,250,.33,9.65,1.71,9.8,.66],
  ['Nissan GT-R Nismo', 1703,2.8,315,.4,10,1.98,11.1,.60],
  ['Audi R8 V10 plus', 1580,3.2,330,.3,9.95,1.94,11.5,.71],
  ['Range Rover Sport SDV6', 2178,7.3,209,.5,9.4,1.51,8.7,1.02],
  ['Škoda Octavia RS', 1480,6.4,250,1,9.55,1.62,10,.63]
].map(([name,mass,sprint,top,front,stop,grip,steer,drag],id)=>{
  const [[width,height,length],wheels] = FLEET_DATA[id];
  const radius=(wheels[0][2]+wheels[2][2])/2;
  return {id,name,mass,sprint,top:top/3.6,front,stop,grip,steer,drag,width,height,length,wheels,radius,base:radius+.348};
});

// Samostatné premiešané balíčky pre premávku a parkoviská.
const fleetPools=[[],[]], fleetLastPaint=[];
function streetCar(x,z,yaw,parked=false,respawn=false){
  const pool=fleetPools[+parked];
  if(!pool.length) pool.push(...FLEET.keys());
  const id=pool.splice(randInt(0,pool.length-1),1)[0];
  const paints=CAR_PAINTS.map((p,i)=>i).filter(i=>CAR_PAINTS[i][0]!==fleetLastPaint[id]);
  const paint=paints[randInt(0,paints.length-1)];
  fleetLastPaint[id]=CAR_PAINTS[paint][0];
  return new Car(x,z,yaw,respawn,'sedan',paint,id);
}

// Krivka ťahu s poklesom pri vyšších rýchlostiach, kalibrovaná na šprint.
// Odpory sa odpočítajú vo fixedUpdate aj pri jazde bez plynu.
function fleetForce(s,speed,reverse){
  const limit=reverse?13:s.top, v100=100/3.6;
  const launch=v100/s.sprint;
  const accel=reverse?3.9:launch*(1.16-.30*Math.min(1,speed/v100));
  const fade=reverse?speed/limit:Math.max(0,(speed-v100)/(limit-v100));
  const losses=.147+.01005*speed+.6*s.drag*speed*speed/s.mass;
  return (reverse?-1:1)*s.mass*(accel*Math.pow(Math.max(0,1-fade),1.15)+losses)*
    clamp((limit-speed)*2,0,1);
}

// Zjednodušené modely majú na jednej hrane často spoločné vrcholy kapoty
// a zvislej steny. Rozdeľ ostré zlomy, váž podľa uhla pri vrchole, aby dlhý
// trojuholník nestrhol odlesk cez celé dvere. Iba pri dekódovaní blízkeho LOD.
function fleetNormals(position,index,glass) {
  const size=position.length/3, p=[], n=[], out=index.length>65535?new Uint32Array(index.length):new Uint16Array(index.length);
  const buckets=Array.from({length:size},()=>[]);
  const limit=glass?.68:.72;
  function corner(a,b,c,x,y,z,area) {
    const k=a*3, px=position[k],py=position[k+1],pz=position[k+2];
    let group;
    for(const g of buckets[a]){
      if(g.x*x+g.y*y+g.z*z>limit){group=g;break;}
    }
    if(!group){
      group={x,y,z,offset:p.length};
      buckets[a].push(group);
      p.push(px,py,pz); n.push(0,0,0);
    }
    const dot=(position[b]-px)*(position[c]-px)+(position[b+1]-py)*(position[c+1]-py)+(position[b+2]-pz)*(position[c+2]-pz);
    const weight=Math.atan2(area,dot)*Math.sqrt(area);
    const t=group.offset;
    n[t]+=x*weight;n[t+1]+=y*weight;n[t+2]+=z*weight;
    return t/3;
  }
  let count=0;
  for(let i=0;i<index.length;i+=3){
    const a=3*index[i],b=3*index[i+1],c=3*index[i+2];
    const ux=position[b]-position[a],uy=position[b+1]-position[a+1],uz=position[b+2]-position[a+2];
    const vx=position[c]-position[a],vy=position[c+1]-position[a+1],vz=position[c+2]-position[a+2];
    let x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
    const area=Math.sqrt(x*x+y*y+z*z);
    if(area<1e-10)continue;
    x/=area;y/=area;z/=area;
    out[count++]=corner(a/3,b,c,x,y,z,area);
    out[count++]=corner(b/3,c,a,x,y,z,area);
    out[count++]=corner(c/3,a,b,x,y,z,area);
  }
  // Dvojité sklá majú dve protichodné vrstvy s rozdielnou trianguláciou.
  // Priemeruj aj susedné body rovnakej tabule do 12 cm. Normálu druhej
  // vrstvy pri sčítaní otoč. Poloha skla a ostré hrany rámov ostávajú.
  if(glass){
    const cells=new Map(), source=n.slice();
    const cell=i=>Math.floor(p[i]/.12)+128*Math.floor(p[i+1]/.12)+16384*Math.floor(p[i+2]/.12);
    for(let i=0;i<n.length;i+=3){
      const key=cell(i);
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push(i);
    }
    for(let i=0;i<n.length;i+=3){
      const key=cell(i), nx=source[i],ny=source[i+1],nz=source[i+2];
      const len=Math.hypot(nx,ny,nz);
      for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
        const entries=cells.get(key+x+128*y+16384*z);
        if(!entries)continue;
        for(const j of entries){
          if(i===j)continue;
          const dx=p[i]-p[j],dy=p[i+1]-p[j+1],dz=p[i+2]-p[j+2];
          const w=1-(dx*dx+dy*dy+dz*dz)/.0144;
          if(w<=0)continue;
          const a=source[j],b=source[j+1],c=source[j+2],dot=nx*a+ny*b+nz*c;
          if(dot*dot<.64*len*len*(a*a+b*b+c*c))continue;
          const f=w*w*Math.sign(dot);
          n[i]+=a*f;n[i+1]+=b*f;n[i+2]+=c*f;
        }
      }
    }
  }
  for(let i=0;i<n.length;i+=3){
    const d=Math.hypot(n[i],n[i+1],n[i+2]);
    n[i]/=d;n[i+1]/=d;n[i+2]/=d;
  }
  // Zjemni lokálne zlomy odlesku na zjednodušených paneloch. Filter
  // neprenáša normálu cez ostrú hranu ani nemení polohu vrcholov.
  const smooth=new Float32Array(n);
  for(let i=0;i<count;i++){
    const a=out[i]*3,b=out[i%3===2?i-2:i+1]*3;
    const dot=n[a]*n[b]+n[a+1]*n[b+1]+n[a+2]*n[b+2];
    if(dot<.85)continue;
    const x=p[a]-p[b],y=p[a+1]-p[b+1],z=p[a+2]-p[b+2];
    const w=2.4*(dot-.85)/(1+55*(x*x+y*y+z*z));
    for(let j=0;j<3;j++){
      smooth[a+j]+=w*n[b+j];
      smooth[b+j]+=w*n[a+j];
    }
  }
  for(let i=0;i<smooth.length;i+=3){
    const d=Math.hypot(smooth[i],smooth[i+1],smooth[i+2]);
    smooth[i]/=d;smooth[i+1]/=d;smooth[i+2]/=d;
  }
  return {position:new Float32Array(p),normal:smooth,index:out.subarray(0,count)};
}

// Jediný dekóder pre všetky karosérie, kolesá a obidve úrovne detailu.
// Worker pozná iba číselné dáta. Do hlavného vlákna odovzdá vlastníctvo polí.
async function decodeFleet({models,colors}){
  let codec;
  try{
    codec=fleetDecoder();
    if(!codec.supported)throw Error('WebAssembly');
    await codec.ready;
  }catch{
    codec=fleetFallback();
  }
  return models.map((blocks,key)=>{
    const groups=new Map();
    for(const [part,role,n,count,vertices,indices] of blocks){
      const type=role===0?'paint':role===3&&key%2===0?'glass':'trim';
      const id=part+type;
      if(!groups.has(id))groups.set(id,{part,type,blocks:[],size:0,count:0});
      const g=groups.get(id);
      g.blocks.push({role,n,count,vertices,indices});
      g.size+=n;
      g.count+=count;
    }
    return Array.from(groups.values(),g=>{
      const position=new Float32Array(g.size*3);
      const color=g.type==='trim'?new Float32Array(position.length):null;
      const index=g.size>65535?new Uint32Array(g.count):new Uint16Array(g.count);
      let base=0,offset=0;
      for(const {role,n,count,vertices,indices} of g.blocks){
        const xyz=new Int16Array(n*4),tri=new Uint16Array(count);
        codec.decodeVertexBuffer(new Uint8Array(xyz.buffer),n,8,decodeBytes(vertices));
        codec.decodeIndexBuffer(new Uint8Array(tri.buffer),count,2,decodeBytes(indices));
        for(let i=0;i<n;i++){
          const j=(base+i)*3;
          for(let a=0;a<3;a++)position[j+a]=xyz[4*i+a]/3000;
          if(color)color.set(colors[role],j);
        }
        for(const v of tri)index[offset++]=base+v;
        base+=n;
      }
      if(key%2===0 && !g.part && !color)
        return {part:g.part,type:g.type,...fleetNormals(position,index,g.type==='glass')};
      return {part:g.part,type:g.type,position,color,index};
    });
  });
}
async function fleetWorker({data}){
  const result=await decodeFleet(data),buffers=[];
  for(const parts of result)for(const {position,color,index,normal} of parts){
    buffers.push(position.buffer,index.buffer);
    if(normal)buffers.push(normal.buffer);
    if(color)buffers.push(color.buffer);
  }
  self.postMessage(result,buffers);
}
async function prepareFleet(){
  const data={
    // V diaľke sú kolesá súčasťou siluety. Detailné kolesá skladáme z profilu.
    models:FLEET_DATA.flatMap(row=>[row[2].filter(block=>block[0]===0),row[3]]),
    colors:[0xffffff,0x19191b,0x999fa6,0x243344,0xb50c13,0xe2edff,0x222326].map(c=>new THREE.Color(c).toArray())
  };
  let result,worker,url,timer;
  try{
    const code=[fleetDecoder,fleetFallback,decodeBytes,fleetNormals,decodeFleet,fleetWorker].map(fn=>fn.toString()).join('\n');
    url=URL.createObjectURL(new Blob([code,'\nonmessage=e=>fleetWorker(e).catch(err=>postMessage({error:String(err)}));'],{type:'text/javascript'}));
    worker=new Worker(url);
    result=await new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(Error('Meshopt timeout')),15000);
      worker.onerror=worker.onmessageerror=reject;
      worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data);
      worker.postMessage(data);
    });
  }catch(e){
    console.warn('Meshopt bez workera',e);
  }finally{
    clearTimeout(timer);
    worker?.terminate();
    if(url)URL.revokeObjectURL(url);
  }
  prepareFleet.worker=!!result;
  result ||= await decodeFleet(data);
  for(const row of FLEET_DATA)row.length=2;
  for(const parts of result)fleetGeometry.push(parts.map(({part,type,position,color,index,normal})=>{
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(position,3));
    if(color)geo.setAttribute('color',new THREE.BufferAttribute(color,3));
    geo.setIndex(new THREE.BufferAttribute(index,1));
    if(normal)geo.setAttribute('normal',new THREE.BufferAttribute(normal,3));
    else geo.computeVertexNormals();
    geo.computeBoundingSphere();
    geo.userData.shared=true;
    return {part,type,geo};
  }));
  for(const s of FLEET){
    const parts=fleetParts(s.id,0);
    const trim=parts.find(m=>m.type==='trim');
    trim.geo=motorFloor(s,trim.geo);
    s.rims=s.wheels.map(([x,z,r],i)=>motorWheel(s.id,r,Math.sign(x),i>=2));
    s.compactRims=s.wheels.map(([x,z,r],i)=>motorWheel(s.id,r,Math.sign(x),i>=2,true));
    s.rims.forEach((geo,i)=>parts.push({part:i+1,type:'trim',geo}));
  }
}
const fleetGeometry=[];
function fleetParts(id,lod){return fleetGeometry[id*2+lod];}
let fleetTrim,fleetGlass;
function buildFleetCar(car,s){
  car.name=s.name;car.wheelR=s.radius;car.hookY=s.height-s.base;
  car.gripF=s.grip*CAR_GRIP;car.gripR=(s.grip+(s.front===1?.06:-.04))*CAR_GRIP;car.rearGrip=car.gripR;
  car.steerK=s.steer;car.rollBase=s.height*.16;car.cdA=s.drag;
  car.finalDrive=6100*2*Math.PI*s.radius/(60*.82*s.top);
  const [color,metalness,roughness]=CAR_PAINTS[car.paintIdx];
  const opts={envMap:cityReflection(),side:THREE.DoubleSide};
  car.paint=new THREE.MeshStandardMaterial({...opts,color,metalness:Math.min(.62,metalness),roughness:Math.max(.31,roughness),envMapIntensity:1.17});
  car.paint.userData.own=true;
  fleetGlass ||= new THREE.MeshStandardMaterial({...opts,color:0x1e2b37,roughness:.18,metalness:.54,envMapIntensity:1.12});
  const materials={paint:car.paint,glass:fleetGlass,trim:motorTrim()};
  car.chassisGroup=new THREE.Group();car.farModel=new THREE.Group();
  car.farModel.visible=false;
  car.wheelMeshes=s.wheels.map(([x,z,r])=>{
    const wheel=new THREE.Group();wheel.position.set(x,r-s.base,z);return wheel;
  });
  car.chassisGroup.add(s.plates.clone());
  car.root.add(car.chassisGroup,car.farModel,...car.wheelMeshes);
  for(const lod of [0,1]){
    const body=lod?car.farModel:car.chassisGroup;
    body.position.y=-s.base;
    for(const {part,type,geo} of fleetParts(s.id,lod)){
      const mesh=new THREE.Mesh(geo,materials[type]);
      mesh.castShadow=!lod;mesh.receiveShadow=true;
      (part?car.wheelMeshes[part-1]:body).add(mesh);
    }
  }
}
