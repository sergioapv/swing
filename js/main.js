// Entry point: registers the games and starts the loop.
import { players, games, start, setOnConnect, current, go, inp, inIntro } from './core.js?v=11';
import { Menu } from './menu.js?v=11';
import { Slash } from './slash.js?v=11';
import { Whip } from './whip.js?v=11';
import { Pong } from './pingpong.js?v=11';
import { Duel } from './duel.js?v=11';
import { Archery } from './archery.js?v=11';
import { Golf } from './golf.js?v=11';
import { Fishing } from './fishing.js?v=11';
import { Drums } from './drums.js?v=11';
import { Boxing } from './boxing.js?v=11';
import { Versus } from './versus.js?v=11';

Object.assign(games, { menu: Menu, slash: Slash, versus: Versus, duel: Duel, archery: Archery, golf: Golf, pong: Pong, fishing: Fishing, drums: Drums, boxing: Boxing, whip: Whip });
setOnConnect(() => {
  const c = current();
  if (!c || c === Menu) go(Menu);
  else if (c.resume) c.resume();
});
start(Menu);

// hook for automated tests
window.__swing = { players,  games, current, go, inp, inIntro };
