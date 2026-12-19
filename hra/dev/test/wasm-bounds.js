// npm install --prefix /tmp/wasm-test wabt@1.0.39
// NODE_PATH=/tmp/wasm-test/node_modules node test/wasm-bounds.js
// Rovnaké predpripravené Float32 dáta pre obe cesty, bez balenia objektov.
const assert=require('node:assert/strict');
(async()=>{
  const wabt=await require('wabt')();
  const module=wabt.parseWat('aabb.wat',`(module
    (memory (export "memory") 2)
    (func (export "count") (param $end i32) (param $x f32) (param $z f32)
      (result i32) (local $q v128) (local $sum i32)
      (local.set $q (f32x4.replace_lane 3
        (f32x4.replace_lane 2 (f32x4.replace_lane 1 (f32x4.splat (local.get $x))
          (local.get $z)) (f32.neg (local.get $x))) (f32.neg (local.get $z))))
      (loop $more
        (local.set $end (i32.sub (local.get $end) (i32.const 16)))
        (local.set $sum (i32.add (local.get $sum) (i32x4.all_true
          (f32x4.le (v128.load (local.get $end)) (local.get $q)))))
        (br_if $more (local.get $end)))
      (local.get $sum)))`,{simd:true});
  const {instance:{exports:{memory,count}}}=await WebAssembly.instantiate(module.toBinary({}).buffer);
  const a=new Float32Array(memory.buffer);
  for(let i=0;i<a.length;i+=4){
    const x=(i/4%64)*8,z=Math.floor(i/256)*8;
    a.set([x,z,-x-32,-z-32],i);
  }
  function js(end,x,z){
    let n=0;
    for(let i=end/4-4;i>=0;i-=4)if(a[i]<=x&&a[i+1]<=z&&a[i+2]<=-x&&a[i+3]<=-z)n++;
    return n;
  }
  for(const size of [32,256,4096]){
    function bench(fn){
      const samples=[];
      let sum=0;
      for(let j=0;j<=7;j++){
        const start=performance.now();
        for(let i=0;i<10000;i++)sum+=fn(size*16,i%512,(i*13)%512);
        if(j)samples.push((performance.now()-start)/10000);
      }
      return {sum,ms:samples.sort((a,b)=>a-b)[3]};
    }
    const a=bench(js),b=bench(count);
    assert.equal(a.sum,b.sum);
    console.log(size,'JS',a.ms,'SIMD',b.ms);
  }
})();
