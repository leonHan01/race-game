"""Blender 5 · granite pass scenery. Local X east, Y north, Z up, metres.
nice -n 15 blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-granite-pass.py
"""
from pathlib import Path
from math import sin, cos, tau, pi
from random import Random
import json
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
rand = Random(4321).uniform
points, faces, colours, models = [], [], [], {}
mat = bpy.data.materials.new('Granite Pass • baked pigments')
if not mat.node_tree:
    mat.use_nodes = True
tree = mat.node_tree
attr = tree.nodes.new('ShaderNodeVertexColor')
attr.layer_name = 'Pigment'
tree.links.new(attr.outputs[0], tree.nodes.get('Principled BSDF').inputs['Base Color'])

def tone(rgb, light):
    return tuple(v*light for v in rgb)

def vert(p, c):
    points.append(tuple(p))
    colours.append(c)
    return len(points)-1

def join(a,b):
    for j in range(len(a)):
        faces.append((a[j-1], a[j], b[j], b[j-1]))

def beam(a,b,width,depth,c,ends=4,top=1):
    axis = (Vector(b)-Vector(a)).normalized()
    u = axis.cross(Vector((0,0,1)) if abs(axis.z)<.99 else Vector((0,1,0))).normalized()
    v = axis.cross(u)
    section = [(-1,-1),(1,-1),(1,1),(-1,1)] if ends==4 else [
        (cos(tau*i/ends),sin(tau*i/ends)) for i in range(ends)]
    def ring(p,k):
        return [vert(Vector(p)+(x*width*u+y*depth*v)*(.5*k),c) for x,y in section]
    low,high = ring(a,1), ring(b,top)
    join(low,high)
    faces.extend((low[::-1],high))

def box(x,y,z,w,d,h,c):
    beam((x,y,z-h/2),(x,y,z+h/2),w,d,c)

def finish(name,x,y):
    g = bpy.data.meshes.new(name)
    g.from_pydata(points,[],faces)
    g.update()
    assert not g.validate()
    obj = bpy.data.objects.new(name,g)
    scene.collection.objects.link(obj)
    obj.location = (x,y,0)
    layer = g.color_attributes.new('Pigment','FLOAT_COLOR','POINT')
    layer.data.foreach_set('color',[k for c in colours for k in (*c,1)])
    g.materials.append(mat)
    g.calc_loop_triangles()
    models[name] = dict(p=[round(k*1000) for a,b,h in points for k in (a,h,-b)],
                        c=[round(k*1000) for c in colours for k in c],
                        i=[i for t in g.loop_triangles for i in t.vertices])
    print(name,len(g.loop_triangles),'triangles')
    points.clear()
    colours.clear()
    faces.clear()

iron = (.047,.066,.074)
birch = (.73,.62,.43)
wood = (.32,.147,.064)
cedar = (.143,.066,.031)
snow = (.89,.94,.97)
signal = (1,.133,.016)
oxide = (.54,.065,.023)
glass = (.077,.198,.239)

# A raised timber refuge with corner posts, staggered siding, loft, shutters,
# standing-seam roof, cut firewood and a front porch facing down the valley.
for x in (-2.56,2.56):
    for y in (-3.65,-2.4,2.4):
        box(x,y,.05,.32,.32,2.4,cedar)
        box(x,y,.14,.49,.49,.85,iron)
box(0,-.55,.69,5.87,6.62,.28,cedar)
box(0,0,.14,5.19,4.83,1.03,(.144,.147,.134))
for i in range(17):
    box(0,-3.69+i*.383,.84,5.92,.369,.08,tone(wood,rand(.71,1.3)))
for i in range(15):
    box(0,0,.97+i*.183,5.56,5.32,.174,tone(wood,rand(.69,1.1)))
for s in (-1,1):
    for t in (-1,1):
        box(2.69*s,2.62*t,2.2,.26,.27,2.86,cedar)
    for i in range(13):
        box(0,s*2.56,3.66+i*.2,5.4-i*.421,.18,.192,tone(cedar,rand(.75,1.3)))
    # Pitched panels and raised metal seams
    beam((0,0,6.29),(s*3.47,0,3.11),6.74,.18,oxide)
    for i in range(13):
        y = -3.25+i*.54
        beam((s*.02,y,6.43),(s*3.5,y,3.22),.044,.068,(.79,.14,.04))
    for y in (-3.39,3.39):
        beam((0,y,6.29),(s*3.5,y,3.07),.12,.21,birch)
    box(3.44*s,0,3.06,.16,6.92,.18,iron)
    # Side windows and porch rail
    for y in (-1.18,1.21):
        box(s*2.795,y,2.29,.095,1.51,1.53,birch)
        box(s*2.86,y,2.29,.063,1.31,1.33,glass)
        box(s*2.902,y,2.29,.048,.067,1.32,iron)
        box(s*2.902,y,2.53,.048,1.31,.073,iron)
    for x in (.99,1.78,2.68):
        box(s*x,-3.71,1.32,.131,.131,1.05,cedar)
    box(s*1.86,-3.71,1.87,1.95,.17,.13,wood)
    beam((s*1,-3.71,.99),(s*2.69,-3.71,1.78),.095,.091,wood)
    beam((s*1,-3.72,1.78),(s*2.69,-3.72,.99),.096,.09,wood)
box(0,0,6.36,.24,6.92,.17,iron)
box(1.58,1.47,5.75,.66,.72,3.13,(.24,.223,.2))
for h in (7.13,7.51):
    box(1.58,1.47,h,.88,.92,.15,iron)
box(1.58,1.47,7.28,.48,.48,.44,cedar)
for x,z,w,h in [(-1.62,2.31,1.36,1.49),(1.62,2.31,1.36,1.49),(0,4.44,1.14,1.11)]:
    box(x,-2.69,z,w+.21,.15,h+.21,birch)
    box(x,-2.78,z,w,.068,h,glass)
    box(x,-2.84,z,.078,.06,h,iron)
    box(x,-2.84,z+.1,w,.06,.078,iron)
    box(x,-2.82,z-h/2,w+.36,.31,.099,cedar)
box(0,-2.69,2,1.46,.16,2.41,cedar)
box(0,-2.79,2,1.19,.09,2.19,oxide)
box(0,-2.85,2.43,.83,.05,.87,(.99,.56,.154))
box(.43,-2.89,1.82,.18,.14,.065,birch)
for j in range(5):
    box(0,-4.98+.25*j,.024+.18*j,1.76,.29,.14,wood)
for x in (-.71,.71):
    beam((x,-5.14,-.12),(x,-3.76,.69),.13,.22,cedar)
for j in range(4):
    for i in range(5-j):
        x=3.12+.24*i+.12*j
        z=.18+j*.21
        beam((x,-2.76,z),(x,-1.43,z),.241,.24,cedar,7)
        beam((x,-2.78,z),(x,-2.75,z),.18,.18,tone(birch,rand(.45,.95)),7)
finish('refuge',-8,0)

# Galvanised weather mast on a stone plinth. Its striped sleeve is visible
# from the last ford. Four tapering legs surround a maintenance ladder.
def ledge(x,y,z,rx,ry,h,n,c,tilt):
    outline = [(cos(i*tau/n)*rand(.83,1.09),sin(i*tau/n)*rand(.87,1.08),rand(-.09,.09)) for i in range(n)]
    prev = None
    for t,scale,light in [(0,.9,.34),(.64,1,.73),(1,.76,1.14)]:
        ring = [vert((x+rx*(u*scale+.11*t),y+ry*v*scale,z+h*(t+w+tilt*u)),tone(c,light*rand(.84,1.13))) for u,v,w in outline]
        if prev: join(prev,ring)
        else: faces.append(ring[::-1])
        prev = ring
    faces.append(prev)

for i in range(4):
    ledge(0,0,-.97+.46*i,3.4-i*.45,2.64-i*.3,1.01,9,(.28,.288,.29),.06)
box(0,0,1.71,3.32,3.23,.18,snow)
def corner(i,j):
    w = 1.19-.128*j
    return (w*(1 if i%4 in (0,1) else -1), w*(1 if i%4 in (1,2) else -1),1.68+1.83*j)
for j in range(7):
    c = signal if j%2==0 else snow
    for i in range(4):
        beam(corner(i,j),corner(i,j+1),.155,.155,c)
        beam(corner(i,j),corner(i+1,j),.107,.107,iron)
        beam(corner(i,j+j%2),corner(i+1,j+1-j%2),.083,.083,c)
box(0,0,14.52,2.03,2.03,.18,iron)
for s in (-1,1):
    box(s*.29,0,8.19,.058,.058,13.37,iron)
for i in range(32):
    box(0,0,1.97+i*.39,.61,.065,.055,iron)
beam((0,0,14.5),(0,0,18),.148,.148,birch,8)
beam((0,0,17.97),(0,0,18.32),.26,.26,signal,8)
for i in range(7):
    def sleeve(t):
        r = .58-.049*t
        return [vert((.18+t*.52,r*cos(a),17.31-.031*t*t+r*sin(a)),signal if i%2==0 else snow) for a in [k*tau/10 for k in range(10)]]
    join(sleeve(i),sleeve(i+1))
for i in (-1,1):
    beam((0,0,17.3),(.19,0,17.31+i*.58),.034,.034,iron)
finish('station',5,7)

# Corrugated trail pennant with a split fly, sewn chevrons and reflective bands.
beam((0,0,-.28),(0,0,2.74),.097,.097,iron,7,.76)
for z,c,w,h in [(.13,iron,.18,.44),(.67,signal,.112,.34),(.93,snow,.11,.11),
                (1.12,snow,.11,.11),(1.97,birch,.105,.071),(2.66,birch,.105,.071),(2.76,signal,.127,.125)]:
    beam((0,0,z-h/2),(0,0,z+h/2),w,w,c,7)
def pennant(gate):
    for u,v,c in [(0,.09,iron),(.09,.32,signal),(.32,.43,snow),(.43,.51,signal),(.51,.62,snow),(.62,.77,signal),(.77,1,signal)]:
        pigment = ((1,1,1) if c==signal else iron) if gate else c
        def seam(t,j):
            x = t*1.13 + (-.128 if j==1 and .2<t<.7 else -.21 if j==1 and t==1 else 0)
            return vert((x,.114*sin(x*7.1)+x*.135,2.02+.294*j-.105*x+.038*sin(8*x)),tone(pigment,.86+.13*j))
        left,right = [[seam(t,j) for j in range(3)] for t in (u,v)]
        for j in range(2):
            faces.append((left[j],right[j],right[j+1],left[j+1]))
pennant(False)
finish('pennant',0,-4)
pennant(True)
finish('gate',0,-5)

# Interlocking angular blocks. Offset the cap along a fracture plane,
# chip individual corners, and shade the buried faces and shaded joints.
def block(x,y,rx,ry,height,yaw,lean,tint,n=7,foot=1.55):
    angles = [(j+rand(-.23,.23))*tau/n for j in range(n)]
    outline = [(cos(a)*rand(.83,1.05),sin(a)*rand(.81,1.06),rand(-.13,.13)) for a in angles]
    last = None
    for t,r,ao in [(-1.1,.84,.28),(.18,1,.58),(.76,.91,.82),(1,.64,1.04)]:
        ring = []
        for u,v,chip in outline:
            a = rx*(u*r + lean*t + rand(-.038,.038))
            b = ry*(v*r + .09*t + rand(-.032,.032))
            z = height * (t + chip + .17*u - .09*v)
            ring.append(vert((x+a*cos(yaw)-b*sin(yaw),y+a*sin(yaw)+b*cos(yaw),z),
                             tone(tint,ao*rand(.84,1.11))))
        if last: join(last,ring)
        elif foot:
            # Root every fragment in the shared buried core. On a convex
            # ridge the downhill blocks can otherwise hang beyond the bank.
            for idx in ring:
                px,py,pz = points[idx]
                points[idx] = (.68*px,.68*py,pz)
            toe = vert((0,0,-foot),tone(tint,.22))
            for i in range(n):
                faces.append((ring[i],ring[i-1],toe))
        else: faces.append(ring[::-1])
        last = ring
    faces.append(last)

# The central block and its cleaved neighbours share a collision footprint.
block(-.19,.11,.81,.72,.92,.32,.17,(1.02,1,.98),9)
block(.51,-.24,.49,.65,.61,.38,.19,(.82,.84,.86))
block(-.32,-.63,.51,.31,.41,.31,.14,(.91,.94,1),6)
finish('tor',2,-4)

# A low fan of fallen shards. Different elongations and chipped edges
# keep individual chips legible from the wheel camera.
for x,y,r in [(0,0,.57),(-.58,.16,.37),(.52,.41,.31),(.12,-.6,.24),(-.59,-.32,.21)]:
    block(x,y,r,r*rand(.5,.83),r*rand(.55,.91),rand(-.6,.74),.16,
          tone((.96,.95,1),rand(.74,1.17)),5,foot=0)
finish('talus',4.5,-4)

# Clumps of folded leaves, bent seed heads and dwarf fireweed.
for j in range(5):
    x,y = rand(-.27,.27),j*.38-.76
    for i in range(7):
        a=i*2.4+j
        dx,dy=cos(a),sin(a)
        w,h,r=rand(.031,.072),rand(.17,.57),rand(.14,.47)
        c=rand(.7,1.19)
        a0=vert((x-w*dy,y+w*dx,-.136),(.045,.074,.028))
        a1=vert((x+w*dy,y-w*dx,-.136),(.071,.116,.039))
        mid=vert((x+.4*r*dx,y+.4*r*dy,h*.71),tone((.29,.38,.078),c))
        tip=vert((x+r*dx+.07,y+r*dy,h),tone((.61,.6,.16),c))
        faces.extend(((a0,a1,mid),(a1,tip,mid),(mid,tip,a0)))
    for k in range(2):
        h=rand(.46,.81)
        p=vert((x-.023,y,-.11),cedar)
        q=vert((x+.023,y,-.11),wood)
        b=vert((x+.09,y,h),birch)
        faces.append((p,q,b))
        c=(.78,.097,.17) if j==2 else (.93,.62,.18)
        faces.append((vert((x+.04,y,h-.074),c),vert((x+.15,y,h-.074),c),vert((x+.12,y+.056,h+.104),tone(c,1.41))))
finish('meadow',-.9,-4)

# Overlapping sheets split along vertical joints. The broad axis runs
# along the contour. Sink the foot deep enough to wrap convex slopes.
for x,y,w,d,h in [(-3.9,.42,1.62,1.53,2.53),(-1.98,.11,1.34,1.73,4.02),
                  (.07,.26,1.91,2.16,4.76),(2.55,.34,1.39,1.62,3.32),
                  (3.89,.14,1.08,1.42,1.82),(-.87,-1.36,1.36,.99,1.71)]:
    block(x,y,w,d,h,rand(-.22,.22),.28,tone((.91,.95,1),rand(.72,1.16)),6,foot=6.5)
finish('scarp',-7,10)
(root/'src/render/generated/granite.json').write_text(json.dumps(models,separators=(',',':'))+'\n')
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.shading.color_type='VERTEX'
        area.spaces.active.region_3d.view_distance=31
        area.spaces.active.region_3d.view_location=(0,1,4)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/granite-pass.blend'),compress=True)
