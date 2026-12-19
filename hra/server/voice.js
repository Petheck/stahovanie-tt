// =====================================================================
//  Súkromné hlasové hovory (WebRTC) – pozvánky, členstvo a signalizácia.
//  Hlas ide priamo medzi prehliadačmi členov hovoru (P2P, kodek Opus); server
//  ho nikdy nevidí ani neukladá. Server len pustí do hovoru pozvaných hráčov a
//  preposiela signalizačné správy (SDP, ICE) výhradne medzi členmi toho istého hovoru.
//  Používa ho Cloudflare Worker (Durable Object) aj lokálny Node server.
//
//  Klient → server  {vc:{a:'invite',to}} {vc:{a:'accept',id}} {vc:{a:'decline',id}}
//                   {vc:{a:'leave'}} {vc:{a:'sig',to,d}}
//  Server → klient  {vc:{a:'invite',id,from,n,exp}}      pozvánka (vyprší po 30 s)
//                   {vc:{a:'gone',id,why}}                pozvánka už neplatí (expired/cancelled/accepted/declined/full)
//                   {vc:{a:'sent',id,to,n}}               pozvánka odoslaná
//                   {vc:{a:'answer',id,to,n,ok,why}}      odpoveď pozvaného
//                   {vc:{a:'call',id,m:[{id,n}]}}         členovia hovoru (id null = nie si v hovore)
//                   {vc:{a:'sig',from,d}}                 signalizácia od člena hovoru
//                   {vc:{a:'err',t}}                      chyba v slovenčine
// =====================================================================
export const VOICE_MAX = 8;          // najviac hráčov v jednom hovore
export const INVITE_MS = 30000;      // platnosť pozvánky
const RATE_N = 5, RATE_MS = 15000;   // najviac 5 pozvánok za 15 s od jedného hráča
const COOL_MS = 20000;               // po odmietnutí ten istý hráč nemôže pozvať toho istého 20 s
const PENDING_TO = 3;                // najviac 3 čakajúce pozvánky pre jedného hráča
const SIG_MAX = 12000;               // najväčšia signalizačná správa (SDP)
const ID = /^[\w-]{1,64}$/;

export class Voice {
  calls = new Map();    // id hovoru -> Set(id hráča)
  callOf = new Map();   // id hráča -> id hovoru
  invites = new Map();  // id pozvánky -> {id, from, to, exp}
  limits = new Map();   // id hráča -> {sent:[čas], cool: Map(cieľ -> do)}
  seq = 0;

  // send(idHráča, správa) pošle správu online hráčovi, nameOf(idHráča) vráti meno alebo nič (offline)
  constructor(send, nameOf) { this.send = send; this.nameOf = nameOf; }

  out(to, vc) { this.send(to, { vc }); }
  err(to, t) { this.out(to, { a: 'err', t }); }
  members(call) { return [...this.calls.get(call) || []].map((id) => ({ id, n: this.nameOf(id) || 'Hráč' })); }
  broadcast(call) { const m = this.members(call); for (const { id } of m) this.out(id, { a: 'call', id: call, m }); }
  newId(p) { return p + (++this.seq).toString(36) + Math.random().toString(36).slice(2, 10); }

  // vracia true, ak správu spracoval hlasový chat
  message(from, d, now = Date.now()) {
    if (!d || typeof d !== 'object' || typeof d.a !== 'string') return true;
    if (d.a === 'invite') this.invite(from, d.to, now);
    else if (d.a === 'accept') this.accept(from, d.id, now);
    else if (d.a === 'decline') this.decline(from, d.id, now);
    else if (d.a === 'leave') this.leave(from);
    else if (d.a === 'sig') this.signal(from, d.to, d.d);
    return true;
  }

  invite(from, to, now) {
    if (typeof to !== 'string' || !ID.test(to) || to === from) return;
    const name = this.nameOf(to);
    if (!name) return this.err(from, 'Hráč už nie je online.');
    const mine = this.callOf.get(from);
    if (mine && mine === this.callOf.get(to)) return this.err(from, name + ' už je v tvojom hovore.');
    if (mine && this.calls.get(mine).size >= VOICE_MAX) return this.err(from, 'Hovor je plný (najviac ' + VOICE_MAX + ' hráčov).');
    const lim = this.limits.get(from) || { sent: [], cool: new Map() };
    this.limits.set(from, lim);
    lim.sent = lim.sent.filter((t) => now - t < RATE_MS);
    if ((lim.cool.get(to) || 0) > now) return this.err(from, name + ' pozvánku nedávno odmietol. Skús to o chvíľu.');
    let waiting = 0;
    for (const inv of this.invites.values()) {
      if (inv.to !== to) continue;
      if (inv.from === from) return this.err(from, 'Pozvánka pre ' + name + ' už čaká na odpoveď.');
      waiting++;
    }
    if (lim.sent.length >= RATE_N) return this.err(from, 'Posielaš priveľa pozvánok. Počkaj chvíľu.');
    if (waiting >= PENDING_TO) return this.err(from, name + ' má priveľa čakajúcich pozvánok.');
    lim.sent.push(now);
    const inv = { id: this.newId('i'), from, to, exp: now + INVITE_MS };
    this.invites.set(inv.id, inv);
    this.out(to, { a: 'invite', id: inv.id, from, n: this.nameOf(from) || 'Hráč', exp: INVITE_MS });
    this.out(from, { a: 'sent', id: inv.id, to, n: name });
  }

  accept(by, id, now) {
    const inv = this.invites.get(id);
    if (!inv || inv.to !== by) return this.out(by, { a: 'gone', id, why: 'expired' });
    this.invites.delete(id);
    if (inv.exp <= now || !this.nameOf(inv.from)) {
      this.out(by, { a: 'gone', id, why: 'expired' });
      return;
    }
    let call = this.callOf.get(inv.from);
    if (call && call === this.callOf.get(by)) return this.out(by, { a: 'gone', id, why: 'accepted' });
    if (call && this.calls.get(call).size >= VOICE_MAX) {
      this.out(by, { a: 'gone', id, why: 'full' });
      this.out(inv.from, { a: 'answer', id, to: by, n: this.nameOf(by) || 'Hráč', ok: false, why: 'full' });
      return;
    }
    // každý hráč môže byť len v jednom hovore: prijatím opustí predchádzajúci
    if (this.callOf.has(by)) this.leave(by);
    if (!call) { call = this.newId('c'); this.calls.set(call, new Set([inv.from])); this.callOf.set(inv.from, call); }
    this.calls.get(call).add(by); this.callOf.set(by, call);
    this.out(inv.from, { a: 'answer', id, to: by, n: this.nameOf(by) || 'Hráč', ok: true });
    this.broadcast(call);
  }

  decline(by, id, now) {
    const inv = this.invites.get(id);
    if (!inv || inv.to !== by) return;
    this.invites.delete(id);
    const lim = this.limits.get(inv.from); if (lim) lim.cool.set(by, now + COOL_MS);
    this.out(inv.from, { a: 'answer', id, to: by, n: this.nameOf(by) || 'Hráč', ok: false, why: 'declined' });
  }

  // odchod z hovoru (aj pri odpojení); posledný hráč v hovore ho ukončí
  leave(peer) {
    const call = this.callOf.get(peer);
    if (call) {
      this.callOf.delete(peer);
      const set = this.calls.get(call); set.delete(peer);
      this.out(peer, { a: 'call', id: null, m: [] });
      if (set.size <= 1) {
        for (const id of set) { this.callOf.delete(id); this.out(id, { a: 'call', id: null, m: [] }); }
        this.calls.delete(call);
      } else this.broadcast(call);
    }
  }

  // hráč opustil hru: hovor, jeho pozvánky aj limity
  drop(peer) {
    this.leave(peer);
    for (const inv of [...this.invites.values()]) {
      if (inv.from === peer) { this.invites.delete(inv.id); this.out(inv.to, { a: 'gone', id: inv.id, why: 'cancelled' }); }
      else if (inv.to === peer) { this.invites.delete(inv.id); this.out(inv.from, { a: 'answer', id: inv.id, to: peer, n: 'Hráč', ok: false, why: 'offline' }); }
    }
    this.limits.delete(peer);
  }

  // SDP a ICE len medzi členmi toho istého hovoru – nikto iný hlas nedostane
  signal(from, to, d) {
    const call = this.callOf.get(from);
    if (!call || typeof to !== 'string' || this.callOf.get(to) !== call || to === from) return;
    if (!d || typeof d !== 'object') return;
    let size = 0; try { size = JSON.stringify(d).length; } catch { return; }
    if (size > SIG_MAX) return;
    this.out(to, { a: 'sig', from, d });
  }

  // vypršané pozvánky
  tick(now = Date.now()) {
    for (const inv of [...this.invites.values()]) {
      if (inv.exp > now) continue;
      this.invites.delete(inv.id);
      this.out(inv.to, { a: 'gone', id: inv.id, why: 'expired' });
      this.out(inv.from, { a: 'answer', id: inv.id, to: inv.to, n: this.nameOf(inv.to) || 'Hráč', ok: false, why: 'expired' });
    }
  }
}
