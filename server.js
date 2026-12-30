const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const page=path.join(__dirname,'public','index.html');
const server=http.createServer((q,r)=>{r.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});fs.createReadStream(page).pipe(r)});
const wss=new WebSocketServer({server,maxPayload:1024}),rooms=new Map();let next=1;
const send=(ws,m)=>ws.readyState===1&&ws.send(JSON.stringify(m));
const all=(r,m,skip)=>r.players.forEach(p=>p!==skip&&send(p,m));
const roster=r=>all(r,{t:'room',code:r.code,playing:r.playing,players:[...r.players].map(p=>({id:p.id,name:p.name,kills:p.kills,host:p===[...r.players][0]}))});
const num=v=>Number.isFinite(v)?v:0;
function leave(ws){const r=ws.room;if(!r)return;r.players.delete(ws);ws.room=null;if(!r.players.size)rooms.delete(r.code);else{all(r,{t:'gone',id:ws.id});roster(r)}}
wss.on('connection',ws=>{ws.id=next++;ws.kills=0;
 ws.on('close',()=>leave(ws));ws.on('error',()=>{});
 ws.on('message',raw=>{let m;try{m=JSON.parse(raw)}catch{return}if(!m)return;let r=ws.room;
  if(m.t==='create'||m.t==='join'){leave(ws);ws.name=String(m.name||'Player').slice(0,16);
   if(m.t==='create'){let code;do code=Math.random().toString(36).slice(2,7).toUpperCase();while(code.length<5||rooms.has(code));r={code,players:new Set(),playing:false};rooms.set(code,r)}
   else r=rooms.get(String(m.code||'').trim().toUpperCase());
   if(!r)return send(ws,{t:'error',text:'No room with that code.'});
   if(r.players.size>=8)return send(ws,{t:'error',text:'That room is full.'});
   r.players.add(ws);ws.room=r;ws.kills=0;send(ws,{t:'you',id:ws.id});roster(r);if(r.playing)send(ws,{t:'start'});return}
  if(!r)return;
  if(m.t==='start'&&ws===[...r.players][0]&&!r.playing){r.playing=true;r.players.forEach(p=>p.kills=0);roster(r);all(r,{t:'start'})}
  if(!r.playing)return;
  if(m.t==='pos')all(r,{t:'pos',id:ws.id,x:num(m.x),z:num(m.z),yaw:num(m.yaw)},ws);
  if(m.t==='hit')r.players.forEach(p=>p.id===m.to&&send(p,{t:'hit',by:ws.id,dmg:Math.max(0,Math.min(450,num(m.dmg)))}));
  if(m.t==='died'){const k=[...r.players].find(p=>p.id===m.by&&p!==ws);if(!k)return;k.kills++;
   if(k.kills>=15){r.playing=false;all(r,{t:'over',name:k.name})}roster(r)}
 })});
server.listen(process.env.PORT||3000,()=>console.log('Breach Line on http://localhost:'+(process.env.PORT||3000)));
