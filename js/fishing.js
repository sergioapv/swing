// Fishing: the phone is the rod. Lift back + flick forward to cast; jerk up when the bobber goes under;
// hold A (or circle your thumb on the phone's stick) to reel. Keep the line tension in the green.
// Three minutes on a mountain lake go from misty morning through a shower and sunset into a starry night, when Old Moonbeard rises.
import { THREE, view, ctx, inp, players, quality, renderer, sfx, buzz, go, games, text, rrect, results, pop, hudBox, plate, keycap, fit, Particles, store, clamp, lerp, rand, pick, D2R, tone, noise, fx, AC, master, getNoise, padSound } from './core.js?v=38';
import { glow, reflections, sky, Rings, dot } from './look.js?v=38';
import { loadModel, part, instances } from './assets.js?v=38';
import { V, C, TAU, ss, damp, rng, fbm, noise2, air, setWind, blow, land, terrain, mountains, meadow, forest, rocks, Lake, birds, Ambience } from './outdoor.js?v=38';

const [fishM, propM] = await Promise.all(['fish', 'props'].map(n => loadModel('fishing/' + n + '.glb')));
// w: how likely in the morning, in the rain, at sunset, at night
const FISH = [
  { id: 'sunny', name: 'Sunny Sunfish', min: .3, max: 1.1, pull: .6, stam: 4, w: [5, 1, 2, 0], say: 'Thinks every day is a holiday.', col: '#ff9a2a' },
  { id: 'perch', name: 'Stripy Perch', min: .3, max: 1.4, pull: .7, stam: 5, w: [5, 2, 2, 1], say: 'Never leaves home without stripes.', col: '#8aa83a' },
  { id: 'trout', name: 'Blushing Trout', min: .6, max: 2.6, pull: 1, stam: 7, w: [4, 3, 1, 0], say: 'Compliments make it even pinker.', col: '#ff8a9a' },
  { id: 'bass', name: 'Bigmouth Bass', min: 1, max: 4.2, pull: 1.2, stam: 9, w: [1, 4, 3, 0], say: 'Has never kept a secret.', col: '#5a9a3e' },
  { id: 'pike', name: 'Grumpy Pike', min: 2, max: 7.5, pull: 1.45, stam: 11, w: [0, 1, 4, 2], say: 'Woke up on the wrong side of the lake.', col: '#4f8a5a' },
  { id: 'carp', name: 'Golden Carp', min: 3, max: 9, pull: 1.3, stam: 12, w: [1, 0, 4, 0], say: 'Worth its weight in biscuits.', col: '#ffb02a' },
  { id: 'catfish', name: 'Professor Catfish', min: 2, max: 8, pull: 1.25, stam: 11, w: [0, 5, 0, 3], say: 'Your cat has some questions.', col: '#8a80a8' },
  { id: 'puffer', name: 'Puffed-up Puffer', min: .5, max: 2, pull: .8, stam: 6, w: [0, 0, 3, 3], say: 'Took a very deep breath.', col: '#ffd02a' },
  { id: 'eel', name: 'Lightning Eel', min: 1, max: 5, pull: 1.35, stam: 9, w: [0, 3, 0, 4], say: 'Bzzzt! Great for charging phones.', col: '#ffe83a' },
  { id: 'boot', name: 'Old Boot', min: .4, max: .9, pull: .35, stam: 2, w: [.5, .8, .5, .5], say: 'Somebody lives here. Sorry!', col: '#c07a40' },
  { id: 'moon', name: 'Old Moonbeard', min: 28, max: 46, pull: 1.12, stam: 15, w: [0, 0, 0, 0], say: 'King of the lake. A true legend!', col: '#9af4ff' }
];
const byId = Object.fromEntries(FISH.map(f => [f.id, f])), SPAN = 180;

// ---------- the lake ----------
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, view.W / view.H, .05, 900); scene.fog = new THREE.Fog(0xffffff, 40, 300);
const hemi = new THREE.HemisphereLight(0xffffff, 0x556644, .8), sun = new THREE.DirectionalLight(0xffffff, 2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; Object.assign(sun.shadow.camera, { left: -30, right: 34, top: 24, bottom: -30, near: 1, far: 150 }); sun.target.position.set(2, 0, -16); scene.add(hemi, sun, sun.target);
const DECK = .55, EYE = V(0, 2.22, 1.5), HAND = V(.38, 1.55, .72), ROD_L = 2.4;
const shoreD = (x, z) => Math.hypot(x / 34, (z + 44) / 46) + (noise2(x * .06 + 9, z * .06) - .5) * .3 + .42 * Math.exp(-((x - 27) ** 2 + (z + 40) ** 2) / 130);
const ground = (x, z) => { const e = shoreD(x, z), out = ss(1, 1.9, e), n = fbm(x * .05 + 3, z * .05); return e < 1 ? -ss(1, .72, e) * 4.6 * (.7 + .5 * n) - ss(1, .96, e) * .1 : .12 * ss(1, 1.05, e) + out * (4 + n * 14) + (n - .45) * 2 * ss(1.05, 1.3, e); };
const W = {};
{
  const R = rng(11), dry = (x, z, m = .25) => ground(x, z) > m, put = (n, f) => { const L = []; for (let i = 0; i < n * 9 && L.length < n; i++) { const q = f(R); if (q && dry(q[0], q[1], q[3] || .4)) L.push([q[0], q[1], q[2], ground(q[0], q[1])]); } return L; }, clear = (x, z) => Math.hypot(x - 25, z + 36) < 9 || (Math.abs(x) < 5 && z > -6);
  scene.add(terrain({ x0: -92, x1: 92, z0: -140, z1: 14, step: 1.75, h: ground, mat: land({ grass: [0x4c7a2e, 0x8fa844], dirt: 0x8a6a44, sand: 0xc8b080, rock: 0x8a8478, rock2: 0x5c564e, wind: .5 }), splat: (x, z, y) => [0, ss(.55, .1, y), 0] }));
  mountains(scene, { r0: 135, r1: 320, h: 118, seed: 3, snow: .46, rock: 0x7f88a4, rock2: 0x565e7c, grass: 0x4a6e42, from: -1.95, to: 1.95 });
  forest(scene, 'pine', put(74, r => { const a = r() * TAU, d = 1.1 + r() * .9, x = Math.cos(a) * 34 * d, z = -44 + Math.sin(a) * 46 * d; return z > 2 || clear(x, z) ? null : [x, z, .95 + r() * 1.05, .5]; }), [0x2f5a3a, 0x3f6e3e, 0x28503a, 0x4c7a44], { variants: 3, shadow: false });
  forest(scene, 'birch', put(26, r => { const s = r() < .5 ? -1 : 1, x = s * (7 + r() * 26), z = 4 - r() * 34; return clear(x, z) ? null : [x, z, .9 + r() * .5, .3]; }), [0x8fb044, 0xb8b84a, 0x7aa03c]);
  forest(scene, 'maple', put(9, r => { const s = r() < .5 ? -1 : 1, x = s * (12 + r() * 28), z = -6 - r() * 50; return clear(x, z) ? null : [x, z, 1 + r() * .5, .4]; }), [0xe88a2a, 0xd8602a]);
  W.grass = meadow(scene, 2700, r => { const x = (r() < .5 ? -1 : 1) * (2 + r() * 16), z = 6 - r() * 18; return dry(x, z, .12) ? [x, z, ground(x, z)] : null; }, { h: .42, a: 0x4a7a26, b: 0x9ab848, tip: 0xe8e498, flowers: { n: 130, c: ['#ffffff', '#ffd23a', '#c88aff'] } });
  W.reeds = meadow(scene, 420, r => { const x = (r() < .5 ? -1 : 1) * (2.6 + r() * 11), z = 4 - r() * 12, y = ground(x, z); return y < .06 && y > -.75 ? [x, z, y - .05] : null; }, { h: 1.35, a: 0x5a7a2e, b: 0x9aa04a, tip: 0xd8c070, blades: 7, wide: 1.6 });
  W.rocks = rocks(scene, put(14, r => { const a = r() * TAU, d = 1 + r() * .07; return [Math.cos(a) * 34 * d, -44 + Math.sin(a) * 46 * d, .5 + r() * 1.3, -.2]; }).filter(q => Math.abs(q[0]) > 3.2 || q[1] < -9).map(q => [q[0], q[3], q[1], q[2], .8]));
}
const lake = W.lake = new Lake(scene, { x0: -62, x1: 62, z0: -100, z1: 8, y: 0, step: 1.6, depth: (x, z) => -ground(x, z), reflect: inp.touch ? 0 : 896, clear: .34, chop: 1.05, foam: .8 });
const cab = new THREE.Group(); cab.add(part(propM, 'cabin').clone(), part(propM, 'windows').clone()); cab.position.set(24.5, Math.max(.3, ground(24.5, -36)) + .05, -36); cab.rotation.y = -.62; cab.scale.setScalar(1.15); scene.add(cab);
const winM = cab.children[1].material = cab.children[1].material.clone(); const boat = part(propM, 'boat').clone(); boat.scale.setScalar(1.25); scene.add(boat);
const deck = new THREE.Group(); deck.position.y = DECK; deck.rotation.y = Math.PI; deck.add(part(propM, 'dock').clone(), part(propM, 'lantern').clone(), part(propM, 'lamp').clone()); scene.add(deck); const lampM = deck.children[2].material = deck.children[2].material.clone(); const lampL = new THREE.PointLight(0xffb060, 0, 11, 1.7); lampL.position.set(-.95, DECK + 1.2, -1.6); scene.add(lampL);
const bucket = part(propM, 'bucket').clone(); bucket.position.set(-1.0, DECK + .03, .1); bucket.rotation.y = .5; scene.add(bucket);
// chimney smoke, ducks, lilies, a frog
const puffs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: dot(), transparent: true, opacity: .16, depthWrite: false, color: 0xffffff }), 14); puffs.frustumCulled = false; scene.add(puffs); const chim = V(1.6, 5.7, .5).applyMatrix4((cab.updateMatrixWorld(true), cab.matrixWorld));
const ducks = [0, 1, 2, 3].map(i => { const d = part(propM, 'duck').clone(); d.scale.setScalar(i ? .95 : 1.7); scene.add(d); return d; });
const LIL = []; { const R = rng(5); for (let i = 0; i < 16; i++) { const a = R() * TAU, d = Math.sqrt(R()) * 2.6; LIL.push([-5.6 + Math.cos(a) * d * 1.3, -4.6 + Math.sin(a) * d, .8 + R() * .7]); } scene.add(instances(part(propM, 'lily'), LIL.map(([x, z, s]) => ({ p: [x, .025, z], ry: R() * 6, s })))); const F = instances(part(propM, 'flower'), LIL.filter((_, i) => i % 4 === 1).map(([x, z, s]) => ({ p: [x + .1, .05, z], s: s * 1.4 }))); scene.add(F); }
const frog = part(propM, 'frog').clone(); frog.scale.setScalar(1.5); scene.add(frog);
// the cat
const cat = new THREE.Group(), catB = part(propM, 'cat_body').clone(), catH = part(propM, 'cat_head').clone(), catE = part(propM, 'cat_eyes').clone(), catT = part(propM, 'cat_tail').clone(); catE.position.sub(catH.position); catH.add(catE); cat.add(catB, catH, catT); cat.position.set(-.86, DECK + .035, -.62); cat.rotation.y = 2.5; cat.scale.setScalar(1.15); scene.add(cat); const CAT = { yaw: 0, pit: 0, blink: 2, hop: 0, look: V() };
const flock = birds(scene, 8, { at: [-10, 24, -80], r: 30 });
// stars and fireflies
const stars = (() => { const R = rng(8), p = []; for (let i = 0; i < 600; i++) { const a = (R() - .5) * 3.8, e = .05 + R() * R() * 1.4; p.push(Math.sin(a) * Math.cos(e) * 750, Math.sin(e) * 750, -Math.cos(a) * Math.cos(e) * 750); } const s = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), new THREE.PointsMaterial({ color: 0xdfeaff, size: 2.3, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); s.renderOrder = -6; s.frustumCulled = false; scene.add(s); return s; })();
const flies = (() => { const n = 70, p = [], k = []; for (let i = 0; i < n; i++) { const x = rand(-13, 13); p.push(x, rand(.3, 2.6), rand(-14, Math.abs(x) < 3 ? -4 : 1)); k.push(rand(0, 6)); } const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('k', new THREE.Float32BufferAttribute(k, 1)), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: air.t, a: { value: 0 }, m: { value: dot() } }, vertexShader: 'attribute float k; varying float b; uniform float t; void main(){ vec3 p = position + vec3(sin(t * .5 + k * 3.), sin(t * .8 + k * 5.) * .5, cos(t * .4 + k)) * .8; b = pow(max(0., sin(t * 1.4 + k * 2.)), 2.); vec4 q = modelViewMatrix * vec4(p, 1.); gl_PointSize = 60. / max(1., -q.z); gl_Position = projectionMatrix * q; }', fragmentShader: 'uniform sampler2D m; uniform float a; varying float b; void main(){ gl_FragColor = vec4(vec3(1.6, 1.9, .5) * b, texture2D(m, gl_PointCoord).a * a * b); }' }); const s = new THREE.Points(g, m); s.frustumCulled = false; scene.add(s); return s; })();
// rain and morning mist
const rain = (() => { const n = 900, p = [], e = []; for (let i = 0; i < n; i++) { const x = rand(-11, 11), y = rand(0, 12), z = rand(-19, 1); p.push(x, y, z, x, y, z); e.push(0, 1); } const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('e', new THREE.Float32BufferAttribute(e, 1)), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: air.t, a: { value: 0 } }, vertexShader: 'attribute float e; uniform float t; varying float k; void main(){ vec3 p = position; p.y = mod(p.y - t * 15., 12.) + e * .42; p.x += e * .05 + p.y * .1; k = e; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }', fragmentShader: 'uniform float a; varying float k; void main(){ gl_FragColor = vec4(.82, .9, 1., a * (.1 + .32 * (1. - k))); }' }); const s = new THREE.LineSegments(g, m); s.frustumCulled = false; scene.add(s); return s; })();
const mist = (() => { const p = []; for (let i = 0; i < 46; i++) p.push(rand(-34, 34), rand(.2, 1.6), rand(-62, -14)); const s = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), new THREE.PointsMaterial({ map: dot(), size: 15, transparent: true, opacity: .1, depthWrite: false, color: 0xffffff })); s.frustumCulled = false; s.renderOrder = 3; scene.add(s); return s; })();

// ---------- morning → shower → sunset → night ----------
const dome = sky(scene, { top: 0x2f6fc0, mid: 0x9ac4e0, low: 0xffe8cc, sun: 0xffe2b0, sunDir: [-.5, .3, -.8], clouds: .45, sunSize: 3 }), SU = dome.material.uniforms;
const DAY = [
  { name: 'Misty morning', top: 0x2f74cc, mid: 0x84bce6, low: 0xffdcb4, sun: 0xffd090, dir: [-.52, .3, -.8], cl: .42, cc: 0xffffff, size: 1.6, fog: [0xc4d8e0, 34, 290], hemi: [0xdcecff, 0x6a8a4a, .95], key: [0xffe8c0, 2.4, [-24, 26, -6]], lake: [0x0c4a58, 0x4fa898, 0x5f9cd4, 0xd8dcd4, 0x9a8a68], mist: .07, rain: 0, night: 0, wind: .35, env: { top: 0x7ab4e8, mid: 0xf4e8d8, ground: 0x4a7a5a, lampPower: 3, intensity: .5 }, song: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]] },
  { name: 'Summer shower', top: 0x4a5a74, mid: 0x7f93a6, low: 0xb4c2c8, sun: 0xb8c8d8, dir: [-.3, .5, -.8], cl: .92, cc: 0xa4b2c0, size: .1, fog: [0xa6b6be, 14, 165], hemi: [0xc8d8e8, 0x5a7060, 1.05], key: [0xd8e6f4, 1.05, [-12, 30, -2]], lake: [0x0e3a48, 0x3f7f80, 0x7a8ea2, 0xb8c6cc, 0x8a98a4], mist: .16, rain: 1, night: .15, wind: 1.3, env: { top: 0x7a8ca4, mid: 0xc4d0d8, ground: 0x4a5a50, lampPower: 2, intensity: .5 }, song: [[0, 3, 7, 10], [5, 8, 12, 15], [8, 12, 15, 19], [7, 10, 14, 17]] },
  { name: 'Golden sunset', top: 0x3a3f8c, mid: 0xe0787a, low: 0xffa84a, sun: 0xff9c40, dir: [-.3, .1, -.95], cl: .55, cc: 0xffb0a0, size: 6, fog: [0xe8946a, 42, 300], hemi: [0xffd0b8, 0x6a5a4a, .95], key: [0xffb070, 2.6, [-26, 15, -14]], lake: [0x142c4c, 0x4a7a8a, 0x8a6a9c, 0xffc48a, 0x9a6030], mist: .04, rain: 0, night: .45, wind: .5, env: { top: 0x5a5aa4, mid: 0xffb890, ground: 0x4a4a50, lamp: 0xffd0a0, lampPower: 3, intensity: .6 }, song: [[0, 4, 7, 14], [5, 9, 12, 19], [9, 12, 16, 23], [7, 11, 14, 21]] },
  { name: 'Starry night', top: 0x04081e, mid: 0x122450, low: 0x3a5a94, sun: 0xc8dcff, dir: [.2, .33, -.92], cl: .24, cc: 0x33467a, size: 7, fog: [0x223a66, 30, 240], hemi: [0x86a8ee, 0x2c4464, .95], key: [0xa8c4ff, 1.35, [14, 26, -18]], lake: [0x061838, 0x1a4a70, 0x142858, 0x3a5a94, 0x46506a], mist: .05, rain: 0, night: 1, wind: .3, env: { top: 0x1a3066, mid: 0x5a78b0, ground: 0x1a2a40, lamp: 0xffd0a0, lampPower: 3, intensity: .55 }, song: [[0, 7, 14, 16], [9, 16, 19, 24], [5, 12, 16, 21], [7, 14, 17, 23]] }
];
for (const D of DAY) { reflections(scene, D.env); D.envT = scene.environment; for (const k of ['top', 'mid', 'low', 'sun', 'cc']) D[k] = C(D[k]); D.lake = D.lake.map(C); D.fogC = C(D.fog[0]); D.h0 = C(D.hemi[0]); D.h1 = C(D.hemi[1]); D.kc = C(D.key[0]); D.dirV = V(...D.dir).normalize(); D.kp = V(...D.key[2]); }
const AT = [0, 40, 56, 88, 104, 134, 150, 999], cl2 = (o, a, b, k) => o.copy(a).lerp(b, k), NOW = { rain: 0, night: 0, i: 0 };
function daylight(el) {
  let i = 0, k = 0; for (let j = 0; j < 4; j++) { if (el >= AT[j * 2]) { i = j; k = 0; } if (j < 3 && el >= AT[j * 2 + 1] && el < AT[j * 2 + 2]) { i = j; k = ss(0, 1, (el - AT[j * 2 + 1]) / (AT[j * 2 + 2] - AT[j * 2 + 1])); } }
  const a = DAY[i], b = DAY[Math.min(3, i + 1)], L = (x, y) => lerp(x, y, k), dip = i === 2 ? Math.abs(k * 2 - 1) : 1, near = k < .5 ? a : b;
  cl2(SU.top.value, a.top, b.top, k); cl2(SU.mid.value, a.mid, b.mid, k); cl2(SU.low.value, a.low, b.low, k); cl2(SU.sun.value, a.sun, b.sun, k).multiplyScalar(dip); cl2(SU.cc.value, a.cc, b.cc, k); SU.cl.value = L(a.cl, b.cl); SU.ss.value = L(a.size, b.size); if (i === 2) SU.sd.value.copy(near.dirV); else SU.sd.value.copy(a.dirV).lerp(b.dirV, k).normalize();
  cl2(scene.fog.color, a.fogC, b.fogC, k); scene.fog.near = L(a.fog[1], b.fog[1]); scene.fog.far = L(a.fog[2], b.fog[2]); cl2(hemi.color, a.h0, b.h0, k); cl2(hemi.groundColor, a.h1, b.h1, k); hemi.intensity = L(a.hemi[2], b.hemi[2]); cl2(sun.color, a.kc, b.kc, k); sun.intensity = L(a.key[1], b.key[1]) * dip; sun.position.copy(i === 2 ? near.kp : a.kp).lerp(i === 2 ? near.kp : b.kp, k).add(sun.target.position);
  const U = lake.u; [U.deep, U.shal, U.sT, U.sL, U.sc].forEach((u, j) => cl2(u.value, a.lake[j], b.lake[j], k)); U.sc.value.multiplyScalar(dip); U.sd.value.copy(SU.sd.value); U.rain.value = NOW.rain = L(a.rain, b.rain); scene.environment = near.envT; scene.environmentIntensity = L(a.env.intensity, b.env.intensity); NOW.night = L(a.night, b.night); NOW.i = k < .5 ? i : i + 1; setWind(L(a.wind, b.wind), L(a.wind, b.wind) * .2);
  rain.visible = NOW.rain > .02; rain.material.uniforms.a.value = NOW.rain; mist.material.opacity = L(a.mist, b.mist); mist.material.color.copy(scene.fog.color); const n = NOW.night, n2 = ss(.6, 1, n); stars.material.opacity = n2 * .9; stars.visible = n2 > .01; flies.material.uniforms.a.value = ss(.4, 1, n); flies.visible = n > .4; lampL.intensity = 9 * ss(.1, .7, n); lampM.emissiveIntensity = .6 + 3.4 * ss(.1, .6, n); winM.emissiveIntensity = .25 + 2.6 * ss(.1, .6, n); flock.mesh.visible = n < .7; puffs.material.color.copy(scene.fog.color).multiplyScalar(1.15);
}

// ---------- fish that swim: the body bends in the vertex shader ----------
function makeFish(id) {
  const g = new THREE.Group(), m = part(fishM, id).clone(), u = { ph: { value: rand(0, 6) }, am: { value: .06 }, bd: { value: 0 }, gl: { value: id === 'moon' ? .55 : 0 } }, eel = id === 'eel', K = new Map(); m.position.set(0, 0, 0);
  if (id !== 'boot') m.traverse(o => { if (!o.isMesh) return; let q = K.get(o.material); if (!q) { q = o.material.clone(); q.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = 'uniform float ph, am, bd;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n { float w = ${eel ? '.35 + .65 *' : ''} smoothstep(.34, -.75, position.z); transformed.x += sin(position.z * ${eel ? '13.' : '5.5'} + ph) * am * w * ${eel ? '1.1' : '2.2'} + bd * (position.z - .1) * (position.z - .1); }`); s.fragmentShader = 'uniform float gl;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * gl * (1. + 2.5 * smoothstep(.45, .8, diffuseColor.g));'); }; q.customProgramCacheKey = () => 'fish' + eel; K.set(o.material, q); } o.material = q; o.frustumCulled = false; });
  g.add(m); g.userData = { u, id, m }; g.visible = false; return g;
}
const swim = (g, dt, speed, amp) => { const u = g.userData.u; u.ph.value += dt * speed; u.am.value = damp(u.am.value, amp, 6, dt); };
const sizeOf = F => (F.sp.id === 'eel' ? .9 : F.sp.id === 'boot' ? 1.1 : .62) + .27 * Math.sqrt(F.kg);
const poolA = {}, poolB = {}; for (const f of FISH) { const a = poolA[f.id] = makeFish(f.id), b = poolB[f.id] = makeFish(f.id); a.traverse(o => { o.castShadow = o.receiveShadow = false; }); b.traverse(o => { o.castShadow = o.receiveShadow = false; }); scene.add(a); }
// the shoal you can see in the lake: each one is a dark shape under the surface; cast close to the one you want
const shadeT = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); x.filter = 'blur(5px)'; x.fillStyle = '#fff'; x.beginPath(); x.ellipse(32, 52, 13, 36, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(32, 80); x.lineTo(14, 116); x.lineTo(50, 116); x.fill(); return new THREE.CanvasTexture(c); })();
const shoal = Array.from({ length: 6 }, () => { const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x04141c, alphaMap: shadeT, transparent: true, opacity: 0, depthWrite: false })); s.renderOrder = 3; scene.add(s); return { s, p: V(), a: 0, ta: 0, sp: 1, F: null, t: 0, show: 0, wait: 0 }; });
const glowS = new THREE.Mesh(new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dot(), color: 0x3fb8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); glowS.renderOrder = 4; glowS.position.y = .05; scene.add(glowS);

// ---------- rod, line, bobber ----------
const rod = new THREE.Group(), gripG = new THREE.Group(), crank = part(propM, 'crank').clone(); gripG.rotation.y = Math.PI; gripG.add(part(propM, 'grip').clone(), crank); rod.add(gripG); scene.add(rod);
const RN = 18, shaftM = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 10), new THREE.MeshPhysicalMaterial({ roughness: .22, metalness: .35, clearcoat: .8 }), RN); shaftM.frustumCulled = false; for (let i = 0; i < RN; i++) shaftM.setColorAt(i, C([3, 7, 11, 15].includes(i) ? 0xffd050 : i > 15 ? 0xfff4e0 : 0xa81c28)); scene.add(shaftM);
const eyelets = new THREE.InstancedMesh(new THREE.TorusGeometry(1, .22, 8, 18), new THREE.MeshStandardMaterial({ color: 0xe8ecf4, metalness: 1, roughness: .25 }), 5); eyelets.frustumCulled = false; scene.add(eyelets);
const flex = V(), flexV = V(), tip0 = V(), _bd = V(), _p1 = V(), _p2 = V(), _sq = new THREE.Quaternion(), _sm = new THREE.Matrix4(), _ss = V(), UPV = V(0, 1, 0), FWD = V(0, 0, 1), _f = V(), _tip = V(), _a = V(), _b = V();
const LN = 30, lineG = new THREE.BufferGeometry(), lineP = new Float32Array(LN * 6), lineI = []; for (let i = 0; i < LN - 1; i++) lineI.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); lineG.setAttribute('position', new THREE.BufferAttribute(lineP, 3)); lineG.setIndex(lineI); const lineM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75, side: THREE.DoubleSide, depthWrite: false }), line = new THREE.Mesh(lineG, lineM); line.frustumCulled = false; line.renderOrder = 5; scene.add(line);
const bobber = part(propM, 'bobber').clone(); bobber.scale.setScalar(1.35); scene.add(bobber);
const splash = new Particles(scene, 320, false), drops = new Particles(scene, 200, true), rings = new Rings(scene, 6); splash.mesh.geometry = drops.mesh.geometry = new THREE.IcosahedronGeometry(.6, 1); splash.mesh.material.transparent = true; splash.mesh.material.opacity = .85;
const rays = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: air.t, a: { value: 0 }, c: { value: C(0xffd890) } }, vertexShader: 'varying vec2 u; void main(){ u = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float t, a; uniform vec3 c; void main(){ float r = length(u) * 2., g = atan(u.y, u.x + .0001), k = smoothstep(.1, .9, .5 + .5 * sin(g * 11. + t * .6)) * .6 + .4 * smoothstep(.2, .9, .5 + .5 * sin(g * 7. - t * .4)); gl_FragColor = vec4(c * (k * .7 + .5) , a * max(0., 1. - r) * smoothstep(0., .25, r + .1)); }' })); rays.visible = false; scene.add(rays);
lake.hide.push(line, deck, cat, bucket, W.reeds, flies, bobber, rod, shaftM, eyelets, W.grass, W.rocks, rays, glowS, splash.mesh, rain, mist, ...shoal.map(s => s.s), ...Object.values(poolA));

// ---------- the fish camera: a round window under the surface ----------
const deep = new THREE.Scene(), dCam = new THREE.PerspectiveCamera(36, 1, .05, 40), dRT = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 }), over = new THREE.Scene(), oCam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1), win = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ map: dRT.texture, depthTest: false, depthWrite: false })); over.add(win); dCam.position.set(.2, .1, 3.5); dCam.lookAt(0, -.08, 0);
const dFog = deep.fog = new THREE.Fog(0x2a8aa0, 3.5, 13), dHemi = new THREE.HemisphereLight(0xbff4ff, 0x2a6a70, 1.5), dSun = new THREE.DirectionalLight(0xffffff, 2.2); dSun.position.set(2, 5, 4); deep.add(dHemi, dSun);
{
  const bg = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: dFog.color }, k: { value: 1 } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 d; uniform vec3 a; uniform float k; void main(){ float y = normalize(d).y; gl_FragColor = vec4(a * mix(.45, 2.1, smoothstep(-.35, .6, y)), 1.); }' }); deep.add(new THREE.Mesh(new THREE.SphereGeometry(30, 20, 14), bg));
  const fm = new THREE.MeshStandardMaterial({ color: 0xd8c48a, roughness: 1 }); fm.onBeforeCompile = s => { s.uniforms.uT = air.t; s.uniforms.uD = { value: air.d.value }; s.vertexShader = 'varying vec2 wx;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n wx = position.xz;'); s.fragmentShader = 'varying vec2 wx; uniform float uT; uniform sampler2D uD;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n { float a = texture2D(uD, wx * .09 + uT * .013).b, b = texture2D(uD, wx * .11 - uT * .016).b; float c = 1. - abs(a - b) * 7.; diffuseColor.rgb *= .75 + 1.7 * pow(max(c, 0.), 5.) + .3 * texture2D(uD, wx * .5).a; }'); };
  const fg = new THREE.PlaneGeometry(26, 22, 40, 34).rotateX(-Math.PI / 2), p = fg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, fbm(p.getX(i) * .4 + 5, p.getZ(i) * .4, 3) * .9 - .4); fg.computeVertexNormals(); const f = new THREE.Mesh(fg, fm); f.position.set(0, -1.5, -5); deep.add(f);
  const wg = new THREE.PlaneGeometry(.13, 1, 1, 8).translate(0, .5, 0), wm = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }); wm.onBeforeCompile = s => { s.uniforms.uT = air.t; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { vec4 w = instanceMatrix * vec4(0., 0., 0., 1.); transformed.x *= 1. - uv.y * .8; transformed.x += sin(uT * 1.3 + w.x * 2. + uv.y * 3.) * .22 * uv.y; transformed.z += cos(uT + w.z + uv.y * 2.) * .15 * uv.y; }'); };
  const n = 130, w = new THREE.InstancedMesh(wg, wm, n), o = new THREE.Object3D(), R = rng(4); for (let i = 0; i < n; i++) { const g = i % 9, cx = [-2.6, 2.4, -4.4, 3.8, -1.5, 1.2, 5, -6, .2][g], cz = [-1.4, -2, -3.4, -4, -5, -6, -5.4, -5, -7][g]; o.position.set(cx + (R() - .5) * 1.1, -1.55, cz + (R() - .5) * .8); o.rotation.y = R() * 6; o.scale.set(1 + R(), .7 + R() * 1.7, 1); o.updateMatrix(); w.setMatrixAt(i, o.matrix); w.setColorAt(i, C(pick([0x3f9a3a, 0x6ab83f, 0x2f8a5a, 0x9ac04a])).multiplyScalar(.7 + R() * .5)); } w.frustumCulled = false; deep.add(w);
  const st = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ color: 0x8a94a0, roughness: .9 }), 9); for (let i = 0; i < 9; i++) { o.position.set((R() - .5) * 9, -1.5, -1 - R() * 5); o.scale.set(.2 + R() * .5, .15 + R() * .3, .2 + R() * .4); o.rotation.y = R() * 6; o.updateMatrix(); st.setMatrixAt(i, o.matrix); } deep.add(st);
  const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: air.t }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float t; void main(){ float k = .5 + .5 * sin(u.x * 17. + sin(t * .4) * 2.) * sin(u.x * 7. - t * .5); gl_FragColor = vec4(.8, 1., 1., k * k * .22 * u.y * u.y * smoothstep(0., .2, u.x) * smoothstep(1., .8, u.x)); }' }); for (const [x, z, r] of [[-1, -1.8, .22], [1.6, -3, .28]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(5, 6), sm); m.position.set(x, .8, z); m.rotation.z = r; deep.add(m); }
}
const hook = new THREE.Group(); { const m = new THREE.MeshStandardMaterial({ color: 0xe8ecf4, metalness: .9, roughness: .25 }), a = new THREE.Mesh(new THREE.TorusGeometry(.09, .014, 8, 20, 3.6), m); a.rotation.z = Math.PI; a.position.set(0, 0, 0); const b = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, .22, 8), m); b.position.set(-.09, .1, 0); const l = new THREE.Mesh(new THREE.CylinderGeometry(.005, .005, 4, 5), new THREE.MeshBasicMaterial({ color: 0xffffff })); l.position.set(-.09, 2.2, 0); const w = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-.12, .02, .02), V(-.05, -.09, .03), V(.05, -.1, .02), V(.1, -.02, .02), V(.17, -.1, .03), V(.24, -.05, .02)]), 24, .032, 10), new THREE.MeshPhysicalMaterial({ color: 0xff7a9a, roughness: .3, clearcoat: .6 })); hook.add(a, b, l, w); deep.add(hook); }
const bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .05, transparent: true, opacity: .4 }), 26); bub.frustumCulled = false; deep.add(bub); const BUB = Array.from({ length: 26 }, () => ({ x: rand(-2, 2), y: rand(-1.5, 2), z: rand(-2, 1), s: rand(.012, .045) })), _o = new THREE.Object3D(); for (const f of FISH) deep.add(poolB[f.id]);
const CAMF = { k: 0, z: 0, x: 0, y: 0, yaw: 0, sc: 1 };

// ---------- the log book ----------
const PIC = {}; let picsDone = false;
function portraits() {
  if (picsDone) return; picsDone = true; const w = 240, h = 160, s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, w / h, .1, 20), rt = new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.UnsignedByteType }), px = new Uint8Array(w * h * 4), old = renderer.getRenderTarget(); s.environment = DAY[0].envT; s.environmentIntensity = .7; s.add(new THREE.HemisphereLight(0xffffff, 0x8a9ab0, 1.3)); const d = new THREE.DirectionalLight(0xffffff, 2.4); d.position.set(2, 3, 3); s.add(d); c.position.set(.7, .3, 3.1); c.lookAt(0, 0, 0); const ca = renderer.getClearAlpha(); renderer.setClearAlpha(0);
  for (const f of FISH) { const m = poolB[f.id], P = m.parent; s.add(m); m.visible = true; m.position.set(f.id === 'eel' ? 0 : -.03, 0, 0); m.rotation.set(0, 1.15, 0); m.scale.setScalar(f.id === 'moon' ? .95 : f.id === 'boot' ? 1.15 : f.id === 'puffer' ? 1.2 : 1.2); m.userData.u.ph.value = 1; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(s, c); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); P.add(m); m.visible = false; const mk = sil => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'), im = x.createImageData(w, h); for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const a = ((h - 1 - y) * w + i) * 4, b = (y * w + i) * 4, al = px[a + 3]; for (let q = 0; q < 3; q++) im.data[b + q] = sil ? [74, 98, 164][q] : 255 * Math.pow(Math.min(1, px[a + q] / Math.max(1, al)), 1 / 2.2); im.data[b + 3] = al; } x.putImageData(im, 0, 0); return cv; }; PIC[f.id] = [mk(true), mk(false)]; }
  renderer.setRenderTarget(old); renderer.setClearAlpha(ca); rt.dispose();
}
const logKg = id => store.get('fish-' + id), amb = new Ambience({ bpm: 76, root: 50, chords: DAY[0].song, pluck: .05, pad: .055, bass: .05, windVol: .05 });
let hiss = null; function rainSound(v) { if (!AC || AC.state !== 'running') return; if (!hiss && v > .02) { const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = getNoise(); s.loop = true; f.type = 'highpass'; f.frequency.value = 1900; g.gain.value = 0; s.connect(f).connect(g).connect(master); s.start(); hiss = { s, g }; } if (hiss) { hiss.g.gain.setTargetAtTime(v * .1, AC.currentTime, .4); if (v <= .02 && hiss.g.gain.value < .002) stopRain(); } } function stopRain() { if (hiss) { try { hiss.s.stop(); hiss.g.disconnect(); } catch (_) {} hiss = null; } }

export const Fishing = {
  id: 'fishing', scene, camera, FISH, NOW,
  howto: {
    title: 'Fishing', color: '#4fc3e8', pose: 'rod',
    phone: 'Fishing: hold like a rod. Tip up + flick forward to cast. Hold A (or circle the stick) to reel.',
    lines: [
      'Hold the phone like a fishing rod handle: grip the bottom, screen up, top edge forward and a little up.',
      'Cast: tip the rod up a little, then flick it forward. A faster flick casts further. Aim for a shadow!',
      'When the bobber is pulled under (the phone buzzes), flick the rod up (or press A) to hook the fish.',
      'Reel: hold A, or circle your thumb on the stick for faster reeling.',
      'When the fish runs, point the rod the other way and ease off, or the line snaps.'
    ]
  },
  prepare() { portraits(); const S = Object.values(poolB); S.forEach(f => { f.visible = true; }); Object.values(poolA).forEach(f => { f.visible = true; }); rays.visible = rain.visible = stars.visible = flies.visible = true; this.warm = 1; dRT.setSize(64, 64); const o = renderer.getRenderTarget(); renderer.setRenderTarget(dRT); renderer.render(deep, dCam); renderer.setRenderTarget(o); S.forEach(f => { f.visible = false; }); },
  enter() {
    Object.assign(this, { state: 'setup', t: 0, time: SPAN, caught: [], kg: 0, tension: 0, msg: '', msgT: 0, reel0: inp.reel, fish: null, me: null, jump: null, hero: null, phase: -1, banner: 0, best: 0, cardK: 0, castN: 0, news: 0, idleT: 0, bob: 0, aHit: false, done: false });
    this.lure = V(0, 0, -8); this.lv = V(); this.look = V(0, .3, -20); this.fov = 55; for (const f of FISH) { poolA[f.id].visible = poolB[f.id].visible = false; } rays.visible = false; splash.clear(); drops.clear(); daylight(0); shoal.forEach((s, i) => { s.F = null; s.legend = s.toLegend = false; s.wait = .01 + i * .3; s.show = 0; s.me = false; }); glowS.material.opacity = 0; CAMF.k = 0; this.legend = false; flex.set(0, 0, 0); flexV.set(0, 0, 0); tip0.set(0, 0, 0);
  },
  begin() { this.reel0 = inp.reel; },
  exit() { amb.stop(); stopRain(); },
  resize() { camera.aspect = view.W / view.H; camera.updateProjectionMatrix(); },
  press(k) {
    if (k === 'b') { if (this.state === 'setup' || this.state === 'over') go(games.menu); else this.enter(); return; }
    if (this.state === 'over') { if (k === 'a') this.enter(); return; }
    if (k !== 'a') return;
    if (this.state === 'setup') { this.state = 'ready'; this.idleT = 0; tone(660, .12, { vol: .2 }); tone(990, .2, { vol: .2, delay: .09 }); }
    else if (this.state === 'bite') this.aHit = true;          // A also sets the hook
    else if (this.state === 'caught' && this.t < 2.6) this.t = Math.min(this.t, .35);
    else if (this.state === 'ready' && this.idleT > .6) this.cast(.45);
  },
  // ---------- rod ----------
  tip(out) { return out.copy(HAND).addScaledVector(_f.set(0, 0, -1).applyQuaternion(inp.q), ROD_L).add(flex); },
  // spring model for the rod tip: it lags behind quick moves, wobbles, and bows towards a pulling fish
  bendRod(dt) {
    const f = _f.set(0, 0, -1).applyQuaternion(inp.q), rigid = _p1.copy(HAND).addScaledVector(f, ROD_L);
    if (tip0.lengthSq()) flex.addScaledVector(_p2.subVectors(rigid, tip0), -.22);
    tip0.copy(rigid); _bd.set(0, -.06, 0);
    if (this.state === 'fight') { _p2.subVectors(this.lure, rigid).normalize(); _p2.addScaledVector(f, -_p2.dot(f)); _bd.addScaledVector(_p2, .3 + this.tension * .95 + (this.surge > 0 ? Math.sin(performance.now() * .05) * .03 : 0)); }
    const h = Math.min(dt, .033); flexV.addScaledVector(_p2.subVectors(_bd, flex), 190 * h).multiplyScalar(Math.exp(-9 * h)); flex.addScaledVector(flexV, h).clampLength(0, 1.25);
    const at = (u, o) => { o.copy(HAND).addScaledVector(f, ROD_L * (u - .06 * flex.lengthSq() * u * u)).addScaledVector(flex, u * u * (1.35 - .35 * u)); return o; };
    for (let i = 0; i < RN; i++) { at(i / RN, _p1); at((i + 1) / RN, _p2); const len = _p1.distanceTo(_p2), r = lerp(.0135, .0035, i / (RN - 1)); _sq.setFromUnitVectors(UPV, _bd.subVectors(_p2, _p1).normalize()); _sm.compose(_a.copy(_p1).add(_p2).multiplyScalar(.5), _sq, _ss.set(r, len * 1.03, r)); shaftM.setMatrixAt(i, _sm); const q = [4, 8, 12, 15, 17].indexOf(i); if (q >= 0) { _sq.setFromUnitVectors(FWD, _bd); const s = lerp(.03, .011, q / 4); _sm.compose(_p2.addScaledVector(_b.set(0, -1, 0).applyQuaternion(inp.q), s + r), _sq, _ss.set(s, s, s)); eyelets.setMatrixAt(q, _sm); } }
    shaftM.instanceMatrix.needsUpdate = eyelets.instanceMatrix.needsUpdate = true;
  },
  waterY(x, z, t) { return Math.sin(x * .8 + t * 1.3) * .015 + Math.sin(z * .7 + t * .9) * .015; },
  // ---------- which fish ----------
  pickFish(legend) {
    if (legend) return { sp: byId.moon, kg: +(28 + Math.pow(Math.random(), 1.5) * 18).toFixed(1) };
    const i = NOW.i; let s = 0; for (const f of FISH) s += f.w[i]; let r = Math.random() * s, sp = FISH[0]; for (const f of FISH) if ((r -= f.w[i]) <= 0 && f.w[i]) { sp = f; break; }
    return { sp, kg: +(sp.min + Math.pow(Math.random(), 1.6) * (sp.max - sp.min)).toFixed(1) };
  },
  placeFish(s, legend) { s.F = this.pickFish(legend); s.legend = !!legend; const a = rand(-.62, .62), d = legend ? 17 : rand(6, 22); s.p.set(Math.sin(a) * d, 0, -Math.cos(a) * d); s.a = s.ta = rand(0, 6); s.show = 0; s.t = 0; s.me = false; s.leap = rand(6, 26); },
  school(dt, t) {
    for (const s of shoal) {
      if (s.wait > 0) { s.wait -= dt; s.s.material.opacity = 0; if (s.wait <= 0) this.placeFish(s, s.toLegend); s.toLegend = false; continue; }
      const mine = s.me; if (!mine) { s.show = Math.min(1, s.show + dt * .7); if ((s.t -= dt) < 0) { s.t = rand(1, 3); s.ta = s.a + rand(-1.3, 1.3); s.sp = rand(.25, s.legend ? .6 : .9); } if (s.p.x < -13 || s.p.x > 13 || s.p.z < -25 || s.p.z > -5.5) s.ta = Math.atan2(-s.p.x, -13 - s.p.z); const da = Math.atan2(Math.sin(s.ta - s.a), Math.cos(s.ta - s.a)); s.a += da * dt * 1.4; s.p.x += Math.sin(s.a) * s.sp * dt; s.p.z += Math.cos(s.a) * s.sp * dt; if (Math.random() < dt * .25) lake.ripple(s.p.x, s.p.z, s.legend ? 1 : .5); if ((s.leap -= dt) < 0 && !this.hop && !s.legend && s.F.sp.id !== 'boot' && this.state !== 'fight') { s.leap = rand(14, 34); this.hop = { t: 0, s, m: poolA[s.F.sp.id] }; } }
      const L = sizeOf(s.F) * (s.legend ? 1.15 : 1); s.s.visible = !(mine && this.state === 'caught'); s.s.position.set(s.p.x + Math.sin(t * 5 + s.p.x) * .02, .035, s.p.z); s.s.rotation.y = s.a; s.s.scale.set(L * .75, 1, L * .62); s.s.material.opacity = s.show * (this.hop && this.hop.s === s ? .15 : .55) * (1 - .5 * NOW.rain);
      if (s.legend) { glowS.position.x = s.p.x; glowS.position.z = s.p.z; glowS.material.opacity = s.show * (.5 + .16 * Math.sin(t * 2.2)); }
    }
    // now and then one jumps, so you can see who lives there
    const H = this.hop; if (H) { H.t += dt / .95; const k = H.t, m = H.m, s = H.s, L = sizeOf(s.F); if (H.t - dt / .95 <= 0) { this.splashAt(s.p.x, s.p.z, .6); } if (k >= 1 || this.hero === m) { if (this.hero !== m) { m.visible = false; this.splashAt(s.p.x, s.p.z, .8); } this.hop = null; } else { const dx = Math.sin(s.a), dz = Math.cos(s.a); s.p.x += dx * dt * 1.6; s.p.z += dz * dt * 1.6; m.visible = true; m.scale.setScalar(L); m.position.set(s.p.x, Math.sin(k * Math.PI) * 1.35 - .15, s.p.z); m.rotation.set(-(.5 - k) * 2, s.a, Math.sin(k * 9) * .3, 'YXZ'); swim(m, dt, 26, .1); } }
  },
  splashAt(x, z, k = 1) { _p2.set(x, .05, z); splash.spawn(_p2, 10 + 16 * k | 0, ['#dff2fa', '#ffffff', '#a8d8e8'], 1.6 + 1.6 * k, .05, -9, .7); lake.ripple(x, z, 1.6 * k); rings.spawn(_p2, { color: 0xcfe8f5, r: .7 + k, d: .8, flat: true }); noise(.2 + .25 * k, { f: 900, q: .6, vol: .12 + .3 * k }); },
  // ---------- casting ----------
  cast(power) {
    const yaw = clamp(inp.ayaw, -42, 42) * D2R, s = 6 + power * 10.5; this.lv.set(Math.sin(yaw) * s, 4 + power * 2.6, -Math.cos(yaw) * s); this.lure.copy(_tip); this.state = 'cast'; this.power = power; this.castN++;
    noise(.4, { f: 1000, f2: 3600, q: 2, vol: .28 }); noise(1.1, { f: 5200, q: 6, vol: .05 }); buzz(25); padSound(0, { f: 900, f2: 2200, d: .3, vol: .15 });
  },
  update(dt, t) {
    blow(t); amb.update(); this.msgT -= dt; this.idleT += dt; const S = this.state;
    if (S !== 'over' && S !== 'caught' && S !== 'setup') { const b = Math.ceil(this.time); this.time -= dt; if (this.time < 5.9 && Math.ceil(this.time) !== b && this.time > 0) tone(620, .09, { vol: .16 }); if (this.time <= 0 && (S !== 'fight' && S !== 'bite')) return this.finish(); if (this.time <= 0) this.time = 0; }
    const el = SPAN - this.time; daylight(el); rainSound(NOW.rain); if (NOW.i !== this.phase) { this.phase = NOW.i; amb.chords = DAY[NOW.i].song; if (S !== 'setup') { this.banner = 3.2; shoal.forEach((s, i) => { if (!s.me && !s.legend && s.F) { s.wait = .4 + i * .7; } }); } }
    if (!this.legend && el > 146) { this.legend = true; const s = shoal.find(q => !q.me) || shoal[0]; s.wait = .01; s.toLegend = true; this.banner = 4.5; this.big = true; tone(110, 1.6, { vol: .3, f2: 82 }); tone(220, 1.2, { vol: .12, delay: .2 }); buzz(200); }
    this.banner -= dt; rod.position.copy(HAND); rod.quaternion.copy(inp.q); this.bendRod(dt); rings.update(dt); this.tip(_tip); this.school(dt, t);
    const reelDelta = inp.reel - (this.reelLast ?? inp.reel); this.reelLast = inp.reel; const pitch = inp.apitch; this.reeling = 0;
    switch (S) {
      case 'setup': case 'ready': {
        this.lure.copy(_tip).add(_p2.set(0, -.5, 0)); if (S === 'setup') break;
        // cast: lift the rod a bit, then flick it forward/down (rod tip drops 25°+ quickly)
        const CH = this.castH || (this.castH = []), now = performance.now(); CH.push([now, pitch]); while (CH.length > 2 && now - CH[0][0] > 550) CH.shift(); let hi = -Infinity; for (const h of CH) hi = Math.max(hi, h[1]);
        if (this.idleT > .35 && (inp.touch ? hi - pitch > 7 && inp.speed > 130 : hi - pitch > 25 && hi > 15 && inp.speed > 250)) { CH.length = 0; this.cast(clamp((inp.speed - 250) / 650, .2, 1)); }
        break;
      }
      case 'cast': {
        this.lv.y -= 9.8 * dt; this.lure.addScaledVector(this.lv, dt);
        if (this.lure.y <= 0) {
          this.lure.y = 0; this.lure.x = clamp(this.lure.x, -15, 15); this.lure.z = clamp(this.lure.z, -30, -4); this.dist = Math.hypot(this.lure.x - HAND.x, this.lure.z - HAND.z); this.splashAt(this.lure.x, this.lure.z, .55); padSound(0, { f: 420, f2: 180, d: .12, vol: .25 });
          let near = null, bd = 5.5; for (const s of shoal) if (s.F && s.wait <= 0) { const d = Math.hypot(s.p.x - this.lure.x, s.p.z - this.lure.z) * (s.legend ? .75 : 1); if (d < bd) { bd = d; near = s; } }
          if (!near) near = shoal.filter(s => s.F && s.wait <= 0 && !s.legend).sort((a, b) => a.p.distanceTo(this.lure) - b.p.distanceTo(this.lure))[0]; else if (bd < 2.6) { this.msg = 'Right on top of it!'; this.msgT = 1.4; tone(880, .12, { vol: .16 }); }
          this.me = near; near.me = true; this.fish = near.F; this.state = 'wait'; this.t = this.t0 = Math.min(6, 1.6 + bd * .45) + rand(0, 1); this.nibbles = this.castN < 2 ? 1 : Math.floor(rand(1, 3.6)); this.near = 0; CAMF.x = Math.random() < .5 ? -3.2 : 3.2; for (const f of FISH) poolB[f.id].visible = false; poolB[this.fish.sp.id].visible = true; CAMF.sc = clamp(sizeOf(this.fish), .95, 1.6) * .92;
        }
        break;
      }
      case 'wait': {
        const s = this.me; this.t -= dt; const kk = clamp(1 - this.t / this.t0, 0, 1); this.bob = damp(this.bob, 0, 8, dt);
        // the fish swims up and has a look
        const ang = t * .7, r = lerp(2.4, .55, kk); _p1.set(this.lure.x + Math.cos(ang) * r, 0, this.lure.z + Math.sin(ang) * r); const dx = _p1.x - s.p.x, dz = _p1.z - s.p.z, d = Math.hypot(dx, dz); const v = Math.min(d, (1 + 2.2 * Math.min(2, d)) * dt); if (d > .01) { s.p.x += dx / d * v; s.p.z += dz / d * v; const w = Math.atan2(dx, dz); s.a += Math.atan2(Math.sin(w - s.a), Math.cos(w - s.a)) * Math.min(1, dt * 5); } s.show = Math.min(1, s.show + dt);
        if (this.jerked(pitch, dt, 22, 260)) { this.msg = 'Too early, you scared it off!'; this.msgT = 1.8; this.letGo(); break; }
        if (this.t <= 0) {
          if (this.nibbles > 0) { this.nibbles--; this.t = rand(.7, 1.5); this.t0 = 1e9; this.nib = .4; this.bob = -.07; lake.ripple(this.lure.x, this.lure.z, .8); buzz(18); tone(310, .06, { vol: .14, f2: 240 }); padSound(0, { f: 500, d: .05, vol: .2 }); }
          else { this.state = 'bite'; this.t = 1.7; buzz(220); padSound(0, { f: 1000, f2: 1400, d: .25, vol: .5, type: 'square' }); this.splashAt(this.lure.x, this.lure.z, .5); tone(740, .1, { vol: .2, type: 'square' }); tone(980, .16, { vol: .2, type: 'square', delay: .1 }); CAT.hop = 1; }
        }
        break;
      }
      case 'bite': {
        this.t -= dt; this.bob = damp(this.bob, -.2, 20, dt); if (Math.random() < dt * 8) lake.ripple(this.lure.x, this.lure.z, .8);
        if (this.jerked(pitch, dt) || this.aHit) {
          this.aHit = false; this.state = 'fight'; this.stam = this.fish.sp.stam; this.lineLen = this.dist; this.surge = -.6; this.surgeDir = Math.random() < .5 ? -1 : 1; this.snapT = 0; this.tension = .3; this.clickT = 0; this.fightT = 0;
          this.msg = this.fish.sp.id === 'moon' ? 'It’s HIM! Old Moonbeard!' : 'Hooked! Reel it in'; this.msgT = 1.8; buzz(120); sfx.cheer(); fx.hit(1, { dir: [0, -1], stop: .1 }); this.splashAt(this.lure.x, this.lure.z, 1);
        } else if (this.t <= 0) { this.msg = 'It got away. Flick up (or press A) when it goes under'; this.msgT = 2.2; tone(300, .3, { vol: .15, f2: 180 }); this.letGo(); }
        break;
      }
      case 'fight': {
        const F = this.fish, s = this.me; this.fightT += dt; this.surge -= dt;
        // the fish surges left or right now and then
        if (this.surge <= -(this.nextRun || 2)) { this.nextRun = rand(1.5, 3); this.surge = rand(1, 2) * Math.max(.7, F.sp.pull); this.surgeDir = Math.random() < .5 ? -1 : 1; buzz(60); noise(.5, { f: 2600, q: 5, vol: .12 }); if (Math.random() < .65 && F.sp.id !== 'boot') { this.jump = { t: 0, dir: this.surgeDir }; this.splashAt(this.lure.x, this.lure.z, 1); fx.hit(.5, { dir: [this.surgeDir, 0], stop: 0 }); } }
        const surging = this.surge > 0, mass = Math.min(1.5, .6 + F.kg / 8), tired = this.stam <= 0;
        // reel: circle the thumbstick, or just hold A (a steady medium reel)
        const reeling = this.reeling = Math.max(Math.max(0, reelDelta) / Math.max(dt, .001), inp.a ? 9 : 0);
        // pointing the rod against the fish's run eases tension
        const against = clamp(-this.surgeDir * inp.ayaw / 30, -1, 1), pull = (surging ? 1 : .35) * F.sp.pull * mass * (tired ? .6 : 1); this.against = against;
        const target = clamp(Math.min(surging ? 1.16 : .6, pull * (surging ? .75 : .45)) + Math.min(.45, reeling * .035) - against * (surging ? .3 : .05), 0, 1.3); this.tension = lerp(this.tension, target, Math.min(1, dt * 4));
        // reeling shortens the line; surges pull line out
        this.lineLen += (surging ? F.sp.pull * 1.6 * (1 - Math.max(0, against) * .6) : 0) * dt - reeling * .32 * (tired ? 1.4 : .75) * dt; this.lineLen = clamp(this.lineLen, 1.2, 36);
        if (this.tension > .45 && this.tension < .95) this.stam -= dt * 1.2;      // the green zone tires the fish
        if ((this.clickT -= dt * reeling) < 0 && reeling) { this.clickT = 1.1; noise(.02, { f: 3800, type: 'highpass', vol: .16 }); tone(1500 + this.tension * 500, .015, { vol: .05, type: 'square' }); }
        if (this.tension > .9 && Math.random() < dt * 9) { tone(180 + this.tension * 160, .12, { vol: .1, type: 'sawtooth' }); buzz(25); }
        if (this.tension > 1) { this.snapT += dt; if (this.snapT > .8) { this.msg = 'Snap! The line broke'; this.msgT = 2.2; noise(.2, { f: 4000, type: 'highpass', vol: .6 }); tone(1400, .3, { f2: 200, vol: .2 }); buzz(300); fx.hit(.8, { dir: [0, 1] }); this.letGo(); break; } } else this.snapT = Math.max(0, this.snapT - dt);
        // fish position follows the line length and its run
        const ang = clamp(Math.atan2(this.lure.x - HAND.x, -(this.lure.z - HAND.z)) + (surging ? this.surgeDir * dt * .3 : -Math.sign(this.lure.x) * dt * .05), -.75, .75); this.lure.set(HAND.x + Math.sin(ang) * this.lineLen, 0, HAND.z - Math.cos(ang) * this.lineLen); s.p.set(this.lure.x, 0, this.lure.z); s.show = 1; const wa = surging ? this.surgeDir * 1.5 + Math.PI : -ang + Math.sin(t * 6) * .3; s.a += Math.atan2(Math.sin(wa - s.a), Math.cos(wa - s.a)) * Math.min(1, dt * 7); this.bob = -.12 + Math.sin(t * 17) * .03 * (surging ? 1 : .4);
        if (Math.random() < dt * (surging ? 12 : 4)) { _p2.set(this.lure.x, .02, this.lure.z); splash.spawn(_p2, surging ? 5 : 2, ['#dff2fa', '#ffffff'], surging ? 1.8 : 1, .04, -9, .5); lake.ripple(this.lure.x + rand(-.3, .3), this.lure.z, surging ? 1.2 : .6); }
        if (F.sp.id === 'eel' && Math.random() < dt * 3) { _p2.set(this.lure.x, .15, this.lure.z); drops.spawn(_p2, 5, ['#fff6a0', '#8ae0ff'], 2.2, .035, 0, .25); buzz(30); noise(.05, { f: 5200, q: 3, vol: .12 }); }
        this.leap(dt); if (this.lineLen <= 2.6) this.land(); break;
      }
      case 'caught': this.showcase(dt, t); break;
    }
    if (this.state !== 'fight') this.jump = null; this.finishDraw(dt, t);
  },
  letGo() { const s = this.me; if (s) { s.me = false; s.t = 1.6; s.ta = s.a + 2.6; s.sp = 2.4; s.leap = rand(12, 30); } this.me = null; this.state = 'ready'; this.tension = 0; this.bob = 0; this.idleT = 0; if (this.jump) { poolA[this.fish.sp.id].visible = false; this.jump = null; } },
  // a running fish sometimes leaps clear of the water
  leap(dt) {
    const J = this.jump, m = poolA[this.fish.sp.id]; if (!J) return; J.t += dt / .95; const k = J.t; if (k >= 1) { m.visible = false; this.jump = null; this.splashAt(this.lure.x + J.dir * .9, this.lure.z, 1.2); fx.hit(.4, { dir: [0, 1], stop: 0 }); return; }
    m.visible = true; m.scale.setScalar(sizeOf(this.fish)); m.position.set(this.lure.x + J.dir * (k - .5) * 2, Math.sin(k * Math.PI) * 1.8 - .1, this.lure.z); m.rotation.set(-(.5 - k) * 2.2, J.dir * Math.PI / 2, Math.sin(k * 20) * .45, 'YXZ'); swim(m, dt, 34, .13); if (Math.random() < dt * 40) splash.spawn(m.position, 1, ['#ffffff', '#cfe8f5'], .8, .04, -9, .6);
  },
  // a sharp upward jerk: the rod tip rose quickly within the last 0.4 s
  jerked(pitch, dt, rise = 12, spd = 150) {
    const now = performance.now(), H = this.ph || (this.ph = []); H.push([now, pitch, inp.speed]); while (H.length > 2 && now - H[0][0] > 400) H.shift(); let lo = Infinity, sp = 0; for (const h of H) { lo = Math.min(lo, h[1]); sp = Math.max(sp, h[2]); }
    if (pitch - lo > rise && sp > spd) { H.length = 0; return true; } return false;
  },
  land() {
    const F = this.fish, id = F.sp.id, old = logKg(id); this.caught.push(F); this.kg = +(this.kg + F.kg).toFixed(1); this.state = 'caught'; this.t = this.T = id === 'moon' ? 5.5 : 3.6; this.tension = 0; this.isNew = !old; this.isRec = old && F.kg > old; if (F.kg > old) store.set('fish-' + id, F.kg); if (this.isNew) this.news++;
    this.stars = id === 'moon' ? 3 : 1 + (F.kg > lerp(F.sp.min, F.sp.max, .3)) + (F.kg > lerp(F.sp.min, F.sp.max, .62)); this.hero = poolA[id]; this.jump = null; if (this.hop && this.hop.m === this.hero) this.hop = null; this.hero.visible = true; this.from = this.lure.clone().setY(-.2); this.hk = 0; rays.material.uniforms.c.value.set(id === 'moon' ? 0x7ad8ff : 0xffd890); this.splashAt(this.lure.x, this.lure.z, 1.6); fx.hit(.8, { stop: .06 }); buzz(150); CAT.hop = 1; if (this.me) { this.me.F = null; this.me.wait = 2.5; this.me.me = false; this.me.legend = false; glowS.material.opacity = 0; }
    const N = id === 'moon' ? [0, 4, 7, 12, 16, 19, 24] : [0, 4, 7, 12]; N.forEach((n, i) => tone(523 * Math.pow(2, n / 12), .28, { vol: .18, delay: .35 + i * .1, type: 'triangle' })); if (this.isNew) tone(2093, .5, { vol: .1, delay: .9 }); if (id === 'moon') { fx.slow(.8, .35); sfx.cheer(); }
  },
  // the fish flies out of the water and poses
  showcase(dt, t) {
    this.t -= dt; const F = this.fish, m = this.hero, el = this.T - this.t; this.hk = Math.min(1, this.hk + dt / .75); const k = this.hk, e = 1 - Math.pow(1 - k, 3), L = clamp(sizeOf(F), .95, 1.5) * (F.sp.id === 'moon' ? 1.05 : 1), pz = camera.position.z - 2.75, out = clamp((.35 - this.t) / .35, 0, 1);
    _p1.set(.42, camera.position.y - .06, pz); m.position.lerpVectors(this.from, _p1, e); m.position.y += Math.sin(k * Math.PI) * 1.5; if (k >= 1) m.position.y += Math.sin(t * 2.4) * .03; const puff = F.sp.id === 'puffer' && el > 1 ? 1 + .38 * ss(0, .25, el - 1) * (1 + .05 * Math.sin(t * 9)) : 1; m.scale.setScalar(L * lerp(.75, 1, e) * puff * (1 - out)); m.rotation.set(Math.sin(t * 3) * .06, k < 1 ? k * 9 : 9 + (el - .75) * .95, (1 - k) * 2 + Math.sin(t * 13) * .1 * Math.max(0, 1.6 - el), 'YXZ'); swim(m, dt, 12, .07);
    if (k < 1) { if (Math.random() < .7) splash.spawn(m.position, 1, ['#ffffff', '#cfe8f5'], .7, .035, -9, .8); } else if (F.sp.id === 'moon' && Math.random() < dt * 30) drops.spawn(m.position, 2, ['#9af4ff', '#ffffff'], 1.8, .03, -.5, 1.2); if (F.sp.id === 'eel' && Math.random() < dt * 12) drops.spawn(m.position, 3, ['#fff6a0', '#8ae0ff'], 3, .025, 0, .2);
    rays.visible = true; rays.position.copy(m.position).setZ(m.position.z - .9); rays.quaternion.copy(camera.quaternion); rays.material.uniforms.a.value = ss(.7, 1, k) * (1 - out) * (F.sp.id === 'moon' ? .8 : .5);
    if (this.t <= 0) { m.visible = rays.visible = false; this.hero = null; this.state = 'ready'; this.idleT = 0; this.bob = 0; if (this.time <= 0) this.finish(); }
  },
  // ---------- everything that only looks nice ----------
  finishDraw(dt, t) {
    const S = this.state, fly = S === 'cast', air_ = S === 'ready' || S === 'setup' || S === 'over';
    // camera: looks where the action is, leans in for the bite
    const L = this.lure, act = S === 'wait' || S === 'bite' || S === 'fight' || fly; _p1.set(act ? clamp(L.x * .55, -7, 7) : clamp(inp.ayaw, -40, 40) * .055, act ? (S === 'bite' ? .1 : .35) : .55, act ? Math.min(-9, L.z * .8 - 4) : -20); if (S === 'setup') _p1.set(Math.sin(t * .12) * 5, 1.6, -20); this.look.lerp(_p1, 1 - Math.exp(-dt * (fly ? 2.2 : 1.8))); const F = S === 'bite' ? 43 : S === 'wait' ? 48 : S === 'fight' ? 47 : 55; this.fov = damp(this.fov, F, 2.4, dt); camera.fov = this.fov * (view.W / view.H < 1.5 ? 1.12 : 1); camera.position.set(EYE.x + Math.sin(t * .5) * .02, EYE.y + Math.sin(t * .7) * .018 + (S === 'setup' ? .1 : 0), EYE.z + (S === 'setup' ? .5 : 0)); camera.lookAt(this.look); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    // bobber and line
    const by = air_ || fly ? L.y : this.waterY(L.x, L.z, t) + (this.bob || 0); bobber.position.set(L.x, by, L.z); bobber.visible = S !== 'caught' && S !== 'setup' && S !== 'over' && !this.jump; const fsz = clamp(L.distanceTo(camera.position) / 9, 1, 2.1); bobber.scale.setScalar(1.35 * fsz); bobber.rotation.z = air_ ? Math.sin(t * 3) * .15 : Math.sin(t * 1.7) * .1; bobber.rotation.x = S === 'fight' ? .7 : 0;
    const tight = S === 'fight' ? clamp(this.tension * 1.3, 0, 1) : fly ? .8 : .25, end = _b.copy(S === 'caught' && this.hero ? this.hero.position : this.jump ? poolA[this.fish.sp.id].position : bobber.position), len = _tip.distanceTo(end), sag = (1 - tight) * Math.min(2.2, len * .11), cp = camera.position; line.visible = S !== 'setup' && S !== 'over'; lineM.opacity = S === 'fight' ? .9 : .6; lineM.color.setRGB(1, S === 'fight' ? 1 - ss(.8, 1.05, this.tension) * .7 : 1, S === 'fight' ? 1 - ss(.8, 1.05, this.tension) * .75 : 1);
    for (let i = 0; i < LN; i++) { const u = i / (LN - 1); _p1.lerpVectors(_tip, end, u); _p1.y -= Math.sin(u * Math.PI) * sag; if (_p1.y < .02 && i < LN - 1) _p1.y = .02; if (S === 'fight' && this.tension > .85) _p1.y += Math.sin(u * 40 + t * 90) * .012; _p2.subVectors(end, _tip); _bd.subVectors(cp, _p1); const w = _bd.length() * .00115; _p2.cross(_bd).normalize().multiplyScalar(w); lineP[i * 6] = _p1.x - _p2.x; lineP[i * 6 + 1] = _p1.y - _p2.y; lineP[i * 6 + 2] = _p1.z - _p2.z; lineP[i * 6 + 3] = _p1.x + _p2.x; lineP[i * 6 + 4] = _p1.y + _p2.y; lineP[i * 6 + 5] = _p1.z + _p2.z; } lineG.attributes.position.needsUpdate = true;
    crank.rotation.x -= dt * (this.reeling || 0) * 1.3 + (fly ? dt * 25 : 0); splash.update(dt, -.1); drops.update(dt); flock.update(t);
    // the cat watches everything
    CAT.look.copy(S === 'caught' && this.hero ? this.hero.position : act ? L : S === 'setup' ? cp : _tip); _p1.copy(CAT.look).sub(_p2.set(cat.position.x, cat.position.y + .55, cat.position.z)); let yw = Math.atan2(_p1.x, _p1.z) - cat.rotation.y; yw = Math.atan2(Math.sin(yw), Math.cos(yw)); if (S === 'ready' && Math.sin(t * .23) > .6) yw = -2.0; CAT.yaw = damp(CAT.yaw, clamp(yw, -2.1, 1.5), 5, dt); CAT.pit = damp(CAT.pit, clamp(-Math.atan2(_p1.y, Math.hypot(_p1.x, _p1.z)), -.6, .5), 5, dt); catH.rotation.set(CAT.pit, CAT.yaw, Math.sin(t * .9) * .05, 'YXZ'); CAT.hop = Math.max(0, CAT.hop - dt * 1.7); const hp = Math.abs(Math.sin(CAT.hop * Math.PI * 2)) * CAT.hop; cat.position.y = DECK + .035 + hp * .22; const br = 1 + Math.sin(t * 2.2) * .012; cat.scale.set(1.15 * br, 1.15 * (1 + hp * .12), 1.15 * br); catT.rotation.set(Math.sin(t * 1.9) * .12, Math.sin(t * (S === 'fight' || S === 'bite' ? 7 : 1.3)) * .35, 0); if ((CAT.blink -= dt) < 0) CAT.blink = rand(1.5, 4.5); catE.scale.y = CAT.blink < .12 ? .1 : S === 'bite' || S === 'fight' ? 1.12 : 1;
    // ducks, boat, frog, smoke
    const q = t * .045; for (let i = 0; i < 4; i++) { const a = q - i * .055, r = 1 + .1 * Math.sin(a * 5); ducks[i].position.set(-6 + Math.cos(a) * 11 * r, .03 + Math.sin(t * 2 + i) * .012, -30 + Math.sin(a) * 9 * r); ducks[i].rotation.set(0, Math.atan2(-Math.sin(a), Math.cos(a) * .82) + Math.sin(t * 3 + i) * .06, Math.sin(t * 5 + i) * .05); } if (Math.random() < dt * 1.4) lake.ripple(ducks[0].position.x, ducks[0].position.z, .5);
    boat.position.set(9.6, .02 + Math.sin(t * .8) * .02, -8.4); boat.rotation.set(Math.sin(t * .9) * .02, 2.3 + Math.sin(t * .2) * .08, Math.sin(t * .7) * .035); const fq = LIL[3]; frog.position.set(fq[0], .06 + Math.max(0, Math.sin(t * .8)) ** 20 * .35, fq[1]); frog.rotation.y = .9; frog.scale.set(1.5, 1.5 * (1 + .06 * Math.sin(t * 5)), 1.5);
    for (let i = 0; i < 14; i++) { const u = (t * .07 + i / 14) % 1; _o.position.set(chim.x + u * u * 5 + Math.sin(u * 9 + i) * .3, chim.y + u * 7, chim.z); _o.quaternion.copy(camera.quaternion); _o.scale.setScalar(.8 + u * 4.5 * (1 - u * .2)); if (u > .93) _o.scale.multiplyScalar((1 - u) * 14); _o.updateMatrix(); puffs.setMatrixAt(i, _o.matrix); } puffs.instanceMatrix.needsUpdate = true; this.under(dt, t);
  },
  under(dt, t) {
    const S = this.state, on = S === 'wait' || S === 'bite' || S === 'fight'; CAMF.k = damp(CAMF.k, on ? 1 : 0, on ? 6 : 9, dt); if (CAMF.k < .01 || !this.fish) return; const f = poolB[this.fish.sp.id], sd = CAMF.x < 0 ? -1 : 1, sc = CAMF.sc, moon = this.fish.sp.id === 'moon', eel = this.fish.sp.id === 'eel'; f.visible = true; this.nib = Math.max(0, (this.nib || 0) - dt); let px, py = -.06, yaw, am = .07, v = 7, rz = 0; const reach = .5 * sc;
    if (S === 'wait') { const k = this.t0 > 100 ? 1 : ss(0, 1, 1 - this.t / this.t0); px = sd * lerp(3, reach + .42 + Math.sin(t * 1.4) * .07, k); py += Math.sin(t * 1.1) * .1; yaw = -sd * Math.PI / 2 + sd * (.32 + Math.sin(t * .8) * .16); if (this.nib) px -= sd * Math.sin(this.nib / .4 * Math.PI) * .4; if (k < .9) v = 11; }
    else if (S === 'bite') { px = sd * (reach + .02); py += -.14 + Math.sin(t * 30) * .02; yaw = -sd * 1.3; v = 20; am = .12; rz = Math.sin(t * 14) * .12; } else { const r = this.surge > 0 ? 1 : .35, dr = this.surgeDir || 1; px = -dr * reach * .8 + Math.sin(t * 3.1) * .25 * r; py += Math.sin(t * 5.3) * .16 * r; yaw = dr * (Math.PI / 2) * .8; rz = Math.sin(t * 11) * .3 * r; v = 12 + 16 * r; am = .08 + .08 * r; }
    CAMF.px = damp(CAMF.px == null || S === 'wait' && this.t > this.t0 - .05 ? px : CAMF.px, px, S === 'bite' ? 18 : 8, dt); CAMF.yaw += Math.atan2(Math.sin(yaw - CAMF.yaw), Math.cos(yaw - CAMF.yaw)) * Math.min(1, dt * 7); f.position.set(CAMF.px, py, .1); f.rotation.set(0, CAMF.yaw, rz, 'YXZ'); f.scale.setScalar(sc); swim(f, dt, v, eel ? am * .7 : am); f.userData.u.bd.value = damp(f.userData.u.bd.value, S === 'fight' ? Math.sin(t * 7) * .5 : 0, 8, dt);
    if (S === 'fight') { const dr = this.surgeDir || 1; hook.position.set(CAMF.px + Math.sin(CAMF.yaw) * reach * .98 , py, .1 + Math.cos(CAMF.yaw) * reach); } else hook.position.set(0, Math.sin(t * 1.7) * .03 + (S === 'bite' ? -.16 : -this.nib * .15), .1); hook.rotation.z = Math.sin(t * 2.1) * .08;
    for (let i = 0; i < 26; i++) { const b = BUB[i]; b.y += dt * (.35 + b.s * 12); if (S === 'fight') b.x -= this.surgeDir * dt * (this.surge > 0 ? 2.4 : .5); if (b.y > 1.7 || Math.abs(b.x) > 2.6) { b.y = rand(-1.5, -.3); b.x = S === 'fight' ? f.position.x + rand(-.4, .4) : rand(-2, 2); } _o.position.set(b.x + Math.sin(t * 3 + i) * .03, b.y, b.z); _o.rotation.set(0, 0, 0); _o.scale.setScalar(b.s); _o.updateMatrix(); bub.setMatrixAt(i, _o.matrix); } bub.instanceMatrix.needsUpdate = true;
    dFog.color.copy(lake.u.shal.value).lerp(lake.u.deep.value, .35 + .2 * NOW.night).multiplyScalar(.8); dHemi.intensity = lerp(1.6, .9, NOW.night); dSun.intensity = lerp(2.3, 1.1, NOW.night); dSun.color.copy(sun.color).lerp(_col, .5);
  },
  shoalLegend() { const s = shoal.find(q => q.legend && !q.me && q.F); return s ? Math.atan2(s.p.x - HAND.x, -(s.p.z - HAND.z)) / D2R : null; },
  winPos() { const { W, H } = view, r = H * (inp.touch ? .2 : .195); return { r, x: W * .035 + r, y: H * .2 + r + (1 - CAMF.k) * -H * .1 }; },
  finish() { this.state = 'over'; this.time = 0; sfx.cheer(); this.isBest = this.kg > store.get('fishing'); if (this.isBest) store.set('fishing', this.kg); poolB && FISH.forEach(f => { poolB[f.id].visible = false; }); },
  idle(dt, t) { blow(t); daylight(0); rod.position.copy(HAND); rod.quaternion.copy(inp.q); this.bendRod(dt); this.tip(_tip); this.lure.copy(_tip).add(_p2.set(0, -.5, 0)); this.finishDraw(dt, t); this.school(dt, t); },
  logbook(t) {
    const { W, H } = view, w = Math.min(W * .9, H * 1.52), h = H * .64, x = (W - w) / 2, y = H * .2, n = FISH.filter(f => logKg(f.id)).length; fit('Fishing', W / 2, H * .1, H * .1, W * .8, '#fff'); plate(x, y, w, h, H * .04, .78); text('My log book', x + w * .035, y + h * .085, H * .046, '#ffd84a', 'left', 800); text(n + ' of ' + FISH.length + ' caught', x + w * .965, y + h * .085, H * .036, '#c9d5f5', 'right', 700);
    const cols = 4, cw = w * .94 / cols, ch = h * .82 / 3, x0 = x + w * .03, y0 = y + h * .15; FISH.forEach((f, i) => { const big = f.id === 'moon', c = i % cols, r = i / cols | 0, bx = x0 + c * cw, by = y0 + r * ch, bw = cw * (big ? 2 : 1) - H * .012, bh = ch - H * .012, kg = logKg(f.id); ctx.fillStyle = kg ? 'rgba(74,120,190,.42)' : 'rgba(30,40,80,.6)'; rrect(bx, by, bw, bh, H * .02); ctx.fill(); if (big) { ctx.lineWidth = 3; ctx.strokeStyle = `rgba(154,244,255,${.45 + .3 * Math.sin(t * 2)})`; ctx.stroke(); } const im = PIC[f.id] && PIC[f.id][kg ? 1 : 0]; const ih = bh * (big ? .98 : .74), iw = ih * 1.5; if (im) ctx.drawImage(im, big ? bx + bw * .02 : bx + (bw - iw) / 2, by + (big ? 0 : -bh * .02), iw, ih); if (big) { fit(kg ? f.name : 'The Legend', bx + bw * .7, by + bh * .36, H * .034, bw * .54, kg ? '#9af4ff' : '#c9d5f5'); fit(kg ? kg + ' kg' : 'Rises when stars shine', bx + bw * .7, by + bh * .66, H * .028, bw * .54, '#ffd84a', 700); } else fit(kg ? f.name + ' · ' + kg + ' kg' : '? ? ?', bx + bw / 2, by + bh * .85, H * .0265, bw * .94, kg ? '#fff' : '#8a9ac8', 700); });
    const s = 1 + .03 * Math.sin(t * 4); keycap(inp.touch ? '' : 'A', inp.touch ? 'Tap to go fishing' : 'Go fishing', W / 2, H * .92, H * .046 * s, { fill: 'rgba(11,14,36,.72)' }); const b = store.get('fishing'); if (b && !inp.touch) text('Best day: ' + b + ' kg', W * .965, H * .92, H * .032, '#fff', 'right', 700, 6);
  },
  draw2d(t) {
    const { W, H } = view, S = this.state; if (S === 'setup') return this.logbook(t);
    if (S !== 'over') { hudBox(W * .04, H * .06, 'Catch', this.kg + ' kg'); hudBox(W * .96, H * .06, 'Time', Math.ceil(Math.max(0, this.time)), 'right'); this.caught.slice(-4).forEach((f, i) => { const im = PIC[f.sp.id][1], h = H * .062, x = W * .04 + H * .27 + i * h * 1.25; ctx.drawImage(im, x, H * .062, h * 1.5, h); }); }
    // fish camera frame
    if (CAMF.k > .02 && S !== 'over') { const p = this.winPos(), a = CAMF.k; ctx.save(); ctx.globalAlpha = a; const g = ctx.createLinearGradient(p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r); g.addColorStop(0, '#ffe9a8'); g.addColorStop(.45, '#c88a2a'); g.addColorStop(1, '#6a3f10'); ctx.lineWidth = H * .022; ctx.strokeStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * a + H * .008, 0, TAU); ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(40,20,0,.55)'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * a - H * .003, 0, TAU); ctx.stroke(); for (let i = 0; i < 8; i++) { const q = i * TAU / 8 + .39; ctx.fillStyle = '#7a4a14'; ctx.beginPath(); ctx.arc(p.x + Math.cos(q) * (p.r * a + H * .008), p.y + Math.sin(q) * (p.r * a + H * .008), H * .0052, 0, 7); ctx.fill(); } if (S === 'bite') { ctx.lineWidth = H * .012; ctx.strokeStyle = `rgba(255,90,90,${.6 + .4 * Math.sin(t * 25)})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + H * .026, 0, TAU); ctx.stroke(); } ctx.restore(); }
    const say = (s, c = '#fff') => { const z = H * .042; ctx.font = `800 ${z}px 'Baloo 2', system-ui, sans-serif`; const w = Math.min(W * .9, ctx.measureText(s).width + z * 1.8); plate(W / 2 - w / 2, H * .9 - z * .95, w, z * 1.9, z * .95, .62); fit(s, W / 2, H * .902, z, w - z, c); };
    if (S === 'ready') { if (this.idleT > .5 && (this.castN < 2 || this.idleT > 5)) say(inp.touch ? 'Drag up, then flick down to cast' : this.idleT > 9 ? 'Tip the rod up, then flick it forward (or press A)' : 'Tip the rod up, then flick it forward to cast'); else if (this.castN < 5 && this.idleT > .5) say('Aim for a dark shape in the water'); }
    else if (S === 'wait') say(this.nib > 0 ? 'Not yet… it’s only nibbling' : 'Wait for the bite… don’t move yet', this.nib > 0 ? '#ffd84a' : '#fff');
    else if (S === 'bite') { const k = 1 + .08 * Math.sin(t * 22); ctx.save(); ctx.translate(W / 2, H * .3); ctx.scale(k, k); text('BITE!', 0, 0, H * .15, '#ff5a5a', 'center', 800, H * .022, '#fff'); ctx.restore(); say('Flick the rod up, or press A!', '#ffd84a'); }
    else if (S === 'fight') {
      const run = this.surge > 0, d = -this.surgeDir; const bw = W * .36, bx = (W - bw) / 2, by = H * .79, bh = H * .034, T = clamp(this.tension / 1.05, 0, 1); plate(bx - H * .02, by - H * .058, bw + H * .04, H * .115, H * .03, .66); text('Line', bx, by - H * .03, H * .027, '#c9d5f5', 'left', 700); text(Math.round(this.lineLen) + ' m to go', bx + bw, by - H * .03, H * .027, '#c9d5f5', 'right', 700); ctx.save(); rrect(bx, by, bw, bh, bh / 2); ctx.clip(); ctx.fillStyle = '#3a78b0'; ctx.fillRect(bx, by, bw * .43, bh); ctx.fillStyle = '#4fd08a'; ctx.fillRect(bx + bw * .43, by, bw * .475, bh); ctx.fillStyle = '#ff5a5a'; ctx.fillRect(bx + bw * .905, by, bw * .095, bh); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(bx, by, bw, bh * .4); ctx.restore(); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0b0e24'; ctx.lineWidth = 3; const nx = bx + bw * T + (T > .9 ? Math.sin(t * 60) * 3 : 0); rrect(nx - H * .009, by - H * .01, H * .018, bh + H * .02, H * .009); ctx.fill(); ctx.stroke();
      if (run) { const good = this.against > .45, cx = W / 2 + d * W * .17, cy = H * .56, z = H * .075 * (1 + .1 * Math.sin(t * 10)); ctx.fillStyle = good ? '#7ef0a4' : '#ffd84a'; ctx.strokeStyle = 'rgba(11,14,36,.85)'; ctx.lineWidth = H * .012; ctx.lineJoin = 'round'; for (let i = 0; i < 2; i++) { const ox = cx + d * i * z * .9; ctx.beginPath(); ctx.moveTo(ox + d * z * .6, cy); ctx.lineTo(ox - d * z * .35, cy - z); ctx.lineTo(ox - d * z * .05, cy); ctx.lineTo(ox - d * z * .35, cy + z); ctx.closePath(); ctx.stroke(); ctx.fill(); } say(good ? 'That’s it! Hold it there, don’t reel' : 'It’s running! Point the rod ' + (d < 0 ? 'left' : 'right') + ', stop reeling', good ? '#7ef0a4' : '#ffd84a'); } else say(this.stam <= 0 ? 'It’s tired. Reel it in!' : 'Hold A to reel (circling the stick is faster)', this.stam <= 0 ? '#7ef0a4' : '#fff');
    } else if (S === 'caught') {
      const F = this.fish, el = this.T - this.t, k = clamp((el - .65) / .3, 0, 1), o = clamp(this.t / .3, 0, 1); if (k > 0) { const e = 1 - Math.pow(1 - k, 3), w = Math.max(H * .62, W * .33), h = H * .4, x = W * .05 - (1 - e) * W * .3, y = H * .3; ctx.save(); ctx.globalAlpha = e * o; plate(x, y, w, h, H * .04, .8); ctx.fillStyle = F.sp.col; rrect(x, y + H * .05, H * .012, h - H * .1, 4); ctx.fill(); fit(F.sp.name, x + H * .05, y + h * .2, H * .062, w - H * .1, '#fff', 800, 'left'); text(F.kg + ' kg', x + H * .05, y + h * .43, H * .085, '#ffd84a', 'left', 800); for (let i = 0; i < 3; i++) { const q = clamp((el - .95 - i * .16) / .2, 0, 1), sx = x + w - H * .19 + i * H * .06, on = i < this.stars; ctx.fillStyle = on && q > 0 ? '#ffd84a' : 'rgba(255,255,255,.18)'; ctx.beginPath(); const r = H * .027 * (on ? 1 + .6 * Math.sin(q * Math.PI) : 1); for (let j = 0; j < 10; j++) { const a = j * Math.PI / 5 - Math.PI / 2, R = j % 2 ? r * .45 : r; ctx.lineTo(sx + Math.cos(a) * R, y + h * .43 + Math.sin(a) * R); } ctx.fill(); } fit(F.sp.say, x + H * .05, y + h * .66, H * .034, w - H * .1, '#c9d5f5', 600, 'left'); if (this.isNew || this.isRec) { const s = this.isNew ? 'New in your log book!' : 'Your biggest yet!'; ctx.font = `800 ${H * .032}px 'Baloo 2', system-ui, sans-serif`; const bw = ctx.measureText(s).width + H * .05; ctx.fillStyle = '#7ef0a4'; rrect(x + H * .05, y + h * .77, bw, H * .054, H * .027); ctx.fill(); text(s, x + H * .05 + bw / 2, y + h * .77 + H * .028, H * .032, '#0b0e24', 'center', 800); } ctx.restore(); }
    }
    if (this.msgT > 0 && S !== 'bite') { ctx.save(); ctx.globalAlpha = clamp(this.msgT * 3, 0, 1); out(this.msg, H * .24, H * .058, '#ffd84a'); ctx.restore(); }
    if (this.banner > 0 && S !== 'over' && S !== 'caught' && S !== 'bite') { const k = Math.min(1, (this.big ? 4.5 : 3.2) - this.banner, this.banner) * 1; ctx.save(); ctx.globalAlpha = clamp(k * 2, 0, 1); out(this.big ? 'Something huge is glowing out there…' : DAY[NOW.i].name, H * .11, H * .055, this.big ? '#9af4ff' : '#fff'); ctx.restore(); if (this.banner < .05) this.big = false; }
    if (this.time <= 0 && S === 'fight') text('Last fish!', W / 2, H * .11, H * .055, '#ffd84a', 'center', 800, 8);
    if (S === 'over') { const best = this.caught.reduce((a, f) => !a || f.kg > a.kg ? f : a, null), n = FISH.filter(f => logKg(f.id)).length; results(this.caught.some(f => f.sp.id === 'moon') ? 'A legendary day!' : 'What a day!', [this.kg + ' kg', this.caught.length + ' fish' + (best ? ' · biggest: ' + best.sp.name + ', ' + best.kg + ' kg' : ''), 'Log book ' + n + ' of ' + FISH.length + (this.news ? ' · ' + this.news + ' new today' : n < FISH.length ? ' · who’s missing?' : ' · complete!')], this.isBest, '#2f7fb8'); }
  }
};
const _col = C(0xffffff), out = (s, y, z, c) => { ctx.font = `800 ${z}px 'Baloo 2', system-ui, sans-serif`; const w = ctx.measureText(s).width; if (w > view.W * .56) z *= view.W * .56 / w; text(s, view.W / 2, y, z, c, 'center', 800, z * .2); };
glow(Fishing, { strength: .2, radius: .45, threshold: 1.05, vignette: .3, sat: 1.12 });
const base = Fishing.render; Fishing.render = function () {
  lake.reflect(scene, camera); const on = CAMF.k > .02 && this.state !== 'over' && this.fish; if (on) { const s = Math.min(560, Math.round(view.H * .4 * Math.min(devicePixelRatio || 1, 1.5))); if (dRT.width !== s) dRT.setSize(s, s); const o = renderer.getRenderTarget(); renderer.setRenderTarget(dRT); renderer.render(deep, dCam); renderer.setRenderTarget(o); }
  base.call(this); if (on) { const p = this.winPos(); oCam.right = view.W; oCam.top = view.H; oCam.updateProjectionMatrix(); win.position.set(p.x, view.H - p.y, 0); win.scale.setScalar(p.r * CAMF.k); const ac = renderer.autoClear; renderer.autoClear = false; renderer.render(over, oCam); renderer.autoClear = ac; }
};
