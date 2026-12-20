// Meranie oboch plášťov na všetkých samostatných bicykloch nad povrchom.
const {open}=require('./run'),assert=require('node:assert/strict');
process.env.GAME_URL ||= 'https://game.test/';
(async()=>{
 const {browser,page,errors}=await open({before:page=>page.route(process.env.GAME_URL,async route=>{
   const body=require('node:fs').readFileSync(__dirname+'/../../index.html','utf8')
   .replace('function freeAfterUpload(geo) {','function freeAfterUpload(geo) {return geo;');
   await route.fulfill({contentType:'text/html',body});
 })});
 try{
   await page.evaluate(()=>window.__game.testMode=true);
   await page.click('#startbtn');
   const data=await page.evaluate(()=>{
     const T=window.__dbg.THREE,g=window.__game,root=g.base.group;
     root.updateWorldMatrix(true,true);
     const meshes=[];
     root.traverse(m=>{if(m.isMesh&&m.material!==g.station.M.paint&&!m.isInstancedMesh&&!m.isSkinnedMesh&&m.geometry.attributes.position?.array&&(!m.geometry.index||m.geometry.index.array))meshes.push(m)});
     const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,.23);
     ray.layers.enableAll();
     const wheels=[];
     g.rides.draw(0);
     for(const [i,b] of g.rides.bikes.entries()){
       b.root.updateWorldMatrix(true,true);
       for(const wheel of b.root.children.slice(1,3)){
         const coords=wheel.geometry.attributes.position,pt=new T.Vector3(),low=new T.Vector3(0,Infinity,0);
         for(let j=0;j<coords.count;j++){
           pt.fromBufferAttribute(coords,j).applyMatrix4(wheel.matrixWorld);
           if(pt.y<low.y)low.copy(pt);
         }
         root.worldToLocal(low);
         wheels.push([i<12?'ZST':i<25?'AS':'Prior',...low.toArray()]);
       }
     }
     return wheels.map(([place,x,y,z])=>{
       ray.ray.origin.set(x,.22,z).applyMatrix4(root.matrixWorld);
       const hits=ray.intersectObjects(meshes,false).filter(h=>h.face.normal.y>.99999);
       const surface=hits.length ? .22-hits[0].distance:null;
       return [place,Math.round(y*1000),Math.round(surface*1000),Math.round((y-surface)*1000)];
     });
   });
   const counts={};
   for(const row of data)counts[row]=(counts[row]||0)+1;
   console.log(counts);
   assert.equal(data.length,56);
   assert(data.every(a=>a[2]>0&&Math.abs(a[3])<=3));
   assert(!errors.some(x=>/pageerror|shader error/i.test(x)));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
