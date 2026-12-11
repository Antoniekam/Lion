// A: luchtbeeld bij dageraad + titel
PHOTO=true;time=DAY*.035;for(let i=0;i<20;i++)update(1/30);CINE=null;banners=[];msgs=[];
const W0=waters[0];Z=.85;Zt=.85;let sx=W0.x-1500,sy=W0.y-900;
window.__cam=()=>{const k=__f/180;Z=Zt=.85+k*.12;cam.x=sx+k*520-W/2/Z;cam.y=sy+k*160-H/2/Z};
__N=180;__title=title('LION',{big:110,sub:'Be a lion. Become a king.',subSize:30,f0:30,n:150,fi:30,fo:25,y:H*.46,dim:.15});
