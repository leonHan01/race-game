"""Ferrari 296 GT3. Detail stations in the wheel-centred side elevation."""
from __main__ import alloy, black, dark, nickel, patch, rail, steps, tube, ease, mix
from blender_coachwork import bell
from blender_sports_front import insert


def sliding_window(c,s):
    def pane(z,y,d):
        return s*(c.glass_width(z,y)+d),y,z

    # The slider rides between two straight guides. Its leading edge
    # follows the screen, with a latch on the trailing upright.
    for y,z0,z1 in ((.855,-.49,.111), (1.026,-.369,.147)):
        rail(black,[pane(z,y+.017*z,.009) for z in steps(z0,z1,12)],.006,6)
        rail(alloy,[pane(z,y+.017*z,.014) for z in steps(z0,z1,12)],.002,5)
    for z0,z1 in ((-.427,-.324),(.054,.107)):
        rail(black,[pane(z,.855+.171*t+.017*z,.01)
                    for t in steps(0,1,6) for z in [mix(z0,z1,t)]],.005,6)
    rail(black,[pane(.073,.899,.012),pane(.09,.962,.012)],.012,7)
    for z,y in ((-.464,.847),(-.353,1.02),(.111,.857),(.144,1.028),(.081,.925)):
        tube(nickel,pane(z,y,.013),pane(z,y,.021),.005,7)


def flank(c,s):
    sliding_window(c,s)

    def panel(z,y,d):
        return c.side(s,z,y,d)

    # Carbon rocker with a turned-up rear return. Its upper surface
    # follows the door recess and its lower edge stays straight in plan.
    rows = []
    for z in steps(-.936,.936,44):
        y = .164+.031*bell((z-.386)/.337)+.042*ease((z-.707)/.208)
        rows.append([panel(z,y+.009,-.004),panel(z,y,.009),
                     (s*1.012,y-.022,z),(s*1.018,.098,z),
                     (s*1.015,.084,z),(s*.913,.084,z)])
    patch(black,rows)

    # Brake cooling air leaves the front arch through a vertical slot.
    insert(panel,[(-.929,.3,.619),(-.902,.253,.665),(-.882,.399,.698),
                  (-.864,.626,.723)],.009,cuts=8)
    # The engine intake faces forwards on the *top* of the haunch.
    # Keep the flank uninterrupted below the quarter window.
    def duct(z,u,h):
        return c.deck(z,s*u,h)
    insert(duct,[(.389,.751,.769),(.525,.69,.836),(.68,.664,.871),
                 (.742,.692,.863),(.762,.739,.815)],.012,cuts=6)
    patch(black,[[duct(z,u,h) for z,h in ((.677,.01),(.717,.041),(.755,.014))]
                 for t in steps(0,1,10) for u in [.691+.161*t]])

    # Four pressure-relief vanes stand proud of the front wheel pod.
    for i in range(4):
        z = -1.592+i*.094
        patch(black,[[duct(z+.043*t+dz,.735+.193*t,h*scale)
                      for dz,h in ((-.028,.002),(.012,.014),(.05,.057),(.051,.005))]
                     for t in steps(0,1,10) for scale in [.23+.77*(4*t*(1-t))]])

    # The splitter wraps around the front corner below the painted
    # fender. The rear cutaway reveals the side wall of the diffuser.
    for stations in ([(c.f,.343),(-2.225,.335),(-2.033,.292),(-1.886,.249),(-1.731,.195)],
                     [(1.729,.149),(1.881,.204),(2.128,.289),(c.z,.39)]):
        rows = []
        for (z0,y0),(z1,y1) in zip(stations,stations[1:]):
            for t in steps(0,1,6)[int(bool(rows)):]:
                z,y = mix(z0,z1,t),mix(y0,y1,t)
                # Follow the curvature under the shoulder all the way to
                # the lip so the paint cannot break through the carbon.
                rows.append([panel(z,y+.007,-.003),panel(z,y,.009)] +
                            [panel(z,h,.014) for h in steps(y-.009,.112,9)] +
                            [panel(z,.091,.018),panel(z,.088,-.064)])
        patch(black,rows)
