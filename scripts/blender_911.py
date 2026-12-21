"""Side panels shared by the Carrera, GT3 RS and GT3 R, in axle coordinates."""
from math import cos, sin, pi
import __main__ as b
from __main__ import black, dark, alloy, steps, mix, patch, rail, lettering
from blender_coachwork import pod, strip
from blender_sports_front import curve, insert


def extractor(c,s):
    # One arched throat follows the wheel, then folds over the shoulder.
    # Each blade rises out of this common recess on the upper surface.
    def section(t,h):
        dz = mix(-.144,.317,t)
        z = -b.base+dz
        y = b.r+((c.arch+.028)**2-dz**2)**.5+.053*t**4
        sweep = .087-.271*t
        end = z+sweep
        return [c.side(s,z,y,h),c.side(s,z+.44*sweep,mix(y,c.fender(end),.55-.205*t),h),
                c.side(s,end,c.fender(end),h),
                *[c.deck(end+.045*v,s*(1-.211*v),h) for v in steps(.12,1,6)]]
    patch(dark,[section(t,.009) for t in steps(0,1,24)])
    for t in (.032,.25,.689):
        patch(black,[section(t+dt,h)[1:] for dt,h in
                     ((0,.009),(.054,.016),(.089,.017),(.101,.008))])


def rocker(c,s):
    # Sweep a single closed sill between the two different wheel openings.
    rear = b.spec.get('rearAxle',b.spec)['radius']
    front_edge = -b.base+c.arch+.006
    rear_edge = b.base-c.arch-(rear-b.r)-.006
    b.rings(black,[[c.side(s,z,c.sill+dy,dx) for dy,dx in
                    ((-.013,-.14),(-.013,.062),(-.008,.078),(.019,.078),
                     (.029,.069),(.056,.012),(.048,-.028))]
                   for z in steps(front_edge,rear_edge,34)])
    # Paint wraps down the leading face. Only the continuous lower blade
    # and the arch vane remain exposed on the side of the bumper.
    b.rings(black,[[c.side(s,z,y,h) for y,h in
                    ((.119,-.132),(.119,.031),(.13,.044),(.15,.043),
                     (.166,.027),(.184,-.009),(.169,-.123))]
                   for z in steps(c.f,-b.base-c.arch-.004,20)])


def flank(c,s):
    gt = getattr(c,'model',None) in ('gt3rs','gt3r')
    def skin(z,y,d):
        return c.side(s,z,y,d)

    # A bowed leading edge, long pull and a curved shut line under the vent.
    start,_,post = c.side_window
    seam = curve((start,c.fender(start)),(-.712,.705),(-.72,.394),(-.662,.244),16)
    seam += curve(seam[-1],(-.493,.231),(.161,.227),(.292,.269),12)[1:]
    seam += curve(seam[-1],(.437,.313),(.681,.679),(post,c.fender(post)),22)[1:]
    rail(dark,[skin(z,y,.006) for z,y in seam],.0036,5)
    if gt:
        strip(black,skin,.258,.492,.702,.025,.013,tilt=.022,n=14)
        strip(b.paint,skin,.258,.492,.714,.015,.023,tilt=.022,n=14)
    else:
        pod(black,skin(.365,.711,.006),(.018,.022,.116),12)
        pod(b.paint,skin(.365,.721,.018),(.021,.016,.12),12)

    # The curved inlet hugs the rear haunch. Its leading edge rolls out of
    # the door skin before turning back towards the dark throat.
    mouth = [(.682,.563,.578),(.694,.557,.619),(.728,.568,.702),
             (.776,.606,.786),(.809,.646,.808),(.855,.708,.817),
             (.896,.768,.814),(.904,.794,.806)]
    insert(skin,mouth,.023,cuts=6,bevel=(.139,.105))
    rail(alloy,[skin(z,hi,.024) for z,_,hi in mouth[1:-1]],.004,5)
    patch(black,[[skin(z+dz,y,h) for dz,h in ((0,.023),(.009,.032),(.026,.019))]
                 for z,y in curve((.698,.577),(.725,.614),(.782,.786),(.832,.804),10)])

    # Continue each front vent over the shoulder seam. The bottom edge
    # follows the wheel opening with a strip of paint above the arch lip.
    if gt:
        extractor(c,s)
        rocker(c,s)
    else:
        for offset in (-.136,-.017,.102):
            rows = []
            for t in steps(0,1,6):
                dz = offset+.071*t
                y = b.r+((c.arch+.056)**2-dz**2)**.5+.009*t
                z = -b.base+dz+.082
                rows.append([skin(z-.082,y,.007),skin(z-.047,mix(y,c.fender(z),.55),.009),
                             skin(z,c.fender(z),.008),c.deck(z+.016,s*.976,.008),
                             c.deck(z+.041,s*.89,.008),c.deck(z+.067,s*.782,.007)])
            patch(dark,rows)
            patch(black,[[p,(p[0]+s*.006,p[1]+.011,p[2]-.017)] for p in rows[-1]])

    # Carbon vanes run down both sides of the front tyre and behind the
    # rear tyre. Keep their inner edges concentric with the arch returns.
    vanes = [(-b.base,-1,.085,.46),(-b.base,1,.131,.78),(b.base,1,.092,.57)]
    if gt:
        vanes = [(-b.base,-1,.145,.395),(-b.base,1,.183,.745),(b.base,1,.135,.54)]
    for axle,d,span,angle in vanes:
        radius = b.spec.get('rearAxle',b.spec)['radius'] if axle>0 else b.r
        opening = c.arch+.012+radius-b.r
        rows = []
        # Follow the sharp lower rocker return instead of spanning it with
        # one straight chord that disappears behind the paint.
        lower = [(0,y) for y in steps(c.sill,radius,9 if gt else 1)[:-1]]
        arc = [(t,radius+opening*sin(t)) for t in steps(0,angle,10)]
        for t,y in lower+arc:
            z = axle+d*opening*cos(t)
            w = span*(1-.51*(t/angle)**3)
            if gt:
                # A swept outer edge ending on a level shoulder.
                w = span*(1+.16*(radius-y)/(radius-c.sill)-.29*t/angle)
                if d<0:
                    w += .046*(radius-y)/(radius-c.sill)
            elif y<radius and d>0:
                w += .035*(radius-y)/(radius-c.sill)
            rows.append([skin(z+d*w*u,y,h*(.32 if gt else 1)) for u,h in
                         ((0,.006),(.08,.025),(.28,.032),(.86,.018),(1,.002))])
        patch(black,rows)

    if gt:
        return

    # Follow the bumper return out to the vertical guide beside the tyre.
    for section in [((.144,.002),(.156,.035),(.182,.039),(.199,.005)),
                    ((.263,.005),(.326,.009),(.334,.003))]:
        rows = []
        for t in steps(0,1,12):
            z = mix(c.f,-b.base-c.arch-.076,t)
            rows.append([skin(z,y+.024*t**4,h) for y,h in section])
        patch(black,rows)
    length = b.base-c.arch-.02-(b.spec.get('rearAxle',b.spec)['radius']-b.r)
    patch(black,[[skin(z,c.sill+y,h) for y,h in
                 ((.004,.056),(.018,.081),(.037,.077),(.065+.028*t**4,.007))]
                 for t in steps(-1,1,24) for z in [length*t]])
    if not b.editions:
        # Keep the racing livery's number panels clear. Both sides of the
        # road car carry the same forward-slanted, readable model script.
        patch(black,[[skin(z,.353+.013*z+v,.009) for v in (-.043,0,.043)]
                     for z in steps(-.721,.819,32)])
        def script(u,v):
            z = .036-s*(1.49*u+.49*v)
            return skin(z,.353+.013*z+v,.016)
        lettering('Carrera S',.105,b.paint,script,2)
    if s==1:
        z = -b.base+.347
        rail(dark,[skin(z+.065*cos(t),.713+.065*sin(t),.006)
                   for t in steps(0,2*pi,20)],.003,4)
