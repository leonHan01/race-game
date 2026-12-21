"""Shared Blender scenery library. Store Y-up positions in mm with indexed sRGB palettes."""
from pathlib import Path
from math import sin, cos, pi, tau
from mathutils import Vector
import bpy
import json


ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
materials, library = {}, {}
vertices, faces, finishes = [], [], []


def material(code):
    if code not in materials:
        m = bpy.data.materials.new(code)
        m.diffuse_color = (*[pow((int(code[i:i+2],16)/255+.055)/1.055,2.4) for i in (0,2,4)],1)
        if not m.node_tree:
            m.use_nodes = True
        m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = m.diffuse_color
        materials[code] = m
    return materials[code]


def face(points, color):
    faces.append(tuple(range(len(vertices),len(vertices)+len(points))))
    vertices.extend(points)
    finishes.append(color)


def finish(name, location=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    palette = list(dict.fromkeys(finishes))
    for col in palette:
        mesh.materials.append(material(col))
    for poly,col in zip(mesh.polygons,finishes):
        poly.material_index = palette.index(col)
    mesh.update()
    assert not mesh.validate(), name
    mesh.calc_loop_triangles()
    obj = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    order = len(library)
    obj.location = location or ((order%5-2)*9,(order//5-2)*8,0)
    # Display the small specimens at twice life size in the collection.
    if location is None and order < 10:
        obj.scale = (2,2,2)
    ids,xyz,indices,pigment = {},[],[],[]
    for tri in mesh.loop_triangles:
        for k in tri.vertices:
            x,y,z = mesh.vertices[k].co
            key = (round(x*1000),round(z*1000),round(-y*1000),tri.material_index)
            if key not in ids:
                ids[key] = len(ids)
                xyz.extend(key[:3])
                pigment.append(key[3])
            indices.append(ids[key])
    library[name] = dict(p=xyz,c=pigment,i=indices,palette=palette)
    print(name,len(indices)//3)
    vertices.clear()
    faces.clear()
    finishes.clear()


def box(center, dims, color, angle=0):
    x,y,z = center
    a,b,h = (d*.5 for d in dims)
    ring = [(x+u*cos(angle)-v*sin(angle),y+v*cos(angle)+u*sin(angle)) for u,v in [(-a,-b),(a,-b),(a,b),(-a,b)]]
    lower = [(u,v,z-h) for u,v in ring]
    upper = [(u,v,z+h) for u,v in ring]
    face(lower[::-1],color)
    face(upper,color)
    for i in range(4):
        face([lower[i-1],lower[i],upper[i],upper[i-1]],color)


def stem(a,b,r,color,n=6,cap=None,taper=1):
    a,b = Vector(a),Vector(b)
    w = (b-a).normalized()
    u = w.orthogonal().normalized()*r
    v = w.cross(u)
    ring = [u*cos(i*tau/n)+v*sin(i*tau/n) for i in range(n)]
    for i in range(n):
        face([a+ring[i-1],a+ring[i],b+ring[i]*taper,b+ring[i-1]*taper],color)
    if cap:
        face([a+p for p in reversed(ring)],cap)
        face([b+p*taper for p in ring],cap)


def save(name):
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / f'art/{name}.blend'), compress=True)
    (ROOT / f'src/render/generated/{name}.json').write_text(json.dumps(library, separators=(',', ':')) + '\n')
