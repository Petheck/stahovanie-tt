
// =====================================================================
//  PROCEDURÁLNE TEXTÚRY A MATERIÁLY
// =====================================================================
function canvasTex(size, draw, opts = {}) {
  const c = document.createElement('canvas');
  c.width = size; c.height = opts.h || size;
  const g = c.getContext('2d');
  draw(g, size, c.height);
  const t = new THREE.CanvasTexture(c);
  if (!opts.data) t.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat !== false) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 8;
  return t;
}
function noiseFill(g, w, h, base, amp, count, sizeMin = 1, sizeMax = 2) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < count; i++) {
    const v = (Math.random() - 0.5) * amp;
    g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
    const s = rand(sizeMin, sizeMax);
    g.fillRect(Math.random() * w, Math.random() * h, s, s);
  }
}

const TEX = {};
const MAT = {};
function buildMaterials() {
  // tráva: viac odtieňov, suchšie fľaky, ďatelina a stebla (opakuje sa bez švov)
  TEX.grass = canvasTex(512, (g, s) => {
    const id = g.createImageData(s, s), D = id.data;
    const N = (f) => { const a = new Float32Array(f * f); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return (x, y) => { const fx = x * f / s, fy = y * f / s, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const v = (xx, yy) => a[((yy % f + f) % f) * f + ((xx % f + f) % f)]; return (v(x0, y0) * (1 - sx) + v(x0 + 1, y0) * sx) * (1 - sy) + (v(x0, y0 + 1) * (1 - sx) + v(x0 + 1, y0 + 1) * sx) * sy; }; };
    const n1 = N(4), n2 = N(16), n3 = N(64);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const dry = Math.max(0, n1(x, y) - 0.55) * 2.2, v = n2(x, y) * 0.6 + n3(x, y) * 0.4, r = Math.random();
      let R = 78 + v * 40 + dry * 70, G = 112 + v * 46 + dry * 40, B = 46 + v * 18 + dry * 22;
      const k = 0.78 + r * 0.42; R *= k; G *= k; B *= k;
      const o = (y * s + x) * 4; D[o] = R; D[o + 1] = G; D[o + 2] = B; D[o + 3] = 255;
    }
    g.putImageData(id, 0, 0);
    for (let i = 0; i < 9000; i++) {
      const x = Math.random() * s, y = Math.random() * s, l = 3 + Math.random() * 7, a = -Math.PI / 2 + (Math.random() - 0.5) * 0.9, t = Math.random();
      g.strokeStyle = t < 0.4 ? 'rgba(40,66,22,0.5)' : t < 0.8 ? 'rgba(120,160,70,0.45)' : 'rgba(170,170,90,0.4)';
      g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    for (let i = 0; i < 260; i++) { const x = Math.random() * s, y = Math.random() * s; g.fillStyle = 'rgba(52,92,36,0.55)'; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + Math.cos(k * 2.1) * 2.2, y + Math.sin(k * 2.1) * 2.2, 2.1, 0, 7); g.fill(); } }
    for (let i = 0; i < 40; i++) { const x = Math.random() * s, y = Math.random() * s; g.fillStyle = Math.random() < 0.5 ? 'rgba(245,245,235,0.9)' : 'rgba(235,205,60,0.9)'; g.beginPath(); g.arc(x, y, 1.3, 0, 7); g.fill(); }
  });
  TEX.concrete = canvasTex(512, (g, s) => {
    noiseFill(g, s, s, '#8f8d86', 0.12, 30000, 1, 2);
    for (let i = 0; i < 18; i++) {
      const x = Math.random() * s, y = Math.random() * s, r = rand(10, 60);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(60,55,45,${rand(0.05, 0.16)})`); gr.addColorStop(1, 'rgba(60,55,45,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = 'rgba(40,40,40,0.45)'; g.lineWidth = 2;
    g.strokeRect(1, 1, s - 2, s - 2);
    g.strokeStyle = 'rgba(40,40,40,0.18)'; g.lineWidth = 1;
    for (let i = 0; i < 6; i++) { g.beginPath(); let x = Math.random() * s, y = Math.random() * s; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rand(-25, 25); y += rand(-25, 25); g.lineTo(x, y); } g.stroke(); }
  });
  TEX.asphalt = canvasTex(256, (g, s) => {
    noiseFill(g, s, s, '#45464a', 0.25, 14000, 1, 2);
    for (let i = 0; i < 8; i++) { const x = Math.random() * s, y = Math.random() * s, r = rand(10, 40); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(20,20,20,0.2)'); gr.addColorStop(1, 'rgba(20,20,20,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  });
  TEX.corrugated = canvasTex(256, (g, s) => {
    for (let x = 0; x < s; x++) { const v = 0.5 + 0.5 * Math.sin(x / s * Math.PI * 32); const c = Math.floor(118 + v * 50); g.fillStyle = `rgb(${c},${c + 6},${c + 2})`; g.fillRect(x, 0, 1, s); }
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(90,60,30,${Math.random() * 0.12})`; g.fillRect(Math.random() * s, Math.random() * s, 2, rand(2, 10)); }
  });
  const camo = (cols) => canvasTex(512, (g, s) => {
    g.fillStyle = cols[0]; g.fillRect(0, 0, s, s);
    for (let k = 1; k < cols.length; k++) {
      g.fillStyle = cols[k];
      for (let i = 0; i < 26; i++) {
        const x = Math.random() * s, y = Math.random() * s;
        const pts = [];
        for (let a = 0; a < Math.PI * 2; a += 0.5) { const r = rand(18, 48); pts.push([Math.cos(a) * r * 1.6, Math.sin(a) * r]); }
        // kreslenie aj posunuté o rozmer textúry – bezšvové opakovanie
        for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) {
          g.beginPath();
          for (const p of pts) g.lineTo(x + ox + p[0], y + oy + p[1]);
          g.closePath(); g.fill();
        }
      }
    }
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; g.fillRect(Math.random() * s, Math.random() * s, 2, 2); }
  });
  TEX.camoGreen = camo(['#5d6b3a', '#3d4a26', '#7b7350', '#2a2f1e']);
  TEX.camoGrey = camo(['#8a929a', '#6f7880', '#9ea6ad']);
  TEX.camoHeli = camo(['#4f5a35', '#3a4428', '#5f6440']);
  TEX.camoTan = camo(['#8c7a52', '#6b5a3a', '#a08d62']);
  TEX.track = canvasTex(64, (g, s) => {
    g.fillStyle = '#2b2b2b'; g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 16) { g.fillStyle = '#4a4a48'; g.fillRect(0, y, s, 10); g.fillStyle = '#1a1a1a'; g.fillRect(s * 0.45, y, s * 0.1, 10); }
  });
  TEX.sandbag = canvasTex(128, (g, s) => {
    noiseFill(g, s, s, '#a8956a', 0.18, 3000, 1, 2);
    g.strokeStyle = 'rgba(70,55,30,0.6)'; g.lineWidth = 2;
    for (let y = 0; y < s; y += 32) { g.beginPath(); g.moveTo(0, y + 1); g.lineTo(s, y + 1); g.stroke(); }
  });
  TEX.wall = canvasTex(256, (g, s) => {
    noiseFill(g, s, s, '#b9b29c', 0.1, 9000, 1, 2);
    g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, s - 30, s, 30);
  });
  TEX.windows = canvasTex(256, (g, s) => {
    noiseFill(g, s, s, '#c4bca3', 0.08, 6000, 1, 2);
    for (let x = 0; x < 4; x++) for (let y = 0; y < 2; y++) {
      g.fillStyle = '#2b3a46'; g.fillRect(x * 64 + 14, y * 128 + 34, 36, 54);
      g.fillStyle = 'rgba(180,210,230,0.25)'; g.fillRect(x * 64 + 14, y * 128 + 34, 36, 12);
      g.strokeStyle = '#e8e2d0'; g.lineWidth = 3; g.strokeRect(x * 64 + 14, y * 128 + 34, 36, 54);
    }
  });
  TEX.fence = canvasTex(128, (g, s) => {
    g.clearRect(0, 0, s, s);
    g.strokeStyle = 'rgba(170,175,170,1)'; g.lineWidth = 2;
    for (let i = -s; i < s * 2; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + s, s); g.stroke(); g.beginPath(); g.moveTo(i + s, 0); g.lineTo(i, s); g.stroke(); }
  });
  TEX.hpad = canvasTex(512, (g, s) => {
    g.fillStyle = '#3d4044'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 8000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; g.fillRect(Math.random() * s, Math.random() * s, 2, 2); }
    g.strokeStyle = '#e8e8e0'; g.lineWidth = 18; g.beginPath(); g.arc(s / 2, s / 2, s * 0.4, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#e8e8e0';
    g.fillRect(s * 0.33, s * 0.27, s * 0.08, s * 0.46); g.fillRect(s * 0.59, s * 0.27, s * 0.08, s * 0.46); g.fillRect(s * 0.33, s * 0.46, s * 0.34, s * 0.08);
    g.strokeStyle = '#d9b41f'; g.lineWidth = 8; g.strokeRect(8, 8, s - 16, s - 16);
  }, { repeat: false });
  TEX.numbers = {};
  for (const n of ['09', '27']) {
    TEX.numbers[n] = canvasTex(256, (g, s) => {
      g.clearRect(0, 0, s, s * 2);
      g.fillStyle = '#f2f2ec'; g.font = 'bold 230px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.save(); g.translate(s / 2, s); g.scale(0.7, 2.0); g.fillText(n, 0, 0); g.restore();
    }, { repeat: false, h: 512 });
  }
  TEX.flag = canvasTex(256, (g, s) => {
    g.fillStyle = '#2f4f2f'; g.fillRect(0, 0, s, s / 2);
    g.fillStyle = '#c9a227'; g.fillRect(0, s / 6, s, s / 6);
    g.fillStyle = '#1b2a1b'; g.beginPath(); g.moveTo(0, 0); g.lineTo(s * 0.35, s / 4); g.lineTo(0, s / 2); g.fill();
    g.fillStyle = '#f2f2ec'; g.font = 'bold 40px Arial'; g.fillText('★', 14, s / 4 + 14);
  }, { repeat: false, h: 128 });

  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85, metalness: 0.05 }, o));
  MAT.grass = std({ map: TEX.grass, roughness: 0.95 });
  MAT.concrete = std({ map: TEX.concrete, roughness: 0.9 });
  MAT.asphalt = std({ map: TEX.asphalt, roughness: 0.95 });
  MAT.corrugated = std({ map: TEX.corrugated, roughness: 0.6, metalness: 0.35, flatShading: true });
  MAT.metal = std({ color: 0x8a8f8c, roughness: 0.5, metalness: 0.5, flatShading: true });
  MAT.metalDark = std({ color: 0x3c403c, roughness: 0.55, metalness: 0.5, flatShading: true });
  MAT.wall = std({ map: TEX.wall, flatShading: true });
  MAT.windows = std({ map: TEX.windows, flatShading: true });
  MAT.white = std({ color: 0xf0f0ea, roughness: 0.7 });
  MAT.yellow = std({ color: 0xd9b41f, roughness: 0.7 });
  MAT.red = std({ color: 0xb02a22, roughness: 0.6, flatShading: true });
  MAT.redWhite = std({ color: 0xc84030, roughness: 0.6 });
  MAT.glass = std({ color: 0x8ab4c8, roughness: 0.1, metalness: 0.6, transparent: true, opacity: 0.55 });
  MAT.glassDark = std({ color: 0x1d2b33, roughness: 0.15, metalness: 0.7 });
  MAT.olive = std({ color: 0x55603a, flatShading: true });
  MAT.oliveDark = std({ color: 0x343b25, flatShading: true });
  MAT.wood = std({ color: 0x7a5a38, flatShading: true });
  MAT.sandbag = std({ map: TEX.sandbag, flatShading: true });
  MAT.rubber = std({ color: 0x1c1c1c, roughness: 0.9, flatShading: true });
  MAT.rock = std({ color: 0xffffff, flatShading: true, roughness: 0.95 });
  MAT.bush = std({ color: 0xffffff, flatShading: true, roughness: 0.95 });
  MAT.camoGreen = std({ map: TEX.camoGreen, flatShading: true, roughness: 0.8 });
  MAT.camoGrey = std({ map: TEX.camoGrey, flatShading: true, roughness: 0.55, metalness: 0.3 });
  MAT.camoHeli = std({ map: TEX.camoHeli, flatShading: true, roughness: 0.75 });
  MAT.camoTan = std({ map: TEX.camoTan, flatShading: true, roughness: 0.8 });
  MAT.enemyGrey = std({ color: 0x4a4f55, flatShading: true, roughness: 0.6, metalness: 0.3 });
  MAT.fence = std({ map: TEX.fence, transparent: false, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.5 });
  MAT.hpad = std({ map: TEX.hpad, roughness: 0.9 });
  MAT.paintLine = std({ color: 0xf0f0e8, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  MAT.paintYellowLine = std({ color: 0xe0b520, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  MAT.lightWhite = new THREE.MeshBasicMaterial({ color: 0xfff6d8 });
  MAT.lightRed = new THREE.MeshBasicMaterial({ color: 0xff3020 });
  MAT.lightGreen = new THREE.MeshBasicMaterial({ color: 0x30ff60 });
  MAT.lightBlue = new THREE.MeshBasicMaterial({ color: 0x3080ff });
  MAT.wreck = std({ color: 0x151412, roughness: 1, metalness: 0, flatShading: true });
  MAT.flag = std({ map: TEX.flag, side: THREE.DoubleSide, roughness: 0.9 });
  MAT.skin = std({ color: 0xc89878, flatShading: true });
  MAT.uniform = std({ map: TEX.camoGreen, flatShading: true });
  MAT.uniformEnemy = std({ map: TEX.camoTan, flatShading: true });
  MAT.helmet = std({ color: 0x3f4a2c, flatShading: true });
  MAT.helmetEnemy = std({ color: 0x6b5a3a, flatShading: true });
  MAT.boots = std({ color: 0x2a2520, flatShading: true });
  MAT.gun = std({ color: 0x222324, roughness: 0.4, metalness: 0.6, flatShading: true });
  MAT.trackL = std({ map: TEX.track, roughness: 0.9, metalness: 0.2 });
  MAT.trackR = std({ map: TEX.track.clone(), roughness: 0.9, metalness: 0.2 });
  MAT.trackR.map.needsUpdate = true;
  MAT.canopy = std({ color: 0x6e8fa6, roughness: 0.05, metalness: 0.8, transparent: true, opacity: 0.6 });
  MAT.rotorBlur = new THREE.MeshBasicMaterial({ color: 0x202020, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide });
  MAT.chute = std({ color: 0x9aa070, side: THREE.DoubleSide, flatShading: true });
  MAT.cable = new THREE.LineBasicMaterial({ color: 0x111111 });
}

// =====================================================================
//  OBLOHA, SVETLO, ZEM, DEKORÁCIE, OBLAKY – nekonečný svet
// =====================================================================
const SKY_TOP = new THREE.Color(0x3a74c0), SKY_HORIZON = new THREE.Color(0xbcd3e2), SKY_BOTTOM = new THREE.Color(0x9fb0ae);
const SUN_DIR = new THREE.Vector3(-0.62, 0.68, -0.3).normalize(); // slnko od juhu (herné -x = skutočný juh)

class World {
  constructor(scene, physics) {
    this.scene = scene; this.physics = physics;
    this.origin = new THREE.Vector2(0, 0); // absolútna poloha lokálneho bodu (0,0)
    this.chunkSize = 120; this.chunkRadius = 4;
    this.curChunk = { x: 1e9, z: 1e9 };
    this._buildSky();
    this._buildLights();
    this._buildGround();
    this._buildDecor();
    this._buildClouds();
  }
  absX(x) { return x + this.origin.x; }
  absZ(z) { return z + this.origin.y; }
  localX(ax) { return ax - this.origin.x; }
  localZ(az) { return az - this.origin.y; }

  _buildSky() {
    const geo = new THREE.SphereGeometry(4500, 32, 16);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uSkyTime: CITY_UNI.uTime, top: { value: SKY_TOP }, horizon: { value: SKY_HORIZON }, bottom: { value: SKY_BOTTOM }, sunDir: { value: SUN_DIR }, uSunVis: { value: 1 }, uMoon: { value: 0 }, uFogK: { value: 0 } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
      fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; uniform vec3 sunDir; uniform float uSunVis; uniform float uMoon; uniform float uFogK; uniform float uSkyTime; varying vec3 vDir;
        float hashCloud(vec2 p) {
          vec3 a = fract(p.xyx * .1031);
          a += dot(a, a.yzx + 33.33);
          return fract((a.x + a.y) * a.z);
        }
        float cloud(vec2 p) {
          vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(hashCloud(i),hashCloud(i+vec2(1,0)),f.x),
                     mix(hashCloud(i+vec2(0,1)),hashCloud(i+vec2(1,1)),f.x),f.y);
        }
        void main(){
          float h = vDir.y;
          vec3 col = h > 0.0 ? mix(horizon, top, pow(clamp(h,0.0,1.0), 0.55)) : mix(horizon, bottom, clamp(-h*6.0,0.0,1.0));
          float s = max(dot(normalize(vDir), sunDir), 0.0);
          col += vec3(1.0,0.85,0.6) * pow(s, 9.0) * 0.35 * uSunVis * (1.0 - uMoon);
          col += mix(vec3(1.0,0.95,0.85) * pow(s, 800.0) * 3.0, vec3(0.85,0.9,1.0) * smoothstep(0.99985, 0.9999, s) * 1.6 + vec3(0.2, 0.25, 0.35) * pow(s, 60.0) * 0.4, uMoon) * uSunVis;
          if(h>0.0 && uMoon>.5){
            vec2 p = vDir.xz / (h+.11) * 1.65 + vec2(uSkyTime*.008,0.);
            float vapour = cloud(p)*.54 + cloud(p*2.15)*.27 + cloud(p*4.5)*.135 + cloud(p*9.)*.055;
            float cover = smoothstep(.49,.81,vapour+.32*(1.-uSunVis))*smoothstep(.0,.08,h);
            col = mix(col, vec3(.034,.046,.078)+vec3(.11,.14,.21)*pow(s,14.),cover*.76);
            col += vec3(.052,.021,.011)*exp(-h*12.)*(.45+.55*cloud(vDir.xz*4.));
          }
          col = mix(col, horizon, uFogK);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.BackSide, depthWrite: false, fog: false
    });
    this.sky = new THREE.Mesh(geo, mat);
    this.sky.renderOrder = -10; this.sky.frustumCulled = false;
    this.scene.add(this.sky);
    this.scene.fog = new THREE.Fog(SKY_HORIZON.clone(), 500, 2600);
    // environment mapa (odrazy kovov a nepriame svetlo) – vygenerovaná z procedurálnej oblohy
    try {
      const envScene = new THREE.Scene();
      const envMat = new THREE.ShaderMaterial({
        uniforms: { uSkyTime: CITY_UNI.uTime, top: { value: SKY_TOP }, horizon: { value: SKY_HORIZON }, ground: { value: new THREE.Color(0x4a5232) }, sunDir: { value: SUN_DIR } },
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 ground; uniform vec3 sunDir; varying vec3 vDir;
          void main(){ float h = vDir.y; vec3 col = h > 0.0 ? mix(horizon, top, pow(h, 0.55)) : mix(horizon * 0.8, ground, clamp(-h * 4.0, 0.0, 1.0));
            col += vec3(1.0, 0.9, 0.75) * pow(max(dot(vDir, sunDir), 0.0), 60.0) * 4.0;
            gl_FragColor = vec4(col, 1.0); }`,
        side: THREE.BackSide, depthWrite: false
      });
      envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), envMat));
      const pmrem = new THREE.PMREMGenerator(game.renderer);
      this.envMap = pmrem.fromScene(envScene, 0.02).texture;
      this.scene.environment = this.envMap;
      pmrem.dispose();
    } catch (e) { console.warn('Environment mapa sa nevytvorila', e); }
    this.scene.background = SKY_HORIZON.clone();
  }
  _buildLights() {
    this.hemi = new THREE.HemisphereLight(0xc4dcff, 0x5b5639, this.envMap ? 0.55 : 1.15);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff0d8, 2.7);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun); this.scene.add(this.sun.target);
    this.shadowExtent = 70;
    this.setShadowQuality(game.settings.shadows);
  }
  setShadowQuality(q) {
    const sizes = [0, 1024, 2048, 4096];
    if (q === 0) { this.sun.castShadow = false; return; }
    this.sun.castShadow = true;
    const ext = q === 1 ? 80 : q === 2 ? 150 : 240;
    this.shadowExtent = ext;
    const cam = this.sun.shadow.camera;
    cam.left = -ext; cam.right = ext; cam.top = ext; cam.bottom = -ext; cam.near = 1; cam.far = 700;
    cam.updateProjectionMatrix();
    this.sun.shadow.mapSize.set(sizes[q], sizes[q]);
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
  }
  _buildGround() {
    this.groundSize = 24000; this.texPeriod = 24;
    // jemná mriežka: obrovské trojuholníky majú pri pohľade nízko nad zemou nepresnú hĺbku a zem by „prerazila“ asfalt
    const geo = new THREE.PlaneGeometry(this.groundSize, this.groundSize, 128, 128);
    geo.rotateX(-Math.PI / 2);
    const tex = TEX.grass;
    tex.repeat.set(this.groundSize / this.texPeriod, this.groundSize / this.texPeriod);
    if (MAT.grass.normalMap) MAT.grass.normalMap.repeat.copy(tex.repeat);
    const mat = MAT.grass;
    mat.polygonOffset = true; mat.polygonOffsetFactor = 2; mat.polygonOffsetUnits = 4; // zem vždy pod cestami a plochami
    this.groundUniforms = { uOrigin: { value: this.origin } };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uOrigin = this.groundUniforms.uOrigin;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vAbs;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvAbs = (modelMatrix * vec4(transformed,1.0)).xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vAbs; uniform vec2 uOrigin;
        float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
        float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec2 ap = vAbs + uOrigin;
          float n1 = vn(ap*0.0035) * 0.6 + vn(ap*0.011) * 0.3 + vn(ap*0.05)*0.1;
          float dry = smoothstep(0.45, 0.75, vn(ap*0.0019 + 7.3));
          diffuseColor.rgb *= mix(0.78, 1.14, n1);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.28,1.12,0.72), dry*0.55);`);
    };
    this.ground = new THREE.Mesh(geo, mat);
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);
    // fyzikálna zem – nekonečná rovina
    const body = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: game.pmat.ground, collisionFilterGroup: CG.GROUND, collisionFilterMask: MASK_ALL });
    body.addShape(new CANNON.Plane());
    body.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    body.userData = { kind: 'ground' };
    this.physics.addBody(body);
    this.groundBody = body;
  }
  _buildClouds() {
    const puff = new THREE.IcosahedronGeometry(1, 1);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x8a9aa8, roughness: 1, flatShading: true });
    this.cloudCount = 22; this.puffsPer = 7;
    this.clouds = new THREE.InstancedMesh(puff, mat, this.cloudCount * this.puffsPer);
    this.clouds.frustumCulled = false;
    this.cloudData = [];
    this.cloudSpan = 9000;
    for (let i = 0; i < this.cloudCount; i++) {
      const c = { ax: rand(-4500, 4500), az: rand(-4500, 4500), y: rand(650, 1100), puffs: [] };
      const size = rand(40, 110);
      for (let k = 0; k < this.puffsPer; k++) c.puffs.push({ x: rand(-1.4, 1.4) * size, y: rand(-0.15, 0.3) * size, z: rand(-0.8, 0.8) * size, s: size * rand(0.35, 0.7) });
      this.cloudData.push(c);
    }
    this.scene.add(this.clouds);
  }
  _updateClouds(camPos, dt) {
    const m = _m1, p = _v1, s = _v2;
    let idx = 0;
    const span = this.cloudSpan;
    const cax = this.absX(camPos.x), caz = this.absZ(camPos.z);
    for (const c of this.cloudData) {
      c.ax += 4 * dt; c.az += 1.5 * dt; // vietor
      // zabalenie okolo kamery (toroidný priestor)
      c.ax = cax + ((((c.ax - cax) + span / 2) % span) + span) % span - span / 2;
      c.az = caz + ((((c.az - caz) + span / 2) % span) + span) % span - span / 2;
      for (const pf of c.puffs) {
        p.set(this.localX(c.ax) + pf.x, c.y + pf.y, this.localZ(c.az) + pf.z);
        s.set(pf.s, pf.s * 0.55, pf.s);
        m.compose(p, _q1.identity(), s);
        this.clouds.setMatrixAt(idx++, m);
      }
    }
    this.clouds.instanceMatrix.needsUpdate = true;
  }
  update(focus, camPos, dt) {
    // zem sa posúva s hráčom, UV zarovnané na absolútnu mriežku
    const P = this.texPeriod;
    const sx = Math.round(this.absX(camPos.x) / P) * P, sz = Math.round(this.absZ(camPos.z) / P) * P;
    this.ground.position.set(this.localX(sx), 0, this.localZ(sz));
    this.sky.position.copy(camPos);
    // hmla sa vo výške rozostupuje (z lietadla je vidieť ďalej)
    { const hy = clamp(camPos.y, 0, 3000), f = this.scene.fog, fm = game.fogMul || 1; const low = 1 - smoothstep01(12, 150, hy); f.near = (500 - 476 * low + hy * .8) * fm * fm; f.far = (2600 - 1880 * low + hy * 2.2) * fm; }
    // dekorácie – chunky okolo hráča
    const cx = Math.floor(this.absX(focus.x) / this.chunkSize), cz = Math.floor(this.absZ(focus.z) / this.chunkSize);
    if (cx !== this.curChunk.x || cz !== this.curChunk.z) { this.curChunk.x = cx; this.curChunk.z = cz; this._rebuildDecor(cx, cz); }
    this.rockAssignTimer -= dt;
    if (this.rockAssignTimer <= 0) { this.rockAssignTimer = 1.0; this._assignRockBodies(focus); }
    this._updateClouds(camPos, dt);
    // tieňová kamera nasleduje hráča, prichytená na texely (bez blikania)
    if (this.sun.castShadow) {
      const ext = this.shadowExtent, size = this.sun.shadow.mapSize.x;
      const texel = (ext * 2) / size;
      const right = _v1.set(0, 1, 0).cross(SUN_DIR).normalize();
      const upv = _v2.copy(SUN_DIR).cross(right).normalize();
      const fx = focus.x, fy = Math.min(focus.y, 60), fz = focus.z;
      const tmp = _v3.set(fx, fy, fz);
      const r = Math.round(tmp.dot(right) / texel) * texel, u = Math.round(tmp.dot(upv) / texel) * texel, d = tmp.dot(SUN_DIR);
      const tgt = _v4.copy(right).multiplyScalar(r).addScaledVector(upv, u).addScaledVector(SUN_DIR, d);
      this.sun.target.position.copy(tgt);
      this.sun.position.copy(tgt).addScaledVector(SUN_DIR, 350);
    } else {
      this.sun.target.position.copy(focus);
      this.sun.position.copy(focus).addScaledVector(SUN_DIR, 350);
    }
  }
  onShift(dx, dz) {
    // origin je absolútna poloha lokálnej nuly
    this.origin.x -= dx; this.origin.y -= dz;
    this.curChunk.x = 1e9; // vynúť prestavbu dekorácií
  }
}
