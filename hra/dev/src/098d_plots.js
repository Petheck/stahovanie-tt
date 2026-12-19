
// =====================================================================
//  POZEMKY – oplotenie rodinných domov (pletivo, drevený plot, kovové tyče,
//  múrik, živý plot), vráta a bránky (E), stromy pri uliciach, kríky
// =====================================================================
const F_WIRE = 0, F_WOOD = 1, F_BARS = 2, F_WALL = 3, F_HEDGE = 4, F_GATE_BARS = 5, F_GATE_WOOD = 6, F_PANEL = 7;
const F_H = [1.6, 1.35, 1.5, 1.7, 1.5, 1.5, 1.4, 2.0];
const F_NAMES = ['pletivo', 'drevený plot', 'kovový plot', 'múr', 'živý plot', 'kovová brána', 'drevená brána', 'betónový plot'];
// Niektoré mapové body kmeňov sú priamo na osi Žilinskej. Pri načítaní
// presuň celý strom (model aj kolíziu) na voľný okraj tej istej ulice.
// Zdrojové body mapy a poradie inštancií sa nemenia.
function clearDistrictRoads(city, items) {
  const moved = [];
  for (let i=0; i<city.vegItems.length; i+=4) {
    const x=items[i], z=items[i+1];
    if (!inDistrict(x,z)) continue;
    const r=city.nearestRoad(x,z,5,1,12);
    if (!r) continue;
    const road=city.lines[r.li], half=ROAD_CLS[road.cls].w/2;
    if (r.d >= half+.35) continue;
    const j=r.seg*2, p=road.pts;
    const dx=p[j+2]-p[j], dz=p[j+3]-p[j+1], len=Math.hypot(dx,dz);
    if (len < .01) continue;
    const ux=dx/len, uz=dz/len;
    const side=(z-r.z)*ux-(x-r.x)*uz < 0 ? -1 : 1;
    const edge=half+((road.flags & 1) ? 3.6 : 1.6);
    // Pri križovatke môže prvá krajnica ležať na súbežnom chodníku.
    search: for (const extra of [0,2.5,5,7.5]) for (const sign of [side,-side]) for (const offset of [0,3,-3,6,-6,9,-9,12,-12,15,-15]) {
      const verge=edge+extra;
      const px=r.x-uz*sign*verge+ux*offset, pz=r.z+ux*sign*verge+uz*offset;
      if (!inDistrict(px,pz) || city.occupied(px,pz,1.3)) continue;
      const near=city.nearestRoad(px,pz,7,1,14);
      if (near && near.d < ROAD_CLS[city.lines[near.li].cls].w/2+.75) continue;
      if (city.nearestRoad(px,pz,9,8,2.1)) continue;
      if (moved.some(k=>(items[k]-px)**2+(items[k+1]-pz)**2<6.25)) continue;
      items[i]=px; items[i+1]=pz;
      moved.push(i);
      break search;
    }
  }
  return moved.length;
}

function fenceTextures() {
  if (CITY_TEX.wire) return CITY_TEX;
  CITY_TEX.wire = canvasTex(128, (g, s, h) => {
    g.clearRect(0, 0, s, h); g.strokeStyle = 'rgba(110,150,112,1)'; g.lineWidth = 1.6;
    for (let k = -h; k < s + h; k += 9) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.stroke(); g.beginPath(); g.moveTo(k + h, 0); g.lineTo(k, h); g.stroke(); }
    g.fillStyle = '#5c7a60'; g.fillRect(0, 0, 5, h); g.fillRect(0, 2, s, 2); g.fillRect(0, h - 4, s, 2);
  }, { h: 96 });
  // betónový panelový plot: pole 2 m (u = 0..1), štyri panely nad sebou, stĺpik vľavo
  CITY_TEX.panel = canvasTex(256, (g, s, h) => {
    g.fillStyle = '#a9a7a1'; g.fillRect(0, 0, s, h);
    for (let k = 0; k < 900; k++) { const v = 150 + Math.random() * 40; g.fillStyle = `rgba(${v},${v - 2},${v - 6},0.35)`; g.fillRect(Math.random() * s, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3); }
    for (let r = 1; r < 4; r++) { const y = h * r / 4; g.fillStyle = 'rgba(70,68,64,0.55)'; g.fillRect(0, y - 1, s, 2); g.fillStyle = 'rgba(220,218,212,0.35)'; g.fillRect(0, y + 1, s, 2); }
    g.fillStyle = '#8f8d87'; g.fillRect(0, 0, 14, h); g.fillStyle = 'rgba(40,38,35,0.35)'; g.fillRect(14, 0, 3, h);
    for (let k = 0; k < 40; k++) { g.fillStyle = 'rgba(60,70,55,0.12)'; g.fillRect(Math.random() * s, h * (0.85 + Math.random() * 0.15), 6, 4); } // špina pri zemi
  }, { h: 256 });
  CITY_TEX.wood = canvasTex(256, (g, s, h) => {
    g.clearRect(0, 0, s, h); g.fillStyle = '#6b4a2e'; g.fillRect(0, h * 0.22, s, 9); g.fillRect(0, h * 0.72, s, 9);
    const n = 16, w = s / n;
    for (let i = 0; i < n; i++) { const v = 130 + Math.random() * 40; g.fillStyle = `rgb(${v},${v * 0.72},${v * 0.45})`; g.beginPath(); g.moveTo(i * w + 2, h); g.lineTo(i * w + 2, 8); g.lineTo(i * w + w / 2 - 1, 0); g.lineTo(i * w + w - 4, 8); g.lineTo(i * w + w - 4, h); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(i * w + w - 7, 8, 3, h); }
  }, { h: 128 });
  CITY_TEX.bars = canvasTex(256, (g, s, h) => {
    g.clearRect(0, 0, s, h); g.fillStyle = '#5a5f64';
    g.fillRect(0, 0, 8, h); g.fillRect(0, 6, s, 6); g.fillRect(0, h - 18, s, 6);
    for (let x = 14; x < s; x += 16) { g.fillRect(x, 6, 4, h - 6); g.beginPath(); g.moveTo(x - 2, 8); g.lineTo(x + 2, 0); g.lineTo(x + 6, 8); g.fill(); }
  }, { h: 128 });
  CITY_TEX.leaf = canvasTex(128, (g, s) => {
    g.fillStyle = '#6f9a4e'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 1400; i++) { const v = Math.random(); g.fillStyle = v > 0.5 ? `rgba(170,210,110,${Math.random() * 0.45})` : `rgba(20,50,10,${Math.random() * 0.35})`; g.beginPath(); g.arc(Math.random() * s, Math.random() * s, 1 + Math.random() * 3, 0, 7); g.fill(); }
  });
  return CITY_TEX;
}
// geometrie rastlín (nízky počet trojuholníkov, farby vo vrcholoch)
let VEG_GEOS = null;
function vegGeos() {
  if (VEG_GEOS) return VEG_GEOS;
  VEG_GEOS = vegBushGeos();
  return VEG_GEOS;
}
// inštancie rastlín po dlaždiciach a druhoch: items = [x, z, druh, mierka, ...]
function plantInstances(group, items, mat, list, tileSize = 800, colFn = null, depthMat = null) {
  const G = vegGeos(), tiles = new Map();
  for (let i = 0; i < items.length; i += 4) { const k = (Math.floor(items[i] / tileSize) + 200) * 1000 + Math.floor(items[i + 1] / tileSize) + 200 + '|' + items[i + 2]; let a = tiles.get(k); if (!a) tiles.set(k, a = []); a.push(i); }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), col = new THREE.Color();
  for (const [k, idx] of tiles) {
    const sp = k.split('|')[1], im = new THREE.InstancedMesh(G[sp], mat, idx.length);
    idx.forEach((i, c) => {
      const sc = items[i + 3]; m4.compose(pv.set(items[i], TERR.hObj(items[i],items[i+1]), items[i + 1]), q.setFromAxisAngle(UP, (i * 1.7) % 6.28), sv.set(sc, sc * (0.92 + (i % 7) * 0.03), sc)); im.setMatrixAt(c, m4);
      if (colFn) colFn(col, i, sp); else { const v = 0.86 + ((i * 13) % 17) / 70; col.setRGB(v * (0.97 + (i % 5) * 0.015), v, v * 0.95); }
      im.setColorAt(c, col);
    });
    im.computeBoundingSphere(); im.castShadow = sp !== 'flower'; if (depthMat) im.customDepthMaterial = depthMat; group.add(im); list.push(im);
  }
}
class Plots {
  constructor(city, group) {
    this.city = city; this.group = group;
    const T = fenceTextures();
    // stavová textúra úsekov (R = 255 stojí, 0 zničený / otvorený)
    this.secs = { x1: [], z1: [], x2: [], z2: [], t: [] };
    this.gates = [];
    this.trees = []; this.bushes = []; this.flowers = [];
    this.build();
    const n = this.secs.t.length;
    this.n = n;
    const SW = 512, SH = Math.max(1, Math.ceil(n / SW));
    this.stData = new Uint8Array(SW * SH * 4); for (let i = 0; i < n; i++) this.stData[i * 4] = 255;
    this.stTex = new THREE.DataTexture(this.stData, SW, SH, THREE.RGBAFormat); this.stTex.magFilter = this.stTex.minFilter = THREE.NearestFilter; this.stTex.needsUpdate = true;
    const uni = { uFS: { value: this.stTex }, uFH: { value: SH } };
    const inj = (sh) => {
      sh.uniforms.uFS = uni.uFS; sh.uniforms.uFH = uni.uFH;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float fid; uniform sampler2D uFS; uniform float uFH;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 fs = texture2D(uFS, vec2((mod(fid, 512.0) + 0.5) / 512.0, (floor(fid / 512.0) + 0.5) / uFH));\nif (fs.r < 0.5) transformed = vec3(0.0, -50.0, 0.0);');
    };
    const mk = (o) => { const m = new THREE.MeshLambertMaterial(o); m.onBeforeCompile = inj; return m; };
    this.mats = [
      mk({ map: T.wire, alphaTest: 0.08, alphaToCoverage: true, side: THREE.DoubleSide }),
      mk({ map: T.wood, alphaTest: 0.15, alphaToCoverage: true, side: THREE.DoubleSide }),
      mk({ map: T.bars, alphaTest: 0.12, alphaToCoverage: true, side: THREE.DoubleSide }),
      mk({ map: cityTextures().plaster, color: 0xd9d2c4 }),
      mk({ map: T.leaf, color: 0xffffff }),
    ];
    this.mats[F_GATE_BARS] = this.mats[F_BARS]; this.mats[F_GATE_WOOD] = this.mats[F_WOOD];
    this.mats[F_PANEL] = mk({ map: T.panel, color: 0xffffff });
    this.buildMeshes();
    this.buildVeg();
    // fyzika – len úseky okolo hráča
    this.pool = []; this.assigned = new Map(); this.lastPos = new THREE.Vector2(1e9, 1e9);
    for (let i = 0; i < 220; i++) {
      const b = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: game.pmat.static, collisionFilterGroup: CG.STATIC, collisionFilterMask: MASK_ALL });
      b.addShape(new CANNON.Box(new CANNON.Vec3(1, 1, 0.1))); b.position.set(0, -600, 0); b.userData = { kind: 'fence', fid: -1 };
      game.physics.addBody(b); this.pool.push(b);
    }
    this.live = new Map(); // brány s animáciou v okolí hráča
  }
  // ------------------------------------------------ výpočet pozemkov
  build() {
    const city = this.city, S = this.secs;
    const addSection = (x1, z1, x2, z2, t) => {
      const L = Math.hypot(x2 - x1, z2 - z1); if (L < 0.4) return;
      const n = Math.max(1, Math.ceil(L / 3));
      for (let k = 0; k < n; k++) { S.x1.push(x1 + (x2 - x1) * k / n); S.z1.push(z1 + (z2 - z1) * k / n); S.x2.push(x1 + (x2 - x1) * (k + 1) / n); S.z2.push(z1 + (z2 - z1) * (k + 1) / n); S.t.push(t); }
    };
    // Vyrež iba kolidujúci úsek ešte pred priradením ID a delením na
    // diely. Zvyšok oplotenia končí s rezervou za hranou asfaltu.
    const addRun = (x1,z1,x2,z2,t) => {
      const pad=(t===F_HEDGE ? .4 : t===F_WALL || t===F_PANEL ? .14 : .08)+.45;
      city.roadSpace.outside(x1,z1,x2,z2,pad,(a,b,c,d)=>addSection(a,b,c,d,t));
    };
    // skutočné ploty a múry z mapových dát
    { const d = PDATA.il; if (d) for (let i = 0; i < d.length;) { const t = d[i], n = d[i + 1]; i += 2; const pts = []; for (let k = 0; k < n; k++) pts.push(d[i + k * 2] / 2, d[i + k * 2 + 1] / 2); i += n * 2;
      if (t !== 3 && t !== 4) continue;
      if (pts.some((v, k) => k % 2 === 0 && inBaseAbs(v, pts[k + 1]))) continue;
      // typ plotu overený na fotkách (098zz_v01zilinska.js) má prednosť pred náhodným výberom
      const ov = typeof v01FenceType === 'function' ? v01FenceType(pts, t) : -1;
      const ft = ov >= 0 ? ov : t === 4 ? F_WALL : hash01(n, Math.round(pts[0])) < 0.6 ? F_WIRE : F_WOOD;
      for (let k = 0; k < pts.length - 2; k += 2) addRun(pts[k], pts[k + 1], pts[k + 2], pts[k + 3], ft); } }
    // ploty overené na fotkách, ktoré v mapových dátach chýbajú (098zz_v01zilinska.js)
    if (typeof v01ExtraFences === 'function') for (const [ft, pts] of v01ExtraFences()) for (let k = 0; k < pts.length - 2; k += 2) addRun(pts[k], pts[k + 1], pts[k + 2], pts[k + 3], ft);
    let plots = 0;
    for (let i = 0; i < city.n; i++) {
      // Nahradené budovy stanice nemajú vlastný dvor ani plot cez priechod.
      if (city.heroSkip?.has(i) || inBaseAbs(city.bx[i],city.bz[i]) || city.cls[i] !== 0 || city.centre.fronts.has(i)) continue;
      const w = city.bw[i], d = city.bd[i]; if (w * d > 450 || w * d < 40) continue;
      const cx = city.bx[i], cz = city.bz[i], c = Math.cos(city.ba[i]), s = Math.sin(city.ba[i]);
      const P = (lx, lz) => [cx + lx * c - lz * s, cz + lx * s + lz * c];
      // cesty a budovy v okolí (raz pre celý pozemok)
      const segs = [], seen = new Set();
      for (const ox of [-60, 0, 60]) for (const oz of [-60, 0, 60]) {
        const a = city.rgrid.get(city.key(cx + ox, cz + oz, 100)); if (!a) continue;
        for (const li of a) { if (seen.has(li)) continue; seen.add(li); const L = city.lines[li]; const rc = ROAD_CLS[L.cls]; if (!rc || L.cls >= 20 || L.cls === 12) continue;
          const lim = rc.w / 2 + ((L.flags & 1) ? 2.9 : 0.7); const p = L.pts;
          for (let k = 0; k < p.length - 2; k += 2) if (Math.min(p[k], p[k + 2]) < cx + 45 && Math.max(p[k], p[k + 2]) > cx - 45 && Math.min(p[k + 1], p[k + 3]) < cz + 45 && Math.max(p[k + 1], p[k + 3]) > cz - 45) segs.push(p[k], p[k + 1], p[k + 2], p[k + 3], lim); }
      }
      const blds = []; city.near(cx, cz, 45, (j) => { if (j !== i) blds.push(j); });
      const onRoad = (x, z) => { for (let k = 0; k < segs.length; k += 5) { const x1 = segs[k], z1 = segs[k + 1], dx = segs[k + 2] - x1, dz = segs[k + 3] - z1, l2 = dx * dx + dz * dz || 1; const t = clamp(((x - x1) * dx + (z - z1) * dz) / l2, 0, 1); if ((x1 + dx * t - x) ** 2 + (z1 + dz * t - z) ** 2 < segs[k + 4] ** 2) return true; } return false; };
      const inBld = (x, z) => { for (const j of blds) if (city.dist2D(j, x, z) < 0.4) return true; return false; };
      const e0 = [w / 2, w / 2, d / 2, d / 2], sideL = [d, d, w, w];
      const lim = [0, 0, 0, 0], why = ['', '', '', ''];
      for (let k = 0; k < 4; k++) {
        const nx = k < 2 ? (k ? 1 : -1) : 0, nz = k >= 2 ? (k === 3 ? 1 : -1) : 0;
        lim[k] = e0[k] + 5 + hash01(i, 50 + k) * 3; why[k] = 'max';
        for (let st = e0[k] + 0.7; st < lim[k]; st += 0.7) {
          let road = false, bl = false;
          for (const f of [-0.45, 0, 0.45]) {
            const tl = f * sideL[k];
            const [x, z] = P(nx ? nx * st : tl, nz ? nz * st : tl);
            if (onRoad(x, z)) road = true; else if (inBld(x, z)) bl = true;
          }
          if (road) { lim[k] = st - 0.5; why[k] = 'road'; break; }
          if (bl) { lim[k] = e0[k] + (st - e0[k]) * 0.5; why[k] = 'bld'; break; }
        }
      }
      if (!why.includes('road')) continue;
      const open = lim.map((l, k) => l - e0[k] < 1.1);
      // typ oplotenia
      const hr = hash01(i, 60), type = hr < 0.35 ? F_WIRE : hr < 0.55 ? F_WOOD : hr < 0.75 ? F_BARS : hr < 0.85 ? F_WALL : F_HEDGE;
      const gtype = type === F_WOOD || type === F_HEDGE ? F_GATE_WOOD : F_GATE_BARS;
      // rohy pozemku
      const corners = [P(-lim[0], -lim[2]), P(lim[1], -lim[2]), P(lim[1], lim[3]), P(-lim[0], lim[3])];
      // strany: 0 (-x): rohy 3→0, 1 (+x): 1→2, 2 (-z): 0→1, 3 (+z): 2→3
      const sideC = [[3, 0], [1, 2], [0, 1], [2, 3]];
      // vráta na najbližšej strane do ulice
      let gk = -1; for (let k = 0; k < 4; k++) if (why[k] === 'road' && !open[k] && (gk < 0 || lim[k] - e0[k] < lim[gk] - e0[gk])) gk = k;
      for (let k = 0; k < 4; k++) {
        if (open[k]) continue;
        const [a, b] = sideC[k], A = corners[a], B = corners[b], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
        if (k !== gk || L < 6.5) { addRun(A[0], A[1], B[0], B[1], type); continue; }
        const ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L;
        const g0 = clamp(L * 0.5 - 2.2 + (hash01(i, 61) - 0.5) * L * 0.4, 0.8, L - 5.6);
        addRun(A[0], A[1], A[0] + ux * g0, A[1] + uz * g0, type);
        // vráta (2 krídla po 1.6 m) a bránka (1 m)
        this.addGate(A[0] + ux * g0, A[1] + uz * g0, ux, uz, 3.2, gtype, 2, cx, cz);
        const d0 = g0 + 3.6;
        this.addGate(A[0] + ux * d0, A[1] + uz * d0, ux, uz, 1.0, gtype, 1, cx, cz);
        addRun(A[0] + ux * (d0 + 1.0), A[1] + uz * (d0 + 1.0), B[0], B[1], type);
      }
      // kríky pri plote vo vnútri pozemku
      for (let q = 0; q < 3; q++) {
        const k = Math.floor(hash01(i, 70 + q) * 4); if (open[k]) continue;
        const f = (hash01(i, 80 + q) - 0.5) * 0.8;
        const nx = k < 2 ? (k ? 1 : -1) : 0, nz = k >= 2 ? (k === 3 ? 1 : -1) : 0, st = lim[k] - 0.9, tl = f * (k < 2 ? lim[2] + lim[3] : lim[0] + lim[1]);
        const [x, z] = P(nx ? nx * st : tl, nz ? nz * st : tl);
        if (!inBld(x, z) && city.dist2D(i, x, z) > 1) this.bushes.push(x, z, hash01(i, 95 + q) < 0.25 ? 'box' : hash01(i, 96 + q) < 0.3 ? 'bloom' : 'bush', 0.7 + hash01(i, 90 + q) * 0.7);
      }
      // kvetinové záhony pri dome
      if (hash01(i, 120) < 0.45) for (let q = 0; q < 6; q++) {
        const side = hash01(i, 121) < 0.5 ? -1 : 1, lx = (q / 5 - 0.5) * w * 0.8, lz = side * (d / 2 + 0.7);
        const [x, z] = P(lx, lz); if (!inBld(x, z) && !onRoad(x, z)) this.flowers.push(x, z, 'flower', 0.8 + hash01(i, 130 + q) * 0.5);
      }
      plots++;
    }
    this.plotCount = plots;
  }
  addGate(x, z, ux, uz, w, type, leaves, cx, cz) {
    // Otvor vjazdu nechaj voľný, ak by cez cestu išlo krídlo brány.
    if(this.city.roadSpace.blocked(x,z,.55,x+ux*w,z+uz*w))return;
    const S = this.secs, id0 = S.t.length;
    // statické krídla (v zatvorenom stave), každé krídlo ako jeden úsek
    const lw = w / leaves;
    for (let k = 0; k < leaves; k++) { S.x1.push(x + ux * lw * k); S.z1.push(z + uz * lw * k); S.x2.push(x + ux * lw * (k + 1)); S.z2.push(z + uz * lw * (k + 1)); S.t.push(type); }
    // smer dovnútra pozemku (krídla sa otvárajú dnu)
    const mx = x + ux * w / 2, mz = z + uz * w / 2; let nx = -uz, nz = ux; if ((cx - mx) * nx + (cz - mz) * nz < 0) { nx = -nx; nz = -nz; }
    this.gates.push({ x, z, ux, uz, w, type, leaves, id0, nx, nz, open: 0, target: 0, live: null, door: leaves === 1 });
  }
  // ------------------------------------------------ geometria po dlaždiciach
  buildMeshes() {
    const S = this.secs, tiles = new Map(), T = 600;
    for (let i = 0; i < S.t.length; i++) { const k = this.city.key((S.x1[i] + S.x2[i]) / 2, (S.z1[i] + S.z2[i]) / 2, T); let a = tiles.get(k); if (!a) tiles.set(k, a = []); a.push(i); }
    this.tiles = [];
    this.grid = new Map();
    for (let i = 0; i < S.t.length; i++) { const k = this.city.key((S.x1[i] + S.x2[i]) / 2, (S.z1[i] + S.z2[i]) / 2, 20); let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(i); }
    for (const [, list] of tiles) {
      const byT = {};
      for (const i of list) {
        const t = S.t[i], key = t === F_GATE_BARS ? F_BARS : t === F_GATE_WOOD ? F_WOOD : t;
        const b = byT[key] || (byT[key] = { p: [], uv: [], n: [], f: [] });
        const x1 = S.x1[i], z1 = S.z1[i], x2 = S.x2[i], z2 = S.z2[i], L = Math.hypot(x2 - x1, z2 - z1), h = F_H[t];
        if (key === F_WALL || key === F_HEDGE || key === F_PANEL) {
          const th = key === F_WALL ? 0.13 : key === F_PANEL ? 0.07 : 0.4, ux = (x2 - x1) / L, uz = (z2 - z1) / L, nx = -uz * th, nz = ux * th;
          const q = [[x1 + nx, z1 + nz], [x2 + nx, z2 + nz], [x2 - nx, z2 - nz], [x1 - nx, z1 - nz]];
          const face = (a, bb, y0, y1, nnx, nny, nnz, u0, u1) => { b.p.push(a[0], y0, a[1], bb[0], y0, bb[1], bb[0], y1, bb[1], a[0], y0, a[1], bb[0], y1, bb[1], a[0], y1, a[1]); for (let r = 0; r < 6; r++) { b.n.push(nnx, nny, nnz); b.f.push(i); } b.uv.push(u0, y0 / 2, u1, y0 / 2, u1, y1 / 2, u0, y0 / 2, u1, y1 / 2, u0, y1 / 2); };
          face(q[0], q[1], 0, h, -uz, 0, ux, 0, L / 2); face(q[2], q[3], 0, h, uz, 0, -ux, 0, L / 2);
          face(q[1], q[2], 0, h, ux, 0, uz, 0, th); face(q[3], q[0], 0, h, -ux, 0, -uz, 0, th);
          // vrch
          b.p.push(q[0][0], h, q[0][1], q[2][0], h, q[2][1], q[1][0], h, q[1][1], q[0][0], h, q[0][1], q[3][0], h, q[3][1], q[2][0], h, q[2][1]);
          for (let r = 0; r < 6; r++) { b.n.push(0, 1, 0); b.f.push(i); } b.uv.push(0, 0, 0.2, 0.2, 0.2, 0, 0, 0, 0, 0.2, 0.2, 0.2);
        } else {
          const u1 = L / 2.5;
          b.p.push(x1, 0, z1, x2, 0, z2, x2, h, z2, x1, 0, z1, x2, h, z2, x1, h, z1);
          const nx = -(z2 - z1) / L, nz = (x2 - x1) / L;
          for (let r = 0; r < 6; r++) { b.n.push(nx, 0, nz); b.f.push(i); }
          b.uv.push(0, 0, u1, 0, u1, 1, 0, 0, u1, 1, 0, 1);
        }
      }
      for (const key in byT) {
        const b = byT[key], g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(b.n, (v) => Math.round(v * 127)), 3, true));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
        g.setAttribute('fid', new THREE.Float32BufferAttribute(b.f, 1));
        g.computeBoundingSphere(); freeAfterUpload(g);
        const m = new THREE.Mesh(g, this.mats[key]); m.receiveShadow = true; m.castShadow = +key === F_WALL || +key === F_HEDGE || +key === F_PANEL;
        this.group.add(m); this.tiles.push(m);
      }
    }
  }
  // ------------------------------------------------ stromy pri uliciach, v parkoch, kríky
  buildVeg() {
    const city = this.city, trees = [];
    // aleje pozdĺž mestských ulíc
    for (const L of city.lines) {
      if (!(L.flags & 1) || L.cls < 2 || L.cls > 5) continue;
      const p = L.pts, hw = ROAD_CLS[L.cls].w / 2; let acc = 0, next = 8;
      for (let k = 0; k < p.length - 2; k += 2) {
        const x1 = p[k], z1 = p[k + 1], dx = p[k + 2] - x1, dz = p[k + 3] - z1, len = Math.hypot(dx, dz); if (len < 0.1) continue;
        const ux = dx / len, uz = dz / len;
        while (next < acc + len) {
          const t = next - acc;
          for (const sg of [-1, 1]) {
            const x = x1 + ux * t - uz * (hw + 3.6) * sg, z = z1 + uz * t + ux * (hw + 3.6) * sg;
            if (city.occupied(x, z, 2.2)) continue;
            const r = city.nearestRoad(x, z, 9, 1, 12); if (r && r.d < ROAD_CLS[city.lines[r.li].cls].w / 2 + 1.5) continue;
            trees.push(x, z, L.cls <= 3 && hash01(k, 3) < 0.25 ? 'poplar' : hash01(k + (sg > 0 ? 1 : 0), acc | 0) < 0.6 ? 'lime' : 'maple', 0.8 + hash01(k, acc | 0) * 0.35);
          }
          next += 13 + hash01(k, acc | 0) * 6;
        }
        acc += len;
      }
    }
    // výsadba: parky (háje, kríky, záhony, živé ploty), voľné trávniky, pásy pri fasádach, cintoríny
    this.beds = [];
    { const t0 = performance.now(); this.plantStats = vegPlanting(city, trees, this.bushes, this.beds); this.plantStats.ms = Math.round(performance.now() - t0); }
    // inštancie: stromy (mesto + ulice + parky), kríky, kvety
    this.treeTiles = []; this.bushTiles = [];
    // Pred kinom je otvorený trávnik s fontánou. Ponechaj mapované stromy.
    for(const list of [trees,this.bushes,this.beds]){
      let n=0;
      for(let j=0;j<list.length;j+=4){
        const x=list[j],z=list[j+1];
        if(x>-3589 && x<-3542 && z>1286 && z<1333) {
          const u=-(x+3547)*.654+(z-1315.25)*.756;
          const d=-(x+3547)*.756-(z-1315.25)*.654;
          if(u>-2 && u<20 && d>0 && d<29)continue;
        }
        for(let l=0;l<4;l++)list[n++]=list[j+l];
      }
      list.length=n;
    }
    const allTrees = city.vegItems.concat(trees);
    // stromy: detailné 3D (kmeň, vetvy, karty listov) okolo kamery, ďalej impostory
    squarePlanting(allTrees,this.bushes,this.beds);
    // Odstráň iba odvodenú nízku zeleň v dláždenej pešej zóne, ponechaj mapové stromy.
    for(const list of [this.beds,this.bushes,this.flowers]) {
      let write=0;
      for(let j=0;j<list.length;j+=4) {
        const x=list[j],z=list[j+1];
        if (city.roadSpace.blocked(x,z,list===this.bushes ? .75 : .2))continue;
        if (x>-3960 && x<-3660 && z>1280 && z<1560) {
          const r=city.nearestRoad(x,z,8,8,11);
          if (r && r.d<city.lines[r.li].apron) continue;
        }
        for(let k=0;k<4;k++) list[write++]=list[j+k];
      }
      list.length=write;
    }
    priorPlanting(allTrees,this.bushes,this.beds);
    for(const [x,z] of city.centre.saplings)allTrees.push(x,z,'maple',.64);
    this.roadTreesMoved = clearDistrictRoads(city, allTrees);
    this.veg = new VegTrees(this.group, allTrees); this.treeTiles = this.veg.tiles;
    { const w = game.world, v = this.veg;
      if (w.conifers) { w.conifers.geometry = v.loGeo.spruce; w.conifers.material = v.loMatFar; w.conifers.customDepthMaterial = v.loDepthFar; }
      if (w.decids) { w.decids.geometry = v.loGeo.round; w.decids.material = v.loMatFar; w.decids.customDepthMaterial = v.loDepthFar; } }
    const VM = vegMaterials();
    plantInstances(this.group, this.bushes, VM.leafBush, this.bushTiles, 144, null, VM.dBush);
    // Aj záhony pred rodinnými domami používajú atlas rastlín. Nechávame ich na pôvodných miestach.
    for(let i=0;i<this.flowers.length;i+=4){
      const slot=10+Math.floor(hash01(i,308)*4)%4;
      this.beds.push(this.flowers[i],this.flowers[i+1],slot,this.flowers[i+3]);
    }
    this.bedTiles = []; vegBedInstances(this.group, this.beds, this.bedTiles);
    this.treeCount = allTrees.length / 4; this.bushCount = this.bushes.length / 4;
  }
  // ------------------------------------------------ za behu
  setSec(i, on) { this.stData[i * 4] = on ? 255 : 0; this.stDirty = true; }
  secAlive(i) { return this.stData[i * 4] > 0; }
  breakSec(i, how) {
    const S = this.secs, t = S.t[i];
    const g = this.gateOf(i) ? this.gates.find((gg) => i >= gg.id0 && i < gg.id0 + gg.leaves) : null;
    if (g ? g.broken : !this.secAlive(i)) return;
    if (g) { g.broken = true; if (g.live) this.unloadGate(g); for (let k = 0; k < g.leaves; k++) this.setSec(g.id0 + k, false); }
    else this.setSec(i, false);
    const b = this.assigned.get(i); if (b) { b.position.set(0, -600, 0); b.aabbNeedsUpdate = true; b.userData.fid = -1; this.assigned.delete(i); }
    const p = _v1.set(game.world.localX((S.x1[i] + S.x2[i]) / 2), 0.8, game.world.localZ((S.z1[i] + S.z2[i]) / 2));
    if (t === F_WOOD || t === F_GATE_WOOD || t === F_HEDGE) for (let k = 0; k < 4; k++) game.effects.addDebris(p, 0.6);
    game.audio.impact(p, t !== F_HEDGE && t !== F_WOOD && t !== F_GATE_WOOD);
    if (how === 'cut') game.audio.ui(2400, 0.05, 'square', 0.05);
  }
  // úsek plotu zasiahnutý úsečkou (lokálne súradnice) – pre nožnice a sekeru
  pick(a, b, maxD = 2.6) {
    const S = this.secs, ox = game.world.origin.x, oz = game.world.origin.y;
    const ax = a.x + ox, az = a.z + oz, bx = b.x + ox, bz = b.z + oz;
    let best = -1, bt = 1;
    for (const dx of [-20, 0, 20]) for (const dz of [-20, 0, 20]) {
      const arr = this.grid.get(this.city.key(ax + dx, az + dz, 20)); if (!arr) continue;
      for (const i of arr) {
        if (!this.secAlive(i)) continue;
        // priesečník úsečiek v pôdoryse
        const x1 = S.x1[i], z1 = S.z1[i], ex = S.x2[i] - x1, ez = S.z2[i] - z1, rx = bx - ax, rz = bz - az;
        const den = rx * ez - rz * ex; if (Math.abs(den) < 1e-6) continue;
        const t = ((x1 - ax) * ez - (z1 - az) * ex) / den, u = ((x1 - ax) * rz - (z1 - az) * rx) / den;
        if (t < 0 || t > bt || u < 0 || u > 1) continue;
        const y = a.y + (b.y - a.y) * t; if (y < 0 || y > F_H[S.t[i]] + 0.2) continue;
        bt = t; best = i;
      }
    }
    return best;
  }
  update(dt) {
    if (this.stDirty) { this.stTex.needsUpdate = true; this.stDirty = false; }
    const fp = game.focusPos, ah = viewAhead(.8, 24), ax = game.world.absX(fp.x) + ah[0], az = game.world.absZ(fp.z) + ah[1]; // s predstihom v smere jazdy
    if (Math.hypot(ax - this.lastPos.x, az - this.lastPos.y) > 6) { this.lastPos.set(ax, az); this.refresh(ax, az); }
    // brány: animácia
    for (const g of this.live.values()) {
      if (g.open === g.target) continue;
      g.open = approach(g.open, g.target, dt * 1.4);
      this.poseGate(g);
    }
    // viditeľnosť dlaždíc
    this.visT = (this.visT || 0) - dt;
    if (this.visT <= 0) {
      this.visT = 0.5;
      const {show} = streetView(this.group), air = game.camera.position.y > 60;
      for (const m of this.tiles) show(m, air ? 900 : 650);
      for (const m of this.treeTiles) show(m, air ? 2000 : 650);
      for (const m of this.bushTiles) show(m, air ? 600 : 235);
      for (const m of this.bedTiles || []) show(m, air ? 260 : 190);
    }
  }
  S_t(i) { return this.secs.t[i]; }
  refresh(ax, az) {
    const S = this.secs, want = this.nearSections ||= [];
    want.length=0;
    for (let dx = -40; dx <= 40; dx += 20) for (let dz = -40; dz <= 40; dz += 20) {
      const arr = this.grid.get(this.city.key(ax + dx, az + dz, 20)); if (!arr) continue;
      for (const i of arr) if (this.secAlive(i) && Math.hypot((S.x1[i] + S.x2[i]) / 2 - ax, (S.z1[i] + S.z2[i]) / 2 - az) < 45) want.push(i);
    }
    const wantSet = this.desiredSections ||= new Set();
    wantSet.clear();
    for(let i=0;i<Math.min(want.length,this.pool.length);i++) wantSet.add(want[i]);
    for (const [i, b] of this.assigned) if (!wantSet.has(i)) { b.position.set(0, -600, 0); b.aabbNeedsUpdate = true; b.userData.fid = -1; this.assigned.delete(i); }
    const free=this.availableSections ||= []; free.length=0;
    for (const b of this.pool) if (b.userData.fid===-1) free.push(b);
    for (const i of wantSet) {
      if (this.assigned.has(i)) continue;
      if (this.gateOf(i)) continue; // krídla brán majú vlastné telesá
      const b = free.pop(); if (!b) break; this.fit(b, i); this.assigned.set(i, b);
    }
    // brány v okolí: načítať / uvoľniť živé objekty (mriežka 50 m namiesto všetkých brán mesta; najviac 3 za snímku)
    if (!this.gateGrid) { this.gateGrid = new Map(); for (const g of this.gates) { const k = this.city.key(g.x, g.z, 50); let a = this.gateGrid.get(k); if (!a) this.gateGrid.set(k, a = []); a.push(g); } }
    let loads = 0;
    for (let dx = -50; dx <= 50; dx += 50) for (let dz = -50; dz <= 50; dz += 50) {
      const a = this.gateGrid.get(this.city.key(ax + dx, az + dz, 50)); if (!a) continue;
      for (const g of a) if (!g.broken && !g.live && Math.hypot(g.x - ax, g.z - az) < 60) { if (loads >= 3) { this.lastPos.set(1e9, 1e9); continue; } this.loadGate(g); loads++; }
    }
    for (const g of this.live.keys()) if (Math.hypot(g.x - ax, g.z - az) > 80) this.unloadGate(g);
  }
  gateOf(i) { const S = this.secs; return S.t[i] === F_GATE_BARS || S.t[i] === F_GATE_WOOD; }
  fit(b, i) {
    const S = this.secs, t = S.t[i], x1 = S.x1[i], z1 = S.z1[i], x2 = S.x2[i], z2 = S.z2[i], L = Math.hypot(x2 - x1, z2 - z1), h = F_H[t];
    const sh = b.shapes[0]; sh.halfExtents.set(L / 2, h / 2, t === F_HEDGE ? 0.4 : t === F_WALL || t === F_PANEL ? 0.14 : 0.08);
    refitStaticBox(sh); b.updateBoundingRadius();
    b.position.set(game.world.localX((x1 + x2) / 2), h / 2, game.world.localZ((z1 + z2) / 2));
    b.quaternion.setFromEuler(0, -Math.atan2(z2 - z1, x2 - x1), 0);
    b.aabbNeedsUpdate = true; b.userData.fid = i;
  }
  onShift() { this.lastPos.set(1e9, 1e9); for (const [i, b] of this.assigned) this.fit(b, i); for (const g of this.live.values()) this.poseGate(g); }
  // ------------------------------------------------ brány
  loadGate(g) {
    const tex = g.type === F_GATE_WOOD ? this.mats[F_WOOD] : this.mats[F_BARS];
    const lw = g.w / g.leaves, h = F_H[g.type];
    const mat = tex.clone(); mat.onBeforeCompile = () => {}; // bez stavového shaderu
    const leaves = [];
    for (let k = 0; k < g.leaves; k++) {
      const geo = new THREE.PlaneGeometry(lw, h); geo.translate(lw / 2, h / 2, 0);
      const uv = geo.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setX(j, uv.getX(j) * lw / 2.5);
      const pivot = new THREE.Group(); const m = new THREE.Mesh(geo, mat); m.castShadow = true;
      if (k === 1) { m.scale.x = -1; }
      pivot.add(m); game.scene.add(pivot);
      const body = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: game.pmat.static, collisionFilterGroup: CG.STATIC, collisionFilterMask: MASK_ALL });
      body.addShape(new CANNON.Box(new CANNON.Vec3(lw / 2, h / 2, 0.06))); body.userData = { kind: 'gate', fid: g.id0 + k, gate: g };
      game.physics.addBody(body);
      leaves.push({ pivot, mesh: m, body, mat });
    }
    for (let k = 0; k < g.leaves; k++) this.setSec(g.id0 + k, false); // statické krídlo skryť
    g.live = { leaves }; this.live.set(g, g);
    this.poseGate(g);
  }
  unloadGate(g) {
    if (!g.live) return;
    for (const L of g.live.leaves) { game.scene.remove(L.pivot); L.mesh.geometry.dispose(); L.mat.dispose(); game.physics.removeBody(L.body); }
    g.live = null; this.live.delete(g);
    g.open = g.target = 0;
    if (!g.broken) for (let k = 0; k < g.leaves; k++) this.setSec(g.id0 + k, true);
  }
  poseGate(g) {
    const lw = g.w / g.leaves, h = F_H[g.type];
    const base = Math.atan2(g.uz, g.ux); // smer plotu
    // otvorenie dovnútra pozemku: znamienko podľa normály
    const inward = Math.sign(-g.uz * g.nx + g.ux * g.nz) || 1;
    g.live.leaves.forEach((L, k) => {
      const hx = k === 0 ? g.x : g.x + g.ux * g.w, hz = k === 0 ? g.z : g.z + g.uz * g.w;
      const dir = k === 0 ? 0 : Math.PI;
      const ang = base + dir + (k === 0 ? 1 : -1) * inward * g.open * Math.PI * 0.5;
      L.pivot.position.set(game.world.localX(hx), 0, game.world.localZ(hz));
      L.pivot.rotation.y = -ang;
      L.mesh.scale.x = 1;
      const cx = hx + Math.cos(ang) * lw / 2, cz = hz + Math.sin(ang) * lw / 2;
      L.body.position.set(game.world.localX(cx), h / 2, game.world.localZ(cz)); L.body.quaternion.setFromEuler(0, -ang, 0); L.body.aabbNeedsUpdate = true;
    });
  }
  nearestGate(ax, az, r = 3.2) {
    let best = null, bd = r;
    for (const g of this.live.values()) { const d = Math.hypot(g.x + g.ux * g.w / 2 - ax, g.z + g.uz * g.w / 2 - az); if (d < bd) { bd = d; best = g; } }
    return best;
  }
  toggleGate(g) { g.target = g.target > 0.5 ? 0 : 1; game.audio.ui(g.target ? 260 : 200, 0.12, 'sawtooth', 0.04); }
  reset() {
    for (const g of [...this.live.values()]) this.unloadGate(g);
    for (const g of this.gates) g.broken = false;
    for (let i = 0; i < this.n; i++) this.stData[i * 4] = 255;
    this.stDirty = true; this.lastPos.set(1e9, 1e9);
  }
}
Game.prototype.initPlots = function () {
  this.plots = new Plots(this.city, this.base.group);
  this.cityGrass = new CityGrass(this.city);
  this.playBorder = new PlayBorder(this.base.group);
  this.facade = new FacadeDetail(this.city, this.base.group);
};
Game.prototype.plotsTick = function (dt) {
  const P = this.plots; if (!P) return;
  P.update(dt);
  if (this.cityGrass) this.cityGrass.update();
  if (P.veg) P.veg.update();
  if (this.playBorder) this.playBorder.update(dt);
  if (this.facade) this.facade.update();
  if (this.mpTick) this.mpTick(dt);
  if (this.infra) this.infra.update(dt);
  if (this.streetTick) this.streetTick(dt);
  const p = this.player;
  if (!p.inVehicle && !p.dead) {
    const ax = this.world.absX(p.body.position.x), az = this.world.absZ(p.body.position.z);
    const g = P.nearestGate(ax, az);
    if (g) {
      this.hud.prompt(`<b>[E]</b> ${g.target > 0.5 ? 'Zatvoriť' : 'Otvoriť'} ${g.door ? 'bránku' : 'vráta'}`);
      if (this.input.hit('KeyE')) P.toggleGate(g);
    }
  }
};
