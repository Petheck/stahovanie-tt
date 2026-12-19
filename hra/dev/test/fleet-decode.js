// Obe vetvy Meshopt musia dať identické pozície, indexy a farby.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync(require.resolve('../src/'+name+'.js'),'utf8');
const code=read('098zz_fleet_packed')+read('01_core').match(/function decodeBytes[^]*?\n}/)[0]+
  read('098zz_fleet').split('let fleetTrim')[0]+
  ';decodeFleet({models:FLEET_DATA.flatMap(row=>row.slice(2)),colors:Array(7).fill([.1,.2,.3])})';
const decode=WebAssembly=>vm.runInNewContext(code,{WebAssembly,atob,Uint8Array,console});
(async()=>{
  const models=await decode(WebAssembly),fallback=await decode(undefined);
  assert.equal(models.length,18);
  let triangles=0;
  for(const [id,parts] of models.entries()){
    for(const [i,group] of parts.entries()){
      for(const field of ['position','index','color','normal']){
        if(group[field])assert(Buffer.from(group[field].buffer).equals(Buffer.from(fallback[id][i][field].buffer)),id+' '+field);
      }
      triangles+=group.index.length/3;
      assert(group.index.every(v=>v<group.position.length/3));
    }
  }
  console.log(models.length,'LOD,',triangles,'trojuholníkov');
})().catch(err=>{console.error(err);process.exitCode=1;});
