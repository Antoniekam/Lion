// F: nacht, hyena's bij een kadaver
PHOTO=true;time=DAY*3.68;GREEN=.12;const T=teams.find(t=>t!==PT&&!t.nomad&&t.lions.filter(l=>!isCub(l)).length>=3);heroTakeover(T,true);clean();
const A=pride[active];A.x=T.den.x+500;A.y=T.den.y-200;
carcasses.push({x:A.x+60,y:A.y,a:0,rot:1.2,type:'zebra',meat:60,max:85,age:0,pool:.6,v:[],dragged:false,byId:PT.id});
pride.filter(l=>l!==A&&!isCub(l)).slice(0,2).forEach((l,i)=>{l.x=A.x+40;l.y=A.y+30+i*20;l.order='follow'});jobsOff=true;
const pk=Object.keys(packs)[0];const hy=hyenas.slice(0,6);hy.forEach((h,i)=>{const a=-1+i*.45;h.x=A.x+60+Math.cos(a)*230;h.y=A.y+Math.sin(a)*200;if(pk!=null)h.pack=hy[0].pack});
for(let i=0;i<5;i++)update(1/30);clean();
__shots=[{a:0,b:200,each:f=>{relAll();follow(2.3);if(f===110)keyTap('KeyF');if(f>110&&f<170)steerKeys(A.x+200,A.y-30)}}];
__N=200;__title=[title('De nacht is van de jagers.',{size:48,f0:20,n:90,y:H*.82}),title('Verdedig wat van jou is.',{size:48,f0:120,n:75,y:H*.82})];
