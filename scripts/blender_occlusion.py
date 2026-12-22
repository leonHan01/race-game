"""Local cavity shading for rigid parts. Run in Blender, never in the browser."""
from math import sqrt, sin, cos, pi
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def bake_cavities(mesh, reach, samples=16):
    # Cosine-weighted hemisphere, with the same sample directions on both
    # sides of a seam. Ignore sub-millimetre self hits on rounded panels.
    rays = []
    for i in range(samples):
        t = (i + .5) / samples
        a = i * pi * (3 - sqrt(5))
        rays.append(Vector((sqrt(t)*cos(a), sqrt(t)*sin(a), sqrt(1-t))))
    tree = BVHTree.FromPolygons([v.co for v in mesh.vertices], [p.vertices[:] for p in mesh.polygons])
    axis = Vector((0,0,1))
    shade = []
    for v in mesh.vertices:
        n = v.normal
        origin = v.co + n * .0016
        rotate = axis.rotation_difference(n)
        blocked = 0.
        for ray in rays:
            distance = tree.ray_cast(origin, rotate @ ray, reach)[3]
            if distance is not None:
                blocked += (1-distance/reach)**2
        shade.append(1-.74*blocked/samples)
    # Small bilateral filter keeps specular panel breaks and sharp lips crisp.
    sums = shade.copy()
    weights = [1.] * len(shade)
    for edge in mesh.edges:
        i,j = edge.vertices
        a,b = mesh.vertices[i],mesh.vertices[j]
        w = max(0., a.normal.dot(b.normal))**4 / (1+((a.co-b.co).length/.042)**2)
        sums[i] += shade[j]*w
        sums[j] += shade[i]*w
        weights[i] += w
        weights[j] += w
    colors = mesh.color_attributes.new('Cavity','BYTE_COLOR','POINT')
    for i,c in enumerate(colors.data):
        value = sums[i]/weights[i]
        if mesh.name.endswith(' coachwork'):
            # Occlusion from the road and floor pan falls off over the
            # lower doors. Keep a floor on the packed linear vertex tint.
            v = mesh.vertices[i]
            lower = max(0,min(1,(.46-v.co.z)/.71))
            value = max(.255,value*(1-.19*lower*lower*(1-max(0,v.normal.z))))
        c.color = (value,value,value,1.)
    mesh.color_attributes.active_color = colors


def pack_shading(path, spec):
    """Pack Blender's 16-bit colors and float normals, retaining float positions."""
    import json
    import struct
    import numpy as np

    glb = path.read_bytes()
    end = 20 + struct.unpack_from('<I', glb, 12)[0]
    doc = json.loads(glb[20:end])
    data = memoryview(glb)[end+8:]
    packed = bytearray()
    streams = {}
    for mesh in doc['meshes']:
        for part in mesh['primitives']:
            for name, index in part['attributes'].items():
                if name in ('COLOR_0','NORMAL','TEXCOORD_0'):
                    acc = doc['accessors'][index]
                    streams[acc['bufferView']] = name, acc
    for i,view in enumerate(doc['bufferViews']):
        start = view.get('byteOffset',0)
        raw = data[start:start+view['byteLength']]
        if i in streams:
            name,acc = streams[i]
            assert not acc.get('byteOffset') and 'byteStride' not in view
            n = acc['count']
            if name == 'COLOR_0' and acc['componentType'] == 5123:
                assert acc['normalized'] and len(raw) == 8*n
                raw = np.rint(np.frombuffer(raw,'<u2') / 257).astype('u1').tobytes()
                acc['componentType'] = 5121
            elif name == 'TEXCOORD_0' and acc['componentType'] == 5126:
                coords = np.frombuffer(raw,'<f4')
                if coords.min() >= 0 and coords.max() <= 1:
                    raw = np.rint(coords * 65535).astype('<u2').tobytes()
                    acc.update(componentType=5123,normalized=True)
            elif name == 'NORMAL' and acc['componentType'] == 5126:
                # KHR_mesh_quantization requires four-byte alignment per vertex.
                normal = np.zeros((n,4),dtype='<i2')
                normal[:,:3] = np.rint(np.clip(np.frombuffer(raw,'<f4').reshape(n,3),-1,1)*32767)
                raw = normal.tobytes()
                acc.update(componentType=5122,normalized=True)
                view['byteStride'] = 8
        view.update(byteOffset=len(packed),byteLength=len(raw))
        packed.extend(raw)
        packed.extend(bytes(-len(raw)%4))
    for field in ('extensionsUsed','extensionsRequired'):
        if 'KHR_mesh_quantization' not in doc.setdefault(field,[]):
            doc[field].append('KHR_mesh_quantization')
    doc['buffers'][0]['byteLength'] = len(packed)
    from blender_body_sections import finish_body, finish_surfaces
    finish_body(doc, packed, path.stem, spec)
    from blender_corners import fair_corners
    fair_corners(doc, packed, path.stem)
    finish_surfaces(doc, packed, path.stem, spec)
    meta = json.dumps(doc,separators=(',',':')).encode()
    meta += b' '*(-len(meta)%4)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(meta)+len(packed),len(meta),b'JSON')
                     +meta+struct.pack('<I4s',len(packed),b'BIN\0')+packed)
