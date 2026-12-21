// Entry point: registers the games and starts the loop.
import { players, games, start, setOnConnect, current, go, inp, inIntro } from './core.js?v=15';
import { Menu } from './menu.js?v=15';
import { Slash } from './slash.js?v=15';
import { Whip } from './whip.js?v=15';
import { Pong } from './pingpong.js?v=15';
import { Duel } from './duel.js?v=15';
import { Archery } from './archery.js?v=15';
import { Golf } from './golf.js?v=15';
import { Fishing } from './fishing.js?v=15';
import { Drums } from './drums.js?v=15';
import { Boxing } from './boxing.js?v=15';
import { Versus, Online } from './versus.js?v=15';

Object.assign(games, { menu: Menu, slash: Slash, versus: Versus, online: Online, duel: Duel, archery: Archery, golf: Golf, pong: Pong, fishing: Fishing, drums: Drums, boxing: Boxing, whip: Whip });
// a "#vs=CODE" link joins that TV's online match as soon as this TV has a controller
const vsJoin = (location.hash.match(/vs=([A-Z]{4})/i) || [])[1];
setOnConnect(() => {
  if (vsJoin && !Online.joinedFromLink) { Online.joinedFromLink = true; Online.pendingJoin = vsJoin.toUpperCase(); go(Online); return; }
  const c = current();
  if (!c || c === Menu) go(Menu);
  else if (c.resume) c.resume();
});
start(Menu);

// hook for automated tests
window.__swing = { players,  games, current, go, inp, inIntro };
