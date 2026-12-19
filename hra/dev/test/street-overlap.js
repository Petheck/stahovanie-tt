// Geometria povrchov pri načítaní, bez WebGL.
const fs=require('node:fs'),assert=require('node:assert/strict');
const src=fs.readFileSync(require.resolve('../src/098s_roads.js'),'utf8');
const {mergePavingRows,trimStreetOverlaps}=new Function(
  src.slice(0,src.indexOf('City.prototype.buildRoads'))+'return {mergePavingRows,trimStreetOverlaps}')();

function raster(rects,exclusive) {
  const cells=new Set();
  for(let i=0;i<rects.length;i+=4){
    for(let x=rects[i];x<rects[i+2];x+=.5)for(let z=rects[i+1];z<rects[i+3];z+=.5){
      const k=x+','+z;
      if(exclusive)assert(!cells.has(k));
      cells.add(k);
    }
  }
  return cells;
}
const rects=[-3,0,1,1.5,-4,.5,0,2,-1,.5,5,2,-4,1.5,-2,3,7,0,8,2];
assert.deepEqual(raster(mergePavingRows(rects,.5),true),raster(rects,false));

const p=[],uv=[],rd=[],wear=[];
function rect(x,z,w,h,id,y=.04){
  for(const [a,b] of [[0,0],[0,h],[w,h],[0,0],[w,h],[w,0]]){
    p.push(x+a,y,z+b);
    uv.push((x+a)/8,(z+b)/8);
    rd.push(x+a,z+b,w);
    wear.push(id,(a+b)/(w+h));
  }
}
// Križovatka na hraniciach buniek, zhodná vozovka, priečny chodník,
// jeden dotyk hranou a plocha v inej výške.
rect(-3420,-151,30,6,1);
rect(-3412,-165,4,30,2);
rect(-3420,-151,30,6,3);
rect(-3420,-151,30,6,4,.12);
rect(-3390,-151,4,6,5);
rect(-3414,-149,13,6,6);
trimStreetOverlaps(p,[[uv,2],[rd,3],[wear,2]]);
assert.equal(p.length,rd.length);
assert.equal(p.length/3,uv.length/2);
assert.equal(uv.length,wear.length);
const area=Array(7).fill(0);
for(let i=0;i<p.length;i+=9){
  const id=wear[i/3*2];
  const a=((p[i+5]-p[i+2])*(p[i+6]-p[i])-(p[i+3]-p[i])*(p[i+8]-p[i+2]))/2;
  assert.ok(a>0);
  area[id]+=a;
  for(let k=i;k<i+9;k+=3){
    const j=k/3*2;
    assert.equal(wear[j],id);
    assert.ok(wear[j+1]>=0 && wear[j+1]<=1);
    assert.equal(p[k+1],id===4?.12:.04);
    assert.equal(uv[j]*8,p[k]);
    assert.equal(uv[j+1]*8,p[k+2]);
    assert.equal(rd[k],p[k]);
    assert.equal(rd[k+1],p[k+2]);
  }
}
assert.deepEqual(area.map(a=>+a.toFixed(7)),[0,180,96,0,180,24,18]);
const once=p.slice();
trimStreetOverlaps(p,[[uv,2],[rd,3],[wear,2]]);
assert.deepEqual(p,once);
console.log('Plocha, orientácia, výšky a atribúty v poriadku.');
