const {open}=require('./run');
const assert=require('node:assert/strict');
(async()=>{
  const {browser,page,errors}=await open({w:+process.env.VW||1920,h:+process.env.VH||1080,
    before:async p=>p.on('pageerror',err=>console.error(err.stack))});
  try{
    await page.evaluate(()=>{window.g=window.__game;g.testMode=true;});
    await page.click('#startbtn');
    const info=await page.evaluate(()=>{
      const hangars=g.base.mapShapes.filter(o=>o.type==='hangar');
      const jets=g.vehicles.filter(v=>v.type==='jet'&&v.respawnable);
      const points=hangars.map(o=>[o.x,o.z]);
      return {points,jets:jets.length,valid:points.every(pt=>g.playBorder.inside(...pt))};
    });
    console.log(info);assert.equal(info.points.length,6);assert.ok(info.valid && info.jets===4);
    for(const view of [
      ['vstup',-828,3,323,-800,6,330],
      ['hangare',-214,5,-112,-181,7,-23],
      ['servis',-163,4,-35,-181,5,0],
      ['naklad',464,5,-130,495,6,-93],
      ['rampa',565,19,-152,488,6,-55],
      ['draha',-334,66,-332,-80,2,-140],
      ['veza',71,8,-78,109,17,-20],
      ['areal',-510,565,-733,4,0,45],
      ['transport',471,4,-138,489,6,-109],
      ['brana',-817,2,331,-799,4,331],
      ['pristatie',-739,32,-252,-234,0,-203],
      ['zazemie',-535,108,432,-287,4,196]
    ]){
      const error=await page.evaluate(([name,x,y,z,tx,ty,tz,day])=>{
        const w=g.world,b=g.player.body;
        b.position.set(w.localX(x),1.2,w.localZ(z));b.velocity.setZero();b.aabbNeedsUpdate=true;g.player.syncPrev();
        for(let i=0;i<36;i++){g.frame(1/60);g.input.endFrame();}
        document.querySelector('#overlay').style.visibility='hidden';
        document.querySelector('#hud').style.display='none';
        g.vm2.root.visible=false;g.player.setVisible(false);
        g.camera.position.set(w.localX(x),y,w.localZ(z));g.camera.lookAt(w.localX(tx),ty,w.localZ(tz));
        // Vysoká kamera potrebuje rovnakú dohľadnosť ako za letu.
        w.update(b.position,g.camera.position,0);
        if(day)g.setTimeRaw(13);
        g.lifeT=0;g.lifeTick(.3);g.render();
        return g.renderer.getContext().getError();
      },[...view,process.env.DAY==='1']);
      console.log(view[0],error);assert.equal(error,0);
      if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+view[0]+'.jpg',quality:94});
    }
    assert.deepEqual(errors.filter(e=>/^(pageerror|error):|shader error|warmup TypeError/i.test(e)),[]);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
