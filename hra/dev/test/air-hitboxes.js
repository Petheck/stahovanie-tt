const {open}=require('./run');
const assert=require('node:assert/strict');
(async()=>{
  const {browser,page,errors}=await open({w:640,h:360});
  try{
    page.setDefaultTimeout(220000);
    await page.waitForFunction(()=>window.__game?.loadedUI);
    await page.evaluate(()=>{window.g=__game;g.testMode=true});
    await page.click('#startbtn');
    await page.waitForFunction(()=>g.started);
    const results=await page.evaluate(()=>{
      const {THREE:T,MP}=__dbg;
      const tests=[];
      for(const [t,hits,miss] of [
        ['jet',[[0,0],[4.8,2.4],[2,7]],[[4,-1],[.45,10]]],
        ['heli',[[0,1],[1.52,-.4],[0,11],[4.33,-7.5]],[[0,-10],[4,-5],[4,5.3]]],
        ['attack',[[0,0],[2,0],[0,7.4],[0,-5]],[[4,4],[2,2]]]
      ]){
        const q=new T.Quaternion().setFromEuler(new T.Euler(.3,.72,-.44));
        const presence={p:[-600,350,400],v:{t,q:q.toArray(),ride:1,power:0,gear:0},w:'fist'};
        g.mpPeers({peers:[{peer:t,kind:'viewer',presence}],left:[]});
        const r=MP.peers.get(t);
        r.update(1);
        for(const [x,z] of [...hits,...miss]){
          const ray=new T.Ray(new T.Vector3(x,16,z).applyQuaternion(q).add(r.vehicle.position),
            new T.Vector3(0,-1,0).applyQuaternion(q));
          const d=r.rayHit(ray,34);
          tests.push({t,x,z,d,hit:hits.some(a=>a[0]===x&&a[1]===z)});
          if(t==='heli'&&z===-10){
            r.veh.power=1;r.update(Math.PI/26);
            tests.push({t,x,z,d:r.rayHit(ray,34),hit:true});
            r.veh.power=0;
          }
        }
        g.mpPeers({peers:[],left:[{peer:t}]});
      }
      return tests;
    });
    console.table(results);
    for(const p of results)assert.equal(p.d!==null,p.hit,JSON.stringify(p));
    assert.deepEqual(errors.filter(x=>/pageerror|shader error|INVALID_OPERATION/i.test(x)),[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
