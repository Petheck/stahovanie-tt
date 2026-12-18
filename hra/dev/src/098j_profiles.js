// Jediný profil Pieščany City – Balanced. Dosahy v metroch.
const BALANCED = Object.freeze({
  view: .56, facade: 35, trees: 60, grass: 15, grassCell: .52,
  vehicle: 25, pointLights: 5, spotLights: 3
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
