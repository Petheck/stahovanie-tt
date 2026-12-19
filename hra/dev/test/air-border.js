// Lietadlo za hranicou mapy: let pokračuje, 15 s odpočet v správe, potom návrat
// kolmo od úseku steny dovnútra mapy s nosom do mapy a zachovanou rýchlosťou.
const {open}=require('./run');
const assert=require('node:assert/strict');
process.env.INIT="localStorage.setItem('zakladna_kobalt_nastavenia4',JSON.stringify({profile:'low',res:1,autoQ:false}))";
(async()=>{
  const {browser,page,errors}=await open({w:320,h:180});
  try{
    page.setDefaultTimeout(600000);
    await page.evaluate(()=>{window.__game.testMode=true;});
    await page.click('#startbtn');
    for(const type of ['jet','heli']){
      const r=await page.evaluate(type=>{
        const g=window.__game,{inDistrict}=window.__dbg,B=g.playBorder;g.god=true;
        const v=g.vehicles.find(v=>v.type===type&&!v.destroyed);
        if(g.player.inVehicle)g.exitVehicle?.();
        g.enterVehicle(v);
        // bod tesne pri hranici zvnútra, smer von kolmo na stenu
        const e=B.nearest(-1300,-100);const ex={...e};
        const set=(x,z,y,sp)=>{const b=v.body;b.position.set(g.world.localX(x),y,g.world.localZ(z));
          const h=Math.atan2(-ex.nx,-ex.nz);b.quaternion.setFromEuler(0,h+Math.PI,0);
          b.velocity.set(ex.nx*sp,0,ex.nz*sp);b.angularVelocity.setZero();b.aabbNeedsUpdate=true;v.syncPrev();};
        const y=window.__dbg.TERR.hObj(ex.x,ex.z)+120;
        set(ex.x-ex.nx*20,ex.z-ex.nz*20,y,type==='jet'?90:30);
        const msgs=new Set();let outside=0,maxOut=0,firstOutT=null,ret=null;
        for(let i=0;i<60*20;i++){
          const b=v.body;
          // drž let vodorovne von (bez riadenia pilotom)
          if(!ret){b.velocity.x=ex.nx*(type==='jet'?90:30);b.velocity.z=ex.nz*(type==='jet'?90:30);b.velocity.y=0;b.position.y=y;}
          g.frame(1/60);g.input.endFrame();
          const ax=g.world.absX(b.position.x),az=g.world.absZ(b.position.z),inside=inDistrict(ax,az);
          if(!inside){outside++;if(firstOutT===null)firstOutT=i/60;maxOut=Math.max(maxOut,B.nearest(ax,az).d);}
          const m=document.getElementById('msg')?.textContent||'';if(m)msgs.add(m);
          if(firstOutT!==null&&inside&&!ret){
            const f=new window.__dbg.THREE.Vector3(0,0,-1).applyQuaternion(v.renderQuat);
            ret={t:+(i/60-firstOutT).toFixed(2),dist:+B.nearest(ax,az).d.toFixed(1),noseIn:+(-(f.x*ex.nx+f.z*ex.nz)/Math.hypot(f.x,f.z)).toFixed(3),
              speed:+Math.hypot(b.velocity.x,b.velocity.z).toFixed(1),above:+(b.position.y-window.__dbg.TERR.hObj(ax,az)).toFixed(1),
              along:+Math.abs((ax-ex.x)*ex.nz-(az-ex.z)*ex.nx).toFixed(1)};
            break;
          }
        }
        return {type,maxOut:+maxOut.toFixed(0),ret,msgs:[...msgs].filter(m=>/hernej/.test(m)).slice(0,4)};
      },type);
      console.log(JSON.stringify(r));
      assert(r.maxOut>400,'lietadlo malo preletieť ďaleko za hranicu');
      assert(r.ret&&r.ret.t>14.5&&r.ret.t<15.6,'návrat po 15 s');
      assert(r.ret.noseIn>.99&&r.ret.dist>70,'kolmo dovnútra, nos do mapy');
      assert(r.msgs.some(m=>/o 15 sekúnd/.test(m)));
    }
    assert(!errors.some(x=>/pageerror|shader error/i.test(x)),errors.join('\n'));
    console.log('OK');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
