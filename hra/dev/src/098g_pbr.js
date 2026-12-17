// ETC1S len na farebné povrchy. Normálové a dátové mapy ostávajú
// v pôvodnom formáte. Na zariadeniach bez podpory použijeme JPEG.
async function surfaceMaps(renderer){
  const names=['cracked_concrete_02','cracked_concrete','rough_plaster_broken','damaged_plaster'];
  const jpeg=new THREE.TextureLoader();
  const fallback=name=>jpeg.loadAsync('tex/'+name+'.jpg');
  let loader,timer;
  const compressed=async()=>{
    const {KTX2Loader}=await import('three/addons/loaders/KTX2Loader.js');
    loader=new KTX2Loader().setTranscoderPath('tex/').setWorkerLimit(2).detectSupport(renderer);
    await loader.init();
    return Promise.all(names.map(name=>loader.loadAsync('tex/'+name+'.ktx2').catch(()=>fallback(name))));
  };
  if(location.protocol!=='file:' && window.Worker && window.WebAssembly &&
    ['WEBGL_compressed_texture_etc','WEBGL_compressed_texture_s3tc_srgb','EXT_texture_compression_bptc','WEBGL_compressed_texture_astc'].some(key=>renderer.extensions.has(key))){
    try{
      return await Promise.race([compressed(),new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error('KTX2 timeout')),15000);
      })]);
    }catch(e){console.warn('KTX2: používam JPG',e);}
    finally{clearTimeout(timer);loader?.dispose();}
  }
  return Promise.all(names.map(fallback));
}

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
  set('road', 8 / 2.7); set('cobble', 3 / 1.6); set('grass', 24 / 2.4); set('concrete', 10 / 2.6);
  T.faultN = get('cracked_concrete_02_n',false);
  T.stoneN = get('cracked_concrete_n',false);
  left++;
  surfaceMaps(this.renderer).then(maps=>{
    [T.fault,T.stone,T.render,T.brick]=maps;
    this.ktxMaps=maps.filter(t=>t.isCompressedTexture).length;
    for(const t of maps){
      t.wrapS=t.wrapT=THREE.RepeatWrapping;
      t.anisotropy=Math.min(8,maxAniso);
      t.colorSpace=THREE.SRGBColorSpace;
      t.needsUpdate=true;
    }
    if(--left===0)this.applyPBR(T);
  }).catch(e=>{this.pbrState='error';console.warn('Povrchy',e);});
  set('plaster', 1); set('roof', 1, true);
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
  streetUniforms.uFault.value=T.fault; streetUniforms.uFaultN.value=T.faultN;
  streetUniforms.uStone.value=T.stone; streetUniforms.uStoneN.value=T.stoneN;
  streetUniforms.uScan.value=1;
  for(const mat of [city.mats.walk,city.mats.path]) pbr(mat,T.concrete,{color:0xffffff,ns:.65});
  const cob=std(T.cobble,0xe8e4dc,-1);
  swap(city.mats.cobble,cob);
  city.mats.cobble=cob;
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
  U.uBrick.value = T.brick; U.uPeel.value = T.render;
  U.uWallT.value = T.plaster.c; if (T.plaster.n) { U.uWallN.value = T.plaster.n; U.uWallNOn.value = 1; } U.uRoofT.value = T.roof.c; U.uFlatT.value = T.concrete.c; U.uPbr.value = 1;
  this.pbrState = 'ok';
};
