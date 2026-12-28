// HUD pieces shared by the fighting games: health bars with a trailing "damage" part, name cards, hurt flash, results with a count-up.
import { view, ctx, text, rrect, clamp, lerp, pointer, inp } from './core.js?v=38';
const e3 = k => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
export class Bar {                                           // k: health 0..1. The pale part shows what was just lost.
  constructor() { this.v = 1; this.lag = 1; this.hold = 0; this.j = 0; }
  reset(v = 1) { this.v = this.lag = v; this.j = 0; }
  update(dt, v) { if (v < this.v - .001) { this.hold = .45; this.j = 1; } this.v = v; this.hold -= dt; if (this.hold < 0) this.lag = Math.max(v, this.lag - dt * .7); if (v > this.lag) this.lag = v; this.j = Math.max(0, this.j - dt * 4); }
  draw(x, y, w, h, name, col, right, { pips = 0, sub = '' } = {}) {
    const o = Math.sin(this.j * 30) * this.j * h * .3, X = k => right ? x + w * (1 - k) : x; y += o;
    text(name, right ? x + w : x, y - h * .95, h * 1.25, '#fff', right ? 'right' : 'left', 800, h * .28); if (sub) text(sub, right ? x : x + w, y - h * .85, h * .85, col, right ? 'left' : 'right', 700, h * .22);
    ctx.fillStyle = 'rgba(8,8,24,.78)'; rrect(x - 4, y - 4, w + 8, h + 8, h * .5 + 4); ctx.fill();
    ctx.save(); rrect(x, y, w, h, h * .5); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#ffe9c0'; ctx.fillRect(X(this.lag), y, w * this.lag, h); ctx.fillStyle = col; ctx.fillRect(X(this.v), y, w * this.v, h); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(X(this.v), y, w * this.v, h * .38);
    if (pips) { ctx.fillStyle = 'rgba(8,8,24,.8)'; for (let i = 1; i < pips; i++) ctx.fillRect(x + w * i / pips - 2, y, 4, h); } ctx.restore();
  }
}
let vig = null, vk = '';
export function hurt(k, col = '255,30,40', x = 0, w = view.W) {             // red edges when you're hit
  if (k <= 0) return; const H = view.H, key = w + 'x' + H + col; if (key !== vk) { vk = key; const c = document.createElement('canvas'); c.width = 128; c.height = 72; const g = c.getContext('2d'), r = g.createRadialGradient(64, 36, 18, 64, 36, 74); r.addColorStop(0, `rgba(${col},0)`); r.addColorStop(.6, `rgba(${col},.35)`); r.addColorStop(1, `rgba(${col},.95)`); g.fillStyle = r; g.fillRect(0, 0, 128, 72); vig = c; }
  ctx.globalAlpha = clamp(k, 0, 1); ctx.drawImage(vig, x, 0, w, H); ctx.globalAlpha = 1;
}
// a slanted name plate that slides in. k 0..1 in, out 0..1
export function plate(name, sub, col, k, out = 0, y = .7, right = false) {
  const { W, H } = view, a = e3(k) * (1 - e3(out)), w = Math.min(W * .62, H * 1.05), h = H * .17, x = right ? W - w * a : -w + w * a, s = right ? -1 : 1; if (a <= .01) return;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, H * y); ctx.beginPath(); const c = h * .35; right ? (ctx.moveTo(c, 0), ctx.lineTo(w, 0), ctx.lineTo(w, h), ctx.lineTo(0, h)) : (ctx.moveTo(0, 0), ctx.lineTo(w, 0), ctx.lineTo(w - c, h), ctx.lineTo(0, h)); ctx.closePath(); ctx.fillStyle = 'rgba(10,10,28,.88)'; ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); right ? (ctx.moveTo(0, h), ctx.lineTo(w, h), ctx.lineTo(w, h + 6), ctx.lineTo(-6 * .35, h + 6)) : (ctx.moveTo(0, h), ctx.lineTo(w - c, h), ctx.lineTo(w - c - 3, h + 6), ctx.lineTo(0, h + 6)); ctx.fill();
  const tx = right ? w - H * .05 : H * .05, al = right ? 'right' : 'left'; text(name, tx, h * .4, H * .078, '#fff', al, 800, 0); text(sub, tx, h * .78, H * .036, col, al, 700, 0); ctx.restore();
}
export function big(s, k, col = '#ffd84a', y = .42, size = .2) {            // a word that slams in; k = seconds since it appeared
  const q = clamp(k / .16, 0, 1), sc = 1 + (1 - e3(q)) * 1.6; ctx.globalAlpha = q; text(s, view.W / 2, view.H * y, view.H * size * sc, col, 'center', 800, view.H * .018); ctx.globalAlpha = 1;
}
export function pill(s, y, col = '#fff', size = .036, x = view.W / 2, bg = 'rgba(10,10,28,.72)') {
  const H = view.H; ctx.font = `800 ${H * size}px 'Baloo 2', system-ui, sans-serif`; const w = ctx.measureText(s).width + H * size * 1.6, h = H * size * 1.75; ctx.fillStyle = bg; rrect(x - w / 2, H * y - h / 2, w, h, h / 2); ctx.fill(); text(s, x, H * y + H * size * .04, H * size, col, 'center', 800);
}
// opponents to choose from. items: [{ name, sub, col, locked, best, done }] → index under the pointer, or -1
export function roster(items, y = .74) {
  const { W, H } = view, n = items.length, g = H * .018, w = Math.min((W * .94 - g * (n - 1)) / n, H * .34), h = H * .19, x0 = (W - (w * n + g * (n - 1))) / 2; return items.map((q, i) => ({ ...q, x: x0 + i * (w + g), y: H * y, w, h }));
}
export const over = (cs, p = inp) => cs.findIndex(c => p.x > c.x - 6 && p.x < c.x + c.w + 6 && p.y > c.y - view.H * .06 && p.y < c.y + c.h + view.H * .04);
export function drawRoster(cs, sel, t) {
  const H = view.H; cs.forEach((c, i) => {
    const on = i === sel, y = c.y - (on ? H * .015 : 0); ctx.globalAlpha = c.locked ? .62 : 1; ctx.fillStyle = on ? c.col : 'rgba(10,10,28,.82)'; rrect(c.x, y, c.w, c.h, H * .022); ctx.fill(); ctx.lineWidth = on ? 5 : 3; ctx.strokeStyle = on ? '#fff' : c.col; ctx.stroke();
    let s = c.w * .15; ctx.font = `800 ${s}px 'Baloo 2', system-ui`; const mw = ctx.measureText(c.name).width; if (mw > c.w * .88) s *= c.w * .88 / mw; text(c.name, c.x + c.w / 2, y + c.h * .3, s, '#fff'); text(c.locked ? 'Beat ' + items(cs, i) + ' first' : c.sub, c.x + c.w / 2, y + c.h * .57, Math.max(H * .025, c.w * .072), on ? '#fff' : 'rgba(255,255,255,.8)', 'center', 600);
    if (!c.locked) text(c.done ? '★'.repeat(c.done) + '☆'.repeat(Math.max(0, 3 - c.done)) : 'New', c.x + c.w / 2, y + c.h * .82, H * .032, c.done ? '#ffd84a' : on ? '#fff' : c.col, 'center', 800); ctx.globalAlpha = 1;
  });
}
const items = (cs, i) => cs[i - 1].name.split(' ')[0];
// result panel: a dark card with stars and lines that count up. k = seconds since it opened
export function verdict(title, stars, rows, best, col, k, foot = 'A · continue      B · back') {
  const { W, H } = view, a = e3(k * 2.2), w = Math.min(W * .74, H * 1.15), h = H * .7, x = (W - w) / 2, y = (H - h) / 2 + (1 - a) * H * .2; ctx.globalAlpha = a; ctx.fillStyle = 'rgba(6,6,20,.55)'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(16,16,42,.94)'; rrect(x, y, w, h, H * .035); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = col; ctx.stroke();
  text(title, W / 2, y + h * .14, H * .09, col, 'center', 800, 0);
  if (stars != null) for (let i = 0; i < 3; i++) { const q = clamp((k - .5 - i * .28) / .25, 0, 1), on = i < stars, s = H * .1 * (on ? 1 + (1 - e3(q)) * 1.4 : 1); ctx.globalAlpha = a * (on ? Math.max(.18, q) : .18); text('★', W / 2 + (i - 1) * H * .125, y + h * .315, s, on && q > 0 ? '#ffd84a' : '#8088b0'); } ctx.globalAlpha = a;
  rows.forEach(([l, v], i) => { const q = e3((k - .9 - i * .15) / .6), yy = y + h * (stars != null ? .47 : .34) + i * h * .095; text(l, x + w * .12, yy, H * .038, '#aab4dc', 'left', 600); text(typeof v === 'number' ? Math.round(v * q).toLocaleString() : v, x + w * .88, yy, H * .046, '#fff', 'right', 800); });
  if (best && k > 1.5) { ctx.save(); ctx.translate(x + w * .87, y + h * .1); ctx.rotate(.14); ctx.globalAlpha = clamp((k - 1.5) * 5, 0, 1); ctx.fillStyle = '#2fc46a'; rrect(-H * .1, -H * .032, H * .2, H * .064, H * .03); ctx.fill(); text('New best!', 0, H * .002, H * .036, '#fff'); ctx.restore(); }
  ctx.globalAlpha = a * (.7 + .3 * Math.sin(k * 4)); text(foot, W / 2, y + h * .92, H * .036, '#fff', 'center', 700); ctx.globalAlpha = 1;
}
export { e3 };
