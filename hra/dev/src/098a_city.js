
// =====================================================================
//  PIEŠŤANY – reálne ulice, pôdorysy budov (so strechami), voda, zeleň,
//  hranica mapy, ničenie budov, premávka a chodci okolo hráča
//  Údaje: Overture Maps (© prispievatelia OpenStreetMap, ODbL)
// =====================================================================
function decodeI16(x) {
  if (x instanceof Int16Array) return x;
  const bin = atob(x), n = bin.length >> 1, out = new Int16Array(n);
  for (let i = 0; i < n; i++) { const lo = bin.charCodeAt(i * 2), hi = bin.charCodeAt(i * 2 + 1); let v = lo | (hi << 8); if (v > 32767) v -= 65536; out[i] = v; }
  return out;
}
// dáta sú v stránke komprimované (gzip) – rozbalí ich prehliadač
async function unpackPDATA() {
  for (const k of ['b', 'r', 'trees', 'ip', 'il', 'pl']) {
    if (!PDATA[k]) continue;
    if (PDATA[k] instanceof Int16Array) continue;
    if (typeof DecompressionStream === 'undefined') throw new Error('Prehliadač je príliš starý (chýba DecompressionStream) – aktualizuj ho.');
    const s = atob(PDATA[k]), bin = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) bin[i] = s.charCodeAt(i);
    const ab = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    PDATA[k] = new Int16Array(ab);
  }
  if (typeof TERR !== 'undefined') await TERR.unpack();
}
// triedy ciest: šírka, výška nad terénom, materiál
const ROAD_CLS = {
  1: { w: 22, y: 0.05, m: 'asphalt', drive: 27, name: 'Diaľnica' }, 2: { w: 12, y: 0.045, m: 'asphalt', drive: 15 }, 3: { w: 10, y: 0.044, m: 'asphalt', drive: 14 },
  4: { w: 9, y: 0.043, m: 'asphalt', drive: 12 }, 5: { w: 7, y: 0.042, m: 'asphalt', drive: 9 }, 6: { w: 6, y: 0.041, m: 'asphalt', drive: 6 },
  7: { w: 4.5, y: 0.04, m: 'asphalt', drive: 6 }, 8: { w: 6, y: 0.039, m: 'cobble' }, 9: { w: 2.5, y: 0.038, m: 'path' }, 10: { w: 1.8, y: 0.037, m: 'dirt' },
  11: { w: 3, y: 0.036, m: 'dirt' }, 12: { w: 3.5, y: 0.05, m: 'zebra' }, 20: { w: 3.6, y: 0.046, m: 'rail' }, 30: { w: 3, y: 0.02, m: 'water' }, 31: { w: 9, y: 0.02, m: 'water' },
};
// jemné pastelové fasády podľa typu budovy
const B_FACADE = {
  0: [0xe3c99a, 0xd9a68a, 0xcfd6b4, 0xe8dcb8, 0xb9c4c9, 0xdeb88f, 0xc9b49a, 0xe6d7a2, 0xbfa38a, 0xd8c2b0, 0xa8b49a, 0xe0e0d6, 0xc98f74, 0xd6cba0],
  1: [0xd8cdb8, 0xc9c2b0, 0xd6b98f, 0xb7c0c4, 0xcfb3a1, 0xc8d0b8, 0xdcd2ba, 0xb0a99c, 0xd9c79a, 0xbcc6b0],
  2: [0xbab6ae, 0xa7adb2, 0xcdbfa6, 0x9fa5a6, 0xc7b8a2, 0x8d9396, 0xb59d86],
  3: [0xa9a69e, 0x8f9496, 0xb5ab98, 0x868b8c, 0x9b9585],
  4: [0xa8a196, 0x938e85, 0xb3ab9c],
  5: [0xf0e6cc, 0xeadbb0],
  6: [0xe0c48c, 0xd8cfb8, 0xd2b88c, 0xc9c0a6],
};
const B_ROOF_P = [0x934830, 0x853e28, 0x9e5333, 0x45474b, 0x55585c, 0x634232, 0x713226, 0x8c432d];
const B_ROOF_F = [0x5e5d5a, 0x6a6863, 0x555654, 0x74726c];
const B_KIND = { 0: 0, 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 0 }; // vzor okien
const K_PLAIN = 3, K_ROOF = 5;
function hash01(i, k) { let h = (i * 374761393 + k * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
// farby z dát (často krikľavé) – zjemniť smerom k pastelu
function soften(c, k = 0.55) { const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255; return (Math.round(r + (240 - r) * k) << 16) | (Math.round(g + (236 - g) * k) << 8) | Math.round(b + (228 - b) * k); }
function c565(v) { v &= 0xffff; return (Math.round(((v >> 11) & 31) * 255 / 31) << 16) | (Math.round(((v >> 5) & 63) * 255 / 63) << 8) | Math.round((v & 31) * 255 / 31); }

// procedurálne textúry: omietka, škridla, dlažba
const CITY_TEX = {};
function cityTextures() {
  if (CITY_TEX.plaster) return CITY_TEX;
  // omietka: jemné zrno + väčšie mapy a stopy po daždi
  CITY_TEX.plaster = canvasTex(512, (g, s) => {
    g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, s, s);
    const id = g.getImageData(0, 0, s, s), D = id.data;
    // hodnotový šum v dvoch mierkach (opakovateľný – okraje sa zhodujú)
    const N = (f) => { const a = new Float32Array(f * f); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return (x, y) => { const fx = x * f / s, fy = y * f / s, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const v = (xx, yy) => a[((yy % f + f) % f) * f + ((xx % f + f) % f)]; return (v(x0, y0) * (1 - sx) + v(x0 + 1, y0) * sx) * (1 - sy) + (v(x0, y0 + 1) * (1 - sx) + v(x0 + 1, y0 + 1) * sx) * sy; }; };
    const n1 = N(6), n2 = N(24), n3 = N(96);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const v = 196 + (n1(x, y) - 0.5) * 26 + (n2(x, y) - 0.5) * 14 + (n3(x, y) - 0.5) * 10 + (Math.random() - 0.5) * 16;
      const k = (y * s + x) * 4; D[k] = D[k + 1] = D[k + 2] = v;
    }
    g.putImageData(id, 0, 0);
    for (let i = 0; i < 40; i++) { const x = Math.random() * s, l = s * (0.15 + Math.random() * 0.4), y = Math.random() * s; const gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, 'rgba(60,60,60,0.07)'); gr.addColorStop(1, 'rgba(60,60,60,0)'); g.fillStyle = gr; g.fillRect(x, y, 2 + Math.random() * 4, l); }
  }, { data: true });
  // škridla: rady zaoblených škridiel s tieňom pod každým radom
  CITY_TEX.roof = canvasTex(512, (g, s) => {
    g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, s, s);
    const rows = 12, cols = 14, rh = s / rows, cw = s / cols;
    for (let r = 0; r < rows; r++) for (let c = -1; c <= cols; c++) {
      const x = (c + (r % 2) * 0.5) * cw, y = r * rh, v = 0.82 + Math.random() * 0.3;
      const gr = g.createLinearGradient(x, 0, x + cw, 0);
      gr.addColorStop(0, `rgb(${120 * v},${120 * v},${120 * v})`); gr.addColorStop(0.45, `rgb(${215 * v},${215 * v},${215 * v})`); gr.addColorStop(1, `rgb(${105 * v},${105 * v},${105 * v})`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(x + 1, y); g.lineTo(x + cw - 1, y); g.lineTo(x + cw - 1, y + rh * 0.8); g.quadraticCurveTo(x + cw / 2, y + rh * 1.08, x + 1, y + rh * 0.8); g.closePath(); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(x + 1, y + rh * 0.86, cw - 2, rh * 0.14);
    }
  }, { data: true });
  // betónová dlažba chodníka
  CITY_TEX.paving = canvasTex(512, (g, s) => {
    g.fillStyle = '#7d7973'; g.fillRect(0, 0, s, s);
    const n = 8, w = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = 172 + Math.random() * 26; g.fillStyle = `rgb(${v},${v - 3},${v - 9})`; g.fillRect(x * w + 2, y * w + 2, w - 4, w - 4);
      for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},${Math.random() * 0.06})`; g.fillRect(x * w + Math.random() * w, y * w + Math.random() * w, 2, 2); }
      const gr = g.createLinearGradient(x * w, y * w, x * w + w, y * w + w); gr.addColorStop(0, 'rgba(255,255,255,0.05)'); gr.addColorStop(1, 'rgba(0,0,0,0.07)'); g.fillStyle = gr; g.fillRect(x * w + 2, y * w + 2, w - 4, w - 4);
    }
  });
  // praskliny asfaltu (biela = prasklina)
  CITY_TEX.crack = canvasTex(512, (g, s) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, s, s); g.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      let x = Math.random() * s, y = Math.random() * s, a = Math.random() * 6.28;
      const n = 20 + Math.random() * 50;
      g.strokeStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.4})`; g.lineWidth = 1 + Math.random() * 1.6;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < n; k++) { a += (Math.random() - 0.5) * 0.9; x += Math.cos(a) * 4; y += Math.sin(a) * 4; g.lineTo(x, y); if (Math.random() < 0.06) { g.stroke(); g.lineWidth *= 0.7; g.beginPath(); g.moveTo(x, y); a += (Math.random() - 0.5) * 2; } }
      g.stroke();
    }
  }, { data: true });
  CITY_TEX.pool = canvasTex(128, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); }, { repeat: false });
  return CITY_TEX;
}
const CITY_UNI = { uNight: { value: 0 }, uWet: { value: 0 }, uTime: { value: 0 }, uWind: { value: 0.35 } };
// statická geometria: po nahratí do GPU uvoľniť kópiu v pamäti RAM
function freeAfterUpload(geo) { for (const k in geo.attributes) geo.attributes[k].onUpload(function () { this.array = null; }); if (geo.index) geo.index.onUpload(function () { this.array = null; }); return geo; }
const _rp0 = [0, 0, 0], _rp1 = [0, 0, 0], _rlo = [0, 0, 0], _rhi = [0, 0, 0];
// zbierač geometrie budov jednej dlaždice
class BGeo {
  constructor() { this.bl = []; this.bm = 0; this.p = []; this.n = []; this.c = []; this.d = []; this.idx = []; this.trim = []; this.balconies = []; this.vc = 0; this.acc = 0; this.wl = 0; this.wh = 0; this.dr = []; this.d0 = -1; this.ds = 0; this.ao = []; }
  v(x, y, z, nx, ny, nz, col, kind, bid, u) {
    this.p.push(x, y, z); this.n.push(Math.round(nx * 127), Math.round(ny * 127), Math.round(nz * 127));
    this.c.push((col >> 16) & 255, (col >> 8) & 255, col & 255, kind * 40 + (kind === 0 || kind === 6 ? this.acc : 0)); this.d.push(bid, u, this.wl, this.wh); this.dr.push(this.d0, this.ds); this.bl.push(this.bm);
    return this.vc++;
  }
  // konvexný mnohouholník s požadovaným smerom normály (body [x, y, z, u])
  face(pts, want, col, kind, bid) {
    const a = pts[0], b = pts[1], c = pts[2];
    let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
    let ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    let nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    let flip = false;
    if (nx * want[0] + ny * want[1] + nz * want[2] < 0) { nx = -nx; ny = -ny; nz = -nz; flip = true; }
    const base = this.vc;
    for (const q of pts) this.v(q[0], q[1], q[2], nx, ny, nz, col, kind, bid, q[3] || 0);
    // Jeden indexový buffer pre tri úrovne. Pôdorys, strecha a veže sú vždy vpredu.
    const dest = this.fine ? this.trim : kind === 6 ? this.balconies : this.idx;
    for (let k = 1; k < pts.length - 1; k++) {
      if (flip) dest.push(base, base + k + 1, base + k);
      else dest.push(base, base + k, base + k + 1);
    }
  }
  box(x, z, sx, sy, sz, y0, c, s, col, bid, kS = K_PLAIN, kT = K_ROOF) {
    const hx = sx / 2, hz = sz / 2, y1 = y0 + sy;
    const P = (lx, lz, y) => [x + lx * c - lz * s, y, z + lx * s + lz * c, 0];
    const corners = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]];
    for (let k = 0; k < 4; k++) {
      const [ax, az] = corners[k], [bx, bz] = corners[(k + 1) % 4];
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      this.face([P(ax, az, y0), P(bx, bz, y0), P(bx, bz, y1), P(ax, az, y1)], [mx * c - mz * s, 0, mx * s + mz * c], col, kS, bid);
    }
    this.face([P(-hx, -hz, y1), P(hx, -hz, y1), P(hx, hz, y1), P(-hx, hz, y1)], [0, 1, 0], col, kT, bid);
  }
  mesh(mat, depthMat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.n), 3, true));
    g.setAttribute('bcol', new THREE.BufferAttribute(new Uint8Array(this.c), 4, true));
    g.setAttribute('bdat', new THREE.Float32BufferAttribute(this.d, 4));
    g.setAttribute('bdoor', new THREE.Float32BufferAttribute(this.dr, 2));
    g.setAttribute('bbal', new THREE.Float32BufferAttribute(this.bl, 1));
    const far=this.idx.length, mid=far+this.balconies.length;
    const Index=this.vc>65535 ? Uint32Array : Uint16Array;
    const indices=new Index(mid+this.trim.length);
    indices.set(this.idx);
    indices.set(this.balconies,far);
    indices.set(this.trim,mid);
    g.setIndex(new THREE.BufferAttribute(indices,1));
    g.userData.lodCounts=[indices.length,mid,far];
    g.computeBoundingBox();
    g.computeBoundingSphere();
    freeAfterUpload(g);
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; m.customDepthMaterial = depthMat;
    return m;
  }
}

class City {
  constructor(base) {
    this.base = base;
    this.tile = 600; this.cell = 40;
    if (City.deferBuild) return; // stavba po krokoch (buildAsync) – načítavacia obrazovka priebežne ukazuje percentá
    for (const _ of this.buildGen()); // eslint-disable-line no-unused-vars
  }
  // stavba mesta po krokoch: [podiel 0–1, popis]
  *buildGen() {
    const g = this.base.group;
    this.buildMaterials();
    yield [0.02, 'Mesto – cesty'];
    yield* this.buildRoadsGen(g);
    yield [0.36, 'Mesto – parky a voda'];
    this.pools = centrePools(this,g);
    auparkIsland(this,g);
    this.buildPolys(g);
    yield [0.40, 'Mesto – budovy'];
    yield* this.buildBuildingsGen(g);
    yield [0.93, 'Mesto – stromy'];
    this.buildTrees(g);
    yield [0.95, 'Mesto – pouličné lampy'];
    this.buildStreetDecor(g);
    yield [0.98, 'Mesto – hranica mapy'];
    this.buildBorder(g);
    this.chunks = [];
    this.poolT = 0; this.lastPoolPos = new THREE.Vector2(1e9, 1e9);
    yield [1, 'Mesto hotové'];
  }
  async buildAsync(prog, p0, p1) {
    let t0 = performance.now();
    for (const [f, label] of this.buildGen()) {
      if (performance.now() - t0 > 24 || f >= 1) { await prog(p0 + (p1 - p0) * f, label); t0 = performance.now(); }
    }
  }
  buildMaterials() {
    const flat = (o) => { const m = new THREE.MeshLambertMaterial(Object.assign({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }, o)); return m; };
    this.mats = {
      asphalt: MAT.asphaltS || flat({ color: 0x55575a }),
      paving: MAT.concreteS || flat({ color: 0xc8c4bc }),
      walk: streetFinish(new THREE.MeshStandardMaterial({map:TEX.concrete, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-.5, polygonOffsetUnits:-.5}),'walk'),
      cobble: flat({ map: cityTextures().paving, color: 0xd6d0c6 }),
      path: streetFinish(new THREE.MeshStandardMaterial({map:TEX.concrete, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-.5, polygonOffsetUnits:-.5}),'path'),
      curb: new THREE.MeshLambertMaterial({ color: 0xc9c5bd, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
      curbV: new THREE.MeshLambertMaterial({ color: 0xa9a59e }),
      road: this.roadMaterial(),
      dirt: flat({ color: 0x9a8668 }),
      rail: flat({ color: 0x5a524a }),
      water: new THREE.MeshStandardMaterial({ color: 0x3e646c, roughness: 0.1, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
      green: flat({ map: (() => { const t = TEX.grass.clone(); t.repeat.set(1, 1); t.needsUpdate = true; return t; })(), color: 0xf2f2e6 }),
      mark: new THREE.MeshLambertMaterial({ color: 0xf0f0ea, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }),
      rail2: new THREE.MeshLambertMaterial({ color: 0x8c9196, side: THREE.DoubleSide }),
      vegW: (() => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }); m.onBeforeCompile = (sh) => { sh.uniforms.uTime = CITY_UNI.uTime; sh.uniforms.uWind = CITY_UNI.uWind;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n vec3 ip = instanceMatrix[3].xyz;\n#else\n vec3 ip = vec3(0.0);\n#endif\n float hh = max(position.y - 1.2, 0.0); float sw = (sin(uTime * 1.6 + ip.x * 0.31 + ip.z * 0.17) + 0.4 * sin(uTime * 3.7 + ip.z * 0.5)) * uWind * hh * 0.035; transformed.x += sw; transformed.z += sw * 0.6;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.04;'); }; return m; })(),
      veg: (() => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }); m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.04;'); }; return m; })(),
    };
    for (const kind of ['curb','curbV','mark']) streetEdges(this.mats[kind],kind);
  }
  roadMaterial() {
    const m = (MAT.asphaltS || MAT.asphalt).clone();
    m.envMap = cityReflection(); m.envMapIntensity = .22;
    return streetFinish(m,'asphalt');
  }
  key(x, z, s) { return (Math.floor(x / s) + 2000) * 5000 + (Math.floor(z / s) + 2000); }
  // ------------------------------------------------ ulice
  buildRoads(group) {
    const r = decodeI16(PDATA.r);
    this.lines = []; // {cls, name, flags, pts:[x,z,...]} absolútne súradnice
    for (let i = 0; i < r.length;) {
      const cls = r[i], name = r[i + 1], flags = r[i + 2], n = r[i + 3]; i += 4;
      const pts = new Float32Array(n * 2);
      for (let k = 0; k < n * 2; k++) pts[k] = r[i + k] / 2;
      i += n * 2;
      this.lines.push({ cls, name: PDATA.names[name] || '', flags, pts });
    }
    const buf = {};
    const B = (m, y) => buf[m + y] || (buf[m + y] = { m, y, pos: [], uv: [], rd: [], al: m === 'walk' || m === 'cobble' || m === 'path' });
    // pás pozdĺž čiary (s predĺžením na koncoch, aby zakryl medzery v zákrutách); rd = (naprieč, pozdĺž, polšírka)
    const strip = (b, x1, z1, x2, z2, hw, ext, uvs = 8, a1 = 0, a2 = 0) => {
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz); if (len < 0.01) return;
      const ux = dx / len, uz = dz / len, nx = -uz * hw, nz = ux * hw;
      x1 -= ux * ext; z1 -= uz * ext; x2 += ux * ext; z2 += uz * ext;
      const q = [x1 + nx, z1 + nz, x1 - nx, z1 - nz, x2 + nx, z2 + nz, x2 - nx, z2 - nz];
      const up = (q[5] - q[1]) * (q[2] - q[0]) - (q[4] - q[0]) * (q[3] - q[1]) > 0; // predná strana hore
      for (const j of (up ? [0, 4, 2, 2, 4, 6] : [0, 2, 4, 2, 6, 4])) { b.pos.push(q[j], b.y, q[j + 1]); if (b.al) b.uv.push((j < 4 ? a1 - ext : a2 + ext) / uvs, (j === 0 || j === 4 ? hw : -hw) / uvs); else b.uv.push(q[j] / uvs, q[j + 1] / uvs); if (b.rd) b.rd.push(j === 0 || j === 4 ? hw : -hw, j < 4 ? a1 - ext : a2 + ext, hw); }
    };
    // križovatky: chodníky a obrubníky končia pred nimi (nepretínajú cesty)
    const nk = (x, z) => Math.round(x) + ',' + Math.round(z), nDeg = new Map(), nHW = new Map();
    for (const L of this.lines) { if (!(L.cls >= 1 && L.cls <= 7)) continue; const p = L.pts, n = p.length / 2, hw = ROAD_CLS[L.cls].w / 2;
      for (const j of [0, n - 1]) { const k = nk(p[j * 2], p[j * 2 + 1]); nDeg.set(k, (nDeg.get(k) || 0) + 1); nHW.set(k, Math.max(nHW.get(k) || 0, hw)); } }
    const trim = (L, end) => { const p = L.pts, n = p.length / 2, j = end ? n - 1 : 0, k = nk(p[j * 2], p[j * 2 + 1]); return (nDeg.get(k) || 0) >= 3 ? nHW.get(k) + 3.0 : 0; };
    const marks = { pos: [], uv: [], m: 'mark', y: 0 }, curbs = { pos: [], uv: [], m: 'curb', y: 0 };
    const vert = { pos: [], nrm: [] };
    const vquad = (x1, z1, x2, z2, y0, y1, nx, nz) => { vert.pos.push(x1, y0, z1, x2, y0, z2, x2, y1, z2, x1, y0, z1, x2, y1, z2, x1, y1, z1); for (let r = 0; r < 6; r++) vert.nrm.push(nx, 0, nz);
      // poradie vrcholov podľa normály
      const ex = x2 - x1, ez = z2 - z1; if (-ez * nx + ex * nz < 0) { const P = vert.pos, o = P.length - 18; for (const [a, b] of [[1, 2], [4, 5]]) for (let c = 0; c < 3; c++) { const t = P[o + a * 3 + c]; P[o + a * 3 + c] = P[o + b * 3 + c]; P[o + b * 3 + c] = t; } } };
    const rails = [];
    const WALK_H = 0.08, WALK_W = 2.6;
    for (const L of this.lines) {
      const c = ROAD_CLS[L.cls]; if (!c) continue;
      const p = L.pts, hw = c.w / 2;
      if (c.m === 'zebra') {
        // priechod pre chodcov – biele pruhy pozdĺž smeru jazdy
        for (let k = 0; k < p.length - 2; k += 2) {
          const x1 = p[k], z1 = p[k + 1], dx = p[k + 2] - x1, dz = p[k + 3] - z1, len = Math.hypot(dx, dz); if (len < 0.5) continue;
          const ux = dx / len, uz = dz / len;
          marks.y = 0.052;
          for (let t = 0.4; t < len - 0.2; t += 1.0) { const cx = x1 + ux * t, cz = z1 + uz * t; strip(marks, cx - uz * 1.6, cz + ux * 1.6, cx + uz * 1.6, cz - ux * 1.6, 0.25, 0); }
        }
        continue;
      }
      const b = B(c.m, c.y);
      const walk = (L.flags & 1) && L.cls >= 2 && L.cls <= 6 ? B('walk', c.y + WALK_H) : null;
      let total = 0; for (let k = 0; k < p.length - 2; k += 2) total += Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]);
      const t0 = walk ? trim(L, 0) : 0, t1 = walk ? total - trim(L, 1) : 0;
      let acc = 0;
      for (let k = 0; k < p.length - 2; k += 2) {
        const x1 = p[k], z1 = p[k + 1], x2 = p[k + 2], z2 = p[k + 3];
        const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz); if (len < 0.01) continue;
        const ux = dx / len, uz = dz / len;
        strip(b, x1, z1, x2, z2, hw, Math.min(hw, 3), b.al ? 3 : 8, acc, acc + len);
        // zvýšený chodník s obrubníkom na oboch stranách (orezaný pri križovatkách)
        if (walk) {
          const sA = Math.max(acc, t0), sB = Math.min(acc + len, t1);
          if (sB - sA > 0.3) {
            const ax = x1 + ux * (sA - acc), az = z1 + uz * (sA - acc), bx = x1 + ux * (sB - acc), bz = z1 + uz * (sB - acc);
            for (const sg of [-1, 1]) {
              const nx = -uz * sg, nz = ux * sg, oc = hw + WALK_W / 2;
              strip(walk, ax + nx * oc, az + nz * oc, bx + nx * oc, bz + nz * oc, WALK_W / 2, 0.5, 3, sA, sB);
              curbs.y = c.y + WALK_H + 0.003; strip(curbs, ax + nx * (hw + 0.12), az + nz * (hw + 0.12), bx + nx * (hw + 0.12), bz + nz * (hw + 0.12), 0.13, 0.5);
              vquad(ax + nx * hw, az + nz * hw, bx + nx * hw, bz + nz * hw, c.y - 0.02, c.y + WALK_H, -nx, -nz);
              vquad(ax + nx * (hw + WALK_W), az + nz * (hw + WALK_W), bx + nx * (hw + WALK_W), bz + nz * (hw + WALK_W), 0, c.y + WALK_H, nx, nz);
            }
          }
        }
        // vodorovné značenie
        if (L.cls <= 4 && !(L.flags & 4)) {
          marks.y = c.y + 0.004;
          const lanes = L.cls === 1 ? [-hw / 2, hw / 2] : [0];
          for (const off of lanes) {
            for (let t = ((3 - acc) % 9 + 9) % 9; t < len; t += 9) {
              const t2 = Math.min(len, t + 3), ox = -uz * off, oz = ux * off;
              strip(marks, x1 + ux * t + ox, z1 + uz * t + oz, x1 + ux * t2 + ox, z1 + uz * t2 + oz, 0.08, 0);
            }
          }
          if (L.cls <= 3) for (const sg of [-1, 1]) { const off = sg * (hw - 0.45), ox = -uz * off, oz = ux * off; strip(marks, x1 + ox, z1 + oz, x2 + ox, z2 + oz, 0.07, 0); }
          if (L.cls === 1) strip(marks, x1, z1, x2, z2, 0.12, 0);
        }
        // zábradlie na mostoch
        if ((L.flags & 2) && L.cls <= 9) for (const sg of [-1, 1]) {
          const ox = -uz * (hw + 0.15) * sg, oz = ux * (hw + 0.15) * sg;
          rails.push(x1 + ox, z1 + oz, x2 + ox, z2 + oz);
        }
        acc += len;
      }
    }
    for (const key in buf) {
      const b = buf[key]; if (!b.pos.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(b.pos.length).map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
      geo.setAttribute('rd', new THREE.Float32BufferAttribute(b.rd, 3));
      freeAfterUpload(geo);
      const m = new THREE.Mesh(geo, b.m === 'asphalt' ? this.mats.road : this.mats[b.m]); m.receiveShadow = true; group.add(m);
    }
    for (const mk of [curbs]) if (mk.pos.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(mk.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(mk.pos.length).map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
      freeAfterUpload(geo);
      const m = new THREE.Mesh(geo, this.mats[mk.m]); m.receiveShadow = true; group.add(m);
    }
    if (vert.pos.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(vert.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(vert.nrm, 3));
      freeAfterUpload(geo);
      const m = new THREE.Mesh(geo, this.mats.curbV); m.receiveShadow = true; group.add(m);
    }
    if (marks.pos.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(marks.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(marks.pos.length).map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
      group.add(new THREE.Mesh(geo, this.mats.mark));
    }
    if (rails.length) {
      const pos = [];
      for (let i = 0; i < rails.length; i += 4) {
        const x1 = rails[i], z1 = rails[i + 1], x2 = rails[i + 2], z2 = rails[i + 3];
        for (const [ya, yb] of [[0.95, 1.1], [0.45, 0.55]]) pos.push(x1, ya, z1, x2, ya, z2, x2, yb, z2, x1, ya, z1, x2, yb, z2, x1, yb, z1);
        const len = Math.hypot(x2 - x1, z2 - z1);
        for (let t = 0; t < len; t += 2.5) { const x = x1 + (x2 - x1) * t / len, z = z1 + (z2 - z1) * t / len; pos.push(x - 0.04, 0, z, x + 0.04, 0, z, x + 0.04, 1.1, z, x - 0.04, 0, z, x + 0.04, 1.1, z, x - 0.04, 1.1, z); }
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
      group.add(new THREE.Mesh(geo, this.mats.rail2));
    }
    // mriežka cestných úsečiek (mená ulíc, premávka, chodci, navigácia)
    this.rgrid = new Map();
    this.lines.forEach((L, li) => {
      const p = L.pts;
      const add = (x, z) => { const key = this.key(x, z, 100); let a = this.rgrid.get(key); if (!a) this.rgrid.set(key, a = []); if (a[a.length - 1] !== li) a.push(li); };
      for (let k = 0; k < p.length; k += 2) {
        add(p[k], p[k + 1]);
        if (k + 3 < p.length) { const L2 = Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]), n = Math.floor(L2 / 40); for (let j = 1; j <= n; j++) add(p[k] + (p[k + 2] - p[k]) * j / (n + 1), p[k + 1] + (p[k + 3] - p[k + 1]) * j / (n + 1)); }
      }
    });
  }
  // najbližší bod na ceste danej triedy (pre navigáciu, parkovanie, záhrady)
  nearestRoad(ax, az, maxCls = 7, minCls = 1, R = 300) {
    let best = null, bd = R * R;
    const seen = new Set();
    for (let rr = 0; rr <= R + 100; rr += 100) {
      for (let ox = -rr; ox <= rr; ox += 100) for (let oz = -rr; oz <= rr; oz += 100) {
        if (Math.max(Math.abs(ox), Math.abs(oz)) !== rr) continue;
        const a = this.rgrid.get(this.key(ax + ox, az + oz, 100)); if (!a) continue;
        for (const li of a) {
          if (seen.has(li)) continue; seen.add(li);
          const L = this.lines[li]; if (L.cls < minCls || L.cls > maxCls) continue;
          const p = L.pts;
          for (let k = 0; k < p.length - 2; k += 2) {
            const x1 = p[k], z1 = p[k + 1], dx = p[k + 2] - x1, dz = p[k + 3] - z1, l2 = dx * dx + dz * dz || 1;
            const t = clamp(((ax - x1) * dx + (az - z1) * dz) / l2, 0, 1);
            const d = (x1 + dx * t - ax) ** 2 + (z1 + dz * t - az) ** 2;
            if (d < bd) { bd = d; best = { li, seg: k >> 1, t, x: x1 + dx * t, z: z1 + dz * t, d: Math.sqrt(d) }; }
          }
        }
      }
      if (best && best.d < rr) break;
    }
    return best;
  }
  // ------------------------------------------------ voda a zeleň
  buildPolys(group) {
    const make = (list, mat, y) => {
      const geos = [];
      for (const rings of list) {
        const toV = (arr) => { const v = []; for (let i = 0; i < arr.length; i += 2) v.push(new THREE.Vector2(arr[i], -arr[i + 1])); return v; };
        const sh = new THREE.Shape(toV(rings[0]));
        for (let h = 1; h < rings.length; h++) sh.holes.push(new THREE.Path(toV(rings[h])));
        const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2);
        const pos = g.attributes.position, uv = g.attributes.uv;
        const yy = this.pools.basins.has(rings) ? .34 : mat === this.mats.water ? y + TERR.waterLevel(rings[0]) : y;
        for (let i = 0; i < pos.count; i++) { pos.setY(i, yy); uv.setXY(i, pos.getX(i) / 24, pos.getZ(i) / 24); }
        geos.push(g.index ? g.toNonIndexed() : g);
      }
      if (!geos.length) return;
      // dlaždice 512 m (orezávanie a dohľad po častiach namiesto jedného objektu pre celé mesto)
      this.roadTiles = this.roadTiles || [];
      const all = mergeGeometries(geos); for (const g of geos) g.dispose();
      for (const g of splitGeoTiles(all, 1024)) { const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.userData.rk = 'far'; group.add(m); this.roadTiles.push(m); }
      all.dispose();
    };
    make(PDATA.green, this.mats.green, 0.012);
    make(PDATA.water, this.mats.water, 0.02);
  }
  // ------------------------------------------------ stromy (z dát + záhrady pri domoch)
  buildTrees(group) {
    // stromy z mapových dát (parky, lesy) + v záhradách domov; geometriu vytvorí modul pozemkov (druhy stromov)
    const t = decodeI16(PDATA.trees);
    this.vegItems = []; this.treeTiles = [];
    const pick = (r, table) => { let acc = 0; for (const [sp, w] of table) { acc += w; if (r < acc) return sp; } return table[0][0]; };
    const WILD = [['spruce', 0.25], ['pine', 0.12], ['round', 0.25], ['maple', 0.15], ['birch', 0.1], ['lime', 0.08], ['poplar', 0.05]];
    const GARDEN = [['fruit', 0.4], ['birch', 0.12], ['spruce', 0.2], ['round', 0.18], ['maple', 0.1]];
    for (let i = 0; i < t.length; i += 2) if(!inBaseAbs(t[i]/2,t[i+1]/2)) this.vegItems.push(t[i] / 2, t[i + 1] / 2, pick(hash01(i, 77), WILD), 0.85 + hash01(i, 78) * 0.6);
    for (let i = 0; i < this.n; i++) {
      if (inBaseAbs(this.bx[i],this.bz[i]) || this.cls[i] !== 0 || hash01(i, 9) > 0.5) continue;
      const c = Math.cos(this.ba[i]), s = Math.sin(this.ba[i]), sg = hash01(i, 3) < 0.5 ? -1 : 1;
      const lz = sg * (this.bd[i] / 2 + 3.5 + hash01(i, 4) * 3), lx = (hash01(i, 5) - 0.5) * this.bw[i];
      const x = this.bx[i] + lx * c - lz * s, z = this.bz[i] + lx * s + lz * c;
      if (this.occupied(x, z, 2.5)) continue;
      const rd = this.nearestRoad(x, z, 9, 1, 15); if (rd && rd.d < ROAD_CLS[this.lines[rd.li].cls].w / 2 + 3.5) continue;
      this.vegItems.push(x, z, pick(hash01(i, 79), GARDEN), 0.7 + hash01(i, 80) * 0.45);
    }
  }
  // ------------------------------------------------ pouličné lampy
  buildStreetDecor(group) {
    const pole = new THREE.CylinderGeometry(0.07, 0.1, 6.5, 5).translate(0, 3.25, 0);
    const arm = new THREE.BoxGeometry(0.08, 0.08, 1.6).translate(0, 6.4, 0.75);
    const head = new THREE.BoxGeometry(0.32, 0.14, 0.6).translate(0, 6.33, 1.45);
    const geo = mergeGeometries([colorize(pole.toNonIndexed(), 0x55595e), colorize(arm.toNonIndexed(), 0x55595e), colorize(head.toNonIndexed(), 0x3c3f42)]);
    const tiles = new Map();
    const mapped=[];
    const lamp=(x,z,rot)=>{
      const key=this.key(x,z,this.tile);
      if(!tiles.has(key))tiles.set(key,[]);
      tiles.get(key).push(x,z,rot);
    };
    // Skutočné stĺpy pri uliciach majú prednosť pred dopočítanou alejou.
    const ip=PDATA.ip;
    for(let k=0;k<ip.length;k+=4) {
      if(ip[k]!==INF.LAMP)continue;
      const x=ip[k+1]/2,z=ip[k+2]/2,rd=this.nearestRoad(x,z,8,1,13);
      if (!rd || !centreStreet(this.lines[rd.li]) || rd.d<ROAD_CLS[this.lines[rd.li].cls].w/2+.1)continue;
      lamp(x,z,Math.atan2(rd.x-x,rd.z-z));
      mapped.push([x,z]);
    }
    for (const L of this.lines) {
      if (!((L.cls >= 2 && L.cls <= 6) || L.cls === 8) || (L.flags & 4)) continue;
      const p = L.pts, hw = ROAD_CLS[L.cls].w / 2, gap = L.cls === 8 ? 24 : (L.flags & 1) ? 32 : 40;
      const LI = this.lines.indexOf(L);
      let next = 10, acc = 0, side = 1;
      for (let k = 0; k < p.length - 2; k += 2) {
        const x1 = p[k], z1 = p[k + 1], dx = p[k + 2] - x1, dz = p[k + 3] - z1, len = Math.hypot(dx, dz); if (len < 0.01) continue;
        const ux = dx / len, uz = dz / len;
        while (next < acc + len) {
          const t = next - acc, nx = -uz * side, nz = ux * side;
          const x = x1 + ux * t + nx * (hw + 1.5), z = z1 + uz * t + nz * (hw + 1.5);
          // rameno (lokálne +z) smeruje k ceste, teda proti normále
          const rr = this.nearestRoad(x, z, 12, 1, 30), onRd = rr && rr.li !== LI && rr.d < ROAD_CLS[this.lines[rr.li].cls].w / 2 + 0.35; // nie na inej vozovke (križovatky)
          if (!onRd && !this.occupied(x,z,.8) && !mapped.some(([X,Z])=>Math.hypot(X-x,Z-z)<9))
            lamp(x,z,Math.atan2(-nx,-nz));
          next += gap; side = -side;
        }
        acc += len;
      }
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    const mat = this.mats.veg;
    this.lampTiles = [];
    for (const [, a] of tiles) {
      const im = new THREE.InstancedMesh(geo, mat, a.length / 3);
      for (let i = 0, c = 0; i < a.length; i += 3, c++) { m4.compose(p.set(a[i], 0, a[i + 1]), q.setFromAxisAngle(UP, a[i + 2]), s); im.setMatrixAt(c, m4); }
      im.computeBoundingSphere(); group.add(im); this.lampTiles.push(im);
      // body svetla (hlava lampy ~1.45 m od stĺpa smerom k ceste)
      const heads = [];
      for (let i = 0; i < a.length; i += 3) { const r = a[i + 2]; heads.push(a[i] + Math.sin(r) * 1.45, a[i + 1] + Math.cos(r) * 1.45); }
      im.userData.heads = heads;
    }
  }
  // ------------------------------------------------ budovy: skutočné pôdorysy, strechy, detaily
  buildBuildings(group) { for (const _ of this.buildBuildingsGen(group)); } // eslint-disable-line no-unused-vars
  *buildBuildingsGen(group) {
    const d = decodeI16(PDATA.b), n = PDATA.nb;
    this.n = n;
    const F = () => new Float32Array(n);
    this.bx = F(); this.bz = F(); this.bw = F(); this.bd = F(); this.ba = F(); this.bh = F(); this.rh = F(); this.colH = F(); this.cls = new Uint8Array(n); this.roof = new Uint8Array(n);
    this.fcolA = new Uint32Array(n);
    this.hp = F(); this.maxHp = F(); this.state = new Uint8Array(n); this.curH = F(); this.colT = F(); this.burn = F();
    this.ringOff = new Int32Array(n); this.ringN = new Uint8Array(n); this.bdata = d;
    const fcA = new Int32Array(n), rcA = new Int32Array(n);
    const tiles = new Map();
    let o = 0;
    for (let i = 0; i < n; i++) {
      this.bx[i] = d[o] / 2; this.bz[i] = d[o + 1] / 2; this.bw[i] = Math.max(2, d[o + 2] / 10); this.bd[i] = Math.max(2, d[o + 3] / 10);
      const newPad=FIELD_REHOUSING.get(i);
      if(newPad){ this.bx[i]=newPad[0]; this.bz[i]=newPad[1]; }
      this.ba[i] = d[o + 4] / 1000; this.bh[i] = Math.max(2.4, d[o + 5] / 10); this.cls[i] = d[o + 6]; this.roof[i] = d[o + 7];
      const fc = d[o + 8], rc = d[o + 9], nr = d[o + 10]; o += 11;
      this.ringOff[i] = o; this.ringN[i] = nr;
      for (let r = 0; r < nr; r++) { const m = d[o]; o += 1 + m * 2; }
      if(i===4541||i===6339){this.bh[i]=i===4541?14:12.5;this.roof[i]=0;}
      // Pod nízkym priečelím kina je v dátach jediný spoločný pôdorys.
      // Výškové členenie sály modelujeme samostatne vo fontanaDetail.
      if(i===CENTRE.cinema)this.bh[i]=4.8;
      const roof = this.roof[i], mn = Math.min(this.bw[i], this.bd[i]);
      this.rh[i] = roof >= 1 && roof <= 4 ? Math.min(6.5, mn * (roof === 1 ? 0.42 : 0.36)) : 0;
      this.colH[i] = this.bh[i] + this.rh[i] * 0.5;
      this.maxHp[i] = this.hp[i] = clamp(Math.sqrt(this.bw[i] * this.bd[i] * this.colH[i]) * 9, 120, 1600);
      this.curH[i] = this.colH[i];
      fcA[i] = fc ? c565(fc) : 0; rcA[i] = rc ? c565(rc) : 0;
      const k = this.key(this.bx[i], this.bz[i], 256);
      let a = tiles.get(k); if (!a) tiles.set(k, a = []); a.push(i);
    }
    this._fc = fcA; this._rc = rcA;
    // časti budov (building:part) – skupina = jedna skutočná budova
    this.grp = new Int32Array(n).fill(-1);
    const bpp = PDATA.bpp || [];
    for (let k = 0; k + 2 < bpp.length; k += 3) { this.grp[bpp[k]] = bpp[k + 2]; if (bpp[k + 1] >= 0) this.grp[bpp[k + 1]] = bpp[k + 2]; }
    // stavová textúra: R = výška (zrútenie), G = začadenie, B = sutiny
    const SW = 256, SH = Math.ceil(n / SW);
    this.stateData = new Uint8Array(SW * SH * 4);
    for (let i = 0; i < n; i++) this.stateData[i * 4] = 255;
    this.stateTex = new THREE.DataTexture(this.stateData, SW, SH, THREE.RGBAFormat);
    // štýl budovy pre shader (098p_facade.js: facStyle): R = typ A..G, G = vek, B = šambrána, A = zateplenie
    this.styleData = new Uint8Array(SW * SH * 4);
    { const TY = { A: 1, B: 2, C: 3, D: 4, F: 5, G: 6 };
      for (let i = 0; i < n; i++) { const st = facStyle(this, i); this.styleData[i * 4] = TY[st.type] || 6; this.styleData[i * 4 + 1] = Math.round(st.age * 255); this.styleData[i * 4 + 2] = st.trim; this.styleData[i * 4 + 3] = st.insulated ? 255 : 0; } }
    this.styleTex = new THREE.DataTexture(this.styleData, SW, SH, THREE.RGBAFormat); this.styleTex.magFilter = this.styleTex.minFilter = THREE.NearestFilter; this.styleTex.needsUpdate = true;
    this.stateTex.magFilter = this.stateTex.minFilter = THREE.NearestFilter; this.stateTex.needsUpdate = true;
    // výška päty budovy podľa terénu (kopce mimo mesta; v meste 0)
    this.baseY = new Float32Array(n); const bd = new Float32Array(SW * SH);
    if (typeof TERR !== 'undefined' && TERR.ready) for (let i = 0; i < n; i++) {
      const c = Math.cos(this.ba[i]), s = Math.sin(this.ba[i]), hw = this.bw[i] / 2, hd = this.bd[i] / 2; let m = TERR.h(this.bx[i], this.bz[i]);
      for (const [lx, lz] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) m = Math.min(m, TERR.h(this.bx[i] + lx * c - lz * s, this.bz[i] + lx * s + lz * c));
      this.baseY[i] = bd[i] = Math.abs(m) < 0.05 ? 0 : m;
    }
    this.baseTex = new THREE.DataTexture(bd, SW, SH, THREE.RedFormat, THREE.FloatType); this.baseTex.magFilter = this.baseTex.minFilter = THREE.NearestFilter; this.baseTex.needsUpdate = true;
    const T = cityTextures();
    const uni = this.buildUni = { uStyle: { value: this.styleTex }, uState: { value: this.stateTex }, uBaseT: { value: this.baseTex }, uStateH: { value: SH }, uPlaster: { value: T.plaster }, uRoofT: { value: T.roof }, uBrick: { value:T.plaster }, uPeel: { value:T.plaster }, uWallT: { value: T.plaster }, uWallN: { value: T.plaster }, uWallNOn: { value: 0 }, uFlatT: { value: T.plaster }, uPbr: { value: 0 } };
    const vtx = (sh) => {
      sh.uniforms.uState = uni.uState; sh.uniforms.uStateH = uni.uStateH; sh.uniforms.uBaseT = uni.uBaseT; sh.uniforms.uStyle = uni.uStyle;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 bdat; attribute vec4 bcol; attribute vec2 bdoor; attribute float bbal; uniform sampler2D uState; uniform sampler2D uBaseT; uniform float uStateH;\nvarying float vKit; varying float vBid; varying vec3 vAbsP; varying float vBal; varying vec3 vViewA; varying vec3 vNrmO; uniform sampler2D uStyle; varying vec4 vSty;\nvarying vec4 vBCol; varying vec2 vLp; varying vec3 vSt; varying vec3 vXZ; varying vec2 vW; varying vec2 vDr;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec2 suv = vec2((mod(bdat.x, 256.0) + 0.5) / 256.0, (floor(bdat.x / 256.0) + 0.5) / uStateH);
          vec4 st = texture2D(uState, suv);
          vLp = vec2(bdat.y, position.y); vBCol = bcol; vSt = st.rgb; vXZ = vec3(position.x, position.z, normal.y); vW = bdat.zw; vDr = bdoor;
          transformed.y *= max(st.r, 0.004); transformed.y += texture2D(uBaseT, suv).r;
          vKit = st.a; vBid = bdat.x; vAbsP = transformed; vBal = bbal; vViewA = transformed - (cameraPosition - modelMatrix[3].xyz); vNrmO = normal; vSty = texture2D(uStyle, suv);`);
    };
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uLampP = FAC_U.uLampP; sh.uniforms.uLampC = FAC_U.uLampC;
      sh.uniforms.uAge=streetUniforms.uAge; sh.uniforms.uBrick=uni.uBrick; sh.uniforms.uPeel=uni.uPeel;
      vtx(sh); sh.uniforms.uWet = CITY_UNI.uWet; sh.uniforms.uPlaster = uni.uPlaster; sh.uniforms.uRoofT = uni.uRoofT; sh.uniforms.uWallT = uni.uWallT; sh.uniforms.uWallN = uni.uWallN; sh.uniforms.uWallNOn = uni.uWallNOn; sh.uniforms.uFlatT = uni.uFlatT; sh.uniforms.uPbr = uni.uPbr; sh.uniforms.uNight = CITY_UNI.uNight;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec4 vBCol; varying vec2 vLp; varying vec3 vSt; varying vec3 vXZ; varying vec2 vW; varying vec2 vDr; varying float vKit; varying float vBid; varying vec3 vAbsP; varying float vBal; varying vec3 vViewA; varying vec3 vNrmO; varying vec4 vSty; uniform sampler2D uWallN; uniform float uWallNOn; ${FAC_HASH_GLSL} ${FAC_LAMP_GLSL} uniform sampler2D uPlaster; uniform sampler2D uRoofT; uniform sampler2D uAge, uBrick, uPeel; uniform sampler2D uWallT; uniform sampler2D uFlatT; uniform float uPbr; uniform float uNight; uniform float uWet;
        float bh2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        // vyhladený obdĺžnik (bez zubatých hrán): x = vzdialenosť od stredu, y v rozsahu y0..y1
        float abox(float x, float hw, float y, float y0, float y1, float dx, float dy) { return smoothstep(hw + dx, hw - dx, abs(x)) * smoothstep(y0 - dy, y0 + dy, y) * smoothstep(y1 + dy, y1 - dy, y); }
        const vec3 SHUT[6] = vec3[6](vec3(0.2, 0.33, 0.22), vec3(0.38, 0.24, 0.14), vec3(0.85, 0.85, 0.82), vec3(0.25, 0.3, 0.38), vec3(0.45, 0.16, 0.12), vec3(0.32, 0.3, 0.28));
        const vec3 ACC[8] = vec3[8](vec3(0.0), vec3(0.89, 0.6, 0.31), vec3(0.91, 0.78, 0.35), vec3(0.61, 0.75, 0.42), vec3(0.44, 0.61, 0.78), vec3(0.79, 0.46, 0.35), vec3(0.66, 0.68, 0.69), vec3(0.37, 0.64, 0.63));`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 nightGlow = vec3(0.0); float gGlass = 0.0, gWallK = 0.0, pgl = 1.0; vec2 gWallUV = vec2(vLp.x, vLp.y);
          vec3 col = vBCol.rgb; float aa = floor(vBCol.a * 255.0 + 0.5); float kind = floor((aa + 0.5) / 40.0); int acc = int(aa - kind * 40.0);
          float y = vLp.y, u = vLp.x, L = vW.x, eave = vW.y;
          float du = max(fwidth(u), 0.002) * 0.8, dy = max(fwidth(y), 0.002) * 0.8;
          if (kind < 4.5) {
            float pn = uPbr > 0.5 ? texture2D(uWallT, vec2(u, y) / 2.4).r * 0.9 + texture2D(uPlaster, vec2(u, y) / 9.0).r * 0.12 : texture2D(uPlaster, vec2(u, y) / 4.0).r;
            col *= 0.8 + 0.3 * pn;
            col *= 1.0 - 0.1 * smoothstep(1.3, 0.2, y) * texture2D(uPlaster, vec2(u, y) / 11.0).r;
            if (L > 1.8 && eave > 2.0) {
              col *= 1.0 + 0.06 * smoothstep(eave - 0.42 - dy, eave - 0.4, y) * smoothstep(eave - 0.12 + dy, eave - 0.14, y);
              col *= 1.0 - 0.25 * smoothstep(0.05 + dy, 0.0, abs(y - eave + 0.44));
              if (kind < 0.5 && L > 5.0) { float pp = min(abs(u - 0.3), abs(u - L + 0.3)); float pipe = smoothstep(0.055 + du, 0.055 - du, pp) * step(y, eave); col = mix(col, vec3(0.42, 0.42, 0.43) * (0.85 + 0.3 * smoothstep(0.05, 0.0, pp)), pipe); }
            }
            if (acc > 0 && L > 12.0) { float band = smoothstep(1.4 + du, 1.4 - du, abs(u - L * 0.5)); col = mix(col, ACC[acc], 0.85 * max(band, smoothstep(3.0 + dy, 3.0 - dy, y))); }
            // Vzlínajúca vlhkosť, lokálne opadaná omietka a tmavé pruhy pod odkvapmi.
            float upkeep=bh2(floor(vBCol.rg*255.+.5));
            vec2 wallUV=vec2(u,y);
            vec3 erosion=texture2D(uAge,wallUV/5.6+upkeep).rgb;
            float drip=texture2D(uAge,wallUV/vec2(1.37,16.)+upkeep).r;
            float rising=1.-smoothstep(.15,2.4,y+(erosion.r-.5)*2.);
            float crack=texture2D(uAge,wallUV/12.1).b;
            float neglect=clamp(.17+upkeep*.69+.19*step(1.6,kind),0.,1.);
            float leaks=smoothstep(.55,.74,drip)*(.36+.64*smoothstep(eave-4.,eave,y));
            float loss=smoothstep(.66,.8,erosion.r*.72+.41*neglect+.23*rising+.15*leaks)*smoothstep(1.4,.25,y);
            vec3 chipped=texture2D(uPeel,wallUV/3.6+upkeep).rgb;
            vec3 brick=texture2D(uBrick,wallUV/2.95+upkeep).rgb;
            col=mix(col,vec3(.39,.37,.33),.68*(1.-smoothstep(.51,.56,y)));
            col=mix(col,mix(chipped,brick,smoothstep(.65,.94,neglect)),loss*uPbr);
            col*=1.-neglect*(.2*leaks+.23*rising+.16*crack+.12*(.5-erosion.r));
            col*=.67+.33*smoothstep(.0,.42,min(u,L-u));
          }
          if (kind < 4.5) {
            float tyB = floor(vSty.r * 255.0 + 0.5);
            if (tyB == 3.0 && L > 2.5) { // panelák: škáry panelov na úrovni podlaží a na hraniciach polí
              float jy = abs(fract(y / 3.0 + 0.5) - 0.5) * 3.0, n2 = max(1.0, floor(L / 3.0)), cw2 = L / n2, ju = abs(fract(u / cw2 + 0.5) - 0.5) * cw2;
              float joint = max(1.0 - smoothstep(0.01, 0.022 + dy, jy), 1.0 - smoothstep(0.01, 0.022 + du, ju)) * step(0.6, y);
              col *= 1.0 - 0.3 * joint * (1.0 - vSty.a * 0.85);
            }
            if (tyB == 4.0 && eave > 5.0) { // meštiansky dom: bosáž prízemia a kordónová rímsa nad ním
              float gd = abs(fract(y / 0.38 + 0.5) - 0.5) * 0.38;
              col *= 1.0 - 0.2 * (1.0 - smoothstep(0.008, 0.016 + dy, gd)) * step(0.55, y) * step(y, 2.9);
              col *= 1.0 + 0.1 * abox(0.0, 1e4, y, 2.95, 3.22, du, dy) - 0.3 * (1.0 - smoothstep(0.0, 0.06 + dy, abs(y - 2.93)));
            }
            if (vSty.a > 0.5) col = mix(col, vBCol.rgb * 0.97, 0.35); // zateplenie: hladšia, rovnomernejšia omietka
            // tagy sprejom na sokli (procedurálne čmáranice, nie skutočné nápisy)
            if (kind < 1.5 && y > 0.12 && y < 1.3) {
              float seg = floor(u / 7.0), hs = facHash(vBid, seg, 4711.0);
              if (hs < 0.33) {
                float t = u - (seg * 7.0 + 0.8 + hs * 12.0);
                if (t > 0.0 && t < 1.7) {
                  float env = smoothstep(0.0, 0.15, t) * smoothstep(1.7, 1.45, t);
                  float y1 = 0.66 + 0.2 * sin(t * 11.0 + hs * 40.0) * env + 0.05 * sin(t * 37.0 + hs * 9.0);
                  float y2 = 0.5 + 0.15 * sin(t * 8.0 + 1.3 + hs * 20.0) * env;
                  float dd2 = min(abs(y - y1), abs(y - y2) * 1.25), wv = 0.016 + 0.006 * sin(t * 50.0);
                  float tg = (1.0 - smoothstep(wv, wv + 0.012 + dy, dd2)) * env;
                  vec3 tc = hs < 0.11 ? vec3(0.04) : hs < 0.22 ? vec3(0.1, 0.16, 0.42) : vec3(0.72, 0.72, 0.76);
                  col = mix(col, tc, tg * 0.85);
                }
              }
            }
          }
          if (kind < 4.5 && kind != 3.0 && L > 1.8) {
            // okná rozložené po stene: celý počet políčok, okno v strede políčka (nikdy nie v rohu)
            float cell = kind < 0.5 ? 3.0 : kind < 1.5 ? 3.0 : 4.0;
            float n = max(1.0, floor(L / cell)), cw = L / n;
            float ci = floor(u / cw), cx = (u - (ci + 0.5) * cw);
            float fl = floor(y / 3.0), fy = y - fl * 3.0;
            float full = step((fl + 1.0) * 3.0, eave + 0.35); // len celé podlažia
            float win = 0.0, frm = 0.0, sill = 0.0, bars = 0.0, hw = 0.55, hasBal = 0.0, wy0 = 0.95;
            if (kind < 0.5 || (kind < 1.5 && fl > 0.5)) {
              hw = min(0.6, cw * 0.3);
              // balkónové dvere: v stĺpci s balkónom (maska na stene) siaha otvor takmer k podlahe
              float bmR = floor(vBal + 0.5); // maska je celé číslo – interpolácia ju môže mierne posunúť
              hasBal = (bmR > 0.5 && fl > 0.5 && ci < 21.5) ? mod(floor(bmR / exp2(ci) + 0.0001), 2.0) : 0.0;
              wy0 = hasBal > 0.5 ? 0.05 : 0.95;
              win = abox(cx, hw, fy, wy0, 2.35, du, dy); frm = abox(cx, hw + 0.08, fy, wy0 - 0.08 + hasBal * 0.08, 2.43, du, dy); sill = abox(cx, hw + 0.13, fy, 0.8, 0.88, du, dy) * (1.0 - hasBal);
              bars = (smoothstep(0.035 + du, 0.035 - du, abs(cx)) + smoothstep(0.035 + dy, 0.035 - dy, abs(fy - 1.95))) * win;
              win *= full * step(0.5, fl + step(1.0, eave)); frm *= full; sill *= full;
            } else if (kind < 1.5) {
              // výklady v prízemí obchodu
              float sn = max(1.0, floor(L / 5.0)), sw = L / sn, sx = u - (floor(u / sw) + 0.5) * sw;
              hw = sw * 0.4;
              win = abox(sx, hw, y, 0.45, 2.85, du, dy); frm = abox(sx, hw + 0.1, y, 0.35, 2.95, du, dy);
              bars = smoothstep(0.04 + du, 0.04 - du, abs(sx)) * win; cx = sx; ci = floor(u / sw);
            } else if (kind < 2.5) {
              float g6 = y - floor(y / 6.0) * 6.0;
              hw = cw * 0.42; win = abox(cx, hw, g6, 3.3, 4.9, du, dy) * step(floor(y / 6.0) * 6.0 + 5.0, eave + 0.3); frm = abox(cx, hw + 0.08, g6, 3.22, 4.98, du, dy) * step(floor(y / 6.0) * 6.0 + 5.0, eave + 0.3);
              bars = smoothstep(0.04 + du, 0.04 - du, abs(fract(cx / 1.2 + 0.5) - 0.5) * 1.2) * win; fl = floor(y / 6.0);
            } else {
              hw = 0.35; win = abox(cx, hw, y, 2.6, min(8.5, eave - 1.0), du, dy); frm = abox(cx, hw + 0.1, y, 2.5, min(8.6, eave - 0.9), du, dy);
            }
            float rnd = bh2(vec2(fl * 1.31 + 0.7, ci * 2.17 + floor(vBCol.r * 255.0 + 0.5) * 0.37));
            float wy = kind < 1.5 && fl > 0.5 || kind < 0.5 ? (fy - 0.95) / 1.4 : 0.5;
            vec3 glass = mix(vec3(0.08, 0.1, 0.13), vec3(0.36, 0.44, 0.54), clamp(wy, 0.0, 1.0) * 0.55 + rnd * 0.25);
            if (rnd > 0.8) glass = mix(glass, vec3(0.62, 0.55, 0.45), 0.4 * smoothstep(0.2, 0.0, abs(wy - 0.6) - 0.3)); // záclony
            glass *= 1.0 - 0.45 * smoothstep(2.18, 2.35, fy) * step(fy, 2.36) * step(kind, 1.5);
            glass *= 1.0 - 0.25 * smoothstep(hw - 0.14, hw, abs(cx)) * step(kind, 0.5);
            // okenice pri rodinných domoch
            if (acc >= 8 && kind < 0.5) { float sx = abs(cx) - hw - 0.1; float sh = smoothstep(-du, du, sx) * smoothstep(hw * 0.62 + du, hw * 0.62 - du, sx) * abox(0.0, 1.0, fy, 0.92, 2.38, du, dy) * full;
              vec3 sc = SHUT[clamp(acc - 8, 0, 5)] * (0.82 + 0.25 * step(0.45, fract(fy * 9.0))); col = mix(col, sc, sh); }
            // dvere – v ich okolí v prízemí nie sú okná
            float doorZone = 0.0;
            if (vDr.x >= 0.0) { float dd = vDr.y > 0.5 ? mod(u - vDr.x + vDr.y * 0.5, vDr.y) - vDr.y * 0.5 : u - vDr.x; doorZone = smoothstep(1.7, 1.5, abs(dd)) * step(y, 3.0); }
            win *= 1.0 - doorZone; frm *= 1.0 - doorZone; sill *= 1.0 - doorZone; bars *= 1.0 - doorZone;
            // okná tejto budovy kreslí 3D stavebnica (098p_facade.js): otvor sa vyreže, rám a parapet sa nekreslia
            float kitW = step(0.5, vKit) * ((kind < 0.5 || (kind < 1.5 && fl > 0.5)) ? 1.0 : 0.0);
            if (vKit > 0.5 && kind > 0.5 && kind < 1.5 && fl < 0.5) {
              // výklad obchodu: kreslí ho stavebnica, ak pole nie je pri dverách
              float sn = max(1.0, floor(L / 5.0)), sw = L / sn, ucell = (floor(u / sw) + 0.5) * sw, ddc = 99.0;
              if (vDr.x >= 0.0) ddc = vDr.y > 0.5 ? mod(ucell - vDr.x + vDr.y * 0.5, vDr.y) - vDr.y * 0.5 : ucell - vDr.x;
              if (abs(ddc) >= sw * 0.4 + 1.62) { kitW = 1.0; if (abs(cx) < hw && y > 0.45 && y < 2.85 && full > 0.5) discard; }
            }
            if (kitW > 0.5) {
              if (abs(cx) < hw && fy > wy0 && fy < 2.35 && full > 0.5 && doorZone < 0.5) discard;
              frm = 0.0; sill = 0.0; bars = 0.0; win = 0.0;
            }
            { // stekanie pod parapetom: tmavší pás v šírke okna, slabne smerom nadol
              float upk = bh2(floor(vBCol.rg * 255. + .5)), negl = clamp(.17 + upk * .69, 0., 1.);
              float below = 0.8 - fy, colW = smoothstep(hw + 0.12, hw - 0.05, abs(cx));
              float sN = 0.5 + 0.3 * sin(u * 21.0 + upk * 37.0) + 0.2 * sin(u * 53.0 + upk * 11.0); // plynulé zvislé pruhy
              float streak = colW * smoothstep(-0.02, 0.06, below) * exp(-below * 0.85) * smoothstep(0.25, 0.85, sN) * full * (1.0 - doorZone) * step(kind, 1.5);
              col *= 1.0 - streak * (0.06 + 0.2 * negl);
            }
            if (win > 0.005 && kitW < 0.5 && (kind < 0.5 || (kind < 1.5 && fl > 0.5))) {
              // hĺbka okna (paralaxa): sklo 0,2 m za stenou, inde vidno tienené ostenie
              vec3 nW = normalize(vNrmO); vec3 tW = normalize(cross(vec3(0.0, 1.0, 0.0), nW));
              float sgT = dot(dFdx(vAbsP), tW) * dFdx(u) + dot(dFdy(vAbsP), tW) * dFdy(u); tW *= sgT < 0.0 ? -1.0 : 1.0;
              vec3 Vv = normalize(vViewA); vec3 vt = vec3(dot(Vv, tW), Vv.y, dot(Vv, nW));
              float kk = 0.2 / max(-vt.z, 0.08), cx2 = cx + vt.x * kk, fy2 = fy + vt.y * kk;
              pgl = abox(cx2, hw - 0.03, fy2, wy0 + 0.03, 2.32, du, dy);
              float sideL = step(0.0, -cx2 * sign(vt.x + 1e-5));
              glass = mix(vBCol.rgb * mix(0.42, 0.62, sideL), glass, pgl);
              bars = (smoothstep(0.035 + du, 0.035 - du, abs(cx2)) + smoothstep(0.035 + dy, 0.035 - dy, abs(fy2 - 1.95))) * win * pgl;
            }
            col = mix(col, vec3(0.94, 0.94, 0.92), clamp(frm - win, 0.0, 1.0) * 0.9);
            col = mix(col, vec3(0.8, 0.79, 0.76), clamp(sill - frm, 0.0, 1.0) * 0.9);
            col = mix(col, glass, win * 0.96); gGlass = max(gGlass, win * pgl);
            col = mix(col, vec3(0.9, 0.9, 0.88), clamp(bars, 0.0, 1.0) * 0.85);
            float lit = step(${FAC_LIT.toFixed(3)}, facHash(vBid, ci + 97.0 * fl, floor(L * 4.0 + 0.5)));
            // Rôzne teploty svetla, závesy po krajoch a zatiahnuté rolety.
            float room=bh2(vec2(ci+fl*17.,floor(vBCol.g*255.)));
            float shade=1.-.77*step(.69,room)*smoothstep(1.36,1.42,fy+room*.6);
            float drape=smoothstep(.57,.98,abs(cx)/max(hw,.1))*step(.27,room);
            shade *= 1.-drape*(.52+.22*cos(cx*36.));
            vec3 bulb=mix(vec3(1.,.51,.22),vec3(.56,.78,1.),smoothstep(.65,.94,room));
            nightGlow = bulb * shade * (.29 + .59 * rnd) * win * pgl * (1.0 - clamp(bars, 0.0, 1.0)) * lit * uNight * (kind < 1.5 ? 1.0 : 0.35);
          }
          // garáž: plechové lemovanie strechy a výklopná brána (farba podľa majiteľa, rebrovanie, hrdza pri zemi)
          float tyG = floor(vSty.r * 255.0 + 0.5);
          if (kind == 3.0 && tyG == 6.0 && eave < 4.0 && L > 1.0) {
            float fl2 = abox(0.0, 1e4, y, eave - 0.2, eave + 0.1, du, dy);
            col = mix(col, vec3(0.33, 0.34, 0.35) * (0.9 + 0.2 * step(0.5, fract(u * 0.5))), fl2);
            col *= 1.0 - 0.35 * smoothstep(0.06 + dy, 0.0, abs(y - eave + 0.22)); // tieň pod lemovaním
            float stain = texture2D(uAge, vec2(u / 1.3, y / 9.0) + bh2(vec2(vBid, 3.0))).r;
            col *= 1.0 - 0.18 * smoothstep(0.55, 0.75, stain) * smoothstep(eave - 1.6, eave - 0.2, y);
          }
          if (kind == 3.0 && vDr.y < -1.5 && vDr.x >= 0.0) {
            // kôlňa: drevené laťové dvere; dielňa/sklad: plechové dvojkrídlové dvere
            bool shop = vDr.y < -2.5; float hb = bh2(vec2(vBid, 9.0));
            float dwh = shop ? min(1.25, L * 0.4) : 0.46, dht = min(shop ? 2.5 : 1.95, eave - 0.3), dd = u - clamp(vDr.x, dwh + 0.25, L - dwh - 0.25);
            float dr = abox(dd, dwh, y, 0.03, dht, du, dy), fr = abox(dd, dwh + 0.06, y, 0.0, dht + 0.06, du, dy);
            vec3 wc = shop ? (hb < 0.5 ? vec3(0.4, 0.42, 0.43) : vec3(0.22, 0.3, 0.36)) : (hb < 0.5 ? vec3(0.33, 0.22, 0.13) : vec3(0.42, 0.34, 0.24));
            float pl = shop ? 0.9 + 0.1 * smoothstep(0.3, 0.7, abs(fract(dd / 0.11) - 0.5) * 2.0) : 0.8 + 0.2 * smoothstep(0.0, 0.1, abs(fract(dd / 0.13) - 0.5));
            vec3 dcol = wc * pl * (0.9 + 0.2 * texture2D(uAge, vec2(dd, y) / 1.9 + hb).r);
            if (shop) dcol *= 1.0 - 0.5 * smoothstep(0.02 + du, 0.0, abs(dd));
            else dcol *= 1.0 - 0.35 * abox(dd, dwh, y, 0.42, 0.52, du, dy) - 0.35 * abox(dd, dwh, y, 1.45, 1.55, du, dy); // priečne laty
            col = mix(col, vec3(0.24, 0.23, 0.22), clamp(fr - dr, 0.0, 1.0)); col = mix(col, dcol, dr);
            col = mix(col, vec3(0.1), abox(dd - (shop ? 0.12 : dwh - 0.1), 0.03, y, 0.95, 1.08, du, dy) * dr);
          } else
          if (kind == 3.0 && vDr.y < -0.5 && vDr.x >= 0.0) {
            float gw = min(1.2, L * 0.5 - 0.32), gh = min(2.05, eave - 0.45), dd = u - vDr.x;
            float hb = bh2(vec2(vBid, 7.0));
            vec3 gc = hb < 0.2 ? vec3(0.36, 0.23, 0.13) : hb < 0.38 ? vec3(0.17, 0.3, 0.2) : hb < 0.55 ? vec3(0.5, 0.51, 0.5) : hb < 0.7 ? vec3(0.19, 0.28, 0.42) : hb < 0.84 ? vec3(0.78, 0.77, 0.72) : vec3(0.45, 0.2, 0.13);
            float gate = abox(dd, gw, y, 0.04, gh, du, dy), frm = abox(dd, gw + 0.07, y, 0.0, gh + 0.07, du, dy);
            float rib = 0.88 + 0.12 * smoothstep(0.3, 0.7, abs(fract(dd / 0.16) - 0.5) * 2.0);
            float rust = texture2D(uAge, vec2(dd / 1.7, y / 2.3) + hb).g;
            vec3 gcol = gc * rib * (0.92 + 0.12 * smoothstep(gh, 0.2, y));
            gcol = mix(gcol, vec3(0.32, 0.17, 0.08), smoothstep(0.5, 0.8, rust * 0.9 + 0.35 * smoothstep(0.6, 0.05, y)) * 0.75);
            float handle = abox(dd, 0.09, y, 0.98, 1.04, du, dy);
            col = mix(col, vec3(0.22, 0.22, 0.23), clamp(frm - gate, 0.0, 1.0));
            col = mix(col, gcol, gate); col = mix(col, vec3(0.12), handle * gate);
            col *= 1.0 - 0.3 * gate * smoothstep(0.05 + dy, 0.0, abs(y - gh + 0.03)); // horná hrana brány
          } else
          // dvere (vchod do budovy): rám, krídlo/sklo, svetlo nad vchodom
          if (kind < 4.5 && vDr.x >= 0.0) {
            float dd = vDr.y > 0.5 ? mod(u - vDr.x + vDr.y * 0.5, vDr.y) - vDr.y * 0.5 : u - vDr.x;
            float dw = L > 16.0 || kind > 0.5 ? 0.85 : 0.55;
            if (vKit > 0.5) { if (abs(dd) < dw && y > 0.15 && y < (dw > 0.7 ? 2.85 : 2.25)) discard; dw = -1.0; }
            float door = abox(dd, dw, y, 0.16, 2.3, du, dy), dfr = abox(dd, dw + 0.1, y, 0.0, 2.4, du, dy);
            vec3 dc = L > 16.0 || kind > 0.5 ? mix(vec3(0.1, 0.12, 0.14), vec3(0.3, 0.36, 0.42), smoothstep(0.4, 2.2, y)) : vec3(0.34, 0.2, 0.11) * (0.85 + 0.2 * step(0.5, fract(y * 1.6)));
            float split = smoothstep(0.03 + du, 0.03 - du, abs(dd)) * step(0.5, dw - 0.5);
            col = mix(col, vec3(0.55, 0.55, 0.56), clamp(dfr - door, 0.0, 1.0));
            col = mix(col, dc, door); col = mix(col, vec3(0.6), split * door);
            float lamp = abox(dd, 0.12, y, 2.55, 2.72, du, dy) * (1.0 - step(0.5, vKit));
            col = mix(col, vec3(0.95, 0.9, 0.75), lamp); nightGlow += vec3(1.2, 0.85, 0.45) * lamp * uNight * 2.0;
          }
          if (kind < 4.5) col *= 0.84 + 0.16 * smoothstep(0.0, 2.2, y);
          // Na vodorovnej ploche je vektor nahor rovnobežný s normálou.
          // Ich vektorový súčin nedáva smer pre normálovú mapu steny.
          gWallK = kind < 4.5 && abs(vXZ.z) < .99 ? 1.0 - gGlass : 0.0;
          if (kind > 5.5) {
            // balkón (ďaleko; nablízku ho kreslí 3D stavebnica): doska a zábradlie
            if (vKit > 0.5) discard;
            float ry = mod(y, 3.0);
            bool slabF = abs(vXZ.z) > 0.5 || ry > 2.5 || acc == 4;
            if (slabF) { col *= 0.92 + 0.1 * texture2D(uPlaster, vec2(u, y) / 3.0).r; col *= 1.0 - 0.35 * smoothstep(2.95, 2.83, ry) * step(ry, 2.96); }
            else {
              float rail = max(step(ry, 0.14) * step(0.1, ry), step(0.965, ry));
              if (acc == 1) { col *= 0.88 + 0.12 * sin(u * 165.0); col = mix(col, vec3(0.86, 0.85, 0.82), step(0.965, ry)); }
              else if (acc == 2) { col = mix(vec3(0.05, 0.07, 0.08), vec3(0.75, 0.77, 0.79), rail); gGlass = 1.0 - rail; }
              else {
                float fw = fwidth(u), bar = smoothstep(0.012 + fw, 0.008, abs(fract(u / 0.12 + 0.5) - 0.5) * 0.12);
                float cov = max(rail, bar);
                if (fw < 0.03) { if (cov < 0.5) discard; }
                else col = mix(col * 0.18, col, max(rail, 0.22)); // ďaleko: prúty splývajú, za nimi tma balkóna
              }
            }
          }
          if (kind > 4.5 && kind < 5.5) {
            if (vXZ.z < 0.95) { col *= uPbr > 0.5 ? 0.45 + 0.8 * texture2D(uRoofT, vec2(u / 1.7, y / 1.05)).r : 0.5 + 0.62 * texture2D(uRoofT, vec2(u * 0.42, y * 1.25)).r; }
            else { col *= uPbr > 0.5 ? 0.62 + 0.55 * texture2D(uFlatT, vXZ.xy / 3.0).r : 0.72 + 0.38 * texture2D(uPlaster, vXZ.xy / 7.0).r; col *= 0.95 + 0.05 * sin(vXZ.x * 0.21 + vXZ.y * 0.17); }
          }
          col *= 1.0 - uWet * 0.14 * (kind < 4.5 ? 1.0 : 1.4);
          col = mix(col, vec3(0.42, 0.39, 0.35), vSt.b);
          col *= 1.0 - vSt.g * 0.8;
          diffuseColor.rgb *= col;`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.17 * (1.0 - uNight * 0.72) + nightGlow * (1.0 - vSt.b);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.12, gGlass);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (uWallNOn > 0.5 && gWallK > 0.5) { vec3 nm = texture2D(uWallN, gWallUV / 2.4).xyz * 2.0 - 1.0; nm.xy *= 0.6; vec3 upV = normalize(viewMatrix[1].xyz); vec3 tV = normalize(cross(upV, normal)); vec3 bV = cross(normal, tV); normal = normalize(tV * nm.x + bV * nm.y + normal * nm.z); }')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { vec3 facN = normalize((vec4(normal, 0.0) * viewMatrix).xyz); reflectedLight.directDiffuse += diffuseColor.rgb * facLamps(vAbsP, facN) * uNight; }');
    };
    const dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    dmat.onBeforeCompile = (sh) => vtx(sh);
    this.bmat = mat;
    // priestorová mriežka pre dopady a kolízie (potrebná aj pri stavbe – nadstavby)
    this.grid = new Map();
    for (let i = 0; i < n; i++) {
      const r = Math.hypot(this.bw[i], this.bd[i]) / 2;
      const x0 = Math.floor((this.bx[i] - r) / this.cell), x1 = Math.floor((this.bx[i] + r) / this.cell), z0 = Math.floor((this.bz[i] - r) / this.cell), z1 = Math.floor((this.bz[i] + r) / this.cell);
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = (x + 2000) * 5000 + (z + 2000); let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(i); }
    }
    this.stamp = new Int32Array(n); this.stampN = 1;
    yield [0.44, 'Mesto – strechy'];
    this.fixRoofs();
    yield [0.47, 'Mesto – pôdorysy budov'];
    this.buildRects();
    this.rCnt[PRIOR.id] = 0; // OD Prior má vlastný model aj kolízie (098zz_prior.js)
    this.computeDoors();
    this.centre = planCentre(this);
    this.tiles = [];
    let tN = 0; const tAll = tiles.size;
    yield [0.5, 'Mesto – budovy'];
    for (const [, list] of tiles) {
      yield [0.5 + 0.42 * (tN++ / Math.max(1, tAll)), 'Mesto – budovy (' + tN + ' / ' + tAll + ')'];
      const G = new BGeo();
      for (const i of list) this.buildOne(G, i);
      const m = G.mesh(mat, dmat); group.add(m); this.tiles.push(m);
      if (G.ao.length) {
        const n = G.ao.length / 5, P = new Float32Array(n * 3), A = new Float32Array(n), Bd = new Float32Array(n);
        for (let k = 0; k < n; k++) { P[k * 3] = G.ao[k * 5]; P[k * 3 + 1] = G.ao[k * 5 + 1]; P[k * 3 + 2] = G.ao[k * 5 + 2]; A[k] = G.ao[k * 5 + 3]; Bd[k] = G.ao[k * 5 + 4]; }
        const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(P, 3)); g2.setAttribute('aoA', new THREE.BufferAttribute(A, 1)); g2.setAttribute('bid', new THREE.BufferAttribute(Bd, 1)); g2.computeBoundingSphere(); freeAfterUpload(g2);
        const am = new THREE.Mesh(g2, this.aoMat()); am.renderOrder = 1; m.userData.ao = am; group.add(am);
      }
    }
    this._fc = this._rc = null;
    this.fakeBody = { userData: { kind: 'building' }, mass: 0, position: new CANNON.Vec3(), velocity: new CANNON.Vec3() };
    // fyzikálne telesá len pre budovy v okolí hráča
    this.pool = []; this.assigned = new Map();
    for (let i = 0; i < 420; i++) {
      const b = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: game.pmat.static, collisionFilterGroup: CG.STATIC, collisionFilterMask: MASK_ALL });
      b.addShape(new CANNON.Box(new CANNON.Vec3(1, 1, 1))); b.position.set(0, -500, 0); b.userData = { kind: 'building', bidx: -1 };
      game.physics.addBody(b); this.pool.push(b);
    }
  }
  // kruhy pôdorysu budovy v absolútnych súradniciach
  rings(i) {
    const d = this.bdata, out = []; let o = this.ringOff[i];
    for (let r = 0; r < this.ringN[i]; r++) {
      const m = d[o++], a = new Float32Array(m * 2);
      for (let k = 0; k < m; k++) { a[k * 2] = this.bx[i] + d[o + k * 2] / 4; a[k * 2 + 1] = this.bz[i] + d[o + k * 2 + 1] / 4; }
      o += m * 2; out.push(a);
    }
    return out;
  }
  buildOne(G, i) {
    if (i === PRIOR.id) return;
    this.buildBody(G, i);
    const t = this.tower.get(i); if (t) this.buildTower(G, i, t);
  }
  // veža kostola: na čele lode smerom k ulici (v pôdoryse); malá kaplnka = vežička na hrebeni
  towerOf(i) {
    if (this.cls[i] !== 5 || this.grp[i] >= 0) return null;
    const w = this.bw[i], d = this.bd[i], L = Math.max(w, d), S = Math.min(w, d), rings = this.rings(i);
    if (!rings.length) return null;
    const area = this.polyArea(rings);
    if (area < 45 || L < 7) return null;
    const alongX = w >= d, c = Math.cos(this.ba[i]), s = Math.sin(this.ba[i]);
    const small = area < 170 || S < 7;
    let tw = small ? clamp(S * 0.28, 1.4, 2.4) : clamp(S * 0.4, 3.4, 7.5);
    let sg = hash01(i, 50) < 0.5 ? -1 : 1;
    const rd = this.nearestRoad(this.bx[i], this.bz[i], 7, 1, 160);
    if (rd) { const dx = rd.x - this.bx[i], dz = rd.z - this.bz[i]; const lx = dx * c + dz * s, lz = -dx * s + dz * c; const v = alongX ? lx : lz; if (Math.abs(v) > 1) sg = v > 0 ? 1 : -1; }
    const inside = (ax, az) => this.inRing(rings[0], this.bx[i] + ax * c - az * s, this.bz[i] + ax * s + az * c);
    const fits = (u, v, hw) => { const k = hw - 0.1; for (const [p, q] of [[0, 0], [k, k], [-k, -k], [k, -k], [-k, k], [k, 0], [-k, 0], [0, k], [0, -k]]) { const a = u + p, b = v + q; if (!(alongX ? inside(a, b) : inside(b, a))) return false; } return true; };
    let pos = null;
    // hľadanie: čelo k ulici, potom opačné; posun dovnútra (max 8 m) a do strany; prípadne užšia veža
    search: for (const e of [sg, -sg]) for (const t of small ? [tw] : [tw, tw * 0.8, 3.4]) {
      const hw = t / 2, u0 = small ? L / 2 - hw - 0.9 : L / 2 - hw + 0.08;
      for (let du = 0; du <= (small ? 2 : 8); du += 0.5) for (let dv = 0; dv <= S / 2; dv += 0.5) for (const sv of dv ? [1, -1] : [1]) {
        // body na stene čela musia byť v pôdoryse (mierne dovnútra)
        if (fits(e * (u0 - du - 0.1), sv * dv, hw)) { pos = { u: e * (u0 - du), v: sv * dv, tw: t }; break search; }
      }
    }
    if (!pos) return null;
    tw = pos.tw;
    const lx = alongX ? pos.u : pos.v, lz = alongX ? pos.v : pos.u;
    const h = this.bh[i], rh = this.rh[i];
    const top = small ? h + rh + 1.7 : h + rh + clamp(L * 0.32, 7, 17);
    const style = small ? 0 : hash01(i, 51) < 0.55 ? 1 : 2; // 1 = barokový „cibuľový“ kryt, 2 = ihlan
    const sp = small ? 2.4 : style === 1 ? tw * 1.5 : tw * 2.4;
    return { lx, lz, hw: tw / 2, top, sp, small, style, y0: small ? h + rh * 0.5 : 0 };
  }
  buildTower(G, i, t) {
    const c = Math.cos(this.ba[i]), s = Math.sin(this.ba[i]);
    const px = this.bx[i] + t.lx * c - t.lz * s, pz = this.bz[i] + t.lx * s + t.lz * c;
    const tw = t.hw * 2, wall = hash01(i, 52) < 0.6 ? 0xe9e3d3 : 0xe6d7ae, dark = 0x2a2724;
    const roofC = hash01(i, 53) < 0.5 ? 0x5d7d6c : 0x3b3d42; // medená patina / tmavý plech
    G.box(px, pz, tw, t.top - t.y0, tw, t.y0, c, s, wall, i);
    G.box(px, pz, tw + 0.32, 0.4, tw + 0.32, t.top - 0.4, c, s, 0xd8d2c4, i);
    if (!t.small) {
      G.box(px, pz, tw + 0.24, 0.35, tw + 0.24, t.top - 7.2, c, s, 0xd8d2c4, i);
      // zvukové okná (žalúzie) a hodiny na všetkých štyroch stranách
      for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ox = (ax * c - az * s) * (t.hw + 0.03), oz = (ax * s + az * c) * (t.hw + 0.03);
        G.box(px + ox, pz + oz, ax ? 0.08 : tw * 0.34, 2.4, ax ? tw * 0.34 : 0.08, t.top - 3.4, c, s, dark, i);
        G.box(px + ox, pz + oz, ax ? 0.08 : 1.5, 1.5, ax ? 1.5 : 0.08, t.top - 6.6, c, s, 0xf1eee6, i);
        G.box(px + ox * 1.012, pz + oz * 1.012, 0.1, 0.62, 0.1, t.top - 6.15, c, s, dark, i);
      }
    }
    // strecha veže
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const at = (lx, lz, y) => [px + lx * c - lz * s, y, pz + lx * s + lz * c, 0];
    const pyr = (y0, r0, y1, r1, col) => {
      for (let k = 0; k < 4; k++) {
        const [a1, b1] = corners[k], [a2, b2] = corners[(k + 1) % 4];
        const mx = (a1 + a2) / 2, mz = (b1 + b2) / 2, want = [mx * c - mz * s, 0.6, mx * s + mz * c];
        if (r1 < 0.01) G.face([at(a1 * r0, b1 * r0, y0), at(a2 * r0, b2 * r0, y0), at(0, 0, y1)], want, col, K_PLAIN, i);
        else G.face([at(a1 * r0, b1 * r0, y0), at(a2 * r0, b2 * r0, y0), at(a2 * r1, b2 * r1, y1), at(a1 * r1, b1 * r1, y1)], want, col, K_PLAIN, i);
      }
    };
    const r0 = t.hw + 0.16; let yTop;
    if (t.style === 1) {
      const y = t.top;
      pyr(y, r0, y + t.sp * 0.28, r0 * 1.05, roofC);              // spodok cibule
      pyr(y + t.sp * 0.28, r0 * 1.05, y + t.sp * 0.55, r0 * 0.3, roofC);
      G.box(px, pz, r0 * 0.55, t.sp * 0.18, r0 * 0.55, y + t.sp * 0.55, c, s, wall, i); // lucerna
      pyr(y + t.sp * 0.73, r0 * 0.4, y + t.sp, 0, roofC);
      yTop = y + t.sp;
    } else { pyr(t.top, r0, t.top + t.sp, 0, roofC); yTop = t.top + t.sp; }
    // kríž
    const cs = t.small ? 0.6 : 1.0;
    G.box(px, pz, 0.12 * cs, 1.6 * cs, 0.12 * cs, yTop - 0.05, c, s, 0xc9a646, i);
    G.box(px, pz, 0.9 * cs, 0.12 * cs, 0.12 * cs, yTop + 0.95 * cs, c, s, 0xc9a646, i);
  }
  buildBody(G, i) {
    const cls = this.cls[i], roof = this.roof[i], h = this.bh[i], rh = this.rh[i];
    const facadeList = B_FACADE[cls] || B_FACADE[0];
    const fronts = this.centre.fronts.get(i);
    const fcol = this._fc[i] ? soften(this._fc[i]) : centreColour(i, fronts, facadeList[Math.floor(hash01(i, 1) * facadeList.length)]);
    const rcol = CENTRE.roofs[i] ?? (this._rc[i] ? soften(this._rc[i], 0.25) : (roof ? B_ROOF_P[Math.floor(hash01(i, 2) * B_ROOF_P.length)] : B_ROOF_F[Math.floor(hash01(i, 2) * B_ROOF_F.length)]));
    const kind = i===CENTRE.cinema || i===CENTRE.mall ? K_PLAIN : B_KIND[cls] ?? 0;
    if (this.fcolA) this.fcolA[i] = fcol;
    G.acc = cls === 1 && this.bh[i] > 9 && hash01(i, 11) < 0.7 ? 1 + Math.floor(hash01(i, 12) * 7) : 0;
    if (cls === 0 && hash01(i, 13) < 0.35) G.acc = 8 + Math.floor(hash01(i, 14) * 6);
    if (fronts) G.acc = 0;
    const doors = this.doorOf.get(i), extras = [];
    const rings = this.rings(i);
    if (!rings.length || rings[0].length < 6) return;
    const area = this.bw[i] * this.bd[i];
    const pitched = roof >= 1 && roof <= 4 && rh > 0;
    const parapet = i!==CENTRE.cinema && !pitched && (cls === 1 || cls === 2 || cls === 3 || cls === 6) && area > 120 ? 0.7 : 0;
    const top = h + parapet;
    // steny (vonkajší obvod aj dvory)
    let u = 0;
    rings.forEach((R, ri) => {
      const m = R.length / 2;
      let a2 = 0; for (let k = 0; k < m; k++) { const k2 = (k + 1) % m; a2 += R[k * 2] * R[k2 * 2 + 1] - R[k2 * 2] * R[k * 2 + 1]; }
      const sgn = (ri === 0 ? 1 : -1) * (a2 > 0 ? 1 : -1);
      for (let k = 0; k < m; k++) {
        const k2 = (k + 1) % m, x1 = R[k * 2], z1 = R[k * 2 + 1], x2 = R[k2 * 2], z2 = R[k2 * 2 + 1];
        const len = Math.hypot(x2 - x1, z2 - z1); if (len < 0.05) continue;
        // smer von: pre obvod s kladnou plochou (x, z) je to (dz, -dx)
        const nx = (z2 - z1) / len * sgn, nz = -(x2 - x1) / len * sgn;
        const door = ri === 0 && doors ? doors.get(k) : null, hasDoor = !!door;
        G.wl = len; G.wh = h; G.d0 = hasDoor ? door.u0 : -1; G.ds = hasDoor ? door.sp : 0;
        if (ri === 0 && this.garOf) { const gk = this.garOf.get(i);
          if (gk === k) { G.d0 = len / 2; G.ds = -1; } // garážová brána
          else if (gk < 0 && (-gk - 1) % 1000 === k) { G.d0 = len * (0.3 + 0.4 * hash01(i, 77)); G.ds = gk <= -1000 ? -3 : -2; } } // dvere kôlne / dielne
        const bm = ri === 0 && len >= 1.8 ? facBalMask(this, i, ri, k, len, door) : 0; G.bm = bm;
        G.face([[x1, 0, z1, 0], [x2, 0, z2, len], [x2, top, z2, len], [x1, top, z1, 0]], [nx, 0, nz], fcol, kind, i);
        G.wl = 0; G.wh = 0; G.d0 = -1; G.ds = 0; G.bm = 0;
        if (ri === 0) extras.push([x1, z1, x2, z2, len, nx, nz, door, bm]);
        // tmavý pás na zemi pri stene (kontaktné tienenie)
        { const w0 = 1.6, ex = (x2 - x1) / len * 0.5, ez = (z2 - z1) / len * 0.5; const A = [x1 - ex, z1 - ez], Bq = [x2 + ex, z2 + ez], C = [x2 + ex + nx * w0, z2 + ez + nz * w0], D = [x1 - ex + nx * w0, z1 - ez + nz * w0];
          for (const [p, a] of [[A, 1], [Bq, 1], [C, 0], [A, 1], [C, 0], [D, 0]]) G.ao.push(p[0], 0.06, p[1], a, i); }
        if (parapet) G.face([[x1, h, z1, 0], [x2, h, z2, 0], [x2, top, z2, 0], [x1, top, z1, 0]], [-nx, 0, -nz], fcol, K_PLAIN, i);
        u += len;
      }
    });
    if (fronts) for (const w of fronts.values()) centreDetail(G,w,h);
    if (i===CENTRE.villa50 || i===CENTRE.villa83) teplickaVilla(G,i,h,rings[0]);
    // vchody (strieška, schodík) a balkóny
    const BAL = [0xd5d3cd, 0xe39a4f, 0xe8c75a, 0x9cbf6b, 0x709cc7, 0xc9755a, 0xa9adb0, 0x5fa3a0];
    for (const [x1, z1, x2, z2, len, nx, nz, door, bm] of extras) {
      if(i===4541||i===6339)continue;
      const hasDoor = !!door;
      const ux = (x2 - x1) / len, uz = (z2 - z1) / len;
      if (hasDoor) {
        const big = len > 16 || kind > 0.5, dw = big ? 0.85 : 0.55;
        const us = []; if (door.sp > 0) for (let q = door.u0; q < len - 1; q += door.sp) us.push(q); else us.push(door.u0);
        for (const du of us) {
          const px = x1 + ux * du, pz = z1 + uz * du, dep = big ? 1.4 : 0.9;
          const accE = G.acc; G.acc = 4; // druh 6 / acc 4 = statický vchod (nablízku ho nahradí stavebnica)
          G.box(px + nx * dep / 2, pz + nz * dep / 2, dw * 2 + 0.8, 0.12, dep, 2.42, ux, uz, big ? 0x8d9094 : 0x7b5a3c, i, 6, 6);
          G.box(px + nx * 0.45, pz + nz * 0.45, dw * 2 + 0.5, 0.16, 0.9, 0, ux, uz, 0x9d9a93, i, 6, 6);
          G.acc = accE;
        }
      }
      if (bm) {
        const st = facStyle(this, i), n = Math.max(1, Math.floor(len / 3)), cw = len / n, bi = facBalInfo(st, cw), floors = Math.floor((h + 0.35) / 3);
        const railCol = bi.rail === 1 ? BAL[G.acc >= 1 && G.acc <= 7 ? G.acc : 0] : bi.rail === 2 ? 0x2a3a44 : bi.rail === 3 ? 0x2b2b2c : 0xefeee8;
        const acc0 = G.acc; G.acc = bi.rail;
        for (let ci = 0; ci < n; ci++) {
          if (!facBalHas(bm, ci)) continue;
          const cu = (ci + 0.5) * cw, cx = x1 + ux * cu, cz = z1 + uz * cu, hw = bi.w / 2, d = bi.d;
          const A = [cx - ux * hw, cz - uz * hw], Bp = [cx + ux * hw, cz + uz * hw], Fa = [A[0] + nx * d, A[1] + nz * d], Fb = [Bp[0] + nx * d, Bp[1] + nz * d];
          for (let fl = 1; fl < floors; fl++) {
            const y = fl * 3, y1 = y - 0.17, yr = y + 1.0, slab = 0xa29d94;
            G.face([[A[0], y, A[1], 0], [Bp[0], y, Bp[1], 0], [Fb[0], y, Fb[1], 0], [Fa[0], y, Fa[1], 0]], [0, 1, 0], slab, 6, i);
            G.face([[A[0], y1, A[1], 0], [Bp[0], y1, Bp[1], 0], [Fb[0], y1, Fb[1], 0], [Fa[0], y1, Fa[1], 0]], [0, -1, 0], slab, 6, i);
            G.face([[Fa[0], y1, Fa[1], 0], [Fb[0], y1, Fb[1], bi.w], [Fb[0], y, Fb[1], bi.w], [Fa[0], y, Fa[1], 0]], [nx, 0, nz], slab, 6, i);
            G.face([[A[0], y1, A[1], 0], [Fa[0], y1, Fa[1], d], [Fa[0], y, Fa[1], d], [A[0], y, A[1], 0]], [-ux, 0, -uz], slab, 6, i);
            G.face([[Bp[0], y1, Bp[1], 0], [Fb[0], y1, Fb[1], d], [Fb[0], y, Fb[1], d], [Bp[0], y, Bp[1], 0]], [ux, 0, uz], slab, 6, i);
            // zábradlie (vzor prútov kreslí shader, druh 6)
            G.face([[Fa[0], y, Fa[1], 0], [Fb[0], y, Fb[1], bi.w], [Fb[0], yr, Fb[1], bi.w], [Fa[0], yr, Fa[1], 0]], [nx, 0, nz], railCol, 6, i);
            G.face([[A[0], y, A[1], 0], [Fa[0], y, Fa[1], d], [Fa[0], yr, Fa[1], d], [A[0], yr, A[1], 0]], [-ux, 0, -uz], railCol, 6, i);
            G.face([[Bp[0], y, Bp[1], 0], [Fb[0], y, Fb[1], d], [Fb[0], yr, Fb[1], d], [Bp[0], yr, Bp[1], 0]], [ux, 0, uz], railCol, 6, i);
          }
        }
        G.acc = acc0;
      }
    }
    const c = Math.cos(this.ba[i]), s = Math.sin(this.ba[i]);
    const P = (lx, lz, y) => [this.bx[i] + lx * c - lz * s, y, this.bz[i] + lx * s + lz * c, 0];
    if (!pitched) {
      // plochá strecha – triangulácia pôdorysu (aj s dvormi)
      const toV = (R) => { const v = []; for (let k = 0; k < R.length; k += 2) v.push(new THREE.Vector2(R[k], R[k + 1])); return v; };
      const outer = toV(rings[0]), holes = rings.slice(1).map(toV);
      let tris = [];
      try { tris = THREE.ShapeUtils.triangulateShape(outer, holes); } catch (e) { tris = []; }
      const all = outer.concat(...holes), base = G.vc;
      for (const v of all) G.v(v.x, h, v.y, 0, 1, 0, rcol, K_ROOF, i, 0);
      for (const t of tris) {
        const A = all[t[0]], B = all[t[1]], C = all[t[2]];
        // y zložka normály trojuholníka v rovine (x, z)
        const ny = (B.y - A.y) * (C.x - A.x) - (B.x - A.x) * (C.y - A.y);
        if (ny >= 0) G.idx.push(base + t[0], base + t[1], base + t[2]); else G.idx.push(base + t[0], base + t[2], base + t[1]);
      }
      if(i===CENTRE.cinema || i===CENTRE.mall)return;
      G.fine=true;
      // oplechovanie atiky (plechová krycia lišta po obvode)
      if (parapet) for (const [x1, z1, x2, z2, len] of extras) { const ux = (x2 - x1) / len, uz = (z2 - z1) / len; G.box((x1 + x2) / 2, (z1 + z2) / 2, len + 0.06, 0.06, 0.34, top, ux, uz, 0x8d9195, i); }
      G.fine=false;
      // strojovne výťahov / výstupy schodísk nad každým vchodom bytového domu
      let housings = 0;
      if (cls === 1 && h >= 11) {
        for (const [x1, z1, x2, z2, len, nx, nz, door] of extras) {
          if (!door) continue;
          const ux = (x2 - x1) / len, uz = (z2 - z1) / len;
          const us = []; if (door.sp > 0) for (let q = door.u0; q < len - 1; q += door.sp) us.push(q); else us.push(door.u0);
          for (const du of us) {
            const qx = x1 + ux * du - nx * 3.4, qz = z1 + uz * du - nz * 3.4;
            if (!this.inRing(rings[0], qx, qz) || !this.inRing(rings[0], qx - nx * 2.2, qz - nz * 2.2)) continue;
            G.box(qx, qz, 3.0, 2.7, 4.4, h, ux, uz, 0xc9c5bb, i);
            if (hash01(i, 60 + housings) < 0.5) G.box(qx + ux * 1.1, qz + uz * 1.1, 0.07, 3.2, 0.07, h + 2.7, ux, uz, 0x6c6c6c, i); // anténa
            housings++;
          }
        }
      }
      // nadstavby na streche (klimatizácie, prieduchy)
      if ((cls === 1 || cls === 2 || cls === 3 || cls === 6) && area > 150) {
        const cnt = housings ? 1 : 1 + (area > 600) + (area > 1500);
        for (let k = 0; k < cnt; k++) {
          const lx = (hash01(i, 10 + k) - 0.5) * this.bw[i] * 0.55, lz = (hash01(i, 20 + k) - 0.5) * this.bd[i] * 0.55;
          const q = P(lx, lz, 0);
          if (!this.inRing(rings[0], q[0], q[2])) continue;
          const big = k === 0 && cls === 1 && !housings;
          G.box(q[0], q[2], big ? 3.2 : 1.4 + hash01(i, 30 + k) * 1.4, big ? 2.6 : 1.1, big ? 3.6 : 1.2 + hash01(i, 40 + k), h, c, s, 0xbdbab2, i);
        }
      }
      return;
    }
    // šikmá strecha nad orientovaným obdĺžnikom: sedlová / valbová / ihlanová
    const along = this.rax[i] === 1 ? true : this.rax[i] === 2 ? false : this.bw[i] >= this.bd[i];
    const W = (along ? this.bw[i] : this.bd[i]) / 2, D = (along ? this.bd[i] : this.bw[i]) / 2, ov = 0.35;
    const Q = (a, b, y) => { const r = along ? P(a, b, y) : P(-b, a, y); r[3] = a; return r; };
    const att = this.att[i], endNeg = along ? att & 1 : att & 4, endPos = along ? att & 2 : att & 8;
    const hw = W + ov, hd = D + ov, top2 = h + rh;
    if (roof === 1) {
      const e0 = -(W + (endNeg ? 0 : 0.22)), e1 = W + (endPos ? 0 : 0.22);
      for (const sg of [-1, 1]) G.face([Q(e0, sg * hd, h - 0.15), Q(e1, sg * hd, h - 0.15), Q(e1, 0, top2), Q(e0, 0, top2)], [0, 1, 0], rcol, K_ROOF, i);
      for (const sg of [-1, 1]) {
        const e = Q(sg * W, 0, h);
        G.face([Q(sg * W, -D, h), Q(sg * W, D, h), Q(sg * W, 0, top2)], [e[0] - this.bx[i], 0, e[2] - this.bz[i]], fcol, K_PLAIN, i);
      }
    } else {
      const rl = roof === 2 ? Math.max(0, hw - hd) : 0;
      for (const sg of [-1, 1]) {
        if (rl > 0) G.face([Q(-hw, sg * hd, h - 0.15), Q(hw, sg * hd, h - 0.15), Q(rl, 0, top2), Q(-rl, 0, top2)], [0, 1, 0], rcol, K_ROOF, i);
        else G.face([Q(-hw, sg * hd, h - 0.15), Q(hw, sg * hd, h - 0.15), Q(0, 0, top2)], [0, 1, 0], rcol, K_ROOF, i);
        G.face([Q(sg * hw, -hd, h - 0.15), Q(sg * hw, hd, h - 0.15), Q(sg * rl, 0, top2)], [0, 1, 0], rcol, K_ROOF, i);
      }
    }
    G.fine=true;
    // žľaby pod odkvapom (pozdĺžne strany; pri valbovej streche aj čelá)
    { const gc = hash01(i, 70) < 0.6 ? 0x8f9396 : 0x5b4031;
      for (const sg of [-1, 1]) {
        const q = Q(0, sg * (hd + 0.05), 0); G.box(q[0], q[2], along ? 2 * hw : 0.13, 0.11, along ? 0.13 : 2 * hw, h - 0.3, c, s, gc, i);
        if (roof !== 1) { const q2 = Q(sg * (hw + 0.05), 0, 0); G.box(q2[0], q2[2], along ? 0.13 : 2 * hd, 0.11, along ? 2 * hd : 0.13, h - 0.3, c, s, gc, i); }
      } }
    G.fine=false;
    // rad komínov pri hrebeni bytovky (tehla, betónová krycia doska)
    if ((cls === 1 || cls === 6) && W > 5) {
      const nC = Math.max(1, Math.floor((2 * W - 4) / 8));
      for (let k = 0; k < nC; k++) {
        const a = -W + 2 + (k + 0.5) * (2 * W - 4) / nC, b = (k % 2 ? 1 : -1) * Math.min(D * 0.3, 1.4), q = Q(a, b, 0);
        const ch = rh * (1 - Math.abs(b) / Math.max(D, 0.1)) + 0.9;
        G.box(q[0], q[2], 0.62, ch, 0.48, h + rh * (Math.abs(b) / Math.max(D, 0.1)) * 0 + rh - ch + 0.9 - 0.2, c, s, 0x8a4a3a, i);
        G.box(q[0], q[2], 0.78, 0.08, 0.64, h + rh + 0.7, c, s, 0x8b8a86, i);
      }
      if (hash01(i, 71) < 0.55) { const q = Q(W * 0.3, 0, 0); G.box(q[0], q[2], 0.05, 2.6, 0.05, h + rh, c, s, 0x6c6c6c, i); G.box(q[0], q[2], 1.1, 0.03, 0.03, h + rh + 2.2, c, s, 0x6c6c6c, i); G.box(q[0], q[2], 0.8, 0.03, 0.03, h + rh + 1.8, c, s, 0x6c6c6c, i); }
    }
    // komín
    if (cls === 0 && hash01(i, 7) < 0.65) {
      const a = (hash01(i, 8) - 0.5) * W, b = (hash01(i, 6) < 0.5 ? -1 : 1) * D * 0.35;
      const q = Q(a, b, 0);
      G.box(q[0], q[2], 0.6, rh + 0.7, 0.6, h, c, s, 0x8a4a3a, i);
    }
  }
  polyArea(rings) { let A = 0; rings.forEach((R, ri) => { let a = 0; const m = R.length / 2; for (let k = 0; k < m; k++) { const k2 = (k + 1) % m; a += R[k * 2] * R[k2 * 2 + 1] - R[k2 * 2] * R[k * 2 + 1]; } A += (ri ? -1 : 1) * Math.abs(a) / 2; }); return A; }
  // šikmé strechy: radené domy (prilepené k susedovi) majú štíty pri susedoch, žiadny presah do susedných budov
  fixRoofs() {
    const n = this.n; this.rax = new Uint8Array(n); this.att = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      if (!(this.roof[i] >= 1 && this.roof[i] <= 4)) continue;
      const w = this.bw[i], d = this.bd[i], c = Math.cos(this.ba[i]), s = Math.sin(this.ba[i]);
      if (i!==CENTRE.villa50 && i!==CENTRE.villa83 && this.polyArea(this.rings(i)) / (w * d) < 0.84) { this.setFlat(i); continue; }
      let att = 0;
      const others = []; this.near(this.bx[i], this.bz[i], Math.hypot(w, d) / 2 + 3, (j) => { if (j !== i && !(this.grp[i] >= 0 && this.grp[j] === this.grp[i] && this.bh[j] < this.bh[i] + 0.5)) others.push(j); });
      for (let k = 0; k < 4; k++) {
        const nx = k < 2 ? (k ? 1 : -1) : 0, nz = k >= 2 ? (k === 3 ? 1 : -1) : 0, e = (k < 2 ? w : d) / 2 + 0.6, sl = k < 2 ? d : w;
        for (const f of [-0.35, 0, 0.35]) {
          const lx = nx ? nx * e : f * sl, lz = nz ? nz * e : f * sl;
          const x = this.bx[i] + lx * c - lz * s, z = this.bz[i] + lx * s + lz * c;
          if (others.some((j) => this.dist2D(j, x, z) < 0.5)) { att |= 1 << k; break; }
        }
      }
      this.att[i] = att;
      const ax = att & 3, az = att & 12;
      if (ax && az) { this.setFlat(i); continue; }
      if (ax || az) { this.roof[i] = 1; this.rax[i] = ax ? 1 : 2; }
      const span = this.rax[i] === 1 ? d : this.rax[i] === 2 ? w : Math.min(w, d);
      this.rh[i] = Math.min(6.5, span * (this.roof[i] === 1 ? 0.42 : 0.36));
      this.colH[i] = this.bh[i] + this.rh[i] * 0.5; this.curH[i] = this.colH[i];
    }
  }
  // vchody: kde chodník končí pri budove, inak na stene k najbližšej ulici
  computeDoors() {
    this.doorOf = new Map();
    const ok = (i) => { const c = this.cls[i]; return c === 0 || c === 1 || c === 2 || c === 5 || c === 6; };
    const tryDoor = (i, x, z, maxD) => {
      if (!ok(i)) return false;
      const dm = this.doorOf.get(i); if (dm && (dm.size >= 4 || maxD > 100)) return false;
      const R = this.rings(i)[0], m = R.length / 2; let bd = 1e9, bk = -1, bu = 0, bl = 0;
      for (let k = 0; k < m; k++) {
        const k2 = (k + 1) % m, x1 = R[k * 2], z1 = R[k * 2 + 1], dx = R[k2 * 2] - x1, dz = R[k2 * 2 + 1] - z1, l = Math.hypot(dx, dz); if (l < 2.6) continue;
        const t = clamp(((x - x1) * dx + (z - z1) * dz) / (l * l), 0, 1), d = Math.hypot(x1 + dx * t - x, z1 + dz * t - z);
        if (d < bd) { bd = d; bk = k; bu = t * l; bl = l; }
      }
      if (bk < 0 || bd > maxD || (dm && dm.has(bk))) return false;
      let u0 = clamp(bu, 1.4, bl - 1.4), sp = 0;
      if (this.cls[i] === 1 && bl > 34) { sp = 24; const nD = Math.floor((bl - 6) / sp) + 1; u0 = (bl - (nD - 1) * sp) / 2; }
      if (dm) dm.set(bk, { k: bk, u0, sp }); else this.doorOf.set(i, new Map([[bk, { k: bk, u0, sp }]]));
      return true;
    };
    for (const L of this.lines) {
      if (L.cls !== 8 && L.cls !== 9) continue;
      const p = L.pts, n = p.length / 2;
      for (const j of [0, n - 1]) {
        const x = p[j * 2], z = p[j * 2 + 1]; let best = -1, bd = 2.5;
        this.near(x, z, 6, (i) => { const d = this.dist2D(i, x, z); if (d < bd) { bd = d; best = i; } });
        if (best >= 0) tryDoor(best, x, z, 3.5);
      }
    }
    for (let i = 0; i < this.n; i++) {
      if (this.doorOf.has(i) || !ok(i) || this.bw[i] * this.bd[i] < 30) continue;
      const r = this.nearestRoad(this.bx[i], this.bz[i], 6, 2, 70);
      if (r) tryDoor(i, r.x, r.z, 1e9);
    }
    this.computeGarages();
  }
  // garáže (cls 4 s pôdorysom garážového boxu ~3×6 m): výklopná brána na kratšej stene bližšie k ceste
  computeGarages() {
    this.garOf = new Map();
    for (let i = 0; i < this.n; i++) {
      if (this.cls[i] !== 4) continue;
      const S = Math.min(this.bw[i], this.bd[i]), Lg = Math.max(this.bw[i], this.bd[i]);
      const R = this.rings(i)[0]; if (!R) continue; const m = R.length / 2;
      if (S < 2.4 || S > 4.9 || Lg < 4.4 || Lg > 9.5 || this.bh[i] > 3.6) { // kôlňa / dielňa: dvere na stene k ceste
        let bk = -1, bd2 = 1e9;
        for (let k = 0; k < m; k++) {
          const k2 = (k + 1) % m, x1 = R[k * 2], z1 = R[k * 2 + 1], x2 = R[k2 * 2], z2 = R[k2 * 2 + 1], l = Math.hypot(x2 - x1, z2 - z1); if (l < 1.8) continue;
          const r = this.nearestRoad((x1 + x2) / 2, (z1 + z2) / 2, 9, 1, 45), d = (r ? r.d : 99) + hash01(i, 71 + k) * 0.01;
          if (d < bd2) { bd2 = d; bk = k; }
        }
        if (bk >= 0) this.garOf.set(i, -(bk + 1) - (this.bw[i] * this.bd[i] >= 60 ? 1000 : 0));
        continue;
      }
      let best = -1, bd = 1e9;
      for (let k = 0; k < m; k++) {
        const k2 = (k + 1) % m, x1 = R[k * 2], z1 = R[k * 2 + 1], x2 = R[k2 * 2], z2 = R[k2 * 2 + 1], l = Math.hypot(x2 - x1, z2 - z1);
        if (l < 2.4 || l > S + 0.6) continue;
        const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, r = this.nearestRoad(mx, mz, 9, 1, 45);
        const d = (r ? r.d : 99) + hash01(i, 61 + k) * 0.01;
        // stena prilepená k inej garáži nemôže mať bránu
        let blocked = false; const ox = mx + (z2 - z1) / l * 0.6, oz = mz - (x2 - x1) / l * 0.6, ix = mx - (z2 - z1) / l * 0.6, iz = mz + (x2 - x1) / l * 0.6;
        this.near(mx, mz, 6, (j) => { if (j !== i && (this.dist2D(j, ox, oz) < 0.3 || this.dist2D(j, ix, iz) < 0.3)) blocked = true; });
        if (!blocked && d < bd) { bd = d; best = k; }
      }
      if (best >= 0) this.garOf.set(i, best);
    }
  }
  setFlat(i) { this.roof[i] = 0; this.rh[i] = 0; this.colH[i] = this.curH[i] = this.bh[i]; }
  // kolízne obdĺžniky podľa skutočného pôdorysu (L, U, T tvary, dvory)
  buildRects() {
    const out = [], hs = []; this.rOff = new Int32Array(this.n); this.rCnt = new Uint8Array(this.n); this.rHm = new Float32Array(this.n).fill(1); this.tower = new Map();
    const addTower = (i) => {
      const t = this.towerOf(i); if (!t) return;
      this.tower.set(i, t);
      if (t.small) return;
      out.push(t.lx, t.lz, t.hw, t.hw); hs.push((t.top + t.sp * 0.45) / this.colH[i]); this.rCnt[i]++;
      this.rHm[i] = (t.top + t.sp * 0.45) / this.colH[i];
    };
    for (let i = 0; i < this.n; i++) {
      this.rOff[i] = out.length / 4;
      const w = this.bw[i], d = this.bd[i], rings = this.rings(i);
      if (!rings.length || this.polyArea(rings) / (w * d) > 0.9) { out.push(0, 0, w / 2, d / 2); hs.push(1); this.rCnt[i] = 1; addTower(i); continue; }
      const c = Math.cos(this.ba[i]), s = Math.sin(this.ba[i]);
      const cs = clamp(Math.min(w, d) / 7, 0.7, 2.0), nx = Math.min(48, Math.ceil(w / cs)), nz = Math.min(48, Math.ceil(d / cs)), sx = w / nx, sz = d / nz;
      const F = new Uint8Array(nx * nz);
      for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) {
        const lx = -w / 2 + (ix + 0.5) * sx, lz = -d / 2 + (iz + 0.5) * sz, x = this.bx[i] + lx * c - lz * s, z = this.bz[i] + lx * s + lz * c;
        let inside = this.inRing(rings[0], x, z); for (let h = 1; h < rings.length && inside; h++) if (this.inRing(rings[h], x, z)) inside = false;
        F[ix * nz + iz] = inside ? 1 : 0;
      }
      const rects = [];
      for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) {
        if (F[ix * nz + iz] !== 1) continue;
        let ez = iz; while (ez + 1 < nz && F[ix * nz + ez + 1] === 1) ez++;
        let ex = ix; for (;;) { if (ex + 1 >= nx) break; let ok = true; for (let q = iz; q <= ez; q++) if (F[(ex + 1) * nz + q] !== 1) { ok = false; break; } if (!ok) break; ex++; }
        for (let a = ix; a <= ex; a++) for (let q = iz; q <= ez; q++) F[a * nz + q] = 2;
        rects.push([(ix + ex + 1) / 2 * sx - w / 2, (iz + ez + 1) / 2 * sz - d / 2, (ex - ix + 1) * sx / 2, (ez - iz + 1) * sz / 2]);
      }
      rects.sort((a, b) => b[2] * b[3] - a[2] * a[3]);
      const keep = rects.filter((r) => r[2] * r[3] * 4 > 4).slice(0, 6);
      if (!keep.length) keep.push([0, 0, w / 2, d / 2]);
      for (const r of keep) { out.push(r[0], r[1], r[2], r[3]); hs.push(1); }
      this.rCnt[i] = keep.length;
      addTower(i);
    }
    this.rects = new Float32Array(out); this.rH = new Float32Array(hs);
  }
  inRing(R, x, z) {
    let inside = false;
    for (let k = 0, m = R.length / 2, j = m - 1; k < m; j = k++) {
      const xi = R[k * 2], zi = R[k * 2 + 1], xj = R[j * 2], zj = R[j * 2 + 1];
      if (((zi > z) !== (zj > z)) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  }
  aoMat() {
    if (this._aoMat) return this._aoMat;
    const U = this.buildUni;
    this._aoMat = new THREE.ShaderMaterial({
      uniforms: Object.assign({ uState: U.uState, uStateH: U.uStateH, uBaseT: U.uBaseT }, THREE.UniformsUtils.clone(THREE.UniformsLib.fog)), fog: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide,
      vertexShader: `attribute float aoA; attribute float bid; uniform sampler2D uState; uniform sampler2D uBaseT; uniform float uStateH; varying float vA; varying float vFd;
        void main() { vec2 suv = vec2((mod(bid, 256.0) + 0.5) / 256.0, (floor(bid / 256.0) + 0.5) / uStateH); vec4 st = texture2D(uState, suv); vA = aoA * (1.0 - st.b); vec4 mv = modelViewMatrix * vec4(position + vec3(0.0, texture2D(uBaseT, suv).r, 0.0), 1.0); vFd = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float fogNear; uniform float fogFar; varying float vA; varying float vFd; void main() { float a = vA * vA * 0.42 * (1.0 - smoothstep(fogNear, fogFar, vFd)); gl_FragColor = vec4(0.0, 0.0, 0.0, a); }`,
    });
    return this._aoMat;
  }
  setState(i) {
    const k = i * 4, D = this.stateData;
    D[k] = Math.round(clamp(this.curH[i] / this.colH[i], 0, 1) * 255);
    const dmg = this.state[i] === 0 ? 1 - this.hp[i] / this.maxHp[i] : 0.35;
    D[k + 1] = Math.round(clamp(dmg * 0.7, 0, 0.7) * 255);
    D[k + 2] = this.state[i] === 2 ? 255 : this.state[i] === 1 ? Math.round(clamp(this.colT[i] / 2.6, 0, 1) * 200) : 0;
    this.stateDirty = true;
  }
  near(ax, az, r, fn) {
    const s = ++this.stampN;
    const x0 = Math.floor((ax - r) / this.cell), x1 = Math.floor((ax + r) / this.cell), z0 = Math.floor((az - r) / this.cell), z1 = Math.floor((az + r) / this.cell);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const a = this.grid.get((x + 2000) * 5000 + (z + 2000)); if (!a) continue;
      for (const i of a) { if (this.stamp[i] === s) continue; this.stamp[i] = s; fn(i); }
    }
  }
  // vzdialenosť bodu (abs) od pôdorysu budovy (orientovaný obdĺžnik)
  dist2D(i, ax, az) {
    // kosínus a sínus natočenia budov sa predpočítajú raz (funkcia sa volá státisíckrát pri stavbe pozemkov a fasád)
    let C = this._cosA; if (!C || C.length !== this.ba.length) { const n = this.ba.length; C = this._cosA = new Float64Array(n); const S = this._sinA = new Float64Array(n); for (let k = 0; k < n; k++) { C[k] = Math.cos(this.ba[k]); S[k] = Math.sin(this.ba[k]); } }
    const dx = ax - this.bx[i], dz = az - this.bz[i], c = C[i], s = this._sinA[i];
    const lx = Math.abs(dx * c + dz * s) - this.bw[i] / 2, lz = Math.abs(-dx * s + dz * c) - this.bd[i] / 2;
    const mx = lx > 0 ? lx : 0, mz = lz > 0 ? lz : 0;
    return Math.sqrt(mx * mx + mz * mz);
  }
  occupied(ax, az, r) { let hit = false; this.near(ax, az, r + 30, (i) => { if (!hit && this.state[i] !== 2 && this.dist2D(i, ax, az) < r) hit = true; }); return hit; }
  // úsečka (lokálne súradnice) proti budovám – vráti najbližší zásah
  // test jednej budovy pre ray(): stav lúča v this._rs (čísla v poliach objektu → bez alokácie na každý zásah)
  _rayB(i) {
    const S = this._rs, H = this.curH[i], Hm = H * this.rHm[i]; if (S[4] > Hm && S[5] > Hm) return;
    const c = Math.cos(this.ba[i]), s = Math.sin(this.ba[i]);
    const dxa = S[0] - this.bx[i], dza = S[1] - this.bz[i], dxb = S[2] - this.bx[i], dzb = S[3] - this.bz[i];
    const p0 = _rp0, p1 = _rp1, lo = _rlo, hi = _rhi;
    p0[0] = dxa * c + dza * s; p0[1] = S[4]; p0[2] = -dxa * s + dza * c;
    p1[0] = dxb * c + dzb * s; p1[1] = S[5]; p1[2] = -dxb * s + dzb * c;
    let t0 = 1e9, ax2 = -1;
    for (let r = this.rOff[i], re = r + this.rCnt[i]; r < re; r++) {
      const R4 = this.rects, rx = R4[r * 4], rz = R4[r * 4 + 1], rw = R4[r * 4 + 2], rd = R4[r * 4 + 3];
      lo[0] = rx - rw; lo[1] = -1; lo[2] = rz - rd; hi[0] = rx + rw; hi[1] = H * this.rH[r]; hi[2] = rz + rd;
      let a0 = 0, a1 = S[6], ak = -1, ok = true;
      for (let k = 0; k < 3; k++) {
        const d = p1[k] - p0[k];
        if (Math.abs(d) < 1e-9) { if (p0[k] < lo[k] || p0[k] > hi[k]) { ok = false; break; } continue; }
        let ta = (lo[k] - p0[k]) / d, tb = (hi[k] - p0[k]) / d; if (ta > tb) { const tt = ta; ta = tb; tb = tt; }
        if (ta > a0) { a0 = ta; ak = k; }
        if (tb < a1) a1 = tb;
        if (a0 > a1) { ok = false; break; }
      }
      if (ok && ak >= 0 && a0 < t0) { t0 = a0; ax2 = ak; }
    }
    if (ax2 < 0) return; // začiatok vnútri budovy – ignoruj
    if (t0 < S[6]) {
      S[6] = t0; S[7] = 1;
      const sg = -Math.sign(p1[ax2] - p0[ax2]), R = this._rayHit;
      if (ax2 === 1) R.normal.set(0, sg, 0); else if (ax2 === 0) R.normal.set(c * sg, 0, s * sg); else R.normal.set(-s * sg, 0, c * sg);
      R.t = t0; R.bidx = i;
    }
  }
  ray(a, b) {
    const ox = game.world.origin.x, oz = game.world.origin.y;
    if (!this._rs) { this._rs = new Float64Array(8); /* 0–3 a/b x,z (absolútne), 4–5 výšky, 6 najbližší zásah t, 7 zásah áno/nie */ this._rayHit = { t: 0.5, bidx: 0, normal: new THREE.Vector3(), point: new THREE.Vector3(), dist: 0.5 }; }
    const S = this._rs;
    S[0] = a.x + ox; S[1] = a.z + oz; S[2] = b.x + ox; S[3] = b.z + oz; S[4] = a.y; S[5] = b.y; S[6] = 1; S[7] = 0;
    const ax = S[0], az = S[1], bx = S[2], bz = S[3];
    // prechod bunkami mriežky pozdĺž úsečky (2D DDA)
    const st = ++this.stampN, C = this.cell;
    let cx = Math.floor(ax / C), cz = Math.floor(az / C);
    const ex = Math.floor(bx / C), ez = Math.floor(bz / C);
    const dx = bx - ax, dz = bz - az;
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = dx !== 0 ? Math.abs(C / dx) : Infinity, tdz = dz !== 0 ? Math.abs(C / dz) : Infinity;
    let tmx = dx !== 0 ? ((dx > 0 ? (cx + 1) * C - ax : ax - cx * C) / Math.abs(dx)) : Infinity;
    let tmz = dz !== 0 ? ((dz > 0 ? (cz + 1) * C - az : az - cz * C) / Math.abs(dz)) : Infinity;
    for (let guard = 0; guard < 400; guard++) {
      const arr = this.grid.get((cx + 2000) * 5000 + (cz + 2000));
      if (arr) for (const i of arr) { if (this.stamp[i] === st) continue; this.stamp[i] = st; this._rayB(i); }
      if (S[7] && Math.min(tmx, tmz) > S[6]) break;
      if (cx === ex && cz === ez) break;
      if (tmx < tmz) { tmx += tdx; cx += sx; } else { tmz += tdz; cz += sz; }
    }
    if (!S[7]) return null;
    const best = this._rayHit; // zdieľaný výsledok – volajúci (physRay) ho hneď skopíruje
    best.point.lerpVectors(a, b, best.t);
    best.dist = a.distanceTo(best.point);
    return best;
  }
  // ------------------------------------------------ poškodenie a búranie
  explode(pos, R, dmg) {
    const ax = game.world.absX(pos.x), az = game.world.absZ(pos.z), rr = R * 1.7;
    this.near(ax, az, rr, (i) => {
      if (this.state[i] !== 0 || i === PRIOR.id) return;
      const d = Math.max(this.dist2D(i, ax, az), pos.y > this.curH[i] ? pos.y - this.curH[i] : 0);
      if (d > rr) return;
      this.hp[i] -= dmg * (1 - d / rr) * 1.4;
      if (this.hp[i] <= 0) this.collapse(i);
      else { this.setState(i); this.burn[i] = game.time + 18; this.burning = this.burning || new Set(); this.burning.add(i); }
    });
  }
  collapse(i) {
    this.state[i] = 1; this.colT[i] = 0;
    (this.collapsing = this.collapsing || new Set()).add(i);
    this.setState(i);
    const p = _v4.set(game.world.localX(this.bx[i]), this.bh[i] * 0.5, game.world.localZ(this.bz[i]));
    game.audio.explosion(p, 1.6);
    game.effects.shakeAt(p, 0.8);
    const n = Math.min(7, 2 + Math.floor(Math.sqrt(this.bw[i] * this.bd[i]) / 6));
    for (let k = 0; k < n; k++) this.spawnChunk(i);
  }
  spawnChunk(i) {
    if (!this.chunkMesh) {
      this.chunkMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0x8f877c }), 36);
      this.chunkMesh.count = 0; this.chunkMesh.castShadow = true; this.chunkMesh.frustumCulled = false; game.scene.add(this.chunkMesh);
    }
    if (this.chunks.length >= 36) { const old = this.chunks.shift(); game.physics.removeBody(old.body); }
    const c = Math.cos(this.ba[i]), s = Math.sin(this.ba[i]);
    const lx = rand(-0.5, 0.5) * this.bw[i], lz = rand(-0.5, 0.5) * this.bd[i];
    const ax = this.bx[i] + lx * c - lz * s, az = this.bz[i] + lx * s + lz * c;
    const sz = new THREE.Vector3(rand(1, 3), rand(0.6, 1.8), rand(1, 3)).multiplyScalar(Math.min(1.4, this.bh[i] / 8 + 0.4));
    const body = new CANNON.Body({ mass: sz.x * sz.y * sz.z * 120, collisionFilterGroup: CG.PROP, collisionFilterMask: CG.GROUND | CG.STATIC | CG.VEHICLE | CG.PROP, material: game.pmat.prop, allowSleep: true, sleepSpeedLimit: 0.3, sleepTimeLimit: 1 });
    body.addShape(new CANNON.Box(new CANNON.Vec3(sz.x / 2, sz.y / 2, sz.z / 2)));
    body.position.set(game.world.localX(ax), rand(0.5, 0.95) * this.bh[i] + 1, game.world.localZ(az));
    body.velocity.set(lx * rand(0.3, 0.8), rand(-1, 3), lz * rand(0.3, 0.8));
    body.angularVelocity.set(rand(-2, 2), rand(-2, 2), rand(-2, 2));
    body.quaternion.setFromEuler(rand(0, 1), rand(0, 6), rand(0, 1));
    body.userData = { kind: 'prop' };
    game.physics.addBody(body);
    this.chunks.push({ body, sz, t: 0 });
  }
  update(dt) {
    // padajúce budovy
    if (this.collapsing) for (const i of this.collapsing) {
      this.colT[i] += dt;
      const t = clamp(this.colT[i] / 2.6, 0, 1), e = t * t;
      const rub = Math.min(2.6, this.colH[i] * 0.16 + 0.6);
      this.curH[i] = lerp(this.colH[i], rub, e);
      this.setState(i);
      const px = game.world.localX(this.bx[i]), pz = game.world.localZ(this.bz[i]);
      const n = Math.floor(dt * 40 + Math.random());
      for (let k = 0; k < n; k++) {
        const a = rand(0, Math.PI * 2), r = rand(0.3, 0.7) * Math.max(this.bw[i], this.bd[i]);
        game.effects.smoke.emit(px + Math.cos(a) * r, rand(0.5, this.curH[i] + 1), pz + Math.sin(a) * r, Math.cos(a) * rand(2, 6), rand(0.5, 3), Math.sin(a) * rand(2, 6), rand(3, 6), 3, 12, 0.62, 0.58, 0.52, 0.55, 0.4, -0.2);
      }
      if (Math.random() < dt * 6) game.effects.addDebris(_v1.set(px + rand(-3, 3), this.curH[i], pz + rand(-3, 3)), 1);
      if (t >= 1) {
        this.state[i] = 2; this.collapsing.delete(i); this.setState(i);
        this.refit(i);
        this.burn[i] = game.time + 25; (this.burning = this.burning || new Set()).add(i);
      }
    }
    if (this.stateDirty) { this.stateTex.needsUpdate = true; this.stateDirty = false; }
    if (this.burning) for (const i of this.burning) {
      if (game.time > this.burn[i]) { this.burning.delete(i); continue; }
      if (Math.random() < dt * 5) game.effects.burn(_v1.set(game.world.localX(this.bx[i]) + rand(-2, 2), this.curH[i], game.world.localZ(this.bz[i]) + rand(-2, 2)), this.state[i] === 2 ? 0.8 : 1.6, 0.2, false);
    }
    // kusy trosiek
    if (this.chunkMesh) {
      let k = 0;
      for (const c of this.chunks) {
        c.t += dt;
        const b = c.body;
        _m1.compose(_v1.set(b.position.x, b.position.y, b.position.z), _q1.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w), c.sz);
        this.chunkMesh.setMatrixAt(k++, _m1);
      }
      this.chunkMesh.count = k; this.chunkMesh.instanceMatrix.needsUpdate = true;
    }
    // kolízne telesá okolitých budov
    this.poolT -= dt;
    const fp = game.focusPos, ax = game.world.absX(fp.x), az = game.world.absZ(fp.z);
    if (this.poolT <= 0 && Math.hypot(ax - this.lastPoolPos.x, az - this.lastPoolPos.y) > 25) { this.poolT = 0.4; this.lastPoolPos.set(ax, az); this.refreshPool(ax, az); }
    // vzdialené dlaždice nevykresľovať
    this.visT = (this.visT || 0) - dt;
    if (this.visT <= 0) {
      this.visT = 0.5;
      const air = game.cameraRig.mode === 'air' || game.cameraRig.mode === 'cockpit' || game.camera.position.y > 60;
      const vs = game.viewScale || 1;
      const lim = ((air ? clamp(game.scene.fog.far, 3200, 6500) : 1700) * vs) ** 2, limT = ((air ? 2500 : 1100) * vs) ** 2, limS = ((air ? 900 : 500) * vs) ** 2;
      const cx = game.camera.position.x, cz = game.camera.position.z, gx0 = this.base.group.position.x, gz0 = this.base.group.position.z;
      // Polsekundový predstih v smere jazdy. Aktuálny záber ostáva celý,
      // aj keď sa hráč pozerá dozadu. Objekty úplne za hmlou sa nekreslia.
      const speed = game.player.inVehicle?.body.velocity;
      const aheadX = speed ? speed.x * .55 : 0, aheadZ = speed ? speed.z * .55 : 0;
      const fog = game.scene.fog.far + 90;
      const vis = (im, L) => { const s = im.isInstancedMesh ? im.boundingSphere : im.geometry.boundingSphere; if (!s) return; const gx = s.center.x + gx0, gz = s.center.z + gz0;
        const dx = gx - cx, dz = gz - cz;
        const d2 = Math.min(dx*dx + dz*dz, (dx-aheadX)**2 + (dz-aheadZ)**2);
        im.visible = d2 < Math.min(L + 4*s.radius*s.radius, (fog + s.radius)**2);
      };
      const limAO = ((air ? 900 : 600) * vs) ** 2; // tieňovanie pri zemi (AO) ďaleko nevidno
      // Najbližší bod sektora, nie jeho stred. Pri jazde priprav plný
      // detail v predstihu, pri vzďaľovaní ho drž o 15 % dlhšie.
      const focal=game.renderer.domElement.height*game.camera.projectionMatrix.elements[5]*.5;
      const trimRange=clamp(focal*.16,95,220), balconyRange=clamp(focal*.35,265,460);
      const x=cx-gx0, z=cz-gz0;
      const distanceToSectorSq = box => {
        const dx=Math.max(0,box.min.x-x-Math.max(0,aheadX),x+Math.min(0,aheadX)-box.max.x);
        const dz=Math.max(0,box.min.z-z-Math.max(0,aheadZ),z+Math.min(0,aheadZ)-box.max.z);
        return dx*dx+dz*dz;
      };
      for (const im of this.tiles) {
        vis(im,lim);
        const ao=im.userData.ao;
        if (ao) { vis(ao,limAO); ao.visible=ao.visible && im.visible; }
        if(!im.visible)continue;
        const geo=im.geometry, box=geo.boundingBox;
        const d2=distanceToSectorSq(box), old=im.userData.lod;
        const level=d2<(trimRange*(old===0?1.15:1))**2 ? 0 :
          d2<(balconyRange*(old===1?1.15:1))**2 ? 1 : 2;
        if(old!==level){
          im.userData.lod=level;
          geo.setDrawRange(0,geo.userData.lodCounts[level]);
        }
      }
      for (const im of this.treeTiles) vis(im, limT);
      for (const im of this.lampTiles) vis(im, limS);
      // dlaždice ciest, chodníkov, obrubníkov, značenia, trávnikov a vody – dohľad podľa druhu
      if (this.roadTiles) {
        const lM = ((air ? 1600 : 670) * vs) ** 2, lN = ((air ? 600 : 320) * vs) ** 2;
        for (const m of this.roadTiles) {
          const range=m.userData.rk==='far'?lim:m.userData.rk==='mid'?lM:lN;
          m.visible=distanceToSectorSq(m.geometry.boundingBox)<Math.min(range,fog*fog);
        }
      }
    }
  }
  fitBody(b, i, r = this.rOff[i]) {
    const sh = b.shapes[0], R4 = this.rects, c = Math.cos(this.ba[i]), s = Math.sin(this.ba[i]);
    const lx = R4[r * 4], lz = R4[r * 4 + 1];
    const H = Math.max(0.3, this.curH[i] * this.rH[r]);
    sh.halfExtents.set(R4[r * 4 + 2], H / 2, R4[r * 4 + 3]);
    refitStaticBox(sh); b.updateBoundingRadius();
    b.position.set(game.world.localX(this.bx[i] + lx * c - lz * s), H / 2 + this.baseY[i], game.world.localZ(this.bz[i] + lx * s + lz * c));
    b.quaternion.setFromEuler(0, -this.ba[i], 0);
    b.aabbNeedsUpdate = true; b.userData.bidx = i;
  }
  refreshPool(ax, az) {
    const list = [];
    this.near(ax, az, 220, (i) => list.push(i));
    list.sort((p, q) => this.dist2D(p, ax, az) - this.dist2D(q, ax, az));
    const want = new Set(); let budget = this.pool.length;
    for (const i of list) { if (budget < this.rCnt[i]) break; want.add(i); budget -= this.rCnt[i]; }
    for (const [i, bs] of this.assigned) if (!want.has(i)) { for (const b of bs) { b.position.set(0, -500, 0); b.aabbNeedsUpdate = true; b.userData.bidx = -1; } this.assigned.delete(i); }
    const free = this.pool.filter((b) => b.userData.bidx === -1);
    for (const i of want) if (!this.assigned.has(i)) {
      if (free.length < this.rCnt[i]) break;
      const bs = []; for (let r = this.rOff[i]; r < this.rOff[i] + this.rCnt[i]; r++) { const b = free.pop(); this.fitBody(b, i, r); bs.push(b); }
      this.assigned.set(i, bs);
    }
  }
  refit(i) { const bs = this.assigned.get(i); if (bs) bs.forEach((b, k) => this.fitBody(b, i, this.rOff[i] + k)); }
  onShift() { this.lastPoolPos.set(1e9, 1e9); } // telesá posunul už Game.shiftOrigin (prepočet tvarov netreba)
  reset() {
    for (let i = 0; i < this.n; i++) {
      if (this.state[i] === 0 && this.hp[i] === this.maxHp[i]) continue;
      this.state[i] = 0; this.hp[i] = this.maxHp[i]; this.curH[i] = this.colH[i]; this.burn[i] = 0; this.colT[i] = 0;
      this.setState(i);
      this.refit(i);
    }
    if (this.collapsing) this.collapsing.clear();
    if (this.burning) this.burning.clear();
    for (const c of this.chunks) game.physics.removeBody(c.body);
    this.chunks.length = 0;
  }
  // ------------------------------------------------ hranica mapy
  buildBorder(group) {
    const B = PDATA.border;
    this.borderPts = B;
    const cx = (B[0][0] + B[2][0]) / 2, cz = (B[0][1] + B[2][1]) / 2;
    this.bsign = 1; const tmp = new THREE.Vector3(); this.bsign = this.outside(cx, cz, tmp) > 0 ? -1 : 1;
    const mat = new THREE.MeshBasicMaterial({ color: 0xff4030, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, fog: true });
    for (let k = 0; k < 4; k++) {
      const [x1, z1] = B[k], [x2, z2] = B[(k + 1) % 4], len = Math.hypot(x2 - x1, z2 - z1);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 400), mat);
      m.position.set((x1 + x2) / 2, 200, (z1 + z2) / 2); m.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
      m.visible = false; // stará hranica dátového výrezu (nahradila ju hranica hrateľnej mapy) – nekresliť červený závoj na oblohe
      group.add(m);
    }
  }
  // vráti vzdialenosť za hranicou (>0 = mimo) a normálu von
  outside(ax, az, out) {
    const B = this.borderPts; let worst = -1e9;
    for (let k = 0; k < 4; k++) {
      const [x1, z1] = B[k], [x2, z2] = B[(k + 1) % 4], len = Math.hypot(x2 - x1, z2 - z1);
      const sg = this.bsign || 1, nx = sg * (z2 - z1) / len, nz = -sg * (x2 - x1) / len;
      const d = (ax - x1) * nx + (az - z1) * nz;
      if (d > worst) { worst = d; out.set(nx, 0, nz); }
    }
    return worst;
  }
  streetAt(ax, az) {
    let best = '', bd = 22 * 22;
    const seen = new Set();
    for (const ox of [-25, 25]) for (const oz of [-25, 25]) {
      const a = this.rgrid.get(this.key(ax + ox, az + oz, 100)); if (!a) continue;
      for (const li of a) {
        if (seen.has(li)) continue; seen.add(li);
        const L = this.lines[li]; if (!L.name || L.cls > 9) continue;
        const p = L.pts;
        for (let k = 0; k < p.length - 2; k += 2) {
          const x1 = p[k], z1 = p[k + 1], dx = p[k + 2] - x1, dz = p[k + 3] - z1, l2 = dx * dx + dz * dz || 1;
          const t = clamp(((ax - x1) * dx + (az - z1) * dz) / l2, 0, 1);
          const d = (x1 + dx * t - ax) ** 2 + (z1 + dz * t - az) ** 2;
          if (d < bd) { bd = d; best = L.name; }
        }
      }
    }
    return best;
  }
}
