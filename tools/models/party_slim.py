"""Halve a .glb: normals to signed bytes, colours to bytes, unused UVs dropped (keep_uv = mesh names that need them). Three's GLTFLoader reads the result directly."""
import json, struct, sys, os
import numpy as np
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def slim(path, keep_uv=()):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); D = b[28 + n:]
    def get(i): a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; t = CT[a['componentType']]; c = NC[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.frombuffer(D, t, a['count'] * c, o).reshape(-1, c), a
    acc, views, out, done = [], [], bytearray(), {}
    def put(arr, typ, ct, norm=False, mm=None, target=None):
        while len(out) % 4: out.append(0)
        views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': arr.nbytes, **({'byteStride': arr.nbytes // len(arr)} if target == 34962 else {}), **({'target': target} if target else {})}); out.extend(arr.tobytes()); acc.append({'bufferView': len(views) - 1, 'componentType': ct, 'count': len(arr), 'type': typ, **({'normalized': True} if norm else {}), **(mm or {})}); return len(acc) - 1
    for m in J['meshes']:
        for p in m['primitives']:
            A = {}
            for k, i in p['attributes'].items():
                if k.startswith('TEXCOORD') and m['name'] not in keep_uv: continue
                if (k, i) not in done:
                    v, a = get(i)
                    if k == 'NORMAL': w = np.zeros((len(v), 4), np.int8); w[:, :3] = np.round(np.clip(v, -1, 1) * 127); done[k, i] = put(w, 'VEC3', 5120, True, None, 34962); acc[-1]['type'] = 'VEC3'
                    elif k.startswith('COLOR'): s = {np.dtype('u2'): 257, np.dtype('u1'): 1}.get(v.dtype, 0); w = np.full((len(v), 4), 255, np.uint8); w[:, :v.shape[1]] = v // s if s else np.round(v * 255); done[k, i] = put(w, 'VEC4', 5121, True, None, 34962)
                    else: done[k, i] = put(v, a['type'], a['componentType'], False, {q: a[q] for q in ('min', 'max') if q in a}, 34962)
                A[k] = done[k, i]
            p['attributes'] = A
            if 'indices' in p:
                v, a = get(p['indices']); u = v.max() < 65535; p['indices'] = put(v.astype(np.uint16 if u else np.uint32), 'SCALAR', 5123 if u else 5125, target=34963)
    J['accessors'], J['bufferViews'] = acc, views; J['buffers'] = [{'byteLength': len(out)}]; e = J.setdefault('extensionsUsed', []); 'KHR_mesh_quantization' in e or e.append('KHR_mesh_quantization'); r = J.setdefault('extensionsRequired', []); 'KHR_mesh_quantization' in r or r.append('KHR_mesh_quantization')
    j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); out += b'\0' * (-len(out) % 4)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(out)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out)); print('slim', os.path.basename(path), len(b) // 1024, '→', os.path.getsize(path) // 1024, 'KB', sum(acc[p['indices']]['count'] // 3 for m in J['meshes'] for p in m['primitives']), 'tris')
if __name__ == '__main__': slim(sys.argv[1], sys.argv[2:])
