// Boxing: the phone is your fist. Jab (straight), hook (sideways arc) or uppercut (upward arc): the phone tells them apart from
// its own sensors and the hit lands the same frame. Read the guard, lean (tilt) to dodge, hold A to block. Four boxers to beat.
import { THREE, view, ctx, inp, sfx, buzz, go, games, text, rrect, pop, toScreen, Particles, canvasTex, pointer, padSound,
  store, clamp, lerp, rand, pick, tone, noise, fx, AC, master, audio, getNoise, quality } from './core.js?v=42';
import { glow, reflections, beam, motes, Rings, dot } from './look.js?v=42';
import { loadModel } from './assets.js?v=42';
import { Actor, Fans, warm, ease, damp } from './fighter.js?v=42';
import { Bar, hurt, plate, big, pill, roster, over, drawRoster, verdict } from './fightui.js?v=42';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FOES = [
  { id: 'biscuit', name: 'Biscuit Bruno', sub: 'The bouncing baker', col: '#f0953a', hp: 64, lives: 2, wind: 1.15, strike: .16, gap: [1.9, 3.2], guardT: [2.4, 3.8], dmg: 9, combo: 1, bob: 2.4, taunt: .34, stance: 1.3, pitch: 180, word: 'He laughs a lot. When he laughs, hit him!' },
  { id: 'lou', name: 'Lightning Lou', sub: 'Too quick to stand still', col: '#3f7aff', hp: 72, lives: 2, wind: .68, strike: .1, gap: [1.2, 2.2], guardT: [1.1, 2.0], dmg: 8, combo: 2, bob: 5.4, taunt: .1, stance: 1.15, pitch: 260, word: 'Fast, in pairs. Lean twice.' },
  { id: 'greta', name: 'Granite Greta', sub: 'Never knocked down. Yet.', col: '#2fb8a4', hp: 96, lives: 2, wind: .92, strike: .13, gap: [1.7, 2.7], guardT: [1.4, 2.4], dmg: 17, combo: 1, bob: 1.8, taunt: 0, stance: 1.5, pitch: 220, stone: true, word: 'Her guard is solid. Dodge, then hit back.' },
  { id: 'duke', name: 'The Duke', sub: 'Champion of everything', col: '#c84ae8', hp: 92, lives: 3, wind: .7, strike: .1, gap: [1.0, 1.9], guardT: [1.1, 1.9], dmg: 14, combo: 3, bob: 3.2, taunt: .14, stance: 1.4, pitch: 120, feint: .3, word: 'Three in a row, and some are fakes.' }
];
const FZ = -1.42, CAM = V(0, 1.6, .86);
// ---------- hall ----------
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x070812); scene.fog = new THREE.Fog(0x0a0b1a, 9, 24);
const camera = new THREE.PerspectiveCamera(60, view.W / view.H, .05, 100); camera.position.copy(CAM); camera.lookAt(0, 1.42, -2);
const [hall, gloveM, fanM, first] = await Promise.all([loadModel('boxing/hall.glb', { env: .8 }), loadModel('boxing/glove.glb'), loadModel('boxing/fan.glb'), loadModel('boxing/biscuit.glb')]);
scene.add(new THREE.HemisphereLight(0x9aa4ff, 0x2a1620, .55));
const spot = new THREE.SpotLight(0xfff0d8, 95, 14, .62, .45, 1.35); spot.position.set(.9, 5.6, 1.1); spot.target.position.set(0, .7, -1.5); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -.0006; spot.shadow.normalBias = .02; spot.shadow.camera.near = 2; scene.add(spot, spot.target);
const rimA = new THREE.PointLight(0x4a8aff, 26, 9, 1.6), rimB = new THREE.PointLight(0xff4a5a, 26, 9, 1.6); rimA.position.set(-2.5, 2.5, -3.4); rimB.position.set(2.5, 2.5, -3.4); scene.add(rimA, rimB);
hall.traverse(o => { if (o.isMesh && /lamp|sign|hole/.test(o.name)) o.castShadow = false; if (o.isMesh) { o.castShadow = /red|blue|white|steel/.test(o.name) && false; } }); scene.add(hall);
{ // canvas: printed mat with scuffs
  const tex = canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = '#d9d2c2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#b8322e'; c.lineWidth = 18; c.strokeRect(40, 40, w - 80, h - 80); c.strokeStyle = '#1f4fb8'; c.lineWidth = 8; c.strokeRect(64, 64, w - 128, h - 128);
    c.fillStyle = '#1f4fb8'; c.beginPath(); c.arc(w / 2, h / 2, 230, 0, 7); c.fill(); c.strokeStyle = '#f4c23a'; c.lineWidth = 14; c.beginPath(); c.arc(w / 2, h / 2, 205, 0, 7); c.stroke();
    c.fillStyle = '#fff'; c.font = '800 118px "Baloo 2", system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SWING!', w / 2, h / 2 + 8); c.font = '700 34px "Baloo 2", system-ui'; c.fillStyle = '#f4c23a'; c.fillText('FIGHT NIGHT', w / 2, h / 2 + 88);
    for (let i = 0; i < 500; i++) { c.strokeStyle = `rgba(${pick(['40,30,30', '90,80,70', '255,255,255'])},${rand(.02, .09)})`; c.lineWidth = rand(1, 7); c.beginPath(); const x = rand(0, w), y = rand(0, h), a = rand(0, 6); c.moveTo(x, y); c.quadraticCurveTo(x + rand(-40, 40), y + rand(-40, 40), x + Math.cos(a) * 60, y + Math.sin(a) * 60); c.stroke(); }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(6.3, 6.3), new THREE.MeshStandardMaterial({ map: tex, roughness: .82, envMapIntensity: .5 })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0, -1.2); m.receiveShadow = true; scene.add(m);
}
reflections(scene, { top: 0x2a3466, mid: 0x181628, ground: 0x5a4c40, lamp: 0xfff2dc, lampPower: 10, intensity: .55 });
const spots = []; for (let r = 0; r < 7; r++) { for (let i = 0; i < 34; i++) { const x = (i + .5) / 34 * 20 - 10 + rand(-.12, .12); if (Math.abs(x) > 1.5) spots.push([x, -.44 + r * .36, -6.0 - r * .78, 0]); } } for (const s of [-1, 1]) for (let r = 0; r < 6; r++) for (let i = 0; i < 12; i++) spots.push([s * (5.25 + r * .78), -.44 + r * .36, 1.6 - i * .72 + rand(-.1, .1), -s * Math.PI / 2]);
const fans = new Fans(scene, fanM, spots, { tint: .62 });
const beams = [[-2.6, 0x6fa8ff], [2.6, 0xff8a7a], [0, 0xffe8c0]].map(([x, c]) => beam(scene, [x * 1.2, 4.4, -3.4], [x * .2, 0, -1.3], c, 1.1, .05));
motes(scene, 180, [-4, 4, .4, 4, -5, .4], { size: .014, opacity: .4, color: 0xfff0d8 });
const flashG = new THREE.PlaneGeometry(.7, .7), flashes = Array.from({ length: 12 }, () => { const f = new THREE.Mesh(flashG, new THREE.MeshBasicMaterial({ map: dot(), color: new THREE.Color(3, 3, 3.4), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); scene.add(f); return f; });
const rings = new Rings(scene, 6), sparks = new Particles(scene, 260, true), sweat = new Particles(scene, 160, false);
// a warning star that sits on the glove that's about to hit you
const warn = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.2, 'rgba(255,190,120,.9)'); g.addColorStop(1, 'rgba(255,40,20,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,230,190,.9)'; for (let i = 0; i < 4; i++) { c.save(); c.translate(64, 64); c.rotate(i * Math.PI / 4); c.beginPath(); c.moveTo(-(i % 2 ? 34 : 62), 0); c.lineTo(0, 3.4); c.lineTo(i % 2 ? 34 : 62, 0); c.lineTo(0, -3.4); c.fill(); c.restore(); } }), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1.6, 1.1, .9) })); warn.visible = false; warn.renderOrder = 5; scene.add(warn);
const dizzy = new THREE.Group(); { const sg = new THREE.OctahedronGeometry(.032, 0), sm = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.7, .4) }); for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(sg, sm); s.position.set(Math.cos(i * 1.257) * .2, Math.sin(i * 2.5) * .02, Math.sin(i * 1.257) * .2); dizzy.add(s); } } dizzy.visible = false; scene.add(dizzy);

// ---------- your gloves (knuckles towards -z, wrist at the origin) ----------
function mine(flip) { const g = new THREE.Group(), m = gloveM.clone(); m.scale.multiplyScalar(.86); if (flip) m.scale.x *= -1; m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.castShadow = false; } }); g.add(m); scene.add(g); g.userData.mats = []; m.traverse(o => { if (o.isMesh && /gloss/.test(o.material.name)) g.userData.mats.push(o.material); }); return g; }
const myR = mine(false), myL = mine(true);

// ---------- opponents ----------
const actors = {}, busy = {};
function actor(id) {
  if (actors[id]) return actors[id]; if (id === 'biscuit') return make(id, first); if (!busy[id]) busy[id] = loadModel('boxing/' + id + '.glb').then(m => { make(id, m); }).catch(() => { busy[id] = null; }); return null;
}
function make(id, m) { const a = actors[id] = new Actor(m); a.g.visible = false; scene.add(a.g); if (a.mats.gloss) a.mats.gloss.envMapIntensity = 1.2; return a; }
// guards: where the gloves are (character space, its left first) and which punch gets through
const GUARDS = {
  high: { open: 'uppercut', label: 'High guard', L: V(.115, -.02, .29), R: V(-.115, -.02, .29) },
  wide: { open: 'jab', label: 'Arms wide', L: V(.36, -.2, .24), R: V(-.36, -.2, .24) },
  tight: { open: 'hook', label: 'Tight guard', L: V(.07, -.13, .36), R: V(-.07, -.04, .33) }
};
const NAMES = { jab: 'Jab', hook: 'Hook', uppercut: 'Uppercut' }, ART = { jab: 'a jab', hook: 'a hook', uppercut: 'an uppercut' };
class Spring { constructor(k, c) { this.k = k; this.c = c; this.x = 0; this.v = 0; } kick(v) { this.v += v; } step(dt) { const n = 2, h = dt / n; for (let i = 0; i < n; i++) { this.v += (-this.k * this.x - this.c * this.v) * h; this.x += this.v * h; } } zero() { this.x = this.v = 0; } }
const S = { hx: new Spring(170, 11), hy: new Spring(150, 10), hz: new Spring(150, 9), tx: new Spring(90, 9), ty: new Spring(80, 8), z: new Spring(46, 9), x: new Spring(46, 9), y: new Spring(220, 15) };
const _p = V(), _q = V(), _r = V(), _s = V(), _t = V(), _hl = V(), _hr = V(), _quat = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), POLE_L = V(.7, -.8, -.25), POLE_R = V(-.7, -.8, -.25);

class Crowd { // a quiet room tone that swells when something happens
  constructor() { const a = AC; this.g = a.createGain(); this.g.gain.value = 0; this.f = a.createBiquadFilter(); this.f.type = 'bandpass'; this.f.frequency.value = 620; this.f.Q.value = .5; this.s = a.createBufferSource(); this.s.buffer = getNoise(); this.s.loop = true; this.s.connect(this.f).connect(this.g).connect(master); this.s.start(); }
  set(e) { const t = AC.currentTime; this.g.gain.setTargetAtTime(.022 + e * .13, t, .12); this.f.frequency.setTargetAtTime(560 + e * 700, t, .15); }
  stop() { try { this.s.stop(); this.g.disconnect(); } catch (_) {} }
}
const bell = (n = 1) => { for (let i = 0; i < n; i++) { tone(1480, .9, { vol: .2, delay: i * .22 }); tone(2217, .6, { vol: .1, delay: i * .22 }); tone(740, .5, { vol: .08, delay: i * .22, type: 'triangle' }); } };

export const Boxing = {
  id: 'boxing', scene, camera,
  howto: {
    title: 'Boxing', color: '#ff5a4a', pose: 'fist',
    phone: 'Boxing: phone in your fist, screen up, top edge forward. Punch! Tilt to dodge, hold A to block.',
    lines: [
      'Hold the phone in your punching hand like a fist: screen up, top edge pointing at the TV. Hold on tight!',
      'Jab: straight forward. Hook: around from the side. Uppercut: up from below.',
      'Read their guard and throw the punch that gets through.',
      'A glove flashes before it comes: tilt the phone to lean away, then hit back. Hold A to block.'
    ]
  },
  enter() {
    this.fans = fans; this.foe = 0; this.toSelect(); fans.e = 0; fans.base = 0;
    for (const f of FOES) if (actors[f.id]) actors[f.id].g.visible = false;
    if (!this.warmed) { this.warmed = true; actor('biscuit').g.visible = true; warn.visible = dizzy.visible = true; warm(scene, camera); warn.visible = dizzy.visible = false; for (const f of FOES) actor(f.id); }
  },
  exit() { if (this.crowd) { this.crowd.stop(); this.crowd = null; } },
  begin() { audio(); if (AC && !this.crowd) this.crowd = new Crowd(); this.toSelect(); },
  toSelect() {
    Object.assign(this, { state: 'select', t: 0, sel: Math.min(this.unlocked(), Math.max(0, this.foe)), block: false, lean: 0, flash: 0, punch: null, att: null, stagger: 0, combo: 0, comboT: 0, fall: 0, fallV: 0, hp: 100, ohp: 100, taunt: 0, camK: 0, power: 0, down: 0, wordT: 0 });
    for (const k in S) S[k].zero(); sparks.clear(); sweat.clear(); warn.visible = dizzy.visible = false; this.show(this.sel);
  },
  unlocked() { let n = 0; while (n < 3 && store.get('box-' + FOES[n].id)) n++; return n; },
  list() { const u = this.unlocked(); return roster(FOES.map((f, i) => ({ name: f.name, sub: f.sub, col: f.col, locked: i > u, done: store.get('box-' + f.id) }))); },
  show(i) { this.sel = i; for (let k = 0; k < 4; k++) { const a = actor(FOES[k].id); if (a) { a.g.visible = k === i; if (k === i) { a.fresh = true; } } } this.hop = 0; },
  start(i) {
    const F = this.F = FOES[i]; this.foe = i; const a = this.A = actor(F.id); if (!a) return; for (const f of FOES) if (actors[f.id]) actors[f.id].g.visible = f.id === F.id;
    Object.assign(this, { state: 'walk', t: 0, hp: 100, ohp: F.hp, lives: F.lives, clock: 100, guard: 'high', guardT: 2, att: null, queue: [], cool: 2.2, punch: null, combo: 0, comboT: 0, bestCombo: 0, landed: 0, thrown: 0, dodged: 0, power: 0, myDowns: 0, stagger: 0, taunt: 0, fall: 0, fallV: 0, down: 0, score: 0, won: false, koed: false, lean: 0, flash: 0, shown: {}, wordT: 0, hurtFace: 0, swing: 0 });
    this.barMe = this.barMe || new Bar(); this.barFoe = this.barFoe || new Bar(); this.barMe.reset(); this.barFoe.reset();
    a.g.position.set(0, .1, -10.6); a.g.rotation.set(0, 0, 0); a.fresh = true; for (const k in S) S[k].zero(); fans.excite(1); sfx.cheer(); if (this.gp) this.gp = null;
    _hl.set(.2, 1.1, .3); _hr.set(-.2, 1.1, .3); this.hl = _hl.clone(); this.hr = _hr.clone();
  },
  press(k) {
    const s = this.state;
    if (s === 'select') { if (k === 'b') { go(games.menu); return; } if (k !== 'a') return; const cs = this.list(), i = over(cs), j = i < 0 ? this.sel : i; if (cs[j].locked) { sfx.bad(); return; } this.start(j); return; }
    if (s === 'over') { if (this.t < 1) return; if (k === 'a') { this.foe = this.won ? Math.min(3, this.foe + 1) : this.foe; this.toSelect(); } else this.toSelect(); return; }
    if (k === 'b') { this.toSelect(); return; }
    if (k !== 'a') return;
    if (s === 'walk') { if (this.t > .5) this.t = Math.max(this.t, 4.2); return; }
    if (inp.mode === 'mouse') this.onPunch({ type: 'jab', m: 22 }); else if (s === 'youdown') this.onPunch({ type: 'jab', m: 18 }); else this.block = true;
  },
  release(k) { if (k === 'a') this.block = false; },
  onKey(k) { if (inp.mode !== 'mouse') return; if (k === 'h') this.onPunch({ type: 'hook', m: 24, side: 1 }); if (k === 'u') this.onPunch({ type: 'uppercut', m: 24 }); if (k === 'j') this.onPunch({ type: 'jab', m: 22 }); if (k === 'b') { this.block = true; setTimeout(() => { this.block = false; }, 700); } },
  classify(e) {
    if (e.type) return e;
    if (e.aw) {
      // world-frame acceleration (from the phone) → your frame: x right, y up, -z towards the TV
      const v = _t.set(e.aw[0], e.aw[2], -e.aw[1]).applyQuaternion(inp.qCal);
      const up = Math.abs(v.y), fwd = Math.abs(v.z), lat = Math.abs(v.x);
      if (up > .85 * Math.max(fwd, lat) && up > 6) return { type: 'uppercut', m: e.m };
      if (lat > 1.15 * fwd) return { type: 'hook', m: e.m, side: Math.sign((e.r || [0])[0]) || -Math.sign(v.x) || 1 };
      return { type: 'jab', m: e.m };
    }
    const [ra, rb] = e.r || [0, 0, 0];               // rotation rates around the phone's z (screen) and x (width) axes
    if (Math.abs(ra) > 230 && Math.abs(ra) > Math.abs(rb)) return { type: 'hook', m: e.m, side: Math.sign(ra) };
    if (rb > 200) return { type: 'uppercut', m: e.m };
    return { type: 'jab', m: e.m };
  },
  // the hit is decided and shown right here, in the frame the phone reports it
  onPunch(e) {
    if (this.state === 'youdown') { this.rise = Math.min(1, this.rise + .13); tone(200 + this.rise * 300, .1, { vol: .3, type: 'triangle' }); buzz(20); fans.excite(.4 + this.rise * .5); return; }
    if (this.state !== 'fight' && this.state !== 'count') return;
    const p = this.classify(e), power = clamp((p.m - 12) / 22, .3, 1.4), side = p.side || 1, a = this.A;
    this.block = false; this.punch = { type: p.type, t: .03, side, wide: 0 }; this.thrown++;
    noise(.1, { f: 900, f2: 2600, q: 1, vol: .22 }); if (this.state !== 'fight') return;
    a.world('head', _p); _p.y += p.type === 'uppercut' ? .0 : .1; _p.z += .14; if (p.type === 'hook') _p.x += side * .08; this.punch.at = _p.clone();
    const open = GUARDS[this.guard].open === p.type || this.stagger > 0 || this.taunt > 0, F = this.F, scr = toScreen(_p, camera);
    if (!open) {
      this.combo = 0; fx.hit(.32, { stop: .02 }); this.punch.at.z += .2; this.punch.at.y -= .06; tone(170, .09, { vol: .4, f2: 110, type: 'triangle' }); noise(.07, { f: 620, vol: .45 }); buzz(20); S.z.kick(-.5); S.tx.kick(-1.2); this.ohp = Math.max(1, this.ohp - (F.stone ? 0 : 1)); sparks.spawn(this.punch.at, 5, ['#8ab0ff', '#ffffff'], 1.6, .018, -5, .3);
      pop(scr.x, scr.y - view.H * .08, 'Blocked! Try ' + ART[GUARDS[this.guard].open], '#a8d0ff', view.H * .042); return;
    }
    this.combo++; this.comboT = 2.4; this.bestCombo = Math.max(this.bestCombo, this.combo); this.landed++;
    const sup = this.power >= 1, crit = this.stagger > 0 || this.taunt > 0, dmg = Math.round({ jab: 7, hook: 10, uppercut: 12 }[p.type] * lerp(.75, 1.15, power / 1.4) * (1 + Math.min(.6, (this.combo - 1) * .1)) * (crit ? 1.35 : 1) * (sup ? 2.6 : 1));
    this.power = sup ? 0 : Math.min(1, this.power + .13); this.ohp = Math.max(0, this.ohp - dmg); this.score += dmg * 10; this.hurtFace = 1; this.taunt = 0; this.guardT = Math.min(this.guardT, .35); if (this.stagger > 0) this.stagger -= .12;
    if (this.att && this.att.t < this.att.wind && (sup || p.type !== 'jab')) { this.att = null; this.queue = []; this.cool = rand(...F.gap); warn.visible = false; }
    const s = power * (sup ? 1.9 : 1) + .5;                                             // body physics
    if (p.type === 'uppercut') { S.hx.kick(-15 * s); S.tx.kick(-4 * s); S.y.kick(1.5 * s); S.z.kick(-.9 * s); } else if (p.type === 'hook') { S.hy.kick(-side * 15 * s); S.hz.kick(side * 8 * s); S.ty.kick(-side * 6 * s); S.x.kick(-side * 1.3 * s); } else { S.hx.kick(-11 * s); S.tx.kick(-3 * s); S.z.kick(-1.5 * s); }
    a.flash = .8; const dir = p.type === 'uppercut' ? [0, 1] : p.type === 'hook' ? [-side, 0] : [0, -.4];
    fx.hit((.7 + power * .5) * (sup ? 1.7 : 1), { dir, stop: sup ? .11 : .06 }); if (sup) { fx.slow(.5, .3); sfx.boom(); }
    fans.excite(.35 + power * .3 + (sup ? .5 : 0)); tone(120, .2, { vol: .85, f2: 38 }); tone(260, .05, { vol: .3, f2: 90, type: 'square' }); noise(.04, { f: 3000, vol: .55 }); noise(.15, { f: 420, vol: .6 }); buzz(sup ? 160 : 60); padSound(0, { f: 150, f2: 50, d: .12, vol: .7, type: 'triangle' });
    _q.copy(_p); _q.z += .1; rings.spawn(_q, { color: sup ? 0xffd040 : 0xffe8b0, r: .26 + power * .2 + (sup ? .5 : 0), d: .28 }); sweat.spawn(_p, 14, ['#cfeaff', '#ffffff'], 2.6, .016, -8, .7); sparks.spawn(_p, sup ? 60 : 18, sup ? ['#ffd84a', '#fff4c0', '#ff9a2a'] : ['#ffffff', '#ffd84a', '#ff8a5a'], sup ? 5 : 3, .028, -4, sup ? .8 : .35);
    pop(scr.x + rand(-30, 30), scr.y - view.H * .07, (sup ? 'SUPER ' + NAMES[p.type].toUpperCase() : NAMES[p.type]) + '  ' + dmg, sup ? '#ffd84a' : crit ? '#ffb03a' : '#ffffff', view.H * (sup ? .09 : .05 + Math.min(.03, this.combo * .005)));
    if (this.ohp <= 0) this.floor(dir, side);
  },
  floor(dir, side) {            // they go down
    this.lives--; this.att = null; this.queue = []; warn.visible = false; this.state = 'down'; this.t = 0; this.fall = .02; this.fallV = 1.2; this.fallSide = side * (dir[0] ? 1 : .3); this.count = 0; fx.slow(1.0, .22); fans.excite(1); sfx.cheer(); noise(.5, { f: 300, f2: 60, type: 'lowpass', vol: .8 }); this.final = this.lives <= 0; this.power = Math.min(1, this.power + .3); this.stagger = 0;
  },
  hitMe(A) {
    const F = this.F, sd = A.side; this.dodgeSide = 0;
    const dodged = sd === 0 ? Math.abs(this.lean) > .5 : this.lean * sd > .5;           // lean away: punch from your left → lean right
    if (dodged) { this.dodged++; this.score += 50; this.power = Math.min(1, this.power + .22); pop(view.W * (.5 + this.lean * .2), view.H * .4, 'Dodged!', '#7ef0a4', view.H * .07); noise(.2, { f: 700, f2: 200, vol: .3 }); fx.slow(.28, .35); buzz(30); if (!this.queue.length) { this.stagger = F.stone ? 1.8 : 1.35; S.z.kick(1.6); S.tx.kick(5); } return; }
    if (this.block) { this.hp = Math.max(0, this.hp - 2); tone(140, .1, { vol: .5, type: 'triangle' }); noise(.1, { f: 500, vol: .5 }); buzz(60); pop(view.W / 2, view.H * .42, 'Blocked', '#a8d0ff', view.H * .055); fx.hit(.6, { dir: [sd, .2], stop: .03 }); S.z.kick(-.8); if (this.hp <= 0) this.iFall(); return; }
    this.hp = Math.max(0, this.hp - F.dmg); this.flash = 1; this.combo = 0; this.power *= .6; fx.hit(1.6, { dir: [sd || rand(-.5, .5), .7], stop: .08 }); this.camV = (this.camV || 0) + (sd || .4) * 3.4; sfx.boom(); buzz(250); fans.excite(.7); pop(view.W / 2, view.H * .42, 'Ouch!', '#ff7a7a', view.H * .075);
    if (this.hp <= 0) this.iFall();
  },
  iFall() { this.state = 'youdown'; this.t = 0; this.rise = 0; this.count = 0; this.myDowns++; this.att = null; this.queue = []; warn.visible = false; fx.slow(.6, .3); fans.excite(1); },
  finish(won, ko) {
    this.state = 'over'; this.t = 0; this.won = won; this.koed = ko; bell(3); won ? sfx.cheer() : sfx.buzzer(); fans.base = won ? .75 : 0;
    if (won) this.score += 1000 + (ko ? 500 : 0) + Math.round(this.hp * 8 + this.clock * 6); this.stars = won ? 1 + (this.myDowns === 0 ? 1 : 0) + (this.hp >= 50 && ko ? 1 : 0) : 0;
    const k = 'box-' + this.F.id; if (this.stars > store.get(k)) store.set(k, this.stars); this.isBest = this.score > store.get('boxing'); if (this.isBest) store.set('boxing', this.score); this.block = false;
  },
  idle(dt, t) { this.tick(dt, t); },
  update(dt, t) { this.tick(dt, t); },
  tick(dt, t) {
    this.t += dt; const s = this.state; this.flash = Math.max(0, this.flash - dt * 1.8); this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; this.hurtFace = Math.max(0, this.hurtFace - dt * 2.2);
    if (s !== 'over' && s !== 'select') fans.base = 0; if (s === 'select') fans.base = .1;
    fans.update(dt, t); if (this.crowd && AC) this.crowd.set(fans.u.fe.value); sparks.update(dt); sweat.update(dt, 0); rings.update(dt);
    for (const f of flashes) { f.material.opacity = Math.max(0, f.material.opacity - dt * 7); if (Math.random() < dt * (.25 + fans.e * 2.2)) { const r = rand(0, 7) | 0; f.position.set(rand(2, 9) * pick([-1, 1]), .3 + r * .36, -6 - r * .78); f.scale.setScalar(rand(.6, 1.3)); f.material.opacity = 1; } }
    beams.forEach((b, i) => { b.cone.rotation.z += Math.sin(t * .6 + i * 2) * dt * .05; });
    if (s === 'select') this.selecting(dt, t); else if (s === 'walk') this.walking(dt, t);
    else {
      if (s === 'count') { const b = Math.ceil(this.t); if (this.t > 1.6) { this.state = 'fight'; } }
      if (s === 'fight') this.fight(dt, t); if (s === 'down') this.downed(dt); if (s === 'youdown') this.meDown(dt);
      this.view(dt, t); this.poseFoe(dt, t);
    }
    if (this.barMe && s !== 'select') { this.barMe.update(dt, this.hp / 100); this.barFoe.update(dt, this.F ? this.ohp / this.F.hp : 1); }
    this.myGloves(dt, t);
  },
  selecting(dt, t) {
    const cs = this.list(), i = over(cs); if (i >= 0 && i !== this.sel) { sfx.blip(); this.show(i); } const f = FOES[this.sel], a = actor(f.id); this.hop += dt;
    camera.position.set(Math.sin(t * .22) * .35 - .1, 1.42, .72); camera.lookAt(0, 1.13, -1.6); if (!a) return; if (!a.g.visible) this.show(this.sel);
    const k = ease.out(this.hop / .35); a.g.position.set(0, 0, -1.7 - (1 - k) * 1.2); a.g.rotation.y = Math.sin(t * .6) * .22; const b = Math.sin(t * f.bob * 1.6), up = f.id === 'greta' ? 0 : Math.max(0, Math.sin(t * f.bob * .5));
    a.look = camera.position; a.crouch = .05 + b * .012; a.L.spine.set(.05, 0, 0); a.L.chest.set(0, Math.sin(t * f.bob * .8) * .12, 0); a.L.head.set(-.03, 0, Math.sin(t * .9) * .06);
    const p = Math.sin(t * f.bob * .8), Z = a.sh; _hl.set(.2, Z - .06 + b * .02, .3 + Math.max(0, p) * .14); _hr.set(-.2, Z - .06 - b * .02, .3 + Math.max(0, -p) * .14); if (f.id === 'greta') { _hl.set(.13, Z - .22, .27); _hr.set(-.13, Z - .22, .27); } if (f.id === 'duke' && Math.sin(t * .7) > .3) { _hr.set(-.4, Z + .5, .1); }
    this.hl = (this.hl || _hl.clone()).lerp(_hl, 1 - Math.exp(-dt * 10)); this.hr = (this.hr || _hr.clone()).lerp(_hr, 1 - Math.exp(-dt * 10)); a.hand('L', this.hl, POLE_L); a.hand('R', this.hr, POLE_R); a.mood.brow = f.id === 'biscuit' ? -.3 : .5; a.mood.lift = .2; a.mood.mouth = f.id === 'biscuit' ? .5 : 0; a.mood.lid = 0; a.stance.w = f.stance; a.stand(dt); a.update(dt, t);
  },
  walking(dt, t) {
    const a = this.A, T = this.t, F = this.F, k = clamp((T - .2) / 3.6, 0, 1), g = a.g; g.position.z = lerp(-10.2, FZ - .1, k < 1 ? k * (1.6 - .6 * k) : 1); const inr = g.position.z > -4.35; g.position.y = inr ? 0 : .08; const jump = clamp(1 - Math.abs(g.position.z + 4.3) / .7, 0, 1); g.position.y += jump * .35;
    a.crouch = .06 + Math.abs(Math.sin(T * 7)) * .035; a.L.spine.set(.06, 0, 0); a.L.chest.set(0, Math.sin(T * 7) * .16, 0); a.L.head.set(0, 0, Math.sin(T * 3.5) * .05); a.look = camera.position; const Z = a.sh, cheer = T > 1 && T < 2.6;
    _hl.set(cheer ? .42 : .24, cheer ? Z + .48 : Z - .16, cheer ? .05 : .28 + Math.sin(T * 7) * .1); _hr.set(cheer ? -.42 : -.24, cheer ? Z + .48 + Math.sin(T * 14) * .05 : Z - .16, cheer ? .05 : .28 - Math.sin(T * 7) * .1); this.hl.lerp(_hl, 1 - Math.exp(-dt * 9)); this.hr.lerp(_hr, 1 - Math.exp(-dt * 9)); a.hand('L', this.hl, POLE_L); a.hand('R', this.hr, POLE_R);
    Object.assign(a.mood, { brow: .4, lift: .2, mouth: .4, lid: 0 }); a.stance.w = F.stance; a.stance.d = .16; a.stand(dt); a.update(dt, t); fans.excite(.8);
    const c = ease.inOut(k); camera.position.set(lerp(1.5, CAM.x, c), lerp(1.95, CAM.y, c), lerp(-2.2, CAM.z, c)); _p.set(0, lerp(1.35, 1.42, c), lerp(g.position.z, -2, c * c)); camera.lookAt(_p);
    if (T > 4.2) { this.state = 'count'; this.t = 0; g.position.set(0, 0, FZ); bell(1); }
  },
  fight(dt, t) {
    const F = this.F; this.clock -= dt; if (this.clock <= 0) { this.clock = 0; this.finish(this.ohp / F.hp + this.lives - 1 < this.hp / 100, false); return; }
    this.stagger = Math.max(0, this.stagger - dt); this.taunt = Math.max(0, this.taunt - dt); const last = F.id === 'duke' && this.lives === 1, sp = last ? .82 : 1;
    if (!this.att) {
      if (this.stagger > 0) return; this.guardT -= dt; if (this.guardT <= 0) { this.guard = pick(Object.keys(GUARDS).filter(g => g !== this.guard)); this.guardT = rand(...F.guardT); noise(.06, { f: 500, vol: .12 }); }
      if (this.taunt > 0) return; this.cool -= dt; if (this.cool > 0) return;
      if (!this.queue.length) { if (Math.random() < F.taunt) { this.taunt = 1.5; this.cool = rand(...F.gap) * .6 + 1.5; [0, 1, 2, 3].forEach(i => tone(F.pitch * (1.5 - i * .1), .12, { type: 'triangle', vol: .2, delay: i * .16, f2: F.pitch })); return; } const n = 1 + (Math.random() * F.combo | 0); let sd = pick([-1, 1]); this.queue = Array.from({ length: n }, (_, i) => { const q = { side: Math.random() < .16 && F.id !== 'biscuit' ? 0 : sd, feint: false }; sd = -sd; return q; }); if (F.feint && Math.random() < F.feint) this.queue.unshift({ side: -this.queue[0].side || 1, feint: true }); this.first = true; }
      const q = this.queue.shift(), wind = F.wind * sp * (this.first ? 1 : .72); this.first = false; this.att = { side: q.side, feint: q.feint, t: 0, wind, strike: F.strike, hand: q.side > 0 ? 'R' : q.side < 0 ? 'L' : pick(['L', 'R']), done: false }; tone(F.pitch, wind, { type: 'triangle', vol: .13, f2: F.pitch * 2 });
    } else {
      const A = this.att; A.t += dt; if (A.feint && A.t > A.wind * .55) { this.att = null; this.cool = .12; return; }
      if (A.t >= A.wind + A.strike * .75 && !A.done) { A.done = true; this.hitMe(A); if (this.state !== 'fight') return; } if (A.t > A.wind + A.strike + .2) { this.att = null; this.cool = this.queue.length ? .05 : rand(...F.gap) * sp; }
    }
  },
  downed(dt) {
    this.fallV += dt * (this.t < .12 ? 2 : 7.5); this.fall += this.fallV * dt; if (this.fall >= 1) { this.fall = 1; if (this.fallV > 1.2) { this.fallV *= -.22; if (!this.thud) { this.thud = true; sfx.boom(); fx.hit(1.4, { dir: [0, 1], stop: .05 }); buzz(180); sweat.spawn(_p.copy(this.A.g.position).setZ(this.A.g.position.z - 1).setY(.1), 26, ['#e8e0d0', '#ffffff'], 2.2, .03, -4, .8); } } else this.fallV = 0; }
    const C = this.final ? 3.4 : 3.0; if (this.t > 1.2) { const n = Math.min(this.final ? 10 : 9, 1 + Math.floor((this.t - 1.2) / .32)); if (n !== this.count) { this.count = n; tone(520, .07, { type: 'square', vol: .08 }); } }
    if (this.t > (this.final ? 4.4 : 3.9)) { this.thud = false; if (this.final) { this.finish(true, true); return; } this.state = 'rise'; this.t = 0; }
  },
  meDown(dt) {
    if (this.t > 1) { const n = 1 + Math.floor((this.t - 1) / .62); if (n !== this.count) { this.count = n; tone(420, .09, { type: 'square', vol: .1 }); } } this.rise = Math.max(0, this.rise - dt * .05);
    if (this.rise >= 1) { this.state = 'count'; this.t = .6; this.hp = Math.max(38, 58 - this.myDowns * 8); this.cool = 1.6; sfx.cheer(); bell(1); this.rise = 0; } else if (this.count > 10 || this.myDowns > 3) { this.finish(false, true); }
  },
  view(dt, t) {
    // lean follows the tilt smoothly, with a small dead zone so you stand still when holding level
    const r = inp.sroll, dz = 6; let want = clamp(Math.sign(r) * Math.max(0, Math.abs(r) - dz) / 22, -1, 1); if (inp.mode === 'mouse' && !inp.touch) want = clamp(inp.jx + (Math.abs(inp.mx - view.W / 2) > view.W * .3 ? Math.sign(inp.mx - view.W / 2) : 0), -1, 1);
    this.lean = damp(this.lean, want, 15, dt); this.camV = (this.camV || 0); this.camR = (this.camR || 0); this.camV += (-90 * this.camR - 9 * this.camV) * dt; this.camR += this.camV * dt;
    const L = this.lean, D = this.down = damp(this.down, this.state === 'youdown' ? 1 - this.rise * .85 : this.state === 'over' && !this.won ? .75 : 0, 5, dt), win = this.state === 'over' && this.won ? ease.inOut(this.t / 2) : 0;
    camera.position.set(CAM.x + L * .4 + win * 1.1, CAM.y - Math.abs(L) * .1 - D * 1.15 + Math.sin(t * 2.1) * .006 + win * .1, CAM.z + D * .25 + win * .2); _p.set(L * .12, lerp(1.42, 2.9, D) - (this.state === 'down' || win ? .55 * ease.inOut(this.state === 'down' ? this.t : 1) : 0), -2); camera.lookAt(_p); camera.rotateZ(-L * .13 - this.camR * .35 + D * .22);
  },
  myGloves(dt, t) {
    const on = !['select', 'walk'].includes(this.state) || inp.mode === null; myR.visible = myL.visible = on && !(this.state === 'over' && this.t > .4 && !this.won); if (!on) return;
    const f = _t.set(0, 0, -1).applyQuaternion(inp.q), P = this.punch, cq = camera.quaternion, bob = Math.sin(t * 3.1) * .006, br = Math.sin(t * 6.3) * .004; let e = 0;
    if (P) { P.t += dt; e = P.t < .05 ? ease.out(P.t / .05) : Math.pow(1 - clamp((P.t - .09) / .26, 0, 1), 1.7); if (P.t > .36) this.punch = null; }
    // rest: follows where the phone points, orientation 1:1
    _p.set(.25 + clamp(f.x, -1, 1) * .3, -.27 + bob + clamp(f.y, -.8, 1) * .26, -.5).applyQuaternion(cq).add(camera.position); this.bl = damp(this.bl || 0, this.block ? 1 : 0, 22, dt); if (this.bl > .01) { _q.set(.1, -.13, -.42).applyQuaternion(cq).add(camera.position); _p.lerp(_q, this.bl); }
    myR.position.copy(_p); myR.quaternion.copy(cq).multiply(inp.q); if (this.bl > .01) { _quat.copy(cq).multiply(_qp.setFromEuler(_e.set(1.15, .3, .1))); myR.quaternion.slerp(_quat, this.bl); }
    if (P && e > 0) {
      const at = P.at || _s.set(0, 1.6, -1.2); _q.copy(at); _q.z += .16; const side = P.side; if (P.type === 'hook') { _q.x += Math.sin(e * Math.PI) * .42 * side + side * .06; } else if (P.type === 'uppercut') { _q.y += -.1 - (1 - e) * .5; _q.z += .04; }
      myR.position.lerp(_q, e); _r.subVectors(at, camera.position).normalize(); _e.set(P.type === 'uppercut' ? 1.15 : .08, P.type === 'hook' ? side * .95 : 0, P.type === 'jab' ? -.6 : P.type === 'hook' ? -side * 1.2 : 0); _quat.setFromEuler(_e); myR.quaternion.slerp(_quat, Math.min(1, e * 1.2));
    }
    _p.set(-.25, -.27 - bob, -.5).applyQuaternion(cq).add(camera.position); _q.set(-.1, -.14, -.4).applyQuaternion(cq).add(camera.position); _p.lerp(_q, this.bl); myL.position.copy(_p); myL.quaternion.copy(cq).multiply(_qp.setFromEuler(_e.set(lerp(.5, 1.15, this.bl) + br, -.32, 0)));
    const g = this.power >= 1 ? .5 + .4 * Math.sin(t * 9) : 0; for (const m of myR.userData.mats) m.emissive.setRGB(g * 1.2, g * .7, g * .05); if (g && Math.random() < dt * 24) sparks.spawn(_q.copy(myR.position).addScaledVector(_t.set(0, 0, -.12).applyQuaternion(myR.quaternion), 1), 1, ['#ffd84a', '#ffb02a'], .5, .014, 1.2, .5);
  },
  poseFoe(dt, t) {
    const a = this.A, F = this.F, g = a.g, st = this.state; for (const k in S) S[k].step(dt); const G = GUARDS[this.guard], A = this.att, Z = a.h, dz = this.stagger > 0 ? 1 : 0, lau = this.taunt > 0 ? 1 : 0;
    if (st === 'rise') { this.fall = 1 - ease.inOut(clamp((this.t - .1) / 1.1, 0, 1)); if (this.t > 1.5) { this.state = 'fight'; this.ohp = F.hp; this.barFoe.reset(1); this.cool = 1.4; this.guard = 'high'; this.fall = 0; bell(1); } }
    const fall = this.fall, b = Math.sin(t * F.bob), b2 = Math.sin(t * F.bob * .5), dance = 1 - fall;
    g.position.set((b2 * .13 * (F.id === 'greta' ? .4 : 1) + S.x.x) * dance + fall * this.fallSide * -.15 || 0, fall * .12, FZ + S.z.x - fall * .25 + (A && A.t > A.wind ? .16 : 0) * dance); g.rotation.set(-fall * 1.45, Math.sin(t * 1.1) * .07 * dance + S.ty.x * .25, fall * -this.fallSide * .18 || 0);
    a.crouch = (.06 + b * .014 + dz * .06 - S.y.x * .6) * dance + Math.sin(Math.min(1, fall) * Math.PI) * .2; a.offX = 0; let sx = .1 - S.tx.x * -.12, sy = S.ty.x * .35, sz = 0, lift = 0;
    // arms
    _hl.copy(G.L).multiplyScalar(1).add(_s.set(0, Z + .08, 0)); _hr.copy(G.R).add(_s); _hl.y += b * .012; _hr.y -= b * .012; let r = 12; const pl = _p.copy(POLE_L), pr = _q.copy(POLE_R); if (this.guard === 'wide') { pl.set(.5, -1, -.1); pr.set(-.5, -1, -.1); }
    warn.visible = false;
    if (A) {
      const h = A.hand === 'L' ? _hl : _hr, sg = A.hand === 'L' ? 1 : -1, k = A.t / A.wind;
      if (k < 1) { const q = ease.out(k * 1.6); h.set(sg * lerp(.2, .46, q), Z + lerp(0, A.side ? .02 : -.18, q), lerp(.25, -.12, q)); sy += sg * -.55 * q; sx -= .1 * q; a.crouch += q * .05; warn.visible = this.state === 'fight'; const wp = _r.copy(a.P['hand' + A.hand]).applyMatrix4(g.matrixWorld); warn.position.copy(wp); warn.position.z += .12; const p = k * k; warn.scale.setScalar(.25 + p * .75 + Math.sin(t * 40) * .05); warn.material.rotation = t * 2; warn.material.opacity = .45 + p * .55; }
      else { const q = clamp((A.t - A.wind) / A.strike, 0, 1.4), e = q < 1 ? ease.out(q) : 1; _r.copy(camera.position); _r.x -= this.lean * .4; _r.y -= .1; a.toLocal(_r, _r); h.set(lerp(sg * .46, _r.x + (A.side ? sg * .02 : 0), e) + (A.side ? Math.sin(e * Math.PI) * sg * .25 : 0), lerp(Z, _r.y, e), lerp(-.1, Math.min(_r.z, .86), e)); sy += sg * .6 * e - sg * .3; sx += .22 * e; r = 60; }
    }
    if (dz) { _hl.set(.34, Z - .55 + b * .05, .2); _hr.set(-.36, Z - .5 - b * .05, .16); sz = Math.sin(t * 5) * .14; sx += .12; }
    if (lau) { _hl.set(.2, Z - .5, .2); _hr.set(-.2, Z - .5, .2); sx -= .22 + Math.abs(Math.sin(t * 16)) * .06; }
    if (fall > .1) { _hl.set(.62, Z - .1, .0); _hr.set(-.62, Z - .05, .0); r = 8; sx = lerp(sx, -.1, fall); } if (st === 'over' && !this.won) { _hl.set(.45, Z + .45 + Math.abs(b) * .1, .1); _hr.set(-.45, Z + .45 + Math.abs(b) * .1, .1); }
    if (st === 'count' && this.t < 1) { _hl.set(.12, Z - .15, .34); _hr.set(-.12, Z - .15, .34); }
    const kk = 1 - Math.exp(-dt * r); this.hl.lerp(_hl, kk); this.hr.lerp(_hr, kk); a.hand('L', this.hl, pl); a.hand('R', this.hr, pr);
    a.L.spine.set(sx * .6, sy * .4, sz * .5); a.L.chest.set(sx * .5, sy * .7, sz * .5); a.L.head.set(clamp(S.hx.x * .12, -.9, .5) - sx * .7 + (lau ? -.3 : 0), clamp(S.hy.x * .12, -1.2, 1.2) - sy * .8, clamp(S.hz.x * .12, -.6, .6) + (dz ? Math.sin(t * 4) * .2 : 0)); a.L.neck.set(clamp(S.hx.x * .05, -.4, .3), 0, 0);
    const M = a.mood, hf = this.hurtFace; M.brow = A ? 1 : hf > .2 || dz ? -.8 : lau ? -.5 : F.id === 'biscuit' ? .1 : .45; M.lift = hf > .2 || lau ? 1 : A ? -.4 : 0; M.mouth = hf > .1 ? 1 : lau ? .7 + Math.sin(t * 16) * .4 : A ? .5 : 0; M.lid = fall > .5 ? 1 : hf > .4 ? .9 : dz ? .45 : lau ? .6 : A ? .1 : .12; a.look = camera.position;
    if (a.mats.skin) { const u = clamp(1 - this.ohp / F.hp, 0, 1) * .16; a.mats.skin.emissive.setRGB(u * .5 + a.flash * .3, a.flash * .2, a.flash * .2); }
    a.limbs.legL.on = a.limbs.legR.on = fall < .3; if (fall >= .3) { a.L.legL.set(-.25 * fall, .2, .25); a.L.legR.set(-.1 * fall, -.2, -.2); a.L.shinL.set(.5 * fall, 0, 0); a.L.shinR.set(.2 * fall, 0, 0); a.fresh = true; } else { a.stance.w = F.stance + dz * .15; a.stance.d = .15; a.stand(dt); }
    const f = a._fl; a.update(dt, t); if (f && a.mats.skin && !a._fl) a.mats.skin.emissive.setScalar(0);
    dizzy.visible = (dz || fall > .9 || st === 'rise') && st !== 'over'; if (dizzy.visible) { a.world('head', dizzy.position); dizzy.position.y += fall > .5 ? .12 : .34; if (fall > .5) dizzy.position.y = .5; dizzy.rotation.y = t * 5; dizzy.children.forEach((c, i) => { c.rotation.y = t * 4; c.position.y = Math.sin(t * 6 + i * 1.3) * .03; }); }
  },
  // ---------- HUD ----------
  powerBar(t) {
    const { W, H } = view, w = W * .22, h = H * .02, x = W * .04, y = H * .165, k = this.power, full = k >= 1; ctx.fillStyle = 'rgba(8,8,24,.75)'; rrect(x - 3, y - 3, w + 6, h + 6, h); ctx.fill(); if (k > .02) { ctx.fillStyle = full ? (Math.sin(t * 14) > 0 ? '#fff4b0' : '#ffd84a') : '#ff9a2a'; rrect(x, y, w * k, h, h * .5); ctx.fill(); } text(full ? 'SUPER PUNCH READY!' : 'Super', x + (full ? 0 : w + H * .02), y + (full ? h * 2.6 : h * .5), H * (full ? .036 : .026), '#ffd84a', 'left', 800, 6);
  },
  arrow(sd, k, t) {                // which way to lean
    const { W, H } = view, x = W / 2 + sd * W * (.2 + .03 * Math.sin(t * 16)), y = H * .5, s = H * .12 * (.8 + k * .3); ctx.save(); ctx.translate(x, y); ctx.scale(sd, 1); ctx.globalAlpha = .35 + .65 * k; ctx.fillStyle = this.lean * sd > .5 ? '#7ef0a4' : '#ffd84a'; ctx.strokeStyle = 'rgba(10,8,30,.85)'; ctx.lineWidth = H * .012; ctx.lineJoin = 'round'; for (const o of [0, .62]) { ctx.beginPath(); ctx.moveTo((-.3 + o) * s, -s * .55); ctx.lineTo((.25 + o) * s, 0); ctx.lineTo((-.3 + o) * s, s * .55); ctx.lineTo((-.05 + o) * s, s * .55); ctx.lineTo((.5 + o) * s, 0); ctx.lineTo((-.05 + o) * s, -s * .55); ctx.closePath(); ctx.stroke(); ctx.fill(); } ctx.restore();
  },
  draw2d(t) {
    const { W, H } = view, s = this.state, F = this.F;
    if (s === 'select') { text('Fight Night', W / 2, H * .1, H * .1, '#fff', 'center', 800, H * .016); const f = FOES[this.sel], cs = this.list(); pill(cs[this.sel].locked ? 'Win the fight before to unlock' : f.word, .2, f.col, .034); drawRoster(cs, this.sel, t); text('Point at a boxer and press A', W / 2, H * .965, H * .028, '#c8d0f0', 'center', 600, 5); pointer('#fff'); return; }
    if (s === 'walk') { plate(F.name, F.sub, F.col, (this.t - .4) / .5, (this.t - 3.7) / .4, .72); return; }
    hurt(this.flash * .9 + (this.hp < 30 && s === 'fight' ? .25 + .12 * Math.sin(t * 6) : 0)); const bw = W * .34, bh = H * .032;
    this.barMe.draw(W * .04, H * .09, bw, bh, 'You', '#3fa0ff'); this.barFoe.draw(W * .96 - bw, H * .09, bw, bh, F.name, F.col, true, { sub: this.lives > 0 ? '●'.repeat(this.lives) : '' }); ctx.fillStyle = 'rgba(10,10,28,.78)'; rrect(W / 2 - H * .075, H * .04, H * .15, H * .095, H * .024); ctx.fill(); text(String(Math.ceil(this.clock)), W / 2, H * .09, H * .066, this.clock < 11 ? '#ff7a6a' : '#fff'); this.powerBar(t);
    if (s === 'fight') {
      const A = this.att, open = GUARDS[this.guard].open;
      if (A && A.t < A.wind && !A.done) { if (A.side) this.arrow(A.side, A.t / A.wind, t); else { this.arrow(-1, A.t / A.wind, t); this.arrow(1, A.t / A.wind, t); } pill(this.dodged < 3 ? (A.side ? 'Tilt ' + (A.side > 0 ? 'right' : 'left') + ' to lean away!' : 'Tilt either way, or hold A to block!') : 'Dodge!', .87, '#ff9a8a', .042); }
      else if (this.stagger > 0) pill('Wide open! Hit hard!', .87, '#7ef0a4', .048); else if (this.taunt > 0) pill('Laughing! Hit now!', .87, '#7ef0a4', .048); else pill(GUARDS[this.guard].label + ': throw ' + ART[open], .87, '#ffd84a', .04);
      if (this.combo > 1) { text(this.combo + ' hits', W * .04, H * .3, H * (.06 + clamp(this.comboT - 2.1, 0, .3) * .1), '#ffd84a', 'left', 800, 9); }
    }
    if (s === 'count' && this.myDowns === 0) big('BOX!', this.t, '#ffd84a'); else if (s === 'count') big('Back up!', this.t, '#7ef0a4', .42, .14);
    if (s === 'down') { if (this.t < 1.3) big(this.final ? 'K.O.!' : 'Knockdown!', this.t, '#ffd84a', .36, this.final ? .26 : .16); else if (!this.final) { text(String(this.count), W / 2, H * .34, H * .22, '#fff', 'center', 800, 14); } else big('K.O.!', 1, '#ffd84a', .36, .26); }
    if (s === 'rise') pill(F.name.split(' ')[0] + ' gets back up! ' + (this.lives === 1 ? 'One more time.' : this.lives + ' to go.'), .4, F.col, .05);
    if (s === 'youdown') { text(String(Math.max(1, this.count)), W / 2, H * .26, H * .18, '#fff', 'center', 800, 12); text('Punch, punch, punch to get up!', W / 2, H * .47, H * .07, '#ffd84a', 'center', 800, 10); const w = W * .4; ctx.fillStyle = 'rgba(8,8,24,.8)'; rrect(W / 2 - w / 2 - 5, H * .57 - 5, w + 10, H * .05 + 10, H * .03); ctx.fill(); if (this.rise > .03) { ctx.fillStyle = '#7ef0a4'; rrect(W / 2 - w / 2, H * .57, w * this.rise, H * .05, H * .025); ctx.fill(); } }
    if (s === 'over') verdict(this.won ? (this.koed ? 'Knockout!' : 'You win on points') : (this.koed ? 'Knocked out' : 'Lost on points'), this.stars, [['Punches landed', this.landed + ' / ' + this.thrown], ['Longest combo', this.bestCombo], ['Dodges', this.dodged], ['Score', this.score]], this.isBest, this.won ? '#ffd84a' : '#ff8a7a', this.t - .6, this.won && this.foe < 3 ? 'A · next boxer      B · back' : 'A · fight again      B · back');
  }
};
glow(Boxing, { strength: .2, radius: .4, threshold: 1.0, vignette: .42, sat: 1.12, contrast: 1.06 });
