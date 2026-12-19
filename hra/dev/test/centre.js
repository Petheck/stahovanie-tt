// Spustenie cez HTTP ako pri environment.js. SHOTS nastaví priečinok snímok.
const {open}=require('./run');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const profile='balanced';
process.env.INIT=`localStorage.setItem('zakladna_kobalt_nastavenia4',JSON.stringify({profile:'${profile}',autoQ:false}))`;
(async()=>{
  const {browser,page,errors}=await open();
  try {
    page.setDefaultTimeout(180000);
    await page.evaluate(()=>{window.g=window.__game;g.testMode=true;});
    await page.click('#startbtn');
    await page.waitForFunction(()=>g.started && g.pbrState!=='loading');
    const stats=await page.evaluate(()=>{
      const c=g.city, plan=c.centre;
      const stats=['Teplická','Winterova','Nitrianska','Hviezdoslavova','Námestie slobody','Rázusova'].map(name=>{
        const lines=c.lines.filter(l=>l.name===name && (name==='Teplická'||name==='Winterova'||l.apron));
        const walls=plan.walls.filter(w=>w.street===name);
        const shops=walls.flatMap(w=>w.shops);
        return {name,lines:lines.length,paved:lines.filter(l=>l.apron).length,
          fronts:new Set(walls.map(w=>w.id)).size,shops:shops.length,plates:walls.filter(w=>w.plate).length,
          ids:new Set(shops.map(s=>s.index)).size};
      });
      const stops=g.mhd?.lines.flatMap(l=>l.route.stops.map(s=>s.name)) || [];
      const signs=g.signs.list.filter(s=>s.plates[0][0]==='zebra').filter(s=>{
        const r=c.nearestRoad(s.x,s.z,7,1,6);
        return r && c.lines[r.li].apron && r.d<3.5;
      });
      // Skontroluj priestor pre hráča pozdĺž osi zebry a do otvorenej strany zastávok.
      const {L,src,kinds,n}=g.colliders, blocked=new Set();
      const obstacles=[];
      for(let i=0;i<n;i++) {
        const k=kinds[src[3*i+1]];
        if(src[3*i]===5)obstacles.push([i*7,'pillar']);
        if(src[3*i]===1 && /^(city|patio|drinking)/.test(k)) obstacles.push([i*7,k]);
      }
      function clearance(x,z){
        for(const [j,k] of obstacles){
          const dx=x-L[j], dz=z-L[j+1], a=L[j+2];
          const du=Math.abs(dx*Math.cos(a)-dz*Math.sin(a))-L[j+3];
          const dv=Math.abs(dx*Math.sin(a)+dz*Math.cos(a))-L[j+5];
          if(Math.hypot(Math.max(0,du),Math.max(0,dv))<.32)blocked.add(k+' '+L[j]+','+L[j+1]);
        }
      }
      let crossings=0;
      for(const line of c.lines) {
        if(line.cls!==12)continue;
        const p=line.pts;
        for(let i=2;i<p.length;i+=2){
          const x=p[i-2],z=p[i-1],dx=p[i]-x,dz=p[i+1]-z;
          const rd=c.nearestRoad(x+dx/2,z+dz/2,7,1,6);
          if(!rd || !c.lines[rd.li].apron)continue;
          crossings++;
          const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)*4));
          for(let j=0;j<=steps;j++)clearance(x+dx*j/steps,z+dz*j/steps);
        }
      }
      const shelters=g.infra.items.cityStop;
      for(let i=0;i<shelters.length;i+=4){
        for(let d=0;d<1.6;d+=.2)
          clearance(shelters[i]-d*Math.sin(shelters[i+2]),shelters[i+1]-d*Math.cos(shelters[i+2]));
      }
      const arcade=plan.arcade, cinema=plan.walls.find(w=>w.landmark==='Kino Fontána');
      for(let d=0;d<arcade.len;d+=.25)clearance(arcade.x+d*arcade.ux+arcade.nx*1.35,arcade.z+d*arcade.uz+arcade.nz*1.35);
      const destinations=g.phone.places.filter(p=>g.playBorder.inside(p.x,p.z)).slice(-3).map(p=>p.label);
      return {trees:plan.saplings.length,racks:plan.racks.length,mall:plan.walls.filter(w=>w.id===5119).map(w=>w.k),destinations,arcade:{length:arcade.len,pillars:arcade.pillars.length,shops:arcade.shops.map(s=>s.name)},
        cinema:{h:c.bh[cinema.id],street:cinema.street},villas:[6149,6150].map(id=>[c.bh[id],c.roof[id]]),
        lights:plan.lights.length,labels:g.infra.centreLabels,
        profile:g.settings.profile,crossings,blocked:[...blocked],danger:signs.map(s=>[s.x,s.z]),pools:c.pools.basins.size,edges:c.pools.edges.length,
        stops:['Teplická ulica','Kúpeľný ústav','Kolonáda'].filter(n=>stops.includes(n)),
        counts:g.infra.counts,landmarks:plan.walls.filter(w=>w.landmark).map(w=>w.landmark),stats,signs:g.infra.signCount,assigned:plan.assigned.size,gl:g.renderer.getContext().getError()};
    });
    console.log(stats);
    assert.deepEqual(stats.destinations,['VOJENSKÁ ZÁKLADŇA PIEŠČANY · brána','Hangáre · Sokol','Heliport · Byvol']);
    for(const k of [0,8,13,24,26,28,30,32,33,34])assert.ok(stats.mall.includes(k));
    assert.equal(stats.profile,profile);
    assert.ok(stats.arcade.length>159 && stats.arcade.pillars>=32 && stats.arcade.shops.length>=3);
    assert.equal(stats.counts.cinemaBowl,1);
    assert.ok(stats.lights>=40 && stats.labels>90 && stats.labels<=112);
    assert.ok(stats.arcade.shops.includes('Café Kolonáda'));
    assert.ok(stats.cinema.h<5 && stats.cinema.street==='Beethovenova');
    assert.ok(stats.villas.every(([,roof])=>roof>0));
    assert.ok(stats.crossings>0);
    assert.deepEqual(stats.blocked,[]);
    for(const s of stats.stats){
      assert.ok(s.lines>0 && s.fronts>0);
      if(s.name==='Teplická')assert.ok(s.lines===39 && s.fronts>=90 && s.shops>=46 && s.plates>=10);
      if(s.name==='Winterova')assert.ok(s.lines===64 && s.shops>=46);
      assert.equal(s.paved,s.lines);
      assert.equal(s.shops,s.ids);
    }
    assert.deepEqual(stats.landmarks.sort(),['Aupark','Hotel Jalta','Kino Fontána','Nemocnica Alexandra Wintera']);
    assert.equal(stats.assigned,stats.stats.reduce((n,s)=>n+s.shops,0)+4);
    assert.equal(stats.gl,0);
    assert.deepEqual(stats.danger,[]);
    assert.equal(stats.stops.length,0);
    assert.equal(stats.pools,2);
    assert.equal(stats.edges,8);
    assert.equal(stats.counts.cityPool,stats.pools);
    assert.ok(stats.counts.cityStop>0 && stats.counts.citySeat>0 && stats.counts.patio>0);
    if(process.env.SHOTS)fs.mkdirSync(process.env.SHOTS,{recursive:true});
    // Archívne pohľady mimo prvého výrezu. Len lokálny vizuálny test.
    await page.evaluate(()=>{g.playBorder.mesh.visible=false;g.playBorder.update=()=>{};});
    const mallViews=[
      ['aupark-roh',-3922,1287,-3949,1267,.25,'Rázusova'],
      ['aupark-vstup',-3929,1254,-3940,1246,.25,'Teplická'],
      ['aupark-nitrianska',-3995,1291,-4001,1273,.24,'Nitrianska'],
      ['aupark-hviezdoslavova',-3974,1183,-4007,1190,.08,'Hviezdoslavova'],
      ['teplicka-obchody',-3901,1160,-3929,1245,.06],
      ['teplicka-50',-3825,952,-3813,973,.23],
      ['teplicka-83',-3794,921,-3817,905,.16],
      ['teplicka-vitriny',-3927,1219,-3918,1222,.1],
      ['teplicka-stred',-3742,772,-3774,850,.065],
      ['teplicka-sever',-3624,493,-3669,590,.065],
    ];
    const views=[
      ['winterova-pod-kolonadou',-3631.5,1261.2,-3603,1240,.015,'Winterova'],
      ['winterova-kino',-3577.5,1309.5,-3554,1323,.065,'Beethovenova'],
      ['winterova-pristresok',-3620,1261,-3608,1244,.105],
      ['teplicka-50',-3825,952,-3813,973,.23],
      ['winterova-pokladna',-3563,1319,-3555.5,1325,.114,'Beethovenova'],
      ['winterova-obchodiky',-3624.5,1260,-3624,1254,.03],
      ['teplicka-83',-3794,921,-3817,905,.16],
      ['teplicka-vyklady',-3883,1119,-3913,1165,.02],
      ['winterova-pesia',-3744,1365,-3806,1420],
      ['teplicka-obchody',-3901,1160,-3929,1245],
      ['winterova-jalta',-3877,1480,-3911,1506],
      ['teplicka-priechod',-3818,956,-3844,1010],
      ['winterova-kolonada',-3584,1251,-3660,1291],
      ['teplicka-sever',-3624,493,-3669,590],
      ['winterova-fontany',-3797,1499,-3825,1530],
      ['teplicka-stred',-3742,772,-3774,850],
      ['winterova-nemocnica',-3894,1612,-3916,1598,.29],
      ['teplicka-aupark',-3929,1250,-3943,1250,.29],
    ];
    for (const [name,x,z,tx,tz,pitch,street] of process.env.MALL?mallViews:process.env.SHOTS?views:[views[1],views[3],mallViews[1]]) {
      const result=await page.evaluate(([x,z,tx,tz,pitch=-.045])=>{
        const b=g.player.body;
        b.position.set(g.world.localX(x),1.2,g.world.localZ(z));
        b.velocity.setZero();g.cameraRig.yaw=Math.atan2(x-tx,z-tz);g.cameraRig.pitch=pitch;
        g.lifeT=g.city.visT=g.plots.visT=g.infra.visT=0;
        for(let i=0;i<34;i++){g.frame(1/60);g.input.endFrame();}
        document.querySelector('#overlay').style.visibility='hidden';
        document.querySelector('#hud').style.display='none';
        g.vm2.root.visible=false;
        g.render();
        const c=g.city, rd=c.nearestRoad(x,z,8,1,36);
        return {street:c.lines[rd.li].name,gl:g.renderer.getContext().getError(),height:b.position.y};
      },[x,z,tx,tz,pitch]);
      console.log(name,result);
      assert.equal(result.gl,0);
      assert.ok(result.height>0 && result.height<3);
      assert.equal(result.street,street || (name.startsWith('winterova')?'Winterova':'Teplická'));
      if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,name+'.jpg'),quality:92});
    }
    for(const label of stats.destinations) {
      await page.evaluate(()=>g.phone.open());
      await page.locator('#phone [data-action="places"]').press('Enter');
      await page.locator('#phone [data-action^="place"]').filter({hasText:label}).press('Enter');
      const routed=await page.evaluate(name=>{
        const wp=g.waypoint,p=g.phone.places.find(p=>p.label===name);
        g.clearWaypoint();
        return wp?.x===p.x && wp?.z===p.z && wp?.label===p.label;
      },label);
      assert.ok(routed,label);
    }
    assert.deepEqual(errors.filter(s=>/^error:|warmup TypeError|pageerror|shader error|INVALID_OPERATION|feedback loop/i.test(s)),[]);
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
