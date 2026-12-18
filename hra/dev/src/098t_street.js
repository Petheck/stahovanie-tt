// =====================================================================
//  ULICE 2: fyzicky zvýšené chodníky (obrubník 12 cm – kolesá ho cítia),
//  dopravné značky pri každej križovatke / priechode (dajú sa zraziť – spadnú na zem)
// =====================================================================
// ---------------------------------------------------------------- obrubníky: statické kvádre okolo hráča
// Geometria obrubníkov sa nemení. Priprav stredy, polovičné rozmery
// a uhly raz počas načítania. Pôvodný zoznam zostáva aj pre detaily okraja.
function kerbBoxes(S) {
  const boxes = new Float64Array(S.length / 9 * 5);
  for (let i=0,k=0; i<S.length; i+=9,k+=5) {
    const dx=(S[i+2]+S[i+4])/2-(S[i]+S[i+6])/2;
    const dz=(S[i+3]+S[i+5])/2-(S[i+1]+S[i+7])/2;
    const wx=(S[i+4]+S[i+6])/2-(S[i]+S[i+2])/2;
    const wz=(S[i+5]+S[i+7])/2-(S[i+1]+S[i+3])/2;
    boxes[k]=(S[i]+S[i+2]+S[i+4]+S[i+6])/4;
    boxes[k+1]=(S[i+1]+S[i+3]+S[i+5]+S[i+7])/4;
    boxes[k+2]=(Math.hypot(wx,wz)||2.6)/2;
    boxes[k+3]=(Math.hypot(dx,dz)||.1)/2+.03;
    boxes[k+4]=Math.atan2(dx,dz);
  }
  return boxes;
}
async function prepareKerbs(segs) {
  let worker,url,timer;
  try {
    if (typeof Worker === 'undefined') return kerbBoxes(segs);
    const code=kerbBoxes.toString()+'\nonmessage=e=>{const a=kerbBoxes(e.data);postMessage(a,[a.buffer])}';
    url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
    worker=new Worker(url);
    return await new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(Error('Timeout')),15000);
      worker.onmessage=e=>resolve(e.data);
      worker.onerror=worker.onmessageerror=reject;
      worker.postMessage(segs);
    });
  } catch {
    return kerbBoxes(segs);
  } finally {
    clearTimeout(timer);
    worker?.terminate();
    if (url) URL.revokeObjectURL(url);
  }
}
class KerbPhysics {
  constructor(city,boxes) {
    this.segs = city.walkSegs || []; this.G = 16; this.grid = new Map();
    this.boxes=boxes;
    this.nearby=new NearbyBodies();
    for (let i=0,j=0; i<this.segs.length; i+=9,j+=5) {
      const k=Math.floor(boxes[j]/this.G)*100003+Math.floor(boxes[j+1]/this.G);
      let a=this.grid.get(k);
      if(!a)this.grid.set(k,a=[]);
      a.push(i);
    }
    this.pool = [];
    for (let k = 0; k < 340; k++) {
      const b = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: game.pmat.ground, collisionFilterGroup: CG.STATIC, collisionFilterMask: MASK_ALL });
      b.addShape(new CANNON.Box(new CANNON.Vec3(1, 0.2, 1))); b.position.set(0, -600, 0); b.userData = { kind: 'kerb', on: false };
      this.pool.push(b);
    }
    this.last = [1e9, 1e9]; this.count = 0;
  }
  update() {
    const p = game.player, src = p.inVehicle ? p.inVehicle.body.position : p.body.position;
    const ax = game.world.absX(src.x), az = game.world.absZ(src.z);
    if (Math.hypot(ax - this.last[0], az - this.last[1]) < 6) return;
    this.last = [ax, az];
    this.nearby.clear();
    const S = this.segs, G = this.G, R = 34;
    for (let gx = Math.floor((ax - R) / G); gx <= Math.floor((ax + R) / G); gx++) for (let gz = Math.floor((az - R) / G); gz <= Math.floor((az + R) / G); gz++) {
      const a = this.grid.get(gx * 100003 + gz); if (!a) continue;
      for (const i of a) { const cx = (S[i] + S[i + 4]) / 2, cz = (S[i + 1] + S[i + 5]) / 2, d = (cx - ax) ** 2 + (cz - az) ** 2; if (d < R * R) this.nearby.add(d,i); }
    }
    // prírastkovo: telesá ostávajú vo svete (nepotrebné odparkované pod mapou), tvar sa počíta len pre nové úseky
    if (!this.asg) { this.asg = new Map(); this.free = []; for (const b of this.pool) { if (!b.userData.on) { game.physics.addBody(b); b.userData.on = true; } this.free.push(b); } }
    const want = this.nearby.select(this.pool.length);
    for (const [i, b] of this.asg) if (!want.has(i)) { b.position.set(0, -600, 0); b.aabbNeedsUpdate = true; this.asg.delete(i); this.free.push(b); }
    for (const i of want) {
      if (this.asg.has(i)) continue;
      const b = this.free.pop(); if (!b) break;
      const k=i/9*5, boxes=this.boxes, sh=b.shapes[0];
      sh.halfExtents.set(boxes[k+2], .225, boxes[k+3]);
      sh.updateConvexPolyhedronRepresentation(); sh.updateBoundingSphereRadius(); b.updateBoundingRadius();
      b.position.set(game.world.localX(boxes[k]), S[i+8]-.225, game.world.localZ(boxes[k+1]));
      b.quaternion.setFromAxisAngle(_kerbUp.set(0,1,0),boxes[k+4]);
      b.aabbNeedsUpdate = true; this.asg.set(i, b);
    }
    this.count = this.asg.size;
  }
  onShift() { this.last = [1e9, 1e9]; }
}
const _kerbUp = new CANNON.Vec3();

// ---------------------------------------------------------------- dopravné značky
function signTextures() {
  const T = {};
  const mk = (draw) => { const t = canvasTex(128, (g, s) => { g.clearRect(0, 0, s, s); draw(g, s); }, { repeat: false }); t.anisotropy = 4; return t; };
  const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  T.give = mk((g, s) => { poly(g, [[4, 12], [s - 4, 12], [s / 2, s - 6]]); g.fillStyle = '#c4161c'; g.fill(); poly(g, [[25, 23], [s - 25, 23], [s / 2, s - 34]]); g.fillStyle = '#fff'; g.fill(); });
  T.stop = mk((g, s) => { const oct = (r) => { g.beginPath(); for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * Math.PI * 2; g.lineTo(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r); } g.closePath(); };
    oct(s * 0.48); g.fillStyle = '#fff'; g.fill(); oct(s * 0.43); g.fillStyle = '#c4161c'; g.fill(); g.fillStyle = '#fff'; g.font = 'bold 34px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STOP', s / 2, s / 2 + 2); });
  T.main = mk((g, s) => { const d = (r) => poly(g, [[s / 2, s / 2 - r], [s / 2 + r, s / 2], [s / 2, s / 2 + r], [s / 2 - r, s / 2]]);
    d(62); g.fillStyle = '#222'; g.fill(); d(59); g.fillStyle = '#fff'; g.fill(); d(40); g.fillStyle = '#f2b705'; g.fill(); });
  T.zebra = mk((g, s) => { g.fillStyle = '#fff'; g.fillRect(4, 4, s - 8, s - 8); g.fillStyle = '#1d5aa6'; g.fillRect(8, 8, s - 16, s - 16);
    poly(g, [[s / 2, 20], [s - 18, s - 24], [18, s - 24]]); g.fillStyle = '#fff'; g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(s / 2 + 2, 50, 6, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#111'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(s / 2, 58); g.lineTo(s / 2 - 3, 78); g.lineTo(s / 2 - 12, 92); g.moveTo(s / 2 - 3, 78); g.lineTo(s / 2 + 8, 92); g.moveTo(s / 2 - 1, 64); g.lineTo(s / 2 - 12, 74); g.moveTo(s / 2 - 1, 64); g.lineTo(s / 2 + 10, 72); g.stroke();
    g.fillStyle = '#111'; for (let k = 0; k < 4; k++) g.fillRect(30 + k * 18, 98, 10, 4); });
  const speed = (n) => mk((g, s) => { g.beginPath(); g.arc(s / 2, s / 2, 60, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(s / 2, s / 2, 57, 0, 7); g.fillStyle = '#c4161c'; g.fill(); g.beginPath(); g.arc(s / 2, s / 2, 44, 0, 7); g.fillStyle = '#fff'; g.fill();
    g.fillStyle = '#111'; g.font = 'bold 46px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), s / 2, s / 2 + 3); });
  T.s50 = speed(50); T.s30 = speed(30);
  T.noent = mk((g, s) => { g.beginPath(); g.arc(s / 2, s / 2, 60, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(s / 2, s / 2, 57, 0, 7); g.fillStyle = '#c4161c'; g.fill(); g.fillStyle = '#fff'; g.fillRect(22, s / 2 - 11, s - 44, 22); });
  T.ped = mk((g, s) => { g.fillStyle = '#fff'; g.fillRect(4, 4, s - 8, s - 8); g.fillStyle = '#1d5aa6'; g.fillRect(8, 8, s - 16, s - 16); g.fillStyle = '#fff'; g.fillRect(16, 16, s - 32, s - 50);
    g.fillStyle = '#111'; g.beginPath(); g.arc(50, 34, 6, 0, 7); g.arc(80, 30, 6, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#111'; g.lineCap = 'round'; g.beginPath(); g.moveTo(50, 42); g.lineTo(50, 60); g.lineTo(44, 74); g.moveTo(50, 60); g.lineTo(57, 74); g.moveTo(80, 38); g.lineTo(80, 58); g.lineTo(74, 72); g.moveTo(80, 58); g.lineTo(86, 72); g.stroke();
    g.fillStyle = '#fff'; g.font = 'bold 15px Arial'; g.textAlign = 'center'; g.fillText('ZÓNA', s / 2, s - 22); });
  T.round = mk((g, s) => { g.beginPath(); g.arc(s / 2, s / 2, 60, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(s / 2, s / 2, 57, 0, 7); g.fillStyle = '#1d5aa6'; g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 9; for (let k = 0; k < 3; k++) { const a0 = k * 2.094 - 0.3; g.beginPath(); g.arc(s / 2, s / 2, 30, a0, a0 + 1.35); g.stroke(); const a1 = a0 + 1.35, hx = s / 2 + Math.cos(a1) * 30, hy = s / 2 + Math.sin(a1) * 30, tx = -Math.sin(a1), ty = Math.cos(a1);
      g.fillStyle = '#fff'; poly(g, [[hx + tx * 12, hy + ty * 12], [hx - ty * 11 - tx * 3, hy + tx * 11 - ty * 3], [hx + ty * 11 - tx * 3, hy - tx * 11 - ty * 3]]); g.fill(); } });
  T.bus = mk((g, s) => { g.fillStyle = '#fff'; g.fillRect(14, 4, s - 28, s - 8); g.fillStyle = '#1d5aa6'; g.fillRect(18, 8, s - 36, s - 16); g.fillStyle = '#fff'; g.fillRect(28, 34, s - 56, 40); g.fillStyle = '#1d5aa6'; g.fillRect(32, 40, s - 64, 16);
    g.fillStyle = '#111'; g.beginPath(); g.arc(42, 78, 6, 0, 7); g.arc(s - 42, 78, 6, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 13px Arial'; g.textAlign = 'center'; g.fillText('ZASTÁVKA', s / 2, 104); });
  return T;
}
class StreetSigns {
  constructor(city, group) {
    this.city = city; this.group = group; this.list = [];
    const T = signTextures(), types = Object.keys(T);
    const osm = (game.infra && game.infra.osmSigns) || [];
    const near = (arr, x, z, r) => arr.some((q) => (q[0] - x) ** 2 + (q[1] - z) ** 2 < r * r);
    const occ = (x, z) => city.occupied && city.occupied(x, z, 0.4);
    const add = (x, z, rot, plates) => { if (occ(x, z)) return; this.list.push({ x, z, rot, plates, st: 0 }); };
    for (const s of osm) add(s[0], s[1], s[2], [[s[3], 0]]);
    const osmPos = osm.map((s) => [s[0], s[1]]);
    // križovatky
    for (const J of city.roadNodes || []) {
      const A = J.arms; let minC = 99; for (const a of A) minC = Math.min(minC, a.cls);
      if (minC > 7) continue;
      const nMinor = A.filter((a) => a.cls > minC && a.cls <= 7).length;
      const ring = A.length >= 3 && A.every((a) => city.lines[a.li].len < 45) && A.length <= 4 && minC <= 4;
      for (const a of A) {
        if (a.cls > 7) continue;
        const L = city.lines[a.li]; if (!L || L.len < 14) continue;
        const rx = a.uz, rz = -a.ux, off = a.hw + (a.walk ? 1.6 : 0.8);
        const d = a.d + 2.0, x = J.x + a.ux * d + rx * off, z = J.z + a.uz * d + rz * off, rot = Math.atan2(a.ux, a.uz);
        if (a.cls > minC && nMinor) { if (!near(osmPos, x, z, 14)) add(x, z, rot, [[a.cls >= 6 && hash01(J.x | 0, J.z | 0) < 0.12 ? 'stop' : 'give', 0]]); }
        else if (nMinor && a.cls <= 5 && L.len > 25) {
          // Na námestí výpočet šírky bežnej ulice kládol značky do státí a na vstupné schody.
          const [u,v]=SNP.local(x,z);
          if(Math.abs(v)>26&&Math.abs(v)<51&&Math.abs(u)<24){
            const edge=v<-42?-48.68:v<-30?-26.68:v<38?28.03:46.92;
            add(...SNP.world(u,edge),rot,[['main',0]]);
          }else add(x,z,rot,[['main',0]]);
        }
        // opakovanie rýchlosti za križovatkou na hlavných cestách (pravá strana v smere jazdy od uzla)
        if (a.cls <= 3 && L.len > 70 && hash01(a.li, 3) < 0.6) {
          const lx = -a.uz, lz = a.ux, d2 = a.d + 14;
          add(J.x + a.ux * d2 + lx * off, J.z + a.uz * d2 + lz * off, Math.atan2(-a.ux, -a.uz), [['s50', 0]]);
        }
        void ring;
      }
    }
    for(const [x,z] of [[24.54,-22.3],[32.58,-26.16],[24.6,20.8],[32.67,24.53]])
      add(...SNP.world(x,z),SNP.angle,[['zebra',0],['zebra',Math.PI]]);
    // priechody pre chodcov (z dát): značka na oboch koncoch, obojstranná
    for (const L of city.lines) {
      if (L.cls !== 12) continue;
      const p = L.pts, n = p.length / 2; if (n < 2) continue;
      for (const [j, jj] of [[0, 1], [n - 1, n - 2]]) {
        let ux = p[j * 2] - p[jj * 2], uz = p[j * 2 + 1] - p[jj * 2 + 1]; const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l;
        const x = p[j * 2] + ux * 0.9 - uz * 0.6, z = p[j * 2 + 1] + uz * 0.9 + ux * 0.6, rot = Math.atan2(-uz, ux);
        add(x, z, rot, [['zebra', 0], ['zebra', Math.PI]]);
      }
    }
    // pešie zóny: vjazd z vozovky na dlažbu
    const cob = new Map();
    for (const L of city.lines) { if (L.cls !== 8) continue; const p = L.pts, n = p.length / 2; for (const j of [0, n - 1]) cob.set(Math.round(p[j * 2]) + ',' + Math.round(p[j * 2 + 1]), [j, L]); }
    for (const J of city.roadNodes || []) void J;
    for (const L of city.lines) {
      const c = ROAD_CLS[L.cls]; if (!c || c.m !== 'asphalt' || L.cls > 7) continue;
      const p = L.pts, n = p.length / 2;
      for (const [j, jj] of [[0, 1], [n - 1, n - 2]]) {
        const hit = cob.get(Math.round(p[j * 2]) + ',' + Math.round(p[j * 2 + 1])); if (!hit) continue;
        let ux = p[j * 2] - p[jj * 2], uz = p[j * 2 + 1] - p[jj * 2 + 1]; const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l;
        const hw = c.w / 2 + 0.9, x = p[j * 2] - ux * 2 + uz * hw, z = p[j * 2 + 1] - uz * 2 - ux * hw;
        add(x, z, Math.atan2(-ux, -uz), [['ped', 0]]);
      }
    }
    // zastávky MHD: označník
    for (const b of (game.infra && game.infra.busStops) || []) { const [x, z, rot] = b; add(x + Math.cos(rot) * 2.4, z - Math.sin(rot) * 2.4, rot + Math.PI, [['bus', 0]]); }
    // odstrániť tesné duplikáty
    const G = 6, seen = new Map(), keep = [];
    for (const s of this.list) { const k = Math.floor(s.x / G) * 100003 + Math.floor(s.z / G), a = seen.get(k) || []; if (a.some((o) => (o.x - s.x) ** 2 + (o.z - s.z) ** 2 < 1.2 && o.plates[0][0] === s.plates[0][0])) continue; a.push(s); seen.set(k, a); keep.push(s); }
    this.list = keep;
    // ---------------- meshe po dlaždiciach 300 m
    const poleG = new THREE.CylinderGeometry(0.03, 0.03, 2.75, 6).translate(0, 1.375, 0);
    const plateG = new THREE.PlaneGeometry(0.7, 0.7).translate(0, 2.3, 0.045);
    const poleM = new THREE.MeshLambertMaterial({ color: 0x8d9296 });
    const mats = {};
    for (const t of types) {
      const m = new THREE.MeshLambertMaterial({ map: T[t], transparent: false, alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: T[t], emissiveIntensity: 0.08 });
      m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.42, 0.44, 0.46);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if (!gl_FrontFacing) totalEmissiveRadiance *= 0.0;'); };
      m.customProgramCacheKey = () => 'sign2';
      mats[t] = m;
    }
    this.mats = mats;
    const tiles = new Map();
    this.list.forEach((s, i) => { const k = city.key(s.x, s.z, 300); let t = tiles.get(k); if (!t) tiles.set(k, t = []); t.push(i); });
    this.tiles = []; this.grid = new Map(); this.G = 10;
    const m4 = new THREE.Matrix4();
    for (const [, idx] of tiles) {
      const pole = new THREE.InstancedMesh(poleG, poleM, idx.length); pole.castShadow = true; pole.receiveShadow = true;
      const byT = {}; for (const i of idx) for (const [t] of this.list[i].plates) byT[t] = (byT[t] || 0) + 1;
      const pm = {}; for (const t in byT) { pm[t] = new THREE.InstancedMesh(plateG, mats[t], byT[t]); pm[t].castShadow = true; pm[t].count = 0; }
      idx.forEach((i, c) => {
        const s = this.list[i]; s.pole = [pole, c]; s.pm = [];
        for (const [t, ro] of s.plates) { const im = pm[t]; s.pm.push([im, im.count++, ro]); }
        this.setMat(s, null);
        const gk = Math.floor(s.x / this.G) * 100003 + Math.floor(s.z / this.G); let a = this.grid.get(gk); if (!a) this.grid.set(gk, a = []); a.push(s);
      });
      for (const im of [pole, ...Object.values(pm)]) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.userData.far = 260; this.group.add(im); this.tiles.push(im); }
    }
    void m4;
    this.counts = {}; for (const s of this.list) for (const [t] of s.plates) this.counts[t] = (this.counts[t] || 0) + 1;
    this.falling = [];
  }
  // matica stĺpika + tabúľ (q = natočenie pri páde okolo päty)
  setMat(s, q) {
    const m = _sm1, r = _sm2;
    m.makeRotationY(s.rot); if (q) m.premultiply(_sm3.makeRotationFromQuaternion(q)); m.setPosition(s.x, s.y0 || 0, s.z);
    s.pole[0].setMatrixAt(s.pole[1], m); s.pole[0].instanceMatrix.needsUpdate = true;
    for (const [im, c, ro] of s.pm) { r.makeRotationY(ro); r.premultiply(m); im.setMatrixAt(c, r); im.instanceMatrix.needsUpdate = true; }
  }
  knock(s, vx, vz, sp) {
    if (s.st) return; s.st = 1;
    let dx = vx, dz = vz; const l = Math.hypot(dx, dz); if (l < 0.01) { dx = 1; dz = 0; } else { dx /= l; dz /= l; }
    s.axis = new THREE.Vector3(dz, 0, -dx); s.t = 0; s.w = Math.min(9, 2 + sp * 0.4); s.a = 0;
    this.falling.push(s);
    const lp = new THREE.Vector3(game.world.localX(s.x), 1, game.world.localZ(s.z));
    game.audio.impact(lp, true);

    this.knocked = (this.knocked || 0) + 1;
  }
  update(dt) {
    // vozidlá zrážajú značky
    for (const v of game.vehicles) {
      if (!v.body || v.destroyed && v.body.velocity.lengthSquared() < 1) continue;
      const bv = v.body.velocity, sp = Math.hypot(bv.x, bv.z); if (sp < 2.2) continue;
      const ax = game.world.absX(v.body.position.x), az = game.world.absZ(v.body.position.z);
      if (Math.abs(ax - game.world.absX(game.focusPos.x)) > 250 || Math.abs(az - game.world.absZ(game.focusPos.z)) > 250) continue;
      const q = v.body.quaternion; _sv1.set(0, 0, -1).applyQuaternion(_sq1.set(q.x, q.y, q.z, q.w));
      const fx = _sv1.x, fz = _sv1.z, fl = Math.hypot(fx, fz) || 1, hx = fx / fl, hz = fz / fl;
      const hl = v.isBus ? 4.9 : (v.type === 'tank' ? 4 : 2.5), hw = v.isBus ? 1.4 : (v.type === 'tank' ? 1.9 : 1.05);
      const G = this.G;
      for (let gx = Math.floor((ax - 8) / G); gx <= Math.floor((ax + 8) / G); gx++) for (let gz = Math.floor((az - 8) / G); gz <= Math.floor((az + 8) / G); gz++) {
        const a = this.grid.get(gx * 100003 + gz); if (!a) continue;
        for (const s of a) {
          if (s.st || Math.abs(v.body.position.y-(s.y0||0)) > 3.5) continue;
          const dx = s.x - ax, dz = s.z - az, lz = dx * hx + dz * hz, lx = -dx * hz + dz * hx;
          if (Math.abs(lz) < hl + 0.1 && Math.abs(lx) < hw + 0.1) { this.knock(s, bv.x, bv.z, sp); bv.x *= 0.97; bv.z *= 0.97; }
        }
      }
    }
    // pád: zrýchľujúce otáčanie okolo päty, odraz pri dopade
    for (let k = this.falling.length - 1; k >= 0; k--) {
      const s = this.falling[k]; s.t += dt;
      s.w += dt * 9 * Math.cos(s.a); s.a += s.w * dt;
      if (s.a >= Math.PI / 2 - 0.06) { s.a = Math.PI / 2 - 0.06; s.w = -s.w * 0.25; if (Math.abs(s.w) < 0.3) { s.st = 2; this.falling.splice(k, 1); } }
      s.y0 = TERR.hObj(s.x,s.z) + 0.04;
      this.setMat(s, _sq2.setFromAxisAngle(s.axis, s.a));
    }
    this.visT = (this.visT || 0) - dt; if (this.visT > 0) return; this.visT = 0.5;
    const cx = game.camera.position.x, cz = game.camera.position.z, gx0 = this.group.position.x, gz0 = this.group.position.z, vs = game.viewScale || 1, air = game.camera.position.y > 60 ? 2 : 1;
    for (const im of this.tiles) { const s = im.boundingSphere; if (!s) continue; const dx = s.center.x + gx0 - cx, dz = s.center.z + gz0 - cz; im.visible = dx * dx + dz * dz < ((im.userData.far || 260) * vs * air + s.radius) ** 2; }
  }
  // výbuch zvalí značky v okolí
  blast(lx, lz, r) {
    const ax = game.world.absX(lx), az = game.world.absZ(lz), G = this.G;
    for (let gx = Math.floor((ax - r) / G); gx <= Math.floor((ax + r) / G); gx++) for (let gz = Math.floor((az - r) / G); gz <= Math.floor((az + r) / G); gz++) {
      const a = this.grid.get(gx * 100003 + gz); if (!a) continue;
      for (const s of a) if (!s.st && (s.x - ax) ** 2 + (s.z - az) ** 2 < r * r) this.knock(s, s.x - ax, s.z - az, 12);
    }
  }
  reset() {
    for (const s of this.list) if (s.st) { s.st = 0; s.y0 = TERR.hObj(s.x,s.z); this.setMat(s, null); }
    this.falling.length = 0;
  }
}
const _sm1 = new THREE.Matrix4(), _sm2 = new THREE.Matrix4(), _sm3 = new THREE.Matrix4(), _sv1 = new THREE.Vector3(), _sq1 = new THREE.Quaternion(), _sq2 = new THREE.Quaternion();
Game.prototype.initStreet = async function () {
  const t0 = performance.now();
  const pending = prepareKerbs(this.city.walkSegs || []);
  this.signs = new StreetSigns(this.city, this.base.group);
  this.kerbs = new KerbPhysics(this.city, await pending);
  this.streetMs = Math.round(performance.now() - t0);
  // výbuchy zvalia značky
  if (!Effects.prototype._sigWrap) {
    Effects.prototype._sigWrap = true;
    const ex = Effects.prototype.explosion;
    Effects.prototype.explosion = function (pos, size = 1, onGround = true) { const r = ex.call(this, pos, size, onGround); if (game.signs && pos.y < 8) game.signs.blast(pos.x, pos.z, 6 * size); return r; };
  }
};
Game.prototype.streetTick = function (dt) {
  this.crash?.update();
  if (this.kerbs) this.kerbs.update();
  if (this.kerbs && this.kerbs.asg) {
    if (!this.gutterDetail) this.gutterDetail = new GutterDetail(this.base.group);
    this.gutterDetail.update(this.kerbs, ...this.kerbs.last, this.city.erosion);
  }
  if (this.colliders) this.colliders.update();
  if (this.terrTick) this.terrTick();
  if (this.signs) this.signs.update(dt);
  if (this.busLine) this.busLine.update(dt);
};
