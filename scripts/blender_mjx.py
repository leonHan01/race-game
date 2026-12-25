"""MJX Hyper Go. Run blender-offroad.py -- --electric --mjx or --offroad --mjx.
Coordinates in metres above the axle. Wheel contact and pivots come from the catalogue.
"""
import __main__ as b
import numpy as np
from mathutils.bvhtree import BVHTree
from __main__ import patch, mix, ease, rubber
from math import sin, cos, pi, sqrt
from __main__ import (box, tube, rail, rings, slab, steps, material, lettering, black, dark,
                      window, silver, chrome, alloy, red, ruby, led, amber, glass, skirt)

sides = (-1, 1)
ice = material('MJX white', 'f8fcff', .13, .25)
navy = material('Rally blue', '07265a', .31, .24)
sky = material('Rally cyan', '12b3ea', .22, .27)
scarlet = material('Anodised red', 'd92122', .36, .24)


def bucket(s, x, floor, back):
    x *= s
    box(black,(x,floor+.092,back-.24),(.445,.158,.51),.058)
    box(black,(x,floor+.39,back),(.44,.715,.126),.049,-.14)
    box(black,(x,floor+.82,back+.042),(.254,.216,.128),.05)
    for d in sides:
        box(skirt,(x+d*.195,floor+.414,back-.073),(.07,.462,.206),.029,-.14)
        box(scarlet,(x+d*.095,floor+.448,back-.087),(.046,.55,.023),.009,-.14)


gold = material('Pinstripe','ebba54',.28,.32)
vermilion = material('C3 red','cf1427',.23,.22)
ink = material('Pearl black','101420',.31,.19)
azure = material('Polo blue','399ed6',.21,.24)


def part(data, i, mat, transform):
    v = transform(*data['v'+str(i)].astype(float).T)
    faces=data['f'+str(i)]
    # Some decimated seams still have coincident, reversed triangles.
    keep=np.unique(np.sort(faces,axis=1),axis=0,return_index=True)[1]
    b.piece(mat,np.column_stack(v).tolist(),faces[sorted(keep)].tolist())


def surface():
    # Ray queries in game coordinates, built before adding the stickers.
    bm=b.bm
    bm.verts.index_update()
    return BVHTree.FromPolygons([(v.co.x,v.co.z,-v.co.y) for v in bm.verts],
                               [[v.index for v in f.verts] for f in bm.faces])


def cut_paint(axis, cuts, color):
    # Split the metal itself. The stripes follow its exact curvature, even in
    # the narrow returns around the bonnet and lip. Glass stays untouched.
    bm=b.bm
    for t in cuts:
        b.bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),
                                 plane_co=tuple(t*x for x in axis),plane_no=axis,dist=.000001)
    for f in bm.faces:
        if b.palette[f.material_index] != b.paint:
            continue
        v=f.calc_center_median()
        m=color(abs(v.x),v.z,-v.y)
        if m:
            if m not in b.palette:
                b.palette.append(m)
            f.material_index=b.palette.index(m)


def track_fit(x,y,z):
    # Shape the wheel returns around the swept tyre, not the donor's narrower track.
    dz=np.abs(z)-b.base
    dy=np.maximum(0,y-b.r)
    dist=np.hypot(dz,dy)
    reach=np.where(z<0,.041,.016)+b.r
    f=np.maximum(1,reach/np.maximum(dist,.01))
    f=np.where(np.abs(x)>.51,f,1)
    return x,y+(f-1)*dy,z+np.sign(z)*dz*(f-1)


def cockpit():
    box(black,(0,.235,.02),(1.12,.07,2.6),.03)
    box(black,(0,.827,-.656),(1.482,.17,.403),.055)
    box(black,(0,.807,1.08),(1.48,.134,.738),.043)
    for s in sides:
        bucket(s,.38,.26,.168)
        tube(black,(s*.611,.394,-.13),(s*.546,1.26,.369),.026)
        tube(black,(s*.546,1.26,.369),(-s*.532,.804,1.32),.025)


def foil(width, z, level, bottom, rally):
    for s in sides:
        slab(black,[(s*.535,y,t+z) for y,t in [(bottom,-.181),(level,-.093),(level,.086),
             (level-.07,.076),(bottom,.018)]],(s*.044,0,0),.008)
        slab(black,[(s*width,y+level,t+z) for y,t in [(-.081,-.159),(.04,-.166),
             (.083,.131),(.077,.157),(-.085,.117),(-.126,-.072)]],(s*.029,0,0),.008)
    rings(black,[[(x,level+y+.019*(x/width)**2,z+t+.043*(x/width)**2)
                 for y,t in [(.01,-.169),(.026,-.111),(.04,.124),(.03,.141),(-.019,.082),(-.018,-.137)]]
                 for x in steps(-width,width,14)])
    if rally:
        box(black,(0,level-.099,z+.062),(2*width,.031,.165),.01,-.17)


def mustang(data):
    def align(x,y,z):
        return track_fit(x*.0161,.004+y*.01633,(29.09-z)*.01624)
    for i in (0,1,2,3,4,11,12,13,18,19):
        part(data,i,b.paint,align)
    cut_paint((1,0,0),[-.215,-.016,.016,.215],lambda x,y,z: ice if .016<x<.215 else None)
    cut_paint((0,0,1),[.304,.329,.346,.39],lambda x,y,z:
              ice if x>.78 and abs(z)<1.19 and (.304<y<.329 or .346<y<.39) else None)
    for m,ids in [(black,[5,14,15,16,17,21,24,26,27,28,33,38,39]),(red,[22]),(alloy,[25,31]),
                  (led,[29,30]),(silver,[40]),(window,[34,35,36,37])]:
        for i in ids:
            part(data,i,m,align)
    mesh=surface()
    cockpit()
    # Six louvres rise from a recessed, tapered heat extractor.
    def hood(x,z,h):
        p=mesh.ray_cast((x,1.7,z),(0,-1,0))[0]
        return (x,(p.y if p else .91)+h,z)
    patch(black,[[hood(x,z,.009) for x in steps(-w,w,12)]
          for z in steps(-2.09,-1.381,17) for w in [.279+.065*(z+2.09)]])
    for j in range(6):
        z=-2.05+j*.107
        rings(skirt,[[hood(x,z+d,h) for h,d in [(.012,0),(.046,.054),(.047,.072),(.011,.067)]]
                    for x in steps(-.263-j*.008,.263+j*.008,12)])
    foil(.861,2.158,1.169,.924,False)
    # Bowed Shelby grille, lower lip and deep side ducts.
    def nose(x,y,d=0):
        return (x,y,-2.417+.346*x*x+.083*(y-.478)**2+d)
    def panel(m,levels,d):
        patch(m,[[nose(x,y,d) for x in steps(-w,w,20)] for y,w in levels])
    edge=[(.225,.422),(.264,.458),(.584,.565),(.628,.563),(.731,.457),(.751,.408)]
    panel(black,edge,0)
    panel(dark,[(.255,.404),(.581,.532),(.614,.536),(.717,.429)],-.004)
    for s in sides:
        rail(b.paint,[nose(s*w,y) for y,w in edge],.023)
        patch(black,[[nose(s*(w+u),y,.135*u/.17) for u in (0,.17)] for y,w in edge])
        for d,m in [(.009,black),(.023,dark)]:
            patch(m,[[nose(s*x,y,-d) for x in steps(a,c,9)] for y,a,c in [
                (.259,.509,.8),(.302,.526,.851),(.478,.59,.879),(.532,.613,.88)]])
        rail(black,[nose(s*x,y,-.029) for x,y in [(.495,.248),(.574,.5),(.87,.566),
            (.903,.579),(.859,.29),(.81,.249),(.495,.248)]],.022)
        rail(alloy,[nose(s*x,y,-.035) for x,y in [(.587,.444),(.871,.498)]],.014)
        patch(b.paint,[[nose(s*x,y,.002) for x in steps(a,c,6)] for y,a,c in [
            (.208,.452,.871),(.259,.434,.869),(.519,.527,.602),(.601,.55,.613)]])
        slab(black,[(s*x,y,z) for x,y,z in [(.74,.38,-2.19),(.932,.38,-2.068),
            (.932,.5,-2.068),(.74,.5,-2.19)]],(0,0,.15))
        box(ink,(s*.86,.185,-2.028),(.194,.081,.272),.035)
        for j in range(6):
            y=.296+.022*j
            rail(skirt,[nose(s*x,y,-.03) for x in steps(.563,.821,7)],.004,4)
        box(black,(s*.952,.218,.013),(.083,.068,1.877),.02)
    panel(black,[(.451,.534),(.507,.55)],-.018)
    for i in range(16):
        y=.272+i*.028
        w=.394+.32*(y-.25)-max(0,y-.59)*1.31
        rail(skirt,[nose(x,y,-.008) for x in steps(-w,w,14)],.005,4)
    for m,a,c in [(black,-.94,.94),(b.paint,-.464,.464),(ice,.016,.215),(ice,-.215,-.016)]:
        d=.0 if m==black else -.006 if m==b.paint else -.01
        rings(m,[[nose(x,y,d+v) for y,v in [(.154,.01),(.18,-.035),(.218,-.024),(.218,.29),(.156,.29)]]
                 for x in steps(a,c,22)])
    # Silver coiled snake badges.
    for z,y in [(-2.433,.632),(2.279,.775)]:
        rail(chrome,[(x,y+h,z) for x,h in [(0,.05),(-.022,.044),(-.013,.022),(.017,.005),
             (.02,-.024),(-.017,-.035),(-.023,-.021),(.018,-.019),(.01,-.042),(-.022,-.047)]],.008,7)
    box(dark,(0,.536,2.341),(.46,.103,.014),.006)
    lettering('GT500',.068,ice,lambda u,v:(u,.532+v,2.351))
    for s in sides:
        box(b.paint,(s*.414,.498,2.331),(.315,.205,.079),.026)


def body():
    with np.load(b.root/'assets/blender/mjx'/(b.key[3:]+'.npz')) as data:
        if b.key=='mjxh12y':
            crawler(data)
            return
        if b.key=='mjx10306':
            mustang(data)
        elif b.key=='mjx14304':
            polo(data)
        else:
            citroen(data)
    b.bmesh.ops.translate(b.bm,verts=list(b.bm.verts),vec=(0,0,-b.r))


def vw(at,r):
    def badge(m,size,d):
        points=[at(r*size*cos(t),r*size*sin(t),r*d) for t in steps(0,2*pi,48)[:-1]]
        b.piece(m,[at(0,0,r*d)]+points,[(0,i+1,(i+1)%48+1) for i in range(48)])
    badge(ink,1,0)
    badge(chrome,.949,.014)
    badge(navy,.879,.024)
    badge(chrome,.786,.037)
    badge(ink,.694,.049)
    for s in sides:
        for line in [[(.351,.671),(0,.104)],[(.681,.326),(.349,-.577),(0,-.109)]]:
            rail(chrome,[at(s*x*r,y*r,.088*r) for x,y in line],.085*r,6)


def pins(at):
    for s in sides:
        x,y,z=at(s)
        tube(black,(x,y-.023,z),(x,y+.02,z),.037,16)
        tube(black,(x,y+.018,z),(x,y+.082,z),.021,12)
        tube(alloy,(x-.032,y+.055,z),(x+.035,y+.055,z),.006,8)


def polo(data):
    def align(x,y,z):
        z=(-15.466-z)*.051
        # Fit the bumper overhang independently of the 6R's axle spacing.
        z=z+.065*np.maximum(0,(-z-1.54)/.63)
        y=(y+39.63)*.04925
        return track_fit((x+40.29)*.049,y,z)
    for i in (0,1,3,4,5,8,9,39,40,41):
        part(data,i,b.paint,align)
    cut_paint((0,-1,0),[.285,.63],lambda x,y,z:
              black if .285<z<.63 and y>.954 and x>.571 else ice if z>.285 else None)
    for m,ids in [(navy,[2]),(window,[6,7,37,38]),(black,[12,14,21,22,26,28,42,44,47,51,52,53,54,55]),
                  (ruby,[31]),(red,[32,33,34]),(chrome,[16,35,45,49]),(led,[24]),(azure,[48])]:
        for i in ids:
            part(data,i,m,align)
    shell=surface()
    def top(x,z,h=.008):
        p=shell.ray_cast((x,1.9,z),(0,-1,0))[0]
        return (x,(p.y if p else 1.38)+h,z)
    cockpit()
    foil(.708,1.638,1.418,1.169,True)
    for s in sides:
        def side(t,y,d):
            p=shell.ray_cast((s*1.4,y,t),(-s,0,0))[0]
            return (s*(max(.778,abs(p.x) if p else 0)+d),y,t)
        # Fractured navy and cyan bars pulled out of the white rear quarter.
        for y,start,end,w,m in [
            (.346,.16,.824,.041,navy),(.41,.106,.74,.033,azure),(.467,.18,.713,.044,navy),
            (.557,.177,.817,.049,ink),(.597,.193,.735,.032,sky),(.68,.148,.783,.064,azure),
            (.752,-.01,.594,.044,navy),(.841,-.279,1.401,.046,ice),(.894,-.088,1.547,.045,azure),
            (.94,.061,1.56,.044,ice),(.987,.346,1.502,.025,navy)]:
            patch(m,[[side(mix(start,end,t)+v*.062,y+.046*t+v*w*(1-.49*t),.009)
                     for t in steps(0,1,18)] for v in (0,1)])
        # VW roundel is centred over the vertical colour break.
        def roundel(u,v,d):
            # Fit the door slope independently of the latch and wing creases.
            return (s*(.838-.075*v+.029*s*u+d),.587+v,.182-s*u)
        vw(roundel,.25)
        for m,h,w,d in [(ice,.136,.568,.012),(ink,.12,.551,.018),(vermilion,.108,.425,.023)]:
            patch(m,[[side(z,y,d) for z in steps(-.393-w/2,-.393+w/2,10)]
                     for y in (.809-h/2,.809+h/2)])
        lettering('WALES',.094,ice,lambda u,v:side(-.397-s*u,.808+v,.032),2)
        lettering('1',.116,gold,lambda u,v:side(-.393-s*(u+.241),.808+v,.029),2)
        # Trim the headlamp wells, reflector and amber indicator under the LED guide.
        def lamp(x,y,h):
            return (s*x,y,-2.018+.834*(x-.436)+h)
        patch(alloy,[[lamp(x,y+.089*(x-.434),.014) for x in steps(.431,.756,12)]
                      for y in (.566,.683)])
        for x,rad,m in [(.596,.067,led),(.705,.052,chrome),(.481,.033,amber)]:
            y=.628+.084*(x-.434)
            for a,h,c in [(rad+.012,-.005,black),(rad,-.02,m),(.61*rad,-.035,m)]:
                tube(c,lamp(x,y,h+.02),lamp(x+.014,y,h),a,18)
        rail(led,[lamp(x,.572+.062*(x-.426),-.025) for x in steps(.435,.723,6)],.012)
        rail(azure,[top(s*x,z) for x,z in [(.46,-1.871),(.513,-1.787),(.60,-1.572)]],.018)
        for j,c in enumerate([ice,azure,navy,ice,azure]):
            a=.077+j*.095
            patch(c,[[top(s*(a+u+.024*sin(6*z)),z) for u in (0,.067)]
                 for z in steps(-.142+.069*j,1.236-.029*j,23)])
    for m,xmin,xmax,y,d in [(black,-.516,.516,.639,-2.002),(dark,-.484,.484,.372,-2.053)]:
        box(m,(0,y,d),(xmax-xmin,.152 if y>.5 else .292,.074),.031)
    for i in range(3):
        box(alloy,(0,.589+.044*i,-2.043),(.839,.011,.012))
    vw(lambda u,v,d:(-u,.633+v,-2.045-d),.093)
    for y in steps(.254,.487,9):
        box(skirt,(0,y,-2.092),(.871,.009,.008))
    lettering('POLO',.188,ice,lambda u,v:(-u,.357+v,-2.101),3,.004)
    pins(lambda s:top(s*.354,-1.657))
    lettering('Volkswagen',.137,ice,lambda u,v:top(-u,-.457+v*1.61,.016),2)
    # Roof number panel, roof vent and retaining clips.
    for m,x,z,length,h in [(ink,.247,.56,.654,.015),(ice,.231,.56,.625,.023),
                           (vermilion,.215,.348,.154,.031)]:
        patch(m,[[top(u,t,h) for u in steps(-x,x,10)] for t in steps(z-length/2,z+length/2,13)])
    lettering('WALES',.115,ice,lambda u,v:top(u,.352-v,.04),2)
    lettering('1',.479,ink,lambda u,v:top(u,.658-v,.032),2,.015)
    box(navy,(0,1.393,-.063),(.475,.131,.328),.05)
    box(black,(0,1.404,-.222),(.346,.066,.033),.011)
    box(ice,(0,.818,1.802),(.921,.173,.066),.031)
    vw(lambda u,v,d:(u,.826+v,1.839+d),.081)
    lettering('POLO',.093,black,lambda u,v:(u-.251,.827+v,1.842),2)
    box(ice,(0,.504,1.823),(1.327,.304,.157),.041)
    box(dark,(0,.484,1.906),(.459,.124,.026),.012)
    for s in sides:
        box(ice,(s*.413,.47,1.869),(.361,.199,.134),.039)
    lettering('14304',.066,ice,lambda u,v:(u,.484+v,1.923))


def beadlock(x,r):
    b.centre(r,6,black)
    b.lathe(black,[(x*t,r*h) for t,h in [(.71,.98),(.88,1.07),(1,1.05),(1,.94),(.905,.91),
             (.911,.73),(.984,.69),(.987,.52),(.679,.539)]],64)
    b.hoop(ink,x*.986,r*.682,r*.557,.019)
    for j in range(16):
        a=j*pi/8
        def ax(t,u):
            return (x*t,u*r*cos(a),u*r*sin(a))
        tube(alloy,ax(.979,.99),ax(1.031,.99),.009,6)
        if j%2:
            tube(dark,ax(.90,.805),ax(.928,.805),.033,14)
        else:
            tube(black,ax(.872,.306),ax(.921,.649),.028,8)
        a+=pi/16
        for y in [-1,1]:
            box(rubber,(y*x*.955,r*1.43*cos(a),r*1.43*sin(a)),(.032,.083,.057),.008,a)


def crawler(data):
    paint=b.paint
    # The donor spare faces out along X. Tilt it toward the roof of the cage.
    def spare(x,y,z):
        u,v,w=-(z+1.536)*.0434,(y-10.43)*.0434,(x-53.905)*.039
        return u,1.02+v*.699+w*.715,1.245-v*.715+w*.699
    part(data,45,rubber,spare)
    part(data,44,black,spare)
    # Carry the alternating shoulder blocks over to the canted spare.
    for j in range(26):
        for side in sides:
            def tread(radius,depth,a):
                t=2*pi*(j+a+.18*side)/26
                v=radius*sin(t)
                return (radius*cos(t),1.02+.699*v+.715*depth,1.245-.715*v+.699*depth)
            rings(rubber,[[tread(r,side*d,a+k) for r,a in [(.498,-.29),(.552,-.25),
                (.552,.24),(.498,.3)]] for d,k in [(0,0),(.096,.16),(.151,.11)]])
            rings(rubber,[[tread(r,side*d,a) for d,a in [(.121,-.26),(.168,-.21),
                (.168,.2),(.121,.24)]] for r in [.42,.51]])
    def seat(x,y,z):
        return (z+2.026)*.037,.124+y*.039,(x-6)*.039
    for i in (91,92,93,94,96,97,98,99,100,103,104,107,108,109,110):
        part(data,i,black if i>94 else alloy,seat)
    box(black,(0,.138,0),(1.51,.132,1.43),.039)
    box(alloy,(0,.058,0),(.967,.05,1.422),.022)
    box(black,(0,.697,-.613),(1.572,.236,.249),.049)
    box(black,(0,.692,1.372),(1.598,.115,1.407),.038)
    for s in sides:
        box(black,(s*.405,.096,0),(.129,.17,3.99),.022)
        for d in sides:
            for f in sides:
                tube(black,(s*.405,.143,d*b.base+f*.322),(s*.49,b.tower,d*b.base),.046)
            tube(alloy,(s*.49,b.tower,d*b.base-.084),(s*.49,b.tower,d*b.base+.084),.07)
        # Aluminium side sheet, chamfered wheel cutouts, belt rail and sill.
        slab(paint,[(s*.821,y,z) for y,z in [(.139,-.631),(.192,-.699),(.536,-.825),
             (.716,-.927),(.741,-1.986),(.823,-2.014),(.885,-1.851),(.916,-.719),
             (.852,-.633),(.852,2.043),(.582,2.105),(.58,2.049),(.714,1.935),
             (.726,1.01),(.691,.911),(.194,.724),(.142,.638)]],(s*.052,0,0),.017)
        rail(black,[(s*.865,y,z) for y,z in [(.213,-.715),(.668,-.902),(.724,-.97),(.724,-1.979)]],.019)
        rail(black,[(s*.87,y,z) for y,z in [(.196,.739),(.694,.927),(.719,1.089),(.721,1.95),(.585,2.077)]],.019)
        rail(black,[(s*.865,.161,-.645),(s*.905,.146,-.553),(s*.905,.146,.56),(s*.858,.154,.681)],.031)
        tube(black,(s*.806,.842,-.648),(s*.811,.842,2.046),.019)
        # Exposed black cage behind the silver windshield and an open cockpit.
        rail(black,[(s*.772,.807,-.684),(s*.703,1.464,-.353),(s*.698,1.463,.604),
                    (s*.715,.844,1.52),(s*.741,.722,1.729)],.034)
        tube(black,(s*.695,1.435,.571),(s*.744,.296,.561),.035)
        tube(black,(s*.715,.846,.578),(-s*.691,1.415,.589),.026)
        tube(black,(s*.713,.818,.577),(s*.691,1.161,1.05),.024)
        tube(black,(s*.727,.788,1.474),(s*.454,.792,1.657),.027)
        slab(paint,[(s*x,y,z) for x,y,z in [(.766,.856,-.78),(.769,.814,-.665),
             (.694,1.471,-.313),(.707,1.516,-.397)]],(s*.061,0,0),.012)
        # Mirror, latches, door hinges and captive body clips.
        rail(black,[(s*.839,.866,-.621),(s*.953,.866,-.616),(s*.953,.991,-.64)],.025)
        box(black,(s*1,.994,-.641),(.192,.157,.109),.024)
        box(silver,(s*1,.994,-.581),(.161,.127,.016),.007)
        box(black,(s*.897,.775,-.19),(.048,.043,.166),.017)
        for y,z in [(.718,-.602),(.396,-.602)]:
            box(black,(s*.888,y,z),(.045,.093,.132),.011)
            tube(alloy,(s*.909,y,z),(s*.923,y,z),.026,8)
        for z,y in [(.244,.282),(-.103,.777),(1.05,.801),(1.987,.802)]:
            tube(black,(s*.863,y,z),(s*.894,y,z),.023,8)
            tube(alloy,(s*.89,y,z),(s*.904,y,z),.011,6)
        for z in [-.29,.527]:
            tube(black,(s*.631,1.493,z),(s*.631,1.541,z),.018,8)
        # Slots in the high bucket seat backs.
        for x in [.32,.46]:
            box(alloy,(s*x,1.075,.483),(.098,.063,.046),.014)
    for y,z in [(1.445,-.326),(1.438,.57),(.809,1.594),(.689,1.946)]:
        tube(black,(-.705,y,z),(.705,y,z),.036)
    box(paint,(0,1.494,-.386),(1.513,.069,.099),.021)
    box(paint,(0,.881,-.729),(1.642,.092,.173),.019)
    box(paint,(0,1.49,.135),(1.444,.041,1.01),.017)
    box(black,(0,1.46,.135),(1.468,.029,1.04),.013)
    tube(black,(.475,1.457,.705),(.475,1.599,.716),.019)
    # Rolled bonnet with raised centre, twin ducts and retaining catches.
    def cap(z):
        return .873+.048*(z+2.036)
    rings(paint,[[(s*x,cap(z)-h,z) for s in sides for x,h in
        (row if s<0 else reversed(row))]
        for row in [[(.837,.136),(.866,.088),(.851,.042),(.786,.015),(.552,.009),
                     (.487,0),(.415,-.046),(.22,-.06)]]
        for z in [-2.046,-1.93,-1.329,-.772,-.684]],.014)
    for s in sides:
        patch(ink,[[(s*x,cap(z)+.065,z) for x in steps(a,c,7)] for z,a,c in [
            (-1.859,.246,.286),(-1.733,.204,.368),(-1.41,.204,.419),(-1.302,.275,.416)]])
        for i in range(4):
            z=-1.695+i*.083
            box(black,(s*.318,cap(z)+.075,z),(.18,.022,.029),.006,.15)
        box(black,(s*.454,.966,-1.046),(.091,.058,.254),.016)
        box(alloy,(s*.454,.999,-1.046),(.047,.018,.151),.008)
        tube(black,(s*.795,.754,-2.025),(s*.797,.97,-1.908),.041,8)
        box(black,(s*.795,.948,-1.955),(.106,.125,.094),.009,-.514)
        tube(alloy,(s*.79,.856,-1.996),(s*.866,.856,-1.996),.028,8)
    # Slotted front with swept brows and two amber auxiliary lamps.
    slab(paint,[(x,y,-2.077) for x,y in [(-.769,.448),(-.819,.741),(-.713,.874),
        (.713,.874),(.819,.741),(.769,.448),(.605,.345),(-.605,.345)]],(0,0,.164),.034)
    box(black,(0,.547,-2.082),(1.055,.367,.05),.022)
    for i in range(-5,6):
        x=i*.09
        h=.761-.123*max(0,abs(i)-4)
        slab(silver,[(x-.019,.391,-2.118),(x+.019,.391,-2.118),
             (x*.843+.018,h,-2.118),(x*.843-.018,h,-2.118)],(0,0,.052),.005)
    rail(paint,[(-.609,.559,-2.109),(-.363,.777,-2.11),(.363,.777,-2.11),(.609,.559,-2.109)],.039)
    for s in sides:
        for m,r,z in [(black,.131,-2.098),(chrome,.113,-2.117),(led,.087,-2.134),(glass,.071,-2.143),(led,.059,-2.152)]:
            tube(m,(s*.636,.689,z+.025),(s*.636,.689,z),r,26)
        rail(paint,[(s*.47,.765,-2.159),(s*.706,.826,-2.159),(s*.759,.797,-2.145)],.021)
        for m,r,z in [(alloy,.061,-2.094),(amber,.046,-2.116)]:
            tube(m,(s*.641,.493,z+.035),(s*.641,.493,z),r,16)
    for s in sides:
        rail(black,[(s*.364,.505,-2.269),(s*.514,.353,-2.237),(s*.604,.282,-2.236)],.022)
        tube(black,(s*.405,.28,-2.227),(s*.405,.356,-2.063),.027)
    box(black,(0,.245,-2.129),(1.44,.161,.322),.039)
    rail(black,[(-.685,.274,-2.263),(-.704,.468,-2.278),(-.394,.513,-2.281),
         (0,.543,-2.283),(.394,.513,-2.281),(.704,.468,-2.278),(.685,.274,-2.263)],.034)
    for i in range(-3,4):
        tube(black,(i*.151,.276,-2.216),(i*.151,.334,-2.216),.056,10)
    box(black,(0,.316,2.083),(1.549,.147,.273),.043)
    box(paint,(0,.581,2.044),(1.656,.517,.089),.024)
    for s in sides:
        box(ruby,(s*.674,.616,2.112),(.168,.206,.069),.023)
        box(red,(s*.674,.638,2.151),(.137,.098,.024),.009)
    box(black,(0,.571,2.1),(.498,.145,.038),.013)
    lettering('H12Y+',.115,ice,lambda u,v:(u,.571+v,2.125))


c3_red = material('Citroën rally red','bf1222',.255,.255)


def c3_wheel(finish):
    """Twelve channelled spokes and the cross-cut shoulder of the rally tyre."""
    x,r=b.tw,b.rim
    b.hoop(finish,.971*x,1.009*r,.942*r,.009,64)
    b.hoop(silver,1.007*x,.953*r,.935*r,.004,64)
    b.hoop(finish,.977*x,.351*r,.277*r,.014,40)
    for j in range(12):
        a=2*pi*j/12
        def point(depth,u,offset):
            return (x*depth,r*(u*cos(a)-offset*sin(a)),r*(u*sin(a)+offset*cos(a)))
        rings(finish,[[point(d+h,u,k*w) for k,h in [(-1,-.212),(-1,-.036),(-.8,0),
                   (-.46,0),(-.27,-.018),(.27,-.018),(.46,0),(.8,0),(1,-.036),(1,-.212)]]
                   for u,w,d in [(.253,.067,.94),(.365,.059,.991),(.65,.052,.999),
                                 (.866,.054,.981),(.964,.081,.974)]])
    for j in range(48):
        a=j*pi/24
        # Carve a dark break across the rounded outer shoulder. The rolling
        # radius is set by the original tyre, not these rubber blocks.
        rings(rubber,[[((x*u),(b.r-v)*cos(a+da),(b.r-v)*sin(a+da))
              for u,v in [(.858,.01),(.89,.003),(.967,.014),(1.011,.037),
                          (1.008,.047),(.983,.048),(.942,.025)]]
              for da in [-.044,.044]])


def c3_contour(u):
    # A rounded rectangle with a long tangential transition toward each corner.
    return (1 if u>0 else -1)*abs(u)**.665


def c3_form():
    """Carry the same curves through the shell, glazing, seals and graphics.

    Work in ground coordinates. Keep the wheel arch returns and the bottom
    of the inner tub fixed. The metal rolls under the sill and narrows
    towards the waist, then flares over each wheel.
    """
    for vert in b.bm.verts:
        x,z,y=vert.co
        z=-z
        a=abs(x)
        side=1 if x>=0 else -1
        glass=ease((y-.935)/.457)
        crown=ease((y-.783)/.595)
        door=ease((.96-abs(z))/.37)
        ends=ease((-z-1.711)/.24)+ease((z-1.697)/.16)
        # Tip the nose and tuck the upper tail into the rear window.
        f=ease((-z-1.665)/.35)
        t=ease((z-1.68)/.197)
        bend=a*a*(.057+.152*a**4)
        dz=f*(bend+.058*ease((y-.482)/.308)+.037*ease((.367-y)/.16))
        dz-=t*(bend+.065*ease((y-.752)/.249)+.052*ease((.398-y)/.197))
        # A shallow arch also sweeps back the base of the windshield.
        dx=-(.031*ease((.46-y)/.274)+.014*ease((y-.566)/.229))*door
        dx+=.011*door*ease((y-.638)/.176)
        dx-=.029*ease((y-.718)/.237)*(1-glass)
        dx-=.046*ends*ease((y-.569)/.295)
        dx-=.024*ends*ease((.468-y)/.207)
        dx+=.022*sin(pi*glass)*ease((1.7-abs(z))/.429)
        # Roof shoulders, raked A pillars, rising belt-line and curved hatch.
        dz+=glass*(.179*ease((z-.456)/.893)+.083*ease((.069-z)/.486))
        dz-=.063*sin(pi*glass)*ease((-z-.064)/.341)
        dz+=.062*sin(pi*glass)*ease((z-.786)/.557)
        dy=.054*ease((z+.348)/1.789)*ease((y-.575)/.411)*(1-glass)
        dy-=.043*ease((-z-1.416)/.714)*ease((y-.342)/.546)
        dy-=.036*ease((-z+.085)/.62)*crown
        dy-=.027*ease((z-.61)/.723)*crown
        dy-=.025*ease((a-.363)/.284)*crown
        dy+=.022*sin(pi*glass)*ease((z-.343)/.777)
        # The wing has its own camber and chord. Move the supporting ends
        # with it without bending the centre of the foil.
        wing=ease((z-1.362)/.19)*ease((y-1.235)/.136)
        dz=mix(dz,.042,wing)
        dy=mix(dy,0,wing)
        vert.co=(x+side*dx*ease((a-.47)/.34),-z-dz,y+dy)


def citroen(data):
    paint=b.paint
    f,t=-2.043,1.936
    arch=.396

    def width(z):
        flare=ease(1-abs(abs(z)-1.27)/.712)
        return .842+.105*flare-.006*ease((abs(z)-1.7)/.32)

    def shoulder(z):
        return .967-.173*ease((-z-.899)/1.31)+.019*ease((z-.471)/1.288)

    def bonnet(x,z):
        return shoulder(z)+.034-.062*x*x+.015*ease((abs(x)-.393)/.115)

    def front(z,x):
        return z+.149*x*x*ease((-z-1.71)/.333)-.113*x*x*ease((z-1.721)/.215)

    def section(z):
        w,h=width(z),shoulder(z)
        gap=abs(abs(z)-1.27)
        edge=b.r+sqrt(max(0,arch**2-gap**2)) if gap<=arch else .184
        depth=ease((z+.937)/.154)*ease((1.189-z)/.17)
        # Keep the rolled shoulder tangent to the bonnet all the way to the
        # nose, including at the crest of the arch.
        lip=min(.127,(h-edge)*.525)
        y0=h-lip
        row=[(.463,.233),(.494,.257),(.513,max(.274,edge+.029)),
             (w-.058,edge+.009),(w-.023,edge+.006),(w-.008,edge+.026),
             (w-.005,mix(edge,y0,.465)),(w,mix(edge,y0,.839)),(w,y0),
             (w-.003,h-lip*.701),(w-.011,h-lip*.463),(w-.025,h-lip*.261),
             (w-.045,h-lip*.111),(w-.073,h-lip*.014),(w-.098,h+.006),
             (.719,bonnet(.719,z)),(.697,bonnet(.697,z)-.036*depth),
             (.675,mix(bonnet(.675,z),.281,depth))]
        row.extend((x,mix(bonnet(x,z),.281,depth)) for x in [.604,.531,.484,.439,.388,.302,.201,.115,.04])
        return [(s*x,y,front(z,x)) for s in sides for x,y in (row if s<0 else reversed(row))]

    stations=steps(f,t,74)
    for s in sides:
        stations.extend(s*1.27+arch*cos(a) for a in steps(.001,pi-.001,30))
        stations.extend([s*1.27-arch-.005,s*1.27+arch+.005])
    rings(paint,[section(z) for z in sorted(stations)])
    box(black,(0,.211,0),(.964,.064,3.737),.019)
    cut_paint((0,-1,0),[-.863],lambda x,y,z:c3_red if z>-.863 and x>.691 else None)
    # Original C3 cabin and curved front glass.
    def cabin(x,y,z):
        return (x-.009)*.778,.845+.824*y,-z*.815
    for m,ids in [(black,[4,6,7,13,14,103,104,110,111]),(silver,[8,12,105,106,112,113])]:
        for i in ids:
            part(data,i,m,cabin)

    def wind(x,y,z):
        return x-.008,.806+.904*y,.039-z*.907

    part(data,33,window,wind)
    for i in (0,1):
        part(data,i,black,lambda x,y,z:(x,.868+y*.831,-z*.824))

    def side(s,h,z):
        # Arch the upper window line down at both ends.
        v=.062*ease((z-.67)/.514)+.047*ease((.06-z)/.486)
        return (s*(.792-.147*h+.026*sin(pi*h)),.972+(.43-v)*h,z)

    for s in sides:
        for mat,i in [(black,74),(black,75),(silver,76)]:
            part(data,i,mat,lambda x,y,z:(-s*(x+.083),.844+y*.855,-.542-(z-.632)*1.133))
        rail(ink,[(s*.812,.946,-.524),(s*.833,1.021,-.556),(s*.895,1.056,-.581)],.022)
        front_edge=lambda h:-.95+.54*h**1.16+.156*h**7
        rear_edge=lambda h:1.359-.154*h-.205*h**7
        for left,right in [(front_edge,lambda h:.094+.066*h),(lambda h:.15+.066*h,rear_edge)]:
            rows=[[side(s,h,mix(left(h),right(h),u)) for u in steps(0,1,15)] for h in steps(0,1,17)]
            patch(window,rows)
            for j in [0,-1]:
                rail(ink,rows[j],.014)
                rail(black,[r[j] for r in rows],.015)
        for m,left,right in [(black,lambda h:-1.049+.63*h,front_edge),
                (black,lambda h:.091+.066*h,lambda h:.157+.066*h),
                (c3_red,rear_edge,lambda h:1.761-.526*h)]:
            patch(m,[[side(s,h,mix(left(h),right(h),u)) for u in steps(0,1,8)] for h in steps(0,1,18)])
        rail(black,[(s*(.775-.154*h),.976+.398*h,-1.021+.611*h) for h in steps(0,1,18)],.034)
        rail(black,[(s*.79,.967,z) for z in steps(-1.014,1.367,23)],.017)
        rail(c3_red,[side(s,h,1.754-.519*h) for h in steps(0,1,14)],.031)
        # Continuous rubber reveal beneath the painted roof and over the belt.
        patch(ink,[[(x+s*.012,y,z) for z in steps(-.292,1.063,27)
                  for x,y,_ in [side(s,h,z)]] for h in [.941,.975,1,1.017]])
        rail(ink,[(x+s*.007,y,z) for z in steps(-.31,1.062,23)
             for x,y,_ in [side(s,.962,z)]],.009)
        patch(ink,[[side(s,h,z) for z in steps(-.919,1.35,24)] for h in [-.046,.017]])
        # Rolled wheel arch returns and a satin inner edge.
        for ax in [-1.27,1.27]:
            rings(paint if ax<0 else c3_red,[
                [(s*(width(z)+dx),b.r+radius*sin(a),z)
                 for radius,dx in [(arch,-.014),(arch,.009),(arch+.007,.018),
                     (arch+.018,.02),(arch+.039,.015),(arch+.053,.006),(arch+.076,-.014)]
                 for z in [ax+radius*cos(a)]] for a in steps(0,pi,40)])
            rail(ink,[(s*(width(z)+.01),b.r+arch*sin(a),z)
                 for a in steps(0,pi,38) for z in [ax+arch*cos(a)]],.006)
            slab(skirt,[(s*x,y,ax+arch+.029) for x,y in [(.718,.36),(.914,.36),(.912,.158),
                 (.891,.129),(.719,.135)]],(0,0,.014),.004)

        def flank(z,y,d=.003):
            return (s*(width(z)+d),y,z)

        for m,y,h,a,c,d in [(ink,.496,.228,-.753,.693,.002),(black,.494,.204,-.731,.658,.004),
                            (ice,.795,.157,-.768,-.076,.002),(ink,.795,.143,-.761,-.084,.004)]:
            patch(m,[[flank(z,y+v*h,d) for z in steps(a+.052*abs(2*v)**4,c-.052*abs(2*v)**4,21)]
                  for v in steps(-.5,.5,11)])
        for text,size,z,y in [('C3 WRC',.092,-.418,.802),('TOTAL',.104,-.486,.659),
                               ('CITROËN',.107,-.144,.496),('Abu Dhabi',.164,.687,.827)]:
            lettering(text,size,ice,lambda u,v:flank(z-s*u+.126*v,y+v,.012),3,.001)
        rail(ink,[flank(.157+.035*y-.037*ease((.398-y)/.126),y,.009) for y in steps(.257,.963,22)],.004)
        rail(ink,[flank(-.806+.072*ease((y-.653)/.32),y,.008) for y in steps(.266,.963,18)],.004)
        # Recessed handle, dark side pods and tapered sill with gold pinstripe.
        rings(black,[[flank(z,.798+.021*sin(a)*k,.014+.018*cos(a)*k) for a in steps(0,2*pi,12)[:-1]]
                     for z,k in [(-.071,.27),(-.058,.85),(-.031,1),(.061,1),(.103,.61),(.107,.21)]])
        rings(skirt,[[(s*(width(z)+x*k),y,z) for x,y in [(-.043,.166),(.024,.156),(.055,.178),
                   (.061,.219),(.047,.243),(-.044,.247)]]
                   for z in steps(-.867,.847,30) for k in [.778+.216*cos(z*1.9)]])
        rail(gold,[flank(z,.247,.041) for z in steps(-.798,.797,28)],.006)
        # The rocker motif fades into the front fender. Keep its marks
        # flush to the door, under the Airbump appliqué.
        for j in range(5):
            for k in range(10-j):
                z=-.775+j*.026
                y=.292+.032*k
                if y>.37 and j>1:
                    continue
                tube(alloy,flank(z,y),flank(z,y,.006),.01-.001*j,6)

    patch(window,[[(u*(.79-.146*h),.985+.369*h,1.757-.521*h+.073*(1-u*u)) for u in steps(-1,1,22)]
                 for h in steps(0,1,16)])
    c3_roof()
    c3_bonnet(bonnet,front)
    citroen_lights()
    c3_form()


def c3_roof():
    def height(x,z):
        return 1.456-.038*(x/.684)**4-.036*((z-.38)/.923)**4
    def edge(z):
        return .683-.045*((z-.399)/.87)**6
    def skin(x,z,h=0):
        return (x,height(x,z)+h,z+(.092*ease((z-.932)/.36)-.084*ease((-.25-z)/.17))*(1-(x/.68)**2))

    # A wrapped edge replaces the separate flat roof panel.
    rings(ice,[[skin(x,z,h) for x,h in profile] for z in steps(-.41,1.246,35)
            for w in [edge(z)] for profile in [[(-w+.027,-.05),(-w,-.036),(-w,-.017),(-w+.004,-.005)]
            +[(x,0) for x in steps(-w+.019,w-.019,24)]
            +[(w-.004,-.005),(w,-.017),(w,-.036),(w-.027,-.05),(0,-.06)]]])
    patch(c3_red,[[skin(x,z,.004) for x in steps(-w,w,22)]
          for z in steps(-.18,1.213,33) for w in [.19+.299*sin((z+.18)*2.245)**.72]])
    lettering('TOTAL',.196,ice,lambda u,v:skin(u,.529-v,.009),3,.004)
    # Tapered ram-air scoop, open front and feathered trailing edge.
    rings(ice,[[(x,height(x,z)+d*h,z) for x,d in [(-w,-.28),(-w,.51),(-.91*w,.88),
        (-.66*w,1),(0,1.03),(.66*w,1),(.91*w,.88),(w,.51),(w,-.28)]]
        for z,w,h in [(-.318,.142,.083),(-.304,.155,.091),(-.265,.161,.096),
                      (-.165,.159,.085),(-.069,.144,.056),(.037,.097,.018),(.058,.065,.003)]])
    slab(dark,[(x,1.476+y,-.32) for x,y in [(-.115,-.018),(-.109,.021),(-.091,.027),
        (.091,.027),(.109,.021),(.115,-.018)]],(0,0,.012),.005)
    # A curved airfoil with swept endplates and two blade supports.
    for s in sides:
        slab(ink,[(s*x,y,z) for x,y,z in [(.507,1.293,1.314),(.501,1.507,1.572),
             (.534,1.513,1.689),(.543,1.315,1.499),(.54,1.211,1.404)]],(s*.034,0,0),.009)
        slab(black,[(s*.74,y,z) for y,z in [(1.297,1.416),(1.498,1.573),(1.539,1.651),
            (1.554,1.778),(1.531,1.838),(1.432,1.92),(1.39,1.91),(1.376,1.774),
            (1.283,1.549)]],(s*.024,0,0),.01)
    for y,z,k in [(1.523,1.733,1),(1.363,1.677,.758)]:
        rings(black,[[(x,y+v*k-.042*(x/.75)**6,z+l*k-.062*(x/.75)**4)
                    for v,l in [(-.011,-.138),(.009,-.126),(.02,-.059),(.029,.107),
                                (.034,.136),(.019,.142),(-.012,.059),(-.024,-.082)]]
                    for x in steps(-.749,.749,24)])
    rail(black,[(x,1.355,-.416-.091*(1-x*x)) for x in steps(-.62,.62,24)],.036)
    rail(material('Rally green','42c95c'),[(x,1.334,-.451-.091*(1-x*x)) for x in steps(-.599,.599,24)],.006)


def c3_bonnet(bonnet,front):
    def hood(x,z,d=.005):
        return (x,bonnet(x,z)+d,front(z,x))
    for m,start,end in [(c3_red,-2.045,-1.619),(ice,-1.619,-1.138)]:
        patch(m,[[hood(x,z) for x in steps(-w,w,28)] for z in steps(start,end,17)
                 for w in [.563+.06*ease((z+1.763)/.597)-.054*ease((-z-1.921)/.128)]])
    for s in sides:
        # Carbon bonnet scoops with inset slats that follow the pitch of the bonnet.
        strip=[(-1.983,.542,.568),(-1.925,.505,.639),(-1.791,.488,.686),
               (-1.603,.515,.712),(-1.342,.563,.693),(-1.223,.608,.659)]
        for m,w,d in [(c3_red,.019,.009),(ink,0,.015)]:
            patch(m,[[hood(s*x,z,d) for x in steps(a-w,c+w,9)] for z,a,c in strip])
        for i in range(10):
            z=-1.853+.046*i
            rail(black,[hood(s*x,z+.041*(x-.613),.021) for x in steps(.525+i*.005,.663,5)],.006,5)
        rail(ink,[hood(s*x,z,.012) for z,x in [(-2.037,.482),(-1.943,.555),(-1.704,.685),
             (-1.458,.707),(-1.216,.672),(-1.133,.617)]],.005)
        x=.391*s
        h=bonnet(x,-1.628)
        tube(black,(x,h,-1.628),(x,h+.05,-1.628),.021,12)
        tube(ink,(x,h+.009,-1.628),(x,h+.025,-1.628),.046,18)
        rail(black,[hood(x,-1.622-.043*j,.037-.004*j) for j in range(6)],.009)
    lettering('TOTAL',.178,ice,lambda u,v:hood(-u,-1.873+v,.014),3,.004)
    lettering('Abu Dhabi',.133,ink,lambda u,v:hood(-u+.13*v,-1.53+v,.015),3)


def citroen_lights():
    def nose(x,y,h=0):
        curve=.149*x*x+.012*ease((abs(x)-.673)/.144)
        return (x,y,-2.083+curve+h+.025*((y-.498)/.291)**2)
    def band(m,rows,h):
        patch(m,[[nose(x,y,h) for x in steps(-w,w,28)] for y,w in rows])

    # Shoulder radius and bumper lip are carried through to the corners.
    rings(b.paint,[[nose(x,h,d+.099*(max(0,abs(x)-.769)/.103)**2) for h,d in [(.21,.025),(.242,.006),(.33,0),(.473,0),
            (.581,0),(.651,0),(.731,0),(.764,.003),(.787,.009),(.807,.021),
            (.817,.04),(.817,.063),(.718,.106),(.216,.094)]]
            for x in steps(-.866,.866,54)])
    rings(black,[[nose(x,y,d+.047*ease((abs(x)-.729)/.17)) for y,d in
        [(.144,-.116),(.151,-.128),(.193,-.128),(.208,-.114),(.216,-.034),(.229,.041),(.149,.08)]]
        for x in steps(-.904,.904,42)])
    band(gold,[(.254,.41),(.263,.44),(.292,.455),(.521,.438),(.554,.43),(.579,.387)],-.008)
    band(dark,[(.263,.41),(.272,.432),(.294,.447),(.519,.43),(.547,.422),(.571,.384)],-.012)
    # Slender upper lamp strip, double chevrons and a narrow body-colour reveal.
    patch(ink,[[nose(x,y+.033*(x/.74)**4,-.009) for x in steps(-w,w,32)]
          for y,w in [(.647,.469),(.652,.666),(.661,.741),(.695,.771),(.715,.75),(.738,.477)]])
    patch(c3_red,[[nose(x,y,d) for x in steps(-w,w,25)]
          for y,w,d in [(.783,.403,-.006),(.796,.49,-.005),(.812,.518,.004),(.834,.521,.024),(.834,.513,.048)]])
    for y in (.669,.71):
        rail(chrome,[nose(x,y+.055*max(0,1-abs(x)/.117)+.026*(x/.75)**4,-.022)
                     for x in steps(-.588,.588,42)],.009,8)

    def lens(m,project,x,y,w,h,d,offset=0):
        # Several concentric loops keep the glass tangent to the underlying panel.
        def ring(k):
            return [project(x+w*k*c3_contour(cos(a)),y+h*k*c3_contour(sin(a))
                            +offset*k*c3_contour(cos(a)),d+.005*(1-k*k))
                    for a in steps(0,2*pi,36)[:-1]]
        patch(m,[row+[row[0]] for k in [.001,.25,.5,.75,1] for row in [ring(k)]])

    for s in sides:
        def front(x,y,d):
            return nose(s*x,y,-d)
        rail(silver,[front(x,.699+.032*((x-.482)/.269)**2,.023) for x in steps(.48,.74,15)],.007)
        rail(silver,[front(x,.659+.039*((x-.484)/.266)**2,.016) for x in steps(.441,.747,16)],.006)
        for x in [.568,.611,.654,.697]:
            tube(led,front(x,.695,.024),front(x+.013,.714,.023),.005,6)
        for m,r,h in [(c3_red,1.116,.007),(ink,.978,.014),(glass,.876,.019)]:
            lens(m,front,.654,.537,.138*r,.093*r,h,.011)
        lens(chrome,front,.689,.535,.068,.049,.026)
        lens(black,front,.689,.535,.062,.041,.031)
        lens(led,front,.692,.545,.046,.017,.037)
        rail(led,[front(x,h,.038) for x,h in [(.622,.49),(.613,.499),(.613,.553),(.622,.57),(.644,.576)]],.006)
        for m,a,c,y0,y1,d in [(c3_red,.467,.748,.235,.419,.012),
                               (gold,.482,.585,.255,.395,.016),(ink,.489,.577,.262,.389,.021)]:
            patch(m,[[front(x,y,d) for x in steps(a+k,g-k,9)] for y,g,k in
                  [(y0,c-.021,.013),(y0+.016,c-.017,0),(y1-.022,c,0),(y1,c,.016)]])
        # Winglets sweep out of the bumper corner, each with a turned-up outer edge.
        for y in [.231,.333]:
            rings(black,[[front(x,y+v+dy,d) for x,dy in [(a,-.004),(c,0),(c,.018),(c-.017,.009),(a,.009)]]
                  for a,c,v,d in [(.72,.751,0,.016),(.749,.824,.009,.029),
                     (.752,.879,.051,.038),(.817,.901,.119,.009),(.834,.902,.152,-.038)]])
        lens(ice,front,.637,.34,.019,.026,.017)
        lens(c3_red,front,.637,.34,.012,.017,.025)
    for text,y,size,m in [('Abu Dhabi',.496,.095,ice),('C I T R O Ë N',.39,.091,ice),('R A C I N G',.302,.051,silver)]:
        lettering(text,size,m,lambda u,v:nose(-u,y+v,-.024),3)
    rail(silver,[nose(x,.224,-.01) for x in steps(-.442,.442,26)],.004)
    lettering('CITROËN',.038,ice,lambda u,v:nose(-u,.227+v,-.045),2)

    def rear(x,y,d=0):
        return (x,y,1.96-.119*x*x+d)
    def bumper(x):
        recess=.073*ease((.346-abs(x))/.106)
        return [rear(x,y,d-recess*k) for y,d,k in [(.274,.002,0),(.312,.018,0),(.359,.031,0),
            (.381,.035,.884),(.402,.038,1),(.496,.041,1),(.537,.041,.91),
            (.572,.038,.244),(.604,.033,0),(.629,.021,0),(.645,.009,0),(.655,-.019,0),
            (.561,-.139,0),(.265,-.111,0)]]
    rings(c3_red,[bumper(x) for x in steps(-.826,.826,64)])
    rings(skirt,[[rear(x,y,d) for y,d in [(.167,-.02),(.202,.016),(.269,.033),(.307,.026),
                (.333,.016),(.327,-.147),(.174,-.211)]] for x in steps(-.801,.801,30)])
    rings(ink,[[rear(x,y,d) for y,d in [(.868,-.022),(.892,.001),(.941,.002),
               (.976,-.029),(.981,-.063),(.907,-.092)]] for x in steps(-.791,.791,34)])
    box(dark,(0,.442,1.94),(.491,.134,.024),.009)
    lettering('C3 WRC',.081,ice,lambda u,v:(u,.446+v,1.957))
    lettering('C I T R O Ë N',.067,chrome,lambda u,v:rear(u,.68+v,-.014))
    for s in sides:
        # Tucked return below the side lights.
        rail(ink,[(s*x,y,z) for x,y,z in [(.827,.304,1.82),(.822,.364,1.85),
                  (.815,.482,1.853),(.807,.628,1.85)]],.007)
        def tail(x,y,d):
            return rear(s*x,y,d)
        lens(ruby,tail,.642,.404,.091,.017,.043,.005)
        lens(red,tail,.642,.404,.08,.008,.051,.005)
        lens(ink,tail,.616,.77,.215,.118,.001,.019)
        lens(ruby,tail,.616,.77,.207,.107,.01,.019)
        rail(red,[tail(.616+.167*c3_contour(cos(a)),.771+.071*c3_contour(sin(a))
                  +.016*cos(a),.025) for a in steps(.239,2*pi-.396,37)],.014)
        lens(red,tail,.605,.771,.088,.016,.024,.006)
        for x in [.168,.31,.443]:
            slab(skirt,[(s*x,y,z) for y,z in [(.143,1.791),(.142,1.925),(.194,2.011),
                        (.286,1.992),(.279,1.79)]],(s*.019,0,0),.005)
    for v in [.748,.795]:
        rail(chrome,[rear(x,y,-.014) for x,y in [(-.108,v),(0,v+.047),(.108,v)]],.011)



def save_source(camera, rig, span, series='mjx'):
    """Editable version of the pre-export mesh, with a separate studio collection."""
    import bpy
    from mathutils import Vector
    scene, key = b.scene, b.key
    target = Vector((0,0,.685 if b.road else 1.02))
    # Keep vehicle axes aligned for editing. Orbit only the camera.
    angle = rig.rotation_euler.z
    rig.rotation_euler.z = 0
    camera.data.type = 'PERSP'
    camera.data.lens = 62
    distance = span*camera.data.lens/camera.data.sensor_width
    camera.location = target+distance*Vector((sin(angle),cos(angle),.21))
    b.aim(camera,target)
    scene.render.resolution_x,scene.render.resolution_y = 1056, 508 if b.road else 632
    scene.render.filepath = '//'+key+'-preview.png'
    studio = b.add_collection('Studio')
    for obj in list(scene.collection.objects):
        studio.objects.link(obj)
        scene.collection.objects.unlink(obj)
        obj.hide_set(True)
    rig.empty_display_size = .12
    # Keep all four wheels linked, each caliper fixed, and split only the shell
    # into editable material batches without modifying the game export.
    body = bpy.data.objects[key+'_body']
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = body
    body.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.separate(type='MATERIAL')
    bpy.ops.object.mode_set(mode='OBJECT')
    for obj in list(b.collection.objects):
        if obj.name.startswith(key+'_body'):
            obj.name = key+' / '+obj.data.materials[0].name
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = bpy.data.objects[key+' / Paint_'+key]
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type != 'VIEW_3D':
                continue
            view = area.spaces.active
            view.shading.type = 'SOLID'
            view.shading.color_type = 'MATERIAL'
            view.shading.show_cavity = True
            view.overlay.show_relationship_lines = False
            view.region_3d.view_location = target
            view.region_3d.view_rotation = camera.rotation_euler.to_quaternion()
            view.region_3d.view_distance = span*1.27
    path = b.root/'assets/blender'/(key+'.blend')
    label=series.upper()+' credits'
    content=(b.root/'public'/(series+'-credits.txt')).read_text()
    credits=bpy.data.texts.new(label)
    credits.write(content)
    bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=True)
    # Reopen the saved file in background mode to verify the actual deliverable.
    bpy.ops.wm.open_mainfile(filepath=str(path))
    objects = bpy.context.scene.objects
    assert bpy.data.texts[label].as_string().strip()==content.strip()
    assert key+' / Paint_'+key in objects and bpy.context.scene.camera is not None
    assert all(key+'_'+part+str(i) in objects for i in range(4) for part in ('hub','caliper'))
    assert len({objects[key+'_hub'+str(i)].data for i in range(4)}) == 1
    print('Verified', path, len(objects), 'objects')
