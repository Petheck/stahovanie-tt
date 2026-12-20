// Jediný model na stojane aj počas jazdy. Miestny predok je -Z, pivot je zadná os.
const cycleModels=new Map(), cycleMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.65});
function cycleModel(color,basket){
  const key=color*2+basket;
  if(cycleModels.has(key))return cycleModels.get(key).clone();
  const root=new THREE.Group(),V=THREE.Vector3,parts=[];
  const add=(geo,col)=>{
    const a=new Float32Array(geo.attributes.position.count*3),c=new THREE.Color(col);
    for(let i=0;i<a.length;i+=3)c.toArray(a,i);
    geo.setAttribute('color',new THREE.BufferAttribute(a,3));parts.push(geo);
  };
  function tube(a,b,r,c){
    const v=new V(...b).sub(new V(...a)),mid=new V(...a).addScaledVector(v,.5);
    add(new THREE.CylinderGeometry(r,r,v.length(),7).applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new V(0,1,0),v.normalize())).translate(mid.x,mid.y,mid.z),c);
  }
  const mesh=()=>new THREE.Mesh(mergeGeometries(parts.splice(0)),cycleMaterial);
  const dark=0x17181a,steel=0xa7aeb6;
  add(new THREE.TorusGeometry(.34,.022,6,32).rotateY(Math.PI/2),dark);
  add(new THREE.TorusGeometry(.313,.008,4,32).rotateY(Math.PI/2),steel);
  for(let i=0;i<8;i++)tube([0,0,0],[0,.31*Math.cos(i*.7854),.31*Math.sin(i*.7854)],.0025,steel);
  tube([-.055,0,0],[.055,0,0],.021,steel);
  const rear=mesh(),front=rear.clone();front.position.z=-1.06;
  const seat=[0,.47,-.4],head=[0,.5,-.94],crank=[0,-.045,-.5],bar=[0,.68,-.91];
  for(const [a,b] of [[seat,head],[head,crank],[crank,seat],[head,bar]])tube(a,b,.023,color);
  for(const side of [-.04,.04]){
    for(const a of [seat,crank])tube([side,0,0],a,.014,color);
    tube(head,[side,0,-1.06],.018,color);
  }
  tube([-.28,.68,-.91],[.28,.68,-.91],.017,steel);
  for(const s of [-1,1])tube([s*.18,.68,-.91],[s*.29,.68,-.91],.023,dark);
  tube(seat,[0,.56,-.4],.017,steel);
  add(new THREE.BoxGeometry(.145,.055,.245).translate(0,.56,-.4),dark);
  add(new THREE.BoxGeometry(.075,.035,.02).translate(0,.52,-.27),0xcd3224);
  if(basket){
    add(new THREE.BoxGeometry(.33,.018,.24).translate(0,.42,-1.12),dark);
    for(let i=0;i<5;i++){
      const y=.43+.045*i;
      for(const s of [-1,1]){
        tube([s*.16,y,-1],[s*.16,y,-1.24],.009,dark);
        tube([-.16,y,-1.12+s*.12],[.16,y,-1.12+s*.12],.009,dark);
      }
    }
    for(const x of [-.16,.16])for(const z of [-1,-1.24])tube([x,.42,z],[x,.62,z],.009,dark);
  }
  const frame=mesh();
  for(const s of [-1,1]){
    tube([0,0,0],[s*.08,s*.16,0],.014,steel);
    add(new THREE.BoxGeometry(.12,.025,.06).translate(s*.12,s*.16,0),dark);
  }
  const pedals=mesh();pedals.position.fromArray(crank);
  root.add(frame,rear,front,pedals);cycleModels.set(key,root);return root.clone();
}
function gRideActive(g){return g.rides?.id!=null;}
function driftLabel(points,kills){return points?points+' drift':(kills||0)+'☠';}
function cyclePose(skin,phase){
  const b=skin.skeleton.bones;

  b[10].rotation.x=-.44;b[9].rotation.x=.34;
  for(const i of [1,5]){
    const s=i===1?-1:1;
    // Inverzná kinematika nôh k otáčajúcim sa pedálom.
    const y=.946+.02-.317-.09-s*.16*Math.cos(phase),z=.10-s*.16*Math.sin(phase);
    const bend=Math.acos(clamp((y*y+z*z-.445**2-.43**2)/(2*.445*.43),-1,1));
    b[i].rotation.x=Math.atan2(z,y)+bend*.49;b[i+1].rotation.x=-bend;
    b[i+2].rotation.set(.6,0,-s*.55);b[i+3].rotation.set(.9,0,0);
  }
}
class CityRides {
  constructor(g){
    this.g=g;this.id=null;this.points=0;this.chain=0;this.best=0;this.grace=0;
    this.dir=new THREE.Vector3();this.phase=0;this.angle=0;this.speed=0;
    this.bikes=CYCLE_BAYS.map(([x,y,z,yaw,col,basket])=>{
      const root=cycleModel(col,basket);g.scene.add(root);
      return {x,y,z,yaw,root};
    });
    this.status=document.createElement('div');this.status.id='rideInfo';
    document.getElementById('hud').append(this.status);
    this.local=new StreetRoom();
    this.peer={id:'local'};this.socket={readyState:1,send:s=>this.receive(JSON.parse(s).sport)};
    this.entries=[[this.socket,this.peer]];
  }
  localState(){
    const g=this.g,p=g.player,v=p.inVehicle,t=(v||p).body.position;
    return {p:[g.world.absX(t.x),t.y,g.world.absZ(t.z)],y:this.yaw,s:v?.speed||0,v:v&&{t:v.type},dd:p.dead,n:MP.nick};
  }
  request(action,id,fall=false){
    if(MP.room?.sport){this.g.mpSend(1);MP.room.sport({action,id,fall});}
    else if(!CITY_HOST){
      this.peer.current=this.localState();
      this.local.request(this.socket,this.peer,{action,id,fall},this.entries);
    }else{this.pending=null;this.g.hud.message('Čakám na spojenie',2);}
  }
  reset(){
    this.id=this.pending=null;this.finish();
    for(const [i,b] of this.bikes.entries()){
      [b.x,b.y,b.z,b.yaw]=CYCLE_BAYS[i];b.owner=null;b.fall=false;
    }
  }
  receive(m){
    const g=this.g;
    if(m.error){this.pending=null;g.hud.message(m.error,2);}
    if(m.bikes)m.bikes.forEach((b,i)=>Object.assign(this.bikes[i],b));
    if(m.bike){
      const previous=this.bikes[m.id].owner;
      const b=Object.assign(this.bikes[m.id],m.bike);
      if(b.fall&&previous&&MP.peers.has(previous))MP.peers.get(previous).fallen=g.time+1.35;
      if(b.owner===(MP.me||'local')){
        this.pending=null;
        if(g.player.dead||g.player.inVehicle){this.request('drop');return;}
        this.id=m.id;this.speed=this.angle=this.spin=0;
        this.yaw=g.cameraRig.yaw;g.cameraRig.pitch=-.22;
        g.player.aiming=false;g.vm2.swing=0;g.itemAnim=null;
      }else if(this.id===m.id)this.id=null;
    }
    if(m.invite)g.hud.message('Šprint od stanice · J v aute pri štarte',3);
    if(m.next){
      if(!this.race)this.saved=g.waypoint;
      this.race={next:m.next,start:performance.now()+(m.wait??-m.elapsed),count:m.count||this.race?.count||1};
      g.setWaypoint(...SPRINT[m.next],m.next===SPRINT.length-1?'Cieľ · základňa':'Brána '+m.next);
    }
    if(m.end){this.finish();g.hud.message(m.end,4);}
    if(m.finish)chatAdd(null,(m.name||'Hráč')+' · '+m.finish);
  }
  finish(){
    if(!this.race)return;
    const w=this.saved;this.race=null;
    if(w)this.g.setWaypoint(w.x,w.z,w.label);else this.g.clearWaypoint();
  }
  drop(fall=false){
    if(this.id==null)return;
    const g=this.g;
    const id=this.id;
    this.id=null;this.request('drop',id,fall);
    if(fall){
      this.fallen=g.time+1.35;
      g.player.body.velocity.scale(.25,g.player.body.velocity);
      g.player.damage(8,null,null,true);
      g.hud.message('Pád z bicykla · povoľ náklon skôr',2);
    }
  }
  interact(){
    const g=this.g,p=g.player,t=p.body.position,W=g.world;
    if(this.id!=null){
      if(g.input.hit('KeyF')&&!g.overlay)this.drop();
      return true;
    }
    if(this.pending!=null||this.fallen>g.time)return true;
    if(!p.grounded||g.wheel?.open)return false;
    let best=2.25,id=-1;
    const x=W.absX(t.x),z=W.absZ(t.z);
    for(let i=0;i<this.bikes.length;i++){
      const b=this.bikes[i];
      if(b.owner||Math.abs(x-b.x)>best)continue;
      const d=Math.hypot(x-b.x,t.y-.9-b.y,z-b.z);
      if(d<best){best=d;id=i;}
    }
    if(id<0||g.boarding)return false;
    g.hud.prompt('<b>[F]</b> Nasadnúť na bicykel');
    if(!g.overlay&&g.input.hit('KeyF')){this.pending=id;this.request('take',id);}
    return true;
  }
  fixed(dt){
    const g=this.g,p=g.player,k=g.input,v=p.body.velocity;
    const power=k.down('KeyW'),brake=k.down('KeyS')||k.down('Space');
    const steer=k.axis('KeyD','KeyA');
    if(p.grounded){
      const forward=-v.x*Math.sin(this.yaw)-v.z*Math.cos(this.yaw);
      this.speed=Math.min(this.speed,Math.max(0,forward)+.25);
      this.speed=approach(this.speed,power&&!brake?12:0,dt*(brake?10:power?4:1.55));
      this.yaw+=steer*dt*(2.35-.09*this.speed)*(1-.55*this.angle);
    }
    // Nestabilný rovnovážny bod. Krátke impulzy vyvažujú gravitáciu, brzda sklopí predok.
    const pull=power&&(k.ctrl||k.shift)&&!brake&&this.speed>2;
    this.spin+=dt*((pull?4.7:0)-3.4+3.9*this.angle-2.25*this.spin-(brake?6:0));
    this.angle+=this.spin*dt;
    if(this.angle<=0){this.angle=this.spin=0;}
    if(this.angle>1.32){this.drop(true);return;}
    this.dir.set(-Math.sin(this.yaw)*this.speed,0,-Math.cos(this.yaw)*this.speed);
    p.move(dt,this.dir,false);
  }
  draw(dt){
    const g=this.g,W=g.world,p=g.player;
    if(this.rider){
      this.rider.visible=false;
      if(this.fallen>g.time&&!p.dead){
        const t=(this.fallen-g.time)/1.35;
        this.rider.visible=true;
        this.rider.position.copy(p.renderPos);this.rider.position.y-=.72;
        this.rider.rotation.set(1.48*Math.min(1,t*3),this.yaw,0,'YXZ');
        stridePose(this.rider,0,0);
      }
    }
    for(let i=0;i<this.bikes.length;i++){
      const b=this.bikes[i],o=b.root;
      let {x,y,z,yaw}=b,tilt=0,skin=null;
      if(i===this.id){
        x=W.absX(p.renderPos.x);y=p.renderPos.y-.9;z=W.absZ(p.renderPos.z);
        yaw=this.yaw;tilt=this.angle;
        if(Math.hypot(x-b.x,z-b.z)<1.1)y=Math.max(y,b.y);
        if(!this.rider){this.rider=humanMesh(selectedLook);g.scene.add(this.rider);}
        skin=this.rider;skin.visible=true;
        b.phase=(b.phase||0)+dt*this.speed/.362;
      }else if(b.owner){
        const r=MP.peers.get(b.owner);
        if(!r||r.dead||r.veh||r.cycle!==i){o.visible=false;continue;}
        x=r.pos.x;y=r.pos.y-.9;z=r.pos.z;yaw=r.yaw;
        tilt=b.tilt=smooth(b.tilt||0,r.tilt,16,dt);
        if(Math.hypot(x-b.x,z-b.z)<1.1)y=Math.max(y,b.y);
        b.phase=(b.phase||0)+dt*r.speed/.362;
        skin=r.model.skin;
      }
      o.visible=Math.hypot(W.localX(x)-g.focusPos.x,W.localZ(z)-g.focusPos.z)<140;

      o.position.set(W.localX(x)+.53*Math.sin(yaw),y+.362,W.localZ(z)+.53*Math.cos(yaw));
      if(b.fall&&!skin){
        o.position.y=y+.29;
        o.rotation.set(0,yaw,1.48,'YXZ');
      }else o.rotation.set(tilt,yaw,0,'YXZ');
      if(!skin)continue;
      const phase=b.phase;
      o.children[1].rotation.x=o.children[2].rotation.x=-phase;
      o.children[3].rotation.x=-phase*.38;
      cyclePose(skin,-phase*.38);
      const root=skin===this.rider?skin:skin.parent;
      if(root!==skin)skin.position.set(0,0,0);
      root.quaternion.copy(o.quaternion);
      root.position.set(0,-.342,-.4).applyQuaternion(o.quaternion).add(o.position);
    }
  }
  score(v,dt){
    const slip=Math.abs(v.driftSlip||0);
    if(v.drifting&&slip>.14&&slip<1.25&&v.speed>6&&v.vehicle.numWheelsOnGround>=2){
      this.chain+=Math.min(.1,dt)*v.speed*slip*12;
      this.grace=1.1;
    }else if((this.grace-=dt)<=0)this.chain=0;
    this.points=Math.floor(this.chain);
    if(this.points>this.best)this.best=this.points;
  }
  tick(dt){
    const g=this.g,p=g.player,v=p.inVehicle;
    if(p.dead||v)this.drop();

    if(!CITY_HOST&&this.race){
      const s=this.peer.current=this.localState();
      this.local.update(this.socket,this.peer,s,{},this.entries);
    }
    let text='';
    if(this.id!=null){
      text=Math.round(this.speed*3.6)+' km/h · '+(this.angle>.05?'Náklon '+Math.round(this.angle*57.296)+'° · S sklopiť':'W + Ctrl / Shift · zadné koleso')+' · F zosadnúť';
      if(this.angle>1)text='Pozor na pád · S sklopiť';
    }
    if(v?.type==='car'&&!v.passenger&&!v.isBus&&!v.destroyed){
      this.score(v,dt);
      const pos=[g.world.absX(v.renderPos.x),0,g.world.absZ(v.renderPos.z)];
      const near=sportDistance(pos,SPRINT[0])<29;
      if(g.input.hit('KeyJ')&&!g.overlay){
        if(this.race)this.request('cancel');
        else if(near)this.request('race');
        else g.setWaypoint(...SPRINT[0],'Štart šprintu · J');
      }
      text=near?'J · pridať sa do šprintu v stoji':'J · ukázať štart šprintu';
      if(this.race){
        const t=(performance.now()-this.race.start)/1000;
        text=(t<0?'Stoj · štart o '+Math.ceil(-t)+' s · jazdci '+this.race.count:
          'Šprint · '+this.race.next+'/'+(SPRINT.length-1)+' · '+t.toFixed(1)+' s')+' · J zrušiť';
      }
      if(this.points)text+='  /  Drift '+this.points;
      else if(this.best&&!this.race)text+='  /  Rekord '+this.best;
    }else this.points=this.chain=0;
    if(this.status.textContent!==text)this.status.textContent=text;
  }
}
