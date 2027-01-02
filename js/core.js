// Core: renderer, HUD overlay, audio, phone/mouse input, networking, swing detection, main loop.
import * as THREE from 'three';
import { installToon } from './toon.js?v=44';
import { LEVELS, pacer, deco, cursors, textCache } from './perf.js?v=44';
import * as report from './report.js?v=44';
export { THREE };
import { hudBox, countdown, results, resultsUp, toastOn, pointer, pop, clearPops, updatePops, drawPops, toast, drawToast, drawRoster, drawIntro, introGL, aName, keycap, plate, fit } from './ui.js?v=44';
export { hudBox, countdown, results, pointer, pop, toast, keycap, plate, fit };      // the shared screens live in ui.js

export const PREFIX = 'swing-tv-v1-';
export const D2R = Math.PI / 180;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[(Math.random() * a.length) | 0];
export const wrap180 = d => ((d + 540) % 360) - 180;
export const angDiff = (a, b) => Math.abs(((a - b + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
export const store = {
  get(k) { try { return +localStorage.getItem('swing-' + k) || 0; } catch (_) { return 0; } },
  set(k, v) { try { localStorage.setItem('swing-' + k, v); } catch (_) {} }
};

// ---------- canvases ----------
const glCanvas = document.getElementById('gl');
const hud = document.getElementById('hud');
export const ctx = hud.getContext('2d');
export const view = { W: innerWidth, H: innerHeight, DPR: 1 };
export const quality = { high: true, avg: 16, scale: 1 };   // adaptive quality (see trackQuality)
// ---------- graphics: full, or light (quality.lite: cartoon, cheap, for TVs). Decided once, before anything is loaded ----------
export const isTV = /TV|BRAVIA|\bAFT|Tizen|Web0S|webOS|HbbTV|CrKey|Roku|Large Screen/i.test(navigator.userAgent);
const asked = (/[?&]look=(light|full)\b/.exec(location.search) || [])[1];
let saved = null; try { saved = localStorage.getItem('swing-look'); } catch (_) {}
quality.look = asked || (saved === 'light' || saved === 'full' ? saved : 'auto');
quality.lite = quality.look === 'auto' ? isTV : quality.look === 'light';
if (quality.lite) { quality.high = false; quality.min = true; }
export const lookLabel = () => 'Graphics: ' + { auto: 'Auto (' + (quality.lite ? 'light' : 'full') + ')', light: 'Light', full: 'Full' }[quality.look];
export const nextLook = () => setLook({ auto: 'light', light: 'full', full: 'auto' }[quality.look]);      // Auto → Light → Full → Auto
// Saved, then the page reloads to apply it. The room code and the open game are kept, so the phones find their way back by themselves.
let looking = false;
export function setLook(v) {
  if (looking || !/^(auto|light|full)$/.test(v)) return; looking = true;
  try { localStorage.setItem('swing-look', v); } catch (_) {}
  try { if (code) sessionStorage.setItem('swing-back', JSON.stringify({ code, game: cur && cur.id, at: Date.now() })); } catch (_) {}
  toast('Changing the graphics…'); setTimeout(() => { try { if (peer) peer.destroy(); } catch (_) {} setTimeout(reloadLook, 350); }, 250);      // let go of the code first, so it can be claimed again
}
function reloadLook() {
  const u = new URL(location.href); if (u.searchParams.has('look')) { u.searchParams.delete('look'); location.replace(u.href); } else location.reload();
}
// light mode asks for an opaque, plain context itself (three.js always asks for an alpha channel, which the TV then has to blend)
const liteGL = quality.lite ? glCanvas.getContext('webgl2', { alpha: false, antialias: false, stencil: false, depth: true, powerPreference: 'high-performance' }) : null;
export const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: !quality.lite, powerPreference: 'high-performance', ...(liteGL ? { context: liteGL } : {}) });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = !quality.lite;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
if (quality.lite) { renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.autoUpdate = false; installToon(renderer); }

let cur = null;           // current game/scene object
let level = LEVELS[1];
const pace = quality.lite ? pacer(l => { level = l; quality.scale = l.res; resize(); deco(cur && cur.scene, cur && cur.id, l.deco); }) : null;
const dots = quality.lite ? cursors() : null, words = quality.lite ? textCache(ctx) : null;
if (quality.lite) { document.body.classList.add('lite'); try { Object.defineProperty(ctx, 'shadowBlur', { get: () => 0, set: () => {} }); } catch (_) {} }      // canvas blur is far too slow on a TV
// games that draw their own sight in the HUD: it has to follow the hand, so their HUD is redrawn every frame
const AIMS = /^(sniper|archery|darts|whip|wizard|solder)$/;
let hudAt = 0, hudDt = 0, hudKey = '', lobbyWiped = false;
export const games = {};  // filled by main.js
function fitCamera(g) { if (g && g.camera) { g.camera.aspect = view.W / view.H; g.camera.updateProjectionMatrix(); } }
const glDPR = () => (quality.min ? 1 : Math.min(window.devicePixelRatio || 1, quality.high ? 1.75 : 1)) * quality.scale;
// light mode: the games that are slow just from filling the screen draw the 3D at a lower resolution (the words stay sharp)
const LITE_RES = { chef: .65, archery: .8, bend: .75, racer: .85, fishing: .85, wood: .75, keeper: .9, paper: .8, spark: .8 };
function resize() {
  view.DPR = glDPR(); view.HD = quality.min ? .85 : Math.min(window.devicePixelRatio || 1, quality.high ? 1.75 : 1.25);   // HD: the words stay sharp when the 3D picture drops resolution
  [view.W, view.H] = view.fixed || [innerWidth, innerHeight];      // `fixed` is set when playing on the phone itself
  if (quality.lite) {          // 3D: 960x540 worth of pixels × the pacing level (640x360 … 1280x720) · HUD: never more than 960x540
    const area = Math.max(1, view.W * view.H), c5 = Math.sqrt(518400 / area), c7 = Math.sqrt(921600 / area);
    view.DPR = Math.min(1, c5 * quality.scale, c7 * (LITE_RES[cur && cur.id] || 1)); view.HD = Math.min(window.devicePixelRatio || 1, c5);
  }
  renderer.setPixelRatio(view.DPR);
  renderer.setSize(view.W, view.H, false);
  hud.width = view.W * view.HD; hud.height = view.H * view.HD;
  ctx.setTransform(view.HD, 0, 0, view.HD, 0, 0);
  fitCamera(cur);
  if (cur && cur.resize) cur.resize();
}
addEventListener('resize', resize); resize();

// Every game can describe how to hold the phone (g.howto). It's shown first; pressing A calibrates to the pose
// you're holding (recentres, then g.begin()) and starts the game.
let intro = null;
export const inIntro = () => !!intro;
export function go(g, ...args) {
  if (cur && cur.exit) cur.exit();
  fx.reset(); fadeIn = held ? 0 : 1; introK = g.howto ? 1 : 0; sw.on = false; rest = 0; Q.wait = 6; Q.n = 0; Q.skip = 10;
  cur = g; clearPops(); report.game(g.id); hudAt = 0;
  if (pace) { level = pace.start(g.id); quality.scale = level.res; deco(null); resize(); }
  fitCamera(g);
  if (quality.min) lighten(g.scene);
  if (g.resize) g.resize();
  g.enter(...args);
  intro = g.howto ? { t: 0 } : null;
  for (const p of players) { p.scene = ''; p.send({ t: 'hint', pad: g.pad || '', text: hintFor(p, g) }); padUI(p.n, g.padUI || null); }
  sfx.blip();
}
const hintFor = (p, g) => g.howto ? g.howto.phone : g.id === 'menu' ? (p.n ? 'Player ' + (p.n + 1) + ': Player 1 picks the game' : 'Point at a game and press A') : '';
// The game list on the phones while the TV is in the menu (set by main.js: list() → the message, open(id))
let picker = null; export const setPicker = p => { picker = p; };
// The phone shows its own big Start page while the how-to is up, and Play again / Menu on the result screen. Automatic for every game.
function tellScene() {
  const s = intro ? 'intro' : cur.id === 'menu' ? 'menu' : resultsUp() ? 'over' : 'play'; if (s === 'over' && lastScene !== s) guard = performance.now() + 500; lastScene = s;
  for (const p of players) if (p.mode === 'phone' && p.id && p.scene !== s) { p.scene = s; const h = cur.howto || {}; p.send({ t: 'scene', s, title: h.title || '', color: h.color || '#ffd84a', text: h.phone || '', hold: h.pose === 'yoke' || h.pose === 'wheel' ? 'wide' : '' }); if (s === 'menu' && picker && !inp.touch) p.send(picker.list()); }
}
let lastScene = '', guard = 0, rest = 0;
function startFromIntro() {
  // poses that point at the screen also recentre up/down; held-differently poses (club, paddle) only recentre heading
  const pointing = !['club', 'paddle'].includes(cur.howto.pose);
  intro = null; recenter(pointing);
  for (const p of players) if (p.n && p.active) p.recenter(pointing);   // everyone recentres on their own pose
  if (cur.begin) cur.begin();
  for (const p of players) p.send({ t: 'hint', pad: cur.pad || '', text: cur.howto.phone });
}
// ---- opening a game behind the loading picture (see open() in registry.js) ----
// While held, the game isn't updated or drawn. prepare() compiles its shaders, uploads its textures and draws it once, so nothing hitches when it appears.
let held = false; export function hold(v) { held = v; Q.skip = 10; if (pace) pace.pause(); if (!v && pace && cur) deco(cur.scene, cur.id, level.deco); }
const wait = ms => new Promise(r => setTimeout(r, ms)), rtHalf = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
const texturesOf = root => { const T = new Set(), add = v => { if (v && v.isTexture && !v.isRenderTargetTexture) T.add(v); }; root.traverse(o => { if (o.material) for (const m of [].concat(o.material)) { for (const k in m) add(m[k]); if (m.uniforms) for (const k in m.uniforms) add(m.uniforms[k] && m.uniforms[k].value); } }); return T; };
async function compile(g) {
  const t0 = performance.now(), old = renderer.getRenderTarget(), limit = p => Promise.race([p, wait(5000)]);
  if (g.render && quality.high) { renderer.setRenderTarget(rtHalf); const p = renderer.compileAsync(g.scene, g.camera); renderer.setRenderTarget(old); await limit(p); }      // with post-processing the scene is drawn into a texture, which needs its own shader variants
  else await limit(renderer.compileAsync(g.scene, g.camera));
  return performance.now() - t0;
}
export async function prepare(g) {
  if (!g.scene || !g.camera) return; if (g.prepare) await g.prepare(); fitCamera(g); await compile(g); let n = 0;
  for (const t of texturesOf(g.scene)) { const im = t.image; if (!im || im.complete === false) continue; try { renderer.initTexture(t); } catch (_) {} if (++n % 4 === 0) await wait(0); }
  try { renderWithKick(g, 0, performance.now()); if (g.howto) introGL(g, 0, 1); } catch (e) { console.error(e); }
  freeOld(g);
}
// An evening of many games: only the last few keep their textures and models on the graphics card. The rest upload again when reopened.
const recentG = []; function freeOld(g) {
  const i = recentG.indexOf(g); if (i >= 0) recentG.splice(i, 1); recentG.push(g);
  while (recentG.length > (inp.touch || quality.min ? 2 : 4)) { const o = recentG.shift(); if (o === cur || !o.scene || o.keep) continue; try { if (o.release) o.release(); for (const t of texturesOf(o.scene)) t.dispose(); o.scene.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); if (m.material) [].concat(m.material).forEach(x => x.dispose()); }); } catch (_) {} }
}
// The browser can take the graphics away (sleep, driver reset). Three.js rebuilds almost everything by itself; baked reflections are redone here.
const lostFns = []; export const onContextRestored = f => lostFns.push(f);
glCanvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lostGL = true; }); glCanvas.addEventListener('webglcontextrestored', () => { lostGL = false; for (const f of lostFns) try { f(); } catch (_) {} if (quality.min) renderer.shadowMap.enabled = false; toast('Graphics restarted'); });
let lostGL = false;
// ---- the phone as a second screen ----
// game.padUI (or padUI(n, spec) at any time) describes the phone's page: { title, buttons: [{ k: 'a', label: 'Throttle', color: '#7ef0a4', size: 3 }], stick: true, screen: .5, layout: 'wide', module: 'games/ghost-pad.js' }
//   buttons k: a b c v (b is Back and is always added) · screen: share of the page given to a canvas · layout 'wide' = made for holding the phone sideways · module: code that runs on the phone and draws on that canvas itself
// padDraw(n, ops): draws on that canvas. Coordinates 0..1000 across, y in the same unit. ops: ['clear', col] ['rect', x, y, w, h, col, radius] ['circle', x, y, r, col, lineWidth?] ['line', x1, y1, x2, y2, col, w] ['text', s, x, y, size, col, align] ['poly', [x, y, …], col, lineWidth?]
// padMsg(n, data): anything you like, for a phone module.  Touches on the canvas arrive as game.onPadTouch(n, { x, y, d }) with d: 1 down, 2 move, 0 up; messages from a module as game.onPadMsg(n, data).
// padSound(n, { f, d, type, vol, f2 }): a short sound from the phone's own speaker.
export function padUI(n, spec) { const p = players[n]; if (!spec && !p.ui) return; p.ui = spec; p.send({ t: 'ui', ui: spec }); }
export function padDraw(n, ops) { players[n].send({ t: 'draw', ops }); }
export function padMsg(n, data) { players[n].send({ t: 'mod', data }); }
export function padSound(n, o) { if (!n && inp.touch) { tone(o.f, o.d || .1, { vol: o.vol || .3, type: o.type, f2: o.f2 }); return; } players[n].send({ t: 'snd', o }); }
export function replayIntro() { if (cur && cur.howto) intro = { t: 0 }; }
export const current = () => cur;

// ---------- HUD helpers ----------
// the same screens are used when playing on a phone alone, so controller words become touch words
const WORDS = [[/Hold A to draw the bow/, 'Hold Draw to pull the bow'], [/^A$/, ''], [/^A = pass.*$/, 'Pass · swipe to shoot'], [/^A = tackle$/, 'Pass = tackle'], [/^Gloves follow your phone.*$/, 'Gloves follow your finger · Catch as it arrives'], [/^Load an audio file on the TV first$/, 'Tap to pick from this phone'], [/^Want a co-op partner.*$/, ''], [/Gentle flick = small number · Hard flick/, 'Slow swipe = small number · Fast swipe'], [/Point( at \w+ \w+)?( and|:)? (and )?press A/i, 'Tap to choose'], [/point and press A|point and click/i, 'tap one'], [/Pick a flight and click/, 'Tap a flight'], [/^A · play again\s+B · menu$/, 'Tap to play again'], [/^Power · next flight.*$/, 'Tap for the next flight'], [/^Mouse = yoke.*$/, 'Turn the phone like a wheel to fly'], [/^Mouse: hold the button.*$/, 'Hold Swing to build power, let go to hit'], [/Hold A to draw/, 'Hold Draw'], [/Hold A to zoom in/, 'Hold Scope to zoom in'], [/Hold A to reel/, 'Hold Reel'], [/Tip the rod up, then flick it forward to cast/, 'Swipe down fast to cast'], [/Flick the rod up \(or press A\)/i, 'Press Reel'], [/Flick up \(or press A\)/, 'Press Reel'], [/Aim… flick when/, 'Aim… press Throw when'], [/^Now! Flick!$/, 'Now! Throw!'], [/Aim with the circle, flick your wrist to crack/, 'Tap things to crack the whip'], [/Hold A while you draw/, 'Draw a bigger shape'], [/Hold A/g, 'Hold the button'], [/hold A/g, 'hold the button'], [/press A/gi, 'tap'], [/Flick/g, 'Swipe'], [/flick/g, 'swipe'], [/ · B goes back.*$|  ·  B goes back.*$/, '']], said = new Map();
function touchWords(s) { let r = said.get(s); if (r == null) { r = s; for (const [a, b] of WORDS) r = r.replace(a, b); if (said.size > 800) said.clear(); said.set(s, r); } return r; }
export function text(s, x, y, size, color = '#fff', align = 'center', weight = 800, stroke = 0, strokeColor = 'rgba(10,8,30,.85)') {
  if (inp.touch) s = touchWords(String(s));
  ctx.font = `${weight} ${size}px 'Baloo 2', system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (stroke && words && words(s, x, y, size, color, align, weight, stroke, strokeColor, view.HD)) return;
  if (stroke) { ctx.lineWidth = stroke; ctx.strokeStyle = strokeColor; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
export function rrect(x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
  r = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
// project a world position to screen px
const _v = new THREE.Vector3();
export function toScreen(pos, camera) {
  _v.copy(pos).project(camera);
  return { x: (_v.x + 1) / 2 * view.W, y: (1 - _v.y) / 2 * view.H, behind: _v.z > 1 };
}

// ---------- 3D particles (instanced) ----------
export class Particles {
  constructor(scene, max = 600, additive = false) {
    if (quality.lite) max = Math.ceil(max * .35);
    this.max = max; this.p = [];
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: additive, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: !additive });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.count = 0;
    this.mesh.setColorAt(0, new THREE.Color());
    scene.add(this.mesh);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.s = new THREE.Vector3(); this.c = new THREE.Color();
  }
  spawn(pos, n, colors, speed = 4, size = .06, gravity = -9, life = 1) {
    if (quality.lite) n = Math.ceil(n * .5);
    for (let i = 0; i < n; i++) {
      if (this.p.length >= this.max) this.p.shift();
      const d = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(speed * rand(.3, 1));
      this.p.push({ x: pos.x, y: pos.y, z: pos.z, vx: d.x, vy: d.y + speed * .3, vz: d.z, life: life * rand(.5, 1), max: life, s: size * rand(.5, 1.3), g: gravity,
        rx: rand(0, 6), ry: rand(0, 6), vr: rand(-12, 12), col: new THREE.Color(pick(colors)) });
    }
  }
  clear() { this.p.length = 0; this.mesh.count = 0; }
  update(dt, floor = -1e9) {
    const P = this.p;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.life -= dt; p.rx += p.vr * dt; p.ry += p.vr * dt * .7;
      if (p.y < floor) { p.y = floor; p.vy *= -.3; p.vx *= .6; p.vz *= .6; }
      if (p.life <= 0) P.splice(i, 1);
    }
    for (let i = 0; i < P.length; i++) {
      const p = P[i], k = clamp(p.life / p.max * 2, 0, 1) * p.s;
      this.e.set(p.rx, p.ry, 0); this.q.setFromEuler(this.e); this.s.set(k, k, k);
      this.m.compose(_v.set(p.x, p.y, p.z), this.q, this.s);
      this.mesh.setMatrixAt(i, this.m); this.mesh.setColorAt(i, p.col);
    }
    this.mesh.count = P.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

// canvas → texture helper
export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

// ---------- audio ----------
export let AC = null;
export let master = null;
export function audio() {
  if (!AC) {
    const C = window.AudioContext || window.webkitAudioContext;
    try { AC = quality.lite ? new C({ latencyHint: .06 }) : new C(); } catch (_) { try { AC = new C(); } catch (e) { return null; } }   // lite: a bigger buffer, fewer drop-outs
    const comp = AC.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = .003; comp.release.value = .15;
    master = AC.createGain(); master.gain.value = .9;
    master.connect(comp).connect(AC.destination);
  }
  if (AC.state === 'suspended' || AC.state === 'interrupted') wake();
  return AC;
}
addEventListener('pointerdown', audio); addEventListener('keydown', audio);
function wake() { try { const p = AC.resume(); if (p) p.catch(() => {}); } catch (_) {} }
// watchdog: some TVs stop the audio clock, or interrupt the context, and never say
let lastClock = -1, stuck = 0;
setInterval(() => {
  if (!AC || document.hidden) return;
  if (AC.state === 'running' && AC.currentTime !== lastClock) { stuck = 0; lastClock = AC.currentTime; return; }
  if (++stuck < 2) return;
  wake(); if (stuck === 6) console.warn('audio is stuck: ' + AC.state + ' at ' + AC.currentTime);
}, 1000);
const num = (x, d) => Number.isFinite(x) && x > 0 ? x : d;   // one NaN in an AudioParam can silence the compressor for good
// lite: at most 10 one-shot sounds at once; the quietest, oldest one makes room
let shots = [];
function room(src, vol, until) {
  if (!quality.lite) return;
  shots = shots.filter(q => q.until > AC.currentTime);
  if (shots.length >= 10) { let k = 0; for (let i = 1; i < shots.length; i++) if (shots[i].vol < shots[k].vol) k = i; try { shots[k].src.stop(); } catch (_) {} shots.splice(k, 1); }
  shots.push({ src, vol, until });
}
let noiseBuf = null;
export function getNoise() {
  if (!noiseBuf && AC) {
    noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}
export function noise(dur, o = {}) {
  const a = AC; if (!a || a.state !== 'running') return;
  dur = num(dur, .1); const t = num(o.at, a.currentTime), vol = num(o.vol, .4), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = getNoise(); f.type = o.type || 'bandpass'; f.Q.value = num(o.q, 1);
  f.frequency.setValueAtTime(num(o.f, 1000), t);
  if (num(o.f2, 0)) f.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(f).connect(g).connect(o.out || master); s.start(t, Math.random() * .5); s.stop(t + dur); room(s, vol, t + dur);
}
export function tone(freq, dur, o = {}) {
  const a = AC; if (!a || a.state !== 'running') return;
  dur = num(dur, .1); const t = num(o.at, a.currentTime) + num(o.delay, 0), vol = num(o.vol, .3), s = a.createOscillator(), g = a.createGain();
  s.type = o.type || 'sine'; s.frequency.setValueAtTime(num(freq, 440), t);
  if (num(o.f2, 0)) s.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(g).connect(o.out || master); s.start(t); s.stop(t + dur); room(s, vol, t + dur);
}
export const sfx = {
  swoosh() { noise(.22, { f: 500, f2: 2600, q: 1.5, vol: .3 }); },
  cut() { noise(.09, { f: 4000, type: 'highpass', vol: .5 }); tone(1600, .12, { type: 'triangle', vol: .12, f2: 500 }); },
  bad() { tone(220, .2, { type: 'square', vol: .1, f2: 110 }); },
  miss() { tone(120, .25, { vol: .25, f2: 60 }); },
  clang() { tone(1250, .35, { type: 'square', vol: .08 }); tone(1790, .35, { vol: .15 }); },
  boom() { noise(.8, { f: 300, f2: 40, type: 'lowpass', vol: 1 }); tone(80, .5, { vol: .5, f2: 30 }); },
  pok() { tone(760, .07, { vol: .5, f2: 260 }); noise(.04, { f: 2200, vol: .35 }); },
  bounce() { tone(320, .06, { vol: .22, f2: 140 }); },
  crack() { noise(.04, { f: 5000, type: 'highpass', vol: 1 }); noise(.18, { f: 1400, q: .7, vol: .45 }); },
  glass() { [2700, 3400, 4200, 5100].forEach((f, i) => tone(f, .2 + i * .06, { vol: .09, delay: i * .015 })); noise(.25, { f: 5500, type: 'highpass', vol: .45 }); },
  tin() { tone(900, .25, { type: 'triangle', vol: .25, f2: 600 }); tone(1500, .2, { vol: .1 }); },
  blip() { tone(900, .07, { type: 'square', vol: .05 }); },
  cheer() { noise(1.4, { f: 1100, q: .4, vol: .25 }); },
  buzzer() { tone(150, .45, { type: 'sawtooth', vol: .12 }); },
  beep(hi) { tone(hi ? 1320 : 660, .14, { type: 'square', vol: .07 }); }
};

// ---------- input ----------
// Each phone is a Player. The phone streams its full orientation (quaternion) with its own timestamps; the TV keeps a
// short buffer and plays it back a few tens of milliseconds in the past, interpolating between readings by timestamp.
//   p.qRaw : phone orientation in Three.js axes (x right, y up, -z towards the TV), uncalibrated
//   p.q    : same, with the heading recentred so "pointing at the TV" is straight ahead (raw 1:1, used by the swords)
//   p.ayaw / p.apitch / p.sroll : degrees from p.q
//   p.qs / p.qsRaw / p.sayaw / p.sapitch / p.ssroll : adaptively smoothed versions (every other game)
//   p.qAim : p.qs recentred up/down too, so "where you pointed when you recentred" = screen centre
//   p.x / p.y : on-screen pointer
// `inp` is player 1 (it also drives menus and the mouse fallback). `players` holds all four slots.
export const PXDEG = () => (view.W / 2) / 26; // screen px per degree of pointing
export const PCOLORS = ['#ff3a5a', '#3fa9ff', '#7ef0a4', '#ffd84a'];
let lobbyShown = true;
const Q_W2T = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const Q_DEV = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
const _fw = new THREE.Vector3(), _rt = new THREE.Vector3(), _px = new THREE.Quaternion();
const _eu = new THREE.Euler(0, 0, 0, 'YXZ');
function toThree(arr, out) { return out.set(arr[0], arr[1], arr[2], arr[3]).premultiply(Q_W2T).multiply(Q_DEV); }
export function headingOf(q) { _fw.set(0, 0, -1).applyQuaternion(q); return Math.atan2(_fw.x, -_fw.z); }
// One Euro filter: smooths small hand tremor when still, stays responsive when moving fast
class OneEuro {
  constructor(minCut = 1.2, beta = .006, dCut = 1) { Object.assign(this, { minCut, beta, dCut, x: null, dx: 0 }); }
  a(dt, c) { return 1 / (1 + 1 / (2 * Math.PI * c * dt)); }
  f(x, dt) {
    if (this.x == null) { this.x = x; return x; }
    const dx = (x - this.x) / dt; this.dx = lerp(this.dx, dx, this.a(dt, this.dCut));
    this.x = lerp(this.x, x, this.a(dt, this.minCut + this.beta * Math.abs(this.dx)));
    return this.x;
  }
}

class Player {
  constructor(n) {
    Object.assign(this, { n, color: PCOLORS[n], mode: null, conn: null, id: null, viaRelay: false, relayLast: 0, relayPrimary: -1, relayPrimaryLast: 0,
      needCal: true, q: new THREE.Quaternion(), qRaw: new THREE.Quaternion(), qCal: new THREE.Quaternion(),
      qs: new THREE.Quaternion(), qsRaw: new THREE.Quaternion(), qAim: new THREE.Quaternion(), sayaw: 0, sapitch: 0, ssroll: 0, pitch0: 0, angSpeed: 0,
      ayaw: 0, apitch: 0, sroll: 0, jx: 0, jy: 0, rx: 0, ry: 0, x: view.W / 2, y: view.H / 2, speed: 0, a: 0, b: 0, c: 0, v: 0,
      mx: view.W / 2, my: view.H / 2, lastMx: view.W / 2, lastMy: view.H / 2, last: 0, btnTs: 0, scene: '', latency: 0, onRecenter: null, reel: 0 });
    this.sb = { buf: [], offs: [], offMin: 0, jit: 20, lastJit: 0, rt: null, rtLast: 0 };
    this.fx = new OneEuro(1, .005); this.fy = new OneEuro(1, .005);
    this.qPrev = new THREE.Quaternion();
  }
  get active() { return this.mode === 'mouse' || this.mode === 'raw' || this.mode === 'bot' || (this.mode === 'phone' && ((this.conn && this.conn.open) || this.viaRelay)); }
  send(obj) {
    if (this.id) obj.to = this.id;
    const m = JSON.stringify(obj);
    try {
      if (this.conn && this.conn.open) this.conn.send(m);
      else if (this.viaRelay) {                // one broker is enough (the phone listens on all of them)
        const c = (mqs[this.relayPrimary] && mqs[this.relayPrimary].connected) ? mqs[this.relayPrimary] : mqs.find(x => x.connected);
        if (c) c.publish(RELAY_TOPIC + code + '/down', m, { qos: 0 });
      }
    } catch (_) {}
  }
  // Recentre: wherever the phone points now becomes straight ahead and, for pointing poses, the middle of the screen.
  recenter(withPitch = true) {
    if (this.mode === 'mouse' || this.mode === 'bot') {
      this.qCal.identity(); this.pitch0 = 0; this.qsRaw.copy(this.qRaw);
      if (this.onRecenter) this.onRecenter();
      return;
    }
    this.qCal.setFromAxisAngle(new THREE.Vector3(0, 1, 0), headingOf(this.qRaw));
    _fw.set(0, 0, -1).applyQuaternion(this.qRaw);
    const p = Math.asin(clamp(_fw.y, -1, 1)) / D2R;
    if (withPitch && !this.onRecenter && Math.abs(p) < 50) this.pitch0 = p;
    this.qsRaw.copy(this.qRaw);
    if (this.onRecenter) this.onRecenter();
  }
  pushSample(m) {
    const sb = this.sb, recv = performance.now(), off = recv - m.ts;
    sb.offs.push([recv, off]);
    while (sb.offs.length && recv - sb.offs[0][0] > 3000) sb.offs.shift();
    let mn = Infinity; for (const o of sb.offs) if (o[1] < mn) mn = o[1];
    sb.offMin = mn;
    const last = sb.buf[sb.buf.length - 1];
    if (last && m.ts <= last.ts) return;
    sb.buf.push({ ts: m.ts, q: toThree(m.q, new THREE.Quaternion()), s: m.s });
    while (sb.buf.length > 2 && m.ts - sb.buf[1].ts > 1000) sb.buf.shift();
    if (recv - sb.lastJit > 250) {
      sb.lastJit = recv;
      const ex = sb.offs.map(o => o[1] - mn).sort((x, y) => x - y);
      sb.jit = ex[Math.floor(ex.length * .9)] || 0;
    }
  }
  sampleAt(out) {
    const sb = this.sb, B = sb.buf; if (!B.length) return null;
    const delay = clamp(sb.jit + 8, 12, 110);
    this.latency = delay;
    const now = performance.now(), target = now - sb.offMin - delay;
    if (sb.rt == null || Math.abs(target - sb.rt) > 250) sb.rt = target;
    else sb.rt += (now - sb.rtLast) * (1 + clamp((target - sb.rt) / 300, -.1, .1));
    sb.rtLast = now;
    const rt = sb.rt;
    let i = B.length - 1;
    while (i > 0 && B[i].ts > rt) i--;
    const a = B[i], b = B[i + 1];
    let peak = 0;            // at 30 or 20 frames a second a short flick can fall between two frames: keep its speed
    if (pace && level.fps < 60 && sb.prevRt != null) for (let j = i; j >= 0 && B[j].ts > sb.prevRt; j--) peak = Math.max(peak, B[j].s);
    sb.prevRt = rt;
    if (b) { const t = (rt - a.ts) / (b.ts - a.ts); out.slerpQuaternions(a.q, b.q, clamp(t, 0, 1)); return Math.max(peak, lerp(a.s, b.s, clamp(t, 0, 1))); }
    const p = B[i - 1];
    if (p && rt > a.ts) { const t = 1 + Math.min(rt - a.ts, 40) / Math.max(4, a.ts - p.ts); out.slerpQuaternions(p.q, a.q, Math.min(t, 1.6)); }
    else out.copy(a.q);
    return Math.max(peak, a.s);
  }
  setBtn(k, v) {
    if (this[k] === v) return;
    this[k] = v;
    if (!cur || lobbyShown || held) return;
    if (v && k === 'a' && performance.now() < guard) return;       // no skipping the result screen by accident
    if (this.n > 0) {                       // other players: the game decides what their buttons do
      if (!intro) { if (v && cur.pressP) cur.pressP(this.n, k); if (!v && cur.releaseP) cur.releaseP(this.n, k); }
      return;
    }
    if (intro) { if (v && k === 'a') startFromIntro(); else if (v && k === 'b') go(games.menu); return; }
    if (v && cur.press) cur.press(k);
    if (!v && cur.release) cur.release(k);
  }
  onMsg(m) {
    if (m.t === 'report?') { report.runBench(() => this.send({ t: 'report', text: report.text() })); return; }
    if (m.t === 'look?') { this.send({ t: 'look', v: quality.look, lite: quality.lite ? 1 : 0 }); return; }
    if (m.t === 'look') { setLook(m.v); return; }
    if (m.t === 'fps') { report.showFps(!!m.on); return; }
    if (m.t === 'pick') { this.picking = !!m.on; return; }
    if (m.t === 'open') { if (picker) picker.open(String(m.g)); return; }
    if (m.t === 'hello') { this.scene = ''; this.send({ t: 'you', n: this.n + 1, color: this.color }); }      // a reloaded or reconnected phone gets its number and the right page again
    const t0 = performance.now(); this.handle(m); report.T.m += performance.now() - t0; if (m.t === 's') report.T.msgs++;
  }
  handle(m) {
    if (m.t === 's') {
      this.last = performance.now(); const late = m.ts != null && m.ts < this.btnTs - .05;      // a reading that was overtaken by a button message
      if (m.q && m.ts != null) this.pushSample(m);
      if (m.g != null) this.acc = m.g;                                     // how hard the phone is being shaken or jerked (m/s², gravity removed)
      if (m.j) { this.jx = m.j[0]; this.jy = m.j[1]; }
      if (!late) { this.setBtn('a', m.b & 1); this.setBtn('b', (m.b >> 1) & 1); this.setBtn('c', (m.b >> 2) & 1); this.setBtn('v', (m.b >> 3) & 1); }
    } else if (m.t === 'btn') { if (m.ts) this.btnTs = m.ts; this.setBtn(m.k, m.d); }
    else if (m.t === 'bye') { this.last = -1e9; this.viaRelay = false; try { if (this.conn) this.conn.close(); } catch (_) {} this.conn = null; playerLost(this); }
    else if (m.t === 'recenter') { this.recenter(true); toast((this.n ? 'Player ' + (this.n + 1) + ': ' : '') + (this.onRecenter ? 'Recentred' : 'Recentred. This is now the middle')); }
    // instant events detected on the phone from its raw sensors (no smoothing delay)
    else if (m.t === 'hit') { if (cur && !intro && !lobbyShown) { if (cur.onHitP) cur.onHitP(this.n, m.v || 600); else if (!this.n && cur.onHit) cur.onHit(m.v || 600); } }
    else if (m.t === 'pt') { if (cur && !intro && cur.onPadTouch) cur.onPadTouch(this.n, m); }
    else if (m.t === 'mod') { if (cur && cur.onPadMsg) cur.onPadMsg(this.n, m.data); }
    else if (m.t === 'punch') { if (cur && !intro && !lobbyShown && !this.n && cur.onPunch) cur.onPunch(m); }
  }
  update(dt) {
    const k = PXDEG(), { W, H } = view;
    if (this.mode === 'raw') {
      this.q.copy(this.qCal).multiply(this.qRaw);
      _fw.set(0, 0, -1).applyQuaternion(this.q); _rt.set(1, 0, 0).applyQuaternion(this.q);
      this.ayaw = Math.atan2(_fw.x, -_fw.z) / D2R; this.apitch = Math.asin(clamp(_fw.y, -1, 1)) / D2R; this.sroll = Math.asin(clamp(-_rt.y, -1, 1)) / D2R;
    } else if (this.mode === 'phone') {
      const sp = this.sampleAt(this.qRaw);
      if (sp == null) return;
      this.speed = sp;
      if (this.needCal) { this.recenter(); this.needCal = false; }
      this.q.copy(this.qCal).multiply(this.qRaw);
      _fw.set(0, 0, -1).applyQuaternion(this.q); _rt.set(1, 0, 0).applyQuaternion(this.q);
      this.ayaw = Math.atan2(_fw.x, -_fw.z) / D2R; this.apitch = Math.asin(clamp(_fw.y, -1, 1)) / D2R; this.sroll = Math.asin(clamp(-_rt.y, -1, 1)) / D2R;
    } else if (this.mode === 'mouse' || this.mode === 'bot') {
      if (this.mode === 'mouse') {
        const v = Math.hypot(this.mx - this.lastMx, this.my - this.lastMy) / Math.max(dt, .001);
        this.speed = lerp(this.speed, v / k * 5, .5);        // a mouse flick is much smaller than an arm swing, so scale it up
        this.lastMx = this.mx; this.lastMy = this.my;
        this.ayaw = (this.mx - W / 2) / k; this.apitch = -(this.my - H / 2) / k;
      }
      _eu.set(this.apitch * D2R, -this.ayaw * D2R, -this.sroll * D2R, 'YXZ');
      this.q.setFromEuler(_eu); this.qRaw.copy(this.q);
    } else return;
    // adaptive smoothing
    const d = Math.max(dt, 1 / 240);
    const ang = this.qPrev.angleTo(this.qRaw) / D2R / d;
    this.qPrev.copy(this.qRaw);
    this.angSpeed = lerp(this.angSpeed, ang, .5);
    if (this.mode === 'mouse') this.qsRaw.copy(this.qRaw);
    else { const fc = 2.2 + this.angSpeed * .02, a = 1 / (1 + 1 / (2 * Math.PI * fc * d)); this.qsRaw.slerp(this.qRaw, a); }
    this.qs.copy(this.qCal).multiply(this.qsRaw);
    _fw.set(0, 0, -1).applyQuaternion(this.qs); _rt.set(1, 0, 0).applyQuaternion(this.qs);
    this.sayaw = Math.atan2(_fw.x, -_fw.z) / D2R; this.sapitch = Math.asin(clamp(_fw.y, -1, 1)) / D2R; this.ssroll = Math.asin(clamp(-_rt.y, -1, 1)) / D2R;
    _px.setFromAxisAngle(_rt.set(1, 0, 0), -this.pitch0 * D2R);
    this.qAim.copy(_px).multiply(this.qs);
    const pp = this.mode === 'mouse' ? this.apitch : this.sapitch - this.pitch0;
    const py = this.mode === 'mouse' ? this.ayaw : this.sayaw;
    this.rx = W / 2 + py * k; this.ry = H / 2 - pp * k;
    this.x = clamp(this.mode === 'mouse' ? this.rx : this.fx.f(this.rx, d), 10, W - 10);
    this.y = clamp(this.mode === 'mouse' ? this.ry : this.fy.f(this.ry, d), 10, H - 10);
  }
  reset() {
    this.mode = null; this.picking = false; this.conn = null; this.id = null; this.viaRelay = false; this.relayPrimary = -1;
    this.setBtn('a', 0); this.setBtn('b', 0); this.a = this.b = this.c = this.v = 0; this.btnTs = 0; this.scene = ''; this.jx = this.jy = 0; this.speed = 0;
    this.sb = { buf: [], offs: [], offMin: 0, jit: 20, lastJit: 0, rt: null, rtLast: 0 }; this.needCal = true;
  }
}
export const players = [0, 1, 2, 3].map(n => new Player(n));
export const inp = players[0];
export const activePlayers = () => players.filter(p => p.active);
export function sendPhone(obj, n = 0) { players[n].send(obj); }
export function buzz(ms, n = 0) { if (!n && inp.touch && navigator.vibrate) navigator.vibrate(ms); players[n].send({ t: 'buzz', ms }); }
function recenter(withPitch = true) { inp.recenter(withPitch); }
export function setRecenterHook(f) { inp.onRecenter = f; }
export function setBtn(k, v) { inp.setBtn(k, v); }
export function setStick(x, y) { inp.jx = x; inp.jy = y; }
function updateInput(dt) { for (const p of players) p.update(dt); }

// mouse/keyboard fallback (player 1)
addEventListener('pointermove', e => { if (inp.touch) return; inp.mx = e.clientX; inp.my = e.clientY; });
glCanvas.addEventListener('pointerdown', e => { if (inp.mode === 'mouse' && !inp.touch) { inp.mx = e.clientX; inp.my = e.clientY; if (e.button === 2) setBtn('b', 1); else setBtn('a', 1); } });
addEventListener('pointerup', () => { if (inp.mode === 'mouse' && !inp.touch) { setBtn('a', 0); setBtn('b', 0); } });
glCanvas.addEventListener('contextmenu', e => e.preventDefault());
const keys = {};
function keyStick() {
  if (inp.mode !== 'mouse') return;
  inp.jx = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
  inp.jy = (keys.ArrowUp || keys.w ? 1 : 0) - (keys.ArrowDown || keys.s ? 1 : 0);
}
addEventListener('keyup', e => { keys[e.key] = false; keyStick(); });
addEventListener('wheel', e => { inp.reel += e.deltaY * .012; }, { passive: true });   // mouse wheel reels (fishing)
addEventListener('keydown', e => {
  keys[e.key] = true; keyStick();
  if (lobbyShown || e.repeat) return;
  if (cur && !intro && cur.onKey) cur.onKey(e.key.toLowerCase());
  if (e.key === 'Escape' || e.key === 'Backspace') { setBtn('b', 1); setBtn('b', 0); }
  if (e.key === ' ' || e.key === 'Enter') { setBtn('a', 1); setBtn('a', 0); }
});

// ---------- swing detection (player 1) ----------
export const SW_ON = 330, SW_OFF = 150; // deg/s
export const sw = { on: false, pts: [], t0: 0, peak: 0, end: 0, committed: false };
function swingUpdate(now) {
  const s = inp.speed, on = cur.swingOn || SW_ON;
  if (!sw.on) {
    if (s > on && now - sw.end > 160) {
      sw.on = true; sw.t0 = now; sw.pts = [[inp.rx, inp.ry]]; sw.peak = s; sw.committed = false;
      cur.swingStart && cur.swingStart(s);
    }
    return;
  }
  sw.pts.push([inp.rx, inp.ry]);
  sw.peak = Math.max(sw.peak, s);
  const p0 = sw.pts[0], dx = inp.rx - p0[0], dy = inp.ry - p0[1];
  const ending = s < SW_OFF || now - sw.t0 > 700;
  if (!sw.committed && (Math.hypot(dx, dy) > Math.min(view.W, view.H) * .2 || ending)) {
    sw.committed = true;
    cur.swing && cur.swing({ dx, dy, peak: sw.peak, pts: sw.pts.slice() });
  }
  if (ending) { sw.on = false; sw.end = now; }
}

// ---------- lobby / networking ----------
const lobby = document.getElementById('lobby');
export const isLobby = () => lobbyShown;
function showLobby(v, msg = '') { if (!v && lobbyShown && cur && cur.id !== 'menu' && !intro) rest = 2.2; lobbyShown = v; lobby.style.display = v ? 'grid' : 'none'; lobby.classList.toggle('lost', !!(v && cur && cur.id !== 'menu')); document.getElementById('err').textContent = msg; }
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const RELAYS = window.MQTT_URLS || ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
const RELAY_TOPIC = 'swing-tv-v1/';
let peer = null, code = '', mqs = [];
const fullTold = new Set();
export const roomCode = () => code;
// Motion readings get their own channel without retries: a lost packet is skipped instead of holding up everything behind it.
function fast(p) { const pc = p.conn && p.conn.peerConnection; if (!pc) return; pc.ondatachannel = e => { const ch = e.channel; if (ch.label !== 'fast') return; ch.onmessage = ev => { const m = parse(ev.data); if (m && p.conn && p.conn.peerConnection === pc) p.onMsg(m); }; }; p.send({ t: 'fast' }); }
window.__swingCode = roomCode;
const net = { direct: '–', relay: '–' };
function netDiag(k, v) {
  net[k] = v;
  const el = document.getElementById('net');
  if (el) el.textContent = 'Direct link: ' + net.direct + '  ·  Relay: ' + net.relay;
}
let onConnect = () => {};
export function setOnConnect(f) { onConnect = f; }
// find (or give out) the player slot for a phone id
function slotFor(id, via) {
  let p = players.find(x => x.id === id && x.mode === 'phone');
  if (p) return p;
  p = players.find(x => !x.active && x.mode !== 'mouse');
  if (!p) return null;                                      // room full
  p.reset(); p.mode = 'phone'; p.id = id; p.needCal = true; p.welcome = true;
  if (p.n === 0) {
    if (lobbyShown) { showLobby(false); onConnect(); }
    toast(via === 'direct' ? 'Controller connected' : 'Controller connected (via relay)');
  } else {
    toast('Player ' + (p.n + 1) + ' joined!'); try { sfx.cheer(); } catch (_) {}
    if (cur && cur.onJoin) cur.onJoin(p.n);
  }
  return p;
}
// once a new player's link is set up, tell their phone who they are
function welcome(p) {
  if (!p.welcome) return; p.welcome = false;
  p.send({ t: 'you', n: p.n + 1, color: p.color }); fast(p); if (cur && (p.ui = p.ui || cur.padUI)) p.send({ t: 'ui', ui: p.ui });
  if (cur) p.send({ t: 'hint', pad: cur.pad || '', text: hintFor(p, cur) }); p.scene = '';
}
function playerLost(p) {
  if (p.active) return;
  const n = p.n; p.reset();
  if (n === 0 && !players.some(x => x.active)) { showLobby(true, 'The phone went away. It rejoins by itself when you open it again, or scan the code.'); if (cur && cur.pause) cur.pause(); }
  else { toast('Player ' + (n + 1) + ' left'); if (cur && cur.onLeave) cur.onLeave(n); }
}
setInterval(() => {
  const now = performance.now();
  for (const p of players) {
    if (p.viaRelay && now - p.relayLast > 4000) { p.viaRelay = false; p.relayPrimary = -1; playerLost(p); }
    // a phone that closed its tab can leave a WebRTC channel "open" for a while; phones send at least every 120 ms
    else if (p.mode === 'phone' && p.conn && p.last && now - p.last > 4000) { try { p.conn.close(); } catch (_) {} p.conn = null; playerLost(p); }
  }
}, 1000);
function parse(raw) { try { return typeof raw === 'string' ? JSON.parse(raw) : JSON.parse(String(raw)); } catch (_) { return null; } }

// ---------- TV-to-TV link (online games) ----------
// The guest TV connects to the host TV's room code, over the same two routes the phones use: a direct WebRTC
// channel through the PeerJS broker, and the public MQTT relay. Messages carry k:'tv' and a sequence number so
// duplicates (several brokers, or both routes at once) are dropped.
const tv = { id: 'tv' + Math.random().toString(36).slice(2, 9), role: null, code: '', conn: null, remoteId: null, last: 0, seq: 0, rseq: -1, handler: null };
export function setTvHandler(f) { tv.handler = f; if (!f) tvLeave(); }
export const tvInfo = () => ({ role: tv.role, direct: !!(tv.conn && tv.conn.open), last: tv.last, code: tv.role === 'host' ? code : tv.code });
function tvDeliver(m) {
  if (m.n != null) { if (m.n <= tv.rseq) return; tv.rseq = m.n; }
  tv.last = performance.now();
  if (tv.handler) tv.handler(m);
}
export function tvSend(obj) {
  obj.k = 'tv'; obj.id = tv.id; obj.n = ++tv.seq;
  if (tv.role === 'host' && tv.remoteId) obj.to = tv.remoteId;
  const m = JSON.stringify(obj);
  try {
    if (tv.conn && tv.conn.open) { tv.conn.send(m); if (obj.t === 'pose') return; }   // events go both ways, just in case
    const topic = RELAY_TOPIC + (tv.role === 'host' ? code + '/down' : tv.code + '/up');
    for (const c of mqs) if (c.connected) c.publish(topic, m, { qos: 0 });
  } catch (_) {}
}
// host: accept TV connections on our own room code (the online game sets the handler while it's waiting)
export function tvHost() { tvLeave(); tv.role = 'host'; tv.rseq = -1; }
// guest: connect to another TV's room code
export function tvJoin(c) {
  tvLeave(); tv.role = 'guest'; tv.code = c; tv.rseq = -1;
  for (const cl of mqs) if (cl.connected) cl.subscribe(RELAY_TOPIC + c + '/down', { qos: 0 });
  if (peer && peer.open) {
    const cn = peer.connect(PREFIX + c, { serialization: 'raw', reliable: true, metadata: { kind: 'tv' } });
    cn.on('open', () => { if (tv.code === c) tv.conn = cn; });
    cn.on('data', raw => { const m = parse(raw); if (m && m.k === 'tv' && tv.code === c) tvDeliver(m); });
    cn.on('close', () => { if (tv.conn === cn) tv.conn = null; });
  }
}
export function tvLeave() {
  if (tv.role === 'guest' && tv.code && tv.code !== code) for (const cl of mqs) try { cl.unsubscribe(RELAY_TOPIC + tv.code + '/down'); } catch (_) {}
  if (tv.conn) try { tv.conn.close(); } catch (_) {}
  Object.assign(tv, { role: null, code: '', conn: null, remoteId: null, rseq: -1 });
}
// a message from another TV arriving at the host
function tvIncoming(m, conn) {
  if (tv.role !== 'host' || !tv.handler) return;
  if (tv.remoteId && m.id !== tv.remoteId) { if (m.t === 'hello') { const busy = JSON.stringify({ k: 'tv', t: 'busy', to: m.id, id: tv.id }); try { if (conn) conn.send(busy); else for (const c of mqs) if (c.connected) c.publish(RELAY_TOPIC + code + '/down', busy, { qos: 0 }); } catch (_) {} } return; }
  if (!tv.remoteId) { if (m.t !== 'hello') return; tv.remoteId = m.id; tv.rseq = -1; }
  if (conn && tv.conn !== conn) tv.conn = conn;
  tvDeliver(m);
}

function hostRelay() {
  mqs.forEach(c => { try { c.end(true); } catch (_) {} });
  mqs = [];
  if (!window.mqtt) { netDiag('relay', 'library failed to load'); return; }
  const myCode = code, state = RELAYS.map(() => 'connecting');
  const upd = () => { const ok = state.filter(x => x === 'up').length; netDiag('relay', ok ? ok + '/' + RELAYS.length + ' brokers up' : state.includes('connecting') ? 'connecting…' : 'unreachable'); };
  upd();
  RELAYS.forEach((url, i) => {
    const c = mqtt.connect(url, { clientId: 'swtv_' + Math.random().toString(16).slice(2, 10), clean: true, reconnectPeriod: 3000, connectTimeout: 8000, keepalive: 20 });
    mqs.push(c);
    c.on('connect', () => { state[i] = 'up'; upd(); c.subscribe(RELAY_TOPIC + myCode + '/up', { qos: 0 }); if (tv.role === 'guest' && tv.code) c.subscribe(RELAY_TOPIC + tv.code + '/down', { qos: 0 }); });
    c.on('offline', () => { state[i] = 'down'; upd(); });
    c.on('error', () => { state[i] = 'down'; upd(); });
    c.on('message', (t, payload) => {
      if (myCode !== code) return;
      const m = parse(payload); if (!m) return;
      if (m.k === 'tv') {
        if (t === RELAY_TOPIC + myCode + '/up') tvIncoming(m, null);
        else if (tv.role === 'guest' && t === RELAY_TOPIC + tv.code + '/down' && m.to === tv.id) tvDeliver(m);
        return;
      }
      if (t !== RELAY_TOPIC + myCode + '/up') return;
      const id = m.id || 'legacy';
      let p = players.find(x => x.id === id && x.mode === 'phone');
      if (p && p.conn && p.conn.open) return;               // direct link wins
      const now = performance.now();
      if (p && p.relayPrimary !== i && now - p.relayPrimaryLast < 600) {   // phones publish on every broker: samples from one
        if (m.t === 's') return;
        p.relayLast = now; p.onMsg(m); return;
      }
      if (!p) {
        p = slotFor(id, 'relay');
        if (!p) { if (!fullTold.has(id)) { fullTold.add(id); for (const cl of mqs) if (cl.connected) cl.publish(RELAY_TOPIC + code + '/down', JSON.stringify({ t: 'full', to: id }), { qos: 0 }); } return; }
      }
      p.viaRelay = true; p.relayPrimary = i; p.relayPrimaryLast = p.relayLast = now;
      welcome(p); p.onMsg(m);
    });
  });
}
let back = null; try { back = JSON.parse(sessionStorage.getItem('swing-back') || 'null'); sessionStorage.removeItem('swing-back'); if (back && (!/^[A-Z]{4}$/.test(back.code) || Date.now() - back.at > 60000)) back = null; } catch (_) { back = null; }
if (!back) { const c = (new URLSearchParams(location.search).get('code') || '').toUpperCase(); if (/^[A-Z]{4}$/.test(c)) back = { code: c, game: null, at: Date.now() }; }       // a phone that cast the game here already knows this code (cast.html)
export function takeBack() { const g = back && back.game; if (back) back.game = null; return g; }                       // the game to return to, once
let again = 0;
function host() {
  code = back && again < 12 ? back.code : Array.from({ length: 4 }, () => pick(ALPHA.split(''))).join('');
  document.getElementById('code').textContent = code;
  const url = new URL('pad.html#' + code, location.href).href;
  document.getElementById('url').textContent = url.replace(/^https?:\/\//, '');
  const qr = document.getElementById('qr'); qr.innerHTML = '';
  if (window.QRCode) new QRCode(qr, { text: url, width: 320, height: 320, correctLevel: QRCode.CorrectLevel.M });
  else qr.textContent = 'QR unavailable — type the link';
  const jq = document.getElementById('joinqr');
  if (jq) { jq.innerHTML = ''; if (window.QRCode) new QRCode(jq, { text: url, width: 128, height: 128, correctLevel: QRCode.CorrectLevel.M }); }
  const jc = document.getElementById('joincode'); if (jc) jc.textContent = code;
  hostRelay();
  pair();
}
function pair() {
  if (peer) { try { peer.destroy(); } catch (_) {} peer = null; }
  if (!window.Peer) { netDiag('direct', 'library failed to load'); return; }
  netDiag('direct', 'contacting pairing server…');
  peer = new Peer(PREFIX + code, window.PEER_OPTS || {});
  peer.on('open', () => netDiag('direct', 'ready'));
  peer.on('error', e => {
    if (e.type === 'unavailable-id') { if (back && code === back.code && ++again < 12) { setTimeout(pair, 1000); return; } if (players.some(p => p.active)) return; host(); return; }      // after a graphics change the old page may hold the code for a moment
    netDiag('direct', { network: 'pairing server unreachable', 'server-error': 'pairing server error', 'browser-incompatible': 'not supported in this browser' }[e.type] || e.type);
  });
  peer.on('disconnected', () => { try { peer.reconnect(); } catch (_) {} });
  peer.on('connection', c => {
    c.on('open', () => netDiag('direct', 'connected'));
    c.on('data', raw => {
      const m = parse(raw); if (!m) return;
      if (m.k === 'tv') { tvIncoming(m, c); return; }
      let p = players.find(x => x.conn === c);
      if (!p) {
        p = slotFor(m.id || ('conn-' + c.connectionId), 'direct'); if (!p) { try { c.send(JSON.stringify({ t: 'full' })); setTimeout(() => c.close(), 300); } catch (_) {} return; }
        if (p.conn && p.conn !== c) try { p.conn.close(); } catch (_) {}
        if (p.viaRelay && p.n === 0) toast('Switched to direct connection');
        p.conn = c; p.viaRelay = false; welcome(p);
      }
      p.onMsg(m);
    });
    c.on('close', () => { if (tv.conn === c) tv.conn = null; const p = players.find(x => x.conn === c); if (p) { p.conn = null; playerLost(p); } });
  });
}
export function playHere() { audio(); inp.mode = 'mouse'; showLobby(false); onConnect(); }
document.getElementById('mouse').addEventListener('click', playHere);
{ const b = document.getElementById('gfx'); if (b) { b.textContent = lookLabel(); b.addEventListener('click', nextLook); } }
export const resizeView = () => resize();
let acRate = null, acAt = 0, acT = 0;
export const cursorDot = (p, color, r) => { if (!dots || inp.touch) return false; dots.add(p, color, r); return true; };
let touchHelp = null; export function setTouchHelp(f) { touchHelp = f; } export const playHelp = id => touchHelp && touchHelp(id);

// ---------- reel: circling the thumbstick on the phone ----------
// p.reel accumulates how far you've turned the stick around its centre (radians, clockwise positive)
function reelTrack() {
  for (const p of players) {
    const m = Math.hypot(p.jx, p.jy);
    if (m < .45) { p.reelPrev = null; continue; }
    const a = Math.atan2(-p.jy, p.jx);
    if (p.reelPrev != null) { let d = a - p.reelPrev; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; p.reel += d; }
    p.reelPrev = a;
  }
}

// ---------- "how to hold your phone" screen ----------
// Side-view diagram: TV on the right, the phone drawn edge-on with its screen side highlighted and its top end marked.
function drawYokePose(cx, cy, s, t) {
  // seen from behind you: phone sideways in both hands, turning like a wheel, then tilting
  const k = t % 6 < 3, w = Math.sin(t * 2.1) * (k ? .45 : 0), p = k ? 1 : .72 + Math.sin(t * 2.1) * .28;
  ctx.save(); ctx.translate(cx, cy - s * .1);
  ctx.save(); ctx.rotate(w); ctx.scale(1, p);
  ctx.fillStyle = '#d7deea'; rrect(-s * .72, -s * .36, s * 1.44, s * .72, s * .1); ctx.fill();
  ctx.fillStyle = '#24476e'; rrect(-s * .64, -s * .29, s * 1.28, s * .58, s * .05); ctx.fill();
  ctx.fillStyle = '#7ef0a4'; rrect(-s * .6, -s * .25, s * .42, s * .5, s * .05); ctx.fill(); ctx.fillStyle = '#ffb03a'; rrect(s * .18, -s * .25, s * .42, s * .5, s * .05); ctx.fill();
  text('Power', -s * .39, 0, s * .12, '#10243f', 'center', 800); text('Slow', s * .39, 0, s * .12, '#10243f', 'center', 800);
  ctx.fillStyle = '#f1c08f'; for (const x of [-.74, .74]) { ctx.beginPath(); ctx.ellipse(x * s, s * .06, s * .13, s * .24, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(x * s * .8, -s * .02, s * .14, s * .065, x > 0 ? .3 : -.3, 0, 7); ctx.fill(); }
  ctx.restore();
  text(k ? 'Turn like a wheel: bank left / right' : 'Lean the top away: down · towards you: up', 0, s * .85, s * .12, '#ffd84a', 'center', 700);
  ctx.restore();
}
export function drawPose(pose, cx, cy, s, t = 0) {
  if (pose === 'yoke') return drawYokePose(cx, cy, s, t);
  ctx.save(); ctx.translate(cx, cy);
  // floor + TV
  ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-s * 1.1, s * .95); ctx.lineTo(s * 1.25, s * .95); ctx.stroke();
  ctx.fillStyle = '#2a3e6a'; rrect(s * .98, -s * .55, s * .12, s * .9, 4); ctx.fill();
  ctx.fillStyle = '#5fb4f0'; ctx.fillRect(s * .98, -s * .5, s * .04, s * .8);
  ctx.fillStyle = '#2a3e6a'; ctx.fillRect(s * 1.02, s * .35, s * .04, s * .6);
  text('TV', s * 1.04, -s * .68, s * .12, '#8fb0d6', 'center', 700);
  // person (simple)
  ctx.fillStyle = 'rgba(255,255,255,.13)';
  ctx.beginPath(); ctx.arc(-s * .55, -s * .62, s * .14, 0, 7); ctx.fill();
  rrect(-s * .68, -s * .46, s * .26, s * .78, s * .1); ctx.fill();
  rrect(-s * .66, s * .3, s * .09, s * .65, 4); ctx.fill(); rrect(-s * .52, s * .3, s * .09, s * .65, 4); ctx.fill();
  // pose: [hand x, hand y, phone angle (deg, 0 = pointing at the TV, + = up), screen side (+1 up/forward, -1)]
  const wob = Math.sin(t * 3) * 6;
  const P = {
    remote: [-.1, -.05, 8 + wob * .3, 1], sword: [-.1, -.05, 25 + wob, 1], bow: [-.15, -.15, 2, 1],
    paddle: [-.05, .0, 90, 1], club: [-.2, .05, -95 + wob, 1], rod: [-.1, -.05, 40 + wob, 1],
    stick: [-.1, -.05, 12 + wob * 1.6, 1], wand: [-.1, -.05, 12 + wob * 1.2, 1], baton: [-.1, -.1, 20 + wob * 2.4, 1], fist: [-.05, -.15, 4, 1]
  }[pose] || [-.1, -.05, 8, 1];
  const [hx, hy, ang, side] = P;
  ctx.save(); ctx.translate(hx * s, hy * s); ctx.rotate(-ang * D2R);
  const L = s * .62, Th = s * .07;
  // phone body (edge-on), screen face highlighted, top end marked with an arrow towards where it points
  ctx.fillStyle = '#d7deea'; rrect(0, -Th / 2, L, Th, 4); ctx.fill();
  ctx.fillStyle = '#5fb4f0'; ctx.fillRect(L * .06, side > 0 ? -Th / 2 : Th / 2 - 3, L * .88, 3);
  ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.moveTo(L + s * .16, 0); ctx.lineTo(L + s * .04, -s * .07); ctx.lineTo(L + s * .04, s * .07); ctx.fill();
  // hand
  ctx.fillStyle = '#f1c08f'; ctx.beginPath(); ctx.ellipse(L * .12, 0, s * .1, s * .085, 0, 0, 7); ctx.fill();
  if (pose === 'fist') { ctx.fillStyle = '#e8503a'; ctx.beginPath(); ctx.arc(L * .12, 0, s * .12, 0, 7); ctx.fill(); }
  ctx.restore();
  text('side view', 0, s * 1.12, s * .1, 'rgba(255,255,255,.45)', 'center', 600);
  ctx.restore();
}
// ---------- adaptive quality ----------
// If the device can't keep up, drop the expensive extras (bloom, high pixel ratio) so motion stays smooth.
function lighten(scene) {          // for slow devices: no reflections, no shadows, no see-through light beams
  if (scene.userData.light) return; scene.userData.light = true;
  if (scene.environment) { scene.environment = null; scene.traverse(o => { if (o.isHemisphereLight) o.intensity *= 1.7; }); }
  scene.traverse(o => { if (o.userData.fancy) o.visible = false; if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
}
// Steps down early and one small step at a time (resolution first, then the glow, then shadows). Goes back up only after a calm stretch, and
// stops trying when that didn't hold, so it never see-saws. If stepping down doesn't help (a 30 Hz TV, a busy processor), it returns to full quality.
const LV = [[1, 1], [.84, 1], [.7, 1], [.85, 0], [.65, 0], [.7, 0, 1]], Q = { lvl: 0, n: 0, buf: new Float32Array(36), base: 16.7, wait: 6, calm: 0, need: 14, skip: 30, before: 0, from: 0, up: 0, stuck: 0 };
function setLevel(l) {
  if (!quality.lite && quality.look === 'auto' && l === LV.length - 1 && !Q.offered) { Q.offered = true; toast('Running slowly? Pick Graphics: Light in the game menu'); }
  const [sc, hi, mn] = LV[l], swap = !!hi !== quality.high, apply = () => { Q.lvl = l; quality.scale = sc; quality.high = !!hi; if (mn && !quality.min) { quality.min = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.enabled = false; if (cur) lighten(cur.scene); } Q.busy = false; Q.n = 0; Q.skip = 12; resize(); };
  if (swap && cur && cur.scene && cur.render) { Q.busy = true; const g = cur, h = quality.high; quality.high = !!hi; const p = compile(g).catch(() => {}); quality.high = h; p.then(apply); } else apply();      // the other shader variants are compiled before the switch
}
function trackQuality(ms) {
  if (ms < 200) quality.avg = lerp(quality.avg, ms, .03); if (Q.busy || held || lobbyShown || document.hidden || ms > 200) return; if (Q.skip > 0) { Q.skip--; return; }
  Q.buf[Q.n++] = ms; if (Q.n < Q.buf.length) return; Q.n = 0; const b = Array.from(Q.buf).sort((x, y) => x - y), med = b[18], p80 = b[29], sec = b.reduce((x, y) => x + y, 0) / 1000; Q.base = clamp(Math.min(Q.base, b[6]), 6.9, 40);
  const slow = med > Math.max(Q.base * 1.22, 18.6) || p80 > Math.max(Q.base * 1.7, 27); Q.calm = slow ? 0 : Q.calm + sec; if (Q.up > 0) Q.up -= sec;
  if (slow && Q.lvl < LV.length - 1) {
    if (Q.up > 0) { Q.need = Math.min(Q.need * 4, 1e6); Q.up = 0; setLevel(Q.lvl + 1); return; }                                  // the last step up was too much: back down, and be slower to try again
    if (Q.before && med > Q.before * .94) Q.stuck++; else Q.stuck = 0; if (Q.stuck >= 3) { Q.base = Math.min(40, med); Q.stuck = 0; Q.before = 0; Q.need = 1e6; setLevel(0); return; } Q.before = med; setLevel(Q.lvl + 1);
  } else if (!slow) { Q.before = 0; Q.stuck = 0; if (Q.lvl > 0 && !quality.min && Q.calm > Q.need && med < Math.max(Q.base * 1.08, 17.2)) { Q.calm = 0; Q.up = 6; setLevel(Q.lvl - 1); } }
}

// ---------- player roster (top right) ----------
const joinEl = document.getElementById('join'); let joinShown = false;
// ---------- impact feel ----------
// fx.hit(strength, {dir:[x,y], stop}) : a few frames of freeze, a camera kick in a direction and a slight zoom punch.
// The freeze only slows the game's own time (never the phone tracking or the music).
export const fx = {
  stopT: 0, slowT: 0, slowK: 1, k: 0, dx: 0, dy: 0, z: 0,
  hit(s = 1, { dir = [0, -1], stop = .05 } = {}) { this.stopT = Math.max(this.stopT, stop * s); this.k = Math.max(this.k, s); this.dx = dir[0]; this.dy = dir[1]; this.z = Math.max(this.z, s); },
  slow(t, k = .3) { this.slowT = t; this.slowK = k; },
  scale(dt) { if (this.stopT > 0) { this.stopT -= dt; return dt * .04; } if (this.slowT > 0) { this.slowT -= dt; return dt * this.slowK; } return dt; },
  reset() { this.stopT = this.slowT = this.k = this.z = 0; }
};
const _cp = new THREE.Vector3(), _cq = new THREE.Quaternion(), _kq = new THREE.Quaternion(), _ke = new THREE.Euler();
function renderWithKick(g, dt, now) {
  const cam = g.camera, on = (fx.k > .002 || fx.z > .002) && cam;
  let fov;
  if (on) {
    _cp.copy(cam.position); _cq.copy(cam.quaternion); fov = cam.fov;
    const j = Math.sin(now * .09) * .35;
    cam.quaternion.multiply(_kq.setFromEuler(_ke.set((fx.dy + j * .4) * fx.k * .022, -(fx.dx + j) * fx.k * .022, -fx.dx * fx.k * .02)));
    cam.fov = fov * (1 - fx.z * .035); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  if (g.render) g.render(); else renderer.render(g.scene, g.camera);
  if (on) { cam.position.copy(_cp); cam.quaternion.copy(_cq); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
  fx.k *= Math.exp(-dt * 11); fx.z *= Math.exp(-dt * 9);
}
let fadeIn = 1, introK = 0;

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);          // first, so one bad frame never freezes the game
  if (pace && !pace.due(now, last)) return;        // an even 30 (or 20): this display frame is skipped altogether
  const ms = now - last, t0 = performance.now();
  if (pace) { if (ms < 200) quality.avg = lerp(quality.avg, ms, .03); if (!held && !lobbyShown && !document.hidden) pace.sample(ms, lastWork); else pace.pause(); }
  else trackQuality(ms);
  const dt = Math.min(pace ? .055 : .05, ms / 1000); last = now;      // 20 frames a second still runs in real time
  report.frame(held || lobbyShown || document.hidden ? 1e9 : ms, pace ? Math.round(glCanvas.width) + 'x' + glCanvas.height + '@' + level.fps + (level.deco ? ' no-deco' : '') : 'q' + Q.lvl + ' ' + glCanvas.width + 'x' + glCanvas.height, renderer.info, linkName());
  renderer.info.autoReset = false; renderer.info.reset();
  updateInput(dt);
  if (held || lostGL) { ctx.clearRect(0, 0, view.W, view.H); if (dots) dots.hide(); return; }
  if (cur) {
    if (rest > 0 && !lobbyShown) { rest -= dt; if (cur.idle) cur.idle(dt, now / 1000); }
    else if (!lobbyShown && !intro) { swingUpdate(now); const u = performance.now(); cur.update(fx.scale(dt), now / 1000); report.T.u += performance.now() - u; }
    else if (cur.idle) cur.idle(dt, now / 1000);
    reelTrack();
    updatePops(dt);
    const still = pace && (cur.dom ? 'menu' : lobbyShown ? cur.id + view.W + 'x' + view.H : ''), rs = performance.now(); if (!cur.dom && (!still || still !== stillKey)) renderWithKick(cur, dt, now); stillKey = still; report.T.r += performance.now() - rs; if (!lobbyShown) tellScene(); introK = clamp(introK + (intro && !lobbyShown ? dt * 5 : -dt * 4), 0, 1); if (introK > 0 && cur.howto && quality.pose !== false) introGL(cur, intro ? intro.t : 9 - introK, intro ? 1 : introK * introK, !intro);
    const jv = cur.id === 'menu' && !lobbyShown && players.some(p => !p.active);
    if (jv !== joinShown) { joinShown = jv; joinEl.style.display = jv ? 'flex' : 'none'; }
    if (!lobbyShown && intro) intro.t += dt;
    hud2d(now, dt);
    if (dots) dots.move();
  }
  lastWork = performance.now() - t0;
}
let lastWork = 0, stillKey = '';
const linkName = () => inp.mode !== 'phone' ? inp.mode || '-' : inp.viaRelay ? 'relay' : 'direct';
// The HUD is a second full-screen picture: redrawing it costs the TV dearly, so light mode does it about 20 times a second (30 in the menu).
function hud2d(now, dt) {
  hudDt += dt;
  if (pace) {
    const busy = toastOn() || (window.__errs || []).length > 0;
    if (cur.dom && !lobbyShown && !intro) {          // the light menu is HTML: this picture stays empty and hidden unless there's a message
      fadeIn = 0; hudDt = 0; hudKey = ''; dots.begin(); cur.draw2d(now / 1000);
      if (busy || rest > 0) { if (now - hudAt < 45) return; const d = Math.min(.1, (now - hudAt) / 1000); hudAt = now; hud.style.visibility = ''; ctx.clearRect(0, 0, view.W, view.H); if (rest > 0) countdown(rest > .2 ? (rest - .2) * 1.5 : 0); (window.__errs || []).slice(-3).forEach((m, i) => text('Error: ' + m, 14, view.H - 16 - i * 20, 14, '#ff8c8c', 'left', 600, 4)); drawToast(d); }
      else if (hud.style.visibility !== 'hidden') { ctx.clearRect(0, 0, view.W, view.H); hud.style.visibility = 'hidden'; }
      return;
    }
    if (hud.style.visibility) hud.style.visibility = '';
    if (lobbyShown && !busy && !(fadeIn > 0) && hudKey === 'l' + view.W + 'x' + view.H && !lobbyWiped) return;
    lobbyWiped = lobbyShown && busy;          // one more pass after a message, to wipe it
    const key = (lobbyShown ? 'l' : intro ? 'i' : resultsUp() ? 'o' : 'p') + view.W + 'x' + view.H;
    if (key === hudKey && !AIMS.test(cur.id) && !(fadeIn > 0) && now - hudAt < (cur.id === 'menu' ? 33 : 50) - 5) return;
    hudKey = key; hudAt = now; dots.begin();
  }
  const d = hudDt, h0 = performance.now(); hudDt = 0;
    ctx.clearRect(0, 0, view.W, view.H);
    if (fadeIn > 0) { ctx.fillStyle = `rgba(8,10,26,${fadeIn})`; ctx.fillRect(0, 0, view.W, view.H); fadeIn -= d * 3; }
    if (!lobbyShown && intro) drawIntro(cur, intro.t);
    else if (!lobbyShown) {
      cur.draw2d(now / 1000); drawPops();
      if ((!AC || AC.state !== 'running') && cur.id !== 'menu') {
        const w = Math.min(view.W * .62, 760), h = view.H * .048, x = (view.W - w) / 2, y = view.H * .86;
        ctx.fillStyle = 'rgba(255,216,74,.95)'; rrect(x, y, w, h, h / 2); ctx.fill();
        text('Sound is off: click this TV screen or press any key on it once', view.W / 2, y + h / 2, h * .48, '#10243f', 'center', 800);
      }
    }
    if (!lobbyShown && rest > 0) countdown(rest > .2 ? (rest - .2) * 1.5 : 0); if (!lobbyShown && !intro) drawRoster(cur.id === 'menu', d);
    if (cur.id === 'menu' && !lobbyShown) text('v' + (window.SWING_V || '?'), view.W - 14, view.H - 14, 13, 'rgba(255,255,255,.45)', 'right', 600);
    const errs = window.__errs || [];
    if (errs.length) errs.slice(-3).forEach((m, i) => text('Error: ' + m, 14, view.H - 16 - i * 20, 14, '#ff8c8c', 'left', 600, 4));
    drawToast(d);
  report.T.h += performance.now() - h0;
}
setInterval(() => { if ((lobbyShown || (cur && cur.id === 'menu')) && window.swingCheckUpdate) window.swingCheckUpdate(); }, 60000);
export function start(first) {
  document.getElementById('loading').style.display = 'none';
  showLobby(true);
  host();
  go(first);
  report.init({ renderer, view, quality, audio: () => AC, audioRate: () => acRate });
  setTimeout(() => { if (lobbyShown) report.runBench(); }, 1500);
  setInterval(() => { if (AC) { const t = performance.now(); if (acAt) acRate = (AC.currentTime - acT) / ((t - acAt) / 1000); acAt = t; acT = AC.currentTime; } }, 2000);
  requestAnimationFrame(frame);
}
