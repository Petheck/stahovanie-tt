// Po zmenách vegetácie spusti po build.sh s GAME_URL na statickú verziu.
const {open}=require('./run');
const fs=require('node:fs');
(async()=>{
  process.env.INIT='window.bakeTrees=true';
  const {page,browser,errors}=await open();
  try{
    const data=await page.evaluate(()=>{
      const g=window.__game,{info,rt}=g.plots.veg.imp;
      const {width:w,height:h}=rt,raw=new Uint8Array(w*h*4);
      g.renderer.readRenderTargetPixels(rt,0,0,w,h,raw);
      if(!raw.some(x=>x))throw Error('Prázdny atlas');
      const cv=document.createElement('canvas');
      cv.width=w;cv.height=h;
      cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(raw.buffer),w,h),0,0);
      return {info,src:cv.toDataURL('image/webp',.94)};
    });
    fs.writeFileSync('src/098k_atlas.js','const TREE_ATLAS='+JSON.stringify(data)+';\n');
  }finally{console.log(errors.slice(0,3));await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
