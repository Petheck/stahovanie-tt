const assert=require('node:assert/strict');
const fs=require('node:fs'),THREE=require('three');
const src=fs.readFileSync(require.resolve('../src/098zz_surfaces.js'),'utf8');
const Gutter=Function('THREE',src.slice(0,src.indexOf('function erodeBand'))+src.slice(src.indexOf('class GutterDetail'))+'; return GutterDetail')(THREE);
const old=new Gutter(new THREE.Group()), current=new Gutter(new THREE.Group());
const segs=[], sites=[];
for(let i=0;i<500;i++){
  segs.push(i,0,i+3,0,i+3,2, i,2,.12);
  sites.push({x:i*3,z:0,y:.02});
}
for(const x of [0,5,11,25,30,36,49,185,305,330,20,0]){
  const n=x<30?300:80;
  const kerbs={last:[x,0],segs,asg:new Map(Array.from({length:n},(_,i)=>[(i+x)*9,true]))};
  old.previous.clear();
  old.update(kerbs,x,0,sites);current.update(kerbs,x,0,sites);
  assert.equal(current.mesh.count,old.mesh.count);
  for(const name of ['instanceColor','instanceMatrix']){
    const used=m=>m[name].array.subarray(0,m[name].itemSize*m.count);
    assert.deepEqual(used(current.mesh),used(old.mesh));
  }
}
console.log('Gutter OK');
