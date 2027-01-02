// Fire Crew: the phone is the nozzle of a fire hose. Point it (1:1), hold A, the water flies in a real arc; twist the wrist from a hard JET to a wide SPRAY.
//   fire   : a graph of burnable spots (fire-world.js) with heat, fuel and wetness. Flames are one instanced mesh of chunky cartoon shapes.
//   water  : the landing point is found by marching the ballistic arc against the houses; what you see is what gets wet.
//   people : wave from windows; once the fire round them is out they jump into the trampoline or climb onto the ladder. Nobody is ever hurt.
import { THREE, view, ctx, inp, players, PCOLORS, quality, sfx, buzz, go, games, text, pop, store, clamp, lerp, rand, fx, audio, AC, master, canvasTex, Particles, rrect, toScreen } from '../core.js?v=44';
import { plate, keycap, fit, pointer } from '../ui.js?v=44';
import { glow, reflections } from '../look.js?v=44';
import { Song } from './wheels-kit.js?v=44';
import { STAGES, Builder, buildStage, partGeo, skyTex } from './fire-world.js?v=44';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, D = Math.PI / 180, LITE = quality.lite, sst = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, view.W / view.H, .3, 80); camera.position.set(0, 4.2, 15); camera.lookAt(0, 3.9, 0);
const hemi = new THREE.HemisphereLight(0xffffff, 0x807060, 1.1), sun = new THREE.DirectionalLight(0xffffff, 2.5); sun.position.set(-8, 14, 12); sun.target.position.set(0, 3, 0); scene.add(hemi, sun, sun.target);
if (!LITE) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 24, bottom: -6, near: 1, far: 60 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; reflections(scene, { top: 0x9ac0ff, mid: 0xffe0c0, ground: 0x604840, lamp: 0xfff0d0, lampPower: 3, intensity: .25 }); }
const fireLight = new THREE.PointLight(0xff7a20, 0, 14, 1.4); if (!LITE) scene.add(fireLight);

// ---------- one mesh per material for everything that stays put ----------
const vmat = (o = {}) => LITE ? new THREE.MeshLambertMaterial({ vertexColors: true, ...o }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: .02, ...o });
const solidM = vmat(), glowM = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), EMPTY = new THREE.BufferGeometry();
const world = new THREE.Mesh(EMPTY, solidM), lights = new THREE.Mesh(EMPTY, glowM); world.receiveShadow = world.castShadow = true; scene.add(world, lights);
const mesh = (geo, m = solidM, cast = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = cast && !LITE; return o; };
function inst(geo, m, n, color = true) { const o = new THREE.InstancedMesh(geo, m, n); o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (color) { o.setColorAt(0, new THREE.Color(1, 1, 1)); o.instanceColor.setUsage(THREE.DynamicDrawUsage); } o.count = 0; scene.add(o); return o; }
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _s = V(), _a = V(), _b = V(), _c = V(), _d = V(), _col = new THREE.Color(), UP = V(0, 1, 0), XA = V(1, 0, 0), IQ = new THREE.Quaternion();
function put(M, i, p, q, sx, sy, sz, col) { M.setMatrixAt(i, _m.compose(p, q, _s.set(sx, sy, sz))); if (col !== undefined) M.setColorAt(i, col.isColor ? col : _col.set(col)); }
function done(M, n) { M.count = n; M.instanceMatrix.needsUpdate = true; if (M.instanceColor) M.instanceColor.needsUpdate = true; }

// ---------- flames: three nested opaque tongues, licking in the vertex shader ----------
const FT = { value: 0 };
const flameGeo = (() => {
  const B = new Builder(), layer = (c, k, z, y) => { const g = new THREE.LatheGeometry([[0, 0], [.34, .14], [.33, .4], [.13, .72], [0, 1.08]].map(p => new THREE.Vector2(p[0] * k, p[1] * k)), 6); g.scale(1, 1, .45); B.geo(g, c, 0, y, z); };
  layer('#ee2a08', 1, 0, 0); layer('#ff8a00', .72, .14, .02); layer('#ffe23a', .44, .25, .04);
  for (const [x, k, r] of [[-.25, .5, .35], [.26, .42, -.4]]) { const g = new THREE.ConeGeometry(.16 * k * 1.6, k, 5); g.translate(0, k / 2, 0); g.rotateZ(r); B.geo(g, '#ff5a00', x, .1, .06); }
  return B.build();
})();
const flameM = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false });
flameM.onBeforeCompile = s => { s.uniforms.uT = FT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  float ph = instanceMatrix[3][0] * 3.1 + instanceMatrix[3][1] * 1.7 + instanceMatrix[3][2] * 9.;
  transformed.x += sin(uT * 9. + ph + position.y * 6.) * .13 * position.y; transformed.y *= 1. + .16 * sin(uT * 13. + ph * 1.7 + position.x * 9.);`); };
const flames = inst(flameGeo, flameM, 220, false);
// halo of each fire (full picture only)
const halos = LITE ? null : inst(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,130,30,.34)'); g.addColorStop(1, 'rgba(255,80,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 80, false);
if (halos) halos.renderOrder = 3;
// soot and wet patches: one lumpy disc per spot
const charGeo = new THREE.CircleGeometry(.5, 11); { const P = charGeo.attributes.position; for (let i = 1; i < P.count; i++) { const k = 1 + .28 * Math.sin((i % 11) * 4.7); P.setXY(i, P.getX(i) * k, P.getY(i) * k); } }
const chars = inst(charGeo, new THREE.MeshBasicMaterial({ polygonOffset: true, polygonOffsetFactor: -2 }), 110);
// smoke and steam: small opaque lumps that swell and vanish
const PMAX = LITE ? 64 : 190, puffs = inst(new THREE.IcosahedronGeometry(1, LITE ? 0 : 1), new THREE.MeshLambertMaterial({ flatShading: true, emissive: 0x333340 }), PMAX);
const PF = Array.from({ length: PMAX }, () => ({ p: V(), v: V(), t: 9, life: 1, s: .3, c: new THREE.Color() })); let pfi = 0;
function puff(x, y, z, color, s = .25, life = 1.2, vy = 1.1, vx = 0) { const q = PF[pfi = (pfi + 1) % PMAX]; q.p.set(x + rand(-.2, .2), y, z); q.v.set(vx + rand(-.25, .25), vy * rand(.7, 1.2), rand(-.1, .25)); q.t = 0; q.life = life; q.s = s; q.c.set(color); }
function puffStep(dt, wind) { let n = 0; for (const q of PF) { if (q.t >= q.life) continue; q.t += dt; q.p.addScaledVector(q.v, dt); q.v.x += wind * dt * 1.6; const k = q.t / q.life; if (k >= 1) continue; const s = q.s * Math.sin(Math.min(1, k * 1.15 + .12) * Math.PI) * (.8 + k); _q.setFromAxisAngle(UP, k * 2 + q.s * 9); put(puffs, n++, q.p, _q, s, s, s, q.c); } done(puffs, n); }
// water: short lengths of hose stream that travel along the arc
const waterGeo = new THREE.CylinderGeometry(1, 1, 1, LITE ? 5 : 8, 1, true); waterGeo.rotateX(Math.PI / 2);
const water = inst(waterGeo, new THREE.MeshBasicMaterial({ fog: false }), 4 * 80);
const drops = new Particles(scene, 420);
const markGeo = new THREE.RingGeometry(.78, 1, 24), markers = inst(markGeo, new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false, fog: false, transparent: true, opacity: .9 }), 12); markers.renderOrder = 8;

// ---------- the crew, the townsfolk, things that move ----------
const nozzleGeo = partGeo('nozzle'), nozzles = [0, 1, 2, 3].map(n => { const g = mesh(n ? partGeoTint(n) : nozzleGeo, solidM, false); g.visible = false; scene.add(g); return g; });
function partGeoTint(n) { const g = partGeo('nozzle'), c = g.attributes.color, t = new THREE.Color(PCOLORS[n]), red = new THREE.Color('#e0281c'); for (let i = 0; i < c.count; i++) if (c.getX(i) > .4 && c.getY(i) < .08 && c.getZ(i) < .05) { const k = c.getX(i) / red.r; c.setXYZ(i, t.r * k, t.g * k, t.b * k); } return g; }
const crewGeo = partGeo('crew'), trampGeo = partGeo('tramp'), crew = mesh(crewGeo), tramp = mesh(trampGeo); crew.add(tramp); tramp.position.z = .2; crew.scale.setScalar(.92); scene.add(crew);
const truck = mesh(partGeo('truck')); scene.add(truck);
const shutterM = inst(partGeo('shut', '#ffffff', '#c0c0c0'), solidM, 24), barrelM = inst(partGeo('barrel', '#ffffff'), vmat(), 8);
const blades = mesh(partGeo('blades')); scene.add(blades);
const heli = new THREE.Group(), rotor = mesh(partGeo('rotor')); heli.add(mesh(partGeo('heli')), rotor); rotor.position.y = 1.2; scene.add(heli);
const basket = mesh(partGeo('basket'), solidM, false), ladder = mesh(partGeo('ladder'), solidM, false); scene.add(basket, ladder);
const PCOL = [['#f04a6a', '#3a4a8a'], ['#38b0e0', '#5a3a2a'], ['#ffc020', '#3a6a4a'], ['#8a5ad8', '#3a3a5a'], ['#46c060', '#6a3a5a'], ['#ff7a28', '#2a4a6a']];
const folks = [...PCOL.map(([a, b]) => ({ geo: partGeo('person', a, b), arm: partGeo('arm', a) })), { geo: partGeo('cat'), pet: 1 }, { geo: partGeo('sheep'), pet: 2 }, { geo: partGeo('cat'), pet: 1 }, { geo: partGeo('cat'), pet: 1 }].map(f => {
  const g = new THREE.Group(), body = mesh(f.geo); g.add(body); let arm = null; if (f.arm) { arm = mesh(f.arm); arm.position.set(.3, 1.02, 0); g.add(arm); const a2 = mesh(f.arm); a2.position.set(-.3, 1.02, 0); a2.rotation.z = -.35; g.add(a2); f.a2 = a2; }
  g.visible = false; scene.add(g); return { g, arm, pet: f.pet || 0, st: 'off' };
});
const bow = (() => { const B = new Builder(); ['#ff3a4a', '#ff9a20', '#ffe030', '#40c860', '#30a0f0', '#8a50e0'].forEach((c, k) => B.geo(new THREE.RingGeometry(9 - k * .45 - .45, 9 - k * .45, 40, 1, 0, Math.PI), c)); const m = new THREE.Mesh(B.build(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: .55, depthWrite: false })); m.position.set(0, 0, 1.6); m.renderOrder = 4; m.visible = false; scene.add(m); return m; })();

// ---------- sound: three short buffers made once, looped ----------
const snd = { on: false };
function makeSounds() {
  if (!audio() || snd.on) return; const sr = 22050, buf = (sec, f) => { const b = AC.createBuffer(1, sr * sec | 0, sr); f(b.getChannelData(0)); return b; };
  snd.hissB = snd.hissB || buf(1.5, d => { let lp = 0, hp = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; lp += (w - lp) * .55; hp += (lp - hp) * .12; d[i] = (lp - hp) * .8; } });
  snd.fireB = snd.fireB || buf(2, d => { let lp = 0, k = 0, a = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; lp += (w - lp) * .03; if (Math.random() < .0012) { k = 1; a = .2 + Math.random() * .7; } k *= .985; d[i] = lp * 1.3 + w * k * a; } });
  snd.sirenB = snd.sirenB || buf(2.2, d => { let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, f = 620 + 380 * Math.sin(Math.PI * ((t * 1.35) % 1)); ph += f / sr; const e = Math.min(1, t * 12) * Math.min(1, (2.2 - t) * 4); d[i] = (Math.sin(ph * TAU) * .6 + Math.sin(ph * TAU * 3) * .12) * e; } });
  const loop = b => { const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(master); s.start(); return { s, g, v: 0 }; };
  snd.hiss = loop(snd.hissB); snd.fire = loop(snd.fireB); snd.on = true;
}
function level_(L, v) { if (Math.abs(L.v - v) < .01) return; L.v = v; L.g.gain.setTargetAtTime(v, AC.currentTime, .08); }
function whoop(vol = .22) { if (!AC || !snd.sirenB) return; const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = snd.sirenB; g.gain.value = vol; s.connect(g).connect(master); s.start(); }
function quiet() { if (snd.on) for (const k of ['hiss', 'fire']) { try { snd[k].s.stop(); snd[k].g.disconnect(); } catch (_) {} } snd.on = false; }
export const SONG = new Song({ bpm: 126, vol: .34, chords: [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67], [57, 60, 64], [65, 69, 72], [62, 65, 69], [67, 71, 74]], bass: ['0...5...0...5.8.'], drums: { k: 'x.......x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' }, arp: '0.1.2.1.', pad: .6, bassCut: 420, lead: [72, 0, 0, 76, 0, 79, 0, 0, 77, 0, 76, 0, 74, 0, 0, 0, 72, 0, 0, 74, 0, 76, 0, 0, 79, 0, 0, 0, 76, 0, 0, 0] });

// ---------- a round ----------
const WAVES = [   // per stage: [spot kinds, how many, extra]. kinds: what may catch; people: rescues that arrive with the wave
  [['awn', 1], ['awn', 2], ['shop', 1, 'p'], ['win', 2], ['crate', 2], ['shut', 1], ['row', 4], ['awn,win,door', 3, 'p']],
  [['win', 3, 'p'], ['awn,shop', 3], ['win', 3, 'p'], ['row', 4], ['shut,win', 3, 'p'], ['roof', 4], ['win,awn', 4, 'p'], ['win,door,shop', 5]],
  [['door', 2], ['barrel', 3], ['awn,win', 4, 'p'], ['barrel', 4], ['roof', 3], ['shut', 2], ['barrel,door', 5, 'p'], ['win,awn,roof', 6]],
  [['shop,door', 3], ['win0', 3, 'p'], ['awn,shut', 3], ['win1', 4, 'p'], ['win2', 4, 'p'], ['win3', 4, 'p'], ['win4', 4, 'p'], ['win5,roof', 6, 'p']],
  [['hay', 3], ['win', 3, 'p'], ['tree', 2, 'p'], ['roof', 3], ['hay,door', 3, 'p'], ['shut,win', 3], ['hay,tree', 4, 'p'], ['win,roof,hay', 6, 'p']],
  [['shop,door', 4], ['win0,awn', 4, 'p'], ['win1', 4, 'p'], ['win2,shut', 4, 'p'], ['win3', 5, 'p'], ['win4', 5, 'p'], ['win5', 5, 'p'], ['win6', 5, 'p'], ['win7,roof', 8, 'p']]
];
const starsGet = () => { const v = store.get('fire', 0) || 0; return STAGES.map((_, i) => (v >> (i * 2)) & 3); };
const starsSet = (i, n) => { const a = starsGet(); a[i] = Math.max(a[i], n); store.set('fire', a.reduce((s, x, k) => s + (x << (k * 2)), 0)); };

export const Game = {
  id: 'fire', scene, camera, swingOn: 1e9, st: null, state: 'select', sel: 0, t: 0, crewN: [], P: [], right: false, wheelW: 0,
  howto: { title: 'Fire Crew', color: '#ff6a40', pose: 'remote', phone: 'Your phone is the hose. Point it, hold A to spray, twist your wrist for a wide spray.', lines: ['Your phone is the fire hose. Point it at the flames.', 'Hold A to spray. Let go to get your pressure back.', 'Twist your wrist: a strong JET turns into a wide SPRAY.', 'Put out the fire round people and they jump to safety.', 'One to four firefighters. Join any time.'] },
  touch: { drag: 'abs', b: [['a', 'Water'], ['c', 'Wide']], lines: ['Drag to aim the hose.', 'Hold Water to spray.', 'Hold Wide too for a soft, broad spray.'] },
  picking() { return this.state === 'select' || this.state === 'over'; },

  enter() {
    this.state = 'select'; this.t = 0; const s = starsGet(); this.sel = Math.max(0, s.findIndex(x => !x)); this.load(this.sel);
    if (!this.lis) { this.lis = { d: e => { if (e.button === 2) this.right = true; }, u: e => { if (e.button === 2) this.right = false; }, w: e => { this.wheelW = e.deltaY > 0 ? 1 : 0; } }; addEventListener('pointerdown', this.lis.d, true); addEventListener('pointerup', this.lis.u); addEventListener('wheel', this.lis.w, { passive: true }); }
  },
  begin() { audio(); makeSounds(); this.state = 'select'; this.t = 0; SONG.start(); },
  exit() { quiet(); SONG.stop(); if (this.lis) { removeEventListener('pointerdown', this.lis.d, true); removeEventListener('pointerup', this.lis.u); removeEventListener('wheel', this.lis.w); this.lis = null; } this.right = false; this.wheelW = 0; },

  // build the stage's picture and reset everything on it
  load(i) {
    if (this.st && this.st.i !== i) { world.geometry.dispose(); lights.geometry.dispose(); }
    if (!this.st || this.st.i !== i) {
      const st = this.st = buildStage(i); st.i = i; world.geometry = st.geo; lights.geometry = st.glowGeo;
      const S = st.S; if (scene.background && scene.background.dispose) scene.background.dispose(); scene.background = skyTex(S); hemi.color.set(S.hemi[0]); hemi.groundColor.set(S.hemi[1]); hemi.intensity = S.hemi[2]; sun.color.set(S.sun[0]); sun.intensity = S.sun[1]; delete scene.userData.toon;
    }
    const st = this.st;
    for (const s of st.spots) Object.assign(s, { heat: 0, burning: false, wet: 0, warm: 0, burnt: 0, hitBy: -1, hitT: 0, open: !s.shut, hp: 1, gone: 0 });
    for (const f of folks) { f.st = 'off'; f.g.visible = false; }
    for (const q of PF) q.t = 9; drops.clear();
    Object.assign(this, { wave: 0, waveT: 0, T: 0, score: 0, saved: 0, people: 0, scares: 0, damage: 0, out: 0, combo: 0, comboT: 0, comboMax: 0, embers: [], emberT: 4, winT: 0, camY: 4.2, hintW: 0, sprayed: 0, twisted: 0, together: 0, lit: 0, best: false, stars: 0, popped: 0 });
    for (const p of this.P) p.press = 1;
    this.scene3d(); this.placeCamera(1); this.drawDyn(0);
  },
  scene3d() {
    const i = this.st.i, S = this.st.S;
    blades.visible = i === 4; blades.position.set(4.6, 6.3, .75); blades.scale.setScalar(1.05); heli.visible = i === 5; heli.position.set(-30, 20, -3);
    basket.visible = ladder.visible = !!S.ladder; bow.visible = false;
    truck.position.set(i === 4 ? -10.6 : -10.3, 0, 1.2); truck.rotation.y = .5; truck.scale.setScalar(.95); truck.visible = true;
    crew.position.set(i === 4 ? -.4 : i === 2 ? -3.4 : -3.8, 0, 1.9); crew.visible = i > 0 && !S.ladder;
  },
  placeCamera(dt) {
    const S = this.st.S; let top = 4.4;
    if (S.ladder) { let hi = 0, n = 0; for (const s of this.st.spots) if (s.burning) { hi = Math.max(hi, s.y); n++; } if (n) this.topY = hi; top = clamp((this.topY || 4) - 3.4, 4.2, this.st.i === 5 ? 18.6 : 14.2); if (this.state === 'select') top = this.st.i === 5 ? 10 : 8; if (this.state === 'won') top = this.st.i === 5 ? 12 : 8; }
    this.camY = dt >= 1 ? top : lerp(this.camY, top, 1 - Math.exp(-dt * .9));
    const a = view.W / view.H, dist = (S.ladder ? 15.8 : 16.2) * clamp(1.72 / a, 1, 1.5), sel = this.state === 'select';
    camera.position.set(sel ? Math.sin(this.t * .25) * 1.2 : 0, this.camY + (S.ladder ? 0 : .1), dist); camera.lookAt(0, this.camY - (S.ladder ? 0 : .25), 0); camera.aspect = a; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    if (S.ladder) { basket.position.set(0, this.camY - 3.05, 8.6); ladder.position.set(0, basket.position.y, 8.5); ladder.rotation.set(.18, 0, 0); }
  },

  crewSync() {
    const want = players.filter(p => p.active).map(p => p.n); if (!want.length) want.push(0);
    if (want.join() === this.crewN.join()) return; this.crewN = want;
    this.P = want.map(n => this.P.find(p => p.n === n) || { n, press: 1, w: 0, spraying: false, aim: V(), hit: V(), tip: V(), vel: V(), T: 1, col: new THREE.Color(PCOLORS[n]).lerp(new THREE.Color('#2fbcff'), .86), mark: new THREE.Color(PCOLORS[n]), buzzT: 0, dropT: 0, has: false });
  },
  onJoin() { this.crewSync(); if (this.state === 'play') toastPop('A firefighter joins the crew!'); }, onLeave() { this.crewSync(); },

  press(k) {
    if (k === 'b') { if (this.right && inp.mode === 'mouse') return; if (this.state === 'select') go(games.menu); else { this.state = 'select'; this.t = 0; this.sel = this.st.i; this.load(this.sel); } return; }
    if (k !== 'a') return;
    if (this.state === 'select') { if (this.t > .35) { const c = this.cardAt(inp.x, inp.y); if (inp.touch || inp.mode === 'mouse') { if (c < 0) return; this.sel = c; } this.start(this.sel); } }
    else if (this.state === 'over' && this.t > 1) this.start(this.won && this.st.i < 5 ? this.st.i + 1 : this.st.i);
  },
  pressP(n, k) { if (k === 'a' && this.state !== 'play' && n) this.press('a'); },
  onKey(k) { if (this.state === 'select') { const d = { arrowleft: -1, arrowright: 1, arrowup: -3, arrowdown: 3 }[k]; if (d) this.sel = (this.sel + d + 6) % 6; } },
  start(i) { this.load(i); this.sel = i; this.state = 'play'; this.t = 0; this.crewSync(); for (const p of this.P) p.press = 1; this.topY = 4; this.placeCamera(1); this.intro = 0; sfx.beep(true); whoop(.14); this.spawnWave(); },

  // ---------- fire ----------
  ignite(k, heat = .35) { const s = this.st.spots[k]; if (s.burning || s.burnt >= 1 || s.gone > 0) return false; s.burning = true; s.heat = Math.max(s.heat, heat); s.warm = 0; return true; },
  spawnWave() {
    const W = WAVES[this.st.i], w = W[this.wave]; if (!w) return; this.wave++; this.waveT = 0; const [kinds, n0, ppl] = w, S = this.st.spots, np = this.crewN.length || 1;
    const n = Math.round(n0 * (1 + .5 * (np - 1))), match = (s, q) => q === 'shut' ? s.shut : q.startsWith('win') ? s.kind === 'win' && (q === 'win' || Math.round((s.wy - (this.st.i === 5 ? 4.15 : 4.15)) / (this.st.i === 3 ? 2.3 : 2.25)) === +q[3]) : s.kind === q;
    let lit = [];
    if (kinds === 'row') {      // a line of small fires: the moment for the wide spray
      const rows = S.map((s, k) => k).filter(k => !S[k].burning && S[k].burnt < .6 && !S[k].shut && S[k].y < 7); rows.sort((a, b) => S[a].y - S[b].y || S[a].x - S[b].x);
      let best = rows.slice(0, n), bs = 1e9; for (let a = 0; a + n <= rows.length; a++) { const q = rows.slice(a, a + n), v = (S[q[n - 1]].y - S[q[0]].y) * 3 + S[q[n - 1]].x - S[q[0]].x + Math.random(); if (v < bs) { bs = v; best = q; } } lit = best; this.hintW = 6;
    } else {
      const list = kinds.split(','), pool = S.map((s, k) => k).filter(k => list.some(q => match(S[k], q)) && !S[k].burning && S[k].burnt < .6 && Math.abs(S[k].x) < 9.5);
      const rest = S.map((s, k) => k).filter(k => !S[k].burning && S[k].burnt < .5 && Math.abs(S[k].x) < 9.5 && S[k].y < 7);
      while (lit.length < n && (pool.length || (!this.st.S.ladder && rest.length))) { const src = pool.length ? pool : rest, k = src.splice(Math.random() * src.length | 0, 1)[0]; if (!lit.includes(k)) lit.push(k); }
    }
    for (const k of lit) this.ignite(k, kinds === 'row' ? .22 : .4);
    if (ppl) { const near = lit.length ? S[lit[0]] : null, free = this.st.windows.filter(w => !folks.some(f => f.st !== 'off' && f.win === w)); if (near && free.length) { free.sort((a, b) => Math.hypot(a.x - near.x, a.y - near.y) - Math.hypot(b.x - near.x, b.y - near.y)); for (let q = 0; q < (np > 2 ? 2 : 1); q++) if (free[q]) this.addFolk(free[q]); } else if (this.st.pets.length) this.addPet(); }
    if (this.wave === 1 && this.st.pets.length) this.addPet();
    this.lit += lit.length; sfx.miss();
  },
  addFolk(w) { const petWin = w.pet, f = folks.find(f => f.st === 'off' && (petWin ? f.pet === 1 : !f.pet)); if (!f) return; Object.assign(f, { st: 'wait', t: 0, win: w, safe: 0, danger: 0, o0: this.out, ph: rand(0, 6) }); f.g.visible = true; f.g.position.set(w.x, w.y + (f.pet ? .05 : -.18), w.z); f.g.scale.setScalar(f.pet ? 1.15 : .98); f.g.rotation.set(0, 0, 0); this.people++; },
  addPet() { const p = this.st.pets[this.pi = ((this.pi || 0) + 1) % this.st.pets.length], f = folks.find(f => f.st === 'off' && f.pet === 2); if (!f || !p) return; Object.assign(f, { st: 'wait', t: 0, win: { x: p.x, y: 0, z: p.z, spot: -1 }, safe: -2, danger: 0, o0: this.out, ph: rand(0, 6) }); f.g.visible = true; f.g.position.set(p.x, 0, p.z); f.g.scale.setScalar(1); this.people++; },
  folkStep(f, dt) {
    f.t += dt; const g = f.g, w = f.win, S = this.st.spots;
    if (f.st === 'wait') {
      let near = 0, hot = 0; for (const s of S) if (s.burning) { const d = Math.hypot(s.x - w.x, s.y - w.y - .6); if (d < 1.7) near++; if (d < 1.2 && s.heat > .75) hot++; }
      for (const p of this.P) if (p.spraying && p.w > .5 && p.hit.distanceTo(g.position) < 2) f.danger = Math.max(0, f.danger - dt * 3);
      f.safe = near ? 0 : f.safe + dt; f.danger = hot ? f.danger + dt : Math.max(0, f.danger - dt);
      if (f.arm) { f.arm.rotation.z = 2.5 + Math.sin(f.t * 9) * .45; } g.position.y = w.y - (f.pet ? -.05 : .18) + Math.abs(Math.sin(f.t * 4 + f.ph)) * .06;
      if (f.danger > (this.st.S.safe ? 99 : 7.5)) { f.st = 'cough'; f.t = 0; this.scares++; this.popAt(g.position, '*cough cough*', '#ffd0a0', .045); tone_(240, .12); }
      else if (f.safe > .9 && this.out > f.o0) { f.st = 'jump'; f.t = 0; f.from = g.position.clone(); const L = this.st.S.ladder, i = this.st.i; f.to = L ? V(basket.position.x + rand(-1, 1), basket.position.y + .1, 8.4) : f.pet === 2 ? V(truck.position.x + rand(2.6, 3.6), 0, 3.4) : V(crew.position.x, .72, crew.position.z + .2); f.dur = L ? 1.6 : 1.1; this.popAt(g.position, f.pet ? (f.pet === 1 ? 'Mrrrow!' : 'Baaa!') : ['Wheee!', 'Here I come!', 'Geronimo!', 'Thank you!'][Math.random() * 4 | 0], '#fff', .048); sfx.swoosh(); }
    } else if (f.st === 'cough') { g.scale.y = (f.pet ? 1.15 : .98) * clamp(1 - f.t * 2.5, .05, 1); if (f.t > 1.6) { const free = this.st.windows.filter(q => q !== w && !!q.pet === !!w.pet && !folks.some(o => o.st !== 'off' && o.win === q) && !S.some(s => s.burning && Math.hypot(s.x - q.x, s.y - q.y - .6) < 1.2)); if (free.length) { f.win = free[Math.random() * free.length | 0]; g.position.set(f.win.x, f.win.y, f.win.z); } f.st = 'wait'; f.danger = 0; f.safe = -1; g.scale.setScalar(f.pet ? 1.15 : .98); } }
    else if (f.st === 'jump') { const k = Math.min(1, f.t / f.dur), L = this.st.S.ladder; if (L) f.to.y = basket.position.y + .1; g.position.lerpVectors(f.from, f.to, k); g.position.y += Math.sin(k * Math.PI) * (L ? 1.2 : 1.8); g.rotation.z = f.pet === 2 ? 0 : Math.sin(k * Math.PI) * .5 * Math.sin(f.t * 8); if (f.arm) f.arm.rotation.z = 2.8; if (k >= 1) { f.st = 'safe'; f.t = 0; g.rotation.z = 0; this.saved++; this.score += 500; sfx.pok(); chime([523, 659, 784]); this.popAt(g.position, 'Saved! +500', '#7ef0a4', .055); if (!L && f.pet !== 2) { tramp.userData.b = 1; } } }
    else if (f.st === 'safe') {       // bounce, cheer, then walk to the engine
      const L = this.st.S.ladder; if (L) { g.position.y = basket.position.y + .1; if (f.arm) f.arm.rotation.z = 2.6 + Math.sin(f.t * 10) * .4; if (f.t > 2.2) { f.st = 'off'; g.visible = false; } }
      else { const slot = f.slot == null ? (f.slot = this.saved % 6) : f.slot, tx = truck.position.x + 2.4 + slot * .55; if (f.t < .7 && f.pet !== 2) g.position.y = f.to.y + Math.abs(Math.sin(f.t * 9)) * (.7 - f.t); else { g.position.x = lerp(g.position.x, tx, 1 - Math.exp(-dt * 1.3)); g.position.y = Math.abs(Math.sin(f.t * 7 + f.ph)) * .2; g.position.z = lerp(g.position.z, 3.6, 1 - Math.exp(-dt * 2)); } if (f.arm) f.arm.rotation.z = 2.6 + Math.sin(f.t * 10) * .4; }
    }
  },

  // ---------- the hose ----------
  surface(p) { if (p.y <= 0 || p.z <= .03) return true; for (const b of this.st.boxes) if (p.x > b[0] && p.x < b[1] && p.y > b[2] && p.y < b[3] && p.z > b[4] && p.z < b[5]) return true; return false; },
  arcAt(P, t, out) { return out.set(P.tip.x + P.vel.x * t, P.tip.y + P.vel.y * t - 6 * t * t, P.tip.z + P.vel.z * t); },
  aim(P, idx, n, dt) {
    const p = players[P.n], mouse = p.mode === 'mouse', pitch0 = mouse ? 0 : p.pitch0 || 0, asp = camera.aspect, yaw = p.ayaw, pit = p.apitch - pitch0;
    // twist: a dead zone, then smooth from jet to spray
    let w = sst(13, 36, Math.abs(p.ssroll || 0)); if (p.c || p.v) w = 1; if (mouse && !P.n) w = Math.max(w, this.right || this.wheelW ? 1 : 0, p.b ? 1 : 0);
    P.w = lerp(P.w, w, 1 - Math.exp(-dt * 10)); P.spraying = !!p.a && (this.state === 'play' || this.state === 'won') && !(this.state === 'play' && this.t < .25); P.raw = w;
    // where the nozzle is and how it's held: the phone, 1:1
    const off = n === 1 ? .16 : (idx - (n - 1) / 2) * (n > 3 ? .46 : .56);
    const nz = nozzles[P.n]; _q.setFromAxisAngle(XA, -pitch0 * D).multiply(p.q); nz.quaternion.copy(camera.quaternion).multiply(_q); nz.scale.setScalar(.54);
    nz.position.set(off, -.415 + (P.spraying ? Math.sin(this.t * 40) * .004 : 0), -1.52 + (P.spraying ? .035 : 0)).applyMatrix4(camera.matrixWorld); nz.visible = true;
    P.tip.set(0, .013, -.57 * .54).applyQuaternion(nz.quaternion).add(nz.position);
    // the point aimed at: the same place a pointer would be, on the nearest house front
    _a.set(clamp(yaw / 26, -1.1, 1.1), clamp(pit / 26 * asp, -1.1, 1.15), .5).unproject(camera).sub(camera.position).normalize();
    let t = -camera.position.z / _a.z; for (const b of this.st.boxes) { const k = (b[5] - camera.position.z) / _a.z; if (k < t) { const x = camera.position.x + _a.x * k, y = camera.position.y + _a.y * k; if (x > b[0] && x < b[1] && y > b[2] && y < b[3]) t = k; } } if (_a.y < 0) t = Math.min(t, -camera.position.y / _a.y);
    P.aim.copy(camera.position).addScaledVector(_a, t);
    // a gentle pull towards the nearest flame
    let bd = 3, bs = null; for (const s of this.st.spots) if (s.burning || s.glow) { const d = Math.hypot(s.x - P.aim.x, s.y + .15 - P.aim.y); if (d < bd) { bd = d; bs = s; } }
    for (const e of this.embers) { const d = Math.hypot(e.p.x - P.aim.x, e.p.y - P.aim.y); if (d < bd) { bd = d; bs = e.p; } }
    if (bs) P.aim.lerp(_b.set(bs.x, bs.y + .12, bs.z), clamp(1.3 - bd / 2.5, 0, .9) * (1 - P.w * .4));
    // pressure
    P.press = P.spraying ? Math.max(0, P.press - dt * (this.st.S.safe ? .06 : .085)) : Math.min(1, P.press + dt * .6);
    const flight = P.tip.distanceTo(P.aim) / lerp(23, 15, P.w), pf = .93 + .07 * sst(0, .35, P.press);
    P.vel.copy(P.aim).sub(P.tip).divideScalar(flight); P.vel.y += 6 * flight; P.vel.multiplyScalar(pf);
    // march the arc until it meets something
    let lo = 0, hi = flight * 2.4; for (let k = 1; k <= 30; k++) { const q = flight * 2.4 * k / 30; if (this.surface(this.arcAt(P, q, _b))) { hi = q; break; } lo = q; } for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; if (this.surface(this.arcAt(P, m, _b))) hi = m; else lo = m; }
    P.T = hi; this.arcAt(P, lo, P.hit); P.has = true; if (P.w > .6 && P.spraying) this.twisted += dt; if (P.spraying) this.sprayed += dt;
  },
  wetAt(P, dt) {
    const r = lerp(.95, 2.05, P.w), H = P.hit; let hits = 0;
    for (let k = 0; k < this.st.spots.length; k++) {
      const s = this.st.spots[k], dx = s.x - H.x, dy = s.y + .15 - H.y, dz = (s.z - H.z) * .4, d = Math.hypot(dx, dy, dz); if (d > r) continue;
      if (s.shut && !s.open) { if (P.w < .35) { s.hp -= dt * 2; if (Math.random() < dt * 12) drops.spawn(_c.set(s.x, s.y, s.z), 2, [0x2f8a68, 0xfdf0d8], 3, .08, -9, .5); if (s.hp <= 0) { s.open = true; sfx.crack(); fx.hit(.35); drops.spawn(_c.set(s.x, s.y, s.z), 18, [0x3a8a68, 0x8a5a30, 0xfdf0d8], 5, .16, -12, 1); this.popAt(_c, 'Open!', '#fff', .045); } } else { if (this.t > (this.shutTip || 0)) { this.shutTip = this.t + 3; this.popAt(_c.set(s.x, s.y + .6, s.z), 'Use the JET!', '#ffd84a', .042); } continue; } if (!s.open) continue; }
      const fall = 1 - (d / r) ** 2 * .45, other = s.hitBy >= 0 && s.hitBy !== P.n && s.hitT > 0, k2 = other ? 1.6 : 1;
      if (other && s.burning && this.together <= 0) { this.together = 3; this.popAt(_c.set(s.x, s.y + .8, s.z), 'Together!', '#7ef0a4', .06); chime([659, 880]); this.score += 100; }
      s.hitBy = P.n; s.hitT = .25;
      if (s.heat > .02 && Math.random() < dt * (LITE ? 7 : 14)) { puff(s.x, s.y + .2, s.z + .5, 0xeef4ff, .22, .8, 1.6); }
      s.heat = Math.max(0, s.heat - dt * lerp(1.7, .85, P.w) * fall * k2); s.warm = 0; s.wet = Math.min(1, s.wet + dt * 2.2); hits++;
      if (s.burning && s.heat <= 0) this.extinguish(s);
    }
    for (let i = this.embers.length - 1; i >= 0; i--) { const e = this.embers[i]; let near = e.p.distanceTo(H) < r + .3; for (let k = 3; k <= 10 && !near; k++) near = this.arcAt(P, P.T * k / 10, _b).distanceTo(e.p) < .65; if (near) { this.embers.splice(i, 1); this.score += 50; puff(e.p.x, e.p.y, e.p.z, 0xeef4ff, .3, .7); this.popAt(e.p, '+50', '#aee8ff', .04); sfx.blip(); } }
    return hits;
  },
  extinguish(s) {
    s.burning = false; s.wet = 1; this.out++; this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = 1.1; this.comboMax = Math.max(this.comboMax, this.combo); const v = 100 * Math.min(5, this.combo); this.score += v;
    _c.set(s.x, s.y + .5, s.z + .3); for (let i = 0; i < 4; i++) puff(s.x, s.y, s.z + .4, 0xffffff, .32, 1, 1.4); drops.spawn(_c, 8, [0xffffff, 0x9ae0ff], 3, .08, -7, .6); noiseHit();
    this.popAt(_c, this.combo > 1 ? ['', '', 'Double!', 'Triple!', 'Fantastic!'][Math.min(4, this.combo)] + ' +' + v : '+' + v, this.combo > 1 ? '#ffd84a' : '#fff', this.combo > 1 ? .055 : .038);
  },
  popAt(p, s, c, size) { const q = toScreen(p, camera); pop(clamp(q.x, view.W * .08, view.W * .92), clamp(q.y, view.H * .14, view.H * .86), s, c, view.H * size); },

  burn(dt) {
    const S = this.st.spots, st = this.st.S, np = this.crewN.length || 1; let burning = 0, dmg = 0;
    const spread = st.safe ? 0 : [0, .055, .058, .062, .065, .072][this.st.i] * (1 + .22 * (np - 1));
    for (let k = 0; k < S.length; k++) {
      const s = S[k]; if (s.hitT > 0) s.hitT -= dt; else s.hitBy = -1; if (s.wet > 0) s.wet = Math.max(0, s.wet - dt * .12); dmg += s.burnt;
      if (!s.burning) { s.warm = Math.max(0, s.warm - dt * .05); s.heat = Math.max(0, s.heat - dt * .2); continue; }
      burning++; s.heat = Math.min(1, s.heat + dt * (s.shut && !s.open ? .08 : .11)); s.burnt = Math.min(1, s.burnt + dt * s.heat * (st.safe ? .006 : .019));
      if (s.burnt >= 1) { s.burning = false; s.heat = 0; for (let i = 0; i < 5; i++) puff(s.x, s.y, s.z + .3, 0x403848, .45, 2, 1); continue; }
      if (s.heat > .5 && spread) for (const [j, wk] of s.nb) { const o = S[j]; if (o.burning || o.wet > .05 || o.burnt > .6) continue; o.warm += dt * spread * wk * s.heat; if (o.warm >= 1) this.ignite(j, .18); }
      if (Math.random() < dt * (LITE ? 1.1 : 2.4) * s.heat) puff(s.x, s.y + .7 * s.s, s.z, st.night ? 0x585068 : 0x6a6070, .2 + s.heat * .14, 1.7, 1.3, st.wind ? st.wind * .8 : 0);
    }
    this.damage = st.safe ? Math.min(.6, dmg / 14) : dmg / ((11 + S.length * .14) * (1 + .22 * (np - 1)));
    return burning;
  },
  emberStep(dt) {
    const st = this.st, S = st.spots;
    if (st.S.wind && this.state === 'play' && this.wave > 1) { this.emberT -= dt; if (this.emberT <= 0) { this.emberT = rand(2.6, 4.2) / (1 + .3 * (this.crewN.length - 1)) / (st.S.wind + .2); const src = S.filter(s => s.burning && s.heat > .4), a = src[Math.random() * src.length | 0]; if (a) { const to = S.filter(s => !s.burning && s.burnt < .5 && !s.shut && s.x > a.x + 1 && s.x < a.x + 9 && Math.abs(s.y - a.y) < 6), b = to[Math.random() * to.length | 0]; if (b) this.embers.push({ a: V(a.x, a.y + .5, a.z + .3), b, t: 0, dur: 3.2, p: V(a.x, a.y, a.z) }); } } }
    for (let i = this.embers.length - 1; i >= 0; i--) { const e = this.embers[i]; e.t += dt; const k = e.t / e.dur; e.p.set(lerp(e.a.x, e.b.x, k), lerp(e.a.y, e.b.y, k) + Math.sin(k * Math.PI) * 2.6, lerp(e.a.z, e.b.z + .2, k) + Math.sin(k * Math.PI)); if (k >= 1) { this.embers.splice(i, 1); if (e.b.wet < .2) this.ignite(S.indexOf(e.b), .2); } }
  },
  barrelStep(dt) {
    for (const b of this.st.barrels) {
      const s = this.st.spots[b.spot];
      if (s.gone > 0) { s.gone -= dt; continue; }
      if (s.burning && s.heat > .85) s.glow = (s.glow || 0) + dt * .22; else { let n = 0; for (const [j] of s.nb) if (this.st.spots[j].burning) n++; s.glow = clamp((s.glow || 0) + dt * (n ? .03 * n : -.2) - (s.hitT > 0 ? dt * 1.2 : 0), 0, 1); }
      if (s.glow >= 1) { s.glow = 0; s.gone = 10; s.burning = false; s.heat = 0; this.popped++; _c.set(b.x, b.y + .8, b.z); drops.spawn(_c, 60, [new THREE.Color(b.c).getHex(), 0xffffff], 8, .22, -12, 1.4); this.popAt(_c, 'SPLAT!', b.c, .07); sfx.boom(); fx.hit(.6); const near = this.st.spots.map((o, i) => [Math.hypot(o.x - b.x, o.y - 1.5), i]).filter(q => !this.st.spots[q[1]].gone && !this.st.spots[q[1]].burning).sort((p, q) => p[0] - q[0]); for (let k = 0; k < 3 && near[k]; k++) this.ignite(near[k][1], .25); }
    }
  },

  update(dt, t) {
    this.t += dt; this.crewSync(); FT.value = t; SONG.tick();
    if (this.state === 'select') { const c = this.cardAt(inp.x, inp.y); if (c >= 0 && inp.mode) this.sel = c; if (this.sel !== this.st.i) this.load(this.sel); }
    this.placeCamera(dt);
    if (this.state === 'over') { this.drawDyn(dt); this.hose(dt); return; }
    const st = this.st;
    if (this.comboT > 0) this.comboT -= dt; if (this.together > 0) this.together -= dt; if (this.hintW > 0) this.hintW -= dt;
    let burning = 0;
    if (this.state === 'play') {
      this.T += dt; this.waveT += dt; burning = this.burn(dt); this.barrelStep(dt); this.emberStep(dt);
      for (const f of folks) if (f.st !== 'off') this.folkStep(f, dt);
      const W = WAVES[st.i], waiting = folks.some(f => f.st === 'wait' || f.st === 'jump' || f.st === 'cough');
      if (this.wave < W.length) { if ((this.waveT > (st.S.safe ? 14 : 12.5) && (!st.S.safe || burning < 3)) || (!burning && !this.embers.length && this.waveT > 6.2)) this.spawnWave(); }
      else if (!burning && !waiting && !this.embers.length && this.waveT > 1) this.win();
      if (this.damage >= 1 && this.state === 'play') this.lose();
    } else if (this.state === 'won') {
      this.winT += dt; for (const f of folks) if (f.st !== 'off') this.folkStep(f, dt);
      crew.position.y = Math.abs(Math.sin(this.winT * 7)) * .3; bow.visible = true; bow.scale.setScalar(.25 + .55 * sst(0, 1.2, this.winT)); bow.position.y = this.camY - 3.2;
      if (Math.random() < dt * 9) drops.spawn(_c.set(rand(-8, 8), this.camY + rand(0, 4), rand(0, 3)), 14, [0xff4a6a, 0xffd020, 0x30c8ff, 0x60e070], 4, .14, -5, 1.3);
      if (this.winT > (st.i === 5 ? 6.5 : 4)) { this.state = 'over'; this.t = 0; }
    } else if (this.state === 'lost') { this.winT += dt; burning = this.burn(dt * .3); if (this.winT > 2.2) { this.state = 'over'; this.t = 0; } }
    this.hose(dt);
    if (snd.on) { let v = 0; for (const p of this.P) if (p.spraying) v = Math.max(v, lerp(.2, .14, p.w)); level_(snd.hiss, v); level_(snd.fire, this.state === 'play' ? Math.min(.5, burning * .06) : 0); }
    this.drawDyn(dt);
  },
  hose(dt) {
    const n = this.P.length, live = this.state === 'play' || this.state === 'won';
    for (let i = 0; i < 4; i++) nozzles[i].visible = false;
    if (this.state === 'select' || this.state === 'over') return;
    this.P.forEach((P, i) => {
      this.aim(P, i, n, dt); if (!P.spraying || !live) return;
      this.wetAt(P, dt);
      P.dropT -= dt; if (P.dropT <= 0) { P.dropT = .06; drops.spawn(P.hit, 4 + (P.w * 4 | 0), [0xffffff, P.col.getHex()], 2.5 + P.w * 2, .075, -8, .45); if (Math.random() < .25) puff(P.hit.x, P.hit.y, P.hit.z + .2, 0xf4faff, .14 + P.w * .16, .6, .5); }
      P.buzzT -= dt; if (P.buzzT <= 0) { P.buzzT = .5; buzz(12, P.n); }
    });
  },
  idle(dt, t) { this.t += dt; FT.value = t; this.crewSync(); this.placeCamera(dt); this.drawDyn(dt); },

  // everything that moves is written here
  drawDyn(dt) {
    const st = this.st; if (!st) return; const t = FT.value; let nf = 0, nc = 0, nh = 0, sh = 0, br = 0, fxs = 0, fys = 0, fn = 0;
    const preview = this.state === 'select';
    for (let k = 0; k < st.spots.length; k++) {
      const s = st.spots[k];
      if (s.burnt > .03 || s.burning) { const r = Math.min(1.25, Math.max(s.burnt * 2.2, s.burning ? .35 + s.heat * .6 : .3)) * s.s; _col.set('#3a201a').lerp(_col2.set('#0c0808'), s.burnt); put(chars, nc++, _a.set(s.x, s.y + .1, s.z - .28), IQ, r, r * .85, 1, _col); }
      if (s.burning && nf < 200) {
        const h = (.35 + s.heat * 1.05) * s.s * (s.shut && !s.open ? .55 : 1);
        put(flames, nf++, _a.set(s.x - h * .12, s.y - .28, s.z), IQ, h * 1.1, h * 1.15, h);
        if (s.heat > .3) put(flames, nf++, _a.set(s.x + .26 * s.s, s.y - .34, s.z + .12), IQ, h * .72, h * .7, h * .7);
        if (s.heat > .65) put(flames, nf++, _a.set(s.x - .34 * s.s, s.y - .3, s.z + .06), IQ, h * .6, h * .66, h * .6);
        if (halos && nh < 80) put(halos, nh++, _a.set(s.x, s.y + .2, s.z + .15), IQ, h, h, 1);
        fxs += s.x; fys += s.y; fn++;
      }
      if (s.shut) { const sx = s.x, sy = s.y + .3; if (!s.open) put(shutterM, sh, _a.set(sx + (s.hp < 1 ? Math.sin(t * 60) * .04 : 0), sy, .1), IQ, 1, 1, 1, '#3a9a72'); else put(shutterM, sh, _a.set(sx, sy, -.06), IQ, 1.75, 1, .5, '#3a9a72'); sh++; }
    }
    for (const e of this.embers || []) { const h = .5 + .12 * Math.sin(t * 20); put(flames, nf++, e.p, IQ, h, h, h); if (halos) put(halos, nh++, e.p, IQ, .5, .5, 1); if (Math.random() < dt * 9) puff(e.p.x, e.p.y, e.p.z - .1, 0x8a8090, .12, .6, .3); }
    done(flames, nf); done(chars, nc); if (halos) done(halos, nh); done(shutterM, sh);
    for (const b of st.barrels) { const s = st.spots[b.spot]; if (s.gone > 0) continue; const g = s.glow || 0, k = 1 + g * .18 + (g > .5 ? Math.sin(t * 30) * .05 * g : 0); put(barrelM, br++, _a.set(b.x + (g > .7 ? Math.sin(t * 47) * .04 : 0), b.y, b.z), IQ, k, k, k, _col.set(b.c).lerp(_col2.set('#ffee80'), g * (.6 + .4 * Math.sin(t * 14)))); } done(barrelM, br);
    if (!LITE) { fireLight.intensity = fn ? Math.min(9, 2 + fn) * (1 + .15 * Math.sin(t * 17)) : 0; if (fn) fireLight.position.set(fxs / fn, fys / fn + .5, 2.2); }
    puffStep(dt, st.S.wind || 0); drops.update(dt, 0);
    blades.rotation.z = -t * 1.3; if (heli.visible) { const u = (t * .09) % 1; heli.position.set(-24 + u * 48, this.camY + 4.2 + Math.sin(t * 2) * .2, -3); if (this.state === 'won') heli.position.set(5.2 + Math.sin(t) * .5, this.camY + 1.9, 2); rotor.rotation.y = t * 25; }
    tramp.userData.b = Math.max(0, (tramp.userData.b || 0) - dt * 2.5); tramp.scale.y = 1 - Math.sin(tramp.userData.b * Math.PI) * .25; if (this.state !== 'won') crew.position.y = 0;
    // water and where it will land
    let nw = 0, nm = 0;
    if (this.state === 'play' || this.state === 'won') for (const P of this.P) {
      if (!P.has) continue; const w = P.w, rad = lerp(.82, 1.95, w);
      if (this.state === 'play') { const k = rad * (P.spraying ? .7 + Math.sin(t * 14) * .03 : .62); _a.copy(P.hit); _a.z += .1; put(markers, nm++, _a, camera.quaternion, k, k, k, P.mark); put(markers, nm++, _a, camera.quaternion, .09, .09, .09, P.mark); }
      if (!P.spraying) continue;
      const strands = w < .25 ? 1 : w < .6 ? 3 : 5, N = strands === 1 ? 26 : strands === 3 ? 18 : 13, flow = (t * (strands === 1 ? 3.2 : 2.4)) % 1;
      for (let q = 0; q < strands; q++) {
        const ang = q === 0 ? 0 : (q - 1) / (strands - 1) * TAU + t * 1.7, sx = q ? Math.cos(ang) * rad * .72 * w : 0, sy = q ? Math.sin(ang) * rad * .55 * w : 0;
        for (let i = 0; i < N && nw < 320; i++) {
          const u0 = Math.max(0, (i + (flow + q * .37) % 1 - .5) / N), u1 = Math.min(1, u0 + (strands === 1 ? 1.12 : .62) / N); if (u1 <= u0) continue;
          this.arcAt(P, P.T * u0, _a); this.arcAt(P, P.T * u1, _b); _a.x += sx * u0 * u0; _a.y += sy * u0 * u0; _b.x += sx * u1 * u1; _b.y += sy * u1 * u1;
          _c.copy(_b).sub(_a); const len = _c.length(); if (len < 1e-3) continue; _q.setFromUnitVectors(_d.set(0, 0, 1), _c.divideScalar(len)); _a.addScaledVector(_c, len / 2);
          const u = (u0 + u1) / 2, r = strands === 1 ? lerp(.045, .17, u) * (i % 3 ? 1 : 1.25) : lerp(.035, .11, u) * (1 + .3 * Math.sin(i * 2.4 + q)), white = (i + q) % (strands === 1 ? 5 : 3) === 0;
          put(water, nw++, _a, _q, r, r, len, white ? '#ffffff' : P.col);
        }
      }
    }
    done(water, nw); done(markers, nm);
    if (preview) { /* a taste of the stage behind the menu */ for (let k = 0, m = 0; k < st.spots.length && m < 4; k += 7, m++) { const s = st.spots[k]; put(flames, m, _a.set(s.x, s.y - .25, s.z), IQ, .8, .8 + .1 * Math.sin(t * 5 + k), .8); } done(flames, Math.min(4, Math.ceil(st.spots.length / 7))); }
  },

  win() {
    this.state = 'won'; this.won = true; this.winT = 0; const d = this.damage; this.stars = d < .04 && !this.scares ? 3 : d < .3 && this.scares <= 2 ? 2 : 1;
    this.bonus = Math.round((1 - d) * 20) * 50; this.score += this.bonus; const prev = starsGet()[this.st.i]; starsSet(this.st.i, this.stars); this.best = this.stars > prev; whoop(.3); sfx.cheer(); chime([523, 659, 784, 1047], .14); this.embers.length = 0;
    for (const s of this.st.spots) s.burning = false; for (const p of this.P) p.press = 1;
  },
  lose() { this.state = 'lost'; this.won = false; this.winT = 0; this.stars = 0; this.best = false; sfx.miss(); chime([392, 330, 262], .22); },

  // ---------- words and boxes ----------
  cards() { const { W, H } = view, cw = Math.min(W * .27, H * .5), ch = H * .25, gx = cw * .08, gy = H * .085; return STAGES.map((_, i) => ({ x: W / 2 - cw * 1.5 - gx + (i % 3) * (cw + gx), y: H * .25 + (i / 3 | 0) * (ch + gy), w: cw, h: ch })); },
  cardAt(x, y) { const C = this.cards(); for (let i = 0; i < 6; i++) { const c = C[i]; if (x > c.x && x < c.x + c.w && y > c.y && y < c.y + c.h) return i; } return -1; },
  draw2d(t) {
    const { W, H } = view; if (!this.st) return; const S = this.st.S;
    if (this.state === 'select') {
      plate(W / 2 - H * .34, H * .035, H * .68, H * .15, H * .04, .66); text('Fire Crew', W / 2, H * .09, H * .075, '#ffd84a'); text('Pick a call-out', W / 2, H * .155, H * .03, '#dfe6ff', 'center', 600);
      const stars = starsGet();
      this.cards().forEach((c, i) => { const s = STAGES[i], on = i === this.sel, e = on ? H * .012 : 0; ctx.fillStyle = on ? '#ffd84a' : 'rgba(11,14,36,.55)'; rrect(c.x - e - 4, c.y - e - 4, c.w + e * 2 + 8, c.h + e * 2 + 8, H * .032); ctx.fill(); ctx.fillStyle = s.c; rrect(c.x - e, c.y - e, c.w + e * 2, c.h + e * 2, H * .028); ctx.fill(); ctx.fillStyle = 'rgba(11,14,36,.62)'; rrect(c.x - e, c.y + c.h * .46, c.w + e * 2, c.h * .54 + e, H * .024); ctx.fill();
        text(String(i + 1), c.x + c.w * .1, c.y + c.h * .23, H * .07, '#fff'); text(s.time, c.x + c.w * .93, c.y + c.h * .2, H * .027, '#fff', 'right', 700); fit(s.name, c.x + c.w / 2, c.y + c.h * .62, H * .038, c.w * .92, '#fff');
        for (let k = 0; k < 3; k++) star(c.x + c.w / 2 + (k - 1) * H * .06, c.y + c.h * .83, H * .023, k < stars[i] ? '#ffd84a' : 'rgba(255,255,255,.22)'); });
      const y = H * .935; plate(W / 2 - H * .36, y - H * .038, H * .72, H * .076, H * .038, .66); if (inp.touch) text('Tap a call-out', W / 2, y, H * .038, '#fff'); else { keycap('A', 'Go!', W / 2 - H * .03, y, H * .034, { align: 'right' }); keycap('B', 'Menu', W / 2 + H * .05, y, H * .034, { align: 'left', key: '#3c4a86' }); }
      if (!inp.touch) pointer('#ff6a40'); return;
    }
    if (this.state === 'over') return this.drawOver(W, H);
    // call-out, building health, people
    const u = H * .03; plate(u * .6, u * .6, H * .38, H * .115, H * .025, .6); fit(S.name, u * 1.3, H * .055, H * .036, H * .34, '#fff', 800, 'left'); text('Call ' + Math.min(this.wave, WAVES[this.st.i].length) + ' of ' + WAVES[this.st.i].length, u * 1.3, H * .1, H * .028, '#ffd84a', 'left', 700);
    const bw = H * .34, bx = W - bw - u * .6, hp = clamp(1 - this.damage, 0, 1); plate(bx, u * .6, bw, H * .115, H * .025, .6); text('Building', bx + u * .7, H * .055, H * .032, '#fff', 'left', 700); ctx.fillStyle = 'rgba(255,255,255,.18)'; rrect(bx + u * .7, H * .083, bw - u * 1.4, H * .028, H * .014); ctx.fill(); ctx.fillStyle = hp > .6 ? '#7ef0a4' : hp > .3 ? '#ffd84a' : '#ff5a4a'; rrect(bx + u * .7, H * .083, Math.max(H * .028, (bw - u * 1.4) * hp), H * .028, H * .014); ctx.fill();
    text(String(this.score), W / 2, H * .055, H * .055, '#fff', 'center', 800, H * .012);
    if (this.people) text('Saved ' + this.saved + ' / ' + this.people, W - u * 1.3, H * .175, H * .034, '#fff', 'right', 800, H * .009);
    if (this.state === 'play') for (const f of folks) if (f.st === 'wait') { _a.copy(f.g.position); _a.y += f.pet ? 1.35 : 2; const q = toScreen(_a, camera), z = H * .034, y = q.y + Math.sin(t * 5 + f.ph) * H * .005; if (y < H * .2) continue; ctx.fillStyle = '#fff'; rrect(q.x - z * 1.7, y - z * .8, z * 3.4, z * 1.6, z * .8); ctx.fill(); ctx.beginPath(); ctx.moveTo(q.x - z * .4, y + z * .6); ctx.lineTo(q.x, y + z * 1.25); ctx.lineTo(q.x + z * .4, y + z * .6); ctx.fill(); text(f.pet === 1 ? 'Meow!' : f.pet ? 'Baa!' : 'Help!', q.x, y + z * .04, z, '#d8281c'); }
    // pressure, one small tank per player, between the hoses and the edge
    const n = this.P.length; this.P.forEach((p, i) => { const x = W / 2 + (n === 1 ? H * .46 : (i - (n - 1) / 2) * H * .3 - H * .02), y = H * .945, w = H * .17; plate(x - w / 2 - H * .012, y - H * .038, w + H * .024, H * .072, H * .02, .6); text((n > 1 ? 'P' + (p.n + 1) + ' ' : '') + (p.raw > .5 ? 'SPRAY' : 'JET'), x, y - H * .014, H * .026, PCOLORS[p.n]); ctx.fillStyle = 'rgba(255,255,255,.2)'; rrect(x - w / 2, y + H * .008, w, H * .018, H * .009); ctx.fill(); ctx.fillStyle = p.press < .3 ? '#ffb040' : '#5ac8ff'; rrect(x - w / 2, y + H * .008, Math.max(H * .018, w * p.press), H * .018, H * .009); ctx.fill(); });
    // one prompt at a time
    let tip = '';
    if (this.state === 'play') {
      if (this.t < 3.2) tip = inp.touch ? ['Aim at the fire, hold Water', 'Free the people: they jump!', 'Cool the barrels with Wide', 'Up we go on the ladder!', 'Spray the flying embers', 'All the way to the top!'][this.st.i] : S.hint; else if (this.st.i === 0 && this.sprayed < .8) tip = inp.touch ? 'Drag to aim, hold Water' : inp.mode === 'mouse' ? 'Aim with the mouse, hold the button' : 'Point at the fire and hold A';
      else if (this.hintW > 0 && this.twisted < 1) tip = inp.touch ? 'A row of fires: hold Wide!' : inp.mode === 'mouse' ? 'A row of fires: right button = wide' : 'A row of fires: twist your wrist!';
      else if (this.P.some(p => p.press < .15)) tip = 'Let go for a moment to build pressure';
      else if (this.damage > .7) tip = 'Hurry, the building needs you!';
    }
    if (tip) { ctx.font = `800 ${H * .042}px 'Baloo 2', system-ui, sans-serif`; const w = ctx.measureText(tip).width + H * .07, y = H * .175; plate(W / 2 - w / 2, y - H * .037, w, H * .074, H * .037, .72); text(tip, W / 2, y + H * .003, H * .042, '#fff'); }
    if (this.state === 'won') text(this.st.i === 5 ? 'THE TOWN IS SAFE!' : 'FIRE OUT!', W / 2, H * .34, H * (.1 + .012 * Math.sin(t * 8)), '#ffd84a', 'center', 800, H * .022);
    if (this.state === 'lost') text('Fall back, crew!', W / 2, H * .34, H * .085, '#fff', 'center', 800, H * .02);
    if (this.state === 'play' && this.embers.length) for (const e of this.embers) { const q = toScreen(e.p, camera); ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = H * .005; ctx.beginPath(); ctx.arc(q.x, q.y, H * .025, 0, 7); ctx.stroke(); }
  },
  drawOver(W, H) {
    const k = clamp(this.t / .35, 0, 1), w = Math.min(W * .8, H * 1.15), h = H * .72, x = (W - w) / 2, y = H * .13 + (1 - k) * H * .1, won = this.won; ctx.save(); ctx.globalAlpha = k;
    plate(x, y, w, h, H * .045, .88); fit(won ? (this.st.i === 5 ? 'Champion Fire Crew!' : 'Fire out!') : 'Good try, crew!', W / 2, y + H * .09, H * .085, w * .9, won ? '#ffd84a' : '#fff');
    for (let i = 0; i < 3; i++) star(W / 2 + (i - 1) * H * .15, y + H * .215 - (i === 1 ? H * .02 : 0), H * .06 * (i < this.stars ? clamp((this.t - .3 - i * .25) * 4, .7, 1) : 1), i < this.stars && this.t > .3 + i * .25 ? '#ffd84a' : 'rgba(255,255,255,.18)');
    const L = won ? [this.score + ' points', 'Fires out ' + this.out + '   Saved ' + this.saved + ' / ' + this.people, 'Building ' + Math.round((1 - this.damage) * 100) + '%   Best sweep x' + Math.max(1, this.comboMax)] : ['The fire got too big this time.', 'Twist to a wide spray to stop it spreading.', 'Fires out ' + this.out];
    L.forEach((s, i) => fit(s, W / 2, y + H * (.33 + i * .068), H * (i ? .04 : .052), w * .9, i ? '#c9d5f5' : '#fff', i ? 600 : 800));
    const by = y + h - H * .085, label = won && this.st.i < 5 ? 'Next call-out' : won ? 'Play again' : 'Try again';
    if (inp.touch) keycap('', 'Tap: ' + label, W / 2, by, H * .042, { fill: '#ffd84a', col: '#0b0e24' }); else { keycap('A', label, W / 2 - H * .02, by, H * .04, { align: 'right' }); keycap('B', 'Call-outs', W / 2 + H * .05, by, H * .04, { align: 'left', key: '#3c4a86' }); }
    ctx.restore();
  }
};
const _col2 = new THREE.Color();
function star(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); ctx.fill(); }
function tone_(f, d) { if (!AC || AC.state !== 'running') return; const o = AC.createOscillator(), g = AC.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.18, AC.currentTime); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + d); o.connect(g).connect(master); o.start(); o.stop(AC.currentTime + d); }
function chime(F, gap = .09) { if (!AC || AC.state !== 'running') return; F.forEach((f, i) => { const o = AC.createOscillator(), g = AC.createGain(), at = AC.currentTime + i * gap; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.16, at + .02); g.gain.exponentialRampToValueAtTime(.001, at + .45); o.connect(g).connect(master); o.start(at); o.stop(at + .5); }); }
let lastHit = 0;
function noiseHit() { if (!snd.on || AC.currentTime - lastHit < .15) return; lastHit = AC.currentTime; const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = snd.hissB; g.gain.setValueAtTime(.35, lastHit); g.gain.exponentialRampToValueAtTime(.001, lastHit + .45); s.playbackRate.value = 1.3; s.connect(g).connect(master); s.start(); s.stop(lastHit + .5); }
function toastPop(s) { pop(view.W / 2, view.H * .28, s, '#7ef0a4', view.H * .05); }
glow(Game, { strength: .22, radius: .4, threshold: .97, vignette: .22, sat: 1.08, contrast: 1.04 });
