// Úvod: prezývka a výber postavy. Funguje už počas sťahovania a načítavania mesta.
// Kým hráč píše alebo vyberá postavu, načítavanie počká na najbližšom predele (lobbyCalm),
// aby úvod nesekal. Ťažké kroky pokračujú, keď je hráč chvíľu nečinný.
(()=>{
  const el=id=>document.getElementById(id);
  window.cityAccount=JSON.parse(decodeURIComponent(document.querySelector('meta[name="city-room"]')?.content||'null'));
  const form=el('access'), nick=el('nick'), start=el('startbtn'), lobby=document.querySelector('#start .lobby');
  try{
    nick.value=localStorage.getItem('piescany-nick')||'';
    const seconds=Number(localStorage.getItem('city-load-v2'));
    if(seconds>0 && seconds<600)el('loadEstimate').textContent='Odhad podľa posledného štartu · približne '+(5*Math.ceil(seconds/5))+' s';
  }catch{}
  // aktivita v úvode: písanie, klik, ťuknutie
  let busyUntil=0;
  const touch=()=>{busyUntil=performance.now()+1400;};
  for(const ev of ['keydown','input','pointerdown','wheel'])lobby.addEventListener(ev,touch,{passive:true,capture:true});
  window.lobbyCalm=async()=>{
    while(!window.__game?.started && performance.now()<busyUntil)await new Promise(r=>setTimeout(r,120));
  };
  nick.addEventListener('input',()=>{try{localStorage.setItem('piescany-nick',nick.value.trim());}catch{}});
  function refresh(){
    start.disabled=!window.__game?.loadedUI;
    start.textContent=start.disabled?'Načítavam mesto…':'Vstúpiť do mesta  →';
  }
  window.addEventListener('city-ready',refresh);
  refresh();
  form.onsubmit=e=>{
    e.preventDefault();
    nick.blur();busyUntil=0;
    if(!start.disabled)start.click();
  };
})();
