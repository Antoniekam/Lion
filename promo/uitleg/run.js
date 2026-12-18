const { chromium } = require('playwright');const fs=require('fs');
(async()=>{const days=+process.argv[2]||42;
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:640,height:360},deviceScaleFactor:1});
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(m.type()==='error')console.log('cerr',m.text().slice(0,300))});
await p.goto('http://localhost:8123/?manual=1&q=low&d=normaal');await p.waitForFunction('window.LION',null,{timeout:120000});
await p.evaluate(()=>{localStorage.clear();LION.start();LION.AUTO.on=true;window.__log=[];window.__ch=1;window.__saves={};
 window.__step=(n)=>{const L=LION,G=L.G;for(let i=0;i<n;i++){L.autoStep(L.inp,1/30);for(const e of []){if(e.text&&!['leap','splash','spotted','drink','tired'].includes(e.type))__log.push('d'+G.day+' '+G.time.toFixed(1)+' ['+e.type+'] '+e.text)}
  L.update(1/30,L.inp,{x:G.player.x,z:G.player.z});for(const e of G.events){if(e.text&&!["leap","splash","spotted","drink","tired","hit","hurt","goal"].includes(e.type))__log.push("d"+G.day+" "+G.time.toFixed(1)+" c"+G.chapter+" ["+e.type+"] "+e.text)}const I=L.inp;I.stalkToggle=I.leapPressed=I.actPressed=I.restToggle=I.followToggle=I.roarPressed=I.markPressed=I.dragPressed=false;L.handleEvents();
  if(G.chapter!==__ch){__ch=G.chapter;L.save();__saves['ch'+__ch]=localStorage.getItem('lion3d-save-v1')}
  const pl=G.player;if(!isFinite(pl.x+pl.z+pl.health+pl.hunger))__log.push('NAN player');if(G.dead){__log.push('DEAD d'+G.day);return true}}return false}});
let dead=false,t0=Date.now();
while(!dead){dead=await p.evaluate(()=>__step(1800));const s=await p.evaluate(()=>({d:LION.G.day,c:LION.G.chapter}));if(s.d>days)break;}
const out=await p.evaluate(()=>{LION.save();__saves.end=localStorage.getItem('lion3d-save-v1');return{log:__log,saves:__saves,ach:localStorage.getItem('lion3d-ach'),dyn:localStorage.getItem('lion3d-dynasty'),banner:document.getElementById('banner').innerText,goals:LION.G.goals,ch:LION.G.chapter,day:LION.G.day}});
fs.writeFileSync('/tmp/vid/run.json',JSON.stringify(out));console.log('sec',(Date.now()-t0)/1000,'ch',out.ch,'day',out.day,Object.keys(out.saves),'log',out.log.length);await b.close()})();
