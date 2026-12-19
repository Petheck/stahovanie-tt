// Jednotkové testy bez WebGL. Rovnaký modul ako v zostavenej hre.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../src/098zz_phone.js'),'utf8');
function setup(){
  let stored=null;
  const empty=()=>{};
  const element={addEventListener:empty,classList:{add:empty,remove:empty}};
  const CityPhone=vm.runInNewContext(source+'\nCityPhone',{
    CITY_HOST:null,AIRFIELD_NAME:'Letisko',FIELD_GOALS:{},GATE_ABS:{x:0,z:0},selectedLook:0,GATE_W:{x:-800,z:330},window:{addEventListener:empty},
    localStorage:{getItem:()=>stored,setItem:(key,v)=>{stored=v;}},
    document:{getElementById:()=>element}
  });
  const lines=['Winterova','Teplická','Sasinkova','Námestie SNP','Kolonádový most']
    .map((name,i)=>({name,pts:[0,i*110,100,i*110]}));
  let speed=0;
  const body={position:{x:0,y:1,z:0},velocity:{length:()=>speed}};
  const g={city:{lines},world:{absX:x=>x,absZ:z=>z},player:{health:55,body},
    audio:{ui:empty},hud:{message:empty},clearWaypoint:empty,setWaypoint:empty,afterOverlayClosed:empty};
  function arrive(f,kph=0){
    speed=kph/3.6;
    Object.assign(body.position,f.stop);
    for(let i=0;i<80;i++)f.tick(1/60);
  }
  return {g,arrive,load:()=>new CityPhone(g)};
}
test('Garáž je zadarmo, auto sa uloží a dá sa vrátiť',()=>{
  const {g,load}=setup();
  const f=load();assert.equal(f.wallet,undefined);assert.equal(f.jobs,undefined);
  f.choose('tour');assert.equal(load().garage.index,3);
  f.choose('sell');assert.ok(!load().garage);
  f.choose('gt');assert.equal(load().garage.index,1);
});
test('Bageta lieči bez platenia a uloženie nemá peniaze ani zákazky',()=>{
  const {g,load}=setup();
  const f=load();f.choose('food');assert.equal(g.player.health,90);
  f.save();const saved=load();assert.equal(saved.job,undefined);
});
