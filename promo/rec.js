// node rec.js lion.html scene.js outdir
const { chromium } = require('/opt/node22/lib/node_modules/playwright');const fs=require('fs'),path=require('path');
(async()=>{const [file,scene,out]=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});
  const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1.5});
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='log')console.log('LOG',m.text())});
  await p.addInitScript(()=>{let vt=0;performance.now=()=>vt;window.requestAnimationFrame=()=>0;window.__vt=d=>{vt+=d;return vt}});
  await p.goto('file://'+path.resolve(file));await p.waitForTimeout(300);
  await p.evaluate(()=>loop(__vt(16)));await p.keyboard.press('Enter');await p.evaluate(()=>loop(__vt(16)));await p.keyboard.press('Enter');await p.evaluate(()=>{for(let i=0;i<5;i++)loop(__vt(33))});
  await p.evaluate(fs.readFileSync(path.resolve(__dirname,'lib.js'),'utf8'));
  await p.evaluate(fs.readFileSync(scene,'utf8'));
  const N=await p.evaluate('__N');let i=0;const t0=Date.now();
  while(i<N){const arr=await p.evaluate(k=>{const r=[];for(let j=0;j<k&&__f<__N;j++){__frame();r.push(cv.toDataURL('image/jpeg',.9))}return r},10);
    for(const d of arr){fs.writeFileSync(path.join(out,String(i).padStart(5,'0')+'.jpg'),Buffer.from(d.split(',')[1],'base64'));i++}if(!arr.length)break}
  console.log('frames',i,'sec',(Date.now()-t0)/1000,'errors',JSON.stringify(errs.slice(0,5)));await b.close()})();
