// Air Drums: the phone is a drumstick. Point it at a drum and strike down; A is the kick pedal.
// Strikes are detected on the phone itself (instant). Rhythm mode: rings shrink onto the drum to hit, on the beat.
import { THREE, view, ctx, inp, sfx, buzz, go, games, text, rrect, results, pop, toScreen, pointer, Particles, canvasTex,
  store, clamp, lerp, rand, pick, D2R, AC, master, audio, getNoise, fx } from './core.js?v=31';
import { glow, reflections, crowd as makeCrowd, beam, motes, Rings } from './look.js?v=31';
import { SynthSong } from './music.js?v=31';

const GROOVE = { id: 'groove', name: 'Backbeat', bpm: 96, level: 1, root: 57, color: '#ff7a3a', seed: 5, speed: 8, prog: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]] };

// ---------- scene ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d0a18);
scene.fog = new THREE.Fog(0x0d0a18, 6, 20);
const camera = new THREE.PerspectiveCamera(60, view.W / view.H, .05, 100);
camera.position.set(0, 1.5, .75); camera.lookAt(0, .85, -.8);
scene.add(new THREE.HemisphereLight(0xb8a8ff, 0x140a20, .7));
const key = new THREE.SpotLight(0xffffff, 20, 10, .6, .5, 1.2); key.position.set(0, 4, 1); key.target.position.set(0, .8, -.7); scene.add(key, key.target);
const colorLights = [0xff3a7a, 0x3ac8ff, 0xffd84a].map((c, i) => { const l = new THREE.PointLight(c, 0, 8, 1.5); l.position.set(-2 + i * 2, 3, -2.5); scene.add(l); return l; });
// stage
const stage = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, .2, 48), new THREE.MeshStandardMaterial({ color: 0x241a38, roughness: .5, metalness: .3 }));
stage.position.set(0, -.1, -.6); scene.add(stage);
const rug = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#6a1a2a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e8a040'; c.lineWidth = 8; for (let r = 20; r < w / 2; r += 30) { c.beginPath(); c.arc(w / 2, h / 2, r, 0, 7); c.stroke(); } }), roughness: 1 }));
rug.rotation.x = -Math.PI / 2; rug.position.set(0, .01, -.6); scene.add(rug);
// amps + light rig in the background
for (const x of [-2.2, 2.2]) { const a = new THREE.Mesh(new THREE.BoxGeometry(1, 1.3, .6), new THREE.MeshStandardMaterial({ color: 0x15121c, roughness: .6 })); a.position.set(x, .65, -2.6); scene.add(a); const g = new THREE.Mesh(new THREE.PlaneGeometry(.8, .9), new THREE.MeshStandardMaterial({ color: 0x302838, roughness: 1 })); g.position.set(x, .7, -2.29); scene.add(g); }
const truss = new THREE.Mesh(new THREE.BoxGeometry(7, .15, .15), new THREE.MeshStandardMaterial({ color: 0x777788, metalness: .8 })); truss.position.set(0, 3.2, -2.5); scene.add(truss);

// the audience in front of you, moving light beams and an LED wall that reacts to your playing
const crowdM = makeCrowd(scene, { rows: 7, per: 36, z: -4.4, width: 13, y: -.9, rise: .16, curve: .03, tint: .3 });
reflections(scene, { top: 0x2a1a4a, mid: 0x1a1030, ground: 0x1a0a14, lamp: 0xffd8f0, lampPower: 9, intensity: .75 });
const BC = [0xff3a7a, 0x3ac8ff, 0xffb02a, 0x9a5aff, 0x3affb0], beams = BC.map((c, i) => beam(scene, [-3 + i * 1.5, 3.2, -2.6], [-3 + i * 1.5, -1, -5], c, .7, .14));
motes(scene, 180, [-3, 3, .2, 3.2, -4, .4], { size: .013, opacity: .45, color: 0xffd8ff });
const BARS = 25, wall = new THREE.InstancedMesh(new THREE.BoxGeometry(.3, 1, .05), new THREE.MeshBasicMaterial(), BARS), _wo = new THREE.Object3D(), _wc = new THREE.Color(); wall.position.set(0, .4, -10.2); wall.frustumCulled = false; scene.add(wall);
const bars = Array.from({ length: BARS }, () => .2);
const rings = new Rings(scene, 10);
function stageShow(dt, t, energy) {
  crowdM.update(dt, t); rings.update(dt);
  beams.forEach((b, i) => { b.cone.rotation.set(.35 + Math.sin(t * .7 + i) * .25, 0, Math.sin(t * .9 + i * 1.7) * .45); b.set(.05 + energy * .16); });
  for (let i = 0; i < BARS; i++) { bars[i] = Math.max(.25, bars[i] - dt * 6); const h = bars[i] + Math.abs(Math.sin(t * 2 + i * .8)) * .4; _wo.position.set((i - (BARS - 1) / 2) * .46, 1 + h / 2, 0); _wo.scale.set(1, h, 1); _wo.updateMatrix(); wall.setMatrixAt(i, _wo.matrix); wall.setColorAt(i, _wc.setHSL((.92 + i / BARS * .5) % 1, .9, .32 + energy * .25)); }
  wall.instanceMatrix.needsUpdate = true; wall.instanceColor.needsUpdate = true;
}
// ---------- drum kit ----------
const shellM = c => new THREE.MeshStandardMaterial({ color: c, roughness: .35, metalness: .4, emissive: 0x000000 });
const headM = new THREE.MeshStandardMaterial({ color: 0xc9c4ba, roughness: .75 });
const chrome = new THREE.MeshStandardMaterial({ color: 0xd0d4dc, metalness: 1, roughness: .2 });
const brass = () => new THREE.MeshStandardMaterial({ color: 0xd8a83a, metalness: 1, roughness: .25, emissive: 0x000000 });
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const DRUMS = [
  { id: 'hihat', name: 'Hi-hat', pos: V(-.58, .98, -.52), r: .17, cym: true, col: '#ffd84a' },
  { id: 'snare', name: 'Snare', pos: V(-.22, .76, -.48), r: .19, col: '#ff5a7a' },
  { id: 'tom1', name: 'Tom 1', pos: V(.02, 1.0, -.82), r: .16, col: '#3ac8ff' },
  { id: 'tom2', name: 'Tom 2', pos: V(.33, 1.0, -.8), r: .16, col: '#7a8aff' },
  { id: 'floor', name: 'Floor tom', pos: V(.62, .66, -.45), r: .22, col: '#b07aff' },
  { id: 'crash', name: 'Crash', pos: V(-.5, 1.45, -.98), r: .26, cym: true, col: '#ffb03a' },
  { id: 'ride', name: 'Ride', pos: V(.78, 1.33, -.92), r: .28, cym: true, col: '#ffe27a' }
];
const kit = new THREE.Group(); scene.add(kit);
for (const d of DRUMS) {
  const g = new THREE.Group(); g.position.copy(d.pos);
  if (d.cym) {
    d.mat = brass();
    const c = new THREE.Mesh(new THREE.CylinderGeometry(d.r, d.r * .9, .015, 32), d.mat); g.add(c);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(d.r * .2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), d.mat); bell.position.y = .005; g.add(bell);
    if (d.id === 'hihat') { const lower = c.clone(); lower.position.y = -.03; g.add(lower); }
    g.rotation.x = .18;
  } else {
    d.mat = shellM(0x8a1a2a);
    const depth = d.id === 'floor' ? .34 : d.id === 'snare' ? .14 : .2;
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(d.r, d.r, depth, 32, 1, true), d.mat); shell.position.y = -depth / 2; g.add(shell);
    d.head = headM.clone(); d.head.emissive.set(d.col); d.head.emissiveIntensity = 0;
    const top = new THREE.Mesh(new THREE.CircleGeometry(d.r, 32), d.head); top.rotation.x = -Math.PI / 2; g.add(top);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(d.r, .008, 6, 40), chrome); rim.rotation.x = Math.PI / 2; g.add(rim);
    g.rotation.x = d.id === 'snare' || d.id === 'floor' ? .12 : .35;
  }
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, d.pos.y, 6), chrome); stand.position.y = -d.pos.y / 2 - .02; g.add(stand);
  kit.add(g); d.g = g; d.wob = 0;
  // target ring for rhythm mode
  d.ring = new THREE.Mesh(new THREE.TorusGeometry(1, .012, 6, 48), new THREE.MeshBasicMaterial({ color: d.col, transparent: true, opacity: 0 }));
  d.ring.rotation.copy(g.rotation); d.ring.rotation.x += Math.PI / 2; d.ring.position.copy(d.pos).add(V(0, .01, 0)); scene.add(d.ring);
}
// kick drum (A button)
const kick = new THREE.Group(); kick.position.set(.05, .32, -1.0); scene.add(kick);
{
  const s = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .4, 32), shellM(0x8a1a2a)); s.rotation.x = Math.PI / 2; kick.add(s);
  const face = new THREE.Mesh(new THREE.CircleGeometry(.29, 32), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#1a1a22'; c.beginPath(); c.arc(w / 2, h / 2, w / 2, 0, 7); c.fill(); c.fillStyle = '#ffd84a'; c.font = '800 46px "Baloo 2", system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SWING!', w / 2, h / 2); }) }));
  face.position.z = .201; kick.add(face);
}
// drumstick (follows the phone)
const HAND0 = V(.08, 1.02, .1);
const stick = new THREE.Group(); scene.add(stick);
{ const g = new THREE.CylinderGeometry(.007, .012, .42, 10); g.rotateX(Math.PI / 2); g.translate(0, 0, -.19); stick.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xe8c890, roughness: .6 })));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(.012, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf4e8d0 })); tip.position.z = -.4; stick.add(tip); }
const sparks = new Particles(scene, 300, true);

// ---------- sounds ----------
function play(id, vel = 1) {
  const a = AC; if (!a || a.state !== 'running') return;
  const t = a.currentTime, out = master, v = clamp(vel, .3, 1.3);
  const nz = (dur, type, f, q, vol, f2) => { const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(); s.buffer = getNoise(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q; g.gain.setValueAtTime(vol * v, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(fl).connect(g).connect(out); s.start(t, Math.random() * .5); s.stop(t + dur + .02); };
  const os = (f0, f1, dur, vol, type = 'sine') => { const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol * v, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02); };
  switch (id) {
    case 'kick': os(160, 40, .4, 1); nz(.02, 'lowpass', 2000, 1, .3); break;
    case 'snare': nz(.2, 'bandpass', 2000, .7, .55); os(220, 160, .1, .35, 'triangle'); break;
    case 'hihat': nz(.06, 'highpass', 8000, 1, .3); break;
    case 'tom1': os(220, 130, .35, .7); nz(.05, 'bandpass', 800, 1, .2); break;
    case 'tom2': os(170, 100, .4, .7); nz(.05, 'bandpass', 700, 1, .2); break;
    case 'floor': os(110, 65, .55, .8); nz(.06, 'bandpass', 500, 1, .2); break;
    case 'crash': nz(1.6, 'highpass', 4500, .7, .35); nz(.3, 'bandpass', 3000, .5, .2); break;
    case 'ride': nz(1.0, 'highpass', 6000, .7, .16); os(3200, 3000, .7, .05); os(4700, 4500, .6, .03); break;
  }
}

const _f = V(0, 0, 0), _d = V(0, 0, 0);
const _qh = new THREE.Quaternion(), _qh2 = new THREE.Quaternion();
export const Drums = {
  id: 'drums', scene, camera,
  howto: {
    title: 'Air Drums', color: '#ff7a3a', pose: 'stick',
    phone: 'Air Drums: hold like a drumstick, screen up. Point at a drum and strike down. A = kick.',
    lines: [
      'Hold the phone like a drumstick: grip the bottom, screen up, top edge pointing at the TV.',
      'Point the stick at a drum (it lights up), then strike down with a quick flick of the wrist and stop.',
      'Press A for the kick drum.',
      'Rhythm mode: hit the drum when its ring shrinks onto it. Free jam: just play along.'
    ]
  },
  enter() {
    this.stopSong();
    Object.assign(this, { state: 'select', hover: -1, score: 0, combo: 0, maxCombo: 0, hits: 0, total: 0, notes: [], ni: 0, perfect: 0, flash: 0, aimed: null });
    this.hPrev = HAND0.clone();
  },
  exit() { this.stopSong(); },
  stopSong() { if (this.song) { this.song.stop(); this.song = null; } },
  cards() {
    const { W, H } = view, cw = Math.min(W * .26, H * .4), ch = cw * .8, gap = cw * .15, x0 = (W - (cw * 2 + gap)) / 2, y0 = H * .32;
    return [{ id: 'rhythm', name: 'Rhythm challenge', sub: 'Hit the drums on the beat', x: x0, y: y0, w: cw, h: ch, col: '#ff7a3a' },
            { id: 'jam', name: 'Free jam', sub: 'Play along, no score', x: x0 + cw + gap, y: y0, w: cw, h: ch, col: '#3ac8ff' }];
  },
  start(mode) {
    audio();
    this.mode = mode; this.state = 'play';
    this.song = new SynthSong(GROOVE, { noDrums: true });
    this.notes = mode === 'rhythm' ? this.makeNotes(this.song) : [];
    this.total = this.notes.length; this.ni = 0;
    this.song.start(1.5);
  },
  makeNotes(song) {
    // a drum part that follows the song's sections
    const spb = song.spb, bar = song.bar, N = []; let b = 0;
    for (const [sec, nb] of song.sections) {
      for (let i = 0; i < nb; i++, b++) {
        const t0 = b * bar, fill = (i % 4 === 3) && sec !== 'intro';
        for (let beat = 0; beat < 4; beat++) {
          const t = t0 + beat * spb;
          if (sec === 'intro') { if (beat % 2 === 0) N.push({ t, d: 'hihat' }); continue; }
          if (sec === 'outro') { if (i === 0 && beat === 0) { N.push({ t, d: 'crash' }); N.push({ t, d: 'kick' }); } continue; }
          if (fill && beat >= 2) { const seq = beat === 2 ? ['tom1', 'tom2'] : ['floor', 'snare']; N.push({ t, d: seq[0] }); N.push({ t: t + spb / 2, d: seq[1] }); continue; }
          if (sec === 'break') { if (beat === 0) N.push({ t, d: 'ride' }); if (beat === 2) N.push({ t, d: 'ride' }); continue; }
          if (beat === 0 && i % 4 === 0) N.push({ t, d: 'crash' });
          else if (beat % 2 === 0) N.push({ t, d: 'hihat' });
          else N.push({ t, d: 'snare' });
          if (sec === 'drop' && (beat === 0 || beat === 2)) N.push({ t, d: 'kick' });
        }
      }
    }
    return N.filter(n => n.t > 2).map(n => ({ ...n, done: false }));
  },
  press(k) {
    if (this.state === 'select') {
      if (k === 'b') { go(games.menu); return; }
      const c = this.cards()[this.hover]; if (c) this.start(c.id);
      return;
    }
    if (this.state === 'over') { if (k === 'a') this.enter(); else go(games.menu); return; }
    if (k === 'b') { if (this.mode === 'jam' || this.state === 'play') this.finish(); return; }
    if (k === 'a') {
      if (inp.mode === 'mouse') this.onHit(800); else this.strike('kick', 1);
    }
  },
  onKey(k) { if (k === 'k' && this.state === 'play') this.strike('kick', 1); },
  // which drum the stick points at
  aimedDrum(q = inp.q) {
    if (inp.touch) {                                        // on the phone's own screen: the drum under your finger
      let b = null, bd = view.H * .27; for (const d of DRUMS) { _d.copy(d.pos).project(this.camera); const D = Math.hypot((_d.x + 1) / 2 * view.W - inp.mx, (1 - _d.y) / 2 * view.H - inp.my); if (D < bd) { bd = D; b = d; } } this.lastAim = b; return b;
    }
    const f = _f.set(0, 0, -1).applyQuaternion(q), h = this.hand || HAND0;
    let best = null, ba = 1e9;
    for (const d of DRUMS) {
      // the drum you're already on gets a 6° bonus, so pointing between two drums doesn't flicker
      const a = f.angleTo(_d.subVectors(d.pos, h).normalize()) - (d === this.lastAim ? 6 * D2R : 0);
      if (a < ba) { ba = a; best = d; }
    }
    this.lastAim = ba < 34 * D2R ? best : null;
    return this.lastAim;
  },
  onHit(v) {
    if (this.state !== 'play') return;
    // aim with the newest reading from the phone (the moment the stick stopped), not the smoothed playback,
    // which still shows the stick on its way down
    const B = inp.sb && inp.sb.buf, last = B && B[B.length - 1];
    const q = last ? _qh.copy(inp.qCal).multiply(last.q) : inp.q;
    const d = this.aimedDrum(q);
    if (d) this.strike(d.id, clamp(v / 1100, .45, 1.2));
  },
  strike(id, vel) {
    play(id, vel); buzz(id === 'kick' ? 25 : 10);
    const d = DRUMS.find(x => x.id === id);
    fx.hit((id === 'kick' ? .5 : .28) * vel, { dir: [0, id === 'kick' ? 1 : -1], stop: 0 }); crowdM.excite(.12 + vel * .12);
    { const c = d ? clamp(Math.round((d.pos.x + 1) / 2 * (BARS - 1)), 0, BARS - 1) : BARS >> 1, w = d ? 4 : 12; for (let i = 0; i < BARS; i++) bars[i] = Math.max(bars[i], (3.4 * vel) * Math.max(0, 1 - Math.abs(i - c) / w)); }
    if (d) { d.wob = 1; rings.spawn(d.pos.clone().add(V(0, .02, 0)), { color: d.col, r: d.r * 1.9, d: .35, quat: _qh2.setFromEuler(new THREE.Euler(d.g.rotation.x - Math.PI / 2, 0, 0)) }); sparks.spawn(d.pos.clone().add(V(0, .03, 0)), 8, [d.col, '#ffffff'], 1.6, .02, -3, .35); }
    else { this.kickT = 1; }
    this.flash = Math.max(this.flash, .6 * vel);
    colorLights.forEach(l => { l.intensity = Math.max(l.intensity, 18 * vel); });
    if (this.mode !== 'rhythm' || !this.song) return;
    // match the nearest open note for this drum
    const st = this.song.time();
    let best = null, bd = 1;
    for (const n of this.notes) { if (n.done || n.d !== id) continue; const dt = Math.abs(n.t - st); if (dt < bd) { bd = dt; best = n; } if (n.t > st + .3) break; }
    if (best && bd < .14) {
      best.done = true; this.hits++; this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo);
      const perf = bd < .055; if (perf) this.perfect++;
      const pts = (perf ? 100 : 50) * (1 + Math.min(3, Math.floor(this.combo / 10)));
      this.score += pts;
      const p = d ? toScreen(d.pos, camera) : { x: view.W / 2, y: view.H * .85 };
      pop(p.x, p.y - 40, perf ? 'Perfect' : 'Good', perf ? '#7ef0a4' : '#ffffff', perf ? 40 : 34);
    } else if (this.mode === 'rhythm') { this.combo = 0; }
  },
  update(dt, t) {
    // stick: same feel as the saber, hand drifts towards where you point
    const f = _f.set(0, 0, -1).applyQuaternion(inp.q);
    this.hand = V(HAND0.x + clamp(f.x, -1, 1) * .22, HAND0.y + clamp(f.y, -.8, .8) * .14, HAND0.z);
    stick.position.copy(this.hand); stick.quaternion.copy(inp.q); stageShow(dt, t, this.flash || 0);
    const aimed = this.state === 'play' || this.state === 'select' ? this.aimedDrum() : null;
    for (const d of DRUMS) {
      d.wob = Math.max(0, d.wob - dt * 5);
      d.g.scale.setScalar(1 + d.wob * .05); if (d.head) d.head.emissiveIntensity = d.wob * 1.4 + (d === aimed ? .18 : 0);
      if (d.mat.emissive) d.mat.emissive.setHex(d === aimed ? (d.cym ? 0x553300 : 0x55101a) : 0x000000);
      if (d.cym) d.g.rotation.z = Math.sin(t * 30) * d.wob * .08;
    }
    this.kickT = Math.max(0, (this.kickT || 0) - dt * 6); kick.scale.setScalar(1 + this.kickT * .04);
    colorLights.forEach(l => { l.intensity = Math.max(0, l.intensity - dt * 50); });
    this.flash = Math.max(0, this.flash - dt * 3);
    sparks.update(dt);
    if (this.state === 'select') {
      const cs = this.cards(); const h = cs.findIndex(c => inp.x > c.x && inp.x < c.x + c.w && inp.y > c.y && inp.y < c.y + c.h);
      if (h !== this.hover && h >= 0) sfx.blip(); this.hover = h; return;
    }
    if (this.state !== 'play') return;
    const st = this.song.time();
    // rings for upcoming notes
    for (const d of DRUMS) d.ring.material.opacity = 0;
    this.kickCue = 0;
    for (const n of this.notes) {
      if (n.done) continue;
      const dtn = n.t - st;
      if (dtn < -.16) { n.done = true; this.combo = 0; continue; }
      if (dtn > 1.3) break;
      const k = clamp(dtn / 1.2, 0, 1);
      if (n.d === 'kick') { this.kickCue = Math.max(this.kickCue, 1 - k); continue; }
      const d = DRUMS.find(x => x.id === n.d);
      d.ring.material.opacity = Math.max(d.ring.material.opacity, .35 + (1 - k) * .65);
      d.ring.scale.setScalar(d.r * (1 + k * 1.6));
    }
    if (st > this.song.duration) this.finish();
  },
  idle(dt, t) { this.update(dt, t); },
  finish() {
    this.stopSong();
    this.state = 'over';
    this.acc = this.total ? this.hits / this.total : 0;
    this.grade = this.mode !== 'rhythm' ? '' : this.acc > .95 ? 'S' : this.acc > .85 ? 'A' : this.acc > .7 ? 'B' : this.acc > .5 ? 'C' : 'D';
    sfx.cheer();
    this.isBest = this.mode === 'rhythm' && this.score > store.get('drums'); if (this.isBest) store.set('drums', this.score);
  },
  draw2d() {
    const { W, H } = view;
    if (this.state === 'select') {
      text('Air Drums', W / 2, H * .14, H * .1, '#ff7a3a', 'center', 800, 12);
      for (const [i, c] of this.cards().entries()) {
        const on = i === this.hover;
        ctx.fillStyle = 'rgba(20,12,40,.85)'; rrect(c.x, c.y, c.w, c.h, 20); ctx.fill();
        ctx.lineWidth = on ? 5 : 2; ctx.strokeStyle = c.col; rrect(c.x, c.y, c.w, c.h, 20); ctx.stroke();
        text(c.name, c.x + c.w / 2, c.y + c.h * .42, c.w * .09, '#fff', 'center', 800);
        text(c.sub, c.x + c.w / 2, c.y + c.h * .62, c.w * .055, 'rgba(255,255,255,.8)', 'center', 600);
      }
      text('Point at a mode and press A', W / 2, H * .82, H * .03, '#d8c8ff', 'center', 600, 5);
      pointer('#ffffff'); return;
    }
    if (this.flash > 0) { ctx.fillStyle = `rgba(255,180,120,${this.flash * .08})`; ctx.fillRect(0, 0, W, H); }
    const aimed = this.aimedDrum();
    text(aimed ? aimed.name : '', W / 2, H * .94, H * .03, '#fff', 'center', 700, 5);
    if (this.mode === 'rhythm') {
      text(String(this.score), W * .04, H * .08, H * .06, '#fff', 'left', 800, 9);
      if (this.combo > 1) text(this.combo + ' combo', W * .04, H * .15, H * .035, '#ffd84a', 'left', 800, 6);
      // kick cue
      const k = this.kickCue || 0;
      ctx.lineWidth = 5; ctx.strokeStyle = `rgba(255,216,74,${k})`; ctx.beginPath(); ctx.arc(W / 2, H * .84, 26 + (1 - k) * 40, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.arc(W / 2, H * .84, 26, 0, 7); ctx.fill();
      text('A', W / 2, H * .842, 22, '#fff', 'center', 800);
      if (this.song) { const p = clamp(this.song.time() / this.song.duration, 0, 1); ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(W * .3, H * .03, W * .4, 5); ctx.fillStyle = '#ff7a3a'; ctx.fillRect(W * .3, H * .03, W * .4 * p, 5); }
    } else text('Free jam · B to finish', W * .04, H * .07, H * .035, '#fff', 'left', 700, 6);
    if (this.song && this.song.time() < 0) text('Get ready…', W / 2, H * .35, H * .07, '#fff', 'center', 800, 10);
    if (this.state === 'over') {
      if (this.mode === 'rhythm') results('Grade ' + this.grade, [this.score.toLocaleString() + ' points', Math.round(this.acc * 100) + '% hit · ' + this.perfect + ' perfect · max combo ' + this.maxCombo], this.isBest, '#ff7a3a');
      else results('Nice jam!', ['Thanks for playing', ''], false, '#3ac8ff');
    }
  }
};
glow(Drums, { strength: 0.26, radius: .35, threshold: 1.0, vignette: 0.4, sat: 1.14 });
