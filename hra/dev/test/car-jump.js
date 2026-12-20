// Jedno auto na trati, rovnaká rovina, materiály, masky a riešič ako v hre.
const {open}=require('./run');
const assert=require('node:assert/strict');

function measure(){
  const g=window.__game, orig=g.physics, dt=1/60, rows=[];
  const Car=g.vehicles.find(v=>v.parked&&v.spec).constructor;
  const kerb=g.kerbs.pool[0], Body=kerb.constructor, Box=kerb.shapes[0].constructor;
  const V=kerb.position.constructor, Plane=g.world.groundBody.shapes[0].constructor;
  try {
    for(let id=0;id<11;id++){
      const w=g.physics=new orig.constructor({gravity:orig.gravity.clone(),solver:new orig.solver.constructor()});
      w.solver.iterations=orig.solver.iterations;
      for(const cm of orig.contactmaterials)w.addContactMaterial(cm);
      const ground=new Body({mass:0,material:g.pmat.ground,collisionFilterGroup:g.world.groundBody.collisionFilterGroup});
      ground.addShape(new Plane());
      ground.quaternion.setFromEuler(-Math.PI/2,0,0);
      ground.position.y=120;
      ground.userData={kind:'ground'};
      w.addBody(ground);
      const c=new Car(g.world.absX(0),g.world.absZ(0),0,false,id===10?'jeep':'sedan',id,id<9?id:-1);
      const b=c.body,rv=c.vehicle,local=new V();
      const step=()=>{c.fixedUpdate(dt);w.step(dt);};
      function run(test,speed,throttle,steer,angle=null,distance=16){
        const crash=test==='impact', drift=test==='drift'||test==='noCounter'||test==='fastDrift';
        let obstacle;
        if(angle!==null){
          const h=crash ? .65 : .45;
          obstacle=new Body({mass:0,material:crash?g.pmat.static:g.pmat.ground,
            collisionFilterGroup:kerb.collisionFilterGroup,collisionFilterMask:kerb.collisionFilterMask});
          obstacle.userData={kind:crash?'wall':'kerb'};
          obstacle.position.set(0,120+(crash?h:.125)-h/2,crash ? -8 : -distance);
          obstacle.quaternion.setFromEuler(0,angle,0);
          obstacle.addShape(new Box(new V(1000,h/2,crash ? .5 : 1.3)));
          if(!crash)obstacle.shapes[0].collisionFilterMask=kerb.shapes[0].collisionFilterMask;
          w.addBody(obstacle);
        }
        c.driver={};
        Object.assign(c.ctrl,{throttle:0,steer:0,handbrake:false});
        c.gear=1;c.steerVal=c.brakeHold=rv.settleTime=0;c.rearGrip=c.gripR;
        b.position.set(0,120+(c.spec?.base||.85)+.08,0);
        b.quaternion.setFromEuler(0,crash?Math.PI/2:0,0);
        b.velocity.setZero();b.angularVelocity.setZero();b.aabbNeedsUpdate=true;b.wakeUp();
        for(let i=0;i<90;i++)step();
        const height=b.position.y;
        b.velocity.z=-speed/3.6;
        Object.assign(c.ctrl,{throttle,steer,handbrake:drift});
        let turn=0,fastSlip=0,peakSlip=0,recovered=null,straight=false,angleDeg=0;
        let rise=0,vy=0,air=0,tilt=0,contacts=0,bumper=false,side=0,onKerb=0,dist=null;
        // Pol sekundy ručná, potom plyn. Kontru uvoľni pri vyrovnaní.
        for(let i=0;i<(drift?150:300);i++){
          if(drift&&i>=30){
            if(angleDeg<3)straight=true;
            c.ctrl.handbrake=false;
            c.ctrl.throttle=test==='fastDrift' ? .35 : 1;
            c.ctrl.steer=straight||test==='noCounter'?0:-steer;
          }
          if(test==='midBrake'&&i===45)c.ctrl.throttle=-1;
          step();
          const q=b.quaternion;
          rise=Math.max(rise,b.position.y-height);
          vy=Math.max(vy,b.velocity.y);
          tilt=Math.max(tilt,Math.acos(Math.max(-1,1-2*(q.x*q.x+q.z*q.z)))*180/Math.PI);
          contacts+=w.contacts.length;
          bumper ||= rv.settleTime>0;
          let supported=false;
          for(const wheel of rv.wheelInfos){
            const r=wheel.raycastResult;
            if(!r.body)continue;
            supported=true;
            if(!crash&&r.body===obstacle){
              onKerb++;
              if(r.hitNormalWorld.y<.5)side++;
            }
          }
          if(!supported)air++;
          b.vectorToLocalFrame(b.velocity,local);
          if(i<150)turn+=b.angularVelocity.y*dt*180/Math.PI;
          if(!drift&&b.velocity.length()>4){
            const slip=Math.abs(Math.atan2(local.x,-local.z))*180/Math.PI;
            peakSlip=Math.max(peakSlip,slip);
            if(b.velocity.length()>15)fastSlip=Math.max(fastSlip,slip);
          }
          if(drift){
            angleDeg=Math.atan2(-steer*local.x,-local.z)*180/Math.PI;
            peakSlip=Math.max(peakSlip,Math.abs(angleDeg));
            if(i>=30){
              if(Math.abs(angleDeg)<3&&Math.abs(b.angularVelocity.y)<.22)recovered ??= (i-29)*dt;
              else recovered=null;
            }
          }
          // S pri rýchlosti pod 1 m/s zaradí spiatočku.
          if(c.ctrl.throttle<0 && b.vectorToLocalFrame(b.velocity,local).z>=-1)c.ctrl.throttle=0;
          if(test==='brake'&&b.velocity.length()<1/3.6){dist=-b.position.z;break;}
        }
        rows.push({id,name:c.name,test,speed,rise,vy,tilt,air,contacts,bumper,side,onKerb,dist,fastSlip,peakSlip,recovered,steer,turn});
        if(obstacle)w.removeBody(obstacle);
      }
      for(const speed of [100,130,140,180,200]){
        run('brake',speed,-1,0);
        run('turn',speed,0,1);
        run('brakeTurn',speed,-1,-1);
        run('midBrake',speed,1,1);
        run('powerTurn',speed,1,1);
        run('kerbBrake',speed,-1,0,0);
        const angle=speed===100 ? .28 : 1.14;
        run('kerbTurn',speed,0,1,angle);
        if(angle>1)run('kerbTurnNear',speed,0,1,angle,11);
        run('kerbBrakeTurn',speed,-1,1,angle);
      }
      for(const speed of [30,50]){
        run('slowTurn',speed,0,1);
        run('slowTurn',speed,0,-1);
        run('brake',speed,-1,0);
      }
      for(const speed of [140,200])run('fastDrift',speed,0,1);
      for(const speed of [60,85,110]){
        run('drift',speed,0,1);
        run('drift',speed,0,-1);
        run('noCounter',speed,0,1);
      }
      // Bočný náraz do pevnej 65 cm bariéry, nie prejazd chodníkom.
      if(id===0)run('impact',120,0,0,0);
    }
    return rows;
  }finally{g.physics=orig;}
}

// Druhá kontrola cez bežnú slučku hry a mapovanie klávesov na letiskovej dráhe.
function driveRunway(){
  const g=window.__game;
  const c=g.vehicles.find(v=>v.parked&&v.spec?.id===0)||g.vehicles.find(v=>v.parked&&v.spec);
  const b=c.body,local=b.velocity.clone();
  function step(...keys){
    g.input.keys.clear();
    for(const key of keys)g.input.keys.add(key);
    g.frame(1/60);
    g.input.endFrame();
    b.vectorToLocalFrame(b.velocity,local);
    return Math.atan2(-local.x,-local.z)*180/Math.PI;
  }
  g.enterVehicle(c);
  b.position.set(g.world.localX(-1100),c.spec.base+.08,g.world.localZ(180));
  b.quaternion.setFromEuler(0,-Math.PI/2,0);
  b.velocity.setZero();b.angularVelocity.setZero();b.aabbNeedsUpdate=true;b.wakeUp();
  c.syncPrev();
  for(let i=0;i<90;i++)step();
  b.velocity.x=85/3.6;
  const height=b.position.y;
  let angle=0,peak=0,rise=0;
  for(let i=0;i<30;i++)angle=step('KeyD','Space');
  if(!c.ctrl.handbrake||c.ctrl.steer!==1)throw Error('Chýba vstup ručnej brzdy alebo riadenia');
  let caught=false;
  for(let i=0;i<90;i++){
    if(angle<3)caught=true;
    angle=caught?step('KeyW'):step('KeyW','KeyA');
    peak=Math.max(peak,Math.abs(angle));
    rise=Math.max(rise,b.position.y-height);
  }
  g.input.keys.clear();
  return {car:c.name,peak,angle,rise,kmh:b.velocity.length()*3.6};
}

(async()=>{
  const {browser,page,errors}=await open({w:+process.env.VW||800,h:+process.env.VH||450});
  try{
    page.setDefaultTimeout(180000);
    await page.waitForFunction(()=>window.__game?.loadedUI);
    await page.evaluate(()=>window.__game.testMode=true);
    await page.click('#startbtn');
    const rows=await page.evaluate(measure);
    if(process.env.RESULTS)require('node:fs').writeFileSync(process.env.RESULTS,JSON.stringify(rows));
    for(const test of new Set(rows.map(r=>r.test))){
      const group=rows.filter(r=>r.test===test);
      const max=k=>+Math.max(...group.map(r=>r[k])).toFixed(4);
      console.log(test,{rise:max('rise'),vy:max('vy'),air:max('air'),tilt:max('tilt'),side:max('side')});
    }
    const brakes=rows.filter(r=>r.test==='brake'&&r.speed===100);
    console.table(brakes.map(r=>({name:r.name,metres:r.dist?.toFixed(2)})));
    for(const r of rows){
      const label=JSON.stringify(r);
      if(r.test==='impact'){assert(r.contacts&&r.tilt>90,label);continue;}
      assert(r.rise<.20&&r.vy<1.2&&r.tilt<15&&!r.bumper&&!r.side,label);
      if(r.test.startsWith('kerb'))assert(r.onKerb>0&&r.air<=9,label);
      else assert(!r.air&&!r.contacts,label);
      if(['brakeTurn','midBrake','turn','powerTurn'].includes(r.test))assert(r.fastSlip<4,label);
      if(r.test==='powerTurn')assert(Math.abs(r.turn)>25,label);
      if(r.test==='slowTurn')assert(-r.steer*r.turn>(r.speed===30?120:155),label);
      if(r.test==='fastDrift')assert(r.peakSlip>8&&r.peakSlip<40&&r.recovered>0&&r.recovered<1,label);
      if(r.test==='drift'){
        assert(r.peakSlip>4&&r.peakSlip<40&&r.recovered>0&&r.recovered<1.2,label);
        const control=rows.find(x=>x.id===r.id&&x.speed===r.speed&&x.test==='noCounter');
        assert(r.peakSlip<control.peakSlip,label);
      }
    }
    for(const r of brakes)assert(r.dist>21&&r.dist<23.5,JSON.stringify(r));
    const runway=await page.evaluate(driveRunway);
    console.log('Drift na dráhe',runway);
    assert(runway.peak>5&&runway.peak<40&&Math.abs(runway.angle)<3&&runway.rise<.1&&runway.kmh>55);
    assert(!errors.some(x=>/pageerror|shader error/i.test(x)));
    console.log(rows.length+' jázd OK');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
