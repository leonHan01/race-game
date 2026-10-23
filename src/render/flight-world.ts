import * as THREE from 'three';
import type { Track } from '../simulation/track';
import { flightGates } from '../simulation/flight';
import { movingFlightGate, airObstacles } from '../simulation/air-obstacles';
import { SceneryChunks } from './scenery-chunks';
import type { WorldScenery } from './world';

/** A small instanced air course, with no road, barriers, texture downloads or dynamic lights. */
export function buildFlightWorld(scene: THREE.Object3D, track: Track): WorldScenery {
  const space = track.definition.flight!; const theme = track.definition.theme;
  const root = new THREE.Group(); root.name = 'flight-course'; scene.add(root);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000), new THREE.MeshStandardMaterial({ color: theme.ground, roughness: 1 }));
  ground.name = 'flight-ground'; ground.rotation.x = -Math.PI / 2;
  const middle = track.sample(track.length / 2); ground.position.set(middle.x, space.floor, middle.z); root.add(ground);
  const transform = new THREE.Object3D();
  const islands = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: theme.rock, roughness: 1 }), 48);
  islands.name = 'flight-islands';
  for (let i = 0; i < islands.count; i++) {
    const p = track.position(track.length * i / islands.count, (i % 2 ? -1 : 1) * (220 + i % 5 * 90));
    transform.position.set(p.x, space.floor - 8, p.z); transform.scale.set(100 + i % 4 * 35, 8 + i % 3 * 2, 130 + i % 5 * 20);
    transform.rotation.set(0, i * 1.7, 0); transform.updateMatrix(); islands.setMatrixAt(i, transform.matrix);
  }
  root.add(islands);
  const gates = flightGates(track);
  const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(space.radius, 1.2, 6, 48), new THREE.MeshBasicMaterial({ color: '#ffffff' }), gates.length);
  rings.name = 'flight-gates';
  transform.scale.setScalar(1);
  gates.forEach((gate, i) => {
    transform.position.set(gate.x, gate.y, gate.z); transform.rotation.set(0, gate.heading, 0); transform.updateMatrix();
    rings.setMatrixAt(i, transform.matrix);
  });
  root.add(rings);
  // Small route lights guide the bends; gate openings remain empty and fully readable.
  const lightCount = Math.ceil(track.length / 65);
  const lights = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1.1), new THREE.MeshBasicMaterial({ color: space.accent }), lightCount);
  lights.name = 'flight-route-lights'; transform.rotation.set(0, 0, 0);
  for (let i = 0; i < lightCount; i++) {
    const p = track.position(track.length * i / lightCount);
    transform.position.set(p.x, p.y - space.radius - 5, p.z); transform.updateMatrix(); lights.setMatrixAt(i, transform.matrix);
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
  return { treeCount: 0, flight, chunks: new SceneryChunks(scene) };
}
