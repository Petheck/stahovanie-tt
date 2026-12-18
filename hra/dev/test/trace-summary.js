// TRACE=out/trace.json node test/prof.js ; node test/trace-summary.js out/trace.json
const events=JSON.parse(require('node:fs').readFileSync(process.argv[2])).traceEvents;
const main=events.find(e=>e.name==='step-0');
if(!main)throw Error('Chýbajú značky krokov z prof.js s TRACE');
const frames=[],gc=[];
for(const e of events){
  if(e.pid!==main.pid||e.tid!==main.tid)continue;
  if(/^step-\d+$/.test(e.name))frames[+e.name.slice(5)]=e;
  if(/^end-\d+$/.test(e.name)){
    const f=frames[+e.name.slice(4)];
    f.wall=e.ts-f.ts;f.cpu=e.tts-f.tts;
  }
  if(/^(MinorGC|MajorGC)$/.test(e.name)&&e.dur)gc.push(e);
}
const ms=n=>+(n/1000).toFixed(3);
console.log('frames',frames.length,'GC',gc.length,'ms',ms(gc.reduce((s,e)=>s+e.dur,0)));
console.table(frames.sort((a,b)=>b.wall-a.wall).slice(0,8).map(f=>({
  step:f.name,wall:ms(f.wall),cpu:ms(f.cpu),offCPU:ms(f.wall-f.cpu),
  gc:ms(gc.reduce((s,e)=>s+Math.max(0,Math.min(f.ts+f.wall,e.ts+e.dur)-Math.max(f.ts,e.ts)),0))
})));
