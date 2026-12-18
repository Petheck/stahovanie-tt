// =====================================================================
//  ŠTART
// =====================================================================
window.__booting = true;
// načítavacia obrazovka: každé percento sa zobrazí samostatne (po jednom za snímku), čiara pod ním sa posúva s ním
const LOADUI = { target: 0, shown: 0, labels: [], lbl: '' };
const __el = (id) => document.getElementById(id);
const __showPct = (v) => { const b = __el('loadbar'), t = __el('loadpct'); if (b) b.style.width = v + '%'; if (t) t.textContent = v + ' %'; };
__showPct(0);
// popis fázy sa mení spolu so zobrazeným číslom (nepredbieha ho)
const __showLbl = () => { let t = ''; for (const [p, l] of LOADUI.labels) if (p <= LOADUI.shown) t = l; if (t && t !== LOADUI.lbl) { LOADUI.lbl = t; const el = __el('loadlbl'); if (el) el.textContent = t; } };
(function tick() {
  if (LOADUI.shown < Math.floor(LOADUI.target)) { LOADUI.shown++; __showPct(LOADUI.shown); __showLbl(); }
  if (LOADUI.shown < 100) requestAnimationFrame(tick);
})();
// časové značky fáz načítania (pre testy výkonu: window.__loadMarks)
const __mark = (n) => (window.__loadMarks || (window.__loadMarks = [])).push([Math.round(performance.now()), n]);
const __prog = async (p, label) => {
  __mark(p + ' ' + (label || ''));
  LOADUI.target = Math.max(LOADUI.target, Math.min(100, p));
  if (label && (!LOADUI.labels.length || LOADUI.labels[LOADUI.labels.length - 1][1] !== label)) LOADUI.labels.push([Math.floor(LOADUI.target), label]);
  __showLbl();
  // nechať prehliadač vykresliť snímku (ďalšie percento) – aj keď je karta na pozadí
  await new Promise((r) => { let done = false; const f = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 40); });
};
// počkať, kým počítadlo dôjde postupne až na 100 %
const __waitPct = () => new Promise((r) => { const w = () => { if (document.hidden) { LOADUI.shown = 100; __showPct(100); __showLbl(); } if (LOADUI.shown >= 100) r(); else setTimeout(w, 30); }; w(); });
// hra je načítaná: správa, prezývka a tlačidlo na vstup
const __showReady = (g) => {
  mountPeople();
  const st = __el('start'); if (st) st.classList.add('loaded');
  const l = __el('loadlbl'); if (l) l.textContent = 'Načítanie dokončené';
  const b = __el('startbtn'); if (b) { b.textContent = 'VSTÚPIŤ DO HRY'; b.classList.add('ready'); }
  const n = __el('nick'); if (n) { try { n.focus({ preventScroll: true }); } catch (e) { n.focus(); } }
  if (g) g.loadedUI = true;
};
try {
  await __prog(1, 'Mapové dáta');
  await unpackPDATA();
  await __prog(6, 'Textúry vegetácie a rúk');
  await Promise.all([loadVegTextures(),loadPeople(),HANDS.load({night:true})]);
  await __prog(9, 'Grafika');
  const __g = new Game();
  await __g.boot(__prog);
  await __g.warmup(__prog);
  window.__game = __g;
  window.__dbg = { physRay, CG, PDATA, THREE, Missile, Car, TrafficDriver, VEG_UNI, VEGT, TERR, ROAD_CLS, RaycastResult: CANNON.RaycastResult };
  await __waitPct();
  __showReady(__g);
} catch (e) {
  console.error(e);
  const lt = document.getElementById('loadtxt');
  if (lt) lt.textContent = 'Chyba pri spúšťaní: ' + e.message;
  const sb = document.getElementById('startbtn');
  if (sb) sb.textContent = 'Chyba';
}
