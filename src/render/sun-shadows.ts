import * as THREE from 'three';
import type { Weather } from '../settings';

const halfSpan = 48;

// Fade into the baked distant shade before reaching the square map boundary.
// Three unrolls this loop, so keep its original index syntax.
const lights = THREE.ShaderChunk.lights_fragment_begin.replace(
  'directionalLightShadow.shadowIntensity,',
  `directionalLightShadow.shadowIntensity *
    (1. - smoothstep(.34, .49, max(abs(vDirectionalShadowCoord[ i ].x - .5),
                                  abs(vDirectionalShadowCoord[ i ].y - .5)))),`);

function softenBoundary(material: THREE.Material) {
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '-near-shade';
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', lights);
  };
}

function lit(material: THREE.Material) {
  return !material.transparent && material.depthWrite && (material instanceof THREE.MeshStandardMaterial
    || material instanceof THREE.MeshLambertMaterial || material instanceof THREE.MeshPhongMaterial);
}

// Called after spatial partitioning and after the surface shaders are installed.
export function bindSceneryShadows(root: THREE.Object3D, indoor: boolean,
  crownDepth: (material: THREE.Material) => THREE.MeshDepthMaterial) {
  const bound = new Set<THREE.Material>();
  const crowns = new Map<THREE.Material, THREE.MeshDepthMaterial>();
  root.traverse(mesh => {
    if (!(mesh instanceof THREE.Mesh) || Array.isArray(mesh.material)) return;
    const m: THREE.Material = mesh.material;
    if (!lit(m)) return;
    mesh.receiveShadow = true;
    if (!bound.has(m)) {
      softenBoundary(m);
      bound.add(m);
    }
    // The indoor key represents ceiling fixtures below the roof. Terrain,
    // painted ribbons and tiny ground cover should never block that light.
    // Let the canopy cast the crowd's shade without re-drawing every fan.
    const deskProp = ['mini-stationery', 'mini-book-roofs', 'mini-supports', 'mini-span'].includes(mesh.parent?.name ?? '');
    mesh.castShadow = (!indoor || deskProp) && !['landscape', 'water', 'road', 'shoulder', 'circuit-crowd'].includes(m.name)
      && !m.userData.blades && !m.userData.understory && !m.userData.rangeScatter;
    if (mesh.castShadow && m.name === 'foliage' && (m.userData.conifers || m.userData.broadleaf)) {
      let depth = crowns.get(m);
      if (!depth) {
        depth = crownDepth(m);
        crowns.set(m, depth);
        m.addEventListener('dispose', depth.dispose.bind(depth));
      }
      mesh.customDepthMaterial = depth;
    }
  });
}

const vehicleMeshes = new WeakMap<THREE.Object3D, THREE.Mesh[]>();

// Attachments can arrive asynchronously or move between mounts. Walk up only
// when the hierarchy changes, without retaining a removed vehicle in a listener.
function invalidateMeshes({ target }: { target: THREE.Object3D }) {
  for (let node: THREE.Object3D | null = target; node; node = node.parent) vehicleMeshes.delete(node);
}

export function bindVehicleShadows(root: THREE.Object3D) {
  if (!root.visible) return;
  let meshes = vehicleMeshes.get(root);
  if (!meshes) {
    const found: THREE.Mesh[] = [];
    root.traverse(node => {
      node.addEventListener('childadded', invalidateMeshes);
      node.addEventListener('childremoved', invalidateMeshes);
      if (node instanceof THREE.Mesh) found.push(node);
    });
    meshes = found;
    vehicleMeshes.set(root, meshes);
  }
  // Materials can change without a hierarchy edit, including temporary burnt
  // finishes. Recheck the meshes without walking every joint and mount.
  for (const mesh of meshes) {
    if (!mesh.visible) continue;
    const solid = Array.isArray(mesh.material) ? mesh.material.every(lit) : lit(mesh.material);
    if (mesh.castShadow !== solid) mesh.castShadow = solid;
    if (mesh.receiveShadow !== solid) mesh.receiveShadow = solid;
  }
}

export class SunShadows {
  readonly direction = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();

  constructor(private readonly sun: THREE.DirectionalLight, maxSize: number) {
    const { shadow } = sun;
    const size = Math.min(4096, maxSize);
    shadow.mapSize.set(size, size);
    Object.assign(shadow.camera, {
      left: -halfSpan, right: halfSpan, bottom: -halfSpan, top: halfSpan, near: 1, far: 320,
    });
    shadow.camera.updateProjectionMatrix();
    shadow.bias = -.000045;
    shadow.normalBias = .027;
  }

  // ScenicSky writes the direction into the light position on every theme change.
  configure(weather: Weather, indoor: boolean, strength?: number) {
    this.sun.target.position.set(0, 0, 0);
    this.direction.copy(this.sun.position).normalize();
    this.right.crossVectors(this.sun.shadow.camera.up, this.direction).normalize();
    this.up.crossVectors(this.direction, this.right);
    this.sun.shadow.intensity = strength ?? (indoor ? .62 : weather.rain ? .36 : weather.night ? .56 : .88);
  }

  follow(camera: THREE.Camera) {
    const { sun, direction, right, up } = this;
    const center = sun.target.position;
    camera.getWorldDirection(center).multiplyScalar(18).add(camera.position);
    // Snap in the light's two image axes so stationary shadows don't crawl
    // over the asphalt when the chase camera moves less than one texel.
    const step = 2 * halfSpan / sun.shadow.mapSize.x;
    const x = center.dot(right), y = center.dot(up);
    center.addScaledVector(right, Math.round(x / step) * step - x);
    center.addScaledVector(up, Math.round(y / step) * step - y);
    sun.position.copy(center).addScaledVector(direction, 160);
    sun.updateMatrixWorld();
    sun.target.updateMatrixWorld();
    sun.shadow.updateMatrices(sun);
    return sun.shadow.getFrustum();
  }
}
