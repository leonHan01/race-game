"""Long wheelbase, open-sided expedition Jeep. Heights relative to the lifted body."""
from math import pi, sin, cos, radians, exp
import __main__ as b
from __main__ import (material, box, tube, rail, rings, slab, steps, lettering,
                      black, dark, skirt, chrome, nickel, silver, alloy, rubber, tyre,
                      window, glass, ruby, red, led, amber, white)
from blender_4x4_lights import lens

sides = (-1, 1)
crimson = material('Oxide red', 'ba2037', .46, .31)
canvas = material('Olive canvas', '505840', 0, .86)
sand = material('Bedroll', 'c9a782', 0, .8)
ochre = material('Trail shield', 'e1bd61', .24)
plate_ink = material('Plate lettering', 'ffffff', 0, .42)


def wheel():
    r, w = b.r, b.tw
    rim = r*.49
    contour = [(0,r-.04),(.66*w,r-.04),(.82*w,r-.049),(.95*w,.87*r),
               (w,.784*r),(.982*w,.612*r),(.9*w,rim),(.69*w,rim-.012)]
    b.tyre_shell(contour,60)
    for s in sides:
        b.ultra4_tread(s,.041)
        b.hoop(tyre,s*w,.80*r,.788*r,.01)
    b.sidewall_script(1,contour,.704*r,.107*r,'BFGoodrich',pi,white)
    b.sidewall_script(1,contour,.704*r,.092*r,'KRAWLER   T/A',0,white)
    b.sidewall_script(1,contour,.67*r,.048*r,'M/T   4X4',pi/2)
    b.rotor(rim,.365)
    b.centre(rim,5,crimson)
    b.lathe(black,[(w*.79,rim*.94),(w*.91,rim*1.115),(w*.99,rim*1.097),
                   (w,rim*.883),(w*.945,rim*.858),(w*.78,rim*.901)])
    for i in range(5):
        a = i*2*pi/5
        # Each spoke flares where the crimson casting meets the beadlock.
        rings(crimson,[[(w*x, rim*u*cos(a+t), rim*u*sin(a+t)) for t,x in
               [(-d,h-.18),(-d,h-.045),(-d*.76,h),(d*.76,h),(d,h-.045),(d,h-.18)]]
               for u,d,h in [(.25,.45,.95),(.46,.235,.95),(.74,.167,.87),(.94,.24,.925)]])
    for a in steps(0,2*pi,24)[:-1]:
        y,z = rim*.99*cos(a),rim*.99*sin(a)
        tube(silver,(w*.989,y,z),(w*1.023,y,z),.016,8)
        tube(black,(w*1.023,y,z),(w*1.03,y,z),.007,6)
    return rim


def plate(y,z,sign):
    box(silver,(0,y,z),(.456,.152,.024),.01)
    box(dark,(0,y,z+sign*.013),(.438,.136,.006),.003)
    lettering('F  F7500',.099,plate_ink,lambda u,v:(sign*u,y+v,z+sign*.018),2)


def headlamp(s):
    # A smoked, dished reflector set back under the lip of the brow.
    x,y = s*.518,.624
    def arc(r,z):
        return [(x+s*r*cos(a),y+r*sin(a),z) for a in steps(0,2*pi,36)]
    tube(skirt,(x,y,-1.795),(x,y,-1.842),.146,36)
    b.patch(black,[arc(.147,-1.831),arc(.144,-1.867),arc(.135,-1.881),
                   arc(.123,-1.883),arc(.113,-1.872),arc(.108,-1.846)])
    b.patch(alloy,[arc(.118,-1.879),arc(.115,-1.878),arc(.111,-1.868)])
    b.patch(black,[arc(.112,-1.869),arc(.092,-1.857),arc(.066,-1.851),arc(.04,-1.85)])
    for i in range(9):
        a = pi+.38+i*.29
        b.patch(alloy,[[(x+s*r*cos(t),y+r*sin(t),z) for t in [a,a+.12]]
                       for r,z in [(.094,-1.86),(.107,-1.869)]])
    tube(glass,(x,y,-1.844),(x,y,-1.854),.065,24)
    lens(x,y,-1.854,.033)
    # Smaller, unlit fog lamp in the lower corner of the surround.
    x,y = s*.571,.396
    tube(black,(x,y,-1.805),(x,y,-1.858),.056,24)
    b.patch(skirt,[arc(.057,-1.854),arc(.052,-1.867),arc(.041,-1.867),arc(.036,-1.857)])
    tube(glass,(x,y,-1.856),(x,y,-1.862),.038,20)
    tube(alloy,(x,y,-1.862),(x,y,-1.866),.014,14)


def grille():
    # The upper blade is a single folded strip. The lower edge dips over
    # the inboard corners of the lamps and returns up to the hood seam.
    stations = [(.205,.716,.842,0),(.279,.713,.841,0),(.308,.694,.841,.001),
                (.362,.642,.84,.002),(.378,.64,.839,.003),(.474,.681,.838,.005),
                (.583,.742,.834,.008),(.633,.774,.826,.014),(.654,.793,.812,.022)]
    rings(b.paint,[[(s*x,y,z+d) for y,z in
          [(lo,-1.811),(lo,-1.889),(lo+.005,-1.897),(hi-.007,-1.899),
           (hi,-1.891),(hi,-1.813)]] for s in sides for x,lo,hi,d in stations[::s]])
    rail(skirt,[(s*x,lo,-1.892+d) for s in sides for x,lo,hi,d in stations[::s]],.009,7,normal=(0,0,1))
    # Underfold between the badge and the top of the seven slots.
    slab(black,[(x,y,-1.886) for x,y in [(-.335,.652),(-.284,.729),
         (.284,.729),(.335,.652)]],(0,0,.088),.006)
    lettering('Jeep',.11,white,lambda u,v:(-u,.785+v,-1.901),4,.001)
    box(dark,(0,.505,-1.788),(.849,.437,.034),.016)
    for y in steps(.331,.699,14):
        box(black,(0,y,-1.807),(.798,.005,.006))
    # Seven deep openings with rolled edges. Shorter outer slots follow
    # the diagonal shoulders of the grille.
    for i in range(8):
        x = (i-3.5)*.086
        top = .67 if abs(x)<.29 else .604
        rings(black,[[(x+u*width,y,z) for u,z in
              [(-1,-1.802),(-1,-1.858),(-.77,-1.871),(-.45,-1.874),
               (.45,-1.874),(.77,-1.871),(1,-1.858),(1,-1.802)]]
              for y,width in [(.295,.036),(.335,.015),(top-.046,.014),(top-.017,.017),(top,.039)]])
    for s in sides:
        # Rounded cheeks taper into the opening below each headlight.
        rings(b.paint,[[(s*x,y,z) for x,z in [(inner,-1.783),(inner,-1.837),
            (inner+.014,-1.86),(outer-.053,-1.855),(outer-.021,-1.844),
            (outer-.004,-1.818),(outer,-1.79),(outer,-1.737),(inner,-1.737)]]
            for y,inner,outer in [(.296,.442,.609),(.313,.43,.645),(.348,.422,.663),
                  (.421,.415,.677),(.503,.369,.684),(.662,.228,.686),(.741,.188,.681),(.796,.192,.666)]])
        rail(black,[(s*x,y,-1.866) for x,y in [(.432,.311),(.423,.401),(.414,.434),
             (.38,.479),(.262,.604),(.213,.65),(.185,.661)]],.022,10,normal=(0,0,1))
        headlamp(s)
    # The perimeter seal turns down at the rounded corners of the hood.
    rail(skirt,[(s*x,y,z) for s in sides for x,y,z in [
         (.306,.855,-1.871),(.562,.853,-1.86),(.618,.846,-1.852),
         (.655,.827,-1.845),(.68,.79,-1.834),(.691,.719,-1.826),
         (.692,.589,-1.818),(.688,.512,-1.813)][::s]],.019,10,normal=(0,0,1))


def front():
    box(skirt,(0,.478,-1.155),(1.148,.56,1.18),.055)
    box(b.paint,(0,.566,-1.718),(1.348,.56,.124),.058)
    grille()
    # Faceted stubby bumper with a recessed deck and welded hoop feet.
    b.belt(black,[(.083,.422,-2.029,-1.68),(.143,.578,-2.079,-1.675),
                  (.196,.609,-2.079,-1.675),(.276,.607,-2.079,-1.675),
                  (.299,.547,-2.026,-1.69)],.008)
    b.belt(tyre,[(.297,.486,-2.019,-1.778),(.308,.475,-2.008,-1.789)],.004)
    path = [(.267,.477,-1.99),(.319,.471,-1.989),(.36,.451,-1.987),
            (.399,.419,-1.981),(.519,.298,-1.954)]
    rail(black,[(s*x,y,z) for s in sides for x,y,z in path[::s]],.033,14,normal=(0,0,1))
    for s in sides:
        tube(skirt,(s*.51,.294,-1.954),(s*.51,.313,-1.954),.051,12)
        slab(tyre,[(s*x,y,-2.081) for x,y in [(.223,.258),(.34,.264),(.488,.199),(.483,.165),(.223,.165)]],
             (0,0,.023),.006)
        # Oblong cutouts and countersunk fasteners on each bumper wing.
        rings(dark,[[(s*(.335+.054*cos(a)),.208+.021*sin(a),z)
                     for a in steps(0,2*pi,20)[:-1]] for z in [-2.08,-2.086]],round_section=True)
        for x in [.239,.448]:
            tube(alloy,(s*x,.186,-2.081),(s*x,.186,-2.089),.013,6)
        for x in [.17,.369]:
            tube(dark,(s*x,.308,-1.933),(s*x,.311,-1.933),.021,10)
            tube(alloy,(s*x,.31,-1.933),(s*x,.314,-1.933),.011,6)
    # Keep the fairlead aligned with the live winch cable origin.
    box(alloy,(0,.244,-2.081),(.431,.079,.023),.011)
    box(dark,(0,.244,-2.094),(.35,.043,.009),.004)
    plate(.128,-2.097,-1)


def bonnet():
    # Rounded leading edge, tapering shoulder, and a swept power bulge.
    def shoulder(w):
        return [(w-.064,.737),(w-.018,.745),(w-.003,.763),(w,.79),(w,.85),
                (w-.004,.874),(w-.016,.894),(w-.039,.909),(w-.086,.918),
                (w-.164,.922),(.459,.919),(.398,.918)]
    rings(b.paint, [[(s*x,y+dy,z) for s in sides for x,y in shoulder(w)[::-s]]
          for w,z,dy in [(.637,-1.866,-.059),(.665,-1.858,-.023),(.682,-1.837,-.009),
                         (.696,-1.797,-.002),(.707,-1.732,0),(.741,-1.17,0),
                         (.768,-.71,0),(.767,-.658,0),(.753,-.612,-.009)]])
    rings(b.paint,[[(s*u*w,y,z) for s in sides for u,y in
          [(1,.91),(.949,.922),(.877,h-.009),(.8,h-.003),(.68,h),(.43,h)][::-s]]
          for z,w,h in [(-1.74,.295,.924),(-1.691,.382,.942),(-1.605,.455,.955),
                        (-1.452,.484,.955),(-1.123,.484,.955),(-.84,.449,.955),(-.754,.386,.936)]])
    for i in range(7):
        box(skirt,((i-3)*.042,.957,-.912),(.026,.009,.139),.003)
    for s in sides:
        # Swept vents narrow at the nose. Fold each blade down into the
        # black well so the opening is visible at a shallow viewing angle.
        well = [(.195,-1.627),(.279,-1.602),(.341,-1.547),(.398,-1.43),
                (.417,-1.189),(.295,-1.189),(.25,-1.346)]
        slab(skirt,[(s*x,.957,z) for x,z in well],(0,-.017,0),.003)
        for i in range(4):
            z = -1.529+.081*i
            inner,outer = .229+.018*i,.324+.023*i
            rings(b.paint,[[(s*x,y,z+d) for d,y in [(-.029,.956),(-.018,.965),
                   (.023,.979),(.028,.976),(.028,.964),(.003,.955)]]
                   for x in [inner,outer]])
            tube(black,(s*inner,.968,z+.027),(s*outer,.968,z+.027),.006,6)
        slab(black,[(s*x,.963,z) for x,z in [(.289,-1.088),(.399,-1.088),
             (.428,-.934),(.284,-.934)]],(0,-.047,0),.008)
        tube(alloy,(s*.288,.97,-.97),(s*.423,.97,-.97),.014)
        box(skirt,(s*.354,.967,-1.014),(.046,.021,.075),.005)
        for i,m in enumerate([crimson,white,ochre]):
            box(m,(s*.354,.958,-1.112-.032*i),(.114,.004,.031))
        lettering('RUBICON',.115,white,lambda u,v:(s*(.735-.06*s*u),.820+v,-1.298-s*u))
        rail(black,[(s*.673,.891,-1.716),(s*.705,.952,-1.653),(s*.729,1.492,-.259)],.009)
        tube(silver,(s*.705,.952,-1.653),(s*.711,1.119,-1.217),.015)
        slab(black,[(s*x,y,-1.736) for x,y in [(.61,.887),(.682,.862),
             (.712,.908),(.677,.947)]],(0,0,.056),.006)
        tube(alloy,(s*.688,.92,-1.703),(s*.711,.92,-1.703),.015,8)
        for i in range(9):
            tube(alloy,(s*.705,.951+i*.006,-1.659+i*.016),
                 (s*.706,.955+i*.006,-1.648+i*.016),.018,8)
        rail(skirt,[(s*x,.755,z) for x,z in [(.68,-1.796),(.704,-1.732),(.736,-1.17),(.766,-.709)]],.009)
        for z in [-1.689,-.839]:
            x = s*(.76+.06*(z+.84))
            box(black,(x,.753,z),(.037,.124,.056),.009)
            tube(nickel,(x+s*.016,.769,z-.028),(x+s*.016,.769,z+.028),.009,7)
    # White mountain silhouette and seven-slot stencil.
    for x,h in [(-.077,.085),(.018,.121),(.099,.059)]:
        slab(white,[(x-.087,.959,-1.222),(x,.959,-1.222+h),(x+.087,.959,-1.222)],(0,.002,0))
    box(white,(0,.958,-1.365),(.336,.004,.113))
    lettering('Jeep',.108,skirt,lambda u,v:(-u,.961,-1.365+v),3,.001)
    for i in range(7):
        box(white,((i-3)*.026,.958,-1.489),(.014,.004,.094))
    for s in sides:
        tube(white,(s*.134,.957,-1.463),(s*.134,.96,-1.463),.032,14)


def open_quarters(s):
    # Bare wheel openings. The panels end flush with the body sides.
    # Carry the front indicator on the grille cheek with no wing beneath it.
    tube(black,(s*.644,.456,-1.807),(s*.644,.456,-1.857),.023,14)
    tube(amber,(s*.644,.456,-1.857),(s*.644,.456,-1.863),.016,14)
    # Close the gap under the hood with a recessed, vented engine panel.
    rings(b.paint,[[(s*x,y,z) for x,y in [(w-.087,.626),(w-.02,.626),
            (w,.645),(w,.734),(w-.034,.773),(w-.087,.773)]]
            for z,w in [(-1.774,.664),(-1.63,.683),(-1.104,.718),(-.739,.745)]],.006)
    for i in range(5):
        z = -1.203+i*.064
        x = .718+.068*(z+1.104)
        box(skirt,(s*x,.687,z),(.013,.058,.028),.005,-.25)
    slab(b.paint,[(s*.681,y,z) for z,y in [(.26,.132),(.608,.132),(.756,.43),
         (.886,.561),(1.096,.634),(1.434,.65),(1.671,.586),(1.818,.431),
         (1.841,.812),(1.81,.845),(.26,.845)]],(s*.129,0,0),.012)
    slab(b.paint,[(s*.68,y,z) for z,y in [(-.477,.143),(-.604,.143),(-.79,.498),
         (-.956,.616),(-.728,.858),(-.48,.858)]],(s*.13,0,0),.01)
    box(b.paint,(s*.765,.185,0),(.095,.108,1.15),.013)
    rail(black,[(s*x,.155,z) for x,z in [(.63,-.586),(.883,-.49),(.883,.49),(.63,.586)]],.038)
    for z in [-.673,1.546]:
        box(skirt,(s*.813,.821,z),(.011,.014,.19 if z<0 else .48),.004)


def half_door(s,extension):
    # Leave room for a longer rear quarter behind the single door.
    first,last = -.483-extension,.267+extension
    # Skin section from the folded lower edge to the window seal. The
    # shoulder swells above the handle before turning inwards at the top.
    section = [(.752,.249),(.778,.234),(.798,.237),(.809,.247),(.813,.27),
               (.814,.304),(.818,.323),(.818,.651),(.82,.687),(.829,.724),
               (.831,.766),(.826,.794),(.812,.818),(.781,.829),(.75,.819)]
    rings(b.paint,[[(s*(x-pull),y+rise*max(0,(.35-y)/.116),z) for x,y in section]
        for z,pull,rise in [(first,.023,.047),(first+.009,.007,.021),(first+.033,0,0),
                           (last-.065,0,0),(last-.021,.003,.013),(last-.006,.008,.031),(last,.019,.058)]])
    box(skirt,(s*.76,.536,(last+first)/2),(.076,.614,last-first+.012),.029)
    rail(black,[(s*.805,y,z) for z,y in [(first,.83),(first,.304),(first+.012,.266),
           (first+.046,.235),(last-.056,.235),(last-.019,.257),(last,.305),(last,.832)]],.008)
    rail(skirt,[(s*.789,.831,z) for z in [first,last]],.014)
    # A pocket behind the handle and a separate pivoting pull.
    latch = last-.161
    b.oval(skirt,(s*.828,.738,latch),(.01,.036,.113),10)
    rail(black,[(s*x,.75,latch+u) for x,u in [(.829,-.092),(.853,-.071),
          (.86,-.044),(.86,.063),(.85,.087),(.83,.093)]],.014,10,normal=(0,1,0))
    tube(nickel,(s*.839,.741,latch+.079),(s*.861,.741,latch+.079),.009)
    for y in [.362,.692]:
        slab(black,[(s*.823,y+v,first+u) for u,v in [(-.04,-.04),(.079,-.023),(.079,.023),(-.04,.04)]],(s*.016,0,0),.004)
        tube(alloy,(s*.843,y-.043,first),(s*.843,y+.043,first),.014)
        for dz in [-.024,.056]:
            tube(silver,(s*.838,y,first+dz),(s*.844,y,first+dz),.006,6)
    slab(window,[(s*.786,y,z-extension) for z,y in [(-.47,.836),(-.32,1.095),(-.309,.836)]],(s*.006,0,0))
    rail(black,[(s*.79,.83,first),(s*.79,1.102,first+.165),(s*.79,.836,first+.176)],.012)
    # A tapered mirror pod with a lip around the reflective insert.
    rail(black,[(s*.758,.887,first-.075),(s*.953,.912,first-.081),(s*.963,.997,first-.081)],.023)
    for mat,levels in [(black,[(-.135,.48),(-.116,.86),(-.085,1),(-.031,.996),(-.024,.956)]),
                       (nickel,[(-.03,.9),(-.021,.883)])]:
        rings(mat,[[(s*(.978+w*u),1.033+w*h,first+z) for u,h in
            [(-.097,-.039),(-.092,-.068),(-.067,-.077),(.066,-.074),(.093,-.061),(.104,-.033),
             (.104,.041),(.096,.068),(.069,.079),(-.059,.08),(-.087,.069),(-.097,.042)]]
             for z,w in levels],round_section=True)
    def label(text,size,x,y,z,ink=white):
        lettering(text,size,ink,lambda u,v:(s*x,y+v,z-s*u),2)
    label('Jeep',.083,.813,.699,-.682-extension)
    label('4x4',.055,.813,.77,-.658-extension)
    label('NITTO',.102,.813,.746,1.367+extension)
    badge = first+.448
    for x,scale,m in [(.82,1,ochre),(.823,.91,black)]:
        slab(m,[(s*x,.517+y*scale,badge+u*scale) for u,y in
             [(-.124,.17),(.124,.17),(.124,-.116),(0,-.185),(-.124,-.116)]],(s*.002,0,0))
    box(ochre,(s*.827,.612,badge),(.005,.121,.211))
    label('318',.108,.831,.611,badge,black)
    label('TRAIL',.057,.827,.495,badge,ochre)
    label('4X4',.049,.827,.436,badge,ochre)
    for i,text in enumerate(['ARB','OFF ROAD','KMC']):
        box(white,(s*.821,.48-.059*i,latch),(.005,.047,.128),.002)
        label(text,.038 if i!=1 else .023,.825,.48-.059*i,latch,black)


def cockpit():
    box(black,(0,.165,.024),(1.48,.122,1.21),.036)
    box(black,(0,.495,-.563),(1.36,.586,.179),.04)
    box(skirt,(0,.777,-.554),(1.498,.224,.273),.053)
    box(black,(0,.449,.015),(.215,.314,.679),.052)
    tube(alloy,(0,.58,-.143),(0,.737,-.124),.015)
    b.oval(black,(0,.747,-.124),(.034,.037,.034),10)
    # Narrow screen in a raked frame, open sides under the cage.
    slab(window,[(x,y,z) for x,y,z in [(-.737,.89,-.612),(.737,.89,-.612),
         (.69,1.481,-.283),(-.69,1.481,-.283)]],(0,0,.009))
    for s in sides:
        x = s*.368
        box(skirt,(x,.436,.112),(.502,.152,.538),.066)
        def bolster(height,width,depth):
            return [(x+u*width,height,depth+d) for u,d in [
                 (-1,-.064),(-.932,-.122),(-.782,-.13),(-.623,-.057),(-.4,-.033),
                 (.4,-.033),(.623,-.057),(.782,-.13),(.932,-.122),(1,-.064),
                 (.95,.053),(.686,.08),(-.686,.08),(-.95,.053)]]
        rings(skirt,[bolster(*point) for point in [
             (.44,.227,.205),(.55,.254,.218),(.715,.235,.253),(.879,.266,.271),
             (.972,.252,.285),(1.045,.202,.302),(1.104,.152,.311)]],.009)
        box(black,(x,1.164,.316),(.312,.26,.16),.064)
        for t in sides:
            rail(crimson,[(x+t*w,y,z) for w,y,z in [(.163,.552,.159),(.145,.838,.207),
                 (.12,1.021,.262),(.114,1.063,.312)]],.021,8)
            rail(alloy,[(x+t*w,y,z) for w,y,z in [(.224,.542,.109),(.21,.702,.146),
                 (.246,.896,.155),(.223,.976,.172),(.15,1.055,.184)]],.004,5)
        rail(black,[(s*.783,.811,-.659),(s*.739,.911,-.611),(s*.701,1.462,-.291),
                   (s*.694,1.49,-.221),(s*.697,1.49,1.317),(s*.722,.822,1.743)],.047,12)

        rail(skirt,[(s*.578,.89,-.632),(s*.39,.95,-.599),(s*.105,.969,-.586)],.013)
    for z in [-.275,1.293]:
        tube(black,(-.706,1.484,z),(.706,1.484,z),.047)
    box(skirt,(0,1.512,.509),(1.461,.044,1.674),.018)
    rail(black,[(-.368+.16*cos(a),.839+.16*sin(a),-.298+.042*sin(a))
                for a in steps(0,2*pi,28)],.017)
    tube(black,(-.368,.783,-.509),(-.368,.839,-.298),.051)
    for a in [0,pi,-pi/2]:
        tube(alloy,(-.368,.839,-.298),(-.368+.157*cos(a),.839+.157*sin(a),-.298+.042*sin(a)),.02)


def equipment_case(x, z, width, depth, top, shell, medical=False):
    # Rubber gasket between the pressed lid and base. The latch toggles and
    # folded handle face outwards so they read from the chase camera.
    joint = top-.088
    box(shell,(x,(joint+1.59)/2,z),(width,joint-1.59,depth),.026)
    box(skirt,(x,joint,z),(width+.016,.023,depth+.016),.008)
    box(shell,(x,joint+.046,z),(width+.008,.084,depth+.008),.021)
    edge = z+depth/2
    for s in sides:
        u = x+s*(width*.5-.081)
        box(skirt,(u,joint,edge+.01),(.071,.11,.034),.007)
        box(alloy,(u,joint,edge+.03),(.043,.076,.011),.004)
        tube(nickel,(u-.026,joint+.025,edge+.039),(u+.026,joint+.025,edge+.039),.007,6)
        for d in sides:
            box(skirt,(x+s*(width/2-.022),joint-.036,z+d*(depth/2-.022)),(.062,.169,.062),.012)
        for offset in [-.145,0,.145]:
            box(shell,(x+s*width/2,joint-.009,z+offset),(.026,.16,.038),.007)
    span = min(.112,width*.2)
    rail(skirt,[(x+u,joint-.021,edge+d*(.34 if width>1 else 1)) for u,d in
         [(-span,0),(-span,.047),(-span+.021,.066),(span-.021,.066),(span,.047),(span,0)]],.013)
    # Rounded lid lip and recessed fasteners catch the light along the rim.
    w,d = width/2-.028,depth/2-.027
    rail(shell,[(x+u,top,z+v) for u,v in [
          (-w,-d+.025),(-w+.025,-d),(w-.025,-d),(w,-d+.025),(w,d-.025),
          (w-.025,d),(-w+.025,d),(-w,d-.025),(-w,-d+.025)]],.008,6,normal=(0,1,0))
    for side in sides:
        for end in sides:
            u,v = x+side*(w-.024), z+end*(d-.024)
            tube(alloy,(u,top-.002,v),(u,top+.005,v),.012,7)
            tube(dark,(u,top+.004,v),(u,top+.007,v),.005,6)
    if medical:
        # A single face avoids coplanar overlap in the centre of the cross.
        slab(white,[(x+u*.036,top+.005,z+v*.036) for u,v in [
             (-1,-3),(1,-3),(1,-1),(3,-1),(3,1),(1,1),
             (1,3),(-1,3),(-1,1),(-3,1),(-3,-1),(-1,-1)]],(0,-.006,0))
    else:
        # Raised stiffeners leave a clear field for the inventory stencil.
        label = x if width > 1 else x-.116
        for u in steps(x-width/2+.08,x+width/2-.08,8):
            if abs(u-label) > .147:
                box(shell,(u,top,z),(.05,.029,depth-.105),.009)
        box(skirt,(label,top+.004,z),(.24,.008,.105),.003)
        for i in range(6):
            box(ochre if i<2 else alloy,(label-.085+.034*i,top+.003,z+.084),(.026,.006,.013),.002)
        lettering('318',.094,sand,lambda u,v:(label+u,top+.01,z-v),2)


def rolled_mat(z):
    y = 1.733
    # Pinch the foam at the webbing bands and roll a loose lip at either end.
    profile = [(-.576,.132),(-.56,.14),(-.369,.14),(-.335,.128),(-.282,.128),
               (-.252,.14),(.252,.14),(.282,.128),(.335,.128),(.369,.14),(.56,.14),(.576,.132)]
    rings(sand,[[(x,y+r*cos(a),z+r*sin(a)) for a in steps(0,2*pi,24)[:-1]]
                for x,r in profile],round_section=True)
    for s in sides:
        rail(canvas,[(s*.578,y+(.018+.0064*a)*cos(a),z+(.018+.0064*a)*sin(a))
                     for a in steps(0,17,46)],.005,5)
        tube(skirt,(s*.279,y,z),(s*.338,y,z),.136,24)
        box(alloy,(s*.309,y+.031,z-.134),(.08,.06,.018),.006)
        box(skirt,(s*.309,y+.031,z-.145),(.05,.033,.008))
        tube(nickel,(s*.28,y+.031,z-.15),(s*.338,y+.031,z-.15),.005,6)
    # Bound edges and a stitched hem along the rolled fabric.
    for s in sides:
        rail(canvas,[(s*.55,y+.141*cos(a),z+.141*sin(a)) for a in steps(0,2*pi,26)],.004,5)
    for a in [-1.09,-1.148]:
        rail(canvas,[(x,y+r*cos(a),z+r*sin(a)) for x,r in profile],.003,5,normal=(0,1,0))


def duffel(z, half_depth):
    # Compression folds travel diagonally out from both straps. A flattened
    # underside keeps the bag on the rack rather than balanced on a point.
    def loop(x,scale,strap=False):
        result = []
        for a in steps(0,2*pi,22)[:-1]:
            c,d = cos(a),sin(a)
            fold = sin(79*abs(x)+2.9*d+.9*c)+.52*sin(119*x+3*c-2*d)
            gathered = exp(-((abs(x)-.31)/.14)**2)
            radius = scale if strap else scale+.026*fold*(.22+gathered)
            y = max(-.158,.17*c*(1+.34*d*d)*radius)
            result.append((x,1.748+y,z+half_depth*d*(1+.26*c*c)*radius))
        return result
    profile = [(x,(.965+.024*sin(15*x)-.113*exp(-((abs(x)-.285)/.057)**2)
                   -.25*max(0,(abs(x)-.565)/.068)**2)) for x in steps(-.633,.633,44)]
    rings(canvas,[loop(x,f) for x,f in profile],round_section=True)
    for s in sides:
        # Piping, carrying handle and webbing with brass cam buckles.
        seam = loop(s*.59,.944)
        rail(skirt,seam+seam[:1],.006,5)
        rail(skirt,[(s*x,1.763,z+d) for x,d in [(.63,-.087),(.686,-.067),(.686,.067),(.63,.087)]],.013,6)
        rings(skirt,[loop(s*x,.942,True) for x in [.254,.317]],round_section=True)
        box(ochre,(s*.285,1.908,z-.046),(.081,.018,.078),.005)
        box(black,(s*.285,1.919,z-.046),(.055,.008,.043))
        tube(alloy,(s*.285-.035,1.923,z-.047),(s*.285+.035,1.923,z-.047),.006,6)
        rail(skirt,[(s*x,y,z+d) for x,y,d in [(.256,1.857,.128),(.232,1.894,.095),
             (.163,1.914,.083),(.083,1.914,.087),(.05,1.88,.124)]],.009,6)
        # Double seams down each end pocket.
        for u in [.487,.497]:
            rail(black,loop(s*u,.999)[-6:]+loop(s*u,.999)[:7],.0035,5)
    rail(black,[(x,1.748+.169*f,z-.019) for x,f in profile],.009,6,normal=(0,0,1))
    box(nickel,(.11,1.917,z-.019),(.047,.012,.025),.004)
    box(sand,(.113,1.913,z-.063),(.016,.011,.091),.003)


def cargo_net(front, rear, middle):
    # Follow the load over the roll, rigid lids and soft bag. Each transverse
    # cord hooks into the top rail instead of passing through the basket.
    rows = [(front+.194,1.892),(front+.47,1.907),(front+.769,1.907),
            (middle,1.931),(rear-.532,1.885),(rear-.238,1.885)]
    columns = [-.55,-.173,.173,.55]
    for x in columns:
        path = [(x,1.703,front),(x,1.817,front+.056)]
        for i,(z,h) in enumerate(rows):
            if i in (3,4):
                # Round over the cases, then pull down between the loads.
                sign = -1 if i==3 else 1
                path.append((x+.006*sign,1.905,middle+.196*sign))
            path.append((x,h,z))
        path += [(x,1.862,rear-.092),(x,1.699,rear)]
        rail(skirt,path,.014,7)
        for z in [front,rear]:
            tube(alloy,(x-.024,1.697,z),(x+.024,1.697,z),.028,8)
    for z,h in rows:
        rail(rubber,[(x,y,z) for x,y in [(-.697,1.752),(-.646,h-.034),(-.55,h+.016),
             (-.352,h+.009),(-.173,h+.016),(.01,h+.009),(.173,h+.016),(.361,h+.009),(.55,h+.016),(.646,h-.034),(.697,1.752)]],
             .012,7,normal=(0,0,1))
        for x in columns:
            tube(black,(x-.027,h+.012,z),(x+.027,h+.012,z),.019,7)
        for s in sides:
            rail(nickel,[(s*x,y,z) for x,y in [(.691,1.761),(.721,1.731),(.757,1.706),
                  (.752,1.677),(.73,1.663),(.702,1.685)]],.007,6,normal=(0,0,1))


def roof(extension):
    # Pack from both ends of the rack. The soft roll compresses between the two bundles.
    front,rear = -.346-extension,1.441+extension
    case_depth = .498
    case_z = front+.378+case_depth*.5
    rope_z = case_z+case_depth*.5+.117
    poles_z = rear-.738
    middle = (rope_z+poles_z)*.5
    for y in [1.563,1.697]:
        rail(black,[(x,y,z) for x,z in [(-.727,front+.08),(-.66,front),(.66,front),
              (.727,front+.08),(.727,rear-.066),(.66,rear),(-.66,rear),(-.727,rear-.066),(-.727,front+.08)]],.022,
              normal=(0,1,0))
    for z in steps(front+.115,rear-.114,8):
        tube(black,(-.729,1.572,z),(.729,1.572,z),.018)
        for s in sides:
            tube(black,(s*.72,1.54,z),(s*.72,1.7,z),.015)
    for s in sides:
        for i in range(3):
            x = s*(.297+.139*i)
            box(black,(x,1.576,front-.011),(.138,.124,.102),.017)
            tube(glass,(x,1.57,front-.053),(x,1.57,front-.069),.051,12)
            lens(x,1.57,front-.071,.034)
    tube(black,(-.727,1.574,front+.194),(.727,1.574,front+.194),.02)
    for x in steps(-.616,.616,6):
        box(skirt,(x,1.586,(front+rear)/2),(.052,.017,rear-front-.087),.004)
    # A bundle of collapsible tent poles with metal ferrules and tie bands.
    z = poles_z
    for y,d in [(1.617,-.026),(1.617,.026),(1.663,0),(1.707,-.026),(1.707,.026),(1.751,0)]:
        tube(alloy,(-.608,y,z+d),(.608,y,z+d),.024,9)
        for sign in sides:
            tube(nickel,(sign*.565,y,z+d),(sign*.611,y,z+d),.0245,9)
            tube(dark,(sign*.61,y,z+d),(sign*.613,y,z+d),.017,9)
    for x in [-.401,.398]:
        box(skirt,(x,1.687,z),(.051,.188,.101),.012)
        box(ochre,(x,1.785,z),(.052,.009,.051),.004)
    # Recovery rope wound around a flat spool in the gap next to the bag.
    z = rope_z
    tube(black,(-.551,1.732,z),(.551,1.732,z),.04,10)
    for x in steps(-.498,.498,5):
        tube(canvas,(x-.043,1.695,z),(x+.043,1.695,z),.064,14)
    for x in [-.421,-.08,.313]:
        tube(skirt,(x-.018,1.705,z),(x+.018,1.705,z),.069,14)
    for i in range(4):
        y=1.768+.021*i
        rail(ochre,[(x,y,z+d) for x,d in [(-.492,-.037),(.492,-.037),(.537,-.026),
            (.551,0),(.537,.026),(.492,.037),(-.492,.037),(-.537,.026),(-.551,0),
            (-.537,-.026),(-.492,-.037)]],.012,7,normal=(0,1,0))
    for x in [-.376,.33]:
        box(skirt,(x,1.803,z),(.043,.101,.102),.012)
    rolled_mat(front+.194)
    equipment_case(0,case_z,1.2,case_depth,1.875,black)
    duffel(middle,min(.198,(poles_z-rope_z)*.5-.072))
    equipment_case(-.226,rear-.385,.787,.576,1.853,black)
    equipment_case(.412,rear-.385,.423,.576,1.853,crimson,medical=True)
    cargo_net(front,rear,middle)


def load_bay():
    # Raised deck behind the seats. The drawers fill the space inside the
    # cage, leaving the outer bars and ladder accessible from either side.
    box(skirt,(0,.813,.875),(1.412,.074,1.113),.019)
    box(black,(0,.958,.899),(1.286,.216,1.014),.024)
    box(alloy,(0,1.069,.899),(1.306,.018,1.032),.005)
    for s in sides:
        for z in [.64,1.151]:
            box(skirt,(s*.647,.956,z),(.022,.166,.475),.009)
            box(black,(s*.659,.956,z),(.012,.143,.452),.005)
            box(dark,(s*.668,.986,z),(.013,.059,.153),.006)
            tube(alloy,(s*.68,.996,z-.066),(s*.68,.996,z+.066),.009,7)
            for end in sides:
                tube(nickel,(s*.664,.919,z+end*.192),(s*.673,.919,z+end*.192),.008,6)
        # Rugged side-opening transit case with a lid seal and toggle latches.
        x = s*.319
        box(black,(x,1.196,.682),(.603,.234,.547),.035)
        box(skirt,(x,1.279,.682),(.617,.027,.556),.007)
        box(black,(x,1.323,.682),(.609,.07,.554),.021)
        for z in [.489,.874]:
            box(alloy,(s*.63,1.275,z),(.022,.082,.048),.006)
            tube(silver,(s*.646,1.292,z-.026),(s*.646,1.292,z+.026),.007,6)
        for z in [.44,.562,.797,.922]:
            box(skirt,(s*.619,1.17,z),(.028,.142,.029),.006)
        lettering('4WD',.079,silver,lambda u,v:(s*.623,1.185+v,.68-s*u),2)
        # Lock the cases down to the tray with webbing and brass buckles.
        for z in [.529,.832]:
            rail(skirt,[(s*u,y,z) for u,y in [(.069,1.078),(.066,1.33),(.109,1.365),
                   (.59,1.365),(.647,1.327),(.651,1.09),(.614,1.062)]],.016,6,normal=(0,0,1))
            box(ochre,(s*.662,1.141,z),(.013,.041,.052),.003)
            box(dark,(s*.67,1.141,z),(.008,.019,.03))
    # A canvas tool roll lies crosswise on the rear shelf.
    tube(canvas,(-.608,1.237,1.188),(.608,1.237,1.188),.158,24)
    for s in sides:
        tube(skirt,(s*.365,1.237,1.188),(s*.41,1.237,1.188),.163,24)
        rail(black,[(s*.611,1.237+.133*cos(a),1.188+.133*sin(a))
                    for a in steps(0,2*pi,20)],.008,6)


def recovery_mount(s):
    # Perforated jack rail, lifting shoe and removable handle on the cage.
    for z in [.479,1.184]:
        box(black,(s*.734,1.425,z),(.142,.122,.067),.011)
        tube(alloy,(s*.799,1.424,z),(s*.822,1.424,z),.021,8)
    box(black,(s*.789,1.411,.875),(.048,.072,1.02),.009)
    for z in steps(.549,1.326,15):
        box(dark,(s*.814,1.411,z),(.006,.033,.026),.002)
    tube(alloy,(s*.812,1.473,.421),(s*.812,1.473,1.25),.018,10)
    tube(skirt,(s*.812,1.473,.956),(s*.812,1.473,1.271),.022,10)
    for z in [.624,1.107]:
        box(black,(s*.817,1.454,z),(.061,.101,.038),.007)
    box(crimson,(s*.817,1.404,.468),(.065,.099,.105),.009)
    box(black,(s*.799,1.369,.401),(.119,.043,.146),.008)
    tube(nickel,(s*.837,1.415,.467),(s*.857,1.415,.467),.016,6)


def cargo():
    load_bay()
    # Side ladders, strapped canvas pannier, rigid toolbox and auxiliary fuel.
    for s in sides:
        recovery_mount(s)
        for z in [.948,1.313]:
            rail(black,[(s*.71,1.571,z),(s*.815,1.452,z),(s*.839,.863,z),(s*.764,.822,z)],.024)
        for y in steps(.91,1.35,4):
            tube(black,(s*.837,y,.948),(s*.837,y,1.313),.019)
            tube(skirt,(s*.837,y,1.036),(s*.837,y,1.225),.023)
        x = s*.268
        box(crimson,(x,1.126,1.619),(.397,.623,.237),.056)
        box(black,(x,1.369,1.621),(.201,.061,.241),.016)
        tube(crimson,(x+s*.122,1.411,1.619),(x+s*.122,1.476,1.619),.056,10)
        for t in sides:
            tube(crimson,(x-.15,1.119-t*.168,1.74),(x+.15,1.119+t*.168,1.74),.014)
        tube(black,(s*.781,.863,1.791),(s*.781,1.864,1.791),.009)
        tube(alloy,(s*.781,.823,1.791),(s*.781,1.001,1.791),.024)
    box(canvas,(-.868,1.088,1.539),(.259,.49,.53),.082)
    box(canvas,(-.996,1.158,1.538),(.096,.24,.488),.044)
    for z in [1.398,1.68]:
        rail(skirt,[(x,y,z) for x,y in [(-.785,1.284),(-.947,1.337),(-1.054,1.262),
              (-1.054,1.093),(-1.002,.928),(-.913,.852),(-.78,.852)]],.017)
        box(alloy,(-1.057,1.062,z),(.024,.047,.057),.005)
    # Short folding spade secured diagonally to the outer canvas pocket.
    tube(black,(-1.077,1.217,1.397),(-1.077,1.051,1.765),.021,10)
    tube(alloy,(-1.077,1.15,1.544),(-1.077,1.092,1.673),.024,10)
    rail(black,[(-1.077,y,z) for y,z in [(1.061,1.744),(1.122,1.785),(1.063,1.817),
         (.99,1.784),(1.061,1.744)]],.013)
    slab(skirt,[(-1.095,y,z) for y,z in [(1.114,1.379),(1.217,1.306),(1.306,1.342),
         (1.329,1.454),(1.176,1.497)]],(.037,0,0),.009)
    tube(alloy,(-1.099,1.189,1.463),(-1.099,1.241,1.346),.009,7)
    for z in [1.531,1.678]:
        y = 1.217-.45*(z-1.397)
        rail(skirt,[(x,y+dy,z) for x,dy in [(-.987,.055),(-1.107,.033),(-1.107,-.031),(-.98,-.049)]],.009)
    box(alloy,(.835,1.176,1.543),(.238,.632,.466),.042)
    for z in [1.397,1.693]:
        box(black,(.956,1.176,z),(.032,.591,.049),.008)
    box(black,(.835,1.508,1.543),(.059,.061,.182),.013)


def bicycle():
    # Folding bike lashed crossways above the spare, viewed from the rear.
    for s in sides:
        x,y = s*.443,1.552+s*.058
        for mat,r,th in [(rubber,.184,.023),(silver,.158,.009)]:
            rail(mat,[(x+r*cos(a),y+r*sin(a),1.847) for a in steps(0,2*pi,26)],th,7,normal=(0,0,1))
        for a in steps(0,2*pi,12)[:-1]:
            tube(silver,(x,y,1.847),(x+.156*cos(a),y+.156*sin(a),1.847),.004,5)
        tube(nickel,(x,y,1.803),(x,y,1.884),.024)
        tube(black,(s*.488,1.396,1.728),(s*.439,y,1.82),.024)
    def bar(x,y,u,v,r=.018):
        tube(black,(x,y,1.884),(u,v,1.884),r)
    bar(-.443,1.494,-.073,1.455)
    bar(-.443,1.494,-.162,1.706)
    bar(-.073,1.455,-.205,1.84,.023)
    bar(-.073,1.455,.305,1.779,.026)
    bar(-.162,1.706,.305,1.779)
    bar(.443,1.61,.264,1.908,.023)
    bar(.264,1.908,.406,1.946)
    box(skirt,(-.189,1.851,1.886),(.199,.047,.09),.021)
    tube(alloy,(-.073,1.455,1.878),(-.073,1.455,1.913),.072,18)
    bar(-.11,1.388,-.036,1.522,.011)


def tail():
    box(black,(0,.568,1.198),(1.291,.533,1.216),.039)
    box(b.paint,(0,.536,1.788),(1.608,.648,.124),.055)
    box(black,(0,.16,1.838),(1.518,.15,.246),.036)
    for s in sides:
        x = s*.672
        box(black,(x,.473,1.871),(.247,.342,.106),.027)
        box(ruby,(x,.473,1.927),(.193,.279,.037),.016)
        for y in [.396,.55]:
            box(red,(x,y,1.949),(.161,.056,.015),.007)
        box(amber,(x,.473,1.947),(.104,.038,.012),.005)
        for y in [.354,.426,.519,.593]:
            tube(black,(x-.098,y,1.968),(x+.098,y,1.968),.006,6)
        for t in sides:
            box(black,(x+t*.098,.473,1.961),(.019,.303,.029),.006)
        x = s*.292
        rail(crimson,[(x+u,y,1.973) for u,y in [(-.046,.165),(-.046,.061),(-.061,.014),
            (-.041,-.021),(0,-.037),(.041,-.021),(.061,.014),(.046,.061),(.046,.165)]],.018)
        tube(nickel,(x-.074,.147,1.973),(x+.074,.147,1.973),.018)
        tube(nickel,(s*.505,.022,1.765),(s*.505,.022,1.997),.056,20)
        tube(dark,(s*.505,.022,1.995),(s*.505,.022,1.999),.046,20)
    # A pressed rear crossmember, inset bolts and a tread plate.
    rail(alloy,[(-.704,.208,1.953),(-.518,.218,1.963),(.518,.218,1.963),(.704,.208,1.953)],.009)
    for x in [-.636,-.451,-.139,.139,.451,.636]:
        tube(alloy,(x,.157,1.956),(x,.157,1.971),.013,6)
    for x in steps(-.197,.197,10):
        box(skirt,(x,.191,1.964),(.022,.054,.014),.004)
    # Reduced-depth spare with staggered shoulder blocks and steel carrier.
    y = .861
    tube(black,(0,y,1.836),(0,y,2.008),.356,40)
    def ring(r,z):
        return [(r*cos(a),y+r*sin(a),z) for a in steps(0,2*pi,44)]
    b.patch(rubber,[ring(r,z) for r,z in [(.247,2.086),(.28,2.117),(.34,2.143),
          (.389,2.142),(.441,2.114),(.47,2.081)]])
    b.patch(black,[ring(r,z) for r,z in [(.267,2.055),(.278,2.129),(.269,2.145),
          (.229,2.145),(.223,2.127),(.218,2.004)]])
    b.patch(alloy,[ring(.271,2.145),ring(.268,2.149),ring(.265,2.146)])
    for a in steps(0,2*pi,20)[:-1]:
        x,v = .248*cos(a), y+.248*sin(a)
        tube(silver,(x,v,2.144),(x,v,2.152),.01,6)
    tube(alloy,(0,y,2.001),(0,y,2.126),.077,20)
    for a in steps(0,2*pi,5)[:-1]:
        rings(black,[[(r*cos(a+u),y+r*sin(a+u),z+d) for u,d in
            [(-w,-.046),(-w,-.009),(-w*.8,0),(w*.8,0),(w,-.009),(w,-.046)]]
            for r,w,z in [(.051,.49,2.122),(.139,.202,2.079),(.228,.183,2.103)]])
    rail(rubber,[(.387*cos(a),y+.387*sin(a),2.016) for a in steps(0,2*pi,44)],.119,12,normal=(0,0,1))
    for i in range(30):
        for s in sides:
            a = (i+s*.164)*pi/15
            box(tyre,(.491*cos(a),y+.491*sin(a),2.019+s*.068),(.067,.084,.135),.009,a,'Z')
        # Shoulder lugs taper onto the outer face of the spare.
        a = (i+.19)*pi/15
        rings(tyre, [[(r*cos(a+u),y+r*sin(a+u),z) for u,z in
               [(-.065,2.077),(.065,2.077),(.065,face),(-.065,face)]]
               for r,face in [(.398,2.144),(.46,2.132),(.511,2.118)]])
    for a in steps(0,2*pi,5)[:-1]:
        tube(nickel,(.053*cos(a),y+.053*sin(a),2.119),(.053*cos(a),y+.053*sin(a),2.143),.012,6)
    box(black,(0,.927,2.133),(.374,.114,.049),.013)
    plate(.927,2.161,1)
    tube(black,(-.571,.733,2.198),(.616,.733,2.198),.026)
    tube(alloy,(-.584,.733,2.198),(-.361,.733,2.198),.034)
    for x in [-.232,.232]:
        box(black,(x,.733,2.16),(.047,.145,.124),.011)
    slab(skirt,[(x,y,2.2) for x,y in [(.406,.638),(.654,.607),(.749,.634),
         (.826,.733),(.749,.838),(.654,.86),(.406,.832)]],(0,0,.033),.014)
    rail(alloy,[(.409,.733,2.233),(.571,.733,2.233),(.74,.733,2.233)],.011)


def body():
    # Triangulated brackets tie the raised upper link pivots into the rails.
    for s in sides:
        for d in sides:
            slab(black,[(s*.375,y,d*z) for y,z in [(-.065,.4),(.147,.521),(.147,.572),(-.065,.698)]],(s*.064,0,0),.007)
    # The shared frame already follows the configured wheelbase. Extend only
    # the new panels that span the cabin, keeping all fittings at full scale.
    extension = b.base - 1.29
    finished = set(b.bm.verts)

    def extend_to_axles(split):
        # Blender +Y faces the grille, opposite to the game Z coordinate.
        for vertex in b.bm.verts:
            if vertex not in finished:
                vertex.co.y += extension if -vertex.co.y < split else -extension
                finished.add(vertex)

    front()
    bonnet()
    for s in sides:
        open_quarters(s)
    extend_to_axles(.1)    # Sills and rock sliders
    cockpit()
    extend_to_axles(.415)  # Behind the seat backs
    for s in sides:
        tube(black,(s*.757,.801,.327),(s*.698,1.49,.357),.046)
        tube(black,(s*.697,1.47,.357),(s*.738,.832,1.011),.039)
    tube(black,(-.706,1.484,.357),(.706,1.484,.357),.047)
    cargo()
    tail()
    bicycle()
    extend_to_axles(.2)    # Keep the entire load bay together behind the seats
    for s in sides:
        half_door(s,extension)
        # Slotted tread plates stand on two brackets over the long slider.
        for z in (-.537,.292):
            box(black,(s*.827,.167,z),(.187,.054,.064),.009)
        rings(skirt,[[(s*x,h,z) for x,h in [(.777,.205),(w,.205),(w,.178),(.777,.178)]]
                     for z,w in [(-.634,.842),(-.524,.934),(.306,.934),(.405,.842)]])
        for z in steps(-.495,.277,11):
            box(alloy,(s*.878,.207,z),(.084,.009,.021),.003)
        for z in (-.479,-.113,.249):
            tube(nickel,(s*.929,.191,z),(s*.938,.191,z),.008,6)
    roof(extension)


def preview(rig):
    scene = b.scene
    color,exposure = tuple(scene.world.color),scene.view_settings.exposure
    scene.world.color = (.128,.145,.177)
    scene.view_settings.exposure = -.48
    rig.rotation_euler.z = radians(-48)
    b.render(b.out/'wrangler318.png',528,316,6.94,1.167,.218,7,68)
    if '--views' in b.sys.argv:
        for view,angle,tilt in [('front',-35,.27),('side',-90,.104),('rear',149,.242)]:
            rig.rotation_euler.z = radians(angle)
            b.camera.data.type = 'ORTHO'
            folder = b.out if b.draft else b.root/'docs/previews'
            b.render(folder/('wrangler318-'+view+'.png'),900,604,6.28,1.313,tilt,6)
        rig.rotation_euler.z = 0
        b.render(folder/'wrangler318-nose.png',860,962,3.82,1.188,.362,7,108)
        b.camera.data.type = 'ORTHO'
        rig.rotation_euler.z = radians(-103)
        rig.location = rig.rotation_euler.to_matrix() @ b.Vector((.72,b.base-.23,0))
        b.render(folder/'wrangler318-cargo.png',820,498,2.28,1.916,.102,7)
        rig.rotation_euler.z = radians(-66)
        rig.location = rig.rotation_euler.to_matrix() @ b.Vector((0,.55,0))
        b.render(folder/'wrangler318-roof.png',940,668,3.29,2.513,1.32,8)
        rig.location = (0,0,0)
    b.camera.data.type = 'ORTHO'
    scene.world.color,scene.view_settings.exposure = color,exposure
