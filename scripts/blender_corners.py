"""Fair local paint folds after section fitting, before GLB serialization."""
import numpy as np


# Millimetres in vehicle space (half width, ground height, axle-relative Z).
# Each ellipsoid covers both wings. Limit displacement near lamps and vents.
_R35 = [(795, 660, -1980, 218, 190, 255, 19)]
PATCHES = {
    'p1': [(770, 509, -1990, 245, 228, 280, 35),
           (820, 598, 1815, 230, 437, 284, 92)],
    'veyron': [(840, 630, -1820, 237, 212, 259, 38),
               (757, 829, 1870, 249, 189, 284, 19)],
    'p911': [(778, 599, -1850, 230, 253, 324, 110)],
    'gtr': _R35,
    'r35zero': _R35,
    'm4': [(800, 715, -1968, 178, 178, 230, 16)],
    'm4clubsport': [(862, 753, -1885, 185, 169, 192, 18)],
    'g6': [(813, 845, -1962, 179, 169, 211, 21)],
    'p7': [(841, 665, -2052, 185, 170, 228, 24)],
    'su7ultra': [(830, 659, -2160, 149, 140, 181, 10)],
    'clipper': [(815, 391, -2068, 146, 146, 158, 9)],
    'huracan': [(841, 519, -1931, 193, 161, 216, 21)],
    'gt3rs': [(778, 491, -1887, 187, 173, 224, 20)],
    'gt3r': [(874, 500, -1906, 186, 166, 212, 16)],
    'aventador': [(915, 574, 2042, 145, 169, 160, 10)],
    'p918': [(560, 436, 2088, 165, 134, 172, 15)],
    'rx7fd': [(730, 599, 1959, 154, 126, 148, 10)],
    'wrxsti': [(718, 680, 1975, 146, 119, 155, 6)],
}


# Additional bonnet-to-wing and quarter-to-tail welds. Run after the lamp
# seat pass so the latter's support offsets are never applied a second time.
JOINS = {
    'a3sport': [(781, 737, -1966, 162, 144, 185, 15)],
    'amggt': [(886, 714, -1798, 184, 165, 210, 38)],
    'avatr12': [(839, 748, -2091, 184, 165, 210, 38)],
    'b6gt3': [(900, 687, -2097, 136, 124, 157, 10)],
    'bentleygt3': [(924, 731, -2042, 136, 124, 157, 10)],
    'brz': [(772, 647, -1845, 162, 144, 185, 12)],
    'bugattivgt': [(905, 639, -2105, 184, 165, 210, 38)],
    'c7gt3r': [(909, 575, -1949, 216, 190, 241, 48)],
    'chisel': [(856, 545, -2050, 162, 144, 185, 12)],
    'corvettecx': [(910, 530, -2122, 216, 190, 241, 48)],
    'corvettecxr': [(923, 535, -2227, 216, 190, 241, 48)],
    'exigegt3': [(804, 477, -1657, 216, 190, 241, 48)],
    'f296': [(914, 578, -2011, 216, 190, 241, 48)],
    'f458': [(780, 850, 1903, 224, 230, 222, 48)],
    'f488gt3': [(915, 567, -1952, 216, 190, 241, 48)],
    'fvision': [(924, 524, -2047, 216, 190, 241, 48)],
    'fvision75': [(912, 536, -2119, 216, 190, 241, 48)],
    'g55gt3': [(882, 614, -1901, 216, 190, 241, 48)],
    'grgt3': [(917, 662, -2140, 136, 124, 157, 10)],
    'grsupra': [(801, 603, -1850, 162, 144, 185, 13)],
    'gtr': [(803, 771, 2178, 224, 230, 222, 48)],
    'hevo2': [(913, 543, -2049, 181, 160, 202, 17)],
    'jaguarsv': [(953, 641, -2440, 181, 160, 202, 17)],
    'jesko': [(880, 488, -2103, 216, 190, 241, 48)],
    'jeskoabsolut': [(884, 487, -2097, 216, 190, 241, 48)],
    'kz1r': [(865, 610, -1886, 216, 190, 241, 48)],
    'm4clubsport': [(987, 850, 1855, 160, 149, 180, 10)],
    'm720gt3': [(915, 598, -2057, 216, 190, 241, 48)],
    'mcgt3': [(901, 631, -2056, 216, 190, 241, 48)],
    'mclarenvgt': [(897, 551, -2197, 216, 190, 241, 48)],
    'mega': [(835, 747, -2239, 184, 165, 210, 38)],
    'missionx': [(859, 558, -2008, 216, 190, 241, 48)],
    'model3': [(778, 696, -1918, 184, 165, 210, 38)],
    'nismogt3': [(942, 692, -1948, 180, 176, 196, 22), (859, 753, 2202, 224, 230, 222, 48)],
    'nsxgt3': [(911, 593, -1989, 184, 165, 210, 38)],
    'quartz': [(733, 662, -1760, 162, 144, 185, 14)],
    'r35zero': [(803, 771, 2178, 224, 230, 222, 48)],
    'r8lms': [(922, 614, -2039, 136, 124, 157, 10)],
    'rcfgt3': [(908, 739, -2108, 136, 124, 157, 10)],
    'rs01': [(915, 614, -2106, 136, 124, 157, 10)],
    'scg003c': [(894, 602, -1954, 216, 190, 241, 48)],
    'senna': [(839, 535, -2036, 216, 190, 241, 48)],
    'slsgt3': [(911, 688, -2053, 136, 124, 157, 10)],
    'supragt500': [(785, 581, -1979, 184, 144, 186, 37)],
    'temerario': [(916, 532, -2080, 162, 144, 185, 14)],
    'tlxgt': [(915, 725, -2133, 136, 124, 157, 10)],
    'tomahawkr': [(939, 457, -2298, 216, 190, 241, 48)],
    'tomahawkx': [(956, 473, -2274, 216, 190, 241, 48)],
    'valkyrie': [(845, 548, -1963, 216, 190, 241, 48)],
    'vantagegt3': [(905, 680, -1919, 216, 190, 241, 48)],
    'venturigt3': [(858, 558, -1880, 216, 190, 241, 48)],
    'veyron': [(739, 837, 1904, 224, 230, 222, 48)],
    'vipergt3r': [(905, 629, -1907, 216, 190, 241, 48)],
    'xkrgt3': [(894, 655, -1978, 216, 190, 241, 48)],
    'z06gt3': [(915, 602, -2070, 216, 190, 241, 48)],
    'z4gt3': [(897, 642, -1828, 184, 165, 210, 38)],
}


# The Exige has two closely spaced folds on opposite sides of the same
# joint. Rebuild the neighbours and the profile constraints between passes.
REFINEMENTS = {
    'exigegt3': [(826, 502, -1670, 191, 174, 200, 49),
                 (826, 502, -1670, 184, 184, 197, 34)],
    'valkyrie': [(855, 556, -1961, 180, 165, 187, 40)],
    'veyron': [(744, 830, 1915, 245, 173, 236, 34)],
}


# Local finish after the broader shoulder passes. Each row contains
# (centre xyz, radii xyz, travel limit) in mm, smoothing iterations and
# outward, upward and longitudinal support (mm) before limiting travel.
# Centres and lateral offsets are mirrored about the car centreline.
FINISH = {
    'm4clubsport': [((1008, 874, 1854, 136, 132, 160, 13), 66, (3, 0, 0))],
    'veyron': [((813, 838, 1833, 94, 86, 100, 4), 8, (1, 1, -1.5))],
    'kz1r': [((815, 622, -1930, 169, 151, 189, 24), 105, (9, 9, -8))],
    'mclarenvgt': [((910, 562, -2194, 169, 151, 189, 24), 105, (9, 9, -8))],
    'scg003c': [((878, 622, -1981, 208, 196, 234, 24), 81, (4, 4, -3))],
    'tomahawkx': [((927, 481, -2315, 169, 151, 189, 24), 105, (9, 9, -8))],
    'xkrgt3': [((885, 664, -1998, 147, 136, 163, 18), 78, (4, 4, -4))],
    'nismogt3': [((965, 684, -1913, 237, 220, 249, 26), 171, (15, 15, -12)),
                 ((925, 770, 2144, 124, 119, 132, 6), 35, (3, 1, 2))],
    'm720gt3': [((908, 617, -2067, 169, 151, 189, 24), 105, (9, 9, -8))],
    'mega': [((795, 752, -2298, 202, 208, 254, 23), 127, (7, 7, -5))],
    'tomahawkr': [((919, 481, -2322, 169, 151, 189, 24), 105, (9, 9, -8))],
    'f488gt3': [((920, 589, -1961, 169, 151, 189, 24), 105, (9, 9, -8))],
    'corvettecx': [((935, 563, -2108, 143, 130, 164, 16), 78, (6, 6, -5))],
    'supragt500': [((848, 598, -1931, 169, 151, 189, 24), 105, (1, 2, 1))],
    'missionx': [((878, 588, -2002, 143, 130, 164, 16), 78, (6, 6, -5))],
    'z4gt3': [((899, 657, -1835, 124, 117, 141, 12), 58, (3, 3, -2))],
    'brz': [((718, 578, -1822, 143, 130, 164, 16), 78, (1, 2, 1))],
    'c7gt3r': [((862, 583, -2004, 143, 130, 164, 16), 78, (6, 6, -5))],
    'avatr12': [((824, 758, -2115, 124, 117, 141, 12), 58, (3, 3, -2))],
    # Carry the shoulder up to the deck on both shared 458 profiles.
    'f458': [((777, 872, 1925, 190, 175, 204, 22), 36, (21, 0, 26)),
             ((748, 902, 1817, 128, 117, 121, 8), 18, (1, 5, 1))],
    'vantagegt3': [((852, 687, -1976, 143, 130, 164, 16), 78, (6, 6, -5))],
    'fvision75': [((950, 572, -2094, 143, 130, 164, 16), 78, (6, 6, -5))],
    'fvision': [((935, 541, -2060, 185, 194, 219, 18), 99, (4, 4, -3))],
    'mcgt3': [((934, 659, -2040, 123, 109, 135, 11), 55, (4, 4, -3))],
    'corvettecxr': [((965, 571, -2185, 123, 109, 135, 11), 55, (4, 4, -3))],
    'vipergt3r': [((890, 645, -1929, 123, 109, 135, 11), 55, (4, 4, -3))],
    'a3sport': [((829, 751, -1916, 123, 109, 135, 11), 55, (4, 4, -3))],
    'g55gt3': [((876, 620, -1916, 123, 109, 135, 11), 55, (4, 4, -3))],
    'model3': [((810, 702, -1923, 144, 156, 161, 15), 82, (1, 1, 0))],
    'jesko': [((926, 515, -2058, 123, 109, 135, 11), 55, (4, 4, -3))],
    'senna': [((879, 576, -2003, 123, 109, 135, 11), 55, (4, 4, -3))],
    'quartz': [((695, 683, -1771, 123, 109, 135, 11), 55, (4, 4, -3))],
    'jeskoabsolut': [((930, 516, -2053, 123, 109, 135, 11), 55, (4, 4, -3))],
    'chisel': [((823, 454, -2013, 123, 109, 135, 11), 55, (4, 4, -3))],
    'hevo2': [((919, 558, -2038, 123, 109, 135, 11), 55, (4, 4, -3))],
    'gtr': [((860, 733, 2136, 103, 90, 104, 4), 13, (2, 0, 1))],
    'r35zero': [((860, 733, 2136, 103, 90, 104, 4), 13, (2, 0, 1))],
    'nsxgt3': [((940, 634, -1954, 123, 109, 135, 11), 55, (4, 4, -3))],
    'f296': [((924, 602, -2014, 151, 142, 167, 11), 42, (2, 2, -1))],
    'temerario': [((921, 536, -2075, 104, 99, 125, 6), 32, (2, 2, -2))],
    'grsupra': [((755, 565, -1874, 104, 99, 125, 6), 32, (2, 2, -2))],
    'valkyrie': [((871, 568, -1977, 129, 110, 156, 9), 39, (3, 3, -2))],
    'bugattivgt': [((954, 665, -2055, 104, 99, 125, 6), 32, (2, 2, -2))],
    'jaguarsv': [((981, 648, -2405, 104, 99, 125, 6), 32, (2, 2, -2))],
    'amggt': [((879, 696, -1833, 124, 109, 128, 7), 45, (1, 1, -1))],
    'z06gt3': [((908, 610, -2088, 81, 75, 89, 3), 14, (1, 1, -1))],
    'r8lms': [((852, 645, -2071, 81, 75, 89, 3), 14, (1, 1, -1))],
    'exigegt3': [((831, 510, -1685, 106, 109, 121, 5), 21, (2, 2, -1))],
    'slsgt3': [((830, 710, -2090, 81, 75, 89, 3), 14, (1, 1, -1))],
    'tlxgt': [((838, 750, -2157, 81, 75, 89, 3), 14, (1, 1, -1))],
    'rs01': [((835, 648, -2133, 166, 152, 172, 3), 12, (1, 1, -1))],
    'grgt3': [((836, 691, -2166, 113, 98, 123, 3), 6, (1, 1, -1))],
    'bentleygt3': [((851, 752, -2074, 81, 75, 89, 3), 14, (1, 1, -1))],
    'b6gt3': [((835, 717, -2118, 100, 98, 110, 3), 11, (0, 0, 0))],
    'rcfgt3': [((836, 772, -2127, 144, 130, 152, 3), 8, (1, 1, -1))],
}


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-12)


def crosses(p, tri):
    a, b, c = p[tri.T]
    return np.cross(b-a, c-a)


def _support_joins(shift, patches, mirrored, side, weight):
    """Lift the bonnet into the wing and support the turn of the tail."""
    _, y, z = mirrored.T
    # Fill the valleys along the bisector of the side and end panels.
    for x0, y0, z0, _, ry, _, cap in patches:
        end = np.sign(z0)
        along = (mirrored[:, 0]-x0-end*(z-z0))*.7071
        support = weight*np.exp(-(along/69)**2-((y-y0)/ry)**2)
        support *= (z*end > 0)*cap
        if end < 0:
            shift[:, 1] += support*.26
            support *= .13
        else:
            support *= .83
        shift[:, 0] += side*support
        shift[:, 2] += end*support


def _pin_profile(shift, original, tri, edges, counts, weight, i, j, separation):
    """Keep the outer profile fixed in Y and Z while fairing in X."""
    _, y, z = original.T
    dx = crosses(original, tri)[:, 0]
    rim = np.zeros(len(original), bool)
    rim[tri[dx > 0]] = True
    other = np.zeros_like(rim)
    other[tri[dx < 0]] = True
    fixed = rim & other
    # A local change in facing inside a fold can be hidden by the
    # bonnet or a second skin. Only lock the visible outside contour.
    for k in np.flatnonzero(fixed & (weight > 0) & (z < 0)):
        above = (np.abs(z-z[k]) < 16) & (y > y[k]+46)
        ahead = (np.abs(y-y[k]) < 16) & (z < z[k]-46)
        if above.any() and ahead.any():
            fixed[k] = False
    fixed[edges[counts != 2]] = True
    free = (~fixed).astype(float)
    for _ in range(4):
        np.minimum.at(free, i, free[j]+separation/26)
    shift[:, 1:] *= free[:, None]


def fair_corners(doc, binary, key):
    if key in PATCHES:
        _fair(doc, binary, key, PATCHES[key], 'lamp')
    fair_joins(doc, binary, key)


def fair_joins(doc, binary, key):
    """Apply only the seam pass to an asset with finished lamp seats."""
    if key in JOINS:
        _fair(doc, binary, key, JOINS[key], 'join')
    refine_shoulders(doc, binary, key)
    polish_joins(doc, binary, key)


def polish_joins(doc, binary, key):
    """Apply the local finish once to a body with its shoulders already shaped."""
    for patch, steps, support in FINISH.get(key, ()):
        _fair(doc, binary, key, [patch], 'finish', steps, support)


def refine_shoulders(doc, binary, key):
    for patch in REFINEMENTS.get(key, ()):
        _fair(doc, binary, key, [patch], 'shoulder')


def _sweep_foil(shift, mirrored, side, labels, normal, inv):
    # The retractable Veyron foil is a separate closed part. Follow its
    # leading edge across the deck and ease the aft corners inwards in X.
    # The fore/aft limits and the section height stay fixed.
    x, y, z = mirrored.T
    tip = (abs(x-735) < 1) & (abs(y-861) < 2) & (abs(z-2079) < 2)
    surface = np.unique(labels[tip])
    if len(surface) != 1:
        raise ValueError('Missing Veyron foil tip')
    wing = labels == surface[0]
    if np.any(wing & ((y < 800) | (z < 1800))):
        raise ValueError('Foil must be separate from the quarter panels')
    span = np.clip((x-240)/495, 0, 1)
    sweep = np.clip((z-1888)/191, 0, 1)
    shift[wing, 0] = -side[wing]*span[wing]**1.6*sweep[wing]*69

    # Inverse transpose of the lateral taper, keeping the sharp cap splits.
    active = wing[inv] & (sweep[inv] > 0)
    k = inv[active]
    n = normal[active].astype(float)/32767
    n[:, 0] /= 1-(69*1.6/495)*span[k]**.6*sweep[k]
    n[:, 2] += (69/191)*side[k]*span[k]**1.6*n[:, 0]
    normal[active] = np.rint(unit(n)*32767)


def _fair(doc, binary, key, patches, stage, steps=48, support=None):
    join = stage != 'lamp'
    body = next(n for n in doc['nodes'] if n['name'] == key+'_body')
    parts = doc['meshes'][body['mesh']]['primitives']
    part = next(p for p in parts if doc['materials'][p['material']]['name'] == 'Paint_'+key)
    attrs = part['attributes']

    def stream(index, columns):
        a = doc['accessors'][index]
        view = doc['bufferViews'][a['bufferView']]
        dtype = np.dtype({5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']])
        start = view.get('byteOffset', 0)+a.get('byteOffset', 0)
        return np.ndarray((a['count'], columns), dtype, binary, start,
                          (view.get('byteStride', columns*dtype.itemsize), dtype.itemsize))

    pos = stream(attrs['POSITION'], 3)
    normal = stream(attrs['NORMAL'], 3)
    assert normal.dtype == np.dtype('<i2')
    # Weld UV and shading splits for the solve only.
    raw, inv = np.unique(pos, axis=0, return_inverse=True)
    inv = inv.ravel()
    tri = inv[stream(part['indices'], 1)].reshape(-1, 3)
    original = (raw.astype(float)+body['translation'])*1000
    mirrored = original.copy()
    mirrored[:, 0] = np.abs(mirrored[:, 0])
    weight = np.zeros(len(raw))
    limit = np.ones(len(raw))
    for *brush, cap in patches:
        dist = np.linalg.norm((mirrored - brush[:3])/brush[3:], axis=1)
        t = np.clip((1-dist)/.65, 0, 1)
        weight = np.maximum(weight, t*t*(3-2*t))
        limit[t > 0] = cap

    edges = np.concatenate([tri[:, [i, (i+1)%3]] for i in range(3)])
    edges, counts = np.unique(np.sort(edges, axis=1), axis=0, return_counts=True)
    # Fix open perimeters where paint meets lenses, intakes or another panel.
    weight[edges[counts != 2]] = 0
    # Exclude disconnected painted bezels, trim and small aero pieces.
    labels = np.arange(len(raw))
    while True:
        prev = labels.copy()
        np.minimum.at(labels, edges[:, 0], prev[edges[:, 1]])
        np.minimum.at(labels, edges[:, 1], prev[edges[:, 0]])
        labels = labels[labels]
        if np.array_equal(labels, prev):
            break
    # The imported Subaru has separate low-poly bumper panels.
    min_size = 50 if key == 'wrxsti' else 400
    weight[np.bincount(labels)[labels] < min_size] = 0
    i, j = np.vstack((edges, edges[:, ::-1])).T
    active = weight[i] > 0
    i, j = i[active], j[active]
    idx = np.flatnonzero(weight)
    if not len(idx):
        raise ValueError('Missing corner patch on '+key)
    separation = np.maximum(1, np.linalg.norm(original[j]-original[i], axis=1))
    w = 1/separation
    w /= np.bincount(i, w)[i]

    def average(p):
        return np.stack([np.bincount(i, w*x[j], minlength=len(p))[idx] for x in p.T], axis=1)

    # Mirrored quads may be split along opposite diagonals. Average only
    # matched pairs, leaving asymmetric panels and pinned boundaries alone.
    _, pair, count = np.unique(mirrored[idx].round(2), axis=0, return_inverse=True, return_counts=True)
    order = idx[np.argsort(pair.ravel())]
    first = np.cumsum(count)-count
    left, right = order[first[count == 2]], order[first[count == 2]+1]
    match = original[left, 0]*original[right, 0] < 0
    left, right = left[match], right[match]
    mirror = np.array([-1, 1, 1])

    def balance(v):
        v[left] = .5*(v[left]+v[right]*mirror)
        v[right] = v[left]*mirror

    p = original.copy()
    _, y, z = mirrored.T
    side = np.sign(original[:, 0])
    if not join and key == 'p1':
        # The shoulder doubles back just before the tail light surround.
        p[:, 0] += side*weight*59*np.exp(-((z-1818)/60)**2)
    if not join and key == 'veyron':
        p[:, 1] += 12*weight*np.exp(-((z-1885)/82)**2)
    if not join and key == 'p911':
        # Continue the wing forward under the projecting Carrera lamp rim.
        lift = weight*82*np.exp(-((y-624)/130)**2 - ((z+1910)/174)**2)
        p[:, 0] += side*lift
        p[:, 2] -= lift
    if not join and key == 'p918':
        # Support the thin painted lip below the open rear duct.
        p[:, 2] += weight*16
    # Inverse edge lengths avoid pulling dense edge loops into sparse panels.
    if stage == 'shoulder':
        steps = 205 if key == 'exigegt3' else 135
    for _ in range(steps):
        p[idx] += .55*weight[idx, None]*(average(p)-p[idx])
        balance(p)
    # Bound travel near the optics without a hard step at the limit.
    shift = p-original
    # Keep the side profile fixed at the deck and bumper edges.
    if not join and key == 'p1':
        shift[:, 1:] *= np.clip((810-y)/75, 0, 1)[:, None]
        shift[z > 0, 1:] = 0
    if support is not None:
        outward, rise, reach = support
        shift[:, 0] += side*weight*outward
        shift[:, 1] += weight*rise
        shift[:, 2] += weight*reach
    elif stage == 'shoulder' and key == 'veyron':
        # Carry the shoulder towards the foil without raising the deck
        # through it or changing the round lamp seats below.
        x = mirrored[:, 0]
        shift *= .18
        shift[:, 1] += 14*weight*np.exp(
            -((x-661)/98)**2 - ((y-840)/75)**2 - ((z-1897)/78)**2)
        shift[:, 0] += 10*side*weight*np.exp(
            -((x-797)/93)**2 - ((y-826)/66)**2 - ((z-1839)/61)**2)
    elif stage == 'shoulder':
        # Compensate for shrinkage at the convex turn under the headlight.
        shift[:, 0] += side*weight*11
        shift[:, 1] += weight*11
        shift[:, 2] -= weight*9
    elif join:
        _support_joins(shift, patches, mirrored, side, weight)
    shift /= np.sqrt(1+(np.linalg.norm(shift, axis=1)/limit)**2)[:, None]
    if join:
        _pin_profile(shift, original, tri, edges, counts, weight, i, j, separation)
    balance(shift)
    # Include fixed neighbours when computing normals at the boundary.
    ring = weight > 0
    ring[j] = True
    tri = tri[ring[tri].any(axis=1)]
    old = crosses(original, tri)
    for _ in range(20):
        new = crosses(original+shift, tri)
        bad = (new*old).sum(axis=1) < .25*(old*old).sum(axis=1)
        if not bad.any():
            break
        # Fade the correction over neighbouring rings to avoid a new crease.
        fade = np.ones(len(raw))
        fade[tri[bad]] = .5
        for _ in range(3):
            np.minimum.at(fade, i, .2+.8*fade[j])
        fade[left] = fade[right] = np.minimum(fade[left], fade[right])
        shift *= fade[:, None]
    else:
        raise ValueError('Folded paint on '+key)
    if stage == 'shoulder' and key == 'veyron':
        _sweep_foil(shift, mirrored, side, labels, normal, inv)
    pos[:] += shift[inv]*.001
    doc['accessors'][attrs['POSITION']].update(min=pos.min(axis=0).tolist(), max=pos.max(axis=0).tolist())

    # Angle-weighted normals are independent of the diagonal of a panel quad.
    p = original+shift
    face = unit(crosses(p, tri))
    smooth = np.zeros_like(p)
    for a, b, c in [np.roll(tri, k, axis=1).T for k in range(3)]:
        u, v = p[b]-p[a], p[c]-p[a]
        angle = np.arctan2(np.linalg.norm(np.cross(u, v), axis=1), (u*v).sum(axis=1))
        np.add.at(smooth, a, face*angle[:, None])
    smooth = unit(smooth)
    for _ in range(36 if join else 16):
        smooth[idx] = unit(smooth[idx]+average(smooth))
    balance(smooth)
    mask = weight[inv] > 0
    old = normal[mask].astype(float)/32767
    target = smooth[inv[mask]]
    blend = np.minimum(1, 1.45*weight[inv[mask]])[:, None]
    blend[(old*target).sum(axis=1) < .3] = 0
    normal[mask] = np.rint(unit(old+blend*(target-old))*32767)
