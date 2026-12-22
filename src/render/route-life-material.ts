import * as THREE from 'three';

// A folded strip with a centre hinge, shoulders and two wing tips. All
// species share these twelve triangles, even the strips of cloth and grass.
export const shapes = {
  LEAF: 0, SEED: 1, FLAKE: 2, SAND: 3, PAPER: 4, BUTTERFLY: 5,
  STEM: 6, FLOWER: 7, MAST: 8, FLAG: 9, RIPPLE: 10, VENT: 11, PENNANT: 12, SIGNAL: 13,
  SWIFT: 14, GOOSE: 15, GULL: 16, HAWK: 17, GLIDER: 18, AIRLINER: 19, KITE: 20, TAIL: 21, LANTERN: 22,
} as const;
export type Shape = typeof shapes[keyof typeof shapes];

export function foldedStrip() {
  const geometry = new THREE.InstancedBufferGeometry();
  const points: number[] = [], index: number[] = [];
  for (const s of [-1, -.59, -.115, 0, .115, .59, 1]) {
    const i = points.length / 3;
    points.push(s, -1, 0, s, 1, 0);
    if (i) index.push(i - 2, i - 1, i, i, i - 1, i + 1);
  }
  geometry.setIndex(index);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return geometry;
}

export function routeLifeMaterial(sky: Record<string, THREE.IUniform>) {
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
    uniforms: {
      clockTime: sky.clockTime, wind: sky.routeWind, night: sky.night, rain: sky.rain,
      sunlight: sky.sunlight, haze: sky.haze, sunDirection: sky.sunDirection,
    },
    defines: { ...shapes },
    vertexShader: `
      uniform float clockTime;
      uniform vec3 wind, sunlight, haze, sunDirection;
      uniform bool night, rain;
      attribute vec4 home;
      attribute vec4 trait;
      attribute vec3 tint;
      varying vec4 ink;
      mat2 turn(float a) {
        float c = cos(a), s = sin(a);
        return mat2(c,s,-s,c);
      }
      void main() {
        int kind = int(trait.x);
        bool farLayer = kind >= SWIFT;
        vec3 anchor = home.xyz;
        float viewRange = length((modelViewMatrix * vec4(anchor, 1.)).xyz);
        float reach = farLayer ? 490. : (kind == RIPPLE ? 220. : 125.);
        float opacity = smoothstep(1.8, 5.5, viewRange) * (1. - smoothstep(reach * .63, reach, viewRange));
        bool living = kind >= SWIFT && kind <= HAWK;
        if (opacity <= .001 || (living && (night || rain)) || (rain && (kind <= SAND || kind == BUTTERFLY || kind >= KITE))) {
          gl_Position = vec4(2., 2., 2., 1.);
          ink = vec4(0.);
          return;
        }
        float s = position.x, v = position.y, a = abs(s), t = .5 + .5 * s;
        float seed = home.w, size = trait.y, yaw = trait.z, n = trait.w;
        float time = clockTime;
        float speed = length(wind.xy);
        vec2 air = wind.xy / max(.01, speed);
        vec2 crosswind = vec2(-air.y, air.x);
        float beat = time * speed;
        float gust = sin(dot(anchor.xz, air) * .15 - beat * 2.2);
        vec3 p = vec3(0.);
        bool indoor = kind >= VENT && kind <= SIGNAL;
        vec3 color = indoor ? tint : tint * (night ? vec3(.14,.20,.31) : rain ? vec3(.56,.66,.77) : mix(vec3(1.), sunlight, .28));
        if (kind <= PAPER) {
          // Separate eddies pick up litter, needles, snow and drifting sand.
          float age = fract(beat * (.109 + n * .058) + seed);
          float roll = age * 6.283 + seed;
          bool ground = kind == SAND || kind == PAPER;
          opacity *= smoothstep(0.,.18,age) * (1. - smoothstep(.77,1.,age));
          anchor.xz += air * (age - .5) * (ground ? 9. : 6.) + crosswind * sin(roll) * .83;
          anchor.y += ground ? .23 + sin(age*3.14159) * (kind == PAPER ? 1.52 : .44) :
            (1. - age) * (kind == FLAKE ? 3.4 : 2.2) + .25 * sin(roll * 2.);
          float blade = kind == PAPER ? .53 : (kind == SAND ? .13 : .59 * (1. - .82*a));
          p = vec3(s, v*blade, .36*a);
          p.yz = turn(roll * 2.) * p.yz;
          p.xz = turn(yaw + roll) * p.xz;
          if (kind == SAND) { p.xz = air * s * 1.65; opacity *= .57; }
          color *= .81 + .32 * cos(roll * 2.);
        } else if (kind == BUTTERFLY) {
          float arc = seed + time * (.92 + .25*n);
          anchor.xz += vec2(sin(arc), .72 * sin(arc * 2.));
          anchor.y += .29*sin(arc*3.) + .11*gust;
          float flap = .94 * sin(arc * 24.);
          p = vec3(s*cos(flap), a*sin(flap), v*(.17 + .58*sin(2.95*a)) + .22*a);
          p.xz = turn(arc) * p.xz;
          color *= 1.26 - .7*a;
          if (night) color = vec3(2.4,2.7,.39) * (.54 + .46*sin(arc*2.));
        } else if (kind == STEM || kind == FLOWER) {
          float bend = .16 + .14*gust + .072*sin(seed + 4.*beat);
          p.xz = air * (t*t*bend) + crosswind * (v*(.042 - .036*t));
          float head = smoothstep(.58,.78,t);
          p.y = t * 1.3 - .19 - t*t*bend*.14;
          p.xz += turn(yaw) * vec2(v*(1. - a)*head*(kind == FLOWER ? 1.36 : .46),0.);
          color = mix(color * vec3(.27,.48,.14), color * 1.22, head);
        } else if (kind == MAST) {
          p.y = 4.1*t - .74;
          p.xz = crosswind * v * .044;
          color *= .71;
        } else if (kind == FLAG) {
          float ripple = sin(t * 8. - beat * 6. + seed);
          p.xz = air * 2.68*t + crosswind * (t * .42 * ripple);
          p.y = 2.71 + .54*v - t*(rain ? .52 : .16) + t*(.18*gust + .12*ripple);
          color *= (.81 + .18*ripple) * (t < .09 ? .57 : 1.);
        } else if (kind == RIPPLE) {
          // Broken bright streaks move across the water, below the gates.
          float flash = .5 + .5 * sin(seed + beat * 1.87);
          anchor.xz += air * sin(beat * .55 + seed) * 1.8;
          p.xz = crosswind * s + air * .13 * (v*(1.-a) + s*s);
          vec3 viewRay = normalize((modelMatrix * vec4(anchor,1.)).xyz - cameraPosition);
          float alignment = max(0., dot(reflect(viewRay, vec3(0.,1.,0.)), sunDirection));
          color *= .78 + flash * (.86 + 3.2 * alignment * alignment);
          if (rain) opacity *= .38;
          opacity *= .74 * flash * flash;
        } else if (kind == VENT || kind == PENNANT) {
          // A fixed top edge, with the free end trailing the ventilation gust.
          float wave = t*sin(seed + 5.7*beat - 4.*t);
          float width = kind == VENT ? .13 : .61*(1.-t);
          p.xz = turn(yaw)*vec2(width*v, .31*wave + .43*t*t);
          p.y = -t * (kind == VENT ? 3.7 : 1.53) + .12*wave;
        } else if (kind == SIGNAL) {
          p.xz = turn(yaw) * vec2(s, .23*v);
          p.y = -.25*(1.-a);
          color *= 1. + 1.5 * smoothstep(.23,.98,sin(time*2.3-seed));
        } else if (kind <= AIRLINER) {
          // Bank around the centre of a thermal. The nose follows the
          // tangent and the outer feathers lag the shoulder on each beat.
          bool plane = kind >= GLIDER;
          float angle = yaw + time * (plane ? .11 : kind == SWIFT ? .38 : .204);
          vec2 radial = vec2(cos(angle),sin(angle));
          vec2 forward = vec2(-radial.y,radial.x);
          float orbit = plane ? 116. : kind == HAWK ? 45. : 29.;
          anchor.xz += radial * (orbit + n) - forward * abs(n) * 1.24;
          anchor.y += sin(angle*2. + seed)*2.5;
          float tip = smoothstep(.53,1.,a);
          float stroke = plane ? 0. : sin(time*(kind == SWIFT ? 12. : 5.3) + seed - tip*.89);
          float glide = kind == HAWK ? .14 : .58;
          float lift = stroke * glide * smoothstep(-.58,.83,sin(angle*3.+seed));
          float chord = plane ? .108 : .21;
          float body = (1. - smoothstep(.0,.115,a))*(plane ? .75 : .35);
          float sweep = kind == AIRLINER ? .49 : kind == GOOSE ? .33 : .21;
          p.xz = radial * s + forward * (v*(body + chord*(1.-.88*tip)) - a*sweep);
          p.y = .21*s + a*(.14+lift) - tip*(plane ? 0. : .19);
          color *= (1. - (plane ? .18 : .65) * tip) * (1. + .34 * s);
          if (night && plane && a > .97) {
            float beacon = smoothstep(.86,1.,sin(time*3.6 + seed));
            color = (s > 0. ? vec3(1.,.11,.04) : vec3(.056,1.,.48)) * (.62 + 1.45*beacon);
          }
        } else if (kind == KITE || kind == TAIL) {
          float sway = sin(seed + beat*.68);
          anchor.xz += air * (5.*sway) + crosswind * (3.*cos(seed + beat*.81));
          anchor.y += 2.6*sway;
          if (kind == KITE) {
            p.xz = crosswind * s + air * (.33*a + .29*v*(1.-a));
            p.y = 1.35*v*(1.-a) + .32*s*sway;
            color *= s > 0. ? .62 : 1.2;
          } else {
            p.y = -1.35 - t*3.3;
            p.xz = crosswind * (.06*v + t*.39*sin(seed + beat*3. - t*6.)) + air * (t*1.1 - .29);
          }
        } else {
          float rise = fract(time*.031 + seed);
          anchor.y += rise * 27.;
          anchor.xz += wind.xy * (rise - .5) * 15.;
          opacity *= smoothstep(0.,.11,rise)*(1.-smoothstep(.77,1.,rise));
          p.xz = turn(yaw) * vec2(s*.82, a*.27);
          p.y = v*(1. - .38*a);
          color = tint * (1.65 + .13*sin(beat*4. + seed)) * (1. - .49*a);
        }
        vec4 eye = modelViewMatrix * vec4(anchor + p*size, 1.);
        float fog = indoor ? 0. : smoothstep(64., reach, viewRange) * (rain ? .84 : .54);
        ink = vec4(mix(color,haze,fog),opacity);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying vec4 ink;
      void main() {
        gl_FragColor = ink;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  material.forceSinglePass = true;
  return material;
}
