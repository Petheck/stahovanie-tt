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

// Pri škrtnutí o zem sa má za krok stratiť najviac μ·g·dt rýchlosti
// na bod kontaktu. Skontroluj oba smery páru aj recykláciu rovníc.
function scrape(type,material,reverse,dt){
  const w=new CANNON.World({solver:new ContactSolver(),gravity:new CANNON.Vec3(0,-9.82,0)});
  w.defaultContactMaterial.friction=.55;
  const ground=new CANNON.Body({mass:0,material:new CANNON.Material(material),shape:new CANNON.Plane()});
  ground.quaternion.setFromEuler(-Math.PI/2,0,0);
  const car=new CANNON.Body({mass:1500,shape:new CANNON.Sphere(.5),fixedRotation:true,linearDamping:0});
  car.userData={entity:{type}};
  w.addBody(reverse?car:ground);
  w.addBody(reverse?ground:car);
  const loss=type==='car'&&material==='ground' ? .55*9.82*dt : .55*9.82;
  for(let i=0;i<4;i++){
    car.position.set(0,.499,0);
    car.velocity.set(50,0,0);
    car.aabbNeedsUpdate=true;
    w.step(dt);
    assert.equal(w.contacts.length,1);
    assert(Math.abs(50-car.velocity.x-loss)<1e-6);
  }
}
for(const dt of [1/60,1/120]){
  scrape('car','ground',false,dt);
  scrape('car','ground',true,dt);
  scrape('tank','ground',false,dt);
  scrape('car','static',false,dt);
}
console.log('Trenie auta o zem zodpovedá dĺžke kroku, ostatné páry bez zmeny.');
