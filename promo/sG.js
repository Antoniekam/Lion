// G: duel met een rivaliserende koning
PHOTO=true;time=DAY*3.3;GREEN=.12;clean();const A=pride[active];const T=teams.find(t=>t!==PT&&!t.nomad&&rivalKing(t));const k=rivalKing(T);
A.x=k.x-70;A.y=k.y;A.health=100;A.stamina=100;k.health=100;for(const h of hyenas)if(dist(h,A)<900)h.x+=2500;
startDuel(T,k);clean();
__shots=[{a:0,b:230,each:f=>{if(f%14===0)keyTap('Space');if(f%31===20){press('ShiftLeft',true)}else press('ShiftLeft',false);if(!duel)follow(2.2)}}];
__N=230;__title=[title('Daag koningen uit.',{size:52,f0:20,n:80,y:H*.84}),title('Neem hun troep over.',{size:52,f0:115,n:90,y:H*.84})];
