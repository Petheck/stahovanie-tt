const {open}=require('./run');
const assert=require('node:assert/strict');
(async()=>{
  const {browser,page,errors}=await open({w:1920,h:1080});
  try{
    await page.evaluate(()=>{window.g=window.__game;g.testMode=true;});
    await page.click('#startbtn');
    for(const [name,x,z,tx,tz,pitch] of [
      ['vstup',-1452,178,-1420,180,.068],['vratnica',-1433,177,-1418,181,.13],
      ['plocha',-1378,214,-1356,244,.06],['draha',-1290,180,-920,180,-.03],
      ['stojisko',-976,219,-976,243,.04],['sever',-854,244,-854,296,.09],
      ['prah',-316,180,-510,180,0]
    ]){
      const state=await page.evaluate(([x,z,tx,tz,pitch])=>{
        const b=g.player.body;
        b.position.set(g.world.localX(x),1.2,g.world.localZ(z));
        b.velocity.setZero();b.aabbNeedsUpdate=true;g.player.syncPrev();
        g.cameraRig.yaw=Math.atan2(x-tx,z-tz);g.cameraRig.pitch=pitch;
        for(let i=0;i<65;i++){g.frame(1/60);g.input.endFrame();}
        document.querySelector('#overlay').style.visibility='hidden';
        document.querySelector('#hud').style.display='none';
        g.vm2.root.visible=false;g.render();
        return {visible:g.base.barrier.visible,height:b.position.y,gl:g.renderer.getContext().getError(),angles:g.base.gateArms.map(a=>a.pivot.rotation.z)};
      },[x,z,tx,tz,pitch]);
      console.log(name,state);
      assert.equal(state.gl,0);
      if(name==='vstup'||name==='vratnica')assert.ok(state.visible);
      assert.ok(state.height>.4 && state.height<3);
      if(['stojisko','sever','prah'].includes(name))assert.ok(Math.abs(state.height-.9)<.035,'nerovná plocha '+name);
      if(name==='vratnica')assert.ok(state.angles[0]>1.2 && state.angles[1]<-1.2);
      if(name==='vstup')assert.ok(state.angles.every(a=>Math.abs(a)<.01));
      if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+'.jpg',quality:94});
    }
    assert.deepEqual(errors.filter(e=>/^(pageerror|error):/.test(e)),[]);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
