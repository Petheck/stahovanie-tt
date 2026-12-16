// =====================================================================
//  ŠTART
// =====================================================================
window.__booting = true;
const __prog = async (p, label) => {
  const b = document.getElementById('loadbar'), t = document.getElementById('loadpct'), l = document.getElementById('loadlbl');
  if (b) b.style.width = p + '%'; if (t) t.textContent = Math.round(p) + ' %'; if (l && label) l.textContent = label;
  await new Promise((r) => setTimeout(r, 16));
};
try {
  await __prog(1, 'Mapové dáta');
  await unpackPDATA();
  await __prog(6, 'Textúry vegetácie');
  await loadVegTextures();
  await __prog(9, 'Grafika');
  const __g = new Game();
  await __g.boot(__prog);
  await __g.warmup(__prog);
  window.__game = __g;
  window.__dbg = { physRay, CG, PDATA, THREE, Missile, Car, TrafficDriver, VEG_UNI, VEGT, TERR, ROAD_CLS, RaycastResult: CANNON.RaycastResult };
} catch (e) {
  console.error(e);
  const lt = document.getElementById('loadtxt');
  if (lt) lt.textContent = 'Chyba pri spúšťaní: ' + e.message;
  const sb = document.getElementById('startbtn');
  if (sb) sb.textContent = 'Chyba';
}
