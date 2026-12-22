import * as THREE from 'three';

// Write repeated fittings directly into one indexed buffer. Keep the
// cylindrical normals smooth and preserve the hard edges of folded metal.
const cube = new THREE.BoxGeometry();
const plane = new THREE.PlaneGeometry();
const pipe = new THREE.CylinderGeometry(1, 1, 1, 10);
const band = new THREE.CylinderGeometry(1, 1, 1, 7, 1, true);
const pole = new THREE.CylinderGeometry(.61, 1, 1, 10);
const cable = new THREE.CylinderGeometry(1, 1, 1, 4, 1, true);
const up = new THREE.Vector3(0, 1, 0);

export class PassParts {
  private xyz: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];
  private normals: number[] = [];
  private coords: number[] = [];
  private transform = new THREE.Matrix4();
  private normal = new THREE.Matrix3();
  private v = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private tint = new THREE.Color();
  readonly frame = new THREE.Matrix4();

  constructor(private atlas = false) {}

  private append(shape: THREE.BufferGeometry, color: string, tile?: number) {
    const { position, normal, uv } = shape.attributes;
    const start = this.xyz.length / 3;
    this.transform.premultiply(this.frame);
    this.normal.getNormalMatrix(this.transform);
    const c = this.tint.set(color), v = this.v;
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(this.transform);
      this.xyz.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).applyNormalMatrix(this.normal);
      this.normals.push(v.x, v.y, v.z);
      this.colors.push(c.r, c.g, c.b);
      if (this.atlas) {
        // Canvas strips have a two-pixel gutter. Unprinted surfaces sample
        // a constant white texel in the last strip.
        if (tile === undefined) this.coords.push(.5, .0625);
        else this.coords.push((2 + 508 * uv.getX(i)) / 512, 1 - (128 * tile + 126 - 124 * uv.getY(i)) / 1024);
      }
    }
    for (const index of shape.index!.array) this.indices.push(start + index);
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, pitch = 0) {
    this.transform.makeRotationX(pitch).scale(this.v.set(w, h, d)).setPosition(x, y, z);
    this.append(cube, color);
  }

  print(x: number, y: number, z: number, w: number, h: number, tile: number, yaw = 0) {
    this.transform.makeRotationY(yaw).scale(this.v.set(w, h, 1)).setPosition(x, y, z);
    this.append(plane, '#ffffff', tile);
  }

  cylinder(x: number, y: number, z: number, radius: number, h: number, color: string, taper = false) {
    this.transform.makeScale(radius, h, radius).setPosition(x, y, z);
    this.append(taper ? pole : h < .12 ? band : pipe, color);
  }

  wire(a: THREE.Vector3, b: THREE.Vector3, radius: number, color: string) {
    const delta = this.v.subVectors(b, a), length = delta.length();
    this.q.setFromUnitVectors(up, delta.normalize());
    this.transform.makeRotationFromQuaternion(this.q).scale(this.v.set(radius, length + .008, radius))
      .setPosition(this.v.addVectors(a,b).multiplyScalar(.5));
    this.append(cable, color);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setIndex(this.indices);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    if (this.atlas) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.coords, 2));
    return g;
  }
}

// Share the sky's existing noise field. Only unprinted surfaces receive
// the vertical rain wash. Shop glazing and machine displays keep their ink.
export function weatheredFinish(shader: THREE.WebGLProgramParametersWithUniforms,
  weather: THREE.IUniform, lightweight: THREE.IUniform, lights?: THREE.IUniform, paving = false) {
  Object.assign(shader.uniforms, { weather, lightweight, windowLight: lights ?? { value: 0 } });
  shader.vertexShader = 'varying vec3 builtPosition;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\nbuiltPosition = position;');
  shader.fragmentShader = `
    varying vec3 builtPosition;
    uniform sampler2D weather;
    uniform bool lightweight;
    uniform float windowLight;
  ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
    bool unprinted = true;
    #ifdef USE_MAP
      float strip = floor((1. - vMapUv.y) * 8.);
      unprinted = strip == 7.;
      if (strip == 4.) {
        float grazing = 1. - abs(dot(normal, normalize(vViewPosition)));
        outgoingLight += diffuseColor.rgb * (vec3(.68,.89,1.1) * grazing + windowLight * vec3(6.,3.1,1.4));
      } else if (strip == 6.) outgoingLight += diffuseColor.rgb * (.41 + windowLight);
    #endif
    if (!lightweight && unprinted) {
      vec2 wall = builtPosition.xz + builtPosition.y * vec2(.74,-.63);
      float grit = texture2D(weather,wall*.53).r - .5;
      float wash = texture2D(weather,builtPosition.xz*.12 + builtPosition.y*.006 + grit*.005).r;
      float streak = smoothstep(.48,.78,wash + .15*grit);
      outgoingLight *= (1. + .49*grit) * mix(vec3(1.),vec3(.81,.78,.69),streak);
      ${paving ? `
      // Local metres keep the brick courses continuous across the 32
      // sloping deck sections. Filter joints before the subpixel limit.
      vec2 course = builtPosition.xz / vec2(.27,.136);
      vec2 aa = fwidth(course);
      course.x += .5 * mod(floor(course.y),2.);
      vec2 joint = abs(fract(course + .5)-.5);
      vec2 face = smoothstep(vec2(.015),vec2(.046)+aa,joint);
      float top = smoothstep(.8,.95,dot(normal,viewMatrix[1].xyz)) * step(abs(builtPosition.z),1.38);
      float block = fract(dot(floor(course),vec2(.391,.638)));
      float relief = (.37*face.x*face.y - .31) + .18*(block-.5);
      relief *= 1. - smoothstep(.12,.55,max(aa.x,aa.y));
      outgoingLight *= mix(vec3(1.),vec3(1.,.77,.64)*(1. + relief),top);
      ` : ''}

    }
    #include <opaque_fragment>`);
}
