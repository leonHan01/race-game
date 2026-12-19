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


def rear_wing(key):
    if key=='m4':
        # Broad single plane, twin slotted risers behind the boot shut line.
        foil(black,.919,1.224,2.033,.356,.068,.043)
        for s in sides:
            x = s*.538
            box(black,(x,.973,2.049),(.091,.032,.294),.009)
            upright(x,[(.94,1.922),(.975,2.018),(1.262,2.204),(1.244,2.095)])
            upright(x,[(.963,2.135),(.967,2.194),(1.278,2.292),(1.266,2.219)])
            tip(s,.919,[(1.171,2.108),(1.255,2.061),(1.35,2.385),
                        (1.345,2.452),(1.157,2.411)],[(1.256,2.142),(1.287,2.346)])
    elif key=='amggt':
        # Two separate blades bridge the curved hatch. Outboard stays brace both.
        foil(black,.835,.921,1.964,.259,.041,.042)
        foil(black,.961,1.119,1.923,.304,.064,.052)
        for s in sides:
            x = s*.637
            box(black,(x,.786,1.992),(.081,.038,.294),.008)
            upright(x,[(.736,1.871),(.771,2.063),(.972,2.194),(1.183,2.121),
                        (1.176,2.026),(.95,2.079)],.035)
            tip(s,.959,[(1.006,2.011),(1.152,1.964),(1.241,2.259),
                        (1.174,2.301),(1.081,2.266)],[(1.145,2.047),(1.17,2.194)])
    elif key=='p911':
        # Wrap above the leading edge, leaving the underside of the foil clear.
        foil(black,.888,1.092,1.911,.316,.064,.036)
        for s in sides:
            x = s*.396
            box(black,(x,.812,1.995),(.075,.049,.23),.008)
            upright(x,[(.778,1.956),(.816,2.065),(1.092,1.888),(1.143,1.906),
                        (1.153,2.062),(1.188,2.065),(1.184,1.882),(1.128,1.821),(1.057,1.824)],.03)
            box(alloy,(x,1.151,2.036),(.063,.025,.107),.006)
            tip(s,.888,[(1.041,1.962),(1.117,1.942),(1.203,2.23),
                        (1.186,2.272),(1.092,2.233)],[(1.122,2.006),(1.146,2.203)])
    elif key=='gtr':
        # R35 body-coloured bridge with returned tips and a central stop light.
        rings(b.paint,[[(u*.845,1.113+h-.064*u**8,2.044+dz+.042*u*u)
                         for h,dz in [(0,0),(.033,.053),(.052,.242),(.021,.234),(-.013,.038)]]
                       for u in steps(-1,1,20)])
        for s in sides:
            upright(s*.58,[(.931,1.944),(.948,2.188),(1.146,2.266),(1.119,2.072)],.072,b.paint)
            upright(s*.805,[(.938,2.121),(.943,2.248),(1.093,2.322),(1.067,2.087)],.061,b.paint)
        box(black,(0,1.131,2.266),(.46,.036,.056),.007)
        box(red,(0,1.134,2.296),(.394,.014,.009),.003)
