// Wizard Duel: the phone is a wand. Hold A and draw a shape in the air, let go and the spell flies.
// Solo: a ladder of five wizards. With a second phone: 1 v 1, seen from the side.
import { THREE, view, ctx, inp, players, sfx, buzz, go, games, text, rrect, results, pop, toScreen, Particles, canvasTex, store, clamp, lerp, rand, pick,
  tone, noise, fx, audio, PCOLORS } from './core.js?v=27';
import { glow, reflections, sky, motes, dot, Rings, face } from './look.js?v=27';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const SPELLS = {
  fire: { name: 'Fire', col: '#ff7a2a', c2: '#ffd84a', beats: 'ice', dmg: 14, time: 1.05, hint: 'up, then down' },
  ice: { name: 'Ice', col: '#5fd0ff', c2: '#e8fbff', beats: 'bolt', dmg: 11, time: 1.0, hint: 'down, then up' },
  bolt: { name: 'Lightning', col: '#c88aff', c2: '#ffffff', beats: 'fire', dmg: 13, time: .8, hint: 'like a Z' },
  shield: { name: 'Shield', col: '#7ef0a4', c2: '#e8fff0', hint: 'a circle' },
  heal: { name: 'Heal', col: '#ff8ac8', c2: '#ffe8f4', hint: 'one line up' }
};
// ---------- shapes ----------
const line = p => p, N = 40;
const circ = (a0, dir) => Array.from({ length: 25 }, (_, i) => [Math.cos(a0 + dir * i / 24 * 6.283), Math.sin(a0 + dir * i / 24 * 6.283)]);
const RAW = {
  fire: [line([[0, 1], [.5, 0], [1, 1]]), line([[1, 1], [.5, 0], [0, 1]]), line([[0, 1], [.35, 0], [.7, 1]])],
  ice: [line([[0, 0], [.5, 1], [1, 0]]), line([[1, 0], [.5, 1], [0, 0]]), line([[0, 0], [.35, 1], [.7, 0]])],
  bolt: [line([[0, 0], [1, 0], [0, 1], [1, 1]]), line([[.75, 0], [.1, .55], [.9, .45], [.25, 1]]), line([[0, .1], [1, 0], [0, 1], [1, .9]])],
  shield: [].concat(...[0, 1, 2, 3, 4, 5, 6, 7].map(i => [circ(i * .785, 1), circ(i * .785, -1)])),
  heal: [line([[0, 1], [0, 0]]), line([[0, 1], [.2, 0]]), line([[.2, 1], [0, 0]])]
};
function resample(p) {
  let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (L < 1e-6) return null;
  const st = L / (N - 1), out = [p[0].slice()]; let d = 0, a = p[0];
  for (let i = 1; i < p.length; i++) { let b = p[i], s = Math.hypot(b[0] - a[0], b[1] - a[1]); while (d + s >= st && s > 0 && out.length < N) { const k = (st - d) / s; a = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; out.push(a); s = Math.hypot(b[0] - a[0], b[1] - a[1]); d = 0; } d += s; a = b; }
  while (out.length < N) out.push(p[p.length - 1].slice()); return out;
}
function norm(p) {
  const q = resample(p); if (!q) return null; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of q) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const s = Math.max(x1 - x0, y1 - y0) || 1, cx = q.reduce((a, b) => a + b[0], 0) / N, cy = q.reduce((a, b) => a + b[1], 0) / N; return { p: q.map(([x, y]) => [(x - cx) / s, (y - cy) / s]), size: s, w: x1 - x0, h: y1 - y0 };
}
const TPL = Object.entries(RAW).flatMap(([id, l]) => l.map(p => ({ id, p: norm(p).p })));
// returns { id, score 0..1 } for a stroke in screen pixels, or null when it's just a twitch
export function recognize(pts, min = 40) {
  // trim the hook that a button press/release leaves at both ends
  const n = pts.length > 5 && norm(pts); if (!n || n.size < min) return null;
  let best = null, bd = 9; for (const t of TPL) { let d = 0; for (let i = 0; i < N; i++) d += Math.hypot(n.p[i][0] - t.p[i][0], n.p[i][1] - t.p[i][1]); d /= N; if (t.id === 'heal' && n.w > n.h * .5) d += .25; if (d < bd) { bd = d; best = t.id; } }
  return bd < .27 ? { id: best, score: clamp(1 - bd / .27, 0, 1) } : null;
}

// ---------- scene: a ruined stone circle at night ----------
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x141430, 12, 60);
const camera = new THREE.PerspectiveCamera(56, view.W / view.H, .05, 300);
sky(scene, { top: 0x060818, mid: 0x1a1c4a, low: 0x4a3a7a, sun: 0xcfd8ff, sunDir: [.35, .42, -.8], clouds: .46, cloudCol: 0x4a4a8a, sunSize: 3 });
reflections(scene, { top: 0x1a1c4a, mid: 0x3a3070, ground: 0x14141e, lamp: 0xb0b8ff, lampPower: 4, intensity: .55 });
scene.add(new THREE.HemisphereLight(0x8a90ff, 0x1a1420, .8)); const moon = new THREE.DirectionalLight(0xb8c4ff, 1.4); moon.position.set(6, 9, -8); scene.add(moon); const front = new THREE.DirectionalLight(0xffc8a0, .5); front.position.set(-3, 4, 8); scene.add(front);
{
  const stone = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#4a4858'; c.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++) for (let k = 0; k < 6; k++) { c.fillStyle = `hsl(${rand(235, 260)},${rand(6, 14)}%,${rand(24, 36)}%)`; c.fillRect(k * w / 6 + (r % 2) * 40 - 40 + 2, r * h / 8 + 2, w / 6 - 4, h / 8 - 4); } for (let i = 0; i < 2500; i++) { c.fillStyle = Math.random() < .5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.05)'; c.fillRect(rand(0, w), rand(0, h), 2, 2); } }, [5, 5]);
  const fl = new THREE.Mesh(new THREE.CircleGeometry(16, 48), new THREE.MeshStandardMaterial({ map: stone, roughness: .75 })); fl.rotation.x = -Math.PI / 2; scene.add(fl);
  const hill = new THREE.Mesh(new THREE.RingGeometry(16, 70, 48), new THREE.MeshLambertMaterial({ color: 0x1c2436 })); hill.rotation.x = -Math.PI / 2; hill.position.y = -.05; scene.add(hill);
  const pm = new THREE.MeshStandardMaterial({ color: 0x5a586a, roughness: .9, flatShading: true }), fl2 = new THREE.MeshBasicMaterial({ color: 0xffa040 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + .26, h = i % 3 === 1 ? rand(2, 3.4) : rand(4.6, 6), x = Math.sin(a) * 11, z = Math.cos(a) * 11 - 2; if (z > 3) continue; const p = new THREE.Mesh(new THREE.CylinderGeometry(.55, .7, h, 8), pm); p.position.set(x, h / 2, z); scene.add(p); if (h > 4) { const t = new THREE.Mesh(new THREE.BoxGeometry(1.7, .4, 1.7), pm); t.position.set(x, h, z); scene.add(t); const f = new THREE.Mesh(new THREE.ConeGeometry(.16, .5, 7), fl2); f.position.set(x * .93, 2.5, z * .93 - .1); scene.add(f); } }
}
for (const x of [-6, 6]) { const l = new THREE.PointLight(0xff8a30, 22, 14, 1.6); l.position.set(x, 2.8, -6); scene.add(l); }
motes(scene, 200, [-8, 8, .2, 5, -9, 4], { size: .035, opacity: .8, color: 0xb8c8ff });
const circle = new THREE.Mesh(new THREE.RingGeometry(5.6, 5.7, 72), new THREE.MeshBasicMaterial({ color: 0x8a7aff, transparent: true, opacity: .7 })); circle.rotation.x = -Math.PI / 2; circle.position.set(0, .02, -1.5); scene.add(circle);
const parts = new Particles(scene, 700, true), rings = new Rings(scene, 10);

function makeWizard(robe, trim, skinC = 0xe0b08a) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: robe, roughness: .7 }), tr = new THREE.MeshStandardMaterial({ color: trim, roughness: .35, metalness: .5, emissive: trim, emissiveIntensity: .15 }), sk = new THREE.MeshStandardMaterial({ color: skinC, roughness: .6 }), wh = new THREE.MeshStandardMaterial({ color: 0xe8e8f0, roughness: .9 });
  const add = (p, geo, mat, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); p.add(o); return o; };
  add(g, new THREE.LatheGeometry([[.62, 0], [.5, .25], [.36, .75], [.27, 1.1], [.3, 1.32], [.2, 1.46], [0, 1.5]].map(p => new THREE.Vector2(...p)), 28), m, 0, 0, 0);
  add(g, new THREE.TorusGeometry(.6, .035, 8, 36), tr, 0, .04, 0, Math.PI / 2); add(g, new THREE.TorusGeometry(.3, .03, 8, 28), tr, 0, 1.02, 0, Math.PI / 2);
  const head = new THREE.Group(); head.position.y = 1.64; g.add(head); add(head, new THREE.SphereGeometry(.17, 24, 18), sk, 0, 0, 0); const fc = face(head, .17, { brow: 0xe8e8f0, eye: trim });
  add(head, new THREE.ConeGeometry(.13, .42, 12), wh, 0, -.26, .09, Math.PI + .12); add(head, new THREE.CylinderGeometry(.34, .36, .025, 28), m, 0, .1, 0); add(head, new THREE.CylinderGeometry(.19, .19, .05, 24), tr, 0, .13, 0); add(head, new THREE.ConeGeometry(.185, .5, 20), m, 0, .37, 0); add(head, new THREE.ConeGeometry(.085, .24, 14), m, .05, .62, -.03, -.3, -.5);
  const arm = new THREE.Group(); arm.position.set(-.27, 1.3, .05); g.add(arm); add(arm, new THREE.ConeGeometry(.13, .5, 14), m, 0, 0, .22, -Math.PI / 2); add(arm, new THREE.SphereGeometry(.055, 12, 10), sk, 0, 0, .48);
  const staff = add(arm, new THREE.CylinderGeometry(.018, .025, 1.5, 8), new THREE.MeshStandardMaterial({ color: 0x4a3020 }), 0, .1, .5); const orb = add(arm, new THREE.IcosahedronGeometry(.085, 1), new THREE.MeshBasicMaterial({ color: trim }), 0, .9, .5);
  scene.add(g); return { g, head, arm, orb, fc, robe: m, trim: tr };
}
const foe = makeWizard(0x5a1f7a, 0xff5a8a), me2 = makeWizard(0x8a1f2a, 0xffd84a), foe2 = makeWizard(0x1f3f8a, 0x7ac8ff);
// your wand (first person)
const wand = new THREE.Group(), wandTip = new THREE.Object3D(); scene.add(wand);
{ const g = new THREE.CylinderGeometry(.007, .016, .52, 12); g.rotateX(-Math.PI / 2); g.translate(0, 0, -.2); wand.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x4a2814, roughness: .4 }))); for (const z of [.03, -.02, -.06]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.017, .005, 8, 20), new THREE.MeshStandardMaterial({ color: 0xffd84a, metalness: 1, roughness: .25 })); r.position.z = z; wand.add(r); } const h = new THREE.Mesh(new THREE.SphereGeometry(.05, 16, 12), new THREE.MeshStandardMaterial({ color: 0xe0b08a })); h.scale.set(.9, .8, 1.3); h.position.set(.006, -.015, .02); wand.add(h); wandTip.position.z = -.47; wand.add(wandTip); }
const tipL = new THREE.PointLight(0xffffff, 2, 5); scene.add(tipL);
// shields
const bubble = () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1.15, 32, 24), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { o: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec3 n,e,p; void main(){ p=position; n=normalize(normalMatrix*normal); vec4 q=modelViewMatrix*vec4(position,1.); e=normalize(-q.xyz); gl_Position=projectionMatrix*q; }', fragmentShader: 'uniform float o,t; varying vec3 n,e,p; void main(){ float f=pow(max(1.-abs(dot(n,e)),0.),2.2); float h=.5+.5*sin(p.y*16.+t*5.)*sin(p.x*16.)*sin(p.z*16.+t*3.); gl_FragColor=vec4(.45,1.,.7,o*(f*.9+h*.07)); }' })); m.visible = false; scene.add(m); return m; };
const domes = [bubble(), bubble()];

const LADDER = [
  { name: 'Pip the Apprentice', hp: 50, robe: 0x3a6a3a, trim: 0xa8e05a, wind: 2.3, gap: [2.0, 3.0], smart: .1 },
  { name: 'Mossbeard', hp: 65, robe: 0x5a4a1f, trim: 0xffb03a, wind: 1.95, gap: [1.6, 2.5], smart: .3 },
  { name: 'Lady Frost', hp: 75, robe: 0x2a5a8a, trim: 0x8ae8ff, wind: 1.65, gap: [1.3, 2.1], smart: .45 },
  { name: 'The Crimson Mage', hp: 85, robe: 0x7a1420, trim: 0xff5a4a, wind: 1.4, gap: [1.0, 1.8], smart: .6 },
  { name: 'Archmage Null', hp: 105, robe: 0x14141e, trim: 0xc88aff, wind: 1.2, gap: [.8, 1.4], smart: .75 }
];

export const Wizard = {
  id: 'wizard', scene, camera, swingOn: 1e9,
  howto: {
    title: 'Wizard Duel', color: '#c88aff', pose: 'wand',
    phone: 'Wizard Duel: hold it like a wand. Hold A, draw the shape, let go to cast.',
    lines: [
      'Hold the phone like a wand, top edge pointing at the TV.',
      'Hold A, draw a shape in the air, then let go. The spell flies by itself.',
      'Fire beats Ice, Ice beats Lightning, Lightning beats Fire. A stronger spell burns through theirs and still hits.',
      'You see their shape before they cast: answer with the one that beats it, or draw a circle to shield.',
      'Two phones connected? It’s a duel: Player 1 against Player 2.'
    ]
  },
  enter() { parts.clear(); this.reset(0); this.state = 'wait'; },
  reset(level) {
    this.duo = !!players[1].active; const L = LADDER[level];
    Object.assign(this, { level, state: 'count', t: 2.6, shots: [], score: level ? this.score : 0, combo: 0, foeSt: { k: 'idle', t: rand(1.2, 2) }, strokes: [null, null], best: false,
      W: [0, 1].map(i => ({ hp: 100, max: 100, cd: 0, shield: 0, slow: 0, healCd: 0, hurt: 0, cast: 0, last: null, i })) });
    if (!this.duo) { const w = this.W[1]; w.hp = w.max = L.hp; foe.robe.color.set(L.robe); foe.trim.color.set(L.trim); foe.trim.emissive.set(L.trim); foe.orb.material.color.set(L.trim); if (level) { this.W[0].hp = clamp(this.keep + 35, 0, 100); } }
    foe.g.visible = !this.duo; me2.g.visible = foe2.g.visible = wand.visible = false; if (this.duo) me2.g.visible = foe2.g.visible = true; else wand.visible = true;
    if (this.duo) { me2.g.position.set(-3.6, 0, -2); foe2.g.position.set(3.6, 0, -2); me2.g.rotation.y = Math.PI / 2 - .35; foe2.g.rotation.y = -Math.PI / 2 + .35; camera.position.set(0, 2.1, 5.4); camera.lookAt(0, 1.45, -2); }
    else { foe.g.position.set(0, 0, -6); foe.g.rotation.set(0, 0, 0); camera.position.set(0, 1.65, 1.2); camera.lookAt(0, 1.45, -6); }
    camera.updateMatrixWorld();
  },
  begin() { audio(); this.reset(0); },
  onJoin(n) { if (n === 1 && this.state !== 'over') { this.reset(0); pop(view.W / 2, view.H * .4, 'Player 2 joins: duel!', '#7ac8ff', 60); } },
  onLeave(n) { if (n === 1) this.reset(0); },
  // ---- drawing ----
  press(k) {
    if (this.state === 'over') { if (this.t > .7) k === 'a' ? this.reset(0) : go(games.menu); return; }
    if (k === 'b') { go(games.menu); return; } if (k === 'a') this.startStroke(0);
  },
  release(k) { if (k === 'a') this.endStroke(0); },
  pressP(n, k) { if (n !== 1 || k !== 'a') return; if (this.state === 'over') { if (this.t > .7) this.reset(0); } else this.startStroke(1); },
  releaseP(n, k) { if (n === 1 && k === 'a') this.endStroke(1); },
  startStroke(i) { if (this.state === 'fight') this.strokes[i] = { p: [], t: 0 }; },
  endStroke(i) {
    const s = this.strokes[i]; if (!s) return; this.strokes[i] = null; const r = recognize(s.p, view.H * .07);
    this.ghost = { p: s.p, t: .5, col: r ? SPELLS[r.id].col : '#888', i };
    if (!r) { const [x, y] = s.p[s.p.length - 1] || [view.W / 2, view.H / 2]; pop(clamp(x, 80, view.W - 80), clamp(y, 80, view.H - 80), s.p.length < 6 ? 'Hold A while you draw' : 'Fizzle', '#b8b8c8', 34); tone(200, .15, { vol: .15, f2: 90 }); this.W[i].last = null; return; }
    this.cast(i, r.id);
  },
  tipOf(i, out = V(0, 0, 0)) {
    if (this.duo) return (i ? foe2 : me2).orb.getWorldPosition(out); return i ? foe.orb.getWorldPosition(out) : wandTip.getWorldPosition(out);
  },
  chest(i) { return this.duo ? V(i ? 3.5 : -3.5, 1.25, -2) : i ? V(foe.g.position.x, 1.25, -5.8) : V(0, 1.45, .7); },
  cast(i, id) {
    const w = this.W[i], S = SPELLS[id], p = this.tipOf(i); if (w.cd > 0) return; w.cd = .3; w.cast = 1; w.last = id;
    rings.spawn(p, { color: S.col, r: i && !this.duo ? .6 : .35, d: .35, quat: camera.quaternion }); parts.spawn(p, 14, [S.col, S.c2], 1.8, .03, 0, .5); buzz(30, this.duo ? i : 0);
    if (id === 'shield') { w.shield = 1.9; w.cd = .55; tone(520, .5, { vol: .2, f2: 780 }); tone(784, .6, { vol: .15 }); return; }
    if (id === 'heal') { if (w.healCd > 0) { this.say(i, 'Heal in ' + Math.ceil(w.healCd) + ' s', '#ffb8d8'); return; } w.healCd = 7; w.hp = Math.min(w.max, w.hp + 18); this.say(i, '+18', SPELLS.heal.col); [523, 659, 784, 1047].forEach((f, k) => tone(f, .35, { vol: .14, delay: k * .07 })); parts.spawn(this.chest(i), 30, ['#ff8ac8', '#ffffff'], 1.4, .04, 1.5, 1); return; }
    if (id === 'fire') noise(.5, { f: 500, f2: 1400, q: .7, vol: .5 }); else if (id === 'ice') { [1800, 2400, 3000].forEach((f, k) => tone(f, .25, { vol: .08, delay: k * .04 })); noise(.3, { f: 5000, type: 'highpass', vol: .2 }); } else { noise(.12, { f: 3000, vol: .7 }); tone(900, .2, { type: 'sawtooth', vol: .12, f2: 200 }); }
    const col = new THREE.Color(S.col), g = new THREE.Group(), core = new THREE.Mesh(id === 'ice' ? new THREE.OctahedronGeometry(.17, 0) : new THREE.IcosahedronGeometry(.14, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(S.c2).multiplyScalar(1.6) })), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot(), color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(1.3); g.add(core, halo); scene.add(g);
    this.shots.push({ i, id, k: 0, from: p.clone(), to: this.chest(1 - i), g, core, sp: 1 / S.time, pow: 1, side: rand(-1, 1) });
  },
  say(i, s, col) { const x = this.duo ? view.W * (i ? .75 : .25) : view.W / 2; pop(x, view.H * (i && !this.duo ? .3 : .55), s, col, 46); },
  burst(p, id, n = 40) { const S = SPELLS[id]; parts.spawn(p, n, [S.col, S.c2, '#ffffff'], 4.5, .05, id === 'fire' ? 1 : -4, .8); rings.spawn(p, { color: S.col, r: 1.1, d: .4, quat: camera.quaternion }); },
  drop(s) { scene.remove(s.g); this.shots.splice(this.shots.indexOf(s), 1); },
  hit(s) {
    const v = 1 - s.i, w = this.W[v], S = SPELLS[s.id], p = s.g.position; this.burst(p, s.id, 60); this.drop(s);
    if (w.shield > 0) { w.shield = Math.max(.15, w.shield - .8); this.say(v, 'Shielded', SPELLS.shield.col); tone(660, .3, { vol: .25, f2: 440 }); buzz(30, this.duo ? v : 0); fx.hit(.3, { stop: .03 }); if (!v) this.score += 40; return; }
    const crit = s.pow > 1, d = Math.round(S.dmg * s.pow * (s.i || this.duo ? 1 : 1 + Math.min(.6, this.combo * .1))); w.hp = Math.max(0, w.hp - d); w.hurt = 1; if (s.id === 'ice') w.slow = 2.2;
    sfx.boom(); fx.hit(v && !this.duo ? .7 : 1.1, { stop: .07, dir: [v ? .4 : -.4, .5] }); buzz(v && !this.duo ? 60 : 220, this.duo ? v : 0); this.say(v, '−' + d + (crit ? ' overpowered!' : ''), v && !this.duo ? '#ffd84a' : '#ff8c8c');
    if (!this.duo) { if (v) { this.combo++; this.score += d * 10; } else this.combo = 0; }
    if (w.hp <= 0) this.down(v);
  },
  down(v) {
    fx.slow(.9, .25); this.shots.slice().forEach(s => this.drop(s)); this.strokes = [null, null]; this.burst(this.chest(v), 'bolt', 90);
    if (this.duo) { this.state = 'over'; this.t = 0; this.win = 1 - v; sfx.cheer(); return; }
    if (v) { this.score += 300 + Math.round(this.W[0].hp * 3); this.keep = this.W[0].hp; if (this.level < 4) { this.state = 'next'; this.t = 2.6; sfx.cheer(); return; } this.won = true; sfx.cheer(); } else { this.won = false; sfx.buzzer(); }
    this.state = 'over'; this.t = 0; this.best = this.score > store.get('wizard'); if (this.best) store.set('wizard', this.score);
  },
  // ---- the rival ----
  think(dt) {
    const F = this.foeSt, w = this.W[1], L = LADDER[this.level]; if (this.duo) return; F.t -= dt * (w.slow > 0 ? .5 : 1);
    const threat = this.shots.find(s => s.i === 0 && s.k < .3 && !s.seen); if (threat) { threat.seen = true; if (Math.random() < L.smart * .55 && w.shield <= 0 && F.k !== 'wind') { this.cast(1, 'shield'); F.t = Math.max(F.t, .7); } }
    if (F.t > 0) return;
    if (F.k === 'idle') { F.id = w.hp < w.max * .4 && w.healCd <= 0 && Math.random() < .3 ? 'heal' : pick(['fire', 'ice', 'bolt']); F.k = 'wind'; F.dur = F.t = L.wind * (F.id === 'heal' ? .8 : 1); tone({ fire: 180, ice: 420, bolt: 280, heal: 520 }[F.id], .5, { type: 'triangle', vol: .16 }); }
    else { w.cd = 0; this.cast(1, F.id); F.k = 'idle'; F.t = rand(...L.gap); }
  },
  update(dt, t) {
    this.t += this.state === 'over' ? dt : -dt; parts.update(dt); rings.update(dt); circle.rotation.z += dt * .1; if (this.ghost && (this.ghost.t -= dt) <= 0) this.ghost = null;
    if (this.state === 'count' && this.t <= 0) { this.state = 'fight'; tone(880, .2, { vol: .25 }); } if (this.state === 'next' && this.t <= 0) this.reset(this.level + 1);
    for (const w of this.W) { w.cd -= dt * (w.slow > 0 ? .5 : 1); w.shield -= dt; w.slow -= dt; w.healCd -= dt; w.hurt = Math.max(0, w.hurt - dt * 2.5); w.cast = Math.max(0, w.cast - dt * 3); }
    for (const i of [0, 1]) { const s = this.strokes[i], p = players[i]; if (!s) continue; s.t += dt; const l = s.p[s.p.length - 1]; if (!l || Math.hypot(p.rx - l[0], p.ry - l[1]) > 3) s.p.push([p.rx, p.ry]); if (s.p.length > 600) s.p.shift(); parts.spawn(this.tipOf(i), 1, ['#ffffff', '#c8b8ff', '#ffd84a'], .5, .018, -1, .5); }
    if (this.state === 'fight') { this.think(dt); this.fly(dt, t); }
    this.animate(dt, t);
  },
  idle(dt, t) { this.animate(dt, t); },
  fly(dt, t) {
    for (const s of this.shots.slice()) {
      if (!this.shots.includes(s)) continue; s.k += dt * s.sp; const k = s.k, p = s.g.position; p.lerpVectors(s.from, s.to, k); p.y += Math.sin(k * Math.PI) * (s.id === 'fire' ? .5 : .15); p.x += Math.sin(k * Math.PI) * s.side * (this.duo ? 0 : .35); if (s.id === 'bolt') { p.x += rand(-.09, .09); p.y += rand(-.09, .09); }
      s.core.rotation.x += dt * 9; s.core.rotation.y += dt * 7; s.g.scale.setScalar((.8 + Math.sin(t * 30) * .08) * (s.pow > 1 ? 1.4 : 1)); const S = SPELLS[s.id]; parts.spawn(p, s.id === 'fire' ? 3 : 2, [S.col, S.c2], .6, .045, s.id === 'fire' ? 1.5 : 0, .45);
      const o = this.shots.find(q => q.i !== s.i && q.k + s.k >= 1 && q.k < 1);
      if (o) { const mid = p.clone().lerp(o.g.position, .5), a = SPELLS[s.id].beats === o.id ? s : SPELLS[o.id].beats === s.id ? o : null; this.burst(mid, o.id); this.burst(mid, s.id); fx.hit(.6, { stop: .06 }); sfx.clang();
        if (!a) { this.drop(s); this.drop(o); pop(view.W / 2, view.H * .4, 'Clash!', '#ffffff', 44); } else { this.drop(a === s ? o : s); a.pow = 1.5; pop(view.W / 2, view.H * .4, SPELLS[a.id].name + ' wins!', SPELLS[a.id].col, 50); if (!a.i && !this.duo) { this.score += 120; } } if (!this.shots.includes(s)) continue; }
      if (s.k >= 1) this.hit(s);
    }
  },
  animate(dt, t) {
    const bodies = this.duo ? [me2, foe2] : [null, foe];
    bodies.forEach((b, i) => { if (!b) return; const w = this.W[i]; b.head.rotation.y = Math.sin(t * .9 + i) * .12; b.g.position.y = Math.sin(t * 1.6 + i * 2) * .03; b.robe.emissive.setRGB(w.hurt * .7, w.slow > 0 ? .12 : 0, w.slow > 0 ? .3 : w.hurt * .1); b.g.rotation.x = -w.hurt * .22; b.head.rotation.x = -w.hurt * .5;
      let up = w.cast * .7; if (!this.duo && this.foeSt.k === 'wind' && this.state === 'fight') { const F = this.foeSt, k = 1 - F.t / F.dur; up = Math.max(up, k); b.orb.scale.setScalar(1 + k * 1.6 + Math.sin(t * 24) * .15); b.orb.material.color.set(SPELLS[F.id].col); if (Math.random() < dt * 30) parts.spawn(this.tipOf(1), 1, [SPELLS[F.id].col], 1, .035, 0, .4); } else { b.orb.scale.setScalar(1 + w.cast); b.orb.material.color.copy(b.trim.color); }
      if (this.duo) { const f = V(0, 0, -1).applyQuaternion(players[i].q); b.arm.rotation.set(-Math.asin(clamp(f.y, -1, 1)) * .9 + .25 - w.cast * .3, Math.atan2(f.x, -f.z) * (i ? .7 : -.7) * -1, 0); } else b.arm.rotation.x = -.05 - up * .5; if (w.hp <= 0) { b.g.rotation.x = Math.max(-1.45, (b.fallen = (b.fallen || 0) - dt * 2)); } else b.fallen = 0; });
    if (!this.duo) { foe.g.position.x = this.W[1].hp > 0 ? Math.sin(t * .7) * .9 : foe.g.position.x; const f = V(0, 0, -1).applyQuaternion(inp.q); wand.position.set(.3 + clamp(f.x, -1, 1) * .22, 1.36 + clamp(f.y, -.8, 1) * .2, .55); wand.quaternion.copy(inp.q); wand.updateMatrixWorld(); const w = this.W[0]; tipL.position.copy(this.tipOf(0)); tipL.color.set(w.last ? SPELLS[w.last].col : '#c8c0ff'); tipL.intensity = 1.5 + w.cast * 14; }
    else { tipL.position.set(0, 2.4, 1); tipL.intensity = 5; }
    domes.forEach((d, i) => { const k = clamp(this.W[i].shield, 0, .4) / .4; d.visible = k > 0; if (!d.visible) return; d.position.copy(this.duo ? V(i ? 3.6 : -3.6, 1, -2) : i ? V(foe.g.position.x, 1, -6) : V(0, 1.5, .2)); d.scale.setScalar(.9 + k * .1); d.material.uniforms.o.value = k * (i || this.duo ? 1 : .8); d.material.uniforms.t.value = t; });
  },
  // ---- hud ----
  glyph(id, x, y, s, a = 1, lw = .1, prog = 1) {
    const S = SPELLS[id], p = resample(RAW[id][0]); ctx.save(); ctx.globalAlpha = a; ctx.lineCap = ctx.lineJoin = 'round'; const n = Math.max(2, Math.round(N * prog)), P = i => [x + (p[i][0] - (id === 'shield' ? 0 : id === 'heal' ? 0 : .5)) * s * (id === 'shield' ? .5 : 1), y + (p[i][1] - (id === 'shield' ? 0 : .5)) * s * (id === 'shield' ? .5 : 1)];
    for (const [w, c, al] of [[lw * 2.6, S.col, .3], [lw, S.col, 1], [lw * .4, S.c2, 1]]) { ctx.globalAlpha = a * al; ctx.strokeStyle = c; ctx.lineWidth = s * w; ctx.beginPath(); for (let i = 0; i < n; i++) i ? ctx.lineTo(...P(i)) : ctx.moveTo(...P(i)); ctx.stroke(); }
    if (prog >= 1) { const q = P(0); ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q[0], q[1], s * lw * .75, 0, 7); ctx.fill(); } ctx.restore();
  },
  ink(p, col, a) { if (p.length < 2) return; ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; for (const [w, c, al] of [[26, col, .22], [12, col, .6], [4, '#ffffff', 1]]) { ctx.globalAlpha = a * al; ctx.strokeStyle = c; ctx.lineWidth = w * view.H / 900; ctx.beginPath(); p.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); } ctx.restore(); },
  bar(x, y, w, name, W, col, right) { const H = view.H; text(name, right ? x + w : x, y - H * .028, H * .03, '#fff', right ? 'right' : 'left', 800, 6); ctx.fillStyle = 'rgba(10,10,30,.7)'; rrect(x, y, w, H * .026, 9); ctx.fill(); const k = W.hp / W.max; if (k > 0) { ctx.fillStyle = W.slow > 0 ? '#8ad8ff' : col; rrect(right ? x + w * (1 - k) : x, y, w * k, H * .026, 9); ctx.fill(); } },
  draw2d(t) {
    const { W, H } = view; if (this.state === 'wait') return;
    if (this.W[0].hurt > 0 && !this.duo) { ctx.fillStyle = `rgba(255,40,60,${this.W[0].hurt * .28})`; ctx.fillRect(0, 0, W, H); }
    this.bar(W * .04, H * .07, W * .3, this.duo ? 'Player 1' : 'You', this.W[0], this.duo ? PCOLORS[0] : '#7ef0a4'); this.bar(W * .66, H * .07, W * .3, this.duo ? 'Player 2' : LADDER[this.level].name, this.W[1], this.duo ? PCOLORS[1] : '#ff6b8a', true);
    if (!this.duo) text(this.score.toLocaleString(), W / 2, H * .07, H * .045, '#ffd84a', 'center', 800, 7);
    // their shape, drawn in the air as they wind up
    if (!this.duo && this.state === 'fight' && this.foeSt.k === 'wind') { const p = toScreen(V(foe.g.position.x, 2.9, -6), camera), F = this.foeSt, k = 1 - F.t / F.dur; this.glyph(F.id, p.x, p.y, H * .12, 1, .1, clamp(k * 1.8, .05, 1)); const c = Object.keys(SPELLS).find(q => SPELLS[q].beats === F.id); if (c && this.level < 2) { text('Answer with ' + SPELLS[c].name, W / 2, H * .72, H * .04, SPELLS[c].col, 'center', 800, 7); this.glyph(c, W / 2 + H * .3, H * .72, H * .06, .9, .12); } }
    if (this.ghost) this.ink(this.ghost.p, this.ghost.col, this.ghost.t * 2); [0, 1].forEach(i => { const s = this.strokes[i]; if (s) this.ink(s.p, this.duo ? PCOLORS[i] : '#c8b8ff', 1); });
    for (const i of this.duo ? [0, 1] : [0]) { const p = players[i], c = this.duo ? PCOLORS[i] : '#ffffff'; ctx.fillStyle = c; ctx.globalAlpha = .9; ctx.beginPath(); ctx.arc(p.x, p.y, H * .009, 0, 7); ctx.fill(); ctx.globalAlpha = .3; ctx.beginPath(); ctx.arc(p.x, p.y, H * .022, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    // spell book
    const ids = Object.keys(SPELLS), cw = Math.min(W * .16, H * .27), g = cw * .08, x0 = (W - cw * 5 - g * 4) / 2, y0 = H * .83;
    ids.forEach((id, i) => { const S = SPELLS[id], x = x0 + i * (cw + g), dim = id === 'heal' && this.W[0].healCd > 0 && !this.duo; ctx.fillStyle = 'rgba(14,12,40,.78)'; rrect(x, y0, cw, H * .15, 14); ctx.fill(); ctx.strokeStyle = S.col; ctx.lineWidth = 2; ctx.globalAlpha = dim ? .35 : .9; rrect(x, y0, cw, H * .15, 14); ctx.stroke(); this.glyph(id, x + cw * .27, y0 + H * .075, H * .07, dim ? .35 : 1, .13); text(S.name, x + cw * .5, y0 + H * .045, H * .024, '#fff', 'left', 800); text(S.beats ? 'beats ' + SPELLS[S.beats].name : dim ? Math.ceil(this.W[0].healCd) + ' s' : S.hint, x + cw * .5, y0 + H * .08, H * .016, S.col, 'left', 600); text(S.beats ? S.hint : id === 'shield' ? 'blocks all' : '+18 health', x + cw * .5, y0 + H * .108, H * .015, '#a8b0d0', 'left', 600); ctx.globalAlpha = 1; });
    if (this.state === 'count') { text(this.duo ? 'Player 1 vs Player 2' : 'Duel ' + (this.level + 1) + ' of 5: ' + LADDER[this.level].name, W / 2, H * .3, H * .06, '#ffd84a', 'center', 800, 9); text(this.t > .5 ? String(Math.ceil(this.t - .5)) : 'Duel!', W / 2, H * .47, H * .16, '#fff', 'center', 800, 13); text('Hold A, draw a shape, let go', W / 2, H * .62, H * .04, '#d8ccff', 'center', 700, 6); }
    if (this.state === 'next') { text(LADDER[this.level].name + ' defeated!', W / 2, H * .36, H * .08, '#7ef0a4', 'center', 800, 10); text('Next: ' + LADDER[this.level + 1].name, W / 2, H * .48, H * .045, '#fff', 'center', 700, 6); }
    if (this.state === 'over') this.duo ? results('Player ' + (this.win + 1) + ' wins!', ['The duel is over', Math.round(this.W[this.win].hp) + ' health left'], false, PCOLORS[this.win]) : results(this.won ? 'Grand Wizard!' : 'Defeated', [this.score.toLocaleString() + ' points', this.won ? 'All five wizards beaten' : this.level + ' of 5 wizards beaten'], this.best, '#7a3ad8');
  }
};
glow(Wizard, { strength: .4, radius: .5, threshold: .9, vignette: .42, sat: 1.15 });
