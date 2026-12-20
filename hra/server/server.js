import { StreetRoom } from '../dev/src/098zz_sport.mjs';
import { Seats } from './seats.js';
import { collisions, combat, recordMotion } from '../server/combat.js';
import { Voice } from './voice.js';
import {createServer} from 'node:http';
import {readFileSync,createReadStream,existsSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash,randomBytes,scrypt,timingSafeEqual,randomUUID} from 'node:crypto';
import {promisify} from 'node:util';
import {DatabaseSync} from 'node:sqlite';
import {WebSocketServer} from 'ws';

const port=Number(process.env.PORT||8118);
const origin=new URL(process.env.ORIGIN||'http://127.0.0.1:'+port).origin;
const secure=origin.startsWith('https:');
const db=new DatabaseSync(process.env.DB_FILE||'city.sqlite');
db.exec(`CREATE TABLE IF NOT EXISTS players(name TEXT PRIMARY KEY, salt TEXT, hash BLOB, progress TEXT);
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, name TEXT, expiry INTEGER)`);
const hash=promisify(scrypt);
const source=readFileSync(new URL('../index.html',import.meta.url),'utf8');
// Keep account data out of the immutable asset. Standalone index.html still works.
const moduleTag=/<script type="module">([\s\S]*?)<\/script>/;
const code=source.match(moduleTag)[1];
const asset='/city-'+createHash('sha256').update(code).digest('hex').slice(0,20)+'.js';
const compressed=gzipSync(code,{level:4});
const shell=source.replace(moduleTag,'<script type="module" src="'+asset+'"></script>');
const account=readFileSync(new URL('account.html',import.meta.url));
const session=req=>req.headers.cookie?.match(/(?:^|; *)pn=([a-f0-9]{64})\b/)?.[1]||'';
const lookup=db.prepare('SELECT players.name, progress FROM players JOIN sessions USING(name) WHERE id=? AND expiry>?');
const attempts=new Map();
let busy=0;

const server=createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cache-Control','no-store');
  const reply=(status,data='',type='text/plain; charset=utf-8')=>{
    res.writeHead(status,{'Content-Type':type});res.end(data);
  };
  try{
    const path=req.url.split('?')[0];
    const user=lookup.get(session(req),Date.now());
    if(req.method==='GET'){
      if(path===asset){
        res.setHeader('Cache-Control','public, max-age=31536000, immutable');
        res.setHeader('Vary','Accept-Encoding');
        const gzip=/\bgzip\b/.test(req.headers['accept-encoding']||'');
        if(gzip)res.setHeader('Content-Encoding','gzip');
        return reply(200,gzip?compressed:code,'text/javascript; charset=utf-8');
      }
      if(path==='/' ||path==='/index.html'){
        const ice=[{urls:['stun:stun.cloudflare.com:3478','stun:stun.l.google.com:19302']}];
        // voliteľný vlastný TURN (napr. coturn): TURN_URLS, TURN_USERNAME, TURN_CREDENTIAL
        const turn=String(process.env.TURN_URLS||'').split(',').map(s=>s.trim()).filter(s=>/^turns?:/.test(s));
        if(turn.length)ice.push({urls:turn,username:process.env.TURN_USERNAME||'',credential:process.env.TURN_CREDENTIAL||''});
        const config={user:user?.name||'',save:user?.progress?JSON.parse(user.progress):null,ice};
        const tag='<meta name="city-room" content="'+encodeURIComponent(JSON.stringify(config))+'">';
        return reply(200,shell.replace('<head>','<head>'+tag),'text/html; charset=utf-8');
      }
      if(path==='/ucet')return reply(200,account,'text/html; charset=utf-8');
      if(/^\/tex\/[a-zA-Z0-9_-]+\.(jpg|png|ktx2)$/.test(path) || /^\/tex\/basis_transcoder\.(js|wasm)$/.test(path)
          || /^\/zvuky\/[a-zA-Z0-9_-]+\.(wav|mp3)$/.test(path)){
        const url=new URL('..'+path,import.meta.url);
        if(existsSync(url)){
          res.setHeader('Cache-Control','public, max-age=86400');
          res.setHeader('Content-Type',{jpg:'image/jpeg',png:'image/png',ktx2:'image/ktx2',js:'text/javascript',wasm:'application/wasm',wav:'audio/wav',mp3:'audio/mpeg'}[path.split('.').pop()]);
          createReadStream(url).on('error',()=>res.destroy()).pipe(res);return;
        }
      }
      return reply(404);
    }
    if(req.method!=='POST'||req.headers.origin!==origin)return reply(403);
    let body='';
    for await(const part of req){body+=part;if(body.length>2048)return reply(413);}
    if(path==='/save'){
      if(!user)return reply(401);
      const {wallet,done,job,step,garage,look,place,owner}=JSON.parse(body);
      if(owner!==undefined&&owner!==user.name)return reply(409);
      if(look!==undefined&&(!Number.isInteger(look)||look<0||look>=14))return reply(400);
      if(place!==undefined&&!vector(place,3))return reply(400);
      if(![wallet,done,step].every(n=>Number.isSafeInteger(n)&&n>=0)||step>3||
        (job!==undefined&&(typeof job!=='string'||job.length>50)))return reply(400);
      if(garage && (![1,3].includes(garage.index)||!Number.isInteger(garage.color)||garage.color<0||garage.color>0xffffff))return reply(400);
      db.prepare('UPDATE players SET progress=? WHERE name=?').run(JSON.stringify({wallet,done,job,step,look,place,garage:garage?{index:garage.index,color:garage.color}:undefined}),user.name);
      return reply(204);
    }
    const redirect=token=>{
      db.prepare('DELETE FROM sessions WHERE id=? OR expiry<=?').run(session(req),Date.now());
      res.setHeader('Set-Cookie','pn='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(token?604800:0)+(secure?'; Secure':''));
      if(path==='/enter'||(path==='/logout'&&req.headers.accept==='application/json')){
        return reply(200,JSON.stringify(token?{user:name,created:!player,save:player?.progress?JSON.parse(player.progress):null}:{}),'application/json');
      }
      res.writeHead(303,{Location:'/'});res.end();
    };
    if(path==='/logout')return redirect('');
    if(!['/login','/register','/enter'].includes(path))return reply(404);
    const ip=req.socket.remoteAddress, now=Date.now();
    const limit=attempts.get(ip);
    if(!limit||limit.until<now)attempts.set(ip,{count:0,until:now+60000});
    if(++attempts.get(ip).count>15||busy>=3)return reply(429,'Skús to znova o minútu.');
    const form=new URLSearchParams(body);
    const name=(form.get('name')||'').trim().toLowerCase(),pass=form.get('pass')||'';
    if(!/^[a-z0-9_-]{3,16}$/.test(name)||pass.length<10||pass.length>128)return reply(400,'Skontroluj meno a heslo.');
    const player=db.prepare('SELECT hash,salt,progress FROM players WHERE name=?').get(name);
    const salt=player?.salt||randomBytes(16).toString('hex');
    busy++;
    let digest;
    try{digest=await hash(pass,salt,64);}finally{busy--;}
    if(path==='/register'||(path==='/enter'&&!player)){
      if(!db.prepare('INSERT OR IGNORE INTO players(name,salt,hash) VALUES(?,?,?)').run(name,salt,digest).changes)return reply(409,'Meno je už obsadené.');
    }else if(!player||!timingSafeEqual(player.hash,digest))return reply(401,'Nesprávne meno alebo heslo.');
    const token=randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(token,name,now+604800000);
    redirect(token);
  }catch{if(!res.headersSent)reply(400);else res.destroy();}
});

// Oddelený kanál pre polohu a vizuály. Ekonomika sa medzi hráčmi nezdieľa.
const cleanNick=n=>String(n||'').replace(/[<>\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g,'').trim().slice(0,16);
const room=new WebSocketServer({noServer:true,maxPayload:16384}); // SDP hlasového chatu môže mať nad 4 kB, ostatné správy obmedzuje obsluha správ
server.on('upgrade',(req,socket,head)=>{
  const url=new URL(req.url,'http://x');
  if(url.pathname!=='/room'||req.headers.origin!==origin||room.clients.size>=24)return socket.destroy();
  // Po pripojení alebo obnove môže chat predbehnúť prvú polohu hráča.
  const identity=lookup.get(session(req),Date.now())?.name || cleanNick(url.searchParams.get('n'));
  room.handleUpgrade(req,socket,head,ws=>{ws.name=identity;room.emit('connection',ws,req);});
});
const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<100000);
function state(s){
  if(!vector(s?.p,3))return null;
  const v=s.v;
  const car=c=>({t:'car',r:c.r==='sedan'?'sedan':'jeep',c:Math.abs(c.c|0)%20,
    m:c.r==='sedan'&&Number.isInteger(c.m)&&c.m>=0&&c.m<9?c.m:undefined,q:c.q});
  const unit=x=>Number.isFinite(x)?Math.max(0,Math.min(1,x)):0;
  let vehicle=null;
  if(vector(v?.q,4)){
    if(v.t==='car')vehicle=car(v);
    else if(['jet','heli','attack','tank'].includes(v.t)){
      vehicle={t:v.t,q:v.q,power:unit(v.power),gear:unit(v.gear)};
      if(v.t==='heli'&&vector(v.hook,3)&&Math.hypot(...v.hook)<=26){
        vehicle.hook=v.hook;
        if(vector(v.load?.q,4))vehicle.load=car(v.load);
      }
    }
  }
  const w=['rifle','pistol','knife','vodka','torch','fist'].includes(s.w)?s.w:'fist';
  const punch=(w==='fist'||w==='knife')&&Number.isFinite(s.punch)?Math.max(-1,Math.min(1,s.punch)):0;
  return {p:s.p,w,punch,look:Number.isInteger(s.look)&&s.look>=0&&s.look<14?s.look:0,n:cleanNick(s.n),o:s.o|0,
    s:Number.isFinite(s.s)?Math.max(0,Math.min(500,s.s)):0,y:Number.isFinite(s.y)?s.y:0,
    dd:s.dd?1:0,hp:Math.max(0,Math.min(100,s.hp|0)),
    v:vehicle};
}
const seats=new Seats(),street=new StreetRoom();
// súkromné hlasové hovory (hra/server/voice.js): pozvánky a signalizácia WebRTC len medzi členmi hovoru
const clientById=id=>{for(const ws of room.clients)if(ws.id===id&&ws.readyState===1)return ws;};
const voice=new Voice((id,m)=>{try{clientById(id)?.send(JSON.stringify(m));}catch{}},id=>{const ws=clientById(id);return ws&&String(ws.name||ws.current?.n||'Hráč').slice(0,16);});
setInterval(()=>voice.tick(),1000).unref();
function members(){return Array.from(room.clients,ws=>[ws,ws]);}
room.on('connection',ws=>{
  ws.on('close',()=>{street.leave(ws,members());seats.leave(ws,members());voice.drop(ws.id);});
  ws.id=randomUUID();ws.alive=true;ws.on('pong',()=>ws.alive=true);
  ws.on('error',()=>ws.terminate());
  ws.send(JSON.stringify({id:ws.id}));
  ws.on('message',(msg,binary)=>{
    if(binary||msg.length>(String(msg).startsWith('{"vc"')?16384:4096))return;
    let data;try{data=JSON.parse(msg);}catch{ws.close(1007);return;}
    if(data?.vc)return voice.message(ws.id,data.vc);
    if(data?.sport)return street.request(ws,ws,data.sport,members());
    if(ws.cycle!=null && (data?.seat||data?.shot||data?.strike))return;
    if(data?.seat)return seats.request(ws,ws,data.seat,state,members());
    if(data?.ord||data?.strike||data?.shot)return combat(ws,ws,data,members());
    // chat: rozošle sa hneď všetkým, najviac jedna správa za 0,7 s
    if(data&&typeof data.chat==='string'){
      const t=data.chat.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g,'').trim().slice(0,160);
      if(!t||Date.now()-(ws.lastChat||0)<700)return;ws.lastChat=Date.now();
      const name=ws.name||String(ws.current?.n||'Hráč').slice(0,16);
      const out=JSON.stringify({chat:{id:ws.id,n:name,t}});
      for(const c of room.clients)if(c.readyState===1)c.send(out);
      return;
    }
    if(Date.now()-(ws.last||0)<45)return;
    ws.last=Date.now();
    const next=state(data);
    if(next&&ws.name)next.n=ws.name;
    street.update(ws,ws,next,data,members);
    seats.update(ws,next,data,recordMotion);
  });
});
setInterval(()=>{
  collisions(members());
  const players=[];
  for(const ws of room.clients)if(ws.readyState===1&&ws.current)players.push({peer:ws.id,kind:'viewer',presence:ws.current});
  const payload=JSON.stringify({players});
  for(const ws of room.clients)if(ws.readyState===1&&ws.bufferedAmount<65536)ws.send(payload);
},80).unref();
setInterval(()=>{
  for(const ws of room.clients){if(!ws.alive)ws.terminate();else{ws.alive=false;ws.ping();}}
  for(const [ip,a] of attempts)if(a.until<Date.now())attempts.delete(ip);
},10000).unref();
server.listen(port,'127.0.0.1',()=>console.log(origin));
