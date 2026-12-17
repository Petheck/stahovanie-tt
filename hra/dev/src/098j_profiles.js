
// =====================================================================
//  GRAFICKÉ PROFILY: NÍZKY / STREDNÝ / VYSOKÝ / ULTRA
// =====================================================================
const PROFILES = {
  low: { name: 'Nízky', res: 0.6, shadows: 0, post: false, msaa: false, view: 0.6, grass: true, grassR: 18, grassCell: 0.6, treeR: 55, pbr: false, ao: false },
  medium: { name: 'Stredný', res: 0.85, shadows: 1, post: false, msaa: true, view: 0.8, grass: true, grassR: 30, grassCell: 0.5, treeR: 85, pbr: true, ao: false },
  high: { name: 'Vysoký', res: 1.0, shadows: 2, post: true, msaa: true, view: 1.0, grass: true, grassR: 42, grassCell: 0.45, treeR: 120, pbr: true, ao: false },
  ultra: { name: 'Ultra', res: 1.25, shadows: 3, post: true, msaa: true, view: 1.25, grass: true, grassR: 58, grassCell: 0.4, treeR: 170, pbr: true, ao: false },
};
Game.prototype.applyShadows = function (q) {
  this.settings.shadows = q;
  this.world.setShadowQuality(q);
  this.renderer.shadowMap.enabled = q > 0;
  this.scene.traverse((o) => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { m.needsUpdate = true; }); } });
  const el = document.getElementById('setShadow'); if (el) el.value = String(q);
};
Game.prototype.setDetailRanges = function(){
  const key=this.settings.profile, p=PROFILES[key]||PROFILES.high;
  const k=[1,.84,.68][this.detailPressure||0];
  this.viewScale=p.view*k;
  this.facade.enabled=key!=='low';
  this.facade.R=({low:0,medium:54,high:72,ultra:105}[key]??72)*k;
  this.facade.dirty=true;
  const veg=this.plots.veg;
  veg.R=Math.round(p.treeR*k);
  veg.last.set(1e9,1e9);
  this.city.visT=this.plots.visT=0;
};
Game.prototype.applyProfile = function (key, silent) {
  const p = PROFILES[key] || PROFILES.high, s = this.settings;
  s.profile = key; const msaaChanged = s.msaa !== p.msaa; s.msaa = p.msaa; s.post = p.post;
  this.viewScale = p.view;
  if(this.trafficMgr)this.trafficMgr.target={low:6,medium:9,high:13,ultra:16}[key];
  if(this.civMgr)this.civMgr.target={low:24,medium:32,high:40,ultra:48}[key];
  this.applyShadows(p.shadows);
  this.applyResolution(); this.onResize();
  if (this.gtaoPass) this.gtaoPass.enabled = p.ao;
  if (this.cityGrass) { this.cityGrass.enabled = p.grass; this.cityGrass.setQuality(p.grassR, p.grassCell); }
  this.detailPressure=0;
  this.setDetailRanges();
  if (p.pbr && this.pbrState === 'off') this.loadPBR();
  if (this.city) this.city.visT = 0; if (this.plots) this.plots.visT = 0;
  s.save();
  const $ = (id) => document.getElementById(id);
  if ($('setRes')) $('setRes').value = String(s.res); if ($('setPost')) $('setPost').checked = p.post; if ($('setMsaa')) $('setMsaa').checked = p.msaa; if ($('setProfile')) $('setProfile').value = key;
  if (!silent) this.hud.message('Grafický profil: ' + p.name + (msaaChanged ? ' (vyhladzovanie sa zmení po obnovení stránky)' : ''), 2.5);
};
Game.prototype.initProfiles = function () {
  const s = this.settings;
  if (!s.profile) { s.profile = 'high'; }
  this.applyProfile(s.profile, true);
  const el = document.getElementById('setProfile'); if (el) { el.value = s.profile; el.onchange = () => this.applyProfile(el.value); }
};
