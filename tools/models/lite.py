#!/usr/bin/env python3
"""Light-mode models: assets/lite/models/<same path>.glb for every assets/models/**/*.glb (js/assets.js loads them when quality.lite).
    python3 tools/models/lite.py [--old-duel DIR] [name filter]
Needs gltf-transform (npm i -g @gltf-transform/cli). Keeps node names, skins, animations, vertex colours; textures at most 256 px.
--old-duel: take duel/{mira,brumble,saffron,regent}.glb from DIR (the older cartoon versions, same skeleton) instead."""
import json, os, pathlib, shutil, struct, subprocess, sys, tempfile
ROOT = pathlib.Path(__file__).resolve().parents[2]; SRC = ROOT/'assets/models'; OUT = ROOT/'assets/lite/models'
HARD = {'racer/props.glb': (.15, .1)}      # (ratio, error): scenery seen far away or in great numbers
OLD = {'mira', 'brumble', 'saffron', 'regent'}
def gltf(p):
    b = p.read_bytes(); n = struct.unpack('<I', b[12:16])[0]; return json.loads(b[20:20+n])
def tris(p):
    j = gltf(p); A = j.get('accessors', [])
    return sum(A[q.get('indices', q['attributes']['POSITION'])]['count'] // 3 for m in j.get('meshes', []) for q in m['primitives'] if q.get('mode', 4) == 4)
def names(p): return sorted(n.get('name', '') for n in gltf(p).get('nodes', []))
def run(*a): subprocess.run(['gltf-transform', *map(str, a), '--vertex-layout', 'separate'], check=True, capture_output=True)
def main():
    args = sys.argv[1:]; old = None
    if '--old-duel' in args: i = args.index('--old-duel'); old = pathlib.Path(args[i+1]); del args[i:i+2]
    bad = []; total = [0, 0]
    for src in sorted(SRC.rglob('*.glb')):
        rel = src.relative_to(SRC)
        if args and args[0] not in str(rel): continue
        use = src
        if old and rel.parent.name == 'duel' and rel.stem in OLD: use = old/rel.name
        dst = OUT/rel; dst.parent.mkdir(parents=True, exist_ok=True); t = tris(use)
        ratio = 1 if t < 1500 else .8 if t < 4000 else .55 if t < 10000 else .4 if t < 30000 else .3
        ratio, err = HARD.get(str(rel), (ratio, .02 if ratio > .35 else .04))
        with tempfile.TemporaryDirectory() as d:
            d = pathlib.Path(d); cur = d/'0.glb'; shutil.copy(use, cur); k = 0
            def step(*a):
                nonlocal cur, k
                k += 1; nxt = d/f'{k}.glb'; run(a[0], cur, nxt, *a[1:]); cur = nxt
            try:
                if ratio < 1: step('weld'); step('simplify', '--ratio', ratio, '--error', err)
                if gltf(cur).get('images'): step('resize', '--width', 256, '--height', 256)
                step('prune', '--keep-leaves', 'true', '--keep-attributes', 'true', '--keep-solid-textures', 'true')
                shutil.copy(cur, dst)
            except subprocess.CalledProcessError as e:
                print('FAILED', rel, e.stderr.decode()[-300:]); shutil.copy(use, dst)
        a, b = names(use if use != src else src), names(dst)
        if a != b: bad.append(str(rel))                       # node names must survive: games look parts up by name
        if use != src and set(names(src)) - set(b): print('old duel model lacks nodes', rel, sorted(set(names(src)) - set(b)))
        total[0] += tris(src); total[1] += tris(dst)
    print('triangles', total[0], '->', total[1]); print('node names differ:', bad or 'none')
main()
