// VERZIA 01 • Stanica – Letisko. Všetky modely sú v súradniciach hry.
// Hangáre majú voľný otvor 46 × 12 m, servisná dvojica 66 × 16 m.
Base.prototype.buildHangar=function(x,z,heavy=false){
  const m=MAT, half=heavy?46:28, depth=heavy?86:60, clear=heavy?16:12;
  const top=clear+5, face=z-depth/2, rear=z+depth/2, opening=heavy?33:23;
  const trim=(mat,dx,y,dz,w,h,d)=>this.box(mat,x+dx,y,z+dz,w,h,d,0,false);
  const F=-depth/2;
  this.mapRect('hangar',x,z,2*half,depth);
  this.box(m.wall,x,top/2,rear-.38,2*half,top,.76);
  this.box(m.corrugated,x,clear+2.5,face+.3,2*half,5,.6);
  this.box(m.hangarRoof,x,top+.23,z,2*half+1.6,.46,depth+1.8);
  trim(m.metalDark,0,top,F-.58,2*half+1.8,.66,.72);
  trim(m.metal,0,clear+.03,F-.41,2*half+.8,.22,.93);
  trim(m.metalDark,0,clear-.08,F-.06,2*opening,.15,.61);
  for(const s of [-1,1]){
    const wall=s*(half-.34), col=s*(half+opening)/2;
    this.box(m.corrugated,x+wall,top*.5,z,.68,top,depth);
    this.box(m.wall,x+col,clear*.5,face+.3,half-opening,clear,.6);
    trim(m.concrete,wall,1.05,0,.92,2.1,depth);
    trim(m.metalDark,s*half,top,0,1.6,.48,depth+1.5);
    // Odstupňované posuvné krídla. Otvor a hrany v kolíziách sú zhodné s modelom.
    const doorX=s*(half+(heavy?-5:5));
    this.collider(x+doorX,clear/2,face-.74,11.55,clear,1.16);
    for(let j=0;j<2;j++){
      trim(m.hangarDoor,doorX-s*j*.27,clear/2,F-.48-.5*j,11.4,clear-.12,.36);
    }
    for(let j=-3;j<=3;j++)trim(m.metal,doorX+j*1.83,clear/2,F-1.19,.084,clear,.12);
    for(const y of [.36,clear-.42])trim(m.metalDark,doorX,y,F-1.22,11.63,.32,.16);
    trim(m.metalDark,s*opening,clear*.5,F-.22,.35,clear,.48);
    trim(m.lightRed,s*(half-.6),top+.82,F,.34,.35,.34);
    for(let j=0;j<6;j++){
      const dz=(j-2.5)*depth/6;
      trim(m.glassDark,s*(half+.04),top-3,dz,.085,2.7,depth/6-.64);
      trim(m.metal,s*(half+.12),top-3,dz,.16,.12,depth/6-.56);
      trim(m.concrete,s*(half-.02),top/2,dz-depth/12,.83,top,.36);
      trim(m.glassDark,s*(half*.54),top+.51,dz,half*.36,.16,depth/6-2);
      for(const q of [-1,1])trim(m.metal,s*half*(.54+.18*q),top+.64,dz,.22,.24,depth/6-1.85);
    }
    for(const y of [2.4,8.5])trim(m.metalDark,s*(half-.85),y,0,.21,.21,depth-1);
    for(const j of [0,1,2]){
      trim(m.metal,s*(half-4-j*3.8),top+.98,depth*.34,3,1.46,4.4);
      trim(m.metalDark,s*(half-4-j*3.8),top+1.74,depth*.34,2.4,.15,3.8);
    }
    for(const d of [F+.6,-F-.72])trim(m.metal,s*(half+.26),top*.48,d,.24,top*.96,.24);
    if(heavy){
      trim(m.lightWhite,s*15,top-3,0,.48,.12,depth*.83);
      trim(m.lightWhite,s*17,clear+.12,F-.89,17,.14,.12);
      this.lampSpots.push([x+s*17,face],[x+s*17,z+6]);
    }
  }
  // Priehradové nosníky a pásové presvetlenie zadnej steny.
  for(let i=0;i<6;i++){
    const dz=(i-2.5)*(depth-2)/6;
    for(const y of [top-1.91,top-.24])trim(m.metalDark,0,y,dz,2*half,.28,.26);
    const step=half/6;
    for(let j=0;j<12;j++)this.add(boxGeo(Math.hypot(step,1.7),.16,.19),m.metal,
      x-half+(j+.5)*step,top-1.08,z+dz,0,0,(j%2?1:-1)*Math.atan2(1.7,step));
  }
  for(let j=-4;j<=4;j++){
    trim(m.glassDark,j*half*.205,top-4,depth/2-.82,half*.19,2.58,.14);
    trim(m.metal,j*half*.205,top-4,depth/2-.94,half*.19,.12,.17);
  }
  this.box(m.red,x-22,.75,z+20,3,1.5,1.2);
  this.box(m.yellow,x+21,.5,z+18,2,1,4);
};

// Pohyblivé schodíky odstavené na okraji stojiska. Jeden statický kolízny objem.
Base.prototype.apronSteps=function(x,z){
  this.apronShadows.push([x,z]);
  const m=MAT;
  const part=(mat,u,y,v,w,h,d)=>this.box(mat,x+u,y,z+v,w,h,d,0,false);
  part(m.metalDark,0,.43,0,2.28,.25,6);
  for(let i=0;i<14;i++)part(m.metal,0,.6+i*.21,-2.7+i*.33,2,.095,.35);
  part(m.metal,0,3.54,2.39,2.14,.16,1.28);
  for(const s of [-1,1]){
    for(const v of [-2.27,2.32]){
      this.add(new THREE.CylinderGeometry(.34,.34,.22,12),m.rubber,x+s*1.14,.37,z+v,0,0,Math.PI/2);
      this.add(new THREE.CylinderGeometry(.16,.16,.24,10),m.metal,x+s*1.15,.37,z+v,0,0,Math.PI/2);
    }
    for(let i=0;i<=14;i+=2)part(m.yellow,s,.96+i*.21,-2.7+i*.33,.064,1.15,.064);
    for(const y of [1.01,1.58]){
      this.add(boxGeo(.07,.07,5.48),m.yellow,x+s,y+1.47,z-.39,-Math.atan2(.21,.33));
      part(m.yellow,s,y+2.94,2.42,.07,.07,1.11);
    }
    for(const v of [1.84,2.89])part(m.metalDark,s,1.96,v,.11,3.14,.11);
  }
  this.collider(x,2,z,2.36,4,6.1);
};

Base.prototype.apronCart=function(x,z){
  this.apronShadows.push([x,z]);
  const m=MAT;
  this.box(m.metalDark,x,.54,z,2.55,.26,4.5,0,false);
  for(const s of [-1,1]){
    for(const v of [-1.52,1.52])this.add(new THREE.CylinderGeometry(.34,.34,.26,12),m.rubber,x+1.17*s,.36,z+v,0,0,Math.PI/2);
    this.box(m.yellow,x,.82,z+s*2.15,2.5,.4,.12,0,false);
  }
  this.box(m.canvas,x,1.4,z,2.22,1.5,3.75,0,false);
  for(const v of [-1.23,0,1.23])this.box(m.oliveDark,x,1.44,z+v,2.29,1.57,.14,0,false);
  this.collider(x,1.1,z,2.56,2.2,4.55);
};

// Odstavené dopravné lietadlo, vlastná silueta. Trup zo sekcií, vysoké krídlo,
// štyri gondoly, podvozok a chvost. Bez ďalšej simulácie alebo aktívneho vozidla.
Base.prototype.freighter=function(x,z){
  const m=MAT;
  // Spojené eliptické rezy so spoločnými normálami. Kabína, brucho a
  // zdvihnutý chvost majú rozdielne osi, na spojoch nevznikajú medzery.
  const skin=new THREE.MeshStandardMaterial({color:0x9b9d8c,roughness:.71,metalness:.18});
  const rings=[
    [-20.25,3.83,.08,.08],[-20,3.84,.85,.67],[-19.45,3.89,1.49,1.09],
    [-18.7,3.97,1.91,1.42],[-17.9,4.1,2.13,1.63],[-16.34,4.49,2.44,2.32],
    [-15,4.53,2.52,2.5],[-13.3,4.53,2.53,2.52],[7.3,4.53,2.53,2.52],
    [10.5,4.86,2.38,2.19],[15.4,5.98,1.63,1.31],[18.6,6.51,.85,.68],[21,6.77,.12,.19]
  ];
  const body=new THREE.BufferGeometry(),pts=[],idx=[],segments=40;
  rings.forEach(([v,cy,rx,ry],j)=>{
    for(let i=0;i<segments;i++){
      const a=i*2*Math.PI/segments;
      pts.push(rx*Math.cos(a),cy+ry*Math.sin(a),v);
      if(j){
        const k=(j-1)*segments+i,l=(j-1)*segments+(i+1)%segments;
        idx.push(k,l,k+segments,l,l+segments,k+segments);
      }
    }
  });
  body.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));body.setIndex(idx);body.computeVertexNormals();
  this.add(body,skin,x,0,z);
  const piece=(mat,u,y,v,w,h,d)=>this.box(mat,x+u,y,z+v,w,h,d,0,false);
  // Sklo sleduje ten istý prierez ako plášť. Medzery medzi panelmi
  // tvoria rám okna vrátane čelného stĺpika.
  const windshield=new THREE.MeshStandardMaterial({color:0x122431,metalness:.22,roughness:.18,side:THREE.DoubleSide});
  function pane(side,from,to){
    const g=new THREE.BufferGeometry(),v=[],tri=[];
    for(let i=0;i<=6;i++){
      const a=from+(to-from)*i/6;
      for(let edge=0;edge<2;edge++){
        const along=-18.38+edge*1.19+a*a*(edge?.87:1.07);
        const j=rings.findIndex(r=>r[0]>=along),r=rings[j-1],R=rings[j];
        const at=k=>r[k]+(R[k]-r[k])*(along-r[0])/(R[0]-r[0]);
        const y=at(1)+at(3)*Math.cos(a*.64);
        const u=(at(2)+.053)*Math.sin(a*.64);
        v.push(side*u,y+.044,along);
      }
      const k=i*2;
      if(i)tri.push(k-2,k-1,k,k,k-1,k+1);
    }
    g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
    g.setIndex(tri);g.computeVertexNormals();return g;
  }
  for(const s of [-1,1]){
    for(const [a,b] of [[.06,.78],[.82,1.32],[1.35,1.85]])this.add(pane(s,a,b),windshield,x,0,z);
    piece(m.metalDark,s*2.52,4.61,-11.85,.14,2.27,1.81);
    piece(m.rubber,s*2.6,4.59,-11.85,.04,2.06,1.59);
    this.add(new THREE.SphereGeometry(1,18,10),skin,x+s*2.11,2.94,z+3.1,0,0,0,1.08,1.08,6.9);
    for(let j=0;j<4;j++){
      const at=-8.9+j*4.86;
      this.add(new THREE.CylinderGeometry(.225,.225,.13,16),m.glassDark,x+s*2.5,4.99,z+at,0,0,Math.PI/2);
    }
    this.airPanel(7,x+s*2.55,4.71,z-6.64,2.8,1.21,s*Math.PI/2);
    piece(m.yellow,s*2.62,3.55,-11.85,.13,.09,1.81);
    this.airPanel(11,x+s*.284,12.27,z+17.52,2.83,1.88,s*Math.PI/2);
    piece(m.red,s*.281,13.43,17.92,.024,.24,3.79);
  }
  for(const at of [-9.9,-4,7]){
    this.add(new THREE.TorusGeometry(2.526,.018,5,40),m.metal,x,4.53,z+at);
  }
  piece(m.lightRed,0,7.18,-8,.29,.26,.25);
  piece(m.metalDark,0,7.23,4,.12,.67,1.07);
  const fin=new THREE.Shape();
  fin.moveTo(8,6.3);fin.lineTo(17,14.4);fin.lineTo(20,14.4);fin.lineTo(19,6.2);fin.closePath();
  const tail=new THREE.ExtrudeGeometry(fin,{depth:.54,bevelEnabled:false});
  tail.rotateY(-Math.PI/2);
  this.add(tail,skin,x+.27,0,z);
  piece(m.metalDark,0,14.32,18.48,.61,.26,3.08);
  piece(m.lightRed,0,14.53,18,.2,.17,.2);

  for(const s of [-1,1]){
    const wing=(span,depth,sweep,y,v)=>{
      const p=new THREE.Shape();
      p.moveTo(0,0);p.lineTo(s*span,sweep);p.lineTo(s*span,sweep+depth*.32);p.lineTo(0,depth);p.closePath();
      const mesh=new THREE.ExtrudeGeometry(p,{depth:.52,bevelEnabled:true,bevelSize:.12,bevelThickness:.14,bevelSegments:2});
      mesh.rotateX(Math.PI/2);
      this.add(mesh,skin,x,y,z+v);
      piece(s>0?m.lightGreen:m.lightRed,s*span,y-.2,v+sweep+.23,.19,.19,.38);
    };
    wing(22.5,8,7.8,6.78,-5);wing(8,4,3.1,13.89,15);
    for(const u of [7,14]){
      const v=-6.1+u*.36;
      piece(m.metalDark,s*u,5.6,v+1.6,.47,1.9,3.14);
      this.add(new THREE.CylinderGeometry(.87,1.14,4.56,20),skin,x+s*u,4.59,z+v,Math.PI/2);
      this.add(new THREE.CylinderGeometry(1.02,1.02,.16,20),m.rubber,x+s*u,4.59,z+v-2.28,Math.PI/2);
      this.add(new THREE.ConeGeometry(.38,.57,12),m.metal,x+s*u,4.59,z+v-2.45,-Math.PI/2);
      // Šesťlistá vrtuľa, nábežný prstenec a výfuk motora.
      this.add(new THREE.TorusGeometry(1.02,.083,6,24),m.metal,x+s*u,4.59,z+v-2.33);
      this.add(new THREE.CylinderGeometry(.58,.68,.74,16),m.rubber,x+s*u,4.59,z+v+2.35,Math.PI/2);
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3+u*.44,dx=Math.sin(a),dy=Math.cos(a);
        this.add(boxGeo(.31,1.98,.11),m.rubber,x+s*u+1.24*dx,4.59+1.24*dy,z+v-2.52,0,.13,-a);
        this.add(boxGeo(.29,.19,.12),m.yellow,x+s*u+2.23*dx,4.59+2.23*dy,z+v-2.52,0,.13,-a);
      }
      this.collider(x+s*u,4.68,z+v,2.13,2.36,4.55);
    }
    for(const v of [-13,2,3.4,4.8]){
      const u=v<0?.35:2.5;
      piece(m.metalDark,s*u,1.68,v,.22,2.36,.22);
      this.add(new THREE.CylinderGeometry(.65,.65,.49,16),m.rubber,x+s*u,.69,z+v,0,0,Math.PI/2);
      this.add(new THREE.CylinderGeometry(.33,.33,.51,12),m.metal,x+s*u,.69,z+v,0,0,Math.PI/2);
    }
    this.collider(x+s*2.5,1.39,z+3.4,.74,2.8,4);
    this.collider(x+s*11,6.48,z+2,22,.86,5,0,-s*.23);
  }
  this.collider(x,1.1,z-13,1.22,2.2,1.3);
  this.collider(x,4.51,z-3,4.9,4.92,33);
  this.collider(x,9.23,z+16,1.55,9.84,7.5);
};

Base.prototype.buildFlightCampus=function(){
  const m=MAT;
  const slab=(x,z,w,d,y=.039,mat=m.concrete,rot=0,type=mat===m.asphalt?'road':'apron')=>{
    this.surface(mat,x,z,w,d,y,10,rot);
    this.mapRect(type,x,z,w,d,rot);
  };
  const paint=(x,z,w,d,mat=m.paintYellowLine,angle=0)=>this.add(planeGeo(w,d,1),mat,x,.076,z,0,angle);
  const detail=(mat,x,y,z,w,h,d)=>this.box(mat,x,y,z,w,h,d,0,false);
  const mid=(RUNWAY.x0+RUNWAY.x1)/2,length=RUNWAY.x1-RUNWAY.x0;
  slab(mid,RUNWAY.z,length+48,RUNWAY.w,.05,m.concrete,0,'runway');
  // Priečna komunikácia prepája obe strany ešte pred prahom dráhy.
  slab(-1380,180,76,480,.031);
  slab(-1390,180,62,12,.045,m.asphalt);
  slab(INNER_X,180,14,422,.046,m.asphalt);
  for(const s of [-1,1]){
    const z=180+s*48;
    slab(-810,z,1156,19,.044,m.asphalt,0,'taxi');
    paint(-810,z,1156,.29);
    for(const dir of [-1,1])paint(-810,z+dir*9,1156,.14,m.paintLine);
    for(const x of [-1290,-1060,-744,-468,-306]){
      slab(x,180+s*32,20,24,.04,m.asphalt,0,'taxi');
      paint(x,180+s*31,.31,35);
      for(const q of [-1,1])paint(x,180+s*(29+q*.5),18,.2);
    }
    for(let i=0;i<6;i++)paint(INNER_X,180+s*(12+6*i),.21,3,m.paintLine);
    const turn=new THREE.RingGeometry(14.82,15.18,20,1,s<0?-Math.PI/2:0,Math.PI/2);
    turn.rotateX(-Math.PI/2);this.add(turn,m.paintLine,INNER_X-15,.08,180+s*15);
  }
  // Vľavo od vjazdu sú tri otvorené prejazdné garáže s číslovanými státiami.
  slab(-1220,37,344,176);
  this.mapRect('building',-1356,101,22,42);
  for(const z of [80,94,108,122]){
    this.box(m.concrete,-1356,3.55,z,22,7.1,.55);
    detail(m.yellow,-1367.32,1.52,z,.17,3.04,.6);
    for(const y of [.5,1.5,2.5])detail(m.metalDark,-1367.44,y,z,.09,.38,.63);
  }
  this.box(m.hangarRoof,-1356,7.31,101,23,.46,43);
  for(const [x,z] of ARMOUR){
    for(const s of [-1,1]){
      detail(m.lightWhite,x,6.83,z+s*4,17,.14,.29);
      paint(x-1,z+s*4.9,27,.18);
      for(let j=0;j<7;j++)paint(x-10+j*3,z+s*5.96,2.39,.19,m.paintYellowLine,s*.68);
    }
    detail(m.oliveDark,x-10.87,6.37,z,.36,1.45,13.7);
  }
  // Plochy vrtuľníkov sú otvorené zhora, zázemie je až za nimi.
  for(const [x,z] of PADS){
    this.box(m.corrugated,x,4.35,z-60,48,8.7,20);
    this.mapRect('building',x,z-60,48,20);
    detail(m.hangarRoof,x,8.96,z-60,49,.56,21);
    for(let i=-1;i<=1;i++){
      detail(m.hangarDoor,x+14*i,3,z-49.82,12,6,.24);
      this.airPanel(14,x+14*i,7.25,z-49.79,12,1.4,0);
      detail(m.lightWhite,x+14*i,6.19,z-49.53,7,.16,.35);
    }
    paint(x,z+27,.22,22);
  }
  // Vpravo prvé štyri stojiská ležia oproti vjazdu. Náklad je ďalej.
  slab(-1232,278,340,122);
  slab(-917,302,290,170);
  [...FLIGHT_LINE,...SERVICE_LINE].forEach(([x,z],i)=>{
    this.buildHangar(x,z,i>=4);this.detailBay(x,z,i);
    if(i<4)return;
    for(const s of [-1,1]){
      paint(x+s*30,252,.17,66,m.paintLine);
      for(let k=0;k<15;k++)paint(x+s*33,224+4*k,5,.22,m.paintYellowLine,s*.6);
    }
    paint(x,257,.29,79);
  });
  this.freighter(...FREIGHT);
  const [fx,fz]=FREIGHT;
  this.mapRect('aircraft',fx,fz,5.2,41);this.mapRect('aircraft',fx,fz+1,45,4);
  this.apronSteps(fx-3.66,fz-14.24);
  for(const [x,z] of [[-933,270],[-827,266],[-1300,312],[-1050,287]])this.apronSteps(x,z);
  for(const [x,z] of [[-957,275],[-893,268],[-1310,258],[-1156,279],[-760,315]])this.apronTug(x,z);
  for(const x of [-1044,-938,-884,-807])for(const z of [253,263])this.apronCart(x,z);
  this.truck(-930,288,0);this.truck(-819,287,Math.PI/2);
  // Služobný okruh, kasárne, palivo a technický dvor.
  slab(-652,30,820,184,.033);
  slab(-508,322,541,174,.033);
  for(const [z,start] of [[-55,-1382],[96,-1332],[272,-756],[406,-1382]]){
    slab((start-229)/2,z,-229-start,9,.042,m.asphalt);
    for(let x=start+9;x<-232;x+=18)paint(x,z,7,.15,m.paintLine);
  }
  for(const x of [-1047,-757,-229]){
    for(const s of [-1,1])slab(x,180+s*141,10,187,.043,m.asphalt);
  }
  for(const x of [-988,-798,-712,-658]){
    const z=12;
    this.box(m.wall,x,5,z,46,10,21);
    this.mapRect('building',x,z,46,21);
    detail(m.hangarRoof,x,10.28,z,47,.56,22);
    for(let i=-1;i<=1;i++){
      detail(m.hangarDoor,x+i*14,3.4,z+10.71,12,6.8,.26);
      this.airPanel(14,x+i*14,8.2,z+10.96,12,1.8,0);
      detail(m.lightWhite,x+i*14,7,z+11,5,.16,.4);
      detail(m.metal,x+i*14,11.44,z,5,1.83,6);
      paint(x+14*i-6,z+21,.22,20);
    }
  }
  for(let i=0;i<=12;i++)paint(-897+4.8*i,36,.15,9,m.paintLine);
};
