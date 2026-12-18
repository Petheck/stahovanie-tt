// =====================================================================
//  KOLÍZIE OBJEKTOV: lampy, lavičky, koše, stĺpy, hydranty, stĺpiky, prístrešky
//  zastávok, fontány, trafostanice, automaty, zábradlia a zvodidlá mostov (city.railSegs – už bez kúskov na inej vozovke)…
//  Statické kvádre v okolí hráča (zásobník telies sa presúva s hráčom)
// =====================================================================
// rozmery [polovičné x, y, z, posun x, posun y, posun z] v lokálnych súradniciach objektu
const COLL_SHAPES = {
  bench: [[0.9, 0.42, 0.24, 0, 0.42, 0.05]],
  shelter: [[1.7, 1.25, 0.06, 0, 1.25, 0.8], [0.06, 1.25, 0.7, -1.65, 1.25, 0.1], [0.06, 1.25, 0.7, 1.65, 1.25, 0.1]],
  bin: [[0.25, 0.45, 0.25, 0, 0.45, 0]],
  recycle: [[2.3, 0.8, 0.56, 0, 0.8, 0]],
  post: [[0.2, 0.75, 0.14, 0, 0.75, 0]],
  fountain: [[3.3, 0.3, 3.3, 0, 0.3, 0], [0.6, 0.9, 0.6, 0, 0.9, 0]],
  hydrant: [[0.15, 0.4, 0.15, 0, 0.4, 0]],
  pole: [[0.16, 4.5, 0.16, 0, 4.5, 0]],
  tower: [[0.25, 13, 0.25, -1.6, 13, -1.6], [0.25, 13, 0.25, 1.6, 13, -1.6], [0.25, 13, 0.25, -1.6, 13, 1.6], [0.25, 13, 0.25, 1.6, 13, 1.6]],
  art: [[0.6, 1.3, 0.6, 0, 1.3, 0]],
  info: [[0.8, 1.1, 0.08, 0, 1.1, 0]],
  vending: [[0.45, 0.95, 0.4, 0, 0.95, 0]],
  bollard: [[0.1, 0.45, 0.1, 0, 0.45, 0]],
  charge: [[0.3, 0.8, 0.2, 0, 0.8, 0]],
  bike: [[1.1, 0.3, 0.06, 0, 0.3, 0]],
  trafo: [[1.2, 1.25, 1.0, 0, 1.25, 0]],
  lamp: [[0.11, 3.25, 0.11, 0, 3.25, 0]],
  blamp: [[0.12, 3.75, 0.12, 0, 3.75, 0]],
};
Object.assign(COLL_SHAPES, {
  citySeat:COLL_SHAPES.bench, cityStop:COLL_SHAPES.shelter, cityKiosk:COLL_SHAPES.vending,
  cinemaBowl:[[1.53,.32,1.53,0,.32,0],[.28,1.37,.28,0,1.37,0]],
  cityPool:[[.64,.95,.64,0,.95,0]], patio:[[.88,.43,.33,0,.43,0]], drinking:[[.18,.54,.18,0,.54,0]]
});
class PropColliders {
  constructor() {
    const list = []; // x, z, ang, hx, hy, hz, y
    const src = []; // pôvod: typ (1 mobiliár, 2 lampa, 3 lampa mosta, 4 zábradlie), a, b
    this.kinds = Object.keys(COLL_SHAPES);
    const add = (x, z, ang, sh, sc = 1, y0 = null, st = 0, sa = 0, sb = 0) => {
      const c = Math.cos(ang), s = Math.sin(ang), base = y0 === null ? (typeof TERR !== 'undefined' ? TERR.hObj(x, z) : 0) : y0;
      for (const [hx, hy, hz, ox, oy, oz] of sh) { list.push(x + (ox * c + oz * s) * sc, z + (-ox * s + oz * c) * sc, ang, hx * sc, hy * sc, hz * sc, base + oy * sc); src.push(st, sa, sb); }
    };
    add(-3631,987,SNP.angle,[[1.18,1.58,.82,0,1.58,0]]);
    for(const [x,z,r] of SNP.benches)add(...SNP.world(x,z),SNP.angle+r,[[.99,.43,.3,0,.43,0]]);
    for(const [x,z] of SNP.lamps)add(...SNP.world(x,z),0,COLL_SHAPES.lamp);
    for(const x of [-3.34,3.34])add(...SNP.world(x,-2.62),0,[[.1,3.82,.1,0,3.82,0]]);
    for(const {x,z,a,length} of game.city.pools.edges)
      add(x,z,a,[[length*.5,.21,.18,0,.21,0]]);
    for(const [x,z] of game.city.centre.saplings)add(x,z,0,[[.15,1.1,.15,0,1.1,0]]);
    const arcade=game.city.centre.arcade;
    if(arcade)for(const u of arcade.pillars){
      const [x,,z]=frontPoint(arcade,u,0,2.9);
      add(x,z,-Math.atan2(arcade.uz,arcade.ux),[[.18,1.4,.18,0,1.4,0]],1,null,5,arcade.id);
    }
    const cinema=game.city.centre.cinema;
    if(cinema)for(const u of [9.58,16.76]){
      const [x,,z]=frontPoint(cinema,u,0,2.94);
      add(x,z,-Math.atan2(cinema.uz,cinema.ux),[[.1,1.8,.1,0,1.8,0]],1,null,5,cinema.id);
    }
    // mestský mobiliár (polohy z dát)
    const it = (game.infra && game.infra.items) || {};
    for (const k in it) { const sh = COLL_SHAPES[k]; if (!sh) continue; const a = it[k]; for (let i = 0; i < a.length; i += 4) add(a[i], a[i + 1], a[i + 2], sh, a[i + 3], null, 1, this.kinds.indexOf(k), i); }
    // pouličné lampy (stĺp)
    const m4 = new THREE.Matrix4(), pv = new THREE.Vector3(), q = new THREE.Quaternion(), sv = new THREE.Vector3();
    (game.city.lampTiles || []).forEach((im, ti) => { for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m4); m4.decompose(pv, q, sv); add(pv.x, pv.z, 0, COLL_SHAPES.lamp, 1, pv.y, 2, ti, i); } });
    // lampy na mostoch
    const bl = game.bridges && game.bridges.lamps; if (bl) for (let i = 0; i < bl.length; i += 4) add(bl[i], bl[i + 2], 0, COLL_SHAPES.blamp, 1, bl[i + 1], 3, 0, i);
    // zvodidlá / zábradlia pozdĺž mostných úsekov (aj nad pevninou)
    const rs = game.city.railSegs || [];
    for (let i = 0; i < rs.length; i += 4) {
      const x1 = rs[i], z1 = rs[i + 1], dx = rs[i + 2] - x1, dz = rs[i + 3] - z1, len = Math.hypot(dx, dz); if (len < 0.3) continue;
      list.push(x1 + dx / 2, z1 + dz / 2, Math.atan2(dx / len, dz / len), 0.06, 0.55, len / 2 + 0.03, 0.55); src.push(4, 0, i);
    }
    this.L = new Float32Array(list); this.n = list.length / 7; this.src = new Int32Array(src); this.dead = new Uint8Array(this.n);
    this.G = 16; this.grid = new Map();
    for (let i = 0; i < this.n; i++) { const k = Math.floor(this.L[i * 7] / this.G) * 100003 + Math.floor(this.L[i * 7 + 1] / this.G); let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(i); }
    this.pool = [];
    for (let k = 0; k < 360; k++) {
      const b = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: game.pmat.static, collisionFilterGroup: CG.STATIC, collisionFilterMask: MASK_ALL });
      b.addShape(new CANNON.Box(new CANNON.Vec3(0.5, 0.5, 0.5))); b.position.set(0, -700, 0); b.userData = { kind: 'prop', static: true, on: false };
      this.pool.push(b); // do sveta sa pridá až pri priradení (nečinné telesá by spomaľovali broadphase)
    }
    this.last = [1e9, 1e9]; this.count = 0;
    this.nearby = new NearbyBodies();
    this.nearCars = [];
  }
  update() {
    const p = game.player, src = p.inVehicle ? p.inVehicle.body.position : p.body.position;
    const ax = game.world.absX(src.x), az = game.world.absZ(src.z);
    const jumped = (ax-this.frameX)**2 + (az-this.frameZ)**2 > 225;
    this.frameX=ax; this.frameZ=az;
    if ((ax-this.last[0])**2 + (az-this.last[1])**2 < 64) return;
    this.last[0]=ax; this.last[1]=az;
    this.nearby.clear();
    const R=70, G=this.G, L=this.L, cand=this.nearby.rows;
    for (let gx = Math.floor((ax - R) / G); gx <= Math.floor((ax + R) / G); gx++) for (let gz = Math.floor((az - R) / G); gz <= Math.floor((az + R) / G); gz++) {
      const a = this.grid.get(gx * 100003 + gz); if (!a) continue;
      for (const i of a) { if (this.dead[i] || (this.src[i*3]===5 && game.city.state[this.src[i*3+1]]===2)) continue; const d = (L[i * 7] - ax) ** 2 + (L[i * 7 + 1] - az) ** 2; if (d < R * R) this.nearby.add(d,i); }
    }
    // objekt, v ktorom práve stojí vozidlo (spawn, teleport), sa nezapne – inak by sa auto zaklinilo;
    // zapne sa pri ďalšom obnovení, keď je miesto voľné
    const vs = this.nearCars; vs.length=0;
    for (const v of game.vehicles || []) { if (!v.body || v.destroyed) continue; const vx = game.world.absX(v.body.position.x), vz = game.world.absZ(v.body.position.z); if ((vx - ax) ** 2 + (vz - az) ** 2 < (R + 15) ** 2) vs.push(vx, vz, v.body.position.y, Math.min(6, v.body.boundingRadius || 2.5) * 0.85); }
    const prev = jumped ? null : this.asg;
    if (vs.length) for (let c = cand.length - 1; c >= 0; c--) {
      if (prev?.has(cand[c][1])) continue; // už aktívny objekt ostáva (inak by ním auto prešlo)
      const i = cand[c][1] * 7, x = L[i], z = L[i + 1], r = Math.max(L[i + 3], L[i + 5]);
      for (let k = 0; k < vs.length; k += 4) if (Math.abs(vs[k + 2] - L[i + 6]) < L[i + 4] + 2 && (vs[k] - x) ** 2 + (vs[k + 1] - z) ** 2 < (vs[k + 3] + r) ** 2) { cand.splice(c, 1); break; }
    }
    // prírastkovo: telesá ostávajú vo svete (nepotrebné sú odparkované pod mapou – broadphase ich ignoruje),
    // nový tvar dostanú len novo pridané objekty
    if (!this.asg) { this.asg = new Map(); this.free = []; for (const b of this.pool) { if (!b.userData.on) { game.physics.addBody(b); b.userData.on = true; } b.userData.ci = -1; this.free.push(b); } }
    const want = this.nearby.select(this.pool.length);
    for (const [ci, b] of this.asg) if (!want.has(ci)) this.park(ci);
    for (const ci of want) {
      if (this.asg.has(ci)) continue;
      const b = this.free.pop(); if (!b) break;
      const i = ci * 7, sh = b.shapes[0];
      sh.halfExtents.set(L[i + 3], L[i + 4], L[i + 5]); refitStaticBox(sh); b.updateBoundingRadius();
      b.position.set(game.world.localX(L[i]), L[i + 6], game.world.localZ(L[i + 1]));
      b.quaternion.setFromAxisAngle(_pcUp, L[i + 2]); b.aabbNeedsUpdate = true; b.userData.ci = ci; this.asg.set(ci, b);
    }
    this.count = this.asg.size;
  }
  park(ci) { const b = this.asg && this.asg.get(ci); if (!b) return; b.position.set(0, -700, 0); b.aabbNeedsUpdate = true; b.userData.ci = -1; this.asg.delete(ci); this.free.push(b); }
  onShift() { this.last = [1e9, 1e9]; this.frameX=this.frameZ=undefined; }
}
const _pcUp = new CANNON.Vec3(0, 1, 0);
Game.prototype.initColliders = function () { const t0 = performance.now(); this.colliders = new PropColliders(); this.collMs = Math.round(performance.now() - t0); };
