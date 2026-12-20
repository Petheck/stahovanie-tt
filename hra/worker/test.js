// Test Cloudflare verzie lokálne cez `wrangler dev` (workerd): stránka so značkou miestnosti,
// súbory hry, žiadne účty a spoločná miestnosť s jednorazovými prezývkami.
// Spustenie: cd hra/worker && npm install && npm test
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';

const PORT = 18787, origin = 'http://127.0.0.1:' + PORT;
const once = (ws, ev) => new Promise((res) => ws.once(ev, (...a) => res(a)));

async function start(t) {
  const child = spawn(join(import.meta.dirname, 'node_modules', '.bin', 'wrangler'), ['dev', '--config', '../../wrangler.jsonc', '--ip', '127.0.0.1', '--port', String(PORT),
    '--persist-to', mkdtempSync(join(tmpdir(), 'mesto-')), '--var', 'ADMIN_KEY:tajne-heslo', '--show-interactive-dev-session=false'],
    { cwd: import.meta.dirname, detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } });
  t.after(() => { try { process.kill(-child.pid, 'SIGTERM'); } catch {} });
  let log = '';
  await new Promise((resolve, reject) => {
    const to = setTimeout(() => reject(new Error('wrangler dev sa nespustil:\n' + log)), 90000);
    const on = (d) => { log += d; if (/Ready on/.test(log)) { clearTimeout(to); resolve(); } };
    child.stdout.on('data', on); child.stderr.on('data', on);
  });
}

test('Cloudflare: stránka, súbory, bez účtov, prezývky a dvaja hráči', { timeout: 180000 }, async (t) => {
  await start(t);
  // súbory hry z hra/ (tex), interné priečinky sa nenahrávajú
  for (const path of ['/tex/plaster_c.jpg', '/tex/basis_transcoder.wasm', '/tex/cracked_concrete.ktx2']) {
    const r = await fetch(origin + path); assert.equal(r.status, 200, path); assert.ok((await r.arrayBuffer()).byteLength > 1024);
  }
  for (const path of ['/worker/index.js', '/server/server.js', '/dev/build.sh', '/AI_PREHLAD.md']) assert.notEqual((await fetch(origin + path)).status, 200, path);
  // stránka nesie len značku spoločnej miestnosti; účty, heslá a ukladanie na serveri už nie sú
  const html = await (await fetch(origin)).text();
  assert.match(html, /class CityPhone/);
  assert.deepEqual(JSON.parse(decodeURIComponent(html.match(/name="city-room" content="([^"]+)"/)[1])), { room: 1, ice: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }] }); // TURN je bez nastavenia vypnutý
  for (const route of ['/enter', '/login', '/register', '/logout', '/save']) assert.notEqual((await fetch(origin + route, { method: 'POST', headers: { origin }, body: 'name=x' })).status, 200, route);
  for (const route of ['/ucet', '/enter']) assert.notEqual((await fetch(origin + route)).status, 200, route);

  // miestnosť: cudzí pôvod odmietnutý, dvaja hráči sa vidia, prezývka z pripojenia (obsadená dostane číslo)
  await assert.rejects(new Promise((res, rej) => { const s = new WebSocket(origin.replace('http', 'ws') + '/room', { origin: 'https://invalid.example' }); s.on('open', res); s.on('error', rej); s.on('unexpected-response', () => rej(new Error('403'))); }));
  const joinRoom = async (nick) => {
    const socket = new WebSocket(origin.replace('http', 'ws') + '/room' + (nick != null ? '?n=' + encodeURIComponent(nick) : ''), { origin });
    t.after(() => socket.terminate());
    const [hello] = await once(socket, 'message');
    const h = JSON.parse(hello);
    return [socket, h.id, h.n];
  };
  // Šesť klientov pri rovnakom aute. Prvý vodič odíde bez vystúpenia.
  const team=[];
  function seatEvent(ws){
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('Chýba odpoveď o sedadle')),4000);
      const receive=raw=>{
        const m=JSON.parse(raw);
        if(m.seat){clearTimeout(timer);ws.off('message',receive);resolve(m.seat);}
      };
      ws.on('message',receive);
    });
  }
  for(let i=0;i<6;i++){
    const [ws]=await joinRoom('Seat'+i);
    team.push(ws);
    const incoming=seatEvent(ws);
    ws.send(JSON.stringify({p:[0,1,1]}));
    ws.send(JSON.stringify({seat:{action:'join',key:'0:0',pose:{p:[0,1,0],v:{t:'car',q:[0,0,0,1]}}}}));
    const reply=await incoming;
    if(i===5)assert.equal(reply.reason,'full');
    else assert.equal(reply.index,i);
  }
  const transfer=seatEvent(team[1]);
  team[0].close();
  assert.equal((await transfer).index,0);
  for(const ws of team.slice(1))ws.close();

  const [a, id, nameA] = await joinRoom(' Šaňo<b>\u200b '), [b, idB, nameB] = await joinRoom('šaňob');
  assert.equal(nameA, 'Šaňob'); assert.equal(nameB, 'šaňob2');
  const [c, , nameC] = await joinRoom(); assert.match(nameC, /^Hráč\d{4}$/); c.close();
  const [d, , nameD] = await joinRoom('x'.repeat(40) + 'šaňob'); assert.equal(nameD, 'x'.repeat(16)); d.close();
  const next = async (pred) => { for (;;) { const m = JSON.parse((await once(b, 'message'))[0]); if (!m.players) continue; const players = m.players.filter((p) => p.peer === id); if (pred(players)) return players; } };
  // chat: správa príde všetkým s menom zo servera, riadiace znaky preč, druhá správa hneď po prvej sa zahodí
  const chatOf = (ws) => new Promise((res) => { const on = (d) => { const m = JSON.parse(d); if (m.chat) { ws.off('message', on); res(m.chat); } }; ws.on('message', on); });
  const gotA = chatOf(a), gotB = chatOf(b);
  a.send(JSON.stringify({ chat: '  Ahoj <b>mesto</b>\u0007 ' + 'x'.repeat(300) }));
  a.send(JSON.stringify({ chat: 'spam' }));
  const [ca, cb] = await Promise.all([gotA, gotB]);
  assert.deepEqual(cb, ca); assert.equal(cb.n, 'Šaňob'); assert.equal(cb.id, id);
  assert.equal(cb.t, ('Ahoj <b>mesto</b> ' + 'x'.repeat(300)).slice(0, 160));
  const late = chatOf(b); await new Promise((r) => setTimeout(r, 750)); a.send(JSON.stringify({ chat: 'druhá' }));
  assert.equal((await late).t, 'druhá');
  a.send(JSON.stringify({ n: 'Adam', look: 12, w: 'fist', punch: -0.85, p: [1, 2, 3], v: { t: 'car', r: 'sedan', q: [0, 0, 0, 1], m: 0, c: 3 } }));
  let players = await next((p) => p.length > 0);
  assert.equal(players[0].presence.n, 'Šaňob');
  assert.equal(players[0].presence.look, 12);
  assert.equal(players[0].presence.punch, -0.85);
  assert.deepEqual(players[0].presence.p, [1, 2, 3]);
  assert.equal(players[0].presence.v.r, 'sedan');
  await new Promise((r) => setTimeout(r, 65));
  a.send(JSON.stringify({ n: 'Adam', look: 99, p: [4, 5, 6], w: 'knife', punch: 0.6 }));
  players = await next((p) => p[0]?.presence.p[0] === 4);
  assert.equal(players[0].presence.look, 0);
  assert.equal(players[0].presence.punch, 0.6); // bodnutie nožom vidia aj ostatní
  for (const [i, type] of ['jet', 'attack', 'heli', 'heli'].entries()) {
    await new Promise((r) => setTimeout(r, 65));
    const q = [0, 0, 0, 1], p = [10 + i, 20, 3];
    a.send(JSON.stringify({ n: 'Adam', p, v: { t: type, q, power: 1.6, gear: -1, hook: [0, i === 3 ? -88 : -9, 0], load: { q, r: 'sedan', c: 2 } } }));
    players = await next((pl) => pl[0]?.presence.p[0] === p[0]);
    const v = players[0].presence.v;
    assert.equal(v.t, type); assert.equal(v.power, 1); assert.equal(v.gear, 0);
    assert.equal(v.load?.r, i === 2 ? 'sedan' : undefined);
    assert.deepEqual(v.hook, i === 2 ? [0, -9, 0] : undefined);
  }
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const events=[];
  b.on('message', raw => { const m=JSON.parse(raw); if(!m.players)events.push(m); });
  await wait(100);
  a.send(JSON.stringify({w:'rifle',p:[0,0,0]}));
  b.send(JSON.stringify({p:[0,0,10]}));
  await wait(150);
  a.send(JSON.stringify({shot:{w:'rifle',id:1,origin:[0,.7,0],dir:[0,0,1]}}));
  a.send(JSON.stringify({strike:{to:idB,id:1,w:'rifle',at:[0,.7,10]}}));
  await wait(150);
  assert.equal(events.find(m=>m.wound)?.wound.damage,70);
  // Dva reálne sockety vo workerd. Server posiela doručenie zásahu iba raz.
  const aircraft={t:'attack',q:[0,0,0,1],ride:8,vel:[0,0,0]};
  b.send(JSON.stringify({p:[0,200,-52],v:aircraft}));
  a.send(JSON.stringify({p:[0,200,0],v:{...aircraft,t:'jet'}}));
  await wait(180);
  const fire={op:'fire',id:2,kind:'rocket',at:[0,200,0],vel:[0,0,-520],ride:8};
  const impactReport={op:'end',id:2,age:.1,at:[0,200,-52],to:idB,ride:8};
  for(const ord of [fire,impactReport,impactReport])a.send(JSON.stringify({ord}));
  await wait(180);
  assert.deepEqual(events.filter(m=>m.ord?.id===2).map(m=>m.ord.op),['fire','end']);
  assert.deepEqual(events.filter(m=>m.wound?.ride===8).map(m=>m.wound.damage),[200]);
  const car={t:'car',q:[0,0,0,1],ride:9,vel:[0,0,0]};
  b.send(JSON.stringify({p:[0,0,10],v:car}));
  a.send(JSON.stringify({p:[0,0,3],v:{...car,vel:[0,0,40]}}));
  await wait(200);
  a.send(JSON.stringify({p:[0,0,7],v:{...car,vel:[0,0,40]}}));
  await wait(200);
  assert.equal(events.find(m=>m.impact)?.impact.blast,true);
  a.close(); await once(a, 'close');
  await next((p) => p.length === 0);

  // kniha návštev: bez hesla a so zlým heslom zamknutá, so správnym ukáže, kto kedy prišiel a odišiel
  const book = (pass) => fetch(origin + '/hraci', pass == null ? {} : { headers: { Authorization: 'Basic ' + Buffer.from('admin:' + pass).toString('base64') } });
  const locked = await book();
  assert.equal(locked.status, 401); assert.match(locked.headers.get('www-authenticate') || '', /Basic/);
  assert.equal((await book('zle')).status, 401);
  const visits = await book('tajne-heslo');
  assert.equal(visits.status, 200);
  const page = await visits.text();
  assert.match(page, /Kto bol na serveri/);
  assert.match(page, /<td>šaňob2<\/td><td>[^<]+<\/td><td>práve hrá<\/td>/); // b je ešte pripojený
  assert.match(page, /<td>Šaňob<\/td><td>[^<]+<\/td><td>\d/); // a odišiel – má čas odchodu
  assert.match(page, /<td>Seat0<\/td>/);
  assert.doesNotMatch(page, /<b>\u200b|Šaňo<b>/); // prezývky sú očistené a escapované

  // Jeden klient pauzuje a odpovedá, druhý prestal úplne komunikovať.
  let replies = 0;
  b.on('message', data => {
    if (JSON.parse(data).ping) { b.send('pong'); replies++; }
  });
  const [silent, , reused] = await joinRoom(nameA);
  assert.equal(reused, nameA);
  silent.send(JSON.stringify({ p: [4, 5, 6] }));
  const [code] = await once(silent, 'close');
  assert.equal(code, 4000);
  assert.ok(replies >= 2);
  assert.equal(b.readyState, WebSocket.OPEN);
  const [again, , available] = await joinRoom(nameA);
  assert.equal(available, nameA);
  again.close();

  // hlasový chat: pozvánka, prijatie, signalizácia len v hovore, veľké SDP, odpojenie ukončí hovor
  const vcOf = (ws, pred) => new Promise((res) => { const on = (d) => { const m = JSON.parse(d); if (m.vc && pred(m.vc)) { ws.off('message', on); res(m.vc); } }; ws.on('message', on); });
  const [v1, id1] = await joinRoom('Hlas1'), [v2, id2] = await joinRoom('Hlas2'), [v3, id3] = await joinRoom('Cudzi');
  const inv = vcOf(v2, (m) => m.a === 'invite');
  v1.send(JSON.stringify({ vc: { a: 'invite', to: id2 } }));
  const got = await inv; assert.equal(got.n, 'Hlas1'); assert.equal(got.exp, 30000);
  const c1 = vcOf(v1, (m) => m.a === 'call'), c2 = vcOf(v2, (m) => m.a === 'call');
  v2.send(JSON.stringify({ vc: { a: 'accept', id: got.id } }));
  const [call1, call2] = await Promise.all([c1, c2]);
  assert.equal(call1.id, call2.id); assert.deepEqual(call1.m.map((m) => m.n).sort(), ['Hlas1', 'Hlas2']);
  const big = 'a=x'.repeat(2500);   // SDP nad 4 kB musí prejsť
  const sig = vcOf(v2, (m) => m.a === 'sig');
  let leaked = false; v3.on('message', (d) => { if (JSON.parse(d).vc?.a === 'sig') leaked = true; });
  v1.send(JSON.stringify({ vc: { a: 'sig', to: id3, d: { sdp: 'tajné' } } }));
  v1.send(JSON.stringify({ vc: { a: 'sig', to: id2, d: { sdp: big } } }));
  assert.equal((await sig).d.sdp, big); assert.equal((await sig).from, id1);
  const end = vcOf(v2, (m) => m.a === 'call' && m.id === null);
  v1.close();
  await end; assert.equal(leaked, false);
  v2.close(); v3.close();
});
