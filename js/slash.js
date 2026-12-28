// Beat Slash: 3D rhythm sword game. Blocks fly at you on the beat; cut each one in its arrow's direction.
// The whole stage is driven by the music: sky, sun, equaliser walls, gates and floor.
import { THREE, view, ctx, inp, players, sfx, buzz, go, games, text, rrect, results, pointer, pop, toScreen, Particles, padSound, fx,
  store, clamp, lerp, rand, D2R, angDiff, audio, quality } from './core.js?v=40';
import { TRACKS, SynthSong, FileSong, analyzeFile } from './music.js?v=40';
import { glow, reflections, beam, Rings } from './look.js?v=40';
import { loadModel, part } from './assets.js?v=40';
import { plate, keycap, fit } from './ui.js?v=40';
import { makeSaber, Trail, Cuts } from './saber.js?v=40';
import { warm, ease } from './fighter.js?v=40';

const HIT_Z = -1.45;                      // where a block sits when its beat lands
const LANE_X = [-.63, -.21, .21, .63];    // a tighter grid, centred on the saber's reach
const ROW_Y = [.82, 1.2, 1.58];
const SIZE = .38;
const HAND0 = new THREE.Vector3(.06, 1.08, -.05);   // hand at rest; it moves towards where you point, like an arm
const DIR_OK = 80, BACKSWING = 112;       // degrees: cut tolerance, and contacts this far off count as a wind-up
const BLADE0 = .2, BLADE1 = 1.42, REACH = 1.8;
const SPAWN_DIST = 48;
const RED = 0xff2d55, BLUE = 0x2d8cff;

// ---------- scene ----------
const C = c => new THREE.Color(c);
const LOOKS = {
  comet: { top: 0x2a1f8a, mid: 0x9a5ae8, low: 0xffa0d8, a: 0xffd84a, b: 0x5affd8, sunA: 0xfff0a0, sunB: 0xff8ac8, stripes: 0, floor: 0x3a1f7a, fog: 0x7a4ac0, stars: .5 },
  drive: { top: 0x0c0430, mid: 0x4a1490, low: 0xff4a8a, a: 0x2de2ff, b: 0xff3d9a, sunA: 0xffd04a, sunB: 0xff2a7a, stripes: 1, floor: 0x14083a, fog: 0x3a1060, stars: 1 },
  rain: { top: 0x020814, mid: 0x07264a, low: 0x1f8ab0, a: 0x3affe8, b: 0xff2d78, sunA: 0xc8fff8, sunB: 0x1a8ad0, stripes: 0, floor: 0x061428, fog: 0x0a2a48, stars: .3 },
  clock: { top: 0x160404, mid: 0x5a1406, low: 0xff8a1a, a: 0xffb52d, b: 0xff3a1a, sunA: 0xfff0a0, sunB: 0xff5a0a, stripes: .5, floor: 0x240a08, fog: 0x5a1c08, stars: .2 },
  file: { top: 0x03161a, mid: 0x0c4a4a, low: 0x6ae0a0, a: 0x7ef0a4, b: 0x5a8aff, sunA: 0xf0ffd0, sunB: 0x2ac088, stripes: 1, floor: 0x06201e, fog: 0x0e4038, stars: .7 }
};
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x06021a, 16, 62);
const camera = new THREE.PerspectiveCamera(70, view.W / view.H, .05, 400);
camera.position.set(0, 1.58, .8); camera.lookAt(0, 1.12, -8);
const camBase = camera.position.clone();
const kit = await loadModel('slash/kit.glb');
const hemi = new THREE.HemisphereLight(0x9b7bff, 0x14002a, 1.1), sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(2, 6, 5); scene.add(hemi, sun);
reflections(scene, { top: 0x4a2a9a, mid: 0x9a3a8a, ground: 0x140828, lamp: 0xffffff, lampPower: 8, intensity: .7 });

// shared by every stage shader: sixteen bands, seconds since the beat, travelled distance, colours
const L16 = new Float32Array(16), U = { L: { value: L16 }, bt: { value: 9 }, go: { value: 0 }, t: { value: 0 }, fever: { value: 0 }, A: { value: C(0) }, B: { value: C(0) }, top: { value: C(0) }, mid: { value: C(0) }, low: { value: C(0) }, sa: { value: C(0) }, sb: { value: C(0) }, st: { value: 1 }, sk: { value: 1 }, fl: { value: C(0) }, fg: { value: C(0) } };
const NOISE = `float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } float fb(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * n(p); p = p * 2.03 + 17.; a *= .5; } return s; }`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
{ // the sky: nebula, stars, and a sun with the spectrum around it
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform float L[16]; uniform float bt, t, st, sk, fever; uniform vec3 A, B, top, mid, low, sa, sb; ${NOISE}
      float band(float x){ x = clamp(x, 0., 15.); int i = int(x); int j = min(i + 1, 15); return mix(L[i], L[j], fract(x)); }
      void main(){ vec3 v = normalize(d); float y = v.y, bass = L[0], az = atan(v.x, -v.z);
        vec3 c = mix(low, mid, smoothstep(-.02, .28, y)); c = mix(c, top, smoothstep(.2, .75, y));
        float neb = fb(vec2(az * 2.4, y * 3.6 - t * .02) + fb(vec2(az * 3., y * 4. + t * .03)) * 1.4); c += mix(A, B, neb) * smoothstep(.45, .95, neb) * (.35 + L[5] * .5 + fever * .35);
        for (int i = 0; i < 3; i++) { float k = float(i), w = y - (.34 + k * .12 + sin(az * (2. + k) + t * (.3 + k * .1) + k * 2.) * .05 + band(3. + k * 4.) * .05); c += mix(A, B, k * .5) * exp(-w * w * 900.) * (.12 + band(4. + k * 4.) * .7); }     // ribbons of light
        vec2 g = vec2(az, y) * 60.; float s = h(floor(g)), tw = .5 + .5 * sin(t * (1. + s * 3.) + s * 40.); c += vec3(1.) * step(.985, s) * smoothstep(.5, .1, length(fract(g) - .5)) * tw * sk * smoothstep(.05, .3, y);
        vec2 q = vec2(v.x, y - .2) / max(-v.z, .05); if (v.z < 0.) { float r = length(q), R = .27 + bass * .012, a = atan(q.x, -q.y) / 3.14159, e = band(abs(a) * 15.);
          float disc = smoothstep(R, R - .006, r), gap = smoothstep(.4, .6, fract(q.y * 26. + t * .25)) , cut = mix(1., max(gap, smoothstep(-.12, .22, q.y)), st); vec3 sc = mix(sb, sa, smoothstep(-R, R, q.y)) * (1.25 + bass * .5); c = mix(c, sc, disc * cut);
          c += sb * exp(-max(r - R, 0.) * 7.) * (.35 + bass * .4) * (1. - disc);
          float sp = fract(abs(a) * 24.), bar = smoothstep(.12, .2, sp) * smoothstep(.88, .8, sp), ri = R + .025, ro = ri + .012 + band(floor(abs(a) * 24.) / 24. * 15.) * .16; c += mix(A, B, abs(a)) * bar * step(ri, r) * step(r, ro) * 1.5 * step(-.2, q.y + .1); }
        c *= smoothstep(-.12, .0, y) * .9 + .1; gl_FragColor = vec4(c, 1.); ${OUT} }` });
  const q = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); q.frustumCulled = false; q.renderOrder = -10; scene.add(q);
}
{ // the floor: a grid that flows towards you, a glass runway, and a ring of light that runs out on every beat
  const m = new THREE.ShaderMaterial({ uniforms: U, fog: false, vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec3 w; uniform float L[16]; uniform float bt, go, t, fever; uniform vec3 A, B, low, sb, sa, fl, fg; ${NOISE}
      float ln(float x, float wd){ float f = abs(fract(x) - .5), aa = fwidth(x); return smoothstep(.5 - wd - aa, .5 - wd * .3, f) * clamp(1.6 - aa * 2., 0., 1.); }
      void main(){ float z = -w.z, ax = abs(w.x), s = go - w.z; vec3 c = fl; vec2 g = vec2(w.x / 2. + .5, s / 2.);
        float grid = max(ln(g.x, .03), ln(g.y, .03)); int bi = int(clamp(ax * .8, 0., 15.)); float side = smoothstep(1.2, 1.7, ax); c += mix(A, B, smoothstep(2., 14., ax)) * grid * side * (.25 + L[bi] * 1.5);
        float cell = h(floor(g + vec2(.5)) + floor(t * 1.5)); c += mix(A, B, cell) * step(.93, cell) * side * L[8] * .45;
        float run = 1. - smoothstep(1.05, 1.07, ax); vec3 rc = fl * .55 + low * .05; rc += A * (ln(w.x / .42 + .5, .012) * .22 + ln(s / 4., .008) * .5) ; rc += mix(sb, sa, .4) * exp(-ax * ax * 3.) * smoothstep(4., 50., z) * (.45 + L[0] * .5); c = mix(c, rc, run);
        float edge = smoothstep(.05, .0, abs(ax - 1.1)); c += A * edge * (1.2 + L[0] * 1.8); float ch = smoothstep(.32, .5, abs(fract(s / 3. - ax * .8) - .5)) * smoothstep(.3, .0, abs(ax - 1.45)); c += B * ch * (.25 + L[6]);
        float wave = z - bt * 55.; c += mix(A, vec3(1.), .3) * exp(-wave * wave * .12) * exp(-bt * 2.2) * (side * .5 + .25) * smoothstep(5., 16., z);
        c = mix(c, fg, smoothstep(14., 75., length(w.xz))); gl_FragColor = vec4(c, 1.); ${OUT} }` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(150, 170), m); q.rotation.x = -Math.PI / 2; q.position.set(0, 0, -80); scene.add(q);
}
{ // equaliser walls: every column is a band; the light climbs it
  const N = 26, g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0); const im = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: `uniform float L[16]; uniform float go; varying float y, H, k; varying vec3 n; varying float dz; void main(){ float id = float(gl_InstanceID), sd = mod(id, 2.) * 2. - 1., rowf = mod(floor(id / 2.), 2.), i = floor(id / 4.); float z = -4. - mod(i * 4.2 - mod(go, ${(N * 4.2 / 2 | 0)}.0) + 200., ${(N * 4.2 / 2).toFixed(1)}); float b = mod(i * 5. + rowf * 3., 16.); int bi = int(b); float v = L[bi]; H = 1.6 + rowf * 2.6 + fract(sin(i * 12.98 + rowf * 7.) * 437.) * 2.4 + v * (3. + rowf * 2.); y = position.y * H; k = v; n = normal; vec3 p = vec3(position.x * 1.5 + sd * (6.6 + rowf * 2.7), y, position.z * 1.5 + z); vec4 q = viewMatrix * vec4(p, 1.); dz = -q.z; gl_Position = projectionMatrix * q; }`,
    fragmentShader: `uniform vec3 A, B, fl, fg; uniform float fever; varying float y, H, k, dz; varying vec3 n; void main(){ float seg = smoothstep(.12, .2, fract(y * 2.2)) * smoothstep(.98, .9, fract(y * 2.2)), lit = smoothstep(H * (.12 + k * .9) + .1, H * (.12 + k * .9) - .2, y); vec3 c = fl * (.5 + abs(n.x) * .5 + n.y); vec3 e = mix(A, B, clamp(y / H, 0., 1.)); c += e * seg * lit * (abs(n.y) < .5 ? .5 + k * .7 : 0.); c += e * step(.5, n.y) * (.45 + k * .7); c = mix(c, fg, smoothstep(12., 62., dz)); gl_FragColor = vec4(c, 1.); ${OUT} }` }), N * 2); im.frustumCulled = false; const o = new THREE.Matrix4(); for (let i = 0; i < N * 2; i++) im.setMatrixAt(i, o); scene.add(im);
}
// gates you fly through
const GN = 7, GAP = 9, gates = new THREE.Group(), gateGlow = []; { const src = part(kit, 'gate'); src.updateMatrixWorld(true); src.traverse(o => { if (!o.isMesh) return; const g = /glow/.test(o.material.name), m = g ? new THREE.MeshBasicMaterial() : o.material.clone(); const im = new THREE.InstancedMesh(o.geometry, m, GN), x = new THREE.Matrix4(); for (let i = 0; i < GN; i++) { im.setMatrixAt(i, x.makeTranslation(0, 0, -i * GAP).multiply(o.matrixWorld)); im.setColorAt(i, C(0xffffff)); } im.frustumCulled = false; gates.add(im); if (g) gateGlow.push(im); }); scene.add(gates); }
// shards drifting at the sides
const shards3 = new THREE.InstancedMesh(part(kit, 'shard').geometry, new THREE.MeshStandardMaterial({ color: 0x8a7ad8, roughness: .15, metalness: .5, flatShading: true }), 40), shardP = Array.from({ length: 40 }, (_, i) => [(i % 2 ? 1 : -1) * rand(8, 26), rand(3, 16), -rand(8, 70), rand(.4, 1.8), rand(0, 6), rand(.2, .8)]); { const s0 = part(kit, 'shard'); shards3.userData.k = s0.scale.x; shards3.frustumCulled = false; scene.add(shards3); }
// streaks of light rushing past
const streaks = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: 'attribute vec3 s; uniform float go, fever; uniform float L[16]; varying float a; varying float c; void main(){ float z = -70. + mod(s.z + go * 1.8, 74.); vec3 p = vec3(s.x, s.y, z - position.x * (1.2 + L[0] * 2. + fever * 2.)); a = (1. - position.x) * smoothstep(-70., -40., z) * (.25 + L[0] * .5 + fever * .3); c = fract(s.x * 7.3); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }', fragmentShader: 'uniform vec3 A, B; varying float a, c; void main(){ gl_FragColor = vec4(mix(A, B, step(.5, c)), a); }' })); { const n = 220, s = [], p = []; for (let i = 0; i < n; i++) { const a = rand(0, 6.283), r = rand(2.6, 13), x = Math.cos(a) * r, y = Math.abs(Math.sin(a)) * r + .3, z = rand(0, 74); s.push(x, y, z, x, y, z); p.push(0, 0, 0, 1, 0, 0); } streaks.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); streaks.geometry.setAttribute('s', new THREE.Float32BufferAttribute(s, 3)); streaks.frustumCulled = false; scene.add(streaks); }
const beams = Array.from({ length: 6 }, (_, i) => { const s = i % 2 ? 1 : -1, b = beam(scene, [s * (5 + i * 1.6), 0, -16 - i * 5], [s * (3 + i), 22, -20 - i * 5], 0xffffff, 1.5, .12); b.q0 = b.cone.quaternion.clone(); return b; });
// your deck
const deck = part(kit, 'deck').clone(), deckGlow = new THREE.MeshBasicMaterial(); deck.traverse(o => { if (o.isMesh && /glow/.test(o.material.name)) o.material = deckGlow; }); deck.position.set(0, -.08, .15); scene.add(deck);
// hit zone: a thin frame where blocks should be cut, with a light for each lane
const zoneMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .3 });
{ const x0 = LANE_X[0] - SIZE * .8, x1 = LANE_X[3] + SIZE * .8, y0 = ROW_Y[0] - SIZE * .8, y1 = ROW_Y[2] + SIZE * .8, k = .16, P = []; for (const [x, y, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]]) P.push([x, y], [x + sx * k, y], [x, y], [x, y + sy * k]); scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(P.map(([x, y]) => new THREE.Vector3(x, y, HIT_Z))), zoneMat)); }

// ---------- sabers ----------
// one per player: solo = one red saber; co-op = player 1 red (left), player 2 blue (right)
function makeSlashSaber(color, i) {
  const g = makeSaber(color, BLADE1 - .08); g.position.copy(HAND0); scene.add(g); const light = new THREE.PointLight(color, 4, 3.5, 1.5); scene.add(light);
  return { i, g, trail: new Trail(scene, color, 16), light, color, qPrev: new THREE.Quaternion(), qCur: new THREE.Quaternion(), handPrev: HAND0.clone(), handCur: HAND0.clone(), tipVel: new THREE.Vector3(), tipHist: [], x0: 0, speed: 0, fl: 0 };
}
const SABERS = [makeSlashSaber(RED, 0), makeSlashSaber(BLUE, 1)];
const showBlue = on => { SABERS[1].g.visible = SABERS[1].trail.m.visible = SABERS[1].light.visible = on; }; showBlue(false);

// ---------- blocks ----------
const COLS = [{ body: 0xff1f4a, em: 0x7a0420, spark: ['#ff2d55', '#ff9ab0', '#ffffff'] }, { body: 0x0a52ff, em: 0x0634b8, spark: ['#2d8cff', '#9ac8ff', '#ffffff'] }];
const matOf = c => { const m = new THREE.MeshPhysicalMaterial({ color: c.body, emissive: c.em, emissiveIntensity: 1.2, roughness: .2, metalness: .1, clearcoat: .8, clearcoatRoughness: .1 }); return m; };
const bodyM = COLS.map(matOf), badM = new THREE.MeshStandardMaterial({ color: 0x6a6478, roughness: .5 }), hotM = COLS.map(c => new THREE.MeshBasicMaterial({ color: C(c.body).lerp(C(0xffffff), .55).multiplyScalar(1.8) })), coldM = new THREE.MeshBasicMaterial({ color: 0x8a84a0 });
const arrowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.7, 1.7) }), bombGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, .5, .12) });
const proto = (name, f) => { const o = part(kit, name).clone(); o.traverse(q => { if (q.isMesh) q.material = f(q.material.name, q.material); }); return o; };
const P_BLOCK = [0, 1].map(c => proto('block', (n, m) => /body/.test(n) ? bodyM[c] : m)), P_ARROW = proto('arrow', () => arrowM), P_DOT = proto('dot', () => arrowM), P_BOMB = proto('bomb', (n, m) => /hot/.test(n) ? bombGlow : m);
const pool = {};
function makeBlock(n) {
  const key = n.type === 'bomb' ? 'bomb' : (n.dot ? 'd' : 'a') + n.c, free = pool[key] = pool[key] || []; let g = free.pop(); if (!g) { g = new THREE.Group(); if (n.type === 'bomb') g.add(P_BOMB.clone()); else g.add(P_BLOCK[n.c].clone(), (n.dot ? P_DOT : P_ARROW).clone()); g.userData.key = key; } g.scale.setScalar(1); g.rotation.set(0, 0, 0); return g;
}
const release = o => { scene.remove(o); if (o.userData.key) pool[o.userData.key].push(o); };
// one half of a cut block: the square front clipped along the swing, pushed back through the depth, with a glowing cut face
function halfGeo(rot, ang, side) {
  const s = SIZE / 2, c = Math.cos(rot), d = Math.sin(rot), nx = -Math.sin(ang) * side, ny = Math.cos(ang) * side, sq = [[-s, -s], [s, -s], [s, s], [-s, s]].map(([x, y]) => [x * c - y * d, x * d + y * c]), P = [], cut = [];
  for (let i = 0; i < 4; i++) { const a = sq[i], b = sq[(i + 1) % 4], da = a[0] * nx + a[1] * ny, db = b[0] * nx + b[1] * ny; if (da >= 0) P.push(a); if ((da >= 0) !== (db >= 0)) { const k = da / (da - db), q = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; cut.push(P.length); P.push(q); } }
  const v = [], no = [], tri = (A, B, D, n) => { v.push(...A, ...B, ...D); no.push(...n, ...n, ...n); }, f = P.map(p => [p[0], p[1], s]), b = P.map(p => [p[0], p[1], -s]), N = P.length, isCut = i => { const a = P[i], q = P[(i + 1) % N]; return Math.abs(a[0] * nx + a[1] * ny) < 1e-6 && Math.abs(q[0] * nx + q[1] * ny) < 1e-6; };
  for (let i = 1; i < N - 1; i++) { tri(f[0], f[i], f[i + 1], [0, 0, 1]); tri(b[0], b[i + 1], b[i], [0, 0, -1]); } let hot = -1; for (let i = 0; i < N; i++) { if (isCut(i)) { hot = i; continue; } const j = (i + 1) % N, ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], l = Math.hypot(ex, ey) || 1, n = [ey / l, -ex / l, 0]; tri(f[i], b[i], b[j], n); tri(f[i], b[j], f[j], n); }
  const n0 = v.length / 3; if (hot >= 0) { const i = hot, j = (i + 1) % N, n = [-nx, -ny, 0]; tri(f[i], b[i], b[j], n); tri(f[i], b[j], f[j], n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); g.addGroup(0, n0, 0); g.addGroup(n0, v.length / 3 - n0, 1); return g;
}
const sparks = new Particles(scene, 420, true), rings = new Rings(scene, 6), cuts = new Cuts(scene, 4);

// ---------- helpers ----------
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = C(0), _c2 = C(0);
function bladeDir(q, out) { return out.set(0, 0, -1).applyQuaternion(q); }
// segment (a→b) vs axis-aligned box centred at c with half-size h
function segBox(a, b, c, h) {
  let t0 = 0, t1 = 1;
  for (const k of ['x', 'y', 'z']) {
    const d = b[k] - a[k], lo = c[k] - h - a[k], hi = c[k] + h - a[k];
    if (Math.abs(d) < 1e-9) { if (lo > 0 || hi < 0) return false; continue; }
    let u0 = lo / d, u1 = hi / d; if (u0 > u1) [u0, u1] = [u1, u0];
    t0 = Math.max(t0, u0); t1 = Math.min(t1, u1); if (t0 > t1) return false;
  }
  return true;
}

// ---------- game ----------
const songbar = document.getElementById('songbar');
const songmsg = document.getElementById('songmsg');
const fileIn = document.getElementById('songfile');

export const Slash = {
  id: 'slash', scene, camera,
  howto: {
    title: 'Beat Slash', color: '#ff2d78', pose: 'sword',
    phone: 'Beat Slash: hold like a sword handle, screen up, top edge forward. Slash on the beat.',
    lines: [
      'Hold the phone like a sword handle: grip the bottom, screen up, top edge pointing at the TV. The saber copies it exactly.',
      'Slash each block in the direction its arrow points. Dots can be cut any way.',
      'Wind up freely: only the cutting swing counts. Don’t touch the spiky bombs.',
      'Two phones? It\u2019s co-op: Player 1 cuts the red blocks, Player 2 the blue ones. B pauses.'
    ]
  },
  custom: null,           // { name, buffer, times }
  enter() {
    this.state = 'select'; this.hover = -1; this.t = 0;
    this.setCoop(players[1].active);
    this.clearField();
    songbar.style.display = 'none';          // shown once the how-to is gone, so it never covers Start
    this.pulse = 0; this.mult = 1; this.shake = 0; this.setLook(this.lookId || 'drive');
    if (!this.warmed) { this.warmed = true; const all = [P_BLOCK[0], P_BLOCK[1], P_BOMB, P_ARROW, P_DOT], hg = new THREE.Mesh(halfGeo(0, .3, 1), [bodyM[0], hotM[0]]); const at = all.map(o => o.position.clone()); all.forEach((o, k) => { o.position.set(k - 2, 1, -6); scene.add(o); }); scene.add(hg); showBlue(true); for (const m of cuts.a) m.visible = true; warm(scene, camera); for (const m of cuts.a) m.visible = false; showBlue(this.coop); all.forEach(o => { scene.remove(o); }); all.forEach((o, k) => o.position.copy(at[k])); scene.remove(hg); }
  },
  exit() { this.stopSong(); songbar.style.display = 'none'; this.clearField(); },
  clearField() {
    for (const b of this.live || []) release(b.obj);
    for (const h of this.halves || []) { scene.remove(h.obj); h.obj.geometry.dispose(); }
    this.live = []; this.halves = []; sparks.clear();
  },
  setLook(id) {
    const l = LOOKS[id] || LOOKS.file; this.lookId = id; for (const [k, v] of [['A', l.a], ['B', l.b], ['top', l.top], ['mid', l.mid], ['low', l.low], ['sa', l.sunA], ['sb', l.sunB], ['fl', l.floor], ['fg', l.fog]]) U[k].value.set(v); U.st.value = l.stripes; U.sk.value = l.stars; scene.fog.color.set(l.fog); hemi.color.set(l.mid).lerp(_c.set(0xffffff), .45); hemi.groundColor.set(l.floor); sun.color.set(l.sunA); shards3.material.color.set(l.mid).lerp(_c.set(l.a), .35); beams.forEach((b, i) => b.color(i % 4 < 2 ? l.a : l.b));
  },
  stopSong() { if (this.song) { this.song.stop(); this.song = null; } },
  cards() {
    const items = TRACKS.map(t => ({ kind: 'synth', tr: t, name: t.name, look: t.id, sub: t.label, color: t.color, best: store.get('slash-' + t.id) }));
    items.push(this.custom
      ? { kind: 'file', name: this.custom.name.slice(0, 22), look: 'file', sub: this.custom.times.length + ' blocks', color: '#7ef0a4', best: 0 }
      : { kind: 'none', name: 'Your song', look: 'file', sub: inp.touch ? 'Tap to pick one' : 'Load a file below', color: '#7ef0a4' });
    const { W, H } = view, n = items.length, gap = W * .014, cw = Math.min((W * .92 - gap * (n - 1)) / n, H * .33), ch = Math.min(cw * 1.42, H * .44);
    const x0 = (W - (cw * n + gap * (n - 1))) / 2, y0 = H * .37;
    items.forEach((it, i) => { it.x = x0 + i * (cw + gap); it.y = y0; it.w = cw; it.h = ch; it.lv = it.tr ? it.tr.level : -1; it.rank = it.tr ? store.get('slash-r-' + it.tr.id) : 0; });
    return items;
  },
  beginSong(item) {
    this.clearField();
    this.song = item.kind === 'synth' ? new SynthSong(item.tr) : new FileSong(this.custom.name, this.custom.buffer, this.custom.times, 1);
    this.songKey = item.kind === 'synth' ? 'slash-' + item.tr.id : '';
    this.setCoop(players[1].active);
    // co-op: the left two lanes are red (player 1), the right two blue (player 2)
    this.notes = this.song.notes.map(n => ({ ...n, spawned: false, c: this.coop && n.lane >= 2 ? 1 : 0 }));
    if (this.coop) {
      // keep the two players busy about equally: mirror a block to the other side when one side runs ahead
      const cnt = [0, 0];
      for (const n of this.notes) {
        if (n.type !== 'block') continue;
        if (cnt[n.c] - cnt[1 - n.c] >= 2) { n.lane = 3 - n.lane; n.c = 1 - n.c; if (!n.dot) n.dir = Math.atan2(Math.sin(n.dir), -Math.cos(n.dir)); }
        cnt[n.c]++;
      }
      this.reflow();
    }
    this.ni = 0; this.pi = 0;
    Object.assign(this, { score: 0, combo: 0, maxCombo: 0, mult: 1, multHits: 0, energy: .5, hits: 0, total: this.notes.filter(n => n.type === 'block').length, misses: 0 });
    this.state = 'play'; this.t = 0; this.setLook(item.look || 'file'); this.fever = 0; this.gainT = 0;
    songbar.style.display = 'none';
    this.song.start(1.2);
    this.color = item.color;
  },
  finish(failed) {
    this.state = 'over'; this.failed = failed; this.songName = this.song ? this.song.name : '';
    this.stopSong();
    if (failed) sfx.buzzer(); else sfx.cheer();
    const acc = this.total ? this.hits / this.total : 0;
    this.rank = failed ? 'F' : acc >= .95 ? 'S' : acc >= .85 ? 'A' : acc >= .7 ? 'B' : acc >= .5 ? 'C' : 'D';
    this.isBest = !failed && this.songKey && this.score > store.get(this.songKey);
    if (this.isBest) store.set(this.songKey, this.score); this.t = 0;
    if (this.songKey && !failed) { const k = this.songKey.replace('slash-', 'slash-r-'), v = 'DCBAS'.indexOf(this.rank) + 1; if (v > store.get(k)) store.set(k, v); }
  },
  press(k) {
    const s = this.state;
    if (s === 'select') {
      if (k === 'b') { go(games.menu); return; }
      const it = this.cards()[this.hover];
      if (!it) return;
      if (it.kind === 'none' && inp.touch) { document.getElementById('songfile').click(); return; }
      if (it.kind === 'none') { songmsg.textContent = 'Use the button here on the TV (mouse/remote) or drop a file'; return; }
      audio(); this.beginSong(it);
    } else if (s === 'play') {
      if (k === 'b') { this.state = 'paused'; this.song.pause(); }
    } else if (s === 'paused') {
      if (k === 'a') { this.state = 'play'; this.song.resume(); }
      else { this.stopSong(); this.enter(); }
    } else if (s === 'over') {
      if (this.t < .7) return; if (k === 'a') this.enter(); else go(games.menu);
    }
  },
  setCoop(on) {
    this.coop = !!on;
    SABERS[0].x0 = on ? -.2 : 0; SABERS[1].x0 = .26;
    showBlue(this.coop);
    for (const sb of SABERS) { sb.handCur.copy(HAND0); sb.handCur.x += sb.x0; sb.handPrev.copy(sb.handCur); sb.tipHist.length = 0; sb.trail.reset(); }
  },
  onJoin(n) { if (n === 1 && this.state === 'select') { this.setCoop(true); } },
  onLeave(n) { if (n === 1 && this.state === 'select') this.setCoop(false); },
  // with two colours, each saber's run of arrows should still flow (down, then up, ...)
  reflow() {
    const last = [null, null];
    for (const n of this.notes) {
      if (n.type !== 'block' || n.dot) continue;
      const p = last[n.c];
      if (p && n.t - p.t < .7 && Math.cos(n.dir - p.dir) > .3) n.dir += Math.PI;   // same way twice in a row → flip
      if (n.dir > Math.PI) n.dir -= 2 * Math.PI;
      last[n.c] = n;
    }
  },
  pressP(n, k) { if (n === 1 && this.state === 'paused' && k === 'a') { this.state = 'play'; this.song.resume(); } },
  pause() { if (this.state === 'play') { this.state = 'paused'; this.song.pause(); } },
  resume() {},
  swingStart() {},
  // ---- per frame ----
  updateSaber(dt) {
    for (const sb of SABERS) {
      if (sb.i && !this.coop) continue;
      const p = players[sb.i];
      // the saber is the phone: same orientation, 1:1
      sb.qPrev.copy(sb.qCur); sb.qCur.copy(p.q); sb.speed = p.speed;
      sb.g.quaternion.copy(sb.qCur);
      // the hand drifts towards where you point, so the blade reaches blocks off to the side or up high
      const f = bladeDir(sb.qCur, _d);
      sb.handPrev.copy(sb.handCur);
      sb.handCur.set(HAND0.x + sb.x0 + clamp(f.x, -1, 1) * .26, HAND0.y + clamp(f.y, -.6, 1) * .22, HAND0.z - Math.max(0, -f.z) * .08);
      sb.g.position.copy(sb.handCur);
      const tip = bladeDir(sb.qCur, _d).multiplyScalar(BLADE1).add(sb.handCur);
      // tip velocity over the last ~0.1 s: steadier than one frame, and still right when samples arrive at 30/s over the relay
      const tn = performance.now() / 1000, H = sb.tipHist;
      H.push({ t: tn, p: tip.clone() });
      while (H.length > 2 && tn - H[1].t > .1) H.shift();
      const o = H[0], span = tn - o.t;
      if (span > .012) sb.tipVel.subVectors(tip, o.p).divideScalar(span); else sb.tipVel.set(0, 0, 0);
      sb.light.position.copy(bladeDir(sb.qCur, _d).multiplyScalar(.8).add(sb.handCur));
      _a.copy(bladeDir(sb.qCur, _d)).multiplyScalar(.55).add(sb.handCur); sb.trail.push(_a, tip, clamp((sb.speed - 120) / 500, 0, 1)); sb.fl = Math.max(0, sb.fl - dt * 5); sb.g.userData.power(1 + sb.fl * 1.6 + this.pulse * .15);
    }
  },
  idle(dt, t) { this.env(dt, t); this.updateSaber(dt); },
  env(dt, t) {
    this.pulse = Math.max(0, (this.pulse || 0) - dt * 3); const p = this.pulse, playing = this.state === 'play' && this.song;
    if (this.song && playing) this.song.levels(L16, dt); else for (let i = 0; i < 16; i++) L16[i] = Math.max(L16[i] * Math.exp(-dt * 5), .16 + .16 * Math.sin(t * (1.1 + i * .13) + i * 1.7));
    U.t.value = t % 1000; U.bt.value += dt; const sp = this.state === 'paused' ? 0 : playing ? this.song.speed : 2.5; this.gone = (this.gone || 0) + dt * sp; U.go.value = this.gone % 8400; this.fever = lerp(this.fever || 0, playing && this.mult >= 8 ? 1 : 0, 1 - Math.exp(-dt * 2)); U.fever.value = this.fever;
    gates.position.z = -6 + this.gone % GAP; for (let i = 0; i < GN; i++) { const z = i * GAP + 6 - this.gone % GAP, w = z - U.bt.value * 55, k = .35 + L16[0] * .5 + Math.exp(-w * w * .02) * Math.exp(-U.bt.value * 2) * 1.6 + this.fever * .3; _c.copy(U.A.value).lerp(U.B.value, .5 + .5 * Math.sin(z * .08 + t * .5)).multiplyScalar(k * clamp((60 - z) / 25, 0, 1) * clamp(z / 14, .3, 1)); for (const g of gateGlow) g.setColorAt(i, _c); } for (const g of gateGlow) g.instanceColor.needsUpdate = true;
    zoneMat.opacity = .25 + p * .5; deckGlow.color.copy(U.A.value).multiplyScalar(1.5 + p * 1.5); hemi.intensity = 1 + p * .5;
    if (quality.high || !this.shardsSet) { this.shardsSet = true; const k0 = shards3.userData.k; for (let i = 0; i < 40; i++) { const s = shardP[i]; _e.set(t * s[5] * .3, t * s[5], s[4]); _q.setFromEuler(_e); _m.compose(_a.set(s[0], s[1] + Math.sin(t * s[5] + s[4]) * .5, s[2]), _q, _s.setScalar(k0 * s[3] * (1 + L16[(i % 13) + 2] * .35))); shards3.setMatrixAt(i, _m); } shards3.instanceMatrix.needsUpdate = true; }
    beams.forEach((b, i) => { b.cone.quaternion.copy(b.q0).multiply(_q.setFromEuler(_e.set(Math.sin(t * .5 + i) * .25, 0, Math.sin(t * .8 + i * 1.3) * .35))); b.set(.03 + L16[i % 2 ? 8 : 0] * .16 + this.fever * .05); });
    camera.position.copy(camBase); camera.position.x += Math.sin(t * .4) * .02; camera.position.z += p * -.03; this.shake = Math.max(0, (this.shake || 0) - dt * 2.5); if (this.shake > 0) { camera.position.x += rand(-1, 1) * this.shake * .05; camera.position.y += rand(-1, 1) * this.shake * .05; }
  },
  update(dt, t) {
    if (this.state === 'select' && songbar.style.display !== 'flex') songbar.style.display = 'flex';
    this.t += dt;
    this.env(dt, t);
    this.updateSaber(dt);
    sparks.update(dt, 0); rings.update(dt); cuts.update(dt); this.gainT = Math.max(0, (this.gainT || 0) - dt * 4);
    for (let i = this.halves.length - 1; i >= 0; i--) {
      const h = this.halves[i];
      h.v.y -= 9 * dt; h.obj.position.addScaledVector(h.v, dt);
      h.obj.rotation.x += h.w.x * dt; h.obj.rotation.y += h.w.y * dt; h.obj.rotation.z += h.w.z * dt;
      h.life -= dt; h.obj.scale.setScalar(clamp(h.life * 1.6, 0, 1));
      if (h.life <= 0) { scene.remove(h.obj); h.obj.geometry.dispose(); this.halves.splice(i, 1); }
    }
    if (this.state === 'select') {
      const cs = this.cards(); const h = cs.findIndex(c => inp.x > c.x && inp.x < c.x + c.w && inp.y > c.y && inp.y < c.y + c.h);
      if (h !== this.hover && h >= 0) sfx.blip();
      this.hover = h; if (h >= 0 && cs[h].look !== this.lookId) { this.setLook(cs[h].look); this.pulse = 1; U.bt.value = 0; }
      return;
    }
    if (this.state !== 'play') return;
    const song = this.song, st = song.time();
    // beat pulses for the lights
    while (this.pi < song.pulses.length && song.pulses[this.pi] <= st) { this.pulse = 1; U.bt.value = 0; this.pi++; }
    // spawn
    while (this.ni < this.notes.length && (this.notes[this.ni].t - st) * song.speed < SPAWN_DIST) {
      const n = this.notes[this.ni++];
      n.obj = makeBlock(n); n.rot = n.type === 'bomb' ? 0 : n.dir + Math.PI / 2;
      n.obj.position.set(LANE_X[n.lane], ROW_Y[n.row], -SPAWN_DIST);
      scene.add(n.obj); this.live.push(n);
    }
    // move + hit test: each block can only be cut by the saber of its colour
    for (let i = this.live.length - 1; i >= 0; i--) {
      const n = this.live[i];
      const zPrev = n.obj.position.z;
      const z = HIT_Z - (n.t - st) * song.speed;
      n.obj.position.z = z;
      const age = clamp((z + SPAWN_DIST) / 10, 0, 1);
      n.obj.rotation.z = n.rot + (1 - ease.out(age)) * Math.PI; n.obj.scale.setScalar(.4 + .6 * ease.out(age));
      if (n.type === 'bomb') n.obj.rotation.y = st * 2;
      let hitBy = null;
      if (z > HIT_Z - 1.6 && z < .45) {
        for (const sb of SABERS) {
          if (sb.i && !this.coop) continue;
          if (n.type === 'block' && this.coop && n.c !== sb.i) continue;
          if (!(sb.speed > 140 || sb.tipVel.length() > 2.6)) continue;
          let hit = false;
          for (let k = 1; k <= 8 && !hit; k++) {
            _q.slerpQuaternions(sb.qPrev, sb.qCur, k / 8);
            bladeDir(_q, _d);
            const hx = lerp(sb.handPrev.x, sb.handCur.x, k / 8), hy = lerp(sb.handPrev.y, sb.handCur.y, k / 8), hz = lerp(sb.handPrev.z, sb.handCur.z, k / 8);
            _a.set(hx, hy, hz).addScaledVector(_d, BLADE0);
            _b.set(hx, hy, hz).addScaledVector(_d, REACH);
            const c = _d.set(n.obj.position.x, n.obj.position.y, lerp(zPrev, z, k / 8));
            hit = segBox(_a, _b, c, (n.type === 'bomb' ? .18 : SIZE / 2) + .14);
          }
          if (hit && n.type === 'block' && !n.dot && angDiff(Math.atan2(sb.tipVel.y, sb.tipVel.x), n.dir) > BACKSWING * D2R) hit = false; // backswing: ignore
          if (hit) { hitBy = sb; break; }
        }
      }
      if (hitBy) { this.cut(n, hitBy); release(n.obj); this.live.splice(i, 1); continue; }
      if (z > .6) {
        release(n.obj); this.live.splice(i, 1);
        if (n.type === 'block') this.miss(n, 'Miss');
      }
    }
    if (this.energy <= 0) { this.finish(true); return; }
    if (st > song.duration && this.live.length === 0) this.finish(false);
  },
  breakCombo() {
    this.combo = 0; this.multHits = 0;
    this.mult = Math.max(1, this.mult / 2);
  },
  miss(n, label) {
    this.misses++; this.breakCombo();
    this.energy = Math.max(0, this.energy - .1);
    sfx.miss();
    const s = toScreen(n.obj.position, camera);
    pop(s.x, s.y - 30, label, '#ff8c8c', 38);
  },
  cut(n, sb) {
    const pos = n.obj.position.clone();
    const scr = toScreen(pos, camera);
    if (n.type === 'bomb') {
      sfx.boom(); buzz(350, sb.i); this.shake = 1; fx.hit(1.3); rings.spawn(pos, { color: 0xff5a1f, r: 2, d: .5 });
      sparks.spawn(pos, 60, ['#ff5a1f', '#ffd84a', '#ff2d55', '#ffffff'], 7, .05, -4, 1.1);
      this.breakCombo(); this.energy = Math.max(0, this.energy - .15);
      pop(scr.x, scr.y - 40, 'Bomb!', '#ff5a1f', 48);
      return;
    }
    const vx = sb.tipVel.x, vy = sb.tipVel.y;
    const swingAng = Math.atan2(vy, vx);
    const err = n.dot ? 0 : angDiff(swingAng, n.dir);
    const good = n.dot || err < DIR_OK * D2R;
    // halves, split along the swing
    const nrm = new THREE.Vector3(-Math.sin(swingAng), Math.cos(swingAng), 0);
    for (const s of [-1, 1]) {
      const g = new THREE.Mesh(halfGeo(n.obj.rotation.z, swingAng, s), good ? [bodyM[n.c], hotM[n.c]] : [badM, coldM]); g.position.copy(pos); scene.add(g);
      this.halves.push({ obj: g, v: nrm.clone().multiplyScalar(s * 2.4).add(new THREE.Vector3(vx * .06, vy * .06 - .6, -2.4)), w: new THREE.Vector3(rand(-3, 3), rand(-3, 3), s * rand(2, 4)), life: .8 });
    }
    if (!good) {
      sfx.bad(); this.misses++; this.breakCombo(); this.energy = Math.max(0, this.energy - .1);
      pop(scr.x, scr.y - 40, 'Wrong way', '#ff8c8c', 38);
      return;
    }
    const spd = clamp(Math.max(sb.speed / 650, sb.tipVel.length() / 7), 0, 1);
    const pts = Math.round(40 + 60 * spd + 15 * (1 - err / (DIR_OK * D2R)));
    this.hits++; this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.multHits++;
    const need = { 1: 2, 2: 4, 4: 8, 8: Infinity }[this.mult];
    if (this.multHits >= need) { this.mult *= 2; this.multHits = 0; }
    this.score += pts * this.mult;
    this.energy = Math.min(1, this.energy + .03);
    sfx.cut(); buzz(25, sb.i); padSound(sb.i, { f: 900, f2: 300, d: .06, vol: .3, type: 'triangle' }); this.pulse = Math.max(this.pulse, .7); sb.fl = 1; this.gainT = 1; cuts.spawn(pos, swingAng, camera.quaternion, sb.color, 1.7, .16); rings.spawn(pos, { color: sb.color, r: .55 + spd * .3, d: .3 }); fx.hit(.16 + spd * .16, { dir: [Math.cos(swingAng), Math.sin(swingAng)], stop: 0 });
    if (this.combo % 25 === 0) { pop(view.W / 2, view.H * .3, this.combo + ' in a row!', '#ffd84a', view.H * .08); for (let q = 0; q < 4; q++) sparks.spawn(_a.set(rand(-7, 7), rand(4, 8), -14), 24, ['#ffd84a', '#ffffff', n.c ? '#2d8cff' : '#ff2d55'], 7, .12, -5, 1.4); }
    sparks.spawn(pos, quality.high ? 20 : 10, COLS[n.c].spark, 5, .026, -4, .6);
    pop(scr.x, scr.y - view.H * .05, pts > 105 ? 'Perfect' : pts > 85 ? 'Great' : 'Good', pts > 105 ? '#ffd84a' : pts > 85 ? '#ffffff' : '#c8d4f0', view.H * (pts > 105 ? .058 : .045));
  },
  // ---- HUD ----
  draw2d(t) {
    const { W, H } = view;
    if (this.state === 'select') {
      const g = ctx.createLinearGradient(0, 0, 0, H * .36); g.addColorStop(0, 'rgba(8,6,30,.72)'); g.addColorStop(1, 'rgba(8,6,30,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * .36);
      text('Beat Slash', W / 2, H * .12, H * .115, '#fff', 'center', 800, H * .018); text('Cut each block the way its arrow points, on the beat', W / 2, H * .215, H * .038, '#ffe3f0', 'center', 700, H * .006);
      const s = H * .032, note = this.coop ? 'Co-op: Player 1 cuts red, Player 2 cuts blue' : inp.touch ? 'Tap a song' : 'Point at a song and press A'; ctx.font = `800 ${s}px 'Baloo 2', system-ui, sans-serif`; const nw = ctx.measureText(note).width + s * 2; plate(W / 2 - nw / 2, H * .285 - s, nw, s * 2, s, .7); text(note, W / 2, H * .287, s, this.coop ? '#8ec4ff' : '#ffd84a');
      this.cards().forEach((c, i) => songCard(c, i === this.hover, t)); if (!inp.touch) pointer('#ffffff'); return;
    }
    const song = this.song, m = Math.max(16, W * .022);
    if (song) { const p = clamp(song.time() / song.duration, 0, 1), w = W * .32, x = W / 2 - w / 2, y = m; plate(x - H * .02, y - H * .008, w + H * .04, H * .095, H * .03, .55); fit(song.name, W / 2, y + H * .024, H * .034, w * .9, '#fff', 700); ctx.fillStyle = 'rgba(255,255,255,.18)'; rrect(x, y + H * .058, w, H * .014, H * .007); ctx.fill(); if (p > .01) { ctx.fillStyle = this.color || '#ff2d78'; rrect(x, y + H * .058, Math.max(H * .014, w * p), H * .014, H * .007); ctx.fill(); } }
    { const w = H * .34; plate(m, m, w, H * .15, H * .035, .55); fit(this.score.toLocaleString(), m + H * .022, m + H * .055, H * (.072 + this.gainT * .008), w - H * .04, '#fff', 800, 'left'); text(this.combo > 1 ? this.combo + ' in a row' : 'Score', m + H * .022, m + H * .118, H * .033, this.combo > 1 ? '#ffd84a' : '#c9d5f5', 'left', 700); }
    { // multiplier ring
      const r = H * .062, x = W - m - r, y = m + r, need = { 1: 2, 2: 4, 4: 8, 8: 1 }[this.mult] || 1, k = this.mult >= 8 ? 1 : this.multHits / need; ctx.fillStyle = 'rgba(11,14,36,.62)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.lineWidth = H * .012; ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(x, y, r * .86, 0, 7); ctx.stroke(); ctx.strokeStyle = this.mult >= 8 ? '#ffd84a' : this.color || '#ff2d78'; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y, r * .86, -1.571, -1.571 + 6.283 * k + .001); ctx.stroke(); ctx.lineCap = 'butt'; text('×' + this.mult, x, y + H * .004, H * (.056 + (this.mult >= 8 ? .006 * Math.sin(t * 9) : 0)), this.mult >= 8 ? '#ffd84a' : '#fff'); }
    { const w = W * .26, x = W / 2 - w / 2, y = H * .945, h = H * .022, low = this.energy < .3; plate(x - 4, y - 4, w + 8, h + 8, h, .62); if (this.energy > .02) { ctx.fillStyle = low ? (Math.sin(t * 12) > 0 ? '#ff5a5a' : '#ffa0a0') : '#7ef0a4'; rrect(x, y, Math.max(h, w * this.energy), h, h / 2); ctx.fill(); } if (low) text('Energy low!', W / 2, y - H * .032, H * .034, '#ff9a9a', 'center', 800, H * .006); }
    if (song && this.state === 'play' && song.time() < 2.2) { const k = song.time() + 1.2, a = clamp(k * 4, 0, 1) * clamp((3.4 - k) * 3, 0, 1); ctx.save(); ctx.globalAlpha = a; text(this.coop ? 'P1 cuts red · P2 cuts blue' : 'Get ready', W / 2, H * .36, H * .09, '#fff', 'center', 800, H * .015); ctx.restore(); }
    if (this.state === 'paused') { ctx.fillStyle = 'rgba(8,10,28,.66)'; ctx.fillRect(0, 0, W, H); text('Paused', W / 2, H * .42, H * .11, '#fff'); if (inp.touch) keycap('', 'Tap to go on', W / 2, H * .57, H * .042, { fill: '#ffd84a', col: '#0b0e24' }); else { keycap('A', 'Go on', W / 2 - H * .03, H * .57, H * .042, { align: 'right' }); keycap('B', 'Songs', W / 2 + H * .05, H * .57, H * .042, { align: 'left', key: '#3c4a86' }); } }
    if (this.state === 'over') { const acc = this.total ? Math.round(this.hits / this.total * 100) : 0; results(this.failed ? 'Out of energy' : { S: 'Rank S: perfect!', A: 'Rank A: bravo!', B: 'Rank B', C: 'Rank C', D: 'Rank D' }[this.rank], [this.score.toLocaleString() + ' points', acc + '% cut · ' + this.maxCombo + ' in a row', this.songName], this.isBest, this.color || '#ff2d78'); }
  }
};
glow(Slash, { strength: .55, radius: .6, threshold: .82, vignette: .35, sat: 1.12, contrast: 1.04 });

const hex = n => '#' + n.toString(16).padStart(6, '0');
function songCard(c, on, t) {
  const l = LOOKS[c.look] || LOOKS.file, w = c.w, h = c.h, r = w * .09; ctx.save(); ctx.translate(c.x + w / 2, c.y + h / 2 - (on ? h * .025 : 0)); const s = on ? 1.05 : 1; ctx.scale(s, s); ctx.translate(-w / 2, -h / 2); if (!on) ctx.globalAlpha = .93;
  ctx.fillStyle = 'rgba(8,8,26,.92)'; rrect(0, 0, w, h, r); ctx.fill(); ctx.save(); rrect(0, 0, w, h, r); ctx.clip(); const ah = h * .56, g = ctx.createLinearGradient(0, 0, 0, ah); g.addColorStop(0, hex(l.top)); g.addColorStop(.55, hex(l.mid)); g.addColorStop(1, hex(l.low)); ctx.fillStyle = g; ctx.fillRect(0, 0, w, ah);
  const sr = w * .2, cy = ah * .56; for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283 - 1.571, e = w * (.02 + .08 * Math.abs(Math.sin(i * 1.7 + t * (on ? 6 : 1.4)))); ctx.strokeStyle = hex(i % 2 ? l.a : l.b); ctx.lineWidth = w * .016; ctx.beginPath(); ctx.moveTo(w / 2 + Math.cos(a) * sr * 1.16, cy + Math.sin(a) * sr * 1.16); ctx.lineTo(w / 2 + Math.cos(a) * (sr * 1.16 + e), cy + Math.sin(a) * (sr * 1.16 + e)); ctx.stroke(); }
  const g2 = ctx.createLinearGradient(0, cy - sr, 0, cy + sr); g2.addColorStop(0, hex(l.sunA)); g2.addColorStop(1, hex(l.sunB)); ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(w / 2, cy, sr, 0, 7); ctx.fill(); if (c.kind === 'none') text('+', w / 2, cy + sr * .08, sr * 1.7, '#0b0e24'); if (c.rank) text('DCBAS'[c.rank - 1], w / 2, cy + sr * .08, sr * 1.25, '#0b0e24'); ctx.restore();
  ctx.lineWidth = on ? 5 : 2.5; ctx.strokeStyle = on ? '#fff' : c.color; rrect(0, 0, w, h, r); ctx.stroke(); fit(c.name, w / 2, h * .665, w * .128, w * .9, '#fff'); fit(c.sub, w / 2, h * .785, w * .1, w * .9, c.color, 700); if (c.lv >= 0) for (let i = 0; i < 3; i++) { ctx.fillStyle = i <= c.lv ? c.color : 'rgba(255,255,255,.16)'; rrect(w / 2 + (i - 1.5) * w * .12 + w * .01, h * .87, w * .1, h * .028, h * .014); ctx.fill(); } ctx.restore();
}

// ---------- loading your own song ----------
async function loadFile(f) {
  if (!f) return;
  songmsg.textContent = 'Loading ' + f.name + '…';
  try {
    const r = await analyzeFile(f, 1, m => { songmsg.textContent = m; });
    if (r.times.length < 10) throw new Error('Could not find a clear beat in that file.');
    Slash.custom = { name: f.name.replace(/\.[^.]+$/, ''), buffer: r.buffer, times: r.times };
    songmsg.textContent = 'Ready: ' + r.times.length + ' blocks. Point at "' + Slash.custom.name.slice(0, 22) + '" and press A.';
  } catch (e) {
    songmsg.textContent = 'Could not use that file: ' + (e.message || 'unsupported format');
  }
}
fileIn.addEventListener('change', () => loadFile(fileIn.files[0]));
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && Slash.state === 'select') loadFile(f); });
