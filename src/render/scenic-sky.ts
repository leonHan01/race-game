import { DESK_SUN } from '../content/mini';
import { GRASS_FADE_END, groundCoverShader, groundDrift } from './ground-cover';
import { fadeMountainFog } from './terrain-fog';
import { fujiReflection, mountFuji } from './fuji-lake';
import { fujiUV } from './fuji-panorama';
import { scenicRoute, stageMoods } from './stage-moods';
import { climateFor } from './route-climate';
import { routeLight } from './route-light';
import { weatheredFinish } from './gunma-parts';
import { crossingFinish } from './gunma-crossings';
import { mineralRelief } from './gunma-surfaces';
import { passTile } from './pass-textures';
import { graniteStream } from './granite-water';
import * as THREE from 'three';
import { isMountainPass, type StageDefinition } from '../content/stages';
import type { Weather } from '../settings';
import { climbTrails } from '../simulation/climb-trails';
import { RUT_LEVEL, RUT_UNITS, type MudRuts } from './mud-ruts';
import { cloudShade, cloudTransmission, reliefNormal, surfaceRelief } from './road-surface';
import { PASS_SUN } from './road-shade';
import { noiseField } from './noise-field';
import { rangeHills } from './range-hills';
import { horizonGeometry, panoramaFor, valleyFor, type Panorama, type Valley } from './horizon';
import { bandV, gunmaView, passClouds, type GunmaBand } from './gunma-air';

type Band = Panorama | Valley | GunmaBand;

// One repeatable single-channel field for clouds, terrain and water, shared across stages.
function weatherNoise() {
  const size = 256;
  const field = noiseField(size, 381);
  const texture = new THREE.DataTexture(Uint8Array.from(field, v => Math.min(255, v * 255)), size, size, THREE.RedFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// Keep the existing colour, water and tyre masks in the same coordinate
// frame as the ground normals, even when recycling or rebasing a tile.
function trailSurface(granite: boolean, marsh: boolean) {
  return `
    // Keep the aggregate oblique to the trail, independent of the tyre masks.
    vec2 trailUV = mat2(481., -177., 177., 481.) * landscapePosition.xz / 4096.;
    vec3 groundSample = texture2D(map, trailUV).rgb - .5;
    if (!surfaceReady) groundSample = vec3(0.);
    float pebble = smoothstep(.12, .42, groundSample.r + .42 * groundSample.b);
    float surfaceHeight = .019 * groundSample.r + .029 * groundSample.b + .014 * pebble;
    float surfaceFinish = .96 + .15 * groundSample.r;
    float chips = .82 * groundSample.r + .48 * groundSample.b + .23 * pebble;
    ${marsh ? `
        // Faint older tracks remain under the fresh tyre impressions.
        vec2 soil = landscapePosition.xz;
        float flecks = texture2D(weather, soil / 8.).r - .5;
        float lane = abs(roadSection.z) + 4. * (1. - roadSection.w);
        float rutDist = abs(min(abs(roadSection.x), lane) + .24 * flecks - 1.05);
        float focus = 1. - smoothstep(32., 100., length(vViewPosition));
        float rut = focus * (1. - smoothstep(.19, .39 + fwidth(rutDist), rutDist));
        float lip = focus * (1. - smoothstep(.03, .19, abs(rutDist - .48)));
        float soaked = smoothstep(.48, .91, roadSection.y + .54 * flecks + .16 * rut);
        vec2 rutUV = (soil - rutWindow.xy) / rutWindow.z;
        vec2 border = abs(rutUV - .5);
        float visibleRut = 1. - smoothstep(.4, .5, max(border.x, border.y));
        float imprint = (texture2D(rutMap, rutUV).r * 255. - ${RUT_LEVEL}.) / ${RUT_UNITS}. * visibleRut;
        float groove = smoothstep(.002, .035, imprint) * (.45 + .55 * smoothstep(.03, .36, imprint));
        float ridge = smoothstep(.001, .038, -imprint);
        surfaceHeight = surfaceHeight * (1. - .8 * soaked) - .018 * rut + .009 * lip - imprint;
        // Moisture films collect in low tracks. Freshly displaced earth
        // breaks into rough clumps above the smoother channel.
        float curd = smoothstep(.03,.31,groundSample.r + .64*groundSample.b - .36*flecks);
        float churn = focus * (ridge + lip*.56) * (.32 + .93*curd);
        float silt = soaked * smoothstep(.12,.85,rut + groove + .73*flecks);
        surfaceHeight += .018 * churn - .006 * silt;
        surfaceFinish = mix(surfaceFinish, .31, soaked) + .27 * churn;
        surfaceFinish = mix(surfaceFinish, .19, groove);
        float dryFines = (1. - soaked) * (1. - groove) * churn;
        chips *= 1. - .74 * soaked;` : granite ? `
        // World-space ruts follow the sampled trail even on recycled tiles.
        // Broken edges expose a pale strip of compacted grit beside each rut.
        vec2 trailPos = landscapePosition.xz;
        float grain = texture2D(weather, trailPos / 8.).r - .5;
        float drag = texture2D(weather, trailPos / vec2(4., 32.)).r - .5;
        float cycle = -trailPos.y * .130899694;
        float wander = .14*sin(2.*cycle+.4) + .073*sin(5.*cycle) + .029*cos(11.*cycle);
        float across = roadSection.x - wander + .11 * drag + .08 * grain;
        float offset = abs(across);
        float width = .29 + .16 * grain;
        float rut = abs(offset - 1.04);
        float aa = min(.65, fwidth(across));
        float rutMask = 1. - smoothstep(width - .13, width + .18 + aa, rut);
        float ridge = 1. - smoothstep(.01, .13 + aa, abs(rut - width - .19));
        float dryRoad = smoothstep(-1., 2.3, roadSection.y + grain);
        float focus = 1. - smoothstep(30., 95., length(vViewPosition));
        float worn = dryRoad * focus * (.85 + .44 * drag);
        float basin = smoothstep(.09,.91,roadSection.z + .19*grain + .14*groundSample.r)
                    * (1. - smoothstep(4.,6.,offset));
        float tread = (trailPos.y + .56 * rut + .027 * grain) * 4.;
        float lug = (1. - smoothstep(.08,.52,fwidth(tread))) * worn * rutMask
                  * smoothstep(.19,.81,cos(6.283185307*tread));
        float crumble = smoothstep(-.08,.23,groundSample.b + .37*grain + .48*groundSample.r);
        float spoil = worn * ridge * (.52 + .95 * crumble);
        surfaceHeight = surfaceHeight * (1. - .68*basin) + .018*spoil - .016*worn*rutMask - .009*lug;
        float dryFines = (1. - basin) * spoil;
        chips += .22*spoil;
        surfaceFinish -= .24 * worn * rutMask + .31 * (1. - dryRoad);
        surfaceFinish = mix(surfaceFinish,.23,basin);
        chips *= .72;` : `
        vec2 distanceToRut = abs(abs(roadSection.xy + .19 * groundSample.b) - 1.02);
        float path = min(distanceToRut.x, distanceToRut.y);
        float focus = 1. - smoothstep(35., 105., length(vViewPosition));
        float rut = focus * (1. - smoothstep(.12, .41 + fwidth(path), path));
        float lip = focus * (1. - smoothstep(.012, .18, abs(path - .44)));
        float spill = lip * smoothstep(.01,.31,groundSample.r + .74*groundSample.b);
        float pack = rut * smoothstep(-.2,.26,groundSample.b + .24*groundSample.r);
        surfaceHeight += .024 * lip - .048 * rut + .014 * spill - .006 * pack;
        float dryFines = .56 * spill + .44 * lip;
        chips += .2 * spill - .13 * pack;
        surfaceFinish -= .19 * rut;
        chips += .19 * lip - .35 * rut;`}
    diffuseColor.rgb *= mix(vec3(1.), vec3(1.36,1.06,.62),
      clamp(dryFines * smoothstep(.54, .95, roughness), 0., 1.));
    surfaceHeight += .018 * groundSample.r * groundSample.b;
    diffuseColor.rgb *= vec3(.38,.31,.23) * max(.2, 1. + chips);
  `;
}

function foliageWind(shader: THREE.WebGLProgramParametersWithUniforms, blades: boolean, grass: boolean, crown: boolean) {
  shader.vertexShader = 'uniform float clockTime; uniform bool lightweight;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      ${blades ? `
      vec2 grassRoot = (modelMatrix * instanceMatrix[3]).xz;
      float visibility = 1. - smoothstep(14., ${GRASS_FADE_END.toFixed(1)}, distance(cameraPosition.xz, grassRoot));
      transformed.xz *= visibility;
      transformed.y = min(0., position.y) + max(0., position.y) * visibility;
      transformed.y -= .06 * (1. - visibility);` : ''}
      if (!lightweight) {
        vec2 anchor = (modelMatrix * instanceMatrix[3]).xz;
        float gust = clockTime * 1.6 + dot(anchor, vec2(85., 46.)) * (6.283185307 / 4096.);
        float tip = smoothstep(0., ${blades ? '.34' : grass ? '1.15' : crown ? '10.' : '1.8'}, position.y);
        float flutter = sin(2. * gust + .69 * clockTime + dot(position, vec3(.94, 2.17, .72)));
        float bend = (.78 * sin(gust) + .22 * flutter) * tip * ${blades ? '.065 * visibility' : grass ? '.085' : '.15'};
        vec2 wind = vec2(instanceMatrix[0].x, instanceMatrix[2].x);
        transformed.xz += bend * wind / max(length(wind), .001);
      }
    #endif`);
}

const skyFragment = `
  varying vec3 direction;
  uniform vec3 top, bottom, sunlight, sunDirection, haze;
  uniform float cover, clockTime, phase, valleyMist, rangeHeight, clearPass, rangeParallax, horizonFade;
  uniform vec3 routeWind, passAir;
  // Moon terminator normal in disc space, settlement glow and storm density.
  uniform vec4 skyLight;
  uniform vec4 cloudLight;
  uniform bool gunmaRange, fujiRange;
  ${fujiUV}
  uniform bool aurora, lightweight, night, rain, dust, warmSky, cityClouds;
  uniform sampler2D weather, panorama, valley;
  uniform bool hasPanorama, hasValley, manga;
  // Wrap only the horizontal derivative at the cylindrical seam. Compute
  // gradients before clipping to avoid mip seams along the top of a band.
  vec4 sampleBand(sampler2D bandMap, vec2 uv) {
    vec2 dx = dFdx(uv), dy = dFdy(uv);
    dx.x -= round(dx.x);
    dy.x -= round(dy.x);
    return uv.y > 0. && uv.y < 1. ? textureGrad(bandMap, uv, dx, dy) : vec4(0.);
  }
  // Receiver positions at representative distances in the two DEM layers.
  // Leave part of the baked irradiance intact for diffuse skylight.
  float ridgeShadow(vec3 ray, float metres) {
    vec2 point = (cameraPosition.xz + ray.xz * metres) / 4096.;
    // The silhouette mask is non-uniform, so use explicit mip levels.
    float field = textureLod(weather, point + cloudLight.xy, metres / 9200.).r;
    return cloudLight.z * smoothstep(.37, .68, field + cloudLight.w);
  }
  void main() {
    bool mountainDay = passAir.x > 0.;
    vec3 d = normalize(direction);
    float h = max(d.y, 0.);
    float sun = clamp(dot(d, sunDirection), 0., 1.);
    float sunset = warmSky ? 1. : 0.;
    // Keep the warm band low, especially when most of the view is above red rock.
    float gradient = smoothstep(0., (dust ? .69 : .84) - .24 * clearPass, sqrt(h));
    vec3 sky = mix(bottom, top, gradient);
    if (mountainDay) {
      // Longer paths through the atmosphere desaturate the lower sky.
      // Blend warm aerosol scattering only into the sunward sector.
      float path = 1. / (.09 + h) - 1. / 1.09;
      vec3 transmittance = exp(-vec3(1.31, 1.08, .83) * passAir.x * path);
      vec3 horizon = mix(haze, bottom, .12 + .66 * pow(sun, 4.));
      sky = mix(horizon, top, transmittance);
    } else if (!night && !rain && !aurora) {
      sky += vec3(.085, .12, .14) * (4. * gradient * (1. - gradient)) * (1. - sun) * (1. - .63 * clearPass);
    }
    vec2 drift = routeWind.xy * clockTime * .002;
    vec2 uv = d.xz * 0.19 / (h + 0.16) + phase - drift;
    // Along the solar ray this projects to exactly the cloudLight offset
    // used on the road, trunks and hills. A tile spans 4096 metres.
    if (mountainDay) uv += cameraPosition.xz / 4096.;
    float density = texture2D(weather, uv).r;
    float lightPath = 0.;
    if (!lightweight) {
      vec2 wisps = uv * 3.7 - drift.yx * .7;
      density += (texture2D(weather, wisps).r - .5) * .29;
      float fray = texture2D(weather, wisps * 3.13 + density * .11).r - .5;
      density += fray * (mountainDay ? .19 - .12 * smoothstep(.44, .68, density + cover) : .105);
      // Integrate the bank between this patch of vapour and the sun.
      // The short steps pick up silver edges, the long ones shade the bases.
      vec2 toLight = sunDirection.xz * (.19 / (.16 + sunDirection.y)) - d.xz * (.19 / (h + .16));
      for (int i = 1; i <= 5; i++) {
        float t = float(i) * .2;
        float column = texture2D(weather, uv + toLight * (.18 * t * t)).r;
        lightPath += .2 * smoothstep(.44, .67, column + cover - .13 * t);
      }
    }
    float cloud = smoothstep(.46, .64, density + cover) * smoothstep(.045, .21, h);
    if (mountainDay) {
      float depth = max(0., density + cover - .416);
      cloud = (1. - exp(-53. * depth * depth)) * smoothstep(.012, .15, h);
    }
    float rim = 0.;
    if (!lightweight) {
      // Compare adjacent densities towards the sun to light the edge of the bank.
      vec2 delta = (sunDirection.xz - d.xz) * .023;
      float interior = texture2D(weather, uv + delta).r;
      rim = smoothstep(.008, .13, density - interior);
      vec2 upper = (uv + drift * .57) * vec2(1.37, 4.2);
      if (mountainDay) {
        // Less parallax at high altitude. Shear the thin upper deck
        // independently from the sunlit tops of the lower cumulus.
        upper = (uv - cameraPosition.xz * (.79 / 4096.) + drift * .62) * vec2(1.18, 6.8);
        upper.y += .49 * upper.x;
      }
      float cirrus = texture2D(weather, upper + .13 + density * .08).r;
      if (!night && !rain && !aurora) {
        sky = mix(sky, mix(vec3(1.), sunlight, sun), (mountainDay ? passAir.z : .28) * smoothstep(.53, .77, cirrus) * smoothstep(.08, .32, h));
      }
    }
    vec3 shade = mix(top, bottom, .55) * .67;
    vec3 edge = mix(vec3(1.), sunlight, 0.56 + sun * 0.35);
    vec3 vapor = mix(edge, shade, smoothstep(0.57, 0.84, density + cover));
    if (rain) {
      vapor = mix(bottom, top, smoothstep(0.35, 0.8, density)) * 0.86;
      if (!lightweight) {
        // Backlit breaks in the cloud deck over a darker moving rain front.
        float opening = (1. - lightPath) * (1. - smoothstep(.33, .65, density));
        float curtain = smoothstep(.38, .76, density + .19*lightPath);
        vapor *= 1. - curtain * (.16 + .18 * skyLight.w);
        vapor += (night ? bottom : mix(bottom,vec3(1.),.36)) * opening
          * (.17 + .69*sun*sun) * (1.12 - .52*skyLight.w);
      }
    } else if (night) {
      // Stereographic projection keeps the star field continuous across the horizon.
      if (!lightweight) {
        vec2 grid = d.xz * 98. / (1. + h);
        vec3 seed = fract(floor(grid).xyx * vec3(.1031, .1030, .0973));
        seed += dot(seed, seed.yzx + 33.33);
        float star = fract((seed.x + seed.y) * seed.z);
        vec2 offset = fract(seed.xy * 13.1) * .58 + .21;
        vec3 tint = mix(vec3(.52,.74,1.), vec3(1.,.82,.6), fract(seed.z * 17.));
        float point = length(fract(grid) - offset);
        float visibility = smoothstep(.055, .32, h) * (1. - .78 * skyLight.z);
        sky += tint * smoothstep(.944, 1., star) * (1. - smoothstep(0., .12, point)) * visibility;
        // Project the moon onto its own tangent plane. Darker basalt patches
        // and a cool limb keep the disc legible after tone mapping.
        vec3 east = normalize(cross(vec3(0.,1.,0.), sunDirection));
        vec2 face = vec2(dot(d, east), dot(d, cross(sunDirection, east))) * 30.;
        float radius = length(face);
        float maria = texture2D(weather, face * .14 + .43).r;
        float moon = (1. - smoothstep(.96, 1., radius)) * step(.99, sun);
        float depth = sqrt(max(0., 1. - radius * radius));
        float lit = smoothstep(-.035,.035, dot(vec2(face.x,depth),skyLight.xy));
        vec3 terrain = mix(sunlight, vec3(1.,.98,.9), .53) * (.52 + 1.82 * depth)
                     * (.48 + .7 * smoothstep(.36, .63, maria));
        sky = mix(sky, mix(sunlight * .054, terrain, lit), moon);
        float halo = max(0., 1. - abs(radius - 2.8) * 1.69);
        sky += sunlight * halo * halo * .073 * smoothstep(.994,1.,sun) * routeWind.z;
      } else {
        sky += sunlight * 2.5 * smoothstep(.9994, .99955, sun);
      }
      sky += sunlight * (.09 * pow(sun, 32.) + .19 * pow(sun, 490.));
      vapor = shade + sunlight * (0.012 + 0.08 * pow(sun, 15.)) * (.76 + .24 * skyLight.y);
    } else if (mountainDay) {
      ${passClouds}
    } else {
      vapor += sunlight * rim * (.28 + .72 * pow(sun, 6.));
      sky += sunlight * (.24 * pow(sun, 8.) + .74 * pow(sun, 185.) + 4. * smoothstep(.99969, .99985, sun));
    }
    if (!lightweight && !night && !aurora && !mountainDay) {
      if (rain) {
        vapor *= 1.19 - .42 * lightPath + .26 * rim;
      } else {
        vec3 shadowTint = mix(vec3(.49,.65,.87), vec3(.66,.46,.64), sunset);
        vapor *= mix(vec3(1.13), shadowTint, lightPath);
        float lining = (1. - lightPath) * (.32 + .68 * rim) * pow(sun, 10.);
        vapor += sunlight * lining * (1.6 + .9 * sunset);
        // The existing cloud path gives the sunlight a broken edge.
        float gap = (1. - lightPath) * smoothstep(.32,.67,density + cover);
        sky += sunlight * gap * (1. - cloud) * (.16 + .33 * sunset) * sun * sun;
        // Warm low haze and cool upper layers stay distinct at dusk.
        sky += vec3(.54,.17,.07) * sunset * pow(sun, 3.) * (1. - smoothstep(.09,.48,h));
        sky += sunlight * pow(sun, 1050.) * 1.35;
      }
    }
    sky = mix(sky, vapor, cloud * (lightweight ? .91 : .98));
    if (cityClouds && !lightweight) {
      float layer = texture2D(weather, d.xz * .85 + vec2(0., h * 1.3) - drift * 1.34).r;
      float edgeHeight = .23 + .28 * (layer - .5);
      float ceiling = smoothstep(.015, .17, h) * (1. - smoothstep(edgeHeight, edgeHeight + .21, h));
      sky = mix(sky, vec3(.036, .068, .117) * (.47 + layer), .8 * ceiling);
    }
    if (night && !lightweight) {
      // Light from the waterfront and stadiums returns from low clouds.
      float dome = (1. - smoothstep(.015, .36, h)) * skyLight.z;
      sky += bottom * dome * (.19 + .65 * cloud + (rain ? .49 : .0)) * (.44 + density);
    }
    if (dust) {
      float sand = texture2D(weather, d.xz * .37 + vec2(h * .22, 0.) - drift * 1.14).r;
      float bank = 1. - smoothstep(.035, .24, h + .19 * (.5 - sand));
      sky = mix(sky, mix(haze, bottom, sand) + sunlight * pow(sun, 8.) * .26, bank * .56);
    }
    if (aurora) {
      float fold = texture2D(weather, d.xz * 0.32 + clockTime * 0.002).r;
      float band = h - (0.19 + 0.48 * fold);
      float veil = smoothstep(-0.035, 0., band) * (1. - smoothstep(0., 0.29, band));
      float rays = texture2D(weather, d.xz / max(0.3, length(d.xz)) * 2.7 + clockTime * 0.004).r;
      sky += mix(vec3(0.06, 0.84, 0.55), vec3(0.45, 0.18, 0.75), smoothstep(0., 0.17, band)) * rays * veil;
    }
    // Low-angle light scatters below the cloud deck, fading towards the opposite horizon.
    if (warmSky && !mountainDay) {
      float glow = pow(sun, 4.) * (1. - smoothstep(.015, .36, h));
      sky = mix(sky, vec3(1.58, .49, .19), .38 * glow);
    }
    vec3 lowAir = haze;
    if (mountainDay) lowAir = mix(haze, bottom, passAir.y * pow(sun, 3.));
    sky = mix(lowAir, sky, smoothstep(0., mountainDay ? .048 : .09, h));
    bool showValley = hasPanorama && hasValley;
    float elevation = asin(clamp(d.y, -1., 1.));
    float azimuth = atan(d.x, -d.z) * .15915494 + (gunmaRange ? 0. : phase);
    float lateral = dot(cameraPosition.xz, vec2(-d.z, d.x));
    // The high passes look down onto the lake. Distant summits only shift
    // a fraction as much as the foothills during the descent.
    float descent = (showValley || gunmaRange) ? clamp(cameraPosition.y / 5300., 0., .10) : 0.;
    float altitude = elevation + .39 * descent;
    if (hasPanorama) {
      float farV = gunmaRange ? ${bandV('far', 'altitude')} : altitude * 1.567 / rangeHeight;
      vec2 rangeUV = fujiRange ? fujiUV(d, altitude, rangeParallax)
                              : vec2(azimuth + lateral * rangeParallax, farV);
      vec4 range = sampleBand(panorama, rangeUV);
      vec3 slopes = range.rgb;
      if (night) slopes *= vec3(.052, .094, .20);
      else if (rain) slopes *= vec3(.55, .68, .82);
      else if (aurora) slopes *= vec3(.32, .39, .64);
      else if (mountainDay) {
        if (!lightweight && range.a > 0.) slopes *= 1. - .37 * ridgeShadow(d, 12300.);
        slopes = mix(slopes, lowAir, passAir.y * pow(sun, 5.));
      } else {
        slopes *= mix(vec3(1.), vec3(.69, .79, .92), clearPass * (1. - smoothstep(.45, .88, slopes.b)));
        slopes += sunlight * (.035 * pow(sun, 13.) + .075 * pow(sun, 90.));
      }
      float mist = (rain ? .58 : .018) + .05 * cloud;
      // Moving pockets of haze catch light between the far skyline and
      // the nearer trees. Reuse the cloud samples instead of a full-screen pass.
      if (!lightweight && !manga && !rain) {
        float bankHeight = .074 + .16 * routeWind.z + .23 * (density - .5);
        float pockets = 1. - smoothstep(.0, .12, abs(altitude - bankHeight));
        float veil = routeWind.z * pockets * smoothstep(.25, .74, density);
        mist += veil * (night ? .24 : .48);
        // Long, broken cloud banks below Fuji's snowfields. Keep the
        // upper slopes clear and let the lower forest emerge underneath.
        if (fujiRange) {
          float layer = altitude - .083 + .04 * (density - .5) + .009 * d.x;
          float wisp = 1. - smoothstep(.001, .018, abs(layer));
          mist += wisp * smoothstep(.36, .65, density) * (night ? .23 : .57);
        }
        if (!night && !aurora) slopes += sunlight * veil * (.038 + .24 * sun * sun * (1. - lightPath));
      }
      if (rain && !lightweight) {
        // Uneven rain shafts obscure the distant peaks, leaving nearby corners clear.
        vec2 curtain = d.xz * 1.32 + vec2(h * .18, phase) - drift * 1.22;
        mist += .26 * smoothstep(.39, .68, texture2D(weather, curtain).r)
          * (1. - smoothstep(.09, .38, h));
      }
      // Both painted bands share the sky depth. Bleach the peaks more
      // than the nearer tree line before compositing the two silhouettes.
      if (manga) mist = mix(mist, 1., night ? .12 : .24);
      float bank = 1. - smoothstep(.012, .19, h + .045 * (density - .5));
      slopes = mix(slopes, lowAir, min(.94, mist + valleyMist * bank * .42));
      float fade = gunmaRange ? smoothstep(-.115, -.065, altitude) : smoothstep(.0, horizonFade * .73, altitude);
      sky = mix(sky, slopes, range.a * fade);
    }
    if (showValley) {
      // Tangential camera travel gives the nearer tree line continuous
      // parallax through hairpins without adding any meshes or draw calls.
      float travel = gunmaRange ? lateral * rangeParallax * 3.2 : lateral / 52000.;
      float v = gunmaRange ? ${bandV('near', 'elevation + descent')} : .39 + (elevation + descent) * 2.75;
      vec4 valleyView = sampleBand(valley, vec2(azimuth + travel, v));
      vec3 foothills = valleyView.rgb;
      if (night) foothills *= vec3(.052, .094, .20);
      else if (rain) foothills *= vec3(.55, .68, .82);
      else if (mountainDay) {
        if (!lightweight && valleyView.a > 0.) foothills *= 1. - .63 * ridgeShadow(d, 3200.);
        foothills = mix(foothills, lowAir, .4 * passAir.y * pow(sun, 5.));
      } else foothills += sunlight * .052 * pow(sun, 10.);
      float veil = smoothstep(.02, .88, v + .18 * (density - .5));
      float mist = (rain ? .47 : .014) + valleyMist * (.06 + .24 * veil) * (1. - .66 * clearPass);
      if (manga) mist = mix(mist, 1., .055);
      // A separate ribbon of mist sits behind the near terrain. It follows
      // the valley elevation, never the road or the driver's line of sight.
      if (!lightweight) {
        float folds = texture2D(weather, d.xz * .73 + vec2(0., v * .36) - drift * .63).r;
        float ribbon = 1. - smoothstep(.025, .22, abs(v - .41 + .26 * (folds - .5)));
        if (gunmaRange) {
          float layer = elevation + descent + .014 + .104 * (folds - .5) + .052 * (density - .5);
          ribbon = (1. - smoothstep(.004, .041 + .046 * routeWind.z, abs(layer)))
                 * smoothstep(.22, .66, folds + .14 * routeWind.z);
        }
        mist += ribbon * valleyMist * (.38 + .5 * folds);
      }
      sky = mix(sky, mix(foothills, lowAir, min(.93, mist)), valleyView.a * smoothstep(0., .21, v));
    }
    gl_FragColor = vec4(sky, 1.);
    #include <tonemapping_fragment>
    // Three applies scene fog after tone mapping. Match it at the horizon.
    float floorFade = showValley ? smoothstep(-.14, -.068, elevation + descent) : smoothstep(0., horizonFade, h);
    gl_FragColor.rgb = mix(haze, gl_FragColor.rgb, floorFade);
    #include <colorspace_fragment>
  }`;

export class ScenicSky extends THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  readonly cloudLight = { value: new THREE.Vector4(), scale: { value: 1 } };
  private cloudStrength = 0;
  private hills?: ReturnType<typeof rangeHills>;
  private fuji?: THREE.Mesh;
  private bands: Partial<Record<'panorama' | 'valley', { name: Band, texture: THREE.Texture }>> = {};
  private groundTile?: THREE.Texture;
  private mossyStone?: ReturnType<typeof passTile>;
  private stoneHeight?: ReturnType<typeof passTile>;
  private cascadeTile?: THREE.Texture;
  private currentTile?: THREE.Texture;
  private readonly currentReady = { value: false };
  private readonly flowMap = { value: null as THREE.Texture | null };
  private readonly conifers = { value: null as THREE.Texture | null };
  private readonly needlesReady = { value: false };
  private needleAtlas?: THREE.Texture;
  private beddingTile?: THREE.Texture;
  private readonly beddingReady = { value: false };
  private grassAtlas?: THREE.Texture;
  private readonly grassReady = { value: false };
  private readonly grasses = { value: null as THREE.Texture | null };
  private branchAtlas?: THREE.Texture;
  private readonly leavesReady = { value: false };
  private readonly leaves = { value: null as THREE.Texture | null };
  private readonly detailReady = { value: false };
  needsPaint = false;
  private ridges = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({
    vertexColors: true, fog: false, depthWrite: false,
  }));

  constructor() {
    const weather = weatherNoise();
    super(new THREE.SphereGeometry(5800, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, haze: { value: new THREE.Color() },
        sunlight: { value: new THREE.Color() }, sunDirection: { value: new THREE.Vector3() },
        panorama: { value: null }, hasPanorama: { value: false }, rangeHeight: { value: 1 }, manga: { value: false },
        rangeParallax: { value: 0 }, horizonFade: { value: .045 },
        gunmaRange: { value: false }, fujiRange: { value: false }, passAir: { value: new THREE.Vector3() },
        routeWind: { value: new THREE.Vector3(-1, 0, 0) },
        skyLight: { value: new THREE.Vector4(0, 1, 0, 0) },
        valley: { value: null }, hasValley: { value: false }, clearPass: { value: 0 },
        valleyMist: { value: 0 }, cover: { value: 0 }, phase: { value: 0 }, clockTime: { value: 0 }, weather: { value: weather },
        cityClouds: { value: false }, warmSky: { value: false }, dust: { value: false }, aurora: { value: false }, lightweight: { value: false }, night: { value: false }, rain: { value: false },
      },
      vertexShader: `varying vec3 direction;
        void main() { direction = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: skyFragment,
    }));
    this.material.uniforms.cloudLight = this.cloudLight;
    this.material.addEventListener('dispose', () => {
      weather.dispose();
      this.releaseUnusedTiles();
      this.setBand('panorama', undefined);
      this.setBand('valley', undefined);
    });
    // Fill only the sky pixels left after opaque scenery has written depth.
    this.renderOrder = 10; this.ridges.renderOrder = 11; this.add(this.ridges);
  }

  // Only the active range is resident. The mesh horizon doubles as a loading
  // and offline fallback. Late responses must never replace a newer selection.
  private setBand(slot: 'panorama' | 'valley', name: Band | undefined) {
    if (this.bands[slot]?.name === name) return;
    this.bands[slot]?.texture.dispose();
    delete this.bands[slot];
    const u = this.material.uniforms;
    const ready = slot === 'panorama' ? u.hasPanorama : u.hasValley;
    u[slot].value = null;
    ready.value = false;
    if (slot === 'panorama') this.ridges.visible = true;
    if (!name || typeof Image === 'undefined') return;
    const pending = new THREE.TextureLoader().load((import.meta.env?.BASE_URL ?? '/') + 'scenery/' + name + '.webp', texture => {
      if (texture !== this.bands[slot]?.texture) return;
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = THREE.RepeatWrapping;
      u[slot].value = texture;
      ready.value = true;
      if (slot === 'panorama') this.ridges.visible = false;
      if (name === 'fuji') this.releaseFujiFallback();
      this.needsPaint = true;
    }, undefined, () => {
      if (pending === this.bands[slot]?.texture) this.setBand(slot, undefined);
    });
    this.bands[slot] = { name, texture: pending };
  }

  private releaseFujiFallback() {
    if (this.fuji) {
      this.remove(this.fuji);
      this.fuji.geometry.dispose();
      this.fuji = undefined;
    }
  }

  configure(stage: StageDefinition, sun: THREE.DirectionalLight, ambient: THREE.HemisphereLight,
    { night, rain }: Weather = { night: false, rain: false }) {
    this.visible = !stage.venue;
    const { theme, weather, venue } = stage;
    const route = scenicRoute(stage);
    this.releaseFujiFallback();
    const mood = route && stageMoods[route];
    const air = climateFor(stage);
    const light = routeLight(stage, { night, rain });
    const wind = this.material.uniforms.routeWind.value;
    if (air) wind.set(Math.cos(air.bearing) * air.speed, Math.sin(air.bearing) * air.speed, air.haze);
    else wind.set(-1, 0, 0);
    const pass = isMountainPass(stage);
    const granite = stage.id === 'granite-pass';
    const range = panoramaFor(stage);
    const landscape = stage.scenery?.landscape;
    const hills = stage.id === 'open-range' ? landscape : undefined;
    if (hills && !this.hills) {
      this.hills = rangeHills(this.material.uniforms);
      this.add(this.hills.mesh);
    }
    this.hills?.configure(hills);
    const u = this.material.uniforms;
    u.skyLight.value.set(Math.sin(light.angle), Math.cos(light.angle), light.lights, light.storm);
    const view = gunmaView(stage);
    const daylight = !night && !rain ? view?.light : undefined;
    u.gunmaRange.value = !!view;
    u.fujiRange.value = range === 'fuji';
    if (daylight) u.passAir.value.set(daylight.extinction, daylight.glow, daylight.cirrus);
    else u.passAir.value.set(0, 0, 0);
    this.cloudLight.scale.value = daylight ? .25 : 1;
    this.setBand('panorama', view ? `gunma/${view.id}-far` : range);
    this.setBand('valley', view ? `gunma/${view.id}-near` : valleyFor(stage, range));
    this.cloudStrength = 0;
    this.cloudLight.value.z = 0;
    if (venue) {
      ambient.color.set(venue.light); ambient.groundColor.set(theme.ground); ambient.intensity = 1.8;
      this.material.uniforms.night.value = false;
      this.material.uniforms.rain.value = false;
      if (mood) ambient.color.lerp(new THREE.Color(mood.sun), .38);
      sun.color.set(venue.light); sun.intensity = 1.9; sun.position.set(15, 60, 20);
      if (venue.kind === 'desk') {
        ambient.color.set('#dceafb'); ambient.intensity = 1.34;
        sun.position.copy(DESK_SUN); sun.intensity = 2.85;
      }
      u.sunlight.value.copy(sun.color);
      u.sunDirection.value.copy(sun.position).normalize();
      u.haze.value.set(theme.fog);
      return { sky: theme.sky, horizon: theme.horizon, fog: theme.fog, light };
    }
    ambient.intensity = 2.5;
    const dust = landscape === 'wasteland';
    const warm = dust || landscape === 'fields' || (!landscape && (stage.id === 'akina' || stage.id === 'myogi')) || /夕照|落日|晚霞|晨光|黄昏/.test(weather);
    const overcast = !landscape && /阴|多云|山雾/.test(weather);
    const aurora = !landscape && stage.id === 'aurora-ring' && !rain;
    if (!night && !rain && !aurora) this.cloudStrength = range === 'desert' || dust ? .12 : overcast ? .22 : .43;
    // A 22 km skyline moves more slowly than the nearer pass. Free roam
    // rebases the camera, so only its world-aligned geometry supplies motion.
    u.rangeParallax.value = stage.freeRoam ? 0 : 1 / (2 * Math.PI * 22000);
    u.horizonFade.value = range === 'coast' || range === 'fuji' ? .019 : range === 'prairie' ? .045 : .036;
    u.rangeHeight.value = stage.coaster && !landscape ? .62 : stage.flight ? .72
      : pass && range === 'mountains' ? .68 : range === 'wasteland' ? .85 : pass ? .9 : 1;
    u.night.value = night;
    u.cityClouds.value = stage.city === 'gotham';
    u.rain.value = rain;
    u.warmSky.value = warm && !night && !rain;
    u.clearPass.value = !pass || night || rain || overcast ? 0 : warm || range === 'wasteland' ? .32 : 1;
    u.dust.value = (dust || stage.id === 'bahrain') && !rain && !night;
    u.valleyMist.value = granite ? .46 : !pass ? 0 : rain ? .79
      : stage.id === 'mist-descent' && !landscape ? .7 : overcast ? .51 : dust || landscape === 'desert' ? .16 : .24;
    if (daylight) {
      u.clearPass.value = daylight.clarity;
      u.valleyMist.value = daylight.mist;
    }
    let seed = 0;
    for (const char of stage.id) seed = (Math.imul(seed, 31) + char.charCodeAt(0)) >>> 0;
    u.phase.value = (seed % 997) / 997;
    u.cover.value = aurora ? -0.12 : overcast ? 0.18 : /薄云|高云|雨后/.test(weather) ? 0.06 : /干/.test(weather) ? -0.12 : -0.035;
    if (landscape) u.cover.value = { prairie: .018, fields: -.07, mountains: -.025, desert: -.21, wasteland: -.09 }[landscape];
    u.cover.value -= .07 * u.clearPass.value;
    u.aurora.value = aurora;
    u.top.value.set(theme.sky).lerp(new THREE.Color(aurora ? '#142345' : warm ? '#535988' : '#357bb7'), aurora ? 0.94 : landscape ? .12 : overcast ? 0.08 : 0.46);
    if (u.clearPass.value) u.top.value.lerp(new THREE.Color('#155ba7'), .46 * u.clearPass.value);
    u.bottom.value.set(theme.horizon);
    if (warm && !dust) u.bottom.value.lerp(new THREE.Color('#ffae79'), .74);
    if (!warm && !overcast && !aurora) u.top.value.lerp(new THREE.Color('#1d68ad'), .28);
    if (aurora) u.bottom.value.set('#817eac');
    const fog = night || rain ? '#' + light.fog.getHexString()
      : pass && landscape === 'prairie' ? '#afc9d2' : daylight?.fog ?? theme.fog;
    u.haze.value.set(fog);
    sun.position.copy(light.direction).multiplyScalar(560);
    sun.color.set(dust ? '#ffae65' : aurora ? '#bdd5ff' : warm ? '#ffbc83' : overcast ? '#e4efff' : '#ffe5bc');
    sun.intensity = aurora ? 1.45 : overcast ? 2.15 : warm ? 4.45 : 4.05;
    if (!aurora && !overcast) ambient.intensity = warm ? 2.04 : 2.18;
    ambient.color.set(aurora ? '#a4beee' : warm ? '#e7e1fa' : '#dcecff');
    ambient.groundColor.set(theme.ground).multiplyScalar(0.65);
    if (night || rain) {
      u.cover.value = rain ? .16 + .26 * light.storm : -.23 + .21 * light.haze;
      u.top.value.copy(light.sky);
      u.bottom.value.copy(light.horizon);
      sun.color.copy(night ? light.moon : light.cloud).lerp(new THREE.Color('#e7f2ff'), night ? .14 : .51);
      sun.intensity = night ? (rain ? .43 - .15 * light.storm : .52 + .41 * light.moonLit)
        : 1.42 - .85 * light.storm;
      ambient.color.set(night ? '#839ed0' : '#d5e2ef').lerp(night ? light.moon : light.cloud, night ? .13 : .34);
      ambient.groundColor.set(night ? '#293454' : '#656d75').lerp(light.fog, .31);
      ambient.intensity = night ? 1.03 + .12 * light.lights + (rain ? .07 : 0) : 2.38 - .19 * light.storm;
    }
    if (daylight) {
      this.cloudStrength = daylight.shadow;
      u.cover.value = daylight.cover;
      u.top.value.set(daylight.top);
      sun.color.set(daylight.sun);
      u.bottom.value.set(daylight.horizon);
      ambient.color.set(daylight.shade);
      sun.intensity = daylight.direct;
      ambient.intensity = daylight.diffuse;
    }
    if (mood && !night && !rain) {
      u.top.value.set(mood.sky);
      u.bottom.value.set(mood.horizon);
      u.cover.value = mood.cover;
      sun.color.set(mood.sun);
      ambient.color.lerp(new THREE.Color(light.colors.fill), .64);
      if (!aurora) {
        sun.intensity *= 1.09 - .22 * light.haze;
        ambient.intensity *= .96 + .12 * light.haze;
        this.cloudStrength *= .76 + .55 * light.haze;
      }
    }
    if (!night && !rain && stage.id === 'bahrain') {
      u.top.value.set('#695e93');
      u.bottom.value.set('#ff975c');
      ambient.color.set('#c4bce8');
    }
    if (!night && !rain && stage.id === 'kelo') {
      u.top.value.set('#657fa2');
      u.bottom.value.set('#cedee8');
      sun.color.set('#f9e8d6');
      sun.intensity = 2.92;
      ambient.color.set('#b6d1f2');
    }
    if (!night && !rain && stage.id === 'pine' && landscape === 'mountains') {
      u.rangeHeight.value = 1.21;
      u.top.value.set('#326b9d');
      u.bottom.value.set('#dceef5');
      ambient.color.set('#c8e2f5');
    }
    if (stage.city === 'gotham') u.cover.value = rain ? .39 : .16;
    if (pass) sun.position.set(PASS_SUN.x, PASS_SUN.y, PASS_SUN.z);
    u.sunDirection.value.copy(sun.position).normalize(); u.sunlight.value.copy(sun.color);
    if (rain) u.sunlight.value.multiplyScalar(.14 - .086 * light.storm);
    else if (night) u.sunlight.value.multiplyScalar(.62 + .38 * light.moonLit);
    this.ridges.geometry.dispose();
    this.ridges.geometry = horizonGeometry(stage, seed, u.sunDirection.value, u.haze.value, { night, rain });
    if (range === 'fuji' && !u.hasPanorama.value) {
      // Retain the vertex-coloured cone while loading or if the image fails.
      this.fuji = new THREE.Mesh(mountFuji(u.sunDirection.value, u.haze.value, { night, rain }), this.ridges.material);
      this.fuji.name = 'mount-fuji';
      this.fuji.renderOrder = this.ridges.renderOrder + 1;
      this.add(this.fuji);
    }
    return { sky: '#' + u.top.value.getHexString(), horizon: '#' + u.bottom.value.getHexString(), fog, light };
  }

  // The depth pass needs the same gust and cutout as the visible sprays.
  // Sampling alpha explicitly avoids casting a solid rectangular card.
  crownDepth(material: THREE.Material) {
    const spruce = !!material.userData.conifers;
    const { clockTime, lightweight } = this.material.uniforms;
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depth.customProgramCacheKey = () => spruce ? 'spruce-depth' : 'broadleaf-depth';
    depth.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { clockTime, lightweight,
        crownAtlas: spruce ? this.conifers : this.leaves,
        crownReady: spruce ? this.needlesReady : this.leavesReady });
      foliageWind(shader, false, false, true);
      shader.vertexShader = 'varying vec2 crownUV;\n' + shader.vertexShader.replace(
        '#include <uv_vertex>', '#include <uv_vertex>\ncrownUV = uv;');
      shader.fragmentShader = 'uniform sampler2D crownAtlas; uniform bool crownReady; varying vec2 crownUV;\n'
        + shader.fragmentShader.replace('#include <map_fragment>', `
          if (!crownReady || texture2D(crownAtlas, crownUV).a < ${spruce ? '.34' : '.35'}) discard;
          ${spruce ? '' : `vec2 twig = fract(crownUV * 2.);
          if (crownUV.y < .5 && abs(twig.y - .5) < .021 && twig.x > .64) discard;`}`);
    };
    return depth;
  }

  /** Bind a complete stage before retiring textures no longer in use. */
  bindSurfaces(materials: Iterable<THREE.MeshStandardMaterial | THREE.MeshLambertMaterial>) {
    const used = new Set<THREE.Texture>();
    for (const material of materials) this.bindSurface(material, used);
    this.releaseUnusedTiles(used);
  }

  private releaseUnusedTiles(used = new Set<THREE.Texture>()) {
    if (this.currentTile && !used.has(this.currentTile)) {
      this.currentTile.dispose();
      this.currentTile = undefined;
      this.currentReady.value = false;
    }
    if (this.cascadeTile && !used.has(this.cascadeTile)) {
      this.cascadeTile.dispose();
      this.cascadeTile = undefined;
      this.flowMap.value = null;
    }
    if (this.stoneHeight && !used.has(this.stoneHeight.map)) {
      this.stoneHeight.map.dispose();
      this.stoneHeight = undefined;
    }
    if (this.mossyStone && !used.has(this.mossyStone.map)) {
      this.mossyStone.map.dispose();
      this.mossyStone = undefined;
    }
    if (this.groundTile && !used.has(this.groundTile)) {
      this.groundTile.dispose();
      this.groundTile = undefined;
      this.detailReady.value = false;
    }
    if (this.beddingTile && !used.has(this.beddingTile)) {
      this.beddingTile.dispose();
      this.beddingTile = undefined;
      this.beddingReady.value = false;
    }
    if (this.grassAtlas && !used.has(this.grassAtlas)) {
      this.grassAtlas.dispose();
      this.grassAtlas = undefined;
      this.grasses.value = null;
      this.grassReady.value = false;
    }
    if (this.branchAtlas && !used.has(this.branchAtlas)) {
      this.branchAtlas.dispose();
      this.branchAtlas = undefined;
      this.leaves.value = null;
      this.leavesReady.value = false;
    }
    if (this.needleAtlas && !used.has(this.needleAtlas)) {
      this.needleAtlas.dispose();
      this.needleAtlas = undefined;
      this.conifers.value = null;
      this.needlesReady.value = false;
    }
  }

  // Sample in world space. All periods divide the 4096 m origin shift in free roam.
  bindSurface(material: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial, used?: Set<THREE.Texture>) {
    const water = material.name === 'water';
    const creek = water && material.userData.creek;
    const cascade = creek && material.userData.cascade;
    const aerial = water && material.userData.aerial;
    const bridge = water && material.userData.footbridge;
    const marina = water && material.userData.marina;
    const fujiGate = water && material.userData.fujiGate;
    const currents = aerial || (creek && !cascade);
    const { weather, clockTime, lightweight, sunDirection, sunlight, bottom, valleyMist } = this.material.uniforms;
    if (material.name === 'gunma-built') {
      const { windowLight, paving } = material.userData;
      material.customProgramCacheKey = () => paving ? 'gunma-paving' : 'gunma-built';
      material.onBeforeCompile = shader => weatheredFinish(shader, weather, lightweight, windowLight, paving);
      return;
    }
    if (material.name === 'harbour-blocks') {
      material.customProgramCacheKey = () => 'harbour-blocks';
      material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, { weather, lightweight, bottom, wetStreet: this.material.uniforms.rain,
          litWindows: this.material.uniforms.night, citySizes: { value: material.userData.citySizes } });
        shader.vertexShader = 'uniform vec2 citySizes; varying vec4 harbour;\n' +
          shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
          vec3 origin = instanceMatrix[3].xyz;
          float height = abs(instanceMatrix[1].y);
          bool street = abs(length(instanceMatrix[0].xyz) - citySizes.x) < .01 && abs(height - 1.) < .01;
          bool windows = abs(height - citySizes.y) < .01 && origin.y > 4.;
          float block = fract(dot(origin, vec3(.073,.113,.039)));
          harbour = vec4((instanceMatrix * vec4(transformed, 1.)).xz, street ? 1. : 0., windows ? block : 0.);`);
        shader.fragmentShader = 'uniform bool litWindows, wetStreet, lightweight; uniform vec3 bottom; uniform sampler2D weather; varying vec4 harbour;\n' +
          shader.fragmentShader.replace('#include <opaque_fragment>', `
          if (litWindows && harbour.w > .43) {
            vec3 pane = mix(vec3(.34,.68,1.), vec3(1.,.54,.19), step(.64,harbour.w));
            outgoingLight += pane * (.26 + .43*harbour.w);
          }
          if (wetStreet && harbour.z > .5) {
            float pool = lightweight ? .5 : smoothstep(.29,.77,texture2D(weather,harbour.xy/17.).r);
            float shallow = 1. - clamp(dot(normal,normalize(vViewPosition)),0.,1.);
            outgoingLight = mix(outgoingLight*.68, bottom, pool * shallow * shallow * .39);
          }
          #include <opaque_fragment>`);
      };
      return;
    }
    if (material.name === 'city-asphalt') {
      material.customProgramCacheKey = () => 'riverfront-asphalt';
      material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, { weather, lightweight, clockTime, bottom, wetStreet: this.material.uniforms.rain });
        shader.vertexShader = 'varying vec2 streetXZ, roadLocal;\n' + shader.vertexShader.replace(
          '#include <project_vertex>', `#include <project_vertex>
          streetXZ = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xz;
          roadLocal = position.xz * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[2].xyz));`);
        shader.fragmentShader = 'varying vec2 streetXZ, roadLocal; uniform sampler2D weather; uniform bool wetStreet, lightweight; uniform float clockTime; uniform vec3 bottom;\n' +
          shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          float film = wetStreet ? 1. : .31;
          roughnessFactor = mix(.85, .27, film);`).replace('#include <opaque_fragment>', `
          if (!lightweight) {
            float puddle = texture2D(weather, streetXZ / 22.).r;
            float grain = texture2D(weather, roadLocal * vec2(.42, .1)).r;
            if (wetStreet) {
              grain += .073 * sin(grain * 29. + clockTime * 5.4);
              outgoingLight += bottom * smoothstep(.42,.74,puddle) * .14;
            }
            float lateral = abs(roadLocal.x) + (grain - .5) * 2.;
            float bands = exp(-abs(lateral - 9.) * 1.1) + .29 * exp(-abs(lateral - 4.4));
            float spill = pow(max(0., cos(roadLocal.y * .074 + grain * .45)), 4.);
            vec3 reflection = mix(vec3(.12,.55,.92), vec3(1.,.49,.16), smoothstep(.47,.59,puddle));
            outgoingLight += reflection * bands * (.16 + spill) * film * (.22 + grain)
              * (1. - smoothstep(44., 156., length(vViewPosition)));
          }
          #include <opaque_fragment>`);
      };
      return;
    }
    const passRange: number | undefined = material.userData.passRange;
    const gunmaTree = !!material.userData.gunmaTree;
    const rangeKey = (gunmaTree ? '-gunma' : '') + (passRange ? `-range-${passRange}` : '') + (material.userData.rangeScatter ? '-scatter' : '');
    // Cloud cover changes much more slowly than the width of a leaf.
    // Interpolate it over the branches, avoiding a lookup per alpha fragment.
    const treeLight = (shader: THREE.WebGLProgramParametersWithUniforms) => {
      Object.assign(shader.uniforms, { weather, cloudLight: this.cloudLight, cloudScale: this.cloudLight.scale });
      shader.vertexShader = 'uniform sampler2D weather; uniform vec4 cloudLight; uniform float cloudScale; varying float treeSun;\n'
        + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
          treeSun = 1.;
          #ifdef USE_INSTANCING
            if (cloudLight.z > 0.) {
              vec2 shadePoint = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xz;
              ${cloudTransmission}
              treeSun = transmission;
            }
          #endif`);
      shader.fragmentShader = 'varying float treeSun;\n' + shader.fragmentShader.replace(
        '#include <aomap_fragment>', `#include <aomap_fragment>
          reflectedLight.directDiffuse *= treeSun;
          reflectedLight.directSpecular *= treeSun;`);
    };
    // Raise the atmospheric veil below the camera, keeping the immediate
    // road and trees clear. No transparent planes or depth prepass.
    const mist = (shader: THREE.WebGLProgramParametersWithUniforms, altitude: string) => {
      if (material.userData.rangeScatter) {
        // Free-roam props have no collision walls. Dissolve the entire object
        // from its root, including its crown, before it can hide the vehicle.
        shader.vertexShader = 'varying float scatterOpacity;\n' + shader.vertexShader.replace(
          '#include <project_vertex>', `#include <project_vertex>
            float scatterDistance = length((modelMatrix * instanceMatrix[3]).xz - cameraPosition.xz);
            scatterOpacity = smoothstep(4., 10., scatterDistance) * (1. - smoothstep(159., 196., scatterDistance));`);
        shader.fragmentShader = 'varying float scatterOpacity;\n' + shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
            if (scatterOpacity <= fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))))) discard;`);
      }
      shader.uniforms.valleyMist = valleyMist;
      shader.uniforms.passAir = this.material.uniforms.passAir;
      shader.uniforms.airSun = this.material.uniforms.sunDirection;
      shader.fragmentShader = 'uniform float valleyMist; uniform vec3 passAir, airSun;\n' + shader.fragmentShader.replace(
        '#include <fog_fragment>', `#include <fog_fragment>
          #ifdef USE_FOG
            float below = smoothstep(6., 91., cameraPosition.y - ${altitude});
            float veil = valleyMist * smoothstep(45., 275., vFogDepth) * (.19 + .81 * below);
            vec3 veilColor = fogColor;
            if (passAir.x > 0.) {
              // Three applies its fog after colour conversion. Recover the
              // unscaled distance on extended hills and ease into that fog
              // colour at the far clip, keeping nearby hairpins clear.
              float metres = length(vViewPosition);
              veil = 0.;
              if (metres > 55. && fogFactor < 1.) {
                float path = metres * (.0019 + .0032 * below);
                float column = 1. - exp(-passAir.x * path);
                veil = column * smoothstep(55., 310., metres);
                float forward = max(0., dot(-vViewPosition / metres, mat3(viewMatrix) * airSun));
                vec3 tint = mix(vec3(.87, .95, 1.04), vec3(1.14, 1.04, .92), pow(forward, 4.));
                veilColor *= mix(tint, vec3(1.), fogFactor);
              }
            }
            gl_FragColor.rgb = mix(gl_FragColor.rgb, veilColor, veil);
          #endif`);
      // Trees and outcrops should disappear with the slope supporting them.
      if (passRange || material.name === 'landscape' || material.name === 'bedrock' || material.name === 'bark'
        || material.userData.conifers || material.userData.broadleaf) fadeMountainFog(shader, passRange);
    };
    if (currents && !this.currentTile && typeof Image !== 'undefined') {
      this.currentTile = new THREE.TextureLoader().load((import.meta.env?.BASE_URL ?? '/') + 'scenery/granite-current.png', texture => {
        if (texture !== this.currentTile) return;
        this.currentReady.value = true;
        this.needsPaint = true;
      });
      this.currentTile.wrapS = this.currentTile.wrapT = THREE.RepeatWrapping;
    }
    if (cascade && !this.cascadeTile && typeof Image !== 'undefined') {
      this.cascadeTile = new THREE.TextureLoader().load((import.meta.env?.BASE_URL ?? '/') + 'scenery/cascade.png', texture => {
        if (texture !== this.cascadeTile) return;
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        this.flowMap.value = texture;
        this.needsPaint = true;
      });
    }
    if (currents && this.currentTile) used?.add(this.currentTile);
    if (cascade && this.cascadeTile) used?.add(this.cascadeTile);
    if (material.userData.spray) {
      // A single transparent batch covers both impact zones. Wind moves
      // through the opacity field without simulating individual droplets.
      material.customProgramCacheKey = () => 'plunge-spray';
      material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, { weather, clockTime, lightweight });
        shader.vertexShader = 'attribute float sprayOpacity; varying vec3 spray;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\nspray = vec3(uv, sprayOpacity);');
        shader.fragmentShader = 'varying vec3 spray; uniform sampler2D weather; uniform float clockTime; uniform bool lightweight;\n'
          + shader.fragmentShader.replace('#include <opaque_fragment>', `
            float billow = texture2D(weather, spray.xy * .17 - vec2(.035, .14) * clockTime).r;
            float fade = 1. - smoothstep(70., 142., length(vViewPosition));
            diffuseColor.a *= spray.z * fade * smoothstep(.16,.69,billow) * (lightweight ? .48 : 1.);
            #include <opaque_fragment>`);
      };
      return;
    }
    if (material.name === 'turbine' || material.userData.freeLandmark) {
      const turbine = material.name === 'turbine';
      const fade = material.userData.freeLandmark;
      material.customProgramCacheKey = () => `landmark-${material.name}-${fade}`;
      material.onBeforeCompile = shader => {
        // The open range has no collision walls. Fade the whole silhouette by
        // distance to its base, including tall parts that would hide the player.
        if (fade) {
          shader.vertexShader = 'varying float clearance;\n' + shader.vertexShader.replace(
            '#include <project_vertex>', `#include <project_vertex>
              vec3 base = (modelMatrix * instanceMatrix[3]).xyz;
              clearance = smoothstep(${fade}.0, ${fade * 2}.0, distance(cameraPosition.xz, base.xz));`);
          shader.fragmentShader = 'varying float clearance;\n' + shader.fragmentShader.replace(
            '#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
              if (clearance < 1. && clearance <= fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))))) discard;`);
        }
        if (material.name === 'bedrock') fadeMountainFog(shader);
        if (!turbine) return;
        Object.assign(shader.uniforms, { clockTime, lightweight });
        shader.vertexShader = 'attribute float rotor; uniform float clockTime; uniform bool lightweight;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
            if (rotor > .5) {
              float spin = instanceMatrix[0].z * 4. + (lightweight ? 0. : clockTime * .72);
              vec2 hub = vec2(0., 44.);
              transformed.xy = hub + mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * (position.xy - hub);
            }
          #endif`);
      };
      return;
    }
    if (material.name === 'bark') {
      const birch = !!material.userData.birch;
      material.customProgramCacheKey = () => (birch ? 'birch' : 'bark') + rangeKey;
      material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, { weather, lightweight });
        shader.vertexShader = 'varying vec3 wood; varying float trunkHeight;\n' + shader.vertexShader.replace(
          '#include <project_vertex>', `#include <project_vertex>
            wood = position;
            trunkHeight = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).y;
            wood.xz += fract(instanceMatrix[3].xz * .125) * 2.;`);
        shader.fragmentShader = 'varying vec3 wood; varying float trunkHeight; uniform sampler2D weather; uniform bool lightweight;\n'
          + shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
            if (!lightweight) {
              vec2 trunk = wood.xz + wood.y * vec2(.14, -.17);
              float knot = texture2D(weather, trunk * .92).r - .5;
              vec2 grainUV = vec2(wood.x + wood.z * .64 + .043 * knot, wood.y * .094);
              float grain = texture2D(weather, grainUV * 2.4).r - .5;
              float fissure = smoothstep(.035, .24, -grain + knot * .37);
              float root = 1. - smoothstep(.05, 1.8, wood.y + .85 * knot);
              float surfaceHeight = .021 * grain - .012 * fissure + .009 * knot;
              ${reliefNormal}
              ${birch ? `
              // Horizontal lenticels, torn dark edges and older bark at the roots.
              float fleck = texture2D(weather, vec2(wood.x + wood.z * .53, wood.y * 5.1 + .24 * knot)).r;
              float split = smoothstep(.63,.82, fleck + .16 * knot) * (1. - smoothstep(.04,.22,fwidth(wood.y)));
              diffuseColor.rgb *= mix(vec3(1.16,1.18,1.2),vec3(.16,.13,.12),split);
              diffuseColor.rgb *= 1. + .34 * knot - .73 * fissure * root;` : `
              diffuseColor.rgb *= max(.32, 1.08 + .85 * knot + .53 * grain - .48 * fissure);`}
              diffuseColor.rgb *= mix(vec3(1.), vec3(.55, .72, .47), root);
            }`);
        if (gunmaTree) treeLight(shader);
        mist(shader, 'trunkHeight');
      };
      return;
    }
    if (material.name === 'foliage') {
      const spruce = !!material.userData.conifers;
      const leafy = !!material.userData.broadleaf;
      const grass = !!material.userData.understory;
      const blades = !!material.userData.blades;
      if (grass && !this.grassAtlas && typeof Image !== 'undefined') {
        this.grassAtlas = new THREE.TextureLoader().load((import.meta.env?.BASE_URL ?? '/') + 'scenery/understory.png', texture => {
          if (texture !== this.grassAtlas) return;
          texture.colorSpace = THREE.SRGBColorSpace;
          this.grasses.value = texture;
          this.grassReady.value = true;
          this.needsPaint = true;
        });
      }
      if (grass && this.grassAtlas) used?.add(this.grassAtlas);
      if (leafy && !this.branchAtlas && typeof Image !== 'undefined') {
        this.branchAtlas = new THREE.TextureLoader().load((import.meta.env?.BASE_URL ?? '/') + 'scenery/broadleaf.png', texture => {
          if (texture !== this.branchAtlas) return;
          texture.colorSpace = THREE.SRGBColorSpace;
          this.leaves.value = texture;
          this.leavesReady.value = true;
          this.needsPaint = true;
        });
      }
      if (spruce && !this.needleAtlas && typeof Image !== 'undefined') {
        this.needleAtlas = new THREE.TextureLoader().load((import.meta.env?.BASE_URL ?? '/') + 'scenery/conifers.png', texture => {
          if (texture !== this.needleAtlas) return;
          texture.colorSpace = THREE.SRGBColorSpace;
          this.conifers.value = texture;
          this.needlesReady.value = true;
          this.needsPaint = true;
        });
      }
      if (leafy && this.branchAtlas) used?.add(this.branchAtlas);
      if (spruce && this.needleAtlas) used?.add(this.needleAtlas);
      material.customProgramCacheKey = () => (spruce ? 'needle-sprays' : leafy ? 'broadleaf' : grass ? 'understory' : blades ? 'blades' : 'foliage') + rangeKey;
      material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, { clockTime, lightweight });
        shader.vertexShader = 'varying float leafHeight;\n' + shader.vertexShader.replace(
          '#include <project_vertex>', `#include <project_vertex>
            #ifdef USE_INSTANCING
              leafHeight = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).y;
            #else
              leafHeight = (modelMatrix * vec4(transformed, 1.)).y;
            #endif`);
        shader.fragmentShader = 'varying float leafHeight;\n' + shader.fragmentShader;
        if (gunmaTree) treeLight(shader);
        mist(shader, 'leafHeight');
        if (grass || blades) {
          // The roots follow the bank, but the leaf volume stays upright.
          // Three's default instance normal assumes an unsheared transform.
          shader.vertexShader = shader.vertexShader.replace('#include <defaultnormal_vertex>', `
            #ifdef USE_INSTANCING
              vec2 across = normalize(instanceMatrix[0].xz);
              vec2 outward = mat2(across, vec2(-across.y, across.x)) * objectNormal.xz;
              vec3 transformedNormal = normalMatrix * vec3(outward.x, objectNormal.y, outward.y);
            #else
              #include <defaultnormal_vertex>
            #endif`);
        }
        if (leafy || spruce || grass || blades) {
          // Atlas surfaces share the normal of their surrounding crown.
          // Undo Three's back-face flip so the two sides light continuously.
          Object.assign(shader.uniforms, { sunDirection, sunlight });
          shader.fragmentShader = 'uniform vec3 sunDirection, sunlight; uniform bool lightweight;\n'
            + shader.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
              #if defined(DOUBLE_SIDED) && !defined(FLAT_SHADED)
                normal *= faceDirection;
              #endif
              if (!lightweight) {
                vec3 leafSun = mat3(viewMatrix) * sunDirection;
                float through = max(0., dot(-normalize(vViewPosition), leafSun));
                float wrap = 1. - smoothstep(-.45, .65, dot(normal, leafSun));
                totalEmissiveRadiance += diffuseColor.rgb * sunlight * vec3(1., .92, .64)
                  * (.065 + .41 * through * through * wrap)${gunmaTree ? ' * treeSun * smoothstep(.47, 1.12, crownLight)' : ''};
              }`);
        }
        if (leafy || grass) {
          shader.uniforms.branchAtlas = grass ? this.grasses : this.leaves;
          shader.uniforms.leavesReady = grass ? this.grassReady : this.leavesReady;
          shader.vertexShader = 'varying vec2 branchUV;\n' + shader.vertexShader.replace(
            '#include <uv_vertex>', '#include <uv_vertex>\nbranchUV = uv;');
          shader.fragmentShader = 'uniform sampler2D branchAtlas; uniform bool leavesReady; varying vec2 branchUV;\n'
            + shader.fragmentShader.replace('#include <map_fragment>', `
              if (leavesReady) {
                vec4 leaf = texture2D(branchAtlas, branchUV);
                ${leafy ? `
                // A thin support in the source atlas runs past the last leaf.
                // Keep the fork at its base, prune the exposed end of the twig.
                vec2 twig = fract(branchUV * 2.);
                if (branchUV.y < .5 && abs(twig.y - .5) < .021 && twig.x > .64) discard;
                ` : ''}
                ${passRange && grass ? `
                // Keep hillside scrub in the same haze as its roots. Thin
                // the silhouette before the 800 m instance cutoff.
                #ifdef USE_FOG
                  float leafOpacity = leaf.a * (1. - smoothstep(530., 790., vFogDepth * ${passRange.toFixed(2)}));
                #else
                  float leafOpacity = leaf.a;
                #endif` : 'float leafOpacity = leaf.a;'}
                if (leafOpacity < .35) discard;
                diffuseColor.rgb *= leaf.rgb${passRange ? ' * inversesqrt(leaf.a)' : ''};
                ${leafy ? `diffuseColor.rgb *= mix(vec3(.74,.89,.81), vec3(1.06,1.,.79),
                  smoothstep(.34,.93,leaf.g));` : ''}
              } else {
                ${grass ? 'discard;' : ''}
                vec2 cluster = vec2(fract(branchUV.x*2.),branchUV.y) - .5;
                if (dot(cluster,cluster) > .17) discard;
              }`);
        }
        if (spruce) {
          shader.uniforms.needleAtlas = this.conifers;
          shader.uniforms.needlesReady = this.needlesReady;
          shader.vertexShader = 'varying vec2 needleUV;\n' + shader.vertexShader.replace(
            '#include <uv_vertex>', '#include <uv_vertex>\nneedleUV = uv;');
          shader.fragmentShader = 'uniform sampler2D needleAtlas; uniform bool needlesReady; varying vec2 needleUV;\n' + shader.fragmentShader.replace(
            '#include <map_fragment>', `if (needlesReady) {
              vec4 needles = texture2D(needleAtlas, needleUV);
              if (needles.a < .34) discard;
              diffuseColor.rgb *= needles.rgb${passRange ? ' * inversesqrt(needles.a)' : ''};
            } else {
              // Keep a tapered silhouette while the texture is loading.
              vec2 tile = fract(needleUV * 2.);
              if (needleUV.y >= .5 ? abs(tile.x - .5) > .36 * (1. - tile.y) : abs(tile.y - .5) > .39 * (1. - tile.x)) discard;
              diffuseColor.rgb *= vec3(.043, .115, .071);
            }`);
        }
        if (leafy || spruce) {
          shader.vertexShader = 'varying float crownLight;\n' + shader.vertexShader.replace(
            '#include <color_vertex>', `#include <color_vertex>
              float outerLeaf = smoothstep(.24, 3.4, length(position.xz));
              crownLight = .59 + .24 * outerLeaf + .32 * smoothstep(1., 10., position.y);`);
          shader.fragmentShader = 'varying float crownLight;\n' + shader.fragmentShader.replace(
            '#include <color_fragment>', `#include <color_fragment>
              diffuseColor.rgb *= vec3(crownLight, crownLight, mix(.86, crownLight, .65));`);
        }
        foliageWind(shader, blades, grass, spruce || leafy);
      };
      return;
    }
    const surfaceReady = material.userData.surfaceReady;
    const granite = !!material.userData.granite;
    const marsh = !!material.userData.marsh;
    const cliff = material.name === 'road-cut';
    const rock = material.name === 'bedrock';
    const { crossing, brickPortal } = material.userData;
    const masonry = material.name === 'pass-stone';
    if (material.userData.mossyStone && !this.mossyStone) {
      this.mossyStone = passTile('mossy_rock_diff', texture => {
        if (this.mossyStone?.map === texture) this.needsPaint = true;
      });
    }
    if (material.userData.mossyStone && !this.stoneHeight) {
      this.stoneHeight = passTile('mossy_rock_disp', texture => {
        if (this.stoneHeight?.map === texture) this.needsPaint = true;
      });
    }
    const heightScan = material.userData.mossyStone ? this.stoneHeight : undefined;
    if (heightScan) used?.add(heightScan.map);
    const stoneScan = material.userData.mossyStone ? this.mossyStone : undefined;
    if (stoneScan) used?.add(stoneScan.map);
    const detailed = cliff || rock || masonry || Boolean(material.userData.terrainDetail);
    if ((granite || detailed) && !this.groundTile && typeof Image !== 'undefined') {
      this.groundTile = new THREE.TextureLoader().load((import.meta.env?.BASE_URL ?? '/') + 'scenery/ground.png', texture => {
        if (texture !== this.groundTile) return;
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        this.detailReady.value = true;
        this.needsPaint = true;
      });
    }
    if ((granite || detailed) && this.groundTile) used?.add(this.groundTile);
    const floor = material.userData.bedding;
    if (floor && !this.beddingTile && typeof Image !== 'undefined') {
      this.beddingTile = new THREE.TextureLoader().load((import.meta.env?.BASE_URL ?? '/') + 'scenery/forest-floor.png', texture => {
        if (texture !== this.beddingTile) return;
        this.beddingReady.value = true;
        this.needsPaint = true;
      });
      this.beddingTile.wrapS = this.beddingTile.wrapT = THREE.RepeatWrapping;
      this.beddingTile.anisotropy = 2;
    }
    if (floor && this.beddingTile) used?.add(this.beddingTile);
    // The shoulder retains its road material hook. Share the terrain tile
    // and the live quality toggle without replacing its wear and roughness.
    if (material.name === 'shoulder') {
      material.userData.vergeUniforms = {
        lightweight, beddingReady: this.beddingReady, bedding: { value: this.beddingTile ?? null },
      };
      return;
    }
    const landscape = material.userData.landscape;
    // Mip-filtered, world-space gullies and strata take over as the close
    // ground cover fades. Reuse the sky noise even on the lightweight path.
    const ridge = passRange && material.name === 'landscape' ? `
        vec2 ridgeUV = landscapePosition.xz + vec2(.32, -.39) * landscapePosition.y;
        float folds = texture2D(weather, landscapePosition.xz / 512.).r - .5;
        float veins = texture2D(weather, (landscapePosition.xz - vec2(.49, .26) * landscapePosition.y + 41. * folds) / 116.).r - .5;
        float steep = 1. - abs(normalize(groundAxis).y);
        vec2 contact = texture2D(slopeMap, (landscapePosition.xz - slopeBounds.xy) * slopeBounds.zw).rg;
        float bare = smoothstep(.24, .56, steep + .86 * folds + .61 * veins);
        // Broken beds follow elevation but erode into separate outcrops.
        vec2 beds = vec2(dot(ridgeUV, vec2(.72, .61)), landscapePosition.y * 2.2);
        float fracture = texture2D(weather, (beds + 36. * veins + 58. * folds) / 84.).r - .5;
        // One coarse sample preserves scree and brush at distances where
        // the near-field ground and normal projections are no longer useful.
        vec2 grain = detailReady && !lightweight
          ? texture2D(groundTile, (ridgeUV + vec2(veins, folds) * 9.) / 148.).rg - .5 : vec2(0.);
        vec3 cover = diffuseColor.rgb * (1. + vec3(1.54, 1.12, .57) * folds + .93 * veins + .56 * fracture + grain.y);
        vec3 ledge = ridgeStone * max(.21, .82 + .92 * veins + 1.47 * fracture + 1.25 * grain.x);
        // A broken fringe of scree and vegetation bridges the colour gap
        // between the exposed shelf and the grass below it.
        float scree = smoothstep(.025, .67, contact.g * (1. + veins + fracture + grain.x));
        float fringe = 4. * bare * (1. - bare);
        cover = max(cover, vec3(0.)) * mix(vec3(1.), vec3(.23, .36, .49), contact.r);
        cover = mix(cover, ledge, .36 * fringe * smoothstep(-.16, .22, grain.x - veins));
        bare = mix(bare * (1. - .62 * contact.r), 1., .84 * scree);
        ledge *= 1. - .37 * contact.g;
        // The two channels for each feature keep the lit tips offset from
        // their shadows. Break up repeats with the existing drainage fields.
        vec3 scatterUV = (landscapePosition + 3.6 * vec3(veins, fracture, folds)) / 85.;
        vec4 scatter = texture2D(scatterMap, scatterUV.xz);
        // Do not stretch stones down steep faces. Derivatives are taken
        // before branching so grazing cuts retain stable mip selection.
        vec3 ds = dFdx(scatterUV), dt = dFdy(scatterUV);
        if (!lightweight && steep > .11) {
          vec3 axis = abs(groundAxis);
          vec4 yz = textureGrad(scatterMap, scatterUV.zy, ds.zy, dt.zy);
          vec4 xy = textureGrad(scatterMap, scatterUV.xy, ds.xy, dt.xy);
          float side = smoothstep(-.34, .34, axis.z - axis.x);
          scatter = mix(scatter, mix(yz, xy, side), smoothstep(.11, .41, steep));
        }
        float loose = smoothstep(.12, .68, .36 * bare + .89 * contact.g + .84 * fracture - .83 * veins);
        vec3 slopeTint = mix(cover, ledge, bare);
        ${landscape === 'desert' || landscape === 'wasteland' ? '' : `
        float growth = smoothstep(-.19, .15, veins + .53 * folds + .46 * contact.r - .18 * steep);
        float scrub = growth * (1. - .84 * loose);
        vec3 brush = vec3(.105, .155, .043) * (1. + .83 * veins);
        slopeTint = slopeTint * (1. - .88 * scrub * scatter.r) + brush * scrub * scatter.g;`}
        slopeTint = slopeTint * (1. - .68 * loose * scatter.b) + ridgeStone * (1.51 * loose * scatter.a);
        float ridgeDistance = length(vViewPosition);
        diffuseColor.rgb = mix(diffuseColor.rgb, slopeTint, smoothstep(65., 220., ridgeDistance));` : '';
    // Use the same noise samples on every surface. Fade fine lines before they alias at speed.
    const pattern = landscape === 'fields' ? `
          float rows = dot(field, vec2(1577., 532.)) / 2048.;
          diffuseColor.rgb *= 1. + .115 * cos(rows * 3.14159) * (1. - smoothstep(.16, .7, fwidth(rows)));`
      : landscape === 'desert' ? `
          float ripples = dot(field, vec2(2608., 4563.)) * (6.283185307 / 4096.) + 3. * detailTint + 12. * patchTint;
          diffuseColor.rgb *= 1. + .085 * sin(ripples) * (1. - smoothstep(.45, 2., fwidth(ripples)));`
      : landscape === 'wasteland' ? `
          float strata = landscapePosition.y * .74 + dot(field, vec2(9., -17.)) * (6.283185307 / 4096.) + detailTint * .91;
          float mineral = smoothstep(.17, .95, cos(strata)) * (1. - smoothstep(.36, 1.85, fwidth(strata)));
          diffuseColor.rgb *= vec3(1., .97, .96) + mineral * vec3(.12, .17, .14);`
      : landscape === 'prairie' ? `
          float gust = sin(dot(field, vec2(117., 31.)) * (6.283185307 / 4096.) + patchTint * 7. - clockTime * 1.6);
          diffuseColor.rgb *= 1. + vec3(.19, .095, .02) * smoothstep(.25, .95, gust + detailTint);` : '';
    material.customProgramCacheKey = () => cascade ? 'mountain-cascade' : creek ? 'mountain-current' : aerial ? 'aerial-water' : bridge ? 'lake-footbridge' : fujiGate ? 'fuji-lake' : marina ? 'marina-water' : water ? 'sunlit-water'
      : `ground-${material.name}-${floor}-${landscape}-${detailed}-${granite}-${marsh}-${!!surfaceReady}-${!!material.userData.groveShade}-${!!stoneScan}-${crossing}-${!!brickPortal}${rangeKey}`;
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { weather, clockTime, lightweight, sunDirection, sunlight, bottom });
      if (water) Object.assign(shader.uniforms, {
        waterWind: this.material.uniforms.routeWind, wetWater: this.material.uniforms.rain,
        moonlit: this.material.uniforms.night,
      });
      if (material.name === 'landscape' || stoneScan) cloudShade(shader, this.cloudLight, weather, true);
      mist(shader, 'landscapePosition.y');
      if (stoneScan && heightScan) {
        shader.uniforms.stoneHeight = { value: heightScan.map };
        shader.uniforms.stoneHeightReady = heightScan.ready;
        shader.uniforms.stoneWet = { value: material.userData.stoneWet ?? .6 };
        shader.uniforms.stoneScan = { value: stoneScan.map };
        shader.uniforms.stoneReady = stoneScan.ready;
        shader.fragmentShader = 'uniform sampler2D stoneScan, stoneHeight; uniform bool stoneReady, stoneHeightReady; uniform float stoneWet;\n' + shader.fragmentShader;
      }
      if (material.userData.groveShade) {
        shader.uniforms.groveShade = { value: material.userData.groveShade };
        shader.fragmentShader = 'uniform sampler2D groveShade;\n' + shader.fragmentShader.replace(
          '#include <color_fragment>', `#include <color_fragment>
            float contact = texture2D(groveShade, landscapePosition.xz / 512.).r;
            float radial = length(cameraPosition.xz - landscapePosition.xz);
            diffuseColor.rgb *= 1. - contact * smoothstep(3., 10., radial) * (1. - smoothstep(159., 196., radial));`);
      }
      if (ridge) {
        shader.uniforms.ridgeStone = { value: material.userData.ridgeStone };
        shader.uniforms.scatterMap = { value: material.userData.scatter };
        shader.uniforms.slopeMap = { value: material.userData.contacts.map };
        shader.uniforms.slopeBounds = { value: material.userData.contacts.bounds };
        shader.fragmentShader = 'uniform vec3 ridgeStone; uniform sampler2D slopeMap, scatterMap; uniform vec4 slopeBounds;\n' + shader.fragmentShader;
      }
      shader.vertexShader = 'varying vec3 landscapePosition;\n' + shader.vertexShader.replace(
        '#include <project_vertex>', `#include <project_vertex>
          #ifdef USE_INSTANCING
            landscapePosition = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
          #else
            landscapePosition = (modelMatrix * vec4(transformed, 1.)).xyz;
          #endif`);
      if (floor) {
        shader.uniforms.bedding = { value: this.beddingTile ?? null };
        shader.uniforms.beddingReady = this.beddingReady;
        shader.fragmentShader = 'uniform sampler2D bedding; uniform bool beddingReady;\n' + shader.fragmentShader;
      }
      if (granite || detailed) {
        Object.assign(shader.uniforms, { groundTile: { value: this.groundTile ?? null }, detailReady: this.detailReady });
        shader.fragmentShader = 'uniform sampler2D groundTile; uniform bool detailReady;\n' + shader.fragmentShader;
      }
      if (surfaceReady) {
        const section = granite || marsh ? 'vec4' : 'vec2';
        shader.vertexShader = `attribute ${section} trail; varying ${section} roadSection;\n` + shader.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\nroadSection = trail;');
        shader.uniforms.surfaceReady = surfaceReady;
        shader.fragmentShader = `varying ${section} roadSection; uniform bool surfaceReady;\n` + shader.fragmentShader;
        if (marsh) {
          const ruts: MudRuts = material.userData.ruts;
          shader.uniforms.rutMap = { value: ruts.texture };
          shader.uniforms.rutWindow = { value: ruts.window };
          shader.fragmentShader = 'uniform sampler2D rutMap; uniform vec3 rutWindow;\n' + shader.fragmentShader;
        }
        surfaceRelief(shader, trailSurface(granite, marsh));
      }
      if (detailed || granite) {
        shader.vertexShader = 'varying vec3 groundAxis;\n' + shader.vertexShader.replace(
          '#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
          groundAxis = inverseTransformDirection(transformedNormal, viewMatrix);`);
        shader.fragmentShader = 'varying vec3 groundAxis;\n' + shader.fragmentShader;
      }
      if (cliff) {
        shader.vertexShader = 'varying float bedrock;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\nbedrock = uv.x;');
        shader.fragmentShader = 'varying float bedrock;\n' + shader.fragmentShader;
      }
      if (fujiGate) {
        shader.uniforms.fujiGate = { value: fujiGate };
        const { panorama, hasPanorama, rangeParallax } = this.material.uniforms;
        Object.assign(shader.uniforms, { panorama, hasPanorama, rangeParallax });
        const gate = 'uniform vec4 fujiGate; varying vec2 gateOffset;\n';
        shader.vertexShader = gate + shader.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\ngateOffset = position.xz - fujiGate.xy;');
        shader.fragmentShader = gate + `
          uniform sampler2D panorama;
          uniform bool hasPanorama;
          uniform float rangeParallax;
          ${fujiUV}
        ` + shader.fragmentShader;
      }
      if (bridge) {
        shader.uniforms.bridgeDeck = { value: bridge.deck };
        shader.uniforms.bridgeOffset = { value: bridge.offset };
        shader.vertexShader = 'uniform float bridgeOffset; varying vec2 lakeXZ;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\nlakeXZ = position.xz - vec2(0., bridgeOffset);');
        shader.fragmentShader = 'uniform vec4 bridgeDeck; varying vec2 lakeXZ;\n' + shader.fragmentShader;
      }
      if (cascade) {
        shader.uniforms.flowMap = this.flowMap;
        shader.fragmentShader = 'uniform sampler2D flowMap;\n' + shader.fragmentShader;
      }
      if (currents) {
        shader.uniforms.currentMap = { value: this.currentTile ?? null };
        shader.uniforms.currentReady = this.currentReady;
        shader.fragmentShader = 'uniform sampler2D currentMap; uniform bool currentReady;\n' + shader.fragmentShader;
      }
      if (creek && !cascade) {
        shader.vertexShader = 'attribute vec4 hydro; varying vec4 streamInfo;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\nstreamInfo = hydro;');
        shader.fragmentShader = 'varying vec4 streamInfo;\n'
          + shader.fragmentShader;
      }
      if (creek) {
        shader.vertexShader = 'varying vec2 streamCoord;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\nstreamCoord = uv;');
        shader.fragmentShader = 'varying vec2 streamCoord;\n' + shader.fragmentShader;
      }
      if (!water) {
        // Surface colour and relief must be available before direct lighting.
        shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
        ${ridge}
        if (!lightweight${ridge ? ' && ridgeDistance < 360.' : ''}) {
          ${ridge ? 'vec3 baseTint = diffuseColor.rgb, baseNormal = normal;' : ''}
          vec2 field = landscapePosition.xz;
          float patchTint = ${ridge ? 'folds' : 'texture2D(weather, field / 512.).r - 0.5'};
          float detailTint = texture2D(weather, field / 32.).r - 0.5;
          // Break up broad colour bands with small patches of grit and dry grass.
          // Project along a diagonal so steep faces retain grain at road level.
          vec2 surfaceUV = field + landscapePosition.y * vec2(.56, -.81);
          float grit = texture2D(weather, surfaceUV / 4.).r - .5;
          float dry = smoothstep(.03, .27, detailTint + .48 * grit + .23 * patchTint);
          diffuseColor.rgb *= 1. + patchTint * vec3(.78, .54, .35) + detailTint * .56 + grit * .58;
          diffuseColor.rgb *= mix(vec3(1.), vec3(1.25, 1.08, .91), dry);
          ${pattern}
          ${floor ? groundDrift + groundCoverShader(floor, !!surfaceReady, granite, detailed || granite) : ''}
          ${floor && surfaceReady ? 'surfaceHeight += bedRelief;' : ''}
          ${detailed ? `
          if (detailReady) {
            vec3 axis = abs(normalize(groundAxis));
            float exposure = 1. - axis.y + .19 * detailTint + .08 * grit;
            float slope = smoothstep(.12, .63, exposure);
            ${cliff ? `
            float transition = 4. * bedrock * (1. - bedrock);
            float brokenEdge = bedrock + transition * (.69 * detailTint + .44 * grit);
            float rockMask = max(slope, smoothstep(.01, .99, brokenEdge));` : `
            float rockMask = ${rock || masonry ? '1.' : 'slope'};`}
            // Triplanar projection keeps the stone scale consistent from
            // horizontal shelves to vertical cuts, even around a hairpin.
            // Tighter grain on boulders. Use whole repeats per origin shift.
            vec3 uvw = landscapePosition * (${rock ? '1249.' : '341.'} / 4096.) + .041 * vec3(detailTint, patchTint, grit);
            ${floor ? 'uvw.xz += .041 * coverWarp;' : ''}
            axis *= axis;
            axis *= axis;
            axis /= max(.001, axis.x + axis.y + axis.z);
            ${!cliff && !rock && !masonry ? `
            // Skip both vertical projections on gently sloping terrain.
            // Compute derivatives before branching so mip selection stays
            // stable across the boundary between the two paths.
            vec3 du = dFdx(uvw), dv = dFdy(uvw);
            vec3 micro = texture2D(groundTile, uvw.xz).rgb;
            float sideWeight = 1. - axis.y;
            if (sideWeight > .009) {
              vec3 sides = axis.x * textureGrad(groundTile, uvw.zy, du.zy, dv.zy).rgb
                         + axis.z * textureGrad(groundTile, uvw.xy, du.xy, dv.xy).rgb;
              micro += smoothstep(.009,.045,sideWeight) * (sides - sideWeight * micro);
            }
            micro -= .5;` : `
            vec3 micro = axis.x * texture2D(groundTile, uvw.zy).rgb
              + axis.y * texture2D(groundTile, uvw.xz).rgb
              + axis.z * texture2D(groundTile, uvw.xy).rgb - .5;`}
            ${stoneScan ? `
            // Preserve moss colour on ledges and keep fractures continuous across
            // steep banks and the sides of the buttresses without mesh UV seams.
            float ledgeRelief = 0.;
            if (stoneReady) {
              vec3 st = landscapePosition * (431. / 4096.) + .043 * vec3(detailTint, grit, patchTint);
              vec3 facet = axis.x * texture2D(stoneScan, st.zy).rgb
                         + axis.y * texture2D(stoneScan, st.xz).rgb
                         + axis.z * texture2D(stoneScan, st.xy).rgb;
              ${mineralRelief}
              float mineral = dot(facet, vec3(.24, .62, .14)) - .424;
              micro.r = mix(micro.r, mineral * 1.5, .61);
              diffuseColor.rgb *= mix(vec3(1.),clamp(facet * vec3(2.36,2.31,2.58),.36,1.58),.74 * rockMask);
            }` : ''}
            float groundGrain = mix(micro.g, micro.b, ${landscape === 'desert' || landscape === 'wasteland' ? '1.' : 'dry'});
            // Height in metres. Share the filtered texels between the
            // material tint and its lighting, including on vertical rock faces.
            float surfaceHeight = mix(.026 * groundGrain, ${rock ? '.023' : '.105'} * micro.r, rockMask)${floor ? ' + bedRelief * (1. - rockMask)' : ''};
            ${stoneScan ? 'surfaceHeight += ledgeRelief;' : ''}
            ${rock || cliff ? `
            // Fractures run through the projected faces, with narrow deposits
            // on the exposed lips and darker dirt collected inside joints.
            float closeRock = rockMask * (1. - smoothstep(26., 78., length(vViewPosition)));
            vec3 facePoint = landscapePosition + vec3(.16, .09, -.11) * micro.r;
            vec2 jointUV = vec2(dot(facePoint.xz, vec2(83., -57.)) / 4096. + facePoint.y * .097,
                                dot(facePoint.xz, vec2(39., 42.)) / 4096. + facePoint.y * .19);
            float split = texture2D(weather, jointUV).r - .5 + .12 * micro.g;
            float fractureWidth = max(.008, fwidth(split));
            float joint = 1. - smoothstep(.005, .019 + fractureWidth, abs(split));
            joint *= (1. - smoothstep(.025, .14, fractureWidth)) * smoothstep(-.18,.09,detailTint + .55 * micro.r);
            float chips = smoothstep(.04, .22, micro.b + .29 * grit);
            surfaceHeight += closeRock * (.008 * chips - .016 * joint);
            diffuseColor.rgb *= 1. + closeRock * (.12 * chips - .43 * joint);
            ` : ''}
            ${reliefNormal}
            ${cliff && landscape !== 'desert' && landscape !== 'wasteland' ? `
            // Keep damp, grass-coloured gaps between runs of dry gravel.
            vec3 gritTint = mix(vec3(.62, .84, .59), vec3(1.08, .98, .86), rockMask);
            diffuseColor.rgb *= mix(vec3(1.), gritTint, transition * (.71 + .42 * micro.b));` : ''}
            // The fine grain fades with mip level. Keep the broad rock strata
            // visible along steep faces and let finer grass cover the ledges.
            diffuseColor.rgb *= 1. + mix(groundGrain * 1.04, micro.r * 1.19, rockMask);
            // Use the existing triplanar samples for crevices, dry scree
            // and moss on damp shelves. No additional texture lookup.
            float cavity = smoothstep(.02, .33, -micro.r - .21 * detailTint);
            float gritMask = smoothstep(-.14, .29, micro.b + detailTint + .42 * patchTint);
            diffuseColor.rgb *= mix(vec3(1.), vec3(.78,.74,.69), cavity * rockMask);
            ${landscape === 'wasteland' || landscape === 'desert' ? `
            vec3 sandstone = mix(vec3(.87,.69,.68), vec3(1.21,1.09,.97), gritMask);
            diffuseColor.rgb *= mix(vec3(1.), sandstone, rockMask);` : ''}
            ${masonry || landscape === 'desert' || landscape === 'wasteland' ? '' : `
            float moss = smoothstep(.01, .38, micro.g - patchTint - .38 * grit) * axis.y * (1. - dry);
            diffuseColor.rgb *= mix(vec3(1.), vec3(.71,.97,.55), moss * (1. - .69 * gritMask));
            diffuseColor.rgb *= mix(vec3(1.), vec3(1.09,.93,.78), gritMask * (1. - rockMask));`}

          }` : ''}
          ${passRange && rock ? `
          // Broad variation remains visible after the triplanar grain fades.
          float cleft = 1. - smoothstep(.0, .09, abs(detailTint + .62 * patchTint));
          float patina = smoothstep(-.16, .24, detailTint + grit);
          diffuseColor.rgb *= mix(vec3(.68, .69, .61), vec3(1.26, 1.18, 1.09), patina) * (1. - .32 * cleft);` : ''}
          ${ridge ? `
          // Finish fading the detailed projections before the branch boundary.
          float farSlope = smoothstep(205., 330., ridgeDistance);
          diffuseColor.rgb = mix(diffuseColor.rgb, baseTint, farSlope);
          normal = normalize(mix(normal, baseNormal, farSlope));` : ''}
          ${cliff ? `
          vec3 p = landscapePosition;
          vec2 fault = vec2(p.x + .47*p.z, p.y - .39*p.z);
          float grain = texture2D(weather, fault / 14.).r;
          float erosion = texture2D(weather, fault.yx / 71.).r;
          float band = p.y * .74 + p.x * .055 + p.z * .09 + erosion * 1.4 + grain * .27;
          float seam = (1. - smoothstep(.01, .09, abs(fract(band) - .5))) * (1. - smoothstep(.06, .3, fwidth(band)));
          float amount = smoothstep(.09, .82, bedrock * (1. + .8 * detailTint + .68 * (erosion - .5)));
          float cleft = abs(grain + .22 * grit + .27 * (erosion - .5) - .43);
          float crack = (1. - smoothstep(.008, .042, cleft)) * (1. - smoothstep(.035, .15, fwidth(cleft)));
          diffuseColor.rgb *= 1. - .29 * amount * crack;
          diffuseColor.rgb *= 1. + amount * (.67 * grain + .31 * erosion - seam * .32 - .43);
          diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.83,.87,.94), vec3(1.16,1.08,.94), smoothstep(.3,.72,erosion)), amount);
          ` : ''}
        }
          `);
      }
      shader.fragmentShader = `
        varying vec3 landscapePosition;
        uniform sampler2D weather;
        uniform float clockTime;
        uniform bool lightweight;
        uniform vec3 sunDirection, sunlight, bottom;
        ${water ? 'uniform vec3 waterWind; uniform bool wetWater, moonlit;' : ''}
      ` + shader.fragmentShader.replace('#include <opaque_fragment>', (creek && !cascade ? graniteStream : water ? `
        vec3 eye = normalize(cameraPosition - landscapePosition);
        float grazing = 1. - clamp(eye.y, 0., 1.);
        vec2 waves = landscapePosition.xz / vec2(128., 32.);
        vec2 windTravel = waterWind.xy * clockTime * (wetWater ? .037 : .021);
        float swell = texture2D(weather, waves - windTravel).r - 0.5;
        float ripple = lightweight ? 0. : texture2D(weather, waves.yx * (wetWater ? 4. : 2.) - windTravel.yx * 1.7).r - 0.5;
        if (wetWater) ripple *= 1.37;
        ${creek ? `
        // The vertical coordinate is elevation, so streaks run downhill
        // even on return slopes. Banks and shoals break the current into foam.
        vec2 flow = vec2(streamCoord.x * .064, streamCoord.y * .16 + clockTime * .068);
        ${cascade ? `
        vec3 waterFace = cross(dFdx(landscapePosition), dFdy(landscapePosition));
        float plunge = smoothstep(.24, .81, 1. - abs(waterFace.y) / max(.000001, length(waterFace)));
        // Derive the scroll from travel time, not projected screen height.
        // Both falls and the connecting pools retain their own speed.
        flow.x += .019 * ripple;
        flow.y += clockTime * .092;
        vec2 sprayUV = vec2(streamCoord.x * .17 + .018 * swell, (streamCoord.y + clockTime) * .66);
        vec4 flowDetail = texture2D(flowMap, sprayUV);
        if (flowDetail.a > .5) {
          float turbulence = mix(flowDetail.g, flowDetail.r, plunge);
          outgoingLight *= .45 + turbulence * 1.09;
          if (!lightweight) {
            float curls = texture2D(flowMap, sprayUV * 1.73 - vec2(.026,.24)*clockTime).g;
            float foam = smoothstep(.49,.91,turbulence*.56 + .28*curls + .28*flowDetail.b);
            outgoingLight += sunlight * vec3(.39,.47,.49) * foam * (.46 + plunge);
          }
        }` : ''}
        float eddy = texture2D(weather, flow + vec2(swell * .035, 0.)).r;
        float froth = smoothstep(.63, .83, eddy + .24 * ripple);
        outgoingLight = mix(outgoingLight, vec3(.78,.89,.83) * sunlight,
          froth * (.31 + .52 * smoothstep(2., 5., abs(streamCoord.x))));
        swell += .44 * (eddy - .5);` : ''}
        ${aerial ? `
        // Use the same packed Blender slopes at a larger wavelength for flight.
        // A 32 m repeat keeps the islands continuous when the origin shifts.
        if (currentReady && !lightweight) {
          vec3 riffle = texture2D(currentMap, landscapePosition.xz / 32.
                        + vec2(.019, .054)*clockTime + .086*vec2(swell,ripple)).rgb;
          float bank = .0;
          #ifdef USE_COLOR
            bank = smoothstep(1.2,1.52,vColor.r);
          #endif
          float foam = smoothstep(.33,.93,riffle.b + .32*swell) * (.19 + .67*bank);
          outgoingLight = mix(outgoingLight, sunlight*vec3(.72,.83,.81),foam);
          ripple += .56*(riffle.r-.5);
          swell += .31*(riffle.g-.5);
        }` : ''}
        ${bridge ? `
        // Intersect the reflected viewing ray with the vertical plane of the
        // footbridge. Reuse the wave field instead of rendering another camera.
        if (!lightweight && abs(eye.z) > .035 && eye.y > 0.) {
          float travel = lakeXZ.y / eye.z;
          float hitX = lakeXZ.x - travel * eye.x + .65 * ripple;
          float span = bridgeDeck.x;
          if (travel > 0. && abs(hitX) < span) {
            float t = .5 + .5 * hitX / span;
            float deckY = mix(bridgeDeck.z, bridgeDeck.w, t) + bridgeDeck.y * sin(t * 3.14159265);
            float hitY = travel * eye.y + swell * 1.6 + ripple * .64;
            float deck = 1. - smoothstep(.27, .72, abs(hitY - deckY + .22));
            float rail = 1. - smoothstep(.11, .46, abs(hitY - deckY - 1.18));
            float pier = (1. - smoothstep(.45, 1., abs(hitX - floor(hitX * 2. / span + .5) * span * .5)))
                       * (1. - step(deckY, hitY));
            vec3 red = vec3(.45,.083,.038) * (.27 + .73 * sunlight);
            outgoingLight = mix(outgoingLight, mix(red, vec3(.072,.058,.05), max(deck,pier)),
                                .63 * max(rail, max(deck, pier)));
          }
        }` : ''}
        vec3 waterNormal = normalize(vec3(ripple * 0.33, 1., swell * 0.52));
        float sparkle = max(0., dot(reflect(-eye, waterNormal), sunDirection));
        outgoingLight = mix(outgoingLight * (1. + 0.45 * swell), bottom, 0.48 * pow(grazing, 4.) ${cascade ? '* (1. - plunge)' : ''});
        ${fujiGate ? fujiReflection : ''}
        outgoingLight += sunlight * (pow(sparkle, 48.) * 0.32 + pow(sparkle, 480.) * 1.6);
        if (moonlit && !lightweight) {
          // A narrow, broken path towards the moon, using the same wave samples.
          float streak = max(0., dot(reflect(-eye, waterNormal).xz, sunDirection.xz));
          float alignment = smoothstep(.65,.84,streak + ripple * .17);
          outgoingLight += sunlight * alignment * smoothstep(.07,.29,swell + ripple) * grazing * .41;
        }
        ${marina ? `
        if (!lightweight) {
          float facets = texture2D(weather, landscapePosition.xz / vec2(12., 3.) + clockTime * vec2(.04,.09)).r;
          float glints = smoothstep(.71,.86,facets + .4 * ripple + .19 * swell);
          outgoingLight += sunlight * glints * (1.1 + grazing) * (1. - smoothstep(115., 250., length(vViewPosition)));
        }` : ''}
      ` : `
        ${marsh ? `
        outgoingLight *= 1. + .08 * lip - .12 * rut;
        vec3 eye = normalize(cameraPosition - landscapePosition);
        float glint = pow(1. - clamp(eye.y + .12 * flecks, 0., 1.), 4.);
        outgoingLight = mix(outgoingLight, bottom, soaked * (.033 + .45 * glint));
        outgoingLight *= mix(vec3(1.),vec3(.68,.54,.42),silt);
        outgoingLight *= 1. - .78 * groove + .26 * ridge + .24 * churn;
        outgoingLight += bottom * (.038 * groove * glint);
        ` : ''}
        ${granite ? `
        outgoingLight *= 1. + worn * (.18 * ridge - .41 * rutMask) - .18*lug;
        outgoingLight *= mix(vec3(1.),vec3(.39,.29,.21),basin);
        float mudGlint = pow(1.-clamp(normalize(cameraPosition-landscapePosition).y,0.,1.),5.);
        outgoingLight += bottom * .19 * basin * mudGlint;
        outgoingLight *= mix(vec3(1.), vec3(.74,.83,.86), (1. - dryRoad) * .76);
        float fringe = smoothstep(3.1, 5.6, offset + grain + drag) * (1. - smoothstep(6., 9., offset));
        float grassLine = fringe * dryRoad * (1. - smoothstep(46., 135., landscapePosition.y));
        outgoingLight *= mix(vec3(1.), vec3(.63,.96,.61), grassLine);
        if (!lightweight && detailReady) {
          // Project the stone channel onto inclined faces. Grazing surfaces
          // keep sharp cross-bedding while snow collects on the flatter lips.
          float upright = abs(normalize(groundAxis).y);
          float exposed = (1. - smoothstep(.56, .91, upright)) * (1. - roadSection.z);
          vec2 stratum = trailPos + landscapePosition.y * vec2(.41, -.76);
          vec3 gravel = texture2D(groundTile, stratum * (341. / 4096.)).rgb - .5;
          float fissure = abs(fract(.38 * landscapePosition.y + dot(trailPos, vec2(197., 369.)) / 4096.
            + .28 * drag + .15 * grain) - .5);
          float seam = 1. - smoothstep(.014, .071 + fwidth(fissure), fissure);
          outgoingLight *= 1. + exposed * (gravel.r * 1.31 - .29 * seam);
          float frost = smoothstep(144., 184., landscapePosition.y + 11. * grain);
          outgoingLight *= mix(vec3(1.), vec3(.61,.68,.74), frost * exposed);
          float gravelMix = 1. - smoothstep(3., 6., offset + 1.7 * grain);
          float fleck = mix(gravel.g, gravel.b, gravelMix);
          outgoingLight *= 1. + fleck * 1.27 + gravel.r * (1. - dryRoad) * .72;
          // Mud holds dark parallel grooves. The rock lane exposes tilted
          // bands along the actual climb, with a mineral lip above each break.
          float grooves = abs(abs(trailPos.x - ${climbTrails[1].x.toFixed(1)} + .54 * drag) - 1.23);
          float clay = roadSection.z * (1. - smoothstep(.23, .62, grooves + .31 * grain));
          outgoingLight *= mix(vec3(1.), vec3(.41,.49,.58), clay);
          float ledge = fract(.73 * landscapePosition.y + .12 * trailPos.x + .41 * grain + .22 * drag);
          float fault = smoothstep(.0, .15, ledge) - smoothstep(.65, 1., ledge);
          outgoingLight *= 1. + roadSection.w * (fault * .37 - .21 + gravel.r * .72);
        }` : ''}
      `) + '\n#include <opaque_fragment>');
      if (crossing) crossingFinish(shader, crossing, brickPortal);
    };
  }

  update(time: number, lightweight: boolean) {
    this.needsPaint = false;
    this.material.uniforms.clockTime.value = time;
    this.material.uniforms.lightweight.value = lightweight;
    const { phase, cover, sunDirection, routeWind } = this.material.uniforms;
    const sun = sunDirection.value;
    const scale = .19 / (.16 + sun.y);
    this.cloudLight.value.set(phase.value - routeWind.value.x * time * .002 + sun.x * scale,
      phase.value - routeWind.value.y * time * .002 + sun.z * scale, lightweight ? 0 : this.cloudStrength, cover.value);
  }
}
