// Nezmenené ID aj pôdorysy pôvodných objektov z parcely pod dráhou.
// Dve skupiny skladov v technickom dvore pri severnom konci.
const FIELD_REHOUSING=new Map([
  [3256,[-622,390]],[3257,[-570,350]],[3258,[-512,350]],[3259,[-483,350]],
  [3312,[-430,350]],[3313,[-362,350]],[3314,[-290,350]],[3315,[-575,395]],
  [3316,[-546,395]],[3317,[-524,395]],[3318,[-502,395]],[3319,[-480,395]]
]);

// Obe vetvy sa napájajú na existujúce uzly. Rovnaké čiary používa mesto,
// fyzika obrubníkov, navigácia, minimapa a mapa M.
function airportApproaches(lines){
  const join=[-1484,180];
  function curve(start,c1,c2,end){
    const pts=[];
    for(let i=0;i<=24;i++){
      const t=i/24,k=1-t;
      for(let j=0;j<2;j++)pts.push(k*k*k*start[j]+3*k*k*t*c1[j]+3*k*t*t*c2[j]+t*t*t*end[j]);
    }
    return Float32Array.from(pts);
  }
  const add=pts=>lines.push({cls:3,flags:0,name:'Letisková',pts});
  // Prvých 12 m už tvorí krátka odbočka. Rozdeľ ju pri zákrute,
  // aby nová vozovka neprekrývala jej asfalt a GPS videla spoločný uzol.
  const spur=lines.find(l=>l.cls===7 && l.pts[0]===-1657 && l.pts[1]===243.5 &&
    l.pts[2]===-1645 && l.pts[3]===241.5);
  if(spur){
    lines.push({...spur,pts:spur.pts.slice(2)});
    spur.pts=spur.pts.slice(0,4);
  }
  add(curve(spur?[-1645,241.5]:[-1657,243.5],[-1570,230],[-1560,175],join));
  add(curve([-1501,518],[-1545,424],[-1520,240],join));
  add(Float32Array.of(...join,GATE_W.x-20,GATE_W.z));
}

// Priečny rozdeľovač hneď za bránou. Medzi stojiskami jazdíme po ich
// vonkajšej strane, takže premávka z brány nemusí prechádzať cez dráhu.
function airfieldRoute(x,z,tx,tz){
  function leg(a,b){
    const side=b<RUNWAY.z?-1:1, lane=RUNWAY.z+side*48;
    const p=[[a,b]];
    if(a<=INNER_X+1)return p.concat([[INNER_X,b],[INNER_X,RUNWAY.z]]);
    if(side<0 && a<-1310 && b<=126){
      if(b>=77)p.push([Math.min(a,-1373),b]);
      else if(a>-1370)p.push([a,62]);
      p.push([INNER_X,p[p.length-1][1]]);
    }else{
      if(b>296 && a>-1040 && a<-790){
        const bay=a<-915?-1040:-786;
        p.push([a,289],[bay,289],[bay,lane]);
      }else p.push([a,lane]);
      p.push([INNER_X,lane]);
    }
    p.push([INNER_X,RUNWAY.z]);return p;
  }
  const from=leg(x,z),to=leg(tx,tz);
  // Vynechaj spoločný koniec oboch trás.
  while(from.length>1&&to.length>1&&from.at(-2)[0]===to.at(-2)[0]&&from.at(-2)[1]===to.at(-2)[1]){
    from.pop();to.pop();
  }
  const path=from.concat(to.reverse());
  return path.filter(([a,b],i)=>!i||a!==path[i-1][0]||b!==path[i-1][1]).flat();
}

// Jeden atlas pre smerové tabule, označenia stojísk a šrafovanie dverí.
function airfieldAtlas() {
  const signs = [AIRFIELD_NAME,'VOJENSKÝ PRIESTOR   •   VSTUP ZAKÁZANÝ',
    'A1   /   SOKOL','A2   /   SOKOL','A3   /   SOKOL','A4   /   POHOTOVOSŤ',
    'H1   /   BYVOL','H2   /   OSA','H3   /   BYVOL','DRÁHA   01 – 19','TWR   •   118.70',
    'TECHNICKÁ SLUŽBA','VELITEĽSTVO','PALIVO   /   JET A–1','VÝDAJ NÁKLADU','STÍHAČKY   →',
    '←   TANKY','←   VRTUĽNÍKY','KONTROLA   •   30','T1   /   TANKY','T2   /   TANKY',
    'T3   /   TANKY','POZOR   •   ROTORY','STRÁŽ','NO STEP','', '01   →', '←   19',AIRFIELD_NAME,'VSTUP   01','VÝJAZD','VRÁTNICA'];
  const map = canvasTex(2048,(g,w,h)=>{
    let seed = 716;
    const rnd = () => (seed = Math.imul(1664525,seed)+1013904223 >>> 0) / 4294967296;
    signs.forEach((s,i)=>{
      g.save(); g.translate((i%2)*1024,Math.floor(i/2)*128);
      const red = [1,9,13,22].includes(i), amber = [14,15,16,17,18,19,20,21,24,26,27].includes(i);
      g.fillStyle = red ? '#882c20' : amber ? '#e5aa37' : '#263635'; g.fillRect(0,0,1024,128);
      const fg = amber ? '#1a1b19' : '#ebeada';
      g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(10,9,1004,110);
      g.fillStyle = fg; g.font = '900 86px Arial'; g.textAlign = 'center';
      g.fillText(s,512,95,948);
      if (!s) {
        g.beginPath(); g.rect(0,0,1024,128); g.clip(); g.fillStyle='#edb329';
        for(let x=0;x<1152;x+=128) {
          g.beginPath(); g.moveTo(x,0); g.lineTo(x+65,0); g.lineTo(x-25,128); g.lineTo(x-90,128); g.fill();
        }
      }
      for(let j=0;j<1750;j++) {
        g.fillStyle = j%3 ? 'rgba(0,0,0,0.27)' : 'rgba(255,255,255,0.15)';
        g.fillRect(rnd()*1023,rnd()*126,1+rnd()*5,1+rnd()*2);
      }
      for (const x of [23,1001]) for (const y of [22,106]) {
        g.fillStyle='#101416'; g.beginPath(); g.arc(x,y,5,0,Math.PI*2); g.fill();
        g.fillStyle='#89908d'; g.fillRect(x-3,y-4,6,6);
      }
      g.restore();
    });
  },{repeat:false});
  return new THREE.MeshStandardMaterial({map,roughness:.55,metalness:.18,emissiveMap:map,emissive:0x777777});
}

// Pôvodný fotomateriál ostáva v mierke. Škáry, škvrny a stopy pneumatík sú viazané
// na polohu v areáli, takže sa s posunom počiatku sveta neposúvajú po povrchu.
function airfieldPavement(mat,slabs) {
  mat.customProgramCacheKey = () => 'v01-pavement-' + slabs;
  mat.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 vApron;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vApron=position.xz;');
    shader.fragmentShader = `varying vec2 vApron;
      float apronHash(vec2 p) {
        vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float apronNoise(vec2 p) {
        vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(apronHash(i),apronHash(i+vec2(1,0)),f.x),
          mix(apronHash(i+vec2(0,1)),apronHash(i+1.),f.x),f.y);
      }
    ` + shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 ap = vApron;
      float grain = apronNoise(ap*2.7);
      float damp = (1.-.72*roughness) * smoothstep(.49,.81,apronNoise(ap*.165)*.69+grain*.16+apronNoise(ap*.67)*.26);
      float patina = .83+.22*apronNoise(ap*.05);
      ${slabs ? `
        vec2 panel=ap/vec2(6.,4.5)+.37;
        vec2 joint=abs(fract(panel)-.5)*vec2(6.,4.5);
        float edge=min(joint.x,joint.y);
        float aa=min(.24, max(.006,fwidth(edge)));
        patina *= (.80+.27*apronHash(floor(panel+.5))) *
          (1.-.56*(1.-smoothstep(.0,.017+.023*grain+aa,edge))*.024/(.024+aa));
        float strip=abs(ap.y-${RUNWAY.z.toFixed(1)});
        float tracks=smoothstep(110.,260.,abs(ap.x+800.))*(1.-smoothstep(390.,490.,abs(ap.x+800.)));
        float rubber=1.-smoothstep(.05,1.55,abs(strip-1.6)+.48*grain);
        patina *= 1.-.72*tracks*rubber*(.4+.6*apronNoise(ap*vec2(.032,4.)));
      ` : '' }
      diffuseColor.rgb *= patina * (1.-.39*damp);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, .16 + grain*.14, damp*.88);
    `);
  };
}

Base.prototype.buildAirfield = function () {
  const M=MAT, PI=Math.PI, signs=airfieldAtlas();
  airfieldPavement(M.concreteS,true);
  airfieldPavement(M.asphaltS,false);
  const detail = (mat,x,y,z,w,h,d,ry=0) => this.box(mat,x,y,z,w,h,d,ry,false);
  const mark = (x,z,w,d,mat=M.paintYellowLine,y=.071,ry=0) => this.add(planeGeo(w,d,1),mat,x,y,z,0,ry);
  const plate = (i,x,y,z,w,h,ry=PI) => {
    const face = new THREE.PlaneGeometry(w,h), uv=face.attributes.uv;
    for(let k=0;k<uv.count;k++) uv.setXY(k, ((i%2)+.005+.99*uv.getX(k))/2,
      1-(Math.floor(i/2)+.025+.95*(1-uv.getY(k)))/16);
    this.add(face,signs,x,y,z,0,ry);
  };
  const board = (i,x,z,ry,w=5,h=.91,y=1.65) => {
    detail(M.metalDark,x,y,z,w+.08,h+.08,.14,ry);
    plate(i,x+.08*Math.sin(ry),y,z+.08*Math.cos(ry),w,h,ry);
    for(const s of [-1,1]) detail(M.metal,x+s*w*.38*Math.cos(ry),y/2,z-s*w*.38*Math.sin(ry),.09,y,.09);
  };
  // Checkpoint s oceľovým portálom, kamerami, zábranami a samostatnými pruhmi.
  const gate=GATE_W;
  for (const side of [-1,1]) {
    const angle=side*PI/2;
    const edge=gate.x+side*4.22;
    plate(side<0?28:0,edge,6.14,gate.z,13.2,.98,angle);
    detail(M.metal,edge,6.72,gate.z,.13,.12,24.15);
    plate(31,gate.x+.4+side*2.36,.63,gate.z+8,2.65,.58,angle);
    for(const s of [-1,1]){
      const z=gate.z+s*3;
      detail(M.metalDark,edge,4.98,z,.15,.74,4.36);
      plate(s<0?30:29,edge+side*.09,4.98,z,4.24,.62,angle);
      detail(M.lightWhite,gate.x+side*2.2,5.36,z,.35,.07,3.9);
      detail(M.lightWhite,edge+side*.08,6.22,gate.z+s*9.52,.08,.08,3.9);
      plate(25,gate.x+side*1.02,1.2,gate.z+s*11,1.92,.49,angle);
    }
    mark(gate.x+12,gate.z+side*5.58,23,.15,M.paintLine);
    mark(gate.x+side*3,gate.z-side*2.86,.42,5.2,M.paintLine);
    for (let k=0;k<5;k++) {
      const x=gate.x+6+k*4, z=gate.z+side*6.6;
      this.box(M.concrete,x,.39,z,3.8,.78,.85);
      detail(M.concrete,x,.91,z,3.8,.39,.45);
      plate(25,x,.53,z-side*.44,3.63,.37,side>0?PI:0);
      detail(M.lightRed,x,1.14,z,.16,.09,.18);
    }
  }
  plate(1,gate.x-2,2.86,gate.z+8,3.3,.44,-PI/2);
  // Smer viditeľný už cez portál. Rozdelenie pruhov ostáva voľné.
  for(const [side,id] of [[-1,16],[1,15]]){
    const sz=gate.z+side*13;
    board(id,gate.x+26,sz,-PI/2,11,1.95,4.35);
    board(side<0?17:14,gate.x+26,sz,-PI/2,11,1.63,2.38);
    for(let j=0;j<3;j++){
      const x=gate.x+29+j*5;
      mark(x,gate.z+side*6.8,.34,4,M.paintLine);
      for(const d of [-1,1])mark(x+d*.66,gate.z+side*8.15,.33,1.95,M.paintLine,.073,-side*d*.75);
    }
  }
  board(18,gate.x-26,gate.z-9,-PI/2,6,1.1,1.6);
  for(let i=0;i<8;i++)mark(gate.x+25+i,gate.z,.42,11,M.paintLine);

  // Nosníky, koľajnice, pracovné zóny, údržbové stojany a vetranie.
  FLIGHT_LINE.forEach(([x,z],i)=>{
    const front=z-30;
    plate(2+i,x,14.46,front-.42,17,2.95);
    detail(M.metalDark,x,12.15,front-.35,53,.28,.66);
    detail(M.metalDark,x,16.28,front-.33,18,.18,.75);
    detail(M.lightWhite,x,16.13,front-.56,16,.07,.17);
    mark(x,(z+180)/2,.32,z-180);
    mark(x,z-10,6,.22);
    for(const side of [-1,1]) {
      const a=x+side*24;
      detail(M.metalDark,a,6,front-.27,1.5,12,.54);
      for(let j=0;j<4;j++) plate(25,a,1+j*2.93,front-.56,1.41,1.04);
      detail(M.lightRed,a,11.44,front-.6,.42,.3,.2);
      detail(M.concrete,x+side*27,.6,z,.74,1.2,59);
      detail(M.metal,x+side*26.2,3.2,z,.24,.25,59);
      mark(x+side*10,z-3,.17,46,M.paintLine);
      mark(x+side*15,z-5,.12,48);
      for(let k=0;k<14;k++) mark(x+side*16,z-27+3.45*k,2.2,.26,M.paintYellowLine,.073,.64);
      for(let j=0;j<4;j++) {
        const fz=z-23+j*15;
        detail(M.metalDark,x+side*9,13.8,fz,.84,.21,5);
        detail(M.lightWhite,x+side*9,13.66,fz,.64,.08,4.82);
        this.lampSpots.push([x+side*9,fz]);
        for(const t of [-2,2]) detail(M.metal,x+side*9,15.46,fz+t,.044,3.25,.044);
        detail(M.metal,x+side*25.8,1.3,fz,.21,2.6,.64);
        detail(M.red,x+side*25.5,1.3,fz,.37,.91,.52);
      }
      for(let j=0;j<3;j++) {
        const cx=x+side*(12+j*3.1);
        detail(M.metalDark,cx,7.3,z+29.23,2.8,2.1,.24);
        for(let k=0;k<7;k++) detail(M.metal,cx,6.5+.263*k,z+29.03,2.72,.09,.21);
      }
      // náradie za ochrannou čiarou, mimo rozpätia krídel
      const rx=x+side*21;
      this.box(M.oliveDark,rx,.84,z-10,2.6,1.65,5);
      for(let n=0;n<3;n++) {
        detail(M.metal,rx,1.68,z-12+n*2,2.68,.12,.15);
        detail(M.metal,rx-side*1.33,.82,z-12+n*2,.09,1.64,.15);
      }
      detail(M.metal,rx,.18,z-10,2.8,.18,5.14);
      detail(M.metalDark,x+side*33,6,front-1.26,11.42,.85,.16);
      for(let j=0;j<6;j++) detail(M.glassDark,x+side*(28.35+j*1.85),6,front-1.36,1.64,.68,.12);
    }
    detail(M.metalDark,x,3,z+29.3,7,6,.33);
    for(let n=0;n<11;n++) detail(M.hangarDoor,x,.31+n*.52,z+29.08,6.74,.47,.12);
    detail(M.lightGreen,x,6.27,z+29,.8,.19,.16);
    for (const s of [-1,1]) for(let k=0;k<6;k++)
      detail(M.lightBlue,x+s*11,.095,front-5-k*5,.22,.11,.21);
  });

  SERVICE_LINE.forEach(([x,z],i)=>{
    plate(i?14:11,x,18.55,z-43.45,25,2.25);
    for(const side of [-1,1])plate(25,x+side*36,1.3,z-43.55,5,.9);
  });
  for(const [x] of FLIGHT_LINE){
    for(const side of [-1,1]){
      const arc=new THREE.RingGeometry(11.84,12.16,18,1,side<0?0:PI/2,PI/2);
      arc.rotateX(-PI/2);this.add(arc,M.paintYellowLine,x+side*12,.079,192);
      for(let j=0;j<6;j++)mark(x+side*16,214+j*2.35,3.3,.23,M.paintYellowLine,.073,side*.67);
    }
  }
  for(const [i,[x,z]] of ARMOUR.entries())plate(19+i,x-11.14,6.42,z,11,1.04,-PI/2);
  // Letecká preprava. Zapustené svetlá, ochranné pásy, palety s upínacími pásmi.
  this.helipads.forEach(({x,z},i)=>{
    board(6+i,x,z-21,0,6,.86,1.16);
    for(let k=0;k<16;k++){
      const a=k*PI/8;
      this.add(new THREE.CylinderGeometry(.13,.21,.08,8),M.lightGreen,x+Math.cos(a)*11.8,.12,z+Math.sin(a)*11.8);
    }
    for(const s of [-1,1]){
      mark(x+s*15.3,z,.28,31,M.paintLine);
      mark(x,z+s*15.3,30.6,.28,M.paintLine);
      if (i!==1) {
        mark(x+s*2.7,z-27,.23,8);
        mark(x,z-27+s*4,5.6,.23);
      }
    }
  });
  this.section(-1210,44,()=>{
  // Kontrolná veža: ochoz, káblové trasy, antény, panel radaru, obrysové svetlá.
  const towerX=110,towerZ=-20;
  for(let k=0;k<8;k++){
    const a=k*PI/4;
    for(const y of [23.35,23.93]) detail(M.metal,towerX+Math.sin(a)*7.24,y,towerZ+Math.cos(a)*7.24,6.03,.07,.07,a);
    for(let j=-1;j<=1;j++){
      detail(M.metal,towerX+Math.sin(a)*7.24+j*2*Math.cos(a),23.31,towerZ+Math.cos(a)*7.24-j*2*Math.sin(a),.08,1.2,.08);
    }
    detail(k%2===0?M.lightWhite:M.lightRed,towerX+Math.sin(a)*7.79,27.7,towerZ+Math.cos(a)*7.79,1.44,.15,.15,a);
  }
  plate(10,110,12.76,-24.81,7.78,1.42);
  for(const s of [-1,1]){
    detail(M.metalDark,110+s*3.79,11,-24.68,.22,22,.34);
    detail(M.metal,110+s*5.25,31,-20,.12,6,.12);
    detail(M.lightRed,110+s*5.25,34,-20,.19,.3,.19);
  }
  for(let k=-4;k<=4;k++){
    const m=new THREE.Mesh(boxGeo(.042,1.92,.1),M.metalDark);
    m.position.set(k*.7,0,.54); this.radar.add(m);
  }
  });
  for(const [x,z] of this.guardTowers){
    detail(M.lightRed,x,13.28,z,.18,.45,.18);
    plate(23,x,8.36,z+2.51,3.75,.78,0);
  }
};
