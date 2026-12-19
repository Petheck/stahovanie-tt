const {open}=require('./run');
const assert=require('node:assert/strict');
(async()=>{
  const {browser,page,errors}=await open({w:1280,h:720});
  try{
    await page.evaluate(()=>window.__game.testMode=true);
    await page.click('#startbtn');
    console.log(await page.evaluate(()=>{
      const g=window.__game,p=g.player,i=g.input,dt=1/60;
      const check=(ok,name)=>{if(!ok)throw Error(name);};
      const step=()=>{g.frame(dt);i.endFrame();};
      const scroll=deltaY=>{i.canvas.dispatchEvent(new WheelEvent('wheel',{deltaY,bubbles:true,cancelable:true}));step();};
      i.locked=true;
      step();
      const original=p.weapon;
      scroll(100);check(p.weapon!==original,'pešo +');
      scroll(-100);check(p.weapon===original,'pešo -');
      i.keys.add('Tab');step();check(g.wheel.open,'Tab');
      scroll(100);i.keys.clear();step();check(p.weapon===original,'Tab + koliesko');
      g.mapOpen=true;scroll(100);g.mapOpen=false;check(p.weapon===original,'mapa');
      p.wi=p.weapons.findIndex(w=>w.key==='rifle');
      const ammo=p.weapon.ammo;
      for(let k=0;k<35;k++)p.fire();
      check(p.weapon.ammo===ammo,'puška');
      const j=g.vehicles.find(v=>v.type==='jet');
      g.enterVehicle(j);
      j.body.position.set(g.world.localX(-800),240,g.world.localZ(180));
      j.body.velocity.set(0,0,-130);j.body.aabbNeedsUpdate=true;j.syncPrev();
      for(let k=0;k<5;k++)step();
      const turn=Math.PI/(.0022*g.settings.sens);
      const side=()=>g.camera.position.clone().sub(j.renderPos).dot(j.forward(j.renderPos.clone()));
      i.dx=turn;step();check(side()>12 && !j.stick.r,'predok');
      i.dx=turn;step();check(side()<-12 && !j.stick.r,'zadok');
      i.dx=turn;step();i.mouseHits[1]=true;step();check(side()<-12,'návrat kamery');
      const shots=g.projectiles, n=shots.missiles.length;
      j.locked=false;j.launchMissile();check(shots.missiles.length===n,'bez zámku');
      const target=g.vehicles.find(v=>v.type==='tank');
      j.locked=true;j.lockTarget=target;
      i.mouseHits[2]=true;step();
      check(shots.missiles.at(-1)?.target===target,'navádzanie');
      scroll(100);check(!j.guided&&!j.locked&&!j.lockTarget,'prepnutie');
      const stock=j.missiles;
      for(let k=0;k<9;k++){
        j.missileCooldown=0;j.launchMissile();
        const r=shots.list.at(-1);
        check(r.kind==='rocket' && !r.grav && r.vel.clone().normalize().dot(j.sightPoint(r.pos.clone()).sub(r.pos).normalize())>.99999,'os strely');
      }
      check(j.missiles===stock && shots.missiles.length===n+1,'zásoba');
      i.mouse[0]=true;step();i.mouse[0]=false;
      check(shots.list.some(r=>r.ownerBody===j.body&&r.kind==='bullet'&&r.damage===18),'guľomet');
      j.gunCooldown=0;i.keys.add('KeyR');step();i.keys.clear();
      check(shots.list.some(r=>r.ownerBody===j.body&&r.kind==='bullet'&&r.damage===34),'kanón');
      scroll(-100);check(j.guided,'návrat');
      g.render();check(!g.renderer.getContext().getError(),'WebGL');
      for(const type of ['heli','attack']){
        const h=g.vehicles.find(v=>v.type===type),stock=h.rockets,n=shots.list.length;
        for(let k=0;k<21;k++)h.fireRockets();
        check(h.rockets===stock && shots.list.length===n+42,type);
      }
      return 'OK';
    }));
    assert.deepEqual(errors.filter(e=>/^(pageerror|error):/.test(e)),[]);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
