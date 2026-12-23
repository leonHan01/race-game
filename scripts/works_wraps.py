"""GT3 works liveries. Coordinates are on the two door islands and the deck."""
from math import cos, sin, pi

white, black, carbon = '#f5f6f8', '#0b0d11', '#22242a'
red, ruby, yellow = '#e10d1c', '#8c0612', '#ffce00'
blue, navy, silver = '#127cd4', '#102145', '#b6bbc0'
teal, lime, orange = '#00b9a8', '#a4d523', '#ff7600'
british, racing = '#063928', '#104738'
graphite, ice, sky, azure, cobalt, indigo = '#10121b', '#b2d8ff', '#21c6ff', '#0082fa', '#1047ce', '#092370'
scarlet, crimson = '#ff2028', '#b5081b'

# Body, number (keep leading zeros), windshield, banner, endplate, wing, partner.
entries = {
    'gt3rworks': (white,'911','PORSCHE',black,black,'PORSCHE','Mobil 1'),
    'amgpetronas': (silver,'63','AMG   CUSTOMER RACING',black,black,'AMG','PIRELLI'),
    'r8sport15': ('#cc0a13','15','Audi Sport',black,black,'Audi Sport','PIRELLI'),
    'f296shell': ('#e31312','21','FERRARI',black,black,'Ferrari','PIRELLI'),
    'hpertamina': (lime,'63','SQUADRA CORSE',black,black,'PERTAMINA','PIRELLI'),
    **{k: (white,'1','BMW M MOTORSPORT',black,black,'M  Motorsport','MICHELIN')
       for k in ('m4works','m4clubsport','m4lmgt3')},
    'm4pixel': (graphite,'1','BMW M MOTORSPORT',black,graphite,'M  Motorsport','MICHELIN'),
    'm720evo03': (orange,'03','McLaren',black,black,'McLaren GT','MOTUL'),
    'bentleygt3': (british,'07','BENTLEY',black,black,'BENTLEY','PIRELLI'),
    'vantageheritage': (racing,'007','ASTON MARTIN',black,black,'ASTON MARTIN','BBS'),
    'nismosilver': ('#a5a7ad','23','NISSAN   NISMO',black,black,'nismo','MOTUL'),
}
accents = dict(gt3rworks=red, amgpetronas=teal, r8sport15=red, f296shell=yellow,
               hpertamina=lime, m4works=blue, m4lmgt3=cobalt, m4pixel=cobalt, m720evo03=orange, bentleygt3='#b3e843',
               vantageheritage='#d5ec17', nismosilver=red)
ends = dict(gt3rworks='BOSS',amgpetronas='AMG',r8sport15='',f296shell='',hpertamina='P ZERO',m4pixel='',
            m4works='',m4lmgt3='',m4clubsport='',m720evo03='McLaren',bentleygt3='BENTLEY',vantageheritage='HACKETT',nismosilver='nismo')
mirrors = dict(gt3rworks=red,amgpetronas=carbon,m4works=carbon,m4lmgt3=carbon,m4pixel=white,nismosilver=red)


def endplate(d,key):
    if key in ('m4works','m4clubsport','m4lmgt3'):
        for i,c in enumerate(('#1483ce','#193a78',red)):
            x = 1262+i*31
            d.polygon([(x,1600),(x+34,1549),(x+66,1549),(x+32,1600)],c)
        d.polygon([(1355,1600),(1389,1549),(1416,1549),(1416,1576),(1440,1549),
                   (1465,1549),(1465,1600),(1445,1600),(1445,1574),(1421,1600),
                   (1400,1600),(1400,1575),(1382,1600)],white)
    if key=='r8sport15':
        for i in range(4):
            x = 1284+36*i
            d.ellipse((x,1547,x+56,1602),outline=white,width=5)
    if key=='f296shell':
        d.polygon([(1331,1546),(1404,1546),(1399,1586),(1367,1605),(1336,1586)],yellow)
        d.polygon([(1350,1557),(1372,1551),(1383,1572),(1375,1579),(1384,1592),
                   (1363,1580),(1357,1565),(1348,1567)],black)
        for j,c in enumerate(('#008646',white,red)):
            d.rectangle((1331+24*j,1543,1355+24*j,1549),c)
    if key in ('gt3rworks','amgpetronas'):
        d.polygon([(1236,1604),(1497,1591),(1497,1612),(1236,1612)],accents[key])


def board(a,x,y,key,header='FANATEC',bg=white,ink=black,w=73):
    number = entries[key][1]
    a.rect(x-w/2-1,y-36,w+2,74,black)
    a.rect(x-w/2,y-35,w,72,bg)
    light = header in ('SRO','24h   LE MANS','GT   WORLD')
    a.rect(x-w/2,y-35,w,14,white if light else black)
    a.text(x,y-28,header,11 if header=='SRO' else 8.7,red if light else white)
    a.text(x,y+1,number,50 if len(number)<3 else 43,ink,'narrow')
    a.rect(x-w/2,y+24,w,13,ink)
    a.text(x,y+30,'PRO',11,bg,'bold')


def tab(a,x,y,word,paper=black,ink=white,w=48):
    a.rect(x-w/2,y-7,w,14,paper)
    a.text(x,y,word,min(11,1.46*w/len(word)),ink,'bold')


def shell(a,x,y,r):
    a.dot(x,y,r,white)
    a.dot(x,y,r*.94,red)
    a.dot(x,y,r*.79,yellow)
    for j in range(5):
        t = (j-2)*.54
        a.line(red,r*.105,x+r*.19*sin(t),y+r*.69,x+r*.81*sin(t),y-r*.79*cos(t))
    a.rect(x-r*.54,y+r*.47,1.08*r,.26*r,yellow)


def wings(a,x,y):
    for s in (-1,1):
        a.line(white,1,x,y+9,x+17*s,y+6,x+53*s,y-8,x+44*s,y+2,x+12*s,y+12,x,y+8)
        for i in range(5):
            a.line(white,1,x+s*(12+i*9),y-8,x+s*(6+i*6),y+7-i)
        a.line(white,1,x,y-6,x+53*s,y-8)
    tab(a,x,y,'ASTON MARTIN',racing,white,41)


def porsche(a):
    a.poly(black,0,231,186,230,318,256,476,206,646,145,618,201,541,251,708,223,1000,205,1000,300,0,300)
    a.poly(red,0,222,272,230,391,224,615,151,648,135,620,155,395,231,283,236,0,229)
    a.poly('#5f6164',349,253,534,231,637,179,602,226,531,254)
    a.poly(red,529,254,646,212,712,184,672,221)
    a.poly(white,522,256,642,226,766,205,686,226)
    a.poly(black,218,110,312,119,333,151,350,247,318,263,286,152)
    for j in range(15):
        a.line('#66696c',1,237+5*j,113,264+5*j,134+j*2)
        a.line(carbon,1,501+5*j,247,579+5*j,195-j*3)
    a.line(red,4,665,134,748,112,788,110,889,120,976,114)
    a.line(black,3,713,124,789,114,889,124,982,116)
    board(a,399,184,'gt3rworks','24h   LE MANS','#c50b21',white)
    a.rect(336,229,187,15,black)
    a.text(429,236,'P O R S C H E',15,white,'bold')
    for x,y in ((671,202),(895,207)):
        tab(a,x,y,'BOSS',black,white,34)
    tab(a,69,206,'Mobil 1',white,navy,53)
    tab(a,894,227,'Mobil 1',white,navy,42)
    tab(a,924,178,'PORSCHE',white,black,65)


def mercedes(a):
    a.poly(carbon,0,300,0,240,270,156,361,178,475,218,705,213,777,112,1000,138,1000,300)
    a.poly(black,266,166,359,155,466,153,343,234,297,222)
    a.poly('#52555a',649,128,760,98,858,102,1000,138,976,167,801,148,691,201,497,255)
    a.poly(teal,236,179,300,218,351,238,566,211,732,180,680,226,357,254,307,235)
    a.line(teal,5,71,219,227,204,279,206,315,237,354,245,622,207,710,161)
    a.line(black,12,276,123,407,126,665,116,797,109,949,131)
    a.line(teal,3,334,131,615,127,742,105,956,131)
    a.line(teal,5,836,244,909,225,938,184,986,184)
    for i in range(7):
        a.line('#c59747',4,358+16*i,247,378+16*i,263)
        a.line(carbon,3,612+8*i,219,634+8*i,191)
    board(a,446,179,'amgpetronas','GT   WORLD')
    for i in range(5):
        a.line(black,2+i,492+7*i,178,503+7*i,154)
    a.text(586,166,'AMG',38,black,'sport')
    a.text(372,144,'PETRONAS',10,'#00796f','bold')
    a.text(909,167,'PETRONAS',10,teal,'bold')
    a.text(899,205,'aws',16)
    tab(a,65,198,'PIRELLI',yellow,red)
    tab(a,906,227,'Mobil 1',white,navy,38)


def audi(a):
    # The upper rings, blade and partner panel are part of the LMS body.
    # Keep the white return below the duct and over the rear front lip.
    a.poly(ruby,0,222,297,216,584,193,892,171,1000,195,1000,300,0,300)
    a.poly(carbon,565,124,647,13,1000,0,1000,145,890,119,742,164,657,228,583,224)
    a.poly(black,608,131,841,111,697,222,521,238,393,239,558,204)
    a.poly(white,324,251,433,226,673,213,739,115,783,97,831,93,863,94,
           825,110,792,119,755,143,697,218,527,231)
    a.poly(black,0,261,327,253,700,222,916,223,1000,173,1000,300,0,300)
    a.line(red,5,49,261,337,253,670,225,723,216,938,182)
    a.line(red,4,581,127,741,104,845,87,944,91)
    a.poly(white,589,0,631,0,671,31,643,46,612,38)
    a.poly(white,561,94,717,94,677,110,549,110)
    for i in range(6):
        a.line(white,4,555+i*12,117,567+i*12,108)
    # Hollow slanted lozenge behind the wide R8 script.
    x = 505
    def logo(u,v):
        return x+u*(1 if a.row==0 else -1),v
    a.poly(white,*logo(-31,137),*logo(6,137),*logo(-9,186),*logo(-48,186))
    a.poly('#b00812',*logo(-30,139),*logo(4,139),*logo(-10,184),*logo(-45,184))
    # Wide R8 lettering with the same rake as the lozenge on both doors.
    def letter(color,*coords):
        a.poly(color,*(p for u,v in zip(coords[::2],coords[1::2])
                       for p in logo(u-.32*(v-161),v)))
    letter(white,-14,147,15,147,19,150,19,160,15,164,21,175,10,175,4,165,-5,165,-5,175,-14,175)
    letter('#b00812',-5,153,9,153,9,159,-5,159)
    letter(white,27,147,51,147,56,151,56,158,53,161,56,164,56,171,51,175,27,175,
           22,171,22,164,25,161,22,158,22,151)
    for y in (153,164):
        letter('#b00812',31,y,47,y,47,y+5,31,y+5)
    board(a,398,181,'r8sport15','FANATEC',white,black,76)
    a.text(533,258,'OMP   MOTUL   Snap-on',12)
    a.text(369,133,'GT WORLD',9,black,'narrow')
    a.poly(silver,875,125,954,126,1000,168,969,194,933,188)
    for i in range(3):
        a.line(red,3,915+i*9,170,929+i*9,158)
    a.text(699,234,'Eibach',9,white)


def ferrari(a):
    a.poly(ruby,0,220,398,202,684,131,967,219,1000,300,0,300)
    a.poly(carbon,453,206,622,164,692,124,878,125,1000,93,1000,300,604,267,701,218)
    a.poly(black,0,277,238,255,702,223,861,194,930,144,1000,142,1000,300,0,300)
    a.poly('#303037',337,192,493,177,521,151,634,140,681,104,798,97,688,118,608,169,478,190)
    a.line(yellow,5,24,205,299,195,462,190,601,167,682,114,830,101,930,131)
    a.line(yellow,3,23,247,435,231,485,190,517,170,625,152)
    for j in range(3):
        a.line(yellow,4,492+12*j,181,516+12*j,158)
    for i in range(6):
        a.line(ruby,2,693+i*10,139,710+i*11,117)
    a.line(yellow,4,564,132,597,116,627,81,644,42)
    board(a,411,182,'f296shell')
    a.poly(yellow,296,143,327,143,323,166,312,178,300,168)
    a.text(312,157,'S F',9,black,'bold')
    tab(a,509,201,'RICHARD MILLE',black,white,99)
    shell(a,583,199,20)
    a.text(676,177,'CEVA',22)
    a.text(676,191,'LOGISTICS',7)
    a.text(551,234,'OMP   brembo   OMP   rotiform',12)
    a.text(897,143,'aws',14)
    for x in (64,915):
        tab(a,x,212,'PIRELLI',yellow,red)

def lamborghini(a):
    a.poly(black,0,246,319,276,522,214,660,146,786,190,855,151,1000,149,1000,300,0,300)
    a.poly(white,296,112,357,143,698,86,818,93,573,126,355,179)
    a.poly(carbon,484,240,634,158,580,222,682,137,814,108,710,233)
    a.poly(lime,548,228,644,144,702,122,640,219,584,257)
    a.poly(navy,779,107,857,81,1000,121,980,189,923,174)
    a.poly(lime,905,169,980,173,934,241,881,248)
    for j in range(6):
        a.line('#517916',1.4,423,239-j*3,624,169-j*2)
    a.line(white,2,347,142,680,101,838,85)
    a.line(red,2,360,254,580,241)
    board(a,414,186,'hpertamina','ROGER DUBUIS',black,white,82)
    for i,letter in enumerate('PERTAMINA'):
        j = 8-i if a.row==1 else i
        a.text(470+j*14,194-j*4.3,letter,19,white,'bold')
    a.text(720,124,'ROGER DUBUIS',12,black)
    a.text(379,141,'FAKERS',12,black)
    a.text(535,239,'SQUADRA CORSE',9)
    tab(a,109,218,'PIRELLI',yellow,red)
    tab(a,915,193,'PIRELLI',yellow,red)
    tab(a,691,217,'OMP',black,white,34)
    a.text(660,243,'AKRAPOVIČ',10)


def bmw(a,club=False):
    # Lay out both flank islands in the 683 x 292 reference elevation.
    # The EVO's shorter tail overhang and smaller wheels move the UV stations.
    def u(x):
        return (x-9)*1000/653 if club else (x-9)*1000/631
    def v(y):
        return (y-72)*300/189
    def poly(ink,*xy):
        a.poly(ink,*[d for x,y in zip(xy[::2],xy[1::2]) for d in (u(x),v(y))])
    def text(x,y,label,size,ink=white,style='bold'):
        a.text(u(x),v(y),label,size*1.53,ink,style)
    deep,sky = '#163673','#157dd4'
    poly(deep,210,132,310,63,490,65,575,132,527,164,471,170,400,157,312,156)
    poly('#224989',304,83,339,67,500,66,547,115,472,125,444,99,326,85)
    poly(sky,309,81,336,69,325,86,273,110)
    poly(sky,474,104,530,108,577,132,537,164,470,170,507,145,454,126,529,118)
    poly('#245baf',505,147,539,139,559,143,537,164,469,170)
    poly('#e52033',127,136,223,129,319,148,334,155,275,161,221,151,196,143)
    poly('#fb4250',205,130,229,130,241,137,190,140,155,139)
    poly('#153974',216,131,276,87,312,75,277,113,240,134)
    poly('#e52033',214,134,236,136,284,144,233,148,221,151)
    poly('#171a20',121,132,170,129,207,130,145,137,133,136)
    poly(white,233,161,363,152,390,153,471,170,456,214,251,230)
    # Graphite timing panel and a white numeral with separate header and footer.
    x = 275 if club else 263
    poly('#121214',x-29,151,x+29,151,x+29,215,x-29,215)
    poly('#303034',x-29,165,x+29,165,x+29,166,x-29,166)
    text(x,159,'bmw-m.com',6)
    text(x,184,'1',34,white,'narrow')
    text(x,207,'BMW M4 GT3',6,white,'narrow')
    # Blue and white roundel and the slanted M tricolour. Keep lettering
    # readable on the right panel even though its UV projection is reversed.
    center = x+45
    a.dot(u(center),v(177),13.2,black)
    a.dot(u(center),v(177),11.4,white)
    px,py = a.xy(u(center),v(177))
    for angle in (0,180):
        a.draw.pieslice((px-13,py-13,px+13,py+13),angle,angle+90,fill=blue)
    for i,ink in enumerate((sky,deep,red)):
        left = center+15+i*4 if not a.row else center+76-i*4
        poly(ink,left,181,left+4*(-1 if a.row else 1),172,left+4*(-1 if a.row else 1)+4,172,left+4,181)
    text(center+(31 if not a.row else 62),177,'M',11,black,'sport')
    text(center+(62 if not a.row else 31),177,'Motorsport',7.5,black)
    poly(black,171,212,205,212,226,228,374,226,459,210,459,258,171,258)
    for x,label in [(251,'MOTUL'),(302,'AKRAPOVIČ'),(353,'H&R'),(413,'MICHELIN')]:
        text(x,241,label,7.2,white,'sport')
    if not club:
        # The EVO has separate printed inserts on its curved bumper ends.
        return
    text(48,224,'FANATEC',7.4,black,'sport')
    for x,y,slope in [(48,237,0),(593,210,-4)]:
        poly('#102e66',x-21,y-5-slope,x+21,y-5+slope,x+21,y+5+slope,x-21,y+5-slope)
        poly(yellow,x-21,y-5-slope,x-18,y-5-slope,x-18,y+5-slope,x-21,y+5-slope)
        if slope:
            for i,letter in enumerate('MICHELIN'):
                offset = (i-3.5)*(-4 if a.row else 4)
                text(x+1+offset,y+offset*slope/21,letter,5.5,white,'sport')
        else:
            text(x+1,y,'MICHELIN',5.7,white,'sport')


def bmw_pixel(a):
    # Trace the 841 x 351 elevation in its own coordinate system. The two
    # side islands use the same axle registration as build-m4-lmgt3.mjs.
    def u(x):
        return (x-47)*1000/744
    def v(y):
        return (y-122)*300/194
    def p(ink,*xy):
        a.poly(ink,*[n for x,y in zip(xy[::2],xy[1::2]) for n in (u(x),v(y))])
    def r(ink,x,y,w,h):
        p(ink,x,y,x+w,y,x+w,y+h,x,y+h)
    def text(x,y,label,size,style='bold'):
        a.text(u(x),v(y),label,size*1000/744,white,style)

    p(crimson,48,255,65,255,77,302,47,302)
    p(white,47,248,66,249,65,254,47,254)
    p(white,215,215,231,215,232,202,255,202,289,158,365,120,443,120,
      407,192,359,209,299,274,229,286)
    p(ice,216,218,233,218,233,234,248,234,304,279,228,285)
    p(white,222,241,239,241,250,266,227,269)
    p(azure,432,131,446,119,598,119,646,160,592,192,490,192)
    p(cobalt,480,131,493,120,549,120,562,137,591,137,620,155)
    r(sky,462,124,27,7)
    r(sky,547,132,24,6)

    # The red edge climbs in steps from the intake to the C-pillar.
    p(scarlet,514,243,538,209,564,209,564,193,582,193,582,177,650,150,
      758,169,758,219,675,225,618,208,571,219,544,237)
    p(crimson,586,193,586,183,606,183,606,176,678,176,627,185,627,191)
    p(crimson,670,199,720,177,750,183,750,217,696,208)
    p('#ff4d3a',568,201,647,195,706,201,663,198,637,199)
    p(crimson,638,205,676,211,676,225,660,224)

    # Each edge is a step visible in the reference, including the smaller
    # interlocking tiles above the handle and the indigo lower course.
    p(cobalt,238,218,263,203,313,194,442,190,513,202,524,222,512,258,
      476,272,354,279,231,286,231,267,259,265)
    p(sky,337,187,458,166,604,168,575,183,590,185,590,193,565,198,565,214,
      538,222,520,238,481,215,447,235,391,226,353,230)
    p(ice,271,197,315,185,360,206,344,210,325,198,302,198,314,218,282,221)
    p(white,285,193,320,192,350,205,350,218,309,215)
    p(indigo,238,217,268,204,268,217,289,217,289,240,274,240,274,235,242,235)
    p(azure,246,217,266,207,266,234,246,234)
    p(azure,239,265,273,264,273,258,306,258,306,278,272,278,272,283,230,285)
    r(ice,227,269,15,8)
    p(azure,344,208,377,208,377,216,392,216,392,229,357,229,357,242,343,242)
    p(cobalt,357,185,375,185,375,198,394,198,394,210,369,210,369,202)
    r(azure,392,184,20,13)
    r(indigo,400,192,12,5)
    r(cobalt,412,198,20,11)
    r(azure,434,183,20,16)
    p(cobalt,393,211,419,211,419,216,434,216,434,204,462,204,462,192,
      482,192,482,215,457,215,457,232,414,232,414,225,393,225)
    p(azure,486,181,514,181,514,194,540,180,561,180,561,199,541,202,
      541,218,521,219,521,233,499,216,518,205,486,205)
    p(indigo,508,175,551,175,531,181,514,195,514,185,508,185)
    # The dark blue return follows the trailing corner of the quarter glass.
    p(indigo,564,163,578,144,608,153,627,159,596,173,577,174)
    p(azure,567,166,579,146,600,153,609,161,580,172)
    p(indigo,347,229,361,229,361,234,392,234,392,230,412,230,412,234,454,234,
      482,209,497,209,497,216,474,230,455,244,432,244,432,238,410,238,410,234,347,237)
    p(indigo,346,270,389,270,389,250,412,250,412,255,434,255,434,243,455,243,
      455,256,477,256,477,238,497,238,497,224,519,224,506,260,467,272,346,279)
    p('#060f34',388,276,388,254,414,254,414,257,431,257,431,261,409,261,409,258,394,258,394,276)
    r(cobalt,399,261,26,12)
    r(cobalt,433,257,20,15)
    r(cobalt,485,224,16,14)
    r(azure,347,241,14,30)
    p(graphite,225,286,449,274,498,265,521,255,520,291,226,292)

    p(white,214,215,232,215,236,244,219,243)
    p(ice,220,243,237,243,266,263,226,267)
    p(white,220,242,233,244,243,267,226,269)
    r(black,284,211,64,64)
    for y in (229,260):
        r('#545360',284,y,64,1)
    text(316,220,'bmw-m.com',5.5)
    text(316,245,'1',32,'narrow')
    text(316,267,'M4 GT3',6,'sport')
    direction = -1 if a.row else 1
    for i,ink in enumerate((sky,cobalt,scarlet)):
        x = 497+direction*(i*3-24)
        p(ink,x,289,x+direction*3,282,x+direction*6,282,x+direction*3,289)
    text(497+direction*6,285,'M Motorsport',6,'sport')


def bmw_pixel_deck(a):
    a.rect(337,0,208,300,white)
    a.rect(545,0,273,300,azure)
    a.rect(818,0,182,300,scarlet)
    for s in (-1,1):
        def panel(ink,*xy):
            a.poly(ink,*[v for x,y in zip(xy[::2],xy[1::2]) for v in (x,150+s*y)])
        panel(white,237,150,337,80,337,150)
        panel(graphite,270,0,346,0,346,70,314,96)
        panel(sky,532,150,532,95,512,95,512,66,553,66,553,91,624,91,624,123,582,123,582,150)
        panel(cobalt,545,0,778,0,778,67,722,67,722,95,668,95,668,114,612,114,612,76,568,76,568,31,545,31)
        panel(indigo,595,0,737,0,737,36,684,36,684,55,643,55,643,27,595,27)
        panel(scarlet,760,0,824,0,824,150,782,104,782,65,760,65)
        panel(crimson,878,0,933,0,933,42,954,42,954,98,921,98,921,70,878,70)


def bmw_deck(a):
    for s in (-1,1):
        def panel(ink,*xy):
            a.poly(ink,*[v for x,y in zip(xy[::2],xy[1::2]) for v in (x,150+s*y)])
        panel(black,87,103,182,72,302,68,284,81,156,94)
        panel('#e52033',196,111,327,81,397,123,362,155,330,136)
        panel('#163673',356,142,479,80,714,80,842,143,740,150,633,105,487,109)
        panel('#157dd4',635,92,738,80,863,138,819,150,748,124)
    a.rect(416,81,239,138,black)
    a.text(538,150,'1',76,white,'narrow')
    a.text(888,150,'M  Motorsport',16,black)


def mclaren(a):
    a.poly(black,236,114,412,38,805,0,839,80,714,101,570,114,362,134)
    a.poly(carbon,260,142,522,120,774,108,681,161,535,226,321,248)
    a.poly(black,292,164,686,138,735,132,733,171,628,219,439,258,1000,209,1000,300,0,300,0,241,330,243)
    a.poly(orange,317,252,539,194,689,147,602,200,380,248)
    a.poly('#262629',327,235,384,157,652,141,567,194)
    a.line(orange,7,306,254,614,190,663,167,733,120,903,99,979,121)
    a.line(orange,5,488,245,677,197,774,135,821,126)
    a.line(black,5,276,145,475,126,635,104,855,83)
    a.poly(black,384,180,635,176,611,211,384,245)
    a.line(orange,5,325,255,549,226,652,201,726,157,804,132)
    board(a,378,189,'m720evo03','SRO')
    a.text(477,204,'McLaren',24)
    x = 527 if a.row==0 else 427
    direction = 1 if a.row==0 else -1
    a.poly(white,x,201,x+14*direction,195,x+23*direction,195,x+14*direction,202,x+15*direction,198)
    a.text(477,222,'720S GT3 EVO',13)
    a.text(525,132,'RICHARD MILLE',10)
    a.text(675,239,'Q U A L I F Y I N G',9)
    a.text(635,259,'sparco   AKRAPOVIČ',11)
    tab(a,83,226,'PIRELLI',yellow,red)
    tab(a,904,156,'MOTUL',red)
    tab(a,920,184,'PIRELLI',yellow,red)


def bentley(a):
    a.poly('#102722',0,249,455,229,664,197,955,197,1000,245,1000,300,0,300)
    a.poly(black,0,255,334,251,593,231,716,251,1000,235,1000,300,0,300)
    a.poly(white,283,234,593,207,627,206,696,232,753,232,686,250,635,241,601,225,308,246)
    a.line(lime,3,0,246,300,232,588,206,627,205,700,232,942,224,980,194)
    a.line(lime,3,174,123,355,127,605,122,708,105,768,104,932,122)
    a.line(lime,3,283,250,614,231,657,249)
    board(a,403,181,'bentleygt3','SRO',white,black,63)
    a.rect(279,217,36,23,navy)
    for w,c in ((5,white),(2,red)):
        a.line(c,w,279,217,315,240)
        a.line(c,w,279,240,315,217)
        a.line(c,2*w,297,217,297,240)
        a.line(c,2*w,279,229,315,229)
    a.text(564,188,'Mobil 1',21,white,'bold')
    a.text(677,140,'Mobil 1',14,white,'bold')
    a.text(797,125,'M U L L I N E R',9)
    a.text(505,237,'MAHLE     SONIC     aws',12)
    tab(a,893,215,'PIRELLI',yellow,red)
    a.text(895,198,'MULLINER',10,yellow)


def aston(a):
    a.poly('#08271f',0,243,456,196,738,208,1000,144,1000,300,0,300)
    a.poly(black,0,274,273,254,322,238,461,232,648,215,787,259,1000,225,1000,300,0,300)
    acid = accents['vantageheritage']
    a.line(acid,3,12,247,302,227,620,211,655,216,719,258,938,239,991,230)
    a.line(acid,2,12,263,321,248,628,230,661,236,701,259)
    a.line(red,2,426,220,623,209,652,213)
    board(a,507,177,'vantageheritage','GT   WORLD','#0b8c4c',white,75)
    wings(a,607,151)
    a.text(608,178,'ASTON MARTIN',16,white,'narrow')
    a.text(579,230,'VANTAGE  GT3',14)
    a.text(327,201,'WEC',11)
    for i,label in enumerate(('RAVENOL','TOTAL','BBS')):
        tab(a,901,170+i*24,label,white,red,49-i*6)
    tab(a,85,220,'DHL',yellow,red,37)


def nissan(a):
    a.poly(carbon,278,174,590,128,764,94,980,92,1000,300,0,300)
    a.poly(black,299,242,648,170,985,126,1000,300,0,300)
    a.poly(silver,0,253,217,129,311,163,338,251,201,288)
    a.poly(white,325,172,672,103,749,101,638,131,413,168)
    a.poly(silver,632,166,745,106,886,108,970,95,1000,98,861,124,710,148)
    for x,y in ((296,148),(329,225),(442,251),(558,134),(596,232),(731,149),(879,168)):
        a.poly(red,x,y,x+156,y-26,x+46,y-3)
    a.line(red,3,39,259,414,259,811,253,982,222)
    a.line(silver,3,368,248,647,211,738,184)
    board(a,417,177,'nismosilver','GT  SERIES')
    direction = 1 if a.row==0 else -1
    a.text(547-direction*15,166,'nism',51,white,'sport')
    a.text(547+direction*58,166,'o',51,red,'sport')
    a.text(561-direction*6,207,'GT',21)
    a.text(561+direction*14,207,'3',21,red)
    tab(a,81,198,'MOTUL',red)
    tab(a,87,228,'PIRELLI',yellow,red)
    tab(a,909,202,'PIRELLI',yellow,red)
    a.text(905,180,'RAYS',13)


painters = dict(gt3rworks=porsche,amgpetronas=mercedes,r8sport15=audi,f296shell=ferrari,
                hpertamina=lamborghini,m4works=bmw,m4lmgt3=bmw,m4pixel=bmw_pixel,m720evo03=mclaren,bentleygt3=bentley,
                vantageheritage=aston,nismosilver=nissan)


def side(a,key):
    if key=='m4clubsport':
        return bmw(a,True)
    painters[key](a)

def deck(a,key):
    if key=='m4pixel':
        return bmw_pixel_deck(a)
    if key in ('m4works','m4clubsport','m4lmgt3'):
        return bmw_deck(a)
    base,num,_,_,_,brand,_ = entries[key]
    accent = accents[key]
    ink = black if key in ('gt3rworks','amgpetronas','hpertamina','nismosilver') else white
    if key in ('m720evo03','r8sport15','hpertamina','nismosilver'):
        a.rect(736,0,264,300,carbon)
    if key=='m720evo03':
        a.rect(350,45,361,210,black)
        a.poly(black,0,76,225,139,330,150,225,160,0,225)
    if key=='amgpetronas':
        a.rect(0,143,1000,14,carbon)
        a.rect(0,148,1000,4,teal)
    for s in (-1,1):
        def stripe(color,width,*points):
            a.line(color,width,*[v for x,y in points for v in (x,150+s*y)])
        if key in ('vantageheritage','bentleygt3'):
            stripe(accent,3,(3,93),(138,67),(342,104),(720,111),(924,76),(999,113))
            stripe(black,9,(0,106),(113,92),(293,128))
        elif key=='gt3rworks':
            stripe(black,16,(0,122),(79,88),(364,128))
            stripe(red,6,(0,115),(86,76),(369,118))
            stripe(red,6,(578,142),(817,112),(1000,127))
        elif key=='f296shell':
            stripe(black,17,(0,126),(145,74),(413,111),(667,104),(863,119),(1000,76))
            stripe(yellow,4,(0,114),(145,63),(413,101),(670,94),(868,112),(1000,66))
        elif key=='hpertamina':
            stripe(white,13,(0,90),(112,69),(291,80),(465,126),(747,139),(970,62))
            stripe(black,6,(0,105),(112,78),(288,93),(465,139))
        else:
            stripe(carbon,24,(0,134),(116,102),(316,126),(731,135),(1000,76))
            stripe(accent,5,(0,120),(116,87),(316,113),(731,121),(1000,64))
        if key=='r8sport15':
            stripe(white,9,(23,87),(158,117),(267,125),(348,133))
            stripe(white,7,(592,97),(681,135),(768,98),(885,108))
            stripe(red,9,(819,98),(949,107),(1000,116))
    if key=='f296shell':
        shell(a,80,150,22)
    elif key=='vantageheritage':
        wings(a,103,150)
    else:
        a.text(102,150,brand,16,ink if key!='m720evo03' else white)
    a.rect(172,126,72,48,black)
    a.rect(174,128,68,44,white)
    a.text(208,150,num,39,black,'narrow')
    a.text(537,150,num,65,ink,'narrow')
    a.text(870,150,brand,17,white if key in ('r8sport15','hpertamina','nismosilver') else ink)


def rear(a,key):
    if key=='m4pixel':
        a.poly(scarlet,0,0,1000,0,1000,128,822,128,822,112,178,112,178,128,0,128)
        for x in (0,842):
            a.rect(x,64,158,36,crimson)
        return
    a.rect(0,141,1000,159,black)
    a.line(accents[key],12,0,101,229,157,771,157,1000,101)
    for x in (124,876):
        a.text(x,201,entries[key][-1],26,white)
