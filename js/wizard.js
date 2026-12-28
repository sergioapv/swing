// Wizard Duel: the phone is a wand. Hold A and draw a shape in the air, let go and the spell flies.
// Solo: a ladder of five wizards. With a second phone: 1 v 1, seen from the side.
import { THREE, view, ctx, inp, players, sfx, buzz, go, games, text, rrect, results, pop, toScreen, Particles, canvasTex, store, clamp, lerp, rand, pick,
  tone, noise, fx, audio, AC, PCOLORS, quality, padSound } from './core.js?v=38';
import { glow, reflections, sky, motes, dot, Rings } from './look.js?v=38';
import { loadModel, part, instances } from './assets.js?v=38';
import { Actor, warm, ease, damp } from './fighter.js?v=38';
import { Bar, hurt, plate, big, pill } from './fightui.js?v=38';
import { cloudSea, FightMusic } from './arena.js?v=38';
import { fit } from './ui.js?v=38';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c);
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

// ---------- scene: a rune terrace above the clouds, ringed by broken arches ----------
const FZ = -3.7, scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x141430, 14, 80);
const camera = new THREE.PerspectiveCamera(56, view.W / view.H, .05, 300);
const [kit, pipM] = await Promise.all([loadModel('wizard/arena.glb'), loadModel('wizard/pip.glb')]);
const SKY = sky(scene, { top: 0x060818, mid: 0x1a1c4a, low: 0x4a3a7a, sun: 0xcfd8ff, sunDir: [.3, .3, -.9], clouds: .46, cloudCol: 0x4a4a8a, sunSize: 2.6 }).material.uniforms, SEA = cloudSea(scene).uniforms;
reflections(scene, { top: 0x2a2c6a, mid: 0x5a4a90, ground: 0x1c1a2c, lamp: 0xc8d0ff, lampPower: 6, intensity: .6 });
const hemi = new THREE.HemisphereLight(0x8a90ff, 0x1a1420, 1); scene.add(hemi); const moon = new THREE.DirectionalLight(0xdfe4ff, 2.2); moon.position.set(-3.5, 7.5, 3.5); moon.target.position.set(0, .5, -3); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); Object.assign(moon.shadow.camera, { left: -5.5, right: 5.5, top: 5, bottom: -5, near: 1, far: 20 }); moon.shadow.bias = -.0008; moon.shadow.normalBias = .03; scene.add(moon, moon.target);
const rim = new THREE.PointLight(0xff5a8a, 40, 12, 1.5); rim.position.set(2.6, 3.4, FZ - 2.6); scene.add(rim); const fireL = [-1, 1].map(s => { const l = new THREE.PointLight(0xffa040, 18, 9, 1.6); l.position.set(s * 4.4, 2.2, FZ + .6); scene.add(l); return l; });
const spellL = new THREE.PointLight(0xffffff, 0, 9, 1.4); scene.add(spellL); const tipL = new THREE.PointLight(0xffffff, 2, 5); scene.add(tipL);
const glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.7, .6) }), flameM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 1.5, .5) }), runeM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
// a magic circle: rings, a star and strokes that look like letters but aren't any
function runes(seed, sides) { return canvasTex(512, 512, (c, w) => { let r = seed; const R = () => (r = (r * 16807) % 2147483647) / 2147483647; c.translate(w / 2, w / 2); c.strokeStyle = '#fff'; c.lineCap = 'round'; const ring = (q, l) => { c.lineWidth = l; c.beginPath(); c.arc(0, 0, q, 0, 7); c.stroke(); }; ring(246, 5); ring(200, 3); ring(120, 3); ring(112, 1.5); for (let i = 0; i < 28; i++) { c.save(); c.rotate(i / 28 * 6.2832); c.translate(0, -223); c.lineWidth = 3.4; c.beginPath(); for (let k = 0; k < 3; k++) { c.moveTo(R() * 20 - 10, R() * 28 - 14); c.lineTo(R() * 20 - 10, R() * 28 - 14); } c.stroke(); c.restore(); } c.lineWidth = 3; for (let q = 0; q < 2; q++) { c.beginPath(); for (let i = 0; i <= sides; i++) { const a = (i / sides + q / sides / 2) * 6.2832; i ? c.lineTo(Math.sin(a) * 196, -Math.cos(a) * 196) : c.moveTo(Math.sin(a) * 196, -Math.cos(a) * 196); } c.stroke(); } for (let i = 0; i < sides * 2; i++) { const a = i / sides / 2 * 6.2832; c.beginPath(); c.arc(Math.sin(a) * 160, -Math.cos(a) * 160, 13, 0, 7); c.stroke(); } }); }
const RT = [runes(77, 3), runes(991, 4)];
{ const G = new THREE.Group(); G.position.z = -2.6; scene.add(G); const f = part(kit, 'floor').clone(); G.add(f); f.traverse(o => { o.castShadow = false; });
  const inst = (n, pl, m, sh = false) => { const s = part(kit, n).clone(); s.traverse(o => { if (o.isMesh) { o.castShadow = sh; if (m) o.material = m; } }); const I = instances(s, pl); I.children.forEach(q => { q.frustumCulled = false; }); G.add(I); return I; }, around = (a, r, o = {}) => ({ p: [Math.sin(a) * r, 0, -Math.cos(a) * r], ry: -a, ...o });
  inst('arch', [around(0, 8.5, { s: 1.1 }), around(-.92, 8.5), around(1.4, 8.5), around(-1.75, 8.5)]); inst('archb', [around(.48, 8.5), around(-.46, 8.5, { ry: .46 + Math.PI }), around(.94, 8.5), around(-1.35, 8.5)]);
  inst('crystal', [around(-.6, 6.6, { s: .8 }), around(.68, 6.8, { s: 1, ry: 1 }), around(-1.15, 6.9, { s: 1.2, ry: 2 }), around(1.2, 6.6, { s: .9, ry: 3 }), around(-.2, 9.8, { s: 1.6, ry: 1 }), around(.24, 10.2, { s: 2, ry: 4 })]);
  const bz = [-1, 1].flatMap(s => [{ p: [s * 4.4, 0, FZ + 3.2] }, { p: [s * 2.9, 0, FZ - 1.6] }]); inst('brazier', bz); G.userData.fire = inst('fire', bz, flameM);
  const cs = Array.from({ length: 34 }, (_, i) => { const s = i % 2 ? 1 : -1; return { p: [s * rand(1.9, 6.5), rand(2, 5.2), rand(-7.5, 1.2)], s: rand(.9, 1.5) }; }); G.userData.can = [inst('candle', cs), inst('flame', cs, glowM)];
  G.userData.books = inst('book', Array.from({ length: 13 }, (_, i) => { const s = i % 2 ? 1 : -1; return { p: [s * rand(2.6, 6), rand(1.8, 4.6), rand(-7, .5)], ry: rand(0, 6), rx: rand(-.3, .5), s: rand(.9, 1.5) }; }));
  scene.userData.G = G; for (const [r, k, y] of [[3.3, 0, .012], [7.9, 1, .008]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), runeM.clone()); m.material.map = RT[k]; m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 1; G.add(m); (G.userData.runes = G.userData.runes || []).push(m); } }
motes(scene, 200, [-8, 8, .2, 6, -10, 1], { size: .035, opacity: .8, color: 0xd8e0ff });
const parts = new Particles(scene, 700, true), smoke = new Particles(scene, 120, false), rings = new Rings(scene, 10);
// circles that open in the air when someone casts
const sigils = Array.from({ length: 4 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: RT[i % 2], transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.visible = false; m.userData = { k: 0, hold: false, r: 1 }; scene.add(m); return m; });
function sigil(i, p, col, r, hold = false) { const m = sigils[i]; m.position.copy(p); m.material.color.set(col).multiplyScalar(1.6); m.visible = true; Object.assign(m.userData, { r, hold, k: hold ? m.userData.k * (m.userData.hold ? 1 : 0) : .55 }); return m; }

// ---------- rivals ----------
const actors = {}, busy = {}, SPR = { frost: [['hair0', 'hair1', 'hair2', 'hair3']], crimson: [['cape0', 'cape1', 'cape2', 'cape3', 'cape4']] };
function make(id, m) { const a = actors[id] = new Actor(m, { springs: SPR[id] || [] }), st = a.staff = part(kit, 'staff').clone(); a.orbM = new THREE.MeshBasicMaterial({ color: 0xffffff }); const orb = a.orb = new THREE.Mesh(new THREE.IcosahedronGeometry(.06, 3), a.orbM); orb.position.y = .72; a.st = new THREE.Group(); a.st.add(st, orb); a.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); a.halo.position.y = .72; a.st.add(a.halo); a.show = v => { a.g.visible = a.st.visible = v; a.fresh = a.fresh || v; }; a.h = V(-.3, 1.1, .25); a.u = V(0, 1, 0); a.h2 = V(.3, 1, .1); a.show(false); scene.add(a.g, a.st); return a; }
make('pip', pipM); function actor(id) { if (actors[id]) return actors[id]; if (!busy[id]) busy[id] = loadModel('wizard/' + id + '.glb').then(m => { const a = make(id, m); a.show(true); a.g.position.y = -50; a.st.position.y = -50; warm(scene, camera); a.show(false); a.g.position.y = 0; }).catch(() => { busy[id] = null; }); return null; }
// your wand (first person)
const wand = new THREE.Group(), wandTip = new THREE.Object3D(), tipM = new THREE.MeshBasicMaterial({ color: 0xffffff }); { const w = part(kit, 'wand').clone(), t = part(kit, 'wandtip').clone(); t.traverse(o => { if (o.isMesh) o.material = tipM; }); const g = new THREE.Group(); g.add(w, t); g.rotation.y = Math.PI; g.scale.setScalar(1.15); wand.add(g); wandTip.position.z = -.56; wand.add(wandTip); g.traverse(o => { if (o.isMesh) o.castShadow = false; }); scene.add(wand); } const tipHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); wandTip.add(tipHalo);

// ---------- spells you can see ----------
const NZ = 'float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); } float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y), mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }', uT = { value: 0 };
const fireM = new THREE.ShaderMaterial({ transparent: true, uniforms: { t: uT }, vertexShader: `uniform float t; varying float n; varying vec3 N, E; ${NZ} void main(){ n = n3(position * 9. + vec3(0., -t * 5., t * 2.)) * .65 + n3(position * 22. - t * 6.) * .35; vec3 p = position * (1. + n * .75); N = normalMatrix * normal; vec4 q = modelViewMatrix * vec4(p, 1.); E = -q.xyz; gl_Position = projectionMatrix * q; }`, fragmentShader: 'varying float n; varying vec3 N, E; void main(){ float f = clamp(dot(normalize(N), normalize(E)), 0., 1.); float k = n * .8 + (1. - f) * .5; vec3 c = mix(vec3(3.2, 2.4, 1.), vec3(2.6, .7, .08), smoothstep(.25, .6, k)); c = mix(c, vec3(.7, .06, .02), smoothstep(.6, 1., k)); gl_FragColor = vec4(c, smoothstep(1.15, .8, k)); }' });
const iceM = new THREE.MeshPhysicalMaterial({ color: 0xaee8ff, emissive: 0x2a9ae0, emissiveIntensity: .9, roughness: .08, metalness: 0, clearcoat: 1, flatShading: true });
// a jagged ribbon of lightning between two points, new shape every few frames
class Bolt {
  constructor() { this.n = 18; this.w = 3; const N = this.n * 2 * this.w, idx = []; this.pos = new Float32Array(N * 3); const uv = new Float32Array(N); for (let b = 0; b < this.w; b++) for (let i = 0; i < this.n; i++) { const a = (b * this.n + i) * 2; uv[a] = -1; uv[a + 1] = 1; if (i < this.n - 1) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } this.g = new THREE.BufferGeometry(); this.g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.g.setAttribute('s', new THREE.BufferAttribute(uv, 1)); this.g.setIndex(idx);
    this.m = new THREE.Mesh(this.g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { o: { value: 1 } }, vertexShader: 'attribute float s; varying float S; void main(){ S = s; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float o; varying float S; void main(){ float d = abs(S); gl_FragColor = vec4(mix(vec3(.75, .4, 1.6), vec3(2.4), smoothstep(.28, .06, d)), o * (smoothstep(1., 0., d) * .55 + smoothstep(.3, .1, d))); }' })); this.m.frustumCulled = false; this.m.visible = false; this.t = 0; this.life = 0; this.jit = Array.from({ length: this.n * this.w }, () => [0, 0]); scene.add(this.m); }
  set(a, b, w = .09, amp = .22) { const d = _v1.subVectors(b, a), L = d.length() || 1; d.divideScalar(L); _v2.subVectors(camera.position, a).normalize(); const s = _v3.crossVectors(d, _v2).normalize(), u = _v4.crossVectors(s, d); if (uT.value - this.t > .04 || uT.value < this.t) { this.t = uT.value; for (let i = 0; i < this.jit.length; i++) { this.jit[i][0] = rand(-1, 1); this.jit[i][1] = rand(-1, 1); } } let o = 0; for (let k = 0; k < this.w; k++) for (let i = 0; i < this.n; i++) { const f = i / (this.n - 1), e = Math.sin(f * Math.PI) ** .6 * amp * (k ? 1.7 : 1) * Math.min(1, L), j = this.jit[k * this.n + i], x = a.x + d.x * L * f + (s.x * j[0] + u.x * j[1]) * e, y = a.y + d.y * L * f + (s.y * j[0] + u.y * j[1]) * e, z = a.z + d.z * L * f + (s.z * j[0] + u.z * j[1]) * e, q = w * (k ? .4 : 1); this.pos[o++] = x - s.x * q; this.pos[o++] = y - s.y * q; this.pos[o++] = z - s.z * q; this.pos[o++] = x + s.x * q; this.pos[o++] = y + s.y * q; this.pos[o++] = z + s.z * q; } this.g.attributes.position.needsUpdate = true; this.m.visible = true; }
}
const _v1 = V(), _v2 = V(), _v3 = V(), _v4 = V(), bolts = Array.from({ length: 4 }, () => new Bolt()), strikes = [new Bolt(), new Bolt()];
const shotPool = { fire: [], ice: [], bolt: [] };
function shotBody(id) { const p = shotPool[id].pop(); if (p) { p.visible = true; return p; } const S = SPELLS[id], g = new THREE.Group(), core = new THREE.Group(); if (id === 'fire') core.add(new THREE.Mesh(new THREE.IcosahedronGeometry(.17, 5), fireM)); else if (id === 'ice') { for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(.055, i ? .26 : .42, 6), iceM), a = i * 1.047; c.rotation.set(Math.PI / 2 + (i ? Math.sin(a) * .7 : 0), 0, i ? Math.cos(a) * .7 : 0); c.position.set(i ? Math.cos(a) * .08 : 0, i ? Math.sin(a) * .08 : 0, 0); core.add(c); } } else core.add(new THREE.Mesh(new THREE.IcosahedronGeometry(.08, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2, 3.2) }))); const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot(), color: C(S.col).multiplyScalar(.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(id === 'bolt' ? .8 : .95); g.add(core, halo); g.userData = { core, id }; scene.add(g); return g; }
// ice that grows out of the floor where a frost spell lands
const spikes = new THREE.InstancedMesh(new THREE.ConeGeometry(.13, 1, 6).translate(0, .5, 0), iceM, 24); spikes.frustumCulled = false; spikes.count = 0; scene.add(spikes); const spk = [{ t: 9, p: V() }, { t: 9, p: V() }], _m4 = new THREE.Matrix4(), _qq = new THREE.Quaternion(), _ee = new THREE.Euler(), _sc = V();
// shield bubble: hexagons that light up
const bubble = () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { o: { value: 0 }, t: { value: 0 }, h: { value: 0 } }, vertexShader: 'varying vec3 n, e, p; void main(){ p = position; n = normalMatrix * normal; vec4 q = modelViewMatrix * vec4(position, 1.); e = -q.xyz; gl_Position = projectionMatrix * q; }',
  fragmentShader: `uniform float o, t, h; varying vec3 n, e, p; float hx(vec2 u){ const vec2 s = vec2(1., 1.7320508); vec4 c = floor(vec4(u, u - vec2(.5, 1.)) / s.xyxy) + .5; vec4 g = vec4(u - c.xy * s, u - (c.zw + .5) * s); vec2 q = dot(g.xy, g.xy) < dot(g.zw, g.zw) ? g.xy : g.zw; q = abs(q); return max(dot(q, s * .5), q.x); } void main(){ float f = 1. - abs(dot(normalize(n), normalize(e))), a = atan(p.x, p.z + 1e-4); float d = hx(vec2(a * 2.4, p.y * 2.6 + t * .15)); float w = .5 + .5 * sin(p.y * 6. - t * 5.); vec3 c = mix(vec3(.2, 1., .55), vec3(.85, 1., .9), h + smoothstep(.44, .5, d) * .5); gl_FragColor = vec4(c * (1. + h), o * (f * f * .75 + smoothstep(.42, .5, d) * (.16 + .3 * w) * (.4 + f) + h * .3)); }` })); m.visible = false; scene.add(m); return m; };
const domes = [bubble(), bubble()];

const LADDER = [
  { id: 'pip', name: 'Pip the Apprentice', hp: 50, trim: 0xa8e05a, wind: 2.3, gap: [2.0, 3.0], smart: .1, word: 'I practised this. Mostly.', sky: [0x04141c, 0x0e3a4a, 0x5a9a7a, 0x4a7a7a], key: 0xd8f0e0, rune: 0x9aff8a },
  { id: 'moss', name: 'Mossbeard', hp: 65, trim: 0xffb03a, wind: 1.95, gap: [1.6, 2.5], smart: .3, word: 'Mind the mushrooms, please.', sky: [0x0c0a1c, 0x4a2a4a, 0xe08a4a, 0xa05a4a], key: 0xffdcb0, rune: 0xffc05a },
  { id: 'frost', name: 'Lady Frost', hp: 75, trim: 0x8ae8ff, wind: 1.65, gap: [1.3, 2.1], smart: .45, word: 'You look warm. I can help.', sky: [0x030a24, 0x0e3a7a, 0x7ac8f0, 0x5a9ad0], key: 0xe0f2ff, rune: 0x8ae8ff },
  { id: 'crimson', name: 'The Crimson Mage', hp: 85, trim: 0xff5a4a, wind: 1.4, gap: [1.0, 1.8], smart: .6, word: 'I shall enjoy this enormously!', sky: [0x10040c, 0x5a0e24, 0xff6a3a, 0xa03030], key: 0xffd0b8, rune: 0xff7a5a },
  { id: 'null', name: 'Archmage Null', hp: 105, trim: 0xc88aff, wind: 1.2, gap: [.8, 1.4], smart: .75, word: '. . .', sky: [0x020108, 0x1a0c40, 0x7a4ad0, 0x3a2a7a], key: 0xe0d0ff, rune: 0xc88aff }
];
const _p = V(), _f = V(), _h = V(), _g = V(), POLE_R = V(-.7, -.7, -.3), POLE_L = V(.7, -.7, -.3);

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
      'Two phones? It’s a duel: Player 1 against Player 2.'
    ]
  },
  enter() { this.level = 0; parts.clear(); smoke.clear(); this.bars = this.bars || [new Bar(), new Bar()]; this.reset(0); this.state = 'wait';
    if (!this.warmed) { this.warmed = true; const b = ['fire', 'ice', 'bolt'].map(shotBody); [...sigils, ...domes, ...bolts.map(x => x.m), ...strikes.map(x => x.m)].forEach(m => { m.visible = true; }); warm(scene, camera); [...sigils, ...domes, ...bolts.map(x => x.m), ...strikes.map(x => x.m)].forEach(m => { m.visible = false; }); b.forEach(g => { g.visible = false; shotPool[g.userData.id].push(g); }); for (const L of LADDER) actor(L.id); } },
  exit() { if (this.music) { this.music.stop(); this.music = null; } },
  setLook(L) { const [a, b, c, d] = L.sky; SKY.top.value.set(a); SKY.mid.value.set(b); SKY.low.value.set(c); SKY.cc.value.set(d); SKY.sun.value.set(L.key).multiplyScalar(.55); SEA.a.value.set(c).multiplyScalar(.75); SEA.b.value.set(b).multiplyScalar(.8); SEA.s.value.set(L.key); SEA.sd.value.set(.3, .3, -.9); scene.fog.color.set(b).lerp(_c1.set(c), .4); hemi.color.set(d).lerp(_c1.set(0xffffff), .35); hemi.groundColor.set(b); moon.color.set(L.key); rim.color.set(L.trim); scene.userData.G.userData.runes.forEach(m => m.material.color.set(L.rune)); this.look = L; },
  reset(level) {
    this.duo = !!players[1].active; const L = LADDER[level]; for (const s of this.shots || []) this.free(s);
    Object.assign(this, { level, state: 'count', t: this.duo ? 2.6 : 3.4, tt: 0, shots: [], score: level ? this.score : 0, combo: 0, foeSt: { k: 'idle', t: rand(1.2, 2) }, strokes: [null, null], best: false, ghost: null, slowK: 0, clashT: 0,
      W: [0, 1].map(i => ({ hp: 100, max: 100, cd: 0, shield: 0, slow: 0, healCd: 0, hurt: 0, cast: 0, last: null, i, fall: 0, sh: 0 })) });
    if (!this.duo) { const w = this.W[1]; w.hp = w.max = L.hp; if (level) this.W[0].hp = clamp(this.keep + 35, 0, 100); }
    this.setLook(this.duo ? LADDER[4] : L); this.bars.forEach((b, i) => b.reset(this.W[i].hp / this.W[i].max)); wand.visible = !this.duo; sigils.forEach(m => { m.visible = false; }); this.cast2 = this.duo ? ['crimson', 'frost'] : [null, L.id]; for (const a of Object.values(actors)) a.show(false);
    if (this.duo) { camera.position.set(0, 2.0, 4.6); camera.lookAt(0, 1.5, -2); } else { camera.position.set(0, 1.65, 1.2); camera.lookAt(0, 1.6, FZ); } camera.updateMatrixWorld();
  },
  body(i) { const id = this.cast2[i]; return id ? actor(id) : null; },
  begin() { audio(); if (AC && !this.music) this.music = new FightMusic(40, 84); this.reset(0); },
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
  tipOf(i, out = V()) { const b = this.body(i); if (b) return b.orb.getWorldPosition(out); return i ? out.set(0, 2, FZ) : wandTip.getWorldPosition(out); },
  chest(i) { const b = this.body(i); return b ? V(b.g.position.x, b.sh * .92, b.g.position.z + (this.duo ? 0 : .2)) : V(0, 1.45, .7); },
  cast(i, id) {
    const w = this.W[i], S = SPELLS[id], p = this.tipOf(i), me = i && !this.duo; if (w.cd > 0) return; w.cd = .3; w.cast = 1; w.last = id;
    const sg = sigil(i, p, S.col, me ? 1.5 : this.duo ? 1.3 : .85); this.duo ? sg.rotation.set(0, Math.PI / 2 * (i ? 1 : -1) * .75, 0) : sg.quaternion.copy(camera.quaternion);
    rings.spawn(p, { color: S.col, r: me ? .8 : .4, d: .35, quat: camera.quaternion }); parts.spawn(p, 18, [S.col, S.c2], 2, .022, 0, .5); buzz(30, this.duo ? i : 0); padSound(this.duo ? i : 0, { f: 500, f2: 1200, d: .14, vol: .35, type: 'triangle' });
    if (id === 'shield') { w.shield = 1.9; w.cd = .55; tone(520, .5, { vol: .2, f2: 780 }); tone(784, .6, { vol: .15 }); return; }
    if (id === 'heal') { if (w.healCd > 0) { this.say(i, 'Heal in ' + Math.ceil(w.healCd) + ' s', '#ffb8d8'); return; } w.healCd = 7; w.hp = Math.min(w.max, w.hp + 18); this.say(i, '+18', SPELLS.heal.col); [523, 659, 784, 1047].forEach((f, k) => tone(f, .35, { vol: .14, delay: k * .07 })); w.glow = 1.2; return; }
    if (id === 'fire') { noise(.5, { f: 500, f2: 1400, q: .7, vol: .5 }); tone(90, .5, { vol: .4, f2: 50 }); } else if (id === 'ice') { [1800, 2400, 3000].forEach((f, k) => tone(f, .25, { vol: .08, delay: k * .04 })); noise(.3, { f: 5000, type: 'highpass', vol: .2 }); } else { noise(.12, { f: 3000, vol: .7 }); tone(900, .2, { type: 'sawtooth', vol: .12, f2: 200 }); }
    const g = shotBody(id); this.shots.push({ i, id, k: 0, from: p.clone(), to: this.chest(1 - i), g, core: g.userData.core, sp: 1 / S.time, pow: 1, side: rand(-1, 1), bolt: id === 'bolt' ? bolts.find(b => !b.m.visible) : null });
  },
  say(i, s, col) { const x = this.duo ? view.W * (i ? .75 : .25) : view.W / 2; pop(x, view.H * (i && !this.duo ? .3 : .55), s, col, view.H * .06); },
  burst(p, id, n = 40) { const S = SPELLS[id], q = quality.high ? 1 : .5; parts.spawn(p, n * q, [S.col, S.c2, '#ffffff'], 5, .032, id === 'fire' ? 1 : -4, .8); rings.spawn(p, { color: S.col, r: 1.2, d: .4, quat: camera.quaternion }); if (id === 'fire') smoke.spawn(p, 10 * q, ['#3a2a30', '#5a4448'], 1.4, .16, 1.2, .9); this.boomL = 1; spellL.color.set(S.col); spellL.position.copy(p); spellL.position.z += .4; },
  free(s) { s.g.visible = false; shotPool[s.id].push(s.g); if (s.bolt) s.bolt.m.visible = false; }, drop(s) { const k = this.shots.indexOf(s); if (k < 0) return; this.free(s); this.shots.splice(k, 1); },
  hit(s) {
    const v = 1 - s.i, w = this.W[v], S = SPELLS[s.id], p = s.g.position.clone(); this.burst(p, s.id, 60); this.drop(s);
    if (w.shield > 0) { w.shield = Math.max(.15, w.shield - .8); w.sh = 1; this.say(v, 'Shielded', SPELLS.shield.col); tone(660, .3, { vol: .25, f2: 440 }); tone(990, .4, { vol: .12 }); buzz(30, this.duo ? v : 0); fx.hit(.4, { stop: .03 }); if (!v) this.score += 40; return; }
    const crit = s.pow > 1, d = Math.round(S.dmg * s.pow * (s.i || this.duo ? 1 : 1 + Math.min(.6, this.combo * .1))); w.hp = Math.max(0, w.hp - d); w.hurt = 1; if (s.id === 'ice') w.slow = 2.2; const b = this.body(v); if (b) b.flash = .8; const seen = v || this.duo;
    if (s.id === 'ice' && seen) { spk[v].t = 0; spk[v].p.set(p.x, 0, b ? b.g.position.z : p.z); noise(.4, { f: 6000, type: 'highpass', vol: .3 }); } if (s.id === 'bolt') { strikes[v].life = .3; strikes[v].a = V(p.x + rand(-1, 1), 9, p.z - 1); strikes[v].b = V(p.x, seen ? .1 : 1, p.z); this.flashW = 1; noise(.7, { f: 200, vol: .6 }); }
    sfx.boom(); fx.hit(v && !this.duo ? .9 : 1.2, { stop: .07, dir: [v ? .4 : -.4, .5] }); buzz(v && !this.duo ? 60 : 220, this.duo ? v : 0); this.say(v, '−' + d + (crit ? ' overpowered!' : ''), v && !this.duo ? '#ffd84a' : '#ff8c8c');
    if (!this.duo) { if (v) { this.combo++; this.score += d * 10; } else this.combo = 0; }
    if (w.hp <= 0) this.down(v);
  },
  down(v) {
    fx.slow(1.1, .25); this.shots.slice().forEach(s => this.drop(s)); this.strokes = [null, null]; this.burst(this.chest(v), 'bolt', 90); this.fallT = 0; this.fell = v;
    if (this.duo) { this.state = 'fall'; this.t = 2; this.win = 1 - v; sfx.cheer(); return; }
    if (v) { this.score += 300 + Math.round(this.W[0].hp * 3); this.keep = this.W[0].hp; sfx.cheer(); if (this.level < 4) { this.state = 'next'; this.t = 3; return; } this.won = true; } else { this.won = false; sfx.buzzer(); }
    this.state = 'fall'; this.t = v ? 2 : 1; this.best = this.score > store.get('wizard'); if (this.best) store.set('wizard', this.score);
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
    this.t += this.state === 'over' ? dt : -dt; this.tt += dt; if (this.ghost && (this.ghost.t -= dt) <= 0) this.ghost = null;
    if (this.state === 'count') { if (!this.body(1) || (this.duo && !this.body(0))) this.t = Math.max(this.t, 1.2); if (this.t <= 0) { this.state = 'fight'; tone(880, .2, { vol: .25 }); } } if (this.state === 'next' && this.t <= 0) this.reset(this.level + 1); if (this.state === 'fall' && this.t <= 0) { this.state = 'over'; this.t = 0; }
    for (const w of this.W) { w.cd -= dt * (w.slow > 0 ? .5 : 1); w.shield -= dt; w.slow -= dt; w.healCd -= dt; w.hurt = Math.max(0, w.hurt - dt * 2.5); w.cast = Math.max(0, w.cast - dt * 3); w.sh = Math.max(0, w.sh - dt * 3); }
    for (const i of [0, 1]) { const s = this.strokes[i], p = players[i]; if (!s) continue; s.t += dt; const l = s.p[s.p.length - 1]; if (!l || Math.hypot(p.rx - l[0], p.ry - l[1]) > 3) s.p.push([p.rx, p.ry]); if (s.p.length > 600) s.p.shift(); parts.spawn(this.tipOf(i, _p), 1, ['#ffffff', '#c8b8ff', '#ffd84a'], .5, .012, -1, .5); }
    if (this.state === 'fight') { this.think(dt); this.fly(dt, t); }
    this.animate(dt, t);
  },
  idle(dt, t) { this.animate(dt, t); },
  fly(dt, t) {
    for (const s of this.shots.slice()) {
      if (!this.shots.includes(s)) continue; s.k += dt * s.sp; const k = s.k, p = s.g.position; p.lerpVectors(s.from, s.to, k); p.y += Math.sin(k * Math.PI) * (s.id === 'fire' ? .5 : .15); p.x += Math.sin(k * Math.PI) * s.side * (this.duo ? 0 : .35);
      s.g.scale.setScalar((s.pow > 1 ? 1.6 : 1) * Math.min(1, k * 6 + .3)); if (s.id === 'ice') { s.core.lookAt(s.to); s.core.rotateZ(t * 9); } else if (s.id === 'fire') s.core.rotation.set(t * 3, t * 2, 0); const S = SPELLS[s.id]; parts.spawn(p, s.id === 'fire' ? 4 : 2, [S.col, S.c2], .7, s.id === 'fire' ? .045 : .024, s.id === 'fire' ? 1.5 : 0, s.id === 'fire' ? .5 : .6); if (s.id === 'fire' && Math.random() < dt * 14) smoke.spawn(p, 1, ['#3a2a30'], .3, .1, .8, .8);
      if (s.bolt) { _p.lerpVectors(s.from, s.to, Math.max(0, k - .4)); _p.y += .1; s.bolt.set(_p, p, .07 * (s.pow > 1 ? 1.5 : 1)); s.bolt.m.material.uniforms.o.value = 1; }
      const o = this.shots.find(q => q.i !== s.i && q.k + s.k >= 1 && q.k < 1);
      if (o) { const mid = p.clone().lerp(o.g.position, .5), a = SPELLS[s.id].beats === o.id ? s : SPELLS[o.id].beats === s.id ? o : null; this.burst(mid, o.id); this.burst(mid, s.id); rings.spawn(mid, { color: 0xffffff, r: 1.3, d: .45, quat: camera.quaternion }); fx.hit(.9, { stop: .06 }); fx.slow(.25, .4); this.clashT = 1; sfx.clang();
        if (!a) { this.drop(s); this.drop(o); pop(view.W / 2, view.H * .4, 'Clash!', '#ffffff', view.H * .07); } else { this.drop(a === s ? o : s); a.pow = 1.5; pop(view.W / 2, view.H * .4, SPELLS[a.id].name + ' wins!', SPELLS[a.id].col, view.H * .075); if (!a.i && !this.duo) { this.score += 120; } } if (!this.shots.includes(s)) continue; }
      if (s.k >= 1) this.hit(s);
    }
  },
  // hands, staff and body of one wizard
  pose(a, i, dt, t) {
    const w = this.W[i], F = this.foeSt, sh = a.sh, wind = !this.duo && this.state === 'fight' && F.k === 'wind' ? clamp(1 - F.t / F.dur, 0, 1) : 0, g = a.g, col = wind ? SPELLS[F.id].col : w.last && w.cast > 0 ? SPELLS[w.last].col : null, dead = this.fell === i && (this.state === 'next' || this.state === 'fall' || this.state === 'over') ? clamp((this.fallT || 0) / .5, 0, 1) : 0, id = this.cast2[i], big_ = sh / 1.42;
    if (this.duo) { _f.set(0, 0, -1).applyQuaternion(players[i].q); _g.set(-_f.x, _f.y, -_f.z); _h.set(-.2, sh - .06, .06).addScaledVector(_g, .44); _g.y += .35; _g.normalize(); }
    else if (w.cast > .25 && w.last && w.last !== 'shield' && w.last !== 'heal') { _h.set(-.12, sh + .02, .55); _g.set(.05, .55, .85).normalize(); }
    else if (wind || w.shield > 0) { const q = w.shield > 0 ? 1 : ease.out(wind * 2); _h.set(-.34, sh + .06 + q * .1, .26 + Math.sin(t * 11) * .012); _g.set(-.06, 1, .12 - q * .1).normalize(); }
    else { _h.set(-.36 * big_, sh - .34 * big_ + Math.sin(t * 1.4) * .015, .27); _g.set(-.08, 1, .1 + Math.sin(t * .9) * .05).normalize(); }
    if (dead) { _h.y -= dead * .5; _g.set(-.5, .7, .4).normalize(); } const r = 1 - Math.exp(-dt * (this.duo ? 22 : 13)); a.h.lerp(_h, r); a.u.lerp(_g, r).normalize(); a.hand('R', a.h, POLE_R, a.u);
    if (wind) _h.set(.34, sh + .02 + Math.sin(t * 7) * .04, .3 + Math.cos(t * 7) * .04); else if (w.cast > .2) _h.set(.3, sh - .1, .44); else _h.set(.3 * big_, sh - .42 * big_ + Math.sin(t * 1.4 + 1) * .02, .16); a.h2.lerp(_h, 1 - Math.exp(-dt * 9)); a.hand('L', a.h2, POLE_L);
    const hu = w.hurt * w.hurt; a.L.spine.set(.03 - hu * .5 - wind * .1 + w.cast * .16 + dead * .5, Math.sin(t * .8 + i) * .05, 0); a.L.chest.set(-hu * .25, -.12 * w.cast + Math.sin(t * .7) * .06, 0); a.L.head.set(-hu * .4 + dead * .35, Math.sin(t * .9 + i) * .08, Math.sin(t * 1.1) * .04); a.crouch = damp(a.crouch, .02 + Math.sin(t * 1.6 + i * 2) * .012 + wind * .05 + dead * .35, 10, dt); a.offZ = damp(a.offZ, -hu * .14 + w.cast * .06, 14, dt);
    a.look = this.duo ? null : camera.position; const m = a.mood; m.brow = hu > .1 ? -.7 : wind ? .9 : .2; m.lift = hu > .1 ? .8 : 0; m.mouth = wind ? .5 + .4 * Math.sin(t * 16) : hu > .1 ? .9 : 0; m.lid = dead ? .8 : .1; a.stance.w = 1.1; a.stance.d = .06; a.stand(dt); a.update(dt, t);
    if (w.slow > 0) for (const n in a.mats) if (!n.startsWith('glow')) a.mats[n].emissive.setRGB(.02, .1 * Math.min(1, w.slow), .24 * Math.min(1, w.slow)); else if (!a.flash) a._fl = true;
    if (w.slow <= 0 && w.wasSlow) for (const n in a.mats) if (!n.startsWith('glow')) a.mats[n].emissive.setScalar(0); w.wasSlow = w.slow > 0;
    g.updateMatrixWorld(); a.st.position.copy(a.h).addScaledVector(a.u, 0); g.localToWorld(a.st.position); a.st.quaternion.setFromUnitVectors(_g.set(0, 1, 0), _f.copy(a.u).applyQuaternion(g.quaternion)); a.st.scale.setScalar(Math.min(1.1, big_)); const pw = 1 + wind * 1.5 + w.cast + (wind ? Math.sin(t * 26) * .15 : 0); a.orb.scale.setScalar(pw); a.orbM.color.set(col || LADDER.find(l => l.id === id).trim).multiplyScalar(1.5 + wind); a.halo.material.color.set(col || LADDER.find(l => l.id === id).trim); a.halo.scale.setScalar(.32 * pw + wind * .3); a.st.updateMatrixWorld(true);
    if (wind) { this.tipOf(i, _p); const S = SPELLS[F.id]; if (Math.random() < dt * 40) { const q = _p.clone().add(V(rand(-1, 1), rand(-1, 1), rand(-.3, .6)).multiplyScalar(.5)); parts.spawn(q, 1, [S.col, S.c2], .3, .025, 0, .4); } const s = sigil(2, _p.set(g.position.x, sh * .95, g.position.z + .62), S.col, 1.75, true); s.quaternion.copy(camera.quaternion); s.userData.k = Math.min(1, s.userData.k + dt * 3); const f = sigil(3, _p.set(g.position.x, .03, g.position.z), S.col, 2.6, true); f.rotation.x = -Math.PI / 2; f.userData.k = s.userData.k; }
    const gone = dead && !this.duo ? clamp((this.fallT - .9) / .25, 0, 1) : 0; g.scale.setScalar(1 - gone * .98); a.st.visible = gone < 1; if (gone && !this.poof) { this.poof = true; _p.set(g.position.x, 1, g.position.z); smoke.spawn(_p, 40, ['#d8d0f0', '#a8a0d0', '#ffffff'], 2.6, .2, .8, 1.1); parts.spawn(_p, 60, ['#ffd84a', '#ffffff', '#c88aff'], 4, .03, 1, 1.2); noise(.4, { f: 900, f2: 200, vol: .5 }); tone(700, .3, { vol: .2, f2: 1400 }); } if (!gone) this.poof = false;
  },
  animate(dt, t) {
    uT.value = t % 1000; SEA.t.value = t; parts.update(dt); smoke.update(dt); rings.update(dt); if (this.fallT != null) this.fallT += dt; const G = scene.userData.G.userData; G.runes.forEach((m, i) => { m.rotation.z += dt * (i ? -.05 : .09); m.material.opacity = .3 + .15 * Math.sin(t * 1.3 + i) + (this.clashT || 0) * .6; }); this.clashT = Math.max(0, (this.clashT || 0) - dt * 1.6); this.flashW = Math.max(0, (this.flashW || 0) - dt * 4); hemi.intensity = 1.05 + this.flashW * 3;
    G.can.forEach(o => { o.position.y = Math.sin(t * .6) * .12; }); G.books.position.y = Math.sin(t * .45 + 1) * .18; G.books.rotation.y = Math.sin(t * .12) * .06; G.fire.scale.y = 1 + Math.sin(t * 13) * .03 + Math.sin(t * 7.3) * .03; fireL.forEach((l, i) => { l.intensity = 18 + Math.sin(t * 11 + i * 2) * 3 + Math.sin(t * 27) * 2; });
    for (const m of sigils) { const u = m.userData; if (!m.visible) continue; if (u.hold && !(this.foeSt.k === 'wind' && this.state === 'fight')) { u.hold = false; u.k = Math.min(u.k, .5); } if (!u.hold) { u.k -= dt * 1.4; if (u.k <= 0) { m.visible = false; u.k = 0; continue; } } const e = u.hold ? ease.out(u.k) : 1 + (.55 - u.k) * .6; m.scale.setScalar(Math.max(.01, u.r * e)); m.material.opacity = u.hold ? .75 * u.k : clamp(u.k * 2, 0, 1); m.rotateZ(dt * 1.6); }
    for (let i = 0; i < 2; i++) { const s = strikes[i]; if (s.life > 0) { s.life -= dt; s.set(s.a, s.b, .16, .5); s.m.material.uniforms.o.value = clamp(s.life * 6, 0, 1); } else s.m.visible = false; }
    { let n = 0; for (const s of spk) { s.t += dt; const k = ease.back(s.t / .22) * (1 - ease.inOut((s.t - 1.5) / .5)); if (s.t > 2.1) continue; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + s.p.x, r = .42 + (i % 3) * .16; _ee.set(Math.sin(a) * .42, 0, -Math.cos(a) * .42); _qq.setFromEuler(_ee); spikes.setMatrixAt(n++, _m4.compose(_p.set(s.p.x + Math.cos(a) * r, 0, s.p.z + Math.sin(a) * r), _qq, _sc.set(1, 1, 1).multiplyScalar(Math.max(.001, k * (.6 + (i * 7 % 5) * .13))))); } } spikes.count = n; if (n) spikes.instanceMatrix.needsUpdate = true; }
    this.bars.forEach((b, i) => b.update(dt, this.W[i].hp / this.W[i].max)); if (this.music) this.music.update(this.state === 'fight' ? .5 + .5 * (1 - Math.min(this.W[0].hp / this.W[0].max, this.W[1].hp / this.W[1].max)) : .15);
    this.boomL = Math.max(0, (this.boomL || 0) - dt * 3); const sh = this.shots[this.shots.length - 1]; if (sh) { spellL.position.copy(sh.g.position); spellL.position.y += .3; spellL.color.set(SPELLS[sh.id].col); } spellL.intensity = (sh ? 9 : 0) + this.boomL * 26;
    for (const i of this.duo ? [0, 1] : [1]) { const a = this.body(i); if (!a) continue; if (!a.g.visible) { a.show(true); a.fresh = true; } const g = a.g; if (this.duo) { g.position.set(i ? 2.75 : -2.75, 0, -1.6); g.rotation.y = (i ? -1 : 1) * (Math.PI / 2 - .42); } else { const k = this.state === 'count' ? ease.out((this.tt - .2) / 1.4) : 1; if (this.W[1].hp > 0) g.position.x = Math.sin(t * .7) * .85 * k; g.position.z = FZ - (1 - k) * 2.2; g.rotation.y = -g.position.x * .16; } this.pose(a, i, dt, t); }
    if (!this.duo) { const k = this.state === 'count' ? ease.inOut((this.tt - 1.2) / 1.5) : 1; camera.position.set(Math.sin(t * .3) * .05 + (1 - k) * 1.5, 1.65 - (1 - k) * .65, lerp(-1.9, 1.2, k)); camera.lookAt(_p.set(0, lerp(1.45, 1.62, k), FZ)); wand.visible = k > .6; _f.set(0, 0, -1).applyQuaternion(inp.q); wand.position.set(.3 + clamp(_f.x, -1, 1) * .22, 1.36 + clamp(_f.y, -.8, 1) * .2, .55); wand.quaternion.copy(inp.q); wand.updateMatrixWorld(); const w = this.W[0], drawn = this.strokes[0]; tipL.position.copy(this.tipOf(0, _p)); _c1.set(w.last ? SPELLS[w.last].col : '#c8c0ff'); tipL.color.copy(_c1); tipL.intensity = 1.2 + w.cast * 14 + (drawn ? 3 : 0); tipM.color.copy(_c1).multiplyScalar(1.4 + w.cast * 2); tipHalo.material.color.copy(_c1); tipHalo.scale.setScalar(.14 + w.cast * .5 + (drawn ? .12 + Math.sin(t * 20) * .02 : 0)); }
    else { camera.position.set(Math.sin(t * .25) * .3, 2.0, 4.6); camera.lookAt(0, 1.5, -2); tipL.position.set(0, 2.4, 1); tipL.intensity = 5; }
    domes.forEach((d, i) => { const w = this.W[i], k = clamp(w.shield, 0, .4) / .4; d.visible = k > 0; if (!d.visible) return; const c = this.chest(i); d.position.set(c.x, i || this.duo ? 1.05 : 1.5, i || this.duo ? c.z : .2); d.scale.setScalar(.9 + k * .1 + w.sh * .06); const u = d.material.uniforms; u.o.value = k * (i || this.duo ? .7 : .45); u.t.value = t; u.h.value = w.sh; });
    for (const w of this.W) if (w.glow > 0) { w.glow -= dt; const c = this.chest(w.i), a = w.glow * 14; parts.spawn(_p.set(c.x + Math.cos(a) * .5, .2 + (1.2 - w.glow) * 1.6, c.z + Math.sin(a) * .5), 2, ['#ff8ac8', '#ffffff'], .3, .03, .6, .8); }
  },
  // ---- hud ----
  glyph(id, x, y, s, a = 1, lw = .1, prog = 1) {
    const S = SPELLS[id], p = resample(RAW[id][0]); ctx.save(); ctx.globalAlpha = a; ctx.lineCap = ctx.lineJoin = 'round'; const n = Math.max(2, Math.round(N * prog)), P = i => [x + (p[i][0] - (id === 'shield' ? 0 : id === 'heal' ? 0 : .5)) * s * (id === 'shield' ? .5 : 1), y + (p[i][1] - (id === 'shield' ? 0 : .5)) * s * (id === 'shield' ? .5 : 1)];
    for (const [w, c, al] of [[lw * 2.6, S.col, .3], [lw, S.col, 1], [lw * .4, S.c2, 1]]) { ctx.globalAlpha = a * al; ctx.strokeStyle = c; ctx.lineWidth = s * w; ctx.beginPath(); for (let i = 0; i < n; i++) i ? ctx.lineTo(...P(i)) : ctx.moveTo(...P(i)); ctx.stroke(); }
    if (prog >= 1) { const q = P(0); ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q[0], q[1], s * lw * .75, 0, 7); ctx.fill(); } ctx.restore();
  },
  ink(p, col, a) { if (p.length < 2) return; ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; for (const [w, c, al] of [[44, col, .12], [26, col, .24], [12, col, .7], [5, '#ffffff', 1]]) { ctx.globalAlpha = a * al; ctx.strokeStyle = c; ctx.lineWidth = w * view.H / 900; ctx.beginPath(); p.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); } ctx.restore(); },
  draw2d(t) {
    const { W, H } = view; if (this.state === 'wait') return; const solo = !this.duo, L = LADDER[this.level], tc = '#' + L.trim.toString(16).padStart(6, '0'), st = this.state;
    if (solo) hurt(this.W[0].hurt * .85, '255,40,70'); if (this.flashW > .3) { ctx.fillStyle = `rgba(230,220,255,${(this.flashW - .3) * .4})`; ctx.fillRect(0, 0, W, H); }
    if (solo && st === 'count') { const k = this.tt; plate(L.name, 'Duel ' + (this.level + 1) + ' of 5', tc, k / .4, (k - 2.3) / .4, .6); if (k > .6 && k < 2.6) pill('“' + L.word + '”', .88, '#ffffff', .038); if (this.t < .6) big('Duel!', .6 - this.t, '#ffd84a', .4, .17); return; }
    if (st !== 'over') { this.bars[0].draw(W * .04, H * .085, W * .3, H * .032, solo ? 'You' : 'Player 1', solo ? '#7ef0a4' : PCOLORS[0], false); this.bars[1].draw(W * .66, H * .085, W * .3, H * .032, solo ? L.name : 'Player 2', this.W[1].slow > 0 ? '#8ad8ff' : solo ? tc : PCOLORS[1], true); if (solo) { text(this.score.toLocaleString(), W / 2, H * .075, H * .06, '#ffd84a', 'center', 800, H * .01); if (this.combo > 1) text(this.combo + ' in a row', W / 2, H * .13, H * .032, '#fff', 'center', 700, H * .006); } }
    // their shape, drawn in the air as they wind up
    if (solo && st === 'fight' && this.foeSt.k === 'wind' && this.body(1)) { const p = toScreen(_p.set(this.body(1).g.position.x, this.body(1).sh + .8, FZ), camera), F = this.foeSt, k = 1 - F.t / F.dur; this.glyph(F.id, p.x, Math.max(H * .21, p.y), H * .13, 1, .1, clamp(k * 1.8, .05, 1)); const c = Object.keys(SPELLS).find(q => SPELLS[q].beats === F.id); if (c && this.level < 2) { pill('Answer with ' + SPELLS[c].name, .73, SPELLS[c].col, .042); this.glyph(c, W / 2 + H * .29, H * .73, H * .075, 1, .12, clamp(t * .9 % 1.3, .05, 1)); } }
    if (this.ghost) this.ink(this.ghost.p, this.ghost.col, this.ghost.t * 2); [0, 1].forEach(i => { const s = this.strokes[i]; if (s) this.ink(s.p, this.duo ? PCOLORS[i] : '#a890ff', 1); });
    for (const i of this.duo ? [0, 1] : [0]) { const p = players[i], c = this.duo ? PCOLORS[i] : '#ffffff'; ctx.fillStyle = c; ctx.globalAlpha = .9; ctx.beginPath(); ctx.arc(p.x, p.y, H * .009, 0, 7); ctx.fill(); ctx.globalAlpha = .3; ctx.beginPath(); ctx.arc(p.x, p.y, H * .022, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    // spell book
    const ids = Object.keys(SPELLS), cw = Math.min(W * .172, H * .335), g = cw * .06, x0 = (W - cw * 5 - g * 4) / 2, ch = H * .15, y0 = H * .828, th = solo && st === 'fight' && this.foeSt.k === 'wind' ? this.foeSt.id : null;
    if (st !== 'over') ids.forEach((id, i) => { const S = SPELLS[id], x = x0 + i * (cw + g), dim = id === 'heal' && this.W[0].healCd > 0 && solo, on = th && S.beats === th, yy = y0 - (on ? H * .012 : 0); ctx.fillStyle = on ? 'rgba(40,32,90,.92)' : 'rgba(14,12,40,.8)'; rrect(x, yy, cw, ch, H * .022); ctx.fill(); ctx.strokeStyle = on ? '#fff' : S.col; ctx.lineWidth = on ? 5 : 2.5; ctx.globalAlpha = dim ? .35 : 1; rrect(x, yy, cw, ch, H * .022); ctx.stroke(); this.glyph(id, x + cw * .25, yy + ch * .5, H * .078, dim ? .35 : 1, .13); const tx = x + cw * .43, tw = cw * .54; fit(S.name, tx, yy + ch * .34, H * .034, tw, '#fff', 800, 'left'); fit(S.beats ? 'beats ' + SPELLS[S.beats].name : dim ? Math.ceil(this.W[0].healCd) + ' s' : id === 'shield' ? 'blocks all' : '+18 health', tx, yy + ch * .67, H * .027, tw, S.col, 700, 'left'); ctx.globalAlpha = 1; });
    if (st === 'count') { text('Player 1 vs Player 2', W / 2, H * .3, H * .075, '#ffd84a', 'center', 800, H * .012); text(this.t > .5 ? String(Math.ceil(this.t - .5)) : 'Duel!', W / 2, H * .47, H * .18, '#fff', 'center', 800, H * .018); pill('Hold A, draw a shape, let go', .66, '#d8ccff', .042); }
    if (solo && st === 'fight' && this.level === 0 && this.tt < 9 && !this.strokes[0] && this.foeSt.k !== 'wind') pill(inp.touch ? 'Draw one of these shapes' : 'Hold A, draw one of these shapes, let go', .73, '#d8ccff', .042);
    if (st === 'next') { text(L.name + ' is beaten!', W / 2, H * .33, H * .085, '#7ef0a4', 'center', 800, H * .013); if (this.t < 2) text('Next: ' + LADDER[this.level + 1].name, W / 2, H * .45, H * .05, '#fff', 'center', 700, H * .008); }
    if (st === 'over') this.duo ? results('Player ' + (this.win + 1) + ' wins!', ['The duel is over', Math.round(this.W[this.win].hp) + ' health left'], false, PCOLORS[this.win]) : results(this.won ? 'Grand Wizard!' : 'Defeated', [this.score.toLocaleString() + ' points', this.won ? 'All five wizards beaten' : this.level + ' of 5 wizards beaten'], this.best, '#7a3ad8');
  }
};
const _c1 = C(0);
glow(Wizard, { strength: .45, radius: .55, threshold: .9, vignette: .4, sat: 1.14 });
