import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// =====================================================================
//  KONŠTANTY A POMOCNÉ FUNKCIE
// =====================================================================
// Jediný prepínač simulácie obyvateľov, MHD a zásahov. GPS a semafory ostávajú.
const CITY_AI = false;
const FIXED_DT = 1 / 60;
const MAX_SUBSTEPS = 5;
const ORIGIN_SHIFT_DIST = 2000;
const GRAVITY = 9.82;

// kolízne skupiny
const CG = { GROUND: 1, STATIC: 2, PLAYER: 4, VEHICLE: 8, PROP: 16, NPC: 32 };
const MASK_ALL = CG.GROUND | CG.STATIC | CG.PLAYER | CG.VEHICLE | CG.PROP | CG.NPC;
const MASK_SHOT = CG.GROUND | CG.STATIC | CG.VEHICLE | CG.PROP;
const MASK_WORLD = CG.GROUND | CG.STATIC;

// V01. Príjazd vedie na sever (+x). Ľavé stojiská ležia na strane −z.
const BASE = {minX:-1420,maxX:-180,minZ:-90,maxZ:450};
const RUNWAY = {z:180,x0:-1310,x1:-290,w:45};
const FLIGHT_LINE=[[-1356,274],[-1276,274],[-1196,274],[-1116,274]];
const SERVICE_LINE=[[-976,338],[-854,338]];
const PADS=[[-1356,34],[-1296,34],[-1236,34]];
const ARMOUR=[[-1356,115],[-1356,101],[-1356,87]];
const FREIGHT=[-976,244];
const FIELD_GOALS={
  tanks:{x:ARMOUR[0][0]-12,z:ARMOUR[0][1],label:'Tanky'},
  heli:{x:PADS[0][0]-14,z:PADS[0][1],label:'Vrtuľníky'},
  jet:{x:FLIGHT_LINE[0][0],z:FLIGHT_LINE[0][1]-36,label:'Stíhačky'},
  cargo:{x:FREIGHT[0]-29,z:FREIGHT[1],label:'Nákladná plocha'}
};
const BASE_CEILING = 120; // ochranné pásmo nízkych preletov, m nad rovnou plochou letiska
// Brána na južnej strane herného areálu, oproti rozvetveniu Letiskovej.
const AIRFIELD_NAME = 'VOJENSKÁ ZÁKLADŇA PIEŠČANY';
const GATE_W = { x: BASE.minX, z: RUNWAY.z };
const GATE_RY = -Math.PI / 2; // otočenie zostavy brány (pôvodne navrhnutej pre južný plot)
// a = posun pozdĺž plotu, o = smerom von zo základne → absolútne [x, z]
const gateXY = (a, o) => [GATE_W.x - o, GATE_W.z + a];
const GATE_ABS = { x: GATE_W.x - 60, z: GATE_W.z }; // miesto zrodenia hráča pred bránou
const INNER_X = BASE.minX+38; // vnútorná cesta od brány k hlavnej ceste

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (cur, target, rate, dt) => lerp(cur, target, 1 - Math.exp(-rate * dt));
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const DEG = Math.PI / 180;
const wrapAngle = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const approach = (cur, target, maxDelta) => (cur < target ? Math.min(cur + maxDelta, target) : Math.max(cur - maxDelta, target));

// deterministický generátor (mulberry32) – dekorácie chunkov
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash2(x, z) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

// dočasné vektory (bez alokácií v hlavnej slučke)
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3(), _v5 = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _m1 = new THREE.Matrix4();
const _e1 = new THREE.Euler();
const _c1 = new CANNON.Vec3(), _c2 = new CANNON.Vec3(), _c3 = new CANNON.Vec3(), _c4 = new CANNON.Vec3();
const UP = new THREE.Vector3(0, 1, 0);

const tv = (c, out = new THREE.Vector3()) => out.set(c.x, c.y, c.z);

let game = null; // globálna inštancia hry

// uvoľnenie GPU zdrojov objektu (zdieľané geometrie/materiály sa preskočia)
function disposeObject(root) {
  root.traverse((o) => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    const mats = [o.material, o.userData && o.userData.origMat];
    for (const m of mats) {
      if (m && m.userData && m.userData.own) { if (m.map && m.userData.ownMap) m.map.dispose(); m.dispose(); }
    }
  });
}
// zlúči statické priame potomky skupiny podľa materiálu (menej draw callov)
function mergeChildrenByMaterial(group, castShadow = true) {
  const byMat = new Map();
  const remove = [];
  group.updateMatrix();
  for (const ch of group.children) {
    if (!ch.isMesh || ch.userData.dyn || ch.children.length) continue;
    ch.updateMatrix();
    let g = ch.geometry.index ? ch.geometry.toNonIndexed() : ch.geometry.clone();
    g.applyMatrix4(ch.matrix);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.clearGroups();
    if (!byMat.has(ch.material)) byMat.set(ch.material, []);
    byMat.get(ch.material).push(g);
    remove.push(ch);
  }
  for (const ch of remove) group.remove(ch);
  for (const [mat, list] of byMat) {
    const merged = list.length === 1 ? list[0] : mergeGeometries(list, false);
    const m = new THREE.Mesh(merged, mat);
    m.castShadow = castShadow && !mat.transparent; m.receiveShadow = true;
    group.add(m);
  }
}

// =====================================================================
//  NASTAVENIA
// =====================================================================
class Settings {
  constructor() {
    this.sens = 1; this.invertY = false; this.volume = 0.7; this.mouseFlight = true; this.night = false;
    try { Object.assign(this, JSON.parse(localStorage.getItem('zakladna_kobalt_nastavenia4') || '{}')); } catch (e) { /* poškodené nastavenia ignoruj */ }
    for (const [key, fallback] of [['volume', .7], ['effectsVolume', 1], ['voiceVolume', 1]]) {
      this[key] = Number.isFinite(this[key]) ? clamp(this[key], 0, 1) : fallback;
    }
    // Staré grafické voľby nesmú ovplyvniť ani prvú snímku.
    Object.assign(this, {profile:'balanced', msaa:false, shadows:0, res:1, post:true, autoQ:false});
  }
  save() {
    try {
      localStorage.setItem('zakladna_kobalt_nastavenia4', JSON.stringify({ weather: this.weather, timeH: this.timeH, timeFlow: this.timeFlow, profile: this.profile, msaa: this.msaa, night: this.night, autoQ: this.autoQ, sens: this.sens, invertY: this.invertY, volume: this.volume, effectsVolume: this.effectsVolume, voiceVolume: this.voiceVolume, shadows: this.shadows, mouseFlight: this.mouseFlight, res: this.res, post: this.post }));
    } catch (e) { /* súkromný režim – nevadí */ }
  }
}

// =====================================================================
//  VSTUP (klávesnica + myš + pointer lock)
// =====================================================================
class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.scrollSteps=0;
    let remainder=0,lastWheel=-Infinity;
    document.addEventListener('wheel',e=>{
      if(!this.locked || !this.enabled || !game.started || game.paused || game.mapOpen ||
          game.overlay || game.player.dead || game.wheel?.open || this.down('Tab') || !e.deltaY)return;
      e.preventDefault();
      // Jemné pohyby touchpadu spoj do krokov, klasický zárez reaguje hneď.
      if(e.timeStamp-lastWheel>160 || remainder*e.deltaY<0)remainder=0;
      lastWheel=e.timeStamp;
      if(e.deltaMode || Math.abs(e.deltaY)>=32){
        this.scrollSteps+=Math.sign(e.deltaY);remainder=0;
      }else{
        remainder+=e.deltaY;
        const steps=Math.trunc(remainder/48);
        this.scrollSteps+=steps;remainder-=steps*48;
      }
    },{passive:false});
    this.keys = new Set();
    this.hits = new Set();
    this.mouse = [false, false, false];
    this.mouseHits = [false, false, false];
    this.dx = 0; this.dy = 0;
    this.locked = false;
    this.enabled = true;
    const gameKeys = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab', 'F1', 'F9', 'Digit3', 'Digit4', 'Backquote', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ControlLeft', 'ControlRight', 'ShiftLeft', 'ShiftRight', 'AltLeft']);
    window.addEventListener('keydown', (e) => {
      if (!game.started) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      if (gameKeys.has(e.code) || (e.ctrlKey && this.locked)) e.preventDefault();
      if (!this.keys.has(e.code)) this.hits.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); });
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse = [false, false, false]; });
    document.addEventListener('mousemove', (e) => {
      if (this.locked) { this.dx += e.movementX || 0; this.dy += e.movementY || 0; }
    });
    canvas.addEventListener('mousedown', (e) => {
      if (!this.locked) return;
      e.preventDefault();
      if (!this.mouse[e.button]) this.mouseHits[e.button] = true;
      this.mouse[e.button] = true;
    });
    window.addEventListener('mouseup', (e) => { this.mouse[e.button] = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (!this.locked) { this.scrollSteps=0; remainder=0; this.mouse = [false, false, false]; this.keys.clear(); }
    });
  }
  lock() {
    try {
      const p = this.canvas.requestPointerLock({ unadjustedMovement: true });
      if (p && p.catch) p.catch(() => { try { const q = this.canvas.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch (e) { /* */ } });
    } catch (e) { try { this.canvas.requestPointerLock(); } catch (e2) { /* */ } }
  }
  down(code) { return this.enabled && this.keys.has(code); }
  hit(code) { return this.enabled && this.hits.has(code); }
  btn(i) { return this.enabled && this.locked && this.mouse[i]; }
  btnHit(i) { return this.enabled && this.locked && this.mouseHits[i]; }
  get shift() { return this.down('ShiftLeft') || this.down('ShiftRight'); }
  get ctrl() { return this.down('ControlLeft') || this.down('ControlRight'); } // C otvára chat
  axis(neg, pos) { return (this.down(pos) ? 1 : 0) - (this.down(neg) ? 1 : 0); }
  endFrame() { this.scrollSteps=0; this.hits.clear(); this.mouseHits.fill(false); this.dx = 0; this.dy = 0; }
}

// =====================================================================
//  ZVUK – všetko procedurálne cez Web Audio API
// =====================================================================
class AudioManager {
  constructor() {
    this.ctx = null; this.master = null; this.voices = 0;
    this.listenerPos = new THREE.Vector3(); this.listenerRight = new THREE.Vector3(1, 0, 0);
    this.volume = 0.7; this.effectsVolume = 1;
  }
  init(volume) {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -16; this.comp.knee.value = 12; this.comp.ratio.value = 5;
    this.master = ctx.createGain();
    this.master.gain.value = volume * this.effectsVolume;
    this.master.connect(this.comp); this.comp.connect(ctx.destination);
    // šumový buffer
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // hnedý šum (hlboké dunenie)
    this.brown = ctx.createBuffer(1, len, ctx.sampleRate);
    const b = this.brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = last * 3.5; }
    // vietor
    this.wind = this._noiseLoop(this.noise);
    this.windFilter = ctx.createBiquadFilter(); this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 500; this.windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    this.wind.connect(this.windFilter); this.windFilter.connect(this.windGain); this.windGain.connect(this.master);
    // zameriavací tón
    this.lockOsc = ctx.createOscillator(); this.lockOsc.type = 'square'; this.lockOsc.frequency.value = 900;
    this.lockGain = ctx.createGain(); this.lockGain.gain.value = 0;
    this.lockOsc.connect(this.lockGain); this.lockGain.connect(this.master); this.lockOsc.start();
    this.lockState = 0; this.lockTimer = 0;
    // varovania
    this.warnTimer = 0;
  }
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.setTargetAtTime(v * this.effectsVolume, this.ctx.currentTime, 0.05); }
  _noiseLoop(buf) {
    const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true;
    s.start(0, Math.random() * 1.5); return s;
  }
  setListener(pos, quat) {
    this.listenerPos.copy(pos);
    this.listenerRight.set(1, 0, 0).applyQuaternion(quat);
  }
  // priestorové parametre: hlasitosť, panoráma, filter podľa vzdialenosti
  spatial(pos, refDist = 12, maxDist = 900) {
    if (!pos) return { gain: 1, pan: 0, cutoff: 20000 };
    _v5.subVectors(pos, this.listenerPos);
    const d = _v5.length();
    if (!(d <= maxDist)) return null; // aj NaN
    const gain = refDist / Math.max(refDist, d) * (1 - d / maxDist);
    const pan = d > 0.5 ? clamp(_v5.dot(this.listenerRight) / d, -1, 1) * 0.85 : 0;
    const cutoff = 18000 / (1 + d / 120);
    return { gain, pan, cutoff };
  }
  // reťazec filter → gain → panoráma; všetky uzly zvuku sa po doznení odpoja (inak by zostali v grafe navždy)
  _chain(sp, life) {
    const ctx = this.ctx;
    const g = ctx.createGain(); g.gain.value = sp.gain;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(300, sp.cutoff);
    const nodes = [f, g];
    f.connect(g);
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = sp.pan; g.connect(p); p.connect(this.master); nodes.push(p); }
    else g.connect(this.master);
    this.voices++;
    const ch = { input: f, nodes, add: (...n) => { nodes.push(...n); return n[0]; } };
    setTimeout(() => { this.voices--; for (const n of nodes) { try { n.disconnect(); } catch (e) { /* už odpojené */ } } }, (life + 0.3) * 1000);
    return ch;
  }
  // výstrel: kind = 'rifle' | 'pistol' | 'mg' | 'cannon' | 'heavy'
  shot(pos, kind = 'rifle') {
    if (!this.ctx || this.voices > 40) return;
    const sp = this.spatial(pos, kind === 'cannon' ? 40 : 10, kind === 'cannon' ? 2500 : 1100);
    if (!sp || sp.gain < 0.004) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const dur = { rifle: 0.22, pistol: 0.16, mg: 0.18, cannon: 1.4, heavy: 0.3 }[kind] || 0.2;
    const ch = this._chain(sp, dur);
    const n = ch.add(ctx.createBufferSource()); n.buffer = this.noise; n.playbackRate.value = kind === 'pistol' ? 1.2 : kind === 'cannon' ? 0.5 : 0.9;
    const bp = ch.add(ctx.createBiquadFilter()); bp.type = 'lowpass';
    bp.frequency.value = { rifle: 3800, pistol: 4200, mg: 3000, cannon: 900, heavy: 2200 }[kind] || 3000;
    const env = ch.add(ctx.createGain());
    const vol = { rifle: 0.9, pistol: 0.7, mg: 0.8, cannon: 1.6, heavy: 1.0 }[kind] || 0.8;
    env.gain.setValueAtTime(vol, t); env.gain.exponentialRampToValueAtTime(0.001, t + dur);
    n.connect(bp); bp.connect(env); env.connect(ch.input);
    n.start(t, Math.random() * 1.5, dur + 0.05);
    // hlboký úder
    const o = ch.add(ctx.createOscillator()); o.type = 'sine';
    o.frequency.setValueAtTime(kind === 'cannon' ? 90 : 160, t); o.frequency.exponentialRampToValueAtTime(kind === 'cannon' ? 30 : 50, t + dur * 0.6);
    const og = ch.add(ctx.createGain()); og.gain.setValueAtTime(vol * (kind === 'cannon' ? 1.4 : 0.6), t); og.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.7);
    o.connect(og); og.connect(ch.input); o.start(t); o.stop(t + dur);
  }
  explosion(pos, size = 1) {
    if (!this.ctx) return;
    const sp = this.spatial(pos, 60 * size, 4000);
    if (!sp) return;
    const ctx = this.ctx, t = ctx.currentTime;
    // zvuk prichádza so zdržaním podľa vzdialenosti (rýchlosť zvuku)
    const delay = Math.min(3, this.listenerPos.distanceTo(pos) / 343);
    if (this.voices > 60) return;
    const ch = this._chain(sp, delay + 3);
    const n = ch.add(ctx.createBufferSource()); n.buffer = this.brown;
    const lp = ch.add(ctx.createBiquadFilter()); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2400, t + delay); lp.frequency.exponentialRampToValueAtTime(140, t + delay + 2.2);
    const env = ch.add(ctx.createGain()); env.gain.setValueAtTime(0.0001, t);
    env.gain.setValueAtTime(2.2 * size, t + delay); env.gain.exponentialRampToValueAtTime(0.001, t + delay + 2.6);
    n.connect(lp); lp.connect(env); env.connect(ch.input);
    n.start(t + delay, Math.random(), 2.8);
    const n2 = ch.add(ctx.createBufferSource()); n2.buffer = this.noise;
    const e2 = ch.add(ctx.createGain()); e2.gain.setValueAtTime(0.0001, t); e2.gain.setValueAtTime(0.9 * size, t + delay); e2.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.5);
    n2.connect(e2); e2.connect(ch.input); n2.start(t + delay, Math.random(), 0.6);
    const o = ch.add(ctx.createOscillator()); o.frequency.setValueAtTime(70, t + delay); o.frequency.exponentialRampToValueAtTime(22, t + delay + 1.2);
    const og = ch.add(ctx.createGain()); og.gain.setValueAtTime(0.0001, t); og.gain.setValueAtTime(2.0 * size, t + delay); og.gain.exponentialRampToValueAtTime(0.001, t + delay + 1.4);
    o.connect(og); og.connect(ch.input); o.start(t + delay); o.stop(t + delay + 1.5);
  }
  whoosh(pos, dur = 1.0, vol = 0.8) {
    if (!this.ctx) return;
    const sp = this.spatial(pos, 15, 1500); if (!sp || this.voices > 50) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const ch = this._chain(sp, dur);
    const n = ch.add(ctx.createBufferSource()); n.buffer = this.noise;
    const bp = ch.add(ctx.createBiquadFilter()); bp.type = 'bandpass'; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(600, t); bp.frequency.exponentialRampToValueAtTime(2200, t + dur * 0.3); bp.frequency.exponentialRampToValueAtTime(900, t + dur);
    const env = ch.add(ctx.createGain()); env.gain.setValueAtTime(vol, t); env.gain.exponentialRampToValueAtTime(0.001, t + dur);
    n.connect(bp); bp.connect(env); env.connect(ch.input); n.start(t, Math.random(), dur + 0.1);
  }
  impact(pos, metal = false) {
    if (!this.ctx || this.voices > 30) return;
    const sp = this.spatial(pos, 6, 300); if (!sp || sp.gain < 0.01) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const ch = this._chain(sp, 0.2);
    if (metal) {
      const o = ch.add(ctx.createOscillator()); o.type = 'triangle'; o.frequency.value = rand(900, 1600);
      const g = ch.add(ctx.createGain()); g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      o.connect(g); g.connect(ch.input); o.start(t); o.stop(t + 0.16);
    } else {
      const n = ch.add(ctx.createBufferSource()); n.buffer = this.noise;
      const f = ch.add(ctx.createBiquadFilter()); f.type = 'bandpass'; f.frequency.value = 1500;
      const g = ch.add(ctx.createGain()); g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      n.connect(f); f.connect(g); g.connect(ch.input); n.start(t, Math.random(), 0.1);
    }
  }
  horn(pos, dur = 0.45) {
    if (!this.ctx || this.voices > 40) return;
    const sp = this.spatial(pos, 12, 450); if (!sp || sp.gain < 0.01) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const ch = this._chain(sp, dur + 0.1);
    const lp = ch.add(ctx.createBiquadFilter()); lp.type = 'lowpass'; lp.frequency.value = 1700;
    const env = ch.add(ctx.createGain()); env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(0.32, t + 0.02);
    env.gain.setValueAtTime(0.32, t + dur - 0.05); env.gain.linearRampToValueAtTime(0.0001, t + dur);
    for (const f of [392, 494]) { const o = ch.add(ctx.createOscillator()); o.type = 'square'; o.frequency.value = f; o.connect(lp); o.start(t); o.stop(t + dur + 0.02); }
    lp.connect(env); env.connect(ch.input);
  }
  ui(freq = 660, dur = 0.08, type = 'square', vol = 0.15, output = this.master) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(output); o.start(t); o.stop(t + dur + 0.02);
    o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (e) { /* */ } };
  }
  click() { this.ui(1800, 0.03, 'square', 0.08); }
  // stav zameriavania: 0 nič, 1 hľadá (pípanie), 2 zamerané (súvislý tón), 3 varovanie pred strelou
  setLockTone(state, dt) {
    if (!this.ctx) return;
    this.lockTimer += dt;
    let g = 0, f = 900;
    if (state === 1) { f = 950; g = (this.lockTimer % 0.25) < 0.08 ? 0.07 : 0; }
    else if (state === 2) { f = 1500; g = 0.07; }
    else if (state === 3) { f = 1150; g = (this.lockTimer % 0.16) < 0.08 ? 0.09 : 0; }
    this.lockOsc.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.01);
    this.lockGain.gain.setTargetAtTime(g, this.ctx.currentTime, 0.005);
  }
  setWind(speed) {
    if (!this.ctx) return;
    const g = clamp((speed - 8) / 140, 0, 1) * 0.35;
    this.windGain.gain.setTargetAtTime(g, this.ctx.currentTime, 0.2);
    this.windFilter.frequency.setTargetAtTime(300 + speed * 6, this.ctx.currentTime, 0.2);
  }
  // slučkový hlas motora; kind: 'car' | 'tank' | 'jet' | 'rotor'
  createEngine(kind) {
    if (!this.ctx) return null;
    const ctx = this.ctx;
    const out = ctx.createGain(); out.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2000;
    let pan = null;
    if (ctx.createStereoPanner) { pan = ctx.createStereoPanner(); lp.connect(out); out.connect(pan); pan.connect(this.master); }
    else { lp.connect(out); out.connect(this.master); }
    const v = { kind, out, lp, pan, nodes: [], params: {} };
    if (kind === 'car' || kind === 'tank') {
      const o1 = ctx.createOscillator(); o1.type = 'sawtooth';
      const o2 = ctx.createOscillator(); o2.type = 'square';
      const g1 = ctx.createGain(); g1.gain.value = kind === 'tank' ? 0.35 : 0.25;
      const g2 = ctx.createGain(); g2.gain.value = 0.15;
      const ef = ctx.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 600; ef.Q.value = 3;
      o1.connect(g1); o2.connect(g2); g1.connect(ef); g2.connect(ef); ef.connect(lp);
      const n = this._noiseLoop(this.brown);
      const ng = ctx.createGain(); ng.gain.value = kind === 'tank' ? 0.5 : 0.15;
      n.connect(ng); ng.connect(lp);
      o1.start(); o2.start();
      v.nodes.push(o1, o2, n);
      v.params = { o1, o2, ef, ng };
      if (kind === 'tank') {
        const tn = this._noiseLoop(this.noise);
        const tf = ctx.createBiquadFilter(); tf.type = 'bandpass'; tf.frequency.value = 2200; tf.Q.value = 2;
        const tg = ctx.createGain(); tg.gain.value = 0;
        tn.connect(tf); tf.connect(tg); tg.connect(lp);
        v.nodes.push(tn); v.params.tg = tg;
      }
    } else if (kind === 'jet') {
      const n = this._noiseLoop(this.noise);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7; bp.frequency.value = 600;
      const ng = ctx.createGain(); ng.gain.value = 0.5;
      n.connect(bp); bp.connect(ng); ng.connect(lp);
      const w = ctx.createOscillator(); w.type = 'sine'; w.frequency.value = 1500;
      const wg = ctx.createGain(); wg.gain.value = 0.04;
      w.connect(wg); wg.connect(lp); w.start();
      const r = this._noiseLoop(this.brown);
      const rg = ctx.createGain(); rg.gain.value = 0;
      r.connect(rg); rg.connect(lp);
      v.nodes.push(n, w, r);
      v.params = { bp, ng, w, wg, rg };
    } else if (kind === 'rotor') {
      const n = this._noiseLoop(this.brown);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
      const am = ctx.createGain(); am.gain.value = 0.4;
      const lfo = ctx.createOscillator(); lfo.type = 'sawtooth'; lfo.frequency.value = 12;
      const lfoG = ctx.createGain(); lfoG.gain.value = 0.4;
      lfo.connect(lfoG); lfoG.connect(am.gain);
      n.connect(f); f.connect(am); am.connect(lp);
      const w = ctx.createOscillator(); w.type = 'triangle'; w.frequency.value = 900;
      const wg = ctx.createGain(); wg.gain.value = 0.02;
      w.connect(wg); wg.connect(lp);
      lfo.start(); w.start();
      v.nodes.push(n, lfo, w);
      v.params = { lfo, lfoG, am, w, wg, f };
    }
    return v;
  }
  // rpm 0..1, load 0..1, extra (napr. prídavné spaľovanie / rýchlosť pásov)
  updateEngine(v, pos, rpm, load, extra = 0, gainMul = 1) {
    if (!v || !this.ctx) return;
    const t = this.ctx.currentTime;
    const sp = this.spatial(pos, v.kind === 'jet' ? 30 : 14, v.kind === 'jet' ? 3000 : 1200);
    const g = sp ? sp.gain : 0;
    v.out.gain.setTargetAtTime(g * gainMul, t, 0.08);
    if (sp) { v.lp.frequency.setTargetAtTime(Math.max(250, sp.cutoff), t, 0.1); if (v.pan) v.pan.pan.setTargetAtTime(sp.pan, t, 0.05); }
    const p = v.params;
    if (v.kind === 'car') {
      const f = 38 + rpm * 190;
      p.o1.frequency.setTargetAtTime(f, t, 0.03); p.o2.frequency.setTargetAtTime(f * 0.5, t, 0.03);
      p.ef.frequency.setTargetAtTime(300 + rpm * 900 + load * 700, t, 0.05);
    } else if (v.kind === 'tank') {
      const f = 24 + rpm * 70;
      p.o1.frequency.setTargetAtTime(f, t, 0.05); p.o2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
      p.ef.frequency.setTargetAtTime(180 + rpm * 380 + load * 300, t, 0.05);
      p.tg.gain.setTargetAtTime(clamp(extra / 10, 0, 1) * 0.25, t, 0.1);
    } else if (v.kind === 'jet') {
      p.bp.frequency.setTargetAtTime(250 + rpm * 1700, t, 0.1);
      p.ng.gain.setTargetAtTime(0.25 + rpm * 0.5, t, 0.1);
      p.w.frequency.setTargetAtTime(900 + rpm * 2600, t, 0.1);
      p.wg.gain.setTargetAtTime(0.015 + rpm * 0.05, t, 0.1);
      p.rg.gain.setTargetAtTime(extra * 1.2, t, 0.1);
    } else if (v.kind === 'rotor') {
      p.lfo.frequency.setTargetAtTime(Math.max(0.5, rpm * 13), t, 0.1);
      p.am.gain.setTargetAtTime(0.1 + rpm * 0.35 + load * 0.2, t, 0.1);
      p.lfoG.gain.setTargetAtTime(rpm * 0.45, t, 0.1);
      p.w.frequency.setTargetAtTime(300 + rpm * 900, t, 0.1);
      p.wg.gain.setTargetAtTime(rpm * 0.03, t, 0.1);
      p.f.frequency.setTargetAtTime(250 + rpm * 500, t, 0.1);
    }
  }
  stopEngine(v) {
    if (!v || !this.ctx) return;
    const t = this.ctx.currentTime;
    v.out.gain.setTargetAtTime(0, t, 0.05);
    setTimeout(() => {
      for (const n of v.nodes) { try { n.stop(); } catch (e) { /* už zastavené */ } try { n.disconnect(); } catch (e) { /* */ } }
      for (const n of [v.out, v.lp, v.pan, ...Object.values(v.params)]) { if (n) try { n.disconnect(); } catch (e) { /* */ } }
    }, 300);
  }
}

// Natívny dekodér v novších prehliadačoch, bez dočasného poľa čísel v starších.
function decodeBytes(encoded){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(encoded);
  const raw=atob(encoded), result=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)result[i]=raw.charCodeAt(i);
  return result;
}

// Priehľadný obojstranný materiál kreslí three.js dvakrát (zadné a predné steny) a pri každej snímke ho
// dvakrát „prestaví“ (needsUpdate → prepočet parametrov programu, alokácie). Sklá a fólie stačí nakresliť
// naraz: forceSinglePass je pre ne predvolene zapnuté (platí už pri predpríprave shaderov).
{
  const MP = THREE.Material.prototype;
  if (!Object.getOwnPropertyDescriptor(MP, 'forceSinglePass')) Object.defineProperty(MP, 'forceSinglePass', {
    configurable: true,
    get() { return this._fsp === true || (this._fsp === undefined && this.transparent === true && this.side === THREE.DoubleSide); },
    set(v) { this._fsp = v ? true : undefined; },
  });
}
