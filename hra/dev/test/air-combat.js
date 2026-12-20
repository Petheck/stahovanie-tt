// Dva herné klienty a vyhradená prázdna miestnosť na lokálnom Node serveri.
const {open}=require('./run');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const assert=require('node:assert/strict');
(async()=>{
  const port=18542,origin='http://127.0.0.1:'+port;
  const server=spawn(process.execPath,['server.js'],{cwd:__dirname+'/../../server',
    env:{...process.env,PORT:String(port),ORIGIN:origin,DB_FILE:':memory:'}});
  process.env.GAME_URL=origin;
  const clients=[];
  try{
    await once(server.stdout,'data');
    const [a,b]=await Promise.all(['Sokol1','Sokol2'].map(async name=>{
      const c=await open({w:640,h:360});clients.push(c);
      const page=c.page;
      page.on('pageerror',e=>console.error(e.message));
      page.setDefaultTimeout(220000);
      await page.waitForFunction(()=>window.__game?.loadedUI);
      await page.evaluate(()=>{window.g=__game;g.testMode=true;window.mp=__dbg.MP});
      await page.fill('#nick',name);await page.click('#startbtn');
      await page.waitForFunction(()=>g.started&&mp.room?.ord);
      return page;
    }));
    for(const page of [a,b])await page.evaluate(()=>{
      window.events=[];const send=mp.room.ord;
      mp.room.ord=h=>{events.push(h);send(h)};
      window.explosions=0;
      const fx=g.effects.explosion.bind(g.effects);
      g.effects.explosion=(...args)=>{explosions++;fx(...args)};
    });
    let kills=0;
    for(const type of ['jet','heli','attack']){
      await Promise.all([a,b].map((page,i)=>page.evaluate(({i,type})=>{
        if(g.player.dead)g.player.respawn(-800,0);
        if(!g.player.inVehicle){
          window.plane=g.vehicles.find(v=>v.type===(i?type:'jet'));
          g.enterVehicle(plane);
        }
        plane.body.position.set(g.world.localX(-800),300,g.world.localZ(300-i*300));
        plane.body.quaternion.set(0,i,0,1);plane.body.velocity.set(0,0,0);
        plane.syncPrev();plane.interpolate(1);plane.body.aabbNeedsUpdate=true;
        plane.weaponIndex=1;plane.resetLock();
        g.mpSend(1);
      },{i,type})));
      for(const [page,expected] of [[a,type],[b,'jet']]){
        await page.waitForFunction(t=>[...mp.peers.values()].some(p=>p.veh?.t===t),expected,{timeout:5000});
        const locked=await page.evaluate(()=>{
          const r=[...mp.peers.values()][0];
          r.update(1);
          for(let i=0;i<100;i++)plane.updateLock(1/60);
          return plane.hasGuidance&&plane.lockTarget===r;
        });
        assert(locked,type+' vzájomný zámok');
      }
      const rounds=type==='jet'?1:2;
      for(let n=1;n<=rounds;n++){
        await a.evaluate(()=>{events.length=0;explosions=0;plane.missileCooldown=0;plane.launchMissile()});
        let warned=false;
        for(let i=0;i<30;i++){
          await a.waitForTimeout(95);
          const done=await a.evaluate(()=>{
            for(let j=0;j<6;j++)g.projectiles.update(1/60);
            return !g.projectiles.missiles.length;
          });
          if(!warned)warned=await b.evaluate(()=>{g.projectiles.update(.1);return mp.incoming});
          if(done)break;
        }
        await b.waitForTimeout(250);
        const flight=await a.evaluate(()=>({start:events[0],end:events.at(-1),explosions}));
        const target=await b.evaluate(()=>({dead:g.player.dead,wreck:plane.destroyed,hp:plane.health,explosions}));
        console.log(type,n,{target,warned,explosions:flight.explosions});
        assert.equal(flight.start.kind,'missile');assert.equal(flight.end.op,'end');
        assert(warned,'varovanie pred strelou');
        assert.equal(target.hp,Math.max(0,({jet:380,heli:700,attack:480})[type]-420*n));
        assert.equal(target.wreck,n===rounds);assert.equal(target.dead,n===rounds);
        assert(flight.explosions>=(n===rounds?2:1));
        await b.evaluate(()=>g.mpSend(1));
        await a.waitForTimeout(650);
      }
      await a.waitForFunction(n=>mp.kills===n,++kills,{timeout:4000});
    }
    // Izolovaný úsek vo výške nad mapou, bez kolízie so scenériou.
    const aim=await a.evaluate(()=>{
      g.exitVehicle(true);
      window.tank=g.vehicles.find(v=>v.type==='tank');g.enterVehicle(tank);
      tank.body.position.set(g.world.localX(-800),300,g.world.localZ(300));
      tank.body.quaternion.set(0,0,0,1);tank.syncPrev();tank.interpolate(1);
      tank.turret.rotation.y=tank.turretYaw=.25;
      tank.gunG.rotation.x=tank.gunPitch=.1;
      const T=__dbg.THREE,point=tank.muzzle.getWorldPosition(new T.Vector3());
      point.add(new T.Vector3(0,0,-55.5).applyQuaternion(tank.muzzle.getWorldQuaternion(new T.Quaternion())));
      events.length=0;g.mpSend(1);
      return [g.world.absX(point.x),point.y-.45,g.world.absZ(point.z)];
    });
    await b.evaluate(([x,y,z])=>{
      g.player.respawn(x,z);g.player.renderPos.set(g.world.localX(x),y,g.world.localZ(z));
      explosions=0;g.mpSend(1);
    },aim);
    await b.waitForFunction(()=>[...mp.peers.values()][0]?.veh?.t==='tank',null,{timeout:5000});
    assert(await b.evaluate(()=>{
      const r=[...mp.peers.values()][0];r.update(1);
      return Math.abs(r.turret.rotation.y-.25)<.01&&Math.abs(r.gun.rotation.x-.1)<.01;
    }));
    await a.waitForFunction(()=>![...mp.peers.values()][0]?.dead,null,{timeout:5000});
    const result=await a.evaluate(()=>{
      const r=[...mp.peers.values()][0];r.update(1);
      tank.fireMain();
      for(let j=0;j<24;j++)g.projectiles.update(1/60);
      return events;
    });
    assert.equal(result[0].kind,'shell');assert.equal(result.at(-1).op,'end');
    await b.waitForFunction(()=>g.player.dead&&explosions>0,null,{timeout:4000});
    console.log('tank: zásah hráča, výbuch a smrť');
    for(const c of clients)assert.deepEqual(c.errors.filter(x=>/pageerror|shader error|INVALID_OPERATION/i.test(x)),[]);
  }finally{
    await Promise.all(clients.map(c=>c.browser.close()));server.kill();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
