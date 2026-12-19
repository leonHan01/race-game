import type { StageDefinition } from '../content/stages';
import { isMesa } from './horizon';

export function groundCoverFor(stage: StageDefinition) {
  const kind = stage.scenery?.landscape;
  if (stage.flight?.landscape === 'canyon' || isMesa(stage) || kind === 'desert' || stage.id.includes('dune')) return 'sand';
  if (stage.offroad === 'mud' || stage.flight?.landscape === 'wetland') return 'marsh';
  if (!kind && stage.surfaceCode === 'SNOW') return 'snow';
  if (kind === 'prairie' || kind === 'fields' || stage.flight) return 'grass';
  if (stage.weather.includes('秋晴') || /amber|maple/.test(stage.id)) return 'autumn';
  return 'woods';
}

type Floor = ReturnType<typeof groundCoverFor>;

// Linear maps from blender-forest-floor.py. Integer periods per 4096 m keep
// all the debris anchored when the floating origin moves. The low-frequency
// field breaks up repetition without a second sample of the scatter tile.
export function groundCoverShader(kind: Floor, trail: boolean, granite: boolean) {
  const snow = kind === 'snow', sand = kind === 'sand', wet = kind === 'marsh';
  const organic = kind === 'autumn' ? 'vec3(1.67,.66,.21)' : wet ? 'vec3(1.12,.97,.48)' : 'vec3(1.39,.92,.43)';
  const roadMask = !trail ? '1.' : wet
    ? 'smoothstep(4.5,8.,min(abs(roadSection.x),abs(roadSection.z)+12.*(1.-roadSection.w)))'
    : granite ? 'smoothstep(3.8,6.4,abs(roadSection.x)) * (1.-smoothstep(118.,154.,landscapePosition.y))'
    : 'smoothstep(9.,14.,min(abs(roadSection.x),abs(roadSection.y)))';
  return `
          float bedRelief = 0.;
          if (beddingReady) {
            vec2 bedUV = mat2(448.,248.,-248.,448.) * field / 4096.;
            vec3 bed = texture2D(bedding, bedUV + vec2(.087*patchTint,.044*detailTint)).rgb;
            float humus = bed.g - .5 + .59*detailTint + .71*patchTint;
            float cover = smoothstep(-.25,.16,humus);
            float scatter = smoothstep(.052,.35,bed.b-.5);
            float scree = smoothstep(.064,.32,.5-bed.b);
            float soilEdge = 1. - smoothstep(.02,.14,abs(humus+.07));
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
            float strength = (.37+.63*outside) * (1. - smoothstep(58.,225.,length(vViewPosition)));
            diffuseColor.rgb *= mix(vec3(1.),fleck * max(.21,grainLight),strength);
            bedRelief = strength*(.041*(bed.r-.5) + .012*scree + .006*leafMask - .006*soilEdge);
          }`;
}
