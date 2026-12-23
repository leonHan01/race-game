"""Finish the side panels and glazing of imported shells after GLB packing.

For standalone use supply a directory of unfinished GLBs and an output
directory. Work in axle coordinates on the packed export. Preserve untouched
primitives and interpolate normals and vertex colours at panel boundaries.
"""
import json
from math import sqrt
from pathlib import Path
from struct import Struct, pack, unpack_from
import sys

FORMATS = {5126: 'f', 5122: 'h', 5123: 'H', 5121: 'B', 5125: 'I'}
SIZES = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'VEC2': 2}
GLASS, TRIM = 'Tinted glass', 'Graphite'
PANE_MODELS = ('s13drift','m570s','fordgt')
TOURING_MODELS = ('dbs','m570s','fordgt')


def unit(v):
    length = sqrt(sum(x*x for x in v))
    return tuple(round(x*32767/length) for x in v)


def split(poly, plane):
    """Clip both half spaces using the same edge intersections."""
    inside, outside = [], []
    a = poly[-1]
    da = plane(*a[:3])
    for b in poly:
        db = plane(*b[:3])
        if da*db < 0:
            p = tuple(u+(v-u)*da/(da-db) for u,v in zip(a,b))
            p = p[:3]+unit(p[3:6])+tuple(map(round,p[6:]))
            inside.append(p)
            outside.append(p)
        if db >= 0:
            inside.append(b)
        if db <= 0:
            outside.append(b)
        a,da = b,db
    return inside,outside


def cut(batch, poly, planes, finish, rest):
    for plane in planes:
        poly, off = split(poly,plane)
        if len(off) >= 3:
            batch(rest,off)
        if len(poly)<3:
            return
    batch(finish,poly)


def glazing(key, material, face, emit):
    x,y,z = (sum(p[i] for p in face)/3 for i in range(3))
    side = 1 if x>0 else -1
    if key not in ('dbs','wrxsti') or max(p[1] for p in face)<.75:
        return emit(material,face)
    paint = 'Paint_'+key
    if key=='dbs':
        # Partition in 3D before drawing the pillars. Testing the centre of
        # each triangle produces steps where large roof facets meet the glass.
        def screen(kind,poly):
            if kind==GLASS:
                return emit(GLASS,poly)
            cut(emit,poly,[lambda x,y,z:y-.938-.054*x*x,
                           lambda x,y,z:1.166-y-.061*x*x,
                           lambda x,y,z:z-.716-.72*abs(x)],GLASS,paint)
        def inboard(poly):
            cut(screen,poly,[lambda x,y,z:y-.86-.051*x*x,
                             lambda x,y,z:1.17-y-.027*x*x,
                             lambda x,y,z:-.113-z-.51*abs(x)],GLASS,paint)
        planes = [lambda x,y,z:y-.848-.022*z,
                  lambda x,y,z:1.155+.108*z-y,
                  lambda x,y,z:1.196-.083*z-y,
                  lambda x,y,z:.882+.523*(z+.649)-y,
                  lambda x,y,z:1.146-.21*(z-.433)-y,
                  lambda x,y,z:1.009-z+.63*(y-.87)]
        post = lambda x,y,z:z-.552+.275*(y-.85)
        side_plane = lambda x,y,z:side*x-.602+.194*(y-.84)
    else:
        if max(abs(p[0]) for p in face)<.48 or abs(z)>1.65:
            return emit(material,face)
        # The mirrors are separate painted castings outside the glass.
        if z<-.31 and abs(x)>.734 and y>.912:
            return emit(material,face)
        def inboard(poly):
            if material!=GLASS:
                return emit(material,poly)
            def rear(kind,points):
                if kind==GLASS:
                    return emit(GLASS,points)
                cut(emit,points,[lambda x,y,z:z-.897-.756*abs(x)],GLASS,paint)
            cut(rear,poly,[lambda x,y,z:-z-.213-.722*abs(x)],GLASS,paint)
        planes = [lambda x,y,z:y-.919-.018*z,
                  lambda x,y,z:1.312+.109*z-y,
                  lambda x,y,z:1.36-.07*z-y,
                  lambda x,y,z:.948+.80*(z+.721)-y,
                  # WRX sedan. The header turns into an upright rear door
                  # frame above the arch. Preserve the short bottom radius.
                  lambda x,y,z:1.305-.32*(z-.79)-y,
                  lambda x,y,z:1.263-.81*(z-.92)-y,
                  lambda x,y,z:1.182-1.72*(z-1.02)-y,
                  lambda x,y,z:1.081-.21*(y-1.063)-z,
                  lambda x,y,z:1.093+.83*(y-.945)-z]
        post = lambda x,y,z:z-.254+.077*(y-.926)
        side_plane = lambda x,y,z:side*x-.577+.228*(y-.915)
    window,other = split(face,side_plane)
    if len(other)>=3:
        inboard(other)
    def pane(kind,poly):
        if kind!=GLASS:
            emit(kind,poly)
            return
        if key=='wrxsti' and max(p[2] for p in poly)>.74:
            # Return the dark rubber along the new C-pillar rather than
            # retaining the donor's long diagonal stripe.
            cut(emit,poly,[lambda x,y,z:1.347-.07*z-y,
                           lambda x,y,z:1.292-.32*(z-.79)-y,
                           lambda x,y,z:1.247-.81*(z-.92)-y,
                           lambda x,y,z:1.157-1.72*(z-1.02)-y,
                           lambda x,y,z:1.066-.21*(y-1.063)-z,
                           lambda x,y,z:1.074+.83*(y-.945)-z],GLASS,TRIM)
            return
        width = .042 if key=='wrxsti' else .024
        cut(emit,poly,[lambda *p:post(*p)+width,lambda *p:width-post(*p)],TRIM if key=='wrxsti' else paint,GLASS)
    if len(window)>=3:
        # The former diagonal WRX gasket crosses the new painted C-pillar.
        seal = material==TRIM and not (key=='wrxsti' and z>.79 and y>.929)
        cut(pane,window,planes,GLASS,TRIM if seal else paint)
    return


def ford_scoop(emit, triangles):
    # The Ford GT air collector grows out of the rear door return. Project
    # each row to the original surface so the lip seats on the curved quarter.
    for sign in (-1,1):
        skin=[]
        for a,b,c in triangles:
            if sign*a[0]<.62 or not -1.3<a[2]<1.6:
                continue
            u,v = b[1]-a[1],b[2]-a[2]
            r,s = c[1]-a[1],c[2]-a[2]
            det = u*s-r*v
            if abs(det)>1e-10:
                skin.append((a,b,c,u,v,r,s,det))
        def project(z,y):
            x=0
            for a,b,c,u,v,r,s,det in skin:
                f = ((y-a[1])*s-(z-a[2])*r)/det
                g = ((z-a[2])*u-(y-a[1])*v)/det
                if min(f,g,1-f-g)>=-1e-5:
                    x=max(x,sign*(a[0]+f*(b[0]-a[0])+g*(c[0]-a[0])))
            if not x:
                raise ValueError((sign,z,y))
            return x
        def loft(rows, scoop=False):
            prev=None
            for z,lo,hi,depth in rows:
                points=[]
                for t,h in [(0,-.002),(.09,.005),(.16,.01),(.79,.01),(.91,.006),(1,-.002)]:
                    y=lo+(hi-lo)*t
                    x=project(z,y)
                    points.append((sign*min(1.001,x+depth+h),y,z))
                if prev:
                    for j,mat in enumerate(['Paint_fordgt',TRIM,TRIM,TRIM,'Paint_fordgt']):
                        if scoop and j!=1:
                            mat='Paint_fordgt'
                        poly=[prev[j],prev[j+1],points[j+1],points[j]]
                        if sign<0:
                            poly.reverse()
                        a,b,c=poly[:3]
                        dx,dy,dz=(v-u for u,v in zip(a,b))
                        ex,ey,ez=(v-u for u,v in zip(a,c))
                        n=unit((dy*ez-dz*ey,dz*ex-dx*ez,dx*ey-dy*ex))
                        shade = [243,68,143,106,220][j] if scoop else 222
                        emit(mat,[p+n+(shade,shade,shade,255) for p in poly])
                prev=points
        loft([(.381,.472,.718,.003),(.41,.457,.724,.015),(.47,.455,.726,.022),
              (.604,.459,.719,.019),(.668,.49,.716,.013),(.713,.551,.714,.009),
              (.753,.684,.709,.001)],True)
        loft([(z,.355+.017*z,.380+.017*z,0) for z in [i*.055 for i in range(-16,17)]])


def ford_window(name, vertices, faces, emit):
    # Move the lower seal and both of its mating faces together. Fade to
    # zero before the windscreen, shoulder crease and rear intake.
    def fade(t):
        t = min(1,max(0,t))
        return t*t*(3-2*t)
    def lower(p):
        x,y,z = p[:3]
        along = fade((z+.564)/.084)*fade((.464-z)/.088)
        across = fade((abs(x)-.84)/.069)
        height = fade((y-.756)/.071)*fade((1.04-y)/.186)
        return (x,y-.048*along*across*height,z)+p[3:]
    vertices = [lower(p) for p in vertices]
    if name==TRIM:
        # Close the inside return between the separately sampled door lip
        # and the rubber bead underneath the glass.
        for sign in (-1,1):
            edge = []
            for z in (-.47,.352):
                x = sign*(.921+.024*z)+.001
                edge.extend([(x,.779,z),(x,.797,z)])
            strip = [edge[i] for i in (0,1,3,2)]
            if sign<0:
                strip.reverse()
            emit(TRIM,[p+(sign*32767,0,0,222,222,222,255) for p in strip])
    # The forward quarter-light is bounded by a narrow slanted mullion.
    def post(x,y,z):
        return z+.214-.239*(y-.793)
    for face in faces:
        tri = [vertices[i] for i in face]
        if name==GLASS and all(abs(p[0])>.64 and -.48<p[2]<.42 for p in tri):
            cut(emit,tri,[lambda *p:post(*p)+.015,lambda *p:.015-post(*p)],TRIM,GLASS)
        else:
            emit(name,tri)


def pane_materials(key, name, vertices, faces):
    """Recover whole panes that share a material with unrelated fittings.
    UV seams and split normals duplicate points, so join by position first.
    """
    parent = {}
    def root(p):
        parent.setdefault(p,p)
        while parent[p]!=p:
            parent[p]=parent[parent[p]]
            p=parent[p]
        return p
    for face in faces:
        a,b,c = (root(vertices[i][:3]) for i in face)
        parent[b]=parent[c]=a
    groups = {}
    for p in parent:
        groups.setdefault(root(p),[]).append(p)
    materials = {}
    for group,points in groups.items():
        x,y,z = zip(*points)
        mat = name
        if key=='m570s' and name==TRIM:
            # The wide forward sheet is a separate island from the two
            # black A-pillars and the small mirror behind the header.
            if min(y)>.7 and max(z)<-.4 and min(x)<-.7 and max(x)>.7:
                mat = GLASS
        elif key=='s13drift':
            # Six inner faces use the chrome palette cell. The adjacent
            # blue strips are the perimeter mouldings and the B-posts.
            if min(y)>.8 and min(z)>-1 and max(z)<1.6:
                mat = GLASS if name=='Bright rim' and max(map(abs,x))<.81 else TRIM
        materials[group]=mat
    for face in faces:
        yield materials[root(vertices[face[0]][:3])], [vertices[i] for i in face]


# Separate the black ceramic surround from the transparent quarter pane
# without placing an opaque polygon over the original glass.
QUARTERS = ('huayra','m570s','sesto','m4','m4clubsport')


def quarter(key, name, face, emit):
    if key in ('m4','m4clubsport'):
        # G82: the LMGT3 donor carries a solid rear panel and a fuel port.
        # Keep the outer frit, and retain the port only on the club racer.
        if key=='m4' and name in ('Graphite','Forged') and all(
                .85<z<1.08 and .91<y<1.099 and abs(x)>.58 for x,y,z,*_ in face):
            return
        if (name!='Recess' or max(abs(p[0]) for p in face)<.58
                or max(p[2] for p in face)<.65 or min(p[2] for p in face)>1.2
                or max(p[1] for p in face)<.91 or min(p[1] for p in face)>1.15):
            return emit(name,face)
        cut(emit,face,[lambda x,y,z:z-.656-.285*(y-.90),
                       lambda x,y,z:y-.918-.066*(z-.65),
                       lambda x,y,z:1.139-.191*(z-.69)-y,
                       lambda x,y,z:1.087-.344*(z-.947)-y,
                       lambda x,y,z:1.183-.487*(y-.98)-z,
                       lambda x,y,z:1.165+.75*(y-.96)-z,
                       lambda x,y,z:abs(x)-.58],GLASS,name)
        return
    if name!=GLASS or max(p[2] for p in face)<.18 or max(abs(p[0]) for p in face)<.46:
        return emit(name,face)
    # Cut only the side sheets. The inboard windscreen and engine cover
    # can overlap the same longitudinal stations.
    if sum(abs(p[3]) for p in face)<3*32767*.55:
        return emit(name,face)
    if key=='huayra':
        def surrounds(kind,poly):
            if kind==TRIM:
                return emit(kind,poly)
            cut(emit,poly,[lambda x,y,z:z-.46+.52*(y-.916)],TRIM,GLASS)
        cut(surrounds,face,[lambda x,y,z:z-.22+.13*(y-.9),
                            lambda x,y,z:.254-.13*(y-.9)-z],TRIM,GLASS)
        return
    if key=='sesto':
        cut(emit,face,[lambda x,y,z:z-.419+.32*(y-.86)],TRIM,GLASS)
        return
    # McLaren 570S. A short fixed light sits inside the long black sail.
    cut(emit,face,[lambda x,y,z:z-.521+.51*(y-.904)],TRIM,GLASS)


# Opaque regions of the side sheets in road coordinates (z, height), metres.
# A post runs through (z, y) with the specified dz/dy. A sail continues
# behind that line. The existing seals and filler caps stay on the shell.
def post(z, y, rake, width):
    return (lambda x,h,s: s-z-rake*(h-y)+width/2,
            lambda x,h,s: z+rake*(h-y)-s+width/2)


def sail(z, y, rake):
    return (lambda x,h,s: s-z-rake*(h-y),)


def rail(z0, z1, y, slope, width):
    return (lambda x,h,s: s-z0, lambda x,h,s: z1-s,
            lambda x,h,s: h-y-slope*(s-z0)+width/2,
            lambda x,h,s: y+slope*(s-z0)-h+width/2)


def slider(front, back, base, height, rake, split, lip=.012):
    # Both channels overrun the sliding light. The latch and outer edges
    # meet them on the same curved surface as the glazing.
    regions = [rail(front-.045,back+.045,base,0,lip),
               rail(front+height*rake-.045,back+height*rake+.045,base+height,0,lip)]
    for z in (front,split,back):
        regions.append((*post(z,base,rake,lip),lambda x,y,z:y-base,lambda x,y,z:base+height-y))
    return regions


FRAMES = {
    'r35nismo': [post(.642,.98,.32,.134), sail(1.092,1.024,-.68),
                 (lambda x,y,z: .999+.017*z-y, lambda x,y,z:z-.64)],
    'gallardo': [post(.278,.87,-.355,.079), sail(.677,.925,-.57)],
    'f40': [post(-.214,.819,.53,.044),post(.474,.84,.19,.067),sail(.768,.884,-.72)],
    'aventador': [post(.386,.918,-.076,.063),sail(.656,.957,-.55)],
    'huracan': [post(.207,.871,-.26,.084),sail(.59,.934,-.65)],
    'jesko': [post(.167,.832,.35,.044),sail(.491,.908,-.81)],
    'jeskoabsolut': [post(.153,.831,.35,.048),sail(.541,.912,-.69)],
    's13drift': [(lambda x,y,z:z-.64,lambda x,y,z:y-1.222+.53*(z-.64)),
                 (lambda x,y,z:z-.64,lambda x,y,z:.892+.085*(z-.64)-y)],
    'dbs': [post(.552,.85,-.275,.093),sail(1.004,.91,.44)],
    'm570s': [post(.247,.863,.137,.06)],
    'nismogt3': slider(-.06,.338,1.025,.171,.105,.122),
    'bentleygt3': [*slider(.032,.454,.982,.161,.23,.222),sail(.707,.954,.28)],
    'g55gt3': [*slider(.006,.405,.882,.164,.064,.188),sail(.597,.847,.06)],
    'bugattivgt': slider(-.195,.282,.858,.168,.45,.066),
    'mustanggt3': [post(-.162,.941,.48,.03),sail(.694,.948,.28)],
    'atsvr': [post(-.249,.958,.235,.027),post(.814,.994,.19,.019)],
    'slsgt3': [rail(-.27,.86,.901,.018,.026)],
    'exigegt3': [sail(.317,.79,0),post(-.338,.761,.47,.036)],
    'f488gt3': [sail(.321,.84,-.1)],
    'c7gt3r': [sail(.576,.821,-.16)],
    'rs01': [sail(.428,.848,-.115)],
    'vantagegt3': [sail(.632,.9,.2)],
    'senna': [sail(.317,.832,.195),rail(-.83,-.17,.79577,.171,.017),
              rail(-.17,.354,.90863,.025,.017)],
    'missionx': [rail(-.487,-.223,.87512,.36,.016),rail(-.223,-.141,.97016,.365,.016),
                 rail(-.141,-.068,1.00009,.12,.016),rail(-.068,.46,1.00885,.006,.016)],
}


def frame(key, name, face, emit):
    if name==TRIM or sum(abs(p[3]) for p in face)<3*32767*.55 or max(abs(p[0]) for p in face)<.48:
        return emit(name,face)
    if name!=GLASS:
        # The DBS and 570S have a body-colour seam inside the black post.
        if key=='dbs':
            bounds = (lambda x,y,z:y-.848-.022*z,lambda x,y,z:1.146-.21*(z-.433)-y,
                      lambda x,y,z:abs(x)-.602+.194*(y-.84))
        else:
            bounds = (lambda x,y,z:y-.861-.13*(z-.22),lambda x,y,z:1.062-.17*(z-.22)-y,
                      lambda x,y,z:abs(x)-.52)
        return cut(emit,face,FRAMES[key][0]+bounds,TRIM,name)
    pieces = [face]
    for region in FRAMES[key]:
        remaining = []
        def collect(material,poly):
            if material==TRIM:
                emit(material,poly)
            else:
                remaining.append(poly)
        for poly in pieces:
            # Reject whole facets before clipping. This keeps the rails
            # from subdividing the rest of the window and rear screen.
            if any(all(plane(*v[:3])<0 for v in poly) for plane in region):
                remaining.append(poly)
            else:
                cut(collect,poly,region,TRIM,GLASS)
        pieces = remaining
    for poly in pieces:
        emit(GLASS,poly)


def finish(source, dest, key, *, panes=False, quarters=False, frames=False):
    raw = (source/(key+'.glb')).read_bytes()
    length = unpack_from('<I',raw,12)[0]
    doc = json.loads(raw[20:20+length])
    flag = 'windowFrames' if frames else 'quarterTrim' if quarters else 'paneMaterials' if panes else 'touringSideFinish'
    if flag in doc['asset'].get('extras',{}):
        raise ValueError('Use the original Blender export')
    doc['asset'].setdefault('extras',{})[flag]=1
    views = doc['bufferViews']
    buffers = [raw[28+length+v.get('byteOffset',0):28+length+v.get('byteOffset',0)+v['byteLength']] for v in views]
    def attribute(idx, values=None):
        a = doc['accessors'][idx]
        vi = a['bufferView']
        assert not a.get('byteOffset')
        fmt = Struct('<'+FORMATS[a['componentType']]*SIZES[a['type']])
        if 'byteStride' in views[vi]:
            fmt = Struct(fmt.format+'x'*(views[vi]['byteStride']-fmt.size))
        if values is None:
            return list(fmt.iter_unpack(buffers[vi]))
        buffers[vi] = b''.join(fmt.pack(*v) for v in values)
        a['count'] = len(values)
        if 'min' in a:
            a.update(min=list(map(min,zip(*values))),max=list(map(max,zip(*values))))
    body = next(n for n in doc['nodes'] if n['name']==key+'_body')
    radius = body['translation'][1]
    prims = doc['meshes'][body['mesh']]['primitives']
    paint='Paint_'+key
    chosen = {paint,GLASS}
    if key in ('wrxsti','fordgt','m570s'):
        chosen.add(TRIM)
    if key=='fordgt':
        chosen.remove(GLASS)
    if panes:
        chosen = {GLASS,TRIM}
        if key=='fordgt':
            chosen.add(paint)
        if key=='s13drift':
            chosen.add('Bright rim')
    if quarters:
        chosen = {GLASS,'Recess'} if key.startswith('m4') else {GLASS,TRIM}
        if key=='m4':
            chosen.update(('Forged',TRIM))
    if frames:
        chosen = {GLASS,TRIM}
        if key in ('dbs','m570s'):
            chosen.add(paint)
    output={name:({},[]) for name in chosen}
    def emit(name,poly):
        unique,indices = output[name]
        ids = [unique.setdefault(p,len(unique)) for p in poly]
        for i in range(2,len(ids)):
            tri = (ids[0],ids[i-1],ids[i])
            # Keep the donor's original triangle order around split seams.
            if len(set(tri))==3 or (quarters and key in ('m4','m4clubsport')):
                indices.extend(tri)
    layout=('POSITION','NORMAL','COLOR_0')
    if frames and any('TEXCOORD_0' in p['attributes'] for p in prims):
        layout += ('TEXCOORD_0',)
    skin=[]
    targets={}
    if quarters and key in ('m4','m4clubsport'):
        # Append fixed panes after the original LMGT3 glazing. Keep every
        # existing glass triangle in order for the shared-shell checks.
        prims = sorted(prims,key=lambda p: doc['materials'][p['material']]['name']!=GLASS)
    for prim in prims:
        name=doc['materials'][prim['material']]['name']
        if name not in chosen:
            continue
        targets[name]=prim
        assert set(prim['attributes'])==set(layout)
        vertices=[]
        for (x,y,z),n,c,*uv in zip(*(attribute(prim['attributes'][k]) for k in layout)):
            y+=radius
            if key=='m570s' and not (panes or quarters or frames):
                # The donor greenhouse leans across the centreline. Re-level
                # both pane edges about their midpoint, tapering below the
                # reveal and at the centre of the roof. Include the seals.
                def fade(t):
                    t=min(1,max(0,t))
                    return t*t*(3-2*t)
                dx=fade((abs(x)-.31)/.23)
                dz=fade((1.19-abs(z))/.32)
                dy=fade((y-.679)/.068)*fade((1.205-y)/.081)
                # The glazing crown is already closer to level at the
                # mirror and around the door latch than at the front tip.
                roll=.00725-.00115*fade((z+.36)/.26)-.00135*fade((z+.303)/.18)*fade((.013-z)/.126)
                y-=roll*(1 if x>0 else -1)*dx*dy*dz
            vertices.append((x,y,z)+n+c+(uv[0] if uv else ()))
        idx=attribute(prim['indices'])
        if frames or quarters:
            process = frame if frames else quarter
            for row in zip(*[iter(idx)]*3):
                process(key,name,[vertices[i] for i, in row],emit)
            continue
        if panes:
            faces = list(zip(*[iter(i for i, in idx)]*3))
            if key=='fordgt':
                ford_window(name,vertices,faces,emit)
            else:
                for mat,face in pane_materials(key,name,vertices,faces):
                    emit(mat,face)
            continue
        for row in zip(*[iter(idx)]*3):
            face=[vertices[i] for i, in row]
            if key=='fordgt' and name==paint:
                skin.append(face)
            glazing(key,name,face,emit)
    if key=='fordgt' and not panes:
        ford_scoop(emit,skin)
    for name,(points,idx) in output.items():
        prim=targets[name]
        attribute(prim['indices'],[(i,) for i in idx])
        for k,values in zip(layout,([(x,y-radius,z) for x,y,z,*_ in points],
                                    [p[3:6] for p in points],[p[6:10] for p in points],
                                    [p[10:] for p in points])):
            attribute(prim['attributes'][k],values)
    data=bytearray()
    for view,buf in zip(views,buffers):
        view.update(byteOffset=len(data),byteLength=len(buf))
        data.extend(buf)
        data.extend(bytes(-len(data)%4))
    doc['buffers'][0]['byteLength']=len(data)
    js=json.dumps(doc,separators=(',',':')).encode()
    js+=b' '*(-len(js)%4)
    (dest/(key+'.glb')).write_bytes(pack('<4sIII4s',b'glTF',2,28+len(js)+len(data),len(js),b'JSON')+
                                  js+pack('<I4s',len(data),b'BIN\0')+data)


def finish_shell(source, dest, key, touring=True):
    # Corrections to the sill affect both the glass and the surrounding
    # trim. Always apply them before splitting the glass into panes.
    if touring and key in TOURING_MODELS:
        finish(source,dest,key)
        source = dest
    if key in PANE_MODELS:
        finish(source,dest,key,panes=True)
        source = dest
    if key in QUARTERS:
        finish(source,dest,key,quarters=True)
        source = dest
    if key in FRAMES:
        finish(source,dest,key,frames=True)


if __name__=='__main__':
    source,dest=map(Path,sys.argv[1:3])
    for name in sys.argv[3:] or TOURING_MODELS:
        finish_shell(source,dest,name)
