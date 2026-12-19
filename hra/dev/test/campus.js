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
      ['vstup',-1443,2.4,180,-1389,4,180],
      ['rozcestie',-1412,2.4,180,-1340,3,180],
      ['spojka',-1697,71,268,-1619,0,232],
      ['odbocka',-1486,92,273,-1495,0,258],
      ['tanky',-1380,2.7,117,-1356,2.7,101],
      ['vrtulniky',-1382,6,69,-1320,4,29],
      ['hangare',-1380,4,207,-1324,6,252],
      ['naklad',-1000,5,216,-971,6,253],
      ['letisko',-1550,440,187,-845,0,180],
      ['areal',-807,928,185,-800,0,180],
      ['pristup',-1725,225,475,-1490,0,295],
      ['draha',-1390,31,180,-987,0,180],
      ['servis',-1339,4,249,-1357,5,284],
      ['veza',-1139,8,-34,-1101,17,24]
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
