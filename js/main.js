// Entry point: starts the menu and the loop. Games are listed in registry.js and loaded when opened.
import { THREE, renderer, players, games, start, setOnConnect, setPicker, isLobby, current, go, inp, inIntro, quality, view, AC, takeBack, sfx } from './core.js?v=44';
import './touch.js?v=44';
import { Menu } from './menu.js?v=44';
import { art } from './ui.js?v=44';
import { GAMES, open, load, meta, shown, recent, loading } from './registry.js?v=44';
games.menu = Menu;
// the list the phones show while the TV is in the menu, and what happens when one of them taps a game
setPicker({
  list: () => ({ t: 'menu', games: shown().map(g => [g.id, g.name, g.sub, g.cat, g.c]), recent: recent().slice(0, 3) }),
  open(id) {
    if (current() !== Menu || loading() || isLobby() || inp.touch || !shown().some(g => g.id === id)) return;
    const i = Menu.items().findIndex(g => g.id === id); if (i >= 0) { Menu.pick(i, true); Menu.show(i, Menu.lay()); Menu.nav = true; Menu.nx = inp.x; Menu.ny = inp.y; }
    if (!art[id]) { const im = art[id] = new Image(); im.src = 'assets/cards/' + meta(id).id + '.jpg?v=44'; }
    sfx.blip(); open(id);
  }
});
// a "#vs=CODE" link joins that TV's online match as soon as this TV has a controller
const vsJoin = (location.hash.match(/vs=([A-Z]{4})/i) || [])[1]; let joined = false;
setOnConnect(async () => {
  if (vsJoin && !joined) { joined = true; const O = await load('online'); O.pendingJoin = vsJoin.toUpperCase(); go(O); return; }
  const was = takeBack(), c = current(); if (was && was !== 'menu' && was !== 'online' && GAMES.some(g => g.id === was)) { go(Menu); open(was); return; }      // the graphics were changed: back to the same game
  if (!c || c === Menu) go(Menu); else if (c.resume) c.resume();
});
// slow screens get the light menu (loaded only then)
if (quality.lite) import('./menu-lite.js?v=44').then(m => m.install(Menu)).catch(e => console.error(e)).then(() => start(Menu)); else start(Menu);
window.__swing = { THREE, renderer, players, games, current, go, open, load, inp, inIntro, quality, view, GAMES, audio: () => AC };      // hook for automated tests
