"""Run in Blender with -- DIR to rebuild fitted component data from verified originals."""
import hashlib
import json
from pathlib import Path
import sys
import bpy
import bmesh

folder = Path(__file__).parent
root = Path(sys.argv[sys.argv.index('--')+1])
sources = json.loads((folder/'touring_sources.json').read_text())
# Connected components in the source mesh. Use the unique welded vertex count
# to distinguish the rear vents and the lip from other parts in the same slot.
selectors = {'p911':(0,{381,372}), 'gt3rs':(186,{414}), 'grsupra':(85,{770}), 'brz':(26,{166})}
parts = {}
for key,(slot,sizes) in selectors.items():
    src = sources[key]
    path = root/src['file']
    if hashlib.sha256(path.read_bytes()).hexdigest()!=src['sha256']:
        raise ValueError(path)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    obj = [o for o in bpy.context.scene.objects if o.type=='MESH'][slot]
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.transform(obj.matrix_world)
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=max(obj.dimensions)*.000005)
    seen = set()
    groups = []
    for v in bm.verts:
        if v in seen:
            continue
        stack,component = [v],[]
        while stack:
            a = stack.pop()
            if a not in seen:
                component.append(a)
                seen.add(a)
                stack.extend(e.other_vert(a) for e in a.link_edges)
        if len(component) not in sizes:
            continue
        if key in ('grsupra','gt3rs') and v.co.x<0:
            continue
        groups.append(component)
    assert len(groups)==(2 if key in ('p911','grsupra') else 1)
    groups.sort(key=lambda group:max(a.co.z for a in group))
    parts[key] = []
    for group in groups:
        indices = {v:i for i,v in enumerate(group)}
        bounds = [(min(col),max(col)) for col in zip(*(v.co for v in group))]
        vertices = [[round(4095*(a-lo)/(hi-lo)) for a,(lo,hi) in zip(v.co,bounds)] for v in group]
        faces = [[indices[v] for v in f.verts] for f in bm.faces if f.verts[0] in indices]
        parts[key].append([vertices,faces])
    bm.free()
(folder/'touring_parts.json').write_text(json.dumps(parts,separators=(',',':'))+'\n')
