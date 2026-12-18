const {open}=require('./run');
const assert=require('node:assert/strict');
process.env.INIT=`localStorage.setItem('zakladna_kobalt_nastavenia4',JSON.stringify({profile:'${process.env.PROFILE||'low'}',res:1,autoQ:false}))`;
(async()=>{
 const {browser,page,errors}=await open({w:640,h:360});
 try{
  page.setDefaultTimeout(240000);
  console.log('ready',await page.evaluate(()=>{window.g=window.__game;g.testMode=true;return [performance.now(),g.renderer.info.render]}));
  await page.click('#startbtn');
  const result=await page.evaluate(()=>{
    const r=g.renderer,original=r.renderBufferDirect,by=new Map(),initial=r.domElement.width;
    r.renderBufferDirect=function(cam,scene,geo,mat,obj,group){
      const size=(group?.count||geo.index?.count||geo.attributes.position.count)/3;
      const n=obj.isInstancedMesh?obj.count:1;
      const row=by.get(geo)||[0,0,size,mat.type,mat.map?.image?.width,obj.name,geo.boundingSphere?.radius?.toFixed(1),obj.frustumCulled];
      row[0]+=size*n;row[1]++;by.set(geo,row);
      return original.apply(this,arguments);
    };
    const frames=n=>{const t=[];for(let i=0;i<n;i++){const start=performance.now();g.frame(1/60);g.input.endFrame();t.push(performance.now()-start);}t.sort((a,b)=>a-b);return [.5,.95,.99,1].map(f=>+t[Math.min(t.length-1,Math.floor(t.length*f))].toFixed(2));};
    const render=()=>{by.clear();const t=performance.now();g.render();const gl=r.getContext();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));return {ms:Math.round(performance.now()-t),...r.info.render,programs:r.info.programs.length,top:[...by.values()].sort((a,b)=>b[0]-a[0]).slice(0,15)};};
    frames(10);
    const foot=render(),v=g.vehicles.filter(v=>v.parked&&v.spec).sort((a,b)=>a.body.position.distanceTo(g.player.body.position)-b.body.position.distanceTo(g.player.body.position))[0];
    g.enterVehicle(v);frames(4);
    const car=render();
    g.input.keys.add('KeyW');const times=frames(180);g.input.keys.delete('KeyW');
    return {foot,car,times,model:v.name,widths:[initial,r.domElement.width],entered:g.player.inVehicle===v,gl:r.getContext().getError()};
  });
  console.log(JSON.stringify(result,null,0));
  assert(result.entered&&result.gl===0&&result.widths[0]===1920&&result.widths[1]===1920);
  assert(!errors.some(x=>x.startsWith('pageerror')));
 }finally{console.log(errors.slice(0,4).map(x=>x.slice(0,180)));await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
