import { asphaltRelief, myogiBands, roadRepairs } from './gunma-surfaces';
import { passTile } from './pass-textures';
import { hasKerbs } from '../simulation/kerbs';
import { landscapeFor } from '../content/landscapes';
import { groundCoverShader, groundDrift, type Floor } from './ground-cover';
import { roadProfile } from '../simulation/road-profile';
import { routeArrowPaint, RouteArrowColors } from './route-arrows';
import * as THREE from 'three';
import type { Track } from '../simulation/track';

export const cloudTransmission = `
      float bankShade = texture2D(weather, shadePoint / 1024. * cloudScale + cloudLight.xy).r;
      float transmission = 1. - cloudLight.z * smoothstep(.37, .68, bankShade + cloudLight.w);`;

// Project the sky's moving noise field in metres. A 4096 m origin shift
// covers four tiles, or one large tile in the Gunma passes. Only the direct light is occluded.
export function cloudShade(shader: THREE.WebGLProgramParametersWithUniforms,
  light: THREE.IUniform<THREE.Vector4> & { scale?: THREE.IUniform<number> }, noise: THREE.IUniform, terrain: boolean) {
  shader.uniforms.cloudLight = light;
  shader.uniforms.cloudScale = light.scale ?? { value: 1 };
  if (!terrain) {
    shader.uniforms.weather = noise;
    shader.vertexShader = 'varying vec2 shadeXZ;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', '#include <project_vertex>\nshadeXZ = (modelMatrix * vec4(transformed, 1.)).xz;');
    shader.fragmentShader = 'varying vec2 shadeXZ; uniform sampler2D weather;\n' + shader.fragmentShader;
  }
  shader.fragmentShader = 'uniform float cloudScale; uniform vec4 cloudLight;\n' + shader.fragmentShader.replace(
    '#include <aomap_fragment>', `#include <aomap_fragment>
    if (cloudLight.z > 0.) {
      vec2 shadePoint = ${terrain ? 'landscapePosition.xz' : 'shadeXZ'};
      ${cloudTransmission}
      reflectedLight.directDiffuse *= transmission;
      reflectedLight.directSpecular *= transmission;
      ${terrain ? '' : `
      #ifdef USE_AOMAP
        // Only break up existing crown penumbrae, keeping open road and deep shade intact.
        float canopy = smoothstep(.38, .63, ambientOcclusion) * (1. - smoothstep(.78, .97, ambientOcclusion));
        float speckle = texture2D(weather, shadePoint / 8. + cloudLight.xy * 5.).r;
        float fleck = smoothstep(.46, .69, speckle) - .26;
        reflectedLight.directDiffuse *= 1. + vec3(.58, .46, .31) * canopy * fleck
          * (1. - smoothstep(22., 68., length(vViewPosition)));
      #endif`}
    }`);
}

// Linear data from blender-pavement.py. One tile per world, shared by the
// carriageway and both shoulders, including their normal and roughness detail.
export function surfaceTile() {
  const ready = { value: false };
  const map = typeof Image === 'undefined' ? new THREE.Texture() : new THREE.TextureLoader().load(
    (import.meta.env?.BASE_URL ?? '/') + 'scenery/pavement.png', () => { ready.value = true; });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 16;
  return { map, ready };
}

// Convert a height in metres to a surface gradient in view space. Using the
// same filtered samples as the colour keeps shadows on the broken edges.
// Limit slopes at grazing angles and fade subpixel relief before it shimmers.
export const reliefNormal = `
      vec3 reliefDx = dFdx(-vViewPosition), reliefDy = dFdy(-vViewPosition);
      vec3 reliefX = cross(reliefDy, normal), reliefY = cross(normal, reliefDx);
      float area = dot(reliefDx, reliefX);
      vec3 slopeVector = (dFdx(surfaceHeight) * reliefX + dFdy(surfaceHeight) * reliefY)
                       * sign(area) / max(abs(area), 1.e-9);
      float strength = 1. - smoothstep(.0025, .09, max(dot(reliefDx,reliefDx), dot(reliefDy,reliefDy)));
      normal = normalize(normal - slopeVector * strength * inversesqrt(1. + 4. * dot(slopeVector,slopeVector)));`;

export function surfaceRelief(shader: THREE.WebGLProgramParametersWithUniforms, detail: string) {
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <map_fragment>', detail)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor * surfaceFinish, .16, 1.);`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      ${reliefNormal}`);
}

export function wheelWear(track: Track, geometry: THREE.BufferGeometry) {
  const wear = new Float32Array(geometry.attributes.uv.count * 4);
  roadProfile(track).writeWear(wear);
  geometry.setAttribute('wheelWear', new THREE.BufferAttribute(wear, 4));
  const layout = track.definition.grandstands;
  if (!layout) return;
  // Bake the rubbered-in line at the ribbon cross sections, not per fragment.
  // Move out under braking, clip the apex, then unwind on the exit.
  const uv = geometry.attributes.uv;
  const rubber = new THREE.BufferAttribute(new Float32Array(uv.count * 3), 3);
  for (let i = 0; i < uv.count; i += 2) {
    const d = i === uv.count - 2 ? 0 : uv.getY(i) * 5;
    const bend = track.curvature(d - 22) + 2 * track.curvature(d) + track.curvature(d + 22);
    const strength = THREE.MathUtils.smoothstep(Math.abs(bend), .003, .028);
    let lane = -Math.sign(bend) * strength * .61, braking = 0;
    for (const [turn, side] of layout.braking) {
      const toTurn = turn - d;
      if (toTurn < -80 || toTurn > 190) continue;
      const approach = 1 - THREE.MathUtils.smoothstep(toTurn, 90, 190);
      const apex = 1 - THREE.MathUtils.smoothstep(toTurn, -55, 15);
      const path = THREE.MathUtils.lerp(.54, -.69, apex) * side;
      lane = THREE.MathUtils.lerp(lane, path, approach * THREE.MathUtils.smoothstep(toTurn, -80, -45));
      braking = (1 - THREE.MathUtils.smoothstep(toTurn, 60, 135)) * (1 - apex);
    }
    for (const j of [i, i + 1]) rubber.setXYZ(j, lane * track.roadWidth / 2, braking, strength);
  }
  geometry.setAttribute('raceLine', rubber);
}

const grain = (road: boolean) => `
  vec2 metres = vMapUv * 5.;
  // Skew the two existing projections in different directions. Only the
  // textures move, never the physical cells, slab joints or tyre paths.
  vec2 repairUV = metres * tileScale.zw + metres.yx * vec2(tileSkew.x, -.0081);
  ${road ? 'repairUV.x += wear.z * (1. - smoothstep(halfRoad - 1.3, halfRoad, abs(metres.x)));' : ''}
  vec3 patchData = texture2D(map, repairUV).rgb;
  // Displace the small grains with the longer repair pattern. Both
  // frequencies still wrap exactly at the finish line.
  vec2 warp = (patchData.b-.5) * vec2(.076,-.043) + (patchData.r-.5) * .005;
  vec2 grainUV = metres * tileScale.xy + metres.yx * vec2(-tileSkew.y, .033);
  vec3 grit = texture2D(map, grainUV + warp).rgb;
  if (!pavementReady) { grit = vec3(.5); patchData = vec3(.5,.78,.5); }
  float aggregate = grit.r - .5;
  float drift = patchData.b - .5;
  float chips = grit.b - .5;
  float lateral = abs(metres.x);
  float border = lateral - halfRoad;
  float footprint = max(.001, fwidth(metres.x));
  float span = max(.001, fwidth(metres.y));
  float closeUp = 1. - smoothstep(.08, .48, max(footprint, span));
  float surfaceHeight = .009 * aggregate + .014 * chips + .036 * drift;
  float patina = smoothstep(-.19,.28,drift + .58*chips + .13*aggregate);
  float surfaceFinish = .85 + .17 * aggregate + .14 * patina;
`;

// Isolated spalls with a rough mineral lip and a darker, recessed bed.
// Jitter within each cell, keeping the whole rim inside its boundaries.
const erosion = `
  vec2 cell = metres * pitScale + surfaceOrigin;
  vec2 id = floor(cell);
  if (lapCells > 0.) id.y = mod(id.y, lapCells);
  // Match pitSeed() in the fixed-step contact sampler, including negative cells.
  highp uint seed = uint(int(id.x)) * 1597334677u ^ uint(int(id.y)) * 3812015801u;
  seed = (seed ^ (seed >> 16u)) * 2246822519u;
  seed ^= seed >> 13u;
  vec3 scatter = vec3(uvec3(seed, seed >> 10u, seed >> 20u) & uvec3(1023u)) / 1024.;
  vec2 pitPos = (fract(cell) - .5 - (scatter.xy - .5) * .58) / pitScale;
  float radius = .17 + scatter.x * .28;
  // Let a smaller adjacent chip break away from one side of the main cavity.
  vec2 shear = vec2(pitPos.x + (scatter.y - .5) * pitPos.y, pitPos.y);
  float bed = length(shear * vec2(1.15, .83)) - radius;
  float flake = length(shear - radius * vec2(scatter.z - .5, 1.14)) - .54 * radius;
  float broken = min(bed, flake) + .22 * chips + .075 * aggregate + .15 * drift;
  float eroded = smoothstep(.68, .96, scatter.z + .12 * wear.w) * closeUp;
  float pit = (1. - smoothstep(-.11, .045, broken)) * eroded;
  float rim = (1. - smoothstep(.015, .12, abs(broken - .045))) * eroded;
  surfaceHeight += .012 * rim - (.043 - .018 * aggregate) * pit;
  surfaceFinish += .12 * rim - .17 * pit;
  float undulation = sin(6.2831853 * jointRate * metres.y + 1.7 * metres.x) * cos(.87 * metres.x + wear.x);
  surfaceHeight += roughHeight * undulation;
  diffuseColor.rgb *= 1. + roughHeight * 5. * undulation;
`;

const asphalt = `
  float tire = abs(abs(abs(metres.x - wear.x) - halfRoad * .5) - .83);
  float polish = (1. - smoothstep(.05,.54,tire)) * wear.y;
  float repairs = max(0., .78 - patchData.g) * (.81 + .42 * chips) * wear.w;
  float dust = smoothstep(-.58, .03, border + .22 * drift + .074 * aggregate);
  float tone = 1. + 1.03 * aggregate + .49 * drift + .22 * chips;
  tone *= 1. - polish * (.31 + .19 * aggregate) - 1.52 * repairs;
  tone *= 1. + rim * .39 - pit * (.62 - .38 * aggregate);
  diffuseColor.rgb *= max(.16,tone) * mix(vec3(1.),vec3(1.41,1.25,1.08),dust);
  surfaceHeight -= .038 * repairs + .012 * polish;
  diffuseColor.rgb *= mix(vec3(.83,.86,.91), vec3(1.15,1.09,1.01),patina);
  surfaceFinish -= .27 * polish + .34 * repairs;
`;

// Simplify the asphalt before the lane paint, bend bars and rain film
// are applied. Lighting and cast shadows still follow the actual road.
const mangaAsphalt = `
  if (mangaRoad) {
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * .56, .79);
    surfaceHeight *= .16;
    surfaceFinish = mix(surfaceFinish, .92, .78);
  }
`;

const concrete = `
  vec2 slab = abs(fract(metres * vec2(.25, jointRate) + .5) - .5) / vec2(.25, jointRate);
  float joint = (1. - smoothstep(.008, .036, min(slab.x, slab.y) + .019 * chips)) * closeUp;
  diffuseColor.rgb *= max(.22, 1. + .64 * aggregate + .38 * drift - .47 * joint);
  float spall = smoothstep(.11,.26,-aggregate-.29*chips)*closeUp;
  float scuff = smoothstep(.04,.38,.78-patchData.g)*(.4+.6*patina);
  diffuseColor.rgb *= mix(vec3(.83,.86,.89),vec3(1.13,1.07,.99),patina)
                    * (1.-.23*spall-.27*scuff);
  surfaceHeight -= .012*joint + .005*spall + .003*scuff;
  surfaceFinish -= .14;
`;

// Pool water in depressions, with a rougher broken film on the higher
// aggregate. Each ripple stays in its own cell and wraps at the lap seam.
const rainFilm = (paved: boolean) => `
  float skyPool = 0.;
  if (roughness < .4) {
    float basin = .56 * pit - .97 * drift - .13 * aggregate
                + ${paved ? '.24 * polish + .43 * repairs' : '.15 * compact'};
    float pool = smoothstep(.045, .24, basin + .12 * (rainProfile.w - .65)) * (1. - smoothstep(-.98, -.08, border));
    surfaceFinish = mix(surfaceFinish * 1.45, .49, pool);
    diffuseColor.rgb *= mix(vec3(1.), vec3(.69, .74, .81), pool);
    skyPool = pool;
    // Keep the near-field ripples out of the lightweight and distant paths.
    float dropFade = 1. - smoothstep(.01, .048, max(footprint, span));
    float wave = 0.;
    if (!rainLow && pool > .01 && dropFade > 0.) {
      vec2 drops = metres * dropGrid;
      vec2 cellId = floor(drops);
      if (lapCells > 0.) cellId.y = mod(cellId.y, dropCount);
      vec3 hash3 = fract(cellId.xyx * vec3(.1031, .1030, .0973));
      hash3 += dot(hash3, hash3.yzx + 33.33);
      vec3 drop = fract((hash3.xxy + hash3.yzz) * hash3.zyx);
      float age = fract(drop.z + rainTime * (1.57 + rainProfile.w));
      float front = length(fract(drops) - .5 - .41 * (drop.xy - .5)) - age * .24;
      wave = sin(front * 98.) * (1. - smoothstep(.0, .053, abs(front)));
      wave *= smoothstep(.0, .11, age) * (1. - age) * dropFade;
    }
    surfaceHeight = mix(surfaceHeight, .00052 * wave, pool * .96);
  }
`;

// Wind combs loose sand across the track. Elsewhere the tread presses
// staggered lugs into the fines, pushing darker crumbs against the rut walls.
// Use the same two samples as the gravel, including the broader aggregate.
const soilDetail = (sand: boolean, shoulder: boolean) => `
  float fines = patchData.r - .5;
  float exposed = closeUp * (1. - .73 * compact);
  float scatters = smoothstep(.13,.39, aggregate + .38 * fines - .22 * chips) * exposed;
  float crust = smoothstep(-.17, .28, .64 * chips + drift + .36 * fines);
  float banked = ridge * (.46 + .8 * crust) + scatters;
  ${sand ? `
  float strand = rippleRate * metres.y + 4.1 * metres.x + 1.7 * drift + .46 * chips;
  float duneFace = sin(2. * strand) * .65 + .35 * sin(strand * 4. - .85);
  float windComb = duneFace * exposed * (.22 + .78 * crust) * (1. - smoothstep(.04,.15,span));
  surfaceHeight += .009 * windComb + .006 * banked;
  vec3 duneTint = mix(vec3(1.05,.94,.74),vec3(1.24,1.09,.58),clamp(.46 + windComb*.63 + .28*crust,0.,1.));
  diffuseColor.rgb *= duneTint * (1. + .17 * windComb + .12 * banked);
  ` : `
  float clayLump = banked * (.47 + .84 * crust);
  surfaceHeight += .013 * clayLump;
  diffuseColor.rgb *= mix(vec3(.87,.79,.73),vec3(1.13,1.10,1.04),crust) * (1. + .18 * clayLump);
  `}
  ${shoulder ? '' : `
  float tooth = 2. * rippleRate * metres.y + 9. * rutDistance + .9 * drift;
  float bite = compact * (1. - smoothstep(.035,.13,span)) * smoothstep(.16,.83,cos(tooth) + .5 * aggregate);
  float pressed = bite * (.28 + .72 * crust);
  surfaceHeight -= .008 * pressed;
  diffuseColor.rgb *= 1. - .19 * pressed;
  `}
  // Weather changes the material roughness at runtime. Wet wheel paths
  // stay glossy while protruding crumbs and dry banks catch diffuse light.
  float drySoil = smoothstep(.32,.82,roughness);
  float puddle = (1. - drySoil) * smoothstep(.16,.94,compact + .88*pit + .41*crust);
  // Windblown fines collect on the sheltered side of a broken rut edge.
  // Preserve the darker tyre bed and the underlying colour of wet clay.
  float deposit = drySoil * (1. - pit) * clamp(.54*banked + .32*crust*exposed, 0., 1.);
  vec3 ochre = mix(vec3(1.16,.91,.57), vec3(1.34,1.13,.66), crust);
  diffuseColor.rgb *= mix(vec3(1.), ochre, deposit);
  surfaceHeight += .005 * deposit;
  surfaceHeight *= 1. - .54 * puddle;
  surfaceFinish = mix(surfaceFinish + .14 * banked, .57, puddle);
  diffuseColor.rgb *= 1. - .23 * puddle;
`;

const loose = (snow: boolean, shoulder: boolean, sand: boolean) => `
  ${shoulder ? 'float compact = 0., ridge = 0.;' : `
  float rutDistance = abs(abs(abs(metres.x - wear.x + .14 * drift + .048 * chips) - 1.68) - .82);
  float compact = (1. - smoothstep(.09, .41 + footprint, rutDistance)) * (.59 + .57 * wear.y);
  float ridge = (1. - smoothstep(.015, .17, abs(rutDistance - .44))) * closeUp;`}
  float crumbs = smoothstep(.12, .41, aggregate + .31 * chips);
  float looseStone = (.62+.83*patina) * stoneAmount * (1. - .67 * compact) * (crumbs + .32 * ridge);
  // Shallow washboard crests gather where braking displaces loose material.
  float ripple = sin(rippleRate * metres.y + 1.7 * metres.x + .7 * drift)
               * (1. - smoothstep(.04,.25,span)) * (.75 * wear.y + .45 * smoothstep(-.04,.29,drift));
  surfaceHeight += .018 * looseStone + .008 * ripple + rutDepth * (.4 * ridge - compact);
  surfaceFinish -= ${snow ? '.5' : '.21'} * compact;
  ${snow ? `
  float ice = clamp(compact * .86 + pit * .59, 0., 1.);
  diffuseColor.rgb *= mix(vec3(.87,.89,.91),vec3(.47,.59,.68),ice);
  diffuseColor.rgb *= 1. + .43 * aggregate + .25 * drift + .14 * ridge + .09 * ripple;` : `
  ${soilDetail(sand, shoulder)}
  float soil = 1. + (.51 + .31 * stoneAmount) * aggregate + .52 * drift + .34 * chips + .09 * ripple;
  soil *= 1. + .32 * looseStone - .34 * compact + .19 * rim - .51 * pit;
  diffuseColor.rgb *= max(.18, soil);`}
`;

const gutter = `
  float joint = abs(fract(metres.y / 3.6 + step(0.,metres.x) * .37) - .5);
  float groove = (1. - smoothstep(.003,.011,joint)) * (1. - smoothstep(.01,.13,span));
  float lip = .24 + .15 * drift + .054 * aggregate;
  float concrete = smoothstep(lip, lip + .045, border) * (1. - smoothstep(1.07,1.12,border));
  float gravel = .48 + .81 * aggregate + .25 * drift;
  float gutter = .72 + .31 * aggregate + .21 * drift - .26 * groove;
  gutter -= .22 * (1. - smoothstep(.29,.35,abs(border - .675)));
  diffuseColor.rgb *= max(.1, mix(gravel, gutter, concrete));
  surfaceHeight += .018 * aggregate * (1. - concrete) - .012 * concrete * groove;
  // Crushed stone breaks up the outer lip without covering the drain.
  float edgeGravel = smoothstep(1.04, 1.35, border + .17*drift + .064*chips);
  diffuseColor.rgb *= 1. + edgeGravel * (.63 + .35*patina);
  surfaceHeight += edgeGravel * (.014*chips + .012*drift);
`;

// The colour attribute carries the finished hillside, including baked shade.
// Let leaf litter and grit interrupt the gravel boundary at different scales.
function vergeBlend(floor: Floor) {
  return `
  float distanceFromEdge = lateral - shoulderEdge;
  vec3 looseTint = diffuseColor.rgb;
  diffuseColor.rgb = vColor.rgb;
  float boundary = distanceFromEdge + .71*drift + .36*chips;
  float soilRelief = 0.;
  if (!lightweight) {
    vec2 field = vergeXZ;
    ${groundDrift}
    float patchTint = driftField.z * .16;
    float detailTint = driftField.y * .18;
    float dry = 1. - growth;
    ${groundCoverShader(floor, false, false)}
    soilRelief = bedRelief;
    boundary += 1.85*(growth-.5) + .49*driftField.y + 6.*bedRelief;
  }
  float edgeMix = smoothstep(-.58, 3.46, boundary);
  edgeMix = mix(edgeMix, 1., smoothstep(2.75, 4., distanceFromEdge));
  float edgeScatter = 4. * edgeMix * (1. - edgeMix) * closeUp;
  diffuseColor.rgb = mix(looseTint, diffuseColor.rgb, edgeMix)
    * (1. + edgeScatter * (.31*chips + .27*aggregate));
  surfaceHeight = mix(surfaceHeight, soilRelief, edgeMix) + .018*edgeScatter*chips;
  surfaceFinish = mix(surfaceFinish, 1., edgeMix);
  `;
}

const bendBars = `
  float number = floor(sqrt(max(0., 2. * (approach.x - 3.))) + .5);
  float delta = abs(approach.x - 3. - .5 * number * number);
  float bar = clamp((.115 + chip + .5 * span - delta) / span, 0., min(1., .23 / span));
  float inset = abs(border + .69);
  if (number >= 5. && number <= 11. && approach.y > .99) {
    white = max(white, bar * .84 * (1. - smoothstep(.29, .31 + footprint, inset)));
  }
`;

const circuitRubber = `
  float pathDistance = abs(metres.x - lineWear.x + drift * .13);
  float raceBand = (1. - smoothstep(.9, 2.65, pathDistance)) * (.11 + .16 * lineWear.z);
  float lockup = (1. - smoothstep(.09, .27 + footprint, abs(pathDistance - .84)))
                 * lineWear.y * (1. - smoothstep(.18, .8, footprint));
  float rubber = (raceBand + .47 * lockup) * clamp(.86 + .6 * chips + .38 * drift, .27, 1.);
  diffuseColor.rgb *= 1. - rubber;
  surfaceFinish -= .18 * rubber;
`;

// Filter the red/white kerbs along the road and across the white edge line.
// The pattern repeats a whole number of times around the lap.
const circuitPaint = `
  float block = abs(fract(metres.y * kerbRate) - .5);
  float red = clamp(.5 + (.25 - block) / (span * kerbRate), 0., 1.);
  red = mix(red, .5, smoothstep(.25, 1., span * kerbRate));
  float kerb = clamp(.5 + (border + .94) / footprint, 0., 1.);
  float edgeLine = clamp(.5 + (.09 - abs(border + 1.1)) / footprint, 0., min(1., .18 / footprint));
  vec3 chalk = vec3(.84,.85,.79);
  vec3 paintColor = mix(chalk, vec3(.77,.036,.022), red * kerb);
  diffuseColor.rgb = mix(diffuseColor.rgb, paintColor, max(kerb, edgeLine) * clamp(.89 + .3 * aggregate - .6 * pit, .1, 1.));
`;

const paint = (pass: boolean, venue: boolean, single: boolean, gunma: boolean) => `
  float chip = .021 * chips + .012 * aggregate;
  float intact = clamp(.89 + aggregate * .41 + .26 * drift - .94 * pit
                    - .63 * (1. - smoothstep(.11,.36,grit.b)), .09, 1.);
  ${pass ? 'if (mangaRoad) chip *= .16;' : ''}
  ${venue ? `
  float stripe = clamp((.12 + chip + .5 * footprint - abs(border + .35)) / footprint,
                       0., min(1., .24 / footprint));
  diffuseColor.rgb = mix(diffuseColor.rgb, accent, stripe * intact);` : `
  // Integrate either a single amber centreline or two narrow stripes over a pixel.
  ${single ? `float yellow = clamp((.075 + chip + .5 * footprint - lateral) / footprint,
                       0., min(1., .15 / footprint));` : `float yellow = clamp((.035 + chip + .5 * footprint - abs(lateral - .105)) / footprint,
                       0., min(1., .07 / footprint));`}
  float white = clamp((.06 + chip + .5 * footprint - abs(border + .22)) / footprint,
                      0., min(1., .12 / footprint));
  ${pass ? bendBars : ''}
  vec3 pigment = mix(${single ? 'vec3(.96,.385,.042)' : 'vec3(.82,.504,.095)'},vec3(.81,.825,.746),step(1.,lateral));
  float coverage = max(.09, intact - 1.2 * repairs${gunma ? ' - paintLoss' : ''});
  ${gunma ? `float enamel = max(yellow, white) * coverage;
  surfaceHeight += .0018 * enamel;
  surfaceFinish = mix(surfaceFinish, .62 + .18 * patina, enamel);` : ''}
  ${pass ? 'if (mangaRoad) coverage = .96;' : ''}
  diffuseColor.rgb = mix(diffuseColor.rgb, pigment, max(yellow,white) * coverage);`}
`;

export function bindRoadSurface(track: Track, material: THREE.MeshStandardMaterial,
  tile: ReturnType<typeof surfaceTile>, part: 'road' | 'shoulder' | 'floor') {
  const { venue, surfaceCode } = track.definition;
  const road = part === 'road', floor = part === 'floor';
  const circuit = road && hasKerbs(track);
  const raceLine = road && !!track.definition.grandstands;
  const pass = track.mountainPass;
  const single = road && !!track.definition.mountainPass;
  const inkRoad = road && (pass || !!track.definition.bikeTrail);
  const snow = surfaceCode === 'SNOW';
  const paved = road && (surfaceCode === 'ASPHALT' || surfaceCode === 'CONCRETE');
  const unsealed = !venue && !floor && !pass && surfaceCode !== 'ASPHALT' && surfaceCode !== 'CONCRETE';
  const packed = surfaceCode === 'CLAY' || surfaceCode === 'HARDPACK';
  const dirt = surfaceCode === 'LOOSE DIRT';
  const sand = dirt && landscapeFor(track.definition, 'auto') === 'desert';
  const coarse = /QUARRY|VOLCANIC|RIDGE/.test(surfaceCode);
  const size = paved || floor ? 3.27 : packed ? 4 : dirt ? 5 : coarse ? 8 : 6.5;
  const rate = (period: number) => track.closed && !floor ? Math.round(track.length / period) / track.length : 1 / period;
  const profile = roadProfile(track);
  const verge: Floor | undefined = part === 'shoulder' && !pass ? material.userData.bedding : undefined;
  const scan = single ? passTile('asphalt_02_diff') : material.userData.forestLitter ? passTile('forest_floor_diff') : undefined;
  const relief = single && material.userData.gunmaRoad ? passTile('asphalt_02_disp') : undefined;
  const oxide = !!relief && material.userData.gunmaRoad === 'myogi';
  if (relief) material.addEventListener('dispose', () => relief.map.dispose());
  if (scan) material.addEventListener('dispose', () => scan.map.dispose());
  const shade = material.onBeforeCompile;
  if (road) material.userData.routeArrows = { value: new THREE.Vector4(0, 0, 0, 0) };
  material.map = tile.map;
  material.customProgramCacheKey = () => `surface-${part}-${surfaceCode}-${pass}-${single}-${!!scan}-${inkRoad}-${!!venue}-${sand}-${verge}-${circuit}-${raceLine}-${!!material.userData.ridgeShade}-${!!relief}-${oxide}`;
  material.onBeforeCompile = (shader, renderer) => {
    shade.call(material, shader, renderer);
    Object.assign(shader.uniforms, {
      halfRoad: { value: track.roadWidth / 2 }, pavementReady: tile.ready,
      tileScale: { value: new THREE.Vector4(1 / size, rate(size), 1 / 15.7, rate(27.3)) },
      tileSkew: { value: new THREE.Vector2(rate(103.7), rate(37.1)) },
      pitScale: { value: new THREE.Vector2(1 / 5, profile.pitRate) },
      surfaceOrigin: { value: new THREE.Vector2(profile.originX, profile.originY) },
      stoneAmount: { value: packed ? .46 : dirt ? .64 : coarse ? 1.35 : 1 },
      rutDepth: { value: profile.rutDepth },
      roughHeight: { value: profile.roughness },
      lapCells: { value: profile.lapCells },
      rippleRate: { value: profile.rippleRate },
      jointRate: { value: floor ? .2 : profile.jointRate },
      accent: { value: new THREE.Color(venue?.accent ?? '#ffffff') },
    });
    if (road) {
      shader.uniforms.routeArrows = material.userData.routeArrows;
      const colors = material.userData.routeColors ?? new RouteArrowColors();
      shader.uniforms.routeTint = colors.straight;
      shader.uniforms.bendTint = colors.bend;
      shader.uniforms.routeSections = colors.bounds;
      shader.uniforms.arrowRate = { value: rate(4.8) };
      shader.fragmentShader = 'uniform vec4 routeArrows; uniform vec3 routeTint, bendTint, routeSections; uniform float arrowRate;\n' + shader.fragmentShader.replace(
        '#include <tonemapping_fragment>', '#include <tonemapping_fragment>\n' + routeArrowPaint);
      shader.vertexShader = 'attribute vec4 wheelWear; varying vec4 wear;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nwear = wheelWear;');
      if (pass) {
        shader.vertexShader = 'attribute vec2 bend; varying vec2 approach;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\napproach = bend;');
        shader.fragmentShader = 'varying vec2 approach;\n' + shader.fragmentShader;
      }
      if (inkRoad) {
        // Both dirt and asphalt use the same road mask. Only paved passes have bend markings.
        shader.uniforms.mangaRoad = material.userData.mangaRoad ?? { value: false };
        shader.fragmentShader = 'uniform bool mangaRoad;\n' + shader.fragmentShader.replace(
          '#include <opaque_fragment>', '#include <opaque_fragment>\nif (mangaRoad) gl_FragColor.a = .75;');
      }
    }
    shader.fragmentShader = `
      uniform float halfRoad, jointRate, lapCells, rippleRate, stoneAmount, rutDepth, roughHeight;
      uniform bool pavementReady;
      uniform vec4 tileScale;
      uniform vec2 pitScale, surfaceOrigin, tileSkew;
      uniform vec3 accent;
      ${road ? 'varying vec4 wear;' : 'const vec4 wear = vec4(0.);'}
    ` + shader.fragmentShader;
    if (relief) {
      shader.uniforms.asphaltDepth = { value: relief.map };
      shader.uniforms.asphaltReady = relief.ready;
      shader.uniforms.passLow = material.userData.passLow ?? { value: false };
      shader.fragmentShader = 'uniform sampler2D asphaltDepth; uniform bool asphaltReady, passLow;\n' + shader.fragmentShader;
    }
    if (scan) {
      shader.uniforms.passScan = { value: scan.map };
      shader.uniforms.scanReady = scan.ready;
      shader.fragmentShader = 'uniform sampler2D passScan; uniform bool scanReady;\n' + shader.fragmentShader;
    }
    let detail = grain(road);
    if (unsealed) {
      // Mix both sides of a dirt road towards the same loose mineral colour
      // at the seam. A ratio keeps the rain tint applied by the renderer.
      const theme = track.definition.theme;
      const own = new THREE.Color(road ? theme.road : theme.shoulder);
      const other = new THREE.Color(road ? theme.shoulder : theme.road);
      shader.uniforms.edgeRatio = { value: new THREE.Vector3(
        other.r / Math.max(.001, own.r), other.g / Math.max(.001, own.g), other.b / Math.max(.001, own.b)) };
      shader.fragmentShader = 'uniform vec3 edgeRatio;\n' + shader.fragmentShader;
      detail += `
        float looseMargin = clamp(.81 + .62*drift + .42*chips + .21*aggregate, .32, 1.45);
        float sharedSoil = 1. - smoothstep(0., looseMargin, abs(border));
        diffuseColor.rgb *= mix(vec3(1.), edgeRatio, .5 * sharedSoil);
      `;
    }
    if (floor) detail += concrete;
    else if (pass && !road) {
      detail += gutter;
      if (scan) detail += `
        if (scanReady) {
          vec3 leaves = texture2D(passScan, metres * .41 + warp).rgb;
          float cover = smoothstep(.76, 1.28, border + .22 * drift + .09 * chips);
          diffuseColor.rgb *= mix(vec3(1.), clamp(leaves * vec3(1.98,2.17,2.12), .32, 1.95), cover);
          surfaceHeight += cover * .018 * (leaves.g - .46);
        }`;
    } else {
      detail += erosion;
      if (!venue && !snow) detail += paved ? 'diffuseColor.rgb *= .49;\n' : 'diffuseColor.rgb *= vec3(.45,.39,.31);\n';
      detail += paved ? asphalt : loose(snow, !road, sand);
      if (surfaceCode === 'CONCRETE') detail += concrete;
      // Vary the lateral position of the scanned seams over long sections.
      // The paint and rubber paths keep their physical road coordinates.
      if (single) detail += `
        ${relief ? 'float paintLoss = 0.;' : ''}
        if (scanReady) {
          vec2 scanUV = metres * vec2(.235,.19) + vec2(.031,-.017) * metres.yx;
          scanUV.x += .17 * sin(metres.y * .061) + .14 * drift;
          vec3 tar = texture2D(passScan, scanUV).rgb;
          float grainLight = dot(tar, vec3(.25,.6,.15));
          float cracks = 1. - smoothstep(.14,.304,grainLight);
          float influence = (.4 + .6 * closeUp) * (1. - .6 * polish);
          diffuseColor.rgb *= mix(vec3(1.), clamp(tar * 2.45, .32, 1.64), influence);
          surfaceHeight += influence * (.014 * (grainLight - .4) - .01 * cracks);
          surfaceFinish += influence * .09 * cracks;
          ${relief ? asphaltRelief : ''}
        }
        ${relief ? roadRepairs : ''}
        ${oxide ? myogiBands : ''}`;
      if (road && pass && paved) detail += mangaAsphalt;
      if (raceLine) {
        shader.vertexShader = 'attribute vec3 raceLine; varying vec3 lineWear;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\nlineWear = raceLine;');
        shader.fragmentShader = 'varying vec3 lineWear;\n' + shader.fragmentShader;
        detail += circuitRubber;
      }
      if (circuit) {
        shader.uniforms.kerbRate = { value: rate(5) };
        shader.fragmentShader = 'uniform float kerbRate;\n' + shader.fragmentShader;
        detail += circuitPaint;
      } else if (road && (paved || venue)) detail += paint(pass, !!venue, single, !!relief);
      if (road && !venue && !snow) {
        const rows = Math.round(track.length / .53);
        shader.uniforms.dropGrid = { value: new THREE.Vector2(1 / .53, rows / track.length) };
        shader.uniforms.dropCount = { value: rows };
        shader.uniforms.rainTime = material.userData.rainTime ?? { value: 0 };
        shader.uniforms.rainSky = material.userData.rainSky ?? { value: new THREE.Color('#abc2da') };
        shader.uniforms.rainLow = material.userData.rainLow ?? { value: false };
        shader.uniforms.rainProfile = material.userData.rainProfile ?? { value: new THREE.Vector4(0,1,0,.65) };
        shader.fragmentShader = 'uniform vec2 dropGrid; uniform float dropCount, rainTime; uniform vec3 rainSky; uniform bool rainLow; uniform vec4 rainProfile;\n' + shader.fragmentShader;
        detail += rainFilm(paved);
        // Use the final normal, including ripples, for the low-angle sky reflection.
        shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
          if (skyPool > .01) {
            float shallow = 1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.);
            outgoingLight += rainSky * skyPool * shallow * shallow * .16;
          }
          #include <opaque_fragment>`);
      }
    }
    if (verge) {
      shader.uniforms.shoulderEdge = { value: track.shoulderEdge };
      Object.assign(shader.uniforms, material.userData.vergeUniforms ?? {
        lightweight: { value: true }, beddingReady: { value: false }, bedding: { value: null },
      });
      shader.vertexShader = 'varying vec2 vergeXZ;\n' + shader.vertexShader.replace(
        '#include <project_vertex>', '#include <project_vertex>\nvergeXZ = (modelMatrix * vec4(transformed, 1.)).xz;');
      shader.fragmentShader = 'uniform float shoulderEdge; uniform bool lightweight, beddingReady; uniform sampler2D bedding; varying vec2 vergeXZ;\n'
        + shader.fragmentShader.replace('#include <color_fragment>', '');
      detail += vergeBlend(verge);
    }
    surfaceRelief(shader, detail);
    if (material.userData.cloudLight) cloudShade(shader, material.userData.cloudLight, material.userData.cloudNoise, false);
  };
}
