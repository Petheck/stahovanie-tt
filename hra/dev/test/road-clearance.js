// Spusti po build.sh cez node test/road-clearance.js. REPORT_ONLY=1 na
// porovnanie s predchádzajúcim HTML. Test nevolá generátor RoadSpace.
const {open} = require('./run');
const assert = require('node:assert/strict');

function survey() {
  const g=window.__game, c=g.city, o=g.colliders, fences=g.plots.secs;
  const {inDistrict,ROAD_CLS}=window.__dbg;
  const segments=[], counts={}, conflicts={}, examples=[];
  let roads=0,tracks=0;
  for (const {pts:p,cls,name} of c.lines) {
    if ((cls!==11 && (cls<1 || cls>7)) || !p.some((x,i)=>i%2===0 && inDistrict(x,p[i+1]))) continue;
    if(cls===11) tracks++; else roads++;
    const h=ROAD_CLS[cls].w/2;
    for (let i=2;i<p.length;i+=2) {
      const [x,z,u,v]=p.slice(i-2,i+2);
      if (x===u && z===v) continue;
      segments.push({x,z,u,v,h,name,xa:Math.min(x,u)-h,xb:Math.max(x,u)+h,
        za:Math.min(z,v)-h,zb:Math.max(z,v)+h});
    }
  }

  // Minimálna vzdialenosť dvoch úsečiek vrátane priečneho kríženia.
  function point(a,b,x,z,u,v) {
    const dx=u-x,dz=v-z,t=Math.max(0,Math.min(1,((a-x)*dx+(b-z)*dz)/(dx*dx+dz*dz||1)));
    return Math.hypot(a-x-dx*t,b-z-dz*t);
  }
  function distance(a,b,e,f,{x,z,u,v}) {
    const dx=u-x,dz=v-z,ex=e-a,ez=f-b;
    if (((a-x)*dz-(b-z)*dx)*((e-x)*dz-(f-z)*dx)<0 &&
        ((x-a)*ez-(z-b)*ex)*((u-a)*ez-(v-b)*ex)<0) return 0;
    return Math.min(point(a,b,x,z,u,v),point(e,f,x,z,u,v),point(x,z,a,b,e,f),point(u,v,a,b,e,f));
  }
  function test(key,x,z,xa,za,xb,zb,hit) {
    counts[key]=(counts[key]||0)+1;
    for (const s of segments) {
      if (s.xa>xb || s.xb<xa || s.za>zb || s.zb<za || !hit(s)) continue;
      conflicts[key]=(conflicts[key]||0)+1;
      if(examples.length<8)examples.push([key,s.name,Math.round(x),Math.round(z)]);
      break;
    }
  }
  function barrier(key,a,b,e,f,pad) {
    test(key,a,b,Math.min(a,e)-pad,Math.min(b,f)-pad,Math.max(a,e)+pad,Math.max(b,f)+pad,
      s=>distance(a,b,e,f,s)<s.h+pad-.001);
  }
  for(let i=0;i<fences.t.length;i++) {
    const type=fences.t[i];
    barrier('fence',fences.x1[i],fences.z1[i],fences.x2[i],fences.z2[i],type===4 ? .4 : type===3 ? .14 : .08);
  }
  for(let i=0;i<o.n;i++) {
    const [x,z,a,w,h,d,y]=o.L.subarray(i*7,i*7+7);
    if (!inDistrict(x,z) || y-h>2.6) continue;
    const type=o.src[i*3],key=type===1 ? o.kinds[o.src[i*3+1]] : ['other','','lamp','blamp','rail'][type];
    const t=w>d ? a+Math.PI/2 : a, dx=Math.sin(t)*Math.max(w,d), dz=Math.cos(t)*Math.max(w,d);
    barrier(key,x-dx,z-dz,x+dx,z+dz,Math.min(w,d));
  }
  for(const {x,z,hidden} of g.signs.list)if(!hidden)barrier('sign',x,z,x,z,.1);
  const items=g.plots.veg.items;
  for(let i=0;i<items.length;i+=4)barrier('tree',items[i],items[i+1],items[i],items[i+1],.25);

  // V úzkych uličkách medzi garážami meraj voľný prejazd okolo osi
  // podľa skutočných otočených kvádrov fyziky, nie šírky asfaltovej textúry.
  function box(key,x,z,w,d,a) {
    const cos=Math.cos(a),sin=Math.sin(a),r=Math.hypot(w,d);
    const ux=w*cos,uz=-w*sin,vx=d*sin,vz=d*cos;
    const A=[x-ux-vx,z-uz-vz],B=[x+ux-vx,z+uz-vz],C=[x+ux+vx,z+uz+vz],D=[x-ux+vx,z-uz+vz];
    test(key,x,z,x-r,z-r,x+r,z+r,s=>{
      const dx=s.x-x,dz=s.z-z;
      if(Math.abs(dx*cos-dz*sin)<w && Math.abs(dx*sin+dz*cos)<d)return true;
      return Math.min(distance(...A,...B,s),distance(...B,...C,s),distance(...C,...D,s),distance(...D,...A,s))<1.2;
    });
  }
  for(let i=0;i<c.n;i++){
    if(c.outD[i])continue;
    const a=c.ba[i],co=Math.cos(a),si=Math.sin(a);
    for(let j=c.rOff[i];j<c.rOff[i]+c.rCnt[i];j++) {
      const [x,z,w,d]=c.rects.subarray(j*4,j*4+4);
      box('building',c.bx[i]+x*co-z*si,c.bz[i]+z*co+x*si,w,d,-a);
    }
  }
  const kerbs=g.kerbs.boxes;
  for(let i=0;i<kerbs.length;i+=5)if(inDistrict(kerbs[i],kerbs[i+1]))box('kerb',...kerbs.subarray(i,i+5));
  return {roads,tracks,segments:segments.length,counts,conflicts,examples};
}

// Pravý pruh na Kláštorskej. Auto umiestnime iba na začiatku,
// potom 3 sekundy beží rovnaká fyzika a ovládanie ako pri jazde.
function drive() {
  const g=window.__game,len=Math.hypot(29,73),dx=-29/len,dz=-73/len;
  const x=-2135+dx*8-dz*2.15,z=-47+dz*8+dx*2.15;
  // Rovnaký Mercedes aj pri inom poradí náhodne zaparkovaných vozidiel.
  const car=new window.__dbg.Car(x,z,Math.atan2(-dx,-dz),false,'sedan',0,4);
  g.vehicles.push(car);
  g.god=true;
  g.enterVehicle(car);
  const b=car.body;
  b.position.set(g.world.localX(x),window.__dbg.TERR.hObj(x,z)+car.spec.base+.04,g.world.localZ(z));
  b.quaternion.setFromEuler(0,Math.atan2(-dx,-dz),0);
  b.velocity.set(dx*12,0,dz*12);
  b.angularVelocity.setZero();
  b.aabbNeedsUpdate=true;
  b.wakeUp();
  car.syncPrev();
  g.input.enabled=true;
  g.input.keys.add('KeyW');
  const contacts=new Set();
  for(let i=0;i<180;i++){
    g.frame(1/60);
    g.input.endFrame();
    for(const {bi,bj} of g.physics.contacts) {
      const other=bi===b?bj:bj===b?bi:null;
      if(['fence','prop','building','kerb','tree','sign'].includes(other?.userData?.kind))contacts.add(other.userData.kind);
    }
  }
  g.input.keys.delete('KeyW');
  const u=g.world.absX(b.position.x)-x,v=g.world.absZ(b.position.z)-z;
  return {car:car.name,advance:dx*u+dz*v,side:dx*v-dz*u,contacts:[...contacts],driving:g.player.inVehicle===car};
}

function visibility() {
  const g=window.__game,c=g.city,p=g.plots;
  const counts={},missing={};
  for(const [x,z] of [[-2139.6,-59],[-3108,439.6],[-3360,-98],[-1490,544]]){
    g.camera.position.set(g.world.localX(x),3.8,g.world.localZ(z));
    g.player.inVehicle.body.velocity.set(40,0,0);
    for(const layer of [c,p,g.infra,g.signs]){layer.visT=0;layer.update(1/60);}
    for(const [key,tiles] of Object.entries({buildings:c.tiles,roads:c.roadTiles,lamps:c.lampTiles,
      signs:g.signs.tiles,infra:g.infra.tiles,fences:p.tiles,trees:p.treeTiles,bushes:p.bushTiles})){
      for(const m of tiles){
        const geo=m.geometry,s=m.isInstancedMesh?m.boundingSphere:geo.boundingSphere;
        if(!s)continue;
        // Zahŕňa pozíciu kamery aj miesto o pol sekundy jazdy ďalej.
        const near=[x,x+20].some(u=>{
          if(key!=='buildings' && key!=='roads')return Math.hypot(s.center.x-u,s.center.z-z)-s.radius<=350;
          const {min,max}=geo.boundingBox;
          return Math.hypot(Math.max(min.x-u,0,u-max.x),Math.max(min.z-z,0,z-max.z))<=350;
        });
        if(!near)continue;
        counts[key]=(counts[key]||0)+1;
        if(!m.visible || (key==='buildings' && (m.userData.lod!==0 || geo.drawRange.count!==geo.userData.lodCounts[0])))
          missing[key]=(missing[key]||0)+1;
      }
    }
  }
  return {counts,missing};
}

(async()=>{
  const {browser,page,errors}=await open({w:1920,h:1080,before:async page=>{
    if(process.env.GAME_URL && process.env.HTML)
      await page.route(process.env.GAME_URL,r=>r.fulfill({path:process.env.HTML,contentType:'text/html'}));
  }});
  try {
    page.setDefaultTimeout(180000);
    await page.evaluate(()=>{window.__game.testMode=true;});
    const result=await page.evaluate(survey);
    console.log(result);
    await page.click('#startbtn');
    await page.waitForFunction(()=>window.__game.started);
    const trip=await page.evaluate(drive),detail=await page.evaluate(visibility);
    console.log(trip,detail);
    assert(!errors.some(x=>/pageerror|shader error/i.test(x)),errors.join('\n'));
    if(process.env.REPORT_ONLY)return;
    assert(result.roads>=686 && result.tracks>=9 && result.counts.fence>8500 && result.counts.rail>0);
    assert.deepEqual(result.conflicts,{});
    assert(trip.driving && trip.advance>32 && Math.abs(trip.side)<1);
    assert.deepEqual(trip.contacts,[]);
    assert(detail.counts.buildings>0 && detail.counts.signs>0 && detail.counts.roads>0);
    assert.deepEqual(detail.missing,{});
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
