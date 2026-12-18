const {open}=require('./run');
const assert=require('node:assert/strict');
(async()=>{
  const {browser,page,errors}=await open({w:1600,h:960,before:async p=>p.on('pageerror',e=>console.log(e.stack))});
  const shot=async name=>{if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+'.png'});};
  try{
    await page.evaluate(()=>{window.g=window.__game;g.testMode=true;});
    await page.click('#startbtn');
    console.log(await page.evaluate(()=>{
      for(let i=0;i<60;i++)g.frame(1/60);
      const p=g.focusPos;
      return [g.world.absX(p.x),g.world.absZ(p.z),p.y,g.phone.places.map(q=>g.playBorder.inside(q.x,q.z))];
    }));
    await page.keyboard.press('m');
    await page.evaluate(()=>{if(!g.mapOpen)g.frame(1/60);g.input.endFrame();});
    await page.waitForSelector('#bigmapCv',{timeout:5000});
    assert.ok(await page.locator('#mapClose').isVisible());
    await shot('oblast');
    await page.setViewportSize({width:800,height:450});
    await page.waitForTimeout(150);await shot('mensia');
    await page.setViewportSize({width:1600,height:960});
    await page.waitForTimeout(150);
    await page.click('#mapBase');
    console.log('route',await page.evaluate(()=>[g.route?.length,g.route?.slice(0,8),g.route?.slice(-10)]));
    assert.ok(await page.evaluate(()=>g.route.length>30 && g.route.every((v,i,a)=>i%2 || g.playBorder.inside(v,a[i+1]))));
    await shot('navigacia');
    await page.click('#mapClear');
    const [x,y]=await page.evaluate(()=>g.bigmap.toScreen(-3124,165));
    await page.mouse.move(x,y);
    for(let i=0;i<8;i++)await page.mouse.wheel(0,-100);
    await page.waitForTimeout(300);
    await page.mouse.click(x,y);
    const r=await page.evaluate(()=>[g.waypoint,g.route?.length,g.bigmap.s]);
    console.log('point',r);await shot('detail');
    assert.ok(r[0]&&Math.hypot(r[0].x+3124,r[0].z-165)<10&&r[2]>.5);
    await page.mouse.click(x,y,{button:'right'});
    await page.mouse.move(900,480);await page.mouse.down();await page.mouse.move(965,480);await page.mouse.up();
    assert.ok(await page.evaluate(()=>!g.waypoint));
    await page.click('#mapOverview');
    await page.mouse.click(1250,520);
    assert.ok(await page.evaluate(()=>!g.waypoint));
    await page.click('#mapClose');
    const check=await page.evaluate(()=>{
      const b=g.player.body,B=g.playBorder;
      const place=(x,z,y)=>{
        b.position.set(g.world.localX(x),y,g.world.localZ(z));b.velocity.setZero();b.aabbNeedsUpdate=true;g.player.syncPrev();
      };
      const tests=[];
      for(const [x,z,y] of [[-3610,550,1],[-3000,620,1],[840,0,180],[-3200,-390,1]]){
        place(x,z,y);B.update(1/60);
        tests.push(B.inside(g.world.absX(b.position.x),g.world.absZ(b.position.z)));
      }
      place(-3561,425,1.1);g.cameraRig.yaw=Math.PI/2;g.cameraRig.pitch=0;
      for(let i=0;i<45;i++)g.frame(1/60);
      g.render();
      return {tests,visible:B.mesh.visible,gl:g.renderer.getContext().getError()};
    });
    console.log(check);await shot('hranica');
    assert.ok(check.visible && check.tests.every(Boolean) && check.gl===0);
    const result=await page.evaluate(()=>{
      const car=g.vehicles.find(v=>v.type==='car' && v.spec);
      g.enterVehicle(car);
      const b=car.body;
      b.position.set(g.world.localX(-3600),1,g.world.localZ(520));
      b.velocity.set(-50,0,0);
      g.playBorder.update(1/60);
      return [g.player.inVehicle===car,g.playBorder.inside(g.world.absX(b.position.x),g.world.absZ(b.position.z)),b.velocity.x];
    });
    console.log('car',result);
    assert.ok(result[0] && result[1] && result[2]>-2);
    assert.deepEqual(errors.filter(e=>/^(pageerror|error):/.test(e)),[]);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
