"""blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-banks.py

Build a pair of tileable slope meshes in metres. Longitudinal stations are
shared with the road. The game bends them along the route and buries the toes
in its heightfield. The weights travel with the sculpted rock ledges.
"""
import bpy
import json
from math import cos, sin, pi
from pathlib import Path

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
steps = 48
pitch = 5
# Horizontal offset, height, exposed rock fraction, cavity lighting.
cut = [
    (0,-.07,0,1), (1.1,-.18,.14,.86), (2.4,-.31,.32,.72), (3.4,-.41,.59,.58),
    (4.7,1.05,.87,.68), (5.35,4.5,.98,.93), (6.9,4.95,.53,.64),
    (7.8,9.2,.99,1.04), (8.2,11.3,.99,.9), (10.1,11.95,.42,.75),
    (12.4,15.3,.86,1.03), (16.7,16.1,.24,1.06), (23,15.7,.08,1), (32,12,.03,.96)]
fill = [
    (0,-.07,0,1), (1.1,-.18,.08,.87), (2.4,-.31,.09,.96), (3.4,-.41,.14,1),
    (4.6,-.66,.19,1.05), (6,-1.27,.32,1.04), (7.5,-2.53,.62,.86),
    (8.6,-4.2,.91,.81), (11,-5.24,.48,.73), (13,-5.63,.11,1.03),
    (15.4,-7.42,.46,.89), (18,-10.36,.61,.81), (24,-13.9,.12,1), (32,-18,.08,.92)]

def surface(name, profile, side):
    points, faces, weights = [], [], []
    stride = len(profile)
    for i in range(steps + 1):
        a = 2 * pi * (i % steps) / steps
        # Gullies cut across more than one stratum. Tilt the bedding and
        # stagger the ledges on each side of a fault.
        flute = abs(sin(4*a + 1.16*cos(3*a)))**8
        buttress = .13*cos(3*a) + .09*sin(7*a) - .23*flute
        for j, (x, z, rock, light) in enumerate(profile):
            w = min(1, max(0, (j-3) / 3))
            rough = sin(17*a + j*1.9) * cos(9*a - j*.65)
            reach = (x - 3.4) * (.105*cos(5*a) + .08*flute) + .16*w*rough
            x += reach if j > 3 and j < stride - 1 else 0
            z += w * (z*buttress + .92*sin(6*a+j*.43) + .47*rough)
            points.append((side*(7 + x), i*pitch, z))
            weights.append((max(0,min(1,rock + w*(.16*rough - .17*flute))),
                            light*(1 + w*(.08*rough - .27*flute))))
            n = len(points) - 1
            if i and j:
                face = (n-stride-1, n-stride, n, n-1)
                faces.append(face if side > 0 else tuple(reversed(face)))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.update()
    assert not mesh.validate()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    for k, label in enumerate(['Exposed rock', 'Cavity light']):
        attr = mesh.attributes.new(label, 'FLOAT', 'POINT')
        attr.data.foreach_set('value', [w[k] for w in weights])
    colors = mesh.color_attributes.new('Surface', 'FLOAT_COLOR', 'POINT')
    for el, (rock, light) in zip(colors.data, weights):
        el.color = ((.14+.14*rock)*light, (.24+.04*rock)*light, (.1+.18*rock)*light, 1)
    mat = bpy.data.materials.new(name)
    if not mat.node_tree:
        mat.use_nodes = True
    tree = mat.node_tree
    vertex = tree.nodes.new('ShaderNodeVertexColor')
    vertex.layer_name = 'Surface'
    tree.links.new(vertex.outputs['Color'], tree.nodes.get('Principled BSDF').inputs['Base Color'])
    mesh.materials.append(mat)
    # The duplicated closure row is only needed in the editable source.
    rows = []
    for i in range(steps):
        row = []
        for j in range(stride):
            n = i * stride + j
            v = mesh.vertices[n].co
            row.append([round(100*(side*v.x - 7)), round(100*v.z),
                        round(100*mesh.attributes['Exposed rock'].data[n].value),
                        round(100*mesh.attributes['Cavity light'].data[n].value)])
        assert all(l[0] < r[0] for l, r in zip(row, row[1:]))
        rows.append(row)
    return rows

banks = dict(pitch=pitch, cut=surface('Bedrock', cut, 1), fill=surface('Valley', fill, -1))
(root / 'src/render/generated/banks.json').write_text(json.dumps(banks, separators=(',', ':')) + '\n')
bpy.ops.wm.save_as_mainfile(filepath=str(root / 'art/terrain-banks.blend'), compress=True)
