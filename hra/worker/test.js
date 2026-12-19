// Test Cloudflare verzie lokálne cez `wrangler dev` (workerd): stránka s údajmi hráča,
// súbory hry, účty, ukladanie postupu a spoločná miestnosť (rovnaké prípady ako hra/server/test.js).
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
    '--persist-to', mkdtempSync(join(tmpdir(), 'mesto-')), '--show-interactive-dev-session=false'],
    { cwd: import.meta.dirname, detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } });
  t.after(() => { try { process.kill(-child.pid, 'SIGTERM'); } catch {} });
  let log = '';
  await new Promise((resolve, reject) => {
    const to = setTimeout(() => reject(new Error('wrangler dev sa nespustil:\n' + log)), 90000);
    const on = (d) => { log += d; if (/Ready on/.test(log)) { clearTimeout(to); resolve(); } };
    child.stdout.on('data', on); child.stderr.on('data', on);
  });
}

test('Cloudflare: stránka, súbory, účty, postup a dvaja hráči', { timeout: 180000 }, async (t) => {
  await start(t);
  // súbory hry z hra/ (tex), interné priečinky sa nenahrávajú
  for (const path of ['/tex/plaster_c.jpg', '/tex/basis_transcoder.wasm', '/tex/cracked_concrete.ktx2']) {
    const r = await fetch(origin + path); assert.equal(r.status, 200, path); assert.ok((await r.arrayBuffer()).byteLength > 1024);
  }
  for (const path of ['/worker/index.js', '/server/server.js', '/dev/build.sh', '/AI_PREHLAD.md']) assert.notEqual((await fetch(origin + path)).status, 200, path);
  const config = async (cookie = '') => {
    const html = await (await fetch(origin, { headers: { cookie } })).text();
    assert.match(html, /class CityPhone/);
    return JSON.parse(decodeURIComponent(html.match(/name="city-room" content="([^"]+)"/)[1]));
  };
  assert.deepEqual(await config(), { user: '', save: null });
  const post = (route, body, cookie = '', site = origin) => fetch(origin + route, { method: 'POST', redirect: 'manual', headers: { origin: site, cookie }, body });
  const form = new URLSearchParams({ name: 'PrIoR_42', pass: 'test-play-2026' });
  assert.equal((await post('/register', form, '', 'https://invalid.example')).status, 403);
  const first = await post('/enter', form);
  assert.deepEqual(await first.json(), { created: true, user: 'prior_42', save: null });
  const cookie = first.headers.get('set-cookie').split(';')[0];
  assert.match(first.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  const save = { wallet: 0, done: 0, step: 0, look: 13, place: [200, 150, -0.2] };
  assert.equal((await post('/save', JSON.stringify({ ...save, look: 14 }), cookie)).status, 400);
  assert.equal((await post('/save', JSON.stringify({ ...save, owner: 'other' }), cookie)).status, 409);
  assert.equal((await post('/save', JSON.stringify({ ...save, owner: 'prior_42' }), cookie)).status, 204);
  assert.deepEqual((await config(cookie)).save, save);
  assert.equal((await post('/register', form)).status, 409);
  await post('/logout', '', cookie);
  assert.equal((await post('/save', JSON.stringify(save), cookie)).status, 401);
  assert.equal((await post('/enter', new URLSearchParams({ name: 'prior_42', pass: 'test-wrong-123' }))).status, 401);
  const again = await post('/enter', form);
  assert.deepEqual(await again.json(), { created: false, user: 'prior_42', save });
  const cookie2 = again.headers.get('set-cookie').split(';')[0];

  // miestnosť: cudzí pôvod odmietnutý, dvaja hráči sa vidia, meno z účtu má prednosť
  await assert.rejects(new Promise((res, rej) => { const s = new WebSocket(origin.replace('http', 'ws') + '/room', { origin: 'https://invalid.example' }); s.on('open', res); s.on('error', rej); s.on('unexpected-response', () => rej(new Error('403'))); }));
  const joinRoom = async (cookie = '') => {
    const socket = new WebSocket(origin.replace('http', 'ws') + '/room', { origin, headers: { cookie } });
    t.after(() => socket.terminate());
    const [hello] = await once(socket, 'message');
    return [socket, JSON.parse(hello).id];
  };
  const [a, id] = await joinRoom(cookie2), [b] = await joinRoom();
  const next = async (pred) => { for (;;) { const players = JSON.parse((await once(b, 'message'))[0]).players.filter((p) => p.peer === id); if (pred(players)) return players; } };
  a.send(JSON.stringify({ n: 'Adam', look: 12, w: 'fist', punch: -0.85, p: [1, 2, 3], v: { t: 'car', r: 'sedan', q: [0, 0, 0, 1], m: 0, c: 3 } }));
  let players = await next((p) => p.length > 0);
  assert.equal(players[0].presence.n, 'prior_42');
  assert.equal(players[0].presence.look, 12);
  assert.equal(players[0].presence.punch, -0.85);
  assert.deepEqual(players[0].presence.p, [1, 2, 3]);
  assert.equal(players[0].presence.v.r, 'sedan');
  await new Promise((r) => setTimeout(r, 65));
  a.send(JSON.stringify({ n: 'Adam', look: 99, p: [4, 5, 6] }));
  players = await next((p) => p[0]?.presence.p[0] === 4);
  assert.equal(players[0].presence.look, 0);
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
  a.close(); await once(a, 'close');
  await next((p) => p.length === 0);
});
