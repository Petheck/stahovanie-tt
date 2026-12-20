// HUD 3: detailné biele ikony predmetov, vzdialenosť cieľa v minimape, menu pauzy s kategóriami a mobil v ráme.
// ---------------------------------------------------------------- ikony predmetov
// Kreslíme vo väčšom priestore (320 × 160, stred 0,0) a výsledok kešujeme ako obrázok v 4-násobnom rozlíšení.
const ICON_HD = new Map();
function iconHDPaint(c, key) {
  const P = (pts) => { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); };
  const R = (x, y, w, h, r = 0) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const tone = (a) => { c.globalAlpha = a; };
  // „vyrezanie“ – tenké medzery medzi dielmi, cez ktoré presvitá pozadie
  const cut = (fn) => { c.save(); c.globalCompositeOperation = 'destination-out'; c.globalAlpha = 1; c.strokeStyle = '#000'; c.fillStyle = '#000'; fn(); c.restore(); };
  const L = (x1, y1, x2, y2, w = 2) => { c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
  c.lineJoin = 'round'; c.lineCap = 'round';
  if (key === 'pistol') {
    // rám a rukoväť (o tón tmavšie), záver navrchu
    tone(0.82);
    c.beginPath(); c.moveTo(-88, -24); c.lineTo(100, -24); c.lineTo(100, -10); c.lineTo(34, -10); c.lineTo(22, -4); c.lineTo(-30, -4);
    c.quadraticCurveTo(-38, 26, -46, 64); c.lineTo(-96, 64); c.quadraticCurveTo(-92, 30, -84, 2); c.quadraticCurveTo(-96, -6, -88, -24); c.closePath(); c.fill();
    // lúčik spúšte
    c.lineWidth = 7; c.strokeStyle = c.fillStyle; c.beginPath(); c.moveTo(-26, -6); c.quadraticCurveTo(-26, 22, 0, 22); c.quadraticCurveTo(16, 22, 18, -6); c.stroke();
    c.beginPath(); c.moveTo(-6, -6); c.lineTo(0, -6); c.quadraticCurveTo(-2, 6, -8, 13); c.lineTo(-11, 11); c.quadraticCurveTo(-6, 4, -6, -6); c.fill(); // spúšť
    tone(1);
    R(-94, -56, 198, 32, 4); // záver
    P([88, -60, 96, -60, 98, -56, 86, -56]); // mieridlo vpredu
    R(-90, -62, 14, 7, 2); // zadné mieridlo
    R(-92, 50, 48, 14, 3); // pätka zásobníka
    cut(() => {
      for (let i = 0; i < 7; i++) L(-86 + i * 5.5, -52, -86 + i * 5.5, -28, 2.2); // drážky na závere
      c.fillRect(-18, -54, 44, 9); // výhozné okienko
      L(-94, -24, 104, -24, 2.4); // spoj záveru a rámu
      L(40, -17, 96, -17, 1.6); // lišta
      L(-92, 50, -46, 50, 2); // pätka
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.beginPath(); c.arc(-82 + x * 9 - y * 1.5, 8 + y * 10, 1.6, 0, 7); c.fill(); } // zdrsnenie rukoväte
      c.beginPath(); c.arc(-4, -36, 3, 0, 7); c.fill(); // čap
    });
  } else if (key === 'rifle') {
    // pažba a predpažbie (drevo – tmavší tón)
    tone(0.74);
    c.beginPath(); c.moveTo(-82, -10); c.lineTo(-150, 6); c.lineTo(-152, 34); c.lineTo(-142, 36); c.lineTo(-80, 10); c.closePath(); c.fill();
    R(22, -14, 58, 20, 5); // spodné predpažbie
    R(22, -27, 56, 11, 4); // horné predpažbie s plynovou trubicou
    P([-58, 6, -40, 6, -46, 48, -64, 46]); // rukoväť
    tone(1);
    // telo zbrane s krytom
    c.beginPath(); c.moveTo(-84, -18); c.quadraticCurveTo(-80, -26, -60, -26); c.lineTo(20, -26); c.lineTo(22, 6); c.lineTo(-84, 8); c.closePath(); c.fill();
    R(78, -14, 64, 8, 2); // hlaveň
    R(80, -26, 40, 6, 2); // plynová trubica
    P([116, -34, 124, -34, 126, -6, 114, -6]); // predné mieridlo
    R(134, -17, 20, 13, 2); // úsťová brzda
    R(14, -33, 14, 8, 2); // zadné mieridlo
    // zakrivený zásobník
    c.beginPath(); c.moveTo(-10, 6); c.lineTo(16, 6); c.quadraticCurveTo(26, 36, 42, 60); c.lineTo(18, 70); c.quadraticCurveTo(2, 42, -10, 6); c.closePath(); c.fill();
    // lúčik
    c.lineWidth = 5; c.strokeStyle = c.fillStyle; c.beginPath(); c.moveTo(-40, 6); c.quadraticCurveTo(-38, 22, -22, 22); c.lineTo(-14, 8); c.stroke();
    P([-30, 6, -26, 6, -30, 16, -33, 16]);
    cut(() => {
      L(-84, -16, 20, -16, 2); // kryt / telo
      c.fillRect(-20, -14, 30, 6); // okienko na nábojnice
      L(-60, -6, -24, -6, 1.6); // páka poistky
      for (let i = 0; i < 3; i++) { c.beginPath(); c.roundRect(32 + i * 15, -9, 9, 4, 2); c.fill(); } // vetracie otvory
      L(-120, 8, -88, 0, 1.6); // spoj pažby
      for (let i = 0; i < 4; i++) L(2 + i * 6.5, 14 + i * 13, 22 + i * 7.5, 12 + i * 12, 1.6); // rebrá zásobníka
      L(138, -14, 138, -6, 1.8); L(144, -14, 144, -6, 1.8); // brzda
    });
  } else if (key === 'knife') {
    c.save(); c.rotate(-0.38);
    tone(0.78);
    // rukoväť s priehlbinami na prsty
    c.beginPath(); c.moveTo(-34, -14); c.lineTo(-118, -14); c.quadraticCurveTo(-134, -10, -132, 2); c.quadraticCurveTo(-134, 14, -118, 16);
    c.quadraticCurveTo(-106, 20, -98, 14); c.quadraticCurveTo(-90, 20, -80, 14); c.quadraticCurveTo(-70, 20, -60, 14); c.quadraticCurveTo(-48, 20, -34, 14); c.closePath(); c.fill();
    tone(1);
    R(-38, -26, 10, 52, 3); // záštita
    R(-138, -10, 10, 20, 4); // hlavica
    // čepeľ s „clip point“ hrotom
    c.beginPath(); c.moveTo(-28, -14); c.lineTo(78, -14); c.lineTo(132, -2); c.quadraticCurveTo(96, 18, 40, 18); c.lineTo(-28, 16); c.closePath(); c.fill();
    cut(() => {
      L(-18, 0, 74, 0, 2.2); // žliabok
      for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(-18 + i * 9, -14); c.lineTo(-13.5 + i * 9, -9); c.lineTo(-9 + i * 9, -14); c.fill(); } // pílka na chrbte
      for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(-110 + i * 26, 1, 2.4, 0, 7); c.fill(); } // nity
      L(78, -14, 128, -3, 1.5);
    });
    c.restore();
  } else if (key === 'vodka') {
    c.save(); c.scale(1.05, 1.05);
    tone(0.88);
    // fľaša: hrdlo, ramená, telo
    c.beginPath(); c.moveTo(-9, -58); c.lineTo(9, -58); c.lineTo(10, -36); c.quadraticCurveTo(26, -26, 27, -6); c.lineTo(27, 62); c.quadraticCurveTo(27, 72, 17, 72);
    c.lineTo(-17, 72); c.quadraticCurveTo(-27, 72, -27, 62); c.lineTo(-27, -6); c.quadraticCurveTo(-26, -26, -10, -36); c.closePath(); c.fill();
    tone(1);
    R(-11, -76, 22, 19, 3); // uzáver
    R(-24, 2, 48, 46, 3); // etiketa
    R(-15, -22, 30, 13, 6); // malá etiketa na ramenách
    cut(() => {
      for (let i = 0; i < 6; i++) L(-8 + i * 3.2, -73, -8 + i * 3.2, -60, 1.4); // drážky uzáveru
      L(-10, -57, 10, -57, 2);
      L(-16, 12, 16, 12, 3); // „nápis“
      L(-11, 21, 11, 21, 1.6); L(-14, 27, 14, 27, 1.6);
      c.beginPath(); c.arc(0, 38, 5, 0, 7); c.lineWidth = 1.6; c.stroke(); // pečať
      L(-22, 54, -22, 66, 3); // odlesk
    });
    c.restore();
  } else if (key === 'torch') {
    // svetelný kužeľ
    const gr = c.createLinearGradient(80, 0, 160, 0); gr.addColorStop(0, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.save(); c.fillStyle = gr; c.globalAlpha = 1; c.beginPath(); c.moveTo(84, -24); c.lineTo(160, -52); c.lineTo(160, 52); c.lineTo(84, 24); c.closePath(); c.fill(); c.restore();
    tone(1);
    R(-130, -13, 18, 26, 5); // zadné veko
    R(-114, -15, 116, 30, 4); // tubus
    c.beginPath(); c.moveTo(2, -15); c.lineTo(40, -15); c.lineTo(62, -26); c.lineTo(82, -26); c.lineTo(82, 26); c.lineTo(62, 26); c.lineTo(40, 15); c.lineTo(2, 15); c.closePath(); c.fill(); // hlava
    R(-46, -22, 22, 8, 3); // vypínač
    tone(0.85); R(84, -22, 6, 44, 2); // sklo
    tone(1);
    cut(() => {
      for (let i = 0; i < 9; i++) { L(-104 + i * 8, -15, -96 + i * 8, 15, 1.4); L(-96 + i * 8, -15, -104 + i * 8, 15, 1.4); } // vrúbkovanie
      L(-112, -15, -112, 15, 2); L(2, -15, 2, 15, 2.4); L(62, -26, 62, 26, 1.8);
      L(-128, -6, -116, -6, 1.6); L(-128, 6, -116, 6, 1.6); // očko na šnúrku
      for (let i = 0; i < 4; i++) L(46 + i * 4, -12 - i * 2, 46 + i * 4, 12 + i * 2, 1.2); // chladiace rebrá
    });
  } else if (key === 'fist') {
    c.save(); c.scale(1.1, 1.1);
    tone(0.84);
    c.beginPath(); c.moveTo(-40, 20); c.lineTo(40, 20); c.lineTo(34, 64); c.lineTo(-30, 64); c.closePath(); c.fill(); // zápästie
    tone(1);
    for (let i = 0; i < 4; i++) { R(-50 + i * 25, -46 + (i === 0 || i === 3 ? 6 : 0), 24, 46, 11); } // prsty – horné články
    for (let i = 0; i < 4; i++) R(-48 + i * 24, -8, 22, 30, 8); // zahnuté články
    c.beginPath(); c.moveTo(-58, -4); c.quadraticCurveTo(-62, 26, -36, 34); c.lineTo(20, 30); c.quadraticCurveTo(30, 20, 18, 12); c.lineTo(-36, 10); c.quadraticCurveTo(-44, 4, -46, -6); c.closePath(); c.fill(); // palec
    cut(() => {
      for (let i = 1; i < 4; i++) L(-50 + i * 25, -40, -50 + i * 25, 8, 2.6); // medzery medzi prstami
      L(-44, -8, 46, -8, 2);
      c.beginPath(); c.moveTo(-36, 10); c.lineTo(18, 12); c.quadraticCurveTo(30, 20, 20, 30); c.lineWidth = 2.6; c.stroke(); // obrys palca
      c.beginPath(); c.arc(-48, 20, 6, -1, 1); c.lineWidth = 1.6; c.stroke(); // necht
      for (let i = 0; i < 4; i++) L(-44 + i * 25, -18 + (i === 0 || i === 3 ? 4 : 0), -32 + i * 25, -18 + (i === 0 || i === 3 ? 4 : 0), 1.4); // záhyby na kĺboch
    });
    c.restore();
  } else return false;
  return true;
}
function drawItemIconHD(ctx, key, x, y, s, col) {
  const id = key + col;
  let cv = ICON_HD.get(id);
  if (cv === undefined) {
    cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
    const c = cv.getContext('2d'); c.translate(512, 256); c.scale(3.2, 3.2); c.fillStyle = col; c.strokeStyle = col;
    if (!iconHDPaint(c, key)) cv = null;
    ICON_HD.set(id, cv);
  }
  if (!cv) return false;
  // pôvodná ikona mala šírku ~64 jednotiek → 320 jednotiek návrhu = 64·s pixelov
  const w = 64 * s, h = 32 * s;
  ctx.save(); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(cv, x - w / 2, y - h / 2, w, h); ctx.restore();
  return true;
}

// ---------------------------------------------------------------- vzdialenosť cieľa priamo v minimape
{
  const fmt = (d) => d > 1000 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(d) + ' m';
  const _ur = Game.prototype.updateRoute;
  Game.prototype.updateRoute = function (force) {
    _ur.call(this, force);
    const el = document.getElementById('mmdist'); if (!el) return;
    const w = this.waypoint;
    let t = '';
    if (w) { const fp = this.focusPos; t = fmt(Math.hypot(w.x - this.world.absX(fp.x), w.z - this.world.absZ(fp.z))); }
    if (el.textContent !== t) el.textContent = t;
  };
  const _cw = Game.prototype.clearWaypoint;
  Game.prototype.clearWaypoint = function () { _cw.call(this); const el = document.getElementById('mmdist'); if (el) el.textContent = ''; };
}

// ---------------------------------------------------------------- menu pauzy (Esc)
function pauseMenuInit(g) {
  const root = document.getElementById('pause'); if (!root || root.dataset.ready) return; root.dataset.ready = '1';
  const tabs = [...root.querySelectorAll('.pmTabs button')], panes = [...root.querySelectorAll('[data-pane]')];
  // ovládanie: rovnaké tabuľky ako v okne H
  const help = document.querySelector('#help .cols'), dst = root.querySelector('[data-pane="ovladanie"]');
  if (help && dst) dst.appendChild(help.cloneNode(true));
  let cur = 0;
  const show = (i) => {
    cur = (i + tabs.length) % tabs.length;
    tabs.forEach((b, k) => b.classList.toggle('on', k === cur));
    panes.forEach((p) => p.classList.toggle('on', p.dataset.pane === tabs[cur].dataset.tab));
    const body = root.querySelector('.pmBody'); if (body) body.scrollTop = 0;
  };
  tabs.forEach((b, k) => b.onclick = () => { show(k); g.audio?.click?.(); });
  show(0);
  const $ = (id) => document.getElementById(id);
  const act = { pmAudio: () => show(tabs.findIndex(b => b.dataset.tab === 'zvuk')), pmMap: () => g.toggleMap(true), pmPhone: () => { if (g.phone && !g.player.dead) { root.classList.add('hidden'); g.paused = false; g.phone.open(); } },
    btnHelp: () => show(tabs.findIndex((b) => b.dataset.tab === 'ovladanie')), pmClear: () => { g.clearWaypoint(); info(); } };
  for (const k in act) { const b = $(k); if (b) b.onclick = act[k]; }
  const pad = (n) => String(n).padStart(2, '0');
  const W = { clear: 'Jasno', partly: 'Polooblačno', overcast: 'Zamračené', rain: 'Dážď', fog: 'Hmla' };
  function info() {
    const p = g.player, ph = g.phone, h = (g.settings.timeH ?? 13), hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60);
    const st = document.getElementById('street')?.textContent || '—';
    const rows = [
      ['Zdravie', Math.round(p.health) + ' %'],
      ['Počasie', W[g.settings.weather] || 'Jasno'],
      ['Poloha', st]
    ];
    const tb = $('pmStats'); if (tb) tb.innerHTML = rows.map((r) => '<div><span>' + r[0] + '</span><b>' + r[1] + '</b></div>').join('');
    const wp = g.waypoint, wt = $('pmWp'); if (wt) wt.textContent = wp ? (wp.label || 'Vlastný cieľ') + ' · ' + ($('mmdist')?.textContent || '') : 'Žiadny cieľ nie je nastavený.';
  }
  let shownAt = 0;
  new MutationObserver(() => { if (!root.classList.contains('hidden')) { shownAt = performance.now(); info(); } }).observe(root, { attributes: true, attributeFilter: ['class'] });
  setInterval(() => { if (!root.classList.contains('hidden')) info(); }, 1000);
  // Esc otvára aj zatvára menu jedným stlačením. Prehliadač nedovolí zamknúť myš priamo z klávesy Esc,
  // preto sa hra po zatvorení hneď rozbehne a myš sa zamkne pri najbližšom kliknutí alebo klávese.
  const openMenu = () => { g.paused = true; g.audio.setVolume(0); root.classList.remove('hidden'); };
  const closeMenu = () => {
    root.classList.add('hidden'); g.paused = false; g.audio.setVolume(g.settings.volume);
    g.input.keys.clear(); g.input.lock();
    setTimeout(() => { if (g.started && !g.input.locked && !g.paused && !g.overlay) g.hud.message('Klikni myšou a môžeš sa znova rozhliadať', 3); }, 250);
  };
  const relock = (e) => {
    if (!g.started || g.input.locked || g.paused || g.overlay || g.player?.dead || !root.classList.contains('hidden')) return;
    if (e.type === 'keydown' && (e.code === 'Escape' || e.code === 'KeyC')) return;
    if (e.type === 'mousedown' && e.target.closest && e.target.closest('#phone,#bigmap,#help,#pause,button,input,select')) return;
    g.input.lock();
  };
  window.addEventListener('mousedown', relock, true);
  window.addEventListener('keydown', relock, true);
  window.addEventListener('keydown', (e) => {
    if (!g.started || g.overlay || g.player?.dead) return;
    const open = !root.classList.contains('hidden');
    if (e.code === 'Escape' && !e.repeat) {
      if (open) { if (performance.now() - shownAt > 250) { e.preventDefault(); closeMenu(); } }
      else if (!g.input.locked) { e.preventDefault(); openMenu(); }
      return;
    }
    if (!open || e.target?.matches?.('input[type=range],select')) return;
    if (e.code === 'ArrowRight' || e.code === 'KeyE') { e.preventDefault(); show(cur + 1); }
    else if (e.code === 'ArrowLeft' || e.code === 'KeyQ') { e.preventDefault(); show(cur - 1); }
    else if (e.code === 'Enter' && e.target !== $('btnLeave') && performance.now() - shownAt > 250) { e.preventDefault(); closeMenu(); }
  });
  const res = $('btnResume'); if (res) res.onclick = closeMenu;
}
window.addEventListener('city-ready', () => { try { if (window.__game) pauseMenuInit(window.__game); } catch (e) { console.warn('menu pauzy', e); } });

// ---------------------------------------------------------------- mobil: rám telefónu, stavový riadok, čiernobiely vzhľad
{
  const _render = CityPhone.prototype.render;
  CityPhone.prototype.render = function (section = 'home', notice = '') {
    _render.call(this, section, notice);
    const el = this.el, head = el.querySelector('header');
    if (head) head.remove();
    const inner = el.innerHTML;
    const bars = '<i class="sig"><s></s><s></s><s></s><s></s></i><i class="bat"><s></s></i>';
    el.innerHTML = '<div class="island"></div><div class="scr"><div class="sb"><span></span><span>' + bars + '</span></div>' + inner + '<div class="homebar"></div></div>';
  };
}

// ---------------------------------------------------------------- nesmrteľnosť (N) a návrat po smrti
Game.prototype.setGod = function (on) {
  this.god = !!on;
  const el = document.getElementById('godmode');
  if (el) { el.classList.toggle('on', this.god); el.firstElementChild.textContent = this.god ? 'Nesmrteľný' : 'Smrteľný'; el.lastElementChild.textContent = 'N · ' + (this.god ? 'vypnúť nesmrteľnosť' : 'nesmrteľnosť'); }
  this.hud.message(this.god ? 'Nesmrteľnosť zapnutá' : 'Nesmrteľnosť vypnutá', 1.5);
  this.audio.ui(this.god ? 880 : 520, 0.08, 'sine', 0.06);
};
const RESPAWN_RADIUS = 25; // metre od miesta smrti
const _rsA = new THREE.Vector3(), _rsB = new THREE.Vector3();
function respawnSpot(g, ax, az) {
  const C = g.city, v = new THREE.Vector3();
  const ok = (x, z) => inDistrict(x, z) && C.outside(x, z, v) <= 0 && !C.occupied(x, z, 0.8) && Math.abs(TERR.h(x, z)) < 0.25 &&
    !g.vehicles.some((c) => Math.hypot(g.world.absX(c.body.position.x) - x, g.world.absZ(c.body.position.z) - z) < 4) &&
    !physRay(_rsA.set(g.world.localX(x), 8, g.world.localZ(z)), _rsB.set(g.world.localX(x), 0.05, g.world.localZ(z)), CG.STATIC | CG.VEHICLE | CG.PROP); // nič nad hlavou ani pod nohami
  for (let i = 0; i < 80; i++) {
    const a = Math.random() * Math.PI * 2, r = RESPAWN_RADIUS * Math.sqrt(Math.random()), x = ax + Math.cos(a) * r, z = az + Math.sin(a) * r;
    if (ok(x, z)) return [x, z];
  }
  if (ok(ax, az)) return [ax, az];
  // Ak je celý okruh zastavaný, zostaň nad povrchom v mieste smrti.
  if (!inDistrict(ax, az)) return null;
  const x = g.world.localX(ax), z = g.world.localZ(az);
  const surface = physRay(_rsA.set(x, 300, z), _rsB.set(x, -10, z), MASK_SHOT);
  return [ax, az, surface ? surface.point.y : TERR.h(ax, az)];
}
