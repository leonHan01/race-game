"""GT Black Series safety car graphics, projected in the axle frame."""
from mathutils.bvhtree import BVHTree
import __main__ as b
from __main__ import black, dark, nickel, mix, patch, steps, lettering, material
from blender_racers import sides
from blender_coachwork import strip

vinyl = material('Safety car vinyl','fffefd',.035,.37)


def word(label,project,size,width=1):
    lettering(label,size,vinyl,lambda u,v:project(u*width+.18*v,v),2 if label in ('CROWDSTRIKE','AMG','Black Series') else 1,size*.022)


def formula(project,size):
    # Three separate strokes leave a negative-space numeral between them.
    for stations in [
        [(-1,-.15,-.14),(-.6,.11,.21),(-.45,.158,.253),(.58,.158,.253),(.747,.25,.253)],
        [(-.73,-.207,-.2),(-.43,-.048,.069),(-.32,-.019,.088),(.383,-.019,.088),(.524,.085,.088)],
        [(.177,-.208,-.204),(.532,-.208,.018),(.874,.143,.251),(1,.249,.251)]]:
        patch(vinyl,[[project(size*u,size*v) for v in (lo,hi)] for u,lo,hi in stations])


def livery(c):
    b.bm.normal_update()
    skin = BVHTree.FromBMesh(b.bm)
    for s in sides:
        def flank(z,y):
            hit = skin.ray_cast((s*1.2,-z,y),(-s,0,0),.43)[0]
            if hit is None:
                raise ValueError(f'AMG flank at {z}, {y} is outside the panel')
            return hit.x+s*.004,y,z

        word('CROWDSTRIKE',lambda u,v:flank(.042-s*u,.388+v),.139,1.01)
        formula(lambda u,v:flank(-.149-s*u,.638+v),.202)
        word('WORLD CHAMPIONSHIP',lambda u,v:flank(-.149-s*u,.556+v),.033,.89)
        # The white falcon spreads over the haunch, above the rear tyre.
        for stations in [
            [(.606,.482,.486),(.635,.536,.578),(.694,.568,.621),(.751,.585,.675),(.783,.592,.745),
             (.862,.594,.763),(.933,.612,.779),(1.019,.677,.79),(1.099,.745,.803),
             (1.171,.787,.819),(1.273,.822,.826)],
            [(.646,.496,.512),(.717,.469,.556),(.786,.46,.561),(.831,.435,.572),
             (.867,.381,.582),(.896,.465,.591),(.93,.55,.6),(.967,.605,.617)],
            [(1.12,.833,.838),(1.253,.766,.841),(1.39,.774,.82),(1.5,.801,.804)],
            [(1.355,.843,.845),(1.477,.818,.846),(1.61,.784,.821),(1.677,.77,.772)]]:
            patch(vinyl,[[flank(z,mix(lo,hi,t)) for t in steps(0,1,5)] for z,lo,hi in stations])
        patch(dark,[[flank(z,y+v) for v in (0,w)] for z,y,w in
                    [(.671,.58,.001),(.691,.587,.012),(.725,.608,.001)]])
        for j in range(2):
            patch(vinyl,[[flank(.042-s*(.497+.036*j+.103*t),.319+.171*t-.037*t*t+v*t)
                           for v in (0,.025)] for t in steps(.02,1,5)])

    def hood(u,z,h=.008):
        hit = skin.ray_cast((-u,-z,1.5),(0,0,-1),1.1)[0]
        return -u,hit.z+h,z

    # Black Series outer bonnet extractors, outside the safety-car lettering.
    # Sample the crown so the slats stay flush over the front arch.
    for side in sides:
        def vent(u,z,h):
            return hood(side*(u-.027*(z+1.55)),z,h)
        patch(dark,[[vent(mix(lo,hi,t),z,.008) for t in steps(0,1,9)]
                    for z,lo,hi in [(-1.649,.772,.799),(-1.607,.752,.841),
                        (-1.501,.744,.858),(-1.127,.733,.863),(-1.092,.743,.843)]])
        for i in range(5):
            z = -1.563+.094*i
            patch(black,[[vent(u,z+dz+.061*(u-.701),h) for u in steps(.758-.003*i,.841,10)]
                         for dz,h in [(-.024,.009),(.008,.025),(.015,.026),(.024,.009)]])
    word('CROWDSTRIKE',lambda u,v:hood(u,-1.915+v+.124*u*u,.012),.137,1.044)
    formula(lambda u,v:hood(u,-1.531+v),.219)
    word('SAFETY CAR',lambda u,v:hood(u,-1.018+v),.063,1.13)
    word('FIA',lambda u,v:hood(u,-.923+v),.057,1.32)
    # Paired tapered slashes at the front of the bonnet wordmark.
    for j in range(2):
        patch(vinyl,[[hood(-.441-.099*t-.049*j,-1.936+.111*t+dv*t,.013)
                       for dv in (0,.024)] for t in steps(.01,1,5)])


def banners(c):
    for direction,z in [(-1,-.113),(1,.959)]:
        def at(x,y):
            return c.screen(z-direction*y*1.54,direction*x,.012)
        word('AMG',lambda x,y:at(x+.174,y),.127,2.96)
        offset = -.652
        for width in (.094,.07,.06,.05,.034):
            patch(vinyl,[[at(offset+x+y*.92,y) for y in (-.04,.04)] for x in (0,width)])
            offset += width+.014


def tail(c,end):
    # Return the backlight gasket into the hatch under the lower wing.
    patch(black,[[(x,y-h,w) for h in (0,.056)]
                 for u in steps(-.914,.914,24) for x,y,w in [c.screen(c.c,u)]])
    # Gloss black hatch, carried over the rear edge between the two lamp shells.
    patch(black,[[c.deck(z,u,.006) for u in steps(-.596,.596,16)]
                 for z in steps(1.978,c.z,9)])
    patch(black,[[end(u,v,.008) for v in steps(.661+.192*(abs(u)/.596)**5,1,6)]
                 for u in steps(-.596,.596,24)])
    strip(dark,end,-.471,.471,.608,.023,.013,curve=-.042,n=18)
    word('CROWDSTRIKE',lambda u,v:end(1.12*u,.48+v*1.59,.012),.117,1.17)
    lettering('AMG',.056,nickel,lambda u,v:end(-.411+1.73*u,.888+v*1.58,.017),1)
    lettering('GT',.054,nickel,lambda u,v:end(.421+1.62*u,.882+v*1.58,.017),1)
    b.box(black,(0,.279,c.z-.027),(.438,.129,.017),.006)
    word('AMG GT',lambda u,v:(u,.279+v,c.z-.016),.078,1.14)
    for s in sides:
        # Roll the carbon surround into the valance behind each pair of tips.
        patch(black,[[(s*x,y,c.z+dz-.029*(x-.574)/.131) for x,y in [
            (.485,.157),(.505,.281),(.545,.313),(.72,.32),(.773,.298),
            (.797,.241),(.787,.192),(.75,.153),(.531,.141),(.485,.157)]]
            for dz in (-.282,-.067)])
    # Follow the camber of the upper wing, legible from behind.
    def blade(u,v):
        t = .537-v/.304
        h = .031-.025*(t-.39)/.61 if t>.39 else .023+.008*(t-.13)/.26
        return u,1.119+h+.064*t+.004,1.923+.304*t+.052*(u/.961)**2
    word('Black Series',blade,.168,1.62)
