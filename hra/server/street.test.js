import test from 'node:test';
import assert from 'node:assert/strict';
import {CYCLE_BAYS,SPRINT,StreetRoom} from '../dev/src/098zz_sport.mjs';

function fixture(){
  const room=new StreetRoom();
  const entries=['Ana','Boris'].map(id=>{
    const messages=[];
    const ws={readyState:1,send:s=>messages.push(JSON.parse(s).sport)};
    const peer={id,current:{n:id,s:0,p:[0,1,0]}};
    return [ws,peer,messages];
  });
  const request=(i,q,time=100)=>room.request(entries[i][0],entries[i][1],q,entries,time);
  function update(i,[x,z],now,extra={}){
    const [ws,p]=entries[i];
    p.current={...p.current,p:[x,1,z],...extra};
    room.update(ws,p,p.current,{tilt:.5},entries,now);
  }
  return {room,entries,request,update};
}
test('Všetkých 28 bicyklov · výlučný jazdec, zmena polohy, odpojenie',()=>{
  const {room,entries,request,update}=fixture();
  assert.equal(CYCLE_BAYS.length,28);
  for(const [id,[x,,z]] of CYCLE_BAYS.entries()){
    request(0,{action:'take',id});assert.equal(room.bikes[id].owner,null);
    for(const i of [0,1]){update(i,[x,z],1,{y:0});request(i,{action:'take',id});}
    assert.equal(room.bikes[id].owner,'Ana');
    update(0,[x+12,z],2);
    assert.equal(entries[0][1].current.tilt,.5);
    room.leave(entries[0][1],entries);
    assert.equal(room.bikes[id].x,x+12);assert.equal(room.bikes[id].owner,null);
    update(0,[0,0],3);
  }
});
test('Dvaja jazdci · poradie, preskočenie brány a predčasný štart',()=>{
  const {room,entries,request,update}=fixture();
  const start=()=>{for(const i of [0,1]){
    update(i,SPRINT[0],100,{v:{t:'car'}});
    request(i,{action:'race'});
  }};
  start();
  assert.equal(room.racers.size,2);
  update(1,SPRINT.at(-1),11000);assert.equal(room.racers.get('Boris').next,1);
  for(let n=1;n<SPRINT.length;n++)for(const i of [1,0])update(i,SPRINT[n],11000+n*12000-i);
  for(const i of [1,0])assert.match(entries[i][2].find(m=>m.end).end,new RegExp('^'+(2-i)+'[.] miesto'));
  assert.equal(room.racers.size,0);start();update(0,SPRINT[1],200);
  assert.equal(entries[0][2].at(-1).end,'Predčasný štart');
});

test('Okamžitý presun po štarte sa nezapočíta',()=>{
  const {room,entries,request,update}=fixture();
  update(0,SPRINT[0],100,{v:{t:'car'}});
  request(0,{action:'race'});
  update(0,SPRINT[1],10200);
  assert.equal(room.racers.size,0);
  assert.equal(entries[0][2].at(-1).end,'Neplatný prejazd medzi bránami');
});

test('Póza je ohraničená a neprepisuje fyziku ani stav sedadla',()=>{
  const room=new StreetRoom(),peer={id:'a',sportReady:true};
  const parse=(anim,w='rifle',extra={})=>{
    const s={w,p:[0,1,0],...extra};
    room.update({},peer,s,{anim},[]);
    return s.anim;
  };
  assert.deepEqual(parse([3,-5,4,3,200]),[3,-5,4,3,200]);
  assert.deepEqual(parse([-99,77,82,255,1400]),[-12,12,60,7,1000]);
  assert.deepEqual(parse([1,0,0,0,88],'fist'),[1,0,0,0,0]);
  for(const a of [null,{},[],[0,0,null,0,0],[1,2,NaN,0,0],[1,2,3,4,5,6]])
    assert.equal(parse(a),undefined);
  assert.equal(parse([1,0,0,1,0],'rifle',{v:{t:'car'}}),undefined);
});
