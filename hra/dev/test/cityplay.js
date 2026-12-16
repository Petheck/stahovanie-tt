// Test v samostatnom profile prehliadača. Žiadne zásahy do uložených hier používateľa.
const {open}=require('./run');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
(async()=>{
  const {browser,page,errors}=await open({w:800,h:450});
  try {
    const out=process.env.SHOTS || path.join(__dirname,'../out');
    fs.mkdirSync(out,{recursive:true});
    const capture=async name=>{
      assert.equal(await page.isVisible('#pause'),false);
      await page.evaluate(()=>__game.render());
      await page.screenshot({path:path.join(out,name+'.png'),timeout:150000});
    };
    await page.evaluate(()=>{window.g=__game;g.testMode=true;});
    page.setDefaultTimeout(120000);
    await page.click('#startbtn',{timeout:120000});
    await page.waitForFunction(()=>g.started && g.pbrState!=='loading');
    const info=await page.evaluate(()=>{
      window.framesFor=(count,key)=>{
        if(key)g.input.keys.add(key);
        for(let i=0;i<count;i++){g.frame(1/60);g.input.endFrame();}
        if(key)g.input.keys.delete(key);
      };
      framesFor(10);
      return {jobs:g.phone.jobs.length,canopy:g.bridges.canopy.length,ready:g.loadedUI};
    });
    console.log(info);
    assert.equal(info.jobs,3); assert.ok(info.canopy>0 && info.ready);
    await page.keyboard.press('p');
    assert.equal(await page.evaluate(()=>g.overlay),'phone');
    await capture('telefon');
    await page.click('[data-action="jobs"]');
    await page.click('[data-action="job0"]');
    // Simulované zastavenia na oboch koncoch trasy.
    const save=await page.evaluate(()=>{
      const f=g.phone;
      for(let i=0;i<2;i++){
        const d=f.stop;g.player.body.velocity.setZero();
        g.player.body.position.set(g.world.localX(d.x),1,g.world.localZ(d.z));
        for(let j=0;j<85;j++)f.tick(1/60);
      }
      return JSON.parse(localStorage.getItem('piescany.city/career/v1'));
    });
    assert.equal(save.wallet,54); assert.equal(save.done,1);
    const resume=async()=>{
      await page.waitForTimeout(300);
      if(await page.isVisible('#pause'))await page.click('#btnResume');
      await page.waitForFunction(()=>!g.paused && document.getElementById('pause').classList.contains('hidden'));
    };
    await resume();
    await page.evaluate(()=>{
      g.player.body.position.set(g.world.localX(-3574),1,g.world.localZ(1243));
      framesFor(5);g.phone.wallet=100;
    });
    await page.keyboard.press('p');
    for(const action of ['garage','tour','deliver'])await page.click('[data-action="'+action+'"]');
    await resume();
    const garage=await page.evaluate(()=>{
      const f=g.phone;
      g.player.body.position.set(g.world.localX(-3574),1,g.world.localZ(1243));

      return [f.garage.index,f.personal?.name,f.wallet];
    });
    console.log(garage);
    assert.deepEqual(garage,[3,'ORION TOUR',25]);
    await page.evaluate(()=>{
      const v=g.phone.personal;
      g.enterVehicle(v);g.hud.msgT=.05;
      if(g.waypoint?.label==='Moje auto'||g.wpBeam?.visible)throw Error('Navigácia ostala po nastúpení zapnutá');
      framesFor(35);g.input.hits.add('KeyV');framesFor(3);
    });
    assert.equal(await page.evaluate(()=>g.cameraRig.mode),'cockpit');
    await capture('vodic');
    await page.evaluate(()=>{g.input.hits.add('KeyV');framesFor(3);});
    await capture('kombi');
    await page.evaluate(()=>{
      const v=g.phone.personal;
      g.camera.position.set(3.35,1.52,-4.75).applyQuaternion(v.root.quaternion).add(v.root.position);
      g.camera.lookAt(v.root.position);
      document.getElementById('overlay').style.visibility='hidden';
      document.getElementById('hud').style.visibility='hidden';
    });
    await capture('tour');
    await page.evaluate(()=>{
      document.getElementById('overlay').style.visibility='';
      document.getElementById('hud').style.visibility='';
    });
    await page.evaluate(()=>{
      g.exitVehicle(false);
      g.player.body.position.set(g.world.localX(-3574),1,g.world.localZ(1243));
      g.cameraRig.yaw=Math.atan2(121,-65.5);g.cameraRig.pitch=-.045;
      framesFor(60,'KeyW');
    });
    await capture('ulica');
    console.log(await page.evaluate(()=>({cars:g.vehicles.length,walkers:g.civilians.length})));
    assert.deepEqual(errors.filter(s=>/pageerror|^error:|shader error/i.test(s)),[]);
    console.log('OK');
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
