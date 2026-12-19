"""4x4 lighting. Front lenses face -Z, rear light guides face +Z."""
from math import pi, cos, sin
import __main__ as b
from __main__ import (steps, box, tube, patch, rail, rings, dark, black, nickel,
                      silver, alloy, glass, chrome, led, lamp, red, ruby, amber, white)


def lens(x,y,z,r,wide=1):
    # Recessed projector cup and convex lens with a separate bright cutoff.
    def arc(radius,depth):
        return [(x+wide*r*radius*cos(a),y+r*radius*sin(a),z-depth*r)
                for a in steps(0,2*pi,20)]
    patch(nickel,[arc(1.23,0),arc(1.11,.17),arc(.99,.12)])
    patch(glass,[arc(1,.11),arc(.79,.29),arc(.51,.373)])
    patch(lamp,[arc(.51,.373),arc(.15,.401)])
    box(led,(x,y+.036*r,z-.41*r),(1.52*r*wide,.184*r,.079*r),.001)
    rail(silver,[(x+wide*r*.77*cos(a),y+r*.77*sin(a),z-.312*r)
                 for a in steps(.45,1.73,7)],r*.04,5)


def circle(x,y,z,r):
    # Individual faces on the chrome lip, smoked bowl and light pipe.
    def arc(u,d,start=0,end=2*pi):
        return [(x+u*r*cos(a),y+u*r*sin(a),z-d*r) for a in steps(start,end,40)]
    tube(dark,(x,y,z+.056),(x,y,z),r*1.063,36)
    patch(black,[arc(1.068,-.085),arc(1.046,.053),arc(1.003,.084)])
    patch(chrome,[arc(1.003,.084),arc(.945,.106),arc(.921,.048)])
    patch(glass,[arc(.928,.056),arc(.618,.024),arc(.331,.057)])
    if b.key=='jimny':
        # Traditional two-part reflector with vertical fluting below the shelf.
        patch(nickel,[arc(.913,.082),arc(.81,.094),arc(.59,.036)])
        for a in steps(pi+.25,2*pi-.25,12):
            rail(alloy,[(x+u*r*cos(a),y+u*r*sin(a),z-r*d)
                        for u,d in [(.42,.057),(.61,.046),(.805,.105)]],.0026,5)
        box(silver,(x,y-r*.135,z-.013),(1.52*r,.009,.008),.002)
        lens(x,y+.012,z-.012,r*.415)
        patch(led,[arc(.859,.11,.35,pi-.35),arc(.801,.117,.35,pi-.35)])
        return
    inner=.743 if b.key=='g63' else .708
    patch(led,[arc(.882,.095),arc(.848,.127),arc(inner,.128),arc(inner-.024,.076)])
    patch(alloy,[arc(inner-.024,.075),arc(.586,.039)])
    if b.key=='g63':
        # Dark transverse headlamp mask with a narrow upper light blade.
        box(black,(x,y+.006,z-.015),(1.368*r,.074,.014),.006)
        lens(x,y-.009,z-.022,r*.322,1.22)
        box(led,(x,y+r*.332,z-.028),(1.157*r,.009,.008),.003)
        for sign in [-1,1]:
            box(nickel,(x+sign*r*.576,y-.008,z-.026),(.019,.033,.009),.004)
    elif b.key=='wrangler':
        lens(x,y+.019,z-.014,r*.326,1.29)
        box(chrome,(x,y-.016,z-.028),(r*1.47,.014,.012),.003)
        for dx in [-.274,0,.274]:
            box(led,(x+dx*r,y-.044,z-.019),(.024,.017,.009),.004)
    else:
        # The Bronco light bar runs into the round housing from the grille.
        sign=1 if x>0 else -1
        lens(x,y+.039,z-.012,r*.2,1.41)
        lens(x,y-.039,z-.012,r*.185,1.36)
        box(black,(x-sign*.117,y,z-.018),(.368,.057,.019),.008)
        box(led,(x-sign*.117,y,z-.031),(.357,.031,.01),.004)
        box(amber,(x+sign*.152,y,z-.014),(.021,.102,.018),.007)


def defender(x,y,f):
    sign=1 if x>0 else -1
    box(glass,(x,y,f-.081),(.353,.278,.032),.015)
    # Flat-topped semicircle with a stepped projector rail and corner pixels.
    lens(x,y+.009,f-.104,.052,1.22)
    rail(led,[(x-.108,y+.024,f-.12)]+[
        (x+.108*cos(a),y+.108*sin(a),f-.12) for a in steps(pi,2*pi,20)]
        +[(x+.108,y+.024,f-.12)],.013)
    for j in range(4):
        box(nickel,(x+(j-1.5)*.055,y+.081,f-.102),(.049,.028,.014),.004)
    box(led,(x,y+.11,f-.111),(.302,.013,.014),.005)
    for dy in [-.049,.007]:
        box(alloy,(sign*.859,y+dy,f-.102),(.049,.048,.014),.006)
        box(led,(sign*.859,y+dy,f-.113),(.034,.032,.012),.005)
    box(amber,(sign*.902,y+.072,f-.101),(.026,.057,.018),.006)


def outline(x,y,z,width,height,r,depth):
    # A continuous rounded rectangle leaves the central reflector dark.
    points=[]
    for i,(dx,dy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
        for a in steps(i*pi/2,(i+1)*pi/2,5):
            points.append((x+dx*(width/2-r)+r*cos(a),y+dy*(height/2-r)+r*sin(a),z))
    rail(red,points+[points[0]],depth,6)


def defender_tail(sign,t):
    x=sign*.755
    box(black,(sign*.776,.617,t+.053),(.284,.571,.083),.034)
    for y in [.493,.737]:
        box(ruby,(x,y,t+.095),(.169,.193,.041),.02)
        box(dark,(x,y,t+.113),(.114,.131,.018),.009)
        outline(x,y,t+.126,.121,.143,.039,.016)
        box(ruby,(x,y,t+.123),(.054,.055,.011),.005)
        for dy in [-.043,.043]:
            box(ruby,(sign*.874,y+dy,t+.102),(.053,.063,.022),.009)
            outline(sign*.874,y+dy,t+.116,.037,.046,.013,.005)
            box(white,(sign*.874,y+dy,t+.117),(.021,.028,.009),.004)


def g_tail(x,t):
    box(black,(x,.352,t+.051),(.396,.135,.062),.023)
    box(ruby,(x,.352,t+.087),(.366,.108,.038),.017)
    outline(x,.352,t+.111,.334,.077,.027,.009)
    for j in range(-5,6):
        box(red,(x+j*.026,.372,t+.11),(.021,.009,.011),.003)
    box(white,(x,.342,t+.111),(.224,.017,.012),.004)
