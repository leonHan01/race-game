"""blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-pass.py
Local metres. X faces uphill, Y follows the road, Z is height over asphalt.
The river is level across its width while the deck and vault follow the grade.
"""
import bpy
from mathutils.bvhtree import BVHTree
from pathlib import Path
from math import pi, sin, cos, sqrt
from random import Random
import json

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
rand = Random(6201).uniform
parts = {}
points, faces, colors = [], [], []

def vertex(p, rgb, light=1):
    points.append(p)
    colors.append(tuple(c*light for c in rgb))
    return len(points)-1

def strip(a,b,closed=False):
    for i in range(0 if closed else 1,len(a)):
        faces.append((a[i-1],a[i],b[i],b[i-1]))

def box(x,y,z,w,d,h,rgb):
    rings = [[vertex((x+i*w/2,y+j*d/2,z+k*h/2),rgb,1 if k>0 else .58)
              for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]] for k in [-1,1]]
    strip(*rings,True)
    faces.extend([tuple(reversed(rings[0])),rings[1]])

def finish(name, offset):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(points,[],faces)
    mesh.update()
    assert not mesh.validate()
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    obj.location.x=offset
    layer=mesh.color_attributes.new('Surface','FLOAT_COLOR','POINT')
    for v,c in zip(layer.data,colors):
        v.color=(*c,1)
    material=bpy.data.materials.new(name)
    if not material.node_tree: material.use_nodes=True
    tree=material.node_tree
    node=tree.nodes.new('ShaderNodeVertexColor')
    node.layer_name='Surface'
    tree.links.new(node.outputs[0],tree.nodes.get('Principled BSDF').inputs['Base Color'])
    mesh.materials.append(material)
    mesh.calc_loop_triangles()
    parts[name]=dict(p=[round(v*1000) for p in points for v in p],
                     c=[round(c*1000) for rgb in colors for c in rgb],
                     i=[v for t in mesh.loop_triangles for v in t.vertices])
    print(name,len(mesh.loop_triangles))
    points.clear()
    faces.clear()
    colors.clear()
    return mesh

def outcrop(x,y,base,w,d,h):
    # Broken bedding planes with a moss cap and dark wet stone at the foot.
    n=8
    phase=rand(-.36,.36)
    for j,(t,r) in enumerate([(-.16,1.2),(.62,1),(.91,.87),(1,.57)]):
        ring=[]
        for i in range(n):
            a=i*2*pi/n+phase
            u,v=r*cos(a)*rand(.89,1.12),r*sin(a)*rand(.87,1.08)
            c=[(.072,.082,.089),(.199,.179,.153),(.267,.254,.218),(.146,.19,.078)][j]
            ring.append(vertex((x+w*(u+t*.13),y+d*v,base+h*(t+.082*u+.042*v+rand(-.04,.04))),c,rand(.77,1.19)))
        if j: strip(last,ring,True)
        last=ring
    faces.append(ring)

# Stone viaduct. Separate reveals around the arch and inset piers.
limestone=(.37,.33,.26)
slate=(.105,.124,.14)
amber=(1,.44,.048)
for y in range(-20,21,5):
    box(0,y,-.55,16.4,5, .9,slate)
for side in [-1,1]:
    x=side*7.88
    for y in range(-20,21,5):
        box(x,y,.12,.66,5,.54,limestone)
        box(x,y,.84,.21,5,.13,slate)
        box(x,y,1.14,.25,5,.12,slate)
        for j in [-2,0,2]:
            box(x,y+j,.77,.12,.12,.81,slate)
    for y in [-21,-14,-7,0,7,14,21]:
        box(x,y,.82,.63,.77,1.65,limestone)
        box(x,y,1.68,.83,.95,.16,slate)
        box(x,y,1.45,.66,.8,.18,amber)
    last=None
    for j in range(25):
        a=j*pi/24
        y=16*cos(a)
        z=-12.6+10.2*sin(a)
        ring=[vertex((x+side*dx,y,h),limestone,k) for dx,h,k in
              [(-1,z,.52),(.18,z,.87),(.18,z+.64,1.24),(-.13,z+.64,.58),(-.13,-.8,.98),(-1,-.8,.63)]]
        if last: strip(last,ring,True)
        last=ring
    for y in [-17,17]:
        box(side*7.12,y,-10,2.14,4.9,18,limestone)
finish('viaduct',0)

# Tunnel liner, recessed amber lamps and a faceted bedrock saddle.
def arch(width,height):
    return [(-width,-2)]+[(-width*cos(a*pi/18),4+height*sin(a*pi/18)) for a in range(19)]+[(width,-2)]

def hoop(y,w,h,rgb,k):
    return [vertex((x,y,z),rgb,k*(.76+.24*abs(x/w))) for x,z in arch(w,h)]

for j in range(-6,7):
    y=j*6
    light=.26+.62*(abs(j)/6)**4
    inner=hoop(y,8.9,6.4,(.28,.226,.18),light)
    if j>-6: strip(prev,inner)
    prev=inner
    outer=[]
    for i,(x,z) in enumerate(arch(1,1)):
        t=i/20
        base=abs(x)
        lift=1-(abs(y)/43)**3
        h=-13 if i in [0,20] else 3+sin(pi*t)*17+lift*(6+rand(-2,4))
        reach=base*(18+12*lift+rand(-2,2)) if h>0 else 35
        tint=(.12,.207,.068) if h>18 and rand(0,1)>.36 else (.206,.192,.17)
        outer.append(vertex(((1 if x>0 else -1)*reach,y,h),tint,rand(.51,1.36)))
    if j>-6: strip(outside,outer)
    outside=outer
    if abs(j)==6:
        strip(inner,outer)
    # Separate ribs avoid coplanar material changes along the curved liner.
    for side in [-1,1]:
        box(8.63*side,y,3.63,.34,1.7,.43,slate)
        box(8.4*side,y,3.63,.22,1.47,.24,(3.5,1.93,.53))
        if j<6:
            box(8.61*side,y+3,1.26,.14,6,.14,(.97,.53,.13))
    if abs(j)<6:
        strip(hoop(y-.21,8.65,6.2,slate,.74),hoop(y+.21,8.65,6.2,slate,.74))
for sign in [-1,1]:
    y=sign*36
    a=hoop(y,8.63,6.18,slate,.68)
    b=hoop(y+sign*1.5,8.63,6.18,limestone,.8)
    c=hoop(y+sign*1.5,10.01,7.59,limestone,1.27)
    d=hoop(y,10.01,7.59,limestone,.94)
    strip(a,b)
    strip(b,c)
    strip(c,d)
    for side in [-1,1]:
        box(side*10.4,y,2.66,2,4,6.2,limestone)
        box(side*10.4,y,5.91,2.43,4.4,.46,slate)
        for i in range(6):
            box(side*9.88,y+sign*2.06,.36+i*.62,.8,.17,.62,amber if i%2 else slate)
    for j in range(18):
        angle=(j+.5)*pi/18
        x=-9.28*cos(angle)
        z=4+6.88*sin(angle)
        box(x,y+sign*1.54,z,.32,.17,.25,slate)
    box(0,y+sign*1.58,10.86,1.3,.52,1.44,limestone)
    for side in [-1,1]:
        for i in range(6):
            outcrop(side*(15+i*2.32),sign*(34+rand(-2,1)), -9,rand(2.8,4.25),rand(4,7),rand(15,25)-1.2*i)
    for i in range(9):
        outcrop((i-4)*3.3,sign*27.5,13.9,rand(2.1,4),rand(4,5.7),rand(6,11))
    # Individual wedge stones key into the arch and catch light at
    # the entrance. A projecting cornice caps the cut in the hillside.
    for i in range(21):
        color=tuple(k*(1+.17*sin(i*53)) for k in limestone)
        loops=[]
        for reach,k in [(1.52,.54),(1.8,1)]:
            ring=[]
            for u,w,h in [(.026,8.79,6.31),(.975,8.79,6.31),(.975,10.06,7.66),(.026,10.06,7.66)]:
                a=(i+u)*pi/21
                ring.append(vertex((-cos(a)*w,y+sign*reach,4+h*sin(a)),color,k))
            loops.append(ring)
        strip(*loops,True)
        faces.append(loops[-1])
    box(0,y+sign*.71,12.24,22,1.6,.59,limestone)
    box(0,y+sign*.72,12.71,23.1,1.82,.42,slate)
finish('vault',67)

# Two drops over a faulted escarpment. Heights are shared between the
# water, the plunge pools and the exposed ledges on either side.
pool=(.016,.156,.172)
foam=(.83,.94,.96)
head=[(42,17.1,2),(31,15.6,3.65),(24,14.82,4.21),(20,14.44,4.68),(18.65,14.21,4.61)]
bench=[(17.12,5.58,4.36),(16.27,5.46,4.91),(15.24,5.14,5.14),(14.62,4.93,5.39)]
run=[(13.6,-5.32,5.7),(12.4,-5.62,6.1),(10.3,-6,6.46),(7.8,-6.55,6.14),
     (4.8,-7.16,5.52),(0,-7.5,5.4),(-6,-8,5.59),(-10,-8.4,5.56),
     (-12,-9,6),(-16,-10.3,5),(-20,-13.2,4.6),(-25,-14,4),(-30,-17,4.8),(-41,-25,4),(-54,-36,3.6)]

def water(x,y,z,white):
    k=min(1,max(0,white))
    return vertex((x,y,z),tuple(a+(b-a)*k for a,b in zip(pool,foam)),rand(.84,1.14))

def reach(profile,impact):
    for j,(x,z,w) in enumerate(profile):
        row=[]
        for i in range(17):
            t=(i-8)/8
            wave=sin(t*11+x*.91)+.43*cos(x*2-t*9)
            rapid=max(0,1-j*.45) if impact else 0
            bank=.22*abs(t)**4
            ripple=(.032+.097*rapid)*wave+rand(-.035,.035)
            white=bank+.61*rapid+.078*wave+rand(-.08,.16)
            if x<-11: white+=max(0,wave)*.15
            row.append(water(x+rand(-.095,.095),w*t+.43*sin(.26*x),z+ripple,white))
        if j: strip(prev,row)
        prev=row

reach(head,False)
reach(bench,True)
reach(run,True)

# Equal time steps give a ballistic centreline. Each thread contracts
# at the lip then tears into a wider fan just before it hits the pool.
def chute(x,y,z,drop,throw,drift,r,lanes):
    duration=sqrt(2*drop/9.81)
    speed=throw/duration
    flow=[rand(-.22,.21) for _ in range(lanes+1)]
    for j in range(11):
        f=j/10
        t=f*duration
        row=[]
        for i in range(lanes+1):
            a=i*2/lanes-1
            drag=flow[i]
            spread=r*(1-.16*sin(f*pi)+.49*f*f)
            u=x-speed*t+(.15+.72*f)*drag+.17*a*a
            v=y+drift*f+a*spread+rand(-.108,.108)*(.12+f)+sin(9*f+i)*.058
            h=z-4.905*t*t+rand(-.071,.071)
            white=.21+.47*f+drag+.14*abs(a)+rand(-.18,.22)
            row.append(water(u,v,h,white))
        if j: strip(prev,row)
        prev=row

for jet in [(19.02,-1.07,14.38,9.28,3.21,-.56,2.28,10),
            (19.22,2.41,14.39,9.37,2.96,.76,1.19,6),
            (19.09,-4.06,14.38,9.35,2.72,.41,.32,3),
            (15.12,-3.74,5.16,11.17,3.49,-.65,.98,5),
            (15.07,-1.46,5.19,11.17,3.68,.21,.54,4),
            (15.08,1.19,5.19,11.14,3.14,.82,1.84,8),
            (15.02,4.37,5.17,11.2,2.71,-.37,.42,3)]:
    chute(*jet)

# Narrow broken streamers pick up light against the dark wet recess.
for x,z,drop in [(19.12,14.4,9.4),(15.16,5.2,11.2)]:
    for i in range(12):
        start=rand(-4.38,4.31)
        end=start+rand(-.91,.91)
        reach_x=rand(3.39,4.52)
        for j in range(7):
            t=.16*(i%3)+j/6*(1-.16*(i%3))
            u=x-reach_x*t
            v=start+(end-start)*t+.054*sin(j*4+i)
            h=z-drop*t*t
            width=rand(.014,.061)*(.32+1.6*t*t)
            pair=[water(u,v+s*width,h,rand(.62,1)) for s in [-1,1]]
            if j: strip(prev,pair)
            prev=pair

# Jagged foam rings and splashes, merged with the water draw.
for x,z in [(15.73,5.32),(11.51,-5.76)]:
    for j in range(38):
        y=rand(-4.89,4.89)
        xx=x+rand(-.62,.62)
        height=rand(.14,.77)
        row=[]
        for k in range(6):
            a=k*pi/3
            row.append(water(xx+cos(a)*rand(.29,.78),y+sin(a)*rand(.32,.91),z+rand(-.11,.12),rand(.38,.86)))
        peak=water(xx-.08,y+.06,z+height,1)
        for k in range(6): faces.append((row[k-1],row[k],peak))
finish('cascade',0)
# Two curtains of fine spray. Vertex opacity falls to zero on every edge.
# The renderer stirs their interior with its existing weather noise.
opacity=[]
for x,z in [(14.3,5.15),(10.52,-5.62)]:
    for i in range(19):
        y=(i-9)*.76
        row=[]
        for h,alpha in [(-1,0),(0,.42),(.63,.69),(1.47,.46),(2.4,.19),(3.7,0)]:
            u=x+(.55*cos(y*1.07)+.32*sin(y*3.6))+.16*h
            v=z+h*(.91+.28*sin(y*.79)+.18*cos(y*2))
            row.append(vertex((u,y,v),(.8,.917,.955)))
            opacity.append(round(255*alpha*max(0,1-(y/6.84)**4)))
        if i: strip(prev,row)
        prev=row
finish('spray',0)
parts['spray']['opacity']=opacity

# Bake repeating, warped streaks and bubbles as linear data. One small
# shared tile, with separate spatial frequencies along and across the fall.
import numpy as np
rng=np.random.default_rng(62159)
v,u=np.mgrid[0:256,0:256]/256
def noise(x,y,w,h):
    g=rng.standard_normal((h,w))
    x,y=x*w,y*h
    a,b=np.floor(x).astype(int),np.floor(y).astype(int)
    fx,fy=x-a,y-b
    fx,fy=fx*fx*(3-2*fx),fy*fy*(3-2*fy)
    def sample(j): return (1-fx)*g[j%h,a%w]+fx*g[j%h,(a+1)%w]
    return (1-fy)*sample(b)+fy*sample(b+1)
warp=u+.019*noise(u,v,6,3)+.004*noise(u,v,27,9)
jet=.49+.164*noise(warp,v,34,5)+.094*noise(warp,v,84,12)+.071*noise(warp,v,153,31)
churn=.48+.21*noise(u,v,11,13)+.11*noise(u,v,32,26)+.087*noise(u,v,80,63)
flecks=.44+.16*noise(u,v,114,101)+.12*noise(u,v,201,201)
img=bpy.data.images.new('Cascade detail',256,256,alpha=False)
img.colorspace_settings.name='Non-Color'
img.pixels.foreach_set(np.clip(np.stack((jet,churn,flecks,np.ones_like(v)),axis=-1),0,1).astype(np.float32).ravel())
img.filepath_raw=str(root/'public/scenery/cascade.png')
img.file_format='PNG'
img.save()
img.pack()


# Sculpt connected ribs instead of isolated pillars. A shared cross-section
# follows the two steps behind the water, broadening into wooded shoulders.
section=[(10.8,-15),(11.9,-5.8),(13.5,-1.8),(13.8,1.3),(14.9,1.65),
         (14.72,4.25),(15.03,4.59),(17.34,4.91),(17.68,8.12),
         (18.58,8.44),(18.33,12.88),(19.12,13.83),(22,14.11),
         (29,14.56),(37,15.32),(44,19),(51,20),(56,-16)]
shelves=[]
for j in range(53):
    y=(j-26)*.99
    side=abs(y)
    channel=min(1,max(0,(side-3.9)/3.9))
    edge=min(1,max(0,(side-16)/9))
    fold=sin(y*.54)+.59*sin(y*1.16+.92)+.31*cos(y*2.81)
    seam=1.2*sin(y*.3+.43)+.097*y
    row=[]
    for k,(x,z) in enumerate(section):
        shoulder=channel*(1-edge)
        ridge=sin(.72*x+.29*y)+.56*cos(y*.58-.31*x)
        xx=x+channel*(.64*fold+.49*ridge+rand(-.21,.21))
        xx=max(9.51,xx)
        yy=y+rand(-.29,.29)
        h=z+channel*(seam+.51*ridge+rand(-.24,.24))
        h+=shoulder*(.31+.69*min(1,k/11))*(5.9+1.19*fold)
        h+=edge*(min(z,1)-z)*.75
        if k in (0,17): h=-21
        wet=side<5.25
        ledge=k in (4,6,7,9,11,12,13,14,15,16)
        rgb=(.063,.084,.082) if wet else (.192,.181,.159)
        if ledge and not wet: rgb=(.098,.167,.056) if k>=11 or ridge>0 else (.264,.249,.21)
        brightness=(.51 if k in (0,3,5,8,10) else 1.04)*rand(.74,1.16)
        row.append(vertex((xx,yy,h),rgb,brightness))
        if ledge and 7<side<20 and k in (6,11,13,15) and rand(0,1)<.51:
            shelves.append((xx,yy,h))
    if j: strip(prev,row)
    if j in (0,52):
        base=vertex((33,yy,-22),(.1,.09,.08))
        for k in range(1,len(row)): faces.append((row[k-1],row[k],base))
    prev=row

# Wide plates of fractured local stone. Each cap slopes along the
# bedding, shares a buried toe, and receives different cavity shading.
def ledge_rock(x,y,z,w,d,h):
    phase=rand(-.4,.4)
    for k,(t,scale) in enumerate([(-1.42,1.13),(.46,1),(.95,.73)]):
        ring=[]
        for i in range(7):
            a=i*2*pi/7+phase
            u=cos(a)*scale*rand(.84,1.16)
            v=sin(a)*scale*rand(.82,1.13)
            color=[(.045,.056,.054),(.15,.15,.137),(.32,.305,.269)][k]
            if k==2 and abs(y)>5 and z>2 and sin(y+x)>.2: color=(.129,.17,.069)
            ring.append(vertex((x+w*(u+.13*t),y+d*v,z+h*(t+.21*u+.18*v+rand(-.086,.09))),color,rand(.68,1.23)))
        if k: strip(last,ring,True)
        last=ring
    faces.append(ring)

for y in range(-20,22,2):
    if abs(y)<5: continue
    for x,z in [(14.16,1.4),(17.39,7.6),(20.21,13.6)]:
        foot=z+.094*y+1.42*sin(.31*y)+rand(-1.4,1.4)
        ledge_rock(x,y+rand(-.92,.92),foot,rand(1.29,2.53),rand(2.27,3.64),rand(1.03,2.7))
for pos in [(20,1.54,13.85,2,.61,1.18),(19,-3.47,13.81,1.8,.54,1.24),
            (15.67,-2.42,4.48,1.48,.75,1.43),(15.72,3.39,4.73,1.68,.9,1.27),
            (16.33,-.24,4.62,1.71,.6,1.04),(17.59,3.3,9.38,.96,1.67,.74)]:
    ledge_rock(*pos)
# The downstream channel sinks back into the valley terrain.
for j,(x,z,w) in enumerate(run):
    row=[]
    for i in range(-5,6):
        a=abs(i)
        k=[0,.74,1,1.14,1.56,2.7][a]
        lift=[-1.35,-.85,.08,.64,1.68,4][a]
        tint=(.073,.109,.107) if a<3 else (.234,.218,.189) if a<5 else (.112,.165,.066)
        y=(1 if i>=0 else -1)*k*w+.43*sin(.26*x)
        row.append(vertex((x+rand(-.26,.26),y,z+lift+rand(-.21,.24)),tint,rand(.74,1.26)))
    if j: strip(prev,row)
    prev=row
    for k in [0,-1]:
        x0,y0,z0=points[row[k]]
        toe=vertex((x0,y0*1.28,z0-36),(.09,.083,.066))
        if j: faces.append((previous[k],row[k],toe,feet[k]))
        if k==0: left=toe
    feet={0:left,-1:toe}
    previous=row
for side in [-1,1]:
    for x,z,w in run:
        if abs(x)<10: continue
        for _ in range(2):
            ledge_rock(x+rand(-.84,.84),side*w*rand(.67,1.18),z-.14,rand(.46,1.55),rand(.48,1.9),rand(.42,1.23))
# Sample the final triangles, including stones that cover the original
# planting locations. This runs once in Blender, never on a race frame.
channel=finish('channel',0)
surface=BVHTree.FromPolygons([v.co for v in channel.vertices],
                             [tuple(t.vertices) for t in channel.loop_triangles],all_triangles=True)
for side in [-1,1]:
    for j in range(17):
        shelves.append((12.8+1.34*sin(j*2.4+side),side*(6.4+j*.86),0))
        shelves.append((14.86+.81*cos(j*1.8),side*(6.7+j*.88),0))
    for x,z,w in run:
        if -31<x<=-10:
            shelves.extend([(x,side*w*1.39,z),(x-.83,side*w*1.68,z)])
roots=[]
for x,y,_ in shelves:
    hit,n,_,_=surface.ray_cast((x,y,40),(0,0,-1))
    if hit is None or abs(n.z)<.56 or (x>0 and hit.z<-1): continue
    if all((p-hit).length_squared>1.24 for p in roots): roots.append(hit)

# Keep planting sockets in the very same frame as the bent waterfall.
# They are consumed by the existing tree and understory instance batches.
parts['shelves']=[[round(c*1000) for c in p] for p in sorted(roots,key=lambda p:p.y)]

# Compact fern rosette, narrow leaves and spires of alpine flowers.
# Deliberately use less geometry than the old single 286-triangle fern.
for i in range(8):
    a=i*2.4
    radius=rand(.63,1.23)
    h=rand(.53,1.15)
    def shoot(t,side,lum):
        x,y=t*radius,side*radius
        z=h*(1.85*t-1.3*t*t)-.11-abs(y)*.5
        return vertex((x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z),(.4+.52*t,.51+.86*t,.36+.14*t),lum)
    strip([shoot(j/3,-.025,.52) for j in range(4)],[shoot(j/3,.025,.86) for j in range(4)])
    for j in range(5):
        t=.11+.149*j
        for side in [-1,1]:
            faces.append((shoot(t,0,.42),shoot(t+.21,side*(.27-.224*t),1.29),shoot(t+.16,0,.73)))
for j in range(5):
    x,y,h=rand(-.53,.55),rand(-.58,.49),rand(.63,1.13)
    col=(.44,.83,.5)
    faces.append((vertex((x-.036,y,-.17),col),vertex((x+.036,y,-.17),col),vertex((x+.087,y+.063,h),col)))
    bloom=(3.1,1.23,7.2) if j<3 else (4.6,2.19,.93)
    for i in range(3):
        a=i*2*pi/3
        q,r=.085*cos(a),.085*sin(a)
        faces.append((vertex((x+.06-q,y+.04-r,h-.17),bloom,.59),
                      vertex((x+.06+q,y+.04+r,h-.21),bloom,.89),
                      vertex((x+.13,y+.074,h+.08),bloom,1.21)))
finish('fern',94)

# Woody stems and leaf sprays give a broken silhouette against pale rock.
for j in range(11):
    a=j*2.39996
    r=rand(.29,1.23)
    x,y=r*cos(a),r*sin(a)
    h=rand(1.25,2.12)-r*.58
    bark=(.52,.26,.17)
    for angle in [0,pi/2]:
        dx,dy=.066*cos(angle),.066*sin(angle)
        faces.append((vertex((x*.25-dx,y*.25-dy,-.42),bark),vertex((x*.25+dx,y*.25+dy,-.42),bark),
                      vertex((x,y,h),bark)))
    for k in range(9):
        angle=k*2.4+a
        f=k/9
        size=rand(.23,.52)*(1-.32*f)
        dx,dy=cos(angle)*size,sin(angle)*size
        u,v,z=x*(.61+.39*f),y*(.61+.39*f),h*(.41+.54*f)
        tint=(.54+.63*f,.79+.72*f,.53+.19*f)
        mid=vertex((u,v,z),tint,.39)
        tip=vertex((u+dx,v+dy,z+size*.47),tint,1.39)
        for s in [-1,1]:
            elbow=vertex((u+dx*.54-dy*.52*s,v+dy*.54+dx*.52*s,z+size*.84),tint,rand(.66,1.15))
            faces.append((mid,elbow,tip))
finish('brush',99)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/pass.blend'),compress=True)
(root/'src/render/generated/pass.json').write_text(json.dumps(parts,separators=(',',':'))+'\n')
