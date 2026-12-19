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
    CITY_HOST:null,selectedLook:0,GATE_W:{x:-800,z:330},window:{addEventListener:empty},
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
test('Taxi vyžaduje auto a zastavenie. Úloha pokračuje po načítaní a odmena sa pripíše raz.',()=>{
  const {g,arrive,load}=setup();
  let f=load();f.choose('job1');arrive(f);assert.equal(f.step,0);
  g.player.inVehicle={type:'car',body:g.player.body};
  arrive(f,30);assert.equal(f.step,0);
  arrive(f);assert.equal(f.step,1);
  f=load();assert.equal(f.step,1);arrive(f);
  f.tick(3);assert.equal(load().wallet,72);assert.equal(load().done,1);
});
test('Nákup, predaj, jedlo a zrušenie zákazky zachovajú správny zostatok',()=>{
  const {g,arrive,load}=setup();
  const f=load();f.choose('gt');assert.ok(!f.garage);
  f.choose('job0');arrive(f);f.choose('cancel');assert.equal(load().wallet,30);
  f.choose('job2');arrive(f);arrive(f);arrive(f);
  f.choose('tour');assert.equal(load().garage.index,3);assert.equal(load().wallet,10);
  f.choose('food');assert.equal(g.player.health,90);
  f.choose('sell');f.choose('sell');assert.equal(load().wallet,50);assert.ok(!load().garage);
});
