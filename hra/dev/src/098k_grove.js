// Adaptované modely stromov, listov, stebiel a skaly z príloh. Osi x,y,z v milimetroch.
function groveModels(){
  if (VEGT.models) return VEGT.models;
  const bytes = Uint8Array.from(atob(GROVE_DATA), c=>c.charCodeAt(0));
  const raw = new DataView(bytes.buffer);
  let offset = 0;
  const word = () => { const n=raw.getUint16(offset,true); offset+=2; return n; };
  const coord = () => { const n=raw.getInt16(offset,true); offset+=2; return n*.001; };
  const points = () => Array.from({length:word()},()=>new THREE.Vector3(coord(),coord(),coord()));
  const mesh = () => ({pts:points(),idx:Array.from({length:3*word()},word)});
  const trees=Array.from({length:3},()=>({leaves:points(),wood:mesh()}));
  const grass=[points(),points(),points()], stone=mesh();
  if (offset!==bytes.length) throw Error('Neplatné dáta vegetácie');
  return VEGT.models={trees,grass,stone};
}

function groveTree(o,index,seed){
  const {wood,leaves}=groveModels().trees[index];
  const rand=mulberry32(seed), bark=new VGB(), crown=new VGB();
  const sy=(o.cy+o.ch)/[6.42,6.41,7.95][index], sx=o.cr/[2.08,2.38,2.43][index];
  const scale=p=>new _vV(p.x*sx,p.y*sy,p.z*sx);
  for(const p of wood.pts){
    const v=scale(p), tone=.74+.25*Math.min(1,v.y);
    bark.vert(v.x,v.y-.018,v.z,0,1,0,.25+.238*Math.sin(p.x*7.7+p.z*4.1),v.y*.61,
      [tone,.92*tone,.83*tone]);
  }
  bark.idx.push(...wood.idx);
  // Korene zapustené pod povrch a rozšírenie päty kmeňa.
  for(let i=0;i<6;i++){
    const a=6.28*i/6+rand()*.63, l=(.29+rand()*.39)*sx;
    bark.tube([new _vV(0,.27,0), new _vV(Math.cos(a)*l*.41,.044,Math.sin(a)*l*.41),
      new _vV(Math.cos(a)*l,-.059,Math.sin(a)*l)],sx*.086,.016,5,0,[.72,.64,.58]);
  }
  // Jemné konce konárov medzi pôvodným drevom a zhlukmi lístia.
  const twigs=wood.pts.map(scale);
  for(let i=0;i<leaves.length;i+=33){
    const end=scale(leaves[i]);
    let start=null, best=1.85*1.85;
    for(const v of twigs){
      const d=v.distanceToSquared(end);
      if(v.y>.4 && v.y<=end.y+.16 && d<best){start=v;best=d;}
    }
    if(!start || best<.052) continue;
    const joint=start.clone().lerp(end,.58);
    joint.y+=.037+rand()*.16;
    bark.tube([start,joint,end],.028,.005,3,0,[.61,.56,.49]);
    twigs.push(joint,end);
  }
  const geo=bark.geo();
  geo.computeVertexNormals();
  // Zachovávame pôvodné polohy listov a členenie koruny na medzery medzi konármi.
  // Väčšie zhluky vnútri koruny a drobné vetvičky na koncoch.
  for(let i=0;i<leaves.length;i+=3){
    const a=scale(leaves[i]), b=scale(leaves[i+1]), c=scale(leaves[i+2]);
    const v=b.sub(a), w=c.sub(a), n=v.cross(w).normalize();
    const outward=new _vV(a.x/o.cr,(a.y-o.cy)/o.ch,a.z/o.cr);
    const depth=Math.min(1,outward.length()), angle=rand()*6.28;
    if(n.dot(outward)<0) n.negate();
    const face=n.addScaledVector(rndDir(rand),.58).normalize();
    const u=new _vV(Math.cos(angle),.22,Math.sin(angle)).cross(face).normalize();
    const axis=new _vV().crossVectors(u,face).normalize();
    const normal=outward.normalize().addScaledVector(face,.38).addScaledVector(UP,.56).normalize();
    const level=.33+.52*depth+.23*rand()+.12*normal.y;
    const colour=[o.tint[0]*level*(.88+.39*rand()),o.tint[1]*level,o.tint[2]*level*.93];
    if(i<1350){
      const size=(.156+rand()*.293)*Math.sqrt(sx*sy);
      crown.card(a,u.multiplyScalar(size),axis.multiplyScalar(size*(.6+.43*rand())),UV_CROWN[i%2],normal,colour);
    }
    if(i%6===0){
      // Dva protiľahlé listy so zahnutím okolo stredovej žilky.
      // Poloha a orientácia sú vzorkované z trojuholníkov pôvodného modelu.
      const along=axis.normalize().multiplyScalar(.071+.089*rand());
      const wide=u.normalize().multiplyScalar(.028+.027*rand());
      for(const side of [-1,1]){
        const mid=a.clone().addScaledVector(along,.56*side);
        const tip=a.clone().addScaledVector(along,side);
        tip.y-=.03;
        const id=crown.vc;
        for(const [p,f] of [[a,.52],[mid.clone().sub(wide),.88],[tip,1.],[mid.clone().add(wide),.68]]){
          const col=colour.map(x=>x*f);
          crown.vert(p.x,p.y,p.z,normal.x,normal.y,normal.z,-1,0,col);
        }
        crown.idx.push(id,id+1,id+2,id+2,id+3,id);
      }
    }
  }
  return {bark:geo,leaves:crown.geo()};
}

// Steblá v popredí majú korene, ohyb aj zúženú špičku. Ďalej ostávajú lacnejšie trsy.
function nearGrass(grass){
  const model=groveModels(), batch=new VGB(), rand=mulberry32(821);
  for(const blades of model.grass) for(let j=0;j<blades.length;j+=6){
    const x=(rand()-.5)*.49,z=(rand()-.5)*.49, id=batch.vc, h=.8+.68*rand();
    for(let i=0;i<6;i++){
      const p=blades[j+i], f=Math.floor(i/2)*.5;
      batch.vert(x+p.x*.72,p.y*h,z+p.z*.72,p.x*6,.83,p.z*6,rand(),f,[1,1,1]);
    }
    for(const n of [id,id+2]) batch.idx.push(n,n+1,n+2,n+1,n+3,n+2);
  }
  const mat=new THREE.MeshLambertMaterial({side:THREE.DoubleSide});
  mat.onBeforeCompile=sh=>{
    grass.common(sh); TERR.uniforms(sh);
    sh.vertexShader=sh.vertexShader.replace('#include <common>',`#include <common>
      attribute vec2 aG; varying vec3 vBlade;
      ${VEG_GLSL} ${TERR.GLSL}`)
    .replace('#include <begin_vertex>',`
      vec2 cell=floor((uCam.xz+uOrigin)*2.)+aG-13.;
      float phase=gh1(cell)*6.283185;
      vec2 p=cell*.5;
      mat2 rot=mat2(cos(phase),sin(phase),-sin(phase),cos(phase));
      vec2 origin=p+rot*position.xz;
      vec4 mask=vegMask(p);
      float green=smoothstep(.57,.94,mask.r);
      float cutoff=1.-smoothstep(3.9,6.1,distance(p-uOrigin,uCam.xz));
      float humus=gn(p*.63);
      float tall=(.69+humus*.94)*(1.+mask.b*.82-.23*mask.g);
      float growth=tall*green*cutoff;
      vec3 transformed=vec3(origin.x-uOrigin.x,terrH(p)+.009+position.y*growth,origin.y-uOrigin.y);
      transformed.xz+=vec2(.022,.016)*growth*uWind*uv.y*uv.y*sin(p.x*1.1+p.y*.47+uTime*2.28);
      if(growth<.01) transformed.y-=2.;
      float straw=smoothstep(.55,.88,gn(p*.27)+uv.x*.1);
      vBlade=mix(vec3(.087,.139,.043),vec3(.205,.153,.065),straw)*(.32+.94*uv.y)*(.74+uv.x*.46);
    `);
    softenFoliage(sh);
    sh.fragmentShader='varying vec3 vBlade;\n'+sh.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n diffuseColor.rgb*=vBlade;').replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vBlade*.045;');
  };
  const mesh=new THREE.Mesh(grass.inst(batch.geo(),27),mat);
  mesh.frustumCulled=false; mesh.receiveShadow=true; game.scene.add(mesh);
  return mesh;
}

// Pri kmeňoch sa zbiera lístie, miestami vystupujú zo zeme kamene.
// Výber používa už nájdené blízke stromy a jeden spoločný buffer.
function groveFloor(veg,want,ax,az) {
  if (!veg.floor) {
    const {pts,idx}=groveModels().stone;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pts.flatMap(p=>p.toArray()),3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const stone=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({roughness:.78,flatShading:true}),256);
    const leaves=new VGB(), rand=mulberry32(293);
    for(let i=0;i<36;i++){
      const angle=rand()*6.28, radius=.17+rand()*1.14, size=.028+rand()*.051, root=leaves.vc;
      const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius, a=rand()*6.28;
      const tone=[[.13,.061,.018],[.23,.145,.041],[.16,.128,.045],[.075,.045,.02]][i%4];
      for(const [u,v,h] of [[-.95,0,.03],[-.3,-.56,.11],[1,0,.19],[.04,.49,.11],[0,0,.28]]){
        leaves.vert(x+size*(u*Math.cos(a)-v*Math.sin(a)),size*h,z+size*(u*Math.sin(a)+v*Math.cos(a)),0,1,0,0,0,tone);
      }
      for(let j=0;j<4;j++) leaves.idx.push(root+j,root+4,root+(j+1)%4);
    }
    const litter=new THREE.InstancedMesh(leaves.geo(),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),160);
    for(const m of [stone,litter]){m.receiveShadow=true; m.count=0; m.frustumCulled=false; veg.group.add(m);}
    const shade=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),
      new THREE.MeshBasicMaterial({color:0x100b06,transparent:true,opacity:.68,depthWrite:false,
        map:canvasTex(64,(ctx,s)=>{
          const g=ctx.createRadialGradient(s/2,s/2,1,s/2,s/2,s/2);
          g.addColorStop(0,'#fff');g.addColorStop(.35,'#ffffff8c');g.addColorStop(1,'#ffffff00');
          ctx.fillStyle=g;ctx.fillRect(0,0,s,s);
        },{repeat:false})}),160);
    shade.count=0;shade.frustumCulled=false;veg.group.add(shade);
    veg.floor={stone,litter,shade};
  }
  const {stone,litter,shade}=veg.floor, items=veg.items;
  shade.count=stone.count=litter.count=0;
  if(game.settings.profile==='low') return;
  for(const [key,list] of want) for(const i of list){
    const x=items[i], z=items[i+1], y=TERR.hObj(x,z);
    if(Math.hypot(ax-x,az-z)>38 || Math.abs(y)>.009) continue;
    const r=pavementRandom(x,z), a=r()*6.28, size=.44+r()*.7;
    if(shade.count<160 && items[i+3]>0) {
      const span=size+items[i+3]*1.3;
      _vegM4.compose(_vegP.set(x,y+.031,z),_vegQ.setFromAxisAngle(UP,a),_vegS.set(span,1,span*.86));
      shade.setMatrixAt(shade.count++,_vegM4);
    }
    if(litter.count<160 && !key.startsWith('spruce') && !key.startsWith('pine')){
      _vegM4.compose(_vegP.set(x,y+.033,z),_vegQ.setFromAxisAngle(UP,a),_vegS.set(size,1,size));
      litter.setMatrixAt(litter.count++,_vegM4);
    }
    if(r()>.44) continue;
    const count=Math.floor(2+r()*4);
    for(let j=0;j<count && stone.count<256;j++){
      const scale=(.027+.124*r())/(1+j*.35);
      _vegP.set(x+Math.cos(a)*.58+r()*.43-.22,y+.013,z+Math.sin(a)*.58+r()*.43-.22);
      _vegM4.compose(_vegP,_vegQ.setFromAxisAngle(UP,r()*6.28),_vegS.set(scale,scale*.79,scale));
      stone.setMatrixAt(stone.count,_vegM4);
      stone.setColorAt(stone.count++,_vegCol.setHex([0x827769,0x646053,0x504d43,0x615f5a][j%4]));
    }
  }
  for(const m of [stone,litter,shade]){
    m.instanceMatrix.needsUpdate=true;
    if(m.instanceColor) m.instanceColor.needsUpdate=true;
  }
}

// Karty majú spoločné normály smerom z koruny alebo hore zo zeme.
// Otočením normály na ich zadnej strane vznikali pod lampami čierne trsy.
function softenFoliage(shader) {
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
    #include <normal_fragment_begin>
    #ifdef DOUBLE_SIDED
      normal*=faceDirection;
    #endif
  `);
}
