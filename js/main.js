// Entry point: starts the menu and the loop. Games are listed in registry.js and loaded when opened.
import { THREE, renderer, players, games, start, setOnConnect, current, go, inp, inIntro, quality, view, AC, takeBack } from './core.js?v=42';
import './touch.js?v=42';
import { Menu } from './menu.js?v=42';
import { GAMES, open, load } from './registry.js?v=42';
games.menu = Menu;
// a "#vs=CODE" link joins that TV's online match as soon as this TV has a controller
const vsJoin = (location.hash.match(/vs=([A-Z]{4})/i) || [])[1]; let joined = false;
setOnConnect(async () => {
  if (vsJoin && !joined) { joined = true; const O = await load('online'); O.pendingJoin = vsJoin.toUpperCase(); go(O); return; }
  const was = takeBack(), c = current(); if (was && was !== 'menu' && was !== 'online' && GAMES.some(g => g.id === was)) { go(Menu); open(was); return; }      // the graphics were changed: back to the same game
  if (!c || c === Menu) go(Menu); else if (c.resume) c.resume();
});
start(Menu);
window.__swing = { THREE, renderer, players, games, current, go, open, load, inp, inIntro, quality, view, GAMES, audio: () => AC };      // hook for automated tests
