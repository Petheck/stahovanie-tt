// =====================================================================
//  HUD 2: značka cieľa v 3D a koleso predmetov vo vlastnom štýle hry
//  (tyrkysový akcent ako trasa na minimape, tmavé sklo)
// =====================================================================
const HUD_ACC = 0x2fe0c8;

// značka cieľa: svietiaci valec pri zemi s bežiacimi pásmi, prstenec na zemi, šípka nad ním a slabý lúč do diaľky
function buildWaypointMarker() {
  const root = new THREE.Group(); root.name = 'waypointMarker';
  const U = { uT: { value: 0 }, uC: { value: new THREE.Color(HUD_ACC) } };
  const wall = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT; uniform vec3 uC; varying vec2 vUv;
      void main(){
        float h = vUv.y;
        float fade = pow(1.0 - h, 1.6);                                 // nahor slabne
        float band = smoothstep(0.0, 0.08, fract(h * 3.0 - uT * 0.6)) * (1.0 - smoothstep(0.08, 0.3, fract(h * 3.0 - uT * 0.6)));
        float rim = smoothstep(0.06, 0.0, h);                            // jasnejší okraj pri zemi
        float a = fade * (0.42 + 0.5 * band) + rim * 0.7;
        gl_FragColor = vec4(uC * a, a);
      }`,
  });
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 4.4, 48, 1, true).translate(0, 2.2, 0), wall); root.add(cyl);
  // prstenec na zemi: 12 oblúčikov, ktoré sa otáčajú
  const ringM = new THREE.MeshBasicMaterial({ color: HUD_ACC, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
  const ring = new THREE.Group(); ring.position.y = 0.06;
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; const s = new THREE.Mesh(new THREE.RingGeometry(2.85, 3.15, 6, 1, a, Math.PI * 2 / 12 * 0.62), ringM); s.rotation.x = -Math.PI / 2; ring.add(s); }
  root.add(ring);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48), new THREE.MeshBasicMaterial({ color: HUD_ACC, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.05; root.add(disc);
  // šípka nad značkou (dvojitý chevron), vždy natočená ku kamere
  const sh = new THREE.Shape(); sh.moveTo(-0.7, 0.55); sh.lineTo(0, -0.15); sh.lineTo(0.7, 0.55); sh.lineTo(0.7, 0.2); sh.lineTo(0, -0.5); sh.lineTo(-0.7, 0.2); sh.closePath();
  const chevG = new THREE.ShapeGeometry(sh), chevM = new THREE.MeshBasicMaterial({ color: 0xe9fffb, transparent: true, opacity: 0.95, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const chev = new THREE.Group(); const c1 = new THREE.Mesh(chevG, chevM), c2 = new THREE.Mesh(chevG, chevM.clone()); c2.material.color.setHex(HUD_ACC); c2.position.y = 0.55; c2.scale.setScalar(0.8);
  chev.add(c1, c2); chev.position.y = 6.4; chev.scale.setScalar(1.3); root.add(chev);
  // slabý lúč do diaľky
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 140, 8, 1, true).translate(0, 74, 0), new THREE.MeshBasicMaterial({ color: HUD_ACC, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide }));
  root.add(beam);
  for (const m of [cyl, disc, beam]) m.renderOrder = 3;
  root.userData = { U, ring, chev, beam, noOcc: true };
  root.traverse((o) => { o.userData.noOcc = true; o.frustumCulled = false; });
  return root;
}

{
  const _sw = Game.prototype.setWaypoint;
  Game.prototype.setWaypoint = function (x, z, label) {
    _sw.call(this, x, z, label);
    if (this.wpBeam && !this.wpBeam.userData.ring) { this.scene.remove(this.wpBeam); this.wpBeam = buildWaypointMarker(); this.scene.add(this.wpBeam); this.wpBeam.visible = !!this.waypoint; }
  };
  const _nt = Game.prototype.navTick;
  Game.prototype.navTick = function (dt) {
    _nt.call(this, dt);
    const M = this.wpBeam, w = this.waypoint; if (!M || !w || !M.userData.ring) return;
    const y = typeof TERR !== 'undefined' && TERR.ready ? TERR.h(w.x, w.z) : 0;
    M.position.set(this.world.localX(w.x), y, this.world.localZ(w.z));
    const t = (M.userData.U.uT.value += dt);
    M.userData.ring.rotation.y = t * 0.5;
    const ch = M.userData.chev; ch.position.y = 6.4 + Math.sin(t * 2.2) * 0.35;
    const c = this.camera.position; ch.rotation.y = Math.atan2(c.x - M.position.x, c.z - M.position.z);
    // zblízka lúč zmizne, aby nezakrýval výhľad
    const d = Math.hypot(c.x - M.position.x, c.z - M.position.z);
    M.userData.beam.material.opacity = 0.16 * clamp((d - 25) / 60, 0, 1);
  };
}

// koleso predmetov: tmavé sklo, vybraný diel s tyrkysovým okrajom a žiarou, poradie a náboje
Game.prototype.drawWheel = function (ctx, W, H) {
  const w = this.wheel, p = this.player, n = ITEM_ORDER.length, cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.31, r0 = R * 0.45, gap = 0.035;
  const ACC = '#2fe0c8', t = this.time || 0;
  ctx.save();
  const vg = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, Math.max(W, H) * 0.7); vg.addColorStop(0, 'rgba(4,8,10,0.25)'); vg.addColorStop(1, 'rgba(4,8,10,0.6)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  // vonkajší tenký prstenec s ryskami
  ctx.strokeStyle = 'rgba(159,232,255,0.18)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, R * 1.1, 0, Math.PI * 2); ctx.stroke();
  for (let k = 0; k < 60; k++) { const a = k / 60 * Math.PI * 2, l = k % 5 ? 0.025 : 0.05; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R * 1.1, cy + Math.sin(a) * R * 1.1); ctx.lineTo(cx + Math.cos(a) * R * (1.1 - l), cy + Math.sin(a) * R * (1.1 - l)); ctx.stroke(); }
  for (let i = 0; i < n; i++) {
    const a0 = (i - 0.5) / n * Math.PI * 2 - Math.PI / 2 + gap, a1 = (i + 0.5) / n * Math.PI * 2 - Math.PI / 2 - gap, sel = i === w.sel, Ro = sel ? R * 1.04 : R;
    ctx.beginPath(); ctx.arc(cx, cy, Ro, a0, a1); ctx.arc(cx, cy, r0, a1, a0, true); ctx.closePath();
    const gr = ctx.createRadialGradient(cx, cy, r0, cx, cy, Ro);
    if (sel) { gr.addColorStop(0, 'rgba(20,52,52,0.92)'); gr.addColorStop(1, 'rgba(30,92,86,0.95)'); } else { gr.addColorStop(0, 'rgba(14,17,20,0.82)'); gr.addColorStop(1, 'rgba(26,31,36,0.86)'); }
    ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = sel ? 'rgba(47,224,200,0.9)' : 'rgba(255,255,255,0.1)'; ctx.lineWidth = sel ? 2 : 1; ctx.stroke();
    if (sel) { // svietiaci oblúk na vonkajšom okraji
      ctx.save(); ctx.shadowColor = ACC; ctx.shadowBlur = 16 + 4 * Math.sin(t * 6); ctx.strokeStyle = ACC; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, Ro + 5, a0 + 0.02, a1 - 0.02); ctx.stroke(); ctx.restore();
    }
    const am = (a0 + a1) / 2, ix = cx + Math.cos(am) * (Ro + r0) / 2, iy = cy + Math.sin(am) * (Ro + r0) / 2;
    const key = ITEM_ORDER[i], wp = p.weapons.find((q) => q.key === key), has = !!wp;
    ctx.globalAlpha = has ? 1 : 0.3;
    drawItemIcon(ctx, key, ix, iy - R * 0.03, R / 135, sel ? '#e9fffb' : '#c9d1d8');
    ctx.globalAlpha = 1;
    if (wp && !wp.melee && !wp.item) {
      ctx.font = `600 ${Math.round(R / 13)}px Segoe UI, sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = sel ? ACC : '#8d969f';
      ctx.fillText(`${wp.ammo} / ${wp.reserve}`, ix, iy + R * 0.16);
    }
  }
  // stred: názov, popis a poradie
  ctx.beginPath(); ctx.arc(cx, cy, r0 - 6, 0, Math.PI * 2); ctx.fillStyle = 'rgba(8,11,13,0.9)'; ctx.fill();
  ctx.strokeStyle = 'rgba(47,224,200,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  const key = ITEM_ORDER[w.sel], wp = p.weapons.find((q) => q.key === key);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff'; ctx.font = `800 ${Math.round(r0 / 4.4)}px Segoe UI, sans-serif`; ctx.fillText(wp ? wp.name : '', cx, cy + 2);
  const sub = { pistol: 'pištoľ', rifle: 'automatická puška', knife: 'nôž', vodka: 'napiť sa', torch: 'svetlo (L)', fist: 'voľné ruky' }[key] || '';
  ctx.font = `500 ${Math.round(r0 / 7.5)}px Segoe UI, sans-serif`; ctx.fillStyle = '#9aa3ab'; ctx.fillText(sub, cx, cy + r0 / 3.4);
  ctx.font = `700 ${Math.round(r0 / 7.5)}px Segoe UI, sans-serif`; ctx.fillStyle = ACC; ctx.fillText(`${(w.sel >= 0 ? w.sel : 0) + 1} / ${n}`, cx, cy - r0 / 3.1);
  ctx.font = `500 ${Math.round(R / 16)}px Segoe UI, sans-serif`; ctx.fillStyle = 'rgba(220,230,235,0.75)'; ctx.fillText('pusti Tab = vybrať', cx, cy + R * 1.24);
  ctx.restore();
};
