// =====================================================================
//  VERZIA 01 · Stanica – Letisko: detaily ulíc v hrateľnej oblasti (bez areálu letiska)
//  - tabule s názvami ulíc na križovatkách (skutočné názvy z mapových dát; vzhľad tabule je odhad)
//  Všetko je statické, zlúčené do 2 volaní kreslenia a postavené raz pri načítaní.
// =====================================================================
const V01 = {
  inArea(x, z) { return x < -825 && inDistrict(x, z); },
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
      if (onRoad(x, z) || inBld(x, z) || !V01.inArea(x, z)) continue;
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

{
  const _it = Game.prototype.initTown;
  Game.prototype.initTown = async function (prog) {
    await _it.call(this, prog);
    try { buildV01Streets(this); } catch (e) { console.warn('v01 ulice', e); }
  };
}
