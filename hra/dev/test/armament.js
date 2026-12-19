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
      const shots=g.projectiles,spawn=shots.spawn,events=[];
      shots.spawn=function(...args){
        const r=spawn.apply(this,args);
        events.push({kind:r.kind,time:g.time,velocity:r.vel.clone(),pos:r.pos.clone()});
        return r;
      };
      const count=kind=>events.filter(e=>e.kind===kind).length;
      const run=n=>{for(let k=0;k<n;k++)step();};
      const press=()=>{i.keys.add('Space');step();};
      const release=()=>{i.keys.clear();step();};
      g.god=true;
      for(const type of ['jet','heli','attack','tank']){
        const v=g.vehicles.find(a=>a.type===type);
        if(v!==j){g.exitVehicle(true);g.enterVehicle(v);}
        const tank=type==='tank';
        v.body.position.set(g.world.localX(-800),tank?1:240,g.world.localZ(180));
        v.body.velocity.set(0,0,type==='jet'?-80:0);v.body.aabbNeedsUpdate=true;v.syncPrev();
        run(4);events.length=0;
        check(v.weaponIndex===0,type+' základná zbraň');
        press();run(15);release();
        check(count('bullet')>=2&&!v.ctrl.brake,type+' dávka');
        i.keys.add('KeyR');step();check(v.ctrl.brake&&!v.ctrl.fire&&!v.ctrl.fire2,type+' brzda');release();
        scroll(100);
        if(tank){
          press();run(120);
          check(count('shell')===1,'tank nabíja');
          run(65);release();check(count('shell')===2,'ďalšia strela tanku');
          scroll(-100);check(v.weaponIndex===0,'tank späť');
          continue;
        }
        check(v.guided,type+' navádzanie');
        const n=shots.missiles.length;
        press();
        check(v.guided && shots.missiles.length===n && count('rocket')===1,type+' priamy výstrel bez zámku');
        const direct=events.find(e=>e.kind==='rocket');
        check(direct.velocity.clone().normalize().dot(v.sightPoint(direct.pos.clone()).sub(direct.pos).normalize())>.9999,type+' smer podľa zameriavača');
        events.length=0;
        // Kontrolovaný cieľ izoluje stav zámku od náhodne zaparkovaných vozidiel.
        const target=g.vehicles.find(a=>a.type==='tank');
        v.lockTarget=target;v.locked=true;v.updateLock=()=>{};
        run(117);
        check(shots.missiles.length===n && !count('rocket'),type+' nabíjanie po priamom výstrele');
        run(5);release();delete v.updateLock;
        check(shots.missiles.at(-1)?.target===target,type+' riadená strela');
        scroll(100);check(v.weaponIndex===2&&!v.lockTarget&&!v.locked,'prepnutie');
        press();run(99);check(!count('rocket'),type+' spoločný čas');
        run(23);check(count('rocket')===1,type+' neriadená');
        const r=events.find(e=>e.kind==='rocket');
        check(r.velocity.clone().normalize().dot(v.sightPoint(r.pos.clone()).sub(r.pos).normalize())>.99,'os strely');
        run(122);release();
        const rockets=events.filter(e=>e.kind==='rocket');
        check(rockets.length===2 && rockets[1].time-rockets[0].time>=1.999,type+' opakovaná strela');
        scroll(100);check(v.weaponIndex===0,type+' celý cyklus');
        scroll(-100);check(v.weaponIndex===2,type+' opačný smer');
      }
      g.render();check(!g.renderer.getContext().getError(),'WebGL');
      return 'OK';
    }));
    assert.deepEqual(errors.filter(e=>/^(pageerror|error):/.test(e)),[]);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
