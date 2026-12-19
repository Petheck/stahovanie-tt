// Izolovaný experiment. Hlavičky platia len pre lokálny benchmark.
const {chromium}=require('playwright');
const http=require('node:http'), fs=require('node:fs');
function simulation(C){
  const world=new C.World({gravity:new C.Vec3(0,-9.81,0)});
  const road=new C.Body({shape:new C.Plane()});
  road.quaternion.setFromEuler(-Math.PI/2,0,0);
  world.addBody(road);
  const car=new C.Body({mass:1350,shape:new C.Box(new C.Vec3(.9,.26,2)),position:new C.Vec3(0,.8,0)});
  world.addBody(car);
  const v=new C.RaycastVehicle({chassisBody:car,indexRightAxis:0,indexUpAxis:1,indexForwardAxis:2});
  for(const z of [-1.4,1.4])for(const x of [-.8,.8])
    v.addWheel({chassisConnectionPointLocal:new C.Vec3(x,0,z),radius:.33,
      directionLocal:new C.Vec3(0,-1,0),axleLocal:new C.Vec3(-1,0,0),
      suspensionRestLength:.4,suspensionStiffness:35});
  v.addToWorld(world);
  return a=>{
    v.setSteeringValue(a[1],0);v.setSteeringValue(a[1],1);
    v.applyEngineForce(-1400,2);v.applyEngineForce(-1400,3);
    world.step(1/60);
    car.position.toArray().forEach((x,i)=>a[i+2]=x);
    car.quaternion.toArray().forEach((x,i)=>a[i+5]=x);
    car.velocity.toArray().forEach((x,i)=>a[i+9]=x);
  };
}
const server=http.createServer((req,res)=>{
  res.setHeader('Cross-Origin-Opener-Policy','same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy','require-corp');
  if(req.url==='/'){res.setHeader('Content-Type','text/html');return res.end('<title>Test</title>');}
  res.setHeader('Content-Type','text/javascript');
  if(req.url==='/cannon.js')return res.end(fs.readFileSync(require.resolve('cannon-es').replace('cannon-es.cjs.js','cannon-es.js')));
  res.end(`import * as C from '/cannon.js';
    const step=(${simulation})(C);
    let buffers,seq;
    onmessage=({data})=>{
      if(data.buffers){({buffers,seq}=data);postMessage('ready');return;}
      if(typeof data==='number'){
        step(buffers[data&1]);Atomics.store(seq,0,data);postMessage(data);
      }else{step(data);postMessage(data,[data.buffer]);}
    };`);
});
server.listen(0,'127.0.0.1',async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
  try{
    const page=await browser.newPage();
    await page.goto('http://127.0.0.1:'+server.address().port);
    console.table(await page.evaluate(async source=>{
      const C=await import('/cannon.js'), reference=[], results=[];
      for(const mode of ['direct','transfer','shared']){
        const shared=mode==='shared', step=eval('('+source+')')(C);
        const worker=mode==='direct'?null:new Worker('/worker.js',{type:'module'});
        const buffers=[0,1].map(()=>new Float64Array(shared?new SharedArrayBuffer(96):new ArrayBuffer(96)));
        const seq=shared?new Int32Array(new SharedArrayBuffer(4)):null;
        const send=(value,list=[])=>new Promise((resolve,reject)=>{
          worker.onerror=e=>reject(new Error(e.message));
          worker.onmessage=e=>resolve(e.data);worker.postMessage(value,list);
        });
        if(worker)await send({buffers,seq});
        const times=[];
        for(let i=0;i<1300;i++){
          let a=buffers[i&1];a[0]=i;a[1]=Math.sin(i*.012)*.08;
          const start=performance.now();
          if(!worker)step(a);
          else if(shared){await send(i);if(Atomics.load(seq,0)!==i)throw Error('sequence');}
          else a=buffers[i&1]=await send(a,[a.buffer]);
          if(i>=100)times.push(performance.now()-start);
          if(!worker)reference.push(a.slice());
          if(a.some((x,j)=>!Number.isFinite(x)||x!==reference[i][j]))throw Error('trajectory '+i);
        }
        worker?.terminate();times.sort((a,b)=>a-b);
        results.push({mode,mean:times.reduce((a,b)=>a+b)/times.length,p50:times[600],p95:times[1140],max:times.at(-1)});
      }
      return results;
    },String(simulation)));
  }finally{await browser.close();server.close();}
});
