// Conductor: the phone is the baton. Every downward beat you give is one beat of the music: beat faster and the orchestra
// speeds up, beat bigger and it plays louder, stop and it holds. Point at a section and press A to cue it in.
// The scores are in conductor-music.js, the instruments in stage-dsp.js, the posable musicians in stage.js.
import { THREE, view, ctx, inp, sfx, buzz, go, games, text, rrect, results, pop, toScreen, pointer, canvasTex, store, clamp, lerp, rand,
  noise, AC, master, audio, fx, plate, keycap, fit, quality } from './core.js?v=34';
import { glow, reflections, motes, beam, Rings } from './look.js?v=34';
import { loadModel } from './assets.js?v=34';
import { Crew, Bank, audience, lay, SKINS, HAIRS } from './stage.js?v=34';
import { PIECES, ask } from './conductor-music.js?v=34';

const [stageM, houseM, peopleM] = await Promise.all(['stage', 'house', 'people'].map(n => loadModel(`conductor/${n}.glb`)));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), RAD = Math.PI / 180, TAU = Math.PI * 2, damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt)), ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const SECT = { violin: { name: 'Violins', col: '#ffb03a' }, wind: { name: 'Woodwinds', col: '#7ec8ff' }, brass: { name: 'Brass', col: '#ffe27a' }, cello: { name: 'Cellos', col: '#ff8a6a' }, timp: { name: 'Timpani', col: '#c8a8ff' } };

// ---------- the orchestra's sound: every section has its own seat in the room, one shared hall, a limiter at the end ----------
let bank = null, orch = null, limiter = null, wetG = null, seatOf = {}, tapped = null;
const LEVEL = { str: .52, flute: .4, oboe: .3, clar: .38, bassoon: .42, horn: .56, tpt: .4, tbn: .42, choir: .5, harp: .34, pizz: .62, timp: .62, bd: .6, cym: .3, tri: .16, sd: .3 };
function setupSound() {
  bank ||= Bank.get('orchestra'); if (!AC || !master) return;
  if (!orch) {
    orch = AC.createGain(); orch.gain.value = .5; limiter = AC.createDynamicsCompressor(); limiter.threshold.value = -9; limiter.knee.value = 8; limiter.ratio.value = 12; limiter.attack.value = .004; limiter.release.value = .22; const air = AC.createBiquadFilter(), mud = AC.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 2600; air.gain.value = 3; mud.type = 'peaking'; mud.frequency.value = 210; mud.Q.value = .8; mud.gain.value = -3; orch.connect(air).connect(mud).connect(limiter).connect(master);
    for (const [k, pan] of Object.entries({ violin: -.5, wind: -.12, brass: .3, cello: .48, timp: .06, harp: -.62, choir: 0 })) { const g = AC.createGain(); let o = g; if (AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = pan; g.connect(p); o = p; } o.connect(orch); seatOf[k] = g; }
  }
  if (!wetG && bank.has('hall')) { const c = bank.room('hall'); if (c) { const hp = AC.createBiquadFilter(), lp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 160; lp.type = 'lowpass'; lp.frequency.value = 6500; wetG = AC.createGain(); wetG.gain.value = .3; orch.connect(hp).connect(lp).connect(c).connect(wetG).connect(limiter); } }
}
function voice(e) { if (e.i) return e.i; if (e.s === 'violin' || e.s === 'cello') return 'str'; if (e.s === 'wind') return e.n >= 77 ? 'flute' : e.n >= 68 ? 'oboe' : e.n >= 55 ? 'clar' : 'bassoon'; if (e.s === 'brass') return e.n >= 64 ? 'tpt' : e.n >= 52 ? 'horn' : 'tbn'; return e.s; }
function sound(e, t, dur, dyn, cued) {
  if (!AC || AC.state !== 'running' || !orch || !bank) return; const I = voice(e), out = seatOf[e.s] || orch, v = e.v * LEVEL[I] * (.19 + .81 * dyn ** 1.3) * (cued ? 1.22 : 1), f = 440 * 2 ** ((e.n - 69) / 12); t += Math.random() * .007;
  if (I === 'bd' || I === 'cym' || I === 'tri' || I === 'sd') { bank.hit(I, { v, at: t, out }); return; }
  if (I === 'timp' || I === 'pizz' || I === 'harp') { bank.note(I, e.n, { v, at: t, a: 0, out, lp: I === 'harp' ? 0 : 900 + 5000 * dyn }); return; }
  const br = I === 'tpt' || I === 'tbn' || I === 'horn', lp = Math.min(13000, br ? f * (2.2 + 9 * dyn) + 300 : 1500 + f * (1.5 + 5 * dyn));      // louder is also brighter
  bank.note(I, e.n, { v, at: t, dur: e.short ? dur * .85 : dur, a: e.short ? .016 : I === 'str' ? .055 : br ? .035 : .03, r: e.short ? .1 : I === 'str' || I === 'choir' ? .3 : .16, lp, lp0: br ? f * 1.6 : 0, out });
}
let claps = []; const hush = (rel = .4) => { for (const s of claps) try { s.g.gain.setTargetAtTime(0, AC.currentTime, rel); s.stop(AC.currentTime + rel * 5); } catch (_) {} claps = []; };
function applaud(k) { hush(.1); if (!AC || !bank) return; const add = (n, v, a) => { const s = bank.hit(n, { v: .0001 }); if (s) { s.g.gain.setTargetAtTime(v, AC.currentTime, a); claps.push(s); } }; add('clap', .34 + .16 * k, .25); if (k >= .3) add('ovation', .95 * k, .5); if (k > .75) { const s = bank.hit('ovation', { v: .0001, rate: 1.12 }); if (s) { s.g.gain.setTargetAtTime(.6, AC.currentTime + .6, .6); claps.push(s); } } }

// ---------- the hall ----------
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0d0708); scene.fog = new THREE.Fog(0x160b0a, 14, 42);
const camera = new THREE.PerspectiveCamera(58, view.W / view.H, .05, 80);
reflections(scene, { top: 0x4a2818, mid: 0x34180f, ground: 0x4a2a14, lamp: 0xffdca8, lampPower: 8, intensity: .5 });
const hemi = new THREE.HemisphereLight(0xffd2a0, 0x3a1a10, .55), key = new THREE.SpotLight(0xfff0da, 190, 26, .62, .8, 1.4), fill = new THREE.DirectionalLight(0xffdcc0, .9), rim = new THREE.SpotLight(0x8fa8ff, 130, 22, .9, .8, 1.3), cueL = new THREE.PointLight(0xffb03a, 0, 5, 1.6), houseL = new THREE.PointLight(0xffdcb8, 0, 34, 1.1); fill.position.set(1.5, 3.2, 8); scene.add(fill, hemi, key, key.target, rim, rim.target, cueL, houseL);
key.position.set(-3, 8.2, 6.8); key.target.position.set(0, .2, -2.2); rim.position.set(4.5, 8.6, -7); rim.target.position.set(-.5, 0, -1); houseL.position.set(0, 8.4, 8.6);
key.castShadow = true; key.shadow.mapSize.set(1536, 1536); key.shadow.camera.near = 4; key.shadow.camera.far = 20; key.shadow.bias = -.0006; key.shadow.normalBias = .03;
const orchG = new THREE.Group(), houseG = new THREE.Group(); scene.add(orchG, houseG); for (const [m, g] of [[stageM, orchG], [houseM, houseG]]) { m.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = g === orchG; } }); g.add(m); }
{
  const boards = canvasTex(1024, 1024, (c, w, h) => { for (let i = 0; i < 16; i++) { let y = rand(-300, 0); while (y < h) { const L = rand(260, 520); c.fillStyle = `hsl(${rand(22, 29)},${rand(48, 60)}%,${rand(24, 33)}%)`; c.fillRect(i * w / 16, y, w / 16 - 2, L - 2); for (let k = 0; k < 24; k++) { c.fillStyle = `rgba(30,12,4,${rand(.05, .16)})`; c.fillRect(i * w / 16 + rand(0, 60), y + rand(0, L * .6), 1.5, rand(30, 160)); } y += L; } } }, [3, 3]);
  const fl = new THREE.Mesh(new THREE.CircleGeometry(12.5, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: boards, roughness: .34 })); fl.position.set(0, 0, -7.2); { const p = fl.geometry.attributes.position, u = fl.geometry.attributes.uv; for (let i = 0; i < p.count; i++) { const z = Math.min(p.getZ(i), 10.4); p.setZ(i, z); u.setXY(i, p.getX(i) / 12, z / 12); } } fl.receiveShadow = true; orchG.add(fl);
  const wood = new THREE.MeshStandardMaterial({ color: 0x6a3418, roughness: .4 }), gold = new THREE.MeshStandardMaterial({ color: 0xe8b04a, roughness: .28, metalness: 1 }), front = new THREE.Mesh(new THREE.BoxGeometry(24, 1.75, .14), wood); front.position.set(0, -.88, 3.2); scene.add(front); const lip = new THREE.Mesh(new THREE.BoxGeometry(24, .06, .2), gold); lip.position.set(0, .0, 3.2); scene.add(lip);
  const pod = new THREE.Mesh(new THREE.CylinderGeometry(.75, .8, .22, 40), new THREE.MeshStandardMaterial({ color: 0x7a1420, roughness: .85 })); pod.position.set(0, .11, 2.05); pod.receiveShadow = true; scene.add(pod); const pr = new THREE.Mesh(new THREE.TorusGeometry(.78, .022, 8, 48).rotateX(Math.PI / 2), gold); pr.position.set(0, .215, 2.05); scene.add(pr);
}
const dust = motes(scene, 160, [-6, 6, .4, 6, -8, 1.5], { size: .016, opacity: .42, color: 0xffe0b0 });

// ---------- the players ----------
const CZ = 2.0, crew = new Crew(orchG, peopleM, 72, { cast: /torso/ }), folk = [], chairs = [], stands = [], drumsAt = [];
const MAN = ['hairShort', 'hairCurly', 'hairBald', 'hairShort'], WOMAN = ['hairBun', 'hairLong', 'hairPony', 'hairCurly']; let kk = 0;
function seat(sec, ins, a, r, lift, { stand = true, up = false } = {}) {
  a *= RAD; const x = Math.sin(a) * r, z = CZ - Math.cos(a) * r, ry = Math.atan2(-x, 1.7 - z), i = kk++, w = (i * 7 + 3) % 5 < 2 && !up, m = new THREE.Matrix4();
  const p = crew.add({ at: [x, lift, z], ry, legs: up ? 'legsStand' : w ? 'gownSeat' : 'legsSeat', torso: w ? 'torsoGown' : 'torsoTail', hairPart: (w ? WOMAN : MAN)[(i * 5 + (i >> 2)) % 4], extra: i % 6 === 1 ? 'glasses' : !w && i % 5 === 2 ? 'beard' : null, cloth: w ? [0x2a1a3a, 0x3a1424, 0x16283c][i % 3] : 0x17171e, skin: SKINS[(i * 5 + 1) % 6], hair: HAIRS[(i * 3 + (i >> 1)) % 8], hip: up ? .89 : .52 });
  Object.assign(p, { sec, ins, ph: (i * .618) % 1, i, rise: 0 }); const at = (dx, dy, dz, rot = 0) => { const c = Math.cos(ry), s = Math.sin(ry); return new THREE.Matrix4().makeRotationY(ry + rot).setPosition(x + dx * c + dz * s, lift + dy, z - dx * s + dz * c); };
  if (!up) chairs.push(at(0, 0, 0)); if (stand && i % 2 === 0) stands.push(at(ins === 'violin' ? -.2 : .3, -.12, ins === 'cello' ? 1.25 : .98, Math.PI));
  if (ins === 'timpani') { drumsAt.push(at(-.42, 0, .55, .3), at(.42, 0, .55, -.3)); p.X0 = crew.give(p, 'mallet'); p.X1 = crew.give(p, 'mallet'); } else if (ins === 'harp') { p.X0 = crew.give(p, 'harp', 'root'); p.X0.m.makeTranslation(.06, 0, .62); } else { p.X0 = crew.give(p, ins); if (ins === 'violin') p.X1 = crew.give(p, 'bow'); else if (ins === 'cello' || ins === 'bass') p.X1 = crew.give(p, 'bowBig'); else if (ins === 'trombone') p.X1 = crew.give(p, 'slide'); }
  folk.push(p); return p;
}
for (const [r, A] of [[2.95, [-64, -40]], [3.95, [-68, -49, -30]], [4.95, [-65, -50, -35]]]) for (const a of A) seat('violin', 'violin', a, r, 0); seat('violin', 'violin', -13, 3.7, 0);
seat('cello', 'cello', 13, 3.8, 0); for (const [r, A] of [[3.05, [42, 66]], [4.15, [34, 53, 71]]]) for (const a of A) seat('cello', 'cello', a, r, 0); for (const a of [49, 62]) seat('cello', 'bass', a, 5.35, 0, { up: true, stand: false });
for (const [ins, a] of [['flute', -30], ['flute', -20], ['oboe', -10], ['oboe', 0]]) seat('wind', ins, a, 6.2, .22); for (const [ins, a] of [['clarinet', -31], ['clarinet', -21.5], ['bassoon', -12]]) seat('wind', ins, a, 7.4, .46);
for (const a of [11, 21, 31]) seat('brass', 'horn', a, 6.2, .22); for (const [ins, a] of [['trumpet', 8], ['trumpet', 16.5], ['trombone', 26], ['trombone', 36]]) seat('brass', ins, a, 7.4, .46);
seat('timp', 'timpani', -2, 8.75, .72, { up: true, stand: false }); seat('harp', 'harp', -46, 6.3, .22, { stand: false });
crew.props('chair', chairs); crew.props('stand', stands); crew.props('timpani', drumsAt);
for (const k in SECT) { const L = folk.filter(p => p.sec === k), c = V(); for (const p of L) c.add(V(p.at[0], p.at[1] + 1.15, p.at[2])); SECT[k].pos = c.divideScalar(L.length); }
const beams = {}; for (const k in SECT) { const p = SECT[k].pos; beams[k] = beam(scene, [p.x * .55, 8.6, p.z + 2.6], [p.x, 0, p.z], SECT[k].col, k === 'timp' ? 1.1 : 1.7, 0); }
// the one with the baton, seen from the house while you choose
const you = crew.add({ at: [0, .22, 2.0], ry: Math.PI, legs: 'legsStand', torso: 'torsoTail', hairPart: 'hairShort', cloth: 0x101016, skin: SKINS[0], hair: HAIRS[1], hip: .89 }); you.X0 = crew.give(you, 'mallet');

// ---------- how each instrument is held and played ----------
const bows = { violin: { s: .3, d: 1, v: 0 }, cello: { s: .3, d: 1, v: 0 } }, _o = V(), _f = V(), _u = V(), _c = V(), _d = V(), _h = V(), UPV = V(0, 1, 0), DN = V(0, -1, 0);
function string(p, B, on, act, pz) {                            // bowed: the instrument stays, the bow hand travels
  const vn = p.ins === 'violin', L = vn ? .35 : p.ins === 'cello' ? .76 : 1.12; if (vn) { _o.set(.085, .475, .075); _f.set(.62, -.06 + p.rise * .06, .78).normalize(); _u.set(-.42, .9, .1); } else if (p.ins === 'cello') { _o.set(.03, -.36, .36); _f.set(.1, .95, -.24).normalize(); _u.set(-.05, .24, .96); } else { _o.set(.2, -.72, .3); _f.set(.06, .98, -.12).normalize(); _u.set(-.35, .12, .93); }
  _u.addScaledVector(_f, -_u.dot(_f)).normalize(); lay(p.X0.m, _o, _f, _u); _d.crossVectors(_u, _f).normalize(); if (_d.x < 0) _d.negate();       // the bow runs from the right hand towards the left
  const top = vn ? .073 : p.ins === 'cello' ? .2 : .32; _c.copy(_o).addScaledVector(_f, L * (vn ? .5 : p.ins === 'cello' ? .52 : .6)).addScaledVector(_u, top); const s = pz ? .16 : B.s + (p.ph - .5) * .03; _h.copy(_c).addScaledVector(_d, -s).addScaledVector(_u, (1 - on) * .1 + (pz ? .05 + act * .04 : 0)); if (!vn) _h.y += .01;
  lay(p.X1.m, _h, _d, _u); p.hand[0].copy(_h).addScaledVector(_u, .035).addScaledVector(_d, -.03); p.pole[0].set(-.7, vn ? -.35 : -.1, -.2);
  const vib = Math.sin(p.t * 34 + p.ph * 9) * .004 * act; p.hand[1].copy(_o).addScaledVector(_f, L * (vn ? 1.28 : p.ins === 'cello' ? 1.16 : 1.2) + vib).addScaledVector(_u, vn ? -.015 : -.02); p.hand[1].x += .03; p.pole[1].set(.5, -.8, vn ? .1 : -.2);
}
function blow(p, act, dyn) {
  const k = p.ins, R = p.rise, m = p.X0.m; _o.set(0, .605, .125);
  if (k === 'flute') { lay(m, _o.set(0, .6, .125), _f.set(0, -.1, 1), UPV); p.hand[0].set(-.37, .55, .15); p.hand[1].set(-.13, .52, .19); p.pole[0].set(-.6, -.6, 0); p.pole[1].set(.7, -.6, .3); }
  else if (k === 'bassoon') { lay(m, _o.set(-.13, .2, .2), _f.set(.25, .25, .9), _u.set(.28, .95, -.2)); p.hand[0].set(-.14, .02, .24); p.hand[1].set(-.02, .38, .25); }
  else if (k === 'horn') { lay(m, _o, _f.set(0, -.18 + R * .2, 1), UPV); p.hand[0].set(-.2, .36, .3); p.hand[1].set(.05, .5, .3); }
  else if (k === 'trumpet' || k === 'trombone') { _f.set(0, -.2 + R * .32 + dyn * act * .1, 1).normalize(); lay(m, _o, _f, UPV); if (k === 'trumpet') { p.hand[0].copy(_o).addScaledVector(_f, .2); p.hand[0].x -= .04; p.hand[0].y -= .02; p.hand[1].copy(_o).addScaledVector(_f, .19); p.hand[1].x += .05; p.hand[1].y -= .06; } else { const sl = p.sl = lerp(p.sl || .1, p.slT || .1, .2); _h.copy(_o).addScaledVector(_f, sl); lay(p.X1.m, _h, _f, UPV); p.hand[0].copy(_o).addScaledVector(_f, .16 + sl); p.hand[0].y -= .04; p.hand[1].copy(_o).addScaledVector(_f, .06); p.hand[1].x += .05; p.hand[1].y -= .05; } p.pole[0].set(-.8, -.5, 0); p.pole[1].set(.8, -.5, 0); }
  else { lay(m, _o, _f.set(0, -.86 + R * .22, .62 + act * .06), _u.set(0, .6, .8)); _f.normalize(); const fg = Math.sin(p.t * 21 + p.ph * 9) * .006 * act; p.hand[0].copy(_o).addScaledVector(_f, .4 + fg); p.hand[0].x -= .03; p.hand[1].copy(_o).addScaledVector(_f, .23 - fg); p.hand[1].x += .03; }
}
function players(G, dt, t) {
  const b = G.pos || 0, playing = G.state === 'play' && !G.held || G.state === 'last', ready = G.state !== 'select' && G.state !== 'bow' && G.state !== 'over', dyn = G.dyn, bows2 = G.state === 'bow' || G.state === 'over';
  for (const k in bows) { const B = bows[k]; B.s += B.d * B.v * dt; if (B.s > .52) { B.s = .52; B.v = 0; } else if (B.s < .1) { B.s = .1; B.v = 0; } B.v *= Math.exp(-dt * .4); if (!playing) B.v *= Math.exp(-dt * 5); }
  for (const p of folk) {
    p.t = t; const act = G.act[p.sec] || 0, near = G.cue && !G.cue.done && G.cue.s === p.sec, want = near ? 1 : playing ? .25 + act * .5 : ready ? .55 : 0; p.rise = damp(p.rise, want, near ? 5 : 3.5, dt);
    const sw = playing ? 1 : .12, bt = playing ? b : t * .3; p.breath = near ? damp(p.breath, 2.2, 4, dt) : damp(p.breath, .4 + .8 * Math.sin(t * 1.5 + p.ph * 6) * (playing ? .5 : 1) + act * .4, 6, dt);        // a big breath in before they enter
    p.lean = damp(p.lean, .05 + sw * Math.sin((bt + p.ph * .05) * TAU) * .02 * (.4 + dyn) + act * .07 * dyn - p.rise * .06, 9, dt); p.side = Math.sin((bt * .5 + p.ph * .12) * TAU) * (.02 + .045 * dyn) * sw * (.35 + act); p.twist = Math.sin((bt * .25 + p.ph * .2) * TAU) * .05 * sw;
    p.nod = damp(p.nod, near || !playing ? -.1 : .06 + Math.max(0, Math.sin(bt * TAU + .6)) * .06 * act, 6, dt); p.turn = damp(p.turn, p.ins === 'violin' ? .2 : 0, 4, dt); p.tilt = p.ins === 'violin' ? .13 : 0; p.hop = 0;
    if (p.X1 && bows[p.sec]) string(p, bows[p.sec], playing || ready ? 1 : .3, act, G.pz && G.pz[p.sec] > b); else if (p.ins === 'timpani') { const q = act > .55 ? (act - .55) / .45 : 0, h = Math.floor(b * 2) % 2; for (const j of [0, 1]) { const z = j === h ? q : 0; p.hand[j].set(j ? .3 : -.3, .14 + (1 - z) * .14 + (j !== h ? .06 : 0), .42); const X = j ? p.X1 : p.X0; lay(X.m, p.hand[j], _f.set(j ? .1 : -.1, -.18 - z * .35 + (1 - z) * .25, 1), UPV); } p.lean += .1; }
    else if (p.ins === 'harp') { const a = act * Math.sin(b * TAU * 1.5); p.hand[0].set(-.03 + .02 * a, .38 + a * .1, .47 - .06 * a); p.hand[1].set(.15, .3 - a * .1, .5 + .06 * a); p.pole[0].set(-.9, -.2, 0); p.pole[1].set(.9, -.2, 0); }
    else blow(p, act, dyn);
    if (bows2) { p.lean = damp(p.lean, .12, 3, dt); }
    crew.pose(p);
  }
  const show = G.state === 'select' || G.fly < 1; you.scale = show ? 1 : .0001; { const f = _f.set(0, 0, -1).applyQuaternion(inp.q); you.hand[0].set(-.24 - clamp(f.x, -1, 1) * .3, .5 + clamp(f.y, -1, 1) * .4, .36); you.hand[1].set(.3, .32 + Math.sin(t * 1.3) * .05, .32); lay(you.X0.m, you.hand[0], _u.set(-f.x, f.y + .35, .8), UPV); you.lean = .04; you.breath = Math.sin(t * 1.4); crew.pose(you); }
  crew.flush();
}
// ---------- the audience ----------
const spots = []; for (let r = 0; r < 8; r++) for (let i = 0; i < 13; i++) if (i !== 6) spots.push([(i - 6) * .82 + (r % 2 ? .18 : -.18), -1.28 + r * .13, 5.6 + r * 1.05, Math.PI]); const stalls = spots.length;
for (const [y, r, n] of [[2.5, 12.75, 26], [5.5, 13.1, 24]]) for (let i = 0; i < n; i++) { const a = (180 - 68 + 136 * i / (n - 1)) * RAD, x = Math.sin(a) * r, z = 9 - Math.cos(a) * r; spots.push([x, y, z, Math.atan2(-x, 1 - z)]); }
const people = audience(houseG, spots, { palette: [0x3a2030, 0x26304a, 0x4a1e26, 0x2e2a40, 0x6a5a48, 0x1e3a3a, 0x8a7a68], bright: .95 });
{ const s = new THREE.Shape(); s.moveTo(-.33, -.5); s.lineTo(-.33, .3); s.quadraticCurveTo(-.33, .5, 0, .5); s.quadraticCurveTo(.33, .5, .33, .3); s.lineTo(.33, -.5); const g = new THREE.ExtrudeGeometry(s, { depth: .1, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 1, curveSegments: 5 }), m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x8a1420, roughness: .8 }), stalls), q = new THREE.Matrix4(); for (let i = 0; i < stalls; i++) m.setMatrixAt(i, q.makeTranslation(spots[i][0], spots[i][1] + .02, spots[i][2] + .2)); houseG.add(m); }
// flowers for a great night
const PET = 70, petG = new THREE.CircleGeometry(.045, 6), petals = new THREE.InstancedMesh(petG, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), PET), pet = Array.from({ length: PET }, () => ({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, a: 0, s: 0 })), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), ONE = V(1, 1, 1); petals.frustumCulled = false; petals.visible = false; scene.add(petals); { const c = new THREE.Color(); for (let i = 0; i < PET; i++) petals.setColorAt(i, c.set(['#ff4d6a', '#ffd0d8', '#ffe27a', '#ff8aa0'][i % 4])); }

// ---------- the baton in your hand ----------
let sleeve = null; const baton = new THREE.Group(), tip = new THREE.Object3D(); camera.add(new THREE.Object3D()); scene.add(baton);
{
  const M = (c, r = .5) => new THREE.MeshStandardMaterial({ color: c, roughness: r }), add = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); baton.add(o); return o; }, st = new THREE.CylinderGeometry(.0022, .0055, .44, 10).rotateX(-Math.PI / 2).translate(0, 0, -.25);
  add(st, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x887755, roughness: .35 })); const cork = add(new THREE.SphereGeometry(.017, 16, 12), M(0x9a5a28, .3)); cork.scale.z = 2; tip.position.z = -.47; baton.add(tip);
  const skin = new THREE.MeshStandardMaterial({ color: 0xc08a64, roughness: .6 }), h = peopleM.getObjectByName('hand').clone(); h.traverse(o => { if (o.isMesh) o.material = skin; }); const H = new THREE.Group(); H.add(h); H.rotation.set(Math.PI / 2, 0, 0); H.rotation.order = 'ZXY'; H.rotation.z = .35; H.scale.setScalar(1.12); H.position.set(.018, .022, .085); baton.add(H);
  add(new THREE.CylinderGeometry(.033, .035, .035, 20).rotateX(Math.PI / 2), M(0xb8b4ae, .8), .018, .02, .115); sleeve = new THREE.Mesh(new THREE.CylinderGeometry(.036, .062, 1, 20).translate(0, -.5, 0), M(0x15151c, .8)); scene.add(sleeve); 
}
const rings = new Rings(scene, 8), _tp = V(), A1 = {}, look = V(0, 1.2, -3), lookT = V(), posT = V();

export const Conductor = {
  id: 'conductor', scene, camera, swingOn: 1e9,
  howto: {
    title: 'Conductor', color: '#ffb03a', pose: 'baton',
    phone: 'Conductor: hold it like a baton. Each downward beat = one beat of music.',
    lines: [
      'Hold the phone like a baton, top edge pointing at the TV. A firm but easy bounce, up and down, is all it takes.',
      'Each time your hand bounces at the bottom, that’s one beat. Two beats start the music.',
      'Beat faster and they speed up. Slow down and they follow. Stop, and they stop too.',
      'Big movements = loud. Small movements = soft.',
      'When a section lights up, point at it and press A to bring it in.'
    ]
  },
  enter() { hush(.1); Object.assign(this, { state: 'select', hover: -1, t: 0, piece: null, pos: 0, rate: 0, tempo: 96, beats: 0, dyn: .5, pulse: 0, ip: { hi: -99, lo: 99, down: false, last: 0, fast: 0 }, act: {}, cue: null, cued: {}, hist: [], fly: 0, tuneT: .6, held: false, pz: {}, lights: 1, streak: 0, sway: 0 }); people.set({ energy: 0, stand: 0, arms: 0, clap: 0, sway: 0 }); people.snap(); petals.visible = false; camera.position.set(0, 1.9, 8.4); look.set(0, 1.6, -4); setupSound(); this.bests(); },
  begin() { audio(); setupSound(); this.t = 0; },
  exit() { hush(.1); },
  bests() { this.st = PIECES.map(p => store.get('conductor-' + p.id)); },
  start(p) { hush(.2); audio(); setupSound(); Object.assign(this, { piece: p, state: 'ready', pos: 0, rate: 0, tempo: p.marks[0].tempo, i: 0, beats: 0, lastI: 0, meter: 55, sum: 0, n: 0, tSum: 0, dSum: 0, cues: 0, cueN: 0, cue: null, mk: 0, cued: {}, nudge: 0, t: 0, adv: '', advN: '', dyn: p.marks[0].dyn, ampS: .4, act: {}, pz: {}, held: false, streak: 0, top: 0, log: [] }); this.cueN = p.marks.filter(m => m.cue).length; petals.visible = false; people.set({ energy: 0, stand: 0, arms: 0, clap: 0 }); people.snap(); for (const k of [0, .16]) noise(.03, { at: AC ? AC.currentTime + .5 + k : 0, f: 2400, vol: .16 }); },       // tap tap on the stand
  press(k) {
    if (this.state === 'over') { if (this.t > .8) k === 'a' ? this.start(this.piece) : k === 'b' && this.enter(); return; }
    if (k === 'b') { this.state === 'select' ? go(games.menu) : this.enter(); return; }
    if (this.state === 'select') { if (this.hover >= 0) { sfx.blip(); this.start(PIECES[this.hover]); } return; }
    if (this.state === 'bow') { if (this.t > 2) this.finish(); return; }
    if (inp.mode === 'mouse' || k === 'a') this.tryCue();
  },
  aimed() { let b = null, bd = 17; for (const k in SECT) { if (k === 'timp') continue; const d = Math.abs(this.toYaw(k) - inp.ayaw); if (d < bd) { bd = d; b = k; } } return b; },
  toYaw(k) { return { violin: -26, wind: -9, brass: 9, cello: 26 }[k]; },       // easy pointing angles, wider than they look on screen
  tryCue() { const c = this.cue; if (!c || c.done) return; if (this.aimed() === c.s) { c.done = true; this.cues++; this.cued[c.s] = this.pos + 32; this.meter = Math.min(100, this.meter + 10); const p = toScreen(SECT[c.s].pos, camera); pop(clamp(p.x, view.W * .14, view.W * .86), p.y - 60, SECT[c.s].name + '!', SECT[c.s].col, view.H * .07); buzz(70); fx.hit(.35, { stop: 0 }); rings.spawn(SECT[c.s].pos, { color: SECT[c.s].col, r: 1.6, d: .7, quat: camera.quaternion }); if (bank) { bank.hit('tri', { v: .1 }); } } else pop(view.W / 2, view.H * .5, 'Point at the ' + SECT[c.s].name.toLowerCase(), '#ffd8b0', view.H * .05); },
  // ---- reading the beat: the lowest point of a downward stroke ----
  readBeat(dt, now) {
    const I = this.ip, p = inp.apitch, v = (p - (I.p ?? p)) / Math.max(dt, .001); I.p = p; I.v = lerp(I.v || 0, v, .6);
    if (!I.down) { I.hi = Math.max(I.hi, p); if (p < I.hi - 6 && I.v < -clamp(this.tempo * .48, 24, 45)) { I.down = true; I.lo = p; I.fast = 0; } else if (I.v > -10) I.hi = Math.max(p, I.hi - dt * 20); }
    if (I.down) { I.lo = Math.min(I.lo, p); I.fast = Math.min(I.fast, I.v); if (I.v > Math.max(-18, I.fast * .22)) { I.down = false; const amp = I.hi - I.lo; I.hi = p; if (now - I.last > .24 && amp > 6) { I.last = now; this.beat(now, amp); } } }
  },
  beat(now, amp) {
    if (this.state !== 'ready' && this.state !== 'play') return; if (this.state === 'ready' && this.waiting()) return;
    const gap = now - (this.lastI || 0); this.lastI = now; this.pulse = 1; buzz(12); this.ampS = lerp(this.ampS, clamp((amp - 9) / 46, 0, 1), .45); rings.spawn(tip.getWorldPosition(_tp), { color: this.adv === 'Lovely!' ? 0x9affb8 : 0xffe0a0, r: .09 + this.ampS * .12, d: .28, quat: camera.quaternion });
    if (this.state === 'ready') { this.beats++; if (this.beats === 1 || gap > 1.6) { this.beats = 1; noise(.04, { f: 2500, vol: .2 }); return; } this.tempo = clamp(60 / gap, 48, 190); this.state = 'play'; this.pos = 0; this.rate = this.tempo / 60; this.nudge = 0; return; }
    if (gap < 1.8 && gap > .25) { let inst = 60 / gap; if (inst > this.tempo * 1.75) inst /= 2; else if (inst < this.tempo * .57) inst *= 2; this.tempo = clamp(lerp(this.tempo, inst, .42), 45, 195); }
    const tgt = this.held ? Math.ceil(this.pos - .05) : Math.round(this.pos); this.nudge = clamp(tgt - this.pos, -.45, .5); this.held = false; this.judge();
  },
  waiting() { return bank && !bank.done && bank.left > 24 && this.t < 14 && AC && AC.state === 'running'; },       // the instruments are still being made
  judge() {
    const m = ask(this.piece, this.pos, A1), tr = this.tempo / m.tempo, ta = clamp(1.25 - Math.abs(Math.log2(tr)) * 3.6, 0, 1), da = clamp(1.3 - Math.abs(this.ampS - m.dyn) * 2.2, 0, 1), s = ta * .6 + da * .4;
    this.n++; this.tSum += ta; this.dSum += da; this.meter = clamp(this.meter + (s - .5) * 7, 0, 100); const a = tr < .87 ? 'Faster' : tr > 1.15 ? 'Slower' : this.ampS < m.dyn - .27 ? 'Bigger, louder!' : this.ampS > m.dyn + .3 ? 'Smaller, softer' : 'Lovely!';
    if (a === this.advN || !this.adv) this.adv = a; this.advN = a; this.log.push(this.pos, this.ampS); if (this.log.length > 80) this.log.splice(0, 2);       // advice only changes when it's said twice
    if (a === 'Lovely!') { this.streak++; this.top = Math.max(this.top, this.streak); if (this.streak % 16 === 0) { pop(view.W / 2, view.H * .32, this.streak + ' beats in the groove!', '#7ef0a4', view.H * .06); this.meter = Math.min(100, this.meter + 4); } } else this.streak = 0;
  },
  update(dt, t) {
    this.t += dt; const now = performance.now() / 1000; this.readBeat(dt, now); if (!wetG && AC) setupSound();
    if (this.state === 'select') { const i = this.cards().findIndex(c => inp.x > c.x && inp.x < c.x + c.w && inp.y > c.y && inp.y < c.y + c.h); if (i !== this.hover && i >= 0) sfx.blip(); this.hover = i; this.tune(dt); }
    else if (this.state === 'play') this.playOn(dt, now);
    else if (this.state === 'last') { this.act.timp = Math.max(this.act.timp || 0, this.t < 1.5 ? .7 : 0); if (this.t > 3.1) this.ovation(); }
    else if (this.state === 'bow' && this.t > 7) this.finish();
    this.show(dt, t);
  },
  tune(dt) { this.tuneT -= dt; if (this.tuneT > 0 || !AC || AC.state !== 'running' || !orch) return; this.tuneT = rand(.5, 1.2); const [i, s, n] = [['str', 'violin', 69], ['str', 'violin', 76], ['str', 'cello', 57], ['str', 'cello', 45], ['oboe', 'wind', 69], ['clar', 'wind', 64], ['horn', 'brass', 57], ['flute', 'wind', 81]][Math.random() * 8 | 0]; if (bank.has(i)) bank.note(i, n, { v: .055, dur: rand(1.2, 2.4), a: .4, r: .8, out: seatOf[s], lp: 2600 }); },      // the A that every concert begins with
  playOn(dt, now) {
    const P = this.piece, since = now - this.lastI, bl = 60 / this.tempo;
    // they follow you: no new beat for a while → slow down and hold
    let want = this.tempo / 60; if (since > bl * 1.55) want *= clamp(1 - (since - bl * 1.55) / (bl * .7), 0, 1); this.held = want < .02; this.rate = lerp(this.rate, want, 1 - Math.exp(-dt * 14));
    const n = clamp(this.nudge * dt * 7, -this.rate * dt * .7, .06); this.nudge -= n; this.pos += this.rate * dt + n; this.dyn = lerp(this.dyn, this.ampS, 1 - Math.exp(-dt * 6));
    while (this.i < P.ev.length && P.ev[this.i].b <= this.pos + this.rate * .06) this.play(P.ev[this.i++]);
    while (P.marks[this.mk + 1] && P.marks[this.mk + 1].b <= this.pos) this.mk++;
    const nx = P.marks[this.mk + 1]; if (nx && nx.cue && this.pos > nx.b - 5 && !(this.cue && this.cue.b === nx.b)) { this.cue = { s: nx.cue, b: nx.b, done: false }; buzz(30); }
    if (this.cue && this.pos > this.cue.b + 2) { if (!this.cue.done) this.meter = Math.max(0, this.meter - 6); this.cue = null; }
    if (this.pos >= P.len) this.last();
  },
  play(e) {
    const at = AC ? AC.currentTime + Math.max(0, (e.b - this.pos) / Math.max(this.rate, .3)) : 0, d = clamp(e.d / Math.max(this.rate, .5), .06, 4) * (e.short ? .8 : .97); sound(e, at, d, this.dyn, this.cued[e.s] > this.pos); this.act[e.s] = Math.max(this.act[e.s] || 0, e.lead || e.s === 'timp' ? 1 : .6);
    const B = bows[e.s]; if (B && (e.lead || !this.pz[e.s] || this.pz[e.s] < this.pos)) { if (e.i === 'pizz') this.pz[e.s] = e.b + 1.2; else if (B.last !== e.b) { B.last = e.b; B.d = B.s > .42 ? -1 : B.s < .2 ? 1 : -B.d; B.v = clamp((.2 + .2 * this.dyn) / Math.max(d, .12), .12, 2.4); } }        // one bow stroke per note
    if (e.s === 'brass' && e.lead) for (const p of folk) if (p.sl !== undefined || p.ins === 'trombone') p.slT = (e.n * 5 % 7) * .045;
  },
  // the final chord rings out and the hall holds its breath
  last() { const d = Math.max(this.dyn, .3); this.dyn = d; this.state = 'last'; this.t = 0; this.cue = null; this.pulse = 1; buzz(90); const [b, ...up] = this.piece.fin, at = AC ? AC.currentTime + .02 : 0, big = d > .5, len = big ? 1.9 : 2.3, N = (s, n, v, i) => sound({ s, n, v, i }, at, len, d);
    N('cello', b, .9); N('cello', b - (b > 40 ? 12 : 0), .6); up.forEach(n => { N('violin', n + 12, .5); N('wind', n + 12, .35); N('cello', n, .35); if (big) N('brass', n, .5); }); if (big) { sound({ s: 'timp', n: 0, v: .8, i: 'cym' }, at, 2, d); const tn = b > 47 ? b - 12 : b < 36 ? b + 12 : b; for (let k = 0; k < 14; k++) sound({ s: 'timp', n: tn, v: .35 + k * .03, i: 'timp' }, at + k * .105, .4, d); }
    for (const k in SECT) this.act[k] = 1; for (const k in bows) { bows[k].d = bows[k].s > .3 ? -1 : 1; bows[k].v = .2; } fx.hit(.4 * d, { stop: 0 }); for (const k of ['violin', 'brass', 'cello']) if (big) rings.spawn(SECT[k].pos, { color: SECT[k].col, r: 2.2, d: .9, quat: camera.quaternion });
  },
  ovation() {
    const T = this.tSum / Math.max(1, this.n), D = this.dSum / Math.max(1, this.n), C = this.cueN ? this.cues / this.cueN : 1; this.score = Math.round(T * 500 + D * 300 + C * 200); this.stars = clamp(Math.round(this.score / 200), 1, 5); this.parts = [T, D]; this.best = this.score > store.get('conductor'); if (this.best) store.set('conductor', this.score); const id = 'conductor-' + this.piece.id; if (this.stars > store.get(id)) store.set(id, this.stars); this.bests();
    this.state = 'bow'; this.t = 0; const s = this.stars; applaud([.1, .1, .3, .55, .8, 1][s]); people.set({ clap: 1, energy: [0, 0, .1, .3, .6, 1][s], stand: [0, 0, 0, .45, 1, 1][s], arms: [0, 0, 0, 0, .3, .75][s] }); buzz(s > 3 ? 200 : 60);
    if (s >= 4) { petals.visible = true; pet.forEach((p, i) => { p.x = rand(-4, 4); p.y = rand(-.6, .4); p.z = rand(6, 10); p.vx = -p.x * .22 + rand(-.6, .6); p.vy = rand(4.4, 6.6); p.vz = -rand(2, 3.6); p.a = rand(0, 6); p.s = i < (s > 4 ? PET : 24) ? -rand(.6, 4) : -99; }); }
  },
  finish() { this.state = 'over'; this.t = 0; for (const s of claps) try { s.g.gain.setTargetAtTime(s.g.gain.value * .35, AC.currentTime, 1.2); } catch (_) {} },
  title() { return ['', 'A few polite claps', 'Polite applause', 'Well done', 'Bravo!', 'Standing ovation!'][this.stars]; },
  idle(dt, t) { this.t += dt; this.tune(dt); this.show(dt, t); },
  show(dt, t) {
    this.pulse = Math.max(0, this.pulse - dt * 4); rings.update(dt); const S = this.state, house = S === 'bow' || S === 'over', dyn = this.dyn; this.fly = S === 'select' ? 0 : Math.min(1, this.fly + dt / 1.7);
    // camera: from the stalls to the podium, then round to face the house
    if (S === 'select') { posT.set(Math.sin(t * .12) * 2.2, 1.7 + Math.sin(t * .17) * .25, 8.1 + Math.sin(t * .09) * .5); lookT.set(Math.sin(t * .12) * -.6, 1.75, -4); }
    else if (!house) { this.sway = damp(this.sway, this.cue && !this.cue.done ? clamp(SECT[this.cue.s].pos.x, -2, 2) * .3 : 0, 2.5, dt); posT.set(Math.sin(t * .31) * .05 + this.sway * .3, 2.05 + Math.sin(t * .43) * .02, 2.75 - dyn * .18); lookT.set(this.sway, 1.18 + (S === 'last' ? clamp(this.t - .3, 0, 2.5) * .5 : 0), -3.4); }
    else { posT.set(Math.sin(t * .2) * .3, 2.1, 1.6); lookT.set(Math.sin(this.t * .25) * 2.4, 2.35, 9); }
    if (house) { const k = ease(this.t / (S === 'bow' ? 1.7 : .01)), a = S === 'over' ? Math.PI : k * Math.PI; camera.position.lerp(posT, 1 - Math.exp(-dt * 3)); look.set(camera.position.x + Math.sin(a) * 7.4 + (lookT.x) * k, lerp(1.2, lookT.y, k), camera.position.z - Math.cos(a) * 7.4); }
    else if (S !== 'select' && this.fly < 1) { const k = ease(this.fly); camera.position.lerp(posT, k * .16 + .02); look.lerp(lookT, .06); } else { const k = 1 - Math.exp(-dt * (S === 'select' ? 1.5 : 4)); camera.position.lerp(posT, k); look.lerp(lookT, k); }
    camera.lookAt(look); const turned = house && (S === 'over' || this.t > .95); orchG.visible = !turned; houseG.visible = house || camera.position.z > 3.6; people.show(house); dust.visible = !turned; baton.visible = !house && camera.position.z < 3.4;
    const lt = S === 'select' ? .75 : S === 'ready' ? .7 : S === 'last' ? 1.15 : .55 + dyn * .6; this.lights = damp(this.lights, lt, 2, dt); const L = this.lights; key.intensity = 190 * L * (1 + this.pulse * .05 * dyn); fill.intensity = house ? .25 : .5 + .9 * L; rim.intensity = 85 * (.7 + .5 * L); hemi.intensity = house ? .75 : .3 + .3 * L; houseL.intensity = damp(houseL.intensity, house ? 40 : S === 'select' ? 5 : 0, 2.5, dt);
    for (const k in beams) { this.act[k] = Math.max(0, (this.act[k] || 0) - dt * 1.6); const c = this.cue && !this.cue.done && this.cue.s === k; beams[k].set(house ? 0 : c ? .17 + Math.sin(t * 9) * .07 : this.act[k] * .045 * (.3 + dyn) + (this.cued[k] > this.pos ? .045 : 0)); } this.act.harp = Math.max(0, (this.act.harp || 0) - dt * 1.6);
    { const c = this.cue; if (c) { const q = SECT[c.s].pos; cueL.position.set(q.x * .8, 2.6, q.z + .9); cueL.color.set(SECT[c.s].col); } cueL.intensity = damp(cueL.intensity, c ? (c.done ? 16 : 10 + 5 * Math.sin(t * 9)) : 0, 6, dt); }
    if (orchG.visible) players(this, dt, t); if (house) people.update(dt, t, Math.abs(Math.sin(t * 7)));
    if (petals.visible) { pet.forEach((p, i) => { p.s += dt; if (p.s > 0) { p.vy -= 5 * dt; const d = Math.exp(-dt * .6); p.vx *= d; p.vz *= d; if (p.vy < -1.1) p.vy = -1.1; p.x += (p.vx + Math.sin(t * 3 + p.a) * .3) * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < -.4 && p.vy < 0) { p.y = rand(5, 7); p.z = rand(3.2, 6); p.vz = 0; } } _m.compose(_tp.set(p.x, p.s > 0 ? p.y : -9, p.z), _q.setFromEuler(_e.set(p.a + t * 2.4, p.a * 2 + t * 1.7, 0)), ONE); petals.setMatrixAt(i, _m); }); petals.instanceMatrix.needsUpdate = true; }
    const f = _f.set(0, 0, -1).applyQuaternion(inp.q); baton.position.set(camera.position.x + .2 + clamp(f.x, -1, 1) * .3, camera.position.y - .27 + clamp(f.y, -.9, 1) * .3, camera.position.z - .98); baton.quaternion.copy(inp.q); baton.updateMatrixWorld(); sleeve.visible = baton.visible; _c.set(.018, .019, .125).applyMatrix4(baton.matrixWorld); _d.set(camera.position.x + .36, camera.position.y - .72, camera.position.z - .28).sub(_c); const al = _d.length(); sleeve.position.copy(_c); sleeve.scale.y = al; sleeve.quaternion.setFromUnitVectors(DN, _d.divideScalar(al));
    const tp = toScreen(tip.getWorldPosition(_tp), camera), h = this.hist.length > 17 ? this.hist.pop() : [0, 0]; h[0] = tp.x; h[1] = tp.y; this.hist.unshift(h);
  },
  cards() { const { W, H } = view, g = W * .018, w = Math.min(W * .21, H * .42), h = H * .275, x0 = (W - w * 4 - g * 3) / 2; return PIECES.map((p, i) => ({ x: x0 + (i % 4) * (w + g), y: H * (i < 4 ? .27 : .575), w, h })); },
  draw2d(t) {
    const { W, H } = view, S = this.state;
    if (S === 'select') return this.drawSelect(t);
    if (S === 'bow') { const k = ease((this.t - 1.2) / .5) * (1 - ease((this.t - 6.4) / .6)); ctx.save(); ctx.globalAlpha = k; text(this.title(), W / 2, H * .2 - (1 - k) * 20, H * .12, '#ffd84a', 'center', 800, H * .016, 'rgba(30,8,10,.9)'); this.starRow(W / 2, H * .33, H * .05, this.stars, (this.t - 1.6) * 3); ctx.restore(); if (this.t > 2.4 && !inp.touch) keycap('A', 'Results', W * .96, H * .93, H * .032, { align: 'right' }); return; }
    if (S === 'over') { const s = this.stars; results(this.title(), [this.score + ' points', '★'.repeat(s) + '☆'.repeat(5 - s) + '  ' + this.piece.name, 'Tempo ' + Math.round(this.parts[0] * 100) + '%  ·  Loudness ' + Math.round(this.parts[1] * 100) + '%', 'Cues ' + this.cues + ' / ' + this.cueN + '  ·  Longest groove ' + this.top + ' beats'], this.best, '#d88a10'); return; }
    if (this.hist.length > 2 && baton.visible) { ctx.save(); ctx.lineCap = 'round'; ctx.globalCompositeOperation = 'lighter'; for (let i = 1; i < this.hist.length; i++) { const k = 1 - i / this.hist.length; ctx.globalAlpha = k * .5; ctx.strokeStyle = this.adv === 'Lovely!' ? '#c8ffd0' : '#ffd890'; ctx.lineWidth = k * H * (.006 + .012 * this.ampS); ctx.beginPath(); ctx.moveTo(this.hist[i - 1][0], this.hist[i - 1][1]); ctx.lineTo(this.hist[i][0], this.hist[i][1]); ctx.stroke(); } ctx.restore(); }
    if (S === 'last') return; const m = ask(this.piece, this.pos, A1); this.drawTempo(m, t); this.drawScore(m, t);
    // how the audience feels
    const mw = W * .26, mh = H * .024, mx = W / 2 - mw / 2, my = H * .052; plate(mx - H * .165, my - H * .03, mw + H * .195, H * .06, H * .03, .6); text('Audience', mx - H * .017, my, H * .026, '#ffe8d0', 'right', 700); ctx.fillStyle = 'rgba(255,255,255,.16)'; rrect(mx, my - mh / 2, mw, mh, mh / 2); ctx.fill(); ctx.fillStyle = this.meter > 66 ? '#7ef0a4' : this.meter > 33 ? '#ffd84a' : '#ff7a6a'; rrect(mx, my - mh / 2, Math.max(mh, mw * this.meter / 100), mh, mh / 2); ctx.fill();
    if (S === 'ready') {
      const wait = this.waiting(), k = ease((this.t - .5) / .6); ctx.save(); ctx.globalAlpha = k; text(this.piece.name, W / 2, H * .2, H * .09, this.piece.col, 'center', 800, H * .013, 'rgba(20,6,8,.9)'); text(this.piece.by, W / 2, H * .275, H * .038, '#ffe8d0', 'center', 700, H * .007); plate(W / 2 - H * .42, H * .335, H * .84, H * .085, H * .04, .7); text(wait ? 'The orchestra is tuning…' : this.beats ? 'And again: down!' : 'Give two beats: down, down', W / 2, H * .379, H * .046, wait ? '#c9d5f5' : '#fff', 'center', 800);
      if (!wait) { const u = (t * m.tempo / 60) % 1, y = H * .56 - Math.abs(Math.sin(u * Math.PI)) * H * .1; ctx.fillStyle = 'rgba(255,216,74,.25)'; ctx.beginPath(); ctx.ellipse(W / 2, H * .575, H * .03 * (1.4 - Math.sin(u * Math.PI) * .6), H * .007, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(W / 2, y, H * .02, 0, 7); ctx.fill(); } ctx.restore();
    } else if (this.held) { plate(W / 2 - H * .42, H * .125, H * .84, H * .08, H * .04, .7); text('They’re waiting for your next beat', W / 2, H * .167, H * .042, '#ffd84a'); }
    else if (this.adv) { const ok = this.adv === 'Lovely!'; text(ok && this.streak > 3 ? 'Lovely!  ' + this.streak : this.adv, W / 2, H * .135, H * (ok ? .044 : .056), ok ? '#7ef0a4' : '#ffd84a', 'center', 800, H * .009); }
    const c = this.cue; if (c && !c.done) {
      const p = toScreen(SECT[c.s].pos, camera), x = clamp(p.x, W * .15, W * .85), y = clamp(p.y, H * .36, H * .6), n = Math.max(0, c.b - this.pos), col = SECT[c.s].col, on = this.aimed() === c.s; ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = H * .009; ctx.beginPath(); ctx.arc(x, y, H * .07, 0, 7); ctx.stroke(); ctx.globalAlpha = .75; ctx.lineWidth = H * .005; ctx.beginPath(); ctx.arc(x, y, H * (.07 + Math.min(n, 5) * .022), 0, 7); ctx.stroke(); if (on) { ctx.globalAlpha = .25 + .1 * Math.sin(t * 12); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, H * .066, 0, 7); ctx.fill(); } ctx.restore(); text(SECT[c.s].name, x, y - H * .155, H * .056, col, 'center', 800, H * .01); inp.touch ? text(on ? 'Press Cue!' : 'Slide here', x, y - H * .1, H * .036, '#fff', 'center', 700, H * .007) : keycap(inp.mode === 'mouse' ? 'Click' : 'A', on ? 'Now!' : 'Point here', x, y - H * .1, H * .03, { fill: 'rgba(11,14,36,.7)' });
      const k = this.aimed(); if (k && !on) { const q = toScreen(SECT[k].pos, camera); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(clamp(q.x, W * .06, W * .94), q.y, H * .012, 0, 7); ctx.fill(); }
    }
  },
  starRow(x, y, r, n, k = 9) { for (let i = 0; i < 5; i++) { const s = r * (i < n ? .6 + .4 * ease(k - i) : .8); ctx.fillStyle = i < n && k > i ? '#ffd84a' : 'rgba(255,255,255,.22)'; ctx.beginPath(); for (let q = 0; q < 10; q++) { const a = q * Math.PI / 5 - Math.PI / 2, R = q % 2 ? s * .45 : s; ctx.lineTo(x + (i - 2) * r * 2.25 + Math.cos(a) * R, y + Math.sin(a) * R); } ctx.fill(); } },
  drawSelect(t) {
    const { W, H } = view, g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(24,6,10,.86)'); g.addColorStop(.3, 'rgba(24,6,10,.3)'); g.addColorStop(.75, 'rgba(24,6,10,.35)'); g.addColorStop(1, 'rgba(24,6,10,.88)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    text('Conductor', W / 2, H * .105, H * .105, '#fff', 'center', 800, H * .014, 'rgba(40,8,12,.9)'); text('What shall we play tonight?', W / 2, H * .2, H * .036, '#ffb03a', 'center', 700, H * .007, 'rgba(40,8,12,.9)');
    this.cards().forEach((c, i) => {
      const p = PIECES[i], on = i === this.hover, k = ease((this.t - .1 - i * .05) / .35), cx = c.x + c.w / 2, L = this.lift ||= []; L[i] = lerp(L[i] || 0, on ? 1 : 0, .2); ctx.save(); ctx.globalAlpha = k; ctx.translate(cx, c.y + c.h / 2 + (1 - k) * H * .05 - L[i] * H * .006); ctx.scale(1 + L[i] * .05, 1 + L[i] * .05); const w = c.w, h = c.h, r = H * .028;
      ctx.fillStyle = 'rgba(0,0,0,.3)'; rrect(-w / 2 + 3, -h / 2 + 8, w, h, r); ctx.fill(); ctx.fillStyle = 'rgba(38,12,20,.95)'; rrect(-w / 2, -h / 2, w, h, r); ctx.fill(); ctx.save(); rrect(-w / 2, -h / 2, w, h, r); ctx.clip(); const q = ctx.createLinearGradient(0, -h / 2, 0, h * .12); q.addColorStop(0, p.col); q.addColorStop(1, p.col + '30'); ctx.fillStyle = q; ctx.fillRect(-w / 2, -h / 2, w, h * .46);
      // the first bars of the tune, as notes on a staff
      ctx.strokeStyle = 'rgba(30,8,14,.4)'; ctx.lineWidth = Math.max(1, H * .0018); for (let s = 0; s < 5; s++) { const y = -h * .4 + s * h * .065; ctx.beginPath(); ctx.moveTo(-w / 2, y); ctx.lineTo(w / 2, y); ctx.stroke(); } const N = p.tuneN ||= (() => { const m = p.marks[p.id === 'danube' || p.id === 'tell' ? 1 : 0], a = p.ev.filter(e => e.lead && e.b >= m.b && e.b < m.b + 8), s0 = a[0].s, i0 = a[0].i, l = a.filter(e => e.s === s0 && e.i === i0).slice(0, 11), lo = Math.min(...l.map(e => e.n)), hi = Math.max(...l.map(e => e.n)); return l.map(e => (e.n - lo) / Math.max(1, hi - lo)); })();
      ctx.fillStyle = 'rgba(30,8,14,.85)'; N.forEach((n, j) => { const x = -w * .43 + (j + .5) * w * .86 / N.length, y = -h * .15 - n * h * .24 - Math.max(0, Math.sin(t * 6 - j * .7)) * L[i] * h * .035, s = h * .036; ctx.beginPath(); ctx.ellipse(x, y, s * 1.25, s * .92, -.35, 0, 7); ctx.fill(); ctx.fillRect(x + s * .95, y - s * 4.2, s * .3, s * 4.2); }); ctx.restore();
      if (L[i] > .03) { ctx.globalAlpha = k * L[i]; ctx.strokeStyle = '#fff'; ctx.lineWidth = H * .006; rrect(-w / 2, -h / 2, w, h, r); ctx.stroke(); ctx.globalAlpha = k; } fit(p.name, 0, h * .06, H * .042, w * .9); fit(p.by, 0, h * .195, H * .029, w * .9, p.col, 700); fit(p.level, 0, h * .305, H * .026, w * .92, '#e8d4cc', 600); this.starRow(0, h * .415, H * .0115, this.st[i]); ctx.restore();
    });
    if (!inp.touch) keycap(inp.mode === 'mouse' ? 'Click' : 'A', inp.mode === 'mouse' ? 'to choose' : 'Point and press', W / 2, H * .925, H * .034); pointer('#ffb03a');
  },
  // the tempo dial: the green arc is what the composer wants, the needle is you
  drawTempo(m, t) {
    const { W, H } = view, r = H * .1, x = W * .035 + r * 1.15, y = H * .845, A = b => Math.PI * (1.12 + clamp((b - 44) / 126, 0, 1) * .76), live = this.state === 'play', ok = live && this.tempo > m.tempo * .87 && this.tempo < m.tempo * 1.15; plate(x - r * 1.2, y - r * 1.12, r * 2.4, r * 1.98, r * .3, .66); ctx.lineCap = 'round'; ctx.lineWidth = r * .14; ctx.strokeStyle = 'rgba(255,255,255,.16)'; const yy = y + r * .1; ctx.beginPath(); ctx.arc(x, yy, r * .92, A(44), A(170)); ctx.stroke(); ctx.strokeStyle = '#7ef0a4'; ctx.beginPath(); ctx.arc(x, yy, r * .92, A(m.tempo * .89), A(m.tempo * 1.12)); ctx.stroke(); ctx.lineCap = 'butt';
    const a = A(live ? this.tempo : 44); this.nd = lerp(this.nd ?? a, a, .15); ctx.strokeStyle = '#fff'; ctx.lineWidth = r * .065; ctx.beginPath(); ctx.moveTo(x + Math.cos(this.nd) * r * .5, yy + Math.sin(this.nd) * r * .5); ctx.lineTo(x + Math.cos(this.nd) * r * 1.02, yy + Math.sin(this.nd) * r * 1.02); ctx.stroke(); text(live ? String(Math.round(this.tempo)) : '–', x, y + r * .13, r * (.46 + this.pulse * .07), ok ? '#7ef0a4' : '#fff', 'center', 800); text(`Tempo ${Math.round(m.tempo)}`, x, y + r * .58, r * .27, '#ffe0c0', 'center', 700);
  },
  // the score rolls by: the green band is how loud it should be, the yellow line is how loud you were
  drawScore(m, t) {
    const { W, H } = view, P = this.piece, x0 = W * .035 + H * .27, x1 = inp.touch ? W * .8 : W * .965, y = H * .752, h = H * .15, w = x1 - x0, B0 = -5, B1 = P.id === 'danube' || P.id === 'morning' ? 12 : 18, X = b => x0 + (b - this.pos - B0) / (B1 - B0) * w, Y = d => y + h * (.9 - .8 * d); plate(x0, y - H * .005, w, h + H * .049, H * .03, .66); ctx.save(); rrect(x0, y, w, h, H * .025); ctx.clip();
    const a = this.pos + B0, b = this.pos + B1; ctx.fillStyle = 'rgba(126,240,164,.3)'; for (const k of P.marks) { if (k.b > b || k.b + k.len < a) continue; const l = X(k.b), r = X(k.b + k.len); ctx.beginPath(); ctx.moveTo(l, Y(k.dyn + .17)); ctx.lineTo(r, Y(k.dyn2 + .17)); ctx.lineTo(r, Y(k.dyn2 - .17)); ctx.lineTo(l, Y(k.dyn - .17)); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,.13)'; for (let q = Math.max(0, Math.ceil(a)); q <= Math.min(P.len, b); q++) ctx.fillRect(X(q) - 1, y + h * .88, 2, h * .12); for (const k of P.marks) if (k.cue && k.b > a && k.b < b) { const c = SECT[k.cue]; ctx.fillStyle = c.col; ctx.globalAlpha = k.b < this.pos ? .35 : 1; ctx.fillRect(X(k.b) - 2, y, 4, h); text(c.name, X(k.b) + H * .012, y + h * .14, H * .025, c.col, 'left', 800, H * .005); ctx.globalAlpha = 1; } if (P.len < b) { ctx.fillStyle = '#fff'; ctx.fillRect(X(P.len), y, 4, h); }
    ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = H * .006; ctx.lineJoin = 'round'; ctx.beginPath(); const L = this.log; for (let i = 0; i < L.length; i += 2) if (L[i] > a - 2) ctx.lineTo(X(L[i]), Y(L[i + 1])); const nx = X(this.pos), ny = Y(this.state === 'play' ? this.dyn : .5); ctx.lineTo(nx, ny); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(nx - 1.5, y, 3, h); if (this.state === 'play') { ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(nx, ny, H * (.012 + .006 * this.pulse), 0, 7); ctx.fill(); } text('Loud', x0 + H * .014, y + h * .15, H * .025, '#ffe0c0', 'left', 700); text('Soft', x0 + H * .014, y + h * .85, H * .025, '#ffe0c0', 'left', 700); ctx.restore();
    const py = y + h + H * .02; ctx.fillStyle = 'rgba(255,255,255,.16)'; rrect(x0 + H * .02, py, w - H * .04, H * .009, H * .0045); ctx.fill(); ctx.fillStyle = '#ffb03a'; rrect(x0 + H * .02, py, Math.max(H * .009, (w - H * .04) * clamp(this.pos / P.len, 0, 1)), H * .009, H * .0045); ctx.fill();
  }
};
export const _test = { PIECES };
glow(Conductor, { strength: .26, radius: .5, threshold: 1.0, vignette: .42, sat: 1.12 });
