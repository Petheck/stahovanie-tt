// Jedna fronta na vozidlo v miestnosti. Prvý člen je jediný zdroj fyziky vozidla.
const send=(ws,seat)=>{
  try{if(ws.readyState===1)ws.send(JSON.stringify({seat}));}catch{}
};
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
function refresh(peer){
  peer.json=peer.current?JSON.stringify({peer:peer.id,kind:'viewer',presence:peer.current}):'';
}
function sync(car,notify=false){
  const driver=car.members[0].peer;
  const {p,v,s,y}=car.pose;
  for(const [index,{ws,peer}] of car.members.entries()){
    Object.assign(peer.current,{p,v,s,y,passenger:index?driver.id:null});
    refresh(peer);
    if(notify)send(ws,{key:car.key,index,count:car.members.length,driver:driver.id,pose:car.pose});
  }
}
export class Seats {
  cars=new Map();

  request(ws,peer,req,parse,entries){
    // Strelec posiela iba voľbu a stav spúšte. Pilot simuluje celý stroj.
    if(req.action==='gun'){
      const jet=peer.crew;
      if(jet?.pose.v.t!=='jet'||jet.members[1]?.peer!==peer||req.key!==jet.key||
         ![0,1,2].includes(req.weapon)||typeof req.fire!=='boolean')return;
      const now=Date.now();
      jet.weapon=req.weapon;
      if(req.fire)jet.fireUntil=now+450;
      else jet.fireUntil=Math.min(jet.fireUntil||0,now+120);
      send(jet.members[0].ws,{key:jet.key,gun:true,weapon:req.weapon,fire:req.fire});
      return;
    }
    if(req.action==='leave'){
      this.leave(peer,entries,req.destroyed===true);
      return;
    }
    const fail=reason=>send(ws,{reason});
    if(peer.crew||!peer.current||peer.current.dd||peer.current.v)return fail('unavailable');
    const key=req.key;
    if(typeof key!=='string'||! /^-?\d{1,7}:-?\d{1,7}$/.test(key))return fail('unavailable');
    let car=this.cars.get(key);
    if(!car){
      if(!req.pose)return fail('unavailable');
      const pose=parse(req.pose);
      if(!['car','jet'].includes(pose?.v?.t)||distance(peer.current.p,pose.p)>(pose.v.t==='jet'?8:5))return fail('unavailable');
      if(pose.v.t==='jet'&&req.pose.v.gear==null)pose.v.gear=1;
      pose.v.key=key;
      pose.v.ride=req.pose.v.ride|0;
      car={key,pose,members:[]};
      this.cars.set(key,car);
    }
    const jet=car.pose.v.t==='jet';
    if(car.members.length>=(jet?2:5))return fail('full');
    if(distance(peer.current.p,car.pose.p)>(jet?8:5))return fail('far');
    if(jet)car.fireUntil=0;
    car.members.push({ws,peer});
    peer.crew=car;
    peer.previous=null;
    sync(car,true);
  }

  update(peer,state,data,recordMotion){
    const car=peer.crew;
    if(!car){
      // Oneskorená snímka po výstupe nesmie znovu vytvoriť auto.
      if(data?.v?.key)return;
      peer.current=state;
      recordMotion(peer,data);
      refresh(peer);
      return;
    }
    if(!state||car.members[0].peer!==peer||state.v?.t!==car.pose.v.t||data.v.key!==car.key)return;
    const v=state.v;
    const motion={current:state};
    recordMotion(motion,data);
    v.key=car.key;
    v.health=Number.isFinite(data.v.health)?Math.max(0,Math.min(1000,data.v.health)):undefined;
    v.velocity=motion.velocity;
    if(v.t==='jet'){
      v.weapon=[0,1,2].includes(data.v.weapon)?data.v.weapon:0;
      v.reload=Number.isFinite(data.v.reload)?Math.max(0,Math.min(2,data.v.reload)):0;
      v.locked=data.v.locked===true;
      const spin=data.v.spin;
      if(Array.isArray(spin)&&spin.length===3&&spin.every(n=>Number.isFinite(n)&&Math.abs(n)<30))v.spin=spin;
      if(Number.isFinite(data.v.flaps))v.flaps=Math.max(0,Math.min(1,data.v.flaps));
      if(Number.isInteger(data.v.flares))v.flares=Math.max(0,Math.min(40,data.v.flares));
    }
    peer.velocity=v.velocity;
    peer.current=state;
    car.pose=state;
    sync(car);
  }

  leave(peer,entries,destroyed=false){
    const car=peer.crew;
    if(!car)return;
    const driver=car.members[0].peer===peer;
    const wreck=driver&&destroyed;
    const clear=p=>{
      p.crew=null;p.previous=null;p.velocity=null;
      p.current={...p.current,passenger:null,v:null,s:0};
      refresh(p);
    };
    clear(peer);
    car.fireUntil=0;
    car.members=car.members.filter(m=>m.peer!==peer);
    if(wreck){
      for(const m of car.members){clear(m.peer);send(m.ws,{key:car.key,wreck:true});}
    }else if(car.members.length){
      if(driver){
        const next=car.members[0].peer;
        next.velocity=car.pose.v.velocity||[0,0,0];
        next.previous=null;
      }
      sync(car,true);
      return;
    }
    this.cars.delete(car.key);
    if(!wreck)for(const [ws,other] of entries){
      if(other!==peer&&other.current&&(car.pose.v.t==='jet'||distance(other.current.p,car.pose.p)<180))
        send(ws,{park:true,key:car.key,pose:car.pose});
    }
  }
}
