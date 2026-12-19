"""Offline 16:9 driving camera. Supply export-chase.ts JSON and an output folder
after --. Optional --draft or vehicle IDs for fast geometry checks.
Run again with --finish to compose full driving views from production crops.
Use --sheets to rebuild the overview after rendering a subset of cars.
--studio uses the same model loader for the front and profile catalogue.
"""
import bpy
import json
import sys
from pathlib import Path
from math import ceil, pi, radians, tan
from mathutils import Vector

import numpy as np

root = Path(__file__).resolve().parents[1]
src, output, *options = sys.argv[sys.argv.index('--')+1:]
spec = json.loads(Path(src).read_text())
out = Path(output)
out.mkdir(exist_ok=True,parents=True)
draft = '--draft' in options
selected = {arg for arg in options if not arg.startswith('--')}
cars = [c for c in spec['cars'] if not selected or c['id'] in selected]
assert cars and selected.issubset({c['id'] for c in cars})
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.render.threads_mode = 'FIXED'
scene.render.threads = 1
scene.cycles.device = 'CPU'
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 4
scene.cycles.transparent_max_bounces = 6
scene.cycles.diffuse_bounces = 1
scene.cycles.glossy_bounces = 2
scene.cycles.sample_clamp_indirect = 3
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = -.42
scene.world = bpy.data.worlds.new('Daylight')
scene.world.color = (.49,.62,.84)

def material(name,rgb,rough=.44,metal=0):
    mat=bpy.data.materials.new(name)
    if not mat.node_tree:
        mat.use_nodes=True
    shader=mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*rgb,1)
    shader.inputs['Roughness'].default_value=rough
    shader.inputs['Metallic'].default_value=metal
    return mat

def obj(name,data,loc=(0,0,0),parent=None):
    o=bpy.data.objects.new(name,data)
    scene.collection.objects.link(o)
    o.parent=parent
    o.location=loc
    return o

def aim(o,pos):
    o.rotation_euler=(Vector(pos)-o.location).to_track_quat('-Z','Y').to_euler()

def block(mat,loc,size,parent=None):
    x,y,z=[v/2 for v in size]
    mesh=bpy.data.meshes.new(mat.name)
    mesh.from_pydata([(a*x,b*y,c*z) for c in [-1,1] for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]],
        [],[(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)])
    mesh.materials.append(mat)
    return obj(mat.name,mesh,loc,parent)

def light(name,loc,power,w,h,tint):
    data=bpy.data.lights.new(name,'AREA')
    data.shape='RECTANGLE'
    data.size=w
    data.size_y=h
    data.color=tint
    data.energy=power
    o=obj(name,data,loc)
    aim(o,(0,0,.85))

# Long side reflections read the rear corners. The broad fill keeps dark
# diffusers, glazing, and the recess beneath the spoiler legible.
light('Sky panel',(-3,1,8),810,6,3,(.85,.92,1))
light('Rear fill',(1.3,-6,4.4),325,6,.79,(1,.96,.9))
light('Cool edge',(5,1,4),710,7,.68,(.71,.84,1))
light('Warm edge',(-5,-1,3),760,6,1,(1,.84,.64))
light('Roof ribbon',(3.5,6.1,3.8),230,6.4,.64,(.76,.92,1))
light('Low bounce',(-.74,-4,.6),105,3.8,.62,(.91,.96,1))
sun=bpy.data.lights.new('Late afternoon','SUN')
sun.energy=3.15
sun.color=(1,.895,.753)
sun.angle=.14
aim(obj('Sun',sun,(-6,4,8)),(0,0,0))

asphalt=material('Asphalt',(.101,.115,.146),.73)
nodes=asphalt.node_tree.nodes
link=asphalt.node_tree.links.new
tex=nodes.new('ShaderNodeTexCoord')
noise=nodes.new('ShaderNodeTexNoise')
noise.inputs['Scale'].default_value=108
noise.inputs['Detail'].default_value=2
link(tex.outputs['Object'],noise.inputs['Vector'])
ramp=nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].color=(.017,.02,.022,1)
ramp.color_ramp.elements[1].color=(.133,.145,.165,1)
link(noise.outputs['Fac'],ramp.inputs[0])
link(ramp.outputs[0],nodes.get('Principled BSDF').inputs['Base Color'])
block(asphalt,(0,240,-.08),(22,540,.16))
ink=material('Plate ink',(.012,.018,.021))
white=material('Reflective white',(.84,.855,.865))
blue=material('Registration',(.018,.063,.19))
cam=scene.camera=obj('Chase',bpy.data.cameras.new('Chase'))
cam.data.sensor_fit='VERTICAL'
cam.data.sensor_height=24
cam.data.lens=12/tan(radians(spec['fov'])/2)
cam.data.clip_start=.12
cam.data.clip_end=6500

def place_camera(c):
    # Blender uses +Y forward, +Z up. The tyre contacts are on the floor.
    cam.location=(0,-c['distance'],c['height']-c['offset'])
    aim(cam,(0,spec['look'],c['target']-c['offset']))
    bpy.context.view_layer.update()

def resolution(width):
    scene.render.resolution_x=width
    scene.render.resolution_y=width*9//16
    return width,scene.render.resolution_y

def render(path,samples):
    scene.cycles.samples=samples
    scene.render.filepath=str(path.resolve())
    bpy.ops.render.render(write_still=True)

def neutral_driver():
    data=spec['driver']
    mesh=bpy.data.meshes.new('Driver')
    pos=np.array(data['p']).reshape(-1,3)[:,[0,2,1]]
    pos[:,1]*=-1
    mesh.from_pydata(pos.tolist(),[],np.array(data['i']).reshape(-1,3).tolist())
    mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))
    colors=mesh.color_attributes.new('Tint','FLOAT_COLOR','POINT')
    rgba=np.ones((len(pos),4),np.float32)
    rgba[:,:3]=np.array(data['colors']).reshape(-1,3)
    colors.data.foreach_set('color',rgba.ravel())
    suit=material('Driver suit',(1,1,1))
    shade=suit.node_tree.nodes.new('ShaderNodeVertexColor')
    shade.layer_name='Tint'
    suit.node_tree.links.new(shade.outputs['Color'],suit.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    mesh.materials.append(suit)
    return mesh

# Load the actual editable collections. Do not touch the saved studio lights
# or the turntable transforms in the source .blend files.
def models():
    for lib in dict.fromkeys(c['lib'] for c in cars):
        entries=[c for c in cars if c['lib']==lib]
        classic=lib=='dustline-fleet'
        names=['Road'] if classic else [c['id'].upper() for c in entries]
        with bpy.data.libraries.load(str(root/'assets/blender'/(lib+'.blend'))) as (source,result):
            assert set(names)<=set(source.collections),set(names)-set(source.collections)
            result.collections=names
        if classic:
            # Aircraft can have the exact same display name as a car.
            by_id={group.name.split()[0].lower(): group for group in result.collections[0].children}
            groups=[by_id[c['id']] for c in entries]
        else:
            groups=result.collections
        for car,group in zip(entries,groups,strict=True):
            yield car,group,classic

def rear_plate(pivot):
    x,y,z=spec['plate']
    block(white,(x,-z,y),(.49,.003,.135),pivot)
    block(blue,(-.218,-z-.003,y),(.045,.003,.135),pivot)
    text=bpy.data.curves.new('Plate','FONT')
    text.body='DL 007'
    text.align_x=text.align_y='CENTER'
    text.size=.106
    text.materials.append(ink)
    obj('DL 007',text,(.02,-z-.005,y),pivot).rotation_euler.x=pi/2

def fit_crop(group,w,h):
    # Exact off-axis crop of the full frame, never an orbit or a dolly.
    bounds = []
    projection = cam.calc_matrix_camera(bpy.context.evaluated_depsgraph_get(),x=w,y=h) @ cam.matrix_world.inverted()
    for o in group.objects:
        if o.type!='MESH': continue
        verts=np.ones((len(o.data.vertices),4),dtype=np.float32)
        pos=np.empty(3*len(verts),dtype=np.float32)
        o.data.vertices.foreach_get('co',pos)
        verts[:,:3]=pos.reshape((-1,3))
        clip=verts @ np.array(projection @ o.matrix_world,dtype=np.float32).T
        uv=(clip[:,:2]/clip[:,3:]+1)*.5
        bounds.extend([uv.min(axis=0),uv.max(axis=0)])
    left,low=np.min(bounds,axis=0)
    right,high=np.max(bounds,axis=0)
    assert 0<low<high<1 and 0<left<right<1,(group.name,left,right,low,high)
    unit=1 if draft else 3
    cx,cy=w//2,round(h*(low+high)*.5/unit)*unit
    width=ceil(max(w*max(.5-left,right-.5)*2.36,h*(high-low)*1.21*1.125)/(18*unit))*18*unit
    height=width*8//9
    x,y=cx-width//2,cy-height//2
    assert 0<=x and x+width<=w and 0<=y and y+height<=h
    scene.render.use_border=scene.render.use_crop_to_border=True
    scene.render.border_min_x=(x+.05)/w
    scene.render.border_max_x=(x+width+.05)/w
    scene.render.border_min_y=(y+.05)/h
    scene.render.border_max_y=(y+height+.05)/h
    return [x,y,width,height]

def staged_models():
    driver=neutral_driver()
    for car,group,classic in models():
        key=car['id']
        group.hide_render=False
        scene.collection.children.link(group)
        pivot,=[o for o in group.objects if o.parent is None]
        pivot.location=(0,0,0)
        pivot.rotation_euler=(0,0,0)
        extra=[]
        if classic:
            existing=set(scene.objects)
            rear_plate(pivot)
            extra=[o for o in scene.objects if o not in existing]
        x,y,z=car['seat']
        pilot=obj('Pilot',driver,(x,-z,y),pivot)
        pilot.scale=(car['scale'],)*3
        for o in group.objects:
            if o.type!='MESH': continue
            for mat in o.data.materials:
                shader=mat.node_tree.nodes.get('Principled BSDF')
                if mat.name.startswith('Tinted glass'):
                    shader.inputs['Alpha'].default_value=.71 if car['lib'] in ('racers','legends') and key!='laurel' else .57
                if mat.name.startswith('vehicle-glass'):
                    shader.inputs['Alpha'].default_value=.49 if key=='solar' else .665
        place_camera(car['camera'])
        yield car,group
        for o in extra+[pilot]:
            bpy.data.objects.remove(o,do_unlink=True)
        scene.collection.children.unlink(group)


def details():
    w,h=resolution(2048 if draft else 3840)
    for car,group in staged_models():
        car['crop']=fit_crop(group,w,h)
        print(car['id'],car['crop'],flush=True)
        render(out/(car['id']+'.png'),2 if draft else 6)
    scene.render.use_border=scene.render.use_crop_to_border=False

def read_pixels(path):
    image=bpy.data.images.load(str(path.resolve()),check_existing=False)
    w,h=image.size
    rgba=np.empty((h,w,4),np.float32)
    image.pixels.foreach_get(rgba.ravel())
    bpy.data.images.remove(image)
    return rgba

def save_pixels(path,rgba):
    h,w=rgba.shape[:2]
    image=bpy.data.images.new(path.stem,width=w,height=h,alpha=False)
    image.pixels.foreach_set(rgba.ravel())
    image.file_format=path.suffix[1:].upper()
    image.filepath_raw=str(path.resolve())
    image.save()
    bpy.data.images.remove(image)

def full_frame(base,detail,crop):
    # Match the 3840px sensor crop to a 1280px track plate, bottom row first.
    # Both passes contain the entire car. Taper the extra detail towards the
    # corners so distant markings, wheel shadows and guardrails stay intact.
    assert all(n%3==0 for n in crop)
    x,y,w,h=(n//3 for n in crop)
    assert detail.shape==(h*3,w*3,4), (crop,detail.shape)
    tile=detail.reshape(h,3,w,3,4).mean(axis=(1,3))
    frame=base.copy()
    patch=frame[y:y+h,x:x+w]
    v,u=np.ogrid[:h,:w]
    radius=((u+.5-w/2)/(w/2))**2+((v+.5-h/2)/(h/2))**2
    blend=np.clip((1-radius)/.55,0,1)
    weight=(blend*blend*(3-2*blend))[:,:,None]
    patch[:]+=weight*(tile-patch)
    return frame

def finish():
    sys.path.insert(0,str(root/'scripts'))
    from blender_chase_track import test_track
    test_track(root,obj,material,block,white)
    resolution(1280)
    dest=out/'gallery'
    dest.mkdir(exist_ok=True)
    if '--track' in options:
        place_camera(cars[0]['camera'])
        render(out/'track.png',3)
        return
    frames=json.loads((out/'frames.json').read_text())
    recorded={c['id']:c for c in frames}
    for car,group in staged_models():
        key=car['id']
        entry=recorded[key]
        assert {k:v for k,v in entry.items() if k!='crop'}==car
        render(out/'track.png',2)
        base=read_pixels(out/'track.png')
        detail=read_pixels(out/(key+'.png'))
        frame=full_frame(base,detail,entry['crop'])
        save_pixels(dest/(key+'.webp'),frame)
        save_pixels(dest/(key+'-rear.webp'),detail)
        print('Matched',key,flush=True)
    if not selected:
        chase_sheet()

def chase_sheet():
    cols=6
    rows=ceil(len(cars)/cols)
    sheet=np.full((rows*258,cols*290,4),.06,np.float32)
    sheet[:,:,3]=1
    for i,car in enumerate(cars):
        key=car['id']
        image=bpy.data.images.load(str((out/(key+'.png')).resolve()))
        image.scale(288,256)
        tile=np.empty((256,288,4),np.float32)
        image.pixels.foreach_get(tile.ravel())
        bpy.data.images.remove(image)
        y,x=(rows-1-i//cols)*258+1,(i%cols)*290+1
        sheet[y:y+256,x:x+288]=tile
    save_pixels(out/'vehicle-chase-all.png',sheet)

if '--studio' in options:
    sys.path.insert(0,str(root/'scripts'))
    from blender_auto_studio import studio
    studio()
elif '--sheets' in options:
    chase_sheet()
elif '--finish' in options or '--track' in options:
    finish()
else:
    details()
    (out/'frames.json').write_text(json.dumps(cars,ensure_ascii=False,indent=2))
