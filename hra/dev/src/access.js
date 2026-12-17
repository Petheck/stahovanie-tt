// Formulár funguje už pri sťahovaní herného modulu.
(()=>{
  const el=id=>document.getElementById(id);
  const host=window.cityAccount=JSON.parse(decodeURIComponent(document.querySelector('meta[name="city-room"]')?.content||'null'));
  const form=el('access'), nick=el('nick'), pass=el('pass'), start=el('startbtn'), error=el('accessError');
  try{
    const seconds=Number(localStorage.getItem('city-load-v2'));
    if(seconds>0 && seconds<600)el('loadEstimate').textContent='Odhad podľa posledného štartu · približne '+(5*Math.ceil(seconds/5))+' s';
  }catch{}
  function refresh(){
    form.hidden=!!host?.user;
    el('credentials').hidden=!host||!!host.user;
    el('identity').hidden=!host?.user;
    start.hidden=!!host&&!host.user;
    start.disabled=start.hidden||!window.__game?.loadedUI;
    start.textContent=start.disabled?'Načítavam mesto…':'Vstúpiť do mesta  →';
    if(host?.user){
      nick.value=host.user;
      el('accountName').textContent=host.user;
      el('accountInfo').textContent=host.created?'Účet vytvorený. Zapamätaj si heslo.':
        host.save?'Peňaženka · '+host.save.wallet+' €   /   Hotové zákazky · '+host.save.done:'Vyber si postavu na prvú jazdu.';
    }
  }
  window.addEventListener('city-ready',refresh);
  refresh();
  form.onsubmit=async e=>{
    e.preventDefault();
    if(!host){start.click();return;}
    if(host.user||el('enter').disabled)return;
    const name=nick.value.trim();
    if(!/^[a-zA-Z0-9_-]{3,16}$/.test(name)){
      error.textContent='Použi 3 až 16 znakov bez diakritiky. Môžeš pridať čísla, pomlčku alebo podčiarkovník.';nick.focus();return;
    }
    if(pass.value.length<10){error.textContent='Heslo musí mať aspoň 10 znakov.';pass.focus();return;}
    el('enter').disabled=true;error.textContent='Overujem účet…';
    try{
      const r=await fetch('/enter',{method:'POST',body:new URLSearchParams({name,pass:pass.value})});
      if(!r.ok){error.textContent=(await r.text())||'Prihlásenie sa nepodarilo.';return;}
      Object.assign(host,await r.json());
      pass.value='';error.textContent='';
      refresh();
      window.dispatchEvent(new Event('city-login'));
    }catch{error.textContent='Server neodpovedá. Skús to znova.';}
    finally{el('enter').disabled=false;}
  };
  el('leave').onclick=async()=>{
    try{
      const r=await fetch('/logout',{method:'POST',headers:{Accept:'application/json'}});
      if(!r.ok)throw Error();
      location.reload();
    }catch{error.textContent='Odhlásenie zlyhalo. Skús to znova.';}
  };
})();
