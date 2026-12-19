"""Three matched angles from the six Blender car libraries. Called by blender-chase.py --studio."""
import __main__ as b
from math import radians, pi, cos, sin, tan
import bpy
from mathutils import Vector
import numpy as np


def set_up():
    for ob in list(b.scene.objects):
        if ob!=b.cam:
            bpy.data.objects.remove(ob,do_unlink=True)
    b.scene.world.color=(.15,.18,.22)
    b.scene.view_settings.exposure=-.46
    b.scene.cycles.transparent_max_bounces=8
    # Seamless cyclorama with a true floor contact and satin reflection.
    floor=b.material('Basalt',(.165,.176,.196),.42)
    track=[(22,0),(-5,0)]+[(-5-3*sin(a),3-3*cos(a)) for a in np.linspace(.06,pi/2,25)]+[(-8,12)]
    mesh=bpy.data.meshes.new('Cove')
    mesh.from_pydata([(x,y,z) for y,z in track for x in (-23,23)],[],
                     [(i,i+2,i+3,i+1) for i in range(0,len(track)*2-2,2)])
    mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))
    mesh.materials.append(floor)
    b.obj('Cyclorama',mesh)
    b.light('Long box',(-2.7,1.6,6.2),580,7.8,2.85,(1,.946,.89))
    b.light('Canopy',(3,-1.9,4.8),580,7.4,1.36,(.77,.86,1))
    b.light('Key',(-4.2,4.5,3.8),510,5.6,1.75,(.95,.978,1))
    b.light('Window edge',(5.1,2,2.25),420,5.6,.58,(1,.97,.91))
    b.light('Low fill',(-.8,5,.71),118,3.4,.47,(.85,.915,1))
    bpy.data.objects['Low fill'].visible_glossy=False
    b.light('Separation',(.3,-4.4,3.85),745,6.4,1.15,(.809,.90,1))
    wash=bpy.data.lights.new('Backdrop','AREA')
    wash.energy=760
    wash.shape='RECTANGLE'
    wash.size=8
    wash.size_y=2
    b.aim(b.obj('Wash',wash,(0,-2,4.5)),(0,-7,1.8))

def place(group,view,w,h):
    # Project real vertices, including mirrors, bull bars and wing tips. Only
    # adjust focal length and lens shift, preserving wheel proportions.
    pivot,=[o for o in group.objects if o.parent is None]
    yaw,reach,height={'front':(0,9.6,1.08),'side':(-90,19,1.02),'angle':(-47,9.2,1.36)}[view]
    pivot.rotation_euler.z=radians(yaw)
    b.scene.render.resolution_x,b.scene.render.resolution_y=w,h
    cam=b.cam
    cam.location=(0,reach,height)
    b.aim(cam,(0,0,.79))
    bpy.context.view_layer.update()
    inv=cam.matrix_world.inverted()
    bounds=[]
    for ob in group.objects:
        if ob.type!='MESH': continue
        v=np.empty(3*len(ob.data.vertices),np.float32)
        ob.data.vertices.foreach_get('co',v)
        m=np.array(inv @ ob.matrix_world)
        xyz=v.reshape(-1,3) @ m[:3,:3].T + m[:3,3]
        uv=xyz[:,:2]/-xyz[:,2:]
        bounds.extend([uv.min(axis=0),uv.max(axis=0)])
    x,y=np.min(bounds,axis=0)
    right,top=np.max(bounds,axis=0)
    cam.data.sensor_fit='HORIZONTAL'
    cam.data.sensor_width=36
    scale=min(.88/(right-x),.81*h/w/(top-y))
    cam.data.lens=36*scale
    cam.data.shift_x=scale*(right+x)/2
    cam.data.shift_y=scale*(top+y)/2-.012*h/w
    bpy.context.view_layer.update()

def garage_thumbnail(car,image):
    # Preserve existing URLs, dimensions and lazy loading. Use a centred
    # crop of the master without stretching either the tyres or the cabin.
    key,category=car['id'],car['lib']
    folder={'dustline-fleet':'vehicles','legends':'racers'}.get(category,category)
    path=b.root/'public'/folder/(key+('.webp' if folder=='vehicles' else '.png'))
    height=316 if category=='offroad' else 254
    scale=max(528/image.size[0],height/image.size[1])
    image.scale(round(image.size[0]*scale),round(image.size[1]*scale))
    w,h=image.size
    data=np.empty((h,w,4),np.float32)
    image.pixels.foreach_get(data.ravel())
    x,y=(w-528)//2,round((h-height)/2-.012*h) if height==254 else 0
    b.save_pixels(path,data[y:y+height,x:x+528])


def profiles():
    # Rotate both car and camera into the light stage. This keeps the
    # game's framing (including the asymmetric overhangs) unchanged.
    b.scene.render.resolution_x,b.scene.render.resolution_y=960,540
    cam=b.cam
    cam.data.sensor_fit='VERTICAL'
    cam.data.lens=12/tan(radians(b.spec['sideFov'])/2)
    for car,group in b.staged_models():
        pivot,=[o for o in group.objects if o.parent is None]
        for code,frame in zip(['q','e'],b.spec['profiles'][car['id']],strict=True):
            pivot.rotation_euler.z=-pi/2 if code=='q' else pi/2
            def point(values):
                x,y,z=values
                return pivot.rotation_euler.to_matrix() @ Vector((x,-z,y-car['camera']['offset']))
            cam.location=point(frame['eye'])
            b.aim(cam,point(frame['focus']))
            b.render(b.out/(car['id']+'-'+code+'.png'),4)


def sheets(views):
    # Keep each angle at its native aspect ratio. The same order as the
    # selector makes it easy to find the matching side and front.
    dest=b.out/'gallery'
    dest.mkdir(exist_ok=True)
    cols=3 if len(b.cars)==6 else 6
    rows=(len(b.cars)+cols-1)//cols
    for view,(width,height) in views.items():
        scale=5 if len(b.cars)==6 else 3
        w,h=width*scale//8,height*scale//8
        board=np.full((rows*(h+3),cols*(w+3),4),.062,np.float32)
        board[:,:,3]=1
        for i,car in enumerate(b.cars):
            key=car['id']+'-'+view
            path=b.out/(key+'.png')
            pixels=b.read_pixels(path)
            assert pixels.shape==(height,width,4),key
            b.save_pixels(dest/(key+'.webp'),pixels)
            tile=bpy.data.images.load(str(path.resolve()))
            if view=='angle' and '--garage' in b.options:
                garage_thumbnail(car,tile)
                tile.reload()
            tile.scale(w,h)
            rgba=np.empty((h,w,4),np.float32)
            tile.pixels.foreach_get(rgba.ravel())
            bpy.data.images.remove(tile)
            y,x=(rows-i//cols-1)*(h+3)+1,i%cols*(w+3)+1
            board[y:y+h,x:x+w]=rgba
        b.save_pixels(b.out/('vehicle-'+view+'.png'),board)


def front_wheel(car,group):
    # Position relative to the front-left spindle, at the same angle for
    # everything from a low-profile single seater to the monster truck.
    classic=car['lib']=='dustline-fleet'
    hub=next(ob for ob in group.objects if ob.name.startswith('Front L' if classic else car['id']+'_hub0'))
    centre=hub.matrix_world.translation.copy()
    radius=centre.z
    assert .24<radius<1, (car['id'],centre)
    face=centre.copy()
    face.x-=.30*radius
    if car['id']=='titan': face.x-=.27*radius
    cam=b.cam
    cam.location=face+Vector((-4.72,1.74,1.02))*radius
    b.aim(cam,face)
    cam.data.sensor_fit='HORIZONTAL'
    cam.data.sensor_width=36
    cam.data.lens=64
    cam.data.shift_y=-.008
    cam.data.shift_x=0
    bpy.context.view_layer.update()


def studio():
    views={'front':(640,440),'side':(864,416),'angle':(864,496)}
    if '--body' in b.options:
        views={'angle':(864,496),'front':(640,440)}
    if '--fascia' in b.options:
        views={'nose':(1024,544),'quarter':(1024,576)}
    if '--wheels' in b.options:
        views={'wheel':(720,576),'side':(864,416)}
    if '--sheets' in b.options:
        return sheets(views)
    set_up()
    if '--keys' in b.options:
        return profiles()
    for car,group in b.staged_models():
        key=car['id']
        for view,(w,h) in views.items():
            if any('--'+v in b.options for v in views) and '--'+view not in b.options: continue
            if b.draft: w,h=w//2,h//2
            if view in ('nose','quarter'):
                # A long, centreline lens makes it easy to check left/right
                # symmetry. Keep the oblique detail near the catalogue yaw.
                pivot,=[o for o in group.objects if o.parent is None]
                pivot.rotation_euler.z=0
                bpy.context.view_layer.update()
                b.scene.render.resolution_x,b.scene.render.resolution_y=w,h
                corners=[]
                for obj in group.objects:
                    if obj.type=='MESH':
                        corners.extend(obj.matrix_world @ Vector(p) for p in obj.bound_box)
                end=max(p.y for p in corners)
                radius=max(abs(p.x) for p in corners)
                target=Vector((0,end-.12,.60*radius))
                cam=b.cam
                cam.data.sensor_fit='HORIZONTAL'
                cam.data.sensor_width=36
                cam.data.shift_x=cam.data.shift_y=0
                if view=='nose':
                    cam.location=target+Vector((0,7.8,.22))*radius
                    cam.data.lens=106
                else:
                    target.x-=radius*.17
                    cam.location=target+Vector((-3.55,4.54,.81))*radius
                    cam.data.lens=80
                b.aim(cam,target)
                bpy.context.view_layer.update()
            elif view=='wheel':
                b.scene.render.resolution_x,b.scene.render.resolution_y=w,h
                front_wheel(car,group)
            else:
                place(group,view,w,h)
            b.render(b.out/(key+'-'+view+'.png'),2 if b.draft else 4)
