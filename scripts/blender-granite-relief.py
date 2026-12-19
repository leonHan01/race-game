"""Granite Pass: 384 m of tileable relief, Z up. One vertex per tyre-grid node.
Generate with blender -b -t 1 --factory-startup -P scripts/blender-granite-relief.py
To export a sculpt, open granite-relief.blend instead and append -- --export.
Keep the grid topology unchanged. The final row/column are display duplicates.
"""
import bpy
import sys
import json
import numpy as np
from pathlib import Path

root = Path(__file__).resolve().parents[1]
size = 128
step = 3
rng = np.random.default_rng(71747)

def field(x, y, cells):
    # Smooth periodic noise, with fractional coordinates for domain warping.
    a = rng.standard_normal((cells,cells))
    def coord(t):
        u = t * cells / size
        i = np.floor(u).astype(int)
        s = u-i
        return i % cells, (i+1) % cells, s*s*(3-2*s)
    i,j,s = coord(x)
    k,l,t = coord(y)
    return (1-t)*((1-s)*a[k,i]+s*a[k,j]) + t*((1-s)*a[l,i]+s*a[l,j])

def ridges():
    z,x = np.mgrid[0:size,0:size]
    u = x + 3.8*field(x,z,4) + 1.3*field(x,z,12)
    v = z + 4.1*field(x,z,5) + 1.2*field(x,z,13)
    # Uneven drainage basins with narrow divides. Crests fracture along
    # another family of oblique joints instead of following the grid axes.
    h = np.zeros_like(u)
    for f,gain in [(3,39),(6,22),(12,11),(23,5.6),(48,2.1)]:
        n = field(u,v,f)
        h += gain*np.maximum(0,1-.67*np.abs(n))**2
    joint = field(u+.14*field(x,z,32),v,9)
    h += 5.8*np.tanh(4*joint) + 3.3*field(u,v,21)
    # Talus collects below steep faces. Transport excess downhill in a
    # conservative pass across the wrapped edges, keeping hard upper scarps.
    for _ in range(5):
        change = np.zeros_like(h)
        for axis in (0,1):
            d = h - np.roll(h,1,axis)
            flow = np.sign(d)*np.maximum(0,abs(d)-step*1.25)*.16
            change += np.roll(flow,-1,axis)-flow
        h += change
    return np.maximum(0,h-4)

name = 'Granite • divides and gullies'
if '--export' not in sys.argv:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    h = ridges()
    # Mirror Blender Y so that the game world runs north towards negative Z.
    points = [(i*step,-j*step,h[j%size,i%size]) for j in range(size+1) for i in range(size+1)]
    triangles = []
    for j in range(size):
        for i in range(size):
            a = j*(size+1)+i
            b = a+size+1
            triangles.extend([(a,b,a+1),(b,b+1,a+1)])
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points,[],triangles)
    mesh.update()
    assert not mesh.validate()
    obj = bpy.data.objects.new(name,mesh)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_distance=526
            area.spaces.active.region_3d.view_location=(192,-192,30)
            area.spaces.active.shading.show_cavity=True
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/granite-relief.blend'),compress=True)

mesh = bpy.data.objects[name].data
assert len(mesh.vertices)==(size+1)**2
levels = [round(mesh.vertices[j*(size+1)+i].co.z*10) for j in range(size) for i in range(size)]
print('Relief (dm):',min(levels),sum(levels)/len(levels),max(levels))
(root/'src/simulation/granite-relief.json').write_text(
    json.dumps(dict(size=size,step=step,levels=levels),separators=(',',':'))+'\n')
