// Jazda a streľba tanku: bočný sklz, dobeh, svah, medzerník / ľavé tlačidlo / periskop.
// Spustiť z dev: node test/tank-handling.js   (MEASURE=1 len vypíše čísla bez kontrol, napr. pred zmenou)
const {open}=require('./run');
process.env.INIT="localStorage.setItem('zakladna_kobalt_nastavenia4',JSON.stringify({profile:'low',autoQ:false}))";
const SHOTS=process.env.SHOTS||'';
(async()=>{
  const {browser,page,errors}=await open({w:+(process.env.SW||1000),h:+(process.env.SH||560),dpr:1});
  await page.evaluate(()=>window.__game.testMode=true);
  await page.click('#startbtn');
  const m=await page.evaluate((measureOnly)=>{
    const g=window.__game,p=g.player,i=g.input,dt=1/60,P=g.physics;
    const tank=g.vehicles.find(v=>v.type==='tank'&&v.respawnable);
    const step=(n=1,...keys)=>{for(let k=0;k<n;k++){for(const c of keys)i.keys.add(c);g.frame(dt);i.endFrame();}i.keys.clear();};
    i.locked=true;
    const place=()=>{const b=tank.body;b.position.set(g.world.localX(-1000),1.0,g.world.localZ(180));b.quaternion.setFromEuler(0,Math.PI/2,0);
      b.velocity.setZero();b.angularVelocity.setZero();b.aabbNeedsUpdate=true;b.wakeUp();tank.syncPrev();tank.trackL=tank.trackR=0;step(90);};
    g.enterVehicle(tank);g.god=true;place();
    const vec=(x,y,z)=>new tank.body.position.constructor(x,y,z);
    const axes=()=>{const q=tank.body.quaternion;return{f:q.vmult(vec(0,0,-1)),r:q.vmult(vec(1,0,0)),u:q.vmult(vec(0,1,0))};};
    const hs=()=>Math.hypot(tank.body.velocity.x,tank.body.velocity.z);
    const out={};
    // rozjazd a maximálna rýchlosť
    let t30=null;for(let k=0;k<60*12;k++){step(1,'KeyW');if(t30===null&&hs()>30/3.6)t30=(k+1)*dt;}
    out.t0to30=t30&&+t30.toFixed(2);out.vmax=+(hs()*3.6).toFixed(1);
    // dobeh po pustení plynu
    {const p0=tank.body.position.clone();let t=0;while(hs()>0.3&&t<20){step(1);t+=dt;}
      out.coastTime=+t.toFixed(2);out.coastDist=+tank.body.position.vsub(p0).length().toFixed(1);}
    // zatáčanie v plnom plyne: bočná rýchlosť ťažiska voči smeru pásov
    place();step(60*6,'KeyW');
    {let maxL=0,sumL=0,sumV=0,yaw=0;for(let k=0;k<60*4;k++){step(1,'KeyW','KeyD');const {f,r,u}=axes(),v=tank.body.velocity;const vl=Math.abs(v.dot(r));maxL=Math.max(maxL,vl);sumL+=vl;sumV+=Math.abs(v.dot(f));yaw+=Math.abs(tank.body.angularVelocity.dot(u))*dt;}
      out.turnLatMax=+maxL.toFixed(2);out.turnSlipPct=+(100*sumL/Math.max(1e-3,sumV)).toFixed(1);out.turnDeg4s=Math.round(yaw*180/Math.PI);out.turnSpeed=+(hs()*3.6).toFixed(1);}
    // po pustení: koľko sa ešte pootočí a odkĺže do strany
    {let yaw=0,lat=0;for(let k=0;k<60*3;k++){step(1);const {r,u}=axes();yaw+=Math.abs(tank.body.angularVelocity.dot(u))*dt;lat+=Math.abs(tank.body.velocity.dot(r))*dt;}out.afterTurnDeg=+(yaw*180/Math.PI).toFixed(1);out.afterTurnLatM=+lat.toFixed(2);}
    // otáčanie na mieste
    place();{const p0=tank.body.position.clone();let yaw=0;for(let k=0;k<60*4;k++){step(1,'KeyD');yaw+=Math.abs(tank.body.angularVelocity.dot(axes().u))*dt;}
      out.pivotDeg4s=Math.round(yaw*180/Math.PI);out.pivotDrift=+tank.body.position.vsub(p0).length().toFixed(2);
      let after=0;for(let k=0;k<60*2;k++){step(1);after+=Math.abs(tank.body.angularVelocity.dot(axes().u))*dt;}out.pivotAfterDeg=+(after*180/Math.PI).toFixed(1);}
    // svah 20° (naklonená gravitácia): tank stojí bez plynu, bokom aj čelom
    const G=P.gravity.clone();
    for(const [name,side] of [['slopeFwd',0],['slopeSide',1]]){
      place();const {f,r}=axes(),d=side?r:f,a=20*Math.PI/180;
      P.gravity.set(d.x*9.81*Math.sin(a),-9.81*Math.cos(a),d.z*9.81*Math.sin(a));
      const p0=tank.body.position.clone();step(60*5);out[name]=+tank.body.position.vsub(p0).length().toFixed(2);P.gravity.copy(G);
    }
    place();
    // streľba: medzerník, ľavé tlačidlo, periskop (pravé tlačidlo)
    const shots=[],spawn=g.projectiles.spawn;
    g.projectiles.spawn=function(...a){const r=spawn.apply(this,a);shots.push({kind:r.kind,dir:r.vel.clone().normalize(),pos:r.pos.clone(),ref:r});return r;};
    const cnt=k=>shots.filter(s=>s.kind===k).length;
    tank.weaponIndex=1;tank.reload=0;
    const pressKey=()=>{i.keys.add('Space');g.frame(dt);i.endFrame();i.keys.clear();g.frame(dt);i.endFrame();};
    const pressBtn=(b)=>{i.mouse[b]=true;i.mouseHits[b]=true;g.frame(dt);i.endFrame();i.mouse[b]=false;g.frame(dt);i.endFrame();};
    pressKey();out.space=cnt('shell');step(200);
    pressBtn(0);out.lmb=cnt('shell')-out.space;step(200);
    tank.weaponIndex=0;const b0=cnt('bullet');i.mouse[0]=true;step(20);i.mouse[0]=false;step(2);out.lmbMg=cnt('bullet')-b0;tank.weaponIndex=1;step(200);
    // periskop: podrž pravé tlačidlo, zamier, vystreľ
    i.mouse[2]=true;step(50);
    out.scopeOn=!!g.cameraRig.scope;out.scopeFov=+g.camera.fov.toFixed(1);
    i.dx=40;step(1);i.dx=0;g.cameraRig.pitch=-0.014;step(150);
    const aim=g.cameraRig.aimPoint.clone(),cam=g.camera.position.clone();
    const before=cnt('shell');i.keys.add('Space');step(1);i.keys.clear();step(1);
    const s=shots.filter(s=>s.kind==='shell').slice(-1)[0];
    out.scopeShot=cnt('shell')-before;
    if(s){const want=aim.clone().sub(s.pos).normalize();out.scopeAimErrDeg=+(Math.acos(Math.min(1,want.dot(s.dir)))*180/Math.PI).toFixed(2);
      const hp=s.dir.clone();hp.y=0;const wp=want.clone();wp.y=0;out.scopeYawErrDeg=+(Math.acos(Math.min(1,hp.normalize().dot(wp.normalize())))*180/Math.PI).toFixed(2);
      // dopad granátu: sleduj strelu, kým nezanikne
      let last=s.ref.pos.clone(),prev=last.clone();for(let k=0;k<900&&g.projectiles.list.includes(s.ref);k++){prev.copy(last);last.copy(s.ref.pos);step(1);}
      {const v=s.ref.vel.clone().normalize();const t=Math.max(0,aim.clone().sub(last).dot(v));last.addScaledVector(v,t);} // posledný úsek (zásah nastane medzi snímkami)
      out.aimDist=Math.round(aim.distanceTo(s.pos));out.scopeMissM=+last.distanceTo(aim).toFixed(1);}
    i.mouse[2]=false;step(40);out.scopeOff=!g.cameraRig.scope;out.fovAfter=+g.camera.fov.toFixed(1);
    if(!measureOnly){
      const c=(ok,n)=>{if(!ok)throw Error(n+' '+JSON.stringify(out));};
      c(out.turnSlipPct<4&&out.turnLatMax<0.6,'bočný sklz pri zatáčaní');
      c(out.coastTime<4&&out.coastDist<32,'dobeh po pustení plynu');
      c(out.afterTurnDeg<6,'dotáčanie po pustení');
      c(out.pivotDrift<0.6&&out.pivotDeg4s>60&&out.pivotAfterDeg<8,'otáčanie na mieste');
      c(out.slopeFwd<0.15&&out.slopeSide<0.15,'svah');
      c(out.vmax>58&&out.vmax<72&&out.t0to30>1.8&&out.t0to30<3.2,'zrýchlenie tanku');
      c(out.space===1&&out.lmb===1&&out.lmbMg>=2,'streľba medzerník / ľavé tlačidlo');
      c(out.scopeOn&&out.scopeFov<30&&out.scopeShot===1&&out.scopeYawErrDeg<0.5&&out.scopeMissM<Math.max(3,out.aimDist*0.01)&&out.scopeOff&&out.fovAfter>60,'periskop');
    }
    return out;
  },!!process.env.MEASURE);
  console.log(JSON.stringify(m));
  if(SHOTS){
    // zábery: bežná kamera a periskop
    await page.evaluate(()=>{const g=window.__game,i=g.input;i.mouse[2]=false;if(g.setTimeRaw)g.setTimeRaw(13);g.cameraRig.pitch=-0.22;for(let k=0;k<40;k++){g.frame(1/60);i.endFrame();}g.render();});
    await page.screenshot({path:SHOTS+'tank_kamera.jpg',type:'jpeg',quality:85});
    await page.evaluate(()=>{const g=window.__game,i=g.input;i.mouse[2]=true;g.cameraRig.pitch=-0.01;for(let k=0;k<90;k++){g.frame(1/60);i.endFrame();}g.render();});
    await page.screenshot({path:SHOTS+'tank_periskop.jpg',type:'jpeg',quality:85});
  }
  const bad=errors.filter(e=>!/GPU stall|willReadFrequently|GL Driver/.test(e));
  if(bad.length)console.log('ERRORS',bad.join('\n').slice(0,1500));
  await browser.close();
  console.log('OK');
})().catch(e=>{console.error(e);process.exit(1);});
