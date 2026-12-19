"""Build reusable mesh inserts in Blender. Game coordinates are X right, Y up, -Z forward."""
import bpy
import json
import sys
from pathlib import Path
from math import sin, cos, pi

sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender_inserts import bake, prism, parts

source, destination = map(Path, sys.argv[sys.argv.index('--') + 1:])
bpy.ops.wm.read_factory_settings(use_empty=True)

# Loft both skins around each section. A pointed end closes as a triangle fan.
profiles = json.loads(source.read_text())
for key, rings in profiles['wings'].items():
    points, faces, previous = [], [], []
    for index, ring in enumerate(rings):
        tip = ring[0] == ring[2]
        row = [len(points) + (0 if tip else i) for i in range(len(ring))]
        points.extend(ring[:1] if tip else ring)
        if previous:
            for i in range(len(row)):
                # Match the diagonal sampled by airframeSurfacePoint and the panel strips.
                a, b, c, d = previous[i-1], previous[i], row[i], row[i-1]
                if a != b:
                    faces.append((a, b, d))
                if c != d:
                    faces.append((b, c, d))
        if not tip and index in (0, len(rings) - 1):
            faces.append(tuple(row))
        previous = row
    bake(key, points, faces, smooth=True, crease=.7)


def loft(name, sections, segments, smooth):
    # Each cross-section is an ellipse with a compressed lower return.
    points, faces = [], []
    for z, w, h, lower, *sink in sections:
        base = sink[0] if sink else 0
        for i in range(segments):
            t = 2 * pi * i / segments
            points.append((w * cos(t), base + (h if sin(t) >= 0 else lower) * sin(t), z))
    for row in range(len(sections) - 1):
        for i in range(segments):
            a, b = row * segments + i, row * segments + (i+1) % segments
            faces.append((a, b, b+segments, a+segments))
    faces.extend([tuple(reversed(range(segments))), tuple(range(len(points)-segments, len(points)))])
    bake(name, points, faces, smooth=smooth)


# Seat fairing blends into the upper fuselage. Separate glazing follows the frame hoops.
loft('saddle', [(-1.16,.045,.02,.32,-.35),(-.91,.53,.033,.95),(-.48,.96,.04,1),
                (0,1.09,.035,1),(.62,.88,.08,1),(.94,.61,.23,.94),
                (1.28,.53,.19,.82),(1.9,.34,.065,.71),(2.45,.075,.02,.31,-.39)], 10, True)
for name, steps, rows in [('glass', 12, 12), ('stealth', 8, 8)]:
    points, faces = [], []
    for j, (z, r, rise) in enumerate(profiles[name]):
        for i in range(steps+1):
            angle = pi*i/steps
            points.append((r*cos(angle), rise*sin(angle), z))
            if i < steps and j < rows:
                a = j*(steps+1)+i
                faces.append((a, a+1, a+steps+2, a+steps+1))
    bake(name, points, faces, smooth=name == 'glass', closed=False)

# Machined wheel lip. Stepped outer shoulder, bright face and recessed inner barrel.
points, faces = [], []
# Use twice as many angular samples. The concealed back of the bead is
# already shaded by the barrel, so keep only the rolled outer section.
for j, (x,r) in enumerate([(.129,.929),(.184,.966),(.173,1.043)]):
    for i in range(48):
        a,b = j*48+i,j*48+(i+1)%48
        points.append((x,r*cos(pi*i/24),r*sin(pi*i/24)))
        if j:
            faces.append((a,b,b-48,a-48))
bake('rim', points, faces, smooth=True, closed=False)

# Radial forgings for the outward face of a wheel. Each station gives depth,
# radius, sweep and half width. Y/Z are fractions of the rim radius. Keep the
# roots clear of the fixed caliper and the tips inside the rolled rim lip.
for style, sections in {
        'classic': [(.141,.19,0,.107), (.163,.54,0,.097), (.158,.97,0,.159)],
        'trail': [(.145,.20,0,.096), (.169,.68,0,.108), (.163,.98,0,.19)],
        'rally': [(.141,.182,0,.093), (.155,.523,.021,.059), (.174,.957,.13,.097)],
        'blade': [(.142,.18,0,.073), (.16,.65,.075,.049), (.166,.96,.27,.114)],
        'fork': [(.138,.18,.03,.04), (.161,.465,.057,.044), (.175,.956,.205,.061)],
        'sport': [(.14,.19,0,.068), (.154,.59,.03,.038), (.166,.97,.07,.072)]
}.items():
    points, faces = [], []
    for j, (x,r,sweep,width) in enumerate(sections):
        for k, (offset,depth) in enumerate([(-.87,-.028),(-1,-.009),(-.61,0),
                                           (.67,0),(1,-.007),(.89,-.028)]):
            a = len(points)
            points.append((x+depth, r, sweep+offset*width))
            if j and k:
                faces.append((a-7,a-1,a,a-6))
    bake('spoke-'+style, points, faces, closed=False, smooth=True, crease=.60)

# Slanted sidewall lettering in a tangent plane, fitted to each tyre at assembly.
# Split D at the counter so the inner opening survives triangulation.
glyphs = [
    [[(0,0),(.59,0),(.82,.21),(.82,.8),(.59,1),(0,1),(.22,.79),(.52,.79),
      (.59,.72),(.59,.28),(.52,.21),(.22,.21)], [(0,0),(.22,.21),(.22,.79),(0,1)]],
    [[(0,1),(0,.18),(.18,0),(.63,0),(.81,.18),(.81,1),(.58,1),(.58,.22),(.23,.22),(.23,1)]],
    [[(.8,1),(.14,1),(0,.85),(0,.52),(.14,.4),(.57,.4),(.57,.21),(0,.21),(0,0),
      (.67,0),(.8,.14),(.8,.47),(.66,.6),(.23,.6),(.23,.79),(.8,.79)]],
    [[(0,1),(0,.78),(.3,.78),(.3,0),(.53,0),(.53,.78),(.83,.78),(.83,1)]],
    [[(0,1),(0,0),(.7,0),(.7,.21),(.23,.21),(.23,1)]],
    [[(0,1),(0,0),(.24,0),(.24,1)]],
    [[(0,0),(.22,0),(.22,.61),(.6,0),(.84,0),(.84,1),(.62,1),(.62,.4),(.24,1),(0,1)]],
    [[(.75,1),(0,1),(0,0),(.75,0),(.75,.2),(.23,.2),(.23,.41),(.68,.41),(.68,.6),
      (.23,.6),(.23,.8),(.75,.8)]]
]
points, faces, cursor = [], [], 0
for glyph in glyphs:
    for path in glyph:
        faces.append(tuple(range(len(points),len(points)+len(path))))
        points.extend((0,y,-cursor-x-.18*y) for x,y in path)
    cursor += max(x for path in glyph for x,y in path)+.13
points = [(x,y,z+(cursor+.05)/2) for x,y,z in points]
bake('tyre-script', points, faces, closed=False)

# A swept mirror cup with a flatter floor, rolled trim and recessed glass.
# The assembly scales in height for low-roof cars and mirrors the whole unit.
def mirror_skin(name, sections):
    vertices, faces = [], []
    for j, (z,rx,ry,dx) in enumerate(sections):
        for i in range(12):
            t = i*pi/6
            x = dx + rx*cos(t)
            # The shell thins to an outboard point and meets a black lower tray.
            y = ry*sin(t)*(1-.19*cos(t)) + .089*x
            if y<0:
                y *= .71
            vertices.append((x,y,z-.165*x))
            if j:
                a,b = j*12+i,j*12+(i+1)%12
                faces.append((a-12,b-12,b,a))
    if name=='mirror-cup':
        faces.append(tuple(reversed(range(12))))
    if name=='mirror-glass':
        faces.append(tuple(range(len(vertices)-12,len(vertices))))
    tray = [i for i in range(len(faces)-1) if i%12>=6] if name=='mirror-cup' else []
    bake(name,vertices,faces,closed=False,smooth=True,crease=.82,accent_faces=tray)

mirror_skin('mirror-cup',[(-.108,.034,.019,-.043),(-.095,.088,.043,-.026),
    (-.077,.122,.059,-.006),(-.028,.151,.074,0),(.021,.148,.076,0),(.052,.137,.072,-.003)])
mirror_skin('mirror-edge',[(.052,.137,.072,-.003),(.062,.132,.068,-.003),
                           (.062,.119,.058,-.003),(.053,.118,.057,-.003)])
mirror_skin('mirror-glass',[(.053,.118,.057,-.003),(.057,.068,.035,-.003)])

# Indicator lens wraps outwards under the painted mirror cap.
points,faces=[],[]
for i,(x,z) in enumerate([(-.055,-.109),(-.014,-.108),(.054,-.103),(.105,-.087),
                           (.133,-.063),(.148,-.031),(.151,.005)]):
    y=.089*x
    points.extend([(x,y+v*(.004 if i in (0,6) else .008),z-.165*x-.002) for v in (-1,1)])
    if i:
        k = i*2
        faces.append((k-2,k-1,k+1,k))
bake('mirror-indicator',points,faces,closed=False,smooth=True)

# Finger well and a return underneath a low arched handle. Normalised
# lengths allow the rear pull to share the front pressing.
points,faces=[],[]
for i,t in enumerate([-.5,-.455,-.318,0,.32,.456,.5]):
    h = (.45 if i in (0,6) else .92 if i in (1,5) else 1)
    for x,y in [(.001,-.021),(.003,-.013),(.005,.017),(.001,.023)]:
        points.append((x,y*h,t))
    if i:
        for j in range(3):
            k=i*4+j
            faces.append((k-4,k-3,k+1,k))
for i,t in enumerate([-.461,-.365,-.214,.214,.365,.461]):
    rise = [.002,.014,.021,.021,.014,.002][i]
    for x,y in [(-.005,-.002),(.004,-.003),(.006,.006),(.003,.011),(-.006,.012)]:
        points.append((rise+x,y,t))
    if i:
        for j in range(4):
            k=28+i*5+j
            faces.append((k-5,k-4,k+1,k))
bake('door-pull',points,faces,closed=False,smooth=True,crease=.763,accent_faces=range(18,len(faces)))

# Projector reflector with an outer rim, polished inner cone and domed lens.
# The light source and the metal reflector share one circular seam.
points, faces = [], []
for j, (depth, radius) in enumerate([(.015,.044),(.022,.046),(.026,.039),
                                    (.022,.031),(.029,.021)]):
    for i in range(12):
        angle = pi*i/6
        points.append((radius*cos(angle), radius*sin(angle), -depth))
        if j:
            a, b = j*12+i, j*12+(i+1)%12
            faces.append((a-12,a,b,b-12))
faces.append(tuple(reversed(range(48,60))))
bake('projector', points, faces, smooth=True, crease=.84, closed=False,
     accent_faces=range(36,len(faces)))

# A shallow, bevelled tail light lens with a raised centre and rounded tips.
# Place stations along the long edge for the wrap around the rear quarters.
points, faces = [], []
for j,x in enumerate([0,.017,.16,.32,.48,.64,.8,.96,.983,1]):
    taper = .57 if j in (0,9) else 1
    for k,(y,z) in enumerate([(-1,.029),(-.78,.042),(.78,.042),(1,.029)]):
        a = len(points)
        points.append((.46*x,.015*y*taper,z-(1-taper)*.019))
        if j and k:
            faces.append((a-5,a-1,a,a-4))
bake('light-guide', points, faces, smooth=True, closed=False, crease=.75)

# A swept front splitter, rising rear vanes and a sculpted rocker with a kick-up.
prism('splitter', [(-1.03,-1.89),(-1.02,-2.18),(-.88,-2.25),(-.45,-2.27),
                   (0,-2.23),(.45,-2.27),(.88,-2.25),(1.02,-2.18),(1.03,-1.89),
                   (.91,-1.96),(.72,-2.08),(-.72,-2.08),(-.91,-1.96)], .387, .446, 1, bevel=.011)
prism('vane', [(.397,1.80),(.355,1.95),(.365,2.19),(.411,2.255),(.5,2.21),(.446,1.96)],
      -.015,.015,0,bevel=.005)
prism('sill', [(.49,-.665),(.40,-.68),(.365,-.54),(.36,.56),(.395,.69),
               (.56,.66),(.47,.39),(.447,-.44)], .954,1.099,0,bevel=.012)
prism('sill-inlay', [(.392,-.56),(.382,.52),(.411,.62),(.49,.63),(.423,.38),(.409,-.49)],
      1.098,1.103,0)
# Tapered rear wing fences keep a thin trailing edge in chase view.
prism('fence', [(-.066,-.15),(-.034,-.19),(.052,-.16),(.117,.16),(.067,.19),(-.048,.14)],
      -.019,.019,0,bevel=.008)

# Stepped bezels. Subdivide long runs so the inserts can wrap the bumper corners.
# The outer flange sinks into the paint. The inner wall rolls back to the dark backing.
def bezel(name, outline, center, inset, depth, rear=False):
    ring = []
    for i, (x, y) in enumerate(outline):
        nx, ny = outline[(i+1) % len(outline)]
        steps = max(1, round(abs(nx-x) / .095))
        ring.extend((x+(nx-x)*j/steps, y+(ny-y)*j/steps) for j in range(steps))
    points, faces = [], []
    for row, (t, z) in enumerate([(0,-.006), (.23,depth*.84), (.54,depth), (1,.006)]):
        for i, (x, y) in enumerate(ring):
            points.append((x + (center[0]-x)*inset[0]*t, y + (center[1]-y)*inset[1]*t,
                           z if rear else -z))
            if row:
                a, b = row*len(ring)+i, row*len(ring)+(i+1)%len(ring)
                face = (a-len(ring), b-len(ring), b, a)
                faces.append(face if rear else face[::-1])
    bake(name, points, faces, smooth=True, closed=False)

# Radiator cassette in a single plane. Scale X and Y at installation.
# The core, rolled reveal and machined rim share a mirrored perimeter.
for name,foot,top,corner in [('gt',.964,.835,.14), ('street',.847,.882,.14),
                            ('work',.954,.95,.126), ('wide',.945,.949,.088)]:
    half=[(1,1-corner*1.35),(1-.18*(1-top),1-corner*.53),
          (1-.52*(1-top),1-corner*.14),(top,1)]
    path = half+[(-x,y) for x,y in reversed(half)]
    heel = [(foot,0),(foot+.021,.017),(foot+.034,.068)]
    path += [(-x,y) for x,y in reversed(heel)] + heel
    points,faces=[],[]
    n=len(path)
    for j,(sx,sy,d) in enumerate([(1.031,1.082,-.004),(1.015,1.054,.028),
                                (1,1.023,.035),(.988,.978,.035),(.968,.918,.012)]):
        points.extend([(x*sx,(y-.5)*sy+.5,-d) for x,y in path])
        if j:
            for k in range(n):
                a,b=j*n+k,j*n+(k+1)%n
                faces.append((a-n,a,b,b-n))
    faces.append(tuple(reversed(range(4*n,5*n))))
    bake('radiator-'+name,points,faces,smooth=True,closed=False,crease=.38,
         accent_faces=range(n,3*n))

# Counterclockwise profiles in XY, right half of the car.
bezel('air-duct', [(.625,.483),(.831,.469),(.881,.518),(.906,.751),(.874,.793),
                   (.727,.773),(.691,.731),(.61,.519)], (.771,.625), (.182,.145), .026)
bezel('lamp-reveal', [(.354,.856),(.83,.848),(.884,.868),(.897,1.004),(.874,1.038),
                      (.345,1.043),(.305,1.018),(.307,.899)], (.61,.949), (.075,.19), .046, True)
# Arched bridge and ears sit between the rotor and the backs of the spokes.
# Cast bridge with a tapered throat, crowned piston housings and rolled
# outer edges. Radial dimensions are normalised to the wheel's bead radius.
points,faces=[],[]
for j,(a,low,high,depth) in enumerate([
    (-.552,.683,.813,.098),(-.458,.567,.866,.108),(-.255,.541,.89,.118),
    (-.123,.598,.873,.113),(.123,.598,.873,.113),(.255,.541,.89,.118),
    (.458,.567,.866,.108),(.552,.683,.813,.098)]):
    for i,(x,r) in enumerate([(.08,low),(.08,high),(depth-.01,high),(depth,high-.032),
                              (depth,low+.026),(depth-.009,low)]):
        points.append((x,r*sin(a),r*cos(a)))
        if j:
            k=j*6+i
            l=j*6+(i+1)%6
            faces.append((k-6,l-6,l,k))
faces.extend([tuple(range(6)),tuple(range(42,48))])
bake('caliper',points,faces,smooth=True,crease=.71)
# Rolled stainless tips with an inner return. Local Z=0 is the dark exhaust throat.
points, faces = [], []
for j, (z, r) in enumerate([(-.13,.071),(.018,.073),(.025,.069),(.025,.061),(.018,.056),(-.007,.056)]):
    for i in range(16):
        angle = pi*i/8
        points.append((r*cos(angle), r*sin(angle), z))
        if j:
            a, b = j*16+i, j*16+(i+1)%16
            faces.append((a-16,b-16,b,a))
bake('tailpipe', points, faces, smooth=True, closed=False)

# Roof accessories. Stations run front to rear in local coordinates above the
# roof edge. The side chamfer carries a thin contrasting band on the luggage pod.
def roof_fairing(name, sections, band=False):
    points, faces, accents = [], [], []
    for row, (z, w, bottom, shoulder, top) in enumerate(sections):
        ring = [(-.88*w,bottom),(.88*w,bottom),(w,shoulder-.009),(w,shoulder),
                (.79*w,top-.007),(0,top),(-.79*w,top-.007),(-w,shoulder),(-w,shoulder-.009)]
        n = len(ring)
        for i,(x,y) in enumerate(ring):
            points.append((x,y,z))
            if row:
                a, b = row*n+i, row*n+(i+1)%n
                if band and i in (2,7):
                    accents.append(len(faces))
                faces.append((a-n,b-n,b,a))
    faces.extend([tuple(reversed(range(n))), tuple(range(len(points)-n,len(points)))])
    bake(name, points, faces, smooth=True, crease=.67, accent_faces=accents)

roof_fairing('summit-pod', [
    (-.51,.19,.108,.129,.146),(-.413,.33,.094,.138,.168),(-.21,.395,.088,.144,.193),
    (.13,.407,.088,.142,.201),(.377,.377,.09,.139,.188),(.51,.318,.102,.137,.169)
], band=True)
roof_fairing('falcon-scoop', [
    (-.177,.212,.019,.066,.091),(-.104,.214,.014,.067,.092),
    (.048,.19,.019,.057,.078),(.204,.132,.013,.035,.051)
])
prism('scoop-inlet', [(-.172,.036),(-.161,.069),(0,.075),(.161,.069),(.172,.036)],
      -.181,-.174,2,bevel=.002)

# NEON. The shell tapers towards the hinge, with a separate folded lid over the lens.
prism('popup-shell', [(1.07,-1.914),(1.334,-1.914),(1.338,-1.86),
                      (1.198,-1.521),(1.093,-1.52)], .435,.827,0,bevel=.012)
prism('popup-lid', [(1.33,-1.939),(1.363,-1.936),(1.37,-1.873),
                    (1.194,-1.487),(1.164,-1.49),(1.335,-1.88)], .421,.841,0,bevel=.009)
# COAST. Taper the rails and lift both ends of the board. The straps sit on
# constant-width sections at the two roof bars. Fins face up for transport.
points, faces = [], []
sections = [(-1.18,.025,.104),(-1.10,.135,.072),(-.91,.231,.028),(-.66,.29,0),
            (-.32,.309,0),(.32,.309,0),(.66,.29,0),(.96,.216,.014),
            (1.10,.159,.032),(1.13,.131,.036)]
for j, (z, width, rocker) in enumerate(sections):
    for i in range(10):
        angle = pi * i / 5
        points.append((width*cos(angle), rocker + .042*sin(angle), z))
        if j:
            a, b = j*10+i, j*10+(i+1)%10
            faces.append((a-10,b-10,b,a))
faces.extend([tuple(reversed(range(10))), tuple(range(len(points)-10, len(points)))])
bake('surfboard', points, faces, smooth=True)
prism('skeg', [(.028,.703),(.131,.831),(.19,.962),(.158,.97),(.107,.91),(.033,.953)],
      -.01,.01,0,bevel=.004)

# DUNE. The skid plate folds up to meet the front bumper.
prism('bash-plate', [(.32,-1.87),(.303,-2.076),(.43,-2.281),(.513,-2.283),
                     (.52,-2.24),(.465,-2.231),(.355,-2.051),(.367,-1.87)], -.656,.656,0,bevel=.012)
# SOLAR. Wrap the shoulder bolsters forward and rake the back towards the hoops.
points, faces = [], []
for j, (y, z, width, wrap) in enumerate([
        (.81,.227,.206,.105),(.96,.266,.243,.14),(1.11,.3,.209,.104),
        (1.234,.332,.258,.09),(1.30,.349,.235,.068),(1.355,.358,.151,.023),
        (1.476,.392,.14,.02),(1.51,.397,.112,.012)]):
    for i, (x, dz) in enumerate([(-1,0),(-.87,-.035),(-.62,0),(0,-.006),(.62,0),
                                 (.87,-.035),(1,0),(.96,.086),(0,.11),(-.96,.086)]):
        points.append((x*width, y, z + dz - wrap * abs(x)**3))
        if j:
            a, b = j*10+i, j*10+(i+1)%10
            faces.append((a-10,b-10,b,a))
faces.extend([tuple(reversed(range(10))), tuple(range(len(points)-10, len(points)))])
bake('bucket', points, faces, smooth=True, crease=.95)
prism('hoop', [(-.244,1.132),(-.225,1.448),(-.18,1.53),(-.093,1.572),(.093,1.572),
               (.18,1.53),(.225,1.448),(.244,1.132),(.182,1.132),(.163,1.434),
               (.13,1.488),(.07,1.511),(-.07,1.511),(-.13,1.488),(-.163,1.434),(-.182,1.132)],
      .54,.616,2,bevel=.016)

# PULSE. Raised induction duct, tapered dorsal fin and overhung wing mounts.
prism('dorsal', [(1.57,.043),(1.772,.043),(1.777,.24),(1.596,1.586),
                 (1.455,1.781),(1.146,1.783),(1.113,.91)], -.029,.029,0,bevel=.012)
prism('wing-hook', [(1.137,1.518),(1.542,1.553),(1.742,1.73),(1.798,1.937),
                    (1.712,1.974),(1.697,1.788),(1.509,1.676),(1.15,1.678)],
      .56,.608,0,bevel=.008)
prism('wing-tip', [(1.565,1.724),(1.72,1.655),(1.818,1.703),(1.874,2.092),
                   (1.79,2.126),(1.595,2.053)], 1.042,1.08,0,bevel=.009)
loft('ram-air', [(-.281,.204,.111,.067),(-.204,.231,.145,.086),(.04,.202,.154,.127),
                 (.329,.157,.109,.194),(.62,.106,.021,.23)], 12, True)
destination.parent.mkdir(parents=True, exist_ok=True)
destination.write_text(json.dumps(parts, separators=(',', ':')) + '\n')
print('Baked', len(parts), 'indexed inserts,', destination.stat().st_size, 'bytes')
