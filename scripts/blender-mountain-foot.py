"""blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-mountain-foot.py
Metres. X points into the slope. Each masonry panel spans one road section.
"""
import bpy
import json
from math import sin, cos, pi
from random import Random
from pathlib import Path

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
rng = Random(844)
rand = rng.uniform
parts = {}
points, faces, colors = [], [], []

def vertex(co, tint):
    points.append(co)
    colors.append(tint)
    return len(points)-1

def finish(name, loc, base):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.update()
    assert not mesh.validate()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    layer = mesh.color_attributes.new('Surface', 'FLOAT_COLOR', 'POINT')
    for el, tint in zip(layer.data, colors):
        el.color = (*[a*b for a,b in zip(base,tint)],1)
    mat = bpy.data.materials.new(name)
    if not mat.node_tree:
        mat.use_nodes = True
    tree = mat.node_tree
    node = tree.nodes.new('ShaderNodeVertexColor')
    node.layer_name = 'Surface'
    tree.links.new(node.outputs[0], tree.nodes.get('Principled BSDF').inputs['Base Color'])
    mesh.materials.append(mat)
    mesh.calc_loop_triangles()
    parts[name] = dict(p=[round(n*1000) for v in mesh.vertices for n in (v.co.x,v.co.z,-v.co.y)],
                       c=[round(n*100) for rgb in colors for n in rgb],
                       i=[k for tri in mesh.loop_triangles for k in tri.vertices])
    print(name, len(mesh.loop_triangles), 'triangles')
    points.clear()
    colors.clear()
    faces.clear()

# Broken boughs spiral around the trunk. Drooping outer needles contrast
# with the yellow-green lit upper ridges. Eight faces per individual branch.
for i in range(32):
    t = i / 31
    a = 2.39996 * i
    r = (2.64 - 2.09*t) * rand(.82,1.22)
    h = 3.36 + 7.6*t
    def leaf(u,v,z,l):
        x,y = r*u,r*v
        k = l*(.84+.47*t)
        return vertex((x*cos(a)-y*sin(a),y*cos(a)+x*sin(a),h+z), (k*(.84+.3*t),k,k*(1.1-.29*t)))
    hub = leaf(-.12,0,.94,1.25)
    left = leaf(.57,.49,-.61,.81)
    right = leaf(.62,-.5,-.63,.68)
    tip = leaf(1,rand(-.12,.12),-rand(.65,1.12),1.06)
    ridge = leaf(.48,-.02,.22,1.47)
    foot = leaf(-.08,0,-.61,.39)
    faces.extend([(hub,ridge,left),(ridge,tip,left),(right,tip,ridge),(right,ridge,hub),
                  (left,tip,foot),(tip,right,foot),(right,hub,foot),(hub,left,foot)])
finish('spruce',(-5,0,0),(.059,.174,.092))

# A long irregular hummock with several growing points and fine stems.
# A blade uses one triangle and the tips are bent in the prevailing wind.
for j in range(12):
    x,y = rand(-.41,.41), -2.2 + .4*j
    h = rand(.34,.89)
    for i in range(9):
        a = i*2.4 + j
        r = rand(.09,.41)
        w = rand(.026,.074)
        dx,dy = r*cos(a),r*sin(a)
        tone = rand(.71,1.32)
        l = vertex((x+dy*w/r,y-dx*w/r,-.21),(.19,.27,.21))
        b = vertex((x-dy*w/r,y+dx*w/r,-.21),(.31,.49,.28))
        tip = vertex((x+dx+.11*h,y+dy,h*rand(.65,1.08)),(tone*1.52,tone*1.47,tone*.86))
        faces.append((l,b,tip))
finish('tussock',(1,0,0),(.29,.4,.11))

# Five offset courses of rough-cut local stone. Recessed joints are part
# of the geometry. A foundation and the inclined cap anchor it into the bank.
def stone(y0,y1,z0,z1,cap):
    x = z0*.19
    front = x - rand(.13,.24) - (.12 if cap else 0)
    color = rand(.83,1.46) * (1.12 if cap else 1)
    def p(u,y,z,k):
        level = k * color
        return vertex((u,y,z),(level*1.05,level,level*.93))
    # Three nested loops, front to back.
    loops = []
    for u,margin,light in [(front,.04,1.02),(x+.02,0,.57),(x+1.22,0,.67)]:
        ring = []
        for y,z,dy,dz in [(y0,z0,1,1),(y0,z1,1,-1),(y1,z1,-1,-1),(y1,z0,-1,1)]:
            ring.append(p(u + .19*(z-z0), y+dy*margin*rand(.45,1.5), z+dz*margin,light*(1 if dz<0 else .68)))
        loops.append(ring)
    faces.append(loops[0])
    for front,back in zip(loops,loops[1:]):
        for i in range(4):
            faces.append((front[i-1],back[i-1],back[i],front[i]))
    faces.append(tuple(reversed(loops[-1])))

levels = [-.59,.42,.91,1.34,1.83,2.08]
for j,(a,b) in enumerate(zip(levels,levels[1:])):
    count = [5,6,5,7,4][j]
    cuts = [-2.5] + [-2.5+5*i/count+rand(-.21,.21) for i in range(1,count)] + [2.5]
    for l,r in zip(cuts,cuts[1:]):
        stone(l,r,a,b,j==4)
finish('revetment',(4,0,0),(.27,.26,.24))
(root/'src/render/generated/foot.json').write_text(json.dumps(parts,separators=(',',':'))+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/mountain-foot.blend'),compress=True)
