// =====================================================================
//  CESTY 2: súvislé pásy so skosenými spojmi, križovatky ako vlastné polygóny so zaoblenými rohmi
//  (polomer obrubníka), zaoblené konce, chodníky s obrubníkmi aj v oblúkoch – bez prekrývania textúr
// =====================================================================
// Úzke uzavreté trávnaté kliny medzi vykreslenými plochami ciest (samostatná funkcia – V8 ju optimalizuje, generátor stavby ciest je na to príliš veľký).
function roadGapFill(buf) {
  const gapT0 = performance.now(), CS = 0.5, CORE = 100, MAR = 30, NN = Math.round((CORE + 2 * MAR) / CS), fill = [];
  let bx0 = 1e9, bz0 = 1e9, bx1 = -1e9, bz1 = -1e9; for (const [x, z] of PLAY_BORDER) { bx0 = Math.min(bx0, x); bz0 = Math.min(bz0, z); bx1 = Math.max(bx1, x); bz1 = Math.max(bz1, z); }
  // trojuholníky plôch do dlaždíc
  const TT = new Map(), tk = (ix, iz) => (ix + 5) * 1000 + iz + 5;
  for (const key in buf) { if (buf[key].m === 'under') continue; const P = buf[key].pos;
    for (let i = 0; i < P.length; i += 9) {
      const mx0 = Math.min(P[i], P[i + 3], P[i + 6]), mx1 = Math.max(P[i], P[i + 3], P[i + 6]), mz0 = Math.min(P[i + 2], P[i + 5], P[i + 8]), mz1 = Math.max(P[i + 2], P[i + 5], P[i + 8]);
      if (mx1 < bx0 - MAR || mx0 > bx1 + MAR || mz1 < bz0 - MAR || mz0 > bz1 + MAR) continue;
      for (let ix = Math.floor((mx0 - MAR - bx0) / CORE); ix <= Math.floor((mx1 + MAR - bx0) / CORE); ix++) for (let iz = Math.floor((mz0 - MAR - bz0) / CORE); iz <= Math.floor((mz1 + MAR - bz0) / CORE); iz++) {
        const k = tk(ix, iz); let t = TT.get(k); if (!t) TT.set(k, t = []); t.push(P[i], P[i + 2], P[i + 3], P[i + 5], P[i + 6], P[i + 8]); } } }
  const gapT1 = performance.now(); let tR = 0, tF = 0, tP = 0, nTile = 0, nCand = 0, nTri = 0;
  const EG = new Float64Array(8), EU = new Float64Array(12);
  const cov = new Uint8Array(NN * NN), lab = new Int32Array(NN * NN), dist = new Uint16Array(NN * NN), st = new Int32Array(NN * NN);
  for (const [k, T] of TT) {
    const ix = Math.floor(k / 1000) - 5, iz = (k % 1000) - 5;
    const ox = bx0 + ix * CORE - MAR, oz = bz0 + iz * CORE - MAR;
    let any = false; for (let a = 0; a <= 6 && !any; a++) for (let b2 = 0; b2 <= 6; b2++) if (inDistrict(ox + MAR + CORE * a / 6, oz + MAR + CORE * b2 / 6)) { any = true; break; }
    if (!any) continue; // dlaždica celá mimo hrateľnej oblasti
    nTile++;
    cov.fill(0); lab.fill(-1); const tr0 = performance.now(); nTri += T.length / 6;
    for (let t = 0; t < T.length; t += 6) {
      const ax = T[t], az = T[t + 1], cx = T[t + 2], cz = T[t + 3], dx = T[t + 4], dz = T[t + 5];
      const ar = (cx - ax) * (dz - az) - (cz - az) * (dx - ax); if (Math.abs(ar) < 1e-6) continue; const sg = ar > 0 ? 1 : -1;
      // polroviny hrán (rozšírené o 3 cm): sg·(ux·(z−z1) − uz·(x−x1)) ≥ −0,03 → pre riadok z interval x
      EG[0] = ax; EG[1] = az; EG[2] = cx; EG[3] = cz; EG[4] = dx; EG[5] = dz; EG[6] = ax; EG[7] = az;
      for (let e = 0; e < 3; e++) { const x1 = EG[e * 2], z1 = EG[e * 2 + 1], l = Math.hypot(EG[e * 2 + 2] - x1, EG[e * 2 + 3] - z1) || 1; EU[e * 4] = x1; EU[e * 4 + 1] = z1; EU[e * 4 + 2] = (EG[e * 2 + 2] - x1) / l; EU[e * 4 + 3] = (EG[e * 2 + 3] - z1) / l; }
      const j0 = Math.max(0, Math.floor((Math.min(az, cz, dz) - oz) / CS - 1)), j1 = Math.min(NN - 1, Math.floor((Math.max(az, cz, dz) - oz) / CS + 1));
      const xa = Math.min(ax, cx, dx) - 0.3, xb = Math.max(ax, cx, dx) + 0.3;
      for (let j = j0; j <= j1; j++) { const z = oz + (j + 0.5) * CS; let lo = xa, hi = xb;
        for (let e = 0; e < 3 && lo <= hi; e++) { const x1 = EU[e * 4], z1 = EU[e * 4 + 1], ux = EU[e * 4 + 2], uz = EU[e * 4 + 3];
          const A = -sg * uz, Bc = sg * (ux * (z - z1) + uz * x1) + 0.03; // A·x + Bc ≥ 0 (rozšírenie 3 cm)
          if (A > 1e-9) lo = Math.max(lo, -Bc / A); else if (A < -1e-9) hi = Math.min(hi, -Bc / A); else if (Bc < 0) hi = lo - 1; }
        if (lo > hi) continue;
        const i0 = Math.max(0, Math.ceil((lo - ox) / CS - 0.5)), i1 = Math.min(NN - 1, Math.floor((hi - ox) / CS - 0.5));
        if (i1 >= i0) cov.fill(1, j * NN + i0, j * NN + i1 + 1); }
    }
    const tf0 = performance.now(); tR += tf0 - tr0;
    for (let i = 0; i < NN; i++) { cov[i] = cov[(NN - 1) * NN + i] = cov[i * NN] = cov[i * NN + NN - 1] = 2; } // strážny okraj okna
    let id = 0;
    for (let s0 = 0; s0 < NN * NN; s0++) {
      if (cov[s0] || lab[s0] >= 0) continue;
      const cells = []; let border = false, big = false, sp = 0; st[sp++] = s0; lab[s0] = id;
      while (sp) { const c = st[--sp]; if (!big) { cells.push(c); if (cells.length * CS * CS > 260) big = true; }
        let n = c - 1, v = cov[n]; if (v === 0) { if (lab[n] < 0) { lab[n] = id; st[sp++] = n; } } else if (v === 2) border = true;
        n = c + 1; v = cov[n]; if (v === 0) { if (lab[n] < 0) { lab[n] = id; st[sp++] = n; } } else if (v === 2) border = true;
        n = c - NN; v = cov[n]; if (v === 0) { if (lab[n] < 0) { lab[n] = id; st[sp++] = n; } } else if (v === 2) border = true;
        n = c + NN; v = cov[n]; if (v === 0) { if (lab[n] < 0) { lab[n] = id; st[sp++] = n; } } else if (v === 2) border = true; }
      const myId = id++;
      if (border || big || cells.length < 4) continue;
      nCand++; const tp0 = performance.now();
      let sx = 0, sz = 0, mi0 = 1e9, mi1 = -1, mj0 = 1e9, mj1 = -1; for (const c of cells) { const ci = c % NN, cj = (c / NN) | 0; sx += ci; sz += cj; mi0 = Math.min(mi0, ci); mi1 = Math.max(mi1, ci); mj0 = Math.min(mj0, cj); mj1 = Math.max(mj1, cj); }
      const gx = ox + (sx / cells.length + 0.5) * CS, gz = oz + (sz / cells.length + 0.5) * CS;
      if (gx < ox + MAR || gx >= ox + MAR + CORE || gz < oz + MAR || gz >= oz + MAR + CORE) continue; // patrí susednej dlaždici
      if (!inDistrict(gx, gz) || Math.hypot(mi1 - mi0, mj1 - mj0) * CS > 48) continue;
      // šírka: najväčšia vzdialenosť bunky od okraja komponentu (BFS)
      let q = [], maxD = 1;
      for (const c of cells) { dist[c] = 0; const ci = c % NN; if (cov[c - 1] || cov[c + 1] || cov[c - NN] || cov[c + NN] || ci === 0 || ci === NN - 1) { dist[c] = 1; q.push(c); } }
      while (q.length) { const nq = []; for (const c of q) { const d = dist[c]; for (const n of [c - 1, c + 1, c - NN, c + NN]) if (lab[n] === myId && !dist[n]) { dist[n] = d + 1; maxD = d + 1; nq.push(n); } } q = nq; }
      if (maxD * CS > 3.0) continue;
      // klin (zbieha sa do špičky) alebo malá medzera – nie rovnomerne široký pás (stredový zelený pás, trávnik pri chodníku)
      const A = cells.length * CS * CS, len = Math.hypot(mi1 - mi0 + 1, mj1 - mj0 + 1) * CS;
      if (A > 30 && maxD * CS > 0.5 && A / (len * 2 * maxD * CS) > 0.72) continue; // prúžky do ~1 m vždy (vyzerajú ako chyba)
      tP += performance.now() - tp0;
      const rows = new Map(); for (const c of cells) { const cj = (c / NN) | 0; let r = rows.get(cj); if (!r) rows.set(cj, r = []); r.push(c % NN); }
      for (const [cj, r] of rows) { r.sort((a, b) => a - b); let a0 = r[0];
        for (let k2 = 1; k2 <= r.length; k2++) { if (k2 < r.length && r[k2] === r[k2 - 1] + 1) continue; const b0 = r[k2 - 1];
          fill.push(ox + a0 * CS - 0.5, oz + cj * CS - 0.5, ox + (b0 + 1) * CS + 0.5, oz + (cj + 1) * CS + 0.5); if (k2 < r.length) a0 = r[k2]; } }
    }
  }
  const prof = { bin: Math.round(gapT1 - gapT0), r: Math.round(tR), p: Math.round(tP), nTile, nCand, tiles: TT.size, nTri };
  return { fill:mergePavingRows(fill,CS), prof, t0: gapT0 };
}
// Po rozšírení klinov o okraj sa susedné riadky prekrývajú až trikrát.
// Zjednoť ich v pôvodnom polmetrovom rastri aj pre masku trávy.
function mergePavingRows(rects, step) {
  const rows = new Map(), out = [];
  for (let i=0; i<rects.length; i+=4) {
    for (let z=rects[i+1]; z<rects[i+3]; z+=step) {
      if (!rows.has(z)) rows.set(z, []);
      rows.get(z).push([rects[i], rects[i+2]]);
    }
  }
  const ends = new Map();
  for (const z of [...rows.keys()].sort((a,b)=>a-b)) {
    const row = rows.get(z).sort((a,b)=>a[0]-b[0]);
    for (let i=0; i<row.length;) {
      let [x,end] = row[i++];
      while (i<row.length && row[i][0]<=end) end=Math.max(end,row[i++][1]);
      const prev=ends.get(x);
      if (prev!==undefined && out[prev+2]===end && out[prev+3]===z) out[prev+3]+=step;
      else {
        ends.set(x,out.length);
        out.push(x,z,end,z+step);
      }
    }
  }
  return out;
}

// Pásy, nárožia a ukončenia sa môžu prekrývať aj v jednom meshi.
// Pred delením na dlaždice ponechaj na spoločnej ploche iba prvý povrch.
// Porovnáva sa len jedna vrstva naraz, nie most s cestou či farba s asfaltom.
function trimStreetOverlaps(p, attributes) {
  const cells=new Map(), seen=new Int32Array(p.length/9), cuts=new Map();
  const eps=1e-8, size=8;
  // Zahodíme aj nulové steny (napr. úplne priame napojenie dvoch ulíc).
  const empty=[];
  // tri() aj obrubníky sú orientované nahor (v rovine XZ v smere hodín).
  function separate(i,j) {
    for (let k=0;k<9;k+=3) {
      const a=i+k,b=i+(k+3)%9, x=p[a],z=p[a+2],dx=p[b]-x,dz=p[b+2]-z;
      if (dz*(p[j]-x)-dx*(p[j+2]-z)<=eps &&
          dz*(p[j+3]-x)-dx*(p[j+5]-z)<=eps &&
          dz*(p[j+6]-x)-dx*(p[j+8]-z)<=eps) return true;
    }
    return false;
  }
  function vertex(i) {
    const v=p.slice(i,i+3);
    for(const [a,n] of attributes) for(let k=0;k<n;k++) v.push(a[i/3*n+k]);
    return v;
  }
  // Rozdeľ konvexný zvyšok podľa troch polrovín. Časti vonku ponechaj,
  // vo vnútri odhoď. Na nových hranách interpoluj aj UV a profil ulice.
  function subtract(poly,j,out) {
    const start=out.length;
    let inside=poly;
    for(let k=0;k<9;k+=3) {
      const a=j+k,b=j+(k+3)%9, x=p[a],z=p[a+2],dx=p[b]-x,dz=p[b+2]-z;
      const side=v=>dz*(v[0]-x)-dx*(v[2]-z);
      const next=[], outside=[];
      let u=inside[inside.length-1],du=side(u);
      for(const v of inside) {
        const dv=side(v);
        if ((du>eps && dv< -eps) || (du< -eps && dv>eps)) {
          const t=du/(du-dv), hit=u.map((value,i)=>value+t*(v[i]-value));
          next.push(hit); outside.push(hit);
        }
        if (dv>=-eps) next.push(v);
        if (dv<=eps) outside.push(v);
        u=v;du=dv;
      }
      if(next.length<3) {out.length=start;out.push(poly);return;}
      if(outside.length>=3) out.push(outside);
      inside=next;
    }
  }
  for(let i=0;i<p.length;i+=9) {
    const y=p[i+1];
    // Nerež šikmé steny výtlkov, nájazdy ani svahy.
    if(y!==p[i+4] || y!==p[i+7]) continue;
    if ((p[i+5]-p[i+2])*(p[i+6]-p[i])-(p[i+3]-p[i])*(p[i+8]-p[i+2])<=eps) {
      cuts.set(i,empty);
      continue;
    }
    const x0=Math.floor(Math.min(p[i],p[i+3],p[i+6])/size),x1=Math.floor(Math.max(p[i],p[i+3],p[i+6])/size);
    const z0=Math.floor(Math.min(p[i+2],p[i+5],p[i+8])/size),z1=Math.floor(Math.max(p[i+2],p[i+5],p[i+8])/size);
    let pieces;
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
      const key=x*100003+z;
      let list=cells.get(key);
      if (!list) cells.set(key,list=[]);
      for(const j of list) {
        if (seen[j/9]===i || p[j+1]!==y) continue;
        seen[j/9]=i;
        if (separate(i,j) || separate(j,i)) continue;
        const next=[];
        for(const poly of pieces || [[vertex(i),vertex(i+3),vertex(i+6)]]) subtract(poly,j,next);
        pieces=next;
        if (!pieces.length) break;
      }
      list.push(i);
    }
    if (pieces) cuts.set(i,pieces);
  }
  if(!cuts.size) return;
  // Pôvodné trojuholníky počas hľadania slúžili ako masky. Až teraz
  // zbaľ nezmenené na mieste, bez druhej kópie celého mesta.
  const streams=[[p,3],...attributes];
  let written=0;
  for(let i=0;i<p.length;i+=9){
    if(cuts.has(i)) continue;
    if(written!==i) for(const [a,n] of streams) {
      const src=i/3*n, dst=written/3*n;
      for(let k=0;k<3*n;k++) a[dst+k]=a[src+k];
    }
    written+=9;
  }
  for(const [a,n] of streams) a.length=written/3*n;
  for(const pieces of cuts.values()) for(const poly of pieces) for(let k=2;k<poly.length;k++){
    const a=poly[0],b=poly[k-1],c=poly[k];
    if ((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])<=eps) continue;
    for(const v of [a,b,c]) {
      let u=0;
      for(const [arr,n] of streams) for(let l=0;l<n;l++) arr.push(v[u++]);
    }
  }
}

City.prototype.buildRoads = function (group) { for (const _ of this.buildRoadsGen(group)); }; // eslint-disable-line no-unused-vars
// stavba ciest po krokoch (yield [podiel mesta 0–1, popis]) – percentá na načítavacej obrazovke
City.prototype.buildRoadsGen = function* (group) {
  const r = decodeI16(PDATA.r);
  this.lines = [];
  for (let i = 0; i < r.length;) {
    const cls = r[i], name = r[i + 1], flags = r[i + 2], n = r[i + 3]; i += 4;
    const pts = new Float32Array(n * 2);
    for (let k = 0; k < n * 2; k++) pts[k] = r[i + k] / 2;
    i += n * 2;
    // Starý vjazd a poľné cesty na mieste novej plochy.
    if(!PDATA.names[name] && (cls===7||cls===10) &&
       (inBaseAbs(pts[0],pts[1]) || inBaseAbs(pts[pts.length-2],pts[pts.length-1])))continue;
    this.lines.push({ cls, name: PDATA.names[name] || '', flags, pts });
  }
  airportApproaches(this.lines);
  fitAccessRoads(this.lines);
  // Ostrá vlásenka (otočenie o viac ako 120°) v jednej čiare: pásy oboch ramien by sa prekryli a orezali na úzke kliny.
  // Čiara sa vo vrchole rozdelí – vrchol sa stane uzlom a dostane vlastný polygón križovatky.
  if (typeof inDistrict === 'function') for (let li = 0; li < this.lines.length; li++) {
    const L = this.lines[li], p = L.pts, n = p.length / 2; if (n < 3 || !ROAD_CLS[L.cls] || ROAD_CLS[L.cls].m !== 'asphalt') continue;
    for (let k = 1; k < n - 1; k++) {
      const ax = p[k * 2] - p[k * 2 - 2], az = p[k * 2 + 1] - p[k * 2 - 1], bx = p[k * 2 + 2] - p[k * 2], bz = p[k * 2 + 3] - p[k * 2 + 1];
      const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz); if (la < 1e-3 || lb < 1e-3) continue;
      if ((ax * bx + az * bz) / (la * lb) > -0.5 || !inDistrict(p[k * 2], p[k * 2 + 1])) continue;
      this.lines.push(Object.assign({}, L, { pts: p.slice(k * 2) })); L.pts = p.slice(0, k * 2 + 2); break; // zvyšok sa skontroluje ako nová čiara
    }
  }
  inferSidewalks(this.lines);
  // Na Kláštorskej vedie cez nadjazd jeden súbežný chodník. Jeho
  // zmapovaná os miestami leží v asfalte. Obrubník drž pri kraji cesty.
  for(const l of this.lines)if(l.name==='Kláštorská' && (l.flags&2) && l.cls===4){
    l.flags|=1;
    l.walkSide=-1;
  }
  // A. Hlinku pri AS má medzi ramenami šrafovaný asfalt. Vonkajšie
  // chodníky zostanú, vnútri nevznikne vyvýšený ostrov ani jeho kolízia.
  const asFrame=stnFrame(STN_DEF.B), forkArms=new Set();
  let stationRoad;
  for(const l of this.lines){
    const p=l.pts;
    if(l.cls!==5 || Math.abs(p[0]-asFrame.o[0])>45 || Math.abs(p[1]-asFrame.o[1])>105)continue;
    const [s,d]=asFrame.L(p[0],p[1]),[t,e]=asFrame.L(p[p.length-2],p[p.length-1]);
    if((Math.hypot(s-8.7,d-53.3)<1 && Math.hypot(t-16.5,e-88)<1)||
       (Math.hypot(s-27.5,d-81.1)<1 && Math.hypot(t-11.8,e-53.8)<1)){
      l.walkSide=1;
      forkArms.add(l);
    }
    if(Math.hypot(s-11.8,d-53.8)<1 && Math.hypot(t-34.1,e-54.1)<1)stationRoad=l;
  }
  this.mats.centre = streetFinish(new THREE.MeshStandardMaterial({roughness:.8}), 'centre');
  for (const L of this.lines) if (centreStreet(L)) L.apron = centreApron(L);
  this.bays = [];
  this.walkRoutes = [];
  // Medzi oboma jednosmerkami je parkovací ostrov, nie dvojica chodníkov.
  for(const L of this.lines) if(L.name==='Námestie SNP') L.flags &= ~1;
  const buf = {};
  const sites = this.erosion = [];
  let block = 0, canErode = false;
  const B = (m, y) => buf[m + y] || (buf[m + y] = { m, y, pos: [], uv: [], rd: [], wear: [], al: m === 'walk' || m === 'cobble' || m === 'path' });
  const WALK_H = 0.08, WALK_W = 2.6;
  const tri = (b, a, c, d, y) => { // a,c,d = [x, z, across, along, hw]; vrchná strana hore
    const up = (c[1] - a[1]) * (d[0] - a[0]) - (c[0] - a[0]) * (d[1] - a[1]) > 0;
    for (const q of (up ? [a, c, d] : [a, d, c])) {
      b.pos.push(q[0], y + (q[5] || 0), q[1]);
      b.wear.push(block, q[6] || 0);
      if (b.al && q[4] !== 99) b.uv.push(q[3] / 3, q[2] / 3); else b.uv.push(q[0] / 8, q[1] / 8);
      b.rd.push(q[2], q[3], q[4]);
    }
  };
  // ------------------------------------------------ uzly a ramená (skupiny podľa materiálu)
  const groupOf = (cls) => { const c = ROAD_CLS[cls]; if (!c || c.m === 'zebra') return null; return c.m; };
  const nodes = new Map(), nk = (g, x, z) => g + '|' + Math.round(x * 2) + ',' + Math.round(z * 2);
  const lineLen = (p) => { let t = 0; for (let k = 0; k < p.length - 2; k += 2) t += Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]); return t; };
  this.lines.forEach((L, li) => {
    const g = groupOf(L.cls); if (!g) return;
    const p = L.pts, n = p.length / 2; if (n < 2) return;
    L.len = lineLen(p); L.trim = [0, 0];
    for (const end of [0, 1]) {
      const j = end ? n - 1 : 0, j2 = end ? n - 2 : 1;
      let ux = p[j2 * 2] - p[j * 2], uz = p[j2 * 2 + 1] - p[j * 2 + 1]; const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l;
      const key = nk(g, p[j * 2], p[j * 2 + 1]);
      let N = nodes.get(key); if (!N) nodes.set(key, N = { x: p[j * 2], z: p[j * 2 + 1], g, arms: [] });
      N.arms.push({ li, end, ux, uz, hw: ROAD_CLS[L.cls].w / 2, y: ROAD_CLS[L.cls].y, walk: (L.flags & 1) && L.cls >= 2 && L.cls <= 6, cls: L.cls });
    }
  });
  const junc = [], corners = [];
  for (const [, N] of nodes) {
    const A = N.arms; if (A.length < 2) { const a = A[0]; a.cap = true; continue; }
    A.sort((a, b) => Math.atan2(a.uz, a.ux) - Math.atan2(b.uz, b.ux));
    const m = A.length;
    for (const a of A) a.d = 0;
    const X = [];
    for (let i = 0; i < m; i++) {
      const a = A[i], b = A[(i + 1) % m];
      // ľavý okraj a (normála doľava = proti smeru hodín) a pravý okraj b
      const anx = -a.uz, anz = a.ux, bnx = -b.uz, bnz = b.ux;
      const px = N.x + anx * a.hw, pz = N.z + anz * a.hw, qx = N.x - bnx * b.hw, qz = N.z - bnz * b.hw;
      const det = a.ux * (-b.uz) - a.uz * (-b.ux);
      let s, t;
      if (Math.abs(det) < 0.08) { s = t = 0; }
      else { const rx = qx - px, rz = qz - pz; s = (rx * (-b.uz) - rz * (-b.ux)) / det; t = (a.ux * rz - a.uz * rx) / det; }
      const ang = Math.acos(clamp(a.ux * b.ux + a.uz * b.uz, -1, 1));
      if (!(s >= 0) || !(t >= 0) || s > 40 || t > 40) { s = t = Math.min(a.hw, b.hw) * (m > 2 ? 1 : 0); }
      X.push({ s, t, x: px + a.ux * s, z: pz + a.uz * s, ang });
    }
    const road = N.g === 'asphalt', R0 = road ? 3.5 : N.g === 'water' ? 0 : 1.0;
    for (let i = 0; i < m; i++) {
      const a = A[i], prev = X[(i - 1 + m) % m], next = X[i];
      const fil = (x) => (x.ang > 2.8 ? 0 : R0 * (m > 2 ? 1 : 0.6));
      a.d = Math.max(next.s + fil(next), prev.t + fil(prev), m > 2 ? a.hw * 0.4 : 0);
      const L = this.lines[a.li]; a.d = Math.min(a.d, L.len * 0.45);
      L.trim[a.end] = a.d;
    }
    // polygón križovatky: konce ramien + zaoblené rohy (kvadratická Bézierova krivka cez priesečník okrajov)
    const poly = [];
    for (let i = 0; i < m; i++) {
      const a = A[i], b = A[(i + 1) % m], x = X[i];
      const anx = -a.uz, anz = a.ux, bnx = -b.uz, bnz = b.ux;
      const aL = [N.x + anx * a.hw + a.ux * a.d, N.z + anz * a.hw + a.uz * a.d], bR = [N.x - bnx * b.hw + b.ux * b.d, N.z - bnz * b.hw + b.uz * b.d];
      poly.push([N.x - anx * a.hw + a.ux * a.d, N.z - anz * a.hw + a.uz * a.d], aL);
      const cx = x.s > 0.01 || x.t > 0.01 ? x.x : (aL[0] + bR[0]) / 2, cz = x.s > 0.01 || x.t > 0.01 ? x.z : (aL[1] + bR[1]) / 2;
      const curve = [];
      for (let k = 1; k < 8; k++) { const t = k / 8, u = 1 - t; curve.push([u * u * aL[0] + 2 * u * t * cx + t * t * bR[0], u * u * aL[1] + 2 * u * t * cz + t * t * bR[1]]); }
      poly.push(...curve);
      // roh chodníka (ak majú obe ramená chodník)
      const sideA = this.lines[a.li].walkSide, sideB = this.lines[b.li].walkSide;
      if (a.walk && b.walk && N.g === 'asphalt' && x.ang > 0.75 &&
          (!sideA || sideA === (a.end ? -1 : 1)) && (!sideB || sideB === (b.end ? 1 : -1))) {
        corners.push({N, pts:[aL, ...curve, bR], y:Math.max(a.y,b.y), la:a.li, lb:b.li,
          normals:[anx,anz,-bnx,-bnz]});
      }
    }
    junc.push({ N, poly, y: Math.max(...A.map((a) => a.y)) + 0.0006 });
  }
  // je koniec čiary v križovatke (stupeň >= 3)? + informácie pre značky
  const endJ = (L, end) => { const p = L.pts, n = p.length / 2, j = end ? n - 1 : 0, g = groupOf(L.cls); if (!g) return false; const N = nodes.get(nk(g, p[j * 2], p[j * 2 + 1])); return !!N && N.arms.length >= 3; };
  this.roadNodes = [];
  for (const [, N] of nodes) if (N.g === 'asphalt' && N.arms.length >= 3) this.roadNodes.push({ x: N.x, z: N.z, arms: N.arms.map((a) => ({ li: a.li, ux: a.ux, uz: a.uz, hw: a.hw, d: a.d || 0, cls: a.cls, walk: !!a.walk })) });
  yield [0.06, 'Mesto – križovatky'];
  // ------------------------------------------------ mriežka úsekov (test „bod leží na inej ceste")
  const SG = 16, sgrid = new Map(), sk = (ix, iz) => ix * 100003 + iz;
  this.lines.forEach((L, li) => {
    // Aj poľná cesta môže mať výjazd na asfalt (Žilinská pri letisku).
    // Cez jej ústie nesmie pokračovať obrubník, parkovanie ani plná čiara.
    const c = ROAD_CLS[L.cls]; if (!c || (c.m !== 'asphalt' && L.cls !== 11)) return;
    const p = L.pts, hw = c.w / 2, n = p.length / 2;
    for (let k = 0; k < n - 1; k++) {
      const x1 = p[k * 2], z1 = p[k * 2 + 1], x2 = p[k * 2 + 2], z2 = p[k * 2 + 3], e = hw + WALK_W + 1;
      for (let ix = Math.floor((Math.min(x1, x2) - e) / SG); ix <= Math.floor((Math.max(x1, x2) + e) / SG); ix++)
        for (let iz = Math.floor((Math.min(z1, z2) - e) / SG); iz <= Math.floor((Math.max(z1, z2) + e) / SG); iz++) {
          const key = sk(ix, iz); let a = sgrid.get(key); if (!a) sgrid.set(key, a = []); a.push(li, k);
        }
    }
  });
  // vzdialenosť bodu od osi čiary (bez predĺženia za koncové body čiary); vráti -1 ak sa premieta mimo
  const segDist = (L, k, x, z) => {
    const p = L.pts, n = p.length / 2, x1 = p[k * 2], z1 = p[k * 2 + 1], dx = p[k * 2 + 2] - x1, dz = p[k * 2 + 3] - z1, l2 = dx * dx + dz * dz || 1;
    let t = ((x - x1) * dx + (z - z1) * dz) / l2;
    if ((t < 0 && k === 0) || (t > 1 && k === n - 2)) return -1;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(x - x1 - dx * t, z - z1 - dz * t);
  };
  // leží bod na vozovke inej cesty? (ex1/ex2 = vynechané čiary)
  const onOther = (x, z, ex1, ex2, pad) => {
    const a = sgrid.get(sk(Math.floor(x / SG), Math.floor(z / SG))); if (!a) return false;
    for (let i = 0; i < a.length; i += 2) {
      const li = a[i]; if (li === ex1 || li === ex2) continue;
      const L = this.lines[li], d = segDist(L, a[i + 1], x, z);
      if (d >= 0 && d < ROAD_CLS[L.cls].w / 2 + pad) return true;
    }
    return false;
  };
  // leží bod na chodníku inej cesty s nižším indexom?
  const onOtherWalk = (x, z, li0) => {
    const a = sgrid.get(sk(Math.floor(x / SG), Math.floor(z / SG))); if (!a) return false;
    for (let i = 0; i < a.length; i += 2) {
      const li = a[i]; if (li >= li0) continue;
      const L = this.lines[li]; if (!((L.flags & 1) && L.cls >= 2 && L.cls <= 6)) continue;
      const d = segDist(L, a[i + 1], x, z);
      if (d >= 0 && d < ROAD_CLS[L.cls].w / 2 + WALK_W) return true;
    }
    return false;
  };
  for (const J of junc) {
    const centre = J.N.g==='cobble' && J.N.arms.some(a=>this.lines[a.li].apron);
    const b = B(centre?'centre':J.N.g, J.y), c = [J.N.x, J.N.z, 0, 0, centre?3:60];
    for (let i = 0; i < J.poly.length; i++) { const p = J.poly[i], q = J.poly[(i + 1) % J.poly.length]; tri(b, c, [p[0], p[1], 0, 0, c[4]], [q[0], q[1], 0, 0, c[4]], J.y); }
  }
  yield [0.09, 'Mesto – cesty a chodníky'];
  // ------------------------------------------------ pásy ciest (súvislé, skosené spoje)
  const marks = { pos: [], uv: [], m: 'mark', y: 0 }, curbs = { pos: [], uv: [], m: 'curb', y: 0 };
  const vert = { pos: [], nrm: [] };
  const vquad = (x1, z1, x2, z2, y0, y1, nx, nz) => { vert.pos.push(x1, y0, z1, x2, y0, z2, x2, y1, z2, x1, y0, z1, x2, y1, z2, x1, y1, z1); for (let r = 0; r < 6; r++) vert.nrm.push(nx, 0, nz);
    const ex = x2 - x1, ez = z2 - z1; if (-ez * nx + ex * nz < 0) { const P = vert.pos, o = P.length - 18; for (const [a, b] of [[1, 2], [4, 5]]) for (let c = 0; c < 3; c++) { const t = P[o + a * 3 + c]; P[o + a * 3 + c] = P[o + b * 3 + c]; P[o + b * 3 + c] = t; } } };
  const flatStrip = (bb, x1, z1, x2, z2, hw) => { // jednoduchý pás (značenie)
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz); if (len < 0.01) return;
    const nx = -dz / len * hw, nz = dx / len * hw;
    const P = [[x1 + nx, z1 + nz], [x1 - nx, z1 - nz], [x2 + nx, z2 + nz], [x2 - nx, z2 - nz]];
    for (const j of [0, 2, 1, 1, 2, 3]) bb.pos.push(P[j][0], bb.y, P[j][1]);
  };
  // orezanie lomenej čiary od začiatku d0 a od konca d1
  const cut = (p, d0, d1, total) => {
    const out = []; let acc = 0; const a = d0, b = total - d1; if (b - a < 0.2) return out;
    for (let k = 0; k < p.length - 2; k += 2) {
      const x1 = p[k], z1 = p[k + 1], x2 = p[k + 2], z2 = p[k + 3], len = Math.hypot(x2 - x1, z2 - z1);
      const s0 = Math.max(a, acc), s1 = Math.min(b, acc + len);
      if (s1 > s0) {
        const f0 = len > 0 ? (s0 - acc) / len : 0, f1 = len > 0 ? (s1 - acc) / len : 0;
        const P0 = [x1 + (x2 - x1) * f0, z1 + (z2 - z1) * f0, s0], P1 = [x1 + (x2 - x1) * f1, z1 + (z2 - z1) * f1, s1];
        if (!out.length || Math.hypot(out[out.length - 1][0] - P0[0], out[out.length - 1][1] - P0[1]) > 0.01) out.push(P0);
        out.push(P1);
      }
      acc += len;
    }
    return out;
  };
  // pás medzi posunmi o0..o1 od osi (skosený spoj; o záporné = pravá strana)
  const band = (b, P, o0, o1, y, hwRd, alongOff = 0) => {
    const n = P.length; if (n < 2) return;
    const off = [];
    for (let k = 0; k < n; k++) {
      const pa = P[Math.max(0, k - 1)], pb = P[Math.min(n - 1, k + 1)];
      let tx = 0, tz = 0;
      if (k > 0) { const dx = P[k][0] - pa[0], dz = P[k][1] - pa[1], l = Math.hypot(dx, dz) || 1; tx += dx / l; tz += dz / l; }
      if (k < n - 1) { const dx = pb[0] - P[k][0], dz = pb[1] - P[k][1], l = Math.hypot(dx, dz) || 1; tx += dx / l; tz += dz / l; }
      const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      let nx = -tz, nz = tx;
      // dĺžka skosenia (obmedzená)
      let mlen = 1;
      if (k > 0 && k < n - 1) { const dx = P[k][0] - pa[0], dz = P[k][1] - pa[1], l = Math.hypot(dx, dz) || 1; const c = Math.abs(nx * (-dz / l) + nz * (dx / l)); mlen = 1 / Math.max(0.5, c); }
      off.push([nx * mlen, nz * mlen]);
    }
    for (let k = 0; k < n - 1; k++) {
      const A0 = P[k], A1 = P[k + 1], N0 = off[k], N1 = off[k + 1];
      const q = (Pp, Nn, o) => [Pp[0] + Nn[0] * o, Pp[1] + Nn[1] * o, o > 0 ? Math.min(o, hwRd) : Math.max(o, -hwRd), Pp[2] + alongOff, hwRd];
      const edge=(pt,N,o)=>q(pt,N,o+(pt.recess||0)*Math.sign(o)*(o===o0?1:.64));
      const a0=edge(A0,N0,o0), b0=edge(A0,N0,o1), a1=edge(A1,N1,o0), b1=edge(A1,N1,o1);
      if (b.m === 'centre' && y>.1) for (const pt of [a0,b0,a1,b1]) pt[4]=30;
      if (b.m === 'walk') for (const pt of [a0,b0,a1,b1]) pt[4] = Math.abs(o0);
      if (canErode && (b.m === 'asphalt' || b.m === 'walk') &&
          erodeBand(b, [a0,a1,b1,b0], y, tri, sites)) continue;
      tri(b, a0, a1, b1, y); tri(b, a0, b1, b0, y);
    }
    return off;
  };
  // zhustenie lomenej čiary (body [x, z, s]) na kroky <= st
  const dens = (P, st) => {
    const out = [];
    for (let k = 0; k < P.length; k++) {
      if (k > 0) { const a = P[k - 1], b = P[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.floor(l / st); for (let j = 1; j <= m; j++) { const f = j / (m + 1); out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]); } }
      out.push(P[k]);
    }
    return out;
  };
  // úsek chodníka s obrubníkom a čelami; uzavreté konce
  const curbUV = [];
  let curbRun = 0;
  const curbJoint = (a,b) => {
    const next = curbRun + Math.hypot(a[0]-b[0],a[1]-b[1]);
    curbUV.push(curbRun,0, curbRun,1, next,1, curbRun,0, next,1, next,0);
    curbRun = next;
  };
  const walkRun = (wb, Pw0, sg, hw, wy, ry, cap0, cap1, li) => {
    if (Pw0.length < 2) return;
    // zjednodušenie: zhustené body ležia na priamkach – ponechať len zlomy
    const Pw = [Pw0[0]];
    for (let k = 1; k < Pw0.length - 1; k++) {
      const a = Pw[Pw.length - 1], b = Pw0[k], c = Pw0[k + 1];
      const ax = b[0] - a[0], az = b[1] - a[1], bx = c[0] - b[0], bz = c[1] - b[1], la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
      if (la > 0.01 && lb > 0.01 && Math.abs(ax * bz - az * bx) / (la * lb) < 0.004 && ax * bx + az * bz > 0 && Math.abs(TERR.h(b[0], b[1]) - (TERR.h(a[0], a[1]) * lb + TERR.h(c[0], c[1]) * la) / (la + lb)) < 0.04) continue;
      Pw.push(b);
    }
    Pw.push(Pw0[Pw0.length - 1]);
    // Na rovnom úseku odsuň skutočný obrubník aj jeho fyziku, aby zostal voľný jazdný pruh.
    const road=this.lines[li];
    if(Pw.length===2 && road.cls>=4 && road.cls<=6 && !(road.flags&6)){
      const [a,b]=Pw, length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const ux=(b[0]-a[0])/length, uz=(b[1]-a[1])/length;
      const point=(t,w)=>[a[0]+t*ux-sg*w*uz,a[1]+t*uz+sg*w*ux];
      const count=Math.min(6,Math.floor((length-14)/6.1));
      const start=(length-count*6.1)/2, end=length-start;
      let free=count>=2 && hash01(li,sg+52)<.63;
      if (free && (road.apron || inDistrict(a[0],a[1]))) {
        // Záliv nesmie zasiahnuť zastávku, priechod ani mobiliár pri kraji cesty.
        const ip=PDATA.ip;
        for(let k=0;k<ip.length;k+=4) {
          const dx=ip[k+1]/2-a[0],dz=ip[k+2]/2-a[1],u=dx*ux+dz*uz,v=sg*(dz*ux-dx*uz);
          const margin=ip[k]===INF.BUS?12:2.5;
          if (v>hw-.5 && v<hw+3.1 && u>=start-margin && u<=end+margin) {free=false;break;}
        }
      }
      for(let t=start-2;free && t<=end+2;t+=1.8){
        const [x,z]=point(t,hw+2);
        free=!onOther(x,z,li,-1,2.2)&&Math.abs(TERR.h(x,z))<.015;
      }
      if(free){
        const pts=[[start-2,0],[start,2.3],[end,2.3],[end+2,0]];
        const asphalt=B('asphalt',ry);
        const corner=(t,w)=>[...point(t,hw+w),w,t,60];
        for(let i=0;i<pts.length;i++){
          const [t,w]=pts[i];
          Pw.splice(i+1,0,Object.assign([...point(t,0),a[2]+t],{recess:w}));
          if(!i)continue;
          const [u,h]=pts[i-1];
          if(w)tri(asphalt,corner(u,0),corner(t,0),corner(t,w),ry);
          if(h)tri(asphalt,corner(u,0),corner(t,w),corner(u,h),ry);
        }
        marks.y=ry+.008;
        for(let j=0;j<=count;j++){
          const t=start+6.1*j;
          flatStrip(marks,...point(t,hw+.01),...point(t,hw+2.17),.053);
          if(j===count)break;
          flatStrip(marks,...point(t,hw+.05),...point(t+6.1,hw+.05),.046);
          const [x,z]=point(t+3.05,hw+1.12);
          this.bays.push({x,z,rot:Math.atan2(-sg*ux,-sg*uz),paint:Math.floor(hash01(li+sg,j+17)*20),taken:hash01(li+sg,j+44)<.59});
        }
        const path=[...point(start,hw+3.2),...point(end,hw+3.2)];
        this.walkRoutes.push(path);
        road.baySides=(road.baySides||0)|(sg===1?1:2);
      }
    }
    const off = band(wb, Pw, sg * hw, sg * (hw + WALK_W), wy, 99, 0);
    curbs.y = wy + 0.003;
    const at = (k, o) => {
      const w=o+(Pw[k].recess||0)*(o>hw+1?.64:1);
      return [Pw[k][0]+off[k][0]*sg*w,Pw[k][1]+off[k][1]*sg*w];
    };
    for (let k = 0; k < Pw.length - 1; k++) {
      const i0 = at(k, hw), i1 = at(k + 1, hw), o0 = at(k, hw + WALK_W), o1 = at(k + 1, hw + WALK_W), cx0 = at(k, hw + 0.24), cx1 = at(k + 1, hw + 0.24);
      curbJoint(i0, i1);
      curbs.pos.push(i0[0], curbs.y, i0[1], cx0[0], curbs.y, cx0[1], cx1[0], curbs.y, cx1[1], i0[0], curbs.y, i0[1], cx1[0], curbs.y, cx1[1], i1[0], curbs.y, i1[1]);
      const ex = i1[0] - i0[0], ez = i1[1] - i0[1], el = Math.hypot(ex, ez) || 1, nnx = -ez / el, nnz = ex / el, sgn = (nnx * (o0[0] - i0[0]) + nnz * (o0[1] - i0[1])) > 0 ? -1 : 1;
      vquad(i0[0], i0[1], i1[0], i1[1], ry - 0.02, wy, nnx * sgn, nnz * sgn);
      vquad(o0[0], o0[1], o1[0], o1[1], 0, wy, -nnx * sgn, -nnz * sgn);
      const pl = Math.hypot(i1[0] - i0[0], i1[1] - i0[1]), m = Math.max(1, Math.ceil(pl / 6));
      for (let j = 0; j < m; j++) { const f0 = j / m, f1 = (j + 1) / m, L = (A, B, f) => A + (B - A) * f; walkSegs.push(L(i0[0], i1[0], f0), L(i0[1], i1[1], f0), L(i0[0], i1[0], f1), L(i0[1], i1[1], f1), L(o0[0], o1[0], f1), L(o0[1], o1[1], f1), L(o0[0], o1[0], f0), L(o0[1], o1[1], f0), wy); }
    }
    // čelá na koncoch (chodník sa nekončí „dutý")
    const n = Pw.length;
    for (const [k, kk, on] of [[0, 1, cap0], [n - 1, n - 2, cap1]]) {
      if (!on) continue;
      const i = at(k, hw), o = at(k, hw + WALK_W); let tx = Pw[k][0] - Pw[kk][0], tz = Pw[k][1] - Pw[kk][1]; const tl = Math.hypot(tx, tz) || 1;
      vquad(i[0], i[1], o[0], o[1], 0, wy, tx / tl, tz / tl);
    }
  };
  const walkSegs = [];
  // zhustenie na svahoch (terén nie je rovina) – body každé 4 m
  const densT = (P) => {
    const out = [P[0]];
    for (let k = 1; k < P.length; k++) {
      const a = P[k - 1], b = P[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l > 5) {
        let bumpy = false; for (const f of [0, 0.25, 0.5, 0.75, 1]) if (Math.abs(TERR.h(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)) > 0.03) { bumpy = true; break; }
        if (bumpy) { const m = Math.ceil(l / 4); for (let j = 1; j < m; j++) { const f = j / m; out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]); } }
      }
      out.push(b);
    }
    return out;
  };
  const rails = [];
  for (let LI = 0; LI < this.lines.length; LI++) {
    if ((LI & 255) === 0) yield [0.09 + 0.2 * LI / this.lines.length, 'Mesto – cesty a chodníky'];
    const L = this.lines[LI], c = ROAD_CLS[L.cls]; if (!c) continue;
    const p = L.pts, hw = c.w / 2;
    block = pavementRandom(p[0], p[1])();
    canErode = !(L.flags & 2);
    if (c.m === 'zebra') {
      for (let k = 0; k < p.length - 2; k += 2) {
        const x1 = p[k], z1 = p[k + 1], dx = p[k + 2] - x1, dz = p[k + 3] - z1, len = Math.hypot(dx, dz); if (len < 0.5) continue;
        const ux = dx / len, uz = dz / len; marks.y = 0.056;
        // pruhy len na vozovke (čiara priechodu v dátach často pokračuje cez chodník a trávnik)
        for (let t = 0.4; t < len - 0.2; t += 1.0) { const cx = x1 + ux * t, cz = z1 + uz * t; if (!onOther(cx, cz, -1, -1, -0.15)) continue; flatStrip(marks, cx - uz * 1.6, cz + ux * 1.6, cx + uz * 1.6, cz - ux * 1.6, 0.25); }
      }
      continue;
    }
    if (!L.trim) continue;
    const total = L.len, P = cut(p, L.trim[0], L.trim[1], total);
    if (L.apron) {
      // Podklad pod obrubníkmi a pešou zónou, bez prekrytia asfaltu.
      const full = cut(p,0,0,total);
      if (full.length>=2) band(B('centre',.032),full,-L.apron,L.apron,.032,L.cls===8?3:30);
    }
    if (P.length >= 2) band(B(L.apron && L.cls===8 ? 'centre' : c.m, c.y), (L.flags & 2) ? P : densT(P), -hw, hw, c.y, hw);
    // Podklad patrí iba pod odrezané konce na križovatkách. Uprostred
    // pásu by presvital cez výtlky hlbšie než rozdiel oboch vrstiev.
    if (c.m === 'asphalt' && L.cls <= 7 && !(L.flags & 2) && (L.trim[0] > 0.05 || L.trim[1] > 0.05)) {
      // vlastný materiál posunutý v hĺbke dozadu: skutočná vozovka ho vždy prekryje (žiadne blikanie z diaľky)
      if (!this.mats.under) { const m = this.roadMaterial(); m.polygonOffset = true; m.polygonOffsetFactor = 2; m.polygonOffsetUnits = 4; this.mats.under = m; }
      const pad=(start,end)=>{
        const Pu=cut(p,start,total-end,total);
        if(Pu.length>=2) band(B('under',.034),densT(Pu),-hw,hw,.034,hw);
      };
      const a=L.trim[0]+.3, b=total-L.trim[1]-.3;
      if(a>=b) pad(0,total);
      else {
        if(L.trim[0]>.05) pad(0,a);
        if(L.trim[1]>.05) pad(b,total);
      }
    }
    // zaoblený koniec slepej cesty
    const N0 = nodes.get(nk(c.m, p[0], p[1]));
    // chodníky s obrubníkom – len tam, kde neležia na inej vozovke / inom chodníku
    if ((L.flags & 1) && L.cls >= 2 && L.cls <= 6) {
      const wy = c.y + WALK_H, li = LI, Pw = dens(cut(p, L.trim[0], L.trim[1], total), 2);
      if (Pw.length >= 2) {
        const wb = B(L.apron ? 'centre' : 'walk', wy);
        for (const sg of [-1, 1]) {
          if(L.walkSide && L.walkSide!==sg)continue;
          const ok = [];
          for (let k = 0; k < Pw.length - 1; k++) {
            const A0 = Pw[k], A1 = Pw[k + 1], mx = (A0[0] + A1[0]) / 2, mz = (A0[1] + A1[1]) / 2, dx = A1[0] - A0[0], dz = A1[1] - A0[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * sg, nz = dx / l * sg;
            let good = true;
            for (const f of [0.1, 0.5, 0.9]) { const px = A0[0] + dx * f, pz = A0[1] + dz * f; for (const o of [hw + 0.35, hw + WALK_W * 0.5, hw + WALK_W - 0.3]) if (onOther(px + nx * o, pz + nz * o, li, -1, 0.05)) { good = false; break; } if (!good) break; }
            if (good && onOtherWalk(mx + nx * (hw + WALK_W * 0.5), mz + nz * (hw + WALK_W * 0.5), li)) good = false;
            ok.push(good);
          }
          let k0 = 0;
          while (k0 < ok.length) {
            if (!ok[k0]) { k0++; continue; }
            let k1 = k0; while (k1 < ok.length && ok[k1]) k1++;
            walkRun(wb, Pw.slice(k0, k1 + 1), sg, hw, wy, c.y, k0 > 0 || L.trim[0] < 0.5 || true, k1 < ok.length || true, LI);
            k0 = k1;
          }
        }
      }
    }
    void N0;
    // vodorovné značenie na KAŽDEJ ceste (nie v plochách križovatiek, nie na inej vozovke)
    if (!(L.flags & 4) && P.length >= 2 && (c.m === 'asphalt' || L.cls === 8 || L.cls === 9)) {
      const customFork=stationRoad && forkArms.size===2;
      const customEdge=customFork && forkArms.has(L);
      const li0 = LI; marks.y = c.y + 0.004;
      const tot = P[P.length - 1][2], s0 = P[0][2];
      // plná stredová čiara pred križovatkou (posledných 12 m)
      const j0 = endJ(L, 0), j1 = endJ(L, 1);
      const solidAt = (sAlong) => (j0 && sAlong - s0 < 12) || (j1 && tot - sAlong < 12);
      // kúsky čiary: súvislé (nadväzujúce) kúsky sa zlúčia do jedného pásu
      const runs = new Map();
      const flush = (key) => { const r = runs.get(key); if (r) { flatStrip(marks, r[0], r[1], r[2], r[3], r[4]); runs.delete(key); } };
      const piece = (x1, z1, ux, uz, t, t2, off, w) => {
        if((customFork && L===stationRoad) || (customEdge && off<0))return;
        const ox = -uz * off, oz = ux * off, tm = (t + t2) / 2, key = off.toFixed(2);
        if (c.m === 'asphalt' && (onOther(x1+ux*tm+ox,z1+uz*tm+oz,li0,-1,-.15) ||
            onOther(x1+ux*t+ox,z1+uz*t+oz,li0,-1,-.05) ||
            onOther(x1+ux*t2+ox,z1+uz*t2+oz,li0,-1,-.05))) { flush(key); return; }
        const ax = x1 + ux * t + ox, az = z1 + uz * t + oz, bx = x1 + ux * t2 + ox, bz = z1 + uz * t2 + oz, r = runs.get(key);
        if (r && Math.hypot(r[2] - ax, r[3] - az) < 0.02 && r[4] === w && Math.abs(TERR.h(ax, az)) < 0.03 && Math.abs(TERR.h(bx, bz)) < 0.03 && Math.abs(TERR.h(r[0], r[1])) < 0.03) { const dx1 = r[2] - r[0], dz1 = r[3] - r[1], dx2 = bx - ax, dz2 = bz - az, l1 = Math.hypot(dx1, dz1), l2 = Math.hypot(dx2, dz2); if (l1 > 0 && l2 > 0 && Math.abs(dx1 * dz2 - dz1 * dx2) / (l1 * l2) < 0.003) { r[2] = bx; r[3] = bz; return; } }
        flush(key); runs.set(key, [ax, az, bx, bz, w]);
      };
      for (let k = 0; k < P.length - 1; k++) {
        const x1 = P[k][0], z1 = P[k][1], x2 = P[k + 1][0], z2 = P[k + 1][1], a0 = P[k][2];
        const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz); if (len < 0.05) continue;
        const ux = dx / len, uz = dz / len;
        if (L.cls === 1) { // diaľnica: jazdné pruhy, stredný deliaci pás, okraje
          for (const off of [-hw / 2, hw / 2]) for (let t = ((3 - a0) % 12 + 12) % 12; t < len; t += 12) piece(x1, z1, ux, uz, t, Math.min(len, t + 6), off, 0.08);
          for (let t = 0; t < len; t += 1.5) { const t2 = Math.min(len, t + 1.5); piece(x1, z1, ux, uz, t, t2, 0, 0.12); for (const sg of [-1, 1]) piece(x1, z1, ux, uz, t, t2, sg * (hw - 0.5), 0.12); }
          continue;
        }
        if (c.m === 'asphalt' && L.cls <= 6) {
          // stredová čiara: prerušovaná 3/6 m, pred križovatkou plná
          for (let t = 0; t < len; t += 1.5) {
            const t2 = Math.min(len, t + 1.5), sA = a0 + (t + t2) / 2;
            if (solidAt(sA) || (((sA - s0) % 9) + 9) % 9 < 3) piece(x1, z1, ux, uz, t, t2, 0, 0.065);
          }
          // vodiace čiary pri okraji (plné; na obytných uliciach prerušované 1,5/1,5)
          const eo = hw - (L.cls <= 4 ? 0.4 : 0.3), dash = false;
          for (let t = 0; t < len; t += 1.5) {
            const t2 = Math.min(len, t + 1.5), sA = a0 + t;
            if (dash && Math.floor((sA - s0) / 1.5) % 2) continue;
            for (const sg of [-1, 1]) piece(x1, z1, ux, uz, t, t2, sg * eo, L.cls <= 4 ? 0.065 : 0.05);
          }
        } else if (L.cls === 7) { // obslužná: vodiace čiary prerušované
          for (let t = 0; t < len; t += 1) { const sA = a0 + t; if (Math.floor((sA - s0) / 1) % 2) continue; for (const sg of [-1, 1]) piece(x1, z1, ux, uz, t, Math.min(len, t + 1), sg * (hw - 0.25), 0.05); }
        } else if (L.cls === 9) { // cyklochodník mimo ulíc: deliaca prerušovaná čiara (chodník popri ceste ju nemá)
          for (let t = ((1 - a0) % 4 + 4) % 4; t < len; t += 4) { const tm = Math.min(len, t + 0.75); if (onOther(x1 + ux * tm, z1 + uz * tm, -1, -1, WALK_W + 2)) continue; piece(x1, z1, ux, uz, t, Math.min(len, t + 1.5), 0, 0.05); }
        } else if (L.cls === 8 && !L.apron) { // pešia zóna: okrajové čiary (prerušované)
          for (let t = ((1 - a0) % 3 + 3) % 3; t < len; t += 3) for (const sg of [-1, 1]) piece(x1, z1, ux, uz, t, Math.min(len, t + 1), sg * (hw - 0.35), 0.06);
        }
      }
      for (const key of [...runs.keys()]) flush(key);
    }
    if ((L.flags & 2) && L.cls <= 9) for (let k = 0; k < p.length - 2; k += 2) {
      const x1 = p[k], z1 = p[k + 1], x2 = p[k + 2], z2 = p[k + 3], len = Math.hypot(x2 - x1, z2 - z1); if (len < 0.01) continue;
      const ux = (x2 - x1) / len, uz = (z2 - z1) / len;
      for(const sg of [-1,1]){
        const local=inDistrict(x1,z1) || inDistrict(x2,z2);
        const walk=local && (L.flags&1) && L.cls<=6 && (!L.walkSide || L.walkSide===sg);
        const off=sg*(hw+(walk?WALK_W:0)+(local ? .58 : .15));
        const ox=-uz*off,oz=ux*off;
        rails.push(x1+ox,z1+oz,x2+ox,z2+oz,LI);
      }
    }
  }
  block = 0;
  // križovatky: čiary „daj prednosť" na vedľajších cestách, vodiace čiary hlavnej cesty cez križovatku
  for (const J of this.roadNodes) {
    const A = J.arms; let minC = 99; for (const a of A) minC = Math.min(minC, a.cls);
    if (minC > 7) continue;
    marks.y = Math.max(...A.map((a) => ROAD_CLS[a.cls].y)) + 0.0046;
    const major = A.filter((a) => a.cls === minC), minor = A.filter((a) => a.cls > minC && a.cls <= 7);
    J.minC = minC;
    for (const a of minor) {
      const d = a.d + 0.3, cx = J.x + a.ux * d, cz = J.z + a.uz * d, rx = a.uz, rz = -a.ux;
      if ((this.lines[a.li].flags&4) || onOther(cx,cz,a.li,-1,.1))continue;
      for (let o = 0.15; o < a.hw - 0.2; o += 1.0) { const o2 = Math.min(a.hw - 0.2, o + 0.5); flatStrip(marks, cx + rx * o, cz + rz * o, cx + rx * o2, cz + rz * o2, 0.15); }
    }
    if (major.length === 2 && minor.length && minC <= 6) {
      const [p, q] = major; if (p.ux * q.ux + p.uz * q.uz > -0.8) continue;
      const Ep = [J.x + p.ux * p.d, J.z + p.uz * p.d], Eq = [J.x + q.ux * q.d, J.z + q.uz * q.d];
      let Dx = Eq[0] - Ep[0], Dz = Eq[1] - Ep[1]; const Dl = Math.hypot(Dx, Dz); if (Dl < 1) continue; Dx /= Dl; Dz /= Dl;
      let nx = -Dz, nz = Dx; const m = minor[0]; if (nx * m.ux + nz * m.uz < 0) { nx = -nx; nz = -nz; }
      const eo = p.hw - 0.4;
      for (let t = 0.5; t < Dl - 0.5; t += 2) {
        const t2 = Math.min(Dl - 0.5, t + 1);
        flatStrip(marks, Ep[0] + Dx * t + nx * eo, Ep[1] + Dz * t + nz * eo, Ep[0] + Dx * t2 + nx * eo, Ep[1] + Dz * t2 + nz * eo, 0.065);
        flatStrip(marks, Ep[0] + Dx * t, Ep[1] + Dz * t, Ep[0] + Dx * t2, Ep[1] + Dz * t2, 0.065);
      }
    }
  }
  // slepé konce: polkruh
  for (const [, N] of nodes) {
    if (N.arms.length !== 1 || N.g === 'water' || N.g === 'rail') continue;
    const a = N.arms[0], b = B(N.g==='cobble' && this.lines[a.li].apron?'centre':N.g, a.y), nx = -a.uz, nz = a.ux, c = [N.x, N.z, 0, 0, a.hw];
    const pt = (t) => [N.x - a.ux * a.hw * Math.sin(t) + nx * a.hw * Math.cos(t), N.z - a.uz * a.hw * Math.sin(t) + nz * a.hw * Math.cos(t), 0, 0, a.hw];
    for (let k = 0; k < 10; k++) tri(b, c, pt(k / 10 * Math.PI), pt((k + 1) / 10 * Math.PI), a.y);
  }
  // zaoblené rohy chodníkov v križovatkách
  for (const C of corners) {
    const centre = this.lines[C.la].apron || this.lines[C.lb].apron;
    const wy = C.y + WALK_H, wb = B(centre?'centre':'walk', wy), P = C.pts, N = C.N;
    { const q = P[P.length >> 1]; let nx = q[0] - N.x, nz = q[1] - N.z; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      if (onOther(q[0] + nx * WALK_W * 0.6, q[1] + nz * WALK_W * 0.6, C.la, C.lb, 0)) continue; }
    // roh chodníka nesmie zasahovať do žiadnej inej vozovky (ani jeho vnútorná hrana pri obrubníku)
    { let bad = false; for (const q of P) { let nx = q[0] - N.x, nz = q[1] - N.z; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
        for (const o of [0.3, WALK_W * 0.5, WALK_W - 0.2]) if (onOther(q[0] + nx * o, q[1] + nz * o, C.la, C.lb, -0.05)) { bad = true; break; } if (bad) break;
        // aj voči vlastným dvom cestám (dvojpruhové a odbočovacie vetvy): stred a vonkajšia hrana nesmú ležať hlboko vo vozovke
        for (const o of [WALK_W * 0.5, WALK_W - 0.2]) if (onOther(q[0] + nx * o, q[1] + nz * o, -1, -1, -0.15)) { bad = true; break; } if (bad) break; }
      if (bad) continue; }
    // Na krátkom ramene môže koniec Bézierovej krivky cúvať. Normála
    // z dotyčnice by vtedy prehodila okraj aj kolíziu na stranu vozovky.
    // Nadviaž presne na normály oboch chodníkov a plynulo ich prepoj.
    const [ax,az,bx,bz] = C.normals;
    const outer = P.map((q,k) => {
      const t = k/(P.length-1), dx = ax*(1-t)+bx*t, dz = az*(1-t)+bz*t;
      const len = Math.hypot(dx,dz), nx = dx/len, nz = dz/len;
      return [q[0] + nx * WALK_W, q[1] + nz * WALK_W, nx, nz];
    });
    curbs.y = wy + 0.003;
    for (let k = 0; k < P.length - 1; k++) {
      const i0 = P[k], i1 = P[k + 1], o0 = outer[k], o1 = outer[k + 1];
      tri(wb, [i0[0], i0[1], 0, 0, 99], [i1[0], i1[1], 0, 0, 99], [o1[0], o1[1], 0, 0, 99], wy); tri(wb, [i0[0], i0[1], 0, 0, 99], [o1[0], o1[1], 0, 0, 99], [o0[0], o0[1], 0, 0, 99], wy);
      const c0 = [i0[0] + o0[2] * 0.24, i0[1] + o0[3] * 0.24], c1 = [i1[0] + o1[2] * 0.24, i1[1] + o1[3] * 0.24];
      curbJoint(i0, i1);
      curbs.pos.push(i0[0], curbs.y, i0[1], c0[0], curbs.y, c0[1], c1[0], curbs.y, c1[1], i0[0], curbs.y, i0[1], c1[0], curbs.y, c1[1], i1[0], curbs.y, i1[1]);
      vquad(i0[0], i0[1], i1[0], i1[1], C.y - 0.02, wy, -o0[2], -o0[3]);
      vquad(o0[0], o0[1], o1[0], o1[1], 0, wy, o0[2], o0[3]);
      walkSegs.push(i0[0], i0[1], i1[0], i1[1], o1[0], o1[1], o0[0], o0[1], wy);
    }
  }
  // A. Hlinku pri AS. Použi spoločný asfalt, značenie a výšky terénu ciest.
  if(stationRoad && forkArms.size===2){
    const W=asFrame.W, c=ROAD_CLS[stationRoad.cls], hw=c.w/2;
    const p=stationRoad.pts,[s0,d0]=asFrame.L(p[0],p[1]),[s1,d1]=asFrame.L(p[2],p[3]);
    const len=Math.hypot(s1-s0,d1-d0), u=(s1-s0)/len,v=(d1-d0)/len;
    const point=(t,o)=>W(s0+t*u-o*v,d0+t*v+o*u);
    const cross=(25.72-s0)/u, half=1.6;
    marks.y=c.y+.006;
    // Kolmo na os vozovky, medzi chodníkom stanice a vydláždeným ostrovčekom.
    for(let i=-3;i<=3;i++)flatStrip(marks,...point(cross-half,i),...point(cross+half,i),.25);
    for(const o of [-hw+.3,0,hw-.3]){
      for(const [a,b] of [[stationRoad.trim[0],cross-half-.4],[cross+half+.4,len]])
        flatStrip(marks,...point(a,o),...point(b,o),o===0?.065:.05);
    }
    // Okraje sledujú vnútorné vodiace čiary oboch ramien. Koniec leží
    // pri priečnom chodníku, ktorý je šikmý voči osi stanice.
    const left=d=>8.66+.225*(d-53.3)+3.28;
    const right=d=>Math.min(13.45+1.18*(d-59.31),19.08+.686*(d-66.13),19.62+.302*(d-66.13));
    const road=B('asphalt',.036);
    const edge=(f,d,margin=0)=>[...W(f(d)+margin,d),0,d,99];
    const joins=[59.15,61.25,67.54,81.1,83.8];
    for(let j=1;j<joins.length;j++){
      const a=joins[j-1],b=joins[j];
      const l=edge(left,a,-.7),r=edge(right,a,.7),L=edge(left,b,-.7),R=edge(right,b,.7);
      tri(road,l,r,L,road.y);tri(road,r,R,L,road.y);
      for(const f of [left,right])flatStrip(marks,...W(f(a),a),...W(f(b),b),.05);
    }
    flatStrip(marks,...W(left(83.8),83.8),...W(right(83.8),83.8),.05);
    // Obe polovice každého V zdieľajú hrot. Konce pruhov ležia na hranách klinu.
    for(let d=60.4;d<82.5;d+=1.46){
      const tip=h=>W((left(d)+right(d))/2+.24+.26*h,d+.91+h);
      for(const f of [left,right]){
        const a=W(f(d),d),b=W(f(d+.43),d+.43),t=tip(0),T=tip(.43);
        // Pri zrkadlení otoč poradie vrcholov, aby obe polovice mali normálu nahor.
        const vertices=f===left?[a,b,t,t,b,T]:[b,a,t,b,t,T];
        for(const q of vertices)marks.pos.push(q[0],marks.y,q[1]);
      }
    }
  }
  const apron=B('asphalt',.032);
  squareWalkPhysics(walkSegs,(a,b,c)=>tri(apron,a,b,c,apron.y));
  // ------------------------------------------------ úzke trávnaté kliny medzi blízkymi cestami → dlažba (len hrateľná oblasť V01)
  // Vykreslené plochy (vozovky, chodníky, križovatky) sa rastrujú do buniek 0,5 m po dlaždiciach 100 m (+30 m okraj); výpočet je v roadGapFill().
  // Uzavretá tráva, ktorá je úzka (do ~6 m) a malá, sa vydláždi pod úrovňou chodníkov (okraje skryje vozovka a chodník).
  if (typeof inDistrict === 'function' && typeof PLAY_BORDER !== 'undefined') {
    if (!this.mats.walkFill) this.mats.walkFill = streetFinish(new THREE.MeshStandardMaterial({ map: TEX.concrete, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }), 'walk');
    const { fill, prof, t0: gapT0 } = roadGapFill(buf), rects = (this.gapFill = []); this.gapProf = prof;
    const fb = B('walkFill', 0.03);
    for (let i = 0; i < fill.length; i += 4) { const [X0, Z0, X1, Z1] = [fill[i], fill[i + 1], fill[i + 2], fill[i + 3]];
      tri(fb, [X0, Z0, 0, 0, 99], [X1, Z0, 0, 0, 99], [X1, Z1, 0, 0, 99], 0.03); tri(fb, [X0, Z0, 0, 0, 99], [X1, Z1, 0, 0, 99], [X0, Z1, 0, 0, 99], 0.03); rects.push(X0, Z0, X1, Z1); }
    this.gapFillMs = Math.round(performance.now() - gapT0);
  }
  yield [0.30, 'Mesto – značenie a terén ciest'];
  // ------------------------------------------------ terén: všetko okrem mostov sleduje výšku terénu
  const BG = 32, bgrid = new Map();
  this.lines.forEach((L, li) => {
    if (!(L.flags & 2)) return; const c = ROAD_CLS[L.cls]; if (!c) return;
    const p = L.pts, e = c.w / 2 + WALK_W + 1;
    for (let k = 0; k < p.length - 2; k += 2) for (let ix = Math.floor((Math.min(p[k], p[k + 2]) - e) / BG); ix <= Math.floor((Math.max(p[k], p[k + 2]) + e) / BG); ix++) for (let iz = Math.floor((Math.min(p[k + 1], p[k + 3]) - e) / BG); iz <= Math.floor((Math.max(p[k + 1], p[k + 3]) + e) / BG); iz++) { const key = ix * 100003 + iz; let a = bgrid.get(key); if (!a) bgrid.set(key, a = []); a.push(li, k); }
  });
  const onBridge = (x, z) => {
    const a = bgrid.get(Math.floor(x / BG) * 100003 + Math.floor(z / BG)); if (!a) return false;
    for (let i = 0; i < a.length; i += 2) { const L = this.lines[a[i]], p = L.pts, k = a[i + 1], x1 = p[k], z1 = p[k + 1], dx = p[k + 2] - x1, dz = p[k + 3] - z1, l2 = dx * dx + dz * dz || 1, t = clamp(((x - x1) * dx + (z - z1) * dz) / l2, 0, 1); if (Math.hypot(x - x1 - dx * t, z - z1 - dz * t) < ROAD_CLS[L.cls].w / 2 + WALK_W + 0.6) return true; }
    return false;
  };
  const drape = (arr) => { for (let i = 0; i < arr.length; i += 3) { const x = arr[i], z = arr[i + 2], h = TERR.h(x, z); if (Math.abs(h) > 0.002 && !onBridge(x, z)) arr[i + 1] += h; } };
  for (const key in buf) drape(buf[key].pos);
  drape(curbs.pos); drape(vert.pos); drape(marks.pos);
  for (let i = 0; i < walkSegs.length; i += 9) { const cx = (walkSegs[i] + walkSegs[i + 4]) / 2, cz = (walkSegs[i + 1] + walkSegs[i + 5]) / 2; if (!onBridge(cx, cz)) walkSegs[i + 8] += TERR.h(cx, cz); }
  this.walkSegs = new Float32Array(walkSegs); this.walkCorners = corners.length; this.junctions = junc.length;
  const layers=Object.values(buf).filter(b=>['asphalt','under','walk','path','dirt','cobble','centre'].includes(b.m));
  for (const [i,b] of layers.entries()) {
    yield [0.31+0.02*i/layers.length, 'Mesto – spájanie povrchov ulíc'];
    trimStreetOverlaps(b.pos, [[b.uv,2],[b.rd,3],[b.wear,2]]);
  }
  yield [0.33, 'Mesto – geometria ciest'];
  // ------------------------------------------------ meshe (rozdelené do dlaždíc podľa dohľadu – kreslí sa len okolie v zábere)
  this.roadTiles = this.roadTiles || [];
  const addTiled = (geo, mat, kind, setup) => {
    for (const g of splitGeoTiles(geo, kind === 'far' ? 768 : kind === 'near' ? 224 : 320)) { freeAfterUpload(g); const m = new THREE.Mesh(g, mat); if (setup) setup(m); m.userData.rk = kind; group.add(m); this.roadTiles.push(m); }
    geo.dispose();
  };
  for (const key in buf) {
    const b = buf[key]; if (!b.pos.length) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    geo.computeVertexNormals();
    geo.setAttribute('wear', new THREE.Float32BufferAttribute(b.wear, 2));
    geo.setAttribute('rd', new THREE.Float32BufferAttribute(b.rd, 3));
    addTiled(geo, b.m === 'asphalt' ? this.mats.road : this.mats[b.m], b.m === 'asphalt' || b.m === 'rail' ? 'far' : 'mid', (m) => { m.receiveShadow = true; });
  }
  if (curbs.pos.length) {
    // všetky trojuholníky obrubníka natočiť hore: pri DoubleSide by rubová strana dostala normálu nadol (neosvetlený čierny pás)
    { const P = curbs.pos, K = curbUV; for (let i = 0; i < P.length; i += 9) {
      const ny = (P[i + 5] - P[i + 2]) * (P[i + 6] - P[i]) - (P[i + 3] - P[i]) * (P[i + 8] - P[i + 2]); if (ny >= 0) continue;
      for (let c = 0; c < 3; c++) { const t = P[i + 3 + c]; P[i + 3 + c] = P[i + 6 + c]; P[i + 6 + c] = t; }
      const u = (i / 9) * 6; for (let c = 0; c < 2; c++) { const t = K[u + 2 + c]; K[u + 2 + c] = K[u + 4 + c]; K[u + 4 + c] = t; } } }
    trimStreetOverlaps(curbs.pos, [[curbUV,2]]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(curbs.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(curbs.pos.length).map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
    geo.setAttribute('kerb', new THREE.Float32BufferAttribute(curbUV,2));
    this.mats.curb.side = THREE.DoubleSide;
    addTiled(geo, this.mats.curb, 'near', (m) => { m.receiveShadow = true; });
  }
  if (vert.pos.length) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vert.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(vert.nrm, 3));
    addTiled(geo, this.mats.curbV, 'near', (m) => { m.receiveShadow = true; });
  }
  if (marks.pos.length) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(marks.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(marks.pos.length).map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
    this.mats.mark.side = THREE.DoubleSide;
    addTiled(geo, this.mats.mark, 'near');
  }
  this.rgrid = new Map();
  this.lines.forEach((L, li) => {
    const p = L.pts;
    const add = (x, z) => { const key = this.key(x, z, 100); let a = this.rgrid.get(key); if (!a) this.rgrid.set(key, a = []); if (a[a.length - 1] !== li) a.push(li); };
    for (let k = 0; k < p.length; k += 2) {
      add(p[k], p[k + 1]);
      if (k + 3 < p.length) { const L2 = Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]), n = Math.floor(L2 / 40); for (let j = 1; j <= n; j++) add(p[k] + (p[k + 2] - p[k]) * j / (n + 1), p[k + 1] + (p[k + 3] - p[k + 1]) * j / (n + 1)); }
    }
  });
  // zábradlia / zvodidlá mostov: kúsky ≤ 4 m, vynechané tie, ktoré by stáli na inej vozovke
  // (súbežné pásy diaľnice, napojenia chodníkov) – inak by auto narazilo do zábradlia uprostred cesty
  const space=this.roadSpace=new RoadSpace(this.lines,junc,this.bays);
  const segs = [], localRails = [];
  for (let i = 0; i < rails.length; i += 5) {
    const x1 = rails[i], z1 = rails[i + 1], x2 = rails[i + 2], z2 = rails[i + 3], li = rails[i + 4], len = Math.hypot(x2 - x1, z2 - z1), m = Math.max(1, Math.ceil(len / 4));
    const points = this.lines[li].pts;
    const local = points.some((x,k) => k%2===0 && inDistrict(x,points[k+1]));
    for (let j = 0; j < m; j++) {
      const ax = x1 + (x2 - x1) * j / m, az = z1 + (z2 - z1) * j / m, bx = x1 + (x2 - x1) * (j + 1) / m, bz = z1 + (z2 - z1) * (j + 1) / m;
      const mx=(ax+bx)/2,mz=(az+bz)/2;
      if(local || inDistrict(mx,mz) || inDistrict(ax,az) || inDistrict(bx,bz)){
        // Príznak mosta je aj na dlhých nájazdoch a chodníkoch. Na rovine
        // patrí zábradlie len nad trať alebo tok. Vyvýšená mostovka má
        // vlastný parapet v Bridges.span. Dvojitý rad pri chodníku netreba.
        const foot=this.lines[li].cls>7;
        if(!space.cuts(mx,mz,mx,mz,7,'crossing',true).length && TERR.h(mx,mz)>-.4)continue;
        if(space.blocked(ax,az,foot?3.5:.34,bx,bz))continue;
        if(!foot && TERR.h(mx,mz)<-.4)continue;
        localRails.push({x:ax,z:az,u:bx,v:bz,foot});
        continue;
      }
      let ok = true;
      for (const [x, z] of [[(ax + bx) / 2, (az + bz) / 2], [ax, az], [bx, bz]]) {
        const r = this.nearestRoad(x, z, 12, 1, 30); if (!r || r.li === li) continue;
        if (r.d < ROAD_CLS[this.lines[r.li].cls].w / 2 - 0.05) { ok = false; break; }
      }
      if (ok) segs.push(ax, az, bx, bz);
    }
  }
  const outerLength = segs.length;
  const edges = linkBridgeRails(localRails,space,segs);
  this.railSegs = new Float32Array(segs);
  if (segs.length) {
    const pos = [];
    bridgeRailGeometry(edges,pos);
    for (let i = 0; i < outerLength; i += 4) {
      const x1 = segs[i], z1 = segs[i + 1], x2 = segs[i + 2], z2 = segs[i + 3];
      for (const [ya, yb] of [[0.95, 1.1], [0.45, 0.55]]) pos.push(x1, ya, z1, x2, ya, z2, x2, yb, z2, x1, ya, z1, x2, yb, z2, x1, yb, z1);
      const len = Math.hypot(x2 - x1, z2 - z1);
      for (let t = 0; t < len - 0.3; t += 2) { const x = x1 + (x2 - x1) * t / len, z = z1 + (z2 - z1) * t / len; pos.push(x - 0.04, 0, z, x + 0.04, 0, z, x + 0.04, 1.1, z, x - 0.04, 0, z, x + 0.04, 1.1, z, x - 0.04, 1.1, z); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
    for (const g of splitGeoTiles(geo, 512)) { freeAfterUpload(g); const m = new THREE.Mesh(g, this.mats.rail2); m.userData.rk = 'mid'; group.add(m); this.roadTiles.push(m); }
    geo.dispose();
  }
};
// chodníky zmapované ako samostatné cestičky tesne pri ulici (bez príznaku chodníka): ulica dostane
// zvýšený chodník s obrubníkom (poloha ani tvar ulice sa nemenia – len príznak „má chodník")
function inferSidewalks(lines) {
  const G = 32, grid = new Map(), key = (x, z) => Math.floor(x / G) * 100003 + Math.floor(z / G);
  lines.forEach((L, li) => {
    if (L.cls !== 9) return; const p = L.pts;
    for (let k = 0; k < p.length - 2; k += 2) {
      const mx = (p[k] + p[k + 2]) / 2, mz = (p[k + 1] + p[k + 3]) / 2, r = Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]) / 2 + 8;
      for (let gx = Math.floor((mx - r) / G); gx <= Math.floor((mx + r) / G); gx++) for (let gz = Math.floor((mz - r) / G); gz <= Math.floor((mz + r) / G); gz++) { const kk = gx * 100003 + gz; let a = grid.get(kk); if (!a) grid.set(kk, a = []); a.push(li, k); }
    }
  });
  let added = 0;
  for (const L of lines) {
    if ((L.flags & 3) || L.cls < 2 || L.cls > 6) continue; // mosty majú vlastnú mostovku
    const p = L.pts, hw = ROAD_CLS[L.cls].w / 2, fw = ROAD_CLS[9].w / 2; let n = 0, hit = 0;
    for (let k = 0; k < p.length - 2; k += 2) {
      const x1 = p[k], z1 = p[k + 1], dx = p[k + 2] - x1, dz = p[k + 3] - z1, len = Math.hypot(dx, dz); if (len < 1) continue;
      const ux = dx / len, uz = dz / len;
      for (let t = 2; t < len; t += 4) {
        n++; const x = x1 + ux * t, z = z1 + uz * t, a = grid.get(key(x, z)); if (!a) continue;
        for (let i = 0; i < a.length; i += 2) {
          const q = lines[a[i]].pts, j = a[i + 1], ex = q[j + 2] - q[j], ez = q[j + 3] - q[j + 1], el = Math.hypot(ex, ez); if (el < 0.5) continue;
          if (Math.abs(ex * ux + ez * uz) / el < 0.94) continue; // nie rovnobežný
          const tt = Math.max(0, Math.min(1, ((x - q[j]) * ex + (z - q[j + 1]) * ez) / (el * el))), d = Math.hypot(q[j] + ex * tt - x, q[j + 1] + ez * tt - z);
          const gap = d - hw - fw; if (gap > -2.5 && gap < 1.5) { hit++; break; }
        }
      }
    }
    if (n && (hit / n > 0.35 || hit * 4 > 60)) { L.flags |= 1; L.autoWalk = true; added++; }
  }
  inferSidewalks.added = added;
}
