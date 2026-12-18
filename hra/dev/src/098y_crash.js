// Pouličná lampa sa otočí okolo päty v pôvodnej inštancii.
// V kolíznej udalosti iba zaznamenáme zásah. Teleso odparkujeme po kroku.
class CrashWorld {
  constructor() {
    this.tiles = new Map();
    for (const t of game.nightTiles || []) if (t.tile) this.tiles.set(t.tile, t);
    this.pending = [];
    this.fallen = [];
    this.matrix = new THREE.Matrix4();
    this.zero = new THREE.Matrix4().makeScale(0,0,0);
    this.axis = new THREE.Vector3();
  }
  hit(ci, car, speed) {
    const C = game.colliders;
    if (!(ci >= 0) || speed < 5 || C.src[ci*3] !== 2) return false;
    if (C.dead[ci]) return true;
    const tile = this.tiles.get(game.city.lampTiles[C.src[ci*3+1]]);
    if (!tile) return false;
    const v = car.body.velocity;
    C.dead[ci] = 1;
    this.pending.push({ci, tile, index:C.src[ci*3+2], car, x:v.x, z:v.z});
    return true;
  }
  update() {
    if (!this.pending.length) return;
    const C = game.colliders;
    for (const hit of this.pending) {
      const {ci, tile:t, index:i, car, x, z} = hit;
      C.park(ci);
      const lamp = t.tile;
      const original = new THREE.Matrix4(), pool = new THREE.Matrix4();
      lamp.getMatrixAt(i, original);
      t.pools.getMatrixAt(i, pool);
      this.fallen.push({ci,t,i,original,pool,hx:t.heads[i*2],hz:t.heads[i*2+1]});
      // Žiara pôvodne zdieľa matice stĺpov. Oddelíme iba zasiahnutý sektor.
      if (t.glow.instanceMatrix === lamp.instanceMatrix) t.glow.instanceMatrix = lamp.instanceMatrix.clone();
      for (const m of [t.pools,t.glow]) {
        m.setMatrixAt(i,this.zero);
        m.instanceMatrix.needsUpdate = true;
      }
      t.heads[i*2] = t.heads[i*2+1] = 1e9;
      const p = original.elements;
      this.axis.set(z,0,-x);
      if (this.axis.lengthSq() < .001) this.axis.set(1,0,0);
      this.matrix.makeRotationAxis(this.axis.normalize(),Math.PI/2).multiply(original);
      this.matrix.setPosition(p[12],p[13]+.12,p[14]);
      lamp.setMatrixAt(i,this.matrix);
      lamp.instanceMatrix.needsUpdate = true;
      if (!car.destroyed) {
        const v=car.body.velocity;
        v.x=x*.7; v.z=z*.7;
      }
      game.audio.impact(car.renderPos,true);
    }
    game.lifeT=0;
    this.pending.length=0;
  }
  reset() {
    const C=game.colliders;
    for (const h of this.pending) C.dead[h.ci]=0;
    for (const {ci,t,i,original,pool,hx,hz} of this.fallen) {
      C.dead[ci]=0;
      t.heads[i*2]=hx; t.heads[i*2+1]=hz;
      for (const m of [t.tile,t.glow,t.pools]) {
        m.setMatrixAt(i,m===t.pools?pool:original);
        m.instanceMatrix.needsUpdate=true;
      }
    }
    this.pending.length=this.fallen.length=0;
    C.last[0]=1e9;
    game.lifeT=0;
  }
}
Game.prototype.initCrash = function () { this.crash = new CrashWorld(); };
