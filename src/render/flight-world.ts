import * as THREE from 'three';
import type { Track } from '../simulation/track';
import { flightGates, FLIGHT_CLEARANCE } from '../simulation/flight';
import { writeGatePosition, airObstacles } from '../simulation/air-obstacles';
import { buildFlightLandscape } from './flight-landscape';
import type { WorldScenery } from './world';

/** Segmented outer band and four inward pointers, batched in one double-sided mesh. */
function targetBand(radius: number) {
  const positions: number[] = [], colors: number[] = [];
  const gold = new THREE.Color('#ffbd36'), ink = new THREE.Color('#382d23'), white = new THREE.Color('#fff9c3');
  const vertex = (angle: number, r: number, tint: THREE.Color) => {
    positions.push(Math.cos(angle) * r, Math.sin(angle) * r, 0);
    colors.push(tint.r, tint.g, tint.b);
  };
  for (let i = 0; i < 96; i++) {
    const a = i * Math.PI / 48, b = (i + 1) * Math.PI / 48;
    const tint = i % 6 === 0 ? ink : gold;
    vertex(a, radius + 2, tint); vertex(b, radius + 2, tint); vertex(a, radius + 3.45, tint);
    vertex(b, radius + 2, tint); vertex(b, radius + 3.45, tint); vertex(a, radius + 3.45, tint);
    if (i % 24 === 0) {
      vertex(a - 0.13, radius - 1, white); vertex(a + 0.13, radius - 1, white);
      vertex(a, radius - FLIGHT_CLEARANCE, gold);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }));
}

/** Dynamic gates sit above a separately culled, static low-altitude landscape. */
export function buildFlightWorld(scene: THREE.Object3D, track: Track): WorldScenery {
  const space = track.definition.flight!;
  const landscape = buildFlightLandscape(scene, track);
  if (track.definition.freeRoam) return landscape;
  const root = new THREE.Group(); root.name = 'flight-course'; scene.add(root);
  const transform = new THREE.Object3D();
  const gates = flightGates(track);
  const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(space.radius, 1.2, 6, 48), new THREE.MeshBasicMaterial({ toneMapped: false }), gates.length);
  rings.name = 'flight-gates';
  rings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  transform.scale.setScalar(1);
  gates.forEach((gate, i) => {
    transform.position.set(gate.x, gate.y, gate.z); transform.rotation.set(0, gate.heading, 0); transform.updateMatrix();
    rings.setMatrixAt(i, transform.matrix);
  });
  root.add(rings);
  // Paired bank lights make speed and upcoming bends readable close to the water.
  const lightCount = Math.ceil(track.length / 55) * 2;
  const lights = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1.1), new THREE.MeshBasicMaterial({ color: space.accent }), lightCount);
  lights.name = 'flight-route-lights'; transform.rotation.set(0, 0, 0);
  for (let i = 0; i < lightCount; i++) {
    const p = track.position(track.length * Math.floor(i / 2) / (lightCount / 2), (i % 2 ? 1 : -1) * (space.radius + 10));
    transform.position.set(p.x, space.floor + 1.6, p.z); transform.updateMatrix(); lights.setMatrixAt(i, transform.matrix);
  }
  root.add(lights);
  const target = targetBand(space.radius);
  target.name = 'flight-next-gate'; root.add(target);
  const color = new THREE.Color(); let lastPassed = -1; let lastObstacles = false;
  let lastTime = NaN;
  let blockers: THREE.InstancedMesh | undefined; let centres: THREE.InstancedMesh | undefined;
  const flight = { update(passed: number, elapsed = 0, obstacles = false) {
    const moved = lastObstacles !== obstacles || (obstacles && elapsed !== lastTime);
    const recolor = lastPassed !== passed;
    if (!moved && !recolor) return;
    if (obstacles && !blockers) {
      const barriers = airObstacles(track);
      blockers = new THREE.InstancedMesh(new THREE.BoxGeometry(24, 22, 8), new THREE.MeshBasicMaterial({ color: '#ec6058', wireframe: true }), barriers.length);
      blockers.name = 'air-obstacles';
      barriers.forEach((barrier, i) => {
        transform.position.set(barrier.x, barrier.y, barrier.z); transform.rotation.set(0, barrier.heading, 0); transform.updateMatrix();
        blockers!.setMatrixAt(i, transform.matrix);
      });
      centres = new THREE.InstancedMesh(new THREE.TorusGeometry(12, 0.35, 4, 32), new THREE.MeshBasicMaterial({ color: '#fff3b0' }), 0);
      centres.name = 'air-bonus-centres'; centres.frustumCulled = false; rings.frustumCulled = false;
      centres.instanceMatrix = rings.instanceMatrix;
      centres.count = rings.count;
      root.add(blockers, centres);
    }
    if (blockers) blockers.visible = obstacles;
    if (centres) centres.visible = obstacles;
    lastTime = elapsed;
    lastObstacles = obstacles;
    lastPassed = passed;
    for (let i = 0; i < gates.length; i++) {
      const base = gates[i];
      if (recolor) rings.setColorAt(i, color.set(i < passed ? '#619e86' : i === passed ? '#ffe18a' : space.accent));
      if (!moved && i !== passed) continue;
      const gate = obstacles ? writeGatePosition(track, i, elapsed, transform.position) : base;
      // The gate axes are fixed. Both rings use the same translation column.
      if (moved) {
        const offset = i * 16 + 12, matrices = rings.instanceMatrix.array;
        matrices[offset] = gate.x; matrices[offset + 1] = gate.y; matrices[offset + 2] = gate.z;
      }
      if (i === passed) { target.position.set(gate.x, gate.y, gate.z); target.rotation.y = base.heading; }
    }
    if (recolor) rings.instanceColor!.needsUpdate = true;
    if (moved) rings.instanceMatrix.needsUpdate = true;
    target.visible = passed < gates.length;
  } };
  flight.update(0);
  return { ...landscape, flight };
}
