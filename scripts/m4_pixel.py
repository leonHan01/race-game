"""Fit the M4 EVO rig to the 841 x 351 side elevation. Run after exporting m4gt3.glb.

Retain the chassis names, indexed batches, cavity colours, printed inserts and
wheel pivots. The GAHA export uses a separate fit with its own wing,
window numbers, rim casting and brake finish.
"""
import json
from math import atan2, cos, degrees, hypot, radians, sin
from pathlib import Path
from struct import Struct, pack, unpack_from

folder = Path(__file__).resolve().parents[1]/'public/editions'
ppm = (610-154)/2.917
axle = .348
xyz, normal, uv = Struct('<3f'), Struct('<3h'), Struct('<2H')


def ramp(t, a, b):
    f = min(1, max(0, (t-a)/(b-a)))
    return f*f*(3-2*f)


def gaha_section(u, v, x):
    # u runs from nose to tail in the reference, v down from its top.
    # Pylons stay seated on the boot while the blade projects past the bumper.
    if u > 670 and v < 154:
        w = 1-ramp(v, 119, 154)
        end = ramp(abs(x), .97, 1.0)
        tip = ramp(u, 721, 776)
        return (u - 15 + w*(16 + 15*tip - 10*(1-end)*(1-tip)),
                v + 14 + w*(end*(7 + .42*(v-91) - 10*tip*ramp(v,100,117)) - 4))
    # The photographed roof has no protruding radio whip. Recess the
    # narrow mast below the crown without moving the surrounding panel.
    if 390<u<440 and v<111:
        v = 112 + (v-99)*.05
    # Keep the steering envelope fixed. The splitter reaches further than
    # the kidneys, and the diffuser finishes behind the tail light panel.
    front = max(0, min(1, (92-u)/100))
    hood = 1-ramp(v,168,237)
    nose = front*(55+16*(1-ramp(v,240,295)))
    nose += hood * (max(0,(119-u)/127)*71 - nose)
    nose += 8*front*ramp(u,-5,25)*(1-hood)
    nose += 4*front*(1-ramp(v,224,260))
    rear = ramp(u, 634, 731)
    tail = rear*(19+14*(1-ramp(v,209,263)))
    # Rake the screens and move the base of the windscreen aft. The mirrors
    # sit outboard of the rail and the lower hinges remain on the sill.
    cabin = ramp(u,128,221)*(1-ramp(u,312,593))
    shift = cabin*(45-21*ramp(abs(x),.90,1.06))*(1-ramp(v,164,217))
    shoulder = (1-ramp(v,175,230))*(1-ramp(u,603,690))
    rise = 13 + 3*ramp(u,200,360) - 6*(1-ramp(v,123,167))
    drop = shoulder*rise + 3*front + rear*(15-15*ramp(v,193,267))
    drop += 4*ramp(u,65,138)*(1-ramp(u,156,232))*(1-ramp(v,173,206))
    drop -= 5*ramp(u,139,210)*(1-ramp(u,257,319))*(1-ramp(v,178,203))
    drop += 7*(1-ramp(u,36,103))*(1-ramp(v,195,225))
    drop += 5*ramp(u,270,341)*(1-ramp(u,362,427))*(1-ramp(v,134,163))
    drop += 5*ramp(u,467,538)*(1-ramp(u,601,676))*(1-ramp(v,136,162))
    drop += 6*ramp(u,700,758)*(1-ramp(v,161,177))
    drop += 5*ramp(u,613,648)*(1-ramp(u,665,705))*(1-ramp(v,162,183))
    drop -= 2*ramp(u,673,706)*(1-ramp(u,718,747))*(1-ramp(v,161,177))
    drop += 5*front*ramp(v,252,296)
    # A narrow rolled lip over each tyre and a deeper carbon rocker.
    arch = min(abs(u-154),abs(u-610))
    drop *= 1-.7*(1-ramp(arch,52,73))*ramp(v,169,205)
    rocker = ramp(u,208,235)*(1-ramp(u,525,554))
    drop += 10*rocker*ramp(v,261,298)
    # Lower corner of the C-pillar and the door handle.
    drop += 4*ramp(u,491,588)*(1-ramp(u,601,641))*ramp(v,132,152)*(1-ramp(v,161,178))
    drop -= 6*ramp(u,506,602)*(1-ramp(u,606,650))*(1-ramp(v,141,159))
    shift -= 12*ramp(u,359,430)*(1-ramp(u,460,504))*ramp(v,169,183)*(1-ramp(v,191,212))
    drop -= 8*ramp(abs(x),.95,1.11)*ramp(u,273,294)*(1-ramp(u,318,344))*(1-ramp(v,170,202))
    # Round the brow from the lamp to the first hood vent, then blend the
    # cowl into the screen. Work in final longitudinal coordinates here.
    u += nose-tail+shift
    v += drop
    v += (10*ramp(u,76,103)*(1-ramp(u,103,157)) + 7*ramp(u,220,275)*(1-ramp(u,275,339)))*(1-ramp(v,205,242))
    return u,v


def spline(stations, t):
    """Uniform cubic B-spline with a control point on either side."""
    i = int(t)
    t -= i
    q = 1-t
    a,b,c,d = stations[i:i+4]
    return (q**3*a + (4-6*t*t+3*t**3)*b + (4-6*q*q+3*q**3)*c + t**3*d)/6


def loft(stations, u):
    # One control point every 40 px, starting two stations ahead of the nose.
    return spline(stations,1+u/40)


# Stations -80 through 880. The middle of the windscreen and its
# outboard pillar have different rake and converge at the roof rail.
COWL = (0,0, 0,0,0,6,23,44,43,34,27,25,26,19,8,2,0,0,0,0,0,0,0,0,0)
RAIL = (0,0, 0,0,0,0,6,21,30,25,24,25,26,19,8,2,0,0,0,0,0,0,0,0,0)
CROWN = (13,13, 14,17,18,19,18,17,17,16,14,12,10,10,10,9,8,7,8,12,16,20,20,20,20)
BELT = (14,14, 14,16,17,17,18,16,15,13,13,13,13,13,13,13,13,13,13,14,16,19,19,19,19)


def mirror(x,y,z):
    # Keep the cap, mirror glass and both ends of the short stalk at the
    # foot of the new A-pillar. Flatten the base onto the window sill.
    u,v = 382+z*ppm,316-(y+axle)*ppm
    u = 330+1.30*(u-307)-11*ramp(v,172,188)
    v = 162+1.22*(v-156) if v<172 else 181.52+.28*(v-172)
    return x,(316-v)/ppm-axle,(u-382)/ppm


def coach(x,y,z):
    u,v = 382+z*ppm,316-(y+axle)*ppm
    if u>670 and v<154:
        # Keep the airfoil rigid through its span, sweeping the uprights
        # down to the new deck. Endplates retain their original profile.
        foil = 1-ramp(v,112,154)
        end = ramp(abs(x),.94,1)
        u += -17 + foil*(14+19*ramp(u,717,775))
        v += 16 - foil*(6-end*(7+.28*(v-92)))
    else:
        if 390<u<440 and v<111:
            v = 112+(v-99)*.05
        # Shorten the overhangs independently of the wheel openings. A
        # quadratic runout joins the linear nose to the unscaled arch.
        run = max(0,98-u)
        nose = (run*run/32 if run<16 else run-8)*(.716-.154*ramp(v,228,296))
        tail = ramp(u,639,758)*(32-13*ramp(v,166,282))
        # Carry the aperture, rubber seal and painted pillar together.
        # The outboard displacement stops above the vertical door seams.
        inside = 1-ramp(abs(x),.60,.856)
        sill = 1-ramp(v+9*ramp(u,340,456),172,183)
        slide = (loft(COWL,u)*inside*(1-ramp(v,178,252))
                 + loft(RAIL,u)*(1-inside)*sill)
        # Round the rear quarter light. Extend its upper edge farther
        # than the belt and turn back into the lower seal at the tip.
        # Only the outboard glass turns back at the window corner. Keep
        # that shear off the backlight and fade it across the C-pillar.
        corner = ramp(u,521,590)*(1-ramp(u,596,651))*ramp(abs(x),.54,.727)
        slide += corner*(4.2+.78*(154.6-v))*ramp(v,125,144)*(1-ramp(v,160,172))
        shoulder = loft(BELT,u)
        rise = shoulder+(loft(CROWN,u)-shoulder)*(1-ramp(v,135,175))
        # Lower the belt in one continuous sweep. Keep the tyre lips,
        # side exhaust and floor on their original suspension datums.
        wheel = 1-ramp(min(abs(u-154),abs(u-610)),36,153)
        vertical = 1-ramp(v,165,243)
        lip = 1-ramp(v,161,211)
        drop = rise*(vertical+(lip-vertical)*wheel)
        drop += corner*(1.3*ramp(v,150,157)*(1-ramp(v,158,172))
                        - 1.5*ramp(v,136,147)*(1-ramp(v,147,155)))
        # Give the rear screen one slope all the way to the deck. Roll
        # the return into the shoulder without moving the lower window seal.
        screen = ramp(u,514,567)*(1-ramp(u,658,708))*(1-ramp(v,159,183))
        screen *= 1-ramp(abs(x),.55,.768)
        drop += screen*(7.1+2.1*ramp(u,576,661)-drop)
        drop += 1.5*ramp(u,585,627)*(1-ramp(u,640,691))*ramp(abs(x),.64,.755)*(1-ramp(v,158,180))
        # Measure across the donor's sloping pillar, so the exposed white
        # strip stays broad where the windscreen meets the roof.
        pillar = ramp(u,232,273)*(1-ramp(u,333,387))
        across = v+.49*(u-300)
        drop += pillar*(2.9*ramp(across,142,149)-1.1)*(1-ramp(v,161,173))*ramp(abs(x),.55,.68)
        drop += 3*pillar*(1-ramp(abs(x),.28,.60))*(1-ramp(v,131,158))
        # Roll the front fender down towards the headlights.
        drop += 11*(1-ramp(u,72,165))*(1-ramp(v,180,222))
        drop += 8*ramp(v,241,298)*(1-ramp(u,26,95))
        # Deepen only the carbon skirt below the side pipe's lower rim.
        # The entire lower edge of the door stays on the original datum.
        drop += 10*ramp(v,292.5,297.5)*ramp(u,194,215)*(1-ramp(u,548,569))
        u += nose-tail+slide
        v += drop
    return x,(316-v)/ppm-axle,(u-382)/ppm


def gaha_coach(x,y,z):
    u,v = 382+z*ppm,316-(y+axle)*ppm
    if u>670 and v<154:
        # GAHA has a pitched full-width print and square endplates.
        # Keep the print tangent to the blade and the stayed feet on the lid.
        wing = 1-ramp(v,128,154)
        tip = ramp(u,721,776)
        u += -15 + wing*(15+16*tip-18*(1-tip)*(1-ramp(abs(x),.73,.91)))
        # Lean the pylon in toward the leading edge, retaining the foil
        # mounting and the rectangular GAHA branding on the outer faces.
        u -= 8*ramp(v,109,119)*(1-ramp(v,127,153))*(1-ramp(abs(x),.68,.80))
        v += 13 - wing*(8-10*ramp(abs(x),.94,.95)*ramp(v,103,129)*(1-tip))
    else:
        u,v = gaha_section(u,v,x)
        # Preserve the shallow climb from the wheel arch to the cowl and
        # round the screen junction without displacing the sill or hinges.
        v += (2*ramp(u,140,170)*(1-ramp(u,194,217))
              + 1.5*ramp(u,193,216)*(1-ramp(u,216,242))
              - 1.7*ramp(u,216,245)*(1-ramp(u,245,282))
              + 4*ramp(u,266,293)*(1-ramp(u,301,349)))*(1-ramp(v,194,224))
        # Flatten the crown and blend both glass edges into the roof.
        v += (4*ramp(u,267,312)*(1-ramp(u,333,370))
              - 4*ramp(u,341,371)*(1-ramp(u,405,449))
              - 2*ramp(u,515,536)*(1-ramp(u,568,610)))*(1-ramp(v,145,173))
    return x,(316-v)/ppm-axle,(u-382)/ppm


def casting(x,y,z):
    # Pair the ten spokes into five split Vs, retaining the rim and hub.
    radius = hypot(y,z)
    if x < .09 or not (.03 < radius < .232) or abs(radius-.068)<.002:
        return x,y,z
    angle = atan2(y,z)
    direction = 1 if degrees(angle)%72 < 36 else -1
    angle += direction*radians(12-6*ramp(radius,.04,.20))
    return x,radius*sin(angle),radius*cos(angle)


def front_fences(binary, pos, indices):
    """Follow the two vanes across split normals, excluding the sill and exhaust shield."""
    vertices = [xyz.unpack_from(binary,offset) for offset in pos]
    neighbors = {}
    for face in Struct('<3H').iter_unpack(indices):
        corners = [vertices[i] for i in face]
        for point in corners:
            neighbors.setdefault(point,set()).update(corners)
    stack = [(x,y,z) for x,y,z in neighbors
             if abs(x)>.94 and 214<382+z*ppm<218 and 230<316-(y+axle)*ppm<233]
    vane = set()
    while stack:
        point = stack.pop()
        if point not in vane:
            vane.add(point)
            stack.extend(neighbors[point]-vane)
    assert vane and all(214<382+z*ppm<274 for x,y,z in vane)
    return {i for i,point in enumerate(vertices) if point in vane}


def vane_width(x,y,z):
    """Tuck the wheel-exit vanes under the return, keeping the arch lip fixed."""
    inset = .048*ramp(abs(x),.785,.94)*ramp(382+z*ppm,670,690)*ramp(316-(y+axle)*ppm,232,263)
    return x-inset if x>0 else x+inset


def rear_returns():
    """Loft two rolled bumper corners and the side walls of the diffuser."""
    # Each row traces the upper and lower edges of one cross-section:
    # longitudinal photo station, pixel heights, inner and outer half-widths (m).
    bumper = [(678,278,281,.94,1.03), (686,269,281,.965,1.071),
              (696,263,280,.931,1.062), (709,259,279,.864,.984),
              (725,257,278,.778,.883), (739,259,276,.698,.790),
              (747,261,275,.634,.721), (752,262,274,.586,.656),
              (755,265,272,.56,.594), (755,268,270,.555,.564)]
    wall = [(671,281,297,.935,1.043), (682,278,300,.95,1.062),
            (692,276,300,.94,1.056), (707,273,301,.863,.974),
            (722,270,301,.79,.876), (734,268,301,.712,.797),
            (744,268,301,.656,.728), (750,270,300,.6,.655),
            (751,274,298,.579,.601)]
    # Fold the top into the bumper and recess the lower wall under a crisp lip.
    section = [(.04,.02),(.70,0),(.88,.012),(.96,.045),(.988,.10),
               (1,.19),(1,.35),(.995,.88),(.985,.96),(.965,.99),
               (.9,1),(.1,1),(.02,.99),(0,.94),(0,.10)]
    vertices, faces = [], []
    n = len(section)
    for side in (-1,1):
        for stations in (bumper,wall):
            start = len(vertices)
            columns = list(zip(stations[0],*stations,stations[-1],stations[-1]))
            count = (len(stations)-1)*5
            for j in range(count+1):
                # The same cubic basis as the roof, sampled five times per bay.
                u,top,base,inner,outer = (spline(col,j/5) for col in columns)
                for width,height in section:
                    # Recess the channel below the blade and kick out a
                    # narrow bottom flange above the diffuser floor.
                    edge = outer
                    if stations is wall:
                        edge -= .018*(1-ramp(height,.82,.96))*ramp(u,682,704)
                        edge += .004*ramp(height,.88,.99)
                    x = side*(inner+(edge-inner)*width)
                    v = top+(base-top)*height
                    vertices.append((x,(316-v)/ppm-axle,(u-382)/ppm))
            for j in range(count):
                row = start+j*n
                for i in range(n):
                    a,b = row+i,row+(i+1)%n
                    faces.extend([(a,a+n,b+n),(a,b+n,b)] if side>0
                                 else [(a,b+n,a+n),(a,b,b+n)])
            for row,direction in [(start,side),(start+count*n,-side)]:
                for i in range(1,n-1):
                    face = (row,row+i,row+i+1)
                    faces.append(face if direction>0 else face[::-1])
    normals = [[0.,0.,0.] for _ in vertices]
    for face in faces:
        a,b,c = (vertices[i] for i in face)
        p,q,r = (v-u for u,v in zip(a,b))
        s,t,w = (v-u for u,v in zip(a,c))
        cross = (q*w-r*t,r*s-p*w,p*t-q*s)
        length = hypot(*cross)
        for i in face:
            for k in range(3):
                normals[i][k] += cross[k]/length
    return vertices,normals,faces


def add_returns(gltf, binary, graphite):
    """Extend the existing graphite batch without adding a draw call."""
    vertices,normals,faces = rear_returns()
    attrs = graphite['attributes']
    accessors = gltf['accessors']
    first = accessors[attrs['POSITION']]['count']
    assert first+len(vertices)<65536
    additions = {}
    def extend(index, data, count):
        accessor = accessors[index]
        view = gltf['bufferViews'][accessor['bufferView']]
        assert not accessor.get('byteOffset') and len(data)*accessor['count']==view['byteLength']*count
        additions[accessor['bufferView']] = data
        accessor['count'] += count
    extend(attrs['POSITION'],b''.join(xyz.pack(*v) for v in vertices),len(vertices))
    extend(attrs['NORMAL'],b''.join(pack('<3hxx',*(round(c*32767/hypot(*v)) for c in v))
                                    for v in normals),len(vertices))
    extend(attrs['COLOR_0'],bytes([223,223,223,255])*len(vertices),len(vertices))
    extend(attrs['TEXCOORD_0'],bytes(uv.size*len(vertices)),len(vertices))
    extend(graphite['indices'],b''.join(pack('<3H',*(first+i for i in f)) for f in faces),3*len(faces))
    out = bytearray()
    for i,view in enumerate(gltf['bufferViews']):
        offset = view['byteOffset']
        view['byteOffset'] = len(out)
        out.extend(binary[offset:offset+view['byteLength']])
        if i in additions:
            out.extend(additions[i])
            view['byteLength'] += len(additions[i])
        out.extend(bytes(-len(out)%4))
    gltf['buffers'][0]['byteLength'] = len(out)
    return out


def build(source=folder/'m4gt3.glb', output=folder/'m4pixel.glb'):
    gaha = output.name=='m4gaha.glb'
    rig = 'm4gaha' if gaha else 'm4gt3'
    data = bytearray(source.read_bytes())
    end = 20+unpack_from('<I',data,12)[0]
    gltf = json.loads(data[20:end])
    binary = memoryview(data)[end+8:]
    if gaha:
        body = next(n for n in gltf['nodes'] if n['name']=='m4gaha_body')
        extras = body.setdefault('extras',{})
        if extras.get('gahaProfile'):
            raise ValueError('Expected the original GAHA export before the profile fit')
        extras['gahaProfile'] = 1

    def stream(index, fmt):
        a = gltf['accessors'][index]
        view = gltf['bufferViews'][a['bufferView']]
        start = view['byteOffset'] + a.get('byteOffset',0)
        return range(start,start+a['count']*view.get('byteStride',fmt.size),view.get('byteStride',fmt.size))

    for mat in gltf['materials']:
        if not gaha and mat['name']=='Ivory':
            mat['pbrMetallicRoughness']['baseColorFactor']=[.70,.55,.085,1]
    for mesh in gltf['meshes']:
        for primitive in mesh['primitives']:
            mat = gltf['materials'][primitive['material']]['name']
            if mesh['name']=='m4gt3 wheel' and mat=='Forged':
                # Dark iron rotor behind the split spokes, using the existing
                # occlusion channel rather than an extra wheel material.
                for j in stream(primitive['attributes']['COLOR_0'],Struct('<4B')):
                    for channel in range(j,j+3):
                        binary[channel] //= 5
            if mesh['name']==rig+' coachwork':
                deform = gaha_coach if gaha else coach
                if mat=='Graphite':
                    graphite = primitive
            elif not gaha and mat=='Carbon rim':
                deform = casting
            else:
                continue
            attrs = primitive['attributes']
            pos = stream(attrs['POSITION'],xyz)
            normals = stream(attrs['NORMAL'],normal)
            tex = stream(attrs['TEXCOORD_0'],uv) if mat=='Paint_'+rig else None
            bounds = gltf['accessors'][attrs['POSITION']]
            assert bounds['componentType']==5126 and gltf['accessors'][attrs['NORMAL']]['componentType']==5122
            points = []
            blank_inserts = set()
            fences = set()
            if not gaha and mat in ('Graphite','Forged'):
                indices = gltf['accessors'][primitive['indices']]
                view = gltf['bufferViews'][indices['bufferView']]
                assert indices['componentType']==5123
                start = view['byteOffset'] + indices.get('byteOffset',0)
                fences = front_fences(binary,pos,binary[start:start+indices['count']*2])
            for i,offset in enumerate(pos):
                x,y,z = xyz.unpack_from(binary,offset)
                transform = deform
                if deform is coach and 290<382+z*ppm<325 and 316-(y+axle)*ppm<189:
                    if abs(x)>.925 or (mat=='Graphite' and abs(x)>.86 and 316-(y+axle)*ppm>187):
                        transform = mirror
                # Fold the outer front fence back to the wheel lip, exposing
                # the white painted quarter. Leave the inner exhaust shield.
                if i in fences:
                    z -= (382+z*ppm-214.8)*.71/ppm
                elif gaha and mat in ('Graphite','Forged') and abs(x)>.94 and 214<382+z*ppm<274 and .115<y+axle<.55:
                    z -= max(0,382+z*ppm-215)*.71/ppm
                a,b,c = transform(x,y,z)
                if deform is coach and mat in ('Graphite','Forged') and abs(a)>.785 and c>1.84:
                    a = vane_width(a,b,c)
                points.append((a,b,c))
                xyz.pack_into(binary,offset,a,b,c)
                if (a,b,c)==(x,y,z) and tex is None:
                    continue
                # Inverse-transpose transform for the split vertex normals.
                h = .00001
                _,bx,cx = transform(x+h,y,z)
                _,by,cy = transform(x,y+h,z)
                _,bz,cz = transform(x,y,z+h)
                det = (by-b)*(cz-c)-(bz-b)*(cy-c)
                if det<=0:
                    raise ValueError(f'Folded {mat} surface at {(x,y,z)}')
                nx,ny,nz = normal.unpack_from(binary,normals[i])
                if i in fences:
                    nz /= .29
                ny,nz = h*((cz-c)*ny-(cy-c)*nz)/det,h*((by-b)*nz-(bz-b)*ny)/det
                nx -= ((bx-b)*ny+(cx-c)*nz)/h
                if a!=x:
                    # The lateral tuck follows the side-profile transform.
                    nx *= h/(vane_width(x+h,b,c)-a)
                    ny -= (vane_width(x,b+h,c)-a)*nx/h
                    nz -= (vane_width(x,b,c+h)-a)*nx/h
                k = 32767/hypot(nx,ny,nz)
                normal.pack_into(binary,normals[i],round(nx*k),round(ny*k),round(nz*k))
                if tex is None:
                    continue
                # Remap only the side islands, never the rear print or wing.
                s,t = uv.unpack_from(binary,tex[i])
                px,py = s*1536/65535,t*1664/65535
                if not gaha and 1235<px<1500 and py>1613 and z>0:
                    uv.pack_into(binary,tex[i],430,62000)
                elif py<1024 and not (px<401 and py<133 or px>1135 and 512<=py<586):
                    u = (335+c*ppm)/744
                    v = (194-(b+axle)*ppm)/194
                    right = py>=512
                    s = round(65535*(1-u if right else u))
                    t = round(65535*(int(right)+min(.993,max(.007,v)))*512/1664)
                    uv.pack_into(binary,tex[i],s,t)
                elif not gaha and px<258 and 1536<=py<1616 and abs(x)>.5:
                    blank_inserts.add(i)
                elif not gaha and px>1235 and 1536<=py<1616 and z>2:
                    blank_inserts.add(i)
            if blank_inserts:
                # Side timing panels and endplate prints would turn into
                # solid rectangles with the showroom's untextured paint.
                indices = gltf['accessors'][primitive['indices']]
                view = gltf['bufferViews'][indices['bufferView']]
                assert indices['componentType']==5123 and view['byteLength']==indices['count']*2
                triangle = Struct('<3H')
                start = write = view['byteOffset']
                for offset in range(start,start+view['byteLength'],triangle.size):
                    face = triangle.unpack_from(binary,offset)
                    if blank_inserts.isdisjoint(face):
                        triangle.pack_into(binary,write,*face)
                        write += triangle.size
                    else:
                        assert blank_inserts.issuperset(face)
                view['byteLength'] = write-start
                indices['count'] = (write-start)//2
            bounds['min'] = list(map(min,zip(*points)))
            bounds['max'] = list(map(max,zip(*points)))
    if not gaha:
        binary = add_returns(gltf,binary,graphite)
    header = json.dumps(gltf,separators=(',',':')).encode()
    header += b' '*(-len(header)%4)
    output.write_bytes(pack('<4sIII4s',b'glTF',2,len(header)+len(binary)+28,
                                             len(header),b'JSON')+header+pack('<I4s',len(binary),b'BIN\0')+binary)


if __name__=='__main__':
    build()
