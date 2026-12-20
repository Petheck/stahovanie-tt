// Jednotky modelára sú mm. Úchop je sústredený okolo osi Y, +Z smeruje ku kamere.
const HANDS=(()=>{
  const v=(...p)=>new THREE.Vector3(...p);
  const rad=Math.PI*2;
  // Voľný úchop AK. Menšie vytočenie nechá pri krížiku medzeru.
  // Sklon odvodíme z osi rúry (69 mm nad úchopom), aby smerovala do stredu.
  const rifleHip=v(.165,-.184,-.29), rifleYaw=.156;
  const depth=rifleHip.x/Math.tan(rifleYaw);
  const riflePitch=Math.asin(-rifleHip.y/Math.hypot(depth,.069))-Math.atan2(.069,depth);
  // UV, pôvodná váha štyroch vplyvov a tri mapy z dodaných modelov.
  let atlas;
  async function load({night=false}={}){
    if(atlas)return;
    const loader=new THREE.TextureLoader();
    const [map,normalMap,spec]=await Promise.all([PALM.color,PALM.normal,PALM.spec].map(url=>loader.loadAsync(url)));
    map.colorSpace=THREE.SRGBColorSpace;
    for(const tex of [map,normalMap,spec]){tex.flipY=false;tex.anisotropy=4;tex.needsUpdate=true;}
    // Drobné póry s jemnou jamkou a svetlým lemom. Mip úrovne potláčajú
    // blikanie na diaľku, pri pohybe zostávajú naviazané na UV.
    const size=256,bytes=new Uint8Array(size*size*4);
    let seed=127;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<bytes.length;i+=4){
      bytes[i]=119+Math.floor(random()*18);bytes[i+1]=112+random()*32;
      bytes[i+2]=128;bytes[i+3]=255;
    }
    for(let i=0;i<3150;i++){
      const x=Math.floor(random()*size),y=Math.floor(random()*size);
      const n=(x+y*size)*4;
      bytes[n]=38+random()*52;bytes[(n+size*4+4)%bytes.length]=159+random()*26;
    }
    const pores=new THREE.DataTexture(bytes,size,size);
    pores.wrapS=pores.wrapT=THREE.RepeatWrapping;
    pores.generateMipmaps=true;pores.minFilter=THREE.LinearMipmapLinearFilter;
    pores.magFilter=THREE.LinearFilter;pores.needsUpdate=true;
    atlas={map,normalMap,spec,pores,night};
  }
  function dermis(p){
    const glove=p.style==='gloves';
    if(glove)return null;
    const tint=new THREE.Color(p.skin);
    const ref=new THREE.Color('#b0816b');
    tint.setRGB(tint.r/ref.r,tint.g/ref.g,tint.b/ref.b);
    const material=new THREE.MeshStandardMaterial({color:tint,map:atlas.map,
      normalMap:atlas.normalMap,normalScale:new THREE.Vector2(.97,-.97),
      emissive:tint.clone().multiplyScalar(atlas.night?.027:.105),emissiveMap:atlas.map,roughness:.65,
      vertexColors:true});
    material.onBeforeCompile=shader=>{
      // V meste má prevládať smerové svetlo mesiaca, lámp a zábleskov.
      shader.uniforms.fillLight={value:atlas.night?.33:1};
      shader.uniforms.skinSpec={value:atlas.spec};shader.uniforms.pores={value:atlas.pores};
      shader.vertexShader='varying vec3 restPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nrestPoint = position;');
      shader.fragmentShader='varying vec3 restPoint; uniform float fillLight; uniform sampler2D skinSpec,pores;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        // V priestore väzobnej pózy zostáva veľkosť pórov rovnaká aj na predlaktí.
        vec2 st = vec2(restPoint.x + restPoint.y*.87,restPoint.z-restPoint.y*.32);
        float forearm = smoothstep(63., 131., restPoint.z);
        vec2 detail=mix(texture2D(pores,vMapUv*5.7).rg,texture2D(pores,st*.019).rg,forearm)-.5;
        float freckles=texture2D(pores,st*.0043).r;
        diffuseColor.rgb *= 1.0 - vec3(.23,.29,.35)*forearm*(1.-smoothstep(.19,.36,freckles));
        float oil = texture2D(skinSpec, vMapUv).g + .35*detail.x;
        diffuseColor.rgb *= 1.0+.36*detail.x+.19*detail.y;
        roughnessFactor = clamp(.68 - .53 * oil, .29, .72);
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=normalize(normal+vec3(dFdx(detail.x),dFdy(detail.x),0.0)*.33);
      `).replace('#include <opaque_fragment>',`
        // Mäkké bočné svetlo, čiastočný priesvit tenkých okrajov.
        float rim = pow(clamp(1.0-dot(normal,normalize(vViewPosition)),0.,1.),2.4);
        float fill = .5+.5*dot(normal,normalize(vec3(-.6,.72,.28)));
        outgoingLight += fillLight * diffuseColor.rgb * (vec3(.30,.34,.41)*fill*fill +
          vec3(.32,.092,.047)*rim);
        #include <opaque_fragment>
      `);
    };
    return material;
  }
  function palmGeometry(p){
    const W=p.width,L=p.length;
    const scaled=([x,y,z])=>v(x*W,y*W,z*L);
    const pos=[],uv=[],weights=[],ids=[],color=[];
    for(const row of PALM.verts){
      const [x,y,z,u,t]=row;
      pos.push(...scaled(row).toArray());uv.push(u,t);
      const influences=[];
      const wrist=THREE.MathUtils.smoothstep(z,64,114);
      for(let j=5;j<row.length;j+=2)influences.push([row[j],row[j+1]*(1-wrist)]);
      influences.push([16,wrist]);influences.sort((a,b)=>b[1]-a[1]);
      let sum=0;
      for(let i=0;i<4;i++){const [id,f]=influences[i]||[0,0];ids.push(id);weights.push(f);sum+=f;}
      for(let i=1;i<=4;i++)weights[weights.length-i]/=sum||1;
      const back=THREE.MathUtils.smoothstep(x,-14,9);
      const ao=.72+.27*back+.08*THREE.MathUtils.smoothstep(z,11,45);
      color.push(ao,ao*(.92+.08*back),ao*(.89+.11*back));
    }
    // Predlaktie vyrastá z tej istej hraničnej slučky ako dlaň. Zachovaj aj
    // duplikáty na UV švoch, orientáciu trojuholníkov a váhy zápästia.
    const idx=PALM.idx.slice(),edges=new Map();
    for(let i=0;i<PALM.idx.length;i+=3)for(let k=0;k<3;k++){
      const a=idx[i+k],b=idx[i+(k+1)%3];
      if(PALM.verts[a][4]<.973||PALM.verts[b][4]<.973)continue;
      if(!edges.delete(b+','+a))edges.set(a+','+b,[a,b]);
    }
    const rim=[...new Set([...edges.values()].flat())];
    let last=new Map(rim.map(i=>[i,i]));
    for(const [z,rx,ry] of [[124,22,26],[135,23,27],[155,24,29],[183,26,32],
        [204,29,34],[231,32,37],[267,37,42],[305,40,44],[390,36,39],[900,43,47]]){
      const next=new Map();
      for(const i of rim){
        const [x,y,,u]=PALM.verts[i],angle=Math.atan2((y-1)/26,x/22);
        const t=THREE.MathUtils.smoothstep(z,118,154);
        const a=angle-.17*THREE.MathUtils.smoothstep(z,124,310);
        const tendon=.55*Math.sin(a*4+.4)+.27*Math.sin(a*9+z*.017);
        next.set(i,pos.length/3);
        pos.push(W*THREE.MathUtils.lerp(x,Math.cos(a)*(rx+tendon),t),
          W*THREE.MathUtils.lerp(y,1+Math.sin(a)*(ry+tendon),t),z*L);
        uv.push(u,.939+.034*Math.cos((z-118)*.031));
        weights.push(1,0,0,0);ids.push(16,0,0,0);
        const back=THREE.MathUtils.smoothstep(x,-14,9);
        const shade=THREE.MathUtils.lerp(.8+.27*back,.92+.065*Math.cos(a)+.045*tendon,t);
        color.push(shade,shade*(.92+.08*back),shade*(.89+.11*back));
      }
      for(const [a,b] of edges.values())idx.push(last.get(b),last.get(a),next.get(a),last.get(b),next.get(a),next.get(b));
      last=next;
    }
    const geo=new THREE.BufferGeometry();
    for(const [key,data,size] of [['position',pos,3],['uv',uv,2],['skinWeight',weights,4],['color',color,3]])
      geo.setAttribute(key,new THREE.Float32BufferAttribute(data,size));
    geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(ids,4));geo.setIndex(idx);
    geo.computeVertexNormals();
    // Spoj normály rozdelené UV švom, aby svetlo nekreslilo čiary medzi článkami.
    const n=geo.attributes.normal,shared=new Map(),vertices=[];
    for(let i=0;i<n.count;i++){
      const k=pos.slice(3*i,3*i+3).join();
      if(!shared.has(k))shared.set(k,v());
      const sum=shared.get(k);sum.add(v().fromBufferAttribute(n,i));vertices.push(sum);
    }
    vertices.forEach((s,i)=>{s.normalize();n.setXYZ(i,s.x,s.y,s.z);});
    return geo;
  }
  function palm(p,material,right,geo){
    const scaled=([x,y,z])=>v(x*p.width,y*p.width,z*p.length);
    const mesh=new THREE.SkinnedMesh(geo,material);
    const pivot=PALM.joints.map(scaled);pivot.push(scaled([0,0,85]));
    const bones=pivot.map((q,i)=>{
      const b=new THREE.Bone();b.name=(right?'R':'L')+['_palm','_thumb','_index','_middle','_ring','_little','_wrist'][Math.ceil(i/3)]+i;
      return b;
    });
    mesh.add(bones[0]);
    for(let i=1;i<bones.length;i++){
      const parent=(i-1)%3===0?0:i-1;
      bones[parent].add(bones[i]);bones[i].position.copy(pivot[i]);
      if(parent)bones[i].position.sub(pivot[parent]);
    }
    mesh.bind(new THREE.Skeleton(bones));
    return {mesh,bones,pivot};
  }
  // Smer každého článku v priestore dlane. Orientácia sa následne prenesie
  // do jeho rodiča, takže kĺby pri zatváraní nemenia dĺžku prsta.
  // V reze úchopu nájdi dotyčnicu pre každý článok vrátane hrúbky bruška.
  // Elipsa je prepočítaná do jednotkovej kružnice. Zohľadní aj odlišné
  // dĺžky prstov a šírku dlane konkrétnej postavy.
  function wrapFinger(hand,mode,f,rest){
    const axes={knife:[9,15],torch:[16,16],vodka:[34,34],pistol:[15,21],
      rifle:[15,21],support:[27,24],cradle:[29,31],press:[15,21]}[mode];
    if(!axes)return null;
    const {mesh,pivot}=hand;
    const start=pivot[1+3*f].clone().applyQuaternion(mesh.quaternion).add(mesh.position);
    let x=start.x,z=start.z,angle=-.5;
    const turns=[];
    for(let j=0;j<3;j++){
      const pad=[9.4,8.7,7.2][j]*(f===4?.88:1)*pivot[4].y/31.46;
      const a=axes[0]+pad,b=axes[1]+pad;
      const X=x/a,Z=z/b;
      const tangent=Math.atan2(-Z,X)+Math.acos(Math.min(1,1/Math.hypot(X,Z)));
      let next=Math.atan2(a*Math.sin(tangent),b*Math.cos(tangent));
      if(next<angle-.4)next+=rad;
      angle=THREE.MathUtils.clamp(next,angle+.04,angle+[1.93,1.91,1.48][j]);
      const len=rest[j];
      x-=Math.sin(angle)*len;z-=Math.cos(angle)*len;
      turns.push(angle-mesh.rotation.y);
    }
    return turns;
  }
  function jointPose(hand,pose,side){
    const {pivot}=hand;
    const tips=[[-63,39,-27],[-43,22,-79],[-54,-6,-81],[-48,-27,-67],[-35,-43,-52]];
    const W=pivot[4].y/31.46,L=pivot[0].z/94.67;
    const fingers={
      // absolútne uhly jednotlivých článkov v stupňoch
      open:[12,29,44],fist:[84,177,243],knife:[62,156,225],torch:[57,147,212],
      support:[39,109,170],vodka:[31,88,135],pistol:[52,137,202],rifle:[53,139,200],
      cradle:[36,106,155],trigger:[26,109,148],press:[28,126,155]
    };
    const plan=[];
    for(let f=0;f<5;f++){
      const m=1+3*f;
      const trigger=f===1&&side===1&&['pistol','rifle','press'].includes(pose);
      const wrap=f&&!trigger?wrapFinger(hand,pose,f,[pivot[m].distanceTo(pivot[m+1]),pivot[m+1].distanceTo(pivot[m+2]),23*L]):null;
      let parent=new THREE.Quaternion();
      for(let j=0;j<3;j++){
        const i=1+3*f+j;
        const to=j<2?pivot[i+1]:v(...tips[f]).multiply(v(W,W,L));
        const forward=to.clone().sub(pivot[i]).normalize();
        let target;
        if(!f){
          const path={
            open:[[-.58,.57,-.61],[-.37,.19,-.9],[-.23,.04,-1]],
            fist:[[-.42,.22,-.88],[-.38,-.16,-.90],[-.16,-.95,-.29]],
            knife:[[-.60,.55,-.58],[-.49,.14,-.86],[-.44,-.44,-.78]],
            torch:[[-.81,.21,-.57],[-.39,-.27,-.88],[-.13,-.94,-.35]],
            vodka:[[-.78,.31,-.54],[-.58,.11,-.8],[-.1,-.24,-.96]],
            support:[[-.75,.50,-.43],[-.50,.86,-.10],[-.20,.95,-.13]],
            cradle:[[-.74,.35,-.57],[-.38,.12,-.91],[-.04,.02,-1]],
            pistol:[[-.74,.42,-.53],[-.38,.15,-.91],[-.22,.02,-.97]]
          };
          const axis=path[pose]||path.pistol;
          target=v(...axis[j]).normalize();
        }else{

          const base=fingers[trigger&&pose!=='press'?'trigger':pose==='press'&&!trigger?'pistol':pose][j];
          const extra=pose==='open'?(f-2)*[5,9,10][j]:trigger?0:(f-2)*[2.7,4,3][j];
          const a=wrap?wrap[j]:(base+extra)*Math.PI/180;
          target=v(-Math.sin(a),trigger?.054:(2.5-f)*(pose==='open'?.082:.021),-Math.cos(a)).normalize();
        }
        const global=new THREE.Quaternion().setFromUnitVectors(forward,target);
        // Pri veľmi zatvorenej pästi sa vyhni preklopeniu posledného článku.
        if(f&&j===2&&pose==='fist')global.setFromAxisAngle(v(0,1,0),Math.PI*1.35-Math.atan2(-forward.x,-forward.z));
        plan[i]=parent.clone().invert().multiply(global);
        parent=global;
      }
    }
    return plan;
  }
  function curl(arm,amount){
    const {bones,relaxed,hold,mode}=arm.userData;
    for(let i=1;i<16;i++){
      const finger=Math.floor((i-1)/3),joint=(i-1)%3;
      const lag=mode==='fist'?(finger===0?.34:.04*(4-finger)+joint*.058):0;
      const delay=mode==='open'?joint*.024:lag;
      const f=THREE.MathUtils.smoothstep(amount,delay,1);
      bones[i].quaternion.copy(relaxed[i]).slerp(hold[i],f);
    }
    arm.userData.flex=amount;
  }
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

    return {geometry:palmGeometry(profile),hand:glove?texture(mat(skin,.55),true):dermis(profile),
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
    const mode=pose==='pistol'&&side<0?'cradle':pose;
    const W=p.width,L=p.length;
    const hand=palm(p,m.hand,side>0,m.geometry),{mesh,bones}=hand;
    mesh.receiveShadow=atlas.night;
    grip.add(mesh);
    const radius={open:2,fist:1,knife:9,torch:15.5,support:27,vodka:34,rifle:16,pistol:16,cradle:30}[mode];
    const angles={knife:[0,0],torch:[1.89,-.11],support:[-Math.PI/2,-Math.PI/2],vodka:[-.06,.13],open:[.19,-.29],fist:[.07,-.2],cradle:[-.2,.09]};
    const [pitch,roll]=angles[mode]||[-.14,0];
    grip.rotation.set(pitch,0,roll,mode==='support'?'ZXY':'XYZ');
    mesh.position.set(radius+14*W,mode==='cradle'?-6:mode==='knife'?3:0,mode==='fist'?6:mode==='vodka'?-6:mode==='torch'?-3:mode==='knife'?8:0);
    mesh.rotation.y=mode==='vodka'?-.025:mode==='cradle'?-.08:-.19;
    if(mode==='knife')mesh.rotation.x=.12;
    // Ľavá dlaň pod drevom, hánky pri pravom okraji a palec vľavo.
    if(mode==='support'){mesh.position.z=-17*L;mesh.rotation.y=.03;}
    const wrist=v(0,0,(mode==='knife'?6:32)*L);
    const dir=v(0,0,1);
    const ring=(t,a,b,c=1)=>[...wrist.clone().addScaledVector(dir,t).toArray(),a*W,b*W,c];
    const band=(material,list,fold=0)=>loft(arm,material,list.map(k=>ring(...k)),[0,1,0],22,fold);
    const bare=['bare','rolled','watch','wrap'].includes(p.style);

    if(!bare||p.style==='rolled'){
      const at=p.style==='rolled'?143:p.style==='suit'?22:12;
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
    bones[16].add(elbow);
    for(const o of arm.children.slice(1))elbow.add(o);
    const fire=mode==='pistol'||mode==='rifle';
    const relaxed=jointPose(hand,fire?mode:'open',side);
    const hold=jointPose(hand,fire?'press':mode==='open'?'fist':mode,side);
    arm.userData={grip,mesh,bones,elbow,dir,side,relaxed,hold,mode};
    curl(arm,fire?0:mode==='open'?.13:mode==='fist'?.38:1);
    return arm;
  }
  // Lakeť sa pohybuje mimo záberu a predlaktie sa otáča okolo zápästia.
  function align(arm){
    const {bones,grip,side,mesh}=arm.userData;
    // Ruka a zápästie sú súčasťou rovnakej siete. Otočenie sa rozloží cez zápästie.
    const dest=(arm.userData.mode==='knife'?v(.378,-.283,.06):v(side*.29,-.32,.06)).sub(arm.position).applyQuaternion(arm.quaternion.clone().invert());
    dest.x*=side;
    dest.multiplyScalar(1000).applyQuaternion(grip.quaternion.clone().invert()).sub(mesh.position)
      .applyQuaternion(mesh.quaternion.clone().invert()).sub(bones[16].position);
    bones[16].quaternion.setFromUnitVectors(v(0,0,1),dest.normalize());
  }
  function arms(profile){
    const m=fabric(profile),poses={};
    for(const key of ['fist','torch','vodka','knife','pistol','rifle']){
      const g=new THREE.Group();g.name=key;
      const R=model(profile,m,key,1);
      const L=key==='fist'?model(profile,m,'fist',-1):key==='knife'?model(profile,m,'open',-1):key==='rifle'?model(profile,m,'support',-1):key==='pistol'?model(profile,m,'pistol',-1):null;
      g.add(R);
      if(L){g.add(L);L.position.set(-.204,-.154,-.364);L.rotation.set(.16,-.32,-.22);}
      g.userData={R,L};
      if(key==='fist')R.position.set(.204,-.154,-.364);
      else if(key==='pistol'||key==='rifle'){
        const rifle=key==='rifle';
        if(rifle)R.position.copy(rifleHip);else R.position.set(.132,-.157,-.398);
        L.position.copy(R.position).add(rifle?v(0,.059,-.3):v(0,-.013,-.009));
        g.userData.hip=R.position.clone();g.userData.offset=L.position.clone().sub(R.position);
      }else {
        const pos={knife:[.123,-.097,-.26],torch:[.182,-.136,-.334],vodka:[.195,-.17,-.37]}[key];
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
    const trigger=box(gun,edge,0,.035,-.037,.007,.023,.006);
    trigger.rotation.x=.31;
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
    return {gun,slide,mag,trigger};
  }
  function props(){
    const knife=ITEMS.knife({step:1.13}),torch=ITEMS.torch(),vodka=ITEMS.vodka();
    knife.rotation.set(0,-Math.PI/2,-Math.PI/2);
    torch.rotation.x=Math.PI;torch.position.y=-.024;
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
    const mats=new Set(),geometries=new Set();
    for(const [key,g] of Object.entries(worn)){
      const old=V.items[key];
      if(old){V.root.remove(old);old.traverse(o=>{if(o.isMesh){o.skeleton?.dispose();geometries.add(o.geometry);mats.add(o.material);}});}
      V.items[key]=g;g.visible=false;V.root.add(g);
      g.traverse(o=>{if(o.isMesh)o.frustumCulled=false;});
    }
    geometries.forEach(geo=>geo.dispose());
    mats.forEach(m=>{if(m.map!==atlas.map)m.map?.dispose();m.dispose();});V.avatar=id;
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
    // Zápästia dobehnú otočenie kamery o niečo neskôr ako ramená.
    V.lagX=THREE.MathUtils.damp(V.lagX||0,V.sway.x,8,dt);
    V.lagY=THREE.MathUtils.damp(V.lagY||0,V.sway.y,8,dt);
    const yaw=(V.sway.x-V.lagX)*2.8,pitch=(V.lagY-V.sway.y)*2.2;
    const pulse=.012*Math.sin(2.28*t+.45)+.004*Math.sin(6.6*t);
    V.root.position.set(step*.009*pace+V.sway.x,breath+.007*pace*Math.cos(2*V.bob)-V.sway.y-draw*.3,0);
    V.root.rotation.set(-draw*.72+pitch,V.sway.x*1.6+yaw,.02*pace*step+pulse*.5);
    if(key==='rifle'||key==='pistol'){
      const long=key==='rifle',w=g.player.weapon,{gun,slide,mag}=V.props[key];
      const u=w.reloading>0?1-w.reloading/w.reloadTime:0;
      const tilt=ease(u,0,.22)-ease(u,.73,1),release=ease(u,.15,.37)-ease(u,.56,.76);
      V.aim=THREE.MathUtils.damp(V.aim,g.player.aiming&&!w.reloading?1:0,16,dt);
      const a=V.aim,kick=V.kick*V.kick*(1-.46*a);
      const retrieve=ease(u,.03,.17)-ease(u,.83,.97);
      const reach=ease(u,.06,.19)-ease(u,.78,.94);
      const lift=ease(u,.28,.46)-ease(u,.52,.73);
      const trigger=V.kick>0?Math.min(1,V.kick*2.7):0;
      V.squeeze=THREE.MathUtils.damp(V.squeeze||0,trigger,trigger>0?52:17,dt);
      const {hip,offset}=V.items[key].userData;
      gun.position.copy(hip).lerp(v(0,long?-.135:-.101,long?-.369:-.368),a);
      gun.position.z+=kick*.028;
      const hipPitch=long ? riflePitch*(1-a)*(1-tilt) : 0;
      gun.rotation.set(hipPitch+(long?.046:.097)*kick+.26*tilt,(long?rifleYaw:.20)*(1-a)+tilt*.35,-.6*tilt+.031*kick);
      V.props[key].trigger.rotation.x=.31-.48*V.squeeze;
      V.props[key].trigger.position.z=-.037+.003*V.squeeze;
      curl(R,V.squeeze);
      curl(L,1-.59*(retrieve-release)-.18*release);
      slide.position.z=.029*kick;mag.position.y=-.23*release;
      R.position.copy(gun.position);R.quaternion.copy(gun.quaternion);
      // Podporná ruka najprv povolí úchop, prejde pod zásobník,
      // sprevádza ho pri pohybe a až po zasunutí opäť zovrie zbraň.
      const seat=long?v(-.018,-.073,-.123):v(-.015,-.054,.008);
      L.position.copy(offset).lerp(seat,reach);
      L.position.y-=release*.23+.042*(retrieve-release);
      L.position.x-=.056*lift+.034*Math.sin(reach*Math.PI);
      L.position.z+=lift*.05;
      L.position.applyQuaternion(gun.quaternion).add(gun.position);
      L.quaternion.copy(gun.quaternion);
      if(long){
        // Pri prebití ľavá ruka prejde zo spodného úchopu na zvislý zásobník.
        L.userData.grip.rotation.set(-Math.PI/2*(1-reach),0,-Math.PI/2*(1-reach),'ZXY');
      }
      L.rotateX((long?.10:.24)*reach);L.rotateZ(-.22*retrieve);
      mag.position.x=-.056*lift;mag.position.z=.05*lift;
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
        const rest=.34+.18*run+.032*Math.sin(2.28*t+s*.63)-.067*swing;
        curl(arm,rest+(1-rest)*block);
        arm.position.set(s*(.19+.022*a-.03*swing-.066*block-.065*punch),
          -.16-.04*a+(.045+.029*run)*swing+.066*block+.061*punch-.026*back,
          -.345-swing*(.066+.062*run)-.29*punch+.055*back+.026*block);
        arm.rotation.set(.16+.27*swing+.28*punch+.055*a*Math.cos(V.step)*s,
          -s*(.22+.12*block)+yaw*.5,s*(.04+block*.35+punch*.88+pulse));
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
      const t=1-V.swing;
      // Náprah doľava, stred rezu pri zásahu (t = .48), spätný rez a stiahnutie ruky.
      const windup=ease(t,0,.32)-ease(t,.32,.66);
      const slice=ease(t,.32,.66)-ease(t,.66,.85);
      const back=ease(t,.66,.85)-ease(t,.85,1);
      const reach=ease(t,.08,.48)-ease(t,.79,1);
      const bend=ease(t,.13,.36)-ease(t,.36,.57);
      const follow=ease(t,.48,.7)-ease(t,.7,.86);
      const guard=ease(t,0,.25)-ease(t,.82,1);
      R.position.x+=-.296*windup+.214*slice-.258*back;
      R.position.y+=.05*windup-.048*reach-.022*slice+.077*back;
      R.position.z-=.225*reach+.055*windup+.046*slice+.018*back;
      R.rotation.set(-.07+.54*bend+.39*back-.14*reach-.07*follow,.85+.18*windup-.12*reach-.38*slice,
        -.025+.82*bend+.78*back-1.04*follow+pulse,'ZXY');
      L.position.set(-.17-.052*guard,-.127-.049*guard+.006*step,-.32+.045*guard);
      curl(R,.96+.04*guard);
      curl(L,.31+.038*step+.19*guard);
      L.rotation.set(.21,-.38,-.88-.15*guard);
    }
    if(key==='torch'){
      curl(R,.98-.08*V.switchT);R.rotation.x=-.095+Math.sin(t*1.9)*.018+.12*V.switchT;
      R.rotation.y=.16+V.sway.x;
    }
    if(key==='vodka'){
      const A=g.itemAnim,u=A?.kind==='vodka'?A.t:0;
      const drink=ease(u,.15,.73)-ease(u,1.25,1.85);
      V.props.cap.scale.setScalar(1-.9999*(ease(u,.04,.16)-ease(u,1.73,1.86)));
      V.props.liquid.scale.y=1000*Math.max(.02,1-.25*(g.vodka.sips+(!A?.done?ease(u,.66,1.2):0)));
      R.position.x-=drink*.141;R.position.y+=drink*.145;R.position.z+=drink*.083;
      R.rotation.set(drink*(1.73+.04*Math.sin(t*14)),.10*drink,-.12+drink*.14+pulse);
      curl(R,.97+.03*drink);
    }
    align(R);if(L)align(L);
  }
  return {load,arms,equip,animate,beat,curl,firearm};
})();
