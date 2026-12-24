// Builds js/ into dist/ for TV browsers: syntax lowered to Chrome 63 (2017), three.js bundled in, one chunk per game.
// Run `npm install` once, then `npm run build` after changing anything in js/, and commit dist/.
import { build, transform } from 'esbuild';
import { rmSync, readFileSync, writeFileSync, statSync } from 'fs';
const target = 'chrome63';
rmSync('dist', { recursive: true, force: true });
const r = await build({
  entryPoints: { main: 'js/main.js' }, outdir: 'dist', bundle: true, splitting: true, format: 'esm', target, minify: true, metafile: true, chunkNames: '[name]-[hash]', legalComments: 'none',
  plugins: [{ name: 'strip-version', setup(b) { b.onResolve({ filter: /\?v=\d+$/ }, a => b.resolve(a.path.replace(/\?v=\d+$/, ''), { resolveDir: a.resolveDir, kind: a.kind })); } }]
});
for (const [n, p] of [['peerjs', 'node_modules/peerjs/dist/peerjs.min.js'], ['mqtt', 'node_modules/mqtt/dist/mqtt.min.js']]) writeFileSync(`dist/${n}.js`, (await transform(readFileSync(p, 'utf8'), { target, supported: { bigint: true }, minify: true, legalComments: 'none' })).code);
for (const [f, o] of Object.entries(r.metafile.outputs)) console.log(f, Math.round(o.bytes / 1024) + ' KB');
