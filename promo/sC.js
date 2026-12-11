// C: sluipen en toeslaan
PHOTO=true;time=DAY*3.09;GREEN=.12;for(let i=0;i<3;i++)update(1/30);clean();const A=pride[active];
const g=findGrass(A,130);A.x=g.x+g.r*.4;A.y=g.y;A.a=0;A.vx=A.vy=0;A.stamina=100;A.hunger=60;
let hs=prey.filter(p=>p.type==='gazelle'||p.type==='impala');const hid=hs[0].herd;const herd=prey.filter(p=>p.herd===hid&&!p.dead);
herd.forEach((p,i)=>{p.x=A.x+330+(i%3)*28+rnd(-8,8);p.y=A.y-30+Math.floor(i/3)*26+rnd(-8,8);p.state='graze';p.aware=0;p.vx=p.vy=0});
for(const p of prey)if(p.herd!==hid&&dist(p,A)<700)p.x+=1200;for(const h of hyenas)if(dist(h,A)<900)h.x+=2000;
WIND.a=WIND.ta=Math.PI;WIND.t=999;const tgt=herd[0];
__shots=[{a:0,b:125,each:f=>{follow(2.9);press('KeyC',true);steerKeys(tgt.x,tgt.y)}},
 {a:125,b:240,each:f=>{follow(2.9-f*.004);press('KeyC',false);press('ShiftLeft',true);const t2=herd.filter(p=>!p.dead).sort((a,b)=>dist(a,A)-dist(b,A))[0]||tgt;steerKeys(t2.x,t2.y);if(f%12==6)keyTap('Space')}}];
__N=240;__title=[title('Sluip.',{size:52,f0:15,n:50,y:H*.8}),title('Wacht op de wind.',{size:52,f0:68,n:55,y:H*.8}),title('Sla toe.',{size:60,f0:135,n:90,y:H*.8})];
