"""A small CPU-only contact sheet using the saved vehicle collections.
blender -b --factory-startup -t 1 -P scripts/blender-vehicle-gallery.py
Append -- --rear for a crop from the driving camera on level ground.
Append -- --catalog to render individual garage thumbnails instead.
Pass vehicle IDs after --catalog to update just those thumbnails.
Use --equipment models.json [ids...] for flight and downhill thumbnails from export-fleet.ts.
"""
import json
import sys
from array import array
from math import radians
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
rear = '--rear' in sys.argv
equipment = Path(sys.argv[sys.argv.index('--equipment')+1]) if '--equipment' in sys.argv else None
catalog = '--catalog' in sys.argv or equipment is not None
selected = set(sys.argv[sys.argv.index('--equipment')+2:]) if equipment else (
    set(sys.argv[sys.argv.index('--catalog')+1:]) if catalog else set())
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 7
scene.cycles.max_bounces = 4
scene.cycles.use_denoising = True
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = -.57
scene.world = bpy.data.worlds.new('Blue hour')
scene.world.color = (.083,.111,.168)
scene.render.resolution_percentage = 100
w,h = (432,398) if rear else (800,412)
if catalog:
    w,h = 528,254
    scene.cycles.samples = 16
    scene.world.color = (.21,.237,.29)
if rear:
    scene.cycles.samples = 4
scene.render.resolution_x, scene.render.resolution_y = w,h
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
if catalog:
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.quality = 94

def aim(obj, point):
    obj.rotation_euler = (Vector(point)-obj.location).to_track_quat('-Z','Y').to_euler()

bpy.ops.mesh.primitive_plane_add(size=400, location=(0,0,-.004))
floor = bpy.data.materials.new('Slate')
if not floor.node_tree:
    floor.use_nodes = True
surface = floor.node_tree.nodes['Principled BSDF']
surface.inputs['Base Color'].default_value = (.068,.079,.097,1)
surface.inputs['Roughness'].default_value = .34
if catalog:
    surface.inputs['Base Color'].default_value = (.264,.283,.304,1)
    surface.inputs['Roughness'].default_value = .5
bpy.context.object.data.materials.append(floor)

for p, power, length, depth, color in [
        ((-4,3,7),990,6,2.2,(1,.91,.84)), ((6,-5,5),1650,9,1.3,(.75,.84,1)),
        ((-6,-2,3.6),850,7,.84,(.75,.86,1)), ((0,6,3),460,8,.63,(1,.96,.89)),
        ((1,-4,5),660,6,3,(.64,.79,1))]:
    bpy.ops.object.light_add(type='AREA',location=p)
    lamp = bpy.context.object
    lamp.data.shape = 'RECTANGLE'
    lamp.data.size,lamp.data.size_y = length,depth
    lamp.data.energy,lamp.data.color = power,color
    aim(lamp,(0,0,.68))

bpy.ops.object.camera_add()
cam = scene.camera = bpy.context.object
cam.data.lens = 58
shots = [
    ('audi','A6L',-37,.165), ('electric','SU7',-52,.2),
    ('dustline-fleet','FALCON R4',-40,.17), ('offroad','ATLAS',-46,.21),
    ('offroad','TITAN',-58,.174), ('motorcycles','EMBER 750',-37,.202),
]
if rear:
    shots = [(lib,name,180,0) for lib, names in [
        ('dustline-fleet', ['FALCON R4','VORTEX GT']),
        ('electric', ['MODEL3','SU7','G6','MEGA']),
        ('audi', ['A6L','A7']),
    ] for name in names]
    # Use the same eye and look target as the chase view. Shift and crop
    # the film gate for inspection without changing the perspective.
    cam.location = (0,9.5,3.9)
    aim(cam,(0,-20,1.1))
    cam.data.lens = 96
    cam.data.shift_y = -.282*cam.data.lens/36
def models():
    if equipment:
        sys.path.insert(0, str(root/'scripts'))
        from blender_mesh import geometry
        for model in json.loads(equipment.read_text()):
            key = model['id']
            if selected and key not in selected:
                continue
            board = model['kind'] == 'boards'
            collection = bpy.data.collections.new(key)
            collection['folder'] = model['kind']
            pivot = bpy.data.objects.new(key, None)
            collection.objects.link(pivot)
            for spec in model['meshes']:
                obj = bpy.data.objects.new(spec['name'], geometry(spec))
                collection.objects.link(obj)
                obj.parent = pivot
            # Lift the airframes clear of the studio floor and show the planform.
            low = min(v.co.z for obj in collection.objects if obj.type == 'MESH' for v in obj.data.vertices)
            for obj in pivot.children:
                obj.location.z = (0 if board else .12 if key in ('skyboard', 'carpet', 'cloud', 'sword') else .46) - low
            if board:
                yield collection, -63, .46
            elif key == 'sword':
                yield collection, -70, .49
            elif key in ('carpet', 'cloud'):
                yield collection, -62, .56 if key == 'carpet' else .28
            elif key == 'skyboard':
                yield collection, -53, .24
            else:
                yield collection, -59, .64
        return
    if catalog:
        # Some aircraft share names with cars. Use only the Road subtree.
        with bpy.data.libraries.load(str(root/'assets/blender/dustline-fleet.blend')) as (_,output):
            output.collections = ['Road']
        for car in output.collections[0].children:
            yield car,-46,.18
        with bpy.data.libraries.load(str(root/'assets/blender/motorcycles.blend')) as (source,output):
            output.collections = source.collections
        for bike in output.collections:
            yield bike,-55,.18
        return
    for lib,name,angle,tilt in shots:
        with bpy.data.libraries.load(str(root/'assets/blender'/(lib+'.blend'))) as (source,output):
            assert name in source.collections, name
            output.collections = [name]
        yield output.collections[0],angle,tilt

if catalog and not equipment:
    destination = root/'public/vehicles'
    destination.mkdir(exist_ok=True)
elif not catalog:
    rows = len(shots)//2
    pixels = array('f',[0])*(w*h*4*len(shots))
with TemporaryDirectory() as temp:
    for i,(collection,angle,tilt) in enumerate(models()):
        name = collection.name
        vehicle_id = name.split()[0].lower()
        if selected and vehicle_id not in selected:
            continue
        if equipment:
            destination = root/'public'/collection['folder']
            destination.mkdir(exist_ok=True)
        scene.collection.children.link(collection)
        pivot, = [obj for obj in collection.objects if obj.parent is None]
        pivot.location = (0,0,0)
        pivot.rotation_euler.z = radians(angle)
        bpy.context.view_layer.update()
        if not rear:
            corners = [obj.matrix_world @ Vector(q) for obj in collection.objects
                       if obj.type == 'MESH' for q in obj.bound_box]
            # Fit the actual silhouette. A rotated bounding box wastes the margins
            # around curved bumpers and puts a tall rider too low in frame.
            verts = [obj.matrix_world @ v.co for obj in collection.objects
                     if obj.type == 'MESH' for v in obj.data.vertices]
            target = Vector((0,0,max(q.z for q in corners)*.48))
            distance = 10
            for _ in range(3):
                cam.location = target + Vector((0,distance,distance*tilt))
                aim(cam,target)
                inv = cam.rotation_euler.to_matrix().transposed()
                projected = [inv @ (v - cam.location) for v in verts]
                xs = [p.x/(-p.z) for p in projected]
                ys = [p.y/(-p.z) for p in projected]
                target += inv.transposed() @ Vector(((min(xs)+max(xs))*.5,(min(ys)+max(ys))*.5,0))*distance
                distance *= max((max(xs)-min(xs))/.87,(max(ys)-min(ys))*w/h/.823)*cam.data.lens/36
        bpy.context.view_layer.update()
        path = destination/(vehicle_id+'.webp') if catalog else Path(temp)/(name+'.png')
        scene.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)
        scene.collection.children.unlink(collection)
        if catalog:
            continue
        tile = bpy.data.images.load(scene.render.filepath)
        data = array('f',[0])*(w*h*4)
        tile.pixels.foreach_get(data)
        for y in range(h):
            j = 4*w*(2*((rows-1-i//2)*h+y)+i%2)
            pixels[j:j+4*w] = data[y*4*w:(y+1)*4*w]
        bpy.data.images.remove(tile)
if not catalog:
    sheet = bpy.data.images.new('Vehicle details',width=w*2,height=h*rows,alpha=False)
    sheet.pixels.foreach_set(pixels)
    sheet.filepath_raw = str(root/'docs/previews'/('vehicle-chase.png' if rear else 'vehicle-details.png'))
    sheet.file_format = 'PNG'
    sheet.save()
