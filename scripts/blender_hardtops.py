"""Hardtop 4x4 coachwork. All heights are relative to the wheel centres."""
import __main__ as b
import blender_4x4_lights as lights
import blender_4x4_panels as panels
from __main__ import (box, tube, rings, rail, belt, steps, mix, lettering,
                      black, dark, silver, nickel, white, red, led, lamp, amber,
                      alloy, glass, ruby, window, skirt)
from math import pi, cos, sin

# Shoulder half-width, belt line, roof, lower and upper windscreen, door posts.
models = {
    'wrangler': (.855, .892, 1.382, -.838, -.525, (.244, 1.136)),
    'bronco':   (.928, .865, 1.396, -.814, -.523, (.566,)),
    'jimny':    (.761, .768, 1.306, -.661, -.482, (.448,)),
}
sides = (-1, 1)
shoulder_depth = dict(g63=.006,defender=.021,landcruiser=.026,bronco=.013,jimny=.007,wrangler=.004)


def fenders(w, h, shape, flare_material):
    # The liner and the lip share one return. Each section runs from the
    # tyre opening out to the edge of the flare and back up to the shoulder.
    panels.crossmembers()
    cut = b.r + (.058 if b.key=='jimny' else .074)
    crown = b.r + b.spec['bump'] + .02
    edge = b.track + b.tw + (.019 if b.key in ('bronco','wrangler') else .006)
    sill = b.base - cut
    # A single skin spans both arches, so the sill cannot separate from
    # the quarter panels. The narrow centre tunnel clears the steered tyres.
    box(black,(0,h/2,(b.tail-b.nose)/2),(.908,h-.126,b.nose+b.tail-.054),.024)
    box(b.paint,(0,h-.049,(b.tail-b.nose)/2),(.923,.098,b.nose+b.tail-.063),.012)
    if shape == "heritage":
        arch = [(-1,.09),(-.984,.343),(-.863,crown-.114),(-.787,crown-.049),
                (-.66,crown-.01),(-.567,crown),(.567,crown),(.66,crown-.01),
                (.787,crown-.049),(.863,crown-.114),(.984,.343),(1,.09)]
    elif shape == "square":
        arch = [(-1,.09),(-.97,.32),(-.78,crown-.046),(-.66,crown),
                (.66,crown),(.78,crown-.046),(.97,.32),(1,.09)]
    elif shape == "angular":
        arch = [(-1,.09),(-.98,.27),(-.81,crown-.14),(-.66,crown-.035),
                (-.54,crown),(.54,crown),(.66,crown-.035),(.81,crown-.14),(.98,.27),(1,.09)]
    elif shape == "rounded square":
        arch = [(-1,.09)] + [(sin(a),crown-.447*(1-cos(a)**.59))
                             for a in steps(-1.54,1.54,24)] + [(1,.09)]
    else:
        arch = [(-1,.09)]+[(sin(a),crown-.489*(1-cos(a)))
                           for a in steps(-1.51,1.51,28)]+[(1,.09)]
    front_run=b.nose-b.base-cut
    rear_run=b.tail-b.base-cut
    profile = [(-b.nose,.154,.074),(-b.nose+front_run*.45,.105,.006)]
    profile += [(-b.base+cut*u,y,0) for u,y in arch]
    profile += [(z,.09,0) for z in steps(-sill,sill,10)[1:-1]]
    profile += [(b.base+cut*u,y,0) for u,y in arch]
    profile += [(b.tail-rear_run*.45,.105,.006),(b.tail,.154,.065)]
    jeep = b.key=='wrangler'
    bulge = shoulder_depth[b.key]
    for s in sides:
        # Stamp the shoulder crease into the skin, blending it into both wheel
        # openings. The Wrangler has a narrow engine box inside its separate wings.
        skin=[]
        for z,y,inset in profile:
            w0=w-inset
            if jeep:
                w0-=.168*b.ease((-.915-z)/.39)
            shoulder=bulge*b.ease((h-y-.081)/.225)
            section=[(.425,y)]
            section.extend(reversed(panels.side_section(w0,h,shoulder,z,y)))
            section.append((.425,h-.001))
            skin.append([(s*x,dy,z) for x,dy in section])
        rings(b.paint,skin)
        # Tucked rock rails on the two US hardtops. The wagon steps have
        # a broad tread, and the short Suzuki carries a narrow moulded sill.
        if b.key in ('bronco','wrangler'):
            span = sill-.081
            tube(skirt,(s*(w+.048),.103,-span),(s*(w+.048),.103,span),.042,12)
            box(black,(s*w,.127,0),(.113,.045,2*span+.047),.009)
            for z in (-span*.81,0,span*.81):
                box(alloy,(s*(w-.024),.096,z),(.133,.046,.065),.008)
        else:
            width = .109 if b.key=='jimny' else .183
            box(skirt,(s*w,.102,0),(width,.088,2*sill-.014),.021)
            for z in steps(-sill+.1,sill-.1,13):
                box(alloy,(s*(w+width*.24),.146,z),(width*.414,.007,.014))
        # Full-width sill returns on the wagons. The short US steps attach
        # to the tubular rails and leave room for the front wheels to turn.
        if b.key in ('wrangler','bronco'):
            end = .219 if jeep else .367
            start = -.623 if jeep else -.475
            for lo,hi in [(start,end)]+([(.319,.812)] if jeep else []):
                rings(skirt,[[(s*(w+x),y,z) for x,y in
                              [(.036,.115),(reach,.099),(reach,.074),(.036,.078)]]
                       for z,reach in [(lo,.073),(lo+.085,.161),(hi-.085,.161),(hi,.073)]])
                for z in steps(lo+.097,hi-.097,6):
                    tube(alloy,(s*(w+.081),.112,z),(s*(w+.15),.102,z),.006,6)
        elif b.key!='g63':
            x = w+width*.5
            cap = silver if b.key=='landcruiser' else alloy
            rail(cap,[(s*(x-.04),.088,-sill),(s*x,.091,-sill+.05),
                      (s*x,.091,sill-.05),(s*(x-.04),.088,sill)],.011)
            for z in (-sill*.76,0,sill*.76):
                box(black,(s*(w-.064),.05,z),(.226,.051,.069),.009)
        for end in sides:
            center = end*b.base
            flares, liner = [], []
            # The front Jeep flare ends in a level shelf with its own DRL.
            wing = jeep and end<0
            edge_path = [(-1.036,crown),(-.695,crown)] + arch[4:] if wing else arch
            for u,y in edge_path:
                z = center + cut*u
                def p(x, dy, dz=0):
                    return (s*x, y+dy, z+dz*u)
                # Offset outwards at the toes and vertically at the crown.
                lip = .061 if b.key in ('g63','landcruiser','jimny') else .084
                rise = lip*(1-.78*abs(u)**4)
                if wing and u<0:
                    rise=.081
                # A rolled, softly blended arch on the Cruiser and Defender.
                # Keep exposed overfenders on the short hardtops.
                if b.key in ('landcruiser','defender'):
                    flares.append([p(w-.054,0),p(edge-.026,0),p(edge-.009,.007,.004),
                        p(edge,.021,.018),p(edge-.003,rise*.74,.039),
                        p(edge-.012,rise,.058),p(w+.021,rise+.024,.073),
                        p(w-.003,rise+.044,.089),p(w-.045,rise+.047,.1)])
                else:
                    flares.append([p(.632 if wing else w-.052,0),p(edge-.023,0),p(edge,.017,.009),
                                   p(edge-.003,rise,.061),p(edge-.033,rise+.011,.074),
                                   p(.637 if wing else w-.023,rise+.018,.084)])
                liner.append([p(.44,-.007),p(edge-.022,-.007),p(edge-.022,.007),p(.44,.007)])
            rings(flare_material,flares)
            rings(dark,liner)
            # Follow the exact flare profile around the corners. The
            # sealing lip ends at the Wrangler's horizontal indicator.
            lip = nickel if b.key=='g63' else black if b.key=='landcruiser' else skirt
            rail(lip,[row[2] for row in flares],.006 if b.key=='g63' else .009)
            if b.key in ('bronco','jimny'):
                for row in flares[1:-1]:
                    x,y,z = row[2]
                    tube(alloy,(x-s*.007,y+.012,z),(x+s*.005,y+.012,z),.008,6)
            if b.key in ('defender','landcruiser'):
                # Narrow transition from the painted arch into the rubber liner.
                rail(black if b.key=='defender' else alloy,[row[1] for row in flares],.008)
            if b.key in ('jimny','bronco'):
                depth=center+end*(cut+.002)
                box(dark,(s*(w-.182),.347,depth),(.377,.393,.01),.003)
            if b.key=='wrangler':
                for u,y in edge_path[2:-2]:
                    tube(alloy,(s*(edge-.01),y+.039,center+u*(cut+.023)),
                         (s*(edge+.003),y+.039,center+u*(cut+.023)),.009,6)
        if b.key=='wrangler':
            # The little rectangular running lights ride on the flat front wings.
            z=-b.base-cut*1.036-.056
            box(black,(s*.848,crown+.041,z),(.397,.084,.091),.014)
            box(led,(s*.834,crown+.057,z-.048),(.273,.016,.012),.004)
            box(amber,(s*1.006,crown+.047,z-.048),(.053,.052,.014),.005)
            box(skirt,(s*.69,.53,-1.058),(.095,.326,.092),.016)
        # Short rubber aprons behind the rear wheel. The lower edge kicks
        # back, leaving the tyre swept volume and exhaust exits clear.
        if b.key in ('jimny','defender','landcruiser'):
            rings(skirt,[[(s*x,y,z+dz) for x,dz in
                           [(edge-.293,0),(edge-.024,0),(edge-.024,.016),(edge-.293,.016)]]
                         for y,z in [(.184,b.base+cut+.019),(.045,b.base+cut+.058),
                                     (-.126,b.base+cut+.081)]],.004)


def screen(h, roof, width, foot, header, d):
    # Use the same projection for the glass, blades and heater grid. Offset
    # along Z rather than using a fixed rake for all six bodies.
    def at(u,t,depth=0):
        return (u*(width(t)-.107),mix(h,roof,t),
                mix(foot,header,t)+d*(.008+.035*(1-u*u)+depth))
    grid = steps(-1,1,20)
    rows = [[at(u,t) for t in (.037,.969)] for u in grid]
    b.patch(window,rows if d>0 else rows[::-1])
    for t in (.037,.969):
        rail(black,[at(u,t) for u in grid],.021)
    for u in sides:
        tube(black,at(u,.037),at(u,.969),.021)
    if d>0:
        for t in steps(.177,.838,8):
            b.patch(skirt,[[at(u,t+dt,.0016) for dt in (-.0016,.0016)] for u in grid])
        # Top pivot leaves room for the tailgate spare, while the Cruiser
        # parks the blade below the spoiler.
        pivot = .923
        rail(black,[at(u,pivot-.094*u,.025) for u in steps(0,.39,5)],.011,6)
        rail(skirt,[at(u,.884-.012*u,.013) for u in steps(-.057,.81,10)],.008,6)
        tube(black,at(0,pivot),at(0,pivot,.035),.028,12)
        for u in [-.73,.73]:
            box(black,at(u,.972,.025),(.117,.046,.049),.008)
        return
    for mid in [-.46,.46]:
        def blade(t,offset):
            return at(mid+t*.411,.203-.035*t+.014*t*t,offset)
        rail(skirt,[blade(t,.014) for t in steps(-1,1,10)],.009,6)
        rail(black,[at(mid+.303*(1-t),.111+.092*t,.027) for t in steps(0,1,6)],.01,6)
        rail(alloy,[blade(t,.026) for t in [-.069,.069]],.013,6)
        tube(black,at(mid+.303,.111),at(mid+.303,.111,.032),.024,10)


def mirror(s,w,h,mz,anchor):
    # Die-cast pedestal, curved shell, separate glass and a narrow repeater.
    square = b.key in ('wrangler','g63','jimny')
    x = w+.131
    height = .108 if b.key=='wrangler' else .093 if square else .078
    y=h+.181
    rail(black,[anchor,(s*(w+.021),h+.077,mz),(s*(x-.046),y-.059,mz)],.028,10)
    def section(z,r,dy):
        return [(s*(x+.122*r*u),y+dy+height*r*v,mz+z) for u,v in
                [(-1,-.47),(-.78,-.91),(.53,-1),(.93,-.67),(1,.29),
                 (.797,.826),(.38,1),(-.647,.976),(-.97,.602)]]
    rings(black,[section(z,r,dy) for z,r,dy in
                 [(-.082,.41,0),(-.051,.818,.006),(.019,1,0),(.062,.93,0)]])
    rings(nickel,[section(.061,.83,0),section(.066,.812,0)])
    if b.key in ('g63','landcruiser','defender'):
        cap = nickel if b.key=='landcruiser' else black if b.key=='defender' else b.paint
        rings(cap,[[(s*(x+.122*u),y+height*v,mz+z) for v,z in
              [(.018,-depth),(.49,-depth*.84),(.82,-depth*.54),(.946,.008),(.04,.022)]]
              for u,depth in [(-.83,.039),(-.4,.086),(.235,.092),(.762,.066),(.914,.028)]])
        rail(amber,[(s*(x+.122*u),y+.003,mz-z) for u,z in
             [(-.43,.082),(.217,.092),(.73,.074),(.965,.033)]],.006,6)


def door_hardware(s,w,h,posts):
    for z in posts:
        y=h-(.17 if b.key=='bronco' else .106)
        grip = w+(.006 if b.key=='bronco' else shoulder_depth[b.key])
        box(dark,(s*grip,y,z-.153),(.026,.065,.191),.015)
        finish = nickel if b.key=='landcruiser' else black
        rail(finish,[(s*(grip+dx),y+.011,z-u) for u,dx in
                     [(.238,.006),(.217,.037),(.091,.037),(.064,.008)]],.017,8)
        tube(alloy,(s*grip,y,z-.052),(s*(grip+.02),y,z-.052),.012,8)
    # Pressed lower doors meet the flared sill between the wheel openings.
    limit=b.base-b.r-.188
    ends=[-limit,posts[0],limit] if len(posts)==2 else [-limit,limit]
    for a,c in zip(ends,ends[1:]):
        rails=[(.152,.002),(.173,.023),(.233,.021),(.291,.004),(.312,-.006),(.152,-.023)]
        rings(skirt if b.key=='defender' else b.paint,
              [[(s*(w+dx),y,z+offset*(y-.152)) for y,dx in rails]
               for z,offset in [(a+.031,.108),(c-.031,-.108)]],.006)
    # Filler doors sit behind the highest point of the flare.
    if s==-1:
        if b.key in ('jimny','wrangler'):
            z=b.tail-(.134 if b.key=='jimny' else .155)
            y=h-(.114 if b.key=='jimny' else .128)
            tube(black,(-w+.003,y,z),(-w-.012,y,z),.066,24)
            tube(alloy,(-w-.011,y,z),(-w-.016,y,z),.057,24)
            tube(skirt,(-w-.015,y,z),(-w-.019,y,z),.049,24)
            box(black,(-w-.021,y,z),(.012,.018,.067),.004)
        else:
            z=b.tail-(.191 if b.key=='defender' else .226)
            level=h-(.286 if b.key=='g63' else .25 if b.key=='bronco' else .149)
            depth=w+(.014 if b.key in ('landcruiser','defender') else 0)
            # Angle the flap with the body crease.
            angle=.105 if b.key in ('landcruiser','defender') else 0
            box(black,(-depth,level,z),(.015,.153,.189),.007,angle,'Z')
            box(b.paint,(-depth-.005,level,z),(.013,.139,.176),.006,angle,'Z')


def greenhouse(w,h,roof,front,top,posts,*,cap,rake,taper,ribs=True):
    jeep,compact = b.key=='wrangler', b.key=='jimny'
    back = b.tail-.047
    rear = back-rake
    a, c = w-.029, w-taper
    def width(t):
        return mix(a,c,t)
    # Lower glazing rail, padded dash and seats under the articulated driver.
    box(black,(0,h+.009,(front+back)/2),(2*a-.047,.035,back-front),.013)
    box(black,(0,h+.06,front+.156),(2*a-.102,.121,.301),.034)
    box(black,(0,roof-.087,top+.06),(.223,.066,.043),.012)
    tube(black,(0,roof-.021,top+.047),(0,roof-.081,top+.053),.014)
    box(nickel,(0,roof-.087,top+.083),(.199,.046,.005),.002)
    box(black,(0,h+.121,front+.288),(.306,.166,.049),.015,-.18)
    box(glass,(0,h+.121,front+.314),(.271,.13,.007),.003,-.18)
    for s in sides:
        # Head restraints with separate side bolsters visible through the glass.
        for z in ([.212,1.003] if jeep else [.277,.998]):
            x = s*(.35 if compact else .382)
            box(black,(x,h+.102,z),(.448,.238,.173),.058,-.15)
            box(black,(x,h+.284,z+.047),(.258,.169,.126),.042,-.15)
            for dx in [-.071,.071]:
                tube(alloy,(x+dx,h+.161,z),(x+dx,h+.255,z+.042),.011)
                box(skirt,(x+dx*2.53,h+.112,z-.062),(.093,.204,.149),.034,-.15)
        def side(z,t,offset=0):
            return (s*(width(t)+offset), mix(h,roof,t), z)
        # Wrap the corner pillars behind the rubber seals, revealing a
        # body-coloured windscreen frame and a separate removable rear cap.
        for z,k,d in [(front,top,1),(back,rear,-1)]:
            post = black if b.key=='defender' else b.paint if d>0 or compact else cap
            rings(post,
                  [[side(mix(z,k,t)+d*v,t,x) for x,v in
                    [(-.14,0),(-.041,0),(0,.042),(0,.131),(-.064,.131),(-.14,.051)]]
                   for t in [0,1]],.009)
        for z in posts:
            rings(b.paint if compact or jeep or b.key=='g63' else black,[[side(z+dz,t,off) for dz,off in
                  [(-.052,-.055),(-.052,0),(.052,0),(.052,-.055)]] for t in [0,1]],.006)
        edges = [(front+.107,top+.107)] + [(z,z) for z in posts] + [(back-.103,rear-.103)]
        for left,right in zip(edges,edges[1:]):
            outline, pane = [], []
            for edge,d in [(left,1),(right,-1)]:
                corners = [(.073,.116,.018),(.099,.069,.05),(.161,.046,.161),
                           (.81,.046,.81),(.883,.067,.944),(.925,.114,.98)]
                if b.key=='landcruiser' and edge==edges[-1]:
                    # LC300 cargo light. Independent of the much steeper
                    # outer D-pillar, with a rising sill and a short return.
                    corners = [(.294,.436,.018),(.317,.402,.08),(.356,.384,.226),
                               (.418,.378,.39),(.7,.371,.68),(.794,.376,.824),
                               (.842,.393,.895),(.873,.425,.943),(.899,.499,.98)]
                for t,pad,outer in (corners if d>0 else reversed(corners)):
                    outline.append(side(mix(*edge,outer),outer,-.002))
                    if b.key=='jimny' and left==edges[-2]:
                        # Rounded fixed rear pane, separate from the door glass.
                        pad += .048*(2*t-1)**4
                        t = .035+.93*t
                    elif b.key=='bronco' and left==edges[-2]:
                        t = .019+.964*t
                    if b.key=='landcruiser' and edge==edges[-1]:
                        pad -= rake*t
                    pane.append(side(mix(*edge,t)+d*pad,t,.002))
            b.patch(black,[[outer,inner] for outer,inner in
                          zip(outline+[outline[0]],pane+[pane[0]])])
            rail(skirt,pane+[pane[0]],.012,6)
            # Slightly crowned glass, with a single outward-facing skin.
            count=len(pane)
            center=side((sum(left)+sum(right))*.25,.502,.014)
            b.piece(window,pane+[center],[(j,(j+1)%count,count) if s>0 else
                    (count,(j+1)%count,j) for j in range(count)])
        rail(black,[side(front+.078,.034),side(back-.089,.034)],.018)
        for z in (front+.136, *posts):
            # The rear door terminates at the flare. Continue the other
            # panel joints through the pressed lower door into the sill.
            section=panels.side_section(w,h,shoulder_depth[b.key],z,.09)
            if len(posts)==2 and z==posts[-1]:
                path=[(s*(x+.002),y,z) for x,y in section[:8]]
                path += [(s*(w+.002),b.r+b.spec['bump']+.084,z-.042)]
            else:
                limit=b.base-b.r-.168
                lower=max(-limit,min(limit,z))
                path=[(s*(x+.002),y,mix(z,lower,b.ease((h-y-.134)/.407)))
                      for x,y in section if y>.156]
            rail(dark,path,.005,6)
        door_hardware(s,w,h,posts)
        if jeep:
            # Black hardtop seam and the two rear quarter window fasteners.
            rail(black,[side(z,.025,.012) for z in (posts[-1],back-.091)],.011,6)
            for z in (posts[-1]+.097,back-.182):
                tube(alloy,(s*(a+.01),h+.018,z),(s*(a+.025),h+.018,z),.015,8)
            for z in (front+.136,posts[0]):
                for y in (.306,.665):
                    box(b.paint,(s*(w+.009),y,z+.041),(.027,.067,.115),.009)
                    tube(black,(s*(w+.027),y-.048,z),(s*(w+.027),y+.048,z),.016)
                    for dz in [.036,.076]:
                        tube(alloy,(s*w,y,z+dz),(s*(w+.025),y,z+dz),.008,6)
        if compact:
            box(skirt,(s*w,.208,0),(.041,.095,b.base*2-2*b.r-.26),.016)
            # Offset turn repeater and the exposed clamshell latch.
            box(black,(s*(w+.016),h-.129,-.583),(.024,.052,.083),.009)
            box(amber,(s*(w+.031),h-.129,-.583),(.014,.031,.062),.006)
            for i in range(3):
                box(black,(s*(w+.003),h-.106,-.813+i*.046),(.012,.089,.021),.004,-.21)
        elif jeep:
            lettering('Jeep',.083,black,lambda x,v:(s*(w+.008),.541+v,-.832-s*x))
            for y in [.608,.642,.676]:
                box(black,(s*(w+.004),y,-.826),(.014,.018,.132),.005)
        elif b.key=='bronco':
            for dy,thick in [(.093,.039),(.131,.009)]:
                for start,end in [(-b.nose+.18,front+.127),(front+.145,posts[0]-.009),
                                  (posts[0]+.009,b.tail-.132)]:
                    box(white,(s*(w+.014),h-dy,(start+end)/2),(.007,thick,end-start),.002)
        # The Bronco mirror is mounted on the cowl ahead of the removable door.
        mz = front+.058 if b.key=='bronco' else front+.225
        mirror(s,w,h,mz,side(mz,.03))
    screen(h,roof,width,front,top,-1)
    screen(h,roof,width,back,rear,1)
    # Shallow roof crown, edge gutter, moulded longitudinal ribs.
    belt(black,[(roof-.026,c+.042,top-.056,rear+.062),
                (roof+.018,c+.048,top-.059,rear+.074)],.011)
    rings(cap,[[(u*(c+.037-inset),roof+.086-drop-.038*u**6,z) for u in steps(-1,1,20)]
               + [(c+.034-inset,roof+.01,z),(-c-.034+inset,roof+.01,z)]
               for z,inset,drop in [(top-.052,.058,.029),(top+.012,0,.004),
                    (top+.16,0,0),(rear-.085,0,0),(rear+.013,.006,.004),(rear+.064,.065,.028)]])
    if b.key in ('jimny','g63'):
        for s in sides:
            rail(black,[(s*(c+.048),roof+.019,top-.035),
                        (s*(c+.048),roof+.019,rear+.047)],.014,6)
            if compact:
                rail(skirt,[(s*(c+.048),roof+.018,top-.035),
                            (s*(a+.018),h+.043,front+.027)],.014)
    if jeep or b.key=='bronco':
        # Removable front roof panels and the transverse seal above the B-post.
        rail(skirt,[(u*(c+.037),roof+.088-.038*u**6,posts[0]) for u in steps(-1,1,20)],.009,6)
        tube(skirt,(0,roof+.087,top+.013),(0,roof+.087,posts[0]),.008,6)
    if compact:
        # A shallow basket above the rear bench and cargo area.
        for s in sides:
            x=s*.593
            for z in [.16,1.264]:
                tube(black,(x,roof+.048,z),(x,roof+.131,z),.031)
            rail(black,[(x,roof+.12,.029),(x,roof+.206,.137),(x,roof+.206,1.309),
                        (x,roof+.12,1.401),(x,roof+.12,.029)],.019)
        for z in [.16,1.264]:
            tube(alloy,(-.62,roof+.12,z),(.62,roof+.12,z),.021)
        for x in steps(-.54,.54,8):
            box(skirt,(x,roof+.147,.716),(.074,.027,1.352),.008)
        for z in [.137,1.309]:
            tube(black,(-.593,roof+.206,z),(.593,roof+.206,z),.019)
    if ribs:
        for x in steps(-.5,.5,5):
            start=posts[0]+.069 if jeep or b.key=='bronco' else top+.125
            box(cap,(x,roof+.086,(rear-.125+start)/2),(.052,.016,rear-start-.125),.007)


def nose(w,h,front,jeep,compact):
    f = -b.nose
    # Raised, tapered centre hood on the Wrangler, broad clamshell on the others.
    if jeep:
        # The raised hood has a visible vertical return above each flat wing.
        levels=[(f-.019,.658,.015),(f+.052,.691,.041),(f+.328,.698,.049),
                (-1.305,.715,.068),(-1.098,.77,.065),(front+.014,w-.026,.035)]
        # Twin haunches taper towards the grille around a raised centre.
        rows=[]
        for z,width,rise in levels:
            row=[]
            for u in steps(-1,1,36):
                channel=.043*(1-b.ease((abs(u)-.31)/.151))
                shoulder=.013*b.ease((abs(u)-.582)/.158)
                row.append((u*width,h+rise+channel+shoulder-.053*u**10,z))
            edge=row[-1][1]
            row.extend([(width+.001,edge-.017,z),(width,h-.1,z),(width-.018,h-.111,z),
                        (-width+.018,h-.111,z),(-width,h-.1,z),(-width-.001,edge-.017,z)])
            rows.append(row)
        rings(b.paint,rows)
        for s in sides:
            rail(dark,[(s*width,h-.101,z) for z,width,_ in levels],.006,6)
            lettering('R U B I C O N',.092,skirt,
                      lambda u,v:(s*(.712-.033*s*u),h-.039+v,-1.599-s*u))
            box(skirt,(s*.426,h+.066,f+.621),(.173,.038,.344),.016,-.047)
            for i in range(6):
                box(alloy,(s*.426,h+.085+.002*i,f+.498+.046*i),(.142,.011,.018),.003,-.15)
            box(black,(s*.708,h-.049,f+.209),(.043,.136,.062),.009)
            box(nickel,(s*.731,h-.041,f+.209),(.012,.076,.034),.004)
    else:
        def crown(u,t):
            if compact:
                # A flat centre rolls over both shoulders of the clamshell.
                return .007*(1-u*u)-.065*u**10+.022*b.ease((u-.61)/.115)
            # The Bronco sight ridges stand proud of the recessed hood.
            return .062*b.ease((u-.62)/.142)-.078*u**12-.017*(1-u*u)
        panels.bonnet(w,h,front,crown,[
            (-.032,.063,-.006),(-.017,.041,.023),(.026,.021,.041),
            (.17,.012,.051),(.51,.019,.068),(.854,.026,.077),(1,.039,.051)])
    y = h-.211
    panels.front_panel(.687 if jeep else w-.015,h,.023 if jeep else .062)
    if jeep:
        # Black surround joins the seven recessed slots on the Rubicon.
        box(skirt,(0,y-.023,f-.032),(.812,.364,.018),.009)
        for i in range(-3,4):
            x = i*.112
            panels.grille_pocket(x,y-.023,f-.068,.094,.339,.047,black,.032)
            for j in range(-5,6):
                cy=y-.023+j*.026
                box(black,(x,cy,f-.041),(.068,.007,.007))
            for dx in [-.017,.017]:
                box(alloy,(x+dx,y-.023,f-.042),(.003,.293,.004))
        # Painted grille corners fold down around the round headlamp wells.
        for s in sides:
            rail(b.paint,[(s*(.551+.148*cos(a)),y+.148*sin(a),f-.045)
                           for a in steps(-1.55,1.55,18)],.016)
    elif compact:
        box(skirt,(0,y,f-.012),(w*1.93,.302,.072),.031)
        for i in range(-2,3):
            panels.grille_pocket(i*.116,y,f-.076,.094,.218,.027,alloy,.026)
            for dy in steps(-.076,.076,6):
                box(black,(i*.116,y+dy,f-.059),(.067,.007,.006))
        for sign in sides:
            b.slab(nickel,[(sign*x,y+sign*dy,f-.094) for x,dy in
                   [(-.079,.027),(-.014,.078),(.076,.035),(.043,.01),(-.013,.041),
                    (-.034,.027),(.018,-.005),(-.002,-.024)]],(0,0,.01),.002)
    else:
        # White return around each louver casts its own recessed shadow.
        box(skirt,(0,y,f-.023),(w*1.941,.412,.086),.038)
        box(white,(0,y,f-.051),(w*1.9,.386,.065),.031)
        for level in [-.125,.125]:
            for i in range(-3,4):
                panels.grille_pocket(i*.144,y+level,f-.101,.142,.078,.032,white,.015)
        lettering('F O R D',.202,ruby,lambda x,v:(-x,y+v,f-.091))
        lettering('F O R D',.194,b.material('Heritage red','d51d25',.22,.255),
                  lambda x,v:(-x,y+v,f-.094))
        for sign in sides:
            # Wrap the white grille border under the round headlights.
            rail(white,[(sign*(.686+.176*cos(a)),y+.176*sin(a),f-.084)
                        for a in steps(-1.45,1.45,14)],.016)
    for s in sides:
        x = s*(.551 if jeep else .512 if compact else .682)
        radius = .133 if jeep else .127 if compact else .149
        lights.circle(x,y,f-.096 if not jeep else f-.063,radius)
        if compact:
            tube(black,(s*.666,y,f-.04),(s*.666,y,f-.076),.047,20)
            tube(amber,(s*.666,y,f-.074),(s*.666,y,f-.087),.039,20)
            for dy in [-.019,0,.019]:
                box(amber,(s*.666,y+dy,f-.09),(.058,.006,.006),.002)
    # Return the bumper just ahead of the fully steered tyre.
    back=f+min(.143,b.nose-b.base-b.r-.052)
    if jeep:
        # The centre winch tray projects ahead of the shorter bumper wings.
        belt(black,[(.092,.511,f-.106,back),(.184,.895,f-.133,back),
                    (.305,.916,f-.131,back),(.362,.839,f-.081,back)],.021)
        for sign in sides:
            box(skirt,(sign*.657,.245,f-.123),(.328,.185,.087),.036)
            box(b.ruby,(sign*.403,.371,f-.095),(.047,.111,.114),.017)
    elif compact:
        belt(skirt,[(.074,w-.166,f-.062,back),(.136,w-.035,f-.114,back),
                    (.303,w+.014,f-.096,back),(.374,w-.027,f-.071,back)],.023)
    else:
        belt(skirt,[(.083,w-.34,f-.092,back),(.167,w-.039,f-.119,back),
                    (.315,w+.005,f-.125,back),(.356,w-.037,f-.08,back)],.013)
        for sign in sides:
            box(black,(sign*.755,.25,f-.132),(.291,.183,.068),.019)
            for u in [.637,.869]:
                tube(alloy,(sign*u,.297,f-.16),(sign*u,.297,f-.174),.014,6)

    if compact:
        # Full-width black impact beam with open central mouth and fog pods.
        box(black,(0,.216,f-.092),(1.458,.242,.116),.044)
        box(dark,(0,.218,f-.144),(.826,.175,.054),.025)
        for dy in [-.059,-.024,.024,.059]:
            box(skirt,(0,.218+dy,f-.174),(.773,.012,.012),.004)
        for x in [-.34,.34]:
            box(alloy,(x,.227,f-.183),(.017,.203,.02),.003)
    else:
        box(silver,(0,.112,f-.084),(.973,.141,.069),.016,-.35)
        for x in steps(-.333,.333,6):
            box(dark,(x,.123,f-.12),(.048,.063,.018),.004,-.35)
    if jeep:
        # Winch drum and a low bull bar, leaving the grille and cable clear.
        rail(black,[(-.51,.332,f-.082),(-.46,.477,f-.146),(-.346,.516,f-.163),
                    (.346,.516,f-.163),(.46,.477,f-.146),(.51,.332,f-.082)],.027,10)
        tube(alloy,(-.204,.394,f-.086),(.204,.394,f-.086),.058,16)
        for x in steps(-.152,.152,12):
            tube(nickel,(x-.005,.394,f-.086),(x+.005,.394,f-.086),.063,12)
        for s in sides:
            box(black,(s*.201,.392,f-.097),(.077,.123,.134),.016)
    elif compact:
        for s in sides:
            box(black,(s*.523,.374,f-.093),(.118,.048,.055),.012)
            box(alloy,(s*.523,.379,f-.122),(.063,.013,.008),.003)
            x=s*.58
            for mat,r,depth in [(skirt,.105,.163),(dark,.081,.172),(silver,.061,.178),(lamp,.048,.181)]:
                tube(mat,(x,.224,f-.119),(x,.224,f-depth),r,24)
        box(black,(0,.212,f-.179),(.421,.123,.023),.01)
        box(white,(0,.212,f-.194),(.397,.096,.012),.005)
        lettering('Jimny',.085,black,lambda u,v:(-u,.212+v,f-.203))
        return
    else:
        for s in sides:
            x=s*(w-.119)
            rail(black,[(x,h+.077,f+.126),(x,h+.154,f+.153),
                        (x,h+.161,f+.223),(x,h+.095,f+.362)],.018)
            box(skirt,(x,h+.094,f+.229),(.059,.037,.279),.009)
    box(black,(0,.249,f-.126),(.532,.135,.067),.025)
    box(nickel,(0,.249,f-.163),(.31,.078,.018),.008)
    box(dark,(0,.249,f-.174),(.244,.036,.009),.004)
    for s in sides:
        x = s*(w-.194)
        tube(dark,(x,.246,f-.102),(x,.246,f-.169),.076,20)
        tube(alloy,(x,.246,f-.168),(x,.246,f-.176),.056,20)
        tube(lamp,(x,.246,f-.173),(x,.246,f-.18),.042,20)
        rail(ruby,[(s*.375,.309,f-.108),(s*.375,.298,f-.176),
                   (s*.375,.224,f-.179),(s*.375,.211,f-.109)],.019,10)


def spare_carrier(y,z):
    # Reuse the wheel mesh, but blank off the unused rotor behind the spokes.
    spare = b.link(b.wheel_mesh,b.key+'_spare',(0,b.r+y,z))
    spare.rotation_euler.z = -pi/2
    tube(skirt,(0,y,z+.51*b.tw),(0,y,z+.55*b.tw),b.rim*.894,32)
    face=z+1.023*b.tw
    for mat,r,depth in [(black,.053,.016),(alloy,.042,.023),(dark,.031,.032),(glass,.021,.035)]:
        tube(mat,(0,y,face),(0,y,face+depth),r,16)
    for level in [.403,.752]:
        x={'wrangler':.514,'bronco':.577,'jimny':.472,'defender':.608}[b.key]
        box(black,(x,level,b.tail+.046),(.135,.049,.031),.006)
        tube(alloy,(x,level-.041,b.tail+.062),(x,level+.041,b.tail+.062),.014,8)
    handle = -.46 if b.key=='jimny' else -.536
    rail(black,[(handle,.528,b.tail+.027),(handle,.556,b.tail+.084),
                (handle,.681,b.tail+.084),(handle,.702,b.tail+.027)],.018)


def recovery_points(w):
    t=b.tail
    box(black,(0,.041,t+.043),(.194,.118,.211),.014)
    box(alloy,(0,.042,t+.151),(.116,.092,.019),.008)
    box(dark,(0,.042,t+.163),(.079,.063,.009),.004)
    for s in sides:
        if b.key in ('wrangler','bronco','defender'):
            x=s*.537
            box(black,(x,.102,t+.065),(.113,.088,.16),.014)
            rail(ruby,[(x+.047*cos(a),.075+.059*sin(a),t+.143)
                       for a in steps(0,2*pi,16)],.013,6)
            tube(nickel,(x-.063,.112,t+.146),(x+.063,.112,t+.146),.011,8)


def tailgate(w,h,jeep,compact):
    t = b.tail
    panels.tail_skin(w,h)
    panels.rear_bumper(w)
    if not compact:
        # Window shelf and divider between the swing gate and the lamp pods.
        box(skirt,(0,h-.033,t+.036),(1.058,.034,.037),.011)
        for sign in sides:
            x=sign*(w-.153)
            if jeep:
                box(b.paint,(x,.565,t+.019),(.269,.34,.094),.037)
            else:
                box(skirt,(x,.573,t+.012),(.229,.468,.103),.046)
                rail(b.paint,[(x+sign*.111,.348,t+.035),(x+sign*.125,.71,t+.039),
                              (x+sign*.095,.794,t+.031)],.016)
    else:
        box(skirt,(0,.211,t+.104),(.965,.128,.063),.018)
        for sign in sides:
            box(black,(sign*.595,.179,t+.088),(.311,.148,.066),.024)
    box(black,(0,.713,t+.075),(.455,.383,.135),.033)
    spare_carrier(h-.09,t+b.tw+.052)
    recovery_points(w)
    if compact:
        # Rock rails run from the raised bumper to the sill on either side.
        for s in sides:
            rail(skirt,[(s*.704,.13,t+.09),(s*.81,.12,t-.025),(s*.824,.111,t-.113)],.031)
            for z in (.215,1.198):
                box(alloy,(s*.61,1.468,z),(.078,.072,.107),.011)
    # High stop lamp on its own bracket above the spare, low lamps in the
    # Jimny bumper, square light guides on the Wrangler, vertical on Bronco.
    top = h-.051+b.r
    box(black,(0,top-.164,t+.084),(.106,.348,.086),.011)
    box(black,(0,top,t+.096),(.287,.063,.112),.018)
    lights.blade(0,top,t+.154,.242,.032)
    for s in sides:
        x = s*(w-.156)
        if compact:
            box(dark,(x,.181,t+.105),(.255,.112,.04),.014)
            for i,mat in enumerate([white,red,amber]):
                cx=x+s*(i-1)*.078
                box(ruby if i==1 else alloy,(cx,.181,t+.129),(.074,.089,.016),.006)
                for k in range(4):
                    lights.blade(cx,.153+k*.019,t+.141,.067,.016,mat=mat)
        else:
            y = .569
            a,c = (.105,.121) if jeep else (.083,.188)
            box(black,(x,y,t+.052),(2*a+.029,2*c+.032,.125),.03)
            box(ruby,(x,y,t+.111),(2*a,2*c,.047),.019)
            if jeep:
                lights.outline(x,y,t+.138,.162,.19,.031,.014)
                for sign in sides:
                    lights.blade(x,y,t+.146,.207,.018,sign*.846)
            else:
                # Tall open guide around two banks of horizontal red prisms.
                # Analytic quarter arcs joining the long vertical blade.
                path = [(x-s*.66*a,y-.46*c,t+.141)]
                for i,(dx,dy) in enumerate(((-1,-1),(1,-1),(1,1),(-1,1))):
                    for angle in steps(pi+i*pi/2,pi+(i+1)*pi/2,10):
                        path.append((x+s*(.06*a+dx*(.72*a-.031)+.031*cos(angle)),
                                     y+dy*(.829*c-.031)+.031*sin(angle),t+.141))
                rail(red,path+[(x-s*.66*a,y+.46*c,t+.141)],.014,12)
                for offset in [-.077,.077]:
                    for dy in [-.023,0,.023]:
                        lights.blade(x,y+offset+dy,t+.141,.074,.014)
            box(white,(x,y,t+.149),(a*.96,.026,.012),.005)
    # Side-mounted plates leave the spare and hitch accessible.
    px=0 if compact else -.418 if jeep else -.413
    py=.202 if compact else .21
    pz=t+(.14 if compact else .132)
    box(dark,(px,py,pz-.014),(.428,.127,.051),.009)
    box(white,(px,py,pz+.014),(.393,.094,.009),.004)
    lettering(b.key.upper(),.069,black,lambda x,v:(px+x,py+v,pz+.02))
    for dx in [-.164,.164]:
        tube(alloy,(px+dx,py,pz+.017),(px+dx,py,pz+.023),.007,8)
    if compact:
        lettering('SUZUKI',.052,nickel,lambda x,v:(x-.594,.632+v,t+.04))
        lettering('Jimny',.061,black,lambda x,v:(x+.592,.39+v,t+.04))
    elif not jeep:
        # Small oval on the lower right corner of the swing gate.
        for mat,r,d in [(nickel,.084,.037),(glass,.075,.041)]:
            rings(mat,[[(.726+r*cos(a),.309+r*.41*sin(a),t+z)
                        for a in steps(0,2*pi,24)[:-1]] for z in [.015,d]])
        lettering('Ford',.045,white,lambda x,v:(.726+x,.309+v,t+.043))


def body():
    w,h,roof,front,top,posts = models[b.key]
    jeep,compact = b.key=='wrangler', b.key=='jimny'
    fenders(w,h,'square' if compact else 'angular' if jeep else 'heritage',skirt)
    greenhouse(w,h,roof,front,top,posts,cap=black if jeep or compact else white,
               rake=.062 if jeep else .074 if compact else .121,taper=.098 if jeep else .088 if compact else .122)
    nose(w,h,front,jeep,compact)
    tailgate(w,h,jeep,compact)
