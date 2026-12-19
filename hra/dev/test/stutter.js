// Záseky počas jazdy: auto ide po trase cez hrateľnú časť (25 m/s), každú snímku sa meria herná logika, vykreslenie
// a nové nahratia do GPU (shadery, geometrie, textúry). Spustiť z dev: node test/stutter.js
// ENV: OUT=súbor.json (výsledok), SPEED (m/s), FRAMES (max. počet snímok), RENDER=0 (bez vykresľovania)
const {open}=require('./run');
const fs=require('fs');
process.env.INIT="localStorage.setItem('zakladna_kobalt_nastavenia4',JSON.stringify({profile:'balanced',autoQ:false}))";
(async()=>{
  const T0=Date.now();
  const {browser,page,errors}=await open({w:+(process.env.SW||960),h:+(process.env.SH||540),dpr:1,before:async(p)=>{
    await p.addInitScript(()=>{window.__lp=[];let last='';setInterval(()=>{const el=document.getElementById('loadlbl');const t=el?el.textContent+' '+(document.getElementById('loadpct')||{}).textContent:'';if(t!==last){last=t;window.__lp.push([Math.round(performance.now()),t]);}},20);});
  }});
  const load={wallMs:Date.now()-T0,phases:await page.evaluate(()=>window.__lp)};
  await page.evaluate(()=>window.__game.testMode=true);
  await page.click('#startbtn');
  if(process.env.SMALL!=='0')await page.evaluate(()=>window.__SMALL=1);
  await page.evaluate((n)=>window.__RENDER_EVERY=n,+(process.env.RENDER_EVERY||1));
  await page.evaluate(([speed,doRender])=>{
    const g=window.__game,r=g.renderer,i=g.input;i.locked=true;g.god=true;g.wanted.disabled=true;i.dx=i.dy=0;
    // len pre rýchlosť softvérovej grafiky v teste: menší obraz (nahrávanie do GPU sa tým nemení); hra drží 1080p
    if(window.__SMALL){g.applyResolution=function(){this.renderer.setDrawingBufferSize(480,270,1);};g.onResize();}
    const acc={};const wrap=(obj,name,label)=>{const f=obj&&obj[name];if(typeof f!=='function'||f.__w)return;const w=function(...a){const t=performance.now();try{return f.apply(this,a);}finally{acc[label]=(acc[label]||0)+performance.now()-t;}};w.__w=1;obj[name]=w;};
    for(const k of Object.keys(g)){const o=g[k];if(o&&typeof o==='object'&&!Array.isArray(o)&&typeof o.update==='function'&&!(o.isObject3D))wrap(o,'update',k);}
    if(g.plots&&g.plots.veg)wrap(g.plots.veg,'update','plots.veg');
    for(const k of Object.getOwnPropertyNames(Object.getPrototypeOf(g)))if(/Tick$/.test(k)&&k!=='plotsTick'&&k!=='streetTick')wrap(g,k,k);
    wrap(g.physics,'step','physics');
    const W=[[-3418,-151],[-3330,-120],[-3240,0],[-3330,160],[-3400,330],[-3240,443],[-2920,480],[-2523,550],[-2125,600],[-1865,712],[-1555,678],[-1700,420],[-2125,300],[-2650,160],[-2125,0],[-2700,-60],[-3150,-150],[-3418,-151]];
    const car=g.vehicles.filter(v=>v.type==='car'&&v.spec).sort((a,b)=>a.body.position.distanceTo(g.player.body.position)-b.body.position.distanceTo(g.player.body.position))[0];
    g.enterVehicle(car);car.body.collisionResponse=false;
    const info=()=>({p:r.info.programs.length,geo:r.info.memory.geometries,tex:r.info.memory.textures});
    window.__st={acc,W,car,info,speed,doRender,seg:0,u:0,f:0,rows:[],start:info(),done:false};
  },[+(process.env.SPEED||25),process.env.RENDER!=='0']);
  const maxF=+(process.env.FRAMES||4000);
  for(;;){
    const done=await page.evaluate((maxF)=>{
      const S=window.__st,g=window.__game,r=g.renderer,i=g.input,dt=1/60,b=S.car.body,W=S.W;
      const L=(k)=>Math.hypot(W[k+1][0]-W[k][0],W[k+1][1]-W[k][1]);
      for(let n=0;n<200;n++){
        if(S.f>=maxF||S.seg>=W.length-1){S.done=true;break;}
        S.u+=S.speed*dt;while(S.seg<W.length-1&&S.u>L(S.seg)){S.u-=L(S.seg);S.seg++;}if(S.seg>=W.length-1){S.done=true;break;}
        const a=W[S.seg],c=W[S.seg+1],l=L(S.seg),dx=(c[0]-a[0])/l,dz=(c[1]-a[1])/l,x=a[0]+dx*S.u,z=a[1]+dz*S.u;
        b.position.set(g.world.localX(x),1.2,g.world.localZ(z));b.velocity.set(dx*S.speed,0,dz*S.speed);b.angularVelocity.setZero();
        b.quaternion.setFromEuler(0,Math.atan2(-dx,-dz),0);
        for(const k in S.acc)S.acc[k]=0;
        const i0=S.info(),t0=performance.now();g.frame(dt);i.endFrame();const t1=performance.now();
        let tr=0;if(S.doRender&&S.f%(+(window.__RENDER_EVERY||1))===0){g.render();const gl=r.getContext();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));tr=performance.now()-t1;}
        const i1=S.info();const top=Object.entries(S.acc).filter(e=>e[1]>2).sort((p,q)=>q[1]-p[1]).slice(0,3).map(e=>e[0]+':'+e[1].toFixed(1));
        S.rows.push([S.f,Math.round(x),Math.round(z),+(t1-t0).toFixed(1),+tr.toFixed(1),i1.p-i0.p,i1.geo-i0.geo,i1.tex-i0.tex,top.join(' ')]);
        S.f++;
      }
      return [S.done,S.f,Math.round(performance.memory.usedJSHeapSize/1e6),r.info.memory.geometries,r.info.memory.textures,r.info.programs.length];
    },maxF);
    if(process.env.VERBOSE)console.log('kúsok',JSON.stringify(done));
    if(done[0])break;
  }
  const R=await page.evaluate(()=>{
    const S=window.__st,rows=S.rows,end=S.info(),start=S.start;
    const fr=rows.map(q=>q[3]).sort((p,q)=>p-q),pc=(k)=>fr[Math.min(fr.length-1,Math.floor(fr.length*k))];
    const tot={};for(const q of rows)for(const s of (q[8]||'').split(' ').filter(Boolean)){const [k,v]=s.split(':');tot[k]=(tot[k]||0)+ +v;}
    return {frames:rows.length,logic:{p50:pc(.5),p95:pc(.95),p99:pc(.99),max:fr[fr.length-1],over33:fr.filter(v=>v>33).length,over16:fr.filter(v=>v>16.7).length},
      newPrograms:end.p-start.p,newGeometries:end.geo-start.geo,newTextures:end.tex-start.tex,
      framesWithNewProgram:rows.filter(q=>q[5]>0).length,framesWithNewGeometry:rows.filter(q=>q[6]>0).length,framesWithNewTexture:rows.filter(q=>q[7]>0).length,
      spikeSources:Object.entries(tot).sort((p,q)=>q[1]-p[1]).slice(0,12).map(e=>[e[0],Math.round(e[1])]),
      worst:rows.slice().sort((p,q)=>q[3]-p[3]).slice(0,15),uploads:rows.filter(q=>q[5]||q[6]||q[7]).slice(0,40),rows};
  });
  const out={load,...R};delete out.rows;
  console.log(JSON.stringify(out,null,0).slice(0,6000));
  if(process.env.OUT)fs.writeFileSync(process.env.OUT,JSON.stringify({load,...R}));
  const bad=errors.filter(e=>/pageerror/.test(e));if(bad.length)console.log('ERRORS',bad.join('\n').slice(0,800));
  await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});
