"""Build the editable map library and its compact Y-up meshes.
nice -n 15 blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-map-details.py
"""
from pathlib import Path
from math import sin, cos, pi, tau
from mathutils import Vector
import bpy
import json
import random

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
rng = random.Random(48216)
rand = rng.uniform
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


def finish(name):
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
    obj.location = ((order%5-2)*9,(order//5-2)*8,0)
    # Display the small specimens at twice life size in the collection.
    if order < 10:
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


def slab(x,y,w,d,h,profile,colors,n=7,base=0):
    # Carry the same fractures from the scree apron to the overhanging lip.
    axes = [(cos(i*tau/n)*rand(.79,1.07),sin(i*tau/n)*rand(.79,1.07)) for i in range(n)]
    last = []
    for j,(level,r) in enumerate(profile):
        ring = [(x+w*(a*r+.17*level),y+d*b*r,base+h*(level+.083*a-.058*b)) for a,b in axes]
        if j:
            for i in range(n):
                face([last[i-1],last[i],ring[i],ring[i-1]],colors[j-1])
        last = ring
    face(last,colors[-1])


def blades(x,y,size,count,tones):
    for i in range(count):
        a = i*2.4
        u = Vector((cos(a),sin(a),0))
        w = Vector((-sin(a),cos(a),0))*rand(.012,.034)*size
        b = Vector((x,y,-.12*size))+u*rand(.02,.16)*size
        h = Vector((0,0,size*rand(.48,1.21)))
        tip = b+h+u*rand(.16,.51)*size
        knee = b+h*.72+u*.097*size
        face([b-w*.5,b+w*.5,knee+w,knee-w],tones[0])
        face([knee-w,knee+w,tip],rng.choice(tones[1:]))


def blossom(x,y,h,color):
    a = rand(0,tau)
    base = Vector((x,y,-.16))
    top = Vector((x+.17*cos(a),y+.17*sin(a),h))
    face([base,base+Vector((.02,.02,0)),top], '556637')
    for i in range(5):
        t = a+i*tau/5
        p = top+Vector((cos(t)*.082,sin(t)*.082,rand(.022,.09)))
        w = Vector((-sin(t)*.047,cos(t)*.047,0))
        face([top,p-w,p+w], color)
    face([top+Vector((.037*cos(t),.037*sin(t),.031)) for t in (0,2.1,4.2)],'f6b638')


granite = ['464646','858275','b2aa93']
shale = [(-.48,1),(.57,.89),(.9,.61)]
for x,y,s in [(-.41,0,.64),(.12,.07,.89),(.53,-.16,.53)]:
    blades(x,y,s,7,['48502a','a0ad4b','bfc35a','657832'])
for i in range(7):
    blossom(rand(-.59,.58),rand(-.21,.21),rand(.44,.89),['fff3be','f04a21','fa6a25'][i%3])
finish('poppies')

for i in range(14):
    x,y,h = rand(-.67,.67),rand(-.32,.32),rand(.67,1.16)
    top = Vector((x+.14,y,h))
    face([(x-.016,y,-.18),(x+.016,y,-.18),top],'b68e35')
    w = Vector((.032,.017,0))
    face([top,top+w+Vector((.05,0,.115)),top+Vector((.11,0,.27)),top-w+Vector((.05,0,.13))],
         rng.choice(['f6d072','eca93a','e9be61']))
blades(.1,0,.67,10,['86662d','edc755','bb963a'])
for i in range(3):
    blossom(rand(-.54,.54),-.26,rand(.4,.76),'676ed2')
finish('wheat')

slab(0,0,.65,.46,.49,shale,granite)
slab(.45,-.16,.37,.25,.23,shale,granite,5)
blades(-.42,-.2,.64,9,['364626','97a54c','648242'])
for i in range(4):
    blossom(rand(-.55,-.26),-.25,rand(.48,.75),'ffbf36')
finish('saxifrage')

slab(0,.06,.78,.45,.8,[(-.42,1),(.5,.87),(.62,.97),(.96,.64)],
     ['4d5d6c','899eae','bcd7e4','f7fafb'])
slab(.61,-.22,.38,.35,.42,shale,['516171','bfd5e2','f6ffff'],5)
blades(-.51,-.19,.51,6,['525147','8e9184','d8dbcd'])
finish('frost')

for dry in (False,True):
    slab(-.31,.18,.41,.36,.37,shale,['56392b','aa5334','dd9260'] if dry else granite,5)
    for i in range(6):
        a = i*tau/6
        u = Vector((cos(a),sin(a),0))
        v = Vector((-sin(a),cos(a),0))
        b = Vector((.15,-.12,-.14))
        end = b + .52*u + Vector((0,0,rand(.55,1)))
        face([b-v*.035,b+v*.035,end], '764d29' if dry else '456339')
        for j in range(3):
            p = b.lerp(end,.38+j*.17)
            for sign in (-1,1):
                tip = p+v*sign*(.185-j*.029)+u*.14
                tone = ['cd5624','f2a633','ffa82c'] if dry else ['417235','6a9837','acd15e']
                face([p,tip,p.lerp(end,.29)],tone[j])
    finish('bracken' if dry else 'ferns')

for name,palette,tones in [
    ('agave',['7e4227','ba6842','dc9951'],['3c543b','92ac64','acba7c']),
    ('scoria',['292329','514441','846654'],['584433','b19652','edac5c']),
    ('strata',['853c2a','b9613f','f5b576'],['724735','ac8245','d5a260'])]:
    slab(-.24,0,.6,.41,.53,[(-.54,1),(.51,.83),(.72,.92),(.93,.73)],palette+[palette[-1]],6)
    slab(.34,.24,.34,.27,.29,shale,palette,5)
    blades(.4,-.16,.84 if name=='agave' else .58,13,tones)
    finish(name)

for x,y,s in [(-.26,.03,1.14),(.26,-.1,.83)]:
    blades(x,y,s,10,['45502c','98a449','c1b953','77984a'])
    for i in range(3):
        a = (x+rand(-.18,.18),y,-.13)
        b = (a[0]+.12,a[1]+rand(-.18,.18),s*rand(.9,1.31))
        face([a,(a[0]+.023,y,-.13),b],'636a33')
        stem(b,(b[0]+.02,b[1],b[2]+.24),.038,'783d24',4,'d7aa66')
finish('cattails')

# Mid-distance features. Long foundations bury into graded banks.
for k in range(3):
    y,z = [(-.39,.53),(.56,.53),(.06,1.42)][k]
    stem((-.82,y,z),(.82,y,z),.58,'bc813c',12,'e5b461')
    for x in (-.54,.54):
        stem((x,y,z),(x+.038,y,z),.595,'77522b',12)
    for r in (.43,.22):
        stem((-.834,y,z),(-.826,y,z),r,'ad7837',9,'ce943d' if r>.3 else 'e4b262')
finish('bales')

for x in (-2.75,0,2.75):
    box((x,0,.33),(.23,.25,2.26),'755137')
    box((x,0,1.41),(.258,.282,.14),'c6a779')
for j in (0,1):
    for x in (-1.37,1.37):
        box((x,-.15,.55+.62*j),(2.78,.092,.173),'a87c50' if j else '815a39')
for x in (-2.1,.21,1.83):
    blades(x,-.34,.76,6,['474527','b2aa50','9d9d44'])
finish('pasture')

for row in range(3):
    for k in range(4-row):
        x = (k-(3-row)/2)*.55
        z = .21+row*.47
        stem((x,-1.36+rand(-.2,.2),z),(x,1.3+rand(-.22,.22),z),.28,
             rng.choice(['63402d','75472c','513c30']),7,'d49d62')
for side in (-1,1):
    box((side*1.15,-.66,.36),(.17,.18,1.98),'604435')
finish('cordwood')

for name,colors in [('butte',['813b2a','af5634','d5854a','97462e','e5a66d']),
                    ('basalt',['30282d','51423b','8b6052','604a42','b58d6b']),
                    ('serac',['334756','55768a','7196a7','b9dce9','f0fbff'])]:
    for x,y,w,h in [(-.47,.41,1.61,4.9),(1.17,-.1,1.13,2.65),(-1.58,-.53,.94,1.47),(.2,-1.17,.84,.93)]:
        profile = [(-.53,1.17),(.21,.94),(.64,.64),(.73,.77),(.98,.69)]
        if name == 'serac':
            profile = [(-.64,1.17),(.16,1.04),(.55,.74),(.83,.55),(.96,.34)]
            w *= 1.21
            h *= .72
        slab(x,y,w,w*.85,h,profile,colors,7)
    if name == 'serac':
        for x,y,h in [(-.9,-.93,2.37),(.91,-.68,1.8),(-1.59,.9,3.1),(.6,-1.49,.85)]:
            slab(x,y,.61,.52,h,[(-.74,1.13),(.46,.85),(.89,.47),(.98,.38)],colors[1:],5)
    finish(name)

for x,y,h in [(0,.13,3.47),(-.9,-.15,1.28)]:
    stem((x,y,-.52),(x,y,h),.24,'5b7f47',9,'a7b569',.75)
    stem((x,y,h),(x,y,h+.134),.18,'819958',9,'b6b866',.41)
    for side,t in [(-1,.45),(1,.62)]:
        joint = (x+.62*side,y,h*t+.17)
        stem((x,y,h*t),joint,.145,'507740',7)
        stem((joint[0],y,joint[2]-.09),(joint[0],y,joint[2]+.27*h),.145,'70904f',7,'c8c17b',.77)
        stem((joint[0],y,joint[2]+.27*h),(joint[0],y,joint[2]+.27*h+.08),.112,'91a35a',7,'dac279',.4)
slab(.64,-.17,.74,.49,.45,shale,['84452e','cd7443','efa769'])
finish('saguaro')

for j in range(3):
    a = j*2.31
    x,y = cos(a)*.68,sin(a)*.64
    stem((x,y,-.54),(x,y,4.25-j*.68),.122,'587340',7,'a09c4c',.65)
    for k in range(4):
        h = 1.02+(2.8-j*.63)*k/4
        stem((x,y,h),(x,y,h+.067),.13-.009*k,'b5b662',7)
    blades(x,y,1.23,7,['314e32','4e803d','86a64b'])
    for level in range(4):
        t = j*2.31 + level*2.4
        u = Vector((cos(t),sin(t),0))
        v = Vector((-sin(t),cos(t),0))
        origin = Vector((x,y,4.14-j*.68-level*.52))
        middle = origin + u*.63 + Vector((0,0,.31))
        stem(origin,middle,.048,'536832',4,taper=.39)
        for k in range(10):
            b = origin.lerp(middle,.13+k*.092)
            length = .39+.31*sin(k*2.7)**2
            bend = b+u*.24+v*.19*(-1)**k+Vector((0,0,.12))
            tip = bend + u*length*.52 + v*.27*(-1)**k - Vector((0,0,length*.72))
            col = ['477029','79a339','a3bc4d'][k%3]
            face([b,bend-v*.073,tip,bend+v*.073],col)
finish('bamboo')

# Scalloped canvas canopy and crossed trestle legs.
for x in (-1.51,1.51):
    for y in (-1.18,1.18):
        box((x,y,1.02),(.09,.09,2.98),'dcdbbe')
for j in range(4):
    a = [(-1.78,-1.44),(1.78,-1.44),(1.78,1.44),(-1.78,1.44)]
    p = Vector((*a[j-1],2.53))
    q = Vector((*a[j],2.53))
    for i in range(5):
        t = p.lerp(q,i/5)
        u = p.lerp(q,(i+1)/5)
        color = 'e96036' if i%2==0 else 'fff2c9'
        face([t,u,(0,0,3.66)],color)
        face([t,u,t.lerp(u,.5)-Vector((0,0,.34))],color)
box((0,0,.89),(2.86,1.27,.12),'e8b167')
for x in (-1,1):
    box((x,0,.27),(.19,1.12,1.2),'3d5558')
finish('marquee')

# Three low river islands, tapered ends below the waterline. Long axis is Y.
for name,colors in [('sandbar',['846442','c69858','d6b879']),('shelf',['814534','bd693d','eba063']),
                    ('reedbed',['584831','808242','abb555'])]:
    slab(0,0,1,1,1,[(-.42,1),(.39,.82),(.82,.4)],colors,7)
    finish(name)

# Venue pieces occupy the existing unit-box transforms. +X faces the track.
box((0,0,0),(.99,.99,.98),'526964')
for y in (-.48,.48):
    box((0,y,0),(1.012,.037,1.012),'293c3e')
for x in (-.49,.49):
    for z in (-.46,.46):
        box((x,0,z),(.035,1,.065),'273940')
for y in (-.32,0,.32):
    box((.507,y,.04),(.03,.238,.53),'899a8a')
    for z in (-.17,.24):
        box((.528,y,z),(.024,.19,.026),'415553')
    for k in range(3):
        box((.527,y,-.012+.052*k),(.018,.131,.023),'263939')
box((.533,.285,.368),(.018,.13,.095),'efa636')
finish('generator')

box((0,0,0),(.959,.966,.899),'af7848')
for y in (-.31,.31):
    box((0,y,0),(.982,.047,.935),'4c483d')
for x in (-.475,.475):
    for z in (-.39,.39):
        box((x,0,z),(.047,.99,.099),'d7a667')
    box((x*1.042,.088,.07),(.015,.234,.249),'e9dcb3')
    box((x*1.068,.088,.113),(.014,.167,.064),'483933')
finish('pallet')

# A folded seat shell uses 14 triangles, including the contrasting top rail.
profile = [(-.48,.81),(-.44,.65),(-.32,.04),(.39,.024),(.43,-.11),(-.31,-.16),(-.31,-.46),(.27,-.46)]
for i in range(7):
    a,h = profile[i]
    b,k = profile[i+1]
    face([(a,-.46,h),(a,.46,h),(b,.46,k),(b,-.46,k)],
         ['ffdc90','e6713b','c54a27','a53925','6e3830','293641','404956'][i])
finish('seat')

for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        area.spaces.active.shading.color_type = 'MATERIAL'
        area.spaces.active.region_3d.view_distance = 33
        area.spaces.active.region_3d.view_location = (0,2,0)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'art/map-details.blend'),compress=True)
(ROOT/'src/render/generated/map-details.json').write_text(json.dumps(library,separators=(',',':'))+'\n')
