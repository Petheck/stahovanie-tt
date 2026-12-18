// Kobalt. Služobný okruh vedie pred hangármi, cez spojky a po hlavnej ceste.
// Trasu používajú GPS aj policajné hliadky. Body sú vždy v absolútnych metroch.
function airfieldRoute(x,z,tx,tz) {
  function leg(a,b) {
    if (a <= INNER_X && b > 90) return [[a,b],[INNER_X,b > 305 ? GATE_W.z : b],[INNER_X,60]];
    if (b < -35) {
      if (a < -520) return [[a,b],[a,-124],[-706,-124],[-706,-20],[INNER_X,-20],[INNER_X,60]];
      const link = a < -79 ? -316 : 182;
      const front = Math.min(-67,b);
      return [[a,b],[a,front],[link,front],[link,60]];
    }
    if (b > 100 && a > 425) return [[a,b],[560,Math.min(250,b)],[560,60]];
    if (b > 280 && a > -210 && a < 60) return [[a,b],[-178,b],[-178,60]];
    return [[a,b],[a,60]];
  }
  let path;
  if (x===tx && z===tz) return [x,z,tx,tz];
  if (x < -665 && tx < -665 && Math.abs(z-330)<7 && Math.abs(tz-330)<7) return [x,z,tx,tz];
  if (x < -665 && tx < -665 && z > 55 && tz > 55)
    path = [[x,z],[INNER_X,z],[INNER_X,tz],[tx,tz]];
  else if (z < -38 && tz < -38 && Math.min(x,tx) > -330 && Math.max(x,tx) < 420)
    path = [[x,z],[x,-67],[tx,-67],[tx,tz]];
  else if (Math.hypot(tx-x,tz-z) < 95) path = [[x,z],[tx,tz]];
  else path = leg(x,z).concat(leg(tx,tz).reverse());
  return path.filter(([a,b],i) => !i || a!==path[i-1][0] || b!==path[i-1][1]).flat();
}

// Jeden atlas pre smerové tabule, označenia stojísk a šrafovanie dverí.
function airfieldAtlas() {
  const signs = ['LETECKÁ ZÁKLADŇA   /   KOBALT','VOJENSKÝ PRIESTOR   •   VSTUP ZAKÁZANÝ',
    'A1   /   SOKOL','A2   /   SOKOL','A3   /   SOKOL','A4   /   POHOTOVOSŤ',
    'H1   /   BYVOL','H2   /   OSA','H3   /   BYVOL','01 – 19','TWR   •   118.70',
    'TECHNICKÁ SLUŽBA','VELITEĽSTVO','PALIVO   /   JET A–1','VÝDAJ NÁKLADU','HANGÁRE   ↑',
    '←   LETOVÁ PLOCHA','←   H1 – H3','KONTROLA   •   30','B1   /   B2','B3   /   B4',
    'VÝJAZD   →','POZOR   •   ROTORY','SEKTOR   07','NO STEP','', '01   →', '←   19','PIEŠČANY    /    KOBALT','VSTUP   01','VÝJAZD','VRÁTNICA'];
  const map = canvasTex(2048,(g,w,h)=>{
    let seed = 716;
    const rnd = () => (seed = Math.imul(1664525,seed)+1013904223 >>> 0) / 4294967296;
    signs.forEach((s,i)=>{
      g.save(); g.translate((i%2)*1024,Math.floor(i/2)*128);
      const red = [1,9,13,22].includes(i), amber = [14,15,16,17,18,21,24,26,27].includes(i);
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
  mat.customProgramCacheKey = () => 'kobalt-pavement-' + slabs;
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
        float strip=abs(ap.y+250.);
        float tracks=smoothstep(165.,390.,abs(ap.x))*(1.-smoothstep(545.,660.,abs(ap.x)));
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
  const road = (x,z,w,d,mat=M.asphalt) => {
    this.surface(mat,x,z,w,d,.033);
    this.mapRect(mat===M.asphalt?'road':'apron',x,z,w,d);
  };
  road(-650,-97.5,102,103,M.concrete);
  road(-706,-72,10,114); road(-690,-20,22,10); road(INNER_X,14.5,12,79);
  road(-316,7,10,94); road(170,-85,80,30,M.concrete); road(182,-8,12,124);
  road(-178,266,12,400); road(-166,450,12,12);
  for (const x of [-316,182,-178,INNER_X]) {
    const lo=x===-178?70:x===INNER_X?-10:-34, hi=x===-178?447:50;
    for(let z=lo;z<hi;z+=10) mark(x,z,.16,4,M.paintLine);
  }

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
  board(18,-760,322,-PI/2); board(15,-689,269,0);
  board(16,-524,69,-PI/2); board(17,158,69,-PI/2); board(21,-696,319,0);
  for (let i=0;i<8;i++) mark(-765+i,330,.42,11,M.paintLine);

  // Nosné oblúky, koľajnice, pracovné zóny, údržbové stojany a vetranie.
  FLIGHT_LINE.forEach(([x,z],i)=>{
    const front=z-30;
    plate(2+i,x,14.46,front-.09,17,2.95);
    detail(M.metalDark,x,12.15,front-.35,53,.28,.66);
    detail(M.metalDark,x,16.28,front-.33,18,.18,.75);
    detail(M.lightWhite,x,16.13,front-.56,16,.07,.17);
    mark(x,(z-160)/2,.32,z+160);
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
    for(let j=0;j<8;j++){
      const dz=z-28+j*8;
      for(let k=0;k<20;k++){
        const a=PI*(k+.5)/20;
        const dx=27.55*Math.cos(a), dy=14.96*Math.sin(a);
        const len=2*Math.sin(PI/40)*Math.hypot(27.55*Math.sin(a),14.96*Math.cos(a));
        this.add(boxGeo(len+.06,.35,.32),M.metalDark,x+dx,3+dy,dz,0,0,Math.atan2(14.96*Math.cos(a),-27.55*Math.sin(a)));
      }
    }
    detail(M.metalDark,x,3,z+29.3,7,6,.33);
    for(let n=0;n<11;n++) detail(M.hangarDoor,x,.31+n*.52,z+29.08,6.74,.47,.12);
    detail(M.lightGreen,x,6.27,z+29,.8,.19,.16);
    for (const s of [-1,1]) for(let k=0;k<6;k++)
      detail(M.lightBlue,x+s*11,.095,front-5-k*(front+146)/6,.22,.11,.21);
  });

  // Rolovanie, prahy a dotyková zóna. Všetky tabule sú mimo pásu krídel.
  for(const x of [-650,-260,-180,-100,250,650]) {
    board(9,x-16,-211,0,4,.93,.8);
    for(const s of [-1,1]) {
      for(let j=0;j<5;j++) detail(M.lightBlue,x+s*11.6,.18,-178-11*j,.31,.23,.31);
      for(let k=0;k<8;k++) mark(x+s*(1+k*1.25),-218,.7,.21);
      // štvrťkružnica odbočenia na dráhu
      const curve = new THREE.RingGeometry(17.84,18.16,22,1,s<0?0:PI/2,PI/2);
      curve.rotateX(-PI/2);
      this.add(curve,M.paintYellowLine,x+s*18,.079,-232);
    }
  }
  // Stojiská pred hangármi. Označenia sú v jednej dávke s existujúcou farbou.
  for(const [x] of FLIGHT_LINE.slice(0,3)){
    for(const side of [-1,1]){
      mark(x+side*14,-100,.16,39,M.paintLine);
      mark(x+side*8,-119.5,12,.16,M.paintLine);
      mark(x+side*8,-80.5,12,.16,M.paintLine);
      for(let j=0;j<7;j++)mark(x+side*16,-116+j*2.2,3.3,.23,M.paintYellowLine,.073,side*.67);
      // Vodiace oblúky medzi stojiskom a rovnobežnou rolovačkou.
      const bend=new THREE.RingGeometry(13.87,14.13,18,1,side<0?0:PI/2,PI/2);
      bend.rotateX(-PI/2);
      this.add(bend,M.paintYellowLine,x+side*14,.078,-146);
    }
    for(const z of [-96,-100,-104])mark(x,z,5,.25,M.paintYellowLine,.076);
  }
  this.approachLights = [];
  for(const s of [-1,1]) {
    for(let i=0;i<5;i++){
      const x=s*(712+i*13);
      for(const d of [-3,0,3]) detail(M.lightWhite,x,.12,-250+d,.49,.15,.4);
    }
    for(let i=0;i<4;i++){
      const x=s*427,z=-281-i*2.15;
      detail(M.metalDark,x,.42,z,1.14,.84,1.18);
      const unit = new THREE.Mesh(boxGeo(.1,.29,.95),M.lightWhite);
      unit.position.set(x+s*.61,.62,z);
      this.group.add(unit);
      this.approachLights.push({unit,s,slope:Math.tan((3.5-i/3)*DEG)});
    }
    for(let x=-600;x<=600;x+=30) {
      detail(Math.abs(x)>490?M.lightRed:M.lightWhite,x,.093,-250+s*.82,.24,.046,.16);
    }
  }
  board(26,-669,-191,0,4,.8,.82); board(27,668,-191,0,4,.8,.82);

  // Letecká preprava. Zapustené svetlá, ochranné pásy, palety s upínacími pásmi.
  this.helipads.forEach(({x,z},i)=>{
    board(6+i,x,-56,0,6,.86,1.16);
    for(let k=0;k<16;k++){
      const a=k*PI/8;
      this.add(new THREE.CylinderGeometry(.13,.21,.08,8),M.lightGreen,x+Math.cos(a)*11.8,.12,z+Math.sin(a)*11.8);
    }
    for(const s of [-1,1]){
      mark(x+s*15.3,z,.28,31,M.paintLine);
      mark(x,z+s*15.3,30.6,.28,M.paintLine);
      if (i!==1) {
        mark(x+s*2.7,-108,.23,8);
        mark(x,-108+s*4,5.6,.23);
      }
    }
  });
  board(14,266,-112,0); board(22,355,-112,0);
  for(const x of [278,340,399]) for (const z of [-64,-68,-72]){
    const h=(x+z)%3===0?2.36:1.16;
    this.box(M.wood,x,.14,z,3,.28,2.4);
    this.box(M.camoGreen,x,.28+h/2,z,2.9,h,2.3);
    for (const s of [-1,1]){
      detail(M.oliveDark,x+s*.96,h+.31,z,.14,.08,2.4);
      for(const d of [-1,1]) detail(M.oliveDark,x+s*.96,.28+h/2,z+d*1.16,.14,h,.07);
    }
  }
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
  plate(10,110,17,-24.56,8,1.72);
  for(const s of [-1,1]){
    detail(M.metalDark,110+s*3.79,11,-24.68,.22,22,.34);
    detail(M.metal,110+s*5.25,31,-20,.12,6,.12);
    detail(M.lightRed,110+s*5.25,34,-20,.19,.3,.19);
  }
  for(let k=-4;k<=4;k++){
    const m=new THREE.Mesh(boxGeo(.042,1.92,.1),M.metalDark);
    m.position.set(k*.7,0,.54); this.radar.add(m);
  }
  // Štáb, kasárne, údržba podvozkov a nádrže so servisnými rebríkmi.
  plate(12,-90,5.48,428.06,13,1.7,0);
  detail(M.glassDark,-90,1.7,428.1,5,3.4,.15);
  for(const dx of [-2.5,0,2.5]) detail(M.metal,-90+dx,1.7,428.22,.13,3.4,.11);
  for(const x of [210,310]) for(const z of [140,205]){
    detail(M.concrete,x,3.88,z+6.04,6,.23,2.6);
    detail(M.lightWhite,x,3.7,z+6.33,2.8,.08,.23);
    detail(M.metalDark,x,2.15,z+5.04,2.23,3,.16);
    plate(x===210?19:20,x+6,2.2,z+5.1,5.35,.96,0);
    for(const dx of [-20,20]){
      detail(M.metal,x+dx,3.07,z+5.14,.18,6.1,.16);
      detail(M.oliveDark,x+dx,7.23,z,1.16,3.25,.84);
    }
  }
  plate(11,-572,7.83,139.42,14,.51);
  for(let i=0;i<4;i++) {
    const x=-593+14*i;
    detail(M.lightWhite,x,6.22,141,7,.16,.51);
    mark(x,126,.22,29); mark(x,133,5.5,.18);
    for (const s of [-1,1]) detail(M.metalDark,x+s*5,1.15,154,2.5,2.3,3);
  }
  for(const x of [530,565]) for(const z of [300,338]){
    for (const y of [1,4,7,9.78]) this.add(new THREE.TorusGeometry(7.03,.09,5,32),y===7?M.red:M.metal,x,y,z,PI/2);
    for(const dx of [-.4,.4]) detail(M.metalDark,x+dx,5.3,z-7.3,.09,10.6,.09);
    for(let k=0;k<30;k++) detail(M.metal,x,.3+k*.35,z-7.3,.83,.07,.08);
    for(let k=0;k<5;k++) this.add(new THREE.TorusGeometry(.61,.04,5,12,PI),M.metal,x,4+k*1.2,z-7.26,PI/2,0,PI);
    detail(M.lightRed,x,11.73,z,.26,.23,.26);
  }
  board(13,531,267,PI,7,1.2,2);
  board(11,-607,129,PI,6.6,1.25,2);
  // Strážne veže a obvodová služobná cesta.
  for (const [x,z] of this.guardTowers) {
    detail(M.lightRed,x,13.28,z,.18,.45,.18);
    detail(M.metal,x-1.6,13,z,.082,4.2,.082);
    detail(M.metalDark,x,8.35,z+2.42,3.85,.88,.12);
    plate(23,x,8.36,z+2.51,3.75,.78,0);
  }
  for(const s of [-1,1]) {
    road(0,s*458,1516,7);
    road(s*754,0,7,909);
    for(let x=-720;x<=720;x+=40) mark(x,s*458,6,.16,M.paintLine);
    for(let z=-435;z<=435;z+=40) mark(s*754,z,.16,6,M.paintLine);
  }
};
