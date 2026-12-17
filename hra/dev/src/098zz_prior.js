// =====================================================================
//  OD PRIOR pri A. Hlinku – skutočná budova namiesto zjednodušeného kvádra.
//  Fasády, priechodné prízemie aj poschodie (eskalátory, výťah), vonkajšie
//  schodisko a parkovisko podľa fotografií z decembra (vianočná výzdoba).
//  Súradnice: s = metre na juh od severného čela, t = metre na východ od
//  západného čela, y = výška nad terénom. Koreň má rotation.y = ang - π/2,
//  takže lokálne (x, y, z) = (t, y, s).
// =====================================================================
const PRIOR = {
  id: 6511, ox: -3400, oz: 528, ang: 0.0349,
  F0: .12, C0: 3.3, F1: 4.92, C1: 8.32,
  world(s, t) { const c = Math.cos(this.ang), n = Math.sin(this.ang); return [this.ox - s * c + t * n, this.oz + s * n + t * c]; },
  local(x, z) { const c = Math.cos(this.ang), n = Math.sin(this.ang), dx = x - this.ox, dz = z - this.oz; return [-dx * c + dz * n, dx * n + dz * c]; },
  // pôdorys (s, t) podľa mapy
  outline: [[0, -.3], [0, 9.1], [2.8, 9.1], [2.8, 58.15], [64.6, 58.15], [64.6, 60.7], [77.9, 60.7], [77.9, 29.5], [87.6, 29.5], [87.6, 6.8], [74.7, 6.8], [74.7, 8.8], [29.2, 8.8], [29.2, 4.9], [32, 4.9], [32, -.3]],
  // spevnené plochy bez trávy a stromov: [s0, s1, t0, t1] – parkovisko, vjazd, námestíčko pri západnom vchode,
  // obslužná cesta a rampa na juhu, chodník pri severnom bloku, plochy na severe a východe
  paved: [[26.6, 91.3, -85.2, -10.3], [91.3, 97.9, -98, -10.3], [26.6, 97.9, -10.3, 9], [87.6, 97.9, -10.3, 62],
    [77.9, 91.3, 29.5, 61], [-7, 26.6, -6, -.3], [-7, 2.8, -6, 64], [-7, 97.9, 58.15, 66.5]],
  // parkovisko podľa obslužných ciest mapy: osi pruhov (s), osi okružných ciest (t), kolmé státia medzi ostrovčekmi
  lot: { A: [31.6, 47.8, 63.4, 79.0, 94.6], TW: -80.2, TE: -13.3, slot0: -74.25, n: 22 },
  islands() {
    if (!this._isl) { const A = this.lot.A; this._isl = []; for (let k = 0; k < 4; k++) this._isl.push([A[k] + 3.5, A[k + 1] - 3.5, -76.7, -74.6], [A[k] + 3.5, A[k + 1] - 3.5, -18.9, -16.8]); }
    return this._isl;
  },
  inPoly(s, t, poly) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [si, ti] = poly[i], [sj, tj] = poly[j];
      if ((ti > t) !== (tj > t) && s < (sj - si) * (t - ti) / (tj - ti) + si) c = !c;
    }
    return c;
  },
  inside(s, t) { return this.inPoly(s, t, this.outline); },
  isPaved(s, t) {
    const r = ([a, b, c, d]) => s > a && s < b && t > c && t < d;
    return this.inside(s, t) || (this.paved.some(r) && !this.islands().some(r));
  }
};
// stromy a kríky z výsadby mesta: na parkovisku a pri budove nerastú
function priorPlanting(trees, bushes, beds) {
  for (const a of [trees, bushes, beds]) {
    let end = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (Math.abs(a[i] + 3450) < 110 && Math.abs(a[i + 1] - 505) < 110) {
        const [s, t] = PRIOR.local(a[i], a[i + 1]);
        if (PRIOR.isPaved(s, t)) continue;
      }
      for (let j = 0; j < 4; j++) a[end++] = a[i + j];
    }
    a.length = end;
  }
  // nízke kríky na ostrovčekoch parkoviska (lampa stojí v strede)
  const rnd = mulberry32(911);
  for (const [s0, s1, t0, t1] of PRIOR.islands()) for (const s of [s0 + 1.3, s1 - 1.3]) {
    if (rnd() < .3) continue;
    bushes.push(...PRIOR.world(s + (rnd() - .5) * .6, (t0 + t1) / 2 + (rnd() - .5) * .4), rnd() < .5 ? 'box' : 'bush', .55 + rnd() * .3);
  }
}
// maska trávy (čierna = bez trávy)
function priorGrassMask(c, X, Z, k) {
  c.save(); c.fillStyle = '#000';
  const poly = (pts) => { c.beginPath(); pts.forEach(([s, t], i) => { const [x, z] = PRIOR.world(s, t); i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z)); }); c.closePath(); c.fill(); };
  for (const [a, b, d, e] of PRIOR.paved) poly([[a, d], [a, e], [b, e], [b, d]]);
  poly(PRIOR.outline);
  c.fillStyle = 'rgb(255,0,0)';
  for (const [a, b, d, e] of PRIOR.islands()) poly([[a + .15, d + .15], [a + .15, e - .15], [b - .15, e - .15], [b - .15, d + .15]]);
  c.restore();
}
// ---------------------------------------------------------------- atlas nápisov, plagátov a tovaru
function priorAtlas() {
  const S = 2048, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const c = cv.getContext('2d'), rnd = mulberry32(6511), spr = {};
  c.fillStyle = '#fff'; c.fillRect(0, 0, S, S);
  let x = 72, y = 0, rowH = 64;
  const F = 'Arial, Helvetica, sans-serif';
  const font = (px, w = 'bold', f = F) => { c.font = `${w} ${px}px ${f}`; };
  const T = (s, px, py, size, col, opt = {}) => {
    font(size, opt.w || 'bold', opt.f); c.fillStyle = col; c.textAlign = opt.a || 'center'; c.textBaseline = 'middle';
    if (opt.sp) { c.letterSpacing = opt.sp + 'px'; }
    c.fillText(s, px, py, opt.max || 4000);
    if (opt.sp) c.letterSpacing = '0px';
  };
  const rr = (px, py, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(px, py, w, h, r); c.fill(); };
  const add = (name, w, h, draw, clear = false) => {
    if (x + w + 8 > S) { x = 0; y += rowH + 8; rowH = 0; }
    const px = x + 4, py = y + 4;
    c.save(); c.translate(px, py);
    if (clear) c.clearRect(0, 0, w, h);
    c.beginPath(); c.rect(0, 0, w, h); c.clip(); draw(w, h); c.restore();
    spr[name] = [px / S, 1 - (py + h) / S, (px + w) / S, 1 - py / S];
    x += w + 8; rowH = Math.max(rowH, h);
  };
  // značky obchodov (len písmo a farby, bez kópií log)
  add('tedi', 256, 256, (w, h) => {
    rr(0, 0, w, h, 10, '#1d4f9f'); rr(14, 14, w - 28, h - 28, 8, '#215bb3');
    T('TEDi', w / 2, h / 2 + 4, 104, '#ffe11a', { f: '"Arial Rounded MT Bold", Arial, sans-serif' });
    c.strokeStyle = '#ffe11a'; c.lineWidth = 7; c.beginPath(); c.arc(w / 2, h / 2 + 4, 98, .15 * Math.PI, .85 * Math.PI); c.stroke();
  });
  add('sinsay', 256, 256, (w, h) => { rr(0, 0, w, h, 6, '#1a1a1a'); T('sinsay', w / 2, h / 2, 70, '#f4f4f4', { w: '600' }); });
  add('lidl', 256, 256, (w, h) => {
    rr(0, 0, w, h, 6, '#0050aa'); c.fillStyle = '#fff000'; c.beginPath(); c.arc(w / 2, h / 2, 104, 0, 7); c.fill();
    c.strokeStyle = '#e60a14'; c.lineWidth = 8; c.beginPath(); c.arc(w / 2, h / 2, 96, 0, 7); c.stroke();
    T('LiDL', w / 2, h / 2 + 4, 76, '#0050aa', { f: 'Impact, "Arial Black", Arial, sans-serif', w: '900' });
  });
  add('tedi_round', 128, 128, (w, h) => { c.fillStyle = '#ffe11a'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); T('TEDi', 64, 66, 40, '#1d4f9f'); }, true);
  add('prior_box', 512, 128, (w, h) => { rr(0, 0, w, h, 6, '#f6f7f9'); T('PRIOR', w / 2, h / 2 + 3, 96, '#1f4a9a', { w: '900', sp: 6 }); });
  add('prior_small', 256, 64, (w, h) => { c.fillStyle = '#f4f5f7'; c.fillRect(0, 0, w, h); T('PRIOR', w / 2, h / 2 + 2, 46, '#1f4a9a', { w: '900', sp: 3 }); });
  add('sinsay_small', 256, 64, (w, h) => { c.fillStyle = '#2152a6'; c.fillRect(0, 0, w, h); T('sinsay', w / 2, h / 2, 44, '#fff', { w: '600' }); });
  add('b365', 256, 160, (w, h) => { rr(0, 0, w, h, 18, '#13a04a'); T('365.', w / 2, h / 2 + 4, 92, '#fff', { w: '900' }); });
  add('tatra', 256, 128, (w, h) => {
    c.fillStyle = '#16181b'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8c35a'; c.fillRect(18, 22, 30, 30);
    T('Tatra banka', 150, 40, 34, '#f2f2f2', { max: 190 }); c.fillStyle = '#2b2e33'; c.fillRect(20, 70, 216, 46); T('BANKOMAT', w / 2, 94, 26, '#e8c35a');
  });
  add('slsp', 256, 160, (w, h) => { c.fillStyle = '#2b6fd6'; c.fillRect(0, 0, w, h); T('SLSP', w / 2, 52, 64, '#fff', { w: '900' }); T('VÝBERY A VKLADY', w / 2, 118, 24, '#fff'); });
  add('alzabox', 384, 96, (w, h) => { c.fillStyle = '#1c2a4a'; c.fillRect(0, 0, w, h); T('alzaBox', w / 2, h / 2 + 2, 62, '#fff', { w: '900' }); });
  add('vivax', 512, 128, (w, h) => {
    c.fillStyle = 'rgba(235,238,242,.9)'; c.fillRect(0, 0, w, h); c.fillStyle = '#d41f26'; c.fillRect(20, 30, 150, 68);
    T('VIVAX', 95, 66, 46, '#fff', { w: '900' }); T('TESLA', 330, 66, 58, '#1c1c1c', { w: '900', sp: 4 });
  });
  add('planeo', 512, 128, (w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); T('PLANEO', w / 2 - 20, h / 2 + 3, 82, '#1b3f8f', { w: '900' });
    c.strokeStyle = '#f07c13'; c.lineWidth = 10; c.beginPath(); c.arc(w - 66, h / 2, 34, -1.2, 1.9); c.stroke();
  });
  add('robel', 512, 128, (w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); T('Robel', w / 2, 52, 76, '#2a2a2a', { w: '700', f: 'Georgia, serif' }); T('obuv a módne doplnky', w / 2, 104, 24, '#555', { w: '400' }); });
  add('band1f', 1024, 128, (w, h) => {
    c.fillStyle = '#f7f7f8'; c.fillRect(0, 0, w, h);
    T('sinsay', 130, 64, 62, '#111', { w: '600' });
    rr(270, 16, 190, 96, 8, '#1d4f9f'); T('TEDi', 365, 66, 60, '#ffe11a');
    T('PLANEO', 610, 64, 64, '#1b3f8f', { w: '900' }); T('Robel', 880, 64, 64, '#2a2a2a', { w: '700', f: 'Georgia, serif' });
  });
  add('nav', 1024, 192, (w, h) => {
    c.fillStyle = '#23306b'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.fillRect(w / 2 - 2, 18, 4, h - 36);
    T('←  ESKALÁTOR', 40, 62, 46, '#fff', { a: 'left' }); T('←  WC', 40, 136, 46, '#fff', { a: 'left' });
    T('VÝŤAH  →', w - 40, 62, 46, '#fff', { a: 'right' }); T('VÝCHOD PARKOVISKO  →', w - 40, 136, 40, '#fff', { a: 'right' });
  });
  add('vychod', 512, 128, (w, h) => { c.fillStyle = '#23306b'; c.fillRect(0, 0, w, h); T('↑  VÝCHOD', w / 2, h / 2 + 2, 64, '#fff'); });
  add('vytah', 384, 96, (w, h) => { c.fillStyle = '#23306b'; c.fillRect(0, 0, w, h); T('VÝŤAH', w / 2, h / 2 + 2, 60, '#fff'); });
  add('wc', 192, 96, (w, h) => { c.fillStyle = '#23306b'; c.fillRect(0, 0, w, h); T('WC', w / 2, h / 2 + 2, 62, '#fff'); });
  add('exit', 256, 96, (w, h) => {
    c.fillStyle = '#0d9a4a'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff';
    c.beginPath(); c.arc(64, 24, 10, 0, 7); c.fill(); c.lineWidth = 9; c.strokeStyle = '#fff'; c.lineCap = 'round';
    c.beginPath(); c.moveTo(60, 38); c.lineTo(52, 62); c.lineTo(36, 82); c.moveTo(52, 62); c.lineTo(70, 80); c.moveTo(58, 42); c.lineTo(80, 50); c.moveTo(58, 42); c.lineTo(38, 52); c.stroke();
    c.fillRect(120, 20, 112, 56); c.fillStyle = '#0d9a4a'; c.beginPath(); c.moveTo(214, 48); c.lineTo(180, 26); c.lineTo(180, 70); c.fill(); c.fillRect(136, 40, 48, 16);
  });
  add('tabak', 1024, 128, (w, h) => {
    c.fillStyle = '#e1e3e5'; c.fillRect(0, 0, w, h); rr(40, 24, 110, 80, 6, '#c8202a'); T('GGT', 95, 66, 38, '#fff', { w: '900' });
    T('TABAK·PRESS', 590, 66, 84, '#9da2a8', { w: '400', sp: 8 });
  });
  add('lidl_banner', 1024, 256, (w, h) => {
    c.fillStyle = '#0050aa'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff000'; c.fillRect(0, 128, w, 128);
    T('KAŽDÝ DEŇ', w / 2, 66, 96, '#fff000', { w: '900' }); T('NÍZKE CENY', w / 2, 194, 100, '#e60a14', { w: '900' });
  });
  add('lidl_poster', 256, 384, (w, h) => {
    c.fillStyle = '#fff000'; c.fillRect(0, 0, w, h); rr(18, 18, 220, 120, 10, '#e60a14'); T('AKCIA', 128, 80, 64, '#fff', { w: '900' });
    T('-30 %', 128, 210, 92, '#0050aa', { w: '900' }); T('na vybraný', 128, 290, 30, '#0050aa'); T('sortiment', 128, 326, 30, '#0050aa');
  });
  add('drmax', 512, 128, (w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); T('Dr.Max', w / 2, h / 2 + 4, 88, '#0f8a3c', { w: '900' }); });
  add('drmax_screen', 256, 384, (w, h) => {
    c.fillStyle = '#35b24a'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.fillRect(20, 30, 216, 170);
    c.fillStyle = '#b5d9f0'; c.fillRect(70, 60, 116, 110); T('0,99 €', 128, 262, 70, '#fff', { w: '900' }); T('pri nákupe nad 10 €', 128, 330, 22, '#eaffea');
  });
  add('drogeria', 512, 128, (w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); rr(16, 16, 96, 96, 48, '#0aa39a'); T('DROGÉRIA', 300, 66, 60, '#0a7f78', { w: '900' }); });
  add('teal_film', 512, 128, (w, h) => {
    c.clearRect(0, 0, w, h); c.strokeStyle = '#139a94'; c.lineWidth = 13;
    for (let i = 0; i < 9; i++) { const cx = 30 + i * 58, cy = 64 + (i % 2 ? 18 : -14); c.beginPath(); c.ellipse(cx, cy, 22, 30, .4 * (i % 3 - 1), 0, 7); c.stroke(); }
    c.fillStyle = '#139a94'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(58 + i * 58, i % 2 ? 26 : 100, 9, 0, 7); c.fill(); }
  }, true);
  add('sinsay_decal', 512, 512, (w, h) => {
    c.clearRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 7;
    for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(80 + (i % 3) * 170, 120 + Math.floor(i / 3) * 250, 56 + (i % 2) * 22, 0, 7); c.stroke(); }
    c.beginPath(); for (let i = 0; i < 5; i++) { c.moveTo(i * 110, 0); c.lineTo(i * 110 + 160, h); } c.stroke();
    c.lineWidth = 4; c.beginPath(); c.moveTo(0, 250); c.lineTo(w, 250); c.stroke();
  }, true);
  add('sinsay_logo', 512, 128, (w, h) => { c.clearRect(0, 0, w, h); T('sinsay', w / 2, h / 2, 104, '#fff', { w: '600' }); }, true);
  add('vypredaj', 512, 192, (w, h) => { c.fillStyle = '#e3171e'; c.fillRect(0, 0, w, h); T('VÝPREDAJ', w / 2, 80, 92, '#fff', { w: '900' }); T('až do -50 %', w / 2, 150, 42, '#fff'); });
  add('erika', 384, 96, (w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); T('ERIKA', w / 2, 44, 58, '#1b1b1b', { w: '700', f: 'Georgia, serif', sp: 6 }); T('domáce potreby', w / 2, 80, 20, '#666', { w: '400' }); });
  add('klenoty', 512, 96, (w, h) => { c.fillStyle = '#1b1712'; c.fillRect(0, 0, w, h); T('KLENOTY IMPRESS', w / 2, h / 2 + 2, 50, '#d8b25e', { w: '700', f: 'Georgia, serif' }); });
  add('prior_banner', 512, 512, (w, h) => {
    c.fillStyle = '#1e2a5c'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < 8; i++) c.fillRect(0, i * 64, w, 2);
    T('PRIOR', w / 2, 260, 150, '#f2f4f8', { w: '900', max: 480 }); c.fillStyle = '#fff'; c.fillRect(60, 350, 392, 5); T('obchodný dom', w / 2, 400, 40, '#c9d1e6', { w: '400' });
  });
  add('prenajom', 512, 256, (w, h) => {
    c.fillStyle = '#e9ecef'; c.fillRect(0, 0, w, h); T('OBCHODNÁ PLOCHA', w / 2, 70, 48, '#23306b'); T('NA PRENAJOM', w / 2, 130, 58, '#23306b', { w: '900' });
    T('informácie: správa OD Prior', w / 2, 200, 26, '#4a5576', { w: '400' });
  });
  add('kniha', 512, 128, (w, h) => { c.fillStyle = '#d31a21'; c.fillRect(0, 0, w, h); T('VEĽKÝ KNIŽNÝ VÝPREDAJ', w / 2, 52, 44, '#fff', { w: '900' }); T('každá kniha od 2 €', w / 2, 100, 28, '#ffe9a8'); });
  add('kniha_aboard', 256, 384, (w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#d31a21'; c.fillRect(0, 0, w, 120);
    T('VEĽKÝ', 128, 40, 40, '#fff', { w: '900' }); T('KNIŽNÝ VÝPREDAJ', 128, 88, 26, '#fff', { w: '900' });
    for (let i = 0; i < 6; i++) { c.fillStyle = ['#2b5', '#36c', '#c52', '#a3c', '#fb2', '#3aa'][i]; c.fillRect(24 + (i % 3) * 72, 150 + Math.floor(i / 3) * 104, 60, 88); }
  });
  add('priorbar', 256, 384, (w, h) => {
    c.fillStyle = '#1d1f1e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a6a43'; c.lineWidth = 14; c.strokeRect(7, 7, w - 14, h - 14);
    T('Prior Bar', 128, 70, 46, '#f3efe4', { f: '"Comic Sans MS", cursive' }); T('káva', 128, 150, 34, '#f6d77a', { w: '400', f: '"Comic Sans MS", cursive' });
    T('zákusky', 128, 200, 34, '#f3efe4', { w: '400', f: '"Comic Sans MS", cursive' }); T('denné menu', 128, 250, 34, '#9fd6f0', { w: '400', f: '"Comic Sans MS", cursive' });
    T('→ 1. posch.', 128, 320, 30, '#f3efe4', { w: '400', f: '"Comic Sans MS", cursive' });
  });
  add('citylight', 256, 384, (w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0c3b6e'); g.addColorStop(1, '#d0283a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffd35c'; for (let i = 0; i < 26; i++) { c.beginPath(); c.arc(rnd() * w, rnd() * 200, 2 + rnd() * 4, 0, 7); c.fill(); }
    T('ZAŽI', 128, 150, 54, '#fff', { w: '900' }); T('VIANOCE', 128, 206, 50, '#fff', { w: '900' }); rr(28, 270, 200, 60, 8, '#ffd35c'); T('OD PRIOR', 128, 302, 34, '#7a1020', { w: '900' });
  });
  add('citylight2', 256, 384, (w, h) => {
    c.fillStyle = '#f1e9d8'; c.fillRect(0, 0, w, h); c.fillStyle = '#ce3d2b'; c.beginPath(); c.arc(128, 150, 90, 0, 7); c.fill();
    T('SVIATOČNÉ', 128, 280, 36, '#2b2b2b', { w: '900' }); T('ZĽAVY', 128, 324, 44, '#ce3d2b', { w: '900' }); T('-20 %', 128, 150, 60, '#fff', { w: '900' });
  });
  add('notice', 256, 320, (w, h) => {
    c.fillStyle = '#fbfbf8'; c.fillRect(0, 0, w, h); T('OZNAM', 128, 40, 36, '#222', { w: '900' });
    c.fillStyle = '#777'; for (let i = 0; i < 12; i++) c.fillRect(24, 80 + i * 18, 150 + rnd() * 60, 5);
  });
  add('kids', 256, 256, (w, h) => {
    c.fillStyle = '#fffdf6'; c.fillRect(0, 0, w, h); c.lineWidth = 6;
    for (let i = 0; i < 7; i++) { c.strokeStyle = ['#e33', '#39c', '#3a3', '#fa0', '#a3c', '#333', '#0aa'][i]; c.beginPath(); c.moveTo(rnd() * w, rnd() * h); for (let k = 0; k < 4; k++) c.quadraticCurveTo(rnd() * w, rnd() * h, rnd() * w, rnd() * h); c.stroke(); }
    c.fillStyle = '#fc3'; c.beginPath(); c.arc(200, 50, 30, 0, 7); c.fill();
  });
  for (let k = 0; k < 3; k++) add('graffiti' + k, 512, 256, (w, h) => {
    c.clearRect(0, 0, w, h); c.lineCap = 'round'; c.lineJoin = 'round';
    const col = [['#1f2a44', '#e8edf5'], ['#3a64c8', '#111'], ['#c43a7a', '#2b2b2b']][k];
    for (let p = 0; p < 2; p++) {
      c.strokeStyle = col[p]; c.lineWidth = p ? 6 : 22;
      let px = 40, py = 140;
      c.beginPath(); c.moveTo(px, py);
      for (let i = 0; i < 9; i++) { const nx = 40 + i * 52 + rnd() * 20, ny = 60 + rnd() * 140; c.bezierCurveTo(px + 30, py - 90, nx - 30, ny + 80, nx, ny); px = nx; py = ny; }
      c.stroke();
    }
    c.fillStyle = col[1]; for (let i = 0; i < 40; i++) c.fillRect(rnd() * w, rnd() * h, 2, 2);
  }, true);
  // police s tovarom: prehľadné rady farebných balení
  const shelf = (name, pal, kind) => add(name, 512, 256, (w, h) => {
    c.fillStyle = kind === 'pharma' ? '#f4f6f5' : '#e9e6e0'; c.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) {
      const y0 = r * 64; c.fillStyle = '#cfd2d4'; c.fillRect(0, y0 + 58, w, 6);
      for (let px = 4; px < w - 6;) {
        const bw = kind === 'bottle' ? 10 + rnd() * 10 : 14 + rnd() * 22, bh = kind === 'bottle' ? 30 + rnd() * 24 : 26 + rnd() * 28;
        const col = pal[Math.floor(rnd() * pal.length)]; c.fillStyle = col;
        if (kind === 'bottle') { rr(px, y0 + 58 - bh, bw, bh, 4, col); c.fillRect(px + bw * .3, y0 + 58 - bh - 6, bw * .4, 7); }
        else c.fillRect(px, y0 + 58 - bh, bw, bh);
        c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(px + 2, y0 + 62 - bh, bw * .3, bh * .5);
        px += bw + 2 + rnd() * 3;
      }
    }
  });
  shelf('shelf_food', ['#e33b2e', '#f5c63c', '#2f7cc9', '#f7f2e4', '#3c9a46', '#9a5a32', '#e87a1e', '#7b3b8f', '#ffffff'], 'box');
  shelf('shelf_drug', ['#f6f6f6', '#9fd3e6', '#f4b6c9', '#d9e8a2', '#5aa1d8', '#ffffff', '#f7d9a6', '#b59ad6'], 'bottle');
  shelf('shelf_pharma', ['#ffffff', '#f1f1f1', '#1e9a46', '#d8ecde', '#4b8fd1', '#e8f3fb', '#f9e3a3'], 'pharma');
  shelf('shelf_tedi', ['#e94b3c', '#2fa3d8', '#ffd43c', '#7cc46a', '#f3f3f3', '#a56bd0', '#f08ab0', '#333'], 'box');
  shelf('shelf_shoes', ['#2b2b2b', '#6b4a33', '#a37c5a', '#d9d4cc', '#1d2f4a', '#8b1d1d'], 'box');
  add('clothes', 512, 256, (w, h) => {
    c.fillStyle = '#efefef'; c.fillRect(0, 0, w, h); c.fillStyle = '#9a9a9a'; c.fillRect(0, 18, w, 5); c.fillRect(0, 140, w, 5);
    for (const y0 of [22, 144]) for (let px = 2; px < w;) { const bw = 12 + rnd() * 8; c.fillStyle = ['#c9302c', '#f2f2f2', '#2c3e66', '#e8d7c0', '#1f1f1f', '#d98aa3', '#5d7d4a', '#c9a14a'][Math.floor(rnd() * 8)]; c.fillRect(px, y0, bw, 70 + rnd() * 40); px += bw + 1; }
  });
  add('press', 512, 256, (w, h) => {
    c.fillStyle = '#d8d2c6'; c.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 11; k++) { c.fillStyle = `hsl(${rnd() * 360},55%,${45 + rnd() * 30}%)`; c.fillRect(6 + k * 46, 6 + r * 62, 42, 56); c.fillStyle = 'rgba(255,255,255,.8)'; c.fillRect(10 + k * 46, 10 + r * 62, 30, 8); }
  });
  add('bakery', 512, 256, (w, h) => {
    c.fillStyle = '#f3ece0'; c.fillRect(0, 0, w, h);
    for (let r = 0; r < 3; r++) { c.fillStyle = '#d9d2c4'; c.fillRect(0, r * 85 + 78, w, 7); for (let k = 0; k < 14; k++) { c.fillStyle = ['#c88a45', '#b56f2e', '#e3b46a', '#d69a55', '#8a5326'][Math.floor(rnd() * 5)]; c.beginPath(); c.ellipse(20 + k * 35 + rnd() * 6, r * 85 + 62, 15, 10, 0, 0, 7); c.fill(); } }
  });
  add('jewel', 256, 128, (w, h) => {
    c.fillStyle = '#e9e2d6'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { c.fillStyle = rnd() < .6 ? '#e2c26a' : '#d9dde2'; c.beginPath(); c.arc(rnd() * w, rnd() * h, 2 + rnd() * 5, 0, 7); c.fill(); }
  });
  add('christmas', 256, 64, (w, h) => { c.fillStyle = '#c81e2a'; c.fillRect(0, 0, w, h); T('Veselé Vianoce', w / 2, h / 2 + 2, 34, '#ffe7a3', { f: 'Georgia, serif', w: '700' }); });
  add('window_poster', 256, 384, (w, h) => {
    c.fillStyle = '#f7f2ec'; c.fillRect(0, 0, w, h); c.fillStyle = '#e94b3c'; c.fillRect(0, 0, w, 90);
    T('NOVÁ', 128, 46, 54, '#fff', { w: '900' }); c.fillStyle = '#2b3d6b'; c.fillRect(30, 120, 196, 160); T('KOLEKCIA', 128, 330, 40, '#2b3d6b', { w: '900' });
  });
  add('stairs_ad', 512, 128, (w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); T('knihy pre každého', w / 2, 46, 48, '#d31a21', { w: '900' }); T('VEĽKÝ KNIŽNÝ VÝPREDAJ', w / 2, 98, 34, '#1b1b1b', { w: '700' }); });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true;
  spr.plain = [30 / S, 1 - 30 / S, 30 / S, 1 - 30 / S];
  return { tex, spr };
}
// ---------------------------------------------------------------- materiály (vzory v shaderi, bez textúr)
const PRIOR_GLSL = `
varying vec2 vPuv; varying float vPat; varying vec3 vLP; varying vec3 vLN;
float pH(vec2 p){ p=fract(p*vec2(443.897,441.423)); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
float pN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(pH(i),pH(i+vec2(1.,0.)),f.x),mix(pH(i+vec2(0.,1.)),pH(i+vec2(1.,1.)),f.x),f.y); }
float pF(vec2 p){ return .5*pN(p)+.25*pN(p*2.07+3.1)+.125*pN(p*4.13+7.7)+.0625*pN(p*8.21+1.3); }
float pJ(vec2 p,vec2 sz){ vec2 f=fract(p/sz); f=min(f,1.-f)*sz; return min(f.x,f.y); }
vec3 pV(vec2 p){ vec2 i=floor(p),f=fract(p); float d1=8.,d2=8.; vec2 id=vec2(0.);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(float(x),float(y)); vec2 r=o+vec2(pH(i+o),pH(i+o+17.3))*.8+.1-f; float d=dot(r,r); if(d<d1){d2=d1;d1=d;id=i+o;} else if(d<d2) d2=d; }
  return vec3(sqrt(d2)-sqrt(d1),pH(id+3.7),pH(id+9.1)); }
vec3 pStone(float h){ return h<.22?vec3(.3,.29,.28):h<.31?vec3(.12,.12,.13):h<.45?vec3(.32,.17,.11):h<.57?vec3(.6,.52,.42):h<.72?vec3(.45,.43,.4):h<.88?vec3(.26,.17,.11):vec3(.22,.23,.2); }
vec3 pBump(vec3 sp,vec3 sn,vec2 dh,float fd){
  vec3 sx=dFdx(sp),sy=dFdy(sp); vec3 r1=cross(sy,sn),r2=cross(sn,sx); float det=dot(sx,r1)*fd;
  return normalize(abs(det)*sn-sign(det)*(dh.x*r1+dh.y*r2)); }
`;
const PRIOR_PATTERN = `
  float pid=floor(vPat+.5); vec2 P=vPuv; float pa=max(length(fwidth(P)),1e-4);
  vec3 pk=vec3(1.); float pr=0.,ph=0.;
  if(pid>-.5){
    float gr=pF(P*1.7);
    if(pid<.5){ pk*=.93+.12*gr; }
    else if(pid<1.5){ // lamelové panely
      float rb=fract(P.y/.16); ph=.008*smoothstep(0.,.18,rb)*smoothstep(1.,.82,rb)*(1.-smoothstep(.01,.03,pa));
      float jl=1.-smoothstep(.006,.008+pa,min(pJ(vec2(P.x+.62,0.),vec2(1.25,99.)),pJ(vec2(0.,P.y),vec2(99.,2.5))));
      float pn=pH(floor(vec2(P.x/1.25+.5,P.y/2.5))+5.);
      float st=smoothstep(.62,.95,pN(vec2(P.x*1.9,P.y*.15)))*.2;
      pk*=(.9+.13*pn)*(1.-.55*jl)*(.9+.15*gr)*(1.-st)*(.96+.06*smoothstep(.3,.7,rb));
    }
    else if(pid<2.5){ pk*=.8+.3*pF(P*2.3); ph=.0025*pF(P*11.); pk*=1.-.16*smoothstep(.55,.8,pF(P*.6+3.)); }
    else if(pid<3.5){ // tehla
      vec2 b=P/vec2(.25,.075); b.x+=.5*mod(floor(b.y),2.); vec2 f=fract(b);
      float m=min(min(f.x,1.-f.x)*.25,min(f.y,1.-f.y)*.075); float mo=1.-smoothstep(.005,.008+pa*.7,m); float bt=pH(floor(b)+1.3);
      pk*=mix(vec3(.85+.3*bt,.88+.2*bt,.9+.14*bt)*(.88+.18*gr),vec3(1.45,1.38,1.25),mo); ph=-.004*mo;
    }
    else if(pid<4.5){ // betónové dlaždice, praskliny a škvrny
      vec2 id=floor(P); float jl=1.-smoothstep(.007,.011+pa,pJ(P,vec2(1.)));
      float cr=abs(pF(P*1.7+pH(id)*9.)-.5); float crk=(1.-smoothstep(0.,.012+pa,cr))*step(.52,pN(P*.6+id*1.7));
      pk*=(.84+.2*pH(id+.5))*(1.-.5*jl)*(1.-.45*crk)*(.84+.22*gr)*(1.-.25*smoothstep(.6,.8,pF(P*.4+7.)));
      ph=-.006*jl-.004*crk;
    }
    else if(pid<5.5){ // štvorcová dlažba 0,4 m
      vec2 id=floor(P/.4); float jl=1.-smoothstep(.004,.007+pa,pJ(P,vec2(.4)));
      pk*=(.86+.2*pH(id+4.))*(1.-.45*jl)*(.9+.14*gr); ph=-.005*jl;
    }
    else if(pid<6.5){ // strešná fólia
      float jl=1.-smoothstep(.01,.014+pa,pJ(vec2(P.x,0.),vec2(1.05,99.)));
      pk*=(.78+.3*gr)*(1.+.25*jl)*(1.-.2*smoothstep(.6,.85,pF(P*.3))); ph=.003*jl;
    }
    else if(pid<7.5){ // zvislé rebrá plechu
      float f=fract(P.x/.2); ph=.01*smoothstep(.25,.4,f)*smoothstep(.95,.8,f); pk*=.9+.12*gr;
    }
    else if(pid<8.5){ // kosoštvorcová mreža (priehľadná)
      vec2 q=vec2(P.x+P.y,P.x-P.y)/.11; vec2 f=abs(fract(q)-.5);
      float wire=1.-smoothstep(.06,.06+pa*12.,min(f.x,f.y));
      if(pa<.01){ if(wire<.5) discard; } else pk*=.55;
      pk*=.8; pr=-.3;
    }
    else if(pid<9.5){ // rolovacia mreža / roleta – vodorovné lamely
      float f=fract(P.y/.1); ph=.005*sin(f*6.2832)*(1.-smoothstep(.01,.03,pa)); pk*=(.9+.08*gr)*(1.-.35*(1.-smoothstep(.0,.06+pa*8.,abs(f-.5)-.44)));
    }
    else if(pid<10.5){ // keramický obklad 0,3 m
      float jl=1.-smoothstep(.002,.004+pa,pJ(P,vec2(.3))); pk*=(.97+.04*pH(floor(P/.3)))*(1.-.22*jl); pr=-.35;
    }
    else if(pid<11.5){ // drevené lamely
      float d=abs(fract(P.x/.12)-.5)*.12; float gp=smoothstep(.042,.046+pa,d);
      pk*=(.86+.22*pH(vec2(floor(P.x/.12),1.)))*(.9+.16*pN(vec2(P.x*70.,P.y*2.5)))*mix(1.,.3,gp); ph=-.01*gp;
    }
    else if(pid<12.5){ // kazetový podhľad 0,6 m
      float tb=1.-smoothstep(.008,.011+pa,pJ(P+.3,vec2(.6))); float h=pH(floor((P+.3)/.6)+11.);
      pk*=(.95+.05*pN(P*37.))*(h>.982?vec3(.86,.8,.68):vec3(1.))*mix(1.,.9,tb);
      if(h<.007) pk*=.1; ph=-.004*tb;
    }
    else if(pid<13.5){ // béžová dlažba 0,4 m
      float jl=1.-smoothstep(.002,.004+pa,pJ(P,vec2(.4))); pk*=(.95+.08*pH(floor(P/.4)))*(1.-.3*jl)*(.95+.08*gr); pr=-.25;
    }
    else if(pid<14.5){ // hnedé leštené terazzo s veľkými kamienkami (sivé, tmavohnedé, ružové, biele), dosky 1,2 m
      vec3 bs=max(diffuseColor.rgb,vec3(.02)); float lod=smoothstep(.014,.06,pa);
      vec3 v=pV(P/.115), m=pV(P/.048+3.1), w=pV(P/.022+7.3);
      vec3 chip=w.y<.35?vec3(.6,.56,.52):w.y<.6?vec3(.16,.12,.1):vec3(.5,.36,.26);
      vec3 cc=mix(bs*1.04,chip,smoothstep(.05,.12,w.x)*step(.5,w.z)*.85);
      cc=mix(cc,pStone(m.y)*(.8+.4*m.z),smoothstep(.24,.31,m.x)*step(.5,m.z));
      cc=mix(cc,pStone(v.y)*(.78+.44*v.z)*(.93+.14*pN(P*9.)),smoothstep(.17,.24,v.x)*step(.3,v.z));
      cc=mix(cc,bs,lod);
      float jl=(1.-smoothstep(.002,.005+pa,pJ(P,vec2(1.2))))*(1.-lod*.5);
      pk*=cc/bs*(.94+.1*pH(floor(P/1.2)+2.))*(1.-.5*jl); pr=-.32;
    }
    else if(pid<15.5){ // svetlé terazzo s jemnými zrnkami (poschodie)
      float lod=smoothstep(.006,.028,pa); vec3 v=pV(P/.024);
      vec3 ck=v.y<.25?vec3(1.2):v.y<.5?vec3(.9):v.y<.6?vec3(.42):v.y<.68?vec3(.6,.58,.56):vec3(1.03);
      ck=mix(vec3(1.),ck,smoothstep(.02,.07,v.x));
      pk*=mix(ck,vec3(.97),lod)*(.95+.1*pF(P*.7)); pr=-.34;
    }
    else if(pid<16.5){ float lod=smoothstep(.003,.01,pa); pk*=mix(.78+.3*pN(P*120.),.93,lod)*(1.-.25*(1.-smoothstep(.0,.02,pJ(vec2(P.x,0.),vec2(.05,99.))))*(1.-lod)); }
    else if(pid<17.5){ pk*=.9+.12*pN(vec2(P.x*2.,P.y*260.)); pr=-.2; }
    else if(pid<18.5){ float lod=smoothstep(.002,.006,pa); pk*=mix(1.-.45*(1.-smoothstep(.0012,.0022,pJ(vec2(0.,P.y),vec2(99.,.009)))),.8,lod); }
    else if(pid<19.5){ // tehlová potlač na rolete
      vec2 b=P/vec2(.3,.1); b.x+=.5*mod(floor(b.y),2.); vec2 f=fract(b); float m=min(min(f.x,1.-f.x)*.3,min(f.y,1.-f.y)*.1);
      float mo=1.-smoothstep(.008,.012+pa,m); pk*=mix(vec3(.9+.2*pH(floor(b))),vec3(1.5,1.45,1.4),mo)*(1.-.25*(1.-smoothstep(0.,.008+pa,pJ(vec2(0.,P.y),vec2(99.,.1)))));
    }
  }
  diffuseColor.rgb*=pk;
`;
// osvetlenie interiéru: pravidelná mriežka LED panelov (maska), odrazy na lesklej podlahe
const PRIOR_INT_GLSL = `
uniform sampler2D uLm; uniform vec4 uLg; uniform vec3 uCamL; uniform float uLk,uAk,uRk,uHk;
float pMask(vec2 c,float up){ vec4 m=texture2D(uLm,(c+.5)/vec2(PRIOR_NT,PRIOR_NS)); return up>.5?m.g:m.r; }
float pPanels(vec3 p,vec3 n,float up){
  float cy=up>.5?8.3:3.28; vec2 q=(p.xz-uLg.xy)/uLg.z; vec2 c0=floor(q-1.5); float s=0.;
  for(int i=0;i<4;i++) for(int j=0;j<4;j++){
    vec2 c=c0+vec2(float(i),float(j)); float on=pMask(c,up); if(on<=0.) continue;
    vec2 lc=uLg.xy+(c+.5)*uLg.z; vec3 L=vec3(lc.x,cy,lc.y)-p;
    float d2=dot(L,L)+.15, il=inversesqrt(d2);
    s+=on*max(dot(n,L)*il,0.)*max(L.y*il,0.)/d2*smoothstep(2.8,1.6,length(L.xz));
  }
  return s;
}
vec3 pRefl(vec3 p,float up){
  vec3 V=normalize(p-uCamL); vec3 R=reflect(V,vec3(0.,1.,0.)); if(R.y<.02) return vec3(0.);
  float cy=up>.5?8.3:3.28; float tt=(cy-p.y)/R.y; vec3 h=p+R*tt;
  vec2 q=(h.xz-uLg.xy)/uLg.z; vec2 c=floor(q); vec2 f=abs(q-c-.5)*uLg.z;
  float on=pMask(c,up); float bl=clamp(.03+.045*tt,.03,.5);
  float r=smoothstep(.3+bl,.3-bl*.4,f.x)*smoothstep(.3+bl,.3-bl*.4,f.y);
  float fr=mix(.04,.9,pow(1.-clamp(-V.y,0.,1.),4.));
  return vec3(1.,.98,.95)*(on*r*2.2/(1.+bl*5.)+.06)*fr*uRk;
}
`;
function priorMaterial(o, U) {
  const m = o.basic ? new THREE.MeshBasicMaterial({ map: o.map, vertexColors: true, alphaTest: .5, side: o.side || THREE.FrontSide })
    : new THREE.MeshStandardMaterial({ map: o.map || null, vertexColors: true, roughness: o.rough ?? .85, metalness: o.metal ?? 0, side: o.side || THREE.FrontSide,
      transparent: !!o.glass, opacity: o.glass ? o.opacity ?? .2 : 1, depthWrite: !o.glass, alphaTest: o.glass ? 0 : .5, envMapIntensity: .6 });
  if (o.int) m.defines = { PRIOR_INT: '', PRIOR_NT: U.nt.toFixed(1), PRIOR_NS: U.ns.toFixed(1) };
  if (o.basic) return m;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDoor = U.uDoor; sh.uniforms.uWet = CITY_UNI.uWet;
    if (o.int) Object.assign(sh.uniforms, { uLm: U.uLm, uLg: U.uLg, uCamL: U.uCamL, uLk: U.uLk, uAk: U.uAk, uRk: U.uRk, uHk: U.uHk });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 puv; attribute float pat; attribute vec3 dsl; uniform float uDoor[6];
      varying vec2 vPuv; varying float vPat; varying vec3 vLP; varying vec3 vLN;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      { int di=int(dsl.z+.5); if(di>0){ float od=uDoor[di]; transformed.x+=dsl.x*od; transformed.z+=dsl.y*od; } }
      vPuv=puv; vPat=pat; vLP=transformed; vLN=normal;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWet;\n' + PRIOR_GLSL + (o.int ? PRIOR_INT_GLSL : ''))
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + PRIOR_PATTERN)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+pr${o.int ? '' : '-uWet*.45*step(.6,vLN.y)'},.04,1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal=pBump(-vViewPosition,normal,vec2(dFdx(ph),dFdy(ph)),faceDirection);`);
    if (o.int) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 ln=normalize(vLN)*faceDirection; float up=step(4.6,vLP.y);
        float fy=up>.5?4.92:.12, cy=up>.5?8.32:3.3, ao=1.;
        if(abs(ln.y)<.5) ao=mix(.7,1.,smoothstep(0.,.8,vLP.y-fy))*mix(.84,1.,smoothstep(0.,.5,cy-vLP.y));
        float pl=pPanels(vLP,ln,up);
        reflectedLight.indirectDiffuse*=uHk;
        reflectedLight.directDiffuse+=diffuseColor.rgb*(uLk*pl*vec3(1.,.985,.96)+uAk*(ln.y<-.5?1.1:1.))*ao;
        if(ln.y>.9) reflectedLight.indirectSpecular+=pRefl(vLP,up)*(1.-roughnessFactor*.7); }`);
  };
  m.customProgramCacheKey = () => 'prior' + (o.int ? 'I' : 'E');
  return m;
}
// ---------------------------------------------------------------- stavebnica: kvádre, štvoruholníky a kolízie
const _pcol = new Map();
function pC(c, k = 1) {
  if (Array.isArray(c)) return k === 1 ? c : [c[0] * k, c[1] * k, c[2] * k];
  let v = _pcol.get(c); if (!v) { const q = new THREE.Color(c); v = [q.r, q.g, q.b]; _pcol.set(c, v); }
  return k === 1 ? v : [v[0] * k, v[1] * k, v[2] * k];
}
class PriorKit {
  constructor(spr) { this.spr = spr; this.L = new Map(); this.solid = []; this.ramps = []; this.vblock = []; this.door = 0; }
  arr(k) { let a = this.L.get(k); if (!a) this.L.set(k, a = { p: [], n: [], c: [], u: [], q: [], m: [], d: [] }); return a; }
  // jeden vrchol: poloha [t, y, s], normála, farba, uv atlasu, uv vzoru (metre), vzor, posun dverí
  vtx(a, P, N, C, U, Q, pat, D) { a.p.push(P[0], P[1], P[2]); a.n.push(N[0], N[1], N[2]); a.c.push(C[0], C[1], C[2]); a.u.push(U[0], U[1]); a.q.push(Q[0], Q[1]); a.m.push(pat); a.d.push(D[0], D[1], D[2]); }
  pq(P, N) { const ax = Math.abs(N[0]), ay = Math.abs(N[1]), az = Math.abs(N[2]); return ay >= ax && ay >= az ? [P[0], P[2]] : ax >= az ? [P[2], P[1]] : [P[0], P[1]]; }
  // štvoruholník a, b, c, d proti smeru hodín pri pohľade spredu; spr = názov obrázka z atlasu
  quad(k, A, B, Cc, D, col, pat = 0, spr = null, door = null, flip = false) {
    const a = this.arr(k), e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [Cc[0] - A[0], Cc[1] - A[1], Cc[2] - A[2]];
    let N = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const l = Math.hypot(...N) || 1; N = [N[0] / l, N[1] / l, N[2] / l];
    const C = pC(col), S = spr ? this.spr[spr] : this.spr.plain, D0 = door || [0, 0, 0];
    const uv = flip ? [[S[2], S[1]], [S[0], S[1]], [S[0], S[3]], [S[2], S[3]]] : [[S[0], S[1]], [S[2], S[1]], [S[2], S[3]], [S[0], S[3]]];
    const pts = [A, B, Cc, D], pt = spr ? -1 : pat;
    for (const i of [0, 1, 2, 0, 2, 3]) this.vtx(a, pts[i], N, C, uv[i], this.pq(pts[i], N), pt, D0);
  }
  // kváder [t0,t1] × [y0,y1] × [s0,s1]; skip: 1 -t, 2 +t, 4 dno, 8 vrch, 16 -s, 32 +s
  box(k, t0, t1, y0, y1, s0, s1, col, pat = 0, skip = 4, door = null) {
    if (t1 < t0) [t0, t1] = [t1, t0]; if (s1 < s0) [s0, s1] = [s1, s0];
    const q = (a, b, c, d) => this.quad(k, a, b, c, d, col, pat, null, door);
    if (!(skip & 2)) q([t1, y0, s1], [t1, y0, s0], [t1, y1, s0], [t1, y1, s1]);
    if (!(skip & 1)) q([t0, y0, s0], [t0, y0, s1], [t0, y1, s1], [t0, y1, s0]);
    if (!(skip & 32)) q([t0, y0, s1], [t1, y0, s1], [t1, y1, s1], [t0, y1, s1]);
    if (!(skip & 16)) q([t1, y0, s0], [t0, y0, s0], [t0, y1, s0], [t1, y1, s0]);
    if (!(skip & 8)) q([t0, y1, s1], [t1, y1, s1], [t1, y1, s0], [t0, y1, s0]);
    if (!(skip & 4)) q([t0, y0, s0], [t1, y0, s0], [t1, y0, s1], [t0, y0, s1]);
  }
  // zvislý obrázok: rovina t = at (os 't') alebo s = at (os 's'), dir = smer normály (+1/-1)
  sign(k, name, axis, at, u0, u1, y0, y1, dir, col = 0xffffff) {
    if (axis === 't') {
      if (dir > 0) this.quad(k, [at, y0, u1], [at, y0, u0], [at, y1, u0], [at, y1, u1], col, 0, name);
      else this.quad(k, [at, y0, u0], [at, y0, u1], [at, y1, u1], [at, y1, u0], col, 0, name);
    } else {
      if (dir > 0) this.quad(k, [u0, y0, at], [u1, y0, at], [u1, y1, at], [u0, y1, at], col, 0, name);
      else this.quad(k, [u1, y0, at], [u0, y0, at], [u0, y1, at], [u1, y1, at], col, 0, name);
    }
  }
  // ľubovoľná geometria three.js v lokálnych súradniciach
  geo(k, g, col, pat = 0) {
    const G = g.index ? g.toNonIndexed() : g; if (!G.attributes.normal) G.computeVertexNormals();
    const P = G.attributes.position, Nn = G.attributes.normal, a = this.arr(k), C = pC(col), S = this.spr.plain;
    for (let i = 0; i < P.count; i++) {
      const p = [P.getX(i), P.getY(i), P.getZ(i)], n = [Nn.getX(i), Nn.getY(i), Nn.getZ(i)];
      this.vtx(a, p, n, C, [S[0], S[1]], this.pq(p, n), pat, [0, 0, 0]);
    }
    if (G !== g) G.dispose(); g.dispose();
  }
  cyl(k, t, y0, y1, s, r, col, n = 10, pat = 0, r2 = r) { this.geo(k, new THREE.CylinderGeometry(r2, r, y1 - y0, n).translate(t, (y0 + y1) / 2, s), col, pat); }
  rod(k, A, B, r, col, n = 6, pat = 17) {
    const a = new THREE.Vector3(...A), d = new THREE.Vector3(...B).sub(a), m = a.clone().addScaledVector(d, .5);
    this.geo(k, new THREE.CylinderGeometry(r, r, d.length(), n, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate(m.x, m.y, m.z), col, pat);
  }
  // kolízia (statický kváder) a kvádre len pre autá
  col(t0, t1, y0, y1, s0, s1) { this.solid.push([Math.min(t0, t1), Math.max(t0, t1), y0, y1, Math.min(s0, s1), Math.max(s0, s1)]); }
  wall(k, t0, t1, y0, y1, s0, s1, col, pat = 0, skip = 4) { this.box(k, t0, t1, y0, y1, s0, s1, col, pat, skip); this.col(t0, t1, y0, y1, s0, s1); }
  // šikmá rampa: horná plocha stúpa z yA na yB pozdĺž osi (t alebo s), hrúbka th
  ramp(axis, a0, a1, b0, b1, yA, yB, th = .3, esc = 0) { this.ramps.push({ axis, a0, a1, b0, b1, yA, yB, th, esc }); }
  meshes(mats) {
    const out = {};
    for (const [k, a] of this.L) {
      if (!a.p.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(a.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(a.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(a.c, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(a.u, 2));
      g.setAttribute('puv', new THREE.Float32BufferAttribute(a.q, 2));
      g.setAttribute('pat', new THREE.Float32BufferAttribute(a.m, 1));
      g.setAttribute('dsl', new THREE.Float32BufferAttribute(a.d, 3));
      g.computeBoundingSphere();
      const mat = mats[k.split(':')[0]];
      out[k] = new THREE.Mesh(g, mat);
    }
    this.L.clear();
    return out;
  }
}
// ---------------------------------------------------------------- stavba
function buildPrior(g) {
  const t0 = performance.now(), city = g.city;
  const root = new THREE.Group(); root.name = 'OD Prior';
  root.position.set(PRIOR.ox, 0, PRIOR.oz); root.rotation.y = PRIOR.ang - Math.PI / 2;
  g.base.group.add(root);
  const atlas = priorAtlas();
  // mriežka svetiel: bunky 1,8 m (t, s), R = prízemie, G = poschodie
  const NT = 38, NS = 52, LG = [-3.3, .3, 1.8];
  const lm = new Uint8Array(NT * NS * 4);
  const U = {
    nt: NT, ns: NS, uDoor: { value: [0, 0, 0, 0, 0, 0] }, uLm: { value: null }, uLg: { value: new THREE.Vector4(LG[0], LG[1], LG[2], 0) },
    uCamL: { value: new THREE.Vector3() }, uLk: { value: 1.55 }, uAk: { value: .17 }, uRk: { value: .55 }, uHk: { value: .3 }
  };
  const P = {
    g, root, U, atlas, NT, NS, LG, lm, panels: [[], []],
    // LED panely v obdĺžniku (fl 0 = prízemie, 1 = poschodie); v = jas
    lights(fl, ta, tb, sa, sb, v = 1, every = 1) {
      for (let i = 0; i < NT; i++) for (let j = 0; j < NS; j++) {
        if ((i + j) % every) continue;
        const t = LG[0] + (i + .5) * LG[2], s = LG[1] + (j + .5) * LG[2];
        if (t < ta || t > tb || s < sa || s > sb) continue;
        const o = (j * NT + i) * 4 + fl; if (lm[o]) continue;
        lm[o] = Math.round(255 * v); this.panels[fl].push([t, s, v]);
      }
    }
  };
  const mats = {
    ext: priorMaterial({ map: atlas.tex, rough: .86 }, U),
    met: priorMaterial({ map: atlas.tex, rough: .34, metal: .55 }, U),
    int: priorMaterial({ map: atlas.tex, rough: .7, int: true }, U),
    imet: priorMaterial({ map: atlas.tex, rough: .32, metal: .45, int: true }, U),
    glass: priorMaterial({ glass: true, rough: .06, metal: .3, opacity: .17, side: THREE.DoubleSide }, U),
    lit: priorMaterial({ basic: true, map: atlas.tex, side: THREE.DoubleSide }, U),
    road: city.mats.road, mark: city.mats.mark
  };
  mats.glass.color.setHex(0xa9c3c8);
  const K = new PriorKit(atlas.spr);
  P.K = K;
  priorExterior(P);
  priorInterior(P);
  priorLot(P);
  const tex = new THREE.DataTexture(lm, NT, NS, THREE.RGBAFormat);
  tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.needsUpdate = true; U.uLm.value = tex;
  // LED panely (žiariace štvorce) podľa masky
  for (const fl of [0, 1]) for (const [t, s, v] of P.panels[fl]) {
    const y = fl ? PRIOR.C1 - .012 : PRIOR.C0 - .012, h = .29, c = pC([1.75 * v, 1.77 * v, 1.84 * v]);
    K.quad(fl ? 'lit:in' : 'lit:in', [t - h, y, s - h], [t + h, y, s - h], [t + h, y, s + h], [t - h, y, s + h], c);
    K.quad('int:in', [t - .315, y + .006, s - .315], [t + .315, y + .006, s - .315], [t + .315, y + .006, s + .315], [t - .315, y + .006, s + .315], 0xcfd2d6, 17);
  }
  const ms = K.meshes(mats);
  P.meshes = ms;
  const ext = new THREE.Group(), inner = new THREE.Group(); root.add(ext, inner);
  for (const k in ms) {
    const m = ms[k], kind = k.split(':')[0];
    m.name = 'Prior ' + k;
    m.castShadow = kind === 'ext' || kind === 'met';
    m.receiveShadow = kind !== 'lit' && kind !== 'glass';
    if (!k.endsWith(':in') && kind !== 'road' && kind !== 'mark') m.layers.enable(28); // vrstva 28 = odrazy v mlákach
    if (kind === 'road' || kind === 'mark') m.renderOrder = 1;
    (k.endsWith(':in') ? inner : ext).add(m);
  }
  P.ext = ext; P.inner = inner;
  priorPhysics(P);
  priorLife(P);
  g.prior = P;
  P.ms = Math.round(performance.now() - t0);
}
// statické kolízne telesá (pridané natrvalo – broadphase ich drží v bunkách)
function priorPhysics(P) {
  const K = P.K, g = P.g, yaw = PRIOR.ang - Math.PI / 2, qy = new CANNON.Quaternion().setFromAxisAngle(new CANNON.Vec3(0, 1, 0), yaw);
  P.bodies = [];
  const make = (tc, yc, sc, hx, hy, hz, q, ud, group = CG.STATIC, mask = MASK_ALL) => {
    const b = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: g.pmat.static, collisionFilterGroup: group, collisionFilterMask: mask });
    b.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz)));
    const [x, z] = PRIOR.world(sc, tc);
    b.position.set(g.world.localX(x), yc, g.world.localZ(z)); b.quaternion.copy(q);
    b.userData = ud || { kind: 'building', bidx: -2, prior: true };
    g.physics.addBody(b); P.bodies.push(b); return b;
  };
  for (const [t0, t1, y0, y1, s0, s1] of K.solid) make((t0 + t1) / 2, (y0 + y1) / 2, (s0 + s1) / 2, Math.max(.02, (t1 - t0) / 2), Math.max(.02, (y1 - y0) / 2), Math.max(.02, (s1 - s0) / 2), qy);
  for (const [t0, t1, y0, y1, s0, s1] of K.vblock) make((t0 + t1) / 2, (y0 + y1) / 2, (s0 + s1) / 2, (t1 - t0) / 2, (y1 - y0) / 2, (s1 - s0) / 2, qy, { kind: 'building', bidx: -2, prior: true }, 64, CG.VEHICLE);
  // rampy: náklon okolo vodorovnej osi kolmej na stúpanie
  P.esc = [];
  for (const r of K.ramps) {
    const L = r.a1 - r.a0, rise = r.yB - r.yA, ang = Math.atan2(rise, L), len = Math.hypot(L, rise);
    const am = (r.a0 + r.a1) / 2, bm = (r.b0 + r.b1) / 2, ym = (r.yA + r.yB) / 2;
    // stred kvádra posunutý o polovicu hrúbky pod hornú plochu
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    const ac = am - nx * r.th / 2, yc = ym - ny * r.th / 2;
    let q;
    if (r.axis === 't') q = qy.mult(new CANNON.Quaternion().setFromAxisAngle(new CANNON.Vec3(0, 0, 1), ang));
    else q = qy.mult(new CANNON.Quaternion().setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -ang));
    const hb = (r.b1 - r.b0) / 2;
    const b = r.axis === 't' ? make(ac, yc, bm, len / 2, r.th / 2, hb, q) : make(bm, yc, ac, hb, r.th / 2, len / 2, q);
    if (r.esc) { b.userData.esc = r.esc; P.esc.push({ b, r, ang }); }
  }
}
