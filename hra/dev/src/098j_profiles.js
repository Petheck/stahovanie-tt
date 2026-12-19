// Jediný profil Pieščany City – Balanced. Dosahy v metroch.
const BALANCED = Object.freeze({
  // grassFar: vzdialený prstenec redších trsov trávy (do 80 m), vehicle: detailný model auta
  // (~80 m pri Full HD, prepočet podľa veľkosti auta na obrazovke v 098z_perf.js)
  view: .56, detail: 365, facade: 45, trees: 80, grass: 18, grassCell: .52, grassFar: 80,
  vehicle: 62, pointLights: 3, spotLights: 1
});

Game.prototype.initBalanced = function () {
  this.viewScale = BALANCED.view;
  this.facade.enabled = true;
  this.facade.R = BALANCED.facade;
  this.facade.dirty = true;
  this.plots.veg.R = BALANCED.trees;
  this.plots.veg.last.set(1e9, 1e9);
  this.city.visT = this.plots.visT = 0;
};

// Minimálny dohľad statickej geometrie je nezávislý od rozlíšenia.
// Pri kontrole každých 0,5 s zahrni aj najbližších 0,75 s jazdy.
// Obal pohybu kamery v súradniciach mapy používajú všetky vrstvy ulíc.
function streetView(group) {
  const pos = game.camera.position, v = game.player.inVehicle?.body.velocity;
  const x = pos.x - group.position.x, z = pos.z - group.position.z;
  const dx = v ? v.x * .75 : 0, dz = v ? v.z * .75 : 0;
  const x0 = x + Math.min(0, dx), x1 = x + Math.max(0, dx);
  const z0 = z + Math.min(0, dz), z1 = z + Math.max(0, dz);
  const fog = game.scene.fog.far + 90;
  const range = metres => Math.min(fog, Math.max(BALANCED.detail, metres * (game.viewScale || 1)));
  function sectorDistanceSq(box) {
    const a = Math.max(0, box.min.x - x1, x0 - box.max.x);
    const b = Math.max(0, box.min.z - z1, z0 - box.max.z);
    return a*a + b*b;
  }
  function show(mesh, metres) {
    const s = mesh.isInstancedMesh ? mesh.boundingSphere : mesh.geometry.boundingSphere;
    if (!s) return;
    const a = Math.max(0, s.center.x - x1, x0 - s.center.x);
    const b = Math.max(0, s.center.z - z1, z0 - s.center.z);
    mesh.visible = a*a + b*b <= (range(metres) + s.radius) ** 2;
  }
  return {range, sectorDistanceSq, show};
}
