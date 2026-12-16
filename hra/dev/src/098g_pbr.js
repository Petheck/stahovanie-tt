// =====================================================================
//  PBR TEXTÚRY (ambientCG, CC0) – načítajú sa na pozadí po štarte hry;
//  dovtedy (a pri otvorení súboru priamo z disku) zostávajú procedurálne textúry
// =====================================================================
Game.prototype.loadPBR = function () {
  if (location.protocol === 'file:' && !window.__allowFileTex) { this.pbrState = 'file'; return; }
  if (this.settings.profile === 'low') { this.pbrState = 'off'; return; }
  if (this.pbrState === 'loading' || this.pbrState === 'ok') return;
  const L = new THREE.TextureLoader(), maxAniso = this.renderer.capabilities.getMaxAnisotropy();
  const T = {}; let left = 0;
  const get = (name, srgb, rep) => {
    left++;
    const t = L.load('tex/' + name + '.jpg', () => { if (--left === 0) this.applyPBR(T); }, undefined, () => { this.pbrState = 'error'; });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, maxAniso); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.repeat.set(rep, rep);
    return t;
  };
  const set = (k, rep, grayscaleOnly) => { T[k] = { c: get(k + '_c', true, rep), n: grayscaleOnly ? null : get(k + '_n', false, rep), r: grayscaleOnly ? null : get(k + '_orm', false, rep) }; };
  // opakovanie podľa skutočnej veľkosti povrchu (UV ciest: 8 m, chodníkov: 3 m, pešej zóny: 8 m, zeme: 24 m)
  set('road', 8 / 2.7); set('walk', 3 / 1.8); set('cobble', 3 / 1.6); set('grass', 24 / 2.4); set('concrete', 10 / 2.6);
  set('plaster', 1, true); set('roof', 1, true);
  this.pbrState = 'loading';
};
Game.prototype.applyPBR = function (T) {
  if (this.pbrState === 'error') return;
  const city = this.city, U = city.buildUni;
  const pbr = (m, t, opt = {}) => {
    if (!m) return;
    m.map = t.c; if (t.n && m.normalMap !== undefined) { m.normalMap = t.n; m.normalScale = new THREE.Vector2(opt.ns || 0.9, opt.ns || 0.9); }
    if (t.r && m.roughnessMap !== undefined) { m.roughnessMap = t.r; m.roughness = opt.rough || 1; }
    if (t.r && m.aoMap !== undefined) { m.aoMap = t.r; m.aoMapIntensity = opt.ao || 0.7; }
    if (opt.color !== undefined) m.color.setHex(opt.color);
    m.needsUpdate = true;
  };
  // vozovky (mesto aj základňa)
  pbr(city.mats.road, T.road, { color: 0xffffff, ns: 0.8 });
  for (const m of [MAT.asphalt, MAT.asphaltS]) pbr(m, T.road, { color: 0xffffff, ns: 0.8 });
  // chodníky, pešie zóny, cestičky – fyzikálne materiály s normálovou mapou
  const std = (t, color, po = -0.5) => { const m = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: po, polygonOffsetUnits: po }); pbr(m, t, { color }); return m; };
  const swap = (oldM, newM) => { this.scene.traverse((o) => { if (o.material === oldM) o.material = newM; }); };
  const walk = std(T.walk, 0xd9d5cd), cob = std(T.cobble, 0xe8e4dc, -1), path = std(T.walk, 0xcfcbc3, -1);
  swap(city.mats.walk, walk); swap(city.mats.cobble, cob); swap(city.mats.path, path);
  city.mats.walk = walk; city.mats.cobble = cob; city.mats.path = path;
  // betónové plochy základne
  for (const m of [MAT.concrete, MAT.concreteS]) pbr(m, T.concrete, { color: 0xffffff, ns: 0.7 });
  // tráva: zem (opakovanie 2,4 m) aj parky
  if (MAT.grass) {
    const rep = this.world.groundSize / 2.4;
    for (const k of ['c', 'n']) { const t = T.grass[k].clone(); t.repeat.set(rep, rep); t.needsUpdate = true; if (k === 'c') MAT.grass.map = t; else { MAT.grass.normalMap = t; MAT.grass.normalScale = new THREE.Vector2(0.7, 0.7); } }
    MAT.grass.color.setHex(0xeaf5e2); MAT.grass.needsUpdate = true;
  }
  if (city.mats.green) { city.mats.green.map = T.grass.c; city.mats.green.color.setHex(0xeaf5e2); city.mats.green.needsUpdate = true; }
  // fasády a strechy (sivé textúry, farbu určuje budova)
  U.uWallT.value = T.plaster.c; U.uRoofT.value = T.roof.c; U.uFlatT.value = T.concrete.c; U.uPbr.value = 1;
  this.pbrState = 'ok';
};
