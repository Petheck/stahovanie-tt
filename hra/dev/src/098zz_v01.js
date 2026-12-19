// =====================================================================
//  VERZIA 01 · Stanica – Letisko: detaily ulíc v hrateľnej oblasti (bez areálu letiska)
//  - tabule s názvami ulíc na križovatkách (skutočné názvy z mapových dát; vzhľad tabule je odhad)
//  - vjazdy, smetné nádoby a poštové schránky pri vrátach a bránkach rodinných domov
//  - bankomaty zo skutočných polôh
//  Všetko je statické, zlúčené do 2 volaní kreslenia a postavené raz pri načítaní.
// =====================================================================
const V01 = {
  inArea(x, z) { return !inBaseAbs(x,z) && inDistrict(x, z); },
};

// križovatky pomenovaných ulíc v oblasti: bod + smery a šírky ulíc, ktoré z neho vychádzajú
function v01Junctions(C) {
  const V = new Map(), key = (x, z) => Math.round(x * 2) + ':' + Math.round(z * 2);
  C.lines.forEach((L, li) => {
    if (!L.name || L.cls < 2 || L.cls > 7) return;
    const p = L.pts, n = p.length / 2;
    for (let k = 0; k < n; k++) {
      const x = p[k * 2], z = p[k * 2 + 1]; if (!V01.inArea(x, z)) continue;
      const kk = key(x, z); let e = V.get(kk); if (!e) V.set(kk, e = { x, z, arms: [] });
      const w = ROAD_CLS[L.cls].w;
      for (const j of [k - 1, k + 1]) { if (j < 0 || j >= n) continue; const dx = p[j * 2] - x, dz = p[j * 2 + 1] - z, l = Math.hypot(dx, dz); if (l > 0.5) e.arms.push({ name: L.name, w, dx: dx / l, dz: dz / l }); }
    }
  });
  const out = [];
  for (const e of V.values()) {
    const names = [...new Set(e.arms.map((a) => a.name))];
    if (names.length < 2 || e.arms.length < 3) continue;
    if (out.some((o) => Math.hypot(o.x - e.x, o.z - e.z) < 30 && names.every((n) => o.names.includes(n)))) continue;
    e.names = names; out.push(e);
  }
  return out;
}

function v01NameAtlas(names) {
  const W = 2048, RH = 64, cols = 2, CW = W / cols, rows = Math.ceil(names.length / cols), H = Math.min(2048, 1 << Math.ceil(Math.log2(Math.max(64, rows * RH))));
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const map = new Map();
  names.forEach((nm, i) => {
    const x0 = (i % cols) * CW, y0 = Math.floor(i / cols) * RH; if (y0 + RH > H) return;
    g.font = 'bold 36px "Arial Narrow", Arial, sans-serif';
    const tw = Math.min(CW - 40, g.measureText(nm).width), pw = Math.ceil(tw + 36);
    g.fillStyle = '#f4f6f8'; g.fillRect(x0, y0, pw, RH);                       // biely okraj
    g.fillStyle = '#1d4f9a'; g.fillRect(x0 + 5, y0 + 5, pw - 10, RH - 10);     // modré pole
    g.fillStyle = '#ffffff'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillText(nm, x0 + pw / 2, y0 + RH / 2 + 2, CW - 40);
    map.set(nm, { u0: x0 / W, u1: (x0 + pw) / W, v0: 1 - (y0 + RH) / H, v1: 1 - y0 / H, aspect: pw / RH });
  });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true;
  return { tex, map };
}

function buildV01Streets(game) {
  const C = game.city, J = v01Junctions(C);
  const names = [...new Set(J.flatMap((j) => j.names))].sort();
  const { tex, map } = v01NameAtlas(names);
  const pos = [], nrm = [], uv = [], idx = [], poles = [];
  const onRoad = (x, z) => { const r = C.nearestRoad(x, z, 9, 1, 12); return r && r.d < ROAD_CLS[C.lines[r.li].cls].w / 2 + 0.6; };
  const inBld = (x, z) => { let hit = false; C.near(x, z, 3, (i) => { if (!hit && C.dist2D(i, x, z) < 0.4) hit = true; }); return hit; };
  const plate = (cx, cy, cz, dx, dz, nm) => { // obojstranná tabuľa rovnobežne s ulicou
    const a = map.get(nm); if (!a) return;
    const h = 0.2, w = h * a.aspect, nx = dz, nz = -dx, t = 0.012;
    for (const s of [1, -1]) {
      const b = pos.length / 3, ox = nx * t * s, oz = nz * t * s, ux = dx * w / 2 * s, uz = dz * w / 2 * s;
      pos.push(cx - ux + ox, cy - h / 2, cz - uz + oz, cx + ux + ox, cy - h / 2, cz + uz + oz, cx + ux + ox, cy + h / 2, cz + uz + oz, cx - ux + ox, cy + h / 2, cz - uz + oz);
      for (let q = 0; q < 4; q++) nrm.push(nx * s, 0, nz * s);
      uv.push(a.u0, a.v0, a.u1, a.v0, a.u1, a.v1, a.u0, a.v1);
      if (s > 0) idx.push(b, b + 2, b + 1, b, b + 3, b + 2); else idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  };
  let placed = 0;
  for (const j of J) {
    // dve ulice s najširšími ramenami, každá raz
    const arms = []; for (const a of j.arms.slice().sort((p, q) => q.w - p.w)) if (!arms.some((b) => b.name === a.name)) arms.push(a);
    const A = arms[0], B = arms[1]; if (!A || !B) continue;
    // roh medzi ramenami: os uhla, vzdialenosť tak, aby stĺp stál za okrajom oboch vozoviek
    let best = null;
    for (const sa of [1, -1]) for (const sb of [1, -1]) {
      const ax = A.dx * sa, az = A.dz * sa, bx = B.dx * sb, bz = B.dz * sb;
      let mx = ax + bx, mz = az + bz; const ml = Math.hypot(mx, mz); if (ml < 0.2) continue; mx /= ml; mz /= ml;
      const sinH = Math.max(0.35, Math.abs(ax * mz - az * mx));
      const d = Math.min(16, (Math.max(A.w, B.w) / 2 + 1.6) / sinH);
      const x = j.x + mx * d, z = j.z + mz * d;
      if (C.roadSpace.blocked(x,z,.6) || onRoad(x, z) || inBld(x, z) || !V01.inArea(x, z)) continue;
      if (!best || d < best.d) best = { x, z, d };
    }
    if (!best) continue;
    const y0 = typeof TERR !== 'undefined' && TERR.ready ? TERR.h(best.x, best.z) : 0;
    poles.push([best.x, y0, best.z, j.x, j.z, A.name, B.name]);
    plate(best.x, y0 + 2.62, best.z, A.dx, A.dz, A.name);
    plate(best.x, y0 + 2.36, best.z, B.dx, B.dz, B.name);
    placed++;
  }
  const root = new THREE.Group(); root.name = 'v01Streets';
  if (pos.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g.computeBoundingSphere();
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.1, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.16 });
    const mesh = new THREE.Mesh(g, m); mesh.name = 'v01StreetPlates'; root.add(mesh);
    const pg = new THREE.CylinderGeometry(0.03, 0.035, 2.75, 8).translate(0, 1.375, 0);
    const pm = new THREE.MeshStandardMaterial({ color: 0x8a8f94, roughness: 0.5, metalness: 0.6 });
    const pi = new THREE.InstancedMesh(pg, pm, poles.length); pi.name = 'v01StreetPoles';
    const M = new THREE.Matrix4(); poles.forEach(([x, y, z], i) => pi.setMatrixAt(i, M.makeTranslation(x, y, z)));
    pi.computeBoundingSphere(); root.add(pi);
  }
  game.base.group.add(root);
  game.v01 = { junctions: J.length, plates: placed, names: names.length, root, poles };
}

// ---------------------------------------------------------------------
//  Domácnosti: vjazd z dlažby od vrát k ceste, smetné nádoby a poštová schránka pri bránke.
//  Polohy vrát a bránok sú z oplotenia pozemkov (098d), ktoré vychádza zo skutočných pôdorysov domov.
//  Druh dlažby, farby nádob a schránok sú odhad (bežné v slovenských obciach).
// ---------------------------------------------------------------------
function v01PaverTex() {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
  g.fillStyle = '#6f6f6c'; g.fillRect(0, 0, S, S);
  const bw = S / 5, bh = S / 10; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let r = 0; r < 10; r++) for (let c = -1; c < 6; c++) {
    const x = c * bw + (r % 2 ? bw / 2 : 0), y = r * bh, v = 150 + rnd() * 50 | 0;
    g.fillStyle = `rgb(${v},${v},${v - 4})`; g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x + 2, y + 2, bw - 4, 2);
  }
  for (let k = 0; k < 900; k++) { const v = rnd() * 255 | 0; g.fillStyle = `rgba(${v},${v},${v},0.06)`; g.fillRect(rnd() * S, rnd() * S, 2, 2); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function buildV01Homes(game) {
  const C = game.city, PL = game.plots, IF = game.infra; if (!PL || !PL.gates || !IF) return;
  const TILE = 200, tiles = new Map();
  const tileOf = (x, z) => { const k = C.key(x, z, TILE); let t = tiles.get(k); if (!t) tiles.set(k, t = { dp: [], dn: [], du: [], dc: [], di: [], bp: [], bn: [], bc: [] }); return t; };
  const ground = (x, z) => (typeof TERR !== 'undefined' && TERR.ready ? TERR.h(x, z) : 0);
  const roadAt = (x, z) => { const r = C.nearestRoad(x, z, 7, 1, 10); return r && r.d < ROAD_CLS[C.lines[r.li].cls].w / 2 + 0.1; };
  const bldAt = (x, z, m = 0.3) => { let hit = false; C.near(x, z, 4, (i) => { if (!hit && C.dist2D(i, x, z) < m) hit = true; }); return hit; };
  const col3 = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
  // kvádr do zlúčenej geometrie (farba vo vrcholoch)
  const box = (t, cx, cy, cz, w, h, d, ux, uz, hex) => {
    const c = col3(hex), vx = -uz, vz = ux, P = (a, b, y) => [cx + ux * a + vx * b, cy + y, cz + uz * a + vz * b];
    const F = [[[-w, -d], [w, -d], [0, -1]], [[w, d], [-w, d], [0, 1]], [[w, -d], [w, d], [1, 0]], [[-w, d], [-w, -d], [-1, 0]]];
    const quad = (a, b, cc, dd, n) => { const base = t.bp.length / 3; for (const q of [a, b, cc, a, cc, dd]) { t.bp.push(...q); t.bn.push(...n); t.bc.push(...c); } };
    for (const [[a0, b0], [a1, b1], [na, nb]] of F) { const n = [ux * na + vx * nb, 0, uz * na + vz * nb]; quad(P(a0 / 2, b0 / 2, 0), P(a1 / 2, b1 / 2, 0), P(a1 / 2, b1 / 2, h), P(a0 / 2, b0 / 2, h), n); }
    quad(P(-w / 2, -d / 2, h), P(w / 2, -d / 2, h), P(w / 2, d / 2, h), P(-w / 2, d / 2, h), [0, 1, 0]);
  };
  // dlaždený pás (stred, smer, šírka, dĺžka) – UV v metroch
  const pave = (t, x0, z0, ox, oz, w, L, tint) => {
    const vx = -oz, vz = ox, y = ground(x0, z0) + 0.031, base = t.dp.length / 3, c = col3(tint);
    const pts = [[x0 + vx * w / 2, z0 + vz * w / 2, 0, 0], [x0 - vx * w / 2, z0 - vz * w / 2, w, 0], [x0 - vx * w / 2 + ox * L, z0 - vz * w / 2 + oz * L, w, L], [x0 + vx * w / 2 + ox * L, z0 + vz * w / 2 + oz * L, 0, L]];
    for (const [x, z, u, v] of pts) { t.dp.push(x, y, z); t.dn.push(0, 1, 0); t.du.push(u, v); t.dc.push(...c); }
    t.di.push(base, base + 2, base + 1, base, base + 3, base + 2);
  };
  const PAVE = [0xb9b8b2, 0xb07a64, 0x8a8a88, 0xc9c3b4];
  const BINS = [0x232526, 0x2a2c2e, 0x1d1f20, 0x5a3b26, 0x2f6b3a, 0x2c4f8a, 0xd8b324];
  const MAIL = [0x2f5d3a, 0x222222, 0x8b8f92, 0x9c2a24, 0x3b4f6b];
  let drives = 0, bins = 0, mails = 0;
  for (const g of PL.gates) {
    const mx = g.x + g.ux * g.w / 2, mz = g.z + g.uz * g.w / 2; if (!V01.inArea(mx, mz)) continue;
    const h = hash01(Math.round(mx * 3), Math.round(mz * 3)), t = tileOf(mx, mz), ox = -g.nx, oz = -g.nz;
    if (g.leaves === 2) {
      // von k ceste: do okraja vozovky (najviac 12 m), dnu na dvor po dom (najviac 6 m)
      let Lo = 0; for (let d = 0.5; d <= 12; d += 0.5) { const x = mx + ox * d, z = mz + oz * d; if (bldAt(x, z, 0.2)) { Lo = 0; break; } if (roadAt(x, z)) { Lo = d; break; } }
      let Li = 0; for (let d = 0.5; d <= 6; d += 0.5) { if (bldAt(mx + g.nx * d, mz + g.nz * d, 0.6)) break; Li = d; }
      const tint = PAVE[Math.floor(h * PAVE.length)];
      if (Lo > 0.6) pave(t, mx, mz, ox, oz, g.w - 0.2, Lo + 0.3, tint);
      if (Li > 1) pave(t, mx, mz, g.nx, g.nz, g.w - 0.2, Li, tint);
      if (Lo > 0.6 || Li > 1) drives++;
    } else {
      const ux = g.ux, uz = g.uz, y0 = ground(mx, mz);
      // poštová schránka na plote vedľa bránky (z ulice)
      if (h < 0.8) { const px = g.x - ux * 0.32 - g.nx * 0.09, pz = g.z - uz * 0.32 - g.nz * 0.09; box(t, px, y0 + 1.0, pz, 0.3, 0.38, 0.11, ux, uz, MAIL[Math.floor(hash01(mails, 3) * MAIL.length)]); box(t, px, y0 + 1.36, pz - 0, 0.32, 0.03, 0.14, ux, uz, 0x1a1a1a); mails++; }
      // smetné nádoby na dvore pri bránke (1–2 ks), mierne natočené
      if (h > 0.2) {
        const n = h > 0.62 ? 2 : 1;
        for (let k = 0; k < n; k++) {
          const along = g.w + 0.45 + k * 0.68, px = g.x + ux * along + g.nx * 0.55, pz = g.z + uz * along + g.nz * 0.55;
          if (bldAt(px, pz, 0.5) || C.roadSpace.blocked(px,pz,.5) || roadAt(px, pz)) continue;
          const a = (hash01(bins, 9) - 0.5) * 0.4, ca = Math.cos(a), sa = Math.sin(a), bux = ux * ca - uz * sa, buz = uz * ca + ux * sa;
          const bc = BINS[Math.floor(hash01(bins, 11) * BINS.length)], yb = ground(px, pz);
          box(t, px, yb, pz, 0.56, 0.95, 0.68, bux, buz, bc);                       // telo 120–240 l
          box(t, px - g.nx * 0.02, yb + 0.95, pz - g.nz * 0.02, 0.6, 0.05, 0.74, bux, buz, bc); // veko
          box(t, px + g.nx * 0.33, yb + 0.86, pz + g.nz * 0.33, 0.5, 0.05, 0.05, bux, buz, 0x111111); // držadlo
          bins++;
        }
      }
    }
  }
  const pTex = v01PaverTex();
  const dMat = new THREE.MeshStandardMaterial({ map: pTex, vertexColors: true, roughness: 0.78, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const bMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05 });
  let draws = 0;
  for (const t of tiles.values()) {
    if (t.di.length) {
      const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(t.dp, 3)); ge.setAttribute('normal', new THREE.Float32BufferAttribute(t.dn, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(t.du, 2)); ge.setAttribute('color', new THREE.Float32BufferAttribute(t.dc, 3)); ge.setIndex(t.di); ge.computeBoundingSphere();
      const m = new THREE.Mesh(ge, dMat); m.name = 'v01Drives'; m.receiveShadow = true; m.userData.far = 260; IF.group.add(m); IF.tiles.push(m); draws++;
    }
    if (t.bp.length) {
      const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(t.bp, 3)); ge.setAttribute('normal', new THREE.Float32BufferAttribute(t.bn, 3)); ge.setAttribute('color', new THREE.Float32BufferAttribute(t.bc, 3)); ge.computeBoundingSphere();
      const m = new THREE.Mesh(ge, bMat); m.name = 'v01Bins'; m.castShadow = true; m.userData.far = 160; IF.group.add(m); IF.tiles.push(m); draws++;
    }
  }
  Object.assign(game.v01 || (game.v01 = {}), { drives, bins, mails, homeMeshes: draws });
}

// ---------------------------------------------------------------------
//  Bankomaty zo skutočných polôh (mapové dáta, typ ATM) – zabudované do najbližšej steny budovy
// ---------------------------------------------------------------------
function buildV01Atms(game) {
  const C = game.city, d = PDATA.ip || [], IF = game.infra; if (!IF) return;
  const pos = [], nrm = [], col = [], scr = [], at = [];
  const push = (arr, n, c, P) => { for (const q of P) { arr.push(...q); if (n) nrm.push(...n); if (c) col.push(...c); } };
  for (let i = 0; i < d.length; i += 4) {
    if (d[i] !== INF.ATM) continue; const x = d[i + 1] / 2, z = d[i + 2] / 2; if (!V01.inArea(x, z)) continue;
    let best = null;
    C.near(x, z, 12, (b) => { if (b === PRIOR.id) return; const R = C.rings(b)[0]; if (!R) return; const m = R.length / 2;
      let a2 = 0; for (let k = 0; k < m; k++) { const k2 = (k + 1) % m; a2 += R[k * 2] * R[k2 * 2 + 1] - R[k2 * 2] * R[k * 2 + 1]; } const sg = a2 > 0 ? 1 : -1;
      for (let k = 0; k < m; k++) { const k2 = (k + 1) % m, x1 = R[k * 2], z1 = R[k * 2 + 1], dx = R[k2 * 2] - x1, dz = R[k2 * 2 + 1] - z1, l = Math.hypot(dx, dz); if (l < 2) continue;
        const t = Math.max(0.6, Math.min(l - 0.6, ((x - x1) * dx + (z - z1) * dz) / l)), px = x1 + dx / l * t, pz = z1 + dz / l * t, dd = Math.hypot(px - x, pz - z);
        if (!best || dd < best.d) best = { d: dd, x: px, z: pz, ux: dx / l, uz: dz / l, nx: dz / l * sg, nz: -dx / l * sg }; } });
    if (!best || best.d > 8) continue;
    const { ux, uz, nx, nz } = best, y0 = typeof TERR !== 'undefined' && TERR.ready ? TERR.h(best.x, best.z) : 0;
    const Pt = (a, y, b) => [best.x + ux * a + nx * b, y0 + y, best.z + uz * a + nz * b];
    const quad = (a, b, c, e, n, cc) => push(pos, n, cc, [a, b, c, a, c, e]);
    const W = 0.36, D = 0.16, c1 = [0.55, 0.57, 0.6], c2 = [0.2, 0.21, 0.23];
    quad(Pt(-W, 0.55, D), Pt(W, 0.55, D), Pt(W, 1.85, D), Pt(-W, 1.85, D), [nx, 0, nz], c1);           // čelo
    quad(Pt(W, 0.55, 0), Pt(W, 0.55, D), Pt(W, 1.85, D), Pt(W, 1.85, 0), [ux, 0, uz], c1);
    quad(Pt(-W, 0.55, D), Pt(-W, 0.55, 0), Pt(-W, 1.85, 0), Pt(-W, 1.85, D), [-ux, 0, -uz], c1);
    quad(Pt(-W, 1.85, D), Pt(W, 1.85, D), Pt(W, 1.85, 0), Pt(-W, 1.85, 0), [0, 1, 0], c1);
    quad(Pt(-W * 0.8, 1.08, D + 0.12), Pt(W * 0.8, 1.08, D + 0.12), Pt(W * 0.8, 1.13, D), Pt(-W * 0.8, 1.13, D), [nx * 0.4, 0.9, nz * 0.4], c2); // klávesnica
    quad(Pt(-W * 0.85, 1.9, D * 0.6), Pt(W * 0.85, 1.9, D * 0.6), Pt(W * 0.85, 2.12, D * 0.6), Pt(-W * 0.85, 2.12, D * 0.6), [nx, 0, nz], [0.1, 0.45, 0.25]); // tabuľka nad
    for (const q of [Pt(-W * 0.6, 1.3, D + 0.005), Pt(W * 0.6, 1.3, D + 0.005), Pt(W * 0.6, 1.64, D + 0.005), Pt(-W * 0.6, 1.3, D + 0.005), Pt(W * 0.6, 1.64, D + 0.005), Pt(-W * 0.6, 1.64, D + 0.005)]) scr.push(...q);
    at.push([best.x, best.z]);
  }
  if (!at.length) return;
  const g1 = new THREE.BufferGeometry(); g1.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g1.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g1.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g1.computeBoundingSphere();
  const m1 = new THREE.Mesh(g1, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.5 })); m1.name = 'v01Atm'; m1.userData.far = 220;
  const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(scr, 3)); g2.computeBoundingSphere();
  const m2 = new THREE.Mesh(g2, new THREE.MeshBasicMaterial({ color: 0x5fb0ff, side: THREE.DoubleSide })); m2.name = 'v01AtmScreen'; m2.userData.far = 220;
  for (const m of [m1, m2]) { IF.group.add(m); IF.tiles.push(m); }
  Object.assign(game.v01 || (game.v01 = {}), { atms: at.length });
}

{
  const _it = Game.prototype.initTown;
  Game.prototype.initTown = async function (prog) {
    await _it.call(this, prog);
    try { buildV01Streets(this); } catch (e) { console.warn('v01 ulice', e); }
    try { buildV01Homes(this); } catch (e) { console.warn('v01 domácnosti', e); }
    try { buildV01Atms(this); } catch (e) { console.warn('v01 bankomaty', e); }
    // Všetci generátori skončili, kolízie používajú vlastné lokálne indexy.
    this.city.roadSpace = null;
  };
}
