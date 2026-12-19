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
