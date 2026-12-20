// Pristátie stíhačky: dosadnutie pri 75 m/s a klesaní 6 m/s prežije, brzdenie na S z 250 km/h zastaví na krátkej dráhe.
// Spustiť z dev: node test/jet-landing.js   (MEASURE=1 len vypíše čísla)
const {open}=require('./run');
process.env.INIT="localStorage.setItem('zakladna_kobalt_nastavenia4',JSON.stringify({profile:'low',autoQ:false}))";
(async()=>{
  const {browser,page,errors}=await open({w:640,h:360,dpr:1});
  await page.evaluate(()=>window.__game.testMode=true);
  await page.click('#startbtn');
  const R=await page.evaluate(()=>{
    const g=window.__game,i=g.input,dt=1/60,out={};i.locked=true;g.wanted.disabled=true;
    const step=(n,...k)=>{for(let q=0;q<n;q++){for(const c of k)i.keys.add(c);g.frame(dt);i.endFrame();}i.keys.clear();};
    const j=g.vehicles.find(v=>v.type==='jet');g.enterVehicle(j);const b=j.body;
    const place=(y,vx,vy)=>{b.position.set(g.world.localX(-1250),y,g.world.localZ(180));b.quaternion.setFromEuler(0,-Math.PI/2,0);b.velocity.set(vx,vy,0);b.angularVelocity.setZero();b.aabbNeedsUpdate=true;b.wakeUp();
      j.gearDown=true;j.gearPos=1;j.throttle=j.thrust=0;j.flaps=j.flapsTarget=1;j.alphaTrim=0;j.health=j.maxHealth;j.destroyed=false;for(const s of j.gear)s.contact=false;j.syncPrev();};
    // dosadnutie: 75 m/s, klesanie 6 m/s
    place(3.2,75,-6);let t=0;while(!j.gear.some(s=>s.contact)&&t<3){step(1);t+=dt;}step(30);
    out.touch={hp:Math.round(j.health),max:j.maxHealth,destroyed:j.destroyed};
    // brzdenie na S z 250 km/h na dráhe
    place(1.8,250/3.6,0);step(20);const x0=b.position.x;t=0;
    while(b.velocity.length()>0.5&&t<60){step(1,'KeyS');t+=dt;}
    out.brake250={m:Math.round(Math.abs(b.position.x-x0)),s:+t.toFixed(1),hp:Math.round(j.health),destroyed:j.destroyed};
    return out;
  });
  console.log(JSON.stringify(R));
  if(!process.env.MEASURE){
    if(R.touch.destroyed||R.touch.hp<R.touch.max*0.8)throw Error('dosadnutie pri 6 m/s '+JSON.stringify(R.touch));
    if(R.brake250.destroyed||R.brake250.m>320)throw Error('brzdná dráha z 250 km/h '+JSON.stringify(R.brake250));
  }
  const bad=errors.filter(e=>/pageerror/.test(e));if(bad.length)console.log('ERRORS',bad.join('\n').slice(0,600));
  await browser.close();console.log('OK');
})().catch(e=>{console.error(e);process.exit(1);});
