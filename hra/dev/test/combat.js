// GAME_URL musí smerovať na lokálnu multiplayerovú miestnosť.
const assert=require('node:assert/strict');
const {open}=require('./run');
const WS=require('../../server/node_modules/ws');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const {browser,page,errors}=await open({w:800,h:600});
  const origin=new URL(process.env.GAME_URL).origin;
  let bot;
  try{
    page.setDefaultTimeout(180000);
    await page.waitForFunction(()=>window.__game?.loadedUI);
    await page.evaluate(()=>{window.g=window.__game;g.testMode=true;});
    await page.click('#startbtn');
    await page.waitForFunction(()=>g.started&&window.__dbg.MP.me);
    const me=await page.evaluate(()=>{
      const p=g.player;
      p.wi=p.weapons.findIndex(w=>w.key==='rifle');
      p.body.position.y=100;
      p.renderPos.copy(p.body.position);
      g.mpSend(1);
      return {id:__dbg.MP.me,x:g.world.absX(p.renderPos.x),z:g.world.absZ(p.renderPos.z)};
    });
    bot=new WS(origin.replace('http','ws')+'/room?n=Tester',{origin});
    const messages=[];
    bot.on('message',d=>{
      const m=JSON.parse(d);
      if(m.ping)bot.send('pong');
      if(!m.players)messages.push(m);
    });
    await new Promise(resolve=>bot.once('open',resolve));
    const send=(x,z,v)=>bot.send(JSON.stringify({n:'Tester',w:'rifle',p:[x,100,z],v,hp:100}));
    send(me.x,me.z-6);
    await page.waitForFunction(()=>__dbg.MP.peers.size===1);
    const shot=async(dx,dy)=>page.evaluate(([dx,dy])=>{
      const remote=[...__dbg.MP.peers.values()][0];
      remote.update(.1);
      const p=g.player,start=p.renderPos.clone();
      start.x+=dx;start.y+=dy;
      g.projectiles.spawn('bullet',start,new __dbg.THREE.Vector3(0,0,-850),
        {team:'player',owner:p,ownerChar:p,damage:28});
      g.projectiles.update(1/60);
    },[dx,dy]);
    await shot(.9,.2);await sleep(150);
    assert(!messages.some(m=>m.wound));
    await shot(0,.25);await sleep(180);
    await shot(0,.73);await sleep(180);
    console.log('hits',messages);
    assert.deepEqual(messages.filter(m=>m.wound).map(m=>m.wound.damage),[28,70]);
    // Skutočná herná zbraň s vypnutým rozptylom pre opakovateľný test.
    await page.evaluate(()=>{
      const p=g.player;
      p.model.root.position.copy(p.renderPos);p.model.root.position.y-=.9;
      p.weapon.bloom=p.weapon.spread=p.weapon.aimSpread=0;
      g.camera.position.copy(p.renderPos);g.camera.position.y+=.25;
      g.camera.quaternion.identity();g.camera.updateMatrixWorld(true);
      p.fire();g.projectiles.update(1/60);
    });
    await sleep(180);
    assert.equal(messages.filter(m=>m.wound).length,3);
    await page.evaluate(()=>{
      const body=g.vehicles.find(v=>v.type==='car'&&v.body.world).body;
      body.position.copy(g.player.body.position);body.position.z-=3;body.position.y+=.35;
      body.quaternion.set(0,0,0,1);body.aabbNeedsUpdate=true;g.physics.broadphase.dirty=true;
    });
    await shot(0,.25);await sleep(180);
    assert.equal(messages.filter(m=>m.wound).length,3,'kryt musí zastaviť strelu');
    console.log('fire and cover OK');
    for(let i=0;i<3;i++){
      bot.send(JSON.stringify({shot:{id:i,w:'rifle',origin:[me.x,100.73,me.z-6],dir:[0,0,1]}}));
      bot.send(JSON.stringify({strike:{id:i,to:me.id,at:[me.x,100.73,me.z],w:'rifle',veh:false}}));
      await sleep(130);
    }
    assert(await page.evaluate(()=>g.player.dead));
    console.log('death OK');
    const drive=async(z,speed)=>page.evaluate(([z,speed])=>{
      if(!g.player.inVehicle){
        g.respawnPlayer();
        const car=g.vehicles.find(v=>v.type==='car'&&!v.destroyed);
        g.enterVehicle(car);
      }
      const v=g.player.inVehicle,b=v.body;
      b.position.set(g.world.localX(-2000),100,g.world.localZ(z));
      b.quaternion.set(0,0,0,1);b.velocity.set(0,0,speed);
      v.syncPrev();v.interpolate(1);g.mpSend(1);
    },[z,speed]);
    const vehicle={t:'car',r:'jeep',q:[0,0,0,1],ride:1,vel:[0,0,0]};
    await drive(108,-6);send(-2000,100,vehicle);await sleep(250);
    await drive(104,-6);await sleep(230);
    const speed=await page.evaluate(()=>g.player.inVehicle.body.velocity.z);
    console.log('slow collision',speed);
    assert(speed>-6&&speed<2);
    await drive(110,-40);send(-2000,100,vehicle);await sleep(260);
    await drive(103,-40);await sleep(250);
    assert(messages.some(m=>m.impact?.blast));
    assert(await page.evaluate(()=>g.player.dead&&!g.player.inVehicle));
    console.log('crash OK');
    assert.deepEqual(errors.filter(e=>e.startsWith('pageerror')),[]);
  }finally{
    console.log(errors.filter(e=>e.startsWith('pageerror')).slice(0,3));
    bot?.close();await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
