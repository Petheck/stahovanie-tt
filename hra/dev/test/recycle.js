const {open}=require('./run'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const {browser,page,errors}=await open({w:+process.env.VW||800,h:+process.env.VH||450});
 try{
  await page.evaluate(()=>window.__game.testMode=true);
  await page.click('#startbtn');
  const data=await page.evaluate(()=>{
    const g=window.__game,a=g.infra.items.recycle,G=g.infra.geos.recycle;
    G.computeBoundingBox();
    let i=-1,dist=Infinity;
    for(let k=0;k<a.length;k+=4){
      const d=Math.hypot(a[k]+3407.8,a[k+1]+208);
      if(d<dist){dist=d;i=k}
    }
    const {min,max}=G.boundingBox;
    return {i,x:a[i],z:a[i+1],tri:G.attributes.position.count/3,extent:[Math.max(-min.x,max.x),Math.max(-min.z,max.z),min.y,max.y]};
  });
  console.log(data);
  assert(data.i>=0&&data.extent.every(Number.isFinite));
  const [w,d,y,h]=data.extent;
  assert(w<=2.3&&d<=.56&&Math.abs(y)<.01&&h<=1.6);
  fs.mkdirSync(__dirname+'/../out/recycle',{recursive:true});
  for(const [name,side] of [['front',1],['back',-1]]){
    const img=await page.evaluate(([i,side])=>{
      const g=window.__game,a=g.infra.items.recycle,x=a[i],z=a[i+1],r=a[i+2];
      const px=x+side*4.1*Math.sin(r)+1.85*Math.cos(r),pz=z+side*4.1*Math.cos(r)-1.85*Math.sin(r);
      g.setTimeRaw(13.5);
      g.player.body.position.set(g.world.localX(px),1,g.world.localZ(pz));
      g.cameraRig.yaw=Math.atan2(px-x,pz-z);
      for(let j=0;j<60;j++){g.frame(1/60);g.input.endFrame()}
      g.setTimeRaw(13.5);const c=g.camera;c.position.set(g.world.localX(px),2.02,g.world.localZ(pz));c.lookAt(g.world.localX(x),.76,g.world.localZ(z));
      c.fov=39;c.updateProjectionMatrix();c.updateMatrixWorld();
      g.vm2.root.visible=false;g.fpView=false;g.player.model.root.visible=false;g._perf.cullT=0;g.perfCull();g.render();
      return g.canvas.toDataURL('image/jpeg',.97);
    },[data.i,side]);
    fs.writeFileSync(__dirname+'/../out/recycle/'+name+'.jpg',Buffer.from(img.split(',')[1],'base64'));
  }
  assert.deepEqual(errors.filter(x=>/pageerror|shader error|INVALID_OPERATION/i.test(x)),[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
