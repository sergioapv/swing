// Saber Versus: two phones, two sabers, split screen. Each half is one player's view.
// Your saber copies your phone 1:1 (like Beat Slash). Swing through the other player's body to score;
// blades that meet clash and bounce. 5 hits wins a round, best of 3 rounds.
import { THREE, view, ctx, inp, players, sfx, buzz, go, games, text, rrect, pop, Particles, canvasTex,
  store, clamp, lerp, rand, D2R, AC, master, audio, renderer, tone, noise, PCOLORS } from './core.js?v=11';
import { makeSaber, segSeg, Hum } from './saber.js?v=11';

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

export const Versus = {
  id: 'versus', scene, camera: F[0].cam,
  howto: {
    title: 'Saber Versus', color: '#ff3a5a', pose: 'sword', players: 2,
    phone: 'Saber Versus: hold the phone like a sword handle, top edge pointing at the other player',
    lines: [
      'Two players, two phones. The screen splits: Player 1 on the left, Player 2 on the right.',
      'Hold your phone like a sword handle, top edge pointing forward. Your saber copies it exactly.',
      'Swing through the other fighter to score. Slow touches don\u2019t count: it has to be a real swing.',
      'When blades meet they clash and bounce. 5 hits wins a round, best of 3.'
    ]
  },
  render() {
    const { W, H } = view, w = Math.floor(W / 2);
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
    const p = players[f.i];
    f.qPrev.copy(f.q); f.hPrev.copy(f.h);
    // world orientation = this fighter's facing * phone orientation (raw, 1:1)
    f.q.copy(f.rot).multiply(p.q);
    const fl = _f.set(0, 0, -1).applyQuaternion(p.q);           // in the fighter's own frame
    f.speed = p.speed;
    // a fast swing steps the hand forward (a lunge) so you can reach; it settles back when you slow down
    const want = clamp((p.speed - 150) / 500, 0, 1) * .3;
    f.lunge = lerp(f.lunge, want, 1 - Math.exp(-(want > f.lunge ? 18 : 5) * dt));
    _a.set(HAND0.x + clamp(fl.x, -1, 1) * .24, HAND0.y + clamp(fl.y, -.6, 1) * .22, HAND0.z - f.lunge - Math.max(0, -fl.z) * .06);
    toWorld(f, _a, f.h);
    if (snap) { f.hPrev.copy(f.h); f.qPrev.copy(f.q); }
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
    if (this.hums) this.hums[f.i].set(this.state === 'fight' ? p.speed : p.speed * .4);
  },
  idle(dt) { for (const f of F) this.poseFighter(f, dt); },
  update(dt) {
    this.t -= dt;
    for (const f of F) this.poseFighter(f, dt);
    for (let i = 0; i < 2; i++) { this.cool[i] -= dt; this.inv[i] -= dt; this.flash[i] = Math.max(0, this.flash[i] - dt * 2.5); this.shake[i] = Math.max(0, this.shake[i] - dt * 3); }
    this.clashCool -= dt;
    sparks.update(dt);
    if (this.state === 'wait') return;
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
        const o = F[1 - i];
        if (this.cool[i] > 0 || this.inv[1 - i] > 0 || F[i].speed < HIT_SPEED) continue;
        const bodyA = _c.set(o.pos.x, .72, o.pos.z), bodyB = _d.set(o.pos.x, 1.74, o.pos.z);
        const r = segSeg(a, b, bodyA, bodyB);
        if (r.d < HIT_R) { this.hit(i, r.b); return; }
      }
    }
  },
  clash(at) {
    this.clashCool = .35; this.cool = [.65, .65]; this.clashes++;
    sfx.clang(); noise(.12, { f: 5200, type: 'highpass', vol: .5 }); tone(2000, .25, { vol: .1, f2: 1300 });
    buzz(70, 0); buzz(70, 1);
    sparks.spawn(at, 50, ['#ffffff', '#ffe08a', '#ff9aaa', '#9fd0ff'], 5, .03, -6, .6);
    for (let i = 0; i < 2; i++) { this.shake[i] = .4; const s = halfScreen(i, at); if (!s.behind) pop(s.x, s.y - 40, 'Clash!', '#ffffff', 40); }
  },
  hit(i, at) {
    const v = 1 - i;
    this.score[i]++; this.hits++;
    this.cool[i] = .6; this.inv[v] = .8; this.flash[v] = 1; this.shake[v] = 1;
    sfx.boom(); noise(.18, { f: 900, vol: .5 }); tone(160, .2, { vol: .35, f2: 70 });
    buzz(40, i); buzz(280, v);
    sparks.spawn(at, 60, ['#ffffff', PCOLORS[i], '#ffd84a'], 4, .035, -5, .7);
    const s = halfScreen(i, at); pop(s.x, Math.min(s.y, view.H * .6) - 30, 'Hit!', PCOLORS[i], 56);
    pop(v * view.W / 2 + view.W / 4, view.H * .4, 'Ouch!', '#ff8c8c', 50);
    if (this.score[i] >= 5) {
      this.rounds[i]++; this.state = 'roundEnd'; this.t = 2.6; this.roundWinner = i;
      sfx.cheer(); buzz(400, i);
    } else { this.state = 'point'; this.t = .5; }
  },
  finish() {
    this.state = 'over'; this.winner = this.rounds[0] > this.rounds[1] ? 0 : 1;
    store.set('versus', (store.get('versus') || 0) + 1);
    sfx.cheer();
    for (let i = 0; i < 2; i++) players[i].send({ t: 'hint', text: i === this.winner ? 'You win! Player 1: A for a rematch' : 'Good fight! Player 1: A for a rematch' });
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
