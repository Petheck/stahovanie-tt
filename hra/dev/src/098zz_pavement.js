// Vonkajšia a vnútorná hrana chodníka v súradniciach námestia.
// Profil prechádza od špinavého rigola cez skosený obrubník po dláždenú plochu.
// Tie isté prierezy tvoria kolízne úseky a geometriu.
function squareWalkSections(emit){
  // [x,z, vnútorné x,z]; nárožia okolo parku sú oblúky.
  const path=[];
  const corner=(x,z,a)=>{
    for(let i=0;i<=7;i++){
      const t=a+i*Math.PI/14,c=Math.cos(t),s=Math.sin(t);
      path.push([x+3.89*c,z+3.89*s,x+.69*c,z+.69*s]);
    }
  };
  corner(-19.33,-23.69,Math.PI);
  path.push([-18,-27.5,-18,-24.39],[3.1,-27.15,3.1,-24.4]);
  corner(21.28,-23.77,-Math.PI/2);
  path.push([25.2,-22.26,21.82,-22.26],[25.29,20.2,21.79,20.2]);
  corner(21.3,25.24,0);
  path.push([1,28.76,1,24.49]);
  corner(-19.08,23.86,Math.PI/2);
  path.push([-23.1,0,-19.55,0],path[0]);
  const run=(points,ramps)=>{
    let along=0;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],len=Math.hypot(a[0]-b[0],a[1]-b[1]);
      const n=Math.max(1,Math.ceil(len/1.26));
      const slice=j=>{
        const [x,z,u,v]=a.map((p,k)=>lerp(p,b[k],j/n));
        const cut=ramps.reduce((f,[X,Z,w])=>Math.min(f,clamp((Math.hypot(x-X,z-Z)-w)*1.45,0,1)),1);
        return {x,z,u,v,h:.068+.066*cut,s:along+len*j/n};
      };
      for(let j=0;j<n;j++)emit(slice(j),slice(j+1));
      along+=len;
    }
  };
  run(path,[[25.2,-24.2,1.96],[25.2,21.45,2],[-23,25.9,1.85]]);
  // Vjazdy do zálivu pri gymnáziu, znížené nábehy oproti priechodom.
  run([[32.01,-42.08,41.96,-42.08],[32.12,-26.2,42,-26.2],[32.16,-23.1,42,-23.1],
       [32.63,-22.62,42,-22.62],[34.43,-22.53,42,-22.53],[34.83,-22.14,42,-22.14],
       [34.83,21.05,42,21.05],[34.49,21.49,42,21.49],[32.55,21.66,42,21.66],
       [32.08,22.03,42,22.03],[31.81,31.72,42,31.72]],[[32.13,-24.31,1.91],[32.08,22.15,2]]);
  run([[-21.45,-47.18,-21.45,-51.97],[2.5,-47.84,2.5,-52.25],[28.42,-48.35,28.42,-52.81],
       [31.85,-48.29,31.85,-52.9],[41.31,-48.27,41.31,-53.1]],[[2.6,-47.85,1.65]]);
}

function squareWalkPhysics(out,apron){
  // Križovatky majú Bézierove krivky, park má kruhové nárožia. Pod rigolom
  // pokračuje podklad cesty, aby v rozdiele oboch oblúkov nepresvital terén.
  const at=({x,z,u,v,s},d)=>{
    const t=d/Math.hypot(u-x,v-z);
    return [...SNP.world(x+(x-u)*t,z+(z-v)*t),d,s,4];
  };
  squareWalkSections((a,b)=>{
    out.push(...SNP.world(a.x,a.z),...SNP.world(b.x,b.z),...SNP.world(b.u,b.v),...SNP.world(a.u,a.v),(a.h+b.h)*.5);
    const i=at(a,-.08),j=at(b,-.08),k=at(a,1.96),l=at(b,1.96);
    apron(i,j,k);apron(k,j,l);
  });
}

function squareWalkMesh(root,city){
  const pos=[],uv=[],colors=[];
  const append=(a,b,c,d,brightness)=>{
    for(const p of [a,b,c,a,c,d]){
      const [x,y,z,s,t,tone]=p;
      pos.push(x,y,z);uv.push(s,t);
      const g=brightness*tone;
      colors.push(g,g*.96,g*.91);
    }
  };
  squareWalkSections((a,b)=>{
    function ring({x,z,u,v,h,s}){
      const w=Math.hypot(u-x,v-z);
      const at=(d,y,f)=>[x+(u-x)*d/w,y,z+(v-z)*d/w,s,d,f];
      return [
        at(-.255,.054,.21),at(-.04,.057,.088),at(0,.058,.043),
        at(0,h-.013,.39),at(.018,h+.006,.93),at(.205,h+.006,.79),
        at(.219,h-.002,.28),at(.24,h,.53),at(.39,h,.76),
        at(w-.07,h,.77),at(w,h-.013,.41),at(w,.0,.14)
      ];
    }
    const p=ring(a),q=ring(b);
    for(let i=1;i<p.length;i++)append(p[i-1],q[i-1],q[i],p[i],i===5?1.13:1);
  });
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.computeVertexNormals();
  const mat=new THREE.MeshStandardMaterial({map:TEX.concrete,vertexColors:true,roughness:.86,side:THREE.DoubleSide});
  mat.onBeforeCompile=sh=>{
    sh.uniforms.uGrain=streetUniforms.uAge;
    sh.uniforms.uStone=streetUniforms.uStone;
    sh.uniforms.uPbr=city.buildUni.uPbr;
    sh.uniforms.uWet=CITY_UNI.uWet;
    sh.fragmentShader='uniform sampler2D uGrain,uStone; uniform float uPbr,uWet;\n'+sh.fragmentShader
      .replace('#include <map_fragment>',`
        vec2 st=vMapUv;
        vec3 g=texture2D(uGrain,st/3.15).rgb;
        float grime=texture2D(uGrain,st/7.13).r;
        vec3 stone=texture2D(map,st*.35).rgb;
        stone=mix(stone,texture2D(uStone,st/3.71).rgb,uPbr*(.36+.55*grime));
        bool kerb=st.y<.216;
        vec2 span=kerb ? vec2(1.02,99.) : vec2(1.56,1.16);
        vec2 grid=(st-vec2(0.,kerb?-5.:.226))/span;
        float tint=fract(sin(dot(floor(grid),vec2(41.38,29.3)))*2481.31);
        vec2 joint=abs(fract(grid+.5)-.5)*span;
        float d=min(joint.x,joint.y)+.018*(g.g-.5);
        float aa=clamp(.45*length(fwidth(st)),.001,.071);
        float gap=1.-smoothstep(.004-aa,.009+aa,d);
        float wear=smoothstep(.57,.72,grime*.72+.38*g.r);
        diffuseColor.rgb*=mix(stone,vec3(dot(stone,vec3(.27,.58,.15))),.49);
        diffuseColor.rgb*=(.86+.37*tint)*(.48+.86*g.g)*(1.-.73*gap-.21*wear-.58*g.b);
        diffuseColor.rgb*=1.-.28*uWet;
      `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor-=uWet*(.16+.38*wear);
      `);
  };
  const walk=new THREE.Mesh(geo,mat);
  walk.receiveShadow=true;walk.layers.enable(28);root.add(walk);
}

// Šrafovanie je orezané na oblúk ostrova, šípka má vlastné reflexné čelo.
function squareIsland(kit){
  const {B,Y,put}=kit,rand=mulberry32(9104);
  const x0=22.44,z0=-37.97,r=2.86,paint=0xf5f2e7;
  for(const x of [20.29,22.31]){
    for(let i=0;i<6;i++)B(x,.144,z0+(i-2.5)*.95,.143,.174,.935,i%2?0xa9a396:0x938b82);
  }
  for(const side of [-1,1])for(const x of [20.76,21.84])
    B(x,.14,z0+side*r,1.065,.19,.18,0x948e84);
  B(21.3,.112,z0,2.01,.105,5.62,0x30291f);
  // Mach pri obrubníku a trsy trávy vyrastajúce z mulča.
  const blades=[],tints=[];
  for(let i=0;i<540;i++){
    const x=20.4+rand()*1.8,z=z0+(rand()-.5)*5.45;
    const h=(.032+rand()*.094)*(.69+.34*Math.sin(5.1*x+3*z));
    for(let j=0;j<7;j++){
      const a=j*2.39+rand(),s=Math.sin(a),c=Math.cos(a),q=rand()*.054;
      const X=x+q*c,Z=z+q*s,shade=.32+rand()*.68;
      blades.push(X-s*.007,.163,Z+c*.007,X+s*.007,.163,Z-c*.007,X+c*h*.65,.167+h*rand(),Z+s*h*.65);
      for(const f of [.41,.53,1.25])tints.push(.146*f*shade,.153*f*shade,.047*f*shade);
    }
    if(i%3===0)B(x,.167,z,.024+rand()*.053,.009+rand()*.014,.015+rand()*.028,[0x614731,0x453526,0x8e7955][i%7%3],0,0,rand()*6.28);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(blades,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));geo.computeVertexNormals();
  const grass=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  grass.receiveShadow=true;kit.root.add(grass);
  const mark=[];
  // Rovnice šikmých pásov z = z0 + k + .43*(x - x0).
  const edge=k=>(Math.sqrt(1.1849*r*r-k*k)-.43*k)/1.1849;
  for(let i=-3;i<=3;i++){
    const p=i*.806-.179,q=p+.358;
    for(let j=0;j<5;j++){
      const a=lerp(p,q,j/5),b=lerp(p,q,(j+1)/5);
      const A=[x0,.073,z0+a],C=[x0+edge(b),.073,z0+b+.43*edge(b)];
      mark.push(...A,...C,x0+edge(a),.073,z0+a+.43*edge(a),...A,x0,.073,z0+b,...C);
    }
  }
  for(let i=0;i<48;i++){
    const pt=(j,w)=>[x0+Math.sin(j*Math.PI/48)*w,.073,z0-Math.cos(j*Math.PI/48)*w];
    const a=pt(i,r),b=pt(i+1,r),c=pt(i+1,r+.128),d=pt(i,r+.128);
    mark.push(...a,...b,...c,...a,...c,...d);
  }
  const hatch=new THREE.BufferGeometry();
  hatch.setAttribute('position',new THREE.Float32BufferAttribute(mark,3));hatch.computeVertexNormals();
  put(hatch,paint,3);
  Y(22.54,.95,z0,.026,.043,1.85,0x929291);
  Y(22.54,.121,z0,.092,.121,.121,0x595a5b);
  put(new THREE.CylinderGeometry(.401,.401,.049,40).rotateZ(Math.PI/2).translate(22.54,1.68,z0),0x6a7074,2);
  const face=document.createElement('canvas');face.width=face.height=256;
  const g=face.getContext('2d');
  g.fillStyle='#eeeade';g.fillRect(0,0,256,256);
  g.fillStyle='#205298';g.beginPath();g.arc(128,128,119,0,Math.PI*2);g.fill();
  g.fillStyle='white';g.translate(128,128);g.rotate(Math.PI/4);g.beginPath();g.moveTo(-92,-15);
  for(const [x,y] of [[15,-15],[15,-53],[98,0],[15,53],[15,15],[-92,15]])g.lineTo(x,y);
  g.fill();
  const map=new THREE.CanvasTexture(face);map.colorSpace=THREE.SRGBColorSpace;
  const sign=new THREE.Mesh(new THREE.CircleGeometry(.399,40),new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:0x6d7380,roughness:.43}));
  sign.position.set(22.57,1.68,z0);sign.rotation.y=Math.PI/2;
  kit.root.add(sign);
}
