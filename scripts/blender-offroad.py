"""blender -b -t 2 -P scripts/blender-offroad.py
Metres. Author in game axes (X right, Y up, -Z forward), convert when baking.
Each GLB has one body and four or six linked wheels, with origins at hub height.
Append -- --electric, -- --racers, -- --legends, -- --sports or -- --audi to build one of the road fleets.
Use --models-only for GLBs alone, or --skip-gallery for road GLBs and .blend without renders.
Use --six-suvs for both trios plus straight-on, three-quarter, profile and wheel sheets.
Use --hardtops (Wrangler, Bronco, Jimny) or --wagons (G 63, Defender, Land Cruiser) for one trio of GLBs and thumbnails.
Append --only ID to either trio to rebuild a single car.
Use --crawlers --skip-gallery to update the six crawlers, or --utvs --skip-gallery to update the three sports UTVs and the off-road library.
Use --sports --profile-only --draft to inspect silhouettes without the other perspectives.
Use --sports --nose-only --draft for straight-on and oblique front views.
Use --sports --wheels-only --draft for front wheel and brake close-ups.
Use --sports --tail-only --draft for head-on views of the rear lights.
Use --sports --tail-update to refresh the tail, rear quarters, profiles and garage renders.
Use --sports --only ID to replace one car in the existing sheets.
For sports cars, --rear-only ids... refreshes selected rear views in an existing sheet.
For off-road tail changes use --rear-only [ids...] to render the rear sheet and selected thumbnails.
"""
import bpy, bmesh, json, sys
from math import pi, sin, cos, radians, exp, sqrt
from mathutils import Vector, Matrix
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root/'scripts'))
from blender_occlusion import bake_cavities, pack_shading
audi = '--audi' in sys.argv
legends = '--legends' in sys.argv
racers = legends or '--racers' in sys.argv
sports = '--sports' in sys.argv
road = sports or racers or audi or '--electric' in sys.argv
category = next((name for name in ('legends','racers','sports','audi','electric') if '--'+name in sys.argv), 'offroad')
specs = json.loads((root / 'src/content' / (category+'.json')).read_text())
draft = '--draft' in sys.argv
out = Path('/tmp')/(category+'-draft') if draft else root/'public'/('racers' if racers else category)
out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 8
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = True
scene.render.resolution_percentage = 100
scene.render.threads_mode = 'FIXED'
scene.render.threads = 1
scene.render.film_transparent = False
scene.world = bpy.data.worlds.new('Alpine skylight')
scene.world.color = (.34, .37, .43)
bpy.context.preferences.filepaths.save_version = 0

def material(name, hexcode, metal=0, rough=.4, light=0):
    rgb = [((int(hexcode[i:i+2], 16)/255+.055)/1.055)**2.4 for i in (0,2,4)]
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    if not m.node_tree:
        m.use_nodes = True
    node = m.node_tree.nodes['Principled BSDF']
    for key, val in [('Base Color', m.diffuse_color), ('Roughness', rough), ('Metallic', metal),
                     ('Emission Color', m.diffuse_color), ('Emission Strength', light)]:
        node.inputs[key].default_value = val
    return m

black = material('Graphite', '191d22', .28, .34)
glass = material('Smoked', '192c38', .49, .116)
window = material('Tinted glass', '15262e', .185, .083)
window.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .57
window.surface_render_method = 'DITHERED'
silver = material('Skidplate', 'a5b2b9', .68, .28)
white = material('Ivory', 'fff0c9', .16)
ruby = material('Garnet lens', '730b18', .23, .169)
red = material('Brake', 'e61a14', .17, .176, .42)
lamp = material('Beam', 'fff4cf', .15, .24, 2)
led = material('Daylight', 'd9ecff', .21, .14, 2.1)
mesh_trim = material('Grille bevels','6b757c',.43,.335)
chrome = material('Polished chrome','d8e0e5',.74,.176)
nickel = material('Bright rim', 'b6bdc3', .87, .174)
skirt = material('Satin trim', '12161a', .09,.52)
tyre = material('Mud', '353639', 0, .715)
gold = material('Bronze', 'ca833b', .72)
rubber = material('Sidewall', '1c1e21', 0, .605)
stamp_ink = material('Moulded type', '787a7b' if racers else '585a5d', 0, .63)
steel = material('Ground steel','9c9fa1',.78,.36)
dark = material('Recess', '080a0d', .08, .55)
alloy = material('Forged', '555f65', .78, .28)
amber = material('Amber', 'ff820b', .2, .26, .45)
axis = Vector((0,0,1))
def xyz(p):
    return (p[0], -p[2], p[1])

# Build batches directly. Bevel the edges before joining so even tiny fittings
# get the correct highlight width, independent of adjacent larger panels.
def piece(mat, verts, faces, bevel=0):
    if mat not in palette:
        palette.append(mat)
    vs = [bm.verts.new(xyz(v)) for v in verts]
    for indices in faces:
        face = bm.faces.new([vs[i] for i in indices])
        face.material_index = palette.index(mat)
    if bevel:
        edges = set(e for v in vs for e in v.link_edges)
        bmesh.ops.bevel(bm, geom=list(edges)+vs, offset=bevel, segments=1 if bevel<(.016 if racers else .009) else 2, affect='EDGES', clamp_overlap=True,
                        material=palette.index(mat))

    return vs

round_edges = set()

def rings(mat, loops, bevel=0, round_section=False):
    n = len(loops[0])
    end = n * (len(loops)-1)
    faces = [list(reversed(range(n))), list(range(end,end+n))]
    for k in range(0, end, n):
        for i in range(n):
            a,b = k+i,k+(i+1)%n
            faces.append((a,b,b+n,a+n))
    verts = piece(mat, sum(loops, []), faces, bevel)
    if round_section:
        # Split normals at the caps, share them around the circumference.
        for i in range(end):
            round_edges.add(bm.edges.get((verts[i],verts[i+n])))

def box(mat, p, size, bevel=0, angle=0, rot='X'):
    m = Matrix.Rotation(angle, 3, rot)
    rings(mat, [[Vector(p) + m @ Vector((x*size[0]/2,y*size[1]/2,z*size[2]/2))
        for x,y in [(-1,-1),(1,-1),(1,1),(-1,1)]] for z in [-1,1]], bevel)

def tube(mat, a, b, r, n=10):
    m = axis.rotation_difference(Vector(b)-Vector(a))
    rings(mat, [[Vector(p)+m @ Vector((r*cos(i*2*pi/n), r*sin(i*2*pi/n),0)) for i in range(n)] for p in [a,b]],round_section=True)

def belt(mat, levels, bevel=.02):
    # Tapered, chamfered body sections, from sill to roof.
    rings(mat, [[(x,y,z) for x,z in [(-w+.11,f),(-w,f+.11),(-w,b-.11),(-w+.11,b),
        (w-.11,b),(w,b-.11),(w,f+.11),(w-.11,f)]] for y,w,f,b in levels], bevel)

def finish(name):
    mesh = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    for f in bm.faces:
        f.smooth = True
    bm.normal_update()
    for edge in bm.edges:
        edge.smooth = edge in round_edges or edge.calc_face_angle(3.14) < (.67 if racers else .56)
    round_edges.clear()
    bm.to_mesh(mesh)
    for m in palette:
        mesh.materials.append(m)
    bm.free()
    mesh.update()
    if name.endswith((' coachwork',' wheel')):
        bake_cavities(mesh, .18 if name.endswith(' coachwork') else .083, 8 if draft else 16)
    return mesh

def link(mesh, name, p=(0,0,0)):
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    obj.location = xyz(p)
    return obj

def rail(mat, path, radius, n=8):
    if len(path)>2:
        # Continuous seals and light guides share rings at bends.
        points = [Vector(p) for p in path]
        loops = []
        u = Vector((1,0,0))
        for i,p in enumerate(points):
            tangent = (points[min(len(points)-1,i+1)]-points[max(0,i-1)]).normalized()
            if abs(tangent.dot(u))>.992:
                u = tangent.orthogonal().normalized()
            v = tangent.cross(u).normalized()
            u = v.cross(tangent)
            loops.append([p+radius*(u*cos(a)+v*sin(a)) for a in steps(0,2*pi,n)[:-1]])
        rings(mat,loops,round_section=True)
        return
    for a,b in zip(path,path[1:]):
        tube(mat,a,b,radius,n)

def slab(mat, path, direction, bevel=0):
    rings(mat, [path, [Vector(p)+Vector(direction) for p in path]], bevel)

def hoop(mat,x,ro,ri,depth,n=48):
    # Annular rings retain the recess between bead, spoke and brake disc.
    profile = [(x-depth/2,ri),(x-depth/2,ro),(x+depth/2,ro),(x+depth/2,ri)]
    lathe(mat,profile,n)

def lathe(mat, profile, n=48):
    m = len(profile)
    verts = [(x,rad*cos(i*2*pi/n),rad*sin(i*2*pi/n)) for i in range(n) for x,rad in profile]
    faces = []
    for i in range(n):
        for j in range(m):
            a,b = m*i,m*((i+1)%n)
            k = (j+1)%m
            faces.append((a+j,a+k,b+k,b+j))
    piece(mat,verts,faces)

def lettering(label,size,mat,project):
    text = bpy.data.curves.new('Model lettering','FONT')
    text.body,text.align_x,text.align_y,text.size = label,'CENTER','CENTER',size
    text.resolution_u = 3
    badge = link(text,'Lettering')
    mesh = bpy.data.meshes.new_from_object(badge.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    vertices = [project(v.co.x,v.co.y) for v in mesh.vertices]
    piece(mat,vertices,[list(f.vertices) for f in mesh.polygons])
    bpy.data.objects.remove(badge,do_unlink=True)
    bpy.data.meshes.remove(mesh)
    bpy.data.curves.remove(text)

def sidewall_script(s,contour,at,size,label):
    # Wrap the artwork on the actual mould profile. Interpolate the bulge
    # rather than floating the lettering on a plane outside the shoulder.
    def project(x,y):
        rad = at+y
        a = -s*x/at
        for (u,r0),(v,r1) in zip(contour,contour[1:]):
            if r0>=rad>=r1 and r0>r1:
                return (s*(mix(u,v,(r0-rad)/(r0-r1))+.0016),rad*cos(a),rad*sin(a))
        raise ValueError((key,rad))
    lettering(label,size,stamp_ink,project)

def lug(s,a,start,end,lo,hi,depth,count):
    # Tapered tread blocks with chamfered leading edges. The bias changes
    # across the crown so the grooves drain toward the outer shoulder.
    angular = (1.72 if monster else 2.04)/count
    loops = []
    for h,scale in [(-depth-.006,1),(-depth*.2,.95),(0,.82)]:
        row = []
        for u,v in [(0,-.61),(.16,-1),(.84,-1),(1,-.51),(1,.81),(.74,1),(.075,.94),(0,.42)]:
            q = .5+(u-.5)*scale
            x = mix(start,end,q)
            theta = a+mix(lo,hi,q)+v*angular*scale
            rad = r+h-max(0,x-.69)*depth*2.55
            row.append((x*tw*s,rad*cos(theta),rad*sin(theta)))
        loops.append(row)
    # Split the curved crown down its length to avoid a twisted n-gon.
    pts = sum(loops,[])
    faces = [(k+j,k+(j+1)%8,k+(j+1)%8+8,k+j+8) for k in [0,8] for j in range(8)]
    faces += [(16,17,22,23),(17,18,21,22),(18,19,20,21)]
    piece(tyre,pts,faces)

def face_ring(mat,x,inner,outer,n=48):
    # The front face uses one annulus instead of a hidden second hoop.
    patch(mat,[[(x,u*cos(a),u*sin(a)) for u in (inner,outer)] for a in steps(0,2*pi,n)])

def rotor(radius,valve_angle):
    # Two-piece ventilated disc. Keep the bell and friction surface at
    # different depths. The inboard wheel face only needs the dark barrel.
    x = tw
    lathe(black,[(-.91*x,.971*radius),(.925*x,.976*radius),(.92*x,.922*radius),
                 (-.884*x,.922*radius)],40)
    tube(dark,(-.31*x,0,0),(.291*x,0,0),radius*.933,36)
    tube(alloy,(.27*x,0,0),(.519*x,0,0),.476*radius,32)
    lathe(steel,[(x*.335,radius*.439),(x*.335,radius*.822),(x*.452,radius*.822),
                 (x*.47,radius*.802),(x*.47,radius*.452)],48)
    for mat,lo,hi in [(alloy,.456,.501),(nickel,.516,.526),(alloy,.79,.802)]:
        face_ring(mat,.477*x,lo*radius,hi*radius)
    # Three staggered holes per sector, flush with the swept face.
    for i in range(12):
        for j in range(3):
            a = i*pi/6+.075*j
            u = radius*(.576+.084*j)
            piece(dark,[(x*.48,u*cos(a)+radius*.018*cos(t),u*sin(a)+radius*.018*sin(t))
                        for t in steps(0,2*pi,6)[:-1]], [tuple(range(6))])
    # Valve and threaded cap sit just inside the rolled bead.
    def valve(depth,u):
        return (x*depth,-radius*u*cos(valve_angle),-radius*u*sin(valve_angle))
    tube(black,valve(.81,.93),valve(.985,.877),.005,7)
    tube(alloy,valve(.98,.878),valve(1.016,.866),.0057,7)

def shoulder_cuts(contour,n):
    # The cut follows the tyre all the way around the shoulder. Use the
    # same angular sections as the carcass so it stays flush with the tread.
    for side in (-1,1):
        for j in range(n):
            rows = []
            for k,(x,rad) in enumerate(contour):
                if k==0 and j%2:
                    continue
                def edge(t):
                    a = (j+.062+.475*k/(len(contour)-1)+t*(.105 if j%2 else .166))*2*pi/n
                    rr = min(r,rad*cos(pi/n)/cos(a%(2*pi/n)-pi/n)+.00085)
                    return (side*x,rr*cos(a),rr*sin(a))
                rows.append([edge(0),edge(1)])
            patch(dark,rows)

def centre(radius,bolts,finish):
    x = tw
    tube(finish,(.471*x,0,0),(.967*x,0,0),radius*.324,28)
    tube(black,(.961*x,0,0),(1.011*x,0,0),radius*.172,24)
    face_ring(nickel,1.013*x,radius*.139,radius*.161,24)
    if not audi:
        tube(finish,(1.01*x,0,0),(1.022*x,0,0),radius*.085,6)
    for j in range(bolts):
        a = (j+.5)*2*pi/bolts
        y,z = radius*.246*cos(a),radius*.246*sin(a)
        tube(dark,(x*.962,y,z),(x*.982,y,z),radius*.063,9)
        tube(chrome,(x*.98,y,z),(x*1.012,y,z),radius*.04,6)

def fixed_caliper():
    # A cast bridge straddles both faces of the rotor. The two piston
    # bulges taper into the ears, leaving clearance under the spokes.
    color = dict(su7='ffb712',a6l='89929a',model3='b2bac1',mega='737b86',
                 defender='696e72',landcruiser='8d9397',wrangler='636669',bronco='5d636b',jimny='777f81',
                 g6='ee7923',kite='eeb730',laurel='934126',titan='ffad16',
                 bison='ff8716',oryx='e35417',ibex='ff9c20').get(key,'de2616')
    clamp = material('Ceramic caliper',color,.34,.254)
    profile = []
    for a,lo,hi,depth in [(-.553,.672,.798,.177),(-.477,.584,.864,.235),
            (-.318,.547,.89,.274),(-.186,.568,.89,.27),(-.105,.614,.874,.241),
            (.105,.614,.874,.241),(.186,.568,.89,.27),(.318,.547,.89,.274),
            (.477,.584,.864,.235),(.553,.672,.798,.177)]:
        profile.append([(tw*f,rim*u*sin(a),rim*u*cos(a)) for f,u in
            [(-.137,lo),(-.137,hi), (depth-.044,hi),(depth,hi-.036),
             (depth,lo+.031),(depth-.04,lo),(.122,lo),(.122,.832),(-.049,.832),(-.049,lo)]])
    rings(clamp,profile)
    for side in [-1,1]:
        y,z = .195*rim*side,.683*rim
        tube(clamp,(tw*.252,y,z),(tw*.29,y,z),rim*.113,16)
        tube(dark,(tw*.286,y,z),(tw*.298,y,z),rim*.036,10)
        tube(nickel,(tw*.294,y,z),(tw*.309,y,z),rim*.021,6)
        tube(nickel,(tw*.205,side*rim*.302,rim*.635),(tw*.255,side*rim*.302,rim*.635),rim*.023,6)
    # Inspection window and pad retaining spring.
    patch(dark,[[(tw*.245,u*rim,v*rim) for u in [-.061,.061]] for v in [.644,.807]])
    for y in [-.039,.039]:
        tube(nickel,(.25*tw,y*rim,.636*rim),(.25*tw,y*rim,.82*rim),.006*rim,5)

def wheel():
    global rim
    production = key in blender_4x4_wheels.styles
    if production:
        # Nominal bead diameter in inches, independent of the tyre's outer radius.
        rim = blender_4x4_wheels.inches[key]*.0254/2
    else:
        rim = r * dict(scorpion=.396,raptor=.422,gecko=.47,behemoth=.443,cobra=.414,wildcat=.472,ibex=.506, atlas=.50, lynx=.47, fennec=.468, mantis=.423, viper=.524, bison=.465, titan=.386, strata=.631, oryx=.557, aero=.654, ridge=.534)[key]
    depth = .063 if monster else .041 if crawler else .036 if key=='mantis' else .016 if sport else .026
    if production:
        depth = dict(g63=.012,landcruiser=.015,defender=.019,jimny=.017,bronco=.025,wrangler=.027)[key]
    # Radiused tread shoulders, bulging sidewall and rolled bead.
    contour = [(0,r-depth),(.66*tw,r-depth),(.83*tw,r-depth-.016),
               (.95*tw,r*.853),(tw,r*.755),(.985*tw,rim+.05),(.9*tw,rim),(.69*tw,rim-.012)]
    if production:
        sidewall = r-rim
        contour = [(0,r-depth),(.69*tw,r-depth),(.844*tw,r-depth-.012),
                   (.951*tw,rim+sidewall*.672),(tw,rim+sidewall*.392),
                   (.984*tw,rim+sidewall*.213),(.91*tw,rim),(.73*tw,rim-.012)]
    lathe(rubber,contour+[(-x,y) for x,y in reversed(contour[1:])]+[(0,rim-.012)],56)
    count = 23 if monster else 28 if crawler or key=='mantis' else 44 if sport or key=='viper' else 36
    if production:
        count = 48 if key in ('landcruiser','g63') else 38 if key in ('jimny','defender') else 32
    # The chevrons wrap around the circumference; the highest point is the
    # exact rolling radius, even on the metre-wide flotation tyre.
    for s in [-1,1]:
        for i in range(count):
            a = (i+(.5 if s>0 else 0))*2*pi/count
            if monster:
                lugs = [(.008,.491,0,.12),(.48,.949,.12,.211)]
            elif sport:
                lugs = [(.022,.495,0,.024),(.55,.935,.019,-.012)]
            else:
                lugs = [(.015,.434,.003,.039),(.466,.927,.044,.016 if i%2 else -.003)]
            for start,end,lo,hi in lugs:
                lug(s,a,start,end,lo,hi,depth,count)
        if production:
            for fraction,axial in [(.236,.989),(.405,1),(.63,.961)]:
                outer = rim+sidewall*fraction
                hoop(rubber,s*tw*axial,outer,outer-.0028,.0038)
        for factor in ([] if production else [.746,.781,.827]):
            hoop(tyre,s*tw*(1 if factor<.78 else .982 if factor<.8 else .965),
                 factor*r,factor*r-.004,.006)
        x = s*tw
        if monster:
            for i in range(23):
                a = (i+(.5 if s>0 else 0))*2*pi/23+.193
                # Buttresses on the shoulder, including a recessed sidewall ring.
                box(tyre,(s*tw*.976,.688*cos(a),.688*sin(a)),(.047,.139,.073),.012,a)
            for k in [.48,.51,.71]:
                hoop(tyre,x*(.959 if k<.6 else .998),r*k,r*k-.013,.025)
        if s<0:
            continue
        stamp = 'DUSTLINE  M/T' if monster else 'DUSTLINE  A/T' if not sport else 'DUSTLINE  H/T'
        # Low-profile H/T tyres have a narrow strip between the raised
        # rim flange and the innermost mould line.
        if production:
            sidewall_script(s,contour,rim+.514*sidewall,.148*sidewall,stamp)
        elif key in ('aero','strata'):
            sidewall_script(s,contour,(rim*1.06+r*.736)*.5,.044*r,stamp)
        else:
            sidewall_script(s,contour,(rim+r*.75)*.5,.098*r if not sport else .062*r,stamp)
        rotor(rim,.365)
        if key in blender_4x4_wheels.styles:
            blender_4x4_wheels.build(rim,tw)
            continue
        centre(rim,8 if monster else 6,alloy)
        bead = (paint if monster or key in ('viper','raptor','cobra','scorpion') else
                nickel if key in touring or key=='mantis' else
                gold if not sport else silver)
        lathe(bead,[(.85*x,rim*1.026),(.94*x,rim*1.06),(.981*x,rim*1.031),
                    (.981*x,rim*.953),(.949*x,rim*.927),(.85*x,rim*.927)],56)
        if key in touring:
            # Deep, machined two-piece wheel. Paired Y spokes curve from the
            # hub to the bead. The brake rotor is visible through the split.
            hoop(black,.968*x,rim*1.028,rim*.945,.019)
            hoop(nickel,.954*x,rim*.954,rim*.93,.016)
            total = dict(oryx=5,aero=9,ridge=6)[key]
            for i in range(total):
                a = 2*pi*i/total
                def point(t,da,dep):
                    return (dep*x,rim*t*cos(a+da),rim*t*sin(a+da))
                for k in [-1,1]:
                    profile = []
                    for u,da,dt,f in [(.245,.065,.152,.823),(.451,.085,.107,.938),
                                      (.766,.17,.065,1.002),(.947,.203,.061,.953)]:
                        if key=='aero':
                            da *= .686
                            dt *= .72
                        profile.append([point(u,da*k+i*dt,f+j) for i,j in
                                        [(-1,-.128),(-1,-.024),(-.82,0),(.82,0),(1,-.024),(1,-.128)]])
                    rings(nickel if key=='aero' else gold if key=='oryx' else alloy,profile)
            continue
        spokes = (10 if sport or key=='viper' else
                  8 if monster or key in ('fennec','raptor','behemoth','wildcat') else
                  5 if key in ('mantis','jimny','defender') else 6)
        for i in range(spokes):
            a = 2*pi*i/spokes
            def spoke(rad,angle,h):
                return (x*h,rim*rad*cos(a+angle),rim*rad*sin(a+angle))
            profile = []
            for u,bias,width,h in [(.256,0,.292,.887),(.448,.02,.183,.921),
                                   (.841,.068,.113,.975),(.965,.091,.127,.939)]:
                profile.append([spoke(u,bias+t*width,h+d) for t,d in
                         [(-1,-.142),(-1,-.028),(-.77,0),(.77,0),(1,-.028),(1,-.142)]])
            rings(silver if sport else alloy,profile)
            patch(black,[[spoke(u,bias+t*width,h+.005) for t in [-1,1]]
                  for u,bias,width,h in [(.448,.02,.053,.921),(.841,.068,.032,.975)]])
        for i in range(16):
            a = i*pi/8
            y,z = rim*cos(a),rim*sin(a)
            tube(black,(.976*x,y,z),(1.003*x,y,z),.008 if not monster else .014,6)

def frame():
    for s in [-1,1]:
        x = s*.405
        box(black,(x,.055-lift*.42,(tail-nose)/2),(.129,.18,tail+nose-.35),.022)
        if 'sideExhaust' in spec:
            blender_wagons.side_pipes(s, spec['sideExhaust'])
        else:
            # Rolled stainless lip with an open bore behind it.
            for mat,profile in [(black,[(-.35,.054),(.077,.055)]),
                                (nickel,[(.077,.055),(.1,.058),(.109,.054),(.108,.047)]),
                                (dark,[(.108,.047),(.022,.046)])]:
                patch(mat,[[(s*.38+rad*cos(t),.02+rad*sin(t),tail+z)
                            for t in steps(0,2*pi,24)] for z,rad in profile])
            tube(dark,(s*.38,.02,tail+.018),(s*.38,.02,tail+.024),.046,20)
        for d in axles:
            z = base*d
            # Shock upper eye and triangulated tower tied to the vehicle frame.
            for dz in [-.35,.35]:
                tube(alloy,(x,.07-lift*.42,z+dz),(s*mount,tower,z),.041)
            tube(black,(s*mount,tower,z-.08),(s*mount,tower,z+.08),.066)
        if monster:
            for y in [-.44,-.075]:
                rail(black,[(x,y,-1.85),(s*.7,y,-.97),(s*.7,y,1.1),(x,y,1.9)],.068)
            for i in range(6):
                tube(paint,(s*.68,-.42+i%2*.43,-1.18+i*.40),
                     (s*.68,.01-i%2*.43,-.78+i*.40),.044)
            for z in [-1.85,-.97,0,1.1,1.9]:
                tube(black,(-.69,-.41,z),(.69,-.41,z),.054)
                tube(alloy,(s*.68,-.41,z),(s*.82,.12,z),.047)
            for i in range(4):
                rail(silver,[(s*.36,-.09,.37+.14*i),(s*.63,-.29,.44+.14*i),(s*.86,-.19,.55+.14*i)],.053)
    box(black,(0,.11-lift*.42,0),(.89,.21,base*1.59),.045)

def splash_shield(s,x,bottom,edge):
    # Inner tub below the curved return. Roll in at the bottom, well
    # inboard of the tyre swept volume, including full steering lock.
    rows=[]
    for _,height,z in edge:
        rows.append([(s*(x-.037),bottom,z),(s*x,height,z)])
    patch(dark,rows)


def archway(s, z0, width, belt_y):
    # A rolled return inside the wheel well and a continuous curved flare.
    clear = .705 if monster else r + spec['bump'] + .04
    rz = .85 if monster else r + .126
    floor = .103 if monster else .105
    outer = width+.06 if monster else track+tw+.015
    outer = max(outer,width+.048)
    trim = .044 if sport else .07
    path = [(-rz,floor)] + [(rz*sin(a*pi/32),clear-.46*(1-cos(a*pi/32)))
                             for a in range(-16,17)] + [(rz,floor)]
    # The body skin follows each arch and merges into the shoulder line.
    sections, edges = [],[]
    for dz,y in path:
        u = (y-floor)/(clear-floor)
        crown = max(belt_y-.045, clear+.103) - .022*(dz/rz)**2
        extension = .045*dz/rz
        # On the short monster-truck bed the return must end inside the gate.
        return_depth = .15*ease((dz/rz-.64)/.36) if monster and z0>0 else 0
        def p(x,h,offset=0):
            return (s*x,h,z0+dz+extension*offset-return_depth)
        sections.append([p(width-.18,y),p(outer-.027,y),p(outer-.002,y+.035*u,.42),
                         p(outer-.008,y+.056*u,.69),
                         p(mix(outer,width,.36),mix(y+.056*u,crown,.654),.7),
                         p(width+.01,crown-.034,.7),p(width-.019,crown-.008,.72),
                         p(width-.065,crown+.002,.72),p(width-.145,crown+.005,.72),
                         p(width-.34,crown-.004,.72),p(width-.34,y)])
        edges.append([p(width-.204,y-.01),p(outer,y-.01),p(outer+.009,y+.027*u,.5),
                      p(outer+.003,y+trim*u,1),p(outer-.038,y+trim*u,1),p(width-.204,y+.018)])
    splash_shield(s,.454,.019,[row[0] for row in sections])
    rings(paint,sections)
    rings(paint if truck else black,edges)
    if classic:
        for dz,y in path[3:-3:5]:
            tube(alloy,(s*outer,y+.018,z0+dz),(s*(outer+.016),y+.018,z0+dz),.012,6)

def shell(w,h):
    # Centre tub, sill and pressed shoulder. Narrow fore/aft rails leave
    # the tyre envelopes open all the way to the suspension hard stops.
    cut = .85 if monster else r+.126
    low,high = -base+cut-.005, base-cut+.005
    box(black,(0,.21,0),(1.14,.31,tail+nose-.23),.047)
    # Pressed sill, concave door skin and rounded shoulder. Carry the leading
    # shut line into the front arch without disturbing its bounding cylinder.
    def panel(y):
        t = y/h
        return w-.067*ease((.29-t)/.25)-.021*exp(-((t-.46)/.205)**2) + .015*exp(-((t-.768)/.047)**2)-.061*ease((t-.875)/.125)
    mid,span = (high+low)*.5,(high-low)*.5
    rings(paint,[[(s*x,y,z) for s in [-1,1] for x,z in
                  [(panel(y)-.112,mid-s*(span-.003)),(panel(y)-.048,mid-s*(span-.014)),
                   (panel(y)-.009,mid-s*(span-.049)),(panel(y),mid-s*(span-.111)),
                   (panel(y),mid+s*(span-.111)),(panel(y)-.009,mid+s*(span-.049)),
                   (panel(y)-.048,mid+s*(span-.014)),(panel(y)-.112,mid+s*(span-.003))]]
                 for y in [.047,.068,.101,.16,.226,.322,.48*h,.55*h,.651*h,.71*h,.754*h,.781*h,.828*h,.875*h,.92*h,.968*h,h]])
    for z0 in [-base,base]:
        for s in [-1,1]:
            archway(s,z0,w,h)
        # join the overhangs to the arch ends
        if z0<0:
            a,b = -nose+(.094 if truck or sport else 0),-base-cut+.04
        else:
            a,b = base+cut-(.176 if monster else .04),tail-.113
        box(paint,(0,h*.585,(a+b)*.5),(w*1.94,h*.77,b-a),.035)
    for s in [-1,1]:
        x = w*s
        rail(black,[(x,.112,low),(x,.088,low+.1),(x,.088,high-.1),(x,.112,high)],.051)
        if not monster:
            box(alloy,(x,.05,0),(.153,.048,high-low-.1),.015)
        if not monster:
            # Recessed chequering on the running board and two mounting stays.
            for index in range(15):
                z = mix(low+.14,high-.14,index/14)
                box(black,(x,.077,z),(.141,.009,.024),.002)
            for z in [low+.174, high-.174]:
                tube(black,(s*(w-.232),.145,z),(x,.031,z),.025,8)
        if truck:
            # Number boards on both doors with a stencilled 17.
            p = s*(w+.023)
            box(white,(p,.472,-.274),(.013,.449,.493),.005)
            for dx,y,width,height in [(-.107,0,.063,.347),(.062,.144,.189,.059),(.125,.002,.06,.306)]:
                box(black,(p+s*.011,.472+y,-.274-s*dx),(.012,height,width),.004, -.205*s if height==.306 else 0)
        if monster:
            # Narrow tapered race flashes match the colour of the front intake.
            for y,mat in [(.123,black),(.196,gold),(.276,white)]:
                slab(mat,[(x+s*.009,y,low+.055),(x+s*.009,y+.106,low+.055),
                          (x+s*.009,y+.15,.056),(x+s*.009,y+.233,-.075),
                          (x+s*.009,y+.292,high-.023),(x+s*.009,y+.139,.174),
                          (x+s*.009,y+.081,.278)],(s*.009,0,0))
        elif truck:
            # A pair of sweeps over the flank, with a thin keyline.
            for y,thick,mat in [(.187,.165,black),(.372,.041,white),(.437,.027,gold)]:
                slab(mat,[(x+s*.006,y,low+.026),(x+s*.006,y+thick,low+.026),
                          (x+s*.006,y+thick+.201,high-.031),(x+s*.006,y+.201,high-.031)],(s*.007,0,0))
    # Low leading edge, centre crown, twin inset bonnet shut lines.
    f = front
    levels = [(-nose,.872,.85),(-nose+.087,.965,.945),(-nose+.244,.994,.972),
              (f-.143,1,1),(f+.073,1,1.005)]
    loops = []
    from blender_racers import fairing
    levels = fairing(levels, cuts=4)
    for z,scale,slope in levels:
        a,b = w*scale,h*slope
        # The rolled bonnet return ends above the fully compressed tyre.
        floor = r+spec['bump']+.018-lift
        inner = min(.23,max(.093,b-floor)) if abs(z+base)<r+.076 else .23
        loops.append([(x,b+y,z) for x,y in [(-a+.08,-inner),(-a,-inner*.8),(-a,-.065),
           (-a+.044,-.033),(-a+.174,-.012),(-a*.719,-.003),(-a*.559,.019),(-a*.426,.022),
           (0,.031),(a*.426,.022),(a*.559,.019),(a*.719,-.003),
           (a-.174,-.012),(a-.044,-.033),(a,-.065),(a,-inner*.8),(a-.08,-inner)]])
    rings(paint,loops)
    for s in [-1,1]:
        rail(black,[(s*(w*scale-.18),h*slope-.008,z) for z,scale,slope in levels],.004,5)
        # Each hood lock follows the rolled edge, with a recessed heel,
        # a steel keeper and two bolt heads.
        z,scale,slope = levels[6]
        x,y = s*(w*scale-.205),h*slope-.005
        box(black,(x,y,z),(.056,.018,.114),.006)
        box(nickel,(x,y+.013,z),(.029,.012,.064),.003)
        for d in [-1,1]:
            tube(alloy,(x,y+.008,z+d*.042),(x,y+.014,z+d*.042),.007,6)
        if not classic:
            x = s*w*.535
            box(black,(x,h+.017,-base+.065),(.2,.023,.48),.009,-.021)
            for i in range(6):
                box(alloy,(x,h+.035,-base-.1+.067*i),(.178,.014,.025),.005,-.18)
    if truck or monster:
        belt(black,[(h-.01,.395,-base-.52,-base+.37),(h+.089,.339,-base-.435,-base+.25)],.014)
        box(dark,(0,h+.048,-base-.454),(.47,.061,.029),.009)
        if monster:
            box(alloy,(0,h+.114,-base-.123),(.52,.147,.482),.027)
            box(silver,(0,h+.246,-base-.144),(.707,.162,.448),.055)
            for i in [-1,0,1]:
                x = i*.202
                tube(alloy,(x,h+.248,-base-.266),(x,h+.248,-base-.409),.091,20)
                tube(dark,(x,h+.248,-base-.405),(x,h+.248,-base-.416),.073,20)
                box(gold,(x,h+.248,-base-.417),(.137,.014,.009))
            for s in [-1,1]:
                box(black,(s*.509,h+.028,-base-.016),(.133,.039,.814),.012)

def cabin(w,h,roof,top,back,roof_back):
    # The window perimeter is cut into the pillared greenhouse. Both ends of
    # the cabin taper independently so the pickup has a nearly vertical rear.
    a,b = w-.065,w-(.151 if classic else .228)
    # Hollow cabin, separate pillars and tinted glazing. Keep the dashboard
    # below the window line and the head restraints clear of the roof.
    belt(paint,[(h-.13,a,front,back),(h+.051,a,front,back)],.012)
    box(black,(0,h+.045,(front+back)/2),(a*1.83,.043,back-front-.042),.014)
    box(black,(0,h+.107,front+.214),(a*1.78,.137,.328),.052)
    for s in [-1,1]:
        for z in ([.205,1.107] if wagon or sport else [.267]):
            box(black,(s*.382,h+.121,z),(.481,.254,.193),.055,-.191)
            box(black,(s*.382,h+.306,z+.053),(.283,.185,.131),.042,-.191)
            for u in [-1,1]:
                tube(alloy,(s*.382+.08*u,h+.167,z),(s*.382+.08*u,h+.297,z+.049),.012)
        for z,t in [(front,top),(back,roof_back)]:
            sign = 1 if z==front else -1
            rings(paint,[[(s*x,y,k+sign*v) for x,v in [(c-.185,0),(c-.067,0),(c,.065),
                            (c,.145),(c-.052,.145),(c-.171,.051)]]
                         for y,c,k in [(h,a,z),(roof,b,t)]],.009)
    # The driver's articulated steering column and rim are supplied at runtime.
    box(black,(0,roof-.106,top+.038),(.223,.076,.052),.022)
    def at(t,v):
        return t[0]*(1-v)+t[1]*v
    A,B = (front,top),(back,roof_back)
    if wagon:
        windows = [(.39,.295), (1.41,1.345)]
    elif sport:
        windows = [(.405,.309),(1.39,1.21)]
    elif truck:
        windows = [(.487,.37)]
    elif monster:
        windows = [(.54,.45)]
    else:
        windows = [(.586,.556)]
    for s in [-1,1]:
        def sidepoint(z,v,bias=0):
            return (s*(at((a,b),v)+bias),h+v*(roof-h),z)
        def window_polygon(start,end,gap,off):
            path = []
            for v,edge,sign,dz in [(.075,start,1,.044),(.132,start,1,.005),(.835,start,1,.005),
                                    (.915,start,1,.052),(.915,end,-1,.046),(.846,end,-1,0),
                                    (.151,end,-1,0),(.075,end,-1,.048)]:
                path.append(sidepoint(at(edge,v)+sign*(gap+dz),v,off))
            return path
        for column in windows:
            rings(paint,[[sidepoint(at(column,v)+k,v,bias) for k,bias in
                          [(-.059,-.062),(-.059,.003),(.059,.003),(.059,-.062)]] for v in [0,1]],.006)
        rail(black,[sidepoint(at(A,.06)+.083,.06),sidepoint(at(B,.06)-.108,.06)],.022)
        for start,end in zip([A]+windows,windows+[B]):
            gap = .046 if start!=A else .136
            last = end == B
            zs = (start[0]+gap,start[1]+gap)
            ze = (end[0]-(.145 if last else .044),end[1]-(.145 if last else .044))
            outline = window_polygon(zs,ze,0,.005)
            rail(black,outline+[outline[0]],.021)
            # A single outward facing skin prevents double tinted edges.
            pane = window_polygon(zs,ze,0,.003)
            mid = sum((Vector(p) for p in pane),Vector((0,0,0)))/len(pane)
            mid.x += s*.016
            piece(window,pane+[mid],[(j,(j+1)%8,8) if s>0 else (8,(j+1)%8,j) for j in range(8)])
        # Door shuts, pull handles, mirror housing and reflective inset.
        ends = [windows[0][0]]
        if wagon or sport:
            ends.append(windows[1][0])
        for z in [front+.13]+ends:
            limit = base-(.85 if monster else r+.126)-.031
            z1 = min(max(z,-limit),limit)
            rail(dark,[sidepoint(z,0,.012),(s*w,h-.092,z),(s*(w+.006),.41,z1),
                 (s*(w-.018),.137,z1-.015)],.008,5)
        for z in ends:
            x = s*(w+.013)
            box(dark,(x,h-.112,z-.143),(.03,.062,.205),.014)
            box(alloy if not classic else black,(x+s*.024,h-.103,z-.143),(.042,.031,.176),.009)
            if classic:
                for y in [.253,.51]:
                    box(black,(x,y,z-1.145),(.04,.055,.103),.007)
        mx = s*(w+.13)
        mz = front+(.357 if not classic else .226)
        tube(black,(s*a,h+.03,mz-.03),(mx,h+.115,mz),.028)
        oval(black,(mx,h+.167,mz),(.129,.082,.097),16)
        oval(paint,(mx,h+.195,mz-.008),(.126,.061,.088),16)
        oval(nickel,(mx,h+.164,mz+.071),(.105,.057,.027),16)
        rail(amber,[(mx+s*.123*sin(t),h+.16,mz-.096*cos(t)) for t in steps(-.48,1.23,9)],.004,5)
    for d,edge in [(-1,A),(1,B)]:
        for mat,edge_inset,v0,v1,offset in [(window,.128,.039,.979,.01)]:
            # Convex glazing gives a continuous, moving studio reflection.
            profiles = []
            for i in range(-10,11):
                u = i/10
                def screen(v, off):
                    return (u*(at((a,b),v)-edge_inset),h+v*(roof-h),
                            at(edge,v)+d*(off+.042*(1-u*u)))
                profiles.append([screen(v0,offset),screen(v1,offset),screen(v1,offset-.015),screen(v0,offset-.015)])
            rings(mat,profiles)
            for j in [0,1]:
                rail(black,[p[j] for p in profiles],.019)
            for i in [0,-1]:
                tube(black,profiles[i][0],profiles[i][1],.022)
    for x in [-.314,.32]:
        rail(black,[(x+.21,h+.043,at(A,.075)-.066),(x+.07,h+.085,at(A,.139)-.076),
              (x-.235,h+.075,at(A,.119)-.076)],.01,6)
    belt(black,[(roof-.025,b+.026,top-.027,roof_back+.04),(roof+.014,b+.031,top-.059,roof_back+.071)],.01)
    # Roll the front and rear header around a shallow doubly curved roof.
    cap = white if classic else black if sport else paint
    rings(cap,[[(u*(b+.036-inset),roof+.091-drop-.028*u*u-.027*u**12,z)
                for u in steps(-1,1,24)]+[(b+.03-inset,roof+.004,z),(-b-.03+inset,roof+.004,z)]
               for z,inset,drop in [(top-.067,.069,.032),(top-.041,.024,.018),
                   (top+.006,.005,.009),(top+.117,0,.004),((top+roof_back)*.5,0,0),
                   (roof_back-.107,0,.004),(roof_back,.005,.009),
                   (roof_back+.053,.031,.023),(roof_back+.08,.068,.033)]])
    if not wagon and classic:
        for s in [-1,1]:
            tube(black,(s*.684,roof+.042,top+.046),(s*.684,roof+.117,top+.046),.028)
        box(black,(0,roof+.11,top+.046),(1.406,.059,.089),.018)
        for i in range(-2,3):
            for mat,rad,z in [(black,.086,-.041),(silver,.074,-.05),(lamp,.062,-.06)]:
                tube(mat,(i*.238,roof+.191,top+.05),(i*.238,roof+.191,top+z),rad,20)
    if wagon or sport:
        for s in [-1,1]:
            x=s*(b-.08)
            rail(alloy,[(x,roof+.05,top+.11),(x,roof+.124,top+.26),
                        (x,roof+.124,roof_back-.26),(x,roof+.05,roof_back-.1)],.027)
    if wagon:
        for z in [.042,.55,1.1,1.63,2]:
            box(black,(0,roof+.175,z),(1.536,.053,.059),.012)
        for s in [-1,1]:
            for y in [.19,.34]:
                tube(black,(s*.737,roof+y,-.1),(s*.737,roof+y,2.006),.023)
            for z in [0,.555,1.13,1.92]:
                tube(black,(s*.737,roof+.19,z),(s*.737,roof+.34,z),.017)
        # Canvas tent bag, tie-downs, sand ladders and snorkel.
        box(material('Khaki','a68f63',0,.78),(0,roof+.34,1.23),(1.39,.277,1.449),.093)
        for z in [.816,1.69]:
            box(black,(0,roof+.478,z),(1.286,.012,.061))
            for s in [-1,1]:
                box(black,(s*.694,roof+.32,z),(.016,.229,.061))
        for i in range(3):
            box(gold,(0,roof+.235+i*.045,.218),(1.34,.039,.242),.012)
        rail(black,[(w-.034,h-.19,front-.332),(w+.021,h-.014,front-.227),
                    (b+.068,roof+.109,top-.126),(b+.068,roof+.154,top-.212)],.057,12)
        box(black,(b+.068,roof+.17,top-.247),(.174,.172,.236),.037)
    if truck or wagon:
        box(black,(0,roof+.103,top+.019),(1.384,.085,.125),.018)
        for i in range(-10,11):
            box(lamp,(.063*i,roof+.106,top-.045),(.053,.049,.019))
    if sport:
        box(black,(0,roof+.026,roof_back+.12),(1.562,.069,.283),.032)

def round_optic(x,y,z,rad):
    # Chrome reflector, smoked convex projector and a transverse cut-off.
    for m,scale,offset in [(alloy,1,.002),(glass,.88,.006),(black,.58,.01),(led,.43,.013)]:
        tube(m,(x,y,z-.001),(x,y,z-offset),rad*scale,24)
    rail(nickel,[(x+rad*.795*cos(t),y+rad*.795*sin(t),z-.009)
                   for t in steps(.12,pi-.12,12)],.0025,5)
    box(silver,(x,y-rad*.31,z-.015),(rad*1.42,.005,.003),.001)

def face(w,h):
    f = -nose
    # Sculpted valance, tapered at each side for approach clearance.
    belt(black,[(.073,w-.289,f-.035,f+.28),(.175,w-.045,f-.11,f+.213),
               (.33,w+.008,f-.085,f+.163)],.029)
    box(alloy if sport else silver,(0,.122,f-.058),(1.015,.18,.072),.015,-.416)
    for i in range(-3,4):
        box(dark,(i*.112,.146,f-.116),(.056,.047,.018),.006)
    for s in [-1,1]:
        box(amber if truck else red,(s*.546,.192,f-.107),(.101,.071,.083),.018)
    if monster:
        box(paint,(0,.53,f+.044),(w*1.945,.42,.172),.04)
        box(silver,(0,.535,f-.055),(1.983,.336,.094),.042)
        box(black,(0,.536,f-.092),(1.926,.271,.078),.023)
        for i in range(-2,3):
            box(alloy,(0,.535+i*.047,f-.135),(1.027,.021,.021))
        for s in [-1,1]:
            for u in (.629,.843):
                for rad,off,mat in [(.109,.139,silver),(.091,.149,dark),(.078,.156,lamp),(.052,.162,glass)]:
                    tube(mat,(s*u,.533,f-.092),(s*u,.533,f-off),rad,24)
                round_optic(s*u,.533,f-.162,.054)
            box(amber,(s*.813,.374,f-.093),(.174,.057,.046),.011)
        box(silver,(0,.268,f-.093),(2.07,.113,.11),.027)
    elif classic:
        box(paint,(0,.503,f),(1.795,.498,.132),.042)
        box(dark,(0,.524,f-.07),(.914,.371,.057),.023)
        if wagon:
            for i in range(-3,4):
                box(alloy,(0,.523+i*.042,f-.107),(.91,.022,.026),.007)
        else:
            for i in range(-4,5):
                box(paint,(i*.111,.527,f-.098),(.042,.346,.042),.014)
        for s in [-1,1]:
            x = s*.664
            box(black,(x,.524,f-.066),(.361,.364,.061),.027)
            for radius,off,mat in [(.148,.105,silver),(.129,.116,dark),(.116,.121,lamp),(.092,.126,glass),(.049,.132,lamp)]:
                if wagon:
                    box(mat,(x,.537,f-off), (radius*2.245,radius*1.58,.034),.014)
                else:
                    tube(mat,(x,.537,f-.091),(x,.537,f-off),radius,28)
            if wagon:
                for rad,off,mat in [(.119,.184,black),(.098,.211,silver),(.082,.219,lamp)]:
                    tube(mat,(s*.344,.467,f-.14),(s*.344,.467,f-off),rad,24)
                round_optic(s*.344,.467,f-.219,.068)
                tube(black,(s*.345,.273,f-.164),(s*.345,.44,f-.164),.029)
            box(amber,(s*.792,.377,f-.107),(.082,.052,.035),.01)
            if not wagon:
                round_optic(x,.537,f-.132,.091)
                box(black,(s*.738,h+.014,f+.57),(.072,.052,.178),.014)
        rail(black,[(-.58,.214,f-.132),(-.481,.462,f-.175),(.481,.462,f-.175),(.58,.214,f-.132)],.037)
        box(black,(0,.316,f-.162),(.515,.169,.181),.027)
        box(silver,(0,.305,f-.251),(.306,.086,.015),.007)
        box(dark,(0,.307,f-.263),(.227,.029,.014),.006)
        # Closed recovery loop with a stainless cross-pin.
        rail(red,[(.053+.042*cos(a),.265+.049*sin(a),f-.286-.017*cos(a))
                  for a in steps(0,2*pi,18)],.011,8)
        tube(silver,(.001,.3,f-.286),(.109,.3,f-.286),.011,10)
    else:
        # Wrap the painted headlamp pockets, grille and bumper return together.
        from blender_coachwork import strip
        y = .489 if sport else .543
        def fascia(u,v,d=0):
            return (w*u,v,f-.099+.049*(v-.49)**2+.047*u*u+.164*u**8-d)
        rings(paint,[[fascia(u,v,d) for v,d in [(.203,-.173),(.228,-.045),(.291,-.006),
                        (.33,.003),(.38,-.001),(.522,0),(h*.81,.001),(h*.859,-.014),
                        (h*.902,-.067),(h*.941,-.241)]]
                     for u in steps(-.99,.99,36)])
        gr = .181 if sport else .224
        strip(black,fascia,-.574,.574,y-.035,gr,.009,power=8,n=28)
        for i in range(-3,4):
            level = y-.042+i*(.036 if sport else .047)
            span = .528-.045*(i/3)**4
            strip(dark,fascia,-span,span,level,.013,.013,n=24)
            strip(mesh_trim,fascia,-span,span,level+.014,.005,.017,n=24)
        strip(black,fascia,-.142,.142,y-.031,.058,.022)
        for i in [-1,0,1]:
            strip(silver,fascia,i*.054-.017,i*.054+.017,y-.032,.028,.029,tilt=.025,n=6)
        for s in [-1,1]:
            def corner(u,v,d):
                return fascia(u*s,v,d)
            h0 = .062 if sport else .116
            strip(black,corner,.563,.973,y+.031,h0+.017,.015,tilt=.044)
            strip(glass,corner,.582,.946,y+.031,h0,.023,tilt=.044)
            for i in [-1,0,1]:
                u = .75+i*.103
                x0,y0,z0 = corner(u,y+.017+i*.011,.047)
                rad = .032 if sport else .044
                tube(nickel,(x0,y0,z0+.038),(x0,y0,z0),rad+.007,16)
                round_optic(x0,y0,z0-.002,rad)
            strip(led,corner,.592,.946,y+.03+h0*.841,.009,.032,tilt=.042)
            strip(amber,corner,.904,.939,y+.031,.046,.039,tilt=.011,n=8)
            if truck:
                strip(led,corner,.606,.886,y-.056,.008,.037,tilt=.022)
            else:
                strip(dark,corner,.608,.928,.307,.069,.018,tilt=.023)
                for j in range(3):
                    strip(alloy,corner,.644,.91,.274+j*.034,.006,.027,tilt=.024)


def rear(w,h,roof,back):
    # Open bed, inner wheel tubs, tailgate and bed cage.
    if truck or monster:
        box(black,(0,.429,(tail+back-.14)/2),(1.684,.085,tail-back-.14))
        if monster:
            # Form inner tubs between the ribbed load floor and wheel arches.
            for sign in [-1,1]:
                rings(black,[[(sign*x,y,z) for x,y in [(.587,.449),(.587,.673),
                     (.604,.737),(.654,.778),(.738,.789),(.751,.465)]]
                     for z in [back+.015,tail-.154]])
                for i in range(4):
                    x = sign*(.051+.141*i)
                    tube(alloy,(x,.472,back+.077),(x,.472,tail-.181),.009,6)
        for s in [-1,1]:
            box(paint,(s*(w-.076),h-.057,(tail+back)/2),(.14,.112,tail-back),.021)
            box(black,(s*(w-.076),h+.006,(tail+back)/2),(.132,.021,tail-back),.008)
            rail(alloy,[(s*.74,roof-.079,back-.079),(s*.845,.785,tail-.319),
                        (s*.845,.532,tail-.2)],.048)
            tube(black,(s*.691,roof-.089,back-.051),(-s*.69,.532,back+.108),.04)
        if truck:
            for s in [-1,1]:
                spare = link(wheel_mesh,key+'_cargo'+str(s),(s*.258,r+.954,1.744))
                spare.rotation_euler.y = s*.122
                spare.scale.x = s
                rail(gold,[(s*.265,.544,.986),(s*.32,1.437,1.63),
                           (s*.32,1.44,1.874),(s*.265,.573,tail-.089)],.025)
        else:
            for s in [-1,1]:
                tube(black,(s*.641,.451,tail-.116),(-s*.641,.823,back+.09),.039)
    else:
        box(paint,(0,h-.14,(tail+front-.12)*.5),(w*1.886,.281,tail-front-.12),.062)
    # Curved end cap with a shallow registration recess and swept lamp pods.
    def gate(u,y,d=0):
        pocket = .018*ease((.38-abs(u))/.126)*ease((.126-abs(y-.454))/.042)
        return w*u,y,tail+.022-.122*u**6-.039*(1-y/h)**2+d-pocket
    us = steps(-.957,.957,34)
    rings(paint,[[gate(u,y,d) for u in us]+[(w*.89,y,tail-.198),(-w*.89,y,tail-.198)]
        for y,d in [(.214,-.042),(.251,-.009),(.311,0),(.42,0),(.529,0),
                    (h-.136,.004),(h-.061,.009),(h-.024,-.009),(h,-.047)]])
    rings(black,[[gate(u,y,d) for y,d in [(.057,-.083),(.071,.032),(.106,.081),(.2,.088),
              (.239,.064),(.257,-.002),(.245,-.102)]] for u in steps(-.974,.974,32)])
    box(alloy,(0,.086,tail+.087),(.968,.092,.049),.012)
    from blender_coachwork import strip
    if sport:
        strip(dark,gate,-.946,.946,h-.15,.061,.018,curve=-.068,n=32)
        strip(red,gate,-.91,.91,h-.144,.013,.024,curve=-.068,n=32)
    for s in [-1,1]:
        def lens(u,y,d):
            return gate(s*u,y,d)
        if sport:
            strip(red,lens,.557,.897,h-.177,.009,.026,tilt=.025)
            for i in range(5):
                tube(alloy,lens(.554+i*.067,.308,.019),lens(.598+i*.067,.438,.019),.013,6)
        else:
            strip(black,lens,.693,.929,.506,.192,.021,power=6)
            strip(ruby,lens,.711,.914,.506,.176,.027,power=6)
            for i,mat in enumerate([red,white,amber,red]):
                y = .384+i*.082
                strip(mat,lens,.728,.898,y,.024,.033,tilt=.008)
                strip(mat,lens,.732,.894,y+.031,.004,.034,tilt=.008)
        strip(red,lens,.633,.851,.157,.017,.098)
    if monster:
        for s in [-1,1]:
            for i in range(3):
                tube(black,(s*(.35+i*.073),.453,tail+.047),(s*(.35+i*.073),.627,tail+.047),.016)
    if not classic:
        box(black,(0,.454,tail+.029),(.523,.175,.021),.011)
        box(white,(0,.454,tail+.043),(.433,.108,.013),.005)
        plate = 'DL 88' if monster else 'DL 17' if truck else 'DL 50'
        lettering(plate,.102,black,lambda u,v:(u,.454+v,tail+.051))
        if not sport:
            box(black,(0,h-.139,tail+.035),(.246,.052,.048),.009)
    else:
        spare = link(wheel_mesh,key+'_spare',(-.089,r+.755,tail+tw+.064))
        spare.rotation_euler.z = -pi/2
        box(black,(-.089,.755,tail+.066),(.468,.33,.191),.026)
        if wagon:
            for x in [.447,.72]:
                rail(black,[(x,.297,tail+.063),(x,.346,tail+.164),(x,roof+.131,tail+.164),
                            (x,roof+.207,tail-.441)],.022)
            for i in range(6):
                tube(black,(.447,.39+.224*i,tail+.16),(.72,.39+.224*i,tail+.16),.015)

def bucket_and_mirror(s):
    x=s*.326
    box(black,(x,.339,.027),(.466,.166,.546),.064)
    box(black,(x,.725,.281),(.452,.826,.177),.083,-.163)
    box(black,(x,1.134,.356),(.32,.241,.182),.056,-.168)
    for v in [-1,1]:
        box(gold,(x+.09*v,.754,.181),(.055,.634,.032),.009,-.163)
        box(black,(x+.2*v,.684,.133),(.093,.576,.246),.045,-.17)
    for u in [-1,1]:
        box(alloy,(x+.09*u,.632,.148),(.069,.081,.018),.005,-.163)
        box(black,(x+.09*u,.632,.136),(.046,.054,.012),.003,-.163)
    wing_mirror(s)

def wing_mirror(s):
    tube(black,(s*.625,.744,-.594),(s*.791,.826,-.603),.019)
    oval(black,(s*.82,.849,-.604),(.112,.067,.068),14)
    oval(nickel,(s*.82,.849,-.557),(.096,.055,.024),14)

def buggy():
    # Open cockpit, side-by-side bucket seats, tube spaceframe and trailing deck.
    box(black,(0,.087,0),(1.264,.167,2.372),.057)
    for s in [-1,1]:
        def path(*pts):
            return [(s*x,y,z) for x,y,z in pts]
        rail(paint,path((.492,.145,-1.648),(.717,.432,-.878),(.635,.752,-.641),
             (.566,1.396,-.132),(.565,1.361,.522),(.607,.817,1.064),(.384,.53,1.645)),.043,12)
        rail(black,path((.633,.144,-.746),(.748,.134,.577),(.485,.43,1.332)),.064)
        tube(black,(s*.61,1.316,.54),(s*.68,.127,.364),.044)
        tube(black,(s*.61,1.316,.54),(-s*.61,.442,.614),.033)
        rail(paint,path((.652,.668,-.687),(.732,.508,.111),(.68,.702,.61)),.043)
        rail(alloy,path((.718,.417,-.711),(.747,.155,.435),(.664,.629,.641)),.036)
        slab(black,path((.644,.587,-.815),(.728,.483,.018),(.681,.695,.59),
                 (.674,.168,.579),(.651,.144,-.634)),(-s*.059,0,0),.018)
        slab(paint,path((.682,.454,-.783),(.767,.365,.07),(.721,.625,.573),
                 (.72,.342,.412),(.714,.216,-.21)),(-s*.032,0,0),.008)
        bucket_and_mirror(s)
        for d in [-1,1]:
            z=d*base
            rail(black,path((.563,.334,z-.383),(.49,.741,z),(.501,.346,z+.412)),.039)
        # Angular swept DRLs and wheel guards
        box(dark,(s*.452,.568,-1.564),(.383,.129,.171),.029,.174*s,'Z')
        rail(led,path((.291,.584,-1.675),(.339,.611,-1.687),(.507,.612,-1.657),
                      (.591,.602,-1.643),(.624,.579,-1.636)),.009,7)
        # Folded brush guards with through bolts at the lamp brackets.
        rail(alloy,path((.285,.505,-1.675),(.405,.49,-1.691),(.59,.531,-1.652)),.009,6)
        for x in [.311,.579]:
            tube(nickel,(s*x,.559,-1.644),(s*x,.559,-1.667),.009,6)
        # Cooling strakes across the triangular side insert.
        for i in range(3):
            rail(alloy,path((.727,.277+i*.042,-.146),(.752,.309+i*.042,.113),
                            (.73,.411+i*.042,.371)),.006,6)
        for dx in [-.073,.042]:
            round_optic(s*(.452+dx),.549+dx*.174,-1.651,.031)
        box(red,(s*.464,.683,1.617),(.233,.053,.056),.014,-.184*s,'Z')
        for z in [-1.13,1.236]:
            slab(black,path((.43,.688,z-.453),(.74,.788,z-.222),(.75,.812,z+.253),
                            (.421,.705,z+.512)),(0,-.044,0))
    box(black,(0,.691,-.566),(1.218,.194,.247),.053)
    # The driver's articulated steering column and rim are supplied at runtime.
    belt(black,[(1.353,.638,-.249,.644),(1.429,.59,-.231,.582)],.016)
    box(black,(0,1.345,-.269),(1.033,.073,.097),.019)
    for i in range(-8,9):
        tube(nickel,(i*.058,1.345,-.316),(i*.058,1.345,-.326),.025,10)
        tube(glass,(i*.058,1.345,-.326),(i*.058,1.345,-.329),.021,10)
        tube(led,(i*.058,1.345,-.329),(i*.058,1.345,-.332),.014,10)
    belt(paint,[(.205,.329,-1.71,-.614),(.566,.557,-1.612,-.61),(.795,.372,-1.126,-.53)],.021)
    box(black,(0,.42,-1.635),(.505,.336,.118),.043)
    for i in range(-3,4):
        box(alloy,(i*.062,.436,-1.701),(.019,.21,.02))
    rail(black,[(-.544,.159,-1.478),(-.335,.208,-nose),(.335,.208,-nose),(.544,.159,-1.478)],.044)
    box(silver,(0,.105,-1.698),(.575,.066,.273),.022,.48)
    box(black,(0,.41,1.134),(.849,.563,1.044),.074)
    for i in range(6):
        box(alloy,(0,.295+.051*i,1.662),(.609,.028,.016))
    # A raised vented engine lid sweeps back over the exposed rear frame.
    rings(paint,[[(u*w,y-.073*u*u-.034*u**8,z) for u in steps(-1,1,18)]
                  +[(w-.016,.622,z),(-w+.016,.622,z)]
                 for z,w,y in [(.79,.445,.729),(.862,.493,.781),(1.088,.52,.8),
                                (1.33,.522,.794),(1.595,.469,.761),(1.677,.43,.742)]])
    for i in range(6):
        z=1.212+i*.068
        rail(black,[(x,.802-.29*x*x-.093*(z-1.225),z) for x in steps(-.32,.32,12)],.013,6)
    box(black,(0,.854,1.079),(.659,.336,.091),.026,.439)
    for i in range(7):
        box(alloy,(0,.739+.036*i,1.079+.017*i+.052),(.602,.014,.019))

# Width at shoulder, belt line, roof line, front and rear glass rake.
bodies = {
    'ibex':   (.927,.817,1.453,-.823,-.515,1.975,1.891),
    'atlas':  (.927,.786,1.495,-.938,-.522,2.394,2.252),
    'bison':  (1.033,.893,1.425,-1.147,-.438,.961,.802),
    'titan':  (1.052,.84,1.433,-1.06,-.545,.795,.626),
    'strata': (.999,.78,1.289,-1.256,-.493,2.271,1.601)
}

# The three touring bodies are lofted from wheel arch to wheel arch.
# Coordinates are in metres above the axle, including panel gaps and reveals.
touring = {
    # half width, shoulder, screen base, header, roof end, rear glass base, roof height
    'oryx':  (.918, .639, -.968, -.229, .503, 1.682, 1.158),
    'aero':  (.973, .801, -1.319, -.404, .724, 1.984, 1.381),
    'ridge': (1.013, .946, -1.178, -.624, .948, 1.085, 1.534),
}
def steps(a,b,n):
    return [a+(b-a)*i/n for i in range(n+1)]

def mix(a,b,t):
    return a+(b-a)*t

def ease(t):
    t = min(max(t,0),1)
    return t*t*(3-2*t)

def patch(mat, rows):
    n = len(rows[0])
    faces = [(i,i+1,i+n+1,i+n) for j in range(len(rows)-1) for i in range(j*n,j*n+n-1)]
    piece(mat, sum(rows,[]), faces)

def oval(mat, p, radii, n=24):
    x,y,z = p
    rx,ry,rz = radii
    rings(mat,[[(x+rx*cos(a)*cos(b),y+ry*sin(a),z+rz*cos(a)*sin(b))
                for b in steps(0,2*pi,n)[:-1]] for a in steps(-1.563,1.563,12)])

def cabin_trim(start,front,back,half_width):
    # Only change the internal faces, keeping a continuous welded body.
    if black not in palette:
        palette.append(black)
    index=palette.index(black)
    for face in list(bm.faces)[start:]:
        if all(front < -v.co.y < back and abs(v.co.x)<half_width for v in face.verts):
            face.material_index=index


def filler_lid(point,z,y,width,height):
    # Rounded access flap pressed into the actual rear quarter. A slim
    # paint-side return and a separate gasket follow the same spline.
    def contour(t,k,h):
        u,v = cos(t),sin(t)
        norm = (u**6+v**6)**(-1/6)
        return point(z+width*k*u*norm,y+height*k*v*norm,h)
    for mat,rows in [(dark,[(1,.0035),(.928,.004)]),(paint,[(.93,.004),(.871,.006)])]:
        patch(mat,[[contour(t,k,h) for k,h in rows] for t in steps(0,2*pi,32)])

def bonnet_catch(point):
    # Two nested washers and a flush quarter-turn tab in the deck tangent plane.
    for mat,ri,ro,d in [(black,.013,.033,.004),(nickel,.009,.024,.006)]:
        patch(mat,[[point(radius*cos(a),radius*sin(a),d) for radius in [ri,ro]]
                   for a in steps(0,2*pi,12)])
    patch(alloy,[[point(x,z,.007) for x in [-.004,.004]] for z in [-.015,.015]])

def touring_body():
    w,h,front,header,end,back,roof = touring[key]
    retro,ute = key=='oryx',key=='ridge'
    arch = r + .099
    lip = r + spec['bump'] + .035
    slope = 0 if ute else .023 if retro else .041
    def belt(z):
        return h+slope*z
    def shoulder(z):
        # Keep the shut line level across the load box. The wheel openings
        # flare in plan without lifting the sill of either side window.
        start = -base+.096 if retro else front
        lead = max(0,(start-z)/(start+nose))
        drop = .109 if retro else .118 if ute else .186
        y = belt(z)-drop*lead*lead
        if ute:
            return y
        if retro:
            y += .042*(1-ease(abs(z+base)/.695))
        rear = max(0,(z-base)/(tail-base))
        return y-(.114 if retro else .065)*rear*rear

    def floor(z):
        t = abs(abs(z)-base)/arch
        return .063+(lip-.063)*sqrt(max(0,1-t*t))
    def flank(z,y):
        t = y/shoulder(z)
        # One pressed shoulder above a shallow door hollow. The bottom
        # return stays parallel to the chassis between the arches.
        span = .629 if ute else .816
        bulge = 1-ease((abs(abs(z)-base)-.106)/span)
        flare = (.093 if retro else .064)*bulge*ease((t-.19)/.416)
        if ute:
            # Contain the boxed flares below a straight shoulder crease.
            flare *= 1-ease((t-.677)/.188)
        elif not retro:
            flare *= 1-.63*ease((t-.741)/.192)
        roll = (.04 if ute else .048)*ease((t-.861)/.139)
        hollow = (.013 if ute else .022)*(1-bulge)*exp(-((t-.487)/.247)**2)
        lead = max(0,(-z-base-.215)/(nose-base-.215))
        trail = max(0,(z-base-.243)/(tail-base-.243))
        return (w+flare-roll-hollow-.048*ease((.311-t)/.252)
                -(.066 if ute or retro else .117)*lead**2-(.024 if ute else .084)*trail**2)
    def wrap(z,x,y):
        sign,limit = (-1,nose) if z<0 else (1,tail)
        # Spread the corner over the entire overhang to keep every
        # longitudinal strip ordered through the return into the bumper.
        t = max(0,(abs(z)-base-arch)/(limit-base-arch))
        if t == 0:
            return z
        inset = .123 if ute else .186 if retro else .18
        v = y/shoulder(z)
        off = inset*abs(x/w)**3.8+.056*(1-v)**3
        if retro and sign<0:
            # Roll the upper nose back behind the two round lamps.
            off += .106*ease((v-.41)/.59)
        elif not ute and not retro and sign<0:
            off += .086*ease((v-.696)/.304)
        span = limit-base-arch
        assert off < span
        return z-sign*off*t*t/(t+(1-t)*.63*(1-off/span))
    def side(s,z,y,offset=0):
        x = flank(z,y)
        return (s*(x+offset),y,wrap(z,x,y))
    def crown(z,u):
        x = abs(u)
        if ute:
            # The bed rails have a constant section from cab to tailgate.
            bonnet = .066*(1-x**12)+.018*(1-x*x)
            rail_top = .066*(1-ease((x-.919)/.081))
            return mix(bonnet,rail_top,ease((z+.933)/.62))
        lid = .064*(1-.48*x*x-.52*x**10)
        if retro:
            # The dropped bonnet blends outwards to meet the headlamp
            # nacelles. Let the high rear quarters flow into the fastback.
            ridge = ease((x-.379)/.397)*(1-x**12)
            front_arch = ease((-z-.565)/1.037)
            rear_arch = ease((z-.245)/1.019)*(1-ease((z-base)/.68))
            nose_roll = ease((-z-1.486)/.73)
            return (lid+front_arch*((.076+.042*nose_roll)*ridge
                                    -(.126+.037*nose_roll)*(1-ease((x-.412)/.39)))
                    +.045*ridge*rear_arch)
        return lid+.027*ease((-z-.942)/.742)*ease((x-.424)/.364)*(1-x**10)
    def deck(z,u):
        y = shoulder(z)
        x = u*flank(z,y)
        return (x,y+crown(z,u),wrap(z,x,y))
    # Avoid singular normals on the arch edges by sampling at equal angles.
    stations = steps(-nose,-base-arch,11)[:-1]
    for a in [-base,base]:
        stations += [a+arch*sin(theta) for theta in steps(-pi/2,pi/2,36)]
        if a<0:
            stations += steps(-base+arch,base-arch,40)[1:-1]
    stations += steps(base+arch,tail,16)[1:]
    vertical = [0,.042,.09,.124,.17,.22,.30,.4,.50,.60,.69,.74,.78,.8,.83,.86,.901,.93,.96,.982,1]
    for s in [-1,1]:
        patch(paint,[[side(s,z,mix(floor(z),shoulder(z),v)) for v in vertical] for z in stations])
        # Rolled wheel lips, narrow contrasting moulding and full inner liner.
        for a in [-base,base]:
            rim,lining = [],[]
            for theta in steps(-pi/2,pi/2,44):
                def edge(extra,dx):
                    z = a+(arch+extra)*sin(theta)
                    y = .063+(lip-.063+extra)*cos(theta)
                    return side(s,z,y,dx)
                x,y,z = edge(0,0)
                lining.append([(s*.469,y,z),(x,y,z)])
                rim.append([edge(0,-.015),edge(0,.011),edge(.007,.02),
                            edge(.022 if retro else .038,.013),edge(.029 if retro else .046,-.002)])
            patch(black if not retro else paint,rim)
            patch(dark,lining)
            splash_shield(s,.469,.021,[row[0] for row in lining])
        limit = base-arch
        patch(black,[[side(s,z,y,offset) for y,offset in [(.151,-.013),(.14,.016),(.096,.033),(.045,.008),(.041,-.132)]]
                     for z in steps(-limit,limit,24)])
        rail(alloy if not retro else white,[side(s,z,.116,.027) for z in steps(-limit,limit,16)],.007)
        if ute:
            tube(black,(s*1.012,.017,-limit),(s*1.012,.017,limit),.051,16)
    # Use one skin from nose to tail. Open the load box behind the cab.
    for s in [-1,1]:
        us = [s*sin(a) for a in steps(0,pi/2,21)]
        if ute:
            z0,z1 = 1.182,tail-.143
            for zs in [[z for z in stations if z<z0]+[z0],[z1]+[z for z in stations if z>z1]]:
                patch(paint,[[deck(z,u) for u in us] for z in zs])
            zs = steps(z0,z1,30)
            patch(paint,[[deck(z,s*u) for u in steps(.808,1,10)] for z in zs])
            patch(black,[[deck(z,s*.826),deck(z,s*.808),(s*.719,.763,z),(s*.699,.428,z),(0,.428,z)] for z in zs])
            for z in [z0,z1]:
                patch(black,[[deck(z,s*u),(s*u*.87,.425,z)] for u in steps(0,.818,14)])
            for i in range(7):
                box(black,(s*(.052+.096*i),.441,1.91),(.047,.035,1.421),.012)
            for foot in (1.229,1.958):
                tube(alloy,(s*.821,.981,foot),(s*.788,1.463,1.286),.042,14)
        else:
            first = len(bm.faces)
            patch(paint,[[deck(z,u) for u in us] for z in stations])
            cabin_trim(first,front+.102,back-.077,w-.229)
        rail(black,[deck(z,s*.55) for z in steps(-nose+.048,front,25)],.0035,5)
        if retro:
            def landing(dx,dz,dy):
                x,y,z = deck(-base-.166+dz,s*(.403+dx/w))
                return (x,y+dy,z)
            bonnet_catch(landing)
        elif s<0:
            z0 = base+.067
            filler_lid(lambda z,y,h:side(s,z,y,h),z0,shoulder(z0)-.099,.092,.072)
    if ute:
        tube(alloy,(-.788,1.463,1.286),(.788,1.463,1.286),.042,14)
    # Interior, rollover structure, separate seat cushions and headrests.
    for s in [-1,1]:
        for z in ([.238] if retro else [.112,.742]):
            oval(black,(s*.39,h+.092,z),(.247,.241,.099))
            oval(black,(s*.39,h+.274,z+.046),(.136,.091,.069))
    oval(black,(0,h+.052,front+.257),(.814,.136,.295))
    # The driver's articulated steering column and rim are supplied at runtime.
    box(black,(0,.161,0),(.901,.267,tail+nose-.497),.046)
    # Round the screen into the roof along its direction of travel.
    # Keep the rear wall of the pickup clear of the bed and sports bar.
    bend = .849 if ute else .644 if retro else .574
    rise = .012 if ute else .022 if retro else .031
    cabin_start = len(bm.verts)

    def contour(v):
        a = mix(front,header,v)-.049*sin(v*pi)
        b = mix(back,end,v)+(.01 if ute else .082)*sin(v*pi)
        c = w-(.073 if ute else .126 if retro else .091)
        c -= (.119 if ute else .162)*(.68*v+.32*v*v)
        return a,b,c
    def camber(u):
        return .044*(1-.474*u*u-.526*u**8)
    def cabin_point(v,q,face,offset=0):
        a,b,c = contour(v)
        if face:
            x = c*q
            sweep = (.054 if ute else .161) if face>0 else .201
            z = (a if face<0 else b)+face*(sweep*(1-.68*q*q-.32*q**10)+offset)
        else:
            z = mix(a,b,abs(q))
            x = (1 if q>=0 else -1)*(c+.021*sin(pi*abs(q))+offset)
        # A parabolic return gives the top of the screen a shallow
        # tangent. All three faces share the same two pillar curves.
        arc = (v-.5*max(0,v-bend)**2/(1-bend))/(.5+.5*bend)
        t = mix(arc,v,.056 if ute else .203)
        y = mix(belt(z)+.023,roof-rise-camber(0),t)
        y -= .059*max(0,1-v/.116)**2
        if face:
            y += camber(q)*t*t
        else:
            y += rise*4*abs(q)*(1-abs(q))*t*t
        return (x,y,z)
    # Separate sections keep the rubber surround narrow even on steeply
    # raked glass. The pillars remain part of the body surface.
    def skin(v,q,s,face):
        return cabin_point(v,q,face) if face else cabin_point(v,s*max(.00001,q),0)
    post = .311 if retro else .117 if ute else .206

    def glazing(v):
        a,b,_ = contour(v)
        corner = min(1,abs((v-.52)/.37))
        left = (.083+.076*corner**6)/(b-a)
        pillar = .124 if ute else .152 if retro else .217
        right = 1-(pillar+.085*corner**5)/(b-a)
        if retro:
            right -= .129*(1-v)**2
        middle = (post-(.104 if retro else .043)*v-a)/(b-a)
        assert left+.011 < middle-.017 and middle+.017 < right-.011, (key,v)
        return [0,left,left+.011,middle-.017,middle+.017,right-.011,right,1]

    def screen_points(v):
        trim = .922-.015*abs(2*v-1)**8
        return [-1,-trim,-trim+.025,trim-.025,trim,1]
    across = [3,1,32,1,3]
    along = [3,1,19,2,15,1,5]
    for face in [-1,0,1]:
        for s in ([-1,1] if not face else [1]):
            def row(v,part):
                qs,counts = (screen_points(v),across) if face else (glazing(v),along)
                return [skin(v,q,s,face) for q in steps(qs[part],qs[part+1],counts[part])]
            for i in range(5 if face else 7):
                border = i in (0,4 if face else 6)
                for lo,hi,n in [(0,.124,4),(.124,.15,1),(.15,.885,10),(.885,.915,1),(.915,1,3)]:
                    panel = border or lo==0 or hi==1
                    clear = (i==2 or (not face and i==4)) and lo==.15
                    mat = (black if key=='aero' and lo>.9 else paint) if panel else window if clear else black
                    patch(mat,[row(v,i) for v in steps(lo,hi,n)])
    # Share the exact screen and side stations across the roof seams.
    # Welding them before the trim lets the highlight run over the header.
    def top(u,t):
        x,y,z = cabin_point(1,u,-1)
        z = mix(z,cabin_point(1,u,1)[2],t)
        return (x+.021*u*sin(pi*t),y+rise*4*t*(1-t),z)

    def stations_at_top(cuts,counts):
        return [p for a,b,n in zip(cuts,cuts[1:],counts) for p in steps(a,b,n)[:-1]]+[1]
    us = stations_at_top(screen_points(1),across)
    ts = stations_at_top(glazing(1),along)
    patch(black if key=='aero' else paint,[[top(u,t) for u in us] for t in ts])
    boundary = [v for v in list(bm.verts)[cabin_start:] if v.is_boundary]
    bmesh.ops.remove_doubles(bm,verts=boundary,dist=.00004)
    for s in [-1,1]:
        for v in [.128,.909]:
            qs = glazing(v)
            rail(black,[cabin_point(v,s*q,0,.002) for q in steps(qs[1],qs[-2],28)],.007,6)
        for d in [-1,1]:
            rail(black,[cabin_point(v,s*.921,d,.002) for v in steps(.094,.941,15)],.012,6)
        rail(black,[cabin_point(.156+.034*sin(pi*i),s*.42-.316+.628*i,-1,.012)
                    for i in steps(0,1,10)],.007,6)
        tube(black,cabin_point(.135,s*.42+.19,-1,.009),cabin_point(.19,s*.42-.08,-1,.011),.009,8)
    for v in steps(.23,.774,7):
        patch(skirt,[[cabin_point(v+dy,q,1,.003) for dy in [-.0017,.0017]]
                      for q in steps(-.838,.838,22)])
    if ute:
        # The sports bar terminates ahead of the outer bed rails.
        rail(black,[cabin_point(.937,u,1,.021) for u in steps(-.218,.218,12)],.027)
        rail(red,[cabin_point(.937,u,1,.038) for u in steps(-.194,.194,12)],.018)
    if retro:
        for s in [-1,1]:
            for u,du in [(.189,.052),(.245,.013)]:
                patch(white,[[(x,y+.003,z) for x,y,z in [top(s*k,t) for k in [u,u+du]]]
                       for t in ts])
    for s in [-1,1]:
        # Flush pull handles, thin shut lines, stem and teardrop mirrors.
        limit = base-arch-.048
        jamb = max(-limit,front+.183)
        for z in [jamb,post]+([] if retro else [back-.157 if ute else 1.091]):
            path = []
            for t in steps(0,1,20):
                k = mix(z,min(limit,max(-limit,z)),ease(t*1.48))
                y = mix(shoulder(k),.141,t)
                path.append(side(s,k,y,.001))
            rail(dark,path,.0038,5)
            if z!=jamb:
                zh = z-.138
                p = side(s,zh,shoulder(zh)-.082,.005)
                oval(black,p,(.016,.026,.101),16)
                oval(silver if retro else paint,(p[0]+s*.015,p[1]+.006,p[2]),(.019,.014,.091),16)
        if retro:
            # Twin coach lines wrap along the lower sill.
            for y0,dy in [(.207,.041),(.254,.009)]:
                patch(white,[[side(s,z,y,.005) for y in [y0,y0+dy]] for z in steps(-limit,limit,32)])
        if ute:
            # Top edge protectors and bed ties.
            patch(black,[[(x,y+.009,k) for x,y,k in [deck(z,s*u) for u in [.813,.866,.917]]]
                         for z in steps(1.197,tail-.084,27)])
        mz = front+.389
        tube(black,(s*(w-.117),h+.066,mz-.057),(s*(w+.075),h+.144,mz),.024)
        oval(black,(s*(w+.102),h+.165,mz),(.134,.068,.094))
        oval(paint,(s*(w+.102),h+.191,mz-.008),(.131,.049,.091))
        oval(silver,(s*(w+.102),h+.162,mz+.071),(.109,.046,.019))
        rail(nickel,[(s*(w+.102+.134*sin(t)),h+.175,mz-.097*cos(t))
                     for t in steps(-.17,1.52,14)],.004,5)
    # Wrap the optics, air ducts and bumper around the same nose surface.
    for d,z in [(-1,-nose),(1,tail)]:
        def cap(u,v,off=0):
            y = mix(.063,shoulder(z),v)
            x = flank(z,y)*u
            # Keep the radiator level. Fade the deck crown into the
            # upper brow without bending horizontal ribs at the centre.
            k = v**4 if d>0 else v**3 if retro else ease((v-.83)/.17)
            return (x,y+crown(z,u)*k,wrap(z,x,y)+d*off)
        patch(paint,[[cap(sin(a),v) for a in steps(-pi/2,pi/2,44)] for v in vertical])
        def band(mat,lo,hi,start,stop,off,bend=0,sweep=0):
            rows = []
            for a in steps(0,pi,max(6,int(abs(hi-lo)*16))):
                t = (1-cos(a))*.5
                u = mix(lo,hi,t)
                c = (start+stop)*.5 + bend*abs(u)**2
                thick = (stop-start)*.5*(1-(2*t-1)**12)**.45 + .0001
                rows.append([cap(u+sweep*j*thick,c+j*thick,off) for j in ([-1,0,1] if stop-start>.09 else [-1,1])])
            patch(mat,rows)
        # Undercut splitter, lower skid guard and rolled bumper lip.
        patch(black,[[cap(u,v,bias) for v,bias in [(.184,-.045),(.174,.027),
                        (.118,.061),(-.061,.056),(-.124,.016),(-.096,-.166)]]
                        for u in steps(-.983,.983,48)])
        band(black,-1,1,-.044,.188,.015,.096)
        band(alloy,-.611,.611,-.052,.028,.068,.139)
        for i in range(-3,4):
            band(dark,i*.131-.043,i*.131+.043,-.029,-.002,.073,.139)
        if d<0:
            if retro:
                band(dark,-.733,.733,.141,.33,.028)
                for j in range(3):
                    band(alloy,-.674,.674,.171+.05*j,.183+.05*j,.031)
                for s in [-1,1]:
                    # Raised oval projector nacelles, separate reflector and lens.
                    x = s*.676
                    lamp_offset = .035
                    rings(paint,[[(x+rx*cos(a),y+ry*sin(a),z1-lamp_offset+.061*sin(a))
                                  for a in steps(0,2*pi,32)[:-1]]
                                 for z1,y,rx,ry in [(-2.003,.501,.149,.147),(-1.956,.509,.165,.154),
                                      (-1.879,.519,.186,.161),(-1.775,.539,.193,.154),
                                      (-1.663,.575,.177,.121),(-1.542,.61,.167,.081),(-1.419,.63,.149,.041)]])
                    def projector(mat,y,z1,rad,depth):
                        z1 -= lamp_offset
                        tube(mat,(x,y-.029,z1+.061),(x,y,z1-depth),rad,40)
                    projector(black,.507,-2.024,.146,0)
                    projector(nickel,.511,-2.024,.137,.008)
                    projector(lamp,.515,-2.024,.123,.012)
                    projector(glass,.519,-2.024,.112,.019)
                    projector(alloy,.526,-2.024,.086,.023)
                    projector(black,.529,-2.024,.065,.029)
                    oval(led,(x,.534,-2.061-lamp_offset),(.042,.042,.022))
                    for i in range(2):
                        x = s*(.114+i*.224)
                        tube(black,(x,.312,-2.064),(x,.312,-2.213),.105,24)
                        tube(silver,(x,.312,-2.212),(x,.312,-2.225),.096,24)
                        tube(glass,(x,.312,-2.224),(x,.312,-2.23),.083,24)
                        oval(lamp,(x,.312,-2.229),(.067,.067,.023))
                        for j in range(-2,3):
                            tube(alloy,(x+j*.021,.262,-2.25),(x+j*.021,.362,-2.25),.0035,5)
                    band(amber,.764*s,.955*s,.395,.496,.021)
                    for u,du in [(.189,.052),(.245,.013)]:
                        patch(white,[[(x,y+.004,z1) for x,y,z1 in (deck(k,s*t) for t in [u,u+du])]
                                     for k in steps(-nose,front-.132,38)])
            else:
                # Split side scoops and a tapered radiator with inset blades.
                high = .862 if ute else .61
                # A rolled surround seats the radiator inside the bumper.
                for sign in [-1,1]:
                    rail(nickel if ute else alloy,
                         [cap(sign*u,v,.048) for u,v in [(.001,high-.012),(.29,high-.016),(.49,high-.024),
                          (.552,high-.051),(.581,high-.099),(.584,.31),(.551,.227),(.484,.197),(.25,.189),(.001,.187)]],.008,6)
                band(dark,-.594,.594,.175,high,.039,-.014)
                for i in range(-10,11):
                    u=i*.049
                    rail(black,[cap(u,v,.047) for v in steps(.206,high-.045,6)],.008,5)
                for i in range(13 if ute else 9):
                    v = .212+i*(high-.256)/(12 if ute else 8)
                    band(alloy if i%3==0 else black,-.542,.542,v,v+.012,.045)
                for s in [-1,1]:
                    band(black,s*.648,s*.96,.204,.567,.027,.04)
                    for i in range(3):
                        band(alloy,s*.684,s*.917,.279+.069*i,.292+.069*i,.036,.052)
                    band(glass,s*(.54 if ute else .249),s*.999,.558 if ute else .634,.87 if ute else .767,.036,.078)
                    band(led,s*(.591 if ute else .314),s*.987,.796 if ute else .724,.831 if ute else .75,.042,.084)
                    for j in range(3):
                        u = .638+.089*j
                        band(led,s*u,s*(u+.064),.63 if ute else .679,.714 if ute else .702,.045,.072)
                    if ute:
                        band(lamp,s*.921,s*.967,.457,.83,.043,.066)
                for s in [-1,1]:
                    band(nickel,s*.035,s*.105,.48,.52,.061)
                    band(led,s*.711,s*.895,.264,.284,.047,.052)
                if ute:
                    for i in [-1,0,1]:
                        band(amber,i*.153-.035,i*.153+.035,.775,.802,.053)
                else:
                    band(glass,-.315,.315,.656,.732,.023)
        else:
            # Tailgate shut, model insignia and inset plate.
            limit = .762 if ute else .787
            for s in [-1,1]:
                line = [cap(s*limit,v,.004) for v in steps(.978,.349,14)]
                line += [cap(s*(limit-.099+.099*cos(a)),.349-.102*sin(a),.004)
                         for a in steps(0,pi/2,7)[1:]]
                line += [cap(s*u,.247,.004) for u in steps(limit-.099,0,19)[1:]]
                rail(dark,line,.0055,5)
                if ute:
                    band(nickel,s*.46,s*.674,.372,.409,.012)
                band(nickel,s*.013,s*.091,.486,.524,.028)
            band(black,-.309,.309,.249,.458,.019)
            band(silver,-.268,.268,.277,.425,.022)
            plate = {'oryx':'DL 31','aero':'DL 52','ridge':'DL 14'}[key]
            lettering(plate,.091,black,lambda u,v:cap(u/w,.352+v/shoulder(tail),.028))
            if ute:
                for s in [-1,1]:
                    band(black,s*.789,s*.988,.29,.919,.021)
                    band(red,s*.827,s*.955,.349,.867,.027)
                    band(white,s*.832,s*.948,.561,.623,.033)
                band(black,-.164,.164,.781,.847,.028)
            else:
                band(black,-.994,.994,.574,.785,.019,.069)
                band(red,-.967,.967,.69,.721,.026,.078)
                for s in [-1,1]:
                    band(red,s*.481,s*.967,.606,.669,.032,.086)
                    band(white,s*.564,s*.754,.589,.606,.033,.071)
                patch(black if not retro else paint,[[cap(u,v,offset) for v,offset in
                    [(.922,.002),(.989,.062),(1.034,.081),(1.012,-.069),(.955,-.086)]]
                    for u in steps(-.931,.931,32)])

# Low-profile road tyres with continuous grooves and directional turbine rims.
def road_wheel():
    global rim
    rim,spokes,angle = dict(a6l=(.246,10,.055),a7=(.265,5,.202),model3=(.246,10,.29),su7=(.267,5,.11),
                            g6=(.256,5,.23),mega=(.243,22,.156))[key]
    contour = [(0,r)]
    for groove in [.16,.53]:
        contour.extend([(tw*(groove+u),r+h) for u,h in [(-.048,0),(-.03,-.008),(.03,-.008),(.048,0)]])
    contour.extend([(.767*tw,r),(.878*tw,r-.006),(.935*tw,r-.016),(tw,r-.041),
                    (.984*tw,rim+.034),(.938*tw,rim),(.697*tw,rim-.009)])
    if production:
        sidewall = r-rim
        contour = [(0,r-depth),(.69*tw,r-depth),(.844*tw,r-depth-.012),
                   (.951*tw,rim+sidewall*.672),(tw,rim+sidewall*.392),
                   (.984*tw,rim+sidewall*.213),(.91*tw,rim),(.73*tw,rim-.012)]
    lathe(rubber,contour+[(-x,y) for x,y in reversed(contour[1:])]+[(0,rim-.009)],64)
    rotor(rim,pi/spokes+angle*.74)
    centre(rim,5,alloy)
    shoulder_cuts([(.626*tw,r),*contour[9:12],(.975*tw,r-.031)],64)
    for s in [-1,1]:
        x = s*tw
        hoop(tyre,x*.994,r-.051,r-.055,.003,64)
        hoop(tyre,x*.969,rim+.009,rim+.006,.004,64)
        if s<0:
            continue
        sidewall_script(s,contour,(rim+r-.045)*.5,.022,'DUSTLINE   SPORT')
        lathe(nickel,[(.894*x,rim),(.944*x,rim*1.01),(.986*x,rim*.99),
                      (.98*x,rim*.957),(.926*x,rim*.937),(.881*x,rim*.937)],64)
        if audi:
            for j in range(4):
                rail(nickel,[(x*1.015,.009*cos(a),.015*(j-1.5)+.009*sin(a)) for a in steps(0,2*pi,12)],.0014,4)
        for j in range(spokes):
            a = 2*pi*j/spokes
            def p(u,da,f):
                return (x*f,rim*u*cos(a+da),rim*u*sin(a+da))
            width = pi/spokes*dict(a6l=.39,a7=.176,su7=.147,g6=.521,mega=.748,model3=.545)[key]
            for split in ([-1,1] if key in ('su7','a7') else [0]):
                loops = []
                for u,f,k in [(.214,.827,1.2),(.41,.943,1),(.823,.981,.799),(.976,.931,.661)]:
                    da = angle*u*u + split*u*(.19 if key=='a7' else .292)
                    loops.append([p(u,da+i*width*k,f+v) for i,v in
                                   [(-1,-.151),(-1,-.021),(-.9,0),(.9,0),(1,-.021),(1,-.151)]])
                rings(alloy if key in ('model3','g6','a7') else nickel,loops)
                if key=='a7':
                    patch(chrome,[[p(u,angle*u*u+split*u*.19+i*width*k,f+.01) for i in [-.41,.65]]
                        for u,f,k in [(.258,.875,1),(.41,.943,1),(.823,.981,.799),(.976,.931,.661)]])
                if key=='g6':
                    patch(nickel,[[p(u,angle*u*u+i*width*k,f+.018) for i in [.78,.99]]
                          for u,f,k in [(.291,.89,1),(.41,.943,1),(.823,.981,.799),(.976,.931,.661)]])
                if not split:
                    patch(black,[[p(u,angle*u*u+i*width*k,f+.012) for i in [-.874,-.21]]
                                 for u,f,k in [(.314,.907,1),(.41,.943,1),(.823,.981,.799),(.976,.931,.661)]])


def road_body():
    limo = key=='a6l'
    fastback = key=='a7'
    tesla,su,g6,van = [key==k for k in ('model3','su7','g6','mega')]
    w,top = spec['bodyWidth']/2,spec['height']-r
    # Each station describes the outer roof rail (longitudinal position,
    # elevation, slope). The windshield, roof and rear screen share tangents.
    rails = {
        'a6l':[(-1.021,.548,.624),(-.457,.938,.545),(-.131,1.043,.136),(.438,1.073,0),
               (.94,1.048,-.102),(1.232,.957,-.489),(1.722,.611,-.671)],
        'a7':[(-1.073,.514,.558),(-.462,.892,.467),(-.103,.992,.151),(.351,1.016,0),
              (.809,.981,-.146),(1.477,.809,-.331),(2.108,.573,-.381)],
        'model3':[(-1.19,.487,.57),(-.554,.864,.506),(-.202,1.002,.222),(.29,1.049,0),
                  (.706,1.018,-.147),(1.345,.838,-.397),(1.878,.604,-.428)],
        'su7':[(-1.13,.488,.555),(-.394,.893,.459),(.036,1.018,.101),(.32,1.03,0),
               (.808,.988,-.168),(1.49,.79,-.387),(2.026,.567,-.379)],
        'g6':[(-1.346,.586,.685),(-.669,1.032,.51),(-.202,1.205,.136),(.293,1.225,0),
              (.876,1.182,-.159),(1.566,.982,-.412),(2.101,.695,-.587)],
        'mega':[(-2.069,.611,.653),(-1.19,1.174,.546),(-.583,1.389,.154),(.094,1.424,0),
                (1.257,1.393,-.058),(1.768,1.331,-.245),(2.16,1.057,-.948),(2.416,.662,-1.67)]
    }[key]
    A,D = rails[0][0],rails[-1][0]
    # B and C bound the central panoramic panel along the same axis.
    belt,leading,rear,B,C,post,taper = {
        'a6l':(.566,.484,.645,-.271,.963,.183,.145),
        'a7':(.546,.435,.572,-.314,.821,.155,.165),
        'model3':(.519,.356,.579,-.34,.759,.131,.182),
        'su7':(.505,.329,.538,-.233,.844,.194,.189),
        'g6':(.636,.481,.711,-.386,1.005,.174,.192),
        'mega':(.658,.367,.752,-.877,1.754,-.081,.117)
    }[key]
    sill = .139-r if not g6 else .174-r
    opening = r+(.032 if audi else .043)
    def bottom(z):
        dz = abs(abs(z)-base)
        if dz>opening+.00001: return sill
        return sqrt(max(0,opening**2-dz**2))
    def beltline(z):
        return belt+(.021 if limo else .033 if fastback else .037 if tesla else .032 if su else .048 if g6 else .005)*z
    # Keep the glass landing low between two shoulders. The upturn is
    # concentrated in the last part of the boot, after the wheel arch.
    kick,hip,roll = {
        'a6l':(.043,.025,.037), 'a7':(.026,.047,.035),
        'model3':(.049,.036,.051), 'su7':(.058,.066,.059),
        'g6':(.048,.039,.043), 'mega':(.015,.012,.028),
    }[key]
    def shoulder(z):
        f = ease((-z+A+.06)/(nose+A+.06))
        b = ease((z-D+.225)/(tail-D+.225))
        if van and z < A:
            return mix(beltline(A),leading,(-z+A)/(nose+A))
        if z < A:
            f = ((-z+A)/(nose+A))**1.86
        return (mix(mix(beltline(z),leading,f),rear,b)
                + kick*ease((z-tail+.57)/.57)
                + (.041 if fastback else .018 if limo else .058 if su else .026 if tesla else .016)*exp(-((abs(z)-base)/.434)**2))
    def side_x(z,y):
        t = (y-sill)/(shoulder(z)-sill)
        # The rear tyres stand out below the taper of the bumper. Pull
        # in the upper corners too, leaving the maximum width at the hips.
        # The lower relief rises toward the rear wheel, while the belt
        # fades into the headlamp corner. Handles and shut lines use it too.
        door = ease((base-opening+.23-abs(z))/.42)
        crease = (.031 if audi else .026)*door
        relief = crease*(.62*exp(-((t-.695-.039*z)/.076)**2)
                       - exp(-((t-.323-.041*z)/.155)**2))
        # Longitudinal shoulder undercut blends into the leading arch.
        relief += door*(.009*exp(-((t-.762-.024*z)/.033)**2)
                        -.007*exp(-((t-.702-.024*z)/.043)**2))
        contour = relief + ease((z-base-.23)/(tail-base-.23))*(
            .026*exp(-((t-.55)/.25)**2) - roll*ease((t-.752)/.248)
            - (.026 if audi else .045)*ease((.35-t)/.35))
        haunch = exp(-((abs(z)-base)/.51)**2)
        if audi:
            # Pronounced shoulder break and lower door undercut.
            return (w+contour-.02*(1-haunch)-.049*ease((t-.84)/.16)-.078*ease((.36-t)/.36)
                    -.023*exp(-((t-.424)/.243)**2)+.012*exp(-((t-.817)/.028)**2)
                    -.024*exp(-((t-.221-.016*z)/.054)**2)
                    -.076*max(0,(-z-base-.314)/(nose-base-.314))**2.03
                    -.082*max(0,(z-base-.374)/(tail-base-.374))**2.03
                    -.046*ease((.31-t)/.31)*ease((abs(z)-base-.44)/.36))
        fade = ease((-z-base-.22)/(nose-base-.22))
        return (w+contour-(.032 if su else .018)*(1-haunch) - (.055-.021*fade)*ease((t-.78)/.22)
                - .074*ease((.41-t)/.42) - (.038 if su else .025)*exp(-((t-.426)/.237)**2)
                + .009*(1-fade)*exp(-((t-.802)/.074)**2) - .014*exp(-((t-.22-.051*z)/.058)**2)
                - .097*max(0,(-z-base-.315)/(nose-base-.315))**2.16
                - .073*max(0,(z-base-.375)/(tail-base-.375))**2.17)
    # Metres of setback from the furthest point of the bumper. A separate
    # shoulder, boot face, loading sill and chin give each rear its own rake.
    # The licence pocket is pressed into the skin, including the upper lip.
    plate_v, split, step_depth, deck_depth, rake, chin = {
        'a6l':   (.491,.293,.117,.046,.146,.115),
        'a7':    (.484,.295,.097,.032,.109,.132),
        'model3':(.467,.286,.112,.038,.109,.14),
        'su7':   (.327,.503,.074,.021,.093,.16),
        'g6':    (.429,.262,.099,.041,.145,.14),
        'mega':  (.39,.227,.069,.04,.119,.129),
    }[key]
    deck_span = shoulder(tail)-sill
    def tail_profile(v):
        lower = chin*max(0,1-v/(.29 if su else .214))**2
        ledge = step_depth*ease((v-split+.048)/.082)
        undercut = (step_depth-deck_depth)*ease((v-max(split+.042,.42))/.268)
        # Concave return below the lamps and a folded edge above them.
        return (lower+ledge-undercut+(rake-deck_depth)*max(0,(v-.71)/.29)**3.5
                - .012*exp(-((v-.893)/.06)**2))
    def pressing(x,v):
        # Taper the recess towards the lower corners. Keep a flat mounting
        # surface under the plate rather than bending its lettering.
        dy = (v-plate_v)*deck_span
        width = (.46 if audi else .402 if not van else .368)+dy*(.69 if audi else .47)
        side = ease((width-abs(x))/(.159 if audi else .113))
        fade = ease((dy+.119)/.043)*ease((.118-dy)/.04)
        return side*fade*(tail_profile(plate_v)+.062-tail_profile(v))
    def wrap(z,x,t):
        d,limit = (-1,nose) if z<0 else (1,tail)
        # Start beyond the last point of the rolled lip. For a fixed
        # lateral fraction, map the available overhang to a shorter arc
        # with unit slope at the wheel and a positive slope at the nose.
        start = base+opening+.041
        if abs(z)<=start:
            return z
        span = limit-start
        k = (abs(z)-start)/span
        end = d*limit
        u = abs(x)/side_x(z,mix(sill,shoulder(z),t))
        ratio = u*side_x(end,mix(sill,shoulder(end),t))/w
        if d>0:
            # Round the corner in plan; fade the loading step before it
            # reaches the quarter panel so the fender stays continuous.
            corner = (.302 if audi else .298 if van else .36)*ratio**3.85
            offset = corner+mix(tail_profile(t),.089*(t-.4)**2+.019,u**4)
            # Sweep the lower corners forward and leave space behind both
            # Audi outlets, whose centre points are fixed by the boost jets.
            offset += .119*u**3*max(0,1-t/.347)**2
            if audi:
                offset += .078*ease((u-.384)/.239)*ease((.228-t)/.09)
        elif audi:
            offset = (.298*ratio**4.02+.094*max(0,(t-.448)/.552)**2
                      +.085*max(0,1-t/.431)**2+.095*max(0,1-t/.27)**2*ratio**2)
        else:
            offset = (.397*ratio**3.61+.176*max(0,(t-.446)/.554)**2+
                      .043*max(0,1-t/.422)**2)
        assert offset < span, (key,z,x,t,offset,span)
        # Let the corner leave the bumper at a shallow tangent instead of
        # pinching the side panel to a point in plan view.
        return z-d*offset*k*k/(k+(1-k)*(1-offset/span)*(1-.67*u*u))
    def flank(s,z,y,extra=0):
        x = side_x(z,y)
        return (s*(x+extra),y,wrap(z,x,(y-sill)/(shoulder(z)-sill)))
    def crown(z,u):
        x = abs(u)
        # Tight highlight on the rear quarters, separate from the flatter
        # central lid. Vanishes at the edge shared by deck and fender.
        rear_fade = 1-ease((z-base+.038)/min(.68,tail-base-.135))
        ridge = hip*ease((z-base+.38)/.58)*rear_fade
        sculpt = ridge*(exp(-((x-.832)/.122)**2)-.28*exp(-((x-.576)/.168)**2))*(1-x**12)
        front = ease((-z-1.05)/.78)
        # Fade the wheel peaks out at the nose. The top bumper row and
        # pressed bonnet both call crown(), keeping the shut line closed.
        nose_fade=ease((-z-base-.092)/(nose-base-.092))
        sculpt += (.019 if su or tesla else .009)*nose_fade*(1-x*x)
        sculpt += .009*front*(1-x**8)*exp(-((x-.474)/.102)**2)
        haunch = exp(-((abs(z)-base)/.607)**2)*rear_fade*(1-.72*nose_fade)
        if audi:
            return (sculpt+.053*sqrt(max(0,1-x*x))+.017*(1-x**9)+.027*haunch*(exp(-((x-.789)/.135)**2)-.08691*x**12)
                    -.015*front*exp(-((x-.592)/.046)**2)+.012*front*exp(-((x-.419)/.045)**2))
        return (sculpt+.064*sqrt(max(0,1-x*x))+.016*(1-x**12)
                + (.067 if su else .035)*haunch*(exp(-((x-.805)/.147)**2)-.172*x**12)
                - (.088 if su else .061 if tesla else .023)*front*(1-x*x)
                - .012*front*exp(-((x-.579)/.062)**2))
    def deck(z,u,dh=0):
        y = shoulder(z)
        x = side_x(z,y)*u
        return (x,y+crown(z,u)+dh,wrap(z,x,1))
    skin_start = len(bm.verts)
    us = [sin(a) for a in steps(-pi/2,pi/2,48)]
    zs = steps(-nose,-base-opening,16)[:-1]
    for axle in [-base,base]:
        zs.extend([axle-opening-.0001])
        zs.extend(axle+opening*sin(a) for a in steps(-pi/2,pi/2,40))
        zs.extend([axle+opening+.0001])
        if axle<0: zs.extend(steps(-base+opening,base-opening,26)[1:-1])
    zs.extend(steps(base+opening,tail,18)[1:])
    if van:
        # Continue the black window mask over the rounded liftgate return.
        first = len(bm.faces)
        patch(paint,[[deck(z,u) for u in us] for z in zs if z<=2.25])
        cabin_trim(first,A+.126,D-.115,w-.195)
        patch(glass,[[deck(z,u) for u in us] for z in [max(k for k in zs if k<=2.25)]+[k for k in zs if k>2.25]])
    else:
        first = len(bm.faces)
        patch(paint,[[deck(z,u) for u in us] for z in zs])
        cabin_trim(first,A+.141,D-.135,w-.195)
    ys = [0,.023,.056,.102,.166,.233,.316,.44,.566,.665,.75,.802,.844,.883,.916,.949,.977,1]
    # Continuous shoulder and lower sill highlights on both saloons and
    # crossovers. Clip the rows at the arches instead of stretching the grid.
    ys = sorted(ys+[.185,.202,.251,.27,.361,.512,.615,.716,.775,.791,.817,.829,.861,.932,.964,.989])
    for s in [-1,1]:
        verts, faces, previous = [], [], []
        for z in zs:
            low, high = bottom(z), shoulder(z)
            column = []
            for v in ys:
                y = mix(sill,high,v)
                if not column or y > low+.00001:
                    verts.append(flank(s,z,max(low,y)))
                column.append(len(verts)-1)
            for a,b,c,d in zip(previous,previous[1:],column[1:],column):
                indices = tuple(dict.fromkeys((a,b,c,d)))
                if len(indices)>=3:
                    faces.append(indices)
            previous = column
        piece(paint,verts,faces)
    level_span = .645 if audi else .825 if van or g6 else .48
    def bumper(d,z,u,v,offset=0):
        y = mix(sill,shoulder(z),v)
        x = u*side_x(z,y)
        # Recess the outboard ends of the optics into the curved corners.
        depth = offset*(1-.59*abs(u)**5)
        # Roll the upper edge into the hood. Leave the sides locked to
        # the exact fender stations so there is no slit at the corner.
        t = min(1,max(0,(v-.90)*10))
        turn = .084*t*t*(1-t)*(1-u**8)
        rise = crown(z,u)
        if d<0:
            # Isolate the horizontal grille rails and light guides from
            # the two swages in the bonnet. Match the original surface at
            # both wings and the full upper boundary of the bumper.
            blend = ease((abs(u)-level_span)/(1-level_span))
            datum = mix(crown(z,0),rise,blend)
            rise = mix(datum,rise,ease((v-.904)/.096))
        height = y+rise*v**5+turn*(shoulder(z)-sill)
        if d>0:
            # Planar number-plate recess and swept panel breaks. Flatten
            # out at the boundary so the two halves meet the wings exactly.
            depth -= pressing(x,v)
            depth += .028*ease((abs(u)-.32)/.38)*(1-u**10)*exp(-((v-.42)/.169)**2)
            depth -= .014*(1-u**6)*exp(-((v-.618)/.026)**2)
        return (x,height,wrap(z,x,v)+d*depth)
    # Check intermediate points as well as both ends. A bowed strip can
    # still have perfectly mirrored endpoints. Coordinates are in metres.
    for level in (.176,.516,.792,.816,.851,.862,.901):
        heights = [bumper(-1,-nose,u,level)[1] for u in steps(-level_span,level_span,24)]
        assert max(heights)-min(heights)<.0001, (key,'uneven front trim',level)
    patch(paint,[[bumper(-1,-nose,u,v) for u in us] for v in ys])
    # Extra samples only around the stamping and the return of the boot.
    pocket_rows = [plate_v+dy/deck_span for dy in [-.119,-.098,-.076,.078,.098,.118]]
    tail_rows = sorted(set(ys+pocket_rows+[split+k for k in [-.063,-.042,-.017,.008,.032]]))
    patch(paint,[[bumper(1,tail,u,v) for u in us] for v in tail_rows])
    # Join only panel boundaries. The wheel lips, glazing and badges have
    # intentional offsets and must remain distinct under a grazing light.
    bm.verts.ensure_lookup_table()
    boundary = [v for v in list(bm.verts)[skin_start:] if v.is_boundary]
    bmesh.ops.remove_doubles(bm,verts=boundary,dist=.000018)
    for s in [-1,1]:
        # Run the corner seam from the lamp return into the front arch.
        land = opening*.58
        stop = -base-sqrt(opening**2-land**2)
        rail(dark,[flank(s,mix(-nose,stop,t),mix(shoulder(-nose)*.618,land,t),.002)
                   for t in steps(0,1,18)],.0023,4)
        # Vertical legs at the tangent to the wheel openings.
        for axle in [-base,base]:
            def well(a,extra,dx):
                z = axle+(opening+extra)*sin(a)
                return flank(s,z,(opening+extra)*cos(a),dx)
            thetas = steps(-pi/2,pi/2,40)
            paths = [(-pi/2,sill),*((a,None) for a in thetas),(pi/2,sill)]
            liner,lip = [],[]
            for a,y in paths:
                def p(offset,dx):
                    if y is None: return well(a,offset,dx)
                    return flank(s,axle+sin(a)*(opening+offset),y,dx)
                x,y1,z = p(0,0)
                liner.append([(s*.493,y1,z),(x,y1,z)])
                lip.append([p(0,-.017),p(0,.004),p(.009,.012),p(.026 if g6 else .017,.007),p(.038 if g6 else .024,-.002)])
            patch(dark,liner)
            splash_shield(s,.493,sill-.002,[row[0] for row in liner])
            patch(black if g6 else paint,lip)
        limit = base-opening
        patch(skirt,[[flank(s,z,sill+y,dx) for y,dx in
              [(.079,-.006),(.059,.014),(.035,.039),(.006,.026),(.006,-.155)]] for z in steps(-limit,limit,37)])
        rail(black,[flank(s,z,sill+.034,.044) for z in steps(-limit,limit,22)],.005)
        # A narrow painted upper return over the satin side skirt.
        patch(paint,[[flank(s,z,sill+dy+.019*(z/limit)**4,dx)
                      for dy,dx in [(.06,.017),(.071,.012),(.081,-.002)]]
                     for z in steps(-limit,limit,32)])
        if audi:
            def return_point(t,v,bias):
                z = -nose+t
                return flank(s,z,mix(sill,shoulder(z),v),bias)
            patch(black,[[return_point(t,mix(lo,up,v),.006) for v in steps(0,1,4)]
                  for t,lo,up in [(0,.766,.947),(.04,.802,.931),(.116,.893,.895)]])
            rail(led,[return_point(t,.892,.011) for t in steps(0,.097,8)],.005)
            # Thin lower chrome blade and a pair of hood character lines.
            rail(nickel if limo else alloy,[flank(s,z,sill+.083,.01) for z in steps(-limit,limit,26)],.008)
            for k in [.446,.65]:
                rail(black if k>.6 else paint,[deck(z,s*(k+.115*ease((z+nose)/.98)),.003)
                     for z in steps(-nose+.055,A-.094,35)],.003 if k>.6 else .007,6)
        else:
            if not van:
                rail(black,[deck(z,s*(.534+.172*ease((z+nose)/.786)),.002)
                        for z in steps(-nose+.111,A-.094,36)],.0025,5)
    box(black,(0,sill+.068,0),(1.127,.122,tail+nose-.697),.043)
    def spline(nodes,z):
        for (a,p,m),(b,q,n) in zip(nodes,nodes[1:]):
            if z<=b:
                t = max(0,(z-a)/(b-a))
                return mix(p,q,ease(t))+(b-a)*t*(1-t)*((1-t)*m-t*n)
        return nodes[-1][1]
    def rail_height(z):
        return spline(rails,z)
    def width_at(z,y):
        t = min(1,max(0,(y-beltline(z))/(top-beltline(z))))
        return w-(.062 if van else .068)-taper*(.51*t+.49*t*t)-(.051 if su else .03)*ease((z-.968)/.944)
    def roof(z,u,dy=0):
        # Bow the screens in plan. Roll the edges into the painted cant rails.
        y = rail_height(z)
        f = ease((B-z)/(B-A))
        b = ease((z-C)/(D-C))
        dz = ((.173 if van else .191)*b-(.207 if van else .275)*f)
        # Compound glazing with a broad centre and a tight roll at the rails.
        bow = max(0,1-u*u)
        extra = (.054+.011*f+.014*b)*(.78*sqrt(bow)+.22*(1-u**6))
        sink = (.059 if audi else .132 if van else .093 if su else .092)*ease(1-(z-A)/.416)
        return (u*width_at(z,y),y+extra+dy-sink*(1-u*u),z+dz*(1-u*u))
    def sideglass(s,z,y,extra=0):
        return (s*(width_at(z,y)+extra),y,z)
    # Separate outer outlines for the daylight openings. The third window
    # on MEGA is rectangular, while the other cars finish with a pointed sail.
    left,right = {'a6l':(-.858,1.433),'a7':(-.863,1.704),'model3':(-.951,1.505),'su7':(-.882,1.574),
                  'g6':(-1.115,1.639),'mega':(-1.792,2.25)}[key]
    def edge(z):
        lower = beltline(z)+.065+(.066 if su else .043 if not van else .013)*ease((z-.627)/.91)
        upper = rail_height(z)-(.057 if van else .046)
        # Round both ends of the opening in profile.
        u = ease((z-left)/.156)*ease((right-z)/(.153 if limo else .416 if not van else .133))
        upper -= (.005 if van else .036)*ease((z-1.03)/.63)
        centre = .5*(lower+upper)
        half = max(.006,(upper-lower)*.5)*(.09+.91*u**.34)
        return centre-half,centre+half
    for s in [-1,1]:
        for start,end,mat in [(A,A+.067,black),(A+.067,B-.06,window),(B-.06,B,black),
                              (B,C,glass),(C,C+.045,black),(C+.045,D-.073,window),(D-.073,D,black)]:
            # Sweep the painted C-pillars in towards the lower corners of
            # the rear glass. The frit and the glass use the same boundary.
            rows = [[],[],[]]
            for z in steps(start,end,max(2,round((end-start)*20))):
                t = max(0,(z-C)/(D-C))
                inset = 0 if van else (.145 if su or fastback else .113)*ease(t)
                inset += (.073 if not van else .042)*ease((t-.72)/.28)
                bounds = [0,.899-inset,.924-inset,1]
                for i,row in enumerate(rows):
                    row.append([roof(z,s*u) for u in steps(bounds[i],bounds[i+1],16 if not i else 4)])
            for m,row in zip([mat,black,black if van and end>C else paint],rows):
                patch(m,row)
        def sheet(mat,z0,z1,low,high,n,extra=0):
            patch(mat,[[sideglass(s,z,mix(low(z),high(z),v),extra) for v in steps(0,1,7)]
                       for z in steps(z0,z1,n)])
        base_line = lambda z: beltline(z)-.059
        upper = lambda z: edge(z)[1]
        lower = lambda z: edge(z)[0]
        sheet(paint,A,left,base_line,rail_height,11)
        sheet(black if van else paint,right,D,base_line,rail_height,15)
        sheet(paint,left,right,base_line,lower,76)
        sheet(black if van else paint,left,right,upper,rail_height,76)
        pillars = [(post-.042,post+.05)]
        if van: pillars.append((1.093,1.181))
        start = left
        for lo,hi in pillars:
            sheet(window,start,lo,lower,upper,30)
            sheet(black,lo,hi,lower,upper,4)
            start=hi
        sheet(window,start,right,lower,upper,38)
        for side in [lower,upper]:
            rail(black,[sideglass(s,z,side(z),.002) for z in steps(left,right,72)],.0105,7)
            if su or van or limo:
                rail(nickel,[sideglass(s,z,side(z)+(-.011 if side==lower else .011),.004)
                             for z in steps(left,right,72)],.0065 if limo else .0035,6)
        if not van:
            # Fixed rear quarter light and rear door run channel.
            q = 1.259 if limo else 1.193 if fastback else 1.187 if not tesla else 1.101
            rail(black,[sideglass(s,q-.152*t,mix(lower(q-.152*t),upper(q-.152*t),t),.003)
                        for t in steps(0,1,11)],.011,6)
        else:
            rail(alloy,[flank(s,z,.446,.004) for z in steps(1.04,2.388,39)],.008)
        if s == (1 if audi else -1) and not van:
            z_flap = base+.13
            y_flap = shoulder(z_flap)-.084
            filler_lid(lambda z,y,h: flank(s,z,y,h),z_flap,y_flap,.092,.059)
        # Door seams curve back above the rear wheel.
        if tesla or su:
            # The side repeater is inset at the trailing edge of the front arch.
            z0 = -base+opening+.143
            oval(black,flank(s,z0,.315,.003),(.011,.025,.088),16)
            oval(nickel,flank(s,z0-.028,.324,.013),(.006,.006,.047),12)
        for start in [left+.013,post,1.254 if limo else 1.172 if not van else 1.077]:
            target = max(-limit+.056,min(limit-.06,start))
            path = []
            for t in steps(0,1,32):
                z = mix(start,target,ease(t*2.456))
                path.append(flank(s,z,mix(shoulder(z),sill+.086,t),.0009))
            rail(dark,path,.0026,5)
            if start>=post:
                z = start-.139
                p = flank(s,z,shoulder(z)-.092,.003)
                if audi:
                    oval(black,p,(.011,.029,.102),16)
                    oval(paint,(p[0]+s*.015,p[1]+.004,p[2]),(.027,.018,.11),16)
                    rail(nickel,[(p[0]+s*.04,p[1]+.008,p[2]+a) for a in [-.077,.076]],.0025)
                    continue
                for mat,rad,depth in [(black,.016,.006),(paint if not tesla else alloy,.011,.009)]:
                    def pull(q,t):
                        zz = z+q*.095
                        yy = shoulder(zz)-.092 + t*rad*sqrt(max(.001,1-q**8))
                        return flank(s,zz,yy,depth+.002*(1-t*t))
                    patch(mat,[[pull(q,t) for t in [-1,0,1]] for q in steps(-1,1,14)])
        z = left+.187
        y = beltline(z)+.137
        tube(black,(s*(w-.083),y-.102,z-.064),(s*(w+.045),y,z),.026,12)
        oval(black,(s*(w+.064),y,z),(.124,.062,.089))
        oval(paint,(s*(w+.064),y+.023,z-.01),(.123,.046,.088))
        # Thin bezel, folded glass and a repeat indicator in the lower cap.
        rail(led if audi else nickel,[(s*(w+.064+.112*sin(t)),y+.002,z-.09*cos(t))
                        for t in steps(-.43,1.33,15)],.004 if audi else .0026)
        rail(black,[(s*(w+.064+.101*cos(t)),y+.048*sin(t),z+.065)
                    for t in steps(0,2*pi,24)],.004,5)
        oval(nickel,(s*(w+.064),y,z+.061),(.096,.046,.02))
        for z in ([-.173,.77,1.644] if van else [.127,1.069]):
            oval(black,(s*.372,belt+.067,z),(.23,.202,.109),14)
            oval(black,(s*.372,belt+.241,z+.046),(.139,.103,.078),14)
    oval(black,(0,belt+.044,A+.247),(.766,.085,.253))
    # The driver's articulated steering column and rim are supplied at runtime.
    if su or van:
        rise = roof(B+.038,0)[1]
        oval(paint,(0,rise-.01,B-.007),(.161,.064,.189))
        oval(black,(0,rise-.008,B-.048),(.153,.042,.171))
    # Centre display, header mirror and black frit along the windscreen.
    box(black,(0,belt+.13,A+.376),(.342,.196,.035),.014,-.194)
    box(black,(0,roof(B-.103,0)[1]-.116,B-.114),(.217,.061,.062),.016)
    for s in [-1,1]:
        rail(black,[roof(A+.135,s*u,.004) for u in steps(0,.917,23)],.006)
        patch(black,[[roof(B-.039-.033*(1-u**4)+v*.036,s*u,.004)
                      for v in [0,1]] for u in steps(0,.9,24)])
    # Two folded arms, blades and clips following the glass curvature.
    for centre in [-.415,.389]:
        def blade(t,dy):
            return roof(A+.144+.024*t+.009*t*t,centre+.354*t,dy)
        rail(skirt,[blade(t,.014) for t in steps(-1,1,17)],.008,6)
        rail(black,[roof(A+.094+.05*t,centre+.35*(1-t),.022) for t in steps(0,1,9)],.009,6)
        rail(black,[blade(t,.021) for t in [-.073,.073]],.012,6)
    # Fine heater traces under the rear screen and the high stop light.
    for z in steps(C+(D-C)*.39,D-.118,9):
        patch(skirt,[[roof(z+delta,u,.002) for delta in [-.00085,.00085]]
                     for u in steps(-.69,.69,28)])
    if not van:
        # Seal the backlight where it meets the sloped boot. The centre
        # of the screen is buried further into the deck than the corners.
        def glass_foot(u):
            lo,hi = C,D
            for _ in range(12):
                mid = (lo+hi)*.5
                x,y,k = roof(mid,u)
                q = min(1,abs(x)/side_x(k,shoulder(k)))
                if y>deck(k,q)[1]: lo=mid
                else: hi=mid
            return lo
        frame = []
        for u in steps(-.745,.745,42):
            z = glass_foot(u)
            frame.append([roof(z-delta,u,.003) for delta in [.004,.041]])
        patch(black,frame)
    z = C+.079
    for mat,dy,length,thick in [(black,.004,.308,.022),(red,.008,.282,.009)]:
        patch(mat,[[roof(z+delta,u,dy) for delta in [-thick,thick]]
                    for u in steps(-length,length,22)])
    # Sculpted bumper fascia. Lighting follows the surface instead of sitting
    # on a flat plane. Red lenses remain separate for the in-game brake signal.
    for d,z in [(-1,-nose),(1,tail)]:
        def face(u,v,offset=0):
            return bumper(d,z,u,v,offset)
        def strip(m,l,h,low,high,off=.01,arc=0,power=7):
            rows = []
            for a in steps(0,pi,max(10,int(abs(h-l)*22))):
                t = (1-cos(a))*.5
                u = mix(l,h,t)
                c = (low+high)*.5+arc*u*u
                size = .0001+(high-low)*.5*(1-(2*t-1)**power)**.5
                rows.append([face(u,c+size*k,off) for k in steps(-1,1,5 if high-low>.152 else 2)])
            patch(m,rows)
        patch(black,[[face(u,v,extra) for v,extra in [(.083,-.041),(.069,.018),(.009,.047),(-.006,.007),(.033,-.167)]]
                    for u in steps(-.99,.99,40)])
        def show_plate():
            # Flush parking sensors follow the compound bumper curvature.
            for s in [-1,1]:
                for u,v in ([(.51,.185 if not su else .32),(.904,.37)] if d>0 else
                            [(.736,.54),(.917,.572)] if audi else [(.488,.386),(.961,.513)]):
                    for m,rad,dep in [(skirt,.013,.005),(paint,.010,.007)]:
                        strip(m,s*u-rad/w,s*u+rad/w,v-rad/(shoulder(z)-sill),
                              v+rad/(shoulder(z)-sill),dep,0,2)
            v = plate_v if d>0 else .372 if audi else .401 if van else .407
            _,y,k = face(0,v,.014 if d>0 else .053 if audi else .026)
            if d>0:
                # Recessed reversing camera and two small plate lamps.
                box(skirt,(0,y+.086,k-.005),(.333,.017,.032),.005)
                tube(dark,(0,y+.086,k+.01),(0,y+.086,k+.019),.013,12)
                tube(glass,(0,y+.086,k+.019),(0,y+.086,k+.021),.008,12)
                for s in [-1,1]:
                    box(white,(s*.131,y+.079,k+.006),(.041,.004,.008))
            box(black,(0,y,k),(.452,.139,.026),.009)
            box(dark,(0,y,k+d*.014),(.433,.125,.008),.003)
            for s in [-1,1]:
                tube(nickel,(s*.198,y,k+d*.018),(s*.198,y,k+d*.023),.006,8)
            title = dict(a6l='Audi  A6L',a7='Audi  A7',model3='MODEL  3',su7='Xiaomi  SU7',g6='XPENG  G6',mega='MEGA')[key]
            lettering(title,.068 if not van else .087,white,lambda x,h:(x*d,y+h,k+d*.02))
        # Each horizontal station of a light defines its lower and upper
        # contour. The same surface is sampled for its bezel, optics and DRL.
        def lens(mat,s,sections,offset):
            rows=[]
            for (u0,a0,b0),(u1,a1,b1) in zip(sections,sections[1:]):
                for q in steps(0,1,max(2,int(abs(u1-u0)*36)))[:-1]:
                    u = s*mix(u0,u1,q)
                    rows.append([face(u,mix(mix(a0,a1,q),mix(b0,b1,q),t),offset) for t in steps(0,1,5)])
            u,a,b = sections[-1]
            patch(mat,rows+[[face(s*u,mix(a,b,t),offset) for t in steps(0,1,5)]])
        def stroke(mat,s,points,radius,depth):
            coords = []
            for (u,v),(x,y) in zip(points,points[1:]):
                for t in steps(0,1,max(2,int(abs(u-x)*38),int(abs(v-y)*48) if d>0 else 0))[:-1]:
                    coords.append(face(s*mix(u,x,t),mix(v,y,t),depth))
            rail(mat,coords+[face(s*points[-1][0],points[-1][1],depth)],radius)
        def rear_details():
            # A single lens crosses the seam. After u=1 continue along the
            # quarter panel in metres, with the offset turning outboard.
            def optic(s,u,v,depth):
                if u<=1:
                    x,y,k = face(s*u,v)
                    turn = ease((u-.81)/.19)
                    return x+s*depth*turn,y,k+depth*(1-turn)
                station = tail-(u-1)
                return flank(s,station,mix(sill,shoulder(station),v),depth)

            def optics(mat,s,sections,depth):
                rows = []
                # Round the light guide bends. Each pair of quadratic
                # arcs shares its end tangent at the contour station.
                def transition(a,b,weight):
                    return tuple(mix(x,y,weight) for x,y in zip(a,b))
                path = [sections[0]]
                for prev,here,nxt in zip(sections,sections[1:],sections[2:]):
                    radius = .42*min(here[0]-prev[0],nxt[0]-here[0],.182)
                    if here[0]==1 or radius<=0:
                        path.append(here)
                        continue
                    left = transition(here,prev,radius/(here[0]-prev[0]))
                    right = transition(here,nxt,radius/(nxt[0]-here[0]))
                    for f in [0,.333,.667,1]:
                        path.append(transition(transition(left,here,f),transition(here,right,f),f))
                path.append(sections[-1])
                vs = steps(0,1,5 if mat==skirt else 2)
                def cross(u,lo,hi):
                    return [optic(s,u,mix(lo,hi,v),depth+(.003 if mat==red and v==.5 else 0))
                            for v in vs]
                for a,b in zip(path,path[1:]):
                    for f in steps(0,1,max(1,round((b[0]-a[0])*36)))[:-1]:
                        rows.append(cross(*transition(a,b,f)))
                rows.append(cross(*path[-1]))
                patch(mat,rows)

            for s in [-1,1]:
                # Wrap the skirt around the bumper and blend it out ahead
                # of the rear corner instead of terminating on a square edge.
                end = .16 if audi else .182 if su else .109 if van else .146 if tesla else .182
                optics(skirt,s,[(.858,.003,end-.038),(.962,.001,end),(1,.001,end),
                         (1.129,.001,end*.82),(1.311,.001,.042),(1.386,.001,.004)],.009)
                # Follow the shut line from the loading sill to the inner
                # lamp edge. The SU7 plate sits below it in the bumper.
                edge = .609 if audi else .709 if tesla else .787 if not su else .643
                stroke(skirt,s,[(0,split),(edge*.73,split),(edge*.87,split+.012),
                       (edge*.932,split+.048),(edge,.608 if audi else .701)],.0029,.005)
                if not van:
                    stroke(skirt,s,[(edge,.699),(edge+.002,.853),(edge-.021,.953),
                           (edge-.052,1)],.0026,.005)
                    rail(skirt,[deck(mix(tail,D,t),s*mix(edge-.052,.793,t),.002)
                         for t in steps(0,1,17)],.0027,6)
                if audi:
                    lens(skirt,s,[(0,.004,.143),(.406,.009,.139),(.651,.02,.211),
                                  (.912,.073,.237),(.988,.144,.176)],.017)
                    stroke(nickel if limo else alloy,s,[(0,.138),(.417,.134),(.661,.198),(.94,.221)],.006,.033)
                    optics(black,s,[(.59,.225,.232),(.664,.219,.27),(.929,.249,.301),(.967,.294,.297)],.012)
                    optics(ruby,s,[(.625,.241,.251),(.886,.256,.282),(.944,.283,.29)],.016)
                    if limo:
                        # Separate lenses hanging below a continuous chrome blade.
                        optics(black,s,[(.318,.696,.718),(.414,.608,.775),(.61,.597,.799),
                              (.916,.612,.81),(1,.653,.809),(1.11,.703,.8),(1.246,.784,.787)],.007)
                        optics(ruby,s,[(.342,.7,.719),(.427,.621,.748),(.625,.612,.768),
                              (.912,.625,.78),(1,.664,.777),(1.211,.776,.782)],.011)
                        optics(chrome,s,[(0,.738,.767),(.452,.738,.766),(.723,.771,.79),
                              (.924,.775,.794),(1,.786,.79)],.018)
                        optics(red,s,[(.37,.699,.71),(.462,.63,.664),(.68,.629,.651),
                              (.891,.644,.664),(1,.686,.703),(1.209,.774,.778)],.018)
                        for j in range(6):
                            u = .582+.059*j
                            stroke(red,s,[(u,.665+.012*j/6),(u+.026,.739+.016*j/6)],.01,.021)
                        stroke(white,s,[(.436,.71),(.557,.709)],.005,.02)
                    else:
                        # A7 has a continuous upper light line and a fan of
                        # narrow descending bars inside each smoked outer lens.
                        optics(black,s,[(0,.669,.762),(.368,.653,.766),(.529,.584,.79),
                              (.802,.581,.816),(.946,.634,.817),(1,.686,.805),(1.233,.774,.78)],.008)
                        optics(ruby,s,[(0,.694,.736),(.376,.687,.747),(.554,.607,.772),
                              (.818,.603,.798),(1,.707,.79),(1.217,.772,.778)],.011)
                        optics(red,s,[(0,.712,.731),(.364,.717,.737),(.619,.744,.768),
                              (.895,.756,.782),(1,.761,.786),(1.221,.775,.779)],.018)
                        for j in range(12):
                            u = .454+.041*j
                            stroke(red,s,[(u,.625+.075*((j-5)/6)**2),(u+.028,.702+.034*min(j/5,1))],.007,.021)
                        stroke(dark,s,[(0,.937),(.664,.941),(.821,.954)],.003,.006)
                else:
                    if su:
                        lens(skirt,s,[(0,.004,.165),(.386,.017,.168),(.612,.027,.241),
                                      (.839,.064,.249),(.931,.054,.213),(.996,.045,.183)],.016)
                        for u in [.139,.295,.451,.601]:
                            patch(black,[[face(s*(u+dx+.037*t),.032+.115*t,h*(1-t*t)+.019)
                                  for dx,h in [(-.015,.0),(-.008,.047),(.008,.047),(.015,0)]]
                                  for t in steps(0,1,6)])
                        optics(black,s,[(.754,.221,.247),(.806,.208,.347),(.889,.206,.456),
                                       (.931,.211,.49),(.958,.471,.501)],.012)
                        optics(ruby,s,[(.829,.259,.283),(.882,.353,.415),(.936,.468,.484)],.019)
                    else:
                        rise = .179 if tesla else .214 if g6 else .139
                        lens(skirt,s,[(0,.004,rise),(.423,.013,rise-.025),(.686,.034,rise-.024),
                              (.894,.028,rise-.013),(.999,.008,rise-.033)],.015)
                        stroke(alloy,s,[(0,.065),(.441,.06),(.745,.092),(.94,.127)],.005,.026)
                        h = rise+.052
                        optics(black,s,[(.631,h-.015,h),(.692,h-.031,h+.02),
                               (.915,h-.017,h+.039),(.965,h+.012,h+.034)],.008)
                        optics(ruby,s,[(.655,h-.01,h),(.69,h-.017,h+.011),(.923,h,h+.027)],.014)
                    if tesla:
                        optics(black,s,[(.309,.789,.801),(.47,.674,.837),(.631,.64,.868),
                             (.848,.638,.887),(.954,.679,.875),(1,.74,.855),(1.205,.838,.844)],.007)
                        optics(ruby,s,[(.342,.79,.802),(.604,.739,.842),(.833,.757,.869),
                              (.963,.739,.853),(1,.763,.843),(1.19,.836,.842)],.011)
                        optics(red,s,[(.327,.791,.799),(.498,.79,.823),(.793,.823,.861),
                              (.927,.815,.851),(1,.795,.831),(1.193,.838,.843)],.019)
                        optics(red,s,[(.501,.715,.725),(.592,.658,.701),(.832,.656,.695),
                              (.883,.669,.714),(.916,.708,.835),(.96,.797,.829)],.019)
                        stroke(white,s,[(.65,.743),(.831,.748)],.006,.02)
                    elif su:
                        # A rounded halo with a pinched centre and fine ribs.
                        optics(black,s,[(0,.673,.766),(.366,.671,.767),(.627,.641,.781),
                            (.795,.596,.802),(.884,.604,.802),(.954,.639,.788),
                            (1,.721,.781),(1.198,.8,.804)],.008)
                        optics(ruby,s,[(0,.686,.754),(.354,.682,.755),(.627,.654,.769),
                            (.807,.608,.788),(.883,.619,.788),(.968,.669,.76),(1,.734,.765)],.011)
                        optics(red,s,[(0,.73,.747),(.37,.732,.748),(.618,.741,.763),
                            (.809,.764,.785),(.892,.759,.782),(.966,.739,.762),
                            (1,.739,.756),(1.189,.798,.803)],.019)
                        optics(red,s,[(0,.69,.707),(.36,.688,.705),(.632,.657,.676),
                            (.81,.614,.635),(.877,.621,.645),(.939,.654,.686),
                            (.966,.689,.756),(.98,.738,.751)],.019)
                        for i in range(16):
                            u=.57+i*.019
                            stroke(red,s,[(u,.708-.053*i/15),(u+.018,.724+.026*i/15)],.0028,.018)
                    elif g6:
                        optics(black,s,[(0,.681,.795),(.577,.679,.799),(.876,.677,.801),
                              (.971,.71,.793),(1,.732,.787),(1.174,.805,.81)],.009)
                        optics(red,s,[(0,.747,.772),(.608,.744,.772),(.872,.743,.775),
                              (1,.749,.773),(1.164,.801,.806)],.017)
                        optics(red,s,[(.761,.705,.715),(.887,.703,.724),(.988,.748,.764)],.016)
                        stroke(nickel,s,[(.657,.722),(.749,.722)],.005,.016)
                    else:
                        patch(glass,[[face(s*u,v,.009) for v in [.631,.71,.776,.856,.908,.958,.988,1]]
                                     for u in steps(0,1,28)])
                        optics(black,s,[(0,.62,.715),(.742,.622,.718),(1,.656,.737),(1.171,.745,.751)],.012)
                        optics(red,s,[(0,.671,.704),(.712,.673,.706),(.891,.682,.713),
                               (1,.703,.729),(1.166,.744,.75)],.019)
        def projector(s,u,v,size):
            # A stepped reflector, iris and convex glass share a local axis.
            # A small lens catches the moving highlight as the car turns.
            def optic(a,rad,depth):
                return face(s*(u+size*rad*cos(a)/w),v+size*rad*sin(a)/(leading-sill),depth)
            angles = steps(0,2*pi,16)
            for m,levels in [(nickel,[(1,.021),(.964,.031),(.837,.033)]),
                             (dark,[(.837,.033),(.68,.027)]),
                             (glass,[(.68,.027),(.518,.034),(.327,.039)]),
                             (led,[(.327,.039),(.03,.041)])]:
                patch(m,[[optic(a,k,h) for k,h in levels] for a in angles])
            # Polished annular edge below the lens, with an open sector.
            patch(chrome,[[optic(a,k,h) for k,h in [(.782,.034),(.746,.036)]]
                          for a in steps(1.98,5.94,14)])
            rail(led,[optic(a,.697,.037) for a in steps(.34,1.66,6)],.0018,5)
        if audi:
            # Project the ring badge onto the grille or the curved tailgate.
            def four_rings(v,rad,depth):
                for i in range(4):
                    u = (i-1.5)*rad*1.78
                    shape = [face(u+rad*1.106*cos(a),v+rad*w*.90*sin(a)/(shoulder(z)-sill),
                                  depth+.002*(i%2)) for a in steps(0,2*pi,34)]
                    rail(chrome,shape,.0068 if d<0 else .0049,8)
            if d<0:
                # The two Singleframe grilles have different shoulder cuts.
                top_v = .862 if limo else .792
                for s in [-1,1]:
                    surround = [(0,top_v),(.452 if limo else .476,top_v),
                                (.607 if limo else .646,.605 if limo else .541),
                                (.511 if limo else .549,.135),(.47,.107),(0,.105)]
                    lens(dark,s,[(0,.105,top_v),(.451,.112,top_v),
                                 (.517,.146,.735 if limo else .704),
                                 (.607 if limo else .646,.599 if limo else .537,.606 if limo else .545)],.017)
                    stroke(chrome if limo else nickel,s,surround,.016 if limo else .014,.041)
                    stroke(nickel,s,[(0,.901),(.458,.901),(.558,.901)],.003,.009)
                    # Blade inserts on the saloon, open diamond lattice on the Sportback.
                    if limo:
                        for j in range(8):
                            v=.176+j*.085
                            ext=.591-.197*(.59-v) if v<.59 else .591-.608*(v-.59)
                            stroke(silver,s,[(0,v),(.336,v),(ext,v)],.006,.031)
                        for j in range(1,8):
                            u=.067*j
                            stroke(black,s,[(u,.141),(u,.806)],.008,.025)
                    else:
                        for j in range(9):
                            v=.162+.066*j
                            for i in range(8):
                                u=.077*i
                                if u+.076 > min(.608-.21*(.528-v),.626-.64*(v-.526)): continue
                                lens(alloy,s,[(u,v+.026,v+.038),(u+.038,v-.006,v+.006),(u+.077,v+.026,v+.038)],.026)
                                lens(mesh_trim,s,[(u,v+.026,v+.037),(u+.038,v+.061,v+.072),(u+.077,v+.026,v+.037)],.026)
                    # Outer intake, radar pod and lower splitter.
                    lens(black,s,[(.591,.134,.145),(.669,.103,.434),(.853,.141,.496),
                                  (.944,.242,.5),(.974,.438,.497)],.018)
                    stroke(nickel if limo else alloy,s,[(.61,.144),(.693,.14),(.896,.219),(.949,.455)],.009,.039)
                    for i in range(3):
                        stroke(alloy,s,[(.689,.229+.062*i),(.901,.269+.062*i)],.005,.03)
                    # Flush radar modules. Follow bumper rake with an
                    # annular mount and a slightly domed smoked centre.
                    def sensor(a,k,h):
                        return face(s*(.396+.048*k*cos(a)),.396+.054*k*sin(a),h)
                    for mat,profile in [
                        (black,[(1,.022),(1,.034),(.918,.041)]),
                        (alloy,[(.918,.041),(.867,.042)]),
                        (dark,[(.867,.042),(.777,.039),(.651,.043)]),
                        (black,[(.651,.043),(.337,.046),(.012,.047)])]:
                        patch(mat,[[sensor(a,k,h) for k,h in profile] for a in steps(0,2*pi,22)])
                    stroke(skirt,s,[(0,.043),(.52,.047),(.792,.098),(.93,.132)],.013,.021)
                    # Separate matrix segments and running-light contours.
                    if limo:
                        lens(black,s,[(.465,.817,.829),(.55,.678,.889),(.632,.602,.916),
                                      (.814,.612,.94),(.962,.721,.954),(.998,.881,.942)],.017)
                        stroke(led,s,[(.534,.822),(.677,.865),(.85,.893),(.966,.904)],.010,.032)
                        stroke(led,s,[(.606,.661),(.798,.685),(.921,.761)],.006,.033)
                        for j in range(5):
                            u=.764+.043*j
                            stroke(led,s,[(u,.809), (u+.015,.883)],.005,.036)
                    else:
                        lens(black,s,[(.454,.78,.789),(.556,.668,.857),(.685,.599,.906),
                                      (.866,.664,.954),(.974,.803,.952),(.998,.932,.946)],.016)
                        stroke(led,s,[(.499,.786),(.692,.851),(.802,.866),(.956,.907)],.009,.034)
                        for j in range(8):
                            u=.768+.026*j
                            stroke(led,s,[(u,.733+j*.009),(u+.018,.839+j*.006)],.005,.035)
                    for u,v in [(.642,.754),(.718,.763)]:
                        projector(s,u,v,.036)
                    stroke(alloy,s,[(.641,.623),(.793,.657),(.942,.771)],.004,.026)
                four_rings(.65 if limo else .61,.059,.061)
            else:
                rear_details()
                for s in [-1,1]:
                    # Outlet centres are also the in-game boost effect origins.
                    x,y,k = s*spec['exhaustX'],spec['exhaustY']-r,tail-spec['exhaustInset']
                    # The bezel dives back into the diffuser on all sides.
                    # A narrow bevel catches the light around a dark well.
                    outline = [(-1,.36),(-.914,.987),(.932,.987),(1,.702),
                               (.823,-.769),(.69,-1),(-.78,-1),(-1,.36)]
                    def outlet(rx,ry,depth):
                        return [(x+s*rx*u,y+ry*v,k-.041*u+depth) for u,v in outline]
                    patch(skirt,[outlet(.177,.068,-.137),outlet(.159,.059,-.021),
                                 outlet(.142,.046,.003)])
                    patch(nickel,[outlet(.142,.046,.003),outlet(.136,.043,.012),
                                  outlet(.124,.034,.012),outlet(.118,.031,.002)])
                    slab(dark,outlet(.12,.032,.003)[:-1],(0,0,-.022))
                if fastback:
                    # Shallow ducktail at the trailing edge of the hatch.
                    patch(paint,[[face(u,v,dz*(1-u*u*.813)) for v,dz in
                           [(.958,.001),(.997,.046),(1.024,.041),(1.01,-.066),(.987,-.113)]]
                           for u in steps(-.936,.936,48)])
                four_rings(.856 if limo else .85,.042,.021)
                lettering('A6 L' if limo else 'A7',.053,chrome,
                          lambda x,h:face(-.752+x/w,.481+h/deck_span,.013))
                lettering('55 TFSI',.041,chrome,lambda x,h:face(.761+x/w,.481+h/deck_span,.013))
            show_plate()
            continue
        if d<0:
            for s in [-1,1]:
                if tesla:
                    lens(black,s,[(.382,.813,.822),(.47,.738,.865),(.648,.741,.944),
                                  (.836,.804,.978),(.966,.903,.982),(.999,.972,.976)],.013)
                    lens(glass,s,[(.443,.809,.82),(.53,.761,.858),(.741,.788,.926),(.94,.914,.955)],.017)
                    stroke(led,s,[(.419,.817),(.534,.872),(.75,.944),(.897,.961),(.976,.964)],.009,.029)
                    stroke(nickel,s,[(.527,.763),(.696,.768),(.837,.835)],.004,.028)
                    projector(s,.596,.821,.029)
                    projector(s,.725,.859,.031)
                    lens(dark,s,[(0,.064,.235),(.46,.074,.212),(.713,.096,.185),(.914,.154,.156)],.016)
                    stroke(black,s,[(0,.083),(.434,.084),(.732,.108),(.906,.165),(.964,.192)],.012,.026)
                    stroke(paint,s,[(.566,.286),(.782,.279),(.923,.386),(.958,.483)],.008,.009)
                elif su:
                    # Teardrop lens with the four projectors and crossed ribbons.
                    lens(black,s,[(.512,.712,.724),(.538,.648,.812),(.616,.615,.935),
                                  (.748,.659,.987),(.826,.722,.984),(.901,.834,.957),(.924,.906,.923)],.014)
                    lens(glass,s,[(.546,.716,.73),(.568,.668,.813),(.632,.659,.91),
                                  (.751,.687,.963),(.821,.749,.952),(.895,.882,.924)],.018)
                    for u,v in [(.598,.743),(.686,.791),(.765,.844),(.836,.884)]:
                        projector(s,u,v,.03)
                    stroke(led,s,[(.543,.686),(.598,.779),(.664,.832),(.785,.888),(.89,.9)],.008,.035)
                    stroke(led,s,[(.582,.863),(.654,.79),(.728,.78),(.859,.822)],.006,.035)
                    lens(black,s,[(.687,.104,.113),(.777,.159,.362),(.865,.252,.537),
                                  (.902,.333,.597),(.927,.539,.619),(.939,.626,.628)],.014)
                    stroke(nickel,s,[(.762,.189),(.864,.383),(.909,.556)],.005,.023)
                    lens(dark,s,[(0,.061,.324),(.405,.048,.302),(.568,.033,.196),(.715,.065,.087)],.018)
                    for v in [.108,.163,.219,.268]:
                        stroke(alloy,s,[(0,v),(.32,v-.011),(.498-.09*v,v-.042)],.004,.025)
                    stroke(black,s,[(0,.032),(.456,.025),(.69,.081),(.849,.126),(.934,.187)],.013,.033)
                elif g6:
                    # The earlier G6 has a split upper blade and large vertical
                    # outer lamp pockets, separated by a painted central bridge.
                    lens(black,s,[(.087,.761,.863),(.354,.747,.853),(.716,.766,.874),
                                  (.901,.833,.891),(.999,.884,.906)],.018)
                    stroke(led,s,[(.121,.816),(.427,.816),(.615,.821),(.777,.834),(.916,.868),(.995,.892)],.011,.031)
                    lens(black,s,[(.654,.357,.434),(.687,.204,.52),(.751,.172,.552),
                                  (.915,.178,.568),(.971,.287,.547),(.981,.411,.436)],.016)
                    lens(glass,s,[(.673,.396,.433),(.727,.262,.522),(.905,.272,.527),(.949,.329,.473)],.019)
                    stroke(nickel,s,[(.705,.247),(.852,.239),(.94,.291)],.006,.029)
                    projector(s,.769,.424,.053)
                    projector(s,.871,.425,.045)
                    stroke(led,s,[(.725,.491),(.887,.502),(.934,.471)],.006,.034)
                    lens(black,s,[(0,.033,.273),(.448,.044,.259),(.604,.073,.19),(.746,.085,.094)],.017)
                    for v in [.104,.139,.174,.209]:
                        stroke(alloy,s,[(0,v),(.378,v),(.521,v-.032)],.0035,.024)
                else:
                    lens(black,s,[(0,.809,.896),(.613,.796,.878),(.888,.795,.893),(.976,.837,.893),(.996,.869,.873)],.015)
                    stroke(led,s,[(0,.851),(.632,.851),(.838,.851),(.945,.869),(.991,.877)],.016,.032)
                    lens(black,s,[(.68,.368,.422),(.699,.288,.487),(.745,.259,.543),
                                  (.893,.272,.557),(.935,.322,.532),(.958,.418,.436)],.018)
                    stroke(nickel,s,[(.706,.347),(.746,.287),(.871,.29),(.913,.337)],.005,.026)
                    for u in [.774,.865]:
                        projector(s,u,.419,.039)
                    lens(dark,s,[(0,.029,.222),(.495,.034,.213),(.623,.051,.128),(.705,.059,.072)],.019)
                    for v in [.088,.133,.176]:
                        stroke(alloy,s,[(0,v),(.387,v),(.566,v-.036)],.004,.025)
            if tesla:
                for s in [-1,1]:
                    stroke(nickel,s,[(0,.718),(.047,.707),(.061,.694)],.004,.016)
                    lens(nickel,s,[(0,.618,.695),(.014,.677,.701),(.049,.687,.691)],.017)
            elif g6:
                for s in [-1,1]:
                    for dy in [-1,1]:
                        stroke(nickel,s,[(.005,.804+.005*dy),(.05,.804+.041*dy),(.066,.804+.051*dy)],.007,.023)
            elif su:
                oval(nickel,(0,leading+.016,-nose+.184),(.037,.009,.034),16)
            else:
                strip(nickel,-.045,.045,.611,.67,.01)
        else:
            rear_details()
            if g6 or su:
                # A flush active deck on the saloon, fixed black lip on the SUV.
                patch(black if g6 else paint,[[face(u,v,extra*(1-u*u*.52)) for v,extra in
                      [(.958,.001),(.996,.075),(1.017,.075),(1.016,-.028),(.975,-.079)]]
                      for u in steps(-.927,.927,40)])
            label = dict(model3='T  E  S  L  A',su7='X I A O M I',g6='X P E N G',mega='Li  AUTO')[key]
            level = .878 if su else .752 if tesla else .614 if g6 else .575
            lettering(label,.082 if not van else .061,chrome if not van else black,
                      lambda x,h:face(x/side_x(z,rear*.55),level+h/deck_span,.011))
            if not tesla:
                lettering(dict(su7='SU7',g6='G6',mega='MEGA')[key],.052,chrome if not van else black,
                          lambda x,h:face((.518 if su else .65)+x/w,(.571 if su else .438)+h/deck_span,.012))
        show_plate()

    # Roll the whole lower apron up towards the rear wheel wells, including
    # trim and reflectors. Work in body space before normal generation and
    # baking. Keep the Audi exhaust mouths on their specified world centres.
    for vert in bm.verts:
        x,neg_z,y = vert.co
        z,ax = -neg_z,abs(x)
        if z<=base+opening or y>=.254:
            continue
        corner = ease((ax-.44)/.39)
        if audi:
            # Only the outer cheeks rise beyond the twin tailpipe bezels.
            rise = .115*ease((ax-.784)/.119)
        else:
            rise = (.074 if g6 or van else .055)+(.081 if su else .069)*corner
        fade = ease((z-base-opening)/.384)
        below_plate = ease((sill+.18-y)/.157)
        vert.co.z += rise*fade*ease((.254-y)/(.254-sill))*mix(below_plate,1,ease((ax-.28)/.135))

def wrap_truck_nose():
    # Carry the metalwork, bezels and bumper round the same curved front
    # corners. The duct centre and the suspension hardpoints do not move.
    for vertex in bm.verts:
        x,forward,y=vertex.co
        fade=ease((forward-nose+.39)/.36)
        if not fade: continue
        a=min(1,abs(x)/(.998 if monster else .96))
        shoulder=ease((y-.431)/.32)
        # Turn the corners outside the radiator seat. Never displace the
        # grille bars vertically, including the upper chrome rails.
        corner = max(0,(a-.52)/.48)
        vertex.co.y-=fade*(.103*corner**2+.042*shoulder+.038*ease((.31-y)/.23))


def suspension():
    for d in axles:
        z = d*base
        if monster:
            tube(black,(-track,0,z),(track,0,z),.121,16)
            tube(alloy,(-.225,0,z),(.225,0,z),.242,16)
            tube(silver,(0,.208,0),(0,0,z),.063)
        for s in [-1,1]:
            for v in [-1,1]:
                a = (s*.562,.453+v*.145,z-d*1.345) if monster else (s*.321,-.043,z+v*.28)
                b = (s*.807,v*.083,z) if monster else (s*track,-.043,z)
                tube(alloy,a,b,.057 if monster else .036)
            a,b = Vector((s*mount,spec['tower'],z)),Vector((s*(track-tw-.032),0,z))
            tube(silver,a,b,.036)
            tube(black,a,a.lerp(b,.52),.06)
            direction = (b-a).normalized()
            for t in [.056,.915]:
                tube(silver,a.lerp(b,t-.018),a.lerp(b,t+.018),.099,18)
            u,v = Vector((0,0,.084)),direction.cross(Vector((0,0,.084)))
            helix = [a.lerp(b,i/60)+u*cos(i*pi/5)+v*sin(i*pi/5) for i in range(61)]
            rail(gold,helix,.013,6)

def aim(obj, target):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()

def add_collection(name):
    coll = bpy.data.collections.new(name)
    scene.collection.children.link(coll)
    return coll

if sports or racers:
    import blender_racers
    if sports:
        import blender_sports_cars, blender_supercars, blender_sports_wheels
    if legends:
        import blender_legends

utvs = ('fennec','mantis','viper')
if not road:
    import blender_utv, blender_crawlers, blender_hardtops, blender_wagons, blender_4x4_wheels

# Preserve the other GLBs when iterating on UTVs, but always save a complete library.
crawlers = [k for k,v in specs.items() if v.get('crawler')]
export_ids = crawlers if '--crawlers' in sys.argv else utvs if '--utvs' in sys.argv else None
sports_rear = sports and '--rear-only' in sys.argv
if sports_rear:
    export_ids = sys.argv[sys.argv.index('--rear-only')+1:]
elif sports and '--only' in sys.argv:
    export_ids = [sys.argv[sys.argv.index('--only')+1]]
if export_ids is not None:
    assert export_ids and all(key in specs for key in export_ids)
subset = None
if not road:
    if '--six-suvs' in sys.argv:
        subset = [*blender_wagons.models, *blender_hardtops.models]
    elif '--hardtops' in sys.argv:
        subset = blender_hardtops.models
    elif '--wagons' in sys.argv:
        subset = blender_wagons.models
if subset:
    if '--only' in sys.argv:
        selected = sys.argv[sys.argv.index('--only')+1]
        if selected not in subset or '--six-suvs' in sys.argv:
            raise ValueError('Choose one model from --wagons or --hardtops for --only')
        subset = [selected]
    specs = {key: specs[key] for key in subset}
fleet = {}
for key,spec in specs.items():
    if export_ids is not None and '--models-only' in sys.argv and key not in export_ids:
        continue
    if draft and not road and not subset and key not in touring and '--models-only' not in sys.argv:
        continue
    crawler = key in crawlers
    axles = [-1,1,0] if spec.get("axles")==3 else [-1,1]
    collection = add_collection(key.upper())
    monster,truck,wagon,sport = [key==k for k in ['titan','bison','atlas','strata']]
    sport = sport or key=='aero'
    classic = key in ('ibex','atlas')
    track, base, r, nose, tail = [spec[k] for k in ('halfTrack','halfBase','radius','nose','tail')]
    lift = spec.get('lift',0)
    tw = spec['width']/2
    tower = spec.get('tower',0)-lift
    mount = .69 if monster else .49
    # Clear lacquer and the diffuse metallic base have separate lobes.
    # A broader base softens the panels while the clear layer holds strip reflections.
    metal,rough,coat = ((.42,.285,.153) if racers else
                        (.575,.274,.132) if road else
                        (.43,.264,.126) if key in blender_wagons.models or key in blender_hardtops.models else
                        (.51,.285,.157) if key in touring else (.375,.326,.198))
    paint = material('Paint_'+key,spec['color'],metal,rough)
    finish_inputs = paint.node_tree.nodes['Principled BSDF'].inputs
    finish_inputs['Coat Weight'].default_value = .93 if road else .82
    finish_inputs['Coat Roughness'].default_value = coat
    if racers:
        window.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .71
    bm, palette = bmesh.new(), []
    if sports:
        rim = blender_sports_wheels.wheel()
    elif racers:
        rim = blender_racers.wheel()
    elif road:
        road_wheel()
    else:
        wheel()
    wheel_mesh = finish(key+' wheel')
    bm, palette = bmesh.new(), []
    if not road:
        frame()
    if sports or racers:
        if sports:
            car = blender_supercars.Supercar if key in blender_supercars.Supercar.profiles else blender_sports_cars.SportsCar
            car().build()
        elif legends:
            blender_legends.body()
        else:
            blender_racers.body()
        # Racer sections use ground height. Keep the shared axle-local mesh origin.
        bmesh.ops.translate(bm, verts=list(bm.verts), vec=(0,0,-r))
    elif road:
        road_body()
    elif key in blender_wagons.models:
        blender_wagons.body()
    elif key in blender_hardtops.models:
        blender_hardtops.body()
    elif key in touring:
        touring_body()
    elif crawler:
        blender_crawlers.body()
    elif key in utvs:
        blender_utv.body()
    elif key == 'lynx':
        buggy()
    else:
        w,h,roof,front,top,back,roof_back = bodies[key]
        shell(w,h)
        cabin(w,h,roof,top,back,roof_back)
        face(w,h)
        if monster or classic:
            wrap_truck_nose()
        rear(w,h,roof,back)
    link(finish(key+' coachwork'), key+'_body', (0,r+lift,0))
    for i in range(2*len(axles)):
        x,z = track*(1 if i%2 else -1), base*axles[i//2]
        hub = link(wheel_mesh,key+'_hub'+str(i),(x,r,z))
        if i%2==0:
            hub.rotation_euler.z = pi
    bm,palette = bmesh.new(),[]
    if sports:
        blender_sports_wheels.caliper()
    else:
        fixed_caliper()
    caliper = finish('Brake caliper')
    for i in range(2*len(axles)):
        side = 1 if i%2 else -1
        obj = link(caliper,key+'_caliper'+str(i),((track+tw*.371)*side,r,base*axles[i//2]))
        # Rotate about game Z. The casting is symmetric above and below
        # the spindle, and both sides retain unit scale and zero axle roll.
        if side<0:
            obj.rotation_euler.y = pi
    bpy.ops.object.select_all(action='DESELECT')
    for obj in collection.objects:
        obj.select_set(True)
    if export_ids is None or key in export_ids:
        bpy.ops.export_scene.gltf(filepath=str(out/(key+'.glb')),export_format='GLB',
            use_selection=True,export_yup=True,export_texcoords=False,export_vertex_color='ACTIVE',export_animations=False,export_cameras=False)
        pack_shading(out/(key+'.glb'))
    if not road:
        bm,palette = bmesh.new(),[]
        suspension()
        link(finish('Static suspension'),key+'_links',(0,r,0))
    rig = bpy.data.objects.new(key+' studio',None)
    for obj in collection.objects:
        obj.parent = rig
    collection.objects.link(rig)
    fleet[key] = rig

if '--models-only' in sys.argv:
    sys.exit(0)

bpy.ops.object.camera_add()
camera = scene.camera = bpy.context.object
camera.data.type = 'ORTHO'
bpy.ops.mesh.primitive_plane_add(size=180)
bpy.context.object.data.materials.append(material('Studio','b6b9bd',0,.88))
for p,energy,sz in [((4,6,11),1750,7),((-6,-4,7),1900,5),((-7,6,4),750,5)]:
    bpy.ops.object.light_add(type='AREA',location=p)
    l = bpy.context.object
    l.data.energy,l.data.size = energy,sz
    l.data.shape = 'RECTANGLE'
    l.data.size_y = sz*.52
    aim(l,(0,0,1))
bpy.ops.object.light_add(type='SUN',location=(6,7,12))
sun = bpy.context.object
sun.data.energy = 1.36
sun.data.angle = .28
aim(sun,(0,0,0))
# Long softbox reflections read the hood crown and the curvature of the glass.
for direction in [-1,1]:
    bpy.ops.object.light_add(type='AREA',location=(direction*15,12,7))
    strip = bpy.context.object
    strip.data.energy = 2100
    strip.data.shape = 'RECTANGLE'
    strip.data.size,strip.data.size_y = 19,1.85
    aim(strip,(0,0,1))
scene.view_settings.look = 'AgX - Medium High Contrast'
def render(path,width,height,span,centre,tilt,samples,lens=None):
    distance=32
    if lens:
        camera.data.type='PERSP'
        camera.data.lens=lens
        distance=span*lens/camera.data.sensor_width
    camera.location = (0,distance,centre+distance*tilt)
    aim(camera,(0,0,centre))
    camera.data.ortho_scale = span
    scene.render.resolution_x, scene.render.resolution_y = width,height
    scene.cycles.samples = samples
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)

if road:
    # Shoot each car from the same viewing distance and eye level so its
    # perspective and highlights match between gallery and garage.
    from array import array
    from tempfile import TemporaryDirectory
    scene.world.color = (.21,.237,.29)
    scene.view_settings.exposure = -.54
    if racers:
        # Raking softboxes and unlit flags give curved panels long reflection lines.
        scene.world.color = (.097,.116,.147)
        scene.view_settings.exposure = -.79
        for s in [-1,1]:
            bpy.ops.object.light_add(type='AREA',location=(s*6,1,4.5))
            light = bpy.context.object
            light.data.shape = 'RECTANGLE'
            light.data.energy,light.data.size,light.data.size_y = 390,8.6,.39
            aim(light,(0,0,.55))
            bpy.ops.mesh.primitive_cube_add(size=1,location=(s*5,0,1.12))
            flag = bpy.context.object
            flag.scale = (.05,13,2.55)
            flag.visible_camera = flag.visible_shadow = flag.visible_diffuse = False
            flag.data.materials.append(dark)
    camera.data.type = 'PERSP'
    camera.data.lens = 55
    # Seamless curved background keeps the horizon outside the low camera.
    sweep = bpy.data.meshes.new('Cyclorama')
    profile = [(-10-6*sin(a),6-6*cos(a)) for a in steps(0,pi/2,32)]+[(-16,20)]
    sweep.from_pydata([(x,y,z) for y,z in profile for x in [-45,45]],[],
                      [(i,i+2,i+3,i+1) for i in range(0,2*(len(profile)-1),2)])
    for polygon in sweep.polygons:
        polygon.use_smooth = True
    sweep.materials.append(bpy.data.materials['Studio'])
    scene.collection.objects.link(bpy.data.objects.new('Studio cove',sweep))
    studio = bpy.data.materials['Studio'].node_tree.nodes['Principled BSDF']
    studio.inputs['Base Color'].default_value = (.136,.148,.165,1) if racers else (.264,.283,.304,1)
    for side in [-1,1]:
        bpy.ops.object.light_add(type='AREA',location=(side*5,-3,3.9))
        panel = bpy.context.object
        panel.data.shape = 'RECTANGLE'
        panel.data.energy,panel.data.size,panel.data.size_y = 277,6.5,.63
        aim(panel,(0,0,.754))
    row_count = len(fleet)//2
    with TemporaryDirectory() as temp:
        views = ['front','rear']
        if sports:
            views = ['wheels','nose','tail','rear','profile','front']
            if sports_rear:
                views = ['tail','rear']
            elif '--tail-only' in sys.argv:
                views = ['tail']
            elif '--tail-update' in sys.argv:
                views = ['tail','rear','profile','front']
            elif '--wheels-only' in sys.argv:
                views = ['wheels']
            elif '--profile-only' in sys.argv:
                views = ['profile']
            elif '--nose-only' in sys.argv:
                views = ['nose','front']
        studio_exposure = scene.view_settings.exposure
        for view in ([] if '--skip-gallery' in sys.argv else views):
            profile_view,back = view=='profile',view=='rear'
            closeup = view=='wheels'
            camera.data.type = 'ORTHO' if profile_view or closeup else 'PERSP'
            scene.view_settings.exposure = studio_exposure + (.63 if closeup else 0)
            width,height = (644,320) if draft else (864,416) if sports else (1056,508)
            if closeup:
                width,height = (400,316) if draft else (640,506)
            if profile_view:
                width,height = (586,206) if draft else (864,304)
            if view in ('nose','tail'):
                width,height = (532,330) if draft else (808,506)
            if back:
                width,height = (544,344) if draft else (720,458) if sports else (864,550)
            canvas = bpy.data.images.new('Contact sheet',width=width*2,height=height*row_count,alpha=False)
            pixels = array('f',[0])*(width*height*8*row_count)
            filename = category+('' if view=='front' else '-'+view)+'.png'
            sheet = (out if draft else root/'docs/previews')/filename
            if sports and export_ids is not None:
                previous = bpy.data.images.load(str(sheet))
                assert tuple(previous.size) == (width*2,height*row_count)
                previous.pixels.foreach_get(pixels)
                bpy.data.images.remove(previous)
            for j,(key,rig) in enumerate(fleet.items()):
                if sports and export_ids is not None and key not in export_ids:
                    continue
                for coll in bpy.data.collections:
                    coll.hide_render = coll.name != key.upper()
                rig.rotation_euler.z = radians(151 if sports and back else 163 if back else -43 if audi else -42)
                target = specs[key]['height']*.433
                distance = (specs[key]['nose']+specs[key]['tail'])*1.785+.37 if racers or sports else 9.19 if audi else [8.78,9.17,9.32,10.126][j]
                if back:
                    distance = 8.24 if sports else 7.59 if key=='mega' else 7.22
                    target = specs[key]['height']*(.49 if sports else .36)
                if key == 'mammoth':
                    distance,target = (8.52,1.065) if back else (11.84,1.183)
                camera.location = (0,distance,target+distance*(.115 if back else .159))
                aim(camera,(.196 if back else 0,0,target))
                if view=='nose':
                    rig.rotation_euler.z = 0
                    camera.location = (0,specs[key]['nose']+3.91,1.066)
                    aim(camera,(0,specs[key]['nose']-.48,.697))
                if view=='tail':
                    rig.rotation_euler.z = pi
                    centre = .51*specs[key]['height']
                    camera.location = (0,specs[key]['tail']+3.84,centre+.26)
                    aim(camera,(0,specs[key]['tail']-.19,centre))
                if profile_view:
                    rig.rotation_euler.z = radians(-90)
                    camera.data.ortho_scale = 5.46
                    camera.location = (0,12,1.264)
                    aim(camera,(0,0,.701))
                if closeup:
                    rig.rotation_euler.z = radians(-90)
                    camera.data.ortho_scale = 1.02
                    axle = specs[key]['halfBase']
                    height_at_hub = specs[key]['radius']
                    camera.location = (axle+1.32,10,height_at_hub+.74)
                    aim(camera,(axle,specs[key]['halfTrack'],height_at_hub+.018))
                scene.render.resolution_x,scene.render.resolution_y = width,height
                scene.cycles.samples = 4 if draft else 6 if sports else 7 if racers else 9
                path = str(Path(temp)/(key+'.png'))
                scene.render.filepath = path
                bpy.ops.render.render(write_still=True)
                tile = bpy.data.images.load(path)
                data = array('f',[0])*(width*height*4)
                tile.pixels.foreach_get(data)
                for y in range(height):
                    a = 4*width*y
                    b = 4*width*((y+(row_count-1-j//2)*height)*2+j%2)
                    pixels[b:b+4*width] = data[a:a+4*width]
                if not draft and view=='front':
                    tile.scale(528,254)
                    tile.filepath_raw = str(out/(key+'.png'))
                    tile.save()
                bpy.data.images.remove(tile)
            canvas.pixels.foreach_set(pixels)
            canvas.filepath_raw = str(sheet)
            canvas.file_format = 'PNG'
            canvas.save()
            bpy.data.images.remove(canvas)
    if not draft:
        for coll in bpy.data.collections:
            coll.hide_render = False
        for j,rig in enumerate(fleet.values()):
            rig.location = (3.069*(1-2*(j%2)),5.83*(2*(j//2)-row_count+1),0)
            rig.rotation_euler.z = radians(-43)
        camera.data.type = 'ORTHO'
        camera.data.ortho_scale = 12.41
        camera.location = (0,32,8.787)
        aim(camera,(0,0,.877))
        scene.render.resolution_x,scene.render.resolution_y = 1920,490*row_count
        scene.render.filepath = '//'+category+'-fleet.png'
        bpy.ops.wm.save_as_mainfile(filepath=str(root/'assets/blender'/(category+'.blend')),compress=True)
else:
    skip_gallery = '--skip-gallery' in sys.argv
    rear_only = '--rear-only' in sys.argv
    changed = set(sys.argv[sys.argv.index('--rear-only')+1:]) if rear_only else set()
    if (not draft or subset) and not skip_gallery:
        for key,rig in fleet.items():
            if rear_only and key not in changed:
                continue
            for coll in bpy.data.collections:
                coll.hide_render = coll.name != key.upper()
            rig.rotation_euler.z = radians(-53)
            span = (8.2 if key=='titan' else 5.25 if key=='jimny' else
                    6.65 if key in blender_wagons.models or key in ('atlas','bison','ridge','aero','behemoth','wrangler') else 5.95)
            if key in blender_wagons.models or key in blender_hardtops.models:
                color,exposure=tuple(scene.world.color),scene.view_settings.exposure
                scene.world.color=(.18,.205,.24)
                scene.view_settings.exposure=-.49
                rig.rotation_euler.z=radians(-45)
                render(out/(key+'.png'),528,316,span*.96,.978,.242,8,56)
                camera.data.type='ORTHO'
                scene.world.color,scene.view_settings.exposure=color,exposure
            else:
                render(out/(key+'.png'),528,316,span,1.536 if key=='titan' else .979,.325,7)
    if '--six-suvs' in sys.argv and not skip_gallery:
        for coll in bpy.data.collections:
            coll.hide_render = False
        # Keep the same scale and eye level across both three-quarter views.
        for j,rig in enumerate(fleet.values()):
            rig.location = (5.42*(1-j%3),8.55*(2*(j//3)-1),0)
        scene.view_settings.exposure = -.56
        scene.world.color = (.17,.195,.235)
        folder = out if draft else root/'docs/previews'
        for view,angle in [('front',-37),('rear',143)]:
            for rig in fleet.values():
                rig.rotation_euler.z=radians(angle)
            render(folder/('offroad-six-'+view+'.png'),1500,730,16.5,1.064,.234,4 if draft else 6)
        # Straight sides reveal the wheelbase, overhangs and daylight opening.
        for j,rig in enumerate(fleet.values()):
            rig.rotation_euler.z=radians(-90)
            rig.location=(5.42*(1-j%3),11.72*(2*(j//3)-1),0)
        render(folder/'offroad-six-profile.png',1650,562,16.5,1.018,.12,4 if draft else 6)
        from array import array
        from tempfile import TemporaryDirectory
        # Paired straight elevations at one scale. Keep both camera and
        # lighting fixed when turning the cars around for the second row.
        width,height=1800,278
        sheet=bpy.data.images.new('4x4 elevations',width=width,height=2*height,alpha=False)
        pixels=array('f',[0])*(width*height*8)
        with TemporaryDirectory() as temp:
            for row,angle in enumerate([180,0]):
                for j,rig in enumerate(fleet.values()):
                    rig.rotation_euler.z=radians(angle)
                    rig.location=((2.5-j)*2.694,0,0)
                path=Path(temp)/('elevation'+str(row)+'.png')
                render(path,width,height,16.164,.966,.047,4 if draft else 7)
                tile=bpy.data.images.load(str(path))
                data=array('f',[0])*(width*height*4)
                tile.pixels.foreach_get(data)
                pixels[row*len(data):(row+1)*len(data)]=data
                bpy.data.images.remove(tile)
        sheet.pixels.foreach_set(pixels)
        sheet.filepath_raw=str(folder/'offroad-six-faces.png')
        sheet.file_format='PNG'
        sheet.save()
        bpy.data.images.remove(sheet)
        # Tight crops need independent tiles to avoid overlapping neighbours.
        width,height=528,332
        sheet=bpy.data.images.new('4x4 lamps and rims',width=3*width,height=2*height,alpha=False)
        pixels=array('f',[0])*(width*height*24)
        with TemporaryDirectory() as temp:
            for j,(key,rig) in enumerate(fleet.items()):
                for coll in bpy.data.collections:
                    coll.hide_render=coll.name!=key.upper()
                rig.rotation_euler.z=radians(-54)
                rig.location=(.54*cos(radians(54))-(specs[key]['halfBase']+.37)*sin(radians(54)),0,0)
                path=Path(temp)/(key+'.png')
                # The near tyre projects below the floor at the rig origin.
                # Leave room for its contact patch as well as the high-set lamps.
                render(path,width,height,2.78,.665,.063,4 if draft else 8)
                tile=bpy.data.images.load(str(path))
                data=array('f',[0])*(width*height*4)
                tile.pixels.foreach_get(data)
                for y in range(height):
                    pos=((height*(1-j//3)+y)*3+j%3)*width*4
                    pixels[pos:pos+width*4]=data[y*width*4:(y+1)*width*4]
                bpy.data.images.remove(tile)
        sheet.pixels.foreach_set(pixels)
        sheet.filepath_raw=str(folder/'offroad-six-details.png')
        sheet.file_format='PNG'
        sheet.save()
        bpy.data.images.remove(sheet)
    if subset:
        sys.exit(0)
    for coll in bpy.data.collections:
        coll.hide_render = False
    for rear_view in [True,False]:
        listing = list(touring) if draft else [*blender_wagons.models,*blender_hardtops.models,*touring,'atlas','titan','strata','ibex','bison','lynx',*utvs,*crawlers]
        for j,key in enumerate(listing):
            rig = fleet[key]
            rig.location = ((6.24 if draft else 7.05)*(1-j%3),0 if draft else 15.6*(j//3-(len(listing)//3-1)/2),0)
            rig.rotation_euler.z = radians(134 if rear_view else -47)
        if skip_gallery or (rear_only and not rear_view):
            continue
        filename = 'blender-offroad-rear.png' if rear_view else 'blender-offroad.png'
        render(root/'docs/previews'/filename if not draft else Path('/tmp')/filename,1800,350 if draft else 404*(len(listing)//3),
               19.05 if draft else 21.2,1.02 if draft else 1.15,.245 if draft else .298,4 if draft else 7)
    if not draft:
        bpy.ops.wm.save_as_mainfile(filepath=str(root/'assets/blender/offroad.blend'), compress=True)
        if rear_only or skip_gallery:
            sys.exit(0)


    # Low perspective view of the new bodywork under long strip lights.
    for coll in bpy.data.collections:
        coll.hide_render = coll.name.lower() not in touring
    for i,key in enumerate(touring):
        rig = fleet[key]
        rig.location = (5.46*(1-i),-.5 if i==1 else 0,0)
        rig.rotation_euler.z = radians([-42,-45,-51][i])
    camera.data.type = 'PERSP'
    camera.data.lens = 55
    scene.view_settings.exposure = -.55
    scene.world.color = (.166,.193,.231)
    scene.render.resolution_x, scene.render.resolution_y = (1540,362) if draft else (2280,528)
    scene.cycles.samples = 5 if draft else 14
    camera.location = (0,26.8,5.9)
    aim(camera,(0,0,.913))
    scene.render.filepath = str(Path('/tmp/coachwork.png') if draft else root/'docs/previews/offroad-touring.png')
    bpy.ops.render.render(write_still=True)
