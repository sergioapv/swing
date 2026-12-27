// Ping Pong on a rooftop at dusk. The phone IS the paddle (1:1 rotation). Your feet and arm reach for the ball by themselves; you
// decide where, how hard and with what spin: the ball goes where the paddle faces, a closed face or an upward brush is topspin,
// an open face is slice, swing speed is pace, timing is accuracy. Holding still blocks the ball back softly, so rallies get going at once.
// Solo: four opponents and Target Rush. Two phones: split screen.
// World: centre of the table at the origin, y up. Side 0 plays from +z, side 1 from −z. "Local" = that side's own view (x right, −z ahead).
import { THREE, view, renderer, quality, ctx, inp, players, sfx, buzz, go, games, text, rrect, results, pop, canvasTex, Particles, store, clamp, lerp, rand, pick, tone, noise, toast, fx, audio, padSound, PCOLORS } from './core.js?v=27';
import { glow, sky, reflections, motes, Rings } from './look.js?v=27';
import { loadModel, part } from './assets.js?v=27';
import { fuse } from './soccer.js?v=27';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), hyp = Math.hypot, D = 180 / Math.PI;
const T = { hl: 1.37, hw: .7625, top: .76, netH: .1525 }, R = .02, G = 9.8, FLOOR = R;
const SPIN_G = 5, REST = .88, STEP = 1 / 240;                // extra pull per unit of topspin (less for slice), bounce, fixed physics step
const CZ = 1.42;                                             // where a ball is comfortably met, measured from the net
const EARLY = .15, LATE = .17, LAG = .025;                   // the moment of contact may be this far from ideal (s); LAG: phone and TV delay
const ON = 170, FULL = 720;                                  // deg/s: a stroke begins · full power
const WIN = 7;

// ---------- scene ----------
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(48, view.W / view.H, .05, 400), cam2 = new THREE.PerspectiveCamera(60, 1, .05, 400);
scene.fog = new THREE.Fog(0x6a3a6a, 26, 150);
sky(scene, { top: 0x141a4e, mid: 0x7a3f86, low: 0xff9a5c, sun: 0xffb060, sunDir: [-.35, .05, -1], clouds: .5, cloudCol: 0xc86a8a, sunSize: 5 });
reflections(scene, { top: 0x3a3a86, mid: 0xc8708a, ground: 0x5a3626, lamp: 0xffd8a0, lampPower: 7, intensity: .55 });
scene.add(new THREE.HemisphereLight(0xb8b0ff, 0x7a4630, .75));
const key = new THREE.SpotLight(0xffe6c0, 46, 14, .82, .6, 1.25); key.position.set(.7, 4.6, 1.3); key.target.position.set(0, .7, -.35); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .012; key.shadow.radius = 5; scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0xff8a50, 1.45); rim.position.set(-3, 2.2, -8); scene.add(rim);
const fill = new THREE.DirectionalLight(0x8fa4ff, .55); fill.position.set(3, 3, 6); scene.add(fill);
{ // deck, parapet, skyline
  const wood = canvasTex(1024, 1024, (c, w, h) => { const n = 9, p = w / n; for (let i = 0; i < n; i++) { let y = -rand(0, h); while (y < h) { const L = rand(500, 1100), l = rand(24, 34); c.fillStyle = `hsl(${rand(18, 27)},${rand(34, 46)}%,${l}%)`; c.fillRect(i * p, y, p, L); for (let k = 0; k < 26; k++) { c.fillStyle = `rgba(${Math.random() < .5 ? '30,12,4' : '255,190,130'},${rand(.03, .1)})`; c.fillRect(i * p + rand(0, p), y, rand(1, 3), L); } c.fillStyle = 'rgba(12,5,2,.8)'; c.fillRect(i * p, y + L - 3, p, 5); y += L; } c.fillStyle = 'rgba(12,5,2,.85)'; c.fillRect(i * p, 0, 4, h); c.fillStyle = 'rgba(255,200,150,.12)'; c.fillRect(i * p + 4, 0, 2, h); } }, [6, 6]);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(15, 13), new THREE.MeshStandardMaterial({ map: wood, roughness: .5, metalness: .05 })); f.rotation.x = -Math.PI / 2; f.position.z = -.6; f.receiveShadow = true; scene.add(f);
  const wall = new THREE.MeshStandardMaterial({ color: 0x6a3d52, roughness: .8 }), cap = new THREE.MeshStandardMaterial({ color: 0xe8c9a0, roughness: .6 }), B = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.receiveShadow = true; scene.add(o); return o; };
  B(15, .8, .25, 0, .4, -7, wall); B(15.2, .08, .4, 0, .84, -7, cap); for (const s of [-1, 1]) { B(.25, .8, 13, s * 7.4, .4, -.6, wall); B(.4, .08, 13, s * 7.4, .84, -.6, cap); }
  B(15, .8, .25, 0, .4, 5.8, wall); B(15.2, .08, .4, 0, .84, 5.8, cap);
  // the city: three layers of buildings with lit windows, seen from every end of the roof
  const win = canvasTex(256, 512, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); for (let y = 0; y < 32; y++) for (let x = 0; x < 12; x++) { const r = Math.random(); if (r < .52) continue; c.fillStyle = r > .95 ? '#9fd8ff' : r > .75 ? '#ffd890' : '#a8683a'; c.globalAlpha = rand(.35, 1); c.fillRect(x * 21.3 + 5, y * 16 + 4, 11, 8); } c.globalAlpha = 1; });
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, .5, 0); { const u = geo.attributes.uv, n = geo.attributes.normal; for (let i = 0; i < u.count; i++) if (Math.abs(n.getY(i)) > .5) u.setXY(i, .001, .001); }
  const M = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ emissive: 0xffffff, emissiveMap: win, emissiveIntensity: .85 }), 150), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < 150; i++) { const L = i % 3, a = i / 150 * 6.283 + rand(-.02, .02), r = [24, 42, 70][L] + rand(0, 10), w = rand(4, 8) * (1 + L * .35); o.position.set(Math.sin(a) * r, -30, -Math.cos(a) * r - 2); o.scale.set(w, 30 + rand(-9, 4) + L * rand(0, 6) + (Math.random() < .12 ? 9 : 0), w); o.rotation.y = rand(-.3, .3); o.updateMatrix(); M.setMatrixAt(i, o.matrix); M.setColorAt(i, c.set([0x3a2a52, 0x553464, 0x7a4570][L]).multiplyScalar(rand(.7, 1.15))); } M.frustumCulled = false; scene.add(M);
  // string lights on four posts
  const post = new THREE.MeshStandardMaterial({ color: 0x2a2230, roughness: .4, metalness: .6 }), P = [[-3.6, -4.8], [3.6, -4.8], [-3.9, 3.6], [3.9, 3.6]].map(([x, z]) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.035, .05, 3.6, 10), post); m.position.set(x, 1.8, z); m.castShadow = true; scene.add(m); return V(x, 3.55, z); });
  const wires = [], bulbs = [], run = (a, b, sag, n) => { let q = a; for (let i = 1; i <= n; i++) { const u = i / n, p = a.clone().lerp(b, u); p.y -= Math.sin(u * Math.PI) * sag; wires.push(q, p); q = p; if (i < n) bulbs.push(p); } };
  run(P[0], P[1], .75, 15); run(P[0], P[2], .8, 15); run(P[1], P[3], .8, 15); run(P[0], V(0, 4.3, -.6), .55, 13); run(V(0, 4.3, -.6), P[3], .55, 13); run(P[1], V(0, 4.3, -.6), .55, 13); run(V(0, 4.3, -.6), P[2], .55, 13);
  scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wires), new THREE.LineBasicMaterial({ color: 0x1a1220 })));
  const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(.042, 10, 8), new THREE.MeshBasicMaterial(), bulbs.length); bulbs.forEach((p, i) => { o.position.copy(p).y -= .05; o.scale.setScalar(1); o.rotation.set(0, 0, 0); o.updateMatrix(); bm.setMatrixAt(i, o.matrix); bm.setColorAt(i, c.set(i % 5 ? 0xffd9a0 : 0xffb070).multiplyScalar(2.1)); }); bm.frustumCulled = false; scene.add(bm);
  // neon sign, planters, crates, a water tower
  const neon = canvasTex(1024, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.font = '800 150px "Baloo 2", system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 9; c.lineJoin = 'round'; for (const [b, s] of [[40, '#ff2d78'], [14, '#ff6aa8'], [0, '#ffe8f2']]) { c.shadowColor = '#ff2d78'; c.shadowBlur = b; c.strokeStyle = s; c.lineWidth = b ? 11 : 4; c.strokeText('Rooftop Pong', w / 2, h / 2); } });
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshBasicMaterial({ map: neon, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); sg.position.set(0, 2.62, -6.8); scene.add(sg); for (const x of [-1.9, 1.9]) B(.06, 2.2, .06, x, 1.5, -6.95, post);
  const leaf = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.2, 1), new THREE.MeshLambertMaterial({ flatShading: true }), 90); let k = 0; for (const [x, z] of [[-6.6, -6.3], [6.6, -6.3], [-4.7, -6.4], [4.7, -6.4], [-6.8, -3], [6.8, -3]]) { B(1.3, .5, .5, x, .25, z, cap); for (let i = 0; i < 15; i++) { o.position.set(x + rand(-.55, .55), rand(.5, 1.05), z + rand(-.18, .18)); o.scale.setScalar(rand(.6, 1.3)); o.rotation.set(rand(0, 3), rand(0, 3), 0); o.updateMatrix(); leaf.setMatrixAt(k, o.matrix); leaf.setColorAt(k++, c.setHSL(rand(.3, .42), .45, rand(.2, .38))); } } leaf.count = k; leaf.castShadow = true; scene.add(leaf);
  const tw = new THREE.Group(), tm = new THREE.MeshStandardMaterial({ color: 0x8a4a3a, roughness: .7 }), cy = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.6, 20), tm), co = new THREE.Mesh(new THREE.ConeGeometry(1.95, 1.1, 20), wall); cy.position.y = 4.1; co.position.y = 5.95; tw.add(cy, co); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, 6, 8), post); l.position.set(x, 0, z); tw.add(l); } tw.position.set(-11.5, .4, -12); scene.add(tw);
}
motes(scene, 90, [-4, 4, .4, 3.4, -5, 3], { size: .018, opacity: .5, color: 0xffd8a0 });
const tableM = fuse(await loadModel('pong/table.glb'), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .55, metalness: 0, clearcoat: .12, clearcoatRoughness: .4 })); let net; tableM.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); scene.add(tableM);
{ const nt = canvasTex(512, 48, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(14,14,26,.95)'; c.lineWidth = 1.4; c.beginPath(); for (let x = 0; x <= w; x += 5) { c.moveTo(x, 0); c.lineTo(x, h); } for (let y = 0; y <= h; y += 5) { c.moveTo(0, y); c.lineTo(w, y); } c.stroke(); }); net = new THREE.Mesh(new THREE.PlaneGeometry(1.8, T.netH), new THREE.MeshBasicMaterial({ map: nt, transparent: true, side: THREE.DoubleSide, depthWrite: false })); net.position.set(0, T.top + T.netH / 2, 0); scene.add(net); }

// ---------- opponents ----------
const vinyl = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .5, clearcoat: .5, clearcoatRoughness: .25 }), metal = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .26, metalness: .12, clearcoat: 1, clearcoatRoughness: .1 }), padMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .5, clearcoat: .15 });
const padSrc = fuse(await loadModel('pong/paddle.glb'), padMat), padOnly = () => { const m = part(padSrc, 'paddle').clone(); m.traverse(o => { if (o.isMesh) o.castShadow = true; }); return m; };
const FOES = [
  { id: 'bear', name: 'Bramble', tag: 'Easy', col: '#ffb47a', tip: 'Sleepy and slow. Aim for the corners.', sp: 2.1, reach: .36, err: .13, react: .16, T: [.74, .86], wide: .38, spin: 0, smash: .05, say: { hi: 'Mmh… is it my turn?', win: 'Oh! I got one!', lose: 'Nice shot… *yawn*', end: 'Hug?', champ: 'Nap time.' } },
  { id: 'fox', name: 'Zip', tag: 'Medium', col: '#ff8a3a', tip: 'Fast feet, sharp angles. Slow slices throw him off.', sp: 3.7, reach: .36, err: .075, react: .06, T: [.66, .8], wide: .62, spin: .35, smash: .35, slice: .2, say: { hi: 'Try to keep up!', win: 'Too slow!', lose: 'Lucky!', end: 'Rematch! Right now!', champ: 'Zip, zap, done!' } },
  { id: 'owl', name: 'Professor Hoot', tag: 'Hard', col: '#b69aff', tip: 'Master of spin. Orange dips and kicks, blue floats and stops.', sp: 3.1, reach: .4, err: .05, react: .05, T: [.62, .78], wide: .55, spin: 1, smash: .4, say: { hi: 'Observe the rotation.', win: 'Elementary.', lose: 'Fascinating…', end: 'I must recalculate.', champ: 'As predicted.' } },
  { id: 'robot', name: 'VOLT-9', tag: 'Champion', col: '#5af0ff', tip: 'Smashes anything high. Overheats in long rallies.', sp: 4.3, reach: .42, err: .025, react: .02, T: [.5, .66], wide: .64, spin: .5, smash: .9, say: { hi: 'TARGET ACQUIRED', win: 'POINT LOGGED', lose: 'ERROR 404: BALL', end: 'REBOOTING…', champ: 'VICTORY.EXE' } }
];
const _d = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), DOWN = V(0, -1, 0), UP = V(0, 1, 0);
class Toy {                                                  // a character: springy body, an arm that reaches for the ball, moods
  constructor(root, id) {
    this.g = new THREE.Group(); this.in_ = root; this.g.add(root); scene.add(this.g); this.id = id; this.body = part(root, 'body'); this.head = part(root, 'head'); this.armR = part(root, 'armR'); this.armL = part(root, 'armL');
    this.rest = this.armR.position.clone(); this.hy = this.head.position.y; root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.pad = padOnly(); this.pad.scale.setScalar(1.12); this.g.add(this.pad); this.ph = rand(0, 6); this.x = 0; this.vx = 0; this.mood = 0; this.moodT = 0; this.sq = 0; this.sqv = 0; this.look_ = V(0, 1, 3); this.hand = V(-.45, 1.0, .35); this.swing = 0; this.lean = 0;
  }
  feel(m, t = 1.5) { this.mood = m; this.moodT = t; this.sqv = m > 0 ? 3 : -2; }
  // everything in the character's own frame: it faces +z, its racket hand is at −x
  update(dt, t, { hold = null, face = 0, gaze = null } = {}) {
    this.ph += dt * (this.id === 'bear' ? 2 : this.id === 'fox' ? 4.4 : 3); this.sqv += (-this.sq * 160 - this.sqv * 11) * dt; this.sq += this.sqv * dt; this.moodT -= dt; const happy = this.moodT > 0 && this.mood > 0, sad = this.moodT > 0 && this.mood < 0, hop = happy ? Math.abs(Math.sin(t * 9)) * .16 : Math.max(0, Math.sin(this.ph)) * .012, s = 1 + this.sq * .35 + Math.sin(this.ph) * .012 + (happy ? Math.cos(t * 18) * .05 : 0);
    this.in_.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s)); this.in_.position.y = hop; this.lean = lerp(this.lean, clamp(-this.vx * .07, -.24, .24), 1 - Math.exp(-dt * 9)); this.in_.rotation.set(sad ? .16 : 0, face, this.lean + (this.id === 'fox' ? Math.sin(this.ph) * .02 : 0));
    // head: watches the ball, droops when sad
    if (gaze) { this.look_.lerp(gaze, 1 - Math.exp(-dt * 10)); } const y = clamp(Math.atan2(this.look_.x - this.g.position.x * this.flip, this.look_.z + .3), -.75, .75), p = clamp(-(this.look_.y - 1.2) * .5, -.4, .45); this.head.rotation.set(sad ? .45 : happy ? -.2 : p, y - face * .6, Math.sin(this.ph * .5) * .03 + (sad ? Math.sin(t * 9) * .07 : 0));
    // racket hand
    const want = happy ? _d.set(-.42, 1.55 + Math.sin(t * 9) * .1, .15) : hold || _d.set(-.4, .93 + Math.sin(this.ph) * .012, .34); this.hand.lerp(want, 1 - Math.exp(-dt * (hold ? 26 : 9))); const a = _d.copy(this.hand).sub(this.rest), L = a.length(); a.divideScalar(L || 1); const iq = _q2.copy(this.in_.quaternion).invert(); this.armR.quaternion.setFromUnitVectors(DOWN, a.applyQuaternion(iq)); this.armR.scale.y = clamp(L / .4, .75, 2.3);
    this.pad.position.copy(this.hand).add(_d.set(-.0, .1, .03)); this.pad.rotation.set(.12, Math.PI + face * .8 + this.swing * .7, .25 - this.swing * .5);
    this.armL.rotation.set(happy ? -2.7 : -.25 - Math.abs(this.vx) * .12, 0, happy ? .4 : .22 + Math.sin(this.ph) * .04); this.swing *= Math.exp(-dt * 7);
  }
  get flip() { return this.g.rotation.y ? -1 : 1; }
}
const toys = {}; for (const f of FOES) toys[f.id] = new Toy(fuse(await loadModel('pong/' + f.id + '.glb'), f.id === 'robot' ? metal : vinyl), f.id);
toys.robot.in_.traverse(o => { if (o.name === 'glow') toys.robot.led = o.material; });
// small birds on the wall: the crowd
const BIRDS = 26, birds = (() => {
  const parts = [], add = (g, col, x, y, z, sx = 1, sy = 1, sz = 1) => { g = g.toNonIndexed(); g.scale(sx, sy, sz); g.translate(x, y, z); const n = g.attributes.position.count, c = new Float32Array(n * 3).map((_, i) => col[i % 3]); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); parts.push(g); };
  const S = new THREE.SphereGeometry(1, 14, 10); add(S, [1, 1, 1], 0, .1, 0, .1, .11, .1); add(S, [1, 1, 1], 0, .23, .015, .078, .075, .075); add(S, [.95, .95, .9], 0, .085, .035, .072, .078, .075); add(new THREE.ConeGeometry(.022, .06, 8).rotateX(Math.PI / 2), [1, .55, .1], 0, .222, .105); for (const s of [-1, 1]) { add(S, [.03, .03, .05], s * .034, .25, .075, .013, .015, .01); add(S, [.72, .72, .75], s * .098, .11, -.01, .022, .065, .055); } add(S, [.8, .8, .82], 0, .1, -.11, .03, .02, .06);
  const n = parts.reduce((a, g) => a + g.attributes.position.count, 0), G = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const a = new Float32Array(n * 3); let o = 0; for (const g of parts) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } G.setAttribute(k, new THREE.BufferAttribute(a, 3)); }
  const m = new THREE.InstancedMesh(G, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }), BIRDS), c = new THREE.Color(), P = []; for (let i = 0; i < BIRDS; i++) { P.push({ x: (i / (BIRDS - 1) - .5) * 8.6 + rand(-.1, .1), a: rand(0, 6), s: rand(1.15, 1.75), hop: 0 }); m.setColorAt(i, c.set(pick([0xffb43a, 0x5ac8e8, 0xff7a8a, 0x9adf6a, 0xc09aff, 0xf4f0e6]))); } m.frustumCulled = false; scene.add(m); const o = new THREE.Object3D(); let e = 0;
  return { cheer(k) { e = Math.max(e, k); }, update(dt, t, bx) { e = Math.max(0, e - dt * .7); P.forEach((q, i) => { const j = Math.abs(Math.sin(t * (7 + q.s) + q.a)) * e * .34; o.position.set(q.x, .88 + j, -6.95); o.rotation.set(0, clamp((bx - q.x) * .13, -.8, .8) + Math.sin(t * .9 + q.a) * .12, Math.sin(t * 13 + q.a) * e * .25); o.scale.set(q.s, q.s * (1 + Math.sin(t * 3 + q.a) * .025), q.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; } };
})();

// ---------- ball, trail, markers ----------
const ballM = new THREE.Mesh(new THREE.SphereGeometry(.0235, 24, 16), new THREE.MeshStandardMaterial({ color: 0xfff4e0, emissive: 0xffc890, emissiveIntensity: .55, roughness: .4 })); ballM.castShadow = true; scene.add(ballM);
const TN = 22, ribbon = (() => { // a smooth ribbon behind the ball, always facing the camera
  const g = new THREE.BufferGeometry(), pos = new Float32Array(TN * 6), al = new Float32Array(TN * 2), ix = []; for (let i = 0; i < TN - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } for (let i = 0; i < TN; i++) al[i * 2] = al[i * 2 + 1] = (1 - i / (TN - 1)) ** 1.6; g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('al', new THREE.BufferAttribute(al, 1)); g.setIndex(ix);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color() }, o: { value: 0 } }, vertexShader: 'attribute float al; varying float a; void main(){ a = al; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 c; uniform float o; varying float a; void main(){ gl_FragColor = vec4(c * 1.5, a * o); }' }), M = new THREE.Mesh(g, m); M.frustumCulled = false; scene.add(M);
  const P = Array.from({ length: TN }, () => V()), side = V(), dir = V(), eye = V(); let n = 0;
  return { m, reset() { n = 0; }, push(p) { if (!n) P.forEach(q => q.copy(p)); n++; const l = P.pop(); l.copy(p); P.unshift(l); }, draw(cam) { for (let i = 0; i < TN; i++) { dir.copy(P[Math.max(0, i - 1)]).sub(P[Math.min(TN - 1, i + 1)]); eye.copy(cam.position).sub(P[i]); side.crossVectors(dir, eye).normalize().multiplyScalar(.019 * (1 - i / TN * .75)); pos.set([P[i].x + side.x, P[i].y + side.y, P[i].z + side.z, P[i].x - side.x, P[i].y - side.y, P[i].z - side.z], i * 6); } g.attributes.position.needsUpdate = true; } };
})();
const flat = (geo, color, o = 1, add = false) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); m.rotation.x = -Math.PI / 2; scene.add(m); return m; };
const shadow = flat(new THREE.CircleGeometry(.034, 24), 0x06202a, .6), landR = flat(new THREE.RingGeometry(.82, 1, 40), 0xffffff, 0), dents = Array.from({ length: 4 }, () => { const m = flat(new THREE.CircleGeometry(.03, 20), 0xffffff, 0); m.t = 0; return m; });
let dentI = 0;
const cues = [0, 1].map(() => { const mk = r => { const m = new THREE.Mesh(new THREE.RingGeometry(r, 1, 56), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, side: THREE.DoubleSide, depthTest: false, depthWrite: false })); m.renderOrder = 5; scene.add(m); return m; }; return { out: mk(.9), in_: mk(.86) }; });
const spots = [0, 1].map(() => { const m = flat(new THREE.RingGeometry(.6, 1, 36), 0xffffff, 0, true); m.scale.setScalar(.075); return m; });   // where your paddle is facing
const rings = new Rings(scene, 8), sparks = new Particles(scene, 260, true), confetti = new Particles(scene, 220, false);
// Target Rush: discs on the far half
const targets = Array.from({ length: 3 }, () => { const g = new THREE.Group(), mk = (r0, r1, c) => { const m = new THREE.Mesh(r0 ? new THREE.RingGeometry(r0, r1, 40) : new THREE.CircleGeometry(r1, 32), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .95, depthWrite: false })); m.rotation.x = -Math.PI / 2; g.add(m); return m; }; g.a = [mk(0, .34, 0xffd84a), mk(.34, .68, 0xffffff), mk(.68, 1, 0xff4a6a)]; g.position.y = T.top + .004; g.visible = false; scene.add(g); return g; });

// ---------- flight maths (all in side-local space or symmetric) ----------
// velocity that lands on (tx, tz) after t seconds, slowed down until it clears the net
function aimVel(p, tx, tz, t, g, out = V()) {
  for (let i = 0; i < 30; i++) { out.set((tx - p.x) / t, (T.top + R - p.y + .5 * g * t * t) / t, (tz - p.z) / t); const tn = -p.z / out.z; if (tn <= 0 || tn >= t || p.y + out.y * tn - .5 * g * tn * tn > T.top + T.netH + R + .035) break; t *= 1.05; } return out;
}
// a serve: bounces on your own side first, then over the net
function serveVel(p, tx, tz, g, out = V()) {
  for (let t1 = .13; t1 < .4; t1 += .008) { const vy = (T.top + R - p.y + .5 * g * t1 * t1) / t1, vi = (g * t1 - vy) * REST, t2 = 2 * vi / g, vz = (p.z - tz) / (t1 + .97 * t2), zb = p.z - vz * t1, tn = zb / (.97 * vz), hn = vi * tn - .5 * g * tn * tn; if (hn > T.netH + R + .025 && zb < T.hl - .06 && zb > .15) return out.set((tx - p.x) / (t1 + .97 * t2), vy, -vz); } return aimVel(p, tx, tz, .7, g, out);
}
function advance(b, h) {                                     // one step; returns 'net' | 'table' | null
  const pz = b.p.z, py = b.p.y; b.v.y -= (G + b.spin * SPIN_G) * h; b.v.multiplyScalar(1 - .04 * h); b.p.addScaledVector(b.v, h);
  if (pz * b.p.z <= 0 && pz !== b.p.z && b.p.y < T.top + T.netH + R * .6 && b.p.y > T.top - .05 && Math.abs(b.p.x) < .915) return 'net';
  if (b.v.y < 0 && b.p.y <= T.top + R && py > T.top + R - .03 && Math.abs(b.p.x) <= T.hw + .01 && Math.abs(b.p.z) <= T.hl + .01) { b.p.y = T.top + R; b.v.y *= -REST * (b.spin < 0 ? 1 + b.spin * .12 : 1); const k = b.spin > 0 ? 1 + b.spin * .1 : 1 + b.spin * .28; b.v.x *= .97; b.v.z *= .97 * k; b.spin *= .6; return 'table'; }
  return null;
}
const _b = { p: V(), v: V(), spin: 0 };
// where it lands on side r, and where that player should meet it
function plan(b, r) {
  const s = r ? -1 : 1, q = _b; q.p.copy(b.p); q.v.copy(b.v); q.spin = b.spin; let land = null; for (let t = 0; t < 2.6; t += STEP) { const e = advance(q, STEP); if (e === 'net') return { land: null, hit: null }; if (e === 'table' && q.p.z * s > 0) { if (land) return { land, hit: null }; land = { t, x: q.p.x, z: q.p.z }; } const lz = q.p.z * s; if (land && (lz >= CZ || (q.v.y < 0 && q.p.y < T.top + .13 && lz > .62))) return { land, hit: { t, p: q.p.clone(), v: q.v.length() } }; if (q.p.y < .2 || Math.abs(q.p.z) > 3.4) return { land, hit: null }; } return { land, hit: null };
}

// ---------- a human's paddle ----------
const PAD_REST = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.1, 0, 0)), ELBOW = V(.3, .84, .4), FORE = V(.2, -.34, .34), ARM = V(-.02, .1, -.36), HEAD = V(0, .125, 0), WRIST = V(.026, -.165, .002);
class Hand {
  constructor(i) {
    this.i = i; this.g = new THREE.Group(); this.g.rotation.y = i ? Math.PI : 0; scene.add(this.g); const c = padSrc.clone(); this.pad = new THREE.Group(); this.pad.add(part(c, 'paddle'), part(c, 'hand')); this.fore = part(c, 'forearm'); this.pad.scale.setScalar(1.18); this.fore.scale.setScalar(1.18); this.g.add(this.pad, this.fore); this.g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
    this.ref = new THREE.Quaternion(); this.refInv = new THREE.Quaternion(); this.q = new THREE.Quaternion(); this.rel = new THREE.Quaternion(); this.p = V(.25, 1.05, 1.6); this.reach = V(); this.n = V(); this.bx = .0; this.by = 0; this.bvx = 0; this.reset();
  }
  reset() { this.st = null; this.cool = 0; this.bx = .06; this.bvx = 0; this.by = 0; this.reach.set(0, 0, 0); this.yaw = this.pitch = this.wy = this.wp = 0; this.back = false; this.hold = 0; this.drift = 0; }
  get pl() { return players[this.i]; }
  ready() { this.ref.copy(this.pl.qsRaw); this.refInv.copy(this.ref).invert(); this.st = null; }
  get finger() { return this.pl.mode === 'mouse'; }
  // read the phone: paddle rotation, which way the face points, how fast it turns
  read(dt) {
    const p = this.pl, oy = this.yaw, op = this.pitch;
    if (this.finger) { // mouse or a finger on the phone's own screen: position = where the paddle is, movement = the stroke
      const x = (p.mx / view.W - .5) * 2, y = (.5 - p.my / view.H) * 2, vx = (p.mx - (this.lx ?? p.mx)) / Math.max(dt, .001), vy = -(p.my - (this.ly ?? p.my)) / Math.max(dt, .001); this.lx = p.mx; this.ly = p.my; this.mv = [lerp(this.mv ? this.mv[0] : 0, vx, .5), lerp(this.mv ? this.mv[1] : 0, vy, .5)]; const e = _e.set(clamp(-this.mv[1] / view.H * .12, -.7, .7) + y * .12, -x * .45 - clamp(this.mv[0] / view.W * .1, -.6, .6), 0, 'YXZ'); this.rel.setFromEuler(e); this.w = p.a && !this.pa ? 520 : hyp(...this.mv) / view.H * 210; this.click = p.a && !this.pa; this.pa = p.a;
    } else { // the phone: 1:1. The ready pose follows very slowly while you hold still, so drift never builds up
      if (p.speed < 25 && !this.st) { this.ref.slerp(p.qsRaw, 1 - Math.exp(-dt / 14)); this.refInv.copy(this.ref).invert(); } this.rel.copy(p.qRaw).multiply(this.refInv); this.w = p.speed; this.click = p.a && !this.pa; this.pa = p.a; if (this.click) this.w = Math.max(this.w, 480);
    }
    this.n.set(0, 0, -1).applyQuaternion(this.rel); this.yaw = Math.atan2(this.n.x, Math.max(.05, -this.n.z)) * D; this.pitch = Math.asin(clamp(this.n.y, -1, 1)) * D; const k = 1 - Math.exp(-dt * 45); this.wy = lerp(this.wy, (this.yaw - oy) / Math.max(dt, .001), k); this.wp = lerp(this.wp, (this.pitch - op) / Math.max(dt, .001), k);
    this.q.copy(this.rel).multiply(PAD_REST);
  }
  // is there a stroke? A backswing (turning away from the middle) only counts if nothing better comes before the ball is gone
  stroke(dt, tHit) {
    this.cool -= dt; const w = this.w, a = hyp(this.yaw, this.pitch), toward = a < 9 ? 0 : -(this.yaw * this.wy + this.pitch * this.wp) / a / Math.max(60, hyp(this.wy, this.wp)), jab = !this.finger && (this.pl.acc || 0) > 13;
    if (!this.st && this.cool <= 0 && (w > ON || jab)) this.st = { t: 0, peak: w, back: toward < -.25 && !this.finger, up: 0, yaw: this.yaw, done: false, jab };
    const s = this.st; if (!s) return null; s.t += dt; if (w > s.peak) { s.peak = w; s.py = this.yaw; s.pp = this.pitch; } if (jab) s.peak = Math.max(s.peak, 330 + (this.pl.acc - 13) * 14); s.up = Math.max(s.up * .9, this.wp);
    if (s.back && toward > .15 && w > ON * .7) { s.back = false; s.t = 0; s.peak = w; }        // the backswing turns into the real thing
    const fired = !s.back && (this.click || this.finger ? s.t > .02 : s.t > .1 || (s.t > .03 && w < s.peak * .82)); if (fired) s.ripe = true; if (w < ON * .55 && s.t > .06) { s.idle = (s.idle || 0) + dt; }
    if (tHit != null && s.back && tHit < -LATE * .55) { s.ripe = true; s.weak = true; }                                     // only ever moved the "wrong" way: still play it, softly
    if (s.ripe && s.t > .34 || s.back && s.idle > .12 || !s.ripe && s.idle > .3) { const e = s.ripe && !s.used; this.st = null; this.cool = .06; return e ? 'spent' : null; } return s.ripe && !s.used ? s : null;
  }
  // place the arm: rotation 1:1 around the elbow, feet follow the ball, the hand reaches for it at the last moment
  pose(dt, hit, side) {
    let tx = .06, ty = 0; if (hit) { const lx = hit.p.x * side; if (hit.t > .28) this.back = this.yaw < -22 ? true : this.yaw > 12 ? false : lx < this.bx - .2 ? true : lx > this.bx + .08 ? false : this.back; tx = lx + (this.back ? -.02 : -.3); ty = clamp(hit.p.y - .98, -.2, .34); } else this.back = false;
    const w = clamp((tx - this.bx) * 7, -4.2, 4.2); this.bvx += clamp(w - this.bvx, -24 * dt, 24 * dt); this.bx = clamp(this.bx + this.bvx * dt, -1.35, 1.35); this.by = lerp(this.by, ty, 1 - Math.exp(-dt * 7));
    const el = _p1.copy(ELBOW).add(_p2.set(this.bx, this.by, CZ)); if (this.back) el.x -= .2; const hp = _p2.copy(ARM).applyQuaternion(this.rel).add(el), hd = this.p.copy(HEAD).applyQuaternion(this.q).add(hp);
    if (hit && !this.st) { const k = clamp(1 - (hit.t - .05) / .4, 0, 1); _p3.set(hit.p.x * side, hit.p.y, hit.p.z * side + .05).sub(hd); _p3.set(clamp(_p3.x, -.45, .45), clamp(_p3.y, -.35, .35), clamp(_p3.z, -.6, .3)).multiplyScalar(k * k); this.reach.lerp(_p3, 1 - Math.exp(-dt * 16)); } else if (!this.st || !hit) this.reach.multiplyScalar(Math.exp(-dt * 6));
    hd.add(this.reach); hp.add(this.reach); this.pad.position.copy(hd); this.pad.quaternion.copy(this.q); const wr = _p3.copy(WRIST).multiplyScalar(1.18).applyQuaternion(this.q).add(hd); el.add(_p4.copy(this.reach).multiplyScalar(.55)).add(FORE); this.fore.position.copy(wr); this.fore.quaternion.setFromUnitVectors(DOWN, el.sub(wr).normalize());
  }
}
const _e = new THREE.Euler(), _p1 = V(), _p2 = V(), _p3 = V(), _p4 = V(), hands = [0, 1].map(i => new Hand(i));
const pok = (k, n) => { const f = 880 + k * 420; tone(f, .055, { vol: .34 + k * .2, f2: f * .55 }); tone(f * 2.4, .025, { vol: .12, type: 'triangle' }); noise(.03, { f: 2600 + k * 1800, vol: .28 + k * .3 }); if (k > .75) tone(160, .12, { vol: .35, f2: 60 }); if (n >= 0) padSound(n, { f: f * 1.1, d: .06, type: 'triangle', vol: .5, f2: f * .5 }); };
const tick = () => { tone(1750, .035, { vol: .26, f2: 1050 }); noise(.018, { f: 5200, vol: .12 }); };
const NOTES = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];

export const Pong = {
  id: 'pong', scene, camera, swingOn: 1e9,
  howto: {
    title: 'Ping Pong', color: '#ff8a5c', pose: 'paddle',
    phone: 'Your phone is the paddle. The ball goes where it faces. Swing as the ring closes.',
    lines: ['Hold the phone upright like a paddle, screen facing the TV. Feet and reach are automatic.', 'Swing as the ring closes on the ball. The ball goes where your paddle faces.', 'Swing faster for power. Holding still blocks the ball back softly.', 'Brush upwards for topspin, tilt the paddle back for a slice.', 'Two phones connected? Play each other on a split screen.']
  },
  touch: { drag: 'abs', lines: ['Your paddle follows your finger.', 'Swipe through the ball as the ring closes. It goes the way you swipe.', 'Up is topspin, down is a slice. A faster swipe hits harder.'] },
  enter() { Object.assign(this, { state: 'select', hover: -1, t: 0, score: [0, 0], foe: null, mode: '', say: null, msg: '', msgT: 0, rally: 0, acc: 0, camX: 0, heat: 0 }); this.b = { p: V(0, 1, 0), v: V(), spin: 0, live: false, last: 0, n: [0, 0] }; this.hit = null; this.land = null; sparks.clear(); confetti.clear(); targets.forEach(g => { g.visible = false; }); hands.forEach(h => { h.g.visible = false; h.reset(); }); this.line(); },
  begin() { audio(); if (players[1].active) this.start('duo'); },
  exit() { players[0].onRecenter = players[1].onRecenter = null; },
  onJoin(n) { if (n === 1 && this.state === 'select') toast('Player 2 is here: pick “2 players”'); },
  onLeave(n) { if (n === 1 && this.mode === 'duo') { pop(view.W / 2, view.H * .4, 'Player 2 left', '#fff', 44); this.enter(); } },
  line() { FOES.forEach((f, i) => { const o = toys[f.id]; o.g.visible = true; o.g.rotation.y = 0; o.g.position.set((i - 1.5) * 1.16, 0, -2.5 + Math.abs(i - 1.5) * .12); o.vx = 0; o.pad.visible = true; }); },
  // everyone who isn't playing watches from the sides
  crowd(a, b) { let k = 0; FOES.forEach(f => { const o = toys[f.id]; if (o === a || o === b) return; const p = [[-2.75, -3.3], [2.75, -3.3], [-3.3, -2.1], [3.3, -2.1]][k++]; o.g.position.set(p[0], 0, p[1]); o.g.rotation.y = 0; o.vx = 0; o.watch = true; o.pad.visible = false; }); for (const o of [a, b]) if (o) { o.watch = false; o.pad.visible = true; } },
  start(m, i = 0) {
    this.mode = m; this.score = [0, 0]; this.foe = m === 'foe' ? FOES[i] : null; this.fi = i; this.no = 0; this.longest = 0; this.perf = 0; this.pts = 0; this.combo = 0; this.time = 60; this.over = null; this.first = store.get('pongN') < 3; this.shots = 0;
    this.toy = [m === 'duo' ? toys.fox : null, m === 'duo' ? toys.bear : m === 'rush' ? toys.robot : toys[this.foe.id]]; this.toy.forEach((o, k) => { if (!o) return; o.g.rotation.y = k ? 0 : Math.PI; o.x = 0; o.vx = 0; o.g.position.set(0, 0, k ? -2.05 : 2.05); }); this.crowd(...this.toy);
    hands.forEach((h, k) => { h.g.visible = k === 0 || m === 'duo'; h.reset(); h.ready(); }); for (const k of m === 'duo' ? [0, 1] : [0]) players[k].onRecenter = () => { hands[k].ready(); toast('Paddle ready pose set'); };
    this.state = 'count'; this.t = 3; this.b.live = false; this.hit = this.land = null; if (this.foe) this.talk(this.foe.say.hi, 2.4); targets.forEach(g => { g.visible = m === 'rush'; }); if (m === 'rush') targets.forEach((g, k) => this.place(g, k)); store.set('pongN', store.get('pongN') + 1);
  },
  talk(s, t = 1.6) { this.say = { s, t, d: t }; },
  human(i) { return i === 0 || this.mode === 'duo'; },
  server() { const k = Math.floor(this.no / 2) % 2; return this.score[0] >= WIN - 1 && this.score[1] >= WIN - 1 ? this.no % 2 : k; },
  picking() { return ['select', 'over'].includes(this.state); },
  // ---- buttons ----
  press(k) {
    if (this.state === 'over') { if (this.t < .8) return; if (k === 'a') this.start(...this.over.next); else this.enter(); return; }
    if (k === 'b') { if (this.state === 'select') go(games.menu); else { this.exit(); this.enter(); } return; }
    if (this.state === 'select' && k === 'a' && this.hover >= 0) { sfx.beep(true); this.hover < 4 ? this.start('foe', this.hover) : this.start(this.hover === 4 ? 'rush' : 'duo'); }
  },
  pressP(n, k) { if (n === 1 && k === 'a' && this.state === 'over' && this.t > .8) this.start(...this.over.next); },
  // ---- points ----
  point0() { const b = this.b; b.live = false; b.n = [0, 0]; b.spin = 0; this.hit = this.land = null; this.rally = 0; this.heat = 0; ribbon.reset(); hands.forEach(h => { h.st = null; }); if (this.mode === 'rush') { this.state = 'feed'; this.t = .5; return; } this.srv = this.server(); this.state = 'serve'; this.t = 0; this.aiServe = rand(.9, 1.5); },
  point(w, why) {
    if (this.state !== 'rally') return; const b = this.b; b.live = false; this.hit = this.land = null; if (this.mode === 'rush') { this.state = 'feed'; this.t = .42; if (w) { this.combo = 0; } return; }
    this.score[w]++; this.no++; this.longest = Math.max(this.longest, this.rally); const me = this.human(w), big = this.rally >= 8; birds.cheer(me ? .7 + Math.min(.5, this.rally * .06) : .3); if (me && this.mode !== 'duo') { sfx.cheer(); buzz(70); } else if (this.mode === 'duo') { sfx.cheer(); buzz(70, w); } else tone(300, .25, { vol: .16, f2: 170, type: 'triangle' });
    this.show(this.mode === 'duo' ? why : w ? (why === 'Missed' ? 'Missed' : this.foe.name + '’s point') : big ? 'What a rally!' : why, 1.4, w ? '#ffb0a0' : '#ffe27a', this.mode === 'duo' ? w : 0); const A = this.toy[w], B = this.toy[1 - w]; if (A) A.feel(1); if (B) B.feel(-1); if (this.foe && Math.random() < .6) this.talk(w ? this.foe.say.win : this.foe.say.lose);
    const [x, y] = this.score; if (Math.max(x, y) >= WIN && Math.abs(x - y) >= 2 || Math.max(x, y) >= 11) return this.end(); this.state = 'between'; this.t = 1.45;
  },
  end() {
    const [x, y] = this.score, win = x > y, d = this.mode === 'duo'; this.t = 0; this.state = 'won'; this.t = 0; fx.slow(.5, .4); if (win || d) { birds.cheer(1.6); for (let i = 0; i < 5; i++) confetti.spawn(V(rand(-1.4, 1.4), rand(2.2, 2.9), rand(-2, .6)), 34, ['#ff5a7a', '#ffd84a', '#5fe0c8', '#8ab4ff', '#ffffff'], 2.6, .035, -1.6, 3.2); }
    if (this.foe) this.talk(win ? this.foe.say.end : this.foe.say.champ, 3); const old = store.get('pongL'), nl = win && this.foe ? this.fi + 1 : 0, best = nl > old; if (best) store.set('pongL', nl);
    const nx = this.foe && win && this.fi < 3 ? this.fi + 1 : this.fi; this.over = { title: d ? 'Player ' + (win ? 1 : 2) + ' wins!' : win ? (this.fi === 3 ? 'Rooftop champion!' : 'You win!') : this.foe.name + ' wins', lines: [x + ' – ' + y, 'Longest rally ' + this.longest + (d ? '' : ' · perfect hits ' + this.perf), d ? 'Rematch?' : nx !== this.fi ? 'Next: ' + FOES[nx].name : this.foe.tip], best: false, next: d ? ['duo'] : ['foe', nx], col: d ? PCOLORS[win ? 0 : 1] : '#e8603a' };
  },
  show(s, t = .8, c = '#ffe27a', v = -1) { this.msg = s; this.msgT = this.msgD = t; this.msgC = c; this.msgV = v; },
  place(g, k) { const w = Math.random(); g.r = w < .3 ? .11 : w < .7 ? .15 : .2; g.v = w < .3 ? 50 : w < .7 ? 30 : 20; g.position.x = clamp((k - 1) * .46 + rand(-.13, .13), -.6, .6); g.position.z = -rand(.38, 1.18); g.pop = 0; g.visible = true; },
  // ---- the ball ----
  launch(i, v, spin) { const b = this.b; b.v.copy(v); b.spin = spin; b.last = i; b.n = [0, 0]; b.live = true; this.rally++; const q = plan(b, 1 - i); this.hit = q.hit; this.land = q.land; this.missed = false; this.blockAt = null; },
  // i strikes the ball: everything in i's own view
  strike(i, tx, tz, time, spin, kind) { const s = i ? -1 : 1, b = this.b, p = _p1.set(b.p.x * s, b.p.y, b.p.z * s), v = kind === 'serve' ? serveVel(p, tx, tz, G + spin * SPIN_G) : aimVel(p, tx, tz, time, G + spin * SPIN_G); v.x *= s; v.z *= s; this.serveBounce = kind === 'serve'; this.launch(i, v, spin); },
  humanHit(i, s, tHit) {
    const h = hands[i], b = this.b, sd = i ? -1 : 1, serve = this.state === 'serve', off = serve ? 0 : tHit + LAG, e = Math.abs(off), pw = s.weak ? .1 : clamp((s.peak - ON - 30) / (FULL - ON), 0, 1), good = e < .05, okT = e < .105;
    let yaw, spin; if (h.finger) { const m = hyp(...h.mv) || 1; yaw = this.click ? h.yaw : clamp(h.mv[0] / m * 46, -34, 34); spin = clamp(h.mv[1] / view.H * .45, -1, 1) * (Math.abs(h.mv[1]) > Math.abs(h.mv[0]) * .8 ? 1 : 0); if (h.pl.mode === 'mouse' && !inp.touch && s.t < .03) yaw = clamp((h.pl.mx / view.W - .5) * 80, -34, 34); }
    else { yaw = lerp(h.yaw, s.py ?? h.yaw, .5); const pt = lerp(h.pitch, s.pp ?? h.pitch, .5); spin = clamp(-Math.sign(pt) * Math.max(0, Math.abs(pt) - 11) / 32 + (s.up > 160 ? clamp((s.up - 160) / 330, 0, 1) : 0), -1, 1); } if (Math.abs(spin) < .22) spin = 0;
    const high = b.p.y > 1.13 && pw > .45 && !serve, dead = Math.sign(yaw) * Math.max(0, Math.abs(yaw) - 3), err = okT ? 0 : (e - .105) * 2.2; let tx = clamp(dead / 31, -1, 1) * .62 + rand(-1, 1) * err; if (good) tx = clamp(tx, -.64, .64); let tz = -lerp(.82, 1.17, pw) + (spin < 0 ? .22 : 0), wild = false;
    if (!serve && !good && pw > .82 && spin <= .2 && Math.random() < .12 + err) { tz = -1.62; wild = true; }                        // flat, very hard and badly timed: it can fly long. Topspin keeps it in
    const time = high ? lerp(.34, .24, pw) : lerp(.8, .36, pw) * (good ? .93 : 1) * (spin > 0 ? .95 : spin < 0 ? 1.16 : 1); if (serve) { tx = clamp(tx, -.55, .55); tz = -lerp(.7, 1.1, pw); }
    // the paddle meets the ball exactly where it is
    _p2.set(b.p.x * sd, b.p.y, b.p.z * sd + .03).sub(h.p); h.reach.add(_p2.clampLength(0, .7)); h.pad.position.add(_p2); s.used = true; this.strike(i, tx, tz, time, spin * .9, serve ? 'serve' : ''); this.shots++; const k = clamp(.25 + pw * .75, 0, 1), v = this.mode === 'duo' ? i : -1;
    this.heat = good ? Math.min(5, this.heat + 1) : okT ? this.heat : 0; if (good && !serve) this.perf++; pok(high ? 1 : k, i); if (!serve && this.rally > 2) tone(NOTES[Math.min(8, this.rally - 3)], .28, { vol: .07, type: 'triangle', delay: .02 }); buzz(good ? 50 : 26, i); fx.hit((high ? .95 : .2 + pw * .45) + (good ? .12 : 0), { dir: [clamp(tx, -1, 1), .3], stop: high ? .075 : good ? .05 : .03 }); if (high) { fx.slow(.16, .35); noise(.3, { f: 700, f2: 90, type: 'lowpass', vol: .7 }); birds.cheer(.6); }
    rings.spawn(b.p, { color: good ? 0xffd84a : 0xffffff, r: high ? .42 : good ? .26 : .15, d: .28, quat: (i && v >= 0 ? cam2 : camera).quaternion }); sparks.spawn(b.p, high ? 40 : good ? 20 : 8, high ? ['#ffb04a', '#ffe27a', '#ff6a3a'] : good ? ['#ffd84a', '#ffffff'] : ['#ffffff', '#ffd0b0'], high ? 4 : 2.2, .016, -3, .35);
    this.power = pw; const sp = spin > 0 ? 'Topspin' : spin < 0 ? 'Slice' : ''; this.show(high ? 'SMASH!' : good ? (sp ? 'Perfect · ' + sp.toLowerCase() : 'Perfect!') : wild ? 'Wild!' : !okT ? (off > 0 ? 'A bit early' : 'A bit late') : sp || (pw > .7 ? 'Drive' : 'Good'), high ? 1 : .7, high ? '#ff9a4a' : good ? '#ffe27a' : okT ? '#ffffff' : '#ffc8a0', v); this.smashed = high;
  },
  block(i) { // holding the paddle still in front of the ball: a soft, safe return. Hard shots bounce off it
    const h = hands[i], pace = this.hit.v, wild = pace > 6.6 && !(this.mode === 'foe' && this.fi === 0), sd = i ? -1 : 1; _p2.set(this.b.p.x * sd, this.b.p.y, this.b.p.z * sd + .03).sub(h.p); h.reach.add(_p2.clampLength(0, .6)); this.strike(i, clamp(h.yaw / 40, -.6, .6) * .8 + (wild ? rand(-.5, .5) : 0), wild ? pick([-1.75, -.02]) : -rand(.6, .85), wild ? .85 : .8, 0); pok(.05, i); buzz(18, i); this.show(wild ? 'Too fast to block: swing!' : 'Block', wild ? 1.2 : .6, '#cfe4ff', this.mode === 'duo' ? i : -1);
  },
  // ---- opponents ----
  brain(dt) {
    const f = this.foe, o = this.toy[1], b = this.b; if (!f) { if (o) o.vx *= Math.exp(-dt * 6); return; } const over = f.id === 'robot' ? clamp((this.rally - 7) / 8, 0, 1) : 0, sp = f.sp * (1 - over * .45); this.over_ = over;
    let tx = 0; if (b.live && b.last === 0 && this.hit) { this.seen = (this.seen || 0) + dt; if (this.seen > f.react) tx = this.hit.p.x + this.side_ * .3; else tx = o.x; } else { this.seen = 0; this.side_ = 1; if (b.live && b.last === 1) tx = b.p.x * -.0 + (this.hit ? this.hit.p.x * .22 : 0); }
    const want = clamp((tx - o.x) * 7, -sp, sp); o.vx += clamp(want - o.vx, -sp * 6 * dt, sp * 6 * dt); o.x = clamp(o.x + o.vx * dt, -1.5, 1.5); if (over > .3 && Math.random() < dt * 14) sparks.spawn(V(o.x, 1.5, -2), 1, ['#ffffff', '#ffb08a'], .5, .03, 2, .7);
  },
  foeHit() {
    const f = this.foe, o = this.toy[1], b = this.b, dx = Math.abs(this.hit.p.x + .3 - o.x), pace = this.hit.v; if (dx > f.reach + .06) { o.feel(-1, 1.1); return false; }
    const stretch = clamp((dx - .16) / f.reach, 0, 1), sp = b.spin, lag = clamp((this.score[1] - this.score[0]) * .02, 0, .08), e = f.err + stretch * .14 + clamp((pace - 6) * .03, 0, .15) + (f.slice && sp < -.2 ? f.slice : 0) + (sp > .4 ? .06 : 0) + this.over_ * .22 + lag + this.rally * .004 + (this.first ? .05 : 0), bad = Math.random() < e;
    const high = b.p.y > 1.12 && Math.random() < f.smash && stretch < .5, sgn = pick([-1, 1]), away = -Math.sign(hands[0].bx + .12 || sgn), aim = Math.random() < .55 ? away : sgn; let x = aim * rand(.25, 1) * f.wide, z = -rand(.55, 1.12), tm = high ? .36 : rand(...f.T) * (1 - Math.min(.1, this.rally * .008)), spin = Math.random() < f.spin ? pick([-.8, .8, .6]) : 0; if (stretch > .55) { tm = .98; x *= .5; spin = 0; }
    if (bad) { if (Math.random() < .5) { z = -rand(1.5, 1.75); } else { x = sgn * rand(.9, 1.05); } } o.swing = -1.6; o.sqv = 2.2; this.strike(1, -x, z, tm * (bad ? 1.05 : 1), spin); pok(high ? .95 : .35, -1); if (high) { this.show('Smash!', .6, f.col); fx.hit(.4, { stop: .03 }); } if (this.rally > 2) tone(NOTES[Math.min(8, this.rally - 3)] * .75, .24, { vol: .05, type: 'triangle' }); return true;
  },
  // ---- loop ----
  update(dt, t) {
    this.t += dt; this.msgT -= dt; if (this.say && (this.say.t -= dt) <= 0) this.say = null; rings.update(dt); sparks.update(dt); confetti.update(dt, .01); birds.update(dt, t, this.b.p.x); for (const m of dents) if (m.t > 0) { m.t -= dt * 1.6; m.material.opacity = m.t * .8; m.scale.setScalar(1.6 - m.t * .6); }
    if (this.state === 'select') { this.pick(); this.scene_(dt, t); return; }
    const b = this.b, duo = this.mode === 'duo', H = duo ? [0, 1] : [0]; for (const i of H) hands[i].read(dt);
    if (this.state === 'count') { const c = Math.ceil(3 - this.t); if (c !== this.cn) { this.cn = c; if (c > 0) sfx.beep(false); } if (this.t > 2.4) H.forEach(i => hands[i].ready()); if (this.t >= 3) { sfx.beep(true); this.point0(); } }
    else if (this.state === 'between') { if (this.t >= 1.45) this.point0(); if (b.fall) this.loose(dt); }
    else if (this.state === 'won') { if (b.fall) this.loose(dt); const w = this.score[0] > this.score[1] ? 0 : 1; if (this.toy[w]) this.toy[w].feel(1, .4); if (this.toy[1 - w]) this.toy[1 - w].feel(-1, .4); if (this.t > 2.4) { this.state = 'over'; this.t = 0; } }
    if (this.mode === 'rush' && this.state !== 'count' && this.state !== 'over') { this.time -= dt; if (this.time <= 0) return this.rushEnd(); if (this.state === 'feed' && this.t > .42) { const o = this.toy[1]; b.p.set(o.x + .3, 1.0, -1.75); b.n = [0, 0]; ribbon.reset(); this.state = 'rally'; o.swing = -1; o.sqv = 1.6; this.rally = 0; const k = clamp(1 - this.time / 60, 0, 1); this.strike(1, rand(-1, 1) * (.12 + k * .4), -rand(.7, 1.05), lerp(.9, .68, k), 0); this.rally = 1; pok(.25, -1); this.feedX = rand(-.5, .5); } const o = this.toy[1]; o.vx = clamp(((this.feedX || 0) - o.x) * 4, -1.4, 1.4); o.x += o.vx * dt; }
    if (this.state === 'serve') this.serve(dt, t);
    if (this.state === 'rally') { this.brain(dt); if (this.hit) this.hit.t -= dt; if (this.land) this.land.t -= dt; this.acc += dt; while (this.acc >= STEP) { this.acc -= STEP; if (b.live) this.step(); } } else this.brain(dt);
    // people: strokes and blocks
    for (const i of H) { const h = hands[i], mine = this.state === 'rally' && b.live && b.last !== i && this.hit ? this.hit : null, tl = mine ? mine.t : null, s = h.stroke(dt, tl);
      if (this.state === 'serve' && this.srv === i && this.t > .45 && s && s !== 'spent') { this.humanHit(i, s, 0); this.state = 'rally'; }
      else if (mine && (!this.serveBounce || b.n[1 - i])) { if (s && s !== 'spent' && tl < EARLY && tl > -LATE && b.n[i] === 1) this.humanHit(i, s, tl); else if (s === 'spent' && tl > EARLY && tl < .8) { this.show('Wait for the ring…', .6, '#ffc8a0', duo ? i : -1); noise(.1, { f: 800, vol: .1 }); } else if (tl < -.07 && !h.st && b.n[i] === 1 && Math.abs(h.yaw) < 50 && Math.abs(h.pitch) < 60 && h.w < ON * .8) this.block(i); }
      h.pose(dt, mine, i ? -1 : 1); }
    this.scene_(dt, t);
  },
  serve(dt, t) {
    const b = this.b, i = this.srv, s = i ? -1 : 1; ribbon.reset(); if (this.human(i)) { const h = hands[i], ph = (this.t % 1.25) / 1.25; b.p.set((h.bx + .3) * s, T.top + .2 + Math.sin(ph * Math.PI) * .26, 1.62 * s); h.reach.lerp(_p3.set(0, .02, .02), 1 - Math.exp(-dt * 8)); if (h.finger && inp.touch && this.t > 6) this.t = .5; return; }
    const o = this.toy[1]; b.p.set(o.x + .16, T.top + .3 + Math.max(0, Math.sin((this.t / this.aiServe) * Math.PI)) * .22, -1.72); if (this.t > this.aiServe) { const f = this.foe; b.spin = 0; this.state = 'rally'; o.swing = -1.4; o.sqv = 2; this.strike(1, rand(-1, 1) * f.wide * .7, -rand(.7, 1.1), .7, Math.random() < f.spin ? pick([.5, -.5]) : 0, 'serve'); pok(.2, -1); }
  },
  step() {
    const b = this.b, r = 1 - b.last, e = advance(b, STEP);
    if (e === 'net') { b.p.z = b.last ? -.03 : .03; b.v.z *= -.12; b.v.x *= .3; tone(260, .1, { type: 'triangle', vol: .2 }); b.fall = 1; this.point(r, 'Net'); return; }
    if (e === 'table') {
      tick(); const m = dents[dentI++ % 4]; m.position.set(b.p.x, T.top + .003, b.p.z); m.t = 1; const side = b.p.z > 0 ? 0 : 1; b.n[side]++; if (this.smashed && side === r) { rings.spawn(b.p, { color: 0xff9a4a, r: .4, d: .3, flat: true }); }
      if (side === b.last) { if (!this.serveBounce || b.n[side] > 1) { b.fall = 1; this.point(r, 'Net'); return; } } else { if (this.mode === 'rush' && r === 1) { this.score_(); return; } if (b.n[side] >= 2) { b.fall = 1; this.point(b.last, 'Point!'); return; } }
    }
    if (this.foe && r === 1 && this.hit && this.hit.t <= 0 && !this.missed && b.n[1] === 1) { if (this.foeHit()) return; this.missed = true; }
    if (b.p.y < .5 || Math.abs(b.p.z) > 3.6 || Math.abs(b.p.x) > 3) { b.fall = 1; this.point(b.n[r] ? b.last : r, b.n[r] ? (this.smashed ? 'Unstoppable!' : 'Point!') : 'Out'); if (b.n[r] && !b.last && !this.serveBounce && this.rally <= 1) this.msg = 'Ace!'; }
  },
  loose(dt) { const b = this.b; b.v.y -= G * dt; b.p.addScaledVector(b.v, dt); const tb = Math.abs(b.p.x) < T.hw && Math.abs(b.p.z) < T.hl && b.p.y > T.top - .1, f = tb ? T.top + R : FLOOR; if (b.p.y < f) { b.p.y = f; if (b.v.y < -.5) tick(); b.v.y *= -.7; b.v.x *= .9; b.v.z *= .9; } },
  // Target Rush
  score_() { const b = this.b; let g = null; for (const q of targets) if (q.visible && hyp(b.p.x - q.position.x, b.p.z - q.position.z) < q.r + .035) g = q; this.shots++; if (g) { const d = hyp(b.p.x - g.position.x, b.p.z - g.position.z), bull = d < g.r * .4; this.combo++; const m = Math.min(5, 1 + Math.floor(this.combo / 3)), p = g.v * m * (bull ? 2 : 1); this.pts += p; const s = this.scr(b.p, camera); pop(s.x, s.y - 30, (bull ? 'Bullseye! ' : '') + '+' + p, bull ? '#ffe27a' : '#fff', 40); tone(660 * Math.pow(1.122, Math.min(9, this.combo)), .2, { vol: .22, type: 'triangle' }); tone(990 * Math.pow(1.122, Math.min(9, this.combo)), .3, { vol: .14, delay: .06 }); rings.spawn(b.p, { color: 0xffd84a, r: g.r * 2.2, d: .35, flat: true }); sparks.spawn(b.p, 22, ['#ffd84a', '#ff6a8a', '#ffffff'], 2.4, .018, -4, .5); this.toy[1].feel(1, .5); birds.cheer(.4); this.place(g, targets.indexOf(g)); buzz(40); } else this.combo = 0; b.fall = 1; this.b.live = false; this.hit = this.land = null; this.state = 'feed'; this.t = .1; },
  rushEnd() { const best = this.pts > store.get('pongT'); if (best) store.set('pongT', this.pts); this.state = 'over'; this.t = 0; this.b.live = false; sfx.cheer(); this.over = { title: this.pts > 1200 ? 'Sharpshooter!' : this.pts > 500 ? 'Great aim!' : 'Time’s up', lines: [this.pts.toLocaleString() + ' points', 'Best ' + Math.max(this.pts, store.get('pongT')).toLocaleString()], best, next: ['rush'], col: '#e8603a' }; },
  // ---- select ----
  chips() { const { W, H } = view, w = Math.min(W * .3, H * .62), h = H * .088, g = W * .02, duo = players[1].active, n = duo ? 2 : 1, x0 = W / 2 - (n * w + (n - 1) * g) / 2; return Array.from({ length: n }, (_, i) => ({ x: x0 + i * (w + g), y: H * .885, w, h })); },
  pick() { let v = -1; const { W, H } = view; FOES.forEach((f, i) => { const a = this.scr(toys[f.id].g.position, camera), w = W * .1; if (Math.abs(inp.x - a.x) < w && inp.y > H * .24 && inp.y < H * .85) v = i; }); this.chips().forEach((c, i) => { if (inp.x > c.x && inp.x < c.x + c.w && inp.y > c.y - 8) v = 4 + i; }); if (v !== this.hover) { if (v >= 0) { sfx.blip(); buzz(8); if (v < 4) toys[FOES[v].id].sqv = 3; } this.hover = v; } },
  scr(p, cam, y = 0) { _p4.copy(p); _p4.y += y; _p4.project(cam); return { x: (_p4.x + 1) / 2 * view.W, y: (1 - _p4.y) / 2 * view.H }; },
  idle(dt, t) { this.t += dt; rings.update(dt); birds.update(dt, t, 0); this.scene_(dt, t); },
  // ---- everything you see ----
  scene_(dt, t) {
    const b = this.b, sel = this.state === 'select', live = !sel && this.state !== 'count' && this.state !== 'over' && (b.live || b.fall || this.state === 'serve'); if (b.live) b.fall = 0;
    ballM.visible = live && !(this.mode === 'rush' && this.state === 'feed'); if (live) { ballM.position.copy(b.p); ballM.rotation.x += dt * (20 + b.spin * 40); if (b.live) ribbon.push(b.p); } const sp = b.v.length(), fast = b.live ? clamp((sp - 2.5) / 4, .25, 1) : 0; ribbon.m.uniforms.o.value = lerp(ribbon.m.uniforms.o.value, fast * .85, .3); ribbon.m.uniforms.c.value.set(this.smashed && b.last === 0 && b.live ? 0xff7a2a : b.spin > .15 ? 0xff9a3a : b.spin < -.15 ? 0x4ab8ff : this.heat >= 3 && b.last === 0 ? 0xffd84a : 0xfff0dc); if (!b.live && this.state !== 'rally') this.smashed = false;
    const over = Math.abs(b.p.x) < T.hw && Math.abs(b.p.z) < T.hl; shadow.visible = ballM.visible; if (live) { shadow.position.set(b.p.x, over && b.p.y > T.top ? T.top + .0025 : .004, b.p.z); shadow.scale.setScalar(1 + (b.p.y - T.top) * .9); shadow.material.opacity = clamp(.72 - (b.p.y - T.top) * .6, .2, .7); }
    // landing ring: where the ball will bounce on a person's side
    const L = this.land, show = b.live && L && L.t > 0 && this.human(1 - b.last); landR.material.opacity = show ? clamp((.8 - L.t) * 3, .1, .75) : 0; if (show) { landR.position.set(L.x, T.top + .0035, L.z); landR.scale.setScalar(.035 + Math.max(0, L.t) * .13); }
    for (const i of [0, 1]) { const C = cues[i], h = hands[i], on = this.human(i) && this.state === 'rally' && b.live && b.last !== i && this.hit && this.hit.t > -LATE && this.hit.t < .7 && !(h.st && h.st.used), sp_ = spots[i]; if (!on) { C.out.material.opacity = C.in_.material.opacity = 0; } else { const e = this.hit.t + LAG, good = Math.abs(e) < .07, q = (i ? cam2 : camera).quaternion; for (const m of [C.out, C.in_]) { m.position.copy(this.hit.p); m.quaternion.copy(q); m.material.color.set(good ? 0x7ef0a4 : e < 0 ? 0xffa070 : 0xffffff); } C.in_.scale.setScalar(.082); C.out.scale.setScalar(.082 + Math.max(0, e) * .62); C.out.material.opacity = clamp((.7 - this.hit.t) * 4, 0, .95); C.in_.material.opacity = good ? 1 : .45; }
      const aim = this.human(i) && !sel && (this.state === 'serve' && this.srv === i || on) && !h.finger; sp_.material.opacity = lerp(sp_.material.opacity, aim ? .5 : 0, .2); if (aim) { const s = i ? -1 : 1, dead = Math.sign(h.yaw) * Math.max(0, Math.abs(h.yaw) - 3); sp_.position.set(clamp(dead / 31, -1, 1) * .62 * s, T.top + .003, -.98 * s); } }
    targets.forEach((g, i) => { if (!g.visible) return; g.pop = Math.min(1, (g.pop || 0) + dt * 5); g.scale.setScalar(g.r * (1 - Math.pow(1 - g.pop, 3)) * (1 + Math.sin(t * 4 + i * 2) * .035)); });
    // characters
    const V0 = _p1; FOES.forEach((f, i) => { const o = toys[f.id]; if (sel) { const hv = this.hover === i; o.pad.visible = true; o.update(dt, t, { gaze: V0.set(hv ? 0 : (inp.x / view.W - .5) * 3, 1.4, 4) }); o.g.position.z = lerp(o.g.position.z, hv ? -2.15 : -2.5 + Math.abs(i - 1.5) * .12, .15); if (hv && !(o.moodT > 0)) o.feel(1, .5); return; }
      if (o.watch) { o.update(dt, t, { gaze: V0.copy(b.p) }); return; } const k = o === this.toy[0] ? 0 : 1, s = k ? 1 : -1, hm = this.mode === 'duo', h = hands[k]; if (hm) { const nx = k ? -h.bx : h.bx; o.vx = (nx - o.x) / Math.max(dt, .001) * (k ? 1 : -1); o.x = nx; o.vx = clamp(o.vx, -4, 4); } o.g.position.set(o.x, 0, k ? -2.05 : 2.05);
      let hold = null, face = 0; const inc = this.hit && b.live && b.last !== k; if (inc || this.state === 'serve' && this.srv === k) { const u = this.state === 'serve' ? .8 : clamp(1 - (this.hit.t - .06) / .34, 0, 1), px = (this.state === 'serve' ? b.p.x : this.hit.p.x), py = this.state === 'serve' ? T.top + .3 : this.hit.p.y; const lx = (px - o.x) * s; face = lerp(-.45, .1, u); if (!this.missed) hold = _p2.set(clamp(lerp(-.62, lx, u * u), -.95, .6), lerp(.95, py - .1, u), lerp(.12, .5, u * u)); } if (hm) { hold = _p2.set(clamp((h.p.x * (k ? -1 : 1) - o.x) * s, -.9, .7), h.p.y - .1, .42); }
      o.update(dt, t, { hold, face: face + o.swing * -.25, gaze: V0.set(b.p.x * s, b.p.y, 1.6 + b.p.z * s) }); });
    // cameras
    const h = hands[0], k = 1 - Math.exp(-dt * 3.4); if (sel) { camera.fov = 38; camera.position.set(Math.sin(t * .3) * .12, 1.3, 2.75); camera.lookAt(0, 1.12, -2.5); tableM.visible = net.visible = false; } else { tableM.visible = net.visible = true; const duo = this.mode === 'duo', intro = this.state === 'count' ? 1 - Math.min(1, this.t / 1.8) : 0, e = intro * intro * (3 - 2 * intro); this.camX = lerp(this.camX, h.bx * .5 + .05, k); this.sm = lerp(this.sm || 0, this.smashed && b.live && !b.last ? 1 : 0, k); camera.fov = duo ? 62 : 47 - this.sm * 4; camera.position.set(this.camX + e * 1.9, 1.6 + h.by * .25 + e * .5 - this.sm * .08, 2.92 - e * 2.1 - this.sm * .3); camera.lookAt(this.camX * .45 + e * -.3, .8 + e * .35, -.9 - e * 1.2); if (duo) { const q = hands[1]; this.camX2 = lerp(this.camX2 || 0, q.bx * .5 + .05, k); cam2.position.set(-this.camX2, 1.6 + q.by * .25, -2.92); cam2.lookAt(-this.camX2 * .45, .82, .9); } } if (camera.fov !== this.fov_) { this.fov_ = camera.fov; camera.updateProjectionMatrix(); }
  },
  split() { // two views side by side
    const { W, H } = view, r = renderer, w = W / 2; r.setScissorTest(true); r.autoClear = false; for (const i of [0, 1]) { const c = i ? cam2 : camera; c.aspect = w / H; c.updateProjectionMatrix(); r.setViewport(i * w, 0, w, H); r.setScissor(i * w, 0, w, H); hands[i].g.visible = true; hands[1 - i].g.visible = false; this.toy[i].g.visible = false; this.toy[1 - i].g.visible = true; cues[1 - i].out.visible = cues[1 - i].in_.visible = spots[1 - i].visible = false; cues[i].out.visible = cues[i].in_.visible = spots[i].visible = true; ribbon.draw(c); r.clear(); r.render(scene, c); } this.toy.forEach(o => { o.g.visible = true; }); r.setScissorTest(false); r.autoClear = true; r.setViewport(0, 0, W, H); camera.aspect = W / H; camera.updateProjectionMatrix();
  },
  draw2d(t) {
    const { W, H } = view, duo = this.mode === 'duo';
    if (this.state === 'select') {
      text('Who do you want to play? Point and press A', W / 2, H * .06, H * .036, '#fff', 'center', 700, 6); const L = store.get('pongL');
      FOES.forEach((f, i) => { const a = this.scr(toys[f.id].g.position, camera), on = this.hover === i, w = W * .2, y = H * .735, h = H * .108; ctx.fillStyle = on ? 'rgba(60,26,54,.96)' : 'rgba(26,16,44,.8)'; rrect(a.x - w / 2, y, w, h, 16); ctx.fill(); ctx.lineWidth = on ? 5 : 2.5; ctx.strokeStyle = f.col; rrect(a.x - w / 2, y, w, h, 16); ctx.stroke(); text(f.name, a.x, y + h * .36, H * .036, '#fff', 'center', 800); text(f.tag + (L > i ? ' · beaten' : ''), a.x, y + h * .74, H * .026, L > i ? '#7ef0a4' : f.col, 'center', 700); });
      this.chips().forEach((c, i) => { const on = this.hover === 4 + i; ctx.fillStyle = on ? '#ffd84a' : 'rgba(26,16,44,.85)'; rrect(c.x, c.y, c.w, c.h, c.h / 2); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffd84a'; rrect(c.x, c.y, c.w, c.h, c.h / 2); ctx.stroke(); text(i ? '2 players' : 'Target Rush · 60 s' + (store.get('pongT') ? ' · best ' + store.get('pongT') : ''), c.x + c.w / 2, c.y + c.h * .53, H * .033, on ? '#2a1430' : '#ffe9b0', 'center', 800); });
      if (this.hover >= 0 && this.hover < 4) text(FOES[this.hover].tip, W / 2, H * .115, H * .034, FOES[this.hover].col, 'center', 700, 6); if (!inp.touch) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(inp.x, inp.y, H * .018, 0, 7); ctx.stroke(); ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(inp.x, inp.y, H * .007, 0, 7); ctx.fill(); } return;
    }
    if (this.state === 'over') { results(this.over.title, this.over.lines, this.over.best, this.over.col); return; }
    if (duo) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(W / 2 - 2, 0, 4, H); }
    const bw = H * .66, bh = H * .088, x = (W - bw) / 2, y = H * .022; ctx.fillStyle = 'rgba(26,14,40,.88)'; rrect(x, y, bw, bh, 18); ctx.fill();
    if (this.mode === 'rush') { text(this.pts.toLocaleString(), W / 2, y + bh * .54, H * .06, '#ffe27a'); text(Math.ceil(Math.max(0, this.time)) + ' s', x + bw * .84, y + bh * .54, H * .04, this.time < 10 ? '#ff8a7a' : '#fff'); const m = Math.min(5, 1 + Math.floor(this.combo / 3)); text('x' + m, x + bw * .15, y + bh * .54, H * .04, m > 1 ? '#7ef0a4' : '#cbb8dc'); }
    else { const n = duo ? ['Player 1', 'Player 2'] : ['You', this.foe.name], cs = duo ? PCOLORS : ['#ff9ab0', this.foe.col]; text(n[0], x + bw * .185, y + bh * .54, H * .033, cs[0]); text(n[1], x + bw * .815, y + bh * .54, H * (n[1].length > 9 ? .025 : .033), cs[1]); text(this.score[0] + ' – ' + this.score[1], W / 2, y + bh * .54, H * .056, '#fff'); const s = this.state === 'count' ? 0 : this.srv || 0; ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(x + bw * (s ? .965 : .035), y + bh * .5, H * .008, 0, 7); ctx.fill(); if (this.rally > 3) text('Rally ' + this.rally, W / 2, y + bh + H * .026, H * .03, this.rally > 9 ? '#ffd84a' : '#fff', 'center', 800, 6); else text('First to ' + WIN, W / 2, y + bh + H * .024, H * .025, '#e8d8f0', 'center', 700, 5); }
    const at = v => v < 0 || !duo ? W / 2 : W * (v ? .75 : .25);
    if (this.state === 'serve' && this.human(this.srv) && this.t > .3) text(inp.touch ? 'Swipe to serve' : 'Swing to serve', at(this.srv), H * .94, H * .048, '#fff', 'center', 800, 8);
    if (this.msgT > 0) { const u = 1 - this.msgT / this.msgD, z = 1 + Math.max(0, .22 - u) * 2.2; ctx.globalAlpha = clamp(this.msgT * 5, 0, 1); text(this.msg, at(this.msgV), H * .215, H * .066 * z * (this.msg.length > 14 ? .75 : 1), this.msgC, 'center', 800, 12); ctx.globalAlpha = 1; }
    if (this.state === 'count') { const c = Math.ceil(3 - this.t); for (const v of duo ? [0, 1] : [-1]) { text(c > 0 ? String(c) : 'Go!', at(v), H * .4, H * .2, '#ffd84a', 'center', 800, 14); text(inp.touch ? 'Swipe through the ball as the ring closes' : 'Hold it like a paddle, screen to the TV', at(v), H * .56, H * (duo ? .03 : .042), '#fff', 'center', 800, 8); } }
    else if (this.first && this.shots < 6 && this.state === 'rally' && !duo) text(this.hit && this.b.last === 1 && this.hit.t < .5 ? 'Swing when the ring turns green' : 'The ball goes where your paddle faces', W / 2, H * .945, H * .038, '#fff', 'center', 700, 7);
    if (this.say && this.toy[1]) { const p = this.scr(this.toy[1].g.position, camera, 1.72), s = H * .032; ctx.font = `800 ${s}px 'Baloo 2', system-ui`; const w = ctx.measureText(this.say.s).width + s * 1.5, k = Math.min(1, (this.say.d - this.say.t) * 7, this.say.t * 6), bx = clamp(p.x + H * .1, 8, W - w - 8), by = Math.max(H * .15, p.y - s * .6); ctx.save(); ctx.translate(bx, by); ctx.scale(k, k); ctx.fillStyle = '#fff'; rrect(0, -s, w, s * 2, s * .8); ctx.fill(); ctx.beginPath(); ctx.moveTo(s * .7, s * .8); ctx.lineTo(-s * .4, s * 1.6); ctx.lineTo(s * 1.5, s * .9); ctx.fill(); text(this.say.s, w / 2, s * .06, s, '#2a1430'); ctx.restore(); }
  }
};
glow(Pong, { strength: .3, radius: .45, threshold: .98, vignette: .34, sat: 1.08 });
const post = Pong.render; Pong.render = function () { if (this.mode === 'duo' && this.state !== 'select' && this.toy[0]) { this.split(); return; } cues[1].out.visible = cues[1].in_.visible = spots[1].visible = true; ribbon.draw(camera); post.call(this); };
