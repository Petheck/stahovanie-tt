// Aupark, pôdorys 5119. Čísla hrán sú indexy vrcholov vonkajšieho prstenca.
// Spoločný rozpis pre nepriehľadnú geometriu mesta a presklenia v atlase.
// Referenčné fotografie NEPI Rockcastle 0, 2 a Commons (odkazy v README).
function auparkFacade(w,box,G,quad){
  const {len:L,k}=w, mid=L/2;
  const entry=k===34 || k===28, corner=k===32 || k===33;
  const retail=entry || corner || [0,8,24,26,30].includes(k);
  const zinc=0x485059, silver=0xadb5bc, ivory=0xe6e5df;
  const skin=entry?0x464e57:corner?0xc8bcac:0xd9dadd;
  const depth=entry ? .11 : corner ? .39 : .24;
  if(box){
    box(mid,.06,.02,L,.42,.13,zinc);
    box(mid,10.58,.04,L+.03,.14,.24,zinc);
    box(mid,3.38,depth/2,L,1.22,depth,skin);
    box(mid,4.59,depth/2,L,.045,depth+.025,zinc);
    box(mid,8.15,depth/2,L,2.4,depth,skin);
    if(!retail && L>10){
      // Servisný obvod, tmavý sokel a žalúzie technických priestorov.
      box(mid,.45,.04,L,2.92,.1,0x93999a);
      const n=Math.floor(L/12);
      for(let j=0;j<n;j++){
        const u=(j+.5)*L/n;
        box(u,.52,.11,3.28,2.85,.1,zinc);
        for(let i=0;i<10;i++)box(u,.62+i*.26,.18,3.15,.095,.07,0x727d80);
      }
    }
    G.fine=true;
    const cols=Math.ceil(L/2.1);
    for(let j=1;j<cols;j++){
      const u=j*L/cols;
      box(u,8.15,depth,.022,2.4,.02,0x78797a);
      box(u,3.39,depth,.018,1.2,.02,0x898887);
    }
    box(mid,9.42,depth,L,.022,.021,0x797e80);
    G.fine=false;
  }
  if(!retail)return;
  if(box && (k===34 || k===0 || k===33))auparkPaving(G,w);
  // Vitríny na prízemí, pásové okná poschodia a stĺpiky s krycími lištami.
  function ribbon(start,end,y,h,off,upper){
    const count=Math.max(1,Math.round((end-start)/3.45)), step=(end-start)/count;
    for(let j=0;j<count;j++){
      const u=start+(j+.5)*step;
      if(quad){
        if(upper)quad(w,u,y,off,step+.003,h,1408+((j+k)%3===0?320:0),928,320,160);
        else {
          const motif=[2,1,3,2,0,4][(k+j)%6];
          quad(w,u,y,off,step+.003,h,motif*384,640,384,192);
        }
      }else{
        box(u,y,off+.02,.057,h,.08,zinc);
        box(u-step/2+.055,y,off+.053,.11,h,.12,upper?zinc:silver);
        if(!upper && j%2===0)box(u-step/2+.13,.02,off+.09,.26,3.36,.22,ivory);
      }
    }
    if(box){
      box(end-.055,y,off+.045,.11,h,.14,zinc);
      box((start+end)/2,y+h-.035,off+.032,end-start,.07,.09,zinc);
      box((start+end)/2,y,off+.04,end-start,.085,.12,zinc);
    }
  }
  ribbon(.06,L-.06,.12,3.25,.12,false);
  const a=corner?(k===32?L-9:0):.08, b=corner?(k===33?7.4:L):L-.08;
  ribbon(a,b,4.64,3.51,depth-.04,true);
  if(box){
    for(const [lo,hi] of [[0,a],[b,L]])if(hi-lo>.2){
      box((lo+hi)/2,4.63,depth/2,hi-lo,3.53,depth,skin);
      const n=Math.round((hi-lo)/2);
      for(let j=1;j<n;j++)box(lo+(hi-lo)*j/n,4.63,depth,.022,3.53,.022,0x888684);
    }
    if(!corner && !entry){
      for(let i=0;i<4;i++)box(.36+i*.86,4.4,depth+.05,.42,6.1-i*.5,.2,i%2?zinc:silver);
    }
  }
  if(entry){
    const W=Math.min(7.5,L-.4);
    if(box){
      // Zavesený prístrešok s priznanými nosníkmi, nadsvetlíkom a dvojicou dverí.
      box(mid,3.48,1.37,W,.08,2.78,0x96aeb3);
      soffit(G,w,mid,3.48,1.37,W,2.78,0xa1b7bb);
      for(let i=-3;i<=3;i++){
        const u=mid+i*(W-.12)/6;
        box(u,3.36,1.4,.095,.16,2.86,silver);
        if(i%2!==0){
          const p=(s,d,y)=>frontPoint(w,u+s,y,d);
          for(const s of [-.025,.025])G.face([p(s,0,5.25),p(s,2.53,3.5),p(s,2.53,3.55),p(s,0,5.3)],
            [w.ux*s,0,w.uz*s],silver,K_PLAIN,w.id);
        }
      }
      for(const d of [1.32,2.73])box(mid,3.41,d,W,.13,.09,zinc);
      box(mid,.02,.28,5.98,3.32,.19,zinc);
      for(let i=-2;i<=2;i++)box(mid+i*1.35,.04,.48,.094,2.8,.15,silver);
      box(mid,2.69,.49,5.6,.12,.17,silver);
      box(mid,.035,.61,6.1,.07,1.24,0x747f85);
    }else{
      for(const s of [-1,1])quad(w,mid+s*1.35,.09,.41,2.69,2.61,768,1904,256,144);
      quad(w,mid,8.51,.27,5.3,1.65,1408,832,320,96);
    }
  }
  if(quad && corner){
    if(k===32)quad(w,L-4.1,8.43,.48,5.8,1.8,1728,832,320,96);
    const brands=k===32?[0,1,2]:[3,4,5];
    for(let j=0;j<3;j++){
      const u=k===32?L-3.1-j*5.36:2.6+j*5;
      quad(w,u,3.55,.45,4.38,.88,768+brands[j]*192,1856,192,48);
    }
  }
}

// Voľné obdĺžniky v existujúcom 2048² atlase. Nočná a denná intenzita
// sa riadia spolu s ostatnými výkladmi, bez nových materiálov či sietí.
function auparkAtlas(g,rect){
  g.save();
  // Presklený automatický vstup s priehľadom na osvetlenú pasáž.
  const inside=g.createLinearGradient(0,1904,0,2048);
  ['#503b34','#ffefc9','#ad8458','#68463b','#f4e3b6'].forEach((c,j)=>inside.addColorStop(j/4,c));
  rect(768,1904,256,144,inside);
  for(let j=0;j<9;j++){
    const x=772+j*29;
    rect(x,1912,21,4,'#fffada');
    rect(x,1941,15,51,j%2?'#615342':'#886c52');
    rect(x,1952,15,26,j%2?'#dcbe88':'#c6a567');
  }
  rect(768,1904,256,144,'#21404d66');
  rect(768,1978,256,7,'#eee4c5');
  for(const x of [768,892,1016])rect(x,1904,8,144,'#373d40');
  g.textAlign='center';g.textBaseline='middle';
  for(let i=0;i<2;i++){
    const x=1408+320*i;
    g.font='bold 86px Arial';g.fillStyle=i?'#ff365a':'#fff7dd';
    g.shadowColor=g.fillStyle;g.shadowBlur=6;
    g.fillText('aupark',x+160,873,286);
    g.shadowBlur=0;
    const glass=g.createLinearGradient(x,928,x+62,1088);
    ['#152734',i?'#eeddbf':'#64929e',i?'#b58c6e':'#254553','#172934'].forEach((c,j)=>glass.addColorStop(j/3,c));
    rect(x,928,320,160,glass);
    for(let j=0;j<8;j++){
      rect(x+j*40,934,39,4,'#fff6d8');
      rect(x+j*40,948,1,104,'#263941');
      if(i){
        rect(x+10+j*39,972+j%3*12,18,63,['#a64746','#385462','#dbad70'][j%3]);
        rect(x+9+j*39,1044,21,5,'#fff4cf');
      }
    }
    g.fillStyle='#ceeaff35';g.beginPath();g.moveTo(x+65,928);g.lineTo(x+125,928);
    g.lineTo(x+212,1088);g.lineTo(x+152,1088);g.fill();
    rect(x,1057,320,5,'#253541');
  }
  ['Gabor','BILLA','MANGO','TALLY WEiJL','Deichmann','CCC'].forEach((name,i)=>{
    const x=768+192*i;
    rect(x,1856,192,48,i===1?'#a50f1e':i===5?'#b93632':'#efe2c5');
    g.font=i===0?'bold 38px Georgia':'bold 34px Arial';
    g.fillStyle=i===1?'#ffe25a':i===5?'#fff':i===3?'#a52042':'#231f21';
    g.fillText(name,x+96,1882,176);
  });
  g.restore();
}

// Zachovaj okná a balkóny pôvodného generátora. Drobné detaily len v blízkom LOD.
function streetTrim(G,w,h,box){
  const {id,len:L,shops}=w;
  if(L<4.2 || h<3.3)return;
  G.fine=true;
  const stone=[0xdac6a9,0xf4ebda,0xcac6b9,0xe6dac4][id%4];
  const tin=[0x495157,0x72594c,0x787a76][id%3];
  const retail=shops.length>0;
  if(retail){
    if(h>4.1){
      box(L/2,3.29,.125,L,.14,.33,stone);
      box(L/2,3.43,.14,L,.046,.39,tin);
    }
    for(const {u,width,entry,shop} of centreBays(w)){
      if(!entry)continue;
      const door=u-(width-.12)*.5+.66;
      box(door+.38,.87,.23,.034,.57,.07,0xc6a46a);
      box(door-.38,.34,.19,.075,1.56,.075,tin);
      if(shop.cat===5){
        box(u,2.92,.61,.11,.73,.27,0x289559);
        box(u,3.15,.61,.11,.27,.73,0x289559);
        box(u,3.25,.21,.08,.08,.45,tin);
      }
    }
  }else{
    for(const u of [.22,L-.22]){
      box(u,.1,.036,.34,h-.38,.13,stone);
      box(u,.06,.07,.42,.62,.18,0x877b70);
      if(h>5.6){
        box(u,h-.7,.095,.45,.2,.24,stone);
        box(u,h-.5,.11,.53,.075,.29,stone);
      }
    }
  }
  if(L>7){
    const u=id%2?.28:L-.28;
    box(u,.18,.195,.093,h-.4,.1,tin);
    for(let y=.44;y<h-.55;y+=2.6)box(u,y,.19,.14,.045,.155,0x403f3c);
    box(u,.1,.26,.115,.18,.26,tin);
  }
  G.fine=false;
}

// Vnútorný ostrov pri nároží má priemer pod 5 m. Nízka výsadba nezasahuje
// do jazdného pruhu a nemení kolízie ani prejazdný profil kruhového objazdu.
function auparkIsland(city,group){
  const kit=squareKit(group,[city.mats.veg]), x=-3930,z=1277.5;
  kit.Y(x,.113,z,2.25,2.32,.19,0xa99c85,48);
  kit.Y(x,.195,z,2.06,2.08,.12,0x514139,48);
  const rand=mulberry32(5119);
  for(let i=0;i<70;i++){
    const a=i*2.4,r=Math.sqrt(i/70)*1.87;
    const px=x+r*Math.cos(a),pz=z+r*Math.sin(a);
    const color=r>1.47?[0x84323b,0xb64c51,0xb26b46]:[0x345026,0x698040,0x4c622e];
    kit.put(new THREE.IcosahedronGeometry(.28+rand()*.1,0).scale(1,1.4-r*.45,1)
      .translate(px,.26,pz),color[i%3]);
  }
  for(const mesh of kit.finish().children){
    mesh.geometry.computeBoundingSphere();mesh.geometry.computeBoundingBox();
    mesh.userData.rk='mid';mesh.userData.noDrape=true;
    city.roadTiles.push(mesh);
  }
}

// Predpolie od vstupu k existujúcemu chodníku, s kamenným lemovaním.
function auparkPaving(G,w){
  const n=Math.ceil(w.len/.96), step=w.len/n;
  for(let j=0;j<6;j++){
    const d=j*.88;
    for(let i=0;i<n;i++){
      const u=i*step;
      G.face([[u,d],[u+step-.012,d],[u+step-.012,d+.87],[u,d+.87]].map(([s,t])=>frontPoint(w,s,.067,t)),
        [0,1,0],j===4?0x817969:[0xc4baa7,0xb2aa9c,0xbab5a8][(i+j*2)%3],K_PLAIN,w.id);
    }
  }
}
