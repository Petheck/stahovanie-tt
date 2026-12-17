// Kópia modelu autobusu MHD z hra/dev/src/098u_bus.js (Car.prototype.buildBus) – v hre sa používa priamo odtiaľ.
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
