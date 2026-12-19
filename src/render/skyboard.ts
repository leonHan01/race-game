import * as THREE from 'three';
import { boardOutline } from '../content/board-outline';
import { SKYBOARD, skyboardTurn } from '../content/skyboard';
import { settings } from '../settings';
import { idleLongboardPose } from '../simulation/longboard-motion';
import { RiderModel } from './longboard-rider-model';
import { RiderRig } from './longboard-rider-pose';
import { mergeVehicleGeometry as merge } from './vehicle-geometry';

function plate(outline: readonly (readonly [number, number])[], y: number, height: number, bevel = 0) {
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: height - bevel * 2, bevelEnabled: bevel > 0, bevelSegments: 1, bevelThickness: bevel, bevelSize: bevel,
  }).rotateX(-Math.PI / 2).translate(0, y + bevel, 0);
}

/** The grip surface shares the downhill rig's foot plane. Only the flight root banks and rolls. */
export function buildSkyboard(color: THREE.ColorRepresentation, accent: THREE.ColorRepresentation, ghost?: THREE.Material) {
  const group = new THREE.Group();
  group.name = 'fighter-airframe'; group.userData.airframeId = SKYBOARD.id;
  const paint = ghost ?? new THREE.MeshStandardMaterial({ color, metalness: .25, roughness: .36 });
  const marking = ghost ?? new THREE.MeshStandardMaterial({ color: accent, roughness: .4 });
  const carbon = ghost ?? new THREE.MeshStandardMaterial({ color: '#192b3b', roughness: .68 });
  const lights = ghost ?? new THREE.MeshBasicMaterial({ color: '#6df4ff', toneMapped: false });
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

  for (const x of SKYBOARD.engineX) {
    const side = Math.sign(x), y = SKYBOARD.engineY;
    shell.push(plate(SKYBOARD.foil.map(([u, z]) => [u * side, z]), .035, .05, .006));
    stripes.push(plate([[.45 * side, .196], [.52 * side, .338], [.52 * side, .54], [.45 * side, .501]], .085, .004));
    glow.push(new THREE.BoxGeometry(.014, .024, .127).translate(.575 * side, .061, .49));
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
  const batch = (name: string, parts: THREE.BufferGeometry[], material: THREE.Material) => {
    const mesh = new THREE.Mesh(merge(parts), material);
    mesh.name = name; group.add(mesh);
  };
  batch('skyboard-deck', shell, paint);
  batch('skyboard-grip-turbines', trim, carbon);
  batch('skyboard-stripes', stripes, marking);
  batch('fighter-navigation-lights', glow, lights);

  const rider = new RiderModel(undefined, 'leathers', !ghost && settings.quality !== 'low');
  group.add(rider.root);
  const rig = new RiderRig(rider, SKYBOARD.deck, 'standing');
  const pose = idleLongboardPose();
  let lastTurn: number | undefined;
  const setSpeed = (speed: number, steering = 0) => {
    const turn = skyboardTurn(speed, steering);
    if (turn === lastTurn) return;
    lastTurn = turn;
    rig.update(pose, -.22 * turn, 0, speed);
  };
  setSpeed(0);
  return { group, paint, marking, setSpeed, rider };
}
