"""Granite Pass. Blender Z in metres, Y follows the trail. Run from repo root:
nice -n 15 blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-granite-water.py
"""
from pathlib import Path
import bpy
import json
import numpy as np

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
rng = np.random.default_rng(65841)
tau = 2*np.pi
payload = {}

def sheet(name, x, y, height, offset, colour):
    rows, cols = x.shape
    p = np.stack([x,y,height],axis=-1).reshape((-1,3))
    i = np.arange(rows*cols).reshape(rows,cols)[:-1,:-1].ravel()
    faces = np.stack([i,i+1,i+cols+1,i+cols],axis=-1)
    g = bpy.data.meshes.new(name)
    g.from_pydata(p.tolist(),[],faces.tolist())
    g.update()
    assert not g.validate()
    obj = bpy.data.objects.new(name,g)
    scene.collection.objects.link(obj)
    obj.location.x = offset
    layer = g.color_attributes.new('Surface','FLOAT_COLOR','POINT')
    layer.data.foreach_set('color',np.column_stack([colour.reshape((-1,3)),np.ones(len(p))]).astype('f').ravel())
    mat = bpy.data.materials.new(name)
    if not mat.node_tree: mat.use_nodes = True
    tree = mat.node_tree
    tint = tree.nodes.new('ShaderNodeVertexColor')
    tint.layer_name = 'Surface'
    tree.links.new(tint.outputs[0],tree.nodes.get('Principled BSDF').inputs['Base Color'])
    g.materials.append(mat)
    return g

def stamp(key,x,y,h,wetness,offset):
    pigment = np.array([.47,.31,.174])*(1-.79*wetness[:,:,None])
    g = sheet(key,x,y,h,offset,pigment)
    payload[key] = dict(cols=x.shape[1],rows=x.shape[0],step=float(x[0,1]-x[0,0]),
        height=[round(v.co.z*1000) for v in g.vertices],
        wet=np.rint(wetness.ravel()*255).astype(int).tolist())

# Paired hollows with displaced soil, a wandering third wheel line, and
# a broken centre crown. Both ends have identical value and gradient.
y,x = np.mgrid[0:48.01:.25,-5:5.01:.25]
a = y*tau/48
wander = .14*np.sin(2*a+.4) + .073*np.sin(5*a) + .029*np.cos(11*a)
r = np.abs(x - wander)
width = .335 + .059*np.sin(3*a+x) + .031*np.cos(9*a)
strength = .69 + .22*np.sin(3*a+.6*x) + .08*np.cos(5*a-x)
d = np.abs(r - 1.04)
wheel = np.exp(-(d/width)**2)
ridge = np.exp(-((d-.5)/.21)**2)
old = np.exp(-((x+2.58+.35*np.cos(2*a))/.37)**2) * (.5+.5*np.sin(3*a))
h = strength*(.026*ridge - .059*wheel) - .026*old
h += .009*np.sin(2.6*x+8*a)*np.cos(1.7*x-3*a) + .012*np.exp(-r*r)
fade = np.clip((4.6-r)/1.5,0,1)
stamp('ruts',x,y,h*fade,(.57*wheel*strength+.32*old)*fade,0)

# Rounded basin cut by a wheel, with a raised, irregular displaced rim.
y,x = np.mgrid[-2.5:2.501:.125,-2.5:2.501:.125]
d = np.hypot((x+.13*np.sin(3*y)+.09*y)/1.18,y/1.72)
d += .047*np.sin(x*6+y*4)+.025*np.cos(x*7-y*5)
h = -.104*np.exp(-(d/.78)**3) + .034*np.exp(-((d-1.04)/.19)**2)
h *= np.clip((2.5-np.maximum(abs(x),abs(y)))*3,0,1)
wet = np.clip((1.31-d)*1.65,0,1)*np.clip((2.5-np.maximum(abs(x),abs(y)))*3,0,1)
stamp('bowl',x,y,h,wet,9)

# Water-worn pebble. Share a single bevel and bake the darker underside.
points,faces,tints = [],[],[]
for j,(z,r,k) in enumerate([(-.91,.69,.26),(.19,1,.69),(.85,.68,1.14)]):
    for i in range(6):
        a = tau*i/6 + .11*j
        points.append((r*np.cos(a)*rng.uniform(.83,1.06),r*np.sin(a),z+.11*np.sin(a+.6)))
        tints.extend((k,k*.987,k*.912))
        if j:
            v = 6*j+i; w = 6*j+(i+1)%6
            faces.append((v-6,w-6,w,v))
faces.extend([(5,4,3,2,1,0),(12,13,14,15,16,17)])
mesh = bpy.data.meshes.new('Shingle')
mesh.from_pydata(points,[],faces)
mesh.update()
mesh.calc_loop_triangles()
stone = bpy.data.objects.new('Shingle',mesh)
scene.collection.objects.link(stone)
stone.location = (9,5,0)
payload['pebble'] = dict(p=[round(n*1000) for x,y,z in points for n in (x,z,-y)],
    i=[i for face in mesh.loop_triangles for i in face.vertices],c=[round(c*1000) for c in tints])

# Periodic, advected wave trains. The two signed slopes drive glints;
# blue encodes narrow, torn ribbons of whitewater rather than cloud noise.
res = 384
v,u = np.mgrid[0:res,0:res]/res
def noise(nx,ny):
    grid = rng.standard_normal((ny,nx))
    def coord(t):
        i = np.floor(t).astype(int)
        f = t-i
        return i,f*f*(3-2*f)
    i,s = coord(u*nx)
    j,t = coord(v*ny)
    return (grid[j,i]*(1-s)+grid[j,(i+1)%nx]*s)*(1-t) + (grid[(j+1)%ny,i]*(1-s)+grid[(j+1)%ny,(i+1)%nx]*s)*t
warp = noise(7,5)
eddy = noise(21,13)
capillary = noise(63,72)
wave = .009*np.sin(tau*(u*4+v*18)+warp*1.8+eddy*.66)
wave += .005*np.sin(tau*(u*9-v*32)+warp*.9+eddy*1.5)
wave += .0027*capillary + .006*noise(32,19)
def slope(axis):
    return (np.roll(wave,-1,axis)-np.roll(wave,1,axis))*res/12
foam = np.clip((.32-abs(noise(46,11)+.3*warp+.15*capillary))*3.8,0,1)
foam *= np.clip(.39+.47*eddy+.28*capillary,0,1)
data = np.stack([.5+1.65*slope(1),.5+1.65*slope(0),foam,np.ones_like(u)],axis=-1)
img = bpy.data.images.new('Riffles • slopes and foam',width=res,height=res,alpha=False)
img.colorspace_settings.name='Non-Color'
img.pixels.foreach_set(np.clip(data,0,1).astype('f').ravel())
img.filepath_raw = str(root/'public/scenery/granite-current.png')
img.file_format = 'PNG'
img.save()
img.pack()
g = sheet('Riffles',6*u[::3,::3],6*v[::3,::3],wave[::3,::3],-13,
    np.array([.03,.115,.136])+foam[::3,::3,None]*np.array([.62,.65,.69]))
(root/'src/simulation/granite-wear.json').write_text(json.dumps(payload,separators=(',',':'))+'\n')
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.shading.color_type='VERTEX'
        area.spaces.active.region_3d.view_location=(0,6,0)
        area.spaces.active.region_3d.view_distance=32
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/granite-water.blend'),compress=True)
