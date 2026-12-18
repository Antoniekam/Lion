// node rec.js <scene> <outdir> [step] [quality] [from] [to]
const { chromium } = require('playwright');const fs=require('fs'),path=require('path');
(async()=>{const [scene,out,step='1',q='med',from='0',to='1e9']=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});
const src=fs.readFileSync(path.join(__dirname,'sc',scene+'.js'),'utf8');const m=src.match(/^\/\/ save: (\w+)/m),url=(src.match(/^\/\/ url: (\S+)/m)||[])[1]||'';
const dur=fs.existsSync(__dirname+'/dur.json')?JSON.parse(fs.readFileSync(__dirname+'/dur.json')):{};
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1.5});
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(m.type()==='error')console.log('cerr',m.text().slice(0,300));if(m.type()==='log')console.log('LOG',m.text())});
const saves=JSON.parse(fs.readFileSync(__dirname+'/run.json')).saves;
await p.addInitScript(([s,d])=>{localStorage.clear();if(s)localStorage.setItem('lion3d-save-v1',s);localStorage.setItem('lion3d-diff','makkelijk');window.DUR=d;window.setInterval=()=>0},[m?saves[m[1]]:null,dur[scene]||0]);
await p.goto('http://localhost:8123/?manual=1&q='+q+'&d=makkelijk'+url);await p.waitForFunction('window.LION',null,{timeout:120000});await p.waitForTimeout(900);
await p.evaluate(fs.readFileSync(__dirname+'/lib.js','utf8'));await p.evaluate(src);
const N=await p.evaluate('V$.n');console.log(scene,'frames',N);const t0=Date.now();let k=0;
const fast=+step>1;for(let f=0;f<N;f++){const sh=f%+step===0&&f>=+from&&f<=+to;if(fast){if(sh)await p.evaluate(()=>{V$.shot()});}else await p.evaluate(()=>V$.frame());if(sh){await p.screenshot({path:path.join(out,String(f).padStart(5,'0')+'.jpg'),type:'jpeg',quality:93});k++}if(fast)await p.evaluate(n=>{for(let i=0;i<n&&V$.f<V$.n;i++)V$.frameFast()},1)}
console.log(scene,'done',k,'shots',((Date.now()-t0)/1000).toFixed(0)+'s');await b.close()})();
