// The shared screens and words: how-to screen, results, score boxes, countdown, messages, pointer. core.js re-exports what games use.
import { ctx, view, inp, text, rrect, clamp, current, players, D2R, playHelp, quality, cursorDot } from './core.js?v=44';
import { renderPose } from './pose.js?v=44';

const out = k => 1 - Math.pow(1 - clamp(k, 0, 1), 3), back = k => { k = clamp(k, 0, 1) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; }, now = () => performance.now() / 1000;
export const INK = '#0b0e24';
// what the button that means "A" is called on this player's phone right now
export const aName = g => { const b = g && g.padUI && (g.padUI.buttons || []).find(b => b.k === 'a'); return b && b.label || (g && g.pad === 'yoke' ? 'Power' : 'A'); };
const ink = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); if (!m) return '#fff'; const n = parseInt(m[1], 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 120 ? INK : '#fff'; };

// a dark translucent plate, the base of every HUD element
export function plate(x, y, w, h, r = h * .28, a = .62) { ctx.fillStyle = `rgba(11,14,36,${a})`; rrect(x, y, w, h, r); ctx.fill(); }
// a button prompt: round key + label. returns its width. align: 'left' | 'center' | 'right'
export function keycap(k, label, x, y, size, { align = 'center', col = '#fff', key = '#ffd84a', fill = null } = {}) {
  ctx.font = `800 ${size}px 'Baloo 2', system-ui, sans-serif`; const lw = ctx.measureText(label).width, kw = k ? Math.max(size * 1.5, (k.length > 1 ? ctx.measureText(k).width * .82 + size * .9 : 0)) : 0, pad = fill ? size * .7 : 0, w = kw + (k ? size * .45 : 0) + lw + pad * 1.6; let x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  if (fill) { ctx.fillStyle = fill; rrect(x0, y - size * 1.05, w, size * 2.1, size * 1.05); ctx.fill(); x0 += pad * .6; }
  if (k) { ctx.fillStyle = key; rrect(x0, y - size * .75, kw, size * 1.5, size * .75); ctx.fill(); text(k, x0 + kw / 2, y + size * .05, size * (k.length > 1 ? .82 : .95), ink(key), 'center', 800); x0 += kw + size * .45; }
  text(label, x0, y + size * .05, size, col, 'left', 800); return w;
}
export function hudBox(x, y, label, value, align = 'left') {
  const s = Math.max(16, view.H * .03); value = String(value); ctx.font = `800 ${s * 1.9}px 'Baloo 2', system-ui, sans-serif`; const vw = ctx.measureText(value).width; ctx.font = `600 ${s * .84}px 'Baloo 2', system-ui, sans-serif`;
  const w = Math.max(vw, ctx.measureText(label).width) + s * 1.3, x0 = align === 'left' ? x - s * .65 : align === 'right' ? x - w + s * .65 : x - w / 2; plate(x0, y - s * .72, w, s * 3.2, s * .75, .5);
  text(label, x, y, s * .84, 'rgba(214,224,255,.92)', align, 600); text(value, x, y + s * 1.42, s * 1.9, '#fff', align, 800);
}
export function countdown(t) {
  const { W, H } = view, n = Math.ceil(t), f = 1 - (t - Math.floor(t)), go = t <= 0, k = go ? out(-t * 5) : back(f * 3.2), a = go ? clamp(1.25 + t * 1.6, 0, 1) : clamp((1 - f) * 4, 0, 1), x = W / 2, y = H * .42, r = H * .17; if (a <= 0) return;
  ctx.save(); ctx.globalAlpha *= a; ctx.lineCap = 'round'; ctx.lineWidth = H * .014; if (!go) { ctx.fillStyle = 'rgba(11,14,36,.5)'; ctx.beginPath(); ctx.arc(x, y, r * 1.12, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.strokeStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - f)); ctx.stroke(); }
  ctx.translate(x, y + H * .012); ctx.scale(k, k); text(go ? 'GO!' : String(n), 0, 0, H * (go ? .24 : .2), '#ffd84a', 'center', 800, go ? H * .022 : 0, INK); ctx.restore();
}

// ---------- result screen ----------
let res = { key: '', t0: 0, seen: 0 }, conf = [];
export const resultsUp = () => now() - res.seen < .25;
export function results(title, lines, best, accent = '#e8503a') {
  const { W, H } = view, T = now(), key = title + '|' + lines[0]; if (key !== res.key || T - res.seen > .4 || T < res.t0) { res = { key, t0: T }; conf = best || /win|champion|victory|bravo|ovation|perfect|complete/i.test(title) ? Array.from({ length: quality.high ? 90 : 40 }, (_, i) => [Math.random(), Math.random(), Math.random(), ['#ffd84a', '#ff4d7a', '#4db8ff', '#7ef0a4', '#b18cff'][i % 5]]) : []; } res.seen = T;
  const t = T - res.t0, e = back(t / .42), f = out(t / .3), w = Math.min(W * .74, H * 1.2), n = lines.filter(Boolean).length, h = H * (.5 + Math.max(0, n - 1) * .062 + (best ? .075 : 0)), x = (W - w) / 2, y = (H - h) / 2 - H * .01;
  ctx.fillStyle = `rgba(8,10,28,${.66 * f})`; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalAlpha = f; ctx.translate(W / 2, y + h * .3); if (best || conf.length) { ctx.rotate(t * .12); ctx.fillStyle = accent; ctx.globalAlpha = f * .16; for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, -W * .09); ctx.lineTo(W, W * .09); ctx.fill(); } } ctx.restore();
  for (const c of conf) { const life = t - c[2] * .5; if (life < 0 || life > 4.5) continue; const px = W * (c[0] + .05 * Math.sin(life * 2 + c[1] * 9)), py = -H * .05 + H * life * (.24 + c[1] * .16), sz = H * (.011 + c[2] * .008); ctx.save(); ctx.translate(px, py); ctx.rotate(life * (2 + c[1] * 4)); ctx.scale(1, Math.sin(life * 7 + c[0] * 9)); ctx.fillStyle = c[3]; ctx.fillRect(-sz, -sz * .6, sz * 2, sz * 1.2); ctx.restore(); }
  ctx.save(); ctx.globalAlpha = f; ctx.translate(W / 2, H / 2 + (1 - e) * H * .12); ctx.scale(.92 + .08 * e, .92 + .08 * e); ctx.translate(-W / 2, -H / 2);
  ctx.fillStyle = 'rgba(16,21,52,.96)'; rrect(x, y, w, h, H * .045); ctx.fill(); ctx.save(); rrect(x, y, w, h, H * .045); ctx.clip(); const g = ctx.createLinearGradient(0, y, 0, y + h * .55); g.addColorStop(0, accent); g.addColorStop(1, 'rgba(16,21,52,0)'); ctx.globalAlpha = f * .5; ctx.fillStyle = g; ctx.fillRect(x, y, w, h * .55); ctx.restore(); ctx.globalAlpha = f;
  fit(title, W / 2, y + H * .092, H * .088, w * .9, '#fff');
  let main = String(lines[0] == null ? '' : lines[0]); const m = /^(\d[\d,.\s\u00a0]*\d|\d)( .*)$/.exec(main); if (m && t < 1.1) { const v = +m[1].replace(/[^\d]/g, ''); if (v > 20 && !/\.\d$/.test(m[1])) main = Math.round(v * out((t - .2) / .85)).toLocaleString() + m[2]; }
  let yy = y + H * .225; const p = clamp((t - .15) / .3, 0, 1); ctx.save(); ctx.translate(W / 2, yy); ctx.scale(.7 + .3 * back(p), .7 + .3 * back(p)); ctx.globalAlpha = f * out(p); fit(main, 0, 0, H * .098, w * .88, '#ffd84a'); ctx.restore(); yy += H * .1;
  if (best) { const q = clamp((t - .7) / .35, 0, 1); ctx.save(); ctx.translate(W / 2, yy); ctx.scale(back(q), back(q)); ctx.rotate(-.03); ctx.fillStyle = '#7ef0a4'; ctx.font = `800 ${H * .042}px 'Baloo 2', system-ui, sans-serif`; const bw = ctx.measureText('New best!').width + H * .075; if (q > 0) { rrect(-bw / 2, -H * .034, bw, H * .068, H * .034); ctx.fill(); text('New best!', 0, H * .002, H * .042, INK); } ctx.restore(); yy += H * .082; }
  lines.slice(1).filter(Boolean).forEach((l, i) => { const q = out((t - .4 - i * .1) / .3); ctx.globalAlpha = f * q; fit(l, W / 2, yy, H * .043, w * .88, '#c9d5f5', 600); yy += H * .062; }); ctx.globalAlpha = f * out((t - .5) / .3);
  const cur = current(), by = y + h - H * .078, s = H * .037; if (inp.touch) keycap('', 'Tap to play again', W / 2, by, s, { fill: '#ffd84a', col: INK }); else { const yoke = cur && cur.pad === 'yoke'; keycap(aName(cur), yoke ? 'Next flight' : 'Play again', W / 2 - H * .03, by, s, { align: 'right' }); keycap('B', 'Menu', W / 2 + H * .05, by, s, { align: 'left', key: '#3c4a86', col: '#c9d5f5' }); }
  ctx.restore();
}
// text that shrinks to fit
export function fit(s, x, y, size, max, col = '#fff', weight = 800, align = 'center') { ctx.font = `${weight} ${size}px 'Baloo 2', system-ui, sans-serif`; const w = ctx.measureText(s).width; if (w > max) size *= max / w; text(s, x, y, size, col, align, weight); return size; }

// ---------- pointer, score popups, messages ----------
export function pointer(color = '#fff', p = inp) {
  const r = Math.max(13, view.H * .021); if (cursorDot(p, color, r)) return;
  const g = ctx.createRadialGradient(p.x, p.y, r * .3, p.x, p.y, r * 2); g.addColorStop(0, 'rgba(8,10,28,.5)'); g.addColorStop(1, 'rgba(8,10,28,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r * 2, 0, 7); ctx.fill();
  ctx.lineWidth = r * .26; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.stroke(); ctx.fillStyle = color; ctx.beginPath(); ctx.arc(p.x, p.y, r * .52, 0, 7); ctx.fill();
}
const pops = [];
export const clearPops = () => { pops.length = 0; };
export function pop(x, y, s, c = '#fff', size = 44) { if (pops.length > 40) pops.shift(); pops.push({ x, y, s, c, life: 1, size }); }
export function updatePops(dt) { for (const p of pops) { p.y -= (30 + 110 * p.life * p.life) * dt; p.life -= dt * .9; } for (let i = pops.length - 1; i >= 0; i--) if (pops[i].life <= 0) pops.splice(i, 1); }
export function drawPops() { for (const p of pops) { const k = (1 - p.life) / .16; ctx.save(); ctx.globalAlpha = clamp(p.life * 2.2, 0, 1); ctx.translate(p.x, p.y); const s = k < 1 ? .4 + .6 * back(k) : 1; ctx.scale(s, s); text(p.s, 0, 0, p.size, p.c, 'center', 800, Math.max(6, p.size * .17), INK); ctx.restore(); } }
let msg = '', msgT = 9, msgCol = '#7ef0a4';
export function toast(s, col = '#7ef0a4') { msg = s; msgT = 0; msgCol = col; }
export const toastOn = () => msgT <= 2.6;
export function drawToast(dt) {
  if (msgT > 2.6) return; msgT += dt; const { W, H } = view, s = Math.max(14, H * .032), k = msgT < .35 ? back(msgT / .35) : 1 - out((msgT - 2.2) / .35); ctx.save(); ctx.globalAlpha = clamp(k, 0, 1); ctx.font = `700 ${s}px 'Baloo 2', system-ui, sans-serif`; const w = Math.min(W * .94, ctx.measureText(inp.touch ? msg : msg).width + s * 3.1), y = H - s * 1.9 + (1 - k) * s * 3;
  plate(W / 2 - w / 2, y - s, w, s * 2, s, .88); ctx.fillStyle = msgCol; ctx.beginPath(); ctx.arc(W / 2 - w / 2 + s * 1.05, y, s * .26, 0, 7); ctx.fill(); fit(msg, W / 2 + s * .4, y + s * .05, s, w - s * 2.6, '#fff', 700); ctx.restore();
}
let rosterKey = '', rosterT = 0;
export function drawRoster(menu, dt = .016) {      // who's here: always in the menu, and for a moment when someone joins or leaves a game
  const act = players.filter(p => p.mode === 'phone' && p.active), key = act.map(p => p.n).join(); if (key !== rosterKey) { rosterKey = key; rosterT = 4; } rosterT -= dt; if (act.length < 2 || menu || rosterT <= 0) return; const s = view.H * .03; let x = view.W / 2 - act.length * s * 1.3; ctx.save(); ctx.globalAlpha = clamp(rosterT * 2, 0, 1);
  for (const p of act) { ctx.fillStyle = p.color; rrect(x, s * .6, s * 2.3, s * 1.5, s * .75); ctx.fill(); text('P' + (p.n + 1), x + s * 1.15, s * 1.39, s, INK, 'center', 800); x += s * 2.6; } ctx.restore();
}

// ---------- how-to screen ----------
export const art = {};   // card pictures by game id, filled by the menu
export function introGL(g, t, fade, leaving) {
  const h = g.howto, own = inp.touch && playHelp(g.id), tilt = own && g.touch && (g.touch.tilt === 'raw' || g.touch.tilt === 'yoke') || own && g.id === 'plane'; renderPose(h, art[g.id], t, { pose: leaving || own && !tilt ? null : typeof h.pose === 'string' ? h.pose : 'remote', fade });
}
function wrap(str, max, size) { ctx.font = `600 ${size}px 'Baloo 2', system-ui, sans-serif`; const L = []; let line = ''; for (const w of String(str).split(' ')) { const q = line ? line + ' ' + w : w; if (ctx.measureText(q).width > max && line) { L.push(line); line = w; } else line = q; } if (line) L.push(line); return L; }
export function drawIntro(g, t) {
  const { W, H } = view, h = g.howto, own = inp.touch && playHelp(g.id), col = h.color || '#ffd84a', tilt = own && (g.touch && (g.touch.tilt === 'raw' || g.touch.tilt === 'yoke') || g.id === 'plane'), pic = own && !tilt;
  const x = W * (pic ? .44 : .53), max = W * .95 - x, T = own ? .13 : .105, a = out(t / .4); ctx.save(); ctx.globalAlpha = a;
  if (pic) { const im = art[g.id], s = Math.min(H * .62, W * .34), px = W * .055, py = H * .19 + (1 - a) * 20; ctx.save(); rrect(px, py, s, s, s * .08); ctx.clip(); if (im && im.complete && im.naturalWidth) { const k = s / im.naturalHeight; ctx.drawImage(im, px + s / 2 - im.naturalWidth * k / 2, py, im.naturalWidth * k, s); } else { ctx.fillStyle = col; ctx.globalAlpha = a * .35; ctx.fillRect(px, py, s, s); ctx.globalAlpha = a; text(h.title[0], px + s / 2, py + s / 2, s * .5, '#fff'); } ctx.restore(); }
  else if (!own) text('Hold your phone like this', W * .25, H * .075, H * .036, 'rgba(214,224,255,.85)', 'center', 600);
  fit(h.title, x - (1 - a) * 30, H * (T + .02), H * T, max, col, 800, 'left');
  const lines = (own || h.lines).slice(0, 5), top = H * (own ? .27 : .235), bot = H * .8; let size = H * (own ? .06 : .041), L, tot; for (; ;) { L = lines.map(l => wrap(l, max - size * 1.7, size)); tot = L.reduce((q, l) => q + l.length * size * 1.22 + size * .72, 0); if (tot < bot - top || size < H * .024) break; size *= .95; }
  let y = top + size * .6 + Math.max(0, (bot - top - tot) * .28); L.forEach((l, i) => { const q = out((t - .12 - i * .09) / .35), dx = (1 - q) * 40; ctx.globalAlpha = q; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + size * .55 + dx, y, size * .55, 0, 7); ctx.fill(); text(i + 1, x + size * .55 + dx, y + size * .04, size * .72, ink(col), 'center', 800); l.forEach(s => { text(s, x + size * 1.6 + dx, y, size, '#eef2ff', 'left', 600); y += size * 1.22; }); y += size * .72; });
  ctx.globalAlpha = out((t - .35) / .3); const by = H * .905, s = H * (own ? .062 : .044), pu = 1 + .025 * Math.sin(t * 4.5);
  ctx.save(); if (own) { ctx.translate(x + max * .45, by); ctx.scale(pu, pu); keycap('', 'Tap to start', 0, 0, s, { fill: col, col: ink(col) }); } else { ctx.translate(x, by); ctx.scale(pu, pu); const w = keycap(aName(g), 'Start', 0, 0, s, { align: 'left', fill: col, col: ink(col), key: INK }); ctx.scale(1 / pu, 1 / pu); keycap('B', 'Menu', w + s * .9, 0, s * .8, { align: 'left', key: 'rgba(120,136,200,.45)', col: 'rgba(214,224,255,.85)' }); }
  ctx.restore(); ctx.restore();
}
