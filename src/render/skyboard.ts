import * as THREE from 'three';
import type { MagicRide } from '../content/magic-rides';
import { boardOutline } from '../content/board-outline';
import { SKYBOARD } from '../content/skyboard';
import { settings } from '../settings';
import type { LongboardPose } from '../simulation/longboard-motion';
import { RiderModel } from './longboard-rider-model';
import { RiderRig } from './longboard-rider-pose';
import { mergeVehicleGeometry as merge } from './vehicle-geometry';

export function plate(outline: readonly (readonly [number, number])[], y: number, height: number, bevel = 0) {
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: height - bevel * 2, bevelEnabled: bevel > 0, bevelSegments: 1, bevelThickness: bevel, bevelSize: bevel,
  }).rotateX(-Math.PI / 2).translate(0, y + bevel, 0);
}

/** The upper deck pivots under the rider. Thrust and the camera stay aligned with travel. */
export function buildSkyboard(color: THREE.ColorRepresentation, accent: THREE.ColorRepresentation, ghost?: THREE.Material) {
  const group = new THREE.Group();
  const paint = ghost ?? new THREE.MeshStandardMaterial({ color, metalness: .25, roughness: .36 });
  const marking = ghost ?? new THREE.MeshStandardMaterial({ color: accent, roughness: .4 });
  const carbon = ghost ?? new THREE.MeshStandardMaterial({ color: '#192b3b', roughness: .68 });
  const lights = ghost ?? new THREE.MeshBasicMaterial({ color: '#6df4ff', toneMapped: false });
  const deck = new THREE.Group();
  deck.name = 'skyboard-pivot'; group.add(deck);
  const batch = (parent: THREE.Group, name: string, parts: THREE.BufferGeometry[], material: THREE.Material) => {
    const mesh = new THREE.Mesh(merge(parts, ghost ? 'silhouette' : 'solid'), material);
    mesh.name = name; parent.add(mesh);
  };
  const outline = boardOutline(SKYBOARD.deck);
  const shell: THREE.BufferGeometry[] = [plate(outline, .065, .087, .012)];
  const trim: THREE.BufferGeometry[] = [plate(outline, .045, .026, .006)];
  const stripes: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  for (const z of [-.325, .245]) {
    trim.push(plate([[-.156, -.18], [.156, -.18], [.166, .134], [.12, .18], [-.12, .18], [-.166, .134]], .152, .008)
      .translate(0, 0, z));
  }
  for (const z of [-.785, -.705, .53, .61]) {
    stripes.push(plate([[-.1, .045], [0, -.022], [.1, .045], [.1, .082], [0, .015], [-.1, .082]], .152, .004)
      .translate(0, 0, z));
  }

  batch(deck, 'skyboard-deck', shell, paint);
  batch(deck, 'skyboard-grip', trim, carbon);
  batch(deck, 'skyboard-stripes', stripes, marking);
  shell.length = trim.length = stripes.length = 0;
  // Keep the turbines below the path of the pushing foot and the inside glove.
  const offset = SKYBOARD.foilOffset;
  trim.push(new THREE.CylinderGeometry(.122, .14, -offset, 16).translate(0, .05 + offset / 2, 0));
  shell.push(new THREE.BoxGeometry(.4, .05, .25).translate(0, .06 + offset, 0));
  for (const x of SKYBOARD.engineX) {
    const side = Math.sign(x), y = SKYBOARD.engineY;
    shell.push(plate(SKYBOARD.foil.map(([u, z]) => [u * side, z]), .035 + offset, .05, .006));
    stripes.push(plate([[.45 * side, .196], [.52 * side, .338], [.52 * side, .54], [.45 * side, .501]], .085 + offset, .004));
    glow.push(new THREE.BoxGeometry(.014, .024, .127).translate(.575 * side, .061 + offset, .49));
    // Short intake, tapered turbine housing and a recessed luminous exhaust.
    const pod = (front: number, rear: number, start: number, end: number) =>
      new THREE.CylinderGeometry(rear, front, end - start, 16, 1, true)
        .rotateX(Math.PI / 2).translate(x, y, (start + end) / 2);
    shell.push(pod(.09, .113, -.37, -.24), pod(.113, .113, -.24, .48), pod(.113, .096, .48, .64));
    trim.push(new THREE.CircleGeometry(.09, 16).rotateY(Math.PI).translate(x, y, -.37),
      pod(.096, .096, .64, SKYBOARD.nozzleZ), new THREE.CircleGeometry(.096, 16).translate(x, y, SKYBOARD.nozzleZ));
    stripes.push(pod(.115, .115, -.236, -.176), pod(.115, .115, .40, .472),
      new THREE.TorusGeometry(.089, .008, 5, 16).translate(x, y, SKYBOARD.nozzleZ));
    glow.push(new THREE.RingGeometry(.032, .075, 16).translate(x, y, SKYBOARD.nozzleZ + .001),
      new THREE.BoxGeometry(.013, .014, .5).translate(x + side * .111, y, .094));
  }
  batch(group, 'skyboard-foils', shell, paint);
  batch(group, 'skyboard-turbines', trim, carbon);
  batch(group, 'skyboard-engine-stripes', stripes, marking);
  batch(group, 'fighter-navigation-lights', glow, lights);

  return mountFlyingRider(SKYBOARD, group, deck, paint, marking, ghost);
}

export function mountFlyingRider(frame: typeof SKYBOARD | MagicRide, group: THREE.Group, deck: THREE.Group,
  paint: THREE.Material, marking: THREE.Material, ghost?: THREE.Material,
  animate?: (speed: number, steering: number, dt: number, reduced: boolean) => void) {
  group.name = 'fighter-airframe'; group.userData.airframeId = frame.id;
  deck.rotation.order = 'YXZ';
  const rider = new RiderModel(undefined, 'leathers', !ghost && settings.quality !== 'low');
  deck.add(rider.root);
  const rig = new RiderRig(rider, frame.deck, frame.nozzle === 'none');
  const setSpeed = (speed: number, steering = 0, driftAngle = 0, brake = false, sliding = false, dt = 0,
    tucking = false, pushing = false, pose?: LongboardPose, reduced = false) => {
    const state = rig.animate(deck, speed, steering, driftAngle, brake, sliding, dt, tucking, pushing, pose, reduced);
    deck.rotation.y = state.stanceYaw + driftAngle;
    animate?.(speed, steering, dt, reduced);
  };
  setSpeed(0);
  return { group, paint, marking, setSpeed, rider };
}
