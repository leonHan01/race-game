"""Convert the CC BY bodies listed in exotic_sources.json to Dustline's axle space."""
from pathlib import Path
from math import hypot, copysign
import hashlib
import sys
import bpy
import bmesh
import __main__ as b
from __main__ import (alloy, black, chrome, nickel, dark, window, glass, led, red,
                      ruby, amber, lamp, tube, box)
from blender_coachwork import pod


def credits(key):
    src = b.sources[key]
    if 'secondary' in src:
        other = src['secondary']
        return '\n'.join([f"{s['author']} / {s['original']}\n{s['source']}" for s in (src,other)]) + (
            "\nCC BY 4.0 https://creativecommons.org/licenses/by/4.0/\n"
            "Combined and adapted for Dustline: scale, materials, cockpit, lights, wheels and brakes.")
    return (f"{key} — {src['author']} · {src['original']}\n{src['source']}\n"
            "CC BY 4.0 https://creativecommons.org/licenses/by/4.0/\n"
            "Adapted for Dustline: scale, materials, cockpit, lights, wheels and brakes.")


# Lateral centre, front and rear hub stations, tyre contact, width and height in source units.
# The Gallardo faces +Y. Sesto faces -X. The other cars face -Y.
datums = {
    'p918': (40.4705, 41.174, 148.743, 0, 76.387, 46.286),
    'svj': (0, -1.221, 1.451, -.002, 2.06, 1.123),
    'gallardo': (0, .702, -1.015, -.003, 1.276, .779),
    'sesto': (0, -.500, .719, -.003, .91, .55),
    'agera': (0, -124.607, 128.676, -.2, 191.08, 107.9),
    'nsx90': (0, -1.748, -.035, .519, 1.240, .786),
    'sl300': (0, -1.718, -.093, .491, 1.198, .840),
    'zproto': (.058, -1.837, 1.913, -1.15, 2.694, 1.941),
    'rx7fc': (0, -1.211, 1.236, 1.145, 1.782, 1.284),
}


def point(position):
    x, z, y = position
    cx, front, rear, floor, width, height = datums[b.key]
    if b.key == 'sesto':
        x, z = z, x
    x = (x-cx)*b.spec['bodyWidth']/width * (1 if b.key in ('gallardo','sesto') else -1)
    y = (y-floor)*b.spec['height']/height
    z = (2*z-front-rear)*b.base/(rear-front)
    if b.key in ('p918','svj'):
        # Match overhangs independently without moving either axle.
        start, end = (.403,182.888) if b.key=='p918' else (-2.428,2.426)
        if z < -b.base:
            z = -b.base - (front-position.y)*(b.nose-b.base)/(front-start)
        if z > b.base:
            z = b.base + (position.y-rear)*(b.tail-b.base)/(end-rear)
    return clear_arch(x,y,z)


def clear_arch(x,y,z):
    # Open the inner arch only where it would obstruct the new tyre. At the
    # front allow for the swept radius of the tread shoulders at full lock.
    axle = b.spec if z < 0 else b.spec['rearAxle']
    r, half = axle['radius'], axle['width']/2
    dx, dy, dz = abs(x)-axle['halfTrack'], y-r, abs(z)-b.base
    if abs(dx) < half + (.5*r if z < 0 else 0) and abs(dy) < r and abs(dz) < r+half:
        distance = hypot(dy,dz)
        radius = (r*r+half*half-dx*dx)**.5 if z < 0 else r
        if 0 < distance < radius:
            scale = (radius+.001)/distance
            y, z = r+dy*scale, copysign(b.base+dz*scale,z)
    return x,y,z


def finishes():
    # Source node numbers. Omit stock running gear, ground shadows, plates and
    # redundant lamp covers. Keep each manufacturer's pressed shell and glass.
    paint = b.paint
    accent = b.material('Scarlet inlay', 'cb1711', .32, .26)
    return {
        'p918': {18:window,30:black,48:dark,52:paint,54:nickel,56:black,
            58:black,60:dark,62:accent,64:black,66:alloy,68:led,70:chrome,72:nickel,
            74:dark,76:alloy,78:dark,80:alloy,82:black,84:chrome,86:paint,94:led,
            96:glass,98:led,100:black,102:alloy,106:glass,108:black,112:alloy,
            116:red,120:glass,122:dark,128:nickel,130:alloy,134:chrome,136:glass,
            144:nickel,152:dark,156:glass,162:black,164:glass},
        'svj': {4:paint,5:black,6:dark,7:alloy,8:chrome,9:dark,10:nickel,11:amber,
            12:dark,13:black,14:b.gold,15:dark,16:alloy,17:nickel,21:window,23:paint,
            24:black,25:chrome,26:window,28:paint,29:alloy,30:glass,32:black,34:glass,
            35:chrome,36:led,37:alloy,39:led,41:paint,42:black,44:dark,64:black,
            65:alloy,68:red,69:ruby,70:nickel,71:nickel,78:dark},
        'gallardo': {4:dark,6:paint,7:black,8:red,10:glass,12:led,14:amber,15:amber,
            22:red,23:chrome,24:dark,26:nickel,28:black,30:window,32:window,39:black,
            41:window,43:window,45:window,47:dark,49:amber,50:amber,52:amber,53:amber,
            55:chrome,57:b.gold,64:ruby,68:paint,69:chrome},
        'sesto': {4:paint,5:accent,15:alloy,16:black,17:nickel,18:alloy,19:nickel,
            20:dark,22:dark,24:ruby,25:red,26:dark,28:accent,29:alloy,33:led,34:glass,
            35:dark,36:chrome,37:led,38:alloy,39:led,40:chrome,41:led,47:b.gold,
            52:black,53:accent,55:window,57:window,59:nickel,61:dark,63:paint,
            64:chrome,66:alloy,68:dark,70:black},
        'agera': {10:red,11:dark,12:alloy,13:black,15:glass,16:paint,17:paint,18:black,
            19:dark,20:paint,21:ruby,22:dark,23:dark,24:dark,25:dark,26:black,27:black,
            28:paint,29:black,30:paint,31:black,32:dark,33:dark,34:black},
        'nsx90': {4:paint,5:window,6:glass,7:black,8:red,9:dark,11:paint,12:led,
            13:dark,14:chrome,15:glass,22:paint,23:chrome,25:dark,27:dark,
            29:nickel,33:black,35:black,36:led,37:chrome},
        'sl300': {2:amber,3:black,4:lamp,5:chrome,6:glass,7:amber,8:red,9:nickel,
            10:window,11:dark,12:chrome,13:nickel,14:chrome,15:paint,16:paint},
        'zproto': {3:paint,4:window,5:led,6:red,7:dark,10:black,12:black,13:dark,
            14:nickel,15:glass},
        'rx7fc': {4:dark,5:paint,6:window,7:black,8:lamp,9:led,10:red,11:alloy,
            13:paint,14:glass,15:dark,16:chrome,17:led},
    }[b.key]


def split_lens(obj):
    # Cut a clean edge for each DRL strip without changing the outline of the lens.
    mesh = bmesh.new()
    mesh.from_mesh(obj.data)
    mesh.transform(obj.matrix_world)
    for h in (-.177,-.018):
        bmesh.ops.bisect_plane(mesh, geom=[*mesh.verts,*mesh.edges,*mesh.faces],
                               plane_co=(0,0,h), plane_no=(0,0,1), dist=.000001)
    bmesh.ops.triangulate(mesh, faces=list(mesh.faces))
    mesh.transform(obj.matrix_world.inverted())
    mesh.to_mesh(obj.data)
    mesh.free()


def simplify_details(obj, ratio):
    # Preserve the pressed panels and glazing. Collapse dense perforations,
    # lamp prisms and cabin fittings before joining the exterior batches.
    mod = obj.modifiers.new('Detail budget', 'DECIMATE')
    mod.ratio = ratio
    result = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    obj.data = bpy.data.meshes.new_from_object(result)
    obj.modifiers.remove(mod)


def body():
    if b.sources[b.key].get('touring'):
        import blender_touring
        return blender_touring.build(Path(sys.argv[sys.argv.index('--touring')+1]))
    if 'file' in b.sources[b.key]:
        import blender_collection
        arg = '--collection' if '--collection' in sys.argv else '--rx7-source'
        path = Path(sys.argv[sys.argv.index(arg)+1])
        return blender_collection.build(path if arg=='--collection' else path.parent)
    if '--refined' in sys.argv:
        directory = Path(sys.argv[sys.argv.index('--refined')+1])
    elif '--imports' in sys.argv:
        directory = Path(sys.argv[sys.argv.index('--imports')+1])
    else:
        directory = Path(sys.argv[sys.argv.index('--rx7-source')+1]).parent
    path = directory/(b.key+'.glb')
    if hashlib.sha256(path.read_bytes()).hexdigest() != b.sources[b.key]['sha256']:
        raise ValueError(f'Unexpected source file for {b.key}. Check exotic_sources.json.')
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    imported = set(bpy.data.objects)-before
    palette = finishes()
    for obj in sorted(imported, key=lambda item: item.name):
        if obj.type != 'MESH':
            continue
        if b.key == 'agera':
            # Agera names every part defaultMaterial. Identify parts by finish instead.
            i = AGERA_PARTS.index(obj.active_material.name.split('.')[0][4:])
        else:
            i = int(obj.name.split('.')[0].split('_')[1])
        if i not in palette:
            continue
        if b.key == 'svj':
            ratio = {5:.39,6:.45,14:.17,17:.41,68:.15,70:.15,71:.16}.get(i)
        elif b.key == 'p918':
            ratio = {30:.48,54:.55,56:.51,72:.64,80:.64,82:.46,162:.4}.get(i)
        else:
            ratio = None
        if ratio:
            simplify_details(obj,ratio)
        if b.key == 'zproto' and i == 5:
            split_lens(obj)
        coords = [point(obj.matrix_world @ v.co) for v in obj.data.vertices]
        if b.key == 'zproto' and i == 6:
            # Bring the red elements just in front of the original smoked cover.
            coords = [(x,y,z+.021) for x,y,z in coords]
        faces = {}
        for p in obj.data.polygons:
            mat = palette[i]
            if b.key == 'p918':
                x,z,h = obj.matrix_world @ p.center
                # Drop the donor brake and suspension hardware with the wheels.
                if mat == alloy and abs(x-40.47)>19 and min(hypot(z-c,h-14) for c in (41.174,148.743)) < 15:
                    continue
                if mat == alloy and min(coords[j][1] for j in p.vertices) < .08:
                    continue
                if i == 108 and h > 29:
                    if h < 44.9:
                        continue
                    mat = glass
                if i == 68 and z > 100:
                    mat = red
            if b.key == 'sl300' and i in (11,12,13,16):
                # The original chrome and backing meshes also contain hubcaps.
                x,z,h = obj.matrix_world @ p.center
                if abs(x) > .365 and min(hypot(z-c,h-.72) for c in (-1.718,-.093)) < .192:
                    continue
            if b.key == 'nsx90' and i == 8:
                x,z,h = obj.matrix_world @ p.center
                if abs(x)<.257 or h>1.07:
                    mat = ruby
            if b.key == 'zproto' and i == 5:
                x,z,h = obj.matrix_world @ p.center
                if -.177 < h < -.018:
                    mat = glass
            if b.key == 'agera' and i in (17,18):
                # The original texture atlas puts windows on the same UV sheet as metal.
                x,z,h = obj.matrix_world @ p.center
                if (i == 17 and h > 76 and abs(x) < 71) or (i == 18 and z < -36 and h < 98):
                    mat = window
            faces.setdefault(mat, []).append(p.vertices[:])
        for mat,group in faces.items():
            if mat == red and b.key in ('svj','zproto'):
                # The two separate lamp clusters have slightly different
                # triangulations. Mirror one complete lens, preserving normals.
                right = [face for face in group if coords[face[0]][0] > 0]
                b.piece(mat,coords,right)
                b.piece(mat,[(-x,y,z) for x,y,z in coords],[face[::-1] for face in right])
            else:
                b.piece(mat,coords,group)
    for obj in imported:
        bpy.data.objects.remove(obj,do_unlink=True)
    if b.key not in ('sesto','gallardo','p918'):
        seat = b.spec['driver']
        for s in (-1,1):
            x,y,z = s*abs(seat['x']),seat['y'],seat['z']
            box(black,(x,y-.29,z+.17),(.422,.556,.126),.046,-.16)
            pod(black,(x,y-.012,z+.224),(.138,.119,.076))
        box(black,(0,y-.24,z-.443),(1.18,.13,.208),.032)
    for s in (-1,1):
        if b.key == 'agera':
            # Circular projectors in the recessed housings.
            for x,y,z,r in ((.697,.591,-1.878,.046),(.771,.63,-1.766,.031)):
                tube(chrome,(s*x,y-.043,z+.02),(s*x,y,z),r,24)
                tube(led,(s*x,y-.01,z),(s*x,y+.003,z-.003),r*.72,24)
        if b.key == 'gallardo':
            tube(led,(s*.723,.625,-1.728),(s*.723,.641,-1.754),.048,24)
    x,y,z = b.spec['exhaustX'], b.spec['exhaustY'], b.tail-b.spec['exhaustInset']
    if b.key == 'p918':
        for side in (-1,1):
            # Exposed mirror backs sit just ahead of the side-window seals.
            tube(black,(side*.765,.809,-.453),(side*.914,.911,-.523),.019,12)
            pod(black,(side*.923,.92,-.54),(.106,.051,.064),14)
            pod(b.paint,(side*.923,.939,-.555),(.107,.041,.06),14)
            pod(chrome,(side*.923,.914,-.501),(.084,.035,.019),14)
            for mat,r,offset in ((nickel,.088,0),(dark,.076,.002)):
                tube(mat,(side*x,y-.137,z-.06),(side*x,y+offset,z),r,40)
    if b.key == 'sl300':
        tube(chrome,(-x,y,z-.172),(-x,y,z),.042,28)
        tube(dark,(-x,y,z-.008),(-x,y,z+.001),.036,28)
    if b.key in ('agera','rx7fc'):
        for dx in (-x,x) if x else [0]:
            radius = .088 if b.key == 'agera' else .054
            tube(nickel,(dx,y,z-.156),(dx,y,z),radius,32)
            tube(dark,(dx,y,z-.011),(dx,y,z+.001),radius*.852,32)


AGERA_PARTS = ('FrontBrakePad','FrontDiff','FrontRim','FrontTire','FrontBrakeCaliper',
    'BackBrakeCaliper','BackTire','BackRim','BackDiff','BackBrakePad','TaillightDetail',
    'RearDiffuse','RearWings','Spoiler','HeadlightCover','Headlight','FrontBumper','Door',
    'Roof','BackMiddle','BackBumper','RearLight','SideVent','FrontSideVent','FrontVent',
    'Frontventlarge','Mirror','FrontAirVent','Hood','BackAirVent','BackHalf',
    'FrontSplitterLarge','FrontSplitter','CarBottom','Windshieldwiper')
