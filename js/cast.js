// "Play on a TV": opens the game on a Google Cast TV and turns this phone into its controller.
// Needs the ID of a Custom Receiver registered at https://cast.google.com/publish with the address …/swing/cast.html. Without one the button stays hidden.
// To try an ID before publishing it: open the page once with ?castid=ABCD1234 (remembered on this device; ?castid=off forgets it).
import { isTV, toast } from './core.js?v=44';
const CAST_ID = '';
const q = new URLSearchParams(location.search).get('castid'), ok = s => /^[0-9A-F]{8}$/.test(s || ''); let id = CAST_ID;
try { if (q) { if (ok(q.toUpperCase())) localStorage.setItem('swing-castid', q.toUpperCase()); else localStorage.removeItem('swing-castid'); } const s = localStorage.getItem('swing-castid'); if (ok(s)) id = s; } catch (_) {}
const btn = document.getElementById('cast');
if (btn && ok(id) && !isTV && self === top && window.chrome) {
  window.__onGCastApiAvailable = yes => {
    if (!yes) return; const C = window.cast.framework, ctx = C.CastContext.getInstance(); ctx.setOptions({ receiverApplicationId: id, autoJoinPolicy: window.chrome.cast.AutoJoinPolicy.PAGE_SCOPED }); btn.style.display = 'inline-block';
    btn.addEventListener('click', async () => {
      const code = Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRTUVWXY'[Math.random() * 21 | 0]).join('');
      try { await ctx.requestSession(); } catch (e) { if (e !== 'cancel') toast('Couldn’t reach that TV. Is it on the same Wi-Fi?', 4000); return; }
      btn.disabled = true; btn.textContent = 'Opening on the TV…';
      try { await ctx.getCurrentSession().sendMessage('urn:x-cast:swing', { code }); } catch (_) { btn.disabled = false; btn.textContent = 'Play on a TV'; toast('The TV didn’t answer. Try again.', 4000); return; }
      if (document.body.classList.contains('small')) setTimeout(() => { location.href = 'pad.html#' + code; }, 600); else btn.textContent = 'It’s on the TV: scan its code with your phone';
    });
  };
  const s = document.createElement('script'); s.src = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1'; document.head.appendChild(s);
}
