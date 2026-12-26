// Entry point: registers the games and starts the loop.
import { players, games, start, setOnConnect, current, go, inp, inIntro } from './core.js?v=24';
import './touch.js?v=24';
import { Menu } from './menu.js?v=24';
import { Slash } from './slash.js?v=24';
import { Whip } from './whip.js?v=24';
import { Pong } from './pingpong.js?v=24';
import { Duel } from './duel.js?v=24';
import { Archery } from './archery.js?v=24';
import { Golf } from './golf.js?v=24';
import { Fishing } from './fishing.js?v=24';
import { Drums } from './drums.js?v=24';
import { Boxing } from './boxing.js?v=24';
import { Football } from './football.js?v=24';
import { Keeper } from './keeper.js?v=24';
import { Wizard } from './wizard.js?v=24';
import { Plane } from './plane.js?v=24';
import { Conductor } from './conductor.js?v=24';
import { Darts } from './darts.js?v=24';
import { Dice } from './dice.js?v=24';
import { Sniper } from './sniper.js?v=24';
import { Versus, Online } from './versus.js?v=24';

Object.assign(games, { menu: Menu, slash: Slash, versus: Versus, online: Online, duel: Duel, football: Football, keeper: Keeper, wizard: Wizard, plane: Plane, conductor: Conductor, archery: Archery, golf: Golf, pong: Pong, fishing: Fishing, drums: Drums, boxing: Boxing, whip: Whip, darts: Darts, dice: Dice, sniper: Sniper });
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
