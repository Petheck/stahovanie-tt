
// =====================================================================
//  MATERIÁLY 2 – normálové mapy, žiariace svetlá, nové materiály
// =====================================================================
function heightToNormal(size, draw, strength) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const src = g.getImageData(0, 0, size, size).data;
  const out = g.createImageData(size, size), d = out.data;
  const h = (x, y) => src[((((y + size) % size) * size) + ((x + size) % size)) * 4] / 255;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (h(x + 1, y) - h(x - 1, y)) * strength, dy = (h(x, y + 1) - h(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
    d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}
function greyNoise(g, s, base, amp, n, smin = 1, smax = 3) {
  g.fillStyle = `rgb(${base},${base},${base})`; g.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++) { const v = base + (Math.random() - 0.5) * amp; g.fillStyle = `rgb(${v},${v},${v})`; const r = rand(smin, smax); g.fillRect(Math.random() * s, Math.random() * s, r, r); }
}
function buildMaterials2() {
  TEX.nConcrete = heightToNormal(512, (g, s) => {
    greyNoise(g, s, 128, 50, 26000);
    g.strokeStyle = 'rgb(40,40,40)'; g.lineWidth = 4; g.strokeRect(0, 0, s, s);
    g.strokeStyle = 'rgb(80,80,80)'; g.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) { g.beginPath(); let x = Math.random() * s, y = Math.random() * s; g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += rand(-25, 25); y += rand(-25, 25); g.lineTo(x, y); } g.stroke(); }
  }, 3);
  TEX.nAsphalt = heightToNormal(256, (g, s) => greyNoise(g, s, 128, 120, 16000, 1, 2), 2.5);
  TEX.nCorr = heightToNormal(256, (g, s) => { for (let x = 0; x < s; x++) { const v = 128 + 110 * Math.sin(x / s * Math.PI * 64); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, s); } }, 5);
  TEX.nGrass = heightToNormal(256, (g, s) => { greyNoise(g, s, 128, 160, 9000, 1, 4); }, 2.2);
  TEX.nWall = heightToNormal(256, (g, s) => { greyNoise(g, s, 140, 40, 6000); g.fillStyle = 'rgb(90,90,90)'; for (let y = 0; y < s; y += 32) g.fillRect(0, y, s, 2); }, 2);
  TEX.nPanels = heightToNormal(512, (g, s) => {
    g.fillStyle = 'rgb(150,150,150)'; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgb(70,70,70)'; g.lineWidth = 2;
    for (let i = 0; i < 26; i++) { const x = Math.random() * s, y = Math.random() * s; g.strokeRect(x, y, rand(60, 200), rand(40, 160)); }
    g.fillStyle = 'rgb(200,200,200)';
    for (let i = 0; i < 500; i++) { g.beginPath(); g.arc(Math.random() * s, Math.random() * s, 1.3, 0, 7); g.fill(); }
  }, 3);
  const nm = (mats, tex, k) => { for (const m of mats) { m.normalMap = tex; m.normalScale.set(k, k); m.needsUpdate = true; } };
  nm([MAT.concrete], TEX.nConcrete, 0.7);
  nm([MAT.asphalt], TEX.nAsphalt, 0.6);
  nm([MAT.corrugated], TEX.nCorr, 0.9);
  nm([MAT.grass], TEX.nGrass, 0.55);
  nm([MAT.wall, MAT.windows], TEX.nWall, 0.5);
  nm([MAT.camoGreen, MAT.camoGrey, MAT.camoHeli, MAT.camoTan, MAT.enemyGrey], TEX.nPanels, 0.55);
  // žiariace svetlá (bloom ich zachytí)
  MAT.lightWhite.color.setRGB(5, 4.7, 3.9);
  MAT.lightRed.color.setRGB(5, 0.5, 0.3);
  MAT.lightGreen.color.setRGB(0.4, 5, 0.9);
  MAT.lightBlue.color.setRGB(0.4, 1.2, 5);
  // nové materiály
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.8, metalness: 0.05 }, o));
  MAT.radome = std({ color: 0x4e5357, roughness: 0.5, metalness: 0.2 });
  MAT.pilotHelmet = std({ color: 0xd8d8d0, roughness: 0.4 });
  MAT.visor = std({ color: 0x20262c, roughness: 0.05, metalness: 0.9 });
  MAT.intake = std({ color: 0x0e0f10, roughness: 0.9 });
  MAT.nozzle = std({ color: 0x5e5b56, roughness: 0.35, metalness: 0.85, flatShading: true });
  MAT.missile = std({ color: 0xe6e6de, roughness: 0.45, metalness: 0.2, flatShading: true });
  MAT.glassSide = MAT.glassDark.clone(); MAT.glassSide.side = THREE.DoubleSide;
  MAT.chrome = std({ color: 0xcfd3d6, roughness: 0.15, metalness: 1 });
  MAT.roofTile = std({ map: canvasTex(128, (g, s) => { g.fillStyle = '#8a3b2a'; g.fillRect(0, 0, s, s); for (let y = 0; y < s; y += 16) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y, s, 3); for (let x = (y / 16) % 2 * 8; x < s; x += 16) g.fillRect(x, y, 2, 16); } }), flatShading: true });
  MAT.roofGrey = std({ color: 0x4a4e52, flatShading: true });
  MAT.house = [0xd9cfb8, 0xc8d2c4, 0xe3d6c1, 0xcbbfa8].map((c) => std({ map: TEX.wall, color: c, normalMap: TEX.nWall, flatShading: true }));
  MAT.canvas = std({ color: 0x6b6a45, flatShading: true });
  MAT.treeMat = std({ vertexColors: true, flatShading: true, roughness: 0.9 });
  MAT.grassClump = std({ map: canvasTex(128, (g, s) => {
    g.clearRect(0, 0, s, s);
    for (let i = 0; i < 34; i++) {
      const x = rand(8, s - 8), h = rand(s * 0.45, s * 0.98), b = rand(-18, 18);
      const gr = g.createLinearGradient(0, s, 0, s - h); gr.addColorStop(0, '#2f4419'); gr.addColorStop(1, Math.random() < 0.3 ? '#b7b86a' : '#7d9a42');
      g.strokeStyle = gr; g.lineWidth = rand(2, 4);
      g.beginPath(); g.moveTo(x, s); g.quadraticCurveTo(x + b * 0.3, s - h * 0.6, x + b, s - h); g.stroke();
    }
  }, { repeat: false }), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1 });
  MAT.camoNet = std({ map: canvasTex(256, (g, s) => {
    g.drawImage(TEX.camoGreen.image, 0, 0, s, s);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 260; i++) { g.beginPath(); g.arc(Math.random() * s, Math.random() * s, rand(3, 9), 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over';
  }), alphaTest: 0.5, side: THREE.DoubleSide, flatShading: true });
  // efekty: jasnejšie záblesky pre bloom
  MAT.signPost = std({ color: 0x8a8f8c, metalness: 0.5, roughness: 0.5 });
}

// =====================================================================
//  POST-PROCESSING – bloom, FXAA, farebné ladenie a vinetácia
// =====================================================================
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uSat: { value: .93 }, uVig: { value: 0.28 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSat; uniform float uVig; varying vec2 vUv;
    #include <tonemapping_pars_fragment>
    void main(){ vec4 c = texture2D(tDiffuse, vUv); if (any(isnan(c)) || any(isinf(c))) c = vec4(0.0, 0.0, 0.0, 1.0);
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = mix(vec3(l), c.rgb, uSat);
      c.rgb *= vec3(1.02, 1.0, 0.97);
      vec2 d = (vUv - 0.5) * vec2(1.0, 0.8);
      c.rgb *= 1.0 - uVig * smoothstep(0.25, 0.85, length(d));
      gl_FragColor = sRGBTransferOETF(vec4(ACESFilmicToneMapping(c.rgb), 1.0));
    }`,
};
Game.prototype.setupPost = function () {
  const r = this.renderer;
  const w = window.innerWidth, h = window.innerHeight;
  try {
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 0 });
    this.composer = new EffectComposer(r, rt);
    // onResize odovzdáva priamo fyzické rozmery oboch HDR bufferov.
    this.composer.setPixelRatio(1);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.18, 0.4, 2.4);
    // Composer pri každom resize posiela plnú veľkosť aj do bloom passu.
    const resizeBloom = this.bloomPass.setSize.bind(this.bloomPass);
    this.bloomPass.setSize = (width, height) => resizeBloom(width / 2, height / 2);
    this.composer.addPass(this.bloomPass);
    // ochrana: NaN/nekonečné alebo extrémne jasné pixely by bloom roztiahol do štvorcov
    { const hp = this.bloomPass.materialHighPassFilter; if (hp && hp.fragmentShader.includes('texture2D( tDiffuse, vUv )')) { hp.fragmentShader = hp.fragmentShader.replace(/vec4 texel = texture2D\( tDiffuse, vUv \);/, 'vec4 texel = texture2D( tDiffuse, vUv ); if (any(isnan(texel)) || any(isinf(texel))) texel = vec4(0.0); texel.rgb = min(texel.rgb, vec3(2.5));'); hp.needsUpdate = true; } }
    // FXAA potrebuje kontrast po prevode na sRGB. V lineárnom HDR by
    // vynechával najmä hrany tmavých áut, okien a konárov v noci.
    const grade = new ShaderPass(GradeShader);
    grade.material.toneMapped = false;
    this.composer.addPass(grade);
    this.fxaa = new ShaderPass(FXAAShader);
    this.fxaa.material.toneMapped = false;
    this.fxaa.needsSwap = false;
    this.composer.addPass(this.fxaa);
  } catch (e) { console.warn('Post-processing nie je dostupný', e); this.composer = null; }
};
Game.prototype.render = function () {
  if (this.composer && this.settings.post) this.composer.render();
  else this.renderer.render(this.scene, this.camera);
};

// =====================================================================
//  SVET – stromy (s kolíziou kmeňov), tráva, kríky, balvany
// =====================================================================
function colorize(geo, hex, jitter = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count, c = new THREE.Color(hex), arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 3) {
    const k = 1 + (Math.random() - 0.5) * jitter;
    for (let j = 0; j < 3 && i + j < n; j++) { arr[(i + j) * 3] = c.r * k; arr[(i + j) * 3 + 1] = c.g * k; arr[(i + j) * 3 + 2] = c.b * k; }
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
  for (const key of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(key)) g.deleteAttribute(key);
  return g;
}
function wobble(geo, amp, seed) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 + y * 1.9 + seed) * amp;
    p.setXYZ(i, x * (1 + k), y * (1 + k * 0.6), z * (1 + k));
  }
  geo.computeVertexNormals();
  return geo;
}
function makeTreeGeos() {
  const con = [colorize(new THREE.CylinderGeometry(0.15, 0.26, 2.4, 6).translate(0, 1.2, 0), 0x5a4128, 0.1)];
  [[1.95, 2.6, 2.6], [1.55, 2.3, 3.8], [1.1, 2.0, 4.9], [0.6, 1.6, 5.9]].forEach(([r, h, y], i) => con.push(colorize(wobble(new THREE.ConeGeometry(r, h, 8, 1).translate(0, y, 0), 0.05, i), [0x2d4a26, 0x31522a, 0x2a4422, 0x355a2c][i], 0.18)));
  const dec = [colorize(new THREE.CylinderGeometry(0.17, 0.3, 3.0, 6).translate(0, 1.5, 0), 0x5e4630, 0.1)];
  dec.push(colorize(new THREE.CylinderGeometry(0.06, 0.1, 1.6, 4).rotateZ(0.8).translate(0.55, 2.7, 0), 0x5e4630));
  [[1.7, 0, 4.0, 0], [1.25, 1.05, 3.5, 0.6], [1.3, -0.95, 3.6, -0.5], [1.15, 0.2, 4.8, -0.3], [1.0, -0.3, 3.2, 1.0]].forEach(([r, x, y, z], i) => {
    const ico = new THREE.IcosahedronGeometry(r, 1); wobble(ico, 0.1, i * 2.3); ico.translate(x, y, z);
    dec.push(colorize(ico, [0x4a6b2a, 0x557a30, 0x45632a, 0x5f8336, 0x4c6e2c][i], 0.2));
  });
  return { conifer: mergeGeometries(con), deciduous: mergeGeometries(dec) };
}
World.prototype._buildDecor = function () {
  const parts = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.IcosahedronGeometry(rand(0.5, 0.8), 1); wobble(g, 0.12, i);
    g.translate(rand(-0.6, 0.6), rand(0.35, 0.65), rand(-0.6, 0.6));
    parts.push(g);
  }
  const bushGeo = mergeGeometries(parts); bushGeo.computeVertexNormals();
  const rockGeo = new THREE.DodecahedronGeometry(1, 1);
  const pos = rockGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const k = 0.78 + 0.3 * Math.abs(Math.sin(x * 3.1 + y * 5.7 + z * 2.3)) + 0.12 * Math.sin(x * 9 + z * 7);
    pos.setXYZ(i, x * k * 1.25, y * k * 0.68, z * k);
  }
  rockGeo.computeVertexNormals();
  // trávne trsy – prekrížené roviny s alfa textúrou
  const gq = [];
  for (let i = 0; i < 3; i++) { const p = new THREE.PlaneGeometry(1.1, 0.75); p.translate(0, 0.37, 0); p.rotateY(i * Math.PI / 3); gq.push(p.toNonIndexed()); }
  const grassGeo = mergeGeometries(gq);
  const trees = makeTreeGeos();
  const n = (this.chunkRadius * 2 + 1) ** 2;
  this.bushes = new THREE.InstancedMesh(bushGeo, MAT.bush, n * 9);
  this.rocks = new THREE.InstancedMesh(rockGeo, MAT.rock, n * 4);
  this.tufts = new THREE.InstancedMesh(grassGeo, MAT.grassClump, 49 * 70);
  this.conifers = new THREE.InstancedMesh(trees.conifer, MAT.treeMat, n * 26);
  this.decids = new THREE.InstancedMesh(trees.deciduous, MAT.treeMat, n * 18);
  for (const m of [this.bushes, this.rocks, this.tufts, this.conifers, this.decids]) { m.count = 0; m.frustumCulled = false; this.scene.add(m); }
  this.rocks.castShadow = true; this.conifers.castShadow = true; this.decids.castShadow = true; this.bushes.castShadow = true;
  this.bigRocks = []; this.treeList = [];
  this.rockBodies = []; this.treeBodies = [];
  for (let i = 0; i < 24; i++) {
    const b = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, collisionFilterGroup: CG.STATIC, collisionFilterMask: MASK_ALL });
    b.addShape(new CANNON.Sphere(1)); b.position.set(0, -1000, 0); b.userData = { kind: 'rock' };
    this.physics.addBody(b); this.rockBodies.push(b);
  }
  for (let i = 0; i < 70; i++) {
    const b = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, collisionFilterGroup: CG.STATIC, collisionFilterMask: MASK_ALL });
    b.addShape(new CANNON.Box(new CANNON.Vec3(0.3, 3, 0.3))); b.position.set(0, -1000, 0); b.userData = { kind: 'tree' };
    this.physics.addBody(b); this.treeBodies.push(b);
  }
  this.rockAssignTimer = 0;
};
World.prototype._rebuildDecor = function (cx, cz) {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
  let nb = 0, nr = 0, nt = 0, nc = 0, nd = 0;
  this.bigRocks.length = 0; this.treeList.length = 0;
  const R = this.chunkRadius, C = this.chunkSize;
  const capB = this.bushes.instanceMatrix.count, capR = this.rocks.instanceMatrix.count, capT = this.tufts.instanceMatrix.count, capC = this.conifers.instanceMatrix.count, capD = this.decids.instanceMatrix.count;
  for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
    const ix = cx + dx, iz = cz + dz;
    if (this._chunkInside && this._chunkInside(ix, iz)) continue; // kúsok celý vnútri mesta – nič by nevznikol
    const rnd = mulberry32(hash2(ix, iz));
    const nBush = Math.floor(rnd() * 9), nRock = Math.floor(rnd() * 3.2);
    const bigChance = rnd(), groveChance = rnd();
    for (let i = 0; i < nBush && nb < capB; i++) {
      const ax = (ix + rnd()) * C, az = (iz + rnd()) * C, sc = 0.6 + rnd() * 1.4, ry = rnd() * 6.28, sy = 0.7 + rnd() * 0.5, hue = rnd(), lt = rnd();
      if (this._isBaseArea(ax, az)) continue;
      p.set(this.localX(ax), 0, this.localZ(az)); q.setFromAxisAngle(UP, ry); s.set(sc, sc * sy, sc);
      m.compose(p, q, s); this.bushes.setMatrixAt(nb, m);
      col.setHSL(0.22 + hue * 0.07, 0.38, 0.2 + lt * 0.1); this.bushes.setColorAt(nb, col); nb++;
    }
    for (let i = 0; i < nRock && nr < capR; i++) {
      const ax = (ix + rnd()) * C, az = (iz + rnd()) * C;
      let sc = 0.3 + rnd() * 1.1;
      if (i === 0 && bigChance < 0.22) sc = 2.2 + rnd() * 3.5;
      const r1 = rnd(), r2 = rnd(), r3 = rnd(), gr = rnd();
      if (this._isBaseArea(ax, az)) continue;
      p.set(this.localX(ax), sc * 0.15, this.localZ(az)); q.setFromEuler(_e1.set(r1 * 0.4, r2 * 6.28, r3 * 0.4)); s.set(sc, sc, sc);
      m.compose(p, q, s); this.rocks.setMatrixAt(nr, m);
      const g = 0.42 + gr * 0.2; col.setRGB(g, g * 0.97, g * 0.92); this.rocks.setColorAt(nr, col); nr++;
      if (sc > 1.8) this.bigRocks.push({ ax, az, r: sc * 0.85 });
    }
    // stromy – jednotlivo aj v hájoch
    // husté lesy okolo tajnej základne a prístupovej cesty
    const forest = this._isForest((ix + 0.5) * C, (iz + 0.5) * C);
    const grove = forest || groveChance < 0.28;
    const nTree = forest ? 55 + Math.floor(rnd() * 20) : grove ? 6 + Math.floor(rnd() * 9) : Math.floor(rnd() * 3);
    const gx = (ix + 0.2 + rnd() * 0.6) * C, gz = (iz + 0.2 + rnd() * 0.6) * C, type = rnd() < 0.5;
    for (let i = 0; i < nTree; i++) {
      const fx = (ix + rnd()) * C, fz = (iz + rnd()) * C;
      const ax = forest ? fx : grove ? gx + (rnd() - 0.5) * 55 : fx, az = forest ? fz : grove ? gz + (rnd() - 0.5) * 55 : fz;
      const sc = 0.75 + rnd() * 0.65, ry = rnd() * 6.28, cr = rnd(), conifer = forest ? cr < 0.85 : grove ? type : cr < 0.5, cv = rnd();
      if (this._isBaseArea(ax, az)) continue;
      p.set(this.localX(ax), 0, this.localZ(az)); q.setFromAxisAngle(UP, ry); s.set(sc, sc * (0.9 + cv * 0.3), sc);
      m.compose(p, q, s);
      col.setHSL(0, 0, 0.85 + cv * 0.3);
      if (conifer && nc < capC) { this.conifers.setMatrixAt(nc, m); this.conifers.setColorAt(nc, col); nc++; }
      else if (!conifer && nd < capD) { this.decids.setMatrixAt(nd, m); this.decids.setColorAt(nd, col); nd++; }
      this.treeList.push({ ax, az });
    }
    // tráva len blízko hráča
    if (Math.abs(dx) <= 3 && Math.abs(dz) <= 3) {
      const nTuft = 40 + Math.floor(rnd() * 30);
      for (let i = 0; i < nTuft && nt < capT; i++) {
        const ax = (ix + rnd()) * C, az = (iz + rnd()) * C, sc = 0.7 + rnd() * 0.9, ry = rnd() * 6.28, hue = rnd(), lt = rnd();
        if (this._isBaseArea(ax, az) && !(Math.abs(ax) > 700 || Math.abs(az) > 420)) continue;
        if (this._isBaseArea(ax, az) && Math.abs(az - HIGHWAY_Z) < 22) continue;
        p.set(this.localX(ax), 0, this.localZ(az)); q.setFromAxisAngle(UP, ry); s.set(sc, sc * (0.8 + lt * 0.5), sc);
        m.compose(p, q, s); this.tufts.setMatrixAt(nt, m);
        col.setHSL(0.2 + hue * 0.06, 0.35, 0.55 + lt * 0.25); this.tufts.setColorAt(nt, col); nt++;
      }
    }
  }
  this.bushes.count = nb; this.rocks.count = nr; this.tufts.count = nt; this.conifers.count = nc; this.decids.count = nd;
  for (const im of [this.bushes, this.rocks, this.tufts, this.conifers, this.decids]) {
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }
  this.rockAssignTimer = 0;
};
World.prototype._assignRockBodies = function (focus) {
  const fx = this.absX(focus.x), fz = this.absZ(focus.z);
  const near = (list, bodies, place) => {
    const sorted = list.map((r) => ({ r, d: (r.ax - fx) ** 2 + (r.az - fz) ** 2 })).sort((a, b) => a.d - b.d);
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i], it = sorted[i];
      if (it && it.d < 400 * 400) place(b, it.r); else b.position.set(0, -1000, 0);
      b.aabbNeedsUpdate = true;
    }
  };
  near(this.bigRocks, this.rockBodies, (b, r) => { b.shapes[0].radius = r.r; b.shapes[0].updateBoundingSphereRadius(); b.updateBoundingRadius(); b.position.set(this.localX(r.ax), r.r * 0.1, this.localZ(r.az)); });
  near(this.treeList, this.treeBodies, (b, r) => b.position.set(this.localX(r.ax), 3, this.localZ(r.az)));
};

// =====================================================================
//  ZÁKLADŇA – ďalšie prvky: nákladiaky, tábor, vodojem, radar, PVO,
//  značky, parkovisko; pred základňou diaľnica s benzínkou a domami
// =====================================================================
const HIGHWAY_Z = 1500;
Base.prototype.part = function (x, z, ry) {
  // pomocník na skladanie objektu v lokálnych súradniciach (otočenie okolo Y)
  const c = Math.cos(ry), s = Math.sin(ry);
  const P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  return {
    add: (geo, mat, lx, ly, lz) => { const [wx, wz] = P(lx, lz); this.add(geo, mat, wx, ly, wz, 0, ry, 0); },
    col: (lx, ly, lz, sx, sy, sz) => { const [wx, wz] = P(lx, lz); this.collider(wx, ly, wz, sx, sy, sz, 0, ry, 0); },
  };
};
Base.prototype.truck = function (x, z, ry) {
  const t = this.part(x, z, ry), C = MAT.camoGreen;
  t.add(rbox(2.4, 1.7, 1.9, 0.12), C, 0, 2.05, -2.85);
  t.add(rbox(2.2, 1.0, 1.4, 0.1), C, 0, 1.55, -4.1);
  t.add(new THREE.BoxGeometry(2.0, 0.7, 0.06), MAT.glassDark, 0, 2.45, -3.82);
  for (const sx of [-1, 1]) { t.add(new THREE.BoxGeometry(0.06, 0.55, 0.9), MAT.glassDark, sx * 1.21, 2.4, -2.9); t.add(new THREE.BoxGeometry(0.25, 0.14, 0.05), MAT.lightWhite, sx * 0.8, 1.35, -4.82); }
  t.add(new THREE.BoxGeometry(2.5, 0.25, 0.3), MAT.metalDark, 0, 0.95, -4.95);
  t.add(new THREE.BoxGeometry(1.2, 0.3, 7.6), MAT.metalDark, 0, 0.9, -0.4);
  t.add(new THREE.BoxGeometry(2.5, 0.3, 5.0), C, 0, 1.25, 0.95);
  t.add(new THREE.BoxGeometry(2.5, 1.0, 5.0), MAT.canvas, 0, 1.9, 0.95);
  const cover = new THREE.CylinderGeometry(1.25, 1.25, 5.0, 12, 1, true, -Math.PI / 2, Math.PI); cover.rotateX(-Math.PI / 2); cover.scale(1, 0.55, 1);
  t.add(cover, MAT.canvas, 0, 2.4, 0.95);
  for (const lz of [-3.6, 0.8, 2.2]) for (const sx of [-1, 1]) t.add(new THREE.CylinderGeometry(0.55, 0.55, 0.42, 14).rotateZ(Math.PI / 2), MAT.rubber, sx * 1.08, 0.55, lz);
  t.add(new THREE.CylinderGeometry(0.3, 0.3, 1.1, 10).rotateZ(Math.PI / 2), MAT.olive, 0.95, 0.95, -1.4);
  t.col(0, 1.8, -0.4, 2.6, 3.6, 8.3);
  this.mapRect('truck', x, z, 2.5, 8.2, ry);
};
Base.prototype.tent = function (x, z, ry) {
  const t = this.part(x, z, ry);
  const sh = new THREE.Shape(); sh.moveTo(-2.6, 0); sh.lineTo(2.6, 0); sh.lineTo(0, 3.1); sh.lineTo(-2.6, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 7, bevelEnabled: false }); g.translate(0, 0, -3.5); scaleUV(g, 0.25);
  t.add(g, MAT.camoHeli, 0, 0, 0);
  const d = new THREE.Shape(); d.moveTo(-0.8, 0); d.lineTo(0.8, 0); d.lineTo(0, 1.9); d.lineTo(-0.8, 0);
  t.add(new THREE.ShapeGeometry(d).rotateY(Math.PI), MAT.intake, 0, 0, -3.52);
  for (const lz of [-3.6, 3.6]) t.add(new THREE.CylinderGeometry(0.05, 0.05, 3.3, 5), MAT.wood, 0, 1.65, lz);
  t.col(0, 1.2, 0, 4.4, 2.4, 7);
  this.mapRect('wall', x, z, 5.2, 7, ry);
};
Base.prototype.house = function (x, z, ry, k) {
  const t = this.part(x, z, ry);
  t.add(boxGeo(8, 3.2, 7, 4, 3.2), MAT.house[k % 4], 0, 1.6, 0);
  const sh = new THREE.Shape(); sh.moveTo(-4.5, 0); sh.lineTo(4.5, 0); sh.lineTo(0, 2.6); sh.lineTo(-4.5, 0);
  const rg = new THREE.ExtrudeGeometry(sh, { depth: 7.8, bevelEnabled: false }); rg.translate(0, 0, -3.9); scaleUV(rg, 0.5);
  t.add(rg, k % 2 ? MAT.roofTile : MAT.roofGrey, 0, 3.2, 0);
  t.add(new THREE.BoxGeometry(0.6, 1.6, 0.6), MAT.wall, 2.2, 5.0, 1.0);
  t.add(new THREE.BoxGeometry(1.0, 2.1, 0.08), MAT.wood, 0, 1.05, -3.51);
  for (const lx of [-2.6, 2.6]) { t.add(new THREE.BoxGeometry(1.2, 1.0, 0.06), MAT.glassDark, lx, 1.85, -3.52); t.add(new THREE.BoxGeometry(1.35, 0.1, 0.15), MAT.white, lx, 1.3, -3.55); }
  for (const lz of [-1.8, 1.8]) for (const sx of [-1, 1]) t.add(new THREE.BoxGeometry(0.06, 1.0, 1.2), MAT.glassDark, sx * 4.02, 1.85, lz);
  t.add(new THREE.BoxGeometry(2.0, 0.15, 1.2), MAT.concrete, 0, 0.08, -4.1);
  t.col(0, 1.6, 0, 8, 3.2, 7); t.col(0, 4.0, 0, 6, 1.6, 7.8);
  this.mapOuter('building', x, z, 8, 7, ry);
};
Base.prototype.sign = function (x, z, ry, w, h, draw) {
  const t = this.part(x, z, ry);
  t.add(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), MAT.signPost, 0, 1.3, 0.05);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: textTex(256, Math.round(256 * h / w), draw), roughness: 0.6, side: THREE.DoubleSide }));
  m.position.set(x, 2.6 + h / 2 - 0.3, z); m.rotation.y = ry; m.castShadow = true; this.group.add(m);
};
Base.prototype.mapOuter = function (type, x, z, sx, sz, rot = 0) { (this.outerShapes = this.outerShapes || []).push({ type, x, z, sx, sz, rot }); };
Base.prototype.buildExtras = function () {
  // vojenské nákladiaky
  this.truck(-490, 150, 0); this.truck(-476, 150, 0); this.truck(530, 236, Math.PI / 2); this.truck(440, -70, 0.2); this.truck(-60, 482, Math.PI / 2);
  // poľný tábor so stanmi a maskovacou sieťou
  for (let i = 0; i < 6; i++) this.tent(340 + (i % 3) * 10, 300 + Math.floor(i / 3) * 14, Math.PI / 2);
  { const net = new THREE.PlaneGeometry(18, 13, 9, 6); const p = net.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -Math.cos(p.getX(i) / 9 * Math.PI / 2) * Math.cos(p.getY(i) / 6.5 * Math.PI / 2) * -0.6 + Math.sin(i) * 0.15); net.rotateX(-Math.PI / 2);
    this.add(net, MAT.camoNet, 395, 4.3, 330);
    for (const [dx, dz] of [[-8.5, -6], [8.5, -6], [-8.5, 6], [8.5, 6]]) { this.add(new THREE.CylinderGeometry(0.08, 0.08, 4.3, 5), MAT.wood, 395 + dx, 2.15, 330 + dz); this.collider(395 + dx, 2.15, 330 + dz, 0.2, 4.3, 0.2); }
    this.truck(395, 330, 0); }
  // vodojem
  { const x = -690, z = 300;
    for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { this.add(new THREE.CylinderGeometry(0.25, 0.35, 14, 6), MAT.metal, x + dx, 7, z + dz); this.collider(x + dx, 7, z + dz, 0.6, 14, 0.6); }
    for (const y of [4, 9]) { this.add(boxGeo(6.2, 0.15, 0.15), MAT.metal, x, y, z - 3); this.add(boxGeo(6.2, 0.15, 0.15), MAT.metal, x, y, z + 3); this.add(boxGeo(0.15, 0.15, 6.2), MAT.metal, x - 3, y, z); this.add(boxGeo(0.15, 0.15, 6.2), MAT.metal, x + 3, y, z); }
    this.add(new THREE.CylinderGeometry(4.2, 4.2, 5, 18), MAT.tankWhite, x, 16.5, z);
    this.add(new THREE.ConeGeometry(4.4, 1.8, 18), MAT.tankWhite, x, 19.9, z);
    this.collider(x, 16.8, z, 8, 6, 8); this.mapRect('tank', x, z, 9, 9); }
  // radarová kupola
  { const x = 690, z = -420;
    this.add(new THREE.CylinderGeometry(3.4, 3.6, 4, 14), MAT.concrete, x, 2, z);
    this.add(new THREE.SphereGeometry(4.6, 20, 14), MAT.tankWhite, x, 7.4, z);
    this.box(MAT.wall, x + 8, 1.5, z, 5, 3, 4);
    this.collider(x, 5.5, z, 8, 11, 8); this.mapRect('tank', x, z, 9, 9); }
  // satelitná anténa
  { const x = 62, z = 22;
    this.add(new THREE.CylinderGeometry(0.4, 0.6, 3, 8), MAT.metal, x, 1.5, z);
    const dish = new THREE.SphereGeometry(2.8, 18, 8, 0, Math.PI * 2, 0, 0.55); dish.rotateX(-Math.PI / 2 + 0.6);
    this.add(dish, MAT.tankWhite, x, 3.6, z);
    this.add(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 4).rotateX(-0.95), MAT.metalDark, x, 4.3, z - 0.9);
    this.collider(x, 1.5, z, 1.2, 3, 1.2); }
  // protilietadlové stanovištia
  for (const [x, z] of [[-450, -405], [450, -405], [-700, 60]]) {
    for (let i = 0; i < 8; i++) { const a0 = i / 8 * Math.PI * 2 + 0.2, a1 = (i + 0.8) / 8 * Math.PI * 2 + 0.2; if (i === 2) continue; this.sandbagWall(x + Math.cos(a0) * 5.5, z + Math.sin(a0) * 5.5, x + Math.cos(a1) * 5.5, z + Math.sin(a1) * 5.5, 1.0); }
    this.add(new THREE.CylinderGeometry(0.9, 1.1, 1.0, 10), MAT.olive, x, 0.5, z);
    this.add(rbox(1.6, 0.9, 1.8, 0.1), MAT.camoGreen, x, 1.4, z);
    for (const sx of [-0.35, 0.35]) this.add(new THREE.CylinderGeometry(0.07, 0.09, 3.2, 8).rotateX(-1.0).translate(0, 1.3, -0.9), MAT.gun, x + sx, 1.4, z);
    this.collider(x, 1.0, z, 2.2, 2.0, 2.2);
  }
  // značky pri bráne
  this.sign(gateXY(14, 40)[0], gateXY(14, 40)[1], GATE_RY, 1.4, 1.4, (g, w, h) => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; g.lineTo(w / 2 + Math.cos(a) * w * 0.48, h / 2 + Math.sin(a) * h * 0.48); } g.fill(); g.fillStyle = '#c0281e'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; g.lineTo(w / 2 + Math.cos(a) * w * 0.44, h / 2 + Math.sin(a) * h * 0.44); } g.fill(); g.fillStyle = '#fff'; g.font = 'bold 80px Arial'; g.textAlign = 'center'; g.fillText('STOP', w / 2, h / 2 + 28); });
  this.sign(gateXY(-16, 30)[0], gateXY(-16, 30)[1], GATE_RY, 3.2, 1.6, (g, w, h) => { g.fillStyle = '#f2f2ea'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c0281e'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = '#c0281e'; g.font = 'bold 30px Arial'; g.textAlign = 'center'; g.fillText('VOJENSKÝ PRIESTOR', w / 2, 52); g.fillStyle = '#222'; g.font = '22px Arial'; g.fillText('Vstup a fotografovanie zakázané', w / 2, 88); });
  this.sign(gateXY(12, 18)[0], gateXY(12, 18)[1], GATE_RY, 1.2, 1.2, (g, w, h) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.48, 0, 7); g.fill(); g.strokeStyle = '#c0281e'; g.lineWidth = 22; g.beginPath(); g.arc(w / 2, h / 2, w * 0.4, 0, 7); g.stroke(); g.fillStyle = '#111'; g.font = 'bold 100px Arial'; g.textAlign = 'center'; g.fillText('30', w / 2, h / 2 + 36); });
  // parkovisko pri administratíve
  for (let i = 0; i < 26; i++) this.add(planeGeo(0.15, 5.5, 1), MAT.paintLine, -150 + i * 3.2, 0.065, 466);
  this.buildPiestany();
};
