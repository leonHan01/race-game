"""Rock rails, vent inserts and exposed hardware, in axle-local metres."""
import __main__ as b
from __main__ import (alloy, black, dark, white, silver, nickel, skirt, rubber, gold,
                      box, rail, tube, slab, steps, rings, lettering)

sides = (-1,1)


def step(s, width, half, depth, count):
    # Turn up the ends just inside the wheel cut. The two mounting lugs
    # extend inboard past the bottom return of the door stamping.
    rings(skirt,[[(s*(width+dx),y,z) for dx,y in [(-.092,.095),(w,.086),
                  (w,.048),(w-.033,.032),(-.092,.047)]]
                 for z,w in [(-half,.019),(.12-half,depth),(half-.12,depth),(half,.019)]])
    for z in (-.72*half,.72*half):
        box(alloy,(s*(width-.075),.03,z),(.247,.043,.087),.008)
    for z in steps(.138-half,half-.138,count):
        box(alloy,(s*(width+depth*.56),.089,z),(depth*.71,.012,.024),.003)
    tube(alloy,(s*(width+depth),.064,.13-half),(s*(width+depth),.064,half-.13),.011)


def inlet(s, x, y, z, length, height, rake, n):
    # Recess under a folded edge with separate bright slat ends.
    def pt(u,v,d):
        return (s*(x+d),y+v*height,z+u*length+rake*v)
    for mat,scale,d in [(black,.5,.013),(dark,.429,.017)]:
        slab(mat,[pt(u*scale,v*scale,d) for u,v in
                  [(-1,-.83),(-.77,-1),(1,-1),(1,.81),(.79,1),(-1,1)]],
             (-s*(d+.023),0,0),.004)
    for v in steps(-.292,.292,n-1):
        tube(alloy,pt(-.397,v,.018),pt(.393,v,.018),.007,6)
    tube(nickel,pt(-.459,.491,.012),pt(.412,.491,.012),.004,6)


def desert_net(s, low, high, front, post, width, taper):
    # Upright webbing follows the raked A-pillar and the door bar.
    def at(u,t):
        z=b.mix(b.mix(*front,t),b.mix(*post,t),u)
        return (s*(width-taper*t),b.mix(low,high,t),z)
    for u in steps(.042,.958,8):
        slab(black,[at(u+du,t) for du,t in [(-.009,0),(.009,0),(.009,1),(-.009,1)]],
             (-s*.004,0,0))
    for t in steps(.09,.92,4):
        slab(black,[at(u,t+dt) for dt,u in [(-.012,0),(.012,0),(.012,1),(-.012,1)]],
             (s*.004,0,0))
    for t in (0,1):
        tube(black,at(0,t),at(1,t),.014)


def truck():
    for s in sides:
        if b.key=='bison':
            desert_net(s,.945,1.348,(-.968,-.395),(.427,.327),.948,.146)
            # Twin bypass reservoirs behind the short cab.
            for z in (1.126,1.259):
                tube(silver,(s*.753,.81,z),(s*.704,1.174,z),.043,12)
                for h,x in ((.831,.751),(1.153,.706)):
                    tube(gold,(s*x,h-.019,z),(s*(x-.005),h+.019,z),.047)
                rail(black,[(s*.704,1.174,z),(s*.698,1.213,z),
                            (s*.563,1.199,z+.11),(s*.49,.72,b.base)],.012)
            tube(black,(s*.859,.878,.986),(s*.545,.849,1.409),.024)
            tube(alloy,(s*.733,1.016,.912),(s*.733,1.016,1.302),.019)
            # Thick rear mud flap with a replaceable clamping strip.
            z=b.base+b.r+.152
            slab(rubber,[(s*x,y,z+.14*(.19-y)) for x,y in
                 [(.892,.191),(1.214,.191),(1.202,-.162),(.92,-.157)]],(0,0,.014),.005)
            box(alloy,(s*1.053,.169,z+.022),(.301,.031,.017),.003)
        elif b.key=='ibex':
            step(s,.927,.661,.119,9)
            inlet(s,.926,.599,-.581,.163,.171,-.047,4)
            # An exposed pair of bonnet catches behind the leading corners.
            for z in (-1.783,-1.043):
                box(black,(s*.916,.769,z),(.043,.123,.053),.008)
                tube(silver,(s*.939,.758,z-.037),(s*.939,.758,z+.037),.009)
                tube(alloy,(s*.94,.706,z),(s*.94,.823,z),.008)
        elif b.key=='atlas':
            step(s,.927,.905,.122,13)
            inlet(s,.93,.583,-.758,.176,.231,-.028,5)
            # Buckles close the gap between the side and top straps.
            for z in (.816,1.69):
                rail(black,[(s*x,h,z) for x,h in [(.696,1.894),(.693,1.925),
                          (.663,1.964),(.631,1.973)]],.016)
                box(silver,(s*.706,1.879,z),(.017,.057,.077),.005)
                box(black,(s*.716,1.877,z),(.008,.032,.049),.002)
            for z in (.149,.258):
                for x in steps(.053,.616,7):
                    box(black,(s*x,1.839,z),(.047,.014,.038),.004)
            rail(black,[(s*.477,h,z) for h,z in [(1.668,.066),(1.852,.095),
                         (1.852,.34),(1.668,.38)]],.014)
        elif b.key=='strata':
            # Floating black sill with a narrow bright edge. The short
            # vent sweeps back over the front of the door.
            inlet(s,1.002,.595,-.663,.338,.092,.093,2)
            slab(skirt,[(s*1.003,h,z) for h,z in [(.109,-.928),(.201,-.836),
                        (.231,.798),(.117,.94)]],(-s*.059,0,0),.011)
            rail(nickel,[(s*1.006,.18,-.823),(s*1.006,.196,.682),
                         (s*1.006,.205,.81)],.006)
        elif b.key=='ridge':
            step(s,1.013,1.047,.129,15)
            inlet(s,1.013,.638,-.987,.133,.277,.021,5)
            # Rear corner step and the two tie-downs on the bed rails.
            box(skirt,(s*.975,.111,2.368),(.173,.087,.294),.021)
            for z in steps(2.279,2.455,4):
                box(alloy,(s*1.02,.154,z),(.06,.013,.02),.003)
            for z in (1.226,2.479):
                box(black,(s*.938,.945,z),(.127,.043,.194),.011)
                rail(alloy,[(s*.938,h,z+d) for h,d in
                            [(.958,-.048),(1.008,-.037),(1.008,.037),(.958,.048)]],.011)


def titan():
    # The upper body is a sedan delivery shell. A narrow forward
    # subframe supports its flip nose and the lower engine cradle.
    cage = b.bpy.data.materials['Titan chassis']
    for s in sides:
        rail(cage,[(s*x,h,z) for x,h,z in [(.655,-.385,-.717),(.623,-.14,-1.34),
                   (.634,.074,-2.27),(.444,.278,-2.53)]],.035)
        tube(cage,(s*.634,.074,-2.27),(s*.683,.28,-1.67),.032)
        tube(cage,(s*.681,-.42,.772),(s*.743,.12,1.017),.036)
        tube(cage,(s*.646,-.417,-.908),(s*.714,.126,-.817),.033)
        # Riveted shields leave the bright perimeter of the cradle exposed.
        slab(black,[(s*.702,h,z) for h,z in [(-.036,-.66),(-.036,.769),
                  (-.338,.49),(-.338,-.449)]],(-s*.021,0,0),.009)
        for z in steps(-.573,.673,6):
            tube(nickel,(s*.701,-.069,z),(s*.71,-.069,z),.009,6)
        lettering('TITAN  88',.225,white,lambda u,v:(s*.708,v-.191,-s*u+.037))
        desert_net(s,.904,1.362,(-.917,-.562),(.222,.178),.971,.139)
    tube(cage,(-.444,.278,-2.53),(.444,.278,-2.53),.041)
    box(black,(0,.283,-2.497),(.614,.14,.088),.014)
    for j in range(-2,3):
        box(alloy,(j*.102,.289,-2.545),(.065,.062,.012),.005)
