// Additional close-range lighting on the original Gunma roads. All distances
// are in road metres. The scan and its relief share the same warped UVs.
export const asphaltRelief = `
  if (!passLow && asphaltReady) {
    float heightSample = texture2D(asphaltDepth, scanUV).r;
    float valley = 1. - smoothstep(.24, .53, heightSample);
    float chipped = max(valley, cracks * .7) * closeUp;
    surfaceHeight += influence * closeUp * (.032 * (heightSample - .62) - .006 * chipped);
    surfaceFinish += .14 * chipped - .09 * polish * smoothstep(.6, .84, heightSample);
    diffuseColor.rgb *= 1. - .3 * chipped;
    paintLoss = chipped * (.32 + .44 * polish);
  }`;

// Resurfacing stops short of the markings. A new section has a dark seal,
// an unevenly cut edge and a different sheen from the older aggregate.
export const roadRepairs = `
  if (!passLow && !mangaRoad) {
    float station = metres.y + step(0., metres.x) * 29.;
    float section = floor(station / 83.);
    vec3 cuts = fract((section + 7.) * vec3(.61803, .32711, .71837));
    float alongCut = abs(mod(station, 83.) - 18. - cuts.x * 45.) - (1.6 + cuts.z * 8.);
    float acrossCut = abs(lateral - halfRoad * (.31 + .41 * cuts.y)) - (.62 + 1.19 * cuts.x);
    float edge = max(max(alongCut, acrossCut), max(.35 - lateral, border + .54)) + drift * .087 + chips * .036;
    float fade = smoothstep(.21, .67, cuts.z) * (1. - smoothstep(.15, .78, span));
    float filterWidth = max(.013, max(span, footprint));
    float newTar = (1. - smoothstep(-filterWidth, filterWidth, edge)) * fade;
    float seal = (1. - smoothstep(.019, .044 + filterWidth, abs(edge))) * fade * closeUp;
    diffuseColor.rgb *= mix(vec3(1.), vec3(.67, .7, .74), newTar) * (1. - .42 * seal);
    surfaceHeight += .004 * newTar + .003 * seal;
    surfaceFinish -= .08 * newTar + .21 * seal;
  }`;

// A short series of oxide-coloured anti-skid strips before the signed bends.
// Fade by the projected pixel footprint to avoid flashing in the distance.
export const myogiBands = `
  if (!mangaRoad && approach.y > .99) {
    float bandEdge = abs(mod(approach.x, 3.2) - 1.6);
    float band = (1. - smoothstep(.5, .54 + span, bandEdge + chips * .036))
      * smoothstep(12., 13., approach.x) * (1. - smoothstep(35., 36., approach.x))
      * smoothstep(.13, .22, lateral) * (1. - smoothstep(-.56, -.42, border))
      * (1. - smoothstep(.18, .86, span));
    float oxide = band * clamp(.84 + .31 * aggregate - .39 * polish - paintLoss, .08, .95);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.32, .067, .038) * max(.32, tone), oxide);
    surfaceFinish += .11 * oxide;
    surfaceHeight += .003 * band;
  }`;

// Weight all three planes with the same normal as the mineral colour.
// A sheltered pocket darkens first, then moss follows the damp sill.
// Tall narrow streaks are strongest under overhangs on the valley walls.
export const mineralRelief = `
  if (stoneHeightReady) {
    vec3 ds = dFdx(st), dt = dFdy(st);
    float distanceFade = 1. - smoothstep(35., 83., length(vViewPosition));
    if (distanceFade > 0. && rockMask > .01) {
      float level = axis.x * textureGrad(stoneHeight, st.zy, ds.zy, dt.zy).r
                  + axis.y * textureGrad(stoneHeight, st.xz, ds.xz, dt.xz).r
                  + axis.z * textureGrad(stoneHeight, st.xy, ds.xy, dt.xy).r;
      float hollow = 1. - smoothstep(.25, .57, level + .18 * micro.b);
      float runoff = smoothstep(.07, .39, detailTint + .28 * grit + .39 * hollow);
      float damp = clamp(stoneWet * (runoff + .52 * hollow) - .23 * dry, 0., 1.);
      float lichen = smoothstep(.005, .09, facet.g - facet.b) * (.31 + .69 * axis.y);
      vec3 weathered = mix(vec3(1.), vec3(.56, .64, .68), damp);
      weathered *= mix(vec3(1.), vec3(.72, 1.07, .54), lichen * damp);
      diffuseColor.rgb *= mix(vec3(1.), weathered * (1. - .26 * hollow), rockMask * distanceFade);
      ledgeRelief = distanceFade * rockMask * (.17 * (level - .615) - .023 * hollow);
    }
  }`;
