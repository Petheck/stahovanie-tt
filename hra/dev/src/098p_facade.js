// =====================================================================
//  FASÁDY V OKOLÍ HRÁČA – 3D stavebnica podľa hra/BUDOVY_HYPERREALIZMUS.md:
//  okná s ostením, šambránou, rámom a sklom s izbou za oknom, plechové parapety,
//  profilované rímsy, sokel, zvody, svetlo pouličných lámp na fasádach.
//  Rozvrh okien je rovnaký ako v shaderi budov (098a_city.js); budova, ktorú pokrýva
//  stavebnica, má v stavovej textúre príznak (kanál A) a shader v nej nekreslí okná.
// =====================================================================

// ---------------------------------------------------------------- spoločné pre JS aj GLSL
// celočíselný hash – rovnaký výsledok v JS (Math.imul) aj v GLSL (uint)
function facHash(a, b, c) {
  let h = (Math.imul(a | 0, 0x8da6b343) ^ Math.imul(b | 0, 0xd8163841) ^ Math.imul(c | 0, 0xcb1ab31f)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  h = (h ^ (h >>> 15)) >>> 0;
  return h / 4294967296;
}
const FAC_HASH_GLSL = `
float facHash(float a, float b, float c) {
  uint h = (uint(int(floor(a + 0.5))) * 0x8da6b343u) ^ (uint(int(floor(b + 0.5))) * 0xd8163841u) ^ (uint(int(floor(c + 0.5))) * 0xcb1ab31fu);
  h = (h ^ (h >> 15u)) * 0x2c1b3c6du;
  h = (h ^ (h >> 12u)) * 0x297a2d39u;
  h ^= h >> 15u;
  return float(h) / 4294967296.0;
}`;
// okno (budova, stĺpec, podlažie, dĺžka steny) -> náhodné vlastnosti zhodné v shaderi aj v stavebnici
const facWinKey = (L) => Math.floor(L * 4 + 0.5);
const FAC_LIT = 0.68; // svieti asi tretina okien
// svetlá pouličných lámp na fasádach (16 ďalších lámp za skutočnými svetlami), absolútne súradnice
const FAC_U = {
  uLampP: { value: Array.from({ length: 16 }, () => new THREE.Vector4(0, -999, 0, 0)) },
  uLampC: { value: Array.from({ length: 16 }, () => new THREE.Color(0, 0, 0)) },
};
const FAC_LAMP_GLSL = `
uniform vec4 uLampP[16]; uniform vec3 uLampC[16];
vec3 facLamps(vec3 p, vec3 n) {
  vec3 s = vec3(0.0);
  for (int i = 0; i < 16; i++) {
    vec4 L = uLampP[i]; if (L.w <= 0.0) continue;
    vec3 d = L.xyz - p; float r = max(length(d), 0.6); vec3 l = d / r;
    float nl = max(dot(n, l), 0.0);
    float down = 0.22 + 0.78 * smoothstep(-0.5, 0.55, l.y); // lampa svieti hlavne nadol a do strán
    float win = 1.0 - smoothstep(26.0, 58.0, r);
    s += uLampC[i] * (L.w * nl * down * win / pow(r, 1.3));
  }
  return s * 0.3183;
}`;
// doplní svetlo lámp do MeshStandardMaterial / MeshLambertMaterial (aj inštancovaných)
// stav budovy (zrútenie, sutiny) zo stavovej textúry mesta: diely stavebnice sa hneď skryjú
const FAC_STATE_GLSL = `
#ifdef USE_INSTANCING
attribute float aBid;
#endif
uniform sampler2D uState; uniform float uStateH;
float facAlive() {
#ifdef USE_INSTANCING
  vec2 suv = vec2((mod(aBid, 256.0) + 0.5) / 256.0, (floor(aBid / 256.0) + 0.5) / uStateH);
  vec4 st = texture2D(uState, suv); return step(0.995, st.r) * (1.0 - step(0.01, st.b));
#else
  return 1.0;
#endif
}`;
function facStateUniforms(sh) { const U = game && game.city && game.city.buildUni; sh.uniforms.uState = U ? U.uState : { value: null }; sh.uniforms.uStateH = U ? U.uStateH : { value: 1 }; }
function facLampPatch(sh) {
  sh.uniforms.uLampP = FAC_U.uLampP; sh.uniforms.uLampC = FAC_U.uLampC; sh.uniforms.uNight = CITY_UNI.uNight; facStateUniforms(sh);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFacAbs;\n' + FAC_STATE_GLSL)
    .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 fp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        fp = instanceMatrix * fp;
      #endif
      vFacAbs = fp.xyz; if (facAlive() < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFacAbs; uniform float uNight;\n' + FAC_LAMP_GLSL)
;
}

// ---------------------------------------------------------------- štýl budovy (typológia z kap. 5 promptu)
// typ: 'A' rodinný dom, 'B' bytovka 50. rokov, 'C' panelák, 'D' meštiansky dom v centre, 'F' kúpele/hotel, 'G' ostatné
function facStyle(city, i) {
  if (!city._facSt) city._facSt = new Map();
  let st = city._facSt.get(i); if (st) return st;
  const cls = city.cls[i], h = city.bh[i], P = PDATA.poi || {};
  const near = (k, r) => P[k] && Math.hypot(city.bx[i] - P[k][0], city.bz[i] - P[k][1]) < r;
  let type = 'G';
  if (cls === 0) type = 'A';
  else if (cls === 1 || cls === 2 || cls === 6) {
    if (near('Kúpeľný ostrov', 520)) type = 'F';
    else if (near('Centrum', 480) && h <= 15) type = 'D';
    else if (h > 17) type = 'C';
    else type = 'B';
  }
  const r = (k) => hash01(i, 200 + k);
  const age = type === 'A' ? 0.25 + r(1) * 0.6 : type === 'C' ? 0.3 + r(1) * 0.5 : type === 'F' ? 0.15 + r(1) * 0.3 : 0.45 + r(1) * 0.5;
  const insulated = (type === 'C' && r(2) < 0.55) || (type === 'B' && r(2) < 0.18) || (type === 'A' && r(2) < 0.35);
  const trimOn = type === 'B' || type === 'D' || (type === 'A' && r(3) < 0.35) || (type === 'G' && cls === 6);
  const trims = [0xf3f1ea, 0xece6d6, 0xf6f4ee, 0xe4ded0, 0xd9d4c8];
  st = {
    type, age, insulated,
    trim: trimOn && !insulated ? (type === 'D' ? 2 : 1) : 0,
    trimCol: trims[Math.floor(r(4) * trims.length)],
    depth: insulated ? 0.26 : type === 'C' ? 0.1 : type === 'D' ? 0.32 : type === 'A' ? 0.16 : 0.19,
    pvc: type === 'F' ? 1 : insulated ? 0.92 : type === 'C' ? 0.7 : type === 'A' ? 0.75 : type === 'D' ? 0.35 : 0.42, // podiel vymenených plastových okien
    wood: type === 'D' ? 3 : 0,
    frameCol: type === 'D' && r(5) < 0.45 ? 0x5a3b26 : type === 'A' && r(5) < 0.3 ? 0x4a3020 : 0xf4f4f0,
    sillCol: [0x9da3a7, 0x6c5442, 0xe9e9e4, 0x8b8f92][Math.floor(r(6) * 4)],
    plinth: type === 'C' ? 0x8e8a83 : [0x9c978d, 0xb3ab9b, 0x8b867c, 0xa8a196][Math.floor(r(7) * 4)],
  };
  city._facSt.set(i, st);
  return st;
}

// balkóny: bitová maska stĺpcov okien na stene (0 = bez balkónov); balkóny sú na podlažiach 1 až po posledné celé
function facBalMask(city, i, ri, k, L, door) {
  if (ri !== 0 || city.cls[i] !== 1 || city.bh[i] < 8.5 || L < 9) return 0;
  if (i===CENTRE.mall || i===CENTRE.cinema || city.centre?.fronts.get(i)?.get(k)?.landmark) return 0;
  const st = facStyle(city, i);
  if (st.type !== 'B' && st.type !== 'C' && st.type !== 'D' && st.type !== 'F') return 0;
  if (facHash(i, k, 555) > (L >= 14 ? 0.72 : 0.3)) return 0;
  const n = Math.max(1, Math.floor(L / 3)), cw = L / n;
  const pat = st.type === 'C' ? 2 : st.type === 'F' ? 1 : 3, off = Math.floor(facHash(i, k, 556) * pat);
  const nearDoor = (u) => { if (!door) return false; const dd = door.sp > 0 ? (((u - door.u0 + door.sp * 0.5) % door.sp) + door.sp) % door.sp - door.sp * 0.5 : u - door.u0; return Math.abs(dd) < 2.6; };
  let mask = 0;
  for (let ci = 0; ci < Math.min(n, 22); ci++) {
    if (pat > 1 && (ci + off) % pat !== 1) continue;
    if (nearDoor((ci + 0.5) * cw)) continue;
    mask += 2 ** ci;
  }
  return mask;
}
const facBalHas = (mask, ci) => ci < 22 && Math.floor(mask / 2 ** ci) % 2 === 1;
// rozmery a štýl balkóna podľa typu budovy: [vyloženie, šírka (podiel bunky), štýl zábradlia]
// štýly: 0 ozdobné prúty 50. rokov, 1 plech lodžie, 2 sklo, 3 kované prúty
function facBalInfo(st, cw) {
  if (st.type === 'C') return { d: 1.25, w: Math.min(cw - 0.3, 2.9), rail: 1 };
  if (st.type === 'F') return { d: 1.4, w: cw + 0.002, rail: 2 };
  if (st.type === 'D') return { d: 0.85, w: Math.min(cw - 0.6, 2.2), rail: 3 };
  return { d: 1.1, w: Math.min(cw - 0.45, 2.7), rail: 0 };
}
// ---------------------------------------------------------------- geometrie stavebnice (jednotkové, v metroch)
const FACG = {};
function facBox(g, x0, y0, z0, x1, y1, z1) { const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.push(b.toNonIndexed()); }
function facMerge(list) { const g = mergeGeometries(list.map((x) => { const y = x.index ? x.toNonIndexed() : x; if (y.attributes.uv) y.deleteAttribute('uv'); for (const k of Object.keys(y.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') y.deleteAttribute(k); return y; })); g.computeBoundingSphere(); return g; }
// šambrána (okno 1,2 × 1,4 m): plastický rám so zrazenými hranami, spodný pás širší
function facTrimGeo(style, door) {
  const W = 1.2, H = door ? 2.3 : 1.4, b = style === 2 ? 0.17 : 0.14, bb = style === 2 ? 0.2 : 0.16, p = style === 2 ? 0.06 : 0.045, bev = 0.012;
  const s = new THREE.Shape();
  if (door) { // dvere na balkón: šambrána do tvaru U (bez spodného pásu)
    s.moveTo(-W / 2 - b, 0); s.lineTo(-W / 2, 0); s.lineTo(-W / 2, H); s.lineTo(W / 2, H); s.lineTo(W / 2, 0); s.lineTo(W / 2 + b, 0); s.lineTo(W / 2 + b, H + b); s.lineTo(-W / 2 - b, H + b); s.closePath();
  } else {
    s.moveTo(-W / 2 - b, -bb); s.lineTo(W / 2 + b, -bb); s.lineTo(W / 2 + b, H + b); s.lineTo(-W / 2 - b, H + b); s.closePath();
    const hole = new THREE.Path(); hole.moveTo(-W / 2, 0); hole.lineTo(-W / 2, H); hole.lineTo(W / 2, H); hole.lineTo(W / 2, 0); hole.closePath(); s.holes.push(hole);
  }
  const e = new THREE.ExtrudeGeometry(s, { depth: p - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 1, curveSegments: 1 });
  e.translate(0, 0, bev);
  const parts = [e];
  if (style === 2) {
    // nadokenná rímsa (meštianske domy): profil – podložka, žliabok, krycia doska
    const g = []; const x0 = -W / 2 - b - 0.08, x1 = W / 2 + b + 0.08, y = H + b; void bb;
    facBox(g, x0 + 0.03, y, 0, x1 - 0.03, y + 0.05, p + 0.03);
    facBox(g, x0 + 0.01, y + 0.05, 0, x1 - 0.01, y + 0.09, p + 0.07);
    facBox(g, x0, y + 0.09, 0, x1, y + 0.14, p + 0.11);
    parts.push(...g);
  }
  return facMerge(parts);
}
// plechový parapet: sklon von, odkvapový nos
function facSillGeo() {
  const W = 1.2;
  const s = new THREE.Shape();
  // tvar v rovine (x = hĺbka von, y = výška); vytiahnutie pozdĺž šírky okna
  // jednotková hĺbka: zadná hrana z = -1 (pri ráme), predná z = 0 (nos); škáluje sa podľa hĺbky ostenia
  s.moveTo(-1, 0.006); s.lineTo(-0.035, -0.024); s.lineTo(0, -0.03); s.lineTo(0, -0.068); s.lineTo(-0.03, -0.068); s.lineTo(-0.03, -0.042); s.lineTo(-1, -0.012); s.closePath();
  const e = new THREE.ExtrudeGeometry(s, { depth: W + 0.04, bevelEnabled: false });
  e.translate(0, 0, -(W + 0.04) / 2); e.rotateY(-Math.PI / 2); // x(tvaru) -> z, vytiahnutie -> x
  return facMerge([e]);
}
// ostenie: 4 vnútorné plochy otvoru (jednotkové: šírka 1, výška 1, hĺbka 1), farba = zatienenie
function facRevealGeo() {
  const P = [], N = [], C = [];
  const quad = (a, b, c, d, n, ca, cb) => { for (const [v, col] of [[a, ca], [b, cb], [c, cb], [a, ca], [c, cb], [d, ca]]) { P.push(...v); N.push(...n); C.push(col, col, col); } };
  const f = 1.0, bk = 0.55; // predná hrana svetlá, vzadu tieň (AO)
  quad([-0.5, 0, 0], [-0.5, 0, -1], [-0.5, 1, -1], [-0.5, 1, 0], [1, 0, 0], f, bk); // ľavé
  quad([0.5, 0, -1], [0.5, 0, 0], [0.5, 1, 0], [0.5, 1, -1], [-1, 0, 0], bk, f); // pravé
  quad([-0.5, 1, 0], [-0.5, 1, -1], [0.5, 1, -1], [0.5, 1, 0], [0, -1, 0], f * 0.8, bk * 0.85); // nadpražie (podhľad)
  quad([-0.5, 0, -1], [-0.5, 0, 0], [0.5, 0, 0], [0.5, 0, -1], [0, 1, 0], bk, f); // spodok
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.computeBoundingSphere(); return g;
}
// rámy okien (rovina z = 0 je predná plocha rámu, hĺbka dozadu)
function facFrameGeo(kind) {
  const W = 1.2, H = 1.4, g = [];
  const frame = (x0, y0, x1, y1, w, z0, z1) => { facBox(g, x0, y0, z0, x1, y0 + w, z1); facBox(g, x0, y1 - w, z0, x1, y1, z1); facBox(g, x0, y0 + w, z0, x0 + w, y1 - w, z1); facBox(g, x1 - w, y0 + w, z0, x1, y1 - w, z1); };
  if (kind === 0) {
    // drevené zdvojené okno 50. rokov: rám, nadsvetlík, dve krídla, kľučky
    const f = 0.065, tr = H * 0.7;
    frame(-W / 2, 0, W / 2, H, f, -0.07, 0);
    facBox(g, -W / 2 + f, tr - 0.03, -0.07, W / 2 - f, tr + 0.03, 0);
    facBox(g, -0.04, f, -0.06, 0.04, tr - 0.03, 0.005);
    frame(-W / 2 + f, f, -0.04, tr - 0.03, 0.045, -0.05, 0.012); frame(0.04, f, W / 2 - f, tr - 0.03, 0.045, -0.05, 0.012);
    frame(-W / 2 + f, tr + 0.03, W / 2 - f, H - f, 0.04, -0.05, 0.01);
    facBox(g, -0.075, tr * 0.52, 0.012, -0.055, tr * 0.52 + 0.12, 0.035); facBox(g, 0.055, tr * 0.52, 0.012, 0.075, tr * 0.52 + 0.12, 0.035);
    facBox(g, -0.03, tr + 0.08, 0.01, 0.03, tr + 0.1, 0.03);
  } else if (kind === 1) {
    // plastové okno: hrubší profil, dve krídla bez nadsvetlíka, kľučka
    const f = 0.07;
    frame(-W / 2, 0, W / 2, H, f, -0.08, 0);
    facBox(g, -0.045, f, -0.07, 0.045, H - f, 0.004);
    frame(-W / 2 + f, f, -0.045, H - f, 0.06, -0.06, 0.014); frame(0.045, f, W / 2 - f, H - f, 0.06, -0.06, 0.014);
    facBox(g, 0.05, H * 0.5 - 0.06, 0.014, 0.068, H * 0.5 + 0.06, 0.04); facBox(g, 0.05, H * 0.5 + 0.04, 0.03, 0.068, H * 0.5 + 0.06, 0.06);
  } else {
    // historické okno: krížové priečky, 6 tabúľ
    const f = 0.07;
    frame(-W / 2, 0, W / 2, H, f, -0.08, 0);
    facBox(g, -0.035, f, -0.07, 0.035, H - f, 0.004);
    for (const sx of [-1, 1]) { const a = sx < 0 ? -W / 2 + f : 0.035, b = sx < 0 ? -0.035 : W / 2 - f; frame(a, f, b, H - f, 0.045, -0.06, 0.012); for (const t of [0.36, 0.68]) facBox(g, a, f + (H - 2 * f) * t - 0.015, -0.05, b, f + (H - 2 * f) * t + 0.015, 0.01); }
    facBox(g, 0.045, H * 0.48, 0.012, 0.06, H * 0.48 + 0.12, 0.035);
  }
  return facMerge(g);
}
// zvod: rúra s objímkami a kolenom pri zemi (jednotková výška 1, škáluje sa len Y)
function facPipeGeo() { const c = new THREE.CylinderGeometry(0.055, 0.055, 1, 10, 1, true); c.translate(0, 0.5, 0); return facMerge([c]); }
function facClampGeo() { const g = []; facBox(g, -0.07, -0.02, -0.07, 0.07, 0.02, 0.07); facBox(g, -0.012, -0.015, -0.16, 0.012, 0.015, -0.06); return facMerge(g); }
function facShoeGeo() { const a = new THREE.CylinderGeometry(0.055, 0.055, 0.3, 10); a.rotateX(Math.PI / 4); a.translate(0, 0.12, 0.1); const b = new THREE.CylinderGeometry(0.065, 0.055, 0.12, 10); b.translate(0, 0.32, 0); return facMerge([a, b]); }
// rímsa pod strechou: profil (pás, výžľabok, krycia doska) – dĺžka 1 pozdĺž x
function facCorniceGeo() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.34); s.lineTo(0.05, -0.34); s.lineTo(0.05, -0.27); s.quadraticCurveTo(0.08, -0.25, 0.1, -0.2); s.lineTo(0.12, -0.18); s.quadraticCurveTo(0.2, -0.16, 0.22, -0.08); s.lineTo(0.26, -0.07); s.lineTo(0.26, 0); s.lineTo(0, 0); s.closePath();
  const e = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 4 });
  e.translate(0, 0, -0.5); e.rotateY(-Math.PI / 2);
  return facMerge([e]);
}
function facPlinthGeo() { const g = []; facBox(g, -0.5, 0, 0, 0.5, 1, 0.045); facBox(g, -0.5, 0.97, 0.045, 0.5, 1, 0.06); return facMerge(g); }
// balkónové dvere (výška 2,3 m): dve krídla, dolná plná výplň, nadsvetlík
function facDoorFrameGeo(kind) {
  const W = 1.2, H = 2.3, g = [], f = kind === 1 ? 0.07 : 0.065;
  const frame = (x0, y0, x1, y1, w, z0, z1) => { facBox(g, x0, y0, z0, x1, y0 + w, z1); facBox(g, x0, y1 - w, z0, x1, y1, z1); facBox(g, x0, y0 + w, z0, x0 + w, y1 - w, z1); facBox(g, x1 - w, y0 + w, z0, x1, y1 - w, z1); };
  frame(-W / 2, 0, W / 2, H, f, -0.08, 0);
  const tr = kind === 1 ? H - f : H * 0.8;
  if (kind !== 1) facBox(g, -W / 2 + f, tr - 0.03, -0.07, W / 2 - f, tr + 0.03, 0);
  facBox(g, -0.045, f, -0.07, 0.045, tr - 0.03, 0.004);
  for (const sx of [-1, 1]) {
    const a = sx < 0 ? -W / 2 + f : 0.045, b = sx < 0 ? -0.045 : W / 2 - f;
    frame(a, f, b, tr - 0.03, 0.06, -0.06, 0.014);
    facBox(g, a + 0.06, f + 0.06, -0.02, b - 0.06, 0.85, 0.01); // dolná výplň
  }
  if (kind !== 1) frame(-W / 2 + f, tr + 0.03, W / 2 - f, H - f, 0.04, -0.05, 0.01);
  facBox(g, 0.05, 1.0, 0.014, 0.068, 1.14, 0.04);
  return facMerge(g);
}
// balkónová doska: profil s odkvapovým skosením (x = šírka 1, y = hrúbka 1 nadol, z = vyloženie 1)
function facSlabGeo() {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(1, 0); s.lineTo(1, -0.78); s.lineTo(0.96, -1); s.lineTo(0, -1); s.closePath();
  const e = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); e.rotateY(-Math.PI / 2); e.translate(0.5, 0, 0);
  return facMerge([e]);
}
function facRailGeo(w, h) { const g = []; facBox(g, -0.5, -h / 2, -w / 2, 0.5, h / 2, w / 2); return facMerge(g); }
function facBarGeo() { const c = new THREE.CylinderGeometry(0.0075, 0.0075, 1, 6, 1, true); c.translate(0, 0.5, 0); return facMerge([c]); }
function facArcGeo() { const t = new THREE.TorusGeometry(0.052, 0.0065, 5, 10, Math.PI); return facMerge([t]); }
function facPanelGeo() {
  // plech s vlnami (lodžie panelákov): zvislé rebrá ako skutočná geometria
  const P = [], N = [], n = 24;
  for (let i = 0; i < n; i++) {
    const x0 = -0.5 + i / n, x1 = -0.5 + (i + 1) / n, xm = (x0 + x1) / 2;
    const quad = (a, b, z0, z1, nx) => { const nz = Math.sqrt(Math.max(0, 1 - nx * nx)); for (const [x, y, z] of [[a, 0, z0], [b, 0, z1], [b, 1, z1], [a, 0, z0], [b, 1, z1], [a, 1, z0]]) { P.push(x, y, z); N.push(nx, 0, nz); } };
    quad(x0, xm, 0, 0.012, -0.55); quad(xm, x1, 0.012, 0, 0.55);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.computeBoundingSphere(); return g;
}
// obsah balkóna: truhlík s kvetmi, plastová stolička, sušiak s bielizňou (farby vo vrcholoch)
function facColored(list) { return facMerge(list.map(([geo, col]) => { const g = geo.index ? geo.toNonIndexed() : geo; const c = new THREE.Color(col), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; })); }
function facPlanterGeo() {
  const L = []; const box = (x0, y0, z0, x1, y1, z1) => { const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return b; };
  L.push([box(-0.3, 0, -0.08, 0.3, 0.16, 0.08), 0x8a4a2c]);
  for (let k = 0; k < 6; k++) { const s = new THREE.IcosahedronGeometry(0.07 + (k % 3) * 0.015, 0); s.translate(-0.24 + k * 0.096, 0.2 + (k % 2) * 0.04, (k % 2 ? 0.02 : -0.02)); L.push([s, k % 3 === 1 ? 0xc23a4e : 0x3d6b2c]); }
  return facColored(L);
}
function facChairGeo() {
  const L = [], c = 0xe8e6e0; const box = (x0, y0, z0, x1, y1, z1) => { const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return b; };
  L.push([box(-0.22, 0.42, -0.22, 0.22, 0.46, 0.2), c], [box(-0.22, 0.46, -0.24, 0.22, 0.86, -0.2), c]);
  for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.18], [0.2, 0.18]]) L.push([box(x - 0.018, 0, z - 0.018, x + 0.018, 0.42, z + 0.018), c]);
  return facColored(L);
}
function facRackGeo() {
  const L = []; const box = (x0, y0, z0, x1, y1, z1) => { const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return b; };
  const m = 0xcfd2d4; L.push([box(-0.6, 0.95, -0.25, 0.6, 0.97, 0.25), m]);
  for (const x of [-0.58, 0.58]) L.push([box(x - 0.01, 0, -0.27, x + 0.01, 0.97, -0.25), m], [box(x - 0.01, 0, 0.25, x + 0.01, 0.97, 0.27), m]);
  const cl = [0xd9d6cc, 0x3c5f8a, 0xb23b3b, 0xe2d27a, 0x5a7d4a, 0xf0f0f0];
  for (let k = 0; k < 6; k++) { const x0 = -0.52 + k * 0.18; L.push([box(x0, 0.45 + (k % 3) * 0.08, -0.2 + (k % 2) * 0.2, x0 + 0.14, 0.95, -0.19 + (k % 2) * 0.2), cl[k]]); }
  return facColored(L);
}
// ---------------------------------------------------------------- vchody
// otvor dverí: veľký (dvojkrídlové + nadsvetlík, š. 1,7 m, v. 2,7 m) / malý (rodinný dom, 1,1 × 2,1 m)
const FAC_DOOR = { big: { W: 1.7, H: 2.7, dep: 0.26 }, small: { W: 1.1, H: 2.1, dep: 0.18 } };
function facUShape(W, H, b) { const s = new THREE.Shape(); s.moveTo(-W / 2 - b, 0); s.lineTo(-W / 2, 0); s.lineTo(-W / 2, H); s.lineTo(W / 2, H); s.lineTo(W / 2, 0); s.lineTo(W / 2 + b, 0); s.lineTo(W / 2 + b, H + b); s.lineTo(-W / 2 - b, H + b); s.closePath(); return s; }
function facPortalGeo(v) {
  const { W, H } = FAC_DOOR[v], parts = [];
  // dvojstupňový portál z omietky (vonkajší plochý pás + vnútorný vystúpený rám)
  const o = new THREE.ExtrudeGeometry(facUShape(W + 0.24, H, 0.22), { depth: 0.035, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 }); o.translate(0, 0, 0.006);
  const i2 = new THREE.ExtrudeGeometry(facUShape(W, H, 0.12), { depth: 0.07, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 }); i2.translate(0, 0, 0.008);
  parts.push(o, i2);
  if (v === 'big') { // panel nad dverami s kruhovým reliéfom (vlastný motív)
    const g = []; facBox(g, -W / 2 - 0.12, H + 0.12, 0, W / 2 + 0.12, H + 0.62, 0.03); parts.push(...g);
    const ring = new THREE.TorusGeometry(0.17, 0.022, 6, 28); ring.translate(0, H + 0.37, 0.04); parts.push(ring);
    const leaf = new THREE.CylinderGeometry(0.11, 0.11, 0.025, 20); leaf.rotateX(Math.PI / 2); leaf.scale(0.45, 1, 1); leaf.rotateZ(0.6); leaf.translate(0, H + 0.37, 0.042); parts.push(leaf);
  }
  return facMerge(parts);
}
function facCanopyGeo(v) {
  const { W, H } = FAC_DOOR[v], Wc = v === 'big' ? W + 1.1 : W + 0.7, dep = v === 'big' ? 1.25 : 0.85;
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(dep, 0); s.lineTo(dep, 0.13); s.lineTo(dep - 0.04, 0.15); s.lineTo(0, 0.3); s.closePath();
  const e = new THREE.ExtrudeGeometry(s, { depth: Wc, bevelEnabled: false }); e.rotateY(-Math.PI / 2); e.translate(Wc / 2, 0, 0);
  e.translate(0, H + (v === 'big' ? 0.66 : 0.18), 0);
  return facMerge([e]);
}
function facDoorLeafGeo(v) {
  const { W, H } = FAC_DOOR[v], g = [], f = 0.08;
  const frame = (x0, y0, x1, y1, w, z0, z1) => { facBox(g, x0, y0, z0, x1, y0 + w, z1); facBox(g, x0, y1 - w, z0, x1, y1, z1); facBox(g, x0, y0 + w, z0, x0 + w, y1 - w, z1); facBox(g, x1 - w, y0 + w, z0, x1, y1 - w, z1); };
  frame(-W / 2, 0, W / 2, H, f, -0.09, 0);
  if (v === 'big') {
    const tr = H - 0.6; facBox(g, -W / 2 + f, tr - 0.04, -0.09, W / 2 - f, tr + 0.04, 0);
    for (const x of [-(W - 2 * f) / 6, (W - 2 * f) / 6]) facBox(g, x - 0.025, tr + 0.04, -0.07, x + 0.025, H - f, -0.01); // nadsvetlík – 3 tabule
    facBox(g, -0.03, f, -0.08, 0.03, tr - 0.04, 0.01);
    for (const sx of [-1, 1]) {
      const a = sx < 0 ? -W / 2 + f : 0.03, b = sx < 0 ? -0.03 : W / 2 - f;
      frame(a, f, b, tr - 0.04, 0.09, -0.07, 0.015);
      facBox(g, a, f, -0.07, b, f + 0.2, 0.02); // kopacia lišta
      facBox(g, a + 0.09, 1.05, -0.07, b - 0.09, 1.15, 0.012); // stredná priečka (2 × 2 tabule)
      facBox(g, (a + b) / 2 - 0.02, f + 0.2, -0.07, (a + b) / 2 + 0.02, tr - 0.13, 0.008);
    }
    facBox(g, -0.11, 1.0, 0.015, -0.05, 1.03, 0.06); facBox(g, 0.05, 1.0, 0.015, 0.11, 1.03, 0.06); // kľučky
    facBox(g, -W / 4 - 0.12, 0.42, 0.015, -W / 4 + 0.12, 0.46, 0.03); // poštový otvor
  } else {
    facBox(g, -W / 2 + f, f, -0.07, W / 2 - f, 1.05, 0.012); // plná dolná časť
    facBox(g, -W / 2 + f, 1.05, -0.07, W / 2 - f, 1.13, 0.012);
    facBox(g, -0.025, 1.13, -0.06, 0.025, H - f, 0.006);
    facBox(g, W / 2 - f - 0.14, 0.98, 0.012, W / 2 - f - 0.05, 1.01, 0.05);
  }
  return facMerge(g);
}
function facStepGeo(v) {
  const { W } = FAC_DOOR[v], g = [], w = W + (v === 'big' ? 1.1 : 0.6);
  facBox(g, -w / 2, 0, 0, w / 2, 0.15, v === 'big' ? 0.95 : 0.6);
  if (v === 'big') facBox(g, -w / 2 - 0.25, 0, 0.95, w / 2 + 0.25, 0.075, 1.25);
  return facMerge(g);
}
function facLampGeo() {
  const L = []; const box = (x0, y0, z0, x1, y1, z1) => { const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return b; };
  L.push([box(-0.1, 0, 0, 0.1, 0.24, 0.025), 0x2c2e30], [box(-0.08, 0.02, 0.025, 0.08, 0.22, 0.11), 0x3a3c3f]);
  return facColored(L);
}
function facLampGlowGeo() { const g = []; facBox(g, -0.07, 0.035, 0.11, 0.07, 0.205, 0.114); return facMerge(g); }
function facBellGeo() {
  const L = []; const box = (x0, y0, z0, x1, y1, z1) => { const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return b; };
  L.push([box(-0.075, 0, 0, 0.075, 0.32, 0.025), 0xb9bcbf]);
  for (let r = 0; r < 6; r++) for (let c = 0; c < 2; c++) { L.push([box(-0.06 + c * 0.065, 0.03 + r * 0.045, 0.025, -0.06 + c * 0.065 + 0.055, 0.03 + r * 0.045 + 0.03, 0.03), 0xf1eedf]); L.push([box(-0.06 + c * 0.065 + 0.04, 0.04 + r * 0.045, 0.03, -0.06 + c * 0.065 + 0.05, 0.05 + r * 0.045, 0.036), 0x2b2b2b]); }
  return facColored(L);
}
// tabuľky s číslami domov: atlas 10 × 10 (modré orientačné čísla)
function facNumberAtlas() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d');
  for (let k = 0; k < 100; k++) {
    const px = (k % 10) * 102.4, py = Math.floor(k / 10) * 102.4;
    x.fillStyle = '#1f4f9c'; x.beginPath(); x.roundRect ? x.roundRect(px + 6, py + 16, 90, 70, 10) : x.rect(px + 6, py + 16, 90, 70); x.fill();
    x.strokeStyle = '#f4f4f0'; x.lineWidth = 4; x.beginPath(); x.roundRect ? x.roundRect(px + 12, py + 22, 78, 58, 7) : x.rect(px + 12, py + 22, 78, 58); x.stroke();
    x.fillStyle = '#f7f7f2'; x.font = 'bold 44px "Segoe UI", Arial, Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(k + 1), px + 51, py + 53);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function facPlateGeo() { const g = new THREE.PlaneGeometry(0.2, 0.2); g.translate(0, 0, 0.012); const b = []; facBox(b, -0.1, -0.075, 0, 0.1, 0.075, 0.01); const m = mergeGeometries([b[0], g.toNonIndexed()].map((x) => { const y = x.index ? x.toNonIndexed() : x; if (!y.attributes.uv) y.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(y.attributes.position.count * 2), 2)); return y; })); return m; }
// ---------------------------------------------------------------- technika na fasáde
function facBoxC(L, x0, y0, z0, x1, y1, z1, col) { const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); L.push([b, col]); }
function facVentGeo() { const L = [], w = 0xeeeeea; facBoxC(L, -0.08, -0.08, 0, 0.08, 0.08, 0.012, w); for (let k = 0; k < 5; k++) facBoxC(L, -0.065, -0.06 + k * 0.03, 0.012, 0.065, -0.05 + k * 0.03, 0.026, k % 2 ? 0xd8d8d2 : 0xe6e6e0); facBoxC(L, -0.06, -0.065, 0.005, 0.06, 0.065, 0.008, 0x1d1d1d); return facColored(L); }
function facAcGeo() {
  const L = [], c = 0xe9e8e2; facBoxC(L, -0.4, 0, 0.1, 0.4, 0.55, 0.38, c);
  for (let k = 0; k < 9; k++) facBoxC(L, -0.36 + k * 0.05, 0.08, 0.38, -0.335 + k * 0.05, 0.47, 0.39, 0x9a9a96);
  L.push([new THREE.CylinderGeometry(0.17, 0.17, 0.01, 18).rotateX(Math.PI / 2).translate(0.12, 0.275, 0.392), 0x5a5a58]);
  facBoxC(L, -0.35, -0.03, 0, -0.32, 0.03, 0.42, 0x8d9094); facBoxC(L, 0.32, -0.03, 0, 0.35, 0.03, 0.42, 0x8d9094);
  return facColored(L);
}
function facDishGeo() {
  const pts = []; for (let k = 0; k <= 8; k++) { const r = k / 8 * 0.32; pts.push(new THREE.Vector2(r, r * r * 0.9)); }
  const d = new THREE.LatheGeometry(pts, 20); d.rotateX(Math.PI / 2); d.rotateY(0.5); d.translate(0, 0.32, 0.38);
  const L = [[d, 0xdcdcd6]]; facBoxC(L, -0.02, 0.2, 0, 0.02, 0.24, 0.34, 0x8a8c8e); facBoxC(L, -0.05, 0.15, 0, 0.05, 0.3, 0.02, 0x8a8c8e);
  L.push([new THREE.CylinderGeometry(0.012, 0.012, 0.42, 5).rotateX(1.2).translate(-0.05, 0.36, 0.55), 0x6a6c6e]); facBoxC(L, -0.08, 0.42, 0.7, -0.02, 0.48, 0.76, 0x3a3a3a);
  return facColored(L);
}
function facBoxesGeo(kind) { // plyn (žltá) / elektromer (sivá) skrinka v sokli
  const L = [], c = kind ? 0xc9cbc6 : 0xe5e3da; facBoxC(L, -0.3, 0, 0, 0.3, 0.62, 0.24, c); facBoxC(L, -0.28, 0.02, 0.24, 0.28, 0.6, 0.25, kind ? 0xbfc1bc : 0xd9d6cc);
  facBoxC(L, 0.18, 0.3, 0.25, 0.24, 0.34, 0.27, 0x2c2c2c); if (!kind) facBoxC(L, -0.2, 0.44, 0.25, -0.02, 0.52, 0.255, 0xd8b630);
  return facColored(L);
}
function facWireGeo() { const c = new THREE.CylinderGeometry(0.004, 0.004, 1, 4, 1, true); c.translate(0, 0.5, 0); return facMerge([c]); }
function facBwinGeo() {
  // suterénne okno v sokli: zapustený otvor, kovový rám, mreža
  const L = []; facBoxC(L, -0.42, 0.1, -0.12, 0.42, 0.13, 0.02, 0xb2aca2); facBoxC(L, -0.42, 0.47, -0.12, 0.42, 0.5, 0.02, 0xb2aca2);
  facBoxC(L, -0.42, 0.13, -0.12, -0.39, 0.47, 0.02, 0xb2aca2); facBoxC(L, 0.39, 0.13, -0.12, 0.42, 0.47, 0.02, 0xb2aca2);
  facBoxC(L, -0.39, 0.13, -0.12, 0.39, 0.47, -0.1, 0x101214); facBoxC(L, -0.38, 0.14, -0.1, 0.38, 0.16, -0.08, 0x4a4643);
  for (let k = 0; k < 6; k++) facBoxC(L, -0.32 + k * 0.128, 0.13, -0.02, -0.31 + k * 0.128, 0.47, -0.01, 0x3b3937);
  return facColored(L);
}
function facWallLampGeo() {
  const L = []; facBoxC(L, -0.05, -0.05, 0, 0.05, 0.05, 0.03, 0x2c2c2c); L.push([new THREE.CylinderGeometry(0.018, 0.018, 0.9, 6).rotateX(Math.PI / 2).translate(0, 0, 0.45), 0x3a3a3a]);
  L.push([new THREE.CylinderGeometry(0.06, 0.16, 0.14, 12).translate(0, -0.05, 0.9), 0x2a2b2c]);
  return facColored(L);
}
function facKitGeos() {
  if (FACG.ready) return FACG;
  FACG.trim1 = facTrimGeo(1); FACG.trim2 = facTrimGeo(2); FACG.sill = facSillGeo(); FACG.reveal = facRevealGeo();
  FACG.frame0 = facFrameGeo(0); FACG.frame1 = facFrameGeo(1); FACG.frame2 = facFrameGeo(2);
  const gl = new THREE.PlaneGeometry(1, 1); gl.translate(0, 0.5, 0); FACG.glass = gl;
  FACG.trimD1 = facTrimGeo(1, true); FACG.trimD2 = facTrimGeo(2, true); FACG.dframe0 = facDoorFrameGeo(0); FACG.dframe1 = facDoorFrameGeo(1);
  FACG.slab = facSlabGeo(); FACG.railTop = facRailGeo(0.05, 0.035); FACG.railBot = facRailGeo(0.03, 0.03); { const g = []; facBox(g, -0.0225, 0, -0.0225, 0.0225, 1, 0.0225); FACG.post = facMerge(g); } FACG.bar = facBarGeo(); FACG.arc = facArcGeo(); FACG.arcD = facArcGeo().rotateZ(Math.PI); FACG.panel = facPanelGeo();
  FACG.gpanel = facRailGeo(0.012, 1); FACG.planter = facPlanterGeo(); FACG.chair = facChairGeo(); FACG.rack = facRackGeo(); FACG.bulb = facMerge([new THREE.SphereGeometry(0.016, 6, 4)]);
  for (const v of ['big', 'small']) { FACG['portal_' + v] = facPortalGeo(v); FACG['canopy_' + v] = facCanopyGeo(v); FACG['leaf_' + v] = facDoorLeafGeo(v); FACG['step_' + v] = facStepGeo(v); }
  FACG.lamp = facLampGeo(); FACG.lampGlow = facLampGlowGeo(); FACG.bell = facBellGeo(); FACG.plate = facPlateGeo();
  FACG.vent = facVentGeo(); FACG.ac = facAcGeo(); FACG.dish = facDishGeo(); FACG.gasbox = facBoxesGeo(0); FACG.elbox = facBoxesGeo(1); FACG.wire = facWireGeo(); FACG.bwin = facBwinGeo(); FACG.wlamp = facWallLampGeo();
  { const g = []; facBox(g, -0.055, -0.055, -0.05, 0.055, 0.055, 0.0); FACG.wlampGlow = facMerge(g); }
  { const u = new THREE.BoxGeometry(1, 1, 1); FACG.ubox = facMerge([u]); }
  FACG.pipe = facPipeGeo(); FACG.clamp = facClampGeo(); FACG.shoe = facShoeGeo(); FACG.cornice = facCorniceGeo(); FACG.plinth = facPlinthGeo();
  FACG.ready = true; return FACG;
}

// ---------------------------------------------------------------- sklo s izbou za oknom (interior mapping), záclony, odraz
function facGlassMaterial(schoolWorld = null) {
  const uniforms = Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), { uLampP: FAC_U.uLampP, uLampC: FAC_U.uLampC, uNight: CITY_UNI.uNight, uTime: CITY_UNI.uTime });
  { const U = game && game.city && game.city.buildUni; uniforms.uState = U ? U.uState : { value: null }; uniforms.uStateH = U ? U.uStateH : { value: 1 }; }
  if (schoolWorld) uniforms.uSchoolWorld = {value:schoolWorld};
  return new THREE.ShaderMaterial({
    defines: schoolWorld ? { CLASSROOM: 1 } : {},
    uniforms, fog: true,
    vertexShader: `
      #ifdef CLASSROOM
      uniform mat4 uSchoolWorld;
      #endif
      attribute vec4 aWin; attribute vec3 aSize;
      ${FAC_STATE_GLSL}
      varying vec3 vL; varying vec3 vCamL; varying vec4 vWin; varying vec3 vSize; varying vec3 vAbs; varying vec3 vNA; varying vec3 vTA; varying vec3 vCamA;
      #include <fog_pars_vertex>
      void main() {
        vec3 p = vec3(position.x * aSize.x, position.y * aSize.y, 0.0);
        vec4 a = instanceMatrix * vec4(p, 1.0);
        vAbs = a.xyz;
        vec4 mvPosition = modelViewMatrix * a;
        gl_Position = projectionMatrix * mvPosition; if (facAlive() < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        mat3 R = mat3(instanceMatrix);
        vec3 camA = cameraPosition - modelMatrix[3].xyz; vCamA = camA;
        vCamL = transpose(R) * (camA - instanceMatrix[3].xyz);
        #ifdef CLASSROOM
          // Školské okná sú lokálne v skupine priečelia. Lampy používajú súradnice mesta.
          mat3 localToCity = mat3(uSchoolWorld);
          vAbs = (uSchoolWorld * a).xyz;
          vec3 localEye = transpose(localToCity) * camA;
          vCamL = transpose(R) * (localEye - instanceMatrix[3].xyz);
          vCamA = localToCity * localEye + uSchoolWorld[3].xyz;
          R = localToCity * R;
        #endif
        vL = p; vWin = aWin; vSize = aSize; vNA = R * vec3(0.0, 0.0, 1.0); vTA = R * vec3(1.0, 0.0, 0.0);
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float uNight; uniform float uTime;
      varying vec3 vL; varying vec3 vCamL; varying vec4 vWin; varying vec3 vSize; varying vec3 vAbs; varying vec3 vNA; varying vec3 vTA; varying vec3 vCamA;
      ${FAC_LAMP_GLSL}
      #include <fog_pars_fragment>
      float h1(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = h1(i.x + i.y * 57.0), b = h1(i.x + 1.0 + i.y * 57.0), c = h1(i.x + (i.y + 1.0) * 57.0), d = h1(i.x + 1.0 + (i.y + 1.0) * 57.0); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
      void main() {
        float W = vSize.x, H = vSize.y, seed = floor(vWin.x * 4096.0 + .5) / 4096.0, lit = vWin.y, cur = vWin.z, tmp = vWin.w;
        vec3 rd = normalize(vL - vCamL);
        // --- izba: šírka, hĺbka, podlaha a strop (okno začína 0,95 m nad podlahou)
        float rw = max(2.8, W * 2.4), dep = 3.0 + h1(seed * 7.1) * 2.6;
        float rx0 = -rw * 0.5 + (h1(seed * 3.3) - 0.5) * 0.9, rx1 = rx0 + rw, fy0 = -vSize.z, fy1 = 2.67 - vSize.z;
        #ifdef CLASSROOM
          fy1 = H + .37;
          dep = 5.3 + h1(seed * 4.7);
          rx0 *= 1.38;
          rx1 *= 1.38;
        #endif
        vec3 o = vL;
        float tB = (-dep - o.z) / min(rd.z, -1e-4);
        float tX = rd.x > 0.0 ? (rx1 - o.x) / max(rd.x, 1e-4) : (rx0 - o.x) / min(rd.x, -1e-4);
        float tY = rd.y > 0.0 ? (fy1 - o.y) / max(rd.y, 1e-4) : (fy0 - o.y) / min(rd.y, -1e-4);
        float t = min(tB, min(tX, tY)); vec3 hp = o + rd * t;
        float pal = h1(seed * 13.7);
        vec3 wallC = pal < 0.25 ? vec3(0.82, 0.78, 0.68) : pal < 0.5 ? vec3(0.78, 0.8, 0.74) : pal < 0.7 ? vec3(0.86, 0.82, 0.74) : pal < 0.85 ? vec3(0.7, 0.74, 0.8) : vec3(0.88, 0.7, 0.56);
        vec3 c; vec3 nF;
        if (t == tB) { c = wallC; nF = vec3(0.0, 0.0, 1.0);
          // obraz / skriňa na zadnej stene
          vec2 q = hp.xy - vec2(mix(rx0, rx1, 0.3 + h1(seed * 5.1) * 0.4), 0.35);
          if (abs(q.x) < 0.4 && abs(q.y) < 0.28) c = mix(vec3(0.3, 0.22, 0.16), vec3(0.45, 0.5, 0.55) * vn(hp.xy * 9.0), step(abs(q.x), 0.36) * step(abs(q.y), 0.24));
          if (h1(seed * 9.9) < 0.5 && abs(hp.x - rx1 + 0.55) < 0.5 && hp.y < 1.05) c = vec3(0.36, 0.25, 0.17) * (0.8 + 0.2 * step(0.02, abs(hp.x - rx1 + 0.55)));
        } else if (t == tX) { c = wallC * 0.86; nF = vec3(-sign(rd.x), 0.0, 0.0);
          if (hp.y < 0.25 && abs(hp.z + dep * 0.55) < dep * 0.3) c = vec3(0.28, 0.2, 0.15); // nábytok pri stene
        } else if (rd.y < 0.0) { nF = vec3(0.0, 1.0, 0.0);
          float pl = fract(hp.x * 5.5); c = h1(seed * 2.2) < 0.6 ? vec3(0.42, 0.29, 0.18) * (0.8 + 0.25 * vn(vec2(floor(hp.x * 5.5) * 7.0, hp.z * 1.3))) * (0.85 + 0.15 * step(0.04, pl)) : vec3(0.36, 0.33, 0.31);
        } else { c = vec3(0.9, 0.88, 0.84); nF = vec3(0.0, -1.0, 0.0); }
        #ifdef CLASSROOM
          // Školská tabuľa, drevený obklad, nástenné oznamy a stropné žiarivky.
          vec2 uvWall = vec2(t == tB ? hp.x : hp.z + dep*.5, hp.y);
          if(t != tY){
            c = wallC * (t == tB ? .98 : .82);
            if(hp.y < .38) c = vec3(.24,.175,.113)*(.78+.18*smoothstep(.0,.06,fract(uvWall.x*7.)));
            if(abs(uvWall.x)<1.9 && abs(hp.y-.94)<.55){
              c = vec3(.25,.23,.21);
              if(abs(uvWall.x)<1.85 && abs(hp.y-.94)<.51)
                c = pal<.65 ? vec3(.046,.124,.102) : vec3(.64,.62,.56);
            }
            if(abs(uvWall.x+2.35)<.24 && abs(hp.y-1.12)<.38) c = vec3(.85,.76,.62);
          }
        #endif
        // --- osvetlenie izby: stropné svietidlo / lampa, inak tma
        vec3 lampP = vec3((rx0 + rx1) * 0.5 + (h1(seed * 4.4) - 0.5) * 0.8, fy1 - 0.4, -dep * 0.48);
        vec3 dl = lampP - hp; float dd = length(dl);
        vec3 bulb = tmp < 0.62 ? vec3(1.0, 0.6, 0.3) : tmp < 0.86 ? vec3(1.0, 0.8, 0.58) : vec3(0.72, 0.84, 1.0);
        float tv = step(0.93, tmp) * (0.55 + 0.45 * sin(uTime * 7.0 + seed * 40.0) * sin(uTime * 2.3));
        float irr = (0.2 + 1.5 * max(dot(nF, dl / dd), 0.0) / (dd * dd * 0.45 + 0.6));
        vec3 room = c * (lit * uNight * irr * mix(bulb, vec3(0.45, 0.6, 1.0), tv) * 1.25 + 0.006);
        room += lit * uNight * bulb * 2.2 * smoothstep(0.24, 0.0, length(hp - lampP) - 0.05) * step(0.5, h1(seed * 6.6));
        #ifdef CLASSROOM
          vec2 qLight = abs(mod(hp.xz+vec2(1.7,.24),vec2(3.4,2.4))-vec2(1.7,1.2));
          float dLight = max(qLight.x-.68,qLight.y-.095);
          float lampAA = clamp(fwidth(dLight)*.65,.002,.22);
          float lum = (t==tY && rd.y>0.) ? (1.-smoothstep(-lampAA,lampAA,dLight))+.17*exp(-max(0.,dLight)*6.) : 0.;
          room = c*(lit*uNight*bulb*(.145+.46*irr)+.009) + bulb*lit*uNight*lum*1.6;
          // Spodný okraj krídla, prach pri ráme a tieň ostenia
          vec2 edge = min(vec2(W*.5+vL.x,vL.y),vec2(W*.5-vL.x,H-vL.y));
          room *= .57+.43*smoothstep(.0,.125,min(edge.x,edge.y));
        #endif
        // --- záclony, závesy, žalúzie, rolety (v rovine skla)
        float u = vL.x / W + 0.5, v = vL.y / H;
        vec3 col = room; float cov = 0.0;
        if (cur >= 0.0 && cur < 0.55) { // záclona (tyl) – priesvitná, so záhybmi
          float fq = u * W * 38.0, fa = fwidth(fq);
          float fold = 0.65 + 0.35 * sin(fq + vn(vec2(u * 9.0, seed * 20.0)) * 3.0) * (1.0 - smoothstep(0.8, 2.0, fa));
          float a = 0.55 + 0.1 * fold; vec3 tc = vec3(0.86, 0.84, 0.78) * fold;
          col = mix(col, tc * (0.02 + lit * uNight * bulb * 0.75 + 0.03), a); cov = a;
        }
        if (cur > 0.3 && cur < 0.72) { // závesy po stranách
          float side = min(u, 1.0 - u), wD = 0.14 + 0.16 * h1(seed * 8.3);
          float dr = smoothstep(wD + 0.01, wD - 0.01, side);
          vec3 dc = h1(seed * 3.9) < 0.5 ? vec3(0.42, 0.16, 0.12) : h1(seed * 4.9) < 0.5 ? vec3(0.2, 0.26, 0.36) : vec3(0.55, 0.47, 0.32);
          dc *= 0.65 + 0.35 * sin(u * 70.0);
          col = mix(col, dc * (0.015 + lit * uNight * bulb * 0.35), dr);
        }
        if (cur > 0.72 && cur < 0.86) { // žalúzie spustené do istej výšky
          float bot = 1.0 - h1(seed * 2.7) * 0.85, ly = vL.y * 32.0, aa = fwidth(ly);
          float sl = step(bot, v) * mix(smoothstep(0.35 - aa, 0.35 + aa, fract(ly)), 0.65, smoothstep(0.25, 0.6, aa)); // lamely bez zrnenia
          col = mix(col, vec3(0.78, 0.76, 0.7) * (0.02 + lit * uNight * bulb * 0.5), sl * 0.92);
        }
        if (cur > 0.86) { // vonkajšia roleta (plastové lamely)
          float bot = 1.0 - h1(seed * 5.3) * 0.95; float sl = step(bot, v);
          float ly2 = vL.y * 22.0, aa2 = fwidth(ly2);
          col = mix(col, vec3(0.62, 0.62, 0.6) * (0.7 + 0.3 * mix(smoothstep(0.15 - aa2, 0.15 + aa2, fract(ly2)), 0.85, smoothstep(0.25, 0.6, aa2))) * 0.06, sl);
        }
        // --- odraz na skle: nočná obloha, žiara mesta, odlesky lámp
        vec3 V = normalize(vCamA - vAbs);
        float ct = clamp(dot(V, vNA), 0.0, 1.0);
        float F = 0.04 + 0.96 * pow(1.0 - ct, 5.0);
        vec3 Rv = reflect(-V, vNA);
        vec3 env = mix(vec3(0.05, 0.045, 0.04), vec3(0.012, 0.016, 0.03), smoothstep(-0.1, 0.5, Rv.y)) + vec3(0.09, 0.05, 0.02) * smoothstep(0.25, -0.2, Rv.y);
        #ifdef CLASSROOM
          // Odraz vzdialenej uličnej zástavby na skle.
          float angle=dot(Rv,vTA);
          float roof=.15+.067*h1(floor(angle*7.));
          vec2 cell=abs(fract(vec2(angle*27.,Rv.y*22.))-.5);
          float reflection=(1.-smoothstep(.17,.24,cell.x))*(1.-smoothstep(.22,.31,cell.y));
          env = mix(vec3(.021,.026,.035)+vec3(.39,.24,.14)*reflection*step(.71,h1(floor(angle*27.)+17.*floor(Rv.y*22.))),
                    vec3(.087,.132,.209),smoothstep(roof-.016,roof+.016,Rv.y));
          F=.134+.83*pow(1.-ct,3.);
        #endif
        vec3 spec = vec3(0.0);
        for (int i = 0; i < 16; i++) { vec4 L = uLampP[i]; if (L.w <= 0.0) continue; vec3 d = L.xyz - vAbs; float r = length(d); spec += uLampC[i] * L.w * pow(max(dot(Rv, d / r), 0.0), 900.0) / (r * 0.35 + 1.0); }
        float dirt = vn(vL.xy * 6.0 + seed * 30.0) * 0.5 + vn(vL.xy * 23.0) * 0.5;
        vec3 outc = mix(col, env, F * (1.0 - cov * 0.5)) + spec * uNight * (0.6 + 0.4 * dirt) * 0.05;
        outc += vec3(0.012, 0.012, 0.011) * dirt * (0.4 + F);
        gl_FragColor = vec4(outc, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

// ---------------------------------------------------------------- svetelná hmla okolo lámp (halo), aditívne billboardy
const FAC_HALOS = 128;
class FacHalos {
  constructor(group) {
    const g = new THREE.PlaneGeometry(1, 1);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uWet: CITY_UNI.uWet, uNight: CITY_UNI.uNight }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: `attribute vec3 aCol; varying vec2 vUv; varying vec3 vCol; void main() { vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float s = length(instanceMatrix[0].xyz); vUv = position.xy; vCol = aCol; gl_Position = projectionMatrix * (c + vec4(position.xy * s, 0.0, 0.0)); }`,
      fragmentShader: `uniform float uWet; uniform float uNight; varying vec2 vUv; varying vec3 vCol; void main() { float d = length(vUv) * 2.0; float a = exp(-d * d * 4.0) * 0.35 + exp(-d * 9.0) * 0.5; gl_FragColor = vec4(vCol * a * (0.55 + 0.9 * uWet) * uNight, 1.0); }`,
    });
    g.setAttribute('aCol', new THREE.InstancedBufferAttribute(new Float32Array(FAC_HALOS * 3), 3));
    this.mesh = new THREE.InstancedMesh(g, this.mat, FAC_HALOS); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; group.add(this.mesh);
    this.m4 = new THREE.Matrix4(); this.c = new THREE.Color();
  }
  set(list) { // [ [x, y, z, colorHex, size, sila 0..1], ... ] v absolútnych súradniciach
    const a = this.mesh.geometry.attributes.aCol.array; let n = 0;
    for (const [x, y, z, col, sz, f = 1] of list) { if (n >= FAC_HALOS) break; this.m4.makeScale(sz, sz, sz).setPosition(x, y, z); this.mesh.setMatrixAt(n, this.m4); this.c.setHex(col).multiplyScalar(f); a[n * 3] = this.c.r; a[n * 3 + 1] = this.c.g; a[n * 3 + 2] = this.c.b; n++; }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.geometry.attributes.aCol.needsUpdate = true;
  }
}
// ---------------------------------------------------------------- stavebnica fasád
// jemné ozdobné oblúky zábradlí (tenké tyčky, ~100 trojuholníkov na kus) – ďalej ako 50 m sú menšie ako pixel
const FAC_FINE = new Set(['arc', 'arcD']), FAC_FINE_R = 50;
class FacadeDetail {
  constructor(city, group) {
    this.city = city; this.R = 100; this.capWin = 7000; this.last = new THREE.Vector2(1e9, 1e9);
    this.enabled = true; this.dirty = true; this.flagged = new Set();
    const G = facKitGeos();
    const std = (o) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color: 0xffffff, roughness: 0.85, metalness: 0 }, o)); m.onBeforeCompile = facLampPatch; return m; };
    const plaster = std({ roughness: 0.92 }), revealM = std({ roughness: 0.95, vertexColors: true }), frameM = std({ roughness: 0.48 });
    const sillM = std({ roughness: 0.42, metalness: 0.55 }), pipeM = std({ roughness: 0.5, metalness: 0.45 });
    const concrete = std({ roughness: 0.95 }), railM = std({ roughness: 0.55, metalness: 0.35 }), colorM = std({ roughness: 0.8, vertexColors: true });
    const glassRail = new THREE.MeshStandardMaterial({ color: 0x9fb7c4, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false }); glassRail.onBeforeCompile = facLampPatch;
    const bulbM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.9, 1.1), toneMapped: false }); bulbM.onBeforeCompile = facLampPatch;
    const lampGlowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.35, 2.6), toneMapped: false }); lampGlowM.onBeforeCompile = facLampPatch;
    const plateM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.1, map: facNumberAtlas() });
    plateM.onBeforeCompile = (sh) => { facLampPatch(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aNum;').replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = vMapUv * 0.1 + aNum;'); };
    this.mats = { plaster, revealM, frameM, sillM, pipeM, concrete, railM, colorM, glassRail, bulbM, lampGlowM, plateM, glass: facGlassMaterial() };
    // typ dielu -> [geometria, materiál, kapacita, vrhá tieň]
    const defs = {
      trim1: [G.trim1, plaster, 9000, false], trim2: [G.trim2, plaster, 4000, false], sill: [G.sill, sillM, 9000, false], reveal: [G.reveal, revealM, 9000, false],
      frame0: [G.frame0, frameM, 7000, false], frame1: [G.frame1, frameM, 9000, false], frame2: [G.frame2, frameM, 4000, false], glass: [G.glass, this.mats.glass, 9000, false],
      trimD1: [G.trimD1, plaster, 3000, false], trimD2: [G.trimD2, plaster, 1500, false], dframe0: [G.dframe0, frameM, 3000, false], dframe1: [G.dframe1, frameM, 3000, false],
      slab: [G.slab, concrete, 3000, true], railTop: [G.railTop, railM, 9000, false], railBot: [G.railBot, railM, 9000, false], post: [G.post, railM, 9000, false],
      bar: [G.bar, railM, 60000, false], arc: [G.arc, railM, 20000, false], arcD: [G.arcD, railM, 30000, false], panel: [G.panel, railM, 6000, true], gpanel: [G.gpanel, glassRail, 6000, false],
      planter: [G.planter, colorM, 2500, false], chair: [G.chair, colorM, 1500, false], rack: [G.rack, colorM, 1500, false], bulb: [G.bulb, bulbM, 20000, false],
      portal_big: [G.portal_big, plaster, 300, false], portal_small: [G.portal_small, plaster, 300, false], canopy_big: [G.canopy_big, concrete, 300, true], canopy_small: [G.canopy_small, concrete, 300, true],
      leaf_big: [G.leaf_big, frameM, 300, false], leaf_small: [G.leaf_small, frameM, 300, false], step_big: [G.step_big, concrete, 300, false], step_small: [G.step_small, concrete, 300, false],
      lamp: [G.lamp, colorM, 600, false], lampGlow: [G.lampGlow, lampGlowM, 600, false], bell: [G.bell, colorM, 300, false], plate: [G.plate, plateM, 300, false],
      vent: [G.vent, colorM, 6000, false], ac: [G.ac, colorM, 800, true], dish: [G.dish, colorM, 800, true], gasbox: [G.gasbox, colorM, 400, false], elbox: [G.elbox, colorM, 400, false],
      wire: [G.wire, pipeM, 12000, false], bwin: [G.bwin, colorM, 4000, false], wlamp: [G.wlamp, colorM, 200, false], wlampGlow: [G.wlampGlow, this.mats.bulbM, 200, false],
      ubox: [G.ubox, frameM, 9000, false], awn: [G.ubox, std({ roughness: 0.92 }), 600, true],
      pipe: [G.pipe, pipeM, 1500, false], clamp: [G.clamp, pipeM, 9000, false], shoe: [G.shoe, pipeM, 1500, false], cornice: [G.cornice, plaster, 4000, false], plinth: [G.plinth, plaster, 4000, false],
    };
    this.mesh = new THREE.Group(); this.mesh.name = 'facadeKit'; group.add(this.mesh);
    this.halos = new FacHalos(this.mesh); this.halos.mesh.layers.enable(28); this.curB = 0;
    // dve sady (A/B): nová sa skladá na pozadí, potom sa vymenia
    this.sets = [0, 1].map(() => {
      const S = {};
      for (const [k, [geo, mat, cap, cast]] of Object.entries(defs)) {
        const g = geo.clone(); g.setAttribute('aBid', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1));
        if (k === 'glass') { g.setAttribute('aWin', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)); g.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3)); }
        const m = new THREE.InstancedMesh(g, mat, cap); m.count = 0; m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        if (k === 'plate') g.setAttribute('aNum', new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2));
        const noCol = new Set(['glass', 'reveal', 'bulb', 'gpanel', 'lampGlow', 'plate', 'lamp', 'bell', 'vent', 'ac', 'dish', 'gasbox', 'elbox', 'bwin', 'wlamp', 'wlampGlow', 'planter', 'chair', 'rack']);
        if (!noCol.has(k)) { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); }
        if (k === 'reveal') m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
        m.visible = false;
        // V mlákach sa prejavia najmä presvetlené okná a vstupy.
        if (['glass','gpanel','lampGlow','wlampGlow','bulb','panel','slab'].includes(k))m.layers.enable(28);
        this.mesh.add(m); S[k] = { m, n: 0, cap }; // vrstva 28 = odrazy v mlákach
      }
      return S;
    });
    this.front = 0; this.job = null;
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(); this.c = new THREE.Color(); this.axis = new THREE.Vector3(0, 1, 0);
  }
  // pridanie inštancie dielu do skladanej sady
  put(k, x, y, z, ang, sx, sy, sz, col) {
    const e = this.B[k]; if (e.n >= e.cap) return -1;
    if (this.curD > FAC_FINE_R && FAC_FINE.has(k)) return -1;
    this.m4.compose(this.p.set(x, y, z), this.q.setFromAxisAngle(this.axis, ang), this.s.set(sx, sy, sz));
    this.m4.toArray(e.m.instanceMatrix.array, e.n * 16); e.m.geometry.attributes.aBid.array[e.n] = this.curB;
    if (e.m.instanceColor && col !== undefined) { this.c.setHex(col); e.m.instanceColor.array[e.n * 3] = this.c.r; e.m.instanceColor.array[e.n * 3 + 1] = this.c.g; e.m.instanceColor.array[e.n * 3 + 2] = this.c.b; }
    return e.n++;
  }
  putQ(k, x, y, z, q, sx, sy, sz, col) {
    const e = this.B[k]; if (e.n >= e.cap) return -1;
    this.m4.compose(this.p.set(x, y, z), q, this.s.set(sx, sy, sz)); this.m4.toArray(e.m.instanceMatrix.array, e.n * 16); e.m.geometry.attributes.aBid.array[e.n] = this.curB;
    if (e.m.instanceColor && col !== undefined) { this.c.setHex(col); e.m.instanceColor.array.set([this.c.r, this.c.g, this.c.b], e.n * 3); }
    return e.n++;
  }
  // kábel s prievisom medzi dvoma bodmi (8 úsekov), 4 cm od steny
  cable(a, b, sag) {
    const N = 8, v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
    let px = a[0], py = a[1], pz = a[2];
    for (let k = 1; k <= N; k++) {
      const t = k / N, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag;
      v.set(x - px, y - py, z - pz); const l = v.length(); if (l < 1e-4) continue;
      q.setFromUnitVectors(up, v.multiplyScalar(1 / l)); this.putQ('wire', px, py, pz, q, 1.2, l, 1.2, 0x1c1c1c);
      px = x; py = y; pz = z;
    }
  }
  building(i, ax, az) {
    if(i===4541||i===6339||i===PRIOR.id || i===CENTRE.mall || i===CENTRE.cinema)return false;
    const C = this.city, cls = C.cls[i];
    if (cls === 3 || cls === 4 || C.state[i] !== 0) return false;
    const kind = B_KIND[cls] ?? 0; if (kind > 1.5) return false;
    const st = facStyle(C, i), h = C.bh[i], by = C.baseY ? C.baseY[i] : 0, rings = C.rings(i); if (!rings.length) return false;
    this.curB = i;
    const doors = C.doorOf.get(i), fcol = C.fcolA ? C.fcolA[i] : 0xd8cdb8;
    const revCol = new THREE.Color(fcol).multiplyScalar(0.92).getHex();
    let wins = 0;
    rings.forEach((R, ri) => {
      const m = R.length / 2;
      let a2 = 0; for (let k = 0; k < m; k++) { const k2 = (k + 1) % m; a2 += R[k * 2] * R[k2 * 2 + 1] - R[k2 * 2] * R[k * 2 + 1]; }
      const sgn = (ri === 0 ? 1 : -1) * (a2 > 0 ? 1 : -1);
      for (let k = 0; k < m; k++) {
        const k2 = (k + 1) % m, x1 = R[k * 2], z1 = R[k * 2 + 1], x2 = R[k2 * 2], z2 = R[k2 * 2 + 1];
        const L = Math.hypot(x2 - x1, z2 - z1); if (L < 1.8) continue;
        const ux = (x2 - x1) / L, uz = (z2 - z1) / L, nx = uz * sgn, nz = -ux * sgn, ang = Math.atan2(nx, nz);
        // Vzdialenú odvrátenú stenu zakryje samotná budova. Rezerva
        // pokrýva pohyb kamery počas zostavovania ďalšej sady.
        if ((ax-x1)*nx+(az-z1)*nz < -32) continue;
        const at = (u, off) => [x1 + ux * u + nx * off, z1 + uz * u + nz * off];
        const front = ri === 0 && C.centre.fronts.get(i)?.get(k);
        const retail = front && front.shops.length && i!==CENTRE.villa83;
        // rímsa pod strechou, sokel, zvod
        if (!front && h > 4.5 && cls !== 5) { const [cx, cz] = at(L / 2, 0); this.put('cornice', cx, by + h, cz, ang, L + 0.3, st.type === 'D' ? 1.25 : 1, st.type === 'D' ? 1.3 : 1, st.trim ? st.trimCol : new THREE.Color(fcol).multiplyScalar(1.04).getHex()); }
        if (!retail) { const [cx, cz] = at(L / 2, 0); const ph = st.type === 'A' ? 0.45 : st.type === 'C' ? 0.9 : 0.75; this.put('plinth', cx, by, cz, ang, L + 0.01, ph, 1, st.plinth); }
        if (!retail && ri === 0 && L > 5 && h > 3.5 && cls !== 5) {
          const u = 0.3, [px, pz] = at(u, 0.16);
          this.put('pipe', px, by + 0.35, pz, ang, 1, h - 0.35, 1, 0x7b8086);
          for (let y = 1.6; y < h - 0.3; y += 1.6) this.put('clamp', px, by + y, pz, ang, 1, 1, 1, 0x6d7176);
          this.put('shoe', px, by, pz, ang, 1, 1, 1, 0x7b8086);
        }
        // okná – rovnaké rozloženie ako v shaderi budov
        const door = ri === 0 && doors ? doors.get(k) : null;
        const nearDoor = (u) => { if (!door) return false; const dd = door.sp > 0 ? ((u - door.u0 + door.sp * 0.5) % door.sp + door.sp) % door.sp - door.sp * 0.5 : u - door.u0; return Math.abs(dd) < 1.62; };
        const n = Math.max(1, Math.floor(L / 3.0)), cw = L / n, hw = Math.min(0.6, cw * 0.3), W = hw * 2, sxW = W / 1.2, key = facWinKey(L);
        if (door) this.entrance(i, st, door, L, at, ang, by, kind, [nx, nz]);
        if (ri === 0 && st.type !== 'G') {
          const t2 = facHash(i, k, 7070);
          // plynová / elektromerová skrinka v sokli pri vchode
          if (door && t2 < 0.55) { const du = door.u0 + (t2 < 0.27 ? -1 : 1) * 2.1; if (du > 0.5 && du < L - 0.5) { const [gx2, gz2] = at(du, 0); this.put(t2 < 0.4 ? 'gasbox' : 'elbox', gx2, by + 0.25, gz2, ang, 1, 1, 1); } }
          // kábel cez fasádu (od rímsy šikmo k oknu)
          if (h > 6 && L > 8 && t2 > 0.72) { const ua = L * (0.15 + 0.2 * facHash(i, k, 7071)), ub = L * (0.45 + 0.4 * facHash(i, k, 7072)), yb2 = 3 * (1 + Math.floor(facHash(i, k, 7073) * Math.max(1, Math.floor(h / 3) - 1))) + 2.6;
            const A = at(ua, 0.04), Bq = at(ub, 0.04); this.cable([A[0], by + h - 0.4, A[1]], [Bq[0], by + Math.min(yb2, h - 1), Bq[1]], 0.25); }
          // bleskozvod na nároží so svorkami a revíznou skrinkou
          if (h > 7 && k === 0 && facHash(i, 0, 7074) < 0.4) { const [wx, wz] = at(L - 0.22, 0.03); this.put('wire', wx, by + 0.2, wz, ang, 1.6, h - 0.2, 1.6, 0x8f9396); for (let y = 1.8; y < h; y += 1.5) this.put('clamp', wx, by + y, wz, ang, 0.25, 0.4, 0.25, 0x8f9396); this.put('elbox', wx, by + 1.6, wz, ang, 0.35, 0.35, 0.4); }
          // nástenné svietidlo na ramene (ako na fotke)
          if (h > 6 && L > 10 && t2 > 0.4 && t2 < 0.47) { const [lx, lz] = at(L * 0.5 + 1.5, 0); this.put('wlamp', lx, by + 3.6, lz, ang, 1, 1, 1); const [gx3, gz3] = at(L * 0.5 + 1.5, 0.9); this.put('wlampGlow', gx3, by + 3.5, gz3, ang, 1, 1, 1); }
        }
        const bmask = facBalMask(C, i, ri, k, L, door), bi = bmask ? facBalInfo(st, cw) : null;
        const ex = [nz, -nx]; // lokálna os x rámu (z = von zo steny)
        if (!retail && kind === 1 && h + 0.35 >= 3) this.shopfront(i, st, L, door, at, ang, by, ex, [nx, nz], key);
        for (let fl = 0; (fl + 1) * 3 <= h + 0.35; fl++) {
          if ((retail || kind === 1) && fl === 0) continue; // výklady prízemia: shopfront()
          for (let ci = 0; ci < n; ci++) {
            const u = (ci + 0.5) * cw; if (fl === 0 && nearDoor(u)) continue;
            const bal = fl > 0 && bmask && facBalHas(bmask, ci);
            const yb = bal ? 0.05 : 0.95, Hh = bal ? 2.3 : 1.4;
            const y0 = by + fl * 3 + yb, [ox, oz] = at(u, 0), D = st.depth;
            const hv = facHash(i, ci + 97 * fl, key), hs = facHash(i + 7919, ci * 13 + fl, key);
            // šambrána a parapet (balkónové dvere: šambrána tvaru U, bez parapetu)
            if (st.trim) this.put((bal ? 'trimD' : 'trim') + (st.trim === 2 ? 2 : 1), ox, y0, oz, ang, sxW, 1, 1, st.trimCol);
            if (!bal) { const nose = st.trim ? (st.trim === 2 ? 0.11 : 0.095) : 0.06; this.put('sill', ox + nx * nose, y0, oz + nz * nose, ang, sxW, 1, D + nose, st.sillCol); }
            this.put('reveal', ox, y0, oz, ang, W, Hh, D, revCol);
            // rám: plastový / drevený / historický podľa štýlu a náhody (okná sa menili postupne)
            const fk = st.wood === 3 ? (hs < 0.8 ? 2 : 1) : hs < st.pvc ? 1 : 0;
            const fcolW = fk === 1 ? (hs < 0.06 ? 0x3b3d40 : 0xf2f2ee) : st.frameCol;
            const [fx, fz] = at(u, -D);
            this.put(bal ? 'dframe' + (fk === 1 ? 1 : 0) : 'frame' + fk, fx, y0, fz, ang, sxW, 1, 1, fcolW);
            // sklo s izbou (aSize.z = výška spodku otvoru nad podlahou izby)
            const [gx, gz] = at(u, -D - 0.035), gi = this.put('glass', gx, y0, gz, ang, 1, 1, 1);
            if (gi >= 0) {
              const g = this.B.glass.m.geometry, aw = g.attributes.aWin.array, as = g.attributes.aSize.array;
              const lit = hv > FAC_LIT ? 1 : 0;
              aw[gi * 4] = facHash(i, ci + 31 * fl, key + 3); aw[gi * 4 + 1] = lit; aw[gi * 4 + 2] = facHash(i + 3, ci + 57 * fl, key); aw[gi * 4 + 3] = facHash(i + 11, ci + 73 * fl, key);
              as[gi * 3] = W; as[gi * 3 + 1] = Hh; as[gi * 3 + 2] = yb;
            }
            if (bal) this.balcony(i, st, bi, ox, by + fl * 3, oz, ang, ex, [nx, nz], ci, fl, key);
            // drobnosti pri okne (len obytné typy): vetracia mriežka, klimatizácia, satelit
            if (st.type !== 'G' && st.type !== 'F') {
              const t1 = facHash(i + 5, ci + 19 * fl, key + 9);
              if (t1 < 0.32) { const sd = t1 < 0.16 ? -1 : 1, [vx, vz] = at(u + sd * (hw + 0.42), 0.0); this.put('vent', vx, by + fl * 3 + 2.05, vz, ang, 1, 1, 1); }
              if (fl > 0 && !bal && t1 > 0.93) { const [ax2, az2] = at(u + (hw + 0.62) * (t1 > 0.965 ? 1 : -1), 0); this.put('ac', ax2, by + fl * 3 + 0.35, az2, ang, 1, 1, 1); }
              if (fl > 0 && t1 > 0.6 && t1 < 0.63) { const [dx2, dz2] = at(u + (hw + 0.5), 0); this.put('dish', dx2, by + fl * 3 + 1.2, dz2, ang + 0.3, 1, 1, 1); }
            }
            // suterénne okno pod oknom prízemia
            if (fl === 0 && ri === 0 && (st.type === 'B' || st.type === 'C' || st.type === 'D') && facHash(i, ci, 4242) < 0.7) { const [bx2, bz2] = at(u, 0.045); this.put('bwin', bx2, by, bz2, ang, 1, 1, 1); }
            wins++;
          }
        }
      }
    });
    return wins >= 0;
  }
  // výklady obchodu: hliníkové rámy, priečky, sklo s osvetleným interiérom, niekde markíza
  shopfront(i, st, L, door, at, ang, by, ex, en, key) {
    const sn = Math.max(1, Math.floor(L / 5)), sw = L / sn, hw = sw * 0.4, W = hw * 2, H = 2.4, D = 0.16;
    const P = (u, x, z) => { const [ox, oz] = at(u, 0); return [ox + ex[0] * x + en[0] * z, oz + ex[1] * x + en[1] * z]; };
    for (let si = 0; si < sn; si++) {
      const u = (si + 0.5) * sw;
      if (door) { const dd = door.sp > 0 ? (((u - door.u0 + door.sp * 0.5) % door.sp) + door.sp) % door.sp - door.sp * 0.5 : u - door.u0; if (Math.abs(dd) < hw + 1.62) continue; }
      const y0 = by + 0.45, fc = facHash(i, si, 3131) < 0.7 ? 0x30343a : 0xd9dcdf;
      { const [ox, oz] = at(u, 0); this.put('reveal', ox, y0, oz, ang, W, H, D, 0x6f6b66); }
      const box = (x, y, z, sx, sy, sz, col, k = 'ubox') => { const [px, pz] = P(u, x, z); this.put(k, px, y0 + y, pz, ang, sx, sy, sz, col); };
      // rám, priečky, nadsvetlík
      box(0, 0.03, -D + 0.04, W, 0.06, 0.08, fc); box(0, H - 0.03, -D + 0.04, W, 0.06, 0.08, fc);
      box(-hw + 0.03, H / 2, -D + 0.04, 0.06, H, 0.08, fc); box(hw - 0.03, H / 2, -D + 0.04, 0.06, H, 0.08, fc);
      const nm = Math.max(1, Math.round(W / 1.5)); for (let m = 1; m < nm; m++) box(-hw + m * W / nm, H / 2, -D + 0.04, 0.05, H, 0.07, fc);
      box(0, H - 0.5, -D + 0.04, W, 0.05, 0.07, fc);
      const [gx, gz] = P(u, 0, -D + 0.005), gi = this.put('glass', gx, y0, gz, ang, 1, 1, 1);
      if (gi >= 0) { const g = this.B.glass.m.geometry, aw = g.attributes.aWin.array, as = g.attributes.aSize.array; aw[gi * 4] = facHash(i, si, 3132); aw[gi * 4 + 1] = facHash(i, si, 3133) < 0.55 ? 1 : 0; aw[gi * 4 + 2] = -1; aw[gi * 4 + 3] = 0.8; as[gi * 3] = W; as[gi * 3 + 1] = H; as[gi * 3 + 2] = 0.45; }
      // markíza (látková, šikmá) nad výkladom
      if (facHash(i, si, 3134) < 0.45 && !this.city.v01Fix?.get(i)?.noAwn) { // bez markíz, kde ich fotka nemá (098zz_v01budovy.js)
        const cloth = [0x224c52, 0x802d35, 0x224373, 0x875531, 0x3d5a2a][Math.floor(facHash(i, si, 3135) * 5)];
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.35));
        const [ax2, az2] = P(u, 0, 0.5); this.putQ('awn', ax2, y0 + H + 0.32, az2, q, W + 0.3, 0.03, 1.05, cloth);
        const [vx, vz] = P(u, 0, 0.98); this.put('awn', vx, y0 + H + 0.03, vz, ang, W + 0.3, 0.2, 0.02, cloth);
      }
    }
  }
  // vchod: portál, strieška, dvere so sklom (za nimi osvetlená chodba), schodík, svetlo, číslo domu, zvončeky
  entrance(i, st, door, L, at, ang, by, kind, en) {
    const C = this.city, big = L > 16 || kind > 0.5, v = big ? 'big' : 'small', Dd = FAC_DOOR[v];
    const us = []; if (door.sp > 0) for (let q = door.u0; q < L - 1; q += door.sp) us.push(q); else us.push(door.u0);
    us.forEach((du, k) => {
      const [ox, oz] = at(du, 0), y0 = by + 0.15, dep = Dd.dep;
      this.put('portal_' + v, ox, y0, oz, ang, 1, 1, 1, st.trim ? st.trimCol : 0xd9d4c8);
      this.put('canopy_' + v, ox, y0, oz, ang, 1, 1, 1, 0xb4afa6);
      this.put('reveal', ox, y0, oz, ang, Dd.W, Dd.H, dep, C.fcolA ? new THREE.Color(C.fcolA[i]).multiplyScalar(0.9).getHex() : 0xc8c0b0);
      const [fx, fz] = at(du, -dep), dcol = kind === 1 ? 0x2f3236 : st.type === 'C' ? 0x8a8f94 : big ? 0xf0efea : 0x6b4429;
      this.put('leaf_' + v, fx, y0, fz, ang, 1, 1, 1, dcol);
      const [gx, gz] = at(du, -dep - 0.05), gi = this.put('glass', gx, y0, gz, ang, 1, 1, 1);
      if (gi >= 0) {
        const g = this.B.glass.m.geometry, aw = g.attributes.aWin.array, as = g.attributes.aSize.array, lit = facHash(i, 900 + k, 1) < 0.65 ? 1 : 0;
        aw[gi * 4] = facHash(i, 901 + k, 2); aw[gi * 4 + 1] = lit; aw[gi * 4 + 2] = -1; aw[gi * 4 + 3] = 0.75; as[gi * 3] = Dd.W; as[gi * 3 + 1] = Dd.H; as[gi * 3 + 2] = 0.0;
      }
      { const [sx, sz] = at(du, 0); this.put('step_' + v, sx, by, sz, ang, 1, 1, 1, 0x9d9891); }
      // svetlo nad vchodom (pod strieškou) + tabuľka s číslom a zvončeky vedľa dverí
      const ly = y0 + Dd.H + (big ? 0.66 : 0.18) - 0.32;
      { const [lx, lz] = at(du, 0.005); this.put('lamp', lx, ly, lz, ang, 1, 1, 1); this.put('lampGlow', lx, ly, lz, ang, 1, 1, 1); }
      const side = facHash(i, 77 + k, 3) < 0.5 ? -1 : 1, ex = [en[1], -en[0]];
      const px = ox + ex[0] * side * (Dd.W / 2 + 0.45), pz = oz + ex[1] * side * (Dd.W / 2 + 0.45);
      const pi = this.put('plate', px, y0 + 1.95, pz, ang, 1, 1, 1);
      if (pi >= 0) { const num = Math.floor(facHash(i, 33 + k, 4) * 60), a = this.B.plate.m.geometry.attributes.aNum.array; a[pi * 2] = (num % 10) * 0.1; a[pi * 2 + 1] = 0.9 - Math.floor(num / 10) * 0.1; }
      if (big || st.type !== 'A') this.put('bell', px, y0 + 1.15, pz, ang, 1, 1, 1);
    });
  }
  // balkón pred bunkou: doska, zábradlie podľa štýlu, obsah (kvety, stolička, sušiak, svetielka)
  balcony(i, st, bi, ox, y, oz, ang, ex, en, ci, fl, key) {
    const P = (x, z) => [ox + ex[0] * x + en[0] * z, oz + ex[1] * x + en[1] * z];
    const w = bi.w, d = bi.d, rh = 1.0, hw = w / 2, r = (k) => facHash(i + k * 131, ci + 41 * fl, key + k);
    { const [x, z] = P(0, 0); this.put('slab', x, y, z, ang, w, 0.17, d, 0xa29d94); }
    const side = ang + Math.PI / 2, railCol = bi.rail === 1 ? 0xeeeeea : bi.rail === 3 ? 0x2b2b2c : 0xf0efe9;
    const zf = d - 0.03;
    if (bi.rail === 1) {
      // lodžia: plech s vlnami, farba podľa akcentu domu
      const pc = [0xd5d3cd, 0xe39a4f, 0xe8c75a, 0x9cbf6b, 0x709cc7, 0xc9755a, 0xa9adb0, 0x5fa3a0][Math.floor(r(1) * 8)];
      { const [x, z] = P(0, zf); this.put('panel', x, y, z, ang, w, rh, 1, pc); }
      for (const sx of [-1, 1]) { const [x, z] = P(sx * (hw - 0.01), d / 2); this.put('panel', x, y, z, side, d, rh, 1, pc); }
      { const [x, z] = P(0, zf + 0.01); this.put('railTop', x, y + rh, z, ang, w + 0.04, 1, 1, 0xdedbd2); }
    } else if (bi.rail === 2) {
      // sklenené zábradlie hotela s nerezovým madlom
      { const [x, z] = P(0, zf); this.put('gpanel', x, y + 0.05 + 0.46, z, ang, w, 0.92, 1); this.put('railTop', x, y + rh, z, ang, w, 1, 1, 0xc9ccd0); }
      for (const sx of [-1, 1]) { const [x, z] = P(sx * (hw - 0.02), d / 2); this.put('gpanel', x, y + 0.51, z, side, d, 0.92, 1); this.put('railTop', x, y + rh, z, side, d, 1, 1, 0xc9ccd0); }
    } else {
      // kovové zábradlie: madlo, spodná tyč, stĺpiky, prúty, ozdobné oblúky (50. roky) / kované (meštianske domy)
      { const [x, z] = P(0, zf); this.put('railTop', x, y + rh, z, ang, w, 1, 1, railCol); this.put('railBot', x, y + 0.12, z, ang, w, 1, 1, railCol); }
      for (const sx of [-1, 1]) {
        const [x, z] = P(sx * (hw - 0.025), d / 2); this.put('railTop', x, y + rh, z, side, d, 1, 1, railCol); this.put('railBot', x, y + 0.12, z, side, d, 1, 1, railCol);
        const [px, pz] = P(sx * (hw - 0.025), zf); this.put('post', px, y, pz, ang, 1, rh, 1, railCol);
        for (let zz = 0.1; zz < d - 0.08; zz += 0.12) { const [bx, bz] = P(sx * (hw - 0.025), zz); this.put('bar', bx, y + 0.12, bz, ang, 1, rh - 0.14, 1, railCol); }
      }
      const nb = Math.max(2, Math.round((w - 0.1) / 0.12)), stp = (w - 0.1) / nb;
      for (let b = 1; b < nb; b++) { const xx = -hw + 0.05 + b * stp, [bx, bz] = P(xx, zf); this.put('bar', bx, y + 0.12, bz, ang, 1, rh - 0.14, 1, railCol); }
      if ((ox-this.centerX)**2+(oz-this.centerZ)**2+y*y<36*36) for (let b = 0; b < nb; b++) {
        const xx = -hw + 0.05 + (b + 0.5) * stp, [ax, az] = P(xx, zf), sc = stp / 0.104;
        this.put('arcD', ax, y + rh - 0.02, az, ang, sc, sc * 0.9, 1, railCol); // oblúky pod madlom
        if (bi.rail === 0 && b % 2 === 0) this.put('arc', ax, y + 0.14, az, ang, sc, sc * 0.9, 1, railCol); // vlnka nad spodnou tyčou
        if (bi.rail === 3 && b % 3 === 1) this.put('arc', ax, y + 0.52, az, ang, sc * 1.2, sc * 1.2, 1, railCol);
      }
    }
    // obsah balkóna
    if (r(2) < 0.45) { const [x, z] = P((r(3) - 0.5) * (w - 0.8), d - 0.16); this.put('planter', x, y + (bi.rail === 1 ? rh - 0.05 : 0.02), z, ang, 1, 1, 1); }
    if (r(4) < 0.3) { const [x, z] = P((r(5) < 0.5 ? -1 : 1) * (hw - 0.4), d * 0.45); this.put('chair', x, y, z, ang + (r(6) - 0.5) * 1.2, 1, 1, 1); }
    if (r(7) < 0.18) { const [x, z] = P(0.1, d * 0.5); this.put('rack', x, y, z, ang + (r(8) < 0.5 ? 0 : Math.PI / 2) * 0.15, 1, 1, 1); }
    if (r(9) < 0.16) { // vianočné svetielka pod madlom (december)
      const nl = Math.floor(w / 0.11);
      for (let b = 0; b <= nl; b++) { const t = b / nl, xx = -hw + 0.04 + t * (w - 0.08), sag = Math.sin(t * Math.PI * Math.max(1, Math.round(w / 0.9))) ** 2 * 0.07, [bx, bz] = P(xx, d + 0.005); this.put('bulb', bx, y + rh - 0.04 - sag, bz, ang, 1, 1, 1); }
    }
  }
  *build(ax, az) {
    this.centerX=ax; this.centerZ=az;
    const list = []; this.city.near(ax, az, this.R, (i) => { const d = this.city.dist2D(i, ax, az); if (d < this.R) list.push([d, i]); });
    list.sort((a, b) => a[0] - b[0]);
    const done = new Set(); let t0 = performance.now();
    for (const [d, i] of list) {
      if (this.B.glass.n > this.capWin) break;
      this.curD = d;
      if (this.building(i,ax,az)) done.add(i);
      if (performance.now() - t0 > this.sliceMs) { yield; t0 = performance.now(); }
    }
    return done;
  }
  commit(done) {
    const S = this.B;
    for (const e of Object.values(S)) {
      const m=e.m;
      m.count=e.n;
      if(e.n){
        const upload=a=>{
          if(!a)return;
          a.clearUpdateRanges();
          a.addUpdateRange(0,e.n*a.itemSize);
          a.needsUpdate=true;
        };
        upload(m.instanceMatrix);upload(m.instanceColor);
        const attrs=m.geometry.attributes;
        upload(attrs.aWin);upload(attrs.aSize);upload(attrs.aNum);upload(attrs.aBid);
      }
      e.m.visible = e.n > 0;
    }
    for (const e of Object.values(this.sets[this.front])) e.m.visible = false;
    this.front = 1 - this.front;
    // príznak „okná kreslí stavebnica“ v stavovej textúre budov
    const C = this.city, D = C.stateData;
    for (const i of this.flagged) if (!done.has(i)) D[i * 4 + 3] = 0;
    for (const i of done) D[i * 4 + 3] = 255;
    this.flagged = done; if (C.stateTex) C.stateTex.needsUpdate = true;
  }
  clear() {
    for (const S of this.sets) for (const e of Object.values(S)) { e.m.count = 0; e.m.visible = false; }
    const D = this.city.stateData; for (const i of this.flagged) D[i * 4 + 3] = 0; this.flagged = new Set();
    if (this.city.stateTex) this.city.stateTex.needsUpdate = true;
    this.job = null;
  }
  update() {
    if (this.enabled === false || this.R <= 0) { if (this.flagged.size || this.job) this.clear(); return; }
    const cp = game.camera.position; if (cp.y > 80) { this.mesh.visible = false; return; }
    this.mesh.visible = true;
    const ah = viewAhead(1.0, 26); // stred fasád s predstihom: kým sa zostava dokončí, auto je už tam
    const ax = game.world.absX(cp.x) + ah[0], az = game.world.absZ(cp.z) + ah[1];
    if (this.job) {
      this.sliceMs=clamp(game.detailDeadline-performance.now(),.35,1.25);
      const r = this.job.next();
      if (r.done) { this.commit(r.value); this.job = null; }
      return;
    }
    if (Math.hypot(ax - this.last.x, az - this.last.y) < 22 && !this.dirty) return;
    this.last.set(ax, az); this.dirty = false;
    // skladá sa do neviditeľnej sady
    this.B = this.sets[1 - this.front];
    for (const e of Object.values(this.B)) e.n = 0;
    this.sliceMs=1.25;
    this.job = this.build(ax, az);
    // prvé zostavenie (načítanie) naraz, aby sa shadery pripravili pri štarte
    if (!this.started) { this.started = true; let r; do { r = this.job.next(); } while (!r.done); this.commit(r.value); this.job = null; }
  }
}
