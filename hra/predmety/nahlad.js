// Náhľad predmetov z predmety.js (nôž, vodka, baterka) – rendery pod uhlom referenčných fotiek.
// Použitie: GAME_MODULES=<cesta k node_modules s three@0.160> SHOTS=<priečinok> node hra/predmety/nahlad.js [knife|vodka|torch ...]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const NM = process.env.GAME_MODULES || path.join(__dirname, '../dev/node_modules');
const OUT = process.env.SHOTS || path.join(__dirname, '../dev/out');
const SRC = fs.readFileSync(path.join(__dirname, 'predmety.js'), 'utf8');
const which = process.argv.slice(2).length ? process.argv.slice(2) : ['knife', 'vodka', 'torch'];
const PAGE = `<!DOCTYPE html><html><head><style>html,body{margin:0;background:#fff}</style>
<script type="importmap">{"imports":{"three":"http://items.local/three/build/three.module.js","three/addons/":"http://items.local/three/examples/jsm/"}}</script></head>
<body><script type="module">
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
window.THREE = THREE;
const mod = await import('http://items.local/items.js');
window.ITEMS = mod.ITEMS;
window.render = (kind, w, h, opt = {}) => {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(w, h); r.toneMapping = opt.tm === 'none' ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping; r.toneMappingExposure = opt.exposure || 1.0;
  r.outputColorSpace = THREE.SRGBColorSpace;
  document.body.innerHTML = ''; document.body.appendChild(r.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(opt.bg || 0xffffff);
  const pm = new THREE.PMREMGenerator(r); const envS = new RoomEnvironment(r);
  if (opt.flags) { const bm = new THREE.MeshBasicMaterial({ color: 0x000000 }); for (const sx of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.2, 12, 6), bm); b.position.set(sx * 6.2, 0, 2); envS.add(b); } }
  scene.environment = pm.fromScene(envS, 0.02).texture;
  const key = new THREE.DirectionalLight(0xffffff, opt.key ?? 1.2); key.position.set(-1, 2, 3); scene.add(key);
  let cam;
  if (kind === 'knife') {
    const m = ITEMS.knife(); const raw = m.userData.raw; raw.pivot.rotation.z = 0; raw.body.position.set(0, 0, 0); scene.add(m);
    if (opt.angle) { m.rotation.y = opt.angle; }
    const s = raw.s / 1000; cam = new THREE.OrthographicCamera(0, 512 * s, 0, -384 * s, -1, 1); cam.position.z = 0.5;
    if (opt.angle) { cam = new THREE.PerspectiveCamera(30, w / h, 0.01, 10); cam.position.set(0.17, -0.07, 0.42); cam.lookAt(0.14, -0.1, 0); }
  } else if (kind === 'vodka') {
    const m = ITEMS.vodka(); scene.add(m); const s = 0.58 / 1000;
    cam = new THREE.OrthographicCamera(-276.95 * s, (556 - 276.95) * s, 529 * s, (529 - 560) * s, -1, 2); cam.position.set(0, 0, 1);
    if (opt.angle) { m.rotation.y = opt.angle; }
  } else {
    const m = ITEMS.torch(); scene.add(m);
    const phi = 25.3 * Math.PI / 180, dir = new THREE.Vector3(-0.790 * Math.cos(phi), -0.613 * Math.cos(phi), Math.sin(phi)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const roll = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), opt.roll ?? 0.2);
    m.quaternion.copy(q).multiply(roll);
    cam = new THREE.PerspectiveCamera(opt.fov || 11.87, 1, 0.01, 10); cam.position.set(0, 0, opt.dist || 0.9); cam.lookAt(0, 0, 0);
    cam.setViewOffset(1500, 1500, 44 - (opt.dx ?? 97), -20 - (opt.dy ?? -72), 1500, 1500);
  }
  if (opt.show) {
    scene.clear(); scene.background = new THREE.Color(0xe9ebee); scene.add(key);
    const m = ITEMS[kind](); const box = new THREE.Box3().setFromObject(m); const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3()).length();
    const piv = new THREE.Group(); m.position.sub(c); piv.add(m); scene.add(piv);
    piv.rotation.set(opt.rx || 0, opt.ry || 0, opt.rz || 0);
    cam = new THREE.PerspectiveCamera(30, w / h, 0.005, 10); cam.position.set(0, 0, sz * (opt.cd || 1.75)); cam.lookAt(0, 0, 0);
  }
  r.render(scene, cam);
  return r.domElement.toDataURL('image/png');
};
window.ready = true;
</script></body></html>`;
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1600 } });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text()); });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.route('http://items.local/**', (route) => {
    const p = new URL(route.request().url()).pathname;
    if (p === '/') return route.fulfill({ status: 200, contentType: 'text/html', body: PAGE });
    if (p === '/items.js') return route.fulfill({ status: 200, contentType: 'application/javascript', body: "import * as THREE from 'three';\n" + SRC + '\nexport { ITEMS };' });
    const f = path.join(NM, p);
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'nf' });
    route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f) });
  });
  await page.goto('http://items.local/');
  await page.waitForFunction(() => window.ready, null, { timeout: 120000 });
  fs.mkdirSync(OUT, { recursive: true });
  const jobs = { knife: [1024, 768], vodka: [1112, 1120], torch: [1500, 1500] };
  const extra = Object.assign({ vodka: { tm: 'none', flags: 1, key: 0.4 }, torch: { roll: -0.6 } }, JSON.parse(process.env.OPT || '{}'));
  for (const k of which) {
    const [w, h] = jobs[k];
    const t0 = Date.now();
    const url = await page.evaluate(([k, w, h, o]) => window.render(k, w, h, o), [k, w, h, extra[k] || {}]);
    fs.writeFileSync(path.join(OUT, 'item_' + k + (extra.suffix || '') + '.png'), Buffer.from(url.split(',')[1], 'base64'));
    console.log(k, 'ok', Date.now() - t0, 'ms');
  }
  await browser.close();
})();
