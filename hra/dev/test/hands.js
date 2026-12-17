const {open}=require('./run');
const assert=require('node:assert/strict');
const path=require('node:path');
process.env.INIT="localStorage.setItem('zakladna_kobalt_nastavenia4',JSON.stringify({profile:'low',autoQ:false}))";
(async()=>{
 const {browser,page,errors}=await open(process.env.SHOTS?{w:960,h:540}:{w:640,h:360});
 try{
  page.setDefaultTimeout(180000);
  console.log(await page.evaluate(()=>document.querySelector('#loadtxt').textContent));
  await page.evaluate(capture=>{window.captureHands=capture;window.g=__game;g.testMode=true;},!!process.env.SHOTS);
  await page.fill('#nick','Miro');
  await page.click('#casting button:last-child');
  await page.click('#startbtn');
  await page.waitForFunction(()=>g.started);
  await page.evaluate(()=>{
    window.step=n=>{for(let i=0;i<n;i++){g.frame(1/60);g.input.endFrame();}};
    step(40);g.hud.msgT=.01;
    window.press=k=>{g.input.hits.add(k);step(1);};
  });
  const torso=await page.evaluate(()=>{
    const initial=new Set(g.scene.children);
    const apply=punch=>{
      g.mpPeers({peers:[{peer:'box',kind:'viewer',presence:{n:'Jano',look:3,p:[0,1,0],w:'fist',punch}}],left:[]});
      g.mpTick(.01);
      const body=g.scene.children.filter(c=>!initial.has(c)).flatMap(c=>c.children).find(c=>c.isSkinnedMesh);
      return body.skeleton.bones[10].rotation.y;
    };
    const seen=[apply(.51),apply(-.51),apply(0)];
    g.mpPeers({peers:[],left:[{peer:'box'}]});
    return seen;
  });
  assert(torso[0]>.25&&torso[1]<-.25&&torso[2]===0);
  for(const [key,n,count] of [['knife',3,2],['pistol',2,2],['rifle',1,2],['vodka',7,1],['torch',6,1],['fist',5,2]]){
    const state=await page.evaluate(n=>{
      press('Digit'+n);step(25);
      const V=g.vm2,k=g.player.weapon.key,{R,L}=V.items[k].userData;
      if(window.captureHands)g.render();
      return {k,arms:+!!R+!!L,look:V.avatar,cross:getComputedStyle(document.getElementById('crosshair')).display,
        visible:Object.keys(V.items).filter(k=>V.items[k].visible),gl:g.renderer.getContext().getError()};
    },n);
    console.log(state);
    assert.deepEqual(state.visible,[key]);assert.equal(state.arms,count);assert.equal(state.look,1);assert.equal(state.gl,0);
    assert.equal(state.cross,['rifle','pistol'].includes(key)?'block':'none');
    if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,key+'.png')});
    const result=await page.evaluate(()=>{
      const V=g.vm2,p=g.player;
      const gun=['pistol','rifle'].includes(p.weapon.key);
      const hand=V.items[p.weapon.key].userData.R.userData;
      const before=hand.bones.map(b=>b.quaternion.clone());
      p.fire();step(2);
      if(gun){
        if(hand.bones[5].quaternion.angleTo(before[5])<.02)throw Error('Nehybný ukazovák');
        if(hand.bones[2].quaternion.angleTo(before[2])>.001)throw Error('Posun palca pri streľbe');
      }
      if(p.weapon.melee&&!V.contact)throw Error('Chýba náprah');
      const kick=V.kick;step(11);
      const {bones,flex}=hand;
      if(bones.length!==17||bones.some(b=>!Number.isFinite(b.quaternion.w)))throw Error("Chybná kostra ruky");
      const swing=V.swing;
      if(p.weapon.key==='fist'&&V.contact)throw Error('Chýba dopad úderu');
      if(p.weapon.key==='fist'&&window.captureHands)g.render();
      return {kick,swing,flex,switched:!g.flashOn,drinking:g.itemAnim?.kind};
    });
    if(key==='fist'){
      assert(result.swing>0&&result.flex>.96);
      if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,'punch.png')});
    }
    if(key==='knife')assert(result.swing>0);
    if(key==='torch')assert(result.switched);
    if(key==='vodka')assert.equal(result.drinking,'vodka');
    if(key==='pistol'||key==='rifle')assert(result.kick>0);
    await page.evaluate(()=>{
      step(30);
      const w=g.player.weapon;
      if(w.key==='rifle'||w.key==='pistol'){
        w.reload();step(48);
        if(g.vm2.props[w.key].mag.position.y>-.1)throw Error('Zásobník sa nehýbe');
        step(90);
      }
    });
  }
  const wheel=await page.evaluate(()=>{
    g.input.keys.add('Tab');step(1);g.render();
    return [g.wheel.open,Object.keys(g.vm2.items).sort()];
  });
  assert.deepEqual(wheel,[true,['fist','knife','pistol','rifle','torch','vodka']]);
  if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,'wheel.png')});
  assert(!errors.some(x=>/pageerror|Shader Error/.test(x)));
 }finally{console.log(errors.slice(0,6).map(x=>x.slice(0,300)));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
