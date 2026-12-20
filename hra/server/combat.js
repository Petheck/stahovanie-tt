// Spoločná simulácia miestnosti pre Node aj Cloudflare. Pozície sú absolútne.
import { ordnance, markImpact } from './ordnance.js';
import { mpHull } from '../dev/src/098r_bounds.mjs';

const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul = (a,k) => [a[0]*k,a[1]*k,a[2]*k];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const zero = [0,0,0];
const valid = a => Array.isArray(a) && a.length===3 && a.every(Number.isFinite);
function axes(q){
  const len=Math.hypot(...q)||1;
  const [x,y,z,w]=q.map(n=>n/len);
  return [[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y)],
    [2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)],
    [2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)]];
}
function radius(box,axis){
  let r=0;
  for(let i=0;i<3;i++)r+=Math.abs(dot(box.axes[i],axis))*box.size[i];
  return r;
}
// Spojitý SAT medzi dvoma snímkami. Zachytí aj prejazd cez celé vozidlo.
function contact(a,b,travel,ground){
  const delta=sub(b.center,a.center), directions=[...a.axes,...b.axes];
  for(const x of a.axes)for(const y of b.axes)directions.push(cross(x,y));
  let enter=-Infinity,exit=1,normal,depth=Infinity,closest;
  for(const axis of directions){
    const len=Math.hypot(...axis);
    if(len<1e-6)continue;
    const n=mul(axis,1/len),r=radius(a,n)+radius(b,n);
    const end=dot(delta,n), speed=dot(travel,n), start=end-speed;
    if(Math.abs(speed)<1e-6){
      if(Math.abs(start)>r)return;
    }else{
      const t=-start/speed, span=r/Math.abs(speed);
      if(t-span>enter){enter=t-span;normal=mul(n,-Math.sign(speed));}
      exit=Math.min(exit,t+span);
      if(exit<Math.max(enter,0))return;
    }
    if((!ground||Math.abs(n[1])<.6)&&r-Math.abs(end)<depth){
      depth=r-Math.abs(end);closest=mul(n,Math.sign(end)||1);
    }
  }
  if(enter<0){if(depth<=0)return;normal=closest;}
  if(!normal)return;
  if(ground){
    const l=Math.hypot(normal[0],normal[2]);
    if(l<.5)return;
    normal=[normal[0]/l,0,normal[2]/l];
  }
  return {normal,time:Math.max(0,enter),depth:Math.max(0,radius(a,normal)+radius(b,normal)-dot(delta,normal))};
}
function send(ws,msg){
  try{if(ws.readyState===1)ws.send(JSON.stringify(msg));}catch{}
}

export function recordMotion(peer,data,now=Date.now()){
  if(peer.current){
    if(peer.current.dd&&!peer.wasDead){
      peer.deaths=(peer.deaths||0)+1;
      peer.killer=peer.attacker?.until>now?peer.attacker.id:null;
      peer.attacker=null;
    }
    peer.wasDead=!!peer.current.dd;
    if(peer.deaths){peer.current.d=peer.deaths;peer.current.kb=peer.killer;}
  }
  const v=peer.current?.v;
  if(!v){peer.previous=null;return;}
  v.ride=data.v.ride|0;
  const u=data.v.vel;
  peer.velocity=valid(u)&&Math.hypot(...u)<=(v.t==='car'?130:500)?u:zero;
  if(v.t!=='car')v.velocity=peer.velocity;
  if(Number.isFinite(data.v.condition))v.condition=Math.max(0,Math.min(1,data.v.condition));
  if(v.t==='tank'&&Array.isArray(data.v.aim)&&data.v.aim.length===2&&data.v.aim.every(Number.isFinite))
    v.aim=data.v.aim.map(x=>Math.max(-Math.PI,Math.min(Math.PI,x)));
}

function sample(ws,peer,now){
  const {p,v}=peer.current,prev=peer.previous,hull=mpHull(v);
  const basis=axes(v.q);
  const boxes=hull.boxes.map(size=>({axes:basis,size,center:p.map((x,i)=>x+basis[1][i]*size[3]+basis[2][i]*size[4])}));
  peer.previous={p,ride:v.ride,type:v.t};
  let travel=prev&&prev.ride===v.ride&&prev.type===v.t?sub(p,prev.p):zero;
  if(Math.hypot(...travel)>(v.t==='car'?25:90))travel=zero;
  const vel=now-peer.last<300?peer.velocity||zero:zero;
  return {ws,peer,p,v,boxes,travel,vel,mass:hull.mass,ground:v.t==='car'||v.t==='tank'};
}

export function collisions(entries,now=Date.now()){
  const cars=[];
  for(const [ws,peer] of entries){
    if(peer.current?.v&&!peer.current.passenger&&!peer.current.dd&&ws.readyState===1)cars.push(sample(ws,peer,now));
    else peer.previous=null;
  }
  for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){
    const a=cars[i],b=cars[j];
    if(a.peer.crashUntil>now||b.peer.crashUntil>now)continue;
    const range=a.ground&&b.ground?10:18;
    if(a.p.some((x,k)=>Math.abs(x-b.p[k])>range+Math.abs(a.travel[k]-b.travel[k])))continue;
    const travel=sub(b.travel,a.travel);
    let hit;
    for(const x of a.boxes)for(const y of b.boxes){
      const h=contact(x,y,travel,a.ground&&b.ground);
      if(h&&(!hit||h.time<hit.time||h.time===hit.time&&h.depth>hit.depth))hit=h;
    }
    if(!hit)continue;
    const n=hit.normal,closing=dot(sub(a.vel,b.vel),n);
    if(closing<0||closing<.2&&hit.depth<.03)continue;
    // Výbuch vyžaduje aj skutočný pohyb k sebe, nestačí nahlásená rýchlosť.
    const blast=closing>=32 && -dot(travel,n)>.5;
    for(const [self,other,sign] of [[a,b,-1],[b,a,1]]){
      const share=other.mass/(a.mass+b.mass);
      self.peer.crashBlast=blast;
      self.peer.crashUntil=now+(blast?1500:150);
      send(self.ws,{impact:{ride:self.v.ride,blast,n:mul(n,sign),
        speed:sign*dot(self.vel,n)+1.08*closing*share,
        shift:Math.min(3,(hit.depth+.04)*share)}});
    }
    if(blast)for(const [ws,p] of entries){
      if(ws!==a.ws&&ws!==b.ws&&p.current&&!p.current.passenger&&Math.hypot(...sub(p.current.p,a.p))<500)
        send(ws,{blast:[a.p,b.p]});
    }
  }
}

const weapons=new Map([['rifle',[28,75,400]],['pistol',[34,125,400]],['knife',[34,450,2.6]],['fist',[14,330,2.6]]]);
// Hlásenie neobsahuje poškodenie. Server overí cieľ, dosah a kadenciu.
// Geometria mesta a animované modely sú dostupné iba na klientovi.
export function combat(ws,peer,data,entries,now=Date.now()){
  if(data?.ord){ordnance(ws,peer,data.ord,entries,now);return true;}
  if(!data?.strike&&!data?.shot)return false;
  const shooter=peer.current;
  if(!shooter||shooter.dd||shooter.v)return true;
  if(data.shot){
    const shot=data.shot, weapon=weapons.get(shot.w);
    if(!weapon||shot.w!==shooter.w||weapon[2]<3||now<peer.nextShot)return true;
    if(!Number.isSafeInteger(shot.id)||!valid(shot.origin)||!valid(shot.dir))return true;
    if(Math.hypot(...sub(shot.origin,shooter.p))>3||Math.abs(dot(shot.dir,shot.dir)-1)>.001)return true;
    peer.nextShot=now+weapon[1];
    peer.rounds=(peer.rounds||[]).filter(r=>r.until>now).slice(-9);
    const round={from:peer.id,id:shot.id,w:shot.w,origin:shot.origin,dir:shot.dir};
    peer.rounds.push({...round,until:now+850});
    for(const [other,p] of entries){
      if(other!==ws&&p.current&&Math.hypot(...sub(p.current.p,shooter.p))<400)send(other,{gunfire:round});
    }
    return true;
  }
  const h=data.strike;
  if(!valid(h.at)||typeof h.to!=='string')return true;
  const weapon=weapons.get(h.w);
  if(!weapon)return true;
  const [damage,cooldown,range]=weapon;
  if(range>3){
    const index=peer.rounds?.findIndex(r=>r.id===h.id && r.w===h.w && r.until>=now)??-1;
    if(index<0)return true;
    const [round]=peer.rounds.splice(index,1);
    const travel=sub(h.at,round.origin), distance=dot(travel,round.dir);
    // Odchýlka zvislo zahŕňa pokles strely vplyvom gravitácie.
    if(distance<0||distance>range||Math.hypot(...sub(travel,mul(round.dir,distance)))>.5)return true;
    for(const [observer,p] of entries){
      if(observer!==ws&&p.current&&Math.hypot(...sub(p.current.p,h.at))<500)
        send(observer,{ord:{op:'end',kind:'bullet',at:h.at,from:peer.id,id:h.id}});
    }
    if(!h.to){markImpact(peer,h.at,now,5);return true;}
  }else{
    if(shooter.w!==h.w||now<peer.nextHit||Math.hypot(...sub(h.at,shooter.p))>range)return true;
    peer.nextHit=now+cooldown;
  }
  for(const [target,other] of entries){
    if(other.id!==h.to||target===ws)continue;
    const victim=other.current;
    if(!victim||victim.passenger||victim.dd||!!victim.v!==!!h.veh||victim.v&&victim.v.ride!==h.ride)return true;
    const offset=sub(h.at,victim.p);
    const margin=Math.min(victim.v?12:2,victim.s*.24);
    const size=!victim.v?1.15:victim.v.t==='car'?3:victim.v.t==='heli'?14.5:10;
    if(Math.hypot(...offset)>size+margin)return true;
    const head=!victim.v&&offset[1]>.55&&offset[1]<1.1&&range>3;
    other.attacker={id:peer.id,until:now+2000};
    send(target,{wound:{from:peer.id,damage:Math.round(damage*(head?2.5:1)),ride:victim.v?.ride,veh:!!victim.v}});
    send(ws,{confirmed:true,head});
    return true;
  }
  return true;
}
