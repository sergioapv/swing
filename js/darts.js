// Darts for 1 to 4 people, one after another. Point to aim, flick to throw. The circle breathes: throw when it's small.
import { THREE, view, ctx, inp, players, sfx, buzz, go, games, text, rrect, results, pop, toScreen, pointer, Particles, canvasTex, store, clamp, lerp, rand, fx, audio, tone, noise, PCOLORS } from './core.js?v=23';
import { glow, reflections, motes, Rings } from './look.js?v=23';
import { Flick } from './soccer.js?v=23';

const V = (x, y, z) => new THREE.Vector3(x, y, z), hyp = Math.hypot;
const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const R = { bull: .055, outer: .125, t0: .555, t1: .64, d0: .915, d1: 1 };      // slightly fatter rings than a pub board, for sofas and kids
export function scoreAt(x, y) {
  const r = hyp(x, y); if (r <= R.bull) return { n: 50, name: 'BULLSEYE!', big: 2 }; if (r <= R.outer) return { n: 25, name: '25', big: 1 }; if (r > R.d1) return { n: 0, name: 'Miss' };
  const k = Math.floor(((Math.atan2(x, y) / (Math.PI * 2) * 20) + 20.5) % 20), s = ORDER[k]; if (r >= R.d0) return { n: s * 2, name: 'Double ' + s, big: 1 }; if (r >= R.t0 && r <= R.t1) return { n: s * 3, name: 'Triple ' + s + '!', big: s > 14 ? 2 : 1 }; return { n: s, name: String(s) };
}
// where to aim for a given number (used by the finishing hint)
const spotOf = n => { if (n === 50) return [0, 0, 'the bullseye']; if (n === 25) return [0, .09, 'the green ring']; const at = (s, r) => { const a = ORDER.indexOf(s) / 20 * Math.PI * 2; return [Math.sin(a) * r, Math.cos(a) * r]; }; if (n <= 20) return [...at(n, .77), String(n)]; if (n <= 40 && n % 2 === 0) return [...at(n / 2, .957), 'double ' + n / 2]; if (n <= 60 && n % 3 === 0) return [...at(n / 3, .6), 'triple ' + n / 3]; return null; };

// ---------- scene ----------
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x140c0a); const camera = new THREE.PerspectiveCamera(36, view.W / view.H, .05, 60);
reflections(scene, { top: 0x6a4a34, mid: 0x3a2418, ground: 0x2a1810, lamp: 0xffdfb0, lampPower: 8, intensity: .5 });
scene.add(new THREE.HemisphereLight(0xffe6c8, 0x3a2418, .9)); const lamp = new THREE.SpotLight(0xfff0d8, 34, 12, .62, .55, 1.3); lamp.position.set(0, 3.6, 3.2); lamp.target.position.set(0, 0, 0); scene.add(lamp, lamp.target);
{
  const brick = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#4a342a'; c.fillRect(0, 0, w, h); for (let r = 0; r < 12; r++) for (let k = -1; k < 6; k++) { c.fillStyle = `hsl(${rand(10, 20)},${rand(38, 52)}%,${rand(24, 33)}%)`; c.fillRect(k * w / 5 + (r % 2) * w / 10 + 3, r * h / 12 + 3, w / 5 - 6, h / 12 - 6); } for (let i = 0; i < 4000; i++) { c.fillStyle = Math.random() < .5 ? 'rgba(0,0,0,.13)' : 'rgba(255,220,180,.05)'; c.fillRect(rand(0, w), rand(0, h), 2, 2); } }, [5, 3]);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), new THREE.MeshStandardMaterial({ map: brick, roughness: .9 })); wall.position.z = -.12; scene.add(wall);
  const sur = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.62, .12, 72), new THREE.MeshStandardMaterial({ color: 0x181414, roughness: .85 })); sur.rotation.x = Math.PI / 2; sur.position.z = -.07; scene.add(sur);
  const board = canvasTex(1400, 1400, (c, w) => {
    const m = w / 2, u = m / 1.34; c.fillStyle = '#101010'; c.beginPath(); c.arc(m, m, m, 0, 7); c.fill(); const seg = (k, r0, r1, col) => { const a = (k - .5) / 20 * Math.PI * 2 - Math.PI / 2, b = a + Math.PI / 10; c.fillStyle = col; c.beginPath(); c.arc(m, m, r1 * u, a, b); c.arc(m, m, r0 * u, b, a, true); c.fill(); };
    for (let k = 0; k < 20; k++) { const d = k % 2 === 0; seg(k, 0, R.d1, d ? '#1a1a1a' : '#f1e3c0'); seg(k, R.t0, R.t1, d ? '#d8262c' : '#1d9a4a'); seg(k, R.d0, R.d1, d ? '#d8262c' : '#1d9a4a'); }
    c.fillStyle = '#1d9a4a'; c.beginPath(); c.arc(m, m, R.outer * u, 0, 7); c.fill(); c.fillStyle = '#d8262c'; c.beginPath(); c.arc(m, m, R.bull * u, 0, 7); c.fill();
    for (let i = 0; i < 22000; i++) { const a = rand(0, 7), r = Math.sqrt(Math.random()) * u; c.fillStyle = Math.random() < .5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.05)'; c.fillRect(m + Math.cos(a) * r, m + Math.sin(a) * r, 2, 2); }
    c.strokeStyle = '#d5d8dc'; c.lineWidth = 3; for (const r of [R.bull, R.outer, R.t0, R.t1, R.d0, R.d1]) { c.beginPath(); c.arc(m, m, r * u, 0, 7); c.stroke(); } for (let k = 0; k < 20; k++) { const a = (k - .5) / 20 * Math.PI * 2; c.beginPath(); c.moveTo(m + Math.cos(a) * R.outer * u, m + Math.sin(a) * R.outer * u); c.lineTo(m + Math.cos(a) * u, m + Math.sin(a) * u); c.stroke(); }
    c.fillStyle = '#fff'; c.font = '800 88px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; ORDER.forEach((n, k) => { const a = k / 20 * Math.PI * 2; c.fillText(n, m + Math.sin(a) * 1.165 * u, m - Math.cos(a) * 1.165 * u + 5); });
  }); board.anisotropy = 8;
  const b = new THREE.Mesh(new THREE.CircleGeometry(1.34, 80), new THREE.MeshStandardMaterial({ map: board, roughness: .8 })); scene.add(b);
}
motes(scene, 70, [-2.5, 2.5, -1.5, 1.8, .3, 3], { size: .012, opacity: .45, color: 0xffe0b0 });
const rings = new Rings(scene, 6), dust = new Particles(scene, 160, false), spark = new Particles(scene, 200, true);
function makeDart(col) {
  col = new THREE.Color(col).multiplyScalar(.6); const g = new THREE.Group(), st = new THREE.MeshStandardMaterial({ color: 0xd8dce4, metalness: .95, roughness: .22 }), bl = new THREE.MeshStandardMaterial({ color: 0x9a8a5a, metalness: 1, roughness: .35 }), cl = new THREE.MeshStandardMaterial({ color: col, roughness: .5, side: THREE.DoubleSide, emissive: col, emissiveIntensity: .05 });
  const cyl = (a, b, h, z, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, 12), m); o.rotation.x = Math.PI / 2; o.position.z = z; g.add(o); }; cyl(.008, .0015, .1, .05, st); cyl(.02, .02, .2, .2, bl); for (let i = 0; i < 6; i++) cyl(.0225, .0225, .012, .13 + i * .028, st); cyl(.008, .012, .16, .38, cl);
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(.075, .06); s.lineTo(.075, .17); s.lineTo(0, .2); for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.ShapeGeometry(s), cl), h = new THREE.Group(); f.rotation.x = Math.PI / 2; h.rotation.z = i * Math.PI / 2 + .78; h.position.z = .4; h.add(f); g.add(h); } g.scale.setScalar(1.15); return g;      // tip at the origin, flights towards +z
}
const MODES = [{ id: '301', name: '301', sub: 'Count down to exactly 0', col: '#ff6a5a' }, { id: 'high', name: 'High Score', sub: '5 rounds, most points wins', col: '#5fd08a' }];

export const Darts = {
  id: 'darts', scene, camera, swingOn: 1e9,
  howto: {
    title: 'Darts', color: '#ff6a5a', pose: 'remote', phone: 'Darts: point to aim, then flick the phone (or press A) to throw.',
    lines: ['Hold the phone like a dart, top edge pointing at the TV.', 'Point to aim. The circle grows and shrinks: throw when it’s small.', 'Flick the phone towards the TV to throw, or just press A.', 'Three darts each, then it’s the next person’s turn.', 'Up to 4 people. Not enough phones? Just pass one around.']
  },
  enter() { this.clear(); Object.assign(this, { state: 'setup', hover: '', count: Math.max(1, players.filter(p => p.active).length), t: 0, aim: V(0, 0, 0), hist: [], fl: players.map((_, i) => new Flick(i, 235)), cam: 0, picked: false }); },
  begin() { audio(); this.count = Math.max(1, players.filter(p => p.active).length); },
  onJoin() { if (this.state === 'setup' && !this.picked) this.count = Math.max(this.count, players.filter(p => p.active).length); },
  clear() { (this.darts || []).forEach(d => scene.remove(d.g)); this.darts = []; },
  start(m) { this.mode = m; this.P = Array.from({ length: this.count }, () => ({ s: m === '301' ? 301 : 0, best: 0, bulls: 0 })); this.cur = 0; this.round = 1; this.clear(); sfx.cheer(); this.turn(); },
  phone(i = this.cur) { return players[i].active ? i : 0; },
  turn() { this.clear(); this.n = 0; this.got = []; this.from = this.P[this.cur].s; this.state = 'ready'; const share = this.P.length > 1 && !players[this.cur].active; this.t = share ? 2.4 : 1.1; this.share = share; const ph = this.phone(); this.fl.forEach(f => { f.s = null; f.rest = .5; }); players.forEach((p, i) => p.active && p.send({ t: 'hint', text: i === ph ? 'Player ' + (this.cur + 1) + ': your turn! Aim and flick' : 'Player ' + (this.cur + 1) + ' is throwing' })); buzz(70, ph); },
  press(k) {
    if (this.state === 'over') { if (this.t > .8) k === 'a' ? this.start(this.mode) : this.enter(); return; }
    if (k === 'b') { this.state === 'setup' ? go(games.menu) : this.enter(); return; } if (k !== 'a') return;
    if (this.state === 'setup') { const h = this.hover; if (h[0] === 'n') { this.count = +h[1]; this.picked = true; sfx.blip(); } else if (h[0] === 'm') this.start(MODES[+h[1]].id); return; }
    if (this.phone() === 0) this.throwIt();
  },
  pressP(n, k) { if (k === 'a' && this.state === 'aim' && this.phone() === n) this.throwIt(); },
  ringR() { return lerp(.045, .24, .5 - .5 * Math.cos(this.breath * 3.7)); },
  throwIt(back = 0) {
    if (this.state !== 'aim' || this.t > -.15) return; const now = performance.now(), h = back ? this.hist.find(q => now - q[0] <= back) || this.hist[0] : null, ax = h ? h[1] : this.aim.x, ay = h ? h[2] : this.aim.y, rr = h ? h[3] : this.ringR(), a = rand(0, 6.28), r = rr * Math.sqrt(Math.random());
    const d = { g: makeDart(new THREE.Color(PCOLORS[this.cur]).getHex()), k: 0, x: ax + Math.cos(a) * r, y: ay + Math.sin(a) * r, from: V(lerp(ax, 0, .3) + .18, ay * .4 - .55, 3.6), wob: 1 }; scene.add(d.g); this.darts.push(d); this.fly = d; this.state = 'fly'; noise(.12, { f: 1500, f2: 3200, q: 2, vol: .25 }); buzz(25, this.phone()); this.place(d);
  },
  place(d) { const k = d.k, p = d.g.position; p.lerpVectors(d.from, V(d.x, d.y, 0), k); p.y += Math.sin(k * Math.PI) * .22; const q = Math.min(1, k + .06), nx = lerp(d.from.x, d.x, q), ny = lerp(d.from.y, d.y, q) + Math.sin(q * Math.PI) * .22, nz = lerp(d.from.z, 0, q); if (k < .94) d.g.lookAt(2 * p.x - nx, 2 * p.y - ny, 2 * p.z - nz); },
  land(d) {
    const s = scoreAt(d.x, d.y), P = this.P[this.cur], sp = toScreen(V(d.x, d.y, 0), camera); let n = s.n, bust = false; this.n++; d.wob = 1; const on = hyp(d.x, d.y) < 1.6;
    noise(.05, { f: 700, vol: .6 }); tone(130, .09, { vol: .6, f2: 65 }); fx.hit(s.big === 2 ? .8 : .3, { stop: s.big === 2 ? .07 : .02, dir: [0, .4] }); dust.spawn(V(d.x, d.y, .02), 6, ['#e8d8b0', '#8a7a5a'], .8, .012, -4, .5); buzz(s.big === 2 ? 160 : 35, this.phone());
    if (this.mode === '301') { if (P.s - n < 0) { bust = true; n = 0; } P.s -= n; } else P.s += n; this.got.push(bust ? 'Too many' : n);
    if (s.big) { rings.spawn(V(d.x, d.y, .04), { color: s.big === 2 ? 0xffd84a : 0xffffff, r: s.big === 2 ? .7 : .35, d: .4 }); if (s.big === 2) { spark.spawn(V(d.x, d.y, .1), 40, ['#ffd84a', '#ffffff', PCOLORS[this.cur]], 2.6, .03, -3, .8); sfx.cheer(); } else tone(990, .12, { vol: .2 }); } if (s.n === 50) P.bulls++;
    pop(sp.x, sp.y - 45, bust ? 'Too many! Doesn’t count' : on ? s.name : 'Off the board!', bust || !s.n ? '#ffb0a0' : s.big === 2 ? '#ffd84a' : '#ffffff', s.big === 2 ? 64 : 46); P.best = Math.max(P.best, n);
    if (this.mode === '301' && P.s === 0) { this.state = 'end'; this.t = 1.6; this.winner = this.cur; fx.slow(.6, .35); sfx.cheer(); return; } this.state = this.n >= 3 ? 'end' : 'aim'; this.t = this.n >= 3 ? 1.7 : .25;
  },
  next() {
    if (this.mode === '301' && this.P[this.cur].s === 0) return this.finish(); this.cur++; if (this.cur >= this.P.length) { this.cur = 0; this.round++; if (this.mode === 'high' && this.round > 5) return this.finish(); } this.turn();
  },
  finish() {
    this.state = 'over'; this.t = 0; const S = this.P.map((p, i) => [p.s, i]).sort((a, b) => this.mode === '301' ? a[0] - b[0] : b[0] - a[0]), solo = this.P.length === 1, tie = !solo && S[0][0] === S[1][0], w = S[0][1]; const sc = this.mode === '301' ? Math.max(10, 400 - this.round * 12) : S[0][0], best = solo && sc > store.get('darts'); if (best) store.set('darts', sc); sfx.cheer(); buzz(300, this.phone(w));
    this.over = { title: solo ? (this.mode === '301' ? 'You did it!' : S[0][0] + ' points') : tie ? 'It’s a tie!' : 'Player ' + (w + 1) + ' wins!', lines: solo ? [this.mode === '301' ? 'Finished in round ' + this.round : 'Best dart: ' + this.P[0].best] : S.map(([s, i]) => 'Player ' + (i + 1) + ': ' + s + (this.mode === '301' ? s ? ' left' : ' · finished' : ' points')), best, col: tie || solo ? '#d8483a' : PCOLORS[w] };
  },
  buttons() { const { W, H } = view, w = W * .3, b = []; MODES.forEach((m, i) => b.push({ id: 'm' + i, x: W / 2 - w - W * .015 + i * (w + W * .03), y: H * .56, w, h: H * .24 })); const s = H * .115; for (let i = 1; i <= 4; i++) b.push({ id: 'n' + i, x: W / 2 + (i - 2.5) * s * 1.3 - s / 2, y: H * .35, w: s, h: s }); return b; },
  update(dt, t) {
    this.t += this.state === 'over' ? dt : -dt; this.breath = (this.breath || 0) + dt; const f = this.fl.map(q => q.update(dt)); rings.update(dt); dust.update(dt); spark.update(dt); this.darts.forEach(d => { if (d.k >= 1 && d.wob > 0) { d.wob -= dt * 2.4; d.g.rotation.x = d.rx + Math.sin(d.wob * 34) * .07 * Math.max(0, d.wob); } });
    if (this.state === 'setup') { const b = this.buttons().find(q => inp.x > q.x && inp.x < q.x + q.w && inp.y > q.y && inp.y < q.y + q.h), h = b ? b.id : ''; if (h && h !== this.hover) sfx.blip(); this.hover = h; }
    else if (this.state !== 'over') {
      const i = this.phone(), p = players[i], ms = p.mode === 'mouse', yaw = ms ? p.ayaw : p.sayaw, pit = ms ? p.apitch : p.sapitch - p.pitch0, tx = clamp(yaw / 15 * 1.2, -1.7, 1.7), ty = clamp(pit / 15 * 1.2, -1.35, 1.35), calm = clamp(1 - p.angSpeed / 160, 0, 1), k = p.speed > 180 && !ms ? 0 : 1 - Math.exp(-dt * lerp(20, 8, calm)); this.aim.x = lerp(this.aim.x, tx, k); this.aim.y = lerp(this.aim.y, ty, k);
      const now = performance.now(); this.hist.push([now, this.aim.x, this.aim.y, this.ringR()]); while (this.hist.length > 2 && now - this.hist[0][0] > 500) this.hist.shift();
      if (this.state === 'ready' && this.t <= 0) { this.state = 'aim'; this.t = 0; } if (this.state === 'aim' && f[i] && !ms) this.throwIt(210);
      if (this.state === 'fly') { const d = this.fly; d.k = Math.min(1, d.k + dt / .3); this.place(d); if (d.k >= 1) { d.g.rotation.set(rand(.02, .2), rand(-.16, .16), rand(0, 1.5)); d.rx = d.g.rotation.x; this.land(d); } } if (this.state === 'end' && this.t <= 0) this.next();
    }
    // lean in a little to look at the board after the last dart
    this.cam = lerp(this.cam, this.state === 'end' ? 1 : 0, 1 - Math.exp(-dt * 4)); const c = this.cam, d = this.darts[this.darts.length - 1]; camera.position.set(-.16 + c * (d ? d.x * .3 : 0), c * (d ? d.y * .3 : 0) + Math.sin(t * .6) * .008, 4.5 - c * .8); camera.lookAt(-.16 + c * (d ? d.x * .3 : 0), c * (d ? d.y * .3 : 0), 0);
  },
  draw2d(t) {
    const { W, H } = view;
    if (this.state === 'setup') {
      ctx.fillStyle = 'rgba(20,10,8,.66)'; ctx.fillRect(0, 0, W, H); text('Darts', W / 2, H * .14, H * .11, '#ff6a5a', 'center', 800, 12); text('How many people?', W / 2, H * .285, H * .042, '#ffe8d8', 'center', 700, 6);
      this.buttons().forEach(b => { const on = b.id === this.hover, n = +b.id[1]; if (b.id[0] === 'n') { const s = n === this.count; ctx.fillStyle = s ? '#ffd84a' : on ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.14)'; rrect(b.x, b.y, b.w, b.h, 16); ctx.fill(); text(String(n), b.x + b.w / 2, b.y + b.h / 2, b.h * .62, s ? '#3a1810' : '#fff', 'center', 800); } else { const m = MODES[n]; ctx.fillStyle = on ? 'rgba(90,34,26,.97)' : 'rgba(50,22,18,.9)'; rrect(b.x, b.y, b.w, b.h, 20); ctx.fill(); ctx.lineWidth = on ? 7 : 3; ctx.strokeStyle = m.col; rrect(b.x, b.y, b.w, b.h, 20); ctx.stroke(); text(m.name, b.x + b.w / 2, b.y + b.h * .4, b.h * .34, '#fff', 'center', 800); text(m.sub, b.x + b.w / 2, b.y + b.h * .76, b.h * .15, m.col, 'center', 700); } });
      const ph = players.filter(p => p.active).length; text(this.count > ph ? 'Fewer phones than people: you’ll pass Player 1’s phone around' : 'Pick a game to start', W / 2, H * .9, H * .032, '#ffe8d8', 'center', 600, 6); pointer('#ffd84a'); return;
    }
    if (this.state === 'over') { results(this.over.title, this.over.lines, this.over.best, this.over.col); return; }
    const c = PCOLORS[this.cur], P = this.P[this.cur], h = H * .13, w = W * .185;
    this.P.forEach((p, i) => { const on = i === this.cur, y = H * .1 + i * h * 1.12, x = W * .02 + (on ? W * .008 : 0); ctx.fillStyle = on ? 'rgba(40,20,16,.95)' : 'rgba(24,14,12,.72)'; rrect(x, y, w, h, 14); ctx.fill(); ctx.fillStyle = PCOLORS[i]; rrect(x, y, w * .035, h, 6); ctx.fill(); if (on) { ctx.lineWidth = 4; ctx.strokeStyle = PCOLORS[i]; rrect(x, y, w, h, 14); ctx.stroke(); } text(this.P.length === 1 ? 'You' : 'Player ' + (i + 1), x + w * .1, y + h * .24, h * .21, PCOLORS[i], 'left', 800); text(String(p.s), x + w * .1, y + h * .67, h * .46, '#fff', 'left', 800); if (this.mode === '301') text('to go', x + w * .92, y + h * .72, h * .18, '#c8b0a4', 'right', 600); });
    // three darts of this turn
    const rx = W * .845; text(this.mode === 'high' ? 'Round ' + this.round + ' of 5' : 'Round ' + this.round, rx + W * .06, H * .12, H * .034, '#ffe8d8', 'center', 700, 5); for (let i = 0; i < 3; i++) { const y = H * .155 + i * H * .1; ctx.fillStyle = 'rgba(24,14,12,.8)'; rrect(rx, y, W * .12, H * .082, 12); ctx.fill(); const g = this.got[i]; text(g == null ? (i === this.n ? '●' : '–') : String(g), rx + W * .06, y + H * .042, typeof g === 'string' ? H * .026 : H * .05, g == null ? (i === this.n ? c : '#7a6a62') : '#fff', 'center', 800); }
    if (this.mode === '301' && this.state === 'aim') { const s = spotOf(P.s); if (s) { const q = toScreen(V(s[0], s[1], 0), camera); text('Hit ' + s[2] + ' to win!', W / 2, H * .955, H * .042, '#ffd84a', 'center', 800, 8); ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(q.x, q.y, H * (.03 + Math.sin(t * 6) * .006), 0, 7); ctx.stroke(); } }
    if (this.state === 'aim' || this.state === 'ready') { const a = toScreen(V(this.aim.x, this.aim.y, 0), camera), e = toScreen(V(this.aim.x + this.ringR(), this.aim.y, 0), camera), r = Math.abs(e.x - a.x), good = this.ringR() < .09; ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, 7); ctx.stroke(); ctx.lineWidth = 5; ctx.strokeStyle = good ? '#7ef0a4' : c; ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, 7); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(a.x, a.y, H * .006, 0, 7); ctx.fill(); if (this.round === 1 && this.state === 'aim' && !(this.mode === '301' && spotOf(P.s))) text(good ? 'Now! Flick!' : 'Aim… flick when the circle is small', W / 2, H * .955, H * .04, good ? '#7ef0a4' : '#fff', 'center', 800, 7); }
    if (this.state === 'ready') { text(this.P.length === 1 ? 'Your turn' : 'Player ' + (this.cur + 1), W / 2, H * .42, H * .13, c, 'center', 800, 14); if (this.share) text('Pass the phone to Player ' + (this.cur + 1), W / 2, H * .55, H * .05, '#fff', 'center', 700, 8); }
    if (this.state === 'end') { const s = this.got.reduce((a, b) => a + (typeof b === 'number' ? b : 0), 0); text(this.mode === '301' && P.s === 0 ? 'Finished!' : s + (s > 99 ? '! Wow!' : ' this turn'), W / 2, H * .93, H * .065, s > 59 || P.s === 0 ? '#ffd84a' : '#fff', 'center', 800, 10); }
  }
};
glow(Darts, { strength: .12, radius: .35, threshold: 1.2, vignette: .42, sat: 1.12 });
