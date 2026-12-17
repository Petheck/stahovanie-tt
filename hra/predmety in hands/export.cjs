// GAME_MODULES=/path/to/node_modules CHROMIUM=/usr/bin/chromium node export.cjs
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const modules=process.env.GAME_MODULES||path.resolve(__dirname,'../dev/node_modules');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const dirs=fs.readdirSync(__dirname).filter(k=>/^\d\d /.test(k)).sort();
const profiles=dirs.map(d=>JSON.parse(read(d+'/profil.json')));
const shapes=read('../dev/src/095_models.js');
const fn=name=>shapes.match(new RegExp('function '+name+'\\([\\s\\S]*?\\n}'))[0];
const src=`import * as THREE from 'three';
import {GLTFExporter} from '/examples/jsm/exporters/GLTFExporter.js';
const HAND_PROFILES=${JSON.stringify(profiles)};
${fn('scaleUV')}
${fn('rbox')}
${read('../predmety/predmety.js')}
${read('rig.js')}
${read('ruky.js')}
await HANDS.load();
window.ready={THREE,HANDS,GLTFExporter};`;
const common=path.join(__dirname,'data');
fs.mkdirSync(common,{recursive:true});
const filename=(dir,key)=>dir.slice(0,2)+'-'+key+'.bin';
// Zdieľané bloky geometrie, textúr a animácií ukladaj raz pre všetkých.
const buffers=new Map();
function save(dir,key,base64){
  const glb=Buffer.from(base64,'base64'),end=20+glb.readUInt32LE(12);
  const data=JSON.parse(glb.subarray(20,end)),bin=glb.subarray(end+8);
  const chunks=[];let offset=0;
  data.buffers=[];
  for(const view of data.bufferViews){
    const from=view.byteOffset||0,bytes=bin.subarray(from,from+view.byteLength);
    const hash=crypto.createHash('sha256').update(bytes).digest('hex');
    if(!buffers.has(hash)){
      const pad=(4-bytes.length%4)%4;
      buffers.set(hash,{dir,key,offset});
      chunks.push(bytes,Buffer.alloc(pad));offset+=bytes.length+pad;
    }
    const b=buffers.get(hash);
    const uri='../data/'+filename(b.dir,b.key);
    let index=data.buffers.findIndex(x=>x.uri===uri);
    if(index<0){
      const size=b.dir===dir&&b.key===key?0:fs.statSync(path.join(common,filename(b.dir,b.key))).size;
      index=data.buffers.push({uri,byteLength:size})-1;
    }
    view.buffer=index;view.byteOffset=b.offset;
  }
  if(offset){
    data.buffers.find(x=>x.uri==='../data/'+filename(dir,key)).byteLength=offset;
    fs.writeFileSync(path.join(common,filename(dir,key)),Buffer.concat(chunks));
  }
  fs.writeFileSync(path.join(__dirname,dir,key+'.gltf'),JSON.stringify(data));
}
async function preview(id){
  const {THREE,HANDS,GLTFExporter}=window.ready;
  if(!window.V){
    window.V={root:new THREE.Group(),items:{},sway:{x:0,y:0},bob:0,equipT:0,pace:0,step:0,side:1,feet:{rotation:{y:0}},legs:{skeleton:{bones:Array.from({length:10},()=>({rotation:{x:0}}))}}};
    const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(75,16/9,.1,20);
    const renderer=new THREE.WebGLRenderer({antialias:true});
    renderer.setSize(640,360);renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.setClearColor(0x394857);
    const light=new THREE.DirectionalLight(0xffefd9,1.9);light.position.set(-2,3,-1);
    scene.add(light,new THREE.HemisphereLight(0xf0f6ff,0xaaaacc,1.35),V.root);
    window.show=()=>{renderer.render(scene,camera);return renderer.domElement;};
  }
  HANDS.equip(V,id);
  const sheet=document.createElement('canvas');sheet.width=1280;sheet.height=1080;
  const ctx=sheet.getContext('2d');
  for(const [i,key] of ['pistol','rifle','knife','torch','vodka','fist'].entries()){
    const item=V.items[key],nodes=[];
    for(const k in V.items)V.items[k].visible=k===key;
    item.traverse(o=>nodes.push(o));
    const game={time:0,player:{weapon:{reloading:0}},vodka:{sips:0}};
    const times=[],samples=[],duration=key==='vodka'?1.9:key==='knife'?.56:key==='fist'?.42:.43;
    function frame(u){
      game.time=u*duration;
      V.swing=(key==='fist'||key==='knife')?1-u:0;
      V.aim=0;V.kick=V.switchT=Math.max(0,1-Math.abs(u-.22)*6);
      if(key==='vodka')game.itemAnim={kind:'vodka',t:game.time};
      HANDS.animate(game,V,key,.016,0);
    }
    for(let j=0;j<=24;j++){
      frame(j/24);times.push(game.time);
      samples.push(nodes.map(o=>[o.position.toArray(),o.quaternion.toArray(),o.scale.toArray(),o.morphTargetInfluences?.slice()]));
    }
    frame(0);
    ctx.drawImage(window.show(),i%2*640,Math.floor(i/2)*360);
    ctx.fillStyle='#f0e2ce';ctx.font='bold 17px sans-serif';ctx.fillText(['P-9','AK','NÔŽ','BATERKA','VODKA','PÄSTE'][i],i%2*640+20,Math.floor(i/2)*360+30);
    const tracks=[];
    for(const [index,o] of nodes.entries())for(const [n,field] of ['position','quaternion','scale','morphTargetInfluences'].entries()){
      const a=samples[0][index][n];if(!a||!samples.some(s=>s[index][n].some((x,k)=>Math.abs(x-a[k])>1e-6)))continue;
      const Type=[THREE.VectorKeyframeTrack,THREE.QuaternionKeyframeTrack,THREE.VectorKeyframeTrack,THREE.NumberKeyframeTrack][n];
      tracks.push(new Type(o.uuid+'.'+field,times,samples.flatMap(s=>s[index][n])));
    }
    item.updateMatrixWorld(true);
    const meta=nodes.map(o=>o.userData);nodes.forEach(o=>o.userData={});
    const buffer=await new GLTFExporter().parseAsync(item,{binary:true,trs:true,maxTextureSize:512,animations:[new THREE.AnimationClip(key,duration,tracks)]});
    nodes.forEach((o,j)=>o.userData=meta[j]);
    const reader=new FileReader();
    const url=await new Promise(resolve=>{reader.onload=()=>resolve(reader.result);reader.readAsDataURL(new Blob([buffer]));});
    await window.writeModel(id,key,url.split(',')[1]);
  }
  return sheet.toDataURL('image/jpeg',.91).split(',')[1];
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage();
    page.on('pageerror',err=>console.error(err.message));
    await page.route('http://hands.localhost/**',route=>{
      const f=new URL(route.request().url()).pathname;
      if(f==='/')return route.fulfill({contentType:'text/html',body:'<script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script><script type="module" src="/hands.js"></script>'});
      return route.fulfill({contentType:'text/javascript',body:f==='/hands.js'?src:fs.readFileSync(path.join(modules,'three',f))});
    });
    await page.exposeFunction('writeModel',(i,key,bytes)=>save(dirs[i],key,bytes));
    await page.goto('http://hands.localhost/');
    await page.waitForFunction(()=>window.ready!==undefined);
    for(const [i,dir] of dirs.entries()){
      const jpg=await page.evaluate(preview,i);
      fs.writeFileSync(path.join(__dirname,dir,'nahlad.jpg'),Buffer.from(jpg,'base64'));
      console.log(dir);
    }
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
