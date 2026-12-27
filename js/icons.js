// Small drawn emblems, used on a menu card until its picture (assets/cards/<id>.jpg) exists.
import { ctx, rrect, text } from './core.js?v=26';
export const ICONS = 'slash tennis versus online wizard sniper darts dice football keeper plane conductor duel archery golf fishing drums boxing pong whip'.split(' ');
export function drawIcon(id, x, y, s, t) {
  ctx.save(); ctx.translate(x, y);
  if (id === 'slash') {
    ctx.rotate(-.6 + Math.sin(t * 2) * .1);
    ctx.shadowColor = '#ff2d78'; ctx.shadowBlur = 24;
    ctx.fillStyle = '#ffe6ec'; ctx.fillRect(-s * .04, -s * 1.1, s * .08, s * 1.05);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#2a2a35'; ctx.fillRect(-s * .06, -s * .05, s * .12, s * .4);
    ctx.rotate(.6 - Math.sin(t * 2) * .1);
    ctx.fillStyle = '#fff'; ctx.fillRect(s * .25, -s * .5, s * .45, s * .45);
    ctx.fillStyle = '#ff2d78'; ctx.beginPath(); ctx.moveTo(s * .32, -s * .4); ctx.lineTo(s * .475, -s * .15); ctx.lineTo(s * .63, -s * .4); ctx.fill();
  } else if (id === 'tennis') {
    ctx.rotate(.5 + Math.sin(t * 2) * .1);
    ctx.lineWidth = s * .09; ctx.strokeStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(0, -s * .35, s * .36, s * .48, 0, 0, 7); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.6)';
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * s * .09, -s * .8); ctx.lineTo(i * s * .09, s * .1); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-s * .4, -s * .35 + i * s * .12); ctx.lineTo(s * .4, -s * .35 + i * s * .12); ctx.stroke(); }
    ctx.fillStyle = '#10243f'; ctx.fillRect(-s * .06, s * .1, s * .12, s * .5);
    ctx.rotate(-.5); ctx.fillStyle = '#e6f24a'; ctx.beginPath(); ctx.arc(s * .6, -s * .7, s * .14, 0, 7); ctx.fill();
  } else if (id === 'versus') {
    for (const [c, r, x] of [['#ff3a5a', -.55, -s * .28], ['#3fa9ff', .55, s * .28]]) {
      ctx.save(); ctx.translate(x, 0); ctx.rotate(r + Math.sin(t * 3 + r) * .08); ctx.shadowColor = c; ctx.shadowBlur = 18;
      ctx.fillStyle = '#fff'; ctx.fillRect(-s * .035, -s * 1.0, s * .07, s * .95); ctx.shadowBlur = 0;
      ctx.fillStyle = '#2a2a35'; ctx.fillRect(-s * .05, -s * .05, s * .1, s * .35); ctx.restore();
    }
    text('1 v 1', 0, s * .62, s * .26, '#fff', 'center', 800);
  } else if (id === 'online') {
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = s * .05;
    for (const r of [.35, .55, .75]) { ctx.beginPath(); ctx.arc(0, s * .1, s * r, -Math.PI * .75, -Math.PI * .25); ctx.stroke(); }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, s * .1, s * .09, 0, 7); ctx.fill();
    for (const [c, x, r] of [['#ff3a5a', -s * .55, -.4], ['#3fa9ff', s * .55, .4]]) { ctx.save(); ctx.translate(x, s * .3); ctx.rotate(r); ctx.shadowColor = c; ctx.shadowBlur = 14; ctx.fillStyle = '#fff'; ctx.fillRect(-s * .03, -s * .75, s * .06, s * .7); ctx.restore(); }
  } else if (id === 'wizard') {
    ctx.rotate(.5 + Math.sin(t * 2) * .12); ctx.lineCap = 'round'; ctx.strokeStyle = '#3a2412'; ctx.lineWidth = s * .1; ctx.beginPath(); ctx.moveTo(0, s * .6); ctx.lineTo(0, -s * .4); ctx.stroke();
    ctx.strokeStyle = '#f4efe6'; ctx.beginPath(); ctx.moveTo(0, -s * .3); ctx.lineTo(0, -s * .42); ctx.stroke();
    for (let i = 0; i < 8; i++) { const a = i * .785 + t, r = s * (.14 + .1 * Math.sin(t * 5 + i * 2)); ctx.fillStyle = i % 2 ? '#ffd84a' : '#9fe8ff'; ctx.beginPath(); ctx.arc(Math.cos(a) * r, -s * .58 + Math.sin(a) * r, s * .045, 0, 7); ctx.fill(); }
  } else if (id === 'sniper') {
    ctx.translate(Math.sin(t * 1.3) * s * .06, -s * .15 + Math.cos(t * 1.7) * s * .04); ctx.fillStyle = '#bfe6f8'; ctx.beginPath(); ctx.arc(0, 0, s * .55, 0, 7); ctx.fill(); ctx.fillStyle = '#ff6a2a'; ctx.fillRect(-s * .17, s * .02, s * .34, s * .3); ctx.fillStyle = '#8a96a8'; ctx.fillRect(-s * .15, -s * .24, s * .3, s * .23); ctx.fillStyle = '#1c2430'; ctx.fillRect(-s * .11, -s * .18, s * .22, s * .1);
    ctx.strokeStyle = '#14161e'; ctx.lineWidth = s * .12; ctx.beginPath(); ctx.arc(0, 0, s * .56, 0, 7); ctx.stroke(); ctx.lineWidth = s * .035; ctx.beginPath(); ctx.moveTo(-s * .5, 0); ctx.lineTo(s * .5, 0); ctx.moveTo(0, -s * .5); ctx.lineTo(0, s * .5); ctx.stroke(); ctx.fillStyle = '#ff2a3a'; ctx.beginPath(); ctx.arc(0, 0, s * .05, 0, 7); ctx.fill();
  } else if (id === 'darts') {
    for (const [r, c] of [[.62, '#181414'], [.54, '#1d9a4a'], [.47, '#f1e3c0'], [.32, '#d8262c'], [.26, '#f1e3c0'], [.11, '#1d9a4a'], [.05, '#d8262c']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, -s * .2, s * r, 0, 7); ctx.fill(); }
    ctx.save(); ctx.translate(0, -s * .2); ctx.rotate(-.75 + Math.sin(t * 9) * .02); ctx.fillStyle = '#e8ecf2'; ctx.fillRect(-s * .02, 0, s * .04, s * .3); ctx.fillStyle = '#ffd84a'; ctx.fillRect(-s * .045, s * .25, s * .09, s * .3); ctx.fillStyle = '#3fa9ff'; ctx.beginPath(); ctx.moveTo(0, s * .5); ctx.lineTo(s * .17, s * .68); ctx.lineTo(s * .17, s * .88); ctx.lineTo(0, s * .78); ctx.lineTo(-s * .17, s * .88); ctx.lineTo(-s * .17, s * .68); ctx.fill(); ctx.restore();
  } else if (id === 'dice') {
    for (const [x, y, k, c, P] of [[-.3, -.05, 1, '#ff3a5a', [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]], [.36, -.35, -1, '#3fa9ff', [[-1, -1], [0, 0], [1, 1]]]]) { ctx.save(); ctx.translate(x * s, y * s - Math.abs(Math.sin(t * 2.6 + k)) * s * .14); ctx.rotate(k * .25 + Math.sin(t * 2.6 + k) * .2); ctx.fillStyle = c; rrect(-s * .3, -s * .3, s * .6, s * .6, s * .12); ctx.fill(); ctx.lineWidth = s * .035; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.fillStyle = '#fff'; for (const [a, b] of P) { ctx.beginPath(); ctx.arc(a * s * .15, b * s * .15, s * .055, 0, 7); ctx.fill(); } ctx.restore(); }
  } else if (id === 'football' || id === 'keeper') {
    const bx = id === 'football' ? 0 : s * .05, by = id === 'football' ? -s * .15 + Math.abs(Math.sin(t * 3)) * -s * .2 : -s * .42, r = s * (id === 'football' ? .48 : .28);
    if (id === 'keeper') { ctx.fillStyle = '#eaff6a'; for (const q of [-1, 1]) { ctx.save(); ctx.translate(q * s * .34, s * .25); ctx.rotate(q * -.22 + Math.sin(t * 3) * .05); rrect(-s * .22, -s * .1, s * .44, s * .45, s * .12); ctx.fill(); for (let i = 0; i < 4; i++) { rrect(-s * .21 + i * s * .11, -s * .42 + (i % 3 ? 0 : s * .06), s * .09, s * .42, s * .045); ctx.fill(); } ctx.fillStyle = '#20243a'; ctx.fillRect(-s * .2, s * .33, s * .4, s * .12); ctx.fillStyle = '#eaff6a'; ctx.restore(); } }
    ctx.save(); ctx.translate(bx, by); ctx.rotate(t * 1.5); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = '#1a2440'; const pent = (x, y, q) => { ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.57; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.fill(); }; pent(0, 0, r * .36); for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.57; pent(Math.cos(a) * r * .98, Math.sin(a) * r * .98, r * .34); } ctx.restore(); ctx.restore();
  } else if (id === 'plane') {
    ctx.rotate(-.35 + Math.sin(t * 1.6) * .12); ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(0, -s * .1, s * .75, s * .13, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(s * .2, -s * .1); ctx.lineTo(-s * .2, s * .5); ctx.lineTo(-s * .4, s * .5); ctx.lineTo(-s * .12, -s * .1); ctx.lineTo(-s * .3, -s * .62); ctx.lineTo(-s * .12, -s * .62); ctx.fill();
    ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.moveTo(-s * .5, -s * .1); ctx.lineTo(-s * .8, -s * .48); ctx.lineTo(-s * .62, -s * .48); ctx.lineTo(-s * .38, -s * .12); ctx.fill();
  } else if (id === 'conductor') {
    ctx.fillStyle = '#ffd84a'; for (const [x, y] of [[-.45, .25], [.05, .1]]) { ctx.save(); ctx.translate(x * s, y * s + Math.sin(t * 4 + x) * s * .04); ctx.rotate(-.35); ctx.beginPath(); ctx.ellipse(0, 0, s * .17, s * .12, 0, 0, 7); ctx.fill(); ctx.restore(); }
    ctx.fillRect(-s * .32, -s * .55, s * .05, s * .8); ctx.fillRect(s * .18, -s * .7, s * .05, s * .8); ctx.beginPath(); ctx.moveTo(-s * .32, -s * .58); ctx.lineTo(s * .23, -s * .74); ctx.lineTo(s * .23, -s * .56); ctx.lineTo(-s * .32, -s * .4); ctx.fill();
    ctx.rotate(Math.sin(t * 4) * .3); ctx.strokeStyle = '#fff'; ctx.lineWidth = s * .05; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s * .75, s * .5); ctx.lineTo(s * .4, -s * .6); ctx.stroke();
  } else if (id === 'duel') {
    for (const [c, r] of [['#3fa9ff', -.7], ['#ff3a3a', .7]]) {
      ctx.save(); ctx.rotate(r + Math.sin(t * 2) * .05); ctx.shadowColor = c; ctx.shadowBlur = 18;
      ctx.fillStyle = '#fff'; ctx.fillRect(-s * .035, -s * 1.0, s * .07, s * .95); ctx.shadowBlur = 0;
      ctx.fillStyle = '#2a2a35'; ctx.fillRect(-s * .05, -s * .05, s * .1, s * .35); ctx.restore();
    }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -s * .38, s * .06 + Math.abs(Math.sin(t * 4)) * s * .04, 0, 7); ctx.fill();
  } else if (id === 'archery') {
    for (const [i, c] of ['#ffffff', '#1a1a1a', '#2f7fd8', '#e8302a', '#ffd82a'].entries()) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, -s * .2, s * (.6 - i * .12), 0, 7); ctx.fill(); }
    ctx.strokeStyle = '#3a2412'; ctx.lineWidth = s * .05; ctx.beginPath(); ctx.moveTo(-s * .7, s * .4); ctx.lineTo(-s * .05, -s * .18); ctx.stroke();
    ctx.fillStyle = '#e8302a'; ctx.fillRect(-s * .78, s * .36, s * .14, s * .08);
  } else if (id === 'golf') {
    ctx.fillStyle = '#1d6a30'; ctx.beginPath(); ctx.ellipse(0, s * .45, s * .7, s * .18, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(s * .1, -s * .7, s * .04, s * 1.15);
    ctx.fillStyle = '#e8302a'; ctx.beginPath(); ctx.moveTo(s * .14, -s * .7); ctx.lineTo(s * .55, -s * .55 + Math.sin(t * 4) * s * .03); ctx.lineTo(s * .14, -s * .4); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-s * .35, s * .38, s * .09, 0, 7); ctx.fill();
  } else if (id === 'fishing') {
    ctx.strokeStyle = '#2a2a35'; ctx.lineWidth = s * .05; ctx.beginPath(); ctx.moveTo(-s * .6, s * .6); ctx.quadraticCurveTo(-s * .1, -s * .6, s * .5, -s * .8); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s * .5, -s * .8); ctx.lineTo(s * .5, s * .1 + Math.sin(t * 3) * s * .05); ctx.stroke();
    ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.ellipse(s * .5, s * .3 + Math.sin(t * 3) * s * .05, s * .3, s * .14, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(s * .78, s * .3); ctx.lineTo(s * .95, s * .18); ctx.lineTo(s * .95, s * .42); ctx.fill();
  } else if (id === 'drums') {
    ctx.fillStyle = '#8a1a2a'; ctx.fillRect(-s * .5, -s * .1, s, s * .45);
    ctx.fillStyle = '#f4efe6'; ctx.beginPath(); ctx.ellipse(0, -s * .1, s * .5, s * .14, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#e8c890'; ctx.lineWidth = s * .06; ctx.lineCap = 'round';
    const a1 = Math.sin(t * 6) * .25; ctx.beginPath(); ctx.moveTo(-s * .7, -s * .9 + a1 * s); ctx.lineTo(-s * .1, -s * .2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * .7, -s * .9 - a1 * s); ctx.lineTo(s * .1, -s * .2); ctx.stroke();
  } else if (id === 'boxing') {
    ctx.rotate(Math.sin(t * 3) * .1);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, -s * .2, s * .45, s * .5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8302a'; ctx.beginPath(); ctx.ellipse(0, -s * .2, s * .4, s * .45, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-s * .38, -s * .05, s * .15, s * .2, -.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(-s * .32, s * .25, s * .64, s * .18);
  } else if (id === 'pong') {
    ctx.rotate(-.4 + Math.sin(t * 2.4) * .12);
    ctx.fillStyle = '#c89a5a'; ctx.fillRect(-s * .07, s * .1, s * .14, s * .45);
    ctx.fillStyle = '#d8233a'; ctx.beginPath(); ctx.ellipse(0, -s * .25, s * .4, s * .44, 0, 0, 7); ctx.fill();
    ctx.lineWidth = s * .04; ctx.strokeStyle = '#8a1424'; ctx.stroke();
    ctx.rotate(.4 - Math.sin(t * 2.4) * .12);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * .55, -s * .75 + Math.abs(Math.sin(t * 3)) * s * .3, s * .1, 0, 7); ctx.fill();
  } else {
    ctx.lineCap = 'round'; ctx.strokeStyle = '#5a3418'; ctx.lineWidth = s * .06;
    ctx.beginPath(); ctx.moveTo(-s * .4, s * .55);
    for (let i = 0; i <= 20; i++) { const u = i / 20; ctx.lineTo(-s * .4 + u * s * 1.1, s * .55 - u * s * 1.3 + Math.sin(u * 9 + t * 4) * s * .12 * u); }
    ctx.stroke();
    ctx.fillStyle = '#3a2412'; ctx.fillRect(-s * .5, s * .45, s * .16, s * .36);
    ctx.fillStyle = '#fff'; const sx = s * .7, sy = -s * .75;
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.fillRect(sx + Math.cos(a) * s * .12 - 2, sy + Math.sin(a) * s * .12 - 2, 5, 5); }
  }
  ctx.restore();
}
