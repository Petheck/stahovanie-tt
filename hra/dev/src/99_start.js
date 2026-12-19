// =====================================================================
//  ŠTART
// =====================================================================
window.__booting = true;
const __el=id=>document.getElementById(id);
let progress=0, previousLoad=0;
try { previousLoad=Number(localStorage.getItem('city-load-v2')); } catch {}
const __prog=async (p,label)=>{
  progress=Math.max(progress,Math.min(100,Math.floor(p)));
  __el('loadbar').style.width=Math.max(progress,Math.min(100,p))+'%'; // plynulý bar aj medzi celými percentami
  __el('loadpct').textContent=progress+' %';
  __el('loadlbl').textContent=label;
  const elapsed=(performance.now()-(window.__lobbyPaused||0))/1000;
  if(progress>=9 && progress<100){
    const estimate=elapsed*(100-progress)/progress;
    const left=previousLoad>0 && previousLoad<600 && previousLoad>elapsed
      ? .7*(previousLoad-elapsed)+.3*estimate : estimate;
    __el('loadEstimate').textContent='Odhad do štartu · približne '+Math.max(1,Math.round(left))+' s';
  }
  await new Promise(resolve=>setTimeout(resolve,0));
  // kým hráč píše prezývku alebo vyberá postavu, ďalší ťažký krok počká
  if(window.lobbyCalm){const t=performance.now();await window.lobbyCalm();window.__lobbyPaused=(window.__lobbyPaused||0)+performance.now()-t;}
};
try {
  await __prog(1,'Pripravujem vozidlá, postavy a mapu');
  await Promise.all([prepareFleet(),unpackPDATA(),loadVegTextures(),loadPeople().then(mountPeople),HANDS.load({night:true})]);
  await __prog(9, 'Grafika');
  const __g = new Game();
  __g.fleetWorker=prepareFleet.worker;
  // stavba mesta 0–60 %, prednačítanie do GPU (shadery, textúry, geometria) 70–95 %
  await __g.boot((p,label)=>__prog(p*60/86,label));
  await __prog(61,'Textúry ciest a budov');
  const until=performance.now()+30000;
  while(__g.pbrState==='loading' && performance.now()<until)
    await new Promise(resolve=>setTimeout(resolve,50));
  if(__g.pbrState==='loading')__g.pbrState='error';
  await __prog(63,'Stromy a mestská zeleň');
  // Priprav aj druhy mimo štartovacej štvrte, bez ich vykresľovania.
  for(const variants of Object.values(__g.plots.veg.geos)){
    for(const geo of variants){
      geo.bark.computeBoundingSphere();
      geo.leaves.computeBoundingSphere();
    }
    await new Promise(resolve=>setTimeout(resolve,0));
  }
  await __g.warmup((p,label)=>__prog(p<=91?65:p<=93?68:p,label));
  window.__game = __g;
  window.__dbg = { physRay, CG, PDATA, THREE, Missile, Car, TrafficDriver, VEG_UNI, VEGT, TERR, ROAD_CLS, RaycastResult: CANNON.RaycastResult, inDistrict, PLAY_BORDER, INF, facStyle, FAC_U, MP, humanMesh, RemotePlayer, mpShotFx };
  __el('start').classList.add('loaded');
  __g.loadedUI=true;
  window.dispatchEvent(new Event('city-ready'));
  __el('loadEstimate').hidden=true;
  try{localStorage.setItem('city-load-v2',String(Math.round((performance.now()-(window.__lobbyPaused||0))/1000)));}catch{}
} catch (e) {
  console.error(e);
  const lt = document.getElementById('loadtxt');
  if (lt) lt.textContent = 'Chyba pri spúšťaní: ' + e.message;
  const sb = document.getElementById('startbtn');
  if (sb) sb.textContent = 'Chyba';
}
