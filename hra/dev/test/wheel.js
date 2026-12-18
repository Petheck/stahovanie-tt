const assert=require('node:assert/strict'), C=require('cannon-es');
const code=require('node:fs').readFileSync(require.resolve('../src/097z_perf.js'),'utf8');
const {wheelTransform,velocityAtPoint}=Function('CANNON',code.slice(code.indexOf('const wheelUp='))+
  ';return {wheelTransform,velocityAtPoint}')(C);
const body=new C.Body({mass:1300,shape:new C.Box(new C.Vec3(1,.4,2))});
const car=new C.RaycastVehicle({chassisBody:body,indexRightAxis:0,indexUpAxis:1,indexForwardAxis:2});
car.addWheel({chassisConnectionPointLocal:new C.Vec3(.81,-.2,1.3),
  axleLocal:new C.Vec3(-1,0,0),directionLocal:new C.Vec3(0,-1,0)});
const w=car.wheelInfos[0], q=w.worldTransform.quaternion, p=w.worldTransform.position;
for(let i=0;i<2000;i++){
  body.position.set(i/42,Math.sin(i),i/7);
  body.quaternion.setFromEuler(i/13,i/17,i/21);
  body.angularVelocity.set(.7,.5,i*.001);
  body.velocity.set(2,-3,i/24);
  w.steering=Math.sin(i)*.45;w.rotation=i*.17;w.suspensionLength=.34+.18*Math.cos(i);
  car.updateWheelTransform(0);
  const before=[...q.toArray(),...p.toArray()];
  wheelTransform.call(car,0);
  assert.deepEqual([...q.toArray(),...p.toArray()],before);
  assert.deepEqual(velocityAtPoint.call(body,p,new C.Vec3()),body.getVelocityAtWorldPoint(p,new C.Vec3()));
}
console.log('2000 transformácií a bodových rýchlostí zhodných');
