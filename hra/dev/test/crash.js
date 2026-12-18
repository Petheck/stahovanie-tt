// Reálny kontakt v Cannon, kontrola stĺpa, značky a nemennej karosérie.
const {open}=require('./run');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
process.env.INIT='let seed=12345; Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);';
(async()=>{
  const {browser,page,errors}=await open({w:1920,h:1080});
  try {
    page.setDefaultTimeout(180000);
    await page.evaluate(()=>{window.__game.testMode=true;});
    await page.click('#startbtn');
    const result=await page.evaluate(()=>{
      const g=window.__game, {THREE}=window.__dbg;
      const car=g.vehicles.find(v=>v.parked&&v.spec);
      const step=()=>{g.frame(1/60);g.input.endFrame();};
      for(let i=0;i<30;i++)step();
      g.enterVehicle(car);
      const C=g.colliders, b=car.body;
      const ci=[...C.asg.keys()].find(i=>C.src[3*i]===2);
      if(ci===undefined)throw Error('Chýba aktívna lampa');
      const meshes=[];
      car.chassisGroup.traverse(m=>{
        if(m.isMesh)meshes.push([m,m.geometry,m.geometry.attributes.position.array.slice()]);
      });
      const hp=car.health;
      const x=C.L[ci*7], z=C.L[ci*7+1], y=C.L[ci*7+6]-C.L[ci*7+4];
      // Pri teleportovaní priamo do prekážky hra zámerne vynechá jej
      // telo. Najprv načítaj okolie zo vzdialenosti 8 m, potom príď k stĺpu.
      b.position.set(g.world.localX(x-8),y+car.spec.base+.12,g.world.localZ(z));
      C.update();
      if(!C.asg.has(ci))throw Error('Lampa nemá aktívne teleso');
      const target=C.asg.get(ci);
      b.position.set(target.position.x-car.spec.length/2-.06,y+car.spec.base+.12,target.position.z);
      b.velocity.set(14,0,0);
      b.quaternion.setFromEuler(0,-Math.PI/2,0);
      b.angularVelocity.setZero(); b.aabbNeedsUpdate=true;
      let contacts=0;
      b.addEventListener('collide',e=>{if(e.body===target)contacts++;});
      const times=[];
      for(let i=0;i<6;i++){
        const start=performance.now(),before=contacts;
        step();
        times.push({ms:performance.now()-start,hits:contacts-before});
      }
      const f=g.crash.fallen.find(o=>o.ci===ci);
      if(!f)throw Error(JSON.stringify({contacts,ci,active:C.asg.has(ci),pos:b.position,lamp:target.position,speed:b.velocity,dead:C.dead[ci],car:car.name}));
      const matrix=new THREE.Matrix4();
      f.t.tile.getMatrixAt(f.i,matrix);
      const fallen=Math.abs(matrix.elements[5])<.001;
      f.t.glow.getMatrixAt(f.i,matrix);
      const dark=matrix.elements[0]===0 && f.t.heads[f.i*2]===1e9;
      const unblocked=C.dead[ci]===1 && !C.asg.has(ci);
      // Tvrdý náraz do steny bez zmeny zdravia, laku či geometrie.
      car.collideCooldown=0;
      b.dispatchEvent({type:'collide',body:{userData:{kind:'building'}},contact:{getImpactVelocityAlongNormal:()=>42}});
      car.update(1/60,1);
      const unchanged=meshes.length>0 && meshes.every(([m,geo,old])=>
        m.geometry===geo && old.every((v,i)=>v===geo.attributes.position.array[i]));
      const sign=g.signs.list.find(s=>!s.st && Math.hypot(s.x-x,s.z-z)<120);
      if(!sign)throw Error('Chýba dopravná značka');
      b.position.set(g.world.localX(sign.x),(sign.y0||0)+.7,g.world.localZ(sign.z));
      b.velocity.set(10,0,0);
      for(let k=0;k<120;k++)g.signs.update(1/60);
      sign.pole[0].getMatrixAt(sign.pole[1],matrix);
      const signDown=sign.st===2 && Math.abs(matrix.elements[5])<.001;
      b.velocity.setZero();
      b.position.set(g.world.localX(x+6),y+car.spec.base+.1,g.world.localZ(z+4));
      b.aabbNeedsUpdate=true;
      car.syncPrev(); car.interpolate(1);
      g.camera.position.set(g.world.localX(x+10),y+5,g.world.localZ(z-6));
      g.camera.lookAt(g.world.localX(x+4),y+.45,g.world.localZ(z+1));
      g.lifeT=0;g.lifeTick(.1);
      g.hud.update(1/60);g.minimap.draw();
      g.render();
      window.shot=g.canvas.toDataURL('image/jpeg',.94);
      g.crash.reset(); g.signs.reset();
      f.t.tile.getMatrixAt(f.i,matrix);
      const restored=matrix.equals(f.original) && !C.dead[ci] && !sign.st && f.t.heads[f.i*2]===f.hx;
      return {times,contacts,fallen,dark,unblocked,signDown,restored,unchanged,
        hp:hp===car.health,clean:!car.dents&&!car.scratches&&!car.crashQ&&!car.dentQ,
        gl:g.renderer.getContext().getError()};
    });
    console.log(result);
    if(process.env.SHOTS){
      fs.mkdirSync(process.env.SHOTS,{recursive:true});
      const data=await page.evaluate(()=>window.shot);
      fs.writeFileSync(path.join(process.env.SHOTS,'lamp.jpg'),Buffer.from(data.split(',')[1],'base64'));
    }
    const {contacts,gl,times,...checks}=result;
    assert(contacts>0&&!gl&&Object.values(checks).every(Boolean));
    assert.deepEqual(errors.filter(e=>/pageerror|shader error|INVALID_OPERATION/i.test(e)),[]);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
