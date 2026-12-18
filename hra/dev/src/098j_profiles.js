// Jediný profil Pieščany City – Balanced. Dosahy v metroch.
const BALANCED = Object.freeze({
  view: .61, facade: 38, trees: 60, grass: 15, grassCell: .52,
  vehicle: 25, pointLights: 7, spotLights: 4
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
