"""Shared panel grids and recessed glass for the Blender body builders."""


def lerp(a,b,t):
    return a+(b-a)*t


def glazing(draft):
    meshes = {k: ([],[]) for k in ['paint','trim','glass']}

    def quad(material, corners, flip=False):
        vertices, faces = meshes[material]
        start = len(vertices)
        vertices.extend(reversed(corners) if flip else corners)
        faces.append(tuple(range(start,start+4)))

    def patch(material, sample, us, vs, flip=False):
        for a,b in zip(us,us[1:]):
            for c,d in zip(vs,vs[1:]):
                quad(material,[sample(a,c),sample(b,c),sample(b,d),sample(a,d)],flip)

    # Model actual openings. Four shaped corners roll into a rubber rebate,
    # leaving the whole aperture clear of the painted panel behind it.
    def window(surface, margins, flip=False, cross=None, *, rounded=False):
        left,right,low,high = margins
        us = [0,.5,1] if draft else [0,.11,.5,.89,1]
        if cross:
            us = cross
        vs = [0,.5,1] if draft else [0,.12,.5,.88,1]
        if rounded and not draft:
            us = [0,.11,.36,.56,.71,.82,.92,.975,1]
            vs = [0,.06,.17,.31,.5,.69,.83,.94,1]
        perimeter = ([(u,0) for u in us[:-1]] + [(1,v) for v in vs[:-1]]
                   + [(u,1) for u in reversed(us[1:])] + [(0,v) for v in reversed(vs[1:])])

        def pane(u,v,inset=0):
            # Round the corners of the light opening inside the outer pillars.
            corner = abs(2*u-1)**12 * abs(2*v-1)**12
            dx = (.012 if cross else .025)*corner + inset*(.012 if cross else .018)
            dy = .044*corner + inset*.031
            return surface(lerp(left+dx,1-right-dx,u),lerp(low+dy,1-high-dy,v),.012*inset)

        ring = [surface(u,v,0) for u,v in perimeter]
        for finish,depth in [('paint',0),('trim',1)]:
            inner = [pane(u,v,depth) for u,v in perimeter]
            for i in range(len(ring)):
                quad(finish,[ring[i-1],ring[i],inner[i],inner[i-1]],flip)
            ring = inner
        patch('glass',lambda u,v: pane(u,v,1),us,vs,flip)

    return meshes, patch, window
