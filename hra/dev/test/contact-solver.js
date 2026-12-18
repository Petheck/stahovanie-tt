// Rovnaké kontakty, spánok, opätovné prebudenie a väzba dvoch telies.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const CANNON=require('cannon-es');
const code=fs.readFileSync(require.resolve('../src/097z_perf.js'),'utf8');
const ContactSolver=Function('CANNON',code.slice(code.indexOf('class ContactSolver'))+';return ContactSolver;')(CANNON);
function run(solver) {
  solver.iterations=8;
  const w=new CANNON.World({solver,gravity:new CANNON.Vec3(0,-9.81,0),allowSleep:true});
  const ground=new CANNON.Body({mass:0,shape:new CANNON.Plane()});
  ground.quaternion.setFromEuler(-Math.PI/2,0,0);
  w.addBody(ground);
  const bodies=[];
  for(let i=0;i<5;i++){
    const b=new CANNON.Body({mass:i+1,shape:new CANNON.Sphere(.5),position:new CANNON.Vec3(i*.15,1+i*1.1,0)});
    w.addBody(b);bodies.push(b);
  }
  w.addConstraint(new CANNON.DistanceConstraint(bodies[3],bodies[4],1.2));
  const trace=[];
  for(let i=0;i<600;i++){
    if(i===300){bodies[0].wakeUp();bodies[0].applyImpulse(new CANNON.Vec3(2,5,0));}
    w.step(1/60);
    for(const b of bodies)trace.push(...b.position.toArray(),...b.velocity.toArray(),...b.angularVelocity.toArray(),...b.quaternion.toArray(),b.sleepState);
  }
  assert(trace.every(Number.isFinite));
  return trace;
}
assert.deepEqual(run(new ContactSolver()),run(new CANNON.GSSolver()));
console.log('600 krokov s rovnakými polohami, rotáciami, rýchlosťami a spánkom.');
