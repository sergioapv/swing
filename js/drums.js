// Air Drums: the phone is a drumstick. Point it at a drum and strike down; A is the kick pedal.
// Strikes are detected on the phone itself (instant) and every sound is ready in memory, so a hit is heard at once.
// Songs: rings shrink onto the drum to hit, on the beat, while a live band plays along (all of it synthesised, see stage-dsp.js). Free jam: no score.
import { THREE, view, ctx, inp, sfx, buzz, go, games, text, fit, plate, results, pop, toScreen, Particles, canvasTex,
  store, clamp, lerp, rand, D2R, AC, master, audio, getNoise, fx, quality, onContextRestored } from './core.js?v=33';
import { glow, reflections, beam, motes, Rings, sky, dot } from './look.js?v=33';
import { SynthSong } from './music.js?v=33';
import { loadModel, part } from './assets.js?v=33';
import { melt, Crew, Bank, audience, lay, SKINS, HAIRS, cardBoxes, overBox, drawCards } from './stage.js?v=33';
const [kitG, stageG, bandG] = await Promise.all([loadModel('drums/kit.glb'), loadModel('drums/stage.glb'), loadModel('drums/band.glb')]);
const V = (x, y, z) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c), TAU = Math.PI * 2, damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

// ---------- the songs (original). chords: [root, third, fifth…] as MIDI; mel: [16th step in four bars, MIDI, length]; charts: eight slots a bar ----------
//   h hi-hat  s snare  k kick  K kick + hi-hat  c crash  C kick + crash  r ride  R kick + ride  1 2 toms  f floor tom
const SONGS = [
  { id: 'porch', name: 'Porch Light', sub: 'Easy rock', bpm: 92, col: '#ff8a3a', wall: .04, style: 'rock', verse: [[45, 52, 57, 60], [41, 48, 53, 57], [48, 55, 60, 64], [43, 50, 55, 59]], chorus: [[41, 48, 53, 57], [48, 55, 60, 64], [43, 50, 55, 59], [45, 52, 57, 60]],
    mel: [[0, 69, 4], [4, 72, 4], [8, 77, 6], [14, 76, 2], [16, 76, 6], [22, 74, 2], [24, 72, 8], [32, 71, 4], [36, 74, 4], [40, 79, 6], [46, 77, 2], [48, 76, 8], [56, 72, 4], [60, 74, 4]], form: [['intro', 2], ['verse', 8], ['chorus', 8], ['solo', 4], ['chorus', 8], ['end', 1]],
    charts: { intro: ['........', 'h.h.h.h.'], verse: ['h.s.h.s.', 'h.s.h.s.', 'h.s.h.s.', 'h.s.1.f.'], chorus: ['C.s.h.s.', 'K.s.h.s.', 'K.s.h.s.', 'h.s.12f.'] } },
  { id: 'toast', name: 'Hot Toast', sub: 'Funky brass', bpm: 104, col: '#e83a8a', wall: .86, style: 'funk', verse: [[40, 56, 62, 67], [40, 56, 62, 67], [45, 55, 61, 66], [40, 56, 62, 67]], chorus: [[45, 55, 61, 64], [40, 56, 59, 62], [47, 57, 63, 66], [40, 56, 62, 67]],
    mel: [[0, 76, 2], [3, 79, 2], [6, 81, 3], [10, 79, 2], [12, 76, 3], [16, 74, 2], [19, 76, 5], [32, 78, 2], [35, 81, 2], [38, 83, 3], [42, 81, 2], [44, 78, 3], [48, 76, 2], [50, 74, 2], [52, 71, 2], [54, 74, 2], [56, 76, 6]], form: [['intro', 2], ['verse', 8], ['chorus', 8], ['verse', 4], ['solo', 4], ['chorus', 8], ['end', 1]],
    charts: { intro: ['........', 'h.h.h.sh'], verse: ['K.s.h.s.', 'h.s.k.s.', 'K.s.h.s.', 'K.s.1.2f'], chorus: ['C.s.K.s.', 'K.s.k.s.', 'K.s.K.s.', 'K.s.12f.'] } },
  { id: 'kite', name: 'Runaway Kite', sub: 'Fast and loud', bpm: 126, col: '#3a8aff', wall: .58, style: 'punk', verse: [[40, 47, 52, 55], [48, 55, 60, 64], [43, 50, 55, 59], [50, 57, 62, 66]], chorus: [[43, 50, 55, 59], [50, 57, 62, 66], [40, 47, 52, 55], [48, 55, 60, 64]],
    mel: [[0, 79, 4], [4, 78, 4], [8, 74, 8], [16, 78, 4], [20, 76, 4], [24, 69, 8], [32, 71, 4], [36, 74, 4], [40, 79, 6], [46, 81, 2], [48, 83, 8], [56, 81, 4], [60, 78, 4]], form: [['intro', 2], ['verse', 8], ['chorus', 8], ['verse', 8], ['solo', 4], ['chorus', 12], ['end', 1]],
    charts: { intro: ['........', 's.s.s.s.'], verse: ['K.s.k.s.', 'K.s.k.s.', 'K.s.kks.', 'K.s.1.2.'], chorus: ['C.s.kks.', 'R.s.k.s.', 'R.s.kks.', 's.1.2.f.'] } }
], WORD = { h: ['hihat'], s: ['snare'], k: ['kick'], K: ['kick', 'hihat'], c: ['crash'], C: ['kick', 'crash'], r: ['ride'], R: ['kick', 'ride'], 1: ['tom1'], 2: ['tom2'], f: ['floor'] };
const PLAY = { rock: { bass: 'x.x.x.x.x.x.x.x.', mute: 'x.x.x.x.x.x.x.x.', open: 'x.......x.....x.', org: 1 }, funk: { bass: 'x..o..x.x..x.o..', mute: '..x.xx..x.x..xx.', open: '', stab: '......x.....x...', org: 0 }, punk: { bass: 'x.x.x.x.x.x.x.x.', mute: 'x.x.x.x.x.x.x.x.', open: 'x.x.x.x.x.x.x.x.', org: 1 } };
let bank = null; const act = { bass: 0, gtr: 0, lead: 0, keys: 0 };
class BandSong extends SynthSong {      // keeps the clock of music.js; the notes come from the tables above
  constructor(def, jam) {
    super({ id: def.id, name: def.name, bpm: def.bpm, level: 0, root: 57, prog: [[0, 3, 7], [0, 3, 7], [0, 3, 7], [0, 3, 7]], seed: 1 }, { noDrums: true }); this.def = def; const spb = this.spb = 60 / def.bpm, bar = this.bar = spb * 4, s16 = spb / 4, ev = [], P = PLAY[def.style]; this.form = jam ? [['intro', 2], ...Array.from({ length: 6 }, () => [['verse', 8], ['chorus', 8]]).flat(), ['end', 1]] : def.form; this.secs = []; let b = 0;
    for (let k = 0; k < 4; k++) ev.push({ t: (k - 4) * spb, k: 'click' });
    for (const [sec, nb] of this.form) {
      this.secs.push({ sec, t0: b * bar, t1: (b + nb) * bar }); for (let i = 0; i < nb; i++, b++) {
        const t0 = b * bar, big = sec === 'chorus' || sec === 'solo', ch = (big ? def.chorus : def.verse)[i % 4], low = ch[0] - (ch[0] > 43 ? 12 : 0);
        if (sec === 'end') { ev.push({ t: t0, k: 'bass', m: def.chorus[3][0] - (def.chorus[3][0] > 43 ? 12 : 0), d: bar }); def.chorus[3].forEach(m => { ev.push({ t: t0, k: 'gtr', m, d: bar * 1.2, v: 1.1 }); ev.push({ t: t0, k: 'org', m: m + 12, d: bar }); }); continue; }
        for (let s = 0; s < 16; s++) { const t = t0 + s * s16, B = P.bass[s]; if (B !== '.') ev.push({ t, k: 'bass', m: low + (B === 'o' ? 12 : i % 4 === 3 && s >= 14 ? 2 : 0), d: s16 * 1.7 }); const str = big && P.open ? P.open : P.mute; if (str[s] === 'x') for (const [j, m] of (big && P.open ? ch.slice(0, 4) : def.style === 'funk' ? ch.slice(2) : ch.slice(0, 2)).entries()) ev.push({ t: t + j * .006, k: big && P.open ? 'gtr' : 'mute', m, d: big && P.open ? s16 * (def.style === 'punk' ? 1.9 : 7) : s16, v: s % 4 ? .8 : 1 }); if (P.stab && big && P.stab[s] === 'x') ch.slice(1).forEach(m => ev.push({ t, k: 'tpt', m: m + 12, d: s16 * 1.2, v: .7 })); if (s % 2 === 0) ev.push({ t, k: 'tamb', v: s % 4 ? .5 : 1 }); }
        if (P.org || big) ch.slice(1).forEach(m => ev.push({ t: t0, k: 'org', m: m + 12, d: bar * .97, v: big ? 1 : .6 })); if (sec === 'chorus' && !jam) for (const [st, m, len] of def.mel) if ((st >> 4) === i % 4) ev.push({ t: t0 + (st & 15) * s16, k: 'lead', m, d: len * s16 * .92 }); if (sec === 'solo') ev.push({ t: t0, k: 'clap2', d: bar });
      }
    }
    ev.sort((a, c) => a.t - c.t); this.events = ev; this.bars = b; this.duration = b * bar + 1.2; this.i = 0;
  }
  section(t = this.time()) { for (const s of this.secs) if (t < s.t1) return s; return this.secs[this.secs.length - 1]; }
  attach() {
    this.makeBus(); this.bus.gain.value = .92; const a = AC; this.gbus = a.createGain(); this.gbus.gain.value = this.def.style === 'funk' ? 1.4 : 3.4; const sh = a.createWaveShaper(), cv = new Float32Array(1025), D = this.def.style === 'punk' ? 3 : this.def.style === 'rock' ? 2 : .8; for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; cv[i] = Math.tanh(x * D) / Math.tanh(D); } sh.curve = cv; sh.oversample = '2x'; const lp = a.createBiquadFilter(), hp = a.createBiquadFilter(), g = a.createGain(); lp.type = 'lowpass'; lp.frequency.value = 4300; hp.type = 'highpass'; hp.frequency.value = 170; g.gain.value = this.def.style === 'funk' ? .75 : .36; this.gbus.connect(sh).connect(lp).connect(hp).connect(g).connect(this.bus);
    this.wet = a.createGain(); this.wet.gain.value = .1; const r = bank.room('room'); if (r) this.wet.connect(r).connect(this.bus); g.connect(this.wet); const st = this.time(); this.i = 0; while (this.i < this.events.length && this.events[this.i].t < st - .02) this.i++;
  }
  detach() { this.dropBus(); }
  pump() {
    if (!this.bus) return; const now = this.time(); while (this.i < this.events.length && this.events[this.i].t < now + .16) { const e = this.events[this.i++], at = Math.max(AC.currentTime, this.acAt(e.t)), B = bank, o = this.bus; if (e.t < now - .05) continue;
      if (e.k === 'click') B.hit('sticks', { v: .5, at, out: o }); else if (e.k === 'tamb') B.hit('tamb', { v: .1 * e.v, at, out: o, pan: .3 }); else if (e.k === 'bass') B.note('bass', e.m, { v: .24, at, dur: e.d, a: .003, r: .06, out: o }); else if (e.k === 'gtr') B.note('gtr', e.m, { v: .2 * e.v, at, dur: e.d, a: .002, r: .12, out: this.gbus }); else if (e.k === 'mute') B.note('mute', e.m, { v: .26 * e.v, at, dur: e.d, a: .002, r: .05, out: this.gbus }); else if (e.k === 'org') B.note('organ', e.m, { v: .08 * (e.v || 1), at, dur: e.d, a: .03, r: .12, out: o }); else if (e.k === 'tpt' || e.k === 'lead') { const n = this.def.style === 'funk' || e.k === 'tpt' ? 'tpt' : 'organ'; B.note(n, e.m, { v: (n === 'tpt' ? .3 : .26) * (e.v || 1), at, dur: e.d, a: .025, r: .1, lp: n === 'tpt' ? 5200 : 0, lp0: n === 'tpt' ? 1400 : 0, out: o }); }
      this.cues = this.cues || []; this.cues.push(e); }
  }
}

// ---------- scene: you sit on the drum riser at a festival, looking past the band at the crowd ----------
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x241236, 9, 38); const camera = new THREE.PerspectiveCamera(60, view.W / view.H, .05, 120); const CAM = V(0, 1.55, .82), AIM = V(0, .92, -.95);
sky(scene, { top: 0x07061e, mid: 0x2c1250, low: 0x8a3468, sun: 0xd8683a, sunDir: [.25, .02, -1], clouds: .42, cloudCol: 0x5a2a68, sunSize: 2 });
const ENV = { top: 0x6a4ac0, mid: 0x7a3a7a, ground: 0x2a1024, lamp: 0xfff0e0, lampPower: 13, intensity: .85 }; reflections(scene, ENV); onContextRestored(() => reflections(scene, ENV));
scene.add(new THREE.HemisphereLight(0xb89cff, 0x40182c, 1.0)); const key = new THREE.SpotLight(0xfff0dc, 21, 12, .75, .6, 1.2); key.position.set(.9, 4.3, 1.4); key.target.position.set(0, .7, -.9); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.001; key.shadow.normalBias = .012; key.shadow.camera.near = 1; key.shadow.camera.far = 9; scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0xff7ab0, 1.5); rim.position.set(-3, 3, -8); scene.add(rim); const colorLights = [0xff3a7a, 0x3ac8ff].map((c, i) => { const l = new THREE.PointLight(c, 0, 9, 1.4); l.position.set(i ? 2.4 : -2.4, 2.8, -2.4); scene.add(l); return l; });
scene.add(melt(part(stageG, 'stage'), { cheap: true, cast: false }));
const rug = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTex(512, 512, (c, w) => { const m = w / 2; c.fillStyle = '#5a1430'; c.fillRect(0, 0, w, w); const ringc = ['#e8a040', '#2a6a7a', '#f0d8a0', '#8a2040']; for (let r = 0; r < 4; r++) { c.strokeStyle = ringc[r]; c.lineWidth = r === 2 ? 5 : 11; c.beginPath(); c.arc(m, m, 236 - r * 46, 0, 7); c.stroke(); } for (let k = 0; k < 24; k++) { c.save(); c.translate(m, m); c.rotate(k / 24 * TAU); c.fillStyle = k % 2 ? '#e8a040' : '#2a8a8a'; c.beginPath(); c.moveTo(0, -206); c.lineTo(15, -176); c.lineTo(0, -150); c.lineTo(-15, -176); c.fill(); c.restore(); } for (let i = 0; i < 14000; i++) { c.fillStyle = Math.random() < .5 ? 'rgba(0,0,0,.12)' : 'rgba(255,220,180,.07)'; c.fillRect(rand(0, w), rand(0, w), 1.5, 4); } }) })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, .012, -.55); rug.receiveShadow = true; scene.add(rug);
const beams = Array.from({ length: 8 }, (_, i) => { const x = [-4.4, -3.2, -2, -.8, .8, 2, 3.2, 4.4][i]; return beam(scene, [x, 3.95, -4.9], [x, -1.5, -9.5], 0xffffff, .95, .1); });
motes(scene, 160, [-4, 4, .2, 4, -6, 0], { size: .016, opacity: .5, color: 0xffd8ff });
const spots = []; for (let r = 0; r < 9; r++) for (let i = 0; i < 27; i++) spots.push([(i - 13) * .64 + (r % 2) * .3 + rand(-.12, .12), -1.42 + r * .03, -6.3 - r * .72 + rand(-.12, .12), 0]); const people = audience(scene, spots, { palette: [0xff5a7a, 0x4ab8d8, 0xf0c050, 0x8a5ad8, 0xe8e0d8, 0x3a4a7a, 0x4ac08a], bright: .62, seated: false });
// further back: rows of silhouettes, a big wheel, and towers of light that jump with your drumming
const far = [0, 1, 2].map(r => { const t = canvasTex(1024, 128, (c, w, h) => { c.fillStyle = ['#2a1236', '#341844', '#40204e'][r]; for (let x = -10; x < w + 10; x += rand(11, 17)) { const y = rand(38, 58), s = rand(6.5, 8.5); c.beginPath(); c.arc(x, y, s, 0, 7); c.fill(); c.beginPath(); c.ellipse(x, y + 26, s * 1.9, 21, 0, 0, 7); c.fill(); if (Math.random() < .3) { c.lineWidth = 5; c.strokeStyle = c.fillStyle; c.beginPath(); c.moveTo(x + s, y + 14); c.lineTo(x + s + rand(0, 7), y - 22); c.stroke(); } } c.fillRect(0, 84, w, 60); }); t.wrapS = THREE.RepeatWrapping; t.repeat.x = 2.4 + r * .8; const m = new THREE.Mesh(new THREE.PlaneGeometry(46 + r * 14, 2.3), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .4, fog: false })); m.position.set(rand(-1, 1), -.45 + r * .38, -13.6 - r * 2.6); scene.add(m); return m; });
const field = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.MeshBasicMaterial({ color: 0x1c0c28, fog: false })); field.rotation.x = -Math.PI / 2; field.position.set(0, -1.05, -26); scene.add(field); const pit = new THREE.Mesh(new THREE.PlaneGeometry(40, 9), new THREE.MeshBasicMaterial({ color: 0x1c0c28, fog: false })); pit.rotation.x = -Math.PI / 2; pit.position.set(0, -1.4, -9); scene.add(pit); const wheel = new THREE.Group(); { const n = 48, b = new THREE.InstancedMesh(new THREE.SphereGeometry(.13, 6, 5), new THREE.MeshBasicMaterial({ fog: false }), n * 3), o = new THREE.Object3D(); for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) { const a = r < 2 ? i / n * TAU : Math.floor(i / 8) / 6 * TAU, R = r < 2 ? 4.6 - r * .7 : (i % 8) * .55; o.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); o.updateMatrix(); b.setMatrixAt(r * n + i, o.matrix); b.setColorAt(r * n + i, C([0xffd070, 0xff6a9a, 0x7ad8ff][r]).multiplyScalar(1.5)); } b.frustumCulled = false; wheel.add(b); wheel.position.set(9.5, 4.2, -27); scene.add(wheel); }
const BARS = 25, wall = new THREE.InstancedMesh(new THREE.BoxGeometry(.62, 1, .3), new THREE.MeshBasicMaterial({ fog: false }), BARS), _wo = new THREE.Object3D(), _wc = C(0); wall.position.set(0, .2, -22); wall.frustumCulled = false; scene.add(wall); const bars = Array.from({ length: BARS }, () => .2);
const rings = new Rings(scene, 12), sparks = new Particles(scene, 300, true), conf = new Particles(scene, 340, false), pyro = new Particles(scene, 420, true);

// ---------- the drum kit ----------
const grooves = canvasTex(256, 64, (c, w, h) => { for (let y = 0; y < h; y++) { const v = 120 + (Math.sin(y * 2.1) + Math.sin(y * .7)) * 24 + rand(-16, 16); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(0, y, w, 1); } for (let i = 0; i < 160; i++) { c.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.18)'; c.beginPath(); c.arc(rand(0, w), rand(0, h), rand(1, 3), 0, 7); c.fill(); } }), shine = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y++) { const v = rand(205, 255) | 0; c.fillStyle = `rgba(${v},${v * .9 | 0},${v * .7 | 0},.55)`; c.fillRect(0, y, w, 1); } const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(120,70,20,.35)'); g.addColorStop(.2, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
const brass = () => new THREE.MeshStandardMaterial({ color: 0xffc65a, metalness: .86, roughness: .24, bumpMap: grooves, bumpScale: 1.1, map: shine, side: THREE.DoubleSide, emissive: 0x000000 });
const headTex = canvasTex(256, 256, (c, w) => { const m = w / 2, g = c.createRadialGradient(m, m, 10, m, m, m); g.addColorStop(0, '#d8d0c2'); g.addColorStop(.35, '#efe9dd'); g.addColorStop(.9, '#f4efe6'); g.addColorStop(1, '#c4bcae'); c.fillStyle = g; c.fillRect(0, 0, w, w); for (let i = 0; i < 90; i++) { const a = rand(0, 7), r = Math.abs(rand(-1, 1) * rand(0, 1)) * 80; c.fillStyle = 'rgba(90,80,70,.10)'; c.beginPath(); c.ellipse(m + Math.cos(a) * r, m + Math.sin(a) * r, 5, 2.4, a, 0, 7); c.fill(); } });
const DRUMS = [
  { id: 'hihat', name: 'Hi-hat', pos: V(-.58, .98, -.52), r: .17, cym: true, col: '#ffd84a' },
  { id: 'snare', name: 'Snare', pos: V(-.22, .76, -.48), r: .19, col: '#ff5a7a' },
  { id: 'tom1', name: 'Tom 1', pos: V(.02, 1.0, -.82), r: .16, col: '#3ac8ff' },
  { id: 'tom2', name: 'Tom 2', pos: V(.33, 1.0, -.8), r: .16, col: '#7a8aff' },
  { id: 'floor', name: 'Floor tom', pos: V(.62, .66, -.45), r: .22, col: '#b07aff' },
  { id: 'crash', name: 'Crash', pos: V(-.5, 1.45, -.98), r: .26, cym: true, col: '#ffb03a' },
  { id: 'ride', name: 'Ride', pos: V(.78, 1.33, -.92), r: .28, cym: true, col: '#ffe27a' }
], byId = Object.fromEntries(DRUMS.map(d => [d.id, d]));
const flake = canvasTex(256, 256, (c, w) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, w); for (let i = 0; i < 9000; i++) { const v = rand(150, 255) | 0; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(rand(0, w), rand(0, w), 1.6, 1.6); } }, [3, 1]), shellM = new THREE.MeshPhysicalMaterial({ color: 0xd8203a, vertexColors: true, roughness: .26, metalness: .35, clearcoat: 1, clearcoatRoughness: .05, emissive: 0x000000 });
const kit = new THREE.Group(); scene.add(kit);
const lathe = (r, bell) => { const P = [[.012, .034], [bell * .5, .033], [bell * .85, .024], [bell, .012], [bell * 1.15, .006], [r * .6, -.002], [r * .9, -.012], [r, -.019], [r * .9, -.0145], [r * .6, -.005], [bell * 1.1, .003]].map(q => new THREE.Vector2(...q)); return new THREE.LatheGeometry(P, 64); };
for (const d of DRUMS) {
  const g = new THREE.Group(); g.position.copy(d.pos); d.base = d.cym ? .18 : d.id === 'snare' || d.id === 'floor' ? .12 : .35; g.rotation.x = d.base;
  if (d.cym) { d.mat = brass(); const c = new THREE.Mesh(lathe(d.r, d.r * .24), d.mat); c.castShadow = c.receiveShadow = true; g.add(c); d.top = c; if (d.id === 'hihat') { const l = new THREE.Mesh(lathe(d.r, d.r * .24), d.mat); l.rotation.x = Math.PI; l.position.y = -.032; g.add(l); } const nut = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .04, 10), new THREE.MeshStandardMaterial({ color: 0xeef1f6, metalness: .8, roughness: .2 })); nut.position.y = .05; g.add(nut); d.ax = d.az = d.vx = d.vz = 0; }
  else { const s = melt(part(kitG, d.id)); s.tint.material = shellM; g.add(s); d.head = new THREE.MeshStandardMaterial({ map: headTex, color: 0xd2ccc0, roughness: .6, emissive: C(d.col), emissiveIntensity: 0 }); const top = new THREE.Mesh(new THREE.CircleGeometry(d.r * .965, 40, 0, TAU), d.head); top.rotation.x = -Math.PI / 2; top.position.y = .001; top.receiveShadow = true; g.add(top); d.top = top; }
  kit.add(g); d.g = g; d.wob = 0; const n = 'st_' + d.id; if (part(kitG, n)) { const s = melt(part(kitG, n)); s.position.set(d.pos.x, 0, d.pos.z); kit.add(s); }
}
const kick = new THREE.Group(); kick.position.set(.17, .34, -1.02); { const k = melt(part(kitG, 'kick')); k.tint.material = shellM; kick.add(k); scene.add(kick); }
// approaching notes: a ring that closes on the drum and a ball of light that lands on it
const gemG = new THREE.IcosahedronGeometry(.036, 1), pool = Array.from({ length: 12 }, () => { const r = new THREE.Mesh(new THREE.TorusGeometry(1, .017, 6, 56), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })), b = new THREE.Mesh(gemG, new THREE.MeshBasicMaterial({ transparent: true })); r.visible = b.visible = false; scene.add(r, b); return { r, b }; });
const kickRing = new THREE.Mesh(new THREE.TorusGeometry(1, .02, 6, 56), new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0, depthTest: false })); kickRing.position.copy(kick.position).add(V(0, 0, .24)); scene.add(kickRing);
// drumstick (follows the phone) and the hand that holds it
const HAND0 = V(.08, 1.02, .1), stick = new THREE.Group(); scene.add(stick); { const s = melt(part(kitG, 'stick')); s.position.z = .02; stick.add(s); const h = part(bandG, 'hand').clone(), a = part(bandG, 'armLowSkin').clone(), sk = new THREE.MeshStandardMaterial({ color: 0xe0a478, roughness: .55 }), hg = new THREE.Group(); for (const o of [h, a]) { o.traverse(m => { if (m.isMesh) { m.material = sk; m.castShadow = true; } }); } h.rotation.set(Math.PI / 2, 0, 0); h.position.set(0, .012, .1); a.position.set(0, .012, .1); a.rotation.set(-Math.PI / 2 - .25, 0, 0); a.position.set(.02, -.045, .33); hg.add(h, a); hg.rotation.z = -.5; stick.add(hg); }

// ---------- the band ----------
const crew = new Crew(scene, bandG, 5, { cast: /x/ }), mk = (x, z, ry, hairPart, extra, cloth, s, h, torso = 'torsoTee') => { const p = crew.add({ at: [x, -.3, z], ry, legs: 'legsStand', torso, hairPart, extra, bare: true, cloth, skin: SKINS[s], hair: HAIRS[h], hip: .89, scale: 1.06 }); p.ry0 = ry; return p; };
const GTR = mk(-1.62, -2.7, .9, 'hairLong', null, 0x222230, 0, 7), BAS = mk(1.72, -2.75, -.95, 'hairCurly', null, 0xf0b030, 3, 0), KEY = mk(2.75, -3.5, -1.7, 'hairBun', 'glasses', 0x3aa890, 4, 2), VOX = mk(-.12, -3.85, Math.PI - .3, 'hairPony', null, 0xf04a6a, 5, 4); const gx = crew.give(GTR, 'guitar'), bx = crew.give(BAS, 'bassgtr'), kx = crew.give(KEY, 'keyboard', 'root'), mx = crew.give(VOX, 'mic', 'root');
const _o = V(0, 0, 0), _f1 = V(0, 0, 0), _u1 = V(0, 0, 1), _m1 = new THREE.Matrix4();
function band(dt, t, b, on, hype) {        // b: beat position
  const P = Math.sin(b * Math.PI) * .5, bounce = on ? Math.abs(Math.sin(b * Math.PI)) : Math.abs(Math.sin(t * 1.2)) * .15; for (const k in act) act[k] = Math.max(0, act[k] - dt * 6);
  for (const [i, p] of [GTR, BAS, KEY, VOX].entries()) { const jump = on && hype > .75 && i !== 2 ? Math.max(0, Math.sin(b * Math.PI + i)) * .16 : 0; p.hop = bounce * .035 + jump; p.lean = .05 + Math.sin(b * Math.PI * 2) * .035 * (on ? 1 : .2); p.side = P * .1; p.nod = on ? Math.sin(b * TAU) * .13 + .1 : .05; p.breath = Math.sin(t * 1.7 + i); p.turn = Math.sin(t * .5 + i * 2) * .3; p.ry = p.ry0 + Math.sin(t * .43 + i * 1.7) * .22; p.tilt = P * .1; }
  VOX.ry = VOX.ry0 + (Math.sin(t * .24) > .6 ? 1 : 0) * 0 + Math.sin(t * .31) * .35;
  for (const [p, x, len, a] of [[GTR, gx, .5, act.gtr], [BAS, bx, .66, act.bass]]) { const up = .2 + Math.sin(t * .8 + len) * .07; _o.set(-.07, .06, .16); _f1.set(1, up, .1); lay(x.m, _o, _f1, _u1.set(-.08, .12, 1)); p.hand[0].set(-.09, .09 + Math.sin(a * 9) * .05, .225); p.hand[1].set(-.07 + (.28 + len * .3 + Math.sin(Math.floor(b / 2) * 2.3) * .06), .06 + up * .5, .235); p.palm[1] = null; }
  kx.m.makeTranslation(0, .95, .46); KEY.lean = .14; const k = act.keys; KEY.hand[0].set(-.2 + Math.sin(b * 2.2) * .05, .1 + k * .02, .38); KEY.hand[1].set(.2 + Math.sin(b * 1.7) * .06, .1 + (1 - k) * .02, .38);
  mx.m.makeTranslation(0, 0, .3); VOX.hand[0].set(-.05, .43, .24); VOX.hand[1].set(hype > .6 ? .34 : .05, hype > .6 ? .8 + Math.sin(b * TAU) * .06 : .33, hype > .6 ? .1 : .25);
  for (const p of [GTR, BAS, KEY, VOX]) crew.pose(p); crew.flush();
}

// ---------- drum sounds: samples in memory; the old synth covers the first second while they are being made ----------
const VOL = { kick: 1, snare: .82, hihat: .34, tom1: .78, tom2: .8, floor: .92, crash: .5, ride: .42 }, PAN = { hihat: -.35, snare: -.1, tom1: 0, tom2: .2, floor: .4, crash: -.4, ride: .45 }; let wet = null;
function play(id, vel = 1) {
  const a = AC; if (!a || a.state !== 'running') return; const v = clamp(vel, .3, 1.3);
  if (bank && bank.has(id)) { if (!wet) { wet = a.createGain(); wet.gain.value = .16; const r = bank.room('room'); if (r) wet.connect(r).connect(master); } const o = { v: VOL[id] * v * v * .9 + .06, rate: 1 + rand(-.012, .012), pan: PAN[id] || 0, rr: id === 'snare' || id === 'hihat', lp: id === 'kick' ? 0 : 5000 + 13000 * clamp((v - .4) / .7, 0, 1) }; bank.hit(id, o); bank.hit(id, { ...o, out: wet, v: o.v * .5, lp: 6000 }); return; }
  const t = a.currentTime, out = master, nz = (dur, type, f, q, vol) => { const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(); s.buffer = getNoise(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q; g.gain.setValueAtTime(vol * v, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(fl).connect(g).connect(out); s.start(t, Math.random() * .5); s.stop(t + dur + .02); }, os = (f0, f1, dur, vol) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol * v, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02); };
  if (id === 'kick') os(160, 40, .4, 1); else if (id === 'snare') { nz(.2, 'bandpass', 2000, .7, .55); os(220, 160, .1, .35); } else if (id === 'hihat') nz(.06, 'highpass', 8000, 1, .3); else if (id === 'crash') nz(1.6, 'highpass', 4500, .7, .35); else if (id === 'ride') nz(1, 'highpass', 6000, .7, .16); else os({ tom1: 220, tom2: 170, floor: 110 }[id], { tom1: 130, tom2: 100, floor: 65 }[id], .45, .75);
}
let crowdS = null; function crowdSound(v) { if (!bank || !bank.has('crowd') || !AC || AC.state !== 'running') return; if (!crowdS) { crowdS = bank.hit('crowd', { v: .0001 }); } if (crowdS) crowdS.g.gain.setTargetAtTime(v, AC.currentTime, .4); } function crowdStop() { if (crowdS) { try { crowdS.g.gain.setTargetAtTime(0, AC.currentTime, .25); crowdS.stop(AC.currentTime + 1.5); } catch (_) { } crowdS = null; } }

const kitIcon = (s, t, k, c) => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, -s * .02, s * .4, s * .15, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.72)'; ctx.beginPath(); ctx.moveTo(-s * .4, 0); ctx.lineTo(-s * .4, s * .26); ctx.ellipse(0, s * .26, s * .4, s * .15, 0, Math.PI, 0, true); ctx.lineTo(s * .4, 0); ctx.ellipse(0, 0, s * .4, s * .15, 0, 0, Math.PI); ctx.fill(); ctx.strokeStyle = '#ffe0a8'; ctx.lineCap = 'round'; ctx.lineWidth = s * .055; for (const q of [-1, 1]) { const a = Math.max(0, Math.sin(t * 7 * (1 + k * .3) + (q > 0 ? 3.14 : 0))) * .5; ctx.save(); ctx.translate(q * s * .5, -s * .45); ctx.rotate(q * (-.75 + a)); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, s * .5); ctx.stroke(); ctx.restore(); } };
const CARDS = [...SONGS.map((s, i) => ({ id: s.id, name: s.name, sub: s.sub, col: s.col, icon: (z, t, k) => { kitIcon(z, t, k); for (let j = 0; j < 3; j++) { ctx.fillStyle = j <= i ? '#ffd84a' : 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.arc((j - 1) * z * .2, z * .56, z * .06, 0, 7); ctx.fill(); } } })), { id: 'jam', name: 'Free jam', sub: 'Play along, no score', col: '#2aa88a', icon: kitIcon }];
const _f = V(0, 0, 0), _d = V(0, 0, 0), _qh = new THREE.Quaternion(), _qh2 = new THREE.Quaternion(), _e = new THREE.Euler();
export const Drums = {
  id: 'drums', scene, camera,
  howto: {
    title: 'Air Drums', color: '#ff7a3a', pose: 'stick',
    phone: 'Air Drums: hold like a drumstick, screen up. Point at a drum and strike down. A = kick.',
    lines: [
      'Hold the phone like a drumstick: grip the bottom, screen up, top edge pointing at the TV.',
      'Point the stick at a drum (it lights up), then strike down with a quick flick of the wrist and stop.',
      'Press A for the kick drum.',
      'Songs: hit the drum when its ring closes on it. Fill the crowd meter for double points.',
      'Free jam: just play along with the band.'
    ]
  },
  enter() {
    this.stopSong(); Object.assign(this, { state: 'select', hover: -1, score: 0, combo: 0, maxCombo: 0, hits: 0, total: 0, notes: [], ni: 0, perfect: 0, flash: 0, aimed: null, hype: .3, fire: 0, t: 0, def: SONGS[0], sec: '', msg: null, swings: 0, last: {} }); this.palette(SONGS[0]); people.set({ energy: .25, arms: .15, clap: 0, stand: 1, sway: .3 }); people.snap(); if (AC) bank = Bank.get('drums');
  },
  begin() { audio(); bank = Bank.get('drums'); },
  exit() { this.stopSong(); crowdStop(); },
  stopSong() { if (this.song) { this.song.stop(); this.song = null; } },
  palette(s) { this.def = s; beams.forEach((b, i) => b.color(C(s.col).offsetHSL((i % 3 - 1) * .11, .1, .05))); shellM.color.set(s.col).multiplyScalar(.82); rim.color.set(s.col); },
  start(id) {
    audio(); bank = Bank.get('drums'); this.mode = id === 'jam' ? 'jam' : 'rhythm'; const s = SONGS.find(q => q.id === id) || SONGS[1]; this.palette(s); this.state = 'play'; Object.assign(this, { score: 0, combo: 0, maxCombo: 0, hits: 0, perfect: 0, hype: .35, fire: 0, sec: '', id2: id, t: 0, soloHits: 0, swings: 0 });
    this.song = new BandSong(s, id === 'jam'); this.notes = this.mode === 'rhythm' ? this.makeNotes(this.song) : []; this.total = this.notes.length; this.song.start(this.song.spb * 4 + .9);
  },
  makeNotes(song) {
    const N = []; let b = 0; for (const [sec, nb] of song.form) for (let i = 0; i < nb; i++, b++) { if (sec === 'solo') continue; if (sec === 'end') { N.push({ t: b * song.bar, d: 'crash' }, { t: b * song.bar, d: 'kick' }); continue; } const L = song.def.charts[sec], row = L[i % L.length]; for (let k = 0; k < 8; k++) for (const d of WORD[row[k]] || []) N.push({ t: b * song.bar + k * song.spb / 2, d }); }
    return N.map(n => ({ ...n, done: false }));
  },
  press(k) {
    if (this.state === 'select') { if (k === 'b') { go(games.menu); return; } const c = CARDS[this.hover]; if (c) this.start(c.id); return; }
    if (this.state === 'over') { if (this.t < .8) return; if (k === 'a') this.enter(); else go(games.menu); return; }
    if (k === 'b') { if (this.mode === 'jam' || this.state === 'play') this.finish(true); return; }
    if (k === 'a') { if (inp.mode === 'mouse') this.onHit(800); else this.strike('kick', 1); }
  },
  onKey(k) { if (k === 'k' && this.state === 'play') this.strike('kick', 1); },
  // which drum the stick points at
  aimedDrum(q = inp.q) {
    if (inp.touch) {                                        // on the phone's own screen: the drum under your finger
      let b = null, bd = view.H * .27; for (const d of DRUMS) { _d.copy(d.pos).project(this.camera); const D = Math.hypot((_d.x + 1) / 2 * view.W - inp.mx, (1 - _d.y) / 2 * view.H - inp.my); if (D < bd) { bd = D; b = d; } } this.lastAim = b; return b;
    }
    const f = _f.set(0, 0, -1).applyQuaternion(q), h = this.hand || HAND0; let best = null, ba = 1e9;
    for (const d of DRUMS) { const a = f.angleTo(_d.subVectors(d.pos, h).normalize()) - (d === this.lastAim ? 6 * D2R : 0); if (a < ba) { ba = a; best = d; } }      // the drum you're already on gets a 6° bonus, so pointing between two drums doesn't flicker
    this.lastAim = ba < 34 * D2R ? best : null; return this.lastAim;
  },
  onHit(v) {
    if (this.state !== 'play') return;
    // aim with the newest reading from the phone (the moment the stick stopped), not the smoothed playback, which still shows the stick on its way down
    const B = inp.sb && inp.sb.buf, last = B && B[B.length - 1], q = last ? _qh.copy(inp.qCal).multiply(last.q) : inp.q, d = this.aimedDrum(q); if (d) this.strike(d.id, clamp(v / 1100, .45, 1.2));
  },
  strike(id, vel) {
    play(id, vel); buzz(id === 'kick' ? 25 : 10); this.swings++; const d = byId[id];
    fx.hit((id === 'kick' ? .5 : .28) * vel, { dir: [0, id === 'kick' ? 1 : -1], stop: 0 }); people.excite(.25 + vel * .3);
    { const c = d ? clamp(Math.round((d.pos.x + 1) / 2 * (BARS - 1)), 0, BARS - 1) : BARS >> 1, w = d ? 4 : 12; for (let i = 0; i < BARS; i++) bars[i] = Math.max(bars[i], (5 * vel) * Math.max(0, 1 - Math.abs(i - c) / w)); }
    if (d) { d.wob = 1; if (d.cym) { d.vx += (d.id === 'hihat' ? 2 : 5.5) * vel; d.vz += rand(-2.4, 2.4) * vel; } rings.spawn(_d.copy(d.pos).add(V(0, .02, 0)), { color: d.col, r: d.r * 1.9, d: .35, quat: _qh2.setFromEuler(_e.set(d.base - Math.PI / 2, 0, 0)) }); sparks.spawn(_d, 9, [d.col, '#ffffff'], 1.7, .018, -3, .35); } else this.kickT = 1;
    this.flash = Math.max(this.flash, .6 * vel); colorLights.forEach((l, i) => { if (d) l.color.set(d.col); l.intensity = Math.max(l.intensity, 16 * vel); }); if (this.mode !== 'rhythm' || !this.song) return;
    const st = this.song.time(), p = d ? toScreen(d.pos, camera) : { x: view.W / 2, y: view.H * .85 };
    if (this.song.section(st).sec === 'solo' && st > this.song.section(st).t0) { if (this.soloHits < 60) { this.soloHits++; this.score += 25; this.hype = Math.min(1, this.hype + .02); if (this.soloHits % 5 === 0) pop(p.x, p.y - 40, ['Yeah!', 'Wow!', 'Go!', 'Wild!'][(this.soloHits / 5) % 4 | 0], '#ffd84a', view.H * .06); } return; }
    // match the nearest open note for this drum
    let best = null, bd = 1; for (const n of this.notes) { if (n.done || n.d !== id) continue; const dt = Math.abs(n.t - st); if (dt < bd) { bd = dt; best = n; } if (n.t > st + .3) break; }
    if (best && bd < .14) {
      best.done = true; this.hits++; this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo); const perf = bd < .055; if (perf) this.perfect++; this.hype = Math.min(1, this.hype + (perf ? .026 : .014)); if (this.hype >= 1 && !this.fire) { this.fire = 1; this.say('Crowd on fire! Double points'); this.jets(); }
      this.score += (perf ? 100 : 50) * (1 + Math.min(3, Math.floor(this.combo / 10))) * (this.fire ? 2 : 1); pop(p.x, p.y - 40, perf ? 'Perfect' : 'Good', perf ? '#7ef0a4' : '#ffffff', view.H * (perf ? .058 : .048)); if (perf && d) sparks.spawn(d.pos, 10, ['#7ef0a4', '#ffffff'], 2.2, .02, -2, .4); if (this.combo && this.combo % 25 === 0) { this.say(this.combo + ' in a row!'); this.jets(); }
    } else { this.combo = 0; this.hype = Math.max(0, this.hype - .02); }
  },
  say(s) { this.msg = { s, t: 0 }; },
  jets() { for (const x of [-4.4, -2.2, 2.2, 4.4]) pyro.spawn(V(x, -.1, -5.1), 40, ['#ffd84a', '#ff8a2a', '#ffffff', this.def.col], 4.6, .09, -1.4, .9); people.excite(1); if (AC && AC.state === 'running') { const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(), t = AC.currentTime; s.buffer = getNoise(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = .5; g.gain.setValueAtTime(.22, t); g.gain.exponentialRampToValueAtTime(.001, t + .7); s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + .75); } },
  show(dt, t) {                 // everything that moves by itself
    const st = this.song ? this.song.time() : -9, on = this.state === 'play' && st > 0, spb = this.song ? this.song.spb : .6, b = on ? st / spb : t * .9, hy = this.state === 'over' ? .9 : on ? this.hype : .3, pulse = on ? Math.pow(1 - (b % 1), 3) : 0; this.b = b;
    if (this.song && this.song.cues) { const Q = this.song.cues; while (Q.length && Q[0].t <= st) { const k = Q.shift().k; if (k === 'gtr' || k === 'mute') act.gtr = 1; else if (k === 'bass') act.bass = 1; else if (k === 'org' || k === 'tpt') act.keys = 1; } } band(dt, t, b, on, hy);
    people.set({ energy: .12 + hy * .8, arms: hy > .8 || this.sec === 'solo' ? .85 : hy > .5 ? .4 : .12, clap: this.sec === 'solo' ? 1 : hy > .35 && this.sec === 'verse' ? .6 : 0, stand: 1, sway: this.sec === 'intro' ? .6 : .15 }); people.update(dt, t, on ? Math.abs(Math.sin(b * Math.PI)) : Math.abs(Math.sin(t * 2)) * .4); rings.update(dt); sparks.update(dt); conf.update(dt); pyro.update(dt); far.forEach((m, i) => { m.position.y = -.45 + i * .38 + (on ? Math.abs(Math.sin(b * Math.PI + i)) * .12 * hy : 0); }); wheel.rotation.z = t * .06;
    beams.forEach((q, i) => { const s = i % 2 ? 1 : -1, f = Math.floor(b / 8) % 3; q.cone.rotation.set(f === 1 ? .3 + Math.sin(b * .4) * .35 : .75 + Math.sin(t * .7 + i) * .3, 0, f === 2 ? s * (.1 + .5 * Math.abs(Math.sin(b * .39))) : Math.sin(t * .8 + i * .8) * .5); q.set(.035 + hy * .05 + pulse * .05 + (this.flash || 0) * .06); });
    for (let i = 0; i < BARS; i++) { bars[i] = Math.max(.3, bars[i] - dt * 8); const h = bars[i] + Math.abs(Math.sin(t * 2 + i * .8)) * .5 + pulse * .6; _wo.position.set((i - (BARS - 1) / 2) * 1.02, h / 2, 0); _wo.scale.set(1, h, 1); _wo.updateMatrix(); wall.setMatrixAt(i, _wo.matrix); wall.setColorAt(i, _wc.setHSL((this.def.wall + i / BARS * .3) % 1, .9, .42 + (this.flash || 0) * .2)); } wall.instanceMatrix.needsUpdate = wall.instanceColor.needsUpdate = true;
    // your stick: hand drifts towards where you point
    const f = _f.set(0, 0, -1).applyQuaternion(inp.q); this.hand = (this.hand || V(0, 0, 0)).set(HAND0.x + clamp(f.x, -1, 1) * .22, HAND0.y + clamp(f.y, -.8, .8) * .14, HAND0.z); stick.position.copy(this.hand); stick.quaternion.copy(inp.q); stick.visible = !inp.touch;
    const aimed = this.state === 'play' ? this.aimedDrum() : null;
    for (const d of DRUMS) {
      d.wob = Math.max(0, d.wob - dt * 5); const lit = d === aimed;
      if (d.cym) { const w = d.id === 'hihat' ? 26 : 9.4, z = d.id === 'hihat' ? 7 : 1.15; d.vx -= (w * w * d.ax + z * d.vx) * dt; d.vz -= (w * w * d.az + z * d.vz) * dt; d.ax += d.vx * dt; d.az += d.vz * dt; d.g.rotation.x = d.base + clamp(d.ax, -.6, .6); d.g.rotation.z = clamp(d.az, -.5, .5); d.mat.emissive.setHex(lit ? 0x5a3400 : 0); if (d.id === 'hihat') d.top.position.y = Math.sin(d.wob * 9) * d.wob * .008; }
      else { d.top.position.y = .001 - Math.sin(d.wob * 14) * d.wob * .009; d.g.position.y = d.pos.y - d.wob * .008; d.head.emissiveIntensity = d.wob * .9 + (lit ? .3 : 0); }
    }
    this.kickT = Math.max(0, (this.kickT || 0) - dt * 6); kick.scale.set(1 + this.kickT * .03, 1 + this.kickT * .03, 1 + this.kickT * .07); colorLights.forEach(l => { l.intensity = Math.max(0, l.intensity - dt * 46); }); this.flash = Math.max(0, (this.flash || 0) - dt * 3); if (this.msg && (this.msg.t += dt) > 1.6) this.msg = null;
    const sel = this.state === 'select', over = this.state === 'over'; _d.copy(CAM); if (sel) _d.set(Math.sin(t * .16) * 1.5, 1.95 + Math.sin(t * .2) * .15, 1.7); else if (over) _d.set(Math.sin(t * .2) * .8, 1.9, 1.35); const e = 1 - Math.exp(-dt * 2.2); this.cp = this.cp || _d.clone(); this.cp.lerp(_d, e); camera.position.copy(this.cp); camera.position.y += pulse * .004 * hy; this.look = (this.look || AIM.clone()).lerp(_d.copy(AIM).setY(sel || over ? .98 : AIM.y), e); camera.lookAt(this.look);
  },
  update(dt, t) {
    this.t += dt; this.show(dt, t);
    if (this.state === 'select') { const h = overBox(cardBoxes(4)); if (h !== this.hover) { if (h >= 0) { sfx.blip(); if (SONGS[h]) this.palette(SONGS[h]); } this.hover = h; } return; }
    if (this.state === 'over') { if (Math.random() < dt * 3 && this.grade !== 'D' && this.t < 5) conf.spawn(V(rand(-2, 2), 3, rand(-3, -1.5)), 20, [this.def.col, '#ffd84a', '#ffffff', '#7ef0a4'], 2.4, .06, -2, 3); return; }
    if (this.state !== 'play') return; const st = this.song.time(), sec = this.song.section(st); crowdSound(.02 + this.hype * .07); if (sec.sec !== this.sec && st >= sec.t0) { if (sec.sec === 'solo') this.say('Solo! Go wild!'); else if (sec.sec === 'chorus') { this.jets(); } this.sec = sec.sec; }
    let i = 0; this.kickCue = 0; kickRing.material.opacity = 0;
    for (const n of this.notes) {
      if (n.done) continue; const dtn = n.t - st; if (dtn < -.16) { n.done = true; this.combo = 0; this.hype = Math.max(0, this.hype - .035); if (this.hype < .7) this.fire = 0; continue; } if (dtn > 1.35) break; const k = clamp(dtn / 1.25, 0, 1);
      if (n.d === 'kick') { if (1 - k > this.kickCue) { this.kickCue = 1 - k; kickRing.material.opacity = (1 - k) * .85; kickRing.scale.setScalar(.31 * (1 + k * 1.2)); } continue; } if (i >= pool.length) continue;
      const d = byId[n.d], q = pool[i++]; q.r.visible = q.b.visible = true; q.r.material.color.set(d.col); q.r.material.opacity = (1 - k) * .95; q.r.rotation.set(d.base + Math.PI / 2, 0, 0); q.r.position.copy(d.pos); q.r.position.y += .012; q.r.scale.setScalar(d.r * (1 + k * 1.5)); const e = k * k; q.b.material.color.set(d.col).multiplyScalar(1.6); q.b.material.opacity = Math.min(1, (1 - k) * 4); q.b.position.set(d.pos.x * (1 + k * 1.1), d.pos.y + Math.sin(k * Math.PI * .5) * .75 + .03, d.pos.z - e * 2.4); q.b.scale.setScalar(1 + (1 - k) * .25);
    }
    for (; i < pool.length; i++) pool[i].r.visible = pool[i].b.visible = false; if (st > this.song.duration) this.finish();
  },
  idle(dt, t) { this.show(dt, t); },
  finish(early) {
    this.stopSong(); pool.forEach(q => { q.r.visible = q.b.visible = false; }); kickRing.material.opacity = 0; this.state = 'over'; this.t = 0; this.sec = ''; this.acc = this.total ? this.hits / this.total : 0; this.grade = this.mode !== 'rhythm' ? '' : this.acc > .95 ? 'S' : this.acc > .85 ? 'A' : this.acc > .7 ? 'B' : this.acc > .5 ? 'C' : 'D'; crowdSound(this.mode === 'jam' ? .16 : .05 + this.acc * .3); setTimeout(crowdStop, 4200); if (this.grade !== 'D') this.jets();
    this.isBest = this.mode === 'rhythm' && this.score > store.get('drums-' + this.id2); if (this.isBest) store.set('drums-' + this.id2, this.score); if (this.mode === 'rhythm' && this.score > store.get('drums')) store.set('drums', this.score);
  },
  draw2d(t) {
    const { W, H } = view;
    if (this.state === 'select') { drawCards(CARDS.map((c, i) => ({ ...c, note: i < 3 && store.get('drums-' + c.id) ? 'Best ' + store.get('drums-' + c.id).toLocaleString() : '' })), cardBoxes(4), this.hover, t, { title: 'Air Drums', sub: 'Pick a song. The band is waiting for you', col: '#ffd84a', ink: '20,8,36' }); return; }
    if (this.state === 'over') { if (this.mode === 'rhythm') results(this.grade === 'S' ? 'Rock legend!' : 'Grade ' + this.grade, [this.score.toLocaleString() + ' points', this.def.name, Math.round(this.acc * 100) + '% hit · ' + this.perfect + ' perfect · best run ' + this.maxCombo], this.isBest, this.def.col); else results('Nice jam!', ['Thanks for playing', this.swings + ' hits'], false, '#2aa88a'); return; }
    if (this.flash > 0) { ctx.fillStyle = `rgba(255,180,120,${this.flash * .05})`; ctx.fillRect(0, 0, W, H); } const st = this.song.time();
    if (this.mode === 'rhythm') {
      const x = inp.touch ? W * .13 : H * .03; plate(x, H * .03, H * .34, H * .15, H * .035, .66); text(this.score.toLocaleString(), x + H * .025, H * .085, H * .068, '#fff', 'left', 800); text(this.combo > 1 ? this.combo + ' in a row' + (this.combo >= 10 ? ' · ×' + (1 + Math.min(3, Math.floor(this.combo / 10))) : '') : this.def.name, x + H * .025, H * .146, H * .034, this.combo > 1 ? '#ffd84a' : '#d8c8ff', 'left', 700);
      const w = H * .52, bx = W / 2 - w / 2, by = H * .035; plate(bx - H * .02, by - H * .012, w + H * .04, H * .062, H * .03, .66); const g = ctx.createLinearGradient(bx, 0, bx + w, 0); g.addColorStop(0, '#ff5a7a'); g.addColorStop(.6, '#ffb03a'); g.addColorStop(1, '#7ef0a4'); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(bx, by, w, H * .02); ctx.fillStyle = this.fire ? (Math.sin(t * 16) > 0 ? '#fff' : '#ffd84a') : g; ctx.fillRect(bx, by, w * this.hype, H * .02); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(bx, by + H * .028, w, H * .008); ctx.fillStyle = '#d8c8ff'; ctx.fillRect(bx, by + H * .028, w * clamp(st / this.song.duration, 0, 1), H * .008); text(this.fire ? 'DOUBLE POINTS' : 'Crowd', W / 2, H * .115, H * .032, this.fire ? '#ffd84a' : '#e8dcff', 'center', 700, H * .007);
      const k = this.kickCue || 0, kx = inp.touch ? W * .5 : W / 2, ky = H * .9, r = H * .042; if (!inp.touch) { ctx.fillStyle = this.kickT > 0 ? '#ffd84a' : 'rgba(20,8,36,.7)'; ctx.beginPath(); ctx.arc(kx, ky, r, 0, 7); ctx.fill(); ctx.lineWidth = H * .008; ctx.strokeStyle = `rgba(255,216,74,${.25 + k * .75})`; ctx.beginPath(); ctx.arc(kx, ky, r + (1 - k) * H * .06, 0, 7); ctx.stroke(); text('A', kx, ky + H * .004, H * .046, this.kickT > 0 ? '#3a1810' : '#fff', 'center', 800); text('Kick', kx, ky + H * .068, H * .028, '#ffe8b0', 'center', 700, H * .006); }
    } else { plate(H * .03, H * .03, H * .46, H * .08, H * .035, .66); text('Free jam · B to finish', H * .055, H * .072, H * .038, '#fff', 'left', 700); }
    const aimed = this.lastAim; if (aimed && !inp.touch) { const p = toScreen(_d.copy(aimed.pos).add(V(0, 0, aimed.r)), camera); text(aimed.name, p.x, p.y + H * .045, H * .034, aimed.col, 'center', 800, H * .008); }
    if (st < 0) { const n = Math.ceil(-st / this.song.spb); text(n > 4 ? this.def.name : String(5 - n), W / 2, H * .34, H * (n > 4 ? .1 : .17), n > 4 ? this.def.col : '#ffd84a', 'center', 800, H * .018); if (n > 4) text('Hit each drum when its ring closes', W / 2, H * .44, H * .042, '#fff', 'center', 700, H * .009); }
    if (this.msg) { const k = Math.min(1, this.msg.t * 7); ctx.globalAlpha = clamp((1.6 - this.msg.t) * 3, 0, 1); text(this.msg.s, W / 2, H * .24, H * .085 * (1.4 - .4 * k), '#ffd84a', 'center', 800, H * .016); ctx.globalAlpha = 1; }
  }
};
glow(Drums, { strength: .3, radius: .45, threshold: .95, vignette: .38, sat: 1.14 });
