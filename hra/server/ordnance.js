// Mestská geometria je na klientovi strelca. Server prijme len jeden dopad
// na overený výstrel. Typ zbrane, dosah a škody určuje miestnosť.
const air=['jet','heli','attack'];
const guns={jet:[18,1050,40],tank:[24,820,90],car:[30,820,75],heli:[30,900,80],attack:[30,900,80]};
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const vector=a=>Array.isArray(a)&&a.length===3&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<100000);
const length=a=>Math.hypot(...a);
function spec(type,kind){
  if(kind==='bullet'&&Object.hasOwn(guns,type)){
    const [damage,speed,delay]=guns[type];
    return {damage,speed,delay,life:2.5,g:type==='jet'?1.964:2.946};
  }
  if(kind==='shell'&&type==='tank')return {damage:420,speed:185,delay:3000,radius:8,life:14,g:9.82};
  if(!air.includes(type))return;
  if(kind==='rocket')return {damage:200,speed:520,delay:2000,radius:7,life:7,g:0};
  if(kind==='missile')return {damage:420,delay:2000,radius:12,life:14};
  if(kind==='flare')return {delay:110};
}

function send(ws,msg){
  try{if(ws.readyState===1)ws.send(JSON.stringify(msg));}catch{}
}
function relay(entries,peer,event){
  const payload=JSON.stringify({ord:event});
  for(const [ws,other] of entries){
    if(event.op==='wreck'&&other.current?.passenger===peer.id)continue;
    if(peer===other||!other.current||ws.readyState!==1||distance(other.current.p,event.at)>5500)continue;
    try{ws.send(payload);}catch{}
  }
}
// Sekundárne explózie sudov a neobsadených vozidiel povoľ iba pri
// nedávnom dopade. Nepreberaj od klienta polomer ani silu výbuchu.
export function markImpact(peer,at,now,reach){
  peer.impacts=(peer.impacts||[]).filter(p=>p.until>now).slice(-15);
  peer.impacts.push({at,reach,until:now+8500,remaining:reach>8?4:1});
}
function damage(entries,ws,peer,r,h,now){
  let confirmed=false;
  for(const [socket,other] of entries){
    const s=other.current;
    if(other===peer||!s||s.dd||s.passenger)continue;
    const size=s.v?({car:3,tank:4.5,heli:14.5,attack:9,jet:10}[s.v.t]||3):1.2;
    const d=distance(s.p,h.at);
    const margin=Math.min(s.v?30:2,(s.s||0)*.24);
    const direct=other.id===h.to&&s.v?.ride===h.ride&&d<=size+margin+(r.kind==='missile'?9:0);
    const gap=Math.max(0,d-(s.v?Math.min(4,size*.5):0));
    const amount=direct?r.damage:r.radius&&gap<r.radius?Math.round(r.damage*(s.v ? .75 : .9)*(1-gap/r.radius)):0;
    if(!amount)continue;
    const from=r.from||peer.id;
    send(socket,{wound:{from,damage:amount,veh:!!s.v,ride:s.v?.ride}});
    other.attacker={id:from,until:now+8000};
    confirmed=true;
  }
  if(confirmed&&r.kind!=='wreck')send(ws,{confirmed:true});
}

function validFlight(r,h,now){
  const t=h.age;
  if(!Number.isFinite(t)||t<r.age||t>r.life+.15||t*1000>now-r.start+500)return false;
  if(r.kind==='missile'){
    // Navádzaná strela posiela krátke úseky letu aj po vypustení rušičiek.
    const dt=t-r.age;
    if(dt>.35)return false;
    const expected=r.at.map((x,i)=>x+r.vel[i]*dt);
    return distance(h.at,r.at)<=820*dt+2&&distance(h.at,expected)<=3+320*dt*dt;
  }
  const time=r.kind==='rocket'?(1-Math.exp(-.02*t))/.02:t;
  const expected=r.at.map((x,i)=>x+r.vel[i]*time);
  expected[1]-=.5*r.g*t*t;
  // Posledný úsek môže končiť tesne pred koncom simulačného kroku.
  const delta=h.at.map((x,i)=>x-expected[i]);
  const v=r.vel.slice();v[1]-=r.g*t;
  const back=Math.max(0,Math.min(.11,-delta.reduce((a,x,i)=>a+x*v[i],0)/(length(v)**2||1)));
  return length(delta.map((x,i)=>x+back*v[i]))<2+.45*t;
}

export function ordnance(ws,peer,h,entries,now){
  const s=peer.current;
  if(!s||!vector(h.at))return;
  if(h.op==='secondary'){
    const source=peer.impacts?.find(p=>p.remaining&&p.until>now&&distance(p.at,h.at)<p.reach);
    if(!source||peer.lastSecondary>now-40)return;
    source.remaining--;peer.lastSecondary=now;
    const barrel=h.barrel===true;
    relay(entries,peer,{op:'secondary',from:peer.id,at:h.at,barrel});
    damage(entries,ws,peer,{kind:'secondary',damage:barrel?160:90,radius:7},{at:h.at},now);
    return;
  }
  if(h.op==='wreck'){
    if(!s.v||s.passenger||s.v.ride!==h.ride||peer.wreckRide===h.ride||
        distance(s.p,h.at)>10+Math.min(40,(s.s||0)*.25))return;
    peer.wreckRide=h.ride;
    if(peer.crashUntil>now&&peer.crashBlast)return;
    const car=s.v.t==='car';
    relay(entries,peer,{op:'wreck',at:h.at,from:peer.id,ride:h.ride,car});
    damage(entries,ws,peer,{kind:'wreck',damage:car?90:120,radius:car?7:11,
      from:peer.attacker?.until>now?peer.attacker.id:peer.id},{at:h.at},now);
    return;
  }
  if(!Number.isSafeInteger(h.id)||h.id<=0)return;
  if(h.op==='fire'){
    if(!s.v||s.passenger||s.dd||peer.cycle!=null||s.v.ride!==h.ride||peer.wreckRide===h.ride||
       h.id<=(peer.lastFireId||0)||!vector(h.vel))return;
    const {kind,at,vel,id}=h,rule=spec(s.v.t,kind);
    if(!rule||distance(s.p,at)>12+Math.min(36,(s.s||0)*.25))return;
    const crew=s.v.t==='jet'&&peer.crew;
    const gunner=crew?.members?.[1];
    if(gunner&&kind!=='flare'&&(!(crew.fireUntil>=now)||
       (crew.weapon===0)!==(kind==='bullet')||(kind==='missile'&&crew.weapon!==1)))return;
    const key=kind==='missile'?'rocket':kind;
    peer.cooldowns??={};
    const due=peer.cooldowns[key]||0;
    if(now<due-Math.min(60,rule.delay*.5))return;
    if(rule.speed){
      const inherited=kind==='bullet'&&s.v.t!=='tank'?peer.velocity:null;
      if(Math.abs(distance(vel,inherited||[0,0,0])-rule.speed)>(inherited?65:2))return;
    }else if(length(vel)>300)return;
    peer.cooldowns[key]=Math.max(now,due)+rule.delay;
    peer.lastFireId=id;
    const event={op:'fire',id,kind,at,vel,from:peer.id,g:rule.g};
    if(kind==='bullet')event.sound=s.v.t==='jet'?'rifle':air.includes(s.v.t)?'heavy':'mg';
    if(kind==='missile'&&h.to!=null){
      const target=Array.from(entries).find(([,p])=>p.id===h.to)?.[1]?.current;
      if(!target?.v||target.dd||target.passenger||target.v.ride!==h.targetRide||h.to===peer.id||
         distance(target.p,at)>4600)return;
      event.to=h.to;event.targetRide=h.targetRide;
    }
    if(kind!=='flare'){
      peer.ord??=new Map();
      for(const [k,r] of peer.ord)if(r.until<now)peer.ord.delete(k);
      if(peer.ord.size>=100)return;
      peer.ord.set(id,{...rule,...event,from:gunner?.peer.id??peer.id,start:now,until:now+rule.life*1000+1800,age:0});
    }
    relay(entries,peer,event);
    return;
  }
  const r=peer.ord?.get(h.id);
  if(!r||r.until<now||!validFlight(r,h,now))return;
  if(h.op==='guide'){
    if(r.kind!=='missile'||h.age-r.age<.07||!vector(h.vel)||length(h.vel)>821||
       distance(r.vel,h.vel)>500*(h.age-r.age)+2)return;
    r.at=h.at;r.vel=h.vel;r.age=h.age;
    if(!h.tracking)r.to=null;
    relay(entries,peer,{op:'guide',from:peer.id,id:r.id,at:r.at,vel:r.vel,to:r.to});
  }else if(h.op==='end'){
    peer.ord.delete(h.id);
    const expired=r.kind==='bullet'&&h.age>=r.life&&!h.to;
    relay(entries,peer,{op:'end',from:peer.id,id:r.id,kind:r.kind,at:h.at,expired});
    if(!expired){
      markImpact(peer,h.at,now,(r.radius||0)+5);
      damage(entries,ws,peer,r,h,now);
    }
  }
}
