"""SU7 Ultra cooling ducts. Use the original bonnet and bumper stations at every seam."""
import __main__ as b
from __main__ import black, dark, skirt, mix, patch, steps


def vented_panel(surface, us, vs, openings):
    # Replace rectangular regions of the skin, leaving the adjacent panel
    # boundaries unchanged. road_body welds these returns before shading.
    holes = set()
    for left, right, low, high, profile in openings:
        i, j = us.index(left), us.index(right)
        k, l = vs.index(low), vs.index(high)
        holes.update((x,y) for x in range(i,j) for y in range(k,l))
        duct(surface, us[i:j+1], vs[k:l+1], profile)

    vertices, indices, faces = [], {}, []
    def vertex(i,j):
        if (i,j) not in indices:
            indices[i,j] = len(vertices)
            vertices.append(surface(us[i],vs[j],0))
        return indices[i,j]
    for j in range(len(vs)-1):
        for i in range(len(us)-1):
            if (i,j) not in holes:
                faces.append((vertex(i,j),vertex(i+1,j),vertex(i+1,j+1),vertex(i,j+1)))
    b.piece(b.paint,vertices,faces)


def duct(surface, us, vs, profile):
    # Match even the close-spaced wheel-arch stations on the outside,
    # then redistribute the samples along the rounded mouth and throat.
    def fractions(values):
        n = len(values)-1
        return [mix((x-values[0])/(values[-1]-values[0]),i/n,.35)
                for i,x in enumerate(values)]
    def loop(xs,ys,sample):
        return ([sample(x,ys[0]) for x in xs[:-1]] +
                [sample(xs[-1],y) for y in ys[:-1]] +
                [sample(x,ys[-1]) for x in xs[:0:-1]] +
                [sample(xs[0],y) for y in ys[::-1]])
    xs,ys = fractions(us),fractions(vs)
    def point(x,y,scale,height):
        # Round a tapered rectangle without collapsing the corners of the floor.
        a,c = 2*x-1,2*y-1
        radius = scale/(1+(a*c)**8)**.125
        u,v = profile((1+a*radius)/2,(1+c*radius)/2)
        return surface(u,v,height)
    def rim(scale,height):
        return loop(xs,ys,lambda x,y:point(x,y,scale,height))

    edge = rim(1,0)
    patch(b.paint,[loop(us,vs,lambda u,v:surface(u,v,0)),edge])
    patch(black,[edge,rim(.986,.005),rim(.94,.007),rim(.904,.002)])
    patch(dark,[[point(x,y,.79,-.063) for x in xs] for y in ys])
    patch(skirt,[rim(.904,.002),rim(.862,-.017),rim(.79,-.063)])


def bonnet(deck, us, zs):
    def surface(u,z,height):
        return deck(z,u,height)

    openings = []
    mid = len(us)//2
    back = next(z for z in zs if z > -1.35)
    for side in (-1,1):
        def profile(x,t,s=side):
            # A narrow painted spine separates the two flared carbon surrounds.
            a = x if s>0 else 1-x
            u = mix(.115+.043*t,.452+.094*t,a)
            return s*u,mix(-2.401+.106*a,-1.435,t)
        left,right = sorted([us[mid+side],us[mid+10*side]])
        openings.append((left,right,zs[2],back,profile))
    vented_panel(surface,us,zs,openings)

    # Seat both ends of each folded blade in the tapered side walls.
    for *_,profile in openings:
        for station in (.34,.56,.78):
            patch(black,[[surface(*profile(x,station+dt),height) for dt,height in
                          [(-.087,-.064),(-.02,-.031),(0,-.023),(.009,-.025),(.017,-.064)]]
                         for x in steps(.067,.933,12)])


def bumper(surface, us, vs):
    mid = len(us)//2
    def radiator(x,t):
        return (2*x-1)*(.406+.017*t),mix(.082,.377,t)
    openings = [(us[mid-7],us[mid+7],.056,.44,radiator)]
    for side in (-1,1):
        def brake(x,t,s=side):
            a = x if s>0 else 1-x
            return s*mix(.551-.106*t,.856-.041*t,a),mix(.117+.042*a,.423+.019*a,t)
        left,right = sorted([us[mid+7*side],us[mid+16*side]])
        openings.append((left,right,.102,.512,brake))
        def curtain(x,t,s=side):
            a = x if s>0 else 1-x
            return s*mix(.919-.045*t,.974+.009*t,a),mix(.182,.566+.016*a,t)
        left,right = sorted([us[mid+16*side],us[mid+22*side]])
        openings.append((left,right,.166,.615,curtain))
    vented_panel(surface,us,vs,openings)


def splitter(face,side):
    # The centre tunnel sits between the two shutter banks. Carry the
    # horizontal blades around the corners into the individual brake ducts.
    for v in (.153,.218,.283):
        patch(black,[[face(side*u,v+dy,h) for dy,h in
                     [(-.016,-.056),(-.006,-.026),(.004,-.023),(.016,-.055)]]
                    for u in steps(.117,.364,10)])
    patch(black,[[face(side*(.117+du),v,h) for du,h in
                 [(-.011,-.062),(-.009,.006),(-.004,.012),(.005,.012),(.01,.005),(.012,-.062)]]
                 for v in steps(.078,.38,9)])
    patch(black,[[face(side*mix(.484,.849,t),.284+.027*t+dy,h) for dy,h in
                 [(-.028,-.059),(-.01,-.027),(.005,-.021),(.021,-.056)]]
                 for t in steps(0,1,10)])
    # Join the upper edges of the three inlets just below the number plate.
    patch(black,[[face(side*u,v+dv,h) for dv,h in
                 [(-.017,-.003),(-.009,.013),(.009,.016),(.019,.006),(.022,-.004)]]
                 for u,v in [(0,.376),(.204,.376),(.358,.378),(.419,.385),(.473,.417),
                             (.54,.429),(.638,.437),(.752,.441),(.803,.427),(.824,.386)]])
    patch(black,[[face(side*u,v+dv,h) for dv,h in
                 [(.024,-.012),(.017,.021),(.003,.039),(-.012,.041),(-.028,.016)]]
                 for u,v in [(0,.053),(.2,.053),(.412,.057),(.49,.063),(.63,.078),
                             (.766,.099),(.855,.137),(.914,.199),(.953,.321),(.969,.429)]])
