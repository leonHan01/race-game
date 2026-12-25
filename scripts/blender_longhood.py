"""Blender 5.2 authoring pass. Work in metres, X across, +Y forward, +Z up.

blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender_longhood.py -- STAGE EDITED [IDs...]
Use --edit before the IDs to export saved .blend edits without rebuilding.
"""
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'scripts'))
import blender_longhood_panels as panels
import blender_longhood_trim as coach
import blender_longhood_surfaces as surfaces
import blender_longhood_fascias as fascias

stage, edited, *keys = sys.argv[sys.argv.index('--')+1:]
reopen = '--edit' in keys
keys = [k for k in keys if k != '--edit']
specs = json.loads((root/'src/content/exotics.json').read_text())
names = {
    'rxvision':'马自达 RX-VISION', 'tz3':'阿尔法·罗密欧 TZ3 Stradale',
    'z8coupe':'宝马 Z8 Coupé 假想版', 'f12cilindri':'法拉利 12Cilindri',
    'bristolfighter':'Bristol Fighter', 'supraa90':'丰田 GR Supra A90',
    'f12berlinetta':'法拉利 F12berlinetta', 'vipergts':'道奇 Viper GTS',
    'peugeot907':'标致 907', 'sagaris':'TVR Sagaris', 'ferrariroma':'法拉利 Roma',
    'db7zagato':'阿斯顿·马丁 DB7 Zagato', 'devongtx':'Devon GTX',
    'one77':'阿斯顿·马丁 One-77', 'z4e86':'宝马 Z4 M Coupé E86',
    'alfa8c':'阿尔法·罗密欧 8C Competizione', 'slrmclaren':'奔驰 SLR McLaren',
    'corvettec7':'雪佛兰 Corvette C7 Stingray',
}
sources = json.loads((root/'scripts/longhood-sources.json').read_text())


def protected(key):
    entries = json.loads((root/'showroom-satisfied.json').read_text())
    return any(k == key or key in row['vehicleIds'] or
               row['name'] in (names[key], names[key].split(' ', 1)[1])
               for k, row in entries.items())


def ramp(x, a, b):
    t = max(0, min(1, (x-a)/(b-a)))
    return t*t*(3-2*t)


def shape_shell():
    mesh = body.data
    if key == 'f12berlinetta':
        panels.close_vents(mesh, radius)
    if key == 'corvettec7':
        for f in mesh.polygons:
            x,y,h=f.center
            if mesh.materials[f.material_index].name=='Forged' and .523<y<.995 and abs(x)>.787 and .381<h+radius<.76:
                f.material_index=mesh.materials.find('Recess')
        for v in mesh.vertices:
            if v.co.y< -1.918 and v.co.z+radius>.89:
                v.co.z-=.044*ramp(-v.co.y,1.918,2.111)*ramp(v.co.z+radius,.89,1.02)
    if key == 'ferrariroma':
        # The low-poly roof and flanks need an intermediate ring between
        # stations. Keep material boundaries, glazing and wheel lips pinned.
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=1, use_grid_fill=True)
        soft = [v for v in bm.verts if v.co.z > .38 and not v.is_boundary
                and all(e.is_manifold and e.calc_face_angle() < .55 for e in v.link_edges)]
        for _ in range(3):
            bmesh.ops.smooth_vert(bm, verts=soft, factor=.52, use_axis_x=True,
                                  use_axis_y=True, use_axis_z=True)
        bm.to_mesh(mesh)
        bm.free()
    if key == 'sagaris':
        panels.sagaris_shell(mesh,radius)
    if key not in sources:
        # Roll off the square tips of the loft. Preserve the opening around
        # each wheel and the cowl. Displace lenses with the panel under them.
        nose, tail = spec['nose'], spec['tail']
        for v in mesh.vertices:
            x, y, h = v.co
            h += radius
            if -y > base+.39:
                w = ramp(-y, tail-.43, tail)
                v.co.y += w*(.105*(1-ramp(h,.21,.53))+.047*ramp(h,.65,.92))
                v.co.x *= 1-w*.056
            if y > base+.39:
                w = ramp(y, nose-.36, nose)
                v.co.y -= w*(.06*(1-ramp(h,.13,.46))+.035*ramp(h,.49,.66))
                v.co.x *= 1-w*.045
        coach.shape(body,key,spec)
        fascias.form(mesh,key,spec)
        surfaces.fair(mesh,key,spec)
        # Pin the extremities to the vehicle datum, leaving wheel centres fixed.
        for direction, target in ((1,nose),(-1,tail)):
            end = max(direction*v.co.y for v in mesh.vertices)
            for v in mesh.vertices:
                v.co.y += direction*(target-end)*ramp(direction*v.co.y,base+.4,end)
    mesh.update()


def add_object(name, data, mat):
    ob = bpy.data.objects.new(name, data)
    details.objects.link(ob)
    if mat not in bpy.data.materials:
        material = bpy.data.materials.new(mat)
        material.diffuse_color = {
            'Garnet lens':(.171,.003,.009,1),'Smoked':(.01,.025,.04,1),
            'Brake':(.79,.01,.007,1),'Daylight':(.694,.839,1,1),
            'Ivory':(.86,.89,.93,1),'Polished chrome':(.687,.745,.784,1),
        }.get(mat,(.42,.47,.52,1))
    data.materials.append(bpy.data.materials[mat])
    return ob


def tube(name, mat, pts, radius, closed=False):
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.bevel_depth = radius
    curve.bevel_resolution = 1
    curve.use_fill_caps = not closed
    spline = curve.splines.new('POLY')
    spline.points.add(len(pts)-1)
    for p, co in zip(spline.points, pts):
        p.co = (*co, 1)
    spline.use_cyclic_u = closed
    add_object(name, curve, mat)


def patch(name, mat, fn, n=18, m=5, reverse=False):
    verts = [fn(i/n,j/m) for j in range(m+1) for i in range(n+1)]
    faces = []
    for j in range(m):
        for i in range(n):
            a = j*(n+1)+i
            face = (a,a+1,a+n+2,a+n+1)
            faces.append(face[::-1] if reverse else face)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    for p in mesh.polygons:
        p.use_smooth = True
    return add_object(name,mesh,mat)


def project(z, h, pad=.004):
    loc, _, _, _ = hull.ray_cast((side*1.4,-z,h-radius),(-side,0,0))
    if loc is None or abs(loc.x) < width*.57:
        return None
    return Vector((loc.x+side*pad,-z,h))


def trim(name, mat, path, thickness, pad=.004, closed=False):
    pts = []
    for z,h in path:
        co = project(z,h,pad)
        if co is None or (pts and abs(pts[-1].x-co.x)>.076):
            if len(pts)>3:
                tube(name,mat,pts,thickness)
            pts = []
            closed = False
        if co is not None:
            pts.append(co)
    if len(pts)>3:
        tube(name,mat,pts,thickness,closed)


def steps(n):
    return [i/n for i in range(n+1)]


def ellipse(z,h,a,b):
    return [(z+a*math.cos(i*math.pi/16),h+b*math.sin(i*math.pi/16)) for i in range(32)]


# Angle and height at each end of the side strake in axle coordinates.
strakes = {
    'rxvision':(-.90,.69,-.32,.731), 'z8coupe':(-.86,.71,-.48,.723),
    'one77':(-.863,.515,.087,.555), 'db7zagato':(-.858,.676,-.44,.678),
    'slrmclaren':(-.864,.478,-.272,.51),'f12cilindri':(-.871,.653,-.52,.673),
    'z4e86':(-.821,.695,-.39,.704),'alfa8c':(-.852,.698,-.54,.719),
    'corvettec7':(-.918,.724,-.402,.272), 'supraa90':(-.821,.174,.72,.281),
    'tz3':(-.811,.686,-.334,.747),'bristolfighter':(-.882,.25,.871,.248),
    'vipergts':(-.823,.225,.593,.292),'peugeot907':(-.833,.251,.801,.284),
    'f12berlinetta':(-.895,.688,-.493,.629),'ferrariroma':(-.914,.184,.858,.219),
    'sagaris':(-.768,.243,.708,.223),'devongtx':(-.581,.49,.527,.489),
}


def side_body():
    z0,h0,z1,h1 = strakes[key]
    long = z1-z0 > 1.1
    metal = key in {'one77','slrmclaren','z8coupe','db7zagato','f12cilindri','alfa8c','peugeot907'}
    path = [(z0+(z1-z0)*t, h0+(h1-h0)*t-(.024 if long else .009)*math.sin(math.pi*t))
            for t in steps(36)]
    if key in {'z4e86','one77','slrmclaren','ferrariroma','peugeot907'}:
        trim('Side return', 'Recess',path,.011 if metal else .006,.004)
    if metal and key in {'slrmclaren','one77','peugeot907'}:
        trim('Milled accent','Polished chrome',path,.006,.014)
    if key in {'ferrariroma','z4e86'}:
        f, r = body['doorFront'],body['glassEnd']
        h = .837 if key=='ferrariroma' else .818
        # A continuous shutline wraps the lower corner of each door.
        path = [(f+.047*(1-t)**3,h+(.353-h)*t) for t in steps(15)]
        path += [(f+.112*(1-math.cos(a)),.353-.078*math.sin(a))
                 for a in [t*math.pi/2 for t in steps(9)[1:]]]
        path += [(f+.112+(r-f-.342)*t,.275+.019*t*t) for t in steps(25)[1:]]
        path += [(r-.23+.205*math.sin(t*math.pi/2),.294+.16*(1-math.cos(t*math.pi/2)))
                 for t in steps(14)[1:]]
        path += [(r-.025+.022*t,.454+(h-.451)*t) for t in steps(18)[1:]]
        trim('Door shutline','Recess',path,.0032,.0016)
        if key in {'z4e86','ferrariroma'}:
            centre = r-.182
            trim('Handle pocket','Graphite',ellipse(centre,h-.093,.096,.026),.005,.005,True)
            trim('Handle blade','Bright rim',[(centre+.151*(t-.5),h-.091+.007*math.sin(t*math.pi))
                                                for t in steps(12)],.008,.012)
    if key == 'slrmclaren':
        for j in range(3):
            trim('Gill divider','Forged', [(-.819+.145*j+.069*t,.67-.332*t)
                                           for t in steps(15)],.009)
    if key == 'peugeot907':
        for j in range(3):
            trim('Quarter window louvre','Graphite',[(.898+j*.047-.023*t,.839+.129*t)
                                                     for t in steps(10)],.008)
    if key == 'one77':
        trim('Handle blade','Polished chrome',[(.425+.177*t,.721+.008*math.sin(t*math.pi))
                                                for t in steps(12)],.009,.009)
    if key == 'db7zagato':
        trim('Wing vent surround','Polished chrome',[(-.888+.401*t,.689+.006*math.sin(t*math.pi))
                                                      for t in steps(18)],.005)
    if key=='f12berlinetta':
        panels.f12_chin(side,patch,tube)
        trim('Door lower hem','Recess',[(-.382+1.064*t,.259+.035*t*t)
                                         for t in steps(38)],.003,.002)
        for x in (.636,.74):
            def barrel(u,v):
                a=math.tau*u
                return side*(x+.047*math.cos(a)),-1.867-.247*v,.336+.047*math.sin(a)
            patch('Paired exhaust tip','Forged',barrel,28,3,side<0)
            tube('Exhaust bright edge','Polished chrome',[barrel(j/28,1) for j in range(28)],.005,True)
            def bore(u,v):
                a=math.tau*u
                return side*(x+.046*v*math.cos(a)),-2.107,.336+.046*v*math.sin(a)
            patch('Outlet throat','Recess',bore,28,3,side<0)
        # Set the radiator core behind the mouth, following the sloped chin.
        def radiator(u,v):
            return (side*.219*u,2.348-.049*v-.022*u*u,.231+.234*v)
        patch('Intake core','Recess',radiator,24,8,side>0)
        def cheek(u,v):
            return (side*.219,2.295+(.076-.041*v)*u,.231+.234*v)
        patch('Intake inner cheek','Recess',cheek,8,10,side<0)
        for j in range(5):
            tube('Grille slat','Graphite',[(x,y+.006,h) for x,y,h in
                 [radiator(t,.12+.195*j) for t in steps(18)]],.004)
    if key == 'z4e86':
        trim('Roundel surround','Polished chrome',ellipse(-.538,.687,.044,.044),.005,.009,True)
    # Recessed sidemarker and rear quarter reflector.
    if key in {'tz3','vipergts','devongtx','supraa90','corvettec7','bristolfighter'}:
        trim('Rear reflector','Garnet lens',[(base+.493+.142*t,.547+.007*t)
                                             for t in steps(10)],.012)
    if key not in sources:
        for front in (True,False):
            fascias.finish(key,spec,side,hull,patch,tube,front)
        if key != "bristolfighter":
            coach.lamps(key,spec,side,hull,patch,tube)
    if key=='devongtx':
        coach.two_tone(side,spec,hull,patch,tube)
    if key=='peugeot907':
        for z in (-.344,-.228):
            for inner,mat in ((False,'Polished chrome'),(True,'Recess')):
                panels.tube_section(patch,'Twin oval pipes',mat,side,(z,.166),
                                    .057-.009*inner,.026-.008*inner,.711,.909,inner)
            def opening(u,v):
                return side*.907,-z+.049*v*math.cos(u*math.tau),.166+.019*v*math.sin(u*math.tau)
            patch('Pipe throat','Recess',opening,22,3,side>0)


def bonnet():
    # Drape a shutline from the upper headlamp to the foot of the screen.
    pts = []
    def on_metal(index):
        return key not in surfaces.doors or index not in glass_faces
    for t in steps(40):
        z = -spec['nose']+.366+(spec['nose']-.99)*t
        x = side*width*(.61-.148*t+.04*math.sin(t*math.pi))
        loc,_,face,_ = hull.ray_cast((x,-z,1.7),(0,0,-1))
        if loc is not None and not on_metal(face):
            break
        if loc is not None and loc.z+radius>.39:
            pts.append((x,-z,loc.z+radius+.001))
    if len(pts)>3:
        tube('Bonnet seam','Recess',pts,.0031)
    if key=='f12cilindri':
        def extractor(u,v):
            x=side*(.332+.18*u+.026*v)
            y=1.405+.111*u+.072*v*math.sin(math.pi*u)**.55
            hit=hull.ray_cast((x,y,1.65),(0,0,-1))[0]
            return x,y,hit.z+radius+.004
        patch('Bonnet vent','Recess',extractor,25,6,side<0)
        tube('Vent lip','Graphite',[extractor(t,.92) for t in steps(24)],.004)


def mirror_pod():
    # Closed tapered housing, a separate flush reflector and a bent stalk.
    z,h = {'z4e86':(-.13,.907),'rxvision':(-.03,.9),'alfa8c':(-.412,.979),'ferrariroma':(-.158,.954)}[key]
    mount = project(z-.039,h-.087,0)
    if mount is None:
        mount = Vector((side*(width-.187),-z+.039,h-.091))
    centre = Vector((side*(width+.012),-z,h))
    tube('Mirror stalk','Graphite',[mount,centre+Vector((-.094*side,.012,-.06)),
                                    centre+Vector((-.059*side,0,-.026))],.021)
    def pod(u,v):
        a=2*math.pi*u
        r=math.sqrt(1-(1-v)**2)*(.995-.105*v**5)
        return centre+Vector((side*.118*r*math.cos(a),.096-.157*v,
                              .056*r*math.sin(a)+.012*math.cos(a)))
    patch('Aerodynamic mirror cap','Paint_'+key,pod,24,10,side<0)
    def lens(u,v):
        a=2*math.pi*u
        return centre+Vector((side*.109*v*math.cos(a),-.062,
                              .05*v*math.sin(a)+.012*v*math.cos(a)))
    patch('Mirror glass','Polished chrome',lens,24,3,side>0)
    tube('Mirror gasket','Graphite',[pod(i/24,1) for i in range(24)],.006,True)
    if key in {'z4e86','rxvision','ferrariroma'}:
        tube('Mirror indicator','Bright rim',[pod(.984,t) for t in steps(12)[3:-1]],.003)


def road_panels():
    if key in {'z4e86','rxvision','ferrariroma','alfa8c'}:
        mirror_pod()
    if key == 'z4e86':
        def intake(u,v):
            return (side*(.536+.284*u-.045*v),1.963-.217*u-.056*v,
                    .146+.206*v+.032*u)
        patch('Bumper return','Recess',intake,14,6,side>0)
        for j in range(1,5):
            tube('Intake rib','Forged',[intake(t,j/5) for t in steps(14)],.005)
    if key in ('sagaris','f12berlinetta'):
        fascias.finish(key,spec,side,hull,patch,tube,True)
    if key == 'sagaris':
        panels.sagaris_road(side,patch,tube)
        def pillar(u,v):
            z,h=.663+.055*u-.033*v,.807+.234*v
            # Bridge the fine gap at the glass-to-roof seam.
            return (side*(.668-.110*v-.005*u),-z,h)
        patch('Quarter glass division','Graphite',pillar,6,22,side>0)
        for edge in (0,1):
            tube('Pillar welt','Recess',[pillar(edge,t) for t in steps(25)],.004)
    if key in sources:
        # Trace only the side-facing section of the glass. Break at the
        # pillars, so the bead cannot jump to the opposite side of a post.
        rows = {}
        for i in range(101):
            z = -.65+.02*i
            hits = []
            for j in range(64):
                h=.735+j*.009
                loc, normal, idx, _=hull.ray_cast((side*1.36,-z,h-radius),(-side,0,0))
                if loc and abs(loc.x)>width*.55 and abs(normal.x)>.56 and idx in glass_faces:
                    hits.append((abs(loc.x),h))
            if len(hits)>1:
                rows[i] = (hits[0],hits[-1])
        for rim in (0,1):
            chunk=[]
            for i in range(102):
                if i in rows:
                    x,h=rows[i][rim]
                    chunk.append(Vector((side*(x+.003),.65-.02*i,h)))
                else:
                    if len(chunk)>5:
                        smooth = [(a+2*b+c)*.25 for a,b,c in zip(chunk,chunk[1:],chunk[2:])]
                        tube('Window seal','Graphite',smooth,.007)
                        if key in {'alfa8c','db7zagato','one77'}:
                            tube('Bright window fillet','Bright rim',
                                 [p+Vector((side*.006,0,0)) for p in smooth],.003)
                    chunk=[]


def spoiler():
    # Road car's short, swept tail lip and its two low feet.
    def point(u,v):
        x=2*u-1
        return (.77*x,-1.915-.157*v+.055*x*x,.903+.056*v+.014*x*x)
    lip=patch('Ducktail blade','Smoked',point,28,6,True)
    lip.modifiers.new('Blade thickness','SOLIDIFY').thickness=.013
    bevel=lip.modifiers.new('Rounded trailing edge','BEVEL')
    bevel.width=.004
    bevel.segments=2
    for sign in (-1,1):
        tube('Tail support','Graphite',[(sign*.583,-1.874,.742),(sign*.603,-1.932,.93)],.017)


def build():
    global hull, details, body, side, glass_faces
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(Path(stage)/(key+'.glb')))
    body = bpy.data.objects[key+'_body']
    body['reference'] = names[key]
    if key in sources:
        body['attribution'] = ' / '.join(sources[key][k] for k in ('author','source','license'))
    details = bpy.data.collections.new('Coachwork details')
    bpy.context.scene.collection.children.link(details)
    shape_shell()
    hull = BVHTree.FromPolygons([v.co for v in body.data.vertices],
                                [p.vertices[:] for p in body.data.polygons],all_triangles=False)
    glass_faces = {p.index for p in body.data.polygons
                   if body.data.materials[p.material_index].name=='Tinted glass'}
    sheet=surfaces.metal_tree(body.data,key) if key in surfaces.doors else None
    for side in (-1,1):
        if sheet or key=='sagaris':
            surfaces.wheel_tubs(key,spec,side,patch)
        if sheet:
            surfaces.door(key,spec,side,sheet,tube)
        road_panels()
        side_body()
        bonnet()
    if key == 'sagaris':
        panels.sagaris_hatch(patch,tube)
        spoiler()
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active=body
    bpy.context.scene['model_id']=key
    bpy.context.preferences.filepaths.save_version=0
    if not protected(key):
        bpy.ops.wm.save_as_mainfile(filepath=str(source),compress=True)


def export():
    assert bpy.context.scene['model_id'] == key
    bpy.ops.object.select_all(action='DESELECT')
    bpy.data.objects[key+'_body'].select_set(True)
    for obj in bpy.data.collections['Coachwork details'].all_objects:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(Path(edited)/(key+'.glb')),export_format='GLB',
                              use_selection=True,export_apply=True,export_vertex_color='ACTIVE',
                              export_animations=False,export_cameras=False,export_lights=False)


for key in keys or names:
    assert key in names
    if protected(key):
        continue
    source = root/'art/longhood'/(key+'.blend')
    source.parent.mkdir(parents=True,exist_ok=True)
    spec = specs[key]
    radius, base, width = spec['radius'], spec['halfBase'], spec['bodyWidth']/2
    if reopen:
        bpy.ops.wm.open_mainfile(filepath=str(source),load_ui=False)
    else:
        build()
    if not protected(key):
        export()
