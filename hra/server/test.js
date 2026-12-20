import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {WebSocket} from 'ws';

test('Účty, postup, izolácia hosťa a dvaja hráči', {timeout:14000},async t=>{
  const origin='http://127.0.0.1:18118';
  const child=spawn(process.execPath,['server.js'],{cwd:import.meta.dirname,env:{...process.env,PORT:'18118',ORIGIN:origin,DB_FILE:':memory:'}});
  t.after(()=>child.kill());
  await once(child.stdout,'data');
  for(const [name,type] of [
    ['cracked_concrete.ktx2','image/ktx2'],['cracked_concrete_02.ktx2','image/ktx2'],
    ['rough_plaster_broken.ktx2','image/ktx2'],['damaged_plaster.ktx2','image/ktx2'],
    ['basis_transcoder.js','text/javascript'],['basis_transcoder.wasm','application/wasm']
  ]){
    const res=await fetch(origin+'/tex/'+name);
    assert.equal(res.status,200);
    assert.equal(res.headers.get('content-type'),type);
    assert.ok((await res.arrayBuffer()).byteLength>1024);
  }
  assert.equal((await fetch(origin+'/tex/other.js')).status,404);
  for(const [name,type] of [['motor_auto.wav','audio/wav'],['naraz.mp3','audio/mpeg']]){
    const res=await fetch(origin+'/zvuky/'+name);
    assert.equal(res.status,200);
    assert.equal(res.headers.get('content-type'),type);
    assert.ok((await res.arrayBuffer()).byteLength>1024);
  }
  assert.equal((await fetch(origin+'/zvuky/ZDROJE.md')).status,404);
  const post=(route,body,cookie='',site=origin)=>fetch(origin+route,{method:'POST',redirect:'manual',headers:{origin:site,cookie},body});
  const form=new URLSearchParams({name:'host_test',pass:'test-play-2026'});
  assert.equal((await post('/register',form,'','https://invalid.example')).status,403);
  const created=await post('/register',form);
  assert.equal(created.status,303);
  const cookie=created.headers.get('set-cookie').split(';')[0];
  assert.equal((await post('/save','{}')).status,401);
  assert.equal((await post('/save','{"done":2,"step":0,"wallet":-1}',cookie)).status,400);
  const progress={done:1,step:1,job:'Nočný kuriér',wallet:54};
  assert.equal((await post('/save',JSON.stringify(progress),cookie)).status,204);
  await post('/logout','',cookie);
  const config=async cookie=>{
    const html=await (await fetch(origin,{headers:{cookie}})).text();
    return JSON.parse(decodeURIComponent(html.match(/name="city-room" content="([^"]+)"/)[1]));
  };
  assert.equal((await config(cookie)).save,null);
  const login=await post('/login',form);
  assert.deepEqual((await config(login.headers.get('set-cookie').split(';')[0])).save,progress);
  const join=async(name='')=>{
    const socket=new WebSocket(origin.replace('http','ws')+'/room?n='+encodeURIComponent(name),{origin});
    t.after(()=>socket.terminate());
    const [hello]=await once(socket,'message');
    return [socket,JSON.parse(hello).id];
  };
  const [a,id]=await join('Adam'),[b]=await join();
  // Správa odoslaná ihneď po pripojení má správne meno ešte pred prvou polohou.
  const text='Ľudia z Piešťan '.repeat(11);
  const chat=async socket=>{
    for(;;){
      const msg=JSON.parse((await once(socket,'message'))[0]);
      if(msg.chat)return msg.chat;
    }
  };
  const echo=chat(a),received=chat(b);
  a.send(JSON.stringify({chat:text}));
  assert.deepEqual(await received,{id,n:'Adam',t:text.slice(0,160)});
  assert.deepEqual(await echo,await received);
  a.send(JSON.stringify({n:'Adam',look:12,w:'fist',punch:-.85,p:[1,2,3],v:{t:'car',r:'sedan',q:[0,0,0,1],m:0,c:3}}));
  let players;
  do{players=JSON.parse((await once(b,'message'))[0]).players;}while(!players.length);
  assert.equal(players[0].peer,id);
  assert.equal(players[0].presence.look,12);
  assert.equal(players[0].presence.punch,-.85);
  assert.deepEqual(players[0].presence.p,[1,2,3]);
  assert.equal(players[0].presence.v.r,'sedan');
  assert.equal(players[0].presence.v.m,0);
  await new Promise(resolve=>setTimeout(resolve,65));
  a.send(JSON.stringify({n:'Adam',look:99,p:[4,5,6],w:'knife',punch:.6,anim:[1,-3,5,1,0]}));
  do{players=JSON.parse((await once(b,'message'))[0]).players;}while(players[0]?.presence.p[0]!==4);
  assert.equal(players[0].presence.look,0);
  assert.equal(players[0].presence.punch,.6); // bodnutie nožom vidia aj ostatní
  assert.deepEqual(players[0].presence.anim,[1,-3,5,1,0]);
  for (const [i,type] of ['jet','attack','heli','heli'].entries()){
    await new Promise(resolve=>setTimeout(resolve,65));
    const q=[0,0,0,1],p=[10+i,20,3];
    a.send(JSON.stringify({n:'Adam',p,v:{t:type,q,power:1.6,gear:-1,hook:[0,i===3?-88:-9,0],load:{q,r:'sedan',c:2}}}));
    do{players=JSON.parse((await once(b,'message'))[0]).players;}while(players[0]?.presence.p[0]!==p[0]);
    const v=players[0].presence.v;
    assert.equal(v.t,type);
    assert.equal(v.power,1);
    assert.equal(v.gear,0);
    assert.equal(v.load?.r,i===2?'sedan':undefined);
    assert.deepEqual(v.hook,i===2?[0,-9,0]:undefined);
  }
  a.close();await once(a,'close');
  do{players=JSON.parse((await once(b,'message'))[0]).players;}while(players.length);
});

test('Úvod, účet, postava a návrat do hry', {timeout:15000},async t=>{
  const origin='http://127.0.0.1:18119';
  const child=spawn(process.execPath,['server.js'],{cwd:import.meta.dirname,env:{...process.env,PORT:'18119',ORIGIN:origin,DB_FILE:':memory:'}});
  t.after(()=>child.kill());
  await once(child.stdout,'data');
  const post=(path,body,cookie='')=>fetch(origin+path,{method:'POST',headers:{origin,cookie},body});
  const form=new URLSearchParams({name:'PrIoR_42',pass:'test-play-2026'});
  const html=await (await fetch(origin)).text();
  const url=html.match(/src="(\/city-[0-9a-f]+\.js)"/)[1];
  assert.ok(html.length<500000);
  const js=await fetch(origin+url);
  assert.match(js.headers.get('cache-control'),/immutable/);
  assert.match(await js.text(),/class CityPhone/);
  const first=await post('/enter',form);
  assert.deepEqual(await first.json(),{created:true,user:'prior_42',save:null});
  const cookie=first.headers.get('set-cookie').split(';')[0];
  const save={wallet:55,done:1,step:0,look:13,place:[200,150,-.2]};
  assert.equal((await post('/save',JSON.stringify({...save,look:14}),cookie)).status,400);
  assert.equal((await post('/save',JSON.stringify({...save,owner:'other'}),cookie)).status,409);
  assert.equal((await post('/save',JSON.stringify(save),cookie)).status,204);
  await post('/logout','',cookie);
  assert.equal((await post('/save',JSON.stringify(save),cookie)).status,401);
  assert.equal((await post('/enter',new URLSearchParams({name:'prior_42',pass:'test-wrong-123'}))).status,401);
  assert.deepEqual(await (await post('/enter',form)).json(),{created:false,user:'prior_42',save});
});
