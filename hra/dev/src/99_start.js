// =====================================================================
//  ŠTART
// =====================================================================
window.__booting = true;
const __el=id=>document.getElementById(id);
let progress=0;
const __prog=async (p,label)=>{
  progress=Math.max(progress,Math.min(100,Math.floor(p)));
  __el('loadbar').style.width=progress+'%';
  __el('loadpct').textContent=progress+' %';
  __el('loadlbl').textContent=label;
  await new Promise(resolve=>setTimeout(resolve,0));
};
try {
  await __prog(1,'Pripravujem postavy a mapu');
  await Promise.all([unpackPDATA(),loadVegTextures(),loadPeople().then(mountPeople),HANDS.load({night:true})]);
  await __prog(9, 'Grafika');
  const __g = new Game();
  await __g.boot(__prog);
  await __g.warmup(__prog);
  window.__game = __g;
  window.__dbg = { physRay, CG, PDATA, THREE, Missile, Car, TrafficDriver, VEG_UNI, VEGT, TERR, ROAD_CLS, RaycastResult: CANNON.RaycastResult };
  __el('start').classList.add('loaded');
  __g.loadedUI=true;
  window.dispatchEvent(new Event('city-ready'));
  setTimeout(()=>__g.loadPBR(),0);
} catch (e) {
  console.error(e);
  const lt = document.getElementById('loadtxt');
  if (lt) lt.textContent = 'Chyba pri spúšťaní: ' + e.message;
  const sb = document.getElementById('startbtn');
  if (sb) sb.textContent = 'Chyba';
}
