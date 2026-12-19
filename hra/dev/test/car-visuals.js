// Z dev spusti node test/car-visuals.js. Kontroluje skutočné modely po štarte hry.
const {open}=require('./run');
const assert=require('node:assert/strict');

function inspectCars(){
  const g=window.__game, Car=g.vehicles.find(v=>v.spec).constructor;
  const check=(test,info)=>{if(!test)throw Error(info);};
  g.skipHud=true;g.wanted.disabled=true;
  const rows=[];
  const step=(...keys)=>{
    for(const k of keys)g.input.keys.add(k);
    g.frame(1/30);g.input.endFrame();g.input.keys.clear();
  };
  for(let id=0;id<12;id++){
    const v=new Car(-480,-250,-Math.PI/2,false,id===10?'jeep':'sedan',id===11?0:1,id<9?id:-1);
    const spec=v.spec || v.motorSpec;
    g.vehicles.push(v);
    if(v.spec){
      for(let j=0;j<4;j++)check(spec.compactRims[j].index.count<spec.rims[j].index.count/2,v.name+' ľahšie kolesá');
      v.root.position.copy(v.body.position);
      g.camera.position.copy(v.root.position);
      g.camera.position.z+=g.camera.projectionMatrix.elements[5]*g.renderer.domElement.height/1450*spec.radius*45;
      g._perf.cullT=0;
      g.perfCull();
      check(v.compactRims && v.wheelMeshes[0].children[0].geometry===spec.compactRims[0],v.name+' vzdialené kolesá');
    }
    g.enterVehicle(v);
    if(v.spec)check(v.wheelMeshes[0].children[0].geometry===spec.rims[0],v.name+' detail pri nastúpení');
    for(let i=0;i<20;i++)step();
    const L=v.lightRig;
    check(L.rig.visible && !L.beam && L.signals.length===2,v.name+' svetlá');
    check(g.headL.intensity>0 && g.flash.intensity===g.headL.intensity &&
      g.headL.position.distanceTo(g.flash.position)>.95,v.name+' dvojica svetlometov');
    for(const geo of Object.values(spec.lenses)){
      geo.computeBoundingBox();
      const bounds=geo.boundingBox,edge=spec.length/2+.06;
      check(bounds.min.z>=-edge && bounds.max.z<=edge,v.name+' presah svetiel');
    }
    for(const [side,key] of ['KeyA','KeyD'].entries()){
      let blink=false;
      for(let j=0;j<14;j++){
        step(key);
        check(!L.signals[1-side].visible,v.name+' opačná smerovka');
        blink ||= L.signals[side].visible;
      }
      check(blink,v.name+' smerovka '+key);
    }
    const before=L.tailMat.color.getHex();
    step('Space');
    check(v.lightState.brake && L.tailMat.color.getHex()!==before,v.name+' brzda');
    for(let j=0;j<20;j++)step('KeyS');
    check(v.lightState.rev && L.revs[0].visible,v.name+' spiatočka');
    // Pri vyvesení aj plnom stlačení musia kolesá zostať v podbehoch.
    v.body.quaternion.setFromEuler(0,0,Math.PI/2);
    v.syncPrev();v.interpolate(1);
    for(const travel of [.1,.74]){
      for(const wheel of v.vehicle.wheelInfos)wheel.suspensionLength=travel;
      v.updateWheels();
      v.wheelMeshes.forEach((w,i)=>{
        const [x,z,r]=spec.wheels[i];
        check(Math.abs(w.position.y+spec.base-r)<.091 && Math.abs(w.position.x-x)<.001 &&
          Math.abs(w.position.z-z)<.001,v.name+' uloženie kolesa');
      });
    }
    let tris=0;
    v.root.traverseVisible(m=>{
      if(!m.geometry)return;
      const geom=m.geometry;
      tris+=(geom.index?.count||geom.attributes.position.count)/3;
      for(const key of ['position','normal'])if(geom.attributes[key])
        check(geom.attributes[key].array.every(Number.isFinite),v.name+' '+key);
    });
    rows.push([v.name,Math.round(tris)]);
    g.exitVehicle(true);
    v.remove();
    g.lifeTick(.05);
    check(!g.headL.intensity && !g.flash.intensity,v.name+' po vystúpení');
  }
  g.flashOn=true;
  g.lifeTick(.05);
  check(g.flash.intensity>0 && g.flash.angle===.42 && !g.headL.intensity,'baterka');
  return {worker:g.fleetWorker,rows};
}
(async()=>{
  const {browser,page,errors}=await open({w:+process.env.VW||720,h:+process.env.VH||405});
  try {
    page.setDefaultTimeout(180000);
    await page.evaluate(()=>{window.__game.testMode=true;});
    await page.fill('#nick','Miro'); await page.click('#startbtn');
    await page.waitForFunction(()=>window.__game.started);
    console.log(await page.evaluate(inspectCars));
    assert.deepEqual(errors.filter(e=>/^(pageerror|error):/.test(e)),[]);
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
