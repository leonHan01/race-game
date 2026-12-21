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
