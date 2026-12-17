// =====================================================================
//  MHD: mestský autobus jazdí pravidelne po linke cez skutočné zastávky,
//  zastavuje, otvára dvere; dá sa uniesť – vodič aj cestujúci utečú
// =====================================================================
// Mestský midibus MHD (podľa fotiek z autobusovej stanice): dĺžka 9,6 m, šírka 2,42 m, výška 3,1 m,
// tyrkysový lak, čierny pás okien, biele pruhy, oranžová linka, oblé čelo so strieborným „úsmevom“,
// okrúhle svetlá, spätné zrkadlá ako rožky, predné a stredné dvere vpravo. Logá a nápisy prevádzkovateľa zámerne nie sú.
Car.prototype.buildBus = function (g, A) {
  const G = -1.0, y0 = -0.85, own = (m) => { m.userData.own = true; return m; };
  const L = 4.8, HW = 1.21;
  const teal = own(new THREE.MeshStandardMaterial({ color: 0x1ba3b5, metalness: 0.35, roughness: 0.32 }));
  const white = own(new THREE.MeshStandardMaterial({ color: 0xf2f4f3, metalness: 0.2, roughness: 0.35 }));
  const silver = own(new THREE.MeshStandardMaterial({ color: 0xc9ced3, metalness: 0.85, roughness: 0.28 }));
  const orange = own(new THREE.MeshStandardMaterial({ color: 0xf29a1d, roughness: 0.45 }));
  const black = own(new THREE.MeshStandardMaterial({ color: 0x0c0e10, metalness: 0.3, roughness: 0.45 }));
  const glass = own(new THREE.MeshStandardMaterial({ color: 0x0a1014, metalness: 0.7, roughness: 0.06, transparent: true, opacity: 0.86 }));
  const inner = own(new THREE.MeshBasicMaterial({ color: 0x8f7d5a, side: THREE.BackSide }));
  const doorGlass = own(new THREE.MeshStandardMaterial({ color: 0x0b1115, metalness: 0.7, roughness: 0.07, emissive: 0x1d1a14, emissiveIntensity: 0.35 }));
  const lamp = own(new THREE.MeshBasicMaterial({ color: 0xfff4dc, toneMapped: false }));
  const dark = MAT.metalDark;
  // LED panely (číslo linky a cieľ) – poradie: predný, zadný, bočný (setBusSign)
  this.busLeds = [];
  const led = (txt) => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 32; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = own(new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); m.userData.ownMap = true; this.busLeds.push({ cv, t, txt }); drawBusLed(cv, txt); t.needsUpdate = true; return m; };
  // karoséria: bočný profil s oblým čelom a mierne sklonenou prednou stenou
  A(sideProfile([[-L + 0.1, G + 0.35], [-L, G + 0.5], [-L - 0.03, G + 1.0], [-L, G + 1.2], [-L + 0.17, G + 2.92], [-L + 0.32, G + 3.08], [L - 0.15, G + 3.08], [L, G + 2.95], [L + 0.01, G + 0.45], [L - 0.1, G + 0.35]], HW * 2, 0.07), teal);
  A(new THREE.BoxGeometry(HW * 2 - 0.12, 1.5, L * 2 - 0.5), inner, 0, G + 1.95, 0.1); // osvetlený interiér
  // čierny pás okien (ľavá strana celá, pravá za prednými dverami) so stĺpikmi
  for (const s of [-1, 1]) {
    const z0 = s > 0 ? -3.5 : -L + 0.2, z1 = L - 0.25;
    A(new THREE.BoxGeometry(0.02, 1.42, z1 - z0), glass, s * (HW + 0.005), G + 1.98, (z0 + z1) / 2);
    for (let z = z0 + 0.05; z <= z1; z += 1.38) A(new THREE.BoxGeometry(0.03, 1.42, 0.07), black, s * (HW + 0.012), G + 1.98, z);
    A(new THREE.BoxGeometry(0.03, 0.05, z1 - z0), black, s * (HW + 0.012), G + 1.27, (z0 + z1) / 2);
    // biele pruhy: šikmý pri prednej náprave a šikmý na hrane strechy
    A(sideProfile([[-2.4, G + 0.36], [-2.02, G + 0.36], [-1.52, G + 1.26], [-1.9, G + 1.26]], 0.012, 0), white, s * (HW + 0.012), 0, 0);
    A(sideProfile([[-1.12, G + 2.68], [-0.8, G + 2.68], [-1.02, G + 3.06], [-1.34, G + 3.06]], 0.012, 0), white, s * (HW + 0.012), 0, 0);
    // oranžová linka, podbehy kolies
    A(new THREE.BoxGeometry(0.014, 0.05, 6.9), orange, s * (HW + 0.014), G + 0.62, 0.9);
    for (const z of [-2.7, 2.75]) A(new THREE.BoxGeometry(0.03, 0.62, 1.22), black, s * (HW + 0.01), G + 0.62, z);
  }
  // predné sklo s čiernym horným pásom (LED cieľová tabuľa), stierače
  const tilt = Math.atan2(0.17, 1.72);
  A(new THREE.BoxGeometry(2.3, 1.72, 0.02), glass, 0, G + 2.06, -L + 0.07, tilt, 0, 0);
  A(new THREE.BoxGeometry(2.3, 0.36, 0.022), black, 0, G + 2.74, -L + 0.14, tilt, 0, 0);
  A(new THREE.BoxGeometry(1.7, 0.24, 0.03), led('11  KÚPELE'), 0, G + 2.74, -L + 0.12, tilt, 0, 0);
  for (const x of [-0.45, 0.55]) A(new THREE.BoxGeometry(0.95, 0.025, 0.03), black, x, G + 1.28, -L - 0.03, 0, 0, x < 0 ? 0.18 : -0.05);
  // čelo: strieborný „úsmev“ pod sklom, okrúhle svetlá v striebornom ráme, nárazník, hmlovky, ešpézetka
  A(rbox(2.34, 0.15, 0.12, 0.05), silver, 0, G + 1.12, -L - 0.03);
  for (const s of [-1, 1]) {
    const pod = new THREE.SphereGeometry(1, 24, 12); pod.scale(0.3, 0.19, 0.09); A(pod, silver, s * 0.9, G + 0.88, -L - 0.03);
    for (const dx of [-0.09, 0.09]) { const c = new THREE.CylinderGeometry(0.075, 0.075, 0.05, 20); c.rotateX(Math.PI / 2); A(c, lamp, s * 0.9 + dx, G + 0.88, -L - 0.09); }
    const fog = new THREE.CylinderGeometry(0.05, 0.05, 0.04, 16); fog.rotateX(Math.PI / 2); A(fog, lamp, s * 0.95, G + 0.45, -L - 0.06);
    A(new THREE.BoxGeometry(0.06, 0.1, 0.3), silver, s * (HW - 0.02), G + 1.05, -L + 0.12, 0, s * 0.5, 0); // ohyb úsmevu na bok
  }
  A(new THREE.BoxGeometry(2.3, 0.2, 0.1), black, 0, G + 0.4, -L - 0.02);
  { const plate = own(new THREE.MeshBasicMaterial({ map: textTex(128, 26, (c, w, h) => { c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, w, h); c.fillStyle = '#1f3c88'; c.fillRect(0, 0, 10, h); c.fillStyle = '#111'; c.font = 'bold 19px sans-serif'; c.textAlign = 'center'; c.fillText('PN 101 MH', w / 2 + 5, 20); }) }));
    A(new THREE.BoxGeometry(0.52, 0.11, 0.01), plate, 0, G + 0.62, -L - 0.05); }
  // spätné zrkadlá – „rožky“ zo strechy dopredu a nadol
  for (const s of [-1, 1]) {
    A(new THREE.BoxGeometry(0.05, 0.05, 0.55), black, s * 1.3, G + 2.98, -L - 0.15, 0, -s * 0.45, 0);
    A(new THREE.BoxGeometry(0.05, 0.34, 0.05), black, s * 1.42, G + 2.8, -L - 0.38);
    A(rbox(0.1, 0.46, 0.22, 0.03), black, s * 1.43, G + 2.42, -L - 0.38);
  }
  // zadok: zadné okno, motorový kryt, svetlá, LED s číslom linky
  A(new THREE.BoxGeometry(2.2, 0.95, 0.02), glass, 0, G + 2.3, L + 0.02);
  A(new THREE.BoxGeometry(1.2, 0.22, 0.03), led('11'), 0, G + 2.88, L + 0.02);
  A(new THREE.BoxGeometry(1.9, 0.5, 0.02), dark, 0, G + 1.0, L + 0.02);
  for (const s of [-1, 1]) A(new THREE.BoxGeometry(0.18, 0.5, 0.04), MAT.lightRed, s * 1.04, G + 1.05, L + 0.02);
  A(new THREE.BoxGeometry(2.36, 0.24, 0.12), black, 0, G + 0.42, L);
  // strecha: klimatizácia; bočný LED panel nad prednými dverami
  A(rbox(1.6, 0.24, 2.6, 0.08), white, 0, G + 3.2, 0.3);
  A(new THREE.BoxGeometry(0.03, 0.22, 1.1), led('11 KÚPELE'), HW + 0.02, G + 2.78, -2.8);
  // dvere vpravo: predné (za čelom) a stredné dvojkrídlové
  this.busDoorZ = [-4.1, 0.95]; this.busDoors = [];
  for (const [zc, w] of [[-4.1, 0.44], [0.95, 0.58]]) for (const k of [-1, 1]) {
    const d = new THREE.Group(); d.position.set(HW + 0.03, G + 1.62, zc + k * w / 2); g.add(d);
    const m1 = mkMesh(new THREE.BoxGeometry(0.04, 2.36, w), doorGlass, d, 0, 0, 0); m1.userData.dyn = true;
    const m2 = mkMesh(new THREE.BoxGeometry(0.05, 2.38, 0.05), black, d, 0, 0, k * (w / 2 - 0.02)); m2.userData.dyn = true;
    const m3 = mkMesh(new THREE.BoxGeometry(0.05, 0.05, w), black, d, 0, 0.35, 0); m3.userData.dyn = true;
    d.userData.dyn = true; d.userData.base = d.position.clone(); d.userData.k = k; d.userData.w = w;
    this.busDoors.push(d);
  }
  // cestujúci a vodič (siluety za oknami)
  const pax = new THREE.Group(); g.add(pax); this.paxGroup = pax;
  const skin = [0xe0b48f, 0xc99872, 0x8d5a3b, 0xf0c9a5], cloth = [0x2b3a55, 0x6b2b2b, 0x2f4a33, 0x555555, 0x7a6a4a, 0x1d1d22, 0x9a8a7a];
  const head = new THREE.SphereGeometry(0.11, 8, 6), torso = new THREE.BoxGeometry(0.42, 0.55, 0.28);
  const seats = [[-0.62, -3.95]];
  for (let z = -2.9; z <= 4.2; z += 0.85) for (const x of [-0.68, 0.68]) { if (x > 0 && z > 0.2 && z < 1.7) continue; seats.push([x, z]); }
  seats.forEach(([x, z], i) => {
    if (i > 0 && hash01(i, this.paintIdx + 7) < 0.45) return;
    const mc = new THREE.MeshLambertMaterial({ color: cloth[(i * 3 + this.paintIdx) % cloth.length] }), mh = new THREE.MeshLambertMaterial({ color: skin[(i + this.paintIdx) % skin.length] });
    const t = mkMesh(torso, mc, pax, x, y0 + 1.72, z); t.userData.dyn = true; const h = mkMesh(head, mh, pax, x, y0 + 2.12, z); h.userData.dyn = true;
  });
  this.paxCount = Math.max(1, pax.children.length / 2 - 1);
  mergeChildrenByMaterial(g);
  this.gun = null;
  this.addWheels(MAT.metal);
  // svetlá: vlastná súprava podľa rozmerov autobusu
  const M = carLightMats(), rig = new THREE.Group(); this.root.add(rig);
  const q = new THREE.PlaneGeometry(1, 1);
  for (const s of [-1, 1]) { const h = new THREE.Mesh(q, M.head); h.scale.set(0.36, 0.16, 1); h.position.set(s * 0.9, G + 0.88, -L - 0.13); h.rotation.y = Math.PI; rig.add(h); }
  const tailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.05, 0.03), toneMapped: false });
  for (const s of [-1, 1]) { const t = new THREE.Mesh(q, tailMat); t.scale.set(0.18, 0.5, 1); t.position.set(s * 1.04, G + 1.05, L + 0.05); rig.add(t); }
  const revs = []; for (const s of [-1, 1]) { const r = new THREE.Mesh(q, M.rev); r.scale.set(0.12, 0.1, 1); r.position.set(s * 0.8, G + 0.75, L + 0.05); r.visible = false; rig.add(r); revs.push(r); }
  const beam = new THREE.Mesh(q, M.beam); beam.rotation.x = -Math.PI / 2; beam.scale.set(4.6, 16, 1); beam.position.set(0, y0 + 0.05, -L - 8.2); rig.add(beam);
  const glowMat = new THREE.MeshBasicMaterial({ map: M.redTex, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 });
  const glow = new THREE.Mesh(q, glowMat); glow.rotation.x = -Math.PI / 2; glow.scale.set(2.8, 1.8, 1); glow.position.set(0, y0 + 0.05, L + 0.9); rig.add(glow);
  rig.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
  this.lightRig = { rig, signals: [], tailMat, revs, glowMat, beam };
  this.doorOpen = 0;
};
function drawBusLed(cv, txt) { const c = cv.getContext('2d'), w = cv.width, h = cv.height; c.fillStyle = '#120c04'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffae2a'; let f = 22; c.font = 'bold ' + f + 'px monospace'; while (c.measureText(txt).width > w - 8 && f > 11) { f--; c.font = 'bold ' + f + 'px monospace'; } c.textAlign = 'center'; c.fillText(txt, w / 2, 16 + f * 0.36); }
// tabule: číslo linky + cieľ (vpredu, na boku), vzadu len číslo
Car.prototype.setBusSign = function (num, dest) {
  if (!this.busLeds) return;
  const d = (dest || '').toUpperCase();
  this.busLeds.forEach((L, i) => { const txt = i === 1 ? String(num) : num + '  ' + d; if (L.txt === txt) return; L.txt = txt; drawBusLed(L.cv, txt); L.t.needsUpdate = true; });
};
// počet cestujúcich za oknami (siluety)
Car.prototype.setBusPax = function (n) {
  this.paxCount = n; const ch = this.paxGroup ? this.paxGroup.children : []; const pairs = ch.length / 2;
  for (let i = 1; i < pairs; i++) { const on = i <= n; ch[i * 2].visible = on; ch[i * 2 + 1].visible = on; }
};
// dvere: 0 = zatvorené, 1 = otvorené (vysunuté a odsunuté)
Car.prototype.busDoorsTick = function (dt) {
  if (!this.busDoors) return;
  const want = this.doorWant ? 1 : 0; this.doorOpen = approach(this.doorOpen, want, dt * 1.6);
  const o = this.doorOpen;
  for (const d of this.busDoors) { const b = d.userData.base; d.position.set(b.x + Math.min(o * 2, 1) * 0.1, b.y, b.z + d.userData.k * Math.max(0, o * 2 - 1) * (d.userData.w || 0.58) * 0.9); }
};

// =====================================================================
//  MHD Pieščany: reálne linky (mapa imhd.sk, platná od 14.12.2025), cestovný poriadok
//  s intervalom ≤ 240 s na každej zastávke, autobusová stanica s číslovanými stojiskami.
//  Všetky autobusy jazdia „virtuálne“ podľa poriadku; v okolí hráča sa z nich stanú
//  skutočné 3D autobusy (zásobník), ktoré zastavujú, otvárajú dvere a berú cestujúcich.
// =====================================================================
const MHD_LINES = [
  // číslo, farba, poradie zastávok (smer tam; späť sa ide opačne), okruh = linka je kruhová
  { num: 1, color: '#e30613', stops: ['Vajanského nám.', 'Aupark', 'Kúpeľný ústav', 'Sasinkova', 'OD Kocka', 'Prednádražie', 'Žel. stanica', 'Dopravná', 'Depo', 'Ružový mlyn', 'Mliekárenská', 'SPŠE', 'Mateja Bela', 'Adama Trajana', 'Poliklinika'] },
  { num: 11, color: '#c8102e', stops: ['Vajanského nám.', 'Aupark', 'Kúpeľný ústav', 'Sasinkova', 'OD Kocka', 'Prednádražie', 'Žel. stanica', 'Dopravná', 'Depo', 'Tesco', 'Nikola Teslu'] },
  { num: 2, color: '#0096d6', stops: ['Žel. stanica', 'Prednádražie', 'OD Kocka', 'Teplická ulica', 'Kúpeľný ústav', 'Aupark', 'Vajanského nám.', 'Okresný úrad', 'SPŠE', 'Mateja Bela', 'Adama Trajana'] },
  { num: 12, color: '#0078b4', stops: ['Žel. stanica', 'Prednádražie', 'OD Kocka', 'Teplická ulica', 'Kúpeľný ústav', 'Aupark', 'Vajanského nám.', 'Okresný úrad', 'SPŠE', 'Mateja Bela', 'Adama Trajana', 'Poliklinika'] },
  { num: 3, color: '#9b5b34', stops: ['N. Tesla sídl., Krajinská cesta', 'Prednádražie', 'OD Kocka', 'Kúpeľný ústav', 'Aupark', 'Vajanského nám.', 'A. Dubčeka', 'Kúpeľná', 'V. Floreát, Rybná ul.', 'ZŠ Brezová', 'Zimný štadión', 'Rázc. Sĺňava', 'K Lodenici', 'Jachtárska', 'Sĺňava, Školský majetok'] },
  { num: 13, color: '#8a4b2a', stops: ['N. Tesla sídl., Krajinská cesta', 'Prednádražie', 'OD Kocka', 'Kúpeľný ústav', 'Aupark', 'Vajanského nám.', 'A. Dubčeka', 'Kúpeľná', '8. mája', 'ZŠ Brezová', 'SPŠE', 'Mateja Bela', 'Adama Trajana'] },
  { num: 4, color: '#009a44', stops: ['Nikola Teslu', 'N. Tesla sídl., Krajinská cesta', 'Žel. stanica', 'Prednádražie', 'Sasinkova', 'Kolonáda', 'Aupark', 'Vajanského nám.', 'A. Dubčeka', 'MsKS', 'Slnečná', 'V. Floreát, Rybná ul./Prístav', 'V. Floreát, Rybná ul.', 'Zimný štadión', 'Rázc. Sĺňava', 'Poliklinika'] },
  { num: 14, color: '#007a33', stops: ['Nikola Teslu', 'N. Tesla sídl., Krajinská cesta', 'Žel. stanica', 'Prednádražie', 'Sasinkova', 'Kolonáda', 'Aupark', 'Vajanského nám.', 'A. Dubčeka', 'MsKS', 'Kúpeľná', '8. mája', 'ZŠ Brezová', 'SPŠE', 'Mateja Bela', 'Adama Trajana'] },
  { num: 8, color: '#f2b705', stops: ['Nikola Teslu', 'Tesco', 'Okresný úrad', 'Vajanského nám.', 'Aupark', 'Kolonáda', 'Štefánikova ul., Hoštáky', 'Štefánikova', 'Bodona', 'Valová', 'Povodie Váhu p.r.', 'E. Belluša', 'NÚRCH'] },
  { num: 18, color: '#9b3d96', loop: true, stops: ['Bodona', 'Jánošíkova ul., hostinec', 'Kláštorská', 'Kláštorská ul., Orviský kút', 'Kláštorská ul., Vŕšok', 'A. Šindelára', 'Prednádražie', 'Žel. stanica', 'Ružový mlyn', 'Mliekárenská', 'Okresný úrad', 'Aupark', 'Kolonáda', 'Štefánikova ul., Hoštáky', 'Štefánikova'] },
  { num: 20, color: '#f07d00', stops: ['Detvianska', 'Kláštorská ul., Orviský kút', 'A. Šindelára', 'Štefánikova', 'Bodona', 'Valová', 'Hotelová akadémia', 'Kolonáda', 'Aupark', 'Vajanského nám.', 'A. Dubčeka', 'MsKS', 'Slnečná', 'Okresný úrad', '8. mája', 'Adama Trajana'] },
];
const MHD = { H: 240, P: 480, V: 7.5, DWELL: 12, LAY: 35, R_ON: 250, R_OFF: 330, POOL: 5 };

// ---------------------------------------------------------------- vodič autobusu (sleduje trasu linky, drží sa poriadku)
class BusDriver {
  constructor(bus, vb, s) {
    this.v = bus; this.vb = vb; this.line = vb.line.route; this.s = s; this.dead = false; this.isTraffic = true; this.stuck = 0;
    this.stop = null; this.depart = 0; this.nextStop = this.line.nextStopAfter(s - 1); this.net = game.trafficMgr.net;
    bus.driver = this; bus.traffic = this; bus.ctrl.collective = null; bus.body.allowSleep = false;
  }
  detach() {
    const v = this.v; this.dead = true; v.traffic = null; v.doorWant = true;
    if (v.driver === this) v.driver = null;
    const from = tv(v.body.position, new THREE.Vector3()), q = v.bodyQuat(_q1);
    const doors = v.busDoorZ || [-4.1, 0.95], n = v.paxCount || 0;
    for (let i = 0; i <= n; i++) {
      const z = doors[i === 0 ? 0 : i % doors.length], p = _v1.set(2.0 + (i % 2) * 0.5, 0, z + rand(-0.4, 0.4)).applyQuaternion(q).add(tv(v.body.position, _v2));
      const ax = game.world.absX(p.x), az = game.world.absZ(p.z);
      const c = new Civilian([ax, az, ax + 1, az], 0); c.scare(from, rand(12, 18)); c.dodge = 0;
    }
    if (v.paxGroup) v.paxGroup.visible = false;
    v.paxCount = 0;
    if (this.stop) game.mhd.releaseBoarders(this.stop);
    Civilian.scareAll(from, 30, from);
    game.wanted.addHeat(20, 1);
    game.hud.message('Autobus unesený – cestujúci utekajú!', 3);
    game.mhd.onLost(this);
  }
  update(dt) {
    const v = this.v, c = v.ctrl, M = game.mhd;
    if (v.destroyed || v.traffic !== this) { if (!this.dead) { this.dead = true; M.onLost(this); } return; }
    v.busDoorsTick(dt);
    const L = this.line, b = v.body, p = b.position;
    const ax = game.world.absX(p.x), az = game.world.absZ(p.z);
    this.s = L.project(ax, az, this.s);
    const q = v.bodyQuat(_q1), fwd = _v3.set(0, 0, -1).applyQuaternion(q); fwd.y = 0; fwd.normalize();
    const sp = b.velocity.length(), vf = b.velocity.x * fwd.x + b.velocity.z * fwd.z;
    const look = L.at(this.s + 7 + sp * 0.6, _bp1), tx = game.world.localX(look[0]) - p.x, tz = game.world.localZ(look[1]) - p.z;
    const ang = Math.atan2(tx * -fwd.z + tz * fwd.x, tx * fwd.x + tz * fwd.z);
    // státie na zastávke / stojisku: dvere otvorené, výstup a nástup, odchod podľa poriadku
    if (this.stop) {
      c.throttle = vf > 0.5 ? -1 : 0; c.handbrake = true; c.steer = 0;
      const st = this.stop, now = M.t, busy = M.boardTick(this, st, dt);
      v.doorWant = !(now >= st.tGo && !busy) && now - st.t0 > 0.6;
      if (now >= st.tGo && !busy && v.doorOpen < 0.05) { this.stop = null; this.nextStop = L.nextStopAfter(this.nextStop.s + 1); this.depart = 1.0; }
      return;
    }
    if (this.depart > 0) { this.depart -= dt; c.throttle = 0; c.handbrake = true; return; }
    if (this.rev > 0) { this.rev -= dt; c.throttle = -0.7; c.handbrake = false; c.steer = clamp(-ang * 2.4, -1, 1); if (this.rev <= 0) this.stuck = 0; return; }
    const dStop = L.dist(this.s, this.nextStop.s);
    let target = 11.5;
    const curv = L.turn(this.s + 4, this.s + 20 + sp);
    target = Math.min(target, (curv > 1.8 ? 2.2 : 3.2) + 9 * Math.max(0, 1 - curv / 1.1));
    if (Math.abs(ang) > 0.4) target = Math.min(target, 4);
    const passed = dStop > L.total - 8;
    if (dStop < 70) target = Math.min(target, dStop < 1.2 ? 0 : Math.sqrt(2 * 1.0 * (dStop - 1.2)));
    if ((dStop < 3 || passed) && sp < 1.5) { this.stop = M.arrive(this, this.nextStop); return; }
    if (passed) target = 0;
    if (!passed && dStop > L.total - 40) this.nextStop = L.nextStopAfter(this.s);
    const obs = TrafficDriver.prototype.scan.call(this, fwd, tx / (Math.hypot(tx, tz) || 1), tz / (Math.hypot(tx, tz) || 1), p, sp, dt);
    if (obs < Infinity) target = Math.min(target, obs < 9 ? 0 : (obs - 9) * 0.6);
    if (target < 0.3) { c.throttle = vf > 0.8 ? -1 : 0; c.handbrake = vf <= 0.8; }
    else { c.throttle = clamp((target - vf) * (target < vf ? 0.6 : 0.3), -1, 1); if (c.throttle < 0 && vf < 1.0) c.throttle = 0; c.handbrake = false; }
    c.steer = clamp(ang * 2.4, -1, 1); c.fire = false; c.hasAim = false;
    this.stuck = sp < 0.4 && !this.blockedBy && c.throttle > 0.3 ? this.stuck + dt : sp < 0.4 ? this.stuck : 0;
    this.wedged = sp < 0.4 && !this.blockedBy && c.throttle > 0.3 ? (this.wedged || 0) + dt : 0;
    if (this.wedged > 3) { this.wedged = 0; this.rev = 1.4; }
    // bez postupu po trase (zaseknutie, zrážka) – po čase späť do virtuálneho režimu
    if (Math.abs(L.dist(this.lastS == null ? this.s : this.lastS, this.s)) > 5 && L.dist(this.lastS == null ? this.s : this.lastS, this.s) < L.total / 2) { this.lastS = this.s; this.noProg = 0; } else this.noProg = (this.noProg || 0) + dt;
    if (this.stuck > 6 && this.stuck % 4 < dt && v.body.position.distanceTo(game.focusPos) < 60 && game.audio.horn) game.audio.horn(v);
  }
}
const _bp1 = [0, 0], _bp2 = [0, 0];

// ---------------------------------------------------------------- trasa: uzavretá krivka cez body na cestách
class BusRoute {
  constructor(P, stops) {
    // jazdný pruh vpravo (posun osi), vyhladenie, zhustenie na ~4 m
    const n = P.length / 2, Q = new Float32Array(n * 2);
    for (let k = 0; k < n; k++) {
      const a = (k - 1 + n) % n, c = (k + 1) % n;
      let dx = P[c * 2] - P[a * 2], dz = P[c * 2 + 1] - P[a * 2 + 1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      Q[k * 2] = P[k * 2] - dz * 1.8; Q[k * 2 + 1] = P[k * 2 + 1] + dx * 1.8;
    }
    for (let it = 0; it < 2; it++) for (let k = 0; k < n; k++) { const a = (k - 1 + n) % n, c = (k + 1) % n; Q[k * 2] = (Q[a * 2] + Q[k * 2] * 2 + Q[c * 2]) / 4; Q[k * 2 + 1] = (Q[a * 2 + 1] + Q[k * 2 + 1] * 2 + Q[c * 2 + 1]) / 4; }
    const D = [];
    for (let k = 0; k < n; k++) {
      const c = (k + 1) % n, x1 = Q[k * 2], z1 = Q[k * 2 + 1], x2 = Q[c * 2], z2 = Q[c * 2 + 1], l = Math.hypot(x2 - x1, z2 - z1), m = Math.max(1, Math.ceil(l / 4));
      for (let j = 0; j < m; j++) D.push(x1 + (x2 - x1) * j / m, z1 + (z2 - z1) * j / m);
    }
    this.P = new Float32Array(D); this.n = D.length / 2;
    this.S = new Float32Array(this.n + 1); for (let k = 0; k < this.n; k++) { const c = (k + 1) % this.n; this.S[k + 1] = this.S[k] + Math.hypot(this.P[c * 2] - this.P[k * 2], this.P[c * 2 + 1] - this.P[k * 2 + 1]); }
    this.total = this.S[this.n];
    // zastávky: poloha podľa dĺžky surovej trasy (index bodu), doladená na najbližší bod v okolí
    const raw = [0]; for (let k = 1; k < n; k++) raw.push(raw[k - 1] + Math.hypot(P[k * 2] - P[k * 2 - 2], P[k * 2 + 1] - P[k * 2 - 1]));
    const rawTot = raw[n - 1] + Math.hypot(P[0] - P[n * 2 - 2], P[1] - P[n * 2 - 1]), sc = this.total / rawTot;
    this.stops = stops.map((st, i) => {
      const s0 = raw[Math.min(n - 1, st.pi)] * sc; let bs = s0, bd = 1e18;
      for (let ds = -40; ds <= 40; ds += 1) { const q = this.at(s0 + ds, _bp2), d = (q[0] - st.x) ** 2 + (q[1] - st.z) ** 2; if (d < bd) { bd = d; bs = s0 + ds; } }
      return Object.assign({}, st, { s: i === 0 ? 0 : this.wrap(bs), i });
    });
    for (let i = 1; i < this.stops.length; i++) if (this.stops[i].s <= this.stops[i - 1].s) this.stops[i].s = Math.min(this.total - 1, this.stops[i - 1].s + 1);
  }
  wrap(s) { return ((s % this.total) + this.total) % this.total; }
  dist(s0, s1) { return this.wrap(s1 - s0); }
  at(s, out) { s = this.wrap(s); let lo = 0, hi = this.n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (this.S[m] <= s) lo = m; else hi = m - 1; } const k = lo, c = (k + 1) % this.n, f = (s - this.S[k]) / Math.max(0.01, this.S[k + 1] - this.S[k]); out[0] = this.P[k * 2] + (this.P[c * 2] - this.P[k * 2]) * f; out[1] = this.P[k * 2 + 1] + (this.P[c * 2 + 1] - this.P[k * 2 + 1]) * f; return out; }
  dir(s, out) { const a = this.at(s - 2, [0, 0]), b = this.at(s + 2, [0, 0]); const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; out[0] = dx / l; out[1] = dz / l; return out; }
  turn(s0, s1) { let t = 0; const a = [0, 0], b = [0, 0]; this.dir(s0, a); for (let s = s0 + 4; s <= s1; s += 4) { this.dir(s, b); t += Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])); a[0] = b[0]; a[1] = b[1]; } return t; }
  project(x, z, s) {
    let best = s, bd = 1e18;
    for (let ds = -8; ds <= 30; ds += 1) { const q = this.at(s + ds, _bp2), d = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (d < bd) { bd = d; best = s + ds; } }
    if (bd > 900) for (let k = 0; k < this.n; k++) { const d = (this.P[k * 2] - x) ** 2 + (this.P[k * 2 + 1] - z) ** 2; if (d < bd) { bd = d; best = this.S[k]; } }
    return this.wrap(best);
  }
  nextStopAfter(s) { s = this.wrap(s); for (const st of this.stops) if (st.s > s + 0.5) return st; return this.stops[0]; }
}

// ---------------------------------------------------------------- stavba trás po uliciach (Dijkstra na grafe ciest)
class MhdBuilder {
  constructor() {
    const city = game.city, nav = game.nav; this.city = city; this.nav = nav; this.cache = new Map();
    // smer od konca čiary dovnútra, meraný na ~10 m (krátky bočný prvý úsek neoklame kontrolu otočky)
    const ed = new Map();
    this.endDir = (li, end) => { const k = li * 2 + end; let r = ed.get(k); if (r) return r; const p = city.lines[li].pts, n = p.length / 2, st = end ? -1 : 1, k0 = end ? n - 1 : 0; let acc = 0, kk = k0;
      while (kk + st >= 0 && kk + st < n && acc < 10) { acc += Math.hypot(p[(kk + st) * 2] - p[kk * 2], p[(kk + st) * 2 + 1] - p[kk * 2 + 1]); kk += st; }
      const dx = p[kk * 2] - p[k0 * 2], dz = p[kk * 2 + 1] - p[k0 * 2 + 1], l = Math.hypot(dx, dz) || 1; r = [dx / l, dz / l]; ed.set(k, r); return r; };
  }
  // bod na vozovke pri prístrešku + smer jazdy (prístrešok vpravo)
  cand(sh, name) {
    const city = this.city, r = city.nearestRoad(sh[0], sh[1], 7, 1, 40); if (!r || this.nav.ends[r.li * 2] < 0) return null;
    const p = city.lines[r.li].pts, k = r.seg * 2, dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1];
    const right = (sh[0] - r.x) * -dz + (sh[1] - r.z) * dx > 0;
    return { li: r.li, seg: r.seg, t: r.t, x: r.x, z: r.z, exit: right ? 1 : 0, entry: right ? 0 : 1, sh, name, key: name + '|' + Math.round(sh[0]) + ',' + Math.round(sh[1]) };
  }
  // Dijkstra cez stavy „čiara + smer“ (príchod na koniec čiary); zákaz otočky na tej istej čiare a ostrých obratov
  dijkS(li0, d0) {
    const key = li0 * 2 + d0; if (this.cache.has(key)) return this.cache.get(key);
    const nav = this.nav, NS = this.city.lines.length * 2, dist = new Float64Array(NS).fill(Infinity), prev = new Int32Array(NS).fill(-1), heap = new Heap();
    const inX = new Float32Array(NS), inZ = new Float32Array(NS);
    const tailDir = (lj, dj) => { const d = this.endDir(lj, dj); return [-d[0], -d[1]]; };
    dist[key] = 0; heap.push(0, key); { const t = tailDir(li0, d0); inX[key] = t[0]; inZ[key] = t[1]; }
    while (heap.size) {
      const sKey = heap.pop(), du = dist[sKey]; if (du > 7000) break;
      const li = sKey >> 1, d = sKey & 1, u = nav.ends[li * 2 + d], ix = inX[sKey], iz = inZ[sKey];
      const A = nav.adj[u];
      for (let i = 0; i < A.length; i += 3) {
        const v = A[i], lj = A[i + 1]; if (lj === li) continue;
        const dj = nav.ends[lj * 2 + 1] === v && nav.ends[lj * 2] === u ? 1 : nav.ends[lj * 2] === v && nav.ends[lj * 2 + 1] === u ? 0 : -1; if (dj < 0) continue;
        const o = this.endDir(lj, 1 - dj); if (ix * o[0] + iz * o[1] < -0.35) continue;
        const len = nav.len[lj], t = tailDir(lj, dj);
        // krátka spojka: smer príchodu si „pamätá“ predchádzajúci smer (zakáže otočku cez viac krátkych úsekov)
        if (len < 18) { const w = len / 18, cx = ix * (1 - w) + t[0] * w, cz = iz * (1 - w) + t[1] * w; if (cx * t[0] + cz * t[1] < -0.2 && t[0] * ix + t[1] * iz < -0.35) continue; }
        const cls = this.city.lines[lj].cls, ns = lj * 2 + dj, nd = du + len * (cls <= 3 ? 1 : cls === 4 ? 1.15 : cls === 5 ? 1.6 : cls === 6 ? 2.4 : 4);
        if (nd < dist[ns]) { dist[ns] = nd; prev[ns] = sKey; heap.push(nd, ns);
          if (len < 18) { const w = len / 18, cx = ix * (1 - w) + t[0] * w, cz = iz * (1 - w) + t[1] * w, l = Math.hypot(cx, cz) || 1; inX[ns] = cx / l; inZ[ns] = cz / l; } else { inX[ns] = t[0]; inZ[ns] = t[1]; } }
      }
    }
    const D = { dist, prev, inX, inZ }; this.cache.set(key, D); return D;
  }
  linePts(li, from) { const p = this.city.lines[li].pts, n = p.length / 2, out = []; if (this.nav.ends[li * 2] === from) for (let k = 0; k < n; k++) out.push(p[k * 2], p[k * 2 + 1]); else for (let k = n - 1; k >= 0; k--) out.push(p[k * 2], p[k * 2 + 1]); return out; }
  // úsek A → B po cestách (body + dĺžka) alebo null
  leg(A, B) {
    const city = this.city, nav = this.nav;
    if (A.li === B.li && A.exit === B.exit && (A.exit ? B.seg + B.t > A.seg + A.t + 0.01 : B.seg + B.t < A.seg + A.t - 0.01)) {
      const p = city.lines[A.li].pts, out = [A.x, A.z];
      if (A.exit) for (let k = A.seg + 1; k <= B.seg; k++) out.push(p[k * 2], p[k * 2 + 1]); else for (let k = A.seg; k > B.seg; k--) out.push(p[k * 2], p[k * 2 + 1]);
      out.push(B.x, B.z); return { pts: out, len: plen(out) };
    }
    // najlepší stav, ktorý končí v uzle vstupu do čiary B (iná čiara, bez ostrého obratu)
    const D = this.dijkS(A.li, A.exit), dst = nav.ends[B.li * 2 + B.entry], bo = this.endDir(B.li, B.entry);
    let best = -1, bd = Infinity;
    const A2 = nav.adj[dst];
    for (let i = 0; i < A2.length; i += 3) {
      const lj = A2[i + 1], u = A2[i]; if (lj === B.li) continue;
      const dj = nav.ends[lj * 2 + 1] === dst ? 1 : 0, ns = lj * 2 + dj; if (!(D.dist[ns] < bd)) continue;
      if (D.inX[ns] * bo[0] + D.inZ[ns] * bo[1] < -0.35) continue;
      bd = D.dist[ns]; best = ns;
    }
    if (best < 0 && A.li * 2 + A.exit !== -1 && nav.ends[A.li * 2 + A.exit] === dst && A.li !== B.li) best = A.li * 2 + A.exit, bd = 0;
    if (best < 0) return null;
    const chain = []; for (let st = best; st !== A.li * 2 + A.exit; st = D.prev[st]) { if (st < 0) return null; chain.push(st); }
    chain.reverse();
    const out = nav.partial(A.li, A.seg, A.t, A.exit).pts.slice();
    for (const st of chain) { const li = st >> 1, d = st & 1, q = this.linePts(li, nav.ends[li * 2 + (1 - d)]); for (let k = 2; k < q.length; k += 2) out.push(q[k], q[k + 1]); }
    const e = nav.partial(B.li, B.seg, B.t, B.entry).pts, eb = []; for (let k = e.length - 2; k >= 0; k -= 2) eb.push(e[k], e[k + 1]);
    for (let k = 2; k < eb.length; k += 2) out.push(eb[k], eb[k + 1]);
    return { pts: out, len: plen(out) };
  }
  // poradie mien → najlepšia postupnosť prístreškov (dynamické programovanie cez oba smery jazdy)
  chain(names, byName, startC) {
    let layer = startC ? [{ c: startC, cost: 0, back: null }] : null; const skipped = [];
    for (const nm of names) {
      const cs = (byName.get(nm) || []); if (!cs.length) { skipped.push(nm); continue; }
      if (!layer) { layer = cs.map((c) => ({ c, cost: 0, back: null })); continue; }
      const next = [];
      for (const c of cs) { let best = null; for (const p of layer) { if (p.c.key === c.key) continue; const l = this.leg(p.c, c); if (!l) continue; const cost = p.cost + l.len; if (!best || cost < best.cost) best = { c, cost, back: p, leg: l }; } if (best) next.push(best); }
      if (!next.length) { skipped.push(nm); continue; }
      layer = next;
    }
    return { layer, skipped };
  }
}
const plen = (a) => { let d = 0; for (let k = 2; k < a.length; k += 2) d += Math.hypot(a[k] - a[k - 2], a[k + 1] - a[k - 1]); return d; };

// ---------------------------------------------------------------- systém MHD
class MhdSystem {
  constructor() {
    this.t = 0; this.ok = false; this.lines = []; this.vbuses = []; this.pool = []; this.active = []; this.log = []; this.missing = [];
    this.stat = { arrivals: 0, boarded: 0, alighted: 0, physStops: [] }; this.waiting = new Map();
    const t0 = performance.now(), B = new MhdBuilder(), inside = (x, z) => !game.playBorder || game.playBorder.inside(x, z);
    const byName = new Map();
    for (const sh of (game.infra && game.infra.busStops) || []) { if (!inside(sh[0], sh[1]) || !sh[3]) continue; const c = B.cand(sh, sh[3]); if (!c) continue; (byName.get(sh[3]) || byName.set(sh[3], []).get(sh[3])).push(c); }
    // zastávka bez prístrešku v opačnom smere (OSM má len jednu stranu): označník na druhej strane cesty (zrkadlo cez os)
    this.extra = [];
    const tdir = (c) => { const p = game.city.lines[c.li].pts, k = c.seg * 2, dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], l = Math.hypot(dx, dz) || 1, sg = c.exit ? 1 : -1; return [dx / l * sg, dz / l * sg]; };
    for (const [nm, cs] of byName) {
      for (const c of cs.slice()) {
        if (c.mirror) continue; const d = tdir(c);
        if (cs.some((o) => o !== c && Math.hypot(o.x - c.x, o.z - c.z) < 90 && (() => { const e = tdir(o); return e[0] * d[0] + e[1] * d[1] < -0.5; })())) continue;
        const dx = c.sh[0] - c.x, dz = c.sh[1] - c.z, mx = c.x - dx, mz = c.z - dz;
        if (game.city.occupied(mx, mz, 0.8)) continue;
        const sh = [mx, mz, c.sh[2] + Math.PI, nm], m = B.cand(sh, nm); if (!m) continue; const e = tdir(m); if (e[0] * d[0] + e[1] * d[1] > -0.5) continue;
        m.mirror = true; cs.push(m); this.extra.push(sh);
      }
    }
    this.byName = byName;
    // autobusová stanica pri Žel. stanici: číslované stojiská (= čísla liniek)
    this.station = this.buildStation(B, byName);
    for (const def of MHD_LINES) {
      const L = this.buildLine(B, def, byName); if (L) this.lines.push(L);
    }
    this.ok = this.lines.length > 0;
    if (!this.ok) return;
    this.timetable();
    this.buildSigns();
    this.buildTime = performance.now() - t0;
    console.log('MHD: ' + this.lines.length + ' liniek, ' + this.vbuses.length + ' autobusov, stavba ' + this.buildTime.toFixed(0) + ' ms');
    console.log(this.table());
  }
  // stojiská: body pri krajnici ciest okolo Žel. stanice, odstup ≥ 16 m, ďaleko od križovatiek
  buildStation(B, byName) {
    const city = this.city = game.city, ref = (byName.get('Žel. stanica') || [])[0];
    const cx = ref ? ref.sh[0] : -3513, cz = ref ? ref.sh[1] : -254, pts = [];
    city.lines.forEach((L, li) => {
      if (!(L.cls >= 3 && L.cls <= 7) || game.nav.ends[li * 2] < 0) return;
      const p = L.pts, n = p.length / 2, hw = ROAD_CLS[L.cls].w / 2; let acc = 0; const tot = game.nav.len[li];
      for (let k = 0; k < n - 1; k++) {
        const x1 = p[k * 2], z1 = p[k * 2 + 1], x2 = p[k * 2 + 2], z2 = p[k * 2 + 3], l = Math.hypot(x2 - x1, z2 - z1); if (l < 1) continue;
        for (let d = 6; d < l - 6; d += 8) {
          const along = acc + d; if (along < 28 || tot - along < 28) continue;
          const x = x1 + (x2 - x1) * d / l, z = z1 + (z2 - z1) * d / l; if (Math.hypot(x - cx, z - cz) > 230) continue;
          for (const side of [1, -1]) {
            const nx = -(z2 - z1) / l * side, nz = (x2 - x1) / l * side, px = x + nx * (hw + 1.3), pz = z + nz * (hw + 1.3);
            if (city.occupied(px, pz, 1.0)) continue;
            pts.push({ x: px, z: pz, rot: Math.atan2(nx, nz), d: Math.hypot(px - cx, pz - cz) });
          }
        }
        acc += l;
      }
    });
    pts.sort((a, b) => a.d - b.d);
    const nums = MHD_LINES.map((l) => l.num), bays = [];
    for (const q of pts) { if (bays.length >= nums.length) break; if (bays.some((b) => Math.hypot(b.x - q.x, b.z - q.z) < 16)) continue; const sh = [q.x, q.z, q.rot, 'AS – stojisko ' + nums[bays.length]]; const c = B.cand(sh, sh[3]); if (!c) continue; c.bay = nums[bays.length]; bays.push(Object.assign(q, { c, num: nums[bays.length] })); }
    return { x: cx, z: cz, bays };
  }
  buildLine(B, def, byName) {
    const names = def.loop ? def.stops.slice() : [...def.stops, ...def.stops.slice(0, -1).reverse().slice(0, -1)];
    const bay = this.station.bays.find((b) => b.num === def.num);
    if (!bay) { this.log.push('linka ' + def.num + ': chýba stojisko'); return null; }
    // poradie od zastávky najbližšej k stanici: stojisko → … → späť ku stojisku
    let i0 = 0, bd = 1e18; names.forEach((nm, i) => { const c = (byName.get(nm) || [])[0]; if (c) { const d = Math.hypot(c.x - bay.c.x, c.z - bay.c.z); if (d < bd) { bd = d; i0 = i; } } });
    const order = [...names.slice(i0), ...names.slice(0, i0)];
    const r = B.chain(order, byName, bay.c);
    if (!r.layer) return null;
    // uzavretie slučky späť na stojisko
    let best = null; for (const p of r.layer) { const l = B.leg(p.c, bay.c); if (!l) continue; if (!best || p.cost + l.len < best.cost) best = { p, l, cost: p.cost + l.len }; }
    if (!best) { this.log.push('linka ' + def.num + ': slučka sa neuzavrie'); return null; }
    const seq = [], legs = [best.l]; for (let n = best.p; n; n = n.back) { seq.push(n.c); if (n.leg) legs.push(n.leg); }
    seq.reverse(); legs.reverse();
    for (const nm of r.skipped) if (!this.missing.includes(nm)) this.missing.push(nm);
    const P = [], pis = [0];
    for (const l of legs) { for (let k = 0; k < l.pts.length; k += 2) { if (P.length && Math.hypot(P[P.length - 2] - l.pts[k], P[P.length - 1] - l.pts[k + 1]) < 0.5) continue; P.push(l.pts[k], l.pts[k + 1]); } pis.push(P.length / 2 - 1); }
    if (Math.hypot(P[0] - P[P.length - 2], P[1] - P[P.length - 1]) < 0.5) P.length -= 2;
    // stojisko je bod 0: posunúť začiatok krivky na stojisko
    // cieľ na tabuli: koncová zastávka aktuálneho smeru
    const termA = def.stops[0], termB = def.stops[def.stops.length - 1];
    let half = i0 >= def.stops.length ? 1 : 0; const stops = seq.map((c, i) => { if (c.name === termB) half = 1; else if (c.name === termA && i > 0) half = 0; return { x: c.x, z: c.z, name: c.name, key: c.key, shelter: c.sh, bay: c.bay || 0, half, pi: pis[i] }; });
    // za koncovou zastávkou sa mení cieľ
    stops.forEach((st, i) => { st.dest = def.loop ? 'Okružná – ' + (stops[(i + 3) % stops.length].name) : (st.name === termB ? termA : st.name === termA ? termB : (st.half ? termA : termB)); });
    stops[0].dest = stops.length > 1 ? stops[1].dest : termB;
    const route = new BusRoute(P, stops);
    return { num: def.num, color: def.color, route, def, uturns: 0 };
  }
  // ---------------------------------------------------------------- cestovný poriadok
  timetable() {
    const { H, P, V, DWELL, LAY } = MHD;
    for (const L of this.lines) {
      const st = L.route.stops, n = st.length, run = [];
      for (let i = 0; i < n; i++) { const a = st[i].s, b = i + 1 < n ? st[i + 1].s : L.route.total; run.push(Math.max(1, b - a) / V); }
      L.runBase = run; L.C0 = run.reduce((a, b) => a + b, 0) + DWELL * (n - 1) + LAY;
      L.keys = new Set(st.filter((s) => !s.bay).map((s) => s.key));
    }
    // intervaly: linky s intervalom 240 s musia pokryť všetky zastávky (každá zastávka ≤ 240 s), ostatné 480 s
    const all = new Set(); for (const L of this.lines) for (const k of L.keys) all.add(k);
    const cov = new Set(); for (const L of this.lines) L.Hd = P;
    while (cov.size < all.size) {
      let best = null, bs = -1;
      for (const L of this.lines) { if (L.Hd === H) continue; let nw = 0; for (const k of L.keys) if (!cov.has(k)) nw++; const extra = Math.ceil(L.C0 / H) - Math.ceil(L.C0 / P); const sc = nw / Math.max(1, extra); if (nw && sc > bs) { bs = sc; best = L; } }
      if (!best) break; best.Hd = H; for (const k of best.keys) cov.add(k);
    }
    // počet autobusov, čas okruhu = N·H (rezerva: polovica do jazdy, polovica do státia na stojisku)
    for (const L of this.lines) {
      L.N = Math.max(1, Math.ceil(L.C0 / L.Hd)); L.C = L.N * L.Hd;
      const slack = L.C - L.C0, runSum = L.runBase.reduce((a, b) => a + b, 0), f = (runSum + slack / 2) / runSum;
      L.lay = LAY + slack / 2; L.run = L.runBase.map((r) => r * f);
      // udalosti okruhu (u od odchodu zo stojiska): príchod a odchod na každej zastávke
      const st = L.route.stops; L.arr = [0]; L.dep = [0]; let u = 0;
      for (let i = 0; i < st.length; i++) { u += L.run[i]; if (i + 1 < st.length) { L.arr.push(u); u += DWELL; L.dep.push(u); } }
      L.arrBay = u; // príchod späť na stojisko (potom státie L.lay)
    }
    // posuny odchodov: rozložiť príchody liniek na spoločných zastávkach (bez súbehu do 30 s)
    const arrAt = (L, phi) => { const m = new Map(); L.route.stops.forEach((s, i) => { if (s.bay) return; const a = []; for (let k = 0; k < P / L.Hd; k++) a.push(((L.arr[i] + phi + k * L.Hd) % P + P) % P); m.set(s.key, a); }); return m; };
    const placed = [];
    for (const L of this.lines.slice().sort((a, b) => b.N - a.N)) {
      let bp = 0, bc = Infinity;
      for (let phi = 0; phi < L.Hd; phi += 10) {
        const A = arrAt(L, phi); let c = 0;
        for (const Q of placed) for (const [k, a] of A) { const b = Q.A.get(k); if (!b) continue; for (const x of a) for (const y of b) { const d = Math.abs(x - y), dd = Math.min(d, P - d); if (dd < 30) c += 30 - dd; } }
        if (c < bc) { bc = c; bp = phi; }
      }
      L.phi = bp; placed.push({ L, A: arrAt(L, bp) });
    }
    // medzery na zastávkach (všetky linky spolu, perióda P)
    const merged = new Map(); for (const Q of placed) for (const [k, a] of Q.A) { const m = merged.get(k) || []; m.push(...a); merged.set(k, m); }
    this.gaps = new Map(); let worst = 0;
    for (const [k, a] of merged) { a.sort((x, y) => x - y); let g = 0; for (let i = 0; i < a.length; i++) g = Math.max(g, (i + 1 < a.length ? a[i + 1] : a[0] + P) - a[i]); this.gaps.set(k, g); worst = Math.max(worst, g); }
    this.worstGap = worst;
    // virtuálne autobusy
    this.vbuses = [];
    for (const L of this.lines) for (let j = 0; j < L.N; j++) this.vbuses.push({ line: L, j, dep0: L.phi + j * L.Hd, phys: null, lost: false, id: this.vbuses.length, pax: 3 + (j % 4) });
  }
  table() {
    const rows = this.lines.map((L) => `linka ${String(L.num).padStart(2)}  H=${L.Hd}s  φ=${L.phi}s  N=${L.N}  okruh=${Math.round(L.C)}s  ${Math.round(L.route.total)} m  zastávok ${L.route.stops.length - 1}`);
    return 'MHD cestovný poriadok (P=' + MHD.P + ' s, najväčšia medzera na zastávke ' + Math.round(this.worstGap) + ' s)\n' + rows.join('\n') + (this.missing.length ? '\nchýbajúce/nedostupné zastávky: ' + this.missing.join(', ') : '');
  }
  // stav virtuálneho autobusu v čase t: poloha s na trase, státie, index zastávky
  vstate(vb, t = this.t) {
    const L = vb.line, u = (((t - vb.dep0) % L.C) + L.C) % L.C, st = L.route.stops, n = st.length;
    if (u >= L.arrBay) return { s: 0, dwell: true, i: 0, u, tGo: t + (L.C - u) };
    let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (L.dep[m] <= u) lo = m; else hi = m - 1; }
    const i = lo; // posledný odchod zo zastávky i
    if (i + 1 < n && u >= L.arr[i + 1]) return { s: st[i + 1].s, dwell: true, i: i + 1, u, tGo: t + (L.dep[i + 1] - u) };
    const nextArr = i + 1 < n ? L.arr[i + 1] : L.arrBay;
    const s0 = st[i].s, s1 = i + 1 < n ? st[i + 1].s : L.route.total, f = (u - L.dep[i]) / Math.max(0.01, nextArr - L.dep[i]);
    // plynulé rozbehnutie a brzdenie (smoothstep)
    const e = f * f * (3 - 2 * f);
    return { s: L.route.wrap(s0 + (s1 - s0) * e), dwell: false, i, u };
  }
  // plánovaný odchod zo zastávky st pre autobus vb (absolútny čas, najbližší k teraz)
  schedDep(vb, st) {
    const L = vb.line, i = st.i, d = st.bay ? L.C : L.dep[i]; let t = vb.dep0 + Math.round((this.t - vb.dep0 - d) / L.C) * L.C + d;
    return t;
  }
  // ---------------------------------------------------------------- zásobník 3D autobusov
  makeBus() { const b = new Car(0, 0, 0, false, 'bus', 3 + this.pool.length); b.mhdPool = true; this.sleep(b); this.pool.push(b); return b; }
  sleep(b) { if (game.vehicles.includes(b)) game.vehicles.splice(game.vehicles.indexOf(b), 1); game.physics.removeBody(b.body); b.root.visible = false; b.sleeping = true; b.traffic = null; b.driver = null; }
  wake(b, x, z, yaw) {
    const B = b.body; B.position.set(game.world.localX(x), b.spawnY, game.world.localZ(z)); B.quaternion.setFromEuler(0, yaw, 0); B.velocity.set(0, 0, 0); B.angularVelocity.set(0, 0, 0);
    if (!game.physics.bodies.includes(B)) game.physics.addBody(B); B.wakeUp && B.wakeUp(); b.syncPrev(); b.root.visible = true; b.sleeping = false; b.doorOpen = 0; b.doorWant = false;
    if (!game.vehicles.includes(b)) game.vehicles.push(b);
  }
  spawnPhys(vb, vs) {
    let b = this.pool.find((x) => x.sleeping && !x.destroyed); if (!b) return null;
    const R = vb.line.route, s = vs.s, a = R.at(s, [0, 0]), dr = R.dir(s, [0, 0]);
    this.wake(b, a[0], a[1], Math.atan2(-dr[0], -dr[1]));
    b.setBusSign(vb.line.num, R.stops[vs.i].dest || ''); b.setBusPax(vb.pax);
    const d = new BusDriver(b, vb, s); vb.phys = d; d.nextStop = vs.dwell ? R.stops[vs.i] : R.nextStopAfter(s);
    if (vs.dwell) d.stop = this.arrive(d, d.nextStop, true);
    this.active.push(d); return d;
  }
  despawnPhys(d) { const vb = d.vb; if (d.stop) this.releaseBoarders(d.stop); this.sleep(d.v); d.dead = true; vb.phys = null; vb.pax = d.v.paxCount || vb.pax; this.active = this.active.filter((x) => x !== d); }
  onLost(d) {
    const vb = d.vb; vb.phys = null; vb.lost = true; vb.lostAt = this.t; this.active = this.active.filter((x) => x !== d);
    const i = this.pool.indexOf(d.v); if (i >= 0) this.pool.splice(i, 1); d.v.mhdPool = false;
    this.needPool = true; // náhrada do zásobníka (vytvorí sa, keď je hráč ďaleko od kamery autobusov)
  }
  // ---------------------------------------------------------------- zastávka: výstup a nástup
  arrive(drv, st, spawned) {
    const vb = drv.vb, v = drv.v, now = this.t, isBay = !!st.bay;
    const tGo = isBay ? Math.max(now + 12, Math.min(this.schedDep(vb, st), now + 200)) : Math.max(now + 8, Math.min(this.schedDep(vb, st), now + 45));
    const S = { st, t0: now, tGo, out: [], inn: [], left: 0, boardT: 0 };
    v.setBusSign(vb.line.num, st.dest || '');
    const near = v.body.position.distanceTo(game.focusPos) < 160;
    // výstup: na stojisku všetci, inak 1–2 (aspoň 1)
    const nOut = isBay ? Math.max(1, v.paxCount) : Math.max(1, Math.min(v.paxCount, randInt(1, 2)));
    S.left = nOut; v.setBusPax(Math.max(0, v.paxCount - nOut));
    if (near && !spawned) {
      const q = v.bodyQuat(_q1), sh = st.shelter;
      for (let i = 0; i < nOut && game.civilians.length < 70; i++) {
        const p = _v1.set(2.1, 0, (v.busDoorZ || [-4.1, 0.95])[(i + 1) % 2]).applyQuaternion(q).add(tv(v.body.position, _v2));
        const ax = game.world.absX(p.x), az = game.world.absZ(p.z), W = this.walkLine(sh, i % 2 ? 1 : -1);
        const c = new Civilian(W, 0); c.body.position.set(p.x, c.body.position.y, p.z); c.target = 1; c.waitT = rand(2, 6); c.mhdIgnore = true; S.out.push(c);
      }
    }
    // nástup: čakajúci na zastávke idú k predným dverám; aspoň 1 (ak nikto nečaká, príde z blízka)
    const w = this.waiting.get(st.key) || [];
    let boarders = w.filter((c) => !c.dead && game.civilians.includes(c) && c.state !== 'flee');
    if (near && !spawned && !boarders.length) { const c = this.spawnWaiting(st, 9); if (c) boarders = [c]; }
    if (near && !spawned) {
      const q = v.bodyQuat(_q1), p = _v1.set(1.9, 0, (v.busDoorZ || [-4.1])[0]).applyQuaternion(q).add(tv(v.body.position, _v2)), dx = game.world.absX(p.x), dz = game.world.absZ(p.z);
      for (const c of boarders) { const cp = c.body.position, cx = game.world.absX(cp.x), cz = game.world.absZ(cp.z); c.line = [cx, cz, dx, dz]; c.target = 1; c.waitT = 0; c.boarding = S; c.speed = rand(1.3, 1.7); S.inn.push(c); }
      this.waiting.delete(st.key);
    }
    S.nIn = Math.max(1, S.inn.length || randInt(1, 3));
    if (!near || spawned) { v.setBusPax(Math.min(10, v.paxCount + S.nIn)); S.inn = []; }
    this.stat.arrivals++; this.stat.alighted += nOut; this.stat.boarded += S.nIn;
    if (near && !spawned) this.stat.physStops.push({ line: vb.line.num, name: st.name, bay: st.bay || 0, out: S.out.length, inn: S.inn.length, t: Math.round(now), late: Math.round(now - (this.schedDep(vb, st) - (st.bay ? vb.line.lay : MHD.DWELL))) });
    this.lastStop = st.name;
    return S;
  }
  // priebeh nástupu; vráti true, kým sa ešte nastupuje
  boardTick(drv, S, dt) {
    if (!S.inn.length) return false;
    S.boardT += dt; const v = drv.v;
    const q = v.bodyQuat(_q1), door = _v1.set(1.9, 0, (v.busDoorZ || [-4.1])[0]).applyQuaternion(q).add(tv(v.body.position, _v2));
    for (let i = S.inn.length - 1; i >= 0; i--) {
      const c = S.inn[i], gone = c.dead || !game.civilians.includes(c) || c.state === 'flee';
      if (gone) { S.inn.splice(i, 1); continue; }
      const d = Math.hypot(c.body.position.x - door.x, c.body.position.z - door.z);
      if (v.doorOpen > 0.8 && (d < 1.6 || S.boardT > 15)) { // nastúpil
        c.removeFromWorld(); const k = game.civilians.indexOf(c); if (k >= 0) game.civilians.splice(k, 1);
        S.inn.splice(i, 1); v.setBusPax(Math.min(10, v.paxCount + 1)); this.stat.boardedPhys = (this.stat.boardedPhys || 0) + 1;
      }
    }
    return S.inn.length > 0;
  }
  // chodník pri prístrešku: od miesta čakania pozdĺž cesty (side = smer)
  walkLine(sh, side) { const fx = -Math.sin(sh[2]), fz = -Math.cos(sh[2]), ax = Math.cos(sh[2]), az = -Math.sin(sh[2]), x0 = sh[0] + fx * 0.9, z0 = sh[1] + fz * 0.9, a = rand(2, 5) * side, b = rand(22, 32) * side; return [x0 + ax * a, z0 + az * a, x0 + ax * b, z0 + az * b]; }
  inView(v) { const cam = game.camera, fr = this._fr || (this._fr = new THREE.Frustum()), m = this._m || (this._m = new THREE.Matrix4()); m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(m); return fr.containsPoint(v.body.position); }
  releaseBoarders(S) { for (const c of S.inn || []) { c.boarding = null; c.target = 0; } if (S.inn) S.inn.length = 0; }
  // čakajúci na zastávke: príde z bodu mimo pohľadu kamery (alebo za prístreškom)
  spawnWaiting(st, rMax = 30) {
    if (game.civilians.length >= 70) return null;
    const sh = st.shelter, cam = game.camera, fr = this._fr || (this._fr = new THREE.Frustum()), m = this._m || (this._m = new THREE.Matrix4());
    m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(m);
    let pick = null;
    for (let k = 0; k < 10; k++) {
      const a = sh[2] + rand(-1.3, 1.3), r = rand(Math.min(6, rMax), rMax), x = sh[0] + Math.sin(a) * r, z = sh[1] + Math.cos(a) * r;
      if (game.city.occupied(x, z, 0.4)) continue;
      const p = _v3.set(game.world.localX(x), 1, game.world.localZ(z)); pick = [x, z]; if (!fr.containsPoint(p)) break;
    }
    if (!pick) pick = [sh[0] + Math.sin(sh[2]) * 1.5, sh[1] + Math.cos(sh[2]) * 1.5];
    const rr = rand(-1.6, 1.6), wx = sh[0] - Math.sin(sh[2]) * 0.9 + Math.cos(sh[2]) * rr, wz = sh[1] - Math.cos(sh[2]) * 0.9 - Math.sin(sh[2]) * rr;
    const c = new Civilian([pick[0], pick[1], wx, wz], 0); c.target = 1; c.waitT = 1e6; c.mhdWait = st.key; c.mhdIgnore = true;
    const w = this.waiting.get(st.key) || []; w.push(c); this.waiting.set(st.key, w); return c;
  }
  // ---------------------------------------------------------------- tabule: čísla liniek na zastávkach, stojiská stanice
  buildSigns() {
    const served = new Map(); for (const L of this.lines) for (const s of L.route.stops) { if (s.bay) continue; const e = served.get(s.key) || { sh: s.shelter, nums: new Set() }; e.nums.add(L.num); served.set(s.key, e); }
    const items = [...served.values()].map((e) => ({ x: e.sh[0], z: e.sh[1], rot: e.sh[2], nums: [...e.nums].sort((a, b) => a - b), bay: 0 }));
    for (const b of this.station.bays) items.push({ x: b.x, z: b.z, rot: b.rot, nums: [b.num], bay: b.num });
    const col = (n) => (MHD_LINES.find((l) => l.num === n) || {}).color || '#555';
    const cells = items.length, per = 16, W = 1024, cw = W / per, ch = cw, rows = Math.ceil(cells / per);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = rows * ch; const g = cv.getContext('2d');
    items.forEach((it, i) => {
      const x0 = (i % per) * cw, y0 = Math.floor(i / per) * ch;
      g.fillStyle = '#fff'; g.fillRect(x0 + 1, y0 + 1, cw - 2, ch - 2);
      if (it.bay) { g.fillStyle = col(it.bay); g.fillRect(x0 + 4, y0 + 4, cw - 8, ch - 8); g.fillStyle = '#fff'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillText(String(it.bay), x0 + cw / 2, y0 + ch / 2 + 12); g.font = 'bold 9px sans-serif'; g.fillText('STOJISKO', x0 + cw / 2, y0 + 14); return; }
      const n = it.nums.length, cols = n > 4 ? 3 : 2, bw = (cw - 6) / cols, bh = Math.min(22, (ch - 18) / Math.ceil(n / cols));
      g.fillStyle = '#0d3b66'; g.font = 'bold 10px sans-serif'; g.textAlign = 'center'; g.fillText('MHD', x0 + cw / 2, y0 + 12);
      it.nums.forEach((num, j) => { const bx = x0 + 3 + (j % cols) * bw, by = y0 + 16 + Math.floor(j / cols) * bh; g.fillStyle = col(num); g.fillRect(bx + 1, by + 1, bw - 2, bh - 2); g.fillStyle = '#fff'; g.font = 'bold ' + Math.round(bh * 0.7) + 'px sans-serif'; g.fillText(String(num), bx + bw / 2, by + bh * 0.78); });
    });
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const plateMat = new THREE.MeshLambertMaterial({ map: tex }), poleMat = MAT.metal || new THREE.MeshLambertMaterial({ color: 0x8a8d90 });
    const pos = [], uv = [], idx = [], pp = [];
    items.forEach((it, i) => {
      // tabuľka 0,5 × 0,5 m na stĺpiku vedľa prístrešku (zastávka) alebo 0,8 m na stojisku; obojstranná
      const sz = it.bay ? 0.8 : 0.5, side = it.bay ? 0 : 2.6, h = it.bay ? 2.6 : 2.3;
      const fx = Math.sin(it.rot), fz = Math.cos(it.rot), rx = Math.cos(it.rot), rz = -Math.sin(it.rot);
      const x = it.x + rx * side, z = it.z + rz * side, y = game.groundY ? game.groundY(x, z) : 0;
      const u0 = (i % per) / per, v0 = 1 - (Math.floor(i / per) + 1) / rows, u1 = u0 + 1 / per, v1 = v0 + 1 / rows;
      for (const s of [1, -1]) {
        const b = pos.length / 3, ox = fx * 0.03 * s, oz = fz * 0.03 * s;
        const P4 = [[-sz / 2, h - sz / 2], [sz / 2, h - sz / 2], [sz / 2, h + sz / 2], [-sz / 2, h + sz / 2]];
        for (const [a, yy] of P4) pos.push(game.world.localX(x + rx * a * s + ox), y + yy, game.world.localZ(z + rz * a * s + oz));
        uv.push(u0, v0, u1, v0, u1, v1, u0, v1); idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
      pp.push([x, y, z, h + sz / 2]);
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const plates = new THREE.Mesh(geo, plateMat); plates.frustumCulled = false;
    const poleG = new THREE.CylinderGeometry(0.04, 0.04, 1, 6), poles = new THREE.InstancedMesh(poleG, poleMat, pp.length), mm = new THREE.Matrix4();
    pp.forEach(([x, y, z, h], i) => { mm.makeScale(1, h, 1).setPosition(game.world.localX(x), y + h / 2, game.world.localZ(z)); poles.setMatrixAt(i, mm); });
    poles.frustumCulled = false;
    // vodorovné značenie stojísk (žltý obdĺžnik na vozovke)
    const bayM = new THREE.MeshBasicMaterial({ color: 0xf2c200, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), bp = [], bi = [];
    for (const b of this.station.bays) {
      const R = this.lines.find((L) => L.num === b.num); if (!R) continue; const st = R.route.stops[0], c = R.route.at(st.s, [0, 0]), d = R.route.dir(st.s, [0, 0]);
      const y = (game.groundY ? game.groundY(c[0], c[1]) : 0) + 0.04, L2 = 7, W2 = 1.5, nx = -d[1], nz = d[0];
      for (const [ax, az, w] of [[d[0] * L2, d[1] * L2, 0.15], [-d[0] * L2, -d[1] * L2, 0.15]]) { const k = bp.length / 3; const cx = c[0] + ax, cz = c[1] + az; for (const [s1, s2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bp.push(game.world.localX(cx + nx * W2 * s1 + d[0] * w * s2), y, game.world.localZ(cz + nz * W2 * s1 + d[1] * w * s2)); bi.push(k, k + 2, k + 1, k, k + 3, k + 2); }
      for (const s1 of [-1, 1]) { const k = bp.length / 3; for (const [a, w] of [[-L2, -0.08], [L2, -0.08], [L2, 0.08], [-L2, 0.08]]) bp.push(game.world.localX(c[0] + d[0] * a + nx * (W2 * s1 + w)), y, game.world.localZ(c[1] + d[1] * a + nz * (W2 * s1 + w))); bi.push(k, k + 2, k + 1, k, k + 3, k + 2); }
    }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setIndex(bi);
    const baysMesh = new THREE.Mesh(bg, bayM); baysMesh.frustumCulled = false; baysMesh.renderOrder = 2; bayM.side = THREE.DoubleSide;
    this.signGroup = new THREE.Group(); this.signGroup.add(plates, poles, baysMesh); game.scene.add(this.signGroup);
    this.signItems = items.length;
  }
  // ---------------------------------------------------------------- beh
  update(dt) {
    if (!this.ok) return;
    this.t += dt;
    for (const d of this.active.slice()) d.update(dt);
    // čakajúci, ktorí sa rozutekali/zmizli
    this.wt = (this.wt || 0) - dt; if (this.wt > 0) return; this.wt = 0.25;
    for (const [k, w] of this.waiting) { const a = w.filter((c) => !c.dead && game.civilians.includes(c) && c.state !== 'flee'); if (a.length) this.waiting.set(k, a); else this.waiting.delete(k); }
    const fp = game.focusPos, fx = game.world.absX(fp.x), fz = game.world.absZ(fp.z);
    // náhradné autobusy na stanici: stratený autobus sa vráti do poriadku na ďalšom odchode zo stojiska
    for (const vb of this.vbuses) if (vb.lost) { const vs = this.vstate(vb); if (vs.i === 0 && vs.dwell && this.t - vb.lostAt > 5) vb.lost = false; }
    // fyzické autobusy ďaleko od hráča → späť do virtuálneho režimu
    for (const d of this.active.slice()) {
      const p = d.v.body.position, dist = Math.hypot(p.x - fp.x, p.z - fp.z);
      if (d.v === game.player.inVehicle) continue;
      if (dist > MHD.R_OFF || (!d.stop && d.noProg > 20 && (dist > 70 || !this.inView(d.v))) || (!d.stop && d.noProg > 45)) this.despawnPhys(d);
    }
    // virtuálne autobusy blízko hráča → 3D autobus (najbližšie majú prednosť)
    const cand = [];
    for (const vb of this.vbuses) {
      if (vb.phys || vb.lost) continue;
      const vs = this.vstate(vb), a = vb.line.route.at(vs.s, _bp1), dist = Math.hypot(a[0] - fx, a[1] - fz);
      if (dist < MHD.R_ON) cand.push({ vb, vs, dist, x: a[0], z: a[1] });
      // čakajúci na zastávke pred príchodom autobusu (v okolí hráča)
      if (!vs.dwell && dist < 400) { const R = vb.line.route, ns = R.stops[(vs.i + 1) % R.stops.length]; if (!ns.bay && R.dist(vs.s, ns.s) < 160 && Math.hypot(ns.x - fx, ns.z - fz) < 200 && !(this.waiting.get(ns.key) || []).length) this.spawnWaiting(ns); }
    }
    cand.sort((a, b) => a.dist - b.dist);
    for (const c of cand) {
      if (!this.pool.some((b) => b.sleeping && !b.destroyed)) { if (this.pool.length < MHD.POOL + 1) this.makeBus(); else break; }
      // voľné miesto (žiadne vozidlo bližšie ako 13 m)
      const lx = game.world.localX(c.x), lz = game.world.localZ(c.z);
      if (game.vehicles.some((v) => !v.sleeping && Math.hypot(v.body.position.x - lx, v.body.position.z - lz) < 13)) continue;
      if (this.active.length >= MHD.POOL) break;
      this.spawnPhys(c.vb, c.vs);
    }
    if (this.needPool && this.pool.length < MHD.POOL + 1 && !this.active.length) { this.makeBus(); this.needPool = false; }
  }
}

Game.prototype.initBus = function () {
  this.mhd = new MhdSystem();
  this.busLine = this.mhd; // spätná kompatibilita (update volá 098t_street.js)
  // zásobník 3D autobusov vopred (bez sekania počas hry; materiály pripraví prewarm)
  if (this.mhd.ok) for (let i = 0; i < MHD.POOL + 1; i++) this.mhd.makeBus();
};
