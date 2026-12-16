// Geometrické invarianty aj na šikmo ukončených úsekoch, bez WebGL.
const fs=require('node:fs'), assert=require('node:assert/strict');
const src=fs.readFileSync(require.resolve('../src/098zz_surfaces.js'),'utf8');
const terrain={h:()=>0};
const erode=new Function('TERR',src.slice(0,src.indexOf('function weatheringMap'))+';return erodeBand;')(terrain);
function area(a,b,c){return Math.abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))/2;}
for(const walk of [false,true]){
  const b={m:walk?'walk':'asphalt'}, y=walk?.12:.04, sites=[];
  for(let i=0;i<2000;i++){
    const length=8+(i%113), w=walk?2.6:4.5+(i%8);
    const x=i-3000, z=1100+i*.21;
    const quad=[[x,z,0,0,w],[x+length,z,0,length,w],
      [x+length+Math.cos(i)*1.3,z+w,w,length,w],[x+Math.sin(i)*1.3,z+w,w,0,w]];
    let sum=0;
    const emit=(b,a,c,d)=>{
      for(const q of [a,c,d]) assert.ok(y+(q[5]||0)>0 && q.every(Number.isFinite));
      sum+=area(a,c,d);
    };
    const made=erode(b,quad,y,emit,sites);
    if(made){
      const size=area(quad[0],quad[1],quad[2])+area(quad[0],quad[2],quad[3]);
      assert.ok(Math.abs(size-sum)<1e-6,'Bez otvorov a prekrývania');
      const repeat=[];
      erode(b,quad,y,()=>{},repeat);
      assert.deepEqual(sites.at(-1),repeat[0]);
      terrain.h=()=>.17;
      assert.equal(erode(b,quad,y,emit,sites),false);
      terrain.h=()=>0;
    }
  }
  assert.ok(sites.length>400);
  console.log(b.m,sites.length);
}
