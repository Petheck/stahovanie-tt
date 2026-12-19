// Pri vodorovnej kamere sa bod n pixelov pod horizontom po kroku do
// strany o polovicu výšky očí premietne o n/2 pixelov vedľa.
// Meriame zmenu farby na *tom istom* mieste. Jediný pás v scéne vylučuje
// kolíziu hĺbok, konštantné osvetlenie a textúry izolujú procedurálny vzor.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM || undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page=await browser.newPage();
    const errors=[];
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await page.addScriptTag({path:path.join(path.dirname(require.resolve('three')),'three.min.js')});
    await page.addScriptTag({content:'const CITY_UNI={uWet:{value:.65}}; function cityReflection(){return null}'});
    await page.addScriptTag({path:process.env.SURFACES || require.resolve('../src/098zz_surfaces.js')});
    const result=await page.evaluate(()=>{
      const W=512,H=513,horizon=(H-1)/2;
      const r=new THREE.WebGLRenderer(),rt=new THREE.WebGLRenderTarget(W,H);
      const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(60,W/H,.06,1100);
      r.setRenderTarget(rt);
      r.setClearAlpha(0);
      cam.position.set(.4,1.7,1);
      cam.lookAt(-.9,1.7,-2.5);
      const start=cam.position.clone();
      scene.add(new THREE.AmbientLight(0xffffff,1.35));
      const texture=new THREE.DataTexture(new Uint8Array([128,128,0,255]),1,1);
      texture.needsUpdate=true;
      streetUniforms.uAge.value=texture;
      const results=[];
      function render(offset){
        cam.position.copy(start);cam.translateX(offset);
        r.render(scene,cam);
        const pixels=new Uint8Array(W*H*4);
        r.readRenderTargetPixels(rt,0,0,W,H,pixels);
        return pixels;
      }
      for(const kind of ['walk','path','asphalt']){
        const geo=new THREE.BufferGeometry(),pos=[],rd=[],wear=[];
        const half=kind==='asphalt'?3.5:1.3;
        for(const [x,z] of [[-half,3],[half,3],[half,-22],[-half,-22]]){
          pos.push(x-3418,0,z-151);
          rd.push(kind==='walk'?4.8+x:x,3-z,kind==='walk'?3.5:half);
          wear.push(0,0);
        }
        geo.setIndex([0,1,2,0,2,3]);
        geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
        geo.setAttribute('rd',new THREE.Float32BufferAttribute(rd,3));
        geo.setAttribute('wear',new THREE.Float32BufferAttribute(wear,2));
        geo.computeVertexNormals();
        const mesh=new THREE.Mesh(geo,streetFinish(new THREE.MeshStandardMaterial(),kind));
        mesh.position.set(3418,0,151);
        scene.add(mesh);
        let samples=0,changed=0;
        for(const seed of [.733471,.328914,.54324,.92754]){
          for(let i=0;i<4;i++)geo.attributes.wear.setX(i,seed);
          geo.attributes.wear.needsUpdate=true;
          const a=render(0),b=render(.85);
          for(let y=0;y<horizon;y+=4)for(let x=0;x<W-(horizon-y)/2;x++){
            const shift=(horizon-y)/2;
            const i=(y*W+x)*4,j=i+shift*4;
            if(!a[j+3]||!b[i+3])continue;
            samples++;
            if(Math.abs(a[j]-b[i])>12)changed++;
          }
        }
        scene.remove(mesh);
        results.push({kind,samples,changed});
      }
      return results;
    });
    console.table(result);
    assert.deepEqual(errors,[]);
    for(const {kind,samples,changed} of result){
      assert.ok(samples>30000,kind);
      assert.ok(changed<samples*.001,kind+' – nestabilný vzor pri posune kamery');
    }
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
