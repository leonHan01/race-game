"""Fixed rear aero packages. Dimensions are relative to the wheelbase midpoint."""
import __main__ as b
from __main__ import box, tube, slab, rings, black, alloy, nickel, red, steps
from blender_racers import sides, foil


def upright(x, outline, thickness=.027, mat=black):
    slab(mat, [(x-thickness/2,h,z) for h,z in outline],(thickness,0,0),.004)


def tip(s,x,outline,bolts):
    upright(s*x,outline,.016)
    for h,z in bolts:
        tube(nickel,(s*(x+.006),h,z),(s*(x+.011),h,z),.007,7)


def swan_911(c,s,start,height):
    # The forward foot sits just outboard of the hatch, on the painted
    # shoulder. Sweep the neck aft and hook over the leading edge.
    x = s*.642
    foot = start-.218
    def pad(z,dx=0,h=0):
        return c.deck(z,(x+dx)/c.width(z,1),h)
    b.patch(black,[[pad(z,dx,h) for dx,h in
                    ((-.056,-.004),(-.04,.016),(.04,.016),(.056,-.004))]
                   for z in steps(foot-.086,foot+.114,12)])
    base = pad(foot)[1]
    upright(x,[(base-.02,foot-.065),(base-.023,foot+.036),
               (height-.051,start-.062),(height+.026,start-.032),
               (height+.051,start+.118),(height+.084,start+.115),
               (height+.082,start-.034),(height+.067,start-.086),
               (height+.014,start-.122)],.037)
    box(black,(x,height+.041,start+.081),(.08,.052,.112),.006)
    for dz in (-.062,.093):
        tube(alloy,pad(foot+dz,0,.014),pad(foot+dz,0,.021),.009,8)


def rear_wing(c):
    key = c.key
    if key=='m4':
        # Broad single plane, twin slotted risers behind the boot shut line.
        # A shallow arch feeds into the swept endplates. Keep the lower
        # surface seated on the two pylons and taper the trailing edge.
        rings(black,[[(.951*u,1.191-.016*u**4+h+.033*t,1.928+.056*u*u+.342*t)
                      for t,h in [(0,0),(.12,.024),(.4,.031),(1,.006),
                                  (1,-.007),(.35,-.015),(.04,-.01)]]
                     for u in steps(-1,1,14)])
        for s in sides:
            x = s*.433
            box(black,(x,.973,2.049),(.089,.026,.314),.005)
            upright(x,[(.957,2.061),(.962,2.134),(1.218,1.993),(1.208,1.942)])
            upright(x,[(.961,2.149),(.967,2.198),(1.216,2.219),(1.22,2.156)])
            tip(s,.958,[(1.055,1.925),(1.075,1.889),(1.209,2.008),(1.237,2.06),
                        (1.238,2.338),(1.147,2.31),(1.067,2.117)],
                [(1.189,2.067),(1.204,2.238)])
    elif key=='amggt':
        # Two separate blades bridge the curved hatch. Outboard stays brace both.
        foil(black,.835,.941,1.964,.259,.041,.042)
        foil(black,.961,1.119,1.923,.304,.064,.052)
        for s in sides:
            x = s*.57
            box(black,(x,.788,1.992),(.074,.039,.286),.006)
            # Two open stays with an intermediate web at the lower plane.
            upright(x,[(.765,1.866),(.788,1.956),(.951,2.034),
                       (1.135,1.963),(1.129,1.918),(.957,1.98)],.024)
            upright(x,[(.783,2.085),(.787,2.13),(.949,2.183),
                       (1.157,2.111),(1.159,2.062),(.95,2.133)],.024)
            upright(x,[(.92,2.003),(.936,2.165),(.98,2.161),(.966,2.001)],.025)
            tip(s,.959,[(1.057,2.037),(1.14,1.952),(1.171,1.968),(1.231,2.267),
                        (1.215,2.296),(1.084,2.201)],[(1.145,2.047),(1.17,2.194)])
    elif getattr(c,'model',None)=='gt3rs':
        # A taller two-piece blade with the broad, swept RS endplates.
        foil(black,.936,1.157,1.781,.302,.039,.033)
        foil(black,.936,1.229,1.852,.362,.072,.026)
        for s in sides:
            swan_911(c,s,1.807,1.157)
            # Brace the swan neck from the sloping deck behind its foot.
            upright(s*.642,[(.883,1.818),(.88,1.855),(1.174,1.803),(1.19,1.765)],.023)
            tip(s,.936,[(1.125,1.752),(1.238,1.81),(1.286,1.882),
                        (1.309,1.99),(1.322,2.237),(1.316,2.249),
                        (1.266,2.242),(1.176,2.099),(1.148,2.018)],
                [(1.178,1.938),(1.264,2.117)])
            # Narrow roof fins divert the air along both sides of the glass.
            b.patch(black,[[c.screen(z,s*u,h*k) for u,h in
                           ((.774,0),(.79,.022),(.812,.022),(.842,0))]
                           for z,k in [(.392,0),(.47,1),(.628,1),(.749,1),(.862,.85),(.901,0)]])
    elif key=='p911':
        # Lower main plane and raised adjustable flap share swept endplates.
        foil(black,.916,1.11,1.818,.304,.045,.029)
        foil(black,.916,1.191,1.961,.292,.066,.034)
        for s in sides:
            swan_911(c,s,1.818,1.11)
            tip(s,.916,[(1.088,1.84),(1.185,1.877),(1.237,1.946),
                        (1.282,2.252),(1.271,2.292),(1.222,2.285),
                        (1.121,2.116),(1.096,1.995)],[(1.134,1.971),(1.231,2.162)])
    elif key=='gtr':
        # Single carbon blade over the rear deck, with swept body-colour tips.
        foil(black,.893,1.241,1.929,.349,.056,.047)
        for s in sides:
            upright(s*.554,[(1.006,1.848),(1.023,1.949),(1.279,2.156),(1.261,2.054)],.025)
            upright(s*.554,[(1.018,1.963),(1.021,2.004),(1.284,2.197),(1.27,2.148)],.019)
            upright(s*.896,[(1.074,1.952),(1.176,1.951),(1.316,2.186),
                            (1.308,2.334),(1.13,2.312),(1.073,2.188)],.019,b.paint)
            for z in (2.117,2.205):
                tube(black,(s*.902,1.219,z),(s*.91,1.219,z),.009,6)
        box(red,(0,1.048,2.25),(.338,.012,.021),.004)
