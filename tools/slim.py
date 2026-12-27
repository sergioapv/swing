"""Make .glb files about 30% smaller: normals as bytes instead of floats (KHR_mesh_quantization, which three.js reads). python3 tools/slim.py assets/models/dice/*.glb
Only for models that go through melt()/Crew in js/stage.js."""
import sys, json, struct, numpy as np
for p in sys.argv[1:]:
    b = open(p, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); B = b[28 + n:]
    if 'KHR_mesh_quantization' in J.get('extensionsUsed', []): continue
    nor = {q['attributes']['NORMAL'] for m in J['meshes'] for q in m['primitives'] if 'NORMAL' in q['attributes']}; uvs = {q['attributes'].pop('TEXCOORD_0') for m in J['meshes'] for q in m['primitives'] if 'TEXCOORD_0' in q['attributes']}; out = bytearray(); views = []
    for i, a in enumerate(J['accessors']):
        v = J['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); raw = B[o:o + v['byteLength']]
        if i in uvs: raw = b''; a['count'] = 0
        w = {'buffer': 0, 'byteOffset': len(out)}
        if 'target' in v: w['target'] = v['target']
        if i in nor: f = np.frombuffer(raw, '<f4').reshape(-1, 3); q = np.zeros((len(f), 4), 'i1'); q[:, :3] = np.clip(np.round(f * 127), -127, 127); raw = q.tobytes(); w['byteStride'] = 4; a['componentType'] = 5120; a['normalized'] = True; [a.pop(k, 0) for k in ('min', 'max')]
        w['byteLength'] = len(raw); a['bufferView'] = len(views); a.pop('byteOffset', 0); views.append(w); out += raw + b'\0' * (-len(raw) % 4)
    used = [i for i in range(len(J['accessors'])) if i not in uvs]; mp = {k: j for j, k in enumerate(used)}      # drop the empty ones
    J['bufferViews'] = [views[k] for k in used]; J['accessors'] = [J['accessors'][k] for k in used]
    for j, a in enumerate(J['accessors']): a['bufferView'] = j
    for m in J['meshes']:
        for q in m['primitives']: q['attributes'] = {k: mp[v] for k, v in q['attributes'].items()}; q['indices'] = mp[q['indices']]
    J['buffers'] = [{'byteLength': len(out)}]; J['extensionsUsed'] = J.get('extensionsUsed', []) + ['KHR_mesh_quantization']; J['extensionsRequired'] = J.get('extensionsRequired', []) + ['KHR_mesh_quantization']; js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    r = struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(out)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out); open(p, 'wb').write(r); print(p, len(b) // 1024, '→', len(r) // 1024, 'KB')
