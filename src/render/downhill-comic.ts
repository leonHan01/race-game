import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import type { DownhillStyle, Weather } from '../settings';
import type { DownhillWind } from './downhill-wind';

// Keep the actual kit prints, tattoos and vertex colours. Two cuts across
// the sun-facing normals turn smoothly lit folds into painted shadow shapes.
const celLighting = /* glsl */ `
  #if NUM_DIR_LIGHTS > 0
    vec3 key = directionalLights[0].direction;
    float sun = dot(normal, key);
    float facing = saturate(dot(normal, geometryViewDir));
    float day = smoothstep(.45, 2.4, directionalLights[0].color.r);
    float lit = smoothstep(.04, .10, sun);
    float bright = smoothstep(.64, .70, sun);
    vec3 shade = mix(vec3(.23, .25, .46), vec3(.88, .87, .94), lit);
    shade += vec3(.46, .33, .14) * bright;
    shade *= mix(vec3(.34, .48, .76), vec3(1.), day);
    vec3 cel = diffuseColor.rgb * shade;
    // Preserve some cast shadow and reflected light. A hard glint travels
    // across the shell and visor while cloth stays matte.
    cel = mix(cel, min(outgoingLight, vec3(1.)), .18);
    float gloss = 1. - smoothstep(.35, .68, roughness);
    float glint = dot(normal, normalize(geometryViewDir + key));
    cel += vec3(.82, .94, 1.) * gloss * smoothstep(.944, .958, glint);
    float rim = (1. - smoothstep(.24, .29, facing)) * smoothstep(-.12, .2, sun);
    cel += vec3(.56, .73, .82) * rim;
    outgoingLight = mix(vec3(.004, .005, .016), cel, smoothstep(.10, .16, facing));
  #endif
  #include <opaque_fragment>
  // Opaque meshes do not blend. Use their spare alpha channel as an ink
  // mask in the offscreen target, avoiding another scene or mask pass.
  gl_FragColor.a = 0.;
`;

function inkRiders(player: THREE.Group, rivals?: THREE.Group) {
  const restores = new Map<THREE.MeshStandardMaterial, () => void>();
  // Bikes can finish loading or swap kit without replacing the vehicle root.
  // Watch the mounts so a stable field doesn't need another traversal each frame.
  const mounts: THREE.Group[] = [];
  let dirty = false;
  const invalidate = () => { dirty = true; };
  function bind(mesh: THREE.Object3D) {
    if (mesh instanceof THREE.Group) {
      mounts.push(mesh);
      mesh.addEventListener('childadded', invalidate);
      mesh.addEventListener('childremoved', invalidate);
    }
    if (!(mesh instanceof THREE.Mesh)) return;
    const m = mesh.material;
    if (!(m instanceof THREE.MeshStandardMaterial) || m.transparent || restores.has(m)) return;
    const compile = m.onBeforeCompile, cacheKey = m.customProgramCacheKey;
    const key = m.customProgramCacheKey() + '-downhill-cel';
    m.customProgramCacheKey = () => key;
    m.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', celLighting);
    };
    m.needsUpdate = true;
    restores.set(m, () => {
      m.onBeforeCompile = compile;
      m.customProgramCacheKey = cacheKey;
      m.needsUpdate = true;
    });
  }
  player.traverse(bind);
  rivals?.traverse(bind);
  return {
    player, rivals,
    get dirty() { return dirty; },
    restore() {
      for (const mount of mounts) {
        mount.removeEventListener('childadded', invalidate);
        mount.removeEventListener('childremoved', invalidate);
      }
      restores.forEach(restore => restore());
    },
  };
}

// A single pass over the existing scene keeps the ink attached to moving
// clothes, wheels and other riders without duplicating any of their meshes.
const fragmentShader = /* glsl */ `
  uniform sampler2D paint, depthMap;
  uniform vec2 texel, pen, inverseClip;
  uniform float dotPitch, hazeStrength;
  uniform bool manga, night;
  varying vec2 vUv;

  // Inverse depth is affine across a flat road. Opposite samples cancel
  // its slope, leaving discontinuities at silhouettes and overlapping limbs.
  float inverseDepth(vec2 uv) {
    return 1. - texture2D(depthMap, uv).r;
  }

  // Print over a continuous grey base so the road and the verge still
  // separate when their brightness falls in the same screentone band.
  float mangaPaper(float light, vec2 grid, float aa, float density) {
    float tone = mix(light, sqrt(light), night ? .66 : .18);
    vec2 cell = abs(fract(grid) - .5);
    float radius = .443 - .097 * smoothstep(.36, .43, tone)
      - .125 * smoothstep(.55, .62, tone);
    float sheet = smoothstep(radius - aa, radius + aa, length(cell));
    // Adjacent hatch strokes differ in weight, like a loaded dip pen.
    float nib = .078 + .055 * step(.5, fract(grid.x * .5));
    float hatch = smoothstep(nib - aa, nib + aa, cell.x);
    sheet *= mix(hatch, 1., smoothstep(.30, .41, tone));
    float cut = .188 + .13 * smoothstep(.13, .28, tone);
    float reverse = 1. - smoothstep(cut - aa, cut + aa, length(.5 - cell));
    sheet = mix(reverse, sheet, smoothstep(.235, .315, tone));
    sheet *= smoothstep(.076, .16, tone);
    sheet = mix(sheet, 1., smoothstep(.70, .79, tone));
    return mix(tone, sheet, density);
  }

  void main() {
    float d = inverseDepth(vUv);
    vec2 dx = vec2(texel.x, 0.), dy = vec2(0., texel.y);
    float x = inverseDepth(vUv - dx) + inverseDepth(vUv + dx) - 2. * d;
    float y = inverseDepth(vUv - dy) + inverseDepth(vUv + dy) - 2. * d;
    float edge = max(abs(x), abs(y));
    // Let distant foliage merge into the background. Put most of the
    // stroke outside the silhouette so thin rails and wheels stay readable.
    float outline = smoothstep(.026, .115, edge / max(d, .004));
    outline *= smoothstep(.0008, .0034, max(d, edge));
    outline *= mix(.68, 1., smoothstep(0., .001, max(x, y)));

    vec4 center = texture2D(paint, vUv);
    vec4 left = texture2D(paint, vUv - vec2(pen.x, 0.));
    vec4 right = texture2D(paint, vUv + vec2(pen.x, 0.));
    vec4 up = texture2D(paint, vUv + vec2(0., pen.y));
    vec4 down = texture2D(paint, vUv - vec2(0., pen.y));
    // In manga the pavement writes .75 alpha. Decode the rider separately
    // so the road edge never gets a rider outline or a white rim.
    float road = 0.;
    vec4 surround = vec4(left.a, right.a, up.a, down.a);
    if (manga) {
      road = smoothstep(.50, .74, center.a) * (1. - smoothstep(.76, .96, center.a));
      center.a = min(1., center.a / .74);
      surround = min(vec4(1.), surround / .74);
    }
    float rider = 1. - center.a;
    float border = center.a - min(min(surround.x, surround.y), min(surround.z, surround.w));
    // Wide outer pen, fine interior lines. Use the dark side of a colour
    // break so that bright road markings and jersey lettering keep their fill.
    vec3 neighbours = .25 * (left.rgb + right.rgb + up.rgb + down.rgb);
    vec3 weights = vec3(.24, .66, .10);
    float contrast = dot(neighbours - center.rgb, weights);
    float keyline = smoothstep(.052, .17, contrast);
    vec3 wash = mix(center.rgb, neighbours, (manga ? .15 : .46) * (1. - rider) *
      (1. - smoothstep(.012, .07, abs(contrast))));

    // Render targets receive linear lighting. Apply the game's usual
    // exposure and display transfer once, before separating print tones.
    gl_FragColor = vec4(wash, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    vec3 rgb = gl_FragColor.rgb;
    float light = dot(rgb, weights);
    vec2 grid = mat2(.7071, .7071, -.7071, .7071) * gl_FragCoord.xy / dotPitch;
    float aa = .55 / dotPitch;
    if (manga) {
      // Perspective depth is linear in reciprocal metres. Fade the tree
      // line first, then the hills, with no hard bands as the camera moves.
      float metres = 1. / mix(inverseClip.y, inverseClip.x, d);
      float trees = smoothstep(32., 112., metres);
      float hills = smoothstep(95., 340., metres);
      float range = smoothstep(300., 760., metres);
      float silhouette = smoothstep(.06, .50, border);
      float scenery = (1. - max(rider, silhouette)) * (1. - road);
      float depthFade = (.38 * trees + .42 * hills + .20 * range) * scenery;
      // A light screen remains on distant slopes. Leave the road and
      // rider at their original values, even on the far side of a bend.
      float focus = (1. - smoothstep(.35, .90, abs(vUv.x * 2. - 1.))) * (1. - smoothstep(.57, .92, vUv.y));
      float detail = smoothstep(.045, .18, fwidth(light));
      float density = mix(.52, .24, focus) * (1. - .73 * depthFade);
      density = mix(mix(density, .035, road), .11, rider) * (1. - .78 * detail);
      float nearDetail = smoothstep(.0006, .005, d);
      // Keep folds and the shadow side of lane markings, but avoid
      // outlining every speck of asphalt or filling in thin white rails.
      float fine = smoothstep(.018, .095, contrast) * mix(.20, .65, detail);
      fine *= nearDetail * mix(.56, 1., rider) * (1. - .90 * road);
      float contour = outline * mix(.86, .34, smoothstep(.53, .88, light));
      // Exterior strokes on a nearby rail can sit on a distant pixel.
      // Keep their ink when the neighbouring depth is much closer.
      float foreground = smoothstep(.0012, .0038, max(x, y));
      float fade = depthFade * (1. - foreground);
      float stroke = max(max(contour, fine) * (1. - .65 * fade), silhouette);
      // Deepen the kit shadows and lift its highlights. A white inside
      // keyline separates dark clothing from trees without widening the nib.
      float inner = max(max(surround.x, surround.y), max(surround.z, surround.w)) - center.a;
      float darkBackdrop = 1. - smoothstep(.035, .25, dot(neighbours, weights));
      float rim = smoothstep(.64, .97, inner) * (1. - smoothstep(.20, .52, light));
      rim *= mix(.56, .98, darkBackdrop);
      float value = mangaPaper(light, grid, aa, density);
      value = mix(value, smoothstep(.06, .94, value), .58 * rider);
      float gray = value * (1. - stroke);
      // Lift ink towards paper in daylight, but keep the sky dark at night.
      gray = mix(gray, night ? max(gray, .49) : 1., fade * hazeStrength);
      gl_FragColor = vec4(vec3(mix(gray, 1., rim)), 1.);
      return;
    }
    // Broad landscapes use five values. The rider already has cel shadows
    // and can retain the finer colour differences between panels of fabric.
    float band = .06 + .19 * smoothstep(.125, .17, light)
      + .23 * smoothstep(.32, .38, light) + .23 * smoothstep(.54, .60, light)
      + .26 * smoothstep(.76, .82, light);
    float value = mix(band, light, .12 + .62 * rider);
    vec3 ink = vec3(.036, .039, .098);
    vec3 paper = vec3(1., .978, .90);
    vec3 tint = mix(vec3(-.045, -.004, .115), vec3(.058, .024, -.048), value);
    vec3 printColor = vec3(value) + mix(1.55, 1.24, rider) * (rgb - light) + tint;
    printColor = mix(ink, paper, clamp(printColor, 0., 1.));

    // Screen-locked 45-degree halftone, fading out on sunlit surfaces.
    float radius = .414 * (1. - smoothstep(.20, .78, light));
    float dots = 1. - smoothstep(radius - aa, radius + aa, length(fract(grid) - .5));
    float hatch = 1. - smoothstep(.095 - aa, .095 + aa, abs(fract(grid.x) - .5));
    float mark = mix(dots * smoothstep(0., .10, radius), hatch, 1. - smoothstep(.15, .32, light));
    printColor = mix(printColor, ink, mark * (.54 - .18 * rider));
    float stroke = max(max(outline, .86 * keyline), smoothstep(.08, .68, border));
    gl_FragColor = vec4(mix(printColor, ink, stroke), 1.);
  }
`;

export class DownhillComic {
  private riders?: ReturnType<typeof inkRiders>;
  private readonly size = new THREE.Vector2();
  private readonly target = new THREE.WebGLRenderTarget(1, 1, {
    colorSpace: THREE.SRGBColorSpace, depthTexture: new THREE.DepthTexture(1, 1),
  });
  private readonly material = new THREE.ShaderMaterial({
    name: 'DownhillComic', depthTest: false, depthWrite: false,
    uniforms: {
      paint: { value: this.target.texture }, depthMap: { value: this.target.depthTexture },
      manga: { value: false }, night: { value: false },
      inverseClip: { value: new THREE.Vector2() }, hazeStrength: { value: 0 },
      texel: { value: new THREE.Vector2() }, pen: { value: new THREE.Vector2() }, dotPitch: { value: 5 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }
    `,
    fragmentShader,
  });
  private readonly screen = new FullScreenQuad(this.material);

  bindRiders(player: THREE.Group, rivals?: THREE.Group) {
    if (this.riders?.player === player && this.riders.rivals === rivals && !this.riders.dirty) return;
    this.riders?.restore();
    this.riders = inkRiders(player, rivals);
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, low: boolean,
    style: Exclude<DownhillStyle, 'original'>, weather?: Weather, wind?: DownhillWind) {
    const { x, y } = renderer.getDrawingBufferSize(this.size);
    if (!x || !y) return;
    // Cap scene work and texture memory on high-DPI displays.
    const pixels = low ? 1280 * 720 : 1920 * 1080;
    const scale = Math.min(1, Math.sqrt(pixels / (x * y)));
    this.target.setSize(Math.max(1, Math.floor(x * scale)), Math.max(1, Math.floor(y * scale)));
    this.material.uniforms.texel.value.set(1 / this.target.width, 1 / this.target.height);
    const ratio = renderer.getPixelRatio();
    // Match the printed line weight in CSS pixels across quality settings.
    const pen = (style === 'manga' ? 2 : 2.25) * ratio;
    this.material.uniforms.pen.value.set(pen / x, pen / y);
    this.material.uniforms.manga.value = style === 'manga';
    this.material.uniforms.night.value = !!weather?.night;
    this.material.uniforms.inverseClip.value.set(1 / camera.near, 1 / camera.far);
    // Rain already shortens the scene fog range.
    this.material.uniforms.hazeStrength.value = weather?.night ? .27 : weather?.rain ? .31 : .47;
    this.material.uniforms.dotPitch.value = (style === 'manga' ? 4.5 : 5) * ratio;
    // Wind strips have no depth of their own. Draw them once, on the
    // finished page, so a black stroke over the skyline stays black.
    const overlay = style === 'manga' && wind?.visible ? wind : undefined;
    renderer.setRenderTarget(this.target);
    if (overlay) overlay.visible = false;
    try {
      renderer.render(scene, camera);
    } finally {
      if (overlay) overlay.visible = true;
      renderer.setRenderTarget(null);
    }
    this.screen.render(renderer);
    if (overlay) {
      const clear = renderer.autoClear;
      renderer.autoClear = false;
      try {
        renderer.render(overlay, camera);
      } finally {
        renderer.autoClear = clear;
      }
    }
  }

  unbindRiders() {
    this.riders?.restore();
    this.riders = undefined;
  }

  dispose() {
    this.unbindRiders();
    this.target.dispose();
    this.material.dispose();
    this.screen.dispose();
  }
}
