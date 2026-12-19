
// =====================================================================
//  MESTSKÁ INFRAŠTRUKTÚRA PODĽA MAPOVÝCH DÁT (polohy z OSM/Overture):
//  lavičky, zastávky MHD, dopravné značky, koše, kontajnery, schránky,
//  fontány, hydranty, stĺpy elektrického vedenia s káblami, tabule
//  obchodov so skutočnými názvami podnikov
// =====================================================================
const INF = { LAMP: 1, BENCH: 2, BUS: 3, GIVEWAY: 4, STOP: 5, SIGNAL: 6, BIN: 7, RECYCLE: 8, POST: 9, FOUNTAIN: 10, HYDRANT: 11, POLE: 12, TOWER: 13, ART: 14, INFO: 15, VENDING: 16, ATM: 17, BOLLARD: 18, CHARGE: 19, WATER: 20, BIKE: 21, TRAFO: 22 };
function infraGeos() {
  const C = (geo, col, j = 0) => colorize(geo.index ? geo.toNonIndexed() : geo, col, j);
  const B = (w, h, d, x, y, z, col) => C(new THREE.BoxGeometry(w, h, d).translate(x, y, z), col);
  const Y = (r0, r1, h, x, y, z, col, seg = 8) => C(new THREE.CylinderGeometry(r0, r1, h, seg).translate(x, y + h / 2, z), col);
  const M = (a) => mergeGeometries(a);
  const base = {
    bench: M([B(1.8, 0.05, 0.42, 0, 0.45, 0, 0x7a5434), B(1.8, 0.3, 0.05, 0, 0.75, 0.2, 0x7a5434), B(0.06, 0.45, 0.4, -0.8, 0.22, 0, 0x2b2d30), B(0.06, 0.45, 0.4, 0.8, 0.22, 0, 0x2b2d30), B(0.06, 0.5, 0.05, -0.8, 0.7, 0.21, 0x2b2d30), B(0.06, 0.5, 0.05, 0.8, 0.7, 0.21, 0x2b2d30)]),
    shelter: M([B(3.4, 0.08, 1.6, 0, 2.45, 0.1, 0x9aa1a8), Y(0.04, 0.04, 2.45, -1.65, 0, 0.8, 0x5f666d), Y(0.04, 0.04, 2.45, 1.65, 0, 0.8, 0x5f666d), Y(0.04, 0.04, 2.45, -1.65, 0, -0.6, 0x5f666d), Y(0.04, 0.04, 2.45, 1.65, 0, -0.6, 0x5f666d),
      B(2.6, 0.05, 0.35, 0, 0.48, 0.6, 0x8b8f94), B(0.05, 0.48, 0.3, -1.1, 0.24, 0.6, 0x5f666d), B(0.05, 0.48, 0.3, 1.1, 0.24, 0.6, 0x5f666d), Y(0.04, 0.04, 2.9, 2.1, 0, -0.5, 0x5f666d)]),
    glass: M([new THREE.PlaneGeometry(3.3, 2.1).translate(0, 1.25, 0.8).toNonIndexed(), new THREE.PlaneGeometry(1.4, 2.1).rotateY(Math.PI / 2).translate(-1.65, 1.25, 0.1).toNonIndexed(), new THREE.PlaneGeometry(1.4, 2.1).rotateY(Math.PI / 2).translate(1.65, 1.25, 0.1).toNonIndexed()]),
    signpole: Y(0.035, 0.035, 2.6, 0, 0, 0, 0x8d9296, 6),
    bin: M([Y(0.22, 0.2, 0.75, 0, 0.1, 0, 0x3d4a3a, 10), Y(0.24, 0.24, 0.04, 0, 0.85, 0, 0x2a2f2a, 10), Y(0.04, 0.04, 0.9, 0.3, 0, 0, 0x3a3d40, 6)]),
    recycle: M([B(1.4, 1.5, 1.1, -1.55, 0.75, 0, 0x2f6b3a), B(1.4, 1.5, 1.1, 0, 0.75, 0, 0x2c55a0), B(1.4, 1.5, 1.1, 1.55, 0.75, 0, 0xd8b52a), B(1.42, 0.1, 1.12, -1.55, 1.55, 0, 0x333333), B(1.42, 0.1, 1.12, 0, 1.55, 0, 0x333333), B(1.42, 0.1, 1.12, 1.55, 1.55, 0, 0x333333)]),
    post: M([Y(0.04, 0.04, 1.0, 0, 0, 0, 0x2b2b2b, 6), B(0.4, 0.5, 0.25, 0, 1.2, 0, 0xe07b1a), B(0.42, 0.06, 0.27, 0, 1.47, 0, 0xc9661a)]),
    fountain: M([Y(3.2, 3.4, 0.55, 0, 0, 0, 0xc9c3b6, 20), Y(0.5, 0.6, 1.6, 0, 0, 0, 0xbab3a5, 10), Y(1.0, 0.8, 0.25, 0, 1.6, 0, 0xbab3a5, 12)]),
    water: Y(3.0, 3.0, 0.05, 0, 0.47, 0, 0x5a8fa8, 20),
    hydrant: M([Y(0.12, 0.14, 0.7, 0, 0, 0, 0xc0221c, 8), Y(0.07, 0.07, 0.1, 0, 0.7, 0, 0xc0221c, 6), B(0.4, 0.08, 0.08, 0, 0.5, 0, 0xc0221c)]),
    pole: M([Y(0.11, 0.15, 9, 0, 0, 0, 0x6e6152, 7), B(1.8, 0.1, 0.1, 0, 8.4, 0, 0x5b4f43), Y(0.04, 0.05, 0.2, -0.75, 8.45, 0, 0xd9dfe6, 6), Y(0.04, 0.05, 0.2, 0, 8.45, 0, 0xd9dfe6, 6), Y(0.04, 0.05, 0.2, 0.75, 8.45, 0, 0xd9dfe6, 6)]),
    tower: M([Y(0.15, 0.25, 26, -1.6, 0, -1.6, 0x8c9196, 4), Y(0.15, 0.25, 26, 1.6, 0, -1.6, 0x8c9196, 4), Y(0.15, 0.25, 26, -1.6, 0, 1.6, 0x8c9196, 4), Y(0.15, 0.25, 26, 1.6, 0, 1.6, 0x8c9196, 4),
      B(11, 0.3, 0.4, 0, 24, 0, 0x8c9196), B(8, 0.3, 0.4, 0, 19, 0, 0x8c9196), B(3.6, 0.2, 0.2, 0, 8, -1.6, 0x8c9196), B(3.6, 0.2, 0.2, 0, 8, 1.6, 0x8c9196), B(3.6, 0.2, 0.2, 0, 16, -1.6, 0x8c9196), B(3.6, 0.2, 0.2, 0, 16, 1.6, 0x8c9196)]),
    art: M([B(1.2, 1.0, 1.2, 0, 0.5, 0, 0xb5afa3), C(new THREE.IcosahedronGeometry(0.6, 0).scale(0.7, 1.6, 0.7).translate(0, 1.9, 0), 0x6d5a3e)]),
    info: M([Y(0.05, 0.05, 2.2, -0.7, 0, 0, 0x3a3d40, 6), Y(0.05, 0.05, 2.2, 0.7, 0, 0, 0x3a3d40, 6), B(1.5, 1.0, 0.06, 0, 1.5, 0, 0x2f5c8a)]),
    vending: B(0.9, 1.9, 0.8, 0, 0.95, 0, 0xb03028),
    bollard: Y(0.08, 0.09, 0.9, 0, 0, 0, 0x3a3d40, 8),
    charge: M([B(0.6, 1.6, 0.35, 0, 0.8, 0, 0xe6e8ea), B(0.5, 0.3, 0.05, 0, 1.25, 0.18, 0x2c8a4a)]),
    bike: M([0, 1, 2, 3, 4].map((k) => C(new THREE.TorusGeometry(0.4, 0.025, 4, 10, Math.PI).translate(-1 + k * 0.5, 0.05, 0), 0x8d9296))),
    trafo: M([B(2.4, 2.4, 2.0, 0, 1.2, 0, 0xb9b4a6), B(2.6, 0.15, 2.2, 0, 2.45, 0, 0x6b6e70)]),
    plate: new THREE.PlaneGeometry(0.75, 0.75).translate(0, 2.25, 0.05),
  };
  return Object.assign(base,centreFurniture({B,Y,C,M},base));
}
class Infra {
  constructor(city, group) {
    this.city = city; this.group = group;
    const G = infraGeos(), items = {}, push = (k, x, z, rot, s = 1) => (items[k] = items[k] || []).push(x, z, rot, s);
    // Celý pôdorys vrátane krajov prístrešku alebo dlhého radu nádob.
    const clear=(x,z,rot,w,r)=>{
      const dx=Math.cos(rot)*w,dz=-Math.sin(rot)*w;
      return !city.roadSpace.blocked(x-dx,z-dz,r,x+dx,z+dz);
    };
    const d = PDATA.ip || [], names = PDATA.inames || [];
    // smer najbližšej ulice (natočenie objektov)
    const roadDir = (x, z, maxCls = 9) => { const r = city.nearestRoad(x, z, maxCls, 1, 40); if (!r) return null; const p = city.lines[r.li].pts, k = r.seg * 2; const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], L = Math.hypot(dx, dz) || 1; return { r, ux: dx / L, uz: dz / L, L: city.lines[r.li] }; };
    const faceRoad = (x, z) => { const rd = roadDir(x, z); if (!rd) return hash01(x | 0, z | 0) * 6.28; const vx = rd.r.x - x, vz = rd.r.z - z; return Math.atan2(vx, vz); };
    this.busStops = []; this.osmSigns = [];
    for (let i = 0; i < d.length; i += 4) {
      const t = d[i], x = d[i + 1] / 2, z = d[i + 2] / 2, nm = names[d[i + 3]] || '';
      if(inBaseAbs(x,z))continue;
      if(t===INF.ART && x===-3568.5 && z===1312){push('cinemaBowl',x,z,0);continue;}
      const street = city.nearestRoad(x,z,8,1,12);
      const centre = street && city.lines[street.li].apron;
      if (centre) {
        // Vnútro L-čkového bloku nie je celé zastavané.
        let inside=false;
        city.near(x,z,2,id=>{
          if (city.dist2D(id,x,z)>.5) return;
          const rings=city.rings(id);
          if (rings.length && city.inRing(rings[0],x,z) && !rings.slice(1).some(r=>city.inRing(r,x,z))) inside=true;
        });
        if (inside) continue;
      } else if (this.city.occupied(x, z, 0.3) && t !== INF.TRAFO) continue;
      switch (t) {
        case INF.BENCH: push(centre?'citySeat':'bench', x, z, faceRoad(x, z) + Math.PI); break;
        case INF.BUS: { const rd = roadDir(x, z, 7); if (!rd) break; const hw = ROAD_CLS[rd.L.cls].w / 2, vx = x - rd.r.x, vz = z - rd.r.z, side = (-rd.uz * vx + rd.ux * vz) >= 0 ? 1 : -1;
          const off = hw + 1.6, px = rd.r.x - rd.uz * side * off, pz = rd.r.z + rd.ux * side * off;
          if (city.occupied(px, pz, 1.2)) break;
          const rot = Math.atan2(-rd.uz * side, rd.ux * side); // otvorená strana (lokálne -z) k ceste
          if(!clear(px,pz,rot,2.1,1))break;
          push(centre?'cityStop':'shelter', px, pz, rot); push('glass', px, pz, rot);
          this.busStops.push([px, pz, rot, nm]); break; }
        case INF.GIVEWAY: case INF.STOP: { const rd = roadDir(x, z, 7); let rot = faceRoad(x, z);
          if (rd) { const p = rd.L.pts, n = p.length / 2, d0 = Math.hypot(p[0] - x, p[1] - z), d1 = Math.hypot(p[n * 2 - 2] - x, p[n * 2 - 1] - z); const toward = d1 < d0 ? 1 : -1; rot = Math.atan2(-rd.ux * toward, -rd.uz * toward); }
          this.osmSigns.push([x, z, rot, t === INF.STOP ? 'stop' : 'give']); break; }
        case INF.BIN: push('bin', x, z, 0); break;
        case INF.RECYCLE: {
          const a=faceRoad(x,z);
          for(const d of [0,.5,1,1.5,2]){
            const u=x-d*Math.sin(a),v=z-d*Math.cos(a);
            if(clear(u,v,a,2.3,.8) && !city.occupied(u,v,.65)){
              push('recycle',u,v,a);break;
            }
          }
          break;
        }
        case INF.POST: push('post', x, z, faceRoad(x, z)); break;
        case INF.FOUNTAIN: {
          const basin=city.pools.sources.has(i);
          push(basin?'cityPool':'fountain', x, z, 0);
          push(basin?'citySpray':'water', x, z, 0); break;
        }
        case INF.HYDRANT: push('hydrant', x, z, 0); break;
        case INF.POLE: push('pole', x, z, this.lineDirAt(x, z)); break;
        case INF.TOWER: push('tower', x, z, this.lineDirAt(x, z)); break;
        case INF.ART: if(Math.hypot(x+3631,z-987)<8)break; push('art', x, z, hash01(i, 5) * 6.28); break;
        case INF.INFO: push('info', x, z, faceRoad(x, z)); break;
        case INF.WATER: if (centre) push('drinking',x,z,faceRoad(x,z)); break;
        case INF.VENDING: push(centre?'cityKiosk':'vending', x, z, faceRoad(x, z)); break;
        case INF.BOLLARD: push('bollard', x, z, 0); break;
        case INF.CHARGE: push('charge', x, z, faceRoad(x, z)); break;
        case INF.BIKE: push('bike', x, z, faceRoad(x, z)); break;
        case INF.TRAFO: if (!this.city.occupied(x, z, 1.5)) push('trafo', x, z, faceRoad(x, z)); break;
      }
    }
    for(const [x,z,a] of city.centre.racks)push('bike',x,z,a);
    centreTerraces(city,items,push);
    this.counts = {}; for (const k in items) this.counts[k] = items[k].length / 4;
    this.items = items; // pre kolízie (098w)
    // materiály
    const veg = city.mats.veg;
    const glass = new THREE.MeshStandardMaterial({ color: 0xbcd4e0, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
    const water = new THREE.MeshStandardMaterial({ color: 0x5b8ea6, roughness: 0.05, metalness: 0.2 });
    const plateTex = (draw) => { const t = canvasTex(128, draw, { repeat: false }); return new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }); };
    const stopM = plateTex((g, s) => { g.clearRect(0, 0, s, s); g.beginPath(); for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * Math.PI * 2; g.lineTo(s / 2 + Math.cos(a) * s * 0.48, s / 2 + Math.sin(a) * s * 0.48); } g.closePath(); g.fillStyle = '#fff'; g.fill(); g.beginPath(); for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * Math.PI * 2; g.lineTo(s / 2 + Math.cos(a) * s * 0.43, s / 2 + Math.sin(a) * s * 0.43); } g.closePath(); g.fillStyle = '#c4161c'; g.fill(); g.fillStyle = '#fff'; g.font = 'bold 34px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STOP', s / 2, s / 2 + 2); });
    const giveM = plateTex((g, s) => { g.clearRect(0, 0, s, s); g.beginPath(); g.moveTo(4, 10); g.lineTo(s - 4, 10); g.lineTo(s / 2, s - 6); g.closePath(); g.fillStyle = '#c4161c'; g.fill(); g.beginPath(); g.moveTo(24, 22); g.lineTo(s - 24, 22); g.lineTo(s / 2, s - 34); g.closePath(); g.fillStyle = '#fff'; g.fill(); });
    const mats = { glass, water, citySpray:water, stopP: stopM, giveP: giveM };
    const geos = Object.assign({}, G, { stopP: G.plate, giveP: G.plate });
    this.geos = geos; this.mats = mats; this.vegMat = veg;
    // inštancie po dlaždiciach 400 m
    this.tiles = [];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(1, 1, 1), pv = new THREE.Vector3();
    for (const k in items) {
      const a = items[k], tiles = new Map();
      for (let i = 0; i < a.length; i += 4) { const key = city.key(a[i], a[i + 1], 400); let t = tiles.get(key); if (!t) tiles.set(key, t = []); t.push(i); }
      for (const [, idx] of tiles) {
        const im = new THREE.InstancedMesh(geos[k], mats[k] || veg, idx.length);
        idx.forEach((i, c) => { m4.compose(pv.set(a[i], 0, a[i + 1]), q.setFromAxisAngle(UP, a[i + 2]), sv.setScalar(a[i + 3])); im.setMatrixAt(c, m4); });
        im.computeBoundingSphere(); im.castShadow = k !== 'glass' && k !== 'water' && k !== 'citySpray'; im.receiveShadow = true;
        im.userData.far = k === 'tower' || k === 'pole' ? 1400 : 380;
        im.userData.kind = k; im.userData.idx = idx; // pre zrazenie objektu (098y)
        group.add(im); this.tiles.push(im);
      }
    }
    this.buildPowerLines();
    centreWindows(this);
    this.buildShopSigns();
    this.buildBusSigns();
  }
  // smer elektrického vedenia v bode (natočenie konzol stĺpa)
  lineDirAt(x, z) {
    const d = PDATA.il; if (!d) return 0; let best = 1e9, ang = 0;
    for (let i = 0; i < d.length;) { const t = d[i], n = d[i + 1]; i += 2; if (t === 1 || t === 2) for (let k = 0; k < n - 1; k++) { const x1 = d[i + k * 2] / 2, z1 = d[i + k * 2 + 1] / 2, x2 = d[i + k * 2 + 2] / 2, z2 = d[i + k * 2 + 3] / 2; const dd = Math.min(Math.hypot(x1 - x, z1 - z), Math.hypot(x2 - x, z2 - z)); if (dd < best) { best = dd; ang = Math.atan2(-(z2 - z1), x2 - x1) + Math.PI / 2; } } i += n * 2; }
    return best < 8 ? ang : 0;
  }
  // káble medzi stĺpmi s prevesom (reťazovka)
  buildPowerLines() {
    const d = PDATA.il; if (!d) return;
    const tiles = new Map();
    for (let i = 0; i < d.length;) {
      const t = d[i], n = d[i + 1]; i += 2;
      if (t === 1 || t === 2) {
        const h = t === 2 ? 23.8 : 8.55, offs = t === 2 ? [-5.2, 0, 5.2] : [-0.75, 0, 0.75], sag = t === 2 ? 3.5 : 0.7;
        for (let k = 0; k < n - 1; k++) {
          const x1 = d[i + k * 2] / 2, z1 = d[i + k * 2 + 1] / 2, x2 = d[i + k * 2 + 2] / 2, z2 = d[i + k * 2 + 3] / 2, L = Math.hypot(x2 - x1, z2 - z1);
          if (L < 5 || L > 450 || inBaseAbs(x1, z1)) continue;
          const nx = -(z2 - z1) / L, nz = (x2 - x1) / L, key = this.city.key((x1 + x2) / 2, (z1 + z2) / 2, 400);
          let a = tiles.get(key); if (!a) tiles.set(key, a = []);
          const seg = Math.max(4, Math.min(14, Math.round(L / 12))), sg = sag * Math.min(1, L / 60);
          for (const o of offs) for (let s = 0; s < seg; s++) {
            const t0 = s / seg, t1 = (s + 1) / seg, y0 = h - 4 * sg * t0 * (1 - t0), y1 = h - 4 * sg * t1 * (1 - t1);
            a.push(x1 + (x2 - x1) * t0 + nx * o, y0, z1 + (z2 - z1) * t0 + nz * o, x1 + (x2 - x1) * t1 + nx * o, y1, z1 + (z2 - z1) * t1 + nz * o);
          }
        }
      }
      i += n * 2;
    }
    const mat = new THREE.LineBasicMaterial({ color: 0x232527 });
    for (const [, a] of tiles) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.computeBoundingSphere(); const l = new THREE.LineSegments(g, mat); l.userData.far = 900; this.group.add(l); this.tiles.push(l); }
  }
  // tabule nad vchodmi obchodov, reštaurácií, hotelov – skutočné názvy z mapových dát
  buildShopSigns() {
    const city = this.city, d = PDATA.pl; if (!d) return;
    const names = PDATA.inames, S = PDATA.spawn || [0, 0];
    const cand = [];
    for (let i = 0; i < d.length; i += 4) if (!city.centre.assigned.has(i)) cand.push([d[i] / 2, d[i + 1] / 2, d[i + 2], names[d[i + 3]]]);
    cand.sort((a, b) => Math.hypot(a[0] - S[0], a[1] - S[1]) - Math.hypot(b[0] - S[0], b[1] - S[1]));
    const COLS = 8, CW = 256, CH = 48, ROWS = Math.floor(2048 / CH), MAX = COLS * ROWS;
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 2048; const g = cv.getContext('2d');
    const STY = { 0: ['#f4f1ea', '#222'], 1: ['#6b1d1d', '#f3e6c8'], 2: ['#2b1d14', '#f0c060'], 3: ['#4a3022', '#f3e6c8'], 4: ['#1d2b4a', '#e8d090'], 5: ['#1f7a3a', '#fff'], 6: ['#2c6e2f', '#fff'], 7: ['#111', '#fff'], 8: ['#1b4f9c', '#fff'], 9: ['#c8102e', '#fff'], 10: ['#6a2c5a', '#fff'] };
    const used = new Map(), pos = [], uv = [], nrm = [];
    let n = 0;
    for (const [x, z, cat, name] of cand) {
      if (n >= MAX) break;
      // budova pri podniku
      let bi = -1, bd = 14; city.near(x, z, 16, (j) => { const dd = city.dist2D(j, x, z); if (dd < bd && city.cls[j] !== 4) { bd = dd; bi = j; } });
      if (bi < 0 || bi === PRIOR.id || bi===CENTRE.mall || bi===CENTRE.cinema) continue;
      const R = city.rings(bi)[0], m = R.length / 2;
      // stena: so vchodom, inak najbližšia k podniku/ulici
      const doors = city.doorOf.get(bi); let k = -1, u0 = 0;
      if (doors) for (const [kk, dr] of doors) { k = kk; u0 = dr.u0; break; }
      if (k < 0) { let best = 1e9; for (let e = 0; e < m; e++) { const e2 = (e + 1) % m, x1 = R[e * 2], z1 = R[e * 2 + 1], dx = R[e2 * 2] - x1, dz = R[e2 * 2 + 1] - z1, L = Math.hypot(dx, dz); if (L < 3) continue; const t = clamp(((x - x1) * dx + (z - z1) * dz) / (L * L), 0, 1), dd = Math.hypot(x1 + dx * t - x, z1 + dz * t - z); if (dd < best) { best = dd; k = e; u0 = t * L; } } }
      if (k < 0) continue;
      const e2 = (k + 1) % m, x1 = R[k * 2], z1 = R[k * 2 + 1], dx = R[e2 * 2] - x1, dz = R[e2 * 2 + 1] - z1, L = Math.hypot(dx, dz);
      const ux = dx / L, uz = dz / L;
      // smer von zo steny
      let nx = uz, nz = -ux; const mx = x1 + dx / 2, mz = z1 + dz / 2; if ((mx + nx - city.bx[bi]) ** 2 + (mz + nz - city.bz[bi]) ** 2 < (mx - nx - city.bx[bi]) ** 2 + (mz - nz - city.bz[bi]) ** 2) { nx = -nx; nz = -nz; }
      const key = bi * 100 + k, cnt = used.get(key) || 0; if (cnt >= 3) continue; used.set(key, cnt + 1);
      // text do atlasu
      const col = n % COLS, row = Math.floor(n / COLS), [bg, fg] = STY[cat] || STY[0];
      g.font = 'bold 30px Arial'; const tw = Math.min(CW - 16, g.measureText(name).width + 24);
      g.fillStyle = bg; g.fillRect(col * CW + (CW - tw) / 2, row * CH + 4, tw, CH - 8);
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, col * CW + CW / 2, row * CH + CH / 2 + 1, CW - 20);
      const wm = tw / 46, hm = 0.82; // šírka tabule v metroch
      if (wm > L - 0.6) { n++; continue; }
      const uc = clamp(u0 + (cnt === 0 ? 0 : (cnt === 1 ? -1 : 1) * (wm + 0.8)), wm / 2 + 0.3, L - wm / 2 - 0.3), y = 2.78;
      const cx = x1 + ux * uc + nx * 0.07, cz = z1 + uz * uc + nz * 0.07;
      const A = [cx - ux * wm / 2, y, cz - uz * wm / 2], Bp = [cx + ux * wm / 2, y, cz + uz * wm / 2];
      const u_0 = (col * CW + (CW - tw) / 2) / 2048, u_1 = (col * CW + (CW + tw) / 2) / 2048, v0 = 1 - (row * CH + CH - 4) / 2048, v1 = 1 - (row * CH + 4) / 2048;
      // poradie vrcholov tak, aby predná strana smerovala von
      const quad = [[A, u_0, v0], [Bp, u_1, v0], [[Bp[0], y + hm, Bp[2]], u_1, v1], [[A[0], y + hm, A[2]], u_0, v1]];
      const cr = (quad[1][0][0] - quad[0][0][0]) * 0 + 1, ex = Bp[0] - A[0], ez = Bp[2] - A[2], front = -ez * nx + ex * nz;
      const ord = front > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const o of ord) { const q = quad[o]; pos.push(q[0][0], q[0][1], q[0][2]); uv.push(q[1], q[2]); nrm.push(nx, 0, nz); }
      n++;
    }
    if (!pos.length) return;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); geo.computeBoundingSphere();
    this.signMat = new THREE.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: 0x000000, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const mesh = new THREE.Mesh(geo, this.signMat); mesh.userData.far = 1e9; this.group.add(mesh);
    this.signCount = pos.length / 18;
  }
  // tabuľky zastávok s menom
  buildBusSigns() {
    if (!this.busStops.length) return;
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024; const g = cv.getContext('2d');
    const CW = 256, CH = 64, COLS = 4, pos = [], uv = [], nrm = [];
    this.busStops.slice(0, 64).forEach(([x, z, rot, name], n) => {
      const col = n % COLS, row = Math.floor(n / COLS);
      g.fillStyle = '#1c4fa0'; g.fillRect(col * CW + 2, row * CH + 2, CW - 4, CH - 4);
      g.fillStyle = '#ffd200'; g.fillRect(col * CW + 6, row * CH + 6, 44, CH - 12); g.fillStyle = '#1c4fa0'; g.font = 'bold 26px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🚏', col * CW + 28, row * CH + CH / 2 + 2);
      g.fillStyle = '#fff'; g.font = 'bold 20px Arial'; g.textAlign = 'left'; g.fillText((name || 'Zastávka').slice(0, 22), col * CW + 58, row * CH + CH / 2 + 1, CW - 64);
      // tabuľka na stĺpiku zastávky (x = 2.1 v lokálnych súradniciach prístrešku)
      const c = Math.cos(rot), s = Math.sin(rot), px = x + 2.1 * c - 0.5 * s - 0.06 * s, pz = z - 2.1 * s - 0.5 * c - 0.06 * c, y = 2.4;
      const ax = c, az = -s, w = 1.1, h = 0.28;
      const u0 = col * CW / 1024, u1 = (col + 1) * CW / 1024, v0 = 1 - (row + 1) * CH / 1024, v1 = 1 - row * CH / 1024;
      const q = [[px - ax * w / 2, y, pz - az * w / 2, u0, v0], [px + ax * w / 2, y, pz + az * w / 2, u1, v0], [px + ax * w / 2, y + h, pz + az * w / 2, u1, v1], [px - ax * w / 2, y + h, pz - az * w / 2, u0, v1]];
      for (const o of [0, 1, 2, 0, 2, 3]) { pos.push(q[o][0], q[o][1], q[o][2]); uv.push(q[o][3], q[o][4]); nrm.push(-s, 0, -c); }
    });
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide })); mesh.userData.far = 400; this.group.add(mesh); this.tiles.push(mesh);
  }
  update(dt) {
    this.visT = (this.visT || 0) - dt; if (this.visT > 0) return; this.visT = 0.5;
    const {show} = streetView(this.group), air = game.camera.position.y > 60 ? 2 : 1;
    for (const im of this.tiles) show(im, (im.userData.far || 400) * air);
    this.centreMat.emissiveIntensity = game.night ? .58 : .08;
    if (this.signMat) this.signMat.emissive.setScalar(game.night ? 0.85 : 0);
  }
}
Game.prototype.initInfra = function () { const t0 = performance.now(); this.infra = new Infra(this.city, this.base.group); this.infraMs = Math.round(performance.now() - t0); };
