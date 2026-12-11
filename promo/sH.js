// H: droogte en de grote trek
PHOTO=true;time=DAY*4.4;GREEN=0;SEVERE=true;for(const w of waters)w.s=w.small?0:.55;clean();startMigration();for(let i=0;i<30*25;i++)update(1/30);clean();
const m=prey.filter(p=>p.migrate&&!p.dead);const c=m.length?m[Math.floor(m.length/2)]:pride[active];
__shots=[{a:0,b:180,each:f=>{const mm=prey.filter(p=>p.migrate&&!p.dead);let cx=c.x,cy=c.y;if(mm.length){cx=mm.reduce((s,p)=>s+p.x,0)/mm.length;cy=mm.reduce((s,p)=>s+p.y,0)/mm.length}window.__cam=()=>{Z=Zt=1.1;cam.x=cx-W/2/Z;cam.y=cy-H/2/Z}}}];
__N=180;__title=[title('Overleef de droogte.',{size:48,f0:15,n:80,y:H*.82}),title('Volg de grote trek.',{size:48,f0:100,n:75,y:H*.82})];
