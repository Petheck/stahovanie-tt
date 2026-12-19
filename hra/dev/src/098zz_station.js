// =====================================================================
//  STANICA PIEŠŤANY – železničná a autobusová stanica s blízkym okolím,
//  modelované podľa fotiek z miesta (hra/referencie/stanica/foto_01–18).
//  Generické budovy na ich mieste sa nekreslia (City.heroSkip), nahrádza ich
//  podrobný model: výpravná budova, nástupištia s prístreškami, koľaje,
//  trakčné vedenie, vlak, autobusové nástupištia, pergola, kiosk, park s fontánou.
//  Rámce: s = pozdĺž budovy/koľají, d = kolmo (k ulici), y = výška; všetko v metroch.
// =====================================================================
const STN_DEF = {
  // výpravná budova: s od južného rohu, d od steny pri koľajisku smerom k ulici
  A: { o: [-3490.3, -265], u: [0.97676, 0.21430] },
  // autobusová stanica: s pozdĺž prístreškov (0 = južný koniec), d na východ
  B: { o: [-3407.8, -208], u: [0.98645, 0.16405] },
  // generické budovy nahradené modelom [index, x, z] (kontrola polohy – dáta sa nemenia)
  skip: [[9698, -3392.55, -165], [9699, -3397.95, -166], [9856, -3458.5, -250], [9857, -3418, -233], [9704, -3385.5, -199], [9705, -3382, -214], [9701, -3427, -175.5], [9700, -3428, -172]],
  // chybná výška v dátach (19 m) – nízka skladová budova pri koľajisku
  fix: [[9867, -3561.5, -279, 6.0]],
  // farba fasády podľa fotiek (žltá prízemná budova pri AS – foto 02, 03)
  color: [[9706, -3375.5, -226, 0xce8600]],
  beds: [[7.66,42.5,2.85,.49],[12.25,42.5,1.95,.42],[25.8,45.9,6.2,1.08],[27.5,39.8,2.3,.96]],
  rail: 0.40, // temeno koľajnice
  plat: 0.80, // úroveň nástupíšť
};
function stnFrame(F) {
  const u = F.u, v = [-u[1], u[0]];
  return { o: F.o, u, v, ang: -Math.atan2(u[1], u[0]), W: (s, d) => [F.o[0] + s * u[0] + d * v[0], F.o[1] + s * u[1] + d * v[1]], L: (x, z) => { const rx = x - F.o[0], rz = z - F.o[1]; return [rx * u[0] + rz * u[1], rx * v[0] + rz * v[1]]; } };
}
// ---------------------------------------------------------------- generické budovy: nekresliť, nestrieľať do nich, nezrútiť
{
  const _fix = City.prototype.fixRoofs;
  City.prototype.fixRoofs = function () {
    this.heroSkip = new Set();
    const at = (i, x, z) => i < this.n && Math.abs(this.bx[i] - x) < 3 && Math.abs(this.bz[i] - z) < 3;
    for (const [i, x, z] of STN_DEF.skip) if (at(i, x, z)) { this.heroSkip.add(i); this.maxHp[i] = this.hp[i] = 1e9; }
    for (const [i, x, z, h] of STN_DEF.fix) if (at(i, x, z)) { this.bh[i] = h; this.colH[i] = this.curH[i] = h + this.rh[i] * 0.5; }
    if (this._fc) for (const [i, x, z, c] of STN_DEF.color) if (at(i, x, z)) this._fc[i] = c;
    return _fix.call(this);
  };
  const _br = City.prototype.buildRects;
  City.prototype.buildRects = function () { const r = _br.call(this); if (this.heroSkip) for (const i of this.heroSkip) this.rCnt[i] = 0; return r; };
  const _b1 = City.prototype.buildOne;
  City.prototype.buildOne = function (G, i) { if (this.heroSkip && this.heroSkip.has(i)) return; return _b1.call(this, G, i); };
  const _fb = FacadeDetail.prototype.building;
  FacadeDetail.prototype.building = function (i) { const c = this.city; if (c.heroSkip && c.heroSkip.has(i)) return false; return _fb.call(this, i); };
  // tabule obchodov sa na nahradené budovy nevešajú (dočasne ich vyradí cls 4)
  const _ss = Infra.prototype.buildShopSigns;
  Infra.prototype.buildShopSigns = function () {
    const c = this.city, keep = []; if (c.heroSkip) for (const i of c.heroSkip) { keep.push([i, c.cls[i]]); c.cls[i] = 4; }
    try { return _ss.call(this); } finally { for (const [i, k] of keep) c.cls[i] = k; }
  };
}
// ---------------------------------------------------------------- textúry
const STN_TEX = {};
function stnTextures() {
  if (STN_TEX.tile) return STN_TEX;
  const rnd = mulberry(77);
  const cv = (size, draw, opt) => canvasTex(size, draw, opt);
  // dlažba nástupíšť 30×30 cm (8×8 = 2,4 m), teplá oranžovohnedá so škvrnami
  STN_TEX.tile = cv(512, (g, s) => {
    const n = 8, w = s / n; g.fillStyle = '#8d8478'; g.fillRect(0, 0, s, s);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const k = 0.86 + rnd() * 0.2; g.fillStyle = `rgb(${Math.round(196 * k)},${Math.round(128 * k)},${Math.round(84 * k)})`; g.fillRect(x * w + 1.5, y * w + 1.5, w - 3, w - 3);
      for (let q = 0; q < 26; q++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '60,40,30' : '230,190,150'},${0.05 + rnd() * 0.12})`; const r = 1 + rnd() * 5; g.beginPath(); g.arc(x * w + rnd() * w, y * w + rnd() * w, r, 0, 7); g.fill(); }
    }
    for (let q = 0; q < 50; q++) { g.fillStyle = `rgba(40,30,25,${0.03 + rnd() * 0.06})`; g.beginPath(); g.arc(rnd() * s, rnd() * s, 4 + rnd() * 22, 0, 7); g.fill(); }
  });
  // zámková dlažba (sivá, „kosť“) – 2 m
  STN_TEX.paver = cv(512, (g, s) => {
    g.fillStyle = '#6d6c69'; g.fillRect(0, 0, s, s);
    const W = s / 10, H = s / 5;
    for (let r = 0; r < 5; r++) for (let c = -1; c < 11; c++) {
      const x = c * W + (r % 2) * W / 2, y = r * H, k = 0.8 + rnd() * 0.3, v = Math.round(150 * k);
      g.fillStyle = `rgb(${v},${v - 2},${v - 6})`;
      g.beginPath(); g.moveTo(x + 2, y + 2); g.lineTo(x + W - 2, y + 2); g.lineTo(x + W - 2, y + H * 0.35); g.lineTo(x + W * 0.8, y + H * 0.5); g.lineTo(x + W - 2, y + H * 0.65); g.lineTo(x + W - 2, y + H - 2); g.lineTo(x + 2, y + H - 2); g.lineTo(x + 2, y + H * 0.65); g.lineTo(x + W * 0.2, y + H * 0.5); g.lineTo(x + 2, y + H * 0.35); g.closePath(); g.fill();
      for (let q = 0; q < 6; q++) { g.fillStyle = `rgba(0,0,0,${0.04 + rnd() * 0.08})`; g.fillRect(x + rnd() * W, y + rnd() * H, 2 + rnd() * 5, 2 + rnd() * 5); }
    }
  });
  // štvorcová dlažba predstaničného priestoru 40 cm (sivá) – 3,2 m
  STN_TEX.square = cv(512, (g, s) => {
    const n = 8, w = s / n; g.fillStyle = '#5d5c5a'; g.fillRect(0, 0, s, s);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = 0.84 + rnd() * 0.22, v = Math.round(168 * k); g.fillStyle = `rgb(${v},${v},${v - 3})`; g.fillRect(x * w + 1.5, y * w + 1.5, w - 3, w - 3);
      for (let q = 0; q < 14; q++) { g.fillStyle = `rgba(0,0,0,${0.03 + rnd() * 0.07})`; g.beginPath(); g.arc(x * w + rnd() * w, y * w + rnd() * w, 1 + rnd() * 4, 0, 7); g.fill(); } }
  });
  // hmatové pásy: ryhy (smer) a výstupky (pozor) – 0,6 m
  STN_TEX.tactile = cv(256, (g, s) => {
    g.fillStyle = '#9a9894'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 8; i++) { g.fillStyle = '#c9c7c2'; g.fillRect(i * s / 8 + 4, 0, s / 16, s); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(i * s / 8 + 4 + s / 16, 0, 3, s); }
  });
  STN_TEX.dots = cv(256, (g, s) => {
    g.fillStyle = '#a8a6a2'; g.fillRect(0, 0, s, s);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const cx = (x + 0.5) * s / 8, cy = (y + 0.5) * s / 8; g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc(cx + 2, cy + 2, 9, 0, 7); g.fill(); g.fillStyle = '#d6d4cf'; g.beginPath(); g.arc(cx, cy, 9, 0, 7); g.fill(); }
  });
  // štrkové lôžko – 2 m
  STN_TEX.ballast = cv(512, (g, s) => {
    g.fillStyle = '#5b544c'; g.fillRect(0, 0, s, s);
    for (let q = 0; q < 9000; q++) { const k = rnd(), v = Math.round(70 + rnd() * 90); g.fillStyle = k < 0.3 ? `rgb(${v + 20},${v + 5},${v - 10})` : `rgb(${v},${v - 3},${v - 8})`; const r = 2 + rnd() * 4; g.beginPath(); g.ellipse(rnd() * s, rnd() * s, r, r * (0.6 + rnd() * 0.4), rnd() * 3, 0, 7); g.fill(); }
    for (let q = 0; q < 60; q++) { g.fillStyle = `rgba(60,35,20,${0.08 + rnd() * 0.1})`; g.beginPath(); g.arc(rnd() * s, rnd() * s, 10 + rnd() * 40, 0, 7); g.fill(); }
  });
  // mreža / kosoštvorcové priečky okien (sklo s priečkami)
  STN_TEX.lattice = cv(256, (g, s) => {
    const gr = g.createLinearGradient(0, 0, s, s); gr.addColorStop(0, '#26323a'); gr.addColorStop(1, '#141b20'); g.fillStyle = gr; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#b9b5ac'; g.lineWidth = 5; const p = s / 4;
    for (let k = -4; k <= 8; k++) { g.beginPath(); g.moveTo(k * p, 0); g.lineTo(k * p + s, s); g.stroke(); g.beginPath(); g.moveTo(k * p, s); g.lineTo(k * p + s, 0); g.stroke(); }
  });
  // polykarbonát (svetlé, jemne rebrované)
  STN_TEX.poly = cv(256, (g, s) => {
    g.fillStyle = '#e4e8ea'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < s; i += 8) { g.fillStyle = 'rgba(120,130,140,.18)'; g.fillRect(i, 0, 2, s); }
    for (let q = 0; q < 120; q++) { g.fillStyle = `rgba(90,85,70,${rnd() * 0.08})`; g.beginPath(); g.arc(rnd() * s, rnd() * s, 2 + rnd() * 12, 0, 7); g.fill(); }
  });
  // obklad (sivé panely 1,5 m so špárou)
  STN_TEX.panel = cv(256, (g, s) => { g.fillStyle = '#d0d2d2'; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(40,40,40,.55)'; g.fillRect(0, 0, s, 3); g.fillRect(0, 0, 3, s); for (let q = 0; q < 40; q++) { g.fillStyle = `rgba(80,80,80,${rnd() * 0.06})`; g.fillRect(rnd() * s, rnd() * s, 30, 4); } });
  // betón (svetlý, škvrny)
  STN_TEX.concrete = cv(256, (g, s) => { g.fillStyle = '#b8b6b0'; g.fillRect(0, 0, s, s); for (let q = 0; q < 900; q++) { const v = Math.round(150 + rnd() * 60); g.fillStyle = `rgba(${v},${v},${v - 4},.35)`; g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 3, 1 + rnd() * 3); } for (let q = 0; q < 30; q++) { g.fillStyle = `rgba(70,70,60,${rnd() * 0.07})`; g.beginPath(); g.arc(rnd() * s, rnd() * s, 6 + rnd() * 26, 0, 7); g.fill(); } });
  // svetelná škvrna žiarivky (obdĺžnik)
  STN_TEX.pool = cv(128, (g, s) => { const id = g.createImageData(s, s); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const u = Math.abs(x / (s - 1) * 2 - 1), v = Math.abs(y / (s - 1) * 2 - 1), a = Math.pow(Math.max(0, 1 - u), 1.6) * Math.pow(Math.max(0, 1 - v * v), 1.3); const k = (y * s + x) * 4; id.data[k] = id.data[k + 1] = id.data[k + 2] = 255; id.data[k + 3] = Math.round(a * 255); } g.putImageData(id, 0, 0); }, { repeat: false });
  STN_TEX.signs = stnSignAtlas();
  return STN_TEX;
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// nápisy: atlas 2048×1024, oblasti v STN_SIGN (u0, v0, u1, v1 v pixeloch)
const STN_SIGN = {};
function stnSignAtlas() {
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  const reg = (k, x, y, w, h) => { STN_SIGN[k] = [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H]; };
  // modrá tabuľa názvu stanice (budova): znak + PIEŠŤANY
  g.fillStyle = '#1f4f9e'; g.fillRect(0, 0, 1024, 200); g.fillStyle = '#e9eef6'; g.fillRect(6, 6, 1012, 4); g.fillRect(6, 190, 1012, 4);
  g.strokeStyle = '#fff'; g.lineWidth = 12; g.beginPath(); g.arc(120, 100, 54, Math.PI * 0.15, Math.PI * 1.85); g.stroke(); g.beginPath(); g.moveTo(70, 100); g.lineTo(190, 100); g.stroke(); g.beginPath(); g.moveTo(96, 70); g.lineTo(178, 70); g.moveTo(96, 130); g.lineTo(178, 130); g.lineWidth = 7; g.stroke();
  g.fillStyle = '#fff'; g.font = 'bold 128px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PIEŠŤANY', 600, 106, 760); reg('name', 0, 0, 1024, 200);
  // malá tabuľa nástupišťa (biela s modrým textom)
  g.fillStyle = '#f4f6f8'; g.fillRect(1024, 0, 1024, 160); g.fillStyle = '#1f4f9e'; g.fillRect(1024, 0, 1024, 14); g.fillRect(1024, 146, 1024, 14); g.font = 'bold 104px Arial'; g.fillText('PIEŠŤANY', 1536, 84, 900); reg('plat', 1024, 0, 1024, 160);
  // nápis na prístrešku AS (biele písmená na priehľadnom pozadí)
  g.fillStyle = '#ffffff'; g.font = 'bold 150px Arial'; g.fillText('PIEŠŤANY', 512, 330, 980); reg('as', 0, 240, 1024, 180);
  // pergola: AS PIEŠŤANY (veľké biele písmená)
  g.font = 'bold 160px Arial'; g.fillText('AS PIEŠŤANY', 1536, 330, 1000); reg('asp', 1024, 240, 1024, 180);
  // WC piktogram (modrý štvorec)
  g.fillStyle = '#2257a6'; g.fillRect(0, 440, 300, 120); g.fillStyle = '#fff'; g.font = 'bold 70px Arial'; g.fillText('WC', 80, 502); g.beginPath(); g.arc(190, 470, 12, 0, 7); g.fill(); g.fillRect(180, 486, 20, 50); g.beginPath(); g.arc(250, 470, 12, 0, 7); g.fill(); g.beginPath(); g.moveTo(250, 484); g.lineTo(268, 536); g.lineTo(232, 536); g.fill(); reg('wc', 0, 440, 300, 120);
  // informačný panel odchodov (LED, tmavý)
  const board = (x, y, tr) => { g.fillStyle = '#101418'; g.fillRect(x, y, 480, 120); g.fillStyle = '#ffb02e'; g.font = 'bold 30px Arial'; g.textAlign = 'left'; g.fillText('Os 3207  Leopoldov  16:42', x + 18, y + 36, 380); g.fillText('R 615   Žilina  17:05', x + 18, y + 82, 380); g.fillStyle = '#fff'; g.fillRect(x + 410, y + 14, 58, 92); g.fillStyle = '#101418'; g.font = 'bold 80px Arial'; g.textAlign = 'center'; g.fillText(tr, x + 439, y + 62); g.textAlign = 'center'; };
  board(320, 440, '3'); reg('board3', 320, 440, 480, 120); board(820, 440, '1'); reg('board1', 820, 440, 480, 120); board(1320, 440, '5'); reg('board5', 1320, 440, 480, 120);
  // čísla stanovíšť AS 1–12 (biela číslica na modrom)
  for (let k = 1; k <= 12; k++) { const x = (k - 1) * 128, y = 600; g.fillStyle = '#1f4f9e'; g.fillRect(x + 4, y + 4, 120, 120); g.fillStyle = '#fff'; g.font = 'bold 84px Arial'; g.fillText(String(k), x + 64, y + 68); reg('bay' + k, x + 4, y + 4, 120, 120); }
  // reklamný citylight (abstraktný plagát)
  { const x = 1560, y = 600, gr = g.createLinearGradient(x, y, x + 240, y + 380); gr.addColorStop(0, '#f2efe8'); gr.addColorStop(1, '#d9d2c4'); g.fillStyle = gr; g.fillRect(x, y, 240, 380); g.fillStyle = '#1b1b1b'; g.save(); g.translate(x + 120, y + 230); g.rotate(-0.5); g.fillRect(-70, -60, 140, 120); g.restore(); g.fillStyle = '#c4161c'; g.fillRect(x + 150, y + 10, 80, 26); g.fillStyle = '#333'; g.font = 'bold 26px Arial'; g.fillText('OBNOVITEĽNÁ', x + 120, y + 80, 220); g.fillText('ENERGIA', x + 120, y + 112, 220); reg('ad', x, y, 240, 380); }
  // cestovný poriadok (žltý)
  g.fillStyle = '#f5d33b'; g.fillRect(1820, 600, 220, 300); g.fillStyle = '#222'; for (let r = 0; r < 14; r++) g.fillRect(1834, 630 + r * 18, 120 + (r * 37) % 70, 6); reg('tt', 1820, 600, 220, 300);
  // KOĽAJ / smer tabuľka (modrá)
  g.fillStyle = '#1f4f9e'; g.fillRect(0, 760, 520, 110); g.fillStyle = '#fff'; g.font = 'bold 56px Arial'; g.fillText('⟵ VÝCHOD  •  NÁSTUPIŠTE', 260, 818, 500); reg('exit', 0, 760, 520, 110);
  // TABAK / tlač (kiosk)
  g.fillStyle = '#1d1d1d'; g.fillRect(540, 760, 420, 90); g.fillStyle = '#ffffff'; g.font = 'bold 54px Arial'; g.fillText('TABAK • TLAČ', 750, 808, 400); reg('kiosk', 540, 760, 420, 90);
  // číslo domu na kiosku
  g.fillStyle = '#f7f7f7'; g.fillRect(980, 760, 160, 90); g.strokeStyle = '#222'; g.lineWidth = 5; g.strokeRect(986, 766, 148, 78); g.fillStyle = '#222'; g.font = 'bold 54px Arial'; g.fillText('8038', 1060, 808); reg('no', 980, 760, 160, 90);
  // Voľný pás atlasu stanice pod orientačnými tabuľami.
  g.fillStyle='#edc170';g.fillRect(6,880,308,138);g.fillStyle='#653a21';g.font='bold 61px Arial';
  g.fillText('BUFET',160,923);g.font='bold 33px Arial';g.fillText('Vetrníčky',160,985);
  reg('bufet',6,880,308,138);
  g.fillStyle='#155cb0';g.fillRect(333,884,128,128);g.strokeStyle='#fff';g.lineWidth=5;g.strokeRect(337,888,120,120);
  g.fillStyle='#fff';g.font='bold 108px Arial';g.fillText('P',397,952);reg('parking',333,884,128,128);
  g.fillStyle='#141817';g.fillRect(480,901,555,83);g.fillStyle='#ffb943';g.font='bold 46px monospace';
  g.fillText('MIMO PREVÁDZKY',758,945);reg('busAS',480,901,555,83);
  // dopravné značky: Daj prednosť v jazde, prikázaný smer obchádzania vľavo
  g.fillStyle = '#c4161c'; g.beginPath(); g.moveTo(1160, 870); g.lineTo(1380, 870); g.lineTo(1270, 1010); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(1190, 886); g.lineTo(1350, 886); g.lineTo(1270, 986); g.closePath(); g.fill(); reg('give', 1160, 866, 220, 148);
  g.fillStyle = '#1f5fb4'; g.beginPath(); g.arc(1470, 940, 70, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(1420, 940); g.lineTo(1455, 905); g.lineTo(1455, 925); g.lineTo(1515, 925); g.lineTo(1515, 955); g.lineTo(1455, 955); g.lineTo(1455, 975); g.closePath(); g.fill(); reg('left', 1398, 868, 144, 144);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true;
  return t;
}
// ---------------------------------------------------------------- materiály
// Jediný atlas pre presklenie, interiér a detaily troch odstavených autobusov.
// Odlesky skla dopĺňa spoločná mapa prostredia stanice.
function stationBusAtlas(){
  const c=document.createElement('canvas');c.width=c.height=1024;
  const g=c.getContext('2d');
  const rect=(x,y,w,h,color,r=0)=>{
    g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
  };
  const fade=(y,h,a,b)=>{
    const f=g.createLinearGradient(0,y,0,y+h);f.addColorStop(0,a);f.addColorStop(1,b);return f;
  };
  const line=(x,y,X,Y,w,color)=>{
    g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.strokeStyle=color;g.lineWidth=w;g.stroke();
  };
  const text=(s,x,y,px,color)=>{
    g.fillStyle=color;g.font='bold '+px+'px Arial';g.textAlign='center';g.fillText(s,x,y);
  };
  rect(0,0,1024,1024,'#10151a');
  // Čelné sklo, miesto vodiča, vnútorné madlá a prístrojová doska.
  rect(7,7,626,375,fade(7,375,'#253744','#63777c'),34);
  rect(21,33,598,284,fade(33,284,'#0d1b25','#394149'),19);
  for(let i=0;i<6;i++)rect(40+96*i,78,79,115,'#425660',5);
  for(const x of [51,170,295,561])rect(x,39,6,273,'#bf9541',3);
  rect(420,122,91,150,'#17242b',26);
  rect(0,292,640,95,'#18262c');
  rect(330,247,290,61,'#1b262b',17);
  g.strokeStyle='#0c1317';g.lineWidth=11;g.beginPath();g.ellipse(459,239,57,20,0,0,7);g.stroke();
  for(let k=0;k<8;k++)rect(355+12*k,270,7,4,k%3?'#689797':'#d99e55');
  rect(62,222,64,76,'#27383f',7);rect(70,231,48,31,'#587a7c');
  // Bočné okná a dvere. Rôzne časti atlasu majú rezervu na mipmapy.
  for(let k=0;k<2;k++){
    const x=8+k*320;
    rect(x,398,304,258,fade(398,258,'#263845','#65747c'),13);
    rect(x,443,304,202,fade(443,202,'#101e28','#2b393e'));
    for(let i=0;i<3;i++){
      const u=x+i*106;
      rect(u+5,463,89,101,'#3b505b',4);
      rect(u+10,539,76,108,'#192a35',15);
      rect(u+19,548,58,14,'#49606b',6);
    }
    rect(x+(k?65:255),439,6,200,'#c39448');
    rect(x,434,304,7,'#11191e');
    rect(x,411,304,4,'#80909a');
  }
  rect(651,9,147,639,fade(9,639,'#354958','#151e27'),14);
  rect(666,87,117,302,'#20313c',7);
  rect(674,180,6,341,'#c59840');rect(769,179,6,342,'#c59840');
  rect(654,401,141,7,'#e1ac45');
  for(let k=0;k<3;k++)rect(658,544+k*29,133,4,'#66757c');
  // Šikmé odlesky bez priehľadných vrstiev.
  for(const x of [32,70,383,573,786])line(x,7,x-218,657,36,'rgba(189,216,232,.080)');
  rect(810,12,206,630,'#1d2226');
  for(let i=0;i<33;i++)rect(816,22+i*18,194,12,fade(22+i*18,12,'#586065','#0c1012'));
  // Segmentované svetlomety s chrómovým rámom a smerovkou.
  rect(5,674,367,126,fade(674,126,'#d7e2e8','#5f6b72'),28);
  rect(11,680,355,114,'#1b242c',24);
  for(const x of [78,191]){
    const f=g.createRadialGradient(x,735,6,x,735,49);
    for(const [t,col] of [[0,'#e1e6e5'],[.3,'#71808a'],[.63,'#35414a'],[.82,'#e0e9ed'],[1,'#515a63']])f.addColorStop(t,col);
    rect(x-48,687,96,96,f,48);
  }
  rect(257,690,96,88,fade(690,88,'#ffb749','#a0440c'),16);
  for(let i=0;i<10;i++)rect(261+i*9,699,3,68,'#ed9339');
  for(const [i,n] of ['PN 218 BC','PN 432 DA','PN 571 BE'].entries()){
    const y=678+i*78;
    rect(404,y,316,68,'#f1f0df',6);rect(404,y,33,68,'#19499d',4);
    text('SK',421,y+54,17,'white');text(n,579,y+51,49,'#15191c');
  }
  for(const [k,col] of ['#ee3c29','#ff9d29','#dbdcd7','#b11e18'].entries()){
    rect(745,680+k*77,111,71,fade(680+k*77,71,col,'#431a1a'),9);
    for(let i=0;i<5;i++)rect(752,688+k*77+i*11,97,5,col,2);
  }
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
  return t;
}
function stnMaterials(T) {
  const refl = typeof cityReflection === 'function' ? cityReflection() : null;
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.9, metalness: 0 }, o));
  const M = {
    plaster: std({ map: CITY_TEX.plaster || null, roughness: 0.95 }),
    roof: std({ map: CITY_TEX.roof || null, roughness: 0.8 }),
    metal: std({ roughness: 0.45, metalness: 0.55, envMap: refl, envMapIntensity: 0.6 }),
    steel: std({ roughness: 0.25, metalness: 0.85, envMap: refl, envMapIntensity: 1.1 }),
    paint: std({ roughness: 0.55 }),
    bus: std({ map:stationBusAtlas(), roughness:.29, metalness:.16, envMap:refl, envMapIntensity:.46 }),
    glass: std({ color: 0x0f161b, roughness: 0.05, metalness: 0.5, envMap: refl, envMapIntensity: 1.0 }),
    lattice: std({ map: T.lattice, roughness: 0.12, metalness: 0.35, envMap: refl, envMapIntensity: 0.8 }),
    lit: new THREE.MeshStandardMaterial({ color: 0x2a2620, emissive: 0xffc888, emissiveIntensity: 0.55, roughness: 0.2, metalness: 0.2, vertexColors: true }),
    poly: new THREE.MeshStandardMaterial({ map: T.poly, color: 0xf4f6f6, emissive: 0xc8d0d4, emissiveIntensity: 0.12, roughness: 0.4, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false }),
    ceil: std({ emissive: 0xf4f6f8, emissiveIntensity: 0.09, roughness: 0.8 }),
    sleeper: new THREE.MeshStandardMaterial({ map: T.concrete, color: 0xa29e97, roughness: 0.95 }), // podhľady (odrazené svetlo zdola / od svietidiel)
    panel: std({ map: T.panel, roughness: 0.5, metalness: 0.2 }),
    concrete: std({ map: T.concrete, roughness: 0.92 }),
    tile: std({ map: T.tile, roughness: 0.85 }),
    paver: std({ map: T.paver, roughness: 0.9 }),
    square: std({ map: T.square, roughness: 0.9 }),
    tactile: std({ map: T.tactile, roughness: 0.8 }),
    dots: std({ map: T.dots, roughness: 0.8 }),
    ballast: std({ map: T.ballast, roughness: 1 }),
    sign: new THREE.MeshStandardMaterial({ map: T.signs, emissiveMap: T.signs, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.5, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide }),
    emis: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.6, 2.5), toneMapped: false }),
    emisW: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 2.2, 1.3), toneMapped: false }),
    water: new THREE.MeshStandardMaterial({ color: 0x3f6a7a, roughness: 0.04, metalness: 0.3, envMap: refl, envMapIntensity: 1.2 }),
    wire: new THREE.LineBasicMaterial({ color: 0x2b2b2b }),
    fpool: new THREE.MeshBasicMaterial({ map: T.pool, color: 0xdfe8ff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }),
  };
  for (const k of ['tile', 'paver', 'square', 'tactile', 'dots', 'ballast', 'concrete']) { M[k].polygonOffset = true; M[k].polygonOffsetFactor = -1; M[k].polygonOffsetUnits = -2; }
  // reliéf dlažby, štrku, obkladu z vlastných textúr (špáry, zrná)
  for (const [k, sc] of [['tile', 1.2], ['paver', 1.6], ['square', 1.2], ['tactile', 2.2], ['dots', 2.2], ['ballast', 3.0], ['concrete', 0.8], ['panel', 0.6]]) { M[k].bumpMap = M[k].map; M[k].bumpScale = sc; }
  // otvor do podzemia (podchod): maska prepíše hĺbku na „ďaleko“ (gl_FragDepth), potom sa nakreslí šachta pod terénom
  // 1) označí viditeľné pixely otvoru v stencile (bežný test hĺbky – zakrývajúce objekty ostanú), 2) v nich prepíše hĺbku na „ďaleko“
  M.hole = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  M.holeD = new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); gl_FragDepth = 1.0; }', colorWrite: false, depthWrite: true, depthFunc: THREE.AlwaysDepth, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp, fog: false });
  M.pit = std({ map: T.concrete, roughness: 0.85, side: THREE.DoubleSide });
  M.pitTile = std({ map: T.tile, roughness: 0.8, side: THREE.DoubleSide });
  M.pitEmis = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.4, 2.3), toneMapped: false });
  M.pitDark = new THREE.MeshBasicMaterial({ color: 0x050607 });
  M.lit.userData.lit = true;
  M.ground = new Set([M.tile, M.paver, M.square, M.tactile, M.dots, M.ballast]);
  return M;
}
// ---------------------------------------------------------------- stavebnica geometrie (zlučuje podľa materiálu)
const _s4 = new THREE.Matrix4(), _s4b = new THREE.Matrix4(), _s3 = new THREE.Matrix3(), _sv = new THREE.Vector3(), _sn = new THREE.Vector3(), _sq = new THREE.Quaternion(), _sc = new THREE.Color();
class SBuild {
  constructor(st, F) { this.st = st; this.F = F; this.B = new Map(); this.M = new THREE.Matrix4(); this.stack = []; this.inst = []; this.lines = []; }
  push(x, y, z, ry = 0) { this.stack.push(this.M.clone()); _s4.makeRotationY(ry); _s4.setPosition(x, y, z); this.M.multiply(_s4); }
  pushM(m) { this.stack.push(this.M.clone()); this.M.multiply(m); }
  pop() { this.M.copy(this.stack.pop()); }
  buf(m) { let b = this.B.get(m); if (!b) this.B.set(m, b = { p: [], n: [], u: [], c: [], i: [], cast: true }); return b; }
  // uvs: číslo > 0 = trojplanárne v metroch na opakovanie, 0 = uv geometrie, [su, sv] = uv geometrie × mierka
  add(m, geo, col, uvs = 1.5, cfn = null) {
    const b = this.buf(m), P = geo.attributes.position, N = geo.attributes.normal, UV = geo.attributes.uv, base = b.p.length / 3;
    _s3.getNormalMatrix(this.M);
    const cc = col === undefined ? 0xffffff : col;
    let rr, gg, bb; if (typeof cc === 'number') { _sc.setHex(cc); rr = _sc.r; gg = _sc.g; bb = _sc.b; }
    for (let i = 0; i < P.count; i++) {
      _sv.fromBufferAttribute(P, i); _sn.fromBufferAttribute(N, i);
      if (cfn) { const h = cfn(_sv, _sn); _sc.setHex(h); } else if (typeof cc !== 'number') _sc.setHex(cc[i % cc.length]);
      _sv.applyMatrix4(this.M); _sn.applyMatrix3(_s3).normalize();
      b.p.push(_sv.x, _sv.y, _sv.z); b.n.push(_sn.x, _sn.y, _sn.z);
      if (cfn || typeof cc !== 'number') b.c.push(_sc.r, _sc.g, _sc.b); else b.c.push(rr, gg, bb);
      if (typeof uvs === 'number' && uvs > 0) {
        const ax = Math.abs(_sn.x), ay = Math.abs(_sn.y), az = Math.abs(_sn.z);
        if (ay > 0.6) b.u.push(_sv.x / uvs, _sv.z / uvs); else if (ax > az) b.u.push(_sv.z / uvs, _sv.y / uvs); else b.u.push(_sv.x / uvs, _sv.y / uvs);
      } else if (UV) { const su = Array.isArray(uvs) ? uvs[0] : 1, sv = Array.isArray(uvs) ? uvs[1] : 1; b.u.push(UV.getX(i) * su, UV.getY(i) * sv); } else b.u.push(0, 0);
    }
    if (geo.index) { const I = geo.index.array; for (let k = 0; k < I.length; k++) b.i.push(base + I[k]); } else for (let k = 0; k < P.count; k++) b.i.push(base + k);
    geo.dispose();
  }
  box(m, x0, y0, z0, x1, y1, z1, col, uvs) { this.add(m, new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), col, uvs); }
  boxc(m, cx, cy, cz, sx, sy, sz, col, ry = 0, uvs) { if (ry) { this.push(cx, cy, cz, ry); this.box(m, -sx / 2, -sy / 2, -sz / 2, sx / 2, sy / 2, sz / 2, col, uvs); this.pop(); } else this.box(m, cx - sx / 2, cy - sy / 2, cz - sz / 2, cx + sx / 2, cy + sy / 2, cz + sz / 2, col, uvs); }
  cyl(m, x, y0, z, r, h, col, seg = 10, r2, uvs = 1) { this.add(m, new THREE.CylinderGeometry(r2 === undefined ? r : r2, r, h, seg, 1).translate(x, y0 + h / 2, z), col, uvs); }
  // valec medzi dvoma bodmi
  tube(m, ax, ay, az, bx, by, bz, r, col, seg = 6) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz); if (L < 1e-4) return;
    const g = new THREE.CylinderGeometry(r, r, L, seg, 1, true); _sv.set(dx / L, dy / L, dz / L); _sq.setFromUnitVectors(_sn.set(0, 1, 0), _sv);
    _s4b.compose(_sn.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), _sq, new THREE.Vector3(1, 1, 1)); g.applyMatrix4(_s4b); this.add(m, g, col, 0);
  }
  // nosník (štvorcový prierez) medzi dvoma bodmi
  beam(m, ax, ay, az, bx, by, bz, w, h, col) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz); if (L < 1e-4) return;
    const g = new THREE.BoxGeometry(w, h, L); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(dx / L, dy / L, dz / L));
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), q, new THREE.Vector3(1, 1, 1))); this.add(m, g, col, 0);
  }
  // štvoruholník (a→b→c→d proti smeru hodín pri pohľade zvonka), uv v metroch: u pozdĺž a→b, v pozdĺž a→d
  quad(m, a, b, c, d, col, su = 1, sv = 1, u0 = 0, v0 = 0) {
    const g = new THREE.BufferGeometry(), L1 = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L2 = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v0, u0 + L1 / su, v0, u0 + L1 / su, v0 + L2 / sv, u0, v0 + L2 / sv], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); this.add(m, g, col, 0);
  }
  // vodorovná plocha z polygónu [[x,z],...] vo výške y (horná strana)
  flat(m, pts, y, col, uvs = 1.5) { const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))); const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); this.add(m, g, col, uvs); }
  // zvislý hranol z polygónu
  prism(m, pts, y0, y1, col, uvs = 1.5) { const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))); const g = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); this.add(m, g, col, uvs); }
  // inštancie (pražce, stĺpiky…): matice v aktuálnom rámci
  instances(m, geo, list, cast = true) { const M = this.M.clone(); this.inst.push({ m, geo, list: list.map((x) => M.clone().multiply(x)), cast }); }
  line(pts) { for (let k = 0; k < pts.length; k += 3) { _sv.set(pts[k], pts[k + 1], pts[k + 2]).applyMatrix4(this.M); this.lines.push(_sv.x, _sv.y, _sv.z); } }
  // bod do svetových (absolútnych) súradníc
  world(x, y, z) { _sv.set(x, y, z).applyMatrix4(this.M); const [wx, wz] = this.F.W(_sv.x, _sv.z); return [wx, _sv.y, wz]; }
  yaw() { const e = this.M.elements; return this.F.ang + Math.atan2(e[8], e[0]); }
  // kolízny kváder (v aktuálnom rámci), tilt = sklon okolo lokálnej osi x (rampy)
  coll(x0, y0, z0, x1, y1, z1, tilt = 0, island = null) {
    const [wx, wy, wz] = this.world((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    this.st.colls.push([wx, wz, this.yaw(), Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, Math.abs(z1 - z0) / 2, wy, tilt, island]);
  }
  lamp(x, y, z, kind = 0) { const [wx, wy, wz] = this.world(x, y, z); this.st.lamps.push([wx, wz, wy, kind]); }
  finish(parent, name) {
    const grp = new THREE.Group(); grp.name = name; grp.position.set(this.F.o[0], 0, this.F.o[1]); grp.rotation.y = this.F.ang;
    for (const [m, b] of this.B) {
      if (!b.p.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
      g.setIndex(b.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(b.i, 1) : new THREE.Uint16BufferAttribute(b.i, 1));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, m);
      const noShadow = m.transparent || m === this.st.M.hole || m === this.st.M.holeD || m === this.st.M.emis || m === this.st.M.emisW || m === this.st.M.fpool || m === this.st.M.sign;
      mesh.castShadow = !noShadow; mesh.receiveShadow = !(m.blending === THREE.AdditiveBlending);
      if (m === this.st.M.fpool) mesh.renderOrder = 2;
      if (m === this.st.M.hole || m === this.st.M.holeD) { mesh.renderOrder = m === this.st.M.hole ? 5 : 6; mesh.castShadow = mesh.receiveShadow = false; mesh.frustumCulled = true; }
      if (m === this.st.M.pit || m === this.st.M.pitTile || m === this.st.M.pitEmis || m === this.st.M.pitDark) { mesh.renderOrder = 7; mesh.castShadow = false; }
      else if (!m.transparent && !this.st.M.ground.has(m) && mesh.renderOrder < 5) mesh.layers.enable(28); // odraz v mlákach (098zz_surfaces)
      grp.add(mesh);
    }
    for (const it of this.inst) {
      const im = new THREE.InstancedMesh(it.geo, it.m, it.list.length);
      it.list.forEach((mm, k) => im.setMatrixAt(k, mm)); im.computeBoundingSphere(); im.castShadow = it.cast; im.receiveShadow = true; grp.add(im);
    }
    if (this.lines.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.lines, 3)); g.computeBoundingSphere(); const l = new THREE.LineSegments(g, this.st.M.wire); grp.add(l); }
    parent.add(grp); return grp;
  }
}
// ---------------------------------------------------------------- farby podľa fotiek
const STC = {
  sal: 0xf6bf9e, salN: 0xf7c2a1, salC: 0xf8c4a5, salW: 0xfcc39c, plinth: 0x6a4535, brown: 0x3a2920, frame: 0x3c2b22, reveal: 0xf1e9df,
  roof: 0x5a4840, roofD: 0x47392f, fascia: 0x3d2e26, soffit: 0xe8e0d4, gutter: 0x4a3328, sill: 0xd9d6d0, granite: 0x9a9893, yellow: 0xf2c400,
  steel: 0xc9ccce, white: 0xf2f2ee, grey: 0x9ea2a4, dgrey: 0x2a2d30, alu: 0x45494d, cladding: 0xc8cccd, black: 0x1d1f21, red: 0xb3261e,
};
class StationArea {
  constructor(game) {
    this.g = game; this.colls = []; this.lamps = []; this.groups = []; this.tubes = [];
    this.T = stnTextures(); this.M = stnMaterials(this.T);
    this.A = stnFrame(STN_DEF.A); this.B = stnFrame(STN_DEF.B);
    this.rnd = mulberry(1234);
    const parent = game.base.group;
    const ba = new SBuild(this, this.A);
    this.buildStation(ba);
    this.buildForecourt(ba);
    this.buildRail(ba);
    this.buildUnderpass(ba);
    // park s fontánou (poloha fontány z mapových dát)
    { let fc = null, bd = 1e9; const it = (game.infra && game.infra.items.fountain) || []; const [px, pz] = this.A.W(61, 127); for (let i = 0; i < it.length; i += 4) { const d = Math.hypot(it[i] - px, it[i + 1] - pz); if (d < bd) { bd = d; fc = [it[i], it[i + 1]]; } }
      if (!fc || bd > 25) fc = [px, pz]; this.parkC = fc; const [cs, cd] = this.A.L(fc[0], fc[1]); this.buildPark(ba, cs, cd); }
    this.groups.push(ba.finish(parent, 'stanica'));
    const bb = new SBuild(this, this.B);
    this.buildBus(bb);
    this.groups.push(bb.finish(parent, 'autobusova-stanica'));
    this.noGrassZones();
    this.finishWorld();
  }
  // ------------------------------------------------ steny a okná
  // stena s otvormi z (x0,z0) do (x1,z1); vonkajšia strana je vpravo od smeru steny; holes [u0,y0,u1,y1]
  wallM(x0, z0, x1, z1) { const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), X = new THREE.Vector3(dx / L, 0, dz / L), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(-dz / L, 0, dx / L); return { m: new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(x0, 0, z0), L }; }
  wall(b, x0, z0, x1, z1, y0, y1, th, holes, col, rev = STC.reveal) {
    const { m, L } = this.wallM(x0, z0, x1, z1);
    const sh = new THREE.Shape([new THREE.Vector2(0, y0), new THREE.Vector2(L, y0), new THREE.Vector2(L, y1), new THREE.Vector2(0, y1)]);
    for (const [a, c, e, f] of holes) sh.holes.push(new THREE.Path([new THREE.Vector2(a, c), new THREE.Vector2(a, f), new THREE.Vector2(e, f), new THREE.Vector2(e, c)]));
    const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false });
    b.pushM(m);
    b.add(this.M.plaster, g, col, 2.4, (p, n) => (Math.abs(n.z) < 0.5 && p.x > 0.002 && p.x < L - 0.002 && p.y > y0 + 0.002 && p.y < y1 - 0.002 && p.z < th - 0.001) ? rev : col);
    b.pop();
  }
  // okno/dvere do otvoru (u0..u1, y0..y1) v stene z (x0,z0)→(x1,z1); t = typ
  opening(b, x0, z0, x1, z1, u0, u1, y0, y1, t, lit = false) {
    const { m } = this.wallM(x0, z0, x1, z1), M = this.M, w = u1 - u0, h = y1 - y0, fr = 0.07, zf = 0.12, fc = t === 'portal' || t === 'shop' ? STC.alu : STC.frame;
    b.pushM(m); b.push(u0, y0, 0);
    const glass = lit ? M.lit : M.glass;
    const frameRect = (x, y, ww, hh, d = 0.08) => { b.box(M.paint, x, y, zf, x + fr, y + hh, zf + d, fc, 0); b.box(M.paint, x + ww - fr, y, zf, x + ww, y + hh, zf + d, fc, 0); b.box(M.paint, x, y, zf, x + ww, y + fr, zf + d, fc, 0); b.box(M.paint, x, y + hh - fr, zf, x + ww, y + hh, zf + d, fc, 0); };
    const pane = (x, y, ww, hh, mat = glass) => { if (ww <= 0 || hh <= 0) return; const g = new THREE.PlaneGeometry(ww, hh).translate(x + ww / 2, y + hh / 2, 0); g.rotateY(Math.PI); g.translate(2 * (x + ww / 2), 0, zf + 0.04); b.add(mat, g, 0xffffff, mat === M.lattice ? [ww / 0.95, hh / 0.95] : 0); };
    const bar = (x0b, y0b, x1b, y1b) => b.box(M.paint, x0b, y0b, zf - 0.01, x1b, y1b, zf + 0.07, fc, 0);
    if (t === 'w2' || t === 'w3' || t === 'sq' || t === 'dia' || t === 'grille') {
      frameRect(0, 0, w, h);
      const tr = t === 'w2' || t === 'w3' ? h * 0.7 : t === 'dia' ? h * 0.78 : -1;
      const mat = t === 'dia' || t === 'grille' ? (lit ? M.lit : M.lattice) : glass;
      pane(fr, fr, w - 2 * fr, h - 2 * fr, mat);
      if (tr > 0) bar(fr, tr - 0.035, w - fr, tr + 0.035);
      const nv = t === 'w3' ? 3 : t === 'grille' ? 1 : 2;
      for (let k = 1; k < nv; k++) { const x = w * k / nv; bar(x - 0.035, fr, x + 0.035, tr > 0 ? tr : h - fr); }
      if (t === 'w2' || t === 'w3') for (let k = 0; k < nv; k++) { const xa = w * k / nv, xb = w * (k + 1) / nv; bar(xa + 0.03, fr, xb - 0.03, fr + 0.05); }
      // parapet (vonkajší plech)
      if (y0 > 0.3) { b.box(M.metal, -0.05, -0.05, -0.08, w + 0.05, 0.0, zf, STC.sill, 0); }
    } else if (t === 'door2') {
      frameRect(0, 0, w, h, 0.1); const tH = Math.min(0.45, h * 0.16), dh = h - tH - fr;
      pane(fr, dh + 0.04, w - 2 * fr, tH - 0.04, M.lattice);
      bar(fr, dh - 0.03, w - fr, dh + 0.04);
      for (const s of [0, 1]) {
        const xa = fr + s * (w - 2 * fr) / 2, xb = xa + (w - 2 * fr) / 2;
        b.box(M.paint, xa + 0.01, fr, zf + 0.02, xb - 0.01, dh - 0.03, zf + 0.07, STC.brown, 0);
        pane(xa + 0.12, dh * 0.45, xb - xa - 0.24, dh * 0.5, M.lattice);
        b.box(M.steel, s ? xa + 0.08 : xb - 0.14, 1.0, zf - 0.04, s ? xa + 0.14 : xb - 0.08, 1.05, zf + 0.02, 0xd8c070, 0);
      }
    } else if (t === 'portal' || t === 'shop') {
      frameRect(0, 0, w, h, 0.1); const n = Math.max(2, Math.round(w / 1.1)), tH = t === 'portal' ? 0.55 : 0;
      pane(fr, fr, w - 2 * fr, h - 2 * fr, lit ? M.lit : M.glass);
      if (tH) bar(fr, h - tH - 0.04, w - fr, h - tH + 0.04);
      for (let k = 1; k < n; k++) { const x = w * k / n; bar(x - 0.04, fr, x + 0.04, h - fr); }
      if (t === 'portal') for (let k = 0; k < n; k++) { const xa = w * k / n; bar(xa + 0.15, 1.0, xa + w / n - 0.15, 1.06); }
      if (t === 'shop') bar(fr, 0.9, w - fr, 0.96);
    } else if (t === 'passage') { /* priechod – bez výplne */ }
    b.pop(); b.pop();
  }
  // fasáda pozdĺž osi x (z = konšt.), out = +1 von k +z, -1 von k -z; ops: [x stred, šírka, y0, y1, typ]
  facadeX(b, z, xa, xb, out, y0, y1, ops, col, th = 0.45) {
    const [x0, x1] = out < 0 ? [xa, xb] : [xb, xa], u = (x) => out < 0 ? x - xa : xb - x;
    const holes = ops.map(([x, w, a, c]) => [u(x) - w / 2, a, u(x) + w / 2, c]);
    this.wall(b, x0, z, x1, z, y0, y1, th, holes, col);
    for (const [x, w, a, c, t, lit] of ops) this.opening(b, x0, z, x1, z, u(x) - w / 2, u(x) + w / 2, a, c, t, lit === undefined ? this.rnd() < 0.3 : lit);
  }
  facadeZ(b, x, za, zb, out, y0, y1, ops, col, th = 0.45) {
    const [z0, z1] = out > 0 ? [za, zb] : [zb, za], u = (z) => out > 0 ? z - za : zb - z;
    const holes = ops.map(([z, w, a, c]) => [u(z) - w / 2, a, u(z) + w / 2, c]);
    this.wall(b, x, z0, x, z1, y0, y1, th, holes, col);
    for (const [z, w, a, c, t, lit] of ops) this.opening(b, x, z0, x, z1, u(z) - w / 2, u(z) + w / 2, a, c, t, lit === undefined ? this.rnd() < 0.3 : lit);
  }
  // ------------------------------------------------ strechy
  // rovinný polygón strechy s uv: u pozdĺž odkvapu (ex), v po spáde
  roofPoly(b, pts, ex, col, mat = this.M.roof, us = 4.2, vs = 4.0) {
    const n = pts.length, a = pts[0];
    const e = new THREE.Vector3(...ex).normalize(), p1 = new THREE.Vector3(...pts[1]).sub(new THREE.Vector3(...a)), p2 = new THREE.Vector3(...pts[n - 1]).sub(new THREE.Vector3(...a));
    const nrm = new THREE.Vector3().crossVectors(p1.lengthSq() > 1e-6 ? p1 : e, p2).normalize(), sl = new THREE.Vector3().crossVectors(nrm, e).normalize();
    const pos = [], uv = [], idx = [];
    for (const p of pts) { pos.push(...p); const d = new THREE.Vector3(...p).sub(new THREE.Vector3(...a)); uv.push(d.dot(e) / us, d.dot(sl) / vs); }
    for (let k = 1; k < n - 1; k++) idx.push(0, k, k + 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    b.add(mat, g, col, 0);
  }
  // sedlová/valbová strecha s hrebeňom pozdĺž x; ends: 'hip' | 'gable' | 'none' (pristavené k inej časti)
  roof(b, x0, x1, z0, z1, yE, pitch, o = {}) {
    const M = this.M, ov = o.ov ?? 0.55, ovG = o.ovG ?? 0.35, t = Math.tan(pitch), zc = (z0 + z1) / 2, hd = (z1 - z0) / 2, yR = yE + hd * t, yO = yE - ov * t;
    const eW = o.w || 'gable', eE = o.e || 'gable', col = o.col ?? STC.roof;
    const ex0 = eW === 'hip' ? x0 - ov : eW === 'gable' ? x0 - ovG : x0, ex1 = eE === 'hip' ? x1 + ov : eE === 'gable' ? x1 + ovG : x1;
    const rx0 = eW === 'hip' ? x0 + hd : ex0, rx1 = eE === 'hip' ? x1 - hd : ex1;
    const zF = z1 + ov, zB = z0 - ov;
    this.roofPoly(b, [[ex0, yO, zF], [ex1, yO, zF], [rx1, yR, zc], [rx0, yR, zc]], [1, 0, 0], col);
    this.roofPoly(b, [[ex1, yO, zB], [ex0, yO, zB], [rx0, yR, zc], [rx1, yR, zc]], [-1, 0, 0], col);
    if (eW === 'hip') this.roofPoly(b, [[ex0, yO, zB], [ex0, yO, zF], [rx0, yR, zc]], [0, 0, 1], col);
    if (eE === 'hip') this.roofPoly(b, [[ex1, yO, zF], [ex1, yO, zB], [rx1, yR, zc]], [0, 0, -1], col);
    // podhľad (spodok previsu) a čelné dosky
    const sof = (ax, az, bx, bz, cx, cz, dx, dz) => this.roofPoly(b, [[ax, yO - 0.02, az], [bx, yO - 0.02, bz], [cx, yE - 0.02, cz], [dx, yE - 0.02, dz]], [bx - ax, 0, bz - az], STC.soffit, M.ceil);
    sof(ex1, zF, ex0, zF, eW === 'none' ? x0 : x0, z1, eE === 'none' ? x1 : x1, z1);
    sof(ex0, zB, ex1, zB, x1, z0, x0, z0);
    b.box(M.paint, ex0, yO - 0.2, zF - 0.03, ex1, yO + 0.02, zF + 0.02, STC.fascia, 0);
    b.box(M.paint, ex0, yO - 0.2, zB - 0.02, ex1, yO + 0.02, zB + 0.03, STC.fascia, 0);
    // žľaby
    b.tube(M.metal, ex0, yO - 0.1, zF + 0.09, ex1, yO - 0.1, zF + 0.09, 0.075, STC.gutter, 6);
    b.tube(M.metal, ex0, yO - 0.1, zB - 0.09, ex1, yO - 0.1, zB - 0.09, 0.075, STC.gutter, 6);
    // hrebeňáče
    b.beam(M.roof, rx0, yR + 0.04, zc, rx1, yR + 0.04, zc, 0.3, 0.14, STC.roofD);
    if (eW === 'hip') { b.beam(M.roof, ex0, yO + 0.05, zB, rx0, yR + 0.04, zc, 0.26, 0.12, STC.roofD); b.beam(M.roof, ex0, yO + 0.05, zF, rx0, yR + 0.04, zc, 0.26, 0.12, STC.roofD); }
    if (eE === 'hip') { b.beam(M.roof, ex1, yO + 0.05, zB, rx1, yR + 0.04, zc, 0.26, 0.12, STC.roofD); b.beam(M.roof, ex1, yO + 0.05, zF, rx1, yR + 0.04, zc, 0.26, 0.12, STC.roofD); }
    // štíty (omietka) a štítové dosky
    for (const [end, x, sgn] of [[eW, x0, -1], [eE, x1, 1]]) {
      if (end !== 'gable') continue;
      const g = new THREE.BufferGeometry(); const P = sgn > 0 ? [x, yE, z0, x, yR, zc, x, yE, z1] : [x, yE, z1, x, yR, zc, x, yE, z0];
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); b.add(M.plaster, g, o.gcol ?? STC.sal, 2.4);
      const xe = x + sgn * ovG;
      b.beam(M.paint, xe, yO - 0.05, zB, xe, yR + 0.02, zc, 0.06, 0.3, STC.fascia); b.beam(M.paint, xe, yO - 0.05, zF, xe, yR + 0.02, zc, 0.06, 0.3, STC.fascia);
      this.roofPoly(b, [[xe, yO - 0.02, zF], [x, yE - 0.02, z1], [x, yR - 0.02, zc], [xe, yR - 0.02, zc]], [0, 0, -1], STC.soffit, M.ceil);
      this.roofPoly(b, [[xe, yO - 0.02, zB], [xe, yR - 0.02, zc], [x, yR - 0.02, zc], [x, yE - 0.02, z0]], [0, 0, 1], STC.soffit, M.ceil);
    }
    return { yR, yO, zF, zB, ex0, ex1 };
  }
  // odvetrávacia rúrka s hríbikom
  vent(b, x, y, z, h = 0.7) { b.cyl(this.M.metal, x, y - 0.3, z, 0.06, h + 0.3, 0x6b5a50, 8); b.cyl(this.M.metal, x, y + h, z, 0.11, 0.08, 0x5a4a40, 8, 0.03); }
  downpipe(b, x, z, yTop, out) { const M = this.M; b.cyl(M.metal, x, 0.1, z, 0.055, yTop - 0.1, STC.gutter, 8); b.box(M.metal, x - 0.04, 0.05, z - 0.04, x + 0.04, 0.25, z + 0.04 + out * 0.15, STC.gutter, 0); for (let y = 1.2; y < yTop - 0.3; y += 1.8) b.box(M.metal, x - 0.07, y, z - 0.07, x + 0.07, y + 0.05, z + 0.07, STC.gutter, 0); }
  plinth(b, pts, h = 0.48, col = STC.plinth) { // obvodový sokel (polygon proti smeru hodín zhora), 4 cm pred stenou
    for (let k = 0; k < pts.length - 1; k++) { const [ax, az] = pts[k], [bx, bz] = pts[k + 1], L = Math.hypot(bx - ax, bz - az), nx = (bz - az) / L, nz = -(bx - ax) / L; this.wall(b, ax + nx * 0.04, az + nz * 0.04, bx + nx * 0.04, bz + nz * 0.04, 0, h, 0.06, [], col, col); }
  }
  // ------------------------------------------------ výpravná budova
  buildStation(b) {
    const M = this.M, E = 0.45; // podlaha prízemia
    // pôdorys: A juh 0–21.9 × 0–11.58, B stred 21.9–32.5 × 0–15.68, C sever 32.5–56 × 0–11.58 (+ prístavok 32.5–43.7 do 15.68), D krídlo s priechodom 56–68.6
    const zA = 11.58, zB = 15.68;
    // --- A: južné krídlo (2 podlažia, nízke horné okná pod odkvapom)
    const yA = 6.7, gx = [1.9, 4.8, 8.0, 11.1, 14.3, 17.4], up = (x) => [x, 0.92, 4.95, 5.85, 'sq'];
    this.facadeX(b, zA, 0, 21.9, 1, 0, yA, [...gx.map((x, k) => [x, k < 2 ? 0.8 : 0.95, 0.85, 3.05, 'dia']), [20.2, 1.45, E, 3.05, 'door2', false], ...[...gx, 20.2].map(up)], STC.sal);
    this.facadeX(b, 0, 0, 21.9, -1, 0, yA, [...gx.map((x) => [x, 0.95, 1.0, 3.05, 'w2']), [20.0, 1.5, E + 0.35, 3.1, 'door2', false], ...[...gx, 20.0].map(up)], STC.sal);
    this.facadeZ(b, 0, 0, zA, -1, 0, yA, [[3.6, 0.95, 1.0, 3.05, 'w2'], [8.0, 0.95, 1.0, 3.05, 'w2'], [5.8, 0.92, 4.95, 5.85, 'sq']], STC.sal);
    const rA = this.roof(b, 0, 21.9, 0, zA, yA, 0.52, { w: 'gable', e: 'none', ov: 0.6, ovG: 0.55, gcol: STC.sal });
    // južný štít: okrúhly vetrací otvor a modrá tabuľa s názvom (Street View – podchod vľavo od budovy)
    b.cyl(M.paint, -0.02, rA.yR - 1.45, zA / 2, 0.34, 0.06, STC.frame, 16); b.box(M.paint, -0.07, rA.yR - 1.83, zA / 2 - 0.3, -0.0, rA.yR - 1.07, zA / 2 + 0.3, STC.dgrey, 0);
    this.signQuad(b, 'name', -0.08, 6.0, 9.2, 1.7, 0.33, -Math.PI / 2);
    // --- B: stredná časť (vyššia, nad vstupom tabuľa s názvom)
    const yB = 8.6;
    this.facadeX(b, zB, 21.9, 32.5, 1, 0, yB, [[24.6, 4.3, E, 3.45, 'portal', true], [28.6, 1.0, 0.95, 3.25, 'dia'], [31.0, 1.0, 0.95, 3.25, 'dia'], [23.3, 0.95, 4.9, 6.55, 'w2'], [27.2, 3.3, 4.9, 6.55, 'w3', true], [31.1, 0.95, 4.9, 6.55, 'w2']], STC.salC);
    this.facadeX(b, 0, 21.9, 32.5, -1, 0, yB, [[24.3, 3.6, E + 0.35, 3.4, 'shop', true], [29.6, 2.6, E + 0.35, 3.4, 'shop', true], [23.3, 0.95, 4.9, 6.55, 'w2'], [27.2, 3.3, 4.9, 6.55, 'w3'], [31.1, 0.95, 4.9, 6.55, 'w2']], STC.salC);
    this.facadeZ(b, 21.9, zA, zB, -1, 0, yB, [], STC.salC);
    this.facadeZ(b, 21.9, 0, zA, -1, yA - 0.3, yB, [], STC.salC); // nad južným krídlom
    this.facadeZ(b, 32.5, zA, zB, 1, 4.4, yB, [], STC.salC); // nad prístavkom
    b.push(32.5, 0, 0, -Math.PI / 2); this.roof(b, 0, zB, 0, 10.6, yB, 0.5, { w: 'hip', e: 'hip', ov: 0.55 }); b.pop();
    // modrá tabuľa s názvom stanice nad trojoknom
    this.signQuad(b, 'name', 27.2, 7.62, zB + 0.07, 4.6, 0.9, 0);
    b.box(M.metal, 24.85, 7.12, zB, 29.55, 8.12, zB + 0.05, STC.dgrey, 0);
    this.signQuad(b, 'name', 27.2, 5.0, -0.07, 3.6, 0.7, Math.PI); b.box(M.metal, 25.3, 4.6, -0.04, 29.1, 5.4, 0, STC.dgrey, 0);
    // --- C: severná časť (2 podlažia, štít na severe), prízemný prístavok so strechou
    const yC = 7.9, upC = [35.2, 39.8, 46.0, 50.3, 54.2];
    this.facadeX(b, zA, 43.7, 56.0, 1, 0, 4.4, [[46.0, 1.05, 0.95, 3.15, 'dia'], [50.3, 1.05, 0.95, 3.15, 'dia'], [54.2, 1.5, E + 0.3, 3.25, 'door2', false]], STC.salN);
    this.facadeX(b, zA, 32.5, 56.0, 1, 4.4, yC, upC.map((x) => [x, 1.05, 4.75, 6.3, 'w2']), STC.salN);
    this.facadeX(b, 0, 32.5, 56.0, -1, 0, yC, [[35.2, 1.05, 1.0, 3.15, 'w2'], [38.5, 2.2, E + 0.35, 3.3, 'shop', true], [42.8, 1.05, 1.0, 3.15, 'w2'], [46.0, 1.5, E + 0.35, 3.2, 'door2'], [50.3, 1.05, 1.0, 3.15, 'w2'], [53.4, 1.05, 1.0, 3.15, 'w2'], ...upC.map((x) => [x, 1.05, 4.75, 6.3, 'w2'])], STC.salN);
    this.facadeZ(b, 56.0, 0, zA, 1, 3.75, yC, [[3.0, 0.9, 4.75, 6.25, 'w2'], [8.6, 0.9, 4.75, 6.25, 'w2']], STC.salN);
    const rc = this.roof(b, 32.5, 56.0, 0, zA, yC, 0.58, { w: 'none', e: 'gable', ov: 0.6, ovG: 0.55, gcol: STC.salN });
    // okrúhly vetrací otvor v štíte + modrá tabuľa na štítovej stene
    b.cyl(M.paint, 56.02, rc.yR - 1.55, zA / 2, 0.36, 0.06, STC.frame, 16); b.box(M.paint, 56.0, rc.yR - 1.95, zA / 2 - 0.32, 56.07, rc.yR - 1.15, zA / 2 + 0.32, STC.dgrey, 0);
    b.push(56.0, 0, 0, 0); this.signQuad(b, 'name', 0.08, 6.4, 8.9, 1.7, 0.33, Math.PI / 2); b.pop();
    // prístavok (prízemný, plochá strecha s oplechovaním)
    this.facadeX(b, zB, 32.5, 43.7, 1, 0, 4.4, [], STC.salN);
    this.facadeZ(b, 43.7, zA, zB, 1, 0, 4.4, [], STC.salN);
    b.box(M.metal, 32.5, 4.4, zA, 43.85, 4.55, zB + 0.12, STC.dgrey, 0);
    b.box(M.concrete, 32.6, 4.25, zA + 0.1, 43.6, 4.41, zB - 0.1, 0x6e6e6e, 2);
    b.box(M.metal, 40.9, 2.3, zB, 41.4, 2.6, zB + 0.03, 0x8a8a84, 0); // mriežka vetrania
    // --- D: prízemné krídlo s priechodom na nástupište (foto 06): široký portál, vpravo ústupok s WC, rampou a schodíkmi
    const yD = 3.75, pX0 = 56.0, pX1 = 60.4, pR = 63.2, dR = 8.4, ph = 3.05;
    this.facadeX(b, zA, pR, 68.6, 1, 0, yD, [64.0, 65.3, 66.6, 67.9].map((x) => [x, 0.8, 1.85, 2.5, 'grille']), STC.salW, 0.35);
    this.facadeX(b, 0, pX1, 68.6, -1, 0, yD, [[62.8, 1.2, E + 0.35, 2.6, 'door2', false], [65.6, 0.82, 1.85, 2.5, 'grille'], [67.3, 0.82, 1.85, 2.5, 'grille']], STC.salW, 0.35);
    this.facadeZ(b, 68.6, 0, zA, 1, 0, yD, [[5.8, 1.0, 1.0, 2.6, 'w2']], STC.salW, 0.35);
    this.facadeZ(b, pX0, 0, zA, 1, 0, yD, [], STC.salN, 0.3); // stena priechodu pri severnej časti
    this.facadeZ(b, pX1, 0, dR, -1, 0, ph, [[3.0, 0.6, 1.6, 2.2, 'grille']], STC.salW, 0.3); // severná stena tunela
    this.facadeX(b, dR, pX1, pR, 1, 0, ph, [[61.15, 0.5, 1.7, 2.3, 'grille'], [62.45, 1.0, E, 2.75, 'door2', false]], STC.salW, 0.3); // zadná stena ústupku (WC)
    this.facadeZ(b, pR, dR, zA, -1, 0, ph, [], STC.salW, 0.3);
    this.signQuad(b, 'wc', 62.45, 3.0, dR + 0.08, 0.75, 0.3, 0);
    b.box(M.paint, 61.7, 1.25, dR, 61.85, 1.6, dR + 0.06, 0x9a9a96, 0); // automat / zvonček
    // nadpražie portálu, podhľad so svietidlami, priečny trám v tuneli
    b.box(M.plaster, pX0, ph, zA - 0.55, pR, yD, zA, STC.salW, 2.4);
    b.box(M.plaster, pX0, ph, 0, pX1, yD, 0.5, STC.salW, 2.4);
    b.box(M.plaster, pX0, ph - 0.35, dR - 0.4, pX1, ph, dR, STC.salW, 2.4);
    b.box(M.ceil, pX0, ph - 0.05, 0.3, pR, ph, zA - 0.3, 0xeee6dc, 0);
    for (const [x, z] of [[58.2, 10.0], [58.2, 4.5], [61.8, 10.0]]) { b.box(M.paint, x - 0.6, ph - 0.12, z - 0.07, x + 0.6, ph - 0.05, z + 0.07, 0xd8d8d8, 0); b.box(M.emis, x - 0.55, ph - 0.13, z - 0.04, x + 0.55, ph - 0.12, z + 0.04, 0xffffff, 0); }
    b.lamp(58.2, ph - 0.2, 7, 1);
    b.flat(M.tile, [[pX0, -0.6], [pX1, -0.6], [pX1, dR], [pR, dR], [pR, zA + 0.3], [pX0, zA + 0.3]], 0.05, 0xd8aa8a, 2.4);
    // rampa k WC pozdĺž zadnej steny ústupku + podesta + schodíky so žltými hranami, nerezové zábradlie
    b.push(0, 0, 0, 0); this.rampX(b, 58.4, 61.9, dR + 0.05, dR + 1.3, 0.05, E, M.tile, 0xd8aa8a); b.pop();
    b.box(M.concrete, 61.9, 0, dR, pR, E, dR + 1.6, STC.granite, 1); b.coll(61.9, 0, dR, pR, E, dR + 1.6);
    for (let k = 0; k < 2; k++) { const y = E * (2 - k) / 3, z1 = dR + 1.6 + (k + 1) * 0.32; b.box(M.concrete, 61.9, 0, dR + 1.6, pR, y, z1, STC.granite, 1); b.box(M.paint, 61.9, y - 0.004, z1 - 0.06, pR, y + 0.004, z1, STC.yellow, 0); }
    this.slopeColl(b, 62.55, dR + 2.3, 62.55, dR + 1.55, 0.0, E, 1.3);
    this.railX(b, 58.4, 61.9, dR + 1.35, 0.05, E, M.steel, STC.steel, 1.0, 0.7);
    b.push(61.9, 0, 0, 0); this.railZ(b, 0, dR + 1.35, dR + 2.3, E, 0.05, M.steel, STC.steel, 1.0, 0.5); b.pop();
    // strecha krídla: mierny spád do žľabu na ulicu, tmavé oplechovanie
    b.box(M.metal, pX0 - 0.05, yD, -0.12, 68.72, yD + 0.16, zA + 0.12, STC.dgrey, 0);
    b.box(M.concrete, pX0, yD - 0.05, 0.1, 68.5, yD + 0.05, zA - 0.1, 0x5e5e5e, 2);
    b.tube(M.metal, pX0, yD + 0.05, zA + 0.2, 68.7, yD + 0.05, zA + 0.2, 0.07, STC.gutter, 6);
    this.downpipe(b, 64.9, zA + 0.12, yD, 1);
    // --- E: malý prízemný objekt severne (zo stanice k AS)
    const pe = [[73.1, 12.3], [77.5, 10.1], [81.8, 19.1], [77.4, 21.4]];
    for (let k = 0; k < 4; k++) { const [ax, az] = pe[k], [bx, bz] = pe[(k + 1) % 4]; this.wall(b, ax, az, bx, bz, 0, 3.4, 0.3, k === 1 ? [[3.2, E, 4.3, 2.6]] : [], STC.salW); if (k === 1) this.opening(b, ax, az, bx, bz, 3.2, 4.3, E, 2.6, 'door2', false); }
    b.prism(M.metal, pe, 3.4, 3.55, STC.dgrey, 0);
    this.plinth(b, [...pe, pe[0]], 0.4);
    // --- sokel (tmavohnedý) a vyšší obklad pod oknami strednej časti
    this.plinth(b, [[0, 0], [0, zA], [21.9, zA]].reverse().map((p) => p), 0.48);
    this.plinth(b, [[21.9, zA], [21.9, zB], [43.7, zB], [43.7, zA], [56, zA]].reverse(), 0.48);
    this.plinth(b, [[56, 0], [0, 0]].reverse(), 0.48);
    this.plinth(b, [[68.6, zA], [68.6, 0], [pX1, 0]].reverse(), 0.4);
    this.plinth(b, [[pR, zA], [68.6, zA]].reverse(), 0.4);
    this.plinth(b, [[56, 0], [56, zA]].reverse(), 0.48);
    b.box(M.paint, 27.6, 0, zB + 0.01, 32.45, 0.92, zB + 0.07, STC.plinth, 0);
    // zvody a odvetrania na strechách
    for (const [x, z, y] of [[21.6, zA + 0.65, 6.2], [43.9, zA + 0.7, 7.4], [33.0, zB + 0.6, 4.4], [0.4, -0.66, 6.2], [56.3, -0.7, 7.4]]) this.downpipe(b, x, z, y, 1);
    for (const [x, z] of [[3.5, 3.2], [6.5, 8.5], [9.8, 3.0], [12.2, 8.7], [15.4, 3.1], [18.6, 8.4]]) this.vent(b, x, 6.7 + (z < 5.8 ? z : zA - z) * Math.tan(0.52) - 0.05, z);
    for (const [x, z] of [[49.5, 3.6], [51.2, 3.6]]) this.vent(b, x, 7.9 + z * Math.tan(0.58) - 0.05, z, 0.9);
    // --- vstupný prístrešok (oceľ + polykarbonát) pred južným krídlom a strednou časťou
    this.canopyFront(b, 10.4, 33.6, zA, zB, 18.0);
    // --- schody so žltými hranami a rampa s nerezovým zábradlím
    for (let k = 0; k < 3; k++) { const z1 = zB + 1.2 - k * 0.38; b.box(M.concrete, 22.0, 0, zB, 27.4, E * (k + 1) / 3, z1, STC.granite, 1); b.box(M.paint, 22.0, E * (k + 1) / 3 - 0.004, z1 - 0.06, 27.4, E * (k + 1) / 3 + 0.004, z1, STC.yellow, 0); }
    b.box(M.concrete, 10.6, 0, zA, 21.9, E, zA + 1.6, STC.granite, 1);
    this.rampX(b, 12.0, 21.9, zA + 1.6, zA + 3.0, 0, E);
    this.railX(b, 12.0, 21.9, zA + 3.0, 0, E, M.steel, STC.steel);
    this.railX(b, 21.95, 21.95 + 0.01, zB + 1.3, 0, 0, M.steel, STC.steel);
    for (const x of [21.8, 27.6]) { b.tube(M.steel, x, E + 1.0, zB + 0.05, x, 1.0, zB + 1.35, 0.025, STC.steel); b.tube(M.steel, x, 0, zB + 1.35, x, 1.0, zB + 1.35, 0.025, STC.steel); }
    for (let k = 0; k < 2; k++) b.box(M.concrete, 53.3, 0, zA, 55.1, E * (2 - k) / 2, zA + 0.45 + k * 0.4, STC.granite, 1);
    b.box(M.concrete, 21.9, 0, zA, 22.0, E, zA + 1.6, STC.granite, 1);
    // kolízie budovy
    b.coll(0, 0, 0, 21.9, yA, zA); b.coll(21.9, 0, 0, 32.5, yB, zB); b.coll(32.5, 0, 0, 56, yC, zA); b.coll(32.5, 0, zA, 43.7, 4.4, zB);
    b.coll(pR, 0, 0, 68.6, yD, zA); b.coll(pX1, 0, 0, pR, yD, dR); b.coll(pX0, ph, 0, pR, yD, zA); b.coll(pX0 - 0.3, 0, 0, pX0, yD, zA);
    b.coll(10.6, 0, zA, 21.9, E, zA + 1.6); this.slopeColl(b, 24.7, zB + 1.25, 24.7, zB - 0.05, 0.0, E, 5.4); this.slopeColl(b, 54.2, zA + 0.9, 54.2, zA - 0.05, 0.0, E, 1.8);
  }
  // tabuľa z atlasu: stred (x, y, z), šírka w, výška h, natočenie ry (0 = čelom k +z)
  signQuad(b, key, x, y, z, w, h, ry) {
    const r = STN_SIGN[key]; if (!r) return;
    const g = new THREE.PlaneGeometry(w, h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? r[2] : r[0], uv.getY(i) ? r[3] : r[1]);
    b.push(x, y, z, ry); b.add(this.M.sign, g, 0xffffff, 0); b.pop();
  }
  rampX(b, x0, x1, z0, z1, ya, yb, mat = this.M.concrete, col = STC.granite) { // rampa stúpajúca v smere +x
    this.roofPoly(b, [[x0, ya + 0.01, z1], [x1, yb + 0.01, z1], [x1, yb + 0.01, z0], [x0, ya + 0.01, z0]], [1, 0, 0], col, mat, 2.4, 2.4);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x0, 0, z1, x1, 0, z1, x1, yb, z1], 3)); g.computeVertexNormals(); b.add(this.M.concrete, g, STC.granite, 1);
    // naklonený kolízny kváder (rovná plocha rampy)
    const L = x1 - x0, tilt = Math.atan2(yb - ya, L), hl = Math.hypot(L, yb - ya) / 2, th = 0.15;
    const [wx, wy, wz] = b.world((x0 + x1) / 2 + Math.sin(tilt) * th, (ya + yb) / 2 - Math.cos(tilt) * th, (z0 + z1) / 2);
    this.colls.push([wx, wz, b.yaw(), hl, th, Math.abs(z1 - z0) / 2, wy, tilt]);
  }
  // šikmá kolízna plocha od bodu a (nízko) po b (vysoko), šírka w – schody ako rampa pre postavu
  slopeColl(b, ax, az, bx, bz, ya, yb, w) {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    b.push(ax, 0, az, -Math.atan2(dz, dx));
    const tilt = Math.atan2(yb - ya, L), hl = Math.hypot(L, yb - ya) / 2, th = 0.15;
    const [wx, wy, wz] = b.world(L / 2 + Math.sin(tilt) * th, (ya + yb) / 2 - Math.cos(tilt) * th, 0);
    this.colls.push([wx, wz, b.yaw(), hl, th, w / 2, wy, tilt]);
    b.pop();
  }
  // zábradlie pozdĺž x (madlo 1,0 m nad terénom, ktorý stúpa z ya na yb)
  railX(b, x0, x1, z, ya, yb, mat, col, h = 1.0, dx = 1.6) {
    const n = Math.max(1, Math.round((x1 - x0) / dx)), y = (x) => ya + (yb - ya) * (x - x0) / Math.max(0.01, x1 - x0);
    for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n; b.tube(mat, x, y(x), z, x, y(x) + h, z, 0.025, col); }
    b.tube(mat, x0, ya + h, z, x1, yb + h, z, 0.03, col); b.tube(mat, x0, ya + h * 0.5, z, x1, yb + h * 0.5, z, 0.018, col); b.tube(mat, x0, ya + 0.12, z, x1, yb + 0.12, z, 0.018, col);
    if (x1 - x0 > 0.3) b.coll(x0, Math.min(ya, yb), z - 0.04, x1, Math.max(ya, yb) + h, z + 0.04);
  }
  railZ(b, x, z0, z1, ya, yb, mat, col, h = 1.0, dz = 1.6) { b.push(x, 0, 0, -Math.PI / 2); this.railX(b, z0, z1, 0, ya, yb, mat, col, h, dz); b.pop(); }
  // vstupný prístrešok: od x0 po x1, zadná hrana pri stene (zA pri krídle, zB pri strednej časti), predná hrana zF
  canopyFront(b, x0, x1, zA, zB, zF) {
    const M = this.M, yF = 3.85, yW = 4.15, post = STC.brown, ys = (z) => yW + (yF - yW) * (z - zA) / (zF - zA);
    // predný nosník + stĺpy
    b.box(M.metal, x0, yF - 0.28, zF - 0.1, x1, yF, zF + 0.1, post, 0);
    for (const x of [x0 + 0.3, 16.0, 21.4, 27.0, x1 - 0.3]) { b.box(M.metal, x - 0.09, 0, zF - 0.09, x + 0.09, yF - 0.28, zF + 0.09, post, 0); b.box(M.metal, x - 0.16, 0, zF - 0.16, x + 0.16, 0.06, zF + 0.16, post, 0); b.coll(x - 0.1, 0, zF - 0.1, x + 0.1, yF, zF + 0.1); }
    // krokvy z nosníka k stene + vzpery
    for (let x = x0 + 0.2; x <= x1 - 0.1; x += 1.62) { const zw = x > 21.9 ? zB : zA; b.beam(M.metal, x, ys(zw) - 0.08, zw, x, yF - 0.1, zF, 0.08, 0.16, post); }
    for (const x of [x0 + 0.3, 16.0, 21.4]) b.beam(M.metal, x, 2.6, zA + 0.02, x, yW - 0.25, zA + 2.2, 0.07, 0.1, post);
    // vaznice a polykarbonátové platne
    for (const z of [zB + 0.2, (zB + zF) / 2, zF - 0.2]) b.beam(M.metal, x0, ys(z) - 0.02, z, x1, ys(z) - 0.02, z, 0.06, 0.06, post);
    b.beam(M.metal, x0, ys(zA + 2.6), zA + 2.6, 21.9, ys(zA + 2.6), zA + 2.6, 0.06, 0.06, post);
    this.roofPoly(b, [[x0, ys(zF) + 0.02, zF], [x1, ys(zF) + 0.02, zF], [x1, ys(zB) + 0.02, zB], [21.9, ys(zB) + 0.02, zB], [21.9, ys(zA) + 0.02, zA], [x0, ys(zA) + 0.02, zA]], [1, 0, 0], 0xffffff, M.poly);
    // žľab na prednej hrane
    b.tube(M.metal, x0, yF - 0.05, zF + 0.16, x1, yF - 0.05, zF + 0.16, 0.06, post, 6);
    // svetlá pod prístreškom
    for (let x = x0 + 2; x < x1 - 1; x += 4.2) { b.box(M.emisW, x - 0.25, yF - 0.34, zF - 1.2, x + 0.25, yF - 0.3, zF - 1.0, 0xffffff, 0); }
    this.lampAt(b, (x0 + x1) / 2, yF - 0.3, zF - 1.5, 1);
  }
  lampAt(b, x, y, z, kind) { b.lamp(x, y, z, kind); }
  // ------------------------------------------------ predstaničný priestor
  buildForecourt(b) {
    const M = this.M, zA = 11.58;
    // dlažba (štvorce 40 cm) od fasády po obslužnú cestu
    const poly = [[-4, zA - 0.2], [70.0, zA - 0.2], [70.0, 9.0], [84, 9.0], [86, 24.0], [64, 27.0], [22, 26.9], [12, 21.5], [-4, 17.8]];
    b.flat(M.square, poly, this.pavingHeight(b), 0xffffff, 3.2);
    // hnedočervené pásy v dlažbe
    for (const [x0, z0, x1, z1] of [[-2, 13.2, 21.9, 13.6], [33, 17.2, 70, 17.6], [8, 23.8, 64, 24.2], [44.4, 11.6, 44.8, 26.8], [60.2, 11.6, 60.6, 26.8]]) b.flat(M.square, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0.038, 0xa65a48, 3.2);
    // stĺpiky pozdĺž obrubníka
    for (let x = 12.6; x < 74; x += 2.15) { if (x > 41 && x < 43) continue; this.bollard(b, x, 26.3 - (x < 22 ? (22 - x) * 0.5 : 0)); }
    for (let x = 64.5; x < 70; x += 1.9) this.bollard(b, x, zA + 0.9 + 6.2);
    // stojany na bicykle + bicykle (pred krídlom s priechodom)
    for (let k = 0; k < 9; k++) { const x = 61.6 + k * 0.82; this.bikeRack(b, x, 15.6); if (k % 3 !== 1) this.bike(b, x, 15.6, k); }
    for (let k = 0; k < 4; k++) this.bikeRack(b, 47.0 + k * 0.82, 13.0);
    this.bike(b, 47.0, 13.0, 3); this.bike(b, 47.82, 13.0, 4);
    // lampy: dvojramenná pred budovou, jednoramenná pri juhu, kôš
    this.streetLamp(b, 38.4, 25.7, Math.PI, 2); this.streetLamp(b, -2.0, 18.4, Math.PI, 1); this.streetLamp(b, 72.0, 25.0, Math.PI, 1);
    b.cyl(M.steel, 28.2, 0, 18.0, 0.28, 0.95, 0xd8dadc, 14); b.cyl(M.paint, 28.2, 0.95, 18.0, 0.3, 0.06, 0x2a2a2a, 14);
    this.redTower(b, -4.5, 93.5);
    // dopravné značky (Daj prednosť v jazde + prikázaný smer)
    b.cyl(M.steel, 20.6, 0, 26.6, 0.035, 2.9, STC.steel, 8); this.signQuad(b, 'give', 20.6, 2.62, 26.65, 0.9, 0.6, 0); this.signQuad(b, 'left', 20.6, 1.95, 26.65, 0.6, 0.6, 0);
    // kamera nad výstupom z priechodu (foto 05)
    b.push(56.25, 2.85, 0.3, 0); b.box(M.paint, -0.05, -0.05, -0.05, 0.05, 0.12, 0.05, 0xdddddd, 0); b.box(M.paint, 0.0, -0.1, -0.12, 0.28, 0.02, 0.0, 0xe8e8e8, 0); b.pop();
  }
  // červená oceľová priehradová veža (sušiaca/cvičná veža hasičov – foto 02, 10)
  redTower(b, x, z) {
    const M = this.M, w = 3.0, H = 14.5, red = 0x8e2a1d, h2 = w / 2;
    b.push(x, 0, z, 0.15);
    for (const [px, pz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { b.box(M.metal, px * h2 - 0.1, 0, pz * h2 - 0.1, px * h2 + 0.1, H, pz * h2 + 0.1, red, 0); b.box(M.concrete, px * h2 - 0.3, 0, pz * h2 - 0.3, px * h2 + 0.3, 0.35, pz * h2 + 0.3, 0x9a9893, 1); }
    for (let y = 1.2; y <= H; y += 2.65) for (const [a, c] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) {
      b.beam(M.metal, a[0] * h2, y, a[1] * h2, c[0] * h2, y, c[1] * h2, 0.08, 0.08, red);
      if (y + 2.65 <= H + 0.01) { b.beam(M.metal, a[0] * h2, y, a[1] * h2, c[0] * h2, y + 2.65, c[1] * h2, 0.05, 0.05, red); b.beam(M.metal, c[0] * h2, y, c[1] * h2, a[0] * h2, y + 2.65, a[1] * h2, 0.05, 0.05, red); }
    }
    b.box(M.paint, -h2 - 0.3, H - 0.1, -h2 - 0.3, h2 + 0.3, H, h2 + 0.3, 0x5a5550, 0);
    for (const y of [H + 0.5, H + 1.05]) b.box(M.metal, -h2 - 0.3, y - 0.03, -h2 - 0.3, h2 + 0.3, y + 0.03, h2 + 0.3, red, 0);
    for (const [px, pz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(M.metal, px * (h2 + 0.25) - 0.05, H, pz * (h2 + 0.25) - 0.05, px * (h2 + 0.25) + 0.05, H + 2.4, pz * (h2 + 0.25) + 0.05, red, 0);
    this.roofPoly(b, [[-h2 - 0.6, H + 2.4, h2 + 0.6], [h2 + 0.6, H + 2.4, h2 + 0.6], [0, H + 3.5, 0]], [1, 0, 0], 0x4a3a34);
    this.roofPoly(b, [[h2 + 0.6, H + 2.4, -h2 - 0.6], [-h2 - 0.6, H + 2.4, -h2 - 0.6], [0, H + 3.5, 0]], [-1, 0, 0], 0x4a3a34);
    this.roofPoly(b, [[h2 + 0.6, H + 2.4, h2 + 0.6], [h2 + 0.6, H + 2.4, -h2 - 0.6], [0, H + 3.5, 0]], [0, 0, -1], 0x4a3a34);
    this.roofPoly(b, [[-h2 - 0.6, H + 2.4, -h2 - 0.6], [-h2 - 0.6, H + 2.4, h2 + 0.6], [0, H + 3.5, 0]], [0, 0, 1], 0x4a3a34);
    for (let y = 0.5; y < H; y += 0.32) b.box(M.metal, h2 - 0.6 + ((y * 7) % 1) * 0.02, y, -0.4, h2 - 0.55, y + 0.03, 0.4, 0x5a2018, 0);
    b.pop(); b.push(x, 0, z, 0.15); b.coll(-h2, 0, -h2, h2, H, h2); b.pop();
  }
  bollard(b, x, z) { const M = this.M; b.cyl(M.paint, x, 0, z, 0.075, 0.82, 0x1e1e1e, 10); b.cyl(M.paint, x, 0.82, z, 0.075, 0.05, 0x1e1e1e, 10, 0.05); b.cyl(M.steel, x, 0.66, z, 0.078, 0.05, 0xdadada, 10); b.coll(x - 0.08, 0, z - 0.08, x + 0.08, 0.85, z + 0.08); }
  // Dlažba pred železničnou stanicou a pod oboma prístreškami AS.
  pavingHeight(b) { return b.F === this.B ? 0.108 : 0.035; }
  bikeRack(b, x, z) {
    const M = this.M, y = this.pavingHeight(b);
    for (const d of [z - .3, z + .3]) b.tube(M.steel, x, y, d, x, y + .55, d, .018, STC.steel);
    b.tube(M.steel, x, y + .55, z - .3, x, y + .55, z + .3, .018, STC.steel);
    b.tube(M.steel, x, y + .05, z - .6, x, y + .05, z + .6, .02, STC.steel);
  }
  bike(b, x, z, k) {
    const M = this.M, cols = [0xa11d1d, 0x1d3f8a, 0x222222, 0xd8d8d8, 0x2f6e3c, 0x6a2a6e], c = cols[k % cols.length];
    // Spodný okraj 18-uholníkového kolesa siaha 6,5 mm pod lokálnu nulu.
    // Pri ŽST prechádzajú pod kolesami aj 3 mm zvýšené pásy dlažby.
    b.push(x + 0.18, this.pavingHeight(b) + (b.F === this.A ? .009 : .007), z, Math.PI / 2 + (k % 2 ? 0.05 : -0.05));
    for (const s of [-0.53, 0.53]) { const g = new THREE.TorusGeometry(0.34, 0.022, 5, 18).translate(s, 0.35, 0); b.add(M.paint, g, 0x151515, 0); b.tube(M.steel, s, 0.35, -0.02, s, 0.35, 0.02, 0.012, STC.steel); }
    b.tube(M.paint, -0.53, 0.35, 0, -0.05, 0.38, 0, 0.022, c); b.tube(M.paint, -0.05, 0.38, 0, 0.42, 0.85, 0, 0.022, c); b.tube(M.paint, -0.53, 0.35, 0, -0.12, 0.82, 0, 0.02, c);
    b.tube(M.paint, -0.12, 0.82, 0, 0.42, 0.85, 0, 0.022, c); b.tube(M.paint, 0.42, 0.85, 0, 0.53, 0.35, 0, 0.02, c); b.tube(M.paint, -0.05, 0.38, 0, -0.12, 0.82, 0, 0.022, c);
    b.box(M.paint, -0.24, 0.86, -0.06, -0.02, 0.92, 0.06, 0x111111, 0); b.tube(M.steel, 0.42, 0.85, 0, 0.36, 1.0, 0, 0.018, STC.steel); b.tube(M.steel, 0.36, 1.0, -0.28, 0.36, 1.0, 0.28, 0.016, 0x333333);
    if (k % 3 === 0) b.box(M.paint, 0.48, 0.78, -0.16, 0.78, 0.98, 0.16, 0x2a2a2a, 0);
    b.pop();
  }
  // pouličná lampa: sivý stĺp, n ramien (1–2), svietidlo „kobra“
  streetLamp(b, x, z, ry, n = 1, H = 8.6) {
    const M = this.M; b.push(x, 0, z, ry);
    b.cyl(M.metal, 0, 0, 0, 0.11, H, 0x8f9496, 10, 0.065); b.cyl(M.metal, 0, 0, 0, 0.16, 0.9, 0x7f8486, 10, 0.13);
    for (let k = 0; k < n; k++) { const s = n === 2 ? (k ? 1 : -1) : 1, L = 1.5; b.tube(M.metal, 0, H - 0.4, 0, 0, H + 0.05, s * L * 0.6, 0.045, 0x8f9496); b.tube(M.metal, 0, H + 0.05, s * L * 0.6, 0, H + 0.12, s * L, 0.04, 0x8f9496);
      b.push(0, H + 0.1, s * (L + 0.3), s > 0 ? 0 : Math.PI); b.add(M.metal, new THREE.SphereGeometry(0.34, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.75, 0.35, 1.25), 0x6d7275, 0); b.box(M.emis, -0.18, -0.03, -0.32, 0.18, 0.0, 0.32, 0xffffff, 0); b.pop();
      b.lamp(0, H, s * (L + 0.3), 0); }
    b.pop();
    b.coll(x - 0.15, 0, z - 0.15, x + 0.15, H, z + 0.15);
  }
}
// ---------------------------------------------------------------- napojenie na hru
{
  // stencil v cieľoch post-processingu (maska otvoru podchodu)
  const _sp = Game.prototype.setupPost;
  if (_sp) Game.prototype.setupPost = function () { const r = _sp.apply(this, arguments); const c = this.composer; if (c) for (const t of [c.renderTarget1, c.renderTarget2]) if (t && !t.stencilBuffer) { t.stencilBuffer = true; t.dispose(); } return r; };
}
{
  const _ap = Game.prototype.applyPBR;
  Game.prototype.applyPBR = function (T) { const r = _ap.call(this, T); if (this.station && this.pbrState !== 'error') try { this.station.applyPBR(T); } catch (e) { console.warn('stanica pbr', e); } return r; };
}
{
  const _ic = Game.prototype.initColliders;
  Game.prototype.initColliders = function () {
    try { const t0 = performance.now(); this.station = new StationArea(this); this.stationMs = Math.round(performance.now() - t0); } catch (e) { console.warn('stanica', e); this.station = null; }
    return _ic.call(this);
  };
}
// ---------------------------------------------------------------- koľajisko, nástupištia, prístrešky, trakčné vedenie, vlak
Object.assign(StationArea.prototype, {
  // koľaje z mapových dát (cls 20) v rámci stanice: [[s0,d0,s1,d1], ...]
  trackSegs(F, s0, s1, dMin, dMax) {
    const out = [], city = this.g.city;
    for (const L of city.lines) {
      if (L.cls !== 20) continue; const p = L.pts;
      for (let k = 0; k + 3 < p.length; k += 2) {
        let [a0, b0] = F.L(p[k], p[k + 1]), [a1, b1] = F.L(p[k + 2], p[k + 3]);
        if (a0 > a1) { [a0, a1] = [a1, a0]; [b0, b1] = [b1, b0]; }
        if (a1 < s0 || a0 > s1) continue; if (Math.max(b0, b1) < dMin || Math.min(b0, b1) > dMax) continue;
        const cl = (s) => b0 + (b1 - b0) * (s - a0) / Math.max(1e-6, a1 - a0);
        const sa = Math.max(a0, s0), sb = Math.min(a1, s1); if (sb - sa < 0.5) continue;
        out.push([sa, cl(sa), sb, cl(sb)]);
      }
    }
    return out;
  },
  // d koľaje najbližšej k dRef v mieste s
  trackD(segs, s, dRef) { let best = null, bd = 1e9; for (const [a0, b0, a1, b1] of segs) { if (s < a0 - 0.01 || s > a1 + 0.01) continue; const d = b0 + (b1 - b0) * (s - a0) / Math.max(1e-6, a1 - a0); if (Math.abs(d - dRef) < bd) { bd = Math.abs(d - dRef); best = d; } } return bd < 2.6 ? best : dRef; },
  buildTracks(b, segs) {
    const M = this.M, R = STN_DEF.rail, yB = R - 0.2, sl = [], sleeperG = new THREE.BoxGeometry(0.26, 0.16, 2.6);
    for (const [a0, b0, a1, b1] of segs) {
      const L = Math.hypot(a1 - a0, b1 - b0), ux = (a1 - a0) / L, uz = (b1 - b0) / L, nx = -uz, nz = ux;
      // štrkové lôžko (lichobežník)
      const P = (s, w, y) => [a0 + ux * s + nx * w, y, b0 + uz * s + nz * w];
      b.quad(M.ballast, P(0, -1.6, yB), P(0, 1.6, yB), P(L, 1.6, yB), P(L, -1.6, yB), 0xffffff, 2, 2);
      b.quad(M.ballast, P(0, 1.6, yB), P(0, 2.5, 0.0), P(L, 2.5, 0.0), P(L, 1.6, yB), 0xe8e8e8, 2, 2);
      b.quad(M.ballast, P(L, -1.6, yB), P(L, -2.5, 0.0), P(0, -2.5, 0.0), P(0, -1.6, yB), 0xe8e8e8, 2, 2);
      // koľajnice (hlava lesklá, stojina hrdzavá)
      const ang = Math.atan2(-uz, ux);
      for (const g of [-0.7525, 0.7525]) {
        const A = P(0, g, R), B2 = P(L, g, R);
        b.beam(M.metal, A[0], R - 0.075, A[2], B2[0], R - 0.075, B2[2], 0.06, 0.12, 0x6b5546);
        b.beam(M.steel, A[0], R - 0.012, A[2], B2[0], R - 0.012, B2[2], 0.068, 0.024, 0xb9b6b0);
        b.beam(M.metal, A[0], R - 0.13, A[2], B2[0], R - 0.13, B2[2], 0.15, 0.02, 0x5a4a3e);
      }
      for (let s = 0.3; s < L; s += 0.6) { const m4 = new THREE.Matrix4().makeRotationY(ang); m4.setPosition(a0 + ux * s, yB + 0.06, b0 + uz * s); sl.push(m4); }
    }
    b.instances(M.sleeper, sleeperG, sl, false);
  },
  // nástupište: obrys z hrán [s, dBack, dFront] (dFront = hrana pri koľaji), zóny dlažby
  platform(b, rows, opts) {
    const M = this.M, Y = STN_DEF.plat, n = rows.length;
    const top = [], side = [];
    for (let k = 0; k < n - 1; k++) {
      const [s0, p0, q0] = rows[k], [s1, p1, q1] = rows[k + 1];
      // telo (betón): bočné steny pri koľajach
      for (const [d0, d1, sg] of [[q0, q1, opts.front], [p0, p1, opts.back]]) {
        if (!sg) continue; const ok = sg > 0;
        if (ok) b.quad(M.concrete, [s0, 0, d0], [s1, 0, d1], [s1, Y, d1], [s0, Y, d0], 0xb5b3ad, 2, 2); else b.quad(M.concrete, [s1, 0, d1], [s0, 0, d0], [s0, Y, d0], [s1, Y, d1], 0xb5b3ad, 2, 2);
      }
      // zóny (vzdialenosť od hrany e): hrana 0–0.45 betón, 0.75–0.85 žltá čiara, 1.05–1.35 hmatový pás, zvyšok dlažba
      for (const [edge, other, sgn] of opts.edges) {
        const E0 = edge === 'q' ? q0 : p0, E1 = edge === 'q' ? q1 : p1, O0 = other === 'q' ? q0 : p0, O1 = other === 'q' ? q1 : p1, dir = sgn;
        const band = (e0, e1, mat, col, y = Y + 0.004) => b.quad(mat, [s0, y, E0 + dir * e0], [s1, y, E1 + dir * e0], [s1, y, E1 + dir * e1], [s0, y, E0 + dir * e1], col, mat === M.tactile ? 0.6 : 2, mat === M.tactile ? 0.6 : 2);
        const fix = (a, c) => dir > 0 ? [c, a] : [a, c];
        const q = (e0, e1, mat, col, y) => { const [x0, x1] = fix(e0, e1); band(x0, x1, mat, col, y); };
        q(0, 0.45, M.concrete, 0xd2d0ca);
        q(0.45, 0.75, M.paver, 0xffffff); q(0.75, 0.85, M.paint, STC.yellow, Y + 0.006); q(0.85, 1.05, M.paver, 0xffffff);
        q(1.05, 1.35, M.tactile, 0xe0a040); q(1.35, opts.paverW || 2.2, M.paver, 0xffffff);
      }
      if (opts.tileZone) { const [t0, t1] = opts.tileZone; b.quad(M.tile, [s0, Y + 0.002, t0], [s1, Y + 0.002, t0], [s1, Y + 0.002, t1], [s0, Y + 0.002, t1], 0xffffff, 2.4, 2.4); }
      // podklad celej plochy
      b.quad(M.concrete, [s0, Y, Math.max(p0, q0)], [s1, Y, Math.max(p1, q1)], [s1, Y, Math.min(p1, q1)], [s0, Y, Math.min(p0, q0)], 0x9c9a95, 2, 2);
      b.coll(s0, 0, Math.min(p0, q0, p1, q1), s1, Y, Math.max(p0, q0, p1, q1));
    }
    // čelá
    for (const [s, p, q] of [rows[0], rows[n - 1]]) { b.quad(M.concrete, [s, 0, p], [s, 0, q], [s, Y, q], [s, Y, p], 0xb5b3ad, 2, 2); b.quad(M.concrete, [s, 0, q], [s, 0, p], [s, Y, p], [s, Y, q], 0xb5b3ad, 2, 2); }
  },
  // betónový prístrešok na bielych stĺpoch (d0..d1 šírka strechy, stĺpy v dc), y = spodok strechy
  slabCanopy(b, s0, s1, d0, d1, dc, y, step, opts = {}) {
    const M = this.M, Y0 = STN_DEF.plat, th = 0.28;
    b.box(M.concrete, s0, y, d0, s1, y + th, d1, 0xd8d8d4, 2);
    b.box(M.ceil, s0, y - 0.01, d0, s1, y, d1, 0xd4d6d6, 0);
    for (const d of [d0, d1]) if (!(opts.noFascia === d)) b.box(M.panel, s0 - 0.04, y - 0.22, d - 0.05, s1 + 0.04, y + th + 0.28, d + 0.05, 0xc4c8ca, 1.5);
    b.box(M.panel, s0 - 0.05, y - 0.22, d0, s0, y + th + 0.28, d1, 0xc4c8ca, 1.5); b.box(M.panel, s1, y - 0.22, d0, s1 + 0.05, y + th + 0.28, d1, 0xc4c8ca, 1.5);
    b.box(M.metal, s0, y + th, d0 + 0.05, s1, y + th + 0.05, d1 - 0.05, 0x55585a, 0);
    for (let s = s0 + step / 2; s < s1; s += step) {
      if (opts.skip && s > opts.skip[0] && s < opts.skip[1]) continue;
      b.box(M.paint, s - 0.22, Y0, dc - 0.22, s + 0.22, y, dc + 0.22, STC.white, 0);
      b.box(M.paint, s - 0.3, y - 0.25, dc - 0.3, s + 0.3, y, dc + 0.3, STC.white, 0);
      b.coll(s - 0.23, Y0, dc - 0.23, s + 0.23, y, dc + 0.23);
    }
    // žiarivkové pásy + svetelné škvrny na dlažbe
    for (const dl of opts.lights || [(d0 + d1) / 2]) {
      for (let s = s0 + 2.5; s < s1 - 1.5; s += 5) {
        b.box(M.paint, s - 0.75, y - 0.1, dl - 0.1, s + 0.75, y, dl + 0.1, 0xb0b4b6, 0);
        b.box(M.emis, s - 0.68, y - 0.115, dl - 0.06, s + 0.68, y - 0.1, dl + 0.06, 0xffffff, 0);
        b.quad(M.fpool, [s - 2.6, Y0 + 0.02, dl + 2.2], [s + 2.6, Y0 + 0.02, dl + 2.2], [s + 2.6, Y0 + 0.02, dl - 2.2], [s - 2.6, Y0 + 0.02, dl - 2.2], 0xffffff, 5.2, 4.4);
      }
      for (let s = s0 + 8; s < s1 - 4; s += 24) b.lamp(s, y - 0.2, dl, 2);
    }
  },
  bench(b, s, d, ry = 0) {
    const M = this.M, Y = STN_DEF.plat; b.push(s, Y, d, ry);
    for (const x of [-0.75, 0.75]) { b.box(M.metal, x - 0.04, 0, -0.25, x + 0.04, 0.45, 0.2, STC.dgrey, 0); b.box(M.metal, x - 0.04, 0.45, 0.12, x + 0.04, 0.9, 0.2, STC.dgrey, 0); }
    for (let k = 0; k < 4; k++) b.box(M.metal, -0.95, 0.43, -0.22 + k * 0.1, 0.95, 0.46, -0.15 + k * 0.1, 0x7c8286, 0);
    for (let k = 0; k < 3; k++) b.box(M.metal, -0.95, 0.55 + k * 0.11, 0.16, 0.95, 0.62 + k * 0.11, 0.2, 0x7c8286, 0);
    b.pop(); b.coll(s - 0.95, Y, d - 0.3, s + 0.95, Y + 0.9, d + 0.3);
  },
  // zavesená tabuľa (odchody / názov) pod strechou
  hangSign(b, key, key2, s, d, y, w, h, ry = 0) {
    const M = this.M; b.push(s, y, d, ry);
    b.box(M.metal, -w / 2 - 0.05, -h / 2 - 0.05, -0.07, w / 2 + 0.05, h / 2 + 0.05, 0.07, 0x2b2e31, 0);
    for (const x of [-w / 3, w / 3]) b.box(M.metal, x - 0.02, h / 2, -0.02, x + 0.02, h / 2 + 0.6, 0.02, 0x2b2e31, 0);
    this.signQuad(b, key, 0, 0, 0.075, w, h, 0); this.signQuad(b, key2 || key, 0, 0, -0.075, w, h, Math.PI);
    b.pop();
  },
  buildRail(b) {
    const M = this.M, Y = STN_DEF.plat, A = this.A, segs = this.trackSegs(A, -150, 300, -60, 6);
    this.buildTracks(b, segs);
    // štrk medzi koľajami (koľajisko)
    b.flat(M.ballast, [[-150, -6], [300, -6], [300, -52], [-150, -52]], 0.012, 0xb8b0a6, 2);
    const t1 = (s) => this.trackD(segs, s, -10.6), t4 = (s) => this.trackD(segs, s, -25.4), t5 = (s) => this.trackD(segs, s, -35.0);
    this.t1 = t1; this.t4 = t4; this.t5 = t5;
    const E = 1.65, ss = [];
    // --- 1. nástupište pri budove
    for (let s = -62; s <= 176; s += 8) ss.push(Math.min(176, s));
    this.platform(b, ss.map((s) => [s, 0.0, t1(s) + E]), { front: -1, back: 0, edges: [['q', 'p', 1]], tileZone: [0.0, -4.7], paverW: 4.2 });
    // zadná hrana mimo budovy: zábradlie + čelo
    b.quad(M.concrete, [-62, 0, 0], [0, 0, 0], [0, Y, 0], [-62, Y, 0], 0xb5b3ad, 2, 2); b.quad(M.concrete, [68.6, 0, 0], [176, 0, 0], [176, Y, 0], [68.6, Y, 0], 0xb5b3ad, 2, 2);
    this.railX(b, -60, -0.5, 0.15, Y, Y, M.paint, 0x5a4030, 1.05, 2.0); this.railX(b, 69.2, 174, 0.15, Y, Y, M.paint, 0x5a4030, 1.05, 2.0);
    // prechod z priechodu na nástupište: schody (južná polovica) + rampa s nerezovým zábradlím (severná polovica)
    for (let k = 0; k < 4; k++) { const y = 0.05 + (Y - 0.05) * (k + 1) / 4, d = 1.75 - k * 0.42; b.box(M.concrete, 56.2, 0, d - 0.42, 58.0, y, d, STC.granite, 1); b.box(M.paint, 56.2, y - 0.004, d - 0.07, 58.0, y + 0.004, d, STC.yellow, 0); }
    this.slopeColl(b, 57.1, 1.85, 57.1, 0.02, 0.0, Y, 1.8);
    b.push(58.2, 0, 0, Math.PI / 2); this.rampX(b, -7.8, 0.0, 0.0, 2.1, 0.05, Y, M.tile, 0xd8aa8a); b.pop();
    b.push(58.1, 0, 0, Math.PI / 2); this.railX(b, -7.8, 0.0, 0, 0.05, Y, M.steel, STC.steel, 0.95, 1.4); b.pop();
    // prístrešok 1. nástupišťa: betónový na bielych stĺpoch (pri 2-podlažnej časti), oceľový s polykarbonátom pri krídle
    this.slabCanopy(b, -42, 30, -6.9, 0.0, -1.7, 4.15, 7.5, { lights: [-4.6], noFascia: 0.0 });
    this.steelCanopy(b, 30.0, 76.0, 0.0, -5.6, 3.72, 3.55);
    // zábradlie pozdĺž hrany oceľového prístrešku (foto 08) a schodisko do podchodu za ním
    this.railX(b, 30.4, 55.6, -6.0, Y, Y, M.paint, 0x4a3328, 1.05, 1.6); this.railX(b, 61.4, 75.6, -6.0, Y, Y, M.paint, 0x4a3328, 1.05, 1.6);

    // lavičky a tabule na 1. nástupišti
    for (const s of [-30, -8, 14]) this.bench(b, s, -3.2, Math.PI);
    this.hangSign(b, 'board1', 'board1', 6, -4.6, 3.3, 1.9, 0.48); this.hangSign(b, 'board1', 'board1', 44, -4.2, 3.2, 1.9, 0.48);
    this.hangSign(b, 'plat', 'plat', -24, -4.6, 3.35, 2.2, 0.34); this.hangSign(b, 'plat', 'plat', 22, -4.6, 3.35, 2.2, 0.34);
    // --- ostrovné nástupište medzi 4. a 5. koľajou
    const si = []; for (let s = -70; s <= 186; s += 8) si.push(Math.min(186, s));
    const rowsI = si.map((s) => [s, t5(s) + E, t4(s) - E]);
    this.platform(b, rowsI, { front: 1, back: -1, edges: [['q', 'p', -1], ['p', 'q', 1]], paverW: 2.0 });
    const dcI = (s) => (t4(s) + t5(s)) / 2;
    for (let k = 0; k < rowsI.length - 1; k++) { const [s0] = rowsI[k], [s1] = rowsI[k + 1], c0 = dcI(s0), c1 = dcI(s1); b.quad(M.tile, [s0, Y + 0.003, c0 + 1.2], [s1, Y + 0.003, c1 + 1.2], [s1, Y + 0.003, c1 - 1.2], [s0, Y + 0.003, c0 - 1.2], 0xffffff, 2.4, 2.4); }
    const dI = dcI(60);
    this.slabCanopy(b, -40, 152, dI - 3.4, dI + 3.4, dI, 4.6, 8.0, { lights: [dI - 1.9, dI + 1.9], skip: [-13, -3] });
    for (const s of [8, 56, 104]) this.hangSign(b, 'board3', 'board5', s, dI, 3.75, 1.9, 0.48);
    for (const s of [-20, 32, 80, 130]) this.hangSign(b, 'plat', 'plat', s, dI, 3.8, 2.2, 0.34);
    for (const s of [16, 44, 88, 116]) { this.bench(b, s, dI - 0.9, 0); this.bench(b, s + 2.2, dI + 0.9, Math.PI); }
    // výťah a vstup do podchodu (sklo, tmavé rámy)
    this.liftTower(b, -1.2, dI, Y);
    this.stairHousing(b, -12.0, -3.6, dI - 1.3, dI + 1.3, Y);
    b.push(-3.6, Y, dI, Math.PI); this.pit(b, 8.4, 2.6, 4.2, 'tile'); b.pop();
    // --- trakčné vedenie
    this.catenary(b, segs);
    // --- vlak pri ostrovnom nástupišti (4. koľaj)
    this.train(b, 150, t4);
    // --- odstavené cisternové vozne na zadnej koľaji (modré cisterny – foto 01)
    const t7 = (s) => this.trackD(segs, s, -40.6);
    for (let k = 0; k < 6; k++) this.tankWagon(b, 30 + k * 13.4, t7, k);
  },
  // šachta schodiska do podchodu: lokálne x = smer zostupu (0 = horný schod), šírka w (z = ±w/2), hĺbka D pod hornou úrovňou (y = 0)
  pit(b, L, w, D, floor = 'tile') {
    const M = this.M, hw = w / 2, nS = Math.ceil(D / 0.165), rise = D / nS, tread = 0.3, Ls = nS * tread, wallC = 0xd9d6cf;
    // maska otvoru (tesne nad povrchom)
    b.quad(M.hole, [0, 0.07, hw], [L, 0.07, hw], [L, 0.07, -hw], [0, 0.07, -hw], 0xffffff, 1, 1);
    b.quad(M.holeD, [0, 0.07, hw], [L, 0.07, hw], [L, 0.07, -hw], [0, 0.07, -hw], 0xffffff, 1, 1);
    // schody (masívne), žlté hrany na prvom a poslednom
    for (let k = 0; k < nS; k++) { const x0 = k * tread, y = -(k + 1) * rise; b.box(M.pit, x0, -D - 0.3, -hw, x0 + tread, y, hw, 0xb9b6ae, 1); if (k === 0 || k === nS - 1) b.box(M.pitEmis === null ? M.pit : M.pit, x0, y - 0.005, -hw, x0 + 0.06, y + 0.005, hw, STC.yellow, 0); }
    // podesta a podlaha podchodu
    b.box(M.pitTile, Ls, -D - 0.3, -hw, L + 6, -D, hw, 0xd2c8bc, 2.4);
    // bočné steny (obklad), čelná stena so vstupom do tunela
    for (const z of [-hw, hw]) b.box(M.pit, -0.2, -D - 0.3, z - (z > 0 ? 0 : 0.2), L + 6, 0.0, z + (z > 0 ? 0.2 : 0), wallC, 1.5);
    b.box(M.pit, -0.2, -D - 0.3, -hw, 0, 0, hw, wallC, 1.5);
    b.box(M.pit, L, -D + 2.6, -hw, L + 6, 0, hw, 0xcfccc4, 1.5); // strop tunela (pod koľajiskom)
    b.box(M.pitDark, L + 5.9, -D, -hw, L + 6, -D + 2.6, hw, 0, 0);
    // svetlá v stenách a strope, madlá
    for (let x = 1.5; x < L + 5; x += 2.6) { const y = x < Ls ? -x / tread * rise + 2.2 : -D + 2.3; b.box(M.pitEmis, x - 0.4, Math.min(-0.3, y), -hw + 0.205, x + 0.4, Math.min(-0.25, y + 0.06), -hw + 0.22, 0xffffff, 0); }
    for (let x = L + 0.8; x < L + 5.5; x += 2.2) b.box(M.pitEmis, x - 0.5, -D + 2.58, -0.08, x + 0.5, -D + 2.6, 0.08, 0xffffff, 0);
    for (const z of [-hw + 0.25, hw - 0.25]) b.tube(M.steel, 0, 0.9 - 0.2, z, Ls, -D + 0.9, z, 0.025, STC.steel);
    // kolízia: otvor zablokovaný (do podzemia sa nedá zísť – terén je plný)
    b.coll(0, 0, -hw, L, 1.1, hw);
  },
  // podchod vľavo (južne) od budovy: zastrešený vstup s výťahom (podľa Street View, ktoré poslal používateľ)
  buildUnderpass(b) {
    const M = this.M, s0 = -14.6, s1 = -1.2, d0 = 0.4, d1 = 13.2, y = 3.75, col = 0xa8acae;
    // šachta: zostup od ulice (d = 11.2) ku koľajisku
    b.push(-8.0, 0, 11.2, Math.PI / 2); this.pit(b, 9.0, 3.2, 3.4, 'tile'); b.pop();
    // parapetné múriky s nerezovým madlom okolo otvoru
    for (const [a, c, e, f] of [[-9.85, -9.6, 2.0, 11.2], [-6.4, -6.15, 2.0, 11.2], [-9.85, -6.15, 1.75, 2.0]]) { b.box(M.concrete, a, 0, e, c, 1.0, f, 0xd6d0c4, 1.2); b.coll(a, 0, e, c, 1.0, f); }
    for (const sx of [-9.72, -6.28]) b.tube(M.steel, sx, 1.05, 2.0, sx, 1.05, 11.2, 0.028, STC.steel);
    this.liftTower(b, -4.2, 4.2, 0);
    // prístrešok: plochá doska s hrubou atikou na štíhlych sivých stĺpoch (páry) so šikmými vzperami
    b.box(M.concrete, s0, y, d0, s1, y + 0.32, d1, 0xc9c9c5, 2); b.box(M.ceil, s0, y - 0.01, d0, s1, y, d1, 0xd8d8d4, 0);
    for (const [a, c, e, f] of [[s0 - 0.05, s1 + 0.05, d0 - 0.05, d0], [s0 - 0.05, s1 + 0.05, d1, d1 + 0.05], [s0 - 0.05, s0, d0, d1], [s1, s1 + 0.05, d0, d1]]) b.box(M.panel, a, y - 0.15, e, c, y + 0.55, f, 0xc9cccd, 1.5);
    for (const sx of [s0 + 0.7, s1 - 0.7]) for (const d of [d0 + 0.6, (d0 + d1) / 2, d1 - 0.6]) {
      for (const o of [-0.17, 0.17]) b.box(M.paint, sx + o - 0.09, 0, d - 0.12, sx + o + 0.09, y, d + 0.12, col, 0);
      b.beam(M.paint, sx, y - 1.1, d, sx + (sx < -8 ? 2.2 : -2.2), y, d, 0.14, 0.2, col);
      b.coll(sx - 0.3, 0, d - 0.15, sx + 0.3, y, d + 0.15);
    }
    for (const d of [d0 + 3, d1 - 3]) for (let sx = s0 + 2; sx < s1 - 1; sx += 3.3) { b.box(M.emis, sx - 0.5, y - 0.03, d - 0.06, sx + 0.5, y - 0.01, d + 0.06, 0xffffff, 0); b.quad(M.fpool, [sx - 2, 0.06, d + 2], [sx + 2, 0.06, d + 2], [sx + 2, 0.06, d - 2], [sx - 2, 0.06, d - 2], 0xffffff, 4, 4); }
    b.lamp((s0 + s1) / 2, y - 0.2, (d0 + d1) / 2, 1);
    // tabuľa odchodov nad vstupom, kamera
    this.hangSign(b, 'board1', 'board1', -8.0, 11.8, 2.95, 1.9, 0.48, 0);
    // dlažba so širokým červeným pásom, stĺpiky, zastávka (červený rám s tabuľkou), lavička
    b.flat(M.square, [[-17, 0.4], [-4, 0.4], [-4, 17.9], [-17, 17.9]], 0.035, 0xffffff, 3.2);
    for (const [a, c, e, f] of [[-17, -4, 13.6, 14.2], [-17, -4, 15.9, 16.3]]) b.flat(M.square, [[a, e], [c, e], [c, f], [a, f]], 0.038, 0xa65a48, 3.2);
    for (let x = -15.8; x < -3; x += 2.15) this.bollard(b, x, 17.4);
    b.push(-3.2, 0, 16.6, 0); for (const z of [-0.25, 0.25]) b.box(M.paint, -0.04, 0, z - 0.04, 0.04, 2.4, z + 0.04, 0xb3261e, 0); b.box(M.paint, -0.04, 2.4, -0.29, 0.04, 2.48, 0.29, 0xb3261e, 0); b.box(M.paint, -0.05, 1.9, -0.22, 0.05, 2.35, 0.22, 0xf2f2f2, 0); this.signQuad(b, 'bay1', 0.06, 2.12, 0, 0.3, 0.3, Math.PI / 2); b.pop();
    b.push(-2.2, 0, 15.0, 0); b.box(M.metal, -0.9, 0, -0.25, 0.9, 0.45, 0.2, STC.dgrey, 0); b.box(M.paint, -0.95, 0.43, -0.25, 0.95, 0.48, 0.25, 0x7a5232, 0); b.box(M.paint, -0.95, 0.5, 0.18, 0.95, 0.9, 0.24, 0x7a5232, 0); b.pop();
    // bicykle pri južnom krídle (Street View)
    for (let k = 0; k < 7; k++) { const x = 2.4 + k * 0.85; this.bikeRack(b, x, 13.2); if (k % 2 === 0) this.bike(b, x, 13.2, k + 1); }
  },
  steelCanopy(b, s0, s1, dW, dF, yW, yF) {
    const M = this.M, Y = STN_DEF.plat, br = 0x3d2b22, ys = (d) => yW + (yF - yW) * (d - dW) / (dF - dW);
    b.box(M.metal, s0, yF - 0.26, dF - 0.1, s1, yF, dF + 0.1, br, 0);
    b.box(M.panel, s0, yF - 0.35, dF - 0.16, s1, yF + 0.32, dF - 0.1, 0xb9bec0, 1.5);
    for (let s = s0 + 0.2; s <= s1 + 0.01; s += 4.6) { b.box(M.metal, s - 0.09, Y, dF + 0.15, s + 0.09, yF - 0.26, dF + 0.33, br, 0); b.coll(s - 0.1, Y, dF + 0.15, s + 0.1, yF, dF + 0.33); }
    for (let s = s0 + 0.1; s <= s1; s += 1.55) b.beam(M.metal, s, ys(dW) - 0.06, dW, s, yF - 0.08, dF, 0.07, 0.14, br);
    for (const d of [dW - 0.3, (dW + dF) / 2, dF + 0.25]) b.beam(M.metal, s0, ys(d) + 0.02, d, s1, ys(d) + 0.02, d, 0.05, 0.05, br);
    this.roofPoly(b, [[s0, ys(dF) + 0.06, dF], [s0, ys(dW) + 0.06, dW], [s1, ys(dW) + 0.06, dW], [s1, ys(dF) + 0.06, dF]], [0, 0, 1], 0xffffff, M.poly);
    for (let s = s0 + 2; s < s1 - 1; s += 4.6) { b.box(M.emisW, s - 0.5, ys(dW - 2.8) - 0.12, dW - 2.9, s + 0.5, ys(dW - 2.8) - 0.08, dW - 2.7, 0xffffff, 0); }
    b.lamp((s0 + s1) / 2, yF - 0.2, (dW + dF) / 2, 1);
  },
  // schodisko dolu do podchodu (tmavý otvor) medzi d0..d1
  stairsDown(b, s0, s1, d0, d1, Y) {
    const M = this.M;
    b.quad(M.paint, [s0, Y + 0.01, d1], [s1, Y + 0.01, d1], [s1, Y + 0.01, d0], [s0, Y + 0.01, d0], 0x0b0c0d, 1, 1);
    for (let k = 0; k < 4; k++) { const s = s1 - 0.35 - k * 0.3, y = Y - 0.05 - k * 0.17; b.box(M.concrete, s - 0.3, y - 0.05, d0 + 0.05, s, y, d1 - 0.05, 0x8a8984, 1); b.box(M.paint, s - 0.06, y - 0.004, d0 + 0.05, s, y + 0.004, d1 - 0.05, STC.yellow, 0); }
  },
  liftTower(b, s, d, Y) {
    const M = this.M, w = 2.4, h = 4.6, fr = 0x2b2e31;
    b.box(M.glass, s - w / 2, Y, d - w / 2, s + w / 2, Y + h, d + w / 2, 0x6a7d88, 1);
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(M.metal, s + x * w / 2 - 0.06, Y, d + z * w / 2 - 0.06, s + x * w / 2 + 0.06, Y + h + 0.3, d + z * w / 2 + 0.06, fr, 0);
    for (const y of [Y + 1.0, Y + 2.4, Y + h]) for (const z of [-1, 1]) b.box(M.metal, s - w / 2, y - 0.04, d + z * w / 2 - 0.05, s + w / 2, y + 0.04, d + z * w / 2 + 0.05, fr, 0);
    b.box(M.metal, s - w / 2 - 0.1, Y + h, d - w / 2 - 0.1, s + w / 2 + 0.1, Y + h + 0.35, d + w / 2 + 0.1, 0x8d9295, 0);
    b.coll(s - w / 2, Y, d - w / 2, s + w / 2, Y + h, d + w / 2);
  },
  stairHousing(b, s0, s1, d0, d1, Y) {
    const M = this.M, fr = 0x2b2e31, h = 2.6;
    for (const d of [d0, d1]) { b.box(M.concrete, s0, Y, d - 0.1, s1, Y + 0.9, d + 0.1, 0xc9c9c4, 1); b.box(M.glass, s0, Y + 0.9, d - 0.02, s1, Y + h, d + 0.02, 0x7a8c96, 1); for (let s = s0; s <= s1 + 0.01; s += 2.5) b.box(M.metal, s - 0.05, Y, d - 0.06, s + 0.05, Y + h, d + 0.06, fr, 0); b.coll(s0, Y, d - 0.1, s1, Y + h, d + 0.1); }
    b.box(M.glass, s0 - 0.2, Y + h, d0 - 0.3, s1 + 0.2, Y + h + 0.06, d1 + 0.3, 0x8fa0a8, 1);
    b.box(M.metal, s0 - 0.2, Y + h + 0.06, d0 - 0.3, s1 + 0.2, Y + h + 0.16, d0 - 0.2, fr, 0); b.box(M.metal, s0 - 0.2, Y + h + 0.06, d1 + 0.2, s1 + 0.2, Y + h + 0.16, d1 + 0.3, fr, 0);
    b.box(M.glass, s0 - 0.02, Y + 0.9, d0, s0 + 0.02, Y + h, d1, 0x7a8c96, 1); b.coll(s0 - 0.05, Y, d0, s0 + 0.05, Y + h, d1);
  },
  catenary(b, segs) {
    const M = this.M, R = STN_DEF.rail, yC = R + 5.5, yM = R + 6.7, mastC = 0x8a8f90;
    const dA = -7.5, dB = this.t5(60) - 2.6 - 0.2, dZ = -50.5;
    for (const s of [-110, -55, 0, 55, 110, 165, 220]) {
      for (const d of [dA, dZ]) { b.box(M.metal, s - 0.16, 0, d - 0.16, s + 0.16, 9.6, d + 0.16, mastC, 0); b.box(M.concrete, s - 0.4, 0, d - 0.4, s + 0.4, 0.3, d + 0.4, 0x9a9a96, 1); b.coll(s - 0.2, 0, d - 0.2, s + 0.2, 9.6, d + 0.2); }
      // priehradový nosník priečneho poľa
      for (const y of [8.4, 9.3]) b.box(M.metal, s - 0.05, y - 0.05, dZ, s + 0.05, y + 0.05, dA, mastC, 0);
      for (const z of [-0.35, 0.35]) for (const y of [8.4, 9.3]) b.box(M.metal, s + z - 0.03, y - 0.03, dZ, s + z + 0.03, y + 0.03, dA, mastC, 0);
      for (let d = dA, k = 0; d > dZ; d -= 1.05, k++) { const d2 = Math.max(dZ, d - 1.05); b.beam(M.metal, s, k % 2 ? 8.4 : 9.3, d, s, k % 2 ? 9.3 : 8.4, d2, 0.04, 0.04, mastC); }
      // závesy nad koľajami
      for (const [a0, b0, a1, b1] of segs) { if (s < a0 || s > a1) continue; const d = b0 + (b1 - b0) * (s - a0) / (a1 - a0); if (d > dA || d < dZ) continue; b.line([s, 8.4, d, s, yM, d, s, yM, d, s, yC, d + 0.25]); b.box(M.metal, s - 0.02, yC + 0.1, d - 0.02, s + 0.02, yM, d + 0.02, 0x555555, 0); }
    }
    // trolejový a nosný drôt, vešiaky
    for (const [a0, b0, a1, b1] of segs) {
      const zig = (s) => 0.25 * Math.sin(s / 55 * Math.PI);
      for (let s = a0; s < a1; s += 9) { const s2 = Math.min(a1, s + 9), d = (x) => b0 + (b1 - b0) * (x - a0) / (a1 - a0); b.line([s, yC, d(s) + zig(s), s2, yC, d(s2) + zig(s2), s, yM, d(s), s2, yM, d(s2), s2, yM, d(s2), s2, yC, d(s2) + zig(s2)]); }
    }
  },
  // cisternový voz (12,9 m): podvozky, rám, modrá cisterna s dómom, lávky, graffiti
  tankWagon(b, s0, tD, k) {
    const M = this.M, R = STN_DEF.rail, L = 12.9, sm = s0 + L / 2, d = tD(sm), ry = -Math.atan2(tD(s0 + L) - tD(s0), L), dark = 0x2b2a28;
    const blue = [0x2c5fa6, 0x2a58a0, 0x3366b0][k % 3];
    b.push(sm, R, d, ry);
    for (const x of [-4.2, 4.2]) { b.box(M.metal, x - 1.2, 0.3, -1.1, x + 1.2, 0.95, 1.1, dark, 0); for (const xx of [x - 0.9, x + 0.9]) for (const z of [-0.75, 0.75]) b.add(M.metal, new THREE.CylinderGeometry(0.46, 0.46, 0.12, 12).rotateX(Math.PI / 2).translate(xx, 0.46, z), 0x3a3a3a, 0); }
    b.box(M.metal, -L / 2, 0.95, -1.3, L / 2, 1.2, 1.3, dark, 0);
    for (const x of [-L / 2, L / 2]) { b.box(M.metal, x - 0.15, 0.9, -1.4, x + 0.15, 1.25, 1.4, dark, 0); for (const z of [-0.85, 0.85]) b.cyl(M.metal, x + Math.sign(x) * 0.25, 0.9, z, 0.17, 0.05, 0x666666, 10); }
    b.add(M.paint, new THREE.CylinderGeometry(1.42, 1.42, L - 1.2, 20).rotateZ(Math.PI / 2).translate(0, 2.65, 0), blue, 0);
    for (const x of [-(L - 1.2) / 2, (L - 1.2) / 2]) b.add(M.paint, new THREE.SphereGeometry(1.42, 20, 8).scale(0.35, 1, 1).translate(x, 2.65, 0), blue, 0);
    b.cyl(M.paint, 0, 3.9, 0, 0.42, 0.45, blue, 14); b.box(M.metal, -1.0, 4.05, -0.6, 1.0, 4.1, 0.6, 0x888888, 0);
    for (const x of [-3, 3]) { b.box(M.metal, x - 0.08, 1.2, -1.45, x + 0.08, 2.65, 1.45, dark, 0); }
    if (k % 2 === 0) { const gc = [0xd23a8a, 0xf2c330, 0x2fbf9a, 0xf07030][k % 4]; b.add(M.paint, new THREE.CylinderGeometry(1.435, 1.435, 3.6, 20, 1, true, Math.PI * 0.15, Math.PI * 0.55).rotateZ(Math.PI / 2).translate(-1.5 + k * 0.3, 2.65, 0), gc, 0); }
    b.pop();
    b.coll(s0, R + 0.3, d - 1.45, s0 + L, R + 4.1, d + 1.45);
  },
  // vlak: rušeň (červeno-biely, čelom na sever) + 4 vozne; s0 = predné čelo rušňa
  train(b, s0, tD) {
    const M = this.M, R = STN_DEF.rail, red = 0xc4231d, white = 0xf2f2ef, dark = 0x2a2c2e, grey = 0x8b8f92;
    const car = (sa, len, loco) => {
      const sb = sa + len, sm = (sa + sb) / 2, d = tD(sm), ry = -Math.atan2(tD(sb) - tD(sa), len);
      b.push(sm, R, d, ry); const hl = len / 2, w = 1.5, y0 = 1.05, y1 = loco ? 4.15 : 4.05;
      // podvozky
      for (const x of [-hl + 3.2, hl - 3.2]) { b.box(M.metal, x - 1.4, 0.35, -1.15, x + 1.4, 1.0, 1.15, dark, 0); for (const xx of [x - 1.1, x + 1.1]) for (const z of [-0.75, 0.75]) b.add(M.metal, new THREE.CylinderGeometry(0.46, 0.46, 0.14, 14).rotateX(Math.PI / 2).translate(xx, 0.46, z), 0x3a3a3a, 0); }
      b.box(M.metal, -hl + 0.3, 0.85, -w + 0.1, hl - 0.3, y0, w - 0.1, dark, 0);
      // skriňa
      b.box(M.paint, -hl, y0, -w, hl, y1 - 0.35, w, loco ? red : red, 0);
      b.box(M.paint, -hl + 0.02, y1 - 0.35, -w + 0.1, hl - 0.02, y1, w - 0.1, loco ? red : 0xd9dadb, 0);
      if (!loco) {
        for (const z of [-1, 1]) {
          b.box(M.paint, -hl + 0.3, 2.1, z * (w + 0.002) - 0.01, hl - 0.3, 3.05, z * (w + 0.002) + 0.01, white, 0);
          for (let x = -hl + 3.5; x < hl - 3.4; x += 1.95) b.box(M.glass, x - 0.78, 2.2, z * (w + 0.005) - 0.012, x + 0.78, 2.95, z * (w + 0.005) + 0.012, 0x1a2228, 0);
          for (const x of [-hl + 1.6, hl - 1.6]) b.box(M.paint, x - 0.55, 1.2, z * (w + 0.006) - 0.012, x + 0.55, 3.1, z * (w + 0.006) + 0.012, 0x8e1914, 0);
        }
        for (const x of [-hl, hl]) b.box(M.metal, x - 0.12, 1.3, -0.65, x + 0.12, 3.4, 0.65, dark, 0);
      } else {
        // rušeň: biele pruhy, čelné okná, pantograf
        for (const z of [-1, 1]) { b.box(M.paint, -hl + 2.5, 1.55, z * (w + 0.003) - 0.012, hl - 2.5, 1.85, z * (w + 0.003) + 0.012, white, 0); b.box(M.paint, -hl + 3.0, 2.6, z * (w + 0.003) - 0.012, hl - 3.0, 3.2, z * (w + 0.003) + 0.012, white, 0); for (const x of [-hl + 1.1, hl - 1.1]) b.box(M.glass, x - 0.45, 2.55, z * (w + 0.005) - 0.012, x + 0.45, 3.3, z * (w + 0.005) + 0.012, 0x1a2228, 0); }
        for (const x of [-hl, hl]) { const sx = Math.sign(x); b.box(M.glass, x - sx * 0.02 - 0.02, 2.75, -1.25, x - sx * 0.02 + 0.02, 3.55, 1.25, 0x1a2228, 0); b.box(M.paint, x - 0.03, 1.15, -1.45, x + 0.03, 2.5, 1.45, white, 0); for (const z of [-0.95, 0.95]) b.box(M.emis, x + sx * 0.02 - 0.02, 1.45, z - 0.16, x + sx * 0.02 + 0.02, 1.6, z + 0.16, 0xffffff, 0); }
        b.box(M.metal, -3, y1, -0.9, 3, y1 + 0.15, 0.9, grey, 0);
        // pantograf zdvihnutý k trolejovému drôtu (5,5 m nad temenom)
        for (const z of [-0.35, 0.35]) { b.beam(M.metal, -1.9, y1 + 0.18, z, -0.3, 4.95, z * 0.4, 0.05, 0.05, dark); b.beam(M.metal, -0.3, 4.95, z * 0.4, 0.35, 5.42, 0, 0.04, 0.04, dark); }
        b.box(M.metal, -2.1, y1 + 0.15, -0.45, -1.7, y1 + 0.25, 0.45, dark, 0); b.box(M.metal, 0.25, 5.42, -0.95, 0.45, 5.48, 0.95, 0x404040, 0);
      }
      b.pop();
      b.coll(sa, R + 0.4, d - 1.5, sb, R + y1, d + 1.5);
    };
    let s = s0 - 19.5; car(s, 19.5, true); for (let k = 0; k < 4; k++) { s -= 26.7; car(s, 26.4); }
  },
});
// ---------------------------------------------------------------- autobusová stanica, pergola, kiosk, park s fontánou
Object.assign(StationArea.prototype, {
  // zvýšený ostrovček s obrubníkom (polygon proti smeru hodín), červené obrubníky pri stanovištiach
  island(b, pts, h, redEdges = []) {
    const M = this.M;
    b.flat(M.paver, pts, h, 0xe6e6e6, 2);
    for (let k = 0; k < pts.length; k++) {
      const [ax, az] = pts[k], [bx, bz] = pts[(k + 1) % pts.length], L = Math.hypot(bx - ax, bz - az), nx = (bz - az) / L, nz = -(bx - ax) / L;
      const red = redEdges.includes(k);
      b.quad(M.concrete, [ax, 0, az], [bx, 0, bz], [bx, h, bz], [ax, h, az], red ? 0xb03a2e : 0xbab8b2, 1, 1);
      b.quad(M.concrete, [ax, h + 0.002, az], [bx, h + 0.002, bz], [bx - nx * 0.25, h + 0.002, bz - nz * 0.25], [ax - nx * 0.25, h + 0.002, az - nz * 0.25], red ? 0xc0392b : 0xc9c7c1, 1, 1);
    }
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    // Šikmá hrana pri pergole nesmie mať neviditeľný obdĺžnik vo vozovke.
    const corners = pts.map(([x,z]) => [x-(x0+x1)/2,z-(z0+z1)/2]);
    b.coll(x0, 0, z0, x1, h, z1, 0, corners);
  },
  // široký prístrešok AS: stĺpy v strede (dc), strecha s čiernou atikou, nápis na čelách
  busCanopy(b, s0, s1, d0, d1, dc, y, yI) {
    const M = this.M, fh = 0.95;
    b.box(M.ceil, s0, y, d0, s1, y + 0.12, d1, 0x4a4c4e, 0);
    b.box(M.concrete, s0 + 0.2, y + 0.12, d0 + 0.2, s1 - 0.2, y + fh - 0.1, d1 - 0.2, 0x55575a, 2);
    for (const [a, c, e, f] of [[s0 - 0.05, s1 + 0.05, d0 - 0.06, d0], [s0 - 0.05, s1 + 0.05, d1, d1 + 0.06], [s0 - 0.06, s0, d0, d1], [s1, s1 + 0.06, d0, d1]]) {
      b.box(M.metal, a, y - 0.05, e, c, y + fh, f, STC.black, 0);
      for (const yy of [y + 0.3, y + 0.62]) b.box(M.metal, a - (a < s0 ? 0.01 : 0), yy, e - (e < d0 ? 0.01 : 0), c + (c > s1 ? 0.01 : 0), yy + 0.03, f + (f > d1 ? 0.01 : 0), 0x0e0f10, 0);
    }
    for (let s = s0 + 3.2; s < s1 - 1; s += 6.0) {
      b.box(M.panel, s - 0.32, yI, dc - 0.2, s + 0.32, y, dc + 0.2, STC.cladding, 1.5);
      b.box(M.paint, s - 0.36, yI, dc - 0.24, s + 0.36, yI + 0.12, dc + 0.24, 0x6d7072, 0);
      b.coll(s - 0.33, yI, dc - 0.21, s + 0.33, y, dc + 0.21);
    }
    // podhľad so svietidlami a svetelné škvrny
    for (let s = s0 + 1.8; s < s1 - 1; s += 3.6) for (const d of [d0 + 2.0, d1 - 2.0]) { b.box(M.emis, s - 0.5, y - 0.02, d - 0.07, s + 0.5, y, d + 0.07, 0xffffff, 0); b.quad(M.fpool, [s - 2.2, yI + 0.02, d + 2.0], [s + 2.2, yI + 0.02, d + 2.0], [s + 2.2, yI + 0.02, d - 2.0], [s - 2.2, yI + 0.02, d - 2.0], 0xffffff, 4.4, 4.0); }
    for (let s = s0 + 6; s < s1; s += 18) b.lamp(s, y - 0.2, dc, 1);
  },
  busBench(b, s, d, ry, yI) { const M = this.M; b.push(s, yI, d, ry); b.box(M.metal, -0.9, 0.42, -0.22, 0.9, 0.47, 0.22, 0x9aa0a4, 0); b.box(M.metal, -0.9, 0.55, 0.2, 0.9, 0.9, 0.24, 0x9aa0a4, 0); for (const x of [-0.8, 0.8]) b.box(M.metal, x - 0.03, 0, -0.2, x + 0.03, 0.9, 0.22, STC.dgrey, 0); b.pop(); },
  // biele rúrkové zábradlie (zábrany pre chodcov) z bodu do bodu
  whiteRail(b, ax, az, bx, bz, y = 0) {
    const M = this.M, L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 2.0));
    // zábradlie nesmie zasahovať do vozovky (kontrola podľa mapových ciest)
    if (typeof roadUnder === 'function') for (let k = 0; k <= 8; k++) { const t = k / 8, [wx, , wz] = b.world(ax + (bx - ax) * t, 0, az + (bz - az) * t), r = roadUnder(this.g.city, wx, wz); if (r && r.d < r.hw + 0.25) { this.railsSkipped = (this.railsSkipped || 0) + 1; return; } }
    for (let k = 0; k <= n; k++) { const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; b.tube(M.paint, x, y, z, x, y + 1.05, z, 0.03, STC.white); }
    for (const h of [1.05, 0.35]) b.tube(M.paint, ax, y + h, az, bx, y + h, bz, 0.028, STC.white);
    for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n; b.tube(M.paint, ax + (bx - ax) * t0, y + 0.7, az + (bz - az) * t0, ax + (bx - ax) * t1, y + 0.7, az + (bz - az) * t1, 0.018, STC.white); }
    b.push(ax, 0, az, -Math.atan2(bz - az, bx - ax)); b.coll(0, y, -0.05, L, y + 1.05, 0.05); b.pop();
  },
  buildBus(b) {
    const M = this.M, YI = 0.15;
    // ostrovčeky nástupíšť
    this.island(b, [[-1.0, -2.5], [47.6, -2.5], [47.6, 8.9], [-1.0, 8.9]], YI, [0, 2]);
    this.island(b, [[0.4, -13.7], [48.9, -13.7], [48.9, -7.4], [0.4, -7.4]], YI, [2]);
    // prístrešky
    this.busCanopy(b, -0.4, 47.3, -0.3, 10.7, 5.2, 4.35, YI);
    for (const [s, ry] of [[-0.47, -Math.PI / 2], [47.37, Math.PI / 2]]) this.signQuad(b, 'as', s, 4.35 + 0.47, 5.2, 7.2, 1.27, ry);
    // úzky konzolový prístrešok nad chodníkom (stĺpy pri západnej hrane)
    { const y = 3.95, d0 = -13.1, d1 = -7.1; b.box(M.paint, 0.6, y, d0, 48.6, y + 0.1, d1, 0x3a3c3e, 0); for (const [a, c] of [[d0 - 0.05, d0], [d1, d1 + 0.05]]) b.box(M.metal, 0.55, y - 0.05, a, 48.65, y + 0.75, c, STC.black, 0); b.box(M.metal, 0.55, y - 0.05, d0, 0.6, y + 0.75, d1, STC.black, 0); b.box(M.metal, 48.6, y - 0.05, d0, 48.65, y + 0.75, d1, STC.black, 0);
      for (let s = 2.5; s < 48; s += 6) { b.box(M.panel, s - 0.28, YI, -12.75, s + 0.28, y, -12.35, STC.cladding, 1.5); b.coll(s - 0.28, YI, -12.75, s + 0.28, y, -12.35); }
      for (let s = 2.0; s < 48; s += 3.6) { b.box(M.emis, s - 0.45, y - 0.02, -9.2, s + 0.45, y, -9.06, 0xffffff, 0); b.quad(M.fpool, [s - 2, YI + 0.02, -7.6], [s + 2, YI + 0.02, -7.6], [s + 2, YI + 0.02, -11.2], [s - 2, YI + 0.02, -11.2], 0xffffff, 4, 3.6); }
      this.signQuad(b, 'as', 0.53, y + 0.36, -10.1, 3.4, 0.6, -Math.PI / 2); b.lamp(24, y - 0.2, -10, 1); }
    // lavičky, tabule stanovíšť, automat na lístky, odchody
    for (let s = 6.2; s < 46; s += 6) { this.busBench(b, s, 4.25, 0, YI); this.busBench(b, s, 6.15, Math.PI, YI); }
    for (let s = 5.5; s < 46; s += 12) this.busBench(b, s, -12.0, Math.PI, YI);
    const bays = [[3.0, -7.5, 1], [14.4, -7.5, 2], [25.6, -7.5, 3], [6.5, -2.5, 4], [17.5, -2.5, 5], [28.5, -2.5, 6], [5.0, 8.9, 7], [11.0, 8.9, 8], [17.0, 8.9, 9], [23.0, 8.9, 10], [29.0, 8.9, 11], [35.0, 8.9, 12]];
    this.baySigns = [];
    for (const [s, d, k] of bays) { const out = d > 0 ? 1 : -1, dd = d < -5 ? d - 0.2 : d + out * 0.0; this.baySigns.push([k, b.world(s - 3, YI + 2.0, dd - out * 0.35), b.world(s + 3, YI + 2.0, dd - out * 0.35), b.world(s, YI + 2.55, dd - out * 0.35)]); b.cyl(M.metal, s, YI, dd - out * 0.35, 0.04, 2.8, STC.dgrey, 8); this.signQuad(b, 'bay' + k, s + 0.05, YI + 2.55, dd - out * 0.35, 0.42, 0.42, Math.PI / 2); this.signQuad(b, 'bay' + k, s - 0.05, YI + 2.55, dd - out * 0.35, 0.42, 0.42, -Math.PI / 2); }
    b.push(1.6, YI, 2.0, Math.PI / 2); b.box(M.paint, -0.45, 0, -0.3, 0.45, 1.75, 0.3, 0xe8e8e6, 0); b.box(M.paint, -0.47, 0.0, -0.32, 0.47, 0.35, 0.32, 0xb3261e, 0); b.box(M.lit, -0.3, 1.1, -0.315, 0.3, 1.5, -0.3, 0x99c0ff, 0); b.pop(); b.coll(1.3, YI, 1.55, 1.9, YI + 1.75, 2.45);
    this.hangSign(b, 'board5', 'board3', 2.6, 5.2, 3.5, 1.8, 0.45, Math.PI / 2);
    this.signQuad(b, 'tt', 3.2, YI + 1.45, 5.0 - 0.21, 0.55, 0.75, Math.PI);
    // biele zábradlia pri južnom konci (oddelenie chodníka od vozovky)
    this.whiteRail(b, -1.6, -14.2, -1.6, -8.0); this.whiteRail(b, 49.4, -13.9, 49.4, -7.6); this.whiteRail(b, -1.6, 9.4, -1.6, 13.6);
    this.whiteRail(b, -14.0, -15.0, -3.2, -15.0);
    // vysoké pouličné lampy pri AS (foto 03, 17) a reklamný citylight (foto 07)
    this.streetLamp(b, -5.0, -9.6, 0, 1, 8.6); this.streetLamp(b, 22.0, 15.2, Math.PI / 2, 1, 8.6); this.streetLamp(b, 46.0, -16.0, -Math.PI / 2, 1, 8.6);
    b.push(-38, 0, -6.5, Math.PI / 2); b.box(M.metal, -0.75, 0.25, -0.12, 0.75, 2.45, 0.12, 0x6c7074, 0); b.box(M.metal, -0.08, 0, -0.08, 0.08, 0.3, 0.08, 0x6c7074, 0); this.signQuad(b, 'ad', 0, 1.35, 0.125, 1.3, 2.06, 0); this.signQuad(b, 'ad', 0, 1.35, -0.125, 1.3, 2.06, Math.PI); b.box(M.paint, 0.55, 2.2, 0.122, 0.72, 2.38, 0.13, STC.red, 0); b.pop();
    b.push(-38, 0, -6.5, Math.PI / 2); b.coll(-0.75, 0, -0.12, 0.75, 2.45, 0.12); b.pop();
    // pergola pri nástupišti s čakárňou (južný ostrov medzi vjazdmi)
    // ostrovček medzi vjazdmi (trojuholník), pergola čelom k oblúku cesty na juhozápad (foto 13, 14)
    this.island(b, [[-11.8, 14.2], [-3.0, 14.2], [-3.0, 25.8], [-11.8, 18.9]], YI);
    { const ry = Math.atan2(0.785, 0.62); b.push(-11.8, 0, 18.9, ry); this.pergola(b, 0.7, 3.3, 0.5, 8.3, YI); this.parkLamp(b, -0.6, -0.4); this.parkLamp(b, -0.6, 9.2, 4.6, false); b.pop(); }
    // kiosk (biele a čierne panely) + krytý stojan na bicykle + výdajný box zásielok
    this.busForecourt(b);
    this.kiosk(b, -21.1, -6.1, 32.1, 38.3);
  },
  // Pohľad z A. Hlinku (máj 2025). Os s ide na fotke zľava doprava.
  // Pás pred budovami ostáva priechodný aj pri obsadenom parkovisku.
  busForecourt(b) {
    const M=this.M, W=0xebece9, dark=0x30373b, y=this.pavingHeight(b);
    const floor=(x,z,X,Z,h,color,mat=M.paver)=>b.flat(mat,[[x,z],[x,Z],[X,Z],[X,z]],h,color,2);
    floor(-24,31.7,29.9,46.8,y,0xd7d5ce);
    // Dlažba pri nadväzujúcom chodníku, sokel a priečniky výkladov trafiky.
    floor(-24,46.76,29.9,47.78,.092,0xcac9be);
    b.boxc(M.metal,-13.6,.33,38.326,15,.42,.048,0x64686a);
    for(let k=0;k<6;k++){
      const x=-19.9+k*2.4;
      b.boxc(M.metal,x,1.68,38.37,.043,1.58,.045,0x9ba5a7);
      b.boxc(M.metal,x,2.05,38.37,1.79,.042,.04,0xa0a3a6);
      b.boxc(M.metal,x,.89,38.4,1.82,.052,.21,0x858789);
      for(let k=0;k<6;k++)b.boxc(M.metal,x,2.09+k*.06,38.38,1.71,.031,.034,0x535955);
    }
    // Vodiaci pás prechádza od priechodu na sever k nástupištiam.
    for(const [x,z,X,Z] of [[-21,44.1,19.65,44.45],[19.3,31.8,19.65,44.1],[-2.15,31.8,-1.8,44.1],[19.3,44.45,19.65,48.6],[19.65,48.25,25.9,48.6],[25.55,48.6,25.9,50.35]]){
      floor(x,z,X,Z,Z>47?.13:y+.009,0xb36151,M.dots);
    }
    const post=(s,d,h)=>{
      b.boxc(M.paint,s,h/2,d,.135,h,.135,W);
      b.boxc(M.metal,s,y+.07,d,.18,.14,.18,0x93999a);
      b.boxc(M.metal,s,y+.012,d,.25,.024,.25,dark);
      b.coll(s-.085,0,d-.085,s+.085,h,d+.085);
    };
    // Otvorené portály, pozinkovaný lem, lamely, spádovaná krytina a zvody.
    const arcade=(s0,s1,d0,d1,h,n)=>{
      const w=s1-s0,mid=(s0+s1)/2;
      for(let j=0;j<=n;j++){
        const s=s0+w*j/n;
        for(const d of [d0,d1])post(s,d,h);
        b.boxc(M.paint,s,h-.095,(d0+d1)/2,.12,.19,d1-d0+.22,W);
        if(j<n){
          b.boxc(M.emis,s+w/n/2,h-.07,d1-.64,.92,.035,.075,W);
          for(let k=1;k<=5;k++)b.boxc(M.paint,s+w/n*k/6,h+.05,(d0+d1)/2,.068,.1,d1-d0+.16,W);
        }
      }
      for(const d of [d0,d1])b.boxc(M.paint,mid,h,d,w+.28,.23,.15,W);
      b.boxc(M.metal,mid,h+.14,(d0+d1)/2,w+.28,.07,d1-d0+.23,0x687579);
      b.boxc(M.paint,mid,h+.13,d1+.1,w+.31,.12,.09,W);
      b.tube(M.paint,s1-.13,y,d1,s1-.13,h+.1,d1,.048,0xc3c8c8);
    };
    arcade(-5.95,6.65,36,41,2.96,4);
    // Písmená stoja na oceľovej lište nad vstupom.
    b.boxc(M.metal,-1.35,3.18,41,8.85,.06,.12,dark);
    for(let i=0;i<6;i++)b.boxc(M.metal,-5.35+i*1.6,3.45,40.98,.034,.65,.045,dark);
    this.signQuad(b,'asp',-1.35,3.59,41.12,8.65,1.36,0);
    this.parkLamp(b,3.78,42.02,3.85,false);
    this.parkLamp(b,-6.2,42.15,3.85,false);
    // Fasáda bufetu s priznanými špárami, zasunutým vstupom a obslužným oknom.
    const panel=(a,z,A,Z,h)=>{
      b.box(M.paint,a,y,z,A,h,Z,W);
      b.box(M.metal,a-.02,y,z-.02,A+.02,.39,Z+.02,0x666d71,0);
      b.box(M.metal,a-.1,h,z-.1,A+.1,h+.14,Z+.1,dark,0);
      b.coll(a,0,z,A,h,Z);
      for(let x=a+1.24;x<A-.1;x+=1.24)b.boxc(M.paint,x,(h+.39)/2,Z+.006,.021,h-.39,.014,0x767c7c);
      for(let t=1.05;t<h;t+=.72)b.boxc(M.paint,(a+A)/2,t,Z+.008,A-a,.022,.018,0x8d9595);
    };
    panel(6.8,34.9,10.48,41,3.77);
    panel(10.48,34.9,13.55,39.6,3.25);
    panel(13.55,34.9,17.4,41,3.77);
    b.box(M.metal,10.46,3.14,39.5,13.56,3.27,41.06,0x838a8d,0);
    b.boxc(M.emisW,12,3.12,40.44,1,.035,.09,W);
    for(const x of [11.36,12.67]){
      b.boxc(M.paint,x,1.45,39.67,1.27,2.63,.1,dark);
      b.boxc(M.glass,x,1.47,39.735,1.14,2.39,.04,0xc8d7dc);
      b.boxc(M.steel,x+(x<12?.48:-.48),1.35,39.83,.04,.5,.05,W);
      b.boxc(M.paint,x,1.08,39.77,1.12,.06,.02,0xedc765);
    }
    // Otváracie hodiny, poštová schránka, vetracia mriežka a prah.
    this.signQuad(b,'ad',11.34,1.84,39.79,.39,.59,0);
    b.boxc(M.concrete,12,.144,39.95,3,.084,.51,0x898c8b);
    for(let j=0;j<7;j++)b.boxc(M.metal,16.78,.65+j*.056,41.026,.62,.034,.045,0x707575);
    b.boxc(M.metal,8.52,1.3,41.07,.38,.32,.115,0x969da1);
    b.boxc(M.paint,8.52,1.39,41.133,.3,.026,.015,dark);
    this.signQuad(b,'bufet',15.48,2.73,41.04,1.63,.76,0);
    this.signQuad(b,'no',7.23,2.81,41.04,.47,.27,0);
    this.signQuad(b,'tt',7.62,1.78,41.04,.65,.87,0);
    for(const side of [1,-1]){
      const x=side>0?17.42:6.78;
      for(let i=0;i<3;i++){
        const d=36.15+i*1.72;
        b.boxc(M.paint,x,1.81,d,.08,1.67,1.69,dark);
        b.boxc(M.glass,x+side*.05,1.86,d,.05,1.45,1.57,0xaabdc7);
        b.boxc(M.metal,x+side*.17,1.03,d,.42,.055,1.7,0xb2b9ba);
      }
    }
    arcade(17.65,22.3,35.6,41.35,2.94,1);
    // Druhý pavilón a kryté stojany s diagonálnymi vzperami.
    panel(22.55,35.25,25.86,40.68,2.94);
    arcade(22.56,29.52,41.1,45.55,2.64,2);
    for(const x of [22.56,26.04,29.52]){
      for(const dz of [-1,1])b.beam(M.paint,x,1.68,43.32,x,2.6,43.32+dz*1.17,.085,.085,W);
      post(x,43.32,2.6);
    }
    for(let i=0;i<6;i++){
      const s=23.18+i*1.1;
      this.bikeRack(b,s,43.3);
      if(i!==3)this.bike(b,s,43.3,i+1);
    }
    this.streetLamp(b,21.5,47,0,1,8.4);
    // Osvetlený rozpis spojov pri vstupnej bráne.
    for(const x of [-4.98,-3.48])b.boxc(M.metal,x,1.19,36.75,.056,2.2,.06,dark);
    b.boxc(M.metal,-4.23,1.66,36.75,1.63,1.28,.13,dark);
    for(const x of [-4.61,-3.85])this.signQuad(b,'tt',x,1.68,36.83,.71,1.08,0);
    b.boxc(M.emis,-4.23,2.29,36.84,1.48,.036,.058,W);
    b.coll(-5.07,y,36.65,-3.4,2.3,36.87);
    // Drevené lavičky, nízke výsadbové ostrovy a živý plot pod prístreškom.
    for(const x of [4.1,15.3,23.96]){
      const z=x>20?41.5:42.52;
      for(const dx of [-.8,.8])b.boxc(M.metal,x+dx,.41,z,.074,.62,.48,dark);
      for(let j=0;j<4;j++)b.boxc(M.paint,x,.61,z-.21+j*.136,2.15,.06,.116,0x935335);
      for(let j=0;j<3;j++)b.boxc(M.paint,x,.8+j*.123,z-.26,2.15,.105,.06,0x9a5938);
      b.coll(x-1,y,z-.25,x+1,.99,z+.25);
    }
    for(const [x,z,w] of STN_DEF.beds){
      b.boxc(M.concrete,x,.118,z,w,.16,1.13,0x908679);
      floor(x-w/2+.065,z-.5,x+w/2-.065,z+.5,.203,0x49392a,M.concrete);
    }
    // Parkovisko napojené zo severnej obslužnej komunikácie.
    floor(29.9,32.7,47.8,47,.09,0x686967,M.concrete);
    for(let i=0;i<=6;i++){
      const s=30.56+i*2.75;
      floor(s,40.69,s+.094,46.25,.1,0xe7e6d9,M.paint);
      if(i===6)break;
      const [x,z]=this.B.W(s+1.38,43.48);
      this.g.city.bays.push({x,z,rot:this.B.ang+(i%3===0?Math.PI:0),taken:i!==4,cross:true,paint:i*3,station:true});
    }
    b.cyl(M.metal,30.23,.1,46.2,.044,2.88,0xbfc4c5);
    this.signQuad(b,'parking',30.23,2.63,46.26,.74,.74,0);
    // Spevnené odstavné plochy medzi vnútornou cestou a nástupišťami.
    floor(-2.6,13.85,48.5,25.85,.059,0x656462,M.concrete);
    // Tri rovnobežné státia vzadu. Pred čelami zostáva voľný priestor na výjazd.
    for(let i=0;i<=3;i++){
      const d=14+i*3.9;
      floor(32.4,d,47.5,d+.095,.069,0xe3deca,M.paint);
      if(i<3)this.busDisplay(b,40.5,d+1.995,[0xf2f2ef,0xe6a423,0x30a8bd][i],i);
    }
    floor(47.4,14,47.5,25.79,.069,0xe3deca,M.paint);
  },
  // Statické modely sa zlúčia s geometriou stanice podľa materiálu.
  busDisplay(b,s,d,col,id) {
    const M=this.M,K=0x141b21,trim=0x303940,silver=0xb3bfc4;
    const accent=[0x287090,0x282e34,0xd4e7e9][id];
    b.push(s,.06,d);
    const box=(x,y,z,w,h,l,c,m=M.paint)=>b.boxc(m,x,y,z,w,h,l,c);
    const panel=(x,y,z,w,h,ang,u,v,du,dv,flip=false)=>{
      const geo=new THREE.PlaneGeometry(w,h),uv=geo.attributes.uv;
      for(let i=0;i<4;i++)uv.setXY(i,(u+1+(flip?1-uv.getX(i):uv.getX(i))*(du-2))/1024,1-(v+1+(1-uv.getY(i))*(dv-2))/1024);
      b.push(x,y,z,ang);b.add(M.bus,geo,0xffffff,0);b.pop();
    };
    const front=-Math.PI/2,back=-front;
    b.flat(M.paint,[[-5.9,-1.29],[5.9,-1.29],[5.9,1.29],[-5.9,1.29]],.005,0x292827);
    box(0,.35,0,11.44,.31,1.78,K);
    // Karoséria so zaoblenými rohmi a výrezmi na pneumatiky.
    const shell=new THREE.Shape();
    shell.moveTo(-5.84,.32);
    for(const x of [-3.34,3.58]){
      shell.lineTo(x-.57,.32);shell.lineTo(x-.57,.51);
      shell.absarc(x,.51,.57,Math.PI,0,true);shell.lineTo(x+.57,.32);
    }
    shell.lineTo(5.8,.32);shell.quadraticCurveTo(5.89,.32,5.89,.52);
    shell.lineTo(5.89,2.77);shell.quadraticCurveTo(5.89,2.96,5.68,2.96);
    shell.lineTo(-5.64,2.96);shell.quadraticCurveTo(-5.86,2.96,-5.86,2.74);
    shell.lineTo(-5.91,1.06);shell.lineTo(-5.91,.54);shell.closePath();
    const skin=new THREE.ExtrudeGeometry(shell,{depth:2.33,curveSegments:7,bevelSegments:2,bevelThickness:.045,bevelSize:.034});
    b.add(M.paint,skin.translate(0,0,-1.165),col,0);
    // Klimatizácia a dvojica strešných prielezov.
    box(.6,3.08,0,3.8,.19,1.78,0xcacbc6);
    for(const x of [-3.55,4.35]){
      box(x,3,0,.92,.07,1.05,trim);box(x,3.06,0,.86,.06,.98,0xdadcd9);
    }
    for(let i=0;i<13;i++)box(-1+i*.265,3.18,0,.16,.018,1.39,trim);
    box(-5.914,1.93,0,.072,1.84,2.32,K);
    panel(-5.955,1.795,0,2.246,1.346,front,3,3,633,382);
    this.signQuad(b,'busAS',-5.958,2.65,0,1.94,.294,front);
    box(-5.93,.44,0,.115,.155,2.25,trim);
    box(-5.946,.91,0,.05,.083,2.21,accent);
    box(-5.952,.711,0,.062,.27,1.06,K);
    for(let i=0;i<4;i++)box(-5.991,.62+i*.06,0,.019,.016,1.04,silver,M.metal);
    box(-6,.72,0,.036,.16,.24,trim);
    box(-6.026,.722,0,.024,.044,.18,silver);
    // Zadná maska, servisný otvor motora, EČV a tretie brzdové svetlo.
    box(5.932,2.07,0,.04,1.42,2.28,K);
    panel(5.957,2.15,0,2.12,1.04,back,8,399,304,257);
    panel(5.936,1.025,0,1.76,.55,back,812,14,202,624);
    box(5.95,.43,0,.09,.19,2.26,trim);
    box(5.95,2.809,0,.033,.055,.69,0xb42520);
    for(const [x,y,a] of [[-5.995,.454,front],[5.943,.63,back]])
      panel(x,y,0,.53,.115,a,404,678+id*78,316,68);
    for(const dir of [-1,1]){
      const z=dir*1.215,angle=dir===1?0:Math.PI;
      box(0,2.069,z,11.58,1.408,.022,K);
      box(0,1.258,z,11.57,.14,.026,accent);
      box(0,1.137,z,11.57,.032,.024,trim);
      for(let j=0;j<8;j++){
        const x=-5.04+j*1.44;
        if(dir===-1&&[0,3,7].includes(j)){
          box(x,1.533,z,1.399,2.428,.052,K);
          for(const a of [-.331,.331]){
            panel(x+a,1.56,dir*1.247,.586,2.155,angle,651,9,147,639,a<0);
            box(x+a,.386,dir*1.247,.619,.037,.019,silver);
          }
          box(x+.716,1.08,dir*1.255,.057,.086,.02,0xc99528);
        }else{
          panel(x,2.073,dir*1.232,1.376,1.224,angle,8+(j%2)*320,398,304,258);
          if(![1,6].includes(j)){
            box(x+.705,.725,z,.012,.751,.014,trim);
            box(x,.419,z,1.397,.092,.03,trim);
            box(x,1.015,z,.138,.035,.025,trim);
            box(x,.654,z,.117,.05,.03,0xeb9834);
          }
        }
      }
      if(dir===1)panel(5.04,.8,1.239,1.25,.592,angle,810,12,206,630);
      for(const x of [-3.34,3.58]){
        const cylinder=(r,width,offset,color,mat=M.paint,segments=24)=>{
          const geo=new THREE.CylinderGeometry(r,r,width,segments).rotateX(Math.PI/2);
          b.add(mat,geo.translate(x,.512,dir*offset),color,0);
        };
        cylinder(.555,.09,.981,0x090b0e);
        cylinder(.51,.32,1.091,0x181a1d);
        cylinder(.447,.022,1.25,0x242629);
        cylinder(.312,.044,1.264,silver,M.metal);
        cylinder(.277,.02,1.284,0x76828b);
        cylinder(.16,.069,1.293,silver,M.metal);
        cylinder(.108,.077,1.304,trim);
        const arch=new THREE.TorusGeometry(.579,.024,5,20,Math.PI);
        b.add(M.paint,arch.translate(x,.512,dir*1.215),trim,0);
        for(let i=0;i<10;i++){
          const a=Math.PI*i/5;
          for(const [r,rad,depth,c] of [[.224,.035,1.297,K],[.13,.014,1.33,trim]]){
            const cap=new THREE.CircleGeometry(rad,8).rotateY(dir<0?Math.PI:0);
            b.add(M.paint,cap.translate(x+r*Math.cos(a),.512+r*Math.sin(a),dir*depth),c,0);
          }
        }
      }
      box(-5.954,.709,dir*.866,.065,.246,.602,K);
      panel(-5.99,.715,dir*.866,.589,.21,front,5,674,367,126,dir<0);
      panel(5.948,1.016,dir*1.049,.19,.749,back,745,680,111,302);
      b.tube(M.paint,-5.97,1.144,dir*.17,-5.97,1.48,dir*.85,.016,K);
      b.tube(M.paint,-5.98,1.32,dir*.5,-5.98,1.58,dir*1.01,.024,K);
      b.tube(M.paint,-5.44,2.65,z,-5.999,2.649,dir*1.48,.036,K);
      b.tube(M.paint,-5.999,2.649,dir*1.48,-6.038,2.36,dir*1.48,.03,K);
      box(-6.04,2.29,dir*1.48,.119,.436,.198,K);
      box(-5.977,2.29,dir*1.48,.012,.379,.162,silver,M.steel);
      for(const x of [-5.59,5.58])box(x,2.838,z,.136,.049,.028,0xdd8e23);
    }
    b.coll(-5.94,.27,-1.24,5.94,3,1.24);
    b.pop();
  },
  // pergola: biele stĺpy v dvoch radoch (sF predný, sB zadný), lamely, tmavá strecha, tabuľa nástupišťa na prednom nosníku
  pergola(b, sF, sB, d0, d1, YI) {
    const M = this.M, W = STC.white, y = 3.45, n = 3, ds = (d1 - d0) / n;
    for (let k = 0; k <= n; k++) { const d = d0 + k * ds; for (const s of [sF, sB]) { b.box(M.paint, s - 0.12, YI, d - 0.12, s + 0.12, y, d + 0.12, W, 0); b.coll(s - 0.13, YI, d - 0.13, s + 0.13, y, d + 0.13); } b.box(M.paint, sF - 0.35, y - 0.32, d - 0.08, sB + 0.35, y - 0.02, d + 0.08, W, 0); }
    for (const s of [sF, sB]) b.box(M.paint, s - 0.13, y - 0.02, d0 - 0.35, s + 0.13, y + 0.32, d1 + 0.35, W, 0);
    for (let s = sF - 0.2; s <= sB + 0.2; s += 0.45) b.box(M.paint, s - 0.04, y + 0.32, d0 - 0.3, s + 0.04, y + 0.42, d1 + 0.3, W, 0);
    b.box(M.paint, sF + 0.15, y + 0.42, d0 - 0.3, sB + 0.35, y + 0.6, d1 + 0.3, 0x1e2022, 0); // tmavá strecha nad lamelami
    b.box(M.metal, sF - 0.06, y + 0.32, d0 + 0.3, sF + 0.06, y + 0.4, d1 - 0.3, 0x8a8a8a, 0);
    this.signQuad(b, 'board1', sF - .16, y + .14, (d0 + d1) / 2, 1.74, .44, -Math.PI / 2);
    // sklenená zástena vzadu, lavičky, cestovné poriadky, svetlá
    b.box(M.glass, sB + 0.15, YI + 0.1, d0, sB + 0.19, y - 0.35, d1, 0x7a8c96, 1); b.coll(sB + 0.1, YI, d0, sB + 0.22, y, d1);
    for (let d = d0 + 1.3; d < d1 - 0.5; d += 2.6) this.busBench(b, (sF + sB) / 2 + 0.3, d, Math.PI / 2, YI);
    this.signQuad(b, 'tt', sB + 0.12, YI + 1.5, d0 + 0.9, 0.7, 0.95, -Math.PI / 2); this.signQuad(b, 'tt', sB + 0.12, YI + 1.5, d1 - 0.9, 0.7, 0.95, -Math.PI / 2);
    for (let d = d0 + 1.9; d < d1 - 1; d += 3.9) b.box(M.emisW, (sF + sB) / 2 - 0.25, y - 0.36, d - 0.05, (sF + sB) / 2 + 0.25, y - 0.34, d + 0.05, 0xffffff, 0);
    b.lamp((sF + sB) / 2, y - 0.4, (d0 + d1) / 2, 1);
    for (const d of [d0 - 0.9, d1 + 0.9]) { b.box(M.concrete, sF - 0.2, YI, d - 0.45, sF + 0.7, YI + 0.55, d + 0.45, 0x9a9893, 1); b.add(M.paint, new THREE.SphereGeometry(0.55, 8, 6).scale(1, 0.75, 1).translate(sF + 0.25, YI + 0.95, d), 0x2f4a2a, 0); }
  },
  kiosk(b, s0, s1, d0, d1) {
    const M = this.M, h = 3.3, W = 0xf1f1ef, K = 0x1b1c1d;
    // telo s panelmi (biele so špárami) a čierny pás s oknami na východe
    b.box(M.panel, s0, 0, d0, s1, h, d1, W, 1.5);
    b.box(M.paint, s0 - 0.08, h, d0 - 0.08, s1 + 0.08, h + 0.22, d1 + 0.08, W, 0);
    for (let s = s0 + 1.2; s < s1 - 0.6; s += 2.4) { b.box(M.paint, s - 0.9, 0.9, d1, s + 0.9, 2.5, d1 + 0.03, K, 0); b.box(M.glass, s - 0.8, 1.0, d1 + 0.03, s + 0.8, 2.4, d1 + 0.05, 0x1a2228, 0); }
    for (let s = s0 + 0.6; s < s1; s += 3.0) b.box(M.paint, s, 0.3, d0 - 0.03, s + 1.4, 2.8, d0, K, 0);
    b.box(M.lit, s1 + 0.0, 0.4, d0 + 1.2, s1 + 0.04, 2.6, d0 + 3.2, 0xffffff, 0);
    this.signQuad(b, 'kiosk', s1 + 0.06, 2.95, (d0 + d1) / 2, 3.6, 0.55, Math.PI / 2);
    this.signQuad(b, 'no', s1 + 0.06, 2.3, d1 - 0.6, 0.45, 0.25, Math.PI / 2);
    b.coll(s0, 0, d0, s1, h, d1);
    // krytý stojan na bicykle pozdĺž východnej strany (biela konštrukcia, polykarbonát, žľab)
    const e0 = d1, e1 = d1 + 2.7, yb = 2.55;
    for (let s = s0 + 0.3; s <= s1 - 0.2; s += 2.5) { b.box(M.paint, s - 0.08, 0, e1 - 0.16, s + 0.08, yb, e1, W, 0); b.beam(M.paint, s, yb, e0, s, yb - 0.12, e1, 0.1, 0.16, W); b.coll(s - 0.09, 0, e1 - 0.16, s + 0.09, yb, e1); }
    b.box(M.paint, s0 + 0.2, yb - 0.25, e1 - 0.18, s1 - 0.2, yb, e1 + 0.02, W, 0);
    this.roofPoly(b, [[s0 + 0.2, yb + 0.06, e1], [s0 + 0.2, yb + 0.14, e0], [s1 - 0.2, yb + 0.14, e0], [s1 - 0.2, yb + 0.06, e1]], [0, 0, 1], 0xffffff, M.poly);
    b.tube(M.paint, s0 + 0.2, yb - 0.05, e1 + 0.1, s1 - 0.2, yb - 0.05, e1 + 0.1, 0.05, W, 6);
    for (let k = 0; k < 11; k++) { const s = s0 + 1.0 + k * 1.3; this.bikeRack(b, s, (e0 + e1) / 2); if (k % 4 !== 2) { b.push(0, 0, 0, 0); this.bike(b, s, (e0 + e1) / 2, k + 2); b.pop(); } }
    // výdajný box zásielok + červený totem
    b.box(M.paint, s0 - 0.75, 0, d0 + 0.6, s0 - 0.1, 1.95, d0 + 3.0, 0x8f9498, 0);
    for (let k = 0; k < 4; k++) b.box(M.paint, s0 - 0.77, 0.2 + k * 0.42, d0 + 0.7, s0 - 0.75, 0.55 + k * 0.42, d0 + 2.9, 0xb8bcc0, 0);
    b.box(M.paint, s0 - 0.6, 0, d0 - 0.4, s0 - 0.25, 2.3, d0 + 0.2, 0x7a1a1e, 0); b.box(M.lit, s0 - 0.62, 1.2, d0 - 0.3, s0 - 0.6, 2.1, d0 + 0.1, 0xffffff, 0);
    b.coll(s0 - 0.8, 0, d0 - 0.4, s0 - 0.1, 2.3, d0 + 3.0);
    // dlažba so zakrivenou červenou hmatovou líniou (foto 12)
    b.flat(M.paver, [[s0 - 6, d0 - 4], [s1 + 2, d0 - 4], [s1 + 2, d1 + 4], [s0 - 6, d1 + 4]], 0.03, 0xe8e8e8, 2);
    const pts = []; for (let t = 0; t <= 1.001; t += 0.05) { const a = t * Math.PI / 2; pts.push([s0 - 1.5 - Math.cos(a) * 3.5, d1 + 3.0 - Math.sin(a) * 3.5 + 3.5]); }
    for (let k = 0; k < pts.length - 1; k++) { const [x0, z0] = pts[k], [x1, z1] = pts[k + 1]; const L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L * 0.3, nz = (x1 - x0) / L * 0.3; b.quad(M.dots, [x0 - nx, 0.04, z0 - nz], [x1 - nx, 0.04, z1 - nz], [x1 + nx, 0.04, z1 + nz], [x0 + nx, 0.04, z0 + nz], 0xc8352b, 0.6, 0.6); }
    // parkové lampy (tmavý stĺp, lucerna)
    for (const [s, d] of [[s0 - 5, d1 + 4.6], [s0 - 5, d0 - 3.5]]) this.parkLamp(b, s, d);
  },
  parkLamp(b, x, z, H = 4.6, light = true) {
    const M = this.M; b.cyl(M.metal, x, 0, z, 0.07, H, 0x2a2c2e, 8, 0.055); b.cyl(M.metal, x, 0, z, 0.12, 0.5, 0x2a2c2e, 8);
    b.cyl(M.metal, x, H, z, 0.08, 0.1, 0x2a2c2e, 8, 0.2); b.cyl(M.emis, x, H + 0.1, z, 0.2, 0.36, 0xffffff, 10, 0.13); b.cyl(M.metal, x, H + 0.46, z, 0.24, 0.12, 0x2a2c2e, 10, 0.05);
    if(light)b.lamp(x, H + 0.25, z, 3);
    b.coll(x - 0.08, 0, z - 0.08, x + 0.08, H, z + 0.08);
  },
  // park s fontánou: lotosová plastika v kruhovej nádrži, betónové lavice
  buildPark(b, cs, cd) {
    const M = this.M, R = 5.4;
    b.push(cs, 0, cd, 0);
    b.add(M.concrete, new THREE.CircleGeometry(10.5, 40).rotateX(-Math.PI / 2).translate(0, 0.03, 0), 0xc4c2bc, 2.5);
    b.add(M.concrete, new THREE.CylinderGeometry(R + 0.35, R + 0.35, 0.5, 40, 1, true).translate(0, 0.25, 0), 0xb9b7b1, 1.5);
    b.add(M.concrete, new THREE.CylinderGeometry(R, R, 0.5, 40, 1, true).translate(0, 0.25, 0), 0xa9a7a1, 1.5);
    b.add(M.concrete, new THREE.RingGeometry(R, R + 0.35, 40, 1).rotateX(-Math.PI / 2).translate(0, 0.5, 0), 0xcac8c2, 1.5);
    b.add(M.water, new THREE.CircleGeometry(R, 40).rotateX(-Math.PI / 2).translate(0, 0.32, 0), 0xffffff, 0);
    b.cyl(M.concrete, 0, 0.3, 0, 0.7, 0.55, 0x9b9993, 16);
    // lotosová plastika: 7 veľkých plechových lupeňov rozovretých do strán + púčik
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * Math.PI * 2 + 0.3, tilt = 0.55 + (k % 2) * 0.25;
      for (const [sc, col] of [[1, 0xc3c8cc], [0.985, 0x9ea4a8]]) {
        const g = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI, 0, Math.PI); g.scale(1.35 * sc, 0.09, 0.48 * sc); g.translate(1.35, 0, 0); g.rotateZ(tilt); g.translate(0.35, 0.85, 0); g.rotateY(a);
        b.add(M.steel, g, col, 0);
      }
    }
    b.add(M.steel, new THREE.SphereGeometry(0.42, 12, 8).scale(1, 1.6, 1).translate(0, 1.2, 0), 0xc9cdd0, 0);
    b.cyl(M.steel, 0, 0.85, 0, 0.18, 0.9, 0xc0c4c8, 10, 0.08);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.5, r = 8.6; b.push(Math.cos(a) * r, 0, Math.sin(a) * r, -a); b.box(M.concrete, -0.3, 0, -1.2, 0.3, 0.45, 1.2, 0xb4b2ac, 1); b.pop(); }
    b.coll(-R - 0.35, 0, -R - 0.35, R + 0.35, 0.5, R + 0.35); b.coll(-0.8, 0, -0.8, 0.8, 1.6, 0.8);
    b.pop();
  },
});
// ---------------------------------------------------------------- dokončenie: svetlá, kolízie, skrytie generických objektov
Object.assign(StationArea.prototype, {
  // plochy bez trávy (dlažba, koľajisko, ostrovčeky) vo svetových súradniciach
  noGrassZones() {
    const A = this.A, B = this.B, W = (F, pts) => pts.map(([s, d]) => F.W(s, d)), z = [];
    z.push(W(A, [[-4, 9], [70, 9], [84, 9], [86, 24.5], [78.4, 31.7], [64, 27.2], [22, 27.2], [12, 18.7], [-1.4, 18.0], [-4, 18.0]]));
    z.push(W(A, [[-155, 0.6], [305, 0.6], [305, -53], [-155, -53]]));
    z.push(W(A, [[-17.5, 0], [-3, 0], [-3, 18], [-17.5, 18]]));
    z.push(W(B, [[-14, -14.2], [49.5, -14.2], [49.5, 9.4], [-14, 9.4]]));
    z.push(W(B, [[-28, 27], [48, 27], [48, 48], [-28, 48]]));
    z.push(W(B, [[12,57],[15,57],[25,82],[19,88]]));
    z.push(W(B, [[-3, 12], [49, 12], [49, 27], [-3, 27]]));
    if (this.parkC) { const c = this.parkC, p = []; for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; p.push([c[0] + Math.cos(a) * 10.6, c[1] + Math.sin(a) * 10.6]); } z.push(p); }
    this.noGrass = z;
    if (this.g.cityGrass && this.g.cityGrass.last) this.g.cityGrass.last.set(1e9, 1e9);
  },
  finishWorld() {
    const g = this.g;
    // generické objekty z dát v nahradených zónach (prístrešky zastávok, fontána, lavičky na nástupištiach)
    const A = this.A, B = this.B, fc = this.parkC;
    const hide = (k, x, z) => {
      const [as, ad] = B.L(x, z), [s, d] = A.L(x, z);
      if ((k === 'shelter' || k === 'glass') && as > -30 && as < 60 && ad > -20 && ad < 45) return true;
      if ((k === 'bench' || k === 'bin' || k === 'bike' || k === 'recycle' || k === 'post') && ((s > -80 && s < 200 && d < -0.5 && d > -48) || (as > -25 && as < 52 && ad > -16 && ad < 47) || (s > -5 && s < 86 && d > 0 && d < 27))) return true;
      if ((k === 'fountain' || k === 'water' || k === 'art') && fc && Math.hypot(x - fc[0], z - fc[1]) < 13) return true;
      return false;
    };
    const inf = g.infra; let nh = 0;
    if (inf && inf.tiles) {
      const m4 = new THREE.Matrix4().makeScale(0, 0, 0);
      for (const im of inf.tiles) {
        const k = im.userData.kind, idx = im.userData.idx, a = inf.items[k]; if (!idx || !a) continue; let ch = false;
        idx.forEach((i, c) => { if (a[i] < 1e8 && hide(k, a[i], a[i + 1])) { im.setMatrixAt(c, m4); a[i] = 1e9; a[i + 1] = 1e9; ch = true; nh++; } });
        if (ch) im.instanceMatrix.needsUpdate = true;
      }
    }
    this.hidden = nh;
    // lampy → nočné svetlá hry (skutočné svetlá najbližších lámp, svetelné škvrny pod pouličnými)
    if (g.nightTiles) {
      const kinds = [[0, 8.6, 17], [1, 3.9, 0], [2, 4.4, 0], [3, 4.8, 11]];
      for (const [kd, y, pool] of kinds) {
        const heads = []; for (const l of this.lamps) if (l[3] === kd) heads.push(l[0], l[1]); if (!heads.length) continue;
        let pools = null;
        if (pool && g.poolMat) {
          const n = heads.length / 2, pg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); pools = new THREE.InstancedMesh(pg, g.poolMat, n);
          const m4 = new THREE.Matrix4(); for (let i = 0; i < n; i++) { m4.makeScale(pool, 1, pool); m4.setPosition(heads[i * 2], 0.08, heads[i * 2 + 1]); pools.setMatrixAt(i, m4); }
          pools.computeBoundingSphere(); pools.visible = false; pools.renderOrder = 2; g.base.group.add(pools);
        }
        g.nightTiles.push({ tile: null, pools, glow: null, heads: new Float32Array(heads), y, station: true });
      }
    }
    // kolízie (statické kvádre, rampy naklonené)
    this.bodies = [];
    const qy = new CANNON.Quaternion(), qt = new CANNON.Quaternion();
    for (const [x, z, yaw, hx, hy, hz, y, tilt, island] of this.colls) {
      if (hx < 0.01 || hy < 0.01 || hz < 0.01) continue;
      const bd = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: g.pmat.static, collisionFilterGroup: CG.STATIC, collisionFilterMask: MASK_ALL });
      let shape;
      if (island && island.some(([u,v]) => Math.abs(Math.abs(u)-hx) > .001 || Math.abs(Math.abs(v)-hz) > .001)) {
        const vertices = [];
        for (const dy of [-hy,hy]) for (const [u,v] of island) vertices.push(new CANNON.Vec3(u,dy,v));
        const faces = [[0,1,2,3],[7,6,5,4]];
        for (let i=0;i<4;i++) {
          const j=(i+1)%4;
          faces.push([i,i+4,j+4,j]);
        }
        shape = new CANNON.ConvexPolyhedron({vertices,faces});
      } else shape = new CANNON.Box(new CANNON.Vec3(hx,hy,hz));
      if (island) shape.collisionFilterMask &= ~CG.VEHICLE;
      bd.addShape(shape);
      bd.position.set(g.world.localX(x), y, g.world.localZ(z));
      qy.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), yaw); if (tilt) { qt.setFromAxisAngle(new CANNON.Vec3(0, 0, 1), tilt); bd.quaternion.copy(qy.mult(qt)); } else bd.quaternion.copy(qy);
      bd.userData = { kind: island ? 'kerb' : 'station', static: true };
      g.physics.addBody(bd); this.bodies.push(bd);
    }
  },
  update() {},
  // PBR textúry hry (ambientCG, CC0) po načítaní: omietka, strešná krytina, betón – mapy normál, drsnosti, AO
  applyPBR(T) {
    const M = this.M, cl = (t, rx, ry) => { if (!t) return null; const c = t.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return c; };
    if (T.plaster) { M.plaster.map = T.plaster.c; if (T.plaster.n) { M.plaster.normalMap = T.plaster.n; M.plaster.normalScale.set(0.8, 0.8); } if (T.plaster.r) { M.plaster.roughnessMap = T.plaster.r; M.plaster.aoMap = T.plaster.r; M.plaster.aoMapIntensity = 0.5; } M.plaster.needsUpdate = true; }
    if (T.roof) { M.roof.map = cl(T.roof.c, 4.2 / 1.7, 4.0 / 1.05); M.roof.color.setScalar(0.72); M.roof.needsUpdate = true;
      new THREE.TextureLoader().load('tex/roof_n.jpg', (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4.2 / 1.7, 4.0 / 1.05); M.roof.normalMap = t; M.roof.normalScale.set(1.1, 1.1); M.roof.needsUpdate = true; }); }
    if (T.concrete) for (const m of [M.concrete, M.sleeper, M.pit]) { m.map = cl(T.concrete.c, 1, 1); if (T.concrete.n) { m.normalMap = cl(T.concrete.n, 1, 1); m.normalScale.set(0.7, 0.7); } if (T.concrete.r) m.roughnessMap = cl(T.concrete.r, 1, 1); m.bumpMap = null; m.color.setScalar(m === M.sleeper ? 3.0 : 3.6); m.needsUpdate = true; }
  },
});
