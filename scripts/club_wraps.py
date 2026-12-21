"""Road and competition wraps. Layout units match edition-wraps.Island."""
from math import sin, cos, pi
from random import Random

ink, white, blue, red = '#111723','#fcfcff','#1059c2','#df1427'
pink, acid, wine, gold = '#f269b9','#cbff00','#9d101b','#ffbc38'
slate, plum, silver = '#162e40','#644657','#ced4da'
entries = {
    'm4panther': (slate,'04','RECARO',slate,pink,'PINK PANTHER','HANKOOK'),
    'gt3racid': (silver,'10','PORSCHE',ink,ink,'RACING PRO','P ZERO'),
    'gt3rbox': (blue,'911','GT WORLD',ink,gold,'ALMOST REAL','PIRELLI'),
    'su7evar': (wine,'02','EVAR',ink,red,'POP RACE','GOODRIDE'),
    'brzsilver': (silver,'','BRZ',ink,silver,'SUBARU','BRZ'),
    'brzstars': (white,'12','SUBARU',ink,blue,'SUBARU','YOKOHAMA'),
    'suprasanyo': (white,'90','SANYO',plum,plum,'SANYO','JDM'),
    'supradenso': (white,'39','BOSCH',white,white,'KOBELCO','BRIDGESTONE'),
}


def gradient(a,stops):
    for (start,first),(end,last) in zip(stops,stops[1:]):
        lo,hi = bytes.fromhex(first[1:]),bytes.fromhex(last[1:])
        for x in range(start,end):
            f = (x-start)/(end-start)
            rgb = tuple(round(i+(j-i)*f) for i,j in zip(lo,hi))
            a.rect(x,0,1.05,300,rgb)


def diamonds(a,x,y,n):
    for i in range(n):
        for j in range(3):
            a.rect(x+i*7,y+7*j,7,7,white if (i+j)%2 else ink)


def stars(a,x,y,k):
    for dx,dy,w in [(61,-19,35),(8,-13,17),(-22,6,15),(15,8,17),(46,19,13),(-4,31,14)]:
        points=[]
        for i in range(16):
            t=i*pi/8
            r=k*w*(1 if i%4==0 else .34 if i%2 else .23)
            points.extend([x+dx*k+1.6*r*cos(t),y+dy*k+r*sin(t)])
        a.poly(white,*points)


def hexes(a,x,y,n,scale=1):
    for i in range(n):
        cx,cy=x+i*22*scale,y+(i%2)*13*scale
        pts=[v for j in range(7) for v in (cx+15*scale*cos(j*pi/3),cy+15*scale*sin(j*pi/3))]
        if i%5 in (0,2,4):
            a.poly([red,blue,'#66c3fc',ink,'#ffe416'][i%5],*pts)
        a.line(white,1.8,*pts)


def artbox(a,x,y,k):
    a.text(x,y,'ART   X',k,ink,'sport')
    for j,c in enumerate(['#ffe119','#f23119','#329ddd']):
        a.poly(c,x+k*(.55+.15*j),y-k*.3,x+k*(.76+.15*j),y,x+k*(.55+.15*j),y+k*.3,x+k*(.34+.15*j),y)
    a.text(x,y+.68*k,'ALMOST REAL',k*.38,ink,'sport')


def side(a,key):
    if key=='brzsilver':
        return
    p,l,t,r,d = a.poly,a.line,a.text,a.rect,a.dot
    if key=='m4panther':
        gradient(a,[(0,slate),(392,slate),(579,'#734169'),(764,pink),(1000,'#db4e9e')])
        p(slate,0,241,551,230,736,211,770,252,1000,237,1000,300,0,300)
        p('#442d4a',290,239,642,204,587,224,390,252)
        t(461,135,'PINK',47,pink,'bold',1,slate)
        t(489,178,'PANTHER',43,slate,'bold',1,pink)
        t(761,93,'HANKOOK',15,ink)
        for i,label in enumerate(['O.Z','RECARO','KW']):
            t(322,185+16*i,label,11)
    if key=='su7evar':
        p('#68101e',0,218,530,43,1000,196,1000,274,0,277)
        p(white,269,238,382,158,513,94,705,88,641,170,393,238)
        p(gold,516,248,814,194,786,256,0,273,0,253,120,202,159,223,520,245)
        l(ink,13,311,247,622,203,714,148)
        diamonds(a,429,218,22)
        diamonds(a,425,105,12)
        l(gold,5,781,8,759,83,713,96)
        t(488,164,'EVA',63,white,'sport',4,ink)
        t(575,151,'R',63,red,'sport',4,ink)
        t(487,202,'GOODRIDE   RAYS   PANDEM',12,ink)
        t(749,111,'GOODRIDE',20)
        t(684,232,'A.T.FIELD',13,ink)
        t(87,219,'02',27,ink,'narrow')
        t(340,130,'NERV',15,white)
    if key=='brzstars':
        gradient(a,[(0,white),(280,'#cad4df'),(402,'#297dbf'),(658,'#12458d'),(1000,blue)])
        p('#10223d',294,220,369,144,524,128,871,107,1000,188,1000,287,437,263)
        l('#4796ed',9,271,239,498,245,779,204,1000,221)
        l(white,4,*[v for i in range(51) for v in (742-179*sin(pi*i/52),164-66*cos(pi*i/52)-i*.35)])
        stars(a,655,166,.94)
        t(456,168,'SUBARU',29,white,'bold')
        t(453,198,'SONAX    Holley',11)
        t(452,215,'BLITZ',15)
        diamonds(a,289,106,7)
        r(418,101,102,23,white)
        t(469,112,'FUJI    /    12',15,ink,'bold')
        t(857,113,'JDM',16)
        rng=Random(12)
        for _ in range(78):
            d(rng.randrange(127,365),rng.randrange(84,142),rng.uniform(.4,2.6),ink)
    if key=='suprasanyo':
        gradient(a,[(0,white),(358,'#eee4eb'),(665,'#e0dbe3'),(835,plum),(1000,plum)])
        p(plum,0,255,319,238,566,249,727,156,767,80,1000,53,1000,297,0,300)
        l('#aa93a6',9,291,217,464,233,609,225,833,53)
        t(500,170,'SANYO',58,'#130f16','bold')
        for i in range(5):
            x=484+i*4
            l(ink,1.6,x,212,x+18,131)
        t(770,99,'希望は戦略ではない',11,white,'jp')
        t(99,222,'N',22,ink)
    if key=='supradenso':
        p(red,0,58,568,0,825,69,548,89,303,106,285,152,94,168,0,126)
        p(blue,0,217,485,227,604,208,722,113,836,94,1000,160,1000,300,0,300)
        l('#df2c80',5,38,214,337,211,582,204,715,111,817,95,998,155)
        l(ink,9,301,227,598,213,748,226)
        r(358,133,67,71,white)
        r(358,133,67,9,red)
        t(391,166,'39',43,ink,'narrow')
        t(391,194,'PONOS',10,'#eb7e14','bold')
        t(531,145,'KOBELCO',24,blue,'bold')
        t(531,175,'DENSO',31,red,'sport')
        t(643,204,"WAKO'S",13)
        r(359,199,64,6,ink)
        r(433,191,33,14,'#ec8519')
        t(450,198,'TE',11,white,'bold')
        for i,(name,color) in enumerate([('TONE',red),('TOYOTA',white),('TRD',white)]):
            r(652,163+12*i,37,11,color)
            t(671,168+12*i,name,9,white if i==0 else ink,'bold')
        l(pink,3,878,219,954,195,1000,191)
        t(824,79,'BRIDGESTONE',10,ink)
    if key=='gt3racid':
        p('#383d46',0,233,563,207,696,49,1000,20,1000,300,0,300)
        for i in range(7):
            p('#272c34',730+i*44,53+(i%3)*33,779+i*44,90,701+i*44,163)
        l(acid,14,0,238,385,226,578,202,639,114,684,48,762,32)
        l(acid,5,257,247,571,229,622,202)
        t(457,155,'10',87,'#a1a8b1','bold')
        t(781,108,'PRO',21,acid)
        t(500,225,'RACING    PERFORMANCE',12,ink)
    if key=='gt3rbox':
        p(white,0,168,0,30,453,71,618,100,586,215,238,241)
        p(white,736,110,805,88,1000,67,1000,173,823,154)
        l('#ffe32b',6,584,99,643,162,583,218,288,230)
        hexes(a,604,96,8)
        hexes(a,654,123,4)
        hexes(a,662,149,3)
        artbox(a,478,165,33)
        r(356,103,110,29,white)
        t(393,117,'911',23,ink,'narrow')
        t(440,117,'ROWE',10,red,'bold')
        t(850,110,'ALMOST REAL',14,ink)
        l(red if a.row else gold,8,772,152,999,176)
    for j,label in enumerate(('MOTUL','BBS')):
        t(917,193+16*j,label,11,white,'sport',.7,ink)


def deck(a,k):
    if k=='brzsilver':
        return
    p,r,l,t=a.poly,a.rect,a.line,a.hood_mark
    if k=='m4panther':
        gradient(a,[(0,slate),(384,slate),(722,pink),(1000,'#dc4e9c')])
        for y in (131,169):
            l('#101f2b',26,0,y,391,y)
            l('#6b8c97',2,0,y-13,390,y-13)
        t(550,150,'PINK',37,white)
    elif k=='su7evar':
        for s in (-1,1):
            p(white,34,150+s*140,282,150+s*47,359,150+s*124,222,150+s*96)
            l(ink,13,138,150+s*44,203,150+s*69,323,150+s*81)
            l('#60fc35',5,217,150+s*67,279,150+s*80)
        t(227,150,'EVAR',38,white,'sport')
        diamonds(a,363,42,33)
        diamonds(a,363,237,33)
    elif k=='brzstars':
        gradient(a,[(0,white),(255,white),(412,blue),(1000,'#07458a')])
        t(186,150,'SUBARU',24,ink)
        stars(a,528,149,1.3)
        t(822,150,'12',40)
    elif k=='suprasanyo':
        gradient(a,[(0,white),(258,'#efe6eb'),(697,'#c3abb9'),(956,plum),(1000,plum)])
        r(198,48,113,204,plum)
        t(250,150,'SANYO',38,white,'bold')
        t(96,150,'JDM',26,ink,'sport')
        a.dot(562,150,76,white)
        a.dot(562,150,38,plum)
    elif k=='supradenso':
        for y in (0,260):
            r(31,y,915,40,red)
            l(blue,10,5,y+16,270,y+55,364,y+26)
        t(193,150,'KOBELCO',26,blue)
        t(146,150,'DENSO',32,red,'sport')
        t(522,150,'39',76,ink,'narrow')
        t(865,150,'BOSCH',19,red)
    elif k=='gt3racid':
        r(0,128,1000,44,'#454852')
        for y in (128,172):
            l(acid,3,0,y,1000,y)
        t(182,150,'H Y P E',27,acid)
        t(535,150,'10',39,acid)
        r(0,0,63,300,ink)
        r(12,17,24,266,acid)
        r(748,0,252,300,'#30343c')
        r(748,143,250,14,acid)
    elif k=='gt3rbox':
        p(white,0,0,241,0,142,79,151,228,264,300,0,300)
        for y in (45,219):
            hexes(a,227,y,5,1.12)
            hexes(a,620,y,9,1.28)
        r(419,66,173,168,white)
        t(502,150,'911',48,ink)
        t(76,150,'ABSOLUTE RACING',16,ink)
        t(199,150,'nomad’s',18)
        r(872,0,128,300,white)


def rear(a,k):
    """Width is left-to-right as seen from behind. Y runs down from the lid."""
    from festival_wraps import pudding, crest, wave
    r,p,t,l,d = a.rect,a.poly,a.text,a.line,a.dot
    if k=='brzsilver':
        return
    if k=='m4panther':
        r(0,0,1000,300,'#e65ea0')
        for side in (-1,1):
            p(slate,500+500*side,115,500+274*side,237,500+63*side,254,500+500*side,282)
        t(500,190,'PINK  PANTHER',26,slate,'bold')
    elif k=='su7evar':
        p(ink,156,79,844,79,754,154,246,154)
        for side in (-1,1):
            x=lambda i:500+side*i
            l(gold,5,500,126,x(167),126,x(119),113,x(98),126,x(119),139,x(167),126)
            l(gold,15,x(421),88,x(381),124,x(359),183,x(452),216)
            for i in range(4):
                l('#52ef61',7,x(260+i*11),116,x(244+i*11),145)
            p(gold,x(182),244,x(236),206,x(372),251)
        t(500,176,'POP RACE',27,white)
    elif k=='brzstars':
        r(0,0,1000,300,'#0a4288')
        p(ink,0,126,301,223,729,223,1000,126,1000,300,0,300)
        stars(a,205,160,.75)
        stars(a,753,160,.75)
        t(500,98,'S U B A R U',21)
    elif k=='suprasanyo':
        r(0,0,1000,300,plum)
        p(white,79,0,921,0,617,218,385,218)
        for x in (195,787):
            t(x,161,'SANYO',27)
    elif k=='supradenso':
        p(blue,0,118,241,141,339,119,661,119,759,141,1000,118,1000,300,0,300)
        for s in (-1,1):
            l(pink,6,500+500*s,111,500+234*s,136,500+165*s,111)
            l(red,5,500+500*s,23,500+201*s,18,500+179*s,35)
        r(142,142,70,51,white)
        t(177,166,'39',35,ink,'narrow')
        t(801,171,'DENSO',24)
        t(500,108,"WAKO'S",19,blue)
    elif k=='gt3racid':
        r(0,0,1000,300,'#313944')
        l(acid,16,0,124,203,162,500,206,797,162,1000,124)
        r(477,0,46,75,acid)
        for x in (296,704):
            t(x,129,'PRO',22,acid)
    elif k=='gt3rbox':
        r(0,0,1000,300,white)
        for s,c in [(-1,gold),(1,red)]:
            p(c,500+s*500,126,500+s*193,155,500+s*91,245,500+s*500,245)
            p(blue,500+s*500,158,500+s*256,210,500+s*214,300,500+s*500,300)
        t(311,130,'AR BOX',19,ink)
        t(683,130,'ALMOST REAL',15,ink)
    elif k=='gt3rrex':
        for j in range(3):
            for x in range(j*34,1001,68):
                l(gold,4,*[v for i in range(13) for v in (x+35*cos(i*pi/12),239-20*j-32*sin(i*pi/12))])
        for x in (269,731):
            t(x,129,'REX',25,gold)
    elif k=='gt3rtempo':
        wave(a)
        for x in (294,706):
            t(x,134,'Tempo',29,white,'script')
    elif k=='gt3r75':
        for x in (310,690):
            d(x,123,34,white)
            t(x,123,'75',34,'#314460')
        r(0,191,1000,13,ink)
    elif k=='amg711':
        for i,c in enumerate(('#ff7b00',red,'#00714a')):
            r(0,105+35*i,1000,29,c)
    elif k=='amgpudding':
        for i in range(17):
            x=64*i
            p('#f9ab44',x-32,154,x,118,x+32,154,x,192)
        for x in (321,679):
            pudding(a,x,149,.83)
    elif k=='amgredsuns':
        for s in (-1,1):
            p(ink,500+480*s,104,500+341*s,177,500+132*s,203,500+375*s,194)
        t(500,104,'RedSuns',27,red)
    elif k=='m4helix':
        for s in (-1,1):
            for i in range(6):
                p([gold,red][i%2],500+500*s,103+19*i,500+s*(225+i*21),178+8*i,500+s*500,128+19*i)
        t(500,191,'Shell HELIX',24,red)
    elif k=='m4robo':
        for s in (-1,1):
            for i,c in enumerate([blue,white,ink]):
                l(c,11,500+500*s,98+i*19,500+274*s,181+i*19,500+147*s,196+i*19)
        t(500,191,'RoboMarkets',20,white)
    elif k=='f296win':
        r(0,0,1000,300,red)
        p(silver,96,0,904,0,688,64,311,64)
        for x in (138,862):
            crest(a,x,145,.89)
    elif k=='hwar':
        r(0,0,1000,300,'#ff8500')
        for s in (-1,1):
            for i in range(3):
                x=500+s*(328+41*i)
                l(ink,22,x,2,x+41*s,74)
    elif k=='m720gulf':
        for x in (148,852):
            l(ink,14,x-34,0,x+3,62,x+9,134)
