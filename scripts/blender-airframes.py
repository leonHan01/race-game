"""Bake the flight catalogue's closed shells, recessed ducts and stabiliser roots."""
import json
import sys
from math import cos, sin, pi
from pathlib import Path
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender_inserts import bake, parts

source, destination = map(Path, sys.argv[sys.argv.index('--') + 1:])
bpy.ops.wm.read_factory_settings(use_empty=True)


def loft(name, rings, *, smooth=True, crease=.78, accent=(), capped=True):
    n = len(rings[0])
    vertices = [p for ring in rings for p in ring]
    faces, accents = [], []
    for row in range(len(rings) - 1):
        for i in range(n):
            a, b = row * n + i, row * n + (i + 1) % n
            if row in accent:
                accents.append(len(faces))
            faces.append((a, b, b + n, a + n))
    # The two ends of the main shell already converge at the centreline.
    if capped:
        faces.extend([tuple(range(n)), tuple(range(len(vertices) - n, len(vertices)))])
        if 0 in accent:
            accents.append(len(faces) - 2)
    bake(name, vertices, faces, smooth=smooth, crease=crease, accent_faces=accents)


def intake(frame):
    # The first section is the front lip. Roll inwards and back towards a dark throat.
    cx, cy, cz, _ = frame['inlet']
    outer = frame['duct']
    def inset(scale, depth):
        return [(cx + (x - cx)*scale, cy + (y - cy)*scale, cz + (z - cz)*scale + depth)
                for x, y, z in outer[0]]
    rings = [inset(.68, .34), inset(.83, .105), inset(.87, .022), inset(.94, -.004), *outer]
    loft('duct-' + frame['id'], rings, crease=.69, accent=(0, 1))


def fin_fillet(frame):
    # Flared foot underneath the thin blade. Its long front ramp blends into the spine.
    (front, _), _, _, (rear, _) = frame['fin']
    roots = []
    for t, width, base, height in [(-.19,.018,-.09,.004), (.03,.15,-.15,.104),
                                    (.32,.137,-.14,.143), (.78,.09,-.085,.086), (.97,.016,-.046,.01)]:
        roots.append([(width*cos(i*pi/5), base + (height-base)*(.5+.5*sin(i*pi/5)),
                       front + (rear-front)*t) for i in range(10)])
    loft('root-' + frame['id'], roots, crease=1.04)


# Local cockpit coordinates are fractions of canopy radii. Split visor faces
# without a second overlapping helmet shell. The pilot faces negative Z.
helmet, faces, visor = [], [], []
for j, (height, radius) in enumerate([(.27,.15),(.42,.285),(.61,.313),(.72,.264),(.79,.13)]):
    for i in range(10):
        a = 2*pi*i/10
        helmet.append((radius*sin(a), height, -radius*cos(a)))
        if j:
            k, n = j*10+i, j*10+(i+1)%10
            if j == 2 and i in (8,9,0,1):
                visor.append(len(faces))
            faces.append((k-10,n-10,n,k))
faces.extend([tuple(range(10)),tuple(range(40,50))])
bake('helmet', helmet, faces, smooth=True, accent_faces=visor)

# Tapered high back and shoulder bolster, leaning aft.
seat = []
for height, width, z in [(.08,.62,.15),(.34,.54,.25),(.49,.32,.36),(.71,.29,.43)]:
    seat.append([(x, height, z+d) for x, d in [(-width,-.12),(width,-.12),
                 (width,.07),(.75*width,.16),(-.75*width,.16),(-width,.07)]])
loft('seat', seat, smooth=False)
# Instrument hood visible through the windscreen.
loft('coaming', [[(w*cos(i*pi/6), .13+h*sin(i*pi/6), z) for i in range(12)]
      for z,w,h in [(-1.36,.23,.1),(-.95,.58,.26),(-.68,.59,.24)]], crease=.76)


# Two shallow steps and a dark return inside the chamfered rectangular exhausts.
# The outer corners stay within the existing tail contact envelope.
def collar(w, h, z, cut):
    return [(x, y, z) for x, y in [(-w+cut,-h),(w-cut,-h),(w,-h+cut),(w,h-cut),
                                   (w-cut,h),(-w+cut,h),(-w,h-cut),(-w,-h+cut)]]


catalog = json.loads(source.read_text())
loft('flat-nozzle', [collar(*profile) for profile in catalog['flatNozzle']], smooth=False, accent=(5,6))
for frame in catalog['frames']:
    # Separate nose finish, with continuous loop normals across the paint break.
    loft('body-' + frame['id'], frame['rings'], capped=False, smooth=not frame['faceted'],
         crease=.86, accent=(0, 1))
    intake(frame)
    if frame['finX']:
        loft('fin-' + frame['id'], frame['blade'], crease=.65)
        fin_fillet(frame)

destination.parent.mkdir(parents=True, exist_ok=True)
destination.write_text(json.dumps(parts, separators=(',', ':')) + '\n')
print('Baked', len(parts), 'aircraft parts,', destination.stat().st_size, 'bytes')
