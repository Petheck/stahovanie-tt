// Telefón, peňaženka a jazdy. Súradnice cieľov vyberáme z existujúcich ulíc.
const CITY_SAVE='piescany.city/career/v1';
class CityPhone {
  constructor(g){
    this.g=g;
    this.el=document.getElementById('phone');
    this.badge=document.getElementById('dispatch');
    this.places=[['Winterova',.32],['Teplická',.47],['Sasinkova',.54],['Námestie SNP',.5],['Kolonádový most',0]].map(([label,t])=>{
      let best=0,place;
      for(const road of g.city.lines){
        if(road.name!==label)continue;
        const p=road.pts;
        for(let i=2;i<p.length;i+=2){
          const dx=p[i]-p[i-2], dz=p[i+1]-p[i-1],len=Math.hypot(dx,dz);
          if(len>best){best=len;place={label,x:p[i-2]+dx*t,z:p[i-1]+dz*t};}
        }
      }
      return place;
    });
    this.places.push({label:'Letecká základňa · brána',x:GATE_W.x-36,z:GATE_W.z-11},
      {label:'Hangáre · Sokol',x:-180,z:-64}, {label:'Heliport · Byvol',x:250,z:-65});
    // Nové ciele pridaj za pôvodné miesta, aby indexy uložených zákaziek ostali platné.
    this.places.push({label:'Winterova · kolonáda',x:-3631.5,z:1261.2},
      {label:'Kino Fontána',x:-3563,z:1319},
      {label:'Teplická · obchody',x:-3900,z:1168});
    this.jobs=[
      {name:'Nočný kuriér',msg:'Vyzdvihni zásielku na Winterovej a doruč ju na Teplickú.',route:[0,1],pay:24},
      {name:'Taxi po záverečnej',msg:'Vyzdvihni Lenku autom na Sasinkovej. Zavezieš ju na Winterovu.',route:[2,0],pay:42,taxi:true},
      {name:'Stratené kľúče',msg:'Na námestí ťa čaká recepčný. Zanes kľúče na Winterovu a potom k mostu.',route:[3,0,4],pay:55}
    ].filter(job=>job.route.every(i=>this.places[i]));
    this.station=0; this.wallet=30; this.done=0; this.job=null; this.step=0;
    try {
      const data=CITY_HOST?.user ? CITY_HOST.save : JSON.parse(localStorage.getItem(CITY_SAVE));
      if(data && Number.isSafeInteger(data.wallet) && data.wallet>=0 && Number.isSafeInteger(data.done) && data.done>=0){
        if([1,3].includes(data.garage?.index) && Number.isInteger(data.garage.color))this.garage=data.garage;
        this.wallet=data.wallet; this.done=data.done;
        const job=this.jobs.find(j=>j.name===data.job);
        if(job && Number.isInteger(data.step) && job.route[data.step]!==undefined){
          this.job=job; this.step=data.step;
        }
      }
    } catch { this.temporary=true; }
    this.el.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(b && !b.disabled)this.choose(b.dataset.action);
    });
    window.addEventListener('keydown',e=>{
      if(!g.started || e.ctrlKey || e.metaKey || e.altKey)return;
      if(g.overlay==='phone'){
        e.stopImmediatePropagation();
        if(!e.repeat && ['Escape','KeyP'].includes(e.code)){e.preventDefault();this.close();}
      } else if(!g.overlay && !g.paused && e.code==='KeyP' && !e.repeat && !g.player.dead){
        e.stopImmediatePropagation(); e.preventDefault(); this.open();
      }
    },true);
  }
  resume(){
    if(!CITY_HOST?.user)return;
    const g=this.g, p=g.player, place=CITY_HOST.save?.place;
    if(place){
      const [x,z,yaw]=place;
      if(g.city.outside(x,z,new THREE.Vector3())<=0&&!g.city.occupied(x,z,.5)&&Math.abs(TERR.h(x,z))<.25){
        const X=g.world.localX(x),Z=g.world.localZ(z);
        if(!g.vehicles.some(v=>Math.hypot(v.body.position.x-X,v.body.position.z-Z)<3)){
          p.body.position.set(X,1.05,Z);
          p.body.velocity.setZero();p.body.aabbNeedsUpdate=true;p.body.wakeUp();
          p.syncPrev();p.renderPos.copy(p.prevPos);g.cameraRig.yaw=yaw;
          g.focusPos.copy(p.renderPos);this.place=place;
        }
      }
    }
    this.save();
    const checkpoint=()=>{if(g.started)this.save();};
    window.addEventListener('pagehide',checkpoint);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)checkpoint();});
    setInterval(checkpoint,15000);
  }
  save(){
    const g=this.g,p=g.player;
    if(CITY_HOST?.user && !p.dead && !p.inVehicle && p.grounded){
      const x=g.world.absX(p.body.position.x),z=g.world.absZ(p.body.position.z);
      if(Math.abs(p.body.position.y-.9)<.35 && Math.abs(TERR.h(x,z))<.25 && !g.city.occupied(x,z,.5))
        this.place=[x,z,g.cameraRig.yaw];
    }
    const body=JSON.stringify({owner:CITY_HOST?.user,look:selectedLook,place:this.place,wallet:this.wallet,garage:this.garage,done:this.done,job:this.job?.name,step:this.step});
    if(CITY_HOST?.user){
      this.pending=(this.pending||Promise.resolve()).then(async()=>{
        const r=await fetch('/save',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true});
        this.temporary=!r.ok;
        if(!r.ok)this.g.hud.message('Uloženie zlyhalo. Skontroluj prihlásenie.',4);
      }).catch(()=>{this.temporary=true;});
      return;
    }
    try{localStorage.setItem(CITY_SAVE,body);}
    catch {this.temporary=true;}
  }
  get stop(){return this.job && this.places[this.job.route[this.step]];}
  navigate(){
    const dest=this.stop;
    if(dest)this.g.setWaypoint(dest.x,dest.z,dest.label);
  }
  open(){
    const g=this.g;
    g.overlay='phone';g.paused=true;g.audio.setVolume(0);
    g.input.keys.clear();g.input.endFrame();
    if(g.input.locked)document.exitPointerLock();
    this.el.classList.remove('hidden');
    this.render();
  }
  close(map=false){
    this.el.classList.add('hidden');
    this.g.overlay=null;
    if(map)this.g.toggleMap(true);else this.g.afterOverlayClosed();
  }
  render(section='home',notice=''){
    const button=(key,title,detail='',disabled=false)=>'<button data-action="'+key+'" '+(disabled?'disabled':'')+'>'+title+'<b>'+detail+'</b></button>';
    let body='';
    if(section==='home'){
      body='<h2>Nočná zmena</h2><p>Pieščany · Dokončené zákazky: '+this.done+'</p>';
      if(this.job)body+=button('resume',this.job.name,this.stop.label);
      body+=button('jobs','Zákazky',this.job?'1 aktívna':this.jobs.length+' voľné')+
        button('places','Navigácia','Miesta')+button('shop','Obchod a servis','€')+button('garage','Garáž',this.garage?'1 auto':'Predajňa')+button('radio','Autorádio',['Vypnuté','Váh FM','Pulz 92'][this.station])+button('map','Mapa mesta','›');
    }else if(section==='garage'){
      body='<h2>Garáž</h2><p>'+(notice||'Jedno miesto. Lak vlastného auta sa ukladá spolu s postupom.')+'</p>';
      if(this.garage){
        const active=this.personal && this.g.vehicles.includes(this.personal) && !this.personal.destroyed;
        body+=button('deliver',active?'Nájsť moje auto':'Pristaviť auto',this.garage.index===3?'Tour':'GT',!!this.g.player.inVehicle);
        body+=button('sell','Predať auto','+45 €',!!this.g.player.inVehicle);
      }else body+=button('gt','Orion GT','60 €',this.wallet<60)+button('tour','Orion Tour','75 €',this.wallet<75);
    }else if(section==='jobs'){
      if(this.job){
        body='<h2>'+this.job.name+'</h2><p>'+this.job.msg+'</p>'+button('resume','Pokračovať',this.stop.label)+button('cancel','Zrušiť zákazku','Bez odmeny');
      }else{
        body='<h2>Zákazky</h2>';
        this.jobs.forEach((job,i)=>{body+=button('job'+i,job.name,'+'+job.pay+' €')+'<p>'+job.msg+'</p>';});
      }
    }else if(section==='places'){
      body='<h2>Navigácia</h2><p>Vyber cieľ pre minimapu.</p>';
      this.places.forEach((place,i)=>{if(place)body+=button('place'+i,place.label,'›');});
    }else{
      const v=this.g.player.inVehicle;
      body='<h2>Obchod a servis</h2><p>'+(notice||'Lak a servis sú dostupné v odstavenom Orione. Úprava platí pre toto vozidlo.')+'</p>'+
        button('food','Bageta · +35 zdravia','5 €',this.wallet<5||this.g.player.health>=100);
      const parked=v?.paint && v.body.velocity.length()<1 && !v.destroyed;
      body+=button('service','Doplniť odolnosť auta','18 €',!parked||v.health>=v.maxHealth||this.wallet<18);
      for(const [key,name] of [['blue','Jazerná modrá'],['red','Vínová'],['gold','Šampanské']])body+=button(key,name,'12 €',!parked||this.wallet<12);
    }
    if(section!=='home')body+=button('home','‹ Späť');
    this.el.innerHTML='<header>23:30　 PN <span>'+this.wallet+' €'+(this.temporary?' · bez uloženia':'')+'</span></header>'+body+'<button class="closePhone" data-action="close">Späť do mesta · P</button>';
    this.el.scrollTop=0;
  }
  choose(key){
    const g=this.g;
    if(['home','jobs','places','shop','garage'].includes(key))return this.render(key);
    if(key==='radio'){this.station=(this.station+1)%3;return this.render();}
    if(key==='deliver')return this.deliver();
    if(key==='sell'&&this.garage&&!g.player.inVehicle){
      if(this.personal && g.vehicles.includes(this.personal))this.personal.remove();
      this.personal=this.garage=null;this.wallet+=45;this.save();return this.render('garage');
    }
    if((key==='gt'||key==='tour')&&!this.garage){
      const cost=key==='gt'?60:75;
      if(this.wallet<cost)return;
      this.wallet-=cost;this.garage={index:key==='gt'?1:3,color:key==='gt'?0x497eab:0x9b373b};
      this.save();return this.render('garage');
    }
    if(key==='map'||key==='close')return this.close(key==='map');
    if(key==='cancel'){this.job=null; this.step=0;this.hold=0;this.badge.textContent='';g.clearWaypoint();this.save();return this.render();}
    if(/^job\d+$/.test(key) && !this.job){
      this.job=this.jobs[Number(key.slice(3))];this.restored=true;this.step=0;this.save();key='resume';
    }
    if(key==='resume'){this.navigate();return this.close();}
    if(key.startsWith('place')){
      const p=this.places[Number(key.slice(5))];g.setWaypoint(p.x,p.z,p.label);return this.close();
    }
    const v=g.player.inVehicle, colors={blue:0x1558ae,red:0x99142e,gold:0xd9b378};
    const price=key==='food'?5:key==='service'?18:12;
    if(this.wallet<price)return;
    if(key==='food'){
      if(g.player.health>=100)return;
      g.player.health=Math.min(100,g.player.health+35);
    }else{
      if(!v?.paint||v.destroyed||v.body.velocity.length()>=1)return;
      if(key==='service'&&v.health<v.maxHealth)v.health=v.maxHealth;
      else if(colors[key]){v.paint.color.setHex(colors[key]);if(v===this.personal)this.garage.color=colors[key];}
      else return;
    }
    this.wallet-=price; this.save();this.render('shop','Zaplatené · '+price+' €');
  }
  // Výdaj auta na najbližšom voľnom úseku vozovky, vždy mimo hráča.
  deliver(){
    const g=this.g, p=g.player.body.position;
    if(!this.garage || g.player.inVehicle)return;
    const old=this.personal;
    if(old && g.vehicles.includes(old) && !old.destroyed){
      g.setWaypoint(g.world.absX(old.body.position.x),g.world.absZ(old.body.position.z),'Moje auto');
      this.close();return;
    }
    const ax=g.world.absX(p.x),az=g.world.absZ(p.z);
    for(let i=0;i<32;i++){
      const a=i*2.4,r=12+i;
      const road=g.city.nearestRoad(ax+r*Math.cos(a),az+r*Math.sin(a),6,4,16);
      if(!road || Math.hypot(ax-road.x,az-road.z)<8)continue;
      const line=g.city.lines[road.li],q=line.pts,j=road.seg*2;
      if(line.flags&2)continue;
      const dx=q[j+2]-q[j],dz=q[j+3]-q[j+1],len=Math.hypot(dx,dz);
      if(len*Math.min(road.t,1-road.t)<3)continue;
      const offset=ROAD_CLS[line.cls].w*.25/len;
      const x=road.x-dz*offset,z=road.z+dx*offset;
      if(g.city.occupied(x,z,2.4)||Math.abs(TERR.h(x,z))>.3)continue;
      const lx=g.world.localX(x),lz=g.world.localZ(z);
      if([...g.vehicles,...g.civilians].some(v=>Math.hypot(v.body.position.x-lx,v.body.position.z-lz)<7))continue;
      const car=new Car(x,z,Math.atan2(-dx,-dz),false,'sedan',this.garage.index);
      car.paint.color.setHex(this.garage.color);car.ctrl.handbrake=true;
      g.vehicles.push(car);this.personal=car;
      g.setWaypoint(x,z,'Moje auto');this.close();return;
    }
    this.render('garage','Nenašlo sa miesto. Skús to pri dlhšej ulici.');
  }
  radio(dt){
    if(!this.station || this.g.player.inVehicle?.type!=='car')return;
    this.beatT=(this.beatT||0)-dt;
    if(this.beatT>0)return;
    const slow=this.station===1, i=this.beat||0;
    this.beatT+=slow ? .275 : .205;
    const root=(slow?[45,41,48,43]:[38,45,41,43])[i>>3];
    const play=(n,t,type,vol)=>this.g.audio.ui(440*Math.pow(2,(n-69)/12),t,type,vol);
    if(i%4===0)play(root,.66,'sine',.16);
    const note=(slow?[12,19,24,27,19,24,31,19]:[24,31,36,31,27,19,22,19])[i%8];
    play(root+note,.39,slow?'sine':'triangle',.064);
    this.beat=(i+1)%32;
  }
  tick(dt){
    this.radio(dt);
    if(!this.job)return;
    if(!this.restored){this.restored=true;this.navigate();}
    const g=this.g,v=g.player.inVehicle, p=(v||g.player).body.position,dest=this.stop;
    const d=Math.hypot(g.world.absX(p.x)-dest.x,g.world.absZ(p.z)-dest.z);
    const taxi=this.job.taxi && (!v||v.type!=='car'||v.isBus||v.destroyed);
    const near=d<19 && Math.abs(p.y)<5;
    const stopped=near && !taxi && (v||g.player).body.velocity.length()<1.25 && !g.player.dead;
    this.hold=stopped?(this.hold||0)+dt:0;
    const hint=taxi?'Potrebuješ auto':near?(stopped?'Počkaj chvíľu':'Zastav'):Math.round(d)+' m';
    const title=this.job.name+' · '+(this.step+1)+'/'+this.job.route.length+' · '+dest.label+' · '+hint;
    if(this.badge.textContent!==title)this.badge.textContent=title;
    if(this.hold<1.2)return;
    this.hold=0;this.step++;
    if(this.step<this.job.route.length){
      this.navigate();
      g.hud.message((this.job.taxi?'Lenka nastúpila':'Prevzaté')+' · '+this.stop.label,3);
    }else{
      this.wallet+=this.job.pay;this.done++;
      g.hud.message('Doručené · +'+this.job.pay+' €',3);
      this.job=null;this.step=0;this.badge.textContent='';g.clearWaypoint();
    }
    g.audio.ui(780,.15,'triangle',.1);this.save();
  }
}
