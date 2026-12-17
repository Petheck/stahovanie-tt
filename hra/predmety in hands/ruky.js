// Jednotky modelára sú mm. Úchop je sústredený okolo osi Y, +Z smeruje ku kamere.
const HANDS=(()=>{
  const v=(...p)=>new THREE.Vector3(...p);
  const rad=Math.PI*2;
  function fabric(profile){
    const glove=profile.style==='gloves', skin=glove?'#332f2e':profile.skin;
    function mat(hex,rough=.72,metal=0){
      const color=new THREE.Color(hex);
      return new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal,
        side:THREE.DoubleSide,vertexColors:true,emissive:color.clone().multiplyScalar(.14)});
    }
    // Jemná štruktúra zostáva prilepená na koži a tkanine aj počas pohybu.
    function texture(mat,weave){
      const size=128,bytes=new Uint8Array(size*size*4);
      let random=1337;
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        random=(Math.imul(random,1664525)+1013904223)>>>0;
        const grain=random/4294967296;
        const thread=((x+2*y)%4===0?-.2:.03)+.055*Math.cos(x*Math.PI);
        const c=weave?210+28*grain+thread*106:222+30*grain+3*Math.sin(.28*x+.16*y);
        bytes.set([Math.min(255,c+3),c,c-2,255],(y*size+x)*4);
      }
      const map=new THREE.DataTexture(bytes,size,size);
      map.wrapS=map.wrapT=THREE.RepeatWrapping;map.needsUpdate=true;
      map.generateMipmaps=true;map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
      mat.map=mat.bumpMap=mat.emissiveMap=map;mat.bumpScale=weave?.00065:.00024;
      return mat;
    }
    const tone=new THREE.Color(skin);
    return {skin:texture(mat(skin,.55),glove),nail:mat(tone.clone().lerp(new THREE.Color('#f3c3b4'),.31),.39),
      cloth:texture(mat(profile.cloth),true),cuff:mat(profile.cuff),seam:mat(new THREE.Color(profile.cloth).multiplyScalar(.55)),
      steel:mat('#aeb6bb',.33,.68),black:mat('#242127',.49),glove};
  }
  // Premenlivý eliptický prierez pozdĺž krivky, s plynulým rámom aj pri zovretí prstov.
  function loft(parent,material,rows,axis=[0,1,0],n=14,fold=0){
    const path=new THREE.CatmullRomCurve3(rows.map(r=>v(...r.slice(0,3))));
    const pos=[],rgb=[],uv=[],idx=[],steps=(rows.length-1)*3;
    let u=v(...axis);
    for(let i=0;i<=steps;i++){
      const t=i/steps,p=path.getPoint(t),d=path.getTangent(t);
      u.addScaledVector(d,-u.dot(d)).normalize();
      const w=d.clone().cross(u).normalize();
      const j=Math.min(rows.length-2,Math.floor(i/3)),f=i/3-j;
      const val=(k,def)=>THREE.MathUtils.lerp(rows[j][k]??def,rows[j+1][k]??def,f);
      const a=val(3),b=val(4,a),shade=val(5,1);
      for(let h=0;h<n;h++){
        const theta=rad*h/n,cs=Math.cos(theta),sn=Math.sin(theta);
        const wrinkle=fold*Math.sin(39*t+2*cs+sn*3)*Math.sin(t*7+theta);
        const q=p.clone().addScaledVector(u,cs*(a+wrinkle)).addScaledVector(w,sn*(b+wrinkle));
        pos.push(q.x,q.y,q.z);uv.push(q.x*.019+q.y*.008,q.z*.019+q.y*.013);
        const c=shade*(.91+.14*cs+.055*Math.sin(theta*3+t*4)+.04*wrinkle);
        rgb.push(c,c,c);
        if(i){const x=(i-1)*n+h,y=(i-1)*n+(h+1)%n;idx.push(x,y,x+n,y,y+n,x+n);}
      }
    }
    for(let h=1;h<n-1;h++){const end=steps*n;idx.push(0,h+1,h,end,end+h,end+h+1);}
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(idx);geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo,material);parent.add(mesh);return mesh;
  }
  function model(p,m,pose,side){
    const arm=new THREE.Group(),grip=new THREE.Group();
    arm.name=side===1?'R':'L';arm.scale.set(side*.001,.001,.001);arm.add(grip);
    const open=pose==='open',bottle=pose==='vodka',closed=pose==='fist',torch=pose==='torch';
    const fire=pose==='rifle'||pose==='pistol',support=pose==='support';
    const R=fire?17:support?25:bottle?34:closed?4:open?10:torch?15.5:12;
    const W=p.width,L=p.length;
    grip.rotation.x=support?1.52:torch?-1.31:pose==='knife'?-.67:bottle?-.09:-.14;
    grip.rotation.z=pose==='knife'?.53:bottle?.14:open?-.39:closed?-.63:0;
    const X=R+14*W;
    loft(grip,m.skin,[[X-6,-3,72,25*W,19*W],[X,-1,50,33*W,21*W],[X,0,27,42*W,21*W],
      [X+2,0,6,43*W,18*W],[X,1,-10,41*W,17*W],[X-3,3,-20,35*W,11*W],[X-7,4,-25,27*W,3]],undefined,24);
    // Štyri odlišné prsty, tri články a polstrované končeky.
    for(let i=0;i<4;i++){
      const y=(31-i*20.5)*W,r=[10.4,10.7,9.95,8.85][i]*W;
      const len=[73,80,74,59][i]*L,offset=(1.5-i)*3;
      const points=fire&&side>0&&i===0?
        [[X,y,-1,r],[X,y,-18,r],[X-6,y,-32,r*.94],[14,32,-42,9],[5,32,-43,8],[-1,32,-42,7],[-5,32,-40,6],[-8,32,-38,3]]:open?
        [[X,y,-6,r],[X-2,y,-20,r*1.04],[X-3,y+offset*.5,-len*.41,r*.95],[X-4,y+offset,-len*.59,r*.89],
         [X-8-i*3,y+offset*1.45,-len*.91,r*.81],[X-12-i*4,y+offset*1.6,-len*1.04,r*.77],[X-15-i*5,y+offset*1.75,-len*1.16,r*.72],
         [X-18-i*5,y+offset*1.8,-len*1.21,r*.2]]:
        [[X,y,2,r],[X-1,y,-R*.5-10,r*1.06],[R*.72+4,y,-R-6,r*.97],
         [R*.22,y-1,-R-9,r*.89],[-R*.52-4,y-2,-R-5,r*.86],
         [-R-7,y-3,-R*.34,r*.76],[-R-7,y-4,(bottle?0:12)-i*1.4,r*.61],[-R-6,y-4,(bottle?4:16)-i*1.4,r*.15]];
      loft(grip,m.skin,points,undefined,12);
      if(!m.glove){
        const [x0,y0,z0]=points[points.length-2];
        const nail=open?[[x0+r*.5,y0,z0+10,3,1],[x0+r*.63,y0,z0+6,r*.52,1.35],[x0+r*.6,y0,z0,3,1]]:
          [[x0-r*.74,y0,z0-9,3,1],[x0-r*.72,y0,z0-5,r*.53,1.2],[x0-r*.6,y0,z0+1,4,1]];
        loft(grip,m.nail,nail,undefined,8);
      }
    }
    const thumb=open?[[X,15,37,18],[X-14,31,20,16],[X-32,44,-1,13],[X-46,45,-22,11],[X-47,42,-34,8],[X-47,42,-38,2]]:
      [[X,10,46,19],[X-7,21,R+21,19],[6,30,R+13,15],[-R*.56-7,32,R+9,13],
       [-R-14,26,R*.45+6,11],[-R-16,16,R*.25,10],[-R-16,12,R*.25-4,4]];
    loft(grip,m.skin,thumb,[0,0,1],16);
    if(!m.glove){
      const [x,y,z]=thumb[thumb.length-2];
      loft(grip,m.nail,[[x-9,y+8,z+5,3,1],[x-10,y+4,z+3,6,1.3],[x-9,y,z,5,1]],[0,0,1],10);
    }
    // Zápästie zostáva v dlani aj keď sa mení uhol rukoväte.
    const wrist=v(X-3,-2,49).applyQuaternion(grip.quaternion);
    const target=v(side>0?135:158,-159,385),dir=target.sub(wrist).normalize();
    const ring=(t,a,b,c=1)=>[...wrist.clone().addScaledVector(dir,t).toArray(),a*W,b*W,c];
    const band=(material,list,fold=0)=>loft(arm,material,list.map(k=>ring(...k)),[0,1,0],22,fold);
    const bare=['bare','rolled','watch','wrap'].includes(p.style);
    band(m.skin,[[ -18,28,18],[0,31,24],[19,29,23],[37,28,23],[65,31,25],[103,35,30],[160,41,38],[220,46,40],[830,45,39]]);
    if(!bare||p.style==='rolled'){
      const at=p.style==='rolled'?143:p.style==='suit'?44:31;
      band(m.cuff,[[at-14,32,28,.62],[at-12,36,31],[at-9,36,31],[at-8,35,30,.76],[at+17,38,34]]);
      band(m.cloth,[[at,38,32,.65],[at+2,41,36],[at+7,42,37],[at+10,41,36,.86],[at+27,44,41],[at+53,48,44],[at+90,50,49],[at+155,56,52],[830,58,56]],1.65);
      band(m.seam,[[at+6,42.4,37.4],[at+7,42.4,37.4]]);
    }
    if(p.style==='wrap'){
      for(let i=0;i<9;i++){
        const t=-7+i*14,a=33+Math.max(0,i-3)*1.5;
        band(m.cuff,[[t,a,a-4,.62],[t+2,a+1,a-3],[t+17,a+1,a-3]],.51);
      }
    }
    if(p.style==='watch'&&side<0){
      band(m.black,[[24,32,26],[47,32,27]]);
      for(let i=0;i<6;i++)band(m.steel,[[24+i*4,33,27],[27+i*4,33,27]]);
      const c=wrist.clone().addScaledVector(dir,36);
      for(const [mat,r,h] of [[m.steel,19,30],[m.black,16,32]])
        loft(arm,mat,[[c.x+h-7,c.y,c.z,r],[c.x+h,c.y,c.z,r]],undefined,32);
    }
    const elbow=new THREE.Group();
    elbow.position.copy(wrist);arm.add(elbow);
    for(const o of arm.children.slice(1,-1)){o.position.sub(wrist);elbow.add(o);}
    arm.userData={grip,elbow,dir,side};
    return arm;
  }
  function flexible(p,m,side){
    const hand=model(p,m,'open',side),fist=model(p,m,'fist',side);
    const grip=hand.userData.grip,closed=fist.userData.grip;
    // Rovnaká topológia aj na nechtoch. Každý vrchol ostáva v lokálnom priestore dlane.
    const delta=grip.quaternion.clone().invert().multiply(closed.quaternion);
    for(let i=0;i<grip.children.length;i++){
      const geo=grip.children[i].geometry,target=closed.children[i].geometry;
      target.applyQuaternion(delta);
      for(const k of ['position','normal'])geo.morphAttributes[k]=[target.attributes[k]];
      grip.children[i].updateMorphTargets();
    }
    hand.userData.delta=fist.userData.elbow.position.clone().sub(hand.userData.elbow.position);
    hand.userData.neutral=hand.userData.elbow.position.clone();
    return hand;
  }
  function curl(arm,amount){
    for(const o of arm.userData.grip.children)o.morphTargetInfluences[0]=amount;
    const u=arm.userData;
    u.elbow.position.copy(u.neutral).addScaledVector(u.delta,amount);
  }
  // Lakeť sa pohybuje mimo záberu a predlaktie sa otáča okolo zápästia.
  function align(arm){
    const {elbow,side,dir}=arm.userData;
    const dest=v(side*.29,-.32,.06).sub(arm.position).applyQuaternion(arm.quaternion.clone().invert());
    dest.x*=side;dest.multiplyScalar(1000).sub(elbow.position);
    elbow.quaternion.setFromUnitVectors(dir,dest.normalize());
  }
  function arms(profile){
    const m=fabric(profile),poses={};
    for(const key of ['fist','torch','vodka','knife','pistol','rifle']){
      const g=new THREE.Group();g.name=key;
      const R=key==='fist'?flexible(profile,m,1):model(profile,m,key,1);
      const L=key==='fist'?flexible(profile,m,-1):key==='knife'?model(profile,m,'open',-1):key==='rifle'?model(profile,m,'support',-1):key==='pistol'?model(profile,m,'pistol',-1):null;
      g.add(R);
      if(L){g.add(L);L.position.set(-.204,-.154,-.364);L.rotation.set(.16,-.32,-.22);}
      g.userData={R,L};
      if(key==='fist')R.position.set(.204,-.154,-.364);
      else if(key==='pistol'||key==='rifle'){
        const rifle=key==='rifle';
        R.position.set(rifle?.154:.132,rifle?-.176:-.157,rifle?-.315:-.398);
        L.position.copy(R.position).add(rifle?v(0,.061,-.3):v(-.018,-.014,-.015));
        g.userData.hip=R.position.clone();g.userData.offset=L.position.clone().sub(R.position);
      }else {
        const pos={knife:[.208,-.163,-.36],torch:[.182,-.136,-.334],vodka:[.195,-.17,-.37]}[key];
        R.position.fromArray(pos);g.userData.home=R.position.clone();
      }
      align(R);if(L)align(L);poses[key]=g;
    }
    return poses;
  }
  // Vizuálne rekvizity. Úchop je počiatkom každej zostavy.
  function firearm(long){
    const gun=new THREE.Group(),slide=new THREE.Group(),mag=new THREE.Group();
    gun.add(slide,mag);
    const metal=(hex,m=.45,r=.36)=>new THREE.MeshStandardMaterial({color:hex,metalness:m,roughness:r,emissive:new THREE.Color(hex).multiplyScalar(.16)});
    const steel=metal(0x42454a),edge=metal(0x67696b),black=metal(0x212327,.17,.61),dark=metal(0x151619),wood=metal(0x914622,.08,.51);
    function add(parent,geo,mat,x,y,z){
      const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);parent.add(o);return o;
    }
    function box(parent,mat,x,y,z,a,b,c,r=.003){
      const geo=Math.min(a,b,c)>.005?rbox(a,b,c,r):new THREE.BoxGeometry(a,b,c);
      return add(parent,geo,mat,x,y,z);
    }
    function tube(parent,mat,x,y,z,r,len){
      return add(parent,new THREE.CylinderGeometry(r,r,len,24).rotateX(Math.PI/2),mat,x,y,z);
    }
    box(gun,black,0,0,0,.03,.116,.039,.006).rotation.x=-.14;
    box(gun,steel,0,.018,-.04,.012,.005,.046);
    box(gun,steel,0,.03,-.061,.012,.03,.005);
    box(gun,edge,0,.035,-.037,.007,.023,.006).rotation.x=.31;
    if(!long){
      box(gun,black,0,.048,-.051,.032,.024,.165);
      box(slide,steel,0,.073,-.055,.033,.035,.191,.005);
      box(slide,dark,0,.073,.041,.022,.021,.002);
      for(let j=0;j<7;j++)box(slide,edge,0,.072,.032-j*.005,.034,.023,.002).rotation.x=-.24;
      box(slide,black,0,.091,.028,.029,.01,.012);
      for(const s of [-1,1])box(slide,metal(0xc9d6ad),.009*s,.093,.034,.003,.003,.001);
      box(slide,black,0,.094,-.141,.005,.008,.01);
      box(slide,dark,0,.09,-.036,.022,.003,.033);
      tube(gun,dark,0,.074,-.134,.009,.038);
      box(mag,dark,0,-.058,.009,.034,.01,.044);
    }else{
      const data=new Uint8Array(128*128*4);
      for(let z=0;z<128;z++)for(let y=0;y<128;y++){
        const d=159+24*Math.sin(y*1.3+2*Math.sin(z*.049+y*.12))+10*Math.cos(3*y+z*.2);
        data.set([d,d*.51,d*.21,255],(z*128+y)*4);
      }
      wood.map=new THREE.DataTexture(data,128,128);wood.map.colorSpace=THREE.SRGBColorSpace;
      wood.map.wrapT=wood.map.wrapS=THREE.RepeatWrapping;wood.map.needsUpdate=true;wood.color.set(0xffffff);
      box(gun,steel,0,.063,-.086,.047,.061,.282,.005);
      tube(gun,steel,0,.088,-.079,.023,.25);
      for(let i=0;i<5;i++)tube(gun,edge,0,.088,-.04*i,.0236,.003);
      box(gun,black,0,.085,.044,.026,.015,.022);
      box(gun,wood,0,.042,.171,.041,.063,.236,.01).rotation.x=.09;
      tube(gun,steel,0,.069,-.46,.011,.48);
      tube(gun,black,0,.069,-.688,.015,.05);
      tube(gun,steel,0,.096,-.365,.012,.28);
      box(gun,wood,0,.059,-.301,.048,.052,.154,.009);
      tube(gun,wood,0,.092,-.30,.021,.142);
      for(const z of [-.224,-.378])box(gun,steel,0,.07,z,.05,.077,.012);
      for(let j=0;j<5;j++)box(gun,dark,0,.081,-.25-.024*j,.047,.007,.015);
      box(gun,steel,0,.085,-.49,.024,.043,.037).rotation.x=.41;
      box(gun,steel,0,.096,-.615,.014,.056,.025);
      add(gun, new THREE.TorusGeometry(.012,.0024,8,24),steel,0,.126,-.615);
      box(gun,black,0,.116,-.192,.031,.014,.07);
      for(const s of [-1,1]){
        box(gun,steel,s*.012,.127,-.166,.007,.01,.013);
        for(let i=0;i<4;i++)add(gun,new THREE.SphereGeometry(.0034,10,6),edge,s*.023,.068,-.063*i);
      }
      box(slide,steel,.033,.078,-.103,.031,.011,.015);
      const outline=new THREE.Shape();
      outline.moveTo(-.084,.04);outline.quadraticCurveTo(-.088,-.092,-.156,-.174);
      outline.lineTo(-.227,-.128);outline.quadraticCurveTo(-.174,-.067,-.17,.04);outline.closePath();
      add(mag,new THREE.ExtrudeGeometry(outline,{depth:.027,bevelThickness:.002,bevelSize:.002,bevelSegments:2}).rotateY(-Math.PI/2),black,.0135,0,0);
      for(const s of [-1,1])for(let i=0;i<3;i++){
        const z=-.105-i*.018,x=s*.016;
        const path=new THREE.QuadraticBezierCurve3(v(x,.02,z),v(x,-.069,z-.006),v(x,-.14+i*.01,z-.06));
        add(mag,new THREE.TubeGeometry(path,10,.0025,6,false),steel,0,0,0);
      }
    }
    return {gun,slide,mag};
  }
  function props(){
    const knife=ITEMS.knife({step:1.13}),torch=ITEMS.torch(),vodka=ITEMS.vodka();
    knife.rotation.z=-Math.PI/2;
    torch.position.y=.024;
    vodka.position.y=-.068;
    const glass=vodka.children[0].material;
    Object.assign(glass,{transmission:0,transparent:true,opacity:.26,depthWrite:false,roughness:.19});
    const liquid=new THREE.Mesh(new THREE.CylinderGeometry(.031,.031,.17,36).translate(0,.085,0),
      new THREE.MeshStandardMaterial({color:0xb6d6ee,transparent:true,opacity:.25,roughness:.22,depthWrite:false}));
    liquid.position.y=-.055;
    const cap=new THREE.Group();
    // Uzáver a horný krúžok sú v milimetrovom ráme fľaše.
    cap.add(vodka.children[4],vodka.children[6]);vodka.add(cap);
    vodka.add(liquid);liquid.scale.setScalar(1000);liquid.position.y=13;
    for(const obj of [knife,torch,vodka])obj.traverse(o=>{
      const mat=o.material;if(!mat?.isMeshStandardMaterial||mat.userData.handLit)return;
      mat.userData.handLit=true;mat.metalness=Math.min(.57,mat.metalness);
      if(mat.emissive.getHex()===0){
        mat.emissive.copy(mat.color).multiplyScalar(mat.map?.36:.18);mat.emissiveMap=mat.map;
      }
    });
    return {knife,torch,vodka,liquid,cap,pistol:firearm(false),rifle:firearm(true)};
  }
  function equip(V,id){
    if(V.avatar===id)return;
    const P=V.props||(V.props=props());
    const worn=arms(HAND_PROFILES[id]);
    for(const key of ['torch','knife','vodka']){
      const anchor=worn[key].userData.R.userData.grip;
      const socket=new THREE.Group();socket.scale.setScalar(1000);
      anchor.add(socket);socket.add(P[key]);
    }
    for(const key of ['pistol','rifle']){
      const gun=P[key].gun;
      worn[key].add(gun);gun.position.copy(worn[key].userData.hip);
    }
    const mats=new Set();
    for(const [key,g] of Object.entries(worn)){
      const old=V.items[key];
      if(old){V.root.remove(old);old.traverse(o=>{if(o.isMesh){o.geometry.dispose();mats.add(o.material);}});}
      V.items[key]=g;g.visible=false;V.root.add(g);
      g.traverse(o=>{if(o.isMesh)o.frustumCulled=false;});
    }
    mats.forEach(m=>{m.map?.dispose();m.dispose();});V.avatar=id;
  }
  const ease=(x,a,b)=>THREE.MathUtils.smoothstep(x,a,b);
  function beat(t){
    const wind=ease(t,0,.24)-ease(t,.24,.46);
    const hit=ease(t,.21,.49)-ease(t,.5,.92);
    return {wind,hit,twist:hit-.4*wind,guard:ease(t,0,.19)-ease(t,.65,1)};
  }
  function animate(g,V,key,dt,sp){
    const {R,L,home}=V.items[key].userData;
    const {wind,hit,twist,guard}=beat(1-V.swing);
    const pace=Math.min(1,sp/4.4),t=g.time;
    const breath=Math.sin(2.28*t)*.003,step=Math.sin(V.bob);
    const draw=ease(V.equipT,0,.35);
    V.root.position.set(step*.009*pace+V.sway.x,breath+.007*pace*Math.cos(2*V.bob)-V.sway.y-draw*.3,0);
    V.root.rotation.set(-draw*.72,V.sway.x*1.6,.02*pace*step);
    if(key==='rifle'||key==='pistol'){
      const long=key==='rifle',w=g.player.weapon,{gun,slide,mag}=V.props[key];
      const u=w.reloading>0?1-w.reloading/w.reloadTime:0;
      const tilt=ease(u,0,.22)-ease(u,.73,1),release=ease(u,.15,.37)-ease(u,.56,.76);
      V.aim=THREE.MathUtils.damp(V.aim,g.player.aiming&&!w.reloading?1:0,16,dt);
      const a=V.aim,kick=V.kick*V.kick*(1-.46*a);
      const {hip,offset}=V.items[key].userData;
      gun.position.copy(hip).lerp(v(0,long?-.135:-.101,long?-.369:-.368),a);
      gun.position.z+=kick*.028;
      gun.rotation.set((long?.046:.097)*kick+.26*tilt,.20*(1-a)+tilt*.35,-.6*tilt+.031*kick);
      slide.position.z=.029*kick;mag.position.y=-.23*release;
      R.position.copy(gun.position);R.quaternion.copy(gun.quaternion);
      L.position.copy(offset).applyQuaternion(gun.quaternion).add(gun.position);
      L.position.y-=release*.19;L.position.x-=release*.08;L.position.z+=release*(long?.17:.04);
      L.quaternion.copy(gun.quaternion);
      V.root.position.x*=1-a;V.root.position.y*=1-a*.88;
      // Výkyv zápästia je tlmený pri mierení.
      V.root.rotation.z+=.017*Math.sin(t*1.41)*(1-a);
      V.root.rotation.x+=.004*Math.sin(t*2.15)*(1-a);
      align(R);align(L);return;
    }
    if(key==='fist'){
      const run=ease(V.pace,4.4,7.6),a=Math.min(1,V.pace/2.5)*(1-guard);
      V.block=THREE.MathUtils.damp(V.block||0,g.player.aiming?1:0,17,dt);
      const block=Math.max(guard,V.block);
      for(const [arm,s] of [[R,1],[L,-1]]){
        const lead=V.side===s?1:0,swing=-s*Math.sin(V.step)*a;
        const punch=lead*hit,back=lead*wind;
        curl(arm,.48+.14*run+(.52-.14*run)*block);
        arm.position.set(s*(.19+.022*a-.03*swing-.066*block-.065*punch),
          -.16-.04*a+(.045+.029*run)*swing+.066*block+.061*punch-.026*back,
          -.345-swing*(.066+.062*run)-.29*punch+.055*back+.026*block);
        arm.rotation.set(.16+.27*swing+.28*punch,-s*(.22+.12*block),s*(.04+block*.35+punch*.88));
      }
      align(R);align(L);
      V.root.rotation.y+=V.side*twist*.058;
      V.root.position.z-=hit*.032;
      V.feet.rotation.y+=V.side*twist*.21;
      V.legs.skeleton.bones[V.side>0?1:5].rotation.x+=.23*twist;
      V.legs.skeleton.bones[V.side>0?6:2].rotation.x-=.19*guard;
      return;
    }
    R.position.copy(home);R.rotation.set(0,0,0);
    if(key==='knife'){
      R.position.x+=wind*.095-hit*.35;R.position.z+=wind*.04-hit*.232;
      R.position.y+=wind*.09+hit*.082;
      R.rotation.set(-.71*hit,.46*twist,.84*hit-.55*wind);
      L.position.set(-.211-.078*hit,-.157-.101*hit+.009*step,-.365+.054*guard);
      L.rotation.set(.26+.08*step,-.31,-.27-.13*twist);
    }
    if(key==='torch'){
      R.rotation.x=.07+Math.sin(t*1.9)*.018+.12*V.switchT;
      R.rotation.y=.27+V.sway.x;
    }
    if(key==='vodka'){
      const A=g.itemAnim,u=A?.kind==='vodka'?A.t:0;
      const drink=ease(u,.15,.73)-ease(u,1.25,1.85);
      V.props.cap.scale.setScalar(1-.9999*(ease(u,.04,.16)-ease(u,1.73,1.86)));
      V.props.liquid.scale.y=1000*Math.max(.02,1-.25*(g.vodka.sips+(!A?.done?ease(u,.66,1.2):0)));
      R.position.x-=drink*.141;R.position.y+=drink*.145;R.position.z+=drink*.083;
      R.rotation.set(drink*(1.73+.04*Math.sin(t*14)),0,-.12+drink*.14);
    }
    align(R);if(L)align(L);
  }
  return {arms,equip,animate,beat,curl};
})();
