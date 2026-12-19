// Meranie v izolovanom svete s rovnakým kontaktom a mierkou ako v meste.
const {open}=require('./run');
const assert=require('node:assert/strict');
(async()=>{
  const {browser,page,errors}=await open({w:800,h:450});
  try {
    await page.evaluate(()=>window.__game.testMode=true);
    await page.click('#startbtn');
    const data=await page.evaluate(()=>{
      const g=window.__game, orig=g.physics, dt=1/60;
      const Car=g.vehicles.find(v=>v.parked&&v.spec).constructor;
      // Verejná cesta pred presunutou bránou, zhodne s testom city-route.js.
      const [x,z]=[-3486,-107], route=g.nav.route(x,z,-1440,180);
      if(!route?.length)throw Error('Chýba trasa zo stanice k bráne letiska');
      let distance=0;
      for(let i=2;i<route.length;i+=2)distance+=Math.hypot(route[i]-route[i-2],route[i+1]-route[i-1]);
      const kerb=g.kerbs.pool[0],Body=kerb.constructor,Box=kerb.shapes[0].constructor,V=kerb.position.constructor;
      // AS pri pergole. Jeden lúč nad ostrovčekom a druhý nad cestou
      // vo vnútri bývalého obdĺžnikového kolízneho obalu.
      const islands=g.station.bodies.filter(b=>b.userData.kind==='kerb');
      const overIsland=(s,d)=>{
        const [ax,az]=g.station.B.W(s,d);
        const a=new V(g.world.localX(ax),.4,g.world.localZ(az)),b=a.clone();
        b.y=-.1;
        let found=false;
        orig.raycastAll(a,b,{},hit=>{if(islands.includes(hit.body))found=true;});
        return found;
      };
      const station=[islands.length,overIsland(-10,16),overIsland(-10,24)];
      const w=g.physics=new orig.constructor({gravity:orig.gravity.clone(),solver:new orig.solver.constructor()});
      w.solver.iterations=orig.solver.iterations;
      for(const cm of orig.contactmaterials)w.addContactMaterial(cm);
      function box(y,z,h,d,kind){
        const b=new Body({mass:0,material:kind==='wall'?g.pmat.static:g.pmat.ground,
          collisionFilterGroup:kind==='ground'?1:kerb.collisionFilterGroup,
          collisionFilterMask:kind==='kerb'?kerb.collisionFilterMask:63});
        b.userData={kind};b.position.set(0,120+y-h/2,z);
        b.addShape(new Box(new V(100,h/2,d/2)));w.addBody(b);
        if(kind==='kerb')b.shapes[0].collisionFilterMask=kerb.shapes[0].collisionFilterMask;
        return b;
      }
      box(0,0,1,4000,'ground');
      const cars=Array.from({length:9},(_,id)=>new Car(g.world.absX(id*9),g.world.absZ(0),0,false,'sedan',id,id));
      function step(){for(const c of cars)c.fixedUpdate(dt);w.step(dt);}
      function start(speed,throttle=0){
        cars.forEach((c,i)=>{
          const b=c.body;
          c.driver={};c.ctrl.throttle=0;c.ctrl.handbrake=false;c.gear=1;
          b.position.set(i*9,120+c.spec.base+.08,0);b.quaternion.setFromEuler(0,0,0);
          b.velocity.setZero();b.angularVelocity.setZero();b.aabbNeedsUpdate=true;b.wakeUp();
        });
        for(let i=0;i<90;i++)step();
        for(const c of cars){c.ctrl.throttle=throttle;c.body.velocity.z=-speed;}
      }
      const speeds=()=>cars.map(c=>+(-c.body.velocity.z*3.6).toFixed(2));
      start(50/3.6);
      const coast=[];
      for(let i=1;i<=1200;i++){step();if(i%300===0)coast.push(speeds());}
      start(-5);
      for(let i=0;i<600;i++)step();
      const reverse=speeds();
      function hit(kind,height,speed,throttle){
        const obstacle=box(height,-10,Math.max(.45,height),kind==='kerb'?2.6:1,kind);
        start(speed,throttle);
        const initial=cars.map(c=>c.body.position.y);
        let rise=0,tilt=0,passed=0,contact=0,onKerb=0;
        for(let i=0;i<125;i++){
          step();
          for(const eq of w.contacts)if(eq.bi===obstacle||eq.bj===obstacle)contact++;
          cars.forEach((c,j)=>{
            const b=c.body,q=b.quaternion;
            rise=Math.max(rise,b.position.y-initial[j]);
            tilt=Math.max(tilt,Math.acos(Math.max(-1,1-2*(q.x*q.x+q.z*q.z)))*180/Math.PI);
            if(c.vehicle.wheelInfos.some(v=>v.raycastResult.body===obstacle))onKerb++;
          });
        }
        passed=cars.filter(c=>c.body.position.z<-13).length;
        w.removeBody(obstacle);
        return {kind,height,speed,passed,contact,onKerb,rise:+rise.toFixed(3),tilt:+tilt.toFixed(1)};
      }
      const hits=[hit('kerb',.125,12,1),hit('kerb',.15,22,1),hit('wall',4,35,0),hit('wall',.55,28,0),hit('wall',.55,45,0),hit('wall',.35,30,0)];
      // Čelný kontakt s iným autom. Prvé auto narazí do druhého,
      // ktoré stojí v jeho jazdnej dráhe. Po náraze musia zostať na kolesách.
      start(0);
      const a=cars[0].body,b=cars[1].body;
      b.position.set(a.position.x,b.position.y,-12);
      b.aabbNeedsUpdate=true;
      a.velocity.z=-32;
      const ay=a.position.y,by=b.position.y;
      let touches=0,rise=0;
      a.addEventListener('collide',e=>{if(e.body===b)touches++;});
      for(let i=0;i<120;i++){
        step();
        rise=Math.max(rise,a.position.y-ay,b.position.y-by);
      }
      const pair={touches,rise:+rise.toFixed(3)};
      g.physics=orig;
      return {station,distance,coast,reverse,hits,pair};
    });
    console.log(JSON.stringify(data));
    if(process.env.BASELINE)return;
    assert(data.pair.touches>0 && data.pair.rise<.2);
    assert.deepEqual(data.station,[3,true,false]);
    for(const [i,s] of data.coast.entries())assert(s.every(v=>v>=-.1&&v<=(i===0?43:i===1?32:i===2?18:1)));
    assert(data.reverse.every(v=>Math.abs(v)<.2));
    for(const h of data.hits){
      if(h.kind==='kerb')assert(h.passed===9&&h.onKerb>0&&!h.contact);
      else assert(h.passed===0&&h.contact>0);
      assert(h.rise<.25&&h.tilt<15);
    }
    assert(!errors.some(x=>/pageerror|shader error/i.test(x)));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
