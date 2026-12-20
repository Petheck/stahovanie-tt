import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Seats} from './seats.js';
import {collisions,recordMotion} from './combat.js';
import {ordnance} from './ordnance.js';

const key='-340012:12121';
function room(){
  const seats=new Seats(), entries=new Map();
  const players=Array.from({length:6},(_,id)=>{
    const peer={id:String(id),current:{p:[0,1,1],w:'fist',n:'Tester'+id},events:[]};
    const ws={readyState:1,send:raw=>peer.events.push(JSON.parse(raw))};
    entries.set(ws,peer);
    return {peer,ws};
  });
  const pose=()=>({p:[0,1,0],v:{t:'car',ride:9,q:[0,0,0,1],key,vel:[0,0,0]}});
  const join=(i,k=key)=>{
    const {ws,peer}=players[i];
    seats.request(ws,peer,{key:k,pose:pose()},s=>s,entries);
    return peer.events.at(-1).seat;
  };
  return {seats,join,entries,players,pose};
}

test('Prvý šoféruje, ďalší štyria sedia a šiesty musí počkať',()=>{
  const {seats,join,entries,players,pose}=room();
  for(let i=0;i<5;i++)assert.equal(join(i).index,i);
  assert.equal(join(5).reason,'full');
  const driver=players[0].peer;
  const next=pose();next.p=[0,1,2];next.v.vel=[0,0,10];
  seats.update(driver,next,next,recordMotion);
  const fake=pose();fake.p=[0,1,500];
  seats.update(players[1].peer,fake,fake,recordMotion);
  for(const {peer} of players.slice(0,5))assert.deepEqual(peer.current.p,next.p);
  collisions(entries);
  for(const {peer} of players)assert(!peer.events.some(e=>e.impact));
  seats.leave(players[2].peer,entries);
  assert.equal(join(5).index,4);
  seats.leave(driver,entries);
  assert.equal(players[1].peer.events.at(-1).seat.index,0);
  assert.equal(players[1].peer.current.passenger,null);
  assert.deepEqual(players[1].peer.velocity,[0,0,10]);
  seats.leave(players[1].peer,entries,true);
  for(const {peer} of players.slice(3))assert(peer.events.at(-1).seat.wreck&&!peer.crew);
  assert.equal(seats.cars.size,0);
});

test('Vzdialené nastupovanie je odmietnuté a posledný odchod uvoľní auto',()=>{
  const {seats,join,entries,players}=room();
  join(0);
  players[1].peer.current.p=[50,1,1];
  assert.equal(join(1).reason,'far');
  assert.equal(join(0).reason,'unavailable');
  seats.leave(players[0].peer,entries);
  assert(players[1].peer.events.at(-1).seat.park);
  assert.equal(seats.cars.size,0);
  assert.equal(join(2).index,0);
});

test('Stíhačka má dve miesta, povel smie dať iba strelec a po odchode pilota preberie let',()=>{
  const {seats,entries,players}=room();
  const pose=()=>({p:[0,1,0],v:{t:'jet',ride:7,q:[0,0,0,1],key,vel:[0,0,0]}});
  const request=(i,data)=>{
    const {ws,peer}=players[i];
    seats.request(ws,peer,{key,...data},s=>s,entries);
    return peer.events.at(-1)?.seat;
  };
  const {peer:pilot,ws}=players[0],gunner=players[1].peer;
  const fire=id=>ordnance(ws,pilot,{op:'fire',id,kind:'bullet',at:[0,1,0],ride:7,vel:[0,0,1050]},entries,Date.now());
  assert.equal(request(0,{action:'join',pose:pose()}).index,0);
  assert.equal(request(1,{action:'join'}).index,1);
  assert.equal(request(2,{action:'join'}).reason,'full');
  const gun={action:'gun',weapon:0,fire:true};
  request(0,gun);request(2,gun);request(1,{...gun,weapon:3});
  fire(1);
  assert(!pilot.ord);
  request(1,gun);
  assert.equal(pilot.events.at(-1).seat.gun,true);
  fire(2);
  assert.equal(pilot.ord.get(2).from,gunner.id);
  const next=pose();next.p=[0,50,12];next.v.vel=[0,0,120];
  seats.update(pilot,next,next,recordMotion);
  assert.deepEqual(gunner.current.p,next.p);
  seats.leave(pilot,entries);
  assert.equal(gunner.events.at(-1).seat.index,0);
  assert.deepEqual(gunner.velocity,[0,0,120]);
  assert.equal(gunner.current.passenger,null);
});
