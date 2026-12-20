// Skutočná kostra z buildu, sieťové snímky vkladané cez mpPeers.
// SHOTS=/tmp uloží prehľad póz vykreslených v samostatnej scéne.
const {open}=require('./run');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
  const {browser,page,errors}=await open({w:960,h:540});
  try{
    page.setDefaultTimeout(220000);
    await page.waitForFunction(()=>window.__game?.loadedUI);
    await page.evaluate(()=>{window.g=__game;g.testMode=true});
    await page.click('#startbtn');
    await page.waitForFunction(()=>g.started);
    const {states,shot}=await page.evaluate(capture=>{
      const {THREE:T,MP}=__dbg,states=[];
      const scene=new T.Scene(),cam=new T.PerspectiveCamera(35,1,.05,30);
      scene.background=new T.Color(0x364459);
      const light=new T.DirectionalLight(0xffeed9,2.4);
      light.position.set(3,4,-4);scene.add(light,new T.HemisphereLight(0xffffff,0xaaaacc,1.8));
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      canvas.width=1200;canvas.height=1200;
      const renderer=capture?new T.WebGLRenderer({antialias:true}):null;
      renderer?.setSize(300,300);
      let index=0;
      const check=(cond,name)=>{if(!cond)throw Error(name)};
      function pose(name,anim,extra={},frames=20){
        const pr={n:'Test',look:0,y:0,pi:0,hp:100,p:[0,.9,0],w:'fist',anim,...extra};
        g.mpPeers({peers:[{peer:'test',kind:'viewer',presence:pr}],left:[]});
        const r=MP.peers.get('test'),{root,skin}=r.model;
        for(let i=0;i<frames;i++)r.update(1/60);
        root.updateMatrixWorld(true);
        check(skin.skeleton.bones.every(b=>b.matrixWorld.elements.every(Number.isFinite)),name);
        if(!name)return r;
        states.push(name);
        if(renderer){
          const home=root.parent;scene.add(root);
          cam.position.copy(root.position).add(new T.Vector3(-3.1,1.32,-1.86));
          cam.lookAt(root.position.x,root.position.y+.93,root.position.z);
          renderer.render(scene,cam);
          home.add(root);
          ctx.drawImage(renderer.domElement,index%4*300,Math.floor(index/4)*300);
          ctx.fillStyle='white';ctx.font='16px sans-serif';ctx.fillText(name,index%4*300+12,Math.floor(index/4)*300+22);
          index++;
        }
        return r;
      }
      const idle=[0,0,0,0,0],gun={w:'rifle'};
      pose('Postoj',idle);
      pose('Chôdza',[0,-3,0,0,0]);
      const r=pose('Šprint',[0,-7.6,0,0,0],{},14);
      const phase=r.motion.phase;
      pose('Odraz',[0,-7,4.7,1,0],{},8);
      pose('Let',[0,-7,0,1,0]);
      pose('Klesanie',[0,-7,-5,1,0]);
      check(phase===r.motion.phase&&r.motion.air>.97,'krok počas skoku');
      pose('Dopad',idle,{},3);
      check(r.motion.land>.4,'dopad');
      pose('Bokom',[4,0,0,0,0],{},28);
      check(r.motion.right>.9,'smer do strany');
      pose('Dozadu',[0,4,0,0,0]);
      check(r.motion.forward<-.9,'smer dozadu');
      pose('Mierenie',[0,0,0,2,0],gun,28);
      check(r.motion.aim>.98&&r.heldKey==='rifle','AK');
      pose('Prebíjanie',[0,0,0,0,490],gun);
      check(r.magazine.position.y<-.17,'zásobník');
      pose('Pištoľ',idle,{w:'pistol',pi:.45},28);
      check(r.magazine.position.y===0,'výmena');
      pose('Pitie',[0,0,0,0,500],{w:'vodka'});
      const car={p:[1,.8,0],v:{t:'car',r:'sedan',q:[0,0,0,1]}};
      pose('Nástup',null,car,13);
      check(r.transfer&&r.model.root.visible,'nástup');
      pose('',null,car,20);
      check(!r.model.root.visible,'v aute');
      pose('Výstup',idle,{},13);
      check(r.model.root.visible,'výstup');
      pose('',idle);
      pose('',[0,0,-3,5,0]);
      check(r.canopy.visible&&!r.held,'padák');
      pose('',idle);
      check(!r.canopy.visible,'zložený padák');
      pose('',idle,{hp:65},5);
      check(r.motion.hurt>0&&r.model.skin.skeleton.bones[10].rotation.z<-.04,'zásah');
      pose('',idle,{hp:65});
      pose('Pád',idle,{dd:1},100);
      check(r.collapse.points[1].y<.55,'pád');
      pose('',undefined,{look:1});
      check(!r.collapse&&r.model.skin.userData.look===1,'obnova');
      g.mpPeers({peers:[],left:[{peer:'test'}]});
      if(renderer)check(renderer.getContext().getError()===0,'WebGL');
      renderer?.dispose();

      // Skutočná klávesnica a fyzika hry, zachytenie údajov pred odoslaním.
      const packets=[],room=MP.room;
      MP.room={async presence(s){packets.push(s)}};
      MP.sendT=0;
      const step=n=>{for(let i=0;i<n;i++){g.frame(1/60);g.input.endFrame()}};
      g.input.hits.add('Digit5');step(50);
      check(g.player.grounded&&g.vm2.motion,'na zemi');
      g.input.keys.add('Space');step(2);g.input.keys.delete('Space');
      step(10);
      check(g.vm2.motion.air>.8,'odraz v prvej osobe');
      let landed=false;
      for(let i=0;i<100;i++){step(1);if(g.vm2.motion.land>.2)landed=true;}
      check(landed&&g.player.grounded,'dopad v prvej osobe');
      check(packets.some(p=>p.anim?.[3]&1&&p.anim[2]>1)&&
        packets.some(p=>p.anim?.[3]&1&&p.anim[2]<-1)&&packets.at(-1).anim[3]===0,'prenos skoku');
      g.input.hits.add('Digit1');step(20);
      const gunState=g.player.weapon,reserve=gunState.reserve;
      g.input.hits.add('KeyR');step(135);
      check(packets.some(p=>p.w==='rifle'&&p.anim?.[4]>400&&p.anim[4]<600),'prenos prebíjania');
      check(gunState.reserve===reserve&&gunState.reloading<=0,'rezerva po R');
      MP.room=room;
      return {states,shot:capture?canvas.toDataURL('image/jpeg',.92):null};
    },!!process.env.SHOTS);
    console.log(states);
    if(shot)fs.writeFileSync(process.env.SHOTS+'/body.jpg',Buffer.from(shot.split(',')[1],'base64'));
    assert.deepEqual(errors.filter(x=>/pageerror|shader error|INVALID_OPERATION/i.test(x)),[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
