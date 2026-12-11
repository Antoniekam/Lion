// D: groepsjacht met de troep
PHOTO=true;time=DAY*3.14;GREEN=.12;const T=teams.find(t=>t!==PT&&!t.nomad&&t.lions.filter(l=>!l.male&&!isCub(l)).length>=3);heroTakeover(T,true);clean();
const A=pride[active];A.x=T.den.x+400;A.y=T.den.y+300;A.stamina=100;
const ad=pride.filter(l=>l!==A&&!isCub(l));ad.forEach((l,i)=>{l.x=A.x-40-i*30;l.y=A.y+30+(i%2)*40;l.order='follow';l.ai='follow';l.job='mee';l.stamina=100;l.hunger=50});
for(const l of pride)if(isCub(l)){l.x=T.den.x;l.y=T.den.y}
jobsOff=true;
const zs=prey.filter(p=>p.type==='zebra'||p.type==='gnu');const hid=zs[0].herd;const herd=prey.filter(p=>p.herd===hid&&!p.dead);
herd.forEach((p,i)=>{p.x=A.x+420+(i%3)*34;p.y=A.y-40+Math.floor(i/3)*34;p.state='graze';p.aware=0;p.vx=p.vy=0});
for(const p of prey)if(p.herd!==hid&&dist(p,A)<900)p.x+=1500;for(const h of hyenas)if(dist(h,A)<900)h.x+=2500;
WIND.a=WIND.ta=Math.PI;WIND.t=999;for(let i=0;i<10;i++)update(1/30);clean();
let started=false;
__shots=[{a:0,b:150,each:f=>{const z=1.9;window.__cam=()=>{Z=Zt=z;const c=hcG[hid]||herd[0];cam.x=(A.x*.5+c.x*.5)-W/2/Z;cam.y=(A.y*.5+c.y*.5)-H/2/Z};if(f===2){toggleFlank();}press('KeyC',true);steerKeys(herd[0].x-160,herd[0].y)}},
 {a:150,b:300,each:f=>{follow(2.1);press('KeyC',false);press('ShiftLeft',true);const t2=herd.filter(p=>!p.dead).sort((a,b)=>dist(a,A)-dist(b,A))[0];if(t2)steerKeys(t2.x,t2.y);if(f%12==6)keyTap('Space')}}];
__N=300;__title=[title('Alleen ben je een zwerver.',{size:46,f0:10,n:80,y:H*.82}),title('Samen zijn jullie een troep.',{size:46,f0:95,n:80,y:H*.82}),title('Omsingel. Drijf. Grijp.',{size:52,f0:190,n:100,y:H*.82})];
