// =====================================================================
//  ZVUKY ZO SÚBOROV (hra/zvuky/*.mp3) – výstrely, výbuch, raketa, náraz, motory auta a tanku
//  Súbory dodal používateľ; spracované v hra/zvuky (mono, orezané ticho, zjednotená hlasitosť, slučky motorov).
//  Ak sa súbor nenačíta (napr. otvorenie cez file://), zahrá sa pôvodný syntetický zvuk z 01_core.js.
// =====================================================================
const SOUND_FILES = {
  puska: 'zvuky/puska.mp3', pistol: 'zvuky/pistol.mp3', gulomet: 'zvuky/gulomet.mp3', kanon: 'zvuky/kanon.mp3',
  raketa: 'zvuky/raketa.mp3', vybuch: 'zvuky/vybuch.mp3', naraz: 'zvuky/naraz.mp3',
  motor_auto: 'zvuky/motor_auto.wav', motor_tank: 'zvuky/motor_tank.wav',
};
// výstrel podľa druhu zbrane: [súbor, hlasitosť, rýchlosť prehrávania, referenčná vzdialenosť, dosah]
const SHOT_SAMPLE = {
  rifle: ['puska', 0.9, 1, 10, 1100], pistol: ['pistol', 0.75, 1, 10, 900], mg: ['gulomet', 0.85, 1.05, 12, 1300],
  heavy: ['gulomet', 1.0, 0.78, 16, 1600], cannon: ['kanon', 1.6, 1, 40, 2500],
};
{
  const AP = AudioManager.prototype;
  const _init = AP.init;
  AP.init = function (volume) {
    const first = !this.ctx;
    _init.call(this, volume);
    if (first && this.ctx) this.loadSamples();
  };
  AP.loadSamples = function () {
    this.samples = {}; this.sampleLead = {};
    for (const [k, url] of Object.entries(SOUND_FILES)) {
      fetch(url).then((r) => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); })
        .then((b) => this.ctx.decodeAudioData(b))
        .then((buf) => {
          // ticho na začiatku (oneskorenie kódovača MP3) sa preskočí, aby výstrel zaznel okamžite
          const d = buf.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < 0.003) i++;
          this.sampleLead[k] = Math.max(0, i - 40) / buf.sampleRate; this.samples[k] = buf;
        })
        .catch(() => { /* ostane syntetický zvuk */ });
    }
  };
  // jednorazový zvuk zo súboru v priestore; vráti false, ak súbor nie je načítaný (volajúci použije syntézu)
  AP.playSample = function (name, pos, vol, rate, ref, max, delay = 0) {
    const buf = this.samples && this.samples[name];
    if (!this.ctx || !buf) return false;
    if (this.voices > 48) return true; // príliš veľa hlasov – zvuk sa vynechá, nie nahradí syntézou
    const sp = this.spatial(pos, ref, max);
    if (!sp || sp.gain < 0.004) return true;
    const ctx = this.ctx, t = ctx.currentTime + delay, lead = this.sampleLead[name] || 0;
    const life = delay + (buf.duration - lead) / rate;
    const ch = this._chain(sp, life);
    const s = ch.add(ctx.createBufferSource()); s.buffer = buf;
    s.playbackRate.value = rate * (0.96 + Math.random() * 0.08); // jemná odchýlka, aby dávka neznela strojovo
    const g = ch.add(ctx.createGain()); g.gain.value = vol;
    s.connect(g); g.connect(ch.input); s.start(t, lead);
    return true;
  };
  const _shot = AP.shot;
  AP.shot = function (pos, kind = 'rifle') {
    const m = SHOT_SAMPLE[kind] || SHOT_SAMPLE.rifle;
    if (this.playSample(m[0], pos, m[1], m[2], m[3], m[4])) return;
    _shot.call(this, pos, kind);
  };
  const _explosion = AP.explosion;
  AP.explosion = function (pos, size = 1) {
    // zvuk prichádza so zdržaním podľa vzdialenosti (rýchlosť zvuku); väčší výbuch je hlbší
    const delay = this.ctx ? Math.min(3, this.listenerPos.distanceTo(pos) / 343) : 0;
    if (this.playSample('vybuch', pos, Math.min(2.2, 1.1 * size), 1 / (0.9 + 0.1 * size), 60 * size, 4000, delay)) return;
    _explosion.call(this, pos, size);
  };
  // odpálenie rakety (predtým syntetický „whoosh“)
  AP.launch = function (pos, dur = 1.6, vol = 1) {
    if (this.playSample('raketa', pos, vol, 1, 15, 1500)) return;
    this.whoosh(pos, dur, vol);
  };
  // náraz vozidla; strength ~ 1 pri hranici poškodenia, viac pri tvrdšom náraze
  AP.crash = function (pos, strength = 1) {
    if (this.playSample('naraz', pos, clamp(0.35 + 0.4 * strength, 0.3, 1.4), 1.05 - 0.08 * clamp(strength, 0, 2), 8, 400)) return;
    this.impact(pos, true);
  };
  // motory auta a tanku: slučka zo súboru, otáčky = rýchlosť prehrávania
  const _create = AP.createEngine;
  AP.createEngine = function (kind) {
    const name = kind === 'car' ? 'motor_auto' : kind === 'tank' ? 'motor_tank' : null;
    const buf = name && this.samples && this.samples[name];
    if (!buf) return _create.call(this, kind);
    const ctx = this.ctx;
    const out = ctx.createGain(); out.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4000;
    const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 2500; tone.Q.value = 0.7;
    let pan = null;
    if (ctx.createStereoPanner) { pan = ctx.createStereoPanner(); lp.connect(out); out.connect(pan); pan.connect(this.master); }
    else { lp.connect(out); out.connect(this.master); }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const lead = this.sampleLead[name] || 0; src.loopStart = 0; src.loopEnd = buf.duration;
    const sg = ctx.createGain(); sg.gain.value = 0.9;
    src.connect(tone); tone.connect(sg); sg.connect(lp); src.start(0, lead + Math.random() * (buf.duration - lead));
    const v = { kind, out, lp, pan, nodes: [src], params: { src, tone, sg }, sample: true };
    if (kind === 'tank') { // rinčanie pásov (syntéza) navrch nahrávky motora
      const tn = this._noiseLoop(this.noise);
      const tf = ctx.createBiquadFilter(); tf.type = 'bandpass'; tf.frequency.value = 2200; tf.Q.value = 2;
      const tg = ctx.createGain(); tg.gain.value = 0;
      tn.connect(tf); tf.connect(tg); tg.connect(lp);
      v.nodes.push(tn); Object.assign(v.params, { tf, tg });
    }
    return v;
  };
  const _update = AP.updateEngine;
  AP.updateEngine = function (v, pos, rpm, load, extra = 0, gainMul = 1) {
    if (!v || !v.sample || !this.ctx) return _update.call(this, v, pos, rpm, load, extra, gainMul);
    const t = this.ctx.currentTime, p = v.params;
    const sp = this.spatial(pos, v.kind === 'tank' ? 16 : 14, 1200);
    const g = sp ? sp.gain : 0;
    v.out.gain.setTargetAtTime(g * gainMul * (0.55 + 0.45 * load + 0.25 * rpm), t, 0.08);
    if (sp) { v.lp.frequency.setTargetAtTime(Math.max(250, sp.cutoff), t, 0.1); if (v.pan) v.pan.pan.setTargetAtTime(sp.pan, t, 0.05); }
    // nahrávka je zo stredných otáčok: voľnobeh ~0,6×, maximum ~1,6× (tank 0,75×–1,35×)
    const rate = v.kind === 'tank' ? 0.75 + rpm * 0.6 : 0.6 + rpm * 1.0;
    p.src.playbackRate.setTargetAtTime(rate, t, 0.06);
    p.tone.frequency.setTargetAtTime(900 + load * 2600 + rpm * 1500, t, 0.08); // bez plynu tlmenejší zvuk
    if (p.tg) p.tg.gain.setTargetAtTime(clamp(extra / 10, 0, 1) * 0.22, t, 0.1);
  };
}
