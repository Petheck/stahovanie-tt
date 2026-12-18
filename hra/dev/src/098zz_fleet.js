// Poradie zodpovedá FLEET_DATA a ID v multiplayeri. Referenčné verzie,
// približné kg, 0–100 s, km/h, predný podiel pohonu, brzdy m/s², grip, riadenie, CdA.
const FLEET = [
  ['Porsche Cayman GT4', 1340,4.4,295,0,11.3,1.90,11.4,.69],
  ['Audi A7 55 TFSI', 1815,5.3,250,.4,10.2,1.64,9.7,.62],
  ['Audi RS Q8', 2315,3.8,250,.4,10.5,1.69,9.3,.96],
  ['Corvette C7 Stingray', 1539,4.2,290,0,11.1,1.85,11,.68],
  ['Mercedes-AMG S 63 4MATIC+', 2070,3.5,250,.33,10.4,1.71,9.8,.66],
  ['Nissan GT-R Nismo', 1703,2.8,315,.4,11.5,1.98,11.1,.60],
  ['Audi R8 V10 plus', 1580,3.2,330,.3,11.4,1.94,11.5,.71],
  ['Range Rover Sport SDV6', 2178,7.3,209,.5,9.4,1.51,8.7,1.02],
  ['Škoda Octavia RS', 1480,6.4,250,1,10.1,1.62,10,.63]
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
      return {part:g.part,type:g.type,position,color,index};
    });
  });
}
async function fleetWorker({data}){
  const result=await decodeFleet(data),buffers=[];
  for(const parts of result)for(const {position,color,index} of parts){
    buffers.push(position.buffer,index.buffer);
    if(color)buffers.push(color.buffer);
  }
  self.postMessage(result,buffers);
}
async function prepareFleet(){
  const data={
    models:FLEET_DATA.flatMap(row=>row.slice(2)),
    colors:[0xffffff,0x19191b,0x999fa6,0x243344,0xb50c13,0xe2edff,0x222326].map(c=>new THREE.Color(c).toArray())
  };
  let result,worker,url,timer;
  try{
    const code=[fleetDecoder,fleetFallback,decodeBytes,decodeFleet,fleetWorker].map(fn=>fn.toString()).join('\n');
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
  for(const parts of result)fleetGeometry.push(parts.map(({part,type,position,color,index})=>{
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(position,3));
    if(color)geo.setAttribute('color',new THREE.BufferAttribute(color,3));
    geo.setIndex(new THREE.BufferAttribute(index,1));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    geo.userData.shared=true;
    return {part,type,geo};
  }));
}
const fleetGeometry=[];
function fleetParts(id,lod){return fleetGeometry[id*2+lod];}
let fleetTrim,fleetGlass;
function buildFleetCar(car,s){
  car.name=s.name;car.wheelR=s.radius;car.hookY=s.height-s.base;
  car.gripF=s.grip;car.gripR=s.grip+(s.front===1?.06:-.04);car.rearGrip=car.gripR;
  car.steerK=s.steer;car.rollBase=s.height*.16;car.cdA=s.drag;
  car.finalDrive=6100*2*Math.PI*s.radius/(60*.82*s.top);
  const [color,metalness]=CAR_PAINTS[car.paintIdx];
  const opts={envMap:cityReflection(),side:THREE.DoubleSide};
  car.paint=new THREE.MeshStandardMaterial({...opts,color,metalness,roughness:.22,envMapIntensity:1.55});
  car.paint.userData.own=true;
  fleetTrim ||= new THREE.MeshStandardMaterial({...opts,vertexColors:true,metalness:.36,roughness:.39});
  fleetGlass ||= new THREE.MeshStandardMaterial({...opts,color:0x1e2b37,roughness:.11,metalness:.58,envMapIntensity:1.65});
  const materials={paint:car.paint,glass:fleetGlass,trim:fleetTrim};
  car.chassisGroup=new THREE.Group();car.farModel=new THREE.Group();
  car.farModel.visible=false;
  car.wheelMeshes=s.wheels.map(([x,z,r])=>{
    const wheel=new THREE.Group();wheel.position.set(x,r-s.base,z);return wheel;
  });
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
