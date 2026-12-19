// =====================================================================
//  VEGETÁCIA: 3D tráva (trsy s fotografickou textúrou) a stromy s kmeňom, vetvami a listami
//  Textúry: Poly Haven (CC0) – listy, ihličie, tráva, kôra; zložené do vlastných atlasov (pozri tex/LICENSES.md)
// =====================================================================
const VEG_UNI = { uCam: { value: new THREE.Vector3() }, uHiR: { value: 120 } };
const VEGT = {};
async function loadVegTextures() {
  const load = (url) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
  const [f, g, b, p, atlas] = await Promise.all([load(VEG_TEX.foliage), load(VEG_TEX.grass), load(VEG_TEX.bark), load(VEG_PLANTS.tex),window.bakeTrees?null:load(TREE_ATLAS.src)]);
  const mk = (im, wrap) => {
    let t;
    if (im) t = new THREE.Texture(im);
    else { const cv = document.createElement('canvas'); cv.width = cv.height = 8; const c = cv.getContext('2d'); c.fillStyle = '#4d6b35'; c.fillRect(0, 0, 8, 8); t = new THREE.CanvasTexture(cv); }
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (wrap) t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
  };
  if(atlas){
    VEGT.atlas=mk(atlas);
    VEGT.atlas.flipY=false; // pixely z WebGL sú už uložené zdola nahor
  }
  VEGT.foliage = mk(f); VEGT.grass = mk(g); VEGT.bark = mk(b, true); VEGT.plants = mk(p);
}
// atlas listov (flipY): koruna A, koruna B, ihličnatá vetva 1, vetva 2
const UV_CROWN = [[0, 0.5, 0.5, 1], [0.5, 0.5, 1, 1]], UV_NEEDLE = [[0, 0.25, 1, 0.5], [0, 0, 1, 0.25]];
// ---------------------------------------------------------------- stavba geometrie
class VGB {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.idx = []; this.vc = 0; }
  vert(x, y, z, nx, ny, nz, u, v, c) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.uv.push(u, v); this.c.push(c[0], c[1], c[2]); return this.vc++; }
  // rúrka po bodoch (kmeň/vetva); u0 = ľavá (0) alebo pravá (0.5) polovica atlasu kôry
  tube(pts, r0, r1, sides, u0, col) {
    const V = THREE.Vector3, rings = [];
    let len = 0;
    for (let k = 0; k < pts.length; k++) {
      const p = pts[k], d = new V().subVectors(pts[Math.min(k + 1, pts.length - 1)], pts[Math.max(k - 1, 0)]).normalize();
      const a = Math.abs(d.y) < 0.9 ? new V(0, 1, 0) : new V(1, 0, 0);
      const s = new V().crossVectors(d, a).normalize(), t = new V().crossVectors(d, s).normalize();
      if (k) len += p.distanceTo(pts[k - 1]);
      const r = r0 + (r1 - r0) * (k / (pts.length - 1)), base = this.vc;
      for (let j = 0; j <= sides; j++) {
        const an = j / sides * Math.PI * 2, nx = s.x * Math.cos(an) + t.x * Math.sin(an), ny = s.y * Math.cos(an) + t.y * Math.sin(an), nz = s.z * Math.cos(an) + t.z * Math.sin(an);
        this.vert(p.x + nx * r, p.y + ny * r, p.z + nz * r, nx, ny, nz, u0 + j / sides * 0.5, len / (2.2 * Math.max(r0, 0.12)) * 0.25, col);
      }
      rings.push(base);
    }
    for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < sides; j++) {
      const a = rings[k] + j, b = rings[k] + j + 1, c = rings[k + 1] + j, d = rings[k + 1] + j + 1;
      this.idx.push(a, b, c, b, d, c);
    }
  }
  // karta: stred P, osi U a V (polovičné vektory), uv obdĺžnik [u0, v0, u1, v1], normála N
  card(P, U, Vv, R, N, col) {
    const b = this.vc;
    this.vert(P.x - U.x - Vv.x, P.y - U.y - Vv.y, P.z - U.z - Vv.z, N.x, N.y, N.z, R[0], R[1], col);
    this.vert(P.x + U.x - Vv.x, P.y + U.y - Vv.y, P.z + U.z - Vv.z, N.x, N.y, N.z, R[2], R[1], col);
    this.vert(P.x + U.x + Vv.x, P.y + U.y + Vv.y, P.z + U.z + Vv.z, N.x, N.y, N.z, R[2], R[3], col);
    this.vert(P.x - U.x + Vv.x, P.y - U.y + Vv.y, P.z - U.z + Vv.z, N.x, N.y, N.z, R[0], R[3], col);
    this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  // pás ihličia: začiatok S, smer vetvy D (dĺžka), hore Up (výška pásu)
  strip(S, D, Up, R, N, col) {
    const b = this.vc, h0 = -0.58, h1 = 0.42;
    const P = (u, w) => [S.x + D.x * u + Up.x * w, S.y + D.y * u + Up.y * w, S.z + D.z * u + Up.z * w];
    const q = [[0, h0, R[0], R[1]], [1, h0, R[2], R[1]], [1, h1, R[2], R[3]], [0, h1, R[0], R[3]]];
    for (const [u, w, tu, tv] of q) { const p = P(u, w); this.vert(p[0], p[1], p[2], N.x, N.y, N.z, tu, tv, col); }
    this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.idx); g.computeBoundingSphere(); return g;
  }
}
const _vV = THREE.Vector3;
function rndDir(rnd) { const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z); return new _vV(r * Math.cos(a), z, r * Math.sin(a)); }
// listnatý strom
function vegDeciduous(o, seed) {
  const rnd = mulberry32(seed), bark = new VGB(), leaf = new VGB();
  const bc = o.birch ? [1, 1, 1] : [0.9, 0.84, 0.78], bu = o.birch ? 0.5 : 0;
  const C = new _vV(0, o.cy, 0), lean = new _vV((rnd() - 0.5) * 0.25, 0, (rnd() - 0.5) * 0.25);
  const trunk = [];
  for (let k = 0; k <= 4; k++) { const t = k / 4; trunk.push(new _vV(lean.x * t * t * o.th + (rnd() - 0.5) * 0.06, t * o.th * 1.05, lean.z * t * t * o.th + (rnd() - 0.5) * 0.06)); }
  bark.tube(trunk, o.r0, o.r0 * 0.62, 7, bu, bc);
  const top = trunk[4], tips = [];
  // vodič (pokračovanie kmeňa do koruny)
  { const p1 = new _vV(top.x * 1.2, o.cy + o.ch * 0.55, top.z * 1.2); const m = top.clone().lerp(p1, 0.5); m.x += (rnd() - 0.5) * 0.4; bark.tube([top, m, p1], o.r0 * 0.55, o.r0 * 0.12, 5, bu, bc); tips.push(p1, m); }
  for (let k = 0; k < o.limbs; k++) {
    const a = k / o.limbs * Math.PI * 2 + rnd() * 0.7, e = (o.el[0] + rnd() * (o.el[1] - o.el[0])) * Math.PI / 180;
    const t0 = 0.55 + rnd() * 0.45, s = trunk[0].clone().lerp(top, t0);
    const tip = new _vV(Math.cos(a) * o.cr * (0.72 + rnd() * 0.25), o.cy + (Math.sin(e) - 0.55) * o.ch * 0.9 + (rnd() - 0.5) * o.ch * 0.3, Math.sin(a) * o.cr * (0.72 + rnd() * 0.25));
    const mid = s.clone().lerp(tip, 0.5); mid.y += o.ch * 0.15 * (o.droop ? -0.5 : 1);
    bark.tube([s, mid, tip], o.r0 * 0.42, 0.035, 5, bu, bc);
    tips.push(tip, mid.clone().lerp(tip, 0.4));
    for (let q = 0; q < 2; q++) {
      const b0 = mid.clone().lerp(tip, 0.2 + rnd() * 0.3), dir = new _vV().subVectors(tip, s).normalize();
      dir.applyAxisAngle(new _vV(0, 1, 0), (q ? 1 : -1) * (0.5 + rnd() * 0.4)); dir.y += o.droop ? -0.4 : 0.25;
      const b1 = b0.clone().addScaledVector(dir.normalize(), o.cr * (0.35 + rnd() * 0.25));
      bark.tube([b0, b1], 0.05, 0.015, 3, bu, bc); tips.push(b1);
    }
  }
  // karty listov: na koncoch vetiev a na plášti koruny
  const R = [o.cr, o.ch, o.cr], cards = [];
  for (const t of tips) cards.push(t.clone().add(rndDir(rnd).multiplyScalar(0.4)));
  while (cards.length < Math.round(o.cards * 2.26)) {
    const d = rndDir(rnd), r = 0.45 + Math.pow(rnd(), 0.6) * 0.55;
    cards.push(new _vV(C.x + d.x * R[0] * r, C.y + d.y * R[1] * r, C.z + d.z * R[2] * r));
  }
  if (o.weep) for (const t of tips) {
    for (let q = 0; q < 2; q++) {
      const a = rnd() * 6.28, u = new _vV(Math.cos(a), 0, Math.sin(a)).multiplyScalar(o.cs * 0.45), hgt = o.cs * (0.9 + rnd() * 0.5);
      const P = t.clone().add(new _vV((rnd() - 0.5) * 0.6, -hgt * 0.45, (rnd() - 0.5) * 0.6));
      const ao = 1.25 * (0.75 + rnd() * 0.25);
      leaf.card(P, u, new _vV(0, hgt / 2, 0), UV_CROWN[(rnd() * 2) | 0], new _vV(u.x, 0.6, u.z).normalize(), [o.tint[0] * ao, o.tint[1] * ao, o.tint[2] * ao]);
    }
  }
  for (const P of cards) {
    const rel = new _vV((P.x - C.x) / R[0], (P.y - C.y) / R[1], (P.z - C.z) / R[2]), sh = Math.min(1, rel.length());
    const N = rel.clone().normalize().multiplyScalar(0.75).add(new _vV(0, 0.45, 0)).normalize();
    const f = rndDir(rnd).add(N.clone().multiplyScalar(0.8)).normalize();
    const u = new _vV().crossVectors(f, Math.abs(f.y) < 0.95 ? new _vV(0, 1, 0) : new _vV(1, 0, 0)).normalize(), v = new _vV().crossVectors(f, u).normalize();
    const sz = o.cs * (0.29 + rnd() * 0.49) / 2, ao = 1.3 * (0.68 + 0.32 * sh * (0.75 + 0.25 * Math.max(0, rel.y)));
    const col = [o.tint[0] * ao, o.tint[1] * ao, o.tint[2] * ao];
    leaf.card(P, u.multiplyScalar(sz), v.multiplyScalar(sz), UV_CROWN[(rnd() * 2) | 0], N, col);
  }
  return { bark: bark.geo(), leaves: leaf.geo() };
}
// smrek / jedľa: praslene vetiev so pásmi ihličia
function vegSpruce(o, seed) {
  const rnd = mulberry32(seed), bark = new VGB(), leaf = new VGB(), H = o.h;
  bark.tube([new _vV(0, 0, 0), new _vV(0, H * 0.5, 0), new _vV(0, H * 0.98, 0)], o.r0, 0.03, 7, 0, [0.82, 0.74, 0.68]);
  const hb = H * o.base;
  let az = rnd() * 6.28;
  for (let y = hb; y < H * 0.95; y += o.dy * (0.64 + rnd() * 0.69)) {
    const t = (y - hb) / (H - hb), Rr = o.cr * Math.pow(1 - t, 0.85) + 0.3, nb = t > 0.8 ? 3 : 5;
    az += 2.13 + rnd() * .68;
    for (let k = 0; k < nb; k++) {
      const a = az + k / nb * Math.PI * 2 + (rnd() - 0.5) * 0.4, L = Rr * (0.62 + rnd() * 0.62);
      const D = new _vV(Math.cos(a), -0.12 - rnd() * 0.22 + t * 0.15, Math.sin(a)).normalize().multiplyScalar(L);
      const S = new _vV(0, y, 0), side = new _vV(-Math.sin(a), 0, Math.cos(a));
      if (L > 1.0 && t < 0.6) bark.tube([S, S.clone().addScaledVector(D, 0.85)], 0.05, 0.015, 3, 0, [0.7, 0.62, 0.55]);
      const ao = 1.3 * (0.62 + 0.38 * (0.35 + 0.65 * t) * (0.8 + rnd() * 0.25)), col = [o.tint[0] * ao, o.tint[1] * ao, o.tint[2] * ao];
      const out = D.clone().normalize(), N = out.clone().multiplyScalar(0.5).add(new _vV(0, 0.85, 0)).normalize();
      const w = L * (.32 + .19*rnd()), uvr = UV_NEEDLE[(rnd() * 2) | 0];
      const Up1 = new _vV().crossVectors(side, out).normalize().multiplyScalar(w); // vodorovná karta (normála hore)
      leaf.strip(S, D, side.clone().multiplyScalar(w), uvr, N, col);
      leaf.strip(S, D, Up1, uvr, N, col);
      // Previsnuté postranné vetvičky rozbijú medzery medzi praslenmi.
      for(let j=0;j<5;j++){
        const start=S.clone().addScaledVector(D,.19+j*.135);
        const delta=D.clone().multiplyScalar(.24+.08*rnd()).addScaledVector(side,(j%2?1:-1)*w*(.47+.29*rnd()));
        delta.y-=w*(.21+.32*rnd());
        const span=side.clone().multiplyScalar(w*.39);span.y=w*(.46+.33*rnd());
        leaf.strip(start,delta,span,UV_NEEDLE[j%2],N,col.map(c=>c*(.71+.28*rnd())));
      }
    }
  }
  // vrcholec
  const T = new _vV(0, H * 0.9, 0);
  for (let k = 0; k < 2; k++) { const s = new _vV(Math.cos(k * 1.57), 0, Math.sin(k * 1.57)); leaf.strip(T, new _vV(0, H * 0.12, 0), s.multiplyScalar(0.45), UV_NEEDLE[0], new _vV(0, 1, 0), [o.tint[0], o.tint[1], o.tint[2]]); }
  return { bark: bark.geo(), leaves: leaf.geo() };
}
// borovica: vysoký holý kmeň, dáždnikovitá koruna zo zhlukov ihličia
function vegPine(o, seed) {
  const rnd = mulberry32(seed), bark = new VGB(), leaf = new VGB(), H = o.h;
  const lean = new _vV((rnd() - 0.5) * 0.8, 0, (rnd() - 0.5) * 0.8);
  const tr = []; for (let k = 0; k <= 5; k++) { const t = k / 5; tr.push(new _vV(lean.x * t * t, t * H * 0.8, lean.z * t * t)); }
  bark.tube(tr, o.r0, 0.1, 7, 0, [1.0, 0.8, 0.66]);
  const top = tr[5];
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * 6.28 + rnd() * 0.6, s = tr[3].clone().lerp(top, rnd());
    const tip = new _vV(top.x + Math.cos(a) * o.cr * (0.6 + rnd() * 0.4), H * (0.78 + rnd() * 0.2), top.z + Math.sin(a) * o.cr * (0.6 + rnd() * 0.4));
    bark.tube([s, s.clone().lerp(tip, 0.5).add(new _vV(0, 0.4, 0)), tip], 0.12, 0.03, 4, 0, [1.0, 0.78, 0.62]);
    for (let q = 0; q < 7; q++) {
      const D = rndDir(rnd); D.y = Math.abs(D.y) * 0.5 + 0.1; D.normalize().multiplyScalar(1.2 + rnd() * 0.9);
      const side = new _vV().crossVectors(D, new _vV(0, 1, 0)).normalize().multiplyScalar(D.length() * 0.45);
      const ao = 1.3 * (0.7 + rnd() * 0.3), col = [o.tint[0] * ao, o.tint[1] * ao, o.tint[2] * ao];
      const P = tip.clone().addScaledVector(D, -0.35);
      leaf.strip(P, D, side, UV_NEEDLE[1], new _vV(0, 1, 0), col);
      leaf.strip(P, D, new _vV().crossVectors(side, D).normalize().multiplyScalar(D.length() * 0.45), UV_NEEDLE[1], new _vV(0, 1, 0), col);
    }
  }
  return { bark: bark.geo(), leaves: leaf.geo() };
}
const VEG_SPECIES = {
  round: { f: vegDeciduous, o: { r0: 0.26, th: 2.4, cr: 3.0, ch: 2.5, cy: 4.7, limbs: 6, el: [25, 60], cards: 46, cs: 2.8, tint: [1.0, 1.05, 0.88] } },
  lime: { f: vegDeciduous, o: { r0: 0.3, th: 2.9, cr: 2.8, ch: 3.4, cy: 5.9, limbs: 6, el: [40, 70], cards: 52, cs: 2.8, tint: [0.88, 0.98, 0.82] } },
  maple: { f: vegDeciduous, o: { r0: 0.27, th: 2.3, cr: 3.3, ch: 2.6, cy: 4.9, limbs: 7, el: [20, 55], cards: 52, cs: 2.9, tint: [1.08, 1.06, 0.74] } },
  birch: { f: vegDeciduous, o: { r0: 0.14, th: 3.6, cr: 1.9, ch: 2.9, cy: 5.9, limbs: 5, el: [45, 70], cards: 46, cs: 2.1, tint: [1.15, 1.2, 0.78], birch: true, droop: true } },
  chestnut: { f: vegDeciduous, o: { r0: 0.34, th: 2.6, cr: 3.6, ch: 3.4, cy: 6.0, limbs: 7, el: [30, 65], cards: 62, cs: 3.0, tint: [0.84, 0.97, 0.78] } },
  oak: { f: vegDeciduous, o: { r0: 0.36, th: 2.8, cr: 4.0, ch: 2.9, cy: 5.6, limbs: 8, el: [15, 50], cards: 60, cs: 3.0, tint: [0.92, 1.0, 0.74] } },
  willow: { f: vegDeciduous, o: { r0: 0.32, th: 2.4, cr: 3.6, ch: 2.6, cy: 5.4, limbs: 7, el: [30, 60], cards: 40, cs: 2.4, tint: [1.08, 1.16, 0.9], droop: true, weep: true } },
  poplar: { f: vegDeciduous, o: { r0: 0.24, th: 2.6, cr: 1.6, ch: 5.2, cy: 7.4, limbs: 7, el: [70, 85], cards: 44, cs: 2.3, tint: [0.94, 1.04, 0.86] } },
  fruit: { f: vegDeciduous, o: { r0: 0.14, th: 1.3, cr: 2.2, ch: 1.5, cy: 3.0, limbs: 5, el: [20, 50], cards: 28, cs: 2.0, tint: [1.04, 1.1, 0.84] } },
  spruce: { f: vegSpruce, o: { h: 8.6, r0: 0.24, cr: 2.5, base: 0.1, dy: 0.42, tint: [0.78, 0.9, 0.84] } },
  pine: { f: vegPine, o: { h: 9.0, r0: 0.2, cr: 2.4, tint: [0.98, 1.0, 0.82] } },
};
// ---------------------------------------------------------------- materiály
function vegMaterials() {
  if (VEGT.mats) return VEGT.mats;
  const head = 'uniform vec3 uCam; uniform float uHiR; uniform float uTime; uniform float uWind; varying float vVegD;';
  const center = `
    #ifdef USE_INSTANCING
      vec4 vegC = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    #else
      vec4 vegC = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    #endif
    vVegD = distance(vegC.xz, uCam.xz);`;
  const wind = (amp) => `float vegSw = (sin(uTime * 1.7 + vegC.x * 0.3 + vegC.z * 0.2 + position.y * 0.5) + 0.5 * sin(uTime * 3.1 + position.x * 1.3)) * uWind * ${amp} * max(position.y - 1.2, 0.0); transformed.x += vegSw; transformed.z += vegSw * 0.6;`;
  const dith = 'float vegDth = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); float vegF = smoothstep(uHiR - 12.0, uHiR, vVegD);';
  // mode: 0 = bez LOD, 1 = detailný (blízko), 2 = impostor (ďaleko), 3 = impostor bez LOD
  const patch = (m, mode, amp) => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uCam = VEG_UNI.uCam; sh.uniforms.uHiR = VEG_UNI.uHiR; sh.uniforms.uTime = CITY_UNI.uTime; sh.uniforms.uWind = CITY_UNI.uWind;
      if (m.map === VEGT.foliage) {
        softenFoliage(sh);
        // Mäkké obmedzenie jasu listov priamo pri žiarovke.
        sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
          float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
          outgoingLight*=.95/(1.+1.78*peak);
          #include <opaque_fragment>
        `);
        sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`
          if(vMapUv.x<0.) diffuseColor.rgb*=vec3(.143,.231,.068);
          else {
            #include <map_fragment>
          }
          float chlorophyll=dot(diffuseColor.rgb,vec3(.27,.58,.15));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(chlorophyll),.24)*vec3(1.11,1.02,.93);
        `);
      }
      let col = mode === 1 ? 'transformed *= step(vVegD, uHiR);' : mode === 2 ? 'transformed *= step(uHiR - 12.0, vVegD);' : '';
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + head)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + center + '\n' + (amp ? wind(amp) : '') + '\n' + col);
      if (sh.fragmentShader.includes('#include <alphatest_fragment>')) {
        const disc = mode === 1 ? 'if (vegDth < vegF) discard;' : mode === 2 ? 'if (vegDth >= vegF) discard;' : '';
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHiR; varying float vVegD;')
          .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n' + (disc ? dith + disc : ''));
      }
      if (sh.fragmentShader.includes('#include <emissivemap_fragment>') && m.userData.glow) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * ' + m.userData.glow.toFixed(2) + ';');
    };
    m.customProgramCacheKey = () => 'veg' + mode + '_' + amp + (m.userData.glow || 0);
    return m;
  };
  const leafM = (mode, amp) => { const m = new THREE.MeshLambertMaterial({ map: VEGT.foliage, vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide }); m.userData.glow = 0.076; return patch(m, mode, amp); };
  const barkM = (mode) => { const m = new THREE.MeshLambertMaterial({ map: VEGT.bark, vertexColors: true }); m.userData.glow = 0.051; return patch(m, mode, 0); };
  const depthM = (mode, map, amp) => patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: map ? 0.45 : 0 }), mode, amp);
  VEGT.mats = {
    leafHi: leafM(1, 0.025), barkHi: barkM(1), leafBush: leafM(0, 0.04),
    dLeafHi: depthM(1, VEGT.foliage, 0.025), dBarkHi: depthM(1, null, 0), dBush: depthM(0, VEGT.foliage, 0.04),
  };
  return VEGT.mats;
}
// ---------------------------------------------------------------- impostory (vzdialené stromy)
function vegBakeImpostors(renderer, geos) {
  const names = Object.keys(geos), S = names.length, cw = 256, ch = 512, tw = 256;
  const rt = new THREE.WebGLRenderTarget(cw * S, ch + tw, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const lm = new THREE.MeshBasicMaterial({ map: VEGT.foliage, vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide, toneMapped: false });
  const bm = new THREE.MeshBasicMaterial({ map: VEGT.bark, vertexColors: true, toneMapped: false });
  const prevRT = renderer.getRenderTarget(), prevCol = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha(), prevAuto = renderer.autoClear;
  renderer.setRenderTarget(rt); renderer.autoClear = false;
  renderer.setClearColor(0x3e5230, 0); renderer.clear(true, true, true);
  const info = {};
  names.forEach((nm, k) => {
    const g = geos[nm], mB = new THREE.Mesh(g.bark, bm), mL = new THREE.Mesh(g.leaves, lm);
    scene.add(mB, mL);
    const bb = new THREE.Box3().setFromObject(mL).union(new THREE.Box3().setFromObject(mB));
    const w = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) * 1.04, h = bb.max.y * 1.02;
    const wpp = Math.max(h / ch, w / cw), W = cw * wpp, Hh = ch * wpp;
    const cam = new THREE.OrthographicCamera(-W / 2, W / 2, Hh, 0, -100, 100); cam.position.set(0, 0, 50); cam.lookAt(0, 0, 0); cam.position.set(0, 0, 50);
    cam.updateProjectionMatrix();
    rt.viewport.set(k * cw, tw, cw, ch); rt.scissor.set(k * cw, tw, cw, ch); rt.scissorTest = true;
    renderer.setRenderTarget(rt); renderer.render(scene, cam);
    // pohľad zhora
    const wt = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) * 1.04;
    const camT = new THREE.OrthographicCamera(-wt / 2, wt / 2, wt / 2, -wt / 2, 0.1, 200); camT.position.set(0, 100, 0); camT.up.set(0, 0, -1); camT.lookAt(0, 0, 0); camT.updateProjectionMatrix();
    rt.viewport.set(k * cw, 0, cw, tw); rt.scissor.set(k * cw, 0, cw, tw);
    renderer.setRenderTarget(rt); renderer.render(scene, camT);
    scene.remove(mB, mL);
    const U = rt.width, V = rt.height;
    info[nm] = { W, H: Hh, wt, cy: (bb.min.y + bb.max.y) / 2 + (bb.max.y - bb.min.y) * 0.15, side: [k * cw / U, tw / V, (k + 1) * cw / U, 1], top: [k * cw / U, 0, (k + 1) * cw / U, tw / V] };
  });
  rt.scissorTest = false;
  renderer.setRenderTarget(prevRT); renderer.setClearColor(prevCol, prevA); renderer.autoClear = prevAuto;
  lm.dispose(); bm.dispose();
  return { tex: rt.texture, info, rt };
}
function vegImpostorGeo(inf) {
  const b = new VGB(), up = new _vV(0, 1, 0), c = [1, 1, 1];
  for (let k = 0; k < 2; k++) {
    const a = k * Math.PI / 2, U = new _vV(Math.cos(a), 0, Math.sin(a)).multiplyScalar(inf.W / 2), Vv = new _vV(0, inf.H / 2, 0);
    b.card(new _vV(0, inf.H / 2, 0), U, Vv, inf.side, up, c);
  }
  b.card(new _vV(0, inf.cy, 0), new _vV(inf.wt / 2, 0, 0), new _vV(0, 0, -inf.wt / 2), inf.top, up, c);
  const g = b.geo(), n = g.attributes.position.count, t = new Float32Array(n);
  for (let i = n - 4; i < n; i++) t[i] = 1; // posledná karta = pohľad zhora
  g.setAttribute('aTop', new THREE.BufferAttribute(t, 1));
  return g;
}
// ---------------------------------------------------------------- kríky (karty listov)
function vegBushGeos() {
  const rnd = mulberry32(99), out = {};
  const bush = (n, tint, pink) => {
    const b = new VGB(), C = new _vV(0, 0.5, 0);
    for (let k = 0; k < n; k++) {
      const d = rndDir(rnd); d.y = Math.abs(d.y) * 0.8 + 0.05; d.normalize();
      const r = 0.29 + rnd() * 0.69, P = new _vV(d.x * r, 0.29 + d.y * r * 0.86, d.z * r);
      const f = rndDir(rnd).add(d).normalize(), u = new _vV().crossVectors(f, new _vV(0, 1, 0)).normalize(), v = new _vV().crossVectors(f, u).normalize();
      const s = 0.24 + rnd() * 0.35, ao = (0.56 + 0.54 * (P.y / 1.1))*(.86+.37*rnd()), t = pink && rnd() < 0.35 ? [2.0, 1.05, 1.4] : tint;
      b.card(P, u.multiplyScalar(s), v.multiplyScalar(s), UV_CROWN[(rnd() * 2) | 0], d.clone().add(new _vV(0, 0.5, 0)).normalize(), [t[0] * ao, t[1] * ao, t[2] * ao]);
    }
    void C; return b.geo();
  };
  out.bush = bush(44, [0.78, 0.92, 0.73]);
  out.bloom = bush(30, [1.0, 1.05, 0.85], true);
  // Strihaný živý plot má husté vnútro, zaoblené boky a vystupujúce vetvičky.
  const hedge = new VGB();
  for(let i=0;i<52;i++){
    const a=2.4*i+rnd()*.41, f=rnd(), outer=i>12;
    const r=(outer?.52:.25)*(.78+.31*rnd())*(1.-.25*Math.pow(f,4));
    const n=new _vV(Math.cos(a),f*.84+.25,Math.sin(a)).normalize();
    const p=new _vV(r*Math.cos(a),.19+.69*f,r*Math.sin(a));
    const width=.286+.139*rnd();
    const u=new _vV(-Math.sin(a)*width,(rnd()-.5)*.24,Math.cos(a)*width);
    const v=new _vV(n.x*(.08-.32*f),width*.83,n.z*(.08-.32*f));
    const shade=(outer?.52:.26)+.39*f;
    hedge.card(p,u,v,UV_CROWN[i%2],n,[.72*shade,.86*shade,.69*shade]);
  }
  out.box=hedge.geo();
  return out;
}
// ---------------------------------------------------------------- systém stromov: impostory po dlaždiciach + detailné stromy okolo kamery
class VegTrees {
  constructor(group, items) {
    this.group = group; this.items = items; this.tiles = []; this.hi = new Map(); this.last = new THREE.Vector2(1e9, 1e9);
    const M = vegMaterials();
    // Detailnú geometriu vytvárame až pri prvom výskyte v okolí hráča.
    // Rovnaké varianty sa používajú aj pri poškodení stromu.
    this.geos={};
    const imported={round:1,lime:2,maple:0,chestnut:2,oak:0,fruit:1};
    for(const [nm,species] of Object.entries(VEG_SPECIES)){
      const variants=this.geos[nm]=new Array(2);
      for(let v=0;v<2;v++)Object.defineProperty(variants,v,{configurable:true,get(){
        const i=imported[nm];
        const geo=v===0&&i!==undefined?groveTree(species.o,i,145+i):
          species.f(species.o,1000+v*77+nm.length*13);
        Object.defineProperty(variants,v,{value:geo});
        return geo;
      }});
    }
    const imp=VEGT.atlas?{tex:VEGT.atlas,info:TREE_ATLAS.info}:
      vegBakeImpostors(game.renderer,Object.fromEntries(Object.entries(this.geos).map(([k,v])=>[k,v[0]])));
    this.imp = imp;
    const loMat = (mode) => { const m = new THREE.MeshLambertMaterial({ map: imp.tex, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide }); m.userData.glow = 0.076; return m; };
    this.loMat = loMat(2); this.loMatFar = loMat(3);
    vegPatchLo(this.loMat, 2); vegPatchLo(this.loMatFar, 3);
    this.loDepth = vegPatchLo(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: imp.tex, alphaTest: 0.4 }), 2);
    this.loDepthFar = vegPatchLo(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: imp.tex, alphaTest: 0.4 }), 3);
    this.R = 120;
    this.loGeo = {}; for (const nm in imp.info) this.loGeo[nm] = vegImpostorGeo(imp.info[nm]);
    // Všetky druhy zdieľajú atlas. Jeden draw call na sektor,
    // pôvodné matice a indexy ostávajú aj pre kolízie a detailné stromy.
    const tiles = new Map(), T = 400;
    const rect = [0,0,1,1];
    const card = vegImpostorGeo({W:1,H:1,wt:1,cy:0,side:rect,top:rect});
    for (let i=0; i<items.length; i+=4) {
      if (!imp.info[items[i+2]]) continue;
      const key = Math.floor(items[i]/T)*10000+Math.floor(items[i+1]/T);
      if (!tiles.has(key)) tiles.set(key,[]);
      tiles.get(key).push(i);
    }
    for (const idx of tiles.values()) {
      const geo = card.clone(), n = idx.length;
      const shape = new Float32Array(n*4), side = new Float32Array(n*4), top = new Float32Array(n*4);
      const im = new THREE.InstancedMesh(geo,this.loMat,n);
      let radius = 0;
      idx.forEach((i,c)=>{
        const d = imp.info[items[i+2]];
        shape.set([d.W,d.H,d.wt,d.cy],4*c);
        side.set(d.side,4*c); top.set(d.top,4*c);
        radius = Math.max(radius,Math.hypot(d.W/2,d.H),Math.hypot(d.wt/Math.SQRT2,d.cy));
        this.inst(i,im,c);
      });
      geo.setAttribute('aShape',new THREE.InstancedBufferAttribute(shape,4));
      geo.setAttribute('aSide',new THREE.InstancedBufferAttribute(side,4));
      geo.setAttribute('aCrown',new THREE.InstancedBufferAttribute(top,4));
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(),radius);
      im.userData.idx = idx;
      im.computeBoundingSphere(); im.castShadow = true; im.customDepthMaterial = this.loDepth;
      group.add(im); this.tiles.push(im);
    }
    // mriežka pre výber blízkych stromov
    this.grid = new Map(); this.G = 64;
    for (let i = 0; i < items.length; i += 4) { const k = this.key(items[i], items[i + 1]); let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(i); }
    this.M = M;
    this.frustum = new THREE.Frustum();
    this.projView = new THREE.Matrix4();
    this.bounds = new THREE.Sphere();
  }
  key(x, z) { return (Math.floor(x / this.G) + 1000) * 10000 + Math.floor(z / this.G) + 1000; }
  inst(i, im, c) {
    const it = this.items, sc = it[i + 3], m4 = _vegM4, col = _vegCol;
    const th = TERR.hObj(it[i], it[i + 1]), ss = th < -6.5 ? 0 : sc; // strom v koryte rieky nekresliť
    m4.compose(_vegP.set(it[i], th, it[i + 1]), _vegQ.setFromAxisAngle(UP, (i * 1.7) % 6.28), _vegS.set(ss, ss * (0.92 + (i % 7) * 0.03), ss)); im.setMatrixAt(c, m4);
    const moisture=hash01(i,108), v=.77+.46*hash01(i,109);
    col.setRGB(v*(.93+.37*moisture),v*(1.06-.18*moisture),v*(1.04-.37*moisture)); im.setColorAt(c, col);
  }
  hiMesh(sp, v, need) {
    const key = sp + v; let h = this.hi.get(key);
    if (h && h.cap >= need) return h;
    if (h) { this.group.remove(h.bark, h.leaves); h.bark.dispose(); h.leaves.dispose(); }
    const cap = Math.max(64, Math.ceil(need * 1.5)), g = this.geos[sp][v];
    const bark = new THREE.InstancedMesh(g.bark, this.M.barkHi, cap), leaves = new THREE.InstancedMesh(g.leaves, this.M.leafHi, cap);
    leaves.instanceMatrix = bark.instanceMatrix; // spoločné matice
    bark.castShadow = leaves.castShadow = true; bark.receiveShadow = leaves.receiveShadow = true;
    bark.customDepthMaterial = this.M.dBarkHi; leaves.customDepthMaterial = this.M.dLeafHi;
    bark.frustumCulled = leaves.frustumCulled = false; bark.count = leaves.count = 0;
    bark.layers.enable(28); leaves.layers.enable(28);
    this.group.add(bark, leaves);
    // Obal kmeňa aj koruny vrátane rezervy na vietor.
    const sphere = g.bark.boundingSphere.clone().union(g.leaves.boundingSphere);
    sphere.radius += 2;
    // tesný kváder (kmeň + koruna, +1 m na vietor) pre test zakrytia budovami
    if (!g.bark.boundingBox) g.bark.computeBoundingBox(); if (!g.leaves.boundingBox) g.leaves.computeBoundingBox();
    const box = g.bark.boundingBox.clone().union(g.leaves.boundingBox).expandByScalar(1);
    h = { bark, leaves, cap, sphere, box, visibleIds:new Int32Array(cap) }; this.hi.set(key, h); return h;
  }
  update() {
    const cp = game.camera.position; VEG_UNI.uCam.value.copy(cp);
    const ah = viewAhead(.6, 18); // stromy sa pripravia s predstihom v smere jazdy
    const ax = game.world.absX(cp.x) + ah[0], az = game.world.absZ(cp.z) + ah[1];
    const R = this.R;
    // vysoko nad mestom (lietadlo) len impostory
    if (cp.y > Math.max(70, R * 0.7)) { if(this.floor) this.floor.shade.count=this.floor.stone.count=this.floor.litter.count=0; VEG_UNI.uHiR.value = 0; for (const h of this.hi.values()) { h.ids=null; h.bark.count = h.leaves.count = 0; } this.last.set(1e9, 1e9); return; }
    VEG_UNI.uHiR.value = R;
    if (Math.hypot(ax - this.last.x, az - this.last.y) < 15) return;
    this.last.set(ax, az);
    const want = new Map(), RR = (R + 22) ** 2, it = this.items;
    const g0x = Math.floor((ax - R - 22) / this.G), g1x = Math.floor((ax + R + 22) / this.G), g0z = Math.floor((az - R - 22) / this.G), g1z = Math.floor((az + R + 22) / this.G);
    for (let gx = g0x; gx <= g1x; gx++) for (let gz = g0z; gz <= g1z; gz++) {
      const a = this.grid.get((gx + 1000) * 10000 + gz + 1000); if (!a) continue;
      for (const i of a) {
        if ((it[i] - ax) ** 2 + (it[i + 1] - az) ** 2 > RR) continue;
        const sp = it[i + 2]; if (!this.geos[sp]) continue;
        const key = sp + ((i >> 2) % this.geos[sp].length); let l = want.get(key); if (!l) want.set(key, l = []); l.push(i);
      }
    }
    groveFloor(this,want,ax,az);
    for (const [key, h] of this.hi) if (!want.has(key)) { h.ids=null; h.bark.count = h.leaves.count = 0; }
    for (const [key, l] of want) {
      const sp = key.slice(0, -1), v = +key.slice(-1), h = this.hiMesh(sp, v, l.length);
      h.ids = l;
    }
  }
  // Hi a impostor majú rovnaký transform. Do spoločnej dávky kmeňov
  // a listov kopírujeme iba viditeľné stromy, ak sa zmenil ich výber.
  cullDetail(camera) {
    if (!this.loIdx) return;
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.projView.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const offset=this.group.position, R2=this.R*this.R, occ=game.occ && game.occ.ready ? game.occ : null;
    for (const h of this.hi.values()) {
      if (!h.ids) continue;
      let count=0, dirty=false;
      for (const i of h.ids) {
        const ref=this.loIdx.get(i);
        if (!ref) continue;
        const [tile,index]=ref;
        tile.getMatrixAt(index,_vegM4);
        const e=_vegM4.elements;
        if ((e[12]+offset.x-camera.position.x)**2+(e[14]+offset.z-camera.position.z)**2 > R2) continue;
        this.bounds.copy(h.sphere).applyMatrix4(_vegM4).translate(offset);
        if (!this.frustum.intersectsSphere(this.bounds)) continue;
        if (occ) { _vegOM.copy(_vegM4); _vegOM.elements[12] += offset.x; _vegOM.elements[13] += offset.y; _vegOM.elements[14] += offset.z; if (occ.hidesBox(h.box, _vegOM)) { occ.stat.trees++; continue; } } // za budovou
        if (count>=h.bark.count || h.visibleIds[count]!==i) {
          h.visibleIds[count]=i;
          h.bark.setMatrixAt(count,_vegM4);
          tile.getColorAt(index,_vegCol);
          h.bark.setColorAt(count,_vegCol);
          dirty=true;
        }
        count++;
      }
      h.bark.count=h.leaves.count=count;
      if (dirty) {
        h.leaves.instanceColor=h.bark.instanceColor;
        h.bark.instanceColor.needsUpdate=h.bark.instanceMatrix.needsUpdate=true;
      }
    }
  }
}
const _vegOM = new THREE.Matrix4(), _vegM4 = new THREE.Matrix4(), _vegP = new THREE.Vector3(), _vegQ = new THREE.Quaternion(), _vegS = new THREE.Vector3(), _vegCol = new THREE.Color();
function vegPatchLo(m, mode) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCam = VEG_UNI.uCam; sh.uniforms.uHiR = VEG_UNI.uHiR;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uCam; uniform float uHiR; varying float vVegD; attribute float aTop; varying float vTopF;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec4 vegC = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #else
          vec4 vegC = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #endif
        vVegD = distance(vegC.xz, uCam.xz);
        { vec3 tc = uCam - vegC.xyz; float el = tc.y / max(length(tc), 1.0);
          vTopF = ${m.isMeshDepthMaterial ? '1.0' : 'mix(1.0 - smoothstep(0.42, 0.78, el), smoothstep(0.22, 0.55, el), aTop)'}; }
        ${mode === 2 ? 'transformed *= step(uHiR - 12.0, vVegD);' : ''}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHiR; varying float vVegD; varying float vTopF;')
      .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n float vegDth = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));\n' + (mode === 2 ? 'if (vegDth >= smoothstep(uHiR - 12.0, uHiR, vVegD)) discard;' : '') + ' if (fract(vegDth * 7.13 + 0.31) > vTopF) discard;');
    if (m.userData.glow && sh.fragmentShader.includes('#include <emissivemap_fragment>')) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * ' + m.userData.glow.toFixed(2) + ';');
    if (mode === 2) {
      sh.vertexShader = 'attribute vec4 aShape, aSide, aCrown;\n' + sh.vertexShader
        .replace('#include <uv_vertex>', `#include <uv_vertex>
          vec4 region = mix(aSide,aCrown,aTop);
          vMapUv = mix(region.xy,region.zw,uv);`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          transformed.xz *= mix(aShape.x,aShape.z,aTop);
          transformed.y = mix(position.y*aShape.y,aShape.w,aTop);`);
    }
  };
  m.customProgramCacheKey = () => 'veglo' + mode + (m.isMeshDepthMaterial ? 'd' : '');
  return m;
}
// ---------------------------------------------------------------- 3D tráva a drobné rastliny po celej mape (GPU inštancie okolo kamery)
// maska: R = tráva, G = park/záhrada (udržiavaný hustý trávnik), B = lúka (vyššia tráva, divé kvety); okraje sú rozmazané -> plynulý prechod
const VEG_GRASS_COL = 'vec3(0.127, 0.160, 0.058)'; // cieľová priemerná farba trávnika (lineárne, ~ sRGB 96/117/52, ako plochá textúra)
// atlas rastlín (Poly Haven skeny, CC0): 0-1 púpava, 2-3 blatúch, 4-5 žihľava, 6 burina, 7 šťaveľ, 8 skorocel, 9 zimozeleň, 10 ursínia, 11 gazánia, 12 empódium, 13 heliofila, 14 papraď, 15 krovinka
const VEG_PICK = [
  0, 0, 1, 1, 0, 0, 7, 7, 6, 2, 3, 2, 1, 0, 1, 7, // trávnik
  8, 8, 12, 12, 13, 13, 9, 9, 4, 5, 2, 3, 0, 8, 12, 13, // lúka
  4, 5, 4, 6, 6, 8, 14, 15, 15, 4, 5, 6, 8, 14, 2, 0, // okraj pri obrubníku, múre
];
const VEG_PSIZE = [0.38, 0.34, 0.4, 0.38, 0.85, 0.95, 0.42, 0.3, 0.6, 0.5, 0.5, 0.42, 0.5, 0.75, 0.95, 1.4];
const VEG_NOISE = `
  float gh1(vec2 p) { p = mod(p, 4096.0); vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh1(i), gh1(i + vec2(1.0, 0.0)), f.x), mix(gh1(i + vec2(0.0, 1.0)), gh1(i + vec2(1.0, 1.0)), f.x), f.y); }`;
const VEG_GLSL = VEG_NOISE + `
  uniform sampler2D uMask; uniform vec2 uMaskC; uniform float uMaskS; uniform vec2 uOrigin; uniform float uTime; uniform float uWind; uniform vec3 uCam;
  vec4 vegMask(vec2 p) { vec2 m = (p - uMaskC) / uMaskS + 0.5; float ins = step(0.0, m.x) * step(m.x, 1.0) * step(0.0, m.y) * step(m.y, 1.0); vec2 o = vec2(0.8 / 384.0); return (texture2D(uMask, m + o) + texture2D(uMask, m - o) + texture2D(uMask, m + vec2(o.x, -o.y)) + texture2D(uMask, m + vec2(-o.x, o.y))) * 0.25 * ins; }`; // vyhladenie 4 vzorkami (namiesto rozmazania plátna)
function vegPatchLawn(mat) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uOrigin = { value: game.world.origin };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLawn;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvLawn = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLawn; uniform vec2 uOrigin;\n' + VEG_NOISE)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 lp = vLawn + uOrigin;
        float ldry = smoothstep(0.55, 0.85, gn(lp * 0.045 + 3.0));
        float ln2 = gn(lp * 0.17) * 0.6 + gn(lp * 0.7) * 0.4;
        float soil=smoothstep(.63,.81,ln2+.15*(gn(lp*3.1)-.5));
        diffuseColor.rgb *= mix(vec3(1.0),vec3(1.5,1.04,.59),ldry)*(.62+.64*ln2);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.093,.066,.046)*(.6+gn(lp*18.)),soil*.86);`);
  };
  mat.customProgramCacheKey = () => 'vegLawn';
  mat.needsUpdate = true;
}
class CityGrass {
  constructor(city) {
    this.city = city; this.last = new THREE.Vector2(1e9, 1e9); this.enabled = true;
    if (city.mats.green) vegPatchLawn(city.mats.green);
    if (game.world.tufts) game.world.tufts.visible = false;
    const bbox = (rings) => { const R = rings[0]; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let k = 0; k < R.length; k += 2) { a = Math.min(a, R[k]); b = Math.max(b, R[k]); c = Math.min(c, R[k + 1]); d = Math.max(d, R[k + 1]); } return [a, b, c, d]; };
    this.gb = PDATA.green.map(bbox); this.wb = PDATA.water.map(bbox);
    const W = 384;
    this.raw = document.createElement('canvas'); this.raw.width = this.raw.height = W; this.ctx = this.raw.getContext('2d');
    this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = W; this.ctx2 = this.cv.getContext('2d');
    this.maskTex = new THREE.CanvasTexture(this.cv); this.maskTex.flipY = false; this.maskTex.generateMipmaps = false; this.maskTex.minFilter = this.maskTex.magFilter = THREE.LinearFilter;
    this.U = { uOrigin: { value: new THREE.Vector2() }, uC0: { value: new THREE.Vector2() }, uCell: { value: 0.45 }, uR: { value: 42 }, uMask: { value: this.maskTex }, uMaskC: { value: new THREE.Vector2(1e9, 1e9) }, uMaskS: { value: 192 },
      uPC0: { value: new THREE.Vector2() }, uPCell: { value: 1.25 }, uPR: { value: 60 }, uPick: { value: VEG_PICK }, uPSize: { value: VEG_PSIZE } };
    const up = new _vV(0, 1, 0), c = [1, 1, 1];
    const b = new VGB(); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; b.card(new _vV(0, 0.16, 0), new _vV(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4), new _vV(0, 0.17, 0), [0, 0, 1, 1], up, c); }
    this.geoBase = b.geo();
    const pb = new VGB(); for (let k = 0; k < 2; k++) { const a = k * Math.PI / 2 + 0.4; pb.card(new _vV(0, 0.5, 0), new _vV(Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5), new _vV(0, 0.5, 0), [0, 0, 1, 1], up, c); }
    this.pGeoBase = pb.geo();
    this.UF = { uC0: { value: new THREE.Vector2() }, uCell: { value: 1.1 }, uR: { value: 90 }, uRin: { value: 42 } };
    this.mat = this.grassMat(false); this.fmat = this.grassMat(true); this.pmat = this.plantMat();
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.pmesh = new THREE.Mesh(new THREE.BufferGeometry(), this.pmat);
    this.fmesh = new THREE.Mesh(new THREE.BufferGeometry(), this.fmat);
    for (const m of [this.mesh, this.pmesh, this.fmesh]) { m.frustumCulled = false; m.receiveShadow = true; game.scene.add(m); }
    this.blades = nearGrass(this);
    this.setQuality(BALANCED.grass, BALANCED.grassCell);
  }
  common(sh) {
    Object.assign(sh.uniforms, this.U); sh.uniforms.uTime = CITY_UNI.uTime; sh.uniforms.uWind = CITY_UNI.uWind; sh.uniforms.uCam = VEG_UNI.uCam;
  }
  grassMat(far) {
    const mat = new THREE.MeshLambertMaterial({ map: VEGT.grass, alphaTest: 0.42, side: THREE.DoubleSide });
    mat.alphaToCoverage = !!game.settings.msaa;
    mat.onBeforeCompile = (sh) => {
      this.common(sh);
      softenFoliage(sh);
      if (far) { sh.uniforms.uC0 = this.UF.uC0; sh.uniforms.uCell = this.UF.uCell; sh.uniforms.uR = this.UF.uR; sh.uniforms.uRin = this.UF.uRin; }
      TERR.uniforms(sh);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aG; uniform vec2 uC0; uniform float uCell; uniform float uR; varying vec3 vGT;\n' + (far ? 'uniform float uRin;\n' : '') + VEG_GLSL + TERR.GLSL)
        .replace('#include <uv_vertex>', `#include <uv_vertex>
          vec2 cAbs = uC0 + aG;
          vec2 hh = vec2(gh1(cAbs), gh1(cAbs + 17.3));
          vec2 pAbs = (cAbs + hh) * uCell;
          vec2 pLoc = pAbs - uOrigin;
          float gd = distance(pLoc, uCam.xz);
          vec4 mk = vegMask(pAbs);
          float slot = floor(gh1(cAbs + 29.0) * 3.999);
          vMapUv = uv * 0.5 + vec2(mod(slot, 2.0), 1.0 - floor(slot / 2.0)) * 0.5;`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <begin_vertex>', `
          float gg = smoothstep(0.2, 0.8, mk.r);
          float fade = 1.0 - smoothstep(uR * 0.5, uR, gd);       // ďaleko riedka a nízka -> plynulý prechod do plochej trávy
          float keep = step(gh1(cAbs + 5.1), mix(0.3, 1.0, fade) * gg) * step(gd, uR);
          ${far ? `fade = smoothstep(uRin * 0.75, uRin * 1.05, gd) * (1.0 - smoothstep(uR * 0.72, uR, gd));
          keep = step(gh1(cAbs + 5.1), fade * gg * 0.95) * step(gd, uR);` : ''}
          float park = mk.g, meadow = mk.b;
          float sc = keep * (0.75 + 0.5 * hh.x) * mix(0.3, 1.0, fade) * mix(0.45, 1.0, gg);
          ${far ? 'sc = keep * (1.5 + 0.8 * hh.x) * mix(0.55, 1.0, fade) * mix(0.5, 1.0, gg);' : ''}
          float rr = hh.y * 6.2832; float cs = cos(rr), sn = sin(rr);
          vec3 transformed = position;
          transformed.xz = mat2(cs, -sn, sn, cs) * transformed.xz;
          float hv = gn(pAbs * 0.08);
          transformed *= sc;
          transformed.y *= (0.5 + 0.32 * hv) * mix(1.0, 0.69, park)*(.62+.67*gn(pAbs*.51)) * mix(1.0, 2.6, meadow);
          float tip = uv.y * uv.y;
          transformed.x += (sin(uTime * 2.1 + pAbs.x * 0.35 + pAbs.y * 0.2) * 0.6 + 0.4) * uWind * 0.16 * tip * sc;
          transformed.z += sin(uTime * 1.7 + pAbs.y * 0.3) * uWind * 0.08 * tip * sc;
          transformed.xz += pLoc; transformed.y -= 0.03; transformed.y += terrH(pAbs);
          float dry = clamp(smoothstep(0.55, 0.85, gn(pAbs * 0.045 + 3.0)) * (1.0 - park * 0.8) + meadow * 0.3, 0.0, 1.0);
          vGT = mix(vec3(1.0), vec3(1.59, 1.03, 0.57), dry) * (0.88 + 0.22 * gh1(cAbs + 9.0)) * mix(0.48, 1.2, uv.y) * mix(1.0, 1.05, park);`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGT;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          float gL = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          diffuseColor.rgb = mix(diffuseColor.rgb * 1.9, ${VEG_GRASS_COL} * ((0.07 + gL) / 0.155), 0.7) * vGT * .85;`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.03;');
    };
    mat.customProgramCacheKey = () => far ? 'vegGrassFar' : 'vegGrass2';
    return mat;
  }
  plantMat() {
    const mat = new THREE.MeshLambertMaterial({ map: VEGT.plants, alphaTest: 0.45, side: THREE.DoubleSide });
    mat.alphaToCoverage = !!game.settings.msaa;
    mat.onBeforeCompile = (sh) => {
      this.common(sh);
      softenFoliage(sh);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aG; uniform vec2 uPC0; uniform float uPCell; uniform float uPR; uniform float uPick[48]; uniform float uPSize[16];\n' + VEG_GLSL)
        .replace('#include <uv_vertex>', `#include <uv_vertex>
          vec2 cAbs = uPC0 + aG;
          float h1 = gh1(cAbs + 31.7), h2 = gh1(cAbs + 47.1), h3 = gh1(cAbs + 3.3);
          vec2 pAbs = (cAbs + vec2(h1, h2)) * uPCell;
          vec2 pLoc = pAbs - uOrigin;
          float gd = distance(pLoc, uCam.xz);
          vec4 mk = vegMask(pAbs);
          float edge = smoothstep(0.42, 0.55, mk.r) * (1.0 - smoothstep(0.78, 0.95, mk.r));
          float ctx = edge > 0.45 ? 2.0 : (mk.b > 0.5 ? 1.0 : 0.0);
          float prob = ctx > 1.5 ? 0.5 : ctx > 0.5 ? 0.55 : mix(0.07, 0.03, mk.g);
          prob *= step(0.45, mk.r) * (1.0 - smoothstep(uPR * 0.65, uPR, gd));
          prob*=.31+1.29*smoothstep(.33,.74,gn(pAbs*.48));
          float keep = step(h3, prob);
          int si = int(uPick[int(ctx) * 16 + int(gh1(cAbs + 71.0) * 15.999)]);
          float slot = float(si);
          vMapUv = (uv + vec2(mod(slot, 4.0), 3.0 - floor(slot / 4.0))) * 0.25;`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <begin_vertex>', `
          float sc = keep * uPSize[si] * (0.7 + 0.6 * h1);
          float rr = h2 * 6.2832; float cs = cos(rr), sn = sin(rr);
          vec3 transformed = position;
          transformed.xz = mat2(cs, -sn, sn, cs) * transformed.xz;
          transformed *= sc;
          float tip = uv.y * uv.y;
          transformed.x += sin(uTime * 1.9 + pAbs.x * 0.4) * uWind * 0.1 * tip * sc;
          transformed.xz += pLoc; transformed.y -= 0.02; transformed.y += terrH(pAbs);`);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + TERR.GLSL); TERR.uniforms(sh);
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = diffuseColor.rgb * 1.3 + vec3(0.006, 0.01, 0.002);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.035;');
    };
    mat.customProgramCacheKey = () => 'vegPlants';
    return mat;
  }
  inst(base, N, radius = Infinity, inner = 0) {
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, base.attributes[k]);
    const a = new Float32Array(N * N * 2); let o = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      // Shader tieto bunky úplne skryje aj po posune kamery a náhodnom rozptyle.
      const d2 = (i - (N >> 1)) ** 2 + (j - (N >> 1)) ** 2;
      if (d2 > (radius + 2) ** 2 || d2 < Math.max(0, inner - 2) ** 2) continue;
      a[o++] = i; a[o++] = j;
    }
    g.setAttribute('aG', new THREE.InstancedBufferAttribute(a.subarray(0, o), 2)); g.instanceCount = o / 2; return g;
  }
  setQuality(R, cell) {
    this.U.uR.value = R; this.U.uPR.value = R * 1.45;
    const N = Math.ceil(2 * R / cell) + 1, NP = Math.ceil(2 * R * 1.45 / this.U.uPCell.value) + 1;
    if (this.N !== N || this.U.uCell.value !== cell) { this.N = N; this.U.uCell.value = cell; const old = this.mesh.geometry; this.mesh.geometry = this.inst(this.geoBase, N, R / cell); old.dispose(); }
    if (this.NP !== NP) { this.NP = NP; const old = this.pmesh.geometry; this.pmesh.geometry = this.inst(this.pGeoBase, NP, R * 1.45 / this.U.uPCell.value); old.dispose(); }
    // vzdialený prstenec (redšie väčšie trsy) – tráva siaha ďaleko, bez holej plochy
    const RF = R >= 25 ? Math.min(112, R * 2.2) : R >= 12 && BALANCED.grassFar ? BALANCED.grassFar : 0, cf = this.UF.uCell.value;
    this.UF.uR.value = RF; this.UF.uRin.value = R;
    const NF = RF ? Math.ceil(2 * RF / cf) + 1 : 0;
    if (this.NF !== NF) { this.NF = NF; const old = this.fmesh.geometry; this.fmesh.geometry = NF ? this.inst(this.geoBase, NF, RF / cf, R * .75 / cf) : new THREE.BufferGeometry(); old.dispose(); }
    this.maskS = Math.max(192, Math.ceil((RF || R * 1.45) * 2 + 20)); this.U.uMaskS.value = this.maskS;
    this.last.set(1e9, 1e9);
  }
  maskAirport(c,X,Z,k){
    c.fillRect(X(BASE.minX), Z(BASE.minZ+10), (BASE.maxX-BASE.minX-10)*k, (BASE.maxZ-BASE.minZ-20)*k);
    c.fillRect(X(GATE_W.x-25),Z(GATE_W.z-15),30*k,30*k);
  }
  drawMask(ax, az) {
    const c = this.ctx, W = 384, S = this.maskS || 192, k = W / S, x0 = ax - S / 2, z0 = az - S / 2, city = this.city;
    const X = (x) => (x - x0) * k, Z = (z) => (z - z0) * k;
    const path = (rings) => { c.beginPath(); for (const R of rings) { c.moveTo(X(R[0]), Z(R[1])); for (let q = 2; q < R.length; q += 2) c.lineTo(X(R[q]), Z(R[q + 1])); c.closePath(); } };
    c.fillStyle = 'rgb(255,0,0)'; c.fillRect(0, 0, W, W);
    // typ zelene (park / lúka / záhrady) zo skutočného využitia územia
    const GC = PDATA.gcls || [];
    PDATA.green.forEach((rings, gi) => {
      const bb = this.gb[gi]; if (bb[1] < x0 || bb[0] > x0 + S || bb[3] < z0 || bb[2] > z0 + S) return;
      const cl = GC[gi] || 0;
      const col = cl === 1 || cl === 2 || cl === 3 || cl === 6 || cl === 7 ? 'rgb(255,255,0)' : cl === 5 || cl === 10 ? 'rgb(255,0,255)' : cl === 8 || cl === 9 ? 'rgb(255,110,140)' : null;
      if (!col) return;
      c.fillStyle = col; path(rings); c.fill('evenodd');
    });
    c.fillStyle = '#000'; c.strokeStyle = '#000'; c.lineCap = 'round'; c.lineJoin = 'round';
    // cesty, chodníky (presne po obrubník), chodníčky
    const seen = new Set();
    for (let ox = -100; ox <= 100; ox += 100) for (let oz = -100; oz <= 100; oz += 100) for (const li of city.rgrid.get(city.key(ax + ox, az + oz, 100)) || []) {
      if (seen.has(li)) continue; seen.add(li);
      const L = city.lines[li], rc = ROAD_CLS[L.cls]; if (!rc) continue;
      const half = rc.w / 2 + ((L.flags & 1) && L.cls <= 6 ? 2.65 : 0.1), p = L.pts;
      c.lineWidth = half * 2 * k; c.beginPath(); c.moveTo(X(p[0]), Z(p[1])); for (let q = 2; q < p.length; q += 2) c.lineTo(X(p[q]), Z(p[q + 1])); c.stroke();
    }
    // budovy (okraj 0,4 m)
    c.lineWidth = 0.8 * k;
    city.near(ax, az, S * 0.75, (i) => {
      if (city.state[i] === 2) return;
      const R = city.rings(i)[0]; if (!R) return;
      c.beginPath(); c.moveTo(X(R[0]), Z(R[1])); for (let q = 2; q < R.length; q += 2) c.lineTo(X(R[q]), Z(R[q + 1])); c.closePath(); c.fill(); c.stroke();
    });
    // voda
    PDATA.water.forEach((rings, wi) => {
      const bb = this.wb[wi]; if (bb[1] < x0 || bb[0] > x0 + S || bb[3] < z0 || bb[2] > z0 + S) return;
      path(rings); c.fill('evenodd'); c.lineWidth = 1.2 * k; c.stroke();
    });
    // vnútro základne (dráhy, plochy) – tráva len na okrajoch
    this.maskAirport(c,X,Z,k);
    // rozmazané okraje = plynulý prechod (tráva pri okraji nižšia a redšia)
    const c2 = this.ctx2; c2.clearRect(0, 0, W, W); c2.filter = 'blur(1.3px)'; c2.drawImage(this.raw, 0, 0); c2.filter = 'none';
    this.maskTex.needsUpdate = true; this.U.uMaskC.value.set(ax, az);
  }
  update() {
    const cp = game.camera.position; VEG_UNI.uCam.value.copy(cp);
    this.blades.visible=this.enabled!==false && cp.y<18;
    if (this.enabled === false || cp.y > 60) { this.mesh.visible = this.pmesh.visible = this.fmesh.visible = false; return; }
    this.mesh.visible = this.pmesh.visible = true; this.fmesh.visible = this.NF > 0;
    const o = game.world.origin; this.U.uOrigin.value.set(o.x, o.y);
    const ax = game.world.absX(cp.x), az = game.world.absZ(cp.z), cell = this.U.uCell.value, pc = this.U.uPCell.value;
    this.U.uC0.value.set(Math.floor(ax / cell) - (this.N >> 1), Math.floor(az / cell) - (this.N >> 1));
    this.U.uPC0.value.set(Math.floor(ax / pc) - (this.NP >> 1), Math.floor(az / pc) - (this.NP >> 1));
    if (this.NF) { const cf = this.UF.uCell.value; this.UF.uC0.value.set(Math.floor(ax / cf) - (this.NF >> 1), Math.floor(az / cf) - (this.NF >> 1)); }
    if (Math.hypot(ax - this.last.x, az - this.last.y) > 30) { this.last.set(ax, az); this.drawMask(ax, az); }
  }
  onShift() { const o = game.world.origin; this.U.uOrigin.value.set(o.x, o.y); }
}
// ---------------------------------------------------------------- záhony kvetov a výsadba (statické karty rastlín)
function vegBedInstances(group, beds, list) {
  if (!beds.length) return;
  const up = new _vV(0, 1, 0), c = [1, 1, 1], pb = new VGB();
  for (let k = 0; k < 2; k++) { const a = k * Math.PI / 2 + 0.4; pb.card(new _vV(0, 0.5, 0), new _vV(Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5), new _vV(0, 0.5, 0), [0, 0, 1, 1], up, c); }
  const base = pb.geo();
  const mat = new THREE.MeshLambertMaterial({ map: VEGT.plants, alphaTest: 0.45, side: THREE.DoubleSide });
  mat.alphaToCoverage = !!game.settings.msaa;
  mat.onBeforeCompile = (sh) => {
    softenFoliage(sh);
    sh.uniforms.uTime = CITY_UNI.uTime; sh.uniforms.uWind = CITY_UNI.uWind;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSlot; uniform float uTime; uniform float uWind;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = (uv + vec2(mod(aSlot, 4.0), 3.0 - floor(aSlot / 4.0))) * 0.25;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.x += sin(uTime * 1.9 + instanceMatrix[3].x * 0.4) * uWind * 0.1 * uv.y * uv.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = diffuseColor.rgb * 1.3 + vec3(0.006, 0.01, 0.002);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.035;');
  };
  mat.customProgramCacheKey = () => 'vegBeds';
  const tiles = new Map(), T = 150;
  for (let i = 0; i < beds.length; i += 4) { const k = (Math.floor(beds[i] / T) + 200) * 1000 + Math.floor(beds[i + 1] / T) + 200; let a = tiles.get(k); if (!a) tiles.set(k, a = []); a.push(i); }
  const m4 = _vegM4, q = _vegQ, sv = _vegS, pv = _vegP;
  for (const [, idx] of tiles) {
    const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, base.attributes[k]);
    const sl = new Float32Array(idx.length);
    const im = new THREE.InstancedMesh(g, mat, idx.length);
    idx.forEach((i, n) => { const s = VEG_PSIZE[beds[i + 2]] * beds[i + 3]; m4.compose(pv.set(beds[i], TERR.hObj(beds[i],beds[i+1])-.02, beds[i + 1]), q.setFromAxisAngle(UP, (i * 2.39) % 6.28), sv.set(s, s, s)); im.setMatrixAt(n, m4); sl[n] = beds[i + 2]; });
    g.setAttribute('aSlot', new THREE.InstancedBufferAttribute(sl, 1));
    im.computeBoundingSphere(); im.receiveShadow = true; group.add(im); list.push(im);
  }
}
// výsadba: parky (háje rôznych druhov, skupiny kríkov, živé ploty, záhony), voľné trávniky pri bytovkách, pásy pri fasádach, cintoríny
function vegPlanting(city, trees, bushes, beds) {
  const rnd = mulberry32(20261215), placed = new Map(), G = 3;
  const key = (x, z) => (Math.floor(x / G) + 5000) * 100000 + Math.floor(z / G) + 5000;
  const mark = (x, z, r) => { const k = key(x, z); let a = placed.get(k); if (!a) placed.set(k, a = []); a.push(x, z, r); };
  const clear = (x, z, r) => {
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
      const a = placed.get(key(x + dx * G, z + dz * G)); if (!a) continue;
      for (let k = 0; k < a.length; k += 3) if ((a[k] - x) ** 2 + (a[k + 1] - z) ** 2 < (a[k + 2] + r) ** 2) return false;
    }
    return true;
  };
  for (let i = 0; i < trees.length; i += 4) mark(trees[i], trees[i + 1], 2.2);
  for (let i = 0; i < city.vegItems.length; i += 4) mark(city.vegItems[i], city.vegItems[i + 1], 2.2);
  for (let i = 0; i < bushes.length; i += 4) mark(bushes[i], bushes[i + 1], 0.8);
  const wb = PDATA.water.map((rings) => { const R = rings[0]; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let k = 0; k < R.length; k += 2) { a = Math.min(a, R[k]); b = Math.max(b, R[k]); c = Math.min(c, R[k + 1]); d = Math.max(d, R[k + 1]); } return [a, b, c, d, rings]; });
  const inWater = (x, z, m = 1.5) => { for (const w of wb) if (x > w[0] - m && x < w[1] + m && z > w[2] - m && z < w[3] + m) { let ins = false; for (const R of w[4]) if (city.inRing(R, x, z)) ins = !ins; if (ins) return true; } return false; };
  const nearWater = (x, z, d) => { for (const w of wb) if (x > w[0] - d && x < w[1] + d && z > w[2] - d && z < w[3] + d) { for (const [ox, oz] of [[d, 0], [-d, 0], [0, d], [0, -d]]) if (inWater(x + ox, z + oz, 0)) return true; } return false; };
  const roadOK = (x, z, r) => { const rd = city.nearestRoad(x, z, 12, 1, 14); if (!rd) return true; const L = city.lines[rd.li], rc = ROAD_CLS[L.cls] || { w: 3 }; return rd.d > rc.w / 2 + ((L.flags & 1) && L.cls <= 6 ? 2.65 : 0.15) + r; };
  const OUTV = new THREE.Vector3();
  const free = (x, z, r) => !inBaseAbs(x, z) && !city.occupied(x, z, r) && roadOK(x, z, r) && !inWater(x, z) && clear(x, z, r) && city.outside(x, z, OUTV) < -8;
  const doorPts = (i) => {
    const dm = city.doorOf.get(i); if (!dm) return [];
    const R = city.rings(i)[0], m = R.length / 2, out = [];
    for (const [k, dr] of dm) {
      const k2 = (k + 1) % m, x1 = R[k * 2], z1 = R[k * 2 + 1], dx = R[k2 * 2] - x1, dz = R[k2 * 2 + 1] - z1, l = Math.hypot(dx, dz); if (l < 0.1) continue;
      const us = []; if (dr.sp > 0) for (let u = dr.u0; u < l - 1; u += dr.sp) us.push(u); else us.push(dr.u0);
      for (const u of us) out.push([x1 + dx / l * u, z1 + dz / l * u]);
    }
    return out;
  };
  const addTree = (x, z, sp, sc) => { trees.push(x, z, sp, sc); mark(x, z, 2.2 * sc); };
  const addBush = (x, z, sp, sc) => { bushes.push(x, z, sp, sc); mark(x, z, 0.7 * sc); };
  const pick = (tbl) => { let r = rnd(), acc = 0; for (const [v, w] of tbl) { acc += w; if (r < acc) return v; } return tbl[0][0]; };
  const PARK = [['lime', 0.17], ['chestnut', 0.15], ['maple', 0.14], ['oak', 0.12], ['round', 0.1], ['birch', 0.1], ['spruce', 0.08], ['pine', 0.05], ['poplar', 0.05], ['fruit', 0.04]];
  const FLOWERS = [10, 11, 12, 13, 9, 7, 2];
  const bed = (cx, cz, rx, rz, ang, border) => {
    const ca = Math.cos(ang), sa = Math.sin(ang), n = Math.floor(rx * rz * 5.5);
    const f1 = FLOWERS[(rnd() * FLOWERS.length) | 0], f2 = FLOWERS[(rnd() * FLOWERS.length) | 0];
    for (let k = 0; k < n; k++) {
      const t = rnd() * 6.283, r = Math.sqrt(rnd()), lx = Math.cos(t) * r * rx, lz = Math.sin(t) * r * rz;
      beds.push(cx + lx * ca - lz * sa, cz + lx * sa + lz * ca, rnd() < 0.6 ? f1 : f2, 0.8 + rnd() * 0.5);
    }
    if (border) for (let t = 0; t < 6.283; t += 1.1 / Math.max(rx, rz)) { const lx = Math.cos(t) * (rx + 0.5), lz = Math.sin(t) * (rz + 0.5); addBush(cx + lx * ca - lz * sa, cz + lx * sa + lz * ca, 'box', 0.45 + rnd() * 0.1); }
    mark(cx, cz, Math.max(rx, rz));
  };
  const stats = { parkTrees: 0, parkBush: 0, beds: 0, lawnTrees: 0, lawnBush: 0, facade: 0, cem: 0, willow: 0 };
  // 1) parky, záhrady, rekreačné plochy, cintoríny – podľa skutočných polygónov zelene
  const GC = PDATA.gcls || [];
  PDATA.green.forEach((rings, gi) => {
    const cl = GC[gi] || 0; if (!(cl === 1 || cl === 2 || cl === 3 || cl === 6 || cl === 4 || cl === 5 || cl === 10)) return;
    const R = rings[0]; let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
    for (let k = 0; k < R.length; k += 2) { minx = Math.min(minx, R[k]); maxx = Math.max(maxx, R[k]); minz = Math.min(minz, R[k + 1]); maxz = Math.max(maxz, R[k + 1]); }
    let area = 0; for (let k = 0; k < R.length; k += 2) { const k2 = (k + 2) % R.length; area += R[k] * R[k2 + 1] - R[k2] * R[k + 1]; } area = Math.abs(area) / 2;
    if (area < 150) return;
    const inP = (x, z) => { let ins = false; for (const Rr of rings) if (city.inRing(Rr, x, z)) ins = !ins; return ins; };
    const rp = () => [minx + rnd() * (maxx - minx), minz + rnd() * (maxz - minz)];
    if (cl === 3) { // cintorín: rady tují a strihané kríky
      const n = Math.min(900, area / 40);
      for (let q = 0; q < n; q++) { const [x, z] = rp(); if (!inP(x, z) || !free(x, z, 0.8)) continue; if (rnd() < 0.55) { addTree(x, z, 'spruce', 0.3 + rnd() * 0.18); stats.cem++; } else addBush(x, z, 'box', 0.5 + rnd() * 0.3); }
      return;
    }
    const lawn = cl === 4 || cl === 5 || cl === 10, dens = cl === 4 ? 0.35 : lawn ? 0.25 : 1;
    // háje (skupiny stromov rovnakého druhu)
    const groves = Math.min(lawn ? 40 : 700, Math.floor(area / (lawn ? 2400 : 330) * dens) + (lawn ? 0 : 1));
    for (let q = 0; q < groves; q++) {
      const [gx, gz] = rp(); if (!inP(gx, gz)) continue;
      const sp = nearWater(gx, gz, 18) && rnd() < 0.7 ? 'willow' : pick(PARK), n = 2 + Math.floor(rnd() * (lawn ? 3 : 7)), rad = 5 + rnd() * 9;
      for (let t = 0; t < n; t++) {
        const a = rnd() * 6.283, r = Math.sqrt(rnd()) * rad, x = gx + Math.cos(a) * r, z = gz + Math.sin(a) * r;
        if (!inP(x, z) || !free(x, z, 2.6)) continue;
        addTree(x, z, rnd() < 0.8 ? sp : pick(PARK), 0.85 + rnd() * 0.7); stats.parkTrees++; if (sp === 'willow') stats.willow++;
      }
      // podrast na okraji hája
      const nb = 2 + Math.floor(rnd() * 5);
      for (let t = 0; t < nb; t++) { const a = rnd() * 6.283, r = rad + 1 + rnd() * 3, x = gx + Math.cos(a) * r, z = gz + Math.sin(a) * r; if (!inP(x, z) || !free(x, z, 0.9)) continue; addBush(x, z, rnd() < 0.25 ? 'bloom' : 'bush', 0.8 + rnd() * 0.9); stats.parkBush++; }
    }
    // skupiny kríkov
    const shrubs = Math.min(lawn ? 30 : 800, Math.floor(area / (lawn ? 1500 : 190) * dens));
    for (let q = 0; q < shrubs; q++) {
      const [sx, sz] = rp(); if (!inP(sx, sz)) continue;
      const n = 3 + Math.floor(rnd() * 5), sp = rnd() < 0.3 ? 'bloom' : rnd() < 0.2 ? 'box' : 'bush';
      for (let t = 0; t < n; t++) { const x = sx + (rnd() - 0.5) * 4, z = sz + (rnd() - 0.5) * 4; if (!inP(x, z) || !free(x, z, 0.8)) continue; addBush(x, z, sp, 0.8 + rnd() * 0.8); stats.parkBush++; }
    }
    // záhony kvetov (najmä pri chodníčkoch v parku)
    if (!lawn) {
      const nBeds = Math.min(70, Math.floor(area / 750) + 1);
      for (let q = 0; q < nBeds; q++) {
        const [bx, bz] = rp(); if (!inP(bx, bz)) continue;
        const rx = 1.4 + rnd() * 2.6, rz = 1.0 + rnd() * 1.6;
        if (!free(bx, bz, Math.max(rx, rz) + 0.4)) continue;
        bed(bx, bz, rx, rz, rnd() * 3.14, rnd() < 0.45); stats.beds++;
      }
      // živé ploty pozdĺž chodníčkov v parku
      for (const L of city.lines) {
        if (L.cls !== 9 && L.cls !== 8) continue;
        const p = L.pts; if (!(p[0] > minx - 5 && p[0] < maxx + 5 && p[1] > minz - 5 && p[1] < maxz + 5)) continue;
        const alley = rnd() < 0.45, hedge = rnd() < 0.4, asp = pick(PARK);
        if (!alley && !hedge) continue;
        for (let k = 0; k < p.length - 2; k += 2) {
          const x1 = p[k], z1 = p[k + 1], dx = p[k + 2] - x1, dz = p[k + 3] - z1, len = Math.hypot(dx, dz); if (len < 6) continue;
          const ux = dx / len, uz = dz / len, sg = rnd() < 0.5 ? 1 : -1, off = ROAD_CLS[L.cls].w / 2 + 0.9;
          if (hedge) for (let t = 2; t < len - 2; t += 1.05) { const x = x1 + ux * t - uz * off * sg, z = z1 + uz * t + ux * off * sg; if (!inP(x, z) || !free(x, z, 0.4)) continue; addBush(x, z, 'box', 0.62 + rnd() * 0.08); }
          // aleja stromov pozdĺž parkového chodníka (obojstranne)
          if (alley) for (let t = 4; t < len - 3; t += 10 + rnd() * 3) for (const s2 of [-1, 1]) { const o2 = ROAD_CLS[L.cls].w / 2 + 3.2, x = x1 + ux * t - uz * o2 * s2, z = z1 + uz * t + ux * o2 * s2; if (!inP(x, z) || !free(x, z, 2.4)) continue; addTree(x, z, asp, 0.95 + rnd() * 0.35); stats.parkTrees++; }
        }
      }
    }
  });
  // 2) voľné trávniky okolo bytoviek a verejných budov – stromy, kríky, záhony (výsadba)
  for (let i = 0; i < city.n; i++) {
    const cls = city.cls[i]; if (cls !== 1 && cls !== 6 && cls !== 2 && cls !== 5) continue;
    const w = city.bw[i], d = city.bd[i], c = Math.cos(city.ba[i]), s = Math.sin(city.ba[i]);
    const n = Math.min(24, Math.floor((w + d) / 7));
    for (let q = 0; q < n; q++) {
      const side = (rnd() * 4) | 0, along = (rnd() - 0.5), dist = 4 + rnd() * 20;
      const lx = side < 2 ? along * w : (side === 2 ? 1 : -1) * (w / 2 + dist), lz = side < 2 ? (side === 0 ? 1 : -1) * (d / 2 + dist) : along * d;
      const x = city.bx[i] + lx * c - lz * s, z = city.bz[i] + lx * s + lz * c;
      const r = rnd();
      if (r < 0.28) { if (!free(x, z, 2.8)) continue; addTree(x, z, pick([['fruit', 0.2], ['birch', 0.2], ['round', 0.15], ['lime', 0.12], ['spruce', 0.13], ['maple', 0.1], ['chestnut', 0.1]]), 0.75 + rnd() * 0.6); stats.lawnTrees++; }
      else if (r < 0.75) { if (!free(x, z, 1.6)) continue; const nb = 2 + Math.floor(rnd() * 4), sp = rnd() < 0.3 ? 'bloom' : 'bush'; for (let t = 0; t < nb; t++) { const bx = x + (rnd() - 0.5) * 3.4, bz = z + (rnd() - 0.5) * 3.4; if (free(bx, bz, 0.7)) { addBush(bx, bz, sp, 0.7 + rnd() * 0.8); stats.lawnBush++; } } }
      else if (dist < 12) { const rx = 1.2 + rnd() * 1.6, rz = 0.9 + rnd() * 0.8; if (!free(x, z, rx + 0.3)) continue; bed(x, z, rx, rz, city.ba[i], rnd() < 0.3); stats.beds++; }
    }
    // pás výsadby pri fasáde (strihané kríky a kvety pod oknami)
    if ((cls === 1 || cls === 6) && hash01(i, 140) < 0.65) {
      const dp = doorPts(i);
      for (const sg of [-1, 1]) {
        if (hash01(i, 141 + sg) < 0.35) continue;
        const kind = hash01(i, 143 + sg) < 0.5 ? 'box' : 'flowers';
        for (let t = -w / 2 + 1.5; t < w / 2 - 1.5; t += kind === 'box' ? 1.1 : 1.6) {
          const lx = t, lz = sg * (d / 2 + 1.1), x = city.bx[i] + lx * c - lz * s, z = city.bz[i] + lx * s + lz * c;
          const nearDoor = dp.some(([ax, az]) => (ax - x) ** 2 + (az - z) ** 2 < 3.2 * 3.2);
          if (city.occupied(x, z, 0.3) || !roadOK(x, z, 0.4) || inWater(x, z) || nearDoor) continue;
          if (!clear(x, z, 0.3)) continue;
          if (kind === 'box') addBush(x, z, 'box', 0.6 + rnd() * 0.1);
          else { for (let f = 0; f < 4; f++) beds.push(x + (rnd() - 0.5) * 1.4, z + (rnd() - 0.5) * 0.8, FLOWERS[(i + f) % FLOWERS.length], 0.8 + rnd() * 0.4); }
          stats.facade++;
        }
      }
    }
  }
  // 3) systematické vyplnenie prázdnych trávnikov v zastavanom území (raster 4 m/px: cesty, budovy, voda)
  {
    let bx0 = 1e9, bx1 = -1e9, bz0 = 1e9, bz1 = -1e9;
    for (let i = 0; i < city.n; i++) { if (city.cls[i] === 4) continue; bx0 = Math.min(bx0, city.bx[i]); bx1 = Math.max(bx1, city.bx[i]); bz0 = Math.min(bz0, city.bz[i]); bz1 = Math.max(bz1, city.bz[i]); }
    const RES = 4, x0 = bx0 - 60, z0 = bz0 - 60, W = Math.min(4096, Math.ceil((bx1 - bx0 + 120) / RES)), H = Math.min(4096, Math.ceil((bz1 - bz0 + 120) / RES));
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { willReadFrequently: true });
    const X = (x) => (x - x0) / RES, Z = (z) => (z - z0) / RES;
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.fillStyle = '#000'; c.strokeStyle = '#000'; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const L of city.lines) { const rc = ROAD_CLS[L.cls]; if (!rc) continue; const half = rc.w / 2 + ((L.flags & 1) && L.cls <= 6 ? 2.65 : 0.2) + 0.8, p = L.pts; c.lineWidth = half * 2 / RES; c.beginPath(); c.moveTo(X(p[0]), Z(p[1])); for (let q = 2; q < p.length; q += 2) c.lineTo(X(p[q]), Z(p[q + 1])); c.stroke(); }
    c.lineWidth = 2.4 / RES;
    for (let i = 0; i < city.n; i++) { const R = city.rings(i)[0]; if (!R) continue; c.beginPath(); c.moveTo(X(R[0]), Z(R[1])); for (let q = 2; q < R.length; q += 2) c.lineTo(X(R[q]), Z(R[q + 1])); c.closePath(); c.fill(); c.stroke(); }
    for (const rings of PDATA.water) { c.beginPath(); for (const R of rings) { c.moveTo(X(R[0]), Z(R[1])); for (let q = 2; q < R.length; q += 2) c.lineTo(X(R[q]), Z(R[q + 1])); c.closePath(); } c.fill('evenodd'); c.lineWidth = 3 / RES; c.stroke(); }
    const px = c.getImageData(0, 0, W, H).data; stats.raster = [W, H, Math.round(x0), Math.round(z0)]; 
    const okPx = (x, z, r) => { const cx = Math.round(X(x)), cz = Math.round(Z(z)), rr = Math.ceil(r / RES); if (cx - rr < 0 || cz - rr < 0 || cx + rr >= W || cz + rr >= H) return false; for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) if (px[((cz + dz) * W + cx + dx) * 4] < 128) return false; return true; };
    const okPlus = (x, z) => { const cx = Math.round(X(x)), cz = Math.round(Z(z)); if (cx < 1 || cz < 1 || cx >= W - 1 || cz >= H - 1) return false; for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (px[((cz + dz) * W + cx + dx) * 4] < 128) return false; return true; };
    const nearBld = (x, z) => { let hit = false; city.near(x, z, 45, (i) => { if (!hit && city.cls[i] !== 4 && city.dist2D(i, x, z) < 45) hit = true; }); return hit; };
    const STEP = 10;
    stats.fill = 0;
    for (let z = bz0 - 40; z < bz1 + 40; z += STEP) for (let x = bx0 - 40; x < bx1 + 40; x += STEP) {
      const jx = x + (rnd() - 0.5) * STEP * 0.8, jz = z + (rnd() - 0.5) * STEP * 0.8;
      if (rnd() > 0.8) continue;
      if (!okPlus(jx, jz)) { stats.rPx = (stats.rPx || 0) + 1; continue; }
      if (!clear(jx, jz, 4)) { stats.rClr = (stats.rClr || 0) + 1; continue; }
      if (inBaseAbs(jx, jz) || city.outside(jx, jz, OUTV) > -8) { stats.rOut = (stats.rOut || 0) + 1; continue; }
      if (!nearBld(jx, jz)) { stats.rBld = (stats.rBld || 0) + 1; continue; }
      const r = rnd();
      if (r < 0.4) addTree(jx, jz, pick([['round', 0.16], ['lime', 0.14], ['birch', 0.14], ['maple', 0.12], ['fruit', 0.12], ['spruce', 0.1], ['chestnut', 0.08], ['pine', 0.06], ['oak', 0.04], ['poplar', 0.04]]), 0.75 + rnd() * 0.75);
      else if (r < 0.86) { const nb = 2 + Math.floor(rnd() * 3), sp = rnd() < 0.25 ? 'bloom' : rnd() < 0.15 ? 'box' : 'bush'; for (let t = 0; t < nb; t++) { const x2 = jx + (rnd() - 0.5) * 3, z2 = jz + (rnd() - 0.5) * 3; if (okPx(x2, z2, 1) && clear(x2, z2, 0.6)) addBush(x2, z2, sp, 0.7 + rnd() * 0.8); } }
      else if (r < 0.93) bed(jx, jz, 1.2 + rnd() * 1.5, 0.9 + rnd() * 1.0, rnd() * 3.14, rnd() < 0.3);
      else { const n = 10 + Math.floor(rnd() * 14); for (let t = 0; t < n; t++) beds.push(jx + (rnd() - 0.5) * 5, jz + (rnd() - 0.5) * 5, [8, 12, 13, 9, 4, 0, 2][(rnd() * 7) | 0], 0.8 + rnd() * 0.5); mark(jx, jz, 2.5); }
      stats.fill++;
    }
  }
  return stats;
}
