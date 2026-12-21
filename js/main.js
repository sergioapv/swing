// Entry point: registers the games and starts the loop.
import { games, start, setOnConnect, current, go, inp, inIntro } from './core.js?v=10';
import { Menu } from './menu.js?v=10';
import { Slash } from './slash.js?v=10';
import { Whip } from './whip.js?v=10';
import { Pong } from './pingpong.js?v=10';
import { Duel } from './duel.js?v=10';
import { Archery } from './archery.js?v=10';
import { Golf } from './golf.js?v=10';
import { Fishing } from './fishing.js?v=10';
import { Drums } from './drums.js?v=10';
import { Boxing } from './boxing.js?v=10';

Object.assign(games, { menu: Menu, slash: Slash, duel: Duel, archery: Archery, golf: Golf, pong: Pong, fishing: Fishing, drums: Drums, boxing: Boxing, whip: Whip });
setOnConnect(() => {
  const c = current();
  if (!c || c === Menu) go(Menu);
  else if (c.resume) c.resume();
});
start(Menu);

// hook for automated tests
window.__swing = { games, current, go, inp, inIntro };
