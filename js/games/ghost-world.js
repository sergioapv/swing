// Ghost Lens: everything both screens share. The TV (ghost.js) and the phone (ghost-pad.js) build the same rooms from the same numbers,
// so what you see through the phone lines up with the TV. Must not import core.js: this file also runs on the phone.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const EYE = new THREE.Vector3(0, 1.6, 0), HX = 5.2, ZB = -7.2, ZF = 3.2, HT = 4, P = Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = P * 2, C = c => new THREE.Color(c);
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), clamp = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

// ---------- where the phone looks ----------
// Any comfortable grip works: at a recentre, the level direction ahead of you (at right angles to the phone's side edges) becomes the middle of the TV.
// From then on the lens turns exactly with the phone. right: which way "right" is on the phone's own body, for a page that is turned sideways.
const W2T = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -P / 2), DEV = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), P / 2);
export const toThree = (a, out) => out.set(a[0], a[1], a[2], a[3]).premultiply(W2T).multiply(DEV);
const UP = V(0, 1, 0), _m = new THREE.Matrix4();
export function calibrate(q, angle = 0) {           // q: phone orientation in three.js axes. → { C, F }: view = C · q · F
  const s = angle * P / 180, rd = V(Math.cos(s), 0, Math.sin(s)), r = rd.clone().applyQuaternion(q), f = V(0, 0, 0).crossVectors(UP, r);      // device axes after DEV: x right edge, −z top edge, y out of the screen
  if (f.lengthSq() < .06) f.set(0, 0, -1).applyQuaternion(q).setY(0); if (f.lengthSq() < 1e-6) f.set(0, 0, -1); f.normalize();
  const C = new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(f.x, -f.z)); return { C, F: grip(f.applyQuaternion(q.clone().invert()), rd) };
}
function grip(fd, rd) { const back = fd.clone().negate(), up = V(0, 0, 0).crossVectors(back, rd).normalize(), rr = V(0, 0, 0).crossVectors(up, back).normalize(); return new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(rr, up, back)); }
// the page turned sideways: same direction of view, new "right"
export function regrip(cal, angle) { const s = angle * P / 180, fd = V(0, 0, -1).applyQuaternion(cal.F), rd = V(Math.cos(s), 0, Math.sin(s)); if (Math.abs(fd.dot(rd)) < .9) cal.F = grip(fd, rd); return cal; }
export const viewOf = (q, cal, out) => out.copy(cal.C).multiply(q).multiply(cal.F);

// ---------- the props ----------
const CLS = { g: 0, m: 1, x: 2, e: 3 };
export async function loadKit(v) {
  const g = await new GLTFLoader().loadAsync(new URL('../../assets/models/ghost/props.glb' + (v || ''), import.meta.url).href), kit = {};
  for (const o of g.scene.children) { const parts = []; o.traverse(m => { if (!m.isMesh) return; const G = m.geometry, p = G.attributes.position, n = G.attributes.normal, c = G.attributes.color, k = m.material.color, N = p.count, a = { cls: CLS[m.material.name[0]] ?? 1, moon: m.material.name === 'e_moon', p: new Float32Array(N * 3), n: new Float32Array(N * 3), c: new Float32Array(N * 3), i: G.index.array };
    for (let i = 0; i < N; i++) { const ao = c ? c.getX(i) : 1; a.p[i * 3] = p.getX(i); a.p[i * 3 + 1] = p.getY(i); a.p[i * 3 + 2] = p.getZ(i); a.n[i * 3] = n.getX(i); a.n[i * 3 + 1] = n.getY(i); a.n[i * 3 + 2] = n.getZ(i); const e = a.cls === 3 ? 1 : ao; a.c[i * 3] = k.r * e; a.c[i * 3 + 1] = k.g * e; a.c[i * 3 + 2] = k.b * e; } parts.push(a); }); kit[o.name] = parts; }
  return kit;
}
// put many props into a few meshes. mats: one material per class (TV), or a single one (lens)
const _p = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const mtx = ({ p = [0, 0, 0], ry = 0, rx = 0, rz = 0, s = 1 }) => new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? V(...s) : V(s, s, s));
export function weld(kit, list, mats) {
  const one = mats.length === 1, by = mats.map(() => ({ n: 0, k: 0, l: [] })), G = new THREE.Group(), nm = new THREE.Matrix3();
  for (const it of list) for (const a of kit[it.k] || []) { const b = by[one ? 0 : a.cls]; b.l.push([a, it]); b.n += a.p.length / 3; b.k += a.i.length; }
  by.forEach((b, j) => { if (!b.n) return; const pos = new Float32Array(b.n * 3), nor = new Float32Array(b.n * 3), col = new Float32Array(b.n * 4), idx = new (b.n > 65535 ? Uint32Array : Uint16Array)(b.k); let o = 0, io = 0;
    for (const [a, it] of b.l) { const M = mtx(it), t = it.tint ? C(it.tint) : null, N = a.p.length / 3; nm.getNormalMatrix(M);
      for (let i = 0; i < N; i++) { _p.fromArray(a.p, i * 3).applyMatrix4(M).toArray(pos, (o + i) * 3); _p.fromArray(a.n, i * 3).applyMatrix3(nm).normalize().toArray(nor, (o + i) * 3); const w = (o + i) * 4; for (let q = 0; q < 3; q++) col[w + q] = a.c[i * 3 + q] * (t && a.cls === (it.tc ?? 1) ? [t.r, t.g, t.b][q] * 2 : 1) * (a.moon && !one ? [.2, .3, .5][q] * (.35 + .5 * ss(.6, 3.6, pos[(o + i) * 3 + 1])) : 1); col[w + 3] = one ? (a.cls === 3 ? 0 : 1) : 1; }
      for (let i = 0; i < a.i.length; i++) idx[io + i] = a.i[i] + o; o += N; io += a.i.length; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.Mesh(g, mats[j]); m.castShadow = !one && j !== 3; m.receiveShadow = !one; G.add(m); });
  return G;
}

// ---------- the five rooms ----------
const B = (k, x, y = 0, o = {}) => ({ k, p: [x, y, ZB], ...o }), L = (k, z, y = 0, o = {}) => ({ k, p: [-HX, y, z], ry: P / 2, ...o }), R = (k, z, y = 0, o = {}) => ({ k, p: [HX, y, z], ry: -P / 2, ...o }), F = (k, x, z, ry = 0, y = 0, o = {}) => ({ k, p: [x, y, z], ry, ...o });
const win = (f, a) => [f('window', a, 1, { s: .92 }), f('curtains', a, .32)];
export const HATS = ['tophat', 'bow', 'crownhat', 'nightcap', 'wizhat'];
// ghosts: [id, name, colour, hat, size]. A ghost's place is worked out on the TV (see ghost.js) and sent to the phones.
export const ROOMS = [
  { name: 'The Hall', wall: ['#1d3a52', '#2a5270'], floor: '#4a2c1e', rug: ['#7a2436', '#d8a848'], moon: 0x7fa8ff, warm: 0xffa850, lamps: [[-3.7, 1.9, -5.2], [0, 2.9, -4.6]],
    props: [B('door', 0), ...win(B, 3.35), ...win(B, -3.35), F('armour', -1.75, -6.4), F('armour', 1.75, -6.4), F('helmet', 1.75, -6.4, 0, 1.68), F('candelabra', -3.7, -5.2), F('table', 3.5, -4.7), F('candle', 3.5, -4.7, .5, .84), L('frame', -4.7, 2.35), L('frame', -3.1, 2.35), L('shelf', -.7), R('clock', -4.4), R('frame', -2.6, 2.3), R('frame', -1.1, 2.3), F('plant', -4.5, -6.5), F('plant', 4.6, -6.5, 2), F('chair', 4.1, -2.2, 1.9)],
    ghosts: [['pip', 'Pip', '#8ff5e2', 'tophat', .9], ['dot', 'Dot', '#ffb0d8', 'bow', .85], ['sol', 'Shy Sol', '#ffe28a', 'nightcap', .9]], wisps: [[-3.6, 2.6, -6.2], [4.6, 1.2, -3], [-4.4, 1.2, -1.8]] },
  { name: 'The Library', wall: ['#1f4a3a', '#2c6450'], floor: '#4a2f1c', rug: ['#2c4a7a', '#d8a848'], moon: 0x9ab8ff, warm: 0xff8a38, lamps: [[0, .75, -6.3], [3.1, 1.3, -4.4]],
    props: [B('fireplace', 0), B('mirror', 0, 3, { rz: P / 2, s: .72 }), B('shelf', -2.35), B('shelf', -4.2), B('shelf', 2.35), B('shelf', 4.2), L('shelf', -4.9), L('shelf', -3.02), L('fireplace', -.6), R('shelf', -1.4), R('shelf', .5), R('plant', -5.6), F('chair', 1.95, -4.9, -.5), F('table', 3.1, -4.5), F('candle', 3.1, -4.5, .3, .84), F('globe', -2.4, -4.9, .4), F('chair', -3.7, -2.4, 1.1), F('candelabra', -4.4, -5.9)],
    ghosts: [['page', 'Page', '#a8d8ff', 'wizhat', .85], ['ember', 'Ember', '#ffb27a', 'crownhat', .95]], wisps: [[2.4, 3.3, -6.4], [-4.3, 2.9, -2.2], [4.2, .5, -3.2]], order: true },
  { name: 'The Music Room', wall: ['#4a2450', '#643468'], floor: '#3e261e', rug: ['#3a2a6a', '#c88ad8'], moon: 0x9a8cff, warm: 0xffb060, lamps: [[-3.9, 1.9, -5.8], [3.9, 1.9, -5.8]],
    props: [...win(B, -2.7), ...win(B, 2.7), B('frame', 0, 2.7, { s: 1.25 }), F('piano', -.35, -5.7, .16), F('stool', -.5, -4.55), F('candelabra', -3.9, -5.8), F('candelabra', 3.9, -5.8), F('table', 2.5, -4.6), F('gramophone', 2.5, -4.6, -.35, .84), L('mirror', -4.6, 1.9), L('frame', -2.6, 2.2), R('mirror', -4.6, 1.9), R('door', -1.8), F('chair', -3.4, -4.2, .8), F('plant', 4.6, -6.6), F('plant', -4.7, -6.7, 1)],
    ghosts: [['do', 'Do', '#ff9ab0', 'bow', .75], ['re', 'Re', '#9ae8ff', 'tophat', .75], ['mi', 'Mi', '#c8ff9a', 'nightcap', .75], ['maestro', 'Maestro', '#d8b0ff', 'tophat', 1.05]], wisps: [[0, 3.4, -6.6], [-4.7, .6, -3.2], [4.5, 3.1, -2.6]] },
  { name: 'The Nursery', wall: ['#2e4478', '#46609c'], floor: '#54361f', rug: ['#d87a8a', '#ffe0a0'], moon: 0xa8c0ff, warm: 0xffc078, lamps: [[-1.1, 1.5, -6.4], [3.9, 1.6, -6.3]],
    props: [...win(B, .95), F('bed', -2.75, -5.75), F('table', -1.05, -6.45, 0, 0, { s: .72 }), F('candle', -1.05, -6.45, .4, .6), F('chest', 3, -5.7, -.22), F('blocks', 1.7, -4.8, .3), F('blocks', -1.35, -4.75, 2), F('table', 4.2, -6.5, 0, 0, { s: .8 }), F('candelabra', 4.2, -6.5, 0, .66, { s: .55 }), B('frame', 3.3, 2.6), B('frame', -4.3, 2.8), L('frame', -4.4, 2.3), L('shelf', -1.9), L('clock', -3.4), R('door', -3), R('frame', -5.4, 2.3), R('shelf', -.6), F('plant', 4.7, -4.2)],
    ghosts: [['nod', 'Nod', '#a8b8ff', 'nightcap', .9], ['tilly', 'Tilly', '#ffd0a0', 'bow', .7], ['jack', 'Jack', '#9affc0', 'crownhat', .9]], wisps: [[2.2, 3.3, -6.7], [-4.6, 1.6, -5.2], [4.6, .5, -2.4]], key: [-4.35, .75, -4.15], lock: [2.92, .62, -5.2] },
  { name: 'The Throne Room', wall: ['#33245e', '#4a3682'], floor: '#33222a', rug: ['#8a1f3c', '#ffc848'], moon: 0x9f90ff, warm: 0xffb450, lamps: [[-1.35, 1.9, -6.2], [1.35, 1.9, -6.2]],
    props: [F('throne', 0, -6.5), B('mirror', -2.7, 1.95, { s: 1.12 }), B('mirror', 2.7, 1.95, { s: 1.12 }), L('mirror', -4.5, 1.95, { s: 1.12 }), R('mirror', -4.5, 1.95, { s: 1.12 }), F('candelabra', -1.35, -6.2), F('candelabra', 1.35, -6.2), F('armour', -4.35, -6.4, .5), F('helmet', -4.35, -6.4, .5, 1.68), F('armour', 4.35, -6.4, -.5), F('helmet', 4.35, -6.4, -.5, 1.68), L('curtains', -1.8, .32), R('curtains', -1.8, .32), L('frame', .4, 2.3), R('frame', .4, 2.3), F('table', 0, -3.55, 0, -.25), F('cake', 0, -3.55, 0, .59)],
    ghosts: [['king', 'King Booregard', '#ffe08a', 'crownhat', 1.35], ['f0', '', '#ffe08a', 'crownhat', 1.35], ['f1', '', '#ffe08a', 'crownhat', 1.35], ['f2', '', '#ffe08a', 'crownhat', 1.35]], wisps: [[0, 3.5, -6.6], [-4.5, .5, -3], [4.5, .5, -3]], mirrors: [[-HX + .5, 1.45, -4.5], [-2.7, 1.45, ZB + .5], [2.7, 1.45, ZB + .5], [HX - .5, 1.45, -4.5]] }
];
export const GH = []; ROOMS.forEach((r, i) => r.ghosts.forEach(g => GH.push({ i: GH.length, room: i, id: g[0], name: g[1], col: g[2], hat: g[3], size: g[4], fake: !g[1] })));
export const SYM = [['moon', '#8fb4ff'], ['star', '#ffd84a'], ['heart', '#ff7a9a'], ['leaf', '#8ff08a']];
export const BOOKS = SYM.map((s, i) => [-1.02 + i * .68, 2.02, ZB + .32]);
export function symbol(x, i, cx, cy, r, col) {       // draw one of the four signs on a 2D canvas
  x.save(); x.translate(cx, cy); x.scale(r, r); x.fillStyle = col; x.beginPath();
  if (i === 0) { x.arc(0, 0, .9, .75, 5.0); x.quadraticCurveTo(-.55, .1, .66, .61); } else if (i === 1) for (let k = 0; k < 10; k++) { const a = -P / 2 + k * P / 5, q = k % 2 ? .42 : 1; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
  else if (i === 2) { x.moveTo(0, .9); x.bezierCurveTo(-1.5, -.2, -.7, -1.2, 0, -.4); x.bezierCurveTo(.7, -1.2, 1.5, -.2, 0, .9); } else { x.moveTo(-.8, .8); x.quadraticCurveTo(-1, -.9, .85, -.85); x.quadraticCurveTo(.9, .95, -.8, .8); } x.closePath(); x.fill(); x.restore();
}
// ---------- textures ----------
const tex = (w, h, f, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
let _s = 7; const rnd = () => (_s = (_s * 16807) % 2147483647) / 2147483647;
export function paper([a, b]) { return tex(256, 256, (x, w) => { x.fillStyle = a; x.fillRect(0, 0, w, w); x.fillStyle = 'rgba(255,255,255,.035)'; x.fillRect(0, 0, w / 2, w); x.fillStyle = b; x.strokeStyle = b; x.lineWidth = 3;
  for (const [cx, cy] of [[64, 64], [192, 192]]) { x.save(); x.translate(cx, cy); for (const s of [-1, 1]) { x.save(); x.scale(s, 1); x.beginPath(); x.moveTo(0, -52); x.bezierCurveTo(34, -30, 34, 0, 6, 12); x.bezierCurveTo(26, 4, 16, -18, 0, -24); x.fill(); x.beginPath(); x.moveTo(3, 18); x.bezierCurveTo(44, 26, 38, -14, 24, -8); x.bezierCurveTo(28, 8, 14, 14, 3, 10); x.fill(); x.beginPath(); x.moveTo(0, 50); x.quadraticCurveTo(22, 34, 0, 20); x.fill(); x.beginPath(); x.arc(40, -34, 4, 0, 7); x.fill(); x.restore(); } x.restore(); } }, true); }
export function planks(col) { const c = C(col), hs = {}; c.getHSL(hs, THREE.SRGBColorSpace); return tex(512, 512, (x, w) => { _s = 7; for (let r = 0; r < 8; r++) { let q = -rnd() * 200; while (q < w) { const l = 170 + rnd() * 170; x.fillStyle = `hsl(${hs.h * 360 + rnd() * 6 - 3},${hs.s * 100}%,${hs.l * 100 * (.8 + rnd() * .5)}%)`; x.fillRect(q, r * 64, l - 2, 62); x.strokeStyle = 'rgba(0,0,0,.13)'; x.lineWidth = 1.4; for (let k = 0; k < 6; k++) { const y = r * 64 + 5 + rnd() * 52; x.beginPath(); x.moveTo(q, y); x.bezierCurveTo(q + l * .3, y + rnd() * 9 - 4, q + l * .6, y + rnd() * 9 - 4, q + l - 2, y); x.stroke(); } q += l; } x.fillStyle = '#140c0a'; x.fillRect(0, r * 64 + 62, w, 2); } }, true); }
export function carpet([a, b]) { return tex(512, 320, (x, w, h) => { x.fillStyle = a; x.fillRect(0, 0, w, h); x.strokeStyle = b; x.lineWidth = 7; x.strokeRect(22, 22, w - 44, h - 44); x.lineWidth = 2.5; x.strokeRect(38, 38, w - 76, h - 76); x.globalAlpha = .75; x.fillStyle = b; for (let k = 0; k < 16; k++) { const A = k / 16 * TAU; x.beginPath(); x.ellipse(w / 2 + Math.cos(A) * 84, h / 2 + Math.sin(A) * 62, 22, 8, A, 0, 7); x.fill(); } x.beginPath(); x.ellipse(w / 2, h / 2, 40, 30, 0, 0, 7); x.fill(); x.fillStyle = a; x.beginPath(); x.ellipse(w / 2, h / 2, 24, 17, 0, 0, 7); x.fill(); x.globalAlpha = .4; x.fillStyle = b; for (let k = 0; k < 11; k++) for (const y of [58, h - 58]) { x.beginPath(); x.arc(64 + k * 38.4, y, 6, 0, 7); x.fill(); } }); }
function portraits() { return tex(640, 170, x => { const bg = ['#5a4a34', '#3c4a44', '#54383c', '#26365e', '#46405c']; for (let k = 0; k < 5; k++) { x.save(); x.beginPath(); x.rect(k * 128, 0, 128, 170); x.clip(); x.translate(k * 128 + 64, 85); const g = x.createRadialGradient(0, -20, 10, 0, 0, 100); g.addColorStop(0, '#a08a62'); g.addColorStop(1, bg[k]); x.fillStyle = g; x.fillRect(-64, -85, 128, 170); const E = (c, a, b, r, s, o = 0) => { x.fillStyle = c; x.beginPath(); x.ellipse(a, b, r, s, o, 0, 7); x.fill(); };
  if (k === 3) { E('#f4ecc8', 22, -42, 17, 17); E('#1a2748', -30, 66, 74, 44); E('#141d3a', 44, 78, 60, 40); x.fillStyle = '#0e152c'; x.fillRect(-32, -2, 26, 40); x.beginPath(); x.moveTo(-38, 0); x.lineTo(-19, -30); x.lineTo(0, 0); x.fill(); x.fillStyle = '#ffd070'; x.fillRect(-24, 8, 9, 11); }
  else if (k === 2) { E('#2c2430', 0, 72, 42, 58); E('#2c2430', 0, -4, 33, 29); for (const s of [-1, 1]) { x.fillStyle = '#2c2430'; x.beginPath(); x.moveTo(s * 31, -12); x.lineTo(s * 27, -52); x.lineTo(s * 6, -28); x.fill(); E('#e8d860', s * 13, -6, 7, 8); E('#141014', s * 13, -6, 2.4, 7); } E('#e89aa0', 0, 8, 4, 3); E('#c04050', 0, 28, 20, 5); }
  else { E(['#7a2a3a', '#26344c', '', '', '#6a4a86'][k], 0, 84, 50, 46); E('#efe4d0', 0, 46, 17, 10); E('#e2b48c', 0, -4, 25, 32); if (k === 0) { E('#8a8aa0', 0, -34, 30, 15); E('#8a8aa0', 0, -54, 15, 14); } else if (k === 1) { x.fillStyle = '#17141c'; x.fillRect(-23, -70, 46, 42); x.fillRect(-36, -34, 72, 8); E('#4a3020', -11, 14, 13, 5, .25); E('#4a3020', 11, 14, 13, 5, -.25); } else { E('#b8642a', 0, -30, 28, 13); E('#b8642a', -25, -8, 8, 24); E('#b8642a', 25, -8, 8, 24); } for (const s of [-1, 1]) E('#241a1c', s * 9, -5, 3.2, 4.4); E('#d08a74', 0, 4, 4, 6); if (k !== 1) E('#a84848', 0, 17, 8, 2.6); } x.restore(); } }); }
let _dot = null; export const dotTex = () => _dot || (_dot = tex(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.25, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }));
function writing(text, w, h, col, draw) { return tex(w, h, x => { x.shadowColor = col; x.shadowBlur = 18; x.fillStyle = col; x.strokeStyle = col; if (draw) draw(x); else { x.font = `800 ${h * .56}px 'Baloo 2', cursive, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < 2; i++) x.fillText(text, w / 2, h / 2, w * .92); } }); }

// ---------- ghost vision ----------
export const uni = { t: { value: 0 }, eye: { value: EYE.clone() }, gaze: { value: V(0, 0, -1) }, lin: { value: 0 }, party: { value: 0 } };      // lin: 1 when drawn inside the TV picture (which expects linear light)
const LIN = 'vec3 outc(vec3 c){ c = max(c, 0.); return mix(c, pow(c, vec3(2.2)) * .92, lin); }';
export function lensMat(map, k = 0) {              // k: 1 = wallpaper (pattern lights up), 2 = floor
  return new THREE.ShaderMaterial({ vertexColors: !map, uniforms: { ...uni, map: { value: map || null }, k: { value: k } }, defines: map ? { MAP: 1 } : {},
    vertexShader: `varying vec3 wp, wn; varying vec4 vc; varying vec2 vu; void main(){ vec4 p = modelMatrix * vec4(position, 1.); wp = p.xyz; wn = mat3(modelMatrix) * normal; vu = uv;
      #ifdef MAP
      vc = vec4(1.);
      #else
      vc = color;
      #endif
      gl_Position = projectionMatrix * viewMatrix * p; }`.replace('vc = color', 'vc = vec4(color)'),
    fragmentShader: `uniform float t, lin, k, party; uniform vec3 eye, gaze; uniform sampler2D map; varying vec3 wp, wn; varying vec4 vc; varying vec2 vu; ${LIN}
      void main(){ vec3 v = eye - wp; float d = length(v); v /= max(d, .001); vec3 n = normalize(wn + 1e-5); float nv = clamp(dot(n, v), -1., 1.); vec3 b = vc.rgb;
        #ifdef MAP
        b = texture2D(map, vu).rgb;
        #endif
        float l = sqrt(max(dot(b, vec3(.35, .5, .15)), 0.)), lamp = .3 + .7 * max(nv, 0.), rim = pow(clamp(1. - abs(nv), 0., 1.), 2.6), far = clamp(d / 9., 0., 1.);
        vec3 deep = vec3(.05, .04, .19), hi = mix(vec3(.12, .62, .68), vec3(.4, .3, .86), clamp(wp.y / 3.6, 0., 1.));
        vec3 c = mix(deep, hi, l * lamp * 1.15) + sqrt(max(b, 0.)) * lamp * .2;
        if (k < .5) c += vec3(.2, .85, .8) * rim * .6;
        if (k > .5 && k < 1.5) c += vec3(.12, .5, .6) * smoothstep(.36, .6, l) * (.18 + .14 * sin(t * .8 + wp.y * 2. + wp.x + wp.z));
        if (k > 1.5) c = mix(c, vec3(.07, .1, .3), .35);
        float q = fract(t * .16) * 14. - 1., s = 1. - smoothstep(0., .55, abs(d - q)); c += vec3(.15, .75, .75) * s * s * .34 * (1. - q / 13.);       // a slow pulse runs through the room
        float a = max(dot(-v, gaze), 0.); c *= .5 + .62 * smoothstep(.72, .985, a);
        c = mix(c, vec3(.1, .07, .27), far * far * .42); c = mix(c, c * vec3(1.35, 1.1, .95) + vec3(.1, .04, .0), party);
        if (vc.a < .5) c = b.b > b.r ? mix(vec3(.16, .2, .5), vec3(.5, .75, 1.), clamp((wp.y - .8) / 3., 0., 1.)) * (.75 + .25 * a) + rim * .2 : mix(vec3(.55, 1., .95), vec3(1.), .5 + .5 * sin(t * 6. + wp.x * 9.));
        gl_FragColor = vec4(outc(c), 1.); }` });
}
// glowing ink that only the lens can see; it brightens where you look
export function inkMat(map, near = .9) { return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...uni, map: { value: map }, on: { value: 1 }, near: { value: near } }, vertexShader: 'varying vec2 vu; varying vec3 wp; void main(){ vu = uv; vec4 p = modelMatrix * vec4(position, 1.); wp = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `uniform sampler2D map; uniform vec3 eye, gaze; uniform float t, on, near, lin; varying vec2 vu; varying vec3 wp; ${LIN} void main(){ vec2 u = vu + vec2(sin(vu.y * 14. + t * 1.7), cos(vu.x * 11. + t * 1.3)) * .006; vec4 c = texture2D(map, u); float a = smoothstep(near, .992, dot(normalize(wp - eye), gaze)); gl_FragColor = vec4(outc(c.rgb), c.a * on * (.16 + .84 * a) * (.86 + .14 * sin(t * 3. + wp.x * 4.))); }` }); }

// ---------- a ghost ----------
let GEO = null;
function ghostGeo() {
  if (GEO) return GEO; const pos = [], nor = [], part = [], idx = [];
  const add = (g, k, m) => { if (m) g.applyMatrix4(m); const o = pos.length / 3, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); part.push(k); } for (const i of g.index.array) idx.push(i + o); };
  const prof = [[.4, -.52], [.415, -.42], [.395, -.28], [.375, -.12], [.365, .02], [.365, .14], [.35, .26], [.315, .37], [.255, .46], [.17, .52], [.08, .55], [.001, .557]].map(q => new THREE.Vector2(...q)), sp = new THREE.SplineCurve(prof).getPoints(30); const body = new THREE.LatheGeometry(sp, 44); add(body, 0);
  const sph = new THREE.SphereGeometry(1, 18, 12), M = (x, y, z, a, b, c, rz = 0, ry = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz)), V(a, b, c));
  for (const s of [-1, 1]) add(sph.clone(), .1 * s, M(s * .42, .0, .1, .15, .075, .085, s * -.55));
  for (const s of [-1, 1]) { add(sph.clone(), 1, M(s * .125, .2, .325, .058, .088, .035, 0, s * .32)); add(sph.clone(), 2, M(s * .125 + .018, .235, .355, .02, .026, .012)); add(sph.clone(), 3, M(s * .225, .08, .3, .05, .032, .02, 0, s * .65)); }
  add(sph.clone(), 4, M(0, .06, .352, .05, .038, .02));
  const g = GEO = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(V(), 1.2); return g;
}
export function makeGhost(def, kit, hatMats) {
  const u = { ...uni, col: { value: C(def.col).convertLinearToSRGB() }, a: { value: 1 }, scare: { value: 0 }, joy: { value: 0 }, blink: { value: 0 }, ph: { value: def.i * 2.4 }, suck: { value: 0 }, solid: { value: 0 } };
  const m = new THREE.ShaderMaterial({ transparent: true, uniforms: u, vertexShader: `attribute float part; uniform float t, ph, scare, joy, blink, suck; varying vec3 n, e; varying float pt, h;
    void main(){ vec3 p = position; float tt = t + ph, low = clamp((.2 - p.y) / .72, 0., 1.), ang = atan(p.z, p.x); pt = part; h = p.y;
      if (part < .5 && part > -.5 && abs(part) < .05) { p.xz *= 1. + low * low * (.1 * sin(ang * 6. + tt * 1.8) - .05); p.y += low * low * .07 * sin(ang * 6. - tt * 2.6); }
      if (abs(part) > .05 && abs(part) < .5) { float s = sign(part); p.y += (.05 * sin(tt * 3. + s) + joy * (.2 + .13 * sin(tt * 11. + s * 1.6))) * smoothstep(.36, .5, abs(p.x)) + scare * .16; }
      if (part > .9 && part < 1.5) { p.y = .2 + (p.y - .2) * mix(1. + scare * .3, .1, blink); p.x = sign(p.x) * .125 + (p.x - sign(p.x) * .125) * (1. + scare * .22); } if (part > 1.5 && part < 2.5) p *= 1. - .12 * blink;
      if (part > 3.5) p.y = .055 + (p.y - .06) * (1. + scare * 1.7 + joy * .5) - scare * .02;
      p.x += sin(p.y * 4. - tt * 2.2) * .05 * low; p.z += cos(p.y * 3.4 - tt * 1.7) * .06 * low - low * low * .1;
      float sq = 1. + .035 * sin(tt * 2.4); p.y *= sq; p.xz /= sqrt(sq); p.xz *= 1. - suck * .45 * smoothstep(-.6, .6, p.y); p.y *= 1. + suck * .5;
      vec4 w = modelViewMatrix * vec4(p, 1.); n = normalMatrix * normal; e = -w.xyz; gl_Position = projectionMatrix * w; }`,
    fragmentShader: `uniform vec3 col; uniform float a, t, ph, lin, solid; varying vec3 n, e; varying float pt, h; ${LIN}
    void main(){ vec3 N = normalize(n + 1e-5), E = normalize(e + 1e-5); float nv = clamp(dot(N, E), 0., 1.), r = pow(1. - nv, 1.7); vec3 c; float al;
      if (pt < .5) { float sh = .5 + .5 * dot(N, normalize(vec3(-.4, .75, .5))); c = mix(col * .62, vec3(1.), .22 + .5 * sh * sh) ; c = mix(c, col, .28) + col * r * .75; c = mix(c, c * mix(col, vec3(1.), .3), .55 * solid); c += col * .1 * sin(h * 16. - t * 2.2 + ph) * (1. - solid); al = mix(.74, .97, r) * smoothstep(-.6, -.12, h); al = mix(al, 1., solid * .6); }
      else if (pt < 1.5) { c = mix(vec3(.07, .05, .2), vec3(.35, .3, .7), pow(1. - nv, 3.)); al = 1.; } else if (pt < 2.5) { c = vec3(1.); al = 1.; } else if (pt < 3.5) { c = vec3(1., .5, .62); al = .55 * nv; } else { c = vec3(.45, .1, .28); al = 1.; }
      gl_FragColor = vec4(outc(c), al * a); }` });
  const G = new THREE.Group(), body = new THREE.Mesh(ghostGeo(), m); body.renderOrder = 5; const hat = weld(kit, [{ k: def.hat }], hatMats); hat.children.forEach(q => { q.renderOrder = 6; q.castShadow = false; });
  { const h = def.hat; hat.position.set(h === 'bow' ? .2 : h === 'tophat' ? .07 : 0, h === 'bow' ? .47 : h === 'crownhat' ? .47 : h === 'nightcap' ? .4 : h === 'wizhat' ? .43 : .52, 0); hat.rotation.z = h === 'bow' ? -.5 : h === 'tophat' ? -.16 : 0; hat.scale.setScalar(h === 'bow' ? .9 : h === 'crownhat' ? .95 : h === 'tophat' ? .95 : 1); }
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex(), color: C(def.col), blending: THREE.AdditiveBlending, transparent: true, opacity: .3, depthWrite: false })); halo.scale.setScalar(2.5); halo.renderOrder = 4;
  G.add(halo, body, hat); G.scale.setScalar(def.size); G.visible = false; return { def, G, u, body, hat, halo, rot: 0 };
}
// one place for how a ghost moves its face and body, used by both screens. st: 1 out, 2 caught. prog 0..1: how far it is beamed in
export function poseGhost(g, t, dt, { a = 1, prog = 0, held = 0, joy = 0, look = 0, solid = 0 }) {
  const u = g.u, b = (t * .27 + g.def.i * .37) % 1; u.blink.value = b < .035 ? Math.sin(b / .035 * P) : 0; u.scare.value = damp(u.scare.value, held ? .5 + prog * .5 : 0, 10, dt); u.joy.value = damp(u.joy.value, joy, 6, dt); u.suck.value = damp(u.suck.value, held ? prog * .8 : 0, 10, dt); u.a.value = a; u.solid.value = solid;
  g.rot = damp(g.rot, look, 6, dt); g.G.rotation.set(Math.sin(t * 1.3 + g.def.i) * .06, g.rot + Math.sin(t * .9 + g.def.i * 2) * .22, Math.sin(t * 1.7 + g.def.i) * .08 + (held ? Math.sin(t * 34) * .07 : 0)); g.halo.material.opacity = a * (solid ? .0 : 1.) * (.24 + .06 * Math.sin(t * 2.3) + (held ? .3 : 0)); const y = 1 + u.suck.value * .5; g.hat.visible = a > .25; g.hat.position.y = (g.hy ??= g.hat.position.y) * y * (1 + .035 * Math.sin((t + u.ph.value) * 2.4));
}

// ---------- a room, on either screen ----------
// mats: { prop: [4 materials] or [1], shell(tex, kind) → material }. dyn: the things that move; animate(t, dt, E) moves them from the time and the ghosts' places only, so both screens agree.
export function buildRoom(kit, i, mats, lens, order) {
  const D = ROOMS[i], G = new THREE.Group(), list = D.props.slice(), dyn = {}, own = []; for (let k = 0; k < 8; k++) { const q = -HX + .65 + k * 1.3; for (const n of ['panel', 'crown']) { const y = n === 'crown' ? HT : 0; list.push(B(n, q, y), L(n, ZB + .65 + k * 1.3, y), R(n, ZB + .65 + k * 1.3, y)); if (lens) list.push({ k: n, p: [q, y, ZF], ry: P }); } }
  G.add(weld(kit, list, mats.prop));
  const pt = paper(D.wall), ft = planks(D.floor), ct = carpet(D.rug); own.push(pt, ft, ct); if (!lens) for (const q of [pt, ft, ct]) { q.colorSpace = THREE.SRGBColorSpace; q.anisotropy = 8; }
  const quad = (w, h, x, y, z, rx, ry, m, ru, rv) => { const g = new THREE.PlaneGeometry(w, h, 1, 1), a = g.attributes.uv; for (let k = 0; k < a.count; k++) a.setXY(k, a.getX(k) * ru, a.getY(k) * rv); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0, 'YXZ'); o.receiveShadow = !lens; G.add(o); return o; }, wm = mats.shell(pt, 1), fm = mats.shell(ft, 2), LZ = ZF - ZB, zc = (ZF + ZB) / 2;
  quad(HX * 2, HT, 0, HT / 2, ZB, 0, 0, wm, 7, 2.7); quad(LZ, HT, -HX, HT / 2, zc, 0, P / 2, wm, 7, 2.7); quad(LZ, HT, HX, HT / 2, zc, 0, -P / 2, wm, 7, 2.7); if (lens) quad(HX * 2, HT, 0, HT / 2, ZF, 0, P, wm, 7, 2.7);
  quad(HX * 2, LZ, 0, 0, zc, -P / 2, 0, fm, 2.6, 2.6); quad(HX * 2, LZ, 0, HT, zc, P / 2, 0, mats.shell(ft, 3), 2, 2); quad(5.4, 3.3, 0, .012, -4.5, -P / 2, 0, mats.shell(ct, 4), 1, 1);
  { // who hangs in the picture frames
    const fr = D.props.filter(q => q.k === 'frame'), pg = [], uv = []; fr.forEach((q, j) => { const g = new THREE.PlaneGeometry(.76, 1).translate(0, 0, .078).applyMatrix4(mtx(q)).toNonIndexed(), k = (j + i * 2) % 5; pg.push(...g.attributes.position.array); const u = g.attributes.uv.array; for (let n = 0; n < u.length; n += 2) uv.push((u[n] + k) / 5, u[n + 1]); }); if (fr.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pg, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); const pt2 = portraits(); own.push(pt2); if (!lens) pt2.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(g, mats.shell(pt2, lens ? 0 : 1)); m.receiveShadow = !lens; G.add(m); } }
  const mv = (id, k, p, o = {}) => { const g = weld(kit, [{ k }], mats.prop); g.position.set(...p); if (o.s) g.scale.setScalar(o.s); if (o.ry) g.rotation.y = o.ry; G.add(g); return dyn[id] = g; };
  if (i === 0) { mv('chand', 'chandelier', [0, 3.05, -4.6]); mv('helm', 'helmet', [-1.75, 1.68, -6.4]); mv('pend', 'pendulum', [HX - .37, 1.62, -4.4], { ry: -P / 2 }); }
  if (i === 1) { mv('book', 'book', [0, 1, -4]); BOOKS.forEach((p, k) => { mv('b' + k, 'book', p, { s: 1.15 }); const s = new THREE.Mesh(new THREE.PlaneGeometry(.26, .26), lens ? inkMat(own[own.push(tex(64, 64, x => symbol(x, k, 32, 32, 24, SYM[k][1]))) - 1], -1) : new THREE.MeshBasicMaterial({ map: own[own.push(tex(64, 64, x => symbol(x, k, 32, 32, 24, SYM[k][1]))) - 1], transparent: true, toneMapped: false })); s.position.z = .052; dyn['b' + k].add(s); dyn['s' + k] = s; }); }
  if (i === 2) { for (let k = 0; k < 3; k++) mv('c' + k, 'candle', [0, 1, -4], { s: 1.25 }); mv('keys', 'keywhite', [-.35, 0, -5.7], { ry: .16 }); }
  if (i === 3) { mv('horse', 'horse', [.35, 0, -5], { ry: .75, s: 1.15 }); mv('lid', 'lid', [3 + .07, .52, -5.7 - .35], { ry: -.22 }); mv('pend', 'pendulum', [-HX + .37, 1.62, -3.4], { ry: P / 2 }); }
  if (lens) {                                       // what only the phone can see
    const ink = (map, w, h, x, y, z, ry, near) => { own.push(map); const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), inkMat(map, near)); o.position.set(x, y, z); o.rotation.y = ry; o.renderOrder = 2; G.add(o); return o; }, w = (s, c, W, x, y, z, ry, near) => ink(writing(s, 512, 128, c), W, W / 4, x, y, z, ry, near);
    if (i === 0) { w('Boo!', '#8ff5e2', 1.7, 0, 3.45, ZB + .12, 0); w('up here', '#ffd84a', 1.1, 1.35, 2.75, -4.6, 0); w('← shhh…', '#ffe28a', 1.4, -HX + .12, 3.3, -5.6, P / 2); }
    if (i === 1 && order) { const o = ink(writing('', 640, 200, '#fff', x => { order.forEach((q, k) => { x.shadowColor = SYM[q][1]; symbol(x, q, 80 + k * 160, 84, 54, SYM[q][1]); x.shadowColor = x.fillStyle = '#dffcff'; x.font = '800 40px sans-serif'; x.textAlign = 'center'; x.fillText(k + 1, 80 + k * 160, 184); if (k < 3) { x.font = '800 44px sans-serif'; x.fillText('›', 160 + k * 160, 98); } }); }), 2.7, .84, HX - .1, 2.25, -4.35, -P / 2, .8); dyn.order = o; w('secret order  →', '#8ff5e2', 2, 3.3, 3.45, ZB + .4, 0, .85); }
    if (i === 2) w('♪ sing along ♫', '#d8b0ff', 2, 0, 3.6, ZB + .12, 0); if (i === 3) { w('the key? ← this way', '#ffd84a', 2.2, -2.3, 3.3, ZB + .12, 0, .85); w('goodnight', '#a8b8ff', 1.4, .95, 3.72, ZB + .15, 0); } if (i === 4) { w('one of us is real', '#ffe08a', 2.6, 0, 3.6, ZB + .12, 0); }
    if (D.key) { const k = mv('key', 'key', D.key, { s: 1.5 }); k.children[0].material = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.5, 1.8, 3) }); const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex(), color: 0xffd84a, blending: THREE.AdditiveBlending, transparent: true, opacity: .55, depthWrite: false })); h.scale.setScalar(1.1); k.add(h); }
  }
  const go3 = (o, x, y, z, k, dt) => { o.position.set(damp(o.position.x, x, k, dt), damp(o.position.y, y, k, dt), damp(o.position.z, z, k, dt)); };
  // E[id] = { p: Vector3, st, prog }, X = extras: { bk: which books are lit (bits), key: Vector3 or null, lid 0..1, piano 0..1 }
  function animate(t, dt, E, X) {
    if (i === 0) { const w = dyn.w0 = damp(dyn.w0 ?? 1, E.pip && E.pip.st === 1 ? 1 : .06, 1.2, dt); dyn.chand.rotation.set(Math.sin(t * 1.9) * .1 * w, 0, Math.sin(t * 2.3) * .2 * w); const r = dyn.w1 = damp(dyn.w1 ?? 1, E.dot && E.dot.st === 1 ? 1 : 0, 3, dt), c = t % 2.6, j = c < .8 ? Math.sin(c / .8 * P) : 0; dyn.helm.rotation.set(0, Math.sin(t * 24) * .3 * j * r, Math.sin(t * 31) * .14 * j * r); dyn.helm.position.y = 1.68 + Math.abs(Math.sin(t * 15)) * .1 * j * r; }
    if (dyn.pend) dyn.pend.rotation.z = Math.sin(t * P) * .16;
    if (i === 1) { const g = E.page; if (g && g.st === 1) { go3(dyn.book, g.p.x + .1, g.p.y - .12, g.p.z + .42, 12, dt); dyn.book.rotation.set(-.35 + Math.sin(t * 2.1) * .12, Math.sin(t * 1.1) * .4, Math.sin(t * 7) * .1); } else { go3(dyn.book, 3.35, .87, -4.25, 5, dt); dyn.book.rotation.set(-P / 2, 0, .6); }
      for (let k = 0; k < 4; k++) { const lit = X.bk >> k & 1, o = dyn['b' + k]; o.position.y = damp(o.position.y, BOOKS[k][1] + (lit ? .3 : Math.sin(t * 1.6 + k * 1.3) * .035), 6, dt); o.rotation.y = damp(o.rotation.y, lit ? TAU : Math.sin(t * .9 + k) * .14, 5, dt); } if (dyn.order) dyn.order.material.uniforms.on.value = damp(dyn.order.material.uniforms.on.value, X.bk === 15 ? .15 : 1, 3, dt); }
    if (i === 2) { ['do', 're', 'mi'].forEach((id, k) => { const g = E[id], o = dyn['c' + k]; if (g && g.st === 1) { go3(o, g.p.x + .34, g.p.y - .1, g.p.z + .3, 14, dt); o.rotation.z = Math.sin(t * 3 + k) * .16; } else { go3(o, -.75 + k * .4, 1.42 - k * .0, -5.62, 5, dt); o.rotation.z = 0; } }); dyn.keys.position.y = E.maestro && E.maestro.st !== 2 ? Math.sin(t * 13) * .008 : 0; }
    if (i === 3) { dyn.horse.rotation.x = Math.sin(t * 2.6) * .17 * (dyn.w0 = damp(dyn.w0 ?? 1, E.jack && E.jack.st === 1 ? 1.6 : .55, 2, dt)); dyn.lid.rotation.x = damp(dyn.lid.rotation.x, X.lid ? -1.9 : Math.max(0, Math.sin(t * 9)) * (t % 3 < .5 ? -.07 : 0), X.lid ? 9 : 20, dt); if (dyn.key) { dyn.key.visible = !!X.key; if (X.key) { go3(dyn.key, X.key.x, X.key.y + Math.sin(t * 2) * .04, X.key.z, 16, dt); dyn.key.rotation.y = t * 1.6; } } }
  }
  return { G, D, dyn, animate, dispose() { G.traverse(o => { if (o.geometry && o.geometry !== GEO) o.geometry.dispose(); if (o.isMesh && !mats.prop.includes(o.material)) o.material.dispose(); }); own.forEach(q => q.dispose()); } };
}
export function wispSprites(D) { return D.wisps.map(p => { const G = new THREE.Group(), m = (c, s, o) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex(), color: c, blending: THREE.AdditiveBlending, transparent: true, opacity: o, depthWrite: false })); q.scale.setScalar(s); G.add(q); return q; }; m(0xffd060, .95, .5); m(0xfff6d0, .3, 1); G.wings = [-1, 1].map(s => { const q = m(0xffe9a0, .34, .75); q.position.x = s * .14; return q; }); G.position.set(...p); return G; }); }
export const wispAt = (p, k, t, out) => out.set(p[0] + Math.sin(t * .9 + k * 2) * .28, p[1] + Math.sin(t * 1.7 + k) * .16, p[2] + Math.cos(t * .8 + k * 3) * .2);
