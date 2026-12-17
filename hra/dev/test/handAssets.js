// Otvor každú exportovanú scénu cez rovnaký načítavač ako v prehliadači.
const {chromium}=require('playwright');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../predmety in hands');
const three=path.resolve(process.env.GAME_MODULES||path.join(__dirname,'../node_modules'),'three');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
 try{
  const page=await browser.newPage(),errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('http://assets.localhost/**',route=>{
    const f=decodeURIComponent(new URL(route.request().url()).pathname);
    if(f==='/')return route.fulfill({contentType:'text/html',body:'<script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script>'});
    const js=f.endsWith('.js');
    return route.fulfill({contentType:js?'text/javascript':'application/octet-stream',body:fs.readFileSync(path.join(js?three:root,f))});
  });
  await page.goto('http://assets.localhost/');
  const dirs=fs.readdirSync(root).filter(d=>/^\d\d /.test(d)).sort();
  assert.equal(dirs.length,14);
  for(const d of dirs){
    await page.evaluate(async dir=>{
      const THREE=await import('three');
      const {GLTFLoader}=await import('/examples/jsm/loaders/GLTFLoader.js');
      for(const key of ['pistol','rifle','knife','torch','vodka','fist']){
        const {scene,animations}=await new GLTFLoader().loadAsync('/'+encodeURIComponent(dir)+'/'+key+'.gltf');
        if(!animations.length||!animations[0].validate())throw Error(dir+'/'+key);
        const hands=[];
        scene.traverse(o=>{if(o.isSkinnedMesh)hands.push(o);});
        const expected=['torch','vodka'].includes(key)?1:2;
        if(hands.length!==expected||hands.some(o=>o.skeleton.bones.length!==17))
          throw Error(dir+'/'+key+' neúplná kostra');
        const animated=new Set(animations[0].tracks.map(t=>t.name));
        const right=hands.find(h=>h.skeleton.bones[0].name.startsWith('R'));
        const moving=right.skeleton.bones.slice(1,16).filter(b=>animated.has(b.name+'.quaternion'));
        const firing=key==='pistol'||key==='rifle';
        if(firing ? moving.length!==3||moving.some(b=>!b.name.startsWith('R_index')) : moving.length!==15)
          throw Error(dir+'/'+key+' nesprávny pohyb prstov pravej ruky');
        const mixer=new THREE.AnimationMixer(scene);
        mixer.clipAction(animations[0]).play();
        if(key==='knife'){
          const arm=scene.getObjectByName('R'),wrist=right.skeleton.bones[16];
          const pose=t=>{
            mixer.setTime(t*animations[0].duration);
            return {p:arm.position.clone(),q:arm.quaternion.clone(),w:wrist.quaternion.clone()};
          };
          const start=pose(0),left=pose(.32),hit=pose(.48),end=pose(.66),back=pose(.85),rest=pose(.999);
          const up=new THREE.Vector3(0,1,0).applyQuaternion(start.q);
          // Pri zásahu prechádza stredom obrazu čepeľ, dlaň je už vpravo.
          const edge=pose=>new THREE.Vector3(0,.18,0).applyQuaternion(pose.q).add(pose.p);
          if(up.y<.98||edge(left).x>=0||Math.abs(edge(hit).x)>.04||edge(end).x<=edge(start).x||
            edge(back).x>-.10||back.p.z>start.p.z-.12||hit.p.z>start.p.z-.15||left.w.angleTo(start.w)<.15||
            rest.p.distanceTo(start.p)>.002||rest.q.angleTo(start.q)>.012)
            throw Error(dir+' nesprávny náprah, rez alebo návrat noža');
          mixer.setTime(0);
        }
        for(let i=0;i<5;i++){
          mixer.update(animations[0].duration/5);scene.updateMatrixWorld(true);
          scene.traverse(o=>{if(!o.matrixWorld.elements.every(Number.isFinite))throw Error(dir+' '+key+' NaN');});
        }
        scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.map?.dispose();o.material.dispose();}});
      }
    },d);
    console.log(d);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
