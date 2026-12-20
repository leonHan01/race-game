"""blender -b -t 1 -P scripts/blender-mtb.py -- --thumbnail
Metres, +Y forward. Each moving part exports as one vertex-coloured primitive.
"""
import bpy
import math
import sys
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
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
tau = math.tau

def linear(h):
    return [((int(h[i:i+2], 16)/255 + .055)/1.055)**2.4 for i in (0,2,4)] + [1]

class Part:
    def __init__(self, name, pivot=(0,0,0)):
        self.name, self.pivot = name, Vector(pivot)
        self.verts, self.faces, self.colors = [], [], []

    def rings(self, rows, tint, loop=False):
        start, n = len(self.verts), len(rows[0])
        for row in rows:
            self.verts.extend(Vector(p)-self.pivot for p in row)
            self.colors.extend(linear(tint)*n)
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

# Trail tyres, alternating shoulder knobs, crossed spokes and brake rotors.
for side, name in [(1,'FrontWheel'),(-1,'RearWheel')]:
    y = side*.62
    hub = (0,y,.37)
    wheel = Part(name,hub)
    wheel.hoop(hub,.338,[(-.027,-.023),(0,-.028),(.027,-.023),(.038,.004),(.026,.025),(-.026,.025),(-.038,.004)],rubber,56)
    wheel.hoop(hub,.302,[(-.016,-.014),(.016,-.014),(.022,.013),(-.022,.013)],slate,48)
    for s in (-1,1):
        wheel.hoop((s*.027,y,.37),.32,[(-.003,-.005),(.003,-.005),(.003,.005),(-.003,.005)],'b17e51',48)
    wheel.tube((-.075,y,.37),(.075,y,.37),.029,paint)
    for i in range(48):
        t = i*tau/48
        s = (-1)**i
        def radial(x,r,angle=t):
            return (x,y+r*math.cos(angle),.37+r*math.sin(angle))
        wheel.tube(radial(-s*.012,.36),radial(s*.033,.355,t+.024),.011,rubber,n=5)
        if i%2 == 0:
            spoke = (-1)**(i//2)
            wheel.tube(radial(.045*spoke,.023,t+.48*(-1)**(i//4)),radial(0,.297),.0025,alloy,n=5)
        if i%8 == 0:
            wheel.tube(radial(-.057,.019),radial(-.057,.092,t+.2),.005,alloy,n=6)
        if i%12 < 3:
            wheel.tube(radial(0,.291),radial(0,.291,t+tau/48),.006,mint,n=5)
    wheel.hoop((-.057,y,.37),.092,[(-.003,-.009),(.003,-.009),(.003,.009),(-.003,.009)],alloy,32)
    if side < 0:
        wheel.tube((.035,y,.37),(.069,y,.37),.104,slate,.039,24)
    wheel.build()

frame = Part('Frame')
finish = Part('Paint')
bb, seat, crown = (0,-.14,.344),(0,-.277,.806),(0,.368,.892)
swing = Part('Swingarm',bb)
finish.tube(bb,(0,.432,.751),.043,paint,.058)
frame.tube((0,.23,.607),(0,.372,.708),.056,mint,.058)
finish.tube((0,-.25,.706),crown,.028,paint,.041)
finish.tube(bb,seat,.036,paint,.025)
frame.tube(seat,(0,-.296,.893),.019,alloy)
frame.oval((0,-.273,.902),(.078,.144,.027),rubber)
frame.tube((0,.441,.735),crown,.048,ink)
for s in (-1,1):
    rear = (s*.076,-.62,.37)
    swing.tube(rear,(s*.042,-.141,.354),.014,ink,.024)
    swing.tube(rear,(s*.04,-.215,.598),.014,paint,.021)
    swing.tube((s*.04,-.215,.598),(s*.042,-.141,.354),.018,ink)
    frame.tube((s*.032,-.245,.635),(s*.035,-.137,.585),.018,alloy)
frame.tube((0,-.146,.59),(0,.109,.53),.021,rubber)
for i in range(8):
    y = -.119+i*.023
    frame.tube((0,y,.556-.235*y),(0,y+.012,.553-.235*y),.035,gold)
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
sliders = Part('Sliders',(0,.62,.37))
for s in (-1,1):
    sliders.tube((s*.075,.62,.37),(s*.075,.498,.639),.031,ink,.026)
    fork.tube((s*.075,.545,.524),(s*.075,.394,.846),.019,gold)
    sliders.tube((s*.075,.58,.45),(s*.075,.535,.55),.032,paint,.03)
    fork.tube((s*.078,.399,.836),(0,.388,.836),.033,ink)
    fork.tube((0,.4,.952),(s*.225,.411,.988),.017,slate,.013)
    fork.tube((s*.225,.411,.988),(s*.39,.39,.99),.017,rubber)
    fork.tube((s*.28,.403,.99),(s*.35,.446,.958),.007,alloy)
    fork.oval((s*.338,.397,.994),(.053,.049,.04),ink)
    fork.oval((s*.338,.393,1.016),(.042,.044,.025),orange)
fork.tube((0,.37,.89),(0,.4,.954),.026,ink)
fork.build()
sliders.build()
crank = Part('Crank',bb)
for s in (-1,1):
    crank.tube((s*.082,-.14,.344),(s*.09,-.14+s*.166,.344),.019,slate,.014)
    crank.tube((s*.09,-.14+s*.166,.344),(s*.17,-.14+s*.166,.344),.016,gold)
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
    foot = Vector((s*.127,-.14+s*.166,.344))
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
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/mtb.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'public/vehicles/mtb.glb'),export_format='GLB',
    export_yup=True,export_animations=False,export_vertex_color='ACTIVE',export_texcoords=False)
if '--thumbnail' in sys.argv:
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
    target = Vector((0,0,.89))
    for pos,energy in [((3,2,5),560),((-2,-3,3),480)]:
        bpy.ops.object.light_add(type='AREA',location=pos)
        light = bpy.context.object
        light.data.energy,light.data.size = energy,3
        light.rotation_euler = (target-light.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.camera_add(location=(5,2.2,1.65))
    cam = scene.camera = bpy.context.object
    cam.rotation_euler = (target-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type,cam.data.ortho_scale = 'ORTHO',3.98
    scene.render.filepath = str(root/'public/vehicles/mtb.png')
    bpy.ops.render.render(write_still=True)
