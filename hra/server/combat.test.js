import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat,collisions,recordMotion} from './combat.js';

function player(id,p,vel){
  const events=[];
  const ws={readyState:1,send:m=>events.push(JSON.parse(m))};
  const v=vel?{t:'car',r:'sedan',m:0,ride:1,vel,q:[0,0,0,1]}:null;
  const peer={id,events,last:1000,current:{w:'rifle',p,v,s:0}};
  recordMotion(peer,{v});
  return [ws,peer];
}
function drive(start,end,vel){
  const a=player('a',start,vel),b=player('b',[0,0,0],[0,0,0]);
  const c=player('c',[8,0,0]);
  const room=new Map([a,b,c]);
  collisions(room,1000);
  a[1].current.p=end;
  collisions(room,1080);
  collisions(room,1160);
  return [a,b,c].map(([,p])=>p.events);
}
test('rýchly prejazd celým autom vyvolá práve jeden výbuch pre každého vodiča',()=>{
  const [a,b,c]=drive([0,0,6],[0,0,-6],[0,0,-100]);
  for(const list of [a,b]){assert.equal(list.length,1);assert(list[0].impact.blast);}
  assert.equal(c[0].blast.length,2);
});
test('oddelené výšky, tesné minutie a teleport nespôsobia náraz',()=>{
  for(const [a,b] of [[[0,3,6],[0,3,0]],[[2,0,6],[2,0,0]],[[0,0,100],[0,0,-9]]]){
    assert.deepEqual(drive(a,b,[0,0,-60]),[[],[],[]]);
  }
});
test('bočné šuchnutie vo vysokej rýchlosti zmení iba normálovú rýchlosť',()=>{
  const [a,b,c]=drive([1.9,0,3],[1.7,0,-1],[-2.5,0,-50]);
  assert(!a[0].impact.blast&&!b[0].impact.blast);
  assert.equal(Math.abs(a[0].impact.n[0]),1);
  assert.equal(c.length,0);
});
test('zásah overuje zbraň, polohu, život a kadenciu, ignoruje dodané poškodenie',()=>{
  const a=player('a',[0,0,0]),b=player('b',[0,0,10]),room=new Map([a,b]);
  const hit=(at,w,time)=>{
    combat(...a,{shot:{id:time,w,origin:[0,at[1],0],dir:[0,0,1]}},room,time);
    combat(...a,{strike:{id:time,to:'b',at,w,damage:999}},room,time);
  };
  hit([0,0,10],'pistol',100);
  hit([0,0,50],'rifle',200);
  hit([0,0,10],'rifle',300);
  hit([0,0,10],'rifle',320);
  hit([0,.7,10],'rifle',400);
  b[1].current.dd=1;
  hit([0,0,10],'rifle',500);
  assert.deepEqual(b[1].events.filter(m=>m.wound).map(m=>m.wound.damage),[28,70]);
});

function pilot(id,type,p){
  const pair=player(id,p);
  const peer=pair[1],v={t:type,ride:1,vel:[0,0,0],q:[0,0,0,1]};
  peer.current.v=v;recordMotion(peer,{v});
  return pair;
}
test('Tank: výstrel, priamy zásah, okraj výbuchu a žiadny druhý zásah',()=>{
  const a=pilot('a','tank',[0,0,0]),b=player('b',[0,0,-185]);
  const c=player('c',[4,0,-185]),d=player('d',[9,0,-185]);
  const room=new Map([a,b,c,d]);
  const fire={op:'fire',id:1,kind:'shell',at:[0,4.91,0],vel:[0,0,-185],ride:1};
  const end={op:'end',id:1,age:1,at:[0,0,-185],to:'b',damage:999};
  const report=(ord,t)=>combat(...a,{ord},room,t);
  report({...fire,ride:8},900);
  report(fire,1000);report({...fire,id:2},1200);
  report({...end,at:[80,0,-185]},2000);
  report(end,2000);report(end,2001);
  assert.deepEqual(b[1].events.filter(e=>e.ord).map(e=>e.ord.op),['fire','end']);
  assert.deepEqual(b[1].events.filter(e=>e.wound).map(e=>e.wound.damage),[420]);
  assert.equal(c[1].events.at(-1).wound.damage,189);
  assert(!d[1].events.some(e=>e.wound));
  assert.equal(a[1].events.length,1);
});
test('Stíhačky: zámok na konkrétny let, navádzanie, jeden zásah a pripísanie smrti',()=>{
  const a=pilot('a','jet',[0,300,0]),b=pilot('b','jet',[0,300,-138]),room=new Map([a,b]);
  const report=(ord,t)=>combat(...a,{ord},room,t);
  report({op:'fire',kind:'missile',id:1,ride:1,at:[0,300,0],vel:[0,0,-25],to:'b',targetRide:1},1000);
  for(let i=1;i<=9;i++){
    const t=i/10;
    report({op:'guide',id:1,age:t,at:[0,300,-25*t-130*t*t],vel:[0,0,-25-260*t],tracking:true},1000+i*100);
  }
  report({op:'end',id:1,age:.91,at:[0,300,-130],to:'b',ride:1},1910);
  assert.equal(b[1].events.at(-1).wound.damage,420);
  b[1].current={dd:1};recordMotion(b[1],{},2000);recordMotion(b[1],{},2010);
  assert.equal(b[1].current.d,1);assert.equal(b[1].current.kb,'a');
});
test('Guľomet, rakety, svetlice a zákaz výstrelu spolujazdca',()=>{
  for(const [type,kind,speed,amount] of [['jet','bullet',1050,18],['heli','bullet',900,30],['tank','bullet',820,24],['attack','rocket',520,200]]){
    const a=pilot('a',type,[0,100,0]),b=player('b',[0,100,-speed*.1]),room=new Map([a,b]);
    const fire={op:'fire',kind,id:1,ride:1,at:[0,100,0],vel:[0,0,-speed]};
    const report=(ord,t)=>combat(...a,{ord},room,t);
    a[1].current.passenger='b';report(fire,500);a[1].current.passenger=null;
    report({...fire,vel:[0,0,NaN]},650);
    report(fire,1000);
    report({op:'end',id:1,age:.1,at:b[1].current.p,to:'b'},1100);
    assert.equal(b[1].events.length,3);assert.equal(b[1].events.at(-1).wound.damage,amount);
    report({...fire,kind:'flare',vel:[0,5,0],id:2},1200);
    assert.equal(b[1].events.length,type==='tank'?3:4);
  }
});
test('Zničenie vozidla, opakovaná správa a neoprávnený výbuch',()=>{
  const a=pilot('a','heli',[0,0,0]),b=player('b',[2,0,0]),room=new Map([a,b]);
  const report=ord=>combat(...a,{ord},room,1000);
  report({op:'secondary',at:[2,0,0]});
  report({op:'wreck',ride:2,at:[0,0,0]});
  report({op:'wreck',ride:1,at:[900,0,0]});
  assert.equal(b[1].events.length,0);
  for(let i=0;i<2;i++)report({op:'wreck',ride:1,at:[0,0,0]});
  assert.deepEqual(b[1].events.map(m=>m.ord?.op||m.wound?.damage),['wreck',88]);
});
