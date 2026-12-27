// Playing on the phone itself, with no second screen. The finger stands in for the mouse pointer (see "mouse" mode in core.js),
// swipes stand in for swings, and each game gets the on-screen buttons it needs. Tilting the phone steers the plane and nudges the aim.
import { inp, view, current, inIntro, isLobby, playHere, setBtn, setStick, setTouchHelp, resizeView, toast, audio, clamp, D2R, PXDEG } from './core.js?v=33';

const $ = id => document.getElementById(id), gl = $('gl');
// drag: 'abs' the pointer is under your finger · 'rel' the finger pushes the aim around like a trackpad · 'draw' like abs, with A held while touching
const A = l => ['a', l], CFG = {
  slash: { lines: ['Swipe through the blocks as they reach you.', 'Follow the arrow on each block, in time with the music.', 'One finger is one saber: keep it on the screen and slash.'] },
  online: { lines: ['Play against a friend on another screen, anywhere.', 'One of you hosts and the other types the code.', 'Swipe to swing your saber. Hold it across theirs to block.'] },
  duel: { lines: ['Drag to move your saber. Put it across the glowing path to block.', 'After a block, swipe through them to score.'] },
  wizard: { drag: 'draw', lines: ['Draw a shape on the screen with your finger, then lift it.', 'Each shape casts a different spell.', 'Watch what the other wizard casts and answer it.'] },
  plane: { tilt: 'yoke', b: [A('Power'), ['c', 'Slow'], ['v', 'View']], left: ['c'], lines: ['Hold the phone sideways in both hands, like a steering wheel.', 'Turn it to bank. Tilt it towards you to climb, away to dive.', 'Hold Power to speed up and Slow to brake. Land on the runway!'], nogyro: 'No motion sensor found: drag a finger to steer instead.' },
  conductor: { b: [A('Cue')], lines: ['Move your finger up and down to beat time.', 'Faster beats speed the music up. Bigger ones make it louder.', 'When a section lights up, slide over to it and press Cue.'] },
  football: { stick: 1, b: [A('Pass')], lines: ['Left thumb runs.', 'Pass also tackles when you don’t have the ball.', 'Swipe anywhere on the right to shoot. Faster is harder.'] },
  keeper: { b: [A('Catch')], lines: ['Your gloves follow your finger.', 'Slide them to where the ball is going.', 'Press Catch just as it arrives for bonus points.'] },
  archery: { drag: 'rel', tilt: 'aim', b: [A('Draw')], lines: ['Drag a finger, or tilt the phone, to aim.', 'Hold Draw to pull the bow back, let go to shoot.', 'Arrows drop over distance and drift with the wind.'] },
  golf: { stick: 1, b: [A('Swing')], lines: ['Thumbstick left and right turns your aim. Up and down changes club.', 'Hold Swing to build power, let go to hit.', 'Fewest strokes over 3 holes.'] },
  pong: { lines: ['Your paddle follows your finger.', 'Swipe forward as the ball comes to you to hit it back.', 'First to 11 points.'] },
  fishing: { stick: 1, b: [A('Reel')], lines: ['Swipe down quickly to cast. A faster swipe goes further.', 'When the float goes under, press Reel at once to hook the fish.', 'Hold Reel, or circle the thumbstick, to bring it in.'] },
  drums: { drag: 'draw', b: [['kick', 'Kick']], lines: ['Tap the drums. Two thumbs work well.', 'Kick is the button in the corner.', 'Hit each drum when its ring closes.'] },
  boxing: { tilt: 'roll', b: [A('Jab'), ['hook', 'Hook'], ['upper', 'Upper'], ['block', 'Block']], left: ['block'], lines: ['Jab, Hook and Upper throw punches.', 'Look at their guard and hit where it’s open.', 'When a glove glows, hold Block or tilt the phone to lean away.'] },
  whip: { drag: 'whip', lines: ['Tap a bottle, can or plate to crack the whip at it.', '4 hits in a row doubles your points, 8 triples them.'] },
  darts: { drag: 'rel', tilt: 'aim', b: [A('Throw')], lines: ['Drag a finger, or tilt the phone, to aim.', 'The circle grows and shrinks. Press Throw when it’s small.', 'Playing with others? Pass the phone round after three darts.'] },
  dice: { b: [A('Roll')], lines: ['Swipe to roll. A slow swipe rolls low, a fast one rolls high.', 'Or hold Roll and let go when the marker is where you want it.', 'Reach the target number before the robots do.'] },
  sniper: { drag: 'rel', tilt: 'aim', b: [A('Scope')], lines: ['Drag a finger, or tilt the phone, to aim.', 'Hold Scope to zoom in, let go to fire.', 'Aim slightly ahead of anyone who is walking.'] }
};
const PICK = ['select', 'setup', 'over', 'paused', 'online', 'joining', 'hosting', 'lost'];
const cfg = () => { const c = current() || {}; return c.touch || CFG[c.id] || {}; }, picking = () => { const c = current(); return !c || inIntro() || c.id === 'menu' || (c.picking ? c.picking() : PICK.includes(c.state)); };
setTouchHelp(id => { const c = current(); if (c && c.touch && c.touch.lines) return c.touch.lines; return CFG[id] ? [...CFG[id].lines, ...(CFG[id].nogyro && !gyro.ok ? [CFG[id].nogyro] : [])] 
 : null; });

// ---------- layout: always sideways. If the phone's rotation is locked (or it's held upright) the picture itself is turned ----------
let rot = false;
const ui = document.createElement('div'); ui.id = 'touchui'; document.body.appendChild(ui);
const css = document.createElement('style'); css.textContent = `
body.touch{position:fixed;inset:0;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
body.touch canvas{touch-action:none;inset:auto;left:0;top:0;transform-origin:0 0}body.touch #join,body.touch #songbar{display:none!important}
#touchui{display:none;position:fixed;left:0;top:0;transform-origin:0 0;z-index:3;pointer-events:none;font:800 17px 'Baloo 2',system-ui}
body.touch #touchui{display:block}
#touchui button,#tstick{position:absolute;pointer-events:auto;touch-action:none;box-sizing:border-box;border:3px solid rgba(255,255,255,.75);background:rgba(16,24,52,.5);color:#fff;border-radius:50%;font:inherit;padding:0;-webkit-user-select:none;user-select:none;text-shadow:0 1px 3px #000}
#touchui button.on{background:rgba(255,216,74,.85);color:#10243f;text-shadow:none}
#touchui .sm{border-radius:99px;border-width:2px;font-size:13px;height:34px;padding:0 13px;opacity:.8}
#tknob{position:absolute;left:50%;top:50%;width:42%;height:42%;margin:-21% 0 0 -21%;border-radius:50%;background:rgba(255,255,255,.75);pointer-events:none}`; document.head.appendChild(css);
const inset = (() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.appendChild(d); return () => { const s = getComputedStyle(d), n = k => parseFloat(s[k]) || 0, t = n('paddingTop'), r = n('paddingRight'), b = n('paddingBottom'), l = n('paddingLeft'); return rot ? { l: t, r: b, b: l } : { l, r, b }; }; })();
function layout() {
  if (!inp.touch) return; const w = innerWidth, h = innerHeight; rot = h > w; const W = rot ? h : w, H = rot ? w : h, tf = rot ? `translateX(${w}px) rotate(90deg)` : 'none'; view.fixed = [W, H];
  for (const e of [gl, $('hud'), ui]) { e.style.width = W + 'px'; e.style.height = H + 'px'; e.style.transform = tf; } resizeView(); shown = '';
}
const map = e => rot ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];

// ---------- buttons ----------
let shown = '', stickId = null;
function special(k, v) { const c = current(); if (k === 'kick') { if (v && c.state === 'play') c.strike('kick', 1); } else if (k === 'hook' || k === 'upper') { if (v) c.onKey(k === 'hook' ? 'h' : 'u'); } else if (k === 'block') c.block = !!v; else setBtn(k, v); }
function button(k, label, style, cls = '') {
  const b = document.createElement('button'); b.textContent = label; b.className = cls; b.dataset.k = k; Object.assign(b.style, style); ui.appendChild(b); let id = null;
  b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audio(); id = e.pointerId; try { b.setPointerCapture(id); } catch (_) {} b.classList.add('on'); if (navigator.vibrate) navigator.vibrate(8); special(k, 1); });
  const up = e => { if (e.pointerId !== id) return; id = null; b.classList.remove('on'); special(k, 0); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); return b;
}
function build() {
  const c = current(); if (!c || isLobby()) return; const pk = picking(), key = c.id + (pk ? '-pick' : '-play') + (tiltOn ? 1 : 0) + gyro.ok; if (key === shown) return; shown = key; ui.textContent = ''; for (const k of ['a', 'c', 'v']) setBtn(k, 0); if (c.block) c.block = false; setStick(0, 0); stickId = null; touches.clear();
  const g = cfg(), H = view.H, s = inset(), px = v => v + 'px', big = clamp(H * .27, 78, 118), mid = big * .74;
  const side = px(H * .46), at = n => ({ right: px(s.r + 10 + n), top: side });                      // scores live in the top corners, so the small buttons sit on the right edge
  if (c.id !== 'menu') button('b', '‹ Back', pk ? { left: px(s.l + 8), top: '8px' } : at(0), 'sm');
  if (pk) return; const left = g.left || [], R = (g.b || []).filter(q => !left.includes(q[0]) && q[0] !== 'v'), pos = [[0, 0], [big * 1.02, -big * .12], [big * 1.02 + mid * 1.08, -big * .12]];
  R.forEach(([k, l], i) => { const z = i ? mid : big; button(k, l, { width: px(z), height: px(z), right: px(s.r + 16 + pos[i][0]), bottom: px(s.b + 18 + Math.max(0, pos[i][1])) }); });
  (g.b || []).filter(q => left.includes(q[0])).forEach(([k, l]) => button(k, l, { width: px(big), height: px(big), left: px(s.l + 16), bottom: px(s.b + 18) }));
  if ((g.b || []).some(q => q[0] === 'v')) button('v', 'View', at(78), 'sm');
  if (g.tilt === 'aim' && gyro.ok) { const b = document.createElement('button'); b.className = 'sm'; b.textContent = tiltOn ? 'Tilt: on' : 'Tilt: off'; Object.assign(b.style, at(78)); b.addEventListener('pointerdown', e => { e.preventDefault(); tiltOn = !tiltOn; try { localStorage.setItem('swing-tilt', tiltOn ? 1 : 0); } catch (_) {} }); ui.appendChild(b); }
  if (g.tilt === 'yoke' && gyro.ok) { const b = document.createElement('button'); b.className = 'sm'; b.textContent = 'Level'; Object.assign(b.style, at(142)); b.addEventListener('pointerdown', e => { e.preventDefault(); gyro.level = null; }); ui.appendChild(b); }
  if (g.stick) {
    const z = clamp(H * .4, 120, 170), d = document.createElement('div'), n = document.createElement('div'); d.id = 'tstick'; n.id = 'tknob'; d.appendChild(n); Object.assign(d.style, { width: px(z), height: px(z), left: px(s.l + 16), bottom: px(s.b + 18) }); ui.appendChild(d);
    const mv = e => { if (e.pointerId !== stickId) return; const [x, y] = map(e), cx = s.l + 16 + z / 2, cy = view.H - s.b - 18 - z / 2; let dx = (x - cx) / (z * .42), dy = (y - cy) / (z * .42); const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; } n.style.transform = `translate(${dx * z * .3}px,${dy * z * .3}px)`; setStick(dx, -dy); };
    d.addEventListener('pointerdown', e => { e.preventDefault(); stickId = e.pointerId; try { d.setPointerCapture(stickId); } catch (_) {} mv(e); }); d.addEventListener('pointermove', mv); const end = e => { if (e.pointerId !== stickId) return; stickId = null; n.style.transform = ''; setStick(0, 0); }; d.addEventListener('pointerup', end); d.addEventListener('pointercancel', end);
  }
}

// ---------- fingers on the picture ----------
const touches = new Map(); let lead = null;
const jump = (x, y) => { inp.mx = inp.lastMx = x; inp.my = inp.lastMy = y; };            // putting a finger down moves the pointer but is not a swing
const after = f => requestAnimationFrame(f);                                           // the game's own frame runs first, so it has seen the new position
gl.addEventListener('pointerdown', e => {
  if (!inp.touch || isLobby()) return; e.preventDefault(); const [x, y] = map(e), g = cfg(), pk = picking(), t = { x, y, x0: x, y0: y, t0: performance.now(), pk, mode: pk ? 'pick' : g.drag || 'abs' }; touches.set(e.pointerId, t); lead = e.pointerId; try { gl.setPointerCapture(e.pointerId); } catch (_) {}
  if (t.mode !== 'rel') jump(x, y); if (t.mode === 'draw') after(() => { setBtn('a', 0); setBtn('a', 1); }); if (t.mode === 'whip') { const c = current(); setTimeout(() => { if (current() === c && c.state === 'play') c.swingStart(900); }, 145); }
});
gl.addEventListener('pointermove', e => {
  const t = touches.get(e.pointerId); if (!inp.touch || !t) return; const [x, y] = map(e), dx = x - t.x, dy = y - t.y; t.x = x; t.y = y; if (t.pk) { const c = current(); if (c && c.id === 'menu' && c.scroll) { c.scroll(-dx); if (Math.abs(x - t.x0) > 12) jump(-99, -99); } else if (e.pointerId === lead) jump(x, y); return; } if (e.pointerId !== lead) return;
  if (t.mode === 'rel') push(dx * 1.15, dy * 1.15); else { inp.mx = x; inp.my = y; }
});
const lift = e => {
  const t = touches.get(e.pointerId); if (!t) return; touches.delete(e.pointerId); if (t.mode === 'draw') after(() => { if (![...touches.values()].some(q => q.mode === 'draw')) setBtn('a', 0); });
  if (!t.pk && t.mode === 'abs' && e.type === 'pointerup' && !picking()) { const L = Math.hypot(t.x - t.x0, t.y - t.y0), ms = Math.max(30, performance.now() - t.t0); if (L > 24) inp.swiped = { dx: t.x - t.x0, dy: t.y - t.y0, peak: L / ms * 1000 / PXDEG() * 4 }; if (L > 24 && current().swipe) current().swipe(clamp((L / ms * 1000 / view.W - .35) / 2.4, 0, 1)); }
  if (t.pk && e.type === 'pointerup' && picking() && Math.hypot(t.x - t.x0, t.y - t.y0) < 16) { jump(t.x, t.y); after(() => { setBtn('a', 1); setBtn('a', 0); if (current() && current().id === 'menu') jump(-99, -99); }); }
};
gl.addEventListener('pointerup', lift); gl.addEventListener('pointercancel', lift);
function push(dx, dy) { inp.mx = clamp(inp.mx + dx, 0, view.W); inp.my = clamp(inp.my + dy, 0, view.H); }

// ---------- tilt ----------
const gyro = { ok: false, q: null, level: null, roll: 0 }; let tiltOn = true; try { tiltOn = localStorage.getItem('swing-tilt') !== '0'; } catch (_) {}
function onOri(e) {
  if (e.beta == null && e.gamma == null) return; gyro.ok = true; const x = e.beta * D2R / 2, y = e.gamma * D2R / 2, z = (e.alpha || 0) * D2R / 2, cX = Math.cos(x), cY = Math.cos(y), cZ = Math.cos(z), sX = Math.sin(x), sY = Math.sin(y), sZ = Math.sin(z);
  const q = [sX * cY * cZ - cX * sY * sZ, cX * sY * cZ + sX * cY * sZ, cX * cY * sZ + sX * sY * cZ, cX * cY * cZ - sX * sY * sZ], p = gyro.q; gyro.q = q; if (!inp.touch || isLobby() || picking()) { gyro.level = null; return; }
  const ang = ((screen.orientation && screen.orientation.angle != null ? screen.orientation.angle : window.orientation || 0) + (rot ? 90 : 0)) * D2R, ca = Math.cos(ang), sa = Math.sin(ang), g = cfg();
  if (g.tilt === 'aim') {
    if (!tiltOn || !p) return; const [a, b, c, d] = [-p[0], -p[1], -p[2], p[3]], [h, i, j, k] = q; let rx = d * h + a * k + b * j - c * i, ry = d * i - a * j + b * k + c * h, w = d * k - a * h - b * i - c * j; const f = (w < 0 ? -2 : 2) / D2R; rx *= f; ry *= f;      // small turn since the last reading, in the phone's own axes
    const yaw = rx * sa + ry * ca, pit = rx * ca - ry * sa, m = Math.hypot(yaw, pit); if (m > 25) return; const k2 = view.W / 48 * clamp(m / .12, .2, 1); push(-yaw * k2, -pit * k2);
  } else if (g.tilt) {
    // which way is up, seen along the picture's own right and top edges
    const ux = 2 * (q[0] * q[2] - q[3] * q[1]), uy = 2 * (q[1] * q[2] + q[3] * q[0]), R = clamp(ux * ca - uy * sa, -1, 1), U = clamp(ux * sa + uy * ca, -1, 1); const roll = Math.asin(-R) / D2R, lean = Math.asin(U) / D2R;
    inp.tilt = { roll, lean }; if (g.tilt === 'raw') return; if (g.tilt === 'roll') { inp.sroll = roll; return; } if (gyro.level == null) gyro.level = clamp(lean, 5, 70); if (touches.size) return; inp.mx = view.W * (.5 + clamp(roll / 38, -1, 1) * .46); inp.my = view.H * (.5 + clamp((lean - gyro.level) / 24, -1, 1) * .46);
  }
}

// news about your own song (its bar is hidden here)
new MutationObserver(() => { const m = $('songmsg').textContent; if (inp.touch && m) toast(m.replace(/Point at (.*) and press A/, 'Tap $1')); }).observe($('songmsg'), { childList: true, characterData: true, subtree: true });

// ---------- start ----------
async function begin() {
  audio(); const ask = [window.DeviceOrientationEvent].filter(D => D && D.requestPermission).map(D => D.requestPermission().catch(() => 'denied'));      // iPhones ask once; it has to be from this tap
  inp.touch = true; document.body.classList.add('touch'); addEventListener('deviceorientation', onOri); layout(); playHere(); jump(-99, -99); (function tick() { build(); requestAnimationFrame(tick); })();
  await Promise.all(ask); try { const d = document.documentElement; if (d.requestFullscreen) { await d.requestFullscreen({ navigationUI: 'hide' }); if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } } catch (_) {} layout();
  const awake = async () => { try { if (navigator.wakeLock && document.visibilityState === 'visible') await navigator.wakeLock.request('screen'); } catch (_) {} }; awake(); document.addEventListener('visibilitychange', awake);
}
addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 250));
document.addEventListener('gesturestart', e => { if (inp.touch) e.preventDefault(); });
// a TV browser can also report a small touch screen, so go by what the browser says it is, not by size
const UA = navigator.userAgent, isTV = /TV|BRAVIA|AFT|Tizen|Web0S|webOS|HbbTV|CrKey|Roku|Large Screen/i.test(UA), isPhone = !isTV && (/iPhone|iPod/.test(UA) || (/Android/.test(UA) && /Mobile/.test(UA)));
const btn = $('here'), coarse = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window; if (coarse && !isTV) { btn.style.display = 'inline-block'; if (isPhone || /[?&]phone/.test(location.search)) document.body.classList.add('small'); } btn.addEventListener('click', begin);
