// Hlasový chat: pozvánky, hovory a signalizácia (bez prehliadača).
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { Voice, VOICE_MAX, INVITE_MS } from './voice.js';

function room(names) {
  const inbox = new Map(), online = new Map(names.map((n) => [n, n.toUpperCase()]));
  const v = new Voice((id, m) => { if (online.has(id)) (inbox.get(id) || inbox.set(id, []).get(id)).push(m.vc); }, (id) => online.get(id));
  const take = (id) => { const l = inbox.get(id) || []; inbox.set(id, []); return l; };
  const last = (id, a) => take(id).filter((m) => m.a === a).pop();
  return { v, take, last, online };
}
const inviteId = (r, to) => r.take(to).find((m) => m.a === 'invite')?.id;

test('pozvanie, prijatie, skupinový hovor a pozývanie ďalším členom', () => {
  const r = room(['a', 'b', 'c', 'd']), t = 1000;
  r.v.message('a', { a: 'invite', to: 'b' }, t);
  assert.equal(r.last('a', 'sent').n, 'B');
  const id = inviteId(r, 'b');
  r.v.message('b', { a: 'accept', id }, t + 10);
  const call = r.last('b', 'call');
  assert.deepEqual(call.m.map((m) => m.id).sort(), ['a', 'b']);
  assert.equal(r.last('a', 'call').id, call.id);
  // člen (nie zakladateľ) pozve ďalšieho
  r.v.message('b', { a: 'invite', to: 'c' }, t + 20);
  r.v.message('c', { a: 'accept', id: inviteId(r, 'c') }, t + 30);
  assert.deepEqual(r.last('a', 'call').m.map((m) => m.n).sort(), ['A', 'B', 'C']);
  // člena hovoru nemožno pozvať znova
  r.v.message('a', { a: 'invite', to: 'c' }, t + 40);
  assert.match(r.last('a', 'err').t, /už je v tvojom hovore/);
});

test('odmietnutie, ochrana proti spamu a vypršanie po 30 s', () => {
  const r = room(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']), t = 5000;
  r.v.message('a', { a: 'invite', to: 'b' }, t);
  const id = inviteId(r, 'b');
  r.v.message('a', { a: 'invite', to: 'b' }, t + 1);
  assert.match(r.last('a', 'err').t, /už čaká/);
  r.v.message('b', { a: 'decline', id }, t + 2);
  assert.deepEqual(r.last('a', 'answer'), { a: 'answer', id, to: 'b', n: 'B', ok: false, why: 'declined' });
  r.v.message('a', { a: 'invite', to: 'b' }, t + 3);
  assert.match(r.last('a', 'err').t, /nedávno odmietol/);
  // limit 5 pozvánok za 15 s
  for (const to of ['c', 'd', 'e', 'f']) r.v.message('a', { a: 'invite', to }, t + 4);
  r.take('a');
  r.v.message('a', { a: 'invite', to: 'g' }, t + 5);
  assert.match(r.last('a', 'err').t, /priveľa pozvánok/);
  // vypršanie
  const late = inviteId(r, 'c');
  r.v.tick(t + 4 + INVITE_MS - 1); assert.equal(r.last('c', 'gone'), undefined);
  r.v.tick(t + 4 + INVITE_MS);
  assert.equal(r.last('c', 'gone').why, 'expired');
  assert.equal(r.take('a').filter((m) => m.a === 'answer' && m.why === 'expired').length, 4);
  r.v.message('c', { a: 'accept', id: late }, t + INVITE_MS + 10);
  assert.equal(r.last('c', 'gone').why, 'expired');
  assert.equal(r.v.callOf.size, 0);
});

test('najviac 8 hráčov, jeden hovor na hráča, odchod zakladateľa a koniec pri poslednom', () => {
  const names = 'abcdefghij'.split(''), r = room(names); let t = 0;
  for (const to of names.slice(1, 8)) {
    r.v.message('a', { a: 'invite', to }, (t += 4000));
    r.v.message(to, { a: 'accept', id: inviteId(r, to) }, (t += 1));
  }
  const call = r.v.callOf.get('a');
  assert.equal(r.v.calls.get(call).size, VOICE_MAX);
  r.v.message('a', { a: 'invite', to: 'i' }, (t += 4000));
  assert.match(r.last('a', 'err').t, /plný/);
  // i pozve j do iného hovoru, potom b prijme pozvánku od i -> b opustí prvý hovor
  r.v.message('i', { a: 'invite', to: 'j' }, (t += 1)); r.v.message('j', { a: 'accept', id: inviteId(r, 'j') }, (t += 1));
  r.v.message('i', { a: 'invite', to: 'b' }, (t += 1)); r.v.message('b', { a: 'accept', id: inviteId(r, 'b') }, (t += 1));
  assert.equal(r.v.calls.get(call).size, 7);
  assert.notEqual(r.v.callOf.get('b'), call);
  assert.equal([...r.v.callOf.values()].filter((c) => c === r.v.callOf.get('b')).length, 3);
  // zakladateľ odíde, hovor pokračuje
  r.v.message('a', { a: 'leave' }, (t += 1));
  assert.equal(r.last('a', 'call').id, null);
  assert.equal(r.last('c', 'call').m.length, 6);
  // odpojenie (zatvorený prehliadač) a koniec pri poslednom hráčovi
  for (const p of ['c', 'd', 'e', 'f', 'g']) { r.online.delete(p); r.v.drop(p); }
  assert.equal(r.last('h', 'call').id, null);
  assert.equal(r.v.callOf.has('h'), false);
});

test('signalizácia len medzi členmi toho istého hovoru', () => {
  const r = room(['a', 'b', 'x']);
  r.v.message('a', { a: 'invite', to: 'b' }, 1); r.v.message('b', { a: 'accept', id: inviteId(r, 'b') }, 2); r.take('a'); r.take('b');
  r.v.message('a', { a: 'sig', to: 'b', d: { sdp: { type: 'offer', sdp: 'v=0' } } });
  assert.deepEqual(r.last('b', 'sig'), { a: 'sig', from: 'a', d: { sdp: { type: 'offer', sdp: 'v=0' } } });
  r.v.message('a', { a: 'sig', to: 'x', d: { ice: {} } });
  r.v.message('x', { a: 'sig', to: 'a', d: { ice: {} } });
  assert.equal(r.take('x').length, 0); assert.equal(r.take('a').length, 0);
  r.v.message('a', { a: 'sig', to: 'b', d: { sdp: 'x'.repeat(20000) } });
  assert.equal(r.take('b').length, 0);
  // pozvánka odpojeného hráča sa zruší
  r.v.message('x', { a: 'invite', to: 'a' }, 10); const id = inviteId(r, 'a');
  r.online.delete('x'); r.v.drop('x');
  assert.deepEqual(r.last('a', 'gone'), { a: 'gone', id, why: 'cancelled' });
});

test('Node server: pozvánka, hovor, signalizácia a odpojenie cez WebSocket', { timeout: 20000 }, async (t) => {
  const { spawn } = await import('node:child_process');
  const { once } = await import('node:events');
  const { WebSocket } = await import('ws');
  const origin = 'http://127.0.0.1:18127';
  const child = spawn(process.execPath, ['server.js'], { cwd: import.meta.dirname, env: { ...process.env, PORT: '18127', ORIGIN: origin, DB_FILE: ':memory:' } });
  t.after(() => child.kill());
  await once(child.stdout, 'data');
  const cfg = JSON.parse(decodeURIComponent((await (await fetch(origin)).text()).match(/name="city-room" content="([^"]+)"/)[1]));
  assert.deepEqual(cfg.ice, [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }]);
  const join = async (n) => {
    const ws = new WebSocket(origin.replace('http', 'ws') + '/room', { origin }); t.after(() => ws.terminate());
    const [hello] = await once(ws, 'message'); const id = JSON.parse(hello).id;
    ws.send(JSON.stringify({ n, p: [0, 1, 0] }));
    return [ws, id];
  };
  const vcOf = (ws, a) => new Promise((res) => { const on = (d) => { const m = JSON.parse(d); if (m.vc?.a === a) { ws.off('message', on); res(m.vc); } }; ws.on('message', on); });
  const [w1, id1] = await join('Uno'), [w2, id2] = await join('Duo');
  await new Promise((r) => setTimeout(r, 150));
  const inv = vcOf(w2, 'invite'); w1.send(JSON.stringify({ vc: { a: 'invite', to: id2 } }));
  const got = await inv; assert.equal(got.n, 'Uno');
  const c1 = vcOf(w1, 'call'); w2.send(JSON.stringify({ vc: { a: 'accept', id: got.id } }));
  assert.deepEqual((await c1).m.map((m) => m.n).sort(), ['Duo', 'Uno']);
  const sig = vcOf(w2, 'sig'); w1.send(JSON.stringify({ vc: { a: 'sig', to: id2, d: { sdp: { type: 'offer', sdp: 'v'.repeat(6000) } } } }));
  assert.equal((await sig).from, id1);
  const end = vcOf(w2, 'call'); w1.close();
  assert.equal((await end).id, null);
});
