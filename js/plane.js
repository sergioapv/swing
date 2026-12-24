// Sky Pilot: the phone, held sideways in both hands, is the yoke. Turn it like a wheel to bank, lean its top away to
// push the nose down or towards you to pull up. Fly the rings, then land: flare gently and touch down on the centreline.
import { THREE, view, ctx, inp, sfx, buzz, go, games, text, rrect, results, pop, Particles, canvasTex, store, clamp, lerp, rand,
  D2R, tone, noise, fx, setRecenterHook, AC, master, audio, getNoise } from './core.js?v=22';
import { glow, reflections, sky, rippleNormals, dot, Rings } from './look.js?v=22';

const V = (x, y, z) => new THREE.Vector3(x, y, z), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const RW = { half: 20, len: 900, y: 12, aim: -150 };       // runway: x = 0, from z = 0 to z = -len, landing towards -z
const GS = 3.6 * D2R;                                       // glide path angle
const glideY = z => RW.y + (z - RW.aim) * Math.tan(GS);

// ---------- island ----------
const hsh = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return lerp(lerp(hsh(i, j), hsh(i + 1, j), f), lerp(hsh(i, j + 1), hsh(i + 1, j + 1), f), g); };
const fbm = (x, y) => vn(x, y) * .5 + vn(x * 2.1 + 5, y * 2.1) * .27 + vn(x * 4.3, y * 4.3 + 9) * .14 + vn(x * 9, y * 9) * .09;
const gau = (x, z, a, b, r) => Math.exp(-((x - a) ** 2 + (z - b) ** 2) / (r * r));
function ground(x, z) {
  const n = fbm(x / 420 + 3, z / 420 + 7), isl = 1 - ss(780, 1380, Math.hypot(x - 300, (z + 520) * .92) + (n - .5) * 380);
  const mt = gau(x, z, 850, -650, 330) * 330 + gau(x, z, 620, -1220, 260) * 210 + gau(x, z, -420, -1330, 200) * 90;
  let h = -26 + isl * (38 + n * 40 + mt * (.45 + n * 1.1));
  h = Math.max(h, -26 + (gau(x, z, -1500, -300, 260) + gau(x, z, -1250, 1300, 180) + gau(x, z, 1700, 900, 300)) * (70 + n * 110));
  // nothing tall in line with the runway, so the approach and the climb-out are clear
  h = lerp(h, Math.min(h, 7 + n * 5), (1 - ss(110, 330, Math.abs(x))) * ss(-1750, -1500, z));
  const d = Math.max(Math.abs(x) - 70, Math.abs(z + 450) - 540, 0);
  return lerp(RW.y - .15, h, ss(0, 170, d));
}

// ---------- scene ----------
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xbcd8ea, 900, 4200);
const camera = new THREE.PerspectiveCamera(62, view.W / view.H, .05, 9000);
const day = sky(scene, { top: 0x1f62b4, mid: 0x74b0e4, low: 0xdcebf4, sunDir: [-.5, .5, -.6], clouds: .46 });
const storm = sky(scene, { top: 0x141c34, mid: 0x3a4468, low: 0xc87a5a, sun: 0xff8a50, sunDir: [-.6, .06, -.8], clouds: .72, cloudCol: 0x59607a, sunSize: 4 });
reflections(scene, { top: 0x5a9ad8, mid: 0xd4e6f0, ground: 0x3a6a4a, lampPower: 3, intensity: .5 });
const hemi = new THREE.HemisphereLight(0xffffff, 0x55703a, 1.1), sun = new THREE.DirectionalLight(0xfff0d0, 2.2); sun.position.set(-500, 600, -300); scene.add(hemi, sun);
{ // terrain with colours by height and slope
  const S = 4600, N = 150, g = new THREE.PlaneGeometry(S, S, N, N); g.rotateX(-Math.PI / 2); g.translate(100, 0, -300);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), C = h => new THREE.Color(h);
  const sand = C(0xe4d29a), gr = C(0x5f9a3c), gr2 = C(0x86b04a), wood = C(0x3a6a2c), rock = C(0x8a8078), snow = C(0xf4f6fa);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = ground(x, z), sl = Math.hypot(ground(x + 12, z) - h, ground(x, z + 12) - h) / 12, n = vn(x / 60, z / 60); p.setY(i, h);
    c.copy(gr).lerp(gr2, n); c.lerp(wood, ss(30, 80, h) * .8); c.lerp(rock, Math.max(ss(.55, .95, sl), ss(170, 230, h))); c.lerp(snow, ss(235, 285, h + n * 30)); c.lerp(sand, 1 - ss(3, 9, h)); c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })));
}
const wn = rippleNormals().clone(); wn.needsUpdate = true; wn.repeat.set(420, 420);
const sea = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000), new THREE.MeshStandardMaterial({ color: 0x15587e, roughness: .2, metalness: .5, normalMap: wn, normalScale: new THREE.Vector2(.35, .35) })); sea.rotation.x = -Math.PI / 2; scene.add(sea);
{ // runway
  const t = canvasTex(256, 4096, (c, w, h) => {
    c.fillStyle = '#3c3f46'; c.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { c.fillStyle = Math.random() < .5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.05)'; c.fillRect(rand(0, w), rand(0, h), 3, 5); }
    const m = h / RW.len; c.fillStyle = '#f2f2ee'; c.fillRect(5, 0, 5, h); c.fillRect(w - 10, 0, 5, h);
    for (let z = 75; z < RW.len - 60; z += 42) c.fillRect(w / 2 - 3, h - z * m - 22 * m, 6, 22 * m);
    for (const end of [0, 1]) for (let i = 0; i < 12; i++) if (i !== 5 && i !== 6) c.fillRect(20 + i * 18.6, end ? 8 * m : h - 34 * m, 10, 26 * m);
    for (const s of [-1, 1]) c.fillRect(w / 2 + s * 48 - 13, h - 175 * m, 26, 45 * m);
    for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(10,10,12,.16)'; c.fillRect(w / 2 + rand(-34, 30), h - rand(120, 260) * m, 6, rand(20, 60) * m); }
    c.save(); c.translate(w / 2, h - 52 * m); c.scale(1, 3.4); c.fillStyle = '#f2f2ee'; c.font = '800 62px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('36', 0, 0); c.restore();
  }); t.anisotropy = 16;
  const r = new THREE.Mesh(new THREE.PlaneGeometry(RW.half * 2, RW.len), new THREE.MeshLambertMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); r.rotation.x = -Math.PI / 2; r.position.set(0, RW.y + .05, -RW.len / 2); scene.add(r);
}
const pts = (list, color, size) => { const p = new THREE.Points(new THREE.BufferGeometry().setFromPoints(list), new THREE.PointsMaterial({ map: dot(), color, size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(p); return p; };
const edge = [], app = [];
for (let z = 0; z >= -RW.len; z -= 45) edge.push(V(-RW.half - 1, RW.y + .6, z), V(RW.half + 1, RW.y + .6, z));
for (let z = 40; z <= 330; z += 35) for (const x of z % 105 === 5 ? [-8, -4, 0, 4, 8] : [0]) app.push(V(x, Math.max(RW.y + 1, ground(x, z) + 3), z));
const edgeL = pts(edge, 0xfff0c0, 3), appL = pts(app, 0xffffff, 3.4), thrL = pts(Array.from({ length: 13 }, (_, i) => V(-18 + i * 3, RW.y + .6, 3)), 0x5aff8a, 3);
const papi = Array.from({ length: 4 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), new THREE.MeshBasicMaterial()); m.position.set(-46 + i * 6, RW.y + 1.6, RW.aim); scene.add(m); return m; });
{ // woods, village, tower, hangars
  const o = new THREE.Object3D(), c = new THREE.Color(), T = [], Hs = [];
  for (let i = 0; i < 9000 && T.length < 900; i++) { const x = rand(-900, 1500), z = rand(-1700, 600), h = ground(x, z); if (h < 13 || h > 175 || (Math.abs(x) < 110 && z > -1150 && z < 420) || vn(x / 170, z / 170) < .45) continue; T.push([x, h, z]); }
  const tr = new THREE.InstancedMesh(new THREE.ConeGeometry(5, 17, 6), new THREE.MeshLambertMaterial({ flatShading: true }), T.length);
  T.forEach(([x, h, z], i) => { const s = rand(.7, 1.5); o.position.set(x, h + 7 * s, z); o.scale.setScalar(s); o.rotation.set(0, rand(0, 6), 0); o.updateMatrix(); tr.setMatrixAt(i, o.matrix); tr.setColorAt(i, c.setHSL(rand(.25, .36), .45, rand(.18, .3))); }); tr.frustumCulled = false; scene.add(tr);
  for (let i = 0; i < 900 && Hs.length < 60; i++) { const x = rand(-420, -140), z = rand(-700, 60), h = ground(x, z); if (h > 8 && h < 40) Hs.push([x, h, z]); }
  const wl = new THREE.InstancedMesh(new THREE.BoxGeometry(10, 7, 12), new THREE.MeshLambertMaterial(), Hs.length), rf = new THREE.InstancedMesh(new THREE.ConeGeometry(9.5, 5, 4), new THREE.MeshLambertMaterial({ flatShading: true }), Hs.length);
  Hs.forEach(([x, h, z], i) => { const a = rand(0, 3); o.scale.setScalar(1); o.rotation.set(0, a, 0); o.position.set(x, h + 3, z); o.updateMatrix(); wl.setMatrixAt(i, o.matrix); wl.setColorAt(i, c.setHSL(.1, rand(.1, .4), rand(.75, .92))); o.rotation.y = a + Math.PI / 4; o.position.y = h + 9; o.updateMatrix(); rf.setMatrixAt(i, o.matrix); rf.setColorAt(i, c.setHSL(.03, .6, rand(.32, .45))); }); scene.add(wl, rf);
  const box = (w, h, d, x, z, col) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: col })); m.position.set(x, RW.y + h / 2, z); scene.add(m); return m; };
  box(8, 26, 8, 68, -420, 0xe8e4da); box(13, 6, 13, 68, -420, 0x3a5a78).position.y = RW.y + 29; box(14, 1.5, 14, 68, -420, 0xd8483a).position.y = RW.y + 33;
  for (const z of [-520, -580]) { box(34, 12, 40, 80, z, 0xb8c4cc); box(36, 2, 42, 80, z, 0x4a7a9a).position.y = RW.y + 13; }
  // cloud puffs to fly past
  const cp = []; for (let i = 0; i < 70; i++) { const x = rand(-2200, 2200), y = rand(230, 420), z = rand(-2400, 2600); for (let k = 0; k < 7; k++) cp.push(V(x + rand(-90, 90), y + rand(-16, 22), z + rand(-60, 60))); }
  const cl = pts(cp, 0xffffff, 130); cl.material.blending = THREE.NormalBlending; cl.material.opacity = .32;
}
const RN = 14, rings = Array.from({ length: RN }, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(24, 1.6, 10, 48), new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true })); m.visible = false; scene.add(m); return m; });
const shock = new Rings(scene, 4), fire = new Particles(scene, 300, true), smoke = new Particles(scene, 200, false);
// rain streaks around the camera
const RAIN = 260, rainG = new THREE.BufferGeometry(), rainP = Array.from({ length: RAIN }, () => V(rand(-8, 8), rand(-6, 6), rand(-14, -1)));
rainG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RAIN * 6), 3)); const rain = new THREE.LineSegments(rainG, new THREE.LineBasicMaterial({ color: 0xb8c8e8, transparent: true, opacity: .35 })); rain.frustumCulled = false;

// ---------- aircraft (seen in the outside view) ----------
const craft = new THREE.Group(); scene.add(craft);
let prop;
{
  const w = new THREE.MeshPhysicalMaterial({ color: 0xf6f4ee, roughness: .3, clearcoat: .8 }), r = new THREE.MeshPhysicalMaterial({ color: 0xe03a2a, roughness: .3, clearcoat: .8 }), gl = new THREE.MeshPhysicalMaterial({ color: 0x1a3a5a, roughness: .05, metalness: .4 }), dk = new THREE.MeshStandardMaterial({ color: 0x22242a, roughness: .6 });
  const add = (g, m, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.x = rx; craft.add(o); return o; };
  const S = new THREE.SphereGeometry(1, 24, 18), B = new THREE.BoxGeometry(1, 1, 1);
  add(S, w, 0, 0, 0, .72, .8, 3.6); add(S, r, 0, -.12, -.2, .74, .62, 3.4); add(S, gl, 0, .55, -.5, .56, .62, 1.3);
  add(B, w, 0, .1, -.4, 11, .13, 1.5); for (const s of [-1, 1]) { add(B, r, s * 5.6, .16, -.4, .5, .18, 1.5); add(B, dk, s * 1.1, -.85, -.1, .1, .8, .1); add(S, dk, s * 1.1, -1.25, -.1, .12, .32, .32); }
  add(B, w, 0, .2, 3.1, 3.8, .09, .9); add(B, r, 0, .95, 3.15, .1, 1.5, 1.0, -.25); add(S, dk, 0, -1.2, -2.4, .1, .26, .26); add(S, r, 0, 0, -3.5, .26, .26, .4);
  prop = add(new THREE.CircleGeometry(1.35, 32), new THREE.MeshBasicMaterial({ color: 0xdddddd, transparent: true, opacity: .25, side: THREE.DoubleSide, depthWrite: false }), 0, 0, -3.75);
}
// ---------- cockpit (moves with the camera) ----------
const pit = new THREE.Group(); scene.add(camera); camera.add(pit, rain);
const yoke = new THREE.Group(), yokeBase = V(0, -.355, -.74);
{
  const dk = new THREE.MeshStandardMaterial({ color: 0x4c5260, roughness: .7 }), tr = new THREE.MeshStandardMaterial({ color: 0x6a4a34, roughness: .5 }), mt = new THREE.MeshStandardMaterial({ color: 0x9aa0aa, metalness: .9, roughness: .3 }), blk = new THREE.MeshStandardMaterial({ color: 0x262a32, roughness: .4 });
  const add = (p, g, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); p.add(o); return o; };
  const cowl = new THREE.CylinderGeometry(1.5, 1.5, .5, 48, 1, false, -.75, 1.5);
  add(pit, new THREE.BoxGeometry(2.6, .5, .05), dk, 0, -.6, -.9, -.12); add(pit, new THREE.BoxGeometry(2.6, .05, .34), blk, 0, -.335, -.98); add(pit, new THREE.BoxGeometry(2.6, .025, .03), tr, 0, -.375, -.86);
  for (const s of [-1, 1]) add(pit, new THREE.BoxGeometry(.05, 1.5, .05), dk, s * .98, .1, -.98, .25, 0, s * -.32);
  add(pit, new THREE.BoxGeometry(2.6, .1, .1), dk, 0, .66, -.8);
  // the yoke: column, hub, two horns
  add(yoke, new THREE.CylinderGeometry(.018, .018, .7, 12), mt, 0, 0, -.35, Math.PI / 2); add(yoke, new THREE.BoxGeometry(.13, .075, .04), blk, 0, 0, 0); add(yoke, new THREE.BoxGeometry(.05, .02, .045), new THREE.MeshStandardMaterial({ color: 0xffd84a }), 0, .005, 0);
  for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([V(s * .05, 0, 0), V(s * .13, -.005, 0), V(s * .185, .03, 0), V(s * .19, .12, .012)]); add(yoke, new THREE.TubeGeometry(c, 20, .019, 12), blk, 0, 0, 0); add(yoke, new THREE.CapsuleGeometry(.024, .075, 6, 12), tr, s * .189, .085, .008, 0, 0, s * .06); }
  pit.add(yoke);
}

// ---------- missions ----------
const MISSIONS = [
  { name: 'First Landing', sub: 'You’re lined up. Follow the rings down.', col: '#7ef0a4', start: [0, glideY(2300), 2300], h: 0, V: 36, thr: .3, rings: [1900, 1450, 1000, 600, 260].map(z => [0, glideY(z), z]) },
  { name: 'Island Tour', sub: 'Take off, fly around the island, land.', col: '#ffd84a', start: [0, RW.y, -25], h: 0, V: 0, thr: 0, takeoff: true,
    rings: [[0, 62, -1230], [-330, 115, -1800], [-900, 150, -1750], [-1230, 165, -1050], [-1180, 165, -150], [-1050, 160, 750], [-640, 155, 1500], [-90, glideY(1950), 1950], [0, glideY(1300), 1300], [0, glideY(650), 650]] },
  { name: 'Storm Landing', sub: 'Dusk, rain, gusts and a strong crosswind.', col: '#ff8a5a', start: [-260, glideY(2500) + 20, 2500], h: 4 * D2R, V: 37, thr: .34, wind: 6.5, storm: true, rings: [1900, 1300, 750, 320].map(z => [0, glideY(z), z]) }
];

// ---------- engine sound ----------
let eng = null;
function engineOn() {
  if (!AC || !master || AC.state !== 'running' || eng) return;
  const g = AC.createGain(), f = AC.createBiquadFilter(), o = [1, 1.01, .5].map(k => { const x = AC.createOscillator(); x.type = 'sawtooth'; x.frequency.value = 60 * k; x.k = k; x.connect(f); x.start(); return x; });
  const n = AC.createBufferSource(), nf = AC.createBiquadFilter(), ng = AC.createGain(); n.buffer = getNoise(); n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 500; nf.Q.value = .5; ng.gain.value = 0; n.connect(nf).connect(ng).connect(master); n.start();
  f.type = 'lowpass'; f.frequency.value = 300; g.gain.value = 0; f.connect(g).connect(master); eng = { g, f, o, n, nf, ng };
}
function engineSet(thr, spd) { if (!eng) return; const t = AC.currentTime; eng.g.gain.setTargetAtTime(.05 + thr * .09, t, .1); eng.f.frequency.setTargetAtTime(240 + thr * 700, t, .1); eng.o.forEach(x => x.frequency.setTargetAtTime((52 + thr * 46) * x.k, t, .12)); eng.ng.gain.setTargetAtTime(clamp(spd / 60, 0, 1) * .1, t, .2); eng.nf.frequency.setTargetAtTime(300 + spd * 14, t, .2); }
function engineOff() { if (!eng) return; const e = eng; eng = null; try { e.g.gain.setTargetAtTime(0, AC.currentTime, .1); e.ng.gain.setTargetAtTime(0, AC.currentTime, .1); setTimeout(() => { e.o.forEach(x => x.stop()); e.n.stop(); }, 600); } catch (_) {} }
function say(s) { try { if (AC && AC.state === 'running' && window.speechSynthesis) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(s); u.lang = 'en-US'; u.rate = 1.25; u.pitch = .7; speechSynthesis.speak(u); } } catch (_) {} }

// ---------- yoke from the phone's orientation (gravity only, so there's nothing to drift) ----------
const _n = V(0, 0, 0), _y = V(0, 0, 0), _r = V(0, 0, 0), _u = V(0, 0, 0), UP = V(0, 1, 0);
function readYoke(q) {
  _n.set(0, 1, 0).applyQuaternion(q);                 // out of the screen
  _y.set(0, 0, -1).applyQuaternion(q);                // the phone's long axis
  _r.crossVectors(UP, _n); if (_r.lengthSq() < .015) return null; _r.normalize(); _u.crossVectors(_n, _r);
  let s = _y.dot(_r), c = _y.dot(_u); if (s < 0) { s = -s; c = -c; }          // works whichever way round you hold it
  const left = _y.dot(_r) < 0;
  return { roll: -Math.atan2(c, s) * 1, tilt: Math.asin(clamp(_n.y, -1, 1)), left };
}

export const Plane = {
  id: 'plane', scene, camera, pad: 'yoke',
  howto: {
    title: 'Sky Pilot', color: '#5fb8ff', pose: 'yoke',
    phone: 'Hold sideways with both hands, like a yoke. Power = faster, Slow = slower / brakes.',
    lines: [
      'Hold the phone sideways with both hands, screen facing you, like a yoke.',
      'Turn it like a steering wheel to bank left and right.',
      'Push: lean the top away and the nose goes down. Pull: top towards you and you climb.',
      'Power speeds up. Slow slows down, and brakes on the ground.',
      'Landing: come in slow, then pull back gently just above the runway.'
    ]
  },
  enter() {
    this.state = 'select'; this.sel = 1; this.view = 0; this.yr = this.yp = 0; this.t = 0; this.demo = 0; this.trail = 0;
    setRecenterHook(() => this.capture()); this.P = V(-500, 220, 1500); this.load(MISSIONS[0], true);
  },
  begin() { audio(); this.capture(); },
  exit() { setRecenterHook(null); engineOff(); rain.visible = false; },
  capture() { const y = readYoke(inp.qRaw); this.tilt0 = y ? y.tilt : .7; },
  load(m, preview) {
    Object.assign(this, { m, P: V(...m.start), h: m.h, th: 0, ph: 0, V: m.V, thr: m.thr, vy: 0, on: !!m.takeoff, ri: 0, ringsHit: 0, called: {}, td: null, over: null, crashT: 0, bounce: 0, wasAir: !m.takeoff, stall: false, tip: '', roll: 0 });
    if (m.takeoff) this.P.y = RW.y + 1.5; else this.vy = -this.V * Math.tan(GS);
    rings.forEach((r, i) => { const p = m.rings[i]; r.visible = !!p && !preview; if (!p) return; r.position.set(...p); const nx = V(...(m.rings[i + 1] || [0, RW.y, RW.aim])), pv = V(...(m.rings[i - 1] || m.start)); r.lookAt(nx.sub(pv).normalize().multiplyScalar(50).add(r.position)); });
    const st = !!m.storm; day.visible = !st; storm.visible = st; scene.fog.color.set(st ? 0x59586e : 0xbcd8ea); scene.fog.near = st ? 300 : 900; scene.fog.far = st ? 2900 : 4200; hemi.intensity = st ? .55 : 1.1; sun.intensity = st ? .5 : 2.2; sun.color.set(st ? 0xff9a6a : 0xfff0d0);
    for (const l of [edgeL, appL, thrL]) l.material.opacity = st ? 1 : .55; rain.visible = st; sea.material.color.set(st ? 0x24324a : 0x15587e);
    fire.clear(); smoke.clear();
  },
  start(i) { this.load(MISSIONS[i]); this.mi = i; this.state = 'fly'; this.view = 0; this.capture(); engineOn(); sfx.beep(true); say(MISSIONS[i].takeoff ? 'Cleared for take off' : 'Cleared to land'); },
  press(k) {
    if (k === 'b') { if (this.state === 'fly') { this.state = 'select'; engineOff(); this.load(MISSIONS[0], true); } else go(games.menu); return; }
    if (this.state === 'select' && k === 'a') { this.start(this.sel); return; }
    if (this.state === 'over' && k === 'a' && this.t > .8) { this.start(this.over.next); return; }
    if (k === 'v') this.view = 1 - this.view;
  },
  onKey(k) { if (k === 'v') this.press('v'); },
  readInput(dt) {
    let r, p;
    if (inp.mode === 'mouse') { r = clamp((inp.x / view.W - .5) * 2.2, -1, 1) * .9; p = clamp((inp.y / view.H - .5) * 2.2, -1, 1) * .5; this.pw = inp.a; this.sl = inp.jy < -.3 || inp.c; }
    else { const y = readYoke(inp.q); if (!y) return; r = y.roll; p = this.tilt0 - y.tilt; this.pw = inp.a; this.sl = inp.c; }
    const dz = (v, d) => Math.sign(v) * Math.max(0, Math.abs(v) - d);
    this.rawR = r; this.rawP = p;
    this.yr = clamp(dz(r, .03), -1.1, 1.1); this.yp = clamp(dz(p, .025), -.6, .6);
  },
  update(dt, t) {
    this.t += dt; this.readInput(dt); if (!this.pw && !this.sl) this.held = 0;
    wn.offset.set(t * .004, t * .006); shock.update(dt); fire.update(dt); smoke.update(dt);
    if (this.state === 'select') {
      if (inp.mode === 'mouse') { const i = this.cards().findIndex(c => inp.x > c.x && inp.x < c.x + c.w); if (i >= 0) this.sel = i; }
      else { const s = this.rawR < -.22 ? 0 : this.rawR > .22 ? 2 : Math.abs(this.rawR) < .14 ? 1 : this.sel; if (s !== this.sel) { this.sel = s; sfx.blip(); buzz(12); } }
      this.demo += dt * .05; this.P.set(Math.sin(this.demo) * 1500 + 200, 300, Math.cos(this.demo) * 1700 - 400); camera.position.copy(this.P); camera.lookAt(150, 60, -500); pit.visible = false; craft.visible = false; return;
    }
    if (this.state === 'fly') this.fly(dt, t);
    if (this.state === 'crash') { this.crashT += dt; this.V *= Math.exp(-dt * 3); if (this.crashT < 1.2 && Math.random() < dt * 40) { fire.spawn(this.P, 3, ['#ff8a2a', '#ffd84a', '#ff4a1a'], 9, 1.1, 2, .9); smoke.spawn(this.P, 2, ['#333338', '#55555c'], 6, 1.6, 5, 2); } if (this.crashT > 2.2) this.finish(); }
    engineSet(this.state === 'fly' ? this.thr : 0, this.V); this.pose(dt, t);
  },
  fly(dt, t) {
    const m = this.m, P = this.P; if (!eng) engineOn();
    if (this.pw) this.thr = Math.min(1, this.thr + dt * .45); if (this.sl) this.thr = Math.max(0, this.thr - dt * .6);
    const gust = m.storm ? Math.sin(t * 1.3) * .5 + Math.sin(t * 3.1 + 1) * .3 + Math.sin(t * 7.3) * .2 : 0;
    const agl = P.y - 1.5 - Math.max(this.surf(P.x, P.z), 0); this.agl = agl;
    if (this.on) {                                         // rolling on the wheels
      const onRw = Math.abs(P.x) < RW.half + 1 && P.z < 6 && P.z > -RW.len - 4;
      this.V = Math.max(0, this.V + (this.thr * 9 - .0021 * this.V * this.V - (onRw ? .25 : 2.6) - (this.sl ? 6.5 : 0)) * dt); if (this.V < .05 && this.thr < .05) this.V = 0;
      this.h += this.yr * dt * .32 * clamp(this.V / 9, 0, 1); this.ph = lerp(this.ph, this.yr * .05, 1 - Math.exp(-dt * 6));
      const lift = clamp((this.V - 18) / 9, 0, 1); this.th = lerp(this.th, Math.max(0, this.yp) * .8 * lift, 1 - Math.exp(-dt * 3)); this.vy = 0;
      P.x += Math.sin(this.h) * this.V * dt; P.z -= Math.cos(this.h) * this.V * dt; P.y = Math.max(this.surf(P.x, P.z), 0) + 1.5; this.roll += this.V * dt;
      if (this.V > 4 && Math.random() < dt * this.V * (onRw ? .15 : .8)) buzz(onRw ? 6 : 25);
      if (!onRw && !this.td?.off && this.V > 3) { if (this.td) this.td.off = true; else this.offT = (this.offT || 0) + dt; }
      if (this.surf(P.x, P.z) < 1) { this.crash('Into the water'); return; }
      if (this.th > .055 && this.V > 26 && (!this.td || this.thr > .6)) { this.on = false; this.vy = 1.5; this.td = null; this.wasAir = true; if (m.takeoff && !this.lifted) { this.lifted = true; pop(view.W / 2, view.H * .35, 'Airborne!', '#7ef0a4', 60); sfx.cheer(); } }
      if (this.td && this.V < 2.5) { this.finish(); return; }
    } else {
      this.ph = lerp(this.ph, clamp(this.yr * 1.05, -.95, .95) + gust * .1, 1 - Math.exp(-dt * 3.2));
      const need = .105 * (30 / Math.max(this.V, 12)) ** 2 - .03;                 // nose-up angle for level flight at this speed
      this.stall = this.V < 20.5; if (this.stall && Math.random() < dt * 8) buzz(40);
      const thT = clamp(this.yp * .95 + Math.min(need, .15) - .05 * clamp(1 - this.thr / .26, 0, 1), -.5, .5) - (this.stall ? .28 : 0);
      this.th = lerp(this.th, thT, 1 - Math.exp(-dt * 2.6));
      const gam = this.th - need, bankLoss = (1 - Math.cos(this.ph)) * 3;
      let vyT = this.V * Math.sin(gam) - bankLoss + gust * .8; if (agl < 7 && vyT < 0) vyT *= lerp(.5, 1, agl / 7);      // ground effect cushions you
      this.vy = lerp(this.vy, vyT, 1 - Math.exp(-dt * 3));
      this.V = clamp(this.V + (this.thr * 9 - .0021 * this.V * this.V - 9.8 * this.vy / Math.max(this.V, 12) - (this.sl ? 1.8 : 0)) * dt, 8, 75);
      this.h += 9.8 * Math.tan(this.ph) / Math.max(this.V, 18) * 1.15 * dt;
      P.x += Math.sin(this.h) * this.V * dt + (m.wind || 0) * (1 + gust * .4) * dt * clamp(agl / 25, .25, 1); P.z -= Math.cos(this.h) * this.V * dt; P.y += this.vy * dt;
      this.checkRing(); if (P.y - 1.5 <= Math.max(this.surf(P.x, P.z), 0)) this.touch(); else if (P.y > 700) P.y = 700;
      if (Math.hypot(P.x, P.z) > 4300) { this.h += dt * .8; this.tip = 'Turning you back to the island'; }
      if (this.vy < 0 && Math.abs(P.x) < 60 && P.z < 300) for (const c of [30, 20, 10]) if (agl < c && agl > c - 6 && !this.called[c]) { this.called[c] = 1; say(String({ 30: 'thirty', 20: 'twenty', 10: 'ten' }[c])); if (c === 10) buzz(25); }
    }
    this.advise();
  },
  surf(x, z) { return Math.abs(x) < RW.half + 1 && z < 6 && z > -RW.len - 4 ? RW.y : ground(x, z); },
  checkRing() {
    const r = rings[this.ri]; if (!r || !r.visible || this.ri >= this.m.rings.length) return;
    const n = _n.set(0, 0, 1).applyQuaternion(r.quaternion), d = _y.copy(this.P).sub(r.position), k = d.dot(n);
    if (k < 0) { this.rArm = this.ri; return; }
    if (d.addScaledVector(n, -k).length() < 25 && this.rArm === this.ri && k < 40) { this.ringsHit++; tone(880, .12, { vol: .25 }); tone(1320, .2, { vol: .25, delay: .08 }); buzz(35); pop(view.W / 2, view.H * .32, '+100', '#ffd84a', 54); fx.hit(.3, { stop: 0 }); shock.spawn(r.position, { color: 0xffd84a, r: 48, d: .5, quat: r.quaternion }); }
    else if (this.rArm === this.ri) pop(view.W / 2, view.H * .32, 'Missed ring', '#ffb0a0', 36); else return;
    r.visible = false; this.ri++;
  },
  touch() {
    const P = this.P, g = this.surf(P.x, P.z), vs = -this.vy, bank = Math.abs(this.ph), onRw = g === RW.y && Math.abs(P.x) < RW.half + 1 && P.z < 6 && P.z > -RW.len;
    if (g < .5) return this.crash('Splash!'); if (vs > 6.2) return this.crash('Too hard: pull up gently before touching down'); if (bank > .42) return this.crash('Wing strike: level the wings before touching down'); if (!onRw && (Math.abs(ground(P.x + 8, P.z) - ground(P.x - 8, P.z)) > 4 || g > 60)) return this.crash('Into the hillside'); if (this.th < -.12) return this.crash('Nose first: pull up before touching down');
    P.y = g + 1.5;
    const q = vs < 1 ? ['Butter!', '#7ef0a4'] : vs < 2 ? ['Smooth', '#7ef0a4'] : vs < 3.4 ? ['Firm', '#ffd84a'] : ['Hard bounce', '#ff9a6a'];
    if (!this.td) this.td = { vs, x: Math.abs(P.x), z: P.z, on: onRw, spd: this.V, bounces: 0 }; else { this.td.vs = Math.max(this.td.vs, vs); this.td.bounces++; }
    fx.hit(clamp(vs / 3, .2, 1.3), { dir: [0, -1], stop: 0 }); buzz(40 + vs * 50); noise(.35, { f: 2600, q: 2, vol: .4 }); noise(.2, { f: 200, vol: .6 }); for (const s of [-1, 1]) smoke.spawn(V(P.x + s * 1.1, g + .2, P.z), 8, ['#d8d8dc', '#a8a8b0'], 2.5, .35, .5, .9);
    pop(view.W / 2, view.H * .34, onRw ? q[0] : 'Off the runway', onRw ? q[1] : '#ff9a6a', 64);
    if (vs > 3.4 && this.td.bounces < 2) this.vy = vs * .45; else { this.on = true; this.vy = 0; if (vs < 1.2 && onRw) sfx.cheer(); }
  },
  crash(why) { if (this.state !== 'fly') return; this.state = 'crash'; this.why = why; this.crashT = 0; this.view = 1; engineOff(); sfx.boom(); buzz(500); fx.hit(1.6, { stop: .12 }); if (why === 'Splash!' || why === 'Into the water') smoke.spawn(this.P, 60, ['#dff0fa', '#ffffff'], 14, .8, -12, 1.6); else fire.spawn(this.P, 60, ['#ff8a2a', '#ffd84a', '#ff4a1a', '#ffffff'], 16, 1.3, -3, 1.4); },
  finish() {
    const T = this.td, r = this.ringsHit * 100; let s = r, lines = [], title, ok = false;
    if (this.state === 'crash') { title = 'Crashed'; lines = [s + ' points', this.why, this.ringsHit + ' of ' + this.m.rings.length + ' rings']; }
    else {
      const soft = Math.round(clamp(1 - (T.vs - .6) / 4.5, 0, 1) * 500), cen = T.on ? Math.round(clamp(1 - T.x / 16, 0, 1) * 300) : 0, zone = T.on ? Math.round(clamp(1 - Math.max(0, Math.abs(T.z - RW.aim) - 40) / 300, 0, 1) * 200) : 0;
      s += (T.on ? 500 : 100) + soft + cen + zone - T.bounces * 60 - (T.off ? 150 : 0) + (this.m.storm ? 400 : 0); s = Math.max(0, s); ok = T.on;
      title = !T.on ? 'Down, but off the runway' : soft + cen + zone > 850 ? 'Perfect landing!' : soft + cen + zone > 600 ? 'Great landing' : 'You made it';
      lines = [s.toLocaleString() + ' points', 'Touchdown ' + T.vs.toFixed(1) + ' m/s · ' + Math.round(T.x) + ' m off centre', this.ringsHit + ' of ' + this.m.rings.length + ' rings' + (ok && this.mi < 2 ? ' · next: ' + MISSIONS[this.mi + 1].name : '')]; ok && sfx.cheer();
    }
    const best = s > store.get('plane'); if (best) store.set('plane', s); this.state = 'over'; this.t = 0; engineOff(); this.over = { title, lines, best, next: ok ? Math.min(2, this.mi + 1) : this.mi };
  },
  // one short instruction at a time
  advise() {
    const P = this.P, d = P.z - RW.aim, near = Math.abs(P.x) < 320 && P.z > -100 && P.z < 2400 && Math.cos(this.h) > .7 && !this.on, off = P.y - glideY(P.z);
    this.final = near; papi.forEach((m, i) => { const a = Math.atan2(P.y - RW.y, Math.max(1, d)) / D2R; m.material.color.set(a > [4.5, 3.9, 3.3, 2.7][3 - i] ? 0xffffff : 0xff2a1a); });
    let s = '';
    if (this.on && !this.td) s = this.V < 26 ? 'Hold Power to speed up' : 'Now pull back gently to lift off';
    else if (this.td && this.on) s = this.V > 3 ? 'Hold Slow to brake' : '';
    else if (this.stall) s = 'Too slow! Push down and add Power';
    else if (near && this.agl < 14 && P.z < 60) s = this.agl < 7 ? 'Pull back gently…' : 'Get ready to pull';
    else if (near && this.V > 41 && P.z < 1500) s = 'Too fast: hold Slow';
    else if (near && this.V < 26) s = 'A little more Power';
    else if (near && off < -14) s = 'Too low: pull up a bit'; else if (near && off > 28) s = 'Too high: push down a bit';
    else if (P.z < -100 && !this.on && this.ri >= this.m.rings.length && Math.cos(this.h) > .7) s = 'Past the runway: turn around and try again';
    this.tip = s;
  },
  pose(dt, t) {
    const q = craft.quaternion.setFromEuler(new THREE.Euler(this.th, -this.h, -this.ph, 'YXZ')); craft.position.copy(this.P); prop.rotation.z += dt * 40;
    // the yoke in the cockpit mirrors your hands
    yoke.position.copy(yokeBase); yoke.position.z += clamp(this.rawP || 0, -.6, .6) * .26; yoke.rotation.z = -(this.rawR || 0);
    if (this.view === 0) {
      craft.visible = false; pit.visible = true; camera.position.copy(this.P).add(_u.set(0, .75, -.2).applyQuaternion(q)); camera.quaternion.copy(q);
      const v = this.on ? this.V * .0002 : .0012 * (this.stall ? 6 : 1); camera.position.x += Math.sin(t * 61) * v * 2; camera.position.y += Math.sin(t * 73) * v * 3; this.camP = null;
    } else {
      craft.visible = this.state !== 'crash' || this.crashT < .1; pit.visible = false;
      const want = this.P.clone().add(V(Math.sin(this.h) * -15, 4.6 - this.th * 6, Math.cos(this.h) * 15)); want.y = Math.max(want.y, Math.max(0, ground(want.x, want.z)) + 2.5);
      this.camP = this.camP ? this.camP.lerp(want, 1 - Math.exp(-dt * 6)) : want; camera.position.copy(this.camP); camera.lookAt(this.P.x + Math.sin(this.h) * 12, this.P.y + 1, this.P.z - Math.cos(this.h) * 12); camera.rotateZ(-this.ph * .25);
    }
    rings.forEach((r, i) => { if (r.visible) { r.material.color.set(i === this.ri ? 0xffd84a : 0x8ad0ff); r.material.opacity = i === this.ri ? .95 : .4; r.scale.setScalar(i === this.ri ? 1 + Math.sin(t * 4) * .03 : 1); } });
    if (rain.visible) { const a = rainG.attributes.position; rainP.forEach((p, i) => { p.z += dt * (10 + this.V * .5); p.y -= dt * 7; if (p.z > 0 || p.y < -6) p.set(rand(-8, 8), rand(-4, 6), -14); a.setXYZ(i * 2, p.x, p.y, p.z); a.setXYZ(i * 2 + 1, p.x, p.y + .12, p.z - .5); }); a.needsUpdate = true; }
  },
  cards() { const { W, H } = view, w = W * .26, g = W * .03, x0 = (W - w * 3 - g * 2) / 2; return MISSIONS.map((m, i) => ({ x: x0 + i * (w + g), y: H * .34, w, h: H * .34 })); },
  gauge(x, y, r, v, max, label, unit, band) {
    ctx.fillStyle = 'rgba(10,12,18,.88)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.lineWidth = r * .06; ctx.strokeStyle = '#8a92a0'; ctx.stroke();
    const A = k => -Math.PI * 1.25 + clamp(k, 0, 1) * Math.PI * 1.5; if (band) { ctx.lineWidth = r * .1; ctx.strokeStyle = '#7ef0a4'; ctx.beginPath(); ctx.arc(x, y, r * .82, A(band[0] / max), A(band[1] / max)); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; for (let i = 0; i <= 10; i++) { const a = A(i / 10); ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * .72, y + Math.sin(a) * r * .72); ctx.lineTo(x + Math.cos(a) * r * .86, y + Math.sin(a) * r * .86); ctx.stroke(); }
    const a = A(v / max); ctx.strokeStyle = '#ff8a3a'; ctx.lineWidth = r * .06; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * .75, y + Math.sin(a) * r * .75); ctx.stroke();
    text(String(Math.round(v)), x, y + r * .42, r * .36, '#fff', 'center', 800); text(label + ' ' + unit, x, y + r * .72, r * .2, '#a8b4c8', 'center', 600);
  },
  draw2d(t) {
    const { W, H } = view;
    if (this.state === 'select') {
      text('Sky Pilot', W / 2, H * .13, H * .1, '#fff', 'center', 800, 12); text(inp.mode === 'mouse' ? 'Pick a flight and click' : 'Turn the yoke to choose, press Power to fly', W / 2, H * .23, H * .036, '#eaf4ff', 'center', 700, 6);
      this.cards().forEach((c, i) => { const on = i === this.sel, m = MISSIONS[i]; ctx.fillStyle = on ? 'rgba(16,36,80,.94)' : 'rgba(16,30,60,.7)'; rrect(c.x, c.y, c.w, c.h, 22); ctx.fill(); ctx.lineWidth = on ? 7 : 3; ctx.strokeStyle = m.col; rrect(c.x, c.y, c.w, c.h, 22); ctx.stroke(); text(String(i + 1), c.x + c.w / 2, c.y + c.h * .25, c.h * .26, m.col, 'center', 800); text(m.name, c.x + c.w / 2, c.y + c.h * .56, c.w * .105, '#fff', 'center', 800); text(m.sub, c.x + c.w / 2, c.y + c.h * .78, c.w * .047, '#cfe0f5', 'center', 600); });
      text(inp.mode === 'mouse' ? 'Mouse = yoke (down = pull) · hold click = Power · down arrow = Slow · V = view' : 'Menu goes back', W / 2, H * .77, H * .028, '#eaf4ff', 'center', 600, 5); return;
    }
    if (this.state === 'over') { results(this.over.title, this.over.lines, this.over.best, '#2f8fe0'); return; }
    const r = Math.min(H * .1, W * .07), y = this.view ? H - r * 1.2 : H - r * 1.12;
    this.gauge(W * .5 - r * 4.1, y, r, this.V * 1.94, 140, 'Speed', 'kt', [50, 78]); this.gauge(W * .5 + r * 4.1, y, r, Math.max(0, this.P.y - RW.y - 1.5) * 3.28, 1200, 'Height', 'ft');
    { // attitude ball
      const x = W * .5 - r * 6.4; ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip(); ctx.translate(x, y); ctx.rotate(-this.ph); const o = this.th * r * 2.2; ctx.fillStyle = '#3a8fe0'; ctx.fillRect(-r * 2, -r * 4 + o, r * 4, r * 4); ctx.fillStyle = '#7a5230'; ctx.fillRect(-r * 2, o, r * 4, r * 4); ctx.fillStyle = '#fff'; ctx.fillRect(-r * 2, o - 1.5, r * 4, 3); ctx.restore();
      ctx.lineWidth = r * .06; ctx.strokeStyle = '#8a92a0'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = r * .07; ctx.beginPath(); ctx.moveTo(x - r * .5, y); ctx.lineTo(x - r * .15, y); ctx.moveTo(x + r * .15, y); ctx.lineTo(x + r * .5, y); ctx.stroke(); }
    { // power lever
      const x = W * .5 + r * 5.9, h = r * 1.7; ctx.fillStyle = 'rgba(10,12,18,.88)'; rrect(x - r * .22, y - h / 2, r * .44, h, 8); ctx.fill(); ctx.fillStyle = this.pw ? '#7ef0a4' : '#5fb8ff'; ctx.fillRect(x - r * .13, y + h / 2 - 5 - (h - 10) * this.thr, r * .26, (h - 10) * this.thr); text('Power', x + r * .36, y, r * .24, '#fff', 'left', 700, 4); }
    // where to go next
    const ring = this.ri < this.m.rings.length ? rings[this.ri].position : V(0, RW.y, RW.aim), p = _n.copy(ring).project(camera), beh = p.z > 1, sx = (p.x + 1) / 2 * W, sy = (1 - p.y) / 2 * H;
    if (!this.on && this.state === 'fly' && (beh || sx < W * .04 || sx > W * .96 || sy < H * .04 || sy > H * .8)) { const a = beh ? (((Math.atan2(ring.x - this.P.x, -(ring.z - this.P.z)) - this.h + 9.42478) % 6.28319) - 3.14159 > 0 ? 0 : Math.PI) : Math.atan2(sy - H / 2, sx - W / 2); const ax = W / 2 + Math.cos(a) * W * .4, ay = H * .42 + Math.sin(a) * H * .3; ctx.save(); ctx.translate(ax, ay); ctx.rotate(a); ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.moveTo(H * .05, 0); ctx.lineTo(-H * .025, -H * .04); ctx.lineTo(-H * .025, H * .04); ctx.fill(); ctx.restore(); }
    text((this.ri < this.m.rings.length ? 'Ring ' + (this.ri + 1) + ' / ' + this.m.rings.length : 'Land on the runway') + (this.on ? '' : ' · ' + Math.round(ring.distanceTo(this.P)) + ' m'), W / 2, H * .06, H * .036, '#fff', 'center', 700, 6);
    if (this.final) { // PAPI repeated on screen, large enough to read from the sofa
      const x0 = W * .84; papi.forEach((m, i) => { ctx.fillStyle = '#' + m.material.color.getHexString(); ctx.beginPath(); ctx.arc(x0 + i * H * .04, H * .06, H * .014, 0, 7); ctx.fill(); }); const w = papi.filter(m => m.material.color.g > .5).length; text(w === 2 ? 'On path' : w > 2 ? 'High' : 'Low', x0 + H * .06, H * .105, H * .026, w === 2 ? '#7ef0a4' : '#ffd84a', 'center', 700, 5); }
    if (this.m.wind) text('Wind → ' + this.m.wind + ' m/s', W * .04, H * .06, H * .03, '#cfe0f5', 'left', 700, 5);
    if (this.tip && this.state === 'fly') text(this.tip, W / 2, H * .2, H * .05, this.stall ? '#ff6b6b' : '#ffd84a', 'center', 800, 9);
  }
};
glow(Plane, { strength: .16, radius: .35, threshold: 1.15, vignette: .28, sat: 1.12 });
