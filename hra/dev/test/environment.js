// Otvorenie hotovej hry v samostatnom profile Chromia. Predvolené spustenie cez HTTP.
const {open}=require('./run');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const low=process.argv.includes('--low');
process.env.INIT=`localStorage.setItem('zakladna_kobalt_nastavenia4',JSON.stringify({profile:'${low?'low':'high'}',autoQ:true,res:.6,msaa:true,post:false,volume:.32,sens:1.75}));`;
if(process.env.NO_WORKERS)process.env.INIT+='window.Worker=undefined;';
if(process.env.NO_MULTI_DRAW)process.env.INIT+=`
  const glProto=WebGL2RenderingContext.prototype, ext=glProto.getExtension;
  glProto.getExtension=function(name){return name==='WEBGL_multi_draw'?null:ext.call(this,name);};
`;
process.env.INIT+=';let seed=12345;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);';
(async()=>{
  const {browser,page,errors}=await open({w:+process.env.VW||800,h:+process.env.VH||450});
  try{
    page.setDefaultTimeout(180000);
    await page.evaluate(()=>{window.g=window.__game;g.testMode=true;});
    await page.click('#startbtn');
    await page.waitForFunction(()=>g.started && g.pbrState!=='loading');
    const result=await page.evaluate(()=>{
      const pos=g.player.body.position;
      pos.set(g.world.localX(-3590.18),1.2,g.world.localZ(1252.12));
      g.player.body.velocity.setZero();
      g.cameraRig.yaw=Math.atan2(121,-65.5);
      g.cameraRig.pitch=-.22;
      window.advance=n=>{for(let i=0;i<n;i++){g.frame(1/60);g.input.endFrame();}};
      advance(48);
      const x=pos.x,z=pos.z;
      g.input.keys.add('KeyW');advance(82);g.input.keys.delete('KeyW');
      g.render();
      const veg=g.plots.veg;
      return {batches:g._perf.batches?.length,walked:Math.hypot(pos.x-x,pos.z-z),profile:g.settings.profile,pbr:g.pbrState,
        pits:g.city.erosion.length,mirror:!!g.waterView,env:!!g.city.mats.road.envMap,worker:g.fleetWorker,ktx:g.ktxMaps,grass:g.cityGrass.mesh.visible && g.cityGrass.U.uCell.value === 1.1,
        trees:[...veg.hi.values()].reduce((s,t)=>s+t.bark.count,0),stones:veg.floor.stone.count,
        litter:veg.floor.litter.count,gl:g.renderer.getContext().getError()};
    });
    console.log(result);
    assert.ok(result.walked>1 && result.trees>0 && result.pits>0);
    assert.equal(result.gl,0);
    if(process.env.NO_MULTI_DRAW)assert.equal(result.batches,0);
    assert.equal(result.profile,'balanced');
    const config=await page.evaluate(()=>{
      g.settings.save();
      const saved=JSON.parse(localStorage.getItem('zakladna_kobalt_nastavenia4'));
      return [saved.volume,saved.sens,saved.profile,g.canvas.width===1920 && g.canvas.height===1080 && g.composer.renderTarget1.width===1920,
        g.composer.renderTarget1.samples,g.fxaa.uniforms.resolution.value.x*g.canvas.width,
        g.plots.veg.R,g.cityGrass.U.uR.value,!!document.querySelector('#setProfile,#setRes,#setMsaa,#setPost,#setAutoQ')];
    });
    assert.deepEqual(config,[.32,1.75,'balanced',true,0,1,80,80,false]);
    assert.equal(result.grass,true);
    assert.equal(result.mirror,false);
    assert(result.env);
    if(process.env.NO_WORKERS){
      assert.equal(result.worker,false);
      assert.equal(result.ktx,0);
    }
    if(process.env.GAME_URL)assert.equal(result.pbr,'ok');
    if(process.env.SHOTS){
      fs.mkdirSync(process.env.SHOTS,{recursive:true});
      await page.screenshot({path:path.join(process.env.SHOTS,'prechadzka-'+result.profile+'.png')});
    }
    if(process.env.GALLERY && !low){
      fs.mkdirSync(process.env.GALLERY,{recursive:true});
      const frames=[
        ['winterova',-3590.18,1252.12,-121,65.5,-.156,false],
        ['park',-3598.8,1265.6,6.17,6.5,.185,true],
        ['trava',-3601.48,1250.6,3,-2.14,-.38,true],
        ['chodnik',-3602.72,1253.34,-121,65.5,-.32,false],
        ['alej',-3607.27,1252.75,8.8,-4.2,.19,true],
        ['asfalt',-3615.4,1268.11,-121,65.5,-.35,false],
        ['zeleň',-3577.4,1268.1,-.77,.53,-.115,true]
      ];
      for(const frame of frames){
        await page.evaluate(([,x,z,dx,dz,pitch,torch])=>{
          const body=g.player.body;
          body.position.set(g.world.localX(x),1.2,g.world.localZ(z));
          body.velocity.setZero(); g.cameraRig.yaw=Math.atan2(-dx,-dz);
          g.cameraRig.pitch=pitch; g.flashOn=torch; g.lifeT=0; g.city.visT=0;
          advance(52);
          document.querySelector('#overlay').style.visibility='hidden';
          document.querySelector('#hud').style.display='none';
          g.vm2.root.visible=false;g.render();
        },frame);
        await page.screenshot({path:path.join(process.env.GALLERY,frame[0]+'.png')});
        console.log('Snímka',frame[0]);
      }
    }
    const rain=await page.evaluate(()=>{
      g.setWeather('rain',true,true);advance(6);g.render();
      return {wet:g.wx.wet,error:g.renderer.getContext().getError()};
    });
    console.log(rain);
    assert.ok(rain.wet>0 && !rain.error);
    // Ani malá zmena okna, ani otočenie nesmie vrátiť nižšie rozlíšenie.
    for(const [width,height,w,h] of [[640,360,1920,1080],[450,800,1080,1920],[2560,1440,2560,1440]]){
      await page.setViewportSize({width,height});
      const sizes=await page.evaluate(()=>{
        g.onResize();
        const gl=g.renderer.getContext(), rt=g.composer.renderTarget2;
        return [gl.drawingBufferWidth,gl.drawingBufferHeight,rt.width,rt.height];
      });
      assert.deepEqual(sizes,[w,h,w,h]);
    }
    assert.deepEqual(errors.filter(s=>/^error:|pageerror|shader error|INVALID_OPERATION|feedback loop/i.test(s)),[]);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
