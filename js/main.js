// Entry point: registers the games and starts the loop.
import { games, start, setOnConnect, current, go, inp } from './core.js?v=6';
import { Menu } from './menu.js?v=6';
import { Slash } from './slash.js?v=6';
import { Tennis } from './tennis.js?v=6';
import { Whip } from './whip.js?v=6';
import { Pong } from './pingpong.js?v=6';

Object.assign(games, { menu: Menu, slash: Slash, tennis: Tennis, pong: Pong, whip: Whip });
setOnConnect(() => {
  const c = current();
  if (!c || c === Menu) go(Menu);
  else if (c.resume) c.resume();
});
start(Menu);

// hook for automated tests
window.__swing = { games, current, go, inp };
