// Boxing: the phone is your fist. Jab (straight), hook (sideways arc) or uppercut (upward arc) — the phone tells
// them apart from its own sensors. Read the opponent's guard; lean (tilt) to dodge or hold A to block.
import { THREE, view, ctx, inp, sfx, buzz, go, games, text, rrect, results, pop, toScreen, Particles, canvasTex,
  store, clamp, lerp, rand, pick, D2R, tone, noise, fx } from './core.js?v=20';
import { glow, reflections, crowd as makeCrowd, beam, face, motes, Rings } from './look.js?v=20';

// ---------- scene ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a12);
scene.fog = new THREE.Fog(0x0a0a12, 7, 26);
const camera = new THREE.PerspectiveCamera(62, view.W / view.H, .05, 100);
const CAM = new THREE.Vector3(0, 1.62, .9);
camera.position.copy(CAM); camera.lookAt(0, 1.45, -2);
scene.add(new THREE.HemisphereLight(0xc8c8ff, 0x201418, .6));
const spot = new THREE.SpotLight(0xfff4e0, 46, 14, .55, .4, 1.3); spot.position.set(0, 6, 0); spot.target.position.set(0, 0, -1); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024);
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
const crowdM = makeCrowd(scene, { rows: 7, per: 40, z: -5.6, width: 17, y: .1, rise: .48, tint: .42 });
reflections(scene, { top: 0x222a4a, mid: 0x14131f, ground: 0x4a4038, lamp: 0xfff2dc, lampPower: 9, intensity: .5 });
for (const [x, c] of [[-2.6, 0x6fa8ff], [2.6, 0xff8a7a], [0, 0xfff0d0]]) beam(scene, [x * 1.3, 6.2, -3.5], [x * .25, 0, -1.4], c, 1.3, .035);
motes(scene, 160, [-4, 4, .4, 4, -5, .4], { size: .014, opacity: .35, color: 0xfff0d8 });
const rim1 = new THREE.PointLight(0x5a9aff, 14, 8), rim2 = new THREE.PointLight(0xff5a4a, 14, 8); rim1.position.set(-2.4, 2.4, -3.2); rim2.position.set(2.4, 2.4, -3.2); scene.add(rim1, rim2);
const flashes = [];
for (let i = 0; i < 14; i++) { const f = new THREE.Mesh(new THREE.CircleGeometry(.12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); f.position.set(rand(-12, 12), rand(1.2, 4.5), -8.9); scene.add(f); flashes.push(f); }

// ---------- opponent ----------
const skin = new THREE.MeshStandardMaterial({ color: 0xc98a5a, roughness: .42 });
// a boxing glove: padded fist, thumb, cuff with a white band; knuckles point along -z
function makeGlove(color, s = 1) {
  const g = new THREE.Group(), m = new THREE.MeshPhysicalMaterial({ color, roughness: .32, clearcoat: .7, clearcoatRoughness: .25 });
  const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); return o; };
  const b = new THREE.SphereGeometry(.1, 22, 16);
  add(b, m, 0, .01, -.05, 1.05, .95, 1.15); add(b, m, 0, -.03, -.01, .95, .75, 1.15); add(b, m, -.075, -.005, 0, .42, .45, .85);
  const cuff = new THREE.CylinderGeometry(.062, .075, .12, 20); cuff.rotateX(Math.PI / 2); add(cuff, m, 0, 0, .12);
  const band = new THREE.CylinderGeometry(.072, .076, .035, 20); band.rotateX(Math.PI / 2); add(band, new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: .7 }), 0, 0, .13);
  g.scale.setScalar(s); g.material = m; return g;
}
const opp = new THREE.Group(); opp.position.set(0, 0, -1.6); scene.add(opp);
{
  const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; opp.add(o); return o; };
  const S = new THREE.SphereGeometry(1, 24, 18), red = new THREE.MeshStandardMaterial({ color: 0xc8201c, roughness: .38 }), white = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: .6 }), dark = new THREE.MeshStandardMaterial({ color: 0x16161c, roughness: .5 });
  add(S, skin, 0, 1.36, 0, .3, .2, .17);                                           // chest
  for (const x of [-.12, .12]) add(S, skin, x, 1.38, .09, .135, .1, .085);         // pecs
  add(S, skin, 0, 1.12, 0, .22, .24, .145);                                        // waist
  for (const y of [1.2, 1.12, 1.04]) for (const x of [-.055, .055]) add(S, skin, x, y, .125, .05, .036, .03);   // abs
  for (const x of [-.31, .31]) add(S, skin, x, 1.47, 0, .115, .115, .115);         // shoulders
  add(new THREE.CylinderGeometry(.075, .11, .16, 14), skin, 0, 1.56, 0);
  add(new THREE.CylinderGeometry(.225, .235, .07, 24), white, 0, .95, 0, 1, 1, .75);
  add(new THREE.CylinderGeometry(.23, .29, .28, 24), red, 0, .79, 0, 1, 1, .8);
  for (const x of [-.14, .14]) {
    add(new THREE.CylinderGeometry(.15, .165, .22, 18), red, x, .62, 0, 1, 1, .95);
    add(new THREE.CapsuleGeometry(.085, .22, 5, 12), skin, x, .44, 0); add(new THREE.CapsuleGeometry(.065, .2, 5, 12), skin, x, .24, -.01);
    add(new THREE.CapsuleGeometry(.07, .16, 5, 12), dark, x, .14, 0); add(S, dark, x, .05, .06, .075, .05, .14);
  }
}
const headG = new THREE.Group(); headG.position.y = 1.72; opp.add(headG);
const headM = new THREE.Mesh(new THREE.SphereGeometry(.15, 26, 20), skin); headM.scale.set(.92, 1.12, 1); headM.castShadow = true; headG.add(headM);
const hurt = new THREE.MeshStandardMaterial({ color: 0xd8344a, transparent: true, opacity: 0, roughness: .6 });
for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.SphereGeometry(.045, 12, 8), hurt); c.position.set(s * .075, -.035, .112); c.scale.z = .5; headG.add(c); }
const fc = face(headG, .15, { brow: 0x20140c });
{ // head guard: top band, cheeks, ears
  const m = new THREE.MeshPhysicalMaterial({ color: 0xc8201c, roughness: .35, clearcoat: .5 });
  const top = new THREE.Mesh(new THREE.SphereGeometry(.168, 26, 14, 0, Math.PI * 2, 0, Math.PI * .36), m); top.scale.set(.95, 1.1, 1.03); headG.add(top);
  const back = new THREE.Mesh(new THREE.SphereGeometry(.166, 26, 18, Math.PI, Math.PI, 0, Math.PI * .75), m); back.scale.set(.96, 1.1, 1); headG.add(back);
  for (const s of [-1, 1]) { const ch = new THREE.Mesh(new THREE.CapsuleGeometry(.035, .11, 4, 10), m); ch.position.set(s * .125, -.01, .06); ch.rotation.x = .25; headG.add(ch); }
}
const oGloves = [-1, 1].map(() => { const g = makeGlove(0xc8201c, 1.05); opp.add(g); return g; });
const oArms = [0, 1].map(() => { const a = new THREE.Mesh(new THREE.CapsuleGeometry(.055, .4, 5, 12), skin); a.castShadow = true; opp.add(a); return a; });
// guard poses (glove positions relative to the opponent, left glove first)
const GUARDS = {
  high: { name: 'high guard', open: 'uppercut', p: [[-.2, 1.64, .26], [.2, 1.64, .26]] },
  wide: { name: 'wide guard', open: 'jab', p: [[-.4, 1.42, .2], [.4, 1.42, .2]] },
  tight: { name: 'tight guard', open: 'hook', p: [[-.1, 1.5, .34], [.11, 1.56, .3]] }
};
// your gloves
const myGlove = makeGlove(0x1f6ae8, .74), myOff = makeGlove(0x1f6ae8, .74); myOff.scale.x *= -1; scene.add(myGlove, myOff);
const rings = new Rings(scene, 6);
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
      punch: null, combo: 0, comboT: 0, best: 0, recoil: 0, landed: 0, thrown: 0, msg: '', msgT: 0, headHit: 0 });
    this.gp = GUARDS.high.p.map(p => new THREE.Vector3(...p));
    sparks.clear(); hurt.opacity = 0;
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
        this.combo++; this.comboT = 2.2; this.best = Math.max(this.best, this.combo);
        const dmg = Math.round({ jab: 7, hook: 11, uppercut: 14 }[p.type] * power * (1 + Math.min(.6, (this.combo - 1) * .12)));
        this.ohp = Math.max(0, this.ohp - dmg); this.landed++;
        this.headHit = 1; this.headDir = p.type === 'uppercut' ? 'up' : p.type === 'hook' ? ((p.side || 1) > 0 ? 'left' : 'right') : 'back';
        const sd = p.side || 1, kd = p.type === 'uppercut' ? [0, 1] : p.type === 'hook' ? [-sd, 0] : [0, -.4];
        fx.hit(.7 + power * .5, { dir: kd, stop: .075 }); this.recoil = 1; crowdM.excite(.35 + power * .3);
        tone(110, .22, { vol: .8, f2: 38 }); noise(.05, { f: 2600, vol: .55 }); noise(.16, { f: 420, vol: .6 }); buzz(70);
        rings.spawn(hitPos.clone().add(new THREE.Vector3(0, 0, .22)), { color: 0xffe08a, r: .28 + power * .2, d: .26 });
        hurt.opacity = Math.min(.75, (100 - this.ohp) / 110);
        sparks.spawn(hitPos, 16, ['#bfe6ff', '#ffffff'], 2.4, .018, -7, .7);
        sparks.spawn(hitPos, 22, ['#ffffff', '#ffd84a', '#ff8a5a'], 3, .03, -4, .4);
        const s = toScreen(hitPos, camera); pop(s.x, s.y - 40, p.type[0].toUpperCase() + p.type.slice(1) + '! −' + dmg, '#ffd84a', 46 + Math.min(20, this.combo * 4));
        this.guardT = Math.min(this.guardT, .4);           // they reset their guard after taking one
        if (this.ohp <= 0) this.ko(true);
      } else {
        this.combo = 0; fx.hit(.3, { stop: .025 }); tone(160, .08, { vol: .4, f2: 120, type: 'triangle' }); noise(.06, { f: 700, vol: .4 }); buzz(20);
        const s = toScreen(hitPos, camera); pop(s.x, s.y - 40, 'Blocked: try ' + GUARDS[this.guard].open, '#9fd0ff', 34);
      }
    }, 60);
  },
  update(dt, t) {
    this.msgT -= dt; this.flash = Math.max(0, this.flash - dt * 2.5); this.shake = Math.max(0, this.shake - dt * 2.5);
    // lean by tilting the phone
    // lean follows the tilt smoothly (a small dead zone so you stand still when holding level)
    const r = inp.sroll, dz = 6, tiltLean = clamp(Math.sign(r) * Math.max(0, Math.abs(r) - dz) / 24, -1, 1);
    this.lean = lerp(this.lean, tiltLean, Math.min(1, dt * 14));
    camera.position.copy(CAM).add(new THREE.Vector3(this.lean * .35, -Math.abs(this.lean) * .08, 0));
    if (this.shake) camera.position.add(new THREE.Vector3(rand(-1, 1), rand(-1, 1), 0).multiplyScalar(this.shake * .05));
    camera.lookAt(this.lean * .15, 1.45, -2); camera.rotation.z -= this.lean * .12;
    // your gloves: off hand guards, punching hand follows the phone a little + punch animation
    _f.set(0, 0, -1).applyQuaternion(inp.q);
    const base = camera.position.clone().add(new THREE.Vector3(.23, -.3 + Math.sin(t * 3.1) * .006, -.52)).add(_v.set(clamp(_f.x, -1, 1) * .34, clamp(_f.y, -.8, 1) * .3, 0));
    let ext = 0, up = 0, side = 0;
    if (this.punch) {
      this.punch.t += dt; const k = this.punch.t / .3, e = k < .25 ? Math.sin(k / .25 * Math.PI / 2) : Math.pow(1 - clamp((k - .25) / .75, 0, 1), 1.6);   // snaps out, eases back
      if (this.punch.type === 'jab') ext = e * 1.4; else if (this.punch.type === 'hook') { ext = e * 1.05; side = -e * .35 * this.punch.side + Math.sin(e * Math.PI) * .3 * this.punch.side; } else { ext = e * 1.05; up = e * .42; }
      if (k >= 1) this.punch = null;
    }
    myGlove.position.copy(base).add(new THREE.Vector3(side - ext * .15, up + ext * .27, -ext)); myGlove.quaternion.copy(inp.q);
    if (this.punch && this.punch.type === 'hook') myGlove.rotateY(this.punch.side * .9);
    myOff.position.copy(camera.position).add(new THREE.Vector3(-.22, -.28 + (this.block ? .2 : 0), -.45 + (this.block ? -.05 : 0)));
    myOff.rotation.set(this.block ? 1.1 : .5, -.35, 0); if (this.block) myGlove.rotation.set(1.1, .35, 0);
    if (this.block) myGlove.position.set(camera.position.x + .1, camera.position.y - .08, camera.position.z - .4);
    flashes.forEach(f => { f.material.opacity = Math.max(0, f.material.opacity - dt * 6); if (Math.random() < dt * .8) f.material.opacity = 1; });
    sparks.update(dt); rings.update(dt); crowdM.update(dt, t); this.comboT -= dt; if (this.comboT <= 0) this.combo = 0;
    this.recoil = Math.max(0, this.recoil - dt * 4);
    // opponent head reaction
    this.headHit = Math.max(0, this.headHit - dt * 3.4);
    const hh = this.headHit;
    headG.position.set(this.headDir === 'left' ? -hh * .16 : this.headDir === 'right' ? hh * .16 : 0, 1.72 + (this.headDir === 'up' ? hh * .08 : 0), this.headDir === 'back' ? -hh * .1 : 0);
    headG.rotation.set(this.headDir === 'up' ? -hh * .8 : this.headDir === 'back' ? -hh * .45 : .08, this.headDir === 'left' ? -hh * 1 : this.headDir === 'right' ? hh * 1 : 0, 0);
    opp.rotation.x = -this.recoil * .16; opp.position.z = -1.6 - this.recoil * .14; opp.position.y = Math.abs(Math.sin(t * 3.2)) * .025;
    if (this.state === 'over' && this.won && this.koed) { this.fall = Math.min(1, (this.fall || 0) + dt * 1.8); opp.rotation.x = -this.fall * this.fall * 1.5; opp.position.y = 0; } else this.fall = 0;
    const mad = this.att ? .35 : 0; fc.brows.forEach((b, i) => { b.rotation.z = Math.PI / 2 + (i ? -1 : 1) * (.15 + mad); }); fc.mouth.scale.y = 1 + hh * 1.2; fc.mouth.scale.x = 1 + hh * 2;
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
        else { const dmg = 12 + this.round * 2; this.hp = Math.max(0, this.hp - dmg); this.flash = 1; this.shake = 1; this.combo = 0; fx.hit(1.3, { dir: [A.side, .6], stop: .09 }); sfx.boom(); buzz(250); pop(view.W / 2, view.H * .45, 'Ouch! −' + dmg, '#ff6b6b', 50); }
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
      oGloves[i].lookAt(opp.localToWorld(this.gp[i].clone().multiplyScalar(2).sub(sh)));
      oArms[i].position.copy(sh).add(this.gp[i]).multiplyScalar(.5); oArms[i].scale.y = sh.distanceTo(this.gp[i]) / .5;
      oArms[i].quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.gp[i].clone().sub(sh).normalize());
    }
  },
  endRound() {
    if (this.round >= 3) { this.finish(this.ohp < this.hp); return; }
    this.round++; this.time = 60; this.state = 'count'; this.t = 2.6; this.att = null; this.hp = Math.min(100, this.hp + 15);
    pop(view.W / 2, view.H * .4, 'Round ' + this.round, '#ffd84a', 70); tone(1200, .6, { vol: .2 });
  },
  ko(won) { fx.slow(1.1, .25); crowdM.excite(1); this.msg = won ? 'K.O.!' : 'Down!'; this.msgT = 3; this.finish(won, true); },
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
    if (this.combo > 1 && this.state === 'fight') text(this.combo + ' hit combo', W * .04, H * .17, H * (.045 + clamp(this.comboT - 1.9, 0, .3) * .06), '#ffd84a', 'left', 800, 8);
    if (this.msgT > 0) text(this.msg, W / 2, H * .3, H * .1, '#ffd84a', 'center', 800, 12);
    if (this.state === 'over') results(this.won ? (this.koed ? 'K.O. victory!' : 'You win on points') : (this.koed ? 'Knocked down' : 'Lost on points'), [this.score.toLocaleString() + ' points', this.landed + ' of ' + this.thrown + ' punches landed · best combo ' + this.best], this.isBest, '#e8302a');
  }
};
glow(Boxing, { strength: 0.14, radius: .35, threshold: 1.15, vignette: 0.42, sat: 1.14 });
