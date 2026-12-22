"""G82 body details in axle coordinates."""
from math import pi, sin, cos
import __main__ as b
from blender_coachwork import pod
from __main__ import (black, dark, alloy, nickel, ruby, white, glass, mix, ease, steps,
                      patch, rings, lettering, box, rail)
from blender_racers import sides
from blender_sports_wheels import roundel_blue

drl = b.material('Amber DRL','ffce00',.06,.18,2.5)
yellow = b.material('Signal yellow','ffbb08',.19,.31)


def road_front(c,face,hood,s):
    from blender_sports_front import insert, optic, ribbon, rounded

    # Keep the central edges vertical. Each opening bows out above a
    # chamfered lower corner with a broad, near-horizontal carbon beam.
    def kidney(u,v,h):
        x,y,z = face(u,v,h)
        return s*.865*u,y,z
    insert(kidney,rounded([(.024,.167,.771),(.037,.089,.844),(.08,.065,.892),
          (.243,.069,.895),(.301,.085,.884),(.385,.268,.87),
          (.444,.432,.676),(.447,.553,.57)],.24),.029,cuts=9,bevel=(.045,.029))
    for level,span in [(.157,.237),(.354,.392),(.587,.408),(.727,.367)]:
        patch(black,[[kidney(u,level+dy,h) for dy,h in
                     [(-.014,.028),(-.006,.042),(.005,.044),(.018,.028)]]
                     for u in steps(.046,span,5)])
    patch(black,[[kidney(u,v,h) for v,h in
                 [(lo,.027),(lo+.012,.046),(hi-.014,.047),(hi,.026)]]
                 for u,lo,hi in [(.036,.367,.511),(.06,.37,.531),(.215,.373,.538),
                                 (.372,.377,.539),(.428,.407,.531)]])
    for path in [[(.252,.159),(.391,.363)],[(.379,.535),(.286,.726),(.341,.875)]]:
        ribbon(black,kidney,path,.042,.008)
    b.tube(alloy,kidney(.37,.433,.046),kidney(.37,.433,.052),.011,10)
    if s<0:
        insert(kidney,[(.086,.219,.263),(.116,.167,.318),(.217,.167,.318),
                       (.245,.206,.267)],.049,centre=black,cuts=3)
        lettering('M4',.022,nickel,lambda u,v:kidney(.254-u,.73+v/.574,.05),2)
        for i,mat in enumerate((roundel_blue,glass,ruby)):
            u = .182+i*.01
            ribbon(mat,kidney,[(u,.712),(u-.01,.748)],.051,.005)
    else:
        # Tow strap on the left of the front view, at the top of the duct.
        p = face(.534,.448,.02)
        b.tube(black,face(.534,.448,0),p,.031,14)
        x,y,z = p
        rings(black,[[(x+dx,y+dy,z+dz+t) for dx,t in
                     [(-.024,0),(.024,0),(.024,.012),(-.024,.012)]]
                     for dy,dz in [(0,0),(-.034,-.036),(-.126,-.056)]])
        box(ruby,(x,y-.11,z-.054),(.038,.012,.006),.002)

    # Outward rising air curtain and two diagonal strakes, with a folded
    # painted cheek separating the lower duct from the canards.
    insert(face,[(.325,.068,.117),(.401,.074,.332),(.544,.08,.369),
                 (.726,.098,.443),(.825,.168,.298),(.849,.206,.235)],.031,cuts=6)
    for u in (.49,.637):
        ribbon(black,face,[(u,.112),(u+.053,.234),(u+.103,.362)],.046,.009)
    # Return the tip into the lower corner of the bumper.
    patch(b.paint,[[face(u,v,d) for u,v,d in row] for row in [
        [(.667,.585,-.025),(.756,.597,-.015),(.937,.595,-.024)],
        [(.721,.433,.025),(.794,.443,.035),(.915,.46,-.008)],
        [(.795,.299,.03),(.842,.246,.033),(.889,.334,-.012)],
        [(.835,.214,.037),(.845,.21,.032),(.854,.229,-.008)]]])
    insert(face,[(.914,.264,.384),(.955,.223,.53),(.993,.324,.614)],.026,cuts=4)
    patch(black,[[face(u,v,d) for v,d in [(lo,.002),(lo,.052),(hi,.062),(hi,.018)]]
                 for u,lo,hi in [(.362,.033,.049),(.61,.047,.081),(.806,.138,.199),
                                 (.963,.245,.334),(1,.292,.384)]])
    patch(black,[[face(u,v,h) for v,h in [(.011,.018),(.011,.071),(top,.067),(top,.011)]]
                 for u,top in [(0,.036),(.305,.038),(.381,.009),(.691,.052),(.908,.126),(1,.171)]])

    # The slim painted bridge separates the grilles from the splitter.
    patch(b.paint,[[face(u,v,h) for v,h in
                   [(lo,.024),(lo,.068),(hi,.053),(hi,.019)]]
                   for u,lo,hi in [(0,.018,.061),(.198,.018,.061),(.322,.021,.068),
                                   (.494,.034,.079),(.65,.057,.103),(.777,.119,.153),
                                   (.845,.174,.202)]])
    # Both yellow guides wrap below the projectors. Their outer stems
    # turn up into the eyebrow where the lamp meets the bonnet seam.
    insert(face,rounded([(.472,.754,.794),(.522,.691,.833),(.599,.673,.862),
                 (.76,.71,.938),(.887,.777,.996),(.941,.821,.993),(.979,.906,.974)]),
           .016,centre=glass,cuts=5,bevel=(.033,.044))
    for u,v in [(.58,.784),(.758,.815)]:
        optic(face,u,v,.031,.37,.23,.024)
    for path in [[(.516,.757),(.555,.715),(.674,.737),(.692,.856),(.674,.877)],
                 [(.705,.787),(.746,.751),(.881,.806),(.908,.933),(.884,.964)]]:
        line = rounded(path,.34)
        ribbon(black,face,line,.028,.018)
        rail(drl,[face(u,v,.039) for u,v in line],.009,6,normal=(0,0,1))
    ribbon(black,face,[(.477,.797),(.604,.87),(.755,.944),(.886,.999),(.966,.988)],.025,.009)
    seam = [(0,.996),(.06,.996),(.087,1),(.314,1),(.411,.986),(.831,.981)]
    line = [(mix(u,x,t),mix(v,y,t)) for (u,v),(x,y) in zip(seam,seam[1:])
            for t in steps(0,1,5)[:-1]]
    ribbon(dark,face,line,.006,.003)
    ribbon(dark,hood,[(z,.902-.069*ease(z/1.17)) for z in steps(.005,c.a-c.f-.02,30)],.006,.003)


def mirror_cap(s,x,y,z):
    # Hollow M-style double stalk and a tapered shell with a recessed lens.
    def at(u,v,w):
        return s*(x+u),y+v,z+w
    sections = [(-.116,-.032,.034,.036),(-.08,-.049,.054,.067),
                (.057,-.044,.058,.076),(.103,-.034,.044,.061),(.119,-.021,.025,.032)]
    rows = []
    for u,lo,hi,w in sections:
        rows.append([at(u,mix(lo,hi,v),w*t) for v,t in
                     [(0,.67),(.07,-.54),(.37,-1),(.79,-.87),(1,-.19),
                      (.95,.68),(.85,.92),(.14,.92)]])
    rings(black,rows)
    patch(nickel,[[at(u,mix(lo,hi,v),w*.92+.0015) for v in (.19,.82)]
                  for u,lo,hi,w in sections[1:-1]])
    patch(alloy,[[(a,h,w-.002) for a,h,w in row[2:4]] for row in rows[1:-1]])
    for route in [[(-.195,-.104,-.058),(-.147,-.064,-.04),(-.077,-.026,-.013)],
                  [(-.194,.026,-.044),(-.123,.038,-.021),(-.069,.033,-.009)]]:
        rings(black,[[at(u,v+dv,w+dw) for dv,dw in
                      [(-.012,-.022),(.008,-.021),(.015,.009),(-.007,.021)]] for u,v,w in route])


def flank(c,s):
    from blender_sports_front import curve

    def side(z,y,h=.005):
        return c.side(s,z,y,h)

    # The shut line rolls into the sill and back up to the slanted B-pillar.
    shut = curve((-.674,c.fender(-.674)),(-.813,.789),(-.775,.521),(-.749,.259),15)
    shut += [(-.738,.242),(-.709,.238),(.386,.242),(.454,.264)]
    shut += curve((.454,.264),(.538,.337),(.758,.72),(.562,c.fender(.562)),21)[1:]
    rail(dark,[side(z,y) for z,y in shut],.0036,5)
    pod(dark,side(.406,.795),(.013,.041,.113))
    pod(b.paint,side(.406,.803,.019),(.025,.021,.105))
    if s==1:
        # Rounded fuel flap over the right rear wheel.
        outline = []
        for i in range(4):
            for a in steps(i*pi/2,(i+1)*pi/2,5):
                outline.append(side(1.548+(.087 if i in (0,3) else -.087)+.032*cos(a),
                                    .894+(.034 if i<2 else -.034)+.032*sin(a)))
        rail(dark,outline+[outline[0]],.003,4)

    def post(z,t):
        y = mix(*c.window_band(z),t)
        return s*(c.glass_width(z,y)+.005),y,z
    patch(black,[[post(.563+.083*t+dz,t) for dz in (-.014,.014)] for t in steps(0,1,8)])
    patch(alloy,[[post(.55+.083*t+dz,t) for dz in (-.002,.002)] for t in steps(0,1,8)])

    # Three backswept blades inside a triangular fender vent. Fit the
    # lower tip to the top of the wheel cut, clear of the rolled bead.
    def vent(u,v,h):
        z = mix(-.943-.114*v,-1.203-.052*v,u)
        y = mix(.786-.024*u,.649+.062*u,v)
        return side(z,y,h)
    patch(dark,[[vent(u,v,.008) for v in steps(0,1,5)] for u in steps(0,1,12)])
    for i in range(3):
        patch(black,[[vent((i+u)/3,v,h) for u,h in
                    [(.04,.01),(.19,.029),(.79,.018),(.94,.01)]] for v in (.07,.85,.95)])
        patch(alloy,[[vent((i+u)/3,v,.03) for u in (.16,.21)] for v in (.08,.83)])
    edge = curve((-.777,.748),(-.922,.765),(-.963,.679),(-1.003,.636),9)
    edge += [(-1.007,.612),(-.904,.318),(-.883,.287)]
    rail(black,[side(z,y,.009) for z,y in edge],.009,6)

    # Body-coloured lower fold above a continuous black carbon extension.
    span = b.base-c.arch-.008
    rows = []
    for z in steps(-span,span,27):
        kick = ease((z-.376)/.575)
        top = .222+.108*kick
        lip = .961+.022*(z/span)**4
        rows.append([side(z,top+.021,-.02),side(z,top,.019),
                     (s*(lip-.003),.188+.075*kick,z),(s*lip,.157+.016*kick,z),
                     (s*(lip-.003),.116,z),(s*.837,.119,z)])
    rings(black,rows)
    patch(b.paint,[[side(z,y,h) for y,h in [(top+.074,-.008),(top+.031,.014),(top,.009)]]
                   for z in steps(-span,span,27) for top in [.222+.108*ease((z-.376)/.575)]])
    # Two short dive planes return around the front bumper.
    patch(black,[[side(z,y,h) for y,h in [(.211,-.016),(.164,.048),(.124,.049),(.124,-.08)]]
                 for z in steps(c.f,-b.base-c.arch-.015,12)])
    for level in (.249,.362):
        patch(black,[[side(z,level+dy+.082*t,h) for dy,h in
                     [(.045,-.014),(.034,.028),(.011,.038),(-.025,-.013)]]
                     for t in steps(0,1,8) for z in [mix(c.f,-1.904,t)]])


def fence(s,sections):
    # Fold a thin blade around the wheel opening. The bright return is
    # a separate face of the fold, not a second plate on top of the skin.
    rows = []
    for y,x,root,edge in sections:
        d = 1 if edge>root else -1
        rows.append([(s*u,y,z) for u,z in
                     [(x-.064,root),(x-.015,root),(x,root+d*.016),
                      (x,edge-d*.013),(x-.012,edge),(x-.064,edge)]])
    for i in range(6):
        patch(alloy if i==1 else black,[[row[i],row[(i+1)%6]] for row in rows])
    for row in [rows[0],rows[-1]]:
        b.piece(black,row,[tuple(range(6))])


def track_trim(c,s):
    # Retain the taller rocker extensions on the competition bodies.
    def flank(z,y,dx):
        return c.side(s,z,y,dx)

    # A small canard on each cheek meets the outer edge of the splitter.
    start = -b.base-c.arch-.016
    patch(black,[[flank(z,y,dx) for y,dx in [(.191,.002),(.157,.042),(.135,.043),(.134,-.056)]]
                 for z in steps(c.f,start,8)])
    blade = [[c.bumper(-1,s*u,v,.031) for v in (.401,.436)] for u in (.968,1)]
    blade += [[flank(z,y,.012) for y in (low,high)] for z,low,high in
              [(c.f,.37,.39),(-2.128,.4,.436),(-2.015,.446,.479),
               (-1.923,.488,.507),(-1.842,.525,.528)]]
    patch(black,blade)
    length = b.base-c.arch-.012
    # Close the undercut beneath the door, exposing a narrow polished edge.
    rows = []
    for z in steps(-length,length,14):
        x = .997+.029*(z/length)**4
        rows.append([(s*u,y,z) for u,y in [(.85,.227),(.969,.168),(x,.15),
                     (x-.003,.119),(.849,.117)]])
    rings(black,rows)
    patch(glass,[[(x,y+.002,z) for x,y,z in row[1:3]] for row in rows])
    # A dark outlet follows the trailing arc of the front wheel, behind
    # the leading deflector. Keep it just clear of the painted arch bead.
    patch(dark,[[flank(z,h,.009) for z in (root,edge)]
                for h,root,edge in [(.402,-1.03,-.846),(.481,-1.05,-.876),
                                    (.557,-1.082,-.909),(.597,-1.112,-.957),
                                    (.605,-1.116,-1.023)]])
    fence(s,[(.119,1.031,-length,-.70),(.151,1.034,-length,-.718),
             (.489,1.023,-length,-.865),(.537,1.011,-length,-.898),
             (.544,1.006,-length,-.928)])
    fence(s,[(.119,1.031,length,.808),(.156,1.034,length,.821),
             (.315,1.022,length,.887),(.352,1.015,length,.919)])

    # Narrow rearward-raked divider, following the curvature of the glass.
    post = c.side_window[2]+.025
    def divider(z,t):
        y = mix(*c.window_band(z),t)
        return s*(c.glass_width(z,y)+.003),y,z
    patch(black,[[divider(post+.094*t+dx,t) for dx in (-.012,.012)]
                 for t in steps(0,1,5)])

def aerial():
    # Low shark-fin aerial at the trailing edge of the roof.
    rings(black,[[(x,y,z) for x,y in [(-w,h),(-w*.42,top),(w*.42,top),(w,h)]]
                 for z,w,h,top in [(.684,.019,1.29,1.344),(.862,.031,1.278,1.391),
                                   (.93,.012,1.256,1.381)]])


def rear_skirt(c,s):
    # Roll the outer skirt into a vertical carbon fence behind the wheel.
    a = b.base+c.arch+.018
    if not b.editions:
        # Continue the side blade rearwards, rising into the diffuser corner.
        rows = []
        for t in steps(0,1,19):
            z = mix(a,c.z,t)
            h = .141+.112*t**2
            rows.append([c.side(s,z,h+dy,dx) for dy,dx in
                         [(.119*(1-t)**4+.092,.008),(.052,.042),(.008,.048),
                          (-.015,.041),(-.015,-.083)]])
        rings(black,rows)
        return
    if c.model=='m4clubsport':
        return club_diffuser(c,s,a)
    # A rolled fender shelf shades the vent above the rear deflector.
    pocket = []
    for t in steps(0,1,9):
        z = mix(a,2.18,t)
        top = .555+.08*t
        pocket.append([c.side(s,z,mix(.209+.294*t*t,top,v),.012)
                       for v in (0,.32,.64,.86,1)])
    patch(dark,pocket)
    patch(b.paint,[[row[-1],c.side(s,mix(a,2.18,t),.572+.08*t,.045*(1-t*t)),
                    c.side(s,mix(a,2.18,t),.612+.081*t,-.007)]
                   for row,t in zip(pocket,steps(0,1,9))])
    rows = []
    for t in steps(0,1,9):
        z = mix(a,c.z,t)
        x,y,w = c.side(s,z,.182)
        lip = 1.031-.237*t**3
        rows.append([(x-s*.04,y+.082,w),(x+s*.018,y+.027,w+.023),
                     (s*lip,.154+.019*t*t,w+.053),(s*lip,.119+.017*t*t,w+.058),(x-s*.103,.128,w)])
    rings(black,rows)
    patch(alloy,[[(x+s*.002,h,w),(x+s*.002,h-.006,w+.001)]
                 for x,h,w in (row[2] for row in rows)])
    fence(s,[(.122,1.035,a,2.111),(.15,1.039,a,2.095),
             (.396,1.022,a,2.023),(.511,1.019,a,1.974),(.548,1.014,a,1.936)])


def tail_details(c,end):
    # Short, light-coloured plate set into the deck, clear of the diffuser.
    y = mix(c.sill,c.tail,.61)
    plate = c.z-.106
    box(black,(0,y,plate-.026),(.363,.178,.042),.005)
    box(white,(0,y,plate),(.35,.165,.011),.004)
    lettering('301',.045,black,lambda u,v:(u,y+.047+v,plate+.007),2)
    lettering('LYNNE',.093,dark,lambda u,v:(u*.88,y-.026+v,plate+.007),1)
    lettering('M4 CS',.054,dark,lambda u,v:end(.418+u+.29*v,.917+v,.017),2,.002)
    for i,mat in enumerate((roundel_blue,glass,ruby)):
        u = .284+i*.014
        patch(mat,[[end(u+dx+.019*t,.898+.037*t,.019) for dx in (0,.014)] for t in (0,1)])
    for dx in (-.131,.131):
        b.tube(alloy,(dx,y+.055,plate+.005),(dx,y+.055,plate+.009),.006,7)
    # Chamfered carbon tunnels with a narrow return around the paired tips.
    for s in sides:
        def arch(k,dz):
            return [(s*(.397+k*x),.229+k*h,c.z-.064+dz-.097*x)
                    for x,h in [(-.17,-.113),(-.16,.048),(-.127,.092),(-.094,.107),
                                (.097,.107),(.154,.073),(.177,.036),(.194,-.098)]]
        patch(black,[arch(1.16,-.118),arch(1.11,.023),arch(1.065,.036),
                     arch(.929,.034),arch(.9,.009),arch(.89,-.093)])
        patch(alloy,[arch(1.074,.035),arch(1.048,.037)])


def club_profile(c):
    # 386 pixels between the hubs in the 683 x 292 side elevation.
    # The rear bumper stops short of the wing. Keep the lamp datum fixed.
    c.z = 2.365
    c.arch = b.r+.022
    c.nose,c.belt,c.slope,c.flare = .752,.959,.021,.084
    c.a,c.c = -.79,1.934
    c.roof = [(c.a,.998,.484),(-.278,1.239,.435),(.094,1.337,.1),
              (.47,1.355,0),(.977,1.312,-.173),(1.47,1.161,-.351),(c.c,.992,-.25)]
    c.shoulder = [(c.f,.747,.376),(-1.823,.872,.194),(-1.428,.93,.108),
                  (-.79,.957,.026),(.5,.99054,.026),(1.428,1.018,0),(c.z,.948,-.04)]
    c.side_window = (-.478,1.406,.595)
    c.single_pane = False
    c.post_rake = .042
    c.lower_seal,c.upper_seal = .014,.09
    c.quarter_window = (.032,.34,.115)


def club_flank(c,s):
    from blender_coachwork import strip
    from blender_sports_front import curve

    def side(z,y,h):
        return c.side(s,z,y,h)

    shut = curve((-.608,.938),(-.722,.834),(-.653,.532),(-.644,.248),15)
    shut += [(.461,.256),(.494,.27)]
    shut += curve((.494,.27),(.692,.556),(.716,.793),(.641,.964),16)[1:]
    rail(dark,[side(z,y,.006) for z,y in shut],.0029,5)
    pod(black,side(.461,.827,.008),(.016,.042,.105),14)
    pod(b.paint,side(.461,.835,.019),(.024,.021,.098),14)

    # Follow the rolled wheel cut so the dark return cannot poke through
    # the painted arch or bridge the opening when viewed from the nose.
    patch(dark,[[side(z,mix(lo,hi,t),.023) for t in steps(0,1,12)]
                for z,lo,hi in [(-1.442,.796,.799),(-1.336,.782,.799),
                                (-1.248,.755,.798),(-1.17,.708,.797),
                                (-1.108,.647,.797),(-1.064,.568,.797),
                                (-1.029,.477,.795),(-1.012,.367,.793),
                                (-.986,.355,.791),(-.951,.356,.783)]])
    # The extractor is a tapered slot behind a painted wheel-arch extension.
    for rows,mat in [
        ([(-1.066,.813,.015),(-1.017,.804,.041),(-.83,.791,.059),(-.795,.767,.062)],b.paint),
        ([(-1.015,.796,.02),(-.89,.783,.031),(-.805,.762,.038),(-.749,.808,.012)],dark)]:
        patch(mat,[[side(z+v*shift,mix(y,.34,v),h+.016*sin(pi*v))
                    for v in steps(0,1,12)] for (z,y,h),shift in zip(rows,(.074,.068,.088,.08))])
    # The rear duct tapers into the rising side skirt.
    patch(dark,[[side(z,y,.009) for z in (lo,hi)] for y,lo,hi in [
        (.414,.751,.772),(.466,.765,.823),(.691,.807,.906),(.735,.821,.884)]])
    patch(black,[[side(z+dz,y,h) for dz,h in [(-.035,-.006),(-.008,.025),(.008,.016)]]
                 for y,z in [(.416,.751),(.461,.777),(.694,.813),(.742,.821)]])
    # One continuous, flat outside wall for the sill lettering.
    length = b.base-c.arch-.006
    rows = []
    for z in steps(-length,length,40):
        top = .244+.126*ease((z-.255)/.755)
        rows.append([side(z,top+.01,-.018),(s*.986,top,z),(s*1.011,top-.013,z),
                     (s*1.011,.098,z),(s*1.027,.09,z),(s*1.027,.077,z),(s*.81,.077,z)])
    rings(black,rows)
    patch(b.paint,[[(s*1.014,h,z) for h in (.111,.204)] for z in steps(-.624,.925,16)])
    # Recessed service latch and the jack point in front of the rear tyre.
    strip(dark,lambda z,y,d:(s*(1.012+d),y,z),.872,.98,.255,.024,.002)
    b.tube(alloy,(s*1.009,.244,.618),(s*1.017,.244,.618),.027,12)
    b.tube(dark,(s*1.015,.244,.618),(s*1.02,.244,.618),.016,8)
    # A formed alloy heat shield wraps the lateral exhaust outlet.
    cy,cz = b.spec['exhaustY'],b.spec['sideExhaust']['z']
    for r,x,mat in [(1,1.034,alloy),(.86,1.039,nickel)]:
        patch(mat,[[(s*(x-.019*j),cy+(.107*r+.012*j)*sin(t),cz+(.092*r+.011*j)*cos(t))
                   for t in steps(0,2*pi,28)] for j in (0,1)])
    # Fold this fairing around the bumper as far as the splitter.
    patch(b.paint,[[(s*u,h,z) for u,h in ((x-.105,.327),(x,.292),(x,.142),
                   (x-.012,.117),(x-.092,.117))] for x,z in
                   [(.584,-2.171),(.782,-2.125),(.907,-2.039),(.992,-1.952),(1.004,-1.848)]])
    patch(black,[[side(z,.17,-.023),side(z,.129,.067),side(z,.095,.071),side(z,.093,-.072)]
                 for z in steps(c.f,-b.base-c.arch-.01,15)])
    rings(black,[[(s*x*span,h,z) for x,h in ((.17,.091),(.624,.091),(.654,.115),(.55,.148),(.16,.157))]
                 for z,span in [(-2.26,.352),(-2.16,.94),(-2.037,1.306)]])
    strip(black,lambda z,h,d:side(z+.6*(h-.667),h,d),-1.839,-1.792,.665,.068,.016)
    # Turn the leading edge of the bonnet down onto the grille.
    patch(b.paint,[[c.bumper(-1,s*u,v,h) for v,h in [
        (.843,.005),(.888,.039),(.936,.029),(.984,.006)]]
        for u in steps(.23,.53,12)])
    # Bridge the bumper corner to the headlamp with a painted wedge.
    patch(b.paint,[[c.bumper(-1,s*u,v,h) for v,h in
                   [(lo,.012),(lo+.046,.03),(hi-.018,.026),(hi,.002)]]
                   for u,lo,hi in [(.462,.786,.86),(.617,.855,.938),(.78,.91,.981),(.927,.94,.969)]])
    # The black return on the forward arch ends at the bonnet outlet.
    patch(black,[[side(z,y,.011) for y in (lo,hi)]
                 for z,lo,hi in [(-1.846,.841,.845),(-1.669,.858,.901),
                                 (-1.406,.873,.923),(-1.278,.878,.909),(-1.241,.877,.881)]])
    # Air inlet in the polycarbonate rear quarter light.
    def port(r,h):
        ring=[]
        for t in steps(0,2*pi,24):
            z,y=1.095+r*cos(t),1.113+r*sin(t)
            ring.append((s*(c.glass_width(z,y)+h),y,z))
        return ring
    patch(black,[port(.064,.003),port(.059,.015),port(.05,.016)])
    patch(glass,[port(.05,.016),port(.002,.005)])


def club_diffuser(c,s,a):
    # Square carbon tunnel behind the rear tyre with an angled sticker panel.
    rings(black,[[(s*x,y,z) for x,y in [(.764,.124),(1.008,.112),(1.012,.296+.104*t),
                 (.994,.365+.112*t),(.868,.381+.119*t),(.777,.297)]]
                 for t in steps(0,1,14) for z in [mix(a,2.343,t)]])
    patch(b.paint,[[(s*1.016,.308+.077*t+h,z) for h in (0,.071)]
                   for t in steps(0,1,8) for z in [mix(1.871,2.187,t)]])
    patch(black,[[c.side(s,z-.234*(y-.62),y,.013) for z in (1.891,1.941)]
                 for y in steps(.542,.677,5)])


def club_wing(c):
    from blender_gt3 import wing_section, wing_hardware, decal
    from blender_sports_aero import upright
    span,level,start,chord = .993,1.363,1.902,.57
    wing_section(span,level,start,chord)
    for s in sides:
        # Open space beneath the blade, with two swept feet at each side.
        foot = 1.956
        wing_hardware(c,s,span,level,start,chord,False,.531,foot)
        upright(s*.531,[(1.175,1.918),(1.422,1.895),(1.424,2.087),
                        (1.382,2.085),(1.355,1.957)],.027)
        for offset in (-.081,.046):
            z = foot+offset
            base = c.deck(z,s*.531/c.width(z,1))[1]-.016
            upright(s*.531,[(base,z-.054),(base,z+.05),(level+.014,z+.236),
                            (level+.017,z+.158)],.028)
        upright(s*span,[(1.204,2.121),(1.417,2.121),(1.436,b.tail),
                        (1.261,b.tail),(1.21,2.449)],.018)
        decal(lambda u,v:(s*(span+.012),1.396-.152*v,2.326-s*.357*(u-.5)),
              (1244,1490),3,(1542,1607))


def club_cage(c):
    for s in sides:
        b.tube(black,(s*.574,.49,.506),(s*.552,1.25,.68),.026)
        b.tube(alloy,(s*.552,1.25,.68),(s*.619,.868,1.572),.022)
        b.tube(alloy,(s*.552,1.25,.68),(-s*.51,.66,1.187),.02)
    b.tube(black,(-.552,1.25,.68),(.552,1.25,.68),.026)
    for z,r,h in [(.618,.03,.042),(.862,.013,.024)]:
        base = c.screen(z,0)[1]
        b.tube(black,(0,base-.012,z),(0,base+h,z),r,12)
    b.tube(black,(0,c.screen(.862,0)[1],.862),(0,1.65,.912),.003,6)
    # Thin black windscreen surround following the two A-pillars.
    for s in sides:
        rail(black,[c.screen(z,s*.914,.005) for z in steps(c.a,c.roof[2][0],22)],.012,6)
    # Raised GPS fairing on the back edge of the carbon roof.
    pod(black,c.screen(1.02,0,.005),(.071,.024,.115))


def club_wheel(w,rim,finish):
    # Ten split spokes with a recessed centre lock. All markings rotate
    # with the hub, leaving only the gold caliper on the steering knuckle.
    for i in range(10):
        a = i*pi/5
        for s in sides:
            rings(finish,[[(w*x,r*cos(t),r*sin(t))
                           for dx,x in [(-1,.683),(-.71,front),(.71,front),(1,.683)]
                           for t in [a+s*fork+dx*width]]
                          for r,fork,width,front in [(.049,0,.155,.807),(.139,.034,.063,.932),
                                                    (.202,.126,.039,.967),(rim-.006,.187,.029,.919)]])
    # Rolled rim lip and centre fasteners.
    b.lathe(alloy,[(.979*w,.25),(.993*w,.254),(.991*w,.258),(.968*w,.254)],56)
    for i in range(5):
        a = i*2*pi/5
        y,z = .052*cos(a),.052*sin(a)
        b.tube(nickel,(.943*w,y,z),(.986*w,y,z),.007,6)
    for i in range(4):
        patch(b.white if i%2 else roundel_blue,[[(w+.002,r*cos(a),r*sin(a))
            for a in steps(i*pi/2,(i+1)*pi/2,5)] for r in (.001,.023)])
    for angle in (0,pi):
        def band(u,v,d=.002):
            a = angle-u
            return w+d,(.322+v)*cos(a),(.322+v)*sin(a)
        patch(roundel_blue,[[band(u,v,0.001) for v in (-.022,.022)] for u in steps(-.706,.706,30)])
        lettering('MICHELIN',.036,b.white,lambda u,v:band((u+v*.19)*4.65,v,.003),2,.001)
        for s in sides:
            patch(yellow,[[band(s*u+.6*v,v) for v in (-.019,.019)] for u in (.645,.707)])
