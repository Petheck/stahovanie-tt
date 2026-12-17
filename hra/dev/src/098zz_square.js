// Námestie SNP. Súradnice v metroch od pamätníka, osi podľa chodníkov a škôl.
const SNP={
  benches:[[-10,-1.92,0],[-3.9,12,-Math.PI/2],[2.65,-13,Math.PI/2],[14,2,Math.PI]],
  lamps:[[-4,-3],[17,-3],[37,2],[36,-22],[23,-34],[2,-47],[-14,-21],[4,21],[14,34],[-15,18]],
  angle:-Math.atan2(.363,.932),
  world(u,v){
    const c=Math.cos(this.angle),s=Math.sin(this.angle);
    return [-3631+c*u+s*v,987-s*u+c*v];
  },
  local(x,z){
    const c=Math.cos(this.angle),s=Math.sin(this.angle);
    return [c*(x+3631)-s*(z-987),s*(x+3631)+c*(z-987)];
  }
};
function squarePlanting(trees,bushes,beds){
  for(const a of [trees,bushes,beds]){
    let end=0;
    for(let i=0;i<a.length;i+=4){
      if(Math.abs(a[i]+3631)<78&&Math.abs(a[i+1]-987)<81){
        const [u,v]=SNP.local(a[i],a[i+1]);
        if(u>-28&&u<42&&v>-52&&v<46)continue;
      }
      for(let j=0;j<4;j++)a[end++]=a[i+j];
    }
    a.length=end;
  }
  for(const [x,z,scale] of [[-17,-21,1.52],[17,-21,1.12],[-17,19,1.25],[16,21,1.4],[10,-12,1.2],[-12,14,.91],[-8,-19,.92],[19,6,1.04]])
    trees.push(...SNP.world(x,z),'spruce',scale);
  const rand=mulberry32(19440829);
  bushes.push(...SNP.world(21.09,-38),'box',1.73);
  for(const [x,z] of [[-13,-8],[9,7],[15,-17],[-17,4],[12,17],[-7,19],[-6,-15],[17,-6],[-6,9],[-6,-9]]){
    for(let j=0;j<6;j++)bushes.push(...SNP.world(x+rand()*3-1.5,z+rand()*1.7-.85),'bush',.68+rand()*.84);
  }
  for(const s of [-1,1])for(let i=0;i<92;i++)
    beds.push(...SNP.world(s*(4.4+rand()*5.4),s*(2+rand()*1.9)),[8,9,13,14][i%4],.45+rand()*.4);
}
// Pevné stanoviská, skutočné vozidlá sa vytvárajú len v okolí hráča.
function checkParking(g){
  const grid=new Map(),key=(x,z)=>g.city.key(x,z,10);
  function add(x,z,r){
    const k=key(x,z);
    if(!grid.has(k))grid.set(k,[]);
    grid.get(k).push([x,z,r]);
  }
  const obs=g.colliders.L;
  for(let i=0;i<obs.length;i+=7)add(obs[i],obs[i+1],Math.max(obs[i+3],obs[i+5]));
  for(const s of g.signs.list)add(s.x,s.z,.23);
  for(const s of g.infra.busStops)add(s[0],s[1],6);
  for(const a of [g.plots.veg.items,g.plots.bushes])for(let i=0;i<a.length;i+=4)add(a[i],a[i+1],.46);
  for(const b of g.city.bays){
    const {x,z,rot}=b,c=Math.cos(rot),s=Math.sin(rot);
    b.blocked=[-1.7,0,1.7].some(t=>g.city.occupied(x+s*t,z+c*t,1.22));
    for(let u=-10;u<=10;u+=10)for(let v=-10;v<=10;v+=10){
      for(const [X,Z,r] of grid.get(key(x+u,z+v))||[]){
        if(Math.abs((x-X)*c-(z-Z)*s)<1.07+r && Math.abs((x-X)*s+(z-Z)*c)<2.57+r)b.blocked=true;
      }
    }
  }
  g.city.bays=g.city.bays.filter(b=>!b.blocked);
  g.city.walkRoutes=g.city.walkRoutes.filter(r=>[0,.25,.5,.75,1].every(t=>!g.city.occupied(lerp(r[0],r[2],t),lerp(r[1],r[3],t),.46)));
}
function squareFinish(){
  const cn=document.createElement('canvas');cn.width=cn.height=512;
  const ctx=cn.getContext('2d'),im=ctx.createImageData(512,512),r=mulberry32(1981);
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
    const g=221+34*r()+7*Math.cos(x*.049+Math.sin(y*.098)*2)+6*Math.sin(y*.02454+x*.01227);
    im.data.set([g,g,g,255],(y*512+x)*4);
  }
  ctx.putImageData(im,0,0);
  const map=new THREE.CanvasTexture(cn);map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.anisotropy=4;
  return [
    new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:.83,side:THREE.DoubleSide}),
    new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}),
    new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:.36,metalness:.09,side:THREE.DoubleSide})
  ];
}
// Spoj statické diely do dávok podľa materiálu. UV sú v metroch.
function squareKit(parent,materials,x=0,z=0,angle=0){
  const root=new THREE.Group(),lists=materials.map(()=>[]);
  root.position.set(x,0,z);root.rotation.y=angle;parent.add(root);
  const put=(geo,col,kind=0)=>{
    const g=colorize(geo,col),p=g.attributes.position,n=g.attributes.normal;
    const uv=new THREE.BufferAttribute(new Float32Array(p.count*2),2);
    for(let i=0;i<p.count;i++){
      const xx=p.getX(i),yy=p.getY(i),zz=p.getZ(i);
      uv.setXY(i,(Math.abs(n.getX(i))>.65?zz:xx)*.31,(Math.abs(n.getY(i))>.65?zz:yy)*.31);
    }
    g.setAttribute('uv',uv);lists[kind].push(g);
  };
  const B=(x,y,z,w,h,d,c,k=0,rx=0,ry=0,rz=0)=>put(new THREE.BoxGeometry(w,h,d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),c,k);
  const Y=(x,y,z,r,R,h,c,n=18,k=0)=>put(new THREE.CylinderGeometry(r,R,h,n).translate(x,y,z),c,k);
  const oval=(x,y,z,w,h,d,c,tilt=0)=>put(new THREE.SphereGeometry(1,18,14).scale(w,h,d).rotateZ(tilt).translate(x,y,z),c);
  function rod(a,b,r,R,c,n=8){
    const A=new THREE.Vector3(...a),D=new THREE.Vector3(...b).sub(A),m=A.addScaledVector(D,.5);
    put(new THREE.CylinderGeometry(R,r,D.length(),n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP,D.normalize())).translate(m.x,m.y,m.z),c);
  }
  function finish(){
    lists.forEach((list,i)=>{
      if(!list.length)return;
      const mesh=new THREE.Mesh(mergeGeometries(list),materials[i]);
      mesh.castShadow=i===0||i===2;mesh.receiveShadow=i!==1;
      root.add(mesh);list.forEach(g=>g.dispose());
    });
    return root;
  }
  return {root,put,B,Y,rod,oval,finish};
}
function squareSchool(parent,materials,gym){
  const kit=gym?squareKit(parent,materials,42,-.9,-Math.PI/2+.006):squareKit(parent,materials,10.8,-52.25,.021);
  const {root,B,rod,put}=kit;
  const h=gym?14.1:12.62,wall=gym?0xd9d3c7:0xe8c69b,frame=gym?0xfff9df:0x492e22;
  const roof=gym?0x4c494a:0x75918a,trim=gym?0xaf5441:0xdbc29c;
  B(0,h/2,-.69,60.9,h,1.65,wall);
  B(0,.68,.18,60.96,1.34,.32,gym?0x926852:0xc2a788);
  for(const y of [1.32,h-.65,h-.12,h+.18])
    B(0,y,.27,61.25,y>h-1?.24:.11,.52,y>h-1?trim:frame);
  // Valbová strecha s odkvapom, stojatými drážkami a vikiermi.
  const rise=gym?4.6:2.55,dep=gym?20:11;
  const ridge=h+rise+.24;
  const points=[[-31,h+.24,.66],[31,h+.24,.66],[31,h+.24,-dep],[-31,h+.24,-dep],[-24,ridge,-dep*.52],[24,ridge,-dep*.52]];
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute([0,1,5,0,5,4,1,2,5,2,3,4,2,4,5,3,0,4].flatMap(i=>points[i]),3));geo.computeVertexNormals();put(geo,roof,2);
  rod(points[4],points[5],.115,.115,0x423e37);
  for(let i=-24;i<=24;i+=gym?3:.82)rod([i,h+.26,.67],[i,ridge+.03,-dep*.52],.029,.029,0x414345,5);
  for(const x of [-29.7,-14.5,14.5,29.7]){
    rod([x,.11,.52],[x,h+.31,.52],.087,.078,0x50443c);
    for(let y=1;y<h;y+=2.6)B(x,y,.51,.22,.07,.22,0x272528);
  }
  for(let i=-8;i<=8;i++){
    const x=i*3.47;
    if(i!==0){
      B(x,.78,.357,1.42,.51,.07,0x302b26);
      B(x,.5,.39,1.55,.09,.19,frame);
    }
    for(let j=0;j<3;j++){
      if(!i&&!j)continue;
      const y=3.4+j*(gym?4:3.47),w=!i?2.45:gym?1.77:2.12,hh=gym?2.66:2.34;
      const seed=hash01(i+11,j+43+(gym?0:12)),lit=seed<.32;
      const face=!i?.84:.19;
      B(x,y,face,w+.27,hh+.24,.11,0x5a4a40);
      B(x,y,face+.058,w+.15,hh+.14,.12,frame);
      for(let k=-1;k<=1;k++){
        const color=lit?[0xffc777,0xffdd94,0xec9751,0xffedb5][(i+j+10)%4]:[0x28313a,0x1e2429,0x3c4753][k+1];
        const xx=x+w*k/3;
        B(xx,y,face+.129,w/3-.085,hh-.06,.028,color,lit?1:2);
        B(xx,y+hh*.29,face+.156,w/3,.075,.09,frame);
        if(gym)B(xx,y-.16,face+.153,.037,hh-.36,.053,frame);
        if(lit)B(xx-.09,y+.04,face+.147,.085,hh*.88,.013,0xce8747,1);
      }
      B(x,y-hh/2-.09,face+.14,w+.38,.12,.43,gym?0xeee3d7:0xb49372);
    }
  }
  if(gym){
    for(const x of [-16.95,-10.31,-3.56,3.56,10.31,16.95]){
      const xx=x+Math.sign(x)*1.67;
      B(xx,7.37,.32,1.26,12.25,.52,0x8c6055);
      for(let j=0;j<31;j++)B(xx,1.48+j*.39,.598,1.25,.029,.035,0x543a32);
    }
    for(const x of [-24,-12,12,24]){
      B(x,h+.78,-1.32,2.38,1.1,1.62,wall);
      B(x,h+.92,-.49,1.45,.64,.06,0x2e3336);
      B(x,h+1.42,-1.33,2.83,.21,2.37,roof);
    }
    B(7.5,9.3,.52,1.67,3.36,.09,0x69365e);
    for(let j=0;j<3;j++)B(7.5,9.87-j*.25,.574,1.1-j*.2,.041,.013,0xd4b2c4);
  }
  // Zapustený vstup, dvere, rímsa, schody.
  B(0,h*.5,.485,6.35,h,.61,wall);
  for(const x of [-2.96,2.96])B(x,h/2,.87,.39,h,.42,trim);
  B(0,2.64,.85,5.08,4.12,.24,0x49332b);
  for(const x of [-1.57,-.53,.53,1.57]){
    B(x,2.48,1.02,1.01,3.39,.14,0x533527);
    B(x,2.76,1.11,.86,2.41,.03,0x263336,2);
    B(x+.32,2.26,1.16,.038,.53,.07,0xbd9861);
  }
  B(0,4.9,.95,6.38,.34,1.16,trim);
  for(let i=0;i<5;i++)B(0,.11+.14*i,2.15-.18*i,6.55-i*.1,.18,2.57-i*.36,0xb7aa9a);
  if(gym){
    B(0,h+1.22,-.12,5.5,2.13,2.38,wall);
    for(const x of [-2.47,2.47])B(x,h+1.25,1.13,.37,2.18,.18,trim);
    for(const s of [-1,1])B(s*1.48,h+2.53,-.42,3.1,.24,3.42,roof,0,0,0,-s*.2);
    const dial=document.createElement('canvas');dial.width=dial.height=256;
    const ctx=dial.getContext('2d');ctx.translate(128,128);
    ctx.fillStyle='#ddc6a9';ctx.fillRect(-128,-128,256,256);
    ctx.strokeStyle='#453831';ctx.lineWidth=7;
    for(let j=0;j<12;j++){ctx.rotate(Math.PI/6);ctx.beginPath();ctx.moveTo(0,-95);ctx.lineTo(0,-115);ctx.stroke();}
    ctx.lineWidth=14;ctx.beginPath();ctx.moveTo(-39,-58);ctx.lineTo(0,0);ctx.lineTo(0,94);ctx.stroke();
    const clock=new THREE.Mesh(new THREE.CircleGeometry(.79,48),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(dial)}));
    clock.material.map.colorSpace=THREE.SRGBColorSpace;
    clock.position.set(0,h+1.22,1.12);root.add(clock);
    put(new THREE.TorusGeometry(.8,.07,7,48).translate(0,h+1.22,1.1),0x6d5443);
  }else{
    for(const [w,y] of [[6.2,.31],[4.5,.72],[2.18,1.14]])B(0,h+y,.14,w,.48,.99,wall);
    for(const x of [-1.4,1.4])B(x,h+.68,.65,.79,.43,.04,0x423e37);
  }
  const sign=document.createElement('canvas');sign.width=1024;sign.height=100;
  const g=sign.getContext('2d');g.fillStyle='#141211';g.fillRect(0,0,1024,100);g.fillStyle='#f8eedb';
  g.font='bold 41px sans-serif';g.textAlign='center';g.fillText(gym?'GYMNÁZIUM PIERRA DE COUBERTINA':'NÁMESTIE SNP',512,65,963);
  const plaque=new THREE.Mesh(new THREE.PlaneGeometry(5.5,.57),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(sign)}));
  plaque.material.map.colorSpace=THREE.SRGBColorSpace;
  plaque.position.set(0,4.91,1.55);root.add(plaque);
  return kit.finish();
}
// Kamenný pamätník. Priečne rezy plášťa a rukáva, samostatné záhyby a reliéf.
function squareMemorial(parent,materials){
  const k=squareKit(parent,materials,0,0,-1.47),{B,put,oval,rod}=k;
  const rock=0xc0a587,light=0xe0c6a1,dark=0x8c7661,coat=0xa29178;
  function loft(rows,col,fold=0){
    const verts=[],idx=[],N=40;
    rows.forEach(([y,x,z,a,b],i)=>{
      for(let j=0;j<N;j++){
        const w=j*Math.PI*2/N,r=1+fold*(Math.sin(7*w+y*1.6)+.45*Math.sin(13*w-y*1.5));
        verts.push(x+a*Math.cos(w)*r,y,z+b*Math.sin(w)*r);
        const u=i*N+j,v=i*N+(j+1)%N;
        if(i)idx.push(u-N,u,v,v,v-N,u-N);
      }
    });
    for(let i=1,j=verts.length/3-N;i<N-1;i++)idx.push(0,i,i+1,j,j+i+1,j+i);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.setIndex(idx);geo.computeVertexNormals();put(geo,col);
  }
  const ridge=(pts,r,c)=>put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(a=>new THREE.Vector3(...a))),20,r,7,false),c);
  B(0,.14,0,3.8,.24,2.88,dark);B(0,.32,0,3.44,.14,2.56,rock);
  for(let i=0;i<5;i++){
    const block=new THREE.BoxGeometry(1,1,1),p=block.attributes.position;
    for(let j=0;j<p.count;j++){
      const s=i+.5+p.getY(j);
      p.setXYZ(j,p.getX(j)*(2.68-.187*s),.39+s*.55,p.getZ(j)*(1.73-.104*s));
    }
    block.computeVertexNormals();put(block,[0xc5a889,0xbfa07f,0xcab291,0xba9d81,0xae987e][i]);
    B(0,.395+i*.55,0,2.69-.187*i,.017,1.744-.104*i,dark);
  }
  B(0,3.21,0,1.94,.18,1.39,rock);
  B(0,1.99,.788,1.14,1.63,.18,0xb58d66,0,-.093);
  // Nízky reliéf postavy a vlajúcej látky na čele podstavca.
  oval(-.07,2.42,.85,.155,.19,.076,light,.3);
  oval(-.04,2.07,.88,.18,.33,.109,rock,-.29);
  for(let i=0;i<5;i++)ridge([[-.39,1.52+i*.06,.94],[-.04,1.66+i*.06,.974],[.31,1.54+i*.08,.956],[.44,1.49+i*.066,.93]],.035,i%2?rock:light);
  ridge([[-.13,2.28,.92],[-.33,2.13,.934],[-.23,1.82,.972],[.17,1.82,.96]],.058,light);
  ridge([[.07,2.31,.91],[.24,2.45,.895],[.35,2.69,.872]],.061,rock);
  B(0,.1,2.12,2.68,.17,1.6,light);B(0,.24,2.15,1.85,.13,.94,rock,0,.2);
  // Kľačiaca postava s hmotou skaly za kolenom.
  loft([[3.28,0,0,.8,.58],[3.57,-.09,.03,.77,.53],[3.94,-.13,.01,.58,.46],[4.32,.08,-.06,.5,.42]],rock,.044);
  oval(-.45,3.82,.32,.38,.31,.29,rock,.45);
  loft([[3.7,.3,-.05,.44,.49],[3.91,.15,0,.64,.53],[4.4,.05,0,.61,.41],[4.75,.01,.01,.54,.42],[5.01,-.05,0,.78,.49],[5.29,-.03,-.02,.58,.38],[5.43,.04,0,.25,.23]],coat,.067);
  for(let i=0;i<7;i++){
    const t=i*.145;
    ridge([[-.42+t*.84,4.97,.41],[t-.43,4.59,.43],[t-.3,4.18,.52],[t-.23,3.91,.48]],.041,i%2?rock:dark);
  }
  // Rameno a otvorená dlaň nad hlavou.
  loft([[5.02,.48,0,.32,.35],[5.42,.52,0,.3,.28],[5.73,.46,.02,.217,.232],[5.99,.4,.06,.18,.198],[6.26,.34,.1,.152,.159],[6.33,.33,.11,.17,.15]],coat,.081);
  rod([.34,6.24,.1],[.26,6.55,.14],.11,.12,rock);
  oval(.251,6.55,.143,.151,.208,.087,rock,.29);
  for(let i=0;i<4;i++){
    const a=.135+i*.068,h=[.19,.237,.22,.151][i];
    rod([a,6.65,.14],[a-.063,6.65+h,.12],.042,.029,light);
    oval(a-.063,6.65+h,.12,.028,.04,.034,light,.19);
  }
  rod([.18,6.46,.16],[-.004,6.61,.19],.071,.041,rock);
  oval(-.115,5.39,.06,.219,.31,.218,coat);
  oval(-.247,5.541,.132,.284,.335,.283,rock,-.33);
  oval(-.229,5.681,.06,.323,.255,.327,dark,.24);
  for(let i=0;i<8;i++)ridge([[-.53+.035*i,5.66,.25],[-.33+i*.038,5.78,.31],[-.099+i*.02,5.705,.32],[.024,5.52,.251]],.034,i%2?coat:dark);
  oval(-.45,5.49,.33,.078,.115,.086,rock,-.62);
  oval(-.375,5.335,.28,.138,.103,.119,rock);
  rod([-.47,5.605,.303],[-.24,5.57,.412],.052,.049,coat);
  oval(-.33,5.54,.405,.071,.019,.018,dark);
  // Ovinutá drapéria od ľavého predlaktia po zdvihnuté rameno.
  for(let i=0;i<6;i++)ridge([[-.91,5-.045*i,.21],[-.54,5.29-.062*i,.42],[.08,5.21-.071*i,.49],[.458,5.18-.053*i,.424],[.682,5.49-.084*i,.164]],.077,i%2?coat:rock);
  oval(-.563,4.63,.42,.45,.493,.152,rock,.2);
  put(new THREE.TorusGeometry(.372,.026,7,38).scale(1,1.09,1).translate(-.56,4.62,.525),light);
  for(const s of [-1,1])rod([-.563+s*.216,4.396,.57],[-.563-s*.21,4.84,.57],.031,.034,light);
  return k.finish();
}
function buildSquare(g){
  const root=g.square=new THREE.Group(),city=g.city,mat=squareFinish();
  root.name='Námestie SNP';root.position.set(-3631,TERR.hObj(-3631,987),987);
  root.rotation.y=SNP.angle;
  g.base.group.add(root);
  const gym=squareSchool(root,mat,true),north=squareSchool(root,mat,false);
  squareMemorial(root,mat);
  // Rovnaký posun hĺbky ako pri čiarach mesta, aby ich asfalt z diaľky nezakryl.
  const kit=squareKit(root,[...mat,city.mats.mark]),{B,Y,put,rod}=kit;
  const rng=mulberry32(2026),paint=0xefe8d5,paver=0xaca89e;
  // Asfaltové zálivy majú rovnaký materiál, mierku a mokré odlesky ako okolité cesty.
  const pad=(u,v,w,d)=>{
    const geo=new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2);
    const p=geo.attributes.position,uv=geo.attributes.uv;
    const rd=[];
    geo.translate(u,.058,v);
    for(let i=0;i<4;i++){
      uv.setXY(i,p.getX(i)/8,p.getZ(i)/8);
      rd.push(p.getZ(i)-v,p.getX(i),d/2);
    }
    geo.setAttribute('rd',new THREE.Float32BufferAttribute(rd,3));
    geo.setAttribute('wear',new THREE.Float32BufferAttribute(Array(4).fill([.31,0]).flat(),2));
    const m=new THREE.Mesh(geo,city.mats.road);m.receiveShadow=true;root.add(m);
  };
  const slot=(x,z,a,taken,cross=true)=>{
    const [X,Z]=SNP.world(x+(rng()-.5)*.117,z+(rng()-.5)*.195);
    city.bays.push({x:X,z:Z,rot:SNP.angle+a+(rng()-.5)*.037,cross,taken,paint:Math.floor(rng()*20),square:true});
  };
  // Kolmé miesta na dvojici ostrovčekov. Voľný priechod pri vjazdoch.
  for(const [z,start,n,side] of [[-37.77,-17.4,6,1],[-37.97,6.6,5,-1],[37.56,-16.2,5,-1],[37.61,4.52,6,1]]){
    const w=2.75;
    pad(start+n*w/2,z,n*w+.42,z<0?6.65:5.54);
    for(let i=0;i<=n;i++){
      const x=start+i*w;
      B(x,.067,z,.107,.012,5.25,paint,3);
      if(i<n){
        B(x+w/2,.067,z-side*2.56,w,.012,.109,paint,3);
        slot(x+w/2,z,side>0?0:Math.PI,i!==2&&i!==n-1);
      }
    }
  }
  // Trávnatá špička ostrova, vodiaca šípka a šikmé šrafovanie.
  pad(23.01,-37.97,5.45,6.39);
  B(21.3,.112,-37.97,2.1,.105,5.73,0x514735);
  for(const s of [-1,1])B(21.27,.14,-37.97+s*2.86,2.2,.19,.18,paver);
  for(let i=0;i<7;i++){
    const zz=-40.45+i*.81;
    const w=2.93-.16*Math.pow(i-3,2);
    B(22.6+w*.45,.072,zz,w,.01,.34,paint,3,0,-.43);
  }
  for(let i=0;i<16;i++){
    const a=i*Math.PI/16;
    B(22.63+2.86*Math.sin(a),.073,-37.97-2.86*Math.cos(a),.588,.012,.137,paint,3,0,-a);
  }
  Y(22.06,1.05,-37.92,.026,.043,2,0x929291);
  put(new THREE.CylinderGeometry(.397,.397,.065,32).rotateZ(Math.PI/2).translate(22.06,1.89,-37.92),0x25529a);
  B(22.101,1.89,-37.92,.02,.083,.46,paint,3,.79);
  B(22.104,1.731,-37.83,.021,.063,.17,paint,3);
  B(22.104,1.813,-37.754,.021,.17,.061,paint,3);
  // Priechod pri budove oproti a priechod pri bočnom vstupe.
  for(let i=0;i<9;i++)B(24.68+i*.995,.075,-39.55,.51,.012,3.43,paint,3);
  for(let i=0;i<8;i++)B(28.7,.074,18.05+i*.955,3.36,.012,.49,paint,3);
  pad(33.42,-.42,2.89,46);
  for(const start of [-21.8,2.6]){
    for(let j=0;j<=3;j++){
      B(33.44,.072,start+j*6.05,2.28,.013,.105,paint,3);
      if(j<3){
        B(32.33,.072,start+j*6.05+3,.102,.013,6,paint,3);
        slot(33.46,start+j*6.05+3,Math.PI,j!==1||start<0,false);
      }
    }
  }
  for(let j=0;j<21;j++){
    const v=-27+j*2.75;
    B(38.45,.038,v,7.12,.094,2.736,j%4?0x99938c:0xaba8a0);
    B(34.91,.094,v,.19,.148,2.73,paver);
  }
  for(let j=0;j<23;j++)B(-18.9+j*2.64,.03,-50.13,2.62,.084,4.23,0xa69e90);
  for(let i=-3;i<4;i++)for(let j=-3;j<4;j++)B(i*1.1,.037,j*1.29,1.088,.077,1.28,(i+j)%3?0xa9a59d:0x948e80);
  // Vlajkové stožiare, lavičky a nízky plot pri bočnom krídle.
  for(const x of [-3.34,3.34]){
    Y(x,3.83,-2.62,.039,.08,7.64,0xd3cfc6);
    Y(x,.25,-2.62,.172,.24,.43,0x716657);
  }
  for(const [x,z,r] of SNP.benches){
    const bench=squareKit(root,mat,x,z,r);
    for(let j=0;j<4;j++)bench.B(0,.52,j*.144-.215,1.97,.055,.131,0x84644a);
    for(let j=0;j<3;j++)bench.B(0,.71+j*.138,-.25-j*.026,1.97,.123,.048,0x89705e);
    for(const s of [-.78,.78]){
      bench.rod([s,.05,-.21],[s,1.05,-.33],.042,.029,0x454947);
      bench.B(s,.25,.19,.055,.49,.063,0x454947);
      bench.B(s,.47,.02,.063,.057,.59,0x464644);
    }
    bench.finish();
  }
  for(let j=0;j<12;j++){
    const x=34.78+j*2.56;
    B(x,.53,-42.33,.34,1.08,.38,0xcac0ad);
    B(x+1.23,.14,-42.33,2.49,.28,.28,0xb3a99a);
    B(x+1.23,.96,-42.33,2.49,.045,.045,0x59423a);
    for(let m=1;m<=14;m++)B(x+.09+m*.158,.62,-42.33,.021,.78,.024,0x695146);
  }
  // Orezávané listnáče z fotografií. Každý kmeň má inú siluetu a vetvenie.
  function pollard(x,z,h){
    const bark=0x473b30;
    Y(x,h*.5,z,.116,.193,h,bark);
    for(let j=0;j<6;j++){
      const a=j*2.4+rng()*.49;
      const branch=(start,angle,run,height,r,level)=>{
        const tip=[start[0]+Math.sin(angle)*run,start[1]+height,start[2]+Math.cos(angle)*run];
        rod(start,tip,r,r*.49,bark,5);
        if(level>0)for(const d of [-1,1])branch(tip,angle+d*(.29+rng()),run*(.48+rng()*.46),height*(.45+rng()*.44),r*.56,level-1);
      };
      branch([x,h-.24*rng(),z],a,.44+rng()*.63,.38+rng()*.57,.087,4);
    }
    Y(x,.091,z,.74,.74,.02,0x3e3224,13);
  }
  for(const z of [-25.8,-18,-9,6.25,14.61,25.15])pollard(35.86,z,2.12+rng()*.5);
  for(const x of [-14,-3,21,30])pollard(x,-49,2.35);
  for(let i=0;i<17;i++){
    const x=-16+rng()*32,z=(i%2?-1:1)*(7+rng()*16);
    if(Math.abs(x)<4)continue;
    for(let j=0;j<12;j++){
      const r=rng()*1.14,a=rng()*6.28;
      rod([x,.02,z],[x+r*Math.sin(a),.46+rng()*1.27,z+r*Math.cos(a)],.029,.008,0x5d4334,5);
    }
  }
  kit.finish();
  const head=[];
  for(const [x,z] of SNP.lamps){
    const lamp=squareKit(root,mat,x,z);
    lamp.Y(0,2.98,0,.053,.107,5.96,0x41464a);
    lamp.Y(0,.32,0,.165,.194,.61,0x292d2f);
    lamp.Y(0,5.93,0,.32,.187,.21,0xffd697,14,1);
    lamp.Y(0,6.13,0,.09,.43,.22,0x393e3d);
    lamp.finish();head.push(...SNP.world(x,z));
  }
  g.nightTiles.push({heads:head,y:5.91});
  const route=(a,b,c,d)=>[...SNP.world(a,b),...SNP.world(c,d)];
  city.squareWalks=[
    [route(23,-22,23,21),.82],[route(.6,-24,.6,-5),.31],
    [route(-19,0,-4,0),.43],[route(38,-24,38,21),.27],
    [route(1,5,1,24),.32],[route(-19,-26,20,-26),.81]
  ];
  city.walkRoutes.push(...city.squareWalks.map(([r])=>r));
  const update=g.lifeTick;
  g.lifeTick=function(dt){
    root.visible=Math.hypot(this.world.absX(this.camera.position.x)+3631,this.world.absZ(this.camera.position.z)-987)<480;
    gym.visible=city.state[4541]===0;north.visible=city.state[6339]===0;
    update.call(this,dt);
  };
}
