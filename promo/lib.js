// gedeelde trailer-helpers: virtuele klok, verborgen HUD, titels
window.__f=0;window.__N=0;window.__shots=[];window.__hud=false;window.__title=null;
const __origHUD=drawHUD;drawHUD=function(){if(__hud)__origHUD()};
const __origAlarm=drawAlarm;drawAlarm=function(){if(__hud)__origAlarm()};
const __origDraw=draw;
draw=function(){if(window.__cam)window.__cam();__origDraw();__overlay()};
window.__overlay=function(){const L=Array.isArray(__title)?__title:[__title];for(const T of L)if(T)__ov1(T)};
window.__ov1=function(T){const t=__f-T.f0,a=clamp(Math.min(t/T.fi,(T.n-t)/T.fo),0,1);if(a<=0)return;ctx.save();ctx.setTransform(DPR,0,0,DPR,0,0);
  if(T.dim){ctx.fillStyle=`rgba(10,6,2,${(T.dim*a).toFixed(3)})`;ctx.fillRect(0,0,W,H)}
  ctx.globalAlpha=a;ctx.textAlign='center';ctx.shadowColor='rgba(0,0,0,.8)';ctx.shadowBlur=18;
  const y=T.y??H*.5;if(T.big){ctx.font='bold '+T.big+'px Georgia, "Liberation Serif", serif';ctx.fillStyle='#f6d58a';ctx.fillText(T.text,W/2,y)}
  else{ctx.font='italic '+(T.size||40)+'px Georgia, "Liberation Serif", serif';ctx.fillStyle='#fbf0d8';ctx.fillText(T.text,W/2,y)}
  if(T.sub){ctx.font=(T.subSize||22)+'px Georgia, "Liberation Serif", serif';ctx.fillStyle='#e8d2a0';ctx.fillText(T.sub,W/2,y+(T.big?T.big*.55:46))}
  ctx.restore()};
window.__frame=function(){const s=__shots.find(s=>__f>=s.a&&__f<s.b);if(s&&s.each)s.each(__f-s.a);const now=__vt(1000/30);
  CHOICE=null;perkQ.length=0;loop(now);__f++};
window.title=(text,o={})=>({text,fi:12,fo:12,...o});
window.press=(code,on=true)=>{keys[code]=on};
window.relAll=()=>{for(const k in keys)keys[k]=false};
window.steerKeys=(tx,ty)=>{const A=pride[active],dx=tx-A.x,dy=ty-A.y,d=Math.hypot(dx,dy);for(const k of['KeyW','KeyA','KeyS','KeyD'])keys[k]=false;if(d<8)return true;const a=Math.atan2(dy,dx);
  if(Math.cos(a)>.38)keys.KeyD=true;if(Math.cos(a)<-.38)keys.KeyA=true;if(Math.sin(a)>.38)keys.KeyS=true;if(Math.sin(a)<-.38)keys.KeyW=true;return false};
window.keyTap=code=>{window.dispatchEvent(new KeyboardEvent('keydown',{code,key:code==='Space'?' ':code,bubbles:true}));window.dispatchEvent(new KeyboardEvent('keyup',{code,key:code==='Space'?' ':code,bubbles:true}))};
window.clean=()=>{CINE=null;MOMENT=null;banners=[];msgs=[];CHOICE=null;perkQ.length=0;tut=null};
window.findGrass=(near,minR=120)=>grass.filter(g=>g.r>=minR).sort((a,b)=>dist(a,near)-dist(b,near))[0];
window.follow=(z)=>{window.__cam=()=>{const A=pride[active];Z=Zt=z;cam.x=A.x-W/2/Z;cam.y=A.y-H/2/Z}};
