
// =====================================================================
//  ČAS DŇA (dráha slnka nad Piešťanmi, svitanie/západ, mesiac)
//  a POČASIE (jasno, polooblačno, zamračené, dážď, hmla; mokré cesty, vietor)
// =====================================================================
const WEATHER = {
  clear: { name: 'Jasno', cloud: 0.0, rain: 0, fog: 1.0, wind: 0.25 },
  partly: { name: 'Polooblačno', cloud: 0.35, rain: 0, fog: 0.95, wind: 0.45 },
  overcast: { name: 'Zamračené', cloud: 0.85, rain: 0, fog: 0.7, wind: 0.7 },
  rain: { name: 'Dážď', cloud: 1.0, rain: 1, fog: 0.45, wind: 1.0 },
  fog: { name: 'Hmla', cloud: 0.75, rain: 0, fog: 0.08, wind: 0.1 },
};
const PAL = {
  night: { top: new THREE.Color(0x040915), hor: new THREE.Color(0x18223a), bot: new THREE.Color(0x0a0d14), hemiC: new THREE.Color(0x506392), hemiG: new THREE.Color(0x221f1c) },
  sunset: { top: new THREE.Color(0x35558f), hor: new THREE.Color(0xf0a066), bot: new THREE.Color(0x5a4a48) },
  grey: { top: new THREE.Color(0x7d878f), hor: new THREE.Color(0xb3b9bd), bot: new THREE.Color(0x8a8f8f) },
};
const _cA = new THREE.Color(), _cB = new THREE.Color();
Game.prototype.initWeather = function () {
  const w = this.world;
  this._day = { top: SKY_TOP.clone(), hor: SKY_HORIZON.clone(), bot: SKY_BOTTOM.clone(), hemi: w.hemi.intensity, hemiC: w.hemi.color.clone(), hemiG: w.hemi.groundColor.clone(), sun: w.sun.intensity, sunC: w.sun.color.clone(), exp: this.renderer.toneMappingExposure, env: this.scene.environment, cloud: w.clouds ? w.clouds.material.color.clone() : null };
  this.wx = { cloud: 0, rain: 0, fog: 1, wind: 0.3, wet: 0 };
  this.weather = this.settings.weather || 'clear';
  this.timeH = this.settings.timeH ?? (this.settings.night ? 22.5 : 13);
  this.timeFlow = !!this.settings.timeFlow;
  // dážď: čiary padajúce okolo kamery (animácia v shaderi)
  const N = 2600, pos = [], seed = [];
  for (let i = 0; i < N; i++) { const x = (Math.random() - 0.5) * 70, z = (Math.random() - 0.5) * 70, y = Math.random(); pos.push(x, 0, z, x, 0, z); seed.push(y, 0, y, 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 2));
  const mat = new THREE.LineBasicMaterial({ color: 0xb8c6d2, transparent: true, opacity: 0.5, depthWrite: false, fog: false });
  this.rainU = { uT: { value: 0 }, uA: { value: 0 } };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = this.rainU.uT; sh.uniforms.uA = this.rainU.uA;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 seed; uniform float uT; uniform float uA;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n float yy = mod(seed.x * 40.0 - uT * 14.0, 40.0) - 12.0; transformed.y = yy + seed.y * 0.55; transformed.x += seed.y * 0.06; if (uA < 0.01) transformed = vec3(0.0, -1000.0, 0.0);');
  };
  this.rainMesh = new THREE.LineSegments(g, mat); this.rainMesh.frustumCulled = false; this.rainMesh.visible = false; this.scene.add(this.rainMesh);
  this.setWeather(this.weather, true, true);
  this.setTime(this.timeH, true);
};
// výška a azimut slnka (zjednodušený letný deň: východ ~5:30, západ ~20:30)
function sunPos(h) {
  const t = (h - 5.5) / 15;
  const elev = t >= 0 && t <= 1 ? 62 * Math.sin(Math.PI * t) : -18 * Math.sin(Math.PI * Math.min(1, Math.abs(t < 0 ? t : t - 1) * 1.6));
  const az = 55 + 250 * clamp(t, -0.15, 1.15); // od severovýchodu cez juh na severozápad
  return { elev, az };
}
Game.prototype.setTime = function (h, silent) {
  h = ((h % 24) + 24) % 24; this.timeH = h; this.settings.timeH = h;
  const w = this.world, d = this._day, wx = this.wx;
  const { elev, az } = sunPos(h);
  // smer slnka: reálne (východ, sever, hore) → herné osi (sever = otočená os x)
  const moon = elev < -4;
  const e = (moon ? 32 : Math.max(elev, 2)) * DEG, a = (moon ? az + 180 : az) * DEG;
  const E = Math.cos(e) * Math.sin(a), Nn = Math.cos(e) * Math.cos(a), U = Math.sin(e), phi = PDATA.geo.phi;
  SUN_DIR.set(E * Math.cos(phi) - Nn * Math.sin(phi), U, -(E * Math.sin(phi) + Nn * Math.cos(phi))).normalize();
  const dayK = smoothstep01(-7, 6, elev), setK = smoothstep01(-7, 1, elev) * (1 - smoothstep01(5, 18, elev)), c = wx.cloud;
  // obloha
  SKY_TOP.copy(PAL.night.top).lerp(d.top, dayK).lerp(PAL.sunset.top, setK * 0.6 * (1 - c)).lerp(PAL.grey.top, c * dayK * 0.85);
  SKY_HORIZON.copy(PAL.night.hor).lerp(d.hor, dayK).lerp(PAL.sunset.hor, setK * 0.85 * (1 - c * 0.7)).lerp(PAL.grey.hor, c * dayK * 0.8);
  SKY_BOTTOM.copy(PAL.night.bot).lerp(d.bot, dayK).lerp(PAL.sunset.bot, setK * 0.5).lerp(PAL.grey.bot, c * dayK * 0.6);
  // svetlá
  w.hemi.intensity = lerp(1.25, d.hemi * (1 + c * 0.55), dayK);
  w.hemi.color.copy(PAL.night.hemiC).lerp(d.hemiC, dayK); w.hemi.groundColor.copy(PAL.night.hemiG).lerp(d.hemiG, dayK);
  const sunK = smoothstep01(-1, 10, elev);
  w.sun.intensity = moon ? 0.42 * (1 - c * 0.7) : d.sun * sunK * (1 - c * 0.78);
  _cA.setHex(0xffb878); w.sun.color.copy(moon ? _cB.setHex(0x98aef0) : _cA.lerp(d.sunC, smoothstep01(3, 28, elev)));
  this.renderer.toneMappingExposure = lerp(1.05, d.exp, dayK);
  const env = dayK > 0.35; if (env !== this._envOn) { this.scene.environment = env ? d.env : null; this._envOn = env; }
  if (w.clouds && d.cloud) { w.clouds.material.color.setHex(0x283040).lerp(d.cloud, dayK).lerp(_cA.setHex(0x9aa1a7), c * 0.6 * dayK); }
  this.scene.fog.color.copy(SKY_HORIZON); if (this.scene.background && this.scene.background.isColor) this.scene.background.copy(SKY_HORIZON);
  CITY_UNI.uNight.value = 1 - dayK;
  const su = w.sky.material.uniforms; su.uSunVis.value = 1 - c * 0.97; su.uMoon.value = moon ? 1 : 0;
  const night = dayK < 0.4;
  if (night !== this.night) { this.night = night; this.settings.night = night; this.ensureLights(); if (!night) { for (const l of this.lampLights) l.intensity = 0; this.headL.intensity = 0; } this.lifeT = 0; }
  if (this.stars) { this.stars.visible = dayK < 0.35 && c < 0.8; this.stars.material.opacity = 0.85 * (1 - dayK / 0.35); }
  const ts = document.getElementById('setTime'); if (ts && !silent) ts.value = String(h);
  const tl = document.getElementById('timeLbl'); if (tl) tl.textContent = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
};
function smoothstep01(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
Game.prototype.setNight = function (on, silent) {
  this.setTime(on ? 22.5 : 13);
  const cb = document.getElementById('setNight'); if (cb) cb.checked = on;
  if (!silent) this.hud.message(on ? 'Noc – mesto osvetľujú lampy · <b>L</b> baterka' : 'Deň', 2);
};
Game.prototype.setWeather = function (kind, silent, instant) {
  if (!WEATHER[kind]) kind = 'clear';
  this.weather = kind; this.settings.weather = kind; this.settings.save();
  const t = WEATHER[kind]; this.wxTarget = t;
  if (instant) { Object.assign(this.wx, { cloud: t.cloud, rain: t.rain, fog: t.fog, wind: t.wind, wet: t.rain }); }
  const sel = document.getElementById('setWeather'); if (sel) sel.value = kind;
  if (!silent) this.hud.message('Počasie: ' + t.name, 2);
};
Game.prototype.weatherTick = function (dt) {
  if (!this.wx) return;
  const wx = this.wx, t = this.wxTarget || WEATHER.clear, k = Math.min(1, dt / 12);
  wx.cloud = lerp(wx.cloud, t.cloud, k); wx.rain = lerp(wx.rain, t.rain, Math.min(1, dt / 6)); wx.fog = lerp(wx.fog, t.fog, k); wx.wind = lerp(wx.wind, t.wind, k);
  // vozovka zmokne počas dažďa (~25 s), schne pomaly (~2 min)
  wx.wet = wx.rain > 0.2 ? Math.min(1, wx.wet + dt / 25) : Math.max(0, wx.wet - dt / 120);
  CITY_UNI.uWet.value = wx.wet; CITY_UNI.uTime.value = this.time; CITY_UNI.uWind.value = wx.wind * (0.8 + 0.4 * Math.sin(this.time * 0.37));
  this.fogMul = wx.fog;
  { const su = this.world.sky.material.uniforms; su.uFogK.value = Math.pow(clamp((1 - wx.fog) / 0.92, 0, 1), 1.5) * 0.95; }
  // chodníky a betón mokré = lesklejšie
  const cm = this.city && this.city.mats;
  if (cm) for (const m of [cm.walk, cm.cobble, cm.path, MAT.asphalt, MAT.asphaltS, MAT.concrete, MAT.concreteS]) if (m && m.roughness !== undefined) m.roughness = 1 - wx.wet * 0.55;
  // dážď okolo kamery
  this.rainU.uT.value = this.time; this.rainU.uA.value = wx.rain;
  this.rainMesh.visible = wx.rain > 0.02; this.rainMesh.position.copy(this.camera.position); this.rainMesh.material.opacity = 0.45 * wx.rain;
  // zvuk dažďa
  const A = this.audio;
  if (A.ctx && wx.rain > 0.02 && !this.rainSnd) {
    const src = A.ctx.createBufferSource(); src.buffer = A.noise; src.loop = true;
    const bp = A.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.5;
    const g = A.ctx.createGain(); g.gain.value = 0; src.connect(bp); bp.connect(g); g.connect(A.master); src.start();
    this.rainSnd = { src, g };
  }
  if (this.rainSnd) this.rainSnd.g.gain.value = 0.22 * wx.rain * (this.paused ? 0 : 1);
  // plynúci čas: 1 herná hodina = 2 minúty
  this.wxT = (this.wxT || 0) - dt;
  if (this.timeFlow) this.timeH = (this.timeH + dt / 120) % 24;
  if (this.wxT <= 0) { this.wxT = this.timeFlow ? 0.5 : 2.5; this.setTime(this.timeH, true); } // bez plynutia času stačí zriedka (zmena počasia je pomalá)
};
