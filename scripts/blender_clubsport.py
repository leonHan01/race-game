"""Front-engined coupes. Surface fittings use the local bumper and deck splines."""
from math import pi, sin, cos
import __main__ as b
from __main__ import (patch, steps, mix, tube, rail, dark, black, nickel, alloy, ruby, glass)
from blender_sports_front import insert, curve, ribbon, rounded
from blender_sports_rear import light_pipe
from blender_racers import sides, foil
from blender_sports_aero import upright
from blender_coachwork import strip, pod
from blender_gt3 import decal
from blender_sports_cars import panel
from blender_sports_wheels import roundel_blue


def emblem(face,supra,v):
    paths = [(0,0,.073,.044)]
    if supra:
        paths += [(0,.013,.063,.023),(0,-.001,.019,.04)]
    else:
        strip(black,face,-.069,.069,v,.043,.017,power=2)
        for x,y in [(-.028,.008),(.01,0),(.031,.018),(.043,-.009),(.009,-.021),(-.025,-.019)]:
            ribbon(nickel,face,[(x-.013,v+y),(x+.013,v+y)],.023,.004)
    for u,y,w,h in paths:
        rail(nickel,[face(u+w*cos(t),v+y+h*sin(t),.026) for t in steps(0,2*pi,26)],.003,5)


def lamp_return(c,s,front,guide=None):
    # Follow the fascia all the way to the panel seam, then turn the lens
    # onto the wing. Interpolate in panel coordinates to clear the rolled edge.
    brz = c.model=='brz'
    direction = -1 if front else 1
    end = c.f if front else c.z
    if front:
        rows = [(0,.811,.967),(.115,.832,.961),(.262,.855,.951),
                (.381,.873,.945),(.456,.926,.931)] if brz else [
                (0,.782,.929),(.173,.796,.945),(.345,.833,.922),(.49,.866,.871)]
        start = (.893,.779,.917) if brz else (.892,.717,.905)
    elif brz:
        rows = [(0,.738,.936),(.123,.769,.939),(.265,.798,.944),
                (.412,.854,.932),(.528,.91,.916)]
        start = (.909,.733,.872)
    elif c.model=='supragt500':
        rows = [(0,.712,.794),(.128,.746,.852),(.276,.798,.898),
                (.395,.861,.896),(.446,.891,.896)]
        start = (.803,.649,.704)
    else:
        rows = [(0,.712,.842),(.128,.743,.864),(.276,.783,.895),
                (.395,.862,.893),(.416,.891,.896)]
        start = (.895,.707,.839)

    def surface(t,v,h):
        if t<0:
            u = 1+t
            x,y,z = c.bumper(direction,s*u,v,0)
            k = b.ease((u-start[0])/(1-start[0]))
            return x+s*h*k,y,z+direction*h*(1-k)
        z = end-direction*t
        # Run the shallow lens flush at its outermost point over the arch.
        if front:
            h *= 1-.32*b.ease(t/.26)
        return c.side(s,z,mix(c.sill,c.fender(z),v),h)
    u,lo,hi = start
    sections = [(u-1,lo,hi),*rows]
    samples = [tuple(mix(x,y,f) for x,y in zip(a,d)) for a,d in zip(sections,sections[1:])
               for f in steps(0,1,4)[:-1]]+[rows[-1]]
    if not front:
        # Ease the optical centre onto a level shelf as the shoulder climbs
        # towards the wheel. Shift the whole cross-section with the guide.
        target = {'brz':.784,'grsupra':.775,'supragt500':.715}[c.model]
        root = mix(c.sill,c.fender(end),mix(*rows[0][1:],.63))
        def level(t,lo,hi):
            if t<=0:
                return t,lo,hi
            y = mix(root,target,b.ease(t/.19))
            shift = (y-c.sill)/(c.fender(end-t)-c.sill)-mix(lo,hi,.63)
            return t,lo+shift,hi+shift
        samples = [level(*row) for row in samples]
    panel(black,surface,samples,.009,4)
    patch(glass if front else ruby,[[surface(t,mix(lo,hi,k),.013) for k in (.19,.36,.6,.81)]
                                     for t,lo,hi in samples])
    if front:
        # Join the two sets of stations with a single uninterrupted DRL.
        line = [c.bumper(-1,s*u,v,.029) for u,v in guide]
        line += [surface(t,mix(lo,hi,.32),.017) for t,lo,hi in samples[2:-3]]
        rail(b.led,line,.0065,6)
    else:
        line = [surface(t,mix(lo,hi,.63),.017) for t,lo,hi in samples[1:-3]]
        if c.model=='supragt500':
            line = [c.bumper(1,s*.817,.683,.036),surface(-.141,.713,.025)]+line[2:]
        else:
            # Start on the outer turn of the main pipe, ahead of the bezel.
            u,v = (.85,.749) if brz else (.93,.768)
            line = [c.bumper(1,s*u,v,.036),surface(-.038,.817 if brz else .779,.027)]+line[2:]
        rail(b.red,line,.006,6)


def nose(c,face):
    supra = c.model in ('grsupra','supragt500')
    gt500 = c.model=='supragt500'
    emblem(face,supra,.692)
    if gt500:
        insert(face,[(-.37,.045,.088),(-.311,.047,.51),(-.235,.052,.562),
                     (0,.057,.58),(.235,.052,.562),(.311,.047,.51),(.37,.045,.088)],.024)
        for v in (.184,.276,.368):
            ribbon(alloy,face,[(u,v) for u in steps(-.307,.307,18)],.029,.007)
    elif supra:
        # The middle opening flares out at the bottom, with two painted
        # buttresses separating it from the brake ducts.
        insert(face,rounded([(-.319,.028,.079),(-.267,.031,.527),(-.228,.033,.553),
                             (.228,.033,.553),(.267,.031,.527),(.319,.028,.079)],.12),.019)
        for v in (.135,.228,.321,.414):
            ribbon(black,face,[(u,v) for u in steps(-.252,.252,14)],.023,.008)
    else:
        insert(face,rounded([(-.633,.264,.434),(-.557,.105,.549),(-.273,.074,.592),
                    (.273,.074,.592),(.557,.105,.549),(.633,.264,.434)],.24),.023)
        for v in (.184,.268,.352,.436):
            ribbon(alloy,face,[(u,v+.056*u*u) for u in steps(-.571,.571,26)],.031,.009)
    for s in sides:
        def side(u,v,d):
            return face(s*u,v,d)
        if gt500:
            # Race nose has upright brake ducts and three large projectors.
            insert(side,[(.377,.057,.4),(.412,.053,.429),(.619,.058,.414),
                         (.695,.063,.309),(.722,.073,.108)],.024)
            eye=[(.243,.631,.648),(.46,.651,.769),(.591,.664,.932),(.832,.705,.98),(.905,.854,.929)]
            guide=curve((.301,.65),(.536,.683),(.762,.67),(.908,.781),21)
            for u in (.623,.704,.785):
                v=.811+(u-.623)*.15
                strip(nickel,side,u-.039,u+.039,v,.061,.032,power=3,n=10)
                strip(b.led,side,u-.031,u+.031,v,.047,.041,power=3,n=10)
            ribbon(black,side,[(.878,.802),(.873,.674),(.81,.592),(.718,.552)],.034,.017)
        elif supra:
            insert(side,rounded([(.336,.333,.459),(.404,.172,.493),(.738,.153,.548),
                                 (.814,.17,.497),(.883,.203,.248)],.24),.019)
            for v in (.26,.355,.446):
                ribbon(black,side,[(u,v+.047*(u-.415)) for u in steps(.415,.775,9)],.022,.009)
            eye=[(.296,.612,.627),(.462,.643,.687),(.611,.682,.886),
                 (.837,.739,.974),(.939,.785,.947),(.964,.852,.914)]
            guide=curve((.319,.627),(.574,.675),(.871,.73),(.926,.811),21)
            # The showroom fits reflector cups to individual 30–41 mm chips.
            for i in range(6):
                u,v=.606+i*.051,.785+.018*i
                strip(black,side,u-.025,u+.025,v,.041,.026,power=4,n=8)
                strip(b.led,side,u-.021,u+.021,v,.024,.032,power=4,n=8)
            panel(black,side,[(.914,.618,.803),(.946,.479,.88),(.964,.53,.896),
                              (.975,.799,.872)],.023,6)
        else:
            insert(side,[(.707,.434,.473),(.785,.133,.511),(.946,.206,.395)],.027)
            eye=[(.372,.723,.774),(.546,.646,.861),(.781,.67,.964),(.953,.881,.91)]
            guide=curve((.43,.739),(.693,.616),(.781,.736),(.911,.834),20)
            strip(b.led,side,.634,.748,.816,.056,.038,power=2,n=12)
        insert(side,rounded(eye,.2),.018,centre=glass)
        rail(black,[side(u,v,.023) for u,v in guide],.01,5)
        lamp_return(c,s,True,guide)
        if gt500:
            # Two dive planes turn upwards ahead of each front wheel.
            for y in (.189,.265):
                patch(black,[[c.side(s,c.f+.371*t,y+.096*t*t+dy,dx*sin(pi*t))
                              for dx,dy in ((-.005,0),(.039,-.007),(.039,.005),(-.005,.012))]
                             for t in steps(0,1,13)])
        rail(black,[c.deck(z,s*(.53-.06*t),.004) for t in steps(0,1,26)
                    for z in [mix(c.f+.06,c.a,t)]],.0025,5)


def tail(c,face):
    supra = c.model in ('grsupra','supragt500')
    gt500 = c.model=='supragt500'
    if c.model=='grsupra':
        # The print follows the integral hatch lip, including its plan sweep.
        decal(lambda u,v:c.deck(c.z-.121+.095*v,(u-.5)*.95,.003),(6,250),18,(1622,1659))
    elif gt500:
        # A raised ducktail under the GT500 wing.
        patch(b.paint,[[c.deck(c.z-d-.068*u*u,u,h*(1-u**6))
                        for d,h in ((.216,.001),(.125,.016),(.052,.049),(.014,.053),(.017,-.006))]
                       for u in steps(-.924,.924,52)])
    else:
        ribbon(black,face,[(u,.784-.022*cos(u*5)) for u in steps(-.876,.876,42)],.018,.029)
    if gt500:
        # The track car carries a dark recessed panel below the upturned lip.
        strip(black,face,-.62,.62,.859,.093,.009,curve=-.145,power=6,n=32)
    else:
        strip(b.red,face,-.158,.158,.949,.009,.014,power=4,n=18)
    emblem(face,supra,.814)
    strip(black,face,-.24,.24,.455,.096,.018,power=8,n=26)
    decal(lambda u,v:face((u-.5)*.444,.455+(.5-v)*.154,.024),(1146,1526),16,(520,626))
    for s in sides:
        def side(u,v,d):
            return face(s*u,v,d)
        if gt500:
            # Short angular light guide with a return into the narrow inner tip.
            surround=[(.254,.747,.812),(.51,.679,.842),(.753,.622,.889),(.871,.635,.837)]
            path=curve((.312,.776),(.473,.762),(.576,.813),(.713,.823),18)
            path+=curve((.713,.823),(.779,.822),(.788,.751),(.817,.683),10)[1:]
            path+=curve((.817,.683),(.717,.71),(.632,.719),(.576,.792),14)[1:]
            panel(black,side,[(.683,.414,.485),(.749,.372,.637),(.847,.348,.763),(.92,.414,.694)],.014,6)
            ribbon(black,side,curve((.252,.543),(.457,.568),(.597,.619),(.781,.571),18),.036,.013)
        elif supra:
            surround=[(.378,.775,.793),(.48,.724,.807),(.724,.704,.844),
                      (.892,.702,.861),(.966,.739,.823)]
            path=curve((.416,.785),(.626,.776),(.911,.875),(.93,.768),24)
            path+=curve((.93,.768),(.897,.729),(.779,.737),(.718,.795),18)[1:]
            panel(black,side,[(.942,.576,.742),(.959,.465,.794),(.975,.544,.779)],.014,6)
        else:
            surround=[(.384,.765,.824),(.55,.603,.839),(.827,.64,.894),(.969,.807,.889)]
            path=curve((.48,.793),(.592,.684),(.721,.62),(.85,.749),26)
            path+=curve((.85,.749),(.868,.809),(.806,.826),(.693,.812),14)[1:]
            for i in range(4):
                x=.535+i*.045
                ribbon(nickel,side,[(x,.769),(x+.021,.808)],.031,.006)
            ribbon(black,side,curve((0,.545),(.692,.545),(.648,.442),(.749,.639),22),.009,.004)
        insert(side,rounded(surround,.14),.019,centre=ruby)
        ribbon(dark,side,path,.023,.023)
        light_pipe(side,path,.036,.009)
        lamp_return(c,s,False)
        if gt500:
            # Carbon outlet under the narrow light guide on the outer fender.
            panel(dark,side,[(.837,.625,.803),(.887,.551,.796),
                             (.918,.465,.73),(.932,.434,.569)],.007,6)
            for v in (.547,.606,.665):
                ribbon(black,side,[(.857,v),(.914,v-.037)],.018,.017)
        if not supra:
            # Carry the dark garnish into the return at the very top of the lens.
            ribbon(black,side,[(u,.868+.035*(u-.907)/.093) for u in steps(.907,1,6)],.022,.016)
        if not gt500:
            strip(ruby,side,.623,.832,.369,.018,.018,tilt=.071)
        for x in (.173,.212):
            tube(nickel,side(x,.526,.023),side(x,.526,.029),.004,8)
    if gt500:
        # Separate the blue corners of the bumper from the diffuser tunnels.
        for s in sides:
            # Exposed stays run diagonally down to the carbon floor.
            tube(nickel,face(s*.49,.304,.031),(s*.605,.134,b.tail-.048),.007,8)
            patch(black,[[c.side(s,c.z-d,y,dx) for y,dx in
                          ((.082,.009),(.111,.022),(high,.009),(high+.004,-.003))]
                         for d,high in ((0,.326),(.143,.287),(.278,.221),(.395,.154),(.536,.117),(.622,.10))])
            # A horizontal shelf spans the finned outboard pocket.
            patch(black,[[face(s*u,.335+dy,h) for dy,h in
                          [(-.03,.012),(-.014,.053),(.007,.055),(.012,.012)]]
                         for u in steps(.635,.968,22)])
        strap = b.material('Tow webbing','d62c29',.04,.61)
        patch(strap,[[(x,y,z) for x in (.111,.166)] for y,z in
                     ((.22,b.tail-.11),(.158,b.tail-.034),(.083,b.tail-.026),(.081,b.tail-.039),(.167,b.tail-.07))])
        # Square rain light with individually recessed LED rows above the diffuser.
        strip(black,face,-.074,.074,.279,.091,.038,power=6)
        for row in range(3):
            for x in steps(-.044,.044,4):
                strip(b.red,face,x-.01,x+.01,.234+row*.044,.014,.043,n=6)
        return
    # Inset centre fog lamp between the two exhaust shrouds.
    strip(dark,face,-.131,.131,.228,.048,.039)
    for x in steps(-.086,.086,6):
        strip(b.red,face,x-.011,x+.011,.231,.019,.044,n=6)


def brz_door(c,s):
    # Follow the curved shut line from the base of the B-pillar into the rocker.
    def side(z,y,h=0):
        return c.side(s,z,y,h)
    seam = curve((-.612,.798),(-.709,.651),(-.723,.402),(-.614,.228),16)
    seam += curve((-.614,.228),(-.326,.213),(.086,.202),(.195,.311),16)[1:]
    seam += curve((.195,.311),(.341,.481),(.436,.68),(.296,.832),16)[1:]
    rail(dark,[side(z,y,.005) for z,y in seam],.0037,4)
    pod(dark,side(.157,.677,-.004),(.009,.037,.069),12)
    pod(b.paint,side(.157,.682,.015),(.016,.018,.108),12)
    # A slim rearward-slanting vent, ending just ahead of the shut line.
    cut = curve((-.816,.618),(-.878,.557),(-.728,.342),(-.634,.213),14)
    patch(black,[[side(z+dx,y,.008) for dx in (-w,w)]
                 for i,(z,y) in enumerate(cut) for w in [.005+.019*sin(pi*i/14)]])
    rail(dark,[side(z-.014,y,.01) for z,y in cut],.006,4)
    patch(b.paint,[[side(z,k,h) for k,h in ((.14,-.012),(.164,.01),(y,.006),(y+.007,-.006))]
                   for z,y in [(-.788,.17),(-.62,.212),(-.32,.209),(.13,.212),(.32,.239),(.57,.267),(.74,.269)]])
    patch(black,[[side(z,y,h) for y,h in ((.117,.048),(.158,.038),(high,.011))]
                 for z,high in [(.172,.169),(.343,.192),(.582,.258),(.766,.272),(.88,.237)]])


def supra_door(c,s):
    race = c.model=='supragt500'
    def side(z,y,h):
        return c.side(s,z,y,h)
    def flank(z,t,d):
        return side(z,mix(c.sill,c.fender(z),t),d)

    if not race:
        seam = curve((-.453,c.fender(-.453)),(-.558,.73),(-.509,.365),(-.48,.225),15)
        seam += curve(seam[-1],(-.463,.176),(.248,.237),(.501,.282),14)[1:]
        seam += curve(seam[-1],(.689,.316),(.933,.744),(.74,c.fender(.74)),18)[1:]
        rail(dark,[side(z,y,.005) for z,y in seam],.0037,5)
        pod(dark,side(.56,.738,.002),(.011,.033,.101),16)
        pod(b.paint,side(.56,.739,.011),(.016,.029,.096),16)
        pod(b.paint,side(.56,.747,.025),(.016,.012,.089),16)
        # The short oblique vent crosses the bonnet roll onto the fender.
        top = [[c.deck(-.955+.116*t+k*(.01+.014*sin(pi*t/2)),s*(.815+.185*t),.007)
                for k in (-1,0,1)] for t in steps(0,1,10)]
        lower = [[flank(-.839+.121*t+k*(.024-.018*t*t),1-.127*t,.008)
                  for k in (-1,0,1)] for t in steps(0,1,9)]
        patch(black,top+lower)
        rail(dark,[row[0] for row in top+lower],.003,5)
        return

    front,rear = -.631,.658
    seam = curve((front,c.fender(front)),(front-.121,.594),(front-.062,.297),(front+.043,.242),15)
    seam += curve(seam[-1],(-.298,.203),(.136,.208),(.291,.247),14)[1:]
    seam += curve(seam[-1],(.51,.328),(rear+.061,.576),(rear,c.fender(rear)),18)[1:]
    rail(dark,[side(z,y,.005) for z,y in seam],.0037,5)
    pod(black,side(rear-.141,.699,.004),(.013,.023,.09),12)
    pod(b.paint,side(rear-.141,.703,.015),(.013,.012,.083),12)
    # The GT500 sill opens into a carbon channel ahead of the rear wheel.
    if s==1:
        # Louvered heat shield immediately aft of the right-hand pipe.
        z = b.spec['sideExhaust']['z']
        patch(black,[[side(z+d,h,.009) for h in steps(.293,.458-.081*d,7)]
                     for d in steps(.078,.362,11)])
        for d in steps(.125,.326,5):
            patch(alloy,[[side(z+d+dz,h,dx) for dz,dx in
                          ((-.012,.01),(.001,.021),(.008,.012))]
                         for h in steps(.31,.445-.081*d,5)])
    panel(black,flank,[(-.877,.117,.129),(-.698,.08,.267),(-.287,.09,.259),
                       (.166,.117,.225),(.391,.167,.183)],.016,6)
    for i in range(3):
        path = curve((.134+i*.126,.069+i*.04),(.645,.088+i*.047),
                     (.854,.134+i*.081),(.909,.219+i*.084),16)
        patch(dark,[[flank(z,t+dy,dx) for dx,dy in ((.005,-.016),(.022,0),(.021,.018),(.004,.029))]
                    for z,t in path])
    # Two vertical vanes divide the floor below the door.
    for z in (-.483,.262):
        patch(black,[[side(z+d,h,dx) for h,dx in
                      ((.129,.032),(.181,.039),(.276,.029),(.315,.003))]
                     for d in (-.007,.007)])


def wing(c,w,y,z,chord):
    if c.model=='brz':
        # A low boot extension. Keep the original wing lettering on its upper face.
        def lip(u,t,d=0):
            return c.deck(c.z-.186+.176*t-.072*u*u,u,(.002+.057*t*t)*(1-u**6)+d)
        patch(b.paint,[[lip(u,t) for t in (0,.35,.68,1)]+[lip(u,1,-.049)]
                       for u in steps(-.915,.915,40)])
        decal(lambda u,v:lip((u-.5)*.94,.68+.29*v,.003),(6,250),18,(1622,1659))
        return
    foil(black,w,y,z,chord,.047,.024)
    decal(lambda u,v:((u-.5)*1.29,y+.047*(.36+.376*v)+.034-.014*v,
                      z+chord*(.36+.376*v)+.024*((u-.5)*1.29/w)**2),(6,250),24,(1622,1659))
    for s in sides:
        x = .371 if c.model=='supragt500' else .515
        base = c.deck(z-.063,s*x)[1]-.037
        if c.model=='supragt500':
            # Broad swan-neck post over the blade, with a leading-edge cutaway.
            upright(s*x,[(base,z-.158),(base,z-.076),(y-.011,z-.017),
                         (y+.042,z+.063),(y+.052,z+.166),(y+.076,z+.157),
                         (y+.074,z+.012),(y+.05,z-.043)],.027)
        else:
            for shift in (0,.112):
                upright(s*x,[(base,z-.156+shift),(base,z-.121+shift),
                              (y+.023,z+.122+shift),(y+.016,z+.077+shift)],.017)
        upright(s*w,[(y-.071,z+.023),(y+.1,z+.02),(y+.103,z+chord+.034),
                     (y-.018,z+chord+.019),(y-.075,z+chord-.039)],.016,b.white if c.model=='supragt500' else black)
        if c.model=='supragt500':
            b.lettering('KOBELCO',.054,roundel_blue,
                        lambda u,v:(s*(w+.009),y+.06+v,z+.179-s*u),resolution=1,offset=.001)
        for t in (.227,.783):
            tube(alloy,(s*(w-.023),y+.021,z+t*chord),(s*(w+.011),y+.021,z+t*chord),.009,8)
