"""blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-pavement.py
Road coordinates in metres. X crosses the lane, Y points downhill, Z is relief.
"""
import bpy
import json
from pathlib import Path
import numpy as np

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
parts = {}
points, faces, colors = [], [], []

def panel(corners, color):
    faces.append(tuple(range(len(points), len(points)+len(corners))))
    points.extend(corners)
    colors.extend([color]*len(corners))

def plate(w, d, z, color, y=0):
    panel([(-w,y-d,z),(w,y-d,z),(w,y+d,z),(-w,y+d,z)], color)

def finish(name, offset):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    assert not mesh.validate()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location.x = offset
    layer = mesh.color_attributes.new('Surface','FLOAT_COLOR','POINT')
    for v, c in zip(layer.data, colors):
        v.color = (*c, 1)
    mat = bpy.data.materials.new(name)
    if not mat.node_tree: mat.use_nodes = True
    tree = mat.node_tree
    tint = tree.nodes.new('ShaderNodeVertexColor')
    tint.layer_name = 'Surface'
    tree.links.new(tint.outputs[0], tree.nodes.get('Principled BSDF').inputs['Base Color'])
    mesh.materials.append(mat)
    mesh.calc_loop_triangles()
    parts[name] = dict(p=[round(x*1000) for p in points for x in p],
                       c=[round(v*1000) for c in colors for v in c],
                       i=[i for t in mesh.loop_triangles for i in t.vertices])
    print(name, len(mesh.loop_triangles))
    points.clear()
    faces.clear()
    colors.clear()

# Low bevel and two inset amber reflectors inside the double yellow line.
plate(.06, .078, .003, (.021,.024,.027))
plate(.047, .036, .021, (.46,.45,.39))
for s in (-1,1):
    panel([(-.058,.073*s,.004),(.058,.073*s,.004),(.047,.036*s,.021),(-.047,.036*s,.021)],
          (.22,.20,.16))
    panel([(-.039,.069*s,.008),(.039,.069*s,.008),(.036,.043*s,.021),(-.036,.043*s,.021)],
          (1.9,.81,.038))
    panel([(.058*s,-.073,.004),(.058*s,.073,.004),(.047*s,.036,.021),(.047*s,-.036,.021)],
          (.098,.092,.076))
finish('stud',0)

# Recess shadow, cast rim and raised leading edges on each drain rib.
plate(.265,.478,.004,(.105,.096,.081))
plate(.226,.433,.007,(.012,.014,.016))
for j in range(-4,5):
    y = .091*j
    plate(.227,.022,.013,(.15,.148,.135),y)
    panel([(-.227,y-.033,.008),(.227,y-.033,.008),(.227,y-.022,.013),(-.227,y-.022,.013)],
          (.27,.27,.23))
finish('drain',.55)

# Tileable linear data. R = crushed aggregate, G = sealed cracks and
# patch boundaries, B = mottling. Sample at independent physical scales.
size = 512
rng = np.random.default_rng(72951)
v,u = (np.indices((size,size), dtype=np.float32)+.5)/size

def noise(n):
    grid = rng.standard_normal((n,n), dtype=np.float32)
    x,y = u*n, v*n
    a,b = x.astype(int), y.astype(int)
    x,y = x-a, y-b
    x,y = x*x*(3-2*x), y*y*(3-2*y)
    return ((1-y)*((1-x)*grid[b,a]+x*grid[b,(a+1)%n])
            + y*((1-x)*grid[(b+1)%n,a]+x*grid[(b+1)%n,(a+1)%n]))

grain = rng.standard_normal(u.shape)
chips = noise(192)
aggregate = .5+.098*grain+.14*chips+.046*noise(57)
aggregate += .12*(chips>1.1)-.1*(chips<-1)
cloud = .5+.117*noise(5)+.098*noise(13)+.086*noise(37)+.052*noise(94)+.036*grain
seals = np.full_like(u,.78)
x = u+.0025*noise(29)+.0011*noise(99)
y = v+.0019*noise(24)+.0009*noise(103)
for cx,cy,w,h in [(.23,.24,.06,.091),(.72,.75,.099,.05),(.87,.31,.034,.09)]:
    dist = np.maximum(abs(x-cx)-w, abs(y-cy)-h)
    seals[dist<0] -= .135
    seals -= .28*np.clip(1-abs(dist)*320,0,1)

# Broken, branching tar seams with feathered ends, not a uniform crack grid.
def seam(ax,ay,bx,by,r):
    t = np.clip(((x-ax)*(bx-ax)+(y-ay)*(by-ay))/((ax-bx)**2+(ay-by)**2),0,1)
    dist = np.hypot(x-ax-t*(bx-ax),y-ay-t*(by-ay))
    seals[:] = np.minimum(seals,.78-.54*np.clip(1-dist/r,0,1))
for a,b in [((.08,.58),(.43,.63)),((.34,.61),(.37,.45)),((.59,.15),(.65,.47)),
            ((.61,.26),(.79,.16)),((.57,.89),(.96,.91)),((.13,.72),(.19,.96))]:
    pos = np.array(a)
    for j in range(1,13):
        end = np.array(a)+(np.array(b)-a)*j/12 + rng.normal(0,.007,2)
        seam(*pos,*end,rng.uniform(.0017,.0037))
        pos = end

# Exposed chips have a chipped facet, a brighter top and a dark contact rim.
# Work on the periodic grid in pixels. Clusters taper into smooth stretches.
rock_rng = np.random.default_rng(3719)
relief = np.zeros_like(u)
for _ in range(128):
    cx, cy = rock_rng.uniform(0,size,2)
    for _ in range(rock_rng.integers(3,14)):
        px,py = (cx,cy) + rock_rng.normal(0,16,2)
        r = rock_rng.uniform(1.7,6.3)
        a = rock_rng.uniform(0,np.pi)
        yy,xx = np.mgrid[-9:10,-9:10]
        dx,dy = xx-(px%1), yy-(py%1)
        along = (dx*np.cos(a)+dy*np.sin(a))/r
        across = (dy*np.cos(a)-dx*np.sin(a))/(r*rock_rng.uniform(.44,.93))
        edge = np.maximum.reduce([abs(along), abs(across), abs(along+.66*across-.2)*.82,
                                  abs(across-.51*along+.18)*.83])
        bevel = np.clip((1-edge)*r,0,1)
        inset = np.exp(-((edge-1)*r)**2)
        chip = (.34+.08*across-.05*along)*bevel-.21*inset
        iy,ix = (yy+int(np.floor(py)))%size,(xx+int(np.floor(px)))%size
        relief[iy,ix] = np.where(abs(chip)>abs(relief[iy,ix]),chip,relief[iy,ix])
aggregate = aggregate*.83 + .085 + relief
cloud += .32*relief

# Fine striations and polished mineral patches interrupt the crushed
# aggregate. Keep the long strokes in the direction of travel. Modular
# indices ensure that chips which cross an edge meet the opposite side.
abrasion = np.zeros_like(u)
for _ in range(310):
    cx,cy = rock_rng.uniform(0,size,2)
    tilt = rock_rng.normal(0,.26)
    length = rock_rng.uniform(5,28)
    for j in range(rock_rng.integers(2,7)):
        px,py = (cx,cy)+rock_rng.normal(0,6,2)
        dy,dx = np.mgrid[-30:31,-17:18]
        ny = (dy-(py%1))/length
        nx = (dx-(px%1)-tilt*dy)/rock_rng.uniform(.55,1.86)
        cut = np.maximum(0,1-nx*nx-ny*ny)
        iy,ix = (dy+int(np.floor(py)))%size,(dx+int(np.floor(px)))%size
        abrasion[iy,ix] += rock_rng.uniform(.08,.29)*cut
veins = np.exp(-abs(noise(9)+.36*noise(27)+.14*noise(62))*7)
smooth = np.clip(.29*noise(6)+.23*noise(18)-.034,0,.76)
aggregate = .5+(aggregate-.5)*(1-.55*smooth)-.57*abrasion-.068*veins
cloud += .089*veins-.14*smooth-.61*abrasion

image = bpy.data.images.new('Mountain asphalt',width=size,height=size,alpha=False)
image.colorspace_settings.name = 'Non-Color'
image.pixels.foreach_set(np.clip(np.stack((aggregate,seals,cloud,np.ones_like(u)),axis=-1),0,1).astype(np.float32).ravel())
image.filepath_raw = str(root/'public/scenery/pavement.png')
image.file_format = 'PNG'
image.save()
image.pack()
image.use_fake_user = True
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/pavement.blend'),compress=True)
(root/'src/render/generated/pavement.json').write_text(json.dumps(parts,separators=(',',':'))+'\n')
