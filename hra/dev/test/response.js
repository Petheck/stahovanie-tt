// Meranie po návrat z render(), bez readPixels a bez odhadu času displeja.
const {open}=require('./run');
const assert=require('node:assert/strict');
process.env.INIT='let seed=12345;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);';
if(process.env.DESYNC)process.env.INIT+=`
  const base=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(name,options){
    if(this.id==='game'&&name==='webgl2')return base.call(this,name,{...options,desynchronized:true});
    return base.apply(this,arguments);
  };
`;
(async()=>{
  const {browser,page,errors}=await open({w:1920,h:1080});
  try{
    await page.evaluate(()=>{window.__game.testMode=true;});
    await page.click('#startbtn');
    await page.waitForFunction(()=>window.__game.started);
    const setup=await page.evaluate(()=>{
      const g=window.__game;
      const car=g.vehicles.find(v=>v.parked&&v.spec);
      g.enterVehicle(car);
      for(let i=0;i<60;i++){g.frame(1/60);g.input.endFrame();}
      g.render();
      const gl=g.renderer.getContext();
      gl.finish();
      window.addEventListener('keydown',e=>{
        if(e.repeat)return;
        const t=performance.now();
        requestAnimationFrame(()=>{
          const frame=performance.now();
          g.frame(1/60);
          const simulated=performance.now();
          g.render();
          window.response={key:e.code,raf:frame-t,simulation:simulated-frame,submit:performance.now()-t,
            throttle:car.ctrl.throttle,steer:car.ctrl.steer,angle:car.steerVal,brake:car.ctrl.handbrake,mode:car.camMode};
          g.input.endFrame();
        });
      });
      return {model:car.name,context:gl.getContextAttributes(),batch:g._perf.batches?.length,
        size:[gl.drawingBufferWidth,gl.drawingBufferHeight],isolated:crossOriginIsolated};
    });
    console.log(JSON.stringify(setup));
    for(const key of ['KeyW','KeyA','KeyD','Space','KeyV','KeyV']){
      await page.evaluate(()=>{window.response=null;});
      await page.keyboard.down(key);
      await page.waitForFunction(()=>window.response!==null);
      const data=await page.evaluate(()=>window.response);
      await page.keyboard.up(key);
      console.log(JSON.stringify(data));
      assert.equal(data.key,key);
      if(key==='KeyW')assert.equal(data.throttle,1);
      if(key==='KeyA')assert.equal(data.steer,-1);
      if(key==='KeyD')assert.equal(data.steer,1);
      if(key==='Space')assert(data.brake);
    }
    assert.deepEqual(errors.filter(e=>/pageerror|shader error|INVALID_OPERATION/i.test(e)),[]);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
