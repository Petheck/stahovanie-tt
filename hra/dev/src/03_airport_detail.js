// Jedna mapa osvetlenia v absolútnych metroch. Iba statické plochy základne.
// Červený kanál je teplé svetlo, modrý studené, zelený zatienenie na zemi.
function airportIrradiance(base){
  const tex=canvasTex(2048,(c,w,h)=>{
    c.fillStyle='black';c.fillRect(0,0,w,h);
    c.setTransform(w/1664,0,0,h/1056,w/2,h/2);
    c.globalCompositeOperation='lighter';
    function pool(x,z,a,b,color,power){
      c.save();c.translate(x,z);c.scale(a,b);
      const grad=c.createRadialGradient(0,0,0,0,0,1);
      grad.addColorStop(0,color);grad.addColorStop(.52,color+'60');grad.addColorStop(1,color+'00');
      c.globalAlpha=power;c.fillStyle=grad;c.fillRect(-1,-1,2,2);c.restore();
    }
    const warm='#ff0000',cold='#0000ff',ao='#00ff00';
    for(const [x,z] of base.lampSpots)pool(x,z,36,36,z>40?warm:cold,.34);
    for(const {type,x,z,sx,sz} of base.mapShapes){
      if(type==='hangar'){
        const f=z-sz/2;
        pool(x,f-1,sx*.93,62,warm,.6);
        for(const s of [-1,1]){
          pool(x+s*sx*.39,f-3,18,31,cold,.67);
          pool(x+s*sx*.5,z,4,sz*.78,ao,.93);
        }
      }else if(type==='building'){
        pool(x,z,sx*.83,sz*1.2,warm,.31);
        pool(x,z,sx*.68,sz*.73,ao,.92);
      }
    }
    for(let x=-650;x<=650;x+=48)pool(x,-160,51,21,cold,.67);
    for(const z of [90,259,407])for(let x=-642;x<=667;x+=82)pool(x,z,54,24,warm,.59);
    for(const x of [-648,-315,88,433,668])for(let z=70;z<=440;z+=78)pool(x,z,22,48,cold,.53);
    for(let x=-690;x<=670;x+=84)pool(x,-102,72,81,cold,.19);
    for(let x=-640;x<=650;x+=80)pool(x,60,55,18,warm,.48);
    for(let z=70;z<=330;z+=60)pool(INNER_X,z,21,48,warm,.5);
    for(let x=-700;x<=700;x+=50)for(const d of [-1,1])pool(x,-250+d*22,28,12,cold,.35);
    pool(-802,330,38,19,cold,.9);pool(-794,330,23,14,warm,.85);
    pool(110,-20,53,60,cold,.79);
    pool(490,-117,52,40,warm,.52);
    pool(490,-103,6,26,ao,.94);pool(490,-102,27,5,ao,.59);
    for(const [x,z] of [[490,-115],[487.5,-99],[492.5,-99]])pool(x,z,2,4,ao,.95);
    for(const [x,z] of base.apronShadows)pool(x,z,2.4,4.8,ao,.86);
  },{h:1024,data:true,repeat:false});
  tex.anisotropy=1;
  return tex;
}

// Nezasahuje do zdieľaných materiálov mesta. Plošné PBR materiály sa
// aktualizujú po načítaní textúr, preto ponechávame ich pôvodnú inštanciu.
function airportFinish(mat,tex){
  const paving=mat===MAT.concreteS||mat===MAT.asphaltS;
  if(!mat.isMeshStandardMaterial || mat.transparent || mat.emissiveMap)return mat;
  const m=paving?mat:mat.clone();
  const previous=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'-airlight';
  m.onBeforeCompile=(sh,r)=>{
    previous.call(m,sh,r);
    sh.uniforms.airLight={value:tex};
    sh.uniforms.airNight=CITY_UNI.uNight;
    sh.vertexShader='varying vec3 vAir;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vAir=position;');
    sh.fragmentShader='varying vec3 vAir; uniform sampler2D airLight; uniform float airNight;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
      if(abs(vAir.x)<831. && abs(vAir.z)<527.){
        vec3 a=texture2D(airLight,vec2(.5)+vAir.xz/vec2(1664.,-1056.)).rgb;
        vec3 fill=vec3(.12,.16,.23)+a.r*vec3(1.,.61,.3)+a.b*vec3(.55,.75,1.);
        float slope=.46+.54*max(0.,dot(normal,normalize(mat3(viewMatrix)*vec3(-.4,.7,-.65))));
        float ao=1.-.94*a.g*(1.-smoothstep(.09,.85,vAir.y));
        outgoingLight=(outgoingLight+airNight*fill*slope*diffuseColor.rgb*${mat===MAT.asphaltS?'3.5':'1.'})*ao;
      }
      #include <opaque_fragment>`);
  };
  return m;
}

// Jediný atlas pre číslovanie brán, technické štítky a osvetlené tabule skla.
function airportLabels(){
  const titles=['A1','A2','A3','A4','B1','B2','TWR','034','STOP','01','19','VZ','LOAD','ATC'];
  const map=canvasTex(1024,(c)=>{
    for(let i=0;i<16;i++){
      c.save();c.translate(i%4*256,Math.floor(i/4)*256);
      if(i<14){
        const dark=i===7||i===11;
        c.fillStyle=i===8?'#912e1d':dark?'#a7a899':'#2f3939';c.fillRect(0,0,256,256);
        c.fillStyle=dark?'#343b37':'#f3edda';
        c.font='900 156px Arial';c.textAlign='center';c.fillText(titles[i],128,185,223);
        if(!dark){
          c.fillStyle='#ffae28';c.fillRect(11,14,234,11);
          for(let k=0;k<8;k++)c.fillRect(11+k*30,221,24,16);
        }
      }else{
        c.fillStyle='#151f29';c.fillRect(0,0,256,256);
        for(let j=0;j<2;j++)for(let k=0;k<4;k++){
          c.save();c.translate(k*64+2,j*128+3);
          const light=c.createLinearGradient(0,0,9,124);
          light.addColorStop(0,i===15?'#f8eaca':'#adcedd');light.addColorStop(1,i===15?'#814326':'#29445a');
          c.fillStyle=(j*4+k)%5===0?'#243541':light;c.fillRect(0,0,60,122);
          c.fillStyle='#19283266';c.fillRect(0,88,60,4);c.fillRect(0,110-k*4,24,28);
          c.restore();
        }
      }
      c.restore();
    }
  },{repeat:false});
  return new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:0x999999,roughness:.48});
}
Base.prototype.airPanel=function(id,x,y,z,w,h,ry=Math.PI,rx=0){
  const g=new THREE.PlaneGeometry(w,h),uv=g.attributes.uv;
  for(let i=0;i<4;i++)uv.setXY(i,(id%4+.012+.976*uv.getX(i))/4,
    1-(Math.floor(id/4)+.012+.976*(1-uv.getY(i)))/4);
  this.add(g,this.airLabels,x,y,z,rx,ry);
};

Base.prototype.detailBay=function(x,z,id){
  const m=MAT,heavy=id>=4,r=heavy?46:28,d=heavy?43:30,h=heavy?21:17,f=z-d;
  const box=(mat,u,y,v,w,t,l)=>this.box(mat,x+u,y,z+v,w,t,l,0,false);
  const led=heavy?m.lightWhite:m.lightGreen;
  // Stupňovité strešné svetlíky na pozdĺžnom hrebeni.
  const span=heavy?32:17;
  box(m.metalDark,0,h+1,0,span,1.35,d*1.86);
  box(m.hangarRoof,0,h+2.25,0,span+1,.32,d*1.89);
  for(const s of [-1,1]){
    for(let i=-2;i<=2;i++){
      const v=i*d*.36;
      this.airPanel((i+id)%3===0?15:14,x+s*span*.5,h+1.4,z+v,d*.34,1.25,s*Math.PI/2);
      box(m.metal,s*(span*.5+.03),h+1.48,v-d*.18,.12,1.5,.15);
    }
    const door=s*(heavy?41:33);
    // Priečne pruhy a samostatný vstup na bočnom krídle brány.
    box(m.oliveDark,door,2,-d-1.42,11.59,3.8,.15);
    box(m.yellow,door,3.98,-d-1.45,11.6,.24,.14);
    box(m.metalDark,door,1.64,-d-1.54,2.1,3.27,.14);
    box(m.hangarDoor,door,1.6,-d-1.63,1.73,3.12,.08);
    box(m.glassDark,door,2.26,-d-1.7,1.37,.74,.08);
    box(m.metal,door+.51,1.35,-d-1.71,.36,.065,.09);
    box(m.lightWhite,door,3.41,-d-1.83,1.4,.09,.43);
    this.airPanel(id,x+door,h-7.5,f-1.44,4.2,heavy?4.7:3.85);
    for(let k=0;k<4;k++)box(m.metalDark,door+s*3.98,k*.27+1,-d-1.56,2,.14,.08);
    for(let k=0;k<3;k++){
      const a=s*(10.1+k*(heavy?8.7:6.2));
      this.airPanel(14,x+a,h-2.6,f-.04,heavy?8.29:5.86,2.4);
      box(m.metal,a,h-1.16,-d-.31,heavy?8.74:6.25,.17,.81);
    }
    // Chodníky na bočných stenách a nosné konzoly.
    box(m.metalDark,s*(r-2),h-6,0,2.48,.26,2*d-2);
    for(const y of [h-5.39,h-4.91])box(m.yellow,s*(r-3.18),y,0,.074,.075,2*d-2);
    for(let k=0;k<=10;k++){
      const v=(d-1)*(k/5-1);
      box(m.yellow,s*(r-3.18),h-5.45,v,.07,1.13,.07);
      if(k%2===0)this.add(boxGeo(3.19,.17,.17),m.metal,x+s*(r-2),h-6.95,z+v,0,0,-s*.64);
    }
    for(let k=-2;k<=2;k++)this.airPanel(k===0?15:14,x+s*(r+.18),h-3,z+k*d/3,d/3-.72,2.35,s*Math.PI/2);
    // Vnútorné koľajnice mostového žeriava.
    box(m.metalDark,s*(r-3.8),h-3.45,0,.55,.72,2*d-1);
    for(const offset of [2.4,4.2]){
      box(m.metal,s*(r-4.3),offset,d-.95,.19,.15,.55);
    }
  }
  const crane=id%2?d*.44:-d*.24;
  for(const delta of [-1.25,1.25]){
    box(m.yellow,0,h-2.87,crane+delta,2*r-5,1.03,.47);
    box(m.oliveDark,0,h-3.43,crane+delta,2*r-5,.12,.58);
  }
  box(m.metalDark,r-10,h-3.66,crane,3.15,.42,3.65);
  for(const j of [-.47,.47])box(m.rubber,r-10+j,h-4.99,crane,.07,2.42,.07);
  box(m.yellow,r-10,h-6.2,crane,1.24,.86,.54);
  this.add(new THREE.TorusGeometry(.36,.086,6,16,4.6),m.metal,x+r-10,h-6.92,z+crane);
  if(heavy){
    // Druhé podlažie s presklenou dielňou vo veľkých halách.
    this.box(m.wall,x,4.35,z+d-5,2*r-2,8.7,8);
    box(m.metalDark,0,8.87,d-5,2*r-1,.37,8.6);
    for(let i=-4;i<=4;i++){
      this.airPanel(i%2?15:14,x+i*9,6.42,z+d-9.08,8.4,2.66);
      box(m.metalDark,9*i,2,d-9.08,6,4,.2);
      box(m.lightWhite,9*i,4.39,d-9.27,3.5,.1,.21);
    }
  }
};

Base.prototype.buildAirportDetail=function(){
  this.towerApron();this.gateDetail();this.serviceYards();this.runwayService();this.airfieldBeacons();
  [...FLIGHT_LINE,[490,-17],[607,-17]].forEach(([x,z],i)=>this.detailBay(x,z,i));
};

Base.prototype.towerApron=function(){
  const m=MAT;
  const B=(mat,x,y,z,w,h,d,ry=0)=>this.box(mat,x,y,z,w,h,d,ry,false);
  // Betónové predpolie riadiacej veže s vyznačeným parkovaním.
  this.surface(m.concrete,93,-10,61,75,.041);
  this.mapRect('apron',93,-10,61,75);
  this.surface(m.asphalt,88,36,11,45,.044);
  this.mapRect('road',88,36,11,45);
  this.surface(m.concrete,143,-72,30,89,.042);
  this.mapRect('apron',143,-72,30,89);
  for(let i=0;i<8;i++){
    B(m.paintLine,99+i*3.1,.07,-39,.14,.012,6.1);
    if(i<7)B(m.concrete,100.55+i*3.1,.14,-36.8,2,.2,.26);
  }
  B(m.paintLine,109.85,.07,-42,21.9,.012,.14);
  for(let i=0;i<3;i++)B(m.paintLine,109+i*1.1,.071,-29,.5,.012,5);
  for(const s of [-1,1]){
    B(m.concrete,110+s*4.43,10.5,-20,.87,21,10.1);
    B(m.oliveDark,110+s*4.46,10.5,-25.1,.9,21,.28);
    B(m.lightWhite,110+s*4.47,12,-25.27,.09,15,.07);
    for(let i=0;i<6;i++)this.airPanel(i%3===0?15:14,110+s*4.89,2+i*3.29,-20,3.8,1.31,s*Math.PI/2);
    B(m.metalDark,110,10.9,-20+s*4.54,7.99,21.8,.11);
    for(let i=0;i<5;i++){
      if(i!==3)this.airPanel(i%3?14:15,110,5.9+i*3.52,-20+s*4.65,7.9,1.8,s<0?Math.PI:0);
    }
    for(const y of [19.25,20.49,21.73])B(m.red,110,y,-20,10.2,.69,10.36);
  }
  for(const [y,r,R,h,mat] of [[21.1,8.35,5.9,2.4,m.concrete],[22.4,8.85,8.85,.54,m.metalDark],
    [23.06,7,7,.81,m.oliveDark],[27.23,8.2,7.34,.57,m.metalDark],[28.17,7.61,8.17,.43,m.concrete]]){
    this.add(new THREE.CylinderGeometry(r,R,h,8),mat,110,y,-20,0,Math.PI/8);
  }
  // Naklonené presklenie, oceľové stĺpiky a osvetlená rímsa.
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,dx=Math.sin(a),dz=Math.cos(a);
    const glass=new THREE.PlaneGeometry(5.31,3.52);
    glass.rotateX(-.16);
    const uv=glass.attributes.uv;
    for(let k=0;k<4;k++)uv.setXY(k,(2.01+.98*uv.getX(k))/4,(.02+.96*uv.getY(k))/4);
    this.add(glass,this.airLabels,110+dx*6.66,25.24,-20+dz*6.66,0,a);
    B(m.lightWhite,110+dx*7.58,27.62,-20+dz*7.58,5.88,.085,.12,a);
    B(m.oliveDark,110+dx*6.88+dz*2.7,25.24,-20+dz*6.88-dx*2.7,.26,4.2,.5,a);
  }
  this.airPanel(6,110,16.67,-24.86,5.19,2.52);
  B(m.glassDark,110,1.7,-24.88,3.5,3.4,.28);
  B(m.metalDark,110,3.78,-26,6,.29,3.28);
  B(m.lightWhite,110,3.61,-26.91,3.95,.08,.23);
  for(const s of [-1,1])this.box(m.metal,110+2.7*s,1.83,-27.21,.17,3.66,.17);
  // Dispečing so strešnou technikou a nadväzujúcim spojovacím krčkom.
  this.box(m.wall,116,2.4,-20,3,4.8,5);
  for(let i=0;i<4;i++){
    const x=119.44+i*4.35;
    for(const y of [1.73,4.45])this.airPanel(i===2?14:15,x,y,-24.11,4.11,1.6);
    B(m.metal,x,7.26,-18,3.15,1.59,3.9);
    for(let k=0;k<5;k++)B(m.oliveDark,x,6.85+k*.2,-20,2.8,.11,.15);
  }
  B(m.metalDark,126,3.02,-24.26,18,.27,.68);
  this.lampSpots.push([101,-32],[137,-28]);
};

Base.prototype.gateDetail=function(){
  const m=MAT;
  const B=(mat,x,y,z,w,h,d)=>this.box(mat,x,y,z,w,h,d,0,false);
  this.surface(m.concrete,-807,330,31,25,.037);
  this.surface(m.asphalt,-810,330,28,11.86,.042);
  this.mapRect('apron',-807,330,31,25);
  for(const s of [-1,1]){
    const z=330+s*6.63;
    for(let i=0;i<5;i++){
      const x=-820.6+i*3.5;
      this.box(m.concrete,x,.39,z,3.4,.78,.88);
      B(m.oliveDark,x,.81,z,3.4,.13,.69);
      for(const u of [-1.12,1.12])B(m.yellow,x+u,.55,z,.38,.72,.92);
      B(m.lightRed,x,.91,z,.16,.12,.19);
    }
    B(m.paintLine,-813,.067,330+s*5.61,19,.012,.16);
    for(let k=0;k<6;k++)B(m.metalDark,-801.09,.34+k*.81,330+s*11,.24,.34,2.18);
    B(m.yellow,-801.27,2.5,330+s*11,.14,4.86,.24);
    B(m.metalDark,-802.3,3.55,330+s*11,3.19,.25,.25);
    B(m.wall,-803.75,3.31,330+s*11,.79,.34,.39);
    B(m.glassDark,-804.15,3.31,330+s*11,.13,.27,.29);
    B(m.metal,-804.33,6.16,330+s*11,.29,1.31,.27);
    B(m.lightRed,-804.33,6.95,330+s*11,.25,.29,.26);
    for(let k=0;k<5;k++)B(m.metal,-804.31,5.75+k*.18,330+s*8.46,.11,.065,3.23);
    B(m.metal,-803.8,5.48,330+s*5,.4,.36,.48);
    B(m.lightWhite,-804.05,5.49,330+s*5,.15,.25,.31);
    // Stĺpiky medzi betónovým ostrovčekom a vrátnicou.
    for(let i=0;i<3;i++){
      const x=-806.3+i;
      B(m.yellow,x,.58,330+s*6.09,.18,1.16,.19);
      B(m.oliveDark,x,.88,330+s*6.09,.19,.28,.2);
    }
  }
  for(let k=0;k<5;k++)B(m.paintLine,-821+k*3,.067,330,1.7,.012,.18);
  B(m.paintLine,-811,.068,332.81,.42,.012,5.34);
  const stop=new THREE.PlaneGeometry(3.9,1.07);
  stop.rotateX(-Math.PI/2);stop.rotateY(-Math.PI/2);
  const uv=stop.attributes.uv;
  for(let i=0;i<4;i++)uv.setXY(i,.005+uv.getX(i)*.24,.255+uv.getY(i)*.24);
  this.add(stop,this.airLabels,-811.87,.078,332.85);
  this.airPanel(15,-801.94,1.84,338,2.97,1.43,-Math.PI/2);
  this.airPanel(14,-799.61,1.84,336.38,4.22,1.4);
  // Kontrolná búdka pre druhý smer s krytým chodníkom.
  this.box(m.oliveDark,-800,1.55,322,5.6,3.1,3.29);
  this.mapRect('building',-800,322,5.6,3.29);
  B(m.concrete,-800,3.28,322,6.3,.36,3.98);
  this.airPanel(14,-802.84,1.87,322,3.1,1.47,-Math.PI/2);
  this.airPanel(15,-800,1.87,323.69,5.33,1.47,0);
  for(const z of [321,339])this.lampSpots.push([-808,z]);
};

// Letiskové návestidlá zostávajú čitateľné aj keď sa žiarovka premietne
// pod jeden pixel. Hĺbkový test zakryje svetlo za terénom a za budovami.
Base.prototype.airfieldBeacons=function(){
  const p=[],col=[];
  const point=(x,y,z,c)=>{p.push(x,y,z);col.push(...c);};
  const white=[1,.94,.76],blue=[.09,.39,1],red=[1,.035,.01],green=[.03,1,.41],amber=[1,.47,.12];
  const m=MAT;
  for(const s of [-1,1]){
    for(let x=-700;x<=700;x+=50)point(x,.34,-250+s*23.5,white);
    for(let x=-650;x<=650;x+=32){
      if(![-650,-260,-180,-100,250,650].some(cx=>Math.abs(cx-x)<14))
        point(x,.24,-160+s*12,blue);
      if(s>0)point(x,.17,-160,green);
    }
    for(let i=0;i<5;i++)for(const d of [-3,0,3])point(s*(712+i*13),.24,-250+d,white);
    for(let d=-20.5;d<=20.5;d+=4){
      point(s*703,.32,-250+d,green);point(s*706,.32,-250+d,red);
    }
    for(let x=-600;x<=600;x+=30)point(x,.16,-250+s*.82,Math.abs(x)>490?red:white);
    for(const x of [-650,-260,-180,-100,250,650]){
      for(let j=0;j<5;j++)point(x+s*11.6,.34,-178-11*j,blue);
      // Rozšírený nájazd medzi kolmicou, rolovačkou a dráhou.
      for(const q of [-1,1]){
        const curve=new THREE.Shape();
        curve.moveTo(0,0);curve.lineTo(13,0);curve.quadraticCurveTo(0,0,0,13);curve.closePath();
        const g=new THREE.ShapeGeometry(curve,10);
        g.rotateX(-Math.PI/2);g.rotateY(Math.atan2(-q,s)-Math.PI/4);
        this.add(g,m.asphaltS,x+11*s,.036,-199.25-28.25*q);
      }
    }
    // Značenia odstavnej plochy za prahom a krajníc.
    for(let k=0;k<3;k++)for(const d of [-1,1])
      this.add(planeGeo(.85,17,1),m.paintYellowLine,s*(709+k*8),.079,-250+d*7.7,0,-s*d*.41);
    for(const y of [10.14,10.66])this.add(planeGeo(1300,.16,1),m.paintYellowLine,0,.074,-160+s*y);

  }
  for(const [x,z] of this.guardTowers)point(x,13.55,z,red);
  for(const [x,z] of this.lampSpots)point(x,13.58,z,z>40?amber:white);
  for(const [x,z] of FLIGHT_LINE)for(const d of [-1,1])point(x+27.4*d,17.92,z-30,red);
  for(const s of [-1,1])point(110+s*5.25,34,-20,red);
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  const mat=new THREE.ShaderMaterial({
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,vertexColors:true,
    uniforms:{night:CITY_UNI.uNight},
    vertexShader:`
      varying vec3 tint;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        float d=max(1.,-mv.z);
        gl_PointSize=clamp(6.5+470./d,6.5,16.);
        tint=color*(1.-smoothstep(1000.,2200.,d));
      }`,
    fragmentShader:`
      varying vec3 tint;
      uniform float night;
      void main(){
        vec2 st=gl_PointCoord-.5;
        float r=dot(st,st);
        gl_FragColor=vec4(tint,night*(.54*exp(-20.*r)+.98*exp(-104.*r)));
      }`
  });
  this.group.add(new THREE.Points(geo,mat));
};

// Servisná strana letiska. Sklady, bočné nákladné dvory a zásobovanie.
Base.prototype.serviceYards=function(){
  const m=MAT;
  const B=(mat,x,y,z,w,h,d)=>this.box(mat,x,y,z,w,h,d,0,false);
  for(const [x,z,w,d] of [[-480,174,314,162],[-111,173,317,156],[277,169,278,154],
    [-748,350,73,55],[484,361,49,82],[362,329,138,84],[-462,-26,285,39]]){
    this.surface(m.concrete,x,z,w,d,.028);
    this.mapRect('apron',x,z,w,d);
  }
  for(const x of [-586,-496,-406,-248,-104,10]){
    const z=x<-320?215:171;
    for(const s of [-1,1]){
      B(m.oliveDark,x+s*30.6,1.46,z,.43,2.77,28);
      B(m.corrugated,x+s*13,10.2,z-3,6,2.11,9);
      for(let j=0;j<4;j++)B(m.metalDark,x+s*13,9.7+j*.37,z-7.58,5.64,.15,.25);
    }
    B(m.metalDark,x,6.98,z-16.3,61,.38,5.3);
    for(let j=-2;j<=2;j++){
      this.airPanel(j%2?14:15,x+j*11,7.99,z-14.08,9.5,1.12);
      for(let k=0;k<4;k++)B(m.metal,x+j*11,1.32+k*1.16,z-14.33,8,.09,.11);
    }
  }
  for(let i=0;i<2;i++){
    const x=-444+i*197;
    this.surface(m.concrete,x,338,148,128,.032);
    this.mapRect('apron',x,338,148,128);
    for(const s of [-1,1]){
      const z=338+s*35;
      this.box(m.wall,x,3.8,z,110,7.6,18);
      this.mapRect('building',x,z,110,18);
      B(m.hangarRoof,x,7.88,z,112,.58,19);
      B(m.oliveDark,x,1.21,z,110.18,2.24,18.3);
      for(let k=-4;k<=4;k++){
        const u=x+k*11.8;
        this.airPanel(k%3?14:15,u,5.66,z-s*9.15,10.68,1.78,s===1?Math.PI:0);
        B(m.metalDark,u,2.32,z-s*9.17,8,4.64,.32);
        B(m.hangarDoor,u,2.25,z-s*9.37,7.6,4.5,.18);
        B(m.lightWhite,u,4.8,z-s*9.55,3,.12,.19);
        B(m.paintYellowLine,u-5,.077,z-s*16,.14,.012,13);
      }
    }
  }
  // Rozmiestnenie pevných reflektorov, bez nových dynamických svetiel.
  for(const [x,z] of [[-808,321],[-808,339],[101,-32],[137,-28],[-506,337],[-185,337],
      [-535,174],[-348,179],[-231,118],[32,122],[350,109],[588,242],[494,345],
      [12,405],[-724,344],[148,30],[-473,40],[351,41],[631,44]]){
    this.box(m.metal,x,6.7,z,.24,13.4,.24);
    B(m.concrete,x,.49,z,.75,.98,.75);
    B(m.metalDark,x,13.5,z,3.9,.8,.42);
    for(const v of [-1.34,0,1.34])B(m.lightWhite,x+v,13.47,z,1.18,.54,.51);
    if(!this.lampSpots.some(p=>p[0]===x&&p[1]===z))this.lampSpots.push([x,z]);
  }
};

// Pozemná obsluha. Vozíky sú statickou súčasťou stojiska.
Base.prototype.apronTug=function(x,z){
  const m=MAT;
  const B=(mat,u,y,v,w,h,d)=>this.box(mat,x+u,y,z+v,w,h,d,0,false);
  this.apronShadows.push([x,z]);
  this.collider(x,1.04,z,2.52,2.08,4.87);
  B(m.oliveDark,0,.61,0,2.48,.46,4.91);
  B(m.yellow,0,1.02,0,2.31,.53,4.63);
  B(m.oliveDark,0,1.34,.4,2.25,.18,2.1);
  B(m.glassDark,0,1.85,.4,2.19,1,1.76);
  B(m.white,0,2.42,.4,2.4,.15,1.97);
  B(m.yellow,0,2.58,.4,.92,.19,.28);
  for(const s of [-1,1]){
    for(const v of [-1.52,1.52]){
      this.add(new THREE.CylinderGeometry(.54,.54,.39,16),m.rubber,x+1.15*s,.57,z+v,0,0,Math.PI/2);
      this.add(new THREE.CylinderGeometry(.32,.32,.43,16),m.metal,x+1.15*s,.57,z+v,0,0,Math.PI/2);
    }
    for(const v of [-.47,1.27])B(m.yellow,s*1.1,1.85,v,.095,1.12,.1);
    B(m.lightRed,.93*s,1.07,2.34,.29,.15,.08);
    B(m.lightWhite,.93*s,1.07,-2.34,.29,.17,.08);
    B(m.oliveDark,.58*s,1.33,-1.47,.73,.11,1.03);
  }
  for(let i=-3;i<=3;i++)B(m.oliveDark,i*.2,1.07,-2.34,.12,.27,.11);
};
Base.prototype.runwayService=function(){
  const m=MAT;
  const B=(mat,x,y,z,w,h,d)=>this.box(mat,x,y,z,w,h,d,0,false);
  for(const [x,z] of [[497,-127],[555,-115],[-237,-99],[-129,-55],[-552,-65],[157,-89]])this.apronTug(x,z);
  for(const [x,z] of [[480,-113],[500,-114],[485,-126],[495,-126],[456,-88],[456,-81],
      [-147,-85],[-147,-90],[-147,-95],[-268,-62],[-269,-62],[588,-104],[588,-110]]){
    B(m.rubber,x,.09,z,.51,.1,.51);
    this.add(new THREE.CylinderGeometry(.049,.2,.71,10),m.red,x,.49,z);
    this.add(new THREE.CylinderGeometry(.094,.13,.15,10),m.white,x,.58,z);
  }
  // Kontrolná komunikácia na odľahlej strane pásu.
  this.surface(m.asphalt,0,-332,1504,6,.034);
  this.mapRect('road',0,-332,1504,6);
  for(let x=-728;x<=728;x+=21)B(m.paintLine,x,.074,-332,6,.012,.16);
  for(const x of [-452,452]){
    this.surface(m.asphalt,x,-395,6,121,.034);
    this.mapRect('road',x,-395,6,121);
    this.surface(m.concrete,x,-394,69,55,.036);
    this.mapRect('apron',x,-394,69,55);
    // Prevádzková búdka s karovaným náterom a osvetleným veterným stožiarom.
    const u=x+18;
    this.box(m.white,u,2.03,-387,12,4,8);
    this.mapRect('building',u,-387,12,8);
    B(m.metalDark,u,4.21,-387,12.6,.38,8.61);
    for(let i=0;i<6;i++)for(let j=0;j<2;j++)if((i+j)%2===0){
      B(m.red,u-5+2*i,1.03+2*j,-387,2,2,8.12);
    }
    for(const s of [-1,1]){
      B(m.lightWhite,u+s*4,4.2,-382.61,1.33,.16,.17);
      B(m.metalDark,u+s*3,2,-382.87,1.8,2.28,.14);
    }
    this.box(m.metal,u+9,4.5,-387,.23,9,.23);
    B(m.lightRed,u+9,9.12,-387,.28,.24,.28);
    B(m.redWhite,u+9,8.42,-387,3.54,.15,.2);
  }
  // Orientačné tabule pred čakacou čiarou.
  for(const x of [-650,-260,-180,-100,250,650]){
    const u=x+16;
    this.box(m.metalDark,u,.66,-204,2.42,1.32,.56);
    this.airPanel(x<0?9:10,u,.71,-203.69,2.21,1.08,0);
  }
};
