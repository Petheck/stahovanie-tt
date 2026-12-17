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

// Každý blok má dva bajty (časť, materiál), počty vrcholov a indexov
// uint32 LE, XYZ int16 v 1/3000 m, potom trojuholníky uint16.
const fleetGeometry=new Map();
function fleetParts(id,lod){
  const key=id*2+lod;
  if(fleetGeometry.has(key)) return fleetGeometry.get(key);
  const bytes=Uint8Array.from(atob(FLEET_DATA[id][2+lod]),c=>c.charCodeAt(0));
  const view=new DataView(bytes.buffer), groups=new Map();
  const colors=[0xffffff,0x19191b,0x999fa6,0x243344,0xb50c13,0xe2edff,0x222326].map(c=>new THREE.Color(c));
  for(let off=0;off<bytes.length;){
    const part=bytes[off], role=bytes[off+1], n=view.getUint32(off+2,true), count=view.getUint32(off+6,true);
    off+=10;
    const type=role===0?'paint':role===3&&!lod?'glass':'trim';
    const group=part+type;
    if(!groups.has(group)) groups.set(group,{part,type,p:[],c:[],idx:[]});
    const {p,c,idx}=groups.get(group), base=p.length/3, tint=colors[role];
    for(let i=0;i<n;i++,off+=6){
      p.push(view.getInt16(off,true)/3000,view.getInt16(off+2,true)/3000,view.getInt16(off+4,true)/3000);
      if(type==='trim') c.push(tint.r,tint.g,tint.b);
    }
    for(let i=0;i<count;i++,off+=2)idx.push(base+view.getUint16(off,true));
  }
  const parts=Array.from(groups.values(),({part,type,p,c,idx})=>{
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    if(c.length)geo.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
    geo.setIndex(idx);geo.computeVertexNormals();geo.userData.shared=true;
    return {part,type,geo};
  });
  fleetGeometry.set(key,parts);
  return parts;
}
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
