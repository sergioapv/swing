// Ghost Lens, the phone's half: a live window into the haunted house. It runs on the phone page (pad.html), draws at the phone's own frame rate from
// the phone's own sensor, and only hears from the TV about eight times a second where the ghosts are. No imports from core.js here.
import * as THREE from 'three';
import { ROOMS, GH, EYE, loadKit, buildRoom, makeGhost, poseGhost, lensMat, uni, calibrate, regrip, viewOf, toThree, wispSprites, wispAt, dotTex, damp } from './ghost-world.js?v=42';

export default function start({ canvas, send, quat, buttons }) {
  let dead = false, raf = 0, room = null, ri = -1, order = null, kit = null, ghosts = [], wisps = [], full = null, scale = 1, W = 0, H = 0, off = null, angle = 0, hum = null, ac = null, touch = 0, goo = 0, lost = false, party = 0, prog = 0, drawn = 0;
  const D = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z), now = () => performance.now() / 1000, C = c => new THREE.Color(c), E = {}, X = { bk: 0, key: null, lid: 0 };
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); R.toneMapping = THREE.NoToneMapping; R.outputColorSpace = THREE.LinearSRGBColorSpace; R.setPixelRatio(1); R.autoClear = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(56, .6, .05, 40); scene.background = null; cam.position.copy(EYE); scene.add(cam); R.setClearColor(0x0d0a2a);
  // dust in the air, and the front of the lens: ring, progress, direction glow, goo
  const dustN = 90, dp = new Float32Array(dustN * 3); for (let i = 0; i < dustN; i++) { dp[i * 3] = Math.random() * 9 - 4.5; dp[i * 3 + 1] = Math.random() * 3.6 + .2; dp[i * 3 + 2] = -Math.random() * 6 - 1; } const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ map: dotTex(), color: 0x8ff5e2, size: .05, transparent: true, opacity: .6, depthWrite: false, blending: THREE.AdditiveBlending })); dust.frustumCulled = false; scene.add(dust);
  const fu = { as: { value: .6 }, t: uni.t, prog: { value: 0 }, lock: { value: 0 }, hold: { value: 0 }, col: { value: C('#ffd84a').convertLinearToSRGB() }, dir: { value: new THREE.Vector2() }, goo: { value: 0 }, flash: { value: 0 }, fc: { value: V(1, 1, 1) }, seed: { value: 0 } };
  const front = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: fu, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 p; uniform float as, t, prog, lock, hold, goo, flash, seed; uniform vec3 col, fc; uniform vec2 dir;
      float h(vec2 q){ return fract(sin(dot(q, vec2(41.3, 289.1))) * 4375.5); } float ns(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void over(inout vec4 a, vec3 c, float k){ k = clamp(k, 0., 1.); a.rgb = mix(a.rgb, c, k / max(k + a.a * (1. - k), 1e-4)); a.a = k + a.a * (1. - k); }
      void main(){ vec2 q = as < 1. ? vec2(p.x, p.y / as) : vec2(p.x * as, p.y); float r = length(q), a = atan(q.x, q.y); vec4 o = vec4(0.);
        over(o, vec3(.02, .01, .1), smoothstep(.55, 1.45, length(p)) * .8);
        float dl = length(dir); if (dl > .01) { vec2 d = dir / dl; float al = dot(normalize(p + 1e-4), d); over(o, col, smoothstep(.55, 1., al) * smoothstep(.62, 1.05, max(abs(p.x), abs(p.y))) * dl * (.55 + .3 * sin(t * 5.))); }
        float R0 = mix(.52, .44, lock) + .012 * sin(t * 3.) - hold * .03, w = .012 + lock * .006;
        float seg = smoothstep(.2, .3, abs(fract(a / 6.2832 * 4. + .5 + t * .04 * (1. + lock * 3.)) - .5)); over(o, mix(mix(vec3(.8, 1., .98), col, .45), vec3(1., .86, .3), lock), (1. - smoothstep(w, w + .012, abs(r - R0))) * seg * (.55 + .45 * lock));
        if (prog > .001) { float k = (a + 3.14159) / 6.2832; k = fract(k + .5); over(o, vec3(1.), (1. - smoothstep(.024, .036, abs(r - R0 - .055))) * .22); over(o, vec3(1., .86, .3), (1. - smoothstep(.024, .036, abs(r - R0 - .055))) * step(k, prog)); }
        over(o, vec3(1.), (1. - smoothstep(.012, .022, r)) * .8);
        if (hold > .01) { float b = fract(r * 2.4 + t * 1.6); over(o, vec3(.6, 1., .9), hold * smoothstep(.75, 1., b) * smoothstep(1.4, .4, r) * smoothstep(.08, .3, r) * .3); }
        if (goo > .01) { vec2 g = p * vec2(2.1, 2.1 / max(as, .4)); g.y += (1. - goo) * 1.6; g.x += seed; float n = ns(g * 1.4) * .65 + ns(g * 3.1) * .35, e = smoothstep(.94 - goo * .5, .98 - goo * .5, n); float li = ns(g * 1.4 + .12) * .65 + ns(g * 3.1 + .2) * .35 - n; over(o, vec3(.35, .95, .35) * (.62 + 2.2 * max(li, 0.)) + smoothstep(.09, .16, li) * .7, e * .95); }
        over(o, fc, flash * .85); gl_FragColor = o; }` })); front.frustumCulled = false; front.renderOrder = 99; scene.add(front);
  const lab = document.createElement('div'); Object.assign(lab.style, { position: 'absolute', left: '50%', transform: 'translateX(-50%)', padding: '6px 18px', borderRadius: '99px', background: 'rgba(11,14,36,.78)', color: '#fff', font: "800 19px/1.25 'Baloo 2',system-ui", textAlign: 'center', pointerEvents: 'none', transition: 'opacity .25s', opacity: 0, width: 'max-content', maxWidth: '86%', zIndex: 3 }); canvas.parentNode.appendChild(lab);
  let labT = 0; const say = (s, sec = 2.4) => { if (lab.textContent !== s) lab.textContent = s; lab.style.top = canvas.offsetTop + 14 + 'px'; lab.style.opacity = s ? 1 : 0; labT = s ? sec : 0; };
  // ---- which way we look ----
  const q0 = new THREE.Quaternion(), qf = new THREE.Quaternion(), view = new THREE.Quaternion(); let cal = null, first = true, localRc = -9; const ang = () => ((screen.orientation && screen.orientation.angle != null ? screen.orientation.angle : window.orientation || 0) + 360) % 360;
  const tell = () => send({ k: 'cal', c: [...cal.C.toArray(), ...cal.F.toArray()].map(v => +v.toFixed(4)) });
  const recentre = () => { angle = ang(); toThree(quat(), q0); qf.copy(q0); cal = calibrate(q0, angle); tell(); };
  // the page's own Recentre button acts here at once; the TV hears about it as well and echoes it
  const rcBtn = [...canvas.parentNode.querySelectorAll('.ft button')].pop(), onRc = () => { localRc = now(); recentre(); say('This is the middle of the TV', 1.6); }; if (rcBtn) rcBtn.addEventListener('pointerdown', onRc);
  const turnPage = () => setTimeout(() => { if (dead || !cal || ang() === angle) return; angle = ang(); regrip(cal, angle); tell(); }, 120); addEventListener('orientationchange', turnPage); if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', turnPage);
  const down = () => { touch = 1; }, up = () => { touch = 0; }; canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  // ---- sound from the phone itself ----
  const wakeAudio = () => { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(); o.type = 'sawtooth'; o2.type = 'triangle'; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(ac.destination); o.start(); o2.start(); hum = { o, o2, g }; } ac.resume(); } catch (_) {} }; addEventListener('pointerdown', wakeAudio);
  const beep = (f, d, v, f2, type = 'sine', dl = 0) => { if (!ac || ac.state !== 'running') return; const t = ac.currentTime + dl, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .02); };
  // ---- rooms ----
  let mats = null; function enterRoom(i, ord) {
    if (!kit || i === ri && String(ord) === String(order)) return; if (room) { scene.remove(room.G); room.dispose(); wisps.forEach(w => scene.remove(w)); } mats = mats || { prop: [lensMat()], shell: (t, k) => lensMat(t, k) }; ri = i; order = ord; room = buildRoom(kit, i, mats, true, ord); scene.add(room.G); wisps = wispSprites(room.D); wisps.forEach(w => scene.add(w));
    for (const g of ghosts) g.G.visible = false; for (const k in E) delete E[k];
  }
  loadKit('?v=' + (window.SWING_V || 1)).then(k => { if (dead) return; kit = k; ghosts = GH.map(d => { const g = makeGhost(d, kit, [lensMat()]); scene.add(g.G); g.p = V(); g.to = V(); g.v = V(); g.at = 0; return g; }); enterRoom(full ? full.r : 0, full ? full.o : null); if (full) state(full.s); }).catch(e => { console.warn('ghost props', e); });
  function state(m) {
    if (!m || !ghosts.length || m.r !== ri) return; const n = now(), o = m.t - n; off = off == null || Math.abs(o - off) > .6 ? o : o > off ? off + (o - off) * .5 : off + (o - off) * .02; X.bk = m.b; X.lid = m.l; X.key = m.ky ? (X.key || V()).set(...m.ky) : null; X.w = m.w; party = m.pa || 0; const me = 1 << (full ? full.n : 0); prog = 0; let mine = false;
    for (const [i, x, y, z, st, pr, hm] of m.g) { const g = ghosts[i]; if (!g) continue; if (!E[g.def.id]) { E[g.def.id] = { p: g.p, st: 0, prog: 0 }; g.p.set(x, y, z); g.to.copy(g.p); g.v.set(0, 0, 0); } const e = E[g.def.id], dt = n - g.at; if (dt > .02 && dt < .6 && g.to.distanceTo(_a.set(x, y, z)) < 1.2) g.v.set(x, y, z).sub(g.to).divideScalar(dt).clampLength(0, 3); else g.v.set(0, 0, 0); if (st === 1 && e.st !== 1) g.p.set(x, y, z); g.to.set(x, y, z); g.at = n; e.st = st; e.prog = pr; e.hm = hm; if (hm & me) { prog = pr; mine = true; } }
    X.mine = mine || (m.km & me) > 0; X.km = m.km & me;
  }
  const _a = V(), _f = V(), _d = V(), _qi = new THREE.Quaternion(), col = C('#ffd84a');
  function onMsg(m) {
    if (!m) return; if (m.k === 'full') { full = m; fu.col.value.set(m.c).convertLinearToSRGB(); enterRoom(m.r, m.o); if (!cal) recentre(); else tell(); state(m.s); } else if (m.k === 's') { if (full) full.s = m; state(m); }
    else if (m.k === 'rc') { if (now() - localRc > 1.5) recentre(); }
    else if (m.k === 'ev') { if (m.e === 'got') { fu.fc.value.set(1, 1, .92); fu.flash.value = .8; if (m.s) say(m.s); [660, 880, 1109, 1319].forEach((f, i) => beep(f, .3, .12, null, 'triangle', i * .07)); } else if (m.e === 'goo') { goo = 1; fu.seed.value = Math.random() * 20; say('Goo! Shake it off!', 5); beep(300, .35, .25, 70, 'sawtooth'); } else if (m.e === 'wisp') { fu.fc.value.set(1, .9, .5); fu.flash.value = .35; beep(1319, .12, .15, 1760); } else if (m.e === 'say') say(m.s, m.d || 3); else if (m.e === 'pop') { fu.flash.value = .3; fu.fc.value.set(.6, 1, .9); beep(500, .2, .15, 900); } }
  }
  // ---- every frame ----
  let last = now(), hi = 0, avg = 17, calm = 0, tickT = 0, near = 9, shown = 0, dirK = 0; const fit = () => { if (!W) return; R.setSize(Math.round(W * scale), Math.round(H * scale), false); cam.aspect = W / H; cam.fov = W > H ? 32 : 48; cam.updateProjectionMatrix(); fu.as.value = W / H; };
  function frame() {
    if (dead) return; raf = requestAnimationFrame(frame); const n = now(), raw = n - last, dt = Math.min(.05, raw); last = n; hi -= raw;
    if (hi <= 0) { if (!full || !shown) { send({ k: 'hi', r: ri }); hi = .8; } else { send({ k: 'hb', r: ri, f: Math.round(1000 / avg), o: order ? 1 : 0 }); hi = 1.4; } }
    if (labT > 0 && (labT -= dt) <= 0) lab.style.opacity = 0; if (!room || lost || document.hidden || !W) return;
    // slower phones: draw fewer pixels until it's smooth, never fewer frames
    if (raw < .25) avg += (raw * 1000 - avg) * .04; calm += dt; if (calm > 1.6 && avg > 21 && scale > .55) { scale *= .82; calm = 0; avg = 17; fit(); }
    toThree(quat(), q0); if (first && q0.w !== 1) { qf.copy(q0); first = false; } const w = qf.angleTo(q0) / D / Math.max(dt, .004); qf.slerp(q0, 1 - Math.exp(-(16 + w * .35) * dt)); if (!cal) cal = calibrate(q0, ang()); viewOf(qf, cal, view); cam.quaternion.copy(view); cam.updateMatrixWorld();
    _f.set(0, 0, -1).applyQuaternion(view); uni.gaze.value.copy(_f); const t = off == null ? n : n + off; uni.t.value = t; uni.party.value = damp(uni.party.value, party, 1.5, dt);
    let best = 9, bd = null; for (const g of ghosts) { const e = E[g.def.id], on = e && (e.st === 1 || party && e.st === 2 && !g.def.fake); g.G.visible = !!on; if (!on) continue; const age = Math.min(n - g.at, .2); _a.copy(g.to).addScaledVector(g.v, age); g.p.lerp(_a, 1 - Math.exp(-11 * dt)); g.G.position.copy(g.p); g.k = damp(g.k ?? 0, 1, 5, dt); _d.copy(g.p).sub(EYE).normalize(); const an = Math.acos(Math.min(1, _d.dot(_f))) / D; if (e.st === 1 && an < best * (bd ? 1 : 99)) { best = an; bd = g; } poseGhost(g, t, dt, { a: g.k, prog: e.prog, held: e.hm ? 1 : 0, joy: party ? 1 : an < 12 && !e.hm ? .6 : 0, look: Math.atan2(EYE.x - g.p.x, EYE.z - g.p.z) }); }
    for (const g of ghosts) if (!g.G.visible) g.k = 0;
    let tgt = bd ? bd.p : null; if (X.key && !X.km) { _d.copy(X.key).sub(EYE).normalize(); const an = Math.acos(Math.min(1, _d.dot(_f))) / D; if (!bd || an < best) { best = an; tgt = X.key; } } if (X.km && room.D.lock) { tgt = _qi.lk || (_qi.lk = V(...room.D.lock)); best = Math.acos(Math.min(1, _d.copy(tgt).sub(EYE).normalize().dot(_f))) / D; }
    wisps.forEach((o, k) => { const gone = X.w >> k & 1; o.visible = !gone; if (gone) return; wispAt(room.D.wisps[k], k, t, o.position); const f = Math.abs(Math.sin(t * 13 + k)) * .22 + .12; o.wings[0].scale.set(f, .4, 1); o.wings[1].scale.set(f, .4, 1); });
    room.animate(t, dt, E, X); dust.position.set(Math.sin(t * .13) * .5, Math.sin(t * .21) * .2, Math.cos(t * .11) * .3);
    const press = buttons.a || touch ? 1 : 0, lock = tgt && best < 8 ? 1 : 0; if (lock && near >= 8) { beep(988, .09, .1, 1319); } near = best; fu.lock.value = damp(fu.lock.value, lock, 14, dt); fu.hold.value = damp(fu.hold.value, press, 12, dt); fu.prog.value = damp(fu.prog.value, X.mine ? prog : 0, 9, dt); fu.flash.value = damp(fu.flash.value, 0, 5, dt);
    // a glow on the rim shows which way to turn when something is outside the picture
    if (tgt && !lock) { _a.copy(tgt).sub(EYE).applyQuaternion(_qi.copy(view).invert()); const l = Math.hypot(_a.x, _a.y) || 1, k = X.km ? 1 : full && full.s && full.s.h ? 1 : .35; dirK = damp(dirK, best > 20 ? k : 0, 3, dt); fu.dir.value.set(_a.x / l * dirK, _a.y / l * dirK); } else { dirK = damp(dirK, 0, 8, dt); fu.dir.value.setLength(dirK + 1e-5); }
    tickT -= dt; if (tgt && !lock && best < 40 && tickT <= 0) { tickT = .16 + best * .022; beep(1500, .025, .03 + .03 * (1 - best / 40)); }
    if (goo > 0 && party) goo = Math.min(goo, .1); if (goo > 0) { goo -= dt * (.05 + Math.min(1.6, Math.max(0, w - 120) * .004)); if (goo <= 0) { goo = 0; say(''); } } fu.goo.value = goo;
    if (hum) { const a = ac.currentTime; hum.g.gain.setTargetAtTime(press ? X.mine ? .07 : .025 : 0, a, .04); const f = 110 * (1 + (X.mine ? prog * 1.6 : 0)); hum.o.frequency.setTargetAtTime(f, a, .05); hum.o2.frequency.setTargetAtTime(f * 1.503, a, .05); }
    R.clear(); R.render(scene, cam); shown++; drawn++;
  }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; shown = 0; }); canvas.addEventListener('webglcontextrestored', () => { lost = false; });
  const resize = (w, h) => { const k = Math.min(1, 1100 / Math.max(w, h)); W = Math.round(w * k); H = Math.round(h * k); fit(); }; resize(canvas.width, canvas.height); raf = requestAnimationFrame(frame);
  window.__ghost = { get s() { return { ri, scale, avg, prog, X, W, H, drawn, near, view: view.toArray(), goo, vis: ghosts.filter(g => g.G.visible).map(g => g.def.id), calls: R.info.render.calls, tris: R.info.render.triangles }; } };
  return { onMsg, resize, stop() { dead = true; cancelAnimationFrame(raf); lab.remove(); if (rcBtn) rcBtn.removeEventListener('pointerdown', onRc); removeEventListener('orientationchange', turnPage); if (screen.orientation && screen.orientation.removeEventListener) screen.orientation.removeEventListener('change', turnPage); removeEventListener('pointerdown', wakeAudio); if (ac) try { ac.close(); } catch (_) {} if (room) room.dispose(); R.dispose(); try { R.forceContextLoss(); } catch (_) {} } };
}
