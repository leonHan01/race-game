"""Three competition side-by-sides. Coordinates in metres above the axle line."""
import __main__ as b
from blender_4x4_lights import blade
from __main__ import (box, tube, rings, slab, patch, rail, steps, lettering, round_optic,
                      black, dark, silver, nickel, white, gold, red, led, amber,
                      rubber, tyre, alloy, glass, ruby)
from math import pi, cos, sin

sides = (-1, 1)


def body():
    paint = b.paint
    rock, dune = b.key == 'mantis', b.key == 'fennec'
    top, front, back = {
        'fennec': (1.325, -.101, .548),
        'mantis': (1.404, -.138, .615),
        'viper': (1.292, -.118, .579),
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
            (.593,top-.025,back+.028),(.676,.688,.619),(.712,.169,.558)]],.034,12)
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
        panel(black,.751,[(.468,-.473),(.391,-.143),(.507,.497),(.127,.5),(.118,-.494)])
        panel(b.paint,.758,[(.428,-.45),(.358,-.122),(.464,.451),(.334,.368),(.217,-.343)],.017)
        # Fold the outer skin around the side-impact bars, with a cut-out
        # below the webbing rail. A dark lower return protects the sill.
        panel(black,.783,[(.599,-.468),(.483,-.071),(.526,.364),
                          (.664,.534),(.288,.516),(.132,-.39)],.043)
        panel(b.paint,.79,[(.556,-.433),(.439,-.103),(.504,.395),
                           (.316,.266),(.228,-.331)],.015)
        panel(dark,.798,[(.485,-.367),(.388,-.103),(.454,.271),(.286,-.279)],.012)
        rail(silver,[(s*.797,.184,-.375),(s*.797,.249,.024),(s*.787,.291,.444)],.009)
        # High rear quarter protects the cargo cradle above the rock sliders.
        panel(b.paint,.665,[(.747,.547),(.903,.878),(.877,1.357),(.748,1.279),
                             (.672,.926),(.24,.581),(.222,.493)],.088)
        panel(black,.672,[(.704,.608),(.814,.932),(.729,.846),(.394,.563)],.018)
        for x in (.737,.814):
            rail(b.paint,[(s*.58,.13,-.641),(s*x,.071,-.399),
                          (s*x,.073,.425),(s*.584,.157,.666)],.03,10)
        for z in (-.37,-.185,0,.185,.37):
            tube(alloy,(s*.715,.071,z),(s*.816,.071,z),.017)
        for i in range(4):
            rail(nickel,[(s*.755,.194,-.365+.094*i),(s*.755,.249,-.427+.094*i)],.007,6)
        return
    end = .941 if dune else .799
    panel(black,.73,[(.649,-.642),(.555,-.124),(end,.624),(.237,.606),(.132,-.476)],.094,.014)
    panel(b.paint,.756,[(.621,-.586),(.519,-.122),(end-.039,.56),
                        (.428,.517),(.184,-.302),(.265,-.535)],.031,.009)
    rail(b.paint,[(s*.66,.697,-.632),(s*.746,.574,-.134),(s*.724,end,.601)],.027,10)
    if dune:
        panel(b.paint,.701,[(.843,.541),(1.005,1.276),(.897,1.682),
                            (.774,1.224),(.477,.674)],.073,.009)
        panel(black,.714,[(.81,.65),(.932,1.249),(.85,1.165),(.643,.687)],.018)
        # A deep intake behind the door feeds the rear-mounted engine.
        panel(black,.737,[(.827,.585),(.985,1.223),(.873,1.208),(.56,.648)],.053)
        for i in range(5):
            z=.699+.084*i
            tube(alloy,(s*.74,.627+i*.052,z),(s*.74,.832+.021*i,z+.063),.011)
        panel(black,.76,[(.661,-.599),(.553,-.104),(.909,.565),
                           (.834,.559),(.47,-.108),(.554,-.568)],.034)
        panel(gold,.769,[(.624,-.559),(.525,-.104),(.863,.554),
                          (.829,.544),(.503,-.108),(.594,-.545)],.012)
        panel(silver,.764,[(.549,-.546),(.451,.004),(.283,-.129),(.306,-.498)],.018)
        rail(black,[(s*.75,.157,-.508),(s*.78,.108,-.337),
                   (s*.759,.137,.379),(s*.695,.295,.679)],.034)
        panel(black,.768,[(.418,-.061),(.777,.523),(.458,.452),(.271,-.193)],.01)
    else:
        panel(b.paint,.704,[(.755,.56),(.843,1.173),(.934,1.657),(.734,1.491),
                            (.425,.578)],.06)
        # Swept shoulders rise into the tail in place of a separate wing.
        panel(black,.718,[(.738,.622),(.836,1.203),(.878,1.58),
                           (.71,1.352),(.449,.614)],.046)
        panel(b.paint,.725,[(.742,.636),(.89,1.267),(.954,1.672),
                             (.811,1.407),(.539,.697)],.023)
        rail(silver,[(s*.73,.633,.677),(s*.73,.805,1.17),(s*.719,.882,1.55)],.007)
        panel(black,.765,[(.575,-.537),(.49,-.231),(.447,.091),(.318,-.241)],.023)
        panel(b.paint,.774,[(.536,-.502),(.455,-.226),(.419,.062),(.383,-.217)],.014)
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
    if rock:
        corners=[(-.252,.729),(.252,.729),(.384,.545),(.264,.292),
                 (.191,.255),(-.191,.255),(-.264,.292),(-.384,.545)]
    elif dune:
        corners=[(-.29,h),(.29,h),(.334,h-.06),(.231,.294),
                 (.179,.249),(-.179,.249),(-.231,.294),(-.334,h-.06)]
    if rock or dune:
        for m,k,d in [(alloy,1,.019),(dark,.918,.027)]:
            slab(m,[(x*k,.433+(y-.433)*k,z-d) for x,y in corners],(0,0,.034),.008)
    if rock:
        for i,w in enumerate((.422,.48,.531,.572,.608,.545,.483)):
            box(alloy,(0,.349+i*.052,z-.036),(w,.013,.017),.003)
        for s in sides:
            rail(b.paint,[(s*x,y,z-.045) for x,y in
                         ((.25,.727),(.381,.545),(.292,.355),(.23,.287))],.024,8)
    elif dune:
        for i in range(4):
            box(alloy,(0,.322+i*.052,z-.036),(.426+i*.039,.014,.022),.004)
        # A capped steel brush bar returns to the two chassis rails.
        rail(black,[(-.371,.172,z+.033),(-.273,.309,z-.102),(-.207,.393,z-.125),
                    (.207,.393,z-.125),(.273,.309,z-.102),(.371,.172,z+.033)],.024,10)
        for s in sides:
            tube(black,(s*.18,.397,z-.122),(s*.224,.22,z-.116),.017)
            rail(red,[(s*.216+.037*cos(a),.178+.055*sin(a),z-.149)
                      for a in steps(2.32,2*pi+.83,14)],.011,6)
    else:
        # A raised central spine separates the two recessed sprint headlamps.
        rings(b.paint,[[(x,y+dy,depth) for x,dy in
                       [(-w,.012),(-w*.7,.049),(w*.7,.049),(w,.012),(w*.87,-.096),(-w*.87,-.096)]]
                       for w,y,depth in [(.124,.354,z-.082),(.172,.563,z-.043),
                                         (.207,.696,z+.133),(.19,.789,-b.base),(.14,.768,-.91)]])
        for level,w,depth in [(.32,.141,z-.091),(.442,.157,z-.078),(.599,.15,z-.038)]:
            slab(dark,[(-w,level+.046,depth),(0,level,depth-.011),
                       (w,level+.046,depth),(w*.8,level+.088,depth),
                       (0,level+.055,depth-.011),(-w*.8,level+.088,depth)],(0,0,.104),.004)
            rail(black,[(-w,level+.046,depth),(0,level,depth-.011),
                        (w,level+.046,depth)],.023,8)
        slab(dark,[(-.134,.694,z+.058),(.134,.694,z+.058),(.115,.634,z+.001),
                   (-.115,.634,z+.001)],(0,0,.075),.006)
    for s in sides:
        if rock:
            pod=[(.305,.687),(.638,.793),(.604,.625),(.393,.528)]
            slab(black,[(s*x,y,z-.053) for x,y in pod],(0,0,.168),.012)
            for i in range(4):
                round_optic(s*(.407+.053*i),.619+i*.021,z-.055,.029)
            rail(led,[(s*.328,.687,z-.073),(s*.48,.735,z-.073),(s*.625,.77,z-.073)],.011,6)
            rail(b.paint,[(s*.388,.534,z-.058),(s*.624,.619,z-.058),
                          (s*.697,.78,z+.057),(s*.72,.85,-b.base)],.023)
            rail(b.paint,[(s*.179,.187,z-.042),(s*.408,.304,z-.044),
                          (s*.606,.367,z-.037),(s*.621,.738,z+.023),(s*.524,.804,z+.153)],.028,10)
            continue
        points = ([(.209,.568),(.367,.68),(.614,.704),(.541,.51),(.258,.344)] if dune else
                  [(.16,.408),(.394,.575),(.63,.656),(.523,.391),(.217,.258)])
        slab(black,[(s*x,y,z-.046) for x,y in points],(0,0,.155),.016)
        for x in (.379,.487):
            round_optic(s*x,(.561 if dune else .413)+(x-.379)*.42,z-.048,.051)
        guide = ([(.228,.314),(.315,.471),(.508,.555),(.576,.654)] if dune else
                 [(.252,.39),(.344,.465),(.561,.554)])
        rail(led,[(s*x,y,z-.065) for x,y in guide],.012,8)
        if dune:
            rail(led,[(s*.14,.586,z-.064),(s*.387,.651,z-.064),(s*.572,.666,z-.064)],.011)
            rail(b.paint,[(s*x,y,z-.04) for x,y in [(.242,.272),(.338,.441),(.563,.553)]],.023)
        else:
            rail(b.paint,[(s*x,y,z-.039) for x,y in
                          [(.155,.306),(.226,.228),(.496,.354),(.632,.593),(.831,.671)]],.039)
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
    b.belt(black,[(.113,.217,.527,z-.16),(.314,.291,.573,z-.052),
                  (h-.166,.46,.63,z),(h,.51,.668,z-.012)],.024)
    cover = []
    for depth,w,y in [(.562,.571,.791),(.728,.602,.842),(b.base,.603,b.tower+.086),
                       (z-.135,.568,h+.051),(z,.536,h)]:
        cover.append([(u*w,y-.052*u**4,depth) for u in steps(-1,1,12)]
                     +[(w-.033,y-.134,depth),(-w+.033,y-.134,depth)])
    rings(b.paint,cover)
    if rock or dune:
        # A narrow low shield leaves both shock towers exposed. The XP-style
        # back is closed, the desert rig vents above the lower frame instead.
        slab(black,[(x,y,z+.024) for x,y in [(-.35,h-.114),(.35,h-.114),(.169,.218),
                                              (-.169,.218)]],(0,0,-.105),.013)
        for s in sides:
            rail(alloy,[(s*.549,h-.109,z+.052),(s*.315,h-.176,z+.055),
                        (s*.156,.184,z+.056)],.024)
        if dune:
            slab(dark,[(x,y,z+.04) for x,y in [(-.306,.594),(.306,.594),(.163,.423),
                                               (-.163,.423)]],(0,0,-.044),.007)
            for i in range(4):
                box(alloy,(0,.451+.037*i,z+.045),(.328+i*.056,.012,.015),.002)
            for s in sides:
                tube(b.paint,(s*.291,.538,z-.002),(s*.165,.197,z+.02),.035)
        else:
            for i in range(3):
                box(dark,(0,.343+i*.1,z+.026),(.236+i*.051,.038,.019),.009)
    else:
        box(dark,(0,h-.223,z),(.566,.266,.061),.022)
        for i in range(-6,7):
            x=i*.039
            tube(alloy,(x,.286,z+.033),(x,.479,z+.033),.007,6)
        for y in (.329,.418):
            box(black,(0,y,z+.04),(.506,.016,.018),.003)
    rail(black,[(-.513,.253,z-.361),(-.496,.201,z),(-.312,.169,z+.087),
                (.312,.169,z+.087),(.496,.201,z),(.513,.253,z-.361)],.038,10)
    for s in sides:
        rail(b.paint,[(s*.612,.584,.66),(s*.598,.363,b.base),
                      (s*.464,.224,z-.012),(s*.431,h-.034,z-.031)],.033,10)
        for d in (-1,1):
            tube(nickel,(s*.49,b.tower-.026,b.base+d*.086),
                 (s*.492,b.tower+.031,b.base+d*.086),.016,8)
        if rock or dune:
            # Flared rear corners put the guides above the shock mounts.
            outer = ([(.267,.688),(.55,.806),(.681,.823),(.641,.692),(.32,.546)] if rock else
                     [(.249,.727),(.381,.779),(.669,.787),(.636,.65),(.403,.561)])
            guide = ([(.307,.655),(.576,.771),(.615,.773),(.594,.709),(.351,.598),(.307,.655)] if rock else
                     [(.596,.739),(.412,.731),(.343,.713),(.317,.706),
                      (.339,.687),(.43,.611),(.59,.675)])
            slab(black,[(s*x,y,z+.077) for x,y in outer],(0,0,-.194),.015)
            # Start normal to the lens so the section cannot twist on a
            # nearly horizontal span, even at the acute outboard return.
            rail(ruby,[(s*x,y,z+.079) for x,y in guide],.024,8,normal=(0,0,1))
            rail(red,[(s*x,y,z+.096) for x,y in guide],.011,8,normal=(0,0,1))
            rail(black,[(s*.324,.544,z+.026),(s*.615,.629,z-.035),
                        (s*.701,b.tower+.065,b.base+.023)],.031,8)
        else:
            box(black,(s*.443,h-.081,z+.018),(.248,.183,.122),.038)
            for i in range(3):
                x = .358+i*.067
                blade(s*(x+.02),h-.084,z+.086,.141,.042,s*1.176,ruby)
                blade(s*(x+.02),h-.084,z+.095,.13,.028,s*1.176)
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
    # Continuous painted upper hoop with short rear-facing braces.
    for s in sides:
        rail(b.paint,[(s*.652,.774,-.596),(s*.653,top-.069,front-.037),
                      (s*.657,top+.019,front+.022),(s*.634,top+.029,.521),
                      (s*.624,top-.009,.628),(s*.638,.938,.992)],.024)
        tube(b.paint,(s*.628,top-.024,.634),(s*.58,.776,.723),.022)
    tube(b.paint,(-.65,top+.027,front),(.65,top+.027,front),.024)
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
        # Twin buttresses set into the fairing and a thin trailing lip.
        rail(black,[(s*.581,top-.012,.538),(s*.603,1.219,.729),
                    (s*.677,.859,1.226),(s*.579,.693,1.543)],.029)
        tube(alloy,(s*.607,1.201,.766),(s*.468,.713,1.081),.019)
    rings(b.paint,[[(x,y,z) for y,z in [
        (.79,1.387),(.841,1.48),(.937,1.645),(.896,1.639),(.779,1.47)]]
        for x in (-.693,.693)])
    for i in range(5):
        box(alloy,(0,.803-.009*i,.882+.068*i),(.54,.026,.036),.007,.24)

