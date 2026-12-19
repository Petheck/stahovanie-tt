// =====================================================================
//  PREDNAČÍTANIE PRE PLYNULOSŤ
//  1) pri štarte: všetky shadery (aj skrytých objektov – vozidlá, efekty, výbuchy), všetky textúry
//     a geometria okolia štartu sa nahrajú do GPU; bar ukazuje skutočný priebeh (žiadne umelé čakanie)
//  2) počas hry: po každom obraze sa v rozpočte ~1,5 ms nahrá ďalšia geometria v smere jazdy
//  3) slabší počítač: po štarte sa zmerá plynulosť a pri nízkom FPS sa znížia detaily (nie rozlíšenie – 1080p ostáva)
// =====================================================================
// predpokladaný posun pohľadu za t sekúnd (v metroch mapy), najviac max; používajú ho fasády, pozemky a stromy
function viewAhead(t, max) {
  const g = typeof game !== 'undefined' && game, p = g && g.player;
  if (!p || !p.body || !g.camera || g.camera.position.y > 60) return [0, 0];
  const v = (p.inVehicle && p.inVehicle.body ? p.inVehicle.body : p.body).velocity;
  let dx = v.x * t, dz = v.z * t; const l = Math.hypot(dx, dz);
  if (l > max) { dx *= max / l; dz *= max / l; }
  return [dx, dz];
}
const PRELOAD_LAYER = 31;
{
  const GP = Game.prototype;
  // textúry materiálu (mapy aj uniformy shaderov)
  const texOf = (m, out) => {
    for (const k in m) { const t = m[k]; if (t && t.isTexture) out.add(t); }
    if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) out.add(v); else if (Array.isArray(v)) for (const t of v) if (t && t.isTexture) out.add(t); }
  };
  const tick = () => new Promise((r) => setTimeout(r, 0));
  // objekt + predkovia dočasne viditeľní, aby ich renderer spracoval; vráti funkciu na obnovu
  const effVisible = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  // hra kreslí scénu cez postprocess do textúry (bez tónovania) – shadery sa pripravia pre rovnaký cieľ
  const gameTarget = (g) => (g.composer && g.settings.post ? g.initPreloadUploader().rt : null);
  const forceVisible = (o) => { const saved = []; for (let p = o; p; p = p.parent) { saved.push([p, p.visible]); p.visible = true; } return () => { for (const [p, v] of saved) p.visible = v; }; };

  GP.preloadGPU = async function (prog) {
    const r = this.renderer, scene = this.scene, cam = this.camera, t0 = performance.now();
    const stat = this.preloadStats = { programs0: r.info.programs.length };
    // --- 1) shadery: každá vrstva scény zvlášť (priebeh v bare), všetky objekty dočasne viditeľné
    const all = []; scene.traverse((o) => all.push(o));
    const vis = all.map((o) => o.visible), cull = all.map((o) => o.frustumCulled);
    const lights = all.filter((o) => o.isLight).map((l) => [l, effVisible(l)]);
    for (const o of all) { o.visible = true; o.frustumCulled = false; }
    for (const [l, v] of lights) l.visible = v; // počet svetiel ako v hre (inak iný variant shadera)
    const groups = scene.children.slice(), prevRT = r.getRenderTarget();
    r.setRenderTarget(gameTarget(this));
    try {
      for (let k = 0; k < groups.length; k++) {
        try { if (r.compileAsync) await r.compileAsync(groups[k], cam, scene); else r.compile(groups[k], cam, scene); } catch (e) { /* jeden objekt nesmie zastaviť načítanie */ }
        await prog(0.35 * (k + 1) / groups.length, `Shadery (${r.info.programs.length})`);
      }
    } finally { r.setRenderTarget(prevRT); all.forEach((o, i) => { o.visible = vis[i]; o.frustumCulled = cull[i]; }); }
    stat.programs = r.info.programs.length; stat.shaderMs = Math.round(performance.now() - t0);
    // --- 2) textúry
    const t1 = performance.now(), texs = new Set();
    scene.traverse((o) => { const m = o.material; if (!m) return; for (const x of Array.isArray(m) ? m : [m]) texOf(x, texs); });
    let n = 0; const list = [...texs];
    for (const t of list) {
      try { if (t.image || t.isRenderTargetTexture) r.initTexture(t); } catch (e) { /* */ }
      if (++n % 12 === 0 || n === list.length) await prog(0.35 + 0.2 * n / list.length, `Textúry (${n} / ${list.length})`);
    }
    stat.textures = list.length; stat.textureMs = Math.round(performance.now() - t1);
    // --- 3) geometria okolia štartu do GPU (vykreslenie do malého cieľa, po dávkach)
    const t2 = performance.now();
    this.initPreloadUploader();
    const U = this.preUp, p = this.camera.position;
    const near = U.pending.filter((m) => U.dist2(m, p) < 700 * 700).sort((a, b) => U.dist2(a, p) - U.dist2(b, p));
    for (let k = 0; k < near.length; k += 40) {
      U.uploadBatch(near.slice(k, k + 40));
      await prog(0.55 + 0.45 * Math.min(1, (k + 40) / near.length), `Geometria okolia (${Math.min(near.length, k + 40)} / ${near.length})`);
    }
    U.pending = U.pending.filter((m) => !U.done.has(m));
    stat.meshesNear = near.length; stat.meshesLater = U.pending.length; stat.geometryMs = Math.round(performance.now() - t2);
    stat.totalMs = Math.round(performance.now() - t0);
  };

  // nahrávanie geometrie do GPU: objekt sa vykreslí do 4×4 cieľa kamerou, ktorá vidí len vrstvu PRELOAD_LAYER
  GP.initPreloadUploader = function () {
    if (this.preUp) return this.preUp;
    const r = this.renderer, scene = this.scene;
    const rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: true });
    const cam = this.camera.clone(); cam.layers.set(PRELOAD_LAYER);
    const lights = []; scene.traverse((o) => { if (o.isLight) lights.push(o); });
    const done = new WeakSet(), pending = [];
    const box = new THREE.Sphere(), wp = new THREE.Vector3();
    scene.traverse((o) => { if ((o.isMesh || o.isInstancedMesh || o.isBatchedMesh || o.isPoints || o.isLine) && !o.isSkinnedMesh) pending.push(o); });
    const U = this.preUp = {
      pending, done, rt, cam,
      dist2(m, p) { const g = m.geometry; if (g && !g.boundingSphere && g.attributes && g.attributes.position) g.computeBoundingSphere(); const c = g && g.boundingSphere ? box.copy(g.boundingSphere).applyMatrix4(m.matrixWorld).center : m.getWorldPosition(wp); return c.distanceToSquared(p); },
      uploadBatch: (list) => {
        const prevRT = r.getRenderTarget(), auto = r.autoClear, restore = [];
        // svetlá: len tie, ktoré v hre práve svietia (rovnaký počet = rovnaký shader ako pri bežnom obraze)
        for (const l of lights) { if (l.parent && effVisible(l)) l.layers.enable(PRELOAD_LAYER); else l.layers.disable(PRELOAD_LAYER); }
        for (const m of list) { if (done.has(m) || !m.parent) continue; restore.push([m, m.frustumCulled, forceVisible(m)]); m.frustumCulled = false; m.layers.enable(PRELOAD_LAYER); }
        cam.matrixWorld.copy(this.camera.matrixWorld); cam.matrixWorldInverse.copy(this.camera.matrixWorldInverse); cam.projectionMatrix.copy(this.camera.projectionMatrix);
        try { r.setRenderTarget(gameTarget(this)); r.autoClear = true; r.render(scene, cam); }
        catch (e) { /* */ }
        finally {
          r.setRenderTarget(prevRT); r.autoClear = auto;
          for (const [m, fc, back] of restore) { m.layers.disable(PRELOAD_LAYER); m.frustumCulled = fc; back(); done.add(m); }
        }
      },
    };
    return U;
  };

  // po štarte: geometria v smere jazdy sa nahrá vopred, po malých dávkach s časovým rozpočtom
  const _render = GP.render;
  GP.render = function (...a) {
    const U = this.preUp;
    if (U && U.pending.length && this.started && !this.preparingDrive) {
      const t0 = performance.now();
      this.preUpT = (this.preUpT || 0) - 1;
      if (this.preUpT <= 0) {
        this.preUpT = 15; // poradie sa prepočíta každých ~15 obrazov
        const p = this.camera.position, ah = viewAhead(4, 220), q = _preQ.set(p.x + ah[0], p.y, p.z + ah[1]);
        U.pending = U.pending.filter((m) => m.parent && !U.done.has(m));
        U.pending.sort((a, b) => U.dist2(a, q) - U.dist2(b, q));
      }
      // len geometria do 500 m od miesta, kam pohľad o chvíľu dorazí (nie celé mesto naraz – pamäť GPU)
      const p = this.camera.position, ah = viewAhead(4, 220), q = _preQ.set(p.x + ah[0], p.y, p.z + ah[1]);
      let k = 0;
      while (U.pending.length && performance.now() - t0 < 1.5 && k < 24 && U.dist2(U.pending[0], q) < 500 * 500) {
        const batch = []; while (batch.length < 6 && U.pending.length && U.dist2(U.pending[0], q) < 500 * 500) batch.push(U.pending.shift());
        k += batch.length; U.uploadBatch(batch);
      }
    }
    return _render.apply(this, a); // hlavný obraz až po nahrávaní (pri kreslení na obrazovku ho prekreslí)
  };
  const _preQ = new THREE.Vector3();

  // prednačítanie sa vloží pred prvý obraz s vozidlami a postavami (prepareDrive), priebeh 70–95 %
  const _prep = GP.prepareDrive;
  GP.prepareDrive = async function (prog) {
    await this.preloadGPU((f, label) => prog(70 + 25 * f, label));
    return _prep.call(this, (p, label) => prog(p === 95 ? 96 : p === 97 ? 98 : p, label));
  };

  // --- slabší počítač: po štarte sa meria čas obrazu, pri nízkom FPS sa postupne znížia detaily (rozlíšenie nie)
  const LEVELS = [
    null,
    { facade: 32, trees: 62, label: 'nižšie detaily fasád a stromov' },
    { facade: 22, trees: 46, bloom: false, label: 'bez žiary svetiel, menej detailov' },
  ];
  GP.adaptQuality = function (dt) {
    if (this.testMode || !this.started || this.paused) return;
    const A = this.adaptQ ||= { t: 0, n: 0, sum: 0, level: 0, wait: 3 };
    if (A.wait > 0) { A.wait -= dt; return; } // prvé sekundy po štarte sa nerátajú
    A.t += dt; A.n++; A.sum += dt;
    if (A.t < 5) return;
    const avg = A.sum / A.n; A.t = A.n = A.sum = 0;
    if (avg > 1 / 40 && A.level < LEVELS.length - 1) {
      const L = LEVELS[++A.level];
      if (this.facade) { this.facade.R = L.facade; this.facade.dirty = true; }
      if (this.plots && this.plots.veg) { this.plots.veg.R = L.trees; this.plots.veg.last.set(1e9, 1e9); }
      if (L.bloom === false && this.bloomPass) this.bloomPass.enabled = false;
      if (this.hud && this.hud.message) this.hud.message('Grafika: ' + L.label + ' (pre plynulosť)', 3);
      A.wait = 4;
    }
  };
  const _frame = GP.frame;
  GP.frame = function (dt) { const r = _frame.call(this, dt); this.adaptQuality(dt); return r; };
}
