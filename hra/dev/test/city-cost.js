// GAME_URL=http://127.0.0.1:8080/ node test/city-cost.js
// SwiftShader: oddelené meranie simulácie a synchronizovaných snímok.
const {open}=require('./run');
const assert=require('node:assert/strict');
process.env.INIT=`localStorage.setItem('zakladna_kobalt_nastavenia4',JSON.stringify({profile:'${process.env.PROFILE||'low'}',res:1,autoQ:false}));
  let seed=12345;
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);`;
(async()=>{
  const {browser,page,errors}=await open({w:+process.env.VW||1920,h:+process.env.VH||1080});
  try {
    page.setDefaultTimeout(240000);
    const load=await page.evaluate(()=>{
      if(!window.__game)throw Error(document.querySelector('#loadtxt').textContent);
      window.__game.testMode=true;
      return performance.now();
    });
    console.log({load});
    await page.click('#startbtn');
    if(process.env.OUTJSON||process.env.PROBE_ENTRY)await page.evaluate(require('./frame-cost'));
    const result=await page.evaluate(({samples,capture,breakdown,probe})=>{
      const g=window.__game,r=g.renderer,gl=r.getContext(),pixel=new Uint8Array(4);
      if ('station' in g && !g.station) throw Error("Stanica sa nenačítala");
      r.info.autoReset=false;
      const tags=new Map();
      const totals={};
      if(breakdown){
        for(const [name,group] of Object.entries({build:g.city.tiles,roads:g.city.roadTiles,infra:g.infra.tiles,lamps:g.city.lampTiles,trees:g.plots.veg.tiles})){
          for(const m of group||[])tags.set(m,name);
        }
        g.facade.mesh.traverse(o=>tags.set(o,'facade'));
        const render=r.renderBufferDirect;
        r.renderBufferDirect=function(camera,scene,geometry,mat,o,group){
          const n=r.info.render.triangles;
          render.apply(this,arguments);
          const key=tags.get(o)||[mat.type,mat.id,o.isInstancedMesh?'inst':'mesh',o.name,o.parent?.name].join('-');
          const stat=totals[key]||=[0,0];
          stat[0]++;stat[1]+=r.info.render.triangles-n;
        };
      }
      function draw(name){
        for(const k in totals)delete totals[k];
        r.info.reset();
        const t=performance.now();
        g.render();
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        const {calls,triangles}=r.info.render;
        const ms=performance.now()-t;
        if(capture&&name)window[name]=r.domElement.toDataURL();
        return {calls,triangles,ms,...(breakdown?{groups:{...totals}}:{})};
      }
      function step(){g.frame(1/60);g.input.endFrame();}
      // Rovnaké auto v rovnakom boxe aj pri inom poradí náhodných volaní AI.
      const dist=v=>v.body.position.distanceTo(g.player.body.position);
      const old=g.vehicles.filter(v=>v.parked&&v.spec).sort((a,b)=>dist(a)-dist(b))[0];
      const {ax,az,rot}=old.spawn;
      const car=new old.constructor(ax,az,rot,false,'sedan',0,0);
      car.parked=car.ctrl.handbrake=true;
      car.bay=old.bay;
      const list=g.parkedMgr.list;
      list[list.indexOf(old)]=car;
      old.remove();
      g.vehicles.push(car);
      g.input.keys.add('KeyW');
      for(let i=0;i<60;i++)step();
      g.input.keys.clear();
      const foot=draw('walkShot');

      const detail={};
      let frame=-1;
      if(probe){
        for(const k in window.__acc)window.__acc[k]=0;
        car.body.addEventListener('collide',e=>{
          if(frame>=0&&!detail.firstContact)detail.firstContact={
            frame,kind:e.body.userData?.kind,speed:e.contact.getImpactVelocityAlongNormal()};
        });
      }
      const start=performance.now();
      g.enterVehicle(car);
      if(probe)detail.enter=performance.now()-start;
      step();
      const entry=performance.now()-start;
      if(probe)detail.costs=window.__frameCosts();
      const vehicle=draw('driveShot'),times=[],wall=[];
      const fullDetail=car.chassisGroup.visible&&!car.farModel?.visible&&car.wheelMeshes.every(m=>m.visible);
      g.input.keys.add('KeyW');
      const acc=window.__acc;
      if(acc)window.traceSteps=[];
      for(let i=0;i<600;i++){
        if(probe)frame=i;
        if(acc)for(const k in acc)acc[k]=0;
        const t=performance.now();step();times.push(performance.now()-t);
        if(acc)window.traceSteps.push({f:i,t:+times[i].toFixed(2),costs:window.__frameCosts(),dents:car.dents||0,scratches:car.scratches?.length||0});
        if(i<samples){draw();wall.push(performance.now()-t);}
      }
      g.input.keys.clear();
      const driving=g.player.inVehicle===car;
      g.exitVehicle(true);
      step();
      times.sort((a,b)=>a-b);
      wall.sort((a,b)=>b-a);
      const fps=a=>a.length?1000*a.length/a.reduce((x,y)=>x+y):null;
      const lod=[0,0,0];
      let omitted=0;
      for(const tile of g.city.tiles){
        const {geometry,userData}=tile;
        if(!tile.visible||userData.lod===undefined)continue;
        lod[userData.lod]++;
        const counts=geometry.userData.lodCounts;
        if(!counts[2]||counts[0]!==geometry.index.count||counts[1]<counts[2]||
          counts[1]>counts[0]||geometry.drawRange.count!==counts[userData.lod])throw Error('Chybné LOD');
        omitted+=(counts[0]-geometry.drawRange.count)/3;
      }
      return {fullDetail,lod,...(probe?{detail}:{}),omitted,worker:g.fleetWorker,ktx:g.ktxMaps,pbr:g.pbrState,ax,az,frames:wall.length,fps:fps(wall),low:wall.length>=100?fps(wall.slice(0,Math.ceil(wall.length/100))):null,worst:wall[0],foot,entry,vehicle,model:car.name,driving,exited:!g.player.inVehicle,
        mean:times.reduce((a,b)=>a+b)/times.length,p99:times[Math.ceil(times.length*.99)-1],max:times[599],
        npcs:g.civilians.length+g.soldiers.length+g.ais.length,
        traffic:g.vehicles.filter(v=>v.traffic||v.isBus).length,
        shadows:r.shadowMap.enabled,width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,postWidth:g.composer?.renderTarget1.width,postHeight:g.composer?.renderTarget1.height,gl:gl.getError()};
    },{samples:Number(process.env.SAMPLES||0),capture:!!process.env.SHOTS,breakdown:!!process.env.BREAKDOWN,probe:!!process.env.PROBE_ENTRY});
    if(process.env.OUTJSON)require('node:fs').writeFileSync(process.env.OUTJSON,JSON.stringify(await page.evaluate(()=>window.traceSteps)));
    if(process.env.SHOTS){
      const fs=require('node:fs');
      fs.mkdirSync(process.env.SHOTS,{recursive:true});
      for(const name of ['walkShot','driveShot']){
        const data=await page.evaluate(key=>window[key],name);
        fs.writeFileSync(require('node:path').join(process.env.SHOTS,name+'.png'),Buffer.from(data.split(',')[1],'base64'));
      }
    }
    console.log(JSON.stringify(result));
    console.log(errors.filter(e=>/meshopt|ktx|basis|shader error|pageerror/i.test(e)).slice(0,4));
    if(process.env.CHECK_ASSETS){
      assert(result.worker && result.lod.every(n=>n>0) && result.omitted>0);
      assert(result.fullDetail && result.ktx===4 && result.pbr==='ok');
    }
    assert(result.driving&&result.exited&&!result.gl);
    assert(!errors.some(x=>/pageerror|shader error/i.test(x)),errors.join('\n'));
    if(!process.env.BASELINE){
      assert(!result.npcs&&!result.traffic&&!result.shadows);
      assert(Math.min(result.width,result.height)>=1080);
      assert.equal(result.width,result.postWidth);
      assert.equal(result.height,result.postHeight);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
