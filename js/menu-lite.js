// The light menu for slow TVs (quality.lite). Plain HTML instead of canvas and shaders, and nothing is redrawn unless something changes.
// install() wraps the normal menu, so playing on the phone alone (inp.touch) still gets the usual one.
import { open, loading, recent, shown } from './registry.js?v=43';
import { view, inp, players, sfx, tone, store, clamp, AC, pointer, setBtn, isLobby, lookLabel, nextLook } from './core.js?v=43';
import { art } from './ui.js?v=43';
import { ANY, CATS, SHORT, best } from './menu.js?v=43';

const V = '?v=43', small = id => 'assets/cards/s/' + id + '.jpg' + V, big = id => 'assets/cards/' + id + '.jpg' + V;
const css = document.createElement('style'); css.textContent = `
#ml{position:fixed;inset:0;overflow:hidden;background:#0b0e24;color:#fff;font-family:'Baloo 2',system-ui,sans-serif;-webkit-user-select:none;user-select:none}
#ml *{box-sizing:border-box}#ml div,#ml img,#ml b,#ml span{position:absolute;margin:0;white-space:nowrap}#ml .hide{display:none!important}
#ml .logo{color:#ffd84a;font-weight:800;line-height:1}
#ml .gfx,#ml .chip{background:#1a2146;color:#dbe4ff;font-weight:700;text-align:center;border-radius:99px;border:2px solid #1a2146}
#ml .chip.on{background:#fff;color:#0b0e24;border-color:#fff}#ml .h{border-color:#ffd84a}
#ml .pic{border-radius:1.2em;overflow:hidden;background:#1a2146}#ml .pic img{left:0;top:0;width:100%;height:100%;object-fit:cover}#ml .pic div{inset:0;display:flex;align-items:center;justify-content:center;font-weight:800;background:#7a4dff}
#ml .info b,#ml .info span,#ml .info div{position:static;display:block}#ml .info .cat{font-weight:800;color:#9fb0e8;letter-spacing:.06em}#ml .info .nm{font-weight:800;line-height:1.1;overflow:hidden;text-overflow:ellipsis}#ml .info .how{white-space:normal;color:#dbe4ff;font-weight:600;line-height:1.25;overflow:hidden}
#ml .info .row{display:flex;gap:.6em;align-items:center}#ml .info .row span{display:inline-block;border-radius:99px;padding:.15em .8em;background:#1a2146;font-weight:700}#ml .info .row span.a{background:#ffd84a;color:#0b0e24;font-weight:800}#ml .info .row span.best{color:#ffd84a}
#ml .track{left:0;width:0;height:0}
#ml .c{border-radius:.9em;overflow:hidden;background:#1a2146}#ml .c img{left:0;top:0;width:100%;height:100%;object-fit:cover}#ml .c span{left:0;right:0;bottom:0;background:#0b0e24;font-weight:800;text-align:center;overflow:hidden;text-overflow:ellipsis;padding:.12em .3em .3em;line-height:1.3}
#ml .c.q{background:#7a4dff}#ml .c.q b{left:0;right:0;top:4%;text-align:center;font-size:4em;font-weight:800}
#ml .c i{position:absolute;inset:0;border-radius:inherit;border:0 solid #fff;display:none}
#ml .c.on{transform:scale(1.08);z-index:1}#ml .c.on i{display:block;border-width:.3em}
#ml .arrow{background:#fff;color:#0b0e24;border-radius:50%;text-align:center;font-weight:800;z-index:2}
#ml .tip{color:#8392c4;font-weight:600}#ml .snd{color:#ffd84a;font-weight:700;text-align:center;left:0;right:0}#ml .ver{color:#5c689a;font-weight:600;font-size:13px;right:14px;bottom:6px}
body.lite #load .bg{filter:none;opacity:.25}body.lite #load .art i{display:none}body.lite #load .art{box-shadow:none}`;
document.head.appendChild(css);

const el = (tag, cls, parent, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; parent.appendChild(e); return e; };
const box = (e, x, y, w, h, font) => { Object.assign(e.style, { left: x + 'px', top: y + 'px', width: w == null ? '' : w + 'px', height: h == null ? '' : h + 'px' }); if (font) e.style.fontSize = font + 'px'; if (h != null) e.style.lineHeight = (h - 4) + 'px'; };

export function install(Menu) {
  const full = {}; for (const k of ['enter', 'update', 'press', 'draw2d', 'idle', 'resize', 'lay', 'room', 'rect', 'rects', 'items', 'pick', 'show', 'scroll']) full[k] = Menu[k];
  const gl = document.getElementById('gl');
  let root = null, L = null, items = [], cats = [], cards = [], chips = [], E = {}, sx = 0, vis = false, snd = null, fullAt = 0, edgeT = 0, hover = -2;

  const dim = () => { const { W, H } = view, u = Math.min(H / 100, W / 150), pad = 4 * u, gap = 1.8 * u, h = 17.8 * u, w = h * 1.25, top = H - 42 * u; return { u, pad, gap, h, w, top, chipY: top - 8 * u }; };
  const room = () => Math.max(0, Math.ceil(items.length / 2) * (L.w + L.gap) - L.gap + L.pad * 2 - view.W);
  const rect = i => ({ x: L.pad + (i >> 1) * (L.w + L.gap) - sx, y: L.top + (i & 1) * (L.h + L.gap), w: L.w, h: L.h });
  const inside = (r, m = 0) => inp.x > r.x - m && inp.x < r.x + r.w + m && inp.y > r.y - m && inp.y < r.y + r.h + m;

  function pictures() {             // only the cards on screen and the next page are fetched
    const step = L.w + L.gap, a = Math.floor(sx / step) - 1, b = a + Math.ceil(view.W / step) * 2 + 2;
    cards.forEach((c, i) => { const col = i >> 1; if (c.img && !c.img.src && col >= a && col <= b) c.img.src = small(items[i].id); });
  }
  function scrollTo(x) {
    x = clamp(x, 0, room()); if (x === sx && E.track.style.transform) return; sx = x; E.track.style.transform = `translate3d(${-x}px,0,0)`;
    E.prev.classList.toggle('hide', x < 1); E.next.classList.toggle('hide', x > room() - 1); pictures();
  }
  const page = d => { const step = L.w + L.gap; scrollTo((Math.round(sx / step) + d * Math.max(1, Math.floor(view.W / step) - 1)) * step); };

  function info(g) {
    const q = g.id === '?', b = best(g.id); E.cat.textContent = (g.cat || '').toUpperCase() || ' '; E.nm.textContent = g.name; E.how.textContent = g.how; E.sub.textContent = g.sub; E.best.textContent = b ? 'Best  ' + b.toLocaleString() : ''; E.best.classList.toggle('hide', !b);
    E.q.classList.toggle('hide', !q); E.hero.classList.toggle('hide', q); if (!q) E.hero.src = small(g.id); fullAt = q ? 0 : performance.now() + 450;      // the big picture only once you stay on it
  }
  function build() {
    if (root) root.remove(); const { W, H } = view; L = dim(); const u = L.u;
    root = document.createElement('div'); root.id = 'ml'; gl.after(root); gl.style.visibility = 'hidden'; vis = true;
    box(el('div', 'logo', root, 'Swing!'), L.pad, 2.6 * u, null, null, 8 * u);
    E.gfx = el('div', 'gfx', root, lookLabel()); box(E.gfx, L.pad + 30 * u, 4.2 * u, 30 * u, 5.4 * u, 2.4 * u);
    box(el('div', 'tip', root, 'or pick a game on your phone'), L.pad + 62 * u, 5 * u, null, null, 2.4 * u);
    const py = 12.5 * u, ph = Math.max(20 * u, L.chipY - py - 3 * u), pw = ph * 1.25;
    const pic = el('div', 'pic', root); box(pic, L.pad, py, pw, ph); pic.style.fontSize = 2 * u + 'px';
    E.hero = el('img', '', pic); E.q = el('div', 'hide', pic, '?'); E.q.style.fontSize = 18 * u + 'px';
    const tx = L.pad + pw + 3 * u, info_ = el('div', 'info', root); box(info_, tx, py, null, null); info_.style.width = Math.max(30 * u, W - tx - 20 * u) + 'px';      // the "scan to join" code sits in the corner
    E.cat = el('span', 'cat', info_); E.cat.style.fontSize = 2.6 * u + 'px'; E.nm = el('b', 'nm', info_); E.nm.style.fontSize = 8 * u + 'px';
    E.how = el('div', 'how', info_); Object.assign(E.how.style, { fontSize: 3.3 * u + 'px', height: 8.4 * u + 'px', margin: u + 'px 0 ' + 2 * u + 'px' });
    const row = el('div', 'row', info_); row.style.fontSize = 2.8 * u + 'px'; el('span', 'a', row, 'A  Play'); E.sub = el('span', '', row); E.best = el('span', 'best', row);
    let x = L.pad; chips = cats.map(c => { const e = el('div', 'chip', root, c.n), w = (c.n.length * 1.35 + 5) * u; box(e, x, L.chipY, w, 5.6 * u, 2.5 * u); const r = { x, y: L.chipY, w, h: 5.6 * u, i: c.i, e }; x += w + 1.2 * u; return r; });
    const over = x - L.pad * 2 + L.pad - W; if (over > 0) { const k = (W - L.pad * 2) / (x - L.pad); for (const r of chips) { r.x = L.pad + (r.x - L.pad) * k; r.w *= k; box(r.e, r.x, r.y, r.w, r.h, 2.5 * u * k); } }
    E.track = el('div', 'track', root); E.track.style.top = L.top + 'px';
    cards = items.map((g, i) => {
      const c = el('div', g.id === '?' ? 'c q' : 'c', E.track); box(c, L.pad + (i >> 1) * (L.w + L.gap), (i & 1) * (L.h + L.gap), L.w, L.h); c.style.lineHeight = ''; c.style.fontSize = 2.2 * u + 'px';
      let img = null; if (g.id === '?') el('b', '', c, '?'); else { img = el('img', '', c); img.alt = ''; img.decoding = 'async'; img.onerror = () => img.remove(); }
      el('span', '', c, g.name); el('i', '', c); return { c, img };
    });
    const ay = L.top + L.h + L.gap / 2 - 3.2 * u; E.prev = el('div', 'arrow hide', root, '‹'); box(E.prev, .6 * u, ay, 6.4 * u, 6.4 * u, 5 * u); E.next = el('div', 'arrow hide', root, '›'); box(E.next, W - 7 * u, ay, 6.4 * u, 6.4 * u, 5 * u);
    E.snd = el('div', 'snd hide', root, 'Click this screen once to turn on sound'); E.snd.style.bottom = '2px'; E.snd.style.fontSize = 2.2 * u + 'px'; snd = null;
    el('div', 'ver', root, 'v' + (window.SWING_V || '?'));
    root.addEventListener('pointerdown', e => { if (inp.mode !== 'mouse') return; inp.mx = e.clientX; inp.my = e.clientY; setBtn(e.button === 2 ? 'b' : 'a', 1); });       // the mouse clicks the canvas, which is underneath
    root.addEventListener('contextmenu', e => e.preventDefault());
    sx = 0; hover = -2; scrollTo(0); mark(Menu.focus);
  }
  function mark(i) {
    cards.forEach((c, k) => c.c.classList.toggle('on', k === i)); let on = 0; cats.forEach((c, k) => { if (i >= c.i) on = k; }); chips.forEach((r, k) => r.e.classList.toggle('on', k === on)); info(items[i]);
  }

  Object.defineProperty(Menu, 'dom', { get: () => !!root, configurable: true });
  Menu.exit = function () { if (!root) return; root.remove(); root = null; cards = []; chips = []; E = {}; gl.style.visibility = ''; };
  Menu.enter = function () {
    if (inp.touch) return full.enter.call(this);
    const G = shown(), R = recent().map(id => G.find(g => g.id === id)).filter(Boolean); let n = Math.min(3, R.length); if (n === 2) n = 1; const keep = this.cur && this.cur.id;
    const all = CATS.flatMap(c => G.filter(g => g.cat === c)).concat(G.filter(g => !CATS.includes(g.cat)));
    items = [ANY, ...R.slice(0, n), ...all]; cats = [{ n: n ? 'Recent' : 'Start', i: 0 }, ...CATS.filter(c => all.some(g => g.cat === c)).map(c => ({ n: SHORT[c] || c, i: 1 + n + all.findIndex(g => g.cat === c) }))];
    this.focus = keep ? Math.max(0, items.findIndex(g => g.id === keep)) : Math.min(1 + n, items.length - 1); this.cur = items[this.focus]; this.nav = true; this.nx = inp.x; this.ny = inp.y; this.lastKey = ''; this.chip = -1; this.gfx = false; this.edge = 0;
    build(); this.show(this.focus);
  };
  Menu.resize = function () { if (inp.touch || !root) return full.resize.call(this); build(); this.show(this.focus); };
  Menu.lay = function () { return inp.touch ? full.lay.call(this) : L || dim(); };
  Menu.room = function (l) { return inp.touch ? full.room.call(this, l) : room(); };
  Menu.rect = function (i, l) { return inp.touch ? full.rect.call(this, i, l) : rect(i); };
  Menu.rects = function () { return inp.touch ? full.rects.call(this) : items.map((_, i) => rect(i)); };
  Menu.items = function () { return inp.touch ? full.items.call(this) : items; };
  Menu.scroll = function (d) { return full.scroll.call(this, d); };
  Menu.pick = function (i, quiet) {
    if (inp.touch) return full.pick.call(this, i, quiet); if (i < 0 || i >= items.length || i === this.focus) return;
    this.focus = i; this.cur = items[i]; if (root) mark(i); if (!quiet) tone(520 + (i % 7) * 35, .05, { type: 'triangle', vol: .07 });
  };
  Menu.show = function (i, l) {
    if (inp.touch) return full.show.call(this, i, l); if (!root) return; const x = L.pad + (i >> 1) * (L.w + L.gap), m = L.w * .55;
    if (x - m < sx + L.pad * .5) scrollTo(x - m - L.pad); else if (x + L.w + m > sx + view.W) scrollTo(x + L.w + m - view.W + L.pad);
  };
  Menu.idle = function (dt, t) { if (inp.touch) return full.idle.call(this, dt, t); if (root && vis === isLobby()) { vis = !vis; root.style.visibility = vis ? '' : 'hidden'; } };
  Menu.update = function (dt, t) {
    if (inp.touch) return full.update.call(this, dt, t); if (!root) return; this.idle(dt, t);
    const jx = Math.abs(inp.jx) > .55 ? Math.sign(inp.jx) : 0, jy = !jx && Math.abs(inp.jy) > .55 ? -Math.sign(inp.jy) : 0;
    if (jx || jy) { const key = jx + ',' + jy; if (key !== this.lastKey) { this.lastKey = key; this.rep = 0; } if ((this.rep -= dt) <= 0) { this.rep = this.rep0 ? .15 : .36; this.rep0 = true; let i = this.focus + jx * 2; if (jy) i = (this.focus & ~1) + (jy > 0 ? 1 : 0); i = clamp(i, 0, items.length - 1); this.pick(i); this.show(i); this.nav = true; this.nx = inp.x; this.ny = inp.y; } } else { this.lastKey = ''; this.rep0 = false; }
    if (inp.reel) { page(Math.sign(inp.reel)); inp.reel = 0; }
    if (this.nav && !inp.picking && Math.hypot(inp.x - this.nx, inp.y - this.ny) > view.H * .06) this.nav = false;
    if (inp.picking) { this.nav = true; this.nx = inp.x; this.ny = inp.y; }          // player 1 is choosing from the list on the phone
    let chip = -1, gfx = false, edge = 0;
    if (!this.nav) {
      const zone = view.W * .07; if (inp.y > L.top - L.gap) edge = inp.x > view.W - zone && sx < room() - 1 ? 1 : inp.x < zone && sx > 1 ? -1 : 0;
      chip = chips.findIndex(r => inside(r, 6)); gfx = inside({ x: L.pad + 30 * L.u, y: 4.2 * L.u, w: 30 * L.u, h: 5.4 * L.u }, 6);
      if (!edge && inp.y > L.top - L.gap && !inside(rect(this.focus), L.w * .09)) { const c = Math.floor((inp.x + sx - L.pad + L.gap / 2) / (L.w + L.gap)), r = inp.y > L.top + L.h + L.gap / 2 ? 1 : 0, i = c * 2 + r; if (c >= 0 && i < items.length && inside(rect(i), L.gap / 2)) this.pick(i); }
    }
    if (edge !== this.edge) edgeT = .4; else if (edge && (edgeT -= dt) <= 0) { page(edge); edgeT = 1.1; }
    this.edge = edge; this.chip = chip; this.gfx = gfx; const h = gfx ? -1 : chip; if (h !== hover) { hover = h; chips.forEach((r, k) => r.e.classList.toggle('h', k === chip)); E.gfx.classList.toggle('h', gfx); }
    if (fullAt && performance.now() > fullAt) { fullAt = 0; const g = this.cur; let im = art[g.id]; if (!im || im.bad) { im = art[g.id] = new Image(); im.onerror = () => { im.bad = true; }; im.src = big(g.id); } const show = () => { if (root && this.cur === g) E.hero.src = im.src; }; if (im.complete) { if (im.naturalWidth) show(); } else im.addEventListener('load', show, { once: true }); }
  };
  Menu.press = function (k) {
    if (inp.touch) return full.press.call(this, k); if (k !== 'a' || loading() || !root) return;
    if (this.gfx) { sfx.blip(); nextLook(); return; }
    if (this.chip >= 0) { const i = chips[this.chip].i; sfx.blip(); scrollTo((i >> 1) * (L.w + L.gap) - (i ? L.w * .3 : 0)); this.pick(i, true); this.nav = true; this.nx = inp.x; this.ny = inp.y; return; }
    if (this.edge) { page(this.edge); return; }
    let g = this.cur; if (g.id === '?') { const R = recent(), G = shown(); let P = G.filter(q => !R.includes(q.id)); if (!P.length) P = G; g = P[Math.random() * P.length | 0]; }
    tone(660, .09, { type: 'triangle', vol: .16 }); tone(990, .16, { type: 'triangle', vol: .14, delay: .07 });
    if (!art[g.id] || art[g.id].bad) { const im = art[g.id] = new Image(); im.src = big(g.id); }      // for the loading and how-to pictures
    open(g.id);
  };
  Menu.draw2d = function (t) {
    if (inp.touch) return full.draw2d.call(this, t); if (!root) return;
    const off = !AC || AC.state !== 'running'; if (off !== snd) { snd = off; E.snd.classList.toggle('hide', !off); }
    for (const p of players) if (p.n && p.active && !p.picking) pointer(p.color, p); if (!this.nav && !loading() && !inp.picking) pointer(inp.mode === 'mouse' ? '#ffd84a' : inp.color, inp);
  };
}
