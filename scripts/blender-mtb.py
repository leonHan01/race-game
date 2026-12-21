"""blender -b -t 1 -P scripts/blender-mtb.py -- --model mtb-beam --thumbnail
Use --thumbnail-only to refresh a catalogue render without writing any models.
Metres, +Y forward. Each moving part exports as one vertex-coloured primitive.
"""
import bpy
import math
import sys
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
model = sys.argv[sys.argv.index('--model')+1] if '--model' in sys.argv else 'mtb'
xc, enduro, fat = model == 'mtb-xc', model == 'mtb-enduro', model == 'mtb-fat'
truss, beam, arc = model == 'mtb-truss', model == 'mtb-beam', model == 'mtb-arc'
reign = model == 'mtb-reign'
big_nine = model == 'mtb-big-nine'
p8 = model == 'mtb-p8'
p10, p9, k3 = model == 'mtb-mu-p10', model == 'mtb-mu-p9', model == 'mtb-k3'
dolphin = p10 or p9
folding = p8 or dolphin or k3
if folding:
    # Half wheelbase, outside radius and cassette size in the riding pose.
    base, tyre_r, gears = {
        'mtb-p8': (.52,.254,8), 'mtb-mu-p10': (.535,.254,10),
        'mtb-mu-p9': (.495,.21,9), 'mtb-k3': (.46,.178,3),
    }[model]
stump, zaskar, super_v = model == 'mtb-stumpjumper', model == 'mtb-zaskar', model == 'mtb-super-v'
klein, trek, proflex = model == 'mtb-attitude', model == 'mtb-y33', model == 'mtb-857'
san, atx, duke = model == 'mtb-san-andreas', model == 'mtb-atx770', model == 'mtb-duke600'
classic_rigid_rear = klein or atx or duke
classic_suspended = trek or proflex or san
classic = stump or zaskar or super_v or classic_rigid_rear or classic_suspended
disc_brakes = san or atx or duke
if classic:
    base, tyre_r = .54, .33
race_kit = arc or reign or big_nine or folding or classic
sculpted = truss or beam or race_kit
if model != 'mtb' and not (xc or enduro or fat or sculpted):
    raise ValueError(model)
hardtail = xc or fat or arc or big_nine or folding or stump or zaskar or classic_rigid_rear
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
bpy.context.preferences.filepaths.save_version = 0
mat = bpy.data.materials.new('Trail kit')
if not mat.node_tree:
    mat.use_nodes = True
tree = mat.node_tree
shader = tree.nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value = .52
color = tree.nodes.new('ShaderNodeVertexColor')
color.layer_name = 'Tint'
tree.links.new(color.outputs['Color'], shader.inputs['Base Color'])
rubber, slate, alloy, gold = '171923', '343a47', 'bdc9cc', 'ffb433'
paint, mint, cream, ink = '00ae99', '52f3be', 'fff3d3', '122339'
orange, red, lens = 'ff6828', 'c6331f', '56d5e0'
if xc:
    paint, mint, gold = '1572b6', '61e9ff', '94b3cd'
elif enduro:
    paint, mint, gold = 'db4222', 'ff9335', 'efaa42'
elif fat:
    paint, mint, gold = '7443c1', 'd1a0ff', 'bba4dc'
elif truss:
    paint, mint, gold = 'ff5012', 'ffbd1a', 'ff9320'
elif beam:
    paint, mint, gold = '0053ac', '00ebee', '60aedc'
elif arc:
    paint, mint, gold = '222936', 'baff00', 'e99b38'
elif reign:
    paint, mint, gold = '009bba', '4ae7da', 'd59534'
elif big_nine:
    paint, mint, gold = '12345a', 'ffd68a', 'f49b36'
elif p8:
    paint, mint, gold = 'e92121', 'fff9ea', 'ee4123'
elif p10:
    paint, mint, gold = '6632c9', 'f6fbff', 'bb8aff'
elif p9:
    paint, mint, gold = '33e0c1', '132438', '009a97'
elif k3:
    paint, mint, gold = 'ffbf13', '171925', 'ff9420'
elif stump:
    paint, mint, gold = '992742', 'fff1c6', 'c3c7ce'
elif zaskar:
    paint, mint, gold = 'c3cdd4', '172e75', 'ffcc00'
elif super_v:
    paint, mint, gold = 'ff9707', '171820', 'ffcc24'
elif klein:
    paint, mint, gold = 'ee208c', '63ec32', 'c6cfda'
elif atx:
    paint, mint, gold = '252935', 'ed2721', 'aab2be'
elif duke:
    paint, mint, gold = 'f3f5f0', '76cb19', 'a5cf2b'
elif trek:
    paint, mint, gold = '173691', 'ffe72d', 'ffc31b'
elif proflex:
    paint, mint, gold = 'cf1c23', 'ffce32', 'cc9530'
elif san:
    paint, mint, gold = 'c6cdd0', 'e02b21', 'c72921'
if race_kit:
    ink, rubber, slate = '10141e', '111218', '333945'
tau = math.tau

def linear(h):
    return [((int(h[i:i+2], 16)/255 + .055)/1.055)**2.4 for i in (0,2,4)] + [1]

class Part:
    def __init__(self, name, pivot=(0,0,0)):
        self.name, self.pivot = name, Vector(pivot)
        self.verts, self.faces, self.colors = [], [], []

    def rings(self, rows, tint, loop=False):
        start, n = len(self.verts), len(rows[0])
        # A colour per station gives a smooth paint fade along a spar.
        tints = [tint]*len(rows) if isinstance(tint,str) else tint
        for row,shade in zip(rows,tints,strict=True):
            self.verts.extend(Vector(p)-self.pivot for p in row)
            self.colors.extend(linear(shade)*n)
        for i in range(len(rows) if loop else len(rows)-1):
            a, b = start+i*n, start+((i+1)%len(rows))*n
            for j in range(n):
                k = (j+1)%n
                self.faces.append((a+j,a+k,b+k,b+j))
        if not loop:
            self.faces.append(tuple(reversed(range(start,start+n))))
            self.faces.append(tuple(range(len(self.verts)-n,len(self.verts))))

    def tube(self, a, b, r, tint, end=None, n=10):
        a, b = Vector(a), Vector(b)
        w = (b-a).normalized()
        u = w.orthogonal().normalized()
        v = w.cross(u)
        self.rings([[p+radius*(math.cos(tau*i/n)*u+math.sin(tau*i/n)*v)
                     for i in range(n)] for p,radius in [(a,r),(b,end or r)]], tint)

    def oval(self, p, radii, tint, n=12):
        x,y,z = p
        a,b,c = radii
        self.rings([[(x+a*math.cos(t)*math.cos(tau*i/n),y+b*math.cos(t)*math.sin(tau*i/n),z+c*math.sin(t))
                     for i in range(n)] for t in (-1.46,-1.05,-.55,0,.55,1.05,1.46)], tint)

    def hoop(self, p, radius, section, tint, n=40):
        x,y,z = p
        self.rings([[(x+dx,y+(radius+dr)*math.cos(tau*i/n),z+(radius+dr)*math.sin(tau*i/n))
                     for dx,dr in section] for i in range(n)], tint, True)

    def spar(self, stations, tint):
        # Chamfered box sections normal to the centreline. Each station is
        # (lateral, forward, up, half-width, half-depth), in metres.
        rows = []
        for i, (x,y,z,w,h) in enumerate(stations):
            a, b = stations[max(0,i-1)], stations[min(len(stations)-1,i+1)]
            dy,dz = b[1]-a[1], b[2]-a[2]
            length = math.hypot(dy,dz)
            rows.append([(x+u*w,y+v*h*dz/length,z-v*h*dy/length)
                         for u,v in [(-.6,-1),(.6,-1),(1,-.72),(1,.72),(.6,1),(-.6,1),(-1,.72),(-1,-.72)]])
        self.rings(rows, tint)

    def bend(self, path, r, tint):
        # Rounded tube in the side plane, with a continuous section at each bend.
        rows = []
        for i,(x,y,z) in enumerate(path):
            a,b = path[max(0,i-1)],path[min(len(path)-1,i+1)]
            t = math.atan2(b[2]-a[2], b[1]-a[1])
            rows.append([(x+r*math.cos(v),y+r*math.sin(v)*math.sin(t),z-r*math.sin(v)*math.cos(t))
                         for v in (tau*j/10 for j in range(10))])
        self.rings(rows,tint)

    def build(self):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.verts, [], self.faces)
        mesh.update()
        assert not mesh.validate(), self.name
        for face in mesh.polygons:
            face.use_smooth = len(face.vertices) == 4
        layer = mesh.color_attributes.new('Tint','FLOAT_COLOR','POINT')
        layer.data.foreach_set('color',self.colors)
        mesh.materials.append(mat)
        obj = bpy.data.objects.new(self.name, mesh)
        scene.collection.objects.link(obj)
        obj.location = self.pivot
        return obj

# Draw the lettering directly on both flat sides of a chamfered down tube.
# Coordinates are in the side plane, with a small forward slant.
def down_tube_graphics(origin, direction, width, label, size, tint):
    tangent = Vector((0,*direction)).normalized()
    normal = Vector((0,-tangent.z,tangent.y))
    def patch(part,points,color):
        for side in (-1,1):
            start = len(part.verts)
            for u,v in points:
                pos = Vector((side*(width+.0008),*origin))
                part.verts.append(pos+tangent*(side*(u+.22*v))+normal*v-part.pivot)
                part.colors.extend(linear(color))
            part.faces.append(tuple(range(start,len(part.verts))))
    # Outline strokes keep the model independent of fonts and textures.
    glyphs = {
        'A': [[(0,0),(2.2,0),(4,7.8),(5.8,0),(8,0),(5.5,10),(2.5,10)],
              [(2.66,2),(5.34,2),(4.88,4),(3.12,4)]],
        'C': [[(8,10),(8,8),(2,8),(2,2),(8,2),(8,0),(1,0),(0,1),(0,9),(1,10)]],
        'R': [[(0,0),(2,0),(2,10),(0,10)],
              [(2,10),(7,10),(8,9),(8,5),(7,4),(5.6,4),(8,0),(5.4,0),
               (3.1,4),(2,4),(2,6),(5.8,6),(5.8,8),(2,8)]],
        'G': [[(8,10),(8,8),(2.2,8),(2.2,2),(5.8,2),(5.8,4),(4,4),(4,6),(8,6),
               (8,0),(1,0),(0,1),(0,9),(1,10)]],
        'I': [[(0,0),(2.4,0),(2.4,10),(0,10)]],
        'M': [[(0,0),(0,10),(2,10),(4,5.5),(6,10),(8,10),(8,0),(6,0),(6,6),
               (4,2),(2,6),(2,0)]],
        'E': [[(0,0),(0,10),(8,10),(8,8),(2.2,8),(2.2,6),(7,6),(7,4),(2.2,4),(2.2,2),(8,2),(8,0)]],
        'D': [[(0,0),(2.2,0),(2.2,10),(0,10)],
              [(2.2,10),(6.5,10),(8,8.5),(8,1.5),(6.5,0),(2.2,0),(2.2,2),
               (5.1,2),(5.8,2.7),(5.8,7.3),(5.1,8),(2.2,8)]],
        'H': [[(0,0),(0,10),(2.2,10),(2.2,6),(5.8,6),(5.8,10),(8,10),(8,0),
               (5.8,0),(5.8,4),(2.2,4),(2.2,0)]],
        'O': [[(0,1.4),(1.4,0),(2.2,0),(2.2,10),(1.4,10),(0,8.6)],
              [(2.2,10),(6.6,10),(8,8.6),(8,1.4),(6.6,0),(2.2,0),(2.2,2),
               (5.8,2),(5.8,8),(2.2,8)]],
        'P': [[(0,0),(2.2,0),(2.2,10),(0,10)],
              [(2.2,10),(7,10),(8,9),(8,4),(7,3),(2.2,3),(2.2,5),(5.8,5),(5.8,8),(2.2,8)]],
        '8': [[(0,1),(1,0),(2,0),(2,10),(1,10),(0,9),(0,6),(1,5),(0,4)],
              [(8,1),(7,0),(6,0),(6,10),(7,10),(8,9),(8,6),(7,5),(8,4)],
              [(2,0),(6,0),(6,2),(2,2)],[(2,4),(6,4),(6,6),(2,6)],[(2,8),(6,8),(6,10),(2,10)]],
        'N': [[(0,0),(0,10),(2.5,10),(6,4),(6,10),(8,10),(8,0),(5.5,0),(2,6),(2,0)]],
        'S': [[(8,10),(8,8),(2,8),(2,6),(7,6),(8,5),(8,1),(7,0),(0,0),(0,2),
               (6,2),(6,4),(1,4),(0,5),(0,9),(1,10)]],
        'K': [[(0,0),(0,10),(2.2,10),(2.2,6),(5.4,10),(8,10),(4,5),(8,0),(5.4,0),(2.2,4),(2.2,0)]],
        'F': [[(0,0),(0,10),(8,10),(8,8),(2.2,8),(2.2,6),(7,6),(7,4),(2.2,4),(2.2,0)]],
        'X': [[(0,0),(2.7,5),(0,10),(2.5,10),(4,7),(5.5,10),(8,10),(5.3,5),(8,0),(5.5,0),(4,3),(2.5,0)]],
        ' ': [],
        'L': [[(0,10),(2.2,10),(2.2,2),(8,2),(8,0),(0,0)]],
        'Z': [[(0,10),(8,10),(8,8),(3,2),(8,2),(8,0),(0,0),(0,2),(5,8),(0,8)]],
        'T': [[(0,10),(8,10),(8,8),(5.2,8),(5.2,0),(2.8,0),(2.8,8),(0,8)]],
    }
    lengths = [2.4 if c == 'I' else 8 for c in label]
    x = -(sum(lengths)+1.4*(len(label)-1))/2
    for letter,w in zip(label,lengths):
        for polygon in glyphs[letter]:
            area = sum(a*d-b*c for (a,b),(c,d) in zip(polygon,polygon[1:]+polygon[:1]))
            patch(frame,[((x+u)*size,(v-5)*size) for u,v in polygon[::1 if area>0 else -1]],tint)
        x += w+1.4
    if label == 'ARC':
        for part,u,length,color in [(finish,-.17,.055,cream),(frame,-.106,.012,mint),(frame,.105,.04,mint)]:
            patch(part,[(u,-.035),(u+length,-.035),(u+length,.035),(u,.035)],color)

def folding_wheel(side,name):
    y = side*base
    hub = (0,y,tyre_r)
    wheel = Part(name,hub)
    scale = tyre_r/.254
    rim_depth = .035 if p9 else .028*scale
    rim = .215*scale
    wheel.hoop(hub,0,[(x*scale,r*scale) for x,r in [
        (-.014,.21),(.014,.21),(.023,.225),(.021,.24),(.012,.251),
        (0,.254),(-.012,.251),(-.021,.24),(-.023,.225)]],rubber,56)
    wheel.hoop(hub,0,[(-.009,rim-rim_depth),(.009,rim-rim_depth),(.015,rim),(-.015,rim)],ink,48)
    for sign in (-1,1):
        wheel.hoop((sign*.022*scale,y,tyre_r),.232*scale,
                   [(-.002,-.002),(.002,-.002),(.002,.002),(-.002,.002)],alloy if not p10 else gold,56)
    wheel.tube((-.068,y,tyre_r),(.068,y,tyre_r),.023,slate)
    disc_x = .046 if p9 and side > 0 else -.046
    for i in range(20):
        t = i*tau/20
        def spoke(x,r,a=t):
            return (x,y+r*math.cos(a),tyre_r+r*math.sin(a))
        wheel.tube(spoke(.035*(-1)**i,.016,t+.55*(-1)**(i//2)),spoke(0,rim-rim_depth+.013*scale),.0023,'5e6571',n=5)
        if i%4 == 0 and not k3:
            wheel.tube(spoke(disc_x,.012),spoke(disc_x,.07,t+.32),.006,alloy,n=6)
        if i%10 == 0:
            r = rim-rim_depth+.003
            wheel.tube(spoke(0,r),spoke(0,r,t+.25),.009,paint,n=6)
    if k3:
        wheel.hoop(hub,rim,[(-.014,-.007),(.014,-.007),(.014,0),(-.014,0)],alloy,48)
    else:
        wheel.hoop((disc_x,y,tyre_r),.07,[(-.003,-.008),(.003,-.008),(.003,.008),(-.003,.008)],alloy,32)
    if side < 0:
        for i in range(gears):
            x = .033+i*.028/(gears-1)
            wheel.tube((x,y,tyre_r),(x+.003,y,tyre_r),(.067-.035*i/(gears-1))*scale,
                       slate if i%2 else alloy,n=20)
    wheel.build()

def classic_wheel(side,name):
    # 26-inch cross-laced wheels with machined rim-brake tracks.
    y = side*base
    hub = (0,y,tyre_r)
    wheel = Part(name,hub)
    wheel.hoop(hub,0,[(-.014,.277),(.014,.277),(.028,.301),(.019,.324),
                      (-.019,.324),(-.028,.301)],rubber,56)
    wheel.hoop(hub,0,[(-.012,.26),(.012,.26),(.016,.281),(-.016,.281)],slate,48)
    if disc_brakes:
        rotor = .095 if san else .08
        wheel.hoop((-.046,y,tyre_r),rotor,[(-.003,-.009),(.003,-.009),(.003,.009),(-.003,.009)],alloy,36)
        for i in range(6):
            a = tau*i/6
            wheel.tube((-.046,y,tyre_r),(-.046,y+rotor*math.cos(a),tyre_r+rotor*math.sin(a)),.005,alloy,n=6)
        for i in range(4):
            a = tau*i/4+.36
            wheel.spar([(0,y+.266*math.cos(t),tyre_r+.266*math.sin(t),.016,.005)
                        for t in (a,a+.09,a+.18)],mint)
    else:
        wheel.hoop(hub,0,[(-.017,.27),(.017,.27),(.017,.282),(-.017,.282)],alloy,48)
    for sign in (-1,1):
        if stump or zaskar or klein:
            wall = [(sign*x,r) for x,r in [(.012,.28),(.018,.28),(.029,.301),(.024,.301)]]
            wheel.hoop(hub,0,wall[::sign],'c18b51' if stump else 'a77c4b' if klein else '433634',56)
    wheel.tube((-.072,y,tyre_r),(.072,y,tyre_r),.022,alloy)
    for i in range(64):
        angle = i*tau/64
        def radial(x,r,t=angle):
            return (x,y+r*math.cos(t),tyre_r+r*math.sin(t))
        sign = (-1)**i
        wheel.tube(radial(-sign*.008,.322),radial(sign*.021,.32,angle+.023),.008,rubber,n=5)
        if i%2 == 0:
            wheel.tube(radial(.038*(-1)**(i//2),.016,angle+.49*(-1)**(i//4)),
                       radial(0,.266),.002,alloy if stump else slate,n=5)
    if side < 0:
        count = 5 if stump else 8
        for i in range(count):
            x = .035+i*.029/(count-1)
            wheel.tube((x,y,tyre_r),(x+.004,y,tyre_r),.069-.038*i/(count-1),slate if i%2 else alloy,n=24)
    wheel.build()

# Trail tyres, alternating shoulder knobs, crossed spokes and brake rotors.
for side, name in [(1,'FrontWheel'),(-1,'RearWheel')]:
    if classic:
        classic_wheel(side,name)
        continue
    if folding:
        folding_wheel(side,name)
        continue
    y = side*.62
    hub = (0,y,.37)
    wheel = Part(name,hub)
    width = 1.44 if fat else .72 if xc else .82 if big_nine else .92 if enduro else 1.16 if truss else 1.09 if arc or reign else 1
    radius = .276 if fat else .313 if xc or big_nine else .302
    tyre = [(-.027,radius+.013),(0,radius+.008),(.027,radius+.013),(.038,(radius+.382)/2),(.026,.363),(-.026,.363),(-.038,(radius+.382)/2)]
    wheel.hoop(hub,0,[(x*width,r) for x,r in tyre],rubber,56)
    wheel.hoop(hub,radius,[(-.016*width,-.014),(.016*width,-.014),(.022*width,.013),(-.022*width,.013)],slate,48)
    for s in (-1,1):
        wheel.hoop((s*.027*width,y,.37),radius+.018,[(-.003,-.005),(.003,-.005),(.003,.005),(-.003,.005)],'b17e51' if model == 'mtb' else ink if reign or big_nine else paint,48)
        if arc:
            # Three groups of swept rim graphics on each face.
            for i in range(3):
                for start,length,tint in [(0,.34,mint),(.38,.06,mint),(.48,.04,alloy)]:
                    rows = []
                    for j in range(5):
                        t = tau*i/3 + start + length*j/4
                        rows.append([(s*x,y+r*math.cos(t+a),.37+r*math.sin(t+a))
                                     for x,r,a in [(.017,.277,0),(.022,.277,0),(.025,.304,.041),(.017,.304,.041)][::s]])
                    wheel.rings(rows,tint)
    if arc:
        wheel.hoop(hub,0,[(-.015,.27),(.015,.27),(.022,.283),(.022,.309),(-.022,.309),(-.022,.283)],ink,56)
    if beam:
        wheel.hoop(hub,radius,[(-.014,-.044),(.014,-.044),(.02,.01),(-.02,.01)],ink,48)
        for i in range(3):
            # Swept carbon blades, with a turquoise trailing edge.
            stations = []
            for r,offset,h in [(.006,0,.047),(.084,.09,.045),(.17,.255,.035),(.247,.31,.029),(.286,.30,.04)]:
                angle = i*tau/3+offset
                stations.append((0,y+r*math.cos(angle),.37+r*math.sin(angle),.016,h))
            wheel.spar(stations,ink)
            for s in (-1,1):
                wheel.spar([(s*.016,x,z,.002,h*.3) for _,x,z,_,h in stations[1:]],mint)
    wheel.tube((-.075,y,.37),(.075,y,.37),.029,paint)
    for i in range(48):
        t = i*tau/48
        s = (-1)**i
        def radial(x,r,angle=t):
            return (x,y+r*math.cos(angle),.37+r*math.sin(angle))
        wheel.tube(radial(-s*.012*width,.36),radial(s*.033*width,.355,t+.024),.011,rubber,n=5)
        if not beam and i%2 == 0:
            spoke = (-1)**(i//2)
            wheel.tube(radial(.045*spoke,.023,t+.48*(-1)**(i//4)),radial(0,radius-.005),.0025,slate if race_kit else alloy,n=5)
        if i%8 == 0:
            wheel.tube(radial(-.057,.019),radial(-.057,.092,t+.2),.005,alloy,n=6)
        if not (arc or reign) and i%12 < (1 if big_nine else 3):
            wheel.tube(radial(0,radius-.011),radial(0,radius-.011,t+tau/48),.006,mint,n=5)
    wheel.hoop((-.057,y,.37),.092,[(-.003,-.009),(.003,-.009),(.003,.009),(-.003,.009)],alloy,32)
    if side < 0:
        wheel.tube((.035,y,.37),(.069,y,.37),.104,slate,.039,24)
        if race_kit:
            for i in range(5):
                x = .037 + i*.007
                wheel.tube((x,y,.37),(x+.003,y,.37),.104-i*.013,'798492' if i%2 == 0 else ink,n=24)
    wheel.build()

frame = Part('Frame')
finish = Part('Paint')
bb, seat, crown = (0,-.14,.33 if folding else .344),(0,-.277,.806),(0,.368,.892)
# The Y33 carries its bottom bracket on the unified rear triangle.
swing = Part('Swingarm',(0,.006,.479) if trek else bb)
gauge = .68 if xc else 1.14 if fat else 1
if race_kit:
    frame.tube(seat,(0,-.296,.883),.016,slate)
    frame.spar([(0,-.403,.915,.055,.009),(0,-.362,.906,.073,.018),
                (0,-.292,.896,.065,.019),(0,-.226,.895,.027,.014),(0,-.146,.898,.018,.009)],rubber)
    for side in (-1,1):
        frame.bend([(side*.025,-.368,.898),(side*.016,-.30,.868),(side*.013,-.211,.887)],.005,slate)
else:
    frame.tube(seat,(0,-.296,.893),.019,alloy)
    frame.oval((0,-.273,.902),(.078,.144,.027),rubber)
if not (folding or classic):
    frame.tube((0,.441,.735),crown,.035 if big_nine else .048,ink)
if folding and not p8:
    # Keep the steerer tube, post and front axle on the same steering axis.
    def steerer(z):
        return .368+(base-.368)*(.892-z)/(.892-tyre_r)
    fork_top = 2*tyre_r+.028
    head_top = fork_top+(.146 if p10 else .15 if p9 else .155)
    beam_z = head_top-.056
    beam_y = steerer(beam_z)
    frame.tube((0,steerer(fork_top),fork_top),(0,steerer(head_top),head_top),.035,paint,.032)
    frame.tube((-.077,-.14,bb[2]),(.077,-.14,bb[2]),.038,ink,n=20)
    clamp = .64 if p10 else .555 if p9 else .523
    collar = Vector(bb).lerp(Vector(seat),(clamp-bb[2])/(seat[2]-bb[2]))
    frame.tube(bb,collar,.032,paint,.025)
    frame.tube(collar,seat,.017,slate)
    frame.tube(collar,collar+Vector((0,-.007,.024)),.029,ink)
    frame.tube(collar+Vector((.025,0,.01)),collar+Vector((.025,-.057,.018)),.006,alloy)
    # DELTECH tension cable from the lower headset to the bottom bracket.
    frame.tube(bb,(0,steerer(fork_top),fork_top+.01),.0045,slate)
    for side in (-1,1):
        swing.tube((side*.058,-base,tyre_r),(side*.084,-base,tyre_r),.021,ink)
        swing.tube((side*.084,-base,tyre_r),(side*.089,-base,tyre_r),.01,alloy)

def damper(name,lower,upper,color=None):
    # Export the lower eye as the origin and the upper eye one local unit
    # above it. The game can read both attachment points from the rest pose.
    axis = Vector(upper)-Vector(lower)
    length = axis.length
    part = Part(name)
    def point(t):
        return Vector((0,0,t*length))
    part.tube(point(0),point(1),.013,alloy)
    part.tube(point(.12),point(.74),.021 if color else .032,ink)
    if color:
        rows = []
        for i in range(57):
            t = i/56
            radius = Vector((math.cos(7*tau*t),math.sin(7*tau*t),0))
            centre = point(.12+.62*t)+radius*.028
            rows.append([centre+.006*(radius*math.cos(j*tau/5)+Vector((0,0,-math.sin(j*tau/5))))
                         for j in range(5)])
        part.rings(rows,color)
    else:
        part.tube(point(.43),point(.52),.033,mint)
    for t in (0,1):
        part.tube(point(t)-Vector((.026,0,0)),point(t)+Vector((.026,0,0)),.018,slate)
    for v in part.verts:
        v.z /= length
    obj = part.build()
    obj.location = lower
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = Vector((0,0,1)).rotation_difference(axis.normalized())
    obj.scale.z = length

def classic_front_triangle():
    if klein:
        # Oversized aluminium tubes, the three-colour Dolomite fade and a level top tube.
        pink,white,lime = paint,'f9faf4',mint
        frame.spar([(0,-.14,.344,.033,.035),(0,-.218,.608,.028,.027),
                    (0,-.277,.806,.024,.024)],[lime,white,pink])
        frame.spar([(0,-.27,.782,.029,.027),(0,-.12,.788,.03,.028),
                    (0,.235,.806,.032,.029),(0,.397,.814,.033,.031)],[pink,white,white,pink])
        frame.spar([(0,-.14,.344,.037,.04),(0,.005,.451,.037,.04),
                    (0,.257,.638,.037,.04),(0,.41,.752,.037,.04)],[lime,white,white,pink])
        down_tube_graphics((.131,.545),(.55,.408),.037,'KLEIN',.0056,ink)
        finish.tube((0,-.215,.596),(0,-.222,.62),.031,cream)
        frame.tube((0,-.262,.754),seat,.028,pink)
    elif atx:
        # Low, gently bowed upper rail flares out at the reinforced head tube.
        frame.tube(bb,seat,.033,paint,.023)
        frame.spar([(0,-.243,.677,.025,.021),(0,-.03,.722,.029,.023),
                    (0,.179,.784,.033,.026),(0,.304,.837,.038,.034),
                    (0,.385,.852,.04,.036)],[mint,mint,paint,paint,paint])
        frame.spar([(0,-.14,.344,.041,.039),(0,-.047,.408,.041,.043),
                    (0,.316,.696,.041,.043),(0,.399,.79,.041,.06)],paint)
        down_tube_graphics((.136,.553),(.363,.288),.041,'GIANT',.0059,'f7f8fc')
        for part,y,z,length,tint in [(frame,-.044,.41,.037,mint),(finish,.282,.669,.018,cream),
                                       (frame,.309,.691,.019,mint)]:
            part.spar([(0,y,z,.042,.044),(0,y+length,z+length*.793,.042,.044)],tint)
        frame.tube((0,-.259,.745),seat,.026,mint)
    elif duke:
        # A straighter racing triangle and short bar ends on the Duke.
        frame.tube(bb,seat,.031,paint,.024)
        frame.spar([(0,-.255,.728,.027,.021),(0,.22,.815,.031,.027),
                    (0,.384,.851,.037,.033)],[ink,mint,paint])
        frame.spar([(0,-.14,.344,.038,.036),(0,-.035,.426,.038,.041),
                    (0,.32,.703,.038,.041),(0,.409,.774,.041,.046)],[mint,paint,paint,mint])
        down_tube_graphics((.1425,.5645),(.355,.277),.038,'MERIDA',.0056,ink)
        frame.tube((0,-.229,.644),(0,-.246,.702),.029,mint)
        finish.tube((0,-.217,.6),(0,-.226,.632),.03,cream)
        frame.tube((0,-.266,.77),seat,.027,ink)
    elif trek:
        # Moulded Y with a low forward pivot and no tube between saddle and crank.
        frame.spar([(0,-.273,.803,.029,.026),(0,-.204,.731,.035,.032),
                    (0,-.116,.685,.041,.05),(0,-.022,.68,.047,.063),
                    (0,.314,.794,.047,.056),(0,.39,.829,.04,.048)],paint)
        frame.spar([(0,-.089,.695,.041,.055),(0,-.033,.626,.041,.059),
                    (0,.008,.506,.039,.04),(0,.005,.473,.034,.031)],paint)
        down_tube_graphics((.151,.739),(.336,.114),.047,'TREK',.0071,mint)
        frame.tube((0,-.255,.783),seat,.029,ink)
        damper('RearShock',(0,-.202,.508),(0,-.129,.689))
        finish.tube((0,-.235,.76),(0,-.248,.776),.035,cream)
        frame.tube((-.066,.006,.479),(.066,.006,.479),.024,ink)
        frame.tube((-.068,.006,.479),(.068,.006,.479),.012,mint)
    elif proflex:
        # Open seat tower and a long rear spring under the extended top tube.
        frame.spar([(0,-.274,.8,.029,.022),(0,-.219,.702,.025,.028),
                    (0,-.148,.551,.032,.026),(0,-.14,.344,.035,.039)],paint)
        frame.spar([(0,-.278,.742,.024,.023),(0,-.056,.746,.029,.024),
                    (0,.379,.843,.035,.031)],paint)
        frame.spar([(0,-.14,.344,.032,.032),(0,.413,.762,.032,.036)],paint)
        down_tube_graphics((.135,.552),(.553,.418),.032,'PROFLEX',.0045,'fff5cf')
        frame.tube((0,-.211,.674),(0,-.027,.751),.015,paint)
        damper('RearShock',(0,-.302,.475),(0,-.263,.738),mint)
        finish.tube((0,-.235,.728),(0,-.251,.757),.03,cream)
    else:
        # Pressed shell, separate triangulated saddle carrier and recessed shock.
        frame.spar([(0,-.138,.344,.041,.037),(0,-.117,.462,.05,.061),
                    (0,-.094,.577,.049,.096),(0,.039,.635,.049,.104),
                    (0,.287,.758,.049,.071),(0,.397,.815,.043,.049)],paint)
        frame.spar([(0,-.04,.594,.05,.052),(0,.285,.754,.05,.051)],ink)
        down_tube_graphics((.123,.674),(.325,.16),.05,'SAN ANDREAS',.00348,'f5f7ff')
        frame.tube((0,-.258,.746),seat,.026,ink)
        for side in (-1,1):
            frame.spar([(side*.019,-.27,.77,.015,.021),(side*.03,-.045,.695,.013,.018),
                        (side*.03,.066,.689,.012,.026)],slate)
            frame.tube((side*.019,-.257,.754),(side*.032,-.117,.595),.014,slate)
            for y,z in [(-.082,.633),(-.092,.57),(-.076,.51),(.006,.68),(.109,.735)]:
                frame.tube((side*.047,y,z),(side*.052,y,z),.007,slate,n=8)
        damper('RearShock',(0,-.298,.42),(0,-.114,.61),mint)
        finish.spar([(0,.289,.754,.051,.05),(0,.309,.764,.05,.048)],cream)

def classic_stays(side):
    x = side*.069
    if classic_rigid_rear:
        swing.spar([(x,-base,tyre_r,.011,.017),(side*.052,-.286,.333,.014,.018),
                    (side*.029,-.14,.344,.016,.022)],mint if klein or duke else paint)
        if klein:
            swing.spar([(x,-base,tyre_r,.011,.017),(side*.051,-.408,.543,.011,.014),
                        (side*.018,-.267,.786,.012,.017)],[mint,'fafafa',paint])
        elif atx:
            swing.spar([(x,-base,tyre_r,.012,.017),(side*.052,-.401,.523,.013,.015),
                        (side*.018,-.234,.66,.014,.019)],[mint,paint,mint])
        else:
            swing.bend([(x,-base,tyre_r),(side*.05,-.354,.592),(side*.014,-.251,.723)],.013,paint)
    elif trek:
        swing.spar([(x,-base,tyre_r,.014,.019),(side*.053,-.204,.504,.018,.027),
                    (side*.044,.005,.479,.016,.026)],alloy)
        swing.spar([(x,-base,tyre_r,.012,.017),(side*.048,-.14,.344,.015,.024),
                    (side*.04,.005,.479,.016,.022)],alloy)
        swing.tube((side*.053,-.205,.503),(side*.048,-.14,.344),.017,alloy)
    elif proflex:
        swing.spar([(x,-base,tyre_r,.015,.02),(side*.055,-.304,.458,.019,.038),
                    (side*.05,-.19,.441,.021,.043),(side*.044,-.14,.36,.017,.023)],ink)
        swing.tube((x,-base,tyre_r),(side*.052,-.141,.358),.016,slate)
        swing.tube((side*.053,-.304,.464),(0,-.302,.475),.018,alloy)
    else:
        swing.spar([(x,-base,tyre_r,.014,.021),(side*.063,-.295,.407,.02,.038),
                    (side*.05,-.124,.45,.021,.046)],paint)
        swing.spar([(x,-base,tyre_r,.012,.017),(side*.058,-.291,.346,.014,.018),
                    (side*.05,-.124,.45,.02,.024)],slate)
        swing.tube((side*.061,-.298,.42),(0,-.298,.42),.02,ink)
        swing.tube((side*.055,-.119,.444),(side*.079,-.119,.444),.028,slate)
        swing.tube((side*.074,-.119,.444),(side*.081,-.119,.444),.015,mint)

if classic:
    # The short head tube and forks share the 26-inch steering axis.
    frame.tube((0,.415,.74),crown,.031 if stump else .038,paint)
    for y,z in [(.414,.74),(.37,.879)]:
        frame.tube((0,y,z),(0,y-.004,z+.013),.034 if stump else .039,alloy if not super_v else ink)
    (swing if trek else frame).tube((-.078,-.14,bb[2]),(.078,-.14,bb[2]),.036,slate)
    if classic_rigid_rear or classic_suspended:
        classic_front_triangle()
    elif stump:
        # Level steel top tube, lug sleeves, silver seatpost and exposed brake line.
        frame.tube(bb,seat,.019,paint)
        frame.tube((0,-.271,.784),(0,.4,.784),.018,paint)
        frame.spar([(0,-.14,.344,.022,.022),(0,.412,.752,.022,.022)],paint)
        down_tube_graphics((.135,.547),(.552,.408),.022,'SPECIALIZED',.00325,mint)
        frame.tube((0,-.27,.784),(0,-.215,.784),.021,'671b2b')
        frame.tube((0,.335,.784),(0,.4,.784),.021,'671b2b')
        frame.tube((0,-.267,.768),(0,-.279,.811),.022,paint)
        frame.tube(seat,(0,-.296,.883),.017,alloy)
        frame.bend([(.009,-.312,.696),(.009,-.254,.807),(.009,.292,.807),(.009,.376,.824)],.003,ink)
        finish.tube((0,-.205,.566),(0,-.215,.6),.02,cream)
    elif zaskar:
        # The stays cross the seat mast and fasten to the top tube ahead of it.
        frame.tube(bb,seat,.026,paint)
        frame.spar([(0,-.307,.739,.026,.027),(0,.386,.843,.026,.027)],paint)
        frame.tube((0,-.307,.739),(0,-.319,.737),.027,mint)
        frame.spar([(0,-.14,.344,.035,.036),(0,.409,.759,.035,.036)],paint)
        frame.spar([(0,.029,.472,.036,.037),(0,.24,.631,.036,.037)],mint)
        down_tube_graphics((.1345,.5515),(.211,.159),.036,'GT',.0052,gold)
        frame.tube((0,-.263,.76),seat,.028,mint)
        finish.tube((0,.033,.79),(0,.127,.804),.028,cream)
    else:
        # Super V monocoque: an open top, deep Y junction and a black single-pivot arm.
        frame.spar([(0,-.14,.344,.044,.043),(0,-.093,.518,.043,.057),
                    (0,-.045,.593,.047,.073)],paint)
        frame.spar([(0,-.277,.805,.028,.027),(0,-.222,.716,.034,.04),
                    (0,-.135,.612,.041,.05),(0,-.053,.562,.046,.055)],paint)
        frame.spar([(0,-.082,.565,.048,.063),(0,.345,.789,.048,.063),
                    (0,.395,.82,.043,.056)], [paint,gold,paint])
        down_tube_graphics((.131,.677),(.427,.224),.048,'CANNONDALE',.00445,ink)
        frame.tube((0,-.263,.783),seat,.032,ink)
        frame.tube((0,-.281,.444),(0,-.198,.668),.017,alloy)
        frame.tube((0,-.248,.529),(0,-.204,.647),.036,ink)
        for i in range(6):
            z = .531+.017*i
            y = -.248+.0063*i
            frame.tube((0,y,z),(0,y+.002,z+.006),.039,'606878')
        frame.tube((-.056,-.206,.646),(.056,-.206,.646),.016,slate)
        finish.spar([(0,.325,.779,.049,.064),(0,.343,.788,.049,.064)],cream)
    for side in (-1,1):
        x = side*.069
        if classic_rigid_rear or classic_suspended:
            classic_stays(side)
        elif super_v:
            swing.spar([(x,-base,tyre_r,.012,.02),(side*.061,-.381,.361,.019,.034),
                        (side*.052,-.264,.431,.022,.048),(side*.049,-.134,.425,.018,.038)],ink)
            swing.spar([(side*.058,-.408,.37,.014,.016),(side*.057,-.265,.36,.017,.019),
                        (side*.041,-.14,.412,.016,.023)],slate)
            for y,z in [(-.276,.445),(-.139,.428)]:
                swing.tube((side*.052,y,z),(side*.077,y,z),.022,slate)
                swing.tube((side*.077,y,z),(side*.079,y,z),.012,alloy)
        else:
            swing.tube((x,-base,tyre_r),(side*.033,-.14,bb[2]),.014 if stump else .018,paint)
            if stump:
                swing.bend([(x,-base,tyre_r),(side*.047,-.362,.635),(side*.014,-.269,.784)],.011,paint)
            else:
                swing.bend([(x,-base,tyre_r),(side*.048,-.27,.568),(side*.042,-.141,.679),
                            (side*.014,-.023,.782)],.014,paint)
                swing.tube((side*.05,-.298,.543),(side*.047,-.247,.588),.015,mint)
        swing.tube((side*.059,-base,tyre_r),(side*.088,-base,tyre_r),.021,ink)
        swing.tube((side*.088,-base,tyre_r),(side*.094,-base,tyre_r),.01,alloy)
        if disc_brakes:
            if side < 0:
                swing.tube((-.055,-.476,.362),(-.058,-.466,.403),.018,ink)
            continue
        # Cantilever arms sit just above the rear rim.
        y,z = (-.389,.568) if stump else (-.34,.53) if zaskar else (-.271,.41)
        if klein: y,z = -.393,.566
        if trek or proflex: y,z = -.293,.455
        swing.tube((side*.032,y,z),(side*.076,y,z+.043),.009,alloy)
elif dolphin:
    # Swept, cantilevered stays join the shoulder of the P-frame. No lower
    # chainstays: the space below the arch is crossed only by the drivetrain.
    crest = .625 if p10 else .513
    tail = .565 if p10 else .473
    root_y = -.14-(tail-bb[2])*.288
    for side in (-1,1):
        # A cubic centreline keeps the tangent continuous across wheel sizes.
        a = Vector((side*.071,-base,tyre_r))
        b = a+Vector((0,.034 if p10 else .018,(tail-tyre_r)*.51))
        d = Vector((side*.012,root_y+.009,tail+.003))
        c = d+Vector((side*.045,-.163,-.063))
        stations = []
        for i in range(13):
            t = i/12
            u = 1-t
            p = a*u**3 + b*(3*t*u*u) + c*(3*t*t*u) + d*t**3
            stations.append((*p,.014+.006*t,.017+.019*t**3+.006*u**8))
        swing.spar(stations,[ink,ink]+[paint]*7+[gold]*4 if p10 else [ink]+[paint]*12)
    frame.spar([(0,root_y-.015,tail-.005,.036,.036),(0,root_y+.063,tail+.024,.037,.04),
                (0,-.062,crest-.01,.037,.043),(0,.015,crest,.037,.045)],
               [gold,gold,paint,paint] if p10 else paint)
    frame.spar([(0,.049,crest+.003,.037,.046),(0,.138,crest+.009,.037,.046),
                (0,.249,crest+.011,.037,.045),(0,.349,crest+.008,.037,.044),
                (0,beam_y,beam_z,.037,.041)], [paint,paint,paint,'532ace','312076'] if p10 else paint)
    down_tube_graphics((.239,crest+.009),(.34,0),.037,'DAHON',.0064,mint)
    frame.spar([(0,.008,crest,.04,.05),(0,.055,crest+.003,.04,.05)],ink)
    frame.tube((-.038,.03,crest-.049),(-.038,.03,crest+.052),.013,slate)
    frame.tube((.043,.033,crest-.034),(.043,.033,crest+.034),.012,alloy)
    frame.tube((.054,.034,crest),(.054,-.042,crest-.008),.011,slate)
    frame.tube((.054,-.042,crest-.008),(.054,-.048,crest+.011),.011,ink)
    frame.spar([(0,-.14,bb[2],.042,.031),(0,-.088,tail-.043,.028,.02),
                (0,-.046,crest-.02,.034,.026)],paint)
    for side in (-1,1):
        finish.spar([(side*.037,.072,crest+.004,.0015,.031),
                     (side*.037,.083,crest+.005,.0015,.031)],cream)
elif k3:
    # K3 uses a short straight box beam, a broad lower gusset and a tiny rear triangle.
    frame.spar([(0,-.178,.435,.027,.032),(0,.032,.463,.032,.04)],ink)
    frame.spar([(0,.063,.467,.032,.04),(0,beam_y,beam_z,.032,.04)],paint)
    down_tube_graphics(((beam_y+.063)/2,(beam_z+.467)/2),(beam_y-.063,beam_z-.467),.032,'DAHON',.0056,ink)
    frame.spar([(0,.026,.462,.035,.043),(0,.067,.468,.035,.043)],slate)
    frame.tube((.038,.042,.428),(.038,.033,.504),.01,alloy)
    frame.tube((.043,.037,.47),(.043,-.032,.459),.009,paint)
    frame.spar([(0,-.14,.33,.032,.019),(0,-.021,.453,.025,.022)],paint)
    for side in (-1,1):
        swing.spar([(side*.068,-base,tyre_r,.012,.016),(side*.052,-.317,.35,.011,.014),
                    (side*.016,-.177,.454,.014,.018)],paint)
        swing.spar([(side*.068,-base,tyre_r,.012,.018),(side*.045,-.25,.267,.012,.014),
                    (side*.027,-.14,.33,.015,.021)],ink)
        finish.spar([(side*.031,-.108,.445,.002,.024),(side*.032,-.064,.451,.002,.023)],cream)
        swing.tube((side*.056,-.37,.28),(side*.048,-.357,.324),.008,slate)
elif p8:
    # SPEED P8 in riding position. A single low beam with a forged hinge,
    # a long exposed seat post and a compact rear triangle.
    frame.tube(bb,(0,-.207,.57),.031,paint,.024)
    frame.tube((0,-.207,.57),seat,.017,slate)
    frame.tube((0,-.202,.554),(0,-.21,.58),.03,ink)
    frame.tube((.023,-.205,.568),(.023,-.26,.578),.007,alloy)
    frame.tube((0,.455,.526),(0,.42,.674),.036,paint,.032)
    frame.tube((-.077,-.14,bb[2]),(.077,-.14,bb[2]),.04,ink,n=20)
    frame.spar([(0,-.19,.477,.033,.04),(0,.013,.52,.033,.047)],paint)
    frame.spar([(0,.047,.527,.035,.047),(0,.435,.609,.035,.047)],paint)
    down_tube_graphics((.247,.569),(.388,.082),.035,'DAHON',.0065,mint)
    down_tube_graphics((-.102,.496),(.388,.082),.033,'P8',.0049,mint)
    frame.spar([(0,.004,.518,.039,.052),(0,.056,.529,.039,.052)],ink)
    frame.tube((-.036,.04,.473),(-.036,.018,.574),.013,slate)
    frame.tube((.041,.04,.481),(.041,.022,.565),.011,alloy)
    frame.tube((.053,.03,.527),(.053,-.031,.513),.011,slate)
    frame.tube((.053,-.031,.513),(.053,-.039,.536),.011,ink)
    for side in (-1,1):
        x = side*.071
        swing.spar([(x,-.52,.254,.012,.019),(side*.053,-.36,.278,.011,.015),
                    (side*.032,-.14,bb[2],.015,.018)],paint)
        swing.bend([(x,-.52,.254),(side*.053,-.384,.382),(side*.043,-.269,.465),
                    (side*.014,-.191,.508)],.013,paint)
        swing.tube((side*.058,-.52,.254),(side*.085,-.52,.254),.02,ink)
        swing.tube((side*.085,-.52,.254),(side*.087,-.52,.254),.01,alloy)
        finish.spar([(side*.035,.076,.533,.001,.034),(side*.035,.088,.536,.001,.034)],cream)
    frame.tube(bb,(0,-.043,.508),.012,paint)
    frame.bend([(-.024,-.194,.464),(-.028,-.018,.467),(-.022,.27,.539),(-.025,.428,.59)],.004,ink)
elif truss:
    # Two side trusses tied across the headstock. No solid panel behind the triangles.
    finish.tube(bb,seat,.038,paint,.026)
    frame.tube(bb,(0,-.01,.545),.045,ink,.035)
    for side in (-1,1):
        x = .041*side
        upper = [(x,-.26,.775),(x,-.04,.804),(x,.168,.831),(x,.369,.86)]
        lower = [(x,-.202,.548),(x,-.01,.545),(x,.20,.638),(x,.426,.753)]
        finish.bend(upper,.023,paint)
        frame.bend(lower,.022,paint)
        for a,b in zip([upper[0],lower[1],upper[1],lower[2],upper[2],lower[3]],
                       [lower[1],upper[1],lower[2],upper[2],lower[3],upper[3]]):
            frame.tube(a,b,.015,paint)
        for point in lower[1:-1]+upper[1:-1]:
            frame.oval(point,(.019,.022,.022),mint,8)
        rear = (side*.076,-.62,.37)
        hinge = (side*.053,-.216,.555)
        pivot = (side*.054,-.14,.344)
        swing.tube(rear,pivot,.021,ink,.033)
        swing.tube(rear,hinge,.018,paint)
        swing.tube(hinge,pivot,.026,ink)
        swing.tube((side*.067,-.406,.36),(side*.066,-.378,.48),.014,mint)
        swing.tube((side*.045,-.216,.555),(side*.073,-.216,.555),.032,slate)
        frame.tube((x,-.27,.81),(x,-.255,.752),.028,paint)
    frame.tube((0,-.21,.55),(0,-.01,.545),.026,rubber)
    for i in range(7):
        y = -.195 + i*.025
        frame.tube((0,y,.548),(0,y+.012,.548),.042,mint)
    for y,z in [(-.25,.776),(.17,.83),(.2,.64)]:
        frame.tube((-.043,y,z),(.043,y,z),.017,paint)
elif beam:
    # Hollow Y silhouette. The seat is cantilevered off the wide centre spine.
    finish.spar([(0,-.14,.344,.045,.047),(0,-.057,.466,.048,.071),
                 (0,.047,.614,.055,.092),(0,.188,.705,.046,.078),
                 (0,.321,.767,.043,.054),(0,.408,.802,.044,.063)],paint)
    frame.spar([(0,-.277,.808,.029,.029),(0,-.194,.774,.035,.04),
                (0,-.087,.725,.042,.053),(0,.061,.615,.053,.076)],paint)
    frame.spar([(0,-.104,.366,.04,.019),(0,.004,.445,.048,.031),
                (0,.127,.563,.049,.026),(0,.234,.645,.042,.012)],ink)
    for side in (-1,1):
        x = side*.052
        frame.spar([(x,-.071,.475,.004,.019),(x,.062,.61,.006,.028),
                    (side*.046,.23,.713,.004,.008)],mint)
        swing.spar([(side*.076,-.62,.37,.013,.024),(side*.069,-.46,.401,.016,.032),
                    (side*.061,-.25,.411,.021,.05),(side*.043,-.14,.344,.026,.053)],paint)
        swing.tube((side*.071,-.61,.374),(side*.064,-.36,.418),.009,mint)
    swing.tube((-.072,-.14,.344),(.072,-.14,.344),.066,slate,n=20)
    frame.tube((0,-.248,.417),(0,.013,.591),.021,alloy)
    frame.tube((0,-.174,.466),(0,.013,.591),.036,ink)
    frame.tube((0,-.154,.48),(0,-.134,.494),.039,mint)
elif arc:
    # Dropped stays flow into the rising top tube. The rear wheel passes
    # between the stays until they converge just below the seat clamp.
    frame.spar([(0,-.14,.344,.041,.043),(0,-.20,.539,.032,.037),
                (0,-.232,.655,.027,.029),(0,-.277,.806,.021,.021)],paint)
    frame.tube((0,-.271,.785),seat,.026,ink)
    frame.tube((0,-.272,.79),(0,-.275,.8),.027,mint)
    frame.spar([(0,-.232,.603,.031,.024),(0,-.142,.642,.034,.023),
                (0,.018,.695,.035,.023),(0,.17,.746,.038,.029),
                (0,.285,.797,.043,.038),(0,.393,.858,.046,.047)],mint)
    frame.spar([(0,-.156,.344,.045,.041),(0,-.081,.373,.046,.054),
                (0,.007,.441,.046,.055),(0,.294,.697,.046,.055),
                (0,.348,.751,.047,.062),(0,.41,.818,.049,.048)],paint)
    frame.tube((0,.415,.79),(0,.37,.888),.05,mint)
    frame.tube((-.077,-.14,.344),(.077,-.14,.344),.043,ink,n=20)
    for side in (-1,1):
        swing.spar([(side*.079,-.62,.37,.011,.019),(side*.076,-.498,.457,.013,.014),
                    (side*.064,-.355,.542,.014,.015),(side*.045,-.292,.576,.015,.019),
                    (side*.014,-.221,.609,.018,.024)],mint)
        swing.spar([(side*.079,-.62,.37,.012,.02),(side*.069,-.482,.345,.014,.016),
                    (side*.059,-.321,.332,.014,.022),(side*.036,-.145,.346,.019,.03)],paint)
        swing.tube((side*.068,-.62,.37),(side*.096,-.62,.37),.027,ink)
        swing.tube((side*.096,-.62,.37),(side*.099,-.62,.37),.012,alloy)
    down_tube_graphics((.1505,.569),(.287,.256),.046,'ARC',.006,mint)
elif big_nine:
    # BIG.NINE XC hardtail. The straight, steep top tube meets both stays
    # low on the mast, leaving the front triangle open all the way to the BB.
    frame.spar([(0,-.14,.344,.035,.031),(0,-.201,.55,.023,.022),
                (0,-.224,.627,.025,.024),(0,-.25,.715,.02,.019)],paint)
    frame.tube((0,-.25,.715),seat,.014,ink)
    frame.tube((0,-.247,.705),(0,-.252,.72),.023,gold)
    frame.spar([(0,-.226,.627,.026,.016),(0,-.094,.677,.025,.015),
                (0,.06,.735,.028,.016),(0,.247,.806,.032,.021),
                (0,.384,.858,.038,.029)], [paint,paint,'ac6029',gold,mint])
    frame.spar([(0,-.14,.344,.036,.037),(0,-.074,.395,.037,.042),
                (0,-.015,.443,.037,.044),(0,.343,.735,.037,.044),
                (0,.414,.793,.039,.041)], [paint,'aa5223',gold,mint,gold])
    down_tube_graphics((.164,.589),(.358,.292),.037,'MERIDA',.006,ink)
    frame.tube((0,.433,.751),(0,.374,.881),.04,gold,.037)
    frame.tube((-.076,-.14,.344),(.076,-.14,.344),.038,ink,n=20)
    for side in (-1,1):
        # Paired, flattened stays clear the tyre before tapering into the seat tube.
        swing.spar([(side*.078,-.62,.37,.009,.016),(side*.066,-.505,.465,.009,.009),
                    (side*.052,-.343,.569,.012,.009),(side*.036,-.291,.6,.012,.011),
                    (side*.011,-.223,.628,.014,.015)], [gold,paint,paint,paint,paint])
        swing.spar([(side*.078,-.62,.37,.01,.016),(side*.058,-.38,.355,.015,.014),
                    (side*.048,-.273,.344,.016,.019),(side*.027,-.14,.344,.017,.025)],paint)
        swing.tube((side*.069,-.62,.37),(side*.096,-.62,.37),.02,ink)
        swing.tube((side*.096,-.62,.37),(side*.099,-.62,.37),.009,gold)
        # Thin team-colour flashes along the low, flat shoulder of the top tube.
        finish.spar([(side*.026,-.209,.634,.001,.006),(side*.026,-.094,.677,.001,.005),
                     (side*.029,.044,.729,.001,.002)],cream)
elif reign:
    # Reign Advanced: low top tube, kinked seat mast and a large, flat-sided
    # down tube with a raised carbon skid plate under the bottom bracket.
    frame.spar([(0,-.244,.687,.027,.021),(0,-.14,.703,.031,.022),
                (0,.12,.789,.035,.026),(0,.29,.844,.04,.032),(0,.386,.856,.047,.041)],paint)
    frame.spar([(0,-.144,.349,.041,.047),(0,-.195,.458,.033,.036),
                (0,-.214,.59,.03,.033),(0,-.25,.712,.027,.028),(0,-.275,.789,.023,.023)],paint)
    frame.spar([(0,-.14,.344,.044,.036),(0,-.042,.368,.046,.048),
                (0,.002,.401,.048,.057),(0,.33,.715,.048,.057),
                (0,.374,.759,.05,.06),(0,.404,.834,.05,.045)],paint)
    down_tube_graphics((.166,.558),(.328,.314),.048,'GIANT',.0075,ink)
    frame.spar([(0,-.155,.314,.045,.015),(0,-.03,.331,.046,.013),(0,.058,.395,.045,.011)],ink)
    frame.tube((0,.432,.76),(0,.371,.887),.051,paint)
    frame.tube((0,-.27,.775),seat,.025,ink)
    frame.tube((-.077,-.14,.344),(.077,-.14,.344),.043,ink,n=20)
    for side in (-1,1):
        # The rear triangle rotates with the axle. The shock and upper
        # rocker stay on the sprung frame in the game's single-pivot rig.
        swing.spar([(side*.081,-.62,.37,.013,.023),(side*.072,-.45,.478,.015,.017),
                    (side*.062,-.335,.542,.016,.02),(side*.046,-.266,.589,.016,.026)],paint)
        swing.spar([(side*.081,-.62,.37,.013,.021),(side*.065,-.46,.366,.016,.023),
                    (side*.065,-.35,.374,.018,.026),(side*.045,-.198,.395,.021,.031)],paint)
        swing.spar([(side*.045,-.207,.394,.018,.032),(side*.06,-.265,.493,.017,.022),
                    (side*.046,-.266,.589,.018,.024)],paint)
        x = side*.049
        frame.spar([(x,-.275,.587,.017,.025),(x,-.213,.622,.018,.033),
                    (x,-.108,.609,.014,.02)],ink)
        frame.tube((x,-.204,.394),(x,-.125,.37),.022,ink)
        for y,z in [(-.265,.589),(-.215,.62),(-.114,.609),(-.204,.394)]:
            frame.tube((x,y,z),(side*.069,y,z),.015,slate)
            frame.tube((side*.069,y,z),(side*.072,y,z),.008,alloy)
        finish.spar([(side*.031,-.175,.698,.0015,.008),(side*.035,.11,.787,.0015,.009),
                     (side*.04,.277,.841,.0015,.003)],cream)
        swing.tube((side*.07,-.62,.37),(side*.096,-.62,.37),.023,ink)
    # Air shock with a gold piston shaft, air can and piggyback reservoir.
    frame.tube((0,-.088,.372),(0,-.114,.61),.016,gold)
    frame.tube((0,-.10,.482),(0,-.113,.59),.036,ink)
    frame.tube((0,-.101,.491),(0,-.102,.503),.037,mint)
    frame.tube((0,-.112,.575),(0,-.055,.58),.021,slate)
    frame.tube((0,-.055,.587),(0,-.048,.517),.019,ink)
    frame.tube((-.058,-.114,.61),(.058,-.114,.61),.013,slate)
    frame.tube((0,-.084,.35),(0,-.092,.41),.025,ink)
else:
    finish.tube(bb,(0,.432,.751),.043*gauge,paint,.058*gauge)
    frame.tube((0,.23,.607),(0,.372,.708),.056*gauge,mint,.058*gauge)
    top = seat if xc else (0,-.224,.624) if enduro else (0,-.25,.706)
    finish.tube(top,crown,.028*gauge,paint,.041*gauge)
    finish.tube(bb,seat,.036,paint,.025)
    for s in (-1,1):
        rear = (s*.076,-.62,.37)
        if fat:
            swing.tube(rear,(s*.084,-.249,.358),.014,ink,.018)
            swing.tube((s*.084,-.249,.358),(s*.042,-.141,.354),.018,ink,.024)
        else:
            swing.tube(rear,(s*.042,-.141,.354),.014,ink,.024)
        if hardtail:
            bridge = (s*.073, -.374, .59)
            swing.tube(rear,bridge,.014,paint,.017)
            swing.tube(bridge,(s*.022,top[1],top[2]),.017,paint)
        else:
            swing.tube(rear,(s*.04,-.215,.598),.014,paint,.021)
            swing.tube((s*.04,-.215,.598),(s*.042,-.141,.354),.018,ink)
            frame.tube((s*.032,-.245,.635),(s*.035,-.137,.585),.018,alloy)
    if hardtail:
        # Bottle on the down tube.
        frame.tube((0,-.075,.469),(0,.097,.591),.039,ink)
        frame.tube((0,.097,.591),(0,.122,.609),.039,mint,.022)
        frame.tube((0,.122,.609),(0,.138,.62),.022,paint)
    else:
        frame.tube((0,-.146,.59),(0,.109,.53),.021,rubber)
        if enduro:
            frame.tube((0,-.105,.58),(0,.061,.541),.039,paint)
            frame.tube((0,-.029,.562),(0,.034,.547),.041,ink)
            frame.tube((0,-.10,.414),(0,.224,.644),.028,ink)
        else:
            for i in range(8):
                y = -.119+i*.023
                frame.tube((0,y,.556-.235*y),(0,y+.012,.553-.235*y),.035,gold)
if classic:
    swing.tube((.083,-base,tyre_r),(.083,-.572,.253),.016,slate)
    swing.tube((.083,-.572,.253),(.083,-.505,.197),.012,slate)
    for y,z in [(-.572,.253),(-.505,.197)]:
        swing.tube((.055,y,z),(.081,y,z),.021,ink,n=14)
        swing.tube((.078,y,z),(.098,y,z),.007,alloy)
    chain = [(.068,-.14,.426),(.052,-.55,.38),(.052,-.59,.339),(.062,-.555,.25),
             (.068,-.525,.184),(.068,-.5,.176),(.068,-.14,.262)]
    for a,b in zip(chain,chain[1:]):
        swing.tube(a,b,.004,'a6acb4',n=6)
elif folding:
    # A shorter cage keeps the lower pulley clear of the ground on the 14-inch K3.
    scale = tyre_r/.254
    def rear_point(x,y,z):
        return (x,-base+y*scale,tyre_r+z*scale)
    swing.spar([(*rear_point(.084,0,0),.012,.018),(*rear_point(.084,-.034,-.069),.015,.02),
                (*rear_point(.084,.034,-.127),.01,.013)],slate)
    for y,z in [(-.034,-.069),(.034,-.127)]:
        swing.tube(rear_point(.056,y,z),rear_point(.079,y,z),.021*scale,ink,n=14)
        swing.tube(rear_point(.079,y,z),rear_point(.099,y,z),.007,alloy)
    chain = [(.068,-.14,bb[2]+.105),rear_point(.052,-.01,.046),rear_point(.052,-.05,.006),
             rear_point(.062,-.015,-.066),rear_point(.068,.016,-.14),rear_point(.068,.044,-.146),
             (.068,-.112,bb[2]-.102)]
    for a,b in zip(chain,chain[1:]):
        swing.tube(a,b,.004,'a6acb4',n=6)
elif race_kit:
    # The guide and tension pulleys follow the axle with the chain runs.
    swing.spar([(.09,-.62,.37,.012,.018),(.09,-.663,.287,.015,.024),
                (.09,-.586,.205,.01,.014)],slate)
    for y,z in [(-.663,.287),(-.586,.205)]:
        swing.tube((.06,y,z),(.079,y,z),.026,ink,n=14)
        swing.tube((.079,y,z),(.106,y,z),.008,alloy)
    chain = [(.068,-.14,.426),(.052,-.62,.441),(.052,-.682,.405),(.056,-.682,.343),
             (.068,-.638,.288),(.068,-.608,.191),(.068,-.584,.18),(.068,-.14,.262)]
    for a,b in zip(chain,chain[1:]):
        swing.tube(a,b,.0045,'a6acb4',n=6)
else:
    frame.tube((.061,-.14,.344),(.072,-.14,.344),.088,slate,n=24)
    for z in (.262,.426):
        swing.tube((.068,-.14,z),(.068,-.62,.37+(z-.344)*.62),.006,alloy,n=6)
frame.build()
swing.build()
coating = finish.build()
enamel = bpy.data.materials.new('Enamel')
if not enamel.node_tree:
    enamel.use_nodes = True
enamel.diffuse_color = linear('dedbd0')
coat = enamel.node_tree.nodes.get('Principled BSDF')
coat.inputs['Base Color'].default_value = enamel.diffuse_color
coat.inputs['Metallic'].default_value = .32
coat.inputs['Roughness'].default_value = .28
coating.data.materials[0] = enamel
coating.data.color_attributes.remove(coating.data.color_attributes['Tint'])

fork = Part('Fork',crown)
sliders = Part('Sliders',(0,base,tyre_r) if folding or classic else (0,.62,.37))
gloves = set()
for s in (-1,1):
    leg = s*(.09 if fat else .075)
    if classic:
        x = s*.058
        if klein:
            sliders.spar([(x,.54,.33,.015,.018),(x,.476,.537,.021,.021),
                          (x,.42,.726,.024,.024)],[mint,'fafafa',paint])
            sliders.spar([(0,.42,.713,.083,.022),(0,.413,.747,.083,.022)],paint)
            fork.tube((0,.415,.737),(0,.41,.753),.037,ink)
        elif proflex:
            # Girvin leading links and the spring ahead of the steering tube.
            sliders.spar([(x,.54,.33,.014,.018),(x,.463,.55,.017,.02),
                          (x,.463,.669,.017,.024)],slate)
            for y,z in [(.463,.63),(.465,.673)]:
                sliders.tube((x,y,z),(x,.538,z+.026),.013,alloy)
                sliders.tube((x,y,z),(s*.077,y,z),.016,gold)
            fork.tube((x,.406,.777),(x,.473,.597),.015,slate)
            fork.tube((x,.392,.8),(x,.53,.837),.014,alloy)
            fork.tube((x,.406,.777),(0,.406,.777),.022,slate)
            fork.tube((x,.53,.837),(0,.53,.837),.014,ink)
            sliders.tube((x,.53,.686),(0,.53,.686),.015,ink)
            if s < 0:
                damper('FrontShock',(0,.53,.683),(0,.53,.841),mint)
        elif san:
            sliders.tube((x,.54,.33),(x,.469,.563),.031,ink)
            sliders.tube((x,.511,.42),(x,.492,.485),.033,mint)
            fork.tube((x,.497,.471),(x,.365,.905),.018,alloy)
            for y,z in [(.415,.74),(.368,.892)]:
                fork.tube((x,y,z),(0,y,z),.027,ink)
        elif duke or atx or trek:
            leg_color = gold if trek else paint
            sliders.spar([(x,.54,.33,.018,.02),(x,.499,.46,.024,.026),
                          (x,.457,.599,.026,.028)],leg_color)
            sliders.tube((x,.47,.561),(x,.457,.605),.028,slate)
            fork.tube((x,.486,.507),(x,.421,.721),.016,alloy)
            fork.tube((x,.421,.721),(0,.413,.737),.028,ink)
            for z,length in [(.422,.052),(.49,.013)]:
                y = .54-(z-.33)*.306
                sliders.tube((x,y,z),(x,y-length*.306,z+length),.027,ink if trek else mint)
            if duke:
                fork.bend([(s*.38,.39,.99),(s*.39,.441,1.012),(s*.366,.496,1.042)],.014,ink)
        elif stump:
            sliders.bend([(x,.54,.33),(x,.501,.386),(x,.467,.5),(x,.424,.708)],.014,paint)
            for z in (.694,.722):
                sliders.tube((x,.421,z),(0,.421,z),.015,paint)
            fork.tube((0,.42,.7),(0,.406,.774),.021,alloy)
            fork.tube((0,.37,.897),(s*.222,.412,.988),.013,alloy)
        elif zaskar:
            sliders.tube((x,.54,.33),(x,.457,.605),.025,gold)
            sliders.tube((x,.459,.601),(x,.451,.627),.026,slate)
            fork.tube((x,.478,.535),(x,.42,.722),.016,alloy)
            fork.tube((x,.421,.722),(0,.416,.738),.027,ink)
            sliders.tube((x,.503,.449),(x,.488,.501),.026,mint)
        else:
            # HeadShok bellows above a rigid, wide fork crown.
            sliders.spar([(x,.54,.33,.014,.022),(x,.481,.472,.019,.023),
                          (x,.431,.683,.02,.027)],ink)
            sliders.tube((x,.431,.683),(0,.43,.689),.026,ink)
            fork.tube((0,.45,.618),(0,.411,.755),.023,slate)
            for i in range(5):
                z = .69+i*.011
                y = .43-.0034*i
                fork.tube((0,y,z),(0,y-.002,z+.007),.038,ink)
            sliders.tube((x,.485,.464),(x,.479,.489),.026,paint)
        sliders.tube((s*.048,.54,.33),(s*.075,.54,.33),.013,alloy)
        if not disc_brakes:
            sliders.tube((s*.03,.468,.592),(s*.082,.469,.628),.009,alloy)
        elif s < 0:
            sliders.tube((x,.49,.388),(x,.514,.424),.017,slate)
    elif folding and not p8:
        sliders.spar([(s*.062,base,tyre_r,.013,.016),
                      (s*.06,steerer(tyre_r+.09)-.02,tyre_r+.09,.014,.017),
                      (s*.053,steerer(fork_top),fork_top,.018,.022)],ink if p10 else paint)
        sliders.tube((s*.053,steerer(fork_top),fork_top),(0,steerer(fork_top),fork_top),.022,ink)
        sliders.tube((s*.051,base,tyre_r),(s*.078,base,tyre_r),.013,alloy)
        if k3:
            sliders.tube((s*.056,.412,.3),(s*.043,.422,.356),.008,ink)
        fork.bend([(s*.28,.406,.974),(s*.161,.477,.887),(s*.064,.521,head_top+.081),
                   (s*.032,.493,head_top+.019),(s*.024,steerer(head_top),head_top)],.0035,ink)
    elif p8:
        # The same steering transform moves both rigid fork blades and the post.
        sliders.spar([(s*.063,.52,.254,.013,.019),(s*.063,.491,.329,.014,.017),
                      (s*.057,.454,.531,.019,.021)],paint)
        sliders.tube((s*.057,.454,.531),(0,.453,.533),.021,ink)
        sliders.tube((s*.05,.52,.254),(s*.08,.52,.254),.013,alloy)
        fork.bend([(s*.28,.406,.974),(s*.184,.472,.887),(s*.079,.527,.766),
                   (s*.036,.493,.693),(s*.025,.424,.671)],.004,ink)
    elif beam:
        if s < 0:
            # A single telescoping blade on the brake side.
            sliders.spar([(-.081,.62,.37,.024,.033),(-.081,.586,.474,.028,.044),
                          (-.081,.499,.649,.027,.039)],paint)
            fork.tube((-.081,.54,.531),(-.081,.392,.85),.024,alloy)
            fork.tube((-.081,.399,.836),(0,.388,.836),.04,ink)
            fork.tube((-.081,.384,.887),(0,.368,.892),.023,mint)
            sliders.tube((-.081,.565,.52),(-.081,.544,.565),.046,mint)
    elif truss:
        sliders.tube((leg,.62,.37),(leg,.47,.695),.022,gold)
        sliders.tube((leg,.62,.37),(leg,.59,.432),.033,ink)
        fork.tube((leg,.522,.577),(leg,.36,.916),.031,paint)
        for y,z in [(.4,.83),(.366,.9)]:
            fork.tube((leg,y,z),(0,y,z),.027,slate)
        fork.tube((leg,.503,.614),(leg,.49,.643),.032,mint)
    elif big_nine:
        # Short exposed stanchions, narrow lowers and a single crown.
        fork.tube((leg,.506,.615),(leg,.402,.839),.016,'868d96')
        fork.tube((leg,.407,.831),(0,.397,.834),.024,ink)
        sliders.spar([(leg,.62,.37,.016,.022),(leg,.572,.478,.021,.024),
                      (leg,.467,.704,.023,.025)],ink)
        sliders.tube((leg,.476,.684),(leg,.465,.708),.026,slate)
        for y,z,d in [(.55,.524,.068),(.511,.608,.012)]:
            sliders.tube((leg,y,z),(leg,y-.46*d,z+d),.025,gold)
        sliders.tube((leg,.62,.37),(s*.095,.62,.37),.012,alloy)
        fork.tube((s*.24,.409,.988),(s*.257,.407,.989),.019,gold)
    elif arc or reign:
        fork.tube((leg,.526,.574),(leg,.397,.853),.021,gold)
        fork.tube((leg,.404,.837),(0,.392,.837),.035,ink)
        sliders.spar([(leg,.62,.37,.021,.026),(leg,.582,.456,.026,.031),
                      (leg,.509,.615,.03,.034),(leg,.493,.65,.029,.031)],ink)
        sliders.tube((leg,.501,.635),(leg,.491,.656),.035,slate)
        bands = [(.576,.469,.055),(.544,.538,.013),(.532,.564,.008)] if arc else [(.55,.525,.011),(.54,.547,.048)]
        for y,z,d in bands:
            sliders.tube((leg,y,z),(leg,y-d*.46,z+d),.034,mint)
        sliders.tube((leg,.62,.37),(s*.1,.62,.37),.016,alloy)
        fork.tube((s*.25,.407,.988),(s*.27,.406,.99),.02,mint)
    else:
        sliders.tube((leg,.62,.37),(leg,.498,.639),.031*gauge,ink,.026*gauge)
        fork.tube((leg,.545,.524),(leg,.394,.846),.019*gauge,gold)
        sliders.tube((leg,.58,.45),(leg,.535,.55),.032*gauge,paint,.03*gauge)
        fork.tube((leg+s*.003,.399,.836),(0,.388,.836),.033*gauge,ink)
    if fat:
        sliders.tube((s*.075,.62,.37),(leg,.62,.37),.026,ink)
    fork.tube((0,.4,.952),(s*.225,.411,.988),.017,alloy if stump else slate,.013)
    fork.tube((s*.225,.411,.988),(s*.39,.39,.99),.017,rubber)
    fork.tube((s*.28,.403,.99),(s*.35,.446,.958),.007,alloy)
    first = len(fork.verts)
    fork.oval((s*.338,.397,.994),(.053,.049,.04),'122339')
    fork.oval((s*.338,.393,1.016),(.042,.044,.025),orange)
    gloves.update(range(first,len(fork.verts)))
if folding and not p8:
    fork.tube((0,steerer(head_top),head_top),crown,.022,ink,.017)
    fork.tube((0,steerer(head_top-.01),head_top-.01),(0,steerer(head_top+.032),head_top+.032),.03,slate)
    fork.tube((.027,steerer(head_top),head_top),(.027,steerer(head_top+.077),head_top+.077),.007,alloy)
    fork.tube((0,steerer(.8),.8),(0,steerer(.82),.82),.023,paint)
elif p8:
    fork.tube((0,.42,.674),crown,.023,ink,.018)
    fork.tube((0,.423,.661),(0,.412,.708),.032,slate)
    fork.tube((.028,.414,.686),(.028,.394,.762),.009,alloy)
    fork.tube((0,.385,.817),(0,.38,.84),.024,paint)
fork.tube((0,.37,.89),(0,.4,.954),.026,ink)
if truss:
    fork.tube((-.21,.41,.985),(.21,.41,.985),.012,paint)
    fork.spar([(0,.49,.786,.114,.009),(0,.467,.868,.137,.012),
               (0,.43,.962,.12,.009)],ink)
    for x in (-.044,.044):
        fork.tube((x-.025,.479,.861),(x+.025,.441,.941),.014,mint)
fork.build()
sliders.build()
crank = Part('Crank',bb)
if folding:
    crank.hoop((.068,-.14,bb[2]),.096,[(-.005,-.012),(.005,-.012),(.005,.009),(-.005,.009)],ink,40)
    crank.hoop((.074,-.14,bb[2]),.099,[(-.002,-.003),(.002,-.003),(.002,.003),(-.002,.003)],alloy,40)
    for i in range(5):
        t = tau*i/5
        y,z = -.14+.089*math.cos(t),bb[2]+.089*math.sin(t)
        crank.tube((.068,-.14,bb[2]),(.068,y,z),.017,slate,.011)
        crank.tube((.077,y,z),(.082,y,z),.006,alloy)
elif race_kit:
    crank.hoop((.068,-.14,bb[2]),.073,[(-.006,-.01),(.006,-.01),(.006,.009),(-.006,.009)],ink,32)
    for i in range(4):
        t = tau*i/4+.35
        y,z = -.14+.069*math.cos(t),bb[2]+.069*math.sin(t)
        crank.tube((.068,-.14,bb[2]),(.068,y,z),.014,slate,.01)
        crank.tube((.076,y,z),(.08,y,z),.006,alloy)
for s in (-1,1):
    crank.tube((s*.082,-.14,bb[2]),(s*.09,-.14+s*.166,bb[2]),.019,slate,.014)
    crank.tube((s*.09,-.14+s*.166,bb[2]),(s*.17,-.14+s*.166,bb[2]),.016,gold)
    if sculpted:
        for x in (.094,.163):
            crank.tube((s*x,-.19+s*.166,bb[2]),(s*x,-.09+s*.166,bb[2]),.007,slate)
        for offset in (-.047,.047):
            y = -.14+s*.166+offset
            crank.tube((s*.09,y,bb[2]),(s*.168,y,bb[2]),.007,gold)
        crank.tube((s*.091,-.14,bb[2]),(s*.103,-.14,bb[2]),.023,alloy)
crank.build()

hip = Vector((0,-.235,1.047))
body = Part('Rider',hip)
body.oval(hip,(.179,.144,.128),ink)
# Tapered jersey, yoke, collar, hydration pack and reflective strips.
body.rings([[(w*math.cos(i*tau/16),y+d*math.sin(i*tau/16),z-.045*math.sin(i*tau/16))
             for i in range(16)] for z,y,w,d in [(1.05,-.232,.177,.16),(1.16,-.154,.158,.154),
             (1.32,.025,.193,.167),(1.43,.126,.222,.156),(1.483,.161,.17,.113)]], orange)
body.oval((0,.144,1.426),(.241,.134,.089),cream)
body.tube((0,.12,1.38),(0,.239,1.53),.082,ink)
body.tube((0,-.278,1.235),(0,-.06,1.462),.107,ink,.119)
body.tube((0,-.357,1.29),(0,-.15,1.505),.048,paint,.057)
for s in (-1,1):
    body.tube((s*.104,-.28,1.24),(s*.104,-.076,1.451),.014,mint)
    body.tube((s*.116,-.08,1.438),(s*.15,.19,1.474),.021,slate)
# Full-face helmet with goggle strap, peak and chin guard.
body.oval((0,.289,1.598),(.155,.177,.161),ink,20)
body.oval((0,.282,1.66),(.159,.174,.117),orange,20)
body.oval((0,.282,1.694),(.06,.166,.09),cream,16)
body.oval((0,.281,1.618),(.163,.184,.034),mint,20)
body.oval((0,.427,1.61),(.147,.068,.062),rubber,16)
body.oval((0,.447,1.61),(.135,.055,.05),lens,16)
body.oval((0,.434,1.683),(.153,.132,.017),red,16)
body.oval((0,.419,1.515),(.129,.099,.054),orange)
body.oval((0,.502,1.519),(.076,.021,.032),ink)
for s in (-1,1):
    body.tube((s*.128,.268,1.577),(s*.102,.441,1.512),.037,cream)
    body.tube((s*.132,.283,1.6),(s*.159,.283,1.6),.024,slate)
body.build()

# Each limb is authored down local -Z. The runtime solves the same two-link
# chain against the moving pedals and bars; the .blend keeps a complete pose.
def limb(part, a, b):
    obj = part.build()
    obj.location = a
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = Vector((0,0,-1)).rotation_difference(b-a)

def joint(a,b,guide,length):
    line = b-a
    u = line.normalized()
    return (a+b)/2 + (guide-u*guide.dot(u)).normalized()*math.sqrt(length**2-line.length_squared/4)

for s,suffix in [(-1,'L'),(1,'R')]:
    a = hip+Vector((s*.123,0,0))
    foot = Vector((s*.127,-.14+s*.166,bb[2]))
    b = foot+Vector((0,-.065,.088))
    k = joint(a,b,Vector((s*.12,1,0)),.433)
    thigh = Part('Thigh'+suffix)
    thigh.tube((0,0,0),(0,0,-.37),.099,ink,.074,14)
    thigh.tube((0,0,-.294),(0,0,-.327),.082,paint,.08)
    thigh.tube((0,0,-.34),(0,0,-.434),.07,slate,.06)
    thigh.oval((0,0,-.421),(.077,.081,.084),rubber)
    limb(thigh,a,k)
    shin = Part('Shin'+suffix)
    shin.tube((0,0,0),(0,0,-.17),.072,slate,.065)
    shin.tube((0,0,-.17),(0,0,-.433),.065,ink,.04)
    shin.tube((0,0,-.314),(0,0,-.352),.054,mint,.052)
    limb(shin,k,b)
    shoe = Part('Shoe'+suffix,foot)
    shoe.oval(foot+Vector((0,-.021,.043)),(.062,.136,.048),cream)
    shoe.oval(foot+Vector((0,-.023,.064)),(.062,.135,.046),slate)
    shoe.oval(b,(.061,.086,.054),ink)
    shoe.build()
    a = Vector((s*.205,.14,1.411))
    b = Vector((s*.338,.397,.994))
    e = joint(a,b,Vector((s*.79,-1,0)),.313)
    sleeve = Part('Sleeve'+suffix)
    sleeve.oval((0,0,-.038),(.088,.092,.104),orange)
    sleeve.tube((0,0,-.045),(0,0,-.282),.091,orange,.063)
    sleeve.tube((0,0,-.194),(0,0,-.241),.077,cream,.071)
    sleeve.oval((0,0,-.302),(.064,.065,.073),ink)
    limb(sleeve,a,e)
    arm = Part('Arm'+suffix)
    arm.tube((0,0,0),(0,0,-.308),.062,ink,.035)
    arm.tube((0,0,-.244),(0,0,-.278),.044,red,.041)
    limb(arm,e,b)

bpy.context.view_layer.update()
rig = ('Frame','Paint','Fork','Sliders','Crank','Swingarm','FrontWheel','RearWheel','FrontShock','RearShock')
if '--thumbnail-only' not in sys.argv:
    if model == 'mtb' or sculpted:
        bpy.ops.wm.save_as_mainfile(filepath=str(root/f'art/{model}.blend'),compress=True)
    for obj in scene.objects:
        obj.select_set(obj.name in rig)
    bpy.ops.export_scene.gltf(filepath=str(root/f'public/vehicles/{model}.glb'),export_format='GLB',use_selection=model != 'mtb',
        export_yup=True,export_animations=False,export_vertex_color='ACTIVE',export_texcoords=False)
if '--thumbnail' in sys.argv or '--thumbnail-only' in sys.argv:
    # Use the same asset for the garage thumbnail. No game or browser required.
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 12
    scene.cycles.max_bounces = 2
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.render.resolution_x,scene.render.resolution_y = 528,254
    scene.render.resolution_percentage = 100
    scene.world = bpy.data.worlds.new('Daylight')
    scene.world.color = (.7,.76,.83)
    # Show the structural work at garage scale without the rider hiding it.
    for obj in scene.objects:
        obj.hide_render = obj.name not in rig
    # The hands belong to the steering rig in the GLB, not the bare bike.
    import bmesh
    mesh = scene.objects['Fork'].data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.index in gloves],context='VERTS')
    bm.to_mesh(mesh)
    bm.free()
    scene.objects['Crank'].rotation_euler.x = -.68
    target = Vector((0,0,.53))
    for pos,energy in [((3,2,5),560),((-2,-3,3),480)]:
        bpy.ops.object.light_add(type='AREA',location=pos)
        light = bpy.context.object
        light.data.energy,light.data.size = energy,3
        light.rotation_euler = (target-light.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.camera_add(location=(5,1.18,1.27))
    cam = scene.camera = bpy.context.object
    cam.rotation_euler = (target-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type,cam.data.ortho_scale = 'ORTHO',2.47
    scene.render.filepath = str(root/f'public/vehicles/{model}.png')
    bpy.ops.render.render(write_still=True)
