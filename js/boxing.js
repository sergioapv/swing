// Boxing: the phone is your fist. Jab (straight), hook (sideways arc) or uppercut (upward arc) — the phone tells
// them apart from its own sensors. Read the opponent's guard; lean (tilt) to dodge or hold A to block.
import { THREE, view, ctx, inp, sfx, buzz, go, games, text, rrect, results, pop, toScreen, Particles, canvasTex,
  store, clamp, lerp, rand, pick, D2R, tone, noise } from './core.js?v=13';

// ---------- scene ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a12);
scene.fog = new THREE.Fog(0x0a0a12, 7, 26);
const camera = new THREE.PerspectiveCamera(62, view.W / view.H, .05, 100);
const CAM = new THREE.Vector3(0, 1.62, .9);
camera.position.copy(CAM); camera.lookAt(0, 1.45, -2);
scene.add(new THREE.HemisphereLight(0xc8c8ff, 0x201418, .6));
const spot = new THREE.SpotLight(0xfff4e0, 80, 14, .55, .4, 1.3); spot.position.set(0, 6, 0); spot.target.position.set(0, 0, -1); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024);
scene.add(spot, spot.target);
// ring
const canvas = new THREE.Mesh(new THREE.BoxGeometry(6, .3, 6), new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#d8d0c0'; c.fillRect(0, 0, w, h); c.fillStyle = '#2f6fd8'; c.beginPath(); c.arc(w / 2, h / 2, 120, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = '800 60px "Baloo 2", system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SWING!', w / 2, h / 2 + 4); }), roughness: .9 }));
canvas.position.set(0, -.15, -1.2); canvas.receiveShadow = true; scene.add(canvas);
const ropeCols = [0xe8302a, 0xffffff, 0x2f6fd8];
for (const [i, y] of [.5, .9, 1.3].entries()) for (const [x, z, len, ry] of [[0, -4.1, 5.8, 0], [-2.9, -1.2, 5.8, Math.PI / 2], [2.9, -1.2, 5.8, Math.PI / 2]]) {
  const r = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, len, 8), new THREE.MeshStandardMaterial({ color: ropeCols[i] })); r.rotation.z = Math.PI / 2; r.rotation.y = ry; r.position.set(x, y, z); scene.add(r);
}
for (const [x, z] of [[-2.9, -4.1], [2.9, -4.1]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 1.6, 10), new THREE.MeshStandardMaterial({ color: 0xc0c4d0, metalness: .9 })); p.position.set(x, .7, z); scene.add(p); }
// crowd with camera flashes
const crowd = new THREE.Mesh(new THREE.PlaneGeometry(30, 6), new THREE.MeshBasicMaterial({ map: canvasTex(1024, 256, (c, w, h) => { c.fillStyle = '#0d0d18'; c.fillRect(0, 0, w, h); for (let i = 0; i < 1600; i++) { c.fillStyle = `hsl(${rand(0, 360)},30%,${rand(10, 30)}%)`; c.beginPath(); c.arc(rand(0, w), rand(20, h), rand(3, 6), 0, 7); c.fill(); } }) }));
crowd.position.set(0, 2.5, -9); scene.add(crowd);
const flashes = [];
for (let i = 0; i < 14; i++) { const f = new THREE.Mesh(new THREE.CircleGeometry(.12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); f.position.set(rand(-12, 12), rand(1.2, 4.5), -8.9); scene.add(f); flashes.push(f); }

// ---------- opponent ----------
const skin = new THREE.MeshStandardMaterial({ color: 0xc98a5a, roughness: .6 });
const glove = c => new THREE.MeshStandardMaterial({ color: c, roughness: .35, metalness: .1 });
const opp = new THREE.Group(); opp.position.set(0, 0, -1.6); scene.add(opp);
const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.26, .5, 6, 14), skin); torso.position.y = 1.2; torso.castShadow = true; opp.add(torso);
torso.scale.set(1.45, 1, .9);
const chestM = new THREE.Mesh(new THREE.SphereGeometry(.3, 18, 12), skin); chestM.scale.set(1.35, .7, .75); chestM.position.y = 1.42; opp.add(chestM);
for (const x of [-.34, .34]) { const sh = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), skin); sh.position.set(x, 1.5, 0); opp.add(sh); }
const neck = new THREE.Mesh(new THREE.CylinderGeometry(.08, .09, .15, 10), skin); neck.position.y = 1.6; opp.add(neck);
const trunks = new THREE.Mesh(new THREE.CylinderGeometry(.28, .3, .3, 16), new THREE.MeshStandardMaterial({ color: 0x2f6fd8 })); trunks.position.y = .82; opp.add(trunks);
for (const x of [-.12, .12]) { const l = new THREE.Mesh(new THREE.CapsuleGeometry(.09, .6, 4, 8), skin); l.position.set(x, .42, 0); opp.add(l); }
const headG = new THREE.Group(); headG.position.y = 1.72; opp.add(headG);
const headM = new THREE.Mesh(new THREE.SphereGeometry(.17, 20, 16), skin); headG.add(headM);
const gear = new THREE.Mesh(new THREE.SphereGeometry(.18, 20, 12, 0, Math.PI * 2, 0, Math.PI * .45), new THREE.MeshStandardMaterial({ color: 0xe8302a })); gear.position.y = .02; headG.add(gear);
for (const x of [-.06, .06]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 6), new THREE.MeshBasicMaterial({ color: 0x111111 })); e.position.set(x, .01, .155); headG.add(e); }
const oGloves = [-1, 1].map(s => { const g = new THREE.Mesh(new THREE.SphereGeometry(.11, 16, 12), glove(0xe8302a)); g.scale.set(1, 1, 1.25); g.castShadow = true; opp.add(g); return g; });
const oArms = [0, 1].map(() => { const a = new THREE.Mesh(new THREE.CapsuleGeometry(.06, .4, 4, 8), skin); opp.add(a); return a; });
// guard poses (glove positions relative to the opponent, left glove first)
const GUARDS = {
  high: { name: 'high guard', open: 'uppercut', p: [[-.13, 1.74, .25], [.13, 1.74, .25]] },
  wide: { name: 'wide guard', open: 'jab', p: [[-.32, 1.55, .2], [.32, 1.55, .2]] },
  tight: { name: 'tight guard', open: 'hook', p: [[-.09, 1.55, .3], [.09, 1.62, .3]] }
};
// your glove
const myGlove = new THREE.Mesh(new THREE.SphereGeometry(.12, 18, 14), glove(0x2f6fd8)); myGlove.scale.set(1, 1, 1.25); scene.add(myGlove);
const myOff = myGlove.clone(); scene.add(myOff);
const sparks = new Particles(scene, 300, true);
const _f = new THREE.Vector3(), _v = new THREE.Vector3();

export const Boxing = {
  id: 'boxing', scene, camera,
  howto: {
    title: 'Boxing', color: '#e8302a', pose: 'fist',
    phone: 'Boxing: phone in your fist, screen up, top edge forward. Punch! Tilt to dodge, hold A to block.',
    lines: [
      'Hold the phone in your punching hand like a fist: screen up, top edge pointing at the TV. Hold on tight!',
      'Jab = punch straight forward. Hook = swing around from the side. Uppercut = punch upward from low.',
      'Read their guard. High guard: uppercut. Wide guard: jab. Tight guard: hook.',
      'When they wind up (glove glows), lean away by tilting the phone left or right, or hold A to block.'
    ]
  },
  enter() {
    Object.assign(this, { state: 'wait', t: 0, hp: 100, ohp: 100, round: 1, time: 60, guard: 'high', guardT: 2, lean: 0, block: false, att: null, cool: 2.5, flash: 0, shake: 0,
      punch: null, landed: 0, thrown: 0, msg: '', msgT: 0, headHit: 0 });
    this.gp = GUARDS.high.p.map(p => new THREE.Vector3(...p));
    sparks.clear();
  },
  begin() { this.state = 'count'; this.t = 2.6; },
  press(k) {
    if (this.state === 'over') { if (k === 'a') { this.enter(); this.begin(); } else go(games.menu); return; }
    if (k === 'b') { go(games.menu); return; }
    if (k === 'a') { if (inp.mode === 'mouse') this.onPunch({ type: 'jab', m: 22 }); else this.block = true; }
  },
  release(k) { if (k === 'a') this.block = false; },
  onKey(k) { if (inp.mode !== 'mouse') return; if (k === 'h') this.onPunch({ type: 'hook', m: 24, side: 1 }); if (k === 'u') this.onPunch({ type: 'uppercut', m: 24 }); if (k === 'j') this.onPunch({ type: 'jab', m: 22 }); },
  classify(e) {
    if (e.type) return e;
    if (e.aw) {
      // world-frame acceleration (from the phone) → your frame: x right, y up, -z towards the TV
      const v = new THREE.Vector3(e.aw[0], e.aw[2], -e.aw[1]).applyQuaternion(inp.qCal);
      const up = Math.abs(v.y), fwd = Math.abs(v.z), lat = Math.abs(v.x);
      if (up > .85 * Math.max(fwd, lat) && up > 6) return { type: 'uppercut', m: e.m };
      if (lat > 1.15 * fwd) return { type: 'hook', m: e.m, side: Math.sign((e.r || [0])[0]) || -Math.sign(v.x) || 1 };
      return { type: 'jab', m: e.m };
    }
    const [ra, rb] = e.r || [0, 0, 0];               // rotation rates around the phone's z (screen) and x (width) axes
    if (Math.abs(ra) > 230 && Math.abs(ra) > Math.abs(rb)) return { type: 'hook', m: e.m, side: Math.sign(ra) };
    if (rb > 200) return { type: 'uppercut', m: e.m };
    return { type: 'jab', m: e.m };
  },
  onPunch(e) {
    if (this.state !== 'fight' || this.block) return;
    const p = this.classify(e), power = clamp((p.m - 12) / 22, .3, 1.4);
    this.punch = { type: p.type, t: 0, side: p.side || 1 }; this.thrown++;
    noise(.12, { f: 900, f2: 2400, q: 1, vol: .25 });
    const open = GUARDS[this.guard].open === p.type || this.oppStagger > 0;
    const hitPos = headG.getWorldPosition(new THREE.Vector3());
    setTimeout(() => {
      if (this.state !== 'fight') return;
      if (open) {
        const dmg = Math.round({ jab: 7, hook: 11, uppercut: 14 }[p.type] * power);
        this.ohp = Math.max(0, this.ohp - dmg); this.landed++;
        this.headHit = 1; this.headDir = p.type === 'uppercut' ? 'up' : p.type === 'hook' ? ((p.side || 1) > 0 ? 'left' : 'right') : 'back';
        tone(90, .18, { vol: .7, f2: 50 }); noise(.08, { f: 1500, vol: .5 }); buzz(60);
        sparks.spawn(hitPos, 22, ['#ffffff', '#ffd84a', '#ff8a5a'], 3, .03, -4, .4);
        const s = toScreen(hitPos, camera); pop(s.x, s.y - 40, p.type[0].toUpperCase() + p.type.slice(1) + '! −' + dmg, '#ffd84a', 46);
        this.guardT = Math.min(this.guardT, .4);           // they reset their guard after taking one
        if (this.ohp <= 0) this.ko(true);
      } else {
        tone(160, .08, { vol: .4, f2: 120, type: 'triangle' }); buzz(20);
        const s = toScreen(hitPos, camera); pop(s.x, s.y - 40, 'Blocked: try ' + GUARDS[this.guard].open, '#9fd0ff', 34);
      }
    }, 110);
  },
  update(dt, t) {
    this.msgT -= dt; this.flash = Math.max(0, this.flash - dt * 2.5); this.shake = Math.max(0, this.shake - dt * 2.5);
    // lean by tilting the phone
    // lean follows the tilt smoothly (a small dead zone so you stand still when holding level)
    const r = inp.ssroll, dz = 6, tiltLean = clamp(Math.sign(r) * Math.max(0, Math.abs(r) - dz) / 24, -1, 1);
    this.lean = lerp(this.lean, tiltLean, Math.min(1, dt * 9));
    camera.position.copy(CAM).add(new THREE.Vector3(this.lean * .35, -Math.abs(this.lean) * .08, 0));
    if (this.shake) camera.position.add(new THREE.Vector3(rand(-1, 1), rand(-1, 1), 0).multiplyScalar(this.shake * .05));
    camera.lookAt(this.lean * .15, 1.45, -2); camera.rotation.z -= this.lean * .12;
    // your gloves: off hand guards, punching hand follows the phone a little + punch animation
    _f.set(0, 0, -1).applyQuaternion(inp.qs);
    const base = camera.position.clone().add(new THREE.Vector3(.22, -.32, -.5)).addScaledVector(new THREE.Vector3(_f.x, _f.y, 0), .12);
    let ext = 0, up = 0, side = 0;
    if (this.punch) {
      this.punch.t += dt; const k = this.punch.t / .28, e = Math.sin(clamp(k, 0, 1) * Math.PI);
      if (this.punch.type === 'jab') ext = e * .7; else if (this.punch.type === 'hook') { ext = e * .55; side = -e * .45 * this.punch.side; } else { ext = e * .5; up = e * .35; }
      if (k >= 1) this.punch = null;
    }
    myGlove.position.copy(base).add(new THREE.Vector3(side, up, -ext));
    myOff.position.copy(camera.position).add(new THREE.Vector3(-.22, -.28 + (this.block ? .2 : 0), -.45 + (this.block ? -.05 : 0)));
    if (this.block) myGlove.position.set(camera.position.x + .1, camera.position.y - .08, camera.position.z - .4);
    flashes.forEach(f => { f.material.opacity = Math.max(0, f.material.opacity - dt * 6); if (Math.random() < dt * .8) f.material.opacity = 1; });
    sparks.update(dt);
    // opponent head reaction
    this.headHit = Math.max(0, this.headHit - dt * 3);
    const hh = this.headHit;
    headG.position.set(this.headDir === 'left' ? -hh * .12 : this.headDir === 'right' ? hh * .12 : 0, 1.72 + (this.headDir === 'up' ? hh * .08 : 0), this.headDir === 'back' ? -hh * .1 : 0);
    headG.rotation.x = this.headDir === 'up' ? -hh * .5 : 0;
    opp.position.x = Math.sin(t * 1.6) * .12; opp.rotation.y = Math.sin(t * 1.1) * .08;
    if (this.state === 'count') { const bf = Math.ceil(this.t); this.t -= dt; if (Math.ceil(this.t) !== bf) sfx.beep(this.t <= 0); if (this.t <= 0) { this.state = 'fight'; tone(1200, .6, { vol: .2 }); } }
    if (this.state === 'fight') this.fight(dt);
    this.poseOpp(dt);
  },
  fight(dt) {
    this.time -= dt;
    if (this.time <= 0) { this.endRound(); return; }
    this.oppStagger = Math.max(0, (this.oppStagger || 0) - dt);
    // guard changes
    this.guardT -= dt;
    if (this.guardT <= 0 && !this.att) { const keys = Object.keys(GUARDS).filter(g => g !== this.guard); this.guard = pick(keys); this.guardT = rand(1.6, 3.2) - this.round * .25; }
    // attacks
    if (!this.att) { this.cool -= dt; if (this.cool <= 0) this.att = { side: pick([-1, 1, 0]), t: 0, wind: Math.max(.45, .85 - this.round * .12) }; }
    else {
      const A = this.att; A.t += dt;
      if (A.t >= A.wind && !A.done) {
        A.done = true;
        const dodged = A.side === 0 ? Math.abs(this.lean) > .6 : this.lean * A.side > .6;    // lean away: punch from your left → lean right
        if (dodged) { pop(view.W / 2, view.H * .45, 'Dodged!', '#7ef0a4', 50); noise(.15, { f: 600, f2: 200, vol: .2 }); this.oppStagger = .9; this.guard = 'wide'; this.guardT = 1; }
        else if (this.block) { this.hp = Math.max(0, this.hp - 3); tone(140, .1, { vol: .5, type: 'triangle' }); buzz(60); pop(view.W / 2, view.H * .45, 'Blocked', '#9fd0ff', 42); this.shake = .3; }
        else { const dmg = 12 + this.round * 2; this.hp = Math.max(0, this.hp - dmg); this.flash = 1; this.shake = 1; sfx.boom(); buzz(250); pop(view.W / 2, view.H * .45, 'Ouch! −' + dmg, '#ff6b6b', 50); }
        if (this.hp <= 0) this.ko(false);
      }
      if (A.t > A.wind + .3) { this.att = null; this.cool = rand(1.4, 2.8) - this.round * .25; }
    }
  },
  poseOpp(dt) {
    const g = GUARDS[this.guard];
    for (let i = 0; i < 2; i++) {
      const target = new THREE.Vector3(...g.p[i]);
      const A = this.att;
      if (A && ((A.side === -1 && i === 1) || (A.side === 1 && i === 0) || (A.side === 0 && i === 1))) {
        const k = A.t / A.wind;
        if (k < 1) target.set(g.p[i][0] * 1.6, 1.6, -.05);                          // wind up (pulled back)
        else target.set(A.side * -.15, 1.6, .95);                                    // strike towards you
        oGloves[i].material.emissive.setHex(k < 1 ? 0x661010 : 0x000000);
      } else oGloves[i].material.emissive.setHex(0x000000);
      if (this.oppStagger > 0) target.set(g.p[i][0] * 2, 1.2, .1);
      this.gp[i].lerp(target, Math.min(1, dt * (A && A.t > A.wind ? 25 : 10)));
      oGloves[i].position.copy(this.gp[i]);
      const sh = new THREE.Vector3(i ? .34 : -.34, 1.5, 0);
      oArms[i].position.copy(sh).add(this.gp[i]).multiplyScalar(.5); oArms[i].scale.y = sh.distanceTo(this.gp[i]) / .5;
      oArms[i].quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.gp[i].clone().sub(sh).normalize());
    }
  },
  endRound() {
    if (this.round >= 3) { this.finish(this.ohp < this.hp); return; }
    this.round++; this.time = 60; this.state = 'count'; this.t = 2.6; this.att = null; this.hp = Math.min(100, this.hp + 15);
    pop(view.W / 2, view.H * .4, 'Round ' + this.round, '#ffd84a', 70); tone(1200, .6, { vol: .2 });
  },
  ko(won) { this.msg = won ? 'K.O.!' : 'Down!'; this.msgT = 3; this.finish(won, true); },
  finish(won, ko) {
    this.state = 'over'; this.won = won; this.koed = ko; won ? sfx.cheer() : sfx.buzzer();
    this.score = Math.max(0, (100 - this.ohp) * 10 + (won ? 1000 : 0) + (ko && won ? 500 : 0) + this.hp * 5);
    this.isBest = this.score > store.get('boxing'); if (this.isBest) store.set('boxing', this.score);
  },
  draw2d() {
    const { W, H } = view;
    if (this.flash > 0) { ctx.fillStyle = `rgba(255,30,30,${this.flash * .35})`; ctx.fillRect(0, 0, W, H); }
    const bw = W * .32;
    text('YOU', W * .04, H * .05, H * .03, '#9fd0ff', 'left', 800, 6);
    ctx.fillStyle = 'rgba(255,255,255,.15)'; rrect(W * .04, H * .08, bw, 14, 6); ctx.fill(); ctx.fillStyle = '#2f8fe0'; rrect(W * .04, H * .08, bw * this.hp / 100, 14, 6); ctx.fill();
    text('OPPONENT', W * .96, H * .05, H * .03, '#ff9a8a', 'right', 800, 6);
    ctx.fillStyle = 'rgba(255,255,255,.15)'; rrect(W * .96 - bw, H * .08, bw, 14, 6); ctx.fill(); ctx.fillStyle = '#e8302a'; rrect(W * .96 - bw * this.ohp / 100, H * .08, bw * this.ohp / 100, 14, 6); ctx.fill();
    text('Round ' + this.round + ' · ' + Math.ceil(Math.max(0, this.time)) + ' s', W / 2, H * .06, H * .035, '#fff', 'center', 800, 6);
    if (this.state === 'fight') {
      const g = GUARDS[this.guard];
      text(this.oppStagger > 0 ? 'Wide open: punch now!' : g.name[0].toUpperCase() + g.name.slice(1) + ': throw a ' + g.open, W / 2, H * .9, H * .042, this.oppStagger > 0 ? '#7ef0a4' : '#ffd84a', 'center', 800, 8);
      if (this.att && this.att.t < this.att.wind) text(this.att.side === 0 ? 'Incoming: lean or block!' : 'Incoming from your ' + (this.att.side > 0 ? 'left' : 'right') + ': lean ' + (this.att.side > 0 ? 'right' : 'left') + '!', W / 2, H * .82, H * .04, '#ff8c8c', 'center', 800, 8);
      if (this.block) text('Blocking', W * .5, H * .76, H * .03, '#9fd0ff', 'center', 700, 6);
    }
    if (this.state === 'count') { const tt = this.t - .4; text(tt > 0 ? String(Math.ceil(tt)) : 'BOX!', W / 2, H * .42, H * .2, '#ffd84a', 'center', 800, 14); }
    if (this.msgT > 0) text(this.msg, W / 2, H * .3, H * .1, '#ffd84a', 'center', 800, 12);
    if (this.state === 'over') results(this.won ? (this.koed ? 'K.O. victory!' : 'You win on points') : (this.koed ? 'Knocked down' : 'Lost on points'), [this.score.toLocaleString() + ' points', this.landed + ' of ' + this.thrown + ' punches landed'], this.isBest, '#e8302a');
  }
};
