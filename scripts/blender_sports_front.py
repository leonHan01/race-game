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
from blender_m4 import yellow
from blender_racers import sides
from blender_sports_wheels import roundel_blue


def ribbon(material, surface, path, depth, width):
    # A thin strip following the curved lens or grille, with mitred turns.
    rows = []
    for i,(u,v) in enumerate(path):
        a,c = path[max(0,i-1)],path[min(len(path)-1,i+1)]
        du,dv = c[0]-a[0],c[1]-a[1]
        k = width / sqrt(du*du+dv*dv)
        rows.append([surface(u+t*dv*k,v-t*du*k,depth) for t in sides])
    patch(material,rows)


def insert(surface, sections, depth=.018, rim=black, centre=dark, cuts=5, bevel=(.072,.077)):
    # A raised lip, inward-facing reveal and a recessed centre. Interpolate
    # between sections so each opening follows the compound bumper surface.
    if b.spec.get('gt3') and centre in (glass,ruby):
        sections = rounded(sections)
    stations = []
    for a,c in zip(sections,sections[1:]):
        count = 1+int((c[0]-a[0])/.079)
        stations.extend(tuple(mix(x,y,t) for x,y in zip(a,c)) for t in steps(0,1,count)[:-1])
    stations.append(sections[-1])
    outline = [(u,l) for u,l,h in stations]+[(u,h) for u,l,h in reversed(stations)]
    outline.append(outline[0])
    mid = (stations[0][0]+stations[-1][0])*.5
    def inset(u,lo,hi,t,h):
        return surface(mix(mid,u,1-bevel[0]),mix(lo,hi,bevel[1]+(1-2*bevel[1])*t),h)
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


def rounded(path,fraction=.23):
    """Trim interior corners with quadratic arcs, keeping lens tips fixed.

    A shared parameter for upper and lower edges preserves the width of
    tapered housings. Also works for individual two-coordinate light pipes.
    """
    result = [path[0]]
    for a,p,c in zip(path,path[1:],path[2:]):
        for t in (0,.5,1):
            result.append(tuple(y+fraction*((x-y)*(1-t)**2+(z-y)*t*t)
                                for x,y,z in zip(a,p,c)))
    return result+[path[-1]]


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


def m4_race_grille(face,u,v,h):
    # Keep the radiator mesh and the taller GT3 surround on the same surface.
    return face(u*(.815+.134*v),1.133*v-.074,h)


def m4(face,hood):
    def kidney(u,v,h):
        if b.spec.get('gt3'):
            return m4_race_grille(face,u,v,h)
        return face(u*(.726+.307*v),v,h)
    insert(kidney,[(.026,.188,.792),(.049,.129,.845),(.095,.112,.866),
                   (.334,.118,.862),(.389,.148,.832),(.424,.225,.783),
                   (.467,.471,.703),(.469,.588,.658)],.027,cuts=6,bevel=(.041,.039))
    # A narrow highlight runs around the lower chamfer of each opening.
    ribbon(alloy,kidney,[(.037,.167),(.052,.132),(.097,.116),(.219,.119),
                          (.333,.122),(.388,.153),(.422,.225),(.465,.47)],.029,.004)
    louvres(kidney,[.473] if b.spec.get('gt3') else [.473,.737],.042,.411,.046,.033)
    if not b.spec.get('gt3'):
        # Paired horizontal bars above and below the broad braces.
        for v,span in ((.234,.367),(.351,.394),(.591,.423),(.647,.426)):
            ribbon(alloy,kidney,[(x,v+.008*x) for x in steps(.054,span,10)],.043,.005)
    # Sleeved fastener at the outer end of the lower grille brace.
    def boss(radius,depth):
        return [kidney(.375+radius*cos(a),.473+radius*1.37*sin(a),depth)
                for a in steps(0,2*pi,10)]
    patch(alloy,[boss(.027,.036),boss(.023,.052),boss(.017,.053)])
    patch(dark,[boss(.017,.053),boss(.002,.048)])
    for v in (() if b.spec.get('gaha') else (.197,.235,.273,.311)):
        ribbon(alloy,kidney,[(.087,v),(.328,v)],.032,.006)
    if b.spec.get('gaha'):
        insert(face,[(.397,.062,.41),(.448,.052,.55),(.54,.059,.511),
                     (.635,.104,.35),(.69,.147,.176)],.036,cuts=6)
        ribbon(black,face,[(.526,.539),(.82,.618),(.927,.63),(.949,.55),(.958,.21)],.018,.009)
        louvres(kidney,[.754],.063,.39,.035,.008)
    elif b.spec.get('gt3'):
        insert(face,[(.37,.076,.23),(.438,.07,.494),(.522,.067,.509),
                     (.636,.075,.471),(.753,.087,.133)],.032,cuts=6)
        ribbon(black,face,[(.434,.273),(.662,.273)],.043,.018)
    else:
        insert(face,[(.473,.135,.196),(.531,.119,.395),(.578,.117,.407),
                     (.814,.127,.303),(.882,.16,.243)],.03,cuts=4)
    for u in (() if b.spec.get('gt3') else (.623,.742)):
        # Folded fins expose the inside walls in three-quarter view.
        path = [(u-.054,.13),(u-.027,.239),(u,.368-(u-.623)*.47)]
        patch(black,[[face(x+dx,y,h) for dx,h in [(-.02,.019),(0,.044),(.008,.042)]]
                     for x,y in path])
        ribbon(alloy,face,path,.045,.004)
    if b.editions and not b.spec.get('gt3'):
        # The club shell uses a flush air curtain and a white lower valance.
        insert(face,[(.771,.35,.552),(.805,.33,.572),(.852,.2,.534),(.885,.198,.449)],.02)
    else:
        # Two thin vertical canards and a cupped return on the outer splitter.
        for u in (() if b.spec.get('gaha') else (.919,.98)):
            ribbon(black,face,[(u-.052,.06),(u,.193),(u-.009,.484),
                               (u-.044,.59)],.03,.014)
        patch(black,[[face(u,v,h) for v,h in [(lo,.008),(lo,.053),(hi,.045)]]
                     for u,lo,hi in [(.389,.117,.13),(.59,.022,.123),(.831,.026,.13),
                                     (.902,.061,.193),(.958,.117,.233)]])
        ribbon(alloy,face,[(.389,.12),(.59,.025),(.831,.029),(.902,.064),(.958,.12)],.055,.006)
        patch(black if b.editions else yellow,[[face(u,v,h) for v,h in [(.031,.085),(.077,.069)]]
                      for u in steps(0,.553,8)])
    for u in (() if b.editions else (.583,.663,.743)):
        ribbon(yellow,face,[(u+.019,.607),(u,.568),(u+.022,.535)],.008,.008)
    # A pair of slanted light guides on each smoked lens, beside the optics.
    if b.spec.get('gaha'):
        insert(face,[(.442,.764,.788),(.49,.75,.83),(.562,.727,.863),(.704,.741,.92),
                     (.81,.768,.963),(.93,.84,.986),(.987,.895,.967)],.014,centre=glass,cuts=5)
        violet = b.bpy.data.materials.get('Violet reflector') or b.material('Violet reflector','8214ed',.16,.24)
        for u,v in [(.592,.809),(.776,.843)]:
            optic(face,u,v+.016,.032,.37,.23,.024)
            guide = [(u-.082,v+.043),(u-.073,v-.019),(u-.044,v-.05),
                     (u+.021,v-.048),(u+.069,v-.02),(u+.087,v+.084)]
            path = rounded(guide,.39)
            rail(violet,[face(x,y,.025) for x,y in path],.021,8)
            rail(led,[face(x,y,.044) for x,y in path],.0078,6)
        return
    insert(face,[(.449,.749,.779),(.496,.721,.809),(.587,.697,.841),(.704,.706,.879),
                 (.795,.725,.918),(.905,.783,.931),(.982,.883,.91)],.013,centre=glass,cuts=3)
    for u,v in [(.58,.768),(.758,.799)]:
        optic(face,u,v+.016,.031,.37,.23,.024)
        if b.spec.get('gt3'):
            # Twin angular cups sweep under the projectors on the endurance car.
            guide = [(u-.071,v+.019),(u-.045,v-.033),(u+.011,v-.036),
                     (u+.043,v-.018),(u+.088,v+.078)]
            running_light(face,rounded(guide,.24),.037,.0061)
            ribbon(nickel,face,[(u-.053,v+.043),(u+.026,v+.06),(u+.063,v+.06)],.031,.005)
            continue
        ribbon(roundel_blue,face,[(u+.037,v-.054),(u+.077,v+.077)],.03,.011)
        ribbon(led,face,[(u+.05,v-.048),(u+.087,v+.073)],.034,.012)
        ribbon(led,face,[(u+.078,v-.039),(u+.098,v+.017),(u+.119,v+.045)],.033,.005)
        ribbon(yellow,face,[(u+.055,v+.072),(u+.099,v+.078)],.036,.006)
    ribbon(nickel,face,[(.454,.756),(.498,.776),(.552,.778)],.028,.009)
    ribbon(led,face,[(.465,.759),(.503,.773),(.547,.775)],.031,.0035)
    ribbon(black,face,[(.455,.784),(.602,.845),(.774,.902),(.898,.93),(.969,.912)],.03,.012)


def curve(a,b,c,d,n):
    """Cubic outline in the optical plane, independent of body panel seams."""
    return [tuple((1-t)**3*p+3*t*(1-t)**2*q+3*t*t*(1-t)*r+t**3*s
                  for p,q,r,s in zip(a,b,c,d)) for t in steps(0,1,n)]


def headlight(s):
    # A single swept, convex lens in physical coordinates. The short return of
    # the guide is tangent to both long arcs, even in a front elevation.
    def lens(x,y,lift):
        if b.spec.get('gt3'):
            # The EVO housing drops below the top of the grille and
            # reaches further up the raised outer wing.
            x,y = .619+.984*(x-.611),.492+1.27*(y-.48)
        else:
            x,y = .639+.944*(x-.611),.511+1.078*(y-.48)
        u,v = x-.635,y-.56
        z = -2.048+.343*u+1.06*u*u+.374*v+4.45*v*v-.24*u*v
        # Roll the outer tip onto the top of the fender.
        z -= .044*ease((y-.65)/.067)*ease((x-.787)/.083)
        if b.spec.get('gt3'):
            # The wider race fascia wraps less tightly than the Black Series.
            z -= .153+.046*ease((x-.675)/.205)+.044*ease((y-.612)/.123)
        return s*x,y,z-lift

    outline = (curve((.611,.538),(.613,.566),(.766,.628),(.84,.676),16)
               +curve((.84,.676),(.864,.69),(.871,.666),(.864,.629),7)[1:]
               +curve((.864,.629),(.851,.543),(.762,.504),(.662,.48),15)[1:]
               +curve((.662,.48),(.631,.472),(.606,.5),(.611,.538),8)[1:])
    def edge(k,d):
        return [lens(mix(.744,x,k),mix(.563,y,k),d) for x,y in outline]
    patch(black,[edge(1,-.051),edge(1,.016),edge(.971,.024),edge(.903,.026)])
    patch(glass,[edge(k,d) for k,d in [(.905,.024),(.667,.029),(.33,.032),(.001,.033)]])
    # Three rectangular projector cups lean with the extending upper eyebrow.
    for x,y,w,h in [(.691,.542,.019,.013),(.744,.563,.021,.018),(.8,.592,.022,.023)]:
        def cell(k,d):
            return [lens(x+k*(u*w+.27*v*h),y+k*(v*h+.38*u*w),d)
                    for u,v in [(-1,1),(1,1),(.96,-.63),(.69,-1),(-.71,-1),(-1,-.67),(-1,1)]]
        # Recess the reflector behind a rolled rim. Give each core its
        # own convex face, visible even when the bezel is seen edge-on.
        patch(nickel,[cell(1,.033),cell(.94,.039),cell(.84,.039)])
        patch(black,[cell(.84,.039),cell(.71,.034)])
        patch(alloy,[cell(.71,.034),cell(.56,.035)])
        patch(glass,[cell(.56,.035),cell(.03,.0358)])
        patch(led,[[lens(x+w*u,y+.38*w*u+h*v,.0366+rise)
                    for u in (-width,0,width)]
                   for v,width,rise in [(-.29,.36,0),(-.19,.49,.001),
                                        (.12,.49,.0015),(.26,.35,0)]])
    guide = (curve((.842,.66),(.795,.629),(.657,.562),(.642,.544),16)
             +curve((.642,.544),(.632,.532),(.64,.503),(.659,.507),10)[1:]
             +curve((.659,.507),(.678,.511),(.753,.535),(.779,.549),10)[1:])
    if b.spec.get('gt3'):
        running_light(lens,guide,.042,.0072)
        ribbon(nickel,lens,curve((.66,.499),(.706,.507),(.75,.52),(.789,.545),10),.04,.0025)
    else:
        ribbon(led,lens,guide,.04,.0072)
    if b.spec.get('gt3'):
        ribbon(alloy,lens,curve((.627,.546),(.691,.589),(.795,.627),(.852,.67),18),.038,.004)
        ribbon(nickel,lens,curve((.663,.487),(.74,.506),(.805,.539),(.842,.598),14),.039,.004)


def amggt(face,hood):
    headlight(1 if face(1,1,0)[0]>0 else -1)
    # Crescent vanes define the outside of the red bumper pockets.
    patch(black,[[face(u,v,h) for u,h in [(lo,.011),(hi,.036),(hi,.001)]]
                 for v,lo,hi in [(.032,.861,.98),(.133,.937,.998),(.279,.968,1),
                                 (.417,.951,.992),(.499,.92,.954),(.563,.878,.884)]])
    for j in range(5):
        z = .754+.084*j
        patch(b.paint,[[hood(z+dz+.043*t,.767+.157*t,h) for dz,h in
                      [(0,.003),(.041,.019),(.05,.002)]] for t in steps(0,1,4)])


def panamericana(face):
    # The widest point sits just above the splitter. Keep the surround black.
    outline = [(0,.121,.843),(.28,.128,.84),(.434,.148,.832),(.539,.164,.81),
               (.605,.179,.766),(.681,.198,.676),(.75,.23,.568),
               (.794,.27,.467),(.813,.317,.405),(.815,.343,.373)]
    insert(face,[(-u,l,h) for u,l,h in outline[:0:-1]]+outline,.015,black,dark,6,(.022,.043))
    for s in sides:
        for u,lo,hi in [(.105,.24,.811),(.213,.24,.81),(.321,.243,.805),(.429,.25,.798),
                        (.532,.26,.767),(.629,.27,.701),(.713,.288,.587),(.773,.319,.457)]:
            def fin(v,x,h):
                return face(s*(u+x+.063*u*(.5-v)),v,h)
            patch(black,[[fin(v,x,h) for x,h in [(-.014,.015),(-.007,.04),
                         (.006,.041),(.014,.015)]] for v in steps(lo,hi,5)])
            # A polished centre ridge catches the studio strip even when
            # the black fin itself is viewed almost straight on.
            patch(nickel,[[fin(v,x,d) for x,d in ((-.005,.041),(0,.045),(.005,.041))]
                          for v in steps(lo,hi,5)])
        # The two stays land on the projecting blade, clear of the grille.
        tube(nickel,face(.369*s,.481,.04),(s*.316,.154,-b.nose+.022),.0037,6)
    lettering('AMG',.029,nickel,lambda u,v:face(-.483-1.57*u,.43+1.83*v,.047),1)
    patch(black,[[face(u,v,h) for v,h in [(.199,.013),(.23,.039),(.246,.038)]]
                 for u in steps(-.737,.737,22)])
    x,y,z = face(0,.523,.055)
    tube(black,(x,y,z+.023),(x,y,z),.116,28)
    rail(chrome,[(.111*cos(t),y+.111*sin(t),z-.005) for t in steps(0,2*pi,32)],.006,5)
    for t in steps(0,2*pi,3)[:-1]:
        b.piece(chrome,[(r*sin(t+a),y+r*cos(t+a),z-d) for r,a,d in
                        [(.019,-pi/2,.006),(.111,0,.007),(.019,pi/2,.006),(0,0,.016)]],
                [(0,1,3),(3,1,2)])


def gt911_lamp_frame():
    # Half axes in plan. The inclined surface adds the third dimension.
    return (.664,.139,-b.base-.491,.155) if b.spec.get('gt3') else (.62,.132,-b.base-.492,.155)


def gt911_lens_height(u,v):
    # One convex cover, tangent to the painted rolled rim. The four running
    # lights and projector are details on this surface, with no exposed cans.
    return .709+.101*v-.037*u+.035*(1-u*u-v*v)


def gt911_headlight(s):
    cx,rx,cz,rz = gt911_lamp_frame()
    def surface(u,v,h):
        return s*(cx+rx*u),gt911_lens_height(u,v)+h,cz+rz*v
    def loop(r,h):
        return [surface(r*cos(a),r*sin(a),h) for a in steps(0,2*pi,44)]
    patch(b.paint,[loop(1.144,-.014),loop(1.08,.001),loop(1.036,.004),loop(1,.003)])
    patch(dark,[loop(1.016,.004),loop(.972,.005),loop(.908,.001)])
    patch(black,[loop(.926,.0025),loop(.903,.002)])
    patch(glass,[loop(r,0) for r in (.911,.81,.68,.55,.42,.29)])
    # Concentric reflector and iris follow the glass, including its rake.
    patch(dark,[loop(.415,.001),loop(.358,.0015)])
    patch(alloy,[loop(.359,.0015),loop(.316,.002)])
    patch(black,[loop(.318,.002),loop(.202,.002)])
    iris = loop(.202,.002)[:-1]
    b.piece(black,iris+[surface(0,0,.002)],
            [(i,(i+1)%len(iris),len(iris)) for i in range(len(iris))])
    ribbon(alloy,surface,[(.269*cos(t),.269*sin(t)) for t in steps(.52,2.52,10)],.003,.022)
    for i in sides:
        for j in sides:
            u,v = .468*i,.426*j
            strip(black,surface,u-.225,u+.225,v,.133,.001,power=4,n=10)
            strip(nickel,surface,u-.175,u+.175,v,.081,.002,power=4,n=10)
            strip(led,surface,u-.143,u+.143,v,.055,.003,power=4,n=10)


def carrera_headlight(s,front):
    def lens(u,v,d):
        rake = .113*v+.062*max(0,v)**2
        return s*(.644+.135*u),.652+.131*v,front+.203+rake+.049*u-d
    def ring(k,d):
        return [lens(k*cos(t),k*sin(t),d) for t in steps(0,2*pi,32)]
    patch(b.paint,[ring(.91,-.31),ring(1.119,-.161),ring(1.113,-.058),
                   ring(1.084,-.015),ring(1.038,.009)])
    patch(black,[ring(1.04,.01),ring(.927,.021)])
    patch(alloy,[ring(.929,.021),ring(.889,.023)])
    patch(glass,[ring(.889,.023),ring(.59,.036),ring(.015,.043)])
    for j in sides:
        ribbon(alloy,lens,[(-.734,j*.195),(-.442,j*.222),(0,j*.205),
                            (.442,j*.222),(.734,j*.195)],.044,.036)
    optic(lens,0,0,.054,.508,.29,.052,18)
    for i in sides:
        for j in sides:
            strip(black,lens,.441*i-.206,.441*i+.206,.4*j,.124,.044,power=4,n=8)
            strip(led,lens,.441*i-.147,.441*i+.147,.4*j,.052,.05,power=4,n=8)


def p911(face,hood):
    s = 1 if face(1,1,0)[0]>0 else -1
    if b.editions:
        gt911_headlight(s)
    else:
        carrera_headlight(s,face(0,.5,0)[2])
    if b.spec.get('gt3'):
        # The 992 R has a single dark intake shelf below the painted nose.
        insert(face,[(.432,.081,.558),(.627,.082,.623),(.856,.109,.604),
                     (.971,.185,.587)],.025,cuts=7)
        for x in (.581,.817):
            ribbon(black,face,[(x+.035*t,.132+.418*t) for t in steps(0,1,7)],.04,.016)
        for y in (.231,.394):
            ribbon(alloy,face,[(.527,y),(.791,y+.013),(.924,y+.048)],.034,.008)
        return
    insert(face,[(.484,.093,.465),(.532,.088,.584),(.764,.094,.581),
                 (.912,.134,.548),(.97,.198,.509)],.017)
    louvres(face,[.18,.28,.38],.536,.921,.031,.022,.012)
    strip(black,face,.518,.946,.511,.059,.024,tilt=-.024,n=12)
    running_light(face,[(u,.539-.033*u) for u in steps(.552,.908,6)],.038,.0065)


def gtr(face,hood):
    # The outboard tip continues past the bonnet seam into the front wing.
    insert(face,[(.481,.604,.659),(.563,.6,.75),(.681,.644,.861),
                 (.782,.722,.948),(.876,.764,.982),(.94,.861,.98),(.965,.964,.973)],.016,centre=glass)
    optic(face,.607,.72,.032,.33,.18,.026)
    optic(face,.788,.861,.037,.52,.3,.031)
    bolt = (curve((.519,.633),(.622,.638),(.668,.653),(.75,.712),6)
            +[(.715,.748)]
            +curve((.715,.748),(.839,.79),(.883,.835),(.916,.947),6)[1:])
    if b.spec.get('gt3'):
        # Smooth the re-entrant corner without flattening the outer sweep.
        bolt = curve((.518,.631),(.626,.629),(.675,.659),(.733,.704),9) + [
            (.742,.712),(.728,.739),(.749,.75)] + curve((.749,.75),(.844,.796),(.889,.841),(.918,.946),10)[1:]
    if b.spec.get('gt3'):
        bolt = rounded(bolt,.27)
        strip(b.amber,face,.853,.905,.925,.011,.035,tilt=.052,n=6)
        running_light(face,bolt,.036,.0065)
    else:
        running_light(face,bolt,.035,.0075)
    if b.spec.get('gt3'):
        ribbon(alloy,face,curve((.574,.739),(.637,.796),(.728,.931),(.87,.953),14),.031,.009)
        for i in range(3):
            u = .801+.029*i
            ribbon(nickel,face,[(u,.899+.014*i),(u+.014,.928+.01*i)],.039,.006)
    ribbon(nickel,face,[(.507,.665),(.657,.813),(.786,.926),(.908,.965)],.025,.006)
    if b.spec.get('gt3'):
        # The Nismo's small outer cooling slot sits below a broad painted cheek.
        insert(face,[(.675,.103,.293),(.737,.094,.316),(.932,.138,.448),
                     (.976,.191,.459)],.024,cuts=6)
        ribbon(black,face,[(.345,.579),(.407,.712),(.469,.822)],.043,.022)
        return
    insert(face,[(.591,.099,.201),(.672,.1,.494),(.844,.113,.549),
                 (.903,.148,.548),(.954,.187,.428),(.969,.221,.253)],.022)
    louvres(face,[.208,.382],.674,.905,.033,.023,.016)
    # Short projector fins fan out into the tip of the road lamp.
    for i in range(3):
        u = .821+.028*i
        v = .875+.02*i
        ribbon(led,face,[(u,v),(u+.018,v+.036)],.036,.006)
    running_light(face,[(u,.419+.156*(u-.68)) for u in steps(.698,.89,8)],.041,.012)
    ribbon(alloy,face,[(.354,.487),(.398,.563),(.463,.72),(.532,.857)],.037,.034)
    ribbon(nickel,face,[(.353,.491),(.413,.623),(.461,.729),(.532,.855)],.042,.015)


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
    # Clipped lower edge and swept outer corner. Keep the lens and
    # both branches on the same wing coordinates as the surround.
    surround = [(-.031,.757,.818),(-.024,.651,.901),(-.012,.585,.946),
                (.036,.567,.957),(.139,.573,.96),(.208,.594,.96),
                (.402,.861,.947),(.446,.927,.941)]
    insert(hood,rounded(surround,.25),.014,centre=glass,cuts=8,bevel=(.035,.042))
    optic(hood,.096,.801,.0375,.7,.22,.034,24)
    fork = (.017,.854)
    stem = curve((-.008,.638),(-.004,.701),(.009,.785),fork,12)
    running_light(hood,stem+curve(fork,(.11,.885),(.242,.905),(.346,.923),18)[1:],.026,.009)
    running_light(hood,curve(fork,(.04,.784),(.08,.688),(.169,.635),12),.026,.009)
    ribbon(alloy,hood,curve((.18,.645),(.236,.709),(.288,.793),(.34,.85),8),.019,.004)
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
        z = .04+.577*t
        u = .342+.546*t**.638
        rows.append((z,u,u+.012+.252*sin(pi*t)**1.04))
    insert(hood,rows,.013,centre=glass)
    optic(hood,.326,.799,.043,.613,.327,.039,14)
    running_light(hood,[(z,hi-min(.026,(hi-lo)*.46)) for z,lo,hi in rows[1:-1]],.029,.009)
    # Carve a black crescent below the lamp with the paint sweeping back over it.
    insert(hood,[(.173,.819,.833),(.235,.87,.926),(.307,.903,.986),
                 (.388,.935,.989),(.466,.938,.972),(.562,.917,.925)],.015,cuts=3)
    ribbon(alloy,hood,[(z,lo+.022) for z,lo,hi in rows[3:-3]],.025,.005)
    insert(face,[(.187,.145,.178),(.329,.101,.327),(.472,.084,.537),(.576,.082,.758),
                 (.689,.113,.878),(.771,.163,.917),(.853,.263,.909),(.944,.489,.858),
                 (.971,.659,.743)],.019)
    for v in [.374,.538]:
        ribbon(black,face,[(u,v+.259*(u-.579)) for u in steps(.569,.808,7)],.022,.026)
    ribbon(alloy,face,[(.352+.558*t,.156+.404*t*t) for t in steps(0,1,12)],.037,.012)


def veyron(face,hood):
    insert(face,[(.299,.18,.242),(.382,.143,.477),(.431,.15,.505),
                 (.693,.176,.523),(.842,.202,.52),(.906,.261,.47),(.911,.321,.418)],.024)
    for v in [.245,.312,.379,.446]:
        ribbon(black,face,[(u,v+.067*(u-.4)) for u in steps(.408,.857,9)],.028,.005)
    for u in steps(.435,.823,12):
        ribbon(alloy,face,[(u,.212),(u+.019,.457)],.029,.002)
    # A shared silver reflector surrounds the three projector barrels.
    insert(face,[(.353,.669,.687),(.409,.671,.872),(.484,.675,.946),
                 (.737,.691,.974),(.884,.704,.957),(.923,.722,.91),
                 (.937,.746,.845)],.015,rim=alloy,centre=nickel)
    for u,v,r in [(.48,.808,.039),(.653,.813,.043),(.823,.823,.039)]:
        optic(face,u,v,r,.281,.3,.028,10)
    for u in steps(.437,.879,12):
        v = .709+.072*(u-.43)
        tube(led,face(u,v,.028),face(u,v,.036),.007,8)
    ribbon(nickel,face,curve((.421,.682),(.559,.676),(.85,.686),(.926,.79),13),.031,.006)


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
        ribbon(black,arch,[(u,v) for v in steps(.149,.877-.202*u*u,6)],.035,.014)
    for v in [.256,.388,.522,.655]:
        ribbon(black,arch,[(u,v) for u in steps(-.869,.869,6)],.032,.008)
    strip(chrome,face,-.068,.068,.79,.055,.041,power=2,n=16)
    strip(ruby,face,-.061,.061,.79,.046,.044,power=2,n=16)


def bonnet_badge(c,face):
    # Small enamel inserts on the centre line, projected onto the nose.
    if c.key=='m4' or getattr(c,'model',None)=='z4gt3':
        level = .959 if c.key=='m4' else .925
        def disk(t,r,h):
            return face(.055*r*cos(t),level+.048*r*sin(t),h)
        def arc(a,z,r,d,n):
            return [disk(t,r,d) for t in steps(a,z,n)]
        patch(nickel,[arc(0,2*pi,1,.014,20),arc(0,2*pi,.87,.017,20)])
        patch(black,[arc(0,2*pi,.87,.017,20),arc(0,2*pi,.009,.02,20)])
        for i in range(4):
            a = pi*i/2
            patch(chrome if i%2 else roundel_blue,[arc(a,a+pi/2,r,.022,5) for r in [.005,.637]])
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
    if c.key=='m4' and not b.editions:
        from blender_m4 import road_front
        for s in sides:
            def corner(u,v,h):
                return face(s*u,v,h)
            def hood(z,u,h):
                return c.deck(c.f+z,s*u,h)
            road_front(c,corner,hood,s)
        return
    if c.key=='m4':
        # Outward-pointing bonnet stencils are readable from the front.
        for side in (() if b.spec.get('gt3') else sides):
            def stencil(u,v,h):
                return c.deck(c.f+.126+v,side*.663-u,h)
            patch(dark,[[stencil(u,v,.011) for v in (-w,w)] for u,w in
                  [(-side*.109,.002),(-side*.062,.061),(-side*.059,.037),(side*.098,.037)]])
            lettering('DANGER',.038,b.white,lambda u,v:stencil(u+side*.017,v,.016),1)
        # The grille spine blends into the outer frames below the badge.
        patch(black,[[face(u,v,h) for u,h in [(-w,.016),(-w*.68,.032),
                                              (w*.68,.032),(w,.016)]]
                     for v,w in [(.159,.038),(.204,.036),(.476,.032),
                                 (.76,.033),(.818,.048)]])
        # Small enamel model plate on the outboard pair of grille ribs.
        strip(black,face,-.361,-.208,.734,.034,.049,n=6)
        lettering('M4',.034,nickel,lambda u,v:face(-.314-u,.735+v/.58,.052))
        for i,mat in enumerate((roundel_blue,glass,ruby)):
            x = -.238-.014*i
            ribbon(mat,face,[(x,.714),(x-.014,.756)],.052,.007)
    elif c.key=='amggt':
        panamericana(face)
    elif c.key=='p911' and b.spec.get('gt3'):
        insert(face,[(-.551,.098,.568),(-.411,.068,.658),(0,.058,.681),
                     (.411,.068,.658),(.551,.098,.568)],.021,cuts=8)
        for x in (-.333,.333):
            ribbon(black,face,[(x,.092),(x,.63)],.037,.015)
        ribbon(alloy,face,[(u,.111-.019*u*u) for u in steps(-.921,.921,30)],.042,.008)
    elif c.key=='p911':
        insert(face,[(-.51,.084,.423),(-.463,.081,.466),(0,.084,.468),
                     (.463,.081,.466),(.51,.084,.423)],.017)
        louvres(face,[.155,.251,.347],-.464,.464,.027,.016)
        ribbon(black,face,[(u,.496) for u in steps(-.553,.553,16)],.023,.026)
    elif c.key=='gtr' and b.spec.get('gt3'):
        insert(face,[(-.618,.057,.439),(-.481,.052,.809),(-.363,.05,.851),
                     (.363,.05,.851),(.481,.052,.809),(.618,.057,.439)],.026,cuts=10)
        for y in (.196,.386,.576):
            ribbon(black,face,[(x,y) for x in steps(-.489,.489,18)],.037,.016)
        ribbon(alloy,face,[(-.439,.787),(-.352,.608),(0,.589),(.352,.608),(.439,.787)],.041,.012)
        lettering('GT',.059,chrome,lambda u,v:face(-u,.781+v/.56,.048))
        lettering('R',.083,ruby,lambda u,v:face(-u,.688+v/.56,.048))
    elif c.key=='gtr':
        insert(face,[(-.593,.176,.505),(-.536,.081,.763),(-.466,.074,.847),(-.358,.074,.862),
                     (0,.078,.847),(.358,.074,.862),(.466,.074,.847),(.536,.081,.763),(.593,.176,.505)],.023,cuts=8)
        from blender_sports_rear import lattice
        lattice(face,-.494,.494,.121,.457,.029,26,5)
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
        insert(face,[(-.961,.33,.47),(-.924,.19,.602),(-.741,.126,.629),
                     (-.414,.096,.605),(0,.101,.586),(.414,.096,.605),(.741,.126,.629),
                     (.924,.19,.602),(.961,.33,.47)],.016,cuts=6)
        strip(b.gold,lambda u,v,h:c.deck(c.f+v,u,h),-.028,.028,.116,.045,.009,power=6,n=6)
    elif c.key=='p1':
        strip(black,face,-.651,.651,.232,.154,.016,curve=.327,n=28)
    elif c.key=='aventador':
        insert(face,[(-.438,.143,.193),(-.287,.108,.383),(0,.086,.436),
                     (.287,.108,.383),(.438,.143,.193)],.019)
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
        if c.key=='amggt':
            start,finish = .746,.716
        elif c.key=='m4':
            start,finish = (.622,.628) if b.spec.get('gt3') else (.568,.345)
            if b.spec.get('gaha'):
                start,finish = .747,.757
        elif c.key=='p1':
            start,finish = .395,.486
        # Carry the bonnet shut line over sharp creases without losing segments
        # to the difference between the analytical surface and its triangles.
        travel = c.a-c.f-.085
        join = [(.039,start)]
        if c.key=='m4':
            # Follow the pressed creases from the inner grille shoulders.
            if not b.spec.get('gt3'):
                ribbon(dark,hood,[(z,.106+.184*z) for z in steps(.008,travel,17)],.006,.003)
            join = [(.017,.109),(.029,.162),(.031,.244),(.03,.315),(.023,.371),
                    (.016,.429),(.016,start)]+join
        if c.key=='p911':
            join = [(.024,u) for u in steps(0,start-.043,9)]+[(.029,start-.015),(.044,start)]
        join += [(z,mix(start,finish,ease(z/travel))) for z in steps(.077,travel,24)]
        ribbon(dark,hood,join,.009 if c.key in ('f458','p1') else .006,.003)
