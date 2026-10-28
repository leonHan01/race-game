import * as THREE from 'three';
import type { Track } from '../simulation/track';
import { flightGates } from '../simulation/flight';
import { movingFlightGate, airObstacles } from '../simulation/air-obstacles';
import { buildFlightLandscape } from './flight-landscape';
import type { WorldScenery } from './world';

/** Dynamic gates sit above a separately culled, static low-altitude landscape. */
export function buildFlightWorld(scene: THREE.Object3D, track: Track): WorldScenery {
  const space = track.definition.flight!;
  const landscape = buildFlightLandscape(scene, track);
  const root = new THREE.Group(); root.name = 'flight-course'; scene.add(root);
  const transform = new THREE.Object3D();
  const gates = flightGates(track);
  const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(space.radius, 1.2, 6, 48), new THREE.MeshBasicMaterial({ color: '#ffffff' }), gates.length);
  rings.name = 'flight-gates';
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
  const target = new THREE.Mesh(new THREE.TorusGeometry(space.radius + 3, 0.45, 4, 48), new THREE.MeshBasicMaterial({ color: '#ffe18a' }));
  target.name = 'flight-next-gate'; root.add(target);
  const color = new THREE.Color(); let lastPassed = -1; let lastObstacles = false;
  let blockers: THREE.InstancedMesh | undefined; let centres: THREE.InstancedMesh | undefined;
  const flight = { update(passed: number, elapsed = 0, obstacles = false) {
    if (obstacles && !blockers) {
      const barriers = airObstacles(track);
      blockers = new THREE.InstancedMesh(new THREE.BoxGeometry(24, 22, 8), new THREE.MeshBasicMaterial({ color: '#ec6058', wireframe: true }), barriers.length);
      blockers.name = 'air-obstacles';
      barriers.forEach((barrier, i) => {
        transform.position.set(barrier.x, barrier.y, barrier.z); transform.rotation.set(0, barrier.heading, 0); transform.updateMatrix();
        blockers!.setMatrixAt(i, transform.matrix);
      });
      centres = new THREE.InstancedMesh(new THREE.TorusGeometry(12, 0.35, 4, 32), new THREE.MeshBasicMaterial({ color: '#fff3b0' }), gates.length);
      centres.name = 'air-bonus-centres'; centres.frustumCulled = false; rings.frustumCulled = false;
      centres.instanceMatrix.setUsage(THREE.DynamicDrawUsage); rings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      root.add(blockers, centres);
    }
    if (blockers) blockers.visible = obstacles;
    if (centres) centres.visible = obstacles;
    if (!obstacles && passed === lastPassed && lastObstacles === obstacles) return;
    lastObstacles = obstacles;
    lastPassed = passed;
    gates.forEach((base, i) => {
      const gate = obstacles ? movingFlightGate(track, i, elapsed) : base;
      transform.position.set(gate.x, gate.y, gate.z); transform.rotation.set(0, gate.heading, 0); transform.updateMatrix();
      rings.setMatrixAt(i, transform.matrix); if (obstacles) centres!.setMatrixAt(i, transform.matrix);
      rings.setColorAt(i, color.set(i < passed ? '#619e86' : i === passed ? '#ffe18a' : space.accent));
      if (i === passed) { target.position.set(gate.x, gate.y, gate.z); target.rotation.y = gate.heading; }
    });
    rings.instanceColor!.needsUpdate = true;
    rings.instanceMatrix.needsUpdate = true; if (centres && obstacles) centres.instanceMatrix.needsUpdate = true;
    target.visible = passed < gates.length;
  } };
  flight.update(0);
  return { ...landscape, flight };
}
