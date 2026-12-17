const {open}=require('./run');
const assert=require('node:assert/strict');
process.env.INIT="localStorage.setItem('zakladna_kobalt_nastavenia4',JSON.stringify({profile:'low',autoQ:false}))";
(async()=>{
  const {browser,page,errors}=await open({w:480,h:270});
  try {
    page.setDefaultTimeout(180000);
    await page.evaluate(()=>{window.g=window.__game;g.testMode=true;});
    await page.fill('#nick','Miro');
    await page.click('#startbtn');
    await page.waitForFunction(()=>g.started);
    const result=await page.evaluate(()=>{
      for(let i=0;i<60;i++){g.frame(1/60);g.input.endFrame();}
      for(let i=0;i<120 && g.trafficMgr.list.length<8;i++)g.trafficMgr.spawn();
      g.render();
      const parked=g.vehicles.filter(v=>v.parked&&v.spec);
      const moving=g.trafficMgr.list.map(t=>t.v).filter(v=>v.spec);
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
      for(let i=0;i<120;i++)run();
      const rows=cars.map((c,j)=>[c.name,c.spec.sprint,+times[j].toFixed(2),+(-c.body.velocity.z*3.6).toFixed(1),c.wheelMeshes.every(w=>w.children.length>0)]);
      for(const c of cars)c.ctrl.steer=.55;
      for(let i=0;i<15;i++)run();
      const turning=cars.every(c=>Math.abs(c.body.angularVelocity.y)>.01);
      g.physics=world;
      return {turning,colors:new Set(parked.map(c=>c.paint.color.getHex())).size,parked:parked.map(c=>c.spec.id),moving:moving.map(c=>c.spec.id),rows};
    });
    console.log(result);
    assert(result.turning&&result.colors>1&&result.parked.length&&result.moving.length);
    for(const [name,target,time,after,wheels] of result.rows){
      assert(wheels&&Math.abs(time-target)<.65&&after>0&&after<55,name);
    }
    assert(!errors.some(x=>/pageerror|shader error/i.test(x)));
  } finally {
    console.log(errors.slice(0,5).map(x=>x.slice(0,400)));
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exit(1);});
