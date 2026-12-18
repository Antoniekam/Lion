const http=require('http'),fs=require('fs'),path=require('path');
const R='/home/user/lion';const T={'.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary','.mp3':'audio/mpeg','.txt':'text/plain'};
http.createServer((q,s)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u==='/')u='/index.html';const f=u.startsWith('/sounds/')?path.join(R,u):path.join(R,'lion3d',u);
fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);s.end();return}s.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream','cache-control':'no-store'});s.end(d)})}).listen(8123);
