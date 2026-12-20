// Brzdná dráha vozidiel s kolesami (sedan, džíp, autobus, auto flotily, podvozok stíhačky) z 50 a 100 km/h.
// Spustiť z dev: node test/brake.js   (MEASURE=1 len vypíše čísla bez kontroly pomeru k pôvodnej dráhe)
const {open}=require('./run');
process.env.INIT="localStorage.setItem('zakladna_kobalt_nastavenia4',JSON.stringify({profile:'low',autoQ:false}))";
(async()=>{
  const {browser,page,errors}=await open({w:+process.env.VW||640,h:+process.env.VH||360,dpr:1});
  await page.waitForFunction(()=>window.__game?.loadedUI,null,{timeout:180000});
  await page.evaluate(()=>window.__game.testMode=true);
  await page.click('#startbtn');
  const R=await page.evaluate(()=>{
    const g=window.__game,i=g.input,dt=1/60,Car=window.__dbg.Car,out={};
    g.wanted.disabled=true;g.god=true;i.locked=true;
    const step=(n,...k)=>{for(let q=0;q<n;q++){for(const c of k)i.keys.add(c);g.frame(dt);i.endFrame();}i.keys.clear();};
    const add=(v)=>{g.vehicles.push(v);return v;};
    const fleet=g.vehicles.find(v=>v.type==='car'&&v.spec);
    const list=[['sedan',add(new Car(0,0,0,false,'sedan',1))],['dzip',add(new Car(0,0,0,false))],['bus',add(new Car(0,0,0,false,'bus',3))]];
    if(fleet)list.push(['flotila',fleet]);
    list.push(['stihacka',g.vehicles.find(v=>v.type==='jet')]);
    for(const [name,v] of list){
      // Uvoľni trať. Predchádzajúce vozidlo by stálo v dráhe nasledujúceho.
      if(g.player.inVehicle){const prev=g.player.inVehicle;g.exitVehicle(true);prev.remove();}
      g.enterVehicle(v);const b=v.body,jet=v.type==='jet';
      for(const kmh of [50,100]){
        b.position.set(g.world.localX(-1150),jet?1.8:1.2,g.world.localZ(180));b.quaternion.setFromEuler(0,-Math.PI/2,0);
        b.velocity.setZero();b.angularVelocity.setZero();b.aabbNeedsUpdate=true;b.wakeUp();v.syncPrev();
        if(jet){v.gearDown=true;v.gearPos=1;v.throttle=v.thrust=0;v.flaps=v.flapsTarget=0;}
        step(40);
        b.velocity.set(kmh/3.6,0,0);if(v.gear>0||v.gear<0)v.gear=1;v.syncPrev();step(2);
        const x0=b.position.x;let t=0;
        while(Math.hypot(b.velocity.x,b.velocity.z)>0.3&&t<30){step(1,jet?'KeyR':'KeyS');t+=dt;}
        out[name+kmh]=+Math.abs(b.position.x-x0).toFixed(1);out[name+kmh+'s']=+t.toFixed(2);
      }
    }
    if(g.player.inVehicle)g.exitVehicle(true);
    return out;
  });
  console.log(JSON.stringify(R));
  // Referencia 3a36d63 na voľnej dráhe. Predtým vozidlá zastavovali aj
  // nárazom do predošlého modelu. Autobus a stíhačka majú brzdiť rovnako.
  const BASE={sedan50:7.1,sedan100:25.7,dzip50:7.2,dzip100:25.7,bus50:9.9,bus100:35.9,flotila50:7,flotila100:25.5,stihacka50:8.7,stihacka100:38.6};
  for(const [key,base] of Object.entries(BASE)){
    const ratio=R[key]/base;
    const unchanged=/^(bus|stihacka)/.test(key);
    const ok=unchanged ? Math.abs(1-ratio)<.05 : ratio>.75&&ratio<.93;
    if(!process.env.MEASURE&&!ok)throw Error('brzdná dráha '+key+' '+R[key]+' m oproti '+base+' m');
  }
  const bad=errors.filter(e=>!/GPU stall|willReadFrequently|GL Driver/.test(e));
  if(bad.length)console.log('ERRORS',bad.join('\n').slice(0,1000));
  await browser.close();console.log('OK');
})().catch(e=>{console.error(e);process.exit(1);});
