"""Sports car lighting, cooling openings and bonnet trim in the axle frame.

Bumper coordinates are fractions of the half width and fascia height. On
longitudinal lamps the first coordinate measures metres along the wing,
starting at the leading edge of the bonnet and continuing onto the bumper.
"""
from math import cos, sin, pi, sqrt
import __main__ as b
from __main__ import (alloy, black, chrome, dark, glass, led, nickel, ruby,
                      ease, lettering, mix, patch, rail, steps, tube)
from blender_coachwork import strip
from blender_racers import sides


def ribbon(material, surface, path, depth, width):
    # A thin strip following the curved lens or grille, with mitred turns.
    rows = []
    for i,(u,v) in enumerate(path):
        a,c = path[max(0,i-1)],path[min(len(path)-1,i+1)]
        du,dv = c[0]-a[0],c[1]-a[1]
        k = width / sqrt(du*du+dv*dv)
        rows.append([surface(u+t*dv*k,v-t*du*k,depth) for t in sides])
    patch(material,rows)


def insert(surface, sections, depth=.018, rim=black, centre=dark, cuts=5):
    # A raised lip, inward-facing reveal and a recessed centre. Interpolate
    # between sections so each opening follows the compound bumper surface.
    stations = []
    for a,c in zip(sections,sections[1:]):
        count = 1+int((c[0]-a[0])/.079)
        stations.extend(tuple(mix(x,y,t) for x,y in zip(a,c)) for t in steps(0,1,count)[:-1])
    stations.append(sections[-1])
    outline = [(u,l) for u,l,h in stations]+[(u,h) for u,l,h in reversed(stations)]
    outline.append(outline[0])
    mid = (stations[0][0]+stations[-1][0])*.5
    def inset(u,lo,hi,t,h):
        return surface(mix(mid,u,.928),mix(lo,hi,.077+.846*t),h)
    outer = [surface(u,v,.002) for u,v in outline]
    edge = [surface(u,v,depth) for u,v in outline]
    inner = [inset(*row,t,depth+.003) for t,data in [(0,stations),(1,reversed(stations))] for row in data]
    inner.append(inner[0])
    patch(rim,[outer,edge,inner])
    rows = [[inset(*row,t,depth-.004) for t in steps(0,1,cuts)] for row in stations]
    lip = [row[0] for row in rows]+[row[-1] for row in reversed(rows)]
    patch(black,[inner,lip+[lip[0]]])
    patch(centre,rows)


def optic(surface,u,v,radius,rake=.38,yaw=.24,depth=.029,n=12):
    """Build a circular projector in its own frame, independent of panel UV scale."""
    x,y,z = surface(u,v,depth)
    # The axis is nearly forward even on lamps that wrap across the bonnet.
    # Tip the upper rim back, and blend the deep sleeve into the reflector.
    side = 1 if x>0 else -1
    ct,st,cy,sy = cos(rake),sin(rake),cos(yaw),sin(yaw)
    def local(a,b,d):
        w = st*b-ct*d
        return (x+side*(cy*a-sy*w)*radius,y+(ct*b+st*d)*radius,z+(sy*a+cy*w)*radius)
    def ring(r,d):
        return [local(r*cos(t),r*sin(t),d) for t in steps(0,2*pi,n)]
    patch(black,[ring(1.2,-.667),ring(1.06,.09),ring(.94,.16)])
    patch(nickel,[ring(.94,.16),ring(.812,.18)])
    patch(alloy,[ring(.812,.18),ring(.655,.047)])
    patch(glass,[ring(.655,.05),ring(.46,.161),ring(.01,.233)])
    strip(led,local,-.35,.35,.117,.14,.272,power=2,n=4)


def running_light(surface,path,depth,width):
    """A continuous light pipe with a dark backing. Keep its width in metres."""
    line = [surface(u,v,depth) for u,v in path]
    rail(black,[surface(u,v,depth-.006) for u,v in path],width+.003,5)
    rail(led,line,width,6)


def louvres(surface,levels,start,stop,depth,dy=.022,tilt=0):
    # Fold the vanes so that a reflected line marks the leading edge.
    for level in levels:
        patch(black,[[surface(u,level+dv+tilt*t,h) for dv,h in
                      [(-dy,depth-.018),(-dy*.21,depth),(dy*.21,depth),(dy,depth-.014)]]
                     for t in steps(0,1,4) for u in [mix(start,stop,t)]])
        ribbon(alloy,surface,[(mix(start,stop,t),level+dy*.21+tilt*t)
                              for t in steps(0,1,4)],depth+.0018,dy*.296)


def m4(face,hood):
    def kidney(u,v,h):
        return face(u*(.852+.176*v),v,h)
    insert(kidney,[(.008,.225,.769),(.02,.157,.837),(.053,.121,.862),
                   (.179,.099,.903),(.347,.112,.901),(.431,.152,.865),
                   (.469,.212,.806),(.477,.367,.736)],.031,cuts=8)
    # Close pairs of horizontal M bars and the outer air curtain.
    for v in [.207,.378,.549,.72]:
        louvres(kidney,[v,v+.058],.04,.435-.053*((v-.46)/.26)**4,.046,.014)
    insert(face,[(.447,.117,.19),(.528,.102,.345),(.64,.091,.47),
                 (.824,.094,.553),(.881,.126,.562),(.891,.364,.514)],.026)
    louvres(face,[.18,.261,.342],.588,.824,.036,.018,.026)
    insert(face,[(.874,.113,.234),(.912,.111,.561),(.95,.202,.604),
                 (.976,.321,.571)],.019,cuts=3)
    ribbon(b.paint,face,[(.817,.123),(.867,.276),(.892,.424),(.901,.534)],.035,.018)
    # The dark top edge runs into the shut line at the outer wing.
    insert(face,[(.44,.786,.827),(.496,.712,.839),(.587,.677,.856),(.704,.681,.887),
                 (.795,.699,.92),(.905,.765,.94),(.982,.879,.916)],.013,centre=glass)
    for u,v in [(.58,.768),(.758,.799)]:
        optic(face,u,v+.016,.031,.37,.23,.024)
        running_light(face,[(u-.069,v+.031),(u-.051,v-.037),(u-.034,v-.055),
                      (u+.026,v-.052),(u+.051,v-.043),(u+.081,v+.048)],.033,.0068)
    ribbon(black,face,[(.473,.822),(.602,.854),(.774,.9),(.898,.93),(.969,.912)],.03,.014)
    ribbon(nickel,face,[(.796,.736),(.887,.781),(.955,.877)],.029,.006)


def amggt(face,hood):
    insert(face,[(.551,.148,.29),(.609,.116,.492),(.688,.1,.543),
                 (.836,.099,.562),(.949,.149,.533),(.976,.26,.466)],.022)
    louvres(face,[.212,.367],.624,.926,.038,.036,.037)
    insert(face,[(.462,.708,.748),(.535,.673,.794),(.64,.656,.871),
                 (.731,.665,.937),(.808,.698,.963),(.886,.764,.954),
                 (.947,.828,.928),(.976,.892,.912)],.014,centre=glass)
    # One arched guide over a row of individually hooded LED modules.
    for u,v,r in [(.594,.733,.022),(.693,.768,.03),(.799,.814,.033)]:
        optic(face,u,v,r,.37,.29,.029)
    running_light(face,[(.493,.747),(.552,.781),(.639,.849),(.706,.901),
                  (.767,.931),(.816,.942),(.879,.937),(.946,.901)],.032,.0076)
    ribbon(nickel,face,[(.506,.714),(.626,.682),(.708,.691),(.811,.735),(.91,.822)],.031,.006)
    # Recessed heat extractors beside the twin power domes.
    insert(hood,[(.782,.489,.513),(.846,.455,.55),(1.027,.463,.577),
                 (1.118,.482,.559),(1.136,.497,.548)],.009,cuts=3)
    for t in steps(.854,1.074,4):
        ribbon(alloy,hood,[(t,.483),(t+.02,.54)],.014,.005)


def panamericana(face):
    def grille(u,v,h):
        return face(u*(1.203-.402*v),v,h)
    strip(nickel,grille,-.539,.539,.531,.36,.016,power=4,n=32)
    strip(dark,grille,-.521,.521,.531,.338,.023,power=4,n=30)
    for u in steps(-.476,.476,14):
        half = .333*sqrt(1-(u/.521)**4)
        patch(alloy,[[grille(u+du,v,h) for du,h in
                      [(-.016,.024),(-.007,.043),(.007,.043),(.016,.024)]]
                     for v in steps(.531-half,.531+half,7)])
        ribbon(chrome,grille,[(u,v) for v in steps(.531-half,.531+half,7)],.044,.005)
    x,y,z = face(0,.529,.055)
    tube(black,(x,y,z+.023),(x,y,z),.116,28)
    rail(chrome,[(.111*cos(t),y+.111*sin(t),z-.005) for t in steps(0,2*pi,32)],.007,5)
    for t in steps(0,2*pi,3)[:-1]:
        b.piece(chrome,[(r*sin(t+a),y+r*cos(t+a),z-d) for r,a,d in
                        [(.019,-pi/2,.006),(.111,0,.007),(.019,pi/2,.006),(0,0,.016)]],
                [(0,1,3),(3,1,2)])


def p911(face,hood):
    # Raked round buckets blend into the crests of the front wings.
    s = 1 if face(1,1,0)[0]>0 else -1
    front = face(0,.5,0)[2]
    def lens(u,v,d):
        return s*(.653+.142*u),.628+.129*v,front+.164+.092*v+.054*u-d
    def ring(k,d):
        return [lens(k*cos(t),k*sin(t),d) for t in steps(0,2*pi,32)]
    # Roll the raised pod back down under the bonnet before the wheel crest.
    patch(b.paint,[ring(.97,-.32),ring(1.175,-.156),ring(1.125,-.058),
                   ring(1.084,-.015),ring(1.038,.009)])
    patch(black,[ring(1.04,.01),ring(.927,.021)])
    patch(alloy,[ring(.929,.021),ring(.889,.023)])
    patch(glass,[ring(.889,.023),ring(.59,.036),ring(.015,.043)])
    # Stacked internal reflector shelves and four short light guides.
    for j in sides:
        ribbon(alloy,lens,[(-.734,j*.195),(-.442,j*.222),(0,j*.205),
                            (.442,j*.222),(.734,j*.195)],.044,.036)
    optic(lens,0,0,.054,.508,.29,.052,18)
    for i in sides:
        for j in sides:
            strip(black,lens,.441*i-.206,.441*i+.206,.4*j,.124,.044,power=4,n=8)
            strip(led,lens,.441*i-.147,.441*i+.147,.4*j,.052,.05,power=4,n=8)
    insert(face,[(.484,.093,.465),(.532,.088,.584),(.764,.094,.581),
                 (.912,.134,.548),(.97,.198,.509)],.017)
    louvres(face,[.18,.28,.38],.536,.921,.031,.022,.012)
    strip(black,face,.518,.946,.511,.059,.024,tilt=-.024,n=12)
    running_light(face,[(u,.539-.033*u) for u in steps(.552,.908,6)],.038,.0055)


def gtr(face,hood):
    # The outboard tip continues past the bonnet seam into the front wing.
    insert(face,[(.481,.604,.659),(.563,.6,.75),(.681,.644,.861),
                 (.782,.722,.948),(.876,.764,.982),(.94,.861,.98),(.965,.964,.973)],.016,centre=glass)
    optic(face,.607,.72,.032,.33,.18,.026)
    optic(face,.788,.861,.037,.52,.3,.031)
    running_light(face,[(.517,.628),(.619,.637),(.677,.656),(.757,.706),
                  (.713,.75),(.821,.796),(.875,.852),(.916,.947)],.033,.0075)
    ribbon(nickel,face,[(.507,.665),(.657,.813),(.786,.926),(.908,.965)],.025,.006)
    insert(face,[(.591,.099,.201),(.672,.1,.494),(.844,.113,.549),
                 (.903,.148,.548),(.954,.187,.428),(.969,.221,.253)],.022)
    louvres(face,[.208,.382],.674,.905,.033,.023,.016)
    running_light(face,[(u,.29+.063*(u-.68)) for u in steps(.674,.921,6)],.035,.009)
    ribbon(alloy,face,[(.354,.487),(.398,.563),(.463,.72),(.532,.857)],.037,.034)
    ribbon(nickel,face,[(.353,.491),(.413,.623),(.461,.729),(.532,.855)],.042,.015)
    # Taper each duct to a narrow curved throat toward the leading edge.
    insert(hood,[(.474,.335,.354),(.538,.319,.368),(.666,.302,.386),
                 (.737,.272,.412),(.804,.268,.412)],.011,cuts=3)
    ribbon(alloy,hood,[(.773,.284),(.773,.393)],.016,.009)


def f458(face,hood):
    # A wide projector housing narrows into the long spine of the LED array.
    insert(hood,[(-.038,.531,.557),(-.019,.516,.722),(.008,.499,.837),
                 (.061,.503,.888),(.118,.524,.909),(.181,.6,.919),(.24,.685,.919),
                 (.372,.767,.918),(.545,.835,.907),(.667,.879,.884)],.014,centre=glass)
    optic(hood,.022,.728,.045,.749,.316,.021,16)
    ribbon(alloy,hood,[(.088,.562),(.149,.603),(.209,.691),(.316,.785),
                       (.435,.825),(.605,.873)],.024,.007)
    for t in steps(.17,.56,9):
        u = .804+.088*(1-((.56-t)/.39)**1.45)
        strip(black,hood,t-.019,t+.019,u,.039,.023,power=4,n=5)
        strip(led,hood,t-.012,t+.012,u,.023,.03,power=4,n=5)
    # Air bleed slots along the inboard side of the lamp.
    for t in steps(.292,.494,4):
        u = .704+.29*(t-.292)
        ribbon(black,hood,[(t-.02,u-.031),(t,u),(t+.009,u+.028)],.011,.009)
    # The curved aeroelastic flaps project into the cooling mouth from each side.
    for u in steps(.064,.856,12):
        ribbon(black,face,[(u,v) for v in steps(.171,.538-.086*u,4)],.024,.008)
    for v in [.207,.42,.487]:
        ribbon(black,face,[(u,v) for u in steps(.001,.842,14)],.025,.008)
    patch(black,[[face(.196+.704*t,.312+.119*t*t+dv,h) for dv,h in
                 [(-.052,.021),(.009,.046),(.047,.037),(.06,.016)]] for t in steps(0,1,14)])
    ribbon(alloy,face,[(.196+.704*t,.323+.119*t*t) for t in steps(0,1,14)],.048,.012)


def aventador(face,hood):
    # Projector below the fork in the Y, with a sharply clipped outer corner.
    insert(hood,[(-.052,.432,.468),(-.018,.461,.692),(.029,.505,.869),
                 (.127,.576,.979),(.236,.692,.955),(.384,.826,.921),
                 (.458,.893,.896)],.014,centre=glass)
    optic(hood,.096,.801,.044,.7,.22,.032,14)
    running_light(hood,[(-.033,.493),(-.007,.532),(.052,.618),(.141,.723),
                        (.236,.795),(.372,.875)],.033,.009)
    running_light(hood,[(.141,.723),(.164,.813),(.183,.936)],.033,.009)
    ribbon(alloy,hood,[(.013,.693),(.021,.822),(.111,.934)],.023,.007)
    insert(face,[(.243,.496,.537),(.423,.134,.647),(.819,.089,.793),
                 (.972,.088,.434)],.023,cuts=7)
    ribbon(alloy,face,[(.302,.544),(.563,.662),(.807,.748),(.944,.398)],.042,.012)
    for u in [.515,.627,.739]:
        ribbon(black,face,[(u+.06*t,.174+.396*t) for t in steps(0,1,4)],.036,.012)
    patch(b.paint,[[face(u,v,h) for v,h in [(lo,.003),(lo+.056,.046),(lo+.128,.009)]]
                   for u,lo in [(.261,.418),(.333,.26),(.432,.055),(.72,.032),(.964,.037)]])


def p1(face,hood):
    # Extend the broad outer arc of the speed-mark down into the bumper.
    rows = []
    for t in steps(0,1,21):
        z = -.079+.558*t
        u = .342+.546*t**.638
        rows.append((z,u,u+.012+.252*sin(pi*t)**1.04))
    insert(hood,rows,.013,centre=glass)
    optic(hood,.199,.806,.047,.657,.345,.03,14)
    running_light(hood,[(z,hi-.024) for z,lo,hi in rows[1:-1]],.029,.009)
    # Carve a black crescent below the lamp with the paint sweeping back over it.
    insert(hood,[(.054,.819,.833),(.116,.87,.926),(.188,.903,.986),
                 (.269,.935,.989),(.347,.938,.972),(.443,.917,.925)],.015,cuts=3)
    ribbon(alloy,hood,[(z,lo+.022) for z,lo,hi in rows[3:-3]],.025,.005)
    insert(face,[(.239,.163,.188),(.329,.131,.282),(.472,.096,.444),(.576,.092,.686),
                 (.689,.139,.85),(.771,.227,.896),(.853,.36,.892),(.944,.558,.826),
                 (.971,.659,.743)],.019)
    for v in [.374,.538]:
        ribbon(black,face,[(u,v+.259*(u-.579)) for u in steps(.569,.808,7)],.022,.026)
    ribbon(alloy,face,[(.352+.558*t,.156+.404*t*t) for t in steps(0,1,12)],.037,.012)
    insert(hood,[(.399,.158,.189),(.511,.142,.31),(.646,.156,.367),(.752,.179,.399),
                 (.831,.226,.391),(.853,.31,.353)],.013,cuts=3)


def veyron(face,hood):
    insert(face,[(.299,.207,.431),(.373,.126,.514),(.693,.135,.533),
                 (.88,.165,.514),(.934,.252,.419)],.024)
    for v in [.274,.397]:
        ribbon(nickel if v<.3 else alloy,face,[(u,v+.016*u) for u in steps(.338,.897,8)],.035,.01)
    insert(face,[(.379,.695,.821),(.409,.661,.882),(.484,.655,.893),
                 (.737,.667,.909),(.884,.692,.922),(.941,.739,.885),
                 (.958,.789,.857)],.015,centre=glass)
    for u,v,r in [(.495,.778,.041),(.65,.787,.044),(.808,.806,.041)]:
        optic(face,u,v,r,.281,.3,.028,10)
    ribbon(nickel,face,[(.421,.682),(.518,.681),(.691,.691),(.848,.731),(.926,.79)],.031,.006)
    ribbon(black,face,[(.417,.868),(.576,.877),(.76,.893),(.904,.901)],.027,.012)


def horseshoe(face):
    def arch(u,v,h):
        return face(u*(.193+.074*v),v,h)
    # A hollow chrome surround with a dark radiator behind it.
    def perimeter(w,lo,hi,h):
        return ([arch(w,v,h) for v in steps(lo,hi-.347,6)[:-1]]+
                [arch(w*cos(a),hi-.347*(1-sin(a)),h) for a in steps(0,pi,20)]+
                [arch(-w,v,h) for v in steps(hi-.347,lo,6)[1:]]+
                [arch(w*u,lo,h) for u in steps(-1,1,10)[1:]])
    patch(chrome,[perimeter(1,.088,.945,.011),perimeter(1,.088,.945,.037),
                  perimeter(.896,.124,.907,.037),perimeter(.896,.124,.907,.019)])
    patch(dark,[[arch(.923*cos(a),mix(.111,.921-.347*(1-sin(a)),t),.024)
                 for t in steps(0,1,7)] for a in steps(0,pi,20)])
    for u in steps(-.821,.821,10):
        ribbon(alloy,arch,[(u,v) for v in steps(.149,.877-.202*u*u,6)],.035,.024)
    for v in [.256,.388,.522,.655]:
        ribbon(black,arch,[(u,v) for u in steps(-.869,.869,6)],.032,.008)
    strip(ruby,face,-.061,.061,.806,.046,.044,power=2,n=12)


def bonnet_badge(c,face):
    # Small enamel inserts on the centre line, projected onto the nose.
    if c.key in ('m4','amggt'):
        level = .959
        def disk(t,r,h):
            return face(.055*r*cos(t),level+.048*r*sin(t),h)
        def arc(a,z,r,d,n):
            return [disk(t,r,d) for t in steps(a,z,n)]
        patch(nickel,[arc(0,2*pi,1,.014,20),arc(0,2*pi,.87,.017,20)])
        patch(black,[arc(0,2*pi,.87,.017,20),arc(0,2*pi,.009,.02,20)])
        if c.key=='amggt':
            for angle in steps(0,2*pi,3)[:-1]:
                ribbon(nickel,face,[(0,level),(.042*sin(angle),level+.038*cos(angle))],.022,.004)
        if c.key=='m4':
            for i in range(4):
                a = pi*i/2
                patch(chrome if i%2 else glass,[arc(a,a+pi/2,r,.022,5) for r in [.005,.637]])
    elif c.key in ('aventador','p911'):
        def crest(u,v,h):
            return c.deck(c.f+.089+v,u,h)
        for mat,r,d in [(b.gold,1,.011),(black,.79,.014)]:
            patch(mat,[[crest(u*r,v*r,d) for v in [lo,.052-.012*abs(u)/.037]]
                       for u,lo in [(-.037,.012),(-.026,-.024),(0,-.05),(.026,-.024),(.037,.012)]])
        strip(b.gold,crest,-.017,.017,.005,.015,.017,n=5)
    elif c.key=='p1':
        strip(nickel,face,-.063,.063,.823,.021,.009,tilt=.013,curve=.054,n=8)


def front_end(c):
    def face(u,v,h=0):
        return c.bumper(-1,u,v,h)
    c.splitter(face)
    bonnet_badge(c,face)
    if c.key=='m4':
        # Small enamel model plate on the outboard pair of grille ribs.
        strip(black,face,-.405,-.243,.668,.05,.049,n=6)
        lettering('M4',.048,nickel,lambda u,v:face(-.352-u,.669+v/.58,.052))
    elif c.key=='amggt':
        panamericana(face)
    elif c.key=='p911':
        insert(face,[(-.51,.084,.423),(-.463,.081,.466),(0,.084,.468),
                     (.463,.081,.466),(.51,.084,.423)],.017)
        louvres(face,[.155,.251,.347],-.464,.464,.027,.016)
        ribbon(black,face,[(u,.496) for u in steps(-.553,.553,16)],.023,.026)
    elif c.key=='gtr':
        insert(face,[(-.593,.191,.505),(-.507,.112,.84),(-.358,.085,.862),
                     (0,.088,.847),(.358,.085,.862),(.507,.112,.84),(.593,.191,.505)],.023,cuts=8)
        for v in [.171,.264,.358,.446]:
            ribbon(alloy,face,[(u,v) for u in steps(-.507,.507,13)],.034,.009)
        ribbon(nickel,face,[(u,.493) for u in steps(-.36,.36,12)],.041,.018)
        for u in steps(-.344,.344,14):
            ribbon(black,face,[(u-.023,.546),(u+.019,.665),(u-.023,.81)],.025,.007)
        lettering('GT',.069,chrome,lambda u,v:face(-u,.734+v/.56,.038))
        lettering('R',.097,ruby,lambda u,v:face(-u,.632+v/.56,.038))
    elif c.key=='veyron':
        horseshoe(face)
    elif c.key=='f458':
        insert(face,[(-.961,.33,.47),(-.924,.19,.594),(-.741,.112,.608),
                     (-.414,.084,.57),(0,.093,.537),(.414,.084,.57),(.741,.112,.608),
                     (.924,.19,.594),(.961,.33,.47)],.016,cuts=6)
        strip(b.gold,lambda u,v,h:c.deck(c.f+v,u,h),-.028,.028,.116,.045,.009,power=6,n=6)
    elif c.key=='p1':
        strip(black,face,-.651,.651,.232,.154,.016,curve=.327,n=28)
    elif c.key=='aventador':
        insert(face,[(-.438,.152,.209),(-.292,.12,.423),(0,.102,.471),
                     (.292,.12,.423),(.438,.152,.209)],.019)
    build = {'m4':m4,'amggt':amggt,'p911':p911,'gtr':gtr,'f458':f458,
             'aventador':aventador,'p1':p1,'veyron':veyron}[c.key]
    for s in sides:
        def corner(u,v,h):
            return face(s*u,v,h)
        def hood(z,u,h):
            # Keep the offset continuous as the light passes over the fold.
            if z<0:
                x,y,w = corner(u,1+z/(c.fender(c.f)-c.sill),0)
            else:
                x,y,w = c.deck(c.f+z,s*u)
            return x,y+h*ease((z+.138)/.177),w-h*ease((.151-z)/.181)
        build(corner,hood)
        start = {'p1':.31,'f458':.448,'aventador':.432,'p911':.466}.get(c.key,.522)
        finish = .474 if c.key=='gtr' else .431
        # Carry the bonnet shut line over sharp creases without losing segments
        # to the difference between the analytical surface and its triangles.
        travel = c.a-c.f-.085
        join = [(.039,start)]
        if c.key=='p911':
            join = [(.024,u) for u in steps(0,start-.043,9)]+[(.029,start-.015),(.044,start)]
        join += [(z,mix(start,finish,ease(z/travel))) for z in steps(.077,travel,24)]
        ribbon(dark,hood,join,.009 if c.key in ('f458','p1') else .006,.003)
