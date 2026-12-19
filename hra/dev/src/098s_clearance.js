// Opravy slepých príjazdov V01 podľa pôdorysov. Zmení sa iba pracovná
// kópia pred výpočtom križovatiek, GPS, chodníkov a kolízií. Kľúčom je
// pôvodný priebeh, aby ďalší export mapy nezmenil inú cestu s rovnakým ID.
function fitAccessRoads(lines) {
  const fixes = new Map([
    // Obísť domy 7078 a 8427. Druhý príjazd končí vedľa domu 8429.
    ['-3242,644,-3225.5,681', [-3242,644, -3240.75,650, -3236,658, -3229,664, -3225,674, -3225.5,681]],
    ['-2449.5,651.5,-2455,689.5', [-2449.5,651.5, -2445,663, -2446,673, -2451,689.5]],
    // Spoločný lom dvoch úsekov od Kláštorskej vedľa domu 8401.
    ['-2432,556.5,-2424,560.5', [-2432,556.5, -2425,562.5]],
    ['-2424,560.5,-2393.5,577.5,-2366.5,590.5', [-2425,562.5, -2423,564.5, -2412.5,569.5, -2393.5,577.5, -2366.5,590.5]],
    // Nechať miesto pre polkruhové ukončenie asfaltu pred stenou.
    ['-3311.5,349,-3311,363.5', [-3311.5,349, -3311,360.5]],
    ['-3221.5,-130,-3223.5,-154', [-3221.5,-130, -3223.5,-151]],
    // Vycentrovať os v úzkych prejazdoch medzi garážami, vyhladiť
    // pravouhlý lom príjazdu z Mojmírovej a koniec pri objekte 3663.
    ['-2725.5,108.5,-2728.5,62', [-2725.5,108.5, -2725.35,106, -2726,96, -2727.5,74, -2728.1,62]],
    ['-3115,319.5,-3048,312.5,-3050.5,233.5', [-3115,319.5, -3080,315.8, -3059,313.55, -3053,312.65,
      -3050,312, -3048.5,310, -3048.25,305, -3050.5,233.5]],
    ['-1925,748,-1926.5,745.5,-1931.5,742,-1937,742,-1944,744.5',
      [-1925,748, -1926.5,745.5, -1931.5,742, -1937,742, -1942.5,744]],
    ['-3165.5,-32,-3137,-33.5', [-3165.5,-32, -3150,-31.75, -3143,-32, -3137,-33.5]]
  ]);
  for (const l of lines) {
    if (l.cls !== 7 || l.name || l.pts.length > 10) continue;
    const p = fixes.get(l.pts.join(','));
    if (p) l.pts = new Float32Array(p);
  }
}

// Dočasný priestorový index pre generátory ulíc. Rovnaký výrez dostane
// geometria aj fyzika. Nevyberáme len najbližšiu os (často je to chodník).
class RoadSpace {
  constructor(lines, junctions, bays) {
    this.grid = new Map();
    const xs=PLAY_BORDER.map(p=>p[0]), zs=PLAY_BORDER.map(p=>p[1]);
    const x0=Math.min(...xs)-32, x1=Math.max(...xs)+32;
    const z0=Math.min(...zs)-32, z1=Math.max(...zs)+32;
    const add=(a,b,c,d,shape)=>{
      if (c<x0 || a>x1 || d<z0 || b>z1) return;
      for(let x=Math.floor(a/24);x<=Math.floor(c/24);x++)
        for(let z=Math.floor(b/24);z<=Math.floor(d/24);z++){
          const key=x*100003+z;
          if(!this.grid.has(key))this.grid.set(key,[]);
          this.grid.get(key).push(shape);
        }
    };
    // Úsečky s polkruhovými koncami zahŕňajú aj vnútro zákrut.
    const axis=(a,b,c,d,r,kind)=>{
      const len=Math.hypot(c-a,d-b);
      if(len<.01)return;
      add(Math.min(a,c)-r,Math.min(b,d)-r,Math.max(a,c)+r,Math.max(b,d)+r,
        {a,b,c,d,r,kind,len,ux:(c-a)/len,uz:(d-b)/len});
    };
    for(const {cls,pts:p} of lines) {
      // Koľaje a potoky určujú miesta, kde treba zábradlie nad prekážkou.
      const hazard=cls===20 || cls===30 || cls===31;
      if(!hazard && !(cls>=1 && cls<=7) && cls!==11)continue;
      const r=ROAD_CLS[cls].w/2;
      for(let i=2;i<p.length;i+=2)axis(p[i-2],p[i-1],p[i],p[i+1],r,hazard?'crossing':'road');
    }
    // Priestor na odbočenie aj v zaobleniach za okrajmi priamych pásov.
    for(const {N,poly} of junctions) {
      if(N.g!=='asphalt'||N.arms.length<3)continue;
      for(let i=0;i<poly.length;i++) {
        const [x,z]=poly[i], [u,v]=poly[(i+1)%poly.length];
        axis(x,z,u,v,.03,'road');
        const det=(x-N.x)*(v-N.z)-(z-N.z)*(u-N.x);
        if(Math.abs(det)>.0001)add(Math.min(x,u,N.x),Math.min(z,v,N.z),
          Math.max(x,u,N.x),Math.max(z,v,N.z),
          {kind:'road',triangle:[N.x,N.z,x,z,u,v],sign:Math.sign(det)});
      }
    }
    for(const {x,z,rot} of bays){
      const dx=Math.sin(rot)*2.1,dz=Math.cos(rot)*2.1;
      axis(x-dx,z-dz,x+dx,z+dz,1.15,'bay');
    }
  }

  // Presný prienik úsečky s pásom cesty a oboma koncovými kruhmi.
  // Intervaly sú v metroch od prvého bodu plota. Funguje aj pre bod.
  cuts(x,z,X,Z,pad,kind='road',first=false) {
    const dx=X-x,dz=Z-z,length=Math.hypot(dx,dz),ux=dx/(length||1),uz=dz/(length||1);
    const out=[],seen=new Set();
    const loX=Math.floor((Math.min(x,X)-pad)/24),hiX=Math.floor((Math.max(x,X)+pad)/24);
    const loZ=Math.floor((Math.min(z,Z)-pad)/24),hiZ=Math.floor((Math.max(z,Z)+pad)/24);
    for(let i=loX;i<=hiX;i++)for(let j=loZ;j<=hiZ;j++){
      const list=this.grid.get(i*100003+j);
      if(!list)continue;
      for(const s of list){
        if(seen.has(s) || (s.kind!==kind && !(kind==='road' && s.kind==='bay')))continue;
        seen.add(s);
        // Prienik s rovnakým vejárom trojuholníkov ako pri kreslení
        // križovatky. Dĺžku rezu ohraničujú tri orientované polroviny.
        if(s.triangle){
          let lo=0,hi=length;
          const p=s.triangle;
          for(let k=0;k<6;k+=2){
            const ex=p[(k+2)%6]-p[k],ez=p[(k+3)%6]-p[k+1];
            const a=s.sign*(ex*(z-p[k+1])-ez*(x-p[k]));
            const b=s.sign*(ex*uz-ez*ux);
            if(Math.abs(b)<1e-9){if(a<0)hi=-1;}
            else if(b>0)lo=Math.max(lo,-a/b);
            else hi=Math.min(hi,-a/b);
          }
          if(hi>=lo)out.push([lo,hi]);
          if(first && out.length)return out;
          continue;
        }
        const r=s.r+pad,ax=x-s.a,az=z-s.b;
        const along=ax*s.ux+az*s.uz, side=az*s.ux-ax*s.uz;
        if(!length){
          const d=Math.max(0,-along,along-s.len);
          if(d*d+side*side<=r*r)return [[0,0]];
          continue;
        }
        let lo=0,hi=length;
        const clip=(v,k,min,max)=>{
          if(Math.abs(k)<1e-9){if(v<min || v>max)hi=-1;return;}
          const a=(min-v)/k,b=(max-v)/k;
          lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
        };
        clip(along,ux*s.ux+uz*s.uz,0,s.len);
        clip(side,uz*s.ux-ux*s.uz,-r,r);
        if(hi>=lo)out.push([lo,hi]);
        for(let end=0;end<2;end++){
          const a=(end?s.c:s.a)-x,b=(end?s.d:s.b)-z;
          const t=a*ux+b*uz,det=r*r-(a*uz-b*ux)**2;
          if(det<0)continue;
          const w=Math.sqrt(det);
          if(t+w>=0 && t-w<=length)out.push([Math.max(0,t-w),Math.min(length,t+w)]);
        }
        if(first && out.length)return out;
      }
    }
    return out;
  }

  blocked(x,z,pad,X=x,Z=z) {
    return this.cuts(x,z,X,Z,pad,'road',true).length>0;
  }

  outside(x,z,X,Z,pad,emit) {
    const ranges=this.cuts(x,z,X,Z,pad).sort((a,b)=>a[0]-b[0]);
    const len=Math.hypot(X-x,Z-z);
    if(!len)return;
    const ux=(X-x)/len,uz=(Z-z)/len;
    let pos=0;
    for(const [a,b] of ranges) {
      if(a>pos)emit(x+ux*pos,z+uz*pos,x+ux*a,z+uz*a);
      pos=Math.max(pos,b);
    }
    if(pos<len)emit(x+ux*pos,z+uz*pos,X,Z);
  }
}

// Len zostávajúce diely krátkych mostov vo V01. Zrovnaj susedné konce
// v oblúkoch a znovu skontroluj oba diely. Osamelý diel nie je zvodidlo.
function linkBridgeRails(rails, space, out) {
  const edges = [];
  for (const a of rails) {
    for (const b of rails) {
      if (a === b || a.next || b.prev || a.foot !== b.foot) continue;
      if (Math.hypot(a.u-b.x,a.v-b.z) > .85) continue;
      if ((a.u-a.x)*(b.u-b.x)+(a.v-a.z)*(b.v-b.z) <= 0) continue;
      const x = (a.u+b.x)/2, z = (a.v+b.z)/2, pad = a.foot ? 3.5 : .34;
      if (space.blocked(a.x,a.z,pad,x,z) || space.blocked(x,z,pad,b.u,b.v)) continue;
      a.u = b.x = x;
      a.v = b.z = z;
      a.next = b.prev = true;
    }
  }
  for (const a of rails) {
    if (!a.prev && !a.next) continue;
    out.push(a.x,a.z,a.u,a.v);
    edges.push(a);
  }
  return edges;
}

// Uzatvorené oceľové profily v jednej geometrii vrátane koncových
// stĺpikov. Pôvodný jednostranný pás pri pohľade pozdĺž mosta mizol.
function bridgeRailGeometry(edges, pos) {
  for (const {x,z,u,v,next} of edges) {
    const len=Math.hypot(u-x,v-z), dx=(u-x)/len, dz=(v-z)/len;
    const beam=(a,b,y,h,w)=>{
      const point=(t,r,H)=>[x+dx*t-dz*r,H,z+dz*t+dx*r];
      const p=[point(a,-w,y),point(b,-w,y),point(b,w,y),point(a,w,y),
        point(a,-w,h),point(b,-w,h),point(b,w,h),point(a,w,h)];
      const face=(i,j,k,l)=>pos.push(...p[i],...p[j],...p[k],...p[i],...p[k],...p[l]);
      face(0,1,2,3); face(4,7,6,5);
      for(let i=0;i<4;i++){const j=(i+1)%4;face(i,i+4,j+4,j);}
    };
    beam(0,len,1.02,1.1,.048);
    beam(0,len,.49,.55,.033);
    const n=Math.ceil(len/2);
    for(let i=0;i<n;i++)beam(i*len/n-.04,i*len/n+.04,0,1.02,.04);
    if(!next)beam(len-.04,len+.04,0,1.02,.04);
  }
}
