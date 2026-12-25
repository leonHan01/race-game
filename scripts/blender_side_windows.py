"""Side elevations fitted to the showroom references, in metres from axle midpoint.
Only the listed shells use these cuts. Mirror feet and door latches remain
independent of the rake of the fixed pane.
"""
from dataclasses import dataclass
from math import cos, pi, sin, sqrt
from __main__ import alloy, black, dark, mix, nickel, patch, rail, steps


@dataclass(frozen=True)
class Opening:
    # Longitudinal position at the foot, rearward sweep at the header, width.
    post: tuple = ()
    # End of glass, length of the transition, fraction closed from below.
    tip: tuple = ()
    # Centre and outer radius of each inlet on the fixed pane.
    ports: tuple = ()
    divider: tuple = ()
    # Fractions near one give a rounded return instead of a sharp wedge.
    roundness: float = 0
    # Measured quarter-light stations (z, sill, sill slope, header, header slope).
    # Use these in place of the donor's end radius, never on top of it.
    contour: tuple = ()
    bright_return: float | None = None

    def edges(self, z, low, high):
        if not self.tip:
            return low, high
        end, run, lift = self.tip
        # Both seals turn smoothly into a narrow return. Never extrapolate
        # the arc into the painted sail behind the opening.
        u = max(0, min(1, 1-(end-z)/run))
        close = max(0, high-low-.007)*mix(u*u,1-sqrt(1-u*u),self.roundness)
        return low+lift*close, high-(1-lift)*close

    def fittings(self, side, band):
        if self.bright_return is not None:
            # The RC F's satin upper moulding wraps around the corner
            # and stops at the kick in the quarter-window sill.
            start, end = self.contour[0][0], self.contour[-1][0]
            path = [side(z,band(z)[1]+.011,.008) for z in steps(start,end,52)]
            path += [side(z,band(z)[0]-.01,.008) for z in steps(end,self.bright_return,14)]
            rail(nickel,path,.0055,6)
        if self.divider:
            # Third pane or front sliding section, on the same bowed surface.
            foot, rake, width = self.divider
            patch(black, [[side(z,mix(*band(z),t),.005)
                           for z in (foot+t*rake,foot+t*rake+width)] for t in steps(0,1,8)])
        for station, radius in self.ports:
            # Leave room for the rolled rim at the narrower aft edge.
            ys = [band(station+dz) for dz in (-radius,0,radius)]
            lower, upper = max(y[0] for y in ys), min(y[1] for y in ys)
            y = (lower+upper)*.5
            r = min(radius,(upper-lower)*.5-.014)
            assert r > .02, (station,lower,upper)
            def ring(k,d):
                return [side(station+k*r*cos(a),y+k*r*sin(a),d) for a in steps(0,2*pi,24)]
            patch(black,[ring(1,.002),ring(.94,.012),ring(.72,.013),ring(.65,.005)])
            patch(alloy,[ring(.92,.013),ring(.81,.014)])
            patch(dark,[ring(.66,.005),ring(.01,.005)])


# The two R35 road shells share the same daylight opening. The Nismo car
# has a longer, more upright fixed pane and its own header line.
R35 = Opening((.546,.047,.093), contour=(
    (.636,.974,.04,1.248,-.14), (.813,.979,.025,1.212,-.293),
    (.923,.982,.023,1.159,-.83), (1.012,.985,.09,1.048,-1.56),
    (1.035,1.001,2.3,1.009,-2.6)))

# Fit directly to each body, independent of the sports family it borrows.
OPENINGS = {
    # Huracán GT3 EVO2, aligned on the two hubs in hevo2-s. The mirror
    # sits just behind a fixed light. The sill sweeps straight through the
    # wider, forward-leaning post to the small pane with the timing board.
    'hevo2': Opening((.226,-.084,.111), divider=(-.779,.018,.029), contour=(
        (-1.066,.817,-.38,.828,.363), (-.957,.789,-.144,.869,.383),
        (-.835,.785,.056,.916,.38), (-.666,.794,.081,.976,.332),
        (-.402,.811,.066,1.051,.198), (-.184,.826,.071,1.087,.093),
        (.045,.844,.084,1.098,0), (.224,.862,.108,1.088,-.105),
        (.39,.882,.12,1.062,-.207), (.534,.9,.127,1.022,-.329),
        (.639,.916,.205,.978,-.561), (.673,.928,.718,.94,-1.032))),
    'corvettecx': Opening(contour=(
        (.436,.812,.228,.955,-.06), (.566,.841,.218,.945,-.084),
        (.63,.859,.44,.939,-.109), (.721,.919,.76,.927,-.23))),
    'z4gt3': Opening(contour=(
        (.909,.861,.013,1.085,-.39), (1.032,.867,.096,1.029,-.55),
        (1.101,.876,.22,.971,-1.33), (1.119,.901,3,.909,-3.5))),
    'amggt': Opening((.675,.052,.048), (1.19,.29,.44), roundness=.84),
    'gtr': R35,
    'r35zero': R35,
    'brz': Opening((.351,.049,.072), contour=(
        (.494,.891,.105,1.201,-.16), (.674,.904,.086,1.156,-.328),
        (.789,.931,.452,1.109,-.51), (.874,.995,1.04,1.051,-.91),
        (.892,1.018,1.81,1.026,-2.04))),
    'venturigt3': Opening((.323,-.024,.079), (.755,.176,.15), roundness=.67),
    'grgt3': Opening((.618,.034,.048), (1.033,.259,.37), roundness=.68),
    'valkyrie': Opening((.097,.009,.025), (.622,.273,.76), roundness=.43),
    'bugattivgt': Opening((.364,.103,.043), (.973,.244,.18), roundness=.84),
    'missionx': Opening(tip=(.445,.196,.76), roundness=.52, divider=(-.562,.222,.042)),
    'tomahawkx': Opening(tip=(.44,.25,.82), roundness=.16),
    'tomahawkr': Opening(tip=(.486,.28,.79), roundness=.18),
    'p1': Opening((.297,.042,.052), contour=(
        (.397,.841,.24,1.024,-.32), (.548,.877,.233,.967,-.429),
        (.628,.9,.437,.928,-.617), (.641,.909,1.26,.917,-1.36))),
    'veyron': Opening(tip=(.555,.083,.16)),
    'senna': Opening((.262,.043,.061), (.557,.192,.49)),
    'a3sport': Opening((.24,.058,.089), divider=(1.11,-.161,.06), contour=(
        (1.09,.998,.02,1.308,-.03), (1.254,1.001,.014,1.294,-.37),
        (1.34,1.002,.01,1.208,-1.31), (1.46,1.004,.08,1.037,-1.53),
        (1.47,1.01,1.5,1.018,-2.8))),
    'nismogt3': Opening((.569,.054,.071), contour=(
        (.715,.979,.04,1.24,-.17), (.902,.984,.014,1.198,-.33),
        (1.024,.986,.016,1.125,-.98), (1.093,.989,.14,1.034,-1.63),
        (1.106,1.001,1.85,1.009,-2.7))),
    'z06gt3': Opening((.394,-.041,.049), (.607,.22,.78)),
    'm720gt3': Opening(tip=(.812,.364,.38), roundness=.68),
    'rcfgt3': Opening((.5,.056,.106), divider=(-.466,.048,.028),
        ports=((.859,.083),), bright_return=.93, contour=(
        (-.601,.92,-.115,.935,.587), (-.46,.914,.018,1.019,.526),
        (-.13,.921,.026,1.169,.246), (.115,.928,.03,1.209,.068),
        (.278,.933,.027,1.213,-.018), (.517,.939,.019,1.19,-.141),
        (.823,.943,.013,1.14,-.194), (.917,.945,.052,1.119,-.256),
        (.962,.953,.368,1.107,-.275), (1.092,1.007,.416,1.063,-.392),
        (1.138,1.031,.92,1.04,-.937))),
    'bentleygt3': Opening((.656,.085,.064), (1.188,.32,.65), ((.927,.063),), roundness=.82),
    'vantagegt3': Opening((.594,.059,.048), (1.047,.252,.48), ((.852,.077),)),
    'grsupra': Opening((.719,.032,.045), contour=(
        (-.51,.883,-.42,.896,1.09), (-.442,.871,-.05,.964,.76),
        (-.12,.87,.012,1.156,.339), (.156,.877,.03,1.199,.02),
        (.447,.886,.03,1.188,-.078), (.72,.898,.063,1.153,-.196),
        (.806,.905,.175,1.134,-.253), (.899,.939,.623,1.105,-.327),
        (.988,1.013,1.03,1.065,-.667), (1.012,1.043,1.61,1.05,-1.33))),
    'supragt500': Opening((.537,.074,.054), (.965,.226,.66)),
    'temerario': Opening((.351,-.039,.044), (.85,.217,.75)),
    'nsxgt3': Opening((.332,-.046,.067), ports=((.645,.049),), contour=(
        (.667,.873,.144,1.104,-.103), (.761,.885,.14,1.09,-.21),
        (.799,.893,.49,1.08,-.32), (.854,1.009,2.65,1.058,-.64),
        (.865,1.039,3.1,1.047,-1.95))),
    'kz1r': Opening((.349,-.039,.054), (.798,.27,.46)),
    'exigegt3': Opening(ports=((.537,.055),)),
    # Long teardrop over the haunch. Keep the two vents inside the return.
    'xkrgt3': Opening((.578,.061,.06), ports=((.784,.043),(.99,.056)), contour=(
        (-.516,.898,-.67,.909,.654),(-.42,.866,-.041,.976,.59),
        (-.142,.864,.009,1.111,.339),(.173,.868,.014,1.161,.041),
        (.385,.872,.024,1.161,-.038),(.631,.881,.053,1.144,-.096),
        (.878,.898,.098,1.112,-.176),(1.094,.927,.18,1.061,-.324),
        (1.203,.957,.526,1.012,-.674),(1.232,.98,1.35,.988,-1.39))),
    'c7gt3r': Opening((.618,-.048,.045), (1.002,.341,.72)),
    'scg003c': Opening(tip=(.442,.099,.65)),
    'g55gt3': Opening((.568,.016,.064), (.945,.199,.4), ((.775,.046),), roundness=.85),
    'tlxgt': Opening((.202,.047,.11), (1.327,.341,.19), divider=(1.025,-.167,.052)),
    'atsvr': Opening((.496,.064,.096), (1.212,.38,.17)),
    'b6gt3': Opening((.59,.081,.069), ports=((.881,.052),(1.006,.051)), contour=(
        (1.039,.959,.19,1.195,-.2), (1.127,.97,.069,1.173,-.36),
        (1.204,.976,.18,1.131,-.83), (1.23,.99,1.25,1.098,-1.94),
        (1.242,1.038,7,1.046,-7))),
    'mcgt3': Opening((.535,.078,.092), contour=(
        (.804,.897,.011,1.206,-.085), (.943,.925,.47,1.19,-.14),
        (1.053,1.019,1.38,1.166,-.372), (1.094,1.099,2.98,1.143,-1.19),
        (1.101,1.124,4.1,1.132,-2.64))),
    'slsgt3': Opening(tip=(.837,.077,.25), divider=(.456,.014,.021)),
    'vipergt3r': Opening(tip=(.873,.151,.41)),
    'rs01': Opening((.392,-.025,.052), (.748,.252,.76), ((.565,.044),)),
    'f488gt3': Opening((.302,-.032,.046), (.814,.286,.74)),
    'morgangt3': Opening((.792,.084,.103)),
}
