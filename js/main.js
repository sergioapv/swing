// Entry point: starts the menu and the loop. Games are listed in registry.js and loaded when opened.
import { THREE, renderer, players, games, start, setOnConnect, current, go, inp, inIntro, quality, view, AC } from './core.js?v=38';
import './touch.js?v=38';
import { Menu } from './menu.js?v=38';
import { GAMES, open, load } from './registry.js?v=38';
games.menu = Menu;
// a "#vs=CODE" link joins that TV's online match as soon as this TV has a controller
const vsJoin = (location.hash.match(/vs=([A-Z]{4})/i) || [])[1]; let joined = false;
setOnConnect(async () => {
  if (vsJoin && !joined) { joined = true; const O = await load('online'); O.pendingJoin = vsJoin.toUpperCase(); go(O); return; }
  const c = current(); if (!c || c === Menu) go(Menu); else if (c.resume) c.resume();
});
start(Menu);
window.__swing = { THREE, renderer, players, games, current, go, open, load, inp, inIntro, quality, view, GAMES, audio: () => AC };      // hook for automated tests
