// Jediná fyzikálna strela je u strelca. Ostatní vykresľujú len jej stopu.
// Na sieti sú absolútne súradnice aj pri posunoch počiatku počas letu.
function roundPosition(p){return [game.world.absX(p.x),p.y,game.world.absZ(p.z)];}
function startRound(kind,pos,vel,target){
  const v=game.player.inVehicle,room=MP.room;
  if(!room?.ord||!v||v.passenger||v.driver!==game.player)return;
  const id=++MP.seq;
  room.ord({op:'fire',id,kind,ride:v.mpRide,at:roundPosition(pos),vel:vel.toArray(),
    to:target?.peer,targetRide:target?.veh?.ride});
  return {id,room};
}
function endRound(p,at,target){
  if(p.mpWeapon&&MP.room?.strike){
    MP.room.strike({id:p.mpId,w:p.mpWeapon,to:'',at:roundPosition(at)});
    return;
  }
  const shot=p.net;
  if(!shot||shot.room!==MP.room)return;
  shot.room.ord({op:'end',id:shot.id,age:p.age,at:roundPosition(at),
    to:target?.peer,ride:target?.veh?.ride});
  p.net=null;
}
function guideRound(m){
  if(!m.net||m.net.room!==MP.room||m.age-(m.net.last||0)<.1)return;
  m.net.last=m.age;
  m.net.room.ord({op:'guide',id:m.net.id,age:m.age,at:roundPosition(m.pos),
    vel:m.vel.toArray(),tracking:!!m.target?.peer});
}
function secondaryRound(pos,barrel){
  MP.room?.ord?.({op:'secondary',at:roundPosition(pos),barrel});
}
function wreckRound(v){
  if(!v.driver&&v.lastHitBy===game.player)secondaryRound(v.body.position,false);
  if(MP.room?.ord&&v===game.player.inVehicle&&!v.passenger)
    MP.room.ord({op:'wreck',ride:v.mpRide,at:roundPosition(v.body.position)});
}

const remoteRounds=new Map(),roundPoint=new THREE.Vector3();
function remoteEvent(g,e){
  const key=e.from+':'+e.id,fx=g.effects;
  const pos=new THREE.Vector3(g.world.localX(e.at[0]),e.at[1],g.world.localZ(e.at[2]));
  if(e.op==='end'||e.op==='wreck'||e.op==='secondary'){
    remoteRounds.delete(key);
    if(e.expired)return;
    if(e.kind==='bullet'){
      fx.impact(pos,null,'metal');g.audio.impact(pos,true);
    }else{
      const size=e.op==='secondary'?(e.barrel ? .9 : .85):
        e.kind==='shell'?1.4:e.kind==='rocket' ? .9 : e.kind==='missile'?1.3:e.car ? .85 : 1.6;
      fx.explosion(pos,size,pos.y<5);g.audio.explosion(pos,size);
    }
    return;
  }
  if(e.op==='guide'){
    const r=remoteRounds.get(key);
    if(r){r.pos.fromArray(e.at);r.vel.fromArray(e.vel);r.to=e.to;}
    return;
  }
  const vel=new THREE.Vector3().fromArray(e.vel);
  if(e.kind==='flare'){
    g.projectiles.dropFlare(pos,vel,e.from,true);
    return;
  }
  if(!e.silent&&(e.kind==='bullet'||e.kind==='shell')){
    fx.flash(pos,vel.clone().normalize(),e.kind==='shell'?4:.8);
    g.audio.shot(pos,e.sound||(e.kind==='shell'?'cannon':'mg'));
  }else if(!e.silent)g.audio.launch(pos,1.6,1);
  if(remoteRounds.size>=256)remoteRounds.delete(remoteRounds.keys().next().value);
  remoteRounds.set(key,{kind:e.kind,from:e.from,pos:new THREE.Vector3().fromArray(e.at),vel,
    age:0,life:e.silent ? .5 : e.kind==='bullet'?2.5:e.kind==='rocket'?7.5:14.5,g:e.g||0,to:e.to,ride:e.targetRide});
}
function drawRemoteRounds(dt){
  const fx=game.effects,W=game.world;
  MP.incoming=false;
  for(const [key,r] of remoteRounds){
    const guided=r.kind==='missile',bullet=r.kind==='bullet';
    r.age+=dt;
    if(r.age>r.life||!MP.room||!MP.peers.has(r.from)){
      remoteRounds.delete(key);continue;
    }
    if(guided&&r.to===MP.me&&game.player.inVehicle?.mpRide===r.ride)MP.incoming=true;
    r.vel.y-=r.g*dt;
    if(r.kind==='rocket')r.vel.multiplyScalar(1-.02*dt);
    r.pos.addScaledVector(r.vel,dt);
    const p=roundPoint.set(W.localX(r.pos.x),r.pos.y,W.localZ(r.pos.z));
    fx.tracer(0,p,r.vel,bullet?9:4,bullet ? .06 : .23);
    if(!bullet&&r.age<(guided?3.2:r.kind==='shell' ? .5 : 7)){
      fx.smoke.emit(p.x,p.y,p.z,0,.2,0,1.6,.35,1.7,.76,.76,.76,.45,1,-.2);
      if(r.kind!=='shell')fx.fire.emit(p.x,p.y,p.z,0,0,0,.08,1,.3,1,.7,.3,1);
    }
  }
}
