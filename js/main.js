// Entry point: registers the games and starts the loop.
import { games, start, setOnConnect, current, go, inp, inIntro } from './core.js?v=9';
import { Menu } from './menu.js?v=9';
import { Slash } from './slash.js?v=9';
import { Whip } from './whip.js?v=9';
import { Pong } from './pingpong.js?v=9';
import { Duel } from './duel.js?v=9';
import { Archery } from './archery.js?v=9';
import { Golf } from './golf.js?v=9';
import { Fishing } from './fishing.js?v=9';
import { Drums } from './drums.js?v=9';
import { Boxing } from './boxing.js?v=9';

Object.assign(games, { menu: Menu, slash: Slash, duel: Duel, archery: Archery, golf: Golf, pong: Pong, fishing: Fishing, drums: Drums, boxing: Boxing, whip: Whip });
setOnConnect(() => {
  const c = current();
  if (!c || c === Menu) go(Menu);
  else if (c.resume) c.resume();
});
start(Menu);

// hook for automated tests
window.__swing = { games, current, go, inp, inIntro };
