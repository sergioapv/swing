// Beat Slash: 3D rhythm sword game. Blocks fly at you on the beat; cut each one in its arrow's direction.
import { THREE, view, ctx, inp, players, sfx, buzz, go, games, text, rrect, results, pointer, pop, toScreen, Particles, canvasTex,
  store, clamp, lerp, rand, D2R, angDiff, audio, AC } from './core.js?v=13';
import { TRACKS, SynthSong, FileSong, analyzeFile } from './music.js?v=13';
import { renderer, quality } from './core.js?v=13';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const HIT_Z = -1.45;                      // where a block sits when its beat lands
const LANE_X = [-.63, -.21, .21, .63];    // a tighter grid, centred on the saber's reach
const ROW_Y = [.82, 1.2, 1.58];
const SIZE = .38;
const HAND0 = new THREE.Vector3(.06, 1.08, -.05);   // hand at rest; it moves towards where you point, like an arm
const HAND = HAND0.clone();
const DIR_OK = 80, BACKSWING = 112;       // degrees: cut tolerance, and contacts this far off count as a wind-up
const BLADE0 = .2, BLADE1 = 1.42, REACH = 1.8;
const SPAWN_DIST = 48;
const RED = 0xff2d55, BLUE = 0x2d8cff;

// ---------- scene ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x06021a);
scene.fog = new THREE.Fog(0x06021a, 14, 62);
const camera = new THREE.PerspectiveCamera(70, view.W / view.H, .05, 300);
camera.position.set(0, 1.58, .8);
camera.lookAt(0, 1.12, -8);
const camBase = camera.position.clone();

scene.add(new THREE.HemisphereLight(0x9b7bff, 0x14002a, .9));
const sun = new THREE.DirectionalLight(0xffffff, .9); sun.position.set(2, 6, 4); scene.add(sun);

// floor with a scrolling neon grid
const gridTex = canvasTex(256, 256, (c, w, h) => {
  c.fillStyle = '#0c0526'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#2de2ff'; c.globalAlpha = .55; c.lineWidth = 3;
  c.strokeRect(0, 0, w, h);
  c.globalAlpha = .18; c.lineWidth = 1; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke();
}, [4, 60]);
const floorMat = new THREE.MeshStandardMaterial({ map: gridTex, emissiveMap: gridTex, emissive: 0xffffff, emissiveIntensity: .35, roughness: .35, metalness: .4 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 240), floorMat);
floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -110); scene.add(floor);
// runway + edge strips
const runway = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 240), new THREE.MeshStandardMaterial({ color: 0x1a0b40, roughness: .2, metalness: .6, transparent: true, opacity: .85 }));
runway.rotation.x = -Math.PI / 2; runway.position.set(0, .005, -110); scene.add(runway);
const stripMat = new THREE.MeshBasicMaterial({ color: 0x2de2ff });
for (const x of [-1.07, 1.07]) { const s = new THREE.Mesh(new THREE.BoxGeometry(.05, .03, 240), stripMat); s.position.set(x, .02, -110); scene.add(s); }
// player pad
const pad = new THREE.Mesh(new THREE.RingGeometry(.55, .62, 48), new THREE.MeshBasicMaterial({ color: RED, side: THREE.DoubleSide }));
pad.rotation.x = -Math.PI / 2; pad.position.set(0, .012, .2); scene.add(pad);
// rings overhead
const ringMat = new THREE.MeshBasicMaterial({ color: 0xff2d78 });
const rings = [];
for (let i = 0; i < 14; i++) {
  const r = new THREE.Mesh(new THREE.TorusGeometry(4.6, .07, 8, 6), ringMat);
  r.position.set(0, 2.2, -9 - i * 6.5); r.rotation.z = Math.PI / 6; scene.add(r); rings.push(r);
}
// towers with neon edges
const towerMat = new THREE.MeshStandardMaterial({ color: 0x0d0628, roughness: .6, metalness: .3 });
const edgeMat = new THREE.LineBasicMaterial({ color: 0x7a4dff });
for (let i = 0; i < 18; i++) {
  const side = i % 2 ? 1 : -1, h = rand(4, 16), w = rand(1, 2.4);
  const g = new THREE.BoxGeometry(w, h, w);
  const m = new THREE.Mesh(g, towerMat); m.position.set(side * rand(6, 13), h / 2, -6 - i * 4.5); scene.add(m);
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(g), edgeMat); e.position.copy(m.position); scene.add(e);
}
// laser fans at the back
const laserMat = new THREE.MeshBasicMaterial({ color: 0x2de2ff, transparent: true, opacity: .6, blending: THREE.AdditiveBlending, depthWrite: false });
const lasers = [];
for (let i = 0; i < 8; i++) {
  const l = new THREE.Mesh(new THREE.BoxGeometry(.08, 60, .08), laserMat);
  const pivot = new THREE.Group(); pivot.position.set(i < 4 ? -14 : 14, 0, -70); pivot.add(l); l.position.y = 30;
  pivot.rotation.z = (i < 4 ? -1 : 1) * (.2 + (i % 4) * .22); scene.add(pivot); lasers.push(pivot);
}
// stars
{
  const n = 700, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = rand(-120, 120); pos[i * 3 + 1] = rand(8, 90); pos[i * 3 + 2] = rand(-200, -40); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: .35, fog: false })));
}

// hit zone: a glowing frame where blocks should be cut
const zoneMat = new THREE.LineBasicMaterial({ color: 0x7a4dff, transparent: true, opacity: .55 });
{
  const x0 = LANE_X[0] - SIZE * .8, x1 = LANE_X[3] + SIZE * .8, y0 = ROW_Y[0] - SIZE * .8, y1 = ROW_Y[2] + SIZE * .8;
  const g = new THREE.BufferGeometry().setFromPoints([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => new THREE.Vector3(x, y, HIT_Z)));
  scene.add(new THREE.LineLoop(g, zoneMat));
  for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(.025, 10, 8), new THREE.MeshBasicMaterial({ color: 0xb79bff })); c.position.set(x, y, HIT_Z); scene.add(c);
  }
}
// bloom makes the neon glow
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .85, .55, .18);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---------- sabers ----------
// one per player: solo = one red saber; co-op = player 1 red (left), player 2 blue (right)
function makeSlashSaber(color, core, trailRGB, i) {
  const g = new THREE.Group(); g.position.copy(HAND0); scene.add(g);
  const hg = new THREE.CylinderGeometry(.026, .03, .24, 16); hg.rotateX(Math.PI / 2);
  const handle = new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ color: 0x2a2a35, metalness: .9, roughness: .3 }));
  handle.position.z = .06; g.add(handle);
  const cg = new THREE.CylinderGeometry(.034, .034, .03, 16); cg.rotateX(Math.PI / 2);
  const collar = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: 0xc0c4d0, metalness: 1, roughness: .2 }));
  collar.position.z = -.07; g.add(collar);
  const len = BLADE1 - BLADE0, mid = -(BLADE0 + BLADE1) / 2;
  const layers = [[.011, core, 1, false], [.028, color, .75, true], [.06, color, .22, true], [.11, color, .08, true]];
  for (const [r, c, o, add] of layers) {
    const geo = new THREE.CylinderGeometry(r, r, len, 16, 1, false); geo.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: !add }));
    m.position.z = mid; g.add(m);
  }
  // swing trail ribbon
  const TRAIL_N = 14;
  const trailGeo = new THREE.BufferGeometry();
  const trailPos = new Float32Array(TRAIL_N * 2 * 3), trailCol = new Float32Array(TRAIL_N * 2 * 3);
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 3));
  { const idx = []; for (let k = 0; k < TRAIL_N - 1; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } trailGeo.setIndex(idx); }
  const trail = new THREE.Mesh(trailGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  trail.frustumCulled = false; scene.add(trail);
  const light = new THREE.PointLight(color, 4, 3.5, 1.5); scene.add(light);
  return { i, g, trail, trailGeo, trailPos, trailCol, TRAIL_N, trailHist: [], rgb: trailRGB, light, color,
    qPrev: new THREE.Quaternion(), qCur: new THREE.Quaternion(), handPrev: HAND0.clone(), handCur: HAND0.clone(),
    tipVel: new THREE.Vector3(), tipHist: [], x0: 0, speed: 0 };
}
const SABERS = [makeSlashSaber(RED, 0xffe6ec, [.9, .15, .3], 0), makeSlashSaber(BLUE, 0xe6f0ff, [.15, .45, .95], 1)];
SABERS[1].g.visible = SABERS[1].trail.visible = SABERS[1].light.visible = false;

// ---------- blocks ----------
const blockGeo = new THREE.BoxGeometry(SIZE, SIZE, SIZE);
const blockEdges = new THREE.EdgesGeometry(blockGeo);
const blockMat = new THREE.MeshStandardMaterial({ color: 0xc8103a, emissive: 0x3a0010, roughness: .3, metalness: .25 });
const badMat = new THREE.MeshStandardMaterial({ color: 0x55505f, roughness: .5, metalness: .2 });
const edgeGlow = new THREE.LineBasicMaterial({ color: 0xff7a9a });
const blockMatB = new THREE.MeshStandardMaterial({ color: 0x1060d8, emissive: 0x001a3a, roughness: .3, metalness: .25 });
const edgeGlowB = new THREE.LineBasicMaterial({ color: 0x7ab8ff });
const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const arrowGeo = (() => {
  const s = new THREE.Shape(), w = SIZE * .36, h = SIZE * .2;
  s.moveTo(-w, h * .4); s.lineTo(0, -h * 1.1); s.lineTo(w, h * .4); s.lineTo(w * .62, h * .95); s.lineTo(0, h * .05); s.lineTo(-w * .62, h * .95); s.closePath();
  return new THREE.ShapeGeometry(s);
})();
const dotGeo = new THREE.CircleGeometry(SIZE * .13, 24);
const halfGeo = new THREE.BoxGeometry(SIZE, SIZE / 2, SIZE);
const bombGeo = new THREE.IcosahedronGeometry(.2, 1);
const bombMat = new THREE.MeshStandardMaterial({ color: 0x1b1b22, metalness: .85, roughness: .35, flatShading: true });
const bombSpikes = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(.25, 0));
const bombEdgeMat = new THREE.LineBasicMaterial({ color: 0xff3b1f });

function makeBlock(n) {
  const g = new THREE.Group();
  if (n.type === 'bomb') {
    g.add(new THREE.Mesh(bombGeo, bombMat));
    g.add(new THREE.LineSegments(bombSpikes, bombEdgeMat));
  } else {
    g.add(new THREE.Mesh(blockGeo, n.c ? blockMatB : blockMat));
    g.add(new THREE.LineSegments(blockEdges, n.c ? edgeGlowB : edgeGlow));
    const face = new THREE.Mesh(n.dot ? dotGeo : arrowGeo, arrowMat);
    face.position.z = SIZE / 2 + .002; g.add(face);
  }
  return g;
}

const sparks = new Particles(scene, 500, true);
const shards = new Particles(scene, 300, false);

// ---------- helpers ----------
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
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
      'Two phones connected? It\u2019s co-op: Player 1 cuts the red blocks, Player 2 the blue ones. B pauses.'
    ]
  },
  render() { if (quality.high) composer.render(); else renderer.render(scene, camera); },
  resize() { composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); composer.setSize(view.W, view.H); bloom.resolution.set(view.W / 2, view.H / 2); },
  custom: null,           // { name, buffer, times }
  enter() {
    this.state = 'select'; this.hover = -1; this.t = 0;
    this.setCoop(players[1].active);
    this.clearField();
    songbar.style.display = 'flex';
    this.pulse = 0;
  },
  exit() { this.stopSong(); songbar.style.display = 'none'; this.clearField(); },
  clearField() {
    for (const b of this.live || []) scene.remove(b.obj);
    for (const h of this.halves || []) scene.remove(h.obj);
    this.live = []; this.halves = []; sparks.clear(); shards.clear();
  },
  stopSong() { if (this.song) { this.song.stop(); this.song = null; } },
  cards() {
    const items = TRACKS.map(t => ({ kind: 'synth', tr: t, name: t.name, sub: t.bpm + ' BPM · ' + t.label, color: t.color, best: store.get('slash-' + t.id) }));
    items.push(this.custom
      ? { kind: 'file', name: this.custom.name.slice(0, 22), sub: 'Your song · ' + this.custom.times.length + ' blocks', color: '#7ef0a4', best: 0 }
      : { kind: 'none', name: 'Your song', sub: 'Load an audio file on the TV first', color: '#6b6890' });
    const { W, H } = view, n = items.length, cw = Math.min(W * .2, H * .34), ch = cw * 1.15, gap = cw * .1;
    const x0 = (W - (cw * n + gap * (n - 1))) / 2, y0 = H * .32;
    items.forEach((it, i) => { it.x = x0 + i * (cw + gap); it.y = y0; it.w = cw; it.h = ch; });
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
    this.state = 'play';
    songbar.style.display = 'none';
    this.song.start(1.2);
    this.color = item.color;
  },
  finish(failed) {
    this.state = 'over'; this.failed = failed;
    this.stopSong();
    if (failed) sfx.buzzer(); else sfx.cheer();
    const acc = this.total ? this.hits / this.total : 0;
    this.rank = failed ? 'F' : acc >= .95 ? 'S' : acc >= .85 ? 'A' : acc >= .7 ? 'B' : acc >= .5 ? 'C' : 'D';
    this.isBest = !failed && this.songKey && this.score > store.get(this.songKey);
    if (this.isBest) store.set(this.songKey, this.score);
  },
  press(k) {
    const s = this.state;
    if (s === 'select') {
      if (k === 'b') { go(games.menu); return; }
      const it = this.cards()[this.hover];
      if (!it) return;
      if (it.kind === 'none') { songmsg.textContent = 'Use the button here on the TV (mouse/remote) or drop a file'; return; }
      audio(); this.beginSong(it);
    } else if (s === 'play') {
      if (k === 'b') { this.state = 'paused'; this.song.pause(); }
    } else if (s === 'paused') {
      if (k === 'a') { this.state = 'play'; this.song.resume(); }
      else { this.stopSong(); this.enter(); }
    } else if (s === 'over') {
      if (k === 'a') this.enter(); else go(games.menu);
    }
  },
  setCoop(on) {
    this.coop = !!on;
    SABERS[0].x0 = on ? -.2 : 0; SABERS[1].x0 = .26;
    SABERS[1].g.visible = SABERS[1].trail.visible = SABERS[1].light.visible = this.coop;
    for (const sb of SABERS) { sb.handCur.copy(HAND0); sb.handCur.x += sb.x0; sb.handPrev.copy(sb.handCur); sb.tipHist.length = 0; sb.trailHist.length = 0; }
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
      // plus where the hand actually moved (from the phone's motion sensors)
      sb.handCur.x += clamp(p.hand.x, -.5, .5); sb.handCur.y += clamp(p.hand.y, -.45, .5); sb.handCur.z += clamp(p.hand.z, -.4, .25);
      sb.g.position.copy(sb.handCur);
      const tip = bladeDir(sb.qCur, _d).multiplyScalar(BLADE1).add(sb.handCur);
      // tip velocity over the last ~0.1 s: steadier than one frame, and still right when samples arrive at 30/s over the relay
      const tn = performance.now() / 1000, H = sb.tipHist;
      H.push({ t: tn, p: tip.clone() });
      while (H.length > 2 && tn - H[1].t > .1) H.shift();
      const o = H[0], span = tn - o.t;
      if (span > .012) sb.tipVel.subVectors(tip, o.p).divideScalar(span); else sb.tipVel.set(0, 0, 0);
      sb.light.position.copy(bladeDir(sb.qCur, _d).multiplyScalar(.8).add(sb.handCur));
      // trail
      const base = bladeDir(sb.qCur, _d).multiplyScalar(.55).add(sb.handCur);
      sb.trailHist.unshift([base.x, base.y, base.z, tip.x, tip.y, tip.z]);
      if (sb.trailHist.length > sb.TRAIL_N) sb.trailHist.pop();
      const fast = clamp((sb.speed - 120) / 500, 0, 1), [r, g, b] = sb.rgb;
      for (let i = 0; i < sb.TRAIL_N; i++) {
        const h = sb.trailHist[Math.min(i, sb.trailHist.length - 1)];
        sb.trailPos.set(h, i * 6);
        const k = (1 - i / sb.TRAIL_N) * fast;
        sb.trailCol.set([k * r, k * g, k * b, k, k * (g + .3), k * (b + .25)], i * 6);
      }
      sb.trailGeo.attributes.position.needsUpdate = true; sb.trailGeo.attributes.color.needsUpdate = true;
      sb.trailGeo.computeBoundingSphere();
    }
  },
  idle(dt, t) { this.env(dt, t); this.updateSaber(dt); },
  env(dt, t) {
    this.pulse = Math.max(0, (this.pulse || 0) - dt * 3);
    const p = this.pulse;
    gridTex.offset.y -= dt * (this.song ? this.song.speed : 3) / 4;
    ringMat.color.setRGB(.6 + p * .4, .1 + p * .5, .35 + p * .4);
    zoneMat.opacity = .35 + p * .5;
    floorMat.emissiveIntensity = .3 + p * .5;
    rings.forEach((r, i) => { r.rotation.z = Math.PI / 6 + t * .1 * (i % 2 ? 1 : -1); r.scale.setScalar(1 + p * .06); });
    lasers.forEach((l, i) => { l.rotation.z = (i < 4 ? -1 : 1) * (.25 + (i % 4) * .22 + Math.sin(t * .7 + i) * .18); });
    laserMat.opacity = .35 + p * .5;
    camera.position.copy(camBase);
    if (this.shake > 0) { this.shake -= dt * 2.5; camera.position.x += rand(-1, 1) * this.shake * .06; camera.position.y += rand(-1, 1) * this.shake * .06; }
  },
  update(dt, t) {
    this.t += dt;
    this.env(dt, t);
    this.updateSaber(dt);
    sparks.update(dt, 0); shards.update(dt, 0);
    for (let i = this.halves.length - 1; i >= 0; i--) {
      const h = this.halves[i];
      h.v.y -= 9 * dt; h.obj.position.addScaledVector(h.v, dt);
      h.obj.rotation.x += h.w.x * dt; h.obj.rotation.y += h.w.y * dt; h.obj.rotation.z += h.w.z * dt;
      h.life -= dt; h.obj.scale.setScalar(clamp(h.life * 1.6, 0, 1));
      if (h.life <= 0) { scene.remove(h.obj); this.halves.splice(i, 1); }
    }
    if (this.state === 'select') {
      const cs = this.cards(); const h = cs.findIndex(c => inp.x > c.x && inp.x < c.x + c.w && inp.y > c.y && inp.y < c.y + c.h);
      if (h !== this.hover && h >= 0) sfx.blip();
      this.hover = h;
      return;
    }
    if (this.state !== 'play') return;
    const song = this.song, st = song.time();
    // beat pulses for the lights
    while (this.pi < song.pulses.length && song.pulses[this.pi] <= st) { this.pulse = 1; this.pi++; }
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
      n.obj.rotation.z = n.rot + (1 - age) * Math.PI;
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
      if (hitBy) { this.cut(n, hitBy); scene.remove(n.obj); this.live.splice(i, 1); continue; }
      if (z > .6) {
        scene.remove(n.obj); this.live.splice(i, 1);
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
      sfx.boom(); buzz(350, sb.i); this.shake = 1;
      sparks.spawn(pos, 70, ['#ff5a1f', '#ffd84a', '#ff2d55', '#ffffff'], 7, .07, -4, 1.1);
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
      const m = new THREE.Mesh(halfGeo, good ? (n.c ? blockMatB : blockMat) : badMat);
      const g = new THREE.Group(); g.position.copy(pos); g.rotation.z = swingAng;
      m.position.y = s * SIZE / 4; g.add(m);
      scene.add(g);
      this.halves.push({ obj: g, v: nrm.clone().multiplyScalar(s * 2.6).add(new THREE.Vector3(vx * .05, vy * .05 - 1.5, -3)), w: new THREE.Vector3(rand(-5, 5), rand(-5, 5), s * rand(2, 5)), life: .55 });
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
    sfx.cut(); buzz(25, sb.i); this.pulse = Math.max(this.pulse, .7);
    sparks.spawn(pos, 22, n.c ? ['#2d8cff', '#9ac8ff', '#ffffff'] : ['#ff2d55', '#ff9ab0', '#ffffff'], 5, .045, -3, .6);
    pop(scr.x, scr.y - 40, String(pts), pts > 100 ? '#ffd84a' : '#ffffff', 40);
  },
  // ---- HUD ----
  draw2d(t) {
    const { W, H } = view;
    if (this.state === 'select') {
      text('Beat Slash', W / 2, H * .12, H * .11, '#ff2d78', 'center', 800, 14);
      text('Slash each block the way its arrow points, on the beat. Dodge the spiky bombs.', W / 2, H * .22, H * .032, '#e8dcff', 'center', 600, 6);
      text(this.coop ? 'Co-op on: Player 1 cuts red (left), Player 2 cuts blue (right)' : 'Want a co-op partner? A second phone can join from the main menu code', W / 2, H * .27, H * .028, this.coop ? '#7ab8ff' : '#8f80c8', 'center', 700, 5);
      this.cards().forEach((c, i) => {
        const on = i === this.hover, s = on ? 1.05 : 1;
        ctx_card(c, on, s);
      });
      text('Point at a song and press A  ·  B goes back  ·  Hold the phone like a sword handle, then tap Recenter', W / 2, H * .82, H * .027, '#b9a8ff', 'center', 600, 6);
      pointer('#ffffff');
      return;
    }
    const song = this.song;
    // top: song + progress
    if (song) {
      const p = clamp(song.time() / song.duration, 0, 1);
      ctxFill('rgba(255,255,255,.15)', W * .3, H * .03, W * .4, 6);
      ctxFill(this.color || '#ff2d78', W * .3, H * .03, W * .4 * p, 6);
      text(song.name, W / 2, H * .065, H * .028, '#e8dcff', 'center', 600, 5);
    }
    text(String(this.score), W * .04, H * .08, H * .07, '#fff', 'left', 800, 10);
    text('x' + this.mult, W * .04, H * .17, H * .055, '#ffd84a', 'left', 800, 9);
    if (this.combo > 1) text(this.combo + ' combo', W * .04, H * .235, H * .032, '#e8dcff', 'left', 700, 6);
    // energy
    const ew = W * .28, ex = (W - ew) / 2, ey = H * .93;
    ctxFill('rgba(255,255,255,.15)', ex, ey, ew, 10);
    ctxFill(this.energy > .3 ? '#7ef0a4' : '#ff5a5a', ex, ey, ew * this.energy, 10);
    if (song && song.time() < 1.2 && this.state === 'play') text('Get ready…', W / 2, H * .4, H * .08, '#fff', 'center', 800, 10);
    if (this.state === 'paused') {
      ctxFill('rgba(6,2,26,.6)', 0, 0, W, H);
      text('Paused', W / 2, H * .42, H * .1, '#fff');
      text('A · resume      B · quit to song list', W / 2, H * .54, H * .036, '#e8dcff', 'center', 600);
    }
    if (this.state === 'over') {
      const acc = this.total ? Math.round(this.hits / this.total * 100) : 0;
      results(this.failed ? 'Failed' : 'Rank ' + this.rank, [this.score.toLocaleString() + ' points', acc + '% hit · max combo ' + this.maxCombo, song ? song.name : ''], this.isBest, '#ff2d78');
    }
  }
};

// small 2D drawing helpers bound to the HUD context
function ctxFill(c, x, y, w, h) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
function ctx_card(c, on, s) {
  ctx.save(); ctx.translate(c.x + c.w / 2, c.y + c.h / 2); ctx.scale(s, s); ctx.translate(-c.w / 2, -c.h / 2);
  ctx.fillStyle = 'rgba(14,6,40,.82)'; rrect(0, 0, c.w, c.h, c.w * .08); ctx.fill();
  ctx.lineWidth = on ? 5 : 2; ctx.strokeStyle = c.color; rrect(0, 0, c.w, c.h, c.w * .08); ctx.stroke();
  // little equaliser art
  for (let i = 0; i < 7; i++) {
    const h = c.h * (.08 + .22 * Math.abs(Math.sin(i * 1.7 + performance.now() / (on ? 160 : 600))));
    ctx.fillStyle = c.color; ctx.globalAlpha = .85;
    ctx.fillRect(c.w * (.16 + i * .1), c.h * .48 - h, c.w * .06, h);
  }
  ctx.globalAlpha = 1;
  text(c.name, c.w / 2, c.h * .64, c.w * .1, '#fff', 'center', 800);
  text(c.sub, c.w / 2, c.h * .76, c.w * .06, 'rgba(255,255,255,.8)', 'center', 600);
  if (c.best) text('Best ' + c.best.toLocaleString(), c.w / 2, c.h * .88, c.w * .055, c.color, 'center', 700);
  ctx.restore();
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
