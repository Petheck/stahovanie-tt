// Plynulosť nočného osvetlenia počas jazdy: auto ide po GPS od stanice k základni,
// každých 1/15 s sa urobí záber. Rozdiel jasu medzi susednými zábermi ukáže
// skoky svetla (náhle rozsvietenie alebo zhasnutie plochy) nad bežnou zmenou z pohybu.
// SHOTS=dir uloží vybrané zábery, FROM/LEN = úsek trasy v metroch.
const {open}=require('./run');
const fs=require('fs'),path=require('path');
process.env.INIT="localStorage.setItem('zakladna_kobalt_nastavenia4',JSON.stringify({profile:'low',res:1,autoQ:false}))";
process.env.INIT+=';let seed=12345;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);';
(async()=>{
  const W=+process.env.VW||480,H=+process.env.VH||270;
  const {browser,page,errors}=await open({w:W,h:H});
  const shots=process.env.SHOTS;if(shots)fs.mkdirSync(shots,{recursive:true});
  try{
    page.setDefaultTimeout(900000);
    await page.evaluate(()=>{window.__game.testMode=true;});
    await page.click('#startbtn');
    await page.evaluate(([from])=>{
      const g=window.__game;g.god=true;
      const car=g.vehicles.find(v=>v.parked&&v.spec);g.enterVehicle(car);
      const pts=g.nav.route(-3486,-107,-1440,180),path=[];let L=0;
      for(let i=2;i<pts.length;i+=2){const ax=pts[i-2],az=pts[i-1],dx=pts[i]-ax,dz=pts[i+1]-az,d=Math.hypot(dx,dz);if(d<.001)continue;path.push({ax,az,dx,dz,d,s:L,h:Math.atan2(dx,dz)});L+=d;}
      window.drive={car,path,L,dist:from,idx:0};
      // pixely canvasu po vykreslení (bez HUD)
      window.grab=()=>{const c=g.renderer.domElement,gl=g.renderer.getContext(),w=c.width,h=c.height,a=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);
        const S=8,out=new Float32Array(Math.floor(w/S)*Math.floor(h/S));let k=0;
        for(let y=0;y+S<=h;y+=S)for(let x=0;x+S<=w;x+=S){let s=0;for(let j=0;j<S;j++)for(let i=0;i<S;i++){const o=((y+j)*w+x+i)*4;s+=a[o]*.2126+a[o+1]*.7152+a[o+2]*.0722;}out[k++]=s/(S*S);}
        return Array.from(out.subarray(0,k));};
      g.renderer.preserveDrawingBuffer=true;
    },[+process.env.FROM||0]);
    // Každých 0,3 s (prepočet svetiel lámp): záber A so starým priradením svetiel,
    // potom prepočet v rovnakej polohe kamery a záber B. Rozdiel A–B je len skok svetla.
    const speed=14,len=+process.env.LEN||420,steps=Math.round(len/speed/.3);
    const pops=[];let n=0;
    for(let s=0;s<steps;s++){
      const r=await page.evaluate(()=>{
        const g=window.__game,D=window.drive,b=D.car.body;
        for(let f=0;f<18;f++){
          D.dist+=14/60;while(D.idx+1<D.path.length&&D.path[D.idx+1].s<D.dist)D.idx++;
          const sg=D.path[D.idx],t=(D.dist-sg.s)/sg.d,x=sg.ax+t*sg.dx,z=sg.az+t*sg.dz;
          b.position.set(g.world.localX(x),window.__dbg.TERR.hObj(x,z)+D.car.spec.base+.08,g.world.localZ(z));
          b.quaternion.setFromEuler(0,sg.h+Math.PI,0);b.velocity.set(Math.sin(sg.h)*14,0,Math.cos(sg.h)*14);b.angularVelocity.setZero();b.aabbNeedsUpdate=true;
          // prepočet svetiel podrž, aby záber A mal priradenie spred 0,3 s
          if(f<17)g.frame(1/60);else{g.lifeT=1;g.frame(1/60);}
          g.input.endFrame();
        }
        // A a A2: dve vykreslenia bez prepočtu (šum, animácie), B: po prepočte svetiel
        g.render();const A=window.grab();
        g.render();const A2=window.grab();
        g.lifeT=0;g.lifeTick(0);
        g.render();const B=window.grab();
        let big=0,sum=0,noise=0;for(let i=0;i<A.length;i++){const d=Math.abs(A2[i]-B[i]);sum+=d;if(d>6)big++;if(Math.abs(A[i]-A2[i])>6)noise++;}
        return {big:big/A.length,mean:sum/A.length,noise:noise/A.length};
      });
      pops.push(r);
    }
    const visible=pops.filter(p=>p.big>p.noise+.002);
    const diffs=pops.map(p=>p.big);
    const sorted=[...diffs].sort((a,b)=>a-b),q=p=>+(sorted[Math.floor(p*(sorted.length-1))]*100).toFixed(2);
    const spikes=visible.length;
    const info=await page.evaluate(()=>{const g=window.__game;return{lights:g.lampLights.length,grid:window.LG_STATS||null,fps:g.fps};});
    console.log(JSON.stringify({ticks:pops.length,visiblePops:spikes,p95:q(.95),max:q(1),maxMean:+Math.max(...pops.map(p=>p.mean)).toFixed(2),noiseMax:+(Math.max(...pops.map(p=>p.noise))*100).toFixed(2),...info}));
    if(errors.some(x=>/pageerror|shader error|ERROR/i.test(x)))console.log(errors.filter(x=>/pageerror|shader|ERROR/i.test(x)).join('\n'));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
