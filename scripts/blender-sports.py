"""Loft three front clips from the same wheel-house sections used in the game."""
import sys
import json
from pathlib import Path
from math import sin, pi

sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender_inserts import bake, parts

source, output = map(Path, sys.argv[sys.argv.index('--')+1:])
joints = json.loads(source.read_text())

# Half sections in game coordinates, from the centreline to the floor.
# The low centre of the prototype ends ahead of the two headlamp pods.
lips = {
    'prototype': [(0,.561,-2.267),(.213,.576,-2.234),(.573,.628,-2.102),
                  (.829,.699,-2.081),(.984,.647,-2.014),(1.009,.585,-2.006),
                  (1.022,.461,-2.01),(1.034,.321,-2.033),(1.03,.258,-2.06)],
    'supercar': [(0,.772,-2.207),(.409,.758,-2.181),(.605,.751,-2.141),
                 (.841,.781,-2.072),(.968,.778,-1.997),(.989,.714,-1.995),
                 (.982,.51,-2.01),(1.02,.348,-2.051),(1.026,.258,-2.087)],
    'coupe': [(0,.859,-2.162),(.506,.84,-2.143),(.672,.813,-2.108),
              (.843,.811,-2.064),(.939,.776,-2.007),(.965,.715,-2.004),
              (.98,.554,-2.02),(.958,.354,-2.042),(.951,.258,-2.057)],
}


def mix(a, b, t):
    return tuple(x+(y-x)*t for x,y in zip(a,b))


def clip(style, joint):
    points, faces, dark = [], [], []
    def quad(a,b,c,d,carbon=False):
        i = len(points)
        points.extend([a,b,c,d])
        if carbon:
            dark.append(len(faces))
        faces.append((i,i+1,i+2,i+3))

    proto, gt = style == 'prototype', style == 'supercar'
    lip = lips[style]
    def rail(i,t):
        x,y,z = mix(lip[i],joint[i],t)
        # Round the leading edge and fair the outboard shoulder back to the arch.
        return (x + .018*sin(pi*t)*min(i/4,1),
                y + (.056 if i < 5 else .022 if i < 7 else 0)*sin(pi*t),z)

    # Lamp shells and lenses follow the same bonnet rails.
    def skin(u,t,lift=0):
        i = min(3,int(u))
        x,y,z = mix(rail(i,t),rail(i+1,t),u-i)
        return x,y+lift,z-lift*.62

    for i in range(8):
        for a,b in zip([0,.18,.46,.74],[.18,.46,.74,1]):
            quad(rail(i,a),rail(i,b),rail(i+1,b),rail(i+1,a))

    # Bumper grid. Each opening replaces the original panel, with a rolled
    # painted edge and a dark return to the recessed radiator face.
    rows = [lip[:5]]
    for j in range(1,5):
        edge = lip[4+j]
        width = ([.142,.119,.087,.091] if proto else
                 [.442,.584,.474,.44] if gt else [.265,.291,.322,.335])[j-1]
        gap = .084 if gt else .096 if not proto else .463
        h = ([.459,.38,.301,.258] if proto else [.703,.614,.327,.258] if gt
             else [.722,.561,.341,.258])[j-1]
        depth = ([2.254,2.201,2.198,2.242] if proto else [2.214,2.154,2.18,2.222] if gt
                 else [2.181,2.169,2.187,2.202])[j-1]
        rows.append([(0,h,-depth),(width,h-.012*(j<4),-depth+.026),
                     (width+gap, (.502 if proto and j==1 else h)+.016*(j<4),-depth+(.149 if proto else .057)),
                     (edge[0]-.094,edge[1]-.007*(j<4),edge[2]-.063),edge])

    if not proto and not gt:
        # The outer ducts stop above the chin and flare towards the wheel.
        rows[1][2] = (.379,.658,-2.124)
        rows[2][2] = (.408,.546,-2.121)
        rows[3][2] = (.437,.421,-2.114)
        rows[1][3] = (.765,.697,-2.084)
        rows[2][3] = (.843,.591,-2.08)
        rows[3][3] = (.873,.415,-2.092)
        # Carry the blade down the cheek on the same bumper grid.
        def curtain(j,u):
            x,y,z = mix(rows[j][3],rows[j][4],u)
            return x,y,z-.014
        for j in (0,1,2):
            a,b = [.776,.563,.448,.193][j:j+2]
            c,d = [.967,.909,.825,.255][j:j+2]
            quad(curtain(j,a),curtain(j,c),curtain(j+1,d),curtain(j+1,b),True)
    for j in range(4):
        for i in range(4):
            if 1 <= j <= 2 and (i in (0,2) if not proto else i in (1,2)):
                continue
            quad(rows[j][i],rows[j][i+1],rows[j+1][i+1],rows[j+1][i],j==3)

    def aperture(i):
        centre = mix(rows[1][i],rows[3][i+1],.5)
        ring = [rows[j][k] for j,k in [(1,i),(1,i+1),(2,i+1),(3,i+1),(3,i),(2,i)]]
        for inset,depth,carbon in [(.115,.008,False),(.24,.106,True)]:
            inner = []
            for p in ring:
                x,y,z = mix(p,centre,inset)
                inner.append((x if p[0] else 0,y,z+depth))
            for k in range(6 if i else 4):
                quad(ring[k],ring[(k+1)%6],inner[(k+1)%6],inner[k],carbon)
            ring = inner
        quad(ring[0],ring[1],ring[2],ring[5],True)
        quad(ring[5],ring[2],ring[3],ring[4],True)
        if not proto:
            # Short rolled fins stop inside the throat. The upper and lower
            # halves are matched separately around the widest section.
            def vane(t,u,h):
                a,b,c,d = (0,1,5,2) if t<1 else (5,2,4,3)
                a,b = mix(ring[a],ring[b],u),mix(ring[c],ring[d],u)
                x,y,z = mix(a,b,t if t<1 else t-1)
                return x,y+h,z-.013+.48*h
            for t in ([.35,.78,1.22,1.55,1.84] if gt else [.48,.88,1.33,1.68]):
                start = .06 if i else 0
                quad(vane(t,start,.013),vane(t,.946,.013),vane(t,.946,0),vane(t,start,0),True)
    aperture(1 if proto else 0)
    aperture(2)

    # A continuous undertray projects ahead of the ducts, then rolls under.
    for i in range(4):
        def floor(k,step):
            x,y,z = rows[4][k]
            dy,dz = [(0,0),(-.012,-.064),(-.046,-.059),(-.046,.112)][step]
            return x*(1+.026*(step>0)),y+dy,z+dz
        for j in range(3):
            quad(floor(i,j),floor(i+1,j),floor(i+1,j+1),floor(i,j+1),True)
    # The lamps climb the fenders. Use the same parameterisation for the
    # dark buckets and the bright elements to retain the sweep in profile.
    def lamp(u,v,lift):
        if proto:
            # Upright matrix behind a clear, rounded wheel-pod cover.
            inset = .027*(2*v-1)**8
            return (.661+inset+(.271-2*inset)*u,
                    .455+.523*v+.017*(1-2*v)*(2*u-1)**6,
                    -2.16+.048*u+.066*v+.034*v*v-lift)
        if gt:
            return skin(1.98+1.93*u+.065*v,.046+.035*u+(.184+.263*u)*v,lift)
        return skin(.79+2.867*u+.19*v,.076+.093*u+.514*v*(.084+.916*u),lift)

    def band(a,b,c,d,h,steps):
        for j in range(steps):
            u,v = a+(b-a)*j/steps,a+(b-a)*(j+1)/steps
            quad(lamp(u,c,h),lamp(u,d,h),lamp(v,d,h),lamp(v,c,h),True)
    # Each row follows the same curved skin including the lens corners.
    for a,b in ([(0,.13),(.13,.87),(.87,1)] if proto else [(0,.5),(.5,1)]):
        band(0,1,a,b,.015,8)
    if proto:
        # Close the pod against the leading edge, with a solid return
        # down the sides and a fairing into the raised front fender.
        def seat(u,v):
            if v == 1:
                return skin(2.38+1.23*u,.79)
            x,y,z = lamp(u,v,0)
            return x,y,z+.204
        for a,b in [(0,.13),(.13,.87),(.87,1)]:
            for u in (0,1):
                edge = [lamp(u,a,.015),seat(u,a),seat(u,b),lamp(u,b,.015)]
                quad(*(edge if u==0 else reversed(edge)))
        for i in range(8):
            a,b = i/8,(i+1)/8
            quad(lamp(a,1,.015),seat(a,1),seat(b,1),lamp(b,1,.015))
            quad(lamp(b,0,.015),seat(b,0),seat(a,0),lamp(a,0,.015),True)
    bake(style, points, faces, closed=False, smooth=True, crease=.65, accent_faces=dark)
    points.clear()
    faces.clear()
    dark.clear()
    if proto:
        for u in (.079,.32,.561):
            band(u,u+.122,.112,.377,.023,1)
        for t in [.544,.771]:
            band(.137,.748,t,t+.112,.024,3)
        band(.876,.934,.104,.847,.024,1)
    elif gt:
        band(.038,.94,.15,.355,.026,8)
        band(.857,.94,.355,.846,.026,1)
        for u in (.57,.679,.788):
            band(u,u+.052,.371,.694,.025,1)
    else:
        band(.057,.952,.641,.828,.027,8)
        band(.115,.232,.175,.641,.027,1)
        band(.707,.814,.175,.641,.027,1)
        for u in (.298,.439,.58):
            band(u,u+.073,.29,.528,.026,1)
    bake(style+'-lamp',points,faces,closed=False,smooth=True,crease=.55)
    if proto:
        # Taper the twin centre stripes right down to the leading edge.
        points.clear()
        faces.clear()
        def stripe(t, outside):
            x = .021 + (.042+.039*t)*outside
            a,b = rail(0,t),rail(1,t)
            _,y,z = mix(a,b,x/b[0])
            return x,y+.008,z
        for a,b in zip([0,.18,.46,.74],[.18,.46,.74,1]):
            quad(stripe(a,0),stripe(b,0),stripe(b,1),stripe(a,1))
        bake('nose-band',points,faces,closed=False,smooth=True)


for name, section in joints.items():
    clip(name,section)
output.write_text(json.dumps(parts,separators=(',',':'))+'\n')
print('Front clip triangles per side', {k:len(v['i'])//3 for k,v in parts.items()})
