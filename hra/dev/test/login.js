// Proti dočasnému serveru s prázdnou DB, GAME_URL=http://127.0.0.1:8118/
const {open}=require('./run');
const assert=require('node:assert/strict');
process.env.INIT="localStorage.setItem('zakladna_kobalt_nastavenia4',JSON.stringify({profile:'low',autoQ:false}))";
(async()=>{
  const {browser,page,errors}=await open({noWait:true,w:1024,h:640});
  try {
    page.setDefaultTimeout(180000);
    const name='intro_'+Date.now().toString(36);
    await page.fill('#nick',name);
    await page.fill('#pass','test-login-2026');
    await page.click('#enter');
    await page.waitForSelector('#identity');
    await page.waitForFunction(()=>window.__game?.loadedUI||document.querySelector('#loadtxt').textContent);
    console.log('ready',await page.evaluate(()=>[performance.now(),document.querySelector('#loadtxt').textContent]));
    await page.evaluate(()=>{window.g=__game;g.testMode=true;});
    await page.click('#casting button:last-child');
    assert.equal(await page.textContent('#casting strong'),'Rišo Balič');
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/lobby.png'});
    const saved=page.waitForResponse(r=>r.url().endsWith('/save'));
    await page.click('#startbtn');
    assert.equal((await saved).status(),204);
    await page.evaluate(()=>{
      for(let i=0;i<30;i++){g.frame(1/60);g.input.endFrame();}
      g.render();
      g.phone.wallet=97;g.phone.save();
      return g.phone.pending;
    });
    const data=await page.evaluate(async()=>{
      await fetch('/logout',{method:'POST',headers:{Accept:'application/json'}});
      return (await fetch('/enter',{method:'POST',body:new URLSearchParams({name:document.querySelector('#nick').value,pass:'test-login-2026'})})).json();
    });
    console.log(data);
    assert.equal(data.user,name);assert.equal(data.save.look,1);assert.equal(data.save.wallet,97);
    assert.equal(data.save.place.length,3);
    await page.reload({waitUntil:'commit'});
    await page.waitForSelector('#identity');
    await page.waitForFunction(()=>window.__game?.loadedUI);
    assert.equal(await page.textContent('#casting strong'),'Rišo Balič');
    await page.evaluate(()=>{window.g=__game;g.testMode=true;});
    await page.click('#startbtn');
    const resumed=await page.evaluate(()=>[g.phone.wallet,g.world.absX(g.player.body.position.x),g.world.absZ(g.player.body.position.z)]);
    assert.deepEqual(resumed,[97,...data.save.place.slice(0,2)]);
    console.log('Obnovený účet, vzhľad, peňaženka aj poloha',resumed);
    assert(!errors.some(x=>x.startsWith('pageerror')));
  } finally {console.log(errors.slice(0,5).map(x=>x.slice(0,300)));await browser.close();}
})().catch(err=>{console.error(err);process.exit(1);});
