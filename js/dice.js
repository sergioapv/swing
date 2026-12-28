// Dice Dash: a painted wooden board game. Everyone gets the same target number and rolls at the same time; first to land on it wins the round.
// The skill: a gentle flick rolls small numbers, a hard flick rolls big ones (rollFor). The tumble is real physics (Rapier), worked out the moment you throw;
// the die is then turned so that the number you earned is the one that ends up on top.
import { THREE, view, ctx, inp, players, sfx, buzz, go, games, text, fit, rrect, results, pop, toScreen, plate, Particles, canvasTex, store, clamp, lerp, rand, fx, audio, tone, noise, PCOLORS, onContextRestored } from './core.js?v=36';
import { glow, reflections, motes, Rings, dot } from './look.js?v=36';
import { Flick } from './soccer.js?v=36';
import { loadModel, part } from './assets.js?v=36';
import { melt, cardBoxes, overBox, drawCards } from './stage.js?v=36';
import RAPIER from 'rapier';
const [boardG, bitsG, pawnsG] = await Promise.all([loadModel('dice/board.glb'), loadModel('dice/bits.glb'), loadModel('dice/pawns.glb'), RAPIER.init()]);

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), C = c => new THREE.Color(c), damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt)), sm = u => u * u * (3 - 2 * u), TAU = Math.PI * 2;
// ---------- the path (same numbers as in tools/models/dice.py) ----------
const HALF = 3.75, RB = 1.02, ROWZ = [1.55, -.49, -2.53], ROWY = [0, .42, .84], TILES = 23, LEN = 6 * HALF + 2 * Math.PI * RB, TOP = .13;
function path(s) {
  const st = 2 * HALF, b = Math.PI * RB; let d = clamp(s, 0, 1) * LEN; const up = u => sm(Math.min(1, u / .44)); if (d < st) return V(-HALF + d, ROWY[0], ROWZ[0]); d -= st;
  if (d < b) return V(HALF + Math.sin(d / RB) * RB, lerp(ROWY[0], ROWY[1], up(d / b)), ROWZ[0] - RB + Math.cos(d / RB) * RB); d -= b; if (d < st) return V(HALF - d, ROWY[1], ROWZ[1]); d -= st;
  if (d < b) return V(-HALF - Math.sin(d / RB) * RB, lerp(ROWY[1], ROWY[2], up(d / b)), ROWZ[1] - RB + Math.cos(d / RB) * RB); d -= b; return V(-HALF + d, ROWY[2], ROWZ[2]);
}
const SPOT = Array.from({ length: TILES }, (_, n) => { const s = n / (TILES - 1), p = path(s), a = path(s - .004), b = path(s + .004); return { p, yaw: Math.atan2(b.x - a.x, b.z - a.z) }; });

// ---------- scene: a sunny table ----------
const scene = new THREE.Scene(); scene.background = C(0xffd9a8); scene.fog = new THREE.Fog(0xffd9a8, 22, 60); const camera = new THREE.PerspectiveCamera(32, view.W / view.H, .1, 120);
const ENV = { top: 0xbfe4ff, mid: 0xffe9cf, ground: 0xd09a66, lampPower: 7, intensity: .55 }; reflections(scene, ENV); onContextRestored(() => reflections(scene, ENV));
scene.add(new THREE.HemisphereLight(0xeaf4ff, 0xc88a52, .95)); const sun = new THREE.DirectionalLight(0xffe2b4, 2.7); sun.position.set(-8, 11, 6); sun.target.position.set(0, 0, .6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005; sun.shadow.normalBias = .03; sun.shadow.radius = 4; Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 8.5, bottom: -7, near: 1, far: 34 }); scene.add(sun, sun.target); const fill = new THREE.DirectionalLight(0xffe9d0, 1.1); fill.position.set(3, 5, 12); scene.add(fill);
{
  const planks = canvasTex(1024, 1024, (c, w, h) => { for (let i = 0; i < 6; i++) { const L = rand(66, 72); c.fillStyle = `hsl(${rand(184, 190)},${rand(46, 54)}%,${L * .52}%)`; c.fillRect(0, i * h / 6, w, h / 6 + 1); for (let k = 0; k < 60; k++) { const y = i * h / 6 + rand(4, h / 6 - 4); c.strokeStyle = `rgba(${Math.random() < .5 ? '10,60,80' : '190,240,235'},${rand(.03, .12)})`; c.lineWidth = rand(.7, 2.6); c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= w; x += 128) c.lineTo(x, y + Math.sin(x / w * TAU + i * 2 + k * .1) * 5); c.stroke(); } c.fillStyle = 'rgba(6,40,52,.6)'; c.fillRect(0, i * h / 6, w, 3); c.fillStyle = 'rgba(190,245,240,.3)'; c.fillRect(0, i * h / 6 + 3, w, 2); } }, [5, 5]);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ map: planks, roughness: .5 })); table.rotation.x = -Math.PI / 2; table.position.y = -.42; table.receiveShadow = true; scene.add(table);
  // window panes of light on the table
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(26, 17), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .22, map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.filter = 'blur(5px)'; c.fillStyle = '#ffdca0'; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) c.fillRect(24 + i * 72, 30 + j * 102, 62, 90); }) })); pane.rotation.set(-Math.PI / 2, 0, .35); pane.position.set(1, -.41, 0); scene.add(pane);
  for (const [n, x, z, ry, s] of [['mug', -8.0, -3.6, 2.6, 1.05], ['cookies', 8.6, .7, .4, 1.15], ['pencil', -7.7, 2.1, 1.15, 1], ['blocks', 7.9, -5, -.3, 1.2]]) { const o = melt(part(bitsG, n)); o.position.set(x, -.42, z); o.rotation.y = ry; o.scale.setScalar(s); scene.add(o); }
}
const sailsM = melt(part(boardG, 'sails')); { const s = part(boardG, 'sails'); sailsM.position.copy(s.position); const b = part(boardG, 'board').clone(); b.position.set(0, 0, 0); scene.add(melt(b, { cheap: true }), sailsM); }
motes(scene, 70, [-8, 8, .5, 5, -5, 5], { size: .035, opacity: .55, color: 0xfff2c8 });
const steam = Array.from({ length: 6 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot(), transparent: true, depthWrite: false, opacity: 0 })); s.k = i / 6; scene.add(s); return s; });
const rings = new Rings(scene, 10), dust = new Particles(scene, 200, false), conf = new Particles(scene, 360, false), spark = new Particles(scene, 160, true);

// ---------- tiles ----------
const tileSrc = melt(part(bitsG, 'tile')).tint, tiles = new THREE.InstancedMesh(tileSrc.geometry, tileSrc.material, TILES); tiles.castShadow = tiles.receiveShadow = true; tiles.frustumCulled = false; tiles.setColorAt(0, C(0xffffff)); scene.add(tiles);
const CELL = 200, atlas = canvasTex(1024, 1024, () => {}); const numG = new THREE.PlaneGeometry(1, 1); numG.deleteAttribute('normal');
const nums = (() => { const g = new THREE.BufferGeometry(), p = new Float32Array(TILES * 12), uv = new Float32Array(TILES * 8), ix = []; for (let n = 0; n < TILES; n++) { const u0 = (n % 5) * CELL / 1024, v1 = 1 - Math.floor(n / 5) * CELL / 1024, u1 = u0 + CELL / 1024, v0 = v1 - CELL / 1024; uv.set([u0, v1, u1, v1, u0, v0, u1, v0], n * 8); ix.push(n * 4, n * 4 + 2, n * 4 + 1, n * 4 + 1, n * 4 + 2, n * 4 + 3); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: atlas, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.frustumCulled = false; scene.add(m); return m; })();
const KIND = { spring: { col: '#38c6ff', name: 'Spring! +3', to: 3 }, slide: { col: '#b86bff', name: 'Slippery! −3', to: -3 }, storm: { col: '#ffcf2e', name: 'Storm! Everyone else goes back 2' }, swap: { col: '#ff6fae', name: 'Swap places!' } };
function icon(c, k, s) {                 // drawn around 0,0 in a box of size s
  c.lineCap = c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = s * .11; const L = (...q) => { c.beginPath(); c.moveTo(q[0] * s, q[1] * s); for (let i = 2; i < q.length; i += 2) c.lineTo(q[i] * s, q[i + 1] * s); c.stroke(); };
  if (k === 'spring') { L(-.26, .4, .26, .3, -.26, .18, .26, .06, -.2, -.06); L(-.2, -.2, 0, -.42, .2, -.2); } else if (k === 'slide') { c.beginPath(); c.moveTo(s * .34, -s * .3); c.bezierCurveTo(s * .3, s * .1, -s * .02, -s * .12, -s * .08, s * .16); c.stroke(); L(-.34, .08, -.16, .34, .1, .2); } else if (k === 'storm') { c.beginPath(); c.moveTo(s * .1, -s * .46); c.lineTo(-s * .26, s * .06); c.lineTo(-s * .02, s * .06); c.lineTo(-s * .12, s * .46); c.lineTo(s * .28, -s * .1); c.lineTo(s * .03, -s * .1); c.closePath(); c.fill(); } else { L(-.36, -.16, .32, -.16); L(.14, -.34, .34, -.16, .14, .0); L(.36, .2, -.32, .2); L(-.14, .02, -.34, .2, -.14, .38); }
}
// ---------- finish arch, dice, trays, players ----------
const arch = melt(part(bitsG, 'arch')); arch.rotation.y = Math.PI / 2; const archG = new THREE.Group(); archG.add(arch); archG.scale.setScalar(.84); scene.add(archG);
const NRM = { 3: V(1, 0, 0), 4: V(-1, 0, 0), 1: V(0, 1, 0), 6: V(0, -1, 0), 2: V(0, 0, 1), 5: V(0, 0, -1) };       // opposite faces add up to 7
const NAMES = ['Fox', 'Penguin', 'Frog', 'Duck'];
const KIT = PCOLORS.map((c, i) => {
  const G = new THREE.Group(), col = C(c), tray = melt(part(bitsG, 'tray')), felt = melt(part(bitsG, 'felt')), die = melt(part(bitsG, 'die')); felt.traverse(o => { if (o.isMesh) { o.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, color: col.clone().multiplyScalar(.62) }); o.castShadow = false; } });
  die.tint.material.color.copy(col).multiplyScalar(.8); die.tint.material.roughness = .16; const D = new THREE.Group(); D.add(die); G.add(tray, felt, D); G.position.y = -.24; G.rotation.x = .16; scene.add(G);
  const mk = n => { const g = new THREE.Group(), b = melt(part(pawnsG, n)); b.tint.material.color.copy(col); g.b = b; g.add(b); g.scale.setScalar(.98); scene.add(g); return g; }, pawn = mk('p' + i), bot = mk('bot'); const k = melt(part(pawnsG, 'key')); k.position.set(0, .34, -.15); bot.b.add(k); bot.key = k; return { G, die: D, pawn, bot, tray };
});
// ---------- physics: one die in one box, run ahead of time ----------
const W3 = new RAPIER.World({ x: 0, y: -34, z: 0 }); W3.timestep = 1 / 120;
{ const wall = (x, y, z, a, b, c) => W3.createCollider(RAPIER.ColliderDesc.cuboid(a, b, c).setTranslation(x, y, z).setRestitution(.42).setFriction(.55)); wall(0, -1, 0, 3, 1, 3); wall(0, 3, -1.95, 3, 5, 1); wall(0, 3, 1.95, 3, 5, 1); wall(-2.14, 3, 0, 1, 5, 3); wall(2.14, 3, 0, 1, 5, 3); }
const body = W3.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true)); W3.createCollider(RAPIER.ColliderDesc.roundCuboid(.25, .25, .25, .06).setRestitution(.36).setFriction(.5).setDensity(1), body); const HOLD = V(0, 1.12, .42);
export function tumble(n, q) {              // → { P: Float32Array(7 per step), N, hits: [[step, strength]] } ending with n on top
  const P = new Float32Array(7 * 300), hits = []; let N = 0, best = 1; const e = new THREE.Quaternion(), u = V(0, 0, 0);
  for (let tries = 0; tries < 6; tries++) {
    body.setTranslation({ x: HOLD.x + rand(-.15, .15), y: HOLD.y, z: HOLD.z }, true); e.set(rand(-1, 1), rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(); body.setRotation(e, true); body.setLinvel({ x: rand(-1.4, 1.4) * (.6 + q), y: 1.5 + q * 2.4, z: -(3 + q * 9) }, true); const w = 9 + q * 22; body.setAngvel({ x: -w * rand(.7, 1), y: rand(-.4, .4) * w, z: rand(-.6, .6) * w }, true); hits.length = 0; let v0 = body.linvel(), calm = 0;
    for (N = 0; N < 300; N++) { W3.step(); const t = body.translation(), r = body.rotation(), v = body.linvel(), a = body.angvel(), dv = Math.hypot(v.x - v0.x, v.y - v0.y, v.z - v0.z); if (dv > 1.2) hits.push([N, Math.min(1, dv / 9)]); v0 = v; P.set([t.x, t.y, t.z, r.x, r.y, r.z, r.w], N * 7); if (N > 100) body.setAngvel({ x: a.x * .985, y: a.y * .97, z: a.z * .985 }, true); calm = Math.hypot(v.x, v.y, v.z) < .12 && Math.hypot(a.x, a.y, a.z) < .5 ? calm + 1 : 0; if (calm > 5) { N++; break; } }
    e.set(...P.slice((N - 1) * 7 + 3, N * 7)); let up = 1; best = -1; for (let f = 1; f <= 6; f++) { const d = u.copy(NRM[f]).applyQuaternion(e).y; if (d > best) { best = d; up = f; } } if (best > .985 || tries === 5) { const R = new THREE.Quaternion().setFromUnitVectors(NRM[n], NRM[up]); return { P, N, hits: hits.slice(), R, flat: best }; }
  }
}
const clack = (k, f = 1) => { noise(.035, { f: 1500 * f, q: 1.2, vol: .5 * k + .05 }); tone(rand(720, 880) * f, .045, { vol: .2 * k, f2: 380, type: 'triangle' }); };

const MODES = [
  { id: 'kids', name: 'Kids', sub: 'Reach or pass the target', col: '#34b86a', lo: 13, hi: 18, sp: { spring: 3 }, icon: s => { icon(ctx, 'spring', s * .8); } },
  { id: 'classic', name: 'Classic', sub: 'Land exactly on the target', col: '#f0962a', lo: 15, hi: 21, sp: { spring: 2, slide: 2 }, icon: (s, t, k) => dieIcon(s * .72, 5, Math.sin(t * 2) * .08 + k * .3) },
  { id: 'wild', name: 'Wild', sub: 'Storms, swaps and slides', col: '#9a4ae8', lo: 17, hi: 22, sp: { spring: 3, slide: 3, storm: 2, swap: 2 }, icon: s => icon(ctx, 'storm', s * .85) }], WINS = 3;
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] };
function dieIcon(s, n, a = 0, bg = '#fff', fg = '#c8641a') { ctx.save(); ctx.rotate(a); ctx.fillStyle = bg; rrect(-s / 2, -s / 2, s, s, s * .2); ctx.fill(); ctx.fillStyle = fg; for (const [x, y] of PIPS[n]) { ctx.beginPath(); ctx.arc(x * s * .26, y * s * .26, s * .1, 0, 7); ctx.fill(); } ctx.restore(); }
// strength 0..1 → a die roll that leans towards 1 (gentle) or 6 (hard)
export function rollFor(q) { const c = 1 + 5 * clamp(q, 0, 1), w = [1, 2, 3, 4, 5, 6].map(n => Math.exp(-((n - c) ** 2) / 1.7)); let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < 6; i++) if ((r -= w[i]) <= 0) return i + 1; return 6; }
const _a = V(0, 0, 0), _b = V(0, 0, 0), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = V(1, 1, 1), _e = new THREE.Euler();
const WIDE = [V(0, 11.4, 13.6), V(0, -.35, .62)];

export const Dice = {
  id: 'dice', scene, camera, swingOn: 1e9,
  howto: {
    title: 'Dice Dash', color: '#ffb03a', pose: 'remote', phone: 'Dice Dash: flick to roll. Gentle = small number, hard = big number!',
    lines: ['Everyone gets the same target number and rolls at the same time.', 'Flick the phone to throw your die. Roll again as soon as you stop moving.', 'A gentle flick rolls small numbers. A hard flick rolls big ones.', 'First to land on the target wins a star. 3 stars wins the game.', 'Springs throw you forward, slippery tiles send you back. Playing alone? Robots join in.']
  },
  enter() { Object.assign(this, { state: 'setup', hover: -1, t: 0, R: [], T: 0, sp: {}, tp: new Float32Array(TILES), tw: new Float32Array(TILES), busy: 1, archY: 6, late: false, said: null }); this.fl = players.map((_, i) => new Flick(i, 125, .32)); KIT.forEach((k, i) => { k.G.visible = k.bot.visible = false; k.pawn.visible = true; k.pawn.position.copy(SPOT[[3, 6, 12, 19][i]].p); k.pawn.position.y += TOP; k.pawn.rotation.y = .1; k.pawn.b.position.y = 0; k.pawn.b.scale.setScalar(1); }); this.T = 21; this.sp = { 5: 'spring', 9: 'slide', 15: 'spring', 17: 'storm' }; this.paint(); this.cp = V(9, 5.5, 13); this.cl = V(0, .4, 0); },
  begin() { audio(); },
  racers() { const h = [0, 1, 2, 3].filter(i => players[i].active); if (h.length > 1) return h.map(i => ({ i, bot: false })); const a = h.length ? h[0] : 0; return [{ i: a, bot: false }, ...[0, 1, 2, 3].filter(i => i !== a).slice(0, 2).map(i => ({ i, bot: true }))]; },
  start(m) { this.mode = MODES[m]; this.R = this.racers().map(r => ({ ...r, stars: 0 })); this.rnd = 0; this.round(); },
  onJoin(n) { if (this.state === 'setup' || this.state === 'over') return; const r = this.R.find(q => q.i === n); if (r) { r.bot = false; this.show(r); } else if (this.R.length < 4) this.late = true; pop(view.W / 2, view.H * .4, r ? 'Player ' + (n + 1) + ' takes over!' : 'Player ' + (n + 1) + ' joins next round', PCOLORS[n], 48); },
  onLeave(n) { const r = this.R.find(q => q.i === n); if (r && this.state !== 'over' && this.state !== 'setup') { r.bot = true; r.wait = 2; r.hold = 0; this.show(r); } },
  show(r) { const k = KIT[r.i], o = r.p; k.pawn.visible = !r.bot; k.bot.visible = r.bot; r.p = r.bot ? k.bot : k.pawn; if (o && o !== r.p) { r.p.position.copy(o.position); r.p.rotation.copy(o.rotation); } k.G.visible = true; r.die = k.die; },
  // draw the tiles for this round: numbers, special pictures, colours
  paint() {
    const c = atlas.image.getContext('2d'); c.clearRect(0, 0, 1024, 1024); for (let n = 0; n <= this.T; n++) {
      const x = (n % 5) * CELL + CELL / 2, y = Math.floor(n / 5) * CELL + CELL / 2, k = this.sp[n], end = n === this.T; c.save(); c.translate(x, y); c.textAlign = 'center'; c.textBaseline = 'middle';
      if (k) { icon(c, k, CELL * .5); c.font = "800 44px 'Baloo 2', system-ui"; c.fillStyle = 'rgba(255,255,255,.9)'; c.fillText(n, CELL * .33, CELL * .36); } else { c.font = `800 ${n && !end ? 104 : end ? 128 : 74}px 'Baloo 2', system-ui`; c.fillStyle = end ? '#a04a00' : n ? '#6b4a2e' : '#fff'; c.fillText(n || 'GO', 0, 8); } c.restore();
      tiles.setColorAt(n, end ? C(0xffc21e) : k ? C(KIND[k].col) : n ? C(n % 2 ? 0xfff6e4 : 0xffd48c) : C(0x2fbf71)); this.tw[n] = 1;
    } for (let n = this.T + 1; n < TILES; n++) this.tw[n] = 0; atlas.needsUpdate = true; tiles.instanceColor.needsUpdate = true; this.busy = 1;
  },
  specials(T) { const out = {}, used = new Set([0, 1, T, T - 1]), S = this.mode.sp; for (const k in S) for (let i = 0; i < S[k]; i++) for (let tr = 0; tr < 40; tr++) { const n = 2 + Math.floor(Math.random() * (T - 2)), to = n + (KIND[k].to || 0); if (used.has(n) || out[to] || to < 0 || to > T || out[n - 1] && out[n + 1]) continue; if (this.R.length < 2 && !KIND[k].to) continue; out[n] = k; used.add(n); if (to !== n && to !== T) used.add(to); break; } return out; },
  round() {
    if (this.late) { this.late = false; for (const p of players) if (p.active && !this.R.some(r => r.i === p.n)) this.R.push({ i: p.n, bot: false, stars: 0 }); this.R.sort((a, b) => a.i - b.i); }
    this.rnd++; let T; do T = Math.round(rand(this.mode.lo, this.mode.hi)); while (T === this.T); this.T = T; this.sp = this.specials(T); this.tp.fill(0); this.paint(); this.archY = 7; this.archD = false; KIT.forEach(k => { k.G.visible = k.pawn.visible = k.bot.visible = false; }); const n = this.R.length;
    this.R.forEach((r, l) => { Object.assign(r, { x: (l - (n - 1) / 2) * 2.95, pos: 0, shown: 0, path: [], seg: null, roll: null, last: 0, rolls: 0, wait: rand(.5, 1.2), mood: 0, push: 0, pick: 0, ox: 0, oz: 0, hold: 0, q: null, lastT: 0, yaw: null, sq: 0 }); this.show(r); KIT[r.i].G.position.set(r.x, -.24, 4.28); r.at = SPOT[0].p.clone(); r.die.position.copy(HOLD); });
    this.state = 'show'; this.t = 3; this.fl.forEach(q => { q.s = null; q.rest = .4; }); this.R.forEach(r => !r.bot && players[r.i].send({ t: 'hint', text: 'Target ' + T + '! Flick to roll. Gentle = small, hard = big' })); if (this.rnd === 1) { this.cp.set(7.5, 4.2, 9.5); this.cl.set(1, .4, -1); }
  },
  // ---- rolling ----
  press(k) {
    if (this.state === 'over') { if (this.t > .9) k === 'a' ? this.start(MODES.indexOf(this.mode)) : go(games.menu); return; } if (k === 'b') { this.state === 'setup' ? go(games.menu) : this.enter(); return; } if (k !== 'a') return;
    if (this.state === 'setup') { if (this.hover >= 0) this.start(this.hover); return; } this.charge(0, true);
  },
  release(k) { if (k === 'a') this.charge(0, false); },
  pressP(n, k) { if (k === 'a') this.charge(n, true); }, releaseP(n, k) { if (k === 'a') this.charge(n, false); },
  charge(n, on) { const r = this.R.find(q => q.i === n && !q.bot); if (!r) return; if (on) { r.hold = this.free(r) ? .001 : 0; } else if (r.hold) { const q = this.meter(r); r.hold = 0; this.roll(r, q); } },      // holding A swings the strength meter back and forth
  meter(r) { return .5 - .5 * Math.cos(r.hold * 2.6); },
  free(r) { return this.state === 'race' && !r.roll && !r.path.length && !r.seg; },
  roll(r, q) {
    if (!this.free(r)) return; const n = rollFor(q), s = tumble(n, q); r.q = q; r.hold = 0; r.roll = { n, s, t: 0, T: clamp(s.N / 120 * .8, .7, 1.08), h: 0, q0: r.die.quaternion.clone(), p0: r.die.position.clone() }; r.rolls++; noise(.12, { f: 1800, vol: .12 + q * .15 }); if (!r.bot) buzz(18 + q * 40, r.i);
  },
  settle(r) {
    const n = r.roll.n, kids = this.mode.id === 'kids', T = this.T, to = r.pos + n; r.roll = null; r.last = n; r.lastT = 1.1; r.pick = -.35; r.over = !kids && to > T; r.fx = true; const end = Math.min(to, 2 * T); for (let i = r.pos + 1; i <= end; i++) { if (kids && i > T) break; r.path.push({ n: i <= T ? i : 2 * T - i, k: 'hop', bounce: i === T + 1 }); }
    r.pos = r.path[r.path.length - 1].n; tone(300 + n * 70, .1, { vol: .18, type: 'triangle' }); rings.spawn(r.die.getWorldPosition(V(0, 0, 0)), { color: PCOLORS[r.i], r: .8, d: .4, flat: true }); if (!r.bot) buzz(25, r.i);
  },
  knock(r, d) { if (r.seg || r.path.length) { r.push += d; return; } const to = Math.max(0, r.pos - d); if (to === r.pos) return; r.path.push({ n: to, k: 'slide' }); r.pos = to; r.fx = false; },
  say(r, s, col) { const p = r.p.position, q = toScreen(_a.set(p.x, p.y + 1.35, p.z), camera); pop(clamp(q.x, view.W * .16, view.W * .84), q.y, s, col, view.H * .046); },
  // a pawn has come to rest: finish, special tile, or just wait for the next roll
  land(r) {
    if (r.pos === this.T) { if (this.state === 'race') this.win(r); return; } if (r.over) { r.over = false; this.say(r, 'Too far! Bounced back', '#ffc2b0'); if (!r.bot) buzz(90, r.i); }
    const k = r.fx && this.sp[r.pos]; r.fx = false;
    if (k) {
      const K = KIND[k], p = _b.copy(SPOT[r.pos].p); p.y += .3; this.say(r, K.name, K.col); spark.spawn(p, 16, [K.col, '#ffffff'], 2.4, .05, -4, .6); rings.spawn(p, { color: K.col, r: 1.2, d: .45, flat: true }); if (!r.bot) buzz(60, r.i);
      if (K.to) { const to = r.pos + K.to; r.path.push({ n: to, k: k === 'spring' ? 'jump' : 'slide' }); r.pos = to; if (k === 'spring') { tone(260, .3, { f2: 1100, vol: .22, type: 'triangle' }); fx.hit(.2, { stop: 0 }); } else tone(700, .4, { f2: 180, vol: .16 }); }
      else if (k === 'storm') { fx.hit(.7, { stop: .04 }); this.flash = 1; noise(.7, { f: 500, f2: 70, vol: .8, type: 'lowpass' }); this.R.forEach(o => { if (o !== r) this.knock(o, 2); }); }
      else { const o = this.R.filter(o => o !== r && !o.seg && !o.path.length).sort((a, b) => b.pos - a.pos)[0]; if (o && o.pos !== r.pos) { const a = r.pos; r.pos = o.pos; o.pos = a; r.path.push({ n: r.pos, k: 'jump' }); o.path.push({ n: a, k: 'jump' }); o.fx = false; tone(400, .35, { f2: 900, vol: .18 }); tone(900, .35, { f2: 400, vol: .18 }); } }
    } else if (r.push) { const d = r.push; r.push = 0; this.knock(r, d); }
  },
  win(r) { r.stars++; this.state = 'won'; this.t = 3.4; this.w = r; this.boom = 0; sfx.cheer(); [523, 659, 784, 1047].forEach((f, i) => tone(f, .5, { vol: .2, type: 'triangle', delay: i * .1 })); fx.hit(.8, { stop: .06 }); if (!r.bot) buzz(350, r.i); this.party(r); rings.spawn(_a.copy(SPOT[this.T].p).setY(SPOT[this.T].p.y + .3), { color: 0xffd84a, r: 2.2, d: .7, flat: true }); this.R.forEach(o => { o.hold = 0; }); },
  party(r) { const p = SPOT[this.T].p; for (let i = 0; i < 3; i++) conf.spawn(_b.set(p.x + rand(-.8, .8), p.y + 2, p.z + rand(-.4, .4)), 34, [PCOLORS[r.i], '#ffd84a', '#ffffff', '#5fd08a', '#ff7ab0'], 4.2, .1, -5, 2.4); },
  update(dt, t) {
    this.t += this.state === 'over' ? dt : -dt; const f = this.fl.map(q => q.update(dt)); rings.update(dt); dust.update(dt); conf.update(dt, -.3); spark.update(dt); this.world(dt, t); this.shoot(dt, t);
    if (this.state === 'setup') { const i = overBox(cardBoxes(3)); if (i !== this.hover && i >= 0) sfx.blip(); this.hover = i; KIT.forEach((k, i) => { const h = Math.max(0, Math.sin(t * 3 + i * 1.7)); k.pawn.b.position.y = h * .22; k.pawn.b.scale.set(1 - h * .05, 1 + h * .08, 1 - h * .05); k.pawn.rotation.y = .15 + Math.sin(t * .8 + i) * .3; }); return; }
    if (this.state === 'show') { const c = Math.ceil(this.t / .55); if (c !== this.tick && this.t < 1.6 && c > 0) tone(520, .1, { vol: .2 }); this.tick = c; if (this.t <= 0) { this.state = 'race'; tone(1040, .3, { vol: .25 }); } }
    for (const r of this.R) {
      if (r.hold) r.hold += dt; r.lastT -= dt;
      if (this.state === 'race') { if (!r.bot && f[r.i]) this.roll(r, clamp((f[r.i].peak - 170) / 600, 0, 1)); if (r.bot && this.free(r) && (r.wait -= dt) <= 0) { const nd = this.T - r.pos, slow = this.mode.id === 'kids' ? 1.5 : 1; this.roll(r, clamp((clamp(nd, 1, 6) - 1) / 5 + rand(-.28, .28), 0, 1)); r.wait = rand(.4, 1.25) * slow; } }
      this.moveDie(r, dt, t); this.movePawn(r, dt, t);
    }
    if (this.state === 'won') { if ((this.boom += dt) > .7) { this.boom = 0; this.party(this.w); noise(.25, { f: 900, vol: .2 }); } if (this.t <= 0) { if (this.w.stars >= WINS) { this.state = 'over'; this.t = 0; sfx.cheer(); const w = this.w, hu = this.R.filter(r => !r.bot).length === 1, won = !w.bot; if (hu && won) store.set('dice', store.get('dice') + 1); this.over = { title: hu ? (won ? 'You win!' : 'The robot wins!') : NAMES[w.i] + ' wins!', lines: [...this.R].sort((a, b) => b.stars - a.stars).map(r => this.name(r) + '  ' + '★'.repeat(r.stars) + '☆'.repeat(WINS - r.stars)), col: PCOLORS[w.i] }; } else this.round(); } }
  },
  moveDie(r, dt, t) {
    const d = r.die, q = r.roll, i = r.i;
    if (q) {
      q.t += dt / q.T; const u = Math.min(1, q.t), S = q.s, x = u * (S.N - 1), k = Math.floor(x), g = x - k, a = k * 7, b = Math.min(S.N - 1, k + 1) * 7, P = S.P; _a.set(P[a], P[a + 1], P[a + 2]).lerp(_b.set(P[b], P[b + 1], P[b + 2]), g); _q.set(P[a + 3], P[a + 4], P[a + 5], P[a + 6]).slerp(_q2.set(P[b + 3], P[b + 4], P[b + 5], P[b + 6]), g).multiply(S.R); const e = Math.min(1, u * q.T / .07);
      d.position.lerpVectors(q.p0, _a, e); d.quaternion.copy(q.q0).slerp(_q, e); while (q.h < S.hits.length && S.hits[q.h][0] <= x) { const v = S.hits[q.h++][1]; clack(v * (r.bot ? .45 : .9), .9 + i * .08); if (v > .35) dust.spawn(d.getWorldPosition(_b), 3, ['#ffffff', PCOLORS[i]], 1, .035, -5, .3); } if (u >= 1) this.settle(r); return;
    }
    // back in the hand: it hovers over the tray and turns with your phone
    r.pick = Math.min(1, r.pick + dt * 3.2); if (r.pick <= 0) return; const e = 1 - Math.exp(-dt * 14), on = this.free(r) || this.state === 'show', p = players[i], sh = r.hold ? .05 : 0; _a.copy(HOLD); _a.y += Math.sin(t * 2.2 + i) * .05 - (on ? 0 : .45) + Math.sin(t * 47) * sh; _a.x += Math.sin(t * 53 + 1) * sh; d.position.lerp(_a, e); _q.setFromEuler(_e.set(.42, .6 + Math.sin(t * .7 + i) * .25, .1)); if (!r.bot && p.mode === 'phone') _q.premultiply(p.qs); if (r.bot) _q.multiply(_q2.setFromAxisAngle(UP, t * .8)); d.quaternion.slerp(_q, e);
  },
  movePawn(r, dt, t) {
    const G = r.p, b = G.b; if (!r.seg && r.path.length) { const s = r.path.shift(); r.seg = { ...s, t: 0, from: r.at.clone(), n0: r.shown, d: s.k === 'hop' ? .15 : s.k === 'jump' ? .55 : .4, h: s.k === 'hop' ? .4 : s.k === 'jump' ? 1.7 : .05 }; if (s.bounce) { tone(190, .14, { vol: .25, f2: 120 }); fx.hit(.15, { stop: 0 }); } }
    let y = 0, st = 1; const s = r.seg;
    if (s) { s.t += dt / s.d; const u = Math.min(1, s.t), e = s.k === 'hop' ? u : sm(u); r.at.lerpVectors(s.from, SPOT[s.n].p, e); y = Math.sin(u * Math.PI) * s.h; st = 1 + Math.sin(u * Math.PI) * (s.k === 'slide' ? -.1 : .16); if (s.k === 'jump') b.rotation.y = e * TAU; else b.rotation.y = 0; const dx = SPOT[s.n].p.x - s.from.x, dz = SPOT[s.n].p.z - s.from.z; if (Math.abs(dx) + Math.abs(dz) > .01 && s.k !== 'slide') r.want = Math.atan2(dx, dz); if (u >= 1) { r.shown = s.n; r.seg = null; b.rotation.y = 0; r.sq = 1; const m = r.bot ? .5 : 1; tone(420 + s.n * 26, .06, { vol: .13 * m, type: 'triangle' }); noise(.03, { f: 1100, vol: .14 * m }); this.tp[s.n] = Math.min(this.tp[s.n], .86); this.busy = 1; if (s.k !== 'hop') dust.spawn(_b.copy(r.at).setY(r.at.y + .2), 8, ['#ffffff', '#ffe6b0'], 1.6, .06, -5, .4); if (!r.path.length) { r.at.copy(SPOT[s.n].p); this.land(r); } } }
    else { y = Math.abs(Math.sin(t * 3 + r.i * 1.3)) * .03; r.want = SPOT[r.shown].yaw * .45; if (this.state === 'won' || this.state === 'over') { if (r === this.w) { y = Math.abs(Math.sin(t * 6.5)) * .7; st = 1 + y * .12; r.want = Math.sin(t * 3) * .5; } else r.want = Math.atan2(SPOT[this.T].p.x - r.at.x, SPOT[this.T].p.z - r.at.z); } }
    r.sq = Math.max(0, r.sq - dt * 6); st -= Math.sin(r.sq * Math.PI) * .16; b.position.y = y; b.scale.set(1 / Math.sqrt(st), st, 1 / Math.sqrt(st)); if (r.yaw == null) r.yaw = r.want; let dy = ((r.want - r.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI; r.yaw += dy * (1 - Math.exp(-dt * 14)); G.rotation.y = r.yaw; if (G.key) G.key.rotation.z = t * (s ? 14 : 2);
    // sharing a tile: shuffle apart
    let c = 0, me = 0; for (const o of this.R) if (o.shown === r.shown || o === r) { if (o === r) me = c; c++; } const g = c > 1 && !(this.w === r && this.state === 'won') ? .31 : 0, a = me / c * TAU + .8; r.ox = damp(r.ox, c > 1 ? Math.cos(a) * g : 0, 12, dt); r.oz = damp(r.oz, c > 1 ? Math.sin(a) * g : 0, 12, dt); G.position.set(r.at.x + r.ox, r.at.y + TOP, r.at.z + r.oz); const sc = damp(G.scale.x, c > 2 ? .92 : c > 1 ? 1.02 : 1.22, 12, dt); G.scale.setScalar(sc);
  },
  world(dt, t) {
    sailsM.rotation.z = -t * .7; this.flash = Math.max(0, (this.flash || 0) - dt * 2.4); steam.forEach(s => { s.k += dt * .16; if (s.k > 1) s.k -= 1; s.position.set(-8 + Math.sin(s.k * 7 + s.id) * .3, 1.1 + s.k * 2.4, -3.6); s.scale.setScalar(.6 + s.k * 1.3); s.material.opacity = Math.sin(s.k * Math.PI) * .2; });
    if (this.busy) {             // tiles pop up one after another, sink away beyond the target, and dip when stepped on
      this.busy = 0; const p = nums.geometry.attributes.position, wait = this.state === 'show' ? 3 - this.t : 9; for (let n = 0; n < TILES; n++) { const w = this.tw[n]; if (w ? wait > .15 + n * .045 : 1) this.tp[n] = damp(this.tp[n], w, 13, dt); const k = this.tp[n]; if (Math.abs(k - w) > .002) this.busy = 1; else this.tp[n] = w; const S = SPOT[n], s = Math.max(.0001, k), y = S.p.y - (1 - k) * .3; _q.setFromAxisAngle(UP, S.yaw + Math.PI / 2); tiles.setMatrixAt(n, _m.compose(_a.set(S.p.x, y, S.p.z), _q, _s.set(s, s, s))); const h = .5 * s, Y = y + TOP * s + .004, x = S.p.x, z = S.p.z; p.setXYZ(n * 4, x - h, Y, z - h); p.setXYZ(n * 4 + 1, x + h, Y, z - h); p.setXYZ(n * 4 + 2, x - h, Y, z + h); p.setXYZ(n * 4 + 3, x + h, Y, z + h); } p.needsUpdate = tiles.instanceMatrix.needsUpdate = true;
    }
    const drop = this.state !== 'show' || this.t < 1.55; if (drop && this.archY > 0) { this.archV = (this.archV || 0) + dt * 60; this.archY = Math.max(0, this.archY - this.archV * dt); if (!this.archY) { this.archV = 0; if (this.state === 'show') { noise(.12, { f: 260, vol: .7 }); tone(120, .15, { vol: .4, f2: 70 }); fx.hit(.35, { stop: 0 }); dust.spawn(_b.copy(SPOT[this.T].p).setY(SPOT[this.T].p.y + .2), 16, ['#ffffff', '#ffe6b0'], 2.4, .08, -4, .5); } } } const e = SPOT[this.T].p; archG.position.set(e.x, e.y + .02 + this.archY, e.z - .06); archG.visible = this.archY < 6.5;
  },
  shoot(dt, t) {                 // camera
    let k = 2.6; if (this.state === 'setup') { _a.set(Math.sin(t * .12) * 6.5, 7.6, 12.5); _b.set(.2, .2, -.4); k = 1.4; } else if (this.state === 'show' && this.rnd === 1 && this.t > 1.7) { const e = SPOT[this.T].p; _a.set(e.x * .5 + 3, 6, e.z + 9.5); _b.set(e.x * .7, e.y + .4, e.z); k = 2; } else if (this.state === 'won' || this.state === 'over') { const e = SPOT[this.T].p, a = this.state === 'over' ? t * .2 : (3.4 - this.t) * .12 - .2; _a.set(e.x * .82 + Math.sin(a) * 5.2, e.y + 2.5, e.z + 6.4); _b.set(e.x, e.y + 1.15, e.z); k = 2.4; if (this.state === 'won' && this.t < .45 && this.w.stars < WINS) { _a.copy(WIDE[0]); _b.copy(WIDE[1]); } } else { const n = this.R.length, w = camera.aspect < 1.7 ? 1.7 / camera.aspect : 1; _a.copy(WIDE[0]).multiplyScalar(w); _b.copy(WIDE[1]); }
    const e = 1 - Math.exp(-dt * k); this.cp.lerp(_a, e); this.cl.lerp(_b, e); camera.position.copy(this.cp); camera.lookAt(this.cl);
  },
  idle(dt, t) { this.world(dt, t); this.shoot(dt, t); },
  name(r) { return r.bot ? 'Robot ' + (r.i + 1) : this.R.filter(q => !q.bot).length === 1 ? 'You' : NAMES[r.i]; },
  draw2d(t) {
    const { W, H } = view;
    if (this.state === 'setup') { const n = players.filter(p => p.active).length; drawCards(MODES, cardBoxes(3), this.hover, t, { title: 'Dice Dash', sub: 'Gentle flick = small number · Hard flick = big number', col: '#ffd84a', ink: '46,24,10', foot: n > 1 ? n + ' players ready' : 'Playing alone: two robots will race you' }); return; }
    if (this.state === 'over') { results(this.over.title, this.over.lines, false, this.over.col); return; }
    if (this.flash > 0) { ctx.fillStyle = `rgba(255,248,210,${this.flash * .55})`; ctx.fillRect(0, 0, W, H); }
    if (this.state !== 'won') { const x = inp.touch ? W * .16 : H * .03; plate(x, H * .03, H * .33, H * .12, H * .035, .8); text('Target', x + H * .095, H * .093, H * .038, '#ffe6b8', 'center', 700); text(String(this.T), x + H * .24, H * .096, H * .1, '#ffd84a', 'center', 800); }
    if (this.state !== 'won' && !(this.state === 'show' && this.t > 1.65)) this.R.forEach(r => {
      const w = Math.min(W * (this.R.length > 3 ? .185 : .2), H * .36), h = H * .142, s = toScreen(_a.set(r.x, -.2, 5.1), camera), x = clamp(s.x - w / 2, 6, W - w - 6), y = H * .985 - h + (this.state === 'show' ? Math.max(0, this.t - 1.35) * h * 4 : 0), c = PCOLORS[r.i], need = this.T - r.pos; plate(x, y, w, h, H * .024, .84); ctx.fillStyle = c; rrect(x, y, w * .028, h, H * .01); ctx.fill(); fit(this.name(r), x + w * .07, y + h * .24, h * .25, w * .5, c, 800, 'left'); for (let k = 0; k < WINS; k++) text(k < r.stars ? '★' : '☆', x + w * .93 - (WINS - 1 - k) * h * .23, y + h * .24, h * .25, k < r.stars ? '#ffd84a' : '#8a86a0', 'center', 800);
      text(need ? need + ' to go' : 'Done!', x + w * .07, y + h * .54, h * .3, need <= 6 ? '#ffd84a' : '#fff', 'left', 800);
      const mx = x + w * .07, mw = w * .87, my = y + h * .74, mh = h * .17, g = ctx.createLinearGradient(mx, 0, mx + mw, 0); g.addColorStop(0, '#5fd08a'); g.addColorStop(.5, '#ffd84a'); g.addColorStop(1, '#ff5a4a'); ctx.fillStyle = g; rrect(mx, my, mw, mh, mh / 2); ctx.fill(); for (let q = 1; q <= 6; q++) text(String(q), mx + mw * (.06 + (q - 1) / 5 * .88), my + mh * .54, mh * .86, 'rgba(20,16,40,.8)', 'center', 800); const v = r.hold ? this.meter(r) : r.q; if (v != null && (r.hold || r.roll || r.lastT > 0)) { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1a1230'; ctx.lineWidth = H * .005; ctx.beginPath(); ctx.arc(mx + mw * (.06 + v * .88), my + mh * .5, mh * .75, 0, 7); ctx.fill(); ctx.stroke(); }
      if (this.state === 'race' && !r.bot && this.free(r) && r.rolls < 3 && !r.hold) { const s = toScreen(KIT[r.i].die.getWorldPosition(_a), camera); text('Flick!', s.x, s.y - H * .075 + Math.sin(t * 8) * H * .006, H * .044, '#fff', 'center', 800, H * .01); }
      if (r.lastT > 0 && r.last && !r.roll) { const p = r.p.position, s = toScreen(_a.set(p.x, p.y + 1.5, p.z), camera), k = Math.min(1, (1.1 - r.lastT) * 8); text('+' + r.last, s.x, s.y, H * .07 * k, '#fff', 'center', 800, H * .012 * k, PCOLORS[r.i]); }
    });
    if (this.state === 'show') { if (this.t > 1.65) { const k = clamp((3 - this.t) * 4, 0, 1); text('Get to', W / 2, H * .27, H * .07, '#fff', 'center', 800, H * .014); text(String(this.T), W / 2, H * .46, H * .3 * (1.5 - .5 * k), '#ffd84a', 'center', 800, H * .03); } else text(String(Math.max(1, Math.ceil(this.t / .55))), W / 2, H * .46, H * .22, '#ffd84a', 'center', 800, H * .024); }
    if (this.state === 'race' && this.rnd === 1 && this.R.some(r => !r.bot && !r.rolls)) { const s = 'Gentle flick = small number · Hard flick = big number'; plate(W / 2 - H * .5, H * .075, H, H * .062, H * .03, .7); fit(s, W / 2, H * .108, H * .036, H * .95, '#fff', 700); }
    if (this.state === 'won') { const w = this.w, k = clamp((3.4 - this.t) * 4, 0, 1); text(w.bot ? 'Robot ' + (w.i + 1) + ' got it!' : this.name(w) === 'You' ? 'You got it!' : NAMES[w.i] + ' got it!', W / 2, H * .13, H * .12 * k, PCOLORS[w.i], 'center', 800, H * .018); for (let i = 0; i < WINS; i++) { const nw = i === w.stars - 1, p = nw ? clamp((3 - this.t) * 3, 0, 1) : 1, on = i < w.stars && p > 0; text(on ? '★' : '☆', W / 2 + (i - 1) * H * .13, H * .87, H * .12 * (nw ? 1 + (1 - p) * 1.5 : 1), on ? '#ffd84a' : 'rgba(255,255,255,.7)', 'center', 800, H * .014); } }
  }
};
glow(Dice, { strength: .1, radius: .4, threshold: 1.1, vignette: .24, sat: 1.1 });
