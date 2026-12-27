// Shared by Football and Goalkeeper: stadium, goal with a live net, ball, animated players, crowd noise, flick detection.
import { THREE, players, AC, master, getNoise, canvasTex, clamp, lerp, rand, tone, noise, D2R, store } from './core.js?v=31';
import { sky, reflections, crowd as makeCrowd, face, bake } from './look.js?v=31';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const G = 9.8, BR = .16;                              // gravity, ball radius (a little big, to read well on a TV)

export function stadium(scene, { evening = false } = {}) {
  scene.fog = new THREE.Fog(evening ? 0x2a2a58 : 0xb8d4ea, 60, 190);
  sky(scene, evening ? { top: 0x101a48, mid: 0x4a3a80, low: 0xff9a68, sun: 0xffb070, sunDir: [-.6, .06, -.8], clouds: .5, cloudCol: 0xb87a9a, sunSize: 3 } : { top: 0x2a6ec0, mid: 0x86bce8, low: 0xe4f0f6, sunDir: [-.5, .6, -.5], clouds: .5 });
  reflections(scene, { top: 0x6a9ad8, mid: evening ? 0x9a7a98 : 0xd8e6f0, ground: 0x3a7a34, lampPower: 5, intensity: .45 });
  scene.add(new THREE.HemisphereLight(0xffffff, 0x4a8a3a, evening ? .85 : 1)); const s = new THREE.DirectionalLight(evening ? 0xfff0e0 : 0xfff2d8, 1.9); s.position.set(-8, 18, 10); scene.add(s);
}
export function pitchTex(lines, stripes, w = 2048, h = 1024) {
  return canvasTex(w, h, (c) => {
    for (let i = 0; i < stripes; i++) { c.fillStyle = i % 2 ? '#3f9a3a' : '#4aa944'; c.fillRect(i * w / stripes, 0, w / stripes + 1, h); }
    for (let i = 0; i < 26000; i++) { c.fillStyle = Math.random() < .5 ? 'rgba(20,60,10,.10)' : 'rgba(200,255,140,.07)'; c.fillRect(rand(0, w), rand(0, h), 2, 4); }
    c.strokeStyle = c.fillStyle = 'rgba(255,255,255,.92)'; lines(c, w, h);
  });
}
export const ads = canvasTex(1024, 64, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#12307a'); g.addColorStop(.5, '#7a1a5a'); g.addColorStop(1, '#12307a'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.font = '800 44px system-ui'; c.textBaseline = 'middle'; c.fillStyle = '#ffd84a'; ['SWING!', 'FLICK TO SHOOT', 'SWING!', 'GOOOAL'].forEach((t, i) => c.fillText(t, 30 + i * 256 - (i === 1 ? 40 : 0), h / 2 + 2, 235)); });
export function stand(scene, x, z, ry, w, opts = {}) {      // a bank of seats with a crowd in front of the given line
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, .2, 9), new THREE.MeshLambertMaterial({ color: 0x3a4258 })); m.position.set(0, 1.9, -4.4); m.rotation.x = .56; g.add(m);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 2, .3, 7), new THREE.MeshLambertMaterial({ color: 0xe8ecf4 })); roof.position.set(0, 8.6, -6); roof.rotation.x = -.12; g.add(roof);
  return Object.assign(makeCrowd(g, { rows: 7, per: Math.round(w * .9), z: -.9, width: w - 1, y: .3, rise: .62, curve: 0, tint: .8, ...opts }), { g });
}

// ---------- goal: origin on the line, opening towards +z (towards the pitch), net behind (-z) ----------
export class Goal {
  constructor(scene, w, h, d = 1.5, seeThrough = 1) {
    this.g = new THREE.Group(); this.w = w; this.h = h; this.d = d; scene.add(this.g);
    const wm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .35 }), post = (a, b, r = .07) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b) + r, 12), wm); m.position.copy(a).lerp(b, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); this.g.add(m); };
    const W = w / 2 + .07; post(V(-W, 0, 0), V(-W, h + .07, 0)); post(V(W, 0, 0), V(W, h + .07, 0)); post(V(-W, h + .07, 0), V(W, h + .07, 0)); for (const s of [-W, W]) post(V(s, h, 0), V(s, 0, -d), .025);
    // back sheet from the bar down to the ground behind, as lines that can bulge
    const NX = 26, NY = 14, P = []; this.base = []; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const u = i / NX, v = j / NY; this.base.push(V((u - .5) * w, h * (1 - v * v * .55 - v * .45), -d * Math.sqrt(v) * 1)); }
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const k = j * (NX + 1) + i; if (i < NX) P.push(k, k + 1); if (j < NY) P.push(k, k + NX + 1); }
    this.net = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55 * seeThrough })); this.net.geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.base.flatMap(p => p.toArray()), 3)); this.net.geometry.setIndex(P); this.net.frustumCulled = false; this.g.add(this.net);
    const S = []; for (const s of [-w / 2, w / 2]) for (let k = 0; k <= 8; k++) { const y = h * k / 8, zz = -d * (1 - y / h); S.push(s, y, 0, s, y, zz); const z = -d * k / 8; S.push(s, 0, z, s, h * (1 - k / 8), z); } const side = new THREE.LineSegments(new THREE.BufferGeometry(), this.net.material); side.geometry.setAttribute('position', new THREE.Float32BufferAttribute(S, 3)); this.g.add(side); this.t = 9;
  }
  hit(local, power = 1) { this.at = local.clone(); this.t = 0; this.pow = power; }
  update(dt) {
    if (this.t > 2.2) return; this.t += dt; const a = this.net.geometry.attributes.position, k = this.t > 2.2 ? 0 : Math.exp(-this.t * 2.2) * Math.cos(this.t * 13) * .85 * this.pow + Math.exp(-this.t * 1.6) * .35 * this.pow;
    this.base.forEach((p, i) => { const f = Math.exp(-((p.x - this.at.x) ** 2 + (p.y - this.at.y) ** 2) * 1.1) * Math.min(1, -p.z * 3); a.setXYZ(i, p.x, p.y + f * k * .15, p.z - f * k); }); a.needsUpdate = true;
  }
}

export function makeBall(scene, r = BR) {
  const t = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#fbfbf8'; c.fillRect(0, 0, w, h); const dot = (x, y, s) => { c.fillStyle = '#1a2a6a'; c.beginPath(); for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.57; c.lineTo(x + Math.cos(a) * s * 1.1, y + Math.sin(a) * s); } c.fill(); }; for (let i = 0; i < 5; i++) { dot(26 + i * 51, 46, 13); dot(i * 51, 84, 13); } dot(128, 0, 14); dot(128, 128, 14); c.strokeStyle = 'rgba(224,58,74,.9)'; c.lineWidth = 4; c.beginPath(); for (let x = 0; x <= w; x += 4) c.lineTo(x, 65 + Math.sin(x / w * 25) * 9); c.stroke(); });
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), new THREE.MeshStandardMaterial({ map: t, roughness: .35 })); scene.add(m); const sh = blob(scene, r * 1.5); const ax = V(0, 0, 0);
  return { m, sh, place(p) { m.position.copy(p); sh.position.set(p.x, .012, p.z); const k = clamp(1 - p.y / 6, .15, 1); sh.material.opacity = .42 * k; sh.scale.setScalar(1 + p.y * .12); }, spin(v, dt) { ax.set(v.z, 0, -v.x); const s = ax.length(); if (s > .01) m.rotateOnWorldAxis(ax.divideScalar(s), s * dt / r * .7); } };
}
export function blob(scene, r) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({ color: 0x0a2008, transparent: true, opacity: .4, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .012; scene.add(m); return m; }

// ---------- a footballer; faces +z ----------
export function makePlayer(scene, { shirt, shorts = 0xffffff, sock, gk = false }) {
  const g = new THREE.Group(), in_ = new THREE.Group(); g.add(in_); scene.add(g); const M = c => new THREE.MeshLambertMaterial({ color: c }), sh = M(shirt), st = M(shorts), so = M(sock ?? shirt), sk = M(new THREE.Color().setHSL(.07, .48, rand(.28, .72))), hr = M(new THREE.Color().setHSL(rand(.03, .11), rand(.2, .7), rand(.05, .42))), bt = M([0x141414, 0xf4f4f4, 0xffd21f, 0xff4a7a][Math.random() * 4 | 0]), gl = M(0xf4f04a);
  const add = (p, geo, m, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.x = rx; p.add(o); return o; }, S = new THREE.SphereGeometry(1, 14, 10), C = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 12);
  const body = new THREE.Group(); body.position.y = .86; in_.add(body); add(body, C(.2, .165, .5), sh, 0, .32, 0, 1, 1, .68); add(body, S, sh, 0, .55, 0, .215, .1, .14); add(body, C(.175, .2, .22), st, 0, .02, 0, 1, 1, .78); add(body, C(.05, .06, .1), sk, 0, .66, 0);
  const head = new THREE.Group(); head.position.y = .83; body.add(head); add(head, S, sk, 0, 0, 0, .125, .15, .135); add(head, S, hr, 0, .05, -.025, .134, .125, .135); face(head, .125); 
  const limb = (x, y, parts) => { const p = new THREE.Group(); p.position.set(x, y, 0); body.add(p); parts(p); return p; };
  const legs = [-1, 1].map(s => limb(s * .1, 0, p => { add(p, C(.105, .1, .26), st, 0, -.12, 0); const k = new THREE.Group(); k.position.y = -.38; p.add(k); p.k = k; add(p, C(.075, .06, .2), sk, 0, -.29, 0); add(k, C(.06, .05, .4), so, 0, -.2, 0); add(k, S, bt, 0, -.42, .05, .065, .055, .14); bake(k); bake(p, [k]); }));
  const arms = [-1, 1].map(s => limb(s * .235, .53, p => { add(p, C(.07, .06, .2), sh, 0, -.08, 0); add(p, C(.045, .038, .36), gk ? sh : sk, 0, -.32, 0); add(p, S, gk ? gl : sk, 0, -.54, 0, gk ? .085 : .05, gk ? .11 : .06, gk ? .06 : .05); bake(p); p.rotation.z = s * .14; }));
  bake(body, [...legs, ...arms]); const shd = blob(scene, .34);
  const P = { g, in_, body, legs, arms, shd, ph: rand(0, 6), kick: 0, dive: 0, cheer: 0,
    // spd in m/s; call once a frame
    animate(dt, spd, t) {
      this.ph += dt * (2.2 + spd * 1.75); const a = clamp(spd / 6, 0, 1.15), s = Math.sin(this.ph); legs.forEach((l, i) => { const q = i ? s : -s; l.rotation.x = -q * a * .95; l.k.rotation.x = Math.max(0, -Math.cos(this.ph) * (i ? 1 : -1)) * a * 1.5 + a * .15; }); arms.forEach((l, i) => { l.rotation.x = (i ? s : -s) * a * .9; l.rotation.z = (i ? 1 : -1) * (.14 + a * .12); });
      in_.position.y = Math.abs(Math.cos(this.ph)) * a * .05; body.rotation.x = a * .2; in_.rotation.set(0, 0, 0);
      if (this.kick > 0) { this.kick -= dt * 3.4; const k = 1 - this.kick; legs[1].rotation.x = k < .35 ? k / .35 * .9 : lerp(-1.5, 0, (k - .35) / .65); legs[1].k.rotation.x = k < .35 ? 1.3 : 0; body.rotation.x = -.12; }
      if (this.slide > 0) { this.slide -= dt * 1.6; in_.rotation.x = -1.05 * Math.min(1, this.slide * 4); in_.position.y = .05; legs[1].rotation.x = -.5; legs[1].k.rotation.x = 0; }
      if (this.cheer > 0) { this.cheer -= dt; arms.forEach((l, i) => { l.rotation.z = (i ? 1 : -1) * 2.7; l.rotation.x = Math.sin(t * 12 + i) * .2; }); in_.position.y = Math.abs(Math.sin(t * 7)) * .28; }
      shd.position.set(g.position.x, .013, g.position.z);
    } };
  return P;
}

// ---------- crowd noise, whistle, thump ----------
let amb = null;
export function ambience(on) {
  if (!on) { if (amb) { const a = amb; amb = null; try { a.g.gain.setTargetAtTime(0, AC.currentTime, .2); setTimeout(() => a.s.stop(), 900); } catch (_) {} } return; }
  if (amb || !AC || !master || AC.state !== 'running') return; const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = getNoise(); s.loop = true; f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = .5; g.gain.value = .045; s.connect(f).connect(g).connect(master); s.start(); amb = { s, f, g };
}
export function roar(k = 1) { if (amb) { const t = AC.currentTime, g = amb.g.gain; g.cancelScheduledValues(t); g.setTargetAtTime(.05 + .32 * k, t, .08); g.setTargetAtTime(.045, t + .5 + k * 1.6, .7); amb.f.frequency.setTargetAtTime(620 + 500 * k, t, .1); amb.f.frequency.setTargetAtTime(620, t + 1 + k, .6); } }
export function whistle(n = 1) { for (let i = 0; i < n; i++) { const d = i * .32, L = i === n - 1 ? .5 : .2; for (const f of [2350, 2480]) tone(f, L, { vol: .09, delay: d, type: 'square' }); } }
export function thump(k = 1) { tone(150, .13, { vol: .45 + .4 * k, f2: 55 }); noise(.05, { f: 1100 + 900 * k, vol: .35 * k + .1 }); }

// ---------- flick: fires once per quick movement of the phone, for any player ----------
export class Flick {
  constructor(i, on = 330, max = .13) { this.i = i; this.on = on; this.max = max; this.s = null; this.rest = 0; }
  update(dt) {                                              // → {dx, dy (px), peak (deg/s)} on the frame the flick is recognised
    const p = players[this.i]; this.rest -= dt; if (!p.active) return null;
    if (p.touch) { const w = p.swiped; p.swiped = null; return w && w.peak > this.on ? w : null; }      // playing on the phone's own screen: the finger's swipe, measured when it lifts
    if (!this.s) { if (p.speed > this.on && this.rest <= 0) this.s = { x: this.px ?? p.rx, y: this.py ?? p.ry, t: 0, peak: p.speed }; this.px = p.rx; this.py = p.ry; if (!this.s) return null; }
    const s = this.s; s.t += dt; s.peak = Math.max(s.peak, p.speed); this.px = p.rx; this.py = p.ry;
    if (s.t > this.max || (s.t > .05 && p.speed < s.peak * .6)) { this.s = null; this.rest = .35; return { dx: p.rx - s.x, dy: p.ry - s.y, peak: s.peak }; } return null;
  }
}

// melt every named part of a Blender model into one mesh with its materials' colours baked into the vertices, so a character is a handful of draws.
// Part names and joints survive. Emissive materials stay separate meshes called 'glow'.
export function fuse(src, material) {
  const root = src.clone(true), jobs = []; root.traverse(o => { const own = o.isMesh ? [o] : o.children.filter(c => c.isMesh && (o.userData.name || o.name) && c.name.startsWith(o.name)); if (own.length && !(o.isMesh && o.parent && jobs.some(j => j[1].includes(o)))) jobs.push([o, own]); });
  for (const [o, own] of jobs) {
    const put = o.isMesh ? new THREE.Group() : o; if (o.isMesh) { put.name = o.name; put.position.copy(o.position); put.quaternion.copy(o.quaternion); put.scale.copy(o.scale); o.children.slice().forEach(c => put.add(c)); o.parent.add(put); o.parent.remove(o); }
    const G = [], L = []; for (const m of own) { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); if (m !== o) { m.updateMatrix(); g.applyMatrix4(m.matrix); put.remove(m); } if (m.material.emissiveIntensity * m.material.emissive.getHex() > 0) { L.push([g, m.material]); continue; }
      const n = g.attributes.position.count, c = new Float32Array(n * 3), v = g.attributes.color, k = m.material.color; for (let i = 0; i < n; i++) { const a = v ? [v.getX(i), v.getY(i), v.getZ(i)] : [1, 1, 1]; c[i * 3] = k.r * a[0]; c[i * 3 + 1] = k.g * a[1]; c[i * 3 + 2] = k.b * a[2]; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(a)) g.deleteAttribute(a); G.push(g); }
    if (G.length) { const n = G.reduce((a, g) => a + g.attributes.position.count, 0), out = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const a = new Float32Array(n * 3); let p = 0; for (const g of G) { const s = g.attributes[k]; for (let i = 0; i < s.count; i++) { a[p++] = s.getX(i); a[p++] = s.getY(i); a[p++] = s.getZ(i); } } out.setAttribute(k, new THREE.BufferAttribute(a, 3)); } put.add(new THREE.Mesh(out, material)); }
    for (const [g, m] of L) { const e = new THREE.Mesh(g, m); e.name = 'glow'; put.add(e); }
  } return root;
}
