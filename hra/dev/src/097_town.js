
// =====================================================================
//  MESTEČKO BRALOVCE, DIAĽNICA S TUNELOM, ZJAZD K TAJNEJ ZÁKLADNI,
//  OBYVATELIA A PREMÁVKA
// =====================================================================
const TOWN = { x0: -2400, x1: -1400, cross: [-2250, -1950, -1650], nz: HIGHWAY_Z - 180, sz: HIGHWAY_Z + 180, rbx: -2420 };
const TUNNEL_X = 6000;
// zaparkované civilné autá [x, posun od osi diaľnice, natočenie]
const TOWN_PARKED = [[-2120, 6, -Math.PI / 2], [-1820, -6, Math.PI / 2], [-2320, 6, -Math.PI / 2], [-1700, 6, -Math.PI / 2], [-1232, -74, Math.PI], [-1224, -74, Math.PI]];

World.prototype._isBaseArea = function (ax, az) {
  if (ax > BASE.minX - 40 && ax < BASE.maxX + 40 && az > BASE.minZ - 40 && az < BASE.maxZ + 40) return true;
  if (Math.abs(ax - GATE_ABS.x) < 16 && az > BASE.maxZ && az < HIGHWAY_Z) return true; // lesná prístupová cesta
  if (Math.abs(az - HIGHWAY_Z) < 24 && ax > TOWN.rbx - 40 && ax < TUNNEL_X + 30) return true; // diaľnica
  if (ax > -260 && ax < 20 && az > HIGHWAY_Z - 60 && az < HIGHWAY_Z) return true; // zjazd
  if (ax > TOWN.rbx - 60 && ax < TOWN.x1 + 40 && az > TOWN.nz - 50 && az < TOWN.sz + 50) return true; // mesto
  if (ax > -1310 && ax < -1170 && az > HIGHWAY_Z - 100 && az < HIGHWAY_Z) return true; // benzínka
  if (ax > TUNNEL_X - 80 && az > HIGHWAY_Z - 400 && az < HIGHWAY_Z + 400 && ax < TUNNEL_X + 700) return true; // hory
  return false;
};
// lesy maskujúce základňu: pás okolo plotu a okolo prístupovej cesty
World.prototype._isForest = function (ax, az) {
  if (this._isBaseArea(ax, az)) return false;
  const ring = ax > BASE.minX - 200 && ax < BASE.maxX + 200 && az > BASE.minZ - 200 && az < BASE.maxZ + 200;
  const road = Math.abs(ax) < 230 && az > BASE.maxZ && az < HIGHWAY_Z - 40;
  return ring || road;
};

// ---------------------------------------------------------------- stavby
Base.prototype.roadSeg = function (x1, z1, x2, z2, w, mat = MAT.asphalt, y = 0.033) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  this.surface(mat, (x1 + x2) / 2, (z1 + z2) / 2, len + w * 0.3, w, y, 8, -Math.atan2(z2 - z1, x2 - x1));
  this.mapOuter('road', (x1 + x2) / 2, (z1 + z2) / 2, len + w * 0.3, w, -Math.atan2(z2 - z1, x2 - x1));
};
Base.prototype.tinted = function (k) {
  if (!MAT.townWin) MAT.townWin = [0xe8dcc4, 0xc9d8e0, 0xe6c9b0, 0xd5e0c6, 0xf0e6d0].map((c) => { const m = MAT.windows.clone(); m.color = new THREE.Color(c); return m; });
  return MAT.townWin[k % MAT.townWin.length];
};
Base.prototype.shop = function (x, z, ry, name, k) {
  const t = this.part(x, z, ry), floors = 2 + (k % 2), H = floors * 3.4;
  t.add(boxGeo(16, H, 12, 16, 6.8), this.tinted(k), 0, H / 2, 0);
  t.add(boxGeo(16.6, 0.5, 12.6), MAT.metalDark, 0, H + 0.25, 0);
  t.add(new THREE.BoxGeometry(11, 2.4, 0.1), MAT.glass, -1.5, 1.4, -6.03);
  t.add(new THREE.BoxGeometry(1.6, 2.4, 0.1), MAT.wood, 5.5, 1.3, -6.03);
  const aw = [MAT.red, MAT.contBlue, MAT.contGreen, MAT.yellow][k % 4];
  t.add(new THREE.BoxGeometry(14, 0.15, 2.2).rotateX(-0.25), aw, -1, 3.0, -7.0);
  t.col(0, H / 2, 0, 16, H, 12);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.1), new THREE.MeshStandardMaterial({ map: textTex(512, 64, (g, w, h) => { g.fillStyle = ['#7a1d18', '#1d3f73', '#2f4f2f', '#5a3a12'][k % 4]; g.fillRect(0, 0, w, h); g.fillStyle = '#f6eed8'; g.font = 'bold 44px Georgia, serif'; g.textAlign = 'center'; g.fillText(name, w / 2, 47); }), emissive: 0x111111 }));
  const c = Math.cos(ry), s = Math.sin(ry);
  sign.position.set(x + (-1) * c + (-6.08) * s, 3.75, z - (-1) * s + (-6.08) * c); sign.rotation.y = ry + Math.PI; this.group.add(sign);
  this.mapOuter('building', x, z, 16, 12, ry);
};
Base.prototype.panel = function (x, z, ry, floors, k) {
  const t = this.part(x, z, ry), H = floors * 3;
  t.add(boxGeo(30, H, 12, 16, 6), this.tinted(k + 1), 0, H / 2, 0);
  t.add(boxGeo(30.4, 0.6, 12.4), MAT.concrete, 0, H + 0.3, 0);
  for (const lx of [-8, 8]) { t.add(new THREE.BoxGeometry(3, 0.25, 2), MAT.concrete, lx, 2.8, -7); t.add(new THREE.BoxGeometry(2, 2.6, 0.1), MAT.glassDark, lx, 1.3, -6.03); }
  t.add(new THREE.BoxGeometry(2, 1.2, 1.4), MAT.metal, 10, H + 1.2, 2);
  t.col(0, H / 2, 0, 30, H, 12);
  this.mapOuter('building', x, z, 30, 12, ry);
};
Base.prototype.church = function (x, z) {
  const W = MAT.house[2];
  this.box(W, x, 5.5, z, 12, 11, 24, 0, true, 4, 3.2);
  const sh = new THREE.Shape(); sh.moveTo(-6.8, 0); sh.lineTo(6.8, 0); sh.lineTo(0, 5); sh.lineTo(-6.8, 0);
  const rg = new THREE.ExtrudeGeometry(sh, { depth: 24.6, bevelEnabled: false }); rg.translate(0, 0, -12.3); scaleUV(rg, 0.4);
  this.add(rg, MAT.roofTile, x, 11, z); this.collider(x, 13, z, 9, 4, 24);
  this.box(W, x, 12, z + 14, 7, 24, 7, 0, true, 4, 3.2);
  this.add(new THREE.ConeGeometry(5, 12, 4), MAT.roofGrey, x, 30, z + 14, 0, Math.PI / 4, 0);
  this.add(new THREE.BoxGeometry(0.3, 3, 0.3), MAT.yellow, x, 37.5, z + 14); this.add(new THREE.BoxGeometry(1.6, 0.3, 0.3), MAT.yellow, x, 38, z + 14);
  this.add(new THREE.CylinderGeometry(1.4, 1.4, 0.2, 18).rotateX(Math.PI / 2), MAT.white, x, 19, z + 17.6);
  for (let i = 0; i < 4; i++) this.add(new THREE.BoxGeometry(1.1, 3.2, 0.2), MAT.glassDark, x + (i % 2 ? 6.05 : -6.05), 6, z - 8 + i * 4.5, 0, Math.PI / 2, 0);
  this.add(new THREE.BoxGeometry(2.4, 3.6, 0.2), MAT.wood, x, 1.8, z + 17.55);
  this.mapOuter('building', x, z + 3, 12, 31);
};
Base.prototype.townHall = function (x, z) {
  this.box(this.tinted(4), x, 6, z, 32, 12, 16, 0, true, 16, 6);
  this.add(boxGeo(33, 0.8, 17), MAT.concrete, x, 12.4, z);
  for (let i = 0; i < 6; i++) { this.add(new THREE.CylinderGeometry(0.5, 0.55, 8, 10), MAT.white, x - 10 + i * 4, 4, z + 9.5); this.collider(x - 10 + i * 4, 4, z + 9.5, 1, 8, 1); }
  this.add(boxGeo(24, 0.8, 3), MAT.white, x, 8.4, z + 9.5);
  this.box(this.tinted(4), x, 15.5, z, 5, 6, 5, 0, true, 4, 3);
  this.add(new THREE.CylinderGeometry(1.1, 1.1, 0.2, 16).rotateX(Math.PI / 2), MAT.white, x, 16, z + 2.6);
  this.add(new THREE.ConeGeometry(3.8, 4, 4), MAT.roofGrey, x, 20.5, z, 0, Math.PI / 4, 0);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.3), new THREE.MeshStandardMaterial({ map: textTex(512, 56, (g, w, h) => { g.fillStyle = '#e9e2cf'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b2b2b'; g.font = 'bold 38px Georgia, serif'; g.textAlign = 'center'; g.fillText('MESTSKÝ ÚRAD BRALOVCE', w / 2, 40); }) }));
  sign.position.set(x, 9.8, z + 11.02); this.group.add(sign);
  this.mapOuter('building', x, z, 32, 16);
};
Base.prototype.gasStation = function (gx, gz) {
  this.surface(MAT.concrete, gx, gz, 70, 46, 0.04, 10); this.mapOuter('apron', gx, gz, 70, 46);
  this.add(boxGeo(24, 0.9, 14), MAT.white, gx - 8, 5.7, gz + 6);
  this.add(boxGeo(24.2, 0.32, 14.2), MAT.red, gx - 8, 5.15, gz + 6);
  for (let i = 0; i < 6; i++) this.add(boxGeo(1.4, 0.04, 1.4), MAT.lightWhite, gx - 16 + (i % 3) * 8, 5.22, gz + 2 + Math.floor(i / 3) * 8);
  for (const [dx, dz] of [[-17, 1], [1, 1], [-17, 11], [1, 11]]) { this.add(new THREE.CylinderGeometry(0.3, 0.3, 5.2, 10), MAT.white, gx + dx, 2.6, gz + dz); this.collider(gx + dx, 2.6, gz + dz, 0.6, 5.2, 0.6); }
  for (const dx of [-12, -4]) {
    this.add(boxGeo(1.4, 0.25, 6), MAT.concrete, gx + dx, 0.12, gz + 6);
    for (const dz of [-1.5, 1.5]) {
      this.add(boxGeo(0.8, 1.8, 0.55), MAT.white, gx + dx, 1.15, gz + 6 + dz);
      this.add(boxGeo(0.82, 0.35, 0.57), MAT.red, gx + dx, 1.9, gz + 6 + dz);
      this.add(boxGeo(0.5, 0.3, 0.6), MAT.glassDark, gx + dx, 1.4, gz + 6 + dz);
      this.collider(gx + dx, 1.0, gz + 6 + dz, 0.9, 2.0, 0.7);
    }
  }
  this.box(MAT.windows, gx + 18, 2.4, gz - 8, 16, 4.8, 10, 0, true, 16, 8);
  this.add(boxGeo(16.6, 0.5, 10.6), MAT.red, gx + 18, 5.05, gz - 8);
  this.add(boxGeo(3, 2.4, 0.08), MAT.glass, gx + 18, 1.2, gz - 2.96);
  this.mapOuter('building', gx + 18, gz - 8, 16, 10);
  const shopSign = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.5), new THREE.MeshStandardMaterial({ map: textTex(512, 56, (g, w) => { g.fillStyle = '#b8261d'; g.fillRect(0, 0, w, 56); g.fillStyle = '#fff'; g.font = 'bold 40px Arial'; g.textAlign = 'center'; g.fillText('BENZÍNA · POTRAVINY · KÁVA', w / 2, 42); }), emissive: 0x331010 }));
  shopSign.position.set(gx - 8, 5.7, gz + 13.12); this.group.add(shopSign);
  this.add(boxGeo(0.6, 8, 0.6), MAT.metal, gx - 30, 4, HIGHWAY_Z - 12); this.collider(gx - 30, 4, HIGHWAY_Z - 12, 0.7, 8, 0.7);
  const price = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4, 0.4), [MAT.red, MAT.red, MAT.red, MAT.red, new THREE.MeshStandardMaterial({ map: textTex(160, 200, (g, w, h) => { g.fillStyle = '#b8261d'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'bold 26px Arial'; g.textAlign = 'center'; g.fillText('BENZÍNA', w / 2, 34); g.fillStyle = '#111'; g.fillRect(14, 50, w - 28, 136); g.fillStyle = '#ffd24a'; g.font = 'bold 24px monospace'; g.textAlign = 'left'; ['N95  1,62', 'N98  1,74', 'NAFTA 1,55', 'LPG   0,79'].forEach((t, i) => g.fillText(t, 22, 82 + i * 30)); }), emissive: 0x222222 }), MAT.red]);
  price.position.set(gx - 30, 8.5, HIGHWAY_Z - 12); price.castShadow = true; this.group.add(price);
};
Base.prototype.lamp = function (x, z, side) {
  this.add(new THREE.CylinderGeometry(0.12, 0.16, 8, 6), MAT.metal, x, 4, z);
  this.add(boxGeo(0.25, 0.1, 1.8), MAT.metal, x, 8, z + side * 0.8);
  this.add(boxGeo(0.4, 0.05, 0.7), MAT.lightWhite, x, 7.93, z + side * 1.5);
  this.collider(x, 4, z, 0.35, 8, 0.35, 0, 0, 0, 'pole');
};
Base.prototype.buildTown = function () {
  const HZ = HIGHWAY_Z;
  // diaľnica: od kruhového objazdu v meste až po tunel v horách
  const hx0 = TOWN.rbx + 18, hx1 = TUNNEL_X + 4;
  this.surface(MAT.asphalt, (hx0 + hx1) / 2, HZ, hx1 - hx0, 16, 0.03, 8); this.mapOuter('road', (hx0 + hx1) / 2, HZ, hx1 - hx0, 16);
  for (let x = hx0 + 10; x < hx1 - 10; x += 14) this.add(planeGeo(7, 0.22, 1), MAT.paintLine, x + 3.5, 0.06, HZ);
  for (const s of [-1, 1]) this.add(planeGeo(hx1 - TOWN.x1, 0.25, 1), MAT.paintLine, (TOWN.x1 + hx1) / 2, 0.06, HZ + s * 7.4);
  // zjazd k „lesnej ceste“ – nenápadný, bez značenia základne
  this.roadSeg(-230, HZ - 11, -40, HZ - 11, 6);
  const curve = [[-40, HZ - 11], [-22, HZ - 15], [-10, HZ - 24], [-3, HZ - 36], [0, HZ - 50]];
  for (let i = 0; i < curve.length - 1; i++) this.roadSeg(curve[i][0], curve[i][1], curve[i + 1][0], curve[i + 1][1], 9);
  this.sign(-238, HZ - 17, Math.PI / 2, 3.2, 1.5, (g, w, h) => { g.fillStyle = '#2f5a2c'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f2ea'; g.font = 'bold 32px Arial'; g.textAlign = 'center'; g.fillText('LESNÁ SPRÁVA', w / 2, 46); g.font = '20px Arial'; g.fillText('Služobná cesta – vjazd zakázaný', w / 2, 84); });
  // kruhový objazd na západnom konci (v meste)
  const rb = new THREE.CircleGeometry(21, 32); rb.rotateX(-Math.PI / 2); scaleUV(rb, 2.5);
  this.add(rb, MAT.asphaltS, TOWN.rbx, 0.034, HZ);
  this.add(new THREE.CylinderGeometry(8, 8.3, 0.5, 24), MAT.concrete, TOWN.rbx, 0.25, HZ);
  this.add(new THREE.CylinderGeometry(7.6, 7.6, 0.52, 24), MAT.grass, TOWN.rbx, 0.27, HZ);
  this.add(new THREE.CylinderGeometry(1.2, 1.6, 5, 8), MAT.concrete, TOWN.rbx, 2.7, HZ);
  this.add(new THREE.SphereGeometry(1.5, 10, 8), MAT.metal, TOWN.rbx, 5.8, HZ);
  this.collider(TOWN.rbx, 1, HZ, 15, 2, 15); this.mapOuter('apron', TOWN.rbx, HZ, 42, 42);
  // tunel v horách na východnom konci
  this.buildTunnel(HZ);
  // benzínka pri vjazde do mesta a billboard
  this.gasStation(-1250, HZ - 48);
  { const bx = -900, bz = HZ - 22;
    for (const dx of [-4, 4]) { this.add(new THREE.CylinderGeometry(0.25, 0.25, 7, 8), MAT.metal, bx + dx, 3.5, bz); this.collider(bx + dx, 3.5, bz, 0.5, 7, 0.5); }
    const bb = new THREE.Mesh(new THREE.BoxGeometry(13, 5.5, 0.3), [MAT.metalDark, MAT.metalDark, MAT.metalDark, MAT.metalDark, MAT.metalDark, new THREE.MeshStandardMaterial({ map: textTex(512, 216, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#3b86d6'); gr.addColorStop(1, '#1d4a8f'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd24a'; g.font = 'bold 64px Arial'; g.textAlign = 'center'; g.fillText('KOBALT COLA', w / 2, 92); g.fillStyle = '#fff'; g.font = '30px Arial'; g.fillText('osvieži aj pilota stíhačky', w / 2, 140); }), roughness: 0.5 })]);
    bb.position.set(bx, 8.6, bz); bb.castShadow = true; this.group.add(bb); }
  this.sign(TOWN.x1 + 30, HZ + 12, Math.PI / 2, 3.4, 1.3, (g, w, h) => { g.fillStyle = '#f2f2ea'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1b3f8a'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); g.fillStyle = '#111'; g.font = 'bold 52px Arial'; g.textAlign = 'center'; g.fillText('BRALOVCE', w / 2, 66); });
  // ---------------- mesto: ulice, chodníky
  const { x0, x1, nz, sz, cross } = TOWN;
  for (const z of [nz, sz]) { this.surface(MAT.asphalt, (cross[0] + cross[2]) / 2, z, cross[2] - cross[0] + 10, 10, 0.032, 8); this.mapOuter('road', (cross[0] + cross[2]) / 2, z, cross[2] - cross[0] + 10, 10); }
  for (const x of cross) { this.surface(MAT.asphalt, x, HZ, 10, sz - nz, 0.031, 8); this.mapOuter('road', x, HZ, 10, sz - nz); }
  for (const s of [-1, 1]) this.surface(MAT.concrete, (x0 + x1) / 2, HZ + s * 10.5, x1 - x0, 6, 0.045, 3);
  for (const z of [nz, sz]) for (const s of [-1, 1]) this.surface(MAT.concrete, (cross[0] + cross[2]) / 2, z + s * 8, cross[2] - cross[0] - 10, 5, 0.044, 3);
  for (const x of cross) for (const s of [-1, 1]) { this.surface(MAT.concrete, x + s * 8, (nz + HZ) / 2 - 3, 5, HZ - nz - 22, 0.043, 3); this.surface(MAT.concrete, x + s * 8, (sz + HZ) / 2 + 3, 5, sz - HZ - 22, 0.043, 3); }
  // hlavná ulica – obchody
  const names = ['PEKÁREŇ', 'POTRAVINY', 'KRČMA U VLKA', 'LEKÁREŇ', 'KADERNÍCTVO', 'POŠTA', 'KAVIAREŇ', 'HOTEL BRALO', 'ŽELEZIARSTVO', 'KVETINY', 'PIZZERIA', 'BANKA', 'TRAFIKA', 'MÄSIARSTVO'];
  let k = 0;
  for (let x = x0 + 30; x < x1 - 20; x += 22) {
    if (cross.some((c) => Math.abs(c - x) < 16)) continue;
    this.shop(x, HZ - 22, Math.PI, names[k % names.length], k); k++;
    this.shop(x, HZ + 22, 0, names[(k + 5) % names.length], k); k++;
  }
  // námestie s kostolom, radnicou a fontánou (blok severne od hlavnej ulice)
  this.surface(MAT.concrete, -2100, HZ - 80, 150, 76, 0.04, 6);
  this.church(-2175, HZ - 120);
  this.townHall(-2030, HZ - 125);
  this.add(new THREE.CylinderGeometry(5, 5.3, 0.8, 24), MAT.concrete, -2100, 0.4, HZ - 70);
  const water = new THREE.Mesh(new THREE.CircleGeometry(4.6, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3b6f8a, roughness: 0.05, metalness: 0.3 }));
  water.position.set(-2100, 0.72, HZ - 70); this.group.add(water);
  this.add(new THREE.CylinderGeometry(0.5, 0.8, 3.2, 10), MAT.concrete, -2100, 1.6, HZ - 70);
  this.add(new THREE.CylinderGeometry(1.4, 0.4, 0.6, 12), MAT.concrete, -2100, 3.3, HZ - 70);
  this.collider(-2100, 0.6, HZ - 70, 10, 1.2, 10);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; this.add(new THREE.BoxGeometry(2.2, 0.45, 0.6), MAT.wood, -2100 + Math.cos(a) * 12, 0.45, HZ - 70 + Math.sin(a) * 12, 0, -a + Math.PI / 2, 0); }
  // paneláky a domy
  for (const x of [-1800, -1700, -1500]) { this.panel(x, nz + 22, 0, 4 + (x % 3 === 0 ? 1 : 0), Math.abs(x)); this.panel(x, sz - 22, Math.PI, 5, Math.abs(x) + 1); }
  for (const x of [-2350, -2150, -2050]) this.panel(x, sz - 22, Math.PI, 4, Math.abs(x) + 2);
  let hk = 0;
  for (let x = cross[0] + 15; x < cross[2]; x += 22) { if (cross.some((c) => Math.abs(c - x) < 15)) continue; this.house(x, nz - 24, Math.PI, hk++); this.house(x, sz + 24, 0, hk++); }
  // pouličné lampy
  for (let x = x0 + 20; x < x1; x += 40) { this.lamp(x, HZ - 13.6, 1); this.lamp(x + 20, HZ + 13.6, -1); }
  for (let x = TOWN.x1 + 40; x < -1100; x += 50) this.lamp(x, HZ - 9.5, 1);
  // stromy v meste (park a aleje)
  const trees = makeTreeGeos(), list = [];
  for (let x = cross[1] + 20; x < cross[2] - 15; x += 14) for (let z = HZ - 140; z < HZ - 40; z += 18) if (Math.random() < 0.7) list.push([x + rand(-4, 4), z + rand(-4, 4)]);
  for (let x = cross[0] + 12; x < cross[2]; x += 26) { list.push([x, nz + 9.5]); list.push([x, sz - 9.5]); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; list.push([-2100 + Math.cos(a) * 26, HZ - 76 + Math.sin(a) * 18]); }
  const im = new THREE.InstancedMesh(trees.deciduous, MAT.treeMat, list.length);
  list.forEach(([x, z], i) => { const sc = rand(0.7, 1.05); _m1.compose(_v1.set(x, 0, z), _q1.setFromAxisAngle(UP, rand(0, 6)), _v2.set(sc, sc, sc)); im.setMatrixAt(i, _m1); this.collider(x, 3, z, 0.6, 6, 0.6, 0, 0, 0, 'tree'); });
  im.castShadow = true; this.group.add(im);
  trees.conifer.dispose();
  // chodníky pre chodcov (absolútne úsečky)
  this.walkLines = [];
  for (const s of [-1, 1]) this.walkLines.push([x0 + 25, HZ + s * 10.5, x1 - 5, HZ + s * 10.5]);
  for (const z of [nz, sz]) for (const s of [-1, 1]) this.walkLines.push([cross[0] + 6, z + s * 8, cross[2] - 6, z + s * 8]);
  for (const x of cross) for (const s of [-1, 1]) { this.walkLines.push([x + s * 8, nz + 12, x + s * 8, HZ - 14]); this.walkLines.push([x + s * 8, HZ + 14, x + s * 8, sz - 12]); }
  this.walkLines.push([-2190, HZ - 45, -2010, HZ - 45], [-2160, HZ - 60, -2160, HZ - 100]);
};
Base.prototype.buildTunnel = function (HZ) {
  const X = TUNNEL_X;
  if (!MAT.hill) MAT.hill = new THREE.MeshStandardMaterial({ color: 0x6b7a4a, flatShading: true, roughness: 0.95 });
  // portál s otvorom
  const sh = new THREE.Shape();
  sh.moveTo(-30, 0); sh.lineTo(30, 0); sh.lineTo(30, 26); sh.lineTo(-30, 26); sh.lineTo(-30, 0);
  const hole = new THREE.Path(); hole.moveTo(-10, 0.01); hole.lineTo(10, 0.01); hole.lineTo(10, 7); hole.absarc(0, 7, 10, 0, Math.PI, false); hole.lineTo(-10, 0.01);
  sh.holes.push(hole);
  const pg = new THREE.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: false, curveSegments: 10 }); pg.translate(0, 0, -1.5); pg.rotateY(Math.PI / 2); scaleUV(pg, 0.12);
  this.add(pg, MAT.concrete, X, 0, HZ);
  this.collider(X, 13, HZ - 20, 3, 26, 20); this.collider(X, 13, HZ + 20, 3, 26, 20); this.collider(X, 21.5, HZ, 3, 9, 20);
  // vnútro tunela (tmavé, so svetlami) a zakrytý úsek
  const tube = new THREE.Mesh(new THREE.BoxGeometry(200, 17, 20), new THREE.MeshStandardMaterial({ color: 0x2c2c2a, roughness: 0.9, side: THREE.BackSide }));
  tube.position.set(X + 100, 8.5, HZ); tube.receiveShadow = true; this.group.add(tube);
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) this.add(boxGeo(1.2, 0.15, 0.3), MAT.lightWhite, X + 6 + i * 13, 8.4, HZ + s * 6);
  this.add(boxGeo(130, 10, 24), MAT.concrete, X + 66, 21, HZ);
  this.collider(X + 190, 8, HZ, 4, 16, 20);
  for (const s of [-1, 1]) this.collider(X + 100, 8, HZ + s * 10.5, 200, 16, 1);
  // hory
  const hill = (x, z, r, sy, seed) => { const g = new THREE.IcosahedronGeometry(r, 2); wobble(g, 0.12, seed); g.scale(1, sy, 1); this.add(g, MAT.hill, x, -r * sy * 0.25, z); this.collider(x, r * sy * 0.3, z, r * 1.2, r * sy, r * 1.2, 0, 0, 0, 'hill'); };
  hill(X + 230, HZ, 200, 0.42, 1);
  hill(X + 60, HZ - 120, 105, 0.5, 2); hill(X + 60, HZ + 120, 110, 0.48, 3);
  hill(X + 300, HZ - 260, 170, 0.5, 4); hill(X + 320, HZ + 270, 180, 0.45, 5); hill(X + 520, HZ, 230, 0.55, 6);
  this.sign(X - 60, HZ - 12, Math.PI / 2, 2.6, 1.3, (g, w, h) => { g.fillStyle = '#1b3f8a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'bold 30px Arial'; g.textAlign = 'center'; g.fillText('TUNEL SKALKA', w / 2, 48); g.font = '22px Arial'; g.fillText('dĺžka 4 210 m', w / 2, 84); });
  this.mapOuter('building', X + 230, HZ, 300, 300);
};

// ---------------------------------------------------------------- obyvatelia
function buildCivilianModel() {
  const shirts = [0xc0392b, 0x2e6da4, 0xe2c044, 0x4f8a4a, 0xd8d8d0, 0x7d4a9a, 0xe07b39, 0x30363d];
  const pants = [0x2b3a55, 0x3a3a3a, 0x6b5a3a, 0x24486b, 0x8a8170];
  const skins = [0xe0b090, 0xc89878, 0xa8785a, 0x7a5236, 0xf0c8a8];
  const hairs = [0x2a1d12, 0x5a3a1e, 0xb08a4a, 0x111111, 0x8a8a8a];
  const shirt = shirts[randInt(0, 7)], pant = pants[randInt(0, 4)], skin = skins[randInt(0, 4)], hair = hairs[randInt(0, 4)];
  const root = new THREE.Group(); const parts = new Map(); const col = new THREE.Color();
  const mk = (geo, c, x, y, z, parent) => {
    const g = geo.index ? geo.toNonIndexed() : geo; g.translate(x, y, z);
    const n = g.attributes.position.count, uv = g.attributes.uv, arr = new Float32Array(n * 3); col.setHex(c);
    for (let i = 0; i < n; i++) { uv.setXY(i, 0.75, 0.5); arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
    if (!parts.has(parent)) parts.set(parent, []); parts.get(parent).push(g);
  };
  const hips = new THREE.Group(); hips.position.y = 0.95; root.add(hips);
  const upper = new THREE.Group(); hips.add(upper);
  mk(new THREE.BoxGeometry(0.42, 0.2, 0.24), pant, 0, 0.02, 0, hips);
  mk(new THREE.BoxGeometry(0.44, 0.56, 0.25), shirt, 0, 0.36, 0, upper);
  mk(new THREE.BoxGeometry(0.15, 0.1, 0.16), skin, 0, 0.67, 0, upper);
  const head = new THREE.Group(); head.position.set(0, 0.8, 0); upper.add(head);
  mk(new THREE.BoxGeometry(0.22, 0.25, 0.24), skin, 0, 0, 0, head);
  mk(new THREE.BoxGeometry(0.24, 0.08, 0.26), hair, 0, 0.13, 0.01, head);
  mk(new THREE.BoxGeometry(0.24, 0.16, 0.06), hair, 0, 0.05, 0.11, head);
  for (const s of [-1, 1]) mk(new THREE.BoxGeometry(0.04, 0.03, 0.02), 0x1a1a1a, s * 0.05, 0.03, -0.121, head);
  mk(new THREE.BoxGeometry(0.05, 0.06, 0.04), skin, 0, -0.02, -0.13, head);
  const limb = (x, y, len, w, c, parent, foot) => {
    const g = new THREE.Group(); g.position.set(x, y, 0); parent.add(g);
    mk(new THREE.BoxGeometry(w, len, w), c, 0, -len / 2, 0, g);
    if (foot) mk(new THREE.BoxGeometry(w + 0.02, 0.1, w + 0.12), 0x222222, 0, -len + 0.03, -0.04, g);
    else mk(new THREE.BoxGeometry(w * 0.85, 0.12, w * 0.85), skin, 0, -len - 0.04, 0, g);
    return g;
  };
  const legL = limb(-0.12, 0, 0.9, 0.17, pant, hips, true), legR = limb(0.12, 0, 0.9, 0.17, pant, hips, true);
  const armL = limb(-0.29, 0.6, 0.55, 0.12, shirt, upper, false), armR = limb(0.29, 0.6, 0.55, 0.12, shirt, upper, false);
  const gun = new THREE.Group(); upper.add(gun);
  const muzzle = new THREE.Object3D(); gun.add(muzzle);
  const chute = new THREE.Group(); chute.visible = false; root.add(chute);
  const smat = soldierMaterial(false);
  for (const [parent, list] of parts) { const m = new THREE.Mesh(list.length === 1 ? list[0] : mergeGeometries(list, false), smat); m.castShadow = true; parent.add(m); }
  return { root, hips, upper, head, legL, legR, armL, armR, gun, muzzle, chute };
}
class Civilian extends Character {
  constructor(line, t) {
    const ax = lerp(line[0], line[2], t), az = lerp(line[1], line[3], t);
    super(true, ax, az, { civ: true });
    this.civ = true; this.team = 'civ'; this.line = line;
    this.health = this.maxHealth = 60;
    this.state = 'walk'; this.target = Math.random(); this.waitT = rand(0, 4); this.panicT = 0;
    this.speed = rand(1.05, 1.55); this.desired = new THREE.Vector3(); this.fleeFrom = new THREE.Vector3();
    this.frozen = false;
    game.civilians.push(this);
  }
  scare(pos, time = rand(9, 15)) {
    if (this.dead) return;
    this.state = 'flee'; this.panicT = time; this.fleeFrom.copy(pos);
    this.speed = rand(5.2, 6.4);
  }
  onDamaged(a, src) {
    const p = src && src.body ? tv(src.body.position, _v1) : (src && src.renderPos) || this.body.position;
    Civilian.scareAll(tv(this.body.position, _v2), 45, p);
  }
  onDeath(src) {
    const byPlayer = src === game.player || (src && (src.driver === game.player || src === game.player.inVehicle));
    if (byPlayer) game.wanted.addHeat(15, 1);
    Civilian.scareAll(tv(this.body.position, _v1), 70, this.body.position);
  }
  static scareAll(pos, radius, from) {
    const f = new THREE.Vector3(from.x, from.y, from.z);
    for (const c of game.civilians) if (!c.dead && c.body.position.distanceTo(pos) < radius) c.scare(f);
  }
  think(dt) {
    if (this.dead) return;
    const p = this.body.position, fp = game.focusPos;
    this.frozen = (p.x - fp.x) ** 2 + (p.z - fp.z) ** 2 > 450 * 450;
    this.desired.set(0, 0, 0);
    if (this.frozen) return;
    if (this.state === 'flee') {
      let dx = p.x - this.fleeFrom.x, dz = p.z - this.fleeFrom.z; const d = Math.hypot(dx, dz) || 1;
      dx /= d; dz /= d;
      this.desired.set(dx * this.speed, 0, dz * this.speed);
      this.yaw = smoothAngle(this.yaw, Math.atan2(-dx, -dz), 8, dt);
      this.panicT -= dt;
      if (this.panicT <= 0) { this.state = 'walk'; this.speed = rand(1.05, 1.55); this.target = Math.random(); }
      return;
    }
    // chôdza po chodníku medzi náhodnými bodmi
    const L = this.line;
    const tx = game.world.localX(lerp(L[0], L[2], this.target)), tz = game.world.localZ(lerp(L[1], L[3], this.target));
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d < 1.2) {
      this.waitT -= dt;
      if (this.waitT <= 0) { this.target = Math.random(); this.waitT = rand(1, 7); }
      return;
    }
    this.desired.set(dx / d * this.speed, 0, dz / d * this.speed);
    this.yaw = smoothAngle(this.yaw, Math.atan2(-dx, -dz), 6, dt);
  }
  fixedUpdate(dt) { if (this.frozen && !this.dead) return; this.move(dt, this.desired, false); }
  animate(dt, alpha) {
    super.animate(dt, alpha);
    if (this.dead || !this.model.root.visible) return;
    const m = this.model, v = this.body.velocity;
    const amp = clamp(Math.hypot(v.x, v.z) / 5, 0, 1) * 0.9, s = Math.sin(this.animPhase);
    m.armL.rotation.set(-s * amp, 0, -0.06); m.armR.rotation.set(s * amp, 0, 0.06);
    if (this.state === 'flee') { m.armL.rotation.x -= 0.4; m.armR.rotation.x -= 0.4; }
  }
}
class CivilianManager {
  constructor() { this.t = 0; this.target = 28; for (let i = 0; i < this.target; i++) this.spawn(true); }
  spawn(any) {
    const lines = game.base.walkLines;
    for (let k = 0; k < 6; k++) {
      const line = lines[randInt(0, lines.length - 1)], t = Math.random();
      const ax = lerp(line[0], line[2], t), az = lerp(line[1], line[3], t);
      const d = Math.hypot(game.world.absX(game.focusPos.x) - ax, game.world.absZ(game.focusPos.z) - az);
      if (any || d > 140) { new Civilian(line, t); return; }
    }
  }
  update(dt) {
    for (const c of game.civilians) c.think(dt);
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 2;
    for (let i = game.civilians.length - 1; i >= 0; i--) {
      const c = game.civilians[i];
      if (c.dead && game.time - c.deadTime > 40) { c.removeFromWorld(); game.civilians.splice(i, 1); }
    }
    if (game.civilians.length < this.target) this.spawn(false);
  }
}

// ---------------------------------------------------------------- premávka
function buildTrafficRoutes() {
  const HZ = HIGHWAY_Z, R = [];
  // diaľnica: východ → tunel (presun) → západ → kruhový objazd → znova
  const H = [{ x: TOWN.rbx + 16, z: HZ + 3.5, v: 9 }, { x: TOWN.x1 - 20, z: HZ + 3.5, v: 12 }, { x: TUNNEL_X + 60, z: HZ + 3.5, v: 24 }, { tp: true },
    { x: TUNNEL_X + 60, z: HZ - 3.5, v: 20 }, { x: TUNNEL_X - 100, z: HZ - 3.5, v: 24 }, { x: TOWN.x1 + 30, z: HZ - 3.5, v: 22 }, { x: TOWN.rbx + 16, z: HZ - 3.5, v: 11 }];
  for (let i = 1; i <= 9; i++) { const a = -0.25 - i / 10 * (Math.PI * 2 - 0.5); H.push({ x: TOWN.rbx + Math.cos(a) * 14.5, z: HZ + Math.sin(a) * 14.5, v: 7 }); }
  R.push({ pts: H, count: 8 });
  // okruh mestom
  const [a, , b] = TOWN.cross;
  R.push({ pts: [{ x: a + 3, z: TOWN.nz + 3, v: 10 }, { x: b - 3, z: TOWN.nz + 3, v: 10 }, { x: b - 3, z: TOWN.sz - 3, v: 10 }, { x: a + 3, z: TOWN.sz - 3, v: 10 }], count: 4 });
  return R;
}
class TrafficDriver {
  constructor(car, route, i) {
    this.v = car; this.route = route; this.i = i; this.dead = false; this.isTraffic = true;
    car.driver = this; car.traffic = this; car.ctrl.collective = null;
    car.body.allowSleep = false;
  }
  detach() {
    const v = this.v; this.dead = true; v.traffic = null;
    if (v.driver === this) v.driver = null;
    // vodič vystúpi a uteká
    const p = v.exitPosition(new THREE.Vector3());
    const line = [game.world.absX(p.x), game.world.absZ(p.z), game.world.absX(p.x) + 1, game.world.absZ(p.z)];
    const c = new Civilian(line, 0); c.scare(tv(v.body.position, new THREE.Vector3()), 14);
  }
  update(dt) {
    const v = this.v, c = v.ctrl;
    if (v.destroyed || v.traffic !== this) { this.dead = true; return; }
    const b = v.body, p = b.position, fp = game.focusPos;
    if ((p.x - fp.x) ** 2 + (p.z - fp.z) ** 2 > 1500 * 1500) { c.throttle = 0; c.steer = 0; c.handbrake = true; return; }
    const pts = this.route.pts;
    let tp = pts[this.i];
    if (tp.tp) { // presun v tuneli na protismerný pruh
      const n = pts[(this.i + 1) % pts.length], n2 = pts[(this.i + 2) % pts.length];
      p.set(game.world.localX(n.x), 0.85, game.world.localZ(n.z));
      b.quaternion.setFromEuler(0, Math.atan2(-(n2.x - n.x), -(n2.z - n.z)), 0);
      b.velocity.setZero(); b.angularVelocity.setZero(); v.syncPrev();
      this.i = (this.i + 2) % pts.length; return;
    }
    const tx = game.world.localX(tp.x), tz = game.world.localZ(tp.z);
    let dx = tx - p.x, dz = tz - p.z, dist = Math.hypot(dx, dz);
    if (dist < 9) { this.i = (this.i + 1) % pts.length; return; }
    const q = v.bodyQuat(_q1);
    const fwd = _v3.set(0, 0, -1).applyQuaternion(q); fwd.y = 0; fwd.normalize();
    const ang = Math.atan2(dx * -fwd.z + dz * fwd.x, dx * fwd.x + dz * fwd.z);
    let target = tp.v * (this.panic ? 1.4 : 1);
    const next = pts[(this.i + 1) % pts.length];
    if (dist < 30 && !next.tp) { const turn = Math.abs(wrapAngle(Math.atan2(next.x - tp.x, next.z - tp.z) - Math.atan2(dx, dz))); if (turn > 0.6) target = Math.min(target, 7); }
    if (Math.abs(ang) > 0.5) target = Math.min(target, 6);
    // prekážka pred autom (autá, chodci, hráč)
    const sp = b.velocity.length();
    const from = _v4.copy(fwd).multiplyScalar(2.7).add(tv(p, _v5)); from.y = 0.6;
    const to = _v5.copy(fwd).multiplyScalar(5 + sp * 1.4).add(from);
    if (physRay(from, to, CG.VEHICLE | CG.PLAYER | CG.NPC | CG.PROP, b)) target = 0;
    const vf = b.velocity.x * fwd.x + b.velocity.z * fwd.z;
    if (target === 0) { c.throttle = vf > 1 ? -1 : 0; c.handbrake = vf <= 1; }
    else { c.throttle = clamp((target - vf) * 0.35, -1, 1); if (c.throttle < 0 && vf < 1.5) c.throttle = 0; c.handbrake = false; }
    c.steer = clamp(ang * 2.2, -1, 1);
    c.fire = false; c.hasAim = false;
    if (v.lastHitBy === game.player) this.panic = true;
  }
}
class TrafficManager {
  constructor() {
    this.routes = buildTrafficRoutes(); this.list = []; this.t = 0;
    for (const r of this.routes) for (let k = 0; k < r.count; k++) this.spawn(r, true);
  }
  spawn(route, any) {
    const pts = route.pts;
    for (let tries = 0; tries < 10; tries++) {
      const i = randInt(0, pts.length - 1);
      const a = pts[i], bpt = pts[(i + 1) % pts.length];
      if (a.tp || bpt.tp) continue;
      const t = Math.random(), ax = lerp(a.x, bpt.x, t), az = lerp(a.z, bpt.z, t);
      const d = Math.hypot(game.world.absX(game.focusPos.x) - ax, game.world.absZ(game.focusPos.z) - az);
      if (!any && d < 300) continue;
      if (this.list.some((tr) => !tr.dead && Math.hypot(game.world.absX(tr.v.body.position.x) - ax, game.world.absZ(tr.v.body.position.z) - az) < 25)) continue;
      const car = new Car(ax, az, Math.atan2(-(bpt.x - a.x), -(bpt.z - a.z)), false, 'sedan', randInt(0, 5));
      game.vehicles.push(car);
      const td = new TrafficDriver(car, route, (i + 1) % pts.length); td.routeRef = route;
      this.list.push(td);
      return;
    }
  }
  update(dt) {
    for (const td of this.list) if (!td.dead) td.update(dt);
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 3;
    // zničené/opustené autá preč, dopĺňanie premávky
    for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].dead) this.list.splice(i, 1);
    for (const r of this.routes) if (this.list.filter((td) => td.routeRef === r).length < r.count) this.spawn(r, false);
  }
}
Game.prototype.initTown = function () {
  this.civilians = [];
  this.civMgr = new CivilianManager();
  this.trafficMgr = new TrafficManager();
};
