"""Blender -b -t 1 -P scripts/render-festival.py -- [--rear | --side | --grid] [--works] [optional wrap IDs].
Render garage cards from the shipped GLBs, without editing their geometry on disk.
--grid also makes near-axial views for checking lamps and wing fittings.
--m4-reference registers the G82 against the supplied 683 x 292 side view.
"""
import json
from pathlib import Path
from math import radians, sin, cos
import sys
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
out = root/'public/editions'
sys.path.insert(0,str(root/'scripts'))
import festival_wraps
import club_wraps
import works_wraps
import grid_wraps
import bmesh
from blender_wrap_accents import material_accents
catalog = json.loads((root/'src/content/editions.json').read_text())
formula = json.loads((root/'src/content/formula-wraps.json').read_text())
catalog['kite'] = dict(liveries=formula,spec=json.loads((root/'src/content/racers.json').read_text())['kite'])
selected = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []


grid = '--grid' in selected
if grid:
    if any(arg in selected for arg in ('--side','--rear','--works')):
        raise ValueError('Use --grid on its own or with individual wrap IDs')
    selected.remove('--grid')
    out_grid = root/'docs/previews/gt-grid'
    out_grid.mkdir(parents=True,exist_ok=True)
works = '--works' in selected
if works:
    selected.remove('--works')
reference = '--m4-reference' in selected
if reference:
    selected = ['m4clubsport']
side = '--side' in selected
if side:
    selected.remove('--side')
    out_side = root/'docs/previews/dimensions'
    out_side.mkdir(parents=True,exist_ok=True)
rear = '--rear' in selected
if rear:
    selected.remove('--rear')
    out_rear = root/'docs/previews/wraps'
    out_rear.mkdir(parents=True,exist_ok=True)


def aim(obj,target):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()


def studio(spec):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=5
    scene.cycles.max_bounces=3
    scene.cycles.use_denoising=True
    scene.render.threads_mode='FIXED'
    scene.render.threads=1
    scene.render.resolution_percentage=100
    scene.render.resolution_x=528
    scene.render.resolution_y=254
    scene.render.image_settings.file_format='PNG'
    scene.view_settings.exposure=-.5
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.world=bpy.data.worlds.new('Softbox')
    scene.world.color=(.23,.25,.29)
    bpy.ops.mesh.primitive_plane_add(size=1500,location=(0,0,-.002))
    floor=bpy.data.materials.new('Ground')
    if not floor.use_nodes:
        floor.use_nodes=True
    surface=floor.node_tree.nodes.get('Principled BSDF')
    surface.inputs['Base Color'].default_value=(.26,.28,.30,1)
    surface.inputs['Emission Color'].default_value=(.31,.34,.38,1)
    surface.inputs['Emission Strength'].default_value=.67
    bpy.context.object.data.materials.append(floor)
    for x,y,z,w,h,energy in [(-4,4,6,6,1.3,495),(2,1,6,6,2,500),(-1,-5,4,6,1,620),(-6,-1,3.8,6,.36,143),(5,3,3,4,1,260)]:
        bpy.ops.object.light_add(type='AREA',location=(x,y,z))
        light=bpy.context.object
        light.data.shape='RECTANGLE'
        light.data.size=w
        light.data.size_y=h
        light.data.energy=energy
        aim(light,(0,0,.53))
    h=spec['height']*.475
    d=(spec['nose']+spec['tail'])*1.182*68/36
    bpy.ops.object.camera_add(location=(-d*sin(radians(58)),d*cos(radians(58)),h+d*.136))
    camera=scene.camera=bpy.context.object
    camera.data.clip_end=1500
    camera.data.lens=68
    if reference:
        # Orthographic camera registered to the two axle centres, in pixels.
        # Double resolution for inspecting the typography and the aero edges.
        ppm = 386/(2*spec['halfBase'])
        scene.render.resolution_x,scene.render.resolution_y=1366,584
        scene.render.film_transparent=True
        scene.render.image_settings.color_mode='RGBA'
        bpy.data.objects['Plane'].hide_render=True
        scene.world.color=(.56,.59,.62)
        bpy.ops.object.light_add(type='AREA',location=(-4,0,.95))
        light=bpy.context.object
        light.data.shape='RECTANGLE'
        light.data.size,light.data.size_y,light.data.energy=6,1.35,13
        aim(light,(0,0,.55))
        scene.view_settings.exposure=-.16
        camera.data.type='ORTHO'
        camera.data.ortho_scale=683/ppm
        camera.location=(-8,-23/ppm,115/ppm)
        aim(camera,(0,camera.location.y,camera.location.z))
    elif side:
        # One common scale (160 px/m), road level and axle midpoint.
        scene.render.resolution_x=896
        scene.render.resolution_y=272
        camera.data.type='ORTHO'
        camera.data.ortho_scale=5.6
        # Give the works-livery cards a low studio view with the lit floor
        # behind the wing. Keep the dimension checks strictly horizontal.
        camera.location=(-8,0,1.04 if works else .665)
        scene.world.color=(.42,.45,.49)
        aim(camera,(0,0,.665))
    elif rear:
        scene.render.resolution_x=720
        scene.render.resolution_y=392
        d=spec['tail']+3.15
        camera.location=(-.69,-d,max(1.805,spec['height']+.56))
        camera.data.lens=d*36/5.55
        aim(camera,(0,-1.6,.64))
    else:
        aim(camera,(0,0,h))
    return scene


def inspection_views(scene,key,spec):
    camera=scene.camera
    transform=camera.matrix_world.copy()
    render=scene.render
    render.resolution_y=324
    render.image_settings.file_format='WEBP'
    render.image_settings.quality=92
    for direction,label in [(1,'nose'),(-1,'tail')]:
        length=spec['nose' if direction==1 else 'tail']
        camera.location=(-1.37,direction*(length+6.5),1.68)
        camera.data.lens=85
        aim(camera,(0,direction*length,.695))
        render.filepath=str(out_grid/(key+'-'+label+'.webp'))
        bpy.ops.render.render(write_still=True)
    camera.matrix_world=transform
    camera.data.lens=68
    render.resolution_y=254
    render.image_settings.file_format='PNG'


def unwrap_kite(obj,paint,spec):
    # Same projection as unwrapFormulaPaint in road-car.ts, in Blender axes.
    data=obj.data
    bm=bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if data.materials[f.material_index].name=='Stock 09'],context='FACES')
    bm.to_mesh(data)
    bm.free()
    layer=data.uv_layers.new(name='Livery')
    for face in data.polygons:
        if data.materials[face.material_index]!=paint:
            continue
        flap=all(abs(data.vertices[j].co.y+2.3475)<.0005 and abs(data.vertices[j].co.x)<.56 for j in face.vertices)
        top=abs(face.normal.z)>.65
        row=2 if top else int(face.center.x>0)
        for i in face.loop_indices:
            x,y,z=data.vertices[data.loops[i].vertex_index].co
            if flap:
                v=(1.085+.029*(x/.579)**2-(z+spec['radius']))/.109
                layer.data[i].uv=(.5+x/1.12,1-(1540+120*v)/1664)
                continue
            u=(spec['nose']-y)/(spec['nose']+spec['tail'])
            v=.5+x/spec['bodyWidth'] if top else 1-(z+spec['radius'])/spec['height']
            layer.data[i].uv=(1-u if row==1 else u,1-(row+min(.993,max(.007,v)))*512/1664)


if 'm4' in selected:
    scene=studio(json.loads((root/'src/content/sports.json').read_text())['m4'])
    bpy.ops.import_scene.gltf(filepath=str(root/'public/sports/m4.glb'))
    dest=out_side if side else out_rear if rear else root/'public/sports'
    scene.render.filepath=str(dest/'m4.png')
    bpy.ops.render.render(write_still=True)

if 'gtr' in selected:
    scene=studio(json.loads((root/'src/content/sports.json').read_text())['gtr'])
    bpy.ops.import_scene.gltf(filepath=str(root/'public/sports/gtr.glb'))
    dest=out_side if side else out_rear if rear else root/'public/sports'
    scene.render.filepath=str(dest/'gtr.png')
    bpy.ops.render.render(write_still=True)

for model,entry in catalog.items():
    ids=[k for k in entry['liveries']
         if (k in grid_wraps.collection if grid else
             (side and k in ('z06gt3','m720gt3')) or
             k in festival_wraps.entries or k in formula or k in club_wraps.entries or
             k in works_wraps.entries or k in grid_wraps.entries or k=='r35zero' or entry.get('family')=='m4')
         and (not works or k in works_wraps.entries) and (not selected or k in selected)]
    if not ids:
        continue
    active=None
    for key in ids:
        variant=entry.get('variantBodies',{}).get(key)
        asset=key if variant else model
        if asset!=active:
            active=asset
            scene=studio(entry['spec'] | (variant or {}))
            glb=root/'public'/('racers' if model=='kite' else 'editions')/(asset+'.glb')
            bpy.ops.import_scene.gltf(filepath=str(glb))
            paint=bpy.data.materials['Paint_'+model]
            if model=='kite':
                unwrap_kite(bpy.data.objects['kite_body'],paint,entry['spec'])
            tree=paint.node_tree
            tex=tree.nodes.new('ShaderNodeTexImage')
            bsdf=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
            tree.links.new(tex.outputs['Color'],bsdf.inputs['Base Color'])
            apply_accents=material_accents()
            if side and key in ('m4pixel','m4gaha'):
                # Keep the wheel centres at (154,262) and (610,262).
                ppm=456/2.917
                # Low blue studio wall and floor beyond the car.
                scene.world.color=(.16,.20,.36)
                bpy.ops.mesh.primitive_plane_add(size=40,location=(5,0,3),rotation=(0,radians(-90),0))
                wall=bpy.data.materials.new('Blue wall')
                if not wall.use_nodes:
                    wall.use_nodes=True
                bs=wall.node_tree.nodes['Principled BSDF']
                bs.inputs['Base Color'].default_value=(.009,.013,.066,1)
                bs.inputs['Roughness'].default_value=.8
                bpy.context.object.data.materials.append(wall)
                floor=bpy.data.materials['Ground'].node_tree.nodes['Principled BSDF']
                floor.inputs['Base Color'].default_value=(.013,.022,.085,1)
                floor.inputs['Roughness'].default_value=.38
                floor.inputs['Emission Color'].default_value=(.04,.08,.32,1)
                bsdf.inputs['Coat Weight'].default_value=.42
                for light in bpy.data.lights:
                    light.energy *= .57
                bpy.ops.object.light_add(type='AREA',location=(-4,1.3,1.15))
                fill=bpy.context.object
                fill.data.size,fill.data.energy=4.8,95
                fill.data.color=(.56,.68,1)
                aim(fill,(0,0,.62))
                for y in (-2.65,2.65):
                    bpy.ops.object.light_add(type='AREA',location=(-2,y,1.0))
                    rim=bpy.context.object
                    rim.data.size,rim.data.energy=.7,20
                    rim.data.color=(.32,.48,1)
                    aim(rim,(0,y*.5,.4))
                scene.render.resolution_x,scene.render.resolution_y=841,351
                scene.camera.data.ortho_scale=841/ppm
                scene.camera.location=(-8,-38.5/ppm,140.5/ppm+.075)
                aim(scene.camera,(0,-38.5/ppm,140.5/ppm-.009))
                # The shallow orthographic view also sees below the studio floor.
                bpy.ops.mesh.primitive_plane_add(size=10,location=(.2,0,-5),rotation=(0,radians(-90),0))
                bpy.context.object.data.materials.append(bpy.data.materials['Ground'])
        apply_accents(key)
        tex.image=bpy.data.images.load(str(out/(key+'.webp')))
        scene.render.filepath=str((out_side if side else out_rear if rear else out)/(key+'.png'))
        if reference:
            scene.render.filepath=str(root/'docs/previews/m4/club-profile.png')
        bpy.ops.render.render(write_still=True)
        if side and key=='m4pixel':
            # A plain metallic finish exposes waviness hidden by the pixels.
            tree.links.remove(bsdf.inputs['Base Color'].links[0])
            bsdf.inputs['Base Color'].default_value=tuple(((c/255+.055)/1.055)**2.4 for c in (191,198,206))+(1,)
            bsdf.inputs['Metallic'].default_value=.78
            bsdf.inputs['Roughness'].default_value=.215
            bsdf.inputs['Coat Weight'].default_value=1
            bsdf.inputs['Coat Roughness'].default_value=.075
            scene.render.resolution_percentage=175
            scene.render.filepath=str(out_side/'m4pixel-silver.png')
            bpy.ops.render.render(write_still=True)
        if key=='m4gaha' and not (side or rear or grid):
            # Match the supplied view's wing-to-bumper width and eye height.
            scene.render.resolution_x,scene.render.resolution_y=712,621
            camera=scene.camera
            camera.data.lens=78
            camera.location=(.04,7.04,1.89)
            aim(camera,(0,2.4,.90))
            # Keep the broad studio softboxes out of the windscreen.
            scene.world.color=(.44,.48,.51)
            for light in bpy.data.lights:
                light.energy *= .13
            floor=bpy.data.materials['Ground'].node_tree.nodes['Principled BSDF']
            floor.inputs['Emission Strength'].default_value=0
            floor.inputs['Base Color'].default_value=(.08,.09,.09,1)
            bpy.ops.object.light_add(type='SUN',location=(6,1,6))
            sun=bpy.context.object
            sun.data.energy=2.1
            sun.data.angle=.14
            aim(sun,(0,0,0))
            bpy.ops.object.light_add(type='AREA',location=(1.9,5,1.3))
            fill=bpy.context.object
            fill.data.size,fill.data.energy=3.2,74
            aim(fill,(0,2,.48))
            scene.render.filepath=str(root/'docs/previews/gt3/m4gaha-front.png')
            bpy.ops.render.render(write_still=True)
        if grid:
            inspection_views(scene,key,entry['spec'])
        bpy.data.images.remove(tex.image)
