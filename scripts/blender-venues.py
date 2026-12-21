"""nice -n 15 blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-venues.py
Metres, Z up. The fronts of the infield exhibits face -Y (Three.js +Z).
"""
from pathlib import Path
from math import sin, cos, tau
import sys
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender_scenery import box, face, finish, save, stem

ink, steel, silver = '172432', '354858', '96abb2'
ivory, gold, red, blue = 'fff1d5', 'ffb522', 'ef452c', '128caa'


def panel(x, y, z, w, h, color, lean=0):
    face([(x + u*w/2 + v*lean/2, y, z + v*h/2)
          for u, v in [(-1,-1),(1,-1),(1,1),(-1,1)]], color)


def join(a, b, color):
    for k in range(len(a)):
        face([a[k-1], a[k], b[k], b[k-1]], color)


# Warren truss. The runtime pitches each bay along the dome's curved soffit.
for z, c in [(-.18, steel), (-2.25, '516572')]:
    box((0,0,z), (40,.52,.32), c)
for j in range(8):
    x = j*5 - 20
    a, b = (-.18, -2.25) if j % 2 == 0 else (-2.25, -.18)
    stem((x,0,a), (x+5,0,b), .19, '71818a', 4)
for x in (-19.85,0,19.85):
    box((x,0,-1.21), (.28,.33,2.15), steel)
finish('truss', (0,12,6))

# Pendant with folded reflector and paired suspension brackets. The luminous
# underside is a separate unlit quad, flush with the lower rim.
for x in (-2.75,2.75):
    box((x,0,-.25),(.095,.16,.56),silver)
join([(a*3.25,b*.35,-.46) for a,b in [(-1,-1),(-1,1),(1,1),(1,-1)]],
     [(a*3.72,b*.66,-.84) for a,b in [(-1,-1),(-1,1),(1,1),(1,-1)]],steel)
box((0,0,-.89),(7.44,1.32,.105),ink)
finish('pendant', (0,12,3.59))

# Tapered barriers share both paint batches. Keep the foot at the physical
# boundary, with the battered upper section inset on both sides.
profile = [(-.5,-.5),(-.5,-.31),(-.31,-.04),(-.245,.5),
           (.245,.5),(.31,-.04),(.5,-.31),(.5,-.5)]
for i,c in enumerate([steel,'afb9bf','ffffff','e3e8e7','ffffff','afb9bf',steel]):
    a,b = profile[i:i+2]
    face([(x,y,z) for (x,z),y in [(a,-.5),(b,-.5),(b,.5),(a,.5)]],c)
for y in (-.5,.5):
    face([(x,y,z) for x,z in profile], '8b989f')
finish('barrier',(0,-8,.45))


# Low-wing trainer with a glazed tandem canopy and an exposed three-blade prop.
def loft(profile, colors, n=12):
    previous = None
    for j, (y,z,w,h) in enumerate(profile):
        ring = [(w*sin(tau*i/n),y,z+h*cos(tau*i/n)) for i in range(n)]
        if previous:
            join(previous, ring, colors[j-1])
        else:
            face(ring[::-1], colors[0])
        previous = ring
    face(previous, colors[-1])


loft([(-4.9,2.24,.12,.12),(-4.5,2.24,.47,.47),(-4.42,2.24,.51,.51),
      (-4.21,2.24,.85,.87),(-3.85,2.24,.97,.99),(-2.9,2.24,1,1.03),
      (-2.72,2.24,1,1.03),(-1.4,2.23,.97,1.04),(1.4,2.3,.79,.88),
      (3.7,2.47,.51,.55),(4.02,2.49,.47,.49),(4.45,2.53,.41,.43),
      (4.72,2.55,.38,.4),(6.48,2.62,.16,.2)],
     [red,ivory,ink,steel,ink,ivory,gold,gold,gold,ink,ivory,ink,gold])
loft([(-2.2,2.69,.67,.34),(-1.31,2.94,.72,.86),(-1.2,2.96,.73,.86),
      (-.21,2.97,.72,.9),(-.1,2.97,.72,.9),(1.02,2.9,.64,.82),
      (1.14,2.9,.64,.81),(2.22,2.74,.48,.34)],
     ['529db0',ink,'247188',ink,'27607a',ink,'347a93'])
for i in range(3):
    t = tau*i/3 + .12
    for lo, hi, w, tip, tint in [(.26,1.63,.09,.15,ink),(1.63,1.91,.15,.09,gold)]:
        face([(sin(t)*r+cos(t)*u,-4.46,2.24+cos(t)*r-sin(t)*u)
              for r,u in [(lo,-w),(lo,w),(hi,tip),(hi,-tip)]], tint)
for s in (-1,1):
    for tail in (False, True):
        prev = None
        for f,c in [(0,gold),(.68,gold),(.74,ink),(.83,ivory),(.89,ink),(1,red)]:
            x,y,z = (2.7*f,5.35+.54*f,2.57) if tail else (7.85*f,-1.08+.7*f,1.79+.69*f)
            chord = (.97 if tail else 1.88)*(1-.56*f)
            ring = [(x*s,y+v*chord,z+h*chord) for v,h in [(-1,0),(-.68,.13),(.14,.09),(1,0),(-.65,-.06)]]
            if prev:
                join(prev,ring,c)
            prev = ring
        face(prev,red)
    face([(s*.08,y,z) for y,z in [(3.86,2.69),(5.58,4.79),(6.36,4.78),(6.58,2.59)]],red)
    for z,w in [(3.03,1.38),(3.39,1.12)]:
        face([(s*.09,y,h) for y,h in [(6.5-w,z),(6.5,z),(6.49,z+.19),(6.65-w,z+.19)]],ivory)
    stem((1.4*s,-1.2,1.86),(1.88*s,-1.78,.46),.115,silver,6)
    stem((1.86*s,-1.78,.46),(2.18*s,-1.78,.46),.46,ink,12,ink)
    stem((2.18*s,-1.78,.46),(2.2*s,-1.78,.46),.225,silver,8,steel)
    # Safety cones under the wing tips.
    for x,y in [(8.1*s,-2.3),(3.1*s,-5.2)]:
        box((x,y,.065),(.61,.61,.13),ink)
        for a,b,c in [(.1,.47,red),(.47,.65,ivory),(.65,.94,red)]:
            stem((x,y,a),(x,y,b),.28-.24*a,c,8,c,(.28-.24*b)/(.28-.24*a))
stem((0,4.9,2.36),(0,5.65,.31),.09,steel)
stem((-.11,5.65,.31),(.11,5.65,.31),.31,ink,10,ink)
finish('trainer', (-23,0,0))

# Race control. A cantilevered glazed room, checked fascia and textile fins.
box((0,0,1.9),(13,5.4,3.8),steel)
for i in range(3):
    x = (i-1)*4.18
    panel(x,-2.72,1.64,3.8,3.25,ink)
    for j in range(8):
        panel(x,-2.74,.22+j*.38,3.62,.34,'506274')
    panel(x,-2.76,3.41,3.65,.09,'fff6d3')
for z,w,h,c in [(3.8,16,.69,red),(4.24,16.1,.23,ivory),(5.4,15.5,2.2,ink),
                (6.55,16.4,.32,red),(6.85,16.8,.29,steel)]:
    box((0,0,z),(w,6.6,h),c)
for s in (-1,1):
    for j in range(10):
        x = (j-4.5)*1.53
        panel(x,s*3.31,5.43,1.43,1.83,'255071' if j%3 else '377594')
        panel(x,s*3.32,6.07,1.43,.44,'90d6ec')
        panel(x-.19,s*3.34,5.4,.16,1.63,'5292b8',.82)
    for j in range(4):
        box((7.76*s,(j-1.5)*1.58,5.43),(.05,1.49,1.84),'2e6886')
    # Tilted floodlight banks above the press room.
    x = s*5.65
    box((x,0,7.88),(.19,.25,2),silver)
    box((x,0,9.15),(4.48,.53,1.69),ink)
    for j in range(5):
        for z in (8.79,9.52):
            panel(x+(j-2)*.85,-.28,z,.69,.58,'fffbe4')
    x = s*9.4
    stem((x,0,0),(x,0,11.6),.084,silver)
    box((x,0,.31),(.84,.84,.62),ink)
    def cloth(f,h):
        return (x+s*2.28*f,.34*sin(5*f+h*.22),h-.9*f)
    for j in range(6):
        a,b = j/6,(j+1)/6
        for lo,hi,c in [(3,5,ink),(5,5.4,ivory),(5.4,9.9,red),(9.9,11.54,ink)]:
            face([cloth(a,lo),cloth(b,lo),cloth(b,hi),cloth(a,hi)],c)
        for k in range(4):
            lo = 9.9+.41*k
            if (k+j)%2:
                face([(u,v-.023,w) for u,v,w in
                      [cloth(a,lo),cloth(b,lo),cloth(b,lo+.41),cloth(a,lo+.41)]],ivory)
# A high-contrast checker ribbon is visible even when the shutters are behind the barriers.
for j in range(44):
    panel((j-21.5)*.36,-3.32,3.63+.34*(j%2),.36,.34,ivory)
finish('race-control',(0,0,0))

# Portal crane with splayed legs, suspended spreader, two corrugated freight
# containers and striped crash protection on the running gear.
orange = 'f59420'
for s in (-1,1):
    x = 8*s
    box((x,0,.6),(1.44,6.48,1.14),ink)
    for y in (-2.42,2.42):
        stem((x,y,.92),(s*7.42,y*.24,7.52),.54,orange,4)
        box((x,y,1.15),(1.26,1.58,1.96),gold)
        for j in range(3):
            panel(x,y-.799,.57+.56*j,1.28,.25,ink,s*.34)
    box((x,0,7.3),(1.7,3.18,1.43),steel)
    box((x,0,8.09),(1.2,2.6,.19),gold)
    for k in range(4):
        panel(x,-1.61,7.08+k*.17,.91,.094,ink)
for y in (-.98,.98):
    box((0,y,7.6),(18,.48,.87),orange)
    box((0,y,7.12),(18,.64,.16),gold)
    box((0,y,8.12),(18,.65,.17),gold)
    box((-1,y,7.76),(3.9,.77,1.18),steel)
    for x in (-2.53,.53):
        stem((x,y,7.41),(x,y,5.64),.058,ink,5)
box((-1,0,5.63),(6.4,2.55,.32),gold)
for k in range(12):
    panel(-3.85+k*.52,-1.29,5.63,.26,.32,ink,.18)
for x,y,z,col,rib in [(-1,0,2.91, '155273',blue), (2.55,2.72,0,'9c3620',red),
                       (2.63,-2.81,0,'155273','2494a1')]:
    box((x,y,z+1.27),(6.06,2.42,2.54),col)
    for s in (-1,1):
        for j in range(16):
            panel(x+(j-7.5)*.363,y+s*1.222,z+1.27,.23,2.33,rib)
        for h in (.083,2.46):
            box((x,y+s*1.22,z+h),(6.15,.14,.16),rib)
        for dy in (-.89,-.28,.28,.89):
            box((x+s*3.055,y+dy,z+1.27),(.065,.066,2.36),silver)
    panel(x-2.27,y-1.242,z+1.94,.92,.49,ivory)
    for j in range(3):
        panel(x-2.35,y-1.252,z+1.81+j*.124,.63,.061,steel)
finish('gantry-crane',(23,0,0))

# Seated silhouettes. +X looks down the steps. White shirts take per-seat
# instance tints, and the two hands are raised to different heights.
stem((0,0,.03),(.04,0,.63),.24,'ffffff',5,None,1.27)
stem((.05,0,.6),(.07,0,.99),.18,'f5c8a7',5,ink)
stem((.07,0,.88),(.065,0,1.05),.203,ink,5,ink,.78)
for s in (-1,1):
    stem((.02,.23*s,.52),(.23,.42*s,.94+.14*s),.096,'ffffff',4)
    stem((.23,.42*s,.94+.14*s),(.32,.46*s,1.17+.14*s),.08,'ffd8bc',4)
    stem((0,.14*s,.06),(.48,.14*s,.02),.125,steel,4)
    stem((.48,.14*s,.02),(.45,.14*s,-.31),.115,ink,4)
finish('fan',(0,-6,0))

for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        area.spaces.active.shading.color_type = 'MATERIAL'
        area.spaces.active.region_3d.view_distance = 43
        area.spaces.active.region_3d.view_location = (0,1,4)
save('venues')
