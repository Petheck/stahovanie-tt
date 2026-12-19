// DISTRICT=1 pre trasu Stanica – Letisko, pôvodne od gymnázia. Riadený presun po GPS,
// nie test autonómneho šoférovania. Vlastnosti vozidiel preveruje fleet.js.
const {open}=require('./run');
const assert=require('node:assert/strict');
process.env.INIT="localStorage.setItem('zakladna_kobalt_nastavenia4',JSON.stringify({profile:'low',res:1,autoQ:false}))";
process.env.INIT+=';let seed=12345;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);';
(async()=>{
  const {browser,page,errors}=await open({w:+process.env.VW||640,h:+process.env.VH||360});
  try {
    page.setDefaultTimeout(240000);
    const cdp=await page.context().newCDPSession(page);
    await page.evaluate(()=>{window.__game.testMode=true;});
    await page.click('#startbtn');
    const district=process.env.DISTRICT==='1';
    const approach=process.env.APPROACH;
    const setup=await page.evaluate(([district,approach])=>{
      const g=window.__game, [x,z]=approach==='west'?[-1690.5,249.5]:approach==='east'?[-1490,544]:district?[-3486,-107]:window.__dbg.PDATA.spawn;
      g.god=true;
      const car=g.vehicles.find(v=>v.parked&&v.spec);
      g.enterVehicle(car);
      const points=g.nav.route(x,z,-1440,180);
      if(!points?.length)throw Error('Chýba trasa');
      const path=[];
      let length=0;
      for(let i=2;i<points.length;i+=2){
        const ax=points[i-2],az=points[i-1],dx=points[i]-ax,dz=points[i+1]-az;
        const d=Math.hypot(dx,dz);
        if(d<.001)continue;
        path.push({ax,az,dx,dz,d,start:length,h:Math.atan2(dx,dz)});
        length+=d;
      }
      window.routeTest={car,path,length};
      g.renderer.info.autoReset=false;
      return {x,z,end:points.slice(-2),length,car:car.name};
    },[district,approach]);
    console.log(setup);
    assert(setup.length>(approach?180:2000)&&Math.hypot(setup.end[0]+1440,setup.end[1]-180)<1);
    for(let leg=0;leg<Number(process.env.LEGS||4);leg++){
      const result=await page.evaluate(reverse=>{
        const {car,path,length}=window.routeTest,g=window.__game,b=car.body;
        const speed=45,N=Math.ceil(length*60/speed);
        const draws=[],blockers=new Set();
        const onContact=({body})=>{
          const kind=body.userData?.kind;
          if(kind==='tree'||kind==='kerb')blockers.add([kind,Math.round(g.world.absX(b.position.x)),Math.round(g.world.absZ(b.position.z))].join(' '));
        };
        b.addEventListener('collide',onContact);
        let index=reverse?path.length-1:0,peakTrees=0,peakBodies=0,peakContacts=0;
        for(let i=0;i<N;i++){
          const dist=reverse?length-i*speed/60:i*speed/60;
          while(index+1<path.length && path[index+1].start<dist)index++;
          while(index>0 && path[index].start>dist)index--;
          const seg=path[index],t=(dist-seg.start)/seg.d,h=seg.h+(reverse?Math.PI:0);
          const x=seg.ax+t*seg.dx,z=seg.az+t*seg.dz;
          b.position.set(g.world.localX(x),window.__dbg.TERR.hObj(x,z)+car.spec.base+.08,g.world.localZ(z));
          b.quaternion.setFromEuler(0,h+Math.PI,0);
          b.velocity.set(Math.sin(h)*speed,0,Math.cos(h)*speed);
          b.angularVelocity.setZero();b.aabbNeedsUpdate=true;
          g.frame(1/60);
          g.input.endFrame();
          peakContacts=Math.max(peakContacts,g.physics.contacts.length);
          peakBodies=Math.max(peakBodies,g.physics.bodies.length);
          const trees=g.plots.veg.bodies.reduce((n,b)=>n+(b.userData.treeIdx>=0),0);
          if(trees>peakTrees)peakTrees=trees;
          if(i===0||i===Math.floor(N/2)||i===N-1){
            g.renderer.info.reset();
            g.render();
            const {calls,triangles}=g.renderer.info.render;
            draws.push({calls,triangles});
          }
        }
        b.removeEventListener('collide',onContact);
        return {blockers:[...blockers],steps:N,draws,peakTrees,peakBodies,peakContacts,
          active:g.physics.bodies.filter(b=>b.type!==2&&b.sleepState!==2).length,
          preStep:g.physics._listeners?.preStep?.length,programs:g.renderer.info.programs.length,
          driving:g.player.inVehicle===car,
          ai:g.civilians.length+g.soldiers.length+g.ais.length+g.wanted.units.length,
          vehicles:g.vehicles.length,gl:g.renderer.getContext().getError(),...g.renderer.info.memory};
      },leg%2);
      await cdp.send('HeapProfiler.collectGarbage');
      const heap=await cdp.send('Runtime.getHeapUsage');
      const dom=await cdp.send('Memory.getDOMCounters');
      console.log(leg,{...result,dom},Math.round(heap.usedSize/1e6),'MB JS');
      if(district)assert.deepEqual(result.blockers,[]);
      assert(result.driving&&!result.ai&&!result.gl&&result.peakTrees>0);
    }
    assert(!errors.some(x=>/pageerror|shader error/i.test(x)),errors.join('\n'));
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
