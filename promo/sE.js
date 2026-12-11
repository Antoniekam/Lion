// E: troep rust bij het hol in het gouden uur, welpen spelen
PHOTO=true;time=DAY*3.5;GREEN=.12;const T=teams.find(t=>t!==PT&&!t.nomad&&t.lions.some(l=>isCub(l))&&t.lions.length>=5)||teams.find(t=>t!==PT&&!t.nomad&&t.lions.length>=5);heroTakeover(T,true);clean();
const A=pride[active];const tr=trees.filter(t=>dist(t,PT.den)<700).sort((a,b)=>dist(a,PT.den)-dist(b,PT.den))[0]||trees[0];
A.x=tr.x+110;A.y=tr.y+60;A.a=Math.PI;A.vx=A.vy=0;
pride.forEach((l,i)=>{if(l===A)return;const a=.6+i*1.05,r=95+(i%3)*40;l.x=A.x+Math.cos(a)*r;l.y=A.y+Math.sin(a)*r*.7;l.order='wait';l.home={x:l.x,y:l.y};l.ai='follow';l.hunger=95;l.vx=l.vy=0});
if(pride.filter(isCub).length<2){PT.max=Math.max(PT.max,pride.length+4);const mo=pride.find(l=>!l.male&&!isCub(l));if(mo){mo.hunger=95;mo.fav=true;giveBirth(mo,HERO,PT);giveBirth(mo,HERO,PT)}}
pride.filter(isCub).forEach((c,i)=>{c.age=.7;const a=i*1.7;c.x=A.x-60+Math.cos(a)*40;c.y=A.y+70+Math.sin(a)*25;c.home={x:c.x,y:c.y};c.order='wait';c.vx=c.vy=0});
jobsOff=true;for(const p of prey)if(dist(p,A)<700)p.x+=1500;for(const h of hyenas)if(dist(h,A)<900)h.x+=2500;
for(let i=0;i<60;i++)update(1/30);clean();
__shots=[{a:0,b:180,each:f=>{relAll();const z=2.6-f*.003;window.__cam=()=>{Z=Zt=z;cam.x=A.x-40-W/2/Z+f*.15;cam.y=A.y-H/2/Z}}}];
__N=180;__title=[title('Bescherm je welpen.',{size:48,f0:15,n:80,y:H*.82}),title('Zij dragen je naam verder.',{size:44,f0:100,n:80,y:H*.82})];
