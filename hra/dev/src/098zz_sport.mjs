// Stabilné ID podľa pôvodného poradia stojanov ŽST, AS a Prior. X, výška dlažby, Z, smer, lak, košík.
export const CYCLE_BAYS = [
  [-3433.2988,0.037,-236.5231,-0.26598,0xa11d1d,1],
  [-3431.6970,0.037,-236.1716,-0.26598,0x222222,0],
  [-3430.8960,0.037,-235.9959,-0.16598,0xd8d8d8,1],
  [-3429.2941,0.037,-235.6445,-0.16598,0x6a2a6e,0],
  [-3428.4932,0.037,-235.4687,-0.26598,0xa11d1d,1],
  [-3426.8913,0.037,-235.1173,-0.26598,0x222222,0],
  [-3447.0024,0.037,-242.1914,-0.16598,0xd8d8d8,1],
  [-3446.2014,0.037,-242.0157,-0.26598,0x2f6e3c,0],
  [-3490.6087,0.037,-251.5539,-0.16598,0x1d3f8a,0],
  [-3488.9482,0.037,-251.1896,-0.16598,0xd8d8d8,1],
  [-3487.2877,0.037,-250.8253,-0.16598,0x6a2a6e,0],
  [-3485.6272,0.037,-250.4609,-0.16598,0x1d3f8a,0],
  [-3391.8599,0.108,-161.4545,-0.11480,0x1d3f8a,0],
  [-3390.7748,0.108,-161.2741,-0.21480,0x222222,0],
  [-3389.6897,0.108,-161.0936,-0.11480,0xd8d8d8,1],
  [-3387.5195,0.108,-160.7327,-0.11480,0x6a2a6e,0],
  [-3386.4344,0.108,-160.5522,-0.21480,0xa11d1d,1],
  [-3433.9547,0.108,-172.1551,-0.21480,0x222222,0],
  [-3432.6723,0.108,-171.9419,-0.11480,0xd8d8d8,1],
  [-3430.1075,0.108,-171.5153,-0.11480,0x6a2a6e,0],
  [-3428.8251,0.108,-171.3021,-0.21480,0xa11d1d,1],
  [-3427.5427,0.108,-171.0888,-0.11480,0x1d3f8a,0],
  [-3424.9780,0.108,-170.6623,-0.11480,0xd8d8d8,1],
  [-3423.6956,0.108,-170.4490,-0.21480,0x2f6e3c,0],
  [-3422.4132,0.108,-170.2357,-0.11480,0x6a2a6e,0],
  [-3438.8716,0.11,532.3590,3.13649,0x2c2d33,0],
  [-3401.4171,0.062,550.4631,-0.04510,0x1c1c1e,0],
  [-3427.6129,0.11,528.1136,1.60570,0x8a1f1f,0],
];
// Body na existujúcej GPS trase od stanice po bránu základne.
export const SPRINT = [[-3394,-116],[-3383,152],[-3352,433],[-2906,480],[-2492,590],[-2032,728],[-1517,697],[-1520,449],[-1497,208],[-1450,180]];
function sportSend(ws,sport){
  try{if(ws.readyState===1)ws.send(JSON.stringify({sport}));}catch{}
}
const sportDistance=(p,[x,z])=>Math.hypot(p[0]-x,p[2]-z);
export class StreetRoom {
  bikes=CYCLE_BAYS.map(([x,y,z,yaw])=>({x,y,z,yaw,owner:null}));
  racers=new Map();
  start=0;
  place=0;
  broadcast(entries,msg){
    for(const [ws] of typeof entries==='function'?entries():entries)sportSend(ws,msg);
  }
  release(peer,entries,fall=false){
    const id=peer.cycle,b=this.bikes[id];
    if(!b||b.owner!==peer.id)return;
    const s=peer.current;
    if(s&&!s.v && !s.dd && s.p[1]<4){
      b.x=s.p[0];b.y=Math.hypot(s.p[0]-CYCLE_BAYS[id][0],s.p[2]-CYCLE_BAYS[id][2])<1.1?CYCLE_BAYS[id][1]:Math.max(0,s.p[1]-.9);b.z=s.p[2];b.yaw=s.y;
    }
    peer.cycle=null;b.owner=null;b.fall=fall;
    if(s){
      delete s.cycle;delete s.tilt;
      peer.json=JSON.stringify({peer:peer.id,kind:'viewer',presence:s});
    }
    this.broadcast(entries,{id,bike:b});
  }
  leave(peer,entries){
    this.release(peer,entries);
    this.racers.delete(peer.id);
  }
  request(ws,peer,q,entries,now=Date.now()){
    const s=peer.current;
    if(q.action==='drop')return this.release(peer,entries,q.fall===true);
    if(q.action==='cancel'){this.racers.delete(peer.id);return sportSend(ws,{end:'Preteky zrušené'});}
    if(!s||s.dd)return sportSend(ws,{error:'Počkaj na pripojenie'});
    if(q.action==='take'){
      const id=q.id,b=Number.isInteger(id)&&this.bikes[id];
      if(!b||b.owner||s.v||peer.cycle!=null||Math.hypot(s.p[0]-b.x,s.p[1]-b.y-.9,s.p[2]-b.z)>3)
        return sportSend(ws,{error:'Bicykel nie je dostupný'});
      this.changed=true;peer.cycle=id;b.owner=peer.id;b.fall=false;
      return this.broadcast(entries,{id,bike:b});
    }
    if(q.action!=='race'||s.v?.t!=='car'||s.passenger||sportDistance(s.p,SPRINT[0])>30||s.s>2)
      return sportSend(ws,{error:'Zastav pri štarte ako vodič auta'});
    if(this.start && now-this.start>360000)this.racers.clear();
    if(this.racers.has(peer.id))return;
    if(!this.racers.size){
      this.start=now+10000;this.place=0;
      this.broadcast(entries,{invite:true});
    }
    if(now>=this.start)return sportSend(ws,{error:'Preteky už prebiehajú'});
    this.racers.set(peer.id,{next:1,origin:s.p,last:this.start});
    for(const [client,p] of entries)if(this.racers.has(p.id))
      sportSend(client,{next:1,wait:this.start-now,count:this.racers.size});
  }
  update(ws,peer,s,data,entries,now=Date.now()){
    if(!s)return;
    if(!peer.sportReady){
      peer.sportReady=true;
      if(this.changed)sportSend(ws,{bikes:this.bikes});
    }
    if(s.v||s.dd)this.release(peer,entries);
    if(peer.cycle!=null){
      s.cycle=peer.cycle;s.w='fist';s.punch=0;
      s.tilt=Number.isFinite(data.tilt)?Math.max(0,Math.min(1.45,data.tilt)):0;
    }
    s.pi=Number.isFinite(data.pi)?Math.max(-1.4,Math.min(1.1,data.pi)):0;
    // Len pre vizuálnu pózu. O pohybe, zásahu ani sedadle tieto dáta nerozhodujú.
    const a=data.anim;
    if(!s.v && !s.dd && s.cycle==null && Array.isArray(a) && a.length===5 && a.every(Number.isFinite)){
      const limit=(v,n)=>Math.max(-n,Math.min(n,v));
      const flags=(a[3]|0)&7;
      s.anim=[limit(a[0],12),limit(a[1],12),limit(a[2],60),flags,
        ['rifle','pistol','vodka'].includes(s.w)?Math.max(0,Math.min(1000,a[4]|0)):0];
    }
    if(s.w==='torch')s.light=!!data.light;
    if(s.v?.t==='car'&&Number.isInteger(data.drift))s.drift=Math.min(999999,Math.max(0,data.drift));
    const r=this.racers.get(peer.id);
    if(!r)return;
    const elapsed=now-this.start;
    if(s.dd||peer.current?.passenger||s.v?.t!=='car'||s.passenger||elapsed>360000||
       (elapsed<0&&Math.hypot(s.p[0]-r.origin[0],s.p[2]-r.origin[2])>3)){
      this.racers.delete(peer.id);
      return sportSend(ws,{end:elapsed<0?'Predčasný štart':'Preteky ukončené'});
    }
    if(elapsed<0||sportDistance(s.p,SPRINT[r.next])>26)return;
    // Medzi kruhmi s polomerom 26 m nechaj rezervu pre latenciu a rýchle autá.
    const [x,z]=SPRINT[r.next-1], [tx,tz]=SPRINT[r.next];
    const shortest=Math.hypot(tx-x,tz-z)-56;
    if((now-r.last+250)*.115<shortest){
      this.racers.delete(peer.id);
      return sportSend(ws,{end:'Neplatný prejazd medzi bránami'});
    }
    r.last=now;
    if(++r.next<SPRINT.length)return sportSend(ws,{next:r.next,elapsed});
    this.racers.delete(peer.id);
    const result=++this.place+'. miesto · '+(elapsed/1000).toFixed(2)+' s';
    sportSend(ws,{end:result});
    this.broadcast(entries,{finish:result,name:s.n});
  }
}
