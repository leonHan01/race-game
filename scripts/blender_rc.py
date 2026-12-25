"""Scale RC vehicles. See rc-sources.json for component origins and photo references.
Use blender-offroad.py -- --rc --electric or --rc --offroad.
Append --only ID --rc-source to write and reopen an editable scene.
"""
import __main__ as b
from math import pi, sin, cos, sqrt, exp
import numpy as np
from __main__ import (steps, piece, patch, box, tube, oval, rail, rings, lettering, material,
                      chrome, silver, black, dark, ruby, red, led, amber, window, glass, skirt,
                      rubber, white, alloy, mix)
from blender_mjx import part, track_fit, surface, bucket, ice, ink, sides

yellow = material('Fluorescent vinyl','ede72c',.08,.28)
bronze = material('Forged gold','d8a345',.73,.24)
orange = material('Bead ring','f97324',.46,.24)
blue = material('Cobalt','1956b5',.38,.24)
carbon = material('Anthracite','383c44',.34,.35)


def wheel():
    r, h = b.r, b.tw
    rim,count,metal = dict(miniz787=(.225,12,bronze),tt02delta=(.214,16,ice),
                           mf01bug=(.186,12,silver),wpld14=(.151,8,alloy),
                           kyoshowrc=(.242,15,bronze),infraction=(.273,5,ink),
                           traxxasudr=(.244,10,black),fmsfj45=(.183,8,silver))[b.key]
    shoulder = r if b.road else r-.019
    contour=[(0,shoulder),(.65*h,shoulder-.002),(.86*h,shoulder-.009),
                  (.98*h,shoulder-.027),(h,(shoulder+rim)/2),(.95*h,rim),(.73*h,rim-.006)]
    b.tyre_shell(contour,56)
    markings={'miniz787':'DUNLOP','tt02delta':'RALLY SPORT','mf01bug':'RALLY 217','wpld14':'CARRY'}
    if b.key in markings:
        b.sidewall_script(1,contour,(r+rim)*.5,r*.091,markings[b.key],pi)
    if not b.road:
        b.sidewall_grips(contour,36)
        b.sidewall_script(1,contour,(r+rim)*.5,r*.109,
                          'BFGoodrich' if b.key=='traxxasudr' else 'ALL TERRAIN',ink=carbon)
        for j in range(36):
            a=j*pi/18
            box(skirt,(.984*h,(r-.065)*cos(a),(r-.065)*sin(a)),
                (.012,.057,.033),.003,a)
    if b.key=='fmsfj45':
        b.hoop(alloy,.789*h,rim*.76,rim*.282,.021)
        for t in steps(0,2*pi,8)[:-1]:
            yy,zz=.107*cos(t),.107*sin(t)
            tube(dark,(h*.89,yy,zz),(h*.94,yy,zz),.018,12)
    for s in sides:
        b.hoop(skirt,s*.984*h,shoulder-.035,shoulder-.042,.005)
        b.hoop(black,s*.97*h,rim+.019,rim+.012,.006)
    if b.road:
        for k in [-.56,-.19,.19,.56]:
            b.hoop(dark,k*h,r+.0003,r-.008,.009)
    else:
        for j in range(36):
            for k in [-1,0,1]:
                a = (j+.28*abs(k))*pi/18
                box(rubber,(k*h*.61,(r-.015)*cos(a),(r-.015)*sin(a)),
                    (h*.63,.03,r*(.105 if k else .123)),.004,a)
    b.rotor(rim,0)
    if b.key in ('wpld14','mf01bug'):
        # Pressed steel centre steps back into the barrel, then rolls out at the bead.
        b.lathe(silver,[(h*x,rim*u) for x,u in [(.72,.29),(.65,.97),(.91,1.012),
            (.993,.978),(.975,.932),(.811,.884),(.785,.798),(.825,.695),(.953,.568),
            (.954,.451),(.864,.328),(.871,.298)]])
        b.hoop(chrome,h*.983,rim*.997,rim*.97,.004)
        for a in steps(0,2*pi,count)[:-1]:
            y,z=.739*rim*cos(a),.739*rim*sin(a)
            tube(alloy,(h*.782,y,z),(h*.883,y,z),rim*.122,16)
            tube(ink,(h*.874,y,z),(h*.891,y,z),rim*.096,16)
        b.centre(rim,4 if b.key=='wpld14' else 5,silver)
        b.hoop(chrome,h*.963,rim*.509,rim*.485,.006)
        if b.key=='mf01bug':
            b.shoulder_cuts(contour[:4],56)
        return rim
    b.hoop(metal,.91*h,rim+.006,rim-.017,.145*h)
    width = pi/count*(.55 if b.key=='fmsfj45' else .24)
    for i in range(count):
        a = i*2*pi/count
        rings(metal,[[(h*d,rim*u*cos(a+v*w),rim*u*sin(a+v*w))
                      for v,d in [(-1,x-.14),(-1,x),(1,x),(1,x-.14)]]
                     for x,u,w in [(.89,.23,width*1.64),(.84,.48,width),
                                   (.94,.79,width*.86),(.92,.963,width*1.1)]],.002)
    b.centre(rim,5 if b.road else 6,metal)
    if b.key=='miniz787':
        b.lathe(silver,[(h*.86,rim*.87),(h*.92,rim),(h*.999,rim*.992),(h*.99,rim*.93)])
        b.hoop(ink,h*.994,rim*.313,rim*.174,.014)
    if b.key=='tt02delta':
        b.hoop(ice,h*.92,rim*.704,rim*.645,.021)
        b.shoulder_cuts(contour[:4],56)
    if b.key=='traxxasudr':
        b.hoop(orange,h*.99,rim+.008,rim-.012,.014)
        for t in steps(0,2*pi,24)[:-1]:
            tube(chrome,(h,rim*cos(t),rim*sin(t)),(h+.008,rim*cos(t),rim*sin(t)),.005,6)
    return rim


def mazda_front_cover():
    # A removable disc attaches to each front hub and rolls with it.
    h=b.tw
    pearl=material('787B aero white','f2f1ea',.12,.29)
    b.lathe(pearl,[(h*.972,.067),(h*.983,.205),(h*1.014,.203),
                 (h*1.045,.179),(h*1.073,.093),(h*1.066,.069)],56)
    b.hoop(pearl,h*1.051,.074,.066,h*.064)
    for a in steps(0,2*pi,3)[:-1]:
        y,z=.19*cos(a),.19*sin(a)
        tube(pearl,(h,y,z),(h*1.054,y,z),.005,8)


def star(mat, project, points=4, angle=0):
    n=points*2
    verts=[project(0,0)]
    for i in range(n):
        t=i*pi/points+angle
        r=.34 if i%2 else 1
        verts.append(project(r*cos(t),r*sin(t)))
    piece(mat,verts,[(0,i+1,(i+1)%n+1) for i in range(n)])


def band(mat, project, keys, depth=.004):
    # Strips are sampled across each body panel to wrap the shoulder.
    patch(mat,[[project(z,mix(lo,hi,v),depth) for v in steps(0,1,5)] for z,lo,hi in keys])


def subaru(data):
    def fit(x,y,z):
        return track_fit(-z*.027,y*.026+.015,(x+.955)*.02606)
    for mat,ids in [(b.paint,[0,1,4,12,27,28,34,35,55,58,67,68,79]),
                    (skirt,[2,3,11,24,25,26,46,50,53,54,57,60,71,72,73,74,80,81,87]),
                    (black,[21,22]),(silver,[40,41,77]),(red,[36,37]),
                    (window,[59,75]),(amber,[82,83]),(ink,[47])]:
        for i in ids:
            part(data,i,mat,fit)
    # Both doors in the donor share a mesh and material with the side glass.
    for f in b.bm.faces:
        v=f.calc_center_median()
        if b.palette[f.material_index]==b.paint and .535<abs(v.x)<.81 and .935-.036*v.y<v.z<1.381 and -1.215<v.y<.765:
            if v.z<min(1.43,.955+(.776-v.y)*.778,1.44-1.05*max(0,-v.y-.864)):
                f.material_index=b.palette.index(window)
    tree=surface()
    def top(x,z,d=.006):
        hit=tree.ray_cast((x,2,z),(0,-1,0))[0]
        return (x,hit.y+d if hit else .9,z)
    for s in sides:
        def side(z,y,d=.005):
            hit=tree.ray_cast((s*2,y,z),(-s,0,0))[0]
            return (s*(max(.8,abs(hit.x) if hit else 0)+d),y,z)
        # The sides of the 10 car carry a curved yellow ribbon, fading into the rear quarter.
        band(yellow,side,[(z,.21+.035*(z+.81),.29+.091*(z+.81)) for z in steps(-.79,.124,16)])
        band(yellow,side,[(z,.388+.51*sqrt(z+.025),.84+.118*z)
                          for z in steps(-.02,1.32,45)])
        for j in range(3):
            band(yellow,side,[(z,.93-j*.052+.054*z,.976-j*.052+.02*z)
                              for z in steps(.7,1.24,12)])
        band(ice,side,[(z,.328,.79) for z in steps(-.572,.015,14)],.012)
        band(yellow,side,[(z,.785,.882) for z in steps(-.572,.015,12)],.013)
        lettering('10',.485,dark,lambda u,v:side(-.28-s*u,.556+v,.04),offset=.005)
        lettering('RALLY',.088,ink,lambda u,v:side(-.28-s*u,.831+v,.022))
        for z,y,r in [(.326,.556,.143),(.52,.655,.051),(.593,.508,.07),(.74,.645,.074),(.74,.429,.053),(.462,.401,.04)]:
            star(yellow,lambda u,v:side(z+r*u,y+r*v,.017))
        lettering('SUBARU',.109,yellow,lambda u,v:side(.496-s*u,.305+v,.019),offset=.002)
        lettering('PIRELLI',.061,yellow,lambda u,v:side(-1.929-s*u,.373+v,.012))
        # Twin projectors and fog light covers
        for dx,rad in [(0,.097),(.14,.051)]:
            x=s*(.592+dx)
            z=-2.033+dx*.71
            oval(ink,(x,.631,z),(rad*1.29,rad*1.25,.064))
            oval(chrome,(x,.632,z-.042),(rad,rad,.035))
            oval(glass,(x,.632,z-.062),(rad*.77,rad*.77,.022))
            oval(led,(x,.632,z-.081),(rad*.38,rad*.38,.008))
        box(black,(s*.6,.437,2.18),(.34,.14,.045),.022)
    lettering('SUBARU',.166,ice,lambda x,y:top(-x,-.466+y*1.32,.026),offset=.004)
    lettering('SUBARU',.163,yellow,lambda x,y:top(-x,-1.62+y,.021),offset=.005)
    for s in sides:
        for y in [.731,.827]:
            oval(ruby,(s*.591,y,2.14),(.129,.048,.027))
            oval(red,(s*.591,y,2.163),(.099,.034,.009))
    box(dark,(0,.376,-2.219),(.878,.253,.025),.012)
    for j in range(6):
        box(alloy,(0,.287+j*.036,-2.235),(.806,.01,.006))
    box(dark,(0,.45,2.257),(.585,.18,.033),.013)
    box(yellow,(0,.45,2.276),(.511,.129,.009),.004)
    lettering('X 28 SRT',.094,ink,lambda u,v:(u,.45+v,2.283))
    for s in sides:
        box(b.paint,(s*.446,.45,2.255),(.296,.22,.087),.035)
        box(yellow,(s*.48,.46,2.3),(.202,.051,.006))
        lettering('PIRELLI',.045,ink,lambda u,v:(s*.48+u,.46+v,2.305))
    box(dark,(0,.548,-2.143),(.83,.12,.044),.021)
    oval(blue,(0,.552,-2.17),(.085,.045,.011))
    star(ice,lambda x,y:(x*.04,.553+y*.025,-2.183))


def body():
    builders={'kyoshowrc':subaru,'infraction':infraction,'traxxasudr':traxxasudr,'fmsfj45':fmsfj45}
    with np.load(b.root/'assets/blender/rc'/(b.key+'.npz')) as data:
        if b.key in builders:
            builders[b.key](data)
        else:
            import blender_rc_classics
            blender_rc_classics.build(data)
    b.bmesh.ops.translate(b.bm,verts=list(b.bm.verts),vec=(0,0,-b.r-b.lift))


def truck_skin(street):
    # Rolled lip, flared shoulder and shallow crown sampled in longitudinal
    # sections. The rear centre of the desert racer stays open for the cage.
    reach=.397 if street else .562
    first,last=(-2.302,2.386) if street else (-2.428,2.62)
    def flare(z):
        return exp(-((abs(z)-b.base)/(.57 if street else .71))**2)
    def height(z):
        if street:
            return .95+.034*flare(z)-.125*b.ease((-z-1.86)/.46)
        return 1.389+.102*flare(z)-.16*b.ease((-z-2.09)/.35)-.28*b.ease((z-1.75)/1.04)
    def width(z):
        if street:
            return .987+.087*flare(z)-.105*b.ease((-z-2.13)/.18)-.082*b.ease((z-2.23)/.16)
        return .987+.289*flare(z)-.069*b.ease((-z-2.27)/.17)
    def floor(z):
        gap=abs(abs(z)-b.base)
        if gap<reach:
            return (.35 if street else .706)+sqrt(reach**2-gap**2)
        return .157 if street else .53+.221*b.ease((-z-1.77)/.64)+.178*b.ease((z-1.64)/.86)
    def skin(z,y):
        t=(height(z)-y)/.162
        return width(z)-.064*max(0,1-t)**2-.032*b.ease((floor(z)+.17-y)/.192)
    def hood(x,z,d=.004):
        a=abs(x)/width(z)
        return (x,height(z)+.035*(1-a*a)-.057*max(0,(a-.85)/.15)**2+d,z)
    zs=sorted([z for z in steps(first,last,108) if abs(abs(z)-b.base)>reach]+
              [s*b.base+reach*sin(a) for s in sides for a in steps(-pi/2,pi/2,34)]+
              [s*b.base+q*(reach-.0001) for s in sides for q in sides])
    for s in sides:
        rows=[]
        for z in zs:
            lo,hi=floor(z),height(z)
            end=0 if street else .867*b.ease((z-.385)/.402)
            row=[(s*(skin(z,lo)-.051),lo+.024,z)]
            row.extend((s*skin(z,y),y,z) for y in steps(lo,hi-.045,9))
            row.extend(hood(s*width(z)*u,z,0) for u in steps(.961,end,12))
            rows.append(row)
        patch(b.paint,rows)
        rail(skirt,[(s*(skin(z,floor(z))-.012),floor(z),z) for z in zs],.013)
        if not street:
            patch(black,[[(s*width(z)*.867,height(z)-h,z) for h in [0,.107]]
                         for z in zs if z>.78])
    return skin,hood,floor


def infraction(data):
    def fit(x,y,z):
        return track_fit(-x*.0107,np.interp(y,[39.7,112,116,169],[.18,.944,.971,1.423]),(44-z)*.0109)
    for mat,ids in [(b.paint,[1,18,24,25]),(black,[7,40,41,54,55]),(window,[60,62,64,65])]:
        for i in ids:
            part(data,i,mat,fit)
    tree=surface()
    def roof(x,z,d=.009):
        p=tree.ray_cast((x,2,z),(0,-1,0))[0]
        return x,(p.y if p else 1.39)+d,z
    skin,hood,_=truck_skin(True)
    box(dark,(0,.175,0),(1.28,.1,4.29),.045)
    box(ink,(0,.491,-2.248),(1.817,.68,.157),.077)
    box(skirt,(0,.565,-2.332),(1.661,.33,.048),.023)
    for i in range(9):
        box(carbon,(0,.431+.032*i,-2.359),(1.33,.013,.01),.003)
    box(black,(0,.264,-2.331),(1.52,.153,.054),.024)
    box(ink,(0,.14,-2.192),(1.945,.063,.406),.029)
    lettering('ARRMA',.133,ice,lambda u,v:(-u,.558+v,-2.37),offset=.004)
    for s in sides:
        x=s*.668
        oval(chrome,(x,.572,-2.358),(.162,.127,.026))
        oval(ink,(x,.572,-2.37),(.15,.115,.021))
        oval(silver,(x,.574,-2.388),(.108,.079,.006))
        oval(led,(x,.574,-2.394),(.078,.042,.004))
        box(blue,(s*.84,.258,-2.324),(.127,.072,.034),.016)
        bucket(s,.374,.24,.221)
        box(ink,(s*.976,.145,.002),(.088,.06,2.031),.018)
        def side(z,y,d=.006):
            return s*(max(skin(z,y),.985 if abs(z)<.91 else 0)+d),y,z
        for j in range(8):
            z=.235+.28*j
            low=.193 if z<.95 or z>1.96 else .792
            band(ink if j%2 else blue,side,[(q,low,.919) for q in steps(z,z+.099,4)])
        for y in [.218,.586,.813]:
            end=2.305 if y>.8 else .962
            band(ink,side,[(z,y,y+.049) for z in steps(.21,end,48)],.012)
        for j in range(5):
            z=-1.029+.224*j
            band(ice,side,[(z+.48*t,.875-.694*t,.935-.738*t) for t in steps(0,1,18)],.016)
            band(silver,side,[(z+.474*t-.04,.909-.732*t,.922-.732*t) for t in steps(0,1,15)],.014)
        band(ink,side,[(z,.454,.635) for z in steps(-.864,.053,14)],.023)
        lettering('MOTORWORKS',.091,ice,lambda u,v:side(-.392-s*u,.524+v,.031),offset=.002)
        lettering('ARRMA',.069,ice,lambda u,v:side(2.135-s*u,.841+v,.019))
        box(silver,(s*.995,.847,.073),(.038,.037,.18),.012)
        box(ink,(s*.737,1.006,2.239),(.052,.176,.109),.014)
        box(ink,(s*.921,1.089,2.33),(.028,.133,.276),.01)
        box(b.paint,(s*.553,.55,2.354),(.719,.836,.112),.051)
        box(ruby,(s*.698,.767,2.408),(.362,.151,.043),.021)
        for j in range(3):
            box(red,(s*(.609+.107*j),.767,2.432),(.089,.102,.016),.007)
    box(ink,(0,.521,2.325),(1.58,.77,.107),.032)
    box(dark,(0,.427,2.387),(.493,.185,.023),.01)
    lettering('INFRACTION',.098,ice,lambda u,v:(u,.753+v,2.418),offset=.003)
    box(skirt,(0,1.001,1.409),(1.768,.06,1.953),.029)
    for x in steps(-.794,.794,14):
        box(carbon,(x,1.033,1.408),(.026,.012,1.84),.005)
    box(ink,(0,1.097,2.335),(1.842,.039,.255),.014,-.2)
    # Long points on the star field extend towards the cowl.
    for s in sides:
        for j in range(4):
            patch(blue if j%2 else ink,[[hood(s*(.694+.066*j+d),z,.007)
                  for d in [-.031,.031]] for z in steps(-1.83,-.912,17)])
        for j in range(2):
            patch(red_paint,[[hood(s*(.576-.29*t+d+j*.127),-1.054-.791*t,.018)
                  for d in [0,.051*(1-t)]] for t in steps(0,.99,18)])
    for i in range(5):
        for j in range(5):
            x=-.716+i*.35+(j%2)*.094
            z=-2.115+j*.246
            star(ice,lambda u,v:hood(x+.139*u+.096*v,z+.17*v,.014),5,pi/2)
    for i in range(7):
        x=-.657+i*.198
        patch(red_paint,[[roof(x+.124*t+.052*sin(4*t)+k*(1-t*.72),-.521+.825*t)
                         for k in [-.044,.044]] for t in steps(0,1,19)])
    lettering('ARRMA',.133,ice,lambda u,v:roof(-u,-.67+v,.025),offset=.004)


red_paint = material('Scarlet vinyl','dc2227',.19,.29)


def spare(data,s):
    # Horizontal spares sit across the open truss, behind the twin dampers.
    x,y,z=s*.525,1.383,1.992
    def fit(u,v,w):
        return x+(w-(27.8 if s<0 else 65.9))*.022, y+(v-13.5)*.023, z-(u+176.7)*.022
    for i,mat in zip([4,19,25] if s<0 else [7,21,24],[black,alloy,chrome]):
        part(data,i,mat,fit)
    profile=[(.228,-.145),(.429,-.165),(.485,-.119),(.491,.116),(.452,.158),
             (.411,.181),(.273,.172),(.239,.148),(.222,.112)]
    patch(rubber,[[(x+r*cos(t),y+h,z+r*sin(t)) for r,h in profile] for t in steps(0,2*pi,48)])
    for t in steps(0,2*pi,36)[:-1]:
        for k in [-1,0,1]:
            a=t+.045*abs(k)
            box(rubber,(x+.493*cos(a),y+k*.093,z+.493*sin(a)),(.033,.091,.065),.004,-a,'Y')
    rail(orange,[(x+.248*cos(a),y+.154,z+.248*sin(a)) for a in steps(0,2*pi,48)],.012,normal=(0,1,0))


def traxxasudr(data):
    skin,hood,floor=truck_skin(False)
    for i in [16,17]:
        part(data,i,black,lambda x,y,z:((z-47.5)*.023,(y+19.7)*.02+.592,(-x-78)*.023))
    box(skirt,(0,.537,-.056),(1.822,.12,1.917),.052)
    box(black,(0,1.236,-.739),(1.71,.208,.412),.074)
    # A shallow arched roof with open window cutouts and a separate tubular cage.
    b.belt(b.paint,[(1.91,.847,-.506,.729),(2.012,.823,-.443,.669),
                    (2.04,.688,-.326,.589)],.024)
    for z in [-.39,.559]:
        tube(black,(-.806,1.895,z),(.806,1.895,z),.039)
    for x in steps(-.44,.44,10):
        box(black,(x,2.041,.113),(.06,.01,.515),.004)
    lettering('TRAXXAS',.126,ink,lambda u,v:(-u,1.965+v,-.488+.63*v),offset=.005)
    for s in sides:
        box(skirt,(s*.457,1.601,.089),(.282,.272,.127),.055,-.109)
        for offset in [-.082,.082]:
            tube(alloy,(s*.457+offset,1.393,.053),(s*.457+offset,1.524,.078),.013)
        # Inner trailing edge of the front fender and the paired nose vents.
        box(skirt,(s*.949,1.02,-.95),(.033,.332,.064),.014,-.233)
        for i in range(3):
            z=-1.214+.069*i
            band(black,lambda z,y,d:(s*(skin(z,y)+d),y,z),
                 [(z+.05*t,1.296-.101*t,1.33-.101*t) for t in steps(0,1,8)],.015)
        # Angled upper and lower frame rails leave the spare carrier exposed.
        for path in [[(.421,.488,-2.32),(.484,.461,-.867),(.63,.472,.603),(.468,.829,1.602),(.61,.782,2.646)],
                     [(.789,1.338,-.961),(.749,1.881,-.383),(.748,1.874,.554),(.718,.873,.693)],
                     [(.739,1.855,.557),(.753,1.124,1.544),(.839,1.009,2.633)],
                     [(.786,.93,.472),(.746,1.879,-.384)],[(.728,1.842,.571),(-.632,1.005,1.25)]]:
            rail(black,[(s*x,y,z) for x,y,z in path],.041)
        for z in [-b.base,b.base]:
            for d in sides:
                tube(alloy,(s*.49,.584,z+d*.26),(s*.49,1.249,z),.045)
        tube(red_paint,(s*.674,1.321,1.214),(s*.697,1.75,.787),.082)
        tube(chrome,(s*.679,1.166,1.398),(s*.674,1.321,1.214),.04)
        for dz in [-.112,.521]:
            tube(black,(s*.848,.833,1.94+dz),(s*.849,1.111,2.188+dz),.033)
        spare(data,s)
        def pillar(shape):
            rings(b.paint,[[(s*(x-h),y,z) for z,y,x in shape] for h in [0,.126]],.028)
        pillar([(-1.061,1.351,.985),(-.458,1.995,.819),(-.295,1.963,.822),(-.802,1.349,.963)])
        pillar([(.419,1.342,.99),(.377,1.958,.843),(.687,1.972,.833),(.943,1.383,1.053)])
        tube(black,(s*.874,1.398,-.581),(s*.801,1.936,-.259),.026)
        for j,label in enumerate(['FOX','TRAXXAS','RACING']):
            lettering(label,.055,ink,lambda u,v:(s*(.921+.031*j-.285*v),1.778-.113*j+v,.581+.049*j-s*u))
        def side(z,y,d=.006):
            return s*(skin(z,y)+d),y,z
        band(alloy,side,[(.13+.64*t,.556, .558+.816*t) for t in steps(0,1,16)])
        band(alloy,side,[(.77+.23*t,.556,1.374) for t in steps(0,1,8)])
        band(ink,side,[(z,max(.545,floor(z)+.041),max(.56,1.408-(1.17-z)*1.29))
                       for z in steps(.508,1.17,22)],.014)
        band(ink,side,[(z,floor(z)+.042,hood(0,z)[1]-.078) for z in steps(1.17,1.99,26)],.013)
        band(ink,side,[(z,mix(1.047,1.208,t),hood(0,z)[1]-.078)
                       for t in steps(0,1,16) for z in [1.99+t*.419]],.013)
        for j in range(5):
            band(ice,side,[(.613+j*.048+t*.188,.569+t*.294,.587+t*.294) for t in steps(0,1,10)],.024)
        lettering('FOX',.504,ink,lambda u,v:side(-.116-s*u,1.071+v,.023),offset=.019)
        # Brush-shaped tail under the O, following the lower door.
        for j in range(3):
            patch(ink,[[side(-.116-s*(.32*t*t-.063*sin(pi*t)+d*.043*sin(pi*t)),
                             1.052-.319*t-.035*j+.041*sin(2*pi*t),.032)
                        for d in [-1,1]] for t in steps(.01,.99,17)])
        lettering('TRAXXAS',.135,ice,lambda u,v:side(1.56-s*u+.53*v,1.361+v,.046),offset=.003)
        lettering('BFGoodrich',.083,black,lambda u,v:side(-1.575-s*u,1.363+v,.019))
        box(ruby,(s*.949,1.024,2.585),(.155,.282,.092),.034)
        box(red,(s*.949,1.042,2.635),(.109,.186,.025),.011)
        tube(black,(s*.91,.756,2.68),(s*.91,1.038,2.68),.032)
    for y in [.756,1.038]:
        tube(black,(-.914,y,2.679),(.914,y,2.679),.034)
    box(alloy,(0,.892,2.627),(1.318,.233,.08),.028)
    for j in range(4):
        box(black,((j-1.5)*.319,.892,2.669),(.263,.165,.025),.012)
    for s in sides:
        tube(skirt,(s*.903,.745,2.64),(s*.254,1.042,2.651),.028)
        box(ink,(s*.872,1.618,.889),(.052,.246,.404),.022,.09)
        lettering('74',.19,ice,lambda u,v:(s*.905,1.622+v,.889-s*u),offset=.004)
    box(b.paint,(0,1.013,-2.356),(1.922,.543,.144),.069)
    box(skirt,(0,1.073,-2.427),(1.523,.252,.065),.032)
    for y in [1.014,1.136]:
        for x in steps(-.467,.467,23):
            box(led,(x,y,-2.464),(.035,.053,.018),.004)
    for s in sides:
        box(ink,(s*.794,1.077,-2.415),(.183,.139,.049),.021)
        for j in range(3):
            box(silver,(s*(.742+.043*j),1.079,-2.445),(.033,.06,.015),.005)
    lettering('BFGoodrich',.121,ink,lambda u,v:(-u,.867+v,-2.435),offset=.003)
    lettering('FOX',.421,ink,lambda u,v:hood(-u,-1.762+v,.018),offset=.016)
    for j in range(9):
        x=(j-4)*.067
        patch(skirt,[[hood(x+d,z,.009) for d in [-.023,.023]] for z in steps(-1.39,-1.093,9)])


def fmsfj45(data):
    # The 1:10 STL kit shares a single assembly origin. Keep the cabin seam
    # and axle stations fixed while taking length out of the rear overhang.
    def fit(u,v,w):
        x=(v+451.56)*.0087
        y=(w-216)*.0086+.598
        z=(u+187)*.009-.29*np.clip((u-22)/118,0,1)
        gap=np.abs(np.abs(z)-b.base)
        arch=.472+np.sqrt(np.maximum(0,.386**2-gap**2))
        y=np.where((gap<.386)&(np.abs(x)>.425),np.maximum(arch,y),y)
        return x,y,z
    for mat,names in [
        (b.paint,'cab jabot Windshield Cab_Top_New Hood_B Hood_F Bed_back Bed_front Bed_bottom_F Bed_bottom_R Bed_Rack'),
        (skirt,'Glass_Rubber_Front Air_intake_top'),(white,'Cab_Roof_L Cab_Roof_R Grill_New'),
        (chrome,'Toyota_Front_Sign_new')]:
        for name in names.split():
            part(data,name,mat,fit)
    for s in sides:
        def mirror(u,v,w):
            x,y,z=fit(u,v,w)
            return s*x,y,z
        for mat,names in [(b.paint,'Bed_Side Bed_Hinge Bed_Locker F_Wing F_Wing_plate Door_Hinge'),
                          (skirt,'Parking_Light_body Tail_light_body Mirror_Bracket Wiper_blades01')]:
            for name in names.split():
                part(data,name,mat,mirror)
        bucket(s,.372,.702,.095)
        box(black,(s*.372,.536,.143),(.122,.141,4.142),.024)
        for z in [-b.base,b.base]:
            tube(black,(s*.37,.495,z),(s*.49,.854,z),.047)
        # Close the front quarter between the separate wing and firewall.
        box(b.paint,(s*.728,1.021,-.812),(.107,.583,.292),.037)
        box(b.paint,(s*.683,1.176,-1.438),(.093,.161,.971),.031)
        box(b.paint,(s*.61,1.238,-1.496),(.158,.079,.948),.028)
        box(b.paint,(s*.67,1.017,-1.087),(.079,.256,.344),.032)
        box(b.paint,(s*.665,1.22,-.977),(.086,.124,.189),.029)
        box(b.paint,(s*.747,.859,-.703),(.115,.469,.111),.034)
        for j in range(4):
            box(skirt,(s*.747,1.171,-.987-j*.037),(.013,.066,.012),.005)
        tube(black,(s*.365,.626,-1.788),(s*.365,.681,-2.159),.054)
        # Recessed pressed door, window rails, hinge straps and chrome latch.
        box(skirt,(s*.78,.949,-.228),(.072,.642,.868),.034)
        box(b.paint,(s*.784,.948,-.226),(.082,.616,.844),.037)
        box(b.paint,(s*.826,.998,-.224),(.015,.424,.713),.007)
        box(b.paint,(s*.826,1.234,-.224),(.033,.049,.808),.015)
        box(black,(s*.845,1.183,.047),(.04,.037,.138),.014)
        box(silver,(s*.868,1.189,.047),(.022,.021,.117),.009)
        for z in [-.625,.176]:
            box(b.paint,(s*.767,1.573,z),(.052,.647,.049),.015)
        box(b.paint,(s*.762,1.872,-.221),(.062,.062,.84),.021)
        patch(window,[[(s*x,y,z) for z in [-.608,.162]] for x,y in [(.773,1.249),(.744,1.866)]])
        tube(black,(s*.769,1.23,-.49),(s*.739,1.871,-.49),.012)
        box(black,(s*.875,.594,-.271),(.182,.056,1.147),.017)
        for x in [.847,.9,.947]:
            box(alloy,(s*x,.624,-.271),(.009,.006,1.075))
        rail(black,[(s*.789,1.293,-.561),(s*.93,1.369,-.611),(s*.966,1.568,-.605)],.017)
        box(black,(s*.973,1.593,-.617),(.143,.211,.056),.028)
        box(silver,(s*.973,1.593,-.586),(.12,.185,.012),.006)
        # Amber indicators and the FJ's inset round lamps.
        box(black,(s*.694,1.046,-2.038),(.197,.156,.118),.038)
        box(amber,(s*.694,1.062,-2.102),(.157,.096,.042),.021)
        for z,r,mat in [(-2.118,.123,black),(-2.128,.11,chrome),(-2.134,.098,silver)]:
            tube(mat,(s*.392,1.014,z+.039),(s*.392,1.014,z),r,32)
        oval(ice,(s*.392,1.014,-2.135),(.085,.085,.022))
        for i in range(-3,4):
            box(silver,(s*.392+i*.019,1.014,-2.156),(.004,.101,.002))
        box(black,(s*.617,.808,2.549),(.319,.125,.081),.019)
        box(red,(s*.576,.814,2.592),(.158,.069,.018),.007)
        box(amber,(s*.702,.814,2.592),(.073,.068,.018),.007)
        for j in range(6):
            box(black,(s*.862,1.26,.572+j*.362),(.033,.031,.101),.011)
    patch(window,[[(x,y,z) for x in [-.674,.674]] for y,z in [(1.51,-.733),(1.897,-.634)]])
    box(window,(0,1.622,.337),(1.369,.418,.018),.008)
    box(skirt,(0,1.259,-.621),(1.421,.132,.189),.034)
    box(black,(0,.619,-.29),(1.49,.094,1.06),.034)
    box(black,(0,.814,1.429),(1.406,.114,2.177),.036)
    box(black,(0,.796,-1.467),(.84,.378,1.221),.076)
    box(white,(0,.683,-2.186),(1.858,.164,.146),.019)
    box(white,(0,1.014,-2.076),(1.066,.313,.083),.041)
    box(skirt,(0,1.014,-2.122),(.569,.239,.018),.009)
    for x in steps(-.253,.253,21):
        box(carbon,(x,1.016,-2.135),(.012,.212,.012),.005)
    lettering('T O Y O T A',.073,ice,lambda u,v:(-u,1.021+v,-2.146),offset=.002)
    box(b.paint,(0,1.077,2.647),(1.418,.264,.024),.011)
    lettering('T O Y O T A',.211,ice,lambda u,v:(u,1.083+v,2.663),offset=.004)
    # The driver rig supplies the turning steering wheel.
    tube(black,(-.365,1.162,-.662),(-.365,1.326,-.548),.029)
