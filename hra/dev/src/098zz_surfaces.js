// Po daždi. Všetky náhodné voľby sú viazané na geometriu ulice, aj po posune počiatku sveta.
function pavementRandom(x, z) {
  let n = Math.imul(Math.round(x * 32), 73856093) ^ Math.imul(Math.round(z * 32), 19349663);
  return () => {
    n = (n + 0x9e3779b9) | 0;
    let a = Math.imul(n ^ (n >>> 16), 0x21f0aaad);
    a = Math.imul(a ^ (a >>> 15), 0x735a2d97);
    return ((a ^ (a >>> 15)) >>> 0) / 4294967296;
  };
}

// Nahradí dvojicu trojuholníkov prstencami okolo skutočnej priehlbiny.
// Vonkajšie hrany ostanú spoločné so susednými pásmi. Na svahu a na moste pás nemeníme.
function erodeBand(b, quad, y, tri, sites) {
  const [a,c,d,e] = quad, len = c[3]-a[3], width = Math.abs(e[2]-a[2]);
  const walk = b.m === 'walk';
  if (len < 7 || width > 12 || width < 2.4) return false;
  const rand = pavementRandom(a[0]+e[0]*.63, a[1]+e[1]*.63);
  if (rand() > Math.min(.95, len/(walk ? 61 : 44))) return false;
  if (quad.some(q => Math.abs(TERR.h(q[0], q[1])) > .006)) return false;
  // Iba konvexné štvoruholníky s približne rovnobežnými okrajmi.
  if (Math.abs(Math.hypot(c[0]-a[0],c[1]-a[1])-len) > len*.18 ||
      Math.abs(Math.hypot(d[0]-e[0],d[1]-e[1])-len) > len*.18) return false;
  const mix = (x,z,t) => x + (z-x)*t;
  function point(t,s,h=0,wear=0) {
    return [0,1,2,3,4].map(i=>mix(mix(a[i],c[i],t),mix(e[i],d[i],t),s)).concat(h,wear);
  }
  const along = .19 + .62*rand(), side = rand()>.5 ? 1 : -1;
  const across = walk ? .28+rand()*.45 : .5+side*(.21+rand()*.10);
  const rx = (.23+rand()*(walk?.33:.58))/len;
  const rz = (.15+rand()*(walk?.19:.25))/width;
  const depth = walk ? .038+.019*rand() : .019+.012*rand();
  const centre = point(along,across,-depth,1);
  if (Math.abs(TERR.h(centre[0],centre[1])) > .006) return false;
  const rings = [[],[],[]], n = 16;
  for (let j=0; j<n; j++) {
    const angle = j*2*Math.PI/n - 3*Math.PI/4;
    const dx = Math.cos(angle)*rx, dz = Math.sin(angle)*rz;
    const at = (f,h,w) => point(along+dx*f,across+dz*f,h,w);
    const r = .69+rand()*.45;
    rings[0].push(at(1.34,0,0));
    rings[1].push(at(r, .004*rand(),.37));
    rings[2].push(at(r*(.73+.19*rand()), -depth,.93));
  }
  for (let j=0; j<n; j++) {
    const k=(j+1)%n, edge=Math.floor(j/4);
    // Od rohu po dotyčnicu oválu a od nej k ďalšiemu rohu.
    if (j%4===2) tri(b,quad[edge],quad[(edge+1)%4],rings[0][j],y);
    tri(b,quad[(edge+(j%4>=2?1:0))%4],rings[0][j],rings[0][k],y);
    for(let i=0;i<2;i++){
      const lo=rings[i], hi=rings[i+1];
      tri(b,lo[j],lo[k],hi[k],y); tri(b,lo[j],hi[k],hi[j],y);
    }
    tri(b,rings[2][j],rings[2][k],centre,y);
  }
  sites.push({x:centre[0],z:centre[1],y:y-depth,walk,depth,dx:(c[0]-a[0])/len,dz:(c[1]-a[1])/len});
  return true;
}

// Spoločná bezšvová mapa. R = nerovnosti v niekoľkých mierkach, G = kamenivo, B = vlasové trhliny.
function weatheringMap() {
  const rand = pavementRandom(831,67);
  const texture = canvasTex(512, (ctx,n) => {
    ctx.fillStyle = '#000'; ctx.fillRect(0,0,n,n);
    function fissure(x,y,angle,count,w) {
      ctx.lineWidth=w; ctx.strokeStyle='#00f'; ctx.beginPath(); ctx.moveTo(x,y);
      const branches=[];
      for(let j=0;j<count;j++){
        angle += (rand()-.5)*1.32;
        x+=Math.cos(angle)*(1+rand()*5); y+=Math.sin(angle)*(1+rand()*5);
        ctx.lineTo(x,y);
        if(w>.75 && rand()<.067) branches.push([x,y,angle+rand()*2.5-1.25,8+rand()*21,w*.48]);
      }
      ctx.stroke();
      for(const args of branches) fissure(...args);
    }
    for(let i=0;i<13;i++) fissure(36+rand()*440,36+rand()*440,rand()*6.28,17+rand()*68,.68+rand()*1.23);
    const im=ctx.getImageData(0,0,n,n), a=im.data;
    const heights=new Float32Array(n*n);
    for(let scale=64;scale>=1;scale/=2){
      const size=n/scale, field=Float32Array.from({length:size*size},()=>rand()-.5);
      const get=(x,y)=>field[(x%size)+(y%size)*size];
      const weight=13*Math.sqrt(scale);
      for(let y=0;y<n;y++) for(let x=0;x<n;x++){
        const i=Math.floor(x/scale), j=Math.floor(y/scale), u=x/scale-i, v=y/scale-j;
        heights[x+y*n]+=weight*((1-v)*((1-u)*get(i,j)+u*get(i+1,j))+v*((1-u)*get(i,j+1)+u*get(i+1,j+1)));
      }
    }
    for(let i=0;i<n*n;i++){ a[i*4]=128+heights[i]; a[i*4+1]=rand()*255; }
    ctx.putImageData(im,0,0);
  },{data:true});
  texture.anisotropy=2;
  return texture;
}

const streetUniforms = {
  uAge:{value:null}, uFault:{value:null}, uFaultN:{value:null},
  uStone:{value:null}, uStoneN:{value:null}, uScan:{value:0},
  uStreetVP:{value:new THREE.Matrix4()}, uStreetRT:{value:null}, uStreetReflection:{value:0},
  uWet:CITY_UNI.uWet
};

const roadFinish = `
  float edge = hw-abs(ac);
  float verge = 1.-smoothstep(.06,.68,edge+.28*(reliefNoise-.5));
  float lane = hw>3.2 ? hw*.5 : 0.;
  float rut = 1.-smoothstep(.025,.36,abs(abs(abs(ac)-lane)-.78+(roughPatch-.5)*.24));
  float offset = seed*131.;
  // Výkopy: pás po potrubí, kratšia lokálna oprava, samostatné zaliatie škáry.
  float along = al+offset;
  float zone = floor(along/18.);
  float pick = stHash(zone+offset);
  vec2 cut = vec2(ac-(pick-.5)*hw*1.25,mod(along,18.)-9.);
  cut.x += cut.y*(stHash(zone+4.)-.5)*.13;
  vec2 rect = abs(cut)-vec2(.36+stHash(zone+offset+19.)*1.17, .7+stHash(zone+offset+8.)*5.2);
  float seam = max(rect.x,rect.y)+chip;
  float trench = max(abs(ac+(seed-.5)*hw)-.32,abs(mod(along+7.,51.)-25.)-15.) + chip*.71;
  seam = min(seam, trench+6.*step(.52,seed));
  float repair = 1.-smoothstep(-aa,aa,seam);
  float tar = 1.-smoothstep(.013,.029+aa,abs(seam));
  float worn = smoothstep(.34,.66,.54*reliefNoise+.25*roughPatch+.21*seed+.12*verge);
  broken = worn*(1.-repair)*uScan;
  vec3 colour = diffuseColor.rgb * mix(vec3(.81,.85,.89), vec3(1.45,1.34,1.19),seed);
  colour = mix(colour, scan, broken*.92);
  colour *= mix(1.,mix(.37,1.47,pick),repair) * (1.-.69*tar);
  colour *= (1.-.19*rut)*(1.-.59*verge);
  // Liatinový poklop, prstenec a mreža vpustu.
  vec2 ironUV = vec2(ac-lane,mod(al+offset,47.)-23.5);
  float r = length(ironUV);
  float cover = 1.-smoothstep(.343-aa,.343+aa,r);
  float grid = step(.67,fract((ironUV.x+ironUV.y)*22.))*step(.35,fract((ironUV.x-ironUV.y)*22.));
  float relief = mix(.38+.45*grid, .08+.73*step(.313,r), step(.285,r));
  float gz=mod(al+offset+step(0.,ac)*13.,31.)-15.5;
  float drain = 1.-smoothstep(-aa,aa,max(abs(edge-.31)-.215,abs(gz)-.30));
  float slots = step(.4,fract(gz*11.))*step(.046,abs(edge-.31))*step(abs(edge-.31),.176)*step(abs(gz),.26);
  float iron = max(cover,drain)*step(2.4,hw);
  colour = mix(colour, vec3(.108,.094,.084)*mix(relief,.58-.56*slots,drain),iron);
  diffuseColor.rgb = colour;
  basin += .062*rut+.095*verge+.033*tar-.055*repair-.16*iron;
  polish += .11*rut+.18*iron+.09*tar;
`;

const pavementFinish = `
  // Dĺžka a typ panelov sa menia po blokoch aj na protiľahlej strane ulice.
  float dist = hw>90. ? 1. : abs(ac)-hw;
  #ifdef FOOTPATH
    dist = ac+hw;
  #endif
  float house = fract(seed+step(ac,0.)*.379);
  float station = al+house*81.;
  float stretch = floor(station/32.);
  float style = stHash(house*53.+stretch);
  float bitumen = step(.8,style);
  float narrow = 1.-step(.3,style);
  float outside = smoothstep(2.24,2.60,dist+.14*(reliefNoise-.5));
  vec2 pitch=vec2(mix(1.61+house,.76,narrow),mix(2.36,1.18,step(style,.55)));
  vec2 panel=vec2(station,dist-.24)/pitch;
  vec2 joint=abs(fract(panel+.5)-.5)*pitch;
  float line = min(joint.x,joint.y) + chip*.21;
  float slab=stHash(floor(panel.x)+floor(panel.y)*13.+seed*71.);
  float gap = (1.-smoothstep(.004,.012+aa*.65,line))*(1.-bitumen);
  float lip = (1.-smoothstep(.014,.032+aa,line))*(1.-bitumen);
  float slabCut = max(abs(mod(station,12.)-4.)-.48,abs(dist-1.7)-.71)+chip*.69;
  float fill = 1.-smoothstep(-aa,aa,slabCut);
  broken = smoothstep(.39,.66,reliefNoise*.51+roughPatch*.22+slab*.27+.15*outside)*(1.-fill)*uScan;
  vec3 colour=mix(diffuseColor.rgb*1.55,scan,broken);
  colour*=mix(vec3(.88,.9,.95),vec3(1.15,1.04,.89),house);
  colour*=mix(.72+.56*slab,.43,bitumen);
  colour*=1.+.21*lip-.87*gap;
  colour=mix(colour,diffuseColor.rgb*(.64+.44*style),fill);
  float curbDirt=1.-smoothstep(.22,.41,dist+chip);
  diffuseColor.rgb=colour*(1.-.54*curbDirt-.42*outside);
  basin += .05*gap+.055*outside+.06*curbDirt-.055;
`;

function streetFinish(m,kind) {
  const road = kind==='asphalt';
  if (!streetUniforms.uAge.value) streetUniforms.uAge.value=weatheringMap();
  m.customProgramCacheKey=()=> 'post-rain-'+kind;
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,streetUniforms);
    const vars='varying vec3 vStreet; varying vec2 vWear; varying vec3 vPaving; varying vec4 vGlassPos;\n';
    sh.vertexShader=vars+`attribute vec3 rd; attribute vec2 wear; uniform mat4 uStreetVP;\n`+
      sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vStreet=position; vWear=wear; vPaving=rd;
        vGlassPos=uStreetVP*modelMatrix*vec4(transformed,1.);`);
    sh.fragmentShader=(kind==='path'?'#define FOOTPATH\n':'')+vars+`
      uniform sampler2D uAge, uFault, uFaultN, uStone, uStoneN, uStreetRT;
      uniform float uScan, uWet, uStreetReflection;
      float stHash(float t){return fract(sin(t*37.41+4.1)*1781.713);}
    `+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec2 p = vStreet.xz;
      float ac=vPaving.x, al=vPaving.y, hw=vPaving.z, seed=vWear.x;
      float aa=clamp(length(fwidth(p))*.47,.002,.081);
      vec3 grit=texture2D(uAge,p/4.3).rgb;
      float reliefNoise=texture2D(uAge,p/19.73).r;
      float roughPatch=texture2D(uAge,p.yx/8.87).r;
      float chip=(grit.x-.5)*.116+(grit.y-.5)*.032;
      float basin=.53*reliefNoise+.31*roughPatch+.16*grit.r;
      float broken=0., polish=0.;
      vec2 scanUV=p/${road?'4.13':'3.34'}+seed;
      vec3 scan=texture2D(${road?'uFault':'uStone'},scanUV).rgb;
      scan=mix(vec3(dot(scan,vec3(.28,.57,.15))),scan,.23)*${road?'.64':'1.19'};
      ${road?roadFinish:pavementFinish}
      float fracture=max(grit.b,texture2D(uAge,p.yx/9.81).b*broken);
      float pit=smoothstep(.02,.38,vWear.y);
      float floorWet=smoothstep(.78,.93,vWear.y);
      float puddle=max(smoothstep(.586,.618,basin+uWet*.077),floorWet);
      float damp=smoothstep(.43,.64,basin+uWet*.115);
      diffuseColor.rgb*=max(.10,(.71+.57*reliefNoise)*(.71+.58*grit.g)*(1.-.87*fracture));
      diffuseColor.rgb*=1.-.46*pit-.16*floorWet;
      diffuseColor.rgb*=1.-.24*damp-.27*puddle;
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=mix(clamp(roughnessFactor*.84-.23*damp-polish-.15*uWet,.24,.89),.092,puddle);
    `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      #ifdef USE_NORMALMAP_TANGENTSPACE
        vec3 faultN=texture2D(${road?'uFaultN':'uStoneN'},scanUV).xyz*2.-1.;
        vec3 raised=normalize(mat3(viewMatrix)*vec3(faultN.x,faultN.z,faultN.y));
        normal=normalize(mix(normal,raised,broken*.83*(1.-pit)));
      #endif
      normal=normalize(mix(normal,nonPerturbedNormal,puddle*.96));
    `).replace('#include <opaque_fragment>',`
      if(uStreetReflection>0. && vGlassPos.w>0. && puddle>.001){
        vec2 st=vGlassPos.xy/vGlassPos.w*.5+.5;
        float border=min(min(st.x,st.y),min(1.-st.x,1.-st.y));
        float fade=smoothstep(.0,.062,border)*(1.-smoothstep(27.,67.,vGlassPos.w));
        float fresnel=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
        vec2 ripple=(grit.rg-.5)*vec2(.011,.026)*(1.12-.73*puddle+.27*uWet);
        vec3 bounced=texture2D(uStreetRT,st+ripple).rgb;
        float reflectance=(.21+.68*fresnel)*fade*puddle*uStreetReflection;
        outgoingLight=outgoingLight*(1.-.55*reflectance)+bounced*reflectance;
      }
      #include <opaque_fragment>`);
  };
  return m;
}

function streetEdges(m,kind){
  const curb=kind==='curb';
  m.customProgramCacheKey=()=> 'street-'+kind;
  m.onBeforeCompile=sh=>{
    sh.uniforms.uAge=streetUniforms.uAge;
    sh.vertexShader='varying vec4 vEdge;\n'+(curb?'attribute vec2 kerb;\n':'')+
      sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vEdge=vec4(position.xz,${curb?'kerb':'vec2(0.)'});`);
    sh.fragmentShader='varying vec4 vEdge; uniform sampler2D uAge;\n'+
      sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        vec3 fleck=texture2D(uAge,vEdge.xy/3.3).rgb;
        float age=texture2D(uAge,vEdge.xy/12.3).r;
        ${kind==='mark'?`
          float paint=age*.47+fleck.g*.27+fleck.r*.26-fleck.b*.45;
          if(paint<.35) discard;
          diffuseColor.rgb*=mix(.12,.83,smoothstep(.33,.63,paint));
        `:`
          diffuseColor.rgb*=(.15+.68*age)*(.46+fleck.g)*(1.-.77*fleck.b);
        `}
        ${curb?`
          float joint=abs(fract(vEdge.z/1.04+.5)-.5);
          float seam=1.-smoothstep(.004,.012+min(.04,fwidth(vEdge.z)),joint);
          float bevel=smoothstep(.34,.52,abs(vEdge.w-.5));
          diffuseColor.rgb*=(1.-.87*seam-.11*bevel)*(.75+fract(floor(vEdge.z/1.04)*.713)*.48);
        `:''}`);
  };
}

// Jeden zrkadlový pohľad pre všetky malé vodné plochy pri hráčovi.
// V samostatnej vrstve sú len okolité objekty. Žiaden z nich nečíta tento render target.
Game.prototype.puddleView = function(){
  const profile=this.settings.profile, cam=this.camera, u=streetUniforms;
  if ((!this.started && !this.preparingDrive) || profile==='low' || cam.position.y>16 || cam.position.y<.12) {
    u.uStreetReflection.value=0;
    return;
  }
  const layer=28;
  if(!this.waterView){
    const c=new THREE.PerspectiveCamera();
    c.layers.set(layer);
    this.waterView={c,rt:new THREE.WebGLRenderTarget(384,216),dir:new THREE.Vector3(),wait:0};
    this.world.sky.layers.enable(layer);
    for(const t of this.nightTiles) if(t.glow) t.glow.layers.enable(layer);
    for(const tile of this.plots?.bushTiles || []) tile.layers.enable(layer);
    for(const mesh of [...this.city.tiles,...this.city.treeTiles,...this.city.lampTiles]){
      mesh.layers.enable(layer);
    }
  }
  const v=this.waterView, {c,rt,dir}=v;
  // Odraz má vlastnú projekčnú maticu, medzi snímkami zostáva ukotvený vo svete.
  const moved=Math.hypot(c.position.x-cam.position.x,c.position.z-cam.position.z);
  const interval=(profile==='ultra'?1:profile==='medium'?4:2)+(this.detailPressure||0);
  if(u.uStreetReflection.value && --v.wait>0 && moved<4 && !this.testMode)return;
  v.wait=interval;
  for(const light of this.scene.children) if(light.isLight) light.layers.enable(layer);
  c.position.copy(cam.position); c.position.y=.084-cam.position.y;
  cam.getWorldDirection(dir); dir.y*=-1;
  c.up.set(0,1,0).applyQuaternion(cam.quaternion); c.up.y*=-1;
  c.lookAt(dir.add(c.position));
  c.fov=cam.fov; c.aspect=cam.aspect; c.zoom=cam.zoom; c.near=cam.near; c.far=145; c.updateProjectionMatrix();
  c.updateMatrixWorld();
  const r=this.renderer, old=r.getRenderTarget(), shadows=r.shadowMap.render;
  try {
    r.shadowMap.render=()=>{}; // použiť tiene z poslednej hlavnej snímky
    r.setRenderTarget(rt);
    r.render(this.scene,c);
    u.uStreetVP.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
    u.uStreetRT.value=rt.texture;
    u.uStreetReflection.value=1;
  } finally {
    r.shadowMap.render=shadows;
    r.setRenderTarget(old);
  }
};

// Drobný štrk a burina len v okolí hráča. Jedna dávka pre všetky črepiny a trsy.
class GutterDetail {
  constructor(parent){
    const material=new THREE.MeshLambertMaterial({flatShading:true});
    const mesh=this.mesh=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),material,2400);
    mesh.frustumCulled=false; mesh.receiveShadow=true; mesh.count=0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    parent.add(mesh);
    this.matrix=new THREE.Matrix4(); this.q=new THREE.Quaternion(); this.angles=new THREE.Euler();
    this.p=new THREE.Vector3(); this.s=new THREE.Vector3(); this.color=new THREE.Color();
  }
  chip(x,y,z,w,h,d,pitch,yaw,col){
    const m=this.mesh;
    if(m.count>=m.instanceMatrix.count) return;
    this.q.setFromEuler(this.angles.set(pitch,yaw,0,'YXZ'));
    m.setMatrixAt(m.count,this.matrix.compose(this.p.set(x,y,z),this.q,this.s.set(w,h,d)));
    m.setColorAt(m.count++,this.color.setHex(col));
  }
  update(kerbs,ax,az,sites){
    const mesh=this.mesh;
    mesh.visible=game.settings.profile!=='low';
    if(!mesh.visible) return;
    if(this.last===kerbs.last) return;
    this.last=kerbs.last;
    mesh.count=0;
    const stones=[0x8c8275,0x645e51,0x504941,0x343130,0xac9f87,0x34373a];
    const grass=[0x6a713b,0x536129,0x434d21,0x868049];
    for(const hole of sites){
      if(Math.abs(hole.x-ax)>30 || Math.abs(hole.z-az)>30) continue;
      const r=pavementRandom(hole.x,hole.z);
      for(let j=0;j<23;j++){
        const a=r()*6.28, rad=r()*.165, h=.005+r()*.014;
        this.chip(hole.x+Math.cos(a)*rad,hole.y+.003,hole.z+Math.sin(a)*rad,
          h*(1+r()),h,h*.84,r()*.3,a,stones[Math.floor(r()*6)]);
      }
    }
    const s=kerbs.segs;
    for(const i of kerbs.asg.keys()){
      const x=s[i], z=s[i+1], y=s[i+8], dx=s[i+2]-x, dz=s[i+3]-z;
      if(Math.hypot(dx,dz)<1.4 || Math.abs(y-.12)>.009) continue;
      const r=pavementRandom(x,z), f=.17+.66*r(), nx=(s[i+6]-x)/2.6, nz=(s[i+7]-z)/2.6;
      const cx=x+f*dx, cz=z+f*dz, angle=Math.atan2(dx,dz);
      if(r()<.59){
        const off=r()>.45?.235:2.55, count=6+Math.floor(20*r());
        for(let j=0;j<count;j++){
          const a=r()*6.28, h=.018+.073*r(), t=r()*.22-.11;
          this.chip(cx+nx*off+t*Math.sin(angle),y+.51*h,cz+nz*off+t*Math.cos(angle),
            .005,h,.002,r()*1.23,a,grass[Math.floor(r()*4)]);
        }
      }
      const n=Math.floor(23*r()*r());
      for(let j=0;j<n;j++){
        const across=.03+r()*.17, t=(r()-.5)*1.6, w=.006+r()*.018;
        const gx=cx+Math.sin(angle)*t-nx*across, gz=cz+Math.cos(angle)*t-nz*across;
        if(r()<.18) this.chip(gx,y-.074,gz,.024,.004,.054,.06,r()*6.28,r()<.5?0x886336:0x654222);
        else this.chip(gx,y-.08,gz,w,w*.53,w*.78,.21,r()*6.28,stones[Math.floor(r()*6)]);
      }
    }
    mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor) mesh.instanceColor.needsUpdate=true;
  }
}
