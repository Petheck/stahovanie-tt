// Spusti na lokálnom Node serveri v prázdnej miestnosti. Dve karty jedného Chromia.
const {open}=require('./run');
const assert=require('node:assert/strict');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
  let browser;
  const clients=[],received=[];
  try{
    for(const name of ['Pilot','Strelec']){
      const c=await open({browser,w:800,h:450,before:page=>{
        if(name==='Strelec')page.on('websocket',ws=>ws.on('framereceived',({payload})=>{
          if(typeof payload!=='string'||!payload.startsWith('{"ord":'))return;
          const {ord}=JSON.parse(payload);
          if(ord.op==='fire')received.push(ord.kind);
        }));
      }});
      clients.push(c);browser=c.browser;
      const p=c.page;
      p.on('pageerror',err=>console.error(name,err.message));
      p.setDefaultTimeout(200000);
      await p.waitForFunction(()=>window.__game?.loadedUI);
      await p.evaluate(()=>{window.g=__game;g.testMode=true;window.mp=__dbg.MP});
      await p.fill('#nick',name);await p.click('#startbtn');
      await p.waitForFunction(()=>g.started&&mp.me);
      p.setDefaultTimeout(14000);
      await p.evaluate(()=>{
        window.jet=()=>g.player.inVehicle;
        window.tick=(n=1)=>{
          for(let i=0;i<n;i++){g.frame(1/60);g.input.endFrame();}
        };
        window.board=()=>{g.input.hits.add('KeyF');tick();};
        window.rounds=[];const send=mp.room.ord;
        mp.room.ord=m=>{if(m.op==='fire')rounds.push(m.kind);send(m)};
        const v=g.vehicles.find(v=>v.type==='jet'&&!v.destroyed);
        const b=g.player.body;b.position.copy(v.body.position);b.position.x+=4;b.position.y=1;
        g.player.syncPrev();g.player.renderPos.copy(b.position);g.mpSend(1);
      });
      console.log(name,'online');
    }
    const [a,b]=clients.map(c=>c.page);
    await sleep(200);
    await a.evaluate(()=>board());
    await a.waitForFunction(()=>jet()?.occupants===1);
    assert(await a.evaluate(()=>{g.input.keys.add('Space');tick();g.input.keys.clear();tick();return rounds.includes('bullet')}));
    console.log('Sólo OK');
    await b.waitForFunction(()=>[...mp.peers.values()].some(p=>p.veh?.t==='jet'&&p.veh.key));
    await b.evaluate(()=>board());
    await b.waitForFunction(()=>jet()?.passenger);
    await a.waitForFunction(()=>jet()?.occupants===2);
    assert(await a.evaluate(()=>{
      rounds.length=0;g.input.keys.add('Space');g.input.keys.add('KeyW');g.input.scrollSteps=1;tick(5);
      g.input.keys.clear();return !rounds.length&&jet().weaponIndex===0&&jet().ctrl.throttle===1;
    }));
    assert(await b.evaluate(()=>{
      g.input.keys.add('Space');g.input.keys.add('KeyW');g.input.scrollSteps=2;tick();
      g.input.keys.clear();tick();return !jet().body.world&&!jet().ctrl.throttle&&!rounds.length;
    }));
    await a.waitForFunction(()=>jet().weaponIndex===2);
    assert.deepEqual(await a.evaluate(()=>{tick(3);return rounds}),['rocket']);
    await sleep(120);
    assert(received.includes('rocket'),'Strelec nedostal potvrdenie o rakete');
    console.log('Pilot riadi, strelec ovláda rakety OK');
    await b.evaluate(()=>{g.input.keys.add('Space');g.input.scrollSteps=1;tick()});
    await a.waitForFunction(()=>jet().weaponIndex===0);
    assert(await a.evaluate(()=>{tick(6);return rounds.includes('bullet')}));
    await sleep(120);
    assert(received.includes('bullet'),'Strelec nedostal potvrdenie o streľbe');
    await b.evaluate(()=>{g.input.keys.clear();tick();board()});
    await a.waitForFunction(()=>jet().occupants===1);
    assert(await a.evaluate(()=>{rounds.length=0;g.input.keys.add('Space');tick(5);g.input.keys.clear();return rounds.includes('bullet')}));
    console.log('Guľomet a návrat ovládania OK');
    await sleep(180);
    await b.evaluate(()=>{g.mpSend(1);board()});
    await b.waitForFunction(()=>jet()?.passenger);
    await a.evaluate(()=>board());
    await b.waitForFunction(()=>jet()?.driver===g.player);
    assert(await b.evaluate(()=>{tick();return jet().body.world===g.physics&&jet().occupants===1}));
    console.log('Prevzatie pilotáže OK');
    for(const c of clients)assert.deepEqual(c.errors.filter(x=>x.startsWith('pageerror')),[]);
  }finally{await browser?.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
