// MIX_ONLY=1 kontroluje ovládanie a zvukové výstupy aj na CI bez sieťovej trasy WebRTC.
// Dve karty jedného prehliadača, hlasový hovor cez WebRTC s testovacím mikrofónom.
const {open}=require('./run');
const assert=require('node:assert/strict');
(async()=>{
  let browser;
  const clients=[];
  try{
    for(const name of ['Anna','Boris']){
      const c=await open({browser,w:800,h:450,fakeMic:true});
      clients.push(c);browser=c.browser;
      const p=c.page;
      await p.context().grantPermissions(['microphone']);
      p.on('console',m=>{if(m.text().startsWith('hlas:'))console.log(name,m.text())});
      p.on('pageerror',err=>console.error(err.message));
      p.setDefaultTimeout(200000);
      await p.waitForFunction(()=>window.__game?.loadedUI);
      await p.evaluate(()=>{window.g=__game;g.testMode=true;g.input.lock=()=>{};window.mp=__dbg.MP});
      await p.fill('#nick',name);await p.click('#startbtn');
      await p.waitForFunction(()=>g.started&&mp.me);
      await p.evaluate(()=>g.mpSend(1));
      p.setDefaultTimeout(20000);
      console.log(name,'online');
    }
    const [a,b]=clients.map(c=>c.page);
    await a.waitForFunction(()=>mp.peers.size===1);
    await a.evaluate(()=>{g.phone.open();g.phone.render('voice');document.querySelector('#phone [data-action^="vc:inv:"]').click()});
    await b.bringToFront();
    await b.click('#vcToast button[data-vc="acc"]');
    console.log('Pozvanie prijaté');
    await b.waitForFunction(()=>[...__vc.peers.values()].some(p=>p.audio),null,{timeout:30000});
    await b.evaluate(()=>{
      window.peer=[...__vc.peers.values()][0];
      g.phone.open();g.phone.render('voice');
      const el=document.querySelector('[data-vc-vol]');el.value='40';el.dispatchEvent(new Event('input',{bubbles:true}));
      g.phone.close();
    });
    if(await b.isHidden('#pause'))await b.keyboard.press('Escape');
    await b.click('[data-tab="nastavenia"]');
    await b.click('#pmAudio');
    console.log('Zvuk otvorený');
    await b.fill('#setVol','0.5');
    await b.fill('#setVoice','0.25');
    await b.fill('#setEffects','0.6');
    assert.equal(await b.evaluate(()=>peer.audio.volume),.05);
    await b.fill('#setVol','0');
    assert.equal(await b.evaluate(()=>peer.audio.volume),0);
    await b.fill('#setVol','0.5');
    await b.fill('#setEffects','0');
    assert.equal(await b.evaluate(()=>peer.audio.volume),.05);
    await b.fill('#setEffects','0.6');
    await b.evaluate(()=>{
      const ctx=g.audio.ctx;
      window.analyser=ctx.createAnalyser();
      g.audio.comp.connect(analyser);
      const samples=new Float32Array(analyser.fftSize);
      window.peak=()=>{
        analyser.getFloatTimeDomainData(samples);
        return samples.reduce((max,x)=>Math.max(max,Math.abs(x)),0);
      };
    });
    await b.waitForTimeout(500);
    assert(await b.evaluate(()=>peak()<.001));
    await b.click('#testSound');
    await b.waitForFunction(()=>peak()>.003);
    await b.waitForTimeout(500);
    await b.fill('#setVol','0');
    await b.click('#testSound');
    await b.waitForTimeout(70);
    assert(await b.evaluate(()=>peak()<.001));
    await b.fill('#setVol','0.5');
    await b.keyboard.press('Escape');
    await b.waitForFunction(()=>!g.paused&&Math.abs(g.audio.master.gain.value-.3)<.001);
    const result=await b.evaluate(()=>{
      const saved=new g.settings.constructor();
      return [saved.volume,saved.effectsVolume,saved.voiceVolume,peer.audio.volume,__vc.micOn];
    });
    assert.deepEqual(result,[.5,.6,.25,.05,true]);
    console.log('Mix OK',result);
    if(process.env.MIX_ONLY==='1')console.log('Kontrola prenosu médií vypnutá cez MIX_ONLY');
    else {
      await b.waitForFunction(()=>peer.pc.connectionState==='connected',null,{timeout:30000});
      await b.waitForFunction(async()=>[...(await peer.pc.getStats()).values()].some(r=>r.type==='inbound-rtp'&&r.totalAudioEnergy>0));
      console.log('WebRTC OK');
    }
    for(const c of clients)assert.deepEqual(c.errors.filter(x=>x.startsWith('pageerror')),[]);
  }catch(err){
    for(const c of clients)console.log(await c.page.evaluate(()=>({
      mic:!!window.__vc?.stream,paused:window.__game?.paused,
      peers:[...(__vc?.peers?.values()||[])].map(p=>[p.pc.connectionState,p.pc.signalingState,!!p.audio])
    })).catch(()=>null));
    throw err;
  }finally{await browser?.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
