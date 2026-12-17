// Jedna geometria na vzhľad, samostatná kostra pre každého chodca.
const people=[];
let selectedLook=0;
async function loadPeople(){
  const loader=new THREE.TextureLoader();
  if(PEOPLE_DATA.some(([name],i)=>HAND_PROFILES[i]?.name!==name))throw Error('Chybná postupnosť profilov rúk');
  await Promise.all(PEOPLE_DATA.map(async([name,count,groups,encoded],id)=>{
    const bytes=decodeBytes(encoded);
    const raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const view=new DataView(raw),pos=[],uv=[],ids=[],weights=[],geo=new THREE.BufferGeometry();
    for(let i=0;i<count*13;i+=13){
      for(let j=0;j<5;j++) (j<3?pos:uv).push(view.getInt16(i+2*j,true)/10000);
      // Váhu pôvodnej panvy rozdeľ plynulo cez pás na hrudník.
      const a=view.getUint8(i+10),b=view.getUint8(i+11),f=view.getUint8(i+12)/255;
      const waist=THREE.MathUtils.smoothstep(pos[pos.length-2],.91,1.26);
      const chestA=a===0?(1-f)*waist:0,chestB=b===0?f*waist:0;
      ids.push(a,b,10,0);weights.push(1-f-chestA,f-chestB,chestA+chestB,0);
    }
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(ids,4));
    geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array(raw.slice(count*13)),1));
    geo.computeVertexNormals();geo.userData.shared=true;
    let offset=0;
    const mats=await Promise.all(groups.map(async([key,size,img],i)=>{
      geo.addGroup(offset,size,i);offset+=size;
      const map=img?await loader.loadAsync('data:image/webp;base64,'+img):null;
      if(map){map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;}
      return new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:map?0x8097b8:0x101010,emissiveIntensity:.75,color:map?0xffffff:0x493932,roughness:.78,side:THREE.DoubleSide,
        alphaTest:/hair|berd/.test(key)?.38:0});
    }));
    people[id]={name,geo,mats};
  }));
  if(!CITY_HOST)try {selectedLook=validLook(Number(localStorage.getItem('piescany-look')));} catch{}
}
function validLook(id){return Number.isInteger(id)&&id>=0&&id<people.length?id:0;}
function humanMesh(id,legs=false){
  const asset=people[id], bones=Array.from({length:11},()=>new THREE.Bone());
  // V prvej osobe posuň pás za spodný okraj záberu. Chodidlá ostanú pri zemi.
  if(legs&&!asset.legMats)asset.legMats=asset.mats.map(source=>{
    const mat=new THREE.MeshBasicMaterial({map:source.map,color:0x909db7,side:THREE.DoubleSide});
    mat.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <skinning_vertex>',
        '#include <skinning_vertex>\n transformed.z += .10 + .56 * smoothstep(.40,1.0,position.y);');
    };
    return mat;
  });
  const mesh=new THREE.SkinnedMesh(legs?legGeometry(asset):asset.geo,legs?asset.legMats:asset.mats);
  mesh.add(bones[0]);bones[0].add(bones[10]);bones[10].position.y=.99;
  for(const [i,s] of [[1,-1],[5,1]]){
    bones[0].add(bones[i]);bones[10].add(bones[i+2]);
    bones[i].position.set(s*.108,.946,0);
    bones[i].add(bones[i+1]);bones[i+1].position.set(0,-.445,0);
    bones[i+2].position.set(s*.19,.496,0);
    bones[i+2].add(bones[i+3]);bones[i+3].position.set(s*.158,-.252,0);
  }
  bones[10].add(bones[9]);bones[9].position.y=.55;
  mesh.bind(new THREE.Skeleton(bones));
  mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.92,0),1.44);mesh.castShadow=!legs;mesh.receiveShadow=true;
  mesh.userData.look=id;stridePose(mesh,0,0);
  return mesh;
}
function legGeometry(asset){
  if(asset.legs)return asset.legs;
  const g=asset.geo,part=new THREE.BufferGeometry(),indices=[];
  for(const [key,a] of Object.entries(g.attributes))part.setAttribute(key,a);
  for(const group of g.groups){
    const start=indices.length;
    for(let i=group.start;i<group.start+group.count;i+=3){
      const tri=g.index.array.subarray(i,i+3);
      if(tri.every(j=>g.attributes.position.getY(j)<1.02 && Math.abs(g.attributes.position.getX(j))<.32))indices.push(...tri);
    }
    if(indices.length>start)part.addGroup(start,indices.length-start,group.materialIndex);
  }
  part.setIndex(indices);part.userData.shared=true;
  return asset.legs=part;
}
function stridePose(mesh,phase,speed){
  const b=mesh.skeleton.bones,walk=Math.min(1,speed/2.5),run=THREE.MathUtils.smoothstep(speed,4.5,7.6);
  b[10].rotation.set(0,0,0);b[0].rotation.set(0,0,0);
  mesh.position.y=-.026*walk*Math.abs(Math.cos(phase));
  for(const [i,s] of [[1,-1],[5,1]]){
    const swing=s*Math.sin(phase),lift=Math.max(0,s*Math.cos(phase));
    b[i].rotation.x=walk*(swing*(.49+.32*run)+lift*.22);
    b[i+1].rotation.x=-walk*(.08+lift*(.54+.68*run));
    b[i+2].rotation.set(-swing*walk*(.41+.36*run)-.08,0,-s*.44);
    b[i+3].rotation.x=.17+walk*(.18+.86*run);
  }
  b[9].rotation.y=.06*Math.sin(phase*.5);
}
function dress(m,id){
  if(m.skin?.userData.look===id)return;
  if(m.skin){m.skin.skeleton.dispose();m.root.remove(m.skin);}
  else m.root.traverse(o=>{if(o.isMesh)o.visible=false;});
  m.skin=humanMesh(id);m.root.add(m.skin);
}
const recentLooks=[];
function neighbourhoodLook(x,z){
  const scores=people.map(()=>Math.random());
  recentLooks.forEach((p,i)=>{
    const age=recentLooks.length-i;
    scores[p.id]+=(age<=5?100:0)+40/(1+Math.hypot(p.x-x,p.z-z))/Math.sqrt(age);
  });
  for(const list of [game.civilians,game.soldiers]){
    for(const npc of list||[]){
      if(!npc.model?.skin || npc.dead)continue;
      const pos=npc.body.position,d=Math.hypot(game.world.absX(pos.x)-x,game.world.absZ(pos.z)-z);
      if(d<45)scores[npc.model.skin.userData.look]+=200/(1+d);
    }
  }
  const id=scores.indexOf(Math.min(...scores));
  recentLooks.push({x,z,id});if(recentLooks.length>64)recentLooks.shift();
  return id;
}

const streetNames=['Šaňo Šľapka','Rišo Balič','Fero Bez Bločku','Dano Bahňák','Mišo Poldeci',
  'Osmička z Kocky','Céčko z Teplickej','Kika Kúpeľná','Laco Lehátko','Tóno Termál',
  'Pišta z Priora','Paťo Po Záverečnej','Dedo Barlička','Rudo Od Váhu'];
function mountPeople(){
  const panel=document.getElementById('casting');
  const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(34,.8,.01,10);
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
  renderer.setSize(480,600,false);
  document.getElementById('portrait').replaceChildren(renderer.domElement);
  cam.position.set(.56,1,-3.22);cam.lookAt(0,.92,0);
  const key=new THREE.DirectionalLight(0xffeed9,2.4),rim=new THREE.DirectionalLight(0xb7dcff,3);
  key.position.set(3,4,-4);rim.position.set(-2,3,2);
  scene.add(key,rim,new THREE.HemisphereLight(0xfffaff,0xaaaacc,1.8));
  let model;
  function show(step){
    if(model){scene.remove(model);model.skeleton.dispose();}
    selectedLook=(selectedLook+step+people.length)%people.length;
    if(!CITY_HOST)try{localStorage.setItem('piescany-look',String(selectedLook));}catch{}
    model=humanMesh(selectedLook);scene.add(model);
    panel.querySelector('span').textContent=String(selectedLook+1).padStart(2,'0')+' / '+people.length;
    panel.querySelector('strong').textContent=streetNames[selectedLook];
    renderer.render(scene,cam);
  }
  panel.querySelectorAll('button').forEach((btn,i)=>{btn.disabled=false;btn.onclick=()=>show(i?1:-1);});
  function restore(){
    if(CITY_HOST?.save?.look!=null)selectedLook=validLook(CITY_HOST.save.look);
    show(0);
  }
  window.addEventListener('city-login',restore);
  restore();
  window.addEventListener('city-enter',()=>{
    window.removeEventListener('city-login',restore);
    model.skeleton.dispose();renderer.dispose();panel.remove();
  },{once:true});
}

// Pri prázdnych rukách je krok spoločný pre pohľad na ruky aj pre chodidlá vo svete.
function freeStep(g,V,p,dt,active){
  if(V.feet)V.feet.visible=active;
  if(!active)return;
  if(!V.feet || V.look!==selectedLook){
    if(V.feet){V.legs.skeleton.dispose();g.scene.remove(V.feet);}
    V.look=selectedLook;V.feet=new THREE.Group();V.legs=humanMesh(selectedLook,true);
    V.feet.add(V.legs);g.scene.add(V.feet);V.step=V.pace=0;
  }
  const speed=p.grounded?Math.hypot(p.body.velocity.x,p.body.velocity.z):0;
  V.pace=smooth(V.pace,speed,10,dt);
  V.step+=dt*Math.min(15,V.pace*2.35);
  V.feet.position.copy(p.renderPos);V.feet.position.y-=.9;
  V.feet.rotation.y=g.cameraRig.yaw;
  stridePose(V.legs,V.step,V.pace);
}

// Rovnaká fáza úderu ako na kamere hráča. Váha ide z bokov do ramena.
function strikePose(mesh,side,t){
  const b=mesh.skeleton.bones,{hit,guard,twist,wind}=HANDS.beat(t);
  const front=side>0?7:3,other=side>0?3:7;
  b[0].rotation.y=side*.19*twist;
  b[10].rotation.set(-.16*hit,side*.37*twist,side*.09*wind);
  b[9].rotation.y-=side*.39*twist;
  b[front].rotation.x+=.51*guard+1.02*hit-.34*wind;
  b[front+1].rotation.x+=1.38*(guard-hit);
  b[other].rotation.x+=.48*guard;b[other+1].rotation.x+=1.53*guard;
  b[side>0?1:5].rotation.x+=.23*twist;
  b[side>0?6:2].rotation.x-=.19*guard;
  mesh.position.y-=.036*guard;
}
