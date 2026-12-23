"""Crowned hatch roofs, swept glazing and integrated tailgates, in local car space."""
import json
import sys
from math import pi, sin
from pathlib import Path

scripts = Path(__file__).resolve().parent
sys.path.insert(0, str(scripts))
from blender_glazing import glazing, lerp
from blender_inserts import bake, parts


def build(model, spec, draft):
    meshes, patch, window = glazing(draft)
    compact, rally, estate = model == 'swift', model == 'falcon', model == 'coast'
    front = spec['frontBase'], spec['roofFront']
    rear = spec['rearBase'], spec['roofRear']
    posts = [front, spec['post']]
    if estate:
        posts.append((1.063, .884))
    posts.append(rear)
    base = 1.038
    height, drop = spec['roofHeight'], spec['drop']
    crown = .081 if compact else .071 if rally else .056
    cross = [0,.5,1] if draft else [0,.055,.19,.34,.5,.66,.81,.945,1]
    if draft and estate:
        # Preserve the shoulder of the long wagon roof over the load bay.
        cross = [0,.18,.5,.82,1]
    along = [0,.5,1] if draft else [0,.11,.5,.89,1]

    def station(z):
        return (z-front[1])/(rear[1]-front[1])

    def rail(z, x):
        # Low outer gutters roll into a shallow crown. The rally roof
        # narrows and drops behind the driver, above the broad quarter.
        t = station(z)
        h = height + crown*sin(pi*t) - drop*t*t
        w = spec['roofWidth'] + .021*sin(pi*t) - (.075 if rally else .041)*t*t
        return x*w, h-.042*x*x-.043*x**10, z

    def pillar(sill, roof, v, x=1):
        # The foot of the tailgate turns onto the rear quarter before the
        # centre of the screen, keeping the shoulders outside the glass.
        t = station(roof)
        inset = max(0,(t-.57)/.43)**2
        # Use the same parameterisation on both sides of every post,
        # including the swept edges of the front and rear glass.
        kick = (.041 if estate else .138 if rally else .087)*t**3
        v += (kick + .031*t)*sin(pi*v)
        width = spec['baseWidth'] - (.084 if rally else .051)*inset
        edge, top, z = rail(roof, x)
        sweep = -.09*(1-t)**3 + .071*t**4
        bow = -.128*(1-t)**3 + .063*inset
        return (lerp(x*width,edge,v) + x*.034*sin(pi*v),
                lerp(base,top,v),
                lerp(sill,z,v) + sweep*sin(pi*v) + bow*(1-x*x)*(1-v))

    for bay,(start,end) in enumerate(zip(posts,posts[1:])):
        patch('paint',lambda u,v: rail(lerp(start[1],end[1],u),2*v-1),along,cross)
        for side in (-1,1):
            def skin(u,v,recess=0):
                sill, roof = [lerp(a,b,u) for a,b in zip(start,end)]
                x,y,z = pillar(sill,roof,v)
                return side*(x-recess),y,z
            low = (spec['belt']-base)/(height-base-.085)
            margins = {
                'swift': [(.061,.038,low,.061),(.041,.204,low,.079)],
                'falcon': [(.05,.042,low,.066),(.045,.268,low,.112)],
                'coast': [(.063,.039,low,.059),(.048,.045,low,.059),(.044,.182,low,.079)]
            }[model][bay]
            def opening(u,v,inset=0):
                if bay:
                    # Lift the lower gasket toward the rear. Keep every
                    # shared pillar and the roof and belt boundaries fixed.
                    t = u*u*(1-u)*4*v*(1-v)
                    if rally:
                        # GR Yaris rear glass rises to a rounded end. Leave
                        # the shared surfaces at the roof and sill untouched.
                        weight = (u/.732)**3*(1-u)/.268
                        r = (v-low)/(.888-low)
                        u -= weight*(.299*(1-r)**3+.05*r**5)
                        v += .38*t
                    elif compact:
                        # Pull the sill forward under the concealed grip.
                        r = (v-low)/(.921-low)
                        u -= (.055 if draft else .144)*(u/.796)**3*(1-u)/.204*max(0,1-2.65*r)**2
                        v += .14*t
                    elif estate and bay == 2:
                        u -= .129*t*v
                        v += .134*min(1,u/.044,(1-u)/.182,v/low)*max(0,(.921-v)/(.921-low))
                return skin(u,v,inset)
            window(opening,margins,side>0,rounded=rally and bay==1)
            if compact and bay == 1:
                # Concealed rear handle in the black sail at the end of the glass.
                # Use the same curved C-pillar for the panel, grip and gasket.
                def sail(u,v):
                    # Share the outer gasket stations so the sail cannot
                    # expose a sliver of paint on either detail level.
                    corner = abs(2*v-1)**12
                    edge = 1-margins[1]-.025*corner-.01
                    h = lerp(low+.044*corner,1-margins[3]-.044*corner,v)
                    return opening(lerp(edge,.978-.076*v,u),h,-.009)
                patch('trim',sail,[0,1] if draft else [0,.5,1],
                      [0,.5,1] if draft else [0,.12,.5,.88,1],side>0)
                if not draft:
                    def grip(u,v):
                        inset = .014+.026*sin(pi*u)*sin(pi*v)
                        return skin(.819+.046*u+.017*v,.33+.362*v,-inset)
                    patch('trim',grip,[0,.25,.75,1],[0,.14,.86,1],side>0)
            if bay < len(posts)-2:
                # Dark B/C pillars separate the roll-down panes.
                def post(u,v):
                    x,y,z = skin(1,lerp(low+.012,.922,v),-.005)
                    return x,y,z+(u-.5)*(.083 if estate else .106)
                patch('trim',post,[0,1],[0,.25,.5,.75,1],side>0)

    for back,(sill,roof) in enumerate([front,rear]):
        def screen(u,v,recess=0):
            x,y,z = pillar(sill,roof,v,2*u-1)
            return x,y,z+(-1 if back else 1)*recess
        low = ((1.258 if back else spec['belt']-.02)-base)/(height-base-(drop if back else 0))
        border = .084 if back else .044
        window(screen,(border,border,low,.089 if back else .063),not back,cross)
        if not draft:
            for a,b in ([(.258,.633)] if back else [(.088,.47),(.507,.865)]):
                def blade(u,v):
                    return screen(lerp(a,b,u),low+.108-.043*u+.014*v,-.008)
                patch('trim',blade,[0,.25,.5,.75,1],[0,1],not back)

    # The road cars have a bonded extension of the roof. The rally wing
    # stands clear of the rear window on two separate side brackets.
    if not rally:
        def lip(u,v):
            x = 2*u-1
            dx,y,z = rail(rear[1],x)
            reach,rise = [(-.082,-.019),(-.041,.013),(.11,.004),(.137,-.012),
                          (.126,-.033),(-.032,-.055)][round(5*v)]
            return dx*1.04,y+rise,z+reach*(1-.22*x*x)
        patch('paint',lip,cross,[0,.4,.8,1] if draft else [0,.2,.4,.6,.8,1],True)

    for finish,(vertices,faces) in meshes.items():
        key = model+('-low' if draft else '')+'-'+finish
        bake(key,vertices,faces,smooth=True,closed=False,crease=.67)


src = scripts.parent/'src'
for model,spec in json.loads((src/'content/hatchbacks.json').read_text()).items():
    for draft in (False,True):
        build(model,spec,draft)
(src/'render/generated/hatchbacks.json').write_text(json.dumps(parts,separators=(',',':'))+'\n')
