"""Build the second CC BY sports collection from the pinned original GLBs."""
import hashlib
from math import hypot
import bpy
import bmesh
from mathutils.bvhtree import BVHTree
import __main__ as b
from __main__ import black, dark, chrome, nickel, alloy, window, red, ruby, led, amber, gold, box, tube, rail
from blender_coachwork import pod
from blender_collection import add_faces
from blender_import_cars import clear_arch, simplify_details


# Transverse centre, panel width, ground plane, front and rear wheel centres
# in each author's units. End points come from the retained shell.
stations = {
    'gemera': (0,1.416,0,-1.0008,1.07),
    'amgone': (0,206,-.397,-141.235,137.33),
    'miura': (0,2.084,.002,-1.53,1.495),
    'one1': (0,2.40,-.003,-1.586,1.644),
    'rimac': (0,1.733,.0012,-1.11,1.264),
    'cayman': (.2629,1.96,.006,-1.427,1.234),
    'turbo930': (0,2.155,.118,-1.592,.982),
    'vulcan': (0,1.9,0,-1.294,1.263),
    'veneno': (0,2.065,-.0053,-1.2507,1.439),
    'r8': (0,2.14,-.80,-1.343,1.631),
    'fordgt': (0,.866,-.262,-.505,.64),
    'm570s': (28.4,51.5,.944,-93.59,-21.22),
    'dbs': (0,8.67,.0807,-5.718,6.47),
    'mx5': (0,1.958,-.489,-1.382,1.121),
    'r35nismo': (0,3.77,.98,1.886,7.09),
    'wrxsti': (0,7.2,-2.965,-5.282,4.616),
}


def slots(key):
    # Mesh ordinals, excluding baked wheels, environments and duplicate coats.
    def groups(keep, **overrides):
        table = dict.fromkeys(keep, black)
        for label, ids in overrides.items():
            mat = b.paint if label == 'paint' else getattr(b,label)
            table.update(dict.fromkeys(ids,mat))
        return table

    return {
        'gemera': groups([*range(18),*range(23,30),*range(32,45),*range(46,53)], paint=[0], dark=[1,28,29],
            gold=[3,43,46],window=[6,14,15,23],nickel=[8,10,11,13],led=[32,33],red=[37,39],ruby=[40]),
        'amgone': groups(set(range(41))-{22},paint=[35],led=[13],red=[14,20],chrome=[31],
            window=[37,38],nickel=[8,10,17,26],dark=[5,23,24]),
        'miura': groups(range(16),paint=[0],chrome=[1,10],led=[3,5],alloy=[4],
            dark=[6,11],window=[7],amber=[8],red=[9],nickel=[12]),
        'one1': groups([0,3,6],paint=[2],dark=[4],window=[5]),
        'rimac': groups([17],dark=[0],paint=[1],window=[15],led=[16],ruby=[22],red=[23]),
        'cayman': groups([*range(71),*range(101,136)],paint=[6,101,113,120,131],
            window=[68,69,70,112,130],red=[34,43,45,47,54],led=[39,58],dark=[29,30,31],nickel=[12,24,59]),
        'turbo930': groups(set(range(74))-{3,4,5,6,16,47,48,51,62,63,64}, paint=[15,60],
            window=[13,18,24],amber=[12,67,71],led=[52,69],red=[10,11,66,70],
            chrome=[14,19,20,23,25,26,27,30,35,46,49,50,53,54,57,58,59,61]),
        'vulcan': groups(set(range(33))-{16},paint=[0,17,22,24],window=[2,19,26,31],
            red=[4],led=[12],chrome=[7,14,21,28]),
        'veneno': groups([4,5,6,8,9,*(set(range(11,83))-{65,73,74,79})],
            window=[55,59],led=[67],red=[75],chrome=[33,81]),
        'r8': groups([*range(5),*range(9,93)],window=[0,15,70,90],nickel=[24,26,38,43,77,78,83,86],
            led=[45,85],red=[51,54,55,57,58,60,66,67,68,69,73]),
        'fordgt': groups([5],led=[2],paint=[3],window=[4],gold=[13],dark=[14,15],red=[16,17]),
        'm570s': groups([],paint=[0]),
        'dbs': groups([],paint=[1]),
        'mx5': groups([17],paint=[12,13],window=[14,18],led=[15,19],red=[16],
            nickel=[20],chrome=[21],dark=[22,23]),
        'r35nismo': groups(set(range(35))-{25},paint=[0,1,2,27],dark=[3,4,5,14,19,26],
            window=[8,9,10,11,12,13],red=[23],led=[32,34],nickel=[16,17,24,28,31,33]),
        'wrxsti': groups([4,18,22],paint=[0],window=[10,21]),
    }[key]


def orient(key, point):
    x,z,h = point
    if key in ('dbs','fordgt'):
        return z,h,x
    if key == 'mx5':
        return -z,h,-x
    if key == 'gemera':
        return x,h,-z
    return -x,h,z


# Single-material meshes with tyres welded into the panels.
tyres = {'gemera': (27,.54,.236,.206), 'one1': (0,.77,.405,.43), 'm570s': (0,16.3,9.59,9.23), 'wrxsti': (0,2.30,-1.70,1.33)}


def split_mclaren(obj):
    # This file has one white material. Classify its connected panes before
    # decimation so the roof pillars and door frames stay in the paint batch.
    mesh = bmesh.new()
    mesh.from_mesh(obj.data)
    mesh.transform(obj.matrix_world)
    bmesh.ops.remove_doubles(mesh,verts=list(mesh.verts),dist=max(obj.dimensions)*.000005)
    obj.data.materials.append(window)
    obj.data.materials.append(black)
    seen = set()
    for root in mesh.verts:
        if root in seen:
            continue
        stack, group = [root], []
        while stack:
            v = stack.pop()
            if v not in seen:
                seen.add(v)
                group.append(v)
                stack.extend(e.other_vert(v) for e in v.link_edges)
        x,z,h = zip(*(v.co for v in group))
        if min(h)>20 and max(h)>28 and len(group) in (34,35,36,21,22,78,80,122):
            slot = 1
        elif min(z)>-81 and max(z)<-43 and min(x)>12 and max(x)<45 and max(h)<30:
            slot = 2
        elif len(group) in (65,66,188) and max(h)>30:
            slot = 2
        else:
            continue
        for v in group:
            for f in v.link_faces:
                f.material_index = slot
    mesh.transform(obj.matrix_world.inverted())
    mesh.to_mesh(obj.data)
    mesh.free()


def read_shell(path, key):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    objects = [o for o in bpy.context.scene.objects if o not in before]
    finishes = slots(key)
    verts, panels = [], []
    cx,_,_,front,rear = stations[key]
    for i,obj in enumerate(o for o in objects if o.type=='MESH'):
        if i not in finishes:
            continue
        name = obj.active_material.name
        mat = finishes[i]
        if (key=='r8' and name.startswith('material')) or (key=='veneno' and name.startswith('VENENO')):
            mat = b.paint
        if key=='veneno' and name.startswith('veneno2'):
            mat = dark
        if key=='cayman' and 'Dark_Glass' in name and mat!=window:
            continue
        if key=='r8' and i==64:
            mat = dark
        count = len(obj.data.polygons)
        if key=='m570s':
            split_mclaren(obj)
        elif key in ('veneno','r8') and count>1600:
            # Reduce the dense perforated screens before the painted surfaces.
            grille = name.startswith('nets') or key=='r8' and i in (16,17,64,72,76)
            simplify_details(obj,.06 if grille else .48 if mat==b.paint else .29)
        elif count > 9500:
            ratio = .2 if (key,i) in (('mx5',23),('fordgt',14)) else .48
            simplify_details(obj,min(18500/count,ratio))
        world = obj.matrix_world
        coords = [orient(key,world @ v.co) for v in obj.data.vertices]
        offset = len(verts)
        verts.extend(coords)
        for p in obj.data.polygons:
            if key in tyres and (key=='wrxsti' or i==tyres[key][0]):
                _,inner,hub,r = tyres[key]
                x,h,z = orient(key,world @ p.center)
                if abs(x+cx)>inner and hypot(min(abs(z-front),abs(z-rear)),h-hub)<r:
                    continue
            # The 930 antenna would compress the whole cabin if used as roof.
            if key=='turbo930' and i in (25,40) and any(coords[j][1]>1.53 for j in p.vertices):
                continue
            finish = (mat,window,black)[p.material_index] if key=='m570s' else mat
            panels.append((finish,tuple(offset+j for j in p.vertices)))
    for obj in objects:
        bpy.data.objects.remove(obj,do_unlink=True)
    return verts,panels


def surface(key, vertices):
    # Separate tinted glass, splitters and grille inserts on unpainted shells.
    x,y,z = [sum(a)/len(a) for a in zip(*vertices)]
    h = y/b.spec['height']
    if key=='wrxsti':
        if -.91<z<1.18 and .65<h<.94 and (abs(x)>.60 or z<-.44 or z>.69):
            return window
    elif key=='dbs' and -1.14<z<1.16 and .643<h<.948 and (abs(x)>.54 or z<-.36 or z>.46):
        return window
    if h<.148 or (z<-b.nose+.19 and abs(x)<.49 and h<.427) or (z>b.tail-.18 and h<.26):
        return black
    return b.paint


def lights(key, verts, panels):
    # Trace the outer surface so the light guides follow each bumper's curvature.
    tree = BVHTree.FromPolygons(verts,[face for mat,face in panels])
    front,back = {
        'gemera': (.43,.55), 'amgone': (.44,.57), 'miura': (.55,.52), 'one1': (.48,.59),
        'rimac': (.51,.58), 'cayman': (.47,.58), 'turbo930': (.47,.42), 'vulcan': (.42,.56),
        'veneno': (.42,.61), 'r8': (.46,.54), 'fordgt': (.48,.60), 'm570s': (.48,.57),
        'dbs': (.46,.53), 'mx5': (.455,.51), 'r35nismo': (.46,.54), 'wrxsti': (.45,.51),
    }[key]
    for d,level in ((-1,front),(1,back)):
        run = []
        for i in range(10):
            x = (.515+.033*i)*b.spec['bodyWidth']/2
            y = level*b.spec['height']+.003*i
            hit = tree.ray_cast((x,y,4*d),(0,0,-d))[0]
            if hit is None or hit.z*d<1.45:
                continue
            z = d*min(hit.z*d+.008,(b.nose if d<0 else b.tail)-.014)
            if run and abs(z-run[-1][2])>.125:
                if len(run)>=5:
                    break
                run = []
            run.append((x,y,z))
        if len(run)<2:
            continue
        for s in (-1,1):
            rail(red if d>0 else led,[(s*x,y,z) for x,y,z in run],.012,10,normal=(0,1,0))


def velocity_trim(key):
    # Rebuild the untextured lamp lenses and cooling hardware of the two
    # Velocity shells. Heights are measured from the road, before axle offset.
    if key=='r35nismo':
        vermilion = b.material('Nismo lower stripe','c81228',.4,.24)
        for s in (-1,1):
            box(vermilion,(s*.948,.208,0),(.031,.024,1.912),.007)
    if key=='wrxsti':
        box(black,(0,.38,-2.103),(.83,.233,.036),.017)
        for i in range(7):
            box(dark,(0,.29+.029*i,-2.123),(.792,.008,.012),.003)
    for s in (-1,1):
        if key=='wrxsti':
            # Angled, twin projector housings follow the wing into the grille.
            edge = [(s*x,y,z) for x,y,z in ((.367,.631,-2.026),(.464,.64,-2.022),
                    (.565,.65,-2.001),(.643,.656,-1.978),(.694,.662,-1.939),(.736,.666,-1.88))]
            rail(black,edge,.06,16,normal=(0,1,0))
            rail(nickel,[(x,y+.039,z-.041) for x,y,z in edge],.009,8,normal=(0,1,0))
            for x,y,z,r in ((.449,.636,-2.089,.045),(.577,.651,-2.064,.052),(.61,.363,-2.133,.076)):
                for mat,k,d in ((black,1.19,.0),(alloy,1,.006),(dark,.79,.009),(led,.6,.013)):
                    tube(mat,(s*x,y,z+.065),(s*x,y,z-d),k*r,20)
            tube(amber,(s*.691,.658,-1.943),(s*.691,.658,-1.995),.032,16)
            for h in (.749,.798,.846):
                path = [(s*x,h,z) for x,z in ((.47,2.199),(.521,2.184),(.567,2.168),(.61,2.134),
                        (.652,2.079),(.698,2.027),(.731,1.987))]
                rail(ruby if h==.798 else red,path,.027,10,normal=(0,1,0))
        else:
            # R35 quadrants, dark headlight surrounds and a contrasting lower lip.
            for x,y,z,r in ((.457,.824,2.184,.093),(.661,.828,2.129,.115)):
                tube(black,(s*x,y,z-.09),(s*x,y,z),r,32)
                tube(red,(s*x,y,z-.01),(s*x,y,z+.004),r*.88,32)
                tube(ruby,(s*x,y,z),(s*x,y,z+.006),r*.58,32)
                tube(nickel,(s*x,y,z),(s*x,y,z+.008),r*.32,24)
            for x,y,z in ((.611,.663,-2.108),(.693,.733,-1.959)):
                tube(chrome,(s*x,y-.02,z+.11),(s*x,y,z),.048,20)
                tube(black,(s*x,y,z+.04),(s*x,y+.005,z-.005),.041,20)
                tube(led,(s*x,y,z+.04),(s*x,y+.008,z-.009),.031,20)
            rail(led,[(s*x,y,z) for x,y,z in ((.505,.614,-2.255),(.599,.618,-2.19),
                 (.72,.687,-2.042),(.778,.759,-1.852),(.803,.812,-1.65))],.013,10,normal=(0,1,0))
            lip = [(s*x,.209,z) for x,z in ((0,-2.415),(.273,-2.394),(.521,-2.365),
                   (.732,-2.237),(.851,-2.121),(.908,-1.956))]
            rail(black,lip,.019,10,normal=(0,1,0))
            rail(vermilion,[(x,.199,z-.012) for x,_,z in lip],.009,8,normal=(0,1,0))


def build(directory):
    key = b.key
    src = b.sources[key]
    path = directory/src['file']
    if hashlib.sha256(path.read_bytes()).hexdigest()!=src['sha256']:
        raise ValueError(f'Check source checksum for {path}')
    raw,panels = read_shell(path,key)
    used = set(i for _,face in panels for i in face)
    cx,width,floor,front,rear = stations[key]
    roof = max(raw[i][1] for i in used)
    start = min(raw[i][2] for i in used)
    end = max(raw[i][2] for i in used)

    def fit(x,h,z):
        x = (x+cx)*b.spec['bodyWidth']/width
        y = (h-floor)*b.spec['height']/(roof-floor)
        if z<front:
            z = -b.base-(front-z)*(b.nose-b.base)/(front-start)
        elif z>rear:
            z = b.base+(z-rear)*(b.tail-b.base)/(end-rear)
        else:
            z = b.base*(2*(z-front)/(rear-front)-1)
        return clear_arch(x,y,z)

    verts = [fit(*v) for v in raw]
    # Discard loose tyre remnants in the wells, keeping the actual floorpan.
    if key in ('gemera','r8','wrxsti','m570s'):
        panels = [(mat,f) for mat,f in panels if all(verts[i][1]>.042 for i in f)]
    if key in ('mx5','vulcan'):
        # Closed display models have a solid parcel shelf across the seats.
        # Cut the opening below the beltline for the animated driver.
        def shelf(face):
            x,y,z = [sum(a)/len(a) for a in zip(*(verts[i] for i in face))]
            if key=='mx5':
                return abs(x)<.59 and -.39<z<.39 and .51<y<.88
            return abs(x)<.59 and -.285<z<.27 and .51<y<.88
        panels = [(mat,f) for mat,f in panels if not shelf(f)]
    batches = {}
    for mat,face in panels:
        if mat==b.paint and key in ('dbs','m570s','wrxsti'):
            mat = surface(key,[verts[i] for i in face])
        batches.setdefault(mat,[]).append(face)
    for mat,faces in batches.items():
        add_faces(mat,verts,faces)
    lights(key,verts,panels)
    if key in ('rimac','fordgt','m570s','dbs','r35nismo','wrxsti','r8','mx5','vulcan'):
        seat = b.spec['driver']
        for s in (-1,1):
            x,y,z = s*abs(seat['x']),seat['y'],seat['z']
            box(black,(x,y-.29,z+.17),(.422,.556,.126),.046,-.16)
            pod(black,(x,y-.012,z+.224),(.138,.119,.076))
        box(black,(0,y-.24,z-.443),(1.18,.13,.208),.032)
    if key in ('wrxsti','r35nismo'):
        velocity_trim(key)
    if key!='rimac':
        for s in (-1,1):
            x,y,z = s*b.spec['exhaustX'],b.spec['exhaustY'],b.tail-b.spec['exhaustInset']
            tube(nickel,(x,y,z-.16),(x,y,z),.057,24)
            tube(black,(x,y,z-.01),(x,y,z+.002),.049,24)
