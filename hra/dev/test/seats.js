const assert=require('node:assert/strict');
const {open}=require('./run');
const WS=require('../../server/node_modules/ws');
const {once}=require('node:events');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const {browser,page,errors}=await open({w:800,h:450});
  const sockets=[],origin=new URL(process.env.GAME_URL).origin;
  try{
    page.setDefaultTimeout(180000);
    await page.waitForFunction(()=>window.__game?.loadedUI);
    await page.evaluate(()=>{window.g=window.__game;g.testMode=true;});
    await page.click('#startbtn');
    page.setDefaultTimeout(12000);
    await page.waitForFunction(()=>g.started&&window.__dbg.MP.me);
    const {key,p}=await page.evaluate(()=>{
      const car=g.vehicles.find(v=>v.parked&&v.spec&&!v.destroyed);
      const b=g.player.body;
      b.position.copy(car.body.position);b.position.x+=1.75;b.position.y=1;
      g.player.syncPrev();g.player.renderPos.copy(b.position);g.mpSend(1);
      window.step=(key,count=1)=>{
        if(key)g.input.hits.add(key);
        for(let i=0;i<count;i++){g.frame(1/60);g.input.endFrame();}
      };
      return {key:Math.round(car.spawn.ax*100)+':'+Math.round(car.spawn.az*100),
        p:[g.world.absX(car.body.position.x),car.body.position.y,g.world.absZ(car.body.position.z)]};
    });
    const v={t:'car',r:'sedan',m:2,c:3,q:[0,0,0,1],ride:5,key,vel:[0,0,0]};
    async function join(){
      const ws=new WS(origin.replace('http','ws')+'/room',{origin});
      sockets.push(ws);
      await once(ws,'message');
      ws.on('message',data=>{if(JSON.parse(data).ping)ws.send('pong');});
      const result=new Promise(resolve=>ws.on('message',data=>{
        const msg=JSON.parse(data);
        if(msg.seat)resolve(msg.seat);
      }));
      ws.send(JSON.stringify({p,w:'fist',hp:100}));
      ws.send(JSON.stringify({seat:{action:'join',key,pose:{p,v}}}));
      return result;
    }
    assert.equal((await join()).index,0);
    await page.waitForFunction(()=>[...__dbg.MP.peers.values()].some(r=>r.veh?.key));
    await page.evaluate(()=>step('KeyF'));

    await page.waitForFunction(()=>g.player.inVehicle?.passenger);
    console.log('passenger OK');
    assert.equal((await join()).index,2);
    assert.equal((await join()).index,3);
    assert.equal((await join()).index,4);
    assert.equal((await join()).reason,'full');
    await page.waitForFunction(()=>g.player.inVehicle.occupants===5);
    await sleep(100);
    sockets[0].send(JSON.stringify({p:[p[0],p[1],p[2]+12],v}));
    await sleep(250);
    const result=await page.evaluate(()=>{
      const car=g.player.inVehicle;
      g.input.keys.add('KeyW');step('KeyV',30);g.input.keys.clear();
      return {z:g.world.absZ(car.body.position.z),camera:g.cameraRig.mode,
        throttle:car.ctrl.throttle,physics:!!car.body.world,local:g.vehicles.includes(car)};
    });
    console.log(result);
    assert(Math.abs(result.z-p[2]-12)<.1);
    assert.equal(result.camera,'chase');
    assert(!result.throttle&&!result.physics&&!result.local);
    sockets[0].close();
    await page.waitForFunction(()=>g.player.inVehicle?.driver===g.player);
    const promoted=await page.evaluate(()=>{
      g.input.keys.add('KeyW');step('KeyV',5);g.input.keys.clear();
      const v=g.player.inVehicle;
      return [v.ctrl.throttle,g.cameraRig.mode,v.body.world===g.physics,v.occupants];
    });
    console.log('promoted',promoted);
    assert(promoted[0]>0);assert.deepEqual(promoted.slice(1),['chase',true,4]);
    await page.evaluate(()=>step('KeyF'));
    assert(await page.evaluate(()=>!g.player.inVehicle&&g.player.body.world===g.physics));
    console.log('exit OK');
    await sleep(250);
    await page.evaluate(()=>{
      const car=g.vehicles.find(v=>v.parked&&!v.destroyed&&v.spec);
      const b=g.player.body;
      b.position.copy(car.body.position);b.position.z+=1.3;
      g.player.syncPrev();g.player.renderPos.copy(b.position);
      g.mpSend(1);
    });
    await sleep(150);
    await page.evaluate(()=>step('KeyF'));
    await page.waitForFunction(()=>g.player.inVehicle?.seated);
    assert(await page.evaluate(()=>{
      step('KeyV',2);
      const v=g.player.inVehicle;
      return v.driver===g.player&&v.occupants===1&&g.cameraRig.mode==='chase';
    }));
    console.log('first driver OK');
    assert.deepEqual(errors.filter(e=>e.startsWith('pageerror')),[]);
  }finally{
    console.log(errors.filter(e=>e.startsWith('pageerror')).slice(0,3));
    for(const ws of sockets)ws.close();
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
