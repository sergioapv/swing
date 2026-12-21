// Saber Versus: two phones, two sabers, split screen. Each half is one player's view.
// Your saber copies your phone 1:1 (like Beat Slash). Swing through the other player's body to score;
// blades that meet clash and bounce. 5 hits wins a round, best of 3 rounds.
import { THREE, view, ctx, inp, players, sfx, buzz, go, games, text, rrect, pop, Particles, canvasTex,
  store, clamp, lerp, rand, D2R, AC, master, audio, renderer, tone, noise, PCOLORS, roomCode, tvHost, tvJoin, tvSend, tvLeave, setTvHandler, tvInfo, pointer, sfx as _sfx } from './core.js?v=15';
import { makeSaber, segSeg, Hum, newGuard, guardHand } from './saber.js?v=15';

const D = .85;                         // each player stands this far from the middle
const BL = 1.22;                       // blade length
const HAND0 = new THREE.Vector3(.16, 1.1, -.12);   // right hand, in the player's own frame (-z = towards the other player)
const HIT_R = .25, CLASH_D = .085, HIT_SPEED = 240;
const COL = [0xff3a5a, 0x3fa9ff];
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- scene ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05060d);
scene.fog = new THREE.Fog(0x05060d, 5, 20);
scene.add(new THREE.HemisphereLight(0x8899cc, 0x0a0a14, .55));
const key = new THREE.DirectionalLight(0xffffff, .7); key.position.set(3, 6, 2); scene.add(key);
const floorTex = canvasTex(512, 512, (c, w, h) => {
  c.fillStyle = '#0b0e1a'; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(80,110,180,.35)'; c.lineWidth = 2;
  for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * w / 8, 0); c.lineTo(i * w / 8, h); c.stroke(); c.beginPath(); c.moveTo(0, i * h / 8); c.lineTo(w, i * h / 8); c.stroke(); }
}, [6, 6]);
const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64), new THREE.MeshStandardMaterial({ map: floorTex, roughness: .25, metalness: .7 }));
floor.rotation.x = -Math.PI / 2; scene.add(floor);
const ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.47, 96), new THREE.MeshBasicMaterial({ color: 0x2a4a9a })); ring.rotation.x = -Math.PI / 2; ring.position.y = .01; scene.add(ring);
const mid = new THREE.Mesh(new THREE.PlaneGeometry(4.6, .03), new THREE.MeshBasicMaterial({ color: 0x2a4a9a })); mid.rotation.x = -Math.PI / 2; mid.position.y = .011; scene.add(mid);
const pm = new THREE.MeshStandardMaterial({ color: 0x141826, roughness: .5, metalness: .6 });
for (let i = 0; i < 10; i++) {
  const a = i / 10 * Math.PI * 2, r = 6.5;
  const p = new THREE.Mesh(new THREE.BoxGeometry(.7, 9, .7), pm); p.position.set(Math.cos(a) * r, 4.5, Math.sin(a) * r); scene.add(p);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(.05, 7, .05), new THREE.MeshBasicMaterial({ color: Math.sin(a) > 0 ? COL[0] : COL[1] }));
  strip.position.copy(p.position).add(V(-Math.cos(a) * .37, 0, -Math.sin(a) * .37)); scene.add(strip);
}
const sparks = new Particles(scene, 400, true);

// ---------- the two fighters ----------
// fighter i stands at z = +D (i=0, looks towards -z) or z = -D (i=1, looks towards +z)
function makeFighter(i) {
  const f = { i, rot: new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), i ? Math.PI : 0), pos: V(0, 0, i ? -D : D) };
  const body = new THREE.Group(); body.position.copy(f.pos); body.quaternion.copy(f.rot); scene.add(body);
  const robe = new THREE.MeshStandardMaterial({ color: 0x1a1a24, roughness: .8 });
  const trim = new THREE.MeshStandardMaterial({ color: COL[i], emissive: COL[i], emissiveIntensity: .8 });
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(.36, .9, 16, 1, true), robe); skirt.position.y = .45; body.add(skirt);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.21, .42, 6, 14), robe); torso.position.y = 1.18; body.add(torso);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(.215, .025, 8, 24), trim); belt.rotation.x = Math.PI / 2; belt.position.y = .95; body.add(belt);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.14, 20, 16), new THREE.MeshStandardMaterial({ color: 0x2a2a34, roughness: .3, metalness: .6 })); head.position.y = 1.66; body.add(head);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(.2, .045, .05), trim); visor.position.set(0, 1.68, -.12); body.add(visor);
  const shoulder = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 10), robe); shoulder.position.set(.22, 1.42, -.02); body.add(shoulder);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(.045, .04, 1, 10), robe); scene.add(arm);
  // a fighter's own body is hidden in their own view (layer 1 + i)
  body.traverse(o => o.layers.set(1 + i)); arm.layers.set(1 + i);
  const saber = makeSaber(COL[i], BL); scene.add(saber);
  const light = new THREE.PointLight(COL[i], 3, 4, 1.6); scene.add(light);
  const cam = new THREE.PerspectiveCamera(70, 1, .05, 100);
  cam.layers.enable(0); cam.layers.enable(2 - i); cam.layers.disable(1 + i);
  Object.assign(f, { body, arm, saber, light, cam, shoulderL: V(.22, 1.42, -.02), head,
    q: new THREE.Quaternion(), qPrev: new THREE.Quaternion(), h: V(0, 0, 0), hPrev: V(0, 0, 0), lunge: 0, speed: 0 });
  return f;
}
const F = [makeFighter(0), makeFighter(1)];

const _f = V(0, 0, 0), _a = V(0, 0, 0), _b = V(0, 0, 0), _c = V(0, 0, 0), _d = V(0, 0, 0), _e = V(0, 0, 0), _g = V(0, 0, 0);
const _q = new THREE.Quaternion(), _ndc = V(0, 0, 0);
const toWorld = (f, v, out) => out.copy(v).applyQuaternion(f.rot).add(f.pos);
function bladeAt(f, k, a, b) {
  _q.slerpQuaternions(f.qPrev, f.q, k);
  const dir = _e.set(0, 0, -1).applyQuaternion(_q);
  a.lerpVectors(f.hPrev, f.h, k).addScaledVector(dir, .1);
  b.copy(a).addScaledVector(dir, BL);
}
// screen position of a world point in one player's half
function halfScreen(i, p) {
  const cam = F[i].cam; _ndc.copy(p).project(cam);
  const w = view.W / 2;
  return { x: i * w + (_ndc.x + 1) / 2 * w, y: (1 - _ndc.y) / 2 * view.H, behind: _ndc.z > 1 };
}

const _ta = V(0, 0, 0), _tb = V(0, 0, 0), _tc = V(0, 0, 0), _td = V(0, 0, 0), _te = V(0, 0, 0), _tz = V(0, 0, 0), _tq = new THREE.Quaternion();
export const Versus = {
  id: 'versus', scene, camera: F[0].cam,
  howto: {
    title: 'Saber Versus', color: '#ff3a5a', pose: 'sword', players: 2,
    phone: 'Saber Versus: hold the phone like a sword handle, top edge pointing at the other player',
    lines: [
      'Two players, two phones. The screen splits: Player 1 on the left, Player 2 on the right.',
      'Hold your phone like a sword handle, top edge pointing forward. Your saber copies it exactly.',
      'Swing through the other fighter to score. Slow touches don\u2019t count: it has to be a real swing.',
      'Block by holding your saber across their swing: flat against a strike from above, upright against one from the side. 5 hits wins a round, best of 3.'
    ]
  },
  render() {
    const { W, H } = view, w = Math.floor(W / 2);
    if (this.online) { const c = F[this.me].cam; c.aspect = W / H; c.updateProjectionMatrix(); renderer.render(scene, c); return; }
    renderer.setScissorTest(true);
    for (const f of F) {
      const x = f.i * w;
      renderer.setViewport(x, 0, w, H); renderer.setScissor(x, 0, w, H);
      f.cam.aspect = w / H; f.cam.updateProjectionMatrix();
      renderer.render(scene, f.cam);
    }
    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
  },
  enter() {
    Object.assign(this, { state: 'wait', t: 0, score: [0, 0], rounds: [0, 0], round: 1, cool: [0, 0], inv: [0, 0], flash: [0, 0], shake: [0, 0], clashCool: 0, winner: -1, hits: 0, clashes: 0 });
    for (const f of F) { this.poseFighter(f, 0, true); }
    sparks.clear();
  },
  ready() { return players[1].active; },
  begin() {
    audio();
    if (AC && master && !this.hums) this.hums = [new Hum(AC, master, 78), new Hum(AC, master, 96)];
    this.state = this.ready() ? 'count' : 'wait'; this.t = 2.6;
  },
  onJoin(n) { if (n === 1 && this.state === 'wait') { this.state = 'count'; this.t = 2.6; } },
  onLeave(n) { if (n === 1 && this.state !== 'over') { this.state = 'wait'; } },
  exit() { if (this.hums) { this.hums.forEach(h => h.stop()); this.hums = null; } },
  press(k) {
    if (this.state === 'over') { if (k === 'a') { this.enter(); this.begin(); } else go(games.menu); return; }
    if (k === 'b') go(games.menu);
  },
  pressP(n, k) { if (n === 1 && k === 'a' && this.state === 'over') { this.enter(); this.begin(); } },
  poseFighter(f, dt, snap) {
    if (this.online && f.i !== this.me) return this.poseRemote(f, dt);
    const p = players[this.online ? 0 : f.i];
    f.qPrev.copy(f.q); f.hPrev.copy(f.h);
    // world orientation = this fighter's facing * phone orientation (raw, 1:1)
    f.q.copy(f.rot).multiply(p.q);
    const fl = _f.set(0, 0, -1).applyQuaternion(p.q);           // in the fighter's own frame
    f.speed = p.speed;
    // a fast swing steps the hand forward (a lunge) so you can reach; it settles back when you slow down
    const want = clamp((p.speed - 150) / 500, 0, 1) * .3;
    f.lunge = lerp(f.lunge, want, 1 - Math.exp(-(want > f.lunge ? 18 : 5) * dt));
    _a.set(HAND0.x + clamp(fl.x, -1, 1) * .24, HAND0.y + clamp(fl.y, -.6, 1) * .22, HAND0.z - f.lunge - Math.max(0, -fl.z) * .06);
    // block: hold the saber across a coming swing and your arm moves to meet it
    guardHand(f.guard || (f.guard = newGuard()), _a, fl, p.speed, dt || .001, this.threat(f, fl, _a, p.speed));
    toWorld(f, _a, f.h);
    if (snap) { f.hPrev.copy(f.h); f.qPrev.copy(f.q); }
    this.dressFighter(f, dt);
    if (this.hums) this.hums[f.i].set(this.state === 'fight' ? p.speed : p.speed * .4);
  },
  // the point of the other blade to meet, in f's own frame, or null when they aren't swinging across your blade
  threat(f, dir, hand, speed) {
    const o = F[1 - f.i];
    if (this.state !== 'fight' || o.speed < 220 || speed > 220) return null;
    _tq.copy(f.rot).invert();
    _ta.copy(o.h).sub(f.pos).applyQuaternion(_tq);
    _td.set(0, 0, -1).applyQuaternion(o.q).applyQuaternion(_tq);
    if (Math.abs(_td.dot(dir)) > .65 || Math.hypot(dir.x, dir.y) < .7) return null;
    _tb.copy(_ta).addScaledVector(_td, BL);
    const r = segSeg(_ta, _tb, _tc.copy(hand).add(f.guard ? f.guard.off : _tz), _te.copy(_tc).addScaledVector(dir, BL));
    return r.d < 1 ? r.a : null;
  },
  // saber, glow, arm and camera from the fighter's current hand + orientation
  dressFighter(f, dt) {
    f.saber.position.copy(f.h); f.saber.quaternion.copy(f.q);
    f.light.position.copy(_e.set(0, 0, -1).applyQuaternion(f.q)).multiplyScalar(.6).add(f.h);
    // arm from shoulder to hand
    const sh = toWorld(f, f.shoulderL, _b), len = sh.distanceTo(f.h);
    f.arm.position.addVectors(sh, f.h).multiplyScalar(.5); f.arm.scale.set(1, len, 1);
    f.arm.quaternion.setFromUnitVectors(_c.set(0, 1, 0), _d.subVectors(f.h, sh).normalize());
    // first-person camera just behind and above the hand side, looking at the other fighter
    const o = F[1 - f.i], sh2 = this.shake[f.i] * .05;
    toWorld(f, _a.set(0, 1.62, .42), _g).add(_c.set(rand(-1, 1) * sh2, rand(-1, 1) * sh2, 0));
    f.cam.position.copy(_g); f.cam.lookAt(_d.copy(o.pos).setY(1.18));
  },
  idle(dt) { for (const f of F) this.poseFighter(f, dt); },
  update(dt) {
    this.t -= dt;
    for (const f of F) this.poseFighter(f, dt);
    if (this.online && this.netUpdate(dt)) return;
    for (let i = 0; i < 2; i++) { this.cool[i] -= dt; this.inv[i] -= dt; this.flash[i] = Math.max(0, this.flash[i] - dt * 2.5); this.shake[i] = Math.max(0, this.shake[i] - dt * 3); }
    this.clashCool -= dt;
    sparks.update(dt);
    if (this.state === 'wait') return;
    if (this.online && this.role === 'guest') { if (this.state === 'fight') this.sweep(); return; }   // the host runs the match
    if (this.state === 'count') { if (this.t <= 0) { this.state = 'fight'; sfx.go && sfx.go(); tone(880, .15, { vol: .25 }); } return; }
    if (this.state === 'point') { if (this.t <= 0) this.state = 'fight'; return; }
    if (this.state === 'roundEnd') {
      if (this.t <= 0) {
        if (Math.max(...this.rounds) >= 2) this.finish();
        else { this.round++; this.score = [0, 0]; this.state = 'count'; this.t = 2.2; }
      }
      return;
    }
    if (this.state !== 'fight') return;
    this.sweep();
  },
  sweep() {
    // sweep both blades through the frame in small steps
    const A1 = V(0, 0, 0), B1 = V(0, 0, 0), A2 = V(0, 0, 0), B2 = V(0, 0, 0);
    const N = 5;
    for (let s = 1; s <= N; s++) {
      const k = s / N;
      bladeAt(F[0], k, A1, B1); bladeAt(F[1], k, A2, B2);
      // clash
      if (this.clashCool <= 0) {
        const c = segSeg(A1, B1, A2, B2);
        if (c.d < CLASH_D && Math.max(F[0].speed, F[1].speed) > 90) { this.clash(c.a.add(c.b).multiplyScalar(.5)); return; }
      }
      // hits
      for (const [i, a, b] of [[0, A1, B1], [1, A2, B2]]) {
        if (this.online && i !== this.me) continue;            // online: each TV judges its own blade
        const o = F[1 - i];
        if (this.cool[i] > 0 || this.inv[1 - i] > 0 || F[i].speed < HIT_SPEED) continue;
        const bodyA = _c.set(o.pos.x, .72, o.pos.z), bodyB = _d.set(o.pos.x, 1.74, o.pos.z);
        const r = segSeg(a, b, bodyA, bodyB);
        if (r.d < HIT_R) { this.hit(i, r.b); return; }
      }
    }
  },
  clash(at, fromNet) {
    if (this.online && !fromNet) tvSend({ t: 'clash', at: at.toArray().map(v => +v.toFixed(3)) });
    this.clashCool = .35; this.cool = [.65, .65]; this.clashes++;
    sfx.clang(); noise(.12, { f: 5200, type: 'highpass', vol: .5 }); tone(2000, .25, { vol: .1, f2: 1300 });
    buzz(70, 0); if (!this.online) buzz(70, 1);
    sparks.spawn(at, 50, ['#ffffff', '#ffe08a', '#ff9aaa', '#9fd0ff'], 5, .03, -6, .6);
    for (let i = 0; i < 2; i++) { this.shake[i] = .4; const s = this.scr(i, at); if (s && !s.behind) pop(s.x, s.y - 40, 'Clash!', '#ffffff', 40); }
  },
  // screen position for player i's view (online: only your own view exists)
  scr(i, p) {
    if (!this.online) return halfScreen(i, p);
    if (i !== this.me) return null;
    _ndc.copy(p).project(F[i].cam);
    return { x: (_ndc.x + 1) / 2 * view.W, y: (1 - _ndc.y) / 2 * view.H, behind: _ndc.z > 1 };
  },
  hit(i, at) {
    if (this.online && this.role === 'guest') {           // ask the host; it keeps the score
      this.cool[i] = .6; tvSend({ t: 'claim', at: at.toArray().map(v => +v.toFixed(3)) }); return;
    }
    this.hitFx(i, at);
    if (this.score[i] >= 5) {
      this.rounds[i]++; this.state = 'roundEnd'; this.t = 2.6; this.roundWinner = i;
      sfx.cheer(); if (!this.online || i === this.me) buzz(400, 0);
    } else { this.state = 'point'; this.t = .5; }
    if (this.online) { tvSend({ t: 'hit', i, at: at.toArray().map(v => +v.toFixed(3)) }); this.sync(); }
  },
  hitFx(i, at) {
    const v = 1 - i;
    this.score[i]++; this.hits++;
    this.cool[i] = .6; this.inv[v] = .8; this.flash[v] = 1; this.shake[v] = 1;
    sfx.boom(); noise(.18, { f: 900, vol: .5 }); tone(160, .2, { vol: .35, f2: 70 });
    if (this.online) buzz(i === this.me ? 40 : 280, 0); else { buzz(40, i); buzz(280, v); }
    sparks.spawn(at, 60, ['#ffffff', PCOLORS[i], '#ffd84a'], 4, .035, -5, .7);
    const s = this.scr(i, at); if (s) pop(s.x, Math.min(s.y, view.H * .6) - 30, 'Hit!', PCOLORS[i], 56);
    if (!this.online) pop(v * view.W / 2 + view.W / 4, view.H * .4, 'Ouch!', '#ff8c8c', 50);
    else if (v === this.me) pop(view.W / 2, view.H * .4, 'Ouch!', '#ff8c8c', 56);
  },
  finish() {
    this.state = 'over'; this.winner = this.rounds[0] > this.rounds[1] ? 0 : 1;
    store.set('versus', (store.get('versus') || 0) + 1);
    sfx.cheer();
    if (this.online) { players[0].send({ t: 'hint', text: this.winner === this.me ? 'You win! A for a rematch' : 'Good fight! A for a rematch' }); this.sync(); }
    else for (let i = 0; i < 2; i++) players[i].send({ t: 'hint', text: i === this.winner ? 'You win! Player 1: A for a rematch' : 'Good fight! Player 1: A for a rematch' });
  },
  draw2d(t) {
    const { W, H } = view, w = W / 2;
    // divider
    ctx.fillStyle = '#05060d'; ctx.fillRect(w - 3, 0, 6, H);
    for (let i = 0; i < 2; i++) {
      const x0 = i * w, cx = x0 + w / 2;
      if (this.flash[i] > 0) { ctx.fillStyle = `rgba(255,40,40,${this.flash[i] * .35})`; ctx.fillRect(x0, 0, w, H); }
      // label + hits as pips
      ctx.fillStyle = 'rgba(5,8,20,.6)'; rrect(cx - w * .3, H * .025, w * .6, H * .09, 18); ctx.fill();
      text('Player ' + (i + 1), cx - w * .27, H * .07, H * .036, PCOLORS[i], 'left', 800, 0);
      for (let k = 0; k < 5; k++) {
        const px = cx + w * .02 + k * H * .04, py = H * .07;
        ctx.fillStyle = k < this.score[i] ? PCOLORS[i] : 'rgba(255,255,255,.18)';
        ctx.beginPath(); ctx.arc(px, py, H * .013, 0, 7); ctx.fill();
      }
      for (let k = 0; k < this.rounds[i]; k++) text('★', cx + w * .24 + k * H * .035, H * .072, H * .03, '#ffd84a');
    }
    text('Round ' + this.round, w, H * .155, H * .026, '#cfe0f5', 'center', 700, 5);
    if (this.state === 'wait') {
      ctx.fillStyle = 'rgba(5,8,20,.82)'; rrect(w + w * .08, H * .32, w * .84, H * .3, 24); ctx.fill();
      text('Waiting for Player 2', w * 1.5, H * .4, H * .048, '#3fa9ff');
      text('Open the link on a second phone', w * 1.5, H * .47, H * .03, '#cfe0f5', 'center', 600);
      text('and enter code ' + (window.__swingCode ? window.__swingCode() : ''), w * 1.5, H * .52, H * .03, '#ffd84a', 'center', 700);
    } else if (this.state === 'count') {
      const n = Math.ceil(this.t);
      for (let i = 0; i < 2; i++) text(n > 0 ? String(n) : 'Fight!', i * w + w / 2, H * .45, H * .16, '#fff', 'center', 800, 10);
    } else if (this.state === 'roundEnd') {
      const r = this.roundWinner;
      for (let i = 0; i < 2; i++) text(i === r ? 'Round won!' : 'Round lost', i * w + w / 2, H * .45, H * .07, i === r ? PCOLORS[i] : '#cfe0f5', 'center', 800, 8);
    } else if (this.state === 'over') {
      ctx.fillStyle = 'rgba(5,8,20,.78)'; ctx.fillRect(0, 0, W, H);
      text('Player ' + (this.winner + 1) + ' wins!', w, H * .38, H * .11, PCOLORS[this.winner], 'center', 800, 12);
      text(this.rounds[0] + ' – ' + this.rounds[1] + ' in rounds  ·  ' + this.hits + ' hits  ·  ' + this.clashes + ' clashes', w, H * .5, H * .035, '#cfe0f5', 'center', 600, 5);
      text('A: rematch   ·   B: menu', w, H * .62, H * .04, '#fff', 'center', 700, 6);
    }
  }
};

// ---------- Online Versus: two TVs in different places, one phone each ----------
// No server of our own: the guest TV connects to the host TV's room code through the same public routes the
// phones use. Each TV streams its fighter's pose; each TV judges its own blade; the host keeps the score.
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const rbuf = { buf: [], offs: [], offMin: 0, jit: 30, lastJit: 0, rt: null, rtLast: 0 };
function resetRemote() { Object.assign(rbuf, { buf: [], offs: [], offMin: 0, jit: 30, lastJit: 0, rt: null, rtLast: 0 }); }
function pushRemote(m) {
  const recv = performance.now(), off = recv - m.ts;
  rbuf.offs.push([recv, off]);
  while (rbuf.offs.length && recv - rbuf.offs[0][0] > 4000) rbuf.offs.shift();
  let mn = Infinity; for (const o of rbuf.offs) if (o[1] < mn) mn = o[1];
  rbuf.offMin = mn;
  const last = rbuf.buf[rbuf.buf.length - 1];
  if (last && m.ts <= last.ts) return;
  rbuf.buf.push({ ts: m.ts, q: new THREE.Quaternion().fromArray(m.q), h: new THREE.Vector3().fromArray(m.h), s: m.s });
  while (rbuf.buf.length > 2 && m.ts - rbuf.buf[1].ts > 1500) rbuf.buf.shift();
  if (recv - rbuf.lastJit > 300) {
    rbuf.lastJit = recv;
    const ex = rbuf.offs.map(o => o[1] - mn).sort((x, y) => x - y);
    rbuf.jit = ex[Math.floor(ex.length * .9)] || 0;
  }
}
function remoteAt(q, h) {
  const B = rbuf.buf; if (!B.length) return null;
  const delay = clamp(rbuf.jit + 12, 25, 220), now = performance.now(), target = now - rbuf.offMin - delay;
  if (rbuf.rt == null || Math.abs(target - rbuf.rt) > 300) rbuf.rt = target;
  else rbuf.rt += (now - rbuf.rtLast) * (1 + clamp((target - rbuf.rt) / 300, -.1, .1));
  rbuf.rtLast = now;
  let i = B.length - 1; while (i > 0 && B[i].ts > rbuf.rt) i--;
  const a = B[i], b = B[i + 1];
  if (b) { const k = clamp((rbuf.rt - a.ts) / (b.ts - a.ts), 0, 1); q.slerpQuaternions(a.q, b.q, k); h.lerpVectors(a.h, b.h, k); return lerp(a.s, b.s, k); }
  q.copy(a.q); h.copy(a.h); return a.s;
}

export const Online = Object.assign(Object.create(Versus), {
  id: 'online', online: true, me: 0, role: null,
  howto: {
    title: 'Online Versus', color: '#b06aff', pose: 'sword', players: 1,
    phone: 'Online Versus: hold the phone like a sword handle, top edge pointing at your TV',
    lines: [
      'Saber Versus against a friend in another place: each of you needs a TV (or laptop) with this page open, and a phone.',
      'One of you picks Host and sends the code (or the link). The other picks Join and enters it.',
      'Hold your phone like a sword handle, top edge at your TV. Swing through the other fighter to score; blades that meet clash.',
      'Best of 3 rounds, 5 hits each. The connection goes through free public services, so there\u2019s no account or server.'
    ]
  },
  pendingJoin: '',
  enter() {
    Versus.enter.call(this);
    Object.assign(this, { state: 'online', role: null, me: 0, hover: -1, typed: '', note: '', helloT: 0, sendT: 0, syncT: 0, connT: 0 });
    resetRemote();
  },
  begin() {
    audio();
    if (AC && master && !this.hums) this.hums = [new Hum(AC, master, 78), new Hum(AC, master, 96)];
    if (this.pendingJoin) { const c = this.pendingJoin; this.pendingJoin = ''; this.join(c); }
  },
  exit() { if (this.role) tvSend({ t: 'bye' }); setTvHandler(null); Versus.exit.call(this); this.role = null; },
  // ---- lobby ----
  buttons() {
    const { W, H } = view, w = W * .26, h = H * .26;
    return [{ id: 'host', x: W / 2 - w - W * .03, y: H * .38, w, h }, { id: 'join', x: W / 2 + W * .03, y: H * .38, w, h }];
  },
  keys() {
    const { W, H } = view, cols = 8, kw = Math.min(W * .075, H * .11), gap = kw * .14;
    const x0 = (W - (cols * kw + (cols - 1) * gap)) / 2, y0 = H * .42;
    const ks = ALPHA.split('').map((ch, i) => ({ ch, x: x0 + (i % cols) * (kw + gap), y: y0 + Math.floor(i / cols) * (kw + gap), w: kw, h: kw }));
    const yb = y0 + 3 * (kw + gap);
    ks.push({ ch: '⌫', x: x0, y: yb, w: kw * 2 + gap, h: kw * .8 }, { ch: 'Back', x: x0 + (cols - 2) * (kw + gap), y: yb, w: kw * 2 + gap, h: kw * .8 });
    return ks;
  },
  host() {
    this.role = 'host'; this.me = 0; this.state = 'hosting'; this.note = '';
    tvHost(); setTvHandler(m => this.onNet(m)); resetRemote();
  },
  join(c) {
    this.role = 'guest'; this.me = 1; this.state = 'connecting'; this.joinCode = c; this.connT = 0; this.helloT = 0; this.note = '';
    tvJoin(c); setTvHandler(m => this.onNet(m)); resetRemote();
  },
  startMatch() {
    Object.assign(this, { score: [0, 0], rounds: [0, 0], round: 1, cool: [0, 0], inv: [0, 0], winner: -1, hits: 0, clashes: 0, state: 'count', t: 3 });
    for (const f of F) this.poseFighter(f, 0, true);
    players[0].send({ t: 'hint', text: 'You are the ' + (this.me ? 'blue' : 'red') + ' fighter. Swing through them to score!' });
    sfx.cheer();
  },
  press(k) {
    const s = this.state;
    if (s === 'online') {
      if (k === 'b') { go(games.menu); return; }
      const b = this.buttons().find(b => inp.x > b.x && inp.x < b.x + b.w && inp.y > b.y && inp.y < b.y + b.h);
      if (b && b.id === 'host') this.host(); else if (b) { this.state = 'joining'; this.typed = ''; }
    } else if (s === 'joining') {
      if (k === 'b') { if (this.typed) this.typed = this.typed.slice(0, -1); else this.state = 'online'; return; }
      const key = this.keys().find(q => inp.x > q.x && inp.x < q.x + q.w && inp.y > q.y && inp.y < q.y + q.h);
      if (key) this.typeKey(key.ch);
    } else if (s === 'hosting' || s === 'connecting' || s === 'lost') {
      if (k === 'b') { setTvHandler(null); this.role = null; this.state = 'online'; }
      if (k === 'a' && s === 'lost') { setTvHandler(null); this.enter(); }
    } else if (s === 'over') {
      if (k === 'a') { if (this.role === 'host') this.startMatch(); else tvSend({ t: 'rematch' }); this.note = this.role === 'host' ? '' : 'Asked for a rematch…'; }
      else { setTvHandler(null); go(games.menu); }
    } else if (k === 'b') { setTvHandler(null); go(games.menu); }
  },
  pressP() {},
  onKey(k) {
    if (this.state !== 'joining') return;
    if (/^[a-z]$/.test(k) && ALPHA.includes(k.toUpperCase())) this.typeKey(k.toUpperCase());
  },
  typeKey(ch) {
    if (ch === 'Back') { this.state = 'online'; return; }
    if (ch === '⌫') { this.typed = this.typed.slice(0, -1); return; }
    if (this.typed.length < 4) { this.typed += ch; sfx.blip(); }
    if (this.typed.length === 4) {
      if (this.typed === roomCode()) { this.note = 'That\u2019s this TV\u2019s own code. Enter the other TV\u2019s code.'; this.typed = ''; return; }
      this.join(this.typed);
    }
  },
  onJoin() {}, onLeave() {},
  // ---- network ----
  onNet(m) {
    if (m.t === 'pose') { pushRemote(m); return; }
    if (m.t === 'hello' && this.role === 'host') {
      tvSend({ t: 'welcome' });
      if (this.state === 'hosting' || this.state === 'lost') this.startMatch();
      return;
    }
    if (m.t === 'welcome' && this.role === 'guest' && (this.state === 'connecting' || this.state === 'lost')) { this.startMatch(); return; }
    if (m.t === 'busy' && this.role === 'guest') { this.note = 'That TV is already playing someone.'; setTvHandler(null); this.role = null; this.state = 'online'; return; }
    if (m.t === 'bye') { this.state = 'lost'; this.note = 'Your opponent left.'; return; }
    if (m.t === 'clash') { if (this.clashCool <= 0) this.clash(new THREE.Vector3().fromArray(m.at), true); return; }
    if (m.t === 'claim' && this.role === 'host') {
      // the guest says their blade hit us: accept it if the match allows it right now
      if (this.state === 'fight' && this.inv[0] <= 0 && this.cool[1] <= 0 && this.clashCool <= -.1) Versus.hit.call(this, 1, new THREE.Vector3().fromArray(m.at));
      return;
    }
    if (m.t === 'hit' && this.role === 'guest') { this.hitFx(m.i, new THREE.Vector3().fromArray(m.at)); return; }
    if (m.t === 'sync' && this.role === 'guest') {
      const was = this.state;
      Object.assign(this, { state: m.st, t: m.tt, score: m.sc, rounds: m.rd, round: m.r, winner: m.w, roundWinner: m.rw, hits: m.h, clashes: m.c });
      if (was !== m.st) {
        if (m.st === 'fight' && was === 'count') tone(880, .15, { vol: .25 });
        if (m.st === 'roundEnd' || m.st === 'over') sfx.cheer();
        if (m.st === 'over') players[0].send({ t: 'hint', text: m.w === this.me ? 'You win! A for a rematch' : 'Good fight! A for a rematch' });
      }
      return;
    }
    if (m.t === 'rematch' && this.role === 'host' && this.state === 'over') this.startMatch();
  },
  sync() {
    if (this.role !== 'host') return;
    tvSend({ t: 'sync', st: this.state, tt: +this.t.toFixed(2), sc: this.score, rd: this.rounds, r: this.round, w: this.winner, rw: this.roundWinner, h: this.hits, c: this.clashes });
  },
  // returns true when the match logic should not run this frame
  netUpdate(dt) {
    const st = this.state, now = performance.now(), info = tvInfo();
    if (st === 'online' || st === 'joining') {
      const list = st === 'online' ? this.buttons() : this.keys();
      const h = list.findIndex(b => inp.x > b.x && inp.x < b.x + b.w && inp.y > b.y && inp.y < b.y + b.h);
      if (h !== this.hover && h >= 0) sfx.blip(); this.hover = h;
      return true;
    }
    if (st === 'connecting') {
      this.connT += dt; this.helloT -= dt;
      if (this.helloT <= 0) { this.helloT = .4; tvSend({ t: 'hello' }); }
      if (this.connT > 16) { this.note = 'Couldn\u2019t reach TV ' + this.joinCode + '. Check the code, and that it\u2019s on the Host screen.'; setTvHandler(null); this.role = null; this.state = 'online'; }
      return true;
    }
    if (st === 'hosting') return true;
    // in a match: stream my fighter, keep the guest in step, watch the link
    const f = F[this.me];
    this.sendT -= dt;
    if (this.sendT <= 0) {
      this.sendT = info.direct ? .015 : .032;
      tvSend({ t: 'pose', ts: Math.round(now * 10) / 10, q: f.q.toArray().map(v => +v.toFixed(4)), h: f.h.toArray().map(v => +v.toFixed(3)), s: Math.round(f.speed) });
    }
    if (this.role === 'host') { this.syncT -= dt; if (this.syncT <= 0) { this.syncT = .1; this.sync(); } }
    if (st !== 'lost' && now - info.last > 5000) { this.state = 'lost'; this.note = 'Lost the connection to the other TV.'; if (this.role === 'guest') { this.connT = 0; } }
    if (st === 'lost') {
      // keep knocking; the match restarts when the other side answers
      this.helloT -= dt; if (this.role === 'guest' && this.helloT <= 0) { this.helloT = .6; tvSend({ t: 'hello' }); }
      return true;
    }
    return false;
  },
  poseRemote(f, dt) {
    f.qPrev.copy(f.q); f.hPrev.copy(f.h);
    const s = remoteAt(f.q, f.h);
    if (s == null) {      // nothing yet: hold a guard pose
      f.q.copy(f.rot).multiply(_q.setFromAxisAngle(_c.set(1, 0, 0), 25 * D2R)); toWorld(f, _a.copy(HAND0), f.h);
      f.speed = 0;
    } else f.speed = s;
    this.dressFighter(f, dt);
    if (this.hums) this.hums[f.i].set(this.state === 'fight' ? f.speed : f.speed * .4);
  },
  // ---- HUD ----
  draw2d(t) {
    const { W, H } = view, st = this.state;
    if (st === 'online' || st === 'joining' || st === 'hosting' || st === 'connecting') {
      ctx.fillStyle = 'rgba(5,6,13,.82)'; ctx.fillRect(0, 0, W, H);
      text('Online Versus', W / 2, H * .13, H * .09, '#b06aff', 'center', 800, 12);
      if (st === 'online') {
        text('Play Saber Versus against a friend on another TV, anywhere', W / 2, H * .23, H * .034, '#cfe0f5', 'center', 600, 5);
        this.buttons().forEach((b, i) => {
          const on = i === this.hover;
          ctx.fillStyle = on ? (i ? '#3fa9ff' : '#ff3a5a') : 'rgba(255,255,255,.1)'; rrect(b.x, b.y, b.w, b.h, 24); ctx.fill();
          ctx.lineWidth = 3; ctx.strokeStyle = i ? '#3fa9ff' : '#ff3a5a'; rrect(b.x, b.y, b.w, b.h, 24); ctx.stroke();
          text(i ? 'Join' : 'Host', b.x + b.w / 2, b.y + b.h * .42, b.h * .3, '#fff', 'center', 800);
          text(i ? 'Enter your friend\u2019s code' : 'Get a code to send', b.x + b.w / 2, b.y + b.h * .74, b.h * .1, 'rgba(255,255,255,.85)', 'center', 600);
        });
        text('B goes back', W / 2, H * .75, H * .028, '#8fb0d6', 'center', 600, 5);
      } else if (st === 'joining') {
        text('Enter the code shown on your friend\u2019s TV', W / 2, H * .23, H * .036, '#cfe0f5', 'center', 600, 5);
        for (let i = 0; i < 4; i++) {
          const x = W / 2 + (i - 1.5) * H * .1;
          ctx.fillStyle = 'rgba(255,255,255,.1)'; rrect(x - H * .04, H * .28, H * .08, H * .09, 12); ctx.fill();
          text(this.typed[i] || '', x, H * .325, H * .06, '#ffd84a', 'center', 800);
        }
        this.keys().forEach((k, i) => {
          const on = i === this.hover;
          ctx.fillStyle = on ? '#b06aff' : 'rgba(255,255,255,.12)'; rrect(k.x, k.y, k.w, k.h, 10); ctx.fill();
          text(k.ch, k.x + k.w / 2, k.y + k.h / 2, k.h * (k.ch.length > 1 ? .32 : .5), '#fff', 'center', 800);
        });
        text('Point and press A (or type on a keyboard) · B deletes', W / 2, H * .9, H * .026, '#8fb0d6', 'center', 600, 5);
      } else if (st === 'hosting') {
        text('Tell your friend to open', W / 2, H * .27, H * .036, '#cfe0f5', 'center', 600, 5);
        text(location.host + location.pathname.replace(/index\.html$/, ''), W / 2, H * .34, H * .04, '#fff', 'center', 700, 5);
        text('on their TV, pick Online Versus → Join, and enter', W / 2, H * .41, H * .036, '#cfe0f5', 'center', 600, 5);
        text(roomCode(), W / 2, H * .55, H * .17, '#ffd84a', 'center', 800, 14);
        text('Or send them this link: ' + location.href.split('#')[0] + '#vs=' + roomCode(), W / 2, H * .68, H * .026, '#b9a8ff', 'center', 600, 5);
        text('Waiting for them' + '.'.repeat(1 + Math.floor(t * 2) % 3), W / 2, H * .78, H * .035, '#fff', 'center', 700, 5);
        text('B cancels', W / 2, H * .9, H * .026, '#8fb0d6', 'center', 600, 5);
      } else {
        text('Connecting to TV ' + this.joinCode + '.'.repeat(1 + Math.floor(t * 2) % 3), W / 2, H * .45, H * .05, '#fff', 'center', 700, 6);
        text('B cancels', W / 2, H * .9, H * .026, '#8fb0d6', 'center', 600, 5);
      }
      if (this.note) text(this.note, W / 2, H * .96, H * .03, '#ff8c8c', 'center', 700, 5);
      if (st === 'online' || st === 'joining') pointer('#ffd84a');
      return;
    }
    // match HUD: you on the left, them on the right
    const me = this.me, op = 1 - me;
    if (this.flash[me] > 0) { ctx.fillStyle = `rgba(255,40,40,${this.flash[me] * .35})`; ctx.fillRect(0, 0, W, H); }
    for (const [i, x0, label] of [[me, W * .03, 'You'], [op, W * .97 - W * .3, 'Them']]) {
      ctx.fillStyle = 'rgba(5,8,20,.6)'; rrect(x0, H * .025, W * .3, H * .09, 18); ctx.fill();
      text(label, x0 + W * .02, H * .07, H * .036, PCOLORS[i], 'left', 800, 0);
      for (let k = 0; k < 5; k++) { ctx.fillStyle = k < this.score[i] ? PCOLORS[i] : 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(x0 + W * .1 + k * H * .04, H * .07, H * .013, 0, 7); ctx.fill(); }
      for (let k = 0; k < this.rounds[i]; k++) text('★', x0 + W * .1 + 5 * H * .04 + k * H * .035, H * .072, H * .03, '#ffd84a');
    }
    text('Round ' + this.round + (tvInfo().direct ? '' : '  ·  via relay'), W / 2, H * .07, H * .028, '#cfe0f5', 'center', 700, 5);
    if (st === 'count') { const n = Math.ceil(this.t); text(n > 0 ? String(n) : 'Fight!', W / 2, H * .45, H * .18, '#fff', 'center', 800, 10); }
    else if (st === 'roundEnd') text(this.roundWinner === me ? 'Round won!' : 'Round lost', W / 2, H * .45, H * .09, this.roundWinner === me ? PCOLORS[me] : '#cfe0f5', 'center', 800, 8);
    else if (st === 'over') {
      ctx.fillStyle = 'rgba(5,8,20,.78)'; ctx.fillRect(0, 0, W, H);
      text(this.winner === me ? 'You win!' : 'They win!', W / 2, H * .38, H * .12, this.winner === me ? PCOLORS[me] : PCOLORS[op], 'center', 800, 12);
      text(this.rounds[me] + ' – ' + this.rounds[op] + ' in rounds  ·  ' + this.hits + ' hits  ·  ' + this.clashes + ' clashes', W / 2, H * .5, H * .035, '#cfe0f5', 'center', 600, 5);
      text('A: rematch   ·   B: menu', W / 2, H * .62, H * .04, '#fff', 'center', 700, 6);
      if (this.note) text(this.note, W / 2, H * .7, H * .03, '#b9a8ff', 'center', 600, 5);
    } else if (st === 'lost') {
      ctx.fillStyle = 'rgba(5,8,20,.8)'; ctx.fillRect(0, 0, W, H);
      text(this.note || 'Connection lost', W / 2, H * .42, H * .05, '#ff8c8c', 'center', 800, 8);
      text(this.role === 'guest' ? 'Trying to reconnect…  ·  A: start over  ·  B: back' : 'Waiting for them to come back…  ·  A: start over  ·  B: back', W / 2, H * .52, H * .032, '#cfe0f5', 'center', 600, 5);
    }
  }
});
