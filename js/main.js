// Entry point: starts with just the menu; each game is its own file, fetched and built the first time it's opened.
import './compat.js?v=20';
import * as core from './core.js?v=20';
import { Menu } from './menu.js?v=20';
const { players, games, start, setOnConnect, current, go, inp, inIntro, setLoader } = core;

games.menu = Menu;
const LOAD = {
  slash: () => import('./slash.js?v=20').then(m => m.Slash), versus: () => import('./versus.js?v=20').then(m => m.Versus), online: () => import('./versus.js?v=20').then(m => m.Online),
  duel: () => import('./duel.js?v=20').then(m => m.Duel), football: () => import('./football.js?v=20').then(m => m.Football), keeper: () => import('./keeper.js?v=20').then(m => m.Keeper),
  wizard: () => import('./wizard.js?v=20').then(m => m.Wizard), plane: () => import('./plane.js?v=20').then(m => m.Plane), conductor: () => import('./conductor.js?v=20').then(m => m.Conductor),
  archery: () => import('./archery.js?v=20').then(m => m.Archery), golf: () => import('./golf.js?v=20').then(m => m.Golf), pong: () => import('./pingpong.js?v=20').then(m => m.Pong),
  fishing: () => import('./fishing.js?v=20').then(m => m.Fishing), drums: () => import('./drums.js?v=20').then(m => m.Drums), boxing: () => import('./boxing.js?v=20').then(m => m.Boxing), whip: () => import('./whip.js?v=20').then(m => m.Whip)
};
const load = id => games[id] ? Promise.resolve(games[id]) : LOAD[id]().then(g => (games[id] = g));
setLoader(load);

// a "#vs=CODE" link joins that TV's online match as soon as this TV has a controller
const vsJoin = (location.hash.match(/vs=([A-Z]{4})/i) || [])[1];
let joined = false;
setOnConnect(() => {
  if (vsJoin && !joined) { joined = true; load('online').then(o => { o.pendingJoin = vsJoin.toUpperCase(); go(o); }); return; }
  const c = current();
  if (!c || c === Menu) go(Menu);
  else if (c.resume) c.resume();
});
start(Menu);
window.__started = true;

// hook for automated tests
window.__swing = { players, games, current, go, inp, inIntro, load, core, all: Object.keys(LOAD) };
