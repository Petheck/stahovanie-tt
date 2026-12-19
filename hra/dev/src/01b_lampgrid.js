// =====================================================================
//  SVETELNÁ MRIEŽKA LÁMP – každá pouličná lampa svieti v shaderi na každú
//  vzdialenosť. Žiadne presúvanie obmedzeného počtu svetiel za kamerou,
//  preto sa osvetlenie počas jazdy ani chôdze nemení skokom.
//
//  Mriežka 16 × 16 m v absolútnych súradniciach sa zostaví raz pri načítaní.
//  Bunka obsahuje zoznam lámp, ktorých dosah ju zasahuje (zvyčajne 2, najviac
//  okolo 25). Fragment prejde len lampy svojej bunky, takže cena nezávisí od
//  počtu lámp v meste. Svetlo počíta rovnaká funkcia RE_Direct ako svetlá
//  Three.js (rovnaký materiál, lesk aj odrazy).
//
//  Háčik na Material.prototype doplní výpočet do každého osvetľovaného
//  materiálu (Standard, Physical, Lambert, Phong, Toon) vrátane tých, ktoré
//  majú vlastný onBeforeCompile. Musí sa načítať pred vytvorením materiálov.
// =====================================================================
const LAMPGRID = {
  CELL: 16, MAX: 32,
  U: {
    uLgCell: { value: null },   // RG: začiatok v zozname, počet lámp v bunke
    uLgList: { value: null },   // R: index lampy
    uLgLamp: { value: null },   // 2 texely na lampu: (x, y, z, sila) a (r, g, b, dosah)
    uLgGrid: { value: new THREE.Vector4(0, 0, 1 / 16, 0) }, // x0, z0, 1/bunka, zapnuté
    uLgOrigin: { value: new THREE.Vector2() },              // posun počiatku sveta (render = abs + origin)
  },
  lamps: [], ready: false,
};
const LAMPGRID_PARS = `
uniform highp sampler2D uLgCell; uniform highp sampler2D uLgList; uniform highp sampler2D uLgLamp;
uniform vec4 uLgGrid; uniform vec2 uLgOrigin;
// LAMPGRID`;
const LAMPGRID_LOOP = `
#if defined( RE_Direct )
if (uLgGrid.w > 0.5) {
  // pohľadový priestor -> svet (render) bez inverzie matice: viewMatrix je tuhá transformácia
  mat3 lgR = mat3(viewMatrix);
  vec3 lgW = transpose(lgR) * (geometryPosition - viewMatrix[3].xyz);
  ivec2 lgC = ivec2(floor((lgW.xz - uLgOrigin - uLgGrid.xy) * uLgGrid.z));
  ivec2 lgS = textureSize(uLgCell, 0);
  if (lgC.x >= 0 && lgC.y >= 0 && lgC.x < lgS.x && lgC.y < lgS.y) {
    vec2 lgE = texelFetch(uLgCell, lgC, 0).xy;
    int lgStart = int(lgE.x), lgN = int(lgE.y);
    int lgLW = textureSize(uLgList, 0).x, lgPW = textureSize(uLgLamp, 0).x;
    vec3 lgUp = lgR * vec3(0.0, 1.0, 0.0);
    IncidentLight lgL;
    for (int i = 0; i < ${32}; i++) {
      if (i >= lgN) break;
      int li = lgStart + i;
      int id = int(texelFetch(uLgList, ivec2(li % lgLW, li / lgLW), 0).r);
      int t0 = id * 2;
      vec4 P = texelFetch(uLgLamp, ivec2(t0 % lgPW, t0 / lgPW), 0);
      if (P.w <= 0.0) continue;
      vec4 C = texelFetch(uLgLamp, ivec2((t0 + 1) % lgPW, (t0 + 1) / lgPW), 0);
      vec3 lv = (viewMatrix * vec4(P.x + uLgOrigin.x, P.y, P.z + uLgOrigin.y, 1.0)).xyz - geometryPosition;
      float ld = length(lv);
      if (ld >= C.w) continue;
      lgL.direction = lv / ld;
      // reflektor nadol (uhol 1,05 rad, polotieň 0,65) + slabšia všesmerová zložka na fasády
      float spot = smoothstep(0.4976, 0.9332, dot(lgL.direction, lgUp));
      lgL.color = C.rgb * (P.w * getDistanceAttenuation(ld, C.w, 1.25) * mix(0.25, 1.0, spot));
      lgL.visible = true;
      RE_Direct(lgL, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    }
  }
}
#endif
`;
function lampGridPatch(sh) {
  if (!sh.fragmentShader.includes('#include <lights_fragment_end>') || sh.fragmentShader.includes('// LAMPGRID')) return;
  Object.assign(sh.uniforms, LAMPGRID.U);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>' + LAMPGRID_PARS)
    .replace('#include <lights_fragment_end>', LAMPGRID_LOOP + '#include <lights_fragment_end>');
}
{
  // Prototypový háčik: vlastné onBeforeCompile materiálu sa uloží a zavolá pred doplnením lámp.
  const base = THREE.Material.prototype.onBeforeCompile;
  // Obal patrí ku konkrétnemu vlastnému háčiku. Kód, ktorý si uloží starý háčik a zavolá ho
  // z nového (reťazenie), tak volá pôvodnú funkciu a nie seba.
  const own = new WeakMap(), wraps = new WeakMap();
  const wrap = (f) => {
    let w = wraps.get(f);
    if (!w) {
      w = function (sh, renderer) { f.call(this, sh, renderer); lampGridPatch(sh); };
      w.lampWrap = f;
      w.toString = () => String(f) + '/*lampgrid*/'; // kľúč programu rozlišuje vlastné háčiky
      wraps.set(f, w);
    }
    return w;
  };
  Object.defineProperty(THREE.Material.prototype, 'onBeforeCompile', {
    configurable: true,
    get() { return wrap(own.get(this) || base); },
    set(f) { own.set(this, f && f.lampWrap ? f.lampWrap : f); },
  });
}
// Zostavenie z lámp mesta. Volá sa raz po vzniku game.nightTiles (lifeTick).
LAMPGRID.build = function (game) {
  const L = this.lamps = [];
  const add = (src, x, z, y, ground, color, power, tall, extra) => {
    if (!(Math.abs(x) < 1e8)) return;
    L.push(Object.assign({ src, x, z, y: y - .3 + ground, color, power, tall, reach: tall ? 70 : 40, on: true }, extra));
  };
  // rovnaká farba a sila ako pri pôvodných najbližších svetlách (098m_night.js)
  for (const t of game.nightTiles) {
    const h = t.heads;
    for (let i = 0; i < h.length; i += 2) {
      const x = h[i], z = h[i + 1];
      const zone = Math.sin(Math.floor(x / 81) * 73.15 + Math.floor(z / 88) * 21.6), tall = t.y > 10;
      add('tile', x, z, t.y, TERR.hObj(x, z), tall ? 0xffedd6 : zone > .5 ? 0xd8eaff : zone < .05 ? 0xffa04e : 0xffd2a0,
        tall ? .24 : .87 + .2 * Math.sin(x * .62 + z * 1.3), tall, { tile: t, slot: i / 2 });
    }
  }
  const centre = game.city?.centre;
  if (centre) for (const light of centre.lights) {
    const [x, height, z, id] = light;
    add('centre', x, z, height, TERR.hObj(x, z), 0xffd2a0,
      id === CENTRE.arcade ? .092 : id === CENTRE.mall ? .205 : id === CENTRE.cinema ? .36 : .072, false, { bid: id });
  }
  const n = L.length, C = this.CELL;
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (const l of L) { x0 = Math.min(x0, l.x - l.reach); z0 = Math.min(z0, l.z - l.reach); x1 = Math.max(x1, l.x + l.reach); z1 = Math.max(z1, l.z + l.reach); }
  if (!n) return;
  x0 = Math.floor(x0 / C) * C; z0 = Math.floor(z0 / C) * C;
  const W = Math.ceil((x1 - x0) / C) + 1, H = Math.ceil((z1 - z0) / C) + 1;
  // bunky: lampy, ktorých dosah zasahuje obdĺžnik bunky (najsilnejšie prednostne, ak by ich bolo priveľa)
  const cells = Array.from({ length: W * H }, () => []);
  L.forEach((l, id) => {
    const r = l.reach;
    for (let cx = Math.floor((l.x - r - x0) / C); cx <= Math.floor((l.x + r - x0) / C); cx++)
      for (let cz = Math.floor((l.z - r - z0) / C); cz <= Math.floor((l.z + r - z0) / C); cz++) {
        if (cx < 0 || cz < 0 || cx >= W || cz >= H) continue;
        const dx = Math.max(0, Math.abs(l.x - (x0 + (cx + .5) * C)) - C / 2), dz = Math.max(0, Math.abs(l.z - (z0 + (cz + .5) * C)) - C / 2);
        if (dx * dx + dz * dz < r * r) cells[cx + cz * W].push(id);
      }
  });
  let total = 0, most = 0;
  for (const c of cells) {
    if (c.length > this.MAX) { c.sort((a, b) => L[b].power * (L[b].tall ? 3 : 1) - L[a].power * (L[a].tall ? 3 : 1)); c.length = this.MAX; }
    total += c.length; most = Math.max(most, c.length);
  }
  const cellData = new Float32Array(W * H * 2), LW = 1024, list = new Float32Array(LW * Math.max(1, Math.ceil(total / LW)));
  let k = 0;
  cells.forEach((c, i) => { cellData[i * 2] = k; cellData[i * 2 + 1] = c.length; for (const id of c) list[k++] = id; });
  const PW = 512, lampData = this.lampData = new Float32Array(PW * Math.max(1, Math.ceil(n * 2 / PW)) * 4);
  const col = new THREE.Color();
  L.forEach((l, id) => {
    col.setHex(l.color);
    lampData.set([l.x, l.y, l.z, (l.tall ? 420 : 140) * l.power, col.r, col.g, col.b, l.reach], id * 8);
  });
  const tex = (data, w, h, format) => {
    const t = new THREE.DataTexture(data, w, h, format, THREE.FloatType);
    t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
  };
  this.U.uLgCell.value = tex(cellData, W, H, THREE.RGFormat);
  this.U.uLgList.value = tex(list, LW, list.length / LW, THREE.RedFormat);
  this.U.uLgLamp.value = tex(lampData, PW, lampData.length / 4 / PW, THREE.RGBAFormat);
  this.U.uLgGrid.value.set(x0, z0, 1 / C, 1);
  this.stats = { lamps: n, cells: W * H, entries: total, most };
  this.ready = true;
};
// zhodené lampy (098y_crash.js posúva hlavicu na 1e9) a zrútené budovy centra zhasnú
LAMPGRID.sync = function (game) {
  let dirty = false;
  this.lamps.forEach((l, id) => {
    let on = true;
    if (l.src === 'tile') { const h = l.tile.heads; on = h[l.slot * 2] < 1e8; }
    else if (l.src === 'centre') on = !game.city.state[l.bid];
    if (on !== l.on) { l.on = on; this.lampData[id * 8 + 3] = on ? (l.tall ? 420 : 140) * l.power : 0; dirty = true; }
  });
  if (dirty) this.U.uLgLamp.value.needsUpdate = true;
};
