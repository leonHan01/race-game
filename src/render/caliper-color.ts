import * as THREE from 'three';
import { caliperColors, type CaliperColor } from '../content/rims';
import { bikeGeometry, type VehicleDefinition } from '../content/vehicles';
import { bikePart } from './blender-parts';
import { mergeVehicleGeometry } from './vehicle-geometry';

type Repaint = (color?: THREE.Color) => void;
const installed = new WeakMap<THREE.Group, { choice: CaliperColor; repaint: Repaint[] }>();
const castings = new WeakMap<THREE.BufferGeometry, number>();
const ranges = new WeakMap<THREE.Mesh, { start: number; count: number }[]>();

// Keep the castings in the existing alloy batches. The bolts and inset on
// a car follow the painted vertices and keep their factory finish.
export function markCaliper(part: THREE.BufferGeometry, count = part.attributes.position.count) {
  castings.set(part, count);
  return part;
}

export function bindCalipers(mesh: THREE.Mesh, parts: THREE.BufferGeometry[]) {
  const spans = [];
  let start = 0;
  for (const part of parts) {
    const count = castings.get(part);
    if (count) spans.push({ start, count });
    start += part.attributes.position.count;
  }
  if (spans.length) ranges.set(mesh, spans);
}

function factoryBrakes(group: THREE.Group, repaint: Repaint[]) {
  const other = new Set<THREE.Material>();
  const brakes = new Map<THREE.MeshStandardMaterial, THREE.Mesh[]>();
  group.traverse(mesh => {
    if (!(mesh instanceof THREE.Mesh)) return;
    for (const { start, count } of ranges.get(mesh) ?? []) {
      const stock = new THREE.Color().fromBufferAttribute(mesh.geometry.attributes.color, start);
      repaint.push((color = stock) => {
        // Opening the bonnet can replace the mesh's vertex buffer.
        const attr = mesh.geometry.attributes.color;
        for (let i = start; i < start + count; i++) attr.setXYZ(i, color.r, color.g, color.b);
        attr.needsUpdate = true;
      });
    }
    const material = mesh.material;
    if (material instanceof THREE.MeshStandardMaterial && /_caliper\d+$/.test(mesh.parent?.name ?? '') &&
        /^(Ceramic caliper|Caliper )/.test(material.name)) {
      const parts = brakes.get(material) ?? [];
      parts.push(mesh);
      brakes.set(material, parts);
    } else if (Array.isArray(material)) material.forEach(m => other.add(m));
    else other.add(material);
  });

  for (const [material, parts] of brakes) {
    // A few imports share the caliper finish with a centre cap or emblem.
    if (other.has(material)) {
      const finish = material.clone();
      for (const part of parts) part.material = finish;
      repaint.push(color => {
        if (color) finish.color.copy(color);
        else {
          for (const part of parts) part.material = material;
          finish.dispose();
        }
      });
    } else {
      const stock = material.color.clone();
      repaint.push((color = stock) => material.color.copy(color));
    }
  }
}

// Match the disc planes and brake arm positions in scripts/blender-mtb.py.
// The small folding K3 and older 26" bikes use rim brakes.
function bicycleBrake(vehicle: VehicleDefinition, front: boolean) {
  const { wheelRadius } = bikeGeometry(vehicle);
  const id = vehicle.id;
  const classic = wheelRadius === .33;
  const mini = id === 'mtb-k3';
  if (mini || (classic && !['mtb-san-andreas', 'mtb-atx770', 'mtb-duke600'].includes(id))) {
    const [y, z] = mini ? (front ? [.15, .043] : [.124, -.096])
      : front ? [.28, .072] : id === 'mtb-super-v' ? [.102, -.269]
      : id === 'mtb-zaskar' ? [.222, -.2] : id === 'mtb-y33' || id === 'mtb-857' ? [.146, -.247] : [.26, -.15];
    return mergeVehicleGeometry([-1, 1].map(side =>
      new THREE.CylinderGeometry(.011, .013, mini ? .049 : .068, 8)
        .rotateZ(side * (mini ? .2 : front ? -.96 : -.8)).translate(side * .054, y, z)), 'solid');
  }
  const trail = wheelRadius === .37;
  const radius = trail ? .092 : classic ? (id === 'mtb-san-andreas' ? .095 : .08) : .07;
  const side = front && id === 'mtb-mu-p9' ? 1 : -1;
  const plane = trail ? .057 : .046;
  return bikePart('bike-caliper', side < 0).scale(.55, radius / .16, radius / .16)
    .translate(side * (plane + .006 - .072 * .55), 0, 0).rotateX(front ? -.45 : -2.35);
}

function addBrake(parent: THREE.Object3D, geometry: THREE.BufferGeometry, repaint: Repaint[]) {
  const material = new THREE.MeshStandardMaterial({ metalness: .42, roughness: .28 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Brake caliper';
  parent.add(mesh);
  repaint.push(color => {
    if (color) material.color.copy(color);
    else {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    }
  });
  return mesh;
}

/** Bind only the player's loaded model. Added brake housings move with the
 * suspension, independently of the spinning wheel, and disappear on reset. */
export function applyCaliperColor({ group, vehicle }: { group: THREE.Group; vehicle: VehicleDefinition }, choice?: CaliperColor) {
  const current = installed.get(group);
  if (current?.choice === choice) return;
  const repaint = current?.repaint ?? [];
  if (!current && choice) {
    if (vehicle.mode === 'bicycle') {
      const fork = group.getObjectByName('Sliders'), arm = group.getObjectByName('Swingarm');
      const rear = group.getObjectByName('RearWheel');
      if (!fork || !arm || !rear) return;
      addBrake(fork, bicycleBrake(vehicle, true), repaint);
      const brake = addBrake(arm, bicycleBrake(vehicle, false), repaint);
      brake.position.copy(rear.position).sub(arm.position).applyQuaternion(arm.quaternion.clone().invert());
    } else {
      factoryBrakes(group, repaint);
      const mount = group.getObjectByName('rear-brake-mount');
      if (mount) addBrake(mount, bikePart('bike-caliper').rotateX(-2.45), repaint);
    }
  }
  const color = choice && new THREE.Color(caliperColors[choice].hex);
  for (const paint of repaint) paint(color);
  if (choice && repaint.length) installed.set(group, { choice, repaint });
  else installed.delete(group);
}
