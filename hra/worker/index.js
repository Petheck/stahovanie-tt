// =====================================================================
//  PIEŠČANY na Cloudflare Workers (bezplatný plán)
//
//  Worker:  stránka hry s údajmi prihláseného hráča (meta city-room),
//           ostatné súbory (tex/) servíruje Cloudflare priamo z priečinka hra/.
//  Mesto:   jeden Durable Object pre celý svet – účty a relácie v jeho SQLite,
//           spoločná miestnosť cez WebSocket (/room), ukladanie postupu (/save).
//
//  Protokol a kontroly vstupov sú rovnaké ako v hra/server/server.js (Node),
//  hra sa preto nemení. Rozdiely: až 100 hráčov naraz a každý dostáva len
//  hráčov vo svojom okolí (najviac 60 najbližších do 900 m).
// =====================================================================
import { DurableObject } from 'cloudflare:workers';

const SESSION_MS = 7 * 24 * 3600 * 1000;
const ROOM_MAX = 100;           // spojení naraz
const VIEW_M = 900;             // dosah rozosielania polôh
const VIEW_MAX = 60;            // najviac hráčov v jednej správe
const TICK_MS = 80;             // rozosielanie stavu (12,5×/s ako na Node serveri)
const PBKDF2_ITER = 25000;      // ~5 ms CPU, zmestí sa do limitu bezplatného plánu

const ACCOUNT_HTML = `<!doctype html><html lang="sk"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pieščany · Účet</title>
<style>
body{background:radial-gradient(ellipse at top,#234455,#0a1220);min-height:100vh;display:grid;place-items:center;margin:0;color:#e8faff;font:16px/1.5 system-ui}
main{width:min(85vw,360px)}input,button{box-sizing:border-box;font:inherit;width:100%;margin:5px 0 15px;padding:12px;border:1px solid #ffffff36;border-radius:12px;background:#ffffff0a;color:inherit}
button{cursor:pointer}button:first-of-type{background:#96efcf;color:#142942;font-weight:bold}a,small{color:#96efcf}small{letter-spacing:.18em}
</style><main><small>PIEŠČANY　 /　 CITY</small><h1>Tvoj účet</h1>
<p>Prihlás sa a hraj s ostatnými. Vzhľad a posledné miesto sa uložia k účtu.</p>
<form method="post" action="/login">
<label>Meno (3 až 16 znakov bez diakritiky)<input required name="name" autocomplete="username" pattern="[a-zA-Z0-9_\\-]{3,16}"></label>
<label>Heslo (aspoň 10 znakov)<input required type="password" minlength="10" maxlength="128" name="pass" autocomplete="current-password"></label>
<button>Prihlásiť sa</button><button formaction="/register">Vytvoriť nový účet</button></form>
<a href="/">Späť do hry</a></main></html>`;

const SECURITY = { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' };
const reply = (status, body = '', type = 'text/plain; charset=utf-8', extra = {}) =>
  new Response(body, { status, headers: { ...SECURITY, 'Content-Type': type, ...extra } });

// ---------------------------------------------------------------- Worker
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), path = url.pathname;
    const mesto = env.MESTO.get(env.MESTO.idFromName('mesto'));
    if (path === '/room' || request.method === 'POST') return mesto.fetch(request);
    if (request.method === 'GET' && (path === '/' || path === '/index.html')) {
      const cfg = await (await mesto.fetch(new Request(url.origin + '/_config', { headers: { cookie: request.headers.get('cookie') || '' } }))).text();
      const page = await env.ASSETS.fetch(new Request(url.origin + '/'));
      if (!page.ok || !page.body) return page;
      // Stránka má ~13 MB: upraví sa len prvý kúsok (značka za <head>), zvyšok prejde bez spracovania,
      // aby sa požiadavka zmestila do limitu CPU bezplatného plánu.
      const tag = new TextEncoder().encode('<meta name="city-room" content="' + encodeURIComponent(cfg) + '">');
      const reader = page.body.getReader(), { value: first } = await reader.read();
      const head = new TextEncoder().encode('<head>'), at = indexOf(first || new Uint8Array(), head);
      const { readable, writable } = new IdentityTransformStream();
      const writer = writable.getWriter();
      const done = (async () => {
        if (first) {
          if (at < 0) await writer.write(first);
          else { await writer.write(first.subarray(0, at + head.length)); await writer.write(tag); await writer.write(first.subarray(at + head.length)); }
        }
        writer.releaseLock(); reader.releaseLock();
        await page.body.pipeTo(writable);
      })();
      ctx.waitUntil(done);
      const headers = new Headers({ ...SECURITY, 'Content-Type': 'text/html; charset=utf-8' });
      return new Response(readable, { status: 200, headers });
    }
    if (request.method === 'GET' && path === '/ucet') return reply(200, ACCOUNT_HTML, 'text/html; charset=utf-8');
    return env.ASSETS.fetch(request);
  },
};
function indexOf(hay, needle) {
  outer: for (let i = 0; i + needle.length <= hay.length; i++) { for (let k = 0; k < needle.length; k++) if (hay[i + k] !== needle[k]) continue outer; return i; }
  return -1;
}

// ---------------------------------------------------------------- pomocné funkcie
const vector = (v, n) => Array.isArray(v) && v.length === n && v.every((x) => Number.isFinite(x) && Math.abs(x) < 100000);
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const randomHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
async function passHash(pass, saltHex) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
  const salt = new Uint8Array(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITER }, key, 256));
}
function sameHex(a, b) {
  if (typeof a !== 'string' || a.length !== b.length) return false;
  const ea = new TextEncoder().encode(a), eb = new TextEncoder().encode(b);
  return crypto.subtle.timingSafeEqual ? crypto.subtle.timingSafeEqual(ea, eb) : ea.every((x, i) => x === eb[i]);
}
const sessionOf = (request) => request.headers.get('cookie')?.match(/(?:^|; *)pn=([a-f0-9]{64})\b/)?.[1] || '';

// stav hráča – rovnaká kontrola ako na Node serveri (hra/server/server.js)
function state(s) {
  if (!vector(s?.p, 3)) return null;
  const v = s.v;
  const car = (c) => ({ t: 'car', r: c.r === 'sedan' ? 'sedan' : 'jeep', c: Math.abs(c.c | 0) % 20,
    m: c.r === 'sedan' && Number.isInteger(c.m) && c.m >= 0 && c.m < 9 ? c.m : undefined, q: c.q });
  const unit = (x) => Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0;
  let vehicle = null;
  if (vector(v?.q, 4)) {
    if (v.t === 'car') vehicle = car(v);
    else if (['jet', 'heli', 'attack'].includes(v.t)) {
      vehicle = { t: v.t, q: v.q, power: unit(v.power), gear: unit(v.gear) };
      if (v.t === 'heli' && vector(v.hook, 3) && Math.hypot(...v.hook) <= 26) {
        vehicle.hook = v.hook;
        if (vector(v.load?.q, 4)) vehicle.load = car(v.load);
      }
    }
  }
  const w = ['rifle', 'pistol', 'knife', 'vodka', 'torch', 'fist'].includes(s.w) ? s.w : 'fist';
  const punch = w === 'fist' && Number.isFinite(s.punch) ? Math.max(-1, Math.min(1, s.punch)) : 0;
  return { p: s.p, w, punch, look: Number.isInteger(s.look) && s.look >= 0 && s.look < 14 ? s.look : 0,
    n: String(s.n || '').replace(/[<>\x00-\x1f]/g, '').slice(0, 16), o: s.o | 0,
    s: Number.isFinite(s.s) ? Math.max(0, Math.min(500, s.s)) : 0, y: Number.isFinite(s.y) ? s.y : 0,
    dd: s.dd ? 1 : 0, hp: Math.max(0, Math.min(100, s.hp | 0)), v: vehicle };
}

// ---------------------------------------------------------------- Durable Object: celé mesto
export class Mesto extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS players(name TEXT PRIMARY KEY, salt TEXT, hash TEXT, progress TEXT);
      CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, name TEXT, expiry INTEGER)`);
    this.attempts = new Map();     // IP -> {count, until}
    this.live = new Map();         // WebSocket -> {id, name, last, current, json}
    this.timer = null;
    // po prebudení z hibernácie obnov zoznam spojení (stav polohy pošle klient do sekundy znova)
    for (const ws of ctx.getWebSockets()) { const a = ws.deserializeAttachment() || {}; this.live.set(ws, { id: a.id, name: a.name, last: 0, current: null, json: '' }); }
  }
  user(request) {
    const id = sessionOf(request); if (!id) return null;
    const row = this.sql.exec('SELECT players.name AS name, progress FROM players JOIN sessions USING(name) WHERE id=? AND expiry>?', id, Date.now()).toArray()[0];
    return row || null;
  }
  async fetch(request) {
    const url = new URL(request.url), path = url.pathname;
    try {
      if (path === '/_config') {
        const u = this.user(request);
        return new Response(JSON.stringify({ user: u?.name || '', save: u?.progress ? JSON.parse(u.progress) : null }));
      }
      if (path === '/room') return this.join(request, url);
      if (request.method !== 'POST' || request.headers.get('Origin') !== url.origin) return reply(403);
      const body = await request.text(); if (body.length > 2048) return reply(413);
      if (path === '/save') return this.save(request, body);
      if (path === '/logout') return this.redirect(request, url, '', null, null);
      if (!['/login', '/register', '/enter'].includes(path)) return reply(404);
      return await this.account(request, url, path, body);
    } catch { return reply(400); }
  }
  save(request, body) {
    const u = this.user(request); if (!u) return reply(401);
    const { wallet, done, job, step, garage, look, place, owner } = JSON.parse(body);
    if (owner !== undefined && owner !== u.name) return reply(409);
    if (look !== undefined && (!Number.isInteger(look) || look < 0 || look >= 14)) return reply(400);
    if (place !== undefined && !vector(place, 3)) return reply(400);
    if (![wallet, done, step].every((n) => Number.isSafeInteger(n) && n >= 0) || step > 3 || (job !== undefined && (typeof job !== 'string' || job.length > 50))) return reply(400);
    if (garage && (![1, 3].includes(garage.index) || !Number.isInteger(garage.color) || garage.color < 0 || garage.color > 0xffffff)) return reply(400);
    this.sql.exec('UPDATE players SET progress=? WHERE name=?', JSON.stringify({ wallet, done, job, step, look, place, garage: garage ? { index: garage.index, color: garage.color } : undefined }), u.name);
    return new Response(null, { status: 204, headers: SECURITY });
  }
  redirect(request, url, token, name, player) {
    this.sql.exec('DELETE FROM sessions WHERE id=? OR expiry<=?', sessionOf(request), Date.now());
    const cookie = 'pn=' + token + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + (token ? SESSION_MS / 1000 : 0) + (url.protocol === 'https:' ? '; Secure' : '');
    const path = url.pathname;
    if (path === '/enter' || (path === '/logout' && request.headers.get('Accept') === 'application/json'))
      return reply(200, JSON.stringify(token ? { user: name, created: !player, save: player?.progress ? JSON.parse(player.progress) : null } : {}), 'application/json', { 'Set-Cookie': cookie });
    return new Response(null, { status: 303, headers: { ...SECURITY, Location: '/', 'Set-Cookie': cookie } });
  }
  async account(request, url, path, body) {
    const ip = request.headers.get('CF-Connecting-IP') || 'local', now = Date.now();
    const lim = this.attempts.get(ip);
    if (!lim || lim.until < now) this.attempts.set(ip, { count: 0, until: now + 60000 });
    if (++this.attempts.get(ip).count > 15) return reply(429, 'Skús to znova o minútu.');
    if (this.attempts.size > 5000) for (const [k, a] of this.attempts) if (a.until < now) this.attempts.delete(k);
    const form = new URLSearchParams(body);
    const name = (form.get('name') || '').trim().toLowerCase(), pass = form.get('pass') || '';
    if (!/^[a-z0-9_-]{3,16}$/.test(name) || pass.length < 10 || pass.length > 128) return reply(400, 'Skontroluj meno a heslo.');
    const player = this.sql.exec('SELECT hash, salt, progress FROM players WHERE name=?', name).toArray()[0];
    const salt = player?.salt || randomHex(16);
    const digest = await passHash(pass, salt);
    if (path === '/register' || (path === '/enter' && !player)) {
      if (player) return reply(409, 'Meno je už obsadené.');
      this.sql.exec('INSERT INTO players(name, salt, hash) VALUES(?, ?, ?)', name, salt, digest);
    } else if (!player || !sameHex(player.hash, digest)) return reply(401, 'Nesprávne meno alebo heslo.');
    const token = randomHex(32);
    this.sql.exec('INSERT INTO sessions VALUES(?, ?, ?)', token, name, now + SESSION_MS);
    return this.redirect(request, url, token, name, player || null);
  }
  // ------------------------------------------------ miestnosť
  join(request, url) {
    if (request.headers.get('Upgrade') !== 'websocket') return reply(426);
    if (request.headers.get('Origin') !== url.origin || this.live.size >= ROOM_MAX) return reply(403);
    const name = this.user(request)?.name;
    const pair = new WebSocketPair(), [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    const id = crypto.randomUUID();
    server.serializeAttachment({ id, name });
    this.live.set(server, { id, name, last: 0, current: null, json: '' });
    server.send(JSON.stringify({ id }));
    this.startTimer();
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, msg) {
    const p = this.live.get(ws) || (() => { const a = ws.deserializeAttachment() || {}; const n = { id: a.id, name: a.name, last: 0, current: null, json: '' }; this.live.set(ws, n); return n; })();
    if (typeof msg !== 'string' || msg.length > 4096) return;
    const now = Date.now(); if (now - p.last < 45) return; p.last = now;
    try {
      p.current = state(JSON.parse(msg));
      if (p.current && p.name) p.current.n = p.name;
      p.json = p.current ? JSON.stringify({ peer: p.id, kind: 'viewer', presence: p.current }) : '';
    } catch { ws.close(1007, 'chybné údaje'); }
    this.startTimer();
  }
  webSocketClose(ws) { this.live.delete(ws); try { ws.close(); } catch {} }
  webSocketError(ws) { this.live.delete(ws); }
  startTimer() {
    if (this.timer) return;
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }
  tick() {
    if (!this.live.size) { clearInterval(this.timer); this.timer = null; return; }
    const all = [];
    for (const p of this.live.values()) if (p.current) all.push(p);
    for (const [ws, me] of this.live) {
      let list = all;
      // len hráči v okolí (pri malom počte vidí každý každého)
      if (all.length > VIEW_MAX && me.current) {
        const [mx, , mz] = me.current.p;
        list = all.map((o) => [o, (o.current.p[0] - mx) ** 2 + (o.current.p[2] - mz) ** 2])
          .filter(([o, d]) => d <= VIEW_M * VIEW_M || o === me).sort((a, b) => a[1] - b[1]).slice(0, VIEW_MAX).map(([o]) => o);
      }
      try { ws.send('{"players":[' + list.map((o) => o.json).join(',') + ']}'); } catch { this.live.delete(ws); }
    }
  }
}
