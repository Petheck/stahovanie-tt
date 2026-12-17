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
        const mixer=new THREE.AnimationMixer(scene);
        mixer.clipAction(animations[0]).play();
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
