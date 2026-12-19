// Telefón, peňaženka a jazdy. Súradnice cieľov vyberáme z existujúcich ulíc.
const CITY_SAVE='piescany.city/career/v1';
class CityPhone {
  constructor(g){
    this.g=g;
    this.el=document.getElementById('phone');
    // Pôvodné indexy zastávok zostávajú použiteľné aj pri rozbehnutej zákazke.
    this.places=[
      {label:'Železničná stanica',x:-3481,z:-170},
      {label:'Mojmírova',x:-3124,z:165},
      {label:'Autobusová stanica',x:-3372,z:-145},
      {label:'Jánošíkova',x:-2105,z:379},
      {label:'Kláštorská',x:-2476,z:612},
      {label:AIRFIELD_NAME+' · brána',x:GATE_ABS.x,z:GATE_ABS.z},
      FIELD_GOALS.jet,FIELD_GOALS.heli,FIELD_GOALS.tanks,FIELD_GOALS.cargo
    ];
    // Absolútne súradnice pred vstupmi, nezávislé od posunu počiatku sveta.
    const station=stnFrame(STN_DEF.A);
    this.destinations=[
      {label:'Prior',pos:PRIOR.world(-5,17.5),yaw:Math.PI/2+PRIOR.ang},
      {label:'Hlavná stanica',pos:station.W(27,24),yaw:station.ang},
      {label:'Vojenská základňa',pos:gateXY(9,16),yaw:-Math.PI/2}
    ];
    this.station=0;
    try {
      const data=JSON.parse(localStorage.getItem(CITY_SAVE));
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
  // Bez účtov sa postup na server neukladá: vzhľad zostane v tomto prehliadači.
  resume(){}
  save(){
    const body=JSON.stringify({look:selectedLook,place:this.place,wallet:0,done:0,step:0});
    try{localStorage.setItem(CITY_SAVE,body);}
    catch {this.temporary=true;}
  }
  navigate(){}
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
      body='<h2>Pieščany</h2><p>Kam chceš ísť?</p>';
      body+=button('teleport','Teleportácia','›')+button('places','Navigácia','Miesta')+button('radio','Autorádio',['Vypnuté','Váh FM','Pulz 92'][this.station])+button('map','Mapa mesta','›');
    }else if(section==='teleport'){
      body='<h2>Teleportácia</h2><p>'+(this.g.player.inVehicle?'Presunieš sa bez vozidla.':'Vyber miesto príchodu.')+'</p>';
      this.destinations.forEach((d,i)=>{body+=button('travel'+i,d.label,'›');});
    }else if(section==='places'){
      body='<h2>Navigácia</h2><p>Vyber cieľ pre minimapu.</p>';
      this.places.forEach((place,i)=>{if(place)body+=button('place'+i,place.label,'›');});
    }
    if(section!=='home')body+=button('home','‹ Späť');
    this.el.innerHTML='<header>'+(this.temporary?'<span>bez uloženia</span>':'')+'</header>'+body+'<button class="closePhone" data-action="close">Späť do mesta · P</button>';
    this.el.scrollTop=0;
  }
  choose(key){
    const g=this.g;
    if(['home','places','teleport'].includes(key))return this.render(key);
    if(key==='radio'){this.station=(this.station+1)%3;return this.render();}
    if(key==='map'||key==='close')return this.close(key==='map');
    if(key.startsWith('travel'))return this.teleport(this.destinations[Number(key.slice(6))]);
    if(key.startsWith('place')){
      const p=this.places[Number(key.slice(5))];g.setWaypoint(p.x,p.z,p.label);return this.close();
    }
  }
  teleport(destination){
    const g=this.g,p=g.player,b=p.body;
    if(!destination || p.dead || g.overlay!=='phone')return;
    const {pos:[x,z],yaw,label}=destination;
    if(p.inVehicle)g.exitVehicle(false);
    p.setChute(false);
    p.lastVy=0;p.grounded=false;p.groundBody=null;
    b.position.set(g.world.localX(x),1.05,g.world.localZ(z));
    b.velocity.setZero();b.angularVelocity.setZero();
    b.aabbNeedsUpdate=true;b.wakeUp();
    p.prevPos.copy(b.position);p.renderPos.copy(b.position);
    g.focusPos.copy(p.renderPos);
    p.camYaw=p.yaw=g.cameraRig.yaw=yaw;
    g.cameraRig.pitch=0;
    this.close();
    g.hud.message(label,2);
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
  }
}
