// Meranie najnižšieho vrcholu plášťa pred zlúčením geometrie a povrchu pod ním.
const {open}=require('./run'),assert=require('node:assert/strict');
process.env.GAME_URL ||= 'https://game.test/';
(async()=>{
 const {browser,page,errors}=await open({before:page=>page.route(process.env.GAME_URL,async route=>{
   const body=require('node:fs').readFileSync(__dirname+'/../../index.html','utf8')
   .replace('function freeAfterUpload(geo) {','function freeAfterUpload(geo) {return geo;')
   .replace('b.add(M.paint, g, 0x151515, 0); b.tube',`
      g.computeBoundingBox();
      (window.wheels??=[]).push([b.F===this.A?'ZST':'AS',...b.world(s,g.boundingBox.min.y,0)]);
      b.add(M.paint, g, 0x151515, 0); b.tube`)
   .replace('geo(k, g, col, pat = 0) {',`geo(k, g, col, pat = 0) {
      if(g.type==='TorusGeometry' && g.parameters.radius===.33 && col===0x141414){
        g.computeBoundingBox();
        const c=g.boundingBox.getCenter(new THREE.Vector3());
        const [x,z]=PRIOR.world(c.z,c.x);
        (window.wheels??=[]).push(['Prior',x,g.boundingBox.min.y,z]);
      }`);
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
     return window.wheels.map(([place,x,y,z])=>{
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
