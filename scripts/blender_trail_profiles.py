"""Competition bodies traced in axle-local metres. Side contours are (z, height),
with the nose on the left. Keep all suspension eyes on the live rig's datums.
"""
import __main__ as b
import bmesh
from math import pi, sin, cos
from __main__ import (alloy, amber, black, box, dark, glass, led, lettering, nickel,
                      patch, rail, red, rings, round_optic, ruby, silver, slab,
                      steps, tube, white)
from blender_4x4_lights import blade, round_stop
from blender_crawlers import gecko_cooler, recovery
from blender_utv import seat

sides = (-1, 1)


def panel(s, mat, x, contour, thickness=.032, bevel=.005):
    slab(mat, [(s*x, h, z) for z,h in contour], (-s*thickness,0,0), bevel)


def flank(s, mat, x, contour, radius):
    rail(mat, [(s*x, h, z) for z,h in contour], radius, 10)


def deck(mat, stations, depth=.048):
    # Folded sheet crowned across the car, including the return under the lip.
    rings(mat, [[(w*k,h+dy,z) for k,dy in
                 [(-1,-.029),(-.88,-.012),(-.43,.004),(0,.008),(.43,.004),(.88,-.012),
                  (1,-.029),(.98,-depth-.022),(0,-depth),(-.98,-depth-.022)]]
                for z,w,h in stations])


def flare(s, mat, stations):
    # Independent outer edge and inner mounting height at each station.
    rings(mat, [[(s*x,y,z) for x,y in [
        (.39,root),(w-.09,h+.014),(w,h),(w-.009,h-.043),
        (w-.066,h-.043),(.39,root-.061)]] for z,w,h,root in stations])


def cabin(headers, foot, brace, post, single=False):
    # The short 5AZ bucket drops with the pedal box. The three double cabs
    # use the standard seat origins and share only the cockpit fittings.
    w = .415 if single else .644
    drop = .23 if single else 0
    start = len(b.bm.verts)
    for x in ([0] if single else [-.326,.326]):
        seat(x)
    if drop:
        bmesh.ops.translate(b.bm,verts=list(b.bm.verts)[start:],vec=(0,0,-drop))
    b.belt(black,[(.026-drop,w*.78,-.835,.65),(.155-drop,w,-.734,.616)],.022)
    box(black,(0,.622-drop,-.555),(1.89*w,.209,.223),.039)
    box(alloy,(0,.633-drop,-.437),(.285,.147,.044),.017)
    box(glass,(0,.635-drop,-.41),(.23,.106,.016),.006)
    if not single:
        box(black,(0,.31,-.125),(.182,.293,.86),.038)
    # The moving wishbones start at x=321 mm, 280 mm either side of
    # each independent axle. Tie the lower pins into the skid and towers.
    for d in sides:
        if single and d == 1:
            continue
        z = d*b.base
        box(black,(0,.028,z),(.548,.198,.598),.041)
        for dz in (-.28,.28):
            tube(alloy,(-.337,-.043,z+dz),(.337,-.043,z+dz),.048,12)
        for s in sides:
            rail(black,[(s*.347,.074,d*.584),(s*.321,-.043,z-d*.28),
                        (s*.321,-.043,z+d*.28),(s*.275,.153,z+d*.298),
                        (s*.49,b.tower,z)],.038)
            if single:
                tube(alloy,(s*.29,.199,z-.18),(s*.29,.199,z+.18),.037)
                tube(black,(s*.29,.199,z-.18),(s*.321,-.043,z-.28),.029)
            else:
                # Recess the top eye in a tapered pocket in the wing.
                rings(black,[[(s*(.488+dx),h,depth) for dx,h in [
                    (-r,b.tower-.094),(-r,b.tower+.005),(0,b.tower+.085),
                    (r,b.tower+.005),(r,b.tower-.094)]]
                    for depth,r in [(z-.149,.041),(z-.072,.108),(z+.086,.108),(z+.163,.047)]])
    for s in sides:
        panel(s,black,w,[(-.935,.172-drop),(-.954,.495-drop),(-.716,.666-drop),
                         (-.444,.49-drop),(-.326,.126-drop)],.072,.014)
        # Keep the side tubes inside the removable door skins.
        rail(black,[(s*w,.098-drop,-.515),(s*w,foot[1],foot[0])]
             + [(s*(width-.037),h-.037,z) for z,width,h in headers]
             + [(s*.91*w,brace[1],brace[0])],.034,12)
        z,width,h = headers[post]
        tube(black,(s*(width-.037),h-.037,z),(s*w,.103-drop,.573),.032)
        tube(black,(s*(width-.037),h-.037,z),(-s*.87*w,.444-drop,.566),.021)
        for d in sides:
            z = d*b.base
            eye = (s*.49,b.tower,z)
            tube(black,(s*.49,b.tower,z-.08),(s*.49,b.tower,z+.08),.052,12)
            rail(alloy,[(s*.305,.095,z-d*.28),eye,(s*.271,.156,z+d*.244)],.029)
            tube(black,(s*w,.115-drop,d*.551),eye,.033)
            tube(nickel,(s*.556,b.tower-.211,z+.108*d),(s*.556,b.tower+.018,z+.108*d),.036,12)
            tube(black,eye,(s*.556,b.tower,z+.108*d),.018)
    for z,width,h in (headers[0],headers[post]):
        tube(black,(-width+.036,h-.037,z),(width-.036,h-.037,z),.033,12)
    deck(black,headers[:post+1],.024)


def mesh_grille(z, bottom, top, lo, hi):
    # Recessed expanded metal in a tapering surround.
    for mat,k,d in [(alloy,1,0),(dark,.946,.012)]:
        slab(mat,[(k*x,(lo+hi)/2+(h-(lo+hi)/2)*k,z-d)
                  for x,h in [(-bottom,lo),(bottom,lo),(top,hi),(-top,hi)]],(0,0,.055),.006)
    for i in range(7):
        t = (i+1)/8
        w = (.96*bottom*(1-t)+.96*top*t)
        rail(alloy,[(w*j/9,lo+t*(hi-lo)+.011*(-1)**(i+j),z-.017)
                    for j in range(-9,10)],.0045,5,normal=(0,0,1))


def powertrain(z, h, width, outlet):
    # A compact transaxle leaves daylight above the lower links.
    b.belt(black,[(.093,.153,.543,z-.21),(.316,.292,.531,z-.056),
                  (h-.143,width,.492,z),(h,width,.523,z-.046)],.02)
    for s in sides:
        rail(black,[(s*.566,.145,.538),(s*.353,.117,z-.317),
                    (s*width,h-.084,z-.03)],.032)
        for i in range(5):
            box(alloy,(s*.302,.364+i*.041,z-.285),(.112,.018,.311),.005)
    y,end = outlet
    for mat,r,d in [(alloy,.104,-.026),(nickel,.091,.006),(dark,.079,.009)]:
        tube(mat,(0,y,end-.285),(0,y,end+d),r,20)


def tray(z, h, w):
    box(black,(0,h-.064,(z+.539)/2),(2*w,.109,z-.539),.023)
    for j in range(-4,5):
        box(black,(j*.109,h-.004,(z+.622)/2),(.055,.023,z-.82),.006)
    for s in sides:
        box(black,(s*w,h+.035,(z+.539)/2),(.076,.158,z-.539),.019)
    for d in (.559,z-.027):
        box(black,(0,h+.032,d),(2*w,.132,.057),.014)


def gecko():
    paint = b.paint
    lime = b.material('Citrus enamel','b6da2b',.21,.32)
    cabin([(-.248,.382,1.036),(-.202,.398,1.049),(.231,.391,1.05),
           (.739,.421,.953),(1.403,.418,.559)],(-.642,.568),(1.417,.341),2,True)
    # Flat cowl over two open shock towers and the narrow front winch.
    deck(paint,[(-1.461,.253,.514),(-1.304,.38,.557),(-.901,.45,.61),(-.592,.443,.579)])
    box(dark,(0,.36,-1.33),(.38,.276,.152),.018)
    box(black,(0,.241,-1.453),(.423,.12,.112),.012)
    recovery(-b.nose+.111)
    slab(black,[(-.186,.19,-1.544),(.186,.19,-1.544),(.132,-.067,-1.41),
                (-.132,-.067,-1.41)],(0,-.021,.03),.008)
    for s in sides:
        rail(black,[(s*.421,.596,-.634),(s*.31,.541,-1.408),
                    (s*.238,.506,-1.501),(s*.186,.197,-1.514)],.023)
        tube(nickel,(0,.5,-1.42),(s*.174,.325,-1.425),.012)
        tube(black,(s*.224,.445,-1.355),(s*.224,.445,-1.52),.055,16)
        round_optic(s*.224,.445,-1.521,.047)
        tube(black,(s*.4,.55,-.596),(s*.523,.641,-.587),.017)
        b.oval(nickel,(s*.537,.659,-.589),(.06,.06,.037),14)
        # One continuous belt above the exposed rear suspension. The narrow
        # triangular sail falls from the hoop to the three exhaust scallops.
        panel(s,paint,.472,[(-1.165,.559),(-.644,.585),(.241,.578),(.25,.012),
                             (-.618,.005),(-.874,.076)],.054,.008)
        panel(s,paint,.467,[(.231,.011),(.217,1.032),(.699,.946),(.911,.863),
                             (.738,.26),(.512,.242),(.504,.018)],.064,.007)
        panel(s,black,.444,[(.693,.939),(1.406,.554),(1.334,.474),(.821,.55)],.042)
        flank(s,alloy,.475,[(.241,1.039),(.72,.94),(1.403,.556)],.014)
        flank(s,black,.48,[(-1.132,.559),(-.594,.589),(.231,.586),(.232,1.032)],.016)
        flank(s,black,.459,[(-.726,.03),(.48,.021),(.88,.32),(1.38,.348)],.029)
        panel(s,black,.418,[(-.548,.018),(.511,.018),(.366,-.202),(-.311,-.202)],.057)
        for i in range(3):
            z = .88+.087*i
            tube(nickel,(s*.41,.788-.045*i,z),(s*.46,.788-.045*i,z),.044,14)
            tube(dark,(s*.458,.788-.045*i,z),(s*.464,.788-.045*i,z),.035,14)
        # Short serrated slashes ahead of the flat competition door.
        for i in range(3):
            z = -.92+.076*i
            panel(s,lime,.479,[(z,.513),(z+.062,.494),(z+.086,.343),
                               (z+.14,.128),(z+.036,.312)],.009,.001)
        for j in range(6):
            z = -.537+.14*j
            tube(nickel,(s*.468,.048,z),(s*.481,.048,z),.008,6)
        lettering('GECKO',.126,silver,lambda u,v:(s*.478,.333+v,-.177-s*u))
        lettering('4 X 4',.064,lime,lambda u,v:(s*.478,.215+v,-.179-s*u))
        lettering('11',.164,white,lambda u,v:(s*.474,.783+v,.388-s*u))
        rail(black,[(s*.472,.241,.469),(s*.436,.241,1.373),
                    (s*.418,.561,1.403),(s*.47,.681,.78)],.023)
        tube(silver,(s*.508,.187,.945),(s*.451,.851,.769),.031,12)
        box(black,(s*.366,.541,1.397),(.219,.121,.073),.016)
        for dx in (-.049,.049):
            round_stop(s*(.366+dx),.541,1.44,.041)
    # Three amber rally lights sit in a single wire cradle above the brow.
    rail(black,[(-.35,1.032,-.199),(-.34,1.262,-.196),(-.302,1.279,-.196),
                (.302,1.279,-.196),(.34,1.262,-.196),(.35,1.032,-.199)],.012,8,normal=(0,0,1))
    yellow = b.material('Endurance lamps','ffcc19',.136,.243,.64)
    for x in (-.219,0,.219):
        tube(black,(x,1.028,-.201),(x,1.156,-.201),.024)
        for mat,r,d in [(black,.108,-.241),(nickel,.096,-.248),(yellow,.091,-.254)]:
            tube(mat,(x,1.157,-.154 if mat==black else -.234),(x,1.157,d),r,28)
        lettering('DL',.081,black,lambda u,v:(x-u,1.157+v,-.256))
    box(black,(0,.358,.892),(.621,.442,.691),.045)
    deck(black,[(.22,.376,1.033),(.744,.416,.941),(1.391,.41,.551)])
    gecko_cooler(1.325)


def fennec():
    paint = b.paint
    yellow = b.material('Desert yellow','ffbe0e',.24,.305)
    cabin([(-.396,.613,1.349),(-.237,.631,1.408),(-.075,.647,1.438),
           (.285,.639,1.443),(.414,.63,1.407),(.624,.612,1.343),
           (1.143,.58,1.019)],(-1.038,.784),(1.37,.775),4)
    deck(paint,[(-1.885,.592,.692),(-1.725,.639,.747),(-1.271,.624,.781),
                (-.94,.692,.852),(-.754,.65,.807),(-.569,.531,.71)],.126)
    deck(black,[(-1.813,.213,.771),(-1.72,.261,.796),(-1.248,.221,.825),(-1.15,.156,.791)])
    box(dark,(0,.733,-1.812),(.353,.059,.056),.009)
    mesh_grille(-1.887,.188,.366,.244,.603)
    rail(black,[(-.31,.122,-1.682),(-.21,.197,-1.92),(-.119,.273,-1.957),
                (.119,.273,-1.957),(.21,.197,-1.92),(.31,.122,-1.682)],.023,10)
    box(alloy,(0,.194,-1.941),(.226,.077,.061),.018)
    box(dark,(0,.195,-1.972),(.167,.038,.011),.004)
    powertrain(1.877,.714,.444,(.383,1.979))
    tray(1.856,.855,.522)
    mesh_back = [(-.414,.714),(.414,.714),(.243,.509),(-.243,.509)]
    slab(dark,[(x,y,1.944) for x,y in mesh_back],(0,0,-.135),.015)
    for i in range(5):
        box(alloy,(0,.528+i*.038,1.949),(.424+.066*i,.008,.014),.002)
    for s in sides:
        # A long shallow upper edge, rising at the latch. The lower return
        # runs back up the rear quarter instead of following a tubular gate.
        panel(s,black,.702,[(-1.114,.725),(-.913,.845),(-.533,.763),
                             (.649,.971),(.981,.386),(.718,.057),(-.918,.05)],.103,.014)
        panel(s,black,.758,[(-.914,.64),(-.555,.77),(.538,.937),(.679,.822),
                             (.267,.397),(-.341,.157),(-.619,.283)],.079,.012)
        panel(s,paint,.777,[(-.872,.625),(-.529,.738),(.513,.902),(.627,.816),
                             (.228,.421),(-.338,.188),(-.592,.316)],.033,.009)
        panel(s,alloy,.782,[(-.763,.507),(.345,.541),(.211,.429),
                             (-.339,.205),(-.574,.318)],.012)
        panel(s,yellow,.784,[(-.818,.624),(-.51,.723),(.502,.88),(.568,.811),
                              (.527,.786),(-.732,.555)],.01,.002)
        flank(s,black,.788,[(-.723,.551),(.121,.697),(.367,.539)],.009)
        lettering('FENNEC',.105,white,lambda u,v:(s*.789,.727+v-.17*s*u,-.038-s*u))
        # Upper scoop, cowl end cap and the broad rolled shoulder over the bed.
        panel(s,black,.728,[(-1.239,.789),(-.988,.848),(-.64,.787),
                             (-.53,.727),(-.911,.614),(-.906,.103)],.114,.009)
        panel(s,yellow,.731,[(-1.092,.785),(-.893,.807),(-.625,.75),(-.909,.677)],.012)
        panel(s,paint,.74,[(.317,1.111),(.629,1.176),(1.372,1.059),(1.884,.946),
                            (1.534,.809),(1.073,.737),(.835,.417),(.78,.235),
                            (.23,.374),(.679,.824)],.117,.011)
        panel(s,black,.744,[(.381,1.098),(.623,1.137),(1.521,.987),
                            (.809,.949),(.668,.828)],.029)
        flank(s,alloy,.747,[(.672,.826),(.799,.957),(1.536,.996)],.008)
        lettering('27',.119,white,lambda u,v:(s*.749,1.043+v+.139*s*u,.95-s*u))
        panel(s,black,.718,[(-.946,.147),(-.482,.183),(.758,.245),
                             (.854,.123),(.619,.043),(-.868,.044)],.134,.009)
        for z in (-.826,-.483,-.114,.255,.618):
            tube(alloy,(s*.711,.092,z),(s*.724,.092,z),.016,8)
        flare(s,black,[(-1.863,.706,.621,.693),(-1.721,.928,.741,.698),
                       (-1.495,.972,.801,.736),(-1.24,.956,.783,.751),(-.953,.692,.719,.769)])
        flare(s,paint,[(.813,.725,.701,.855),(1.221,.794,.874,.936),
                       (1.63,.826,.916,.915),(1.918,.719,.869,.852)])
        # Open wheel brow, stepped headlamp and bifurcated light guide.
        rail(alloy,[(s*.925,.734,-1.721),(s*.77,.672,-1.71),
                    (s*.704,.49,-1.672),(s*.725,.273,-1.672)],.025)
        slab(black,[(s*x,h,-1.918) for x,h in [
            (.238,.549),(.41,.66),(.685,.731),(.577,.324),(.28,.231)]],(0,0,.182),.014)
        for x in (.457,.55):
            round_optic(s*x,.554+.34*(x-.457),-1.93,.043)
        rail(yellow,[(s*.245,.26,-1.937),(s*.339,.416,-1.94),(s*.535,.526,-1.94)],.026)
        rail(led,[(s*.254,.298,-1.964),(s*.334,.444,-1.958),
                  (s*.511,.536,-1.951),(s*.621,.649,-1.941)],.011)
        rail(led,[(s*.221,.621,-1.942),(s*.436,.649,-1.94),(s*.614,.662,-1.939)],.009)
        # Arrow-shaped red lens with an open dark centre.
        slab(black,[(s*x,h,2.005) for x,h in [
            (.249,.727),(.381,.779),(.669,.809),(.636,.65),(.403,.561)]],(0,0,-.194),.012)
        path = [(.596,.739),(.412,.731),(.343,.713),(.317,.706),
                (.339,.687),(.43,.611),(.59,.675)]
        for mat,r,z in [(ruby,.024,2.012),(red,.011,2.029)]:
            rail(mat,[(s*x,h,z) for x,h in path],r,8,normal=(0,0,1))


def viper():
    paint = b.paint
    cabin([(-.529,.602,1.352),(-.371,.641,1.394),(-.14,.654,1.422),
           (.377,.638,1.459),(.563,.62,1.454),(.746,.595,1.321),
           (1.195,.52,.962)],(-.912,.784),(1.609,.721),4)
    # The leading tip is well below the tyre crown. The centre spine and
    # side cowls climb independently towards the top of the dash.
    deck(paint,[(-1.796,.118,.216),(-1.704,.216,.37),(-1.525,.295,.535),
                (-1.248,.34,.688),(-.934,.389,.827),(-.635,.478,.738)],.139)
    deck(alloy,[(-1.803,.091,.232),(-1.61,.128,.515),(-1.341,.181,.692),
                (-1.027,.226,.849),(-.879,.205,.847)],.067)
    for z,h,w in [(-1.765,.342,.105),(-1.614,.538,.087),(-1.099,.855,.166)]:
        slab(dark,[(-w,h,z),(0,h-.039,z-.033),(w,h,z),(w*.78,h-.065,z-.042),
                   (0,h-.098,z-.085),(-w*.78,h-.065,z-.042)],(0,-.035,.036),.004)
    rail(alloy,[(-.621,.312,-1.492),(-.197,.131,-1.81),(-.122,.104,-1.836),
                (.122,.104,-1.836),(.197,.131,-1.81),(.621,.312,-1.492)],.029,12)
    slab(silver,[(-.216,.083,-1.81),(.216,.083,-1.81),(.261,-.017,-1.439),
                 (-.261,-.017,-1.439)],(0,-.023,0),.006)
    powertrain(1.648,.806,.454,(.329,1.749))
    box(black,(0,.726,1.593),(1.092,.329,.25),.055)
    box(alloy,(0,.738,1.722),(.499,.256,.068),.029)
    box(black,(0,.737,1.749),(.456,.219,.034),.019)
    lettering('VIPER',.071,silver,lambda u,v:(u,.746+v,1.767))
    for s in sides:
        panel(s,black,.702,[(-1.019,.746),(-.824,.837),(-.656,.661),
                             (.734,.861),(.568,.184),(.329,.032),(-.758,.012)],.107,.012)
        panel(s,black,.757,[(-.861,.635),(-.194,.716),(.481,.919),(.773,.944),
                             (.518,.432),(-.594,.161)],.077,.01)
        panel(s,paint,.775,[(-.812,.619),(-.173,.695),(.467,.895),(.741,.928),
                             (.479,.457),(-.569,.202)],.041,.008)
        panel(s,black,.781,[(-.514,.282),(-.06,.633),(.689,.866),
                             (.613,.752),(.053,.572),(-.201,.391)],.014,.002)
        flank(s,alloy,.783,[(-.559,.245),(.469,.481),(.608,.688)],.007)
        lettering('SX  93',.085,white,lambda u,v:(s*.786,.691+v-.298*s*u,.262-s*u))
        for j in range(4):
            tube(nickel,(s*.763,.259+j*.064,-.494+j*.28),(s*.786,.259+j*.064,-.494+j*.28),.01,6)
        flank(s,black,.723,[(-.942,.771),(-.691,.181),(-.551,.106),(.31,.105),(.634,.387)],.043)
        # Spat below the A-pillar, followed by an uninterrupted upswept blade.
        panel(s,alloy,.707,[(-1.012,.556),(-.783,.42),(-.673,.204),(-.91,.249)],.074)
        panel(s,paint,.76,[(.463,.446),(.695,.923),(1.224,.991),(1.726,1.077),
                            (1.595,.908),(1.132,.841),(.922,.757),(.704,.464)],.132,.008)
        panel(s,black,.766,[(.668,.811),(.707,.898),(1.334,.977),(.9,.865),(.736,.706)],.016)
        flank(s,black,.617,[(.461,1.418),(.819,1.239),(1.287,.974)],.024)
        flare(s,black,[(.682,.734,.512,.752),(.987,.831,.751,.86),
                       (1.252,.883,.858,.903),(1.625,.819,.906,.924)])
        flare(s,paint,[(-1.696,.59,.377,.359),(-1.463,.791,.596,.543),
                       (-1.262,.845,.695,.653),(-.964,.841,.82,.744),(-.718,.685,.791,.717)])
        # Headlamp recess follows the face of the descending fender.
        slab(black,[(s*x,h,z) for x,h,z in [
            (.143,.228,-1.785),(.249,.524,-1.596),(.668,.684,-1.464),
            (.539,.408,-1.622),(.233,.224,-1.763)]],(0,0,.157),.008)
        for x,h,z in [(.302,.429,-1.695),(.415,.507,-1.654)]:
            tube(black,(s*x,h,z+.134),(s*x,h,z),.067,14)
            round_optic(s*x,h,z,.054)
        rail(led,[(s*.206,.268,-1.775),(s*.384,.368,-1.721),
                  (s*.517,.475,-1.648),(s*.578,.604,-1.557)],.009)
        for j in range(6):
            box(alloy,(s*.374,.651+.033*j,1.721),(.179,.009,.016),.002)
        box(black,(s*.443,.533,1.685),(.254,.198,.215),.024)
        for i in range(3):
            x = .378+i*.067
            blade(s*x,.524,1.791,.141,.042,s*1.176,ruby)
            blade(s*x,.524,1.8,.13,.028,s*1.176)


def wildcat():
    paint = b.paint
    cabin([(-.432,.615,1.422),(-.327,.631,1.458),(-.119,.643,1.526),
           (.172,.642,1.574),(.512,.627,1.588),(.574,.615,1.575),
           (.944,.568,1.091)],(-.916,.895),(1.108,.782),5)
    deck(paint,[(-1.825,.621,.723),(-1.65,.664,.843),(-1.364,.719,.911),
                (-.913,.697,.967),(-.612,.618,.875)],.163)
    deck(black,[(-1.701,.205,.845),(-1.541,.235,.888),(-.987,.322,.984),(-.861,.296,.942)])
    for i in range(3):
        box(alloy,(0,.851+.009*i,-1.673+.032*i),(.318,.013,.018),.003)
    mesh_grille(-1.858,.205,.274,.287,.584)
    recovery(-b.nose+.111)
    rail(black,[(-.607,.419,-1.788),(-.36,.25,-1.918),(-.21,.092,-1.963),
                (.21,.092,-1.963),(.36,.25,-1.918),(.607,.419,-1.788)],.029)
    rail(black,[(-.604,.372,-1.799),(-.273,.274,-1.975),(-.184,.352,-1.998),
                (.184,.352,-1.998),(.273,.274,-1.975),(.604,.372,-1.799)],.027)
    tray(1.872,.899,.564)
    powertrain(1.851,.788,.567,(.288,1.934))
    box(black,(0,.788,1.88),(1.239,.148,.134),.022)
    lettering('WILDCAT',.085,white,lambda u,v:(u,.787+v,1.95))
    for s in sides:
        # Tall rear hoop, straight rocker and deep, forward-reaching door.
        tube(black,(s*.182,.902,-.738),(0,1.389,-.432),.017)
        panel(s,black,.73,[(-1.124,.838),(-.901,.98),(-.346,.863),(.626,1.002),
                           (.836,.068),(-.807,.036)],.112,.012)
        panel(s,paint,.775,[(-1.016,.911),(-.824,.94),(-.497,.859),(-.087,.882),
                             (.58,.984),(.756,.692),(.131,.184),(-.783,.176)],.064,.009)
        panel(s,black,.787,[(.093,.189),(.702,.785),(.774,.676),
                             (.677,.149),(.291,.144)],.059)
        panel(s,alloy,.791,[(.342,.277),(.659,.622),(.512,.279)],.018)
        # Broken chevrons crossing the shoulder over the stepped air intake.
        panel(s,black,.783,[(-.392,.78),(.511,.951),(.654,.782),(.13,.704),
                             (-.257,.563),(-.03,.724)],.014,.002)
        for i in range(4):
            z = -.201+.107*i
            panel(s,black,.788,[(z,.556+.051*i),(z+.048,.645+.051*i),
                                (z+.185,.548+.051*i)],.011,.001)
        lettering('WILDCAT',.101,white,lambda u,v:(s*.793,.796+v-.211*s*u,.175-s*u))
        flank(s,paint,.786,[(-.842,.597),(-.74,.529),(.071,.214)],.012)
        panel(s,black,.768,[(-.862,.178),(.731,.177),(.639,.002),(-.779,.011)],.15,.008)
        panel(s,black,.752,[(.489,.978),(.921,1.128),(1.644,1.019),
                             (1.886,1.033),(1.852,.84),(.949,.749),(.757,.502)],.133,.012)
        panel(s,paint,.761,[(.538,.974),(.94,1.083),(1.29,1.029),(.835,.944)],.016)
        lettering('52',.096,white,lambda u,v:(s*.769,.972+v+.07*s*u,1.246-s*u))
        flare(s,black,[(.559,.776,.153,.611),(.815,.852,.762,.804),
                       (.914,.913,.851,.862),(1.401,.985,.911,.886),
                       (1.807,.944,.919,.883),(1.929,.781,.847,.861)])
        flare(s,black,[(-1.789,.715,.702,.726),(-1.584,.944,.849,.798),
                       (-1.29,.977,.893,.883),(-1.113,.943,.846,.876),(-.817,.736,.149,.538)])
        flare(s,paint,[(-1.802,.705,.749,.718),(-1.563,.949,.892,.838),
                       (-1.287,.975,.936,.905),(-1.105,.924,.89,.912),(-.876,.748,.678,.849)])
        slab(paint,[(s*x,h,-1.871) for x,h in [
            (.229,.332),(.267,.679),(.704,.778),(.641,.516)]],(0,0,.179),.009)
        slab(glass,[(s*x,h,-1.885) for x,h in [
            (.291,.448),(.327,.61),(.609,.681),(.584,.543)]],(0,0,.045),.005)
        for x in (.38,.497):
            round_optic(s*x,.549+.337*(x-.38),-1.889,.051)
        rail(led,[(s*.315,.473,-1.9),(s*.558,.565,-1.9),(s*.581,.644,-1.9)],.008)
        rail(amber,[(s*.622,.556,-1.89),(s*.638,.686,-1.89)],.011)
        for mat,z,outline in [
            (black,1.944,[(.276,.764),(.698,.827),(.661,.638),(.358,.545)]),
            (ruby,1.957,[(.331,.719),(.632,.769),(.605,.671),(.37,.609)])]:
            slab(mat,[(s*x,h,z) for x,h in outline],(0,0,-.169),.009)
        blade(s*.48,.687,1.961,.234,.032,s*.191)


bodies = {'gecko':gecko, 'fennec':fennec, 'viper':viper, 'wildcat':wildcat}
