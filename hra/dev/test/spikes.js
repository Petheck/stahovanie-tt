// node test/spikes.js /tmp/entry.json /tmp/route.json
// Riadky obsahujú výlučný čas. Maximum stĺpca môže pochádzať z iného kroku.
const fs=require('node:fs');
for(const file of process.argv.slice(2)){
  const frames=JSON.parse(fs.readFileSync(file,'utf8')).sort((a,b)=>b.t-a.t);
  const slow=frames.filter(f=>f.t>1000/60);
  const rows=new Map();
  for(const {t,costs} of frames){
    const pairs=Object.entries(costs);
    const rest=t-pairs.reduce((s,[,v])=>s+v,0);
    if(rest<-.05)throw Error('Časy sa prekrývajú');
    pairs.push(['other',Math.max(0,rest)]);
    pairs.sort((a,b)=>b[1]-a[1]);
    for(const [label,ms] of pairs){
      if(!rows.has(label)) rows.set(label,{name:label,total:0,max:0,slowMs:0,largest:0,over:0});
      const r=rows.get(label);
      r.max=Math.max(ms,r.max);
      r.total+=ms;
      if(ms>1000/60)r.over++;
      if(t>1000/60){
        r.slowMs+=ms;
        if(label===pairs[0][0])r.largest++;
      }
    }
  }
  console.log(file,slow.length,'/',frames.length,'> 16.67 ms', 'p99',frames[frames.length-Math.ceil(frames.length*.99)].t);
  console.table([...rows.values()].sort((a,b)=>b.slowMs-a.slowMs).slice(0,12).map(r=>({
    name:r.name,mean:+(r.total/frames.length).toFixed(3),max:+r.max.toFixed(2),slowMs:+r.slowMs.toFixed(2),largest:r.largest,over:r.over
  })));
  for(const f of frames.slice(0,5)) console.log(f.f,f.t,Object.entries(f.costs).sort((a,b)=>b[1]-a[1]).slice(0,4));
}
