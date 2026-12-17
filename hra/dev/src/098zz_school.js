// Omietka, sokel a parapety oboch škôl. Vrstvy poškodenia a svetlá z mestských fasád.
function schoolPlaster(source,world,h) {
  const m=source.clone();
  m.customProgramCacheKey=()=> 'school-plaster';
  m.onBeforeCompile=sh=>{
    facLampPatch(sh);
    const U=game.city.buildUni;
    for(const k of ['uWallT','uWallN','uPeel','uPbr'])sh.uniforms[k]=U[k];
    sh.uniforms.uAge=streetUniforms.uAge;
    sh.uniforms.uSchool={value:world};
    sh.uniforms.uEave={value:h};
    sh.vertexShader='uniform mat4 uSchool; varying vec3 vSchool;\n'+sh.vertexShader.replace('vFacAbs = fp.xyz;', 'vSchool=fp.xyz; vFacAbs = (uSchool*fp).xyz;');
    sh.fragmentShader='varying vec3 vSchool; uniform sampler2D uWallT,uWallN,uAge,uPeel; uniform float uPbr,uEave;\n'+sh.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec2 wall=vSchool.xy;
        float y=wall.y;
        vec3 age=texture2D(uAge,wall/6.81).rgb;
        float water=texture2D(uAge,wall/vec2(1.04,18.)).r;
        float stain=(1.-smoothstep(.15,2.4,y+(age.r-.5)*1.75));
        float eaves=1.-smoothstep(.06,.68,abs(y-uEave+.14));
        float leaks=smoothstep(.57,.74,water)*(.37+.63*smoothstep(uEave-3.,uEave,y));
        float plaster=texture2D(uWallT,wall/2.63).r;
        vec3 chip=texture2D(uPeel,wall/4.83).rgb;
        float scaled=smoothstep(.56,.78,age.r+.19*stain+.08*leaks);
        diffuseColor.rgb*=mix(1.,.71+.52*plaster,uPbr)*(.81+.34*age.g);
        diffuseColor.rgb=mix(diffuseColor.rgb,chip,scaled*uPbr*(.26+.54*stain));
        diffuseColor.rgb*=1.-.41*stain-.31*eaves-.18*age.b-.23*leaks;
        diffuseColor.rgb*=.72+.28*smoothstep(.0,.27,abs(y-1.29));
      `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec2 relief=texture2D(uWallN,vSchool.xy/2.63).rg-.5;
        normal=normalize(normal+mat3(viewMatrix)*mat3(uSchool)*vec3(relief,.0)*.62*uPbr);
      `);
    sh.fragmentShader='uniform mat4 uSchool;\n'+sh.fragmentShader;
  };
  return m;
}

// Jedna dávka skiel na školu, každá trieda má vlastné svetlo, hĺbku a tieniace prvky.
function schoolGlazing(root,world,id,panes){
  const geom=new THREE.PlaneGeometry(1,1).translate(0,.5,0);
  const win=[],size=[],ids=[];
  const mesh=new THREE.InstancedMesh(geom,facGlassMaterial(world),panes.length);
  const matrix=new THREE.Matrix4();
  panes.forEach(([x,y,z,w,h,seed,lit,screen,tone],i)=>{
    mesh.setMatrixAt(i,matrix.makeTranslation(x,y,z));
    win.push(seed,lit,screen,tone);size.push(w,h,.88);ids.push(id);
  });
  for(const [name,data,n] of [['aWin',win,4],['aSize',size,3],['aBid',ids,1]])
    geom.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(data),n));
  mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,7,0),33);
  mesh.layers.enable(28);
  root.add(mesh);
}

function schoolWindows(kit,gym,h,wall,trim,world){
  const {B,root}=kit,panes=[],id=gym?4541:6339;
  const frame=gym?0xeee9db:0x502f23,seal=gym?0x5e5950:0x211c1a;
  const rand=mulberry32(id);
  const span=gym?[0,3.54,6.63,9.78,13.23,16.33,19.41,23.03,26.06,28.72]
                :[0,3.86,7.44,11.21,15.23,19.38,23.6,27.87];
  // Múry medzi oknami vyplnia priestor po hranicu ďalšej osi.
  function bay(i,x,left,right){
    const center=i===0,face=center?.93:.49;
    const w=center?2.45:gym?(Math.abs(i)===9?1.46:1.75):2.32;
    const half=w*.5,edge=face-.26;
    const patch=(x0,x1,y0,y1,tone=wall)=>{
      if(x1>x0&&y1>y0)B((x0+x1)/2,(y0+y1)/2,face-.16,x1-x0,y1-y0,.32,tone);
    };
    patch(left,x-half,1.32,h);
    patch(x+half,right,1.32,h);
    let bottom=center?5.15:1.32;
    for(let j=center?1:0;j<3;j++){
      const hh=(gym?2.62:2.27)-(center?.19:0);
      const y=(gym?3.47:3.37)+j*(gym?4.03:3.48)-hh/2;
      patch(x-half,x+half,bottom,y);
      bottom=y+hh;
      // Dva až tri susedné otvory patria do jednej učebne.
      const classroom=Math.sign(i)*Math.ceil(Math.abs(i)/(gym?3:2));
      const key=facHash(id,21+classroom,512+j);
      const lit=center&&j===1?1:key<.4?.76+.44*key:0;
      const blind=rand();
      const screen=blind<.37?-.1:blind<.6?.18:blind<.94?.79:.94;
      panes.push([x,y,edge+.041,w-.09,hh-.075,rand(),lit,screen,facHash(id,11+classroom,712+j)]);
      // Zapustené ostenie s tmavým tesnením a presahom plechového parapetu.
      B(x,y+hh/2,edge+.017,w,hh,.027,seal);
      for(const s of [-1,1]){
        B(x+s*(half-.018),y+hh/2,face-.095,.035,hh,.195,0xa99f8c);
        B(x+s*(half-.063),y+hh/2,edge+.078,.087,hh,.09,frame);
        B(x,y+(s===1?hh-.052:.052),edge+.081,w-.086,.099,.085,frame);
        B(x+s*(half+.037),y+hh/2,face+.012,.075,hh+.14,.042,gym?0xe8dfce:0xc9a783);
        // Vonkajší rám a zvislé stĺpiky.
        const post=x+s*w/6;
        B(post,y+hh/2,edge+.06,.106,hh-.17,.032,seal);
        B(post,y+hh/2,edge+.099,.075,hh-.17,.082,frame);
        if(gym)B(post-.021,y+hh/2,edge+.145,.013,hh-.2,.012,0xf9f3de);
      }
      B(x,y+hh+.054,face+.028,w+.21,.097,.097,gym?0xede3d2:0xcda880);
      B(x,y+hh-.042,face-.074,w,.04,.17,0x776b5a);
      const bar=(f,thick)=>B(x,y+hh*f,edge+.11,w-.13,thick,.095,frame);
      bar(gym?.741:.76,.101);
      if(gym)bar(.31,.072);
      if(gym&&Math.abs(i)<9){
        for(let l=-1;l<=1;l++)B(x+l*w/3,y+hh*.869,edge+.1,.036,hh*.2,.04,frame);
      }
      B(x,y-.093,face+.021,w+.24,.152,.14,gym?0xb5ab9b:0x9a806a);
      B(x,y-.015,face-.022,w+.31,.056,.355,gym?0xd4cabc:0x84644a,2,.084);
      B(x,y-.049,face+.15,w+.31,.062,.025,seal,2);
      for(const s of [-1,1]){
        B(x+s*(half-.12),y-.205,face+.02,.11,.08,.108,0x8c8173);
        if(rand()<.43)B(x+s*(half-.155),y-.28,face+.004,.031,.24,.013,0xb7a58d);
      }
    }
    patch(x-half,x+half,bottom,h);
    if(!center){
      B(x,.788,.573,1.44,.50,.042,0x191c21);
      for(const t of [-.715,0,.715])B(x+t,.79,.617,.047,.53,.077,seal);
      for(const t of [.513,1.049])B(x,t,.603,1.51,.059,.13,seal);
      B(x,.464,.635,1.65,.066,.213,0xae9e88);
      if(Math.abs(i)%3===1)for(let l=-4;l<=4;l++)B(x+l*.143,.79,.659,.014,.5,.026,0x938c7d,2);
    }
  }
  const axes=span.slice(1).reverse().map(v=>-v).concat(span);
  axes.forEach((x,i)=>{
    const l=i?(x+axes[i-1])/2:-30.45,r=i<axes.length-1?(x+axes[i+1])/2:30.45;
    bay(i-span.length+1,x,l,r);
  });
  if(gym)for(const s of [-1,1])for(const offset of [2.16,11.51,21.21]){
    const x=s*offset;
    B(x,7.34,.545,.96,12.1,.29,0x926f5c);
    for(let j=0;j<25;j++)B(x,1.65+j*.474,.699,.958,.455,.049,[0x967465,0xa3806e,0x977867,0x926e5e][(rand()*4)|0]);
    for(const y of [1.64,13.18])B(x,y,.663,1.19,.24,.28,trim);
  }
  for(const s of [-1,1]){
    B(s*1.889,7.37,.926,.285,Math.min(11.9,h-1.5),.315,trim);
    B(s*1.91,7.37,1.086,.164,Math.min(11.9,h-1.5),.046,gym?0xcd816b:0xe9c797);
  }
  // Presklené dvere, spoločný horný svetlík a kovanie.
  for(const x of [-1.47,-.49,.49,1.47]){
    B(x,2.49,.92,.962,3.47,.112,0x553826);
    panes.push([x,1.34,.984,.779,2.13,rand(),.14,-1,.31]);
    panes.push([x,3.63,.984,.78,.453,rand(),.38,-1,.32]);
    for(const s of [-1,1])B(x+s*.419,2.43,1.006,.058,2.29,.046,0x33231f);
    B(x+(.323*-Math.sign(x)),2.159,1.063,.043,.57,.084,0xd1ae71,2);
    B(x,.952,.992,.905,.207,.04,0x786754,2);
  }
  schoolGlazing(root,world,id,panes);
}

// Zavesená textilná zástava v medzere medzi oknami gymnázia.
function schoolBanner(kit){
  const c=document.createElement('canvas');c.width=256;c.height=768;
  const g=c.getContext('2d'),rand=mulberry32(984);
  g.fillStyle='#65315f';g.fillRect(0,0,256,768);
  for(let i=0;i<800;i++){
    g.fillStyle='rgba(215,160,197,'+rand()*.12+')';
    g.fillRect(0,rand()*768,256,1);
  }
  g.textAlign='center';g.fillStyle='#f0e2d6';
  g.font='bold 86px serif';g.fillText('G',128,180);
  g.strokeStyle='#ce9b87';g.lineWidth=4;
  g.beginPath();g.arc(128,151,72,0,2*Math.PI);g.stroke();
  g.font='bold 28px sans-serif';g.fillText('GYMNÁZIUM',128,297);
  g.font='22px sans-serif';g.fillText('PIERRA DE',128,338);g.fillText('COUBERTINA',128,369);
  g.fillRect(79,422,98,2);g.fillText('PIEŠČANY',128,693);
  const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;
  const cloth=new THREE.PlaneGeometry(1.19,3.54,16,10),p=cloth.attributes.position;
  for(let i=0;i<p.count;i++){
    const f=(1.77-p.getY(i))/3.54;
    p.setZ(i,f*(.047*Math.sin(15*p.getX(i)+f)+.115*f));
  }
  cloth.computeVertexNormals();
  const flag=new THREE.Mesh(cloth,new THREE.MeshStandardMaterial({map:texture,roughness:.92,side:THREE.DoubleSide}));
  flag.position.set(8.195,9.34,.88);
  flag.receiveShadow=true;flag.layers.enable(28);kit.root.add(flag);
  kit.rod([7.47,11.13,.88],[8.92,11.13,.88],.028,.028,0x787263);
  for(const x of [7.73,8.66])kit.rod([x,11.13,.49],[x,11.13,.89],.027,.027,0x5e5649);
}
