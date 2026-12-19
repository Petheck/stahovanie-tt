// Jedna fronta na auto v miestnosti. Prvý člen je jediný zdroj fyziky auta.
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
      const pose=parse(req.pose);
      if(!pose||pose.v?.t!=='car'||distance(peer.current.p,pose.p)>5)return fail('unavailable');
      pose.v.key=key;
      pose.v.ride=req.pose.v.ride|0;
      car={key,pose,members:[]};
      this.cars.set(key,car);
    }
    if(car.members.length>=4)return fail('full');
    if(distance(peer.current.p,car.pose.p)>5)return fail('far');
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
    if(!state||car.members[0].peer!==peer||state.v?.t!=='car'||data.v.key!==car.key)return;
    const v=state.v;
    const motion={current:state};
    recordMotion(motion,data);
    v.key=car.key;
    v.health=Number.isFinite(data.v.health)?Math.max(0,Math.min(1000,data.v.health)):undefined;
    v.velocity=motion.velocity;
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
      if(other!==peer&&other.current&&distance(other.current.p,car.pose.p)<180)
        send(ws,{park:true,key:car.key,pose:car.pose});
    }
  }
}
