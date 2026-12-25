"""SCORPION X, Campbell 4400. Axle-local metres, front at negative Z."""
import __main__ as b
import bmesh
from math import cos, sin, pi
from __main__ import (alloy, black, dark, led, nickel, silver, white, amber, red,
                      box, lettering, rail, rings, slab, steps, tube)
from blender_crawlers import enamel, sides, recovery
from blender_utv import seat


def cockpit():
    # Shift both buckets with driverSeat. The main hoop is just behind the
    # head restraints, leaving the whole aft half for the shock bridge.
    start = len(b.bm.verts)
    for s in sides:
        seat(s*.326)
    bmesh.ops.translate(b.bm,verts=list(b.bm.verts)[start:],vec=(0,.362,-.096))
    b.belt(black,[(-.022,.554,-1.12,.172),(.062,.705,-1.06,.211),
                  (.147,.71,-1.024,.272)],.012)
    box(black,(0,.568,-.998),(1.341,.208,.191),.027)
    box(alloy,(0,.605,-.898),(.268,.116,.029),.008)
    box(dark,(0,.605,-.879),(.235,.087,.014),.004)
    for s in sides:
        def path(*points):
            return [(s*x,y,z) for x,y,z in points]
        # Raked outer A pillar, short inner brace and an open side aperture.
        rail(black,path((.68,.079,-.852),(.692,.686,-1.185),(.601,1.135,-.696),
                        (.598,1.169,-.636),(.599,1.173,.086),(.639,.965,1.085)),.033,12)
        tube(black,(s*.665,.687,-.785),(s*.598,1.161,-.637),.023)
        tube(black,(0,1.149,-.664),(s*.415,.692,-1.167),.024)
        rail(black,path((.598,1.17,.087),(.688,.675,.049),(.692,.105,.183)),.032)
        tube(black,(s*.588,1.145,.1),(-s*.607,.303,.273),.03)
        tube(black,(s*.692,.682,-1.18),(s*.692,.682,.048),.026)
        tube(black,(s*.685,.101,-.842),(s*.689,.67,.044),.026)
        tube(black,(s*.694,.115,.172),(s*.69,.652,-1.131),.026)
        slab(black,path((.685,.06,-.897),(.685,.677,-1.195),(.685,.67,-1.028),
                        (.685,.129,-.718)),(-s*.083,0,0),.01)
        # Continuous folded flank. The rear edge climbs over the damper,
        # exposing the trailing links. Both brow and waist are actual folds.
        def skin(z,y):
            return (s*(.762-.165*max(0,y-.69)),y,z)
        lower = [(-1.263,.69),(.919,.69),(.769,.428),(.191,.067),
                 (-.896,.067),(-.951,.34),(-1.054,.544),(-1.16,.647)]
        upper = [(-.038,.69),(-.041,1.249),(.118,1.24),(.452,1.169),
                 (1.126,.985),(.919,.69)]
        for outline,bevel in [(lower,.005),(upper,.004)]:
            # Leave the inner aluminium face unprinted across the open cab.
            first = len(b.bm.faces)
            slab(b.paint,[skin(*p) for p in outline],(-s*.023,0,0),bevel)
            for face in list(b.bm.faces)[first:]:
                if all(s*v.co.x < s*skin(-v.co.y,v.co.z)[0]-.022 for v in face.verts):
                    face.material_index = b.palette.index(alloy)
        rail(alloy,[skin(*p) for p in upper[:5]],.009,7)
        rail(black,[skin(*p) for p in lower[1:5]],.012,8)
        for y in (.227,.577):
            box(alloy,(s*.762,y,-.026),(.016,.052,.063),.003)
            tube(nickel,(s*.769,y-.034,-.052),(s*.769,y+.034,-.052),.011,8)
        rail(black,path((.746,.667,-1.263),(.747,.567,-1.059),
                        (.747,.34,-.955),(.747,.067,-.904)),.016)
        slab(black,path((.742,.055,-.883),(.742,.055,.192),(.715,-.019,.087),
                        (.715,-.019,-.766)),(-s*.106,0,0),.008)
        for z,y in ([(z,.094) for z in steps(-.848,.152,7)] +
                    [(-1.14,.663),(-.088,.663),(.835,.655),(.72,.426),
                     (.005,1.213),(.416,1.15),(1.061,.973)]):
            x,h,d = skin(z,y)
            tube(nickel,(x,h,d),(x+s*.006,h,d),.008,6)
        # Small round mirrors at visor height on short swept stalks.
        tube(alloy,(s*.632,1.021,-.817),(s*.798,1.031,-.793),.014)
        b.oval(black,(s*.819,1.039,-.798),(.079,.074,.062),16)
        b.oval(nickel,(s*.819,1.039,-.753),(.07,.063,.018),16)
    for z in (-.652,.087):
        tube(black,(-.598,1.167,z),(.598,1.167,z),.035,12)
    rings(black,[[(w*u,h-.019*u**4+dy,z)
                  for dy,t in [(0,1),(-.024,-1)] for u in steps(-t,t,10)]
                 for z,h,w in [(-.72,1.192,.57),(-.638,1.22,.636),
                               (.129,1.219,.638),(.304,1.18,.613)]])
    box(black,(0,1.14,-.704),(1.209,.092,.056),.009)
    lettering('NITTO',.116,white,lambda u,v:(-3.13*u-.62*v,1.14+v,-.734),offset=.004)


def suspension_mounts():
    for s in sides:
        # Lower control arm brackets, undertray and rear link pick-ups.
        rail(black,[(s*x,h,z) for x,h,z in [(.239,.208,-1.934),(.321,-.043,-b.base-.28),
             (.321,-.043,-b.base+.28),(.509,.06,-.814),(.51,.088,.17),
             (.52,.274,.32),(.633,.946,1.086)]],.039)
        tube(black,(s*.29,.199,-b.base-.18),(s*.29,.199,-b.base+.18),.036)
        for d in sides:
            tube(alloy,(s*.321,-.043,-b.base+d*.28),(s*.29,.199,-b.base+d*.18),.047)
            tube(nickel,(s*.321,-.043,-b.base+d*.28-.052),
                 (s*.321,-.043,-b.base+d*.28+.052),.054,10)
            z = d*b.base
            # Each pair of eyes locates the moving coilover and bypass.
            rail(black,[(s*.679,.673,d*(1.15 if d<0 else .63)),
                    (s*.49,b.tower,z-d*.202),(s*.49,b.tower,z),
                    (s*.321,.153,z-.216) if d<0 else (s*.614,.423,2.002)],.033)
            for depth in (z,z-d*.202):
                tube(alloy,(s*.432,b.tower,depth),(s*.542,b.tower,depth),.043,12)
                tube(nickel,(s*.542,b.tower,depth),(s*.561,b.tower,depth),.017,6)
            # Inclined nitrogen reservoirs, orange labels and braided hoses.
            def can(t):
                return (s*(.63+.128*t),.68-.371*t,z-.086*d)
            for mat,lo,hi,r in [(silver,0,1,.044),(black,.12,.88,.046),
                                 (enamel,.187,.795,.047),(black,.43,.54,.048)]:
                tube(mat,can(lo),can(hi),r,12)
            tube(alloy,can(.09),(s*.49,b.tower,z-.083*d),.017)
            rail(black,[can(1),can(1.075),(s*.807,.277,z-.052*d),
                        (s*.744,.483,z+.034*d),(s*.49,b.tower,z)],.012,7)


def nose():
    z = -b.nose+.113
    # Shallow rolled bonnet above the inboard lamps. Leave the springs
    # visible through the two outer triangles of the winch frame.
    stations = [(z,.582,.718),(-1.848,.632,.753),(-1.603,.646,.779),
                (-1.266,.666,.786),(-1.14,.714,.752),(-1.035,.721,.708)]
    rings(b.paint,[[(w*u,h-.021*u*u-.016*u**8+dy,d)
                    for dy,t in [(0,1),(-.038,-1)] for u in steps(-t,t,16)]
                   for d,w,h in stations])
    tube(alloy,(-.598,.649,z),(.598,.649,z),.022)
    for s in sides:
        slab(b.paint,[(s*w,y,d) for d,w,y in [(z,.578,.69),(-1.606,.642,.767),
              (-1.171,.693,.745),(-1.19,.693,.674),(-1.661,.631,.635),(z,.578,.637)]],
             (-s*.018,0,0),.004)
        rail(black,[(s*.68,.674,-1.167),(s*.611,.638,-1.642),
                    (s*.565,.629,z),(s*.258,.205,z-.027)],.027,10)
        tube(alloy,(s*.29,.647,z),(s*.224,.23,z-.042),.029)
        tube(black,(s*.531,.639,z),(s*.295,.207,-1.625),.024)
        box(black,(s*.081,.553,z+.019),(.164,.179,.086),.009)
        for x in (.042,.12):
            for y in (.512,.592):
                tube(nickel,(s*x,y,z-.024),(s*x,y,z-.039),.038,12)
                tube(amber if y>.56 else led,(s*x,y,z-.039),(s*x,y,z-.047),.031,16)
        box(black,(s*.56,.64,z-.013),(.091,.037,.034),.005)
        box(led,(s*.56,.64,z-.033),(.066,.014,.009),.003)
    box(black,(0,.378,z+.065),(.412,.149,.212),.022)
    for y in (.334,.418):
        box(alloy,(0,y,z-.054),(.328,.026,.046),.005)
    tube(alloy,(-.27,.207,z-.054),(.27,.207,z-.054),.031)
    slab(black,[(x,h,z+depth) for x,h,depth in
         [(-.244,.202,-.085),(.244,.202,-.085),(.178,-.191,.185),(-.178,-.191,.185)]],
         (0,-.025,0),.008)
    def shield(x,y):
        return (x,y,z+.033-.687*y)
    lettering('AIRLOCKER',.07,white,lambda u,v:shield(-u,-.062+.824*v))
    b.piece(white,[shield(x,y) for x,y in [(-.13,-.013),(0,.107),(.13,-.013),
            (.063,-.013),(0,.046),(-.063,-.013)]],[[0,1,2,3,4,5]])
    recovery(z)


def tail():
    # The spare lies between the two rails. Keep the tyre low and the
    # shock heads outside the front corners of its inclined cradle.
    pitch,level,depth = .278,.745,1.657
    spare = b.link(b.wheel_mesh,'scorpion_cargo',(0,b.r+level,depth))
    spare.rotation_mode = 'YXZ'
    spare.rotation_euler.y = -pi/2
    spare.rotation_euler.x = pitch
    spare.scale = (.88,.88,.88)
    def rack(x,y,d):
        return (x,level+y*cos(pitch)-d*sin(pitch),depth+d*cos(pitch)+y*sin(pitch))
    tube(black,(-.63,.961,1.079),(.63,.961,1.079),.027)
    tube(silver,(-.616,.413,2.013),(.616,.413,2.013),.027)
    for s in sides:
        x=s*.303
        tube(black,rack(x,-.191,-.39),rack(x,-.191,.395),.025)
        tube(alloy,rack(x,-.191,-.39),rack(-x,-.191,.395),.017)
        tube(black,(s*.625,.959,1.079),rack(x,-.191,-.39),.03)
        tube(black,(s*.599,.413,2.013),rack(x,-.191,.395),.027)
        tube(silver,(s*.64,.96,1.077),(s*.604,.415,2.008),.037)
        tube(black,(s*.614,.442,2.001),(s*.524,.282,.33),.032)
        tube(black,(s*.613,.443,2.012),(s*.634,.35,1.02),.024)
        tube(alloy,(s*.637,.924,1.071),(s*.634,.35,1.02),.026)
        rail(black,[rack(s*.022,.21,0),rack(s*.265,.197,.325),
                    rack(s*.324,.134,.405),rack(s*.324,-.13,.405),rack(x,-.191,.395)],.021,6)
        # Tail lamps sit inside the bar, clear of the tyre straps.
        box(black,(s*.447,.408,2.009),(.222,.083,.076),.011)
        box(red,(s*.447,.414,2.052),(.172,.037,.015),.005)
        tube(nickel,(s*.594,.413,2.01),(s*.632,.413,2.01),.031,8)
        # Stacked outlets just behind the sail.
        for y in (.704,.822):
            rail(alloy,[(s*.477,.477,.625),(s*.565,y,.893),
                        (s*.625,y,1.149),(s*.684,y,1.23)],.051,12)
            tube(nickel,(s*.635,y,1.163),(s*.689,y,1.235),.056,16)
            tube(dark,(s*.689,y,1.235),(s*.691,y,1.238),.046,16)
    rail(black,[rack(0,.21,0),rack(0,.2,-.418),rack(0,.127,-.523),
                rack(0,-.124,-.523),rack(0,-.191,-.412)],.023,6)
    tube(nickel,rack(0,.192,0),rack(0,.222,0),.061,12)
    # Faceted tank shield and V stays under the spare.
    slab(silver,[(x,y,1.867) for x,y in [(-.471,.119),(-.441,.369),(-.257,.473),
         (.257,.473),(.441,.369),(.471,.119)]],(0,0,-.197),.01)
    for s in sides:
        tube(black,(s*.428,.398,1.898),(s*.109,.127,1.908),.019)
        tube(black,(s*.109,.127,1.908),(s*.111,.417,1.981),.019)
        tube(dark,(s*.239,.277,1.863),(s*.239,.277,1.878),.042,16)
        tube(alloy,(s*.423,.138,1.874),(s*.604,.413,2.013),.021)
    tube(alloy,(-.497,.113,1.887),(.497,.113,1.887),.026)


def body():
    cockpit()
    suspension_mounts()
    nose()
    tail()
