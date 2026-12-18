// Spusti cez page.evaluate. Čas vnoreného volania odpočítaj od rodiča.
// Zvyšok do dĺžky celého kroku zahŕňa aj réžiu merania.
module.exports = function installFrameTimers(){
    const g=window.__game, acc=window.__acc={};
    let parent;
    const wrap = (obj,name,label) => {
      if (!obj || typeof obj[name]!=='function' || obj[name].__w) return;
      const fn=obj[name];
      acc[label]=0;
      obj[name]=function(){
        const outer=parent;
        const key=label==='veh.update' && this.crashQ?.length ? 'veh.impact' : label;
        parent=key;
        const t=performance.now();
        try { return fn.apply(this,arguments); }
        finally {
          const elapsed=performance.now()-t;
          acc[key]+=elapsed;
          if(outer)acc[outer]-=elapsed;
          parent=outer;
        }
      };
      obj[name].__w=true;
    };
    acc['veh.impact']=0;
    const geometry=window.__dbg.THREE.BufferGeometry.prototype;
    wrap(geometry,'clone','geometry.clone');
    wrap(geometry,'computeVertexNormals','geometry.normals');
    wrap(geometry,'computeBoundingSphere','geometry.bounds');
    wrap(g.physics, 'step', 'physics');
    wrap(g, 'shiftOrigin', 'origin');
    for (const n of ['lifeTick', 'plotsTick', 'fpsTick', 'navTick', 'weatherTick', 'streetTick', 'terrTick', 'shadowTick', 'enforceBorder', 'nearestVehicle', 'fillPlayerCtrl', 'mpTick']) wrap(g, n, n);
    const W = (o, n, l) => wrap(o, n, l);
    W(g.civMgr, 'update', 'civ'); W(g.trafficMgr, 'update', 'traffic'); W(g.parkedMgr, 'update', 'parked'); W(g.signals, 'update', 'signals');
    W(g.city, 'update', 'city'); W(g.world, 'update', 'world'); W(g.base, 'update', 'base'); W(g.cameraRig, 'update', 'camera'); W(g.effects, 'update', 'effects'); W(g.hud, 'update', 'hud'); W(g.minimap, 'draw', 'minimap');
    W(g.cityGrass, 'update', 'grass'); W(g.cityGrass, 'drawMask', 'grassMask'); W(g.plots, 'update', 'plots'); W(g.plots && g.plots.veg, 'update', 'veg'); W(g.infra, 'update', 'infra'); W(g.signs, 'update', 'signs');
    W(g.colliders, 'update', 'colliders'); W(g.kerbs, 'update', 'kerbs'); W(g.busLine, 'update', 'bus'); W(g.crash, 'update', 'crash'); W(g.wanted, 'update', 'wanted'); W(g.projectiles, 'update', 'proj');
    W(g.playBorder, 'update', 'border'); W(g.facade, 'update', 'facade'); W(g.audio, 'setListener', 'audio');
    // triedy cez prototypy existujúcich inštancií
    const car = g.vehicles.filter(v=>v.parked && v.spec)
      .sort((a,b)=>a.body.position.distanceTo(g.player.body.position)-b.body.position.distanceTo(g.player.body.position))[0];
    const cp = Object.getPrototypeOf(car); W(cp, 'update', 'veh.update'); W(cp, 'fixedUpdate', 'veh.fixed');
    const vp = Object.getPrototypeOf(cp); W(vp, 'update', 'veh.update0');
    if (g.civilians[0]) { const chp = Object.getPrototypeOf(g.civilians[0]); W(chp, 'fixedUpdate', 'civ.fixed'); W(chp, 'animate', 'chr.animate'); W(chp, 'think', 'civ.think'); }
    if (g.player) { const pp = Object.getPrototypeOf(g.player); W(pp, 'fixedUpdate', 'player.fixed'); }
    if (g.terrain) { /* TERR je globálny modul – cez __dbg */ const T = window.__dbg.TERR; W(T, 'physTick', 'terr.phys'); W(T, 'maskTick', 'terr.mask'); }
    if (g.city.physTick) W(g.city, 'physTick', 'city.phys');
    W(g.plots,'refresh','plots.refresh');
    W(g.plots.veg,'physTick','trees.phys');
    W(g.gutterDetail,'update','gutter');
    W(g.player,'update','player');
    W(g.player,'animate','animate');
    W(g.physics.broadphase,'collisionPairs','broadphase');
    W(g.physics.narrowphase,'getContacts','contacts');
    W(g.physics.solver,'solve','solver');
    window.__frameCosts=()=>{
      const values={};
      for(const key in acc){
        if(acc[key]>.049)values[key]=+acc[key].toFixed(2);
      }
      return values;
    };
};
