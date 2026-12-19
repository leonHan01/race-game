"""Bake motorcycle parts. Measurements are in the local space of the chassis or hub."""
import bpy
import json
import sys
from pathlib import Path
from math import sin, cos, pi

sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender_inserts import bake, prism, parts

destination = Path(sys.argv[sys.argv.index('--') + 1])
bpy.ops.wm.read_factory_settings(use_empty=True)


def skin(name, rings, crease=.9, accents=()):
    width = len(rings[0])
    points = [p for ring in rings for p in ring]
    faces = [tuple(range(width)), tuple(range(len(points)-width, len(points)))]
    for row in range(len(rings)-1):
        for j in range(width):
            a, b = row*width+j, row*width+(j+1)%width
            faces.append((a,b,b+width,a+width))
    bake(name, points, faces, smooth=True, crease=crease, accent_faces=accents)


# Raised seat cowl and a long, flatter mudguard. The lower seam sits on the subframe.
for name, stations in [
        ('apex-tail', [(.28,.17,.99,1.10),(.5,.21,1.005,1.13),(.72,.233,1.04,1.19),
                       (.85,.237,1.073,1.285),(1.02,.217,1.111,1.327),
                       (1.18,.187,1.15,1.307),(1.276,.159,1.177,1.27)]),
        ('trail-tail', [(.28,.165,.985,1.115),(.61,.2,1.017,1.178),(.85,.19,1.085,1.206),
                        (1.06,.155,1.15,1.26),(1.35,.132,1.223,1.273)])]:
    skin(name, [[(x*w, lo+h*(hi-lo), z) for x,h in
                [(-.68,0),(.68,0),(.96,.31),(1,.6),(.74,.91),(0,1),
                 (-.74,.91),(-1,.6),(-.96,.31)]] for z,w,lo,hi in stations], .8)

prism('undertray', [(.965,.26),(1.09,.78),(1.197,1.224),(1.16,1.266),
                    (1.038,.925),(.912,.532),(.896,.293)], -.147,.147,0,bevel=.012)
prism('plate-stay', [(1.119,1.076),(1.156,1.142),(1.035,1.292),(.91,1.344),
                     (.901,1.316),(1.013,1.239)], -.046,.046,0)
prism('apex-lens', [(.009,1.19),(.149,1.223),(.14,1.251),(.061,1.226),(.009,1.22)],
      1.279,1.307,2,bevel=.004)
prism('trail-lens', [(-.109,1.198),(-.083,1.163),(.083,1.163),(.109,1.198),
                     (.102,1.222),(-.102,1.222)], 1.308,1.346,2,bevel=.005)
# Tapered right swingarm. Ends enclose the pivot pin and rear axle.
prism('swingarm', [(.682,.155),(.647,.476),(.471,1.062),(.405,1.091),
                   (.366,1.031),(.469,.525),(.535,.205)], .139,.21,0,bevel=.013)
prism('swingarm-inset', [(.62,.334),(.597,.467),(.442,.948),(.508,.542),(.562,.334)],
      .209,.214,0)
# Rising side cheeks below the saddle and folded tank shrouds on the enduro.
prism('number-board', [(.953,.201),(1.114,.469),(1.175,.923),(1.088,.851),(.786,.454)],
      .138,.21,0,bevel=.014)
prism('side-stripe', [(.96,.412),(1.133,.768),(1.121,.792),(.896,.46)], .208,.216,0)
prism('shroud', [(1.17,-.647),(1.248,-.33),(1.175,-.075),(.945,.04),(.744,-.176),
                 (.883,-.247),(.935,-.463)], .174,.289,0,bevel=.016)
prism('shroud-stripe', [(1.133,-.577),(1.166,-.446),(.974,-.101),
                        (.905,-.139),(1.082,-.429)], .287,.296,0)
prism('shroud-vent', [(1.063,-.466),(.989,-.406),(.928,-.209)], .288,.296,0)
# A swept cast spoke and the blade-shaped cooling duct at the sport fairing's edge.
prism('spoke', [(.047,-.033),(.111,-.037),(.251,.035),(.251,.074),
                (.121,.003),(.045,.014)], -.033,.033,0)
prism('winglet', [(.266,-.9),(.421,-.814),(.456,-.652),(.322,-.713)], 1.025,1.056,1,bevel=.006)

# Full-face shell. The lower sections extend forward into a squared chin bar.
rings = []
for y,w,front,rear in [(-.183,.112,.232,.066),(-.135,.16,.251,.15),
                       (-.064,.183,.213,.211),(.03,.191,.213,.225),
                       (.094,.177,.182,.213),(.158,.142,.119,.17),
                       (.201,.081,.052,.101),(.212,.036,.015,.05)]:
    rings.append([(w*sin(a*pi/8), y, (rear-front)/2 - (front+rear)/2*cos(a*pi/8))
                  for a in range(16)])
# Use the shell's own polygons for the crown stripe, from the visor to the nape.
stripe = [1]
for row in range(2, 7):
    for col in ([7,8] if row < 4 else [7,8,0,15]):
        stripe.append(2 + row*16 + col)
skin('helmet', rings, 1.08, stripe)

# Unit-length jacket, +Y from hip to neck, +Z towards the rider's back.
# Slant two of the rows to trace a continuous chevron over the shoulder blades.
rings = []
for y,w,d,drop in [(-.108,.145,.109,0),(.05,.188,.131,0),(.14,.186,.135,0),
                   (.44,.206,.146,0),(.729,.247,.161,.194),(.864,.255,.164,.189),
                   (1,.244,.146,.037),(1.1,.122,.096,0)]:
    rings.append([(w*sin(a*pi/8), y-drop*max(0,cos(a*pi/8))**3, d*cos(a*pi/8))
                  for a in range(16)])
panels = [2+row*16+col for row in [1,4] for col in range(16)]
skin('jacket', rings, 1.2, panels)

prism('chin-vent', [(-.074,-.126),(-.055,-.155),(.055,-.155),(.074,-.126),
                    (.046,-.113),(-.046,-.113)], -.253,-.221,2,bevel=.004)
# Rounded tanks with a continuous painted band cut into the side of the shell.
for name, stations in [
        ('ember-tank', [(-.665,.12,.979,1.147),(-.56,.249,.947,1.254),(-.36,.292,.94,1.303),
                        (-.086,.278,.94,1.269),(.126,.205,.988,1.178),(.244,.14,1.017,1.116)]),
        ('iron-tank', [(-.643,.103,1.046,1.167),(-.507,.248,.963,1.26),(-.346,.289,.914,1.278),
                       (-.112,.248,.887,1.17),(.093,.167,.87,1.017),(.19,.122,.866,.961)])]:
    rings = [[(x*w, lo+(hi-lo)*t, z) for x,t in
              [(0,0),(.73,.032),(.96,.17),(1,.44),(.978,.58),(.85,.818),(.53,.961),
               (0,1),(-.53,.961),(-.85,.818),(-.978,.58),(-1,.44),(-.96,.17),(-.73,.032)]]
             for z,w,lo,hi in stations]
    skin(name, rings, .98, [2+i*14+j for i in range(len(rings)-1) for j in (3,10)])

# Cafe racer seat hump. The lower edge meets the flat saddle and frame.
skin('ember-cowl', [[(w*x,1.038+h*t,z) for x,t in [(-.85,0),(.85,0),(1,.25),
                     (.91,.59),(.57,.893),(0,1),(-.57,.893),(-.91,.59),(-1,.25)]]
                    for z,w,h in [(.566,.183,.083),(.666,.21,.206),(.752,.221,.226),
                                  (.903,.209,.186),(1.054,.163,.101),(1.095,.121,.065)]])
prism('ember-cover', [(1.057,.169),(1.056,.684),(.995,.728),(.77,.403),(.794,.254)],
      .126,.204,0,bevel=.016)

# The cruiser mudguard wraps the rear tyre; width narrows at the trailing edge.
rings = []
for i in range(11):
    a = -.99+i*.194
    rings.append([(x*(1-.17*(i/10)**5),.42+r*cos(a),1.03+r*sin(a)) for x,r in
                  [(-.178,.476),(-.185,.502),(-.13,.528),(0,.542),(.13,.528),(.185,.502),(.178,.476),(0,.494)]])
skin('iron-fender', rings, .9)
prism('iron-cover', [(.93,.539),(.943,.11),(.802,.082),(.675,.24),(.729,.492)], .123,.211,0,bevel=.021)

# Touring fairing, smoke screen, side cases and their contrasting lids.
skin('north-nose', [[(x*w,lo+t*(hi-lo),z) for x,t in
                     [(0,0),(.65,.071),(.982,.4),(1,.77),(.761,.961),(0,1),
                      (-.761,.961),(-1,.77),(-.982,.4),(-.65,.071)]]
                    for z,w,lo,hi in [(-1.158,.26,1.046,1.311),(-1.023,.4,.94,1.446),
                                     (-.766,.428,.716,1.471),(-.534,.377,.653,1.302),(-.359,.309,.614,1.119)]])
skin('north-screen', [[(x*w,y,z+.102*x*x+offset) for offset,cols in
                       [(0,range(-4,5)),(.017,range(4,-5,-1))] for i in cols for x in [i/4]]
                      for y,w,z in [(1.31,.342,-1.09),(1.51,.302,-.941),(1.739,.251,-.764),(1.79,.193,-.722)]])
prism('north-case', [(.714,.62),(.682,1.263),(.754,1.393),(1.061,1.398),
                     (1.067,.581),(.773,.55)], .184,.492,0,bevel=.032)
prism('north-lid', [(1.056,.559),(1.056,1.417),(1.15,1.381),(1.195,.64)],
      .173,.506,0,bevel=.017)
prism('north-lamp', [(.026,1.131),(.129,1.125),(.256,1.218),(.246,1.261),(.033,1.21)],
      -1.197,-1.151,2,bevel=.007)
prism('north-fin', [(.575,-.565),(.905,-.782),(1.05,-.739),(.713,-.237),(.503,-.224)],
      .235,.359,0,bevel=.018)

# Boot last relative to the footpeg. A flat sole, instep and padded ankle cuff.
skin('boot', [[(x*w,y,z+t*d) for x,t in
               [(-.68,-.98),(.47,-1),(.91,-.83),(1,-.24),(.81,.31),(.91,.8),
                (.58,1),(-.54,1),(-.88,.8),(-.82,.26),(-1,-.43),(-.92,-.83)]]
              for y,z,w,d in [(-.054,-.038,.084,.172),(-.029,-.038,.09,.179),
                              (.024,-.046,.087,.163),(.065,-.011,.08,.123),
                              (.112,.022,.078,.094),(.157,.019,.083,.093)]],
     .98, [2+i for i in range(12)] + [2+4*12+i for i in range(12)])
# Chamfered, stepped knee sliders. +X faces outward on the right leg.
skin('slider', [[(x,y*k,z*k) for y,z in
                 [(-.084,-.036),(-.061,-.065),(.059,-.075),(.098,-.024),(.078,.052),(.02,.081),(-.057,.052)]]
                for x,k in [(-.061,.79),(-.012,1),(.026,.92),(.044,.67)]], .88,
     [1]+[2+2*7+i for i in range(7)])
# Sculpted helmet exhaust spoiler and inset dark channel on the rear shell.
skin('spoiler', [[(w*x,y-.019*x*x,z-.048*x*x) for w,y,z in
                  [(.144,.112,.143),(.137,.125,.206),(.116,.129,.239),
                   (.116,.104,.239),(.137,.1,.206),(.144,.087,.143)]]
                 for x in (-1,-.58,0,.58,1)], .86)
prism('helmet-vent', [(-.077,.061),(-.051,.036),(.051,.036),(.077,.061),(.058,.078),(-.058,.078)],
      .172,.224,2,bevel=.005)
# Symmetric amber indicator lens in a tapered black shell.
skin('indicator', [[(x,y*h,z*d) for y,z in [(-.8,-1),(.68,-1),(1,-.38),(.92,.86),
                       (.53,1),(-.6,1),(-.96,.52)]]
                   for x,h,d in [(.0,.012,.012),(.038,.013,.011),(.051,.027,.033),
                                 (.118,.024,.031),(.142,.011,.018)]], .85,
     [2+i*7+j for i in (2,3) for j in (3,4,5)])
# Folded heel guard above the right peg. Mirrored for the left foot.
prism('heel-guard', [(.0,-.045),(.093,-.016),(.121,.138),(.099,.154),
                     (.051,.101),(.016,.054)], -.009,.009,0,bevel=.006)
# Low-profile rear rack with a folded lip and grab rails on the touring model.
prism('rack-rail', [(1.14,.679),(1.242,.706),(1.326,1.114),(1.318,1.299),
                    (1.272,1.299),(1.264,1.12),(1.181,.767),(1.128,.74)],
      .213,.253,0,bevel=.009)
# Caliper body fixed to the fork, clear of the rotor's outer edge.
prism('bike-caliper', [(-.021,.142),(-.014,.181),(.034,.205),(.113,.176),
                       (.129,.131),(.103,.099),(.078,.102),(.039,.131)],
      .072,.115,0,bevel=.008)

destination.write_text(json.dumps(parts, separators=(',', ':')) + '\n')
print('Baked', len(parts), 'bike inserts,', destination.stat().st_size, 'bytes')
