"""Finish four imported shells during blender-offroad.py --exotics --touring.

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
                  lambda x,y,z:.928+.782*(1.273-z)-y,
                  lambda x,y,z:1.245-z]
        post = lambda x,y,z:z-.254+.077*(y-.926)
        side_plane = lambda x,y,z:side*x-.577+.228*(y-.915)
    window,other = split(face,side_plane)
    if len(other)>=3:
        inboard(other)
    def pane(kind,poly):
        if kind!=GLASS:
            emit(kind,poly)
            return
        width = .042 if key=='wrxsti' else .024
        cut(emit,poly,[lambda *p:post(*p)+width,lambda *p:width-post(*p)],TRIM if key=='wrxsti' else paint,GLASS)
    if len(window)>=3:
        cut(pane,window,planes,GLASS,TRIM if material==TRIM else paint)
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


def finish(source, dest, key):
    raw = (source/(key+'.glb')).read_bytes()
    length = unpack_from('<I',raw,12)[0]
    doc = json.loads(raw[20:20+length])
    if 'touringSideFinish' in doc['asset'].get('extras',{}):
        raise ValueError('Use the original Blender export')
    doc['asset'].setdefault('extras',{})['touringSideFinish']=1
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
    output={name:({},[]) for name in chosen}
    def emit(name,poly):
        unique,indices = output[name]
        ids = [unique.setdefault(p,len(unique)) for p in poly]
        for i in range(2,len(ids)):
            tri = (ids[0],ids[i-1],ids[i])
            if len(set(tri))==3:
                indices.extend(tri)
    layout=('POSITION','NORMAL','COLOR_0')
    skin=[]
    targets={}
    for prim in prims:
        name=doc['materials'][prim['material']]['name']
        if name not in chosen:
            continue
        targets[name]=prim
        assert set(prim['attributes'])==set(layout)
        vertices=[]
        for (x,y,z),n,c in zip(*(attribute(prim['attributes'][k]) for k in layout)):
            y+=radius
            if key=='m570s':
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
            vertices.append((x,y,z)+n+c)
        idx=attribute(prim['indices'])
        for row in zip(*[iter(idx)]*3):
            face=[vertices[i] for i, in row]
            if key=='fordgt' and name==paint:
                skin.append(face)
            glazing(key,name,face,emit)
    if key=='fordgt':
        ford_scoop(emit,skin)
    for name,(points,idx) in output.items():
        prim=targets[name]
        attribute(prim['indices'],[(i,) for i in idx])
        for k,values in zip(layout,([(x,y-radius,z) for x,y,z,*_ in points],
                                    [p[3:6] for p in points],[p[6:] for p in points])):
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


if __name__=='__main__':
    source,dest=map(Path,sys.argv[1:3])
    for name in sys.argv[3:] or ['dbs','wrxsti','m570s','fordgt']:
        finish(source,dest,name)
