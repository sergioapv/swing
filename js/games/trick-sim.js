// Trick Shot: the rules of flight and every room, as plain data and plain numbers. No graphics in here, so the same code runs the game,
// draws the dotted preview, tells the camera in advance how a shot will end, and lets a solver prove that each room can be done.
// Units: metres, seconds. The archer stands at EYE and looks along −z.
export const EYE = [0, 1.6, 0], SPEED = 26, G = 3.2, CURVE = 24, DT = 1 / 240, BOX = [-7, 7, 0, 8, -22, 2];
const D = Math.PI / 180, cl = (v, a, b) => v < a ? a : v > b ? b : v, ease = k => { k = cl(k, 0, 1); return k * k * (3 - 2 * k); };
export const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export const aimDir = (yaw, pitch) => [Math.sin(yaw * D) * Math.cos(pitch * D), Math.sin(pitch * D), -Math.cos(yaw * D) * Math.cos(pitch * D)];
// the normal a plate needs so that an arrow from `from` hitting `p` leaves towards `to`
export const mirrorN = (p, from, to) => { const a = nrm([from[0] - p[0], from[1] - p[1], from[2] - p[2]]), b = nrm([to[0] - p[0], to[1] - p[1], to[2] - p[2]]); return nrm([a[0] + b[0], a[1] + b[1], a[2] + b[2]]); };

// ---------- the world ----------
// act = when something set it going, done = when its job was finished (−1: not yet)
export const make = room => ({ room, t: 0, d: room.o.map(() => ({ act: -1, done: -1 })), arrows: [], ev: [], shots: 0 });
export const clone = S => ({ room: S.room, t: S.t, d: S.d.map(q => ({ ...q })), arrows: S.arrows.filter(a => a.live).map(a => ({ ...a, p: [...a.p], v: [...a.v], got: [...a.got] })), ev: [], shots: S.shots });
export const solved = S => S.room.o.every((o, i) => !o.goal || S.d[i].done >= 0);
export const moving = S => S.arrows.some(a => a.live) || S.room.o.some((o, i) => S.d[i].act >= 0 && S.d[i].done < 0);
const P = [0, 0, 0];
export function pos(o, d, t, out = P) {
  out[0] = o.p[0]; out[1] = o.p[1]; out[2] = o.p[2]; const m = o.mv;
  if (m) { const w = Math.sin((t / m.per + (m.ph || 0)) * Math.PI * 2); if (m.k === 'x') out[0] += w * m.a; else if (m.k === 'y') out[1] += w * m.a; else if (m.k === 'z') out[2] += w * m.a; else if (m.k === 'swing') { const a = w * m.a * D; out[0] += Math.sin(a) * m.l; out[1] += (1 - Math.cos(a)) * m.l; } else if (m.k === 'round') { const a = (t / m.per + (m.ph || 0)) * Math.PI * 2; out[0] += Math.cos(a) * m.a; out[1] += Math.sin(a) * m.a; } }
  if (o.k === 'weight' && d.act >= 0) out[1] = Math.max(o.to, o.p[1] - 8 * (t - d.act) * (t - d.act));
  if (o.open && d.act >= 0) { const k = ease((t - d.act) / .9); out[0] += o.open[0] * k; out[1] += o.open[1] * k; out[2] += o.open[2] * k; }
  if (o.hide && o.on) { const k = d.act < 0 ? 0 : ease((t - d.act) / .6); out[1] -= (1 - k) * 4; }
  if (o.k === 'rocket' && d.act >= 0) { const k = cl((t - d.act) / o.dur, 0, 1); out[0] += (o.to[0] - o.p[0]) * k; out[1] += (o.to[1] - o.p[1]) * k + Math.sin(k * Math.PI) * 1.2; out[2] += (o.to[2] - o.p[2]) * k; }
  return out;
}
export const size = (o, d, t) => o.shrink ? Math.max(o.shrink[1], o.r + (o.shrink[1] - o.r) * cl((t - (d.born || 0)) / o.shrink[0], 0, 1)) : o.r;
export const windOn = (o, d) => o.on ? (o.stops ? d.act < 0 : d.act >= 0) : true;
export function shoot(S, yaw, pitch, curve = 0, by = 0) {
  const v = aimDir(yaw, pitch); S.shots++; const a = { p: [...EYE], v: [v[0] * SPEED, v[1] * SPEED, v[2] * SPEED], curve: cl(curve, -1, 1), curved: Math.abs(curve), t: 0, live: true, lit: false, n: 0, by, got: [], why: '' }; S.arrows.push(a); return a;
}
const need = (S, o) => [].concat(o.on).every(id => { const i = S.room.o.findIndex(q => q.id === id); return S.d[i].done >= 0; });
export function step(S) {
  S.t += DT; const { t, room, d } = S;
  for (let i = 0; i < room.o.length; i++) {
    const o = room.o[i], q = d[i]; if (o.on && q.act < 0 && need(S, o)) { q.act = t; S.ev.push({ k: 'act', i, o }); }
    if (q.act >= 0 && q.done < 0) { let e = -1; if (o.k === 'weight') { if (pos(o, q, t)[1] <= o.to + 1e-6) e = 0; } else if (o.k === 'fuse' || o.k === 'rocket') e = o.dur; else if (o.k === 'block' || o.k === 'mirror' || o.k === 'wind' || o.hide) e = -1; else e = o.wait || .05; if (e >= 0 && t - q.act >= e) { q.done = t; S.ev.push({ k: o.k === 'weight' ? 'land' : o.k === 'rocket' ? 'bang' : 'chain', i, o, p: [...pos(o, q, t)] }); } }
  }
  for (const a of S.arrows) if (a.live) fly(S, a, DT, false);
}
const A = [0, 0, 0], Q = [0, 0, 0];
// one arrow, one small step. With `ghost` nothing in the world changes (used for the preview line)
export function fly(S, a, h, ghost) {
  const { room, t, d } = S, p = a.p, v = a.v; a.t += h; let ax = 0, ay = -G, az = 0;
  if (a.curve) { const s = Math.hypot(v[0], v[2]) || 1, c = a.curve * CURVE; ax += -v[2] / s * c; az += v[0] / s * c; }
  for (let i = 0; i < room.o.length; i++) {
    const o = room.o[i]; if (o.k === 'wind') { if (windOn(o, d[i]) && Math.abs(p[0] - o.p[0]) < o.s[0] / 2 && Math.abs(p[1] - o.p[1]) < o.s[1] / 2 && Math.abs(p[2] - o.p[2]) < o.s[2] / 2) { ax += o.a[0]; ay += o.a[1]; az += o.a[2]; } }
    else if (o.k === 'magnet') { const c = pos(o, d[i], t, Q), x = c[0] - p[0], y = c[1] - p[1], z = c[2] - p[2], r = Math.hypot(x, y, z); if (r < o.reach && r > .05) { const f = o.f / (1 + r * r * .35) / r * (1 - r / o.reach); ax += x * f; ay += y * f; az += z * f; } }
  }
  v[0] += ax * h; v[1] += ay * h; v[2] += az * h; A[0] = p[0]; A[1] = p[1]; A[2] = p[2]; const bx = v[0] * h, by = v[1] * h, bz = v[2] * h;
  let best = 2, hitI = -1, hitQ = 0; const pass = [];
  for (let i = 0; i < room.o.length; i++) {
    const o = room.o[i], q = d[i], k = o.k; if (k === 'wind' || k === 'weight' && q.done >= 0 && !o.solid || k === 'rocket' || k === 'deco') continue; if (q.gone) continue;
    if (k === 'rope') { if (q.done >= 0) continue; const u = segseg(A, bx, by, bz, o.p, o.b); if (u.d < (o.fat || .1)) pass.push([u.u, i]); continue; }
    const c = pos(o, q, t, Q);
    if (k === 'block' || k === 'dummy' || k === 'weight') { const s = o.s, u = box(A, bx, by, bz, c, s); if (u >= 0 && u < best) { best = u; hitI = i; } continue; }
    if (o.tough) { if (q.done >= 0) continue; const u = ball(A, bx, by, bz, c, o.r); if (u >= 0 && u < best) { best = u; hitI = i; } continue; }
    if (k === 'apple' || k === 'pot' || k === 'fire') { if (k !== 'fire' && q.done >= 0) continue; const u = ball(A, bx, by, bz, c, o.r); if (u >= 0) pass.push([u, i]); continue; }
    if (k === 'torch' || k === 'switch' || k === 'fuse' || k === 'magnet') { const u = ball(A, bx, by, bz, c, k === 'magnet' ? .3 : o.r); if (u >= 0 && u < best) { best = u; hitI = i; } continue; }
    // flat round things: target, mirror, hoop, wheel
    const n = normal(o, q, t), s0 = (A[0] - c[0]) * n[0] + (A[1] - c[1]) * n[1] + (A[2] - c[2]) * n[2], ds = bx * n[0] + by * n[1] + bz * n[2], s1 = s0 + ds; if (s0 * s1 > 0 || ds === 0) continue; const u = -s0 / ds, x = A[0] + bx * u - c[0], y = A[1] + by * u - c[1], z = A[2] + bz * u - c[2], r = Math.hypot(x, y, z), R = size(o, q, t);
    if (k === 'hoop') { if (r < R - .03) { if (q.done < 0 || room.free) pass.push([u, i]); } else if (r < R + .07 && u < best) { best = u; hitI = i; hitQ = 1; } }
    else if (k === 'wheel') { if (r < R) { let free = false; for (let j = 0; j < o.holes; j++) { const g = (j / o.holes + t / o.per) * Math.PI * 2; if (Math.hypot(x - Math.cos(g) * o.hd, y - Math.sin(g) * o.hd) < o.hr) free = true; } if (free) { if (!a.got.includes(i)) pass.push([u, i]); } else if (u < best) { best = u; hitI = i; } } }
    else if (r < R && u < best && !(k === 'target' && q.done >= 0 && o.once)) { best = u; hitI = i; hitQ = r / R; }
  }
  // the room itself
  let wall = -1, ux = A[0] + bx, uy = A[1] + by, uz = A[2] + bz; if (ux < BOX[0] || ux > BOX[1] || uy < BOX[2] || uy > BOX[3] || uz < BOX[4] || uz > BOX[5]) { wall = 0; }
  pass.sort((x, y) => x[0] - y[0]); for (const [u, i] of pass) if (u <= best) {
    const o = room.o[i], q = d[i]; if (a.got.includes(i) && o.k !== 'rope') continue; const at = [A[0] + bx * u, A[1] + by * u, A[2] + bz * u]; if (ghost) { if (o.k === 'fire') a.lit = true; continue; } a.got.push(i);
    if (o.k === 'fire') { if (!a.lit) { a.lit = true; S.ev.push({ k: 'light', i, o, a, p: at }); } } else if (o.k === 'wheel') S.ev.push({ k: 'gap', i, o, a, p: at }); else { if (q.done < 0) q.done = t; S.ev.push({ k: o.k === 'rope' ? 'cut' : o.k === 'hoop' ? 'pass' : 'break', i, o, a, p: at }); }
  }
  if (hitI >= 0) {
    const o = room.o[hitI], q = d[hitI], u = best; p[0] = A[0] + bx * u; p[1] = A[1] + by * u; p[2] = A[2] + bz * u; const e = { i: hitI, o, a, p: [...p], v: [...v] };
    if (o.k === 'mirror') { const n = normal(o, q, t), s = v[0] * n[0] + v[1] * n[1] + v[2] * n[2]; v[0] -= 2 * s * n[0]; v[1] -= 2 * s * n[1]; v[2] -= 2 * s * n[2]; const g = s > 0 ? -.004 : .004; p[0] += n[0] * g; p[1] += n[1] * g; p[2] += n[2] * g; a.curve = 0; a.n++; if (a.n > 9) a.live = false; if (!ghost) { if (q.done < 0) q.done = t; a.got.push(hitI); S.ev.push({ ...e, k: 'bounce' }); } else a.bounced = 1; return; }
    a.live = false; a.end = hitI; if (ghost) return; a.got.push(hitI);
    if (o.k === 'target' || o.k === 'switch') { const fresh = q.done < 0; if (fresh) q.done = t; S.ev.push({ ...e, k: o.k === 'switch' ? 'switch' : 'hit', q: hitQ, fresh }); a.why = 'hit'; }
    else if (o.k === 'torch') { if (a.lit) { const fresh = q.done < 0; if (fresh) q.done = t; S.ev.push({ ...e, k: 'torch', fresh }); a.why = 'hit'; } else { S.ev.push({ ...e, k: 'cold' }); a.why = 'cold'; } }
    else if (o.k === 'fuse') { if (a.lit) { if (q.act < 0) q.act = t; S.ev.push({ ...e, k: 'fuse' }); a.why = 'hit'; } else { S.ev.push({ ...e, k: 'cold' }); a.why = 'cold'; } }
    else { S.ev.push({ ...e, k: o.k === 'hoop' ? 'rim' : o.k === 'dummy' ? 'straw' : 'stick' }); a.why = 'miss'; }
    return;
  }
  p[0] = ux; p[1] = uy; p[2] = uz; if (wall >= 0 || a.t > 5) { a.live = false; a.why = 'miss'; a.wall = 1; if (!ghost) S.ev.push({ k: 'wall', a, p: [cl(ux, BOX[0], BOX[1]), cl(uy, BOX[2], BOX[3]), cl(uz, BOX[4], BOX[5])], v: [...v] }); }
}
const N0 = [0, 0, 1], N1 = [0, 0, 1];
export function normal(o, q, t) { if (!o.n) return N0; if (o.n2 && q.act >= 0) { const k = ease((t - q.act) / .8), x = o.n[0] + (o.n2[0] - o.n[0]) * k, y = o.n[1] + (o.n2[1] - o.n[1]) * k, z = o.n[2] + (o.n2[2] - o.n[2]) * k, l = Math.hypot(x, y, z) || 1; N1[0] = x / l; N1[1] = y / l; N1[2] = z / l; return N1; } return o.n; }
function ball(a, bx, by, bz, c, r) { const x = a[0] - c[0], y = a[1] - c[1], z = a[2] - c[2], A2 = bx * bx + by * by + bz * bz, B = x * bx + y * by + z * bz, C2 = x * x + y * y + z * z - r * r; if (C2 < 0) return 0; const D2 = B * B - A2 * C2; if (D2 < 0) return -1; const u = (-B - Math.sqrt(D2)) / A2; return u >= 0 && u <= 1 ? u : -1; }
function box(a, bx, by, bz, c, s) { let lo = 0, hi = 1; const B = [bx, by, bz]; for (let k = 0; k < 3; k++) { const x = a[k] - c[k], h = s[k] / 2; if (Math.abs(B[k]) < 1e-9) { if (Math.abs(x) > h) return -1; continue; } let u = (-h - x) / B[k], w = (h - x) / B[k]; if (u > w) { const z = u; u = w; w = z; } if (u > lo) lo = u; if (w < hi) hi = w; if (lo > hi) return -1; } return lo; }
function segseg(a, bx, by, bz, p, q) { // closest approach of the step a→a+b and the rope p→q
  let u = .5, w = .5; const cx = q[0] - p[0], cy = q[1] - p[1], cz = q[2] - p[2], bb = bx * bx + by * by + bz * bz, cc = cx * cx + cy * cy + cz * cz, bc = bx * cx + by * cy + bz * cz, rx = a[0] - p[0], ry = a[1] - p[1], rz = a[2] - p[2], br = bx * rx + by * ry + bz * rz, cr = cx * rx + cy * ry + cz * rz, den = bb * cc - bc * bc; u = den > 1e-9 ? cl((bc * cr - br * cc) / den, 0, 1) : 0; w = cl((u * bc + cr) / cc, 0, 1); u = cl((w * bc - br) / bb, 0, 1); const x = rx + bx * u - cx * w, y = ry + by * u - cy * w, z = rz + bz * u - cz * w; return { u, d: Math.hypot(x, y, z) };
}
// the dotted line: points along the flight, up to `len` metres. Moving things are taken as they are now
export function trace(S, yaw, pitch, curve, len, out, gap = .5) {
  const v = aimDir(yaw, pitch), a = { p: [...EYE], v: [v[0] * SPEED, v[1] * SPEED, v[2] * SPEED], curve, t: 0, live: true, got: [], n: 0, lit: false }; let run = 0, next = 3.4; out.length = 0; for (let i = 0; i < 700 && a.live && run < len; i++) { fly(S, a, DT, true); run += Math.hypot(a.v[0], a.v[1], a.v[2]) * DT; if (run > next || a.bounced || !a.live) { out.push([a.p[0], a.p[1], a.p[2], run / len, a.bounced ? 1 : 0]); a.bounced = 0; next = run + gap; } } return { end: a.live ? -1 : a.end ?? -1, wall: !!a.wall, n: a.n, lit: a.lit };
}

// ---------- the rooms ----------
const T = (x, y, z, r = .6, o = {}) => ({ k: 'target', goal: 1, p: [x, y, z], r, ...o }), B = (x, y, z, w, h, d, o = {}) => ({ k: 'block', p: [x, y, z], s: [w, h, d], ...o }), M = (p, from, to, r = .7, o = {}) => ({ k: 'mirror', p, n: mirrorN(p, from, to), r, ...o });
const R = (x, z, y0, y1, id, o = {}) => ({ k: 'rope', p: [x, y0, z], b: [x, y1, z], id, ...o });
export const ROOMS = [
  // ---- the Workshop: cut, bounce, bend
  { set: 0, name: 'Warm Up', tip: 'Hold A to draw. Let go to shoot.', par: 1, n: 4, see: 14, o: [T(0, 2, -11, .85)] },
  { set: 0, name: 'Heads Up!', tip: 'That pot is too thick for arrows. Cut the rope!', par: 1, n: 4, see: 14, o: [R(1.6, -10, 7.6, 3.9, 'r', { fat: .2 }), { k: 'weight', id: 'w', on: 'r', p: [1.6, 3.4, -10], s: [.9, .8, .9], to: 1.15 }, { k: 'pot', goal: 1, on: 'w', p: [1.6, .8, -10], r: .55, tough: 1 }] },
  { set: 0, name: 'Off the Saw', tip: 'Steel sends an arrow on. Follow the dots.', par: 1, n: 4, see: 24, o: [B(1.2, 1.7, -8, 3.4, 3.4, .3), T(1.6, 2, -12.5, .85, { n: nrm([-.55, 0, .83]) }), M([-3.6, 2.3, -9.5], EYE, [1.6, 2.1, -12.5], 1)] },
  { set: 0, name: 'Two Apples', tip: 'One arrow can take both.', par: 1, n: 4, see: 10, o: [{ k: 'dummy', p: [.6, .9, -8], s: [.5, 1.7, .4] }, { k: 'apple', goal: 1, p: [.6, 1.98, -8], r: .24 }, { k: 'dummy', p: [1.2, 1.28, -13.5], s: [.5, 1.7, .4], box: .43 }, { k: 'apple', goal: 1, p: [1.2, 2.44, -13.5], r: .34 }] },
  { set: 0, name: 'Bend It', tip: 'Twist the phone like a key to bend the shot.', par: 1, n: 5, see: 18, curve: 1, o: [B(0, 2.6, -7, 1.2, 5.2, .5), T(0, 2, -13.5, .9)] },
  { set: 0, name: 'Counterweight', tip: 'The gate hangs on a rope.', par: 2, n: 5, see: 16, curve: 1, o: [R(-3, -9, 7.6, 3.3, 'r'), { k: 'weight', id: 'w', on: 'r', p: [-3, 2.8, -9], s: [.8, .8, .8], to: .4 }, B(1.8, 1.5, -9, 2.6, 3, .25, { gate: 1, on: 'w', open: [0, 3.1, 0] }), T(1.8, 1.6, -13, .7), B(-.2, 1.5, -9, 1.4, 3, .5), B(3.8, 1.5, -9, 1.4, 3, .5)] },
  // ---- the Moonlit Ruins: fire, rings, gongs
  { set: 1, name: 'Carry the Fire', tip: 'Shoot through the flame to light the torch.', par: 1, n: 4, see: 14, curve: 1, o: [{ k: 'fire', p: [-1.2, 1.95, -6], r: .5 }, { k: 'torch', goal: 1, p: [-2.6, 2.4, -13], r: .42 }] },
  { set: 1, name: 'Swinging Rings', tip: 'Thread both rings with one arrow.', par: 1, n: 5, see: 12, curve: 1, o: [{ k: 'hoop', goal: 1, p: [.4, 2.1, -7], r: .62, mv: { k: 'swing', a: 26, l: 3.6, per: 3.4 } }, { k: 'hoop', goal: 1, p: [.75, 2.1, -11], r: .72, mv: { k: 'swing', a: 26, l: 3.6, per: 3.4, ph: -.045 } }, T(1.1, 2, -15, .9)] },
  { set: 1, name: 'Ring the Gong', tip: 'Fire first, then the gong.', par: 1, n: 5, see: 20, curve: 1, o: [{ k: 'fire', p: [1.7, 1.95, -5.5], r: .5 }, M([4.2, 2.5, -12.5], EYE, [-1.6, 2.4, -13.5], 1.05, { gong: 1, goal: 1 }), B(-1.1, 1.9, -9.5, 3.6, 3.8, .7), { k: 'torch', goal: 1, p: [-1.6, 2.4, -13.5], r: .5 }] },
  { set: 1, name: 'Round the Pillar', tip: 'Bend the fire around the stone.', par: 1, n: 5, see: 12, curve: 1, o: [{ k: 'fire', p: [-.75, 2, -6.2], r: .55 }, B(.35, 3, -9.8, 1.4, 6, 1.4, { round: 1 }), { k: 'torch', goal: 1, p: [.15, 2.3, -15], r: .55 }] },
  { set: 1, name: 'Fireworks', tip: 'Light the fuse. Duck!', par: 2, n: 5, see: 9, curve: 1, o: [{ k: 'fire', p: [.9, 1.8, -5.5], r: .45 }, { k: 'fuse', id: 'f', p: [2.6, 1.0, -11], r: .42, dur: 1.4 }, { k: 'rocket', id: 'k', on: 'f', p: [3.4, .8, -11], to: [0, 5, -13], dur: .9 }, { k: 'torch', goal: 1, on: 'k', p: [-1.6, 4, -13.5], r: .34, wait: .15 }, { k: 'torch', goal: 1, on: 'k', p: [1.6, 4, -13.5], r: .34, wait: .3 }, { k: 'mirror', gong: 1, goal: 1, p: [-3.8, 2.4, -11], n: nrm([.35, 0, 1]), r: .75, on: 'k', n2: nrm([.35, 0, 1]) }] },
  { set: 1, name: 'The Moon Door', tip: 'Something behind the door wants light.', par: 2, n: 6, see: 9, curve: 1, o: [{ k: 'switch', id: 's', p: [-3.6, 4.1, -12], r: .4 }, B(1.2, 1.9, -10.5, 2.6, 3.8, .4, { gate: 1, on: 's', open: [2.7, 0, 0] }), B(-1, 1.9, -10.5, 1.8, 3.8, .7), { k: 'fire', p: [.65, 1.9, -5.5], r: .55 }, M([2.1, 2.5, -14.5], [.6, 1.9, -5], [-1.4, 2.6, -15.5], 1.1, { gong: 1 }), { k: 'torch', goal: 1, p: [-1.4, 2.6, -15.5], r: .6 }] },
  // ---- the Clock Tower: wind, gears, magnets
  { set: 2, name: 'Crosswind', tip: 'The fan pushes. Aim into the wind.', par: 1, n: 5, see: 13, curve: 1, o: [{ k: 'wind', p: [0, 2.5, -8], s: [6.4, 3.6, 3.6], a: [46, 0, 0] }, T(1, 2.2, -14.5, .7)] },
  { set: 2, name: 'Gear Gap', tip: 'Wait for the gap in the gear.', par: 1, n: 5, see: 9, curve: 1, o: [{ k: 'wheel', p: [0, 2.6, -9], r: 1.9, holes: 3, hd: 1.15, hr: .52, per: 6 }, T(-.2, 3.85, -14, .75)] },
  { set: 2, name: 'Magnet Bend', tip: 'The magnet pulls every arrow in.', par: 1, n: 5, see: 11, curve: 0, o: [B(.2, 2, -8.5, 2.2, 4, .5), { k: 'magnet', p: [-.6, 2.4, -12.2], reach: 6, f: 170 }, T(-1.2, 2.3, -16.5, .9)] },
  { set: 2, name: 'Up and Down', tip: 'Two lifts, one arrow.', par: 1, n: 5, see: 8, curve: 1, o: [{ k: 'hoop', goal: 1, p: [-1.1, 2.6, -8], r: .55, mv: { k: 'y', a: 1.2, per: 4.4 } }, T(-2, 2.8, -14, .75, { mv: { k: 'y', a: 1.2, per: 4.4, ph: .5 } }), B(1.6, 2, -8, 1.8, 4, .4)] },
  { set: 2, name: 'Strike the Hour', tip: 'Drop the weight, stop the wind.', par: 2, n: 6, see: 8, curve: 1, o: [{ k: 'wheel', p: [-2.6, 3.4, -8.5], r: 1.5, holes: 3, hd: .9, hr: .42, per: -7 }, R(-3.6, -13, 7.6, 3.5, 'r', { fat: .14 }), { k: 'weight', id: 'w', on: 'r', p: [-3.6, 3, -13], s: [.9, .9, .9], to: .5 }, { k: 'wind', on: 'w', stops: 1, p: [2.4, 2.4, -9], s: [3.4, 4.8, 5], a: [0, 120, 0] }, T(2.6, 1.8, -15, .6), B(2.4, 5.5, -11.7, 3.2, 3.4, .4), B(-.1, 2.9, -11, 1.8, 5.8, .5), B(4.6, 2.4, -11, .8, 4.8, .5)] },
  { set: 2, name: 'Grandmaster', tip: 'Two plates, one ring, one bell. Breathe.', par: 1, n: 6, see: 9, curve: 1, o: [M([-3.6, 2.6, -8.5], EYE, [2.8, 3.1, -11], .85), M([2.8, 3.1, -11], [-3.6, 2.6, -8.5], [-1.6, 2.6, -16], .95), { k: 'hoop', goal: 1, p: [.6, 2.85, -13.5], r: .75 }, T(-1.6, 2.6, -16, .8, { n: nrm([.66, 0, .75]) }), B(.7, 1.8, -7, 2.6, 3.6, .4), B(-1.6, 5.6, -13.8, 3, 4.2, .3, { hidden: 1 })] }
];
