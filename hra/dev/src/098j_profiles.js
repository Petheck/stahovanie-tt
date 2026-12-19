// Jediný profil Pieščany City – Balanced. Dosahy v metroch.
const BALANCED = Object.freeze({
  // grassFar: vzdialený prstenec redších trsov trávy (do 80 m), vehicle: detailný model auta
  // (~80 m pri Full HD, prepočet podľa veľkosti auta na obrazovke v 098z_perf.js)
  view: .56, facade: 35, trees: 80, grass: 18, grassCell: .52, grassFar: 80,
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
