// Ovládateľnosť leteckej techniky: obrat stíhačky šípkou, stúpanie, zatáčanie A/D, rýchlosť pádu (stall), vzlet,
// vrtuľníky (Byvol, Osa): rozlet, otáčanie, náklon. Spustiť z dev: node test/air-handling.js  (MEASURE=1 bez kontrol)
const {open}=require('./run');
process.env.INIT="localStorage.setItem('zakladna_kobalt_nastavenia4',JSON.stringify({profile:'low',autoQ:false}))";
(async()=>{
  const {browser,page,errors}=await open({w:800,h:450,dpr:1});
  await page.evaluate(()=>window.__game.testMode=true);
  await page.click('#startbtn');
  const out=await page.evaluate((measureOnly)=>{
    const g=window.__game,i=g.input,dt=1/60,R={};
    g.wanted.disabled=true;g.god=true;i.locked=true;
    const step=(n,...keys)=>{for(let k=0;k<n;k++){for(const c of keys)i.keys.add(c);g.frame(dt);i.endFrame();}i.keys.clear();};
    const E=new (window.__dbg.THREE.Euler)(),Q=new (window.__dbg.THREE.Quaternion)();
    const att=(b)=>{Q.set(b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w);E.setFromQuaternion(Q,'YXZ');return{yaw:E.y*180/Math.PI,pitch:E.x*180/Math.PI,roll:E.z*180/Math.PI};};
    const unwrap=(a,b)=>{let d=b-a;while(d>180)d-=360;while(d<-180)d+=360;return d;};
    // ---------------- stíhačka
    const j=g.vehicles.find(v=>v.type==='jet');g.enterVehicle(j);const b=j.body;
    const fly=(v=120,alt=600)=>{b.position.set(g.world.localX(-3000),alt,g.world.localZ(-2000));b.quaternion.setFromEuler(0,-Math.PI/2,0);b.velocity.set(v,0,0);b.angularVelocity.setZero();b.aabbNeedsUpdate=true;b.wakeUp();
      j.gearDown=false;j.gearPos=0;j.flaps=j.flapsTarget=0;j.throttle=0.75;j.thrust=AIR_THRUST();j.alphaTrim=0;j.bankAssist=false;for(const s of j.gear)s.contact=false;g.kbPitch=g.kbRoll=0;j.stick.p=j.stick.r=0;j.syncPrev();step(30);};
    const AIR_THRUST=()=>60000;
    // obrat šípkou: súčet uhla náklonu za 2 s
    fly();{let tot=0,prev=att(b).roll;for(let k=0;k<120;k++){step(1,'ArrowLeft');const r=att(b).roll;tot+=Math.abs(unwrap(prev,r));prev=r;}R.jetRoll2s=Math.round(tot);}
    // prudké stúpanie: zmena sklonu dráhy letu za 2 s
    fly();{const v0=b.velocity.clone();step(120,'ArrowDown');const v1=b.velocity;R.jetPull2s=Math.round(Math.acos(Math.max(-1,Math.min(1,v0.dot(v1)/v0.length()/v1.length())))*180/Math.PI);}
    // zatáčanie A/D: zmena kurzu za 4 s, strata výšky
    fly();{const y0=att(b).yaw,h0=b.position.y;let tot=0,prev=y0;for(let k=0;k<240;k++){step(1,'KeyD');const y=att(b).yaw;tot+=unwrap(prev,y);prev=y;}R.jetTurn4s=Math.round(Math.abs(tot));R.jetTurnAltLoss=Math.round(h0-b.position.y);}
    // maximálna rýchlosť: vodorovne s prídavným spaľovaním 40 s, potom strmhlavo 15 s
    fly(100,1500);{let mx=0;for(let k=0;k<60*40;k++){step(1,'KeyW');mx=Math.max(mx,b.velocity.length());}R.jetVmaxLevel=Math.round(mx*3.6);
      b.quaternion.setFromEuler(-Math.PI/3,-Math.PI/2,0,'YXZ');b.position.y=3000;j.syncPrev();mx=0;for(let k=0;k<60*15;k++){step(1,'KeyW');mx=Math.max(mx,b.velocity.length());}R.jetVmaxDive=Math.round(mx*3.6);}
    // pád (stall): bez plynu, nos hore, pri akej rýchlosti nastane
    fly(110);j.throttle=0;{let vS=null;for(let k=0;k<60*25&&vS===null;k++){step(1,'ArrowDown','KeyS');if(j.stalled)vS=b.velocity.length();}R.jetStallKmh=vS===null?0:Math.round(vS*3.6);}
    // najnižšia rýchlosť vodorovného letu (vyvážený plyn): klesá rýchlosť, kým lietadlo neklesá
    // vzlet z dráhy: plný plyn s prídavným spaľovaním, potiahnutie
    b.position.set(g.world.localX(-1260),1.8,g.world.localZ(180));b.quaternion.setFromEuler(0,-Math.PI/2,0);b.velocity.setZero();b.angularVelocity.setZero();b.aabbNeedsUpdate=true;
    j.gearDown=true;j.gearPos=1;j.throttle=j.thrust=0;j.flapsTarget=j.flaps=0;j.syncPrev();step(30);
    {const x0=b.position.x;let t=0,off=null,lift=null;for(let k=0;k<60*40&&off===null;k++){step(1,'KeyW',b.velocity.length()>62?'ArrowDown':'KeyW');t+=dt;if(lift===null&&j.gear.every(s=>!s.contact)&&b.position.y>3){lift=t;R.jetLiftM=Math.round(Math.abs(b.position.x-x0));R.jetLiftKmh=Math.round(b.velocity.length()*3.6);}if(b.position.y>30)off=t;}
      R.jetLiftS=lift&&+lift.toFixed(1);R.jetTo30mS=off&&+off.toFixed(1);}
    g.exitVehicle(true);step(5);
    // ---------------- vrtuľníky
    for(const type of ['heli','attack']){
      const h=g.vehicles.find(v=>v.type===type);g.enterVehicle(h);const hb=h.body;
      const hover=()=>{hb.position.set(g.world.localX(-2500),80,g.world.localZ(-1800));hb.quaternion.setFromEuler(0,-Math.PI/2,0);hb.velocity.setZero();hb.angularVelocity.setZero();hb.aabbNeedsUpdate=true;hb.wakeUp();
        h.rpm=1;h.engineOn=true;h.collective=1/h.cfg.twr;h.syncPrev();step(60);};
      hover();step(60*6,'ArrowUp');R[type+'Fwd6sKmh']=Math.round(Math.hypot(hb.velocity.x,hb.velocity.z)*3.6);
      hover();{let tot=0,prev=att(hb).yaw;for(let k=0;k<120;k++){step(1,'KeyD');const y=att(hb).yaw;tot+=unwrap(prev,y);prev=y;}R[type+'Yaw2s']=Math.round(Math.abs(tot));}
      hover();{let mx=0;for(let k=0;k<90;k++){step(1,'ArrowLeft');mx=Math.max(mx,Math.abs(att(hb).roll));}R[type+'RollMax']=Math.round(mx);}
      // odozva na ↑: čas do sklonu 15°
      hover();{const p0=att(hb).pitch;let mx=0,t20=null;for(let k=0;k<90;k++){step(1,'ArrowUp');const d=Math.abs(att(hb).pitch-p0);mx=Math.max(mx,d);if(t20===null&&d>15)t20=(k+1)*dt;}R[type+'PitchMax']=Math.round(mx);R[type+'Pitch15s']=t20&&+t20.toFixed(2);}
      // držanie klávesov: W stúpa, S klesá, po pustení drží výšku; po pustení ↑ a ←/→ zastaví
      hover();{const y0=hb.position.y;step(120,'KeyW');R[type+'Climb2s']=+(hb.position.y-y0).toFixed(1);step(120);R[type+'VsAfter']=+Math.abs(hb.velocity.y).toFixed(2);
        const y1=hb.position.y;step(90,'KeyS');R[type+'Desc']=+(hb.position.y-y1).toFixed(1);}
      hover();step(60*4,'ArrowUp');R[type+'FwdKmh']=Math.round(Math.hypot(hb.velocity.x,hb.velocity.z)*3.6);step(60*4);R[type+'After4sKmh']=Math.round(Math.hypot(hb.velocity.x,hb.velocity.z)*3.6);
      hover();step(60*2,'ArrowRight');R[type+'SideKmh']=Math.round(Math.hypot(hb.velocity.x,hb.velocity.z)*3.6);step(60*4);R[type+'SideAfter4sKmh']=Math.round(Math.hypot(hb.velocity.x,hb.velocity.z)*3.6);
      // zatáčanie A/D v lete dopredu
      hover();step(60*3,'ArrowUp');{let tot=0,prev=att(hb).yaw;for(let k=0;k<180;k++){step(1,'ArrowUp','KeyD');const y=att(hb).yaw;tot+=unwrap(prev,y);prev=y;}R[type+'Turn3s']=Math.round(Math.abs(tot));}
      g.exitVehicle(true);step(5);
    }
    if(!measureOnly){
      const c=(ok,n)=>{if(!ok)throw Error(n+' '+JSON.stringify(R));};
      c(R.jetRoll2s>=360,'stíhačka: obrat o 360° šípkou do 2 s');
      c(R.jetPull2s>=40,'stíhačka: prudké stúpanie');
      c(R.jetTurn4s>=12&&R.jetTurn4s<45&&R.jetTurnAltLoss<40,'stíhačka: mierne zatáčanie A/D');
      c(R.jetVmaxLevel<=452&&R.jetVmaxLevel>=420&&R.jetVmaxDive<=470,'stíhačka: maximálna rýchlosť 448 km/h');
      c(R.jetStallKmh<190,'stíhačka: pád až pri nízkej rýchlosti (0 = v teste nenastal)');
      c(R.jetLiftS&&R.jetLiftS<14&&R.jetTo30mS&&R.jetTo30mS<20,'stíhačka: vzlet');
      for(const t of ['heli','attack']){c(R[t+'Yaw2s']>=100,t+' otáčanie');c(R[t+'RollMax']>=35,t+' náklon');c(R[t+'Pitch15s']&&R[t+'Pitch15s']<0.8,t+' rýchla odozva');c(R[t+'Turn3s']>=70,t+' zatáčanie v lete');
        c(R[t+'Climb2s']>4&&R[t+'VsAfter']<.6&&R[t+'Desc']<-2,t+' W stúpa, S klesá, po pustení drží výšku');
        c(R[t+'After4sKmh']<R[t+'FwdKmh']*0.35&&R[t+'SideAfter4sKmh']<12,t+' po pustení ↑ a ←/→ zastaví');}
    }
    return R;
  },!!process.env.MEASURE);
  console.log(JSON.stringify(out));
  const bad=errors.filter(e=>!/GPU stall|willReadFrequently|GL Driver/.test(e));
  if(bad.length)console.log('ERRORS',bad.join('\n').slice(0,1200));
  await browser.close();
  console.log('OK');
})().catch(e=>{console.error(e);process.exit(1);});
