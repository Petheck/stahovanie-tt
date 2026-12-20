import { StreetRoom } from '../dev/src/098zz_sport.mjs';
import { Seats } from '../server/seats.js';
import { collisions, combat, recordMotion } from '../server/combat.js';
import { Voice } from '../server/voice.js';
// =====================================================================
//  PIEŠČANY na Cloudflare Workers (bezplatný plán)
//
//  Worker:  stránka hry so značkou meta city-room (hra podľa nej vie, že má
//           spoločnú miestnosť), ostatné súbory (tex/) servíruje Cloudflare
//           priamo z priečinka hra/.
//  Mesto:   jeden Durable Object pre celý svet – spoločná miestnosť cez
//           WebSocket (/room). Bez účtov a hesiel: prezývka platí len pre
//           jedno pripojenie, server ju upraví, ak ju už má iný hráč online.
//           Chat: {chat:"text"} sa rozošle všetkým ako {chat:{id,n,t}}.
//           Hlasový chat: {vc:{…}} – pozvánky a signalizácia WebRTC (hra/server/voice.js).
//
//  Kontroly stavu hráča sú rovnaké ako v hra/server/server.js (Node).
//  Až 100 hráčov naraz, každý dostáva len hráčov vo svojom okolí
//  (najviac 60 najbližších do 900 m).
// =====================================================================
import { DurableObject } from 'cloudflare:workers';

const ROOM_MAX = 100;           // spojení naraz
const VIEW_M = 900;             // dosah rozosielania polôh
const VIEW_MAX = 60;            // najviac hráčov v jednej správe
const TICK_MS = 80;             // rozosielanie stavu (12,5×/s ako na Node serveri)
const PING_MS = 8000, TIMEOUT_MS = 24000;
// Hlasový chat (WebRTC): bezplatné verejné STUN servery. TURN je voliteľný a vypnutý – zapne sa až
// nastavením premenných TURN_URLS (čiarkou oddelené turn:/turns: adresy), TURN_USERNAME a TURN_CREDENTIAL.
const STUN = ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'];
function config(env) {
  const ice = [{ urls: STUN }];
  const turn = String(env?.TURN_URLS || '').split(',').map((s) => s.trim()).filter((s) => /^turns?:/.test(s));
  if (turn.length) ice.push({ urls: turn, username: String(env.TURN_USERNAME || ''), credential: String(env.TURN_CREDENTIAL || '') });
  return encodeURIComponent(JSON.stringify({ room: 1, ice }));
}

const SECURITY = { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' };
const reply = (status, body = '', type = 'text/plain; charset=utf-8', extra = {}) =>
  new Response(body, { status, headers: { ...SECURITY, 'Content-Type': type, ...extra } });

// ---------------------------------------------------------------- Worker
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), path = url.pathname;
    if (path === '/room') return env.MESTO.get(env.MESTO.idFromName('mesto')).fetch(request);
    if (path === '/hraci') return visitorsPage(request, env);
    if (request.method !== 'GET' && request.method !== 'HEAD') return reply(405);
    if (path === '/' || path === '/index.html') {
      const page = await env.ASSETS.fetch(new Request(url.origin + '/'));
      if (!page.ok || !page.body) return page;
      // Stránka má ~13 MB: upraví sa len prvý kúsok (značka za <head>), zvyšok prejde bez spracovania,
      // aby sa požiadavka zmestila do limitu CPU bezplatného plánu.
      const tag = new TextEncoder().encode('<meta name="city-room" content="' + config(env) + '">');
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
    return env.ASSETS.fetch(request);
  },
};
// ---------------------------------------------------------------- Kniha návštev
// Kto a kedy bol na serveri: stránka /hraci, chránená heslom zo sekretu ADMIN_KEY
// (Cloudflare → Workers & Pages → piescany → Settings → Variables and Secrets).
// Prihlásenie oknom prehliadača: meno ľubovoľné, heslo = ADMIN_KEY. Bez nastaveného hesla je stránka zamknutá.
const VISIT_DAYS = 30;            // záznamy staršie ako 30 dní sa mažú
async function visitorsPage(request, env) {
  const key = String(env.ADMIN_KEY || '');
  if (!key) return reply(503, 'Kniha návštev je zamknutá: v Cloudflare nastav sekret ADMIN_KEY (heslo).');
  const auth = request.headers.get('Authorization') || '';
  let pass = '';
  if (auth.startsWith('Basic ')) { try { pass = new TextDecoder().decode(Uint8Array.from(atob(auth.slice(6)), (c) => c.charCodeAt(0))).split(':').slice(1).join(':'); } catch {} }
  if (!(await sameText(pass, key))) return reply(401, 'Treba heslo.', 'text/plain; charset=utf-8', { 'WWW-Authenticate': 'Basic realm="Piescany - hraci", charset="UTF-8"' });
  return env.MESTO.get(env.MESTO.idFromName('mesto')).fetch(new Request(new URL('/hraci', request.url)));
}
// porovnanie hesiel cez odtlačky (rovnako dlhé, bez skratky pri prvom rozdielnom znaku)
async function sameText(a, b) {
  const h = async (x) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(x)));
  const [x, y] = await Promise.all([h(a), h(b)]);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const when = (ms) => new Intl.DateTimeFormat('sk-SK', { timeZone: 'Europe/Bratislava', day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(ms));
function howLong(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  return m < 1 ? 'menej ako minúta' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min';
}
function visitorsHtml(rows, now) {
  const online = rows.filter((r) => r.left == null).length;
  const names = new Set(rows.map((r) => String(r.name).toLowerCase())).size;
  const body = rows.map((r) => `<tr${r.left == null ? ' class="on"' : ''}><td>${esc(r.name)}</td><td>${when(r.joined)}</td><td>${r.left == null ? 'práve hrá' : when(r.left)}</td><td>${howLong((r.left ?? now) - r.joined)}</td></tr>`).join('');
  return `<!DOCTYPE html><html lang="sk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Pieščany – hráči</title>
<style>body{font:15px/1.4 system-ui,sans-serif;margin:24px;background:#111;color:#eee}h1{font-size:22px;margin:0 0 4px}p{color:#aaa;margin:0 0 16px}
table{border-collapse:collapse;width:100%;max-width:900px}th,td{text-align:left;padding:7px 10px;border-bottom:1px solid #2a2a2a}th{color:#999;font-weight:600}tr.on td{color:#8fe39a}</style></head>
<body><h1>Kto bol na serveri</h1><p>Teraz hrá: <b>${online}</b> · rôznych prezývok za ${VISIT_DAYS} dní: <b>${names}</b> · zobrazených návštev: ${rows.length} (najnovšie hore, najviac 1000). Prezývku si každý volí sám.</p>
<table><thead><tr><th>Prezývka</th><th>Prišiel</th><th>Odišiel</th><th>Ako dlho</th></tr></thead><tbody>${body || '<tr><td colspan="4">Zatiaľ nikto.</td></tr>'}</tbody></table></body></html>`;
}

function indexOf(hay, needle) {
  outer: for (let i = 0; i + needle.length <= hay.length; i++) { for (let k = 0; k < needle.length; k++) if (hay[i + k] !== needle[k]) continue outer; return i; }
  return -1;
}

const vector = (v, n) => Array.isArray(v) && v.length === n && v.every((x) => Number.isFinite(x) && Math.abs(x) < 100000);
// prezývka: bez riadiacich a neviditeľných znakov a bez < >, najviac 16 znakov
const cleanText = (s, n) => String(s || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').trim().slice(0, n);
const cleanName = (s) => cleanText(String(s || '').replace(/[<>]/g, ''), 16);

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
    else if (['jet', 'heli', 'attack', 'tank'].includes(v.t)) {
      vehicle = { t: v.t, q: v.q, power: unit(v.power), gear: unit(v.gear) };
      if (v.t === 'heli' && vector(v.hook, 3) && Math.hypot(...v.hook) <= 26) {
        vehicle.hook = v.hook;
        if (vector(v.load?.q, 4)) vehicle.load = car(v.load);
      }
    }
  }
  const w = ['rifle', 'pistol', 'knife', 'vodka', 'torch', 'fist'].includes(s.w) ? s.w : 'fist';
  const punch = (w === 'fist' || w === 'knife') && Number.isFinite(s.punch) ? Math.max(-1, Math.min(1, s.punch)) : 0;
  return { p: s.p, w, punch, look: Number.isInteger(s.look) && s.look >= 0 && s.look < 14 ? s.look : 0,
    n: cleanName(s.n), o: s.o | 0,
    s: Number.isFinite(s.s) ? Math.max(0, Math.min(500, s.s)) : 0, y: Number.isFinite(s.y) ? s.y : 0,
    dd: s.dd ? 1 : 0, hp: Math.max(0, Math.min(100, s.hp | 0)), v: vehicle };
}

// ---------------------------------------------------------------- Durable Object: celé mesto
export class Mesto extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // staršia verzia mala účty s heslami – už sa nepoužívajú, údaje sa zmažú
    ctx.storage.sql.exec('DROP TABLE IF EXISTS players; DROP TABLE IF EXISTS sessions');
    // kniha návštev: jedna riadka na pripojenie (bez IP adries)
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS visits (id TEXT PRIMARY KEY, name TEXT NOT NULL, joined INTEGER NOT NULL, left INTEGER)');
    this.seats = new Seats(); this.street=new StreetRoom();
    // súkromné hlasové hovory: server len pozýva a preposiela signalizáciu medzi členmi hovoru
    const byId = (id) => { for (const [ws, p] of this.live) if (p.id === id) return [ws, p]; return []; };
    this.voice = new Voice((id, m) => { const [ws] = byId(id); if (ws) try { ws.send(JSON.stringify(m)); } catch {} }, (id) => byId(id)[1]?.name);
    this.live = new Map();         // WebSocket -> {id, name, last, current, json}
    this.timer = null;
    // po prebudení z hibernácie obnov zoznam spojení (stav polohy pošle klient do sekundy znova)
    for (const ws of ctx.getWebSockets()) { const a = ws.deserializeAttachment() || {}; this.live.set(ws, { id: a.id, name: a.name, last: 0, seen: Date.now(), ping: 0, current: null, json: '' }); }
    // návštevy, ktoré ostali otvorené (server sa reštartoval bez odhlásenia) – uzavri ich teraz
    const alive = [...this.live.values()].map((p) => p.id);
    for (const { id } of [...ctx.storage.sql.exec('SELECT id FROM visits WHERE left IS NULL')]) if (!alive.includes(id)) this.visitEnd(id);
    if (this.live.size) this.startTimer();
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/room') return this.join(request, url);
    if (url.pathname === '/hraci') {
      const rows = [...this.ctx.storage.sql.exec('SELECT name, joined, left FROM visits ORDER BY joined DESC LIMIT 1000')];
      return reply(200, visitorsHtml(rows, Date.now()), 'text/html; charset=utf-8', { 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' });
    }
    return reply(404);
  }
  // voľná prezývka: ak ju už niekto online má, pridá sa číslo (Jano, Jano2, …)
  freeName(wish) {
    const taken = new Set([...this.live.values()].map((p) => (p.name || '').toLowerCase()));
    let base = cleanName(wish) || 'Hráč' + (1000 + Math.floor(Math.random() * 9000)), name = base;
    for (let k = 2; taken.has(name.toLowerCase()); k++) name = base.slice(0, 16 - String(k).length) + k;
    return name;
  }
  // ------------------------------------------------ miestnosť
  join(request, url) {
    if (request.headers.get('Upgrade') !== 'websocket') return reply(426);
    if (request.headers.get('Origin') !== url.origin || this.live.size >= ROOM_MAX) return reply(403);
    const name = this.freeName(url.searchParams.get('n'));
    const pair = new WebSocketPair(), [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    const id = crypto.randomUUID();
    server.serializeAttachment({ id, name });
    this.live.set(server, { id, name, last: 0, seen: Date.now(), ping: 0, current: null, json: '' });
    this.visitStart(id, name);
    server.send(JSON.stringify({ id, n: name }));
    this.startTimer();
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, msg) {
    const p = this.live.get(ws);
    if (!p) return;
    if (typeof msg !== 'string' || msg.length > (msg.startsWith('{"vc"') ? 16384 : 4096)) return;
    const now = Date.now();
    p.seen = now;
    if (msg === "pong") return;
    let data; try { data = JSON.parse(msg); } catch { ws.close(1007, 'chybné údaje'); return; }
    if (data?.vc) return this.voice.message(p.id, data.vc, now);
    if(data?.sport)return this.street.request(ws,p,data.sport,this.live);
    if(p.cycle!=null && (data?.seat||data?.shot||data?.strike))return;
    if(data?.seat) return this.seats.request(ws,p,data.seat,state,this.live);
    if (combat(ws,p,data,this.live,now)) return;
    // chat: rozošle sa hneď všetkým (aj odosielateľovi), najviac jedna správa za 0,7 s
    if (data && typeof data.chat === 'string') {
      const t = cleanText(data.chat, 160); if (!t || now - (p.lastChat || 0) < 700) return; p.lastChat = now;
      const out = JSON.stringify({ chat: { id: p.id, n: p.name, t } });
      for (const w of this.ctx.getWebSockets()) try { w.send(out); } catch {}
      return;
    }
    if (now - p.last < 45) return; p.last = now;
    const next=state(data);
    if(next)next.n=p.name;
    this.street.update(ws,p,next,data,this.live);
    this.seats.update(p,next,data,recordMotion);
    this.startTimer();
  }
  visitStart(id, name) {
    try {
      const now = Date.now();
      this.ctx.storage.sql.exec('DELETE FROM visits WHERE joined < ?', now - VISIT_DAYS * 86400000);
      this.ctx.storage.sql.exec('INSERT OR IGNORE INTO visits (id, name, joined) VALUES (?, ?, ?)', id, name, now);
    } catch (e) { console.warn('kniha návštev', e); }
  }
  visitEnd(id) {
    try { if (id) this.ctx.storage.sql.exec('UPDATE visits SET left = ? WHERE id = ? AND left IS NULL', Date.now(), id); } catch (e) { console.warn('kniha návštev', e); }
  }
  drop(ws) {
    const peer=this.live.get(ws);
    this.live.delete(ws);
    if(peer)this.visitEnd(peer.id);
    if(peer){this.street.leave(peer,this.live);this.seats.leave(peer,this.live);}
    if(peer)this.voice.drop(peer.id);
  }
  webSocketClose(ws) { this.drop(ws); try { ws.close(); } catch {} }
  webSocketError(ws) { this.drop(ws); }
  startTimer() {
    if (this.timer) return;
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }
  tick() {
    if (!this.live.size) { clearInterval(this.timer); this.timer = null; return; }
    const now = Date.now(), all = [];
    this.voice.tick(now);
    for (const [ws, p] of this.live) {
      if (now - p.seen >= TIMEOUT_MS) {
        this.drop(ws);
        try { ws.close(4000, 'timeout'); } catch {}
      } else if (p.current) all.push(p);
    }
    collisions(this.live,now);
    for (const [ws, me] of this.live) {
      let list = all;
      // len hráči v okolí (pri malom počte vidí každý každého)
      if (all.length > VIEW_MAX && me.current) {
        const [mx, , mz] = me.current.p;
        list = all.map((o) => [o, (o.current.p[0] - mx) ** 2 + (o.current.p[2] - mz) ** 2])
          .filter(([o, d]) => d <= VIEW_M * VIEW_M || o === me).sort((a, b) => a[1] - b[1]).slice(0, VIEW_MAX).map(([o]) => o);
      }
      // Živý hráč v pauze odpovie aj bez zmeny polohy.
      const ping = now - Math.max(me.seen, me.ping) >= PING_MS;
      if (ping) me.ping = now;
      try { ws.send((ping ? '{"ping":true,"players":[' : '{"players":[') + list.map((o) => o.json).join(',') + ']}'); } catch { this.drop(ws); }
    }
  }
}
