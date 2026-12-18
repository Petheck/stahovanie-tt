const assert=require('node:assert/strict');
const fs=require('node:fs');
const C=require('cannon-es');
const code=fs.readFileSync(require.resolve('../src/097z_perf.js'),'utf8');
const {HashBroadphase,FastCollisionMatrix,ContactSolver,installMovingStep}=Function('CANNON',
  code.slice(0,code.indexOf('// autá bez vodiča'))+code.slice(code.indexOf('class ContactSolver'))+
  ';return {HashBroadphase,FastCollisionMatrix,ContactSolver,installMovingStep}')(C);
function run(compact){
  const world=new C.World({gravity:new C.Vec3(0,-9.81,0),allowSleep:true,solver:new ContactSolver()});
  world.broadphase=new HashBroadphase(world);
  world.collisionMatrix=new FastCollisionMatrix();
  world.collisionMatrixPrevious=new FastCollisionMatrix();
  if(compact)installMovingStep(world);
  const box=new C.Box(new C.Vec3(.5,.5,.5));
  const add=(x,y,z,mass=0)=>{
    const b=new C.Body({mass,shape:box,position:new C.Vec3(x,y,z)});
    world.addBody(b);return b;
  };
  const floor=add(0,0,0);
  for(let i=0;i<2800;i++)add(10+i%80,0,Math.floor(i/80));
  const a=add(0,2,0,1),b=add(0,3.2,0,1);
  world.addConstraint(new C.DistanceConstraint(a,b,1.2));
  let hits=0;
  world.addEventListener('beginContact',()=>hits++);
  const trace=[],start=performance.now();
  for(let i=0;i<1200;i++){
    if(i===400){floor.position.y=-1;floor.aabbNeedsUpdate=true;a.wakeUp();}
    if(i===650){world.removeBody(floor);world.addBody(floor);b.wakeUp();}
    world.step(1/60);
    trace.push(a.position.y,b.position.y,a.velocity.y,b.velocity.y,a.sleepState,b.sleepState,hits,world.stepnumber,world.contacts.length);
  }
  assert(hits>0);
  console.log(compact?'moving':'all',performance.now()-start);
  return trace;
}
for(let i=0;i<3;i++)assert.deepEqual(run(false),run(true));
const refit=Function('CANNON',code.slice(code.indexOf('function refitStaticBox'))+';return refitStaticBox')(C);
const box=new C.Box(new C.Vec3(1,.2,1));
for(let i=1;i<=200;i++){
  const half=new C.Vec3(.1+i*.012,.4,.01+i*.1);
  box.halfExtents.copy(half);
  refit(box);
  const old=new C.Box(half).convexPolyhedronRepresentation;
  const h=box.convexPolyhedronRepresentation;
  assert.deepEqual(h.vertices,old.vertices);
  assert.equal(h.boundingSphereRadius,old.boundingSphereRadius);
  for(let j=0;j<h.faceNormals.length;j++)assert(h.faceNormals[j].almostEquals(old.faceNormals[j]));
}
