const {open}=require('./run');
const assert=require('node:assert/strict');
process.env.INIT="localStorage.setItem('zakladna_kobalt_nastavenia4',JSON.stringify({profile:'low',autoQ:false}))";
process.env.INIT+=';let seed=12345;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);';
(async()=>{
  const {browser,page,errors}=await open({w:+process.env.VW||480,h:+process.env.VH||270});
  try {
    page.setDefaultTimeout(180000);
    await page.evaluate(()=>{window.g=window.__game;g.testMode=true;});
    await page.fill('#nick','Miro');
    await page.click('#startbtn');
    await page.waitForFunction(()=>g.started);
    const result=await page.evaluate(()=>{
      for(let i=0;i<60;i++){g.frame(1/60);g.input.endFrame();}
      if(g.trafficMgr) for(let i=0;i<120 && g.trafficMgr.list.length<8;i++)g.trafficMgr.spawn();
      g.render();
      const parked=g.vehicles.filter(v=>v.parked&&v.spec);
      const moving=g.vehicles.filter(v=>v.traffic&&v.spec);
      // Príchod, nastúpenie a odchod vzdialeného hráča bez pridania fyziky.
      const bodies=g.physics.bodies.length;
      const p=g.player.body.position;
      const state={n:'Test',p:[g.world.absX(p.x)+2,p.y,g.world.absZ(p.z)],look:0};
      const peer={kind:'viewer',peer:'test-peer',presence:state};
      const send=()=>{
        g.mpPeers({peers:[peer],left:[]});
        g.mpTick(1/60);
        g.shadowTick();
      };
      g.shadowTick();
      const {chr,veh}=g.contactShadows,foot=chr.count,vehicles=veh.count;
      send();
      if(chr.count!==foot+1)throw Error('Chýba tieň hráča');
      state.v={t:'car',r:'sedan',m:0,c:0,q:[0,0,0,1]};
      send();
      if(veh.count!==vehicles+1||chr.count!==foot)throw Error('Chýba tieň vozidla');
      g.mpPeers({peers:[],left:[peer]});
      g.shadowTick();
      if(veh.count!==vehicles||g.physics.bodies.length!==bodies)throw Error('Odpojenie hráča');
      const Car=parked[0].constructor;
      const world=g.physics;
      // Oddelená rovná trať bez kolízií s mestom alebo premávkou.
      g.physics=new world.constructor({gravity:world.gravity.clone()});
      const cars=Array.from({length:9},(_,id)=>new Car(g.world.absX(id*6),g.world.absZ(0),0,false,'sedan',id,id));
      const body=cars[0].body;
      const ground=new body.constructor({mass:0});
      ground.addShape(new body.shapes[0].constructor(new body.position.constructor(100,.5,5000)));
      for(const c of cars)c.body.position.y+=120;
      ground.position.y=119.5;g.physics.addBody(ground);
      const run=()=>{for(const c of cars)c.fixedUpdate(1/60);g.physics.step(1/60);};
      for(let i=0;i<60;i++)run();
      const times=cars.map(()=>0);
      for(const c of cars){c.driver={};c.ctrl.throttle=1;}
      for(let i=1;i<=540;i++){
        run();
        cars.forEach((c,j)=>{if(!times[j]&&-c.body.velocity.z>=100/3.6)times[j]=i/60;});
      }
      for(const c of cars){c.ctrl.throttle=-1;c.body.velocity.set(0,0,-100/3.6);}
      // Pri držaní S auto po zastavení automaticky cúva. Odmeraj rýchlosť
      // po sekunde brzdenia a pred zmenou smeru otestuj aj zatáčanie.
      for(let i=0;i<60;i++)run();
      const rows=cars.map((c,j)=>[c.name,c.spec.sprint,+times[j].toFixed(2),+(-c.body.velocity.z*3.6).toFixed(1),c.wheelMeshes.every(w=>w.children.length>0)]);
      for(const c of cars)c.ctrl.steer=.55;
      for(let i=0;i<15;i++)run();
      const turning=cars.every(c=>Math.abs(c.body.angularVelocity.y)>.01);
      g.physics=world;
      return {ai:!!g.trafficMgr,turning,colors:new Set(parked.map(c=>c.paint.color.getHex())).size,parked:parked.map(c=>c.spec.id),moving:moving.map(c=>c.spec.id),rows};
    });
    console.log(result);
    assert(result.turning&&result.colors>1&&result.parked.length);
    assert.equal(result.moving.length>0,result.ai);
    for(const [name,target,time,after,wheels] of result.rows){
      assert(wheels&&Math.abs(time-target)<.65&&after>25&&after<45,name);
    }
    assert(!errors.some(x=>/pageerror|shader error/i.test(x)));
  } finally {
    console.log(errors.slice(0,5).map(x=>x.slice(0,400)));
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exit(1);});
