// GAME_URL musí smerovať na lokálny Node alebo Worker, v prázdnej miestnosti.
const {open}=require('./run'),assert=require('node:assert/strict'),WS=require('../../server/node_modules/ws');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const {browser,page,errors}=await open();
 let other;
 try{
  page.setDefaultTimeout(90000);
  await page.waitForFunction(()=>window.__game?.loadedUI);
  await page.evaluate(()=>window.__game.testMode=true);
  await page.click('#startbtn');
  await page.waitForFunction(()=>__dbg.MP.me);
  await page.evaluate(()=>{
    window.g=__game;window.r=g.rides;window.p=g.player;
    window.tick=(n=1)=>{for(let i=0;i<n;i++){g.frame(1/60);g.input.endFrame()}};
    window.press=k=>{g.input.hits.add(k);tick()};
    window.place=(x,z)=>{p.body.position.set(g.world.localX(x),1,g.world.localZ(z));p.body.velocity.setZero();tick(20)};
    tick(10);
  });
  assert.equal(await page.evaluate(()=>r.bikes.length),28);
  const origin=new URL(process.env.GAME_URL).origin;
  other=new WS(origin.replace('http','ws')+'/room?n=Tester',{origin});
  let seen;
  other.on('message',d=>{
    const m=JSON.parse(d);if(m.ping)other.send('pong');
    if(m.players)for(const row of m.players)if(row.presence.cycle!=null)seen=row.presence;
  });
  await new Promise(resolve=>other.once('open',resolve));
  const remote=w=>other.send(JSON.stringify({n:'Tester',w,p:[-3388,1,-160],y:1,pi:.32,light:true,hp:100}));
  for(const w of ['rifle','pistol','knife','torch','fist']){
    remote(w);await page.waitForFunction(w=>[...__dbg.MP.peers.values()][0]?.weapon===w,w);
    const held=await page.evaluate(()=>{tick(8);const h=[...__dbg.MP.peers.values()][0];return h.heldKey});
    assert.equal(held,w==='fist'?null:w);await sleep(70);
  }
  console.log('Predmety OK');
  const ride=(x,tilt)=>other.send(JSON.stringify({n:'Tester',w:'fist',p:[x,1,-161.4545],y:0,tilt,s:4,hp:100}));
  ride(-3391.8599,0);
  await sleep(100);
  other.send(JSON.stringify({sport:{action:'take',id:12}}));
  await page.waitForFunction(()=>r.bikes[12].owner);
  ride(-3390,.52);
  await page.waitForFunction(()=>[...__dbg.MP.peers.values()][0].tilt>.5);
  assert(await page.evaluate(()=>{
    tick(16);const b=r.bikes[12].root,h=[...__dbg.MP.peers.values()][0];
    return b.visible&&b.rotation.x>.4&&h.model.root.visible&&!h.held&&h.model.root.quaternion.angleTo(b.quaternion)<.001;
  }));
  other.send(JSON.stringify({sport:{action:'drop'}}));
  await page.waitForFunction(()=>!r.bikes[12].owner&&r.bikes[12].x===-3390);
  console.log('Vzdialený jazdec a odstavenie OK');
  await page.evaluate(()=>{const b=r.bikes[14];place(b.x,b.z)});
  await sleep(100);
  await page.evaluate(()=>press('KeyF'));
  await page.waitForFunction(()=>r.id===14);
  const lift=await page.evaluate(()=>{
    place(-3394,-116);g.cameraRig.yaw=r.yaw=Math.PI;
    g.input.keys.add('KeyW');tick(120);g.input.keys.add('ControlLeft');tick(63);
    g.cameraRig.yaw=r.yaw+.92;g.cameraRig.lastMouseT=g.time;tick();g.render();
    return [r.speed,r.angle,p.health];
  });
  console.log('Zdvih',lift);
  assert(lift[0]>5&&lift[1]>.3&&lift[1]<1.32);
  await page.screenshot({path:__dirname+'/../out/wheelie.png'});
  await page.evaluate(()=>g.mpSend(1));await sleep(320);
  assert.equal(seen?.cycle,14);assert(seen.tilt>.3);
  const result=await page.evaluate(()=>{
    g.input.keys.clear();g.input.keys.add('KeyS');tick(50);
    const recovered=r.id===14&&r.angle===0;
    g.input.keys.clear();g.input.keys.add('KeyW');g.input.keys.add('ControlLeft');tick(155);g.input.keys.clear();
    return [recovered,r.id,p.health,r.fallen];
  });
  console.log('Vyrovnanie a pád',result);
  assert(result[0]&&result[1]===null&&result[2]<lift[2]);
  await page.waitForFunction(()=>!r.bikes[14].owner);
  const drift=await page.evaluate(()=>{
    tick(90);
    const v=window.v=g.vehicles.find(v=>v.type==='car'&&!v.traffic&&!v.destroyed);g.enterVehicle(v);
    window.startCar=()=>{
      v.body.position.set(g.world.localX(-3394),1,g.world.localZ(-116));v.body.quaternion.setFromEuler(0,Math.PI,0);
      v.body.velocity.setZero();v.body.angularVelocity.setZero();tick(40);
    };
    startCar();v.body.velocity.set(0,0,20);
    g.input.keys.add('KeyA');g.input.keys.add('Space');tick(45);g.input.keys.delete('Space');tick(20);
    g.input.keys.clear();return r.points;
  });
  console.log('Drift',drift);assert(drift>0);
  await page.evaluate(()=>startCar());await sleep(100);
  await page.evaluate(()=>g.mpSend(1));await sleep(120);
  await page.evaluate(()=>press('KeyJ'));await page.waitForFunction(()=>r.race?.next===1);
  await page.evaluate(()=>{tick(2);press('KeyJ')});await page.waitForFunction(()=>!r.race);
  console.log('Štart a zrušenie OK');
  assert.deepEqual(errors.filter(e=>/pageerror|shader error/i.test(e)),[]);
 }finally{other?.terminate();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
