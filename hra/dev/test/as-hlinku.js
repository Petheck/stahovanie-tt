const {open}=require('./run'),fs=require('node:fs'),assert=require('node:assert/strict');
process.env.FIXED_PARKING='1';
process.env.INIT='let seed=12345;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);';
(async()=>{
 const {browser,page,errors}=await open({w:+process.env.VW||800,h:+process.env.VH||450});
 try{
  page.setDefaultTimeout(180000);
  await page.waitForFunction(()=>window.__game?.loadedUI);
  await page.evaluate(()=>window.__game.testMode=true);
  await page.click('#startbtn');
  // Kolízne lúče v súradniciach stanice. Brány musia byť priechodné
  // aj s rezervou pre postavu, odstavná plocha a bufet majú pevné telesá.
  const data=await page.evaluate(()=>{
    const g=window.__game,{B,bodies}=g.station,V=g.player.body.position.constructor;
    const point=(s,d)=>{
      const [x,z]=B.W(s,d);
      return new V(g.world.localX(x),1.15,g.world.localZ(z));
    };
    function hit(s,d,end){
      let blocked=false;
      g.physics.raycastAll(point(s,d),point(s,end),{},r=>{if(bodies.includes(r.body))blocked=true;});
      return blocked;
    }
    const gates=[-1.98,19.5].map(s=>[-.47,0,.47].every(dx=>!hit(s+dx,47,31.9)));
    const parked=[15.995,19.895,23.795].map(d=>hit(40.5,d-1.6,d+1.6));
    const clear=[7.8,25.4,33].every(s=>!hit(s,14,25.8)) &&
      [17.945,21.845].every(d=>!hit(40.5,d-.45,d+.45));
    // Ploty majú vlastné kolízie mimo station.bodies. Kontroluj aj úseky pri tabuľke.
    const S=g.plots.secs;
    let fences=0;
    for(let i=0;i<S.t.length;i++){
      if(Math.abs(S.x1[i]-B.o[0])>60||Math.abs(S.z1[i]-B.o[1])>60)continue;
      const [x,z]=B.L((S.x1[i]+S.x2[i])/2,(S.z1[i]+S.z2[i])/2);
      if(x>-5.9&&x<6.65&&z>32&&z<41)fences++;
    }
    return {gates,parked,clear,fences,bufet:hit(14.5,44,37),bays:g.city.bays.filter(b=>b.station).length,
      replaced:[9698,9699].every(i=>g.city.heroSkip.has(i)&&!g.city.rCnt[i])};
  });
  console.log(data);
  const dir=__dirname+'/../out/'+(process.env.LABEL||'as');
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(dir+'/data.json',JSON.stringify(data));
  const roadViews=[['fork',18,43,69,18,0,68.99,91],['cross',25,1.7,47,26,.1,58,86],['driver',9,1.6,55,22,0,75,92],['forkNight',9,1.6,55,22,0,75,92],['approach',15,1.65,86,12,1,51,86]];
  const busViews=[['bus',25.5,2.1,14.4,36,1.65,19.65,73],['detail',28.6,2.1,11.1,35.6,1.54,16.75,77],['rear',51,3.8,26,44,1.35,20,91],['night',26,2.3,17,36,1.45,19.55,77]];
  for(const a of process.env.BUSES ? busViews : process.env.FORK ? roadViews : [['bikes',-13,1.05,44,-13,.72,39.65,95],['board',-2,1.58,41,-4,1.4,36,73],['top',11,76,44,11,0,43.99,83],['street',13,2.65,76,15,3.8,37,90],['detail',3,1.7,57,3,2,36,88],['bus',26,2,14,36,1.6,19.8,78],['entrance',-2,1.8,50,-2,2.25,37,96],['night',13,2.65,76,15,3.8,37,90]]){
   const img=await page.evaluate(([name,s,h,d,ts,th,td,fov])=>{
    const g=window.__game,B=g.station.B,[x,z]=B.W(s,d),[tx,tz]=B.W(ts,td);
    g.player.body.position.set(g.world.localX(x),1,g.world.localZ(z));
    g.cameraRig.yaw=Math.atan2(x-tx,z-tz);
    for(let i=0;i<45;i++){g.frame(1/60);g.input.endFrame()}
    g.setTimeRaw((name==='night'||name==='forkNight')?22:13.5);
    const c=g.camera;c.position.set(g.world.localX(x),h,g.world.localZ(z));c.lookAt(g.world.localX(tx),th,g.world.localZ(tz));
    c.fov=2*Math.atan(Math.tan(fov*Math.PI/360)/c.aspect)*180/Math.PI;c.updateProjectionMatrix();c.updateMatrixWorld();
    g.vm2.root.visible=false;g.fpView=false;g.player.model.root.visible=false;g._perf.cullT=0;g.perfCull();g.render();
    return g.canvas.toDataURL('image/jpeg',.97);
   },a);
   fs.writeFileSync(dir+'/'+a[0]+'.jpg',Buffer.from(img.split(',')[1],'base64'));console.log(a[0]);
  }
  assert.equal(data.fences,0);
  assert(data.clear&&data.gates.every(Boolean)&&data.parked.every(Boolean)&&data.bufet&&data.replaced&&data.bays>=4);
  assert.deepEqual(errors.filter(x=>/pageerror|shader error|INVALID_OPERATION/i.test(x)),[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
