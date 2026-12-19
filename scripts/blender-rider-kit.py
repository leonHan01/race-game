"""Build editable downhill equipment, or export the edited .blend to indexed Y-up patches."""
import json
import sys
from math import cos, sin, pi
from pathlib import Path

import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
player = '--player' in args
destination, *source = map(Path, [arg for arg in args if arg != '--player'])
palette = dict(paint='dedbd0', accent='d77c35', suit='213340', rubber='101a24',
               trim='788e9c', chalk='f2f3e9', panel='354e60', lens='24607c')
materials = {}


class Pattern:
    """Each piece uses a local joint origin. Placement in the fitting scene is for inspection."""
    def __init__(self):
        self.points, self.faces, self.finishes = [], [], []

    def grid(self, rows, finish, closed=False, reverse=False, caps=False):
        first = len(self.points)
        count = len(rows[0])
        for j, row in enumerate(rows):
            assert len(row) == count
            base = len(self.points)
            self.points.extend((x, -z, y) for x, y, z in row)
            if j:
                for i in range(count if closed else count - 1):
                    a, b = base + i, base + (i + 1) % count
                    face = (a-count, a, b, b-count)
                    self.faces.append(face[::-1] if reverse else face)
                    self.finishes.append(finish(j-1, i) if callable(finish) else finish)

        if caps:
            # Cuffs and hip sockets are exposed at the extremes of the crouch.
            # Fan triangulation also avoids thin slivers when quantizing small caps.
            for start, end in [(first, False), (base, True)]:
                center = len(self.points)
                self.points.append(tuple(sum(axis)/count for axis in zip(*self.points[start:start+count])))
                for i in range(count):
                    tri = (center, start+i, start+(i+1)%count)
                    self.faces.append(tri[::-1] if end else tri)
                    self.finishes.append(caps)

    def object(self, name, position):
        mesh = bpy.data.meshes.new(name)
        if player and name in ('shell', 'visor'):
            # Keep the lens and gasket concentric, with a less bulbous crown.
            self.points = [(.92*x, .938*y, .94*z) for x,y,z in self.points]
        mesh.from_pydata(self.points, [], self.faces)
        assert not mesh.validate(), name
        mesh.update()
        finishes = list(dict.fromkeys(self.finishes))
        for role in finishes:
            mesh.materials.append(materials[role])
        for face, role in zip(mesh.polygons, self.finishes):
            face.material_index = finishes.index(role)
            face.use_smooth = True
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        obj.location = position
        obj['joint'] = name
        if player and name in ('shell', 'visor', 'shoe', 'jacket'):
            subdiv = obj.modifiers.new('Contour refinement', 'SUBSURF')
            subdiv.levels = subdiv.render_levels = 1
            subdiv.use_limit_surface = False
            subdiv.boundary_smooth = 'PRESERVE_CORNERS'
        return obj


def helmet():
    lid, glass = Pattern(), Pattern()
    # Sections in millimetres. The chin extends ahead of the lens, the tail
    # rises above the collar and flattens into a short aerodynamic lip.
    profiles = [
        (-128, 61, 123, 48, 45), (-119, 88, 156, 76, 49),
        (-113, 94, 166, 84, 48), (-104, 102, 170, 98, 46),
        (-83, 116, 164, 122, 35), (-57, 123, 148, 146, 25),
        (-34, 126, 142, 163, 19), (-17, 127, 143, 179, 17),
        (0, 127, 144, 183, 13), (10, 127, 144, 183, 13),
        (21, 126, 143, 176, 12), (52, 122, 138, 159, 10),
        (77, 113, 125, 142, 8), (106, 93, 106, 117, 6),
        (129, 64, 76, 87, 4), (142, 30, 39, 51, 2), (145, 2, 2, 7, 0)]
    def section(t, y, w, front, rear, rise):
        c = cos(t)
        z = -front*c if c >= 0 else rear*(-c)**1.15
        return w*sin(t)/1000, (y + rise*(1-c)/2)/1000, z/1000

    def finish(row, col):
        k = min(col, 31-col)
        if row == 0 or (row in (5, 6) and k >= 10):
            return 'rubber'
        if row == 1 or (row == 8 and k >= 9):
            return 'accent'
        if row in (2, 3) and k < 2:
            return 'rubber'
        if row in (7, 9) and k >= 10:
            return 'suit'
        if row >= 10 and (k >= 15 or (row >= 12 and k < 1)):
            return 'accent'
        if not player and row in (11, 12, 13) and k in (10, 11):
            return 'suit'
        return 'paint'

    lid.grid([[section(i*pi/16, *p) for i in range(32)] for p in profiles], finish, True)
    # Rubber gasket and face shield share the same swept edge at the temples.
    def shield(t, y, w, depth):
        a = 1.62*t
        return (w*sin(a)/1000, (y + (8 - y*.43)*t*t)/1000, -depth*cos(a)/1000)
    outline = [(-68, 129, 159), (-55, 132, 161), (-24, 135, 165),
               (20, 135, 164), (55, 128, 151), (68, 123, 146)]
    lid.grid([[shield(i/15, *p) for i in range(-16, 17)] for p in outline], 'rubber')
    lens = [(-55, 134, 164), (-24, 137, 168), (10, 137, 168),
            (37, 134, 162), (55, 131, 154)]
    glass.grid([[shield(i/15, *p) for i in range(-15, 16)] for p in lens], 'lens')
    # Flush visor pivots with a machined edge, swept side flash and chin louvers.
    for side in (-1, 1):
        lid.grid([[(side*x/1000, .004 + r*sin(i*pi/8)/1000, .015 + r*cos(i*pi/8)/1000)
                   for i in range(16)] for x, r in [(125, 30), (137, 28), (140, 23), (141, 14), (142, 10), (142, .5)]],
                 lambda j, i: ['rubber', 'panel', 'rubber', 'accent', 'trim'][j], True, side < 0)
        lid.grid([[(side*x/1000, (y+dy)/1000, z/1000) for x,y,z in
                   [(132,-35,-24), (129,-29,12), (123,-16,47), (110,-4,83), (88,7,115)]]
                  for dy in (0, 11)], 'accent', reverse=side < 0)
        for x in (10, 23):
            lid.grid([[(side*u/1000, y/1000, (-172 + u*.17 + (y+103)*.25)/1000)
                       for u in (x, x+5)] for y in (-102, -85)], 'trim', reverse=side < 0)
    lid.faces.append(tuple(reversed(range(len(profiles)*32-32, len(profiles)*32))))
    lid.finishes.append('accent')
    if player:
        # Inset intake rims sweep over the crown and follow the curvature of
        # the tail. Lift the centre rib above the shell to catch the rim light.
        for side in (-1, 1):
            def scoop(t, j, lift):
                x,y,z = section(t,*profiles[j])
                return side*x*(1+lift*.004), y+lift*.00075, z*(1+lift*.004)
            for start, end, mid, width in [(10,14,2.18,.16),(8,11,2.78,.14)]:
                lid.grid([[scoop(mid+width*u,j,amount if j not in (start,end) else -1)
                           for u,amount in [(-1,-2),(-.91,3),(-.73,6),(-.57,3),(.57,3),(.73,6),(.91,3),(1,-2)]]
                          for j in range(start,end+1)],
                         lambda j,i: 'rubber' if i==3 else 'trim' if i in (2,4) else 'suit',
                         reverse=side < 0)
        # Rear exhaust lip above the dark horizontal gasket.
        lid.grid([[section(pi+i*.07,y,128,144,d,13) for i in range(-10,11)]
                  for y,d in [(0,180),(1,186),(4,191),(7,191),(9,187),(10,180)]],
                 lambda j,i: 'accent' if j in (2,3) else 'rubber')
    lid.object('shell', (0, 0, 1.47))
    glass.object('visor', (0, 0, 1.47))


def leathers():
    top = Pattern()
    # Continuous chest, stretch gussets, rising shoulder yoke and collar.
    rings = [(-32,127,94), (22,143,107), (49,142,106), (60,139,104),
             (98,141,105), (161,156,111), (214,179,119), (239,191,121),
             (263,198,122), (272,201,122), (298,205,118), (335,200,110),
             (357,174,101), (388,90,79), (399,77,71), (418,75,68)]
    def panel(j, i):
        k = min(i, 31-i)
        if j in (0, 1, 13, 14) or (5 <= k <= 9 and j < 11):
            return 'rubber' if j != 13 else 'accent'
        if j in (2, 7) or (k in (4, 10) and 4 <= j <= 6):
            return 'accent'
        if j == 8 or (k in (4, 10) and j >= 10):
            return 'suit'
        if j in (3, 4):
            return 'panel'
        return 'paint'

    def surface(t, j, y, w, d):
        lift = (1-abs(cos(t))**3) * (34 if 6 <= j <= 9 else 16 if j in (5, 10) else 0)
        return sin(t)*w/1000, (y+lift)/1000, -cos(t)*d/1000
    top.grid([[surface(i*pi/16,j,*p) for i in range(32)] for j,p in enumerate(rings)], panel, True)
    # Front zip and leather piping.
    top.grid([[(x/1000,y/1000,-(d+2)/1000) for x in (-8,-3,3,8)] for y,w,d in rings[3:]],
             lambda j,i: 'trim' if i == 1 else 'rubber')
    for start in (54, 70, 86):
        top.grid([[(x/1000, y/1000, (-123 + .00155*x*x + (y-301)*.18)/1000)
                   for x in (start + shift, start + shift + 10)]
                  for y, shift in [(301,0), (323,9)]], 'suit')
    top.grid([[(x/1000,y/1000,-d/1000) for x in (-5,5)]
              for y,d in [(327,118), (352,109)]], 'accent')
    # One integrated dorsal protector. The raised centre carries a race number.
    back = [(81,45,108), (102,67,119), (134,81,128), (155,92,135),
            (174,97,143), (245,109,151), (302,111,151), (328,99,143),
            (340,89,139), (358,66,124), (374,34,103)]
    top.grid([[(w*t/1000,y/1000,(d-(d-82)*abs(t)**3)/1000)
               for t in (-1,-.88,-.77,-.53,-.23,0,.23,.53,.77,.88,1)] for y,w,d in back],
             lambda j,i: 'rubber' if i in (0,9) else 'accent' if j in (2,7) or i in (1,8)
             else 'panel' if j in (0,3,8) else 'suit', reverse=True)
    # Stencil strokes, conforming to the central panel. Read from behind.
    def stencil(x, y):
        x += (y-248)*.15
        depth = 151 - max(245-y, 0)*8/71
        return x/1000, y/1000, (depth + 2 - (depth-82)*abs(x/109)**3)/1000

    def stroke(rows):
        top.grid([[stencil(a+(b-a)*i/5, y) for i in range(6)]
                  for y,a,b in rows], 'chalk', reverse=True)
    stroke([(201,-61,-4), (218,-61,-4)])
    stroke([(218,-61,-40), (233,-44,-22), (248,-22,-3), (276,-22,-3)])
    stroke([(276,-57,-3), (292,-57,-3)])
    stroke([(201,5,26), (226,17,38), (251,30,50), (276,42,62)])
    stroke([(276,7,62), (292,7,62)])
    top.object('jacket', (0, 0, .94))


def boot():
    shoe = Pattern()
    # Broad toe box, rolled sole, arch and raised heel counter.
    profile = [(-50,50,140,91), (-45,57,151,101), (-36,59,153,103), (-20,59,153,103),
               (-15,57,152,101), (1,56,145,99), (18,51,124,93), (34,47,69,88),
               (59,44,25,85), (76,42,13,80), (79,35,5,72)]
    def point(t,y,w,f,b):
        c = cos(t)
        z = (-(f+16)*c if c > 0 else (b-16)*(-c)) + 16
        lift = max(0, -z-95)*.22
        return sin(t)*w*(1+.13*c)/1000, (y+lift)/1000, z/1000
    def finish(j,i):
        k = min(i,23-i)
        if j < 2 or j in (4,9) or k < 3 and j == 5:
            return 'rubber'
        if j == 2 or j == 8 and k > 6:
            return 'chalk'
        if j == 3 or j == 7 and k >= 9:
            return 'accent'
        return 'panel' if j == 6 and k > 4 else 'suit'
    shoe.grid([[point(i*pi/12,*p) for i in range(24)] for p in profile],finish,True)
    shoe.faces.append(tuple(range(24)))
    shoe.finishes.append('rubber')
    for s in (-1,1):
        shoe.grid([[(s*x/1000,(y+a)/1000,z/1000) for x,y,z in [(48,-10,-75),(56,-6,-42),(56,7,-7),(50,25,26),(45,36,53)]]
                   for a in (0,11)], 'accent', reverse=s < 0)
    for i in range(4):
        shoe.grid([[(x/1000,(27+6*i+a*2)/1000,(-104+18*i+a*7)/1000) for x in (-25,25)]
                   for a in (0,1)], 'trim', reverse=True)
    shoe.object('shoe', (.12, 0, .065))


def tailored(piece, rings, count, dye, detail=None, ends='rubber'):
    """Limb sections along the IK bone in mm. Offsets shift the muscle, not the joint."""
    rows = []
    for j, (height, width, depth, offset) in enumerate(rings):
        row = []
        for i in range(count):
            t = i * 2*pi/count
            y, w, d = detail(j, t, height, width, depth) if detail else (height, width, depth)
            row.append((w*sin(t)/1000, y/1000, (offset-d*cos(t))/1000))
        rows.append(row)
    piece.grid(rows, dye, True, caps=ends)


def limb_panels():
    thigh, calf, arm, shoulder, waist = [Pattern() for _ in range(5)]
    # Fit the proximal end into the hip cup. Broader quadriceps, narrowed
    # hamstrings at the bend and an angled elastic band above the kneecap.
    def thigh_dye(j, i):
        # Continuous stretch fabric from the seat to the knee. Keep the
        # contrasting stripe on the outside of the leg, clear of the hinge.
        if 5 <= j < 13 and 5 <= i <= 9:
            return 'accent' if j == 12 else 'paint' if 6 <= i <= 8 else 'panel'
        return 'suit'
    def bias(j, t, y, w, d):
        angle = min(1, j/6, max(0, (16-j)/3))
        return y + angle*(18*cos(t) + 14*sin(t)), w, d
    tailored(thigh, [(-72,9,11,0),(-60,44,51,2),(-32,69,77,6),(1,79,88,7),
                    (35,83,95,6),(62,84,98,3),(96,84,97,-1),(136,82,94,-6),
                    (175,79,88,-9),(215,75,82,-10),(249,70,76,-9),(266,68,74,-8),
                    (288,65,70,-6),(298,64,68,-5),(327,60,65,-4),(346,58,62,-2),
                    (357,57,61,-1),(385,55,58,0),(410,53,56,0)], 32, thigh_dye, bias)
    # The calf peaks behind the shin, then tapers around the Achilles tendon.
    def shin_dye(j, i):
        k = min(i, 27-i)
        if j >= 14:
            return 'rubber'
        if j == 11:
            return 'accent'
        if k < 4 and 3 <= j < 11:
            return 'paint'
        return 'panel' if k > 10 and 4 <= j < 10 else 'suit'
    tailored(calf, [(0,55,57,0),(41,57,60,1),(61,59,63,3),(84,61,67,5),
                    (106,62,70,9),(124,63,72,11),(147,63,72,12),(176,60,67,11),
                    (212,54,59,9),(244,48,52,8),(273,44,48,6),(294,42,45,5),
                    (301,41,44,4),(318,40,43,3),(330,39,42,2),(347,39,42,1),
                    (363,40,42,0),(380,40,42,0),(390,39,41,0),
                    (402,37,39,0),(414,30,31,0),(423,19,19,0),(427,6,6,0)], 28, shin_dye)
    def gauntlet(j, i):
        if j >= 12:
            return 'rubber'
        if j == 11:
            return 'accent'
        if min(i, 23-i) < 5 and 3 <= j < 10:
            return 'paint' if j < 8 else 'panel'
        return 'suit'
    tailored(arm, [(0,36,38,0),(24,39,41,1),(35,41,44,1),(46,43,46,1),
                   (61,46,48,1),(78,47,49,0),(98,46,47,-1),(122,43,44,-3),
                   (155,38,40,-4),(170,36,38,-4),(198,32,35,-3),(221,30,33,-1),
                   (233,29,32,0),(240,29,32,0),(258,28,31,0),(280,27,30,0)], 24, gauntlet)
    def sleeve(j, i):
        if j == 9:
            return 'accent'
        if j >= 10:
            return 'suit'
        return 'paint'
    # The deltoid blends into the shoulder yoke. Protection sits under the
    # leather instead of a second rigid plate attached to the upper arm.
    tailored(shoulder, [(-55,6,7,0),(-49,32,34,0),(-35,48,50,0),(-18,57,59,0),
                        (2,62,64,0),(26,63,65,0),(48,61,63,1),(72,57,59,2),
                        (94,54,57,2),(109,52,56,2),(119,51,55,2),(147,50,54,3),
                        (176,48,52,3),(203,44,48,2),(236,39,43,1),(260,36,39,0),
                        (290,35,37,0)], 24, sleeve, ends='paint')
    # A wider saddle around the femur roots tapers to a continuous waistband.
    def saddle(j, t, y, w, d):
        side = abs(sin(t))
        return y - 21*side*side*max(0,1-j/9), w, d
    tailored(waist, [(-108,49,55,6),(-100,102,80,10),(-88,136,97,14),(-68,158,110,16),
                     (-49,170,115,16),(-28,172,116,15),(-11,167,114,12),(4,158,111,10),
                     (19,149,108,9),(28,142,105,8),(37,136,103,7),(48,130,100,5),
                     (59,124,97,3),(74,108,83,1),(86,70,61,0),(91,31,30,0)],
             36, lambda j,i: 'rubber' if j >= 12 else 'suit', saddle)
    for piece, name, location in [(waist,'pelvis',(0,0,.89)), (thigh,'thigh',(.38,0,.91)),
                                  (calf,'shin',(.38,0,.39)), (arm,'forearm',(-.4,0,.88)),
                                  (shoulder,'upper',(-.4,0,1.24))]:
        obj = piece.object(name, location)
        if name != 'pelvis':
            obj.rotation_euler.y = pi


def pads():
    # The joint frame bisects the two limb segments. A tapered neoprene
    # sleeve bridges their ends, with the shell flush on the extensor side.
    for name, r, h, position in [('knee', 62, 84, (.38,0,.495)), ('elbow', 41, 59, (-.4,0,.98))]:
        piece = Pattern()
        profile = [(-1,.57),(-.91,.81),(-.79,.91),(-.57,.97),(-.30,.995),
                   (0,1),(.28,1),(.53,.99),(.69,.97),(.80,.90),(.91,.75),(1,.52)]
        tailored(piece, [(y*h, radius*r, radius*r*1.045, 0) for y,radius in profile],
                 24, 'suit', ends='suit')
        def point(t, scale, rise):
            # Wrap the rim around the joint rather than capping it with a flat disk.
            y = -cos(t)*scale
            x = sin(t)*scale*(1-.13*y)
            z = 1.21 + rise - .40*x*x - .26*y*y
            return (.87*r*x/1000, .91*h*y/1000, -r*z/1000)
        rings = [(1.08,-.28),(1.06,-.13),(1.02,-.02),(.98,.015),(.92,.02),
                 (.88,.012),(.83,.016),(.73,.024),(.52,.029),(.25,.032),(.08,.033)]
        def finish(j, i):
            if j < 3:
                return 'rubber'
            if j == 4 and 10 <= i <= 17:
                return 'accent'
            return 'panel' if j < 6 else 'suit'
        piece.grid([[point(i*pi/14,s,z) for i in range(28)] for s,z in rings], finish, True)
        center = len(piece.points)
        piece.points.append((0, 1.243*r/1000, 0))
        for k in range(28):
            piece.faces.append((center-28+(k+1)%28, center-28+k, center))
            piece.finishes.append('suit')
        obj = piece.object(name, position)
        obj.rotation_euler.y = pi


def glove():
    hand = Pattern()
    # +Y is the back of the hand, fingers run along -Z. The 45 mm palm
    # contact plane and wrist centre are the same as in the IK solver.
    def section(rows, n, dye):
        hand.grid([[((cx+w*sin(a))/1000, (cy-h*cos(a))/1000, -length/1000)
                    for a in [2*pi*i/n for i in range(n)]] for length,cx,cy,w,h in rows], dye, True, caps='suit')
    section([(-60,0,0,10,10),(-57,0,0,28,26),(-54,0,0,33,31),(-44,0,0,35,32),
             (-39,0,0,34,31),(-36,0,0,33,30),(-23,0,0,36,30),(-11,0,0,40,31),
             (1,0,0,43,30),(12,0,0,44,28),(24,0,0,43,24),(32,0,0,40,20),
             (38,0,0,34,16),(42,0,0,10,7)], 24,
            lambda j,i: 'accent' if j == 3 else 'rubber' if j < 6 else 'suit')
    for k, tip in enumerate([75,82,79,69]):
        x = 30-20*k
        section([(15,x*.88,6,11,15),(26,x*.95,6,11,16),(32,x,7,10.4,16),
                 (39,x,6,10,15),(44,x,5,9.7,14),(47,x,4,9.6,13),
                 (tip-17,x,0,9.7,12),(tip-12,x,-1,9.4,11),(tip-5,x,-3,8.6,10),
                 (tip-1,x,-4,5,6),(tip,x,-4,.4,.4)], 12,
                lambda j,i: 'rubber' if j in (4,6) else 'panel' if j<4 and 3<=i<=8 else 'suit')
    section([(-29,24,0,10,13),(-12,35,0,15,18),(0,41,-3,15,17),(15,45,-6,14,16),
             (23,45,-7,13,14),(34,43,-9,12,12),(40,41,-10,9,9),(43,40,-10,1,1)], 14,
            lambda j,i: 'rubber' if j==3 else 'suit')
    section([(-17,0,21,26,7),(-13,0,23,36,10),(-6,0,24,38,11),(7,0,24,38,11),
             (13,0,23,35,10),(16,0,20,30,8)], 20, 'accent')
    tailored(hand,[(-45,.4,.4,-12),(-45,37,37,-12),(-44,40,40,-12),(-42,41,41,-12),
                   (-34,42,42,-12),(-31,43,43,-12),(-26,43,43,-12),(-21,37,37,-12),
                   (-18,1,1,-12)], 28, lambda j,i:'paint' if j<5 else 'rubber', ends='paint')
    hand.object('glove',(-.4,0,.525))


def export(obj):
    mesh = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    mesh.calc_loop_triangles()
    groups = {}
    for tri in mesh.loop_triangles:
        if tri.area < 1e-10:
            continue
        role = mesh.materials[tri.material_index].name
        assert role in palette, role
        ids, p, n, idx = groups.setdefault(role, ({}, [], [], []))
        for loop in tri.loops:
            point = mesh.vertices[mesh.loops[loop].vertex_index].co
            normal = mesh.corner_normals[loop].vector
            pos = tuple(round(x*100000) for x in (point.x, point.z, -point.y))
            direction = tuple(round(x*32767) for x in (normal.x, normal.z, -normal.y))
            if (pos, direction) not in ids:
                ids[pos, direction] = len(ids)
                p.extend(pos)
                n.extend(direction)
            idx.append(ids[pos, direction])
    return [dict(role=k, p=p, n=n, i=i) for k, (_,p,n,i) in groups.items()]


if not bpy.data.filepath:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for role, rgb in palette.items():
        mat = bpy.data.materials.new(role)
        mat.diffuse_color = (*[(c/255/12.92 if c < 11 else ((c/255+.055)/1.055)**2.4)
                               for c in bytes.fromhex(rgb)], 1)
        materials[role] = mat
    helmet()
    leathers()
    boot()
    if player:
        limb_panels()
        pads()
        glove()
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                space = area.spaces.active
                space.shading.color_type = 'MATERIAL'
                space.overlay.show_floor = False
                space.region_3d.view_location = (0,0,1.25)
                space.region_3d.view_distance = 1.45
                space.region_3d.view_rotation = Vector((-.6,1,-.2)).to_track_quat('-Z','Y')
    if source:
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str(source[0].resolve()), compress=True)

parts = {obj['joint']: export(obj) for obj in bpy.context.scene.objects if 'joint' in obj}
base = {'shell', 'visor', 'jacket', 'shoe'}
extra = {'thigh', 'shin', 'forearm', 'upper', 'pelvis', 'knee', 'elbow', 'glove'}
assert set(parts) == (base | extra if player else base), 'Use --player for the detailed rider'
destination.write_text(json.dumps(parts, separators=(',', ':'))+'\n')
print('Rider kit:', {key: sum(len(p['i'])//3 for p in group) for key, group in parts.items()})
