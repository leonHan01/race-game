"""Classic hardtop, wedge coupe and open speedster. All stations are local, Y up."""
import json
from math import cos, sin, pi
from pathlib import Path
import sys

scripts = Path(__file__).resolve().parent
sys.path.insert(0, str(scripts))
from blender_glazing import glazing, lerp
from blender_inserts import bake, parts


def build(style, spec, draft):
    muscle, wedge, open_top = style == 'muscle', style == 'retro', style == 'roadster'
    meshes, patch, window = glazing(draft)
    front, rear = spec['frontBase'], spec['rearBase']
    header, tail = spec['roofFront'], spec['roofRear']
    height, width = spec['roofHeight'], spec['roofWidth']
    base = 1.033 if muscle else 1.004
    rise = .048 if muscle else .026
    cross = [0,.18,.5,.82,1] if draft else [0,.052,.155,.31,.5,.69,.845,.948,1]
    along = [0,.5,1] if draft else [0,.11,.5,.89,1]

    # A single longitudinal arch and a single transverse crown, shared by
    # the painted roof, the upper window rails and the ends of both screens.
    def arch(t, x):
        return height + rise*4*t*(1-t) - .039*x*x - .027*x**8

    def roof(u, v):
        x = 2*v-1
        return width*x, arch(u,x), lerp(header,tail,u)

    def rail(u, v, x=1):
        foot = lerp(front,rear,u)
        head = lerp(header,tail,u)
        span = lerp(spec['baseWidth'],width,v) + .021*4*v*(1-v)
        bow = (.048 if muscle else .018 if wedge else .072)*4*v*(1-v)
        return x*span, lerp(base,arch(u,x),v), lerp(foot,head,v) + (2*u-1)*bow

    def screen(u, v, inset=0, back=False):
        x = 2*u-1
        dx,y,z = rail(int(back),v,x)
        sweep = (.052 if back else .117)*(1-x*x)*(1-v)
        return dx,y,z+(1 if back else -1)*(sweep-inset)

    low = (spec['belt']-base)/(height-base)
    window(screen,(.037,.037,low-.016,.056),True,cross)
    if not draft:
        for a,b in [(.083,.468),(.523,.889)]:
            def blade(u,v):
                return screen(lerp(a,b,u),low+.092-.041*u+.013*v,-.009)
            patch('trim',blade,[0,.25,.5,.75,1],[0,1],True)

    if open_top:
        # Fold the exposed header and A-posts over to the cockpit side.
        # Give the glass a second face for the chase camera.
        p, f = meshes['glass']
        offset = len(p)
        p.extend([(x,y,z+.004) for x,y,z in p])
        f.extend([tuple(i+offset for i in reversed(face)) for face in f])
        patch('trim',lambda u,v: screen(u,1-.044*v,.045*v),cross,[0,1],True)
        for side in [-1,1]:
            patch('trim',lambda u,v: screen((1+side)/2,v,.042*u),[0,1],along,side>0)
            # Twin fairings sit behind the fixed roll hoops. Their stations
            # taper smoothly into the deck without disturbing the door line.
            def fairing(u,v):
                theta = pi*v
                scale = 1-u*u*.83
                x = side*.348 - .302*scale*cos(theta)
                z = .592 + .998*u
                y = 1.102 + (.364*(1-u)**2*(1+1.32*u)+.033)*sin(theta)
                return x,y,z
            cuts = [0,.35,.72,1] if draft else [0,.08,.18,.31,.46,.62,.79,.91,1]
            turns = [i/(6 if draft else 12) for i in range(7 if draft else 13)]
            patch('paint',fairing,cuts,turns)
            def bulkhead(u,v):
                x,y,z = fairing(0,u)
                return x,lerp(1.063,y,v),z
            patch('trim',bulkhead,turns,[0,1],True)
    else:
        patch('paint',roof,along,cross)
        for side in [-1,1]:
            def flank(u,v,inset=0):
                x,y,z = rail(u,v)
                return side*(x-inset),y,z
            # The wedge has a single door light. Its steep trailing edge
            # leaves a painted pillar in front of the louvred backlight.
            def opening(u,v,inset=0):
                if muscle:
                    # Challenger quarter sill turns up behind the door.
                    z = rail(u,v)[2]
                    v += .258*max(0,z-.606)*min(1,(1-u)/.198)*min(1,v/sill)*max(0,(.935-v)/(.935-sill))
                if wedge:
                    # FC door glass ends just behind the seat. The deep
                    # body-coloured pillar separates it from the hatch.
                    a,z = rail(0,v)[2],rail(1,v)[2]
                    tail = .553-.152*v**3-.069*(1-v)**5
                    edge = (tail-a)/(z-a)
                    u = lerp(0,edge,u/.81) if u<=.81 else lerp(edge,1,(u-.81)/.19)
                return flank(u,v,inset)
            sill = (spec['belt']-base)/(height-.066-base)
            window(opening,(.042,.198 if muscle else .19,sill,.065),side>0,rounded=wedge)
            if muscle:
                def divider(u,v):
                    h = lerp(sill+.035,.934,v)
                    z = lerp(.606,.568,v) + .017*(2*u-1)
                    a,b = rail(0,h)[2], rail(1,h)[2]
                    return flank((z-a)/(b-a),h,-.005)
                patch('trim',divider,[0,1],[0,.25,.5,.75,1],side>0)

        def back(u,v,inset=0):
            return screen(u,v,inset,True)
        window(back,(.127 if muscle else .071,)*2+(.301 if muscle else .284,.075),False,cross)
        if muscle:
            meshes['accent'] = ([],[])
            for side in [-1,1]:
                def stripe(u,v):
                    x = side*(.13+.18*v)
                    return x,arch(u,x/width)+.004,lerp(header,tail,u)
                patch('accent',stripe,along,[0,1],side<0)
        else:
            # Match each transverse slat to both guide rails, using the
            # backlight stations rather than independent tilted boxes.
            for side in [-1,1]:
                def guide(u,v):
                    return back(.5+side*(.414+.019*u),lerp(.227,.97,v),-.018)
                patch('trim',guide,[0,1],[0,.25,.5,.75,1],side<0)
            count = 5 if draft else 7
            for i in range(count):
                t = .928-i*(.613/(count-1))
                def slat(u,v):
                    x,y,z = back(.069+.862*u,t,-.016)
                    reach, lift = [(0,.002),(.026,.024),(.139,.009),(.14,-.009)][round(3*v)]
                    return x,y+lift,z+reach
                patch('trim',slat,[0,.5,1] if draft else [0,.24,.5,.76,1],[0,1/3,2/3,1],True)

    for finish,(vertices,faces) in meshes.items():
        key = style+('-low' if draft else '')+'-'+finish
        bake(key,vertices,faces,smooth=True,closed=False,crease=.65)


src = scripts.parent/'src'
for style,spec in json.loads((src/'content/classic-cabs.json').read_text()).items():
    for draft in (False,True):
        build(style,spec,draft)
(src/'render/generated/classics.json').write_text(json.dumps(parts,separators=(',',':'))+'\n')
