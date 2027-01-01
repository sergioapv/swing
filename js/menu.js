// Main menu. A living backdrop in the colours of the game you're pointing at, a big preview of it, and two rows of picture cards.
//   Point (or thumbstick, arrows, mouse wheel): the nearest card stays chosen until you're clearly on another one, and A always starts the chosen game.
//   Point near the left or right edge to scroll. On a phone alone: swipe, tap.
import { shown, open, loading, recent, meta } from './registry.js?v=43';
import { THREE, view, ctx, inp, players, sfx, text, rrect, pointer, store, clamp, lerp, AC, quality, keycap, fit, tone, lookLabel, nextLook } from './core.js?v=43';
import { art, INK } from './ui.js?v=43';
import { drawIcon, ICONS } from './icons.js?v=43';

const V = '?v=43', FONT = "'Baloo 2', system-ui, sans-serif";
export const CATS = ['Party', 'Wheels & wings', 'Workshop', 'Sports', 'Magic', 'Swords', 'Aim', 'Music'], SHORT = { 'Wheels & wings': 'Wheels' };
export const ANY = { id: '?', cat: '', name: 'Surprise me', sub: 'Let fate pick', how: 'Can’t decide? This opens a game you haven’t played in a while.', c: '#7a4dff', c2: '#ff4d8a' };
export const best = id => ({ slash: () => Math.max(store.get('slash-drive'), store.get('slash-rain'), store.get('slash-clock')), sniper: () => store.get('sniper-hunt'), dice: () => store.get('dice') && store.get('dice') + ' wins', golf: () => store.get('golf') && store.get('golf') + ' strokes', fishing: () => store.get('fishing') && store.get('fishing') + ' kg', versus: () => 0, online: () => 0 }[id] || (() => store.get(id)))();
const ease = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt), out = k => 1 - Math.pow(1 - clamp(k, 0, 1), 3);

// ---------- backdrop ----------
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .1, 10);
const smallTex = () => { const c = document.createElement('canvas'); c.width = 40; c.height = 32; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; };
const T = [smallTex(), smallTex()], U = { a: { value: T[0] }, b: { value: T[1] }, k: { value: 1 }, t: { value: 0 }, asp: { value: 1.7 } }; let flip = 1;
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: U, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `
  varying vec2 u; uniform sampler2D a, b; uniform float k, t, asp;
  vec3 bl(sampler2D s, vec2 p){ vec3 c = texture2D(s, p).rgb * .2; for (int i = 0; i < 8; i++) { float g = float(i) * .785; vec2 d = vec2(cos(g), sin(g)); c += texture2D(s, p + d * .055).rgb * .06 + texture2D(s, p + d * .12).rgb * .04; } return c; }
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main(){ vec2 p = u + .035 * vec2(sin(u.y * 5. + t * .23) + sin(u.y * 2.3 - t * .17), cos(u.x * 4. - t * .19) + sin(u.x * 2.1 + t * .13)); p = mix(vec2(.5), p, .8);
    vec3 c = mix(bl(a, p), bl(b, p), k); c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.35);
    float ray = .5 + .5 * sin((u.x * 1.4 + u.y) * 7. - t * .22) * sin((u.x - u.y * .6) * 4. + t * .15); c *= .30 + .16 * ray;
    float lo = smoothstep(.62, .1, u.y), le = smoothstep(.75, .0, u.x); c = mix(c, vec3(.014, .018, .055), .3 + .52 * lo + .26 * le * (1. - lo));
    for (int i = 0; i < 9; i++) { float f = float(i); vec2 q = vec2(fract(h(vec2(f, 1.)) + t * .004 * (1. + h(vec2(f, 3.)))), fract(h(vec2(f, 2.)) + t * .009 * (.5 + h(vec2(f, 4.))))); float r = .012 + .05 * h(vec2(f, 5.)); float d = length((u - q) * vec2(asp, 1.)); c += (vec3(.05) + c * .5) * smoothstep(r, r * .82, d) * .22; }
    gl_FragColor = vec4(c + (h(gl_FragCoord.xy) - .5) / 160., 1.);
    #include <colorspace_fragment>
  }` })); quad.frustumCulled = false; scene.add(quad);
function backdrop(g) {
  flip = 1 - flip; const t = T[flip], x = t.image.getContext('2d'), im = art[g.id]; if (im && im.complete && im.naturalWidth) x.drawImage(im, 0, 0, 40, 32); else { const q = x.createLinearGradient(0, 0, 40, 32); q.addColorStop(0, g.c); q.addColorStop(1, g.c2); x.fillStyle = q; x.fillRect(0, 0, 40, 32); } t.needsUpdate = true;
  U.a.value = U.b.value; U.b.value = t; U.k.value = 0;
}

// ---------- pictures ----------
const cache = new Map(), heroC = new Map(); let cw = 0, ch = 0;
function want(id) { if (art[id] || id === '?') return; const im = new Image(); art[id] = im; im.onload = () => { cache.delete(id); heroC.delete(id); if (Menu.cur && Menu.cur.id === id) backdrop(Menu.cur); }; im.onerror = () => { im.bad = true; }; im.src = 'assets/cards/' + id + '.jpg' + V; }
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const cover = (x, im, w, h) => { const s = Math.max(w / im.naturalWidth, h / im.naturalHeight); x.drawImage(im, (w - im.naturalWidth * s) / 2, (h - im.naturalHeight * s) / 2, im.naturalWidth * s, im.naturalHeight * s); };
function plain(x, g, w, h) {                                                    // no picture yet: its colours, some light and shapes
  let q = x.createLinearGradient(0, 0, w, h); q.addColorStop(0, g.c); q.addColorStop(1, g.c2); x.fillStyle = q; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.09)'; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(w * (.1 + i * .3), 0); x.lineTo(w * (.24 + i * .3), 0); x.lineTo(w * (i * .3 - .3), h); x.lineTo(w * (i * .3 - .44), h); x.fill(); }
  q = x.createRadialGradient(w * .3, h * .1, 0, w * .3, h * .1, w * .8); q.addColorStop(0, 'rgba(255,255,255,.34)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, w, h);
}
function cardPic(g) {
  const k = view.HD || 1, key = g.id; let c = cache.get(key); if (c) return c; const w = cw * k, h = ch * k, im = art[g.id]; c = canvas(w, h); const x = c.getContext('2d'); x.beginPath(); x.roundRect ? x.roundRect(0, 0, w, h, h * .12) : x.rect(0, 0, w, h); x.clip();
  if (im && im.complete && im.naturalWidth) { cover(x, im, w, h); c.pic = true; } else plain(x, g, w, h);
  let q = x.createLinearGradient(0, h * .42, 0, h); q.addColorStop(0, 'rgba(8,10,28,0)'); q.addColorStop(.55, 'rgba(8,10,28,.62)'); q.addColorStop(1, 'rgba(8,10,28,.9)'); x.fillStyle = q; x.fillRect(0, h * .42, w, h * .58);
  x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; let s = h * .148; x.font = `800 ${s}px ${FONT}`; const m = x.measureText(g.name).width; if (m > w * .88) s *= w * .88 / m; x.font = `800 ${s}px ${FONT}`; x.fillText(g.name, w * .06, h * .75); x.font = `600 ${h * .115}px ${FONT}`; x.fillStyle = 'rgba(214,224,255,.92)'; x.fillText(g.sub, w * .06, h * .895);
  x.strokeStyle = 'rgba(255,255,255,.2)'; x.lineWidth = Math.max(2, h * .012); x.beginPath(); x.roundRect ? x.roundRect(0, 0, w, h, h * .12) : x.rect(0, 0, w, h); x.stroke(); cache.set(key, c); return c;
}
function heroPic(g) {
  let c = heroC.get(g.id); if (c) return c; const im = art[g.id]; if (!im || !im.complete || !im.naturalWidth) return null; c = canvas(800, 512); const x = c.getContext('2d'); cover(x, im, 800, 512); x.globalCompositeOperation = 'destination-in'; let q = x.createLinearGradient(0, 0, 800, 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(.38, '#000'); q.addColorStop(.86, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(0, 0, 800, 512); q = x.createLinearGradient(0, 0, 0, 512); q.addColorStop(0, 'rgba(0,0,0,.75)'); q.addColorStop(.12, '#000'); q.addColorStop(.62, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(0, 0, 800, 512);
  if (heroC.size > 6) heroC.delete(heroC.keys().next().value); heroC.set(g.id, c); return c;
}
function wrap(str, max, font) { ctx.font = font; const L = []; let l = ''; for (const w of str.split(' ')) { const q = l ? l + ' ' + w : w; if (ctx.measureText(q).width > max && l) { L.push(l); l = w; } else l = q; } L.push(l); return L; }

let items = [], cats = [];
export const Menu = {
  id: 'menu', scene, camera, keep: true, emblem: (g, x, w, h) => plain(x, g, w, h), focus: 0, x: 0, v: 0, aim: null, t: 0, th: 0, sc: [],
  enter() {
    const G = shown(), R = recent().map(meta).filter(g => G.includes(g)); let n = Math.min(3, R.length); if (n === 2) n = 1; const keep = this.cur && this.cur.id; const all = CATS.flatMap(c => G.filter(g => g.cat === c)).concat(G.filter(g => !CATS.includes(g.cat)));
    items = [ANY, ...R.slice(0, n), ...all]; cats = [{ n: n ? 'Recent' : 'Start', i: 0 }, ...CATS.filter(c => all.some(g => g.cat === c)).map(c => ({ n: SHORT[c] || c, c, i: 1 + n + all.findIndex(g => g.cat === c) }))]; this.sc = items.map(() => 1); this.t = 0; this.v = 0; this.aim = 0; this.x = 0; this.nav = true; this.nx = inp.x; this.ny = inp.y; this.busyK = 0; this.lastKey = '';
    items.forEach(g => { if (!art[g.id] || art[g.id].bad) { delete art[g.id]; } }); this.pick(keep ? Math.max(0, items.findIndex(g => g.id === keep)) : Math.min(1 + n, items.length - 1), true);
  },
  resize() { cache.clear(); heroC.clear(); U.asp.value = view.W / view.H; },
  lay() {
    const { W, H } = view; if (inp.touch) { const top = H * .165, gap = H * .03, h = (H * .955 - top - gap) / 2; return { top, gap, h, w: h * 1.22, pad: Math.max(16, W * .035), chipY: H * .085, chipH: H * .105, chipS: H * .042 }; }
    const top = H * .545, gap = H * .022, h = (H * .955 - top - gap) / 2; return { top, gap, h, w: h * 1.25, pad: W * .04, chipY: H * .483, chipH: H * .062, chipS: H * .031 };
  },
  room(L) { const c = Math.ceil(items.length / 2); return Math.max(0, c * (L.w + L.gap) - L.gap + L.pad * 2 - view.W); },
  rect(i, L) { return { x: L.pad + (i >> 1) * (L.w + L.gap) - this.x, y: L.top + (i & 1) * (L.h + L.gap), w: L.w, h: L.h }; },
  rects() { const L = this.lay(); return items.map((_, i) => this.rect(i, L)); },                 // (used by tests)
  items: () => items,
  pick(i, quiet) { if (i < 0 || i >= items.length || i === this.focus && this.cur === items[i]) return; this.prev = this.cur; this.focus = i; this.cur = items[i]; this.th = 0; backdrop(this.cur); if (!quiet) tone(520 + (i % 7) * 35, .05, { type: 'triangle', vol: .07 }); },
  show(i, L) { const c = L.pad + (i >> 1) * (L.w + L.gap), W = view.W, m = L.w * .55, x = this.aim == null ? this.x : this.aim; this.aim = clamp(c - m < x + L.pad * .5 ? c - m - L.pad : c + L.w + m > x + W ? c + L.w + m - W + L.pad : x, 0, this.room(L)); },
  scroll(d) { this.aim = null; this.x += d; this.dragV = lerp(this.dragV || 0, d * 60, .5); this.dragT = .05; this.v = 0; },     // a finger dragging (touch.js)
  gfxRect() { const { H } = view, s = H * (inp.touch ? .017 : .022); ctx.font = `700 ${s}px ${FONT}`; return { x: this.lay().pad + (inp.touch ? 0 : H * .25), y: H * (inp.touch ? .145 : .072) - s, w: ctx.measureText(lookLabel()).width + s * 1.5, h: s * 2, s }; },     // the graphics switch
  chips(L) { const { W, H } = view; ctx.font = `700 ${L.chipS}px ${FONT}`; const g = L.chipS * .5; let ws = cats.map(c => ctx.measureText(c.n).width + L.chipS * 1.7), sum = ws.reduce((a, b) => a + b + g, -g); let x = inp.touch ? W - L.pad - sum : L.pad; const min = inp.touch ? L.pad + H * .42 : 0; if (x < min) { const k = (W - L.pad - min) / sum; ws = ws.map(w => w * k); x = min; } return cats.map((c, i) => { const r = { x, y: L.chipY - L.chipH / 2, w: ws[i], h: L.chipH, i: c.i }; x += ws[i] + g; return r; }); },
  idle(dt, t) { this.t += dt; this.th += dt; this.anim(dt); },
  anim(dt) { U.t.value += dt; U.k.value = Math.min(1, U.k.value + dt * 2.6); },
  update(dt) {
    const L = this.lay(), { W, H } = view, room = this.room(L); this.t += dt; this.th += dt; this.anim(dt); if (L.w !== cw || L.h !== ch) { cw = L.w; ch = L.h; cache.clear(); }
    // thumbstick, or arrow keys
    const jx = Math.abs(inp.jx) > .55 ? Math.sign(inp.jx) : 0, jy = !jx && Math.abs(inp.jy) > .55 ? -Math.sign(inp.jy) : 0; if (!inp.touch && (jx || jy)) { const key = jx + ',' + jy; if (key !== this.lastKey) { this.lastKey = key; this.rep = 0; } if ((this.rep -= dt) <= 0) { this.rep = this.rep0 ? .13 : .36; this.rep0 = true; let i = this.focus + jx * 2; if (jy) i = (this.focus & ~1) + (jy > 0 ? 1 : 0); i = clamp(i, 0, items.length - 1); this.pick(i); this.show(i, L); this.nav = true; this.nx = inp.x; this.ny = inp.y; } } else { this.lastKey = ''; this.rep0 = false; }
    if (inp.reel && !inp.touch) { this.aim = clamp((this.aim == null ? this.x : this.aim) + inp.reel * 90, 0, room); } inp.reel = 0;
    if (this.nav && !inp.touch && Math.hypot(inp.x - this.nx, inp.y - this.ny) > H * .06) this.nav = false;
    if (inp.picking) { this.nav = true; this.nx = inp.x; this.ny = inp.y; }
    // edges
    let edge = 0; const zone = W * .085; if (!inp.touch && !this.nav && inp.y > L.top - L.gap) { if (inp.x > W - zone) edge = (inp.x - W + zone) / zone; else if (inp.x < zone) edge = -(zone - inp.x) / zone; } if (edge > 0 && this.x >= room - 1 || edge < 0 && this.x <= 1) edge = 0; this.edge = edge;
    if (inp.touch) { if (this.dragT > 0) { this.dragT -= dt; if (this.dragT <= 0) { this.v = this.dragV; this.dragV = 0; } } else if (this.aim == null) { this.x += this.v * dt; this.v *= Math.exp(-2.6 * dt); if (this.x < 0 || this.x > room) { this.v *= Math.exp(-12 * dt); this.x = ease(this.x, clamp(this.x, 0, room), 12, dt); } } }
    else { this.v = ease(this.v, Math.sign(edge) * (edge * edge) * W * .95 + edge * W * .18, edge ? 5 : 8, dt); if (edge) this.aim = null; if (Math.abs(this.v) > 2) this.x = clamp(this.x + this.v * dt, 0, room); }
    if (this.aim != null) { this.x = ease(this.x, this.aim, 9, dt); if (Math.abs(this.x - this.aim) < .4 && inp.touch) this.aim = null; }
    if (!inp.touch) this.x = clamp(this.x, 0, room);
    // what's under the pointer. The chosen card gives way only when you're well inside another one
    this.chip = -1; const inside = (r, m) => inp.x > r.x - m && inp.x < r.x + r.w + m && inp.y > r.y - m && inp.y < r.y + r.h + m; if (!this.nav || inp.touch) {
      this.chip = this.chips(L).findIndex(r => inside(r, L.chipH * .12)); if (Math.abs(this.v) < W * .22 && (this.aim == null || Math.abs(this.x - this.aim) < 8) && inp.y > L.top - L.gap && !inside(this.rect(this.focus, L), L.w * .09)) { const c = Math.floor((inp.x + this.x - L.pad + L.gap / 2) / (L.w + L.gap)), r = inp.y > L.top + L.h + L.gap / 2 ? 1 : 0, i = c * 2 + r; if (c >= 0 && i < items.length && inside(this.rect(i, L), inp.touch ? 0 : L.gap / 2)) this.pick(i); } }
    { const r = this.gfxRect(); this.gfx = inp.x > r.x && inp.x < r.x + r.w && inp.y > r.y - r.h * .3 && inp.y < r.y + r.h * 1.3; }
    this.sc = this.sc.map((s, i) => ease(s, i === this.focus && !inp.touch ? 1.09 : 1, 16, dt)); this.busyK = loading() ? Math.min(1, this.busyK + dt * 6) : 0;
    if (this.th > .7 && this.pre !== this.cur.id && this.cur.file) { this.pre = this.cur.id; const l = document.createElement('link'); l.rel = 'modulepreload'; l.href = 'js/' + this.cur.file + V; document.head.appendChild(l); }     // fetched ahead (not run), so it opens faster
  },
  press(k) {
    if (k !== 'a' || loading()) return; const L = this.lay(); if (this.gfx) { sfx.blip(); nextLook(); return; } if (this.chip >= 0) { const i = cats[this.chip].i; sfx.blip(); this.aim = clamp((i >> 1) * (L.w + L.gap) - (i ? L.w * .3 : 0), 0, this.room(L)); if (!inp.touch) { this.pick(i, true); this.nav = true; this.nx = inp.x; this.ny = inp.y; } return; }
    if (this.edge) { this.aim = clamp(this.x + Math.sign(this.edge) * view.W * .7, 0, this.room(L)); return; }
    if (inp.touch) { const r = this.rect(this.focus, L); if (!(inp.x > r.x && inp.x < r.x + r.w && inp.y > r.y && inp.y < r.y + r.h)) return; }
    let g = this.cur; if (g.id === '?') { const R = recent(), G = shown(); let P = G.filter(q => !R.includes(q.id)); if (!P.length) P = G; g = P[Math.random() * P.length | 0]; } tone(660, .09, { type: 'triangle', vol: .16 }); tone(990, .16, { type: 'triangle', vol: .14, delay: .07 }); open(g.id);
  },
  draw2d(t) {
    const { W, H } = view, L = this.lay(), a0 = out(this.t / .45); if (!this.cur) return; if (L.w !== cw || L.h !== ch) { cw = L.w; ch = L.h; cache.clear(); } let made = 0;
    if (!inp.touch) {
      const g = this.cur, k = out(this.th / .5), pw = Math.min(W * .62, H * .92), ph = pw * .64, px = W * .945 - pw;
      for (const [q, a, dx] of [[this.prev, (1 - k) * .9, -(k) * W * .02], [g, k, (1 - k) * W * .035]]) { if (!q || a <= .01) continue; want(q.id); const c = heroPic(q); ctx.globalAlpha = a * a0; if (c) ctx.drawImage(c, px + dx, 0, pw, ph); else if (q.id === '?' || ICONS.includes(q.id)) { ctx.save(); ctx.translate(px + pw * .55 + dx, H * .27); emblem(q, 0, 0, H * .17, this.t); ctx.restore(); } ctx.globalAlpha = 1; }
      logo(L.pad, H * .072, H * .074);
      const x = L.pad, m = W * .44; ctx.save(); ctx.globalAlpha = k * a0; const dx = (1 - k) * -W * .012; if (g.cat) text(g.cat.toUpperCase(), x + dx, H * .152, H * .026, g.c === '#5a6a7a' ? '#b8c6d8' : light(g.c), 'left', 800);
      const s = fit(g.name, x + dx, H * .216, H * .112, m, '#fff', 800, 'left'), f = H * .036; let y = H * .296; for (const l of wrap(g.how, m, `600 ${f}px ${FONT}`).slice(0, 2)) { text(l, x + dx, y, f, '#dbe4ff', 'left', 600); y += f * 1.24; }
      y = H * .396; let bx = x + dx; bx += keycap('A', 'Play', bx, y, H * .036, { align: 'left', fill: '#ffd84a', col: INK, key: INK }) + H * .03; bx += chip(g.sub, bx, y, H * .029) + H * .018; const b = best(g.id); if (b) chip('Best  ' + b.toLocaleString(), bx, y, H * .029, '#ffd84a'); ctx.restore();
    } else logo(L.pad, H * .087, H * .1);
    { const r = this.gfxRect(); chip(lookLabel(), r.x, r.y + r.s, r.s, this.gfx && !inp.touch ? '#ffd84a' : '#dbe4ff'); }
    const CH = this.chips(L); let on = 0; cats.forEach((c, i) => { if (inp.touch ? this.x + (this.room(L) ? this.x / this.room(L) : 0) * W * .8 + L.w * .3 >= (c.i >> 1) * (L.w + L.gap) : this.focus >= c.i) on = i; }); CH.forEach((r, i) => { const h = i === this.chip && !inp.touch; ctx.fillStyle = i === on ? '#fff' : h ? 'rgba(255,255,255,.34)' : 'rgba(20,26,62,.62)'; rrect(r.x, r.y, r.w, r.h, r.h / 2); ctx.fill(); fit(cats[i].n, r.x + r.w / 2, r.y + r.h * .52, L.chipS, r.w * .84, i === on ? INK : '#dbe4ff', 700); });
    const drawCard = i => {
      const r = this.rect(i, L), g = items[i]; if (r.x > W + 20 || r.x + r.w < -20) return; want(g.id); let c = cache.get(g.id); if (!c && made < 5) { made++; c = cardPic(g); } const e = out((this.t - (r.x / W) * .28 - (i & 1) * .05) / .42), s = this.sc[i] * (i === this.focus && loading() ? 1 + .05 * this.busyK : 1); if (e <= 0) return;
      ctx.save(); ctx.globalAlpha = e; ctx.translate(r.x + r.w / 2, r.y + r.h / 2 + (1 - e) * H * .09); ctx.scale(s, s); const f = !inp.touch && i === this.focus; ctx.translate(-r.w / 2, -r.h / 2);
      if (f) { ctx.fillStyle = 'rgba(4,6,20,.5)'; rrect(-r.h * .05, r.h * .05, r.w * 1.03, r.h * 1.06, r.h * .16); ctx.fill(); } if (!c) { ctx.fillStyle = g.c2; rrect(0, 0, r.w, r.h, r.h * .12); ctx.fill(); } else ctx.drawImage(c, 0, 0, r.w, r.h); if (!c || !c.pic) emblem(g, r.w * .5, r.h * .4, r.h * .3, this.t); if (f) { ctx.strokeStyle = '#fff'; ctx.lineWidth = H * .0075; const o = H * .006; rrect(-o, -o, r.w + 2 * o, r.h + 2 * o, r.h * .14); ctx.stroke(); } ctx.restore();
    }; for (let i = 0; i < items.length; i++) if (i !== this.focus) drawCard(i); drawCard(this.focus);
    const room = this.room(L); if (room > 1 && !inp.touch) for (const s of [-1, 1]) { const can = s > 0 ? this.x < room - 2 : this.x > 2; if (!can) continue; const act = this.edge && Math.sign(this.edge) === s ? 1 : 0, x = s > 0 ? W - H * .045 : H * .045, y = L.top + L.h + L.gap / 2, r = H * (.034 + act * .01); ctx.fillStyle = act ? '#ffd84a' : 'rgba(11,14,36,.72)'; ctx.beginPath(); ctx.arc(x + Math.sin(t * 5) * act * 4, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = act ? INK : '#fff'; ctx.lineWidth = r * .2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); const q = x + Math.sin(t * 5) * act * 4; ctx.moveTo(q - s * r * .2, y - r * .42); ctx.lineTo(q + s * r * .24, y); ctx.lineTo(q - s * r * .2, y + r * .42); ctx.stroke(); }
    if (inp.touch) return;
    if (!AC || AC.state !== 'running') text('Click this screen once to turn on sound', W / 2, H * .982, H * .024, '#ffd84a', 'center', 700, 4);
    for (const p of players) if (p.n && p.active && !p.picking) pointer(p.color, p); if (!this.nav && !loading() && !inp.picking) pointer(inp.mode === 'mouse' ? '#ffd84a' : inp.color, inp);
  }
};
const light = c => { const n = parseInt(c.slice(1), 16), f = v => Math.round(v + (255 - v) * .45); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };
function chip(s, x, y, size, col = '#dbe4ff') { ctx.font = `700 ${size}px ${FONT}`; const w = ctx.measureText(s).width + size * 1.5; ctx.fillStyle = 'rgba(20,26,62,.66)'; rrect(x, y - size, w, size * 2, size); ctx.fill(); text(s, x + w / 2, y + size * .06, size, col, 'center', 700); return w; }
function emblem(g, x, y, s, t) {
  if (ICONS.includes(g.id)) return drawIcon(g.id, x, y, s, t); ctx.save(); ctx.translate(x, y); if (g.id === '?') { ctx.rotate(Math.sin(t * 1.7) * .16); ctx.fillStyle = '#fff'; rrect(-s * .8, -s * .8, s * 1.6, s * 1.6, s * .36); ctx.fill(); text('?', 0, s * .06, s * 1.35, '#7a4dff', 'center', 800); } else { ctx.globalAlpha *= .9; text(g.name[0], 0, 0, s * 1.5, '#fff', 'center', 800); } ctx.restore();
}
function logo(x, y, s) { ctx.save(); ctx.translate(x, y); ctx.rotate(-.035); text('Swing!', 0, s * .07, s, 'rgba(8,10,28,.55)', 'left', 800); text('Swing!', 0, 0, s, '#ffd84a', 'left', 800); ctx.restore(); }
