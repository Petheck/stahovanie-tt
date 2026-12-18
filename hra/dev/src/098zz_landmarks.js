// Jednotlivé modely podľa fotografií MsKS a Wikimedia Commons, pozri README.
// U je vzdialenosť po čelnej stene, D vyloženie smerom k chodníku, y výška.
function frontPoint(w,u,y,d) {
  return [w.x+w.ux*u+w.nx*d,y,w.z+w.uz*u+w.nz*d,u];
}
function soffit(G,w,u,y,d,width,depth,col) {
  G.face([[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>
    frontPoint(w,u+i*width/2,y,d+j*depth/2)),[0,-1,0],col,K_PLAIN,w.id);
}
function winterovaArcade(G,w,box) {
  const L=w.len, stone=0xe6e1d6, paint=0x508781;
  box(L/2,3,1.82,L+.22,.22,3.8,stone);
  soffit(G,w,L/2,3,1.82,L,3.8,0xe6dcc6);
  box(L/2,2.77,2.9,L,.24,.42,stone);
  soffit(G,w,L/2,2.77,2.9,L,.42,stone);
  box(L/2,3.21,3.67,L+.24,.052,.14,0x89908d);
  box(L/2,.006,1.99,L,.045,4.14,0x847970);
  const bays=Math.round(L/1.03);
  for(let i=0;i<bays;i++)for(let j=0;j<4;j++){
    const a=i*L/bays+.008,b=(i+1)*L/bays-.008;
    G.face([[a,j],[a,j+.98],[b,j+.98],[b,j]].map(([u,d])=>frontPoint(w,u,.06,d)),
      [0,1,0],[0xc1b4a1,0xb3a996,0xc0ad9a,0xb4ad9e][(i+j*3)%4],K_PLAIN,w.id);
  }
  for(let i=0;i<w.pillars.length;i++){
    const u=w.pillars[i];
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6, b=a+Math.PI/6;
      const p=(angle,y)=>frontPoint(w,u+.19*Math.cos(angle),y,2.9+.19*Math.sin(angle));
      const c=Math.cos((a+b)/2),s=Math.sin((a+b)/2);
      G.face([p(a,.04),p(b,.04),p(b,2.79),p(a,2.79)],
        [w.ux*c+w.nx*s,0,w.uz*c+w.nz*s],paint,K_PLAIN,w.id);
    }
    box(u,.04,2.9,.4,.12,.4,0x555f59);
    box(u,2.75,2.9,.41,.035,.41,0x365450);
    if(i>0){
      const mid=(w.pillars[i-1]+u)*.5;
      box(mid,2.94,1.42,1.19,.06,.24,0xb1a78f);
      soffit(G,w,mid,2.939,1.42,1.16,.22,0xfff6df);
    }
  }
}

function fontanaDetail(G,w,box) {
  const snow=0xeeeae0, red=0xad482b, frame=0x833822;
  // Dláždená plocha pred schodmi a prístup k pokladni.
  for(let i=0;i<14;i++)for(let j=0;j<4;j++){
    const u=9.23+(j+.5)*1.97,d=(i+.5)*.84;
    box(u,.01,d,1.96,.057,.83,[0xbdb7a7,0xb7b09c,0xccc6b8][(i+j)%3]);
  }
  for(const u of [.55,5,9.12]){
    box(u,.025,4.52,.07,4.57,.07,0xa46e45);
    box(u,4.59,4.52,.14,.12,.14,0xb9a57b);
  }
  // Zapustené bočné okná výstavnej siene.
  const side={...w,x:-3561,z:1300.75,ux:17.75/22.15,uz:13.25/22.15,nx:-13.25/22.15,nz:17.75/22.15};
  for(let i=0;i<8;i++){
    const [x,,z]=frontPoint(side,1.8+i*2.52,0,.07);
    G.box(x,z,1.64,2.28,.17,1.18,side.ux,side.uz,0xad8153,w.id,3,3);
    G.box(x+side.nx*.1,z+side.nz*.1,1.46,2.09,.04,1.28,side.ux,side.uz,0x283740,w.id,3,3);
    G.box(x+side.nx*.13,z+side.nz*.13,1.48,.085,.05,2.74,side.ux,side.uz,0xcb9b68,w.id,3,3);
  }
  // Zvýšená sála za šiestimi oknami a predsunutá strecha pokladne.
  box(6.7,4.79,-7.7,13.2,2.7,12.5,0xcac9c7);
  box(6.7,7.46,-7.7,13.34,.1,12.61,0x91968e);
  box(w.len/2,4.76,.04,w.len,.08,.2,0x88877b);
  box(4.85,.02,.025,9.7,.45,.12,0xb1a89b);
  for(let j=0;j<6;j++){
    const u=1.1+j*1.52;
    box(u,1.39,.03,.98,1.05,.08,frame);
    box(u,1.35,.09,1.08,.08,.21,0x898178);
  }
  box(13.18,3.62,1.54,7.94,.52,3.58,snow);
  soffit(G,w,13.18,3.62,1.54,7.94,3.58,0xb9b8ac);
  for(let j=0;j<4;j++)box(13.18,3.67+j*.13,3.34,7.96,.032,.06,0x989d9a);
  for(const u of [9.58,16.76])box(u,.025,2.94,.2,3.61,.2,red);
  box(11.46,.01,.14,2.72,.92,.4,0xb2aca6);
  for(const u of [10.19,12.73])box(u,.9,.29,.12,2.68,.095,frame);
  for(const u of [12.92,13.98,15.03,16.07])box(u,.5,.128,.09,3.07,.09,red);
  for(const y of [.5,2.92,3.52])box(14.5,y,.13,3.22,.075,.09,red);
  for(const u of [13.88,14.09,14.93,15.14])box(u,1.36,.18,.035,.45,.066,0xe5cf97);
  for(let i=0;i<4;i++){
    box(14.5,.015,.83-i*.17,3.45,.12*(i+1),1.67-.34*i,0x96948f);
    box(14.5,.12*(i+1),1.65-i*.34,3.46,.022,.035,0xe0b859);
  }
}
function teplickaVilla(G,id,h,r) {
  const first=id===CENTRE.villa50;
  const x=first?r[26]:r[0],z=first?r[27]:r[1];
  const dx=first?r[8]-x:r[2]-x,dz=first?r[9]-z:r[3]-z;
  const L=Math.hypot(dx,dz), ux=dx/L, uz=dz/L;
  const w={x,z,ux,uz,nx:-uz,nz:ux,id};
  const p=(u,y,d)=>frontPoint(w,u,y,d);
  const box=(u,y,d,a,b,c,col)=>{
    const [X,,Z]=p(u,y,d);G.box(X,Z,a,b,c,y,ux,uz,col,id,3,3);
  };
  const white=first?0xf3e3c3:0xf2eee4,roof= CENTRE.roofs[id],edge=first?0xeed4b4:0x643227;
  const gable=(mid,a,rise,d)=>{
    const left=p(mid-a,h-.1,d),right=p(mid+a,h-.1,d),peak=p(mid,h+rise,d);
    G.face([left,right,peak],[w.nx,0,w.nz],white,K_PLAIN,id);
    for(const s of [-1,1]){
      const outer=mid+s*a;
      G.face([p(outer,h-.1,d+.18),p(mid,h+rise+.12,d+.18),p(mid,h+rise+.12,-6),p(outer,h-.1,-6)],
        [0,1,0],roof,K_ROOF,id);
      G.face([p(outer,h-.1,d+.18),p(mid,h+rise+.12,d+.18),p(mid,h+rise-.09,d+.18),p(outer,h-.31,d+.18)],
        [w.nx,0,w.nz],edge,K_PLAIN,id);
    }
    const n=first?3:1;
    for(let j=0;j<n;j++){
      const u=mid+(j-(n-1)*.5)*.8;
      box(u,h+.36,d+.03,.61,1.22,.08,edge);
      box(u,h+.44,d+.08,.51,1.06,.04,0x253139);
      box(u,h+1.18,d+.11,.55,.045,.04,white);
      box(u,h+.44,d+.11,.045,1.06,.04,white);
    }
  };
  if(first) {
    gable(L*.35,3.65,4.28,.43);gable(L*.78,3.74,4.31,.43);
    box(L*.57,3.27,.68,4.15,.22,1.57,white);
    for(let i=0;i<23;i++)box(L*.57+(i-11)*.18,3.46,1.39,.035,.94,.045,0x3e3836);
    box(L*.57,4.39,1.39,4.17,.064,.08,0x342f2b);
    // Oblúkové portály s drevenou výplňou, nadsvetlíkom a kamennými pätkami.
    const porch=(u,d,r)=>{
      const face=(pts,col)=>G.face(pts,[w.nx,0,w.nz],col,K_PLAIN,id);
      const arc=(a,R,off)=>p(u+R*Math.cos(a),2.02+R*Math.sin(a),d+off);
      box(u,.08,d,r*2,1.96,.14,0x552f22);
      for(const s of [-1,1]){
        box(u+s*r*.5,.35,d+.095,r*.75,1.45,.055,0x864930);
        box(u+s*r*.5,1.35,d+.132,r*.62,.44,.03,0x26373a);
        box(u+s*.11,.96,d+.16,.052,.23,.09,0xd4a75d);
        box(u+s*(r+.12),.05,d,.24,1.98,.39,white);
        box(u+s*(r+.12),.04,d+.04,.33,.41,.42,0x998474);
        box(u+s*(r+.12),1.92,d+.05,.36,.15,.44,edge);
      }
      for(let j=0;j<20;j++){
        const a=j*Math.PI/20,b=(j+1)*Math.PI/20;
        face([p(u,2.01,d+.08),arc(a,r,.08),arc(b,r,.08)],0x382f2a);
        face([arc(a,r,.19),arc(b,r,.19),arc(b,r+.25,.19),arc(a,r+.25,.19)],j%2?edge:white);
        G.face([arc(a,r+.25,.19),arc(b,r+.25,.19),arc(b,r+.25,-.35),arc(a,r+.25,-.35)],
          [0,1,0],white,K_PLAIN,id);
      }
      box(u,2+r,d+.21,.26,.34,.18,white);
      box(u,.025,d+.18,2*r+.64,.097,.73,0x9d8b7b);
    };
    porch(L*.35,.49,.79);porch(L*.78,.53,.88);
    for(const mid of [L*.35,L*.78]){
      box(mid,h-.14,.39,7.36,.16,.34,edge);
      for(const s of [-1,1]){
        box(mid+s*3.48,.19,.31,.3,h-.25,.36,white);
        box(mid+s*3.48,.07,.35,.42,.67,.42,0xb6a695);
      }
    }
    // Nárožná vežička s ihlanovou strechou.
    const u=2.2;
    box(u,h-.05,-2.16,4.08,2.18,4.08,white);
    for(const delta of [-1,0,1]){
      box(u+delta,h+.22,-.09,.62,1.24,.14,0x673e2f);
      box(u+delta,h+.31,-.01,.5,1.05,.05,0x283438);
      box(u+delta,h+1,.03,.51,.045,.04,white);
    }
    for(let j=0;j<4;j++){
      const a=Math.PI*(.25+j*.5);
      const q=t=>p(u+3.1*Math.cos(t),h+2.05,-2.16+3.1*Math.sin(t));
      G.face([q(a),q(a+Math.PI/2),p(u,h+5.88,-2.16)],[0,1,0],roof,K_ROOF,id);
    }
    box(u,h+5.82,-2.16,.07,.63,.07,0x393631);
  } else {
    gable(L*.5,3.13,3.9,.26);
    // Zalomený arkier pri rohu domu 83 kopíruje štyri hrany pôdorysu.
    for(let i=12;i<=15;i++){
      const a=i*2,b=(a+2)%r.length,X=r[a],Z=r[a+1];
      const dx=r[b]-X,dz=r[b+1]-Z,l=Math.hypot(dx,dz);
      for(const [y,height,depth] of [[3.14,.18,.26],[h-.28,.24,.31]]){
        G.box(X+dx/2,Z+dz/2,l+.09,height,depth,y,dx/l,dz/l,edge,id,3,3);
      }
      G.face([[X,h,Z,0],[r[b],h,r[b+1],0],p(-3,h+1.93,-.9)],[0,1,0],roof,K_ROOF,id);
    }
    for(const u of [1,6.6]){
      box(u,h,-5.7,.62,5.83,.8,0x965c44);
      box(u,h+5.82,-5.7,.77,.13,.98,0x614738);
    }
  }
}
function teplickaShop(box,u,width,top,shop,entry){
  const trim=[0xd5d0be,0xb4bbb6,0xc4b591,0xd7d3c9][shop.index/4%4];
  for(const s of [-1,1]){
    box(u+s*width*.5,.1,.07,.128,top-.12,.2,trim);
    box(u+s*width*.5,.14,.12,.16,.44,.17,0x736b63);
  }
  if(!entry)return;
  const door=u-width*.5+.66;
  box(door,.09,.106,1.18,.042,.38,0x99978c);
  for(const s of [-1,1])box(door+.54*s,.12,.129,.061,2.04,.082,trim);
  box(door,2.15,.131,1.15,.058,.087,trim);
}
function displayVariant(shop){
  if(/opti[ck]|eyewear/i.test(shop.name))return 0;
  if(/sal[oó]n|barber|beauty|kader|hair/i.test(shop.name))return 1;
  if(/textil|fashion|Stylia|[oO]dev/i.test(shop.name))return 2;
  if(/banka|poisťovňa|cestov|travel/i.test(shop.name))return 3;
  if(shop.cat===5)return 4;
  return -1;
}

// Dodatočné motívy v spoločnom atlase. Priestor nad y=640 je vyhradený pre tabule.
function drawCentreDisplays(g,rect) {
  function oval(x,y,a,b,col,lw=3){
    g.beginPath();g.ellipse(x,y,a,b,0,0,Math.PI*2);g.strokeStyle=col;g.lineWidth=lw;g.stroke();
  }
  g.save();
  for(let i=0;i<5;i++){
    g.save();g.translate(i*384,640);
    const bg=g.createLinearGradient(0,0,0,192);
    bg.addColorStop(0,'#27424b');bg.addColorStop(.67,i===4?'#b4cfb9':'#968771');bg.addColorStop(1,'#25323a');
    rect(0,0,384,192,bg);
    for(let j=0;j<4;j++) {
      const x=47+96*j;
      const col=['#7b4840','#2c444d','#ae8655','#c6bdab'][j];
      rect(x-20,14,40,4,'#ffecb4');
      const light=g.createRadialGradient(x,37,2,x,55,49);
      light.addColorStop(0,'#ffe9b680');light.addColorStop(1,'#ffe9b600');
      rect(x-45,21,90,81,light);
      if(i===0){
        for(let l=0;l<4;l++){
          const y=70+l*22;
          rect(x-42,y+10,84,4,'#decdab');
          for(const d of [-22,22]){
            for(const s of [-1,1])oval(x+d+8*s,y,6,5,'#18262c',2);
            rect(x+d-2,y-2,5,2,'#262425');
          }
        }
      } else if(i===1){
        rect(x-28,46,56,86,'#614a36');rect(x-25,49,50,80,'#9bafaf');
        rect(x-33,125,66,8,'#432f23');rect(x-17,113,36,33,'#202326');
        rect(x-4,145,8,31,'#151c21');rect(x-16,172,32,5,'#222323');
      } else if(i===2){
        rect(x-48,54,96,4,'#191a1c');rect(x-1,54,2,15,'#15181d');
        g.beginPath();
        for(const [a,b] of [[-8,67],[-23,72],[-36,93],[-24,102],[-17,94],[-17,143],[17,143],[17,94],[24,102],[36,93],[23,72],[8,67],[0,76]])g.lineTo(x+a,b);
        g.fillStyle=col;g.fill();
      } else if(i===3){
        rect(x-26,65,52,74,'#e5e2cd');rect(x-23,68,46,36,col);
        for(let k=0;k<4;k++)rect(x-17,111+4*k,32,2,'#606d7a');
      } else {
        for(let k=0;k<4;k++){
          rect(x-42,80+k*22,84,4,'#ede6d5');
          for(let l=0;l<7;l++)rect(x-40+l*12,65+k*22,10,14,(l+k)%3?'#547f75':'#f3edc6');
        }
      }
    }
    rect(0,0,384,192,'#12324c36');
    g.transform(1,0,-.34,1,0,0);rect(95,0,46,192,'#d7f0ff28');rect(155,0,14,192,'#d7f0ff16');rect(320,0,43,192,'#d7f0ff1c');
    g.restore();
  }
  g.translate(0,832);
  for(let i=0;i<3;i++)oval(384,80+i*7,372-i*13,72,'#e68932',6);
  for(let i=-16;i<=16;i++){
    const y=65*Math.sqrt(1-(i/17)**2);
    g.beginPath();g.moveTo(361+i*20,87-y);g.lineTo(407+i*20,87+y);g.lineWidth=2;g.strokeStyle='#e99a46';g.stroke();
  }
  g.font='900 83px Arial';g.textAlign='center';g.textBaseline='middle';
  g.lineWidth=8;g.strokeStyle='#985223';g.strokeText('F O N T Á N A',384,87,526);
  g.fillStyle='#fffbdb';g.fillText('F O N T Á N A',384,87,526);
  const wood='#a54b30';
  rect(768,0,256,256,wood);
  for(let i=0;i<4;i++){
    const x=774+i*62;
    rect(x,4,58,82,'#d3c8ae');rect(x+2,6,54,78,['#1c4049','#64423b','#243245','#3c5a60'][i]);
    oval(x+27,37,19,19,['#90bdbf','#ffa873','#7087c3','#c1cc7d'][i],7);
    rect(x+10,68,37,3,'#f1e2c2');
    rect(x,215,56,30,'#202632');
  }
  rect(777,96,238,104,'#496061');
  for(let i=0;i<6;i++)rect(777,106+i*16,238,2,'#cecbb8');
  rect(777,132,238,29,wood);
  g.font='bold 20px Arial';g.fillStyle='#fff4dc';g.fillText('POKLADŇA',896,147);
  rect(1024,0,256,256,'#162731');
  for(let i=0;i<3;i++){
    rect(1027+i*85,4,78,42,'#66412d');rect(1031+i*85,60,69,166,i===1?'#795443':'#38505a');
    rect(1031+i*85,190,69,36,'#2c3433');rect(1037+i*85,225,59,5,'#977c62');
  }
  rect(1280,0,128,128,'#1c282e');rect(1284,6,118,116,'#30393a');rect(1284,111,118,10,'#69554b');
  g.restore();
}
