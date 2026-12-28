// LIGHT MODE only: an even frame rate on an old TV, and a HUD that costs less. Imports nothing; core.js wires it in.

// ---------- frame pacing ----------
// res: 1 = 960x540 worth of 3D pixels. A game starts at level 1 (or where this TV ended up last time) and steps down fast, up slowly.
export const LEVELS = [{ res: 4 / 3, fps: 60 }, { res: 1, fps: 60 }, { res: 1, fps: 30 }, { res: 2 / 3, fps: 30 }, { res: 2 / 3, fps: 30, deco: true }, { res: 2 / 3, fps: 20, deco: true }];
const KEY = 'swing-pace';
export function pacer(change) {
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) {}
  saved.g = saved.g || {};
  const P = { lvl: 1, id: '', n: 0, sum: 0, work: 0, iv: [], skip: 10, calm: 0, noUp: false, trial: 0 };
  const fresh = skip => { P.n = P.sum = P.work = 0; P.iv.length = 0; P.skip = skip; };
  const set = l => {
    P.lvl = l; P.calm = 0; fresh(6);
    if (P.id !== 'menu') { saved.g[P.id] = l; saved.tv = l; try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (_) {} }
    change(LEVELS[l]);
  };
  return {
    get level() { return LEVELS[P.lvl]; },
    get index() { return P.lvl; },
    start(id) { P.id = id; P.lvl = LEVELS[saved.g[id]] ? saved.g[id] : Math.min(2, LEVELS[saved.tv] ? saved.tv : 1); P.calm = P.trial = 0; P.noUp = false; fresh(10); return LEVELS[P.lvl]; },
    due(now, last) { const f = LEVELS[P.lvl].fps; return f >= 60 || now - last >= 1000 / f - 6; },      // whole display frames are skipped
    pause() { fresh(8); },
    sample(ms, work) {                  // ms: since the last frame we drew · work: JavaScript time of that frame
      if (ms > 250) return; if (P.skip > 0) { P.skip--; return; }
      P.iv.push(ms); P.sum += ms; P.work += work; P.n++;
      if (P.n < 10 || P.sum < 500) return;
      const f = LEVELS[P.lvl].fps, T = 1000 / f, b = P.iv.slice().sort((x, y) => x - y), med = b[b.length >> 1], late = b.filter(x => x > T * 1.5).length / b.length;
      const slow = med > T * (f === 60 ? 1.28 : 1.15) || late > .25, w = P.work / P.n, sec = P.sum / 1000; fresh(0);
      if (slow) {
        P.calm = 0; if (P.trial > 0) { P.noUp = true; P.trial = 0; }
        if (P.lvl < LEVELS.length - 1) set(P.lvl + 1);
      } else {
        if (P.trial > 0) P.trial -= sec; P.calm += sec;
        if (P.lvl > 0 && !P.noUp && P.calm > 8 && w < 1000 / LEVELS[P.lvl - 1].fps * .3) { P.trial = 4; set(P.lvl - 1); }
      }
    }
  };
}

// ---------- decorations ----------
// What may disappear when even 640x360 is too much: anything marked userData.deco and, in scenery games, big crowds of instances that never moved.
const SCENERY = /^(racer|kart|golf|fishing|plane|snow|drone|paper|football|keeper|boxing|duel|archery|pingpong|wizard)$/;
let hidden = [];
export function deco(scene, id, hide) {
  for (const o of hidden) o.visible = true; hidden = [];
  if (!hide || !scene) return;
  scene.traverse(o => { if (o.visible && (o.userData.deco || (o.isInstancedMesh && SCENERY.test(id) && o.count >= 40 && o.instanceMatrix.usage === 35044 && o.instanceMatrix.version <= 1))) { o.visible = false; hidden.push(o); } });
}

// ---------- pointer ----------
// The round pointer is a small element of its own, moved every frame, so the big HUD canvas needn't be redrawn for it.
export function cursors() {
  const list = [];
  return {
    begin() { for (const c of list) if (c) c.used = false; },
    add(p, color, r) {
      let c = list[p.n];
      if (!c) { const el = document.createElement('canvas'); el.style.cssText = 'position:fixed;left:0;top:0;right:auto;bottom:auto;pointer-events:none;z-index:1;will-change:transform;display:none'; document.body.appendChild(el); c = list[p.n] = { el }; }
      c.used = true; c.p = p; const key = color + r;
      if (c.key === key) return;
      c.key = key; const S = c.S = Math.ceil(r * 4.2), g = c.el.getContext('2d'), m = S / 2; c.el.width = c.el.height = S; c.el.style.width = c.el.style.height = S + 'px';
      const sh = g.createRadialGradient(m, m, r * .3, m, m, r * 2); sh.addColorStop(0, 'rgba(8,10,28,.5)'); sh.addColorStop(1, 'rgba(8,10,28,0)'); g.fillStyle = sh; g.beginPath(); g.arc(m, m, r * 2, 0, 7); g.fill();
      g.lineWidth = r * .26; g.strokeStyle = '#fff'; g.beginPath(); g.arc(m, m, r, 0, 7); g.stroke(); g.fillStyle = color; g.beginPath(); g.arc(m, m, r * .52, 0, 7); g.fill();
    },
    move() {
      for (const c of list) {
        if (!c) continue; const d = c.used ? '' : 'none'; if (c.d !== d) c.el.style.display = c.d = d;
        if (c.used) { const t = 'translate3d(' + (c.p.x - c.S / 2).toFixed(1) + 'px,' + (c.p.y - c.S / 2).toFixed(1) + 'px,0)'; if (c.t !== t) c.el.style.transform = c.t = t; }
      }
    },
    hide() { for (const c of list) if (c) c.used = false; this.move(); }
  };
}

// ---------- outlined words ----------
// Text with a stroke is slow to draw. A string that is drawn a third time unchanged is kept as a small bitmap.
export function textCache(ctx) {
  const map = new Map(); let px = 0;
  const clear = () => { map.clear(); px = 0; };
  try { document.fonts.addEventListener('loadingdone', clear); } catch (_) {}
  return (s, x, y, size, color, align, weight, stroke, strokeColor, k) => {
    if (typeof color !== 'string' || typeof strokeColor !== 'string' || size > 160) return false;
    const key = s + '|' + size + '|' + color + '|' + align + '|' + weight + '|' + stroke + '|' + strokeColor + '|' + k;
    let e = map.get(key);
    if (!e) { if (map.size > 300 || px > 3e6) clear(); map.set(key, { n: 1 }); return false; }
    if (!e.c) {
      if (++e.n < 3) return false;
      const tw = ctx.measureText(s).width, w = Math.ceil(tw + stroke + size * .4), h = Math.ceil(size * 1.6 + stroke), c = document.createElement('canvas');
      c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); px += c.width * c.height;
      const g = c.getContext('2d'); g.scale(k, k); g.font = ctx.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = stroke; g.strokeStyle = strokeColor; g.strokeText(s, w / 2, h / 2); g.fillStyle = color; g.fillText(s, w / 2, h / 2);
      e.c = c; e.w = w; e.h = h; e.tw = tw;
    }
    const mid = align === 'left' || align === 'start' ? x + e.tw / 2 : align === 'right' || align === 'end' ? x - e.tw / 2 : x;
    ctx.drawImage(e.c, mid - e.w / 2, y - e.h / 2, e.w, e.h);
    return true;
  };
}
