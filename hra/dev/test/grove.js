// Nezávislá kontrola zabalených modelov a ich rozsahu, bez WebGL.
const fs=require('node:fs'),assert=require('node:assert/strict');
const src=fs.readFileSync(require.resolve('../src/098k_meshdata.js'),'utf8');
const b=Buffer.from(src.match(/GROVE_DATA = "([^"]+)"/)[1],'base64');
let i=0;
function word(){const n=b.readUInt16LE(i);i+=2;return n;}
function points(){
  const n=word(), ys=[];
  for(let j=0;j<n;j++){
    for(let k=0;k<3;k++){
      const v=b.readInt16LE(i);i+=2;
      if(k===1)ys.push(v);
      assert.ok(Math.abs(v)<9500);
    }
  }
  return ys;
}
function mesh(){
  const ys=points(), nt=word();
  for(let j=0;j<nt*3;j++)assert.ok(word()<ys.length);
  return [Math.min(...ys),Math.max(...ys),nt];
}
for(let j=0;j<3;j++){
  const leaves=points();
  assert.equal(leaves.length,2160);
  assert.ok(Math.min(...leaves)>650);
  const [base,top,nt]=mesh();
  assert.ok(Math.abs(base)<60 && top>4400 && nt>200 && nt<1400);
  console.log('Strom',j+1,base,top,nt);
}
for(let j=0;j<3;j++){
  const ys=points();assert.equal(ys.length,144);
  for(let k=0;k<ys.length;k+=6) assert.ok(ys[k+5]>=44 && ys[k+5]<=200);
}
assert.ok(mesh()[2] <= 110);
assert.equal(i,b.length);
