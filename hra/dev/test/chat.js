const assert = require('node:assert/strict');
const { open } = require('./run');
const WebSocket = require('../../server/node_modules/ws');
const { once } = require('node:events');
const { setTimeout: sleep } = require('node:timers/promises');

(async()=>{
  process.env.GAME_URL ||= 'http://127.0.0.1:18789/';
  const {origin}=new URL(process.env.GAME_URL);
  require('node:fs').mkdirSync(__dirname+'/../out',{recursive:true});
  const {browser,page,errors}=await open({before:page=>page.addInitScript(()=>{
    const Socket=window.WebSocket;
    window.WebSocket=class extends Socket {
      constructor(...args){
        super(...args);
        if(new URL(this.url).pathname==='/room')window.testRoom=this;
      }
    };
  })});
  const other=new WebSocket(origin.replace(/^http/,'ws')+'/room?n=TesterB',{origin});
  const received=[];
  other.on('message', data=>{
    const m=JSON.parse(data);
    if(m.chat)received.push(m.chat);
    if(m.ping)other.send('pong');
  });
  const state=()=>page.evaluate(()=>{
    const g=window.__game,el=document.querySelector('#chat'),log=el.querySelector('.log');
    return {open:el.classList.contains('open'),focus:document.activeElement?.id,overlay:g.overlay,paused:g.paused,
      width:el.offsetWidth,panelHeight:el.offsetHeight,height:el.querySelector('form').offsetHeight,locked:g.input.locked,log:log.textContent.slice(-200)};
  });
  try {
    await once(other,'open');
    other.send(JSON.stringify({n:'TesterB',p:[-3420,1,-130],hp:100}));
    await page.evaluate(()=>window.__game.testMode=true);
    await page.fill('#nick','TesterA');
    await page.click('#startbtn');
    await page.waitForFunction(()=>window.__dbg.MP.me);
    await page.evaluate(()=>window.__game.mpSend(1));
    await page.keyboard.press('KeyC');
    await page.waitForSelector('#chatIn:focus');
    const message='Ahoj z Piešťan, stretneme sa pri autobusovej stanici?';
    await page.keyboard.insertText(message);
    const opened=await state();
    console.log(opened);
    await page.screenshot({path:__dirname+'/../out/chat-'+(process.env.LABEL||'after')+'.png'});
    await page.keyboard.press('Enter');
    const waitFor = async (count) => {
      for(let i=0;i<100 && received.length<count;i++)await sleep(50);
      assert.equal(received.length,count);
    };
    await waitFor(1);
    assert.equal(received[0].t,message);
    assert.equal(received[0].n,'TesterA');
    assert(opened.height>=24 && opened.panelHeight<=34 && opened.width<=244);
    assert.equal((await state()).open,false);
    other.send(JSON.stringify({chat:'Jasné, čakám pri vchode.'}));
    await page.waitForFunction(()=>document.querySelector('#chat .log').textContent.includes('Jasné, čakám pri vchode.'));
    assert.equal(await page.locator('#chat .log .mine').count(),1);
    await page.keyboard.press('KeyC');
    await page.waitForSelector('#chatIn:focus');
    assert((await state()).panelHeight<=100);
    await page.screenshot({path:__dirname+'/../out/chat-history.png'});
    await page.keyboard.type('wasd cmphn ');
    assert.equal(await page.inputValue('#chatIn'),'wasd cmphn ');
    assert.equal((await state()).overlay,'chat');
    assert.equal((await state()).paused,false);
    await page.click('#chat .log');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Escape');
    assert.equal((await state()).open,false);
    assert.equal((await state()).paused,false);
    await page.keyboard.press('KeyC');
    await page.waitForSelector('#chatIn:focus');
    await page.mouse.click(600,280);
    assert.equal((await state()).locked,false);
    assert.equal((await state()).focus,'chatIn');
    const full='Ľščťžýáíé'.repeat(18).slice(0,160);
    await page.keyboard.insertText(full+'xyz');
    assert.equal(await page.inputValue('#chatIn'),full);
    await sleep(750);
    await page.click('#chat button');
    await waitFor(3);
    assert.equal(received[2].t,full);
    assert.equal((await state()).open,false);
    // Druhý pokus v limite musí ponechať text na ďalší pokus.
    const retry=await page.evaluate(()=>{
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyC'}));
      const input=document.querySelector('#chatIn');
      input.value='Nestratiť <b>správu</b>';
      input.form.requestSubmit();
      return [input.value,document.querySelector('#chat .tip').classList.contains('warn')];
    });
    assert.deepEqual(retry,['Nestratiť <b>správu</b>',true]);
    await sleep(800);
    await page.keyboard.press('Enter');
    await waitFor(4);
    assert.equal(received[3].t,'Nestratiť <b>správu</b>');
    await page.waitForFunction(()=>document.querySelector('#chat .log').textContent.includes('Nestratiť <b>správu</b>'));
    await sleep(750);
    await page.keyboard.press('KeyC');
    await page.waitForSelector('#chatIn:focus');
    const draft='Správa po obnovení spojenia';
    await page.keyboard.insertText(draft);
    await page.evaluate(()=>{
      window.testRoom.close();
      document.querySelector('#chat form').requestSubmit();
    });
    assert.equal(await page.inputValue('#chatIn'),draft);
    assert.equal((await state()).open,true);
    await page.waitForFunction(()=>window.__dbg.MP.me && window.testRoom.readyState===1);
    await page.keyboard.press('Enter');
    await waitFor(5);
    assert.equal(received[4].t,draft);
    assert.equal(received[4].n,'TesterA');
    await page.waitForFunction(()=>document.querySelector('#chat .log .mine.old'));
    await page.keyboard.press('KeyC');
    await page.waitForSelector('#chatIn:focus');
    assert(await page.locator('#chat .mine.old').first().isVisible());
    await page.keyboard.press('Escape');
    assert(!await page.locator('#chat .mine.old').first().isVisible());
    assert.equal((await state()).paused,false);
    console.log('OK',received.map(m=>[m.n,m.t.length]));
    assert.deepEqual(errors.filter(e=>e.startsWith('pageerror')),[]);
  }finally{other.terminate();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
