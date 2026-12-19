"""blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-hillside.py
Clipped outcrops, fans of scree and windswept low shrubs. X points into the hill.
"""
import bpy
import bmesh
import json
from math import sin, cos, pi
from mathutils import Vector, Matrix
from pathlib import Path
from random import Random

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
rng = Random(3882)
rand = rng.uniform
parts = {}

def block(x, y, z, rx, ry, rz, tilt):
    # Each joint shares its rake with the next. Crop the corners independently
    # and set the lowest course well below grade so the foot can follow a slope.
    verts = []
    corners = [(-1,-.55),(-.72,-1),(.6,-1),(1,-.67),(1,.69),(.61,1),(-.75,1),(-1,.6)]
    for i, (u,v) in enumerate(corners):
        u += rand(-.14,.14)
        v += rand(-.12,.12)
        top = 1 + rand(-.13,.13) + tilt*v + .21*u
        for h, r in [(-1.35,1.22), (top-rand(.09,.32),1), (top,rand(.58,.92))]:
            verts.append(bm.verts.new((x + rx*(u*r+.25*h), y + ry*v*r + .12*rz*h, z + rz*h)))
    for i in range(8):
        a = i * 3
        b = (a+3) % 24
        for j in (0,1):
            bm.faces.new((verts[a+j],verts[b+j],verts[b+j+1],verts[a+j+1]))
    bm.faces.new(verts[2::3])
    bm.faces.new(list(reversed(verts[::3])))

def finish(name, station):
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    bm.normal_update()
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    assert not mesh.validate()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location.y = station
    # Cavity, reflected sky and warm sun-exposed planes. RGB multipliers
    # are stored per vertex to allow each course to tint the same stone.
    xyz, colors, indices = [], [], []
    layer = mesh.color_attributes.new('Tint', 'FLOAT_COLOR', 'POINT')
    for vert in mesh.vertices:
        x,y,z = vert.co
        xyz.extend(round(1000*v) for v in (x,z,-y))
        light = max(.31,min(1.95, .8 + .57*vert.normal.z + .36*sin(y*1.75+x*3.2)
                    + rand(-.13,.13) + min(.27,z*.22)))
        tint = [light*(1+.13*vert.normal.z),light, light*(1-.2*vert.normal.z)]
        if name in ('scarp','gneiss'):
            # A dark joint sits between pale quartz bands. Moist ledges
            # retain patches of moss where the surface turns towards sky.
            bed=sin(z*2.7-x*.57-y*.47)+.26*sin(y*2+x*1.11)
            moss=max(0,vert.normal.z)*max(0,sin(y*.93+x*.41))
            k=light*(.74+.24*bed+.17*vert.normal.z)
            tint=[k*(1.04-.43*moss), k*(1+.14*moss), k*(.97-.62*moss)]
        if name == 'juniper':
            tint = [light*(.55+z*.56),light*(1+.21*z),light*(.76-.35*z)]
        layer.data[vert.index].color = (*[v*.25 for v in tint],1)
        colors.extend(round(v*100) for v in tint)
    for face in mesh.polygons:
        indices.extend(face.vertices)
    parts[name] = dict(p=xyz,c=colors,i=indices)
    print(name, len(indices)//3)

# A tilted joint cuts across neighbouring slabs. Individual fractures
# expose darker iron-rich seams below the sun-bleached lip of the ledge.
def slab(x, y, z, rx, ry, h):
    corners = [(-1,-.53),(-.57,-1),(.52,-.91),(1,-.63),(.87,.78),(.34,1),(-.79,.84),(-1,.4)]
    rings = []
    seam = rand(.19,.49)
    for j,(t,r) in enumerate([(-1.65,1.17),(seam-.18,1),(seam,.82),(seam+.055,.97),(.88,.83),(1,.59)]):
        ring=[]
        for i,(a,b) in enumerate(corners):
            u = rx * (a*r + .36*t + rand(-.09,.09))
            v = ry * (b*r + rand(-.1,.1))
            elevation = z + h * (t + .074*sin(i*3.6+x) + rand(-.032,.032)) + .29*u + .18*v
            ring.append(bm.verts.new((x+u,y+v,elevation)))
        if rings:
            prev=rings[-1]
            for i in range(8):
                bm.faces.new((prev[i-1],prev[i],ring[i],ring[i-1]))
        rings.append(ring)
    bm.faces.new(rings[-1])
    bm.faces.new(list(reversed(rings[0])))

# Bedrock exposed by a road cut. Long overlapping shelves share a dip
# across the face. Shorter pieces break off along the set of cross joints.
bm=bmesh.new()
for x,y,z,rx,ry,h in [
    (.11,-.24,-1.26,1.94,4.69,2.76),
    (.26,-.86,.13,1.59,3.81,2.38),
    (.86,.26,1.67,1.43,2.84,1.88),
    (1.08,1.07,2.74,1.14,2.27,1.31)]:
    slab(x,y,z,rx,ry,h)
block(-1.08,-2.17,-.71,.91,1.82,1.46,.31)
block(-1.23,1.47,-.51,.89,1.38,1.97,.21)
# Fold the bottom of each fault into the parent cliff. The light-facing
# edge stays proud while the buried end can never form a flat overhang.
for vert in bm.verts:
    if vert.co.z < -1:
        depth = -vert.co.z - 1
        vert.co.x += min(depth*.53, 2)
        vert.co.z -= depth*.48
finish('scarp',0)

bm=bmesh.new()
for j in range(8):
    y=-3.52+j*.97+rand(-.36,.36)
    h=rand(.18,1.34)*(1-.115*abs(y))
    block(rand(-.84,.84),y,-.10,h*.91,h*1.24,h,-.23)
finish('talus',14)

bm=bmesh.new()
for x,y,h in [(.1,-1.74,.45),(.24,-.84,.72),(-.26,.07,.97),(.13,.71,.68),(-.15,1.28,.41)]:
    for j in range(3):
        a = 2*pi*j/3
        base=Vector((x+.45*h*cos(a),y+.54*h*sin(a),h*.31))
        mat=Matrix.Translation(base) @ Matrix.Diagonal((.67*h,.85*h,rand(.57,1)*h,1))
        for v in bmesh.ops.create_icosphere(bm,subdivisions=1,radius=1,matrix=mat)['verts']:
            v.co.z += rand(-.22,.22)*h
finish('juniper',24)
# Large outcrop used along ridgelines. Its wide buried apron sits inside
# the parent slope even on the downhill side of the bench.
bm=bmesh.new()
for x,y,z,w,d,h in [
    (1,-.6,-3.2,9.4,16,9),(.1,-6.8,1,7.5,10,7.2),(.5,7.3,1,7.3,8,9.4),
    (2.1,-3.5,5.3,6.4,11,7.1),(3.8,.7,9,6,8.7,6.7),(5.4,3,12.9,4.9,5.7,4.6)]:
    slab(x,y,z,w,d,h)
for i in range(7):
    y = i*4.25-12
    slab(rand(-5.6,-3.6),y,-3,rand(3.1,4.46),rand(2.5,4.5),rand(6,12)*(1-.032*abs(y)))
finish('gneiss',59)
(root/'src/render/generated/hillside.json').write_text(json.dumps(parts,separators=(',', ':'))+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/hillside.blend'),compress=True)
