// Zatáčanie áut: z 60 a 90 km/h plný rejd 2,5 s bez plynu – zmena smeru jazdy, najväčší uhol šmyku, náklon karosérie.
// Spustiť z dev: node test/car-grip.js   (MEASURE=1 bez kontrol)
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
    const fleet=g.vehicles.filter(v=>v.type==='car'&&v.spec).slice(0,3);
    const list=[['sedan',add(new Car(0,0,0,false,'sedan',1))],['dzip',add(new Car(0,0,0,false))],['bus',add(new Car(0,0,0,false,'bus',3))],...fleet.map((v,k)=>['flotila'+k,v])];
    for(const [name,v] of list){
      // Uvoľni trať. Predchádzajúce vozidlo by stálo v dráhe nasledujúceho.
      if(g.player.inVehicle){const prev=g.player.inVehicle;g.exitVehicle(true);prev.remove();}
      g.enterVehicle(v);const b=v.body;
      for(const kmh of [60,90]){
        b.position.set(g.world.localX(-1150),1.2,g.world.localZ(180));b.quaternion.setFromEuler(0,-Math.PI/2,0);
        b.velocity.setZero();b.angularVelocity.setZero();b.aabbNeedsUpdate=true;b.wakeUp();v.syncPrev();step(40);
        b.velocity.set(kmh/3.6,0,0);if(v.gear)v.gear=2;v.syncPrev();step(2);
        let course=0,prev=Math.atan2(b.velocity.z,b.velocity.x),latMax=0,slipMax=0,tilt=0;
        for(let k=0;k<150;k++){step(1,'KeyD');const c=Math.atan2(b.velocity.z,b.velocity.x);let d=c-prev;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;prev=c;course+=Math.abs(d);
          const sp=Math.hypot(b.velocity.x,b.velocity.z);if(k>10&&sp>2)latMax=Math.max(latMax,Math.abs(d)/dt*sp);
          const q=b.quaternion,f=q.vmult(new b.position.constructor(0,0,-1));const h=Math.atan2(f.z,f.x);let sl=Math.abs(h-c);if(sl>Math.PI)sl=2*Math.PI-sl;if(sp>3)slipMax=Math.max(slipMax,sl);
          const upY=1-2*(q.x*q.x+q.z*q.z);tilt=Math.max(tilt,Math.acos(Math.min(1,upY))*180/Math.PI);}
        out[name+kmh]={course:Math.round(course*180/Math.PI),slip:Math.round(slipMax*180/Math.PI),tilt:Math.round(tilt)};
      }
    }
    if(g.player.inVehicle)g.exitVehicle(true);
    return out;
  });
  for(const k in R)console.log(k,JSON.stringify(R[k]));
  if(!process.env.MEASURE)for(const k in R)if(R[k].tilt>25)throw Error('prevrátenie / veľký náklon '+k+' '+JSON.stringify(R[k]));
  const bad=errors.filter(e=>!/GPU stall|willReadFrequently|GL Driver/.test(e));
  if(bad.length)console.log('ERRORS',bad.join('\n').slice(0,1000));
  await browser.close();console.log('OK');
})().catch(e=>{console.error(e);process.exit(1);});
