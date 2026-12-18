// Teplická a Winterova. Všetky polohy sú v pôvodných metroch hry.
// Rozlišujeme mapové body a odhadnutý vzhľad. Nevkladáme nové geodáta.
const CENTRE={
  mall:5119, cinema:4446, arcade:4587, villa50:6149, villa83:6150,
  roofs:{6149:0xad4529,6150:0xc2bbb1}
};
function centreStreet(line) {
  return line.name === 'Teplická' || line.name === 'Winterova' ||
    (['Nitrianska','Hviezdoslavova','Námestie slobody','Rázusova'].includes(line.name) &&
      line.pts[0]>=-4114 && line.pts[0]<=-3840 && line.pts[1]>=1180 && line.pts[1]<=1355);
}

// Pôdorysy majú aj dvory a zalomené krídla. Použi len vonkajšie steny,
// ktoré sú otočené k ulici a nie sú zakryté susedným domom.
function planCentre(city) {
  const fronts = new Map(), assigned = new Set(), walls = [];
  const candidates = new Set();
  for (const line of city.lines) {
    if (!centreStreet(line)) continue;
    const p = line.pts;
    for (let j = 2; j < p.length; j += 2) {
      const dx = p[j]-p[j-2], dz = p[j+1]-p[j-1];
      const n = Math.max(1,Math.ceil(Math.hypot(dx,dz)/24));
      for (let t = 0; t <= n; t++)
        city.near(p[j-2]+dx*t/n, p[j-1]+dz*t/n, 28, id => candidates.add(id));
    }
  }
  candidates.add(CENTRE.cinema);
  candidates.add(CENTRE.mall);
  for (const id of candidates) {
    // Rad predajní pri Kolonáde má v podklade triedu garáže.
    if ([3,4,5].includes(city.cls[id]) && id !== CENTRE.arcade) continue;
    const cinema=id===CENTRE.cinema, mall=id===CENTRE.mall;
    if(cinema || mall) city.doorOf.delete(id);
    const ring = city.rings(id)[0];
    if (!ring) continue;
    let area = 0;
    for (let i=0; i<ring.length; i+=2) {
      const j = (i+2)%ring.length;
      area += ring[i]*ring[j+1]-ring[i+1]*ring[j];
    }
    for (let i=0; i<ring.length; i+=2) {
      const j=(i+2)%ring.length, x=ring[i], z=ring[i+1];
      const dx=ring[j]-x, dz=ring[j+1]-z, len=Math.hypot(dx,dz);
      if (len<3.2) continue;
      const ux=dx/len, uz=dz/len, nx=uz*Math.sign(area), nz=-ux*Math.sign(area);
      const mx=x+dx/2, mz=z+dz/2;
      const rd=city.nearestRoad(mx,mz,8,1,24);
      // Čelná stena kina oproti chodníku od Winterovej cez Beethovenovu.
      if (cinema && i!==18) continue;
      if (!cinema && !mall && (!rd || !centreStreet(city.lines[rd.li]) || rd.d<2 ||
          (rd.x-mx)*nx+(rd.z-mz)*nz < rd.d*.63)) continue;
      let hidden=false;
      if(!cinema && !mall) city.near(mx,mz,rd.d, other=>{
        if (hidden || other===id || city.dist2D(other,mx,mz)>rd.d) return;
        const edge=city.rings(other)[0];
        if (!edge) return;
        for (let d=1;d<rd.d;d+=2) {
          if (city.inRing(edge, mx+(rd.x-mx)*d/rd.d,mz+(rd.z-mz)*d/rd.d)) { hidden=true; break; }
        }
      });
      if (hidden) continue;
      const line=mall ? {name:i>=48 && i<66?'Nitrianska':i>=22 && i<48?'Hviezdoslavova':'Teplická'} : cinema ? {name:"Beethovenova"} : city.lines[rd.li];
      const wall={id,k:i/2,x,z,ux,uz,nx,nz,len,street:line.name,ped:line.cls===8,shops:[]};
      if (cinema) wall.landmark='Kino Fontána';
      if (id===CENTRE.arcade && wall.k===5) wall.arcade=true;
      if (!fronts.has(id)) fronts.set(id,new Map());
      fronts.get(id).set(i/2,wall);
      walls.push(wall);
    }
  }
  // Projektuj prevádzky na najbližší vhodný úsek fasády. Vnútri pôdorysu
  // má prednosť vlastný dom. Odstup chráni obchody vo vedľajších uliciach.
  const pl=PDATA.pl;
  for (let j=0;j<pl.length;j+=4) {
    const x=pl[j]/2, z=pl[j+1]/2, cat=pl[j+2], name=PDATA.inames[pl[j+3]];
    if (!name || name==='Pešia zóna' || name==='Piešťany') continue;
    if(name==='Kino Fontána' || name==='Fontána cinema') {
      if(fronts.has(CENTRE.cinema))assigned.add(j);
      continue;
    }
    if(name==='Café Kolonáda') {
      const row=fronts.get(CENTRE.arcade)?.get(5);
      if(row){
        row.shops.push({u:(x-row.x)*row.ux+(z-row.z)*row.uz,cat,name,index:j});
        continue;
      }
    }
    // Orientačné body sú v dátach vnútri veľkého bloku alebo na nároží.
    const landmark = name==='Nemocnica Alexandra Wintera' ? [4866,2] :
      name==='Aupark' ? [5119,34] : name==='Hotel Jalta' ? [4918,0] : null;
    if (landmark) {
      const wall=fronts.get(landmark[0])?.get(landmark[1]);
      if (wall) {
        wall.landmark=name;
        if (cat!==4) { assigned.add(j); continue; }
      }
    }
    const road=city.nearestRoad(x,z,8,1,25);
    if (!road || !centreStreet(city.lines[road.li])) continue;
    let best=null, score=16;
    for (const w of walls) {
      if (w.id===CENTRE.mall || w.street!==city.lines[road.li].name) continue;
      const dx=x-w.x, dz=z-w.z;
      const u=clamp(dx*w.ux+dz*w.uz,0,w.len);
      const dist=Math.hypot(dx-u*w.ux,dz-u*w.uz);
      if (dist>score || (x-road.x)*w.nx+(z-road.z)*w.nz>.2) continue;
      const inside=city.inRing(city.rings(w.id)[0],x,z);
      const cost=dist+(inside?0:4);
      if (cost<score) { best={w,u}; score=cost; }
    }
    if (!best) continue;
    best.w.shops.push({u:best.u,cat,name,index:j});
  }
  const plaques=[];
  for (const w of walls) {
    // Nezameniť poradie obchodov na opačnej strane ulice.
    w.shops.sort((a,b)=>a.u-b.u);
    const capacity=Math.max(1,Math.floor(w.len/3));
    if (w.shops.length>capacity) w.shops.length=capacity;
    for (const s of w.shops) assigned.add(s.index);
    if (w.shops.length && w.id!==CENTRE.villa83) city.doorOf.get(w.id)?.delete(w.k);
    if (w.id!==CENTRE.mall && !w.landmark && w.len>6 && city.bh[w.id]>4.4 &&
        !plaques.some(p=>Math.hypot(p.x-w.x,p.z-w.z)<65)) {
      w.plate=true;
      plaques.push(w);
    }
  }
  const arcade=walls.find(w=>w.arcade);
  if(arcade) {
    // Rozstup stĺpov podľa šírky polí, 2,5 m voľného chodníka pod strechou.
    const n=Math.round(arcade.len/4.7);
    arcade.pillars=Array.from({length:n+1},(_,i)=>.35+(arcade.len-.7)*i/n);
  }
  const lights=[];
  for(const w of walls){
    if(w.id===CENTRE.mall){
      if([0,8,24,26,28,30,32,33,34,13].includes(w.k)){
        const n=Math.ceil(w.len/14);
        for(let i=0;i<n;i++)lights.push([...frontPoint(w,w.len*(i+.5)/n,w.k===34?3.27:4.2,2.26).slice(0,3),w.id]);
      }
    }else if(!w.ped && w.shops.length && w.len>6){
      lights.push([...frontPoint(w,w.len/2,3.05,1.2).slice(0,3),w.id]);
    }
  }
  if(arcade)for(let j=1;j<arcade.pillars.length;j+=2){
    const u=(arcade.pillars[j-1]+arcade.pillars[j])/2;
    lights.push([...frontPoint(arcade,u,2.8,1.42).slice(0,3),arcade.id]);
  }
  const cinema=fronts.get(CENTRE.cinema)?.get(9);
  if(cinema)for(const u of [2.4,8.2,14.55]){
    lights.push([...frontPoint(cinema,u,u>10?3.5:4.7,u>10?1.87:4.3).slice(0,3),cinema.id]);
  }
  // Dvojica mladých stromov po stranách vstupu podľa dennej fotografie.
  const saplings=[], racks=[];
  for(const [k,u,list] of [[33,12,saplings],[0,6,saplings],[33,8,racks],[0,9.5,racks]]){
    const w=fronts.get(CENTRE.mall)?.get(k);
    if(!w)continue;
    const [x,,z]=frontPoint(w,u,0,3.72);
    const rd=city.nearestRoad(x,z,7,1,15);
    const crossing=city.nearestRoad(x,z,12,12,3);
    if((rd && rd.d<ROAD_CLS[city.lines[rd.li].cls].w/2+1.45) || crossing)continue;
    list.push([x,z,Math.atan2(w.nx,w.nz)]);
  }
  return {fronts,assigned,walls,arcade,cinema,lights,saplings,racks};
}

// Členenie prízemia podľa šírky a poradia prevádzok, bez prekrývania tabúľ.
function centreBays(w) {
  const shops=w.shops, bays=[];
  if (!shops.length) return bays;
  let start=.18;
  for (let i=0;i<shops.length;i++) {
    const next=shops[i+1], limit=w.len-.18;
    const end=next ? clamp((shops[i].u+next.u)/2,start+2.55,limit-2.55*(shops.length-i-1)) : limit;
    const count=Math.ceil((end-start)/6.7), width=(end-start)/count;
    const door=clamp(Math.floor((shops[i].u-start)/width),0,count-1);
    for (let j=0;j<count;j++) bays.push({u:start+(j+.5)*width,width,shop:shops[i],entry:j===door});
    start=end;
  }
  return bays;
}

const CENTRE_COLOURS = {
  4446:0xf5f2e9, 6149:0xf1dfbf, 6150:0xf1eee2, 4587:0xd9d4bf, 4918:0xe6cf9c, 4874:0xf0dfbb, 4887:0xe6bf8c,
  4866:0xeee9d9, 4865:0xeee9d9, 4811:0xd5cfbc, 5119:0xe1dfd7
};
function centreColour(id,fronts,base) {
  if (CENTRE_COLOURS[id]) return CENTRE_COLOURS[id];
  if (!fronts) return base;
  const colours=fronts.values().next().value.ped ?
    [0xedd4a3,0xf1dfbf,0xecc4b1,0xc7d6c6,0xf0e9ce,0xe6cea9] :
    [0xe3dbc6,0xc0caca,0xe6c1a8,0xe9dda8,0xf5ebd6,0xb8c3b9];
  return colours[id%colours.length];
}

// Rímsy, lizény, sokle a rámy sú v sieti domu, takže padajú spolu s ním.
function centreDetail(G,w,h) {
  const {x,z,ux,uz,nx,nz,id,len:L,ped}=w;
  const box=(u,y,off,width,height,depth,col)=>
    G.box(x+ux*u+nx*off,z+uz*u+nz*off,width,height,depth,y,ux,uz,col,id,3,3);
  const stone=ped?0xf9eed6:0xe3e1d7, metal=ped?0x383c37:0x485058;
  if(id===CENTRE.mall) return auparkFacade(w,box,G);
  if(id===CENTRE.cinema) return fontanaDetail(G,w,box);
  if(!ped && id!==CENTRE.villa50 && id!==CENTRE.villa83) streetTrim(G,w,h,box);
  if(w.arcade) winterovaArcade(G,w,box);
  const hotel=id===4918 || id===4874;
  if (h>4) {
    box(L/2,h-.31,.06,L,.22,.21,stone);
    box(L/2,h-.1,.1,L+.12,.11,.34,stone);
    if (ped || hotel) {
      for (const u of [.22,L-.22]) {
        box(u,.12,.045,.36,h-.4,.13,stone);
        box(u,h-.54,.08,.51,.21,.23,stone);
        for(let y=.4;y<Math.min(h-1,3.2);y+=.41) box(u,y,.1,.4,.36,.07,stone);
      }
    }
    if (hotel || id===4866 || id===4811 || id===6551)
      for (let y=6;y<h-.5;y+=3) box(L/2,y-.18,.065,L,.17,.22,stone);
  }
  if (w.landmark) {
    // Atika a predsadený vstup hotela, nemocnice a obchodného centra.
    box(L/2,h-.16,.12,L,.38,.48,stone);
    box(L/2,h+.21,.13,L,.07,.53,metal);
    const width=Math.min(7,L-.5);
    box(L/2,3.18,.88,width,.14,1.96,metal);
    for(let i=0;i<5;i++) box(L/2+width*(i-2)/5,3.32,.89,.055,.05,1.92,0x98a0a4);
  }
  if (!w.shops.length || w.id===CENTRE.villa83) return;
  const top=Math.min(h-.03,3.24);
  box(L/2,top-.08,.09,L,.08,.3,metal);

  for (const {u,width,shop,entry} of centreBays(w)) {
    const span=width-.12;
    const trim=w.arcade?0x346763:shop.cat===5?0x155644:
      ped?0x574235:[0x344652,0x64504a,0x395b5e,0x45423e,0x694848][shop.index/4%5];
    box(u,.04,.05,span,.17,.19,trim);
    box(u,2.38,.05,span,top-2.4,.18,trim);
    for (const a of [-1,1]) box(u+a*(span/2-.04),.12,.08,.09,2.33,.16,trim);
    const panes=Math.max(2,Math.round(span/1.26));
    for (let j=1;j<panes;j++)
      box(u+span*(j/panes-.5),.18,.076,.055,2.23,.08,trim);
    box(u,2.08,.08,span,.055,.09,trim);
    if (entry) {
      const side=nz*ux-nx*uz;
      box(u+side*(span/2-.17),.84,.16,.03,.54,.07,0xba9a66);
      box(u,top-.08,.13,span,.055,.36,stone);
    }
    if(!ped) teplickaShop(box,u,span,top,shop,entry);
    if ((shop.cat===1 || shop.cat===3) && !w.arcade) {
      // Sklopená textilná markíza s očalúneným čelom.
      const cloth=ped?0xc6b49b:shop.cat===1?0x853330:0x275048;
      const p=(s,d,y)=>[x+ux*(u+s)+nx*d,y,z+uz*(u+s)+nz*d,0];
      const a=span*.49;
      G.face([p(-a,.14,2.44),p(a,.14,2.44),p(a,1.26,2.19),p(-a,1.26,2.19)],[0,1,0],cloth,3,id);
      box(u,2.06,1.25,2*a,.15,.035,cloth);
      box(u,2.07,1.27,2*a,.019,.018,stone);
    }
  }
}

// Vlastná grafika výkladov. Jeden atlas pre obe ulice, bez externých obrázkov.
function centreWindows(infra) {
  const city=infra.city, canvas=document.createElement('canvas');
  canvas.width=canvas.height=2048;
  const g=canvas.getContext('2d'), tiles=new Map();
  const palette=['#394454','#723a2f','#423939','#264945','#173449','#17603f',
                 '#445939','#303135','#234d72','#904033','#633d52'];
  const rect=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h);};
  function glazing(cat,variant) {
    const rand=mulberry32(180*cat+variant+15);
    const cafe=cat===1 || cat===3;
    const gradient=g.createLinearGradient(0,0,0,192);
    gradient.addColorStop(0,'#2d3237');gradient.addColorStop(.44,cafe?'#966341':'#66665a');
    gradient.addColorStop(1,'#191e21');
    rect(0,0,384,192,gradient);
    for(let i=0;i<5;i++){
      const x=28+68*i+rand()*15;
      rect(x,0,2,43,'#302b26');
      rect(x-8,43,18,4,'#ffe5bc');
      const light=g.createRadialGradient(x,48,1,x,48,32);
      light.addColorStop(0,'#ffe5adbc');light.addColorStop(1,'#fff5cd00');
      rect(x-32,16,64,64,light);
    }
    for (let i=0;i<4;i++) {
      const x=i*86+13;
      if (cafe) {
        rect(x+18,125,5,50,'#181917');rect(x+4,123,62,6,'#392925');
        rect(x+40,103,30,44,'#241f1d');rect(x+42,145,4,36,'#181917');
        rect(x+52,145,4,36,'#181917');
      } else if (cat===4 || cat===8 || cat===0) {
        rect(x+8,78,59,101,'#182d32');
        for (let j=0;j<10;j++)rect(x+9,80+j*8,57,4,variant?'#878171':'#98999b');
        rect(x+3,152,77,31,'#4e433d');
      } else if (cat===7 || cat===10) {
        rect(x+9,70,62,107,'#332b2a');
        rect(x+14,76,51,86,variant?'#bc9f85':'#b0b8b7');
        rect(x+19,99,41,3,'#554337');
        for(let k=0;k<6;k++)rect(x+22,108+k*6,rand()*17+14,2,'#48382e');
        rect(x+5,147,72,34,'#1c1b19');
      } else {
        for(let y=87;y<158;y+=24) {
          rect(x,y,72,5,'#332d28');
          for(let j=0;j<7;j++){
            const h=7+rand()*12;
            rect(x+j*10,y-h,5+rand()*4,h,['#cbb799','#805b49','#657472','#d1d0bb'][Math.floor(rand()*4)]);
          }
        }
      }
    }
    // Sekundárne odlesky skla a silueta náprotivnej zástavby.
    rect(0,0,384,192,'#10263466');
    for(let x=0;x<384;x+=64){
      const y=rand()*65+26;
      rect(x,y,64,192-y,'#8ba3b529');
      for (let i=0;i<3;i++)rect(x+6+19*i,y+14,11,26,'#1c344629');
    }
    g.transform(1,0,-.45,1,0,0);
    rect(65,0,81,192,'#bde3ed14');rect(155,0,17,192,'#bde3ed10');
    rect(256,0,63,192,'#bde3ed0e');
  }
  function label(name,cat,street) {
    const fg=street?'#fcfcf7':cat===4?'#ffe6a4':'#fff4df';
    rect(0,0,256,64,street?'#8b2f26':palette[cat]||palette[0]);
    g.strokeStyle=fg;g.lineWidth=1.5;g.strokeRect(4,4,248,56);
    if (cat===5) { rect(16,28,25,8,fg); rect(24,20,8,25,fg); }
    g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
    g.font=street?'bold 36px Arial':cat===3?'italic bold 34px Georgia':cat===4?'bold 31px Georgia':'bold 29px Arial';
    g.fillText(street||cat===4?name.toUpperCase():name,cat===5?143:128,34,cat===5?184:228);
  }
  // Rozdelenie po 200 m, dohľad rovnaký ako pri ostatnom mobiliári.
  const quad=(w,u,y,d,width,height,col,row,W,H)=>{
    const x=w.x+w.ux*u+w.nx*d,z=w.z+w.uz*u+w.nz*d;
    const key=city.key(x,z,200);
    if(!tiles.has(key))tiles.set(key,{pos:[],uv:[],id:[]});
    const {pos,uv,id}=tiles.get(key);
    for(const i of [0,1,2,0,2,3]){
      const a=i===1||i===2?1:0,b=i>=2?1:0;
      pos.push(x+w.nz*(a-.5)*width,y+b*height,z-w.nx*(a-.5)*width);
      uv.push((col+2+a*(W-4))/2048,1-(row+2+(1-b)*(H-4))/2048);
      id.push(w.id);
    }
  };
  const labels=new Map();
  function plate(w,u,y,d,width,height,name,cat,street=false) {
    if (!labels.has(name)) {
      // Najviac 112 tabúľ v 14 riadkoch. Pod y=640 začínajú výklady.
      const i=labels.size, x=i%8*256, y=Math.floor(i/8)*45;
      if(y+45>640) return;
      labels.set(name,[x,y]);
      g.save();g.translate(x,y);g.scale(1,45/64);label(name,cat,street);g.restore();
    }
    quad(w,u,y,d,width,height,...labels.get(name),256,45);
  }
  // Spodných päť riadkov je vyhradených pre sklá.
  for(let i=0;i<22;i++){
    g.save();g.translate(i%5*384,1088+Math.floor(i/5)*192);
    g.beginPath();g.rect(0,0,384,192);g.clip();
    glazing(Math.floor(i/2),i%2);g.restore();
  }
  drawCentreDisplays(g,rect);
  auparkAtlas(g,rect);
  for(const w of city.centre.walls) {
    if(w.id===CENTRE.mall){auparkFacade(w,null,null,quad);continue;}
    if(w.id===CENTRE.cinema){
      // Priehľadný ovál, sklenená pokladňa a presklené dvere.
      quad(w,13.18,4.14,3.33,7.36,1.68,0,832,768,176);
      quad(w,11.46,.92,.3,2.52,2.63,768,832,256,256);
      quad(w,14.46,.50,.1,3.12,3.05,1024,832,256,256);
      for(let j=0;j<6;j++)quad(w,1.1+j*1.52,1.45,.07,.87,.91,1280,832,128,128);
      continue;
    }
    const top=Math.min(city.bh[w.id]-.03,3.24);
    if (w.landmark) plate(w,w.len/2,city.bh[w.id]-.94,.4,Math.min(w.len-.8,w.landmark.length*.43),.91,w.landmark,w.id===4866?8:4);
    if (w.plate) plate(w,1.58,3.42,.19,1.66,.40,w.street,0,true);
    for (const {u,width,shop,entry} of centreBays(w)) {
      if(w.id===CENTRE.villa83){
        if(entry)plate(w,u,2.38,.22,Math.min(width-.25,1.52),.31,shop.name,shop.cat);
        continue;
      }
      // Tam, kde chýba názov, nedávaj jednej prevádzke celý zvyšok kolonády.
      const anonymous=w.arcade && !entry && Math.abs(shop.u-u)>7;
      const variant=anonymous?-1:displayVariant(shop);
      const i=(anonymous?[7,6,0,10,3][Math.floor(u/9)%5]:shop.cat)*2+((w.id+Math.floor(u/5))%2);
      if(variant>=0) quad(w,u,.16,.054,width-.13,2.24,variant*384,640,384,192);
      else quad(w,u,.16,.054,width-.13,2.24,i%5*384,1088+Math.floor(i/5)*192,384,192);
      if (entry) {
        const name=shop.name;
        const signWidth=Math.min(width-.32,Math.max(2.1,name.length*.29));
        if(w.arcade)plate(w,u,2.35,.19,signWidth,.47,name,shop.cat);
        else plate(w,u,2.46,.17,signWidth,top-2.55,name,shop.cat);
      }
    }
  }
  infra.centreLabels=labels.size;
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
  const mat=new THREE.MeshStandardMaterial({map:tex,alphaTest:.32,emissiveMap:tex,emissive:0xffffff,
    roughness:.25,metalness:.1,envMap:cityReflection(),envMapIntensity:.35});
  mat.onBeforeCompile=sh=>{
    const {uState,uStateH,uBaseT}=city.buildUni;
    Object.assign(sh.uniforms,{uState,uStateH,uBaseT});
    sh.vertexShader='attribute float bid; uniform sampler2D uState,uBaseT; uniform float uStateH;\n'+
      sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vec2 stUV=(vec2(mod(bid,256.),floor(bid/256.))+.5)/vec2(256.,uStateH);
        vec4 state=texture2D(uState,stUV);
        transformed.y=position.y*state.r+texture2D(uBaseT,stUV).r-step(.99,state.b)*20.;`);
  };
  infra.centreMat=mat;
  for (const {pos,uv,id} of tiles.values()) {
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setAttribute('bid',new THREE.Float32BufferAttribute(id,1));
    geo.computeVertexNormals();geo.computeBoundingSphere();
    const mesh=new THREE.Mesh(freeAfterUpload(geo),mat);
    mesh.userData.noDrape=true;mesh.userData.far=240;mesh.layers.enable(28);
    infra.group.add(mesh);infra.tiles.push(mesh);
  }
}

// Rozšírená dlažba pod existujúcimi cestami a chodníkmi. Okolie fontán
// tvorí sieť užších chodníkov, na parkovej strane ostáva zeleň.
function centreApron(L) {
  const [x,z]=L.pts;
  if (L.name==='Nitrianska') return 6.15;
  if (L.name==='Hviezdoslavova' || L.name==='Rázusova') return 6.8;
  if (L.name==='Námestie slobody') return 6;
  if (L.cls===8) return z>1468 && x>-3840 ? 3.35 : 10.1;
  if (L.name==='Winterova') return z>1570 ? 6.7 : 6.15;
  return z<600 ? 6.2 : z<945 ? 7.3 : 8.2;
}

// Dlažba vo svetových súradniciach: rovnaká väzba aj na styku viacerých úsekov.
const centrePaving = `
  bool winter = hw < 20.;
  vec2 rel = p - vec2(-3818.,1430.);
  vec2 st = winter ? vec2(dot(rel,vec2(-.755,.656)),dot(rel,vec2(.656,.755))) :
                     vec2(dot(rel,vec2(-.38,.925)),dot(rel,vec2(.925,.38)));
  vec2 dim = winter ? vec2(.48,.32) : vec2(.30,.15);
  vec2 cell = st/dim;
  cell.x += .5*mod(floor(cell.y),2.);
  vec2 joint = abs(fract(cell+.5)-.5)*dim;
  float tint = stHash(dot(floor(cell),vec2(2.6,101.)));
  float seam = min(joint.x,joint.y)+chip*.13;
  float gap = (1.-smoothstep(.001,.009+aa*.35,seam))*(1.-smoothstep(.015,.076,aa));
  float bevel = 1.-smoothstep(.005,.022+aa,seam);
  vec3 slab = winter ? vec3(.51,.443,.348) : vec3(.345,.339,.316);
  if(winter) {
    vec2 grid=abs(mod(st+vec2(2.4,2.4),vec2(4.8))-2.4);
    float band=1.-smoothstep(.115-aa,.115+aa,min(grid.x,grid.y));
    float inner=1.-smoothstep(.035-aa,.035+aa,abs(mod(st.x+.6,1.2)-.6));
    slab=mix(vec3(.44,.422,.383),vec3(.132,.137,.144),max(band,inner*.64));
  } else {
    slab*=1.-.39*(1.-smoothstep(.14-aa,.14+aa,abs(mod(st.y,3.6)-.3)));
  }
  diffuseColor.rgb=slab*(.83+tint*.29)*(.84+.24*grit.r)*(1.+bevel*.14-gap*.81);
  basin+=gap*.075-.07;
  polish+=.07;
`;

// Smer priechodu v mape môže končiť uprostred cesty. Hľadaj voľný okraj
// na tej istej strane, bez presunu samotnej zebry alebo zmeny jej smeru.
function centreSign(city,x,z,ux,uz) {
  const rd=city.nearestRoad(x,z,7,1,10);
  if (!rd || !centreStreet(city.lines[rd.li])) return [x,z];
  for (let d=0;d<=6;d+=.25) {
    const X=x+d*ux, Z=z+d*uz;
    const edge=city.nearestRoad(X,Z,7,1,10);
    if ((!edge || edge.d>ROAD_CLS[city.lines[edge.li].cls].w/2+.5) && !city.occupied(X,Z,.38))
      return [X,Z];
  }
  return null;
}

// Detailné varianty existujúceho mobiliára, rozmery z COLL_SHAPES.
// Lokálny predok automatu je +z, otvorená strana zastávky je -z.
function centreFurniture({B,Y,C,M},base) {
  const iron=0x303b40, rim=0x9ca8a7, wood=0x9d6943, cream=0xe6ddc6;
  const seat=[], kiosk=[], stop=[], fountain=[], water=[], patio=[];
  // Menšia kamenná fontána pred kinom na mieste výtvarného diela z mapy.
  const bowl=[
    Y(1.63,1.72,.14,0,.01,0,0x897d67,12),Y(1.54,1.41,.4,0,.15,0,0xb7a381,12),
    Y(1.62,1.57,.087,0,.54,0,0xd4c19e,12),Y(1.47,1.47,.026,0,.63,0,0x779699,36),
    Y(.27,.46,.88,0,.65,0,0x968366,12),Y(.79,.24,.31,0,1.52,0,0xd5c4a4,24),
    Y(.79,.81,.08,0,1.83,0,0xb39c77,24),Y(.14,.24,.93,0,1.88,0,0x736344,12),
    C(new THREE.SphereGeometry(.18,12,8).translate(0,2.83,0),0xa48d6d)
  ];
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    bowl.push(Y(.09,.12,.43,1.47*Math.cos(a),.16,1.47*Math.sin(a),0x897659));
  }
  for(const s of [-1,1]) {
    seat.push(B(.075,.52,.45,.72*s,.26,0,iron),B(.06,.45,.052,.72*s,.68,.2,iron),
      B(.062,.04,.48,.72*s,.7,0,iron),B(.05,.26,.05,.72*s,.59,-.18,iron));
    stop.push(B(.045,2.32,.05,s*.57,1.24,.79,iron),
      B(.035,.05,1.42,s*1.65,1.12,.1,iron));
  }
  for(let i=0;i<5;i++){
    seat.push(B(1.81,.045,.077,0,.49,.087*(i-2),wood));
    if(i<4)seat.push(B(1.81,.074,.04,0,.6+i*.087,.171,wood));
  }
  stop.push(base.shelter,B(3.55,.14,1.73,0,2.51,.1,0x325b6a),
    B(3.49,.044,.035,0,2.51,-.77,cream),B(.7,.96,.04,1.08,1.55,.74,iron),
    B(.63,.89,.02,1.08,1.55,.709,cream),B(.63,.12,.02,1.08,1.92,.69,0x2d5895));
  for(let i=0;i<10;i++)stop.push(B(.47,.012,.02,1.08,1.8-i*.063,.69,iron));
  kiosk.push(B(.89,1.81,.74,0,1.02,0,0x59322e),B(.83,.19,.68,0,.15,0,iron),
    B(.82,1.71,.045,0,1.012,.388,iron),B(.56,1.06,.02,-.08,1.22,.415,0x172731),
    B(.12,.17,.041,.3,1.48,.415,0x83aebc),B(.12,.03,.052,.3,1.15,.415,rim),
    B(.51,.19,.025,-.08,.41,.42,0x141519),B(.52,.031,.044,-.08,.303,.43,rim));
  for(const s of [-1,1]) {
    kiosk.push(B(.018,1.38,.63,.45*s,1.15,0,iron),
      B(.018,.73,.52,.463*s,1.36,0,0x365966),
      B(.018,.13,.52,.463*s,1.73,0,cream));
    for(let i=0;i<8;i++)kiosk.push(B(.016,.017,.49,.463*s,.55+i*.04,0,rim));
  }
  for(let i=0;i<5;i++) {
    kiosk.push(B(.57,.03,.04,-.08,.72+i*.2,.427,rim));
    for(let j=0;j<6;j++)kiosk.push(B(.067,.126,.024,-.3+.088*j,.81+i*.2,.425,
      [0x9cae6a,0xddb06a,0x4c8799,0xc35334][(j+3*i)%4]));
  }
  fountain.push(Y(.74,.83,.49,0,0,0,0xaba69a,24),
    Y(.42,.73,.96,0,.41,0,cream,24),Y(1.16,.38,.28,0,1.36,0,cream,36),
    Y(.23,.32,.38,0,1.58,0,0x52726a,16));
  {
    const r=1.08,h=1.65;
    fountain.push(C(new THREE.TorusGeometry(r,.108,8,56).rotateX(Math.PI/2).translate(0,h,0),cream),
      C(new THREE.CylinderGeometry(r,r,.24,56,1,true).translate(0,h-.12,0),0xb6b0a2));
    water.push(Y(r-.06,r-.06,.04,0,h-.081,0,0x7bc2ce,48));
  }
  // Oblúky prúdov od stredu k hladine.
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6, pts=[];
    for(let j=0;j<=8;j++){
      const t=j/8,r=.22+t*2.15;
      pts.push(new THREE.Vector3(Math.cos(a)*r,1.88+1.57*t-3.12*t*t,Math.sin(a)*r));
    }
    water.push(C(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),10,.019,4,false),0xb2e9fe));
  }
  // Dvojmiestne stolíky na pešej zóne, podľa polohy kaviarní v dátach.
  patio.push(Y(.37,.37,.045,0,.76,0,cream,16),Y(.044,.075,.74,0,.04,0,iron),
    Y(.19,.28,.05,0,.035,0,iron),Y(.055,.042,.125,0,.8,0,0x955139),
    C(new THREE.IcosahedronGeometry(.098,1).translate(0,.955,0),0x466029));
  for(const s of [-1,1]){
    for (const d of [-.16,.16]) {
      patio.push(B(.038,.84,.038,s*.86,.46,d,iron),B(.037,.46,.037,s*.5,.27,d,iron));
    }
    for(let i=0;i<4;i++)patio.push(B(.083,.042,.39,s*(.53+i*.093),.48,0,wood));
    for(let i=0;i<3;i++)patio.push(B(.038,.065,.37,s*.86,.708+i*.075,0,wood));
  }
  return {cinemaBowl:M(bowl),citySeat:M(seat),cityStop:M(stop),cityKiosk:M(kiosk),cityPool:M(fountain),
    citySpray:M(water),patio:M(patio),drinking:M([Y(.135,.16,.96,0,.025,0,0x536e65,12),
      Y(.27,.12,.12,0,.95,0,rim,16),Y(.08,.1,.18,0,1,.16,iron,8)])};
}

function centreTerraces(city,items,push) {
  for(const w of city.centre.walls) {
    if (!w.ped) continue;
    for (const {shop,u,width,entry} of centreBays(w)) {
      if (entry || (shop.cat!==1 && shop.cat!==3)) continue;
      const x=w.x+w.ux*u+w.nx*1.76, z=w.z+w.uz*u+w.nz*1.76;
      const rd=city.nearestRoad(x,z,8,1,16);
      if (!rd || city.lines[rd.li].cls!==8 || !city.lines[rd.li].apron ||
          rd.d<3.6 || rd.d>city.lines[rd.li].apron-.65 || width<3) continue;
      let free=true;
      for (const a of Object.values(items)) {
        for(let i=0;i<a.length;i+=4) if(Math.hypot(a[i]-x,a[i+1]-z)<2.25)free=false;
      }
      for(const s of [-1,0,1])if(city.occupied(x+s*w.ux,z+s*w.uz,.48))free=false;
      if(free)push('patio',x,z,Math.atan2(w.nx,w.nz));
    }
  }
}

// Obrysy nádrží odčítame z vrstvy vody. Obvod tvorí ten istý rad
// segmentov pre kamenné bloky, krycie dosky aj kolízie.
function centrePools(city,group) {
  const edges=[], basins=new Set(), sources=new Set(), ip=PDATA.ip;
  for(let i=0;i<ip.length;i+=4) {
    if(ip[i]!==INF.FOUNTAIN)continue;
    const x=ip[i+1]/2,z=ip[i+2]/2,rd=city.nearestRoad(x,z,8,8,13);
    if(!rd || city.lines[rd.li].name!=='Winterova')continue;
    const pool=PDATA.water.find(([r])=>city.inRing(r,x,z));
    if(!pool)continue;
    sources.add(i);
    if(basins.has(pool))continue;
    basins.add(pool);
    const r=pool[0];
    for(let k=0;k<r.length;k+=2) {
      const j=(k+2)%r.length, dx=r[j]-r[k], dz=r[j+1]-r[k+1];
      const length=Math.hypot(dx,dz);
      if(length<.1)continue;
      edges.push({x:r[k]+dx/2,z:r[k+1]+dz/2,a:-Math.atan2(dz,dx),length});
    }
  }
  if(edges.length) {
    const kit=squareKit(group,[city.mats.veg]);
    for(const {x,z,a,length} of edges) {
      kit.B(x,.173,z,length+.18,.345,.24,0x897f72,0,0,a);
      const n=Math.ceil(length/1.25);
      for(let j=0;j<n;j++){
        const d=length*((j+.5)/n-.5);
        kit.B(x+Math.cos(a)*d,.384,z-Math.sin(a)*d,
          length/n-.012,.085,.36,j%3?0xe0d4bc:0xd9cdb6,0,0,a);
      }
    }
    const root=kit.finish();
    for(const mesh of root.children){
      mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();
      mesh.userData.rk='mid';mesh.userData.noDrape=true;
      city.roadTiles.push(mesh);
    }
  }
  return {edges,basins,sources};
}
