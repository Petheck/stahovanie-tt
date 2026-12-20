// =====================================================================
//  HLASOVÝ CHAT – súkromné skupinové hovory na pozvánku (ako skupinový hovor na Discorde)
//  Hlas: WebRTC priamo medzi prehliadačmi členov hovoru (úplné prepojenie, najviac 8 hráčov),
//  kodek Opus mono s DTX (pri tichu takmer nič neposiela), najviac 24 kb/s na spojenie.
//  Signalizácia ide cez existujúci WebSocket mesta (hra/server/voice.js) a len medzi členmi hovoru.
//  Nič sa nenahráva ani neukladá. Mikrofón sa zapne až po povolení v prehliadači.
//  Hovor beží nezávisle od hry: vzdialenosť, vozidlo, teleport, smrť ani pauza ho neprerušia.
// =====================================================================
const VC = {
  call: null, members: [], peers: new Map(), invites: new Map(), pending: new Map(), meters: new Map(),
  stream: null, micOn: true, micDenied: false, ctx: null, timer: null, talk: new Set(), box: null,
};
window.__vc = VC;
const VC_MAX = 8, VC_KBPS = 24;
const VC_ICE = () => (Array.isArray(CITY_HOST?.ice) && CITY_HOST.ice.length ? CITY_HOST.ice : [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }]);
const vcSend = (o) => MP.room?.vc?.(o);
const vcOk = () => !!(CITY_HOST && MP.room?.vc && MP.me && window.RTCPeerConnection);
const vcName = (id) => VC.members.find((m) => m.id === id)?.n || MP.peers.get(id)?.nick || 'Hráč';
const vcMsg = (t, s = 3) => { try { game.hud.message(t, s); } catch {} };
// hlasitosť a stlmenie si pamätá prehliadač podľa mena hráča
const vcPrefs = (() => { try { return JSON.parse(localStorage.getItem('piescany-hlas')) || {}; } catch { return {}; } })();
const vcPref = (id) => vcPrefs[vcName(id)] || { vol: 1, mute: false };
function vcMix(p) {
  if (!p.audio) return;
  const s = game.settings;
  p.audio.volume = s.volume * s.voiceVolume * clamp(p.vol, 0, 1);
  p.audio.muted = p.mute;
}
function vcSavePref(id, p) { vcPrefs[vcName(id)] = { vol: p.vol, mute: p.mute }; try { localStorage.setItem('piescany-hlas', JSON.stringify(vcPrefs)); } catch {} }

// ---------------------------------------------------------------- zvuk
function vcCtx() {
  if (!VC.ctx) { try { VC.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (VC.ctx.state === 'suspended') VC.ctx.resume().catch(() => {});
  return VC.ctx;
}
async function vcMic() {
  if (VC.stream || VC.micDenied) return VC.stream;
  if (!navigator.mediaDevices?.getUserMedia) { VC.micDenied = true; return null; }
  try {
    VC.stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  } catch {
    VC.micDenied = true; vcMsg('Mikrofón nie je povolený – v hovore budeš len počúvať.', 4); vcRefresh(); return null;
  }
  if (!VC.call) { vcStopMic(); return null; } // medzitým hovor skončil
  VC.stream.getAudioTracks()[0].enabled = VC.micOn;
  for (const p of VC.peers.values()) vcTrack(p);
  vcMeter('me', VC.stream); vcRefresh();
  return VC.stream;
}
function vcStopMic() {
  vcUnmeter('me');
  if (VC.stream) for (const t of VC.stream.getTracks()) t.stop();
  VC.stream = null; VC.micDenied = false;
}
// úroveň hlasu (kto práve rozpráva), 8× za sekundu mimo herného cyklu: vlastný mikrofón malým analyzátorom,
// ostatní z úrovne prijatých paketov WebRTC (getSynchronizationSources – bez ďalšieho spracovania zvuku)
function vcMeter(id, stream) {
  const c = vcCtx(); if (!c) return;
  vcUnmeter(id);
  try {
    const src = c.createMediaStreamSource(stream), an = c.createAnalyser(); an.fftSize = 256; src.connect(an);
    VC.meters.set(id, { src, an, buf: new Uint8Array(an.fftSize), until: 0 });
  } catch {}
  vcTimer();
}
function vcTimer() { if (!VC.timer) VC.timer = setInterval(vcLevels, 125); }
function vcUnmeter(id) { const m = VC.meters.get(id); if (m) { try { m.src.disconnect(); } catch {} VC.meters.delete(id); } VC.talk.delete(id); }
function vcLevels() {
  if (!VC.call && !VC.meters.size) { clearInterval(VC.timer); VC.timer = null; VC.talk.clear(); return; }
  const now = performance.now(), before = [...VC.talk].join();
  for (const p of VC.peers.values()) {
    let lvl = 0;
    try { const src = (p.tr?.receiver || p.pc.getReceivers()[0])?.getSynchronizationSources?.()[0]; if (src && (Math.abs(now - src.timestamp) < 500 || Math.abs(Date.now() - src.timestamp) < 500)) lvl = src.audioLevel || 0; } catch {}
    if (lvl > 0.02) p.until = now + 350;
    if ((p.until || 0) > now) VC.talk.add(p.id); else VC.talk.delete(p.id);
  }
  for (const [id, m] of VC.meters) {
    m.an.getByteTimeDomainData(m.buf);
    let sum = 0; for (let i = 0; i < m.buf.length; i += 2) { const v = m.buf[i] - 128; sum += v * v; }
    const live = id === 'me' ? VC.micOn : true;
    if (live && Math.sqrt(sum / (m.buf.length / 2)) > 3.2) m.until = now + 350;
    if (m.until > now) VC.talk.add(id); else VC.talk.delete(id);
  }
  if ([...VC.talk].join() !== before) vcTalkUi();
}

// ---------------------------------------------------------------- WebRTC (spojenie s každým členom)
function vcOpus(sdp) {
  const m = sdp.match(/a=rtpmap:(\d+) opus\/48000/i); if (!m) return sdp;
  return sdp.replace(new RegExp('a=fmtp:' + m[1] + ' ([^\\r\\n]*)'), (l, prm) => 'a=fmtp:' + m[1] + ' ' + prm.split(';')
    .filter((x) => x && !/^(usedtx|stereo|sprop-stereo|maxaveragebitrate)=/.test(x)).concat(['usedtx=1', 'stereo=0', 'maxaveragebitrate=' + VC_KBPS * 1000]).join(';'));
}
function vcPeer(id) {
  let p = VC.peers.get(id); if (p) return p;
  const pc = new RTCPeerConnection({ iceServers: VC_ICE(), bundlePolicy: 'max-bundle', rtcpMuxPolicy: 'require' });
  p = { id, pc, tr: null, audio: null, ice: [], state: 'pripája sa', ...vcPref(id) };
  VC.peers.set(id, p);
  pc.onicecandidate = (e) => { if (e.candidate) vcSend({ a: 'sig', to: id, d: { ice: e.candidate.toJSON() } }); };
  pc.ontrack = (e) => vcPlay(p, e.streams[0] || new MediaStream([e.track]));
  pc.onconnectionstatechange = () => {
    const s = pc.connectionState;
    p.state = { connected: 'spojený', failed: 'nespojený', disconnected: 'výpadok' }[s] || 'pripája sa';
    if (s === 'connected') vcBitrate(p);
    if (s === 'failed' && MP.me < id && !p.restarted) { p.restarted = true; vcOffer(p, true); }
    vcRefresh();
  };
  // ponuku vytvára hráč s menším id – obe strany tak nikdy neposielajú ponuku naraz
  if (MP.me < id) {
    p.tr = pc.addTransceiver('audio', { direction: 'sendrecv' });
    try { const opus = RTCRtpReceiver.getCapabilities('audio').codecs.filter((c) => /opus/i.test(c.mimeType)); if (opus.length) p.tr.setCodecPreferences(opus); } catch {}
    vcTrack(p); vcOffer(p);
  }
  return p;
}
async function vcOffer(p, restart = false) {
  try {
    const o = await p.pc.createOffer(restart ? { iceRestart: true } : undefined);
    await p.pc.setLocalDescription({ type: 'offer', sdp: vcOpus(o.sdp) });
    vcSend({ a: 'sig', to: p.id, d: { sdp: { type: 'offer', sdp: p.pc.localDescription.sdp } } });
  } catch (e) { console.warn('hlas: ponuka', e); }
}
async function vcSignal(from, d) {
  if (!VC.call || !VC.members.some((m) => m.id === from) || !d) return;
  const p = vcPeer(from), pc = p.pc;
  try {
    if (d.sdp && (d.sdp.type === 'offer' || d.sdp.type === 'answer') && typeof d.sdp.sdp === 'string') {
      if (d.sdp.type === 'answer' && pc.signalingState !== 'have-local-offer') return;
      await pc.setRemoteDescription({ type: d.sdp.type, sdp: d.sdp.sdp });
      if (d.sdp.type === 'offer') {
        p.tr = pc.getTransceivers().find((t) => t.receiver.track?.kind === 'audio') || p.tr;
        if (p.tr) p.tr.direction = 'sendrecv';
        vcTrack(p);
        const a = await pc.createAnswer();
        await pc.setLocalDescription({ type: 'answer', sdp: vcOpus(a.sdp) });
        vcSend({ a: 'sig', to: from, d: { sdp: { type: 'answer', sdp: pc.localDescription.sdp } } });
      }
      for (const c of p.ice.splice(0)) await pc.addIceCandidate(c).catch(() => {});
    } else if (d.ice && typeof d.ice === 'object') {
      if (pc.remoteDescription) await pc.addIceCandidate(d.ice).catch(() => {}); else if (p.ice.length < 60) p.ice.push(d.ice);
    }
  } catch (e) { console.warn('hlas: signalizácia', e); }
}
function vcTrack(p) {
  const t = VC.stream?.getAudioTracks()[0] || null;
  if (p.tr && p.tr.sender.track !== t) p.tr.sender.replaceTrack(t).then(() => vcBitrate(p)).catch(() => {});
}
function vcBitrate(p) {
  try { const s = p.tr?.sender, prm = s?.getParameters(); if (prm?.encodings?.length) { prm.encodings[0].maxBitrate = VC_KBPS * 1000; s.setParameters(prm).catch(() => {}); } } catch {}
}
function vcPlay(p, stream) {
  if (!VC.box) { VC.box = document.createElement('div'); VC.box.hidden = true; document.body.appendChild(VC.box); }
  if (!p.audio) { p.audio = document.createElement('audio'); p.audio.autoplay = true; VC.box.appendChild(p.audio); }
  p.audio.srcObject = stream; vcMix(p);
  p.audio.play().catch(() => {});
  vcTimer();
}
function vcClose(id) {
  const p = VC.peers.get(id); if (!p) return;
  VC.peers.delete(id); vcUnmeter(id);
  try { p.pc.close(); } catch {}
  if (p.audio) { p.audio.srcObject = null; p.audio.remove(); }
}
function vcHangup() {
  for (const id of [...VC.peers.keys()]) vcClose(id);
  vcStopMic(); VC.talk.clear();
}

// ---------------------------------------------------------------- správy zo servera
function voiceMessage(m) {
  if (!m || typeof m.a !== 'string') return;
  if (m.a === 'call') return vcOnCall(m.id, Array.isArray(m.m) ? m.m : []);
  if (m.a === 'sig') return vcSignal(m.from, m.d);
  if (m.a === 'invite') {
    VC.invites.set(m.id, { id: m.id, from: m.from, n: MP_SAFE(m.n) || 'Hráč', until: performance.now() + (+m.exp || 30000) });
    try { game.audio.ui(660, .12, 'sine', .1); setTimeout(() => game.audio.ui(880, .14, 'sine', .1), 140); } catch {}
  } else if (m.a === 'gone') {
    const inv = VC.invites.get(m.id); VC.invites.delete(m.id);
    if (inv && m.why === 'full') vcMsg('Hovor je už plný.', 3);
    if (inv && m.why === 'cancelled') vcMsg(inv.n + ' zrušil pozvánku (odišiel z hry).', 3);
  } else if (m.a === 'sent') {
    VC.pending.set(m.to, { id: m.id, until: performance.now() + 30000 });
    vcMsg('Pozvánka pre ' + escHtml(MP_SAFE(m.n)) + ' odoslaná', 2.5);
  } else if (m.a === 'answer') {
    VC.pending.delete(m.to);
    const n = escHtml(MP_SAFE(m.n) || 'Hráč');
    if (!m.ok) vcMsg({ declined: n + ' odmietol pozvánku', expired: 'Pozvánka pre ' + n + ' vypršala', full: 'Hovor je plný', offline: n + ' odišiel z hry' }[m.why] || n + ' pozvánku neprijal', 3);
  } else if (m.a === 'err') vcMsg(escHtml(String(m.t || '').slice(0, 120)), 3.5);
  vcRefresh();
}
function vcOnCall(id, m) {
  const was = VC.call, before = new Map(VC.members.map((x) => [x.id, x.n]));
  VC.call = id || null;
  VC.members = id ? m.map((x) => ({ id: String(x.id), n: MP_SAFE(x.n) || 'Hráč' })).slice(0, VC_MAX) : [];
  if (!VC.call) {
    vcHangup();
    if (was) { vcMsg('Hlasový hovor skončil', 2.5); try { game.audio.ui(392, .16, 'sine', .08); } catch {} }
  } else {
    const ids = new Set(VC.members.map((x) => x.id));
    for (const pid of [...VC.peers.keys()]) if (!ids.has(pid)) vcClose(pid);
    for (const x of VC.members) if (x.id !== MP.me) { VC.pending.delete(x.id); vcPeer(x.id); }
    if (!was) { vcMsg('Si v hlasovom hovore · <b>Z</b> mikrofón', 3); try { game.audio.ui(784, .14, 'sine', .09); } catch {} vcMic(); }
    else {
      for (const x of VC.members) if (!before.has(x.id) && x.id !== MP.me) vcMsg(escHtml(x.n) + ' sa pripojil do hovoru', 2.5);
      for (const [bid, n] of before) if (!ids.has(bid)) vcMsg(escHtml(n) + ' opustil hovor', 2.5);
    }
  }
  vcRefresh();
}
// spojenie so serverom spadlo: server hráča z hovoru vyradil, po obnovení je mimo hovoru
function voiceReset() { VC.invites.clear(); VC.pending.clear(); if (VC.call) vcOnCall(null, []); vcRefresh(); }

// ---------------------------------------------------------------- akcie hráča
function vcInvite(id) { if (!vcOk()) return; vcCtx(); if (!VC.call) vcMic().then(() => { if (!VC.call) vcStopMic(); }); vcSend({ a: 'invite', to: id }); }
function vcAccept(id) { if (!VC.invites.has(id)) return; vcCtx(); VC.invites.delete(id); vcSend({ a: 'accept', id }); vcRefresh(); }
function vcDecline(id) { if (!VC.invites.has(id)) return; VC.invites.delete(id); vcSend({ a: 'decline', id }); vcRefresh(); }
function vcLeave() { if (!VC.call) return; vcSend({ a: 'leave' }); }
function vcToggleMic() {
  if (!VC.call) return;
  VC.micOn = !VC.micOn;
  const t = VC.stream?.getAudioTracks()[0]; if (t) t.enabled = VC.micOn;
  if (VC.micOn && !VC.stream) { VC.micDenied = false; vcMic(); }
  vcMsg(VC.micOn ? 'Mikrofón zapnutý' : 'Mikrofón vypnutý', 1.5);
  vcRefresh();
}
function vcSetPeer(id, change) {
  const p = VC.peers.get(id); if (!p) return;
  Object.assign(p, change);
  vcMix(p);
  vcSavePref(id, p);
}

// ---------------------------------------------------------------- rozhranie: HUD ikonka, pozvánka, mobil
function vcEls() {
  if (!VC.hud) {
    VC.hud = document.createElement('div'); VC.hud.id = 'vcHud'; VC.hud.hidden = true; document.getElementById('hud').appendChild(VC.hud);
    VC.toast = document.createElement('div'); VC.toast.id = 'vcToast'; VC.toast.hidden = true; VC.toast.setAttribute('role', 'alert'); document.body.appendChild(VC.toast);
    VC.toast.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.vc === 'acc') vcAccept(b.dataset.id); else vcDecline(b.dataset.id); });
  }
  return VC;
}
function vcTalkUi() {
  for (const el of document.querySelectorAll('[data-vc-talk]')) el.classList.toggle('talk', VC.talk.has(el.dataset.vcTalk === MP.me ? 'me' : el.dataset.vcTalk));
  if (VC.hud) VC.hud.classList.toggle('talk', [...VC.talk].some((id) => id !== 'me'));
}
function vcRefresh() {
  const E = vcEls(), now = performance.now();
  for (const [id, inv] of VC.invites) if (inv.until <= now) VC.invites.delete(id);
  for (const [id, p] of VC.pending) if (p.until <= now) VC.pending.delete(id);
  // ikonka aktívneho hovoru
  E.hud.hidden = !VC.call;
  if (VC.call) E.hud.innerHTML = '<span class="ic">' + (VC.micOn && VC.stream ? '🎙' : '🔇') + '</span>' + VC.members.length + '<small>' + (VC.micOn && VC.stream ? 'Z' : 'Z · stlmený') + '</small>';
  E.hud.classList.toggle('off', !(VC.micOn && VC.stream));
  // pozvánka
  const inv = [...VC.invites.values()].pop();
  E.toast.hidden = !inv;
  if (inv) {
    const left = Math.max(1, Math.ceil((inv.until - now) / 1000)), locked = game?.input?.locked;
    E.toast.innerHTML = '<span class="ic">🎙</span><div><b>' + escHtml(inv.n) + '</b> ťa pozýva do hlasového hovoru<small>' + vcLeft(inv.until, left) + ' s · <b>U</b> prijať · <b>O</b> odmietnuť' + (locked ? '' : ' · mikrofón sa zapne až po tvojom povolení') + '</small></div>'
      + '<button data-vc="acc" data-id="' + escHtml(inv.id) + '">Prijať · U</button><button data-vc="dec" data-id="' + escHtml(inv.id) + '">Odmietnuť · O</button>';
  }
  if ((VC.invites.size || VC.pending.size) && !VC.tick) VC.tick = setInterval(vcCountdown, 1000);
  // mobil: prekreslí sa len pri zmene stavu, posúvanie obrazovky ostane
  const ph = game?.phone;
  if (ph && game.overlay === 'phone' && !ph.el.classList.contains('hidden') && !VC.dragging && (ph.section === 'voice' || ph.section === 'home')) {
    vcRerender(ph);
  }
  vcTalkUi();
}
function vcRerender(ph) {
  const scr = ph.el.querySelector('.scr'), top = scr ? scr.scrollTop : ph.el.scrollTop;
  ph.render(ph.section);
  const scr2 = ph.el.querySelector('.scr'); if (scr2) scr2.scrollTop = top; else ph.el.scrollTop = top;
}
const vcLeft = (until, s) => '<span data-vc-until="' + Math.round(until) + '">' + s + '</span>';
// odpočet pozvánok: len prepíše čísla; keď niečo vyprší, prekreslí sa celé rozhranie
function vcCountdown() {
  const now = performance.now();
  if ([...VC.invites.values(), ...VC.pending.values()].some((x) => x.until <= now)) return vcRefresh();
  if (!VC.invites.size && !VC.pending.size) { clearInterval(VC.tick); VC.tick = 0; return; }
  for (const el of document.querySelectorAll('[data-vc-until]')) el.textContent = Math.max(1, Math.ceil((+el.dataset.vcUntil - now) / 1000));
}
function vcPhoneHtml() {
  const row = (key, title, detail = '', disabled = false, cls = '') => '<button data-action="' + key + '"' + (cls ? ' class="' + cls + '"' : '') + (disabled ? ' disabled' : '') + '>' + title + '<b>' + detail + '</b></button>';
  let h = '<h2>Voice chat</h2>';
  if (!vcOk()) return h + '<p>Hlasový chat funguje len pri hre cez herný server (napr. piescany.com) a v prehliadači s podporou WebRTC.</p>';
  const now = performance.now();
  h += '<p>' + (VC.call ? 'V hovore · ' + VC.members.length + ' / ' + VC_MAX : 'Nie si v hovore. Pozvi hráča a hovor sa vytvorí, keď prijme.') + '</p>';
  for (const inv of VC.invites.values()) {
    h += '<div class="vcInv"><span>🎙 <b>' + escHtml(inv.n) + '</b> ťa pozýva · ' + vcLeft(inv.until, Math.max(1, Math.ceil((inv.until - now) / 1000))) + ' s</span>'
      + '<div>' + row('vc:acc:' + inv.id, 'Prijať · U', '', false, 'vcYes') + row('vc:dec:' + inv.id, 'Odmietnuť · O', '', false, 'vcNo') + '</div></div>';
  }
  if (VC.call) {
    const mic = VC.micOn && VC.stream;
    h += row('vc:mic', 'Mikrofón', (VC.stream ? (mic ? 'zapnutý' : 'vypnutý') : VC.micDenied ? 'nepovolený' : 'čaká na povolenie') + ' · Z', false, mic ? '' : 'vcMuted');
    h += row('vc:leave', 'Opustiť hovor', '✕', false, 'vcNo');
    h += '<h3>V hovore</h3>';
    for (const m of VC.members) {
      const me = m.id === MP.me, p = VC.peers.get(m.id);
      h += '<div class="vcRow" data-vc-talk="' + escHtml(m.id) + '"><span class="vcDot"></span><span>' + escHtml(m.n) + (me ? ' (ty)' : '') + '<small>' + (me ? (mic ? 'mikrofón zapnutý' : 'mikrofón vypnutý') : p ? p.state : 'pripája sa') + '</small></span>';
      if (!me && p) h += row('vc:mute:' + m.id, p.mute ? 'Zapnúť' : 'Stlmiť', '', false, p.mute ? 'vcMuted' : '')
        + '<label>Hlasitosť<input type="range" min="0" max="100" step="5" value="' + Math.round(p.vol * 100) + '" data-vc-vol="' + escHtml(m.id) + '" aria-label="Hlasitosť ' + escHtml(m.n) + '"></label>';
      h += '</div>';
    }
  }
  const inCall = new Set(VC.members.map((m) => m.id)), others = [...MP.peers.values()].filter((r) => !inCall.has(r.peer)).sort((a, b) => a.nick.localeCompare(b.nick, 'sk'));
  h += '<h3>Hráči online</h3>';
  if (!others.length) h += '<p>Nikto ďalší nie je online.</p>';
  const full = VC.call && VC.members.length >= VC_MAX;
  for (const r of others) {
    const pend = VC.pending.get(r.peer);
    h += row('vc:inv:' + r.peer, escHtml(r.nick), pend ? 'pozvaný · ' + vcLeft(pend.until, Math.max(1, Math.ceil((pend.until - now) / 1000))) + ' s' : full ? 'hovor je plný' : 'Pozvať', !!pend || full);
  }
  return h + '<p class="vcNote">Hovor je súkromný: hlas ide priamo medzi členmi hovoru (WebRTC, Opus), nič sa nenahráva. Mikrofón sa zapne až po povolení v prehliadači.</p>';
}
// mobil: aplikácia „Voice chat“
{
  const P = CityPhone.prototype, _render = P.render, _choose = P.choose, _open = P.open;
  P.render = function (section = 'home', notice = '') {
    this.section = section;
    if (section !== 'voice') {
      _render.call(this, section, notice);
      if (section === 'home') {
        const map = this.el.querySelector('[data-action="map"]');
        const detail = VC.invites.size ? VC.invites.size + ' pozvánka' : VC.call ? 'v hovore · ' + VC.members.length : '›';
        if (map) map.insertAdjacentHTML('beforebegin', '<button data-action="voice"' + (VC.invites.size ? ' class="vcAlert"' : '') + '>Voice chat<b>' + detail + '</b></button>');
      }
      return;
    }
    this.el.innerHTML = '<header></header>' + vcPhoneHtml() + '<button data-action="home">‹ Späť</button><button class="closePhone" data-action="close">Späť do mesta · P</button>';
    vcTalkUi();
    if (!this.vcBound) {
      this.vcBound = true;
      this.el.addEventListener('input', (e) => { const id = e.target.dataset?.vcVol; if (id) vcSetPeer(id, { vol: Math.max(0, Math.min(1, e.target.value / 100)) }); });
      this.el.addEventListener('pointerdown', (e) => { if (e.target.dataset?.vcVol) VC.dragging = true; });
      window.addEventListener('pointerup', () => { VC.dragging = false; });
    }
  };
  P.choose = function (key) {
    if (key === 'voice') return this.render('voice');
    if (!key.startsWith('vc:')) return _choose.call(this, key);
    const parts = key.split(':'), act = parts[1], id = parts.slice(2).join(':');
    if (act === 'inv') vcInvite(id);
    else if (act === 'acc') vcAccept(id);
    else if (act === 'dec') vcDecline(id);
    else if (act === 'mic') vcToggleMic();
    else if (act === 'leave') vcLeave();
    else if (act === 'mute') { const p = VC.peers.get(id); if (p) vcSetPeer(id, { mute: !p.mute }); }
    vcRerender(this);
  };
  // s čakajúcou pozvánkou sa mobil otvorí rovno v aplikácii Voice chat
  P.open = function () { _open.call(this); if (VC.invites.size) this.render('voice'); };
}
// U / O: prijatie / odmietnutie najnovšej pozvánky klávesom (aj s myšou zamknutou v hre alebo v mobile)
window.addEventListener('keydown', (e) => {
  if ((e.code !== 'KeyU' && e.code !== 'KeyO') || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !VC.invites.size || !game?.started) return;
  if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  if (game.overlay && game.overlay !== 'phone') return;
  const inv = [...VC.invites.values()].pop();
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.code === 'KeyU') vcAccept(inv.id); else { vcDecline(inv.id); vcMsg('Pozvánka od ' + escHtml(inv.n) + ' odmietnutá', 2); }
}, true);
// Z: rýchle stlmenie mikrofónu (v stíhačke ostáva Z na klapky)
window.addEventListener('keydown', (e) => {
  if (e.code !== 'KeyZ' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !VC.call || !game?.started) return;
  if (game.overlay || (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) return;
  if (game.player?.inVehicle?.type === 'jet') return;
  e.preventDefault(); e.stopImmediatePropagation(); vcToggleMic();
}, true);
window.addEventListener('pagehide', () => { vcHangup(); if (VC.ctx) VC.ctx.close().catch(() => {}); });
window.__voiceMessage = voiceMessage; // pre testy
