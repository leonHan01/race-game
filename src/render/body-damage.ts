import * as THREE from 'three';
import type { VehicleDefinition } from '../content/vehicles';
import type { EngineSite } from '../simulation/engine-damage';
import type { BodyStrike, Dent } from '../simulation/body-damage';
import { restoreWheels } from './wheel-damage';
import { DamageMarks } from './damage-marks';
import { detach, type BodySurface } from './breakaway';
import { ImpactPanels } from './impact-panels';
import type { ImpactDebris } from './impact-debris';

interface DamageView {
  dents: readonly Dent[];
  originals: Map<THREE.Mesh, THREE.BufferGeometry>;
  marks: DamageMarks;
  panels?: ImpactPanels;
}

const views = new WeakMap<THREE.Object3D, DamageView>();
const radius = (dent: Dent) => .66 + .57 * dent.strength;

export function engineOutlet(root: THREE.Object3D, point: THREE.Vector3, site: EngineSite) {
  return views.get(root)?.panels?.engineOutlet(point,site);
}

export function restoreBody(root: THREE.Object3D) {
  restoreWheels(root);
  const view = views.get(root);
  if (!view) return;
  view.panels?.dispose();
  view.marks.dispose();
  for (const [mesh, original] of view.originals) {
    mesh.geometry.dispose();
    mesh.geometry = original;
  }
  views.delete(root);
}

// The same continuous displacement field bends paint, trim, lamps and decals.
// Work from the undamaged surface, including its authored smooth/packed normals.
function deform(mesh: THREE.Mesh, frame: THREE.Matrix4, view: DamageView, changed: THREE.Box3) {
  const source = view.originals.get(mesh) ?? mesh.geometry;
  const { position, normal } = source.attributes;
  if (!position) return;
  const inverse = frame.clone().invert();
  const toBody = new THREE.Matrix3().getNormalMatrix(frame);
  const toMesh = new THREE.Matrix3().getNormalMatrix(inverse);
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  let target = view.originals.has(mesh) ? mesh.geometry : undefined;
  let touched = false;
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(frame);
    if (!changed.containsPoint(p)) continue;
    let dx = 0, crush = 0, dz = 0;
    for (const dent of view.dents) {
      if (!dent.strength) continue;
      const { nx, nz, strength } = dent;
      const x = p.x - dent.x, y = p.y - dent.y, z = p.z - dent.z;
      const r2 = radius(dent) ** 2;
      const w = 1 - (x*x + 1.65*y*y + z*z) / r2;
      if (w <= 0) continue;

      // A broad crush with a tighter diagonal crease and a buckled upper lip.
      const phase = 13*y + 3*(x*nz - z*nx);
      const fold = .88 + .12 * Math.cos(phase);
      const depth = (.36 - .11 * Math.abs(nx)) * strength;
      const push = depth * w*w * fold;
      if (normal) {
        if (!crush) n.fromBufferAttribute(normal, i).applyNormalMatrix(toBody);
        // Inverse transpose of the local displacement gradient, so adjacent
        // batches reflect light consistently without re-smoothing hard edges.
        const radial = -4 * depth * w * fold / r2;
        const ripple = -.12 * depth * w*w * Math.sin(phase);
        const gx = radial*x + 3*nz*ripple, gy = 1.65*radial*y + 13*ripple, gz = radial*z - 3*nx*ripple;
        const factor = (-nx*n.x + .16*n.y - nz*n.z) / Math.max(.25, 1 - nx*gx + .16*gy - nz*gz);
        n.set(n.x - gx*factor, n.y - gy*factor, n.z - gz*factor);
      }
      dx -= nx * push; crush += push; dz -= nz * push;
    }
    if (!crush) {
      // An offscreen rival may have skipped the undamaged frame between races.
      if (target) {
        target.attributes.position.setXYZ(i, position.getX(i), position.getY(i), position.getZ(i));
        if (normal) target.attributes.normal.setXYZ(i, normal.getX(i), normal.getY(i), normal.getZ(i));
        touched = true;
      }
      continue;
    }
    if (!target) {
      view.originals.set(mesh, source);
      target = mesh.geometry = source.clone();
    }
    // Limit overlapping blows so the shell cannot fold through the cabin.
    const scale = Math.min(1, .42 / crush);
    p.set(p.x + dx*scale, p.y + .16*crush*scale, p.z + dz*scale).applyMatrix4(inverse);
    target.attributes.position.setXYZ(i, p.x, p.y, p.z);
    touched = true;
    if (normal) {
      n.applyNormalMatrix(toMesh);
      target.attributes.normal.setXYZ(i, n.x, n.y, n.z);
    }
  }
  if (!target || !touched) return;
  target.attributes.position.needsUpdate = true;
  if (normal) target.attributes.normal.needsUpdate = true;
  target.boundingBox = target.boundingSphere = null;
}

/** Called after paint setup. The GLB may finish loading after the first crash. */
export function applyBodyDamage(root: THREE.Object3D, vehicle: VehicleDefinition, dents?: readonly Dent[],
  debris?: ImpactDebris, speed = 0) {
  let previous = views.get(root);
  if (previous?.dents === dents) return previous?.panels?.update(root,debris,speed);
  if (!dents?.length) return restoreBody(root);
  // An offscreen rival may have missed the reset that restored its indices.
  if (previous?.dents.some((d,i) => d.fracture && d.fracture !== dents[i]?.fracture)) {
    restoreBody(root);
    previous = undefined;
  }
  previous?.panels?.clear();
  const fractures: BodyStrike[] = [];
  dents.forEach(({fracture}, i) => {
    if (fracture && fracture !== previous?.dents[i]?.fracture) fractures.push(fracture);
  });
  const surfaces: BodySurface[] = [];
  const imported = root.getObjectByName((vehicle.edition ?? vehicle.id) + '_body');
  const body = imported ?? root.getObjectByName('vehicle-paint')?.parent;
  if (!body) return;
  // Restrict repeated hits to the changed region even on a heavily damaged car.
  const changed = new THREE.Box3();
  const include = (d: Dent) => {
    if (!d.strength) return;
    const r = radius(d);
    changed.expandByPoint(new THREE.Vector3(d.x-r, d.y-r, d.z-r));
    changed.expandByPoint(new THREE.Vector3(d.x+r, d.y+r, d.z+r));
  };
  previous?.dents.forEach((d, i) => { if (d !== dents[i]) include(d); });
  dents.forEach((d, i) => { if (d !== previous?.dents[i]) include(d); });
  const view: DamageView = { dents, originals: previous?.originals ?? new Map(), marks: previous?.marks ?? new DamageMarks() };
  views.set(root, view);
  // Start at the GLB axle translation (before suspension articulation), or
  // the native procedural body scale. Ignore world pose and miniature scaling.
  const base = imported ? new THREE.Matrix4() : new THREE.Matrix4().makeScale(...vehicle.scale);
  view.panels = previous?.panels;
  if (!view.panels && fractures.length) {
    if (body.matrixAutoUpdate) body.updateMatrix();
    view.panels = new ImpactPanels(body,vehicle,base.clone().multiply(body.matrix),view.originals);
  }
  function visit(node: THREE.Object3D, parent: THREE.Matrix4) {
    if (node.matrixAutoUpdate) node.updateMatrix();
    const frame = new THREE.Matrix4().multiplyMatrices(parent, node.matrix);
    if (node instanceof THREE.Mesh && !(node instanceof THREE.InstancedMesh) && node.name !== 'impact-marks') {
      if (!previous) view.marks.collect(node, node.geometry, frame);
      if (!changed.isEmpty()) deform(node, frame, view, changed);
      if (fractures.length && !Array.isArray(node.material)) surfaces.push({ mesh: node, frame });
    }
    for (const child of node.children) visit(child, frame);
  }
  visit(body, base);
  // DrivingLamps mounts the open-wheel car's two wing lights at the root.
  for (const child of root.children) if (child.name === 'wing-low-beam') visit(child, base);
  for (const strike of fractures) {
    const effects = debris?.recent(strike) ? debris : undefined;
    const parts = detach(surfaces, view.originals, vehicle, strike, !!effects);
    effects?.launch(root, vehicle, view.panels?.launchOrigin(strike) ?? strike, parts, speed);
  }
  if (fractures.length) view.marks.invalidate();
  const markRest = view.marks.update(body, base.multiply(body.matrix), dents);
  view.panels?.rebuild(dents,view.originals,markRest);
  view.panels?.update(root,debris,speed);
}
