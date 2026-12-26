import * as THREE from 'three';
import { markPrefix } from './instance-batch';

interface Rim {
  radius: number;
  face: number;
  bothSides: boolean;
  angle: () => number;
  instance?: number;
  last: number;
  frame: number;
}

interface RimBranch {
  children: Set<THREE.Object3D>;
  rims: Rim[];
}
const branches = new WeakMap<THREE.Object3D, RimBranch>();

// Index only paths to wheels. A model can load after its fleet was created,
// and a complete axle can move between parents without re-registering its rims.
function rimBranch(node: THREE.Object3D): RimBranch {
  const existing = branches.get(node);
  if (existing) return existing;
  const branch: RimBranch = { children: new Set(), rims: [] };
  branches.set(node, branch);
  const attach = () => { if (node.parent) rimBranch(node.parent).children.add(node); };
  node.addEventListener('added', attach);
  node.addEventListener('childremoved', ({ child }) => branch.children.delete(child));
  attach();
  return branch;
}

/** Distances are in the spinning node's local frame. A bicycle or motorcycle
 * exposes both faces. For a car, the sign of face identifies the outer face. */
export function watchRim(wheel: THREE.Object3D, radius: number, face: number, bothSides = false,
  angle = () => wheel.rotation.x, instance?: number) {
  rimBranch(wheel).rims.push({ radius, face, bothSides, angle, instance, last: 0, frame: -1 });
}

// One quad per visible wheel. Interpolate the radial vector and its tangent in
// homogeneous coordinates, so each sample stays on the projected wheel ellipse.
const vertexShader = `
  attribute vec4 hub, axisY, axisZ;
  attribute vec3 sweep;
  varying vec4 origin, radial, tangentStep;
  varying vec2 disc;
  varying vec3 exposure;
  void main() {
    disc = position.xy;
    origin = hub;
    radial = axisY * disc.x + axisZ * disc.y;
    tangentStep = axisZ * disc.x - axisY * disc.y;
    exposure = sweep;
    gl_Position = origin + radial;
  }`;

const fragmentShader = `
  uniform sampler2D snapshot;
  uniform vec4 crop;
  varying vec4 origin, radial, tangentStep;
  varying vec2 disc;
  varying vec3 exposure;
  vec3 sampleRim(vec4 offset) {
    vec4 p = origin + offset;
    return texture2D(snapshot, p.xy / p.w * crop.xy + crop.zw).rgb;
  }
  void main() {
    float r2 = dot(disc, disc);
    // Keep the centre cap sharp and feather the effect before the tyre bead.
    float mask = smoothstep(.025, .23, r2) * (1. - smoothstep(.79, 1., r2));
    if (mask <= 0.) discard;
    vec2 turn = vec2(1., 0.);
    vec3 sum = vec3(0.);
    for (int i = 0; i < 4; i++) {
      turn = mat2(exposure.x, exposure.y, -exposure.y, exposure.x) * turn;
      sum += sampleRim(radial * turn.x + tangentStep * turn.y);
      sum += sampleRim(radial * turn.x - tangentStep * turn.y);
    }
    // The original framebuffer supplies the sharp centre sample via blending.
    gl_FragColor = vec4(sum * .125, mask * exposure.z);
  }`;

const capacity = 72; // player, five opponents, replay fleet and passing traffic
function stream(size: number) {
  return new THREE.InstancedBufferAttribute(new Float32Array(capacity * size), size)
    .setUsage(THREE.DynamicDrawUsage);
}

/** One cropped GPU copy and one draw for all rims, without a full-screen
 * render target. The real spoke colour, reflections and custom paint are
 * already present in the frame. No geometry is added to the vehicle models. */
export class RimBlur {
  private readonly hub = stream(4);
  private readonly y = stream(4);
  private readonly z = stream(4);
  private readonly sweep = stream(3);
  private readonly geometry = new THREE.InstancedBufferGeometry();
  private readonly crop = new THREE.Vector4();
  private readonly snapshot = new THREE.FramebufferTexture(1, 1);
  private readonly material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader, transparent: true, depthWrite: false, toneMapped: false,
    side: THREE.DoubleSide, forceSinglePass: true,
    uniforms: { snapshot: { value: this.snapshot }, crop: { value: this.crop } },
  });
  readonly mesh = new THREE.Mesh(this.geometry, this.material);
  private readonly size = new THREE.Vector2();
  private readonly start = new THREE.Vector2();
  private readonly bounds = new THREE.Box2();
  private readonly projection = new THREE.Matrix4();
  private readonly local = new THREE.Matrix4();
  private readonly clip = new THREE.Matrix4();
  private readonly eye = new THREE.Vector3();
  private readonly towardEye = new THREE.Vector3();
  private readonly axle = new THREE.Vector3();
  private frame = 0;
  private dt = 0;
  private minRadius = 0;
  private oversizedFrames = 0;
  private colorSpace: string = THREE.NoColorSpace;

  constructor() {
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute(
      [-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3));
    this.geometry.setIndex([0,1,2, 0,2,3]);
    this.geometry.setAttribute('hub', this.hub);
    this.geometry.setAttribute('axisY', this.y);
    this.geometry.setAttribute('axisZ', this.z);
    this.geometry.setAttribute('sweep', this.sweep);
    this.mesh.name = 'Rim motion blur';
    this.mesh.visible = this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.snapshot.minFilter = this.snapshot.magFilter = THREE.LinearFilter;
    this.material.addEventListener('dispose', () => this.snapshot.dispose());
    this.mesh.onBeforeRender = renderer => renderer.copyFramebufferToTexture(this.snapshot, this.start);
  }

  // Called after Three updates the scene and camera matrices, before sorting.
  begin(renderer: THREE.WebGLRenderer, camera: THREE.Camera, dt: number, low: boolean) {
    this.frame++;
    this.dt = dt;
    this.mesh.visible = false;
    this.geometry.instanceCount = 0;
    this.bounds.makeEmpty();
    if (!(dt > 0)) return;
    const target = renderer.getRenderTarget();
    // Canvas pixels are already display encoded. The comic pass instead
    // writes to an sRGB attachment, which needs the same format on copy.
    this.colorSpace = target?.texture.colorSpace ?? THREE.NoColorSpace;
    if (target) this.size.set(target.width, target.height);
    else renderer.getDrawingBufferSize(this.size);
    this.minRadius = low ? 15 : 8;
    this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.eye.setFromMatrixPosition(camera.matrixWorld);
  }

  collect(root: THREE.Object3D | undefined) {
    if (this.dt > 0 && root) this.visit(root);
  }

  private readonly visit = (wheel: THREE.Object3D) => {
    if (!wheel.visible) return;
    const branch = branches.get(wheel);
    if (!branch) return;
    for (const rim of branch.rims) {
      const angle = rim.angle();
      const speed = rim.frame === this.frame - 1 ? Math.abs(angle - rim.last) / this.dt : 0;
      rim.frame = this.frame;
      rim.last = angle;
      if (!(speed > 28) || this.geometry.instanceCount >= capacity) continue;
      if (rim.instance !== undefined && wheel instanceof THREE.InstancedMesh) {
        wheel.getMatrixAt(rim.instance, this.local);
        this.local.premultiply(wheel.matrixWorld);
      } else this.local.copy(wheel.matrixWorld);
      this.project(rim, speed);
    }
    branch.children.forEach(this.visit);
  };

  private project(rim: Rim, speed: number) {
    this.axle.setFromMatrixColumn(this.local, 0).normalize();
    this.towardEye.setFromMatrixPosition(this.local).sub(this.eye).normalize();
    const facing = -this.axle.dot(this.towardEye);
    if (Math.abs(facing) < .18 || (!rim.bothSides && facing * rim.face <= 0)) return;
    const face = rim.bothSides ? Math.sign(facing) * rim.face : rim.face;
    const m = this.clip.multiplyMatrices(this.projection, this.local).elements;
    const x = m[12] + face * m[0], y = m[13] + face * m[1];
    const z = m[14] + face * m[2], w = m[15] + face * m[3];
    const r = rim.radius;
    const dw = r * Math.hypot(m[7], m[11]);
    if (w <= dw || z < -w || z > w) return;
    // Bound the entire disc, including perspective foreshortening.
    const u = x / w, v = y / w;
    const rx = (r * Math.hypot(m[4], m[8]) + Math.abs(u) * dw) / (w - dw);
    const ry = (r * Math.hypot(m[5], m[9]) + Math.abs(v) * dw) / (w - dw);
    if (Math.abs(u) > 1 + rx || Math.abs(v) > 1 + ry) return;
    const pixels = .5 * Math.max(rx * this.size.x, ry * this.size.y);
    if (pixels <= this.minRadius) return;
    const fade = THREE.MathUtils.smoothstep(speed, 28, 105)
      * THREE.MathUtils.smoothstep(Math.abs(facing), .18, .45)
      * THREE.MathUtils.smoothstep(pixels, this.minRadius, 2 * this.minRadius);
    if (fade < .01) return;
    const i = this.geometry.instanceCount++;
    this.hub.setXYZW(i, x, y, z, w);
    this.y.setXYZW(i, r*m[4], r*m[5], r*m[6], r*m[7]);
    this.z.setXYZW(i, r*m[8], r*m[9], r*m[10], r*m[11]);
    // Fixed virtual shutter. A slow frame must not widen the exposure.
    const step = Math.min(.08, speed / 1440);
    this.sweep.setXYZ(i, Math.cos(step), Math.sin(step), .72 * fade);
    this.bounds.expandByPoint(this.start.set(u - rx, v - ry));
    this.bounds.expandByPoint(this.start.set(u + rx, v + ry));
  }

  finish() {
    if (!this.geometry.instanceCount) return;
    this.mesh.visible = true;
    const count = this.geometry.instanceCount;
    markPrefix(this.hub, count);
    markPrefix(this.y, count);
    markPrefix(this.z, count);
    markPrefix(this.sweep, count);
    const { min, max } = this.bounds;
    min.addScalar(1).multiply(this.size).multiplyScalar(.5).floor().addScalar(-1).max(this.start.set(0,0));
    max.addScalar(1).multiply(this.size).multiplyScalar(.5).ceil().addScalar(1).min(this.size);
    const image = this.snapshot.image;
    // Grow in blocks, then release excess bandwidth after leaving a close-up.
    const neededX = Math.ceil((max.x - min.x) / 128) * 128;
    const neededY = Math.ceil((max.y - min.y) / 128) * 128;
    this.oversizedFrames = neededX * neededY * 2 < image.width * image.height ? this.oversizedFrames + 1 : 0;
    const shrink = this.oversizedFrames >= 24;
    const width = Math.min(this.size.x, shrink ? neededX : Math.max(image.width, neededX));
    const height = Math.min(this.size.y, shrink ? neededY : Math.max(image.height, neededY));
    if (width !== image.width || height !== image.height || this.snapshot.colorSpace !== this.colorSpace) {
      this.snapshot.dispose();
      this.snapshot.colorSpace = this.colorSpace;
      image.width = width;
      image.height = height;
      this.snapshot.needsUpdate = true;
    }
    this.start.set(Math.min(min.x, this.size.x - width), Math.min(min.y, this.size.y - height));
    const sx = this.size.x / (2 * width), sy = this.size.y / (2 * height);
    this.crop.set(sx, sy, sx - this.start.x / width, sy - this.start.y / height);
  }
}
