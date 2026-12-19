"""Open competition cages and expedition rigs, in axle-local game coordinates."""
import __main__ as b
from __main__ import (tube, box, rail, rings, slab, steps, lettering, round_optic,
                      black, alloy, nickel, silver, glass, dark, gold, amber, led,
                      white, ruby, red, rubber, lamp)
from math import pi, sin, cos
from blender_utv import seat
import bmesh

sides = (-1, 1)


def body():
    key,paint = b.key,b.paint
    single,truck,trail,v8 = [key == k for k in ('gecko','behemoth','wildcat','raptor')]
    # Width, roof crown, fore and aft header positions, nose width and number.
    w,h,f,a,n,num = {
        'scorpion':(.747,1.417,-.269,.492,.457,'06'),
        'raptor':(.694,1.38,-.102,.507,.415,'88'),
        'gecko':(.447,1.243,-.196,.428,.355,'11'),
        'behemoth':(.754,1.509,-.385,.65,.689,'63'),
        'cobra':(.698,1.345,-.15,.427,.379,'04'),
        'wildcat':(.745,1.447,-.309,.591,.611,'52')
    }[key]
    roof = .84*w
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
                        (roof,h-.045,a+.046),(w,.772,.605),(w,.15,.518)),.044,12)
        tube(black,(s*roof,h-.056,a),(-s*.88*w,.441,.594),.036,10)
        rail(black,path((.376,.096,-b.base),(w,.079,-.529),
                        (w+.051,.091,.459),(.385,.277,b.base)),.058,10)
        rail(paint,path((.936*w,.656,-.635),(w+.027,.487,-.086),(w+.018,.598,.349),(w,.759,.614)),.032,10)
        tube(paint,(s*w,.163,-.441),(s*w,.715,.596),.033)
        if key in ('scorpion','gecko','cobra'):
            tube(alloy,(s*w,.582,-.516),(s*w,.143,.462),.026)
            rail(paint,path((w,.137,-.428),(w+.074,.165,-.289),(w+.086,.17,.318),(w,.2,.564)),.027)
        else:
            slab(black,path((w,.618,-.555),(w,.449,-.071),(w,.69,.562),
                            (w,.154,.481),(w,.164,-.458)),(-s*.048,0,0),.014)
            slab(paint,path((w+.019,.571,-.509),(w+.019,.418,-.086),(w+.019,.639,.479),
                            (w+.019,.283,.408),(w+.019,.194,-.438)),(-s*.023,0,0),.008)
        # Folded toe box and rocker armour.
        slab(black,path((w*.87,.121,-.947),(w*.87,.478,-.843),(w*.87,.65,-.594),
                        (w*.87,.436,-.324),(w*.87,.123,-.336)),(-s*.079,0,0),.012)
        x = w+.048
        slab(black,path((x,.491,.052),(x,.665,.468),(x,.311,.426),(x,.234,.047)),(-s*.042,0,0),.01)
        lettering(num,.217,white,lambda u,v:(s*(x+.002),.413+v,.245-s*u))
        for z,y in ((.094,.455),(.415,.593),(.375,.33),(.086,.288)):
            tube(nickel,(s*x,y,z),(s*(x+.011),y,z),.009,6)
        tube(black,(s*.927*w,.724,-.587),(s*(w+.092),.817,-.601),.019)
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
        rail(paint,path((roof,h-.032,a),(.82*w,h-.106,a+.144),
                        (.499,.809,.77*b.base),(.379,.516,tips)),.042,10)
    # A convex roof cap with a rolled perimeter. Retain a clear sight line.
    for z in (f,a):
        tube(black,(-roof,h,z),(roof,h,z),.041,12)
    roof_loops=[]
    for z,k in [(f-.103,.932),(f-.046,1.073),(f,1.09),(a-.033,1.061),(a+.091,.954)]:
        roof_loops.append([(roof*k*u,h+.064-.047*u**4+dy-.049*(z-.08)**2,z)
                           for dy,t in [(0,1),(-.039,-1)] for u in steps(-t,t,14)])
    rings(paint if single or truck or key=='cobra' else black,roof_loops)
    if trail or truck:
        for z in (f+.051,a-.031):
            tube(black,(-roof,h+.123,z),(roof,h+.123,z),.026)
        for s in sides:
            rail(black,[(s*.539,h,f),(s*.539,h+.139,f+.037),
                        (s*.539,h+.139,a-.021),(s*.539,h,a)],.028)
        if trail:
            for i in (-2,-1,0,1,2):
                projector(i*.219,h+.186,f-.055,.093,True)
        else:
            for i in range(-3,4):
                box(amber,(i*.146,h+.091,f-.045),(.087,.054,.084),.011)
    elif not single:
        box(black,(0,h-.046,f-.054),(roof*1.782,.092,.098),.016)
        for i in range(-8,9):
            box(led if not v8 or abs(i)<5 else amber,(i*roof*.098,h-.045,f-.108),
                (.041,.028,.011),.004)
    front(n)
    rear(tips)


def projector(x,y,z,r,warm=False):
    tube(black,(x,y,z+.081),(x,y,z),r*1.062,24)
    round_optic(x,y,z,r)
    rail(amber if warm else led,[(x+.876*r*cos(t),y+.876*r*sin(t),z-.016)
                                  for t in steps(-2.67,2.67,22)],.008,6)


def front(w):
    key,paint = b.key,b.paint
    z = -b.nose+.113
    low = key in ('gecko','cobra')
    heavy = key in ('wildcat','behemoth')
    y = .455 if low else .723 if heavy else .535
    stations = [(z,.84*w,y),(z+.063,w,y+.057),(-b.base,w*1.06,y+.102),
                (-.887,w*1.098,.704),(-.682,w*.937,.717)]
    if heavy:
        # Let the dampers pass outside the bonnet instead of piercing the paint.
        stations = [(z,.84*w,y),(z+.055,w,y+.041),(-b.base-.218,.421,y+.072),
                    (-b.base,.366,y+.099),(-b.base+.224,.411,y+.078),(-.866,.578,.74),(-.681,.575,.725)]
    profiles = []
    for depth,width,h in stations:
        profiles.append([(width*u,h-.066*u*u+.027*u**6,depth) for u in steps(-1,1,16)]
                        +[(width*.876,.23,depth),(width*.704,.146,depth),
                          (-width*.704,.146,depth),(-width*.876,.23,depth)])
    rings(black if key=='raptor' else paint,profiles)
    for s in sides:
        rail(black,[(s*.662*width,h-.021,depth) for depth,width,h in stations],.012)
    # The lamp pods ride on the bull bar clear of the exposed front springs.
    half = w*.653
    corners=[(-half,y-.052),(-half+.05,y-.014),(half-.05,y-.014),
             (half,y-.052),(.771*half,.234),(-.771*half,.234)]
    for mat,k,d in [(alloy,1.0,.018),(dark,.917,.029)]:
        slab(mat,[(k*x,.329+(h-.329)*k,z-d) for x,h in corners],(0,0,.038),.01)
    if heavy or key=='scorpion':
        for i in range(-4,5):
            box(alloy,(i*half*.162,(y+.221)*.5,z-.038),(.015,y-.344,.014),.003)
    else:
        for i in range(3):
            box(alloy,(0,.282+i*(y-.32)/3,z-.036),(half*(1.352+.091*i),.014,.017),.004)
    for s in sides:
        rail(paint,[(s*.492,b.tower,-b.base),(s*.525,y+.114,z+.146),
                    (s*.477,y-.062,z+.023),(s*.314,.166,z-.032)],.034,10)
        if key in ('scorpion','gecko','wildcat'):
            projector(s*(half+.124),y-.038,z-.047,.103 if not low else .079,key=='scorpion')
            if key=='wildcat':
                projector(s*(half+.289),y-.024,z-.033,.068)
        else:
            box(black,(s*(half+.142),y-.044,z+.02),(.284,.163,.153),.035)
            for dx in (.091,.197):
                round_optic(s*(half+dx),y-.061,z-.059,.047)
            rail(led,[(s*(half+dx),y+dh,z-.084) for dx,dh in [(.017,-.012),(.085,.016),(.254,.016),(.257,-.062)]],.01)
    rail(black,[(-.469,.211,z+.231),(-.358,.193,z-.075),(.358,.193,z-.075),(.469,.211,z+.231)],.046,10)
    slab(silver,[(-.331,.148,z-.074),(.331,.148,z-.074),(.273,-.013,z+.279),(-.273,-.013,z+.279)],(0,-.022,0),.008)
    # Recovery reel, roller fairlead and a hanging shackle.
    box(black,(0,.262,z-.087),(.392,.114,.079),.018)
    for i in range(-9,10):
        tube(alloy,(i*.013,.279,z-.105),(i*.013+.009,.279,z-.105),.048,10)
    for dy in (-.025,.025):
        tube(nickel,(-.114,.244+dy,z-.158),(.114,.244+dy,z-.158),.009)
    rail(red,[(.049*cos(t),.181+.065*sin(t),z-.173) for t in steps(2.21,2*pi+.93,16)],.014)
    if key=='raptor':
        engine()
    elif key in ('scorpion','cobra'):
        # Twin inlet scoops between the shock towers.
        for s in sides:
            box(black,(s*.163,.725,-1.114),(.227,.117,.532),.027,-.161)
            box(alloy,(s*.163,.689,-1.379),(.203,.081,.037),.008)
            box(dark,(s*.163,.689,-1.402),(.174,.054,.013),.006)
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


def rear(z):
    truck,trail = b.key=='behemoth',b.key=='wildcat'
    y=.753 if truck or trail else .606
    b.belt(black,[(.106,.397,.513,z-.064),(.366,.49,.567,z), (y,.539,.619,z-.033)],.024)
    for s in sides:
        rail(b.paint,[(s*.544,.429,.606),(s*.571,.329,z-.218),
                      (s*.439,.262,z+.062),(s*.47,y,z+.012)],.034,10)
        box(black,(s*.438,y-.091,z+.016),(.251,.166,.12),.021)
        for i in (-1,1):
            x=s*(.438+i*.056)
            tube(ruby,(x,y-.091,z+.056),(x,y-.091,z+.088),.057,20)
            tube(red,(x,y-.091,z+.087),(x,y-.091,z+.094),.041,18)
    for i in range(6):
        box(alloy,(0,y-.069-.051*i,z+.009),(.54,.024,.042),.004)
    box(black,(0,.215,z+.046),(.492,.113,.046),.008)
    lettering(b.key.upper(),.076,white,lambda x,h:(x,.212+h,z+.071))
    tube(black,(-.423,.122,z+.05),(.423,.122,z+.05),.032)
    if truck:
        # Long utility bed with tie-downs, folded edges and service cases.
        box(b.paint,(0,.849,1.53),(1.476,.196,1.694),.041)
        for s in sides:
            for i in range(5):
                x=.744*s
                box(black,(x,.846,.842+.321*i),(.023,.149,.043),.006)
            rail(black,[(s*.691,.893,.721),(s*.691,1.093,.769),
                        (s*.691,1.093,2.28),(s*.691,.841,2.321)],.027)
            box(alloy,(s*.292,1.053,1.196),(.497,.259,.724),.035)
            for i in (-1,1):
                box(black,(s*.292+i*.141,1.074,1.198),(.046,.236,.749),.014)
        box(black,(0,.988,2.296),(1.372,.14,.089),.012)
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
        for i in range(5):
            box(black,(0,y+.081,z-.147-.098*i),(.578,.035,.053),.009)
        for s in sides:
            tube(alloy,(s*.361,y,.743),(s*.361,y+.351,.89),.047)
            tube(black,(s*.361,y+.342,.885),(s*.361,y+.379,.903),.058)
        if b.key=='scorpion':
            rail(b.paint,[(-.55,y+.027,z-.342),(-.411,1.087,z-.067),
                          (.411,1.087,z-.067),(.55,y+.027,z-.342)],.036,10)
            box(red,(0,1.093,z-.031),(.479,.035,.031),.006)

