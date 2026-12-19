// Zvuky zo súborov (hra/zvuky): načítanie, okamžitý nástup, prehrávanie výstrelov, výbuchu, rakety, nárazu a motorov.
// Potrebuje HTTP (fetch cez file:// nefunguje): v priečinku hra spusti  python3 -m http.server 8765
// a potom z dev: GAME_URL=http://127.0.0.1:8765/index.html node test/sounds.js
const {open}=require('./run');
(async()=>{
  const {browser,page,errors}=await open({w:640,h:360,dpr:1});
  await page.evaluate(()=>window.__game.testMode=true);
  await page.click('#startbtn');
  await page.waitForFunction(()=>{const a=window.__game.audio;return a.samples&&Object.keys(a.samples).length>=9;},null,{timeout:60000}).catch(()=>{});
  const R=await page.evaluate(()=>{
    const g=window.__game,a=g.audio,ctx=a.ctx,out={state:ctx&&ctx.state,loaded:Object.keys(a.samples||{}).sort(),lead:{},dur:{}};
    for(const k in a.samples){out.lead[k]=Math.round(a.sampleLead[k]*1000);out.dur[k]=+a.samples[k].duration.toFixed(2);}
    // počítadlo prehratí zo súborov
    const played=[];const _ps=a.playSample.bind(a);a.playSample=function(n,...r){const ok=_ps(n,...r);if(ok&&a.samples[n])played.push(n);return ok;};
    const p=g.player.renderPos.clone();
    for(const k of ['rifle','pistol','mg','heavy','cannon'])a.shot(p,k);
    a.explosion(p.clone().setX(p.x+30),1.5);a.launch(p);a.crash(p,1.5);
    const car=a.createEngine('car'),tank=a.createEngine('tank'),jet=a.createEngine('jet');
    for(let k=0;k<5;k++){a.updateEngine(car,p,k/4,1);a.updateEngine(tank,p,k/4,.5,5);a.updateEngine(jet,p,.5,.5);}
    out.engines={car:!!car.sample,tank:!!tank.sample,jet:!jet.sample,carRate:+car.params.src.playbackRate.value.toFixed(2)};
    a.stopEngine(car);a.stopEngine(tank);a.stopEngine(jet);
    out.played=played;
    // bez súborov (napr. file://) sa použije syntéza
    const keep=a.samples;a.samples={};let synth=true;try{a.shot(p,'rifle');a.explosion(p,1);a.launch(p);a.crash(p,1);const e=a.createEngine('car');synth=!e.sample;a.stopEngine(e);}catch(e){synth='chyba '+e.message;}a.samples=keep;out.fallback=synth;
    return out;
  });
  console.log(JSON.stringify(R));
  const need=['gulomet','kanon','motor_auto','motor_tank','naraz','pistol','puska','raketa','vybuch'];
  const fail=[];
  if(JSON.stringify(R.loaded)!==JSON.stringify(need))fail.push('nenačítané zvuky');
  for(const k in R.lead)if(R.lead[k]>30)fail.push('ticho na začiatku '+k+' '+R.lead[k]+' ms');
  for(const k of ['puska','pistol','gulomet','kanon','vybuch','raketa','naraz'])if(!R.played.includes(k))fail.push('neprehral sa '+k);
  if(!R.engines.car||!R.engines.tank||!R.engines.jet)fail.push('motory');
  if(R.fallback!==true)fail.push('náhradná syntéza '+R.fallback);
  const bad=errors.filter(e=>!/GPU stall|willReadFrequently|GL Driver|favicon|404/.test(e));
  if(bad.length)fail.push('chyby: '+bad.join(' | ').slice(0,600));
  await browser.close();
  if(fail.length){console.error(fail.join('\n'));process.exit(1);}
  console.log('OK');
})().catch(e=>{console.error(e);process.exit(1);});
