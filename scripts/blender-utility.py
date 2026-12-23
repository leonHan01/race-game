"""Continuous cab, pillars and glazing for the pickup, desert racer, expedition SUV and van."""
import json
import sys
from math import sin, pi
from pathlib import Path

scripts = Path(__file__).resolve().parent
sys.path.insert(0, str(scripts))
from blender_inserts import bake, parts
from blender_glazing import glazing, lerp

src = scripts.parent/'src'
specs = json.loads((src/'content/utility-cabs.json').read_text())


def cab(style, spec, draft):
    van, suv = style == 'van', style == 'suv'
    meshes, patch, window = glazing(draft)

    front = spec['frontBase'],spec['roofFront']
    back = spec['rearBase'],spec['roofRear']
    # Each pair gives the foot and crown of a post. The last bay of
    # the van is a solid cargo side under the same continuous roof.
    posts = [front]
    if suv:
        posts.extend([(.257,.188),(1.068,.994)])
    if van:
        posts.append((.171,.156))
    posts.append(back)
    height = spec['roofHeight']
    base = 1.092
    width = spec['baseWidth']
    roof = spec['roofWidth']

    def edge(v):
        return lerp(width,roof,v)+(.036 if not van else .024)*sin(pi*v)

    def crown(z):
        t = (z-front[1])/(back[1]-front[1])
        return height + (.026 if van else .042)*sin(pi*t)

    def top(z,x):
        return crown(z)-.032*x*x-.052*x**12

    def corner(x,y,z):
        # Fold the rear pillar into the rounded tail lamp shoulder. The
        # outside corners turn sooner than the centre of the back doors.
        if z < 1.67:
            return x,y,z
        t = min(1,(z-1.67)/.29)
        t = t*t*(3-2*t)
        low = max(0,1-(y-base)/.44)
        return (x*(1-t*(.021+.027*low)),y,
                z-t*x**6*((.079 if van else .054)+.063*low))

    # The outer roof rows share the top edge of the doors and glazing.
    along = [0,.5,1] if draft else [0,.11,.5,.89,1]
    cross = [0,.5,1] if draft else [0,.06,.24,.5,.76,.94,1]
    def roof_skin(z,u):
        x = 2*u-1
        return corner(x*roof,top(z,x),z)
    if van:
        cross = ([0,.25,.5,.75,1] if draft else [0,.055,.25,.445,.5,.555,.75,.945,1])
    for bay,(start,end) in enumerate(zip(posts,posts[1:])):
        panel = van and bay==1
        cuts = [0,.5,.82,.94,1] if panel else along
        patch('paint',lambda u,v: roof_skin(lerp(start[1],end[1],u),v),cuts,cross)
        for side in [-1,1]:
            def skin(u,v,recess=0):
                sill, rail = [lerp(a,b,u) for a,b in zip(start,end)]
                z = lerp(sill,rail,v)
                return corner(side*(edge(v)-recess),lerp(base,top(rail,1),v),z)
            if panel:
                patch('paint',skin,cuts,[0,.12,.5,.88,1] if not draft else [0,.5,1],side>0)
                continue
            low = (spec['belt']-base)/(height-.084-base)
            margins = {
                'raid': [(.067,.096,low,.072)],
                'truck': [(.077,.115,low,.105)],
                'suv': [(.073,.042,low,.079),(.058,.058,low+.023,.079),(.05,.206,low+.072,.079)],
                'van': [(.067,.048,low-.018,.116)],
            }[style][bay]
            cargo = suv and bay == 2
            def aperture(u,v,inset=0):
                # Raise the back corner of the van door and the wagon's
                # luggage light without changing their shared roof edges.
                if cargo or van:
                    r = u/(1-margins[1])
                    lift = .29*r**3 if cargo else .04*max(0,(r-.77)/.23)**2
                    fall = max(0, (1-margins[3]-v)/(1-margins[3]-margins[2]))
                    v += .81*lift*min(1,(1-u)/margins[1])*min(1,v/margins[2])*fall
                return skin(u,v,inset)
            window(aperture,margins,side>0,rounded=cargo)
            if van or style=='truck':
                # Narrow front quarter next to the van mirror, short
                # fixed rear light on the pickup's shorter cab.
                def divider(u,v):
                    t = lerp(margins[2]+.012,1-margins[3]-.012,v)
                    z = lerp(-.72,-.63,v) if van else lerp(.103,.083,v)
                    z += (u-.5)*(.031 if van else .087)
                    a,b = lerp(*start,t),lerp(*end,t)
                    return skin((z-a)/(b-a),t,-.004)
                patch('trim',divider,[0,1],[0,.25,.5,.75,1],side>0)
            if suv and bay == 0:
                # The exposed pillar stops at the glass rails.
                def post(u,v):
                    x,y,z = skin(1,lerp(.257,.912,v),-.009)
                    return x,y,z+(u-.5)*.116
                patch('trim',post,[0,1],[0,.33,.66,1],side>0)

    for rear,(sill,rail) in enumerate([front,back]):
        def screen(u,v,recess=0):
            x = 2*u-1
            bow = (.042 if rear else .119)*(1-x*x)*(1-v)
            z = lerp(sill,rail,v)+(1 if rear else -1)*(bow-recess)
            return corner(x*edge(v),lerp(base,top(rail,x),v),z)
        low = (spec['belt']-base)/(height-base)
        if rear and van:
            # Two windows straddle the centre joint of the cargo doors.
            for j in [0,1]:
                window(lambda u,v,r: screen((u+j)/2,v,r),
                       (.141 if j==0 else .052,.052 if j==0 else .141,.342,.179))
        else:
            margin = (.079,.079,low+.052,.106) if rear else (.046,.046,low-.029,.071)
            window(screen,margin,not rear,cross)
            if not draft:
                # Carry the parked blades across the new curved glass.
                for a,b in ([(.26,.641)] if rear else [(.108,.478),(.526,.884)]):
                    def blade(u,v):
                        h = low+.129-.048*u+.013*v
                        return screen(lerp(a,b,u),h,-.009)
                    if not rear or suv:
                        patch('trim',blade,[0,.25,.5,.75,1],[0,1],not rear)

    for finish,(points,faces) in meshes.items():
        key = style+('-low' if draft else '')+'-'+finish
        bake(key,points,faces,smooth=True,closed=False,crease=.71)


for style, spec in specs.items():
    for draft in [False,True]:
        cab(style,spec,draft)
destination = src/'render/generated/utility.json'
destination.write_text(json.dumps(parts,separators=(',',':'))+'\n')
print('Cab triangles:',{name:len(data['i'])//3 for name,data in parts.items()})
