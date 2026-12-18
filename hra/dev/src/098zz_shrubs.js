// Nepravidelné tisy a listnaté kry. Rozvetvené kmienky nesú vrstvy ihličia,
// jemné špičky a dvojice lístkov. Všetky exempláre druhu zdieľajú geometriu.
function squareShrub(conifer,seed){
  const rand=mulberry32(seed),wood=new VGB(),leaf=new VGB(),V=THREE.Vector3;
  const color=(shade)=>conifer?[.56*shade,.79*shade,.67*shade]:[.97*shade,.78*shade,.52*shade];
  for(let i=0;i<13;i++){
    const a=2.4*i+rand()*.4,r=Math.sqrt(i/13),d=new V(Math.cos(a),0,Math.sin(a));
    const s=new V(d.x*.075,.0,d.z*.075);
    const top=conifer?1.32-.46*r+.28*rand():.74+rand()*.55-.2*r;
    const spread=r*(conifer?.44:.97);
    const mid=d.clone().multiplyScalar(spread*.64);mid.y=top*.36;
    const tip=d.clone().multiplyScalar(spread);tip.y=top;
    wood.tube([s,mid,tip],.034,.004,5,0,[.61,.54,.42]);
    for(let j=0;j<12;j++){
      const t=(j+.6)/12,b=j*2.39+a,dir=new V(Math.cos(b),0,Math.sin(b));
      const from=mid.clone().lerp(tip,t);
      from.y=top*(.167+.834*t);
      const to=from.clone().addScaledVector(dir,(.14+.206*rand())*(1.-t*.62));
      to.y+=.057+rand()*.184;
      const branch=to.clone().sub(from),side=new V(-dir.z,0,dir.x);
      wood.tube([from,to],.009,.002,3,.5,[.46,.4,.31]);
      const n=new V(to.x,to.y*.57,to.z).normalize();
      const depth=Math.hypot(to.x,to.z)+to.y*.51;
      const light=(.22+Math.min(1,depth)*.64)*(.59+.48*rand());
      if(conifer){
        for(let k=0;k<6;k++){
          const start=from.clone().lerp(to,k/7);
          const sprig=branch.clone().multiplyScalar(.42+.61*rand()).addScaledVector(side,(k%2?1:-1)*(.064+.101*rand()));
          sprig.y+=.012+rand()*.101;
          const across=side.clone().multiplyScalar(.13+.055*rand());
          across.y=(rand()-.5)*.24;
          leaf.strip(start,sprig,across,UV_NEEDLE[k%2],n,color(light*(.47+.107*k)));
        }
        // Jemné výhonky nad obrysom koruny.
        for(let k=0;k<4;k++){
          const shoot=dir.clone().multiplyScalar(.1*rand()).addScaledVector(side,(rand()-.5)*.19);
          shoot.y=.066+rand()*.176;
          leaf.strip(to,shoot,side.clone().multiplyScalar(.093),UV_NEEDLE[k%2],n,color(light));
        }
      }else{
        const o=to.clone().addScaledVector(branch,-.15);
        leaf.card(o,side.clone().multiplyScalar(.15),new V(.07*rand(),.144,.082*rand()),UV_CROWN[j%2],n,color(.61*light));
        for(let k=0;k<6;k++){
          const base=from.clone().lerp(to,k*.188);
          const reach=side.clone().multiplyScalar((k%2?1:-1)*(.049+.051*rand())).addScaledVector(dir,.038);
          reach.y=.016+rand()*.031;
          const width=dir.clone().multiplyScalar(.018+.016*rand());width.y=.009;
          const index=leaf.vc;
          for(const [t,f] of [[0,0],[.47,-1],[1,0],[.47,1]]){
            const p=base.clone().addScaledVector(reach,t).addScaledVector(width,f);
            leaf.vert(p.x,p.y-.016*t*t,p.z,n.x,n.y,n.z,-1,0,color(light*(.59+.42*t)));
          }
          leaf.idx.push(index,index+1,index+2,index+2,index+3,index);
        }
      }
    }
  }
  return [wood.geo(),leaf.geo()];
}

function squareShrubs(root){
  const V=vegMaterials(),rng=mulberry32(8403),shadows=[];
  // Ostrov má šírku 2,1 m. Najvyšší tis necháva značku a výjazd voľné.
  const evergreen=[[21.15,-38.57,1.14,1.59,.13],[21.21,-37.4,.99,1.34,.13],
    [-4.65,-2.62,1.41,1.44,.05],[14.5,-8,1.26,1.21,0],[-13,14,1.63,1.48,0],
    [16,-18,1.11,1.19,0],[12,17,1.22,1.31,0],[-13,-7,1.22,1.26,0]];
  const shrub=[];
  for(const [x,z] of [[-13,-8],[9,7],[15,-17],[-17,4],[12,17],[-7,19],[-6,-15],[17,-6],[-6,9],[-6,-9],[11,-4]]){
    for(let j=0;j<3;j++)shrub.push([x+(j-1)*1.31,z+rng()-.5,.69+.42*rng(),.53+.68*rng(),0]);
  }
  const bark=new THREE.MeshStandardMaterial({map:VEGT.bark,vertexColors:true,roughness:.92});
  function place(items,conifer){
    const [trunks,leaves]=squareShrub(conifer,conifer?147:795);
    const mesh=new THREE.InstancedMesh(leaves,V.leafBush,items.length);
    const stems=new THREE.InstancedMesh(trunks,bark,items.length);
    mesh.customDepthMaterial=V.dBush;
    const matrix=new THREE.Matrix4(),vector=new THREE.Vector3();
    items.forEach(([x,z,r,h,y],i)=>{
      matrix.makeRotationY(rng()*6.28).scale(vector.set(r,h,r*(.84+.24*rng()))).setPosition(x,y,z);
      mesh.setMatrixAt(i,matrix);stems.setMatrixAt(i,matrix);
      mesh.setColorAt(i,new THREE.Color(.68+rng()*.49,.81+rng()*.24,.73+rng()*.33));
      shadows.push([x,z,y>.0?.175:.027,r*(conifer?1.18:1.55)]);
    });
    // Stabilné poradie, spoločný výber vetiev aj listov. Pôvodný obal
    // musí zostať platný aj po otočení kamery a zmene počtu inštancií.
    const transforms=mesh.instanceMatrix.array.slice(), colors=mesh.instanceColor.array.slice();
    const ids=new Uint16Array(items.length), bounds=[];
    trunks.computeBoundingBox(); leaves.computeBoundingBox();
    const box=trunks.boundingBox.clone().union(leaves.boundingBox);
    for(let i=0;i<items.length;i++){
      ids[i]=i;
      bounds.push(box.clone().applyMatrix4(matrix.fromArray(transforms,i*16)).expandByScalar(.65));
    }
    stems.instanceMatrix=mesh.instanceMatrix;
    (root.userData.shrubBatches ||= []).push({mesh,stems,transforms,colors,bounds,ids});
    for(const obj of [mesh,stems]){
      obj.computeBoundingSphere();
      obj.castShadow=obj.receiveShadow=true;
      obj.layers.enable(28);
      root.add(obj);
    }
  }
  place(evergreen,true);
  place(shrub,false);
  // Mäkké kontaktné tiene v pôde vrátane úspornej grafiky bez tieňových máp.
  for(const [x,z,r] of SNP.spruces)shadows.push([x,z,.026,2.1*r]);
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d'),fade=ctx.createRadialGradient(64,64,2,64,64,64);
  fade.addColorStop(0,'rgba(12,9,6,.86)');fade.addColorStop(.51,'rgba(24,18,12,.49)');fade.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=fade;ctx.fillRect(0,0,128,128);
  const AO=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false});
  const shadow=new THREE.InstancedMesh(new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),AO,shadows.length);
  shadows.forEach(([x,z,y,r],i)=>shadow.setMatrixAt(i,new THREE.Matrix4().makeScale(r,1,r*.94).setPosition(x,y,z)));
  root.add(shadow);
}

function cullSquareShrubs(root,frustum){
  for(const {mesh,stems,transforms,colors,bounds,ids} of root.userData.shrubBatches){
    let n=0,dirty=false;
    for(let i=0;i<bounds.length;i++){
      if(!frustum.intersectsBox(bounds[i]))continue;
      if(ids[n]!==i){
        ids[n]=i;
        for(let j=0;j<16;j++)mesh.instanceMatrix.array[n*16+j]=transforms[i*16+j];
        for(let j=0;j<3;j++)mesh.instanceColor.array[n*3+j]=colors[i*3+j];
        dirty=true;
      }
      n++;
    }
    mesh.count=stems.count=n;
    if(dirty)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
  }
}
