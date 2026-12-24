// Small fill-ins for older TV browsers (Chrome 63 to 98).
if (!Array.prototype.flat) Array.prototype.flat = function (d = 1) { return this.reduce((a, v) => a.concat(Array.isArray(v) && d > 1 ? v.flat(d - 1) : v), []); };
if (!Array.prototype.flatMap) Array.prototype.flatMap = function (f) { return this.map(f).flat(); };
if (!Object.fromEntries) Object.fromEntries = it => { const o = {}; for (const [k, v] of it) o[k] = v; return o; };
if (typeof globalThis === 'undefined') window.globalThis = window;
if (!Promise.prototype.finally) Promise.prototype.finally = function (f) { return this.then(v => Promise.resolve(f()).then(() => v), e => Promise.resolve(f()).then(() => { throw e; })); };
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
  r = Math.min(Array.isArray(r) ? r[0] : r || 0, Math.abs(w) / 2, Math.abs(h) / 2); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
};
