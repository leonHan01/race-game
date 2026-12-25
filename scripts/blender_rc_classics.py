"""Bodywork for the MINI-Z 787B, TT-02 Delta, MF-01X Beetle and WPL D14.
Donor components and actual RC reference pages are listed in rc-sources.json.
All dimensions here use metres above the road, with the front at negative Z.
"""
import __main__ as b
from math import pi, sin, cos, sqrt, exp
import numpy as np
from __main__ import (piece, steps, patch, box, oval, tube, rail, rings, lettering,
                      material, dark, skirt, black, chrome, silver, alloy, window,
                      red, amber, ruby, led, glass, white, mix)
from blender_mjx import part, track_fit, surface, bucket, ice, ink, sides
from blender_rc import red_paint, blue, carbon, bronze, yellow

teal = material('Renown green','008950',.2,.28)
midnight = material('Martini navy','09204e',.18,.3)
aqua = material('Pale blue vinyl','46afe6',.16,.3)


def components(data, fit, groups):
    for mat,indices in groups:
        for i in indices:
            part(data,i,mat,fit)


def decal_surface(tree,s):
    def project(z,y,d=.01):
        p=tree.ray_cast((s*2,y,z),(-s,0,0))[0]
        x=abs(p.x) if p else 0
        return s*(max(b.track-.08,x)+d),y,z
    return project


def roundel(project,z,y,r):
    for mat,k,d in [(midnight,1,.015),(ice,.87,.019),(red_paint,.76,.022)]:
        patch(mat,[[project(z+k*r*rad*cos(t),y+k*r*rad*sin(t),d) for rad in [.001,.38,.73,1]]
                   for t in steps(0,2*pi,44)])
    patch(midnight,[[project(q,y+v,.028) for v in [-.049,0,.049]] for q in steps(z-r*1.17,z+r*1.17,18)])


def reflector(x,y,z,r,lens=silver):
    """Rolled chrome rim, recessed reflector and fluted lens facing the road."""
    for mat,k,start,end in [(ink,1,.46,0),(chrome,.91,.03,-.07),(carbon,.81,-.06,-.09)]:
        tube(mat,(x,y,z+r*start),(x,y,z+r*end),k*r,32)
    oval(lens,(x,y,z-r*.085),(.754*r,.754*r,.145*r),32)
    for k in range(-4,5):
        u=k*.15
        v=sqrt(.729**2-u*u)
        rail(chrome,[(x+r*u,y+r*t,z-r*(.09+.145*sqrt(1-(u*u+t*t)/.754**2)))
                     for t in steps(-v,v,6)],r*.013,5,normal=(1,0,0))
    oval(ice,(x-r*.23,y+r*.4,z-.203*r),(r*.245,r*.064,r*.029))


def delta(data):
    def fit(x,y,z):
        return track_fit(-x*1.097,y*1.033+.023,-(z+.007)*1.038)
    components(data,fit,[(b.paint,[1]),(skirt,[0,4,10]),(silver,[3,6,7,8]),
                         (window,[2]),(ice,[11]),(white,[13]),(red,[18]),(amber,[20])])
    # Recess the donor's accessory night stage lights behind the daytime fascia.
    for v in b.bm.verts:
        if v.co.y>2 and abs(v.co.x)<.48:
            v.co.y=2+.18*(v.co.y-2)
    tree=surface()
    for s in sides:
        bucket(s,.355,.285,.263)
        side=decal_surface(tree,s)
        # Martini stripes rise from the headlamps to the edge of the rear pillar.
        for j,mat in enumerate([midnight,aqua,blue,midnight,red_paint]):
            def stripe(z,v):
                front=b.ease((-z-.586)/.612)
                rear=b.ease((z-.453)/.946)
                band=(j+v)/5
                # Narrow the fan over each arch before projecting onto the paint.
                arch=b.ease((.49-abs(abs(z)-b.base))/.215)
                spread=(.143-.117*arch)*(front+rear)
                y=.787+.083*band-spread*(1-band)-.053*front+.012*rear
                return side(z,y,.013)
            patch(mat,[[stripe(z,v) for v in [0,.5,1]] for z in steps(-1.829,1.592,108)])
        for j,mat in enumerate([red_paint,midnight,blue,aqua]):
            patch(mat,[[side(.795+.086*j+.086*v+.542*t,1.315-.481*t,.009)
                        for v in [0,.48,1]] for t in steps(0,1,23)])
        roundel(side,.479,.611,.193)
        lettering('MARTINI',.092,ice,lambda u,v:side(.479-s*u,.61+v,.046),offset=.002)
        patch(ice,[[side(z,y,.012) for y in steps(.376,.778,9)] for z in steps(-.608,.006,19)])
        patch(ink,[[side(z,y,.018) for y in [.753,.822]] for z in steps(-.52,-.041,11)])
        lettering('RALLYE',.062,ice,lambda u,v:side(-.283-s*u,.787+v,.026),offset=.002)
        lettering('4',.401,ink,lambda u,v:side(-.282-s*u,.601+v,.029),offset=.012)
        lettering('MICHELIN',.064,ink,lambda u,v:side(-.282-s*u,.414+v,.027),offset=.002)
        for i,name in enumerate(['MAGNETI','MARELLI','WEBER','BILSTEIN']):
            lettering(name,.042,midnight,lambda u,v:side(-.697-s*u,.636-.062*i+v,.023),offset=.001)
        box(ink,(s*.593,.704,-2.054),(.462,.245,.116),.032)
        for x,r in [(.476,.094),(.692,.114)]:
            reflector(s*x,.704,-2.118,r)
        box(dark,(s*.652,.492,-2.09),(.273,.083,.037),.014)
        box(amber,(s*.727,.492,-2.113),(.132,.074,.015),.007)
        box(silver,(s*.594,.492,-2.113),(.101,.061,.015),.007)
        box(dark,(s*.643,.344,-2.087),(.151,.097,.03),.012)
        lettering('CARELLO',.044,ink,lambda u,v:(s*.652-u,.422+v,-2.095),offset=.002)
        box(b.paint,(s*.532,.458,1.938),(.536,.201,.125),.045)
        box(ruby,(s*.644,.753,1.906),(.281,.251,.08),.027)
        box(red,(s*.644,.752,1.95),(.258,.095,.021),.01)
        box(amber,(s*.644,.839,1.951),(.251,.056,.019),.009)
        # Join the wing to the roof rails and reinforce the return at the C post.
        rings(b.paint,[[(x,y,z) for z,y in [(1.18,1.398),(1.523,1.502),(1.63,1.452),(1.387,1.273)]]
                       for x in [s*.504,s*.544]],.013)
    box(b.paint,(0,.538,-2.006),(1.619,.545,.156),.055)
    # Divided trapezoid, fine mesh and painted grille surround.
    for s in sides:
        for mat,d,z in [(chrome,.015,-2.115),(red_paint,.008,-2.12),(ink,0,-2.123)]:
            outline=[(s*x,y,z) for x,y in [(.014-d,.609-d),(.332+d,.609-d),(.371+d,.797+d),
                                            (.052-d,.797+d),(.014-d,.73)]]
            b.slab(mat,outline,(0,0,.034),.004)
        for i in range(14):
            x=.032+.022*i
            tube(carbon,(s*x,.614,-2.125),(s*(x+.033),.789,-2.125),.003,5)
        for i in range(7):
            y=.63+.023*i
            tube(carbon,(s*.022,y,-2.125),(s*(.327+.004*i),y,-2.125),.003,5)
    for mat,k,z in [(chrome,1,-2.132),(midnight,.8,-2.137)]:
        b.slab(mat,[(x*k,.759+y*k,z) for x,y in [(-.055,.042),(.055,.042),(.043,-.018),
               (0,-.061),(-.043,-.018)]],(0,0,.02),.003)
    lettering('L',.064,ice,lambda u,v:(-u,.753+v,-2.14))
    box(dark,(0,.416,-2.091),(1.033,.231,.033),.015)
    for x in steps(-.429,.429,3):
        box(b.paint,(x,.415,-2.113),(.022,.234,.019),.006)
    for y in [.332,.373,.417]:
        box(b.paint,(0,y,-2.121),(1.094,.019,.017),.005)
    box(b.paint,(0,.278,-2.101),(1.172,.055,.068),.018)
    lettering('Fina Lubrificanti',.059,ink,lambda u,v:(-u,.28+v,-2.138),offset=.002)
    lettering('16V  integrale',.048,ink,lambda u,v:(-u,.552+v,-2.088),offset=.002)
    box(dark,(0,.454,1.967),(.554,.179,.033),.014)
    box(white,(0,.454,1.986),(.449,.108,.01),.005)
    lettering('DELTA',.071,midnight,lambda u,v:(u,.454+v,1.994))
    lettering('LANCIA',.053,ink,lambda u,v:(u-.336,.716+v,1.932),offset=.002)
    lettering('integrale',.053,ink,lambda u,v:(u+.327,.716+v,1.932),offset=.002)
    # White cap on the tilted rear wing.
    box(b.paint,(0,1.448,1.344),(1.144,.061,.41),.022,-.183)
    box(b.paint,(0,1.503,1.589),(1.438,.114,.159),.026,-.202)
    lettering('MARTINI RACING',.109,ink,lambda u,v:(-u,1.51+v,1.498),offset=.003)
    lettering('MARTINI RACING',.104,ink,lambda u,v:(u,1.506+v,1.676),offset=.003)
    def hood(x,z,d=.011):
        p=tree.ray_cast((x,2,z),(0,-1,0))[0]
        return x,min((p.y if p else .85),1.395)+d,z
    for s in sides:
        for j,mat in enumerate([red_paint,midnight,blue,aqua]):
            patch(mat,[[hood(s*(.474+.051*(j+v)-.106*t),-1.931+.994*t)
                        for v in [0,.5,1]] for t in steps(0,1,29)])
    roundel(lambda u,v,d:hood(u,v,d),0,-1.523,.298)
    lettering('MARTINI',.109,ice,lambda u,v:hood(-u,-1.523+v,.046),offset=.003)
    lettering('MARTINI RACING',.113,ice,lambda u,v:hood(-u,-.555+v,.018),offset=.003)


def beetle(data):
    def fit(x,y,z):
        return track_fit(-x*2.122,(y+.3766)*2.025+.032,(.05-z)*1.986)
    components(data,fit,[(b.paint,[0,1,2,9,10,18,22,179]),(ink,[17,21]),
        (skirt,[48,70,71]),(black,[13,14,15]),(window,[163,169,170,185,186,187]),
        (chrome,[28,29,49,50,51,52,53,54,67,68,69,86,107]),(ice,[127,128])])
    tree=surface()
    for s in sides:
        side=decal_surface(tree,s)
        # The rally number field follows the crown of each stamped door.
        for mat,k,d in [(midnight,1,.009),(ice,.974,.015),(blue,.939,.019),(ice,.91,.022)]:
            patch(mat,[[side(-.214+.316*k*u,.709+.279*k*v+.181*k*(1-v)*u*u/2,d)
                        for v in steps(-1,1,13)] for u in steps(-1,1,24)])
        lettering('217',.303,ink,lambda u,v:side(-.213-s*u,.712+v,.036),offset=.009)
        lettering('BUGS RALLY EXHIBITION',.044,midnight,lambda u,v:side(-.214-s*u,.927+v,.036),offset=.001)
        lettering('JX-75',.055,red_paint,lambda u,v:side(-.214-s*u,.528+v,.036),offset=.002)
        for j,mat in enumerate([ice,midnight,blue,ice]):
            a,c=[0,.014,.071,.303,.316][j:j+2]
            patch(mat,[[side(.266+u+.414*t,.414+.565*t,.015)
                        for u in steps(a,c,5)] for t in steps(0,1,24)])
        for i,name in enumerate(['RALLY','BILSTEIN','DUNLOP','BOSCH','NGK']):
            z=.748-.071*i
            y=.891-.098*i
            patch(midnight,[[side(z+u,y+v,.023) for v in [-.033,.033]] for u in steps(-.113,.113,5)])
            lettering(name,.047,ice if i%2 else yellow,lambda u,v:side(z-s*u,y+v,.031),offset=.001)
        rail(chrome,[side(z,1.002-.05*z*z,.013) for z in steps(-.815,1.118,50)],.008)
        box(skirt,(s*.757,.335,.058),(.117,.054,1.277),.021)
        box(chrome,(s*.814,.33,.058),(.009,.013,1.249),.004)
        # Slender chrome hoop, overriders, conventional lamps and caged auxiliary pair.
        reflector(s*.516,.644,-1.679,.12)
        rail(chrome,[(s*x,y,z) for x,y,z in [(.32,.42,-1.85),(.357,.555,-1.856),
             (.541,.549,-1.824),(.716,.51,-1.748),(.751,.415,-1.696)]],.014)
        box(chrome,(s*.358,.479,-1.852),(.055,.218,.046),.021)
        box(black,(s*.358,.479,-1.876),(.027,.176,.012),.006)
        x=s*.228
        tube(chrome,(x,.414,-1.812),(x,.705,-1.763),.019)
        oval(ink,(x,.754,-1.729),(.126,.126,.079))
        reflector(x,.754,-1.799,.13)
        for k in steps(-.105,.105,6):
            a=sqrt(.122**2-k*k)
            tube(black,(x+k,.754-a,-1.834),(x+k,.754+a,-1.834),.005,6)
            tube(black,(x-a,.754+k,-1.834),(x+a,.754+k,-1.834),.005,6)
        oval(chrome,(s*.558,.841,-1.361),(.056,.035,.114))
        oval(amber,(s*.558,.847,-1.413),(.047,.032,.067))
        # Pods lean forward into the curved rear wings.
        def pod_ring(z,w,h):
            return [(s*(.629+w*cos(t)), .653+h*sin(t),z-.51*h*sin(t))
                    for t in steps(0,2*pi,24)[:-1]]
        rings(b.paint,[pod_ring(1.468,.121,.152),pod_ring(1.661,.124,.157),
                       pod_ring(1.728,.109,.133)],.007)
        rings(chrome,[pod_ring(1.719,.108,.132),pod_ring(1.747,.104,.126)],.005)
        for mat,lo,hi in [(ruby,-1,-.65),(red,-.65,.412),(amber,.412,1)]:
            def lens(u,t):
                k=sqrt(max(.0001,1-t*t))
                return s*(.629+.095*k*u),.653+.115*t,1.751-.0587*t+.029*(1-u*u)*k
            patch(mat,[[lens(u,t) for u in steps(-1,1,14)] for t in steps(lo,hi,10)])
        tube(black,(s*.402,.281,1.743),(s*.402,.278,2.049),.046)
        tube(dark,(s*.402,.278,2.043),(s*.402,.278,2.06),.035)
        box(chrome,(s*.413,.514,2.026),(.085,.24,.068),.032)
    box(chrome,(0,.457,-1.869),(.391,.189,.036),.015)
    box(blue,(0,.457,-1.891),(.368,.165,.014),.006)
    lettering('CALIFORNIA',.038,ice,lambda u,v:(-u,.506+v,-1.902),offset=.001)
    lettering('BUG RAL',.078,yellow,lambda u,v:(-u,.437+v,-1.902),offset=.003)
    box(dark,(0,.578,1.936),(.401,.151,.048),.022)
    box(white,(0,.573,1.962),(.354,.113,.012),.005)
    lettering('VW 217',.062,ink,lambda u,v:(u,.593+v,1.973))
    def screen(x,y,d):
        p=tree.ray_cast((x,y,-3),(0,0,1))[0]
        return x,y,(p.z if p else -.451)-d
    patch(blue,[[screen(x,y-.102*x*x,.007) for x in steps(-.447,.447,27)] for y in steps(1.293,1.362,7)])
    lettering('Live to Rally',.069,ice,lambda u,v:screen(-u+.26*v,1.325+v,.019),offset=.001)
    def top(x,z,d):
        p=tree.ray_cast((x,2,z),(0,-1,0))[0]
        return x,(p.y if p else .92)+d,z
    # A fine white border follows the asymmetric blue flash across the bonnet.
    for mat,w,d in [(ice,.064,.008),(blue,.05,.012)]:
        patch(mat,[[top(.107+u+.193*t,-1.544+.765*t,d) for u in steps(-w,w,6)]
                     for t in steps(0,1,32)])
    for s in sides:
        # Follow the engine lid below the rear window, avoiding the glass seam.
        for j in range(10):
            x=s*(.043+.031*j)
            slots=[]
            for y in steps(.971,1.041,6):
                p=tree.ray_cast((x,y,3),(0,0,-1))[0]
                slots.append((x,y,p.z+.008))
            rail(ink,slots,.007)
        for x,z in [(.34,-1.137),(.382,-1.004)]:
            rail(chrome,[top(s*x,q,.012) for q in steps(z-.033,z+.033,6)],.009)


def carry(data):
    gold_lens=material('D14 selective yellow','ffc52e',.26,.21)
    # Donor origin is halfway between the axles after shifting by .105.
    # Lift the rear bed over the moving axle, preserving the pressed ribs.
    def fit(x,y,z):
        x,y,z=-x*.427,y*.402,-(z+.105)*.415
        gap=np.abs(np.abs(z)-b.base)
        arch=.386+np.sqrt(np.maximum(0,.29**2-gap**2))
        y=np.where((gap<.29)&(abs(x)>.411),np.maximum(y,arch),y)
        return x,y,z
    components(data,fit,[(b.paint,[0,7,13,14,16]),(black,[6,18,30,31])])
    # Tuck the donor's deep chin behind the D14 bumper.
    for v in b.bm.verts:
        if v.co.y>1.02 and v.co.z<.421:
            v.co.z=.421+(v.co.z-.421)*.08
    # Trim the open door and atlas-painted windshield at the cowl. Rebuild the
    # glazed upper cabin as separate panels to keep glass independent of paint.
    bm=b.bm
    b.bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),
                            plane_co=(0,0,1.071),plane_no=(0,0,1),clear_outer=True)
    components(data,fit,[(black,[9,10,12])])
    b.belt(b.paint,[(1.574,.722,-1.217,-.423),(1.675,.716,-1.174,-.415),
                    (1.73,.584,-1.073,-.496)],.028)
    def wind(x,t):
        return (x*(1-.044*t),1.051+.566*t,-1.614+.407*t+.181*x*x)
    patch(window,[[wind(x,t) for x in steps(-.675,.675,28)] for t in steps(0,1,9)])
    for t in [0,1]:
        rail(skirt,[wind(x,t) for x in steps(-.653,.653,21)],.019,normal=(0,1,0))
    box(window,(0,1.331,-.439),(1.27,.495,.024),.011)
    for y in [1.078,1.578]:
        box(b.paint,(0,y,-.437),(1.423,.107,.082),.035)
    box(b.paint,(0,1.006,-1.511),(1.342,.118,.214),.043)
    box(skirt,(0,.934,-1.371),(1.261,.126,.305),.046)
    box(b.paint,(0,.882,-.443),(1.406,.475,.104),.032)
    box(black,(0,.337,.106),(.771,.122,2.513),.041)
    box(b.paint,(0,.676,.549),(1.433,.076,1.956),.024)
    for x in steps(-.575,.575,11):
        box(b.paint,(x,.725,.531),(.037,.026,1.829),.011)
    for s in sides:
        for z in [-.95,.95]:
            tube(black,(s*.295,.312,z),(s*.486,.66,z),.035)
        # Door shut lines, rubber channels, triangular quarter light and mirror stem.
        rings(b.paint,[[(s*x,y,z) for z,y in [(-1.436,.723),(-1.453,1.073),(-.526,1.073),
                    (-.526,.436),(-.675,.436),(-.705,.658),(-.79,.722)]] for x in [.633,.722]],.014)
        rail(skirt,[(s*.727,y,z) for z,y in [(-1.437,.733),(-1.402,1.102),(-.532,1.102),
                                              (-.532,.471),(-.622,.471)]],.008)
        box(b.paint,(s*.666,1.321,-.481),(.106,.558,.181),.043)
        for t in [0,.5,1]:
            tube(b.paint,wind(s*.664,t),(s*(.714-.043*t),1.084+.493*t,-1.427+.26*t),.038)
        rail(b.paint,[wind(s*.672,t) for t in steps(0,1,9)],.043)
        patch(b.paint,[[wind(s*.665,t),(s*(.714-.043*t),1.084+.493*t,-1.427+.26*t)]
                        for t in steps(0,1,9)])
        pts=[(-1.405,1.104),(-1.177,1.546),(-1.112,1.587),(-.553,1.587),(-.553,1.104)]
        def side(z,y):
            return s*(.716-.087*(y-1.1)),y,z
        piece(window,[side(z,y) for z,y in pts],[(0,1,2,3,4)])
        rail(b.paint,[side(z,y) for z,y in pts+[pts[0]]],.033)
        rail(skirt,[side(z,y) for z,y in pts+[pts[0]]],.015)
        tube(black,side(-1.173,1.12),side(-1.173,1.53),.012)
        box(black,(s*.736,1.009,-.646),(.023,.044,.117),.01)
        tube(skirt,(s*.721,1.092,-1.329),(s*.846,1.201,-1.354),.016)
        box(black,(s*.861,1.249,-1.359),(.113,.168,.063),.026)
        box(silver,(s*.861,1.249,-1.323),(.089,.145,.015),.007)
        box(b.paint,(s*.729,.87,.528),(.048,.384,1.987),.023)
        for y in [.749,.989,1.071]:
            box(b.paint,(s*.756,y,.543),(.016,.026,1.97),.007)
        for z in [-.384,.477,1.38]:
            box(alloy,(s*.77,.692,z),(.025,.037,.099),.009)
            box(b.paint,(s*.757,.863,z),(.019,.334,.049),.009)
        box(skirt,(s*.521,.523,1.573),(.316,.124,.088),.016)
        box(red,(s*.474,.534,1.619),(.161,.074,.025),.011)
        box(amber,(s*.601,.534,1.621),(.081,.074,.024),.01)
        # The D14 has round yellow lamps connected by a low, ribbed intake.
        x=s*.528
        box(ink,(x,.803,-1.636),(.307,.282,.089),.044)
        reflector(x,.806,-1.683,.132,gold_lens)
        box(skirt,(s*.536,.511,-1.678),(.272,.114,.055),.023)
        box(amber,(s*.536,.514,-1.709),(.196,.056,.012),.005)
        for k in [-1,1]:
            tube(chrome,(s*.536+.111*k,.513,-1.701),(s*.536+.111*k,.513,-1.711),.007)
        for y in [.599,.621]:
            box(alloy,(s*.528,y,-1.635),(.281,.006,.005))
        # Blades follow the windscreen curvature, with a short pivot arm.
        a=.293*s
        def blade(u,t):
            x,y,z=wind(a+u,t)
            return x,y,z-.021
        tube(black,blade(.198,.014),blade(-.041,.112),.012)
        rail(ink,[blade(u,.116+.094*u) for u in steps(-.248,.248,9)],.012,normal=(0,1,0))
        # Folded side latches, storage box and cab guard.
        for z in [-.365,.032,.456,.896,1.33]:
            rail(b.paint,[(s*.762,1.038,z),(s*.784,.981,z),(s*.776,.957,z+.025)],.011)
        box(b.paint,(s*.619,.514,.013),(.202,.259,.345),.025)
        box(silver,(s*.723,.519,.013),(.017,.198,.274),.007)
        lettering('WPL',.09,blue,lambda u,v:(s*.734,.519+v,.013-s*u))
        rail(black,[(s*.598,1.089,-.381),(s*.574,1.526,-.381),(s*.532,1.558,-.381),
                    (s*.192,1.558,-.381),(s*.192,1.089,-.381)],.022)
        box(alloy,(s*.594,.965,1.627),(.165,.023,.018),.008)
        box(b.paint,(s*.628,.977,1.626),(.034,.082,.027),.009)
    box(black,(0,.501,-1.605),(1.392,.185,.167),.051)
    box(b.paint,(0,.844,-1.537),(1.422,.451,.19),.068)
    box(ink,(0,.735,-1.652),(1.102,.144,.052),.019)
    for y in steps(.679,.787,5):
        box(carbon,(0,y,-1.682),(.831,.011,.013),.004)
    box(black,(0,.734,-1.692),(.092,.111,.024),.011)
    lettering('S',.094,chrome,lambda u,v:(-u,.733+v,-1.707),offset=.002)
    lettering('SUZUKI',.072,ink,lambda u,v:(-u,.864+v,-1.667+.6*u*u),offset=.004)
    box(skirt,(0,.504,-1.689),(.394,.172,.027),.013)
    box(black,(0,1.558,-.381),(.44,.044,.044),.017)
    box(black,(0,1.092,-.381),(1.238,.044,.044),.017)
    # Horizontal spare on its carrier, tucked under the load bed.
    for y,r,mat in [(.41,.285,black),(.452,.302,b.rubber),(.494,.285,black)]:
        tube(mat,(0,y-.026,1.237),(0,y+.026,1.237),r,40)
    tube(silver,(0,.374,1.237),(0,.392,1.237),.16,32)
    box(b.paint,(0,.864,1.576),(1.477,.398,.054),.025)
    for y in [.73,.977,1.054]:
        box(b.paint,(0,y,1.609),(1.42,.024,.016),.007)
    box(black,(0,.536,1.559),(1.359,.123,.073),.021)
    box(white,(0,.526,1.626),(.281,.136,.022),.009)
    lettering('D 14',.085,ink,lambda u,v:(u,.522+v,1.639))
    # Set the complete lamp and bumper stack back into the cab's nose envelope.
    for v in bm.verts:
        if v.co.y>1.48:
            v.co.y -= .017*b.ease((v.co.y-1.48)/.19)


def mazda(data):
    # The wheelbase and length are scaled together from 102 and 180 mm.
    # Use separate crown lines for the centre of the nose and the wheel pods.
    def width(z):
        return 1.041-.083*b.ease((-z-1.9)/.38)-.031*b.ease((z-1.788)/.44)
    def pod(z):
        return .688+.061*exp(-((abs(z)-1.36)/.361)**2)-.431*b.ease((-z-1.54)/.75)-.108*b.ease((z-1.6)/.576)
    def deck(z):
        return .651-.41*b.ease((-z-.853)/1.438)+.041*b.ease((z-.332)/.855)
    def hood(x,z,d=.005):
        a=abs(x)/width(z)
        h=mix(deck(z),pod(z),b.ease((a-.372)/.41))
        return x,h-.057*b.ease((a-.931)/.069)+d,z
    def floor(z):
        gap=abs(abs(z)-b.base)
        return .319+sqrt(.358**2-gap**2) if gap<.358 else .113+.23*b.ease((z-1.83)/.26)
    def green(x,z):
        return z<-.698 and abs(x)>.23+.335*(z+2.31)
    # Sample rounded arches densely and divide the livery at each stripe edge.
    stations=sorted([z for z in steps(-2.268,2.176,100) if abs(abs(z)-b.base)>.358]+
                    [s*b.base+.358*sin(t) for t in steps(-pi/2,pi/2,30) for s in sides]+
                    [s*b.base+d*.3581 for d in sides for s in sides])
    for s in sides:
        rows=[]
        for z in stations:
            w=width(z)
            lo,hi=floor(z),pod(z)
            row=[(s*(w-.074),lo+.009,z),(s*(w-.012),lo,z)]
            row.extend((s*w,y,z) for y in steps(lo+.009,hi-.057,6))
            row.extend(hood(s*w*a,z,0) for a in steps(.995,0,24))
            rows.append(row)
        patch(b.paint,rows)
    b.palette.append(teal)
    for f in b.bm.faces:
        p=f.calc_center_median()
        if green(p.x,-p.y):
            f.material_index=b.palette.index(teal)
    # Smooth diagonal seams and a thin pinstripe following the convex nose.
    for s in sides:
        for mat,lo,hi in [(b.paint,-.053,0),(teal,0,.068),(ice,-.008,.009)]:
            patch(mat,[[hood(s*(.23+.335*(z+2.31)+v),z,.013 if mat==ice else .009)
                        for v in [lo,hi]] for z in steps(-2.265,-.793,40)])
        patch(teal,[[hood(s*x,z,.014) for z in steps(-1.021+.27*x,.846-.79*x,28)]
                    for x in steps(0,.994,27)])
        # The white stitches stop at the cockpit and resume on the rear deck.
        for i in range(10):
            for x0,z0,dz in [(.422,-1.021,.27),(.489,.846,-.79)]:
                a=x0+i*.051
                patch(ice,[[hood(s*x,z0+dz*x+k,.02) for x in [a,a+.036]] for k in [-.009,.009]])
        for i in range(4):
            z=.896+i*.284
            patch(ink,[[hood(s*x,zz,.011) for x in steps(.588,.79,6)] for zz in [z,z+.117]])
            for zz in [z+.021,z+.061,z+.101]:
                rail(carbon,[hood(s*x,zz,.021) for x in steps(.589,.787,5)],.009,normal=(0,1,0))
        # Twin lamp reflectors from the Le Mans donor. Flatten the housings
        # into the sloping nose and retain the individual parabolic inserts.
        def fit(x,y,z):
            u=z*1.875
            v=-2.026+(x+1.303)*1.655
            return u,np.array([hood(a,c)[1] for a,c in zip(u,v)])+.022+(y+.175)*.159,v
        part(data,0 if s>0 else 1,glass,fit)
        patch(ink,[[hood(s*x,z,.016) for x in steps(.592+.22*(-z-1.857),.972,9)]
                   for z in steps(-2.198,-1.877,12)])
        for x,z in [(.737,-2.015),(.892,-2.035)]:
            x*=s
            for mat,r,d in [(chrome,.075,.042),(glass,.065,.046),(silver,.048,.052),(ice,.027,.056)]:
                patch(mat,[[hood(x+r*k*cos(a),z+.783*r*k*sin(a),d+.005*(1-k))
                            for k in [.001,.54,1]] for a in steps(0,2*pi,20)])
        lettering('CHARGE',.071,ice,lambda u,v:hood(s*.772-u,-1.769+v,.017),offset=.002)
        lettering('DUNLOP',.055,ice,lambda u,v:hood(s*.793-u,-1.677+v,.018),offset=.002)
        rail(b.paint,[(s*.742,.726,-1.338),(s*.744,.859,-1.341),(s*.781,.909,-1.336)],.029)
        oval(b.paint,(s*.797,.913,-1.344),(.096,.051,.082))
        oval(silver,(s*.797,.918,-1.291),(.067,.031,.021))
        box(bronze,(s*1.003,.105,.003),(.089,.042,2.014),.015)
        def side(z,y,d=.01):
            return s*(width(z)+d),y,z
        patch(teal,[[side(z,y,.012) for z in [a,c]] for y,a,c in
                    [(.138,-.955,.31),(.306,-.784,.176),(.501,-.608,.026),(.634,-.433,-.108)]])
        # A curved duct tapers back into the door skin. The return is shaded
        # separately to keep the inlet legible at garage thumbnail size.
        for mat,y0,y1 in [(ink,.218,.532),(b.paint,.532,.588),(teal,.16,.218)]:
            patch(mat,[[side(-.086+.293*t+.041*v,y0+(y1-y0)*v,.017+.021*t*t)
                         for v in steps(0,1,6)] for t in steps(0,1,12)])
        patch(b.paint,[[side(.206+.041*v+.194*t,.161+.439*v,.039-.032*b.ease(t))
                        for v in steps(0,1,9)] for t in steps(0,1,15)])
        for y in steps(.259,.493,5):
            rail(carbon,[side(-.056+.25*t,y,.02+.021*t*t) for t in steps(0,1,9)],.003)
        patch(ice,[[side(z,y,.015) for z in [.399,.865]] for y in [.292,.619]])
        lettering('55',.362,ink,lambda u,v:side(.632-s*u,.458+v,.024),offset=.011)
        for mat,dy,scale in [(ice,.020,.185),(midnight,.026,.171)]:
            lettering('RENOWN',scale,mat,lambda u,v:side(-.53-s*u,.492+v,dy),offset=.004)
        lettering('CHARGE',.091,ice,lambda u,v:side(-.399-s*u,.286+v,.023),offset=.003)
        lettering('mazda',.081,ink,lambda u,v:side(-.399-s*u,.194+v,.023),offset=.003)
        for j,name in enumerate(['NGK','RAYS','BBS']):
            y=.186+j*.061
            patch(midnight,[[side(z,h,.019) for h in [y-.027,y+.027]] for z in [-.912,-.719]])
            lettering(name,.041,ice,lambda u,v:side(-.815-s*u,y+v,.024))
        for a,c in [(-.941,-.444),(.316,-.121),(1.79,2.168)]:
            for i in range(6):
                patch(ice,[[side(mix(a,c,t)+k,.147+(.398 if a>1 else .477)*t,.016)
                           for k in [-.006,.006]] for t in steps(i/6,(i+.62)/6,4)])
        for z in [.467,.607,.747]:
            box(ink,(s*1.048,.192,z),(.012,.125,.085),.005)
            for y in [.16,.192,.224]:
                box(alloy,(s*1.056,y,z),(.006,.006,.069))
        # Wrap the rear quarter into the tail, closing the outer gap above the diffuser.
        patch(b.paint,[[(s*(width(z)-d),y,z) for d,y in [(.005,floor(z)),(.063,floor(z)),
                          (.145,.373),(.145,.531)]] for z in steps(1.813,2.176,25)])
        # Rear wheel returns, exposed venturi tunnels, tail lamps and wing pylons.
        patch(black,[[(s*x,y,z) for x,y in [(.113,.117),(.272,.288+t*.052),
                       (.628,.312+t*.039),(.753,.114)]] for t,z in [(0,1.748),(1,2.213)]])
        for x in [.151,.373,.67]:
            b.slab(carbon,[(s*x,y,z) for y,z in [(.128,1.899),(.117,2.189),
                  (.333,2.209),(.302,1.859)]],(.021*s,0,0),.006)
        rings(b.paint,[[(s*x,y,z) for x,y in [(.235,.391),(.935,.36),(1.007,.431),
                         (1.006,.569),(.235,.593)]] for z in [2.058,2.188]],.019)
        for y in [.446,.519]:
            box(ink,(s*.683,y,2.193),(.482,.043,.016),.008)
            box(red,(s*.649,y,2.202),(.321,.028,.014),.006)
        b.slab(ink,[(s*.407,y,z) for y,z in [(.318,1.881),(.312,2.021),(.891,2.392),
                     (.891,2.277)]],(.038*s,0,0),.009)
        b.slab(b.paint,[(s*.991,y,z) for y,z in [(.989,2.096),(.941,2.553),(.733,2.536),
                   (.744,2.393),(.863,2.266),(.894,2.108)]],(.034*s,0,0),.012)
        lettering('mazda',.078,ink,lambda u,v:(s*1.029,.872+v,2.409-s*u),offset=.002)
        for z in [-.755,.757]:
            tube(alloy,(s*.414,.253,z),(s*.299,.655,z),.027)
    box(black,(0,.113,-.157),(1.369,.059,3.964),.028)
    box(ink,(0,.117,-2.128),(1.943,.044,.362),.021)
    box(teal,(0,.182,-2.209),(1.878,.129,.141),.032)
    box(dark,(0,.179,-2.277),(.861,.107,.033),.016)
    box(black,(0,.392,2.113),(.91,.234,.091),.026)
    box(dark,(0,.401,2.163),(.461,.131,.023),.011)
    rings(b.paint,[[(x,y,z) for y,z in [(.906,2.115),(.927,2.104),(.951,2.506),
              (.922,2.512),(.886,2.282)]] for x in [-1.006,1.006]],.009)
    lettering('MAZDA',.152,ice,lambda u,v:(-u,.948+.06*v,2.321+v),offset=.004)
    lettering('RENOWN',.194,ice,lambda u,v:hood(-u,-1.825+v,.023),offset=.008)
    lettering('RENOWN',.18,blue,lambda u,v:hood(-u,-1.825+v,.03),offset=.004)
    lettering('mazda',.124,ink,lambda u,v:hood(-u,-2.082+v,.02),offset=.004)
    # The glass canopy tapers towards both ends into the spine of the engine cover.
    def canopy(u,z,d=0):
        t=b.ease((z+1.257)/1.151)*(1-b.ease((z-.021)/1.451))
        a=u*pi/2
        return (.375+.171*sqrt(t))*sin(a),deck(z)-.021+(.45*t+d)*cos(a),z
    for s in sides:
        for lo,hi,mat in [(-1.257,-1.033,teal),(-1.033,-.355,window),(-.355,-.255,b.paint),
                          (-.255,.362,window),(.362,1.463,teal)]:
            patch(mat,[[canopy(s*u,z) for u in steps(0,1,19)] for z in steps(lo,hi,24)])
        for z in [-1.033,-.355,-.255,.362]:
            rail(skirt,[canopy(s*u,z,.005) for u in steps(0,1,25)],.012,normal=(0,0,1))
        patch(ink,[[canopy(s*u,z,.01) for u in steps(0,.407,12)] for z in steps(-.255,.36,19)])
        rail(teal,[canopy(s*.411,z,.015) for z in steps(-.25,.45,20)],.022)
    for s in sides:
        patch(teal,[[canopy(s*u,z,.012) for u in steps(.036,.999,13)] for z in steps(.341,.537,9)])
        for u in [.246,.333]:
            rail(black,[canopy(s*(u-.12*t),-.989+.317*t,.016) for t in steps(0,1,9)],.007)
    lettering('mazda',.109,black,lambda u,v:canopy(-1.25*u,-.305+v,.021),offset=.004)
    box(skirt,(0,.416,.209),(.921,.494,.098),.043)
    box(black,(-.182,.758,.125),(.247,.254,.112),.053)
    box(black,(0,.512,-.73),(.995,.146,.244),.059)


def build(data):
    builders={'miniz787':mazda, 'tt02delta':delta, 'mf01bug':beetle, 'wpld14':carry}
    builders[b.key](data)
