const assert=require('node:assert/strict');
const fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../src/098r_multiplayer.js'),'utf8');
let socket,time=0,update;
const mp={peers:new Map([['gone',1]])};
class Socket{
  constructor(){socket=this;this.bufferedAmount=0;this.readyState=1;this.sent=[];}
  send(value){this.sent.push(JSON.parse(value));}
}
const connect=Function('WebSocket','MP','location','performance',
  src.slice(src.indexOf('function cityConnect'),src.indexOf('// ==='))+';return cityConnect;')(
  Socket,mp,{protocol:'http:',host:'localhost'},{now:()=>time});
connect({started:true,mpPeers:v=>{update=v;}},()=>{});
socket.onmessage({data:JSON.stringify({id:'mine'})});
(async()=>{
  const state={n:'Test',p:[1,2,3],hp:100};
  for(let i=0;i<150;i++){await mp.room.presence(state);time+=1000/15;}
  console.log('10 s, 150 vstupov, odoslaných',socket.sent.length);
  assert(socket.sent.length>=10&&socket.sent.length<=12);
  const count=socket.sent.length;
  state.p[0]++;
  await mp.room.presence(state);
  assert.equal(socket.sent.length,count+1);
  socket.bufferedAmount=16400;
  state.p[0]++;
  await mp.room.presence(state);
  assert.equal(socket.sent.length,count+1);
  socket.bufferedAmount=0;
  await mp.room.presence(state);
  assert.deepEqual(socket.sent.at(-1),state);
  const other={peer:'other',presence:state};
  socket.onmessage({data:JSON.stringify({players:[other,{peer:'mine'}]})});
  assert.deepEqual(update,{peers:[other],left:[{peer:'gone'}]});
})().catch(err=>{console.error(err);process.exitCode=1;});
