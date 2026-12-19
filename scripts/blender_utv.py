"""Three competition side-by-sides. Coordinates in metres above the axle line."""
import __main__ as b
from __main__ import (box, tube, rings, slab, patch, rail, steps, lettering, round_optic,
                      black, dark, silver, nickel, white, gold, red, led, lamp, amber,
                      rubber, tyre, alloy, glass, ruby)
from math import pi, cos, sin

sides = (-1, 1)


def body():
    paint = b.paint
    rock, dune = b.key == 'mantis', b.key == 'fennec'
    top, front, back = {
        'fennec': (1.391, -.205, .655),
        'mantis': (1.486, -.364, .569),
        'viper': (1.328, -.127, .486),
    }[b.key]
    # Roof skin with folded edges and a shallow double curvature.
    def roof(x, z):
        return top+.054-.046*(x/.66)**4-.018*((z-.16)/.6)**2
    deck = []
    for z,w in [(front-.102,.532),(front-.052,.644),(front,.673),
                (.22,.667),(back,.638),(back+.075,.57)]:
        deck.append([(x,roof(x,z)+dy,z) for dy,k in [(0,1),(-.035,-1)]
                     for x in steps(-w*k,w*k,16)])
    rings(black,deck)
    for z in (front,back):
        tube(black,(-.593,top,z),(.593,top,z),.04,12)
    # Transmission tunnel and recessed display beside the steering column.
    b.belt(black,[(.005,.49,-.79,.83),(.163,.665,-.63,.72),(.211,.62,-.61,.69)],.024)
    box(black,(0,.633,-.565),(1.227,.244,.238),.058)
    box(alloy,(0,.612,-.431),(.254,.149,.043),.022,-.12)
    box(glass,(0,.613,-.405),(.225,.116,.014),.006,-.12)
    box(black,(0,.344,-.174),(.177,.274,.788),.045)
    for s in sides:
        # Enclose the pedal box past the full toe sweep. Taper back in
        # towards the lower frame so the steered tyre clears the cowl.
        slab(black,[(s*.622,h,z) for h,z in [
            (.166,-.928),(.497,-.934),(.633,-.703),(.515,-.409),(.157,-.368)]],
            (-s*.084,0,0),.017)
        slab(paint,[(s*.643,h,z) for h,z in [
            (.227,-.929),(.523,-.906),(.629,-.674),(.448,-.594),(.197,-.526)]],
            (-s*.037,0,0),.009)
        for h,z in [(.249,-.802),(.427,-.819),(.32,-.659)]:
            tube(alloy,(s*.639,h,z),(s*.649,h,z),.011,6)
        seat(s*.326)
        b.wing_mirror(s)
        # Radius bends at the sill, cowl, roof header and aft hoop.
        rail(paint,[(s*x,y,z) for x,y,z in [
            (.669,.151,-.559),(.694,.37,-.668),(.667,.671,-.655),(.645,.781,-.59),
            (.607,top-.058,front-.045),(.59,top,front),(.58,top,back-.044),
            (.593,top-.025,back+.028),(.676,.688,.619),(.712,.169,.558)]],.041,12)
        rail(paint,[(s*.59,top-.018,back),(s*.62,top-.096,back+.15),
                    (s*.585,.765,b.base-.06),(s*.387,.435,b.tail-.125)],.036,10)
        tube(black,(s*.59,top-.035,back),(-s*.631,.381,.602),.029)
        rail(black,[(s*.52,.112,-b.base),(s*.728,.127,-.548),
                    (s*.739,.137,.532),(s*.488,.27,b.base)],.046,10)
        for d in sides:
            z = d*b.base
            tube(paint,(s*.68,.34,d*.552),(s*.49,b.tower,z),.036)
            tube(black,(s*.49,b.tower,z),(s*.32,.241,z+d*.291),.031)
            tube(nickel,(s*.49,b.tower,z-.091),(s*.49,b.tower,z+.091),.021,8)
            # Tapered flares up above full bump travel, with an exposed edge bead.
            reach = .89 if dune else .775 if rock else .945
            height = b.r+b.spec['bump']+.084
            rows = []
            for t,k in [(-.44,.61),(-.265,.931),(-.137,1),(.184,.986),(.31,.949),(.462,.62)]:
                x = .44+(reach-.44)*k
                h = height+.046-.38*t*t
                rows.append([(s*u,h+dy,z+t) for u,dy in
                             [(.385,-.063),(x-.068,.014),(x,.003),(x,-.035),(x-.05,-.03),(.385,-.093)]])
            rings(black,rows)
            rail(paint,[row[2] for row in rows],.009,6)
        door(s,rock,dune)
    bonnet(rock,dune)
    drivetrain(rock,dune)
    if dune:
        desert_pack(top,front)
    elif rock:
        crawler_pack(top,front)
    else:
        sprint_pack(top,front)


def seat(x):
    # Bolsters flow into a narrow neck and a rounded head restraint.
    # Keep the centre of the pad aft of the animated helmet at full lock.
    box(black,(x,.321,.02),(.49,.173,.51),.053)
    sections = [(.324,.221,.147,.306),(.442,.256,.047,.333),(.639,.24,.068,.36),
                (.812,.234,.105,.389),(.942,.266,.142,.41),(.998,.247,.196,.418),
                (1.042,.159,.232,.416),(1.136,.164,.253,.437),(1.202,.15,.27,.439),
                (1.244,.113,.293,.416),(1.257,.08,.317,.39)]
    shell = []
    for h,w,z,rear in sections:
        edge = min(.086,(rear-z)*.305)
        shell.append([(x+u*w,h,d) for u,d in [
            (-.79,rear),(-.958,rear-edge*.34),(-1,rear-edge),(-.997,z+edge),
            (-.923,z),(-.799,z),(-.638,z+edge),(-.35,rear-.105),(0,rear-.099),
            (.35,rear-.105),(.638,z+edge),(.799,z),(.923,z),(.997,z+edge),
            (1,rear-edge),(.958,rear-edge*.34),(.79,rear)]])
    rings(black,shell)
    b.oval(rubber,(x,1.145,.33),(.147,.11,.066),16)
    for s in sides:
        rail(b.paint,[(x+s*w*.968,h,z+.021) for h,w,z,rear in sections[1:-2]],.007,6)
        box(gold,(x+.09*s,.712,.182),(.062,.647,.037),.009,-.17)
        box(alloy,(x+.09*s,.633,.148),(.074,.079,.029),.006,-.17)
        box(dark,(x+.09*s,.632,.131),(.048,.056,.011),.003,-.17)


def door(s,rock,dune):
    def panel(mat, x, yz, thickness=.026, bevel=.006):
        slab(mat,[(s*x,y,z) for y,z in yz],(-s*thickness,0,0),bevel)
    if rock:
        # Open tubular half-door with a kick plate and two rock sliders.
        rail(b.paint,[(s*.653,.72,-.603),(s*.754,.619,-.352),
                      (s*.761,.569,.229),(s*.675,.766,.637)],.04,10)
        tube(b.paint,(s*.741,.598,-.368),(s*.742,.154,.452),.031)
        tube(alloy,(s*.732,.156,-.431),(s*.73,.594,.266),.023)
        panel(black,.751,[(.423,-.473),(.294,-.143),(.333,.497),(.127,.5),(.118,-.494)])
        for x in (.737,.814):
            rail(b.paint,[(s*.58,.13,-.641),(s*x,.071,-.399),
                          (s*x,.073,.425),(s*.584,.157,.666)],.03,10)
        for z in (-.37,-.185,0,.185,.37):
            tube(alloy,(s*.715,.071,z),(s*.816,.071,z),.017)
        for i in range(4):
            rail(nickel,[(s*.755,.194,-.365+.094*i),(s*.755,.249,-.427+.094*i)],.007,6)
        return
    end = .854 if dune else .727
    panel(black,.73,[(.649,-.642),(.555,-.124),(end,.624),(.237,.606),(.132,-.476)],.094,.014)
    panel(b.paint,.756,[(.621,-.586),(.519,-.122),(end-.039,.56),
                        (.428,.517),(.184,-.302),(.265,-.535)],.031,.009)
    rail(b.paint,[(s*.66,.697,-.632),(s*.746,.574,-.134),(s*.724,end,.601)],.027,10)
    if dune:
        panel(white,.762,[(.6,-.534),(.453,.037),(.287,-.124),(.329,-.509)],.011)
        panel(black,.768,[(.418,-.061),(.777,.523),(.458,.452),(.271,-.193)],.01)
    else:
        panel(white,.764,[(.539,-.541),(.459,-.235),(.419,.139),(.368,-.207)],.012)
        panel(black,.77,[(.473,-.088),(.658,.509),(.419,.464),(.291,.041)],.012)
        for i in range(3):
            panel(b.paint,.779,[(.295+.042*i,-.439+.077*i),(.395+.035*i,-.443+.077*i),
                                (.265+.042*i,-.38+.077*i)],.012,.002)
    # Mirrored side graphics, but readable digits from both sides.
    lettering('27' if dune else '93',.235,white,
              lambda x,y:(s*.773,(.507 if dune else .465)+y,.231-s*x))
    for y,z in [(.551,-.498),(.312,-.417),(end-.145,.471),(.289,.071)]:
        tube(nickel,(s*.752,y,z),(s*.779,y,z),.009,6)
    for i in range(4):
        z=.672+.066*i
        tube(alloy,(s*.669,.432,z),(s*.65,.681,z+.041),.014,6)
    rail(black,[(s*.706,.217,.528),(s*.676,.392,.91),(s*.599,.745,b.base)],.042,10)


def bonnet(rock,dune):
    z = -b.nose+.139
    h = .727 if rock else .602 if dune else .538
    # Crown the hood independently of the radiator's flat mounting face.
    stations = [(z,.421,h+.037),(z+.07,.515,h+.078),
                (-b.base,.573,b.tower+.067),(-.881,.621,.804),(-.616,.621,.785)]
    def surface(t):
        depth,w,y=t
        return [(u*w,y-.067*u*u+.036*u**6,depth) for u in steps(-1,1,16)]
    rings(b.paint,[surface(t)+[(t[1]*.77,.337,t[0]),(t[1]*.6,.176,t[0]),
                               (-t[1]*.6,.176,t[0]),(-t[1]*.77,.337,t[0])] for t in stations])
    for s in sides:
        stripe = []
        for station in stations:
            depth,w,y=station
            stripe.append([(s*w*u,y-.067*u*u+.036*u**6+.003,depth) for u in (.56,.59,.71)])
        patch(white if dune else black,stripe)
        for i in range(3):
            tube(black,(.104*s,.803-i*.004,-.875+i*.073),(.251*s,.793-i*.005,-.884+i*.073),.014,8)
    a = .297 if rock else .253 if dune else .34
    corners = [(-a+.044,h), (a-.044,h),(a,h-.06),(a*.691,.294),
               (a*.536,.249),(-a*.536,.249),(-a*.691,.294),(-a,h-.06)]
    for m,k,d in [(alloy,1,.019),(dark,.918,.027)]:
        slab(m,[(x*k,.433+(y-.433)*k,z-d) for x,y in corners],(0,0,.034),.008)
    if rock:
        for i in range(-3,4):
            box(alloy,(i*.055,.493,z-.037),(.019,.311,.028),.007)
    elif dune:
        for i in range(4):
            box(alloy,(0,.322+i*.052,z-.036),(a*(1.28+i*.117),.014,.022),.004)
        # A capped steel brush bar returns to the two chassis rails.
        rail(black,[(-.371,.172,z+.033),(-.273,.309,z-.102),(-.207,.393,z-.125),
                    (.207,.393,z-.125),(.273,.309,z-.102),(.371,.172,z+.033)],.024,10)
        for s in sides:
            tube(black,(s*.18,.397,z-.122),(s*.224,.22,z-.116),.017)
            rail(red,[(s*.216+.037*cos(a),.178+.055*sin(a),z-.149)
                      for a in steps(2.32,2*pi+.83,14)],.011,6)
    else:
        # Six-sided cooling cells clipped to the tapered sprint grille.
        for i in range(4):
            for j in range(-4-i//2,5+i//2):
                x = (j+.5*(i%2))*.046
                y = .305+i*.054
                rail(alloy,[(x+.025*cos(a),y+.026*sin(a),z-.036)
                     for a in steps(pi/6,pi*13/6,6)],.0036,5)
        rail(b.paint,[(-.488,.193,z-.001),(-.34,.242,z-.07),
                      (0,.249,z-.084),(.34,.242,z-.07),(.488,.193,z-.001)],.018)
    for s in sides:
        if rock:
            tube(black,(s*.452,h-.098,z+.155),(s*.452,h-.098,z-.053),.141,28)
            round_optic(s*.452,h-.098,z-.054,.124)
            rail(lamp,[(s*(.452+.108*cos(t)),h-.098+.108*sin(t),z-.068)
                       for t in steps(-2.45,2.45,24)],.011,6)
            rail(b.paint,[(s*.179,.187,z-.042),(s*.408,.304,z-.044),
                          (s*.606,.367,z-.037),(s*.621,.738,z+.023),(s*.524,.804,z+.153)],.028,10)
            continue
        # The two sprint lamp pods sweep rearward around the outside projectors.
        points = ([(.247,.589),(.353,.684),(.627,.676),(.579,.532),(.302,.472)] if dune else
                  [(.264,.508),(.405,.59),(.635,.647),(.586,.447),(.389,.398)])
        slab(black,[(s*x,y,z-.046) for x,y in points],(0,0,.155),.016)
        for x in (.387,.509):
            round_optic(s*x,(.564 if dune else .502)+(x-.392)*.148,z-.048,.048)
        guide = ([(.277,.589),(.36,.657),(.598,.648),(.566,.577)] if dune else
                 [(.311,.511),(.393,.562),(.608,.619),(.53,.56)])
        rail(led,[(s*x,y,z-.065) for x,y in guide],.012,8)
        rail(amber,[(s*.578,.553 if dune else .47,z-.054),(s*.523,.537 if dune else .45,z-.057)],.008,6)
        # Transition from the light bucket to the leading edge of the flare.
        rings(black,[[(s*x,y,depth) for x,y in [
            (.416,h-.028),(w-.041,h-.038),(w,peak-.033),(w-.032,peak),(.422,peak-.019)]]
            for depth,w,peak in [(z+.012,.587,h+.06),(z+.176,.638,h+.142),
                                (-b.base+.021,.651,b.tower+.022)]])
    # Replaceable front bash plate, tubular nudge bar and recessed fasteners.
    rail(black,[(-.527,.17,z+.254),(-.402,.212,z-.031),(-.324,.214,z-.114),
                (.324,.214,z-.114),(.402,.212,z-.031),(.527,.17,z+.254)],.037,12)
    slab(silver,[(-.34,.202,z-.103),(.34,.202,z-.103),(.281,-.035,z+.191),
                 (-.281,-.035,z+.191)],(0,-.027,0),.009)
    for i in range(-2,3):
        tube(black,(.103*i,.116,z-.013),(.103*i,.147,z+.008),.02,10)


def drivetrain(rock,dune):
    z = b.tail-.068
    h = .761 if rock else .712 if dune else .608
    b.belt(black,[(.113,.338,.527,z-.092),(.37,.496,.573,z),
                  (h,.51,.668,z-.012)],.024)
    cover = []
    for depth,w,y in [(.562,.571,.791),(.728,.602,.842),(b.base,.603,b.tower+.086),
                       (z-.135,.568,h+.051),(z,.536,h)]:
        cover.append([(u*w,y-.052*u**4,depth) for u in steps(-1,1,12)]
                     +[(w-.033,y-.134,depth),(-w+.033,y-.134,depth)])
    rings(b.paint,cover)
    box(dark,(0,h-.223,z),(.612,.295,.061),.022)
    for i in range(6):
        box(alloy,(0,h-.335+i*.041,z+.036),(.573,.018,.019),.004,-.26)
    rail(black,[(-.513,.253,z-.361),(-.496,.201,z),(-.312,.169,z+.087),
                (.312,.169,z+.087),(.496,.201,z),(.513,.253,z-.361)],.038,10)
    for s in sides:
        rail(b.paint,[(s*.612,.584,.66),(s*.598,.363,b.base),
                      (s*.464,.224,z-.012),(s*.431,h-.034,z-.031)],.033,10)
        for d in (-1,1):
            tube(nickel,(s*.49,b.tower-.026,b.base+d*.086),
                 (s*.492,b.tower+.031,b.base+d*.086),.016,8)
        box(black,(s*.443,h-.081,z+.018),(.248,.183,.122),.038)
        if rock:
            for dy in (.04,-.04):
                tube(ruby,(s*.433,h-.086+dy,z+.066),(s*.433,h-.086+dy,z+.094),.041,18)
                tube(red,(s*.433,h-.086+dy,z+.09),(s*.433,h-.086+dy,z+.098),.033,18)
        else:
            for i in range(3):
                x = .358+i*.067
                rail(red,[(s*x,h-.132,z+.089),(s*(x+.04),h-.036,z+.089)],.015,8)
    box(black,(0,.234,z+.058),(.397,.107,.032),.01)
    lettering(b.key.upper(),.081,white,lambda x,y:(x,.235+y,z+.076))


def desert_pack(top,front):
    # Raised intake duct on the roof with a rolled inlet.
    b.belt(b.paint,[(top+.035,.221,front-.065,.484),(top+.132,.163,front-.055,.239)],.017)
    box(dark,(0,top+.088,front-.057),(.271,.052,.039),.008)
    for x in (-.07,0,.07):
        box(alloy,(x,top+.086,front-.08),(.01,.046,.01))
    # Unpowered spare in its own shallow cradle, strapped to the rear cage.
    y,z = 1.01, b.base-.023
    for s in sides:
        tube(black,(s*.532,.754,.721),(s*.411,.858,b.tail-.26),.042)
    tube(black,(-.412,.849,z-.365),(.412,.849,z-.365),.024)
    def ring(k,dy):
        return [(k*cos(t),y+dy,z+k*sin(t)) for t in steps(0,2*pi,40)[:-1]]
    patch(rubber,[p+[p[0]] for p in [ring(k,h) for k,h in [
        (.201,-.143),(.331,-.153),(.407,-.122),(.418,.084),(.385,.142),
        (.281,.154),(.201,.137),(.201,-.143)]]])
    for i in range(36):
        a = 2*pi*i/36
        box(tyre,(.42*cos(a),y,z+.42*sin(a)),(.037,.245,.051),.006,-a,'Y')
    tube(black,(0,y-.132,z),(0,y+.09,z),.209,32)
    for i in range(6):
        a=i*pi/3
        tube(alloy,(0,y+.097,z),(.207*cos(a),y+.117,z+.207*sin(a)),.026,6)
    for s in sides:
        rail(gold,[(s*.419,.856,z-.407),(s*.293,y+.174,z-.287),
                   (-s*.29,y+.174,z+.282),(-s*.413,.834,z+.419)],.019,6)
        # Triple projectors flanking the intake.
        for i in range(3):
            round_optic(s*(.323+.095*i),top-.034,front-.077,.043)
        box(black,(s*.42,top-.034,front-.017),(.303,.104,.114),.021)


def crawler_pack(top,front):
    # Four amber rally lamps on a raised bridge.
    tube(black,(-.58,top+.072,front),(.58,top+.072,front),.027)
    for i in (-3,-1,1,3):
        x = i*.129
        y = top+.162
        tube(black,(x,y,front+.08),(x,y,front-.056),.104,24)
        tube(nickel,(x,y,front-.056),(x,y,front-.067),.093,24)
        tube(amber,(x,y,front-.067),(x,y,front-.076),.083,24)
        for k in range(-2,3):
            l=(.083**2-(k*.03)**2)**.5
            tube(black,(x+k*.03,y-l,front-.08),(x+k*.03,y+l,front-.08),.004,5)
    # Winch drum with a front fairlead and a contrasting recovery shackle.
    z=-b.nose+.031
    box(black,(0,.267,z+.021),(.451,.137,.133),.018)
    tube(alloy,(-.138,.297,z),(.138,.297,z),.069,14)
    for i in range(-8,9):
        tube(silver,(i*.013,.297,z),(i*.013+.007,.297,z),.071,12)
    box(black,(0,.274,z-.067),(.268,.084,.066),.012)
    for s in sides:
        tube(nickel,(-.122,.274+s*.034,z-.101),(.122,.274+s*.034,z-.101),.012,10)
    rail(red,[(.047*cos(a),.232+.058*sin(a),z-.123) for a in steps(2.28,2*pi+.862,18)],.014,8)
    # Rectangular luggage rack and ribbed rescue case.
    box(black,(0,1.011,1.085),(.788,.261,.527),.033)
    box(alloy,(0,1.153,1.085),(.811,.057,.55),.016)
    for s in sides:
        rail(b.paint,[(s*.324,.811,.68),(s*.439,.959,.78),
                      (s*.461,.971,1.442),(s*.386,.685,1.581)],.026)
        for x in (.121,.286):
            box(black,(s*x,1.185,1.085),(.053,.018,.462),.005)
        box(silver,(s*.246,1.098,1.353),(.078,.098,.022),.005)
    tube(black,(-.451,.925,1.46),(.451,.925,1.46),.027)


def sprint_pack(top,front):
    # Low roof visor with a continuous strip and individual LED cells.
    box(black,(0,top-.053,front-.05),(1.102,.088,.121),.023)
    for i in range(-10,11):
        box(led,(i*.048,top-.047,front-.112),(.034,.021,.008),.003)
    for s in sides:
        # Tubular rear wing supports and folded end plates.
        tube(alloy,(s*.349,.691,1.227),(s*.441,1.052,1.558),.031)
        tube(black,(s*.467,.581,1.666),(s*.441,1.052,1.558),.026)
        slab(b.paint,[(s*.729,y,z) for y,z in [(.966,1.422),(1.097,1.39),
              (1.229,1.738),(1.038,1.769)]],(s*.022,0,0),.005)
        rail(white,[(s*.753,1.039,1.441),(s*.753,1.157,1.716)],.009,6)
    for z,y,chord in [(1.417,1.016,.218),(1.593,1.115,.149)]:
        rings(black,[[(x,y+h,z+t*chord) for t,h in [
            (0,0),(.086,.019),(.43,.027),(1,.064),(1,.048),(.383,-.009),(.11,-.015)]]
            for x in (-.733,.733)])
    for i in range(5):
        box(alloy,(0,.803-.009*i,.882+.068*i),(.54,.026,.036),.007,.24)

