import * as THREE from 'three';
import { roadSpec, type VehicleDefinition } from '../content/vehicles';
import type { WheelDamage, WheelFault } from '../simulation/wheel-damage';
import { Piece } from './breakaway';
import type { ImpactDebris } from './impact-debris';

interface WheelView {
  fault: WheelFault;
  wheel: THREE.Object3D;
  visible: boolean;
  camber: number;
  originals: Map<THREE.Mesh,THREE.BufferGeometry>;
  stub?: THREE.Mesh<THREE.CylinderGeometry,THREE.MeshStandardMaterial>;
}

const views = new WeakMap<THREE.Object3D,Map<number,WheelView>>();
const released = new WeakSet<WheelFault>();
const burst = new WeakSet<WheelFault['burst']>();

function restore(view: WheelView) {
  for (const [mesh,geometry] of view.originals) {
    mesh.geometry.dispose();
    mesh.geometry = geometry;
  }
  view.wheel.visible = view.visible;
  if (view.wheel.parent) view.wheel.parent.rotation.z = view.camber;
  view.stub?.removeFromParent();
  view.stub?.geometry.dispose();
  view.stub?.material.dispose();
}

export function restoreWheels(root: THREE.Object3D) {
  const previous = views.get(root);
  if (!previous) return;
  for (const view of previous.values()) restore(view);
  views.delete(root);
}

// Work in metres about the axle at the instant of impact. Transform back
// into each spinning primitive so the dent follows the rim on every turn.
function crush(view: WheelView, vehicle: VehicleDefinition, root: THREE.Object3D, flying: boolean) {
  const { wheel, fault } = view;
  const { radius, hit } = fault;
  const part = flying ? new Piece() : undefined;
  wheel.updateWorldMatrix(true,true);
  const base = new THREE.Matrix4().copy(root.matrixWorld).invert();
  if (!roadSpec(vehicle) && !vehicle.suspension) base.premultiply(new THREE.Matrix4().makeScale(...vehicle.scale));
  if (vehicle.suspension) base.elements[13] += vehicle.suspension.radius;
  const center = new THREE.Vector3().setFromMatrixPosition(wheel.matrixWorld).applyMatrix4(base);
  const direction = Math.atan2(hit.z-center.z,hit.y-center.y);
  const point = new THREE.Vector3();
  wheel.traverseVisible(mesh => {
    if (!(mesh instanceof THREE.Mesh) || Array.isArray(mesh.material) || !mesh.material.color) return;
    const source: THREE.BufferGeometry = mesh.geometry;
    let geometry: THREE.BufferGeometry | undefined;
    const frame = new THREE.Matrix4().multiplyMatrices(base,mesh.matrixWorld);
    const inverse = frame.clone().invert();
    const pos = source.attributes.position;
    for (let j=0; j<pos.count; j++) {
      point.fromBufferAttribute(pos,j).applyMatrix4(frame).sub(center);
      const r = Math.hypot(point.y,point.z);
      if (r < radius*.32) continue;
      const angle = Math.atan2(point.z,point.y);
      const rubber = THREE.MathUtils.smoothstep(r/radius,.76,1);
      const crease = Math.max(0,Math.cos(angle-direction)) ** 9;
      const bend = fault.bent ? crease * THREE.MathUtils.smoothstep(r/radius,.32,.76) : 0;
      if (!rubber && !bend) continue;
      // Wrinkle the deflated tread and flare the sidewalls around the bead.
      // All finishes use the same field, including integrated tyre lettering.
      const folds = .023*Math.sin(9*angle) + .014*Math.sin(17*angle);
      const scale = 1 - rubber*(.15 + folds + .045*crease) - bend*.135;
      point.y *= scale;
      point.z *= scale;
      point.x = point.x*(1 + rubber*(.21 + folds*2)) - Math.sign(hit.x)*radius*.16*bend;
      point.add(center).applyMatrix4(inverse);
      geometry ??= source.clone();
      geometry.attributes.position.setXYZ(j,point.x,point.y,point.z);
    }
    if (geometry) {
      geometry.boundingBox = geometry.boundingSphere = null;
      if (!part) {
        geometry.deleteAttribute('normal');
        geometry.computeVertexNormals();
      }
      view.originals.set(mesh,source);
      mesh.geometry = geometry;
    }
    if (part) {
      const indices = source.index?.array ?? Array.from({length:pos.count},(_,i) => i);
      part.append(mesh,frame,indices);
    }
  });
  return { center, geometry: part?.geometry() };
}

/** Mounted after wheel travel and steering. A GLB may populate its spinning
 * groups several frames after the strike. Never edit shared wheel buffers. */
export function applyWheelDamage(root: THREE.Object3D, vehicle: VehicleDefinition,
  wheels: readonly THREE.Object3D[], damage?: WheelDamage, debris?: ImpactDebris, speed = 0) {
  if (!damage) return restoreWheels(root);
  let active = views.get(root);
  if (!active) views.set(root,active = new Map());
  for (let i=0; i<wheels.length; i++) {
    const wheel = wheels[i], fault = damage.wheels[i];
    let view = active.get(i);
    if (view && (view.fault !== fault || view.wheel !== wheel)) {
      restore(view);
      active.delete(i);
      view = undefined;
    }
    if (!fault || !wheel?.children.length || !wheel.parent) continue;
    const hub = wheel.parent;
    if (!view) {
      view = { wheel, fault, visible:wheel.visible, camber:hub.rotation.z, originals:new Map() };
      active.set(i,view);
      const flying = fault.lost && debris?.recent(fault.hit) && !released.has(fault);
      const crushed = !fault.lost || flying ? crush(view,vehicle,root,!!flying) : undefined;
      if (crushed && !burst.has(fault.burst) && debris?.recent(fault.burst)) {
        // A corner strike can be a metre ahead of the tyre. Start the torn
        // rubber on its outer shoulder, not at the bumper contact point.
        const {x,y,z} = crushed.center, nx = Math.sign(fault.hit.x);
        debris.launch(root,vehicle,{ x:x+nx*fault.radius*.38, y, z, nx, nz:0, time:fault.burst.time },
          new Map(),speed,true);
      }
      burst.add(fault.burst);
      if (fault.lost) {
        released.add(fault);
        // The debris owns its baked copy. Do not keep hidden clones alive.
        if (flying) {
          restore(view);
          view.originals.clear();
        }
        wheel.visible = false;
        const geometry = crushed?.geometry;
        if (geometry?.attributes.position.count) {
          debris?.launch(root,vehicle,fault.hit,new Map([['wheel',geometry]]),speed);
        }
        // The brake and broken spindle stay attached to the suspension.
        const r = fault.radius / (vehicle.suspension || roadSpec(vehicle) ? 1 : vehicle.scale[1]);
        const stub = view.stub = new THREE.Mesh(new THREE.CylinderGeometry(.39*r,.39*r,.19*r,20),
          new THREE.MeshStandardMaterial({ color:0x605851,roughness:.62,metalness:.64 }));
        stub.name = 'broken-hub';
        stub.rotation.z = Math.PI/2;
        hub.add(stub);
      }
    }
    const side = i%2 ? 1 : -1;
    const wobble = fault.bent && !fault.lost && debris ? .055*Math.sin(wheel.rotation.x) : 0;
    hub.rotation.z = view.camber + side*((fault.collapsed ? .32 : 0) + wobble);
  }
}
