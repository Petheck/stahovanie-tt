// Jedna vzorka pohybu v existujúcej správe o hráčovi. Kostra je lokálna.
// Svetové vx, vz, vy, príznaky (let, mierenie, padák), fáza predmetu v promile.
function bodyPacket(p,item){
  const v=p.body.velocity,w=p.weapon, q=n=>Math.round(n*20)/20;
  const action=w.reloading>0 ? 1-w.reloading/w.reloadTime :
    w.key==='vodka'&&item?.kind==='vodka'?item.t/item.dur:0;
  return [q(v.x),q(v.z),p.grounded?0:q(v.y),(!p.grounded?1:0)|(p.aiming?2:0)|(p.chuteOpen?4:0),Math.round(1000*action)];
}
function newMotion(){
  return {phase:0,pace:0,forward:1,right:0,air:0,land:0,vy:0,wasAir:false,
    hurt:0,aim:0,action:0,stepTime:0,heights:[0,0],targets:[0,0],clock:0};
}
function receiveMotion(r,pr){
  const a=pr.anim;
  r.motionInput=Array.isArray(a)&&a.length===5&&a.every(Number.isFinite)?a:null;
  const seated=!!pr.v;
  if(r.first||!!pr.dd!==r.dead||pr.cycle!=r.cycle||seated!==!!r.veh||
      Math.hypot(pr.p[0]-r.target.x,pr.p[1]-r.target.y,pr.p[2]-r.target.z)>8){
    r.motion=null;r.transfer=null;
    // Nastupovanie je iba vizuálne, nesmie zdržať vodiča ani presúvať fyziku.
    if(!r.first&&!pr.dd&&!r.dead&&seated!==!!r.veh&&(pr.v||r.veh).t==='car'&&
        Math.hypot(pr.p[0]-r.target.x,pr.p[2]-r.target.z)<5){
      r.transfer={enter:seated,from:r.pos.clone(),yaw:r.yaw,t:0};
    }
  }
  if(pr.w!==r.weapon&&r.motion){r.motion.action=0;r.motion.draw=1;}
  if(r.motion&&pr.hp>0&&pr.hp<r.hp)r.motion.hurt=1;
  if(!pr.dd)r.collapse=null;
  r.motion??=newMotion();
}
const poseStep=THREE.MathUtils.smoothstep;
function movePose(m,dt,forward,right,vy,air){
  const speed=Math.min(8,Math.hypot(forward,right));
  if(speed>.12){
    const blend=m.pace<.1?1:1-Math.exp(-14*dt);
    const len=Math.hypot(forward,right);
    m.forward=lerp(m.forward,forward/len,blend);
    m.right=lerp(m.right,right/len,blend);
  }
  if(m.wasAir&&!air)m.land=clamp(-m.vy/6,.25,1);
  m.wasAir=air;
  m.air=smooth(m.air,air?1:0,air?19:25,dt);
  m.land=smooth(m.land,0,9,dt);
  m.vy=smooth(m.vy,vy,18,dt);
  m.pace=smooth(m.pace,speed,14,dt);
  m.clock+=dt;
  // Fázu vo vzduchu zastavíme. Pri dopade pokračuje rovnaká noha.
  if(!air)m.phase=(m.phase+dt*Math.min(15,3.8*m.pace**.72))%(2*Math.PI);
}
let footBudget=0;
const footTop=new THREE.Vector3(),footBottom=new THREE.Vector3();
function resetFootBudget(){footBudget=4;}
// Raycast iba v blízkosti, medzi meraniami vyhladzujeme výšku obrubníka.
// Pri úkroku nohy iba priblížime k sebe, nesmú sa prekrížiť.
function sideStride(s,stride,right){
  return s*Math.max(-.038,s*stride*right*.78);
}
function footHeights(m,root,dt,length){
  m.stepTime-=dt;
  const near=root&&root.position.distanceToSquared(game.camera.position)<22*22&&m.air<.2;
  if(!near)m.targets.fill(0);
  else if(m.stepTime<=0&&footBudget>=2){
    footBudget-=2;m.stepTime=.09;
    for(let i=0;i<2;i++){
      const side=i?1:-1;
      const offset=side*Math.cos(m.phase)*length;
      footTop.set(side*.108+sideStride(side,offset,m.right),.34,-offset*m.forward).applyQuaternion(root.quaternion).add(root.position);
      footBottom.copy(footTop);footBottom.y-=.68;
      const hit=physRay(footTop,footBottom,CG.GROUND|CG.STATIC);
      m.targets[i]=hit?clamp(hit.point.y-root.position.y,-.18,.18):0;
    }
  }
  for(let i=0;i<2;i++)m.heights[i]=smooth(m.heights[i],m.targets[i],20,dt);
}
// Dvojčlánková noha. Počas opory chodidlo postupuje oproti pohybu tela.
// Zdvíhanie kolena a mierny predklon sa plynule menia s rýchlosťou.
function gait(mesh,m,root,dt){
  const b=mesh.skeleton.bones;
  const w=poseStep(m.pace,0,2.4),run=poseStep(m.pace,3.4,7.6);
  const air=m.air,walk=w*(1-air),rise=poseStep(m.vy,-4,4);
  const breath=Math.sin(m.clock*2.35)*(1-w)*(1-air);
  const length=walk*(.33+.14*run);
  footHeights(m,root,dt,length);
  const sink=.015+.16*m.land+walk*(.045+.036*run)*Math.cos(m.phase)**2;
  mesh.position.set(0,Math.min(...m.heights)-sink+.004*breath,0);
  b[0].position.set(0,0,0);b[0].rotation.set(0,0,0);
  b[10].rotation.set(-.014*breath-.17*run*walk-.24*m.land-.1*air,0,
    .034*walk*Math.cos(m.phase)-.09*m.right*walk);
  b[9].rotation.set(.08*run*walk+.12*m.land,0,0);
  for(let j=0;j<2;j++){
    const i=j?5:1,s=j?1:-1,swing=s*Math.cos(m.phase);
    const lift=Math.max(0,-s*Math.sin(m.phase));
    const stride=length*swing;
    const lateral=sideStride(s,stride,m.right),front=stride*m.forward;
    const down=.875+mesh.position.y-m.heights[j]-(.14+.15*run)*walk*lift;
    const reach=Math.hypot(lateral,down);
    const bend=Math.acos(clamp((reach*reach+front*front-.445**2-.43**2)/(2*.445*.43),-1,1));
    const thigh=Math.atan2(front,reach)+Math.atan2(.43*Math.sin(bend),.445+.43*Math.cos(bend));
    const kneeAir=j?.55+.46*rise:.24+.47*rise;
    b[i].rotation.set(lerp(thigh,j?.46+.58*rise:.12+.20*rise,air),0,
      lerp(Math.atan2(lateral,down),s*.13,air),'ZXY');
    b[i+1].rotation.set(-lerp(bend,kneeAir+.22,air),0,0);
    b[i+2].rotation.set(-.08-swing*walk*m.forward*(.45+.32*run)+air*(.17-s*.48*rise),0,
      -s*(.45-air*(.46+.33*(1-rise))+walk*.06));
    b[i+3].rotation.set(.18+walk*(.2+.88*run)+.22*air,0,0);
  }
}
function remotePose(r,dt){
  const {root,skin}=r.model,m=r.motion,a=r.motionInput;
  const chute=!r.dead&&r.cycle==null&&!!(a?.[3]&4);
  if(chute&&!r.canopy){
    r.canopy=game.player.model.chute.clone();
    root.add(r.canopy);
  }
  if(r.canopy)r.canopy.visible=chute;
  if(r.dead){collapsePose(r,dt);return;}
  if(r.cycle!=null){stridePose(skin,0,0);return;}
  const flags=a?.[3]||0, yaw=r.yaw,cs=Math.cos(yaw),sn=Math.sin(yaw);
  movePose(m,dt,a?-a[0]*sn-a[1]*cs:r.speed,a?a[0]*cs-a[1]*sn:0,a?.[2]||0,!!(flags&1));
  m.aim=smooth(m.aim,(flags&2)&&!a[4]?1:0,16,dt);
  m.action=smooth(m.action,(a?.[4]||0)/1000,24,dt);
  if(!a?.[4])m.action=0;
  m.draw=Math.max(0,(m.draw||0)-dt/.32);
  gait(skin,m,root,dt);
  const b=skin.skeleton.bones;
  const look=clamp(Math.atan2(Math.sin(r.tyaw-yaw),Math.cos(r.tyaw-yaw)),-.62,.62);
  b[9].rotation.y=look;
  b[9].rotation.x+=r.aimPitch*.65;
  if(m.hurt>0){
    m.hurt=Math.max(0,m.hurt-dt/.32);
    const recoil=Math.sin(Math.PI*m.hurt)*m.hurt;
    b[10].rotation.x+=.22*recoil;
    b[10].rotation.z-=.16*recoil;
    b[9].rotation.x+=.16*recoil;
  }
  if(chute){
    for(const i of [3,7])b[i].rotation.set(2.85,0,i===3?.48:-.48);
  }else if(r.weapon==='fist'&&r.strike>0){
    strikePose(skin,r.strikeSide,1-r.strike);
    r.strike=Math.max(0,r.strike-dt/.42);
  }
}
// Prechod medzi miestom hráča a sedadlom. Vodič aj spolujazdci používajú
// rovnaké časovanie. Pri teleporte alebo prvom zobrazení auta sa nespustí.
function vehiclePose(r,dt){
  const a=r.transfer;if(!a)return;
  if(r.canopy)r.canopy.visible=false;
  a.t+=dt;
  const t=poseStep(a.t,0,.46),fold=a.enter?t:1-t;
  const {skin,root}=r.model,b=skin.skeleton.bones;
  const end=r.target;
  root.visible=fold<.93;
  root.position.set(game.world.localX(lerp(a.from.x,end.x,t)),lerp(a.from.y,end.y,t)-.90-.22*fold,
    game.world.localZ(lerp(a.from.z,end.z,t)));
  root.rotation.set(0,a.yaw+t*Math.atan2(Math.sin(r.tyaw-a.yaw),Math.cos(r.tyaw-a.yaw)),0,'YXZ');
  stridePose(skin,0,0);
  const step=Math.sin(t*Math.PI);
  b[10].rotation.x=-.58*step-.28*fold;
  b[9].rotation.x=.20*step;
  b[1].rotation.x=1.35*fold+.56*step;b[2].rotation.x=-1.24*fold-.82*step;
  b[5].rotation.x=1.31*fold;b[6].rotation.x=-1.24*fold;
  b[7].rotation.x=step*1.14;b[8].rotation.x=.4*step;
  if(t===1){r.transfer=null;root.visible=!a.enter;}
}

// Vizuálny ragdoll po smrti. Body kostry v súradniciach postavy, podlaha
// vo výške jej pôvodných chodidiel. Nevkladá telesá do fyziky hráčov.
class BodyFall {
  constructor(skin){
    const bones=skin.skeleton.bones;
    skin.updateWorldMatrix(true,true);
    const local=skin.parent.matrixWorld.clone().invert();
    const point=(i,x=0,y=0,z=0)=>new THREE.Vector3(x,y,z).applyMatrix4(bones[i].matrixWorld).applyMatrix4(local);
    this.points=[point(0,0,.946),point(9,0,.15)];
    this.edges=[];
    for(const i of [1,5]){
      const n=this.points.length,s=i===1?-1:1;
      this.points.push(point(i),point(i+1),point(i+1,0,-.43),point(i+2),point(i+3),point(i+3,s*.169,-.318));
      for(const [a,b] of [[0,n],[0,n+3],[n,n+3],[n+3,1],[n,n+1],[n+1,n+2],[n+3,n+4],[n+4,n+5]])
        this.link(a,b);
    }
    for(const [a,b] of [[0,1],[2,8],[5,11],[2,11],[5,8]])this.link(a,b);
    this.previous=this.points.map((p,i)=>{
      const prev=p.clone();
      prev.z-=(p.y-.65)*.031;
      prev.x-=(i<8?-.003:.003);
      return prev;
    });
    this.elapsed=0;this.time=0;
    this.x=new THREE.Vector3();this.y=new THREE.Vector3();this.z=new THREE.Vector3();
    this.basis=new THREE.Matrix4();this.inv=new THREE.Quaternion();
  }
  link(a,b){
    const p=this.points[a],q=this.points[b];
    this.edges.push({p,q,length:p.distanceTo(q)});
  }
  step(){
    const d=this.z;
    for(let i=0;i<this.points.length;i++){
      const p=this.points[i],old=this.previous[i];
      d.subVectors(p,old).multiplyScalar(.989);
      old.copy(p);p.add(d);p.y-=9.82/3600;
    }
    for(let pass=0;pass<6;pass++){
      for(const {p,q,length} of this.edges){
        d.subVectors(q,p);
        d.multiplyScalar(.5*(1-length/Math.max(.00001,d.length())));
        p.add(d);q.sub(d);
      }
      for(let i=0;i<this.points.length;i++){
        const p=this.points[i],old=this.previous[i];
        const floor=i<2?.14:(i-2)%6===3?.115:.078;
        if(p.y<floor){
          p.y=floor;
          old.x=lerp(old.x,p.x,.25);old.z=lerp(old.z,p.z,.25);
          old.y=floor;
        }
      }
    }
  }
  update(skin,dt){
    if(this.elapsed>=1.8)return;
    this.elapsed+=dt;this.time+=Math.min(.1,dt);
    while(this.time>=1/60){this.time-=1/60;this.step();}
    const p=this.points,b=skin.skeleton.bones;
    const {x,y,z,inv}=this;
    x.subVectors(p[11],p[5]).normalize();
    y.subVectors(p[1],p[0]).normalize();z.crossVectors(x,y).normalize();x.crossVectors(y,z);
    skin.position.copy(p[0]).addScaledVector(y,-.946);
    b[0].quaternion.setFromRotationMatrix(this.basis.makeBasis(x,y,z));
    b[10].rotation.set(0,0,0);b[9].rotation.set(-.12,.18,0);
    for(let i=1;i<=8;i++){
      const arm=(i-1)%4>=2,side=i<=4?-1:1;
      const a=2+(side>0?6:0)+(arm?3:0)+(i%2===0?1:0);
      x.set(0,-1,0);
      if(arm)x.set(side*(i%2?.158:.469),i%2?-.252:-.883,0).normalize();
      inv.copy(b[0].quaternion);
      if(i%2===0)inv.multiply(b[i-1].quaternion);
      y.subVectors(p[a+1],p[a]).normalize().applyQuaternion(inv.invert());
      b[i].quaternion.setFromUnitVectors(x,y);
    }
  }
}
function collapsePose(r,dt){
  r.collapse??=new BodyFall(r.model.skin);
  r.collapse.update(r.model.skin,dt);
}
