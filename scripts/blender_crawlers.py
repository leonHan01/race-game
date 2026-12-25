"""Open competition cages and expedition rigs, in axle-local game coordinates."""
import __main__ as b
from blender_4x4_lights import round_stop, blade, outline, lens
from __main__ import (tube, box, rail, rings, slab, steps, lettering, round_optic,
                      black, alloy, nickel, silver, glass, dark, gold, amber, led,
                      white, ruby, red, rubber, lamp)
from math import pi, sin, cos
from blender_utv import seat
from blender_trail_trim import desert_net
import bmesh

sides = (-1, 1)
enamel = b.material('Safety red', 'd42c1e', .24, .32)


def body():
    if b.key=='cobra':
        import blender_cobra
        return blender_cobra.body()
    if b.key=='scorpion':
        import blender_scorpion
        return blender_scorpion.body()
    key,paint = b.key,b.paint
    single,truck,trail,v8 = [key == k for k in ('gecko','behemoth','wildcat','raptor')]
    # Width, roof crown, fore and aft header positions, nose width and number.
    w,h,f,a,n,num = {
        'raptor':(.694,1.28,-.272,.588,.415,'88'),
        'gecko':(.447,1.243,-.316,.492,.355,'11'),
        'behemoth':(.754,1.539,-.112,.631,.689,'63'),
        'wildcat':(.745,1.347,-.207,.592,.611,'52')
    }[key]
    # A tight upper hoop over the single bucket, a broad flat brow on
    # the three-axle frame and sloping shoulders on the two-seat racers.
    roof = w*{'raptor':.826,'gecko':.864,
              'behemoth':.895,'wildcat':.827}[key]
    tips = b.tail-.096
    b.belt(black,[(.01,.73*w,-.79,.752),(.139,w,-.641,.651),(.221,w*.96,-.592,.613)],.026)
    box(black,(0,.57 if single else .643,-.566),(1.75*w,.21,.188),.044)
    if single:
        b.bm.verts.ensure_lookup_table()
        first = len(b.bm.verts)
        seat(0)
        bmesh.ops.translate(b.bm,verts=list(b.bm.verts)[first:],vec=(0,0,-.115))
    for s in sides:
        if not single:
            seat(s*.326)
        # Profile the main hoop in one sweep, with separate door intrusion bars.
        def path(*points):
            return [(s*x,y,z) for x,y,z in points]
        rail(paint,path((w,.114,-.462),(w,.274,-.584),(.937*w,.672,-.635),
                        (roof,h-.094,f-.063),(roof,h,f),(.98*roof,h,a-.037),
                        (roof,h-.045,a+.046),(w,.772,.605),(w,.15,.518)),.036 if not truck else .042,12)
        tube(black,(s*roof,h-.056,a),(-s*.88*w,.441,.594),.036,10)
        rail(black,path((.376,.096,-b.base),(w,.079,-.529),
                        (w+.051,.091,.459),(.385,.277,b.base)),.058,10)
        mid, aft = (-.018,-.012) if single else (.027,.018)
        rail(paint,path((.936*w,.656,-.635),(w+mid,.487,-.086),(w+aft,.598,.349),(w,.759,.614)),.032,10)
        tube(paint,(s*w,.163,-.441),(s*w,.715,.596),.033)
        if v8:
            # Short triangular gusset tying the side rail into the main
            # hoop. Keep the upper aperture open around the driver.
            slab(alloy,path((w,.631,.406),(w,.754,.609),(w,.533,.582)),
                 (-s*.018,0,0),.004)
            for y,z in ((.638,.481),(.68,.568),(.591,.558)):
                tube(nickel,(s*w,y,z),(s*(w+.007),y,z),.009,6)
        if not (trail or truck):
            tube(paint if v8 else alloy,(s*w,.582,-.516),(s*w,.143,.462),.026)
            rail(paint,path((w,.137,-.428),(w+.074,.165,-.289),(w+.086,.17,.318),(w,.2,.564)),.027)
            # Folded aluminium door skins mount outboard of the diagonals.
            x = w+.037
            sill = {'gecko':.636,'raptor':.592}[key]
            if not v8:
                slab(paint,path((x,.674,-.652),(x,sill,-.194),(x,sill+.048,.527),
                                (x,.215,.503),(x,.168,-.449)),(-s*.022,0,0),.01)
                rail(black,path((x,.674,-.652),(x,sill,-.194),(x,sill+.048,.527)),.016,7)
            if v8:
                # Short armour below the exposed X and a second rail that
                # climbs past the seats into the rear shock bridge.
                slab(black,path((w+.009,.497,-.57),(w+.009,.198,-.024),
                         (w+.009,.153,-.017),(w+.009,.157,-.457)),(-s*.024,0,0),.005)
                rail(paint,path((w,.164,-.441),(w+.042,.145,-.136),
                          (w+.033,.305,.474),(.581,.833,.913),(.49,1.02,1.448)),.028)
                tube(paint,(s*roof,h-.025,a),(s*.571,.835,.918),.03)
                rail(paint,path((roof,h-.01,f),(.644,1.157,-.496),
                               (.692,.818,-.694),(.552,.648,-1.196)),.028)
                # Open V8 frame. Weld the diagonals to the hoop and rear tower.
                tube(paint,(s*w,.155,.515),(s*.49,b.tower+.056,b.base-.102),.038)
                tube(paint,(s*w,.718,.605),(s*.49,b.tower+.056,b.base-.102),.032)
                tube(paint,(s*w,.155,.515),(s*.604,1.153,.556),.036)
            elif single:
                desert_net(s,.66,h-.014,(-.601,f),(.483,.394),.422,.046)
                # A shallow fin links the roof to the fan deck. Leave the
                # service bay open between the triangulated rails below it.
                slab(paint,path((roof+.023,h+.017,a-.103),(.409,1.292,.692),
                                (.431,1.179,.912),(.459,.766,.79),(x,.56,.524)),
                     (-s*.024,0,0),.008)
                rail(black,path((roof,h,a),(.413,1.247,.689),(.427,1.21,1.214),
                                (.462,.823,1.446),(.449,.574,1.237)),.026)
                tube(alloy,(s*.463,.82,1.437),(s*.487,.754,.751),.023)
                tube(black,(s*.487,.754,.751),(s*.445,.748,.59),.027)
                tube(black,(s*.544,.429,.606),(s*.451,.408,.539),.032)
                tube(alloy,(s*.544,.429,.606),(s*.487,.754,.751),.021)
                slab(black,path((.438,1.246,.866),(.438,1.221,1.239),
                                (.438,1.054,1.179),(.438,1.041,.904)),(-s*.018,0,0),.008)
                lettering(num,.165,white,lambda u,v:(s*.442,1.136+v,1.043-s*u))
            for j in range(4):
                z = -.387+j*.209
                tube(nickel,(s*x,.267,z),(s*(x+.009),.267,z),.009,6)
        else:
            slab(black,path((w,.618,-.555),(w,.449,-.071),(w,.69,.562),
                            (w,.154,.481),(w,.164,-.458)),(-s*.048,0,0),.014)
            slab(paint,path((w+.019,.571,-.509),(w+.019,.418,-.086),(w+.019,.639,.479),
                            (w+.019,.283,.408),(w+.019,.194,-.438)),(-s*.023,0,0),.008)
        if trail:
            # High swept rear edge and a split sill on the sport side-by-side.
            def blade(mat,x,contour):
                slab(mat,[(s*x,y,z) for z,y in contour],(-s*.032,0,0),.007)
            blade(black,.782,[(-.627,.706),(-.061,.567),(.658,.832),
                              (.542,.214),(.326,.134),(-.452,.141)])
            blade(paint,.791,[(-.596,.678),(-.019,.531),(.562,.751),
                              (.291,.262),(-.398,.189)])
            blade(black,.798,[(-.55,.608),(-.075,.486),(.058,.292),(-.319,.503)])
            for j in range(3):
                z = -.503+j*.095
                blade(paint,.805,[(z,.573-j*.024),(z+.043,.56-j*.024),(z+.173,.423-j*.042)])
            rail(black,path((.781,.71,-.624),(.786,.571,-.058),(.782,.83,.653),
                       (.684,.942,1.331)),.018)
        # Folded toe box and rocker armour.
        slab(black,path((w*.87,.121,-.947),(w*.87,.478,-.843),(w*.87,.65,-.594),
                        (w*.87,.436,-.324),(w*.87,.123,-.336)),(-s*.079,0,0),.012)
        x = w+(.071 if trail else .048 if truck else .062)
        slab(black,path((x,.491,.052),(x,.665,.468),(x,.311,.426),(x,.234,.047)),(-s*.042,0,0),.01)
        lettering(num,.217,white,lambda u,v:(s*(x+.002),.413+v,.245-s*u))
        for z,y in ((.094,.455),(.415,.593),(.375,.33),(.086,.288)):
            tube(nickel,(s*x,y,z),(s*(x+.011),y,z),.009,6)
        tube(black,(s*.927*w,.724,-.587),(s*(w+.092),.817,-.601),.019)
        if single:
            b.oval(alloy,(s*(w+.106),.828,-.599),(.079,.079,.069),18)
            tube(nickel,(s*(w+.106),.828,-.568),(s*(w+.106),.828,-.553),.069,20)
        else:
            b.oval(black,(s*(w+.106),.828,-.599),(.1,.063,.062),14)
            b.oval(nickel,(s*(w+.106),.828,-.551),(.077,.049,.021),14)
        # Triangulated upper eyes and remote damper reservoirs.
        for d in (-1,1):
            z = d*b.base
            rail(paint,path((.882*w,.68,d*.612),(.488,b.tower+.056,z-d*.102),
                            (.49,b.tower+.047,z+d*.093),(.348,.229,z+.37*d)),.041,10)
            tube(black,(s*.446,.144,d*.674),(s*.49,b.tower,z),.035)
            x=.591
            for m,lo,hi,r in [(alloy,-.204,.082,.049),(gold,-.219,-.177,.053),(nickel,.059,.091,.049)]:
                tube(m,(s*x,b.tower+lo,z-.126*d),(s*x,b.tower+hi,z-.126*d),r,12)
            rail(black,path((x,b.tower+.088,z-.126*d),(.56,b.tower+.132,z-.121*d),(.49,b.tower+.053,z)),.014,7)
        if truck:
            tube(paint,(s*roof,h-.032,a),(s*.69,.894,.774),.042)
            tube(black,(s*.69,.894,.774),(s*.47,.753,tips),.032)
        else:
            rail(paint,path((roof,h-.032,a),(.82*w,h-.106,a+.144),
                            (.499,.809,.77*b.base),(.379,.516,tips)),.042,10)
        if trail:
            # Raised shoulders connect the half doors to the cargo bed.
            slab(paint,path((.757,.58,.373),(.741,.884,.83),(.67,.949,1.399),
                            (.65,.83,1.76),(.716,.751,1.032),(.727,.324,.52)),
                 (-s*.055,0,0),.008)
            rail(black,path((.741,.869,.821),(.679,.911,1.413),(.661,.811,1.778)),.019)
            slab(paint,path((.691,.162,-.522),(.681,.691,-.659),(.555,.757,-1.154),
                            (.608,.264,-.935)),(-s*.055,0,0),.012)
    # A convex roof cap with a rolled perimeter. Retain a clear sight line.
    for z in (f,a):
        tube(black,(-roof,h,z),(roof,h,z),.041,12)
    roof_loops=[]
    for z,k in [(f-.103,.932),(f-.046,1.073),(f,1.09),(a-.033,1.061),(a+.091,.954)]:
        roof_loops.append([(roof*k*u,h+.064-.047*u**4+dy-.049*(z-.08)**2,z)
                           for dy,t in [(0,1),(-.039,-1)] for u in steps(-t,t,14)])
    rings(paint if single or truck else black,roof_loops)
    if truck:
        # Low rain lip with inset marker lights on the work cab.
        box(black,(0,h+.024,f-.083),(1.324,.07,.057),.013)
        for i in range(-2,3):
            box(amber,(i*.261,h+.024,f-.115),(.071,.026,.011),.005)
    elif v8:
        for s in sides:
            rail(paint,[(s*(roof+.018),h-.094,f-.067),(s*(roof+.044),h+.024,f),
                        (s*(roof+.044),h+.028,a-.069),(s*roof,h-.039,a+.046)],.026)
        tube(paint,(-roof,h,f-.072),(roof,h,f-.072),.024)
    else:
        # A recessed visor leaves the roof line clear on the single seater.
        span = roof*.91
        box(black,(0,h-.046,f-.054),(2*span,.071,.093),.013)
        for i in range(-8,9):
            box(amber if abs(i)>6 else led,(i*span/9,h-.045,f-.104),
                (span*.084,.024,.011),.003)
    front(n)
    rear(tips)


def projector(x,y,z,r,warm=False):
    tube(black,(x,y,z+.081),(x,y,z),r*1.062,24)
    round_optic(x,y,z,r)
    rail(amber if warm else led,[(x+.876*r*cos(t),y+.876*r*sin(t),z-.016)
                                  for t in steps(-2.67,2.67,22)],.008,6)


def utility_guard(z):
    # The upper bar clears both lamp clusters. Two pierced side plates
    # carry the tubular brush guard down to the winch cradle.
    rail(black,[(x,y,z-.128) for x,y in [
        (-.25,.268),(-.381,.537),(-.253,.698),(-.205,.719),
        (.205,.719),(.253,.698),(.381,.537),(.25,.268)]],.034,12)
    tube(black,(-.364,.534,z-.13),(.364,.534,z-.13),.032,12)
    for s in sides:
        rail(black,[(s*x,y,z+d) for x,y,d in [
            (.349,.525,-.13),(.529,.471,-.091),(.727,.534,-.057),(.742,.551,.143)]],.028,10)
        tube(black,(s*.24,.268,z-.124),(s*.18,.236,z-.056),.031)
        slab(alloy,[(s*x,y,z-.155) for x,y in [
            (.229,.274),(.233,.487),(.346,.592),(.405,.515),(.287,.261)]],(0,0,.038),.011)
        slab(dark,[(s*x,y,z-.159) for x,y in [
            (.263,.338),(.265,.468),(.336,.527),(.349,.499)]],(0,0,.011),.005)
        for x,y in ((.267,.294),(.357,.554)):
            tube(nickel,(s*x,y,z-.149),(s*x,y,z-.164),.011,6)
        # Faceted brow above a pair of recessed reflectors.
        def face(points,depth):
            return [(s*x,y,z+depth+.106*(x-.435)) for x,y in points]
        slab(b.paint,face([(.373,.493),(.391,.788),(.738,.856),
                           (.773,.775),(.745,.505),(.582,.46)],-.041),(0,0,.226),.015)
        slab(black,face([(.384,.682),(.436,.744),(.747,.8),
                         (.727,.599),(.522,.541)],-.065),(0,0,.041),.01)
        slab(glass,face([(.405,.681),(.442,.73),(.73,.781),
                         (.711,.611),(.527,.557)],-.071),(0,0,.021),.006)
        for x,y,r in ((.505,.65,.061),(.656,.683,.068)):
            lens(s*x,y,z-.074+.106*(x-.435),r,1.07)
        rail(nickel,face([(.434,.63),(.526,.548),(.724,.604)],-.077),.006)
        rail(amber,face([(.736,.697),(.734,.748)],-.069),.008)
        slab(black,face([(.329,.524),(.522,.438),(.71,.506),
                         (.633,.335),(.415,.188)],-.047),(0,0,.16),.018)
        rail(alloy,face([(.624,.432),(.548,.397),(.418,.244)],-.055),.014)


def utility_mounts():
    # Tie all six lower wishbones into the two frame rails.
    for d in b.axles:
        for side in sides:
            for offset in (-.28,.28):
                z = b.base*d+offset
                tube(black,(side*.32,-.043,z),(side*.41,.076,z),.05,8)
                tube(alloy,(side*.321,-.043,z-.038),(side*.321,-.043,z+.038),.051,10)
                tube(nickel,(side*.321,-.043,z-.044),(side*.321,-.043,z+.044),.018,6)
    for s in sides:
        # The outside of the footwell rises over the middle wheels.
        slab(black,[(s*.681,y,z) for y,z in [
            (.135,-.519),(.358,-.724),(.728,-.882),(.671,-1.161),
            (.239,-1.026),(.072,-.689)]],(-s*.11,0,0),.018)
        rail(alloy,[(s*.683,.101,-.657),(s*.702,.222,-1.023),
                    (s*.703,.555,-1.331),(s*.715,.696,-1.538)],.028)
        tube(black,(s*.705,.548,-1.337),(s*.412,.196,-1.296),.032)
        tube(black,(s*.713,.683,-1.523),(s*.449,.691,-1.777),.033)
        tube(alloy,(s*.683,.101,-.657),(s*.443,.102,-.561),.034)
        tube(black,(s*.544,.429,.606),(s*.413,.099,.525),.041)
        tube(alloy,(s*.544,.429,.606),(s*.685,.794,.799),.034)
        tube(black,(s*.57,.351,1.701),(s*.67,.774,1.263),.035)
        tube(black,(s*.659,.806,1.307),(s*.649,.472,.795),.042)
        # Raised threshold with two replaceable tread plates.
        for h,depth,width in ((.219,-.702,.224),(.328,-.786,.231)):
            box(alloy,(s*.683,h,depth),(.119,.034,width),.008)
            for j in range(-2,3):
                box(black,(s*.706,h+.018,depth+j*.038),(.063,.009,.016),.003)


def front(w):
    key,paint = b.key,b.paint
    z = -b.nose+.113
    low = key=='gecko'
    heavy = key in ('wildcat','behemoth')
    y = {'raptor':.694}.get(key,.455 if low else .723 if heavy else .535)
    stations = [(z,.84*w,y),(z+.063,w,y+.057),(-b.base,w*1.06,y+.102),
                (-.887,w*1.098,.704),(-.682,w*.937,.717)]
    if heavy:
        # Let the dampers pass outside the bonnet instead of piercing the paint.
        stations = [(z,.84*w,y),(z+.055,w,y+.041),(-b.base-.218,.421,y+.072),
                    (-b.base,.366,y+.099),(-b.base+.224,.411,y+.078),(-.866,.578,.74),(-.681,.575,.725)]
    if key=='gecko':
        stations = [(z,.235,.443),(z+.11,.254,.465),(-1.19,.302,.587),
                    (-1.133,.46,.708),(-.753,.453,.747),(-.682,.421,.747)]
        tube(black,(-.478,.69,-1.151),(.478,.69,-1.151),.026)
        # Double-shear pick-ups on the subframe for the lower wishbones.
        for s in sides:
            rail(black,[(s*.321,.101,-.666),(s*.321,-.035,-.806),
                        (s*.321,-.035,-1.366),(s*.233,.152,z)],.043)
            for depth in (-b.base-.28,-b.base+.28):
                tube(alloy,(s*.321,-.043,depth-.047),(s*.321,-.043,depth+.047),.054,12)
                tube(black,(s*.321,-.043,depth),(s*.206,.203,depth),.035)
        box(black,(0,.548,z+.097),(.364,.164,.056),.013,.62)
        for i in range(7):
            box(alloy,(0,.48+.018*i,z+.008+.013*i),(.334,.007,.012),.002)
    profiles = []
    for depth,width,h in stations:
        profiles.append([(width*u,h-.066*u*u+.027*u**6,depth) for u in steps(-1,1,16)]
                        +[(width*.876,.23,depth),(width*.704,.146,depth),
                          (-width*.704,.146,depth),(-width*.876,.23,depth)])
    rings(black if key=='raptor' else paint,profiles)
    for s in sides:
        if key=='behemoth':
            # Press the raised swage directly into the changing hood section.
            b.patch(paint,[[(s*width*u,h-.066*u*u+.027*u**6+dy,depth)
                            for u,dy in [(.34,-.004),(.401,.017),(.446,.021),(.525,-.005)]]
                           for depth,width,h in stations])
        else:
            rail(black,[(s*.662*width,h-.021,depth) for depth,width,h in stations],.012)
    # The lamp pods ride on the bull bar clear of the exposed front springs.
    trail = key=='wildcat'
    half = .304 if trail else w*.653
    corners=([(-half,.627),(0,.59),(half,.627),(.219,.307),(0,.273),(-.219,.307)] if trail else
             [(-half,y-.052),(-half+.05,y-.014),(half-.05,y-.014),
              (half,y-.052),(.771*half,.234),(-.771*half,.234)])
    for mat,k,d in [(alloy,1.0,.018),(dark,.917,.029)]:
        slab(mat,[(k*x,.329+(h-.329)*k,z-d) for x,h in corners],(0,0,.038),.01)
    if trail:
        for i in range(6):
            box(alloy,(0,.337+i*.044,z-.039),(.384+.019*i,.014,.018),.002)
        for i in range(-3,4):
            rail(alloy,[(i*.054,.33,z-.043),(i*.074,.573,z-.043)],.005,6)
        slab(black,[(x,h,z-.029) for x,h in
                    [(-.273,.706),(.273,.706),(.182,.647),(0,.62),(-.182,.647)]],(0,0,.051),.005)
    elif key=='behemoth':
        for i in range(6):
            box(alloy,(0,.326+i*.061,z-.039),(.597+i*.026,.014,.023),.003)
        for i in range(-4,5):
            tube(black,(i*.064,.336,z-.045),(i*.084,.67,z-.045),.009,6)
        utility_guard(z)
        utility_mounts()
    else:
        for i in range(3):
            box(alloy,(0,.282+i*(y-.32)/3,z-.036),(half*(1.352+.091*i),.014,.017),.004)
    for s in sides:
        if key=='behemoth':
            tube(black,(s*.49,b.tower,-b.base),(s*.456,.538,z+.072),.036)
            continue
        rail(paint,[(s*.492,b.tower,-b.base),(s*.525,y+.114,z+.146),
                    (s*.477,y-.062,z+.023),(s*.314,.166,z-.032)],.034,10)
        if trail:
            # Flush lamp recesses below the flared wheel arches.
            slab(paint,[(s*x,h,z-.054) for x,h in
                        [(.239,.333),(.315,.654),(.704,.77),(.677,.521)]],(0,0,.217),.012)
            slab(glass,[(s*x,h,z-.067) for x,h in
                        [(.318,.445),(.363,.607),(.628,.682),(.602,.551)]],(0,0,.031),.007)
            for x in (.41,.535):
                round_optic(s*x,.553+.337*(x-.41),z-.07,.051)
            rail(led,[(s*.343,.467,z-.083),(s*.584,.565,z-.083)],.008,6)
            rail(amber,[(s*.642,.559,z-.061),(s*.663,.688,z-.061)],.012)
            # Turn the arch lip back above the damper reservoir.
            rings(paint,[[(s*x,h+dy,d) for x,dy in
                          [(inner,-.031),(width,-.059),(width,.006),(inner,.047)]]
                         for d,h,inner,width in [(z+.012,.69,.409,.701),
                            (z+.184,.863,.432,.919),(-b.base,.922,.427,.962),
                            (-b.base+.30,.884,.439,.93),(-.768,.708,.526,.704)]])
        elif key=='gecko':
            projector(s*(half+.124),y-.038,z-.047,.079)
            rail(black,[(s*.441,.684,-1.149),(s*.232,.577,-1.284),
                        (s*.169,.315,z-.091),(s*.182,.182,z-.074)],.022)
            tube(nickel,(s*.166,.468,z-.011),(0,.601,z+.075),.012)
            tube(alloy,(s*.166,.468,z+.018),(s*.166,.468,z-.024),.019,8)
            tube(black,(s*.345,.399,z-.015),(s*.443,.415,z+.021),.018)
        elif key=='raptor':
            projector(s*.216,.489,z-.056,.104)
            rail(paint,[(s*.176,.663,z-.065),(s*.489,.767,z+.028),
                        (s*.579,.832,z+.16),(s*.552,.918,-b.base)],.04)
    rail(black,[(-.469,.211,z+.231),(-.358,.193,z-.075),(.358,.193,z-.075),(.469,.211,z+.231)],.046,10)
    slab(silver,[(-.331,.148,z-.074),(.331,.148,z-.074),(.273,-.013,z+.279),(-.273,-.013,z+.279)],(0,-.022,0),.008)
    recovery(z)
    if key=='raptor':
        engine()
    if heavy:
        for d in b.axles:
            for s in sides:
                rows=[]
                for off,k in [(-.491,.66),(-.338,.94),(-.171,1),(.221,1),(.428,.831)]:
                    h=b.r+b.spec['bump']+.122-.34*off*off
                    rows.append([(s*x,h+dy,b.base*d+off) for x,dy in [
                        (.41,-.09),(.859*k,.017),(.941*k,0),(.939*k,-.047),(.398,-.135)]])
                rings(black,rows)
                rail(paint,[row[2] for row in rows],.013)


def recovery(z):
    # Recovery reel, roller fairlead and a hanging shackle.
    box(black,(0,.262,z-.087),(.392,.114,.079),.018)
    for i in range(-9,10):
        tube(alloy,(i*.013,.279,z-.105),(i*.013+.009,.279,z-.105),.048,10)
    for dy in (-.025,.025):
        tube(nickel,(-.114,.244+dy,z-.158),(.114,.244+dy,z-.158),.009)
    rail(enamel,[(.049*cos(t),.181+.065*sin(t),z-.173) for t in steps(2.21,2*pi+.93,16)],.014)


def engine():
    # Two banks of four trumpets with separate exhaust primaries and collectors.
    box(alloy,(0,.717,-1.182),(.524,.311,.663),.043)
    box(black,(0,.872,-1.204),(.178,.115,.621),.026)
    for s in sides:
        box(b.paint,(s*.243,.857,-1.188),(.196,.168,.686),.035,-.524*s,'Z')
        for i in range(4):
            z=-1.413+i*.153
            for m,lo,hi,r in [(silver,.899,1.047,.054),(nickel,1.042,1.076,.069),(dark,1.075,1.078,.058)]:
                tube(m,(s*.133,lo,z),(s*.133,hi,z),r,16)
            rail(nickel,[(s*.308,.826,z),(s*.39,.781,z),(s*.411,.646,z+.064),
                         (s*.485,.485,z+.153),(s*.602,.246+i*.033,-.868),
                         (s*.688,.194+i*.021,-.637)],.032,9)
        tube(alloy,(s*.672,.221,-.667),(s*.757,.201,-.046),.096,16)
        tube(nickel,(s*.74,.204,-.115),(s*.857,.218,.027),.081,18)
        tube(dark,(s*.85,.218,.024),(s*.861,.22,.031),.067,18)


def spare_rack(z):
    # The spare uses the actual rolling tread, but is fixed to the chassis.
    # Tilt about the lateral axis after turning the outside rim skywards.
    pitch,level = .208,.976
    depth = z-b.r+.019
    spare = b.link(b.wheel_mesh,b.key+'_cargo',(0,b.r+level,depth))
    spare.rotation_mode = 'YXZ'
    spare.rotation_euler.y = -pi/2
    spare.rotation_euler.x = pitch
    def rack(x,y,d):
        return (x,level+y*cos(pitch)-d*sin(pitch),depth+d*cos(pitch)+y*sin(pitch))
    for s in sides:
        x = s*.324
        tube(alloy,(x,.601,z-.025),rack(x,-b.tw,.411),.03)
        tube(black,rack(x,-b.tw,-.413),rack(x,-b.tw,.414),.028)
        tube(black,rack(x,-b.tw,-.41),rack(-x,-b.tw,.412),.019)
        # The straps meet at the wheel hub and wrap the outer tread.
        rail(black,[rack(x*.32,b.tw+.014,0),rack(x,b.tw+.01,.79*b.r),
                    rack(x,.132,.853*b.r),rack(x,-b.tw,.851*b.r)],.022,6)
    rail(black,[rack(0,-b.tw,-b.r),rack(0,b.tw,-b.r),
                rack(0,b.tw+.013,.083)],.024,6)
    tube(nickel,rack(0,b.tw,0),rack(0,b.tw+.033,0),.071,12)
    tube(alloy,(-.526,.668,z+.007),(.526,.668,z+.007),.031)


def twin_fans(z):
    # A finned radiator behind two shrouded axial fans on the single seater.
    box(alloy,(0,.822,z-.293),(.847,.412,.112),.017)
    box(black,(0,1.039,z-.264),(.892,.089,.159),.014)
    for s in sides:
        rail(alloy,[(s*.421,.639,z-.103),(s*.424,1.052,z-.265),
                    (s*.378,1.054,.638)],.021)
        tube(alloy,(s*.46,.822,z+.012),(s*.415,1.051,z-.255),.017)
        tube(black,(s*.424,.668,z-.112),(s*.377,1.054,.638),.018)
        for x,mat in ((.129,amber),(.322,red)):
            box(mat,(s*x,1.039,z-.178),(.158,.047,.017),.008)
        x,y = s*.202,.822
        tube(black,(x,y,z-.248),(x,y,z-.209),.191,24)
        for j in range(9):
            a = 2*pi*j/9
            b.patch(alloy,[[(x+r*cos(a+t),y+r*sin(a+t),z-.186+d)
                           for t,d in ((v,-.009),(v+.352,.008))]
                           for r,v in ((.039,0),(.113,.168),(.17,.288))])
        tube(dark,(x,y,z-.21),(x,y,z-.159),.06,16)
        for radius in (.116,.178):
            rail(black,[(x+radius*cos(a),y+radius*sin(a),z-.164)
                        for a in steps(0,2*pi,24)],.006,5,normal=(0,0,1))
        for d in sides:
            tube(black,(x-.139,y-.139*d,z-.158),(x+.139,y+.139*d,z-.158),.008,5)


def gecko_cooler(z):
    # The lower cooler has its own core and wire guard below the upper pair.
    y = .438
    box(silver,(0,y,z+.016),(.514,.325,.071),.012)
    tube(black,(0,y,z+.051),(0,y,z+.058),.154,32)
    for i in range(12):
        a=i*pi/6
        b.patch(alloy,[[(r*cos(a+t),y+r*sin(a+t),z+.064+d)
                        for t,d in ((v,0),(v+.29,.006))]
                       for r,v in ((.024,0),(.081,.14),(.145,.282))])
        tube(black,(0,y,z+.077),(.154*cos(a),y+.154*sin(a),z+.077),.004,6)
    for r in (.073,.109,.142):
        rail(black,[(r*cos(t),y+r*sin(t),z+.078)
                    for t in steps(0,2*pi,28)],.004,5,normal=(0,0,1))
    tube(nickel,(0,y,z+.059),(0,y,z+.084),.038,16)
    tube(alloy,(-.434,.273,z+.092),(.434,.273,z+.092),.018)
    tube(black,(-.255,.269,z+.093),(-.043,.618,z+.096),.019)
    for s in sides:
        for dy in (-.132,.132):
            tube(nickel,(s*.218,y+dy,z+.05),(s*.218,y+dy,z+.06),.012,8)
    # Retaining straps around the bottle behind the left-hand reservoir.
    for m,lo,hi,r in [(enamel,.514,.812,.066),(silver,.57,.596,.069),
                      (silver,.746,.772,.069),(alloy,.811,.85,.024)]:
        tube(m,(-.517,lo,1.183),(-.517,hi,1.183),r,16)
    for h in (.582,.759):
        tube(black,(-.512,h,1.184),(-.382,h,1.184),.022)
    tube(black,(-.517,.836,1.14),(-.517,.84,1.239),.012)
    tube(alloy,(.474,.311,1.174),(.48,.157,1.169),.036)
    tube(black,(.415,.113,.785),(.48,.157,1.169),.032)


def utility_tail(z):
    # Folded drop side with an inset centre, recessed flutes and two latches.
    box(b.paint,(0,.947,2.377),(1.462,.349,.089),.017)
    def gate(profile,depth):
        return [(-x,y,depth) for x,y in profile]+[(x,y,depth) for x,y in reversed(profile)]
    # Continuous press line across both halves, with the centre step below the grip.
    rim = [(.477,.837),(.509,.862),(.531,1.076),(.244,1.076),(.201,1.014)]
    slab(black,gate(rim,2.427),(0,0,-.014),.005)
    slab(b.paint,gate([(.459,.856),(.489,.876),(.506,1.057),(.258,1.057),
                       (.213,.995)],2.433),(0,0,-.014),.005)
    box(black,(0,1.063,2.429),(.284,.053,.028),.011)
    box(alloy,(0,1.076,2.447),(.251,.012,.011),.004)
    box(black,(0,1.116,2.376),(1.457,.034,.11),.007)
    lettering('BEHEMOTH',.091,black,lambda x,h:(x,.926+h,2.437))
    tube(black,(0,.784,z+.032),(0,.784,z+.073),.066,20)
    tube(silver,(0,.784,z+.073),(0,.784,z+.081),.05,20)
    tube(nickel,(0,.784,z+.081),(0,.784,z+.094),.028,6)
    for s in sides:
        for y in (.816,1.074):
            tube(black,(s*.548,y,2.431),(s*.692,y,2.431),.024,10)
            tube(alloy,(s*.575,y,2.431),(s*.673,y,2.431),.027,12)
        box(black,(s*.698,1.048,2.431),(.052,.133,.051),.011)
        tube(nickel,(s*.693,1.05,2.453),(s*.693,1.05,2.466),.012,6)
        for i in range(3):
            x=s*(.312+i*.065)
            tube(b.paint,(x,.87,2.43),(x+s*.041,1.044,2.43),.009,6)
        # Individual rounded brake lens and small round outer reflector.
        slab(black,[(s*x,h,z+.085) for x,h in [
            (.186,.758),(.565,.758),(.529,.597),(.273,.597)]],(0,0,-.135),.011)
        blade(s*.361,.677,z+.095,.188,.077,mat=ruby)
        blade(s*.361,.677,z+.105,.169,.059)
        round_stop(s*.495,.677,z+.105,.041)
        for dx in (-.043,0,.043):
            tube(ruby,(s*.361+dx,.65,z+.111),(s*.361+dx,.704,z+.111),.002,6)
    # A tapered skid plate under the box with two fastener rows and a hitch.
    slab(alloy,[(x,y,z+.07) for x,y in [
        (-.277,.504),(.277,.504),(.177,.126),(-.177,.126)]],(0,0,-.103),.013)
    for s in sides:
        for y in (.192,.438):
            x=s*(.092+.224*y)
            tube(nickel,(x,y,z+.07),(x,y,z+.081),.017,6)
        rail(black,[(s*.15,.185,z+.086),(s*.229,.458,z+.086),(s*.352,.488,z+.038)],.013)
    box(black,(0,.37,z+.073),(.218,.041,.021),.01)
    box(dark,(0,.181,z+.086),(.122,.115,.027),.005)
    for s in sides:
        box(alloy,(s*.059,.181,z+.143),(.019,.112,.116),.004)
        box(alloy,(0,.181+s*.052,z+.143),(.138,.018,.116),.004)


def rear(z):
    truck,trail = b.key=='behemoth',b.key=='wildcat'
    y=.753 if truck or trail else .606
    b.belt(black,[(.106,.397,.513,z-.064),(.366,.49,.567,z), (y,.539,.619,z-.033)],.024)
    for s in sides:
        rail(b.paint,[(s*.544,.429,.606),(s*.571,.329,z-.218),
                      (s*.439,.262,z+.062),(s*.47,y,z+.012)],.034,10)
        if truck:
            continue
        if trail:
            for mat,d,outline_xy in [
                (black,.074,[(.276,.764),(.698,.827),(.661,.638),(.358,.545)]),
                (ruby,.087,[(.331,.719),(.632,.769),(.605,.671),(.37,.609)])]:
                slab(mat,[(s*x,h,z+d) for x,h in outline_xy],(0,0,-.169),.009)
            blade(s*.48,.687,z+.091,.234,.032,s*.191)
            continue
        box(black,(s*.438,y-.091,z+.016),(.251,.166,.12),.021)
        if b.key=='raptor':
            x,h = s*.438,y-.091
            # Wrap the polycarbonate window with a rolled guard. Leave
            # the full height of both light signatures clear.
            outline(x,h,z+.08,.226,.144,.028,.006,black)
            for dy in (-.059,.059):
                rail(alloy,[(x+u*.107,h+dy,z+.087-.017*u**8)
                            for u in steps(-1,1,16)],.004,8)
            for i in (-1,0,1):
                blade(x+s*.064*i,h,z+.084,.122,.039,s*1.33)
        else:
            for i in (-1,1):
                x=s*(.438+i*.056)
                radius = .047 if b.key=='gecko' else .05+i*.006
                round_stop(x,y-.091,z+.089,radius)
        for dx in (-.096,.096):
            for dy in (-.055,.055):
                tube(alloy,(s*.438+dx,y-.091+dy,z+.075),(s*.438+dx,y-.091+dy,z+.08),.007,8)
    if b.key=='gecko':
        gecko_cooler(z)
    elif truck:
        utility_tail(z)
    else:
        # The leading edge of each cooling vane folds into the rear frame.
        for i in range(6):
            b.patch(alloy,[[(u*(.272-.004*i),y-.069-.051*i+h+.023*u*u,z+d-.036*u**4)
                             for h,d in ((.018,-.014),(.009,.026),(.005,.033),
                                         (-.003,.036),(-.009,.031),(-.018,.009))]
                            for u in steps(-1,1,32)])
    b.patch(black,[[(u*.366,.044*u*u+h,z+d-.028*u**4) for h,d in
                    ((.13,.072),(.103,.084),(.081,.079),(.051,.052),(.016,-.048),(.009,-.172))]
                    for u in steps(-1,1,34)])
    if not truck:
        box(black,(0,.215,z+.046),(.492,.113,.046),.008)
        lettering(b.key.upper(),.076,white,lambda x,h:(x,.212+h,z+.071))
    tube(black,(-.423,.122,z+.05),(.423,.122,z+.05),.032)
    if truck:
        # Ribbed composite dump bed with a rolled lip and recessed latches.
        box(black,(0,.849,1.53),(1.476,.196,1.694),.041)
        for s in sides:
            for j in range(6):
                x=s*(.067+j*.109)
                box(black,(x,.944,1.545),(.059,.028,1.586),.008)
            tube(alloy,(s*.667,1.508,.612),(s*.686,.944,.757),.032)
            # Return the upper bed sides to the tie-down rail.
            slab(black,[(s*.714,y,z) for y,z in [
                (.791,.752),(1.123,.786),(1.112,2.365),(.78,2.352)]],(s*.032,0,0),.009)
            box(black,(s*.728,1.129,1.576),(.113,.065,1.644),.016)
            tube(alloy,(s*.768,.798,.767),(s*.768,.798,2.346),.016)
            for depth in (.928,1.648,2.218):
                rail(black,[(s*.727,h,depth+d) for h,d in [
                    (1.151,-.064),(1.193,-.055),(1.193,.055),(1.151,.064)]],.009,6)
            for j in range(3):
                start = .789+.522*j
                def rib(t,y,x=.772):
                    return (s*x,y,start+t+(.981-y)*(.48 if j%2 else -.48))
                slab(dark,[rib(t,y,.754) for t,y in [
                    (.057,.858),(.057,1.089),(.448,1.089),(.448,.858)]],(-s*.022,0,0),.008)
                for t in (.033,.475):
                    tube(black,rib(t,1.105),rib(t,.839),.027)
                for y in (.862,.895):
                    tube(alloy,rib(.071,y,.755),rib(.435,y,.755),.006)
            box(alloy,(s*.777,1.038,2.31),(.037,.123,.088),.009)
            box(black,(s*.801,1.039,2.31),(.019,.091,.04),.005)
            box(ruby,(s*.766,.816,2.211),(.016,.041,.174),.007)
    elif trail:
        # Upright spare between twin recovery rails.
        y=1.075
        def circle(r,dep):
            return [(r*cos(t),y+r*sin(t),z-.463+dep) for t in steps(0,2*pi,40)]
        b.patch(rubber,[circle(rad,dep) for rad,dep in [
            (.189,-.132),(.347,-.141),(.412,-.116),(.412,.116),(.347,.142),(.196,.138)]])
        for i in range(32):
            a=i*pi/16
            box(b.tyre,(.415*cos(a),y+.415*sin(a),z-.463),(.039,.063,.229),.006,a,'Z')
        tube(alloy,(0,y,z-.598),(0,y,z-.345),.198,32)
        for i in range(6):
            a=i*pi/3
            tube(black,(0,y,z-.332),(.195*cos(a),y+.195*sin(a),z-.332),.031)
        for s in sides:
            tube(black,(s*.359,.734,z-.22),(s*.36,1.246,z-.533),.029)
    else:
        box(b.paint,(0,y+.016,(z+.599)/2),(.93,.112,z-.567),.035)
        if b.key=='gecko':
            twin_fans(z)
        else:
            spare_rack(z)

