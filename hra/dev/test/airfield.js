// Spustiť z dev cez node test/airfield.js. Bez ukladania záberov.
const {open} = require('./run');
process.env.INIT = "localStorage.setItem('zakladna_kobalt_nastavenia4',JSON.stringify({profile:'low',autoQ:false}))";
async function exerciseAirfield() {
  const g=window.__game, player=g.player, w=g.wanted;
  const check=(v,msg)=>{if(!v) throw new Error(msg);};
  const step=(n=1,...keys)=>{
    for(const k of keys) g.input.keys.add(k);
    for(let i=0;i<n;i++) { g.frame(1/30); g.input.endFrame(); }
    g.input.keys.clear();
  };
  const hit=k=>{g.input.hits.add('Key'+k);step();};
  const place=(x,z,y=1.3,v=player)=>{
    const b=v.body;
    b.position.set(g.world.localX(x),y,g.world.localZ(z));
    b.velocity.setZero(); b.angularVelocity.setZero(); b.aabbNeedsUpdate=true; b.wakeUp();
    v.syncPrev(); step(2);
  };
  const jets=g.vehicles.filter(v=>v.type==='jet'&&v.respawnable);
  const h=g.vehicles.find(v=>v.type==='heli');
  const car=g.vehicles.find(v=>v.type==='car' && v.spawn.ax===-1356 && v.spawn.az===7);
  check(jets.length===4 && !!car && !!h,'chýba letka alebo náklad');
  const tanks=g.vehicles.filter(v=>v.type==='tank' && v.respawnable);
  check(tanks.length===3,'chýbajú tanky');
  for(const v of [...tanks,...jets,h]){
    check(g.playBorder.inside(v.spawn.ax,v.spawn.az),'stojisko za hranicou');
  }
  const tank=tanks[0];
  check(Math.hypot(tank.spawn.ax+1420,tank.spawn.az-180)<100 &&
        Math.hypot(jets[0].spawn.ax+1420,jets[0].spawn.az-180)<100,'ďaleko od brány');
  place(-1423,180); check(w.stars===0,'hviezda pred bránou');
  place(-1419,180);
  if(w.disabled){
    check(w.stars===0 && w.units.length===0,'vypnuté hliadky v01');
    place(-1352,34);hit('F');
    check(player.inVehicle===h,'nástup do Byvola');
  }else{
    check(w.stars===1 && w.units.some(u=>u.kind==='police'),'chýba okamžitý výjazd');
    step(20); check(w.stars===1 && w.heat===30,'opakovaný trest');
    place(-1430,180); w.lastSeen=-100; w.decayT=26; w.update(.1);
    check(w.stars===0,'hľadanosť po úniku');
    place(-1352,34); hit('F');
    check(player.inVehicle===h && w.stars===2,'krádež Byvola');
    w.onVehicleEntered(h); check(w.heat===120,'duplicitná krádež');
    w.onPlayerShot(h.body.position);check(w.heat>120,'streľba');
  }
  w.disabled=true; g.skipHud=true;
  step(128,'ShiftLeft'); const released=h.body.position.y;
  step(105); check(h.body.position.y>3 && h.body.position.y-released<10,'regulácia výšky');
  place(-1356,7,16,h);
  hit('B'); hit('T'); step(172);
  check(h.camMode==='cargo' && h.cargo===car && car.carriedBy===h,'magnet nezachytil auto');
  check(car.body.position.y>2 && h.tension>9000,'auto nevisí na lane');
  g.skipHud=false; step(); g.render(); g.skipHud=true;
  const len=h.cableLen; step(20,'KeyK'); const short=h.cableLen;
  step(20,'KeyJ'); check(short<len && h.cableLen>short,'ručný navijak');
  hit('T');step(64);check(!car.carriedBy && !h.cargo && h.winch==='stowed','odpojenie nákladu');
  hit('F');place(-1293,34);hit('F');step(131,'ShiftLeft');
  check(player.inVehicle?.type==='attack' && player.inVehicle.body.position.y>3,'vzlet Osy');
  hit('F');place(-1352,256);hit('F');const j=player.inVehicle;
  check(j?.type==='jet','nástup do Sokola');
  hit('B');step(220);
  check(g.world.absZ(j.body.position.z)<222 && j.speed<9 && j.health===j.maxHealth,'rolovanie z hangára');
  // Samostatná kontrola vzletu z osi dráhy, bez vynútenej počiatočnej rýchlosti.
  j.body.quaternion.setFromEuler(0,-Math.PI/2,0);
  place(-1260,180,1.8,j); hit('Z'); step(292,'KeyW'); step(42,'KeyW','ArrowDown');
  check(j.airborne && j.body.velocity.y>0 && g.world.absX(j.body.position.x)<-290,'vzlet z dráhy');
  hit('G'); step(105); check(j.gearPos===0 && j.body.position.y>25,'podvozok a stúpanie');
  const climb=j.body.position.y,flightX=g.world.absX(j.body.position.x);
  hit('F');place(-1356,118);hit('F');
  check(player.inVehicle===tank,'nástup do prvého tanku');
  step(150,'KeyW'); // ťažký tank sa rozbieha pomalšie (~1,6 m/s²)
  const tankX=g.world.absX(tank.body.position.x);
  check(tankX<-1371 && tank.health===tank.maxHealth,'výjazd tanku z garáže '+tankX);
  const count=g.scene.children.length;
  for(const t of ['jet','attack','heli']){
    const q=[0,0,0,1];
    g.mpPeers({peers:[{peer:'test',kind:'viewer',presence:{n:'Pilot',p:[-730,20,180],v:{t,q,power:.9,gear:0,hook:[0,-10,0],load:{q,r:'sedan',c:2}}}}],left:[]});
    g.mpTick(.05);
    check(g.scene.children.length>count,'vzdialený pilot');
    g.render();
  }
  g.mpPeers({peers:[],left:[{peer:'test'}]});
  check(g.scene.children.length===count,'neodstránený model vzdialeného pilota');
  return {jets:jets.length,x:flightX,climb,tankX,winch:h.winch};
}
(async()=>{
  const {browser,page,errors}=await open({w:640,h:360});
  try {
    await page.evaluate(()=>{window.__game.testMode=true;});
    await page.fill('#nick','Pilot'); await page.click('#startbtn');
    await page.waitForFunction(()=>window.__game.started);
    console.log(await page.evaluate(exerciseAirfield));
    const failed=errors.filter(e=>/^(pageerror|error):/.test(e));
    if(failed.length) throw new Error(failed.join('\n'));
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
