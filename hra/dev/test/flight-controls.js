// Z dev spusti node test/flight-controls.js. Osi sa merajú voči dráhe (+X).
const {open} = require('./run');
async function exerciseControls() {
  const g = window.__game, result = {}, failures = [];
  g.wanted.disabled = true;
  g.skipHud = true;
  function step(n, ...keys) {
    for (const key of keys) g.input.keys.add(key);
    for (let i=0; i<n; i++) { g.frame(1/30); g.input.endFrame(); }
    g.input.keys.clear();
  }
  for (const [i,type] of ['jet','heli','attack','tank'].entries()) {
    const v = g.vehicles.find(a => a.type===type);
    if (!v) throw Error('Chýba '+type);
    const b = v.body, jet = type==='jet', tank = type==='tank', heli = type==='heli' || type==='attack';
    const check = (pass,msg) => { if (!pass) failures.push(type+' '+msg); };
    const stats = result[type] = {};
    function place(air) {
      b.position.set(g.world.localX(-1190+i*160),air ? 150 : jet ? 1.8 : tank ? 1 : v.cfg.groundH+.02,g.world.localZ(180));
      b.quaternion.setFromEuler(0,-Math.PI/2,0);
      b.velocity.set(air && jet ? 120 : 0,0,0);
      b.angularVelocity.setZero(); b.aabbNeedsUpdate=true; b.wakeUp();
      if (jet) {
        v.gearDown=!air; v.gearPos=air?0:1; v.throttle=v.thrust=v.alphaTrim=0;
        v.bankAssist=false;
        for(const strut of v.gear) strut.contact=false;
      } else if (!tank) { v.rpm=1; v.collective=air?1/v.cfg.twr:0; }
      g.kbPitch=g.kbRoll=0;
      v.syncPrev();
    }
    function attitude() {
      const q = b.quaternion;
      return {pitch:Math.asin(2*(q.w*q.x-q.y*q.z))*180/Math.PI,
              roll:Math.asin(-2*(q.x*q.y+q.w*q.z))*180/Math.PI,
              yaw:-1+2*(q.x*q.x+q.y*q.y)};
    }
    g.enterVehicle(v);
    place(false); step(25);
    if (!jet && !tank) check(v.radarAlt<.03, 'výškomer na dráhe');
    // vrtuľník na zemi: ↑/↓ pojazd, A/D otáčanie
    const FW=heli?'ArrowUp':'KeyW', BK=heli?'ArrowDown':'KeyS', UP=heli?'ShiftLeft':'ArrowDown', DN=heli?'ControlLeft':'ArrowUp';
    step(60,FW); stats.forward=b.velocity.x;
    step(30,FW,'KeyD'); stats.right=attitude().yaw;
    step(130,BK); stats.reverse=b.velocity.x;
    step(45,'KeyR'); stats.stop=b.velocity.length();
    check(stats.forward>1 && stats.right>.01,'rozjazd a zatáčanie');
    check(stats.reverse<-.5 && stats.stop<.5,'cúvanie a brzda');
    if (!tank) {
      place(true); step(23,FW,'KeyD'); stats.gentle=attitude();
      place(true); step(23,FW,'KeyD','ArrowRight',UP); stats.sharp=attitude(); stats.sharpVs=b.velocity.y; // stíhačka ↓, vrtuľník W = hore
      if (heli) { place(true); step(3,'ArrowUp','KeyW'); check(v.boost && !v.ctrl.thrUp,'W + ↑ = zrýchlenie bez stúpania'); place(true); step(23,FW,'KeyD','ArrowRight',UP); }
      check(heli ? v.ctrl.throttle===1 && v.ctrl.yaw===1 && v.ctrl.roll===1 && v.ctrl.thrUp : v.ctrl.throttle===1 && v.ctrl.steer===1 && v.ctrl.roll===1 && Math.abs(v.ctrl.pitch)===1,'súčasné vstupy');
      check((heli || stats.gentle.roll>0 && stats.gentle.roll<80) && stats.gentle.yaw>0,'zatáčanie A/D'); // vrtuľník A/D len otáča // A/D nakláňa svižne (stíhačka až 70°)
      check(jet ? stats.sharp.yaw>stats.gentle.yaw : stats.sharp.roll>stats.gentle.roll+5 && stats.sharpVs>.2,'ostrý náklon a stúpanie'); // pri plnom náklone stúpa pomalšie (ťah ide do strany)
      place(true); step(23,BK,'KeyA','ArrowLeft',DN); stats.down=attitude(); stats.downVs=b.velocity.y;
      check((jet ? stats.down.pitch < -1 : stats.downVs < -.5) && stats.down.roll < -5,'klesanie doľava');
      if (jet) {
        check(b.velocity.x>0 && b.velocity.x<120,'vzdušná brzda');
        // šípka = plynulý obrat okolo pozdĺžnej osi (aj 360°), po pustení sa obrat zastaví a náklon ostane
        place(true); let rot=0; const axis=()=>{const q=b.quaternion,f=q.vmult(new b.position.constructor(0,0,-1));return Math.abs(b.angularVelocity.dot(f));};
        for(let k=0;k<75;k++){step(1,'KeyW','ArrowRight');rot+=axis()/30;} stats.rollDeg=rot*180/Math.PI;
        check(stats.rollDeg>360,'obrat o 360° šípkou');
        step(30); check(axis()<.3,'zastavenie obratu');
      } else {
        place(false); step(90,'KeyW'); stats.lift=v.radarAlt; // W = stúpanie
        check(stats.lift>3,'vzlet šípkou');
        step(120,'KeyR'); step(240,'KeyS','KeyR'); // S = klesanie (C je od zavedenia chatu chat)
        stats.landed=v.radarAlt;
        check(stats.landed<.05 && Math.abs(b.velocity.y)<.2,'pristátie');
        step(50,'ArrowUp'); check(b.velocity.length()>2 && v.radarAlt<.1,'pojazd po pristátí');
      }
    }
    check(!v.destroyed,'poškodenie');
    g.exitVehicle(true);
    check(!v.ctrl.pitch && !v.ctrl.throttle && !v.ctrl.roll && !v.ctrl.steer,'uvoľnenie ovládania');
  }
  return {result, failures};
}
(async()=>{
  const {browser,page,errors} = await open({w:640,h:360});
  try {
    page.setDefaultTimeout(180000);
    await page.evaluate(()=>{window.__game.testMode=true;});
    await page.fill('#nick','Pilot'); await page.click('#startbtn');
    await page.waitForFunction(()=>window.__game.started);
    const {result,failures}=await page.evaluate(exerciseControls);
    console.log(JSON.stringify(result,(_,x)=>typeof x==='number'?+x.toFixed(3):x,2));
    failures.push(...errors.filter(e=>/^(pageerror|error):/.test(e)));
    if (failures.length) throw Error(failures.join('\n'));
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
