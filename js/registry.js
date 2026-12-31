// Every game in one place. Games are loaded the first time they're opened, so the menu starts fast.
//   file: module under js/ · exp: the export · phone: true = also fun on the phone alone (no second screen), so it's shown there
import { games, go, toast, inp, hold, prepare, current } from './core.js?v=42';
import { loader } from './loader.js?v=42';
import { art } from './ui.js?v=42';
const V = '?v=42';
export const GAMES = [
  { id: 'slash', file: 'slash.js', exp: 'Slash', cat: 'Swords', phone: true, name: 'Beat Slash', sub: 'Rhythm sword · co-op', c: '#ff2d78', c2: '#a8124a', how: 'Hold like a sword handle. Slash blocks to the music.' },
  { id: 'versus', file: 'versus.js', exp: 'Versus', cat: 'Swords', phone: false, name: 'Saber Versus', sub: '2 players', c: '#b8306a', c2: '#7a1a48', how: '2 phones. Split screen. Swing through the other player to score.' },
  { id: 'online', file: 'versus.js', exp: 'Online', cat: 'Swords', phone: false, name: 'Online Versus', sub: 'vs a friend’s TV', c: '#7a3ad8', c2: '#4a1a9a', how: 'Saber Versus against a friend on another TV, anywhere. Host or join with a code.' },
  { id: 'duel', file: 'duel.js', exp: 'Duel', cat: 'Swords', phone: false, name: 'Saber Duel', sub: 'Block & counter', c: '#2f7fd8', c2: '#1d4a9a', how: 'Hold like a sword handle. Block their strikes, then counter.' },
  { id: 'wizard', file: 'wizard.js', exp: 'Wizard', cat: 'Magic', phone: true, name: 'Wizard Duel', sub: 'Solo or 1 v 1', c: '#5a3ad0', c2: '#371f96', how: 'The phone is your wand. Hold A and draw a shape in the air to cast its spell.' },
  { id: 'plane', file: 'plane.js', exp: 'Plane', cat: 'Wheels & wings', phone: true, name: 'Sky Pilot', sub: 'Fly & land', c: '#2f8fe0', c2: '#1c5c9c', how: 'Hold the phone sideways like a yoke. Turn to bank, tilt to climb or dive, then land.' },
  { id: 'conductor', file: 'conductor.js', exp: 'Conductor', cat: 'Music', phone: false, name: 'Conductor', sub: 'Lead an orchestra', c: '#a8323a', c2: '#701c24', how: 'The phone is your baton. The orchestra follows your beat, faster or slower.' },
  { id: 'football', file: 'football.js', exp: 'Football', cat: 'Sports', phone: true, name: 'Football', sub: '5-a-side · 1 or 2', c: '#1f9a4a', c2: '#126a30', how: 'Stick to run, A to pass or tackle, flick the phone to shoot.' },
  { id: 'keeper', file: 'keeper.js', exp: 'Keeper', cat: 'Sports', phone: true, name: 'Goalkeeper', sub: 'Saves & penalties', c: '#8aa81a', c2: '#5c720e', how: 'Your gloves go where you point. With 2 phones: penalty shootout.' },
  { id: 'sniper', file: 'sniper.js', exp: 'Sniper', cat: 'Aim', phone: true, name: 'Sniper', sub: '1 to 4 at once', c: '#3a7a5a', c2: '#22523a', how: 'Hold A to look through your scope, let go to fire paint. Hunt robots, find the spy or colour the town.' },
  { id: 'darts', file: 'darts.js', exp: 'Darts', cat: 'Party', phone: true, name: 'Darts', sub: '1 to 4 players', c: '#c8402f', c2: '#86261a', how: 'Point to aim, flick to throw. 301 or High Score, up to 4 people taking turns.' },
  { id: 'dice', file: 'dice.js', exp: 'Dice', cat: 'Party', phone: false, name: 'Dice Dash', sub: '1 to 4 at once', c: '#e8901a', c2: '#a8600a', how: 'Race to the target number. Gentle flick = small roll, hard flick = big roll.' },
  { id: 'archery', file: 'archery.js', exp: 'Archery', cat: 'Aim', phone: true, name: 'Archery', sub: '3 ends + Rapid Fire', c: '#d8a020', c2: '#9a6a10', how: 'Point at the TV to aim. Hold A to draw, let go to shoot.' },
  { id: 'golf', file: 'golf.js', exp: 'Golf', cat: 'Sports', phone: false, name: 'Golf', sub: '9 holes · 1-4 players', c: '#2f9a4a', c2: '#1d6a30', how: 'Phone pointing at the floor like a club. Swing back, then through.' },
  { id: 'pong', file: 'pingpong.js', exp: 'Pong', cat: 'Sports', phone: false, name: 'Ping Pong', sub: 'First to 11', c: '#3a6ad8', c2: '#24449a', how: 'Hold it like a paddle, screen facing the TV. Swing your forearm.' },
  { id: 'fishing', file: 'fishing.js', exp: 'Fishing', cat: 'Sports', phone: false, name: 'Fishing', sub: '3 minutes', c: '#2fa8c8', c2: '#1d7088', how: 'Hold like a rod. Lift back and flick to cast, circle the stick to reel.' },
  { id: 'drums', file: 'drums.js', exp: 'Drums', cat: 'Music', phone: true, name: 'Air Drums', sub: 'Rhythm or jam', c: '#e86a2a', c2: '#a8441a', how: 'Hold like a drumstick. Point at a drum and strike down. A = kick.' },
  { id: 'boxing', file: 'boxing.js', exp: 'Boxing', cat: 'Sports', phone: false, name: 'Boxing', sub: '3 rounds', c: '#d8302a', c2: '#9a1a14', how: 'Phone in your fist. Jab, hook, uppercut. Tilt to dodge, A to block.' },
  { id: 'whip', file: 'whip.js', exp: 'Whip', cat: 'Aim', phone: true, name: 'Whip', sub: 'Desert gallery', c: '#c88a2a', c2: '#8a5a14', how: 'Aim with the circle, then flick your wrist to crack the whip.' },
  // ---- new in v25 ----
  { id: 'racer', file: 'games/racer.js', exp: 'Game', cat: 'Wheels & wings', phone: true, name: 'Coast Rally', sub: 'Race · 1 or 2', c: '#ff5a2a', c2: '#a8300e', how: 'Hold the phone sideways like a wheel. Drive from the cockpit, drift and boost.' },
  { id: 'kart', file: 'games/kart.js', exp: 'Game', cat: 'Wheels & wings', phone: true, name: 'Kart Party', sub: 'Items & drifts · 1 to 4', c: '#ff4a8a', c2: '#a01a50', how: 'Hold the phone sideways like a wheel. Drift, grab items, throw them.' },
  { id: 'trick', file: 'games/trick.js', exp: 'Game', cat: 'Aim', phone: true, name: 'Trick Shot', sub: 'Skill archery', c: '#2f9a7a', c2: '#125a46', how: 'Bounce arrows, cut ropes and thread the rings. Few arrows, clever shots.' },
  { id: 'drone', file: 'games/drone.js', exp: 'Game', cat: 'Wheels & wings', phone: true, name: 'Drone Rush', sub: 'FPV time trial', c: '#18b8b0', c2: '#0c706c', how: 'Tilt the phone and the drone tilts with it.' },
  { id: 'snow', file: 'games/snow.js', exp: 'Game', cat: 'Wheels & wings', phone: true, name: 'Powder', sub: 'Tricks & avalanche', c: '#6ab8f0', c2: '#2f6fa8', how: 'Lean to carve, flick up to jump, twist to spin.' },
  { id: 'wood', file: 'games/wood.js', exp: 'Game', cat: 'Workshop', phone: false, name: 'Woodshop', sub: 'Turn the lathe', c: '#b8763a', c2: '#744619', how: 'The phone is your chisel. Carve spinning wood into shape.' },
  { id: 'printer', file: 'games/printer.js', exp: 'Game', cat: 'Workshop', phone: true, name: 'Print Rush', sub: 'You are the nozzle', c: '#ff8a1a', c2: '#a8500a', how: 'Hold A and trace each layer. Your wobbles stay in the print!' },
  { id: 'solder', file: 'games/solder.js', exp: 'Game', cat: 'Workshop', phone: false, name: 'Circuit Lab', sub: 'Solder it, switch it on', c: '#1f8a5a', c2: '#0f5436', how: 'The phone is your soldering iron. Fix the board, then power it up.' },
  { id: 'crane', file: 'games/crane.js', exp: 'Game', cat: 'Workshop', phone: false, name: 'Sky Crane', sub: 'Build a tower', c: '#f0b01a', c2: '#a07008', how: 'Swing the load and drop it in place before the wind picks up.' },
  { id: 'demolish', file: 'games/demolish.js', exp: 'Game', cat: 'Workshop', phone: false, name: 'Wrecking Ball', sub: 'Knock it down', c: '#c8502a', c2: '#7e2c12', how: 'Swing the phone to swing the ball. Bring the building down.' },
  { id: 'spark', file: 'games/spark.js', exp: 'Game', cat: 'Magic', phone: true, name: 'High Voltage', sub: '1 to 4 at once', c: '#4a5aff', c2: '#2a329e', how: 'Hold A and lightning jumps to where you point. Light up the city.' },
  { id: 'bowling', file: 'games/bowling.js', exp: 'Game', cat: 'Party', phone: false, name: 'Bowling', sub: '1 to 4 players', c: '#d83a6a', c2: '#8a1a3e', how: 'Swing your arm and let go of A to bowl. Twist for spin.' },
  { id: 'chef', file: 'games/chef.js', exp: 'Game', cat: 'Party', phone: false, name: 'Flip Kitchen', sub: '1 to 4 at once', c: '#f0703a', c2: '#a03e14', how: 'The phone is your pan. Toss, flip and catch.' },
  { id: 'safe', file: 'games/safe.js', exp: 'Game', cat: 'Aim', phone: false, name: 'Safecracker', sub: 'Heist · 1 or 2', c: '#5a6a7a', c2: '#323e4a', how: 'Twist the phone like a dial. It clicks in your hand when you’re on the spot.' },
  { id: 'paper', file: 'games/paper.js', exp: 'Game', cat: 'Wheels & wings', phone: true, name: 'Paper Planes', sub: 'Glide a paper world', c: '#f2a0b4', c2: '#b05a72', how: 'Flick to throw your paper plane, then tilt to ride the warm air.' },
  { id: 'maze', file: 'games/maze.js', exp: 'Game', cat: 'Party', phone: true, name: 'Marble Maze', sub: 'Tilt the board', c: '#a86a3a', c2: '#6a3e1c', how: 'Hold the phone flat. The board tilts with it.' },
  { id: 'ghost', file: 'games/ghost.js', exp: 'Game', cat: 'Magic', phone: false, name: 'Ghost Lens', sub: '1 to 4 · two screens', c: '#3a8a7a', c2: '#1a4e46', how: 'Your phone is a magic window. Look through it to find the ghosts.' },
  { id: 'force', file: 'games/force.js', exp: 'Game', cat: 'Magic', phone: false, name: 'Heavy Thoughts', sub: 'Psychic hero · 1 or 2', c: '#8a4af0', c2: '#4e2296', how: 'Point at anything to lift it, then flick to throw it at the robots.' },
  { id: 'fire', file: 'games/fire.js', exp: 'Game', cat: 'Party', phone: true, name: 'Fire Crew', sub: 'Hoses out · 1 to 4 at once', c: '#e8402a', c2: '#8f1c10', how: 'The phone is your fire hose. Point, hold A to spray, twist for a wide spray.' },
  { id: 'bend', file: 'games/bend.js', exp: 'Game', cat: 'Magic', phone: false, name: 'Wellspring', sub: 'Command the water', c: '#2a9ae8', c2: '#125a90', how: 'Hold A and wave: the lake follows your hand. Bring a dry valley back to life.' }
];
export const meta = id => GAMES.find(g => g.id === id);
export const shown = () => GAMES.filter(g => inp.touch ? g.phone && !g.hidden : !g.hidden);
let busy = null; export const loading = () => busy;
const wait = ms => new Promise(r => setTimeout(r, ms));
export async function load(id) { if (games[id]) return games[id]; const g = meta(id), m = await import('./' + g.file + V); return (games[id] = m[g.exp]); }
// Opens a game behind its loading picture: fetch, build, warm up the graphics card, then show it.
export async function open(id, ...args) {
  if (busy) return false; busy = id; const m = meta(id); try { loader.show(m, art[id]); await wait(60);                 // one frame for the picture to appear before the heavy work starts
    const g = await load(id); loader.step(.78); await wait(20); hold(true); go(g, ...args); await prepare(g); loader.step(.97); hold(false); await loader.hide(); remember(id); busy = null; return true;
  } catch (e) { hold(false); busy = null; loader.drop(); console.error(e); (window.__errs = window.__errs || []).push(id + ': ' + String(e && e.message || e).slice(0, 140)); if (current() !== games.menu) go(games.menu); toast('Couldn’t open that game. Try again', '#ff8c8c'); return false; }
}
// recently played, newest first
export const recent = () => { try { return JSON.parse(localStorage.getItem('swing-recent') || '[]').filter(meta); } catch (_) { return []; } };
function remember(id) { try { localStorage.setItem('swing-recent', JSON.stringify([id, ...recent().filter(x => x !== id)].slice(0, 8))); } catch (_) {} }
