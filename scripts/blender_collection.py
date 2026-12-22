"""Fit the CC BY collection to the game's independent wheels and light channels."""
import hashlib
import bpy
import __main__ as b
from __main__ import black, dark, chrome, nickel, alloy, window, glass, red, ruby, led, amber, gold, box, tube, rail
from blender_coachwork import pod
from blender_import_cars import clear_arch, simplify_details


# Centre, width, contact height, roof and four longitudinal stations
# (bumper, front hubs, rear hubs, tail). Preserve each axle while fitting overhangs.
stations = {
    'centenario': (0,2.06,-.00247,1.1765, (-2.461,-1.197,1.4945,2.5194)),
    'zonda': (-.2637,1.37,-.8883,-.062097, (-1.0883,-.3139,1.5795,2.2523)),
    'countach-hd': (-2.135,4.32,-1.21,1.066, (-5.1465,-2.737,2.925,4.6814)),
    'countach-2021': (0,1.76,-.714,.262, (-2.191,-1.238,1.326,2.087)),
    'huayra': (0,167,-.74,96.484, (-164.08,-77.96,160.08,222.26)),
    'chiron-sport': (-6.2205,8.96,.008,5.3118, (-81.196,-77.079,-65.166,-61.219)),
    'silvia-s13': (0,1.145,-.037244,.82224, (-1.6863,-1.0256,.65285,1.3687)),
}


def fit(name, point):
    x,z,y = point
    if name == 'huayra-interior':
        return (z-545.45)*.022, .16+(y-4)*.0215, (x-1028)*.022
    cx,width,floor,roof,(start,front,rear,end) = stations[name]
    if name == 'zonda':
        x,z = z,x
    elif name in ('chiron-sport','countach-hd'):
        z = -z
    else:
        x,cx = -x,-cx
    x = (x-cx)*b.spec['bodyWidth']/width
    y = (y-floor)*b.spec['height']/(roof-floor)
    if z < front:
        z = -b.base-(front-z)*(b.nose-b.base)/(front-start)
    elif z > rear:
        z = b.base+(z-rear)*(b.tail-b.base)/(end-rear)
    else:
        z = (2*z-front-rear)*b.base/(rear-front)
    return clear_arch(x,y,z)


def finishes():
    # Mesh order in the pinned GLBs. Skip static wheels, shadows and duplicate lens covers.
    paint = b.paint
    return {
        'centenario': {17:gold,19:window,20:glass,21:black,22:paint,23:dark,24:nickel,
            25:b.material('Giallo trim','ffc21c',.43,.24),26:red,27:led,28:black,
            29:chrome,30:nickel,31:black,32:gold,33:dark,34:chrome,35:dark,36:black},
        'zonda': {0:paint,1:black,3:window,4:black,5:dark,6:black,7:paint,8:led,9:dark,10:dark},
        'countach-hd': {0:black,2:led,3:red,5:nickel,7:alloy,8:dark,11:black,12:black,
            13:black,15:dark,16:dark,17:window,18:dark,19:glass,20:ruby,
            26:paint,27:paint,28:paint,29:paint,30:paint,31:paint,38:nickel},
        'countach-2021': {0:black,5:dark,43:nickel},
        'huayra': {0:nickel,1:nickel,2:window,3:black,5:dark,6:dark,7:paint,
            8:red,9:paint,10:paint},
        'huayra-interior': dict(enumerate([black, dark, nickel, black, alloy, black, black, chrome, dark])),
        'chiron-sport': {0:b.material('Bleu nocturne','14233d',.55,.22),1:led,2:window,
            3:window,4:glass,5:dark,6:alloy,7:alloy,8:led,9:black,10:black,11:black,
            12:ruby,13:dark,14:chrome,15:red,16:red,19:black,20:dark,22:black,
            23:black,24:paint,25:paint,27:dark,28:dark,29:black,30:black,31:black,
            32:black,33:black,35:black,36:black,37:paint,38:black,40:black,41:alloy},
        'silvia-s13': {0:paint},
    }


def silvia(uv, centre):
    # The palette texture assigns one cell per polygon. Convert to real PBR slots.
    tile = int(uv.x*8), int((1-uv.y)*8)
    x,z,h = centre
    if tile == (6,7) and h > .51 and -.8 < z < .9:
        return window
    if tile in ((2,5),(3,5)) and z > 1:
        return red
    return {(2,2):b.paint,(3,7):alloy,(4,7):nickel,(7,7):dark,(5,7):glass,
            (4,5):glass,(2,5):amber,(3,5):ruby}.get(tile,black)


def add_faces(mat, coords, faces):
    # Referenced points only. Loose vertices can inflate culling and camera bounds.
    if mat == red:
        faces = [f for f in faces if sum(coords[i][0] for i in f)>0]
    if not faces:
        return
    index = dict.fromkeys(i for face in faces for i in face)
    verts = [coords[i] for i in index]
    remap = {i:j for j,i in enumerate(index)}
    polys = [[remap[i] for i in face] for face in faces]
    b.piece(mat,verts,polys)
    if mat == red:
        b.piece(mat,[(-x,y,z) for x,y,z in verts],[f[::-1] for f in polys])


def import_panels(directory, source, slots):
    path = directory/source['file']
    if hashlib.sha256(path.read_bytes()).hexdigest() != source['sha256']:
        raise ValueError(f'Unexpected source file {path.name}. Check exotic_sources.json.')
    name = path.stem
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    objects = [o for o in bpy.context.scene.objects if o not in before]
    for i,obj in enumerate(o for o in objects if o.type=='MESH'):
        if i not in slots[name]:
            continue
        ratio = {'huayra':{0:.26,1:.25,3:.58,5:.61,7:.19,9:.60},
                 'zonda':{9:.28,10:.28},'huayra-interior':dict.fromkeys(range(9),.46)}.get(name,{}).get(i)
        if ratio:
            simplify_details(obj, ratio)
        world = obj.matrix_world
        coords = [fit(name,world @ v.co) for v in obj.data.vertices]
        faces = {}
        for p in obj.data.polygons:
            mat = slots[name][i]
            # Back plates and half shafts may share a primitive with the floor.
            # Remove their displaced fragments inside the replacement wheel wells.
            if name in ('chiron-sport','countach-hd','zonda') and any(coords[j][1] < .072 and abs(abs(coords[j][2])-b.base)<.39 for j in p.vertices):
                continue
            if name == 'countach-hd' and i in (15,16):
                # The tyre sidewalls share the rear valance's material.
                x,z,h = world @ p.center
                if abs(x+2.135)>2 and min(abs(z-2.737),abs(z+2.925))<.65 and h<.16:
                    continue
            if name == 'countach-2021' and i in (0,5):
                x,z,h = world @ p.center
                if not (-.93<z<.51 and abs(x)<.685 and h<.214):
                    continue
            if name == 'chiron-sport' and i in (33,35,36,37,38):
                x,z,h = world @ p.center
                if abs(x+6.2205)>3.82 and min(abs(z-77.079),abs(z-65.166))**2+(h-1.55)**2<1.36**2:
                    continue
            if name == 'silvia-s13':
                x,z,h = world @ p.center
                if z>1.21 and h<.205 and .25<abs(x)<.425:
                    continue
                mat = silvia(obj.data.uv_layers.active.data[p.loop_start].uv, world @ p.center)
            faces.setdefault(mat,[]).append(p.vertices[:])
        for mat,group in faces.items():
            add_faces(mat,coords,group)
    for obj in objects:
        bpy.data.objects.remove(obj,do_unlink=True)


def build(directory):
    source = b.sources[b.key]
    slots = finishes()
    import_panels(directory,source,slots)
    if 'secondary' in source:
        import_panels(directory,source['secondary'],slots)
    if b.key in ('centenario','s13drift'):
        seat = b.spec['driver']
        for s in (-1,1):
            x,y,z = s*abs(seat['x']),seat['y'],seat['z']
            box(black,(x,y-.29,z+.17),(.422,.556,.126),.046,-.16)
            pod(black,(x,y-.012,z+.224),(.138,.119,.076))
        box(black,(0,y-.24,z-.443),(1.18,.13,.208),.032)
    if b.key == 's13drift':
        from blender_racers import foil
        foil(black,.844,1.204,1.89,.213,.026,.034)
        for s in (-1,1):
            box(black,(s*.483,1.03,1.87),(.036,.34,.103),.01,-.19)
            box(black,(s*.838,1.203,1.922),(.017,.109,.259),.009)
    for s in (-1,1):
        if b.key == 'zonda':
            # Close the sight line through the perforated tail with a radiator
            # behind the honeycomb. A single binnacle carries all three lenses.
            box(dark,(s*.395,.503,2.049),(.687,.312,.05),.018)
            for i in range(8):
                box(black,(s*.411,.409+i*.029,2.083),(.621,.009,.016),.003)
            pod(black,(s*.749,.653,2.155),(.14,.112,.087),24)
            for x,y,z in ((.695,.694,2.245),(.801,.698,2.232),(.747,.596,2.245)):
                tube(black,(s*x,y,z-.092),(s*x,y,z),.056,28)
                tube(red,(s*x,y,z),(s*x,y,z+.008),.046,28)
        if b.key == 's13drift':
            # Three recessed projector barrels in each smoked rectangular housing.
            for x,z,r in ((.374,-2.033,.036),(.485,-2.014,.041),(.603,-1.979,.043)):
                for mat,scale,h in ((black,1.18,.011),(alloy,1,.015),(dark,.81,.018),(led,.62,.022)):
                    tube(mat,(s*x,.585,z+.008),(s*x,.585,z-h),r*scale,24)
            for y in (.539,.636):
                rail(black,[(s*x,y,z) for x,z in ((.30,-2.046),(.45,-2.023),(.55,-2),(.686,-1.958))],
                     .007,8,normal=(0,1,0))
            # Raised horizontal lens fluting below the smoked band.
            for y in (.657,.686):
                rail(red,[(s*x,y,z) for x,z in ((.267,2.201),(.426,2.191),(.55,2.176),
                         (.649,2.157),(.712,2.138),(.765,2.104))],.01,8,normal=(0,1,0))
        if b.key == 'chiron':
            # Four separate rectangular optics per side, stepped into the swept recess.
            for j in range(4):
                x = .555+.078*j
                z = -2.045+.033*j+.004*j*j
                box(black,(s*x,.607,z+.027),(.081,.084,.076),.014,0)
                box(led,(s*x,.601,z-.012),(.055,.039,.013),.006)
        if b.key == 'countach':
            path = [(s*x,y,z) for x,y,z in ((.556,.574,-2.078),(.67,.576,-2.055),
                    (.798,.577,-2.012),(.873,.582,-1.964))]
            rail(black,path,.027,12,normal=(0,1,0))
            rail(led,[(x,y+.013,z-.022) for x,y,z in path],.012,8,normal=(0,1,0))
        if b.key in ('huayra','zonda'):
            # Black bezels follow the rising fender. The light face tilts up and forward.
            lenses = ((.665,.553,-2.033,.058),(.746,.6,-1.93,.044),(.798,.645,-1.84,.033)) if b.key=='huayra' else (
                (.623,.543,-2.104,.046),(.723,.534,-2.082,.044),(.682,.6,-1.984,.045))
            for x,y,z,r in lenses:
                pod(black,(s*x,y-.018,z+.043),(r*1.39,r*1.29,r*2.25),24)
                for mat,radius,depth in ((nickel,1,.054),(dark,.89,.057),(led,.68,.06)):
                    tube(mat,(s*x,y,z),(s*x,y+depth*.61,z-depth*.79),r*radius,24)
    x,y,z = b.spec['exhaustX'], b.spec['exhaustY'], b.tail-b.spec['exhaustInset']
    if b.key in ('huayra','zonda'):
        outlets = [(s*x,y+d*.052,.048) for s in (-1,1) for d in (-1,1)]
    elif b.key == 'centenario':
        outlets = [(s*x,y,.05) for s in (-1,0,1)]
    elif b.key == 'countach':
        # The HD diffuser already carries four recessed tips.
        return
    elif b.key == 's13drift':
        outlets = [(-x+d*.05,y,.046) for d in (-1,1)]
    else:
        outlets = [(s*x,y,.083) for s in (-1,1)]
    for dx,dy,r in outlets:
        tube(nickel,(dx,dy,z-.15),(dx,dy,z),r,28)
        tube(dark,(dx,dy,z-.01),(dx,dy,z+.002),r*.86,28)
