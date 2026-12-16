const {open}=require('./run');
const assert=require('node:assert/strict');
process.env.INIT="localStorage.setItem('zakladna_kobalt_nastavenia4',JSON.stringify({profile:'low',autoQ:false}))";
(async()=>{
 const {browser,page,errors}=await open({w:1024,h:576});
 try{
  page.setDefaultTimeout(180000);
  console.log(await page.evaluate(()=>document.querySelector('#loadtxt').textContent));
  await page.evaluate(()=>{window.g=__game;g.testMode=true;});
  await page.fill('#nick','Miro');
  await page.click('#casting button:last-child');
  assert.equal(await page.textContent('#casting strong'),'Avon Hertz');
  await page.waitForTimeout(600);
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/postavy.png'});
  await page.click('#startbtn');
  await page.waitForFunction(()=>g.started);
  const peerLooks=await page.evaluate(()=>{
    const initial=new Set(g.scene.children);
    const apply=look=>{
      g.mpPeers({peers:[{peer:'test',kind:'viewer',presence:{n:'Jano',look,p:[0,1,0]}}],left:[]});
      g.mpTick(.01);
      return g.scene.children.filter(c=>!initial.has(c)).flatMap(c=>c.children).find(c=>c.isSkinnedMesh).userData.look;
    };
    const seen=[apply(7),apply(-1),apply(13)];
    g.mpPeers({peers:[],left:[{peer:'test'}]});
    return seen;
  });
  assert.deepEqual(peerLooks,[7,0,13]);
  const result=await page.evaluate(()=>{
    const p=g.player,V=g.vm2;
    p.wi=p.weapons.findIndex(w=>w.key==='fist');
    g.cameraRig.pitch=-1.44;
    window.advance=n=>{for(let i=0;i<n;i++){g.frame(1/60);g.input.endFrame();}};
    advance(30);g.input.keys.add('KeyW');advance(45);
    const hand=V.items.fist.userData.R.position.z,knee=V.legs.skeleton.bones[1].rotation.x,walk=V.pace;
    g.input.keys.add('ShiftLeft');advance(40);
    for(let i=0;i<30&&Math.sin(V.step)<.92;i++)advance(1);
    g.render();
    return {hand:hand-V.items.fist.userData.R.position.z,knee:knee-V.legs.skeleton.bones[1].rotation.x,
      walk,run:V.pace,look:V.legs.userData.look,visible:V.feet.visible,gl:g.renderer.getContext().getError(),
      npcs:g.civilians.map(c=>c.model.skin.userData.look)};
  });
  console.log(result);
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/krok.png'});
  assert.equal(result.look,1);assert(result.visible&&result.hand&&result.knee&&result.run>result.walk);
  assert.equal(result.gl,0);assert(new Set(result.npcs).size>1);
  assert(await page.evaluate(()=>{g.player.wi=g.player.weapons.findIndex(w=>w.key==='torch');advance(2);return !g.vm2.feet.visible;}));
  assert(!errors.some(x=>/pageerror|Shader Error/.test(x)));
 }finally{console.log(errors.slice(0,5).map(x=>x.slice(0,300)));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
