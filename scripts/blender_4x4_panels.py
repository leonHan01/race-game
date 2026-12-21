"""Pressed body panels. Dimensions are in metres about the axle plane."""
from math import cos, sin, pi
import __main__ as b
from __main__ import (alloy, black, box, dark, ease, mix, nickel, rail, rings,
                      silver, skirt, steps, tube)

# Door crown, width added over the axle, depth of the lower scallop.
press = {
    'g63': (.005,.009,.007), 'defender': (.014,.018,.019),
    'landcruiser': (.018,.021,.027), 'wrangler': (.004,.003,.008),
    'bronco': (.009,.018,.015), 'jimny': (.007,.009,.012)
}


def side_section(w,h,depth,z,bottom):
    # From the waist down to the turned-in edge. Compress the lower stamp
    # above the tyres, keeping the two radii either side of the belt crease.
    crown,hip,hollow=press[b.key]
    span=h-.114-bottom
    flare=hip*ease(1-abs(abs(z)-b.base)/.81)
    waist=w+depth
    section=[(w-.038,h),(w-.023,h-.004),(w-.012,h-.014),(w-.004,h-.032),
             (w,h-.049),(w+depth*.83,h-.073),(waist,h-.092),(waist,h-.114)]
    for t,dx in [(.052,depth*.81),(.139,crown*.78),(.298,crown),(.49,crown*.72),
                 (.645,-hollow*.29),(.71,-hollow),(.78,-hollow*.84),(.89,0),
                 (.95,-.002),(1,-.016)]:
        section.append((w+dx*ease(span/.31)+flare*sin(pi*t),h-.114-span*t))
    return section


def bonnet(w,h,front,profile,levels):
    # Roll the painted upper face into a narrow return and panel gap.
    f=-b.nose
    sections=[]
    for t,inset,rise in levels:
        z=mix(f,front,t)
        width=w-inset
        row=[(u*width,h+rise+profile(abs(u),t),z) for u in steps(-1,1,40)]
        edge=row[-1][1]
        row += [(width-.004,edge-.013,z),(width-.019,h-.052,z),
                (-width+.019,h-.052,z),(-width+.004,edge-.013,z)]
        sections.append(row)
    rings(b.paint,sections)
    for s in (-1,1):
        rail(black,[(s*(row[40][0]-.002),row[40][1]-.011,row[40][2])
                    for row in sections[1:]],.0045,6)


def front_panel(width,h,wrap):
    # Convex painted fascia under the light buckets. The ends turn back
    # into the wings instead of ending with a vertical square cut.
    f=-b.nose
    rows=[]
    for u in steps(-1,1,28):
        z=f+wrap*u**8
        rows.append([(u*(width-inset),h+dy,z+dz) for inset,dy,dz in [
            (.039,-.51,.028),(.014,-.462,-.008),(.003,-.34,-.022),
            (0,-.152,-.029),(.004,-.059,-.025),(.014,-.021,-.016),
            (.029,-.002,.012),(.042,-.002,.096),(.048,-.51,.096)]])
    rings(b.paint,rows)


def grille_pocket(x,y,z,width,height,radius,finish,depth):
    # Rounded aperture with a rolled lip, dark side walls and inset backing.
    def rim(inset,d):
        return [(x+sx*(width/2-radius)+(radius-inset)*cos(a),
                 y+sy*(height/2-radius)+(radius-inset)*sin(a),z+d)
                for j,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)])
                for a in steps(j*pi/2,(j+1)*pi/2,5)]
    # Keep the mouth open. Only the bottom of the recess gets a cap.
    for mat,profile in [(finish,[(.002,.013),(0,.005),(.003,0),(.009,0)]),
                        (black,[(.009,0),(.013,.004),(.015,depth)])]:
        rows=[rim(i,d) for i,d in profile]
        b.patch(mat,[row+row[:1] for row in rows])
    face=rim(.015,depth)
    b.piece(dark,face,[list(reversed(range(len(face))))])


def tail_skin(w,h):
    # Cross sections cover the tailgate and both corners, including a
    # stamped recess below the Cruiser garnish and a raised spare carrier pad.
    cruiser=b.key=='landcruiser'
    wrap,crease,split={
        'landcruiser':(.133,.024,.678),'defender':(.099,.017,.607),
        'g63':(.059,.009,.621),'bronco':(.085,.014,.607),
        'jimny':(.067,.013,.527),'wrangler':(.048,.008,.554)
    }[b.key]
    def shape(x,y):
        u=abs(x)/w
        waist=ease((y-.258)/.085)*(1-ease((y-h+.161)/.081))
        z=.019+crease*waist-wrap*u**10-.014*u**4
        # Rolled step below the weather seal, soft return around spare pad.
        z-=.009*ease((h-y-.077)/.045)*ease((y-h+.164)/.035)*(1-u**6)
        z-=.006*waist*ease((abs(x)-split+.055)/.048)*ease((split+.033-abs(x))/.034)
        z+=.011*ease((h-y)/.055)*(1-ease((h-y-.059)/.038))
        if cruiser:
            z-=.046*(1-ease((abs(x)-.265)/.14))*ease((y-.295)/.071)*(1-ease((y-.51)/.055))
        else:
            z+=.012*(1-ease((abs(x)-.31)/.166))*waist
        return b.tail+z
    sections=[]
    for x in steps(-w+.012,w-.012,82):
        heights=[.19,.262,.292,.32,.36,.42,.51,.545,.566,h-.168,h-.12,h-.095,h-.059,h-.024,h-.006]
        heights=sorted(set(heights))
        levels=sorted(heights+[(a+c)*.5 for a,c in zip(heights,heights[1:]) if c-a>.023])
        row=[(x,y,shape(x,y)) for y in levels]
        row += [(x,h-.014,b.tail-wrap-.041),(x,.19,b.tail-wrap-.041)]
        sections.append(row)
    rings(b.paint,sections)
    for s in (-1,1):
        rail(dark,[(s*x,y,shape(x,y)+.002) for x,y in [
            (split-.043,.273),(split-.011,.288),(split,.317),(split,.391),
            (split,.55),(split,h-.146),(split,h-.073),(split-.019,h-.036)]],.005,6)
    # Brush seal under the rear window follows the belt all the way around.
    rail(skirt,[(x,h-.009,shape(x,h-.009)+.002)
                for x in steps(-w+.066,w-.066,28)],.009,6)


def rear_bumper(w):
    # Height, wrap and pad width are kept independent of the tail opening.
    top,wrap,pad,drop={
        'g63':(.294,.138,.501,.035),'defender':(.33,.194,.605,.061),
        'landcruiser':(.305,.232,.654,.053),'wrangler':(.271,.102,.435,.038),
        'bronco':(.283,.181,.573,.065),'jimny':(.268,.114,.423,.03)
    }[b.key]
    t=b.tail
    color=b.paint if b.key in ('landcruiser','g63') else skirt
    rows=[]
    for u in steps(-1,1,86):
        x=u*(w+.008)
        z=t+.116-wrap*u**8
        bottom=.051+drop*ease((abs(u)-.56)/.411)
        rows.append([(x,y,depth) for y,depth in [
            (bottom+.02,t-wrap-.027),(bottom,z-.071),(bottom+.019,z-.028),
            (bottom+.032,z-.014),(bottom+.044,z-.007),(.178,z), (top-.05,z-.004),
            (top-.032,z-.007),(top-.021,z-.012),(top-.01,z-.021),
            (top-.004,z-.031),(top,z-.079),(top-.01,t-wrap-.027)]])
    rings(color,rows)
    # A turned lower edge carries the bumper into the centre guard.
    for s in (-1,1):
        b.patch(black,[[(s*u*(w+.008),.051+drop*ease((u-.56)/.411)+dy,t+.116-wrap*u**8+dz)
                        for dy,dz in ((.047,-.009),(.041,.002),(.028,.002),
                                      (.014,-.009),(.003,-.026),(-.002,-.065),(.021,-.14))]
                       for u in steps(.28,.95,34)])
    if b.key!='landcruiser':
        box(black,(0,top+.003,t+.065),(pad*2,.023,.098),.009)
        for x in steps(-pad+.052,pad-.052,14):
            box(alloy,(x,top+.016,t+.074),(.021,.005,.061),.002)
    for s in (-1,1):
        # Flush ultrasonic sensors and their narrow rubber bezels.
        for x in (pad*.687,w-.155):
            z=t+.116-wrap*(x/(w+.008))**8
            tube(black,(s*x,.181,z-.01),(s*x,.181,z+.004),.016,12)
            tube(color,(s*x,.181,z+.003),(s*x,.181,z+.006),.011,24)
        if b.key in ('landcruiser','bronco','wrangler'):
            # Follow the same plan curve as the bumper, including the black
            # rubber return behind the lens at the outer corner.
            cruiser=b.key=='landcruiser'
            center=.761 if cruiser else w-.137
            width=.107 if cruiser else .069
            y=.228 if cruiser else .195
            for mat,d,height in [(black,.006,.022),(b.red,.011,.013)]:
                rows=[]
                for u in steps(-1,1,20):
                    x=center+u*width
                    z=t+.116-wrap*(x/(w+.008))**8
                    rows.append([(s*x,y+dy,z+dz) for dy,dz in
                                 [(-height,-.014),(-height,d),(-.58*height,d+.003),(0,d+.004),
                                  (.58*height,d+.003),(.86*height,d),(height,-.014)]])
                rings(mat,rows)
    if b.key in ('bronco','defender'):
        # Faceted metal bash plate under the recovery eyes.
        rings(silver,[[(x,y,t+dz) for y,dz in [(.036+rise,.032),
              (.067+rise,.131),(.109+rise,.135),(.117+rise,.037)]]
              for x,rise in [(-.499,.039),(-.374,0),(.374,0),(.499,.039)]],.009)
        for x in steps(-.303,.303,6):
            box(dark,(x,.09,t+.135),(.038,.021,.009),.004)
    elif b.key=='g63':
        box(black,(0,.131,t+.101),(1.171,.144,.054),.022)
        box(nickel,(0,.095,t+.132),(1.023,.056,.016),.006)
        for s in (-1,1):
            box(skirt,(s*.726,.195,t+.099),(.218,.073,.047),.016)
            box(b.ruby,(s*.726,.201,t+.126),(.175,.029,.011),.005)
    elif b.key=='wrangler':
        for s in (-1,1):
            box(black,(s*.684,.173,t+.073),(.257,.095,.043),.016)


def crossmembers():
    # Bridge the two inner wishbone pivots. The arms themselves remain
    # dynamic and are drawn separately by the suspension renderer.
    for end in (-1,1):
        z=end*b.base
        for offset in (-.28,.28):
            box(black,(0,.003,z+offset),(.891,.136,.113),.022)
            for x in (-.321,.321):
                tube(alloy,(x,-.043,z+offset-.066),(x,-.043,z+offset+.066),.046,10)
        # Fold the exposed lip of the undertray up behind the bumper.
        rings(skirt,[[(x,dy,z+end*dz) for dy,dz in
                      [(-.094+rise,-.272),(-.094+rise,.269),(-.047+rise,.354),
                       (.032,.355),(.036,-.272)]]
                     for x,rise in [(-.389,.052),(-.281,.018),(-.12,0),
                                    (.12,0),(.281,.018),(.389,.052)]])
        box(black,(0,-.025,z+end*.353),(.347,.039,.016),.006)
        for x in [-.137,.137]:
            tube(alloy,(x,-.026,z+end*.354),(x,-.026,z+end*.366),.012,6)
