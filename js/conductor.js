// Conductor: the phone is the baton. Every downward beat you give is one beat of the music: beat faster and the orchestra
// speeds up, beat bigger and it plays louder, stop and it holds. Point at a section and press A to cue it in.
import { THREE, view, ctx, inp, sfx, buzz, go, games, text, rrect, results, pop, toScreen, pointer, canvasTex, store, clamp, lerp, rand,
  noise, AC, master, audio, getNoise, fx } from './core.js?v=18';
import { glow, reflections, motes, beam, crowd as makeCrowd, Rings } from './look.js?v=18';

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// ---------- the music (all public domain), in beats ----------
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = s => { const m = /^([A-G])(#|b)?(\d)$/.exec(s); return SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (m[3] * 1 + 1) * 12; };
// "F#4 G4:.5 -:1" → [[beat, length, midi], ...]
function line(str, unit = 1) { let b = 0; const out = []; for (const tk of str.trim().split(/\s+/)) { if (tk === '|') continue; const [n, d] = tk.split(':'), L = d ? +d : unit; if (n !== '-') out.push([b, L, midi(n)]); b += L; } out.len = b; return out; }
const CH = { D: [50, 57, 62, 66], A: [45, 57, 61, 64], A7: [45, 55, 61, 64], Bm: [47, 54, 59, 62], E: [40, 56, 59, 64], G: [43, 55, 59, 62], C: [48, 55, 60, 64], F: [41, 57, 60, 65], G7: [43, 53, 59, 62], F_: [41, 53, 57, 60], Fs: [42, 54, 58, 61], Em: [40, 55, 59, 64], Bmi: [35, 54, 59, 62], Gmi: [43, 55, 58, 62] };
function compose(def) {          // lays phrases one after another; each: { mel, ch: [[chord, beats]...], who, up, style, tempo, dyn, cue }
  const ev = [], marks = []; let at = 0;
  for (const p of def.phrases) {
    const m = p.mel; for (const [who, up, vol] of p.who) for (const [b, d, n] of m) ev.push({ b: at + b, d, n: n + (p.tr || 0) + up, s: who, v: vol, lead: true });
    let c = 0; for (const [name, len] of p.ch) {
      const [bass, ...up] = CH[name].map(x => x + (p.tr || 0));
      if (p.style === 'march') for (let k = 0; k < len; k++) { ev.push({ b: at + c + k, d: .45, n: k % 2 ? bass + 7 : bass, s: 'cello', v: .7, short: true }); up.forEach(n => ev.push({ b: at + c + k + .5, d: .3, n, s: p.pad || 'wind', v: .28, short: true })); }
      else if (p.style === 'pluck') for (let k = 0; k < len; k++) { ev.push({ b: at + c + k, d: .3, n: k % 2 ? bass + 7 : bass, s: 'cello', v: .75, short: true, pz: true }); }
      else { ev.push({ b: at + c, d: len * .98, n: bass, s: 'cello', v: .7 }); up.forEach(n => ev.push({ b: at + c, d: len * .98, n, s: p.pad || 'violin', v: .26 })); }
      if (p.timp) for (let k = 0; k < len; k += p.timp) ev.push({ b: at + c + k, d: .4, n: bass < 41 ? bass + 12 : bass, s: 'timp', v: .8 });
      c += len;
    }
    marks.push({ b: at, tempo: p.tempo, dyn: p.dyn, cue: p.cue }); at += m.len;
  }
  ev.sort((a, b) => a.b - b.b); return { ...def, ev, marks, len: at };
}
const O1 = line('F#4 F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 | F#4:1.5 E4:.5 E4:2'), O2 = line('F#4 F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 | E4:1.5 D4:.5 D4:2'), O3 = line('E4 E4 F#4 D4 | E4 F#4:.5 G4:.5 F#4 D4 | E4 F#4:.5 G4:.5 F#4 E4 | D4 E4 A3:2');
const oc1 = [['D', 4], ['A7', 4], ['D', 4], ['A', 4]], oc2 = [['D', 4], ['A7', 4], ['D', 2], ['Bm', 2], ['A7', 2], ['D', 2]], oc3 = [['A', 2], ['D', 2], ['A', 2], ['D', 2], ['A', 2], ['Fs', 2], ['Bm', 1], ['E', 1], ['A', 2]];
const K1 = line('B3 C#4 D4 E4 F#4 D4 F#4:1 | F4 C#4 F4:1 E4 C4 E4:1 | B3 C#4 D4 E4 F#4 D4 F#4 B4 | A4 F#4 D4 F#4 A4:2', .5), K2 = line('F#4 G#4 A#4 B4 C#5 A#4 C#5:1 | D5 A#4 D5:1 C#5 A#4 C#5:1 | F#4 G#4 A#4 B4 C#5 A#4 C#5:1 | D5 A#4 D5:1 C#5:2', .5);
const kc1 = [['Bmi', 4], ['Fs', 2], ['C', 2], ['Bmi', 4], ['D', 4]], kc2 = [['Fs', 4], ['Gmi', 2], ['Fs', 2], ['Fs', 4], ['Gmi', 2], ['Fs', 2]];
const C1 = line('C5:2 | D5 F5 E5 D5 | G5:1 G5:1 | G5 A5 E5 F5 | D5:1 D5:1 | D5 F5 E5 D5 | C5 C6 B5 A5 | G5 F5 E5 D5', .5), C2 = line('C5:2 | D5 F5 E5 D5 | G5:1 G5:1 | G5 A5 E5 F5 | D5:1 D5:1 | D5 F5 E5 D5 | C5 G5 D5 E5 | C5:2', .5);
const cc1 = [['C', 2], ['G7', 2], ['C', 2], ['F', 2], ['G7', 2], ['G7', 2], ['C', 2], ['G7', 2]], cc2 = [['C', 2], ['G7', 2], ['C', 2], ['F', 2], ['G7', 2], ['G7', 2], ['G7', 2], ['C', 2]];
const PIECES = [
  compose({ id: 'ode', name: 'Ode to Joy', by: 'Beethoven', level: 'Easy', col: '#ffd84a', phrases: [
    { mel: O1, ch: oc1, who: [['cello', 0, 1]], pad: 'cello', tempo: 92, dyn: .3 }, { mel: O2, ch: oc2, who: [['cello', 0, .8], ['violin', 0, .8]], tempo: 92, dyn: .4, cue: 'violin' },
    { mel: O3, ch: oc3, who: [['wind', 12, .9], ['violin', 0, .4]], tempo: 96, dyn: .5, cue: 'wind' }, { mel: O2, ch: oc2, who: [['violin', 12, .8], ['wind', 12, .6]], tempo: 100, dyn: .6 },
    { mel: O3, ch: oc3, who: [['violin', 12, .7], ['cello', 0, .5]], pad: 'wind', tempo: 104, dyn: .45 }, { mel: O1, ch: oc1, who: [['brass', 0, 1], ['violin', 12, .7]], style: 'march', timp: 2, tempo: 112, dyn: .85, cue: 'brass' },
    { mel: O2, ch: oc2, who: [['brass', 0, 1], ['violin', 12, .8], ['wind', 24, .3]], style: 'march', timp: 1, tempo: 112, dyn: 1 }] }),
  compose({ id: 'king', name: 'Mountain King', by: 'Grieg', level: 'Medium', col: '#7ef0a4', phrases: [
    { mel: K1, ch: kc1, who: [['cello', -12, 1]], style: 'pluck', tempo: 76, dyn: .15 }, { mel: K1, ch: kc1, who: [['cello', -12, .9], ['wind', -12, .5]], style: 'pluck', tempo: 80, dyn: .2, cue: 'wind' },
    { mel: K2, ch: kc2, who: [['violin', 0, .8]], style: 'pluck', tempo: 88, dyn: .35, cue: 'violin' }, { mel: K1, ch: kc1, who: [['violin', 0, .8], ['wind', 12, .5]], style: 'march', tempo: 98, dyn: .5 },
    { mel: K2, ch: kc2, who: [['wind', 0, .8], ['violin', 0, .7]], style: 'march', timp: 2, tempo: 110, dyn: .65 }, { mel: K1, ch: kc1, who: [['brass', 0, 1], ['violin', 12, .8]], style: 'march', timp: 1, tempo: 124, dyn: .85, cue: 'brass' },
    { mel: K2, ch: kc2, who: [['brass', 0, .9], ['violin', 12, .8], ['wind', 12, .5]], style: 'march', timp: 1, tempo: 138, dyn: .95 }, { mel: K1, ch: kc1, who: [['brass', 0, 1], ['violin', 12, .9], ['wind', 24, .4]], style: 'march', timp: .5, tempo: 150, dyn: 1 }] }),
  compose({ id: 'cancan', name: 'Can-Can', by: 'Offenbach', level: 'Fast', col: '#ff7aa8', phrases: [
    { mel: C1, ch: cc1, who: [['wind', 0, .9]], style: 'pluck', tempo: 116, dyn: .4 }, { mel: C2, ch: cc2, who: [['wind', 0, .8], ['violin', 0, .6]], style: 'march', tempo: 120, dyn: .5, cue: 'violin' },
    { mel: C1, ch: cc1, tr: 5, who: [['violin', 0, .9]], style: 'march', tempo: 126, dyn: .55 }, { mel: C2, ch: cc2, tr: 5, who: [['violin', 0, .8], ['brass', -12, .7]], style: 'march', timp: 2, tempo: 130, dyn: .75, cue: 'brass' },
    { mel: C1, ch: cc1, who: [['cello', -12, .9], ['wind', 0, .5]], style: 'march', tempo: 124, dyn: .4, cue: 'cello' }, { mel: C1, ch: cc1, who: [['brass', -12, .9], ['violin', 0, .9]], style: 'march', timp: 1, tempo: 138, dyn: .9 },
    { mel: C2, ch: cc2, who: [['brass', -12, 1], ['violin', 0, .9], ['wind', 12, .4]], style: 'march', timp: 1, tempo: 146, dyn: 1 }] })
];

// ---------- the players' sound ----------
let hall = null, bus = null;
function setupSound() {
  if (!AC || !master || bus) return;
  const n = AC.sampleRate * 2.2 | 0, ir = AC.createBuffer(2, n, AC.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.8) * (i < 900 ? i / 900 : 1); }
  bus = AC.createGain(); bus.gain.value = 1.35; hall = AC.createConvolver(); hall.buffer = ir; const wet = AC.createGain(), hp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180; wet.gain.value = .4; bus.connect(master); bus.connect(hp).connect(hall).connect(wet).connect(master);
}
function sound(e, t, dur, dyn, cued) {
  if (!AC || AC.state !== 'running') return; setupSound(); const f = 440 * Math.pow(2, (e.n - 69) / 12), g = AC.createGain(), pan = AC.createStereoPanner ? AC.createStereoPanner() : null; let out = g;
  if (pan) { pan.pan.value = { violin: -.55, wind: -.1, brass: .3, cello: .55, timp: .1 }[e.s]; g.connect(pan); out = pan; } out.connect(bus);
  const vol = e.v * (.22 + dyn * .78) * (cued ? 1.25 : 1), osc = (type, k, det, gn, dst) => { const o = AC.createOscillator(), x = AC.createGain(); o.type = type; o.frequency.value = f * k; o.detune.value = det; x.gain.value = gn; o.connect(x).connect(dst); o.start(t); o.stop(t + dur + .5); return o; }, lp = (fr, q = .5) => { const l = AC.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = Math.min(fr, 12000); l.Q.value = q; l.connect(g); return l; }, env = (a, peak, sus, rel) => { const G = g.gain; G.setValueAtTime(.0001, t); G.linearRampToValueAtTime(peak, t + a); G.linearRampToValueAtTime(peak * sus, t + Math.max(a + .02, Math.min(dur, a + .15))); G.setValueAtTime(peak * sus, t + Math.max(a + .03, dur)); G.exponentialRampToValueAtTime(.0001, t + dur + rel); };
  if (e.s === 'timp') { const o = AC.createOscillator(); o.frequency.setValueAtTime(f * 1.25, t); o.frequency.exponentialRampToValueAtTime(f, t + .06); o.connect(g); g.gain.setValueAtTime(vol * .7, t); g.gain.exponentialRampToValueAtTime(.001, t + .7); o.start(t); o.stop(t + .75); noise(.05, { at: t, f: 400, vol: vol * .3, out: g }); return; }
  if (e.pz) { const l = lp(f * 5); osc('triangle', 1, 0, .8, l); osc('sawtooth', 1, 4, .2, l); const G = g.gain; G.setValueAtTime(vol * .5, t); G.exponentialRampToValueAtTime(.001, t + .38); return; }
  if (e.s === 'violin' || e.s === 'cello') { const l = lp(f * (2.6 + dyn * 4) + 500), a = e.short ? .02 : .055; const os = [osc('sawtooth', 1, -7, .3, l), osc('sawtooth', 1, 6, .3, l), osc('sawtooth', 1, 1, .24, l)]; if (dur > .35) { const v = AC.createOscillator(), vg = AC.createGain(); v.frequency.value = 5.4 + Math.random() * .6; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(9, t + .35); v.connect(vg); os.forEach(o => vg.connect(o.detune)); v.start(t); v.stop(t + dur + .4); } env(a, vol * .3, .85, e.short ? .1 : .22); }
  else if (e.s === 'brass') { const l = lp(f * 1.5, 1.2); l.frequency.setValueAtTime(f * 1.4, t); l.frequency.linearRampToValueAtTime(Math.min(11000, f * (3 + dyn * 6)), t + .07); l.frequency.linearRampToValueAtTime(f * (2.4 + dyn * 3), t + .3); osc('sawtooth', 1, -4, .42, l); osc('sawtooth', 1, 5, .42, l); osc('square', .5, 0, .08, l); env(.035, vol * .34, .8, .14); }
  else { const l = lp(f * 5 + 600); osc('triangle', 1, 0, .75, l); osc('sine', 2, 3, .22, l); osc('square', 1, -3, .07, l); env(e.short ? .015 : .04, vol * .32, .85, .12); }
}

// ---------- concert hall ----------
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x120a0c); scene.fog = new THREE.Fog(0x120a0c, 12, 34);
const camera = new THREE.PerspectiveCamera(60, view.W / view.H, .05, 80); camera.position.set(0, 2.15, 2.3); camera.lookAt(0, 1.25, -3.6);
reflections(scene, { top: 0x5a3020, mid: 0x3a1c14, ground: 0x5a3418, lamp: 0xffe0b0, lampPower: 9, intensity: .55 });
scene.add(new THREE.HemisphereLight(0xffd8b0, 0x3a1c10, .75)); const spot = new THREE.SpotLight(0xffe8c8, 60, 18, .75, .6, 1.2); spot.position.set(0, 7.5, 2); spot.target.position.set(0, 0, -3); scene.add(spot, spot.target);
{
  const boards = canvasTex(512, 512, (c, w, h) => { for (let i = 0; i < 16; i++) { c.fillStyle = `hsl(${rand(22, 28)},${rand(45, 55)}%,${rand(26, 34)}%)`; c.fillRect(i * w / 16, 0, w / 16 - 1.5, h); for (let k = 0; k < 40; k++) { c.fillStyle = 'rgba(30,12,4,.12)'; c.fillRect(i * w / 16 + rand(0, 28), rand(0, h), 1.5, rand(20, 90)); } } }, [4, 4]);
  const st = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, .3, 64), new THREE.MeshStandardMaterial({ map: boards, roughness: .35 })); st.position.set(0, -.15, -3.5); scene.add(st);
  const panel = new THREE.MeshStandardMaterial({ color: 0x7a4424, roughness: .55 }), gold = new THREE.MeshStandardMaterial({ color: 0xd8a848, metalness: 1, roughness: .28 }), red = new THREE.MeshStandardMaterial({ color: 0x7a1018, roughness: .9 });
  for (let i = -5; i <= 5; i++) { const a = i * .2, p = new THREE.Mesh(new THREE.BoxGeometry(1.95, 6.5, .2), panel); p.position.set(Math.sin(a) * 10.4, 3.2, -3 - Math.cos(a) * 7.6); p.rotation.y = -a; scene.add(p); const g = new THREE.Mesh(new THREE.BoxGeometry(.1, 6.5, .3), gold); g.position.set(Math.sin(a + .1) * 10.3, 3.2, -3 - Math.cos(a + .1) * 7.5); g.rotation.y = -a; scene.add(g); }
  for (let i = -9; i <= 9; i++) { const h = 3.4 - Math.abs(i) * .16 + (i % 2 ? .3 : 0), p = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, h, 14), gold); p.position.set(i * .3, 3.6 + h / 2, -10.1); scene.add(p); }
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.32, .36, 8, 10), red); c.position.set(s * (6.3 + i * .42), 3.8, -4.4 + i * .5); scene.add(c); }
  for (const x of [-3.4, 0, 3.4]) { const l = new THREE.Group(); for (let r = 0; r < 3; r++) for (let k = 0; k < 10 - r * 3; k++) { const a = k / (10 - r * 3) * 6.283, b = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe2a8 })); b.position.set(Math.cos(a) * (.8 - r * .26), -r * .2, Math.sin(a) * (.8 - r * .26)); l.add(b); } l.position.set(x, 5.4, -5); scene.add(l); }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(1, .06, .5), panel); rail.position.set(0, .98, 1.15); rail.rotation.x = .5; scene.add(rail); const sheet = new THREE.Mesh(new THREE.PlaneGeometry(.75, .42), new THREE.MeshStandardMaterial({ map: canvasTex(256, 144, (c, w, h) => { c.fillStyle = '#f6f0e0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#333'; c.lineWidth = 1; for (let s = 0; s < 4; s++) for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(10, 14 + s * 33 + k * 4); c.lineTo(w - 10, 14 + s * 33 + k * 4); c.stroke(); } c.fillStyle = '#222'; for (let i = 0; i < 60; i++) { const x = rand(16, w - 16), y = 14 + (i % 4) * 33 + rand(0, 16); c.beginPath(); c.ellipse(x, y, 3, 2.2, -.3, 0, 7); c.fill(); c.fillRect(x + 2.4, y - 12, 1, 12); } }), roughness: .8 })); sheet.position.set(0, 1.03, 1.13); sheet.rotation.x = -1.07; scene.add(sheet);
}
motes(scene, 120, [-5, 5, .4, 5, -9, 1], { size: .014, opacity: .5, color: 0xffe0b0 });
const SECT = { violin: { name: 'Violins', yaw: -38, col: '#ffb03a' }, wind: { name: 'Woodwinds', yaw: -11, col: '#7ec8ff' }, brass: { name: 'Brass', yaw: 14, col: '#ffe27a' }, cello: { name: 'Cellos', yaw: 38, col: '#ff8a6a' }, timp: { name: 'Timpani', yaw: 2, col: '#c8a8ff' } };
const folk = [];
// merge every mesh under `root` (except inside `keep`) into one or two meshes with the colours baked in: far fewer draws
const matte = new THREE.MeshLambertMaterial({ vertexColors: true }), gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .28, metalness: .45, side: THREE.DoubleSide });
function bake(root, keep = []) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), B = new Map(), gone = [];
  (function walk(o) { if (keep.includes(o)) return; if (o.isMesh) { const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(inv.clone().multiply(o.matrixWorld)); g.deleteAttribute('uv'); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) o.material.color.toArray(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = o.material.isMeshStandardMaterial ? gloss : matte; B.has(m) || B.set(m, []); B.get(m).push(g); gone.push(o); } o.children.slice().forEach(walk); })(root);
  gone.forEach(o => o.parent.remove(o)); for (const [m, gs] of B) root.add(new THREE.Mesh(mergeGeometries(gs), m));
}
{
  const suit = new THREE.MeshLambertMaterial({ color: 0x16161c }), shirt = new THREE.MeshLambertMaterial({ color: 0xf0ece4 }), gown = new THREE.MeshLambertMaterial({ color: 0x24182c }), wood = new THREE.MeshStandardMaterial({ color: 0x9a4a1a, roughness: .28 }), brass = new THREE.MeshStandardMaterial({ color: 0xf0b838, metalness: 1, roughness: .2 }), black = new THREE.MeshStandardMaterial({ color: 0x18181c, roughness: .3 }), copper = new THREE.MeshStandardMaterial({ color: 0xb8683a, metalness: .9, roughness: .3 }), bowM = new THREE.MeshLambertMaterial({ color: 0xe8d8b8 });
  const G = { body: new THREE.CylinderGeometry(.13, .19, .52, 10), hip: new THREE.CylinderGeometry(.2, .22, .22, 10), leg: new THREE.BoxGeometry(.32, .12, .42), head: new THREE.SphereGeometry(.115, 14, 11), hair: new THREE.SphereGeometry(.124, 14, 9, 0, 6.3, 0, 1.75), arm: new THREE.CapsuleGeometry(.042, .28, 3, 6), sh: new THREE.BoxGeometry(.09, .2, .02) };
  const add = (p, g, m, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); p.add(o); return o; };
  const person = (sec, yaw, r, lift) => {
    const g = new THREE.Group(), a = yaw * .01745; g.position.set(Math.sin(a) * r, lift, 1.4 - Math.cos(a) * r); g.lookAt(0, lift, 1.6); scene.add(g); const w = Math.random() < .5, st = w ? gown : suit, sk = new THREE.MeshLambertMaterial({ color: new THREE.Color().setHSL(.07, .45, rand(.35, .72)) }), hr = new THREE.MeshLambertMaterial({ color: new THREE.Color().setHSL(rand(.03, .1), rand(.1, .6), rand(.06, .4)) });
    if (lift > .1) add(g, new THREE.BoxGeometry(1, lift, .95), wood, 0, -lift / 2, 0); add(g, G.hip, st, 0, .5, 0); add(g, G.leg, st, 0, .5, .2); add(g, G.leg, st, 0, .24, .38, Math.PI / 2, 0, 0, 1, 1, 1.05);
    const up = new THREE.Group(); up.position.y = .6; g.add(up); add(up, G.body, st, 0, .27, 0); if (!w) add(up, G.sh, shirt, 0, .38, .135, -.12); const head = new THREE.Group(); head.position.y = .68; up.add(head); add(head, G.head, sk, 0, 0, 0, 0, 0, 0, .92, 1.1, 1); add(head, G.hair, hr, 0, .015, -.02, -.35, 0, 0, 1, 1.05, 1.05); if (w) add(head, G.hair, hr, 0, -.06, -.06, -1.5, 0, 0, .95, 1.1, .9); for (const s of [-1, 1]) add(head, G.head, black, s * .04, .02, .102, 0, 0, 0, .12, .14, .1);
    const P = { g, up, head, sec, ph: rand(0, 1), bow: null }; const aR = new THREE.Group(); aR.position.set(-.17, .46, .02); up.add(aR); const aL = new THREE.Group(); aL.position.set(.17, .46, .02); up.add(aL); for (const q of [aR, aL]) { add(q, G.arm, st, 0, -.02, .16, Math.PI / 2); add(q, G.head, sk, 0, -.02, .36, 0, 0, 0, .42, .42, .42); }
    if (sec === 'violin') { aL.rotation.set(-.25, .55, 0); aR.rotation.set(-.05, .35, 0); const v = new THREE.Group(); v.position.set(.13, .55, .2); v.rotation.set(-.1, .5, .35); up.add(v); add(v, G.head, wood, 0, 0, 0, 0, 0, 0, .85, .3, 1.05); add(v, G.head, wood, 0, 0, .15, 0, 0, 0, .68, .3, .85); add(v, new THREE.BoxGeometry(.025, .02, .34), black, 0, .02, .36); P.bow = add(up, new THREE.BoxGeometry(.6, .012, .012), bowM, -.02, .62, .32, 0, .35, .1); }
    else if (sec === 'cello') { aL.rotation.set(-.2, .1, 0); aR.rotation.set(.75, .3, 0); const v = new THREE.Group(); v.position.set(.02, .05, .4); v.rotation.x = -.28; up.add(v); add(v, G.head, wood, 0, -.02, 0, 0, 0, 0, 1.9, 1.9, .75); add(v, G.head, wood, 0, .24, 0, 0, 0, 0, 1.45, 1.5, .75); add(v, new THREE.BoxGeometry(.04, .75, .035), black, 0, .5, .07); P.bow = add(up, new THREE.BoxGeometry(.8, .016, .016), bowM, -.05, .1, .56, 0, 0, .08); }
    else if (sec === 'wind') { aL.rotation.set(.1, -.35, 0); aR.rotation.set(.35, .35, 0); P.horn = add(up, new THREE.CylinderGeometry(.014, .03, .56, 10), black, 0, .42, .3, -.75); }
    else if (sec === 'brass') { aL.rotation.set(-.3, -.3, 0); aR.rotation.set(-.3, .3, 0); const h = P.horn = new THREE.Group(); h.position.set(0, .66, .16); up.add(h); add(h, new THREE.CylinderGeometry(.013, .013, .5, 8), brass, 0, 0, .25, Math.PI / 2); add(h, new THREE.CylinderGeometry(.095, .018, .17, 18, 1, true), brass, 0, 0, .56, Math.PI / 2); add(h, new THREE.TorusGeometry(.07, .013, 8, 20), brass, 0, -.05, .26, 0, Math.PI / 2, 0, 1.6, 1, 1); }
    else { for (const x of [-.38, .38]) { add(g, new THREE.SphereGeometry(.33, 22, 14, 0, 6.3, Math.PI / 2, Math.PI / 2), copper, x, .82, .62); add(g, new THREE.CylinderGeometry(.33, .33, .03, 26), shirt, x, .83, .62); } P.mal = [aR, aL]; aR.rotation.x = aL.rotation.x = .2; for (const q of [aR, aL]) { add(q, new THREE.CylinderGeometry(.01, .01, .34, 6), bowM, 0, 0, .5, Math.PI / 2); add(q, G.head, shirt, 0, 0, .67, 0, 0, 0, .35, .35, .35); } }
    P.aR = aR; folk.push(P);
  };
  for (const [r, n] of [[3.6, 3], [4.6, 4], [5.6, 4]]) for (let i = 0; i < n; i++) { person('violin', -56 + i * (33 / (n - 1)), r, 0); person('cello', 24 + i * (33 / (n - 1)), r, 0); }
  for (let i = 0; i < 5; i++) person('wind', -19 + i * 5.4, 5.5, .28); for (let i = 0; i < 5; i++) person('brass', 6 + i * 4.6, 6.9, .62); for (let i = 0; i < 3; i++) person('wind', -17 + i * 6.5, 6.9, .62); person('timp', 1, 8.1, .95);
  const chairs = new THREE.Group(); scene.add(chairs);       // everyone's legs and platforms: one static mesh
  for (const P of folk) {
    const mv = [P.bow, P.horn, ...(P.mal || [P.bow ? P.aR : null])].filter(Boolean); if (P.horn && P.horn.isGroup) bake(P.horn);
    for (const q of P.mal || (P.bow ? [P.aR] : [])) bake(q); bake(P.up, mv);
    P.g.updateMatrixWorld(true); for (const o of P.g.children.slice()) if (o !== P.up) chairs.attach(o);
  }
  bake(chairs);
}
const lights = {}; for (const [k, s] of Object.entries(SECT)) { const a = s.yaw * .01745, r = k === 'timp' ? 8 : k === 'brass' ? 6.9 : k === 'wind' ? 5.8 : 4.7, p = V(Math.sin(a) * r, 0, 1.4 - Math.cos(a) * r); s.pos = p.clone().setY(1.5); lights[k] = beam(scene, [p.x * .7, 7, p.z + 2], [p.x, 0, p.z], s.col, 1.5, 0); }
// baton in your hand + its trail
const baton = new THREE.Group(), tip = new THREE.Object3D(); scene.add(baton); { const g = new THREE.CylinderGeometry(.0025, .006, .42, 8); g.rotateX(-Math.PI / 2); g.translate(0, 0, -.21); baton.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x665544, roughness: .4 }))); const h = new THREE.Mesh(new THREE.SphereGeometry(.022, 12, 10), new THREE.MeshStandardMaterial({ color: 0xa8602a, roughness: .35 })); h.scale.z = 1.7; baton.add(h); const hd = new THREE.Mesh(new THREE.SphereGeometry(.045, 14, 10), new THREE.MeshStandardMaterial({ color: 0xe8b890 })); hd.position.set(.01, -.02, .045); hd.scale.set(.85, .8, 1.25); baton.add(hd); const cuff = new THREE.Mesh(new THREE.CylinderGeometry(.036, .04, .06, 14), new THREE.MeshStandardMaterial({ color: 0xffffff })); cuff.rotation.x = Math.PI / 2; cuff.position.set(.012, -.026, .11); baton.add(cuff); const sl = new THREE.Mesh(new THREE.CylinderGeometry(.045, .055, .3, 14), new THREE.MeshStandardMaterial({ color: 0x141418 })); sl.rotation.x = Math.PI / 2; sl.position.set(.014, -.03, .28); baton.add(sl); tip.position.z = -.42; baton.add(tip); }
const rings = new Rings(scene, 6);

export const Conductor = {
  id: 'conductor', scene, camera, swingOn: 1e9,
  howto: {
    title: 'Conductor', color: '#ffb03a', pose: 'baton',
    phone: 'Conductor: hold it like a baton. Each downward beat = one beat of music.',
    lines: [
      'Hold the phone like a baton, top edge pointing at the TV. A firm but easy bounce, up and down, is all it takes.',
      'Each time your hand bounces at the bottom, that’s one beat. Two beats start the music.',
      'Beat faster and they speed up. Slow down and they follow. Stop, and they stop too.',
      'Big movements = loud. Small movements = soft.',
      'When a section lights up, point at it and press A to bring it in.'
    ]
  },
  enter() { Object.assign(this, { state: 'select', hover: -1, t: 0, piece: null, pos: 0, rate: 0, tempo: 96, beats: 0, dyn: .5, pulse: 0, ip: { hi: -99, lo: 99, down: false, last: 0, fast: 0 }, act: {}, cue: null, hist: [] }); },
  begin() { audio(); setupSound(); },
  start(p) { Object.assign(this, { piece: p, state: 'ready', pos: 0, rate: 0, tempo: p.marks[0].tempo, i: 0, beats: 0, lastI: 0, meter: 55, sum: 0, n: 0, tSum: 0, dSum: 0, cues: 0, cueN: 0, cue: null, mk: 0, cued: {}, nudge: 0, t: 0, adv: '', dyn: p.marks[0].dyn, ampS: .4, act: {} }); this.cueN = p.marks.filter(m => m.cue).length; },
  press(k) {
    if (this.state === 'over') { if (this.t > .8) k === 'a' ? this.start(this.piece) : this.enter(); return; }
    if (k === 'b') { this.state === 'select' ? go(games.menu) : this.enter(); return; }
    if (this.state === 'select') { if (this.hover >= 0) this.start(PIECES[this.hover]); return; }
    if (inp.mode === 'mouse' || k === 'a') this.tryCue();
  },
  aimed() { let b = null, bd = 17; for (const [k, s] of Object.entries(SECT)) { if (k === 'timp') continue; const d = Math.abs((this.toYaw(k)) - inp.ayaw); if (d < bd) { bd = d; b = k; } } return b; },
  toYaw(k) { return { violin: -26, wind: -9, brass: 9, cello: 26 }[k]; },       // easy pointing angles, wider than they look on screen
  tryCue() { const c = this.cue; if (!c || c.done) return; if (this.aimed() === c.s) { c.done = true; this.cues++; this.cued[c.s] = this.pos + 32; this.meter = Math.min(100, this.meter + 10); const p = toScreen(SECT[c.s].pos, camera); pop(p.x, p.y - 60, SECT[c.s].name + '!', SECT[c.s].col, 54); buzz(70); fx.hit(.4, { stop: 0 }); rings.spawn(SECT[c.s].pos, { color: SECT[c.s].col, r: 1.4, d: .6, quat: camera.quaternion }); } else pop(view.W / 2, view.H * .5, 'Point at the ' + SECT[c.s].name.toLowerCase(), '#ffd8b0', 36); },
  // ---- reading the beat: the lowest point of a downward stroke ----
  readBeat(dt, now) {
    const I = this.ip, p = inp.apitch, v = (p - (I.p ?? p)) / Math.max(dt, .001); I.p = p; I.v = lerp(I.v || 0, v, .6);
    if (!I.down) { I.hi = Math.max(I.hi, p); if (p < I.hi - 6 && I.v < -45) { I.down = true; I.lo = p; I.fast = 0; } else if (I.v > -10) I.hi = Math.max(p, I.hi - dt * 20); }
    if (I.down) { I.lo = Math.min(I.lo, p); I.fast = Math.min(I.fast, I.v); if (I.v > Math.max(-18, I.fast * .22) ) { I.down = false; const amp = I.hi - I.lo; I.hi = p; if (now - I.last > .24 && amp > 6) { I.last = now; this.beat(now, amp); } } }
  },
  beat(now, amp) {
    const gap = now - (this.lastI || 0); this.lastI = now; this.pulse = 1; buzz(12); this.ampS = lerp(this.ampS, clamp((amp - 9) / 46, 0, 1), .45); rings.spawn(tip.getWorldPosition(V(0, 0, 0)), { color: 0xffe0a0, r: .1, d: .25, quat: camera.quaternion });
    if (this.state === 'ready') { this.beats++; if (this.beats === 1 || gap > 1.6) { this.beats = 1; noise(.04, { f: 2500, vol: .2 }); return; } this.tempo = clamp(60 / gap, 48, 190); this.state = 'play'; this.pos = 0; this.rate = this.tempo / 60; this.nudge = 0; return; }
    if (this.state !== 'play') return;
    if (gap < 1.8 && gap > .25) { let inst = 60 / gap; if (inst > this.tempo * 1.75) inst /= 2; else if (inst < this.tempo * .57) inst *= 2; this.tempo = clamp(lerp(this.tempo, inst, .42), 45, 195); }
    const tgt = this.held ? Math.ceil(this.pos - .05) : Math.round(this.pos); this.nudge = clamp(tgt - this.pos, -.45, .5); this.held = false; this.judge();
  },
  judge() {
    const m = this.piece.marks[this.mk], tr = this.tempo / m.tempo, ta = clamp(1.25 - Math.abs(Math.log2(tr)) * 3.6, 0, 1), da = clamp(1.3 - Math.abs(this.ampS - m.dyn) * 2.2, 0, 1), s = ta * .6 + da * .4;
    this.n++; this.tSum += ta; this.dSum += da; this.meter = clamp(this.meter + (s - .5) * 7, 0, 100); this.adv = tr < .87 ? 'Faster' : tr > 1.15 ? 'Slower' : this.ampS < m.dyn - .27 ? 'Bigger, louder!' : this.ampS > m.dyn + .3 ? 'Smaller, softer' : 'Lovely!';
  },
  update(dt, t) {
    this.t += dt; const now = performance.now() / 1000; this.readBeat(dt, now); this.show(dt, t);
    if (this.state === 'select') { const i = this.cards().findIndex(c => inp.x > c.x && inp.x < c.x + c.w && inp.y > c.y && inp.y < c.y + c.h); if (i !== this.hover && i >= 0) sfx.blip(); this.hover = i; return; }
    if (this.state !== 'play') return;
    const P = this.piece, since = now - this.lastI, bl = 60 / this.tempo;
    // they follow you: no new beat for a while → slow down and hold
    let want = this.tempo / 60; if (since > bl * 1.55) want *= clamp(1 - (since - bl * 1.55) / (bl * .7), 0, 1); this.held = want < .02; this.rate = lerp(this.rate, want, 1 - Math.exp(-dt * 14));
    const n = clamp(this.nudge * dt * 7, -this.rate * dt * .7, .06); this.nudge -= n; this.pos += this.rate * dt + n; this.dyn = lerp(this.dyn, this.ampS, 1 - Math.exp(-dt * 6));
    while (this.i < P.ev.length && P.ev[this.i].b <= this.pos + this.rate * .06) { const e = P.ev[this.i++]; const at = AC ? AC.currentTime + Math.max(0, (e.b - this.pos) / Math.max(this.rate, .3)) : 0, d = clamp(e.d / Math.max(this.rate, .5), .06, 4) * (e.short ? .8 : .95); sound(e, at, d, this.dyn, this.cued[e.s] > this.pos); this.act[e.s] = Math.max(this.act[e.s] || 0, e.lead ? 1 : .6); }
    while (P.marks[this.mk + 1] && P.marks[this.mk + 1].b <= this.pos) this.mk++;
    const nx = P.marks[this.mk + 1]; if (nx && nx.cue && this.pos > nx.b - 5 && !(this.cue && this.cue.b === nx.b)) { this.cue = { s: nx.cue, b: nx.b, done: false }; buzz(30); }
    if (this.cue && this.pos > this.cue.b + 2) { if (!this.cue.done) this.meter = Math.max(0, this.meter - 6); this.cue = null; }
    if (this.pos >= P.len + 1) this.end();
  },
  end() {
    this.state = 'over'; this.t = 0; const T = this.tSum / Math.max(1, this.n), D = this.dSum / Math.max(1, this.n), C = this.cueN ? this.cues / this.cueN : 1; this.score = Math.round(T * 500 + D * 300 + C * 200); this.stars = clamp(Math.round(this.score / 200), 1, 5); this.parts = [T, D]; this.best = this.score > store.get('conductor'); if (this.best) store.set('conductor', this.score);
    for (let i = 0; i < 5; i++) setTimeout(() => sfx.cheer(), i * 500); noise(3, { f: 1800, q: .3, vol: .4 });
  },
  idle(dt, t) { this.show(dt, t); },
  show(dt, t) {
    this.pulse = Math.max(0, this.pulse - dt * 4); rings.update(dt); const f = V(0, 0, -1).applyQuaternion(inp.q); baton.position.set(.2 + clamp(f.x, -1, 1) * .34, 1.86 + clamp(f.y, -.9, 1) * .3, 1.62); baton.quaternion.copy(inp.q); baton.updateMatrixWorld();
    const tp = toScreen(tip.getWorldPosition(V(0, 0, 0)), camera); this.hist.unshift([tp.x, tp.y]); if (this.hist.length > 16) this.hist.pop();
    const b = this.pos || 0, playing = this.state === 'play' && !this.held;
    for (const k in lights) { this.act[k] = Math.max(0, (this.act[k] || 0) - dt * 1.6); const c = this.cue && !this.cue.done && this.cue.s === k; lights[k].set(c ? .16 + Math.sin(t * 9) * .08 : this.act[k] * .05 * (.4 + this.dyn) + (this.cued && this.cued[k] > b ? .05 : 0)); }
    for (const P of folk) { const a = this.act[P.sec] || 0, k = playing ? 1 : 0; P.up.rotation.x = .05 + Math.sin((b + P.ph * .06) * Math.PI * 2) * .035 * k * (.4 + this.dyn); P.up.rotation.z = Math.sin((b * .5 + P.ph * .1) * Math.PI * 2) * .05 * k; P.head.rotation.x = Math.sin(b * Math.PI * 2) * .05 * k - .05;
      if (P.bow) { const s = Math.sin(b * Math.PI * 2 + P.ph * .3) * .17 * Math.min(1, a * 1.6); P.bow.position.x = (P.sec === 'cello' ? -.1 : -.06) + s; P.aR.rotation.y = .35 - s * 1.6; } if (P.horn) P.horn.rotation.x = (P.sec === 'wind' ? -.75 : 0) - a * (P.sec === 'brass' ? .3 : .12) * (.5 + this.dyn * .5); if (P.mal) { const h = a > .5 ? (a - .5) * 1.6 : 0; P.mal[Math.floor(b) % 2].rotation.x = .3 - (1 - h) * .5; P.mal[1 - Math.floor(b) % 2].rotation.x = -.2; } }
  },
  cards() { const { W, H } = view, w = W * .26, g = W * .03, x0 = (W - w * 3 - g * 2) / 2; return PIECES.map((p, i) => ({ x: x0 + i * (w + g), y: H * .36, w, h: H * .3 })); },
  draw2d(t) {
    const { W, H } = view;
    if (this.state === 'select') {
      ctx.fillStyle = 'rgba(18,8,10,.5)'; ctx.fillRect(0, 0, W, H); text('Conductor', W / 2, H * .14, H * .1, '#ffb03a', 'center', 800, 12); text('Choose a piece: point and press A', W / 2, H * .25, H * .036, '#ffe8d0', 'center', 700, 6);
      this.cards().forEach((c, i) => { const p = PIECES[i], on = i === this.hover; ctx.fillStyle = on ? 'rgba(80,24,28,.96)' : 'rgba(44,16,20,.88)'; rrect(c.x, c.y, c.w, c.h, 20); ctx.fill(); ctx.lineWidth = on ? 6 : 3; ctx.strokeStyle = p.col; rrect(c.x, c.y, c.w, c.h, 20); ctx.stroke(); text(p.name, c.x + c.w / 2, c.y + c.h * .35, c.w * .115, '#fff', 'center', 800); text(p.by, c.x + c.w / 2, c.y + c.h * .57, c.w * .07, p.col, 'center', 700); text(p.level, c.x + c.w / 2, c.y + c.h * .78, c.w * .055, '#e0c8c0', 'center', 600); }); pointer('#ffb03a'); return;
    }
    ctx.save(); ctx.lineCap = 'round'; for (let i = 1; i < this.hist.length; i++) { ctx.globalAlpha = (1 - i / this.hist.length) * .55; ctx.strokeStyle = '#ffe2a8'; ctx.lineWidth = (1 - i / this.hist.length) * H * .012; ctx.beginPath(); ctx.moveTo(...this.hist[i - 1]); ctx.lineTo(...this.hist[i]); ctx.stroke(); } ctx.restore();
    if (this.state === 'over') { const s = this.stars; results(s >= 5 ? 'Standing ovation!' : s >= 4 ? 'Bravo!' : s >= 3 ? 'Well done' : 'Polite applause', ['★'.repeat(s) + '☆'.repeat(5 - s), this.score + ' points', 'Tempo ' + Math.round(this.parts[0] * 100) + '% · Loudness ' + Math.round(this.parts[1] * 100) + '% · Cues ' + this.cues + ' / ' + this.cueN], this.best, '#d88a10'); return; }
    const m = this.piece.marks[this.mk];
    // tempo dial and loudness bar, each with the target in green
    const x = W * .1, y = H * .84, r = H * .1, A = b => Math.PI * (1.15 + clamp((b - 50) / 130, 0, 1) * .7); ctx.fillStyle = 'rgba(24,10,12,.8)'; ctx.beginPath(); ctx.arc(x, y, r * 1.12, 0, 7); ctx.fill(); ctx.lineWidth = r * .13; ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(x, y, r * .85, A(50), A(180)); ctx.stroke(); ctx.strokeStyle = '#7ef0a4'; ctx.beginPath(); ctx.arc(x, y, r * .85, A(m.tempo * .89), A(m.tempo * 1.12)); ctx.stroke(); const a = A(this.state === 'play' ? this.tempo : 50); ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = r * .06; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * .9, y + Math.sin(a) * r * .9); ctx.stroke(); text(this.state === 'play' ? String(Math.round(this.tempo)) : '–', x, y + r * .4, r * .42, '#fff', 'center', 800); text('Tempo · ' + m.tempo, x, y + r * .78, r * .2, '#e0c8b0', 'center', 600);
    const bx = W * .19, bh = H * .19, by = H * .74; ctx.fillStyle = 'rgba(24,10,12,.8)'; rrect(bx, by, H * .045, bh, 10); ctx.fill(); ctx.fillStyle = 'rgba(126,240,164,.5)'; const q0 = clamp(m.dyn - .16, 0, 1), q1 = clamp(m.dyn + .16, 0, 1); ctx.fillRect(bx + 3, by + bh * (1 - q1), H * .045 - 6, bh * (q1 - q0)); ctx.fillStyle = '#ffd84a'; ctx.fillRect(bx - 5, by + bh * (1 - this.dyn) - 3, H * .045 + 10, 6); text('Loud', bx + H * .06, by + H * .015, H * .022, '#e0c8b0', 'left', 600); text('Soft', bx + H * .06, by + bh - H * .012, H * .022, '#e0c8b0', 'left', 600);
    // applause meter + progress
    const mw = W * .3; ctx.fillStyle = 'rgba(24,10,12,.75)'; rrect(W / 2 - mw / 2, H * .04, mw, H * .03, 10); ctx.fill(); ctx.fillStyle = this.meter > 66 ? '#7ef0a4' : this.meter > 33 ? '#ffd84a' : '#ff7a6a'; rrect(W / 2 - mw / 2, H * .04, Math.max(10, mw * this.meter / 100), H * .03, 10); ctx.fill(); text('Audience', W / 2 - mw / 2 - 12, H * .055, H * .026, '#ffe8d0', 'right', 700, 5); ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(0, H - 5, W, 5); ctx.fillStyle = '#ffb03a'; ctx.fillRect(0, H - 5, W * clamp(this.pos / this.piece.len, 0, 1), 5);
    if (this.state === 'ready') { text(this.piece.name, W / 2, H * .2, H * .075, this.piece.col, 'center', 800, 10); text(this.beats ? 'And again…' : 'Give two beats: down, down', W / 2, H * .32, H * .055, '#fff', 'center', 800, 9); const g = Math.abs(Math.sin(t * Math.PI * m.tempo / 120)); ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(W / 2, H * .5 - g * H * .08, H * .018, 0, 7); ctx.fill(); }
    else if (this.held) text('They’re waiting for your next beat', W / 2, H * .2, H * .05, '#ffd84a', 'center', 800, 8);
    else if (this.adv) text(this.adv, W / 2, H * .135, H * .044, this.adv === 'Lovely!' ? '#7ef0a4' : '#ffd84a', 'center', 800, 8);
    const c = this.cue; if (c && !c.done) { const p = toScreen(SECT[c.s].pos, camera), n = Math.max(0, Math.ceil(c.b - this.pos)); text(SECT[c.s].name, p.x, p.y - H * .13, H * .05, SECT[c.s].col, 'center', 800, 9); text('point + A · ' + n, p.x, p.y - H * .08, H * .032, '#fff', 'center', 700, 6); ctx.strokeStyle = SECT[c.s].col; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(p.x, p.y, H * (.05 + n * .012), 0, 7); ctx.stroke(); }
    if (c && !c.done) { const k = this.aimed(); if (k) { const p = toScreen(SECT[k].pos, camera); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y + H * .05, H * .011, 0, 7); ctx.fill(); } }
  }
};
export const _test = { PIECES };
glow(Conductor, { strength: .22, radius: .45, threshold: 1.0, vignette: .45, sat: 1.12 });
