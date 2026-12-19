// Geometrické prípady priechodnosti bez prehliadača a bez mapových dát.
const fs=require('node:fs'),assert=require('node:assert/strict');
const src=fs.readFileSync(require.resolve('../src/098s_clearance.js'),'utf8');
const {RoadSpace,linkBridgeRails}=new Function('PLAY_BORDER','ROAD_CLS',src+
  '\nreturn {RoadSpace,linkBridgeRails};')([[-80,-80],[80,-80],[80,80],[-80,80]],
  {4:{w:9},7:{w:4.5},9:{w:2.5},20:{w:3.6}});
const road={cls:4,pts:[-55,0,55,0]},side={cls:7,pts:[0,0,0,32]};
const space=new RoadSpace([road,side,{cls:9,pts:[-55,2,55,2]},
  {cls:20,pts:[-32,15,-32,45]}],[],[{x:-21,z:-6,rot:Math.PI/2}]);
const parts=(s,x,z,u,v,pad=0)=>{
  const pieces=[];
  s.outside(x,z,u,v,pad,(...p)=>pieces.push(p.map(x=>+x.toFixed(8))));
  return pieces;
};
// Dlhý múr križuje vjazd mimo svojho stredu a zasahuje cez viac buniek.
assert.deepEqual(parts(space,-40,6,9,6,.5),[[-40,6,-2.75,6],[2.75,6,9,6]]);
assert.deepEqual(parts(space,9,6,-40,6,.5),[[9,6,2.75,6],[-2.75,6,-40,6]]);
assert.deepEqual(parts(space,-50,0,49,0),[]);
assert.deepEqual(parts(space,-4,40,4,40),[[-4,40,4,40]]);
assert(space.blocked(0,34,.1));
assert(!space.blocked(0,34.5,.1));
assert(space.blocked(-23,-6,.2));
assert(!space.blocked(-32,22,.1));
assert(space.cuts(-32,22,-32,22,0,'crossing').length);
assert(space.blocked(-7,1,.1,-5,1)); // súbežný chodník nesmie prekryť test cesty
// Zaoblený roh v priestore mimo oboch priamych pásov, obe orientácie.
const poly=[[-4,-5],[4,-5],[4,5],[2.5,6],[-2.5,6],[-4,5]];
for(const points of [poly,poly.slice().reverse()]){
  const junction={N:{g:'asphalt',arms:[1,2,3],x:0,z:0},poly:points};
  const s=new RoadSpace([], [junction], []);
  assert(s.blocked(3,5,.05));
  assert(!s.blocked(5,5,.05));
  assert.deepEqual(parts(s,-6,0,7,0),[[-6,0,-4.03,0],[4.03,0,7,0]]);
}
const out=[];
const joined=linkBridgeRails([{x:9,z:9,u:12,v:9},{x:12.3,z:9,u:15,v:10},
  {x:-40,z:18,u:-37,v:18}],space,out);
assert.equal(joined.length,2);
assert.equal(out[2],out[4]);
assert.equal(out[3],out[5]);
console.log('OK – priečne a súbežné úseky, križovatky, parkovanie a mosty');
