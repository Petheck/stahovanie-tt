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
      if(g.player.inVehicle)g.exitVehicle(true);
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
  // dráhy pred skrátením o 40 % (december 2026); kontrola: najviac 66 % pôvodnej dráhy
  const BASE={sedan50:11.4,sedan100:41.3,dzip50:11.4,dzip100:38.5,bus50:17.2,bus100:51.5,flotila50:10.9,flotila100:40.2,stihacka50:16,stihacka100:42.4};
  const ratio={};for(const k in BASE)if(R[k]!==undefined)ratio[k]=+(R[k]/BASE[k]).toFixed(2);
  console.log('pomer k pôvodnej dráhe',JSON.stringify(ratio));
  if(!process.env.MEASURE)for(const k in ratio)if(!(ratio[k]<=0.66&&ratio[k]>=0.45))throw Error('brzdná dráha '+k+' '+R[k]+' m = '+ratio[k]+' × pôvodnej');
  const bad=errors.filter(e=>!/GPU stall|willReadFrequently|GL Driver/.test(e));
  if(bad.length)console.log('ERRORS',bad.join('\n').slice(0,1000));
  await browser.close();console.log('OK');
})().catch(e=>{console.error(e);process.exit(1);});
