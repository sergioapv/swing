// Entry point: registers the games and starts the loop.
import { players, games, start, setOnConnect, current, go, inp, inIntro } from './core.js?v=19';
import { Menu } from './menu.js?v=19';
import { Slash } from './slash.js?v=19';
import { Whip } from './whip.js?v=19';
import { Pong } from './pingpong.js?v=19';
import { Duel } from './duel.js?v=19';
import { Archery } from './archery.js?v=19';
import { Golf } from './golf.js?v=19';
import { Fishing } from './fishing.js?v=19';
import { Drums } from './drums.js?v=19';
import { Boxing } from './boxing.js?v=19';
import { Football } from './football.js?v=19';
import { Keeper } from './keeper.js?v=19';
import { Wizard } from './wizard.js?v=19';
import { Plane } from './plane.js?v=19';
import { Conductor } from './conductor.js?v=19';
import { Versus, Online } from './versus.js?v=19';

Object.assign(games, { menu: Menu, slash: Slash, versus: Versus, online: Online, duel: Duel, football: Football, keeper: Keeper, wizard: Wizard, plane: Plane, conductor: Conductor, archery: Archery, golf: Golf, pong: Pong, fishing: Fishing, drums: Drums, boxing: Boxing, whip: Whip });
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
