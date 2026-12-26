import type { StageDefinition } from '../content/stages';
import { isMesa, panoramaFor } from './horizon';

export const GRASS_FADE_END = 23;

export function groundCoverFor(stage: StageDefinition) {
  const kind = stage.scenery?.landscape;
  const background = panoramaFor(stage);
  if (stage.flight?.landscape === 'canyon' || isMesa(stage) || background === 'desert' || stage.id.includes('dune')) return 'sand';
  if (stage.offroad === 'mud' || stage.flight?.landscape === 'wetland') return 'marsh';
  if (!kind && stage.surfaceCode === 'SNOW') return 'snow';
  if (kind === 'prairie' || kind === 'fields' || stage.flight) return 'grass';
  if (background === 'autumn' || /amber|maple/.test(stage.id)) return 'autumn';
  return 'woods';
}

export type Floor = ReturnType<typeof groundCoverFor>;

// World-space bands at three different scales. Whole cycles per origin shift
// keep the same patch under a plant after a free-roam tile is recycled.
const cycle = 2 * Math.PI / 4096;
export function growthAt(x: number, z: number) {
  return .5 + .24 * Math.sin((87*x + 53*z)*cycle)
    + .16 * Math.sin((41*x - 173*z)*cycle) + .1 * Math.sin((31*x - 19*z)*cycle);
}

export const groundDrift = `
  vec3 driftField = sin(vec3(87., 41., 31.) * (field.x * (6.283185307 / 4096.))
                      + vec3(53.,-173.,-19.) * (field.y * (6.283185307 / 4096.)));
  float growth = .5 + dot(driftField, vec3(.24, .16, .10));
  vec2 coverWarp = driftField.xy * vec2(1.19, .72) + driftField.z * vec2(1.92, -1.63);
`;

// Linear maps from blender-forest-floor.py. Integer periods per 4096 m keep
// all the debris anchored when the floating origin moves. The low-frequency
// field breaks up repetition without a second sample of the scatter tile.
export function groundCoverShader(kind: Floor, trail: boolean, granite: boolean, inclined = false) {
  const snow = kind === 'snow', sand = kind === 'sand', wet = kind === 'marsh';
  const organic = kind === 'autumn' ? 'vec3(1.67,.66,.21)' : wet ? 'vec3(1.12,.97,.48)' : 'vec3(1.39,.92,.43)';
  const roadMask = !trail ? '1.' : wet
    ? 'smoothstep(4.5,8.,min(abs(roadSection.x),abs(roadSection.z)+12.*(1.-roadSection.w)) + fringeShift)'
    : granite ? 'smoothstep(3.8,6.4,abs(roadSection.x) + fringeShift) * (1.-smoothstep(118.,154.,landscapePosition.y))'
    : 'smoothstep(9.,14.,min(abs(roadSection.x),abs(roadSection.y)) + 1.5*fringeShift)';
  return `
          float bedRelief = 0.;
          if (beddingReady) {
            vec2 bedUV = mat2(448.,248.,-248.,448.) * (field + coverWarp) / 4096.;
            vec3 bed = texture2D(bedding, bedUV).rgb;
            float humus = bed.g - .5 + .46*detailTint + .54*patchTint + .58*(growth-.5);
            float cover = smoothstep(-.25,.16,humus);
            float scatter = smoothstep(.052,.35,bed.b-.5);
            float scree = smoothstep(.064,.32,.5-bed.b);
            float soilEdge = 1. - smoothstep(.02,.14,abs(humus+.07));
            ${trail ? 'float fringeShift = 1.8*(growth-.5) + .77*detailTint + .58*(bed.g-.5);' : ''}
            float outside = ${roadMask};
            float leafMask = outside * scatter * smoothstep(-.42,.24,detailTint-.65*patchTint);
            float mineral = .7*scree + .3*dry;
            vec3 fleck = vec3(1.);
            ${sand ? `
            // Grains drift into shallow lee slopes, exposing a gravel lag.
            fleck = mix(vec3(.79,.68,.55),vec3(1.22,1.15,1.07),cover);
            fleck *= mix(vec3(1.),vec3(.66,.54,.46),mineral);`
            : snow ? `
            fleck = mix(vec3(.78,.86,.98),vec3(1.11,1.09,1.05),cover);
            fleck *= 1. - .51*scree*(1.-cover);`
            : `
            vec3 exposedSoil = ${wet ? 'vec3(.52,.43,.34)' : 'vec3(.91,.65,.49)'};
            vec3 turf = ${wet ? 'vec3(.82,.95,.69)' : 'vec3(.91,1.07,.82)'};
            fleck = mix(vec3(1.), mix(exposedSoil,turf,cover),outside * (1. - .63*dry));
            fleck *= mix(vec3(1.), ${organic}, leafMask*${kind==='grass' ? '.53' : '1.'});
            fleck = mix(fleck,vec3(.83,.79,.77),scree);`}
            float grainLight = 1. + (bed.r-.5)*1.29 - .14*soilEdge + .09*scree;
            ${kind === 'grass' || kind === 'woods' ? `
            // Match the colour of the sward to the actual blade density.
            // Darker root pockets remain when the geometry fades into the turf.
            float lush = smoothstep(.19,.79,growth + .27 * detailTint);
            float thatch = outside * (1. - scree) * smoothstep(-.29,.22,humus + .19);
            vec3 pasture = mix(vec3(1.12,.96,.71), vec3(.62,.86,.68), lush);
            fleck *= mix(vec3(1.), pasture, thatch);
            grainLight *= 1. - .16 * thatch * smoothstep(-.07,.13,.5-bed.r);
            ` : ''}
            float strength = (.37+.63*outside) * (1. - smoothstep(58.,225.,length(vViewPosition)));
            ${inclined ? 'strength *= smoothstep(.42,.87,abs(normalize(groundAxis).y));' : ''}
            diffuseColor.rgb *= mix(vec3(1.),fleck * max(.21,grainLight),strength);
            bedRelief = strength*(.041*(bed.r-.5) + .012*scree + .006*leafMask - .006*soilEdge);
          }`;
}
