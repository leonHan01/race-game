"""Four-door 4x4s, in metres from the axle plane. See blender-offroad.py --wagons."""
from math import pi, cos, sin
import __main__ as b
import blender_4x4_lights as lights
import blender_4x4_panels as panels
from __main__ import (box, tube, rings, rail, belt, steps, lettering, slab,
                      black, dark, silver, nickel, white, red, led, amber, alloy,
                      glass, ruby, skirt, chrome)
from blender_hardtops import fenders, greenhouse, sides, spare_carrier, recovery_points

# Half-width, belt, roof, windscreen foot and header, posts, rear rake, roof inset.
models = {
    'g63':         (.923, .888, 1.468, -.889, -.721, (.268,1.193), .033, .062),
    'defender':    (.968, .912, 1.445, -1.006, -.589, (.302,1.272), .082, .107),
    'landcruiser': (.967, .876, 1.381, -1.009, -.41, (.291,1.275), .285, .153),
}


def side_pipes(s,ports):
    # Heat shield and paired rolled outlets below the running board.
    x,y=ports['x'],ports['y']
    box(black,(s*(x-.17),y+.023,sum(ports['z'])/len(ports['z'])),(.313,.117,.343),.018)
    for z in ports['z']:
        tube(dark,(s*.386,y,z),(s*(x-.07),y,z),.051,16)
        for mat,profile in [(alloy,[(-.113,.054),(-.019,.054)]),
                            (chrome,[(-.019,.054),(-.006,.058),(0,.054),(0,.046)]),
                            (dark,[(0,.046),(-.072,.045)])]:
            b.patch(mat,[[(s*(x+offset),y+.77*r*cos(a),z+r*sin(a))
                           for a in steps(0,2*pi,24)] for offset,r in profile])


def badge(x, y, z, radius, direction):
    # Three tapered spokes set into a bright ring.
    for mat,scale,d in [(chrome,1,.009),(dark,.88,.012)]:
        tube(mat,(x,y,z),(x,y,z+direction*d),radius*scale,40)
    for a in steps(0,2*pi,3)[:-1]:
        slab(nickel,[(x+radius*(u*cos(a)+v*sin(a)),y+radius*(v*cos(a)-u*sin(a)),z+direction*.013)
                     for u,v in [(-.122,0),(0,.957),(.122,0),(0,-.14)]],(0,0,direction*.006))


def hood(w,h,front):
    def crown(u,t):
        if b.key=='g63':
            # The central engine cover meets the flat tops of the two wings.
            return .062*(1-b.ease((u-.532-.068*t)/.115))+.009*(1-u*u)-.03*u**12
        if b.key=='landcruiser':
            channel=b.ease((u-.295-.092*t)/.129)
            return .059*channel+.012*(1-u*u)-.021*u**3-.094*u**10
        return .026*(1-u*u)+.023*b.ease((u-.443)/.159)-.065*u**9
    panels.bonnet(w,h,front,crown,[
        (-.038,.084,-.001),(-.03,.059,.017),(.013,.036,.031),
        (.102,.019,.037),(.262,.009,.046),(.61,.013,.061),
        (.871,.023,.071),(1,.042,.045)])
    panels.front_panel(w-.008,h,.027 if b.key=='g63' else .061)
    if b.key=='g63':
        for sign in sides:
            rail(black,[(sign*(w-inset)*(.65+.068*t),h+rise,mix_z)
                        for t,inset,rise,mix_z in [
                            (0,.041,.033,-b.nose+.023),(.262,.009,.05,-b.nose+.326),
                            (.61,.013,.066,-b.nose+.766),(.871,.023,.073,front-.162),
                            (1,.042,.049,front)]],.005,6)


plates = dict(g63='G 63',defender='110',landcruiser='LC 300')


def plate(y,z,direction):
    box(black,(0,y,z),(.467,.132,.019),.009)
    box(white,(0,y,z+direction*.012),(.429,.098,.009),.004)
    lettering(plates[b.key],.074,black,lambda u,v:(direction*u,y+v,z+direction*.018))


def amg_bumper(w):
    f=-b.nose
    belt(b.paint,[(.073,w-.106,f-.094,f+.152),(.119,w+.011,f-.153,f+.161),
                  (.358,w+.019,f-.141,f+.164),(.428,w-.038,f-.063,f+.151)],.022)
    box(dark,(0,.249,f-.144),(1.061,.242,.059),.027)
    for x in steps(-.465,.465,14):
        box(alloy,(x,.254,f-.175),(.012,.186,.013),.003)
    for sign in sides:
        # Deep side ducts with a painted divider and a bright lower return.
        outline=[(.552,.141),(.801,.141),(.862,.184),(.862,.334),(.817,.383),(.606,.383)]
        slab(skirt,[(sign*x,y,f-.17) for x,y in outline],(0,0,.082),.012)
        for y in [.201,.253,.305]:
            box(alloy,(sign*.726,y,f-.174),(.228,.013,.018),.004)
        rail(chrome,[(sign*x,y,f-.183) for x,y in outline[:4]],.012)
        box(nickel,(sign*.72,.258,f-.188),(.238,.023,.025),.008)
    belt(silver,[(.063,.419,f-.135,f+.018),(.113,.556,f-.188,f+.021),
                 (.146,.571,f-.174,f+.026)],.012)
    plate(.248,f-.188,-1)


def defender_bumper(w):
    f=-b.nose
    belt(skirt,[(.097,w-.161,f-.049,f+.14),(.184,w+.008,f-.122,f+.172),
                (.422,w+.014,f-.126,f+.181),(.484,w-.015,f-.043,f+.154)],.028)
    box(b.paint,(0,.481,f-.062),(1.822,.127,.091),.035)
    belt(silver,[(.059,.453,f-.037,f+.089),(.167,.679,f-.156,f+.097),
                 (.371,.829,f-.158,f+.101),(.406,.788,f-.148,f+.104)],.016)
    rings(skirt,[[(-x,y,f-.17),(x,y,f-.17),(x,y,f-.135),(-x,y,f-.135)]
                 for x,y in [(.476,.166),(.623,.338),(.596,.365)]],.011)
    for i in range(3):
        box(alloy,(0,.204+i*.057,f-.174),(1+i*.081,.014,.018),.004)
    for sign in sides:
        box(black,(sign*.804,.306,f-.142),(.212,.106,.062),.021)
        box(led,(sign*.811,.31,f-.177),(.123,.023,.01),.004)
        box(dark,(sign*.366,.134,f-.133),(.132,.026,.029),.008)
    plate(.268,f-.19,-1)


def cruiser_bumper(w):
    f=-b.nose
    belt(b.paint,[(.065,w-.182,f-.052,f+.153),(.142,w-.052,f-.13,f+.184),
                  (.373,w+.008,f-.12,f+.178),(.611,w-.014,f-.054,f+.169),
                  (.673,w-.039,f-.026,f+.153)],.025)
    belt(skirt,[(.052,.691,f-.092,f+.117),(.104,.848,f-.15,f+.122),
                (.145,.813,f-.153,f+.128)],.012)
    box(skirt,(0,.206,f-.137),(1.201,.143,.039),.016)
    for y in [.175,.221]:
        box(alloy,(0,y,f-.161),(1.066,.015,.016),.006)
    for sign in sides:
        # Taper the air curtains into the lower fog lamp pockets.
        outline=[(.616,.184),(.808,.185),(.847,.261),(.826,.312),(.765,.334),
                 (.742,.607),(.636,.615)]
        slab(skirt,[(sign*x,y,f-.145) for x,y in outline],(0,0,.124),.011)
        rail(nickel,[(sign*x,y,f-.158) for x,y in outline[:5]],.009)
        for y in steps(.371,.561,4):
            box(alloy,(sign*.684,y,f-.148),(.089,.012,.017),.004)
        box(led,(sign*.717,.264,f-.155),(.126,.027,.015),.006)
    plate(.334,f-.162,-1)


def gate(w,h):
    t=b.tail
    panels.tail_skin(w,h)
    panels.rear_bumper(w)
    recovery_points(w)
    # The Cruiser has its own stop lamp set into the spoiler.
    if b.key=='landcruiser':
        return
    # High stop lamp below the roof gutter.
    roof, rake = models[b.key][2], models[b.key][6]
    box(black,(0,roof-.042,t-rake+.018),(.383,.059,.048),.01)
    box(red,(0,roof-.041,t-rake+.044),(.334,.027,.011),.005)


def g63(w,h,roof,front):
    f,t = -b.nose,b.tail
    y = h-.238
    # The bright frame and each slat fan out towards the skid plate.
    for mat,d,trim in [(nickel,.086,0),(dark,.097,.019)]:
        rings(mat,[[(-x+trim,y+dy,f-d),(x-trim,y+dy,f-d),
                    (x-trim,y+dy,f-.014),(-x+trim,y+dy,f-.014)]
                   for x,dy in [(.55,-.224+trim),(.582,-.188),
                                (.524,.178),(.484,.222-trim)]],.009)
    # Shadowed cross bars behind the polished leading edges.
    for dy in steps(-.147,.147,6):
        box(black,(0,y+dy,f-.099),(1.006,.011,.008))
    for i in range(-7,8):
        for mat,depth,r in [(alloy,.106,.016),(chrome,.121,.008)]:
            rings(mat,[[(i*spacing+dx,y+dy,f-depth+dz-bow)
                        for dx,dz in [(-r,0),(r,0),(r,.015),(-r,.015)]]
                       for spacing,dy,bow in [(.074,-.191,0),(.071,-.103,.012),
                                               (.068,.024,.017),(.064,.19,0)]],.002)
    tube(black,(0,y,f-.079),(0,y,f-.144),.167,40)
    badge(0,y,f-.145,.142,-1)
    amg_bumper(w)
    for s in sides:
        x=s*.717
        # Light buckets taper into the wing and the inner edge of the grille.
        rings(b.paint,[[(s*u,y+dy,f+dz) for u,dz in [
            (inner,-.071),(w-.074,-.077),(w-.026,-.051),
            (w-.008,-.006),(w-.008,.066),(inner,.061)]]
            for inner,dy in [(.544,-.211),(.557,-.155),(.513,.16),(.504,.211)]],.014)
        tube(black,(x,y,f-.052),(x,y,f-.09),.164,36)
        lights.circle(x,y,f-.087,.144)
        # Proud indicator pods, rub strip, polished step and exposed hinges.
        box(black,(x,h+.035,f+.218),(.141,.052,.213),.022)
        box(amber,(x,h+.067,f+.218),(.125,.055,.181),.025)
        for dz in (-.048,-.016,.016,.048):
            box(white,(x,h+.094,f+.218+dz),(.082,.003,.005))
        for start,end in [(f+.117,front+.129),(front+.143,.26),(.276,1.185),(1.201,t-.108)]:
            box(black,(s*(w+.006),h-.163,(start+end)/2),(.024,.064,end-start),.008)
            box(nickel,(s*(w+.019),h-.154,(start+end)/2),(.007,.013,end-start-.014),.002)
        # Polished edge below a ribbed non-slip step over the side pipes.
        box(chrome,(s*(w+.074),.116,0),(.065,.072,1.786),.018)
        for inset in (.025,.061,.092):
            box(skirt,(s*(w+inset),.155,0),(.016,.009,1.749),.003)
        for z in (front+.136,.268):
            for level in (.292,.646):
                box(b.paint,(s*(w+.016),level,z),(.044,.074,.113),.009)
                tube(alloy,(s*(w+.037),level-.043,z),(s*(w+.037),level+.043,z),.014)
        lettering('V8',.066,chrome,lambda u,v:(s*(w+.009),.63+v,-.879-s*u))
    gate(w,h)
    # The painted hard shell replaces an exposed wheel, with a stainless band.
    cy=h-.087
    # Rolled join around the rear cover, with a shallow dished centre.
    for mat,profile in [
        (black,[(.404,.031),(.427,.066),(.428,.091)]),
        (nickel,[(.428,.091),(.429,.112),(.429,.254),(.424,.284),(.408,.304)]),
        (black,[(.408,.304),(.395,.312),(.387,.312)]),
        (b.paint,[(.387,.312),(.371,.329),(.341,.338),(.292,.342),(.131,.346)])]:
        b.patch(mat,[[(r*cos(a),cy+r*sin(a),t+d) for a in steps(0,2*pi,48)] for r,d in profile])
    tube(b.paint,(0,cy,t+.316),(0,cy,t+.346),.133,48)
    # Recessed cover face, concentric rolled rim and latch.
    for radius,depth,mat in [(.348,.339,b.paint),(.389,.311,black),(.418,.29,nickel)]:
        rail(mat,[(radius*cos(a),cy+radius*sin(a),t+depth)
                  for a in steps(0,2*pi,56)],.006,6)
    box(black,(0,cy-.428,t+.164),(.15,.027,.152),.011)
    box(nickel,(0,cy-.444,t+.173),(.09,.013,.084),.005)
    badge(0,cy,t+.347,.104,1)
    for level in [.482,.755]:
        box(b.paint,(.598,level,t+.049),(.106,.06,.037),.007)
        tube(nickel,(.616,level-.038,t+.062),(.616,level+.038,t+.062),.014)
    box(black,(-.524,.592,t+.053),(.141,.057,.064),.009)
    lettering('AMG',.081,chrome,lambda u,v:(-.55+u,.802+v,t+.043))
    for j in range(4):
        box(nickel,(-.68+.013*j,.802,t+.042),(.007,.051,.008),.002,-.35,'Z')
    for s in sides:
        x=s*.678
        box(b.paint,(x,.36,t+.008),(.423,.19,.088),.023)
        lights.g_tail(x,t)
        # Continue the G's rub strip around the back corners.
        box(black,(s*.762,h-.159,t+.009),(.257,.06,.049),.009)
        box(nickel,(s*.762,h-.151,t+.035),(.227,.009,.006),.002)
    lettering('G 63',.078,chrome,lambda u,v:(.568+u,.834+v,t+.041))


def defender(w,h,roof,front):
    f,t = -b.nose,b.tail
    y=h-.25
    # Wrap the smoked headlight mask into the outer corners under the bonnet.
    rings(skirt,[[(x,y+dy,f+dz+wrap) for dy,dz in [
        (-.184,.007),(-.171,-.064),(-.147,-.085),(.119,-.085),
        (.15,-.067),(.159,.011),(.127,.069),(-.154,.071)]]
        for x,wrap in [(-.95,.089),(-.92,.026),(-.871,0),(-.538,0),
                       (.538,0),(.871,0),(.92,.026),(.95,.089)]])
    box(b.paint,(0,h-.046,f-.027),(1.819,.103,.069),.022)
    box(alloy,(0,y+.005,f-.087),(1.076,.209,.024),.011)
    for row in range(4):
        for j in range(11):
            x=(j-5)*.091+(.011 if row%2 else -.011)
            box(dark,(x,y-.064+row*.046,f-.099),(.081,.036,.013),.006)
    # The bright lower moulding separates the perforated mask from the
    # bumper. Short turned ends follow the inner edges of the headlamps.
    rail(nickel,[(-.536,y-.06,f-.104),(-.504,y-.108,f-.11),
                 (.504,y-.108,f-.11),(.536,y-.06,f-.104)],.008,6)
    # Green oval set into the corner of the grille.
    for mat,d in [(nickel,.111),(b.paint,.115)]:
        scale=.91 if mat==b.paint else 1
        rings(mat,[[(-.392+.087*scale*cos(a),y+.046+.041*scale*sin(a),f-z)
                    for a in steps(0,2*pi,24)[:-1]] for z in [.097,d]])
    lettering('LAND',.031,white,lambda u,v:(-.392-u,y+.059+v,f-.118))
    lettering('ROVER',.028,white,lambda u,v:(-.392-u,y+.036+v,f-.118))
    lettering('D E F E N D E R',.11,black,lambda u,v:(-u,h-.048+v,f-.064))
    defender_bumper(w)
    for s in sides:
        x = s*.719
        lights.defender(x,y,f)
        # Alpine glazing follows the curve where the white cap rolls down.
        for mat,inset,rise in [(black,0,.003),(glass,.012,.006)]:
            rings(mat,[[(s*x,roof+.086-.038*(x/.898)**6+rise,z)
                        for x in steps(.756+inset+pad,.882-inset-pad,6)]
                       + [(s*(.881-inset-pad),roof+.024,z),(s*(.756+inset+pad),roof+.024,z)]
                       for z,pad in [(.621+inset,.035),(.676,0),(1.916,0),(1.968-inset,.035)]])
        box(skirt,(s*.724,h+.075,front-.353),(.209,.032,.409),.013,-.023)
        for z in steps(front-.509,front-.187,7):
            box(alloy,(s*.724,h+.094,z),(.158,.01,.019),.003)
        # Thick floating C-pillar and slotted intake behind the front arch.
        post,taper=models[b.key][5][-1],models[b.key][7]
        rings(b.paint,[[(s*(x+dx),height,post+dz) for dx,dz in
                        [(-.042,-.181),(.022,-.181),(.022,.181),(-.042,.181)]]
                       for x,height in [(w-.029,h),(w-taper,roof)]],.008)
        # Squared frame, deep pocket and inset horizontal fins immediately
        # behind the leading wheel arch. Keep the door seam clear.
        box(alloy,(s*(w+.014),h-.186,-.902),(.048,.238,.129),.014)
        box(dark,(s*(w+.037),h-.186,-.902),(.013,.209,.098),.006)
        for v in steps(h-.265,h-.105,5):
            box(black,(s*(w+.045),v,-.902),(.021,.022,.092),.004)
            box(nickel,(s*(w+.055),v+.006,-.902),(.003,.004,.076))
        rail(black,[(s*.71,roof+.055,-.409),(s*.71,roof+.162,-.212),
                    (s*.71,roof+.162,1.942),(s*.71,roof+.047,2.092)],.026)
    for z in [.06,1.713]:
        box(alloy,(0,roof+.177,z),(1.501,.038,.083),.014)
    # Left snorkel and equipment locker, angled with the rear quarter glass.
    rail(skirt,[(-w,.821,-1.115),(-w-.024,.956,-1.12),(-.898,roof+.031,-.727),
                (-.898,roof+.108,-.792)],.06,12)
    box(skirt,(-.898,roof+.112,-.831),(.184,.132,.172),.023)
    for dy in [-.03,0,.03]:
        box(alloy,(-.898,roof+.112+dy,-.919),(.129,.011,.009),.003)
    box(black,(-.966,1.137,1.841),(.197,.532,.579),.052,-.13,'Z')
    box(alloy,(-1.062,1.151,1.841),(.036,.44,.487),.017,-.13,'Z')
    for z in [1.733,1.949]:
        box(black,(-1.09,1.16,z),(.02,.31,.039),.008,-.13,'Z')
    gate(w,h)
    box(black,(0,.769,t+.068),(.467,.301,.117),.021)
    spare_carrier(.781,t+b.tw+.045)
    # Dark vertical shoulders frame the side-hinged rear door.
    for sign in sides:
        rings(black,[[(sign*x,level,t+z) for x,z in
                      [(.627,-.048),(.627,.067),(.86,.061),(.919,.026),
                       (.951,-.047),(.946,-.12)]]
                     for level in [.33,h-.014]],.017)
        box(skirt,(sign*.548,.302,t+.049),(.172,.044,.073),.01)
    lettering('D E F E N D E R',.066,black,lambda u,v:(u,.32+v,t+.058))
    # The short ladder on the opposite side hooks over the cargo rail.
    for z in [1.665,2.069]:
        rail(black,[(.916,.778,z),(1.014,.855,z),(1.014,1.253,z),
                    (.933,roof+.114,z),(.717,roof+.161,z)],.019,8)
    for i,level in enumerate([.891,1.064,1.237,1.41,1.577]):
        x=[1.014,1.014,1.014,.976,.936][i]
        box(black,(x,level,1.867),(.057,.033,.423),.008)
        box(alloy,(x,level+.017,1.867),(.054,.006,.319),.002)
    for level in [1.014,1.277]:
        box(black,(-1.096,level,1.837),(.021,.063,.126),.005)
        box(silver,(-1.109,level,1.837),(.009,.039,.088),.004)
    for s in sides:
        lights.defender_tail(s,t)


def landcruiser(w,h,roof,front):
    f,t = -b.nose,b.tail
    cruiser_bumper(w)
    # Stacked horizontal bars set into the tall, tapered grille surround.
    rings(nickel,[[(-a,y,f-.094),(a,y,f-.094),(a,y,f),(-a,y,f)]
                  for y,a in [(.234,.481),(.33,.583),(.793,.626),(.842,.58)]],.012)
    rings(dark,[[(-a,y,f-.112),(a,y,f-.112),(a,y,f-.073),(-a,y,f-.073)]
                for y,a in [(.268,.474),(.371,.556),(.796,.588)]],.011)
    for i in range(5):
        y=.408+i*.086
        width=.538+i*.012
        # Rolled silver upper surface, polished edge and dark undercut.
        for mat,profile in [(silver,[(-.033,.113),(-.022,.134),(.014,.141),
                                     (.027,.126),(.029,.088),(-.029,.088)]),
                            (chrome,[(.011,.139),(.016,.146),(.022,.141),(.022,.131)])]:
            rings(mat,[[(width*u,y+dy+.016*u**8,f-d+.013-.018*(1-u*u))
                        for dy,d in profile] for u in steps(-1,1,16)])
    def emblem(y,z,scale,direction):
        rings(black,[[(scale*.132*cos(a),y+scale*.081*sin(a),z+direction*d)
                      for a in steps(0,2*pi,32)[:-1]] for d in [-.01,.015]])
        for rx,ry,dy in [(.129,.078,0),(.043,.072,0),(.111,.033,.029)]:
            rail(chrome,[(scale*rx*cos(a),y+scale*(dy+ry*sin(a)),z+direction*.019)
                         for a in steps(0,2*pi,36)],.009*scale)
    emblem(.631,f-.152,1,-1)
    emblem(.842,t+.042,.578,1)
    for s in sides:
        rings(glass,[[(s*u,y,f+z) for y,z in
                      [(bottom,-.089),(.825,-.082),(.834,.04),(bottom,.042)]]
                     for u,bottom in [(.588,.692),(.663,.636),(.886,.643),(.951,.702)]],.01)
        rail(chrome,[(s*.588,.832,f-.088),(s*.881,.838,f-.088),(s*.959,.819,f-.066)],.009)
        for j in range(3):
            u=s*(.681+j*.088)
            box(black,(u,.755,f-.093),(.082,.084,.018),.006)
            lights.lens(u,.755,f-.104,.026,1.13)
            box(led,(u,.809,f-.096),(.074,.009,.012),.002)
        rail(led,[(s*.635,.713,f-.096),(s*.684,.677,f-.096),
                  (s*.911,.677,f-.096),(s*.954,.699,f-.013)],.011)
        box(amber,(s*.921,.761,f-.107),(.018,.071,.014),.005)

        box(chrome,(s*(w+.011),.291,0),(.032,.039,1.735),.008)
        box(nickel,(s*(w+.084),.115,0),(.024,.043,1.71),.007)
        # A short swept extension joins the outside projector to the wing.
        rings(glass,[[(s*x,level,z) for level,x in [(lo,.927),(lo,width),(hi,width),(hi,.927)]]
                     for z,lo,hi,width in [(f-.043,.673,.829,.961),(f+.06,.699,.833,.98),
                                           (f+.187,.766,.831,.983),(f+.261,.825,.829,.98)]])
        rail(nickel,[(s*.963,.831,f-.043),(s*.982,.835,f+.06),
                     (s*.985,.833,f+.187),(s*.982,.831,f+.261)],.005,5)
        rail(silver,[(s*.673,roof+.048,-.308),(s*.673,roof+.134,-.091),
                     (s*.673,roof+.134,1.744),(s*.673,roof+.04,1.987)],.023)
        rail(nickel,[(s*(w-.021),h+.037,front+.139),(s*(w-.021),h+.037,1.33),
                     (s*(w-.038),h+.052,1.41),(s*(w-.054),h+.105,1.662),
                     (s*(w-.06),h+.136,t-.54)],.013)
    gate(w,h)
    # Split spoiler with black underside and end plates over the rear glass.
    rings(b.paint,[[(u*width,roof+dy-.053*u**6,z) for u in steps(-1,1,20)]
                   + [(width,roof+dy-.081,z),(-width,roof+dy-.081,z)]
                   for z,width,dy in [(t-.449,.804,.093),(t-.244,.874,.094),(t-.072,.803,.056)]])
    box(black,(0,roof-.012,t-.144),(1.556,.044,.152),.018)
    for s in sides:
        slab(black,[(s*.824,roof+dy,t-dz) for dy,dz in
                    [(.032,.36),(-.01,.102),(-.18,.243),(-.223,.279)]],(-s*.053,0,0),.006)
        # Continue the wide rear lamps around the shoulders.
        rings(ruby,[[(s*x,y+dy,t+dz) for x,dy in
                     [(inner,-r),(outer,-r),(outer,r),(inner,r)]]
                    for dz,inner,outer,y,r in [(.071,.844,.929,.709,.081),
                        (.012,.876,.977,.709,.081),(-.083,.923,.996,.711,.076),
                        (-.329,.932,.996,.744,.044)]],.009)
        for sign in sides:
            level=.709+sign*.046
            # Leave the rear guide horizontally and turn into the wing
            # with the same tangent for the upper and lower blades.
            rail(red,[(s*(.904+.095*(1-(1-u)**4)),level+(.744+sign*.02-level)*u**2,
                       t+.096-.397*u*u) for u in steps(0,1,28)],.009,12)
    # A full-width step pad over the bumper and a valance below the plate.
    box(skirt,(0,.306,t+.071),(1.279,.029,.109),.009)
    for i in range(-8,9):
        box(alloy,(i*.069,.322,t+.077),(.023,.006,.079),.002)
    box(black,(0,.141,t+.092),(1.342,.119,.043),.018)
    for s in sides:
        box(nickel,(s*.468,.143,t+.116),(.306,.019,.012),.004)
    # Rear registration pocket lies below a full-width eyebrow. Its lower
    # corners roll out to join the continuous painted loading sill.
    box(skirt,(0,.441,t+.001),(.485,.155,.021),.009)
    plate(.441,t+.019,1)
    for sign in sides:
        rail(b.paint,[(sign*.395,.546,t+.04),(sign*.331,.504,t+.026),
                      (sign*.301,.388,t+.013),(sign*.264,.342,t+.027)],.009)
        box(white,(sign*.151,.55,t+.066),(.058,.014,.011),.004)
    rail(chrome,[(x,.589+.012*(1-(x/.53)**2),t+.059-.021*(x/.53)**4)
                 for x in steps(-.53,.53,16)],.009)
    lettering('ZX',.069,nickel,lambda u,v:(u+.565,.433+v,t+.046))
    box(black,(0,.558,t+.044),(.493,.067,.049),.012)
    box(chrome,(0,.579,t+.071),(.451,.017,.016),.005)
    tube(glass,(0,.548,t+.065),(0,.548,t+.086),.017,12)
    box(red,(0,roof+.012,t-.065),(.449,.024,.011),.004)
    # Taper the dark garnish into the inner ends of both tail lamps.
    rings(skirt,[[(x,.708+dy,t+dz) for dy,dz in
                  [(-rise,.021),(-rise,.063),(rise,.063),(rise,.012)]]
                 for x,rise in [(-.884,.087),(-.544,.086),(-.445,.068),
                                (.445,.068),(.544,.086),(.884,.087)]],.008)
    lettering('L A N D   C R U I S E R',.081,nickel,lambda u,v:(u,.718+v,t+.066))
    for s in sides:
        x = s*.722
        box(ruby,(x,.711,t+.071),(.412,.173,.045),.021)
        for dy in [-.047,.047]:
            lights.blade(x,.711+dy,t+.1,.382,.023)
        rail(red,[(s*(.545+.016*cos(a)),.711+.047*sin(a),t+.1)
                  for a in steps(pi/2,3*pi/2,22)],.011,12)
        for j in range(6):
            lights.blade(s*(.583+.027*j),.711,t+.1,.021,.018)
        box(white,(s*.817,.711,t+.097),(.158,.024,.016),.006)


def body():
    w,h,roof,front,top,posts,rake,taper=models[b.key]
    expedition = b.key=='defender'
    shape = {'g63':'angular','defender':'rounded square','landcruiser':'round'}[b.key]
    fenders(w,h,shape,skirt if expedition else b.paint)
    greenhouse(w,h,roof,front,top,posts,cap=white if expedition else b.paint,
               rake=rake,taper=taper,ribs=b.key=='g63')
    hood(w,h,front)
    build = {'g63':g63,'defender':defender,'landcruiser':landcruiser}[b.key]
    build(w,h,roof,front)
    if b.key!='landcruiser':
        plate(.221,b.tail+.114,1)
    else:
        # Sweep the headlamp ends and bumper corners back together. Vertices
        # are in Blender space here, with the nose pointing along positive Y.
        for v in b.bm.verts:
            x=abs(v.co.x)
            if x>.492 and v.co.y>b.nose-.268:
                weight=b.ease((v.co.y-b.nose+.268)/.253)
                v.co.y-=weight*.112*((x-.492)/.481)**2
