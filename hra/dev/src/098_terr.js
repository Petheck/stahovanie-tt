// =====================================================================
//  TERÉN: výšky z DEM (brehy Váhu a Sĺňavy pod úrovňou mesta, kopce Banky a Považského Inovca)
//  h(x, z) – metre voči úrovni mesta (ulice = 0)
// =====================================================================
const TERR = {
  ready: false,
  async unpack() {
    if (typeof TDATA === 'undefined') return;
    const dec = async (b64) => {
      const s = atob(b64), bin = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) bin[i] = s.charCodeAt(i);
      return new Int16Array(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    };
    const mk = async (a) => { const d = await dec(a[5]), f = new Float32Array(d.length); for (let i = 0; i < d.length; i++) f[i] = d[i] / 10; return { x0: a[0], z0: a[1], nx: a[2], nz: a[3], s: a[4], h: f }; };
    this.F = await mk(TDATA.fine); this.C = await mk(TDATA.coarse);
    // Letisková plošina. Výšku zjednoť pred vytvorením siete, GPU textúry
    // aj fyziky. Pôvodný DEM pri severnom hangári stúpal cez podlahu o 3 m.
    // Celá základňa leží v jemnom rastri. Vonku plynule obnov pôvodný sklon.
    const {x0,z0,nx,nz,s,h}=this.F;
    for(let j=0;j<nz;j++){
      const z=z0+(j+.5)*s,dz=Math.max(BASE.minZ-z,z-BASE.maxZ);
      if(dz>s+48)continue;
      for(let i=0;i<nx;i++){
        const x=x0+(i+.5)*s,dx=Math.max(BASE.minX-x,x-BASE.maxX);
        const t=Math.max(0,(Math.max(dx,dz)-s)/48);
        if(t<1)h[j*nx+i]*=t*t*(3-2*t);
      }
    }
    this.W = TDATA.water;
    this.ready = true;
  },
  // bilineárne na stredoch buniek
  gs(G, x, z) {
    const fx = (x - G.x0) / G.s - 0.5, fz = (z - G.z0) / G.s - 0.5;
    if (fx < 0 || fz < 0 || fx >= G.nx - 1 || fz >= G.nz - 1) return null;
    const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, H = G.h, k = j * G.nx + i;
    return (H[k] * (1 - tx) + H[k + 1] * tx) * (1 - tz) + (H[k + G.nx] * (1 - tx) + H[k + G.nx + 1] * tx) * tz;
  },
  h(x, z) {
    if (!this.ready) return 0;
    const f = this.gs(this.F, x, z); if (f !== null) return f;
    const c = this.gs(this.C, x, z); return c === null ? 0 : c;
  },
  flat(x, z) { return Math.abs(this.h(x, z)) < 0.03; },
  // hladina vodnej plochy podľa jej obrysu (bod vnútri bboxu niektorej veľkej vody)
  waterLevel(pts) {
    if (!this.ready || !this.W) return 0;
    let sx = 0, sz = 0, n = pts.length / 2; for (let i = 0; i < pts.length; i += 2) { sx += pts[i]; sz += pts[i + 1]; } sx /= n; sz /= n;
    let best = null, ba = Infinity;
    for (const w of this.W) { if (sx < w[2] || sx > w[4] || sz < w[3] || sz > w[5]) continue; const a = (w[4] - w[2]) * (w[5] - w[3]); if (a < ba) { ba = a; best = w; } }
    if (best) return best[6];
    // malé vody (časti rieky orezané hranicou dát): podľa terénu okolo
    let m = 0; for (let i = 0; i < pts.length; i += 2) m = Math.min(m, this.h(pts[i], pts[i + 1]));
    return m < -1 ? m + 1.0 : 0;
  },
  // výškové textúry pre shadery (HalfFloat, lineárne filtrovanie)
  textures() {
    if (this.tex) return this.tex;
    const mk = (G) => { const d = new Uint16Array(G.nx * G.nz); for (let i = 0; i < d.length; i++) d[i] = THREE.DataUtils.toHalfFloat(G.h[i]); const t = new THREE.DataTexture(d, G.nx, G.nz, THREE.RedFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    this.tex = { F: mk(this.F), C: mk(this.C), uF: new THREE.Vector4(this.F.x0, this.F.z0, 1 / (this.F.nx * this.F.s), 1 / (this.F.nz * this.F.s)), uC: new THREE.Vector4(this.C.x0, this.C.z0, 1 / (this.C.nx * this.C.s), 1 / (this.C.nz * this.C.s)) };
    return this.tex;
  },
  GLSL: `uniform sampler2D tTerF, tTerC; uniform vec4 uTerF, uTerC;
    float terrH(vec2 a) { vec2 u = (a - uTerF.xy) * uTerF.zw; if (u.x > 0.0 && u.y > 0.0 && u.x < 1.0 && u.y < 1.0) return texture2D(tTerF, u).r;
      vec2 v = (a - uTerC.xy) * uTerC.zw; if (v.x > 0.0 && v.y > 0.0 && v.x < 1.0 && v.y < 1.0) return texture2D(tTerC, v).r; return 0.0; }`,
  uniforms(sh) { const T = this.textures(); sh.uniforms.tTerF = { value: T.F }; sh.uniforms.tTerC = { value: T.C }; sh.uniforms.uTerF = { value: T.uF }; sh.uniforms.uTerC = { value: T.uC }; },
  // plochá vrstva (tráva, zeleň, pozemky) – nekreslí sa tam, kde terén nie je rovina (kreslí ho terénna sieť)
  // absExpr: výraz GLSL s absolútnou polohou xz vo fragment shaderi (musí existovať)
  patchFlat(mat, absVarying) {
    if (!mat || mat.userData.terrFlat) return; mat.userData.terrFlat = true;
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      if (prev) prev.call(mat, sh, r);
      TERR.uniforms(sh);
      if (!absVarying) {
        sh.uniforms.uTerOrg = { value: game.world.origin };
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTerAbs;').replace('#include <project_vertex>', '#include <project_vertex>\n vTerAbs = (modelMatrix * vec4(transformed, 1.0)).xz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTerAbs; uniform vec2 uTerOrg;\n' + TERR.GLSL)
          .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (abs(terrH(vTerAbs + uTerOrg)) > 0.06) discard;');
      } else {
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + TERR.GLSL)
          .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (abs(terrH(' + absVarying + ')) > 0.06) discard;');
      }
    };
    mat.customProgramCacheKey = ((k) => () => (k ? k() : '') + '|terrFlat')(mat.customProgramCacheKey && mat.customProgramCacheKey.bind(mat));
    mat.needsUpdate = true;
  },
};

// ---------------------------------------------------------------- terénna sieť (len kde nie je rovina)
class TerrainMesh {
  constructor(group) {
    this.group = group; this.tiles = [];
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.tGr = { value: TEX.grass };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTA;').replace('#include <uv_vertex>', '#include <uv_vertex>\n vTA = position.xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vTA; uniform sampler2D tGr;
        float th21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
        float tvn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(th21(i),th21(i+vec2(1,0)),f.x), mix(th21(i+vec2(0,1)),th21(i+vec2(1,1)),f.x), f.y); }`)
        .replace('#include <map_fragment>', `vec4 tc = texture2D(tGr, vTA / 9.0); vec4 tc2 = texture2D(tGr, vTA / 61.0);
          diffuseColor *= mix(tc, tc2, 0.4);
          diffuseColor.rgb *= mix(0.8, 1.12, tvn(vTA * 0.004) * 0.7 + tvn(vTA * 0.03) * 0.3);`);
    };
    this.mat = mat;
    this.build(TERR.F, true); this.build(TERR.C, false);
  }
  build(G, fine) {
    const T = fine ? 64 : 32, F = TERR.F; // jemné dlaždice 512 m (menej volaní kreslenia)
    const inFine = (x, z) => x > F.x0 + F.s && z > F.z0 + F.s && x < F.x0 + (F.nx - 1) * F.s && z < F.z0 + (F.nz - 1) * F.s;
    for (let tj = 0; tj < G.nz - 1; tj += T) for (let ti = 0; ti < G.nx - 1; ti += T) {
      const i1 = Math.min(G.nx - 1, ti + T), j1 = Math.min(G.nz - 1, tj + T), W = i1 - ti + 1;
      const pos = [], col = [], nrm = [], idx = [];
      const hv = (i, j) => G.h[j * G.nx + i];
      for (let j = tj; j <= j1; j++) for (let i = ti; i <= i1; i++) {
        const x = G.x0 + (i + 0.5) * G.s, z = G.z0 + (j + 0.5) * G.s, h = hv(i, j);
        pos.push(x, h, z);
        const hx = hv(Math.min(G.nx - 1, i + 1), j) - hv(Math.max(0, i - 1), j), hz = hv(i, Math.min(G.nz - 1, j + 1)) - hv(i, Math.max(0, j - 1));
        const nx = -hx / (2 * G.s), nz = -hz / (2 * G.s), nl = Math.hypot(nx, 1, nz); nrm.push(nx / nl, 1 / nl, nz / nl);
        const slope = Math.hypot(hx, hz) / (2 * G.s);
        // farba: lúka, na svahoch hlina, vyššie les (kopce), pri vode bahnitý breh
        let r = 1, g = 1, b = 1;
        if (h > 6) { const k = Math.min(1, (h - 6) / 25); r = 1 - 0.45 * k; g = 1 - 0.3 * k; b = 1 - 0.45 * k; }
        if (slope > 0.25) { const k = Math.min(1, (slope - 0.25) * 2); r = r * (1 - k) + 0.95 * k; g = g * (1 - k) + 0.72 * k; b = b * (1 - k) + 0.5 * k; }
        if (h < -4) { const k = Math.min(1, (-4 - h) / 3); r = r * (1 - k) + 0.62 * k; g = g * (1 - k) + 0.58 * k; b = b * (1 - k) + 0.45 * k; }
        col.push(r, g, b);
      }
      for (let j = tj; j < j1; j++) for (let i = ti; i < i1; i++) {
        const a = hv(i, j), b = hv(i + 1, j), c = hv(i, j + 1), d = hv(i + 1, j + 1);
        if (Math.max(Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(d)) < 0.03) continue;
        if (!fine && inFine(G.x0 + (i + 1) * G.s, G.z0 + (j + 1) * G.s)) continue;
        const k = (j - tj) * W + (i - ti);
        idx.push(k, k + W, k + 1, k + 1, k + W, k + W + 1);
      }
      if (!idx.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(idx); geo.computeBoundingSphere(); freeAfterUpload(geo);
      const m = new THREE.Mesh(geo, this.mat); m.receiveShadow = true; m.userData.far = fine ? 1500 : 9000;
      this.group.add(m); this.tiles.push(m);
    }
  }
}
Game.prototype.initTerrain = function () {
  if (!TERR.ready) return;
  const t0 = performance.now();
  this.terrain = new TerrainMesh(this.base.group);
  TERR.initPhysics();
  TERR.buildBridgeIndex(this.city);
  // zem (nekonečná rovina) a ploché vrstvy sa nekreslia tam, kde je svah/breh/kopec
  TERR.patchFlat(this.world.ground.material, 'vAbs + uOrigin');
  // Pôvodný polygón lúky má rovnaký polygonOffset ako letisková plocha.
  // Pri pohľade z lietadla prekryl aj celú dráhu. Orež len túto vrstvu.
  const grass=this.city.mats.green;
  TERR.patchFlat(grass);
  const terrainGreen=grass.onBeforeCompile;
  grass.onBeforeCompile=(sh,r)=>{
    terrainGreen.call(grass,sh,r);
    sh.fragmentShader=sh.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
      vec2 fieldXZ=vTerAbs+uTerOrg;
      if(fieldXZ.x>${BASE.minX.toFixed(1)} && fieldXZ.x<${BASE.maxX.toFixed(1)}
        && fieldXZ.y>${BASE.minZ.toFixed(1)} && fieldXZ.y<${BASE.maxZ.toFixed(1)}) discard;`);
  };
  // voda: odlesky lámp nesmú vytvoriť extrémne jasné body (štvorcové „žiary“ z bloomu)
  const water=this.city.mats.water, previous=water.onBeforeCompile;
  water.roughness=.155;
  water.envMap=cityReflection();
  water.envMapIntensity=.69;
  water.onBeforeCompile=(sh,r)=>{
    previous.call(water,sh,r);
    sh.uniforms.uFlow=CITY_UNI.uTime;
    sh.vertexShader='varying vec2 vRiver;\n'+sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRiver=position.xz;');
    sh.fragmentShader='varying vec2 vRiver; uniform float uFlow;\n'+sh.fragmentShader
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 p=vRiver*vec2(1.7,3.8);
        float ripple=sin(p.x+p.y*.47+uFlow*1.1)+.46*sin(p.x*3.1-p.y+uFlow*1.73);
        float wave=sin(p.y+ripple-uFlow*1.3)+.36*sin(3.2*p.y+p.x+uFlow*2.7);
        float fade=1.-smoothstep(25.,245.,length(vViewPosition));
        normal=normalize(normal+mat3(viewMatrix)*vec3(.055*ripple,0.,.078*wave)*fade);`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(2.2));');
  };
  water.needsUpdate=true;
  this.terrMs = Math.round(performance.now() - t0);
};
Game.prototype.terrTick = function () {
  if (!this.terrain) return;
  TERR.physTick();
  this.terrVisT = (this.terrVisT || 0) - 1; if (this.terrVisT > 0) return; this.terrVisT = 20;
  const c = this.camera.position, g = this.base.group.position, air = c.y > 60 ? 2.5 : 1;
  for (const m of this.terrain.tiles) { const s = m.geometry.boundingSphere; const dx = s.center.x + g.x - c.x, dz = s.center.z + g.z - c.z; m.visible = dx * dx + dz * dz < (Math.min(m.userData.far * air, (this.scene.fog ? this.scene.fog.far : 9000) + 200) + s.radius) ** 2; } // za hmlou sa nekreslí
};

// ---------------------------------------------------------------- fyzika terénu: výškové polia (jemné + hrubé)
TERR.initPhysics = function () {
  if (!this.ready || this.bodies || window.__noTerrPhys) return;
  this.bodies = [];
  const F = this.F, mkBody = (shape, x, y, z, rotX) => {
    const b = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: game.pmat.ground, collisionFilterGroup: CG.STATIC, collisionFilterMask: MASK_ALL });
    b.addShape(shape); if (rotX) b.quaternion.setFromEuler(rotX, 0, 0);
    b.userData = { kind: 'ground', terrain: true, ax: x, az: z };
    b.position.set(game.world.localX(x), y, game.world.localZ(z)); this.bodies.push(b);
    b.userData.cx = x + (shape.elementSize * (shape.data.length - 1)) / 2; b.userData.cz = z - (shape.elementSize * (shape.data[0].length - 1)) / 2; b.userData.r = shape.elementSize * shape.data.length * 0.72; b.userData.on = false;
  };
  const inFine = (x, z) => x > F.x0 && z > F.z0 && x < F.x0 + F.nx * F.s && z < F.z0 + F.nz * F.s;
  // výškové polia len pre dlaždice so svahom (s okrajom 3 bunky); na rovine slúži nekonečná rovina y = 0
  const tiles = (G, T, fine) => {
    for (let tj = 0; tj < G.nz - 1; tj += T) for (let ti = 0; ti < G.nx - 1; ti += T) {
      const i1 = Math.min(G.nx - 1, ti + T), j1 = Math.min(G.nz - 1, tj + T);
      const x0 = G.x0 + (ti + 0.5) * G.s, x1 = G.x0 + (i1 + 0.5) * G.s, z0 = G.z0 + (tj + 0.5) * G.s, z1 = G.z0 + (j1 + 0.5) * G.s;
      if (!fine && inFine(x0 + 1, z0 + 1) && inFine(x1 - 1, z1 - 1)) continue;
      let mx = 0; for (let j = Math.max(0, tj - 3); j <= Math.min(G.nz - 1, j1 + 3); j++) for (let i = Math.max(0, ti - 3); i <= Math.min(G.nx - 1, i1 + 3); i++) mx = Math.max(mx, Math.abs(G.h[j * G.nx + i]));
      if (mx < 0.03) continue;
      const data = [];
      for (let i = ti; i <= i1; i++) { const col = []; for (let j = j1; j >= tj; j--) { const x = G.x0 + (i + 0.5) * G.s, z = G.z0 + (j + 0.5) * G.s; col.push(!fine && inFine(x, z) ? -60 : G.h[j * G.nx + i]); } data.push(col); }
      const sh = new CANNON.Heightfield(data, { elementSize: G.s }); sh.cacheEnabled = false;
      mkBody(sh, x0, 0, z1, -Math.PI / 2);
    }
  };
  tiles(F, 32, true); tiles(this.C, 32, false);
  this.stats = { hf: this.bodies.length }; this.physLast = [1e9, 1e9]; this.physTick(true);
  const gb = game.world.groundBody; gb.position.y = 0; gb.aabbNeedsUpdate = true; this.plane = gb;
  // telesá nad svahom/brehom/kopcom ignorujú rovinu (nesú ich výškové polia)
  game.physics.addEventListener('preStep', () => TERR.maskTick());
  // kolesá vozidiel: nad svahom lúč nesmie trafiť rovinu
  if (!CANNON.RaycastVehicle.prototype._terrWrap) {
    const cr = CANNON.RaycastVehicle.prototype.castRay; CANNON.RaycastVehicle.prototype._terrWrap = true;
    CANNON.RaycastVehicle.prototype.castRay = function (w) { const ud = this.chassisBody.userData; if (!(ud && ud.onBank) || !TERR.plane) return cr.call(this, w); TERR.plane.collisionResponse = false; const r = cr.call(this, w); TERR.plane.collisionResponse = true; return r; };
  }
};
// výškové polia vo fyzike len v okolí hráča (SAP broadphase s mnohými veľkými statickými telesami je drahá)
TERR.physTick = function (force) {
  if (!this.bodies) return;
  const p = game.focusPos, ax = game.world.absX(p.x), az = game.world.absZ(p.z);
  if (!force && Math.hypot(ax - this.physLast[0], az - this.physLast[1]) < 80) return;
  this.physLast = [ax, az];
  const air = game.player.inVehicle && (game.player.inVehicle.type === 'jet' || game.player.inVehicle.type === 'heli' || game.player.inVehicle.type === 'attack');
  const R = air ? 2600 : 950; this.physR = R; let on = 0;
  for (const b of this.bodies) {
    const u = b.userData, want = Math.hypot(u.cx - ax, u.cz - az) < R + u.r;
    if (want && !u.on) { b.position.set(game.world.localX(u.ax), b.position.y, game.world.localZ(u.az)); game.physics.addBody(b); u.on = true; }
    else if (!want && u.on) { game.physics.removeBody(b); u.on = false; }
    if (u.on) on++;
  }
  this.stats.on = on;
};
TERR.flatAround = function (x, z, r) {
  return Math.abs(this.h(x, z)) < 0.02 && Math.abs(this.h(x + r, z)) < 0.02 && Math.abs(this.h(x - r, z)) < 0.02 && Math.abs(this.h(x, z + r)) < 0.02 && Math.abs(this.h(x, z - r)) < 0.02;
};
TERR.maskTick = function () {
  for (const b of game.physics.bodies) {
    if (b.type !== CANNON.Body.DYNAMIC || b.sleepState === 2) continue;
    const x = game.world.absX(b.position.x), z = game.world.absZ(b.position.z);
    // len tam, kde sú výškové polia aktívne (inak by teleportované teleso prepadlo a vystrelilo)
    const bank = Math.hypot(x - this.physLast[0], z - this.physLast[1]) < (this.physR || 950) - 60 && !this.flatAround(x, z, (b.boundingRadius || 1) + 1.5);
    if (bank) { if (b.collisionFilterMask & CG.GROUND) { b.collisionFilterMask &= ~CG.GROUND; b._terrGM = true; } }
    else if (b._terrGM) {
      // teleso pod úrovňou roviny (na brehu) mimo aktívnych výškových polí: zmraziť, nie vystreliť hore
      if (b.position.y < -0.4) { b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0); b.sleep(); continue; }
      b.collisionFilterMask |= CG.GROUND; b._terrGM = false;
    }
    if (b.userData) b.userData.onBank = bank;
  }
};
// prienik lúča s terénom (analyticky – lacnejšie než výškové pole v cannon pre dlhé lúče)
TERR._hit = { t: 0, dist: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0 };
TERR.ray = function (from, to) {
  const ox = game.world.absX(from.x), oz = game.world.absZ(from.z), ex = game.world.absX(to.x), ez = game.world.absZ(to.z);
  const dx = ex - ox, dy = to.y - from.y, dz = ez - oz, L = Math.hypot(dx, dy, dz); if (L < 1e-4) return null;
  const n = Math.max(2, Math.ceil(Math.hypot(dx, dz) / 3) + 1);
  let pt = 0, pd = from.y - this.h(ox, oz);
  if (pd < 0) return null; // začiatok pod terénom (napr. vo vode) – ignorovať
  for (let k = 1; k <= n; k++) {
    const t = k / n, d = from.y + dy * t - this.h(ox + dx * t, oz + dz * t);
    if (d <= 0) {
      let a = pt, b = t;
      // Zvislý lúč má známy priesečník. Pri 600 m výškomere by delenie
      // intervalu na polovice nechalo chybu až 1,17 m tesne nad dráhou.
      if (dx === 0 && dz === 0) b = pt - pd / dy;
      else for (let it = 0; it < 8; it++) { const m = (a + b) / 2, dm = from.y + dy * m - this.h(ox + dx * m, oz + dz * m); if (dm > 0) a = m; else b = m; }
      const x = ox + dx * b, z = oz + dz * b, e = 0.6;
      const nx = this.h(x - e, z) - this.h(x + e, z), nz = this.h(x, z - e) - this.h(x, z + e), nl = Math.hypot(nx, 2 * e, nz);
      const o = TERR._hit; o.t = b; o.dist = L * b; o.x = from.x + dx * b; o.y = from.y + dy * b; o.z = from.z + dz * b; o.nx = nx / nl; o.ny = 2 * e / nl; o.nz = nz / nl;
      return o; // zdieľaný výsledok (bez alokácie) – volajúci ho hneď spracuje
    }
    pt = t; pd = d;
  }
  return null;
};

// ---------------------------------------------------------------- mosty (koridor cesty s príznakom mosta) – nesledujú terén
TERR.buildBridgeIndex = function (city) {
  const BG = 32, grid = new Map();
  city.lines.forEach((L, li) => {
    if (!(L.flags & 2)) return; const c = ROAD_CLS[L.cls]; if (!c) return;
    const p = L.pts, e = c.w / 2 + 4;
    for (let k = 0; k < p.length - 2; k += 2) for (let ix = Math.floor((Math.min(p[k], p[k + 2]) - e) / BG); ix <= Math.floor((Math.max(p[k], p[k + 2]) + e) / BG); ix++) for (let iz = Math.floor((Math.min(p[k + 1], p[k + 3]) - e) / BG); iz <= Math.floor((Math.max(p[k + 1], p[k + 3]) + e) / BG); iz++) { const key = ix * 100003 + iz; let a = grid.get(key); if (!a) grid.set(key, a = []); a.push(li, k); }
  });
  this.bridge = { grid, BG, lines: city.lines };
};
TERR.onBridge = function (x, z, pad = 3.2) {
  const B = this.bridge; if (!B) return false;
  const a = B.grid.get(Math.floor(x / B.BG) * 100003 + Math.floor(z / B.BG)); if (!a) return false;
  for (let i = 0; i < a.length; i += 2) { const L = B.lines[a[i]], p = L.pts, k = a[i + 1], x1 = p[k], z1 = p[k + 1], dx = p[k + 2] - x1, dz = p[k + 3] - z1, l2 = dx * dx + dz * dz || 1, t = clamp(((x - x1) * dx + (z - z1) * dz) / l2, 0, 1); if (Math.hypot(x - x1 - dx * t, z - z1 - dz * t) < ROAD_CLS[L.cls].w / 2 + pad) return true; }
  return false;
};
// výška pre objekty (na moste 0)
TERR.hObj = function (x, z) { const h = this.h(x, z); if (Math.abs(h) < 0.02) return 0; return this.onBridge(x, z) ? 0 : h; };
// všetky statické objekty skupiny posadiť na terén (inštancie aj vrcholy)
TERR.dropAll = function (group, skip) {
  const m4 = new THREE.Matrix4(); let ni = 0, nv = 0;
  group.traverse((o) => {
    if (skip.has(o) || o.userData.noDrape) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material; if (m && skip.has(m)) return;
    if (o.isInstancedMesh) {
      let ch = false;
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); const e = m4.elements, h = TERR.hObj(e[12], e[14]); if (h) { e[13] += h; o.setMatrixAt(i, m4); ch = true; ni++; } }
      if (ch) { o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere(); }
    } else if ((o.isMesh || o.isLine || o.isPoints) && o.geometry && o.geometry.attributes.position && o.geometry.attributes.position.array) {
      if (o.parent !== group || o.position.lengthSq() > 0 || o.rotation.x || o.rotation.y || o.rotation.z) return; // len geometria v absolútnych súradniciach
      const P = o.geometry.attributes.position, A = P.array; let ch = false;
      for (let i = 0; i < P.count; i++) { const h = TERR.hObj(A[i * 3], A[i * 3 + 2]); if (h) { A[i * 3 + 1] += h; ch = true; nv++; } }
      if (ch) { P.needsUpdate = true; o.geometry.computeBoundingSphere(); }
    }
  });
  return [ni, nv];
};
Game.prototype.terrainDrop = function () {
  if (!TERR.ready) return;
  const t0 = performance.now(), skip = new Set(), C = this.city;
  for (const k of ['road', 'walk', 'centre', 'dirt', 'path', 'rail', 'cobble', 'curb', 'curbV', 'mark', 'rail2', 'paving', 'asphalt', 'water', 'green', 'zebra']) if (C.mats[k]) skip.add(C.mats[k]);
  for (const t of C.tiles) { skip.add(t); if (t.userData.ao) skip.add(t.userData.ao); }
  if (this.terrain) for (const t of this.terrain.tiles) skip.add(t);
  if (this.playBorder && this.playBorder.mesh) skip.add(this.playBorder.mesh);
  const V = this.plots && this.plots.veg; if (V) { for (const t of V.tiles || []) skip.add(t); if (V.hi) for (const h of V.hi.values()) { skip.add(h.bark); skip.add(h.leaves); } }
  const r = TERR.dropAll(this.base.group, skip);
  if (this.signs) for (const s of this.signs.list) s.y0 = TERR.hObj(s.x, s.z);
  this.terrDropInfo = { inst: r[0], verts: r[1], ms: Math.round(performance.now() - t0) };
};
