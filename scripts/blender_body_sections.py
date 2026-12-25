"""Final section adjustments in metres, in the same coordinates as the GLB.

Runs after UV layout, before delivery. Work on the full coachwork (including
trim, lettering and glazing), never on hub instances or brake calipers.
"""

import numpy as np

# Glass top from ground (mm), transverse contraction at the roof (%),
# door scallop depth, front channel drop and rear quarter crown (mm).
# These are shape controls fitted to the reference views, not factory specs.
SECTIONS = {
    'miniz787': (1050,0,0,0,0), 'tt02delta': (1350,0,0,0,0),
    'mf01bug': (1380,0,0,0,0), 'wpld14': (1570,0,0,0,0),
    'kyoshowrc': (1370,0,0,0,0), 'infraction': (1340,0,0,0,0),
    'traxxasudr': (1900,0,0,0,0), 'fmsfj45': (1890,0,0,0,0),
    'mjxh12y': (2020,0,0,0,0), 'mjx10306': (1340,1,5,8,6),
    'mjx14303': (1420,1,5,5,4), 'mjx14304': (1370,1,4,4,3),
    # Imported bodywork already includes the source model's shoulder and waist.
    'gallardo': (1115,0,0,0,0), 'sesto': (1090,0,0,0,0), 'agera': (1100,0,0,0,0),
    'nsx90': (1147,0,0,0,0), 'sl300': (1232,0,0,0,0), 'zproto': (1270,0,0,0,0),
    'rx7fc': (1245,0,0,0,0),
    'jeskoabsolut': (1161, 5, 11, 16, 10), 'jesko': (1161, 5, 11, 16, 10),
    'chiron': (1134,0,0,0,0), 'huayra': (1128,0,0,0,0),
    'countach': (1122,0,0,0,0), 's13drift': (1230,0,0,0,0),
    'amgone': (1196,0,0,0,0),
    'one1': (1085,0,0,0,0),
    'cayman': (1204,0,0,0,0),
    'turbo930': (1255,0,0,0,0),
    'vulcan': (1121,0,0,0,0),
    'veneno': (1100,0,0,0,0),
    'r8': (1175,0,0,0,0),
    'fordgt': (1045,0,0,0,0),
    'm570s': (1137,0,0,0,0),
    'dbs': (1215,0,0,0,0),
    'r35nismo': (1305,0,0,0,0),
    'centenario': (1076,0,0,0,0),
    'p918': (1122, 0, 0, 0, 0), 'svj': (1088, 0, 0, 0, 0), 'f40': (1081, 3, 5, 5, 4),
    'rx7fd': (1192, 0, 0, 0, 0),
    'a6l': (1440, 6, 13, 11, 8), 'a7': (1378, 8, 17, 15, 14),
    'model3': (1392, 8, 13, 23, 9), 'su7': (1384, 11, 19, 16, 15),
    'g6': (1569, 9, 15, 18, 11), 'mega': (1749, 5, 8, 17, 5),
    'p7': (1370, 8, 10, 9, 8), 'avatr12': (1394, 10, 24, 13, 17),
    'm4': (1324, 6, 14, 9, 13), 'amggt': (1238, 8, 16, 9, 18),
    'p911': (1261, 5, 11, 14, 14), 'gtr': (1341, 4, 13, 9, 12),
    'f458': (1194, 8, 10, 12, 8), 'aventador': (1119, 10, 11, 8, 12),
    'p1': (1157, 8, 14, 13, 17), 'veyron': (1183, 6, 12, 8, 12),
    'chisel': (1247, 10, 20, 15, 18), 'quartz': (1447, 5, 11, 17, 8),
    'anvil': (1437, 5, 15, 10, 9), 'laurel': (1168, 4, 12, 12, 17),
    'clipper': (1133, 6, 15, 17, 14), 'spire': (1371, 9, 16, 12, 11),
    'mammoth': (2313, 3, 5, 0, 4), 'kite': (1190, 0, 12, 8, 6),
    'su7ultra': (1409, 11, 22, 16, 17), 'amggt3': (1197, 9, 21, 11, 12),
    'gt3rs': (1261, 5, 14, 14, 16), 'gt3r': (1261, 6, 17, 13, 16),
    'ae86': (1286, 0, 0, 0, 0), 'm4clubsport': (1324, 6, 15, 9, 14),
    'huracan': (1150, 9, 19, 12, 12), 'f296': (1167, 7, 21, 14, 18),
    'r35zero': (1341, 4, 13, 9, 12), 'z4gt3': (1192, 9, 18, 11, 19),
    'senna': (1178, 7, 26, 12, 16), 'a3sport': (1397, 5, 12, 15, 9),
    'mustanggt3': (1309, 6, 16, 8, 17), 'r8lms': (1211, 6, 9, 10, 8),
    'm4gt3': (1282, 12, 18, 10, 14), 'hevo2': (1136, 10, 22, 13, 12),
    'm4gaha': (1282, 10, 18, 13, 14),
    'nismogt3': (1332, 5, 17, 9, 15), 'bugattivgt': (1149, 9, 24, 14, 18),
    'tomahawkx': (1000, 7, 31, 18, 16), 'tomahawkr': (1025, 5, 24, 14, 11),
    'valkyrie': (1055, 9, 34, 17, 14), 'fvision75': (1087, 11, 23, 10, 13),
    'jaguarsv': (1058, 8, 18, 16, 12), 'corvettecx': (1054, 10, 26, 14, 19),
    'missionx': (1180, 8, 24, 11, 17), 'mclarenvgt': (1039, 5, 33, 14, 17),
    'fvision': (1050, 8, 30, 17, 15), 'corvettecxr': (1064, 11, 28, 16, 20),
    'z06gt3': (1175, 9, 23, 15, 14), 'rcfgt3': (1256, 7, 16, 10, 14),
    'bentleygt3': (1286, 6, 15, 11, 16),
    'm720gt3': (1174, 9, 26, 13, 16), 'vantagegt3': (1233, 7, 21, 14, 19),
    'brz': (1295, 3, 11, 11, 10), 'grsupra': (1278, 5, 20, 10, 19),
    'supragt500': (1135, 7, 23, 13, 19),
    'g63': (1857, 3, 4, 4, 2), 'defender': (1862, 5, 7, 8, 4),
    'landcruiser': (1784, 7, 10, 12, 7), 'wrangler': (1818, 2, 4, 5, 2),
    'wrangler318': (2320, 1, 2, 3, 1),
    'broncor': (2160, 0, 0, 0, 0),
    'bronco': (1824, 4, 5, 7, 3), 'jimny': (1658, 3, 5, 6, 2),
    'oryx': (1494, 7, 12, 16, 16), 'aero': (1729, 10, 18, 16, 14),
    # Keep the pickup bed rails level across the rear arches.
    'ridge': (1927, 6, 9, 9, 0), 'atlas': (1885, 3, 5, 4, 2),
    'strata': (1692, 7, 14, 12, 10), 'bison': (1909, 8, 12, 15, 11),
    'ibex': (1875, 3, 5, 4, 3), 'titan': (3081, 6, 11, 12, 8),
    # Open cages. Pinch at the upper rails, preserving the damper pickups.
    'lynx': (1854, 5, 5, 9, 3), 'fennec': (1961, 6, 7, 12, 6),
    'mantis': (2020, 4, 4, 6, 2), 'viper': (1786, 8, 7, 11, 5),
    'scorpion': (1920, 5, 3, 6, 2), 'raptor': (1976, 7, 4, 7, 3),
    'gecko': (1736, 4, 3, 5, 2), 'behemoth': (2172, 4, 0, 8, 0),
    'cobra': (1948, 6, 4, 6, 2), 'wildcat': (2000, 5, 6, 11, 4),
}


# Target span across open mirrors (mm), lateral root of the pod (m).
# Only cars where the mirrors are the widest fittings qualify.
MIRRORS = {
    'model3': (2089, .911), 'a6l': (2110, .929), 'a7': (2118, .935),
    'g6': (2175, .937), 'su7': (2110, .943), 'g63': (2187, .941),
    'a3sport': (1984, .895), 'brz': (2017, .885), 'grsupra': (2026, .913),
    'p911': (2024, .910), 'aventador': (2265, 1.004),
    'p1': (2144, .957), 'senna': (2153, .954),
}


def ramp(x):
    t = np.clip(x, 0, 1)
    return t*t*(3-2*t)


def displacement(x, y, z, section, spec, mirror):
    top, taper, recess, drop, crown = section
    top *= .001
    lift = spec.get('lift', 0)
    h = (y-lift)/(top-lift)
    longitudinal = z/spec['halfBase']
    lateral = x/(spec.get('bodyWidth', 2*spec['halfTrack'])/2)
    # End the taper before the wing supports. Keep the top centre fixed and
    # ease into a narrower quarter window than the base of the windscreen.
    cab = 1-ramp((abs(longitudinal-.10)-.56)/.59)
    # Leave mirror tips and their measured overall span intact.
    roof = ramp((h-.645)/.38)*cab*(1-ramp((abs(lateral)-.82)/.17))
    side = ramp((abs(lateral)-.54)/.38)
    door = (1-ramp((abs(longitudinal)-.18)/.48))*side
    scallop = np.exp(-((h-.31-.052*longitudinal)/.131)**2)
    # Blend the sculpted door back into the rigid oval tip. The bore must
    # remain planar and registered to the flame origin on either flank.
    outlet = spec.get('sideExhaust')
    # The off-road G63 instead stores an array of axle-relative pipes.
    blend = 1
    if outlet and 'exhaustY' in spec:
        distance = np.hypot((y-spec['exhaustY'])/.084, (z-outlet['z'])/.105)
        blend = ramp((distance-1)/1.2)
        if outlet.get('rightOnly'):
            blend = np.where(x>0, blend, 1)
    dx = -x*(taper*.01*roof + .001*recess*door*scallop*blend)
    if mirror is not None:
        # Fit the cap, glass and repeater together. The broad ramp at the
        # root keeps the mount fixed and leaves the lower wheel lips alone.
        tip, height, station, anchor, half_span = mirror
        region = (1-ramp((abs(z-station)-.125)/.11))*(1-ramp((abs(y-height)-.108)/.103))
        amount = np.maximum(0, (abs(x)-anchor)/(tip-anchor))
        dx -= np.sign(x)*(tip-half_span)*region*amount
    # Roll the bonnet between the front wheel crowns, leaving the lower
    # radiator, splitter and outer light clusters at their original datums.
    # Retain the surveyed centre spine. Form shallow valleys on its sides.
    hood = np.exp(-((longitudinal+1.15)/.38)**2)*ramp(abs(lateral)/.29)*(1-ramp((abs(lateral)-.35)/.48))
    haunch = np.exp(-((longitudinal-.94)/.36)**2)*side
    dy = .001*(crown*haunch-drop*hood)*ramp((h-.32)/.275)*(1-ramp((h-.69)/.19))
    return dx, dy*blend


def finish_body(doc, binary, key, spec):
    node = next(n for n in doc['nodes'] if n['name'] == key+'_body')
    if node.get('extras', {}).get('bodySections'):
        raise ValueError('Apply only to the original export')
    node.setdefault('extras', {})['bodySections'] = 1
    seen = set()

    def stream(index, dtype):
        a = doc['accessors'][index]
        view = doc['bufferViews'][a['bufferView']]
        start = view.get('byteOffset', 0)+a.get('byteOffset', 0)
        return np.ndarray((a['count'], 3), dtype, binary, start,
                          (view.get('byteStride', dtype.itemsize*3), dtype.itemsize))

    mirror = None
    parts = doc['meshes'][node['mesh']]['primitives']
    if key in MIRRORS:
        span, root = MIRRORS[key]
        points = [stream(part['attributes']['POSITION'], np.dtype('<f4')) for part in parts]
        widest = max(points, key=lambda p: p[:, 0].max())
        x, y, z = widest[widest[:, 0].argmax()].astype(float)
        assert x > root and span/2000 > root
        mirror = x, y+node['translation'][1], z, root, span/2000

    for part in parts:
        attrs = part['attributes']
        if attrs['POSITION'] in seen:
            continue
        seen.add(attrs['POSITION'])
        p = stream(attrs['POSITION'], np.dtype('<f4'))
        n = stream(attrs['NORMAL'], np.dtype('<i2'))
        xyz = p.astype('f8').T
        xyz[1] += node['translation'][1]

        def delta(q):
            return np.array(displacement(*q, SECTIONS[key], spec, mirror))

        shift = delta(xyz)
        # Cofactors of the local Jacobian preserve split and smooth normals,
        # including across UV islands. Z is unchanged by these sections.
        eps = .0001
        du, dv, dw = [(delta(xyz+t)-delta(xyz-t))/(2*eps) for t in np.eye(3)[:, :, None]*eps]
        a, b = 1+du[0], dv[0]
        c, d = du[1], 1+dv[1]
        det = a*d-b*c
        assert det.min() > .33, key
        nx, ny, nz = n.astype('f8').T
        u, v = nx*d-ny*c, ny*a-nx*b
        normal = np.array([u, v, nz*det-u*dw[0]-v*dw[1]])
        n[:] = np.rint(normal.T*(32767/np.linalg.norm(normal, axis=0))[:, None])
        p[:, :2] += shift.T
        doc['accessors'][attrs['POSITION']].update(min=p.min(axis=0).tolist(), max=p.max(axis=0).tolist())


def finish_surfaces(doc, binary, key, spec):
    # A printed wrap has a dielectric vinyl top layer even on a metal body.
    # Keep the stock satin and safety-car finishes when already less metallic.
    for mat in doc['materials']:
        name = mat['name']
        pbr = mat.get('pbrMetallicRoughness', {})
        # The A7 always wears its factory metallic finish.
        if name == 'Paint_'+key and key != 'a7':
            limit = .19 if spec['color'].lower() == 'ffffff' else .34
            pbr['metallicFactor'] = min(limit, pbr['metallicFactor'])
        elif name in ('Garnet lens', 'Brake', 'Amber', 'Daylight'):
            # Retain brake emission and the emissive strength extension.
            pbr.update(metallicFactor=.045, roughnessFactor=.121 if name == 'Garnet lens' else .16)
        elif name == 'Graphite':
            pbr.update(metallicFactor=.145, roughnessFactor=.426)
        elif name == 'Ground steel':
            pbr.update(metallicFactor=.74, roughnessFactor=.32)

    def read(index, kind, columns):
        a = doc['accessors'][index]
        view = doc['bufferViews'][a['bufferView']]
        assert not view.get('byteStride')
        start = view.get('byteOffset', 0)+a.get('byteOffset', 0)
        return np.frombuffer(binary, kind, a['count']*columns, start).reshape(-1, columns)

    # The wheel is instanced. Process each shared colour stream once and keep
    # the sidewall lettering, brake disc and caliper in their own finishes.
    seen = set()
    for node in doc['nodes']:
        if not node['name'].startswith(key+'_hub'):
            continue
        axle = spec if node['name'].endswith(('0', '1')) else spec.get('rearAxle', spec)
        for part in doc['meshes'][node['mesh']]['primitives']:
            attrs = part['attributes']
            if doc['materials'][part['material']]['name'] != 'Sidewall' or attrs['COLOR_0'] in seen:
                continue
            seen.add(attrs['COLOR_0'])
            color = read(attrs['COLOR_0'], 'u1', 4)
            x, y, z = read(attrs['POSITION'], '<f4', 3).T
            # At the tread surface the rubber is scrubbed lighter. Recessed
            # grooves and the bead next to the metal barrel retain a dark edge.
            radius = np.hypot(y, z)
            tread = ramp(1-(axle['radius']-radius)/.012)
            face = ramp((abs(x)/axle['width']-.34)/.12)
            bead = ramp((radius-radius.min())/.027)
            shade = (.79+.21*bead)*(.86+.14*face+.25*tread)
            color[:, :3] = np.rint(np.clip(color[:, :3]*shade[:, None], 58, 255))
