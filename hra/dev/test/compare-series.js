// node test/compare-series.js out/original out/final 3
const fs=require('node:fs'),assert=require('node:assert/strict');
const [before,after,count='3']=process.argv.slice(2);
const avg=a=>a.reduce((s,n)=>s+n,0)/a.length;
const sorted=a=>[...a].sort((a,b)=>a-b);
const q=(a,p)=>a[Math.ceil(a.length*p)-1];
const format=n=>Number(n.toFixed(5));
function series(prefix){
  const runs=[],timers=new Map();
  for(let i=1;i<=Number(count);i++){
    const path=prefix+(i===1?'':i)+'/';
    const load=name=>fs.readFileSync(path+name,'utf8');
    const route=JSON.parse(load('route.json')),drive=JSON.parse(load('entry.json'));
    const lines=load('entry.log').trim().split('\n');
    const entry=JSON.parse(lines.find(line=>line.startsWith('{"fullDetail"')));
    const ms=sorted(route.map(f=>f.t)),accel=sorted(drive.map(f=>f.t));
    assert.equal(ms.length,6000);
    assert.equal(accel.length,600);
    assert(entry.fullDetail&&entry.driving&&entry.exited&&!entry.gl);
    assert.deepEqual([entry.width,entry.height,entry.postWidth,entry.postHeight],[1920,1080,1920,1080]);
    assert(load('route.log').includes('Audi A7 55 TFSI'));
    assert.equal(entry.model,'Porsche Cayman GT4');
    runs.push({mean:avg(ms),p50:q(ms,.5),p95:q(ms,.95),p99:q(ms,.99),p999:q(ms,.999),max:ms.at(-1),
      over8:ms.filter(t=>t>8.33).length,over16:ms.filter(t=>t>16.67).length,over33:ms.filter(t=>t>33.33).length,
      entry:entry.entry,step89:drive[89].t,accel:avg(accel),accel99:q(accel,.99),accelMax:accel.at(-1),
      load:Number(lines[0].match(/load: ([\d.]+)/)[1])/1000,foot:entry.foot.calls,walkTris:entry.foot.triangles,
      vehicle:entry.vehicle.calls,driveTris:entry.vehicle.triangles});
    for(const frame of route)for(const [key,value] of Object.entries(frame.costs)){
      if(!timers.has(key))timers.set(key,{sum:0,max:0});
      const t=timers.get(key);
      t.sum+=value;t.max=Math.max(t.max,value);
    }
  }
  const metrics={};
  for(const key in runs[0]){
    const values=runs.map(r=>r[key]);
    const order=sorted(values);
    const median=(order[Math.floor((values.length-1)/2)]+order[Math.floor(values.length/2)])/2;
    metrics[key]={median,values:values.map(format)};
  }
  return {metrics,timers};
}
const a=series(before),b=series(after);
const table={};
for(const [name,item] of Object.entries(a.metrics)){
  const other=b.metrics[name];
  table[name]={before:item.values.join('/'),after:other.values.join('/'),old:format(item.median),now:format(other.median),
    saving:item.median?format(100*(1-other.median/item.median)):null};
}
const costs={};
for(const [name,t] of [...b.timers].sort((a,b)=>b[1].sum-a[1].sum)){
  costs[name]={before:format((a.timers.get(name)?.sum||0)/count/6000),mean:format(t.sum/count/6000),max:t.max};
}
console.log(JSON.stringify({table,costs},null,2));
