
// =====================================================================
//  VOJENSKÁ ZÁKLADŇA – zlúčená statická geometria + box collidery
// =====================================================================
// UV v metroch pre box (každá stena dostane mierku podľa svojho rozmeru)
function boxGeo(sx, sy, sz, tileW = 8, tileH = 8) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  const uv = g.attributes.uv;
  const dims = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];
  for (let f = 0; f < 6; f++) {
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, uv.getX(i) * dims[f][0] / tileW, uv.getY(i) * dims[f][1] / tileH);
    }
  }
  return g;
}
function planeGeo(sx, sz, tile = 10) {
  const g = new THREE.PlaneGeometry(sx, sz);
  g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx / tile, uv.getY(i) * sz / tile);
  return g;
}

class Base {
  constructor(scene, physics) {
    this.scene = scene; this.physics = physics;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.batches = new Map();
    this.bodies = [];
    this.flags = [];
    this.spawns = [];
    this.patrols = [];
    this.props = [];
    this.lightPoints = [];
    this.mapShapes = []; // pre minimapu: {type, x, z, sx, sz, rot, color}
    this._mtx = new THREE.Matrix4();
    // odvodené materiály
    MAT.hangarRoof = MAT.corrugated.clone(); MAT.hangarRoof.side = THREE.DoubleSide;
    MAT.hangarDoor = MAT.corrugated.clone(); MAT.hangarDoor.color = new THREE.Color(0x7d8a80);
    MAT.concreteS = MAT.concrete.clone(); MAT.concreteS.polygonOffset = true; MAT.concreteS.polygonOffsetFactor = -1; MAT.concreteS.polygonOffsetUnits = -1;
    MAT.asphaltS = MAT.asphalt.clone(); MAT.asphaltS.polygonOffset = true; MAT.asphaltS.polygonOffsetFactor = -1; MAT.asphaltS.polygonOffsetUnits = -1;
    MAT.contRed = new THREE.MeshStandardMaterial({ map: TEX.corrugated, color: 0xb4503a, roughness: 0.7, metalness: 0.3, flatShading: true });
    MAT.contBlue = new THREE.MeshStandardMaterial({ map: TEX.corrugated, color: 0x4a6a9a, roughness: 0.7, metalness: 0.3, flatShading: true });
    MAT.contGreen = new THREE.MeshStandardMaterial({ map: TEX.corrugated, color: 0x6d8050, roughness: 0.7, metalness: 0.3, flatShading: true });
    MAT.contSand = new THREE.MeshStandardMaterial({ map: TEX.corrugated, color: 0xc4ab7a, roughness: 0.7, metalness: 0.3, flatShading: true });
    MAT.tankWhite = new THREE.MeshStandardMaterial({ color: 0xdedcd4, roughness: 0.45, metalness: 0.4, flatShading: true });
    for (const m of [MAT.contRed, MAT.contBlue, MAT.contGreen, MAT.contSand]) { m.normalMap = TEX.nCorr; m.normalScale.set(0.9, 0.9); }
    this.build();
    this.finalize();
  }
  // --- pomocníci ---
  add(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    _e1.set(rx, ry, rz);
    this._mtx.compose(_v1.set(x, y, z), _q1.setFromEuler(_e1), _v2.set(sx, sy, sz));
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(this._mtx);
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!this.batches.has(mat)) this.batches.set(mat, []);
    this.batches.get(mat).push(g);
  }
  collider(x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, kind = 'building') {
    const b = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: game.pmat.static, collisionFilterGroup: CG.STATIC, collisionFilterMask: MASK_ALL });
    b.addShape(new CANNON.Box(new CANNON.Vec3(sx / 2, sy / 2, sz / 2)));
    b.position.set(x, y, z);
    _q1.setFromEuler(_e1.set(rx, ry, rz));
    b.quaternion.set(_q1.x, _q1.y, _q1.z, _q1.w);
    b.userData = { kind };
    this.physics.addBody(b);
    this.bodies.push(b);
    return b;
  }
  box(mat, x, y, z, sx, sy, sz, ry = 0, collide = true, tileW = 8, tileH = 8) {
    this.add(boxGeo(sx, sy, sz, tileW, tileH), mat, x, y, z, 0, ry, 0);
    if (collide) this.collider(x, y, z, sx, sy, sz, 0, ry, 0);
  }
  surface(mat, x, z, sx, sz, y, tile = 10, ry = 0) {
    const m = mat === MAT.concrete ? MAT.concreteS : mat === MAT.asphalt ? MAT.asphaltS : mat;
    this.add(planeGeo(sx, sz, tile), m, x, y, z, 0, ry, 0);
  }
  mapRect(type, x, z, sx, sz, rot = 0) { this.mapShapes.push({ type, x, z, sx, sz, rot }); }

  // --- stavba ---
  build() {
    this.buildGroundSurfaces();
    this.buildRunwayMarkings();
    this.buildFence();
    this.buildGate();
    this.buildHangars();
    this.buildTower();
    this.buildHeliports();
    this.buildBarracks();
    this.buildAdmin();
    this.buildGarages();
    this.buildDepot();
    this.buildContainers();
    this.buildGuardTowers();
    this.buildDefenses();
    this.buildLights();
    this.buildFlags();
    this.buildExtras();
    this.buildProps();
    this.defineSpawns();
  }
  buildGroundSurfaces() {
    // vnútro základne – mierne suchšia tráva nechávame z terénu; asfalt, betón
    this.surface(MAT.concrete, 0, RUNWAY.z, RUNWAY.x1 - RUNWAY.x0 + 60, RUNWAY.w, 0.05, 15);
    this.mapRect('runway', 0, RUNWAY.z, RUNWAY.x1 - RUNWAY.x0 + 60, RUNWAY.w);
    // rolovacia dráha
    this.surface(MAT.asphalt, 0, -160, 1320, 22, 0.035, 8);
    this.mapRect('taxi', 0, -160, 1320, 22);
    for (const x of [-650, -200, 250, 650]) { this.surface(MAT.asphalt, x, -199, 22, 56.5, 0.036, 8); this.mapRect('taxi', x, -199, 22, 56.5); }
    // plocha pred hangármi
    this.surface(MAT.concrete, -100, -94, 460, 108, 0.04, 10);
    this.mapRect('apron', -100, -94, 460, 108);
    // betón pod hangármi
    this.surface(MAT.concrete, -180, -9, 260, 62, 0.04, 10);
    // heliporty – betónová plocha
    this.surface(MAT.concrete, 310, -85, 200, 60, 0.04, 10);
    this.mapRect('apron', 310, -85, 200, 60);
    // cesty
    this.surface(MAT.asphalt, 0, 60, 1300, 12, 0.03, 8); this.mapRect('road', 0, 60, 1300, 12);
    this.surface(MAT.asphalt, (INNER_X - 6 - 650) / 2, 60, -650 - (INNER_X - 6), 12, 0.031, 8); this.mapRect('road', (INNER_X - 6 - 650) / 2, 60, -650 - (INNER_X - 6), 12);
    this.surface(MAT.asphalt, INNER_X, (54 + GATE_W.z + 6) / 2, 12, GATE_W.z + 6 - 54, 0.031, 8); this.mapRect('road', INNER_X, (54 + GATE_W.z + 6) / 2, 12, GATE_W.z + 6 - 54);
    this.surface(MAT.asphalt, (GATE_W.x + INNER_X + 6) / 2, GATE_W.z, INNER_X + 6 - GATE_W.x + 2, 12, 0.0305, 8); this.mapRect('road', (GATE_W.x + INNER_X + 6) / 2, GATE_W.z, INNER_X + 6 - GATE_W.x + 2, 12);
    this.surface(MAT.asphalt, 0, 7, 12, 94, 0.032, 8); this.mapRect('road', 0, 7, 12, 94);
    this.surface(MAT.asphalt, -572, 83, 12, 34, 0.031, 8); this.mapRect('road', -572, 83, 12, 34);
    this.surface(MAT.asphalt, 560, 165, 12, 198, 0.031, 8); this.mapRect('road', 560, 165, 12, 198);
    this.surface(MAT.concrete, -572, 120, 90, 40, 0.035, 10);
    this.surface(MAT.asphalt, 250, 175, 200, 150, 0.025, 8); this.mapRect('yard', 250, 175, 200, 150);
    this.surface(MAT.asphalt, -90, 440, 140, 80, 0.026, 8); this.mapRect('yard', -90, 440, 140, 80);
    // stredové čiary ciest
    for (let x = -640; x < 640; x += 12) this.add(planeGeo(6, 0.25, 1), MAT.paintYellowLine, x + 3, 0.06, 60);
    for (let z = 70; z < GATE_W.z - 12; z += 12) this.add(planeGeo(0.25, 6, 1), MAT.paintYellowLine, INNER_X, 0.06, z + 3);
    for (let x = GATE_W.x + 4; x < INNER_X - 12; x += 12) this.add(planeGeo(6, 0.25, 1), MAT.paintYellowLine, x + 3, 0.06, GATE_W.z);
  }
  buildRunwayMarkings() {
    const z0 = RUNWAY.z, hw = RUNWAY.w / 2;
    const L = MAT.paintLine, y = 0.075;
    // okrajové čiary
    this.add(planeGeo(RUNWAY.x1 - RUNWAY.x0, 0.9, 1), L, 0, y, z0 - hw + 1.2);
    this.add(planeGeo(RUNWAY.x1 - RUNWAY.x0, 0.9, 1), L, 0, y, z0 + hw - 1.2);
    // stredová prerušovaná čiara
    for (let x = RUNWAY.x0 + 90; x < RUNWAY.x1 - 90; x += 50) this.add(planeGeo(30, 0.9, 1), L, x + 15, y, z0);
    // prahové pásy (piano)
    for (const side of [-1, 1]) {
      const xc = side < 0 ? RUNWAY.x0 + 20 : RUNWAY.x1 - 20;
      for (let i = 1; i <= 6; i++) for (const s of [-1, 1]) this.add(planeGeo(30, 1.8, 1), L, xc, y, z0 + s * (i * 3.1));
      // priečna prahová čiara
      this.add(planeGeo(1.5, RUNWAY.w - 3, 1), L, side < 0 ? RUNWAY.x0 + 2 : RUNWAY.x1 - 2, y, z0);
      // bod dotyku (aiming point)
      const xa = side < 0 ? RUNWAY.x0 + 300 : RUNWAY.x1 - 300;
      for (const s of [-1, 1]) this.add(planeGeo(50, 6, 1), L, xa, y, z0 + s * 9);
      // zóna dotyku
      for (const d of [150, 450]) { const xt = side < 0 ? RUNWAY.x0 + d : RUNWAY.x1 - d; for (const s of [-1, 1]) for (const o of [0, 3]) this.add(planeGeo(22, 1.6, 1), L, xt, y, z0 + s * (8 + o)); }
    }
    // čísla dráhy
    const mk = (txt, x, ry) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(10, 20), new THREE.MeshStandardMaterial({ map: TEX.numbers[txt], transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
      m.geometry.rotateX(-Math.PI / 2); m.geometry.rotateY(ry);
      m.position.set(x, 0.08, z0); m.receiveShadow = true;
      this.group.add(m);
    };
    mk('09', RUNWAY.x0 + 62, -Math.PI / 2);
    mk('27', RUNWAY.x1 - 62, Math.PI / 2);
    // žlté čiary rolovacej dráhy
    const Y = MAT.paintYellowLine;
    this.add(planeGeo(1300, 0.35, 1), Y, 0, 0.06, -160);
    for (const x of [-650, -200, 250, 650]) {
      this.add(planeGeo(0.35, 70, 1), Y, x, 0.06, -205);
      for (const o of [0, 1.2]) this.add(planeGeo(20, 0.3, 1), Y, x, 0.065, -220 - o); // čakacia čiara
    }
    // parkovacie T pre stíhačky
    for (const x of [-60, 20, -260, -180, -100]) { this.add(planeGeo(0.3, 40, 1), Y, x, 0.06, -100); this.add(planeGeo(8, 0.3, 1), Y, x, 0.06, -82); }
    // svetlá dráhy (instanced)
    const lightGeo = new THREE.BoxGeometry(0.5, 0.35, 0.5);
    const posW = [], posG = [], posR = [];
    for (let x = RUNWAY.x0; x <= RUNWAY.x1; x += 50) for (const s of [-1, 1]) posW.push([x, 0.2, z0 + s * (hw + 1)]);
    for (let s = -hw + 2; s <= hw - 2; s += 4) { posG.push([RUNWAY.x0 - 3, 0.2, z0 + s]); posR.push([RUNWAY.x1 + 3, 0.2, z0 + s]); posG.push([RUNWAY.x1 + 6, 0.2, z0 + s]); posR.push([RUNWAY.x0 - 6, 0.2, z0 + s]); }
    for (let x = -650; x <= 650; x += 40) for (const s of [-1, 1]) posG.push([x, 0.15, -160 + s * 12]);
    const inst = (positions, mat) => {
      const im = new THREE.InstancedMesh(lightGeo, mat, positions.length);
      positions.forEach((p, i) => { this._mtx.makeTranslation(p[0], p[1], p[2]); im.setMatrixAt(i, this._mtx); });
      this.group.add(im);
    };
    inst(posW, MAT.lightWhite); inst(posG, MAT.lightGreen); inst(posR, MAT.lightRed);
    // veterný rukáv
    this.add(new THREE.CylinderGeometry(0.12, 0.15, 7, 6), MAT.metal, -560, 3.5, -290);
    this.add(new THREE.ConeGeometry(0.9, 5, 8, 1, true), MAT.redWhite, -557.5, 6.6, -290, 0, 0, Math.PI / 2 + 0.25);
  }
  buildFence() {
    const H = 3.0;
    const segs = [];
    const gateHalf = 10;
    // úseky plotu [x1,z1,x2,z2]
    segs.push([BASE.minX, BASE.minZ, BASE.maxX, BASE.minZ]);
    segs.push([BASE.maxX, BASE.minZ, BASE.maxX, BASE.maxZ]);
    segs.push([BASE.minX, BASE.minZ, BASE.minX, GATE_W.z - gateHalf]);
    segs.push([BASE.minX, GATE_W.z + gateHalf, BASE.minX, BASE.maxZ]);
    segs.push([BASE.minX, BASE.maxZ, BASE.maxX, BASE.maxZ]);
    const posts = [];
    const wire = [];
    for (const [x1, z1, x2, z2] of segs) {
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
      const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, ry = -Math.atan2(dz, dx);
      // pletivo
      const g = new THREE.PlaneGeometry(len, H);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 3, uv.getY(i) * H / 3);
      this.add(g, MAT.fence, cx, H / 2 + 0.05, cz, 0, ry, 0);
      this.collider(cx, 2.2, cz, len, 4.4, 0.5, 0, ry, 0, 'fence');
      const n = Math.ceil(len / 3);
      const ux = dx / len, uz = dz / len;
      // naklonené ramená na ostnatý drôt smerom von
      const nx = -uz, nz = ux; // normála
      const cxm = (BASE.minX + BASE.maxX) / 2, czm = (BASE.minZ + BASE.maxZ) / 2;
      const outward = ((cx - cxm) * nx + (cz - czm) * nz) > 0 ? 1 : -1;
      for (let i = 0; i <= n; i++) {
        const px = x1 + ux * len * i / n, pz = z1 + uz * len * i / n;
        posts.push([px, pz, ry, outward]);
      }
      for (let k = 0; k < 3; k++) {
        const off = 0.2 + k * 0.22, hh = H + 0.15 + k * 0.22;
        wire.push(x1 + nx * off * outward, hh, z1 + nz * off * outward, x2 + nx * off * outward, hh, z2 + nz * off * outward);
      }
      // špirála ostnatého drôtu – cikcak
      const steps = Math.floor(len / 0.6);
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps, t1 = (i + 1) / steps;
        const a0 = i * 1.3, a1 = (i + 1) * 1.3;
        const ox = nx * 0.45 * outward, oz = nz * 0.45 * outward;
        wire.push(x1 + dx * t0 + ox + nx * Math.cos(a0) * 0.3, H + 0.55 + Math.sin(a0) * 0.3, z1 + dz * t0 + oz + nz * Math.cos(a0) * 0.3,
          x1 + dx * t1 + ox + nx * Math.cos(a1) * 0.3, H + 0.55 + Math.sin(a1) * 0.3, z1 + dz * t1 + oz + nz * Math.cos(a1) * 0.3);
      }
    }
    // stĺpiky (instanced)
    const postGeo = new THREE.CylinderGeometry(0.06, 0.06, H + 0.6, 5); postGeo.translate(0, (H + 0.6) / 2, 0);
    const armGeo = new THREE.BoxGeometry(0.06, 0.06, 0.9); armGeo.rotateX(-0.75); armGeo.translate(0, H + 0.6, 0.32);
    const pim = new THREE.InstancedMesh(postGeo, MAT.metal, posts.length);
    const aim = new THREE.InstancedMesh(armGeo, MAT.metal, posts.length);
    posts.forEach((p, i) => {
      // rameno má smerovať von – otočenie o 90° od smeru plotu
      this._mtx.compose(_v1.set(p[0], 0, p[1]), _q1.setFromAxisAngle(UP, p[2] + (p[3] > 0 ? 0 : Math.PI)), _v2.set(1, 1, 1));
      pim.setMatrixAt(i, this._mtx); aim.setMatrixAt(i, this._mtx);
    });
    this.group.add(pim); this.group.add(aim);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
    this.group.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x55585a })));
    this.mapShapes.push({ type: 'fence', x: 0, z: 0, sx: BASE.maxX - BASE.minX, sz: BASE.maxZ - BASE.minZ, rot: 0 });
  }
  buildGate() {
    // zostava brány v lokálnom rámci (a = pozdĺž plotu, o = von), otočená na západný plot
    const T = gateXY, R = GATE_RY;
    const P = (a, o) => T(a, o);
    // stĺpy brány
    for (const s of [-1, 1]) { const [x, z] = P(s * 11, 0); this.box(MAT.concrete, x, 2.5, z, 2, 5, 2, R); }
    // posuvná brána otvorená (stojí vedľa)
    { const fg = new THREE.PlaneGeometry(18, 2.8); const uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * 0.93); const [x, z] = P(21, 1.4); this.add(fg, MAT.fence, x, 1.6, z, 0, R, 0); }
    for (const y of [0.2, 3.0]) { const [x, z] = P(21, 1.4); this.add(boxGeo(18, 0.12, 0.12), MAT.metal, x, y, z, 0, R, 0); }
    { const [x, z] = P(21, 1.4); this.collider(x, 1.6, z, 18, 3, 0.3, 0, R, 0); }
    for (let i = 0; i < 9; i++) { const [x, z] = P(12.5 + i * 2.1, 1.4); this.add(boxGeo(0.12, 3, 0.12), MAT.metal, x, 1.6, z); }
    // strážna búdka
    const [bx, bz] = P(16, -8);
    this.box(MAT.wall, bx, 1.4, bz, 4, 2.8, 4, R);
    this.add(boxGeo(4.2, 1.2, 4.2), MAT.glass, bx, 3.4, bz, 0, R, 0);
    this.add(boxGeo(5, 0.3, 5), MAT.metalDark, bx, 4.15, bz, 0, R, 0);
    this.collider(bx, 3.5, bz, 4.2, 1.6, 4.2, 0, R, 0);
    // závora (animovaná)
    this.barrier = new THREE.Group();
    const arm = new THREE.Mesh(new THREE.BoxGeometry(18, 0.25, 0.25), new THREE.MeshStandardMaterial({ map: canvasTex(64, (g, s) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f0f0ea' : '#c02a20'; g.fillRect(i * 8, 0, 8, s); } }), roughness: 0.6 }));
    arm.position.x = -9; arm.castShadow = true;
    const pivot = new THREE.Group(); pivot.add(arm); this.barrierPivot = pivot;
    this.barrier.add(pivot);
    { const [x, z] = P(9.5, -2); this.barrier.position.set(x, 1.1, z); this.barrier.rotation.y = R; this.add(boxGeo(0.6, 1.2, 0.6), MAT.yellow, x, 0.6, z); }
    this.barrierCenter = P(0.5, -2);
    this.group.add(this.barrier);
    this.barrierAngle = 0;
    // nápis nad bránou
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.2), new THREE.MeshStandardMaterial({ map: canvasTex(512, (g, s, h) => { g.fillStyle = '#26301f'; g.fillRect(0, 0, s, h); g.fillStyle = '#e8d690'; g.font = 'bold 46px Arial'; g.textAlign = 'center'; g.fillText('OBJEKT 7', s / 2, 52); g.font = '28px Arial'; g.fillStyle = '#f0f0ea'; g.fillText('SÚKROMNÝ POZEMOK · VSTUP ZAKÁZANÝ', s / 2, 66 + 30); }, { repeat: false, h: 80 }) }));
    { const [x, z] = P(0, 1.05); sign.position.set(x, 6.2, z); sign.rotation.y = R; this.group.add(sign); }
    { const sign2 = sign.clone(); const [x, z] = P(0, -1.05); sign2.position.set(x, 6.2, z); sign2.rotation.y = R + Math.PI; this.group.add(sign2); }
    { const [x, z] = P(0, 0); this.add(boxGeo(24, 0.8, 1.8), MAT.concrete, x, 5.4, z, 0, R, 0); }
    this.mapRect('building', bx, bz, 4, 4);
  }
  buildHangar(cx, cz, open) {
    const W = 56, D = 60, wallH = 3, R = W / 2, ky = 0.55;
    const z0 = cz - D / 2, z1 = cz + D / 2;
    // oblúková strecha: pol-valec pozdĺž osi Z
    const roof = new THREE.CylinderGeometry(R, R, D, 20, 1, true, -Math.PI / 2, Math.PI);
    roof.rotateX(-Math.PI / 2); roof.scale(1, ky, 1);
    {
      const uv = roof.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.PI * R / 8 * 0.8, uv.getY(i) * D / 8);
    }
    this.add(roof, MAT.hangarRoof, cx, wallH, cz, 0, 0, 0);
    // bočné steny
    for (const s of [-1, 1]) this.add(boxGeo(0.6, wallH, D), MAT.corrugated, cx + s * (R - 0.3), wallH / 2, cz);
    // čelá – tvar s otvorom (vyťahovaný)
    const facade = (hole) => {
      const sh = new THREE.Shape();
      sh.moveTo(-R, 0); sh.lineTo(R, 0); sh.lineTo(R, wallH);
      for (let i = 1; i <= 24; i++) { const a = i / 24 * Math.PI; sh.lineTo(Math.cos(a) * R, wallH + Math.sin(a) * R * ky); }
      sh.lineTo(-R, 0);
      if (hole) { const hp = new THREE.Path(); hp.moveTo(-23, 0.01); hp.lineTo(-23, 12); hp.lineTo(23, 12); hp.lineTo(23, 0.01); hp.lineTo(-23, 0.01); sh.holes.push(hp); }
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.6, bevelEnabled: false, curveSegments: 4 });
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 8, uv.getY(i) / 8);
      return g;
    };
    this.add(facade(false), MAT.corrugated, cx, 0, z1 - 0.6);
    this.add(facade(true), MAT.corrugated, cx, 0, z0);
    if (!open) {
      // zavreté vráta – panely
      for (let i = 0; i < 4; i++) this.add(boxGeo(11.4, 11.9, 0.4), MAT.hangarDoor, cx - 17.25 + i * 11.5, 6, z0 - 0.15);
      this.collider(cx, 6, z0, 46, 12, 1);
      this.collider(cx, 15.5, z0 + 0.3, 46, 7, 1); for (const s of [-1, 1]) this.collider(cx + s * 25.5, 6, z0 + 0.3, 5, 12, 1);
    } else {
      // otvorené vráta odsunuté do strán
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) this.add(boxGeo(11.4, 11.9, 0.4), MAT.hangarDoor, cx + s * (R + 5 - i * 0.1), 6, z0 - 0.5 - i * 0.5);
      for (const s of [-1, 1]) this.collider(cx + s * (R + 5), 6, z0 - 0.75, 11.5, 12, 1.2);
      // osvetlenie vo vnútri
      for (let i = 0; i < 3; i++) this.add(boxGeo(1.5, 0.3, 1.5), MAT.lightWhite, cx, 15, cz - 18 + i * 18);
      // náradie
      this.add(boxGeo(3, 1.5, 1.2), MAT.red, cx - 22, 0.75, cz + 20);
      this.add(boxGeo(2, 1.0, 4), MAT.yellow, cx + 21, 0.5, cz + 18);
      this.collider(cx - 22, 0.75, cz + 20, 3, 1.5, 1.2); this.collider(cx + 21, 0.5, cz + 18, 2, 1, 4);
    }
    // kolízie: bočné steny, zadná stena, oblúk z dosiek, nadpražie
    for (const s of [-1, 1]) this.collider(cx + s * (R - 0.3), wallH / 2, cz, 1, wallH, D);
    this.collider(cx, 9, z1 - 0.3, W, 18, 1);
    const N = 7;
    for (let i = 0; i < N; i++) {
      const a0 = i / N * Math.PI, a1 = (i + 1) / N * Math.PI;
      const x0 = Math.cos(a0) * R, y0 = wallH + Math.sin(a0) * R * ky, x1 = Math.cos(a1) * R, y1 = wallH + Math.sin(a1) * R * ky;
      const len = Math.hypot(x1 - x0, y1 - y0);
      this.collider(cx + (x0 + x1) / 2, (y0 + y1) / 2, cz, len + 0.4, 0.8, D, 0, 0, Math.atan2(y1 - y0, x1 - x0));
    }
    if (open) { this.collider(cx, 15.5, z0 + 0.3, 46, 7, 1); for (const s of [-1, 1]) this.collider(cx + s * 25.5, 6, z0 + 0.3, 5, 12, 1); }
    this.mapRect('hangar', cx, cz, W, D);
  }
  buildHangars() {
    this.buildHangar(-260, -10, false);
    this.buildHangar(-180, -10, true);
    this.buildHangar(-100, -10, false);
    // číslovanie hangárov
    for (const [x, n] of [[-260, '1'], [-180, '2'], [-100, '3']]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshStandardMaterial({ map: canvasTex(128, (g, s) => { g.fillStyle = '#d9b41f'; g.fillRect(0, 0, s, s); g.fillStyle = '#1a1a1a'; g.font = 'bold 100px Arial'; g.textAlign = 'center'; g.fillText(n, s / 2, 104); }, { repeat: false }) }));
      m.position.set(x, 14.5, -40.05); m.rotation.y = Math.PI; this.group.add(m);
    }
  }
  buildTower() {
    const x = 110, z = -20;
    this.box(MAT.windows, x, 11, z, 9, 22, 9, 0, true, 16, 8);
    this.add(new THREE.CylinderGeometry(8, 8, 0.8, 8), MAT.concrete, x, 22.4, z, 0, Math.PI / 8, 0);
    this.add(new THREE.CylinderGeometry(7.4, 6.6, 4.6, 8, 1, true), MAT.glassDark, x, 25.1, z, 0, Math.PI / 8, 0);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; this.add(boxGeo(0.3, 4.6, 0.3), MAT.metalDark, x + Math.cos(a) * 7.0, 25.1, z + Math.sin(a) * 7.0); }
    this.add(new THREE.CylinderGeometry(8.4, 8.4, 0.7, 8), MAT.metalDark, x, 27.7, z, 0, Math.PI / 8, 0);
    this.collider(x, 25, z, 13, 6, 13);
    this.add(new THREE.CylinderGeometry(0.3, 0.4, 4, 6), MAT.metal, x, 30, z);
    // rotujúci radar
    this.radar = new THREE.Group();
    const dish = new THREE.Mesh(new THREE.BoxGeometry(6, 1.6, 0.4), MAT.metal); dish.position.z = 0.3; dish.castShadow = true;
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 1.2), MAT.metalDark); fr.position.z = -0.3;
    this.radar.add(dish, fr);
    this.radar.position.set(x, 32.4, z);
    this.group.add(this.radar);
    // budova pri veži
    this.box(MAT.windows, x + 16, 3, z + 2, 18, 6, 12, 0, true, 16, 8);
    this.add(boxGeo(18.6, 0.5, 12.6), MAT.metalDark, x + 16, 6.25, z + 2);
    this.mapRect('building', x, z, 9, 9); this.mapRect('building', x + 16, z + 2, 18, 12);
  }
  buildHeliports() {
    this.helipads = [];
    for (const x of [250, 310, 370]) {
      const m = new THREE.Mesh(planeGeo(26, 26, 26), MAT.hpad);
      m.geometry.attributes.uv.needsUpdate = true;
      m.position.set(x, 0.07, -85); m.receiveShadow = true;
      this.group.add(m);
      this.helipads.push({ x, z: -85 });
      this.mapShapes.push({ type: 'helipad', x, z: -85, sx: 26, sz: 26, rot: 0 });
    }
  }
  buildBarracks() {
    for (const [x, z] of [[210, 140], [210, 205], [310, 140], [310, 205]]) {
      this.box(MAT.windows, x, 3, z, 44, 6, 10, 0, true, 16, 8);
      const tri = new THREE.Shape(); tri.moveTo(-5.8, 0); tri.lineTo(5.8, 0); tri.lineTo(0, 2.6); tri.lineTo(-5.8, 0);
      const rg = new THREE.ExtrudeGeometry(tri, { depth: 45, bevelEnabled: false });
      rg.translate(0, 0, -22.5); rg.rotateY(Math.PI / 2);
      this.add(rg, MAT.oliveDark, x, 6, z);
      this.collider(x, 7.2, z, 45, 2.4, 9);
      this.box(MAT.concrete, x, 0.6, z + 6, 3, 1.2, 2.5, 0, false);
      this.mapRect('building', x, z, 44, 10);
    }
  }
  buildAdmin() {
    const x = -90, z = 420;
    this.box(MAT.windows, x, 4, z, 50, 8, 16, 0, true, 16, 8);
    this.add(boxGeo(50.6, 0.8, 16.6), MAT.concrete, x, 8.4, z);
    for (let i = 0; i < 4; i++) this.box(MAT.metal, x - 15 + i * 9, 9.6, z, 3, 1.6, 2.2, 0, false);
    this.add(boxGeo(10, 0.4, 5), MAT.concrete, x, 4, z + 10.4);
    for (const s of [-1, 1]) this.box(MAT.concrete, x + s * 4.6, 2, z + 12.4, 0.5, 4, 0.5);
    this.mapRect('building', x, z, 50, 16);
  }
  buildGarages() {
    const cx = -572, cz = 149, bays = 4, bw = 14, D = 18, H = 7.5;
    const W = bays * bw;
    this.box(MAT.wall, cx, H / 2, cz + D / 2 - 0.4, W, H, 0.8);
    for (let i = 0; i <= bays; i++) this.box(MAT.wall, cx - W / 2 + i * bw, H / 2, cz, 0.8, H, D);
    this.box(MAT.concrete, cx, H + 0.3, cz, W + 1, 0.6, D + 1);
    for (let i = 0; i < bays; i++) this.add(boxGeo(bw - 1, 1.2, 1.2), MAT.metalDark, cx - W / 2 + bw / 2 + i * bw, H - 0.7, cz - D / 2 + 0.6);
    this.mapRect('building', cx, cz, W, D);
  }
  buildDepot() {
    const tanks = [[530, 300], [565, 300], [530, 338], [565, 338]];
    for (const [x, z] of tanks) {
      this.add(new THREE.CylinderGeometry(7, 7, 10, 16), MAT.tankWhite, x, 5, z);
      this.add(new THREE.ConeGeometry(7.2, 1.6, 16), MAT.tankWhite, x, 10.8, z);
      this.add(boxGeo(0.6, 10, 0.3), MAT.metalDark, x + 7.1, 5.5, z);
      const b = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: game.pmat.static, collisionFilterGroup: CG.STATIC, collisionFilterMask: MASK_ALL });
      b.addShape(new CANNON.Cylinder(7, 7, 11.6, 12)); b.position.set(x, 5.8, z); b.userData = { kind: 'building' };
      this.physics.addBody(b); this.bodies.push(b);
      this.mapShapes.push({ type: 'tank', x, z, sx: 14, sz: 14, rot: 0 });
    }
    // ležaté nádrže
    for (const z of [375, 385]) {
      this.add(new THREE.CylinderGeometry(1.8, 1.8, 12, 12), MAT.tankWhite, 600, 2.4, z, 0, 0, Math.PI / 2);
      for (const dx of [-4, 4]) this.add(boxGeo(1, 1, 3), MAT.concrete, 600 + dx, 0.5, z);
      this.collider(600, 2.2, z, 12, 4.2, 3.6);
    }
    // potrubie
    this.add(new THREE.CylinderGeometry(0.3, 0.3, 80, 8), MAT.metal, 548, 1.2, 320, Math.PI / 2, 0, 0);
    this.add(new THREE.CylinderGeometry(0.3, 0.3, 60, 8), MAT.metal, 520, 1.2, 355, 0, 0, Math.PI / 2);
    // valy zo zeme okolo depa
    for (const [x, z, sx, sz] of [[548, 270, 70, 2], [548, 400, 70, 2], [508, 335, 2, 130], [588, 320, 2, 100]]) this.box(MAT.sandbag, x, 0.7, z, sx, 1.4, sz, 0, true, 1, 0.35);
  }
  buildContainers() {
    const mats = [MAT.contRed, MAT.contBlue, MAT.contGreen, MAT.contSand];
    const place = (x, z, ry, level, mi) => {
      const y = 1.3 + level * 2.6;
      this.add(boxGeo(12.2, 2.6, 2.45, 8, 8), mats[mi % 4], x, y, z, 0, ry, 0);
      this.add(boxGeo(0.1, 2.4, 2.3), MAT.metalDark, x + Math.cos(ry) * 6.12, y, z - Math.sin(ry) * 6.12, 0, ry, 0);
      this.collider(x, y, z, 12.2, 2.6, 2.45, 0, ry, 0);
      if (level === 0) this.mapRect('container', x, z, 12.2, 2.45, ry);
    };
    let k = 0;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
      const x = -420 + c * 16, z = -80 + r * 4;
      const lv = (r + c) % 3 === 0 ? 2 : (r + c) % 2 ? 1 : 0;
      for (let l = 0; l <= lv; l++) place(x, z, 0, l, k++);
    }
    for (let r = 0; r < 3; r++) place(470, 380 + r * 4, 0, 0, k++);
    place(470, 384, 0, 1, k++);
    place(-380, -30, 0.3, 0, k++);
    place(150, 260, Math.PI / 2, 0, k++);
  }
  buildGuardTowers() {
    const spots = [[BASE.minX + 25, BASE.minZ + 25], [BASE.maxX - 25, BASE.minZ + 25], [BASE.minX + 25, BASE.maxZ - 25], [BASE.maxX - 25, BASE.maxZ - 25], [BASE.minX + 25, 0], [BASE.maxX - 25, 0]];
    this.guardTowers = spots;
    for (const [x, z] of spots) {
      const h = 9;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        this.add(boxGeo(0.35, h, 0.35), MAT.wood, x + sx * 1.8, h / 2, z + sz * 1.8, sz * 0.05, 0, -sx * 0.05);
        this.collider(x + sx * 1.8, h / 2, z + sz * 1.8, 0.4, h, 0.4);
      }
      for (const y of [2.5, 5.5]) { for (const s of [-1, 1]) { this.add(boxGeo(3.8, 0.15, 0.15), MAT.wood, x, y, z + s * 1.8, 0, 0, s * 0.6); this.add(boxGeo(0.15, 0.15, 3.8), MAT.wood, x + s * 1.8, y, z, s * 0.6, 0, 0); } }
      this.add(boxGeo(5, 0.3, 5), MAT.wood, x, h, z);
      this.collider(x, h, z, 5, 0.4, 5);
      for (const s of [-1, 1]) { this.add(boxGeo(5, 1.1, 0.15), MAT.wood, x, h + 0.7, z + s * 2.45); this.add(boxGeo(0.15, 1.1, 5), MAT.wood, x + s * 2.45, h + 0.7, z); }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.add(boxGeo(0.15, 2.4, 0.15), MAT.wood, x + sx * 2.4, h + 1.35, z + sz * 2.4);
      this.add(new THREE.ConeGeometry(3.9, 1.6, 4), MAT.oliveDark, x, h + 3.3, z, 0, Math.PI / 4, 0);
      this.collider(x, h + 3, z, 5.2, 1.4, 5.2);
      // rebrík
      this.add(boxGeo(0.1, h, 0.1), MAT.metal, x - 0.4, h / 2, z + 2.3); this.add(boxGeo(0.1, h, 0.1), MAT.metal, x + 0.4, h / 2, z + 2.3);
      for (let y = 0.5; y < h; y += 0.6) this.add(boxGeo(0.8, 0.06, 0.06), MAT.metal, x, y, z + 2.3);
      // reflektor
      this.add(new THREE.CylinderGeometry(0.35, 0.25, 0.6, 8), MAT.metalDark, x + 2.2, h + 1.5, z - 2.2, Math.PI / 2.5, 0, 0);
      // vrecia s pieskom pri päte
      this.sandbagWall(x - 4, z + 4, x + 4, z + 4);
      this.mapRect('tower', x, z, 5, 5);
    }
  }
  sandbagWall(x1, z1, x2, z2, h = 1.1) {
    const len = Math.hypot(x2 - x1, z2 - z1), ry = -Math.atan2(z2 - z1, x2 - x1);
    const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    this.add(boxGeo(len, h, 0.7, 1.0, 0.35), MAT.sandbag, cx, h / 2, cz, 0, ry, 0);
    this.add(boxGeo(len - 0.2, 0.25, 0.55, 1.0, 0.35), MAT.sandbag, cx, h + 0.12, cz, 0, ry, 0);
    this.collider(cx, (h + 0.25) / 2, cz, len, h + 0.25, 0.7, 0, ry, 0);
    this.mapRect('wall', cx, cz, len, 0.7, ry);
  }
  buildDefenses() {
    // vrecia s pieskom – brána, heliporty, bunker na ploche
    const sbw = (a1, o1, a2, o2) => { const [x1, z1] = gateXY(a1, o1), [x2, z2] = gateXY(a2, o2); this.sandbagWall(x1, z1, x2, z2); };
    sbw(-30, -30, -14, -30); sbw(14, -30, 30, -30);
    sbw(-30, -30, -30, -38); sbw(30, -30, 30, -38);
    this.sandbagWall(200, -50, 220, -50); this.sandbagWall(400, -50, 420, -50);
    this.sandbagWall(-330, -140, -330, -120); this.sandbagWall(-330, -140, -320, -140); this.sandbagWall(-330, -120, -320, -120);
    this.sandbagWall(130, 40, 150, 40); this.sandbagWall(-150, 40, -130, 40);
    this.sandbagWall(-480, 110, -480, 128); this.sandbagWall(640, -320, 640, -300);
    // protitankové ježe
    const hh = [];
    const beam = boxGeo(0.25, 2.2, 0.25);
    const parts = [];
    for (const [rx, rz] of [[0.95, 0], [-0.95, 0], [0, 0.95]]) { const b = beam.clone(); b.rotateX(rx); b.rotateZ(rz === 0 ? 0 : rz); parts.push(b.toNonIndexed()); }
    const hedgeGeo = mergeGeometries(parts); hedgeGeo.translate(0, 0.75, 0);
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) hh.push(gateXY(s * (20 + i * 6), 14 + (i % 2) * 4));
    for (let i = 0; i < 6; i++) hh.push([rand(-400, 400), BASE.maxZ + 30 + rand(0, 20)]);
    for (let i = 0; i < 6; i++) hh.push([BASE.minX - 20 - rand(0, 15), rand(-300, 200)]);
    const im = new THREE.InstancedMesh(hedgeGeo, MAT.metalDark, hh.length);
    hh.forEach((p, i) => {
      this._mtx.compose(_v1.set(p[0], 0, p[1]), _q1.setFromAxisAngle(UP, rand(0, 6)), _v2.set(1, 1, 1));
      im.setMatrixAt(i, this._mtx);
      this.collider(p[0], 0.8, p[1], 1.6, 1.6, 1.6, 0, 0, 0, 'hedgehog');
    });
    im.castShadow = true;
    this.group.add(im);
  }
  buildLights() {
    const spots = [];
    for (let x = -300; x <= 120; x += 70) spots.push([x, -150 + 8]);
    for (let x = -600; x <= 600; x += 100) spots.push([x, 52]);
    for (let z = 120; z <= GATE_W.z - 20; z += 85) spots.push([INNER_X + 9, z]);
    spots.push(gateXY(-12, -14), gateXY(12, -14), [INNER_X - 40, GATE_W.z + 9]);
    for (const x of [230, 390]) spots.push([x, -118]);
    spots.push([-520, 120], [-620, 120], [520, 260], [-150, 455], [-30, 455]);
    const poleGeo = new THREE.CylinderGeometry(0.15, 0.22, 14, 6); poleGeo.translate(0, 7, 0);
    const headGeo = mergeGeometries([new THREE.BoxGeometry(3, 0.2, 0.2).toNonIndexed(), (() => { const a = new THREE.BoxGeometry(0.8, 0.35, 0.6); a.translate(-1.3, -0.2, 0); return a.toNonIndexed(); })(), (() => { const a = new THREE.BoxGeometry(0.8, 0.35, 0.6); a.translate(1.3, -0.2, 0); return a.toNonIndexed(); })()]);
    headGeo.translate(0, 14, 0);
    const lampGeo = mergeGeometries([(() => { const a = new THREE.BoxGeometry(0.7, 0.05, 0.5); a.translate(-1.3, 13.6, 0); return a.toNonIndexed(); })(), (() => { const a = new THREE.BoxGeometry(0.7, 0.05, 0.5); a.translate(1.3, 13.6, 0); return a.toNonIndexed(); })()]);
    const pim = new THREE.InstancedMesh(poleGeo, MAT.metal, spots.length);
    const him = new THREE.InstancedMesh(headGeo, MAT.metalDark, spots.length);
    const lim = new THREE.InstancedMesh(lampGeo, MAT.lightWhite, spots.length);
    spots.forEach((p, i) => {
      this._mtx.compose(_v1.set(p[0], 0, p[1]), _q1.setFromAxisAngle(UP, (i * 0.7) % 3), _v2.set(1, 1, 1));
      pim.setMatrixAt(i, this._mtx); him.setMatrixAt(i, this._mtx); lim.setMatrixAt(i, this._mtx);
      this.collider(p[0], 7, p[1], 0.45, 14, 0.45, 0, 0, 0, 'pole');
    });
    pim.castShadow = true;
    this.group.add(pim, him, lim);
    this.lampSpots = spots;
  }
  buildFlags() {
    const poles = [[-104, 446], [-90, 446], [-76, 446], gateXY(26, -15), [140, -2]];
    for (const [x, z] of poles) {
      this.add(new THREE.CylinderGeometry(0.08, 0.12, 12, 6), MAT.metal, x, 6, z);
      this.add(new THREE.SphereGeometry(0.18, 6, 4), MAT.yellow, x, 12.1, z);
      this.collider(x, 6, z, 0.3, 12, 0.3, 0, 0, 0, 'pole');
      const geo = new THREE.PlaneGeometry(4, 2.4, 12, 4);
      geo.translate(2, 0, 0);
      const m = new THREE.Mesh(geo, MAT.flag);
      m.position.set(x, 10.6, z); m.castShadow = true;
      this.group.add(m);
      const base = Float32Array.from(geo.attributes.position.array);
      this.flags.push({ mesh: m, base, phase: rand(0, 6) });
    }
  }
  buildProps() {
    // dynamické sudy a debny – výbuchy ich rozhádžu
    const barrel = new THREE.CylinderGeometry(0.32, 0.32, 0.95, 10);
    const crate = boxGeo(1.1, 1.1, 1.1, 1.1, 1.1);
    const barrelMats = [new THREE.MeshStandardMaterial({ color: 0x3f5a2c, roughness: 0.6, metalness: 0.3 }), new THREE.MeshStandardMaterial({ color: 0x9a2a1e, roughness: 0.6, metalness: 0.3 }), new THREE.MeshStandardMaterial({ color: 0x2c4a6a, roughness: 0.6, metalness: 0.3 })];
    const add = (type, x, z) => { const mi = this.props.length % 3; this.props.push({ type, ax: x, az: z, geo: type === 'barrel' ? barrel : crate, mat: type === 'barrel' ? barrelMats[mi] : MAT.wood, explosive: type === 'barrel' && mi === 1 }); };
    for (let i = 0; i < 7; i++) add('barrel', -520 + (i % 4) * 0.8, 118 + Math.floor(i / 4) * 0.8);
    for (let i = 0; i < 7; i++) add('barrel', 515 + (i % 4) * 0.8, 285 + Math.floor(i / 4) * 0.8);
    for (let i = 0; i < 5; i++) add('crate', -340 + (i % 3) * 1.3, -105 + Math.floor(i / 3) * 1.3);
    for (let i = 0; i < 4; i++) add('crate', -395, -60 + i * 1.3);
    for (let i = 0; i < 4; i++) add('barrel', 40 + i * 0.8, 465);
    for (let i = 0; i < 3; i++) add('crate', 240 + i * 1.3, 120);
  }
  defineSpawns() {
    const sp = (type, x, z, rot) => this.spawns.push({ type, x, z, rot });
    { const [x1, z1] = gateXY(26, -38), [x2, z2] = gateXY(36, -38); sp('car', x1, z1, GATE_RY); sp('car', x2, z2, GATE_RY); } sp('car', 180, 100, -Math.PI / 2);
    sp('sedan', -137.2, 466, 0); sp('sedan', -127.6, 466, 0); sp('sedan', -108.4, 466, 0);
    sp('tank', -593, 151, 0); sp('tank', -562, 114, 0); sp('tank', -538, 114, 0);
    sp('jet', -180, -12, 0); sp('jet', -60, -105, 0); sp('jet', 20, -105, 0); sp('jet', RUNWAY.x0 + 40, RUNWAY.z, -Math.PI / 2);
    sp('heli', 250, -85, 0); sp('heli', 370, -85, 0);
    // hliadky (absolútne súradnice)
    const p = (n, pts) => this.patrols.push({ n, pts });
    p(2, [gateXY(-8, -22), gateXY(8, -22)]);
    p(3, [[-300, -55], [110, -55], [110, -135], [-300, -135]]);
    p(1, [[-320, 38], [-50, 38]]);
    p(2, [[150, -48], [420, -48], [420, -118], [150, -118]]);
    p(2, [[180, 112], [350, 112], [350, 240], [180, 240]]);
    p(2, [[-620, 100], [-480, 100], [-480, 200], [-620, 200]]);
    p(1, [[500, 255], [640, 255], [640, 410], [500, 410]]);
    p(1, [[-140, 385], [-40, 385], [-40, 462], [-140, 462]]);
    p(1, [[-690, -205], [-560, -205]]);
    p(1, [[560, -295], [690, -295]]);
    p(1, [[GATE_W.x + 60, GATE_W.z - 10], [INNER_X + 12, GATE_W.z - 20], [INNER_X + 12, 92], [-300, 76], [INNER_X + 12, 92]]);
  }
  finalize() {
    const shadowMats = new Set([MAT.canvas, MAT.roofTile, MAT.roofGrey, MAT.camoGreen, MAT.camoHeli, MAT.white, MAT.signPost, MAT.gun, ...MAT.house, MAT.hangarDoor, MAT.hangarRoof, MAT.concrete, MAT.corrugated, MAT.wall, MAT.windows, MAT.metal, MAT.metalDark, MAT.sandbag, MAT.wood, MAT.oliveDark, MAT.contRed, MAT.contBlue, MAT.contGreen, MAT.contSand, MAT.tankWhite, MAT.red, MAT.yellow]);
    const flatMats = new Set([MAT.paintLine, MAT.paintYellowLine, MAT.asphalt]);
    for (const [mat, list] of this.batches) {
      // povrchy (rovinné) a stavby rozdeľ, aby povrchy nevrhali tiene
      const flats = [], solids = [];
      for (const g of list) { g.computeBoundingBox(); (g.boundingBox.max.y - g.boundingBox.min.y < 0.02 ? flats : solids).push(g); }
      for (const [arr, isFlat] of [[flats, true], [solids, false]]) {
        if (!arr.length) continue;
        const merged = mergeGeometries(arr, false);
        if (!merged) continue;
        merged.computeBoundingSphere();
        const m = new THREE.Mesh(merged, mat);
        m.receiveShadow = true;
        m.castShadow = !isFlat && shadowMats.has(mat) && !flatMats.has(mat);
        m.matrixAutoUpdate = true;
        this.group.add(m);
      }
      for (const g of list) g.dispose();
    }
    this.batches.clear();
  }
  update(dt, t) {
    if (this.radar) this.radar.rotation.y += dt * 1.6;
    // vlajky
    for (const f of this.flags) {
      const pos = f.mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const bx = f.base[i * 3], by = f.base[i * 3 + 1];
        const k = bx / 4;
        pos.setXYZ(i, bx * (1 - 0.04 * k), by - k * 0.25, Math.sin(t * 5 + bx * 1.6 + f.phase) * 0.35 * k + Math.sin(t * 3.1 + by) * 0.05 * k);
      }
      pos.needsUpdate = true; f.mesh.geometry.computeVertexNormals();
    }
    // závora – zdvihne sa, keď je niečo blízko
    if (this.barrier) {
      const bx = this.barrierCenter[0] + this.group.position.x, bz = this.barrierCenter[1] + this.group.position.z;
      let near = false;
      const fp = game.focusPos;
      if (fp && Math.hypot(fp.x - bx, fp.z - bz) < 28) near = true;
      if (!near) for (const v of game.vehicles) { const p = v.body.position; if (Math.hypot(p.x - bx, p.z - bz) < 26) { near = true; break; } }
      this.barrierAngle = approach(this.barrierAngle, near ? 1.35 : 0, dt * 0.9);
      this.barrierPivot.rotation.z = -this.barrierAngle;
    }
  }
  onShift(dx, dz) {
    this.group.position.x += dx; this.group.position.z += dz;
  }
}
