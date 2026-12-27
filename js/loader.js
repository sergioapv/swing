// The picture you see while a game loads. It's plain HTML moved by the browser's compositor, so it stays smooth while the game is being built.
import { THREE, view, inp } from './core.js?v=27';
const el = document.createElement('div'); el.id = 'load'; el.innerHTML = '<div class="bg"></div><div class="sh"></div><div class="in"><div class="art"><i></i></div><div class="tx"><b></b><span></span><div class="bar"><i></i></div><em></em></div></div>'; document.body.appendChild(el);
const css = document.createElement('style'); css.textContent = `
#load{position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:4;overflow:hidden;background:#0b0e24;color:#fff;font-family:'Baloo 2',system-ui,sans-serif;transform-origin:0 0;visibility:hidden;opacity:0;transition:opacity .28s ease,visibility 0s .3s}
#load.on{visibility:visible;opacity:1;transition:opacity .16s ease}
#load .bg{position:absolute;inset:-8em;background-size:cover;background-position:center;filter:blur(3em) saturate(1.3) brightness(.62)}
#load .sh{position:absolute;inset:0;background:linear-gradient(90deg,rgba(11,14,36,.25),rgba(11,14,36,.72) 60%)}
#load .in{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:7em;padding:0 8em}
#load .art{position:relative;width:62em;aspect-ratio:5/4;border-radius:4.5em;background-size:cover;background-position:center;box-shadow:0 3em 8em rgba(0,0,0,.55),inset 0 0 0 .35em rgba(255,255,255,.22);transform:scale(1.12) rotate(-1.2deg);transition:transform .32s ease-in;overflow:hidden;flex:none;max-width:44%}
#load.on .art{transform:none;transition:transform .5s cubic-bezier(.2,1.25,.4,1)}
#load .art i{position:absolute;inset:0;background:linear-gradient(105deg,transparent 40%,rgba(255,255,255,.28) 50%,transparent 60%);transform:translateX(-100%)}#load.on .art i{animation:shine 1.9s ease-in-out infinite .25s}
@keyframes shine{to{transform:translateX(100%)}}
#load .tx{display:flex;flex-direction:column;width:56em;max-width:46%}#load b{font-size:10.5em;line-height:.98;font-weight:800;text-wrap:balance}#load span{font-size:4.1em;line-height:1.28;font-weight:600;color:#d6e0ff;margin-top:.5em}
#load .bar{height:1.5em;border-radius:1em;background:rgba(255,255,255,.16);margin-top:5em;overflow:hidden}#load .bar i{display:block;height:100%;border-radius:1em;background:var(--c,#ffd84a);transform:translateX(-100%)}
#load em{font-size:2.6em;font-style:normal;font-weight:600;color:#aab7e2;margin-top:.6em;min-height:1.4em}`; document.head.appendChild(css);
const $ = q => el.querySelector(q), bar = $('.bar i'), setBar = (k, ms) => { bar.style.transition = `transform ${ms}ms cubic-bezier(.15,.7,.25,1)`; bar.style.transform = `translateX(${(k - 1) * 100}%)`; };
let t0 = 0, k = 0; const clock = window.__wall || performance.now.bind(performance);
export const loader = {
  el,
  show(g, img) {
    const s = document.getElementById('gl').style, H = view.H; el.style.width = view.W + 'px'; el.style.height = H + 'px'; el.style.transform = inp.touch ? s.transform : 'none'; el.style.fontSize = Math.min(H, view.W * .6) / 100 + 'px';
    const pic = img && img.complete && img.naturalWidth ? `url("${img.src}")` : `radial-gradient(circle at 30% 20%,${g.c},${g.c2})`; $('.bg').style.backgroundImage = $('.art').style.backgroundImage = pic; $('b').textContent = g.name; $('span').textContent = g.how; $('em').textContent = ''; el.style.setProperty('--c', g.c);
    k = .06; t0 = clock(); setBar(0, 0); void el.offsetWidth; el.classList.add('on'); setBar(.62, 5000);
  },
  step(v, note) { if (v > k) { k = v; setBar(v, 380); } if (note != null) $('em').textContent = note; },
  async hide(min = 620) { setBar(1, 200); const left = Math.max(120, min - (clock() - t0)); await new Promise(r => setTimeout(r, left)); el.classList.remove('on'); await new Promise(r => setTimeout(r, 300)); },
  drop() { el.classList.remove('on'); }
};
THREE.DefaultLoadingManager.onProgress = (u, a, b) => { if (el.classList.contains('on') && b > 1) loader.step(.35 + .4 * a / b); };
