"""Conform the four imported trim pieces to the existing wrapped bodies."""
import json
from pathlib import Path
import __main__ as b

folder = Path(__file__).parent
sources = json.loads((folder/'touring_sources.json').read_text())
parts = json.loads((folder/'touring_parts.json').read_text())


def credit(key):
    src = sources[key]
    return (f"{src['author']} / {src['original']}\n{src['source']}\n"
            "CC BY 4.0 https://creativecommons.org/licenses/by/4.0/\n"
            "Selected exterior components remeshed and fitted to Dustline bodywork.")


def fit(c,key):
    # The reference mesh uses X across, Y toward the tail and Z up.
    for index,(points,faces) in enumerate(parts[key]):
        def map_point(u,v,h):
            if key=='gt3rs':
                # Rear stays bridge the existing RS main plane and painted shoulder.
                x,z = .626+.032*u,1.743+.314*v
                base = c.deck(z,x/c.width(z,1))[1]-.016
                return x,base+(1.186-base)*h,z
            if key=='p911':
                # Each of the two louvres follows the curved deck, not a flat plane.
                z = 1.888-.075*index+.098*v
                return c.deck(z,(u-.5)*.948,.004+.031*h-.019*v)
            if key=='grsupra':
                # Staggered pairs follow the wrap of the bumper at the outer grille.
                x,y,z = c.bumper(-1,.696+.3*u,.24+.164*index+.172*h,.017+.077*(1-v))
                return x+.024*u,y,max(z,-b.nose+.006)
            if key=='brz':
                return (u-.5)*1.736,c.sill-.023+h*.033,-b.nose+.004+.445*v

        vertices = [map_point(*(a/4095 for a in point)) for point in points]
        b.piece(b.black,vertices,[face[::-1] for face in faces])
        if key in ('gt3rs','grsupra'):
            b.piece(b.black,[(-x,y,z) for x,y,z in vertices],faces)
